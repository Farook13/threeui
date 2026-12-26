import * as THREE from "three";

const TAU = Math.PI * 2;

function hash(x, y, seed = 0) {
  let value = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 1442695041);
  value = Math.imul(value ^ (value >>> 13), 1274126177);
  return ((value ^ (value >>> 16)) >>> 0) / 4294967295;
}

function smooth(value) {
  return value * value * (3 - 2 * value);
}

function noise(x, y, seed = 0) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = smooth(x - ix);
  const fy = smooth(y - iy);
  const a = hash(ix, iy, seed);
  const b = hash(ix + 1, iy, seed);
  const c = hash(ix, iy + 1, seed);
  const d = hash(ix + 1, iy + 1, seed);
  const top = a + (b - a) * fx;
  const bottom = c + (d - c) * fx;
  return top + (bottom - top) * fy;
}

function fbm(x, y, seed = 0) {
  return noise(x, y, seed) * 0.58 + noise(x * 2.03, y * 2.03, seed + 17) * 0.28 + noise(x * 4.07, y * 4.07, seed + 41) * 0.14;
}

function textureFromPixels(width, height, painter, { srgb = true, repeat = [1, 1], name = "" } = {}) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  const image = context.createImageData(width, height);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      // Canvas rows start at the top; Three.js plane UVs start at the bottom.
      // Flip the painter's V coordinate so foliage grows upward from its base.
      const rgba = painter(x / width, 1 - y / height, x, y);
      const index = (y * width + x) * 4;
      image.data[index] = Math.max(0, Math.min(255, Math.round(rgba[0])));
      image.data[index + 1] = Math.max(0, Math.min(255, Math.round(rgba[1])));
      image.data[index + 2] = Math.max(0, Math.min(255, Math.round(rgba[2])));
      image.data[index + 3] = Math.max(0, Math.min(255, Math.round(rgba[3] ?? 255)));
    }
  }
  context.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.name = name;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(...repeat);
  texture.encoding = srgb ? THREE.sRGBEncoding : THREE.LinearEncoding;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

function alphaTexture(width, height, painter, options = {}) {
  return textureFromPixels(width, height, (u, v, x, y) => {
    const alpha = Math.max(0, Math.min(1, painter(u, v, x, y))) * 255;
    // Three.js alphaMap reads the green channel, not the canvas alpha channel.
    return [alpha, alpha, alpha, 255];
  }, { ...options, srgb: false, name: options.name || "procedural-alpha" });
}

function leafCluster(u, v) {
  if (v < 0.025 || v > 0.985) return 0;
  let coverage = Math.abs(u - 0.5) < 0.012 + (1 - v) * 0.008 ? 1 : 0;
  // A central rachis with separated leaflets reads as a fern, rather than a
  // solid rectangular card. V is the growth direction (base at zero).
  for (let i = 0; i < 11; i += 1) {
    const t = 0.10 + i * 0.075;
    const reach = 0.36 * Math.sin(Math.PI * (0.12 + t * 0.88)) ** 0.65 * (1 - t * 0.25);
    for (const side of [-1, 1]) {
      const vx = side * reach;
      const vy = 0.09;
      const dx = u - 0.5;
      const dy = v - t;
      const along = (dx * vx + dy * vy) / (vx * vx + vy * vy);
      if (along <= 0.04 || along >= 1) continue;
      const across = Math.abs(dx * vy - dy * vx) / Math.hypot(vx, vy);
      const width = (0.014 + 0.018 * Math.sin(Math.PI * along)) * (1 - along * 0.25);
      if (across < width) coverage = Math.max(coverage, 1);
    }
  }
  const tipX = (u - 0.5) / 0.055;
  const tipY = (v - 0.94) / 0.065;
  if (tipX * tipX + tipY * tipY < 1) coverage = 1;
  return coverage;
}

