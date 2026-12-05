import * as THREE from 'three';

function hash2(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function noise2(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

export function fbm2(x: number, y: number, octaves = 4): number {
  let val = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    val += amp * noise2(x * freq, y * freq);
    freq *= 2.02;
    amp *= 0.5;
  }
  return val;
}

export function createMartianTerrainTextures(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 1024;
  const diffCanvas = document.createElement('canvas');
  diffCanvas.width = size;
  diffCanvas.height = size;
  const dCtx = diffCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  const dImg = dCtx.createImageData(size, size);
  const bImg = bCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Continuous non-tiled coordinates across the entire arena floor (eliminates center seam)
      const nx = (x / size) * 14 + 4.3;
      const ny = (y / size) * 14 + 2.7;
      const base = fbm2(nx, ny, 5);
      const ripple = Math.sin(ny * 3.8 + fbm2(nx * 0.8, ny * 0.8, 3) * 4.5) * 0.5 + 0.5;
      const ridge = Math.abs(fbm2(nx * 2.1 + 7.1, ny * 2.1 - 3.4, 3) - 0.5) * 2;
      const grain = hash2(x * 0.7, y * 0.7) * 0.09;
      const h = Math.max(0, Math.min(1, base * 0.56 + ripple * 0.22 + (1 - ridge) * 0.14 + grain));

      const idx = (y * size + x) * 4;
      // Rich dusty terracotta / Mars sand palette
      dImg.data[idx] = Math.round(118 + h * 98);
      dImg.data[idx + 1] = Math.round(46 + h * 50);
      dImg.data[idx + 2] = Math.round(19 + h * 24);
      dImg.data[idx + 3] = 255;

      const bv = Math.round(h * 255);
      bImg.data[idx] = bv;
      bImg.data[idx + 1] = bv;
      bImg.data[idx + 2] = bv;
      bImg.data[idx + 3] = 255;
    }
  }

  dCtx.putImageData(dImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);

  const map = new THREE.CanvasTexture(diffCanvas);
  map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping;
  map.colorSpace = THREE.SRGBColorSpace;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.ClampToEdgeWrapping;

  return { map, bumpMap };
}

export function createArenaWallTexture(): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Vertical gradient: moody deep charcoal-rust at top -> vibrant burnt orange mid -> warm deep rust floor edge
  const vGrad = ctx.createLinearGradient(0, 0, 0, h);
  vGrad.addColorStop(0, '#1a0a05');
  vGrad.addColorStop(0.18, '#5a1e09');
  vGrad.addColorStop(0.52, '#d84f18');
  vGrad.addColorStop(0.84, '#b83c10');
  vGrad.addColorStop(1, '#3d1306');
  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, w, h);

  // Subtle horizontal wrap lighting pulses so 360 cylinder feels luminously sculpted
  const glow1 = ctx.createRadialGradient(w * 0.5, h * 0.54, 15, w * 0.5, h * 0.54, w * 0.34);
  glow1.addColorStop(0, 'rgba(255, 138, 66, 0.55)');
  glow1.addColorStop(0.55, 'rgba(232, 93, 28, 0.22)');
  glow1.addColorStop(1, 'transparent');
  ctx.fillStyle = glow1;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createRockyMoundGeometry(radius = 3.1, height = 0.84): THREE.BufferGeometry {
  // Use a circular radial mesh so the mound edge tapers cleanly into the floor with zero jagged corners
  const radialSegs = 64;
  const ringSegs = 32;
  const geo = new THREE.CircleGeometry(radius, radialSegs);
  // Build custom polar rings for smooth multi-ring displacement
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let rIdx = 0; rIdx <= ringSegs; rIdx++) {
    const t = rIdx / ringSegs;
    const curR = t * radius;
    for (let aIdx = 0; aIdx <= radialSegs; aIdx++) {
      const a = (aIdx / radialSegs) * Math.PI * 2;
      const x = Math.cos(a) * curR;
      const z = Math.sin(a) * curR;

      const bell = Math.pow(Math.cos(t * Math.PI * 0.5), 1.6);
      const plateauMask = curR < 0.55 ? 0.08 : Math.min(1, (curR - 0.45) / 0.85);
      const edgeFade = Math.max(0, 1 - Math.pow(t, 3.2));
      const rocky = (fbm2(x * 1.45 + 3.2, z * 1.45 - 1.9, 4) - 0.44) * 0.34 * plateauMask;
      const fine = (fbm2(x * 4.2, z * 4.2, 2) - 0.5) * 0.07 * plateauMask;

      const y = (bell * height + rocky * bell + fine * bell) * edgeFade - (t > 0.96 ? (t - 0.96) * 1.5 : 0);
      positions.push(x, y, z);
      uvs.push(x / (radius * 2) + 0.5, z / (radius * 2) + 0.5);
    }
  }

  const stride = radialSegs + 1;
  for (let rIdx = 0; rIdx < ringSegs; rIdx++) {
    for (let aIdx = 0; aIdx < radialSegs; aIdx++) {
      const i0 = rIdx * stride + aIdx;
      const i1 = i0 + 1;
      const i2 = (rIdx + 1) * stride + aIdx;
      const i3 = i2 + 1;
      // Counter-clockwise winding viewed from +Y so vertex normals point UP toward studio lights
      indices.push(i0, i1, i2);
      indices.push(i1, i3, i2);
    }
  }

  geo.dispose();
  const mound = new THREE.BufferGeometry();
  mound.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  mound.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  mound.setIndex(indices);
  mound.computeVertexNormals();
  return mound;
}

export function createCurvedPanelGeometry(widthAngle: number, height: number, curveRadius: number): THREE.BufferGeometry {
  const segsX = 18;
  const segsY = 6;
  const geo = new THREE.PlaneGeometry(1, height, segsX, segsY);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i); // -0.5 .. 0.5
    const angle = u * widthAngle;
    const x = Math.sin(angle) * curveRadius;
    const z = curveRadius * (1 - Math.cos(angle)); // curves slightly inward toward center (+Z)
    pos.setX(i, x);
    pos.setZ(i, z);
  }

  geo.computeVertexNormals();
  return geo;
}
