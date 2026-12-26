import * as THREE from "three";
import { mergeBufferGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const TAU = Math.PI * 2;
let randomSeed = 9217;
function random() {
  randomSeed = (randomSeed * 16807) % 2147483647;
  return (randomSeed - 1) / 2147483646;
}
function range(min, max) { return min + random() * (max - min); }
function gaussian(x, z, cx, cz, width) {
  return Math.exp(-(((x - cx) ** 2 + (z - cz) ** 2) / width));
}

export function terrainHeight(x, z) {
  const radius = Math.hypot(x, z);
  const edge = Math.max(0, 1 - (radius / 108) ** 2);
  let height = -3.2 + 8.5 * edge + 5.5 * edge * edge;
  height += 19 * gaussian(x, z, 18, -22, 650) * edge;
  height += 9 * gaussian(x, z, -38, -28, 400) * edge;
  height += 4.2 * Math.sin(x * 0.11) * Math.cos(z * 0.09) * edge;
  height += 1.1 * Math.sin(x * 0.31 + z * 0.17) * edge;
  height -= 8 * gaussian(x, z, -28, 5, 150);
  return height;
}

function material(color, options = {}) {
  const { roughness, metalness, ...lambertOptions } = options;
  return new THREE.MeshLambertMaterial({ color, ...lambertOptions });
}

function mesh(geometry, mat, position, scale) {
  const object = new THREE.Mesh(geometry, mat);
  if (position) object.position.set(...position);
  if (scale) object.scale.set(...scale);
  object.castShadow = false;
  object.receiveShadow = true;
  return object;
}

function materialBucketKey(mat) {
  return [
    mat.type,
    mat.color?.getHexString?.() || "",
    mat.emissive?.getHexString?.() || "",
    mat.emissiveIntensity ?? 1,
    mat.transparent ? 1 : 0,
    mat.opacity,
    mat.side,
    mat.map?.uuid || "",
    mat.depthWrite ? 1 : 0,
  ].join("|");
}

/* Static props are authored as small meshes for readability. Batch them by material
   after construction; animated parts opt out with userData.noMerge. */
function mergeStaticMeshes(group) {
  const buckets = new Map();
  for (const child of [...group.children]) {
    if (!child.isMesh || Array.isArray(child.material) || child.userData.noMerge || child.userData.flame) continue;
    child.updateMatrix();
    const key = materialBucketKey(child.material);
    if (!buckets.has(key)) buckets.set(key, { material: child.material, children: [], geometries: [], castShadow: false });
    const bucket = buckets.get(key);
    bucket.children.push(child);
    bucket.geometries.push(child.geometry.clone().applyMatrix4(child.matrix));
    bucket.castShadow ||= child.castShadow;
  }
  for (const bucket of buckets.values()) {
    if (bucket.children.length < 2) {
      bucket.geometries.forEach((geometry) => geometry.dispose());
      continue;
    }
    let normalized = bucket.geometries;
    try {
      if (!normalized.every((geometry) => geometry.index)) normalized = normalized.map((geometry) => geometry.index ? geometry.toNonIndexed() : geometry);
      const merged = mergeBufferGeometries(normalized, false);
      if (!merged) continue;
      const combined = new THREE.Mesh(merged, bucket.material);
      combined.castShadow = bucket.castShadow;
      combined.receiveShadow = true;
      bucket.children.forEach((child) => group.remove(child));
      group.add(combined);
    } catch {
      // A mixed geometry layout can stay as individual meshes without affecting gameplay.
    } finally {
      bucket.geometries.forEach((geometry) => geometry.dispose());
      if (normalized !== bucket.geometries) normalized.forEach((geometry) => geometry.dispose());
    }
  }
}

function makeNoiseTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const context = canvas.getContext("2d");
  const image = context.createImageData(128, 128);
  for (let i = 0; i < image.data.length; i += 4) {
    const value = 175 + Math.floor(random() * 45);
    image.data[i] = value;
    image.data[i + 1] = value + 8;
    image.data[i + 2] = value - 8;
    image.data[i + 3] = 255;
  }
  context.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.encoding = THREE.sRGBEncoding;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(12, 12);
  return texture;
}

function makeParticleTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const context = canvas.getContext("2d");
  const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, "rgba(255,255,255,0.9)");
  gradient.addColorStop(0.25, "rgba(255,255,255,0.5)");
  gradient.addColorStop(1, "rgba(255,255,255,0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

function createTerrain() {
  const geometry = new THREE.PlaneGeometry(240, 240, 128, 128);
  geometry.rotateX(-Math.PI / 2);
  const positions = geometry.attributes.position;
  const colors = [];
  const sand = new THREE.Color("#c8b77e");
  const grass = new THREE.Color("#4e7045");
  const deepGrass = new THREE.Color("#2f5138");
  const rock = new THREE.Color("#747a68");
  const color = new THREE.Color();
  for (let i = 0; i < positions.count; i += 1) {
    const x = positions.getX(i);
    const z = positions.getZ(i);
    const y = terrainHeight(x, z);
    positions.setY(i, y);
    const variation = Math.sin(x * 1.7 + z * 2.3) * 0.035 + random() * 0.055;
    if (y < 1.25) color.copy(sand);
    else if (y < 8) color.copy(grass);
    else if (y < 17) color.copy(deepGrass);
    else color.copy(rock);
    color.offsetHSL(variation * 0.15, variation, variation);
    colors.push(color.r, color.g, color.b);
  }
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const texture = makeNoiseTexture();
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: texture,
    roughness: 0.98,
    metalness: 0,
  });
  const terrain = new THREE.Mesh(geometry, mat);
  terrain.receiveShadow = true;
  terrain.name = "Island terrain";
  return terrain;
}