function canopyCoverage(u, v) {
  const blobs = [
    [0.50, 0.55, 0.29, 0.29], [0.28, 0.48, 0.20, 0.22],
    [0.72, 0.48, 0.20, 0.22], [0.38, 0.75, 0.22, 0.19],
    [0.64, 0.75, 0.22, 0.19], [0.50, 0.30, 0.23, 0.17],
    [0.18, 0.62, 0.13, 0.18], [0.82, 0.62, 0.13, 0.18],
  ];
  let coverage = 0;
  for (let i = 0; i < blobs.length; i += 1) {
    const [cx, cy, rx, ry] = blobs[i];
    const dx = (u - cx) / rx;
    const dy = (v - cy) / ry;
    if (dx * dx + dy * dy < 1) {
      coverage = Math.max(coverage, 0.84 + Math.sin(u * 31 + v * 17 + i) * 0.12);
    }
  }
  // Small transparent gaps keep the silhouette leafy and break up the edge.
  const hole = Math.sin(u * 43 + v * 19) * Math.sin(v * 37 - u * 11);
  if (coverage > 0 && hole > 0.72 && Math.hypot(u - 0.5, v - 0.52) < 0.34) return 0.12;
  return coverage;
}

function palmCoverage(u, v) {
  if (v < 0.025 || v > 0.985) return 0;
  const x = Math.abs(u - 0.5) * 2;
  const leaflets = 0.48 + 0.52 * Math.abs(Math.sin(v * Math.PI * 19));
  const width = Math.sin(Math.PI * v) ** 0.48 * leaflets;
  const stem = Math.abs(u - 0.5) < 0.025;
  return x < width || stem ? 1 : 0;
}

function grassCoverage(u, v) {
  if (v < 0.04) return 0;
  let coverage = 0;
  for (let i = 0; i < 7; i += 1) {
    const base = 0.08 + i * 0.14;
    const tip = base + Math.sin(i * 2.4) * 0.12;
    const center = base + (tip - base) * v;
    const width = 0.018 + (1 - v) * 0.026;
    if (Math.abs(u - center) < width) coverage = Math.max(coverage, 1 - v * 0.25);
  }
  return coverage;
}

function cloudCoverage(u, v) {
  const blobs = [
    [0.2, 0.58, 0.22, 0.18], [0.38, 0.43, 0.25, 0.25], [0.58, 0.5, 0.28, 0.22],
    [0.76, 0.6, 0.2, 0.16], [0.5, 0.67, 0.38, 0.15],
  ];
  let value = 0;
  for (const [cx, cy, rx, ry] of blobs) {
    value += Math.exp(-(((u - cx) ** 2) / (rx * rx) + ((v - cy) ** 2) / (ry * ry)) * 2.2);
  }
  return Math.min(1, value * 0.72) * (1 - Math.abs(u - 0.5) * 0.35);
}

