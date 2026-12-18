import * as THREE from 'three';

export interface ProceduralTextureSet {
  trackBed: THREE.CanvasTexture;
  concreteWall: THREE.CanvasTexture;
  platformEdge: THREE.CanvasTexture;
  hazardRed: THREE.CanvasTexture;
  hazardYellow: THREE.CanvasTexture;
  rampTread: THREE.CanvasTexture;
  trainSides: THREE.CanvasTexture[];
  trainFronts: THREE.CanvasTexture[];
  buildingFacades: THREE.CanvasTexture[];
  contactShadow: THREE.CanvasTexture;
  skyGradient: THREE.CanvasTexture;
  coinFace: THREE.CanvasTexture;
  dispose: () => void;
}

function finalizeColorTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1,
  wrap = true,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  if (wrap) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  } else {
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
  }
  tex.needsUpdate = true;
  return tex;
}

function makeTrackBedCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  // Sun-baked gravel base
  ctx.fillStyle = '#8b7f72';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle dark drainage channels between lanes
  const laneCenters = [85, 256, 427];
  for (const lx of laneCenters) {
    const g = ctx.createLinearGradient(lx - 75, 0, lx + 75, 0);
    g.addColorStop(0, 'rgba(65, 55, 46, 0.25)');
    g.addColorStop(0.5, 'rgba(210, 195, 175, 0.08)');
    g.addColorStop(1, 'rgba(65, 55, 46, 0.25)');
    ctx.fillStyle = g;
    ctx.fillRect(lx - 75, 0, 150, 512);
  }

  // Crushed stone speckles (deterministic PRNG so crisp & consistent)
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 4200; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const s = 1.5 + rand() * 3.5;
    const v = 90 + Math.floor(rand() * 95);
    const warm = Math.floor(rand() * 18);
    ctx.fillStyle = `rgb(${v + warm}, ${v + warm * 0.4}, ${v - warm * 0.5})`;
    ctx.fillRect(x, y, s, s * 0.8);
  }

  // Wooden sleepers (ties) for all 3 lanes
  for (let y = 16; y < 512; y += 64) {
    for (const lx of laneCenters) {
      // Drop shadow under tie
      ctx.fillStyle = 'rgba(32, 24, 18, 0.42)';
      ctx.fillRect(lx - 58, y + 6, 116, 16);

      // Timber tie
      ctx.fillStyle = '#5c4030';
      ctx.fillRect(lx - 56, y, 112, 16);

      // Top highlight & wood grain
      ctx.fillStyle = '#75533e';
      ctx.fillRect(lx - 56, y, 112, 5);
      ctx.fillStyle = '#472f22';
      ctx.fillRect(lx - 54, y + 10, 108, 3);

      // Rail tie plates & bolts
      ctx.fillStyle = '#334155';
      ctx.fillRect(lx - 38, y + 1, 12, 14);
      ctx.fillRect(lx + 26, y + 1, 12, 14);
    }
  }

  // Steel tracks ambient groove lines (actual raised rails are 3D geometry too)
  for (const lx of laneCenters) {
    for (const offset of [-32, 32]) {
      ctx.fillStyle = 'rgba(20, 22, 28, 0.45)';
      ctx.fillRect(lx + offset - 6, 0, 12, 512);
    }
  }

  return c;
}

function makeConcreteWallCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  // Sunlit warm concrete/brick retaining wall
  ctx.fillStyle = '#d4cdc2';
  ctx.fillRect(0, 0, 512, 256);

  // Lower brick plinth
  ctx.fillStyle = '#b4745c';
  ctx.fillRect(0, 170, 512, 86);
  ctx.strokeStyle = 'rgba(235, 226, 212, 0.45)';
  ctx.lineWidth = 2;
  for (let row = 0; row < 5; row++) {
    const y = 170 + row * 17;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
    const shift = (row % 2) * 24;
    for (let x = -shift; x < 512; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 17);
      ctx.stroke();
    }
  }

  // Recessed concrete panel seams
  ctx.fillStyle = '#bfb6a8';
  ctx.fillRect(0, 0, 512, 18);
  ctx.fillStyle = '#9e9588';
  ctx.fillRect(0, 162, 512, 8);
  for (let x = 0; x < 512; x += 128) {
    ctx.fillStyle = '#aba294';
    ctx.fillRect(x, 0, 6, 256);
    ctx.fillStyle = '#e6dfd3';
    ctx.fillRect(x + 6, 0, 2, 162);
  }

  // Vibrant street-art graffiti mural splashes
  const drawSpraySplash = (x: number, y: number, r: number, color: string) => {
    const g = ctx.createRadialGradient(x, y, r * 0.1, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };
  drawSpraySplash(190, 96, 56, 'rgba(14, 165, 233, 0.72)');
  drawSpraySplash(238, 86, 48, 'rgba(249, 115, 22, 0.78)');
  drawSpraySplash(285, 102, 42, 'rgba(234, 179, 8, 0.72)');

  // Bold stylized geometric arrow mural
  ctx.save();
  ctx.translate(230, 95);
  ctx.rotate(-0.08);
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#0f172a';
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.moveTo(-64, -18);
  ctx.lineTo(18, -22);
  ctx.lineTo(16, -38);
  ctx.lineTo(68, 0);
  ctx.lineTo(14, 38);
  ctx.lineTo(16, 20);
  ctx.lineTo(-64, 24);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Small teal stencil stripes on another panel
  ctx.fillStyle = '#0d9488';
  ctx.fillRect(36, 62, 58, 12);
  ctx.fillStyle = '#f43f5e';
  ctx.fillRect(36, 80, 42, 12);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(36, 98, 70, 10);

  return c;
}

function makePlatformEdgeCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#d6d3d1';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle paving grid
  ctx.strokeStyle = '#b8b2aa';
  ctx.lineWidth = 2;
  for (let i = 0; i < 256; i += 64) {
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
  }

  // Yellow safety tactile edge strip
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(0, 0, 26, 256);
  ctx.fillStyle = '#d97706';
  for (let y = 8; y < 256; y += 16) {
    ctx.beginPath();
    ctx.arc(13, y, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  return c;
}

function makeHazardCanvas(c1: string, c2: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = c1;
  ctx.fillRect(0, 0, 256, 64);

  ctx.fillStyle = c2;
  for (let x = -64; x < 320; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 64);
    ctx.lineTo(x + 24, 64);
    ctx.lineTo(x + 56, 0);
    ctx.lineTo(x + 32, 0);
    ctx.closePath();
    ctx.fill();
  }

  // Subtle top/bottom wear edge
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(0, 56, 256, 8);
  return c;
}

function makeRampTreadCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, 256, 512);

  // Side yellow safety rails painted on tread
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 0, 20, 512);
  ctx.fillRect(236, 0, 20, 512);

  // Horizontal steel grip ribs
  for (let y = 0; y < 512; y += 24) {
    ctx.fillStyle = '#475569';
    ctx.fillRect(24, y, 208, 7);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(24, y + 7, 208, 4);
  }

  // Bright upward chevron arrows so the ramp is instantly readable at high speed
  for (let y = 90; y < 480; y += 130) {
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 18;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(64, y + 36);
    ctx.lineTo(128, y - 24);
    ctx.lineTo(192, y + 36);
    ctx.stroke();
  }

  return c;
}

interface TrainPalette {
  body: string;
  stripe: string;
  accent: string;
  roof: string;
  label: string;
}

const TRAIN_PALETTES: TrainPalette[] = [
  { body: '#1d4ed8', stripe: '#facc15', accent: '#38bdf8', roof: '#94a3b8', label: '01' },
  { body: '#dc2626', stripe: '#f8fafc', accent: '#fb923c', roof: '#cbd5e1', label: '04' },
  { body: '#059669', stripe: '#fef08a', accent: '#34d399', roof: '#94a3b8', label: '07' },
  { body: '#d97706', stripe: '#0f172a', accent: '#f8fafc', roof: '#a8a29e', label: '12' },
];