function createOcean() {
  const geometry = new THREE.PlaneGeometry(700, 700, 72, 72);
  geometry.rotateX(-Math.PI / 2);
  const uniforms = {
    uTime: { value: 0 },
    uDeep: { value: new THREE.Color("#0b5263") },
    uShallow: { value: new THREE.Color("#4b9b9a") },
    uSun: { value: new THREE.Color("#d8e6c4") },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.DoubleSide,
    vertexShader: `
      uniform float uTime;
      varying vec3 vWorld;
      varying float vWave;
      void main() {
        vec3 p = position;
        float wave = sin(p.x * 0.12 + uTime * 0.8) * 0.16 + cos(p.z * 0.16 + uTime * 0.55) * 0.12;
        wave += sin((p.x + p.z) * 0.055 + uTime) * 0.1;
        p.y += wave;
        vec4 world = modelMatrix * vec4(p, 1.0);
        vWorld = world.xyz;
        vWave = wave;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uDeep;
      uniform vec3 uShallow;
      uniform vec3 uSun;
      varying vec3 vWorld;
      varying float vWave;
      void main() {
        float distanceFromIsland = length(vWorld.xz);
        float bands = sin(vWorld.x * 0.38 + vWorld.z * 0.21 + uTime * 1.3) * 0.5 + 0.5;
        float ripples = sin(vWorld.z * 0.7 - uTime * 1.8 + sin(vWorld.x * 0.2)) * 0.5 + 0.5;
        float shore = 1.0 - smoothstep(76.0, 112.0, distanceFromIsland);
        vec3 color = mix(uDeep, uShallow, shore * 0.7 + bands * 0.12);
        color += uSun * (bands * ripples * 0.075 + max(vWave, 0.0) * 0.12);
        float foam = smoothstep(0.82, 1.0, sin(distanceFromIsland * 0.7 - uTime * 1.1) * 0.5 + 0.5) * (1.0 - smoothstep(91.0, 105.0, distanceFromIsland));
        color = mix(color, vec3(0.72, 0.86, 0.78), foam * 0.28);
        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <encodings_fragment>
      }
    `,
  });
  const ocean = new THREE.Mesh(geometry, mat);
  ocean.position.y = -0.72;
  ocean.receiveShadow = true;
  ocean.name = "Ocean";
  return ocean;
}

function createSky() {
  const uniforms = {
    uTop: { value: new THREE.Color("#4c8fa5") },
    uBottom: { value: new THREE.Color("#d7d6ae") },
    uSunDirection: { value: new THREE.Vector3(-0.5, 0.65, -0.4).normalize() },
  };
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(390, 32, 16),
    new THREE.ShaderMaterial({
      uniforms,
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: `varying vec3 vDirection; void main(){ vDirection = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform vec3 uTop; uniform vec3 uBottom; uniform vec3 uSunDirection;
        varying vec3 vDirection;
        void main(){
          float h = clamp(vDirection.y * 0.85 + 0.25, 0.0, 1.0);
          vec3 color = mix(uBottom, uTop, h);
          float sun = pow(max(dot(normalize(vDirection), normalize(uSunDirection)), 0.0), 180.0);
          float glow = pow(max(dot(normalize(vDirection), normalize(uSunDirection)), 0.0), 12.0);
          color += vec3(1.0, 0.78, 0.42) * (sun * 1.4 + glow * 0.18);
          gl_FragColor = vec4(color, 1.0);
          #include <tonemapping_fragment>
          #include <encodings_fragment>
        }
      `,
    }),
  );
  sky.name = "Dynamic sky";
  return sky;
}

function createClouds() {
  const group = new THREE.Group();
  const geometry = new THREE.SphereGeometry(1, 8, 6);
  const mat = new THREE.MeshLambertMaterial({ color: "#e5e7d8", transparent: true, opacity: 0.3, depthWrite: false });
  for (let i = 0; i < 8; i += 1) {
    const cloud = new THREE.Group();
    for (let j = 0; j < 4; j += 1) {
      const puff = new THREE.Mesh(geometry, mat);
      puff.position.set(j * 2.2 - 4, range(-0.5, 0.8), range(-1.5, 1.5));
      puff.scale.set(range(2.5, 5), range(0.7, 1.5), range(1.5, 3));
      cloud.add(puff);
    }
    cloud.position.set(range(-150, 150), range(48, 78), range(-150, 100));
    cloud.userData.speed = range(0.35, 0.9);
    mergeStaticMeshes(cloud);
    group.add(cloud);
  }
  return group;
}

function createStars() {
  const positions = [];
  for (let i = 0; i < 450; i += 1) {
    const theta = range(0, TAU);
    const phi = range(0.05, Math.PI * 0.48);
    const radius = 280;
    positions.push(Math.cos(theta) * Math.sin(phi) * radius, Math.cos(phi) * radius + 30, Math.sin(theta) * Math.sin(phi) * radius);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  const stars = new THREE.Points(geometry, new THREE.PointsMaterial({ color: "#e9eddb", size: 0.65, transparent: true, opacity: 0, depthWrite: false }));
  return stars;
}

function createCharacter() {
  const character = new THREE.Group();
  const skin = material("#b97855", { roughness: 0.9 });
  const shirt = material("#314f59", { roughness: 0.95 });
  const shorts = material("#293b3c", { roughness: 0.95 });
  const hair = material("#302a25", { roughness: 1 });
  const pack = material("#6e5137", { roughness: 0.9 });
  const body = mesh(new THREE.CylinderGeometry(0.34, 0.43, 0.85, 8), shirt, [0, 1.18, 0]);
  const head = mesh(new THREE.SphereGeometry(0.27, 12, 10), skin, [0, 1.89, 0]);
  const hairCap = mesh(new THREE.SphereGeometry(0.285, 12, 8, 0, TAU, 0, Math.PI * 0.52), hair, [0, 1.98, 0]);
  const backpack = mesh(new THREE.BoxGeometry(0.48, 0.62, 0.24), pack, [0, 1.22, 0.34]);
  const belt = mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.12, 8), material("#806044"), [0, 0.82, 0]);
  character.add(body, head, hairCap, backpack, belt);
  const leftArm = new THREE.Group();
  const rightArm = new THREE.Group();
  const leftLeg = new THREE.Group();
  const rightLeg = new THREE.Group();
  for (const [group, x, isArm] of [[leftArm, -0.47, true], [rightArm, 0.47, true], [leftLeg, -0.2, false], [rightLeg, 0.2, false]]) {
    group.position.set(x, isArm ? 1.48 : 0.82, 0);
    const limb = mesh(new THREE.CylinderGeometry(isArm ? 0.105 : 0.14, isArm ? 0.12 : 0.16, isArm ? 0.78 : 0.78, 7), isArm ? skin : shorts, [0, isArm ? -0.34 : -0.36, 0]);
    group.add(limb);
    if (isArm) {
      const hand = mesh(new THREE.SphereGeometry(0.13, 8, 6), skin, [0, -0.77, 0]);
      group.add(hand);
    } else {
      const foot = mesh(new THREE.BoxGeometry(0.25, 0.16, 0.42), material("#3c3329"), [0, -0.78, -0.09]);
      group.add(foot);
    }
    character.add(group);
  }
  const contactShadow = new THREE.Mesh(new THREE.CircleGeometry(0.72, 24), new THREE.MeshBasicMaterial({ color: "#13251f", transparent: true, opacity: 0.28, depthWrite: false }));
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.035;
  character.add(contactShadow);
  body.userData.noMerge = true;
  head.userData.noMerge = true;
  character.traverse((object) => { if (object.isMesh && object !== contactShadow) { object.castShadow = true; object.receiveShadow = true; } });
  character.userData.parts = { leftArm, rightArm, leftLeg, rightLeg, body, head };
  mergeStaticMeshes(character);
  [leftArm, rightArm, leftLeg, rightLeg].forEach(mergeStaticMeshes);
  return character;
}

