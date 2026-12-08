import { useLayoutEffect } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { SceneFrameAttempt } from './GameStartup';

function mark(name: string) {
  performance.clearMarks(name);
  performance.mark(name);
}

const warmedRenderers = new WeakSet<THREE.WebGLRenderer>();

function isSoftwareRenderer(gl: THREE.WebGLRenderer) {
  try {
    const context = gl.getContext();
    const debug = context.getExtension('WEBGL_debug_renderer_info');
    const renderer = String(debug ? context.getParameter(debug.UNMASKED_RENDERER_WEBGL) : context.getParameter(context.RENDERER));
    return /swiftshader|llvmpipe|software|basic render/i.test(renderer);
  } catch {
    return false;
  }
}

/** Pre-compile all visible and hidden gameplay shaders AND execute one covered
 * canvas draw pass for initially-hidden gameplay meshes on hardware GPUs (with
 * the exact canvas framebuffer, toneMapping, colorSpace, and shadowMap settings
 * — avoiding duplicate shader programs) so GPU drivers JIT-compile gameplay PSOs
 * during loading instead of stalling mid-match. Software renderers skip the extra
 * full-scene raster pass to avoid doubling first-frame CPU time. */
async function warmupSceneShaders(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
  const compileTarget = (object: THREE.Object3D, targetScene: THREE.Scene = scene) =>
    typeof gl.compileAsync === 'function'
      ? gl.compileAsync(object, camera, targetScene)
      : Promise.resolve(gl.compile(object, camera, targetScene));
  await compileTarget(scene);
  if (warmedRenderers.has(gl)) return;
  warmedRenderers.add(gl);
  if (isSoftwareRenderer(gl)) return;

  // Collect every initially-hidden gameplay mesh/instancedMesh/sprite whose PSO
  // would otherwise be JIT-compiled by the GPU driver on first gameplay use.
  const hiddenRestores: { object: THREE.Object3D; visible: boolean; frustumCulled: boolean; count?: number }[] = [];
  const hiddenMeshes: THREE.Object3D[] = [];
  const collectHidden = (object: THREE.Object3D, ancestorHidden: boolean) => {
    const isHidden = ancestorHidden || !object.visible;
    if (isHidden && (object instanceof THREE.Mesh || object instanceof THREE.Sprite)) {
      const g = object.geometry;
      const verts = g?.index ? g.index.count : (g?.getAttribute('position')?.count ?? 0);
      if (verts > 0) hiddenMeshes.push(object);
    }
    for (const child of object.children) collectHidden(child, isHidden);
  };
  collectHidden(scene, false);
  if (hiddenMeshes.length === 0) return;

  const previousShadowAuto = gl.shadowMap.autoUpdate;
  const previousShadowNeeds = gl.shadowMap.needsUpdate;
  try {
    gl.shadowMap.autoUpdate = false;
    // Temporarily reveal hidden gameplay nodes and their ancestors for one
    // covered frame (immediately overwritten by the real first frame before
    // the opaque loading screen reveals).
    const seen = new Set<THREE.Object3D>();
    for (const mesh of hiddenMeshes) {
      for (let node: THREE.Object3D | null = mesh; node && node !== scene; node = node.parent) {
        if (seen.has(node)) continue;
        seen.add(node);
        const entry: { object: THREE.Object3D; visible: boolean; frustumCulled: boolean; count?: number } = {
          object: node,
          visible: node.visible,
          frustumCulled: node.frustumCulled,
        };
        if (node instanceof THREE.InstancedMesh && node.count === 0) {
          entry.count = 0;
          node.count = 1;
        }
        hiddenRestores.push(entry);
        node.visible = true;
        node.frustumCulled = false;
      }
    }
    // Include one shadow map render while hidden shadow casters (dice, pips,
    // development proxies) are temporarily visible so Three's internal shadow
    // depth programs compile during loading rather than on the first roll.
    gl.shadowMap.needsUpdate = gl.shadowMap.enabled;
    gl.render(scene, camera);
    gl.info.reset();
  } finally {
    for (let i = hiddenRestores.length - 1; i >= 0; i--) {
      const entry = hiddenRestores[i];
      entry.object.visible = entry.visible;
      entry.object.frustumCulled = entry.frustumCulled;
      if (entry.count !== undefined && entry.object instanceof THREE.InstancedMesh) {
        entry.object.count = entry.count;
      }
    }
    gl.shadowMap.autoUpdate = previousShadowAuto;
    // Always re-render the shadow map on the real first frame without hidden casters.
    gl.shadowMap.needsUpdate = gl.shadowMap.enabled ? true : previousShadowNeeds;
  }
}

