import * as THREE from 'three';
import { BOARD_STYLES, RUNNER_SKINS, TRACK } from './types';
import type { ProceduralTextureSet } from './textures';

export interface RunnerRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftShoeMat: THREE.MeshStandardMaterial;
  rightShoeMat: THREE.MeshStandardMaterial;
  hoodieMat: THREE.MeshStandardMaterial;
  capMat: THREE.MeshStandardMaterial;
  hoverboardGroup: THREE.Group;
  boardDeckMat: THREE.MeshStandardMaterial;
  boardAccentMat: THREE.MeshStandardMaterial;
  boardThruster: THREE.Mesh;
  jetpackGroup: THREE.Group;
  jetpackFlames: THREE.Mesh[];
  magnetHalo: THREE.Group;
  sneakerWings: THREE.Mesh[];
  contactShadow: THREE.Mesh;
  setSkin: (skinId: string) => void;
  setBoardStyle: (boardId: string) => void;
}

export interface ChaserRig {
  root: THREE.Group;
  inspector: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  dog: THREE.Group;
  dogTail: THREE.Mesh;
  dogLegs: THREE.Mesh[];
}

export function createRunnerRig(textures: ProceduralTextureSet): RunnerRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const skin = RUNNER_SKINS[0];
  const board = BOARD_STYLES[0];

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c29b, roughness: 0.65, metalness: 0.0 });
  const hoodieMat = new THREE.MeshStandardMaterial({ color: skin.hoodieColor, roughness: 0.72, metalness: 0.02 });
  const jeansMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8, metalness: 0.02 });
  const capMat = new THREE.MeshStandardMaterial({ color: skin.capColor, roughness: 0.6, metalness: 0.05 });
  const leftShoeMat = new THREE.MeshStandardMaterial({ color: skin.shoeColor, roughness: 0.4, metalness: 0.12 });
  const rightShoeMat = leftShoeMat.clone();
  const packMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.55, metalness: 0.1 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3, metalness: 0.82 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45, metalness: 0.05 });

  // Torso group pivoted near hips (y = 0.92)
  const torso = new THREE.Group();
  torso.position.set(0, 0.92, 0);
  bodyPivot.add(torso);

  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.64, 0.34), hoodieMat);
  chest.position.set(0, 0.32, 0);
  chest.castShadow = true;
  chest.receiveShadow = true;
  torso.add(chest);

  // Hood collar
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.07, 8, 16), hoodieMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 0.63, -0.02);
  torso.add(collar);

  // Backpack & spray can accent
  const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.48, 0.2), packMat);
  backpack.position.set(0, 0.36, 0.25);
  backpack.castShadow = true;
  torso.add(backpack);

  const packStripe = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.08, 0.22), whiteMat);
  packStripe.position.set(0, 0.26, 0.25);
  torso.add(packStripe);

  // Spray can peeking out of side pocket
  const sprayCan = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.055, 0.22, 10),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.28, metalness: 0.65 }),
  );
  sprayCan.position.set(0.22, 0.46, 0.25);
  sprayCan.rotation.z = -0.2;
  torso.add(sprayCan);

  // Head + backwards baseball cap + headphones
  const head = new THREE.Group();
  head.position.set(0, 0.72, 0);
  torso.add(head);

  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.4), skinMat);
  skull.position.set(0, 0.21, 0);
  skull.castShadow = true;
  head.add(skull);

  // Hair fringe peeking forward
  const hair = new THREE.Mesh(new THREE.BoxGeometry(0.43, 0.1, 0.12), new THREE.MeshStandardMaterial({ color: 0x3b2314, roughness: 0.8 }));
  hair.position.set(0, 0.37, -0.17);
  head.add(hair);

  // Backwards cap dome + visor pointing toward camera (+Z)
  const capDome = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.16, 0.44), capMat);
  capDome.position.set(0, 0.41, 0.01);
  capDome.castShadow = true;
  head.add(capDome);

  const capBrim = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.045, 0.26), capMat);
  capBrim.position.set(0, 0.36, 0.28);
  capBrim.rotation.x = 0.08;
  head.add(capBrim);

  // Headphones accent
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.025, 6, 16, Math.PI), darkMetal);
  band.position.set(0, 0.28, 0.02);
  head.add(band);
  const earGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.06, 12);
  earGeo.rotateZ(Math.PI / 2);
  const earL = new THREE.Mesh(earGeo, darkMetal);
  earL.position.set(-0.23, 0.24, 0.02);
  const earR = earL.clone();
  earR.position.x = 0.23;
  head.add(earL, earR);

  // Arms
  const makeArm = (side: -1 | 1): THREE.Group => {
    const g = new THREE.Group();
    g.position.set(side * 0.36, 0.56, 0);
    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.42, 0.18), hoodieMat);
    sleeve.position.set(0, -0.18, 0);
    sleeve.castShadow = true;
    g.add(sleeve);
    const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.07, 0.19), whiteMat);
    cuff.position.set(0, -0.39, 0);
    g.add(cuff);
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.14, 0.15), skinMat);
    hand.position.set(0, -0.48, 0);
    g.add(hand);
    torso.add(g);
    return g;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  // Legs + chunky sneakers + optional Super Sneaker wings
  const sneakerWings: THREE.Mesh[] = [];
  const makeLeg = (side: -1 | 1, shoeMat: THREE.MeshStandardMaterial): THREE.Group => {
    const g = new THREE.Group();
    g.position.set(side * 0.15, 0.92, 0);
    const pant = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.66, 0.22), jeansMat);
    pant.position.set(0, -0.33, 0);
    pant.castShadow = true;
    g.add(pant);

    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.38), shoeMat);
    shoe.position.set(0, -0.78, -0.06);
    shoe.castShadow = true;
    g.add(shoe);

    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.06, 0.4), whiteMat);
    sole.position.set(0, -0.88, -0.06);
    g.add(sole);

    // Wing badge for Super Sneakers power-up
    const wing = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.22, 0.32),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 0.45, roughness: 0.25 }),
    );
    wing.position.set(side * 0.17, -0.74, 0.02);
    wing.rotation.z = side * -0.45;
    wing.visible = false;
    g.add(wing);
    sneakerWings.push(wing);

    bodyPivot.add(g);
    return g;
  };
  const leftLeg = makeLeg(-1, leftShoeMat);
  const rightLeg = makeLeg(1, rightShoeMat);

  // Hoverboard assembly (visible when active)
  const hoverboardGroup = new THREE.Group();
  hoverboardGroup.position.set(0, 0.12, 0);
  hoverboardGroup.visible = false;
  const boardDeckMat = new THREE.MeshStandardMaterial({ color: board.primaryColor, roughness: 0.28, metalness: 0.38 });
  const boardAccentMat = new THREE.MeshStandardMaterial({ color: board.accentColor, roughness: 0.22, metalness: 0.72 });

  const deck = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.1, 1.95), boardDeckMat);
  deck.castShadow = true;
  hoverboardGroup.add(deck);

  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.09, 0.36), boardAccentMat);
  nose.position.set(0, 0.06, -1.04);
  nose.rotation.x = 0.28;
  hoverboardGroup.add(nose);

  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.09, 0.32), boardAccentMat);
  tail.position.set(0, 0.05, 1.02);
  tail.rotation.x = -0.25;
  hoverboardGroup.add(tail);

  const boardRailL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 1.7), boardAccentMat);
  boardRailL.position.set(-0.37, 0.02, 0);
  const boardRailR = boardRailL.clone();
  boardRailR.position.x = 0.37;
  hoverboardGroup.add(boardRailL, boardRailR);

  const boardThruster = new THREE.Mesh(
    new THREE.ConeGeometry(0.24, 0.75, 10),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.78 }),
  );
  boardThruster.rotation.x = Math.PI / 2;
  boardThruster.position.set(0, -0.02, 1.48);
  hoverboardGroup.add(boardThruster);
  root.add(hoverboardGroup);

  // Jetpack assembly (visible during jetpack power-up)
  const jetpackGroup = new THREE.Group();
  jetpackGroup.position.set(0, 0.36, 0.34);
  jetpackGroup.visible = false;
  const jetCanMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.26, metalness: 0.75 });
  const jetFlames: THREE.Mesh[] = [];
  for (const side of [-1, 1] as const) {
    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.13, 0.62, 12), jetCanMat);
    can.position.set(side * 0.16, 0, 0);
    jetpackGroup.add(can);
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 0.14, 10), darkMetal);
    nozzle.position.set(side * 0.16, -0.34, 0);
    jetpackGroup.add(nozzle);
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.11, 0.78, 8),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.9 }),
    );
    flame.rotation.x = Math.PI;
    flame.position.set(side * 0.16, -0.78, 0);
    jetpackGroup.add(flame);
    jetFlames.push(flame);
  }
  torso.add(jetpackGroup);

  // Magnet halo indicator orbiting head/shoulders when magnet active
  const magnetHalo = new THREE.Group();
  magnetHalo.position.set(0, 1.25, 0);
  magnetHalo.visible = false;
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.72, 0.045, 8, 24),
    new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xe11d48, emissiveIntensity: 0.55, roughness: 0.2 }),
  );
  ring.rotation.x = Math.PI / 2;
  magnetHalo.add(ring);
  bodyPivot.add(magnetHalo);

  // Soft radial contact shadow grounded beneath runner
  const shadowGeo = new THREE.PlaneGeometry(1.7, 1.7);
  shadowGeo.rotateX(-Math.PI / 2);
  const contactShadow = new THREE.Mesh(
    shadowGeo,
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    }),
  );
  contactShadow.position.y = 0.03;
  root.add(contactShadow);

  return {
    root,
    bodyPivot,
    torso,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    leftShoeMat,
    rightShoeMat,
    hoodieMat,
    capMat,
    hoverboardGroup,
    boardDeckMat,
    boardAccentMat,
    boardThruster,
    jetpackGroup,
    jetpackFlames: jetFlames,
    magnetHalo,
    sneakerWings,
    contactShadow,
    setSkin: (skinId: string) => {
      const s = RUNNER_SKINS.find((item) => item.id === skinId) ?? RUNNER_SKINS[0];
      hoodieMat.color.setHex(s.hoodieColor);
      capMat.color.setHex(s.capColor);
      leftShoeMat.color.setHex(s.shoeColor);
      rightShoeMat.color.setHex(s.shoeColor);
    },
    setBoardStyle: (boardId: string) => {
      const b = BOARD_STYLES.find((item) => item.id === boardId) ?? BOARD_STYLES[0];
      boardDeckMat.color.setHex(b.primaryColor);
      boardAccentMat.color.setHex(b.accentColor);
    },
  };
}

