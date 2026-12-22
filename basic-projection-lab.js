import {
  classifyLineLine,
  classifyLineProjection,
  classifyPlaneProjection,
  pointInPlane,
  pointOnLine
} from './basic-projection-math.js';
import {
  LAB_LESSONS,
  LINE_PRESETS,
  PLANE_PRESETS,
  PROJECTION_TYPES,
  RELATION_PRESETS,
  createLabState,
  getLabLesson,
  getLabQuestion
} from './basic-projection-lessons.js';

import { createFoundations } from './reading/foundations.js';
import {worldPoint} from './reading/trihedron.js';
const VIEWS = Object.freeze(['front', 'top', 'side']);
const VIEW_META_DEFAULTS = Object.freeze({ front: '长 × 高', top: '长 × 宽', side: '宽 × 高' });
const TASK_TITLES = Object.freeze({
  projection: '先观察投射线',
  point: '先判断坐标对应',
  line: '比较投影与实长',
  plane: '比较投影与实形',
  relation: '综合三个视图判断'
});
const POINT_VARIANTS = Object.freeze([
  Object.freeze({ x: 1.35, y: 0.85, z: 1.25 }),
  Object.freeze({ x: 0.8, y: 1.45, z: 0.65 }),
  Object.freeze({ x: 0.45, y: 0.65, z: 1.75 })
]);

const COLORS = Object.freeze({
  object: 0x1769aa,
  objectDark: 0x24435d,
  evidence: 0xd89b2b,
  guide: 0x77a8ba,
  guideSoft: 0xa7bbc8,
  plane: 0x8fb7cf,
  secondary: 0x7952a2,
  point: 0xd89b2b
});

const FRAME = Object.freeze({
  frontY: 0,
  topZ: 0,
  sideX: 0
});

function cloneLabState(state) {
  return {
    ...state,
    point: { ...state.point },
    selectedAnswers: [...state.selectedAnswers]
  };
}

function setEquals(first, second) {
  if (first.size !== second.size) return false;
  return [...first].every(value => second.has(value));
}

function cycleValue(options, current) {
  const index = Math.max(0, options.findIndex(option => option.id === current));
  return options[(index + 1) % options.length].id;
}

function lineTeachingAnalysis(result) {
  const kind = result.classification === 'collapsed'
    ? 'accumulated'
    : result.classification === 'foreshortened'
      ? 'shortened'
      : result.classification;
  return { ...result, kind };
}

function planeTeachingAnalysis(result) {
  const kind = result.classification === 'collapsed'
    ? 'accumulated'
    : result.classification === 'foreshortened'
      ? 'similar'
      : result.classification;
  const label = result.classification === 'foreshortened' ? '类似形' : result.label;
  return { ...result, kind, label };
}

function readPoint(point) {
  if (Array.isArray(point)) return { x: point[0], y: point[1], z: point[2] };
  return point;
}

function interpolatePoint(a, b, t) {
  const first = readPoint(a);
  const second = readPoint(b);
  return {
    x: first.x + (second.x - first.x) * t,
    y: first.y + (second.y - first.y) * t,
    z: first.z + (second.z - first.z) * t
  };
}

/**
 * Creates the point/line/plane projection laboratory.
 *
 * The controller deliberately shares the host application's scene, camera and
 * controls. It does not create a renderer and keeps all teaching geometry in
 * one independently visible and disposable root group.
 */
