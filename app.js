import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

document.documentElement.dataset.appStage = "module-loaded";

const canvas = document.querySelector("#scene-canvas");
const loadingScreen = document.querySelector("#loading-screen");
const loadProgress = document.querySelector("#load-progress");
const loadPercent = document.querySelector("#load-percent");
const errorBanner = document.querySelector("#error-banner");
const errorText = document.querySelector("#error-text");
const labelsRoot = document.querySelector("#labels");

const state = {
  hour: 14.5,
  film: 100,
  shade: 100,
  insect: 100,
  vent: 35,
  filmVisible: true,
  roofVisible: true,
  insectVisible: true,
  structureVisible: true,
  mode: "solid",
  labels: true,
  tour: true,
  cameraIndex: 0,
};

const cameraViews = [
  { name: "整体", position: new THREE.Vector3(46, 22, 35), target: new THREE.Vector3(0, 2.4, 0) },
  { name: "双脊", position: new THREE.Vector3(26, 11, 21), target: new THREE.Vector3(0, 4.1, 0) },
  { name: "通风", position: new THREE.Vector3(16, 8.8, 14.5), target: new THREE.Vector3(0, 4.3, -0.5) },
  { name: "柱网", position: new THREE.Vector3(-18.5, 2.45, 0), target: new THREE.Vector3(8.5, 2.1, 0) },
  { name: "围护网", position: new THREE.Vector3(17, 4.8, -15.5), target: new THREE.Vector3(0, 2.15, -4.5) },
  { name: "俯视", position: new THREE.Vector3(0.01, 46, 0.01), target: new THREE.Vector3(0, 0, 0) },
];

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: false,
  powerPreference: "high-performance",
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.localClippingEnabled = true;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1a2822);
scene.fog = new THREE.FogExp2(0x1a2822, 0.0055);

const skyUniforms = {
  uTopColor: { value: new THREE.Color(0x7faec8) },
  uHorizonColor: { value: new THREE.Color(0xc8d8d1) },
  uGroundColor: { value: new THREE.Color(0x596858) },
  uSunColor: { value: new THREE.Color(0xffe7bd) },
  uSunDirection: { value: new THREE.Vector3(0, 1, 0) },
  uDaylight: { value: 1 },
};