export function createChaserRig(): ChaserRig {
  const root = new THREE.Group();
  const inspector = new THREE.Group();
  root.add(inspector);

  const coatMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.72 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xe6b89c, roughness: 0.65 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.25, metalness: 0.85 });

  // Burly inspector torso
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.78, 0.48), coatMat);
  body.position.set(0, 1.28, 0);
  body.castShadow = true;
  inspector.add(body);

  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.79, 0.1, 0.5), darkMat);
  belt.position.set(0, 0.96, 0);
  inspector.add(belt);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.11, 0.52), goldMat);
  buckle.position.set(0, 0.96, 0);
  inspector.add(buckle);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.44, 0.42), skinMat);
  head.position.set(0, 1.88, 0);
  head.castShadow = true;
  inspector.add(head);

  // Peaked guard cap
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.18, 0.48), coatMat);
  cap.position.set(0, 2.15, 0);
  inspector.add(cap);
  const brim = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.05, 0.2), darkMat);
  brim.position.set(0, 2.08, -0.26);
  inspector.add(brim);

  const makeGuardArm = (side: -1 | 1): THREE.Group => {
    const g = new THREE.Group();
    g.position.set(side * 0.48, 1.56, 0);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.54, 0.22), coatMat);
    arm.position.y = -0.24;
    arm.castShadow = true;
    g.add(arm);
    if (side === 1) {
      // Flashlight in right hand
      const torch = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.34, 8), darkMat);
      torch.rotation.x = Math.PI / 2;
      torch.position.set(0, -0.48, -0.18);
      g.add(torch);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.052, 8), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
      lens.position.set(0, -0.48, -0.36);
      lens.rotation.y = Math.PI;
      g.add(lens);
    }
    inspector.add(g);
    return g;
  };
  const leftArm = makeGuardArm(-1);
  const rightArm = makeGuardArm(1);

  const makeGuardLeg = (side: -1 | 1): THREE.Group => {
    const g = new THREE.Group();
    g.position.set(side * 0.2, 0.9, 0);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.82, 0.28), darkMat);
    leg.position.y = -0.41;
    leg.castShadow = true;
    g.add(leg);
    inspector.add(g);
    return g;
  };
  const leftLeg = makeGuardLeg(-1);
  const rightLeg = makeGuardLeg(1);

  // Guard dog running beside inspector
  const dog = new THREE.Group();
  dog.position.set(0.92, 0, -0.25);
  const furMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.88 });
  const snoutMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.82 });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.72), furMat);
  torso.position.set(0, 0.44, 0);
  torso.castShadow = true;
  dog.add(torso);
  const dogHead = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.32), furMat);
  dogHead.position.set(0, 0.62, -0.42);
  dog.add(dogHead);
  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.16, 0.18), snoutMat);
  snout.position.set(0, 0.56, -0.62);
  dog.add(snout);
  const earGeo = new THREE.BoxGeometry(0.08, 0.16, 0.12);
  const dEarL = new THREE.Mesh(earGeo, snoutMat);
  dEarL.position.set(-0.14, 0.76, -0.36);
  const dEarR = dEarL.clone();
  dEarR.position.x = 0.14;
  dog.add(dEarL, dEarR);

  const dogTail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.26, 0.08), snoutMat);
  dogTail.position.set(0, 0.62, 0.38);
  dogTail.rotation.x = 0.5;
  dog.add(dogTail);

  const dogLegs: THREE.Mesh[] = [];
  const legPos: [number, number][] = [
    [-0.14, -0.24],
    [0.14, -0.24],
    [-0.14, 0.24],
    [0.14, 0.24],
  ];
  for (const [lx, lz] of legPos) {
    const dl = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.32, 0.11), furMat);
    dl.position.set(lx, 0.16, lz);
    dog.add(dl);
    dogLegs.push(dl);
  }
  root.add(dog);

  return { root, inspector, leftArm, rightArm, leftLeg, rightLeg, dog, dogTail, dogLegs };
}

