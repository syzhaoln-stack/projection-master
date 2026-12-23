// Precompute the same verified shapes used by the projection desk. This keeps
// the first visit quick on a classroom PC and allows fully offline STEP import.
import { createHash } from 'node:crypto';
import { deflateSync } from 'node:zlib';
import { readFile, mkdir, writeFile, copyFile, access, cp } from 'node:fs/promises';
import { join } from 'node:path';
import { loadExactKernel } from '../tests/helpers/exact-kernel.mjs';
import { createTextbookMechanicalModels } from '../textbook-mechanical-models.js';
import { auditTextbookMechanicalShape,buildTextbookMechanicalShape } from '../textbook-mechanical-geometry.js';
import { devices, materials } from '../print/profiles.js';
import { prepareBrackets } from './prepare-brackets.mjs';
import { prepareCases } from './prepare-cases.mjs';
import { prepareProjectionSheet } from './prepare-projection-sheet.mjs';
import { prepareReadings } from './prepare-readings.mjs';
import { prepareAssemblyParts } from './assembly-parts.mjs';
import { prepareSpecimens } from './fit-specimen.mjs';
import { prepareTutor } from './prepare-tutor.mjs';

const dir = '.cache/print-public';
const parts = join(dir, 'parts');
const occt = join(dir, 'occt');
const api = join(dir, '_print');
await Promise.all([parts, occt, api].map(p => mkdir(p, { recursive: true })));
await cp('course',join(dir,'course'),{recursive:true});
await cp('assets/print-cases',join(dir,'cases'),{recursive:true});
// Static hosts have the visual lab and file import. The loopback service
// replaces this one response with the capabilities of the local computer.
await writeFile(join(api,'capabilities.json'),JSON.stringify({slice:false,ai:false}));
await writeFile(join(api,'profiles.json'),JSON.stringify({devices,materials}));
for (const file of ['occt-import-js.js','occt-import-js.wasm','license.occt.txt','license.occt-import-js.txt']) {
  await copyFile(join('node_modules/occt-import-js/dist', file), join(occt, file));
}
const key = createHash('sha256');
for (const file of ['tools/prepare-print-parts.mjs','tests/helpers/exact-kernel.mjs','replicad-kernel-worker.js',
  'example55-cutting.js','textbook-mechanical-contract.json','textbook-mechanical-geometry.js',
  'textbook-mechanical-models.js','package-lock.json']) key.update(await readFile(file));
const hash = key.digest('hex');
let kernel,lesson;
const models = createTextbookMechanicalModels({
  auditLesson: p => kernel.auditLesson(lesson={...p, printCopy:true}),
  auditMechanical: id => auditTextbookMechanicalShape(id)
});
const ids = Object.keys(models);
const stamp = '.cache/catalog-hash';
if (await readFile(stamp, 'utf8').catch(() => '') === hash &&
    await Promise.all(ids.flatMap(id => ['.bin','.step'].map(ext=>access(join(parts,id+ext))))).then(() => true, () => false)) {
  console.log('Print catalog up to date');
} else {
  kernel = await loadExactKernel();
  for (const id of ids) {
    const model = models[id];
    lesson=null;
    await model.load();
    const { facts, renderMesh: { faces }, projections } = model.getFabricationSource();
    if (!facts.passed || facts.solidCount !== 1) throw new Error('Invalid textbook geometry ' + id);
    const data = { facts, projections, renderMesh: {faces: {
      vertices: Array.from(faces.vertices), triangles: Array.from(faces.triangles), normals: Array.from(faces.normals || [])
    }}};
    const compressed = deflateSync(JSON.stringify(data), {level:9});
    await writeFile(join(parts, id + '.bin'), compressed);
    const solid=lesson?kernel['buildExample'+lesson.lessonId.replace(/\D/g,'')](lesson):buildTextbookMechanicalShape(id);
    const step=await solid.blobSTEP();
    await writeFile(join(parts,id+'.step'),new Uint8Array(await step.arrayBuffer()));
    console.log(model.name, faces.triangles.length/3, 'triangles,', compressed.length, 'bytes');
  }
  await writeFile(stamp, hash);
}
await prepareReadings(dir, async()=>kernel??=await loadExactKernel());
await prepareBrackets(dir, async()=>kernel??=await loadExactKernel());
await prepareCases(dir, async()=>kernel??=await loadExactKernel());
await prepareProjectionSheet(dir);
await prepareTutor(dir);
await prepareAssemblyParts(dir, async()=>kernel??=await loadExactKernel());
await prepareSpecimens(dir, async()=>kernel??=await loadExactKernel());