const skyDome = new THREE.Mesh(
  new THREE.SphereGeometry(180, 40, 24),
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
    uniforms: skyUniforms,
    vertexShader: `
      varying vec3 vDirection;
      void main() {
        vDirection = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vDirection;
      uniform vec3 uTopColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uGroundColor;
      uniform vec3 uSunColor;
      uniform vec3 uSunDirection;
      uniform float uDaylight;
      void main() {
        float h = clamp(vDirection.y * 0.5 + 0.5, 0.0, 1.0);
        vec3 lower = mix(uGroundColor, uHorizonColor, smoothstep(0.18, 0.51, h));
        vec3 sky = mix(lower, uTopColor, smoothstep(0.46, 0.96, h));
        float sunAmount = max(dot(normalize(vDirection), normalize(uSunDirection)), 0.0);
        float halo = pow(sunAmount, 20.0) * 0.16 + pow(sunAmount, 220.0) * 0.8;
        sky += uSunColor * halo * mix(0.16, 1.0, uDaylight);
        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  }),
);
skyDome.renderOrder = -1000;
skyDome.frustumCulled = false;
scene.add(skyDome);

const camera = new THREE.PerspectiveCamera(
  42,
  window.innerWidth / window.innerHeight,
  0.1,
  400,
);
camera.position.copy(cameraViews[0].position);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.065;
controls.target.copy(cameraViews[0].target);
controls.minDistance = 0.8;
controls.maxDistance = 105;
controls.minPolarAngle = 0.04;
controls.maxPolarAngle = Math.PI * 0.965;
controls.screenSpacePanning = true;
controls.zoomToCursor = true;
controls.mouseButtons.LEFT = THREE.MOUSE.ROTATE;
controls.mouseButtons.MIDDLE = THREE.MOUSE.DOLLY;
controls.mouseButtons.RIGHT = THREE.MOUSE.PAN;
function syncCameraReadout() {
  canvas.dataset.cameraPosition = camera.position
    .toArray()
    .map((value) => value.toFixed(3))
    .join(",");
}
controls.addEventListener("change", syncCameraReadout);
window.__greenhouseDemo = {
  camera,
  controls,
  renderer,
  scene,
  state,
};
document.documentElement.dataset.appStage = "controls-ready";

const hemisphere = new THREE.HemisphereLight(0xabc7b9, 0x101511, 1.4);
scene.add(hemisphere);

const sun = new THREE.DirectionalLight(0xffe4b8, 3.3);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -38;
sun.shadow.camera.right = 38;
sun.shadow.camera.top = 28;
sun.shadow.camera.bottom = -28;
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 100;
sun.shadow.bias = -0.00035;
scene.add(sun);

const rim = new THREE.DirectionalLight(0x70b9a6, 0.8);
rim.position.set(-30, 15, 24);
scene.add(rim);

const moon = new THREE.DirectionalLight(0x9bbbd1, 0.0);
moon.position.set(-24, 30, 18);
scene.add(moon);

const ground = new THREE.Mesh(
  new THREE.CircleGeometry(78, 96),
  new THREE.MeshStandardMaterial({
    color: 0x1d261e,
    roughness: 0.96,
    metalness: 0.0,
  }),
);
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.055;
ground.receiveShadow = true;
scene.add(ground);

const grid = new THREE.GridHelper(108, 54, 0x708175, 0x34473b);
grid.position.y = 0.005;
grid.material.transparent = true;
grid.material.opacity = 0.33;
scene.add(grid);

for (const radius of [24, 31.5, 40]) {
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(radius, radius + 0.035, 128),
    new THREE.MeshBasicMaterial({
      color: radius === 24 ? 0x6b7a68 : 0x344036,
      transparent: true,
      opacity: radius === 24 ? 0.42 : 0.25,
      side: THREE.DoubleSide,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.02;
  scene.add(ring);
}

const starPositions = [];
for (let i = 0; i < 520; i += 1) {
  const theta = Math.random() * Math.PI * 2;
  const radius = 85 + Math.random() * 120;
  const height = 15 + Math.random() * 90;
  starPositions.push(Math.cos(theta) * radius, height, Math.sin(theta) * radius);
}
const starGeometry = new THREE.BufferGeometry();
starGeometry.setAttribute("position", new THREE.Float32BufferAttribute(starPositions, 3));
const stars = new THREE.Points(
  starGeometry,
  new THREE.PointsMaterial({
    color: 0xdde7dc,
    size: 0.22,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  }),
);
scene.add(stars);

const modelRoot = new THREE.Group();
scene.add(modelRoot);

const roleGroups = {
  structure: [],
  foundation: [],
  "roof-film": [],
  "roof-net": [],
  "roof-net-fixed": [],
  "perimeter-film": [],
  "perimeter-net": [],
  "ginger-bags": [],
  "vent-cover": [],
  drainage: [],
  door: [],
  crop: [],
  "soil-bed": [],
  detail: [],
};

const netVertexShader = `
  varying vec3 vLocalPosition;
  varying vec3 vViewNormal;
  void main() {
    vLocalPosition = position;
    vViewNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const netFragmentShader = `
  varying vec3 vLocalPosition;
  varying vec3 vViewNormal;
  uniform vec3 uColor;
  uniform float uGridSize;
  uniform float uLineWidth;
  uniform float uOpacity;
  uniform float uHoleOpacity;
  uniform float uCoverage;
  uniform float uMinY;
  uniform float uMaxY;

  float gridAxis(float value, float width) {
    float q = value / uGridSize;
    float d = abs(fract(q + 0.5) - 0.5);
    float aa = max(fwidth(q) * 1.15, 0.005);
    return 1.0 - smoothstep(width, width + aa, d);
  }

  void main() {
    float deployedMinY = mix(uMaxY, uMinY, uCoverage);
    if (vLocalPosition.y < deployedMinY - 0.006) discard;

    vec3 n = abs(normalize(vViewNormal));
    float gx;
    float gy;
    if (n.y > n.x && n.y > n.z) {
      gx = gridAxis(vLocalPosition.x, uLineWidth);
      gy = gridAxis(vLocalPosition.z, uLineWidth);
    } else if (n.x > n.z) {
      gx = gridAxis(vLocalPosition.y, uLineWidth);
      gy = gridAxis(vLocalPosition.z, uLineWidth);
    } else {
      gx = gridAxis(vLocalPosition.x, uLineWidth);
      gy = gridAxis(vLocalPosition.y, uLineWidth);
    }
    float line = max(gx, gy);
    float alpha = mix(uHoleOpacity, uOpacity, line);
    vec3 color = mix(uColor * 0.72, uColor * 1.18, line);
    gl_FragColor = vec4(color, alpha);
  }
`;

const filmVertexShader = `
  varying vec3 vLocalPosition;
  varying vec3 vViewNormal;
  varying vec3 vViewPosition;
  void main() {
    vLocalPosition = position;
    vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
    vViewNormal = normalize(normalMatrix * normal);
    vViewPosition = -viewPosition.xyz;
    gl_Position = projectionMatrix * viewPosition;
  }
`;

const filmFragmentShader = `
  varying vec3 vLocalPosition;
  varying vec3 vViewNormal;
  varying vec3 vViewPosition;
  uniform vec3 uColor;
  uniform float uCoverage;
  uniform float uMinY;
  uniform float uMaxY;
  uniform float uOpacity;
  uniform float uSheen;

  void main() {
    float deployedMinY = mix(uMaxY, uMinY, uCoverage);
    if (vLocalPosition.y < deployedMinY - 0.008) discard;

    vec3 normal = normalize(vViewNormal);
    vec3 viewDirection = normalize(vViewPosition);
    float facing = abs(dot(normal, viewDirection));
    float fresnel = pow(1.0 - facing, 2.1);
    float crease = 0.5 + 0.5 * sin(vLocalPosition.x * 3.7 + vLocalPosition.z * 2.1 + vLocalPosition.y * 4.3);
    float drift = 0.5 + 0.5 * sin(vLocalPosition.x * 1.25 - vLocalPosition.z * 4.8);
    float hem = 1.0 - smoothstep(0.0, 0.075, vLocalPosition.y - deployedMinY);

    vec3 shadowTint = uColor * 0.78;
    vec3 sheenTint = mix(vec3(0.91, 0.98, 0.97), uColor, 0.22);
    vec3 color = mix(shadowTint, sheenTint, clamp(fresnel * 0.72 + drift * 0.16 + hem * 0.2, 0.0, 1.0));
    float alpha = uOpacity + fresnel * uSheen + crease * 0.035 + hem * 0.24;
    gl_FragColor = vec4(color, clamp(alpha, 0.0, 0.8));
  }
`;

function makeNetMaterial({ color, gridSize, lineWidth, lineOpacity, holeOpacity }) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uGridSize: { value: gridSize },
      uLineWidth: { value: lineWidth },
      uOpacity: { value: lineOpacity },
      uHoleOpacity: { value: holeOpacity },
      uCoverage: { value: 1 },
      uMinY: { value: 0 },
      uMaxY: { value: 6 },
    },
    vertexShader: netVertexShader,
    fragmentShader: netFragmentShader,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
}

const shadeMaterial = makeNetMaterial({
  color: 0x080a0a,
  gridSize: 0.085,
  lineWidth: 0.021,
  lineOpacity: 0.985,
  holeOpacity: 0.06,
});

const insectMaterial = makeNetMaterial({
  color: 0xaeb2b1,
  gridSize: 0.17,
  lineWidth: 0.029,
  lineOpacity: 0.93,
  holeOpacity: 0.055,
});

function makeFilmMaterial({ color, opacity, sheen }) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uCoverage: { value: 1 },
      uMinY: { value: 0 },
      uMaxY: { value: 6 },
      uOpacity: { value: opacity },
      uSheen: { value: sheen },
    },
    vertexShader: filmVertexShader,
    fragmentShader: filmFragmentShader,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
}