function createSurvivor() {
  const survivor = createCharacter();
  survivor.scale.setScalar(0.92);
  survivor.position.set(-5, terrainHeight(-5, 56), 56);
  survivor.rotation.y = -0.8;
  survivor.userData.isSurvivor = true;
  const marker = new THREE.Mesh(new THREE.RingGeometry(0.65, 0.78, 24), new THREE.MeshBasicMaterial({ color: "#d9f99d", transparent: true, opacity: 0.45, side: THREE.DoubleSide }));
  marker.rotation.x = -Math.PI / 2;
  marker.position.y = 0.05;
  survivor.add(marker);
  return survivor;
}

function createDeer() {
  const group = new THREE.Group();
  const fur = material("#9a7650");
  const dark = material("#4b3b2c");
  group.add(mesh(new THREE.SphereGeometry(0.55, 8, 6), fur, [0, 0.9, 0], [1.25, 0.72, 0.65]));
  group.add(mesh(new THREE.SphereGeometry(0.28, 8, 6), fur, [0, 1.35, -0.62]));
  for (const x of [-0.32, 0.32]) for (const z of [-0.35, 0.35]) group.add(mesh(new THREE.CylinderGeometry(0.055, 0.07, 0.85, 5), dark, [x, 0.42, z]));
  for (const x of [-0.14, 0.14]) {
    const antler = mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.55, 5), dark, [x, 1.75, -0.62]);
    antler.rotation.z = x * 1.5;
    group.add(antler);
  }
  mergeStaticMeshes(group);
  return group;
}

function createRabbit() {
  const group = new THREE.Group();
  const fur = material("#b4a58b");
  group.add(mesh(new THREE.SphereGeometry(0.28, 8, 6), fur, [0, 0.32, 0], [1, 0.8, 1.25]));
  group.add(mesh(new THREE.SphereGeometry(0.18, 8, 6), fur, [0, 0.53, -0.25]));
  for (const x of [-0.1, 0.1]) {
    const ear = mesh(new THREE.CylinderGeometry(0.045, 0.065, 0.42, 5), fur, [x, 0.82, -0.25]);
    ear.rotation.z = x * 1.2;
    group.add(ear);
  }
  mergeStaticMeshes(group);
  return group;
}

function createBird() {
  const group = new THREE.Group();
  const body = mesh(new THREE.SphereGeometry(0.18, 7, 5), material("#d5d2b7"), [0, 0, 0], [0.7, 0.6, 1.5]);
  const leftWing = mesh(new THREE.BoxGeometry(0.75, 0.035, 0.22), material("#6b7c72"), [-0.38, 0, 0]);
  const rightWing = mesh(new THREE.BoxGeometry(0.75, 0.035, 0.22), material("#6b7c72"), [0.38, 0, 0]);
  leftWing.userData.noMerge = true;
  rightWing.userData.noMerge = true;
  group.add(body, leftWing, rightWing);
  group.userData.wings = [leftWing, rightWing];
  mergeStaticMeshes(group);
  return group;
}

function createFish() {
  const group = new THREE.Group();
  group.add(mesh(new THREE.SphereGeometry(0.22, 7, 5), material("#d7a44e", { metalness: 0.25 }), [0, 0, 0], [0.6, 0.65, 1.5]));
  const tail = mesh(new THREE.ConeGeometry(0.2, 0.35, 4), material("#c47e3e"), [0, 0, 0.38]);
  tail.rotation.x = Math.PI / 2;
  group.add(tail);
  mergeStaticMeshes(group);
  return group;
}

