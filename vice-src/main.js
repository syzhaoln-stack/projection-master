import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import "./style.css";
import { operationAtGap, extractionMotion, createRecoveryHistory, motionTime, motionProgress } from "./mechanics.js";

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

const ui = {
  app: $("#app"),
  canvasHost: $("#canvasHost"),
  loadingPanel: $("#loadingPanel"),
  loadingValue: $("#loadingValue"),
  loadingBar: $("#loadingBar"),
  triangleCount: $("#triangleCount"),
  inspector: $("#inspector"),
  inspectorToggle: $("#inspectorToggle"),
  closeInspector: $("#closeInspector"),
  selectedLabel: $("#selectedLabel"),
  selectedRole: $("#selectedRole"),
  selectedConstraint: $("#selectedConstraint"),
  selectedState: $("#selectedState"),
  partList: $("#partList"),
  stepCard: $("#stepCard"),
  stepNumber: $("#stepNumber"),
  stepTitle: $("#stepTitle"),
  stepHint: $("#stepHint"),
  jawRange: $("#jawRange"),
  gapValue: $("#gapValue"),
  turnValue: $("#turnValue"),
  pitchWheel: $("#pitchWheel"),
  closeOneTurn: $("#closeOneTurn"),
  openOneTurn: $("#openOneTurn"),
  previousStep: $("#previousStep"),
  nextStep: $("#nextStep"),
  autoDemoButton: $("#autoDemoButton"),
  dockStepNumber: $("#dockStepNumber"),
  dockStepTitle: $("#dockStepTitle"),
  stepProgressBar: $("#stepProgressBar"),
  explodeRange: $("#explodeRange"),
  mobilePartStrip: $("#mobilePartStrip"),
  mobileHint: $("#mobileHint"),
  takeSelectedButton: $("#takeSelectedButton"),
  returnSelectedButton: $("#returnSelectedButton"),
  undoTakeButton: $("#undoTakeButton"),
  resetFreeTakeButton: $("#resetFreeTakeButton"),
  isolateButton: $("#isolateButton"),
  resetViewButton: $("#resetViewButton"),
  resetAssemblyButton: $("#resetAssemblyButton"),
  fullscreenButton: $("#fullscreenButton"),
  toast: $("#toast"),
};

const PART_META = {
  fixed_body: { label: "固定钳身", role: "基座与固定钳口", constraint: "固定件" },
  lead_screw: { label: "丝杠", role: "运动输入件", constraint: "转动副 · 4 mm/圈" },
  washer_gb97_16: { label: "垫圈 GB97-16", role: "后端支承", constraint: "轴向定位" },
  square_nut: { label: "方块螺母", role: "活动钳身驱动件", constraint: "螺旋副 · 4 mm/圈" },
  moving_body: { label: "活动钳身", role: "沿导轨移动", constraint: "移动副 · Z 轴" },
  retaining_screw: { label: "顶部螺钉", role: "连接活动钳身与方块螺母", constraint: "螺纹 · 1.5 mm" },
  jaw_plate: { label: "护口板", role: "夹持接触面", constraint: "螺钉连接" },
  jaw_screw_m8: { label: "M8 螺钉", role: "护口板紧固件", constraint: "M8 × 1.25" },
  washer_gb97_12: { label: "垫圈 GB97-12", role: "丝杠前端定位", constraint: "随丝杠转动" },
  ring: { label: "挡环", role: "丝杠前端定位", constraint: "随丝杠转动" },
  pin: { label: "销", role: "丝杠端部连接", constraint: "随丝杠转动" },
};

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xdce3df);
scene.fog = new THREE.Fog(0xdce3df, 0.56, 1.35);

const camera = new THREE.PerspectiveCamera(34, 1, 0.002, 4);
const cameraHome = {
  position: new THREE.Vector3(0.285, 0.19, 0.24),
  target: new THREE.Vector3(0, 0.03, -0.082),
};
const mobileCameraHome = {
  position: new THREE.Vector3(0.225, 0.158, 0.185),
  target: new THREE.Vector3(0, 0.03, -0.082),
};
const inspectCameraHome = {
  position: new THREE.Vector3(0.34, 0.25, 0.34),
  target: new THREE.Vector3(0, 0.065, -0.025),
};
const mobileInspectCameraHome = {
  position: new THREE.Vector3(0.255, 0.19, 0.26),
  target: new THREE.Vector3(0, 0.05, -0.035),
};
camera.position.copy(cameraHome.position);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
ui.canvasHost.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.copy(cameraHome.target);
controls.enableDamping = true;
controls.dampingFactor = 0.075;
controls.enablePan = true;
controls.minDistance = 0.15;
controls.maxDistance = 1.2;
controls.minPolarAngle = 0.22;
controls.maxPolarAngle = Math.PI * 0.49;
controls.update();

scene.add(new THREE.HemisphereLight(0xf8fbf5, 0x46636a, 2.25));
const keyLight = new THREE.DirectionalLight(0xffffff, 3.1);
keyLight.position.set(0.22, 0.42, 0.28);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1536, 1536);
keyLight.shadow.camera.left = -0.28;
keyLight.shadow.camera.right = 0.28;
keyLight.shadow.camera.top = 0.24;
keyLight.shadow.camera.bottom = -0.2;
keyLight.shadow.camera.near = 0.1;
keyLight.shadow.camera.far = 1;
keyLight.shadow.bias = -0.00008;
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight(0x7ebbc0, 1.45);
rimLight.position.set(-0.24, 0.12, -0.32);
scene.add(rimLight);

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(1.1, 1.1),
  new THREE.MeshStandardMaterial({ color: 0xd7ded9, roughness: 0.96, metalness: 0 })
);
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.0045;
ground.receiveShadow = true;
scene.add(ground);

