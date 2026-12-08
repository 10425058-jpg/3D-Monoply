import { useLayoutEffect } from 'react';
import { Mesh, Texture, type Object3D, type BufferGeometry, type Material } from 'three';

type Resource = BufferGeometry | Material | Texture;
const resources = new Set<Resource>();
let renderers = 0;

/** Cached glTF objects and Three's shared sprite geometry keep their CPU data.
 * Release their WebGL bindings once the last game renderer has left, including
 * listeners that otherwise keep retired WebGL contexts and canvases reachable. */
export function retainGameRendererResources() {
  renderers++;
  return () => {
    renderers--;
    if (renderers) return;
    // Canvas disconnects in the same passive cleanup. A replacement mounted
    // in that commit, including Strict Mode's replay, retains shared bindings.
    queueMicrotask(() => {
      if (renderers) return;
      for (const resource of resources) resource.dispose();
      resources.clear();
    });
  };
}

export function rememberSharedGpuResource(resource: Resource) {
  resources.add(resource);
}

export function rememberSharedGpuMaterial(material: Material) {
  if (resources.has(material)) return;
  rememberSharedGpuResource(material);
  for (const value of Object.values(material)) {
    if (value instanceof Texture) rememberSharedGpuResource(value);
  }
}

export function useCachedGpuTexture(texture: Texture) {
  useLayoutEffect(() => { rememberSharedGpuResource(texture); }, [texture]);
}

export function useCachedGpuModel(scene: Object3D) {
  useLayoutEffect(() => {
    scene.traverse(object => {
      if (!(object instanceof Mesh)) return;
      rememberSharedGpuResource(object.geometry);
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      materials.forEach(rememberSharedGpuMaterial);
    });
  }, [scene]);
}