function createPalmFrondGeometry() {
  const geometry = new THREE.BufferGeometry();
  const vertices = new Float32Array([
    0, 0, 0, -0.35, 0.05, 1.5, 0, 0.02, 3.8,
    0, 0, 0, 0, 0.02, 3.8, 0.35, 0.05, 1.5,
    -0.35, 0.05, 1.5, -0.55, 0, 2.5, 0, 0.02, 3.8,
    0.35, 0.05, 1.5, 0, 0.02, 3.8, 0.55, 0, 2.5,
  ]);
  geometry.setAttribute("position", new THREE.BufferAttribute(vertices, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function addVegetation(group) {
  const trunkGeometry = new THREE.CylinderGeometry(0.22, 0.38, 5, 7);
  const trunkMaterial = material("#685039");
  const canopyGeometry = new THREE.IcosahedronGeometry(1, 1);
  const canopyMaterial = material("#416c43", { roughness: 1 });
  const palmTrunkGeometry = new THREE.CylinderGeometry(0.16, 0.3, 7, 7);
  const frondGeometry = createPalmFrondGeometry();
  const frondMaterial = material("#4e8350", { side: THREE.DoubleSide, roughness: 1 });
  const treeCount = 92;
  const palmCount = 24;
  const trunks = new THREE.InstancedMesh(trunkGeometry, trunkMaterial, treeCount);
  const canopies = new THREE.InstancedMesh(canopyGeometry, canopyMaterial, treeCount * 3);
  const palmTrunks = new THREE.InstancedMesh(palmTrunkGeometry, trunkMaterial, palmCount);
  const fronds = new THREE.InstancedMesh(frondGeometry, frondMaterial, palmCount * 7);
  const dummy = new THREE.Object3D();
  let treeIndex = 0;
  let canopyIndex = 0;
  let palmIndex = 0;
  let frondIndex = 0;
  const color = new THREE.Color();
  for (let i = 0; i < 180 && treeIndex < treeCount; i += 1) {
    const angle = range(0, TAU);
    const radius = range(18, 94);
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const y = terrainHeight(x, z);
    if (y < 2 || y > 23 || Math.hypot(x, z - 82) < 10 || Math.hypot(x + 12, z - 60) < 10) continue;
    const scale = range(0.75, 1.35);
    dummy.position.set(x, y + 2.5 * scale, z);
    dummy.scale.set(scale, scale, scale);
    dummy.rotation.set(0, range(0, TAU), range(-0.08, 0.08));
    dummy.updateMatrix();
    trunks.setMatrixAt(treeIndex, dummy.matrix);
    for (let j = 0; j < 3; j += 1) {
      dummy.position.set(x + range(-1.4, 1.4) * scale, y + (5.2 + j * 0.65) * scale, z + range(-1.2, 1.2) * scale);
      dummy.scale.set(range(2.1, 3.5) * scale, range(1.5, 2.6) * scale, range(2.1, 3.5) * scale);
      dummy.rotation.set(range(0, 1), range(0, TAU), range(0, 1));
      dummy.updateMatrix();
      canopies.setMatrixAt(canopyIndex, dummy.matrix);
      color.setHSL(range(0.25, 0.34), range(0.25, 0.45), range(0.25, 0.38));
      canopies.setColorAt(canopyIndex, color);
      canopyIndex += 1;
    }
    treeIndex += 1;
  }
  trunks.count = treeIndex;
  canopies.count = canopyIndex;
  for (let i = 0; i < 90 && palmIndex < palmCount; i += 1) {
    const angle = range(0, TAU);
    const radius = range(60, 96);
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const y = terrainHeight(x, z);
    if (y < 0.4 || y > 7 || Math.hypot(x, z - 82) < 8) continue;
    const scale = range(0.7, 1.2);
    dummy.position.set(x, y + 3.5 * scale, z);
    dummy.scale.set(scale, scale, scale);
    dummy.rotation.set(range(-0.1, 0.1), range(0, TAU), range(-0.12, 0.12));
    dummy.updateMatrix();
    palmTrunks.setMatrixAt(palmIndex, dummy.matrix);
    for (let j = 0; j < 7; j += 1) {
      dummy.position.set(x, y + 7 * scale, z);
      dummy.scale.set(scale, scale, scale);
      dummy.rotation.set(range(-0.15, 0.15), (j / 7) * TAU + range(-0.2, 0.2), range(-0.18, 0.18));
      dummy.updateMatrix();
      fronds.setMatrixAt(frondIndex++, dummy.matrix);
    }
    palmIndex += 1;
  }
  palmTrunks.count = palmIndex;
  fronds.count = frondIndex;
  for (const object of [trunks, canopies, palmTrunks, fronds]) {
    object.receiveShadow = true;
    object.castShadow = false;
    group.add(object);
  }

  const grassGeometry = new THREE.ConeGeometry(0.12, 1.1, 3);
  const grassMaterial = material("#62824b", { side: THREE.DoubleSide });
  const grass = new THREE.InstancedMesh(grassGeometry, grassMaterial, 650);
  let grassIndex = 0;
  for (let i = 0; i < 1100 && grassIndex < 650; i += 1) {
    const angle = range(0, TAU);
    const radius = range(10, 96);
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const y = terrainHeight(x, z);
    if (y < 1.5 || y > 18) continue;
    dummy.position.set(x, y + 0.45, z);
    dummy.scale.set(range(0.5, 1.5), range(0.5, 1.5), range(0.5, 1.5));
    dummy.rotation.set(0, range(0, TAU), range(-0.2, 0.2));
    dummy.updateMatrix();
    grass.setMatrixAt(grassIndex++, dummy.matrix);
  }
  grass.count = grassIndex;
  grass.receiveShadow = true;
  group.add(grass);

  const rockGeometry = new THREE.DodecahedronGeometry(1, 0);
  const rockMaterial = material("#737665", { roughness: 1 });
  const rocks = new THREE.InstancedMesh(rockGeometry, rockMaterial, 85);
  let rockIndex = 0;
  for (let i = 0; i < 180 && rockIndex < 85; i += 1) {
    const angle = range(0, TAU);
    const radius = range(20, 100);
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const y = terrainHeight(x, z);
    if (y < 0.2) continue;
    const scale = range(0.35, 1.8);
    dummy.position.set(x, y + scale * 0.45, z);
    dummy.scale.set(scale * range(0.8, 1.5), scale * range(0.5, 1.1), scale);
    dummy.rotation.set(range(0, 1), range(0, TAU), range(0, 1));
    dummy.updateMatrix();
    rocks.setMatrixAt(rockIndex++, dummy.matrix);
  }
  rocks.count = rockIndex;
  rocks.castShadow = true;
  rocks.receiveShadow = true;
  group.add(rocks);
  group.children.forEach((object) => { object.userData.maxCount = object.count; });
}
function createResourceNode(type, x, z) {
  const group = new THREE.Group();
  const y = terrainHeight(x, z);
  group.position.set(x, y, z);
  if (type === "wood") {
    const log = mesh(new THREE.CylinderGeometry(0.22, 0.3, 2.4, 7), material("#806043"), [0, 0.35, 0]);
    log.rotation.z = Math.PI / 2;
    log.rotation.y = range(-0.5, 0.5);
    group.add(log);
    const branch = mesh(new THREE.CylinderGeometry(0.08, 0.12, 1.3, 6), material("#67503a"), [0.5, 0.55, 0.2]);
    branch.rotation.z = -0.8;
    group.add(branch);
  } else if (type === "stone") {
    group.add(mesh(new THREE.DodecahedronGeometry(0.65, 0), material("#85877a"), [0, 0.48, 0], [1.2, 0.8, 1]));
    group.add(mesh(new THREE.DodecahedronGeometry(0.35, 0), material("#a09b87"), [0.65, 0.25, 0.25]));
  } else if (type === "leaves") {
    for (let i = 0; i < 5; i += 1) {
      const leaf = mesh(new THREE.ConeGeometry(0.22, 1.5, 4), material(i % 2 ? "#79a45c" : "#4f8250", { side: THREE.DoubleSide }), [0, 0.65, 0]);
      leaf.rotation.z = (i - 2) * 0.35;
      leaf.rotation.y = i * 1.25;
      group.add(leaf);
    }
  } else if (type === "scrap") {
    const box = mesh(new THREE.BoxGeometry(0.85, 0.45, 0.65), material("#6e7b78", { metalness: 0.55, roughness: 0.5 }), [0, 0.28, 0]);
    box.rotation.y = 0.4;
    group.add(box);
    group.add(mesh(new THREE.BoxGeometry(0.3, 0.08, 0.7), material("#b36b45", { metalness: 0.4 }), [0.1, 0.56, 0]));
  }
  group.userData.resourceType = type;
  mergeStaticMeshes(group);
  return group;
}

function createWreck() {
  const group = new THREE.Group();
  const y = terrainHeight(-12, 60);
  group.position.set(-12, y, 60);
  group.rotation.y = -0.45;
  group.rotation.z = 0.12;
  const white = material("#c5c6b5", { metalness: 0.25, roughness: 0.65 });
  const dark = material("#384b4d", { metalness: 0.35, roughness: 0.55 });
  const orange = material("#b76543", { metalness: 0.15 });
  const fuselage = mesh(new THREE.CylinderGeometry(1.65, 2.05, 14, 12), white, [0, 2.1, 0]);
  fuselage.rotation.z = Math.PI / 2;
  group.add(fuselage);
  const nose = mesh(new THREE.ConeGeometry(1.65, 4, 12), white, [-8.5, 2.1, 0]);
  nose.rotation.z = -Math.PI / 2;
  group.add(nose);
  const tail = mesh(new THREE.BoxGeometry(0.3, 4.5, 3.8), white, [7.2, 4.1, 0]);
  tail.rotation.z = -0.18;
  group.add(tail);
  const wing = mesh(new THREE.BoxGeometry(4.2, 0.22, 17), white, [0.5, 2.6, 0]);
  wing.rotation.x = 0.12;
  group.add(wing);
  const brokenWing = mesh(new THREE.BoxGeometry(3.5, 0.2, 8), white, [-1.5, 1.3, 7.5]);
  brokenWing.rotation.set(0.3, 0.4, -0.25);
  group.add(brokenWing);
  for (let i = -4; i <= 4; i += 1) {
    const windowMesh = mesh(new THREE.BoxGeometry(0.65, 0.48, 0.08), dark, [i * 1.15, 2.65, -1.72]);
    group.add(windowMesh);
  }
  group.add(mesh(new THREE.BoxGeometry(10, 0.18, 0.25), orange, [0, 2.1, -1.85]));
  const engine = mesh(new THREE.CylinderGeometry(0.75, 0.9, 2.8, 10), dark, [1, 1.5, 5.5]);
  engine.rotation.x = Math.PI / 2;
  group.add(engine);
  for (let i = 0; i < 12; i += 1) {
    const debris = mesh(new THREE.BoxGeometry(range(0.3, 1.4), range(0.15, 0.5), range(0.4, 1.6)), i % 3 ? white : dark, [range(-10, 10), range(0.2, 1), range(-8, 8)]);
    debris.rotation.set(range(0, 2), range(0, TAU), range(0, 2));
    group.add(debris);
  }
  fuselage.castShadow = true;
  wing.castShadow = true;
  tail.castShadow = true;
  mergeStaticMeshes(group);
  group.userData.kind = "wreck";
  return group;
}

function createResearchStation() {
  const group = new THREE.Group();
  const x = -43;
  const z = -29;
  const y = terrainHeight(x, z);
  group.position.set(x, y, z);
  const concrete = material("#858b80", { roughness: 0.95 });
  const metal = material("#4b6263", { metalness: 0.55, roughness: 0.5 });
  const glass = material("#416b70", { metalness: 0.25, roughness: 0.25, emissive: "#173b40", emissiveIntensity: 0.4 });
  group.add(mesh(new THREE.BoxGeometry(12, 0.5, 9), concrete, [0, 0.25, 0]));
  group.add(mesh(new THREE.BoxGeometry(9, 4.5, 6), concrete, [0, 2.75, 0]));
  group.add(mesh(new THREE.BoxGeometry(10, 0.35, 7), metal, [0, 5.15, 0]));
  group.add(mesh(new THREE.BoxGeometry(2.2, 2.8, 0.15), glass, [0, 2.4, -3.08]));
  group.add(mesh(new THREE.BoxGeometry(0.15, 2.8, 2.2), glass, [4.58, 2.4, 0]));
  const antenna = mesh(new THREE.CylinderGeometry(0.06, 0.09, 8, 6), metal, [3.5, 8.8, 1.5]);
  group.add(antenna);
  for (let i = 0; i < 3; i += 1) {
    const ring = mesh(new THREE.TorusGeometry(1.1 + i * 0.35, 0.045, 5, 20), metal, [3.5, 11.5 + i * 0.25, 1.5]);
    ring.rotation.x = Math.PI / 2;
    group.add(ring);
  }
  const terminal = mesh(new THREE.BoxGeometry(1.2, 1.4, 0.65), metal, [-2.8, 1.2, -3.5]);
  terminal.userData.noMerge = true;
  terminal.rotation.x = -0.18;
  group.add(terminal);
  const screen = mesh(new THREE.PlaneGeometry(0.85, 0.55), new THREE.MeshBasicMaterial({ color: "#9bd6a1" }), [-2.8, 1.45, -3.86]);
  screen.rotation.x = -0.18;
  group.add(screen);
  mergeStaticMeshes(group);
  group.userData.kind = "research";
  group.userData.terminal = terminal;
  return group;
}

function createCave() {
  const group = new THREE.Group();
  const x = 42;
  const z = -30;
  const y = terrainHeight(x, z);
  group.position.set(x, y, z);
  const rock = material("#626b62", { roughness: 1 });
  for (let i = 0; i < 9; i += 1) {
    const angle = (i / 9) * Math.PI;
    const boulder = mesh(new THREE.DodecahedronGeometry(range(1.4, 2.5), 0), rock, [Math.cos(angle) * 4.2, 1.5 + Math.sin(angle) * 3.5, 0], [1, 1.2, 1]);
    boulder.rotation.set(range(0, 1), range(0, TAU), range(0, 1));
    group.add(boulder);
  }
  const entrance = mesh(new THREE.CircleGeometry(2.7, 20), new THREE.MeshBasicMaterial({ color: "#17231f", side: THREE.DoubleSide }), [0, 2.1, -0.3]);
  group.add(entrance);
  for (let i = 0; i < 3; i += 1) {
    const mark = mesh(new THREE.BoxGeometry(0.12, 1.1, 0.08), new THREE.MeshBasicMaterial({ color: "#8bc4a0" }), [-1.2 + i * 1.2, 2.2, -0.38]);
    mark.rotation.z = i % 2 ? 0.5 : -0.5;
    group.add(mark);
  }
  mergeStaticMeshes(group);
  group.userData.kind = "cave";
  return group;
}

function createMonument() {
  const group = new THREE.Group();
  const x = 0;
  const z = -49;
  const y = terrainHeight(x, z);
  group.position.set(x, y, z);
  const stone = material("#66766b", { roughness: 0.9 });
  const glow = new THREE.MeshBasicMaterial({ color: "#8bd7b0" });
  group.add(mesh(new THREE.CylinderGeometry(5, 6, 0.7, 8), stone, [0, 0.35, 0]));
  group.add(mesh(new THREE.CylinderGeometry(2.2, 3.2, 7, 6), stone, [0, 3.8, 0]));
  const ring = mesh(new THREE.TorusGeometry(3.7, 0.16, 6, 32), glow, [0, 4.2, 0]);
  ring.rotation.x = Math.PI / 2;
  group.add(ring);
  for (let i = 0; i < 5; i += 1) {
    const angle = (i / 5) * TAU;
    const crystal = mesh(new THREE.OctahedronGeometry(0.45, 0), glow, [Math.cos(angle) * 4.2, 1.1, Math.sin(angle) * 4.2], [0.7, 2.2, 0.7]);
    crystal.rotation.y = angle;
    group.add(crystal);
  }
  mergeStaticMeshes(group);
  group.userData.kind = "monument";
  return group;
}

function createWaterFeatures() {
  const group = new THREE.Group();
  const waterMat = new THREE.MeshPhysicalMaterial({ color: "#3d9b9b", transparent: true, opacity: 0.72, roughness: 0.18, metalness: 0.05, transmission: 0.05 });
  const lakeY = terrainHeight(-28, 5) + 0.45;
  const lake = new THREE.Mesh(new THREE.CircleGeometry(8.5, 40), waterMat);
  lake.rotation.x = -Math.PI / 2;
  lake.position.set(-28, lakeY, 5);
  group.add(lake);
  const fallX = 24;
  const fallZ = -12;
  const fallY = terrainHeight(fallX, fallZ);
  for (let i = 0; i < 5; i += 1) {
    const rock = mesh(new THREE.DodecahedronGeometry(range(2, 4), 0), material("#66766a"), [fallX + range(-4, 4), fallY + range(1, 6), fallZ + range(-3, 3)]);
    group.add(rock);
  }
  const fall = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 9, 1, 8), new THREE.MeshBasicMaterial({ color: "#a1dad0", transparent: true, opacity: 0.62, side: THREE.DoubleSide }));
  fall.position.set(fallX, fallY + 4.5, fallZ - 2.5);
  fall.rotation.y = 0.2;
  group.add(fall);
  group.userData.waterfall = fall;
  return group;
}

function createSmoke() {
  const count = 48;
  const positions = new Float32Array(count * 3);
  const seeds = [];
  for (let i = 0; i < count; i += 1) {
    seeds.push({ life: random(), x: range(-2, 2), z: range(-2, 2), speed: range(0.4, 1.2) });
    positions[i * 3] = seeds[i].x;
    positions[i * 3 + 1] = seeds[i].life * 10;
    positions[i * 3 + 2] = seeds[i].z;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const points = new THREE.Points(geometry, new THREE.PointsMaterial({ color: "#53534b", size: 2.2, map: makeParticleTexture(), transparent: true, opacity: 0.38, depthWrite: false, sizeAttenuation: true }));
  points.position.set(-12, terrainHeight(-12, 60) + 3, 60);
  return { points, seeds, positions };
}

function createRain() {
  const count = 600;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    positions[i * 3] = range(-35, 35);
    positions[i * 3 + 1] = range(0, 35);
    positions[i * 3 + 2] = range(-35, 35);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const points = new THREE.Points(geometry, new THREE.PointsMaterial({ color: "#b4d1cf", size: 0.09, transparent: true, opacity: 0.65, depthWrite: false }));
  points.visible = false;
  return points;
}

export function createBuildingMesh(type, ghost = false) {
  const group = new THREE.Group();
  const opacity = ghost ? 0.42 : 1;
  const makeMat = (color, options = {}) => material(color, { transparent: ghost, opacity, ...options });
  if (type === "campfire") {
    for (let i = 0; i < 5; i += 1) {
      const log = mesh(new THREE.CylinderGeometry(0.13, 0.16, 1.5, 6), makeMat("#76503a"), [0, 0.2, 0]);
      log.rotation.z = Math.PI / 2;
      log.rotation.y = (i / 5) * TAU;
      group.add(log);
    }
    const flame = mesh(new THREE.ConeGeometry(0.45, 1.35, 7), new THREE.MeshBasicMaterial({ color: "#ffb43c", transparent: true, opacity: ghost ? 0.35 : 0.9 }), [0, 0.95, 0]);
    flame.userData.flame = true;
    group.add(flame);
    const light = new THREE.PointLight("#ff9c42", ghost ? 0 : 1.4, 12, 2);
    light.position.set(0, 1.5, 0);
    group.add(light);
  } else if (type === "shelter" || type === "improvedShelter") {
    const strong = type === "improvedShelter";
    const fabric = makeMat(strong ? "#71866a" : "#a89b68", { side: THREE.DoubleSide });
    const roof = mesh(new THREE.ConeGeometry(strong ? 2.8 : 2.4, strong ? 3.3 : 2.7, 4), fabric, [0, 1.4, 0]);
    roof.rotation.y = Math.PI / 4;
    group.add(roof);
    for (const x of [-1.5, 1.5]) for (const z of [-1.5, 1.5]) group.add(mesh(new THREE.CylinderGeometry(0.07, 0.09, 2.8, 5), makeMat("#685039"), [x, 1.4, z]));
    const door = mesh(new THREE.PlaneGeometry(0.9, 1.5), new THREE.MeshBasicMaterial({ color: "#26372e", transparent: true, opacity: ghost ? 0.3 : 0.85, side: THREE.DoubleSide }), [0, 0.75, -1.72]);
    group.add(door);
  } else if (type === "storage") {
    group.add(mesh(new THREE.BoxGeometry(1.8, 1.1, 1.2), makeMat("#806044"), [0, 0.58, 0]));
    group.add(mesh(new THREE.BoxGeometry(1.9, 0.12, 1.3), makeMat("#a07a4e"), [0, 1.18, 0]));
    group.add(mesh(new THREE.BoxGeometry(0.18, 0.3, 0.08), makeMat("#c1a36c", { metalness: 0.4 }), [0, 0.65, -0.64]));
  } else if (type === "collector") {
    group.add(mesh(new THREE.CylinderGeometry(0.65, 0.75, 1.25, 10), makeMat("#65817a"), [0, 0.65, 0]));
    const leaves = mesh(new THREE.ConeGeometry(1.3, 0.8, 8, 1, true), makeMat("#6b9c5c", { side: THREE.DoubleSide }), [0, 1.55, 0]);
    group.add(leaves);
    group.add(mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.5, 6), makeMat("#6b5138"), [0.8, 0.75, 0]));
  } else if (type === "fence") {
    for (const x of [-1.5, 0, 1.5]) group.add(mesh(new THREE.CylinderGeometry(0.1, 0.14, 1.8, 6), makeMat("#795b3e"), [x, 0.9, 0]));
    for (const y of [0.65, 1.25]) {
      const rail = mesh(new THREE.BoxGeometry(3.4, 0.12, 0.12), makeMat("#937047"), [0, y, 0]);
      group.add(rail);
    }
  }
  mergeStaticMeshes(group);
  group.userData.buildingType = type;
  return group;
}