const freeTakeArrow = new THREE.ArrowHelper(
  new THREE.Vector3(0, 1, 0),
  new THREE.Vector3(),
  0.09,
  0xed9534,
  0.018,
  0.011
);
freeTakeArrow.visible = false;
freeTakeArrow.line.material.depthTest = false;
freeTakeArrow.cone.material.depthTest = false;
freeTakeArrow.renderOrder = 20;
scene.add(freeTakeArrow);

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const partPivots = new Map();
const partObjects = new Map();
const baseTransforms = new Map();
const freeTakeProgress = new Map();
const seatedParts = new Set();
const recoveryHistory = createRecoveryHistory();
const materialRecords = [];
const operationGroups = {
  moving: new THREE.Group(),
  rotor: new THREE.Group(),
};
operationGroups.moving.name = "JOINT_MOVING_SLIDE";
operationGroups.rotor.name = "JOINT_LEAD_SCREW_ROTOR";
scene.add(operationGroups.moving, operationGroups.rotor);

let mechanism;
let instanceIds = [];
let inspectionById = new Map();
let stepByInstanceId = new Map();
let activeMode = "operate";
let selectedId = null;
let isolated = false;
let currentStepIndex = 0;
let currentStepProgress = 0;
let dragState = null;
let activeTween = null;
let operationTween = null;
let autoDemoRunning = false;
let autoDemoDirection = "forward";
let autoDemoTimer = null;
let lastInspectionExplode = null;
let toastTimer = null;
let modelReady = false;

const mobileInspectorQuery = window.matchMedia("(max-width: 760px)");
function syncInspectorForViewport(event) {
  ui.inspector.classList.toggle("is-collapsed", event.matches);
  ui.inspectorToggle.setAttribute("aria-expanded", String(!event.matches));
}
syncInspectorForViewport(mobileInspectorQuery);
mobileInspectorQuery.addEventListener("change", syncInspectorForViewport);
if (mobileInspectorQuery.matches) resetCamera();

function basePartId(instanceId) {
  return instanceId.replace(/_\d{2}$/, "");
}

function partMeta(instanceId) {
  return PART_META[basePartId(instanceId)] || { label: instanceId, role: "零件", constraint: "待定义" };
}

function nodeName(instanceId) {
  return `PART_${instanceId.toUpperCase()}`;
}

function showToast(message) {
  clearTimeout(toastTimer);
  ui.toast.textContent = message;
  ui.toast.classList.add("is-visible");
  toastTimer = setTimeout(() => ui.toast.classList.remove("is-visible"), 2200);
}

function setLoading(percent) {
  const safe = Math.max(0, Math.min(100, percent));
  ui.loadingValue.textContent = `${Math.round(safe)}%`;
  ui.loadingBar.style.width = `${safe}%`;
}

function resetCamera() {
  const mobile = window.matchMedia("(max-width: 760px)").matches;
  let pose;
  if (activeMode === "inspect") {
    pose = mobile ? mobileInspectCameraHome : inspectCameraHome;
  } else {
    pose = mobile ? mobileCameraHome : cameraHome;
  }
  camera.position.copy(pose.position);
  controls.minDistance = 0.15;
  controls.target.copy(pose.target);
  if (mobile && modelReady) {
    scene.updateMatrixWorld(true);
    const bounds = new THREE.Box3();
    for (const [id, object] of partObjects) {
      if (partPivots.get(id)?.visible) bounds.union(new THREE.Box3().setFromObject(object));
    }
    if (!bounds.isEmpty()) {
      const center = bounds.getCenter(new THREE.Vector3());
      const radius = bounds.getSize(new THREE.Vector3()).length() / 2;
      const verticalHalfFov = THREE.MathUtils.degToRad(camera.fov / 2);
      const horizontalHalfFov = Math.atan(Math.tan(verticalHalfFov) * camera.aspect);
      const distance = radius / Math.sin(Math.min(verticalHalfFov, horizontalHalfFov)) * 1.08;
      const direction = pose.position.clone().sub(pose.target).normalize();
      camera.position.copy(center).addScaledVector(direction, distance);
      controls.target.copy(center);
      controls.maxDistance = Math.max(1.2, distance * 1.3);
      scene.fog.near = Math.max(.56, distance * .9);
      scene.fog.far = Math.max(1.35, distance * 2);
    }
  }
  controls.update();
}

function focusSelectedPart() {
  const object = partObjects.get(selectedId);
  if (!object) return;
  scene.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(object);
  const center = bounds.getCenter(new THREE.Vector3());
  const radius = bounds.getSize(new THREE.Vector3()).length() / 2;
  const direction = camera.position.clone().sub(controls.target).normalize();
  const distance = Math.max(0.055, radius / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * 1.5 / Math.min(1, camera.aspect));
  controls.minDistance = 0.035;
  controls.target.copy(center);
  camera.position.copy(center).addScaledVector(direction, distance);
  controls.update();
}

function resizeRenderer() {
  const rect = ui.canvasHost.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  renderer.setSize(rect.width, rect.height, false);
  camera.aspect = rect.width / rect.height;
  camera.updateProjectionMatrix();
}
new ResizeObserver(resizeRenderer).observe(ui.canvasHost);

function cloneMaterialsAndTag(object, instanceId) {
  object.traverse((child) => {
    if (!child.isMesh) return;
    child.castShadow = true;
    child.receiveShadow = true;
    child.userData.instanceId = instanceId;
    const materials = Array.isArray(child.material) ? child.material : [child.material];
    const clones = materials.map((material) => {
      const clone = material.clone();
      clone.userData.baseEmissive = clone.emissive?.clone?.() || new THREE.Color(0x000000);
      clone.userData.baseEmissiveIntensity = clone.emissiveIntensity ?? 1;
      clone.userData.baseOpacity = clone.opacity;
      clone.userData.baseTransparent = clone.transparent;
      materialRecords.push({ material: clone, instanceId });
      return clone;
    });
    child.material = Array.isArray(child.material) ? clones : clones[0];
  });
}

function makePartPivot(object, instanceId) {
  object.updateWorldMatrix(true, false);
  const origin = new THREE.Vector3();
  object.getWorldPosition(origin);
  const pivotGroup = new THREE.Group();
  pivotGroup.name = `INTERACTION_${instanceId.toUpperCase()}`;
  pivotGroup.position.copy(origin);
  scene.add(pivotGroup);
  pivotGroup.attach(object);
  cloneMaterialsAndTag(object, instanceId);
  partPivots.set(instanceId, pivotGroup);
  partObjects.set(instanceId, object);
  return pivotGroup;
}