export function createTrainCar(
  textures: ProceduralTextureSet,
  paletteIdx: number,
  length = TRACK.TRAIN_LENGTH,
  withRamp = false,
): THREE.Group {
  const group = new THREE.Group();
  const w = TRACK.TRAIN_WIDTH;
  const h = TRACK.TRAIN_HEIGHT;

  const sideMat = new THREE.MeshStandardMaterial({
    map: textures.trainSides[paletteIdx % textures.trainSides.length],
    roughness: 0.36,
    metalness: 0.42,
  });
  const frontMat = new THREE.MeshStandardMaterial({
    map: textures.trainFronts[paletteIdx % textures.trainFronts.length],
    roughness: 0.34,
    metalness: 0.45,
  });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.52, metalness: 0.32 });
  const underMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72, metalness: 0.48 });

  // Main car body (bottom at y = 0.38 so wheels sit flush on rails)
  const bodyH = h - 0.52;
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(w, bodyH, length),
    [sideMat, sideMat, roofMat, underMat, frontMat, frontMat],
  );
  body.position.set(0, 0.38 + bodyH / 2, 0);
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Curved upper roof cap for authentic subway silhouette (and clean walkable surface!)
  const roofCrown = new THREE.Mesh(new THREE.BoxGeometry(w - 0.18, 0.16, length - 0.1), roofMat);
  roofCrown.position.set(0, h - 0.08, 0);
  roofCrown.receiveShadow = true;
  group.add(roofCrown);

  // Rooftop AC pods (low visual detail, flush below collision top)
  const acMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.62, metalness: 0.35 });
  for (const az of [-length * 0.28, length * 0.28]) {
    const ac = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.16, 2.2), acMat);
    ac.position.set(0, h - 0.01, az);
    group.add(ac);
  }

  // Bogie chassis & wheelsets grounded at y = 0
  const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.18, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.8 });
  for (const bz of [-length * 0.36, length * 0.36]) {
    const bogie = new THREE.Mesh(new THREE.BoxGeometry(w - 0.45, 0.26, 2.2), underMat);
    bogie.position.set(0, 0.28, bz);
    group.add(bogie);
    for (const wz of [-0.68, 0.68]) {
      for (const wx of [-0.95, 0.95]) {
        const wheel = new THREE.Mesh(wheelGeo, wheelMat);
        wheel.position.set(wx, 0.32, bz + wz);
        group.add(wheel);
      }
    }
  }

  // Dual glowing headlights on the front face facing the player (+Z)
  const lampGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.08, 12);
  lampGeo.rotateX(Math.PI / 2);
  const headLampMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const tailLampMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  for (const lx of [-0.72, 0.72]) {
    const hl = new THREE.Mesh(lampGeo, headLampMat);
    hl.position.set(lx, 1.05, length / 2 + 0.03);
    group.add(hl);

    const tl = new THREE.Mesh(lampGeo, tailLampMat);
    tl.position.set(lx, 1.05, -length / 2 - 0.03);
    group.add(tl);
  }

  // Front cowcatcher bumper
  const bumper = new THREE.Mesh(new THREE.BoxGeometry(w - 0.08, 0.32, 0.28), underMat);
  bumper.position.set(0, 0.34, length / 2 + 0.1);
  group.add(bumper);

  // Ground contact shadow beneath train
  const shadowGeo = new THREE.PlaneGeometry(w + 0.7, length + 0.9);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadow = new THREE.Mesh(
    shadowGeo,
    new THREE.MeshBasicMaterial({ map: textures.contactShadow, transparent: true, depthWrite: false, opacity: 0.45 }),
  );
  shadow.position.y = 0.025;
  group.add(shadow);

  // Optional walkable steel ramp attached to front (+Z) leading right up onto the roof!
  if (withRamp) {
    const rampLen = TRACK.RAMP_LENGTH;
    const slopeLen = Math.hypot(rampLen, h);
    const angle = Math.atan2(h, rampLen);
    const rampGroup = new THREE.Group();
    rampGroup.position.set(0, 0, length / 2);

    const deckMat = new THREE.MeshStandardMaterial({
      map: textures.rampTread,
      roughness: 0.58,
      metalness: 0.42,
    });
    const rampDeck = new THREE.Mesh(new THREE.BoxGeometry(w - 0.1, 0.16, slopeLen), deckMat);
    rampDeck.position.set(0, h / 2 - 0.04, rampLen / 2);
    rampDeck.rotation.x = angle;
    rampDeck.castShadow = true;
    rampDeck.receiveShadow = true;
    rampGroup.add(rampDeck);

    // Side structural wedge walls so ramp feels solid & unmistakable
    const wedgeShape = new THREE.Shape();
    wedgeShape.moveTo(0, 0);
    wedgeShape.lineTo(rampLen, 0);
    wedgeShape.lineTo(0, h);
    wedgeShape.closePath();
    const wedgeGeo = new THREE.ExtrudeGeometry(wedgeShape, { depth: 0.18, bevelEnabled: false });
    wedgeGeo.rotateY(-Math.PI / 2);
    const wedgeMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.65, metalness: 0.4 });
    const leftSide = new THREE.Mesh(wedgeGeo, wedgeMat);
    leftSide.position.set(-w / 2 + 0.18, 0, 0);
    const rightSide = new THREE.Mesh(wedgeGeo, wedgeMat);
    rightSide.position.set(w / 2, 0, 0);
    rampGroup.add(leftSide, rightSide);

    group.add(rampGroup);
  }

  return group;
}

