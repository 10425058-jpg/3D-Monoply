import * as THREE from 'three';
import { DISTRICT_NAMES, type District } from '../../data/boardData';
import { createRoyalBoardKit, groupBoardPieces, royalStone } from './royalBoardKit';
import { districtDevelopment } from './royalDistricts';

/** Studio renders of the same geometry used by the live board. Called by the graphics audit. */
export function renderDistrictPreviews() {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(320, 280, false);
  renderer.setClearColor(0, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1.06, 1.06, .9275, -.9275, .1, 18);
  camera.position.set(2.4, 2.12, 3.6);
  camera.lookAt(0, .57, 0);
  scene.add(new THREE.HemisphereLight('#fff6e3', '#a799ad', 1.45));
  const sunlight = new THREE.DirectionalLight('#fff0d5', 2.65);
  sunlight.position.set(-2.5, 4, 3.5);
  scene.add(sunlight);
  const fill = new THREE.DirectionalLight('#dce8ff', .9);
  fill.position.set(4, 2, -2);
  scene.add(fill);
  const kit = createRoyalBoardKit();
  const color = new THREE.Color();
  try {
    return (Object.keys(DISTRICT_NAMES) as District[]).flatMap(district => ([0, 1, 2, 3] as const).map(level => {
      const group = new THREE.Group();
      for (const batch of groupBoardPieces(districtDevelopment(district, level, royalStone.sapphire).pieces).values()) {
        const { shape, finish } = batch[0];
        const mesh = new THREE.InstancedMesh(kit.geometry[shape], kit.materials[finish], batch.length);
        batch.forEach((piece, index) => {
          mesh.setMatrixAt(index, piece.matrix);
          mesh.setColorAt(index, color.set(piece.color));
        });
        group.add(mesh);
      }
      scene.add(group);
      renderer.render(scene, camera);
      const image = renderer.domElement.toDataURL('image/webp', .87);
      scene.remove(group);
      for (const mesh of group.children as THREE.InstancedMesh[]) mesh.dispose();
      return { district, level, image };
    }));
  } finally {
    kit.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  }
}