function storeBaseTransforms() {
  baseTransforms.clear();
  for (const [id, pivotGroup] of partPivots) {
    baseTransforms.set(id, {
      position: pivotGroup.position.clone(),
      quaternion: pivotGroup.quaternion.clone(),
      scale: pivotGroup.scale.clone(),
    });
  }
}

function restorePartTransforms() {
  operationGroups.moving.position.set(0, 0, 0);
  operationGroups.moving.quaternion.identity();
  operationGroups.rotor.quaternion.identity();
  for (const [id, transform] of baseTransforms) {
    const pivotGroup = partPivots.get(id);
    pivotGroup.visible = true;
    pivotGroup.position.copy(transform.position);
    pivotGroup.quaternion.copy(transform.quaternion);
    pivotGroup.scale.copy(transform.scale);
  }
}

function applyOperation() {
  if (!modelReady || activeMode !== "operate") return;
  restorePartTransforms();
  const { gap: gapM, delta, turns, angle } = operationAtGap(mechanism, Number(ui.jawRange.value));
  operationGroups.moving.position.z = delta;
  operationGroups.rotor.rotation.z = angle;
  ui.gapValue.innerHTML = `${(gapM * 1000).toFixed(1)}<small> mm</small>`;
  ui.turnValue.innerHTML = `${(Math.abs(turns) < 0.005 ? 0 : turns).toFixed(2)}<small> 圈</small>`;
  ui.pitchWheel.style.transform = `rotate(${angle}rad)`;
  ui.closeOneTurn.disabled = gapM <= 0;
  ui.openOneTurn.disabled = gapM >= 0.055;
}

function turnLeadScrew(direction) {
  if (!modelReady || activeMode !== "operate") return;
  const from = Number(ui.jawRange.value);
  const target = THREE.MathUtils.clamp((operationTween?.target ?? from) + direction * 4, 0, 55);
  operationTween = { from, target, start: performance.now(), duration: Math.max(180, Math.abs(target - from) / 4 * 1200) };
}

function stepProgress(stepIndex) {
  if (stepIndex < currentStepIndex) return 1;
  if (stepIndex > currentStepIndex) return 0;
  return currentStepProgress;
}

function motionAtProgress(step, progress, totalDistance = step.totalDistance_m) {
  const result = extractionMotion(step, progress, totalDistance);
  return { ...result, axis: new THREE.Vector3().fromArray(result.axis) };
}

function applyStepTransform(step, progress) {
  if (progress <= 0) return;
  const { axis, offset, angle } = motionAtProgress(step, progress);
  const rotation = new THREE.Quaternion().setFromAxisAngle(axis, angle);
  for (const id of step.instanceIds) {
    const pivotGroup = partPivots.get(id);
    const base = baseTransforms.get(id);
    if (!pivotGroup || !base) continue;
    pivotGroup.visible = progress < 1;
    pivotGroup.position.copy(base.position).add(new THREE.Vector3().fromArray(offset));
    if (angle) pivotGroup.quaternion.copy(rotation).multiply(base.quaternion);
  }
}

function applyDisassembly() {
  if (!modelReady || activeMode !== "disassemble") return;
  restorePartTransforms();
  mechanism.disassembly.steps.forEach((step, index) => applyStepTransform(step, stepProgress(index)));
  updateStepUi();
}

function applyInspection() {
  if (!modelReady || activeMode !== "inspect") return;
  restorePartTransforms();
  const explode = Number(ui.explodeRange.value) / 100;
  if (explode !== lastInspectionExplode) {
    const mobile = window.matchMedia("(max-width: 760px)").matches;
    const pose = mobile ? mobileInspectCameraHome : inspectCameraHome;
    const authoredOffsets = mechanism.inspection.parts.map((part) => new THREE.Vector3().fromArray(part.explodeOffset_m));
    const explodeCenter = authoredOffsets
      .reduce((sum, offset) => sum.add(offset), new THREE.Vector3())
      .multiplyScalar(explode / authoredOffsets.length);
    const frameTarget = pose.target.clone().add(explodeCenter);
    const distanceScale = 1 + explode * (mobile ? 1.55 : 0.65);
    const offset = pose.position.clone().sub(pose.target).multiplyScalar(distanceScale);
    camera.position.copy(frameTarget).add(offset);
    controls.target.copy(frameTarget);
    controls.update();
    lastInspectionExplode = explode;
  }
  for (const id of instanceIds) {
    const pivotGroup = partPivots.get(id);
    const base = baseTransforms.get(id);
    const spec = inspectionById.get(id);
    if (!pivotGroup || !base || !spec) continue;

    pivotGroup.position.copy(base.position).addScaledVector(
      new THREE.Vector3().fromArray(spec.explodeOffset_m),
      seatedParts.has(id) ? 0 : explode
    );

    const progress = freeTakeProgress.get(id) ?? 0;
    pivotGroup.visible = true;
    const step = stepByInstanceId.get(id);
    const freeMotion = step
      ? motionAtProgress(
          { ...step, axisWorld: spec.freeTakeAxisWorld },
          progress,
          spec.freeTakeDistance_m
        )
      : {
          axis: new THREE.Vector3().fromArray(spec.freeTakeAxisWorld).normalize(),
          distance: progress * spec.freeTakeDistance_m,
          angle: 0,
          offset: spec.freeTakeAxisWorld.map(value => value * progress * spec.freeTakeDistance_m),
        };
    pivotGroup.position.add(new THREE.Vector3().fromArray(freeMotion.offset));
    if (freeMotion.angle) {
      const rotation = new THREE.Quaternion().setFromAxisAngle(freeMotion.axis, freeMotion.angle);
      pivotGroup.quaternion.copy(rotation).multiply(base.quaternion);
    }
  }
  updateFreeTakeArrow();
  updateFreeTakeUi();
}