export function createLowBarrier(textures: ProceduralTextureSet): THREE.Group {
  // Jumpable sawhorse barrier (height ~1.15m)
  const g = new THREE.Group();
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.45, metalness: 0.68 });
  const boardMat = new THREE.MeshStandardMaterial({ map: textures.hazardRed, roughness: 0.48, metalness: 0.1 });
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.88 });

  for (const sx of [-1.05, 1.05]) {
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.56), concreteMat);
    base.position.set(sx, 0.12, 0);
    base.castShadow = true;
    g.add(base);

    const post = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.1, 0.11), metalMat);
    post.position.set(sx, 0.6, 0);
    post.castShadow = true;
    g.add(post);
  }

  const crossbar = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.48, 0.14), boardMat);
  crossbar.position.set(0, 0.88, 0);
  crossbar.castShadow = true;
  crossbar.receiveShadow = true;
  g.add(crossbar);

  return g;
}

export function createHighBarrier(textures: ProceduralTextureSet): THREE.Group {
  // Overhead gantry barrier — players ROLL UNDER (clearance 1.38m)
  const g = new THREE.Group();
  const postMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.72 });
  const signMat = new THREE.MeshStandardMaterial({ map: textures.hazardYellow, roughness: 0.45, metalness: 0.15 });
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });

  for (const sx of [-1.22, 1.22]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.55, 0.18), postMat);
    post.position.set(sx, 1.775, 0);
    post.castShadow = true;
    g.add(post);

    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.22, 0.52), postMat);
    foot.position.set(sx, 0.11, 0);
    g.add(foot);
  }

  // Hanging warning billboard panel (bottom at y = 1.48, top at y = 3.25)
  const panel = new THREE.Mesh(new THREE.BoxGeometry(2.48, 1.78, 0.22), signMat);
  panel.position.set(0, 2.38, 0);
  panel.castShadow = true;
  g.add(panel);

  // Under-beam painted crisp orange-red to telegraph "DUCK / ROLL"
  const lip = new THREE.Mesh(
    new THREE.BoxGeometry(2.58, 0.16, 0.28),
    new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.35 }),
  );
  lip.position.set(0, 1.48, 0);
  g.add(lip);

  // Amber top beacons
  for (const bx of [-0.92, 0.92]) {
    const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 0.2, 10), beaconMat);
    beacon.position.set(bx, 3.56, 0);
    g.add(beacon);
  }

  return g;
}