export function createProceduralTextures() {
  const terrain = textureFromPixels(256, 256, (u, v, x, y) => {
    const n = fbm(u * 9, v * 9, 11);
    const grain = hash(x, y, 3);
    const value = 205 + n * 43 + grain * 7;
    const speckle = grain > 0.965 ? -24 : 0;
    return [value + speckle, value + 4 + speckle, value - 7 + speckle, 255];
  }, { repeat: [20, 20], name: "procedural-terrain" });

  const bark = textureFromPixels(128, 128, (u, v, x, y) => {
    const n = fbm(u * 5, v * 13, 22);
    const streak = Math.sin(u * 43 + n * 5) * 0.5 + 0.5;
    const grain = hash(x, y, 8) * 14;
    return [72 + n * 65 + streak * 18 + grain, 52 + n * 48 + streak * 13 + grain, 34 + n * 32 + streak * 9 + grain, 255];
  }, { repeat: [2, 3], name: "procedural-bark" });

  const rock = textureFromPixels(128, 128, (u, v, x, y) => {
    const n = fbm(u * 7, v * 7, 33);
    const crack = Math.abs(Math.sin((u + v) * 19 + n * 5));
    const grain = hash(x, y, 12) * 18;
    const dark = crack < 0.075 ? -32 : 0;
    const value = 91 + n * 82 + grain + dark;
    return [value, value + 5, value + 1, 255];
  }, { repeat: [2, 2], name: "procedural-rock" });

  const leaf = textureFromPixels(128, 128, (u, v, x, y) => {
    const n = fbm(u * 5, v * 5, 44);
    const vein = Math.exp(-Math.abs(u - 0.5) * 38);
    const grain = hash(x, y, 18) * 12;
    return [42 + n * 38 + vein * 16 + grain, 82 + n * 72 + vein * 24 + grain, 42 + n * 34 + grain, 255];
  }, { name: "procedural-leaf" });

  const leafAlpha = alphaTexture(128, 128, (u, v) => leafCluster(u, v), { name: "leaf-cluster-alpha" });

  const canopy = textureFromPixels(128, 128, (u, v, x, y) => {
    const n = fbm(u * 6, v * 6, 47);
    const vein = Math.exp(-Math.abs(u - 0.5) * 30);
    const grain = hash(x, y, 19) * 10;
    return [38 + n * 42 + vein * 14 + grain, 88 + n * 78 + vein * 22 + grain, 44 + n * 36 + grain, 255];
  }, { name: "procedural-canopy" });
  const canopyAlpha = alphaTexture(128, 128, canopyCoverage, { name: "canopy-cluster-alpha" });

  const palm = textureFromPixels(128, 128, (u, v, x, y) => {
    const n = fbm(u * 7, v * 9, 55);
    const vein = Math.exp(-Math.abs(u - 0.5) * 55);
    const grain = hash(x, y, 21) * 10;
    return [42 + n * 35 + vein * 18 + grain, 92 + n * 72 + vein * 24 + grain, 42 + n * 32 + grain, 255];
  }, { name: "procedural-palm" });

  const palmAlpha = alphaTexture(128, 128, palmCoverage, { name: "palm-frond-alpha" });

  const grass = textureFromPixels(128, 128, (u, v, x, y) => {
    const n = fbm(u * 8, v * 5, 66);
    const grain = hash(x, y, 25) * 12;
    return [44 + n * 36 + grain, 84 + n * 64 + v * 24 + grain, 38 + n * 28 + grain, 255];
  }, { name: "procedural-grass" });

  const grassAlpha = alphaTexture(128, 128, grassCoverage, { name: "grass-blades-alpha" });
  const cloudAlpha = alphaTexture(128, 128, cloudCoverage, { name: "cloud-alpha" });

  const waterfall = textureFromPixels(64, 128, (u, v, x, y) => {
    const streak = hash(x, Math.floor(y / 3), 77);
    const n = fbm(u * 8, v * 4, 78);
    const value = 150 + streak * 70 + n * 30;
    return [value - 20, value, value + 10, 255];
  }, { repeat: [1, 2], name: "procedural-waterfall" });

  const waterfallAlpha = alphaTexture(64, 128, (u, v, x, y) => {
    const streak = hash(x, Math.floor(y / 3), 79);
    const edge = Math.sin(Math.PI * u) ** 0.35;
    return edge * (0.35 + streak * 0.65);
  }, { repeat: [1, 2], name: "waterfall-alpha" });

  const waterNormal = textureFromPixels(128, 128, (u, v) => {
    const height = (x, y) => Math.sin(x * TAU * 3 + y * TAU * 2) * 0.45 + Math.sin(x * TAU * 7 - y * TAU * 4) * 0.2;
    const dx = height(u + 0.01, v) - height(u - 0.01, v);
    const dy = height(u, v + 0.01) - height(u, v - 0.01);
    const length = Math.hypot(-dx * 2, -dy * 2, 1);
    return [(-dx * 2 / length * 0.5 + 0.5) * 255, (-dy * 2 / length * 0.5 + 0.5) * 255, (1 / length * 0.5 + 0.5) * 255, 255];
  }, { srgb: false, repeat: [3, 3], name: "procedural-water-normal" });

  return { terrain, bark, rock, leaf, leafAlpha, canopy, canopyAlpha, palm, palmAlpha, grass, grassAlpha, cloudAlpha, waterfall, waterfallAlpha, waterNormal };
}