function updateFreeTakeArrow() {
  let axisArray = null;
  let pivotGroup = null;
  if (activeMode === "inspect" && selectedId) {
    const spec = inspectionById.get(selectedId);
    axisArray = spec?.freeTakeAxisWorld || null;
    const step = stepByInstanceId.get(selectedId);
    if (step && spec) axisArray = extractionMotion({ ...step, axisWorld: spec.freeTakeAxisWorld }, freeTakeProgress.get(selectedId) ?? 0, spec.freeTakeDistance_m).travelAxis;
    pivotGroup = partPivots.get(selectedId);
  } else if (activeMode === "disassemble") {
    const step = currentStep();
    axisArray = step ? extractionMotion(step, currentStepProgress).travelAxis : null;
    pivotGroup = step ? partPivots.get(step.instanceIds[0]) : null;
  }
  if (!axisArray || !pivotGroup?.visible) {
    freeTakeArrow.visible = false;
    return;
  }
  const origin = new THREE.Vector3();
  pivotGroup.getWorldPosition(origin);
  freeTakeArrow.position.copy(origin);
  freeTakeArrow.setDirection(new THREE.Vector3().fromArray(axisArray).normalize());
  freeTakeArrow.setLength(0.085, 0.018, 0.011);
  freeTakeArrow.visible = true;
}

function updateFreeTakeUi() {
  const spec = selectedId ? inspectionById.get(selectedId) : null;
  const enabled = activeMode === "inspect" && Boolean(spec);
  const progress = selectedId ? freeTakeProgress.get(selectedId) ?? 0 : 0;
  const offset = Number(ui.explodeRange.value) > 0 && !seatedParts.has(selectedId);
  ui.takeSelectedButton.disabled = !enabled || progress >= 1;
  ui.returnSelectedButton.disabled = !enabled || (progress === 0 && !offset);
  ui.undoTakeButton.disabled = activeMode !== "inspect" || recoveryHistory.size === 0;
  $$(".part-chip, .mobile-part-chip").forEach(button => {
    const removed = activeMode === "inspect" && (freeTakeProgress.get(button.dataset.instanceId) ?? 0) >= 1;
    button.classList.toggle("is-removed", removed);
    button.title = removed ? "已取出；点选后可放回" : "";
  });
  if (!enabled) {
    ui.takeSelectedButton.textContent = "取出所选";
    return;
  }
  ui.takeSelectedButton.textContent = progress >= 1 ? "已取出" : "取出所选";
  ui.selectedState.textContent = progress >= 1
    ? "已取出 · 点“放回所选”可恢复"
    : progress > 0 ? `已取出 ${Math.round(progress * 100)}% · 可直接放回` : "可自由拖出";
}

function recoverySnapshot(explode = Number(ui.explodeRange.value)) {
  return { progress: [...freeTakeProgress], seated: [...seatedParts], explode, selectedId, isolated };
}

function undoInspection() {
  const snapshot = recoveryHistory.pop();
  if (!snapshot || activeMode !== "inspect") return;
  for (const [id, progress] of snapshot.progress) freeTakeProgress.set(id, progress);
  seatedParts.clear();
  snapshot.seated.forEach(id => seatedParts.add(id));
  ui.explodeRange.value = String(snapshot.explode);
  selectedId = snapshot.selectedId;
  isolated = snapshot.isolated;
  applyInspection();
  updateSelectionUi();
  if (isolated) focusSelectedPart();
  else resetCamera();
  showToast("已撤销上一次取件或放回");
}

function resetAssembly() {
  if (!modelReady) return;
  for (const id of instanceIds) freeTakeProgress.set(id, 0);
  seatedParts.clear();
  recoveryHistory.clear();
  ui.jawRange.value = String(mechanism.joints.find(item => item.id === "moving_slide").initialJawGap_m * 1000);
  setMode(activeMode);
  resetCamera();
  showToast("整机与视角已复位，可以重新开始");
}

function clearHighlights() {
  for (const { material } of materialRecords) {
    if (material.emissive) material.emissive.copy(material.userData.baseEmissive);
    material.emissiveIntensity = material.userData.baseEmissiveIntensity;
  }
}

function applyIsolation() {
  for (const { material, instanceId } of materialRecords) {
    const dim = isolated && selectedId && instanceId !== selectedId;
    material.transparent = dim || material.userData.baseTransparent;
    material.opacity = dim ? 0.1 : material.userData.baseOpacity;
    material.depthWrite = !dim;
  }
  ui.isolateButton.textContent = isolated ? "恢复整机显示" : "单独观察所选零件";
}

function updateSelectionUi() {
  clearHighlights();
  $$(".part-chip, .mobile-part-chip").forEach((button) => {
    button.classList.toggle("is-selected", button.dataset.instanceId === selectedId);
  });
  if (!selectedId) {
    ui.selectedLabel.textContent = "整机装配体";
    ui.selectedRole.textContent = "15 个实例 · 11 种零件";
    ui.selectedConstraint.textContent = "丝杠—螺母联动";
    ui.selectedState.textContent = "可操作";
    ui.isolateButton.disabled = true;
    ui.takeSelectedButton.disabled = true;
    updateFreeTakeUi();
    freeTakeArrow.visible = false;
    applyIsolation();
    return;
  }
  const meta = partMeta(selectedId);
  ui.selectedLabel.textContent = meta.label;
  ui.selectedRole.textContent = meta.role;
  ui.selectedConstraint.textContent = meta.constraint;
  const currentStep = mechanism?.disassembly.steps[currentStepIndex];
  const isCurrent = activeMode === "disassemble" && currentStep?.instanceIds.includes(selectedId);
  const isRemoved = activeMode === "disassemble" && !partPivots.get(selectedId)?.visible;
  ui.selectedState.textContent = isRemoved
    ? "已拆下 · 已隐藏"
    : isCurrent
    ? "当前可拆"
    : activeMode === "operate"
      ? "机构联动中"
      : activeMode === "inspect"
        ? "可自由拖出"
        : activeMode === "disassemble"
          ? "顺序锁定"
          : "可观察";
  ui.isolateButton.disabled = activeMode !== "inspect";
  for (const record of materialRecords.filter((item) => item.instanceId === selectedId)) {
    if (record.material.emissive) record.material.emissive.set(0xed9534);
    record.material.emissiveIntensity = 0.38;
  }
  applyIsolation();
  updateFreeTakeUi();
  updateFreeTakeArrow();
}