export function createFullBarrier(textures: ProceduralTextureSet): THREE.Group {
  // Tall un-jumpable barrier — dodge left/right!
  const g = new THREE.Group();
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0xa8a29e, roughness: 0.88 });
  const boardMat = new THREE.MeshStandardMaterial({ map: textures.hazardRed, roughness: 0.45 });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.68 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.85, 0.56), concreteMat);
  base.position.set(0, 0.425, 0);
  base.castShadow = true;
  g.add(base);

  const upper = new THREE.Mesh(new THREE.BoxGeometry(2.55, 1.65, 0.28), boardMat);
  upper.position.set(0, 1.72, 0);
  upper.castShadow = true;
  g.add(upper);

  for (const sx of [-1.2, 1.2]) {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.75, 0.36), frameMat);
    strut.position.set(sx, 1.375, 0);
    strut.castShadow = true;
    g.add(strut);
  }

  return g;
}

export function createCoinMesh(textures: ProceduralTextureSet): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(0.42, 0.42, 0.12, 16);
  geo.rotateX(Math.PI / 2);
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.22, metalness: 0.88 });
  const faceMat = new THREE.MeshStandardMaterial({
    map: textures.coinFace,
    emissive: 0xd97706,
    emissiveIntensity: 0.22,
    roughness: 0.2,
    metalness: 0.8,
  });
  return new THREE.Mesh(geo, [rimMat, faceMat, faceMat]);
}