const filmMaterial = makeFilmMaterial({
  color: 0xa9cbc6,
  opacity: 0.15,
  sheen: 0.27,
});

const roleMaterials = {
  structure: new THREE.MeshStandardMaterial({
    color: 0x202725,
    metalness: 0.78,
    roughness: 0.3,
  }),
  foundation: new THREE.MeshStandardMaterial({
    color: 0x5b5b51,
    metalness: 0.05,
    roughness: 0.9,
  }),
  drainage: new THREE.MeshStandardMaterial({
    color: 0x939996,
    metalness: 0.72,
    roughness: 0.28,
  }),
  door: new THREE.MeshStandardMaterial({
    color: 0x26312e,
    metalness: 0.55,
    roughness: 0.38,
  }),
  crop: new THREE.MeshStandardMaterial({
    color: 0x3e713b,
    roughness: 0.9,
  }),
  "soil-bed": new THREE.MeshStandardMaterial({
    color: 0x3a281c,
    roughness: 1,
  }),
  detail: new THREE.MeshStandardMaterial({
    color: 0x505854,
    metalness: 0.35,
    roughness: 0.52,
  }),
};

function prepareVentCover(mesh) {
  mesh.geometry.computeBoundingBox();
  const top = mesh.geometry.boundingBox.max.y;
  mesh.geometry.translate(0, -top, 0);
  mesh.position.y += top;
  mesh.userData.ventTop = top;
}

const allAnimatedMeshes = [];
const roofMaterialInstances = [];
const roofCenterMaterialInstances = [];
const filmMaterialInstances = [];
const insectMaterialInstances = [];
let rollerSet = null;

function cloneNetMaterial(template, mesh, coverage = 1) {
  const mat = template.clone();
  mat.uniforms = THREE.UniformsUtils.clone(template.uniforms);
  mesh.geometry.computeBoundingBox();
  mat.uniforms.uMinY.value = mesh.geometry.boundingBox.min.y;
  mat.uniforms.uMaxY.value = mesh.geometry.boundingBox.max.y;
  mat.uniforms.uCoverage.value = coverage;
  return mat;
}

function cloneFilmMaterial(template, mesh, coverage = 1) {
  const mat = template.clone();
  mat.uniforms = THREE.UniformsUtils.clone(template.uniforms);
  mesh.geometry.computeBoundingBox();
  mat.uniforms.uMinY.value = mesh.geometry.boundingBox.min.y;
  mat.uniforms.uMaxY.value = mesh.geometry.boundingBox.max.y;
  mat.uniforms.uCoverage.value = coverage;
  return mat;
}

function applyImportedMaterial(mesh) {
  const role = mesh.userData.viewer_role || "detail";
  if (role === "roof-net") {
    const mat = cloneNetMaterial(shadeMaterial, mesh, state.shade / 100);
    mesh.material = mat;
    roofMaterialInstances.push(mat);
  } else if (role === "roof-net-fixed") {
    const mat = cloneNetMaterial(shadeMaterial, mesh, 1);
    mesh.material = mat;
    roofCenterMaterialInstances.push(mat);
  } else if (role === "perimeter-net") {
    const mat = cloneNetMaterial(insectMaterial, mesh, state.insect / 100);
    mesh.material = mat;
    insectMaterialInstances.push(mat);
  } else if (role === "roof-film") {
    const mat = cloneFilmMaterial(filmMaterial, mesh, state.filmVisible ? state.film / 100 : 0);
    mesh.material = mat;
    mesh.renderOrder = 2;
    filmMaterialInstances.push(mat);
  } else if (role === "perimeter-film") {
    mesh.material = cloneFilmMaterial(filmMaterial, mesh, 1);
    mesh.renderOrder = 2;
  } else if (role === "vent-cover") {
    prepareVentCover(mesh);
    mesh.material = cloneFilmMaterial(filmMaterial, mesh, 1);
    mesh.renderOrder = 3;
  } else {
    mesh.material = roleMaterials[role] || roleMaterials.detail;
  }
  const isFilm = role === "roof-film" || role === "perimeter-film" || role === "vent-cover";
  const isNet = role === "roof-net" || role === "roof-net-fixed" || role === "perimeter-net";
  mesh.castShadow = !isFilm && !isNet;
  mesh.receiveShadow = true;
  mesh.userData.basePosition = mesh.position.clone();
  if (roleGroups[role]) {
    roleGroups[role].push(mesh);
  }
  allAnimatedMeshes.push(mesh);
}

const loader = new GLTFLoader();
function loadGLTF(url, onProgress) {
  return new Promise((resolve, reject) => {
    loader.load(url, resolve, onProgress, reject);
  });
}

/**
 * Draw all 3,392 bagged ginger plants with 45 instanced draw calls instead of
 * creating tens of thousands of individual scene nodes. The five template
 * meshes and exact Blender transforms are exported together with the project.
 */
