import assert from 'node:assert/strict';
import test from 'node:test';
import { Box3, Vector3 } from 'three';
import { BOARD_SPACES, DISTRICT_NAMES, getSpaceTransform, type District } from '../src/data/boardData';
import { arcadePlotPlacement } from '../src/components/3d/arcadePropertyLayout';
import { createClassicDevelopmentGeometry } from '../src/components/3d/classicDevelopmentGeometry';
import { arcadeDevelopment, classicBuildingPositions, classicDevelopment, classicStages, developmentLevels } from '../src/components/3d/propertyDevelopments';
import { createPropertyDevelopmentKit, groupDevelopmentPieces, type DevelopmentPiece } from '../src/components/3d/propertyDevelopmentKit';
import { royalStone } from '../src/components/3d/royalBoardKit';

const districts = Object.keys(DISTRICT_NAMES) as District[];

function pieceBounds(kit: ReturnType<typeof createPropertyDevelopmentKit>, pieces: readonly DevelopmentPiece[]) {
  const box = new Box3(), vertex = new Vector3();
  for (const piece of pieces) {
    const positions = kit.geometry[piece.shape].getAttribute('position');
    for (let index = 0; index < positions.count; index++) {
      box.expandByPoint(vertex.fromBufferAttribute(positions, index).applyMatrix4(piece.matrix));
    }
  }
  return box;
}

const architecture = (pieces: readonly DevelopmentPiece[]) =>
  pieces.filter(piece => piece.color === royalStone.sapphire).map(piece => piece.shape).sort().join(',');

test('all Arcade developments fit the V18 lot and progress in height with district-specific roofs', () => {
  const kit = createPropertyDevelopmentKit();
  const roofs = new Map<number, Set<string>>();
  try {
    for (const district of districts) {
      let previous = 0;
      for (const level of developmentLevels) {
        const { pieces } = arcadeDevelopment(district, level);
        const bounds = pieceBounds(kit, pieces);
        assert.ok(bounds.min.x >= -.675 && bounds.max.x <= .675, `${district} ${level} extends outside the lot width`);
        assert.ok(bounds.min.z >= -.342 && bounds.max.z <= .342, `${district} ${level} extends outside the lot depth`);
        assert.ok(bounds.min.y >= -1e-6 && bounds.max.y < 1.7, `${district} ${level} exceeds its vertical envelope`);
        assert.ok(bounds.max.y > previous + .12, `${district} ${level} needs a clear step in height`);
        previous = bounds.max.y;
        assert(pieces.some(piece => piece.color === null && piece.shape === 'plinth'), 'The owner colors the plot border');
        assert(pieces.some(piece => piece.color === null && piece.shape === 'banner'), 'The owner colors the flag');
        if (level === 0) continue;
        assert(pieces.some(piece => piece.color === null && piece.shape === 'box'), 'The owner colors architectural accents');
        if (level === 3) assert(pieces.some(piece => piece.shape === 'dome'), 'Hotels have a domed tower');
        const signature = architecture(pieces);
        assert.notEqual(signature, '');
        const family = roofs.get(level) ?? new Set();
        family.add(signature);
        roofs.set(level, family);
      }
    }
    for (const signatures of roofs.values()) {
      assert.equal(signatures.size, districts.length, 'Every district has a distinct roof composition at each built stage');
    }
    const allHotels = BOARD_SPACES.filter(space => space.type === 'property')
      .flatMap(space => arcadeDevelopment(space.colorGroup as District, 3).pieces);
    assert(groupDevelopmentPieces(allHotels).size <= 31, 'A full board batches hotel geometry across district and owner');
  } finally {
    kit.dispose();
  }
});

test('Classic uses a cottage per house and one hotel at the original positions, with batched stone and owner details', () => {
  const kit = createPropertyDevelopmentKit();
  const geometry = createClassicDevelopmentGeometry();
  try {
    for (const district of districts) for (const stage of classicStages) {
      const kind = stage === 5 ? 'hotel' : 'cottage';
      const bounds = pieceBounds(kit, classicDevelopment(district, kind).pieces);
      const width = kind === 'hotel' ? .32 : .163;
      const depth = kind === 'hotel' ? .298 : .163;
      assert.ok(bounds.min.x >= -width && bounds.max.x <= width, `${district} ${kind} exceeds its width`);
      assert.ok(bounds.min.z >= -depth && bounds.max.z <= depth, `${district} ${kind} exceeds its depth`);
      const model = geometry.get(district, kind);
      assert(model.body.hasAttribute('color') && !model.heraldry.hasAttribute('color'));
      assert.strictEqual(geometry.get(district, kind), model, 'Repeated development shares geometry');
    }
    const tile = getSpaceTransform(1);
    const z = -tile.depth / 2 + .34;
    assert.deepEqual(classicBuildingPositions(1, tile.depth), [[0, .13, z]]);
    assert.deepEqual(classicBuildingPositions(2, tile.depth), [[-.19, .13, z], [.19, .13, z]]);
    assert.deepEqual(classicBuildingPositions(3, tile.depth), [[-.38, .13, z], [0, .13, z], [.38, .13, z]]);
    assert.deepEqual(classicBuildingPositions(4, tile.depth), [[-.5700000000000001, .13, z], [-.19000000000000006, .13, z],
      [.18999999999999995, .13, z], [.5700000000000001, .13, z]]);
    assert.deepEqual(classicBuildingPositions(5, tile.depth), [[0, .19, z]]);
    const plot = arcadePlotPlacement(1, null, null);
    assert.equal(plot.position[2], tile.position[2] - (tile.depth / 2 - .363));
  } finally {
    kit.dispose();
    geometry.dispose();
  }
});