function selectPart(instanceId) {
  selectedId = instanceId;
  updateSelectionUi();
}

function buildPartList() {
  const counts = {};
  for (const id of instanceIds) counts[basePartId(id)] = (counts[basePartId(id)] || 0) + 1;
  ui.partList.replaceChildren();
  ui.mobilePartStrip.replaceChildren();
  for (const id of instanceIds) {
    const base = basePartId(id);
    const number = Number(id.match(/_(\d{2})$/)?.[1] || 1);
    const button = document.createElement("button");
    button.type = "button";
    button.className = "part-chip";
    button.dataset.instanceId = id;
    button.textContent = `${partMeta(id).label}${counts[base] > 1 ? ` ${number}` : ""}`;
    button.addEventListener("click", () => selectPart(id));
    ui.partList.append(button);

    const mobileButton = button.cloneNode(true);
    mobileButton.className = "mobile-part-chip";
    mobileButton.addEventListener("click", () => selectPart(id));
    ui.mobilePartStrip.append(mobileButton);
  }
}

function currentStep() {
  return mechanism?.disassembly.steps[currentStepIndex] || null;
}

function updateStepUi() {
  if (!mechanism) return;
  const steps = mechanism.disassembly.steps;
  const step = currentStep();
  const complete = currentStepIndex >= steps.length;
  const displayIndex = complete ? steps.length : currentStepIndex + 1;
  const number = `${String(displayIndex).padStart(2, "0")} / ${String(steps.length).padStart(2, "0")}`;
  const title = complete ? "拆卸完成 · 可按上一步装回" : step.label;
  ui.stepNumber.textContent = complete ? `完成 ${steps.length} 个步骤` : `步骤 ${number}`;
  ui.stepTitle.textContent = title;
  ui.stepHint.textContent = step?.clearanceAxisWorld
    ? "先沿轴向退出连接，再向上取走，避开对面的钳口；装回时沿原路径返回。"
    : step?.motion === "helicalThenLinear"
    ? "沿橙色箭头，从螺钉头一侧向外拖；螺纹段会按导程旋出。"
    : "点中高亮零件，沿橙色箭头拖动；系统只开放当前步骤。";
  ui.dockStepNumber.textContent = number;
  ui.dockStepTitle.textContent = title;
  ui.stepProgressBar.style.width = `${((currentStepIndex + currentStepProgress) / steps.length) * 100}%`;
  ui.previousStep.disabled = currentStepIndex === 0 && currentStepProgress === 0;
  ui.nextStep.disabled = complete;
  if (step && activeMode === "disassemble" && !step.instanceIds.includes(selectedId)) selectPart(step.instanceIds[0]);
  if (activeMode === "disassemble" && selectedId) {
    ui.selectedState.textContent = !partPivots.get(selectedId)?.visible
      ? "已拆下 · 已隐藏"
      : step?.instanceIds.includes(selectedId) ? "当前可拆" : "顺序锁定";
  }
  if (activeMode === "disassemble" && !autoDemoRunning) {
    ui.mobileHint.textContent = step?.motion === "helicalThenLinear"
      ? "从螺钉头一侧 · 沿橙色箭头向外拖"
      : "拖橙色零件 · 当前步骤之外均锁定";
  }
  updateFreeTakeArrow();
  updateAutoDemoUi();
}

function easeInOutCubic(value) {
  return value < 0.5 ? 4 * value * value * value : 1 - Math.pow(-2 * value + 2, 3) / 2;
}

function animateCurrentProgress(target, onComplete) {
  if (activeTween) return;
  const step = currentStep();
  const fromTime = motionTime(step, currentStepProgress);
  const targetTime = motionTime(step, target);
  activeTween = {
    from: currentStepProgress,
    target,
    start: performance.now(),
    duration: Math.max(320, Math.abs(targetTime - fromTime) * 1000),
    step, fromTime, targetTime,
    onComplete,
  };
}

function updateAutoDemoUi() {
  if (!mechanism) return;
  const complete = currentStepIndex >= mechanism.disassembly.steps.length;
  ui.autoDemoButton.disabled = activeMode !== "disassemble";
  ui.autoDemoButton.classList.toggle("is-playing", autoDemoRunning);
  ui.autoDemoButton.setAttribute("aria-pressed", String(autoDemoRunning));
  if (autoDemoRunning) {
    ui.autoDemoButton.textContent = "Ⅱ 暂停演示";
    ui.mobileHint.textContent = autoDemoDirection === "forward" ? "自动拆解中 · 可随时暂停" : "自动装回中 · 可随时暂停";
  } else if (complete) {
    ui.autoDemoButton.textContent = "↶ 自动装回";
  } else if (autoDemoDirection === "backward" && (currentStepIndex > 0 || currentStepProgress > 0)) {
    ui.autoDemoButton.textContent = "↶ 继续装回";
  } else {
    ui.autoDemoButton.textContent = currentStepIndex > 0 || currentStepProgress > 0 ? "▶ 继续演示" : "▶ 自动演示";
  }
}

function stopAutoDemo({ silent = true, resetDirection = false } = {}) {
  if (autoDemoTimer) clearTimeout(autoDemoTimer);
  autoDemoTimer = null;
  const wasRunning = autoDemoRunning;
  autoDemoRunning = false;
  activeTween = null;
  if (resetDirection) {
    autoDemoDirection = currentStepIndex >= (mechanism?.disassembly.steps.length || 0) ? "backward" : "forward";
  }
  updateAutoDemoUi();
  if (wasRunning && !silent) showToast("自动演示已暂停，可继续手动操作");
}

function finishAutoDemo(message, nextDirection) {
  autoDemoRunning = false;
  autoDemoDirection = nextDirection;
  autoDemoTimer = null;
  updateStepUi();
  showToast(message);
}