function makeTrainSideCanvas(p: TrainPalette, idx: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  // Painted aluminum upper shell
  ctx.fillStyle = p.body;
  ctx.fillRect(0, 0, 512, 256);

  // Lower corrugated steel skirt
  ctx.fillStyle = '#475569';
  ctx.fillRect(0, 178, 512, 78);
  for (let y = 186; y < 252; y += 10) {
    ctx.fillStyle = y % 20 === 0 ? '#64748b' : '#334155';
    ctx.fillRect(0, y, 512, 4);
  }

  // Bold mid stripe
  ctx.fillStyle = p.stripe;
  ctx.fillRect(0, 148, 512, 22);
  ctx.fillStyle = p.accent;
  ctx.fillRect(0, 170, 512, 8);

  // Roof bevel edge trim
  ctx.fillStyle = p.roof;
  ctx.fillRect(0, 0, 512, 22);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 22, 512, 4);

  // Sliding metro doors & tinted windows
  const doorPositions = [96, 360];
  for (const dx of doorPositions) {
    ctx.fillStyle = 'rgba(15,23,42,0.28)';
    ctx.fillRect(dx - 4, 38, 64, 198);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(dx, 42, 27, 190);
    ctx.fillRect(dx + 29, 42, 27, 190);
    // Door glass panes
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(dx + 5, 58, 17, 68);
    ctx.fillRect(dx + 34, 58, 17, 68);
    ctx.fillStyle = '#38bdf8';
    ctx.globalAlpha = 0.28;
    ctx.fillRect(dx + 7, 62, 6, 56);
    ctx.fillRect(dx + 36, 62, 6, 56);
    ctx.globalAlpha = 1;
  }

  // Passenger windows with sky reflection streak
  const winXs = [20, 184, 248, 304, 434];
  for (const wx of winXs) {
    const ww = wx === 304 ? 42 : 52;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(wx - 3, 52, ww + 6, 68);
    const wg = ctx.createLinearGradient(wx, 55, wx, 117);
    wg.addColorStop(0, '#334155');
    wg.addColorStop(0.5, '#0f172a');
    wg.addColorStop(1, '#1e293b');
    ctx.fillStyle = wg;
    ctx.fillRect(wx, 55, ww, 62);
    // Diagonal reflection glint
    ctx.fillStyle = 'rgba(186, 230, 253, 0.28)';
    ctx.beginPath();
    ctx.moveTo(wx + 6, 117);
    ctx.lineTo(wx + 24, 55);
    ctx.lineTo(wx + 34, 55);
    ctx.lineTo(wx + 16, 117);
    ctx.closePath();
    ctx.fill();
  }

  // Vibrant street-art diagonal tag on select liveries
  if (idx % 2 === 0) {
    ctx.save();
    ctx.translate(260, 185);
    ctx.rotate(-0.12);
    ctx.fillStyle = idx === 0 ? '#f43f5e' : '#facc15';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(-62, -20, 124, 38, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 24px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SUBWAY', 0, 0);
    ctx.restore();
  } else {
    ctx.fillStyle = p.stripe;
    ctx.font = '900 32px sans-serif';
    ctx.fillText(p.label, 210, 144);
  }

  return c;
}

function makeTrainFrontCanvas(p: TrainPalette): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = p.body;
  ctx.fillRect(0, 0, 256, 256);

  // Silver roof cap
  ctx.fillStyle = p.roof;
  ctx.fillRect(0, 0, 256, 28);

  // LED destination board
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(46, 36, 164, 28);
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 18px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`EXPRESS ${p.label}`, 128, 50);

  // Panoramic cab windshield
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(22, 74, 212, 78);
  const wg = ctx.createLinearGradient(0, 76, 0, 150);
  wg.addColorStop(0, '#38bdf8');
  wg.addColorStop(0.28, '#1e3a5f');
  wg.addColorStop(1, '#0b1220');
  ctx.fillStyle = wg;
  ctx.fillRect(28, 80, 200, 66);

  // Wiper blades
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(96, 146);
  ctx.lineTo(74, 96);
  ctx.moveTo(160, 146);
  ctx.lineTo(138, 96);
  ctx.stroke();

  // Safety hazard chevron bumper strip
  ctx.fillStyle = p.stripe;
  ctx.fillRect(0, 162, 256, 22);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 198, 256, 58);

  // Diagonal front stripes
  ctx.fillStyle = '#facc15';
  for (let x = -40; x < 280; x += 36) {
    ctx.beginPath();
    ctx.moveTo(x, 256);
    ctx.lineTo(x + 16, 256);
    ctx.lineTo(x + 42, 206);
    ctx.lineTo(x + 26, 206);
    ctx.closePath();
    ctx.fill();
  }

  return c;
}

function makeBuildingFacadeCanvas(base: string, trim: string, winTint: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 512);

  // Horizontal cornice trims
  ctx.fillStyle = trim;
  for (let y = 0; y < 512; y += 64) {
    ctx.fillRect(0, y, 256, 6);
  }

  // Sunlit window grid
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 4; col++) {
      const wx = 18 + col * 58;
      const wy = 14 + row * 64;
      ctx.fillStyle = trim;
      ctx.fillRect(wx - 3, wy - 3, 44, 44);
      ctx.fillStyle = (row * 7 + col * 13) % 5 === 0 ? '#bae6fd' : winTint;
      ctx.fillRect(wx, wy, 38, 38);
      // Window reflection diagonal
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(wx, wy, 12, 38);
      // Sill
      ctx.fillStyle = trim;
      ctx.fillRect(wx - 5, wy + 38, 48, 5);
    }
  }

  return c;
}

function makeContactShadowCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  g.addColorStop(0, 'rgba(15, 23, 42, 0.55)');
  g.addColorStop(0.55, 'rgba(15, 23, 42, 0.25)');
  g.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return c;
}

function makeSkyGradientCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0.0, '#1e78c8');
  g.addColorStop(0.32, '#53a6e4');
  g.addColorStop(0.58, '#a4d4f4');
  g.addColorStop(0.75, '#f6dfb9');
  g.addColorStop(0.88, '#ffd29d');
  g.addColorStop(1.0, '#e8cfa6');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 512);
  return c;
}

function makeCoinFaceCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(0, 0, 128, 128);

  // Inner embossed ring
  ctx.strokeStyle = '#d97706';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(64, 64, 48, 0, Math.PI * 2);
  ctx.stroke();

  // Bright gold center
  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.arc(64, 64, 40, 0, Math.PI * 2);
  ctx.fill();

  // Five-point star emblem
  ctx.fillStyle = '#d97706';
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 24 : 10;
    const angle = (Math.PI / 5) * i - Math.PI / 2;
    const px = 64 + Math.cos(angle) * r;
    const py = 64 + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  return c;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const trackBed = finalizeColorTexture(makeTrackBedCanvas(), maxAnisotropy, 1, 14, true);
  const concreteWall = finalizeColorTexture(makeConcreteWallCanvas(), maxAnisotropy, 6, 1, true);
  const platformEdge = finalizeColorTexture(makePlatformEdgeCanvas(), maxAnisotropy, 1, 10, true);
  const hazardRed = finalizeColorTexture(makeHazardCanvas('#ef4444', '#f8fafc'), maxAnisotropy, 2, 1, true);
  const hazardYellow = finalizeColorTexture(makeHazardCanvas('#facc15', '#1e293b'), maxAnisotropy, 2, 1, true);
  const rampTread = finalizeColorTexture(makeRampTreadCanvas(), maxAnisotropy, 1, 1, false);

  const trainSides = TRAIN_PALETTES.map((p, idx) =>
    finalizeColorTexture(makeTrainSideCanvas(p, idx), maxAnisotropy, 1, 1, false),
  );
  const trainFronts = TRAIN_PALETTES.map((p) =>
    finalizeColorTexture(makeTrainFrontCanvas(p), maxAnisotropy, 1, 1, false),
  );

  const buildingFacades = [
    finalizeColorTexture(makeBuildingFacadeCanvas('#e6d5be', '#cbb79c', '#476885'), maxAnisotropy, 1, 2, true),
    finalizeColorTexture(makeBuildingFacadeCanvas('#c7d2dc', '#9fb0bf', '#2d4b66'), maxAnisotropy, 1, 2, true),
    finalizeColorTexture(makeBuildingFacadeCanvas('#d99b78', '#b87a58', '#334c66'), maxAnisotropy, 1, 2, true),
    finalizeColorTexture(makeBuildingFacadeCanvas('#cfd8cf', '#a6b5a6', '#3c5f70'), maxAnisotropy, 1, 2, true),
  ];

  const contactShadow = finalizeColorTexture(makeContactShadowCanvas(), maxAnisotropy, 1, 1, false);
  const skyGradient = finalizeColorTexture(makeSkyGradientCanvas(), maxAnisotropy, 1, 1, false);
  const coinFace = finalizeColorTexture(makeCoinFaceCanvas(), maxAnisotropy, 1, 1, false);

  const all: THREE.Texture[] = [
    trackBed,
    concreteWall,
    platformEdge,
    hazardRed,
    hazardYellow,
    rampTread,
    ...trainSides,
    ...trainFronts,
    ...buildingFacades,
    contactShadow,
    skyGradient,
    coinFace,
  ];

  return {
    trackBed,
    concreteWall,
    platformEdge,
    hazardRed,
    hazardYellow,
    rampTread,
    trainSides,
    trainFronts,
    buildingFacades,
    contactShadow,
    skyGradient,
    coinFace,
    dispose: () => {
      all.forEach((t) => t.dispose());
    },
  };
}