export function createPowerUpMesh(type: 'magnet' | 'jetpack' | 'sneakers' | 'multiplier' | 'hoverboard'): THREE.Group {
  const g = new THREE.Group();
  const glowColor =
    type === 'magnet'
      ? 0xf43f5e
      : type === 'jetpack'
        ? 0xf97316
        : type === 'sneakers'
          ? 0x22c55e
          : type === 'multiplier'
            ? 0x38bdf8
            : 0xfacc15;

  // Rotating pedestal ring so pickups pop clearly against the track
  const aura = new THREE.Mesh(
    new THREE.TorusGeometry(0.68, 0.055, 8, 24),
    new THREE.MeshBasicMaterial({ color: glowColor, transparent: true, opacity: 0.85 }),
  );
  g.add(aura);

  const icon = new THREE.Group();
  if (type === 'magnet') {
    const u = new THREE.Mesh(
      new THREE.TorusGeometry(0.32, 0.11, 10, 16, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.3, metalness: 0.55 }),
    );
    u.rotation.z = Math.PI;
    u.position.y = 0.08;
    icon.add(u);
    const tipMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.2, metalness: 0.88 });
    for (const sx of [-0.32, 0.32]) {
      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.22), tipMat);
      tip.position.set(sx, 0.18, 0);
      icon.add(tip);
    }
  } else if (type === 'jetpack') {
    const tankMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.28, metalness: 0.7 });
    const nozzleMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.8 });
    for (const sx of [-0.18, 0.18]) {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, 0.62, 12), tankMat);
      tank.position.set(sx, 0.04, 0);
      icon.add(tank);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.18, 12), nozzleMat);
      cap.position.set(sx, 0.42, 0);
      icon.add(cap);
    }
  } else if (type === 'sneakers') {
    const shoeMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.35, metalness: 0.2 });
    const soleMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 });
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.3, 0.62), shoeMat);
    upper.position.y = 0.02;
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.1, 0.68), soleMat);
    sole.position.y = -0.18;
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.28, 0.44), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
    wing.position.set(0.22, 0.12, 0.06);
    wing.rotation.z = -0.4;
    icon.add(upper, sole, wing);
  } else if (type === 'multiplier') {
    const plaque = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.42, 0),
      new THREE.MeshStandardMaterial({ color: 0x0ea5e9, emissive: 0x0284c7, emissiveIntensity: 0.4, roughness: 0.18, metalness: 0.72 }),
    );
    icon.add(plaque);
  } else {
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(0.44, 0.1, 0.96),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.28, metalness: 0.45 }),
    );
    deck.rotation.z = 0.35;
    deck.rotation.x = 0.3;
    icon.add(deck);
  }

  g.add(icon);
  return g;
}

