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
