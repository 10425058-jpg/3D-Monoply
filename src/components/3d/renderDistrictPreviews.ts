import * as THREE from 'three';
import { DISTRICT_NAMES, type District } from '../../data/boardData';
import { createClassicDevelopmentGeometry } from './classicDevelopmentGeometry';
import { arcadeDevelopment, classicBuildingPositions, classicStages, developmentLevels, unassignedDevelopmentColor } from './propertyDevelopments';
import { createPropertyDevelopmentKit, groupDevelopmentPieces } from './propertyDevelopmentKit';
import type { ArcadeLevel } from '../../types/game';

/** Bake the deed art from the same model recipes used on the board, with a depth-tested owner mask. */
export function renderDistrictPreviews(mode: 'arcade' | 'classic' = 'arcade') {
  const classic = mode === 'classic';
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  const width = 320, height = classic ? 220 : 280;
  renderer.setSize(width, height, false);
  renderer.setClearColor(0, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const halfWidth = classic ? .91 : 1.035;
  const halfHeight = halfWidth * height / width;
  const camera = new THREE.OrthographicCamera(-halfWidth, halfWidth, halfHeight, -halfHeight, .1, 18);
  scene.add(new THREE.HemisphereLight('#fff4e0', '#9da7c8', 1.43));
  const sunlight = new THREE.DirectionalLight('#fff3dc', 2.65);
  sunlight.position.set(-2.6, 5.9, 3.7);
  sunlight.castShadow = true;
  sunlight.shadow.mapSize.set(512, 512);
  Object.assign(sunlight.shadow.camera, { left: -1.55, right: 1.55, top: 1.7, bottom: -1.2, near: 3, far: 9 });
  sunlight.shadow.normalBias = .009;
  sunlight.shadow.bias = -.0003;
  scene.add(sunlight);
  const fill = new THREE.DirectionalLight('#ccddff', 1.15);
  fill.position.set(4, 2, -2);
  scene.add(fill);

  const kit = createPropertyDevelopmentKit();
  const classicGeometry = createClassicDevelopmentGeometry();
  const stone = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .66 });
  const gold = new THREE.MeshStandardMaterial({ color: unassignedDevelopmentColor, roughness: .59 });
  const matte = new THREE.MeshBasicMaterial();
  const depth = new THREE.MeshBasicMaterial({ colorWrite: false });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), new THREE.ShadowMaterial({ opacity: .20 }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -.003;
  shadow.receiveShadow = true;
  scene.add(shadow);

  function capture(district: District, level: ArcadeLevel | typeof classicStages[number]) {
    const aim = classic ? (level === 5 ? .38 : .22) : [.29, .41, .60, .81][level];
    camera.position.set(1.8, aim + 1.66, 4.5);
    camera.lookAt(0, aim, 0);
    const group = new THREE.Group();
    const instances: THREE.InstancedMesh[] = [];
    const ownerMeshes = new Set<THREE.InstancedMesh>();
    scene.add(group);
    try {
      if (classic) {
        const model = classicGeometry.get(district, level === 5 ? 'hotel' : 'cottage');
        for (const [x] of classicBuildingPositions(level, .68)) {
          const body = new THREE.Mesh(model.body, stone);
          const accents = new THREE.Mesh(model.heraldry, gold);
          body.castShadow = body.receiveShadow = true;
          body.position.x = accents.position.x = x;
          group.add(body, accents);
        }
      } else {
        const pieces = arcadeDevelopment(district, level as ArcadeLevel).pieces;
        const color = new THREE.Color();
        for (const owner of [false, true]) {
          for (const batch of groupDevelopmentPieces(pieces.filter(piece => (piece.color === null) === owner)).values()) {
            const { shape, finish } = batch[0];
            const mesh = new THREE.InstancedMesh(kit.geometry[shape], kit.materials[finish], batch.length);
            batch.forEach((piece, index) => {
              mesh.setMatrixAt(index, piece.matrix);
              mesh.setColorAt(index, color.set(piece.color ?? unassignedDevelopmentColor));
            });
            mesh.castShadow = finish === 'satin';
            mesh.receiveShadow = finish !== 'glass';
            if (owner) ownerMeshes.add(mesh);
            instances.push(mesh);
            group.add(mesh);
          }
        }
      }

      renderer.render(scene, camera);
      const image = renderer.domElement.toDataURL('image/webp', .94);
      if (classic) return { district, level, image };

      // Draw the rest of the model into depth first so hidden accents stay hidden.
      for (const mesh of instances) {
        mesh.material = ownerMeshes.has(mesh) ? matte : depth;
        mesh.renderOrder = ownerMeshes.has(mesh) ? 1 : 0;
      }
      shadow.visible = renderer.shadowMap.enabled = false;
      renderer.render(scene, camera);
      const ownerMask = renderer.domElement.toDataURL('image/webp', .87);
      shadow.visible = renderer.shadowMap.enabled = true;
      return { district, level, image, ownerMask };
    } finally {
      scene.remove(group);
      for (const mesh of instances) mesh.dispose();
    }
  }

  try {
    const levels = classic ? classicStages : developmentLevels;
    return (Object.keys(DISTRICT_NAMES) as District[]).flatMap(district => levels.map(level => capture(district, level)));
  } finally {
    kit.dispose();
    classicGeometry.dispose();
    for (const material of [stone, gold, matte, depth, shadow.material]) material.dispose();
    shadow.geometry.dispose();
    sunlight.shadow.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  }
}