function queueAutoDemoStep() {
  if (!autoDemoRunning || activeMode !== "disassemble") return;
  const steps = mechanism.disassembly.steps;
  if (autoDemoDirection === "forward") {
    const step = currentStep();
    if (!step) {
      finishAutoDemo("自动拆解完成；按同一按钮可自动装回", "backward");
      return;
    }
    selectPart(step.instanceIds[0]);
    animateCurrentProgress(1, () => {
      currentStepIndex += 1;
      currentStepProgress = 0;
      applyDisassembly();
      if (currentStepIndex >= steps.length) {
        finishAutoDemo("自动拆解完成；按同一按钮可自动装回", "backward");
      } else if (autoDemoRunning) {
        autoDemoTimer = setTimeout(queueAutoDemoStep, 260);
      }
    });
    return;
  }

  if (currentStepIndex >= steps.length) {
    currentStepIndex = steps.length - 1;
    currentStepProgress = 1;
    applyDisassembly();
  }
  const step = currentStep();
  if (!step) {
    finishAutoDemo("整机已装回", "forward");
    return;
  }
  selectPart(step.instanceIds[0]);
  animateCurrentProgress(0, () => {
    if (currentStepIndex === 0) {
      currentStepProgress = 0;
      applyDisassembly();
      finishAutoDemo("整机已按正确顺序装回", "forward");
    } else {
      currentStepIndex -= 1;
      currentStepProgress = 1;
      applyDisassembly();
      if (autoDemoRunning) autoDemoTimer = setTimeout(queueAutoDemoStep, 260);
    }
  });
}

function toggleAutoDemo() {
  if (autoDemoRunning) {
    stopAutoDemo({ silent: false });
    return;
  }
  autoDemoDirection = currentStepIndex >= mechanism.disassembly.steps.length ? "backward" : autoDemoDirection;
  if (currentStepIndex === 0 && currentStepProgress === 0) autoDemoDirection = "forward";
  autoDemoRunning = true;
  updateAutoDemoUi();
  queueAutoDemoStep();
}

function finishStepForward() {
  if (!currentStep()) return;
  animateCurrentProgress(1, () => {
    currentStepIndex += 1;
    currentStepProgress = 0;
    applyDisassembly();
  });
}

function stepBackward() {
  if (currentStepProgress > 0) {
    animateCurrentProgress(0, () => applyDisassembly());
    return;
  }
  if (currentStepIndex <= 0) return;
  currentStepIndex -= 1;
  currentStepProgress = 1;
  selectPart(currentStep().instanceIds[0]);
  animateCurrentProgress(0, () => applyDisassembly());
}

function setMode(mode) {
  if (!modelReady) return;
  const previousMode = activeMode;
  stopAutoDemo({ silent: true, resetDirection: true });
  activeMode = mode;
  // Exploded or extracted parts can legitimately move below the base. The
  // presentation floor must not hide them while inspecting the assembly.
  ground.visible = mode === "operate";
  activeTween = null;
  operationTween = null;
  dragState = null;
  controls.enabled = true;
  isolated = false;
  currentStepIndex = 0;
  currentStepProgress = 0;
  ui.explodeRange.value = "0";
  ui.app.dataset.mode = mode;
  $$("[data-mode-button]").forEach((button) => button.classList.toggle("is-active", button.dataset.modeButton === mode));
  $$("[data-control-panel]").forEach((panel) => panel.classList.toggle("is-active", panel.dataset.controlPanel === mode));
  ui.stepCard.hidden = mode !== "disassemble";
  restorePartTransforms();
  if (mode !== "inspect") freeTakeArrow.visible = false;
  applyIsolation();
  if (mode === "operate") applyOperation();
  if (mode === "disassemble") {
    applyDisassembly();
    showToast("先解除连接，再依次取件；上一步可原路装回");
  }
  if (mode === "inspect") {
    lastInspectionExplode = null;
    resetCamera();
    applyInspection();
    showToast("点中任意零件，沿橙色箭头自由拖出");
  } else if (previousMode === "inspect") {
    resetCamera();
  }
  ui.mobileHint.textContent = mode === "operate"
    ? "拖动钳身夹紧 · 拖空白旋转视角"
    : mode === "disassemble"
      ? "按当前步骤拖橙色零件 · 或自动演示"
      : "点零件并沿橙色箭头拖出";
  updateSelectionUi();
}

function pickInstance(event) {
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const meshes = [...partObjects.entries()]
    .filter(([id]) => partPivots.get(id)?.visible)
    .map(([, object]) => object);
  const hit = raycaster.intersectObjects(meshes, true).find((item) => item.object.userData.instanceId);
  return hit?.object.userData.instanceId || null;
}

function projectedAxis(axisArray, distance, pivotGroup) {
  const rect = renderer.domElement.getBoundingClientRect();
  const start = new THREE.Vector3();
  pivotGroup.getWorldPosition(start);
  const end = start.clone().addScaledVector(new THREE.Vector3().fromArray(axisArray).normalize(), distance);
  const projectedStart = start.clone().project(camera);
  const projectedEnd = end.project(camera);
  let dx = ((projectedEnd.x - projectedStart.x) * rect.width) / 2;
  let dy = (-(projectedEnd.y - projectedStart.y) * rect.height) / 2;
  let pixels = Math.hypot(dx, dy);
  if (pixels < 24) {
    const axis = new THREE.Vector3().fromArray(axisArray);
    dx = Math.abs(axis.y) > 0.5 ? 0 : axis.z >= 0 ? 1 : -1;
    dy = Math.abs(axis.y) > 0.5 ? (axis.y >= 0 ? -1 : 1) : 0;
    pixels = 120;
  } else {
    dx /= pixels;
    dy /= pixels;
    pixels = Math.max(80, pixels);
  }
  return { x: dx, y: dy, pixels };
}

function capturePointer(event, state) {
  dragState = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, moved: false, ...state };
  controls.enabled = false;
  renderer.domElement.setPointerCapture(event.pointerId);
  event.preventDefault();
  event.stopImmediatePropagation();
}