export function createIslandWorld(scene) {
  randomSeed = 9217;
  const root = new THREE.Group();
  root.name = "Lost Island world";
  scene.add(root);
  const terrain = createTerrain();
  const ocean = createOcean();
  const sky = createSky();
  const clouds = createClouds();
  const stars = createStars();
  root.add(terrain, ocean, sky, clouds, stars);

  const hemisphere = new THREE.HemisphereLight("#c4e1db", "#394b36", 1.45);
  const sun = new THREE.DirectionalLight("#fff0c7", 2.2);
  sun.position.set(-60, 90, -45);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -65;
  sun.shadow.camera.right = 65;
  sun.shadow.camera.top = 65;
  sun.shadow.camera.bottom = -65;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 240;
  sun.shadow.bias = -0.0004;
  scene.add(hemisphere, sun);
  const sunDisc = mesh(new THREE.SphereGeometry(5, 16, 12), new THREE.MeshBasicMaterial({ color: "#fff0bd" }), [-120, 110, -160]);
  sunDisc.castShadow = false;
  root.add(sunDisc);

  const vegetation = new THREE.Group();
  root.add(vegetation);
  addVegetation(vegetation);

  const character = createCharacter();
  const survivor = createSurvivor();
  root.add(character, survivor);
  const wildlife = [];
  const animalSpecs = [
    ["deer", 18, 32], ["deer", -18, 18], ["deer", 35, 8],
    ["rabbit", 5, 67], ["rabbit", -20, 72], ["rabbit", 24, 48],
    ["bird", 0, 20], ["bird", -30, -10], ["bird", 35, 25],
    ["fish", -75, 65], ["fish", 75, 40],
  ];
  for (const [type, x, z] of animalSpecs) {
    const group = type === "deer" ? createDeer() : type === "rabbit" ? createRabbit() : type === "bird" ? createBird() : createFish();
    const y = type === "bird" ? terrainHeight(x, z) + 12 : type === "fish" ? -0.25 : terrainHeight(x, z);
    group.position.set(x, y, z);
    root.add(group);
    wildlife.push({ type, group, home: new THREE.Vector3(x, y, z), phase: range(0, TAU), speed: range(0.35, 0.8), fleeing: 0 });
  }

  const resources = [];
  const resourceSpecs = [
    ["wood", -4, 74], ["wood", 8, 70], ["wood", -20, 69], ["wood", 17, 57], ["wood", -28, 45], ["wood", 30, 28],
    ["stone", 5, 78], ["stone", -8, 70], ["stone", 21, 69], ["stone", -23, 57], ["stone", 34, 42], ["stone", -35, 20],
    ["leaves", -5, 65], ["leaves", 11, 62], ["leaves", -17, 51], ["leaves", 23, 52], ["leaves", -30, 28], ["leaves", 4, 35],
    ["scrap", -7, 55], ["scrap", -17, 54], ["scrap", -4, 52],
  ];
  for (const [type, x, z] of resourceSpecs) {
    const object = createResourceNode(type, x, z);
    root.add(object);
    resources.push({ type, x, z, object, active: true, respawn: 0 });
  }

  const wreck = createWreck();
  const research = createResearchStation();
  const cave = createCave();
  const monument = createMonument();
  const waterFeatures = createWaterFeatures();
  root.add(wreck, research, cave, monument, waterFeatures);
  const smoke = createSmoke();
  root.add(smoke.points);
  const rain = createRain();
  root.add(rain);

  const foamPoints = [];
  for (let i = 0; i <= 160; i += 1) {
    const angle = (i / 160) * TAU;
    const radius = 94 + Math.sin(angle * 7) * 2 + Math.cos(angle * 3) * 1.5;
    foamPoints.push(new THREE.Vector3(Math.cos(angle) * radius, 0.05, Math.sin(angle) * radius));
  }
  const foam = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(foamPoints), new THREE.LineBasicMaterial({ color: "#d2e4cc", transparent: true, opacity: 0.38 }));
  root.add(foam);

  return {
    root, terrain, ocean, sky, clouds, stars, hemisphere, sun, sunDisc, character, survivor, wildlife, resources,
    wreck, research, cave, monument, waterFeatures, smoke, rain, foam, vegetation,
    particleTexture: makeParticleTexture(),
  };
}

