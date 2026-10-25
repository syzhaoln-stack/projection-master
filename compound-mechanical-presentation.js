import { createExample55Construction, EXAMPLE55_BODY } from './chapter5-projection-geometry.js';

// Describe the current cutter extent from the same construction used by the
// geometry, including off-centre cutters. This is a dimensional classification;
// it does not replace the exact kernel's topology and projection checks.
export function example55SlotPresentation(state = {}) {
  const construction = createExample55Construction({
    cutterValues: state.cutterValues,
    slotLength: state.parameters?.slotLength
  });
  const lengthGrid = construction.slotLength;
  const lengthMm = Number((lengthGrid * 10).toFixed(6));
  const leftOpen = construction.slotXMin <= EXAMPLE55_BODY.xMin + 1e-7;
  const rightOpen = construction.slotXMax >= EXAMPLE55_BODY.xMax - 1e-7;
  const through = leftOpen && rightOpen;
  const applied = (state.appliedCutters || []).includes('cut-slot');
  const extent = through ? 'through' : leftOpen || rightOpen ? 'one-end' : 'internal';
  const label = through ? '全长贯穿槽' : '局部切槽';
  const extentNote = through
    ? '刀具跨过实体左右两端，形成沿全长贯穿的底部槽。'
    : extent === 'one-end'
      ? `刀具只到达${leftOpen ? '左' : '右'}端，另一端保留止端。`
      : '刀具左右两端均止于实体内部，不能再按全长贯穿槽读图。';
  return {
    lengthGrid, lengthMm, leftOpen, rightOpen, through, extent, applied, label,
    valueLabel: `${lengthGrid}格（${lengthMm} mm）`,
    operationLabel: applied ? `B3${label}` : 'B3底部开槽（待切）',
    resultNote: applied
      ? `B3刀具总长 ${lengthGrid}格（${lengthMm} mm）：${extentNote}请对照当前实体核对三视图中的止端与遮挡图线。`
      : `B3刀具总长 ${lengthGrid}格（${lengthMm} mm），当前尚未执行此切除。执行后再检查开槽范围与三视图。`
  };
}

export function formatCompoundParameter(lessonId, parameter, value) {
  if (lessonId === 'example-5-5' && parameter.id === 'slotLength') {
    return `${value}格（${Number((value * 10).toFixed(6))} mm）`;
  }
  return `${value}${parameter.unit}`;
}

// All lengths are evaluated on the original body's X datum, not on an oblique
// surface. In particular, a 50 mm cutter intersects a 44 mm body over 44 mm.
export function example55Measurements(state = {}) {
  const c = createExample55Construction({ cutterValues: state.cutterValues, slotLength: state.parameters?.slotLength });
  const mm = value => Number((value * 10).toFixed(6));
  return { cutterLength: mm(c.slotLength), coverageLength: mm(c.slotXMax - c.slotXMin),
    leftMargin: mm(c.slotXMin - EXAMPLE55_BODY.xMin), rightMargin: mm(EXAMPLE55_BODY.xMax - c.slotXMax),
    bodyLength: mm(EXAMPLE55_BODY.xMax - EXAMPLE55_BODY.xMin), startX: mm(c.slotXMin), endX: mm(c.slotXMax),
    angleDeg: c.pCutter.angleDeg, pivot: c.pCutter.pivot.map(mm),
    slotApplied: (state.appliedCutters || []).includes('cut-slot'), pApplied: (state.appliedCutters || []).includes('cut-p') };
}

export function example55DimensionSvg(state, view) {
  if (view !== 'front' || !state.display?.showDimensions) return '';
  const m = example55Measurements(state);
  const fmt = value => Number(value.toFixed(2));
  let drawing = '';
  if (state.activeCutterId === 'cut-p' && m.pApplied) {
    const [x, y] = [m.pivot[0], -m.pivot[1]], a = m.angleDeg * Math.PI / 180, r = 5;
    const ex = x + r * Math.cos(a), ey = y - r * Math.sin(a);
    drawing = `<path d="M ${x} ${y} L ${x + 7} ${y} M ${x} ${y} L ${x + 7 * Math.cos(a)} ${y - 7 * Math.sin(a)}"/><path d="M ${x + r} ${y} A ${r} ${r} 0 0 0 ${ex} ${ey}"/><text x="${x + 8}" y="${y - 1}" text-anchor="start">${fmt(m.angleDeg)}°</text>`;
  } else if (m.slotApplied) {
    const xs = [-22, m.startX, m.endX, 22];
    const intervals = [[xs[0], xs[1]], [xs[1], xs[2]], [xs[2], xs[3]]];
    drawing = [...new Set(xs)].map(x => `<path d="M ${x} 0.8 L ${x} 7.5"/>`).join('');
    drawing += intervals.filter(([a, b]) => b - a > 0.01).map(([a, b]) => {
      const h = Math.min(0.8, (b - a) / 4), mid = (a + b) / 2;
      return `<path d="M ${a} 6 L ${b} 6"/><path fill="currentColor" d="M ${a} 6 L ${a + h} 5.68 L ${a + h} 6.32 Z M ${b} 6 L ${b - h} 5.68 L ${b - h} 6.32 Z"/><text x="${mid}" y="4.65">${fmt(b - a)}</text>`;
    }).join('');
  }
  return drawing ? `<g data-measurement="example55" color="#087c83" stroke="currentColor" stroke-width="0.12" fill="none" stroke-linecap="butt"><style>text{font:2.3px Arial,sans-serif;fill:#087c83;stroke:#fff;stroke-width:.8px;paint-order:stroke;stroke-linejoin:round;text-anchor:middle}</style>${drawing}</g>` : '';
}

export function example55DimensionProjection(item, view, enabled) {
  if (!item || !enabled || !['front', 'side'].includes(view)) return item;
  const frame = item.frame ? [...item.frame] : item.viewBox.split(/\s+/).map(Number);
  // Both elevations receive exactly the same lower margin: height remains
  // aligned with the side view and horizontal scale remains aligned with plan.
  frame[3] += 10;
  return { ...item, frame, viewBox: frame.join(' ') };
}