export function createCatenaryArch(): THREE.Group {
  const g = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.48, metalness: 0.72 });
  const span = 12.2;
  const h = 8.4;

  for (const sx of [-span / 2, span / 2]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.46, h, 0.46), steelMat);
    pillar.position.set(sx, h / 2, 0);
    pillar.castShadow = true;
    g.add(pillar);

    // Light fixture arm overhanging track
    const lampArm = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.14, 0.14), steelMat);
    lampArm.position.set(sx - Math.sign(sx) * 0.75, h - 1.4, 0);
    g.add(lampArm);

    const bulb = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.12, 0.22),
      new THREE.MeshBasicMaterial({ color: 0xfef9c3 }),
    );
    bulb.position.set(sx - Math.sign(sx) * 1.25, h - 1.5, 0);
    g.add(bulb);
  }

  const beam = new THREE.Mesh(new THREE.BoxGeometry(span + 0.6, 0.42, 0.38), steelMat);
  beam.position.set(0, h, 0);
  g.add(beam);

  // Subtle hanging insulators above each lane
  for (const lx of TRACK.LANES) {
    const holder = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.9, 6), steelMat);
    holder.position.set(lx, h - 0.55, 0);
    g.add(holder);
  }

  return g;
}

export function createTracksideTree(): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.9 });
  const leafColors = [0x22c55e, 0x16a34a, 0x4ade80];
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.36, 2.8, 7), trunkMat);
  trunk.position.y = 1.4;
  g.add(trunk);

  const offsets: [number, number, number, number][] = [
    [0, 3.6, 0, 1.55],
    [-0.9, 3.1, 0.4, 1.1],
    [0.85, 3.25, -0.35, 1.15],
  ];
  offsets.forEach(([x, y, z, r], i) => {
    const crown = new THREE.Mesh(
      new THREE.DodecahedronGeometry(r, 0),
      new THREE.MeshStandardMaterial({ color: leafColors[i % leafColors.length], roughness: 0.85, flatShading: true }),
    );
    crown.position.set(x, y, z);
    g.add(crown);
  });
  return g;
}

export function createCloud(): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.86, fog: false });
  const puffs: [number, number, number, number][] = [
    [0, 0, 0, 3.2],
    [-2.8, -0.6, 0.4, 2.3],
    [2.9, -0.5, -0.3, 2.5],
    [0.8, 1.2, 0.2, 2.0],
  ];
  for (const [x, y, z, r] of puffs) {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), mat);
    m.scale.set(1.25, 0.72, 0.9);
    m.position.set(x, y, z);
    g.add(m);
  }
  return g;
}