export function updateEnvironment(world, dt, elapsed, state, playerPosition) {
  world.ocean.material.uniforms.uTime.value = elapsed;
  world.clouds.children.forEach((cloud) => {
    cloud.position.x += cloud.userData.speed * dt;
    if (cloud.position.x > 180) cloud.position.x = -180;
  });
  const night = state.time < 6 || state.time > 19;
  world.stars.material.opacity = night ? 0.75 : Math.max(0, 0.75 - Math.abs(state.time - 12) / 8);
  world.rain.visible = state.weather === "Rain" || state.weather === "Storm";
  if (world.rain.visible && playerPosition) {
    world.rain.position.set(playerPosition.x, 0, playerPosition.z);
    const positions = world.rain.geometry.attributes.position;
    for (let i = 0; i < positions.count; i += 1) {
      let y = positions.getY(i) - dt * (state.weather === "Storm" ? 24 : 16);
      if (y < 0) y = 35;
      positions.setY(i, y);
      positions.setX(i, positions.getX(i) + dt * 2);
    }
    positions.needsUpdate = true;
  }
  const smokePositions = world.smoke.positions;
  world.smoke.seeds.forEach((seed, index) => {
    seed.life += dt * 0.075 * seed.speed;
    if (seed.life > 1) seed.life = 0;
    smokePositions[index * 3] = seed.x + Math.sin(elapsed * 0.7 + index) * seed.life * 2;
    smokePositions[index * 3 + 1] = seed.life * 12;
    smokePositions[index * 3 + 2] = seed.z + Math.cos(elapsed * 0.5 + index) * seed.life * 2;
  });
  world.smoke.points.geometry.attributes.position.needsUpdate = true;
  world.waterFeatures.userData.waterfall.material.opacity = 0.48 + Math.sin(elapsed * 4) * 0.1;
  world.foam.material.opacity = 0.28 + Math.sin(elapsed * 1.4) * 0.1;
  world.root.traverse((object) => {
    if (object.userData.flame) {
      const scale = 0.85 + Math.sin(elapsed * 9 + object.id) * 0.15;
      object.scale.set(scale, 0.9 + Math.sin(elapsed * 7) * 0.18, scale);
    }
  });
}

