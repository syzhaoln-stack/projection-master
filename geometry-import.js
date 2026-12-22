import * as THREE from 'three';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { occtResultToTriangleSoup, STEP_IMPORT_OPTIONS, isStepExtension, SUPPORTED_MODEL_EXTENSIONS } from './model-import.js';

export function extractGeometryFromParsed(parsed) {
  // OBJ返回Group，STL返回BufferGeometry
  if (parsed.isBufferGeometry) return parsed.clone();
  const geos = [];
  parsed.updateMatrixWorld(true);
  parsed.traverse(child => {
    if (!child.isMesh || !child.geometry) return;
    const g = child.geometry.clone();
    g.applyMatrix4(child.matrixWorld);
    const pure = new THREE.BufferGeometry();
    pure.setAttribute('position', g.attributes.position.clone());
    if (g.index) pure.setIndex(g.index.clone());
    geos.push(g.index ? pure.toNonIndexed() : pure);
    g.dispose();
  });
  if (!geos.length) return null;
  let total = 0; geos.forEach(g => total += g.attributes.position.count);
  const merged = new Float32Array(total * 3);
  let offset = 0; geos.forEach(g => { merged.set(g.attributes.position.array, offset); offset += g.attributes.position.array.length; g.dispose(); });
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(merged, 3));
  out.computeVertexNormals();
  return out;
}

const objLoader = new OBJLoader();
const stlLoader = new STLLoader();
const gltfLoader = new GLTFLoader(new THREE.LoadingManager().setURLModifier(url => {
  if (!/^(data|blob):/i.test(url)) throw new Error('请导入已内嵌资源的 GLB 或 GLTF。');
  return url;
}));
const OCCT_DIST_URL = new URL('./occt/', document.baseURI).href;
let occtRuntimePromise = null;

function loadOcctScript() {
  if (typeof globalThis.occtimportjs === 'function') return Promise.resolve();
  return new Promise((resolve, reject) => {
    const existing = document.querySelector('script[data-occt-import-js]');
    if (existing) {
      existing.addEventListener('load', resolve, { once: true });
      existing.addEventListener('error', () => reject(new Error('STEP 解析组件加载失败。')), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = `${OCCT_DIST_URL}occt-import-js.js`;
    script.async = true;
    script.dataset.occtImportJs = 'true';
    script.addEventListener('load', resolve, { once: true });
    script.addEventListener('error', () => script.remove(), { once: true });
    script.addEventListener('error', () => reject(new Error('STEP 解析组件加载失败，请检查网络连接。')), { once: true });
    document.head.appendChild(script);
  });
}

async function getOcctRuntime() {
  if (!occtRuntimePromise) {
    occtRuntimePromise = loadOcctScript()
      .then(() => {
        if (typeof globalThis.occtimportjs !== 'function') {
          throw new Error('STEP 解析组件未正确初始化。');
        }
        return globalThis.occtimportjs({
          locateFile: file => new URL(file, OCCT_DIST_URL).href
        });
      })
      .catch(error => {
        occtRuntimePromise = null;
        throw error;
      });
  }
  return occtRuntimePromise;
}

async function parseStepGeometry(data) {

  const occt = await getOcctRuntime();
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  const result = occt.ReadStepFile(bytes, { ...STEP_IMPORT_OPTIONS });
  const triangleSoup = occtResultToTriangleSoup(result);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(triangleSoup.positions, 3));
  if (triangleSoup.normals) {
    geometry.setAttribute('normal', new THREE.BufferAttribute(triangleSoup.normals, 3));
  } else {
    geometry.computeVertexNormals();
  }
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  geometry.userData.stepMeshCount = triangleSoup.meshCount;
  geometry.userData.stepTriangleCount = triangleSoup.triangleCount;
  return geometry;
}

// 按扩展名解析为统一几何；STEP 在浏览器内经 OpenCascade/WASM 三角化后接入同一投影链路
export async function parseModelData(data, ext) {
  if (isStepExtension(ext)) {
    return parseStepGeometry(data);
  }
  if (ext === 'stl') {
    return extractGeometryFromParsed(stlLoader.parse(data));  // data: ArrayBuffer
  }
  if (ext === 'obj') {
    return extractGeometryFromParsed(objLoader.parse(data));  // data: text
  }
  if (ext === 'glb' || ext === 'gltf') {
    const gltf = await gltfLoader.parseAsync(data, '');        // data: ArrayBuffer
    return extractGeometryFromParsed(gltf.scene);
  }
  throw new Error(`仅支持 ${SUPPORTED_MODEL_EXTENSIONS.map(item => item.toUpperCase()).join(' / ')}。`);
}