export function createBasicProjectionLab({ THREE, scene, camera, controls, setStatus }) {
  if (!THREE || !scene || !camera || !controls) {
    throw new TypeError('createBasicProjectionLab requires THREE, scene, camera and controls.');
  }

  const doc = globalThis.document;
  const announce = typeof setStatus === 'function' ? setStatus : () => {};
  const labRootGroup = new THREE.Group();
  labRootGroup.name = 'basic_projection_lab_root';
  labRootGroup.visible = false;
  scene.add(labRootGroup);

  let state = createLabState();
  const entry=new URLSearchParams(globalThis.location?.search||'');
  if(entry.get('mode')==='lab'){
    state.lessonId=getLabLesson(entry.get('lesson')).id;
    const selected=entry.get('case');
    const preset={
      line:['linePreset',LINE_PRESETS],plane:['planePreset',PLANE_PRESETS],
      projection:['projectionType',PROJECTION_TYPES],relation:['relationPreset',RELATION_PRESETS]
    }[state.lessonId];
    if(preset&&preset[1].some(p=>p.id===selected))state[preset[0]]=selected;
    const point=entry.get('point')?.split(',').map(Number);
    if(state.lessonId==='point'&&point?.length===3&&point.every(v=>Number.isFinite(v)&&v>=-1.6&&v<=1.8)){
      const [x,y,z]=point.map(v=>Math.round(v*20)/20);state.point={x,y,z};
    }
  }
  let analysis = {};
  let question = null;
  let active = false;
  let disposed = false;
  let cameraSnapshot = null;
  let labCameraView = null;
  const eventController = typeof AbortController === 'function' ? new AbortController() : null;
  const eventOptions = eventController ? { signal: eventController.signal } : undefined;

  const dom = doc ? {
    shell: doc.getElementById('lab-shell'),
    lessonNav: doc.getElementById('lab-lesson-nav'),
    reset: doc.getElementById('lab-reset'),
    kicker: doc.getElementById('lab-kicker'),
    title: doc.getElementById('lab-title'),
    controls: doc.getElementById('lab-context-controls'),
    boardKicker: doc.getElementById('lab-board-kicker'),
    boardTitle: doc.getElementById('lab-board-title'),
    boardState: doc.getElementById('lab-board-state'),
    board: doc.querySelector('.lab-projection-board'),
    correspondence: doc.getElementById('lab-correspondence'),
    phase: doc.getElementById('lab-phase'),
    progress: doc.getElementById('lab-progress'),
    taskTitle: doc.getElementById('lab-task-title'),
    taskPrompt: doc.getElementById('lab-task-prompt'),
    answers: doc.getElementById('lab-answer-options'),
    feedback: doc.getElementById('lab-feedback'),
    primary: doc.getElementById('lab-primary-action'),
    views: {
      front: doc.getElementById('lab-view-front'),
      top: doc.getElementById('lab-view-top'),
      side: doc.getElementById('lab-view-side')
    },
    viewMeta: {
      front: doc.getElementById('lab-view-meta-front'),
      top: doc.getElementById('lab-view-meta-top'),
      side: doc.getElementById('lab-view-meta-side')
    },
    viewLabels: {
      front: doc.getElementById('lab-view-label-front'),
      top: doc.getElementById('lab-view-label-top'),
      side: doc.getElementById('lab-view-label-side')
    },
    viewCards: {
      front: doc.querySelector('[data-lab-view-card="front"]'),
      top: doc.querySelector('[data-lab-view-card="top"]'),
      side: doc.querySelector('[data-lab-view-card="side"]')
    }
  } : {};

  const learning=dom.shell?createFoundations({
    dom,THREE,camera,controls,vector3,group:labRootGroup,isActive:()=>active,
    next(){
      const next=LAB_LESSONS[LAB_LESSONS.findIndex(l=>l.id===state.lessonId)+1];
      if(next)selectLesson(next.id);else doc.querySelector('#doc-tabs [data-mode=compound]')?.click();
    },
    retry(){resetAnswer();renderAll();}
  }):null;

  function ensureUsable() {
    if (disposed) throw new Error('The basic projection lab has been disposed.');
  }

  function vector3(point) {
    // Book figure 3-10. Positive X runs to the left on a front-facing sheet.
    return new THREE.Vector3(...worldPoint(point));
  }

  function disposeMaterial(material, disposedTextures) {
    if (!material) return;
    Object.values(material).forEach(value => {
      if (value?.isTexture && !disposedTextures.has(value)) {
        disposedTextures.add(value);
        value.dispose();
      }
    });
    material.dispose?.();
  }

  function clearLabGeometry() {
    const geometries = new Set();
    const materials = new Set();
    const textures = new Set();
    labRootGroup.traverse(object => {
      if (object === labRootGroup) return;
      if (object.geometry) geometries.add(object.geometry);
      if (Array.isArray(object.material)) object.material.forEach(material => materials.add(material));
      else if (object.material) materials.add(object.material);
    });
    geometries.forEach(geometry => geometry.dispose?.());
    materials.forEach(material => disposeMaterial(material, textures));
    labRootGroup.clear();
  }

  function lineMaterial(color, dashed = false, opacity = 1) {
    const options = { color, transparent: opacity < 1, opacity, depthTest: true };
    return dashed
      ? new THREE.LineDashedMaterial({ ...options, dashSize: 0.11, gapSize: 0.075 })
      : new THREE.LineBasicMaterial(options);
  }

  function addLine(points, color = COLORS.object, options = {}) {
    const geometry = new THREE.BufferGeometry().setFromPoints(points.map(vector3));
    const line = new THREE.Line(
      geometry,
      lineMaterial(color, Boolean(options.dashed), options.opacity ?? 1)
    );
    if (options.dashed) line.computeLineDistances();
    line.renderOrder = options.renderOrder ?? 2;
    labRootGroup.add(line);
    return line;
  }

  function addPoint(point, color = COLORS.point, radius = 0.095) {
    const geometry = new THREE.SphereGeometry(radius, 20, 14);
    const material = new THREE.MeshStandardMaterial({
      color,
      roughness: 0.68,
      metalness: 0.04,
      emissive: color,
      emissiveIntensity: 0.08
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.copy(vector3(point));
    mesh.renderOrder = 4;
    labRootGroup.add(mesh);
    return mesh;
  }

  function addSurface(points, color = COLORS.object, opacity = 0.2, renderOrder = 1) {
    const vertices = points.flatMap(point => {
      const p = vector3(point);
      return [p.x, p.y, p.z];
    });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setIndex([0, 1, 2]);
    geometry.computeVertexNormals();
    const material = new THREE.MeshStandardMaterial({
      color,
      transparent: true,
      opacity,
      side: THREE.DoubleSide,
      depthWrite: false,
      roughness: 0.82,
      metalness: 0
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.renderOrder = renderOrder;
    labRootGroup.add(mesh);
    addLine([...points, points[0]], color, { opacity: Math.min(1, opacity + 0.58), renderOrder: renderOrder + 1 });
    return mesh;
  }

  function addReferencePlane(width, height, position, rotation) {
    const geometry = new THREE.PlaneGeometry(width, height);
    const material = new THREE.MeshBasicMaterial({
      color: COLORS.plane,
      transparent: true,
      opacity: 0.075,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const plane = new THREE.Mesh(geometry, material);
    plane.position.copy(vector3(position));
    plane.rotation.set(rotation.x, rotation.y, rotation.z);
    plane.renderOrder = -3;
    labRootGroup.add(plane);

    const edgeGeometry = new THREE.EdgesGeometry(geometry);
    const edgeMaterial = new THREE.LineBasicMaterial({
      color: COLORS.guideSoft,
      transparent: true,
      opacity: 0.55
    });
    const edges = new THREE.LineSegments(edgeGeometry, edgeMaterial);
    edges.renderOrder = -2;
    plane.add(edges);
    return plane;
  }

  function onSheet(name,build){
    const before=labRootGroup.children.length;
    build();
    const plane=new THREE.Group();
    plane.userData.sheet=name;
    for(const item of labRootGroup.children.slice(before))plane.add(item);
    labRootGroup.add(plane);
  }

  function addTrihedralFrame() {
    const b=2.55;
    const lower=axis=>state.lessonId==='point'?Math.min(0,state.point[axis]-.25):0;
    const [x,y,z]=['x','y','z'].map(lower);
    const o={x:0,y:0,z:0},px={x:b,y:0,z:0},py={x:0,y:b,z:0},pz={x:0,y:0,z:b};
    onSheet('front',()=>{
      addReferencePlane(b-x,b-z,{x:(b+x)/2,y:0,z:(b+z)/2},{x:0,y:0,z:0});
      addLine([o,px],0x567596);addLine([o,pz],0x567596);
    });
    onSheet('top',()=>{
      addReferencePlane(b-x,b-y,{x:(b+x)/2,y:(b+y)/2,z:0},{x:-Math.PI/2,y:0,z:0});
      addLine([o,py],0x567596);
    });
    onSheet('side',()=>{
      addReferencePlane(b-y,b-z,{x:0,y:(b+y)/2,z:(b+z)/2},{x:0,y:Math.PI/2,z:0});
      addLine([o,py],0x567596);
    });
  }

  function pointOnProjectionPlane(point, view) {
    const p = readPoint(point);
    if (view === 'front') return { x: p.x, y: FRAME.frontY + 0.012, z: p.z };
    if (view === 'top') return { x: p.x, y: p.y, z: FRAME.topZ + 0.012 };
    return { x: FRAME.sideX + 0.012, y: p.y, z: p.z };
  }

  function addPointProjection(point, options = {}) {
    const evidenceColor = 0x3878bd;
    addPoint(point, options.pointColor ?? COLORS.object, options.radius ?? 0.1);
    VIEWS.forEach(view => {
      const projected = pointOnProjectionPlane(point, view);
      addLine([point, projected], COLORS.guide, { dashed: true, opacity: 0.48 });
      onSheet(view,()=>addPoint(projected, evidenceColor, 0.052));
    });
  }

  function addProjectedLine(a, b, evidenceColor=0x3576bc) {
    VIEWS.forEach(view => {
      const first = pointOnProjectionPlane(a, view);
      const second = pointOnProjectionPlane(b, view);
      onSheet(view,()=>addLine([first, second], evidenceColor, { opacity: 0.9, renderOrder: 5 }));
      addLine([a, first], COLORS.guide, { dashed: true, opacity: 0.25 });
      addLine([b, second], COLORS.guide, { dashed: true, opacity: 0.25 });
    });
  }

  function addProjectedPlane(points) {
    const evidenceColor = 0x3576bc;
    VIEWS.forEach(view => {
      const projected = points.map(point => pointOnProjectionPlane(point, view));
      onSheet(view,()=>addSurface(projected, evidenceColor, 0.105, 4));
      points.forEach((point, index) => {
        addLine([point, projected[index]], COLORS.guide, { dashed: true, opacity: 0.22 });
      });
    });
  }

  function projectAlong(point, direction, planeY) {
    const p = readPoint(point);
    const d = readPoint(direction);
    const t = (planeY - p.y) / d.y;
    return { x: p.x + d.x * t, y: planeY, z: p.z + d.z * t };
  }

  function projectFromCenter(point, center, planeY) {
    const p = readPoint(point);
    const source = readPoint(center);
    const direction = { x: p.x - source.x, y: p.y - source.y, z: p.z - source.z };
    return projectAlong(source, direction, planeY);
  }

  function buildProjectionScene() {
    const planeY = -1.6;
    addReferencePlane(5.0, 4.5, { x: 0, y: planeY, z: 0.45 }, { x: 0, y: 0, z: 0 });
    // The first lesson needs the object, projection plane and rays only.
    const objectPoints = [
      { x: -0.95, y: 0.55, z: 0.15 },
      { x: 0.95, y: 0.55, z: 0.35 },
      { x: 0.05, y: 0.55, z: 1.65 }
    ];
    addSurface(objectPoints, COLORS.object, 0.3, 2);
    objectPoints.forEach(point => addPoint(point, COLORS.object, 0.065));

    let projectedPoints;
    const entities = [{ type: 'plane', points: objectPoints, label: '物体' }];
    let correspondence;

    if (state.projectionType === 'central') {
      const center = { x: 0, y: 3.25, z: 2.45 };
      addPoint(center, COLORS.secondary, 0.12);
      projectedPoints = objectPoints.map(point => projectFromCenter(point, center, planeY + 0.014));
      projectedPoints.forEach((projectedPoint, index) => {
        // 射线 S—A—a 穿过物体点并一直到达投影面。
        addLine([center, projectedPoint], COLORS.guide, { opacity: 0.78 });
        entities.push({ type: 'line', points: [center, projectedPoint], tone: 'guide', evidence: false });
        if (index === 0) entities.push({ type: 'point', points: [center], label: 'S', tone: 'secondary', evidence: false });
      });
      correspondence = ['投射线汇聚于中心 S', '物体离中心越近，投影变化越明显'];
    } else {
      const direction = state.projectionType === 'orthographic'
        ? { x: 0, y: -1, z: 0 }
        : { x: -0.38, y: -1, z: -0.2 };
      projectedPoints = objectPoints.map(point => projectAlong(point, direction, planeY + 0.014));
      objectPoints.forEach((point, index) => {
        const start = {
          x: point.x - direction.x * 0.85,
          y: point.y - direction.y * 0.85,
          z: point.z - direction.z * 0.85
        };
        addLine([start, projectedPoints[index]], COLORS.guide, { opacity: 0.78 });
        entities.push({ type: 'line', points: [start, projectedPoints[index]], tone: 'guide', evidence: false });
      });
      correspondence = state.projectionType === 'orthographic'
        ? ['投射线彼此平行', '投射线垂直于投影面']
        : ['投射线彼此平行', '投射线倾斜于投影面'];
    }

    const projectionColor = 0xda740b;
    addSurface(projectedPoints, projectionColor, 0.27, 5);
    projectedPoints.forEach(point => addPoint(point, projectionColor, 0.06));
    entities.push({ type: 'plane', points: projectedPoints, label: '投影', tone: 'evidence' });

    return {
      entities,
      correspondence,
      viewMeta: {
        front: '投影面',
        top: '投射方向',
        side: '投射方向'
      }
    };
  }

  function buildPointScene() {
    addTrihedralFrame();
    const point = { ...state.point };
    addPointProjection(point);
    return {
      entities: [{ type: 'point', points: [point], label: 'A' }],
      correspondence: [
        `长对正：x = ${point.x.toFixed(2)}`,
        `高平齐：z = ${point.z.toFixed(2)}`,
        `宽相等：y = ${point.y.toFixed(2)}`
      ],
      viewMeta: { ...VIEW_META_DEFAULTS }
    };
  }

  function linePresetPoints() {
    if (state.linePreset === 'front-parallel') {
      return [
        { x: 0.35, y: 0.75, z: 0.35 },
        { x: 2.1, y: 0.75, z: 1.75 }
      ];
    }
    if (state.linePreset === 'front-perpendicular') {
      return [
        { x: 1.1, y: 0.35, z: 1.0 },
        { x: 1.1, y: 1.8, z: 1.0 }
      ];
    }
    return [
      { x: 0.35, y: 0.4, z: 0.35 },
      { x: 2.1, y: 1.6, z: 1.8 }
    ];
  }

  function buildLineScene() {
    addTrihedralFrame();
    const [a, b] = linePresetPoints();
    addLine([a, b], COLORS.object, { opacity: 1, renderOrder: 4 });
    addPoint(a, COLORS.objectDark, 0.085);
    addPoint(b, COLORS.objectDark, 0.085);
    addProjectedLine(a, b);

    const lineViews = Object.fromEntries(VIEWS.map(view => [
      view,
      lineTeachingAnalysis(classifyLineProjection(a, b, view))
    ]));
    return {
      entities: [{ type: 'line', points: [a, b], label: 'AB', pointLabels: ['A', 'B'] }],
      lineViews,
      correspondence: VIEWS.map(view => {
        const name = view === 'front' ? '主视图' : view === 'top' ? '俯视图' : '左视图';
        return `${name}：${lineViews[view].label}`;
      }),
      viewMeta: Object.fromEntries(VIEWS.map(view => [view, lineViews[view].label]))
    };
  }

  function planePresetPoints() {
    if (state.planePreset === 'horizontal') {
      return [
        { x: 0.35, y: 0.4, z: 0.9 },
        { x: 2.1, y: 0.8, z: 0.9 },
        { x: 1.0, y: 1.8, z: 0.9 }
      ];
    }
    if (state.planePreset === 'front-perpendicular') {
      return [
        { x: 0.4, y: 0.4, z: 0.4 },
        { x: 2.0, y: 0.8, z: 1.6 },
        { x: 1.2, y: 1.8, z: 1.0 }
      ];
    }
    return [
      { x: 0.35, y: 0.4, z: 0.3 },
      { x: 2.1, y: 1.5, z: 0.65 },
      { x: 0.9, y: 1.1, z: 1.9 }
    ];
  }

  function buildPlaneScene() {
    addTrihedralFrame();
    const points = planePresetPoints();
    addSurface(points, COLORS.object, 0.28, 3);
    points.forEach(point => addPoint(point, COLORS.objectDark, 0.07));
    addProjectedPlane(points);

    const planeViews = Object.fromEntries(VIEWS.map(view => [
      view,
      planeTeachingAnalysis(classifyPlaneProjection(...points, view))
    ]));
    return {
      entities: [{ type: 'plane', points, label: 'α', pointLabels: ['A', 'B', 'C'] }],
      planeViews,
      correspondence: VIEWS.map(view => {
        const name = view === 'front' ? '主视图' : view === 'top' ? '俯视图' : '左视图';
        return `${name}：${planeViews[view].label}`;
      }),
      viewMeta: Object.fromEntries(VIEWS.map(view => [view, planeViews[view].label]))
    };
  }

  function buildPointOnLineRelation() {
    const b = { x: 0.35, y: 0.4, z: 0.35 };
    const c = { x: 2.1, y: 1.6, z: 1.8 };
    const a = interpolatePoint(b, c, 0.44);
    addLine([b, c], COLORS.object, { renderOrder: 4 });
    addPoint(b, COLORS.objectDark, 0.075);
    addPoint(c, COLORS.objectDark, 0.075);
    addPointProjection(a, {
      pointColor: COLORS.secondary,
      radius: 0.105
    });
    addProjectedLine(b, c);
    return {
      entities: [
        { type: 'line', points: [b, c], label: 'BC', pointLabels: ['B', 'C'] },
        { type: 'point', points: [a], label: 'A', tone: 'evidence' }
      ],
      relation: { kind: 'point-on-line', exact: pointOnLine(a, b, c) },
      correspondence: ['A 的三个投影均落在 BC 的同名投影上', '三个视图中的分点参数一致']
    };
  }

  function buildLineInPlaneRelation() {
    const plane = [
      { x: 0.35, y: 0.4, z: 0.3 },
      { x: 2.1, y: 1.5, z: 0.65 },
      { x: 0.9, y: 1.1, z: 1.9 }
    ];
    const d = interpolatePoint(plane[0], plane[1], 0.35);
    const e = interpolatePoint(plane[0], plane[2], 0.72);
    addSurface(plane, COLORS.object, 0.21, 2);
    const relationColor = COLORS.secondary;
    addLine([d, e], relationColor, { renderOrder: 5 });
    addPoint(d, relationColor, 0.075);
    addPoint(e, relationColor, 0.075);
    addProjectedPlane(plane);
    addProjectedLine(d, e, COLORS.secondary);
    return {
      entities: [
        { type: 'plane', points: plane, label: 'α', pointLabels: ['A', 'B', 'C'] },
        { type: 'line', points: [d, e], label: 'DE', pointLabels: ['D', 'E'], tone: 'evidence' }
      ],
      relation: {
        kind: 'line-in-plane',
        exact: pointInPlane(d, ...plane) && pointInPlane(e, ...plane)
      },
      correspondence: ['端点 D 位于平面 α 内', '端点 E 位于平面 α 内', '两端点在平面内 ⇒ 直线在平面内']
    };
  }

  function buildSkewLinesRelation() {
    const a = { x: 0.3, y: 0.6, z: 0.8 };
    const b = { x: 2.1, y: 0.6, z: 0.8 };
    const c = { x: 1.2, y: 1.5, z: 0.3 };
    const d = { x: 1.2, y: 1.5, z: 1.9 };
    addLine([a, b], COLORS.object, { renderOrder: 4 });
    addLine([c, d], COLORS.secondary, { renderOrder: 4 });
    [a, b].forEach(point => addPoint(point, COLORS.objectDark, 0.07));
    [c, d].forEach(point => addPoint(point, COLORS.secondary, 0.07));
    addProjectedLine(a, b);
    addProjectedLine(c, d, COLORS.secondary);
    const actual = classifyLineLine(a, b, c, d);
    return {
      entities: [
        { type: 'line', points: [a, b], label: 'AB', pointLabels: ['A', 'B'] },
        { type: 'line', points: [c, d], label: 'CD', pointLabels: ['C', 'D'], tone: 'secondary' }
      ],
      relation: { kind: 'skew-lines', actual, exact: actual === 'skew' },
      correspondence: ['单个视图中的“相交”不能证明空间相交', '主视图中的“交点”在另外两个投影中没有同一对应点', '综合判断：两直线交叉']
    };
  }

  function buildRelationScene() {
    addTrihedralFrame();
    const result = state.relationPreset === 'line-in-plane'
      ? buildLineInPlaneRelation()
      : state.relationPreset === 'skew-lines'
        ? buildSkewLinesRelation()
        : buildPointOnLineRelation();
    return {
      ...result,
      viewMeta: {
        front: '共同判断',
        top: '共同判断',
        side: '共同判断'
      }
    };
  }

  function rebuildScene() {
    clearLabGeometry();
    const builders = {
      projection: buildProjectionScene,
      point: buildPointScene,
      line: buildLineScene,
      plane: buildPlaneScene,
      relation: buildRelationScene
    };
    analysis = (builders[state.lessonId] || buildProjectionScene)();
    question = getLabQuestion(state, analysis);
  }

  function renderProjectionBoard() {
    learning?.render(state,analysis,question);
  }

  function makeSegmentControl(label, setting, options, current) {
    const group = doc.createElement('div');
    group.className = 'lab-control-group';
    const caption = doc.createElement('span');
    caption.textContent = label;
    const segment = doc.createElement('div');
    segment.className = 'lab-segment';
    options.forEach((option, index) => {
      const button = doc.createElement('button');
      button.type = 'button';
      button.dataset.labSetting = setting;
      button.dataset.value = option.id;
      button.textContent = state.evaluated ? option.label : `案例 ${index+1}`;
      button.classList.toggle('active', option.id === current);
      button.setAttribute('aria-pressed', String(option.id === current));
      segment.append(button);
    });
    group.append(caption, segment);
    return group;
  }

  function makeCoordinateControl(axis) {
    const group = doc.createElement('div');
    group.className = 'lab-coordinate';
    group.dataset.axis=axis;
    const label = doc.createElement('label');
    const input = doc.createElement('input');
    const output = doc.createElement('output');
    const inputId = `lab-point-${axis}`;
    label.htmlFor = inputId;
    label.textContent = axis.toUpperCase();
    input.id = inputId;
    input.type = 'range';
    input.min = '-1.6';
    input.max = '1.8';
    input.step = '0.05';
    input.value = String(state.point[axis]);
    input.dataset.labCoordinate = axis;
    output.htmlFor = inputId;
    output.textContent = state.point[axis].toFixed(2);
    group.append(label, input, output);
    return group;
  }

  function renderControls() {
    if (!doc || !dom.controls) return;
    dom.controls.replaceChildren();
    if (state.lessonId === 'projection') {
      dom.controls.append(makeSegmentControl('投影方式', 'projectionType', PROJECTION_TYPES, state.projectionType));
    } else if (state.lessonId === 'point') {
      const group = doc.createElement('div');
      group.className = 'lab-control-group lab-point-controls';
      const caption = doc.createElement('span');
      caption.textContent = '点 A 坐标';
      const keys=doc.createElement('div');
      keys.className='bf-axes';
      keys.innerHTML=['x','y','z'].map((v,i)=>`<button type="button" data-b="axis" data-key="${v}">${['X 长','Y 宽','Z 高'][i]}</button>`).join('');
      group.append(caption,keys,...['x','y','z'].map(makeCoordinateControl));
      dom.controls.append(group);
    } else if (state.lessonId === 'line') {
      dom.controls.append(makeSegmentControl('直线位置', 'linePreset', LINE_PRESETS, state.linePreset));
    } else if (state.lessonId === 'plane') {
      dom.controls.append(makeSegmentControl('平面位置', 'planePreset', PLANE_PRESETS, state.planePreset));
    } else {
      dom.controls.append(makeSegmentControl('空间关系', 'relationPreset', RELATION_PRESETS, state.relationPreset));
    }
  }

  function renderHeaderAndNavigation() {
    if (!doc) return;
    const lesson = getLabLesson(state.lessonId);
    if (dom.kicker) dom.kicker.textContent = lesson.kicker;
    if (dom.title) dom.title.textContent = lesson.title;
    const projectionLesson = state.lessonId === 'projection';
    if (dom.boardKicker) dom.boardKicker.textContent = projectionLesson ? '投影形成' : '第一角投影';
    if (dom.boardTitle) dom.boardTitle.textContent = projectionLesson ? '投射方向与轮廓' : '第一角三视图';
    const viewLabels = projectionLesson
      ? { front: '正面观察', top: '俯视观察', side: '侧面观察' }
      : { front: '主视图（V）', top: '俯视图（H）', side: '左视图（W）' };
    VIEWS.forEach(view => {
      if (dom.viewLabels?.[view]) dom.viewLabels[view].textContent = viewLabels[view];
    });
    doc.querySelectorAll('[data-lab-lesson]').forEach((button, index) => {
      const selected = button.dataset.labLesson === state.lessonId;
      button.classList.toggle('active', selected);
      if (selected) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
      button.querySelector('b')?.setAttribute('data-step', `${index + 1} / ${LAB_LESSONS.length}`);
    });
  }

  function renderTask() {
    if (!doc || !question) return;
    const selected = new Set(state.selectedAnswers);
    const expected = new Set(question.answer);
    const lessonIndex = LAB_LESSONS.findIndex(lesson => lesson.id === state.lessonId);

    if (dom.phase) dom.phase.textContent = state.evaluated ? '核对' : question.type==='multiple'?'多选':'单选';
    if (dom.progress) dom.progress.textContent = `${lessonIndex + 1} / ${LAB_LESSONS.length}`;
    if (dom.taskTitle) dom.taskTitle.textContent = TASK_TITLES[state.lessonId];
    if (dom.taskPrompt) dom.taskPrompt.textContent = question.prompt.replace('综合三个视图判断：','');
    if (dom.answers) {
      dom.answers.replaceChildren();
      dom.answers.dataset.selection = question.type;
      question.choices.forEach(choice => {
        const button = doc.createElement('button');
        button.type = 'button';
        button.className = 'lab-answer-option';
        button.dataset.answer = choice.id;
        button.textContent = choice.label;
        button.classList.toggle('selected', selected.has(choice.id));
        if (state.evaluated) {
          button.classList.toggle('correct', expected.has(choice.id));
          button.classList.toggle('wrong', selected.has(choice.id) && !expected.has(choice.id));
          button.disabled = true;
        }
        button.setAttribute('aria-pressed', String(selected.has(choice.id)));
        dom.answers.append(button);
      });
    }

    if (dom.feedback) {
      dom.feedback.hidden = !state.evaluated;
      if (state.evaluated) {
        dom.feedback.dataset.tone = state.resultExact ? 'success' : 'error';
        dom.feedback.textContent = `${state.resultExact ? '判断正确。' : '判断还不准确。'}${question.evidence}`;
      } else {
        delete dom.feedback.dataset.tone;
        dom.feedback.textContent = '';
      }
    }

    if (dom.primary) {
      dom.primary.disabled = state.evaluated ? false : selected.size === 0;
      dom.primary.textContent = state.evaluated ? '换一组条件' : '核对判断';
    }
  }

  function renderAll({ includeControls = true } = {}) {
    rebuildScene();
    renderHeaderAndNavigation();
    if (includeControls) renderControls();
    renderTask();
    renderProjectionBoard();
  }

  function resetAnswer() {
    state.selectedAnswers = [];
    state.evaluated = false;
    state.resultExact = null;
  }

  function updateCondition({ includeControls = true } = {}) {
    resetAnswer();
    renderAll({ includeControls });
    announce(getLabLesson(state.lessonId).status);
  }

  function evaluateAnswer() {
    if (!question || state.selectedAnswers.length === 0 || state.evaluated) return;
    state.evaluated = true;
    state.resultExact = setEquals(new Set(state.selectedAnswers), new Set(question.answer));
    rebuildScene();
    renderControls();
    renderTask();
    renderProjectionBoard();
    announce(state.resultExact
      ? `判断正确：${question.evidence}`
      : `请根据三视图证据继续核对：${question.evidence}`);
    dom.feedback?.scrollIntoView?.({block:'nearest',inline:'nearest'});
  }

  function changeCondition() {
    state.variant += 1;
    if (state.lessonId === 'projection') {
      state.projectionType = cycleValue(PROJECTION_TYPES, state.projectionType);
    } else if (state.lessonId === 'point') {
      const variant = POINT_VARIANTS[state.variant % POINT_VARIANTS.length];
      state.point = { ...variant };
    } else if (state.lessonId === 'line') {
      state.linePreset = cycleValue(LINE_PRESETS, state.linePreset);
    } else if (state.lessonId === 'plane') {
      state.planePreset = cycleValue(PLANE_PRESETS, state.planePreset);
    } else {
      state.relationPreset = cycleValue(RELATION_PRESETS, state.relationPreset);
    }
    updateCondition();
  }

  function selectLesson(id) {
    ensureUsable();
    const lesson = getLabLesson(id);
    state.lessonId = lesson.id;
    state.variant = 0;
    resetAnswer();
    renderAll();
    announce(`${lesson.label}：${lesson.status}`);
    return cloneLabState(state);
  }

  function reset() {
    ensureUsable();
    const lessonId = state.lessonId;
    state = createLabState();
    state.lessonId = lessonId;
    renderAll();
    learning?.resetView();
    announce(`${getLabLesson(lessonId).label}已复位。`);
    return cloneLabState(state);
  }

  function captureCamera() {
    if (cameraSnapshot) return;
    cameraSnapshot = {
      position: camera.position.clone(),
      up: camera.up.clone(),
      target: controls.target.clone(),
      minDistance: controls.minDistance,
      maxDistance: controls.maxDistance,
      enablePan: controls.enablePan,
      enableRotate: controls.enableRotate,
      enableZoom: controls.enableZoom
    };
  }

  function applyLabCamera() {
    if (labCameraView) {
      camera.position.copy(labCameraView.position);
      camera.up.copy(labCameraView.up);
      controls.target.copy(labCameraView.target);
    } else {
      camera.position.set(6.3, 4.5, 7.2);
      camera.up.set(0, 1, 0);
      controls.target.set(0.65, 0.75, 0.65);
    }
    controls.minDistance = 2.8;
    controls.maxDistance = 26;
    controls.enablePan = true;
    controls.enableRotate = true;
    controls.enableZoom = true;
    camera.lookAt(controls.target);
    controls.update();
  }

  function restoreCamera() {
    if (!cameraSnapshot) return;
    camera.position.copy(cameraSnapshot.position);
    camera.up.copy(cameraSnapshot.up);
    controls.target.copy(cameraSnapshot.target);
    controls.minDistance = cameraSnapshot.minDistance;
    controls.maxDistance = cameraSnapshot.maxDistance;
    controls.enablePan = cameraSnapshot.enablePan;
    controls.enableRotate = cameraSnapshot.enableRotate;
    controls.enableZoom = cameraSnapshot.enableZoom;
    camera.lookAt(controls.target);
    controls.update();
    cameraSnapshot = null;
  }

  function enter(options = {}) {
    ensureUsable();
    if (!active) {
      captureCamera();
      active = true;
    }
    labRootGroup.visible = true;
    if (options.resetCamera !== false) {
      applyLabCamera();
      if(!labCameraView)learning?.resetView();
    }
    renderAll();
    const lesson = getLabLesson(state.lessonId);
    announce(`教材实验 · ${lesson.label}：${lesson.status}`);
    return controller;
  }

  function leave(options = {}) {
    if (disposed) return controller;
    labRootGroup.visible = false;
    learning?.pause();
    if (active) {
      labCameraView = {
        position: camera.position.clone(),
        up: camera.up.clone(),
        target: controls.target.clone()
      };
    }
    if (active && options.restoreCamera !== false) restoreCamera();
    active = false;
    return controller;
  }

  function setVisible(visible, options = {}) {
    return visible ? enter(options) : leave(options);
  }

  function handleLessonClick(event) {
    const button = event.target.closest?.('[data-lab-lesson]');
    if (button) selectLesson(button.dataset.labLesson);
  }

  function handleControlClick(event) {
    const button = event.target.closest?.('button[data-lab-setting]');
    if (!button) return;
    const setting = button.dataset.labSetting;
    if (!['projectionType', 'linePreset', 'planePreset', 'relationPreset'].includes(setting)) return;
    state[setting] = button.dataset.value;
    updateCondition();
  }

  function handleCoordinateInput(event) {
    const input = event.target.closest?.('input[data-lab-coordinate]');
    if (!input) return;
    const axis = input.dataset.labCoordinate;
    state.point[axis] = Number(input.value);
    const output = input.parentElement?.querySelector('output');
    if (output) output.textContent = state.point[axis].toFixed(2);
    updateCondition({ includeControls: false });
  }

  function handleAnswerClick(event) {
    const button = event.target.closest?.('button[data-answer]');
    if (!button || state.evaluated || !question) return;
    const answer = button.dataset.answer;
    if (question.type === 'multiple') {
      const selected = new Set(state.selectedAnswers);
      if (selected.has(answer)) selected.delete(answer);
      else selected.add(answer);
      state.selectedAnswers = [...selected];
    } else {
      state.selectedAnswers = [answer];
    }
    renderTask();
  }

  function handlePrimaryAction() {
    if (state.evaluated) changeCondition();
    else evaluateAnswer();
  }

  function bindDom() {
    if (!doc) return;
    dom.lessonNav?.addEventListener('click', handleLessonClick, eventOptions);
    dom.reset?.addEventListener('click', reset, eventOptions);
    dom.controls?.addEventListener('click', handleControlClick, eventOptions);
    dom.controls?.addEventListener('input', handleCoordinateInput, eventOptions);
    dom.answers?.addEventListener('click', handleAnswerClick, eventOptions);
    dom.primary?.addEventListener('click', handlePrimaryAction, eventOptions);
  }

  function dispose() {
    if (disposed) return;
    leave();
    eventController?.abort();
    learning?.dispose();
    clearLabGeometry();
    scene.remove(labRootGroup);
    disposed = true;
  }

  const controller = {
    rootGroup: labRootGroup,
    cameraForBoard: () => learning?.frame()||camera,
    updateLink: () => learning?.link(),
    enter,
    leave,
    reset,
    selectLesson,
    setVisible,
    refresh: () => {
      ensureUsable();
      renderAll();
      return controller;
    },
    getState: () => cloneLabState(state),
    getAnalysis: () => analysis,
    isActive: () => active,
    dispose
  };

  bindDom();
  renderAll();
  return controller;
}