function addInstancedGingerPlanting(model, templateGltf, layout) {
  const byVariant = Array.from({ length: 5 }, () => []);
  templateGltf.scene.updateMatrixWorld(true);
  templateGltf.scene.traverse((child) => {
    if (!child.isMesh) return;
    const variant = Number(child.userData.variant ?? child.parent?.userData.variant ?? -1);
    if (variant < 0 || variant >= byVariant.length) return;
    byVariant[variant].push(child);
  });

  const counts = new Array(byVariant.length).fill(0);
  for (const placement of layout.instances) counts[placement[0]] += 1;

  const plantingRoot = new THREE.Group();
  plantingRoot.name = "袋式生姜_实例化种植区";
  const position = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const yAxis = new THREE.Vector3(0, 1, 0);
  const unitScale = new THREE.Vector3(1, 1, 1);
  const matrix = new THREE.Matrix4();

  for (let variant = 0; variant < byVariant.length; variant += 1) {
    if (!byVariant[variant].length) continue;
    const placements = layout.instances.filter((placement) => placement[0] === variant);
    for (const source of byVariant[variant]) {
      const material = source.material;
      // The substrate uses a procedural Blender colour, so give its glTF
      // fallback the approved dark moist-coir colour for real-time rendering.
      if (material.name.includes("栽培基质")) {
        material.color.setHex(0x3a2415);
        material.roughness = 0.91;
        material.metalness = 0;
      }
      const instanced = new THREE.InstancedMesh(source.geometry, material, placements.length);
      instanced.name = `袋式生姜_模板${variant}_${source.name}`;
      instanced.userData.viewer_role = "ginger-bags";
      instanced.castShadow = false;
      instanced.receiveShadow = true;
      instanced.frustumCulled = false;

      placements.forEach((placement, index) => {
        const [, x, y, yaw] = placement;
        // Blender (x,y,z-up) -> glTF/Three.js (x,z,-y); yaw stays positive about +Y.
        position.set(x, 0, -y);
        quaternion.setFromAxisAngle(yAxis, yaw);
        matrix.compose(position, quaternion, unitScale);
        instanced.setMatrixAt(index, matrix);
      });
      instanced.instanceMatrix.needsUpdate = true;
      instanced.computeBoundingSphere();
      plantingRoot.add(instanced);
      roleGroups["ginger-bags"].push(instanced);
    }
  }

  model.add(plantingRoot);
  window.__gingerPlantingStats = {
    bags: layout.instances.length,
    variants: byVariant.length,
    instancedDrawCalls: plantingRoot.children.length,
    trianglesPerBag: 20954,
  };
  document.documentElement.dataset.gingerBags = String(layout.instances.length);
  document.documentElement.dataset.gingerDrawCalls = String(plantingRoot.children.length);
}

const greenhousePromise = loadGLTF(
  "./assets/double_ridge_greenhouse.glb?v=bagged-ginger-1",
  (event) => {
    if (!event.total) return;
    const percent = Math.min(100, Math.round((event.loaded / event.total) * 100));
    loadProgress.style.width = `${percent}%`;
    loadPercent.textContent = `${percent}%`;
  },
);
const gingerTemplatesPromise = loadGLTF("./assets/ginger_bag_templates.glb?v=bagged-ginger-1");
const gingerLayoutPromise = fetch("./assets/ginger_bag_layout.json?v=bagged-ginger-1").then((response) => {
  if (!response.ok) throw new Error(`Ginger layout request failed: ${response.status}`);
  return response.json();
});

Promise.all([greenhousePromise, gingerTemplatesPromise, gingerLayoutPromise])
  .then(([gltf, gingerGltf, layout]) => {
    const model = gltf.scene;
    model.updateMatrixWorld(true);
    const shadeNetSources = [];
    const shadeCenterSources = [];

    model.traverse((child) => {
      if (!child.isMesh) return;
      const role =
        child.userData.viewer_role ||
        child.parent?.userData.viewer_role ||
        "detail";
      child.userData.viewer_role = role;
      applyImportedMaterial(child);
      const sourceName = child.name || child.parent?.name || "";
      if (role === "roof-film" && sourceName.includes("屋面完整覆膜")) {
        shadeNetSources.push(child);
      } else if (role === "roof-film" && sourceName.includes("屋脊间倾斜连接面")) {
        shadeCenterSources.push(child);
      }
    });

    const shadeClones = [
      ...shadeNetSources.map((source) => ({ source, role: "roof-net" })),
      ...shadeCenterSources.map((source) => ({ source, role: "roof-net-fixed" })),
    ];
    for (const { source, role } of shadeClones) {
      const netClone = new THREE.Mesh(source.geometry);
      netClone.name = `${source.name}_遮阳网`;
      netClone.position.copy(source.position);
      netClone.position.y -= 0.07;
      netClone.quaternion.copy(source.quaternion);
      netClone.scale.copy(source.scale);
      netClone.userData.viewer_role = role;
      netClone.renderOrder = 0;
      model.add(netClone);
      applyImportedMaterial(netClone);
    }

    const initialBox = new THREE.Box3().setFromObject(model);
    const center = initialBox.getCenter(new THREE.Vector3());
    model.position.x -= center.x;
    model.position.z -= center.z;
    model.position.y -= initialBox.min.y;
    addInstancedGingerPlanting(model, gingerGltf, layout);
    modelRoot.add(model);

    buildAirflow();
    buildRollers();
    updateNetVisuals();
    updateVentVisuals();
    buildLabels();
    updateNetVisuals();
    setCameraView(0, true);
    updateSunVisual();
    updateChart();
    loadingScreen.classList.add("hidden");
    window.setTimeout(() => loadingScreen.remove(), 700);
  })
  .catch((error) => {
    console.error(error);
    loadingScreen.classList.add("hidden");
    errorBanner.hidden = false;
    errorText.textContent =
      "请确认 assets 中的温室、生姜模板与种植布局文件存在，并通过本地服务器打开页面。";
  });

let airflow;
const airflowPaths = [];
const airflowPoints = [];