function onPointerDown(event) {
  if (!modelReady || event.button !== 0) return;
  const id = pickInstance(event);
  if (!id) return;
  selectPart(id);
  if (activeMode === "disassemble") {
    stopAutoDemo({ silent: true, resetDirection: true });
    const step = currentStep();
    if (!step || !step.instanceIds.includes(id)) {
      capturePointer(event, { kind: "selection" });
      showToast(step ? `当前应先：${step.label}` : "拆卸已经完成");
      return;
    }
    capturePointer(event, {
      kind: "disassembly",
      startProgress: currentStepProgress,
      screenAxis: projectedAxis(extractionMotion(step, currentStepProgress).travelAxis, step.totalDistance_m, partPivots.get(id)),
    });
    return;
  }
  if (activeMode === "operate") {
    operationTween = null;
    if (mechanism.groups.movingSlide.includes(id)) {
      capturePointer(event, {
        kind: "operation-slide",
        startGap: Number(ui.jawRange.value),
        screenAxis: projectedAxis([0, 0, 1], 0.055, partPivots.get(id)),
      });
      return;
    }
    if (mechanism.groups.leadScrewRotor.includes(id)) {
      capturePointer(event, { kind: "operation-screw", startGap: Number(ui.jawRange.value) });
      showToast("左右滑动丝杠，每 120 像素约转一圈");
      return;
    }
  }
  if (activeMode === "inspect") {
    const spec = inspectionById.get(id);
    if (spec) {
      capturePointer(event, {
        kind: "free-take",
        instanceId: id,
        startProgress: freeTakeProgress.get(id) ?? 0,
        recoveryBefore: recoverySnapshot(),
        screenAxis: projectedAxis(stepByInstanceId.has(id) ? extractionMotion({ ...stepByInstanceId.get(id), axisWorld: spec.freeTakeAxisWorld }, freeTakeProgress.get(id) ?? 0, spec.freeTakeDistance_m).travelAxis : spec.freeTakeAxisWorld, spec.freeTakeDistance_m, partPivots.get(id)),
      });
      return;
    }
  }
  capturePointer(event, { kind: "selection" });
}

function onPointerMove(event) {
  if (!dragState || dragState.pointerId !== event.pointerId) return;
  const dx = event.clientX - dragState.startX;
  const dy = event.clientY - dragState.startY;
  dragState.moved ||= Math.hypot(dx, dy) > 4;
  if (dragState.kind === "disassembly") {
    const projected = dx * dragState.screenAxis.x + dy * dragState.screenAxis.y;
    currentStepProgress = THREE.MathUtils.clamp(dragState.startProgress + projected / dragState.screenAxis.pixels, 0, 1);
    applyDisassembly();
  } else if (dragState.kind === "operation-slide") {
    const projected = dx * dragState.screenAxis.x + dy * dragState.screenAxis.y;
    const deltaMm = (projected / dragState.screenAxis.pixels) * 55;
    ui.jawRange.value = String(THREE.MathUtils.clamp(dragState.startGap + deltaMm, 0, 55));
    applyOperation();
  } else if (dragState.kind === "operation-screw") {
    const deltaMm = (dx / 120) * 4;
    ui.jawRange.value = String(THREE.MathUtils.clamp(dragState.startGap + deltaMm, 0, 55));
    applyOperation();
  } else if (dragState.kind === "free-take") {
    const projected = dx * dragState.screenAxis.x + dy * dragState.screenAxis.y;
    const progress = THREE.MathUtils.clamp(
      dragState.startProgress + projected / dragState.screenAxis.pixels,
      0,
      1
    );
    if (dragState.moved && !dragState.recoverySaved) {
      recoveryHistory.push(dragState.recoveryBefore);
      dragState.recoverySaved = true;
    }
    freeTakeProgress.set(dragState.instanceId, progress);
    applyInspection();
  }
  event.preventDefault();
  event.stopImmediatePropagation();
}

function onPointerUp(event) {
  if (!dragState || dragState.pointerId !== event.pointerId) return;
  const finishedDrag = dragState;
  const completedDisassemblyDrag = finishedDrag.kind === "disassembly";
  renderer.domElement.releasePointerCapture(event.pointerId);
  dragState = null;
  controls.enabled = true;
  if (completedDisassemblyDrag) {
    const forward = currentStepProgress >= 0.52;
    animateCurrentProgress(forward ? 1 : 0, () => {
      if (forward) {
        currentStepIndex += 1;
        currentStepProgress = 0;
      }
      applyDisassembly();
    });
  } else if (finishedDrag.kind === "free-take" && finishedDrag.moved) {
    const progress = freeTakeProgress.get(finishedDrag.instanceId) ?? 0;
    showToast(`${partMeta(finishedDrag.instanceId).label} 已取出 ${Math.round(progress * 100)}%`);
  }
  event.preventDefault();
  event.stopImmediatePropagation();
}

renderer.domElement.addEventListener("pointerdown", onPointerDown, { capture: true });
renderer.domElement.addEventListener("pointermove", onPointerMove, { capture: true });
renderer.domElement.addEventListener("pointerup", onPointerUp, { capture: true });
renderer.domElement.addEventListener("pointercancel", onPointerUp, { capture: true });

