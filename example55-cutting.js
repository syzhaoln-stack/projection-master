// P is a plane perpendicular to the front projection plane. Angle is measured
// counter-clockwise from +X in the front view; translations use teaching grids.
export const EXAMPLE55_P_DEFAULT_ANGLE = Math.atan2(2.6, 2.9) * 180 / Math.PI;
export const EXAMPLE55_P_ANGLE_RANGE = Object.freeze([25, 55]);

export function createExample55PCutter(values = {}) {
  const x = Number.isFinite(values.x) ? values.x : 0;
  const y = Number.isFinite(values.y) ? values.y : 0;
  const angleDeg = Number.isFinite(values.angleDeg)
    ? Math.max(EXAMPLE55_P_ANGLE_RANGE[0], Math.min(EXAMPLE55_P_ANGLE_RANGE[1], values.angleDeg))
    : EXAMPLE55_P_DEFAULT_ANGLE;
  const delta = (angleDeg - EXAMPLE55_P_DEFAULT_ANGLE) * Math.PI / 180;
  const c = Math.cos(delta), s = Math.sin(delta);
  const pivot = [-1 + x, 1.65 + y];
  const rotate = ([px, py], scale = 1) => {
    const dx = (px + 1) * scale, dy = (py - 1.65) * scale;
    return [pivot[0] + c * dx - s * dy, pivot[1] + s * dx + c * dy];
  };
  // Expand only along the unchanged cutting half-plane, then rotate rigidly.
  // This keeps the wedge's finite outer faces beyond the 44×27 mm body for
  // every allowed translation/angle, instead of producing unintended cuts.
  const polygon = [[-2.45, 2.95], [-2.45, 0.35], [0.45, 2.95]].map(p => rotate(p, 2));
  const [pLow, pHigh] = [[-2.45, 0.35], [0.45, 2.95]].map(p => rotate(p));
  return { angleDeg, pivot, polygon, pLow: { x: pLow[0], y: pLow[1] }, pHigh: { x: pHigh[0], y: pHigh[1] } };
}
