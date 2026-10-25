import assert from 'node:assert/strict';
import test from 'node:test';
import { measureVolume, makeBox } from 'replicad';
import { createExample55PCutter, EXAMPLE55_P_DEFAULT_ANGLE } from '../example55-cutting.js';
import { createExample55Construction } from '../chapter5-projection-geometry.js';
import { loadExactKernel } from './helpers/exact-kernel.mjs';
import { example55Measurements, example55DimensionSvg, example55DimensionProjection } from '../compound-mechanical-presentation.js';

const kernel = await loadExactKernel();

function expectedVolume(values) {
  const a = Number.isFinite(values.angleDeg) ? values.angleDeg : EXAMPLE55_P_DEFAULT_ANGLE;
  const slope = Math.tan(a * Math.PI / 180), cx = -1 + (values.x || 0), cy = 1.65 + (values.y || 0);
  const cuts = [-2.2, 2.2, cx - cy / slope, cx + (2.7 - cy) / slope].filter(x => x >= -2.2 && x <= 2.2).sort((a, b) => a - b);
  const height = x => Math.max(0, Math.min(2.7, cy + (x - cx) * slope));
  return cuts.slice(1).reduce((area, x, i) => area + (x - cuts[i]) * (height(x) + height(cuts[i])) / 2, 0) * 2.8 * 1000;
}

test('default P inclination preserves the original cutting line exactly', () => {
  const c = createExample55PCutter();
  assert.ok(Math.abs(c.pLow.x + 2.45) < 1e-12);
  assert.ok(Math.abs(c.pLow.y - 0.35) < 1e-12);
  assert.ok(Math.abs(c.pHigh.x - 0.45) < 1e-12);
  assert.ok(Math.abs(c.pHigh.y - 2.95) < 1e-12);
  const shape = kernel.buildExample55({ appliedCutters: ['cut-p'] });
  assert.ok(Math.abs(measureVolume(shape) - expectedVolume({})) < 1e-5);
  shape.delete();
});

test('rotated cutter is rigid and exact cuts equal the independent clipped-plane volume', () => {
  const reference = createExample55PCutter().polygon;
  for (const angleDeg of [25, 30, 55]) for (const x of [-0.45, 0.45]) for (const y of [-0.25, 0.25]) {
    const values = { angleDeg, x, y }, c = createExample55PCutter(values);
    for (let i = 0; i < 3; i++) {
      const j = (i + 1) % 3;
      const length = p => Math.hypot(p[i][0] - p[j][0], p[i][1] - p[j][1]);
      assert.ok(Math.abs(length(reference) - length(c.polygon)) < 1e-12, 'changing angle is a rigid rotation');
    }
    const shape = kernel.buildExample55({ appliedCutters: ['cut-p'], cutterValues: { 'cut-p': values } });
    assert.ok(Math.abs(measureVolume(shape) - expectedVolume(values)) < 1e-4, `finite cutter outer faces must not intrude: ${JSON.stringify(values)}`);
    shape.delete();
  }
});

test('30-degree front HLR edge and construction use the same translated plane', () => {
  const values = { x: 0.2, y: -0.1, angleDeg: 30 };
  const construction = createExample55Construction({ cutterValues: { 'cut-p': values } });
  const shape = kernel.buildExample55({ appliedCutters: ['cut-p'], cutterValues: { 'cut-p': values } });
  const projection = kernel.projection(shape, 'front', kernel.TEXTBOOK_PROJECTION_CAMERAS.front, 'example-5-5');
  const lines = projection.visiblePathData.flatMap(path => [...path.matchAll(/M (-?[\d.]+) (-?[\d.]+) L (-?[\d.]+) (-?[\d.]+)/g)]
    .map(([, x1, y1, x2, y2]) => [+x1, +y1, +x2, +y2]));
  const slope = lines.find(([x1, y1, x2, y2]) => Math.abs(x2 - x1) > 1 && Math.abs(y2 - y1) > 1);
  assert.ok(slope, 'the exact HLR must contain the visible P silhouette');
  const [x1, y1, x2, y2] = slope;
  assert.ok(Math.abs(Math.atan(Math.abs((y2 - y1) / (x2 - x1))) * 180 / Math.PI - 30) < 1e-4);
  for (const [x, svgY] of [[x1, y1], [x2, y2]]) assert.ok(Math.abs(construction.pYAt(x / 10) * 10 + svgY) < 1e-5);
  shape.delete();
});

test('B3 measurements separate cutter length from the body intersection and match exact material stops', () => {
  for (const [length, x, expected] of [[50, 0, [44, 0, 0]], [30, 0, [30, 7, 7]], [30, 0.5, [30, 12, 2]], [30, -0.5, [30, 2, 12]]]) {
    const state = { parameters: { slotLength: length / 10 }, cutterValues: { 'cut-slot': { x, z: 0 } },
      appliedCutters: ['cut-p', 'cut-q', 'cut-slot'], activeCutterId: 'cut-slot', display: { showDimensions: true } };
    const m = example55Measurements(state);
    assert.deepEqual([m.coverageLength, m.leftMargin, m.rightMargin], expected);
    assert.equal(m.cutterLength, length);
    assert.equal(m.coverageLength + m.leftMargin + m.rightMargin, 44);
    const shape = kernel.buildExample55({ slotLength: length, appliedCutters: state.appliedCutters, cutterValues: state.cutterValues });
    const material = px => {
      const probe = makeBox([px - 0.1, -0.1, 0.4], [px + 0.1, 0.1, 0.6]);
      const overlap = shape.intersect(probe), volume = measureVolume(overlap);
      overlap.delete(); probe.delete(); return volume;
    };
    assert.ok(material((m.startX + m.endX) / 2) < 1e-8, 'the displayed interval must actually be void');
    for (const [stop, sign, margin] of [[m.startX, -1, m.leftMargin], [m.endX, 1, m.rightMargin]]) {
      if (margin > 0) {
        assert.ok(material(stop + sign * 0.25) > 0.0079, 'outside the stop must remain material');
        assert.ok(material(stop - sign * 0.25) < 1e-8, 'inside the stop must be removed');
      }
    }
    assert.match(example55DimensionSvg(state, 'front'), /data-measurement="example55"/);
    assert.equal(example55DimensionSvg(state, 'top'), '');
    shape.delete();
  }
});

test('dimension margin preserves aligned view scales and leaves original exact frames untouched', () => {
  const front = { frame: [-24, -29, 48, 31], viewBox: '-24 -29 48 31' };
  const side = { frame: [-16, -29, 32, 31], viewBox: '-16 -29 32 31' };
  const plan = { frame: [-24, -16, 48, 32], viewBox: '-24 -16 48 32' };
  const f = example55DimensionProjection(front, 'front', true), s = example55DimensionProjection(side, 'side', true);
  assert.deepEqual(f.frame, [-24, -29, 48, 41]);
  assert.equal(f.frame[1], s.frame[1]); assert.equal(f.frame[3], s.frame[3]);
  assert.equal(f.frame[2], plan.frame[2]); assert.equal(s.frame[2], plan.frame[3]);
  assert.deepEqual(front.frame, [-24, -29, 48, 31]);
  assert.equal(example55DimensionProjection(plan, 'top', true), plan);
});