$$(`[data-mode-button]`).forEach((button) => button.addEventListener("click", () => setMode(button.dataset.modeButton)));
ui.jawRange.addEventListener("input", () => { operationTween = null; applyOperation(); });
ui.closeOneTurn.addEventListener("click", () => {
  turnLeadScrew(-1);
});
ui.openOneTurn.addEventListener("click", () => {
  turnLeadScrew(1);
});
ui.nextStep.addEventListener("click", () => {
  stopAutoDemo({ silent: true, resetDirection: true });
  finishStepForward();
});
ui.previousStep.addEventListener("click", () => {
  stopAutoDemo({ silent: true, resetDirection: true });
  stepBackward();
});
ui.autoDemoButton.addEventListener("click", toggleAutoDemo);
ui.explodeRange.addEventListener("input", () => {
  recoveryHistory.push(recoverySnapshot((lastInspectionExplode ?? 0) * 100));
  seatedParts.clear();
  applyInspection();
});
ui.takeSelectedButton.addEventListener("click", () => {
  if (activeMode !== "inspect" || !selectedId || !inspectionById.has(selectedId)) return;
  recoveryHistory.push(recoverySnapshot());
  freeTakeProgress.set(selectedId, 1);
  isolated = true;
  applyInspection();
  applyIsolation();
  focusSelectedPart();
  showToast(`${partMeta(selectedId).label}已取出；点“放回所选”即可恢复`);
});
ui.returnSelectedButton.addEventListener("click", () => {
  if (activeMode !== "inspect" || !selectedId) return;
  recoveryHistory.push(recoverySnapshot());
  freeTakeProgress.set(selectedId, 0);
  seatedParts.add(selectedId);
  isolated = false;
  applyInspection();
  applyIsolation();
  resetCamera();
  showToast(`${partMeta(selectedId).label}已回到装配位置`);
});
ui.undoTakeButton.addEventListener("click", undoInspection);
ui.resetFreeTakeButton.addEventListener("click", () => {
  recoveryHistory.push(recoverySnapshot());
  for (const id of instanceIds) freeTakeProgress.set(id, 0);
  seatedParts.clear();
  ui.explodeRange.value = "0";
  isolated = false;
  applyInspection();
  updateSelectionUi();
  resetCamera();
  showToast("所有零件已装回");
});
ui.isolateButton.addEventListener("click", () => {
  if (!selectedId) return;
  isolated = !isolated;
  applyIsolation();
  if (isolated) focusSelectedPart();
  else resetCamera();
});
ui.resetViewButton.addEventListener("click", resetCamera);
ui.resetAssemblyButton.addEventListener("click", resetAssembly);
ui.fullscreenButton.addEventListener("click", async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await ui.app.requestFullscreen({ navigationUI: "hide" });
  } catch {
    showToast("当前浏览器不允许网页全屏，可添加到手机主屏使用");
  }
});
document.addEventListener("fullscreenchange", () => {
  ui.fullscreenButton.textContent = document.fullscreenElement ? "退出全屏" : "全屏";
});
if (!ui.app.requestFullscreen) ui.fullscreenButton.hidden = true;
ui.inspectorToggle.addEventListener("click", () => {
  const collapsed = ui.inspector.classList.toggle("is-collapsed");
  ui.inspectorToggle.setAttribute("aria-expanded", String(!collapsed));
});
ui.closeInspector.addEventListener("click", () => {
  ui.inspector.classList.add("is-collapsed");
  ui.inspectorToggle.setAttribute("aria-expanded", "false");
});

async function loadGlb(url) {
  const loader = new GLTFLoader();
  return new Promise((resolve, reject) => {
    loader.load(
      url,
      resolve,
      (event) => {
        if (event.total) setLoading((event.loaded / event.total) * 94);
        else setLoading(Math.min(88, (event.loaded / 2_319_040) * 94));
      },
      reject
    );
  });
}

async function initialiseModel() {
  try {
    setLoading(4);
    const [mechanismData, gltf] = await Promise.all([
      fetch("./assets/mechanism.json").then((response) => {
        if (!response.ok) throw new Error(`机构数据读取失败：${response.status}`);
        return response.json();
      }),
      loadGlb("./assets/虎钳_assembled.glb"),
    ]);
    mechanism = mechanismData;
    inspectionById = new Map((mechanism.inspection?.parts || []).map((part) => [part.instanceId, part]));
    stepByInstanceId = new Map();
    for (const step of mechanism.disassembly.steps) {
      for (const id of step.instanceIds) stepByInstanceId.set(id, step);
    }
    operationGroups.rotor.position.fromArray(mechanism.joints.find((item) => item.id === "lead_screw_rotation").pivotWorld_m);
    scene.add(gltf.scene);
    instanceIds = [...new Set(Object.values(mechanism.groups).flat())];
    const missingInspection = instanceIds.filter((id) => !inspectionById.has(id));
    if (missingInspection.length) throw new Error(`自由取件数据缺少实例：${missingInspection.join(", ")}`);
    for (const id of instanceIds) freeTakeProgress.set(id, 0);
    for (const id of instanceIds) {
      const object = gltf.scene.getObjectByName(nodeName(id));
      if (!object) throw new Error(`GLB 缺少实例节点：${nodeName(id)}`);
      makePartPivot(object, id);
    }
    for (const id of mechanism.groups.movingSlide) operationGroups.moving.attach(partPivots.get(id));
    for (const id of mechanism.groups.leadScrewRotor) operationGroups.rotor.attach(partPivots.get(id));
    storeBaseTransforms();

    let triangleCount = 0;
    for (const object of partObjects.values()) {
      object.traverse((child) => {
        if (!child.isMesh) return;
        triangleCount += child.geometry.index ? child.geometry.index.count / 3 : child.geometry.attributes.position.count / 3;
      });
    }
    ui.triangleCount.textContent = `${Math.round(triangleCount).toLocaleString("zh-CN")} tris`;
    buildPartList();
    modelReady = true;
    ui.jawRange.value = String(mechanism.joints.find((item) => item.id === "moving_slide").initialJawGap_m * 1000);
    applyOperation();
    updateSelectionUi();
    updateStepUi();
    setLoading(100);
    setTimeout(() => ui.loadingPanel.classList.add("is-hidden"), 220);
  } catch (error) {
    console.error(error);
    ui.loadingPanel.querySelector(".loading-kicker").textContent = "模型读取失败；请通过本地 HTTP 服务打开本页面";
    ui.loadingValue.textContent = "!";
  }
}

function render(time) {
  requestAnimationFrame(render);
  if (operationTween) {
    const progress = THREE.MathUtils.clamp((time - operationTween.start) / operationTween.duration, 0, 1);
    ui.jawRange.value = String(THREE.MathUtils.lerp(operationTween.from, operationTween.target, progress));
    applyOperation();
    if (progress >= 1) operationTween = null;
  }
  if (activeTween) {
    const elapsed = (time - activeTween.start) / activeTween.duration;
    const progress = THREE.MathUtils.clamp(elapsed, 0, 1);
    currentStepProgress = activeTween.step?.motion === "helicalThenLinear"
      ? motionProgress(activeTween.step, THREE.MathUtils.lerp(activeTween.fromTime, activeTween.targetTime, progress))
      : THREE.MathUtils.lerp(activeTween.from, activeTween.target, easeInOutCubic(progress));
    applyDisassembly();
    if (progress >= 1) {
      const callback = activeTween.onComplete;
      activeTween = null;
      callback?.();
    }
  }
  controls.update();
  renderer.render(scene, camera);
}

resizeRenderer();
initialiseModel();
requestAnimationFrame(render);
