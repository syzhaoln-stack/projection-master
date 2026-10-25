import assert from 'node:assert/strict';
import test from 'node:test';
import { example55SlotPresentation, formatCompoundParameter } from '../compound-mechanical-presentation.js';
import { createCompoundLessonState, getCompoundLesson } from '../compound-projection-lessons.js';

const completeState = () => ({
  ...createCompoundLessonState(getCompoundLesson('example-5-5')),
  appliedCutters: ['cut-p', 'cut-q', 'cut-slot']
});

test('example 5-5 labels the default and shortened slot from current extents', () => {
  const state = completeState();
  let presentation = example55SlotPresentation(state);
  assert.equal(presentation.extent, 'through');
  assert.equal(presentation.lengthMm, 50);
  assert.match(presentation.operationLabel, /全长贯穿槽/);
  state.parameters.slotLength = 3;
  presentation = example55SlotPresentation(state);
  assert.equal(presentation.extent, 'internal');
  assert.equal(presentation.lengthMm, 30);
  assert.equal(presentation.operationLabel, 'B3局部切槽');
  assert.match(presentation.resultNote, /均止于实体内部/);
});

test('moving a long slot off-centre must not keep a false through-slot label', () => {
  const state = completeState();
  state.cutterValues['cut-slot'].x = 1.2;
  const presentation = example55SlotPresentation(state);
  assert.equal(presentation.extent, 'one-end');
  assert.equal(presentation.leftOpen, false);
  assert.equal(presentation.rightOpen, true);
  assert.match(presentation.resultNote, /只到达右端/);
  assert.equal(presentation.operationLabel, 'B3局部切槽');
});

test('a proposed cutter length never claims the cut has already happened', () => {
  const state = createCompoundLessonState(getCompoundLesson('example-5-5'));
  const presentation = example55SlotPresentation(state);
  assert.equal(presentation.applied, false);
  assert.match(presentation.operationLabel, /待切/);
  assert.match(presentation.resultNote, /尚未执行/);
});

test('both grid and millimetres stay legible at valid parameter extremes', () => {
  const parameter = getCompoundLesson('example-5-5').parameters[0];
  assert.equal(formatCompoundParameter('example-5-5', parameter, 1.4), '1.4格（14 mm）');
  assert.equal(formatCompoundParameter('example-5-5', parameter, 5.4), '5.4格（54 mm）');
  assert.equal(formatCompoundParameter('example-5-6', { id: 'height', unit: '格' }, 2), '2格');
});