function buildAirflow() {
  const positions = [];
  const pathXs = [-12, -4, 4, 12];
  for (const [rowIndex, zSign] of [-1, 1].entries()) {
    pathXs.forEach((x, index) => {
      const path = new THREE.CatmullRomCurve3([
        new THREE.Vector3(x, 0.8, zSign * 8.1),
        new THREE.Vector3(x, 1.6, zSign * 5.2),
        new THREE.Vector3(x, 2.5, zSign * 2.1),
        new THREE.Vector3(x, 3.9, zSign * 0.78),
        new THREE.Vector3(x, 4.8, zSign * 0.72),
      ]);
      path.userData = { phase: (rowIndex * 4 + index) * 0.08 };
      airflowPaths.push(path);
      for (let p = 0; p < 8; p += 1) {
        const point = path.getPoint(0);
        positions.push(point.x, point.y, point.z);
        airflowPoints.push({ path, offset: p / 8 });
      }
    });
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  airflow = new THREE.Points(
    geometry,
    new THREE.PointsMaterial({
      color: 0x8ad6c1,
      size: 0.2,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  scene.add(airflow);
}

function updateAirflow(elapsed) {
  if (!airflow) return;
  airflow.visible = state.vent > 3;
  airflow.material.opacity = 0.06 + state.vent * 0.007;
  const attribute = airflow.geometry.attributes.position;
  airflowPoints.forEach((item, index) => {
    const t = (elapsed * 0.11 + item.offset + item.path.userData.phase) % 1;
    const point = item.path.getPoint(t);
    attribute.setXYZ(index, point.x, point.y, point.z);
  });
  attribute.needsUpdate = true;
}

const labelData = [
  { text: "双脊高差 0.43 m", className: "", position: new THREE.Vector3(0, 5.3, 0.2) },
  { text: "通长顶部通风", className: "", position: new THREE.Vector3(4.5, 4.25, -0.8) },
  { text: "两列 × 13 根中柱", className: "", position: new THREE.Vector3(-3.5, 2.9, -0.9) },
  { text: "四周大孔防虫网", className: "mint", position: new THREE.Vector3(8.5, 1.3, -8.4) },
  { text: "可收放外层透明膜", className: "film", position: new THREE.Vector3(-10, 3.55, 4.6) },
  { text: "屋面细密遮阳网", className: "", position: new THREE.Vector3(9.5, 3.3, -4.8) },
];
const labels = [];

function buildLabels() {
  for (const item of labelData) {
    const element = document.createElement("div");
    element.className = `scene-label ${item.className}`.trim();
    element.textContent = item.text;
    labelsRoot.append(element);
    labels.push({ element, position: item.position });
  }
}

function updateLabels() {
  if (!labels.length) return;
  const width = window.innerWidth;
  const height = window.innerHeight;
  for (const label of labels) {
    const projected = label.position.clone().project(camera);
    const visible =
      state.labels && projected.z > -1 && projected.z < 1 && label.element.dataset.roleVisible !== "0";
    if (!visible) {
      label.element.style.opacity = "0";
      continue;
    }
    const x = (projected.x * 0.5 + 0.5) * width;
    const y = (-projected.y * 0.5 + 0.5) * height;
    label.element.style.opacity = "1";
    label.element.style.transform = `translate3d(${x + 18}px, ${y - 8}px, 0)`;
  }
}

function updateNetVisuals() {
  const filmLevel = state.filmVisible ? state.film / 100 : 0;
  const roofLevel = state.roofVisible ? state.shade / 100 : 0;
  const roofCenterLevel = THREE.MathUtils.clamp(roofLevel / 0.12, 0, 1);
  const insectLevel = state.insectVisible ? state.insect / 100 : 0;
  for (const material of filmMaterialInstances) {
    material.uniforms.uCoverage.value = filmLevel;
  }
  for (const material of roofMaterialInstances) {
    material.uniforms.uOpacity.value = 0.985;
    material.uniforms.uHoleOpacity.value = 0.06;
    material.uniforms.uCoverage.value = roofLevel;
  }
  for (const material of roofCenterMaterialInstances) {
    material.uniforms.uOpacity.value = 0.985;
    material.uniforms.uHoleOpacity.value = 0.06;
    material.uniforms.uCoverage.value = roofCenterLevel;
  }
  for (const material of insectMaterialInstances) {
    material.uniforms.uOpacity.value = 0.93;
    material.uniforms.uHoleOpacity.value = 0.055;
    material.uniforms.uCoverage.value = insectLevel;
  }

  for (const mesh of roleGroups["roof-film"]) {
    mesh.visible = filmLevel > 0.01 && state.mode !== "cutaway";
  }
  for (const mesh of roleGroups["roof-net"]) {
    mesh.visible = roofLevel > 0.01 && state.mode !== "cutaway";
  }
  for (const mesh of roleGroups["roof-net-fixed"]) {
    mesh.visible = roofLevel > 0.01 && state.mode !== "cutaway";
  }
  for (const mesh of roleGroups["vent-cover"]) {
    mesh.visible = state.filmVisible && state.mode !== "cutaway";
  }
  for (const mesh of roleGroups["perimeter-film"]) {
    mesh.visible = state.filmVisible;
  }
  for (const mesh of roleGroups["perimeter-net"]) {
    mesh.visible = insectLevel > 0.01;
  }
  for (const mesh of roleGroups.structure) {
    mesh.visible = state.structureVisible;
  }

  const insectLabel = labels.find((label) => label.element.textContent.includes("防虫网"));
  if (insectLabel) insectLabel.element.dataset.roleVisible = state.insectVisible ? "1" : "0";
  const roofLabel = labels.find((label) => label.element.textContent.includes("遮阳网"));
  if (roofLabel) roofLabel.element.dataset.roleVisible = state.roofVisible ? "1" : "0";
  const filmLabel = labels.find((label) => label.element.textContent.includes("外膜"));
  if (filmLabel) filmLabel.element.dataset.roleVisible = state.filmVisible && state.film > 1 ? "1" : "0";

  const filmStatus = document.querySelector("#film-status");
  const roofStatus = document.querySelector("#roof-status");
  const insectStatus = document.querySelector("#insect-status");
  if (filmStatus) filmStatus.textContent = `透明膜 · ${state.film}%`;
  if (roofStatus) roofStatus.textContent = `细密网 · ${state.shade}%`;
  if (insectStatus) insectStatus.textContent = `防虫网 · ${state.insect}%`;
  updateRollerPositions();
}

function updateVentVisuals() {
  const opening = THREE.MathUtils.clamp(state.vent / 100, 0, 1);
  for (const mesh of roleGroups["vent-cover"]) {
    mesh.scale.y = 1 - opening * 0.92;
  }
}

function roofSurfaceY(z) {
  return 1.72 + (8.75 - Math.abs(z)) * Math.tan(THREE.MathUtils.degToRad(16));
}

function makeRoller(length, radius, color, axis, { metalness = 0.68, roughness = 0.34 } = {}) {
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, length, 18),
    new THREE.MeshStandardMaterial({
      color,
      metalness,
      roughness,
    }),
  );
  if (axis === "x") mesh.rotation.z = Math.PI / 2;
  if (axis === "z") mesh.rotation.x = Math.PI / 2;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}

function buildRollers() {
  rollerSet = {
    roofSouth: makeRoller(39.6, 0.16, 0x111514, "x"),
    roofNorth: makeRoller(39.6, 0.16, 0x111514, "x"),
    filmSouth: makeRoller(39.6, 0.125, 0xaecbc5, "x", { metalness: 0.34, roughness: 0.26 }),
    filmNorth: makeRoller(39.6, 0.125, 0xaecbc5, "x", { metalness: 0.34, roughness: 0.26 }),
    sideSouth: makeRoller(39.6, 0.11, 0x7a817a, "x"),
    sideNorth: makeRoller(39.6, 0.11, 0x7a817a, "x"),
    endEast: makeRoller(17.1, 0.11, 0x7a817a, "z"),
    endWest: makeRoller(17.1, 0.11, 0x7a817a, "z"),
  };
  updateRollerPositions();
}

function updateRollerPositions() {
  if (!rollerSet) return;
  const filmProgress = state.filmVisible ? state.film / 100 : 0;
  const roofProgress = state.roofVisible ? state.shade / 100 : 0;
  const insectProgress = state.insectVisible ? state.insect / 100 : 0;
  const roofEdge = 0.78 + roofProgress * 7.78;
  const filmEdge = 0.74 + filmProgress * 7.94;
  const exploded = state.mode === "exploded";
  const roofY = roofSurfaceY(roofEdge) + 0.035 + (exploded ? 4.5 : 0);
  const filmY = roofSurfaceY(filmEdge) + 0.155 + (exploded ? 4.5 : 0);
  rollerSet.roofSouth.position.set(0, roofY, -roofEdge);
  rollerSet.roofNorth.position.set(0, roofY, roofEdge);
  rollerSet.filmSouth.position.set(0, filmY, -filmEdge);
  rollerSet.filmNorth.position.set(0, filmY, filmEdge);
  rollerSet.roofSouth.visible = state.roofVisible && state.mode !== "cutaway";
  rollerSet.roofNorth.visible = state.roofVisible && state.mode !== "cutaway";
  rollerSet.filmSouth.visible = state.filmVisible && state.mode !== "cutaway";
  rollerSet.filmNorth.visible = state.filmVisible && state.mode !== "cutaway";

  const sideRollY = 1.69 - insectProgress * 1.16 + (exploded ? 2.1 : 0);
  rollerSet.sideSouth.position.set(0, sideRollY, -8.77);
  rollerSet.sideNorth.position.set(0, sideRollY, 8.77);
  rollerSet.endEast.position.set(20.02, sideRollY, 0);
  rollerSet.endWest.position.set(-20.02, sideRollY, 0);
  for (const roller of [
    rollerSet.sideSouth,
    rollerSet.sideNorth,
    rollerSet.endEast,
    rollerSet.endWest,
  ]) {
    roller.visible = state.insectVisible;
  }
}

function applyMode(mode) {
  state.mode = mode;
  document.querySelectorAll(".mode-button").forEach((button) => {
    button.classList.toggle("active", button.dataset.mode === mode);
  });
  updateNetVisuals();
}

function updateExplodedPositions(delta) {
  const blend = 1 - Math.exp(-delta * 5.2);
  for (const mesh of allAnimatedMeshes) {
    const role = mesh.userData.viewer_role;
    const offset =
      state.mode === "exploded"
        ? role === "roof-net" || role === "roof-net-fixed" || role === "roof-film" || role === "vent-cover"
          ? 4.5
          : role === "perimeter-net" || role === "perimeter-film"
            ? 2.1
            : 0
        : 0;
    const target = mesh.userData.basePosition.clone();
    target.y += offset;
    mesh.position.lerp(target, blend);
  }
}

const cameraTween = {
  active: false,
  startedAt: 0,
  duration: 950,
  fromPosition: new THREE.Vector3(),
  toPosition: new THREE.Vector3(),
  fromTarget: new THREE.Vector3(),
  toTarget: new THREE.Vector3(),
};

function setCameraView(index, immediate = false) {
  const view = cameraViews[index];
  if (!view) return;
  state.cameraIndex = index;
  document.querySelectorAll(".camera-button").forEach((button) => {
    button.classList.toggle("active", Number(button.dataset.view) === index);
  });
  if (immediate) {
    camera.position.copy(view.position);
    controls.target.copy(view.target);
    controls.update();
    return;
  }
  cameraTween.fromPosition.copy(camera.position);
  cameraTween.fromTarget.copy(controls.target);
  cameraTween.toPosition.copy(view.position);
  cameraTween.toTarget.copy(view.target);
  cameraTween.startedAt = performance.now();
  cameraTween.active = true;
}

function updateCameraTween(now) {
  if (!cameraTween.active) return;
  const raw = Math.min(1, (now - cameraTween.startedAt) / cameraTween.duration);
  const t = 1 - Math.pow(1 - raw, 3);
  camera.position.lerpVectors(cameraTween.fromPosition, cameraTween.toPosition, t);
  controls.target.lerpVectors(cameraTween.fromTarget, cameraTween.toTarget, t);
  if (raw >= 1) cameraTween.active = false;
}

function updateSunVisual() {
  const solarAngle = ((state.hour - 6) / 12) * Math.PI;
  const elevation = Math.sin(solarAngle);
  const daylight = THREE.MathUtils.smoothstep(elevation, -0.08, 0.52);
  const nightAmount = 1 - daylight;
  const twilight = Math.exp(-Math.pow((elevation - 0.04) / 0.24, 2));

  const sunDirection = new THREE.Vector3(
    Math.cos(solarAngle) * 0.92,
    elevation,
    -0.34,
  ).normalize();
  sun.position.copy(sunDirection).multiplyScalar(62);
  sun.intensity = 0.04 + daylight * 4.15;
  sun.color
    .set(0xfff3d4)
    .lerp(new THREE.Color(0xffa75d), twilight * 0.72);

  moon.position.copy(sunDirection).multiplyScalar(-46);
  moon.position.y = Math.max(8, moon.position.y);
  moon.intensity = nightAmount * 0.62;
  hemisphere.color.set(0x8db7d0).lerp(new THREE.Color(0x4f6681), nightAmount * 0.7);
  hemisphere.groundColor.set(daylight > 0.45 ? 0x46503c : 0x1b2222);
  hemisphere.intensity = 0.58 + daylight * 1.72;
  rim.intensity = 0.18 + nightAmount * 0.62;
  stars.material.opacity = 0.025 + nightAmount * 0.72;
  renderer.toneMappingExposure = 0.84 + daylight * 0.34;

  const skyTopDay = new THREE.Color(0x76adcb);
  const skyTopNight = new THREE.Color(0x071326);
  const horizonDay = new THREE.Color(0xd5e2db);
  const horizonNight = new THREE.Color(0x14253a);
  const groundDay = new THREE.Color(0x6f7d68);
  const groundNight = new THREE.Color(0x0a1214);
  const sunset = new THREE.Color(0xe69a63);

  skyUniforms.uTopColor.value.copy(skyTopNight).lerp(skyTopDay, daylight);
  skyUniforms.uHorizonColor.value
    .copy(horizonNight)
    .lerp(horizonDay, daylight)
    .lerp(sunset, twilight * 0.52);
  skyUniforms.uGroundColor.value.copy(groundNight).lerp(groundDay, daylight);
  skyUniforms.uSunColor.value
    .set(0xfff0cf)
    .lerp(sunset, twilight * 0.8);
  skyUniforms.uSunDirection.value.copy(sunDirection);
  skyUniforms.uDaylight.value = daylight;

  const background = skyUniforms.uHorizonColor.value.clone().multiplyScalar(0.78);
  scene.background.copy(background);
  scene.fog.color.copy(background);
  const wash = document.querySelector(".ambient-wash");
  if (wash) wash.style.opacity = String(0.2 + nightAmount * 0.58);

  const hours = Math.floor(state.hour);
  const minutes = Math.round((state.hour - hours) * 60);
  document.querySelector("#sun-value").textContent =
    `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
  document.querySelector("#weather-symbol").textContent =
    daylight > 0.5 ? "DAY" : elevation > -0.16 ? "DUSK" : "NIGHT";
  document.documentElement.style.setProperty("--sun-daylight", daylight.toFixed(3));
  updateEnvironmentNumbers();
}

function outsideTemperature(hour) {
  return 21.5 + 7.8 * Math.sin(((hour - 8.5) / 24) * Math.PI * 2);
}

function insideTemperature(hour) {
  const outside = outsideTemperature(hour);
  const solarGain = 1.8 * Math.max(0, Math.sin(((hour - 6) / 12) * Math.PI));
  const filmEffect = state.filmVisible ? state.film / 100 : 0;
  const shadeEffect = 2.8 * (state.shade / 100);
  const ventEffect = 2.4 * (state.vent / 100);
  return outside + (1.2 + solarGain) * filmEffect - shadeEffect * 0.42 * filmEffect - ventEffect;
}

function updateEnvironmentNumbers() {
  const outside = outsideTemperature(state.hour);
  const inside = insideTemperature(state.hour);
  document.querySelector("#outside-temp").textContent = `${outside.toFixed(1)}°`;
  document.querySelector("#inside-temp").textContent = `${inside.toFixed(1)}°`;
}

function linePath(values) {
  const minTemp = 10;
  const maxTemp = 38;
  return values
    .map((value, index) => {
      const x = 18 + (index / (values.length - 1)) * 244;
      const y = 94 - ((value - minTemp) / (maxTemp - minTemp)) * 82;
      return `${index === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");
}

function updateChart() {
  const outside = [];
  const inside = [];
  for (let h = 0; h <= 24; h += 1) {
    outside.push(outsideTemperature(h));
    inside.push(insideTemperature(h));
  }
  const outsidePath = linePath(outside);
  const insidePath = linePath(inside);
  document.querySelector("#chart-outside").setAttribute("d", outsidePath);
  document.querySelector("#chart-inside").setAttribute("d", insidePath);
  document.querySelector("#chart-area").setAttribute("d", `${insidePath} L262 96 L18 96 Z`);
  const marker = document.querySelector("#chart-now");
  const x = 18 + (state.hour / 24) * 244;
  marker.setAttribute("x1", x.toFixed(1));
  marker.setAttribute("x2", x.toFixed(1));
}

function setRangeFill(input) {
  const min = Number(input.min || 0);
  const max = Number(input.max || 100);
  const value = Number(input.value);
  input.style.setProperty("--range-fill", `${((value - min) / (max - min)) * 100}%`);
}

document.querySelectorAll(".range").forEach(setRangeFill);

document.querySelector("#sun-hour").addEventListener("input", (event) => {
  state.hour = Number(event.target.value);
  state.tour = false;
  syncTourButton();
  setRangeFill(event.target);
  updateSunVisual();
  updateChart();
});

document.querySelector("#film-level").addEventListener("input", (event) => {
  state.film = Number(event.target.value);
  document.querySelector("#film-value").textContent = `${state.film}%`;
  setRangeFill(event.target);
  updateNetVisuals();
  updateEnvironmentNumbers();
  updateChart();
});

document.querySelector("#shade-level").addEventListener("input", (event) => {
  state.shade = Number(event.target.value);
  document.querySelector("#shade-value").textContent = `${state.shade}%`;
  setRangeFill(event.target);
  updateNetVisuals();
  updateEnvironmentNumbers();
  updateChart();
});

document.querySelector("#insect-level").addEventListener("input", (event) => {
  state.insect = Number(event.target.value);
  document.querySelector("#insect-value").textContent = `${state.insect}%`;
  setRangeFill(event.target);
  updateNetVisuals();
});

document.querySelector("#vent-level").addEventListener("input", (event) => {
  state.vent = Number(event.target.value);
  document.querySelector("#vent-value").textContent = `${state.vent}%`;
  setRangeFill(event.target);
  updateVentVisuals();
  updateEnvironmentNumbers();
  updateChart();
});

document.querySelectorAll(".mode-button").forEach((button) => {
  button.addEventListener("click", () => applyMode(button.dataset.mode));
});

document.querySelectorAll(".camera-button").forEach((button) => {
  button.addEventListener("click", () => setCameraView(Number(button.dataset.view)));
});

document.querySelectorAll(".layer-row").forEach((button) => {
  button.addEventListener("click", () => {
    const layer = button.dataset.layer;
    if (layer === "film") state.filmVisible = !state.filmVisible;
    if (layer === "roof") state.roofVisible = !state.roofVisible;
    if (layer === "insect") state.insectVisible = !state.insectVisible;
    if (layer === "structure") state.structureVisible = !state.structureVisible;
    const active =
      layer === "film"
        ? state.filmVisible
        : layer === "roof"
          ? state.roofVisible
          : layer === "insect"
            ? state.insectVisible
            : state.structureVisible;
    button.classList.toggle("active", active);
    button.querySelector("em").textContent = active ? "显示" : "隐藏";
    updateNetVisuals();
    if (layer === "film") {
      updateEnvironmentNumbers();
      updateChart();
    }
  });
});

document.querySelector("#btn-labels").addEventListener("click", () => {
  state.labels = !state.labels;
  const button = document.querySelector("#btn-labels");
  button.classList.toggle("active", state.labels);
  button.textContent = `标注 ${state.labels ? "ON" : "OFF"}`;
});

document.querySelector("#btn-reset").addEventListener("click", resetAll);

function resetAll() {
  state.hour = 14.5;
  state.film = 100;
  state.shade = 100;
  state.insect = 100;
  state.vent = 35;
  state.filmVisible = true;
  state.roofVisible = true;
  state.insectVisible = true;
  state.structureVisible = true;
  state.labels = true;
  state.tour = true;
  state.cameraIndex = 0;
  document.querySelector("#sun-hour").value = String(state.hour);
  document.querySelector("#film-level").value = String(state.film);
  document.querySelector("#shade-level").value = String(state.shade);
  document.querySelector("#insect-level").value = String(state.insect);
  document.querySelector("#vent-level").value = String(state.vent);
  document.querySelector("#film-value").textContent = `${state.film}%`;
  document.querySelector("#shade-value").textContent = `${state.shade}%`;
  document.querySelector("#insect-value").textContent = `${state.insect}%`;
  document.querySelector("#vent-value").textContent = `${state.vent}%`;
  document.querySelectorAll(".range").forEach(setRangeFill);
  document.querySelectorAll(".layer-row").forEach((button) => {
    button.classList.add("active");
    button.querySelector("em").textContent = "显示";
  });
  const labelButton = document.querySelector("#btn-labels");
  labelButton.classList.add("active");
  labelButton.textContent = "标注 ON";
  applyMode("solid");
  syncTourButton();
  setCameraView(0);
  updateVentVisuals();
  updateSunVisual();
  updateChart();
}

function syncTourButton() {
  const button = document.querySelector("#btn-tour");
  button.classList.toggle("active", state.tour);
  button.setAttribute("aria-pressed", String(state.tour));
}

document.querySelector("#btn-tour").addEventListener("click", () => {
  state.tour = !state.tour;
  syncTourButton();
});

const helpDialog = document.querySelector("#help-dialog");
document.querySelector("#btn-help").addEventListener("click", () => helpDialog.showModal());
document.querySelector("#btn-close-help").addEventListener("click", () => helpDialog.close());
helpDialog.addEventListener("click", (event) => {
  if (event.target === helpDialog) helpDialog.close();
});

document.querySelector("#btn-mobile-left").addEventListener("click", () => {
  document.querySelector("#left-panel").classList.toggle("open");
  document.querySelector("#right-panel").classList.remove("open");
});

document.querySelector("#btn-mobile-right").addEventListener("click", () => {
  document.querySelector("#right-panel").classList.toggle("open");
  document.querySelector("#left-panel").classList.remove("open");
});

controls.addEventListener("start", () => {
  state.tour = false;
  cameraTween.active = false;
  syncTourButton();
});

window.addEventListener("keydown", (event) => {
  if (event.target instanceof HTMLInputElement || event.target instanceof HTMLButtonElement) {
    return;
  }
  if (/^[1-6]$/.test(event.key)) setCameraView(Number(event.key) - 1);
  if (event.key.toLowerCase() === "s") applyMode("solid");
  if (event.key.toLowerCase() === "c") applyMode("cutaway");
  if (event.key.toLowerCase() === "e") applyMode("exploded");
  if (event.key.toLowerCase() === "l") document.querySelector("#btn-labels").click();
  if (event.code === "Space") {
    event.preventDefault();
    state.tour = !state.tour;
    syncTourButton();
  }
});

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
});

let tourTimer = 0;
let autoTourElapsed = 0;
const clock = new THREE.Clock();

function animate() {
  const delta = Math.min(clock.getDelta(), 0.05);
  const now = performance.now();
  const elapsed = clock.elapsedTime;

  if (state.tour) {
    state.hour = (state.hour + delta * 0.11) % 24;
    document.querySelector("#sun-hour").value = state.hour.toFixed(1);
    setRangeFill(document.querySelector("#sun-hour"));
    updateSunVisual();
    updateChart();
    autoTourElapsed += delta;
    if (autoTourElapsed > 8.5) {
      autoTourElapsed = 0;
      setCameraView((state.cameraIndex + 1) % cameraViews.length);
    }
  }

  updateCameraTween(now);
  updateExplodedPositions(delta);
  updateAirflow(elapsed);
  controls.update();
  renderer.render(scene, camera);
  syncCameraReadout();
  updateLabels();
  requestAnimationFrame(animate);
}

window.__greenhouseDemo = {
  camera,
  controls,
  renderer,
  scene,
  state,
};

syncTourButton();
updateSunVisual();
updateChart();
animate();
