import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import type { SceneFrameAttempt } from './GameStartup';

function mark(name: string) {
  performance.clearMarks(name);
  performance.mark(name);
}

export function SceneFirstFrame({ attempt }: { attempt: SceneFrameAttempt }) {
  const { gl, scene, camera, invalidate } = useThree();
  useEffect(() => {
    const context = gl.getContext();
    if (context.isContextLost()) {
      attempt.report('error');
      return;
    }
    const previous = scene.onAfterRender;
    let sync: WebGLSync | null = null;
    let poll = 0;
    mark('game-loading:scene-mounted');
    attempt.report('warmup');

    const cleanupFrame = () => {
      if (scene.onAfterRender === afterRender) scene.onAfterRender = previous;
      cancelAnimationFrame(poll);
      if (sync && 'deleteSync' in context) context.deleteSync(sync);
      sync = null;
    };
    const complete = () => {
      cleanupFrame();
      mark('game-loading:first-frame-ready');
      attempt.report('ready');
    };
    const failed = () => {
      cleanupFrame();
      attempt.report('error');
    };
    const afterRender: typeof scene.onAfterRender = (...args) => {
      previous.apply(scene, args);
      if (args[2] !== camera || gl.getRenderTarget() || !gl.info.render.calls) return;
      scene.onAfterRender = previous;
      if (context.isContextLost()) { failed(); return; }

      // This covered display pass uploads the live textures and compiles the
      // shader variants Three actually draws, including the shadow pass.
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
        if (!sync) return;
        const result = context.clientWaitSync(sync, 0, 0);
        if (result === context.WAIT_FAILED || context.isContextLost()) failed();
        else if (result === context.TIMEOUT_EXPIRED) poll = requestAnimationFrame(waitForGpu);
        else complete();
      };
      poll = requestAnimationFrame(waitForGpu);
    };
    scene.onAfterRender = afterRender;
    gl.domElement.addEventListener('webglcontextlost', failed);
    invalidate();
    return () => {
      cleanupFrame();
      gl.domElement.removeEventListener('webglcontextlost', failed);
    };
  }, [attempt, camera, gl, invalidate, scene]);
  return null;
}