export function updateWildlife(world, dt, elapsed, playerPosition) {
  for (const animal of world.wildlife) {
    const group = animal.group;
    const distance = playerPosition ? group.position.distanceTo(playerPosition) : 999;
    if (distance < 7 && animal.type !== "bird" && animal.type !== "fish") animal.fleeing = 2.5;
    animal.fleeing = Math.max(0, animal.fleeing - dt);
    animal.phase += dt * animal.speed;
    if (animal.type === "bird") {
      group.position.x = animal.home.x + Math.sin(animal.phase * 0.35) * 18;
      group.position.z = animal.home.z + Math.cos(animal.phase * 0.28) * 14;
      group.position.y = animal.home.y + Math.sin(animal.phase) * 2;
      group.rotation.y = -animal.phase * 0.35;
      group.userData.wings.forEach((wing, index) => { wing.rotation.z = Math.sin(elapsed * 9 + index * Math.PI) * 0.45; });
    } else if (animal.type === "fish") {
      group.position.x = animal.home.x + Math.sin(animal.phase * 0.4) * 8;
      group.position.z = animal.home.z + Math.cos(animal.phase * 0.3) * 8;
      group.rotation.y = animal.phase * 0.4;
    } else {
      const direction = animal.fleeing > 0 && playerPosition ? Math.atan2(group.position.x - playerPosition.x, group.position.z - playerPosition.z) : animal.phase * 0.17;
      const speed = animal.fleeing > 0 ? 3.2 : 0.35;
      group.position.x += Math.sin(direction) * speed * dt;
      group.position.z += Math.cos(direction) * speed * dt;
      const homeDistance = Math.hypot(group.position.x - animal.home.x, group.position.z - animal.home.z);
      if (homeDistance > 18 && animal.fleeing <= 0) {
        group.position.x = animal.home.x + Math.sin(animal.phase * 0.17) * 4;
        group.position.z = animal.home.z + Math.cos(animal.phase * 0.17) * 4;
      }
      group.position.y = terrainHeight(group.position.x, group.position.z);
      group.rotation.y = direction;
      group.position.y += Math.abs(Math.sin(elapsed * 5 + animal.phase)) * 0.035;
    }
  }
}