export function SceneFirstFrame({ attempt }: { attempt: SceneFrameAttempt }) {
  const { gl, scene, camera, invalidate } = useThree();
  useLayoutEffect(() => {
    const context = gl.getContext();
    if (context.isContextLost()) {
      attempt.report('error');
      return;
    }
    const previous = scene.onAfterRender;
    let sync: WebGLSync | null = null;
    let poll = 0;
    let backupTimer = 0;
    let invalidateRetry = 0;
    let disposed = false;
    mark('game-loading:scene-mounted');
    attempt.report('warmup');

    const cleanupFrame = () => {
      if (scene.onAfterRender === afterRender) scene.onAfterRender = previous;
      cancelAnimationFrame(poll);
      window.clearTimeout(backupTimer);
      window.clearTimeout(invalidateRetry);
      if (sync && 'deleteSync' in context) context.deleteSync(sync);
      sync = null;
    };
    const complete = () => {
      if (disposed) return;
      cleanupFrame();
      mark('game-loading:first-frame-ready');
      attempt.report('ready');
    };
    const failed = () => {
      if (disposed) return;
      cleanupFrame();
      attempt.report('error');
    };
    const afterRender: typeof scene.onAfterRender = (...args) => {
      previous.apply(scene, args);
      if (disposed || args[2] !== camera || gl.getRenderTarget() || !gl.info.render.calls) return;
      window.clearTimeout(invalidateRetry);
      scene.onAfterRender = previous;
      if (context.isContextLost()) { failed(); return; }

      // This covered display pass uploads the live textures and draws every
      // active shader variant, including the shadow pass.
      mark('game-loading:first-frame-submitted');
      attempt.report('frame');
      if (!('fenceSync' in context)) {
        context.finish();
        if (context.isContextLost()) failed();
        else complete();
        return;
      }
      sync = context.fenceSync(context.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (!sync) { failed(); return; }
      context.flush();
      const waitForGpu = () => {
        if (!sync || disposed) return;
        cancelAnimationFrame(poll);
        window.clearTimeout(backupTimer);
        const result = context.clientWaitSync(sync, 0, 0);
        if (result === context.WAIT_FAILED || context.isContextLost()) failed();
        else if (result === context.TIMEOUT_EXPIRED) {
          poll = requestAnimationFrame(waitForGpu);
          // Backup poll keeps fence completion progressing even if rAF is
          // briefly throttled during a multi-tab reload or focus transition.
          backupTimer = window.setTimeout(waitForGpu, 40);
        } else complete();
      };
      poll = requestAnimationFrame(waitForGpu);
      backupTimer = window.setTimeout(waitForGpu, 40);
    };

    const requestFirstFrame = () => {
      if (disposed || context.isContextLost()) return;
      scene.onAfterRender = afterRender;
      invalidate();
      // Safety retry in demand mode if a frame was skipped before the scene had draws.
      invalidateRetry = window.setTimeout(() => {
        if (!disposed && scene.onAfterRender === afterRender) requestFirstFrame();
      }, 150);
    };

    gl.domElement.addEventListener('webglcontextlost', failed);
    void warmupSceneShaders(gl, scene, camera).then(
      () => {
        if (disposed) return;
        if (context.isContextLost()) { failed(); return; }
        requestFirstFrame();
      },
      () => {
        if (!disposed) requestFirstFrame();
      },
    );
    return () => {
      disposed = true;
      cleanupFrame();
      gl.domElement.removeEventListener('webglcontextlost', failed);
    };
  }, [attempt, camera, gl, invalidate, scene]);
  return null;
}