export function animateCharacter(world, dt, elapsed, animation) {
  const parts = world.character.userData.parts;
  const speed = animation.speed || 0;
  const stride = Math.sin(elapsed * (speed > 5 ? 12 : 7)) * Math.min(0.75, speed * 0.12);
  const idle = Math.sin(elapsed * 2) * 0.025;
  parts.leftArm.rotation.x = animation.airborne ? -0.5 : stride;
  parts.rightArm.rotation.x = animation.airborne ? -0.5 : -stride;
  parts.leftLeg.rotation.x = animation.airborne ? 0.35 : -stride;
  parts.rightLeg.rotation.x = animation.airborne ? -0.35 : stride;
  parts.body.position.y = 1.18 + (speed > 0.1 ? Math.abs(Math.sin(elapsed * 7)) * 0.045 : idle);
  parts.head.rotation.z = animation.crouching ? 0.18 : idle * 0.5;
  world.character.scale.y = animation.crouching ? 0.78 : 1;
  if (animation.swimming) {
    world.character.rotation.x = -0.7;
    parts.leftArm.rotation.x = Math.sin(elapsed * 5) * 0.8;
    parts.rightArm.rotation.x = -Math.sin(elapsed * 5) * 0.8;
  } else {
    world.character.rotation.x = 0;
  }
}
