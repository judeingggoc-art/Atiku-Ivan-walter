import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { SoundEngine } from './audio';
import {
  createCatenaryArch,
  createChaserRig,
  createCloud,
  createCoinMesh,
  createFullBarrier,
  createHighBarrier,
  createLowBarrier,
  createPowerUpMesh,
  createRunnerRig,
  createTracksideTree,
  createTrainCar,
  type ChaserRig,
  type RunnerRig,
} from './models';
import { createProceduralTextures, type ProceduralTextureSet } from './textures';
import {
  BOARD_STYLES,
  loadSaveData,
  persistSaveData,
  RUNNER_SKINS,
  TRACK,
  type ActivePowerUp,
  type GamePhase,
  type HudSnapshot,
  type PowerUpType,
  type SaveData,
} from './types';

interface ObstacleEntity {
  id: number;
  kind: 'train' | 'rampTrain' | 'lowBarrier' | 'highBarrier' | 'fullBarrier';
  lane: number;
  x: number;
  z: number; // Center Z
  length: number;
  rampLength: number;
  height: number;
  extraSpeed: number; // Oncoming train speed > 0
  hornPlayed: boolean;
  mesh: THREE.Group;
  cleared: boolean;
}

interface CoinEntity {
  x: number;
  y: number;
  z: number;
  mesh: THREE.Mesh;
  magnetized: boolean;
  phaseOffset: number;
}

interface PowerUpEntity {
  type: PowerUpType;
  lane: number;
  x: number;
  y: number;
  z: number;
  mesh: THREE.Group;
}

interface Particle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  gravity: number;
  color: THREE.Color;
  mesh: THREE.Mesh;
}

interface SceneryProp {
  z: number;
  mesh: THREE.Object3D;
  speedScale: number;
}

const _scratchPos = new THREE.Vector3();
const _scratchColor = new THREE.Color();

export class RailRunnerEngine {
  private container: HTMLElement;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: ProceduralTextureSet;
  private sound: SoundEngine;
  private isSoftwareGl: boolean;

  private runner: RunnerRig;
  private chaser: ChaserRig;
  private dirLight: THREE.DirectionalLight;

  // Scrolling ground & walls
  private trackBedMat!: THREE.MeshStandardMaterial;
  private platformMat!: THREE.MeshStandardMaterial;
  private wallMat!: THREE.MeshStandardMaterial;
  private sideArches: THREE.Group[] = [];
  private buildings: SceneryProp[] = [];
  private clouds: SceneryProp[] = [];

  // Dynamic entities
  private obstacles: ObstacleEntity[] = [];
  private coins: CoinEntity[] = [];
  private powerUps: PowerUpEntity[] = [];
  private particles: Particle[] = [];
  private obstacleIdCounter = 1;

  // Game state
  private save: SaveData;
  private phase: GamePhase = 'title';
  private score = 0;
  private runCoins = 0;
  private distance = 0;
  private speed = TRACK.BASE_SPEED;
  private isNewRecord = false;
  private deathReason: 'train' | 'barrier' | 'caught' | null = null;

  // Player kinematics (3-lane movement + jump + roll + fast-drop)
  private currentLane = 1; // 0 = left, 1 = center, 2 = right
  private prevLane = 1;
  private playerX = 0;
  private playerY = 0;
  private playerVy = 0;
  private groundY = 0;
  private isGrounded = true;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private rollTimer = 0;
  private rollDuration = 0.62;
  private laneTilt = 0;
  private runCycle = 0;
  private lastLaneSwitchTime = 0;

  // Stumble / Chaser state
  private chaserTimer = 5.5; // Starts visible briefly on run start
  private chaserZ = 4.2;
  private stumbleCooldown = 0;
  private invulnTimer = 0;

  // Active power-ups
  private boardActive = false;
  private boardRemaining = 0;
  private magnetTimer = 0;
  private jetpackTimer = 0;
  private sneakersTimer = 0;
  private multiplierTimer = 0;
  private jetpackCoinCooldown = 0;

  // Spawning & juice
  private spawnZCursor = -72;
  private hitstopTimer = 0;
  private shakeTimer = 0;
  private shakeIntensity = 0;
  private camX = 0;
  private camY = 5.6;
  private camZ = 10.6;
  private camLookY = 2.0;
  private titleTime = 0;
  private lastFrameTime = 0;
  private hudEmitAccum = 0;
  private frameId = 0;
  private disposed = false;
  private webglLost = false;
  private lastTapTime = 0;

  // Touch state
  private touchStartX = 0;
  private touchStartY = 0;
  private touchHandled = false;

  // Shared geometries for pooled particles
  private particleGeo = new THREE.BoxGeometry(0.18, 0.18, 0.18);

  // Bound event listeners
  private handleResizeBound: () => void;
  private handleKeyDownBound: (e: KeyboardEvent) => void;
  private handleBlurBound: () => void;
  private handleTouchStartBound: (e: TouchEvent) => void;
  private handleTouchMoveBound: (e: TouchEvent) => void;
  private handleTouchEndBound: () => void;
  private handleContextLostBound: (e: Event) => void;
  private handleContextRestoredBound: () => void;

  constructor(container: HTMLElement, onHudUpdate: (snapshot: HudSnapshot) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.save = loadSaveData();
    this.sound = new SoundEngine(this.save.muted);

    // Detect software WebGL strictly from renderer string for rendering-cost pacing only
    this.isSoftwareGl = (() => {
      try {
        const probeCanvas = document.createElement('canvas');
        const gl = probeCanvas.getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const width = Math.max(1, container.clientWidth || window.innerWidth);
    const height = Math.max(1, container.clientHeight || window.innerHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x9ecff0);
    this.scene.fog = new THREE.FogExp2(0xbedcf2, 0.0068);

    this.camera = new THREE.PerspectiveCamera(58, width / height, 0.2, 260);
    this.camera.position.set(0, this.camY, this.camZ);

    // Studio environment map for crisp metallic rails, trains & coins
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());

    // Warm golden-afternoon 3-point lighting rig + cool sky/warm ground hemisphere
    const hemi = new THREE.HemisphereLight(0x8ecae6, 0xb09a7d, 0.92);
    this.scene.add(hemi);

    this.dirLight = new THREE.DirectionalLight(0xfff1d6, 1.85);
    this.dirLight.position.set(20, 34, 22);
    this.dirLight.castShadow = !this.isSoftwareGl;
    this.dirLight.shadow.mapSize.width = 1024;
    this.dirLight.shadow.mapSize.height = 1024;
    this.dirLight.shadow.camera.near = 5;
    this.dirLight.shadow.camera.far = 95;
    this.dirLight.shadow.camera.left = -22;
    this.dirLight.shadow.camera.right = 22;
    this.dirLight.shadow.camera.top = 28;
    this.dirLight.shadow.camera.bottom = -28;
    this.dirLight.shadow.bias = -0.0006;
    this.dirLight.shadow.normalBias = 0.03;
    this.scene.add(this.dirLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.55);
    rimLight.position.set(-16, 14, -26);
    this.scene.add(rimLight);

    this.buildWorld();

    this.runner = createRunnerRig(this.textures);
    this.runner.setSkin(this.save.selectedSkin);
    this.runner.setBoardStyle(this.save.selectedBoard);
    this.scene.add(this.runner.root);

    this.chaser = createChaserRig();
    this.chaser.root.position.set(0, 0, 4.2);
    this.scene.add(this.chaser.root);

    this.initParticlePool();
    this.seedTitleSceneryTrains();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Events
    this.handleResizeBound = this.handleResize.bind(this);
    this.handleKeyDownBound = this.handleKeyDown.bind(this);
    this.handleBlurBound = this.handleBlur.bind(this);
    this.handleTouchStartBound = this.handleTouchStart.bind(this);
    this.handleTouchMoveBound = this.handleTouchMove.bind(this);
    this.handleTouchEndBound = this.handleTouchEnd.bind(this);
    this.handleContextLostBound = (e: Event) => {
      e.preventDefault();
      this.webglLost = true;
      this.emitHud();
    };
    this.handleContextRestoredBound = () => {
      this.webglLost = false;
      this.emitHud();
    };

    window.addEventListener('resize', this.handleResizeBound);
    window.addEventListener('keydown', this.handleKeyDownBound, { passive: false });
    window.addEventListener('blur', this.handleBlurBound);
    this.container.addEventListener('touchstart', this.handleTouchStartBound, { passive: true });
    this.container.addEventListener('touchmove', this.handleTouchMoveBound, { passive: false });
    this.container.addEventListener('touchend', this.handleTouchEndBound, { passive: true });
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLostBound);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestoredBound);

    this.emitHud();
    this.lastFrameTime = performance.now();
    this.scheduleNextFrame();
  }

  private buildWorld(): void {
    // Gradient sky dome
    const skyGeo = new THREE.SphereGeometry(200, 24, 16);
    const skyMat = new THREE.MeshBasicMaterial({ map: this.textures.skyGradient, side: THREE.BackSide, fog: false });
    const sky = new THREE.Mesh(skyGeo, skyMat);
    this.scene.add(sky);

    // Track bed (scrolling gravel + sleepers)
    this.trackBedMat = new THREE.MeshStandardMaterial({
      map: this.textures.trackBed,
      roughness: 0.92,
      metalness: 0.04,
    });
    const trackPlane = new THREE.Mesh(new THREE.PlaneGeometry(11.6, 220), this.trackBedMat);
    trackPlane.rotation.x = -Math.PI / 2;
    trackPlane.position.set(0, 0, -90);
    trackPlane.receiveShadow = true;
    this.scene.add(trackPlane);

    // 3D Metallic steel rails for all 3 lanes (6 rails total)
    const railMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.25, metalness: 0.88 });
    const railGeo = new THREE.BoxGeometry(0.11, 0.14, 220);
    for (const laneX of TRACK.LANES) {
      for (const offset of [-0.95, 0.95]) {
        const rail = new THREE.Mesh(railGeo, railMat);
        rail.position.set(laneX + offset, 0.07, -90);
        rail.receiveShadow = true;
        this.scene.add(rail);
      }
    }

    // Left & right raised concrete platforms & graffiti retaining walls
    this.platformMat = new THREE.MeshStandardMaterial({
      map: this.textures.platformEdge,
      roughness: 0.86,
      metalness: 0.04,
    });
    this.wallMat = new THREE.MeshStandardMaterial({
      map: this.textures.concreteWall,
      roughness: 0.85,
      metalness: 0.02,
    });

    for (const side of [-1, 1] as const) {
      const plat = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.45, 220), this.platformMat);
      plat.position.set(side * 7.6, 0.225, -90);
      plat.receiveShadow = true;
      this.scene.add(plat);

      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.9, 5.2, 220), this.wallMat);
      wall.position.set(side * 9.5, 2.6, -90);
      wall.receiveShadow = true;
      this.scene.add(wall);

      // Subtle grass/urban berm extending beyond wall so world never floats in a void
      const berm = new THREE.Mesh(
        new THREE.PlaneGeometry(90, 260),
        new THREE.MeshStandardMaterial({ color: 0xb7c2b0, roughness: 0.95 }),
      );
      berm.rotation.x = -Math.PI / 2;
      berm.position.set(side * 55, 0.0, -100);
      this.scene.add(berm);
    }

    // Overhead catenary signal arches spaced every 36m
    for (let z = -10; z > -210; z -= 36) {
      const arch = createCatenaryArch();
      arch.position.set(0, 0, z);
      this.scene.add(arch);
      this.sideArches.push(arch);
    }

    // City skyline buildings + occasional trees along both sides
    for (let i = 0; i < 24; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const z = -10 - Math.floor(i / 2) * 18;
      const facadeMat = new THREE.MeshStandardMaterial({
        map: this.textures.buildingFacades[i % this.textures.buildingFacades.length],
        roughness: 0.78,
        metalness: 0.08,
      });
      const bw = 9 + ((i * 7) % 7);
      const bh = 16 + ((i * 13) % 24);
      const bd = 11 + ((i * 5) % 6);
      const bldg = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), facadeMat);
      bldg.position.set(side * (16 + bw / 2 + (i % 3) * 2.5), bh / 2 - 0.1, z);
      this.scene.add(bldg);
      this.buildings.push({ z, mesh: bldg, speedScale: 1 });

      // Add a lush low-poly tree behind the retaining wall every other block
      if (i % 3 === 0) {
        const tree = createTracksideTree();
        tree.position.set(side * 12.2, 0.2, z - 6);
        const s = 0.85 + (i % 4) * 0.12;
        tree.scale.setScalar(s);
        this.scene.add(tree);
        this.buildings.push({ z: z - 6, mesh: tree, speedScale: 1 });
      }
    }

    // High sunlit cumulus clouds drifting gently
    for (let i = 0; i < 10; i++) {
      const cloud = createCloud();
      const x = -55 + (i * 19) % 110;
      const y = 26 + (i % 4) * 7;
      const z = -35 - i * 18;
      cloud.position.set(x, y, z);
      const s = 0.85 + (i % 3) * 0.35;
      cloud.scale.setScalar(s);
      this.scene.add(cloud);
      this.clouds.push({ z, mesh: cloud, speedScale: 0.12 });
    }
  }

  private initParticlePool(): void {
    for (let i = 0; i < 72; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
      const mesh = new THREE.Mesh(this.particleGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.particles.push({
        active: false,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.5,
        size: 1,
        gravity: 16,
        color: new THREE.Color(0xfacc15),
        mesh,
      });
    }
  }

  private spawnBurst(x: number, y: number, z: number, colorHex: number, count = 10, power = 6, gravity = 18): void {
    let spawned = 0;
    for (let i = 0; i < this.particles.length && spawned < count; i++) {
      const p = this.particles[i];
      if (p.active) continue;
      p.active = true;
      p.x = x;
      p.y = y;
      p.z = z;
      const angle = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.65) * power;
      p.vx = Math.cos(angle) * spd;
      p.vy = (0.4 + Math.random() * 0.9) * power * 0.85;
      p.vz = Math.sin(angle) * spd * 0.6 + 2;
      p.life = 0.25 + Math.random() * 0.3;
      p.maxLife = p.life;
      p.size = 0.6 + Math.random() * 0.8;
      p.gravity = gravity;
      p.color.setHex(colorHex);
      (p.mesh.material as THREE.MeshBasicMaterial).color.copy(p.color);
      p.mesh.position.set(p.x, p.y, p.z);
      p.mesh.scale.setScalar(p.size);
      p.mesh.visible = true;
      spawned += 1;
    }
  }

  private clearDynamicEntities(): void {
    for (const o of this.obstacles) {
      this.scene.remove(o.mesh);
    }
    this.obstacles.length = 0;

    for (const c of this.coins) {
      this.scene.remove(c.mesh);
    }
    this.coins.length = 0;

    for (const p of this.powerUps) {
      this.scene.remove(p.mesh);
    }
    this.powerUps.length = 0;
  }

  private seedTitleSceneryTrains(): void {
    this.clearDynamicEntities();
    // Atmospheric background trains parked on side lanes for the live title screen
    this.addTrainObstacle(0, -34, 0, false, 0);
    this.addTrainObstacle(2, -52, 1, true, 0);
    this.addTrainObstacle(1, -86, 2, false, 0);
    // Welcoming golden coin line down the center track
    for (let i = 0; i < 6; i++) {
      this.addCoin(TRACK.LANES[1], 1.15, -12 - i * 3.1);
    }
  }

  public startGame(): void {
    this.sound.unlock();
    this.sound.playClick();
    this.clearDynamicEntities();

    this.phase = 'playing';
    this.score = 0;
    this.runCoins = 0;
    this.distance = 0;
    this.speed = TRACK.BASE_SPEED;
    this.isNewRecord = false;
    this.deathReason = null;

    this.currentLane = 1;
    this.prevLane = 1;
    this.playerX = 0;
    this.playerY = 0;
    this.playerVy = 0;
    this.groundY = 0;
    this.isGrounded = true;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.rollTimer = 0;
    this.laneTilt = 0;
    this.runCycle = 0;

    this.chaserTimer = 5.2;
    this.chaserZ = 3.8;
    this.stumbleCooldown = 0;
    this.invulnTimer = 0;

    this.boardActive = false;
    this.boardRemaining = 0;
    this.magnetTimer = 0;
    this.jetpackTimer = 0;
    this.sneakersTimer = 0;
    this.multiplierTimer = 0;
    this.hitstopTimer = 0;
    this.shakeTimer = 0;

    this.runner.root.position.set(0, 0, 0);
    this.runner.root.visible = true;
    this.runner.hoverboardGroup.visible = false;
    this.runner.jetpackGroup.visible = false;
    this.runner.magnetHalo.visible = false;

    // Gentle starter coin trail leading into the first fair obstacles
    for (let i = 0; i < 5; i++) {
      this.addCoin(TRACK.LANES[1], 1.15, -16 - i * 2.8);
    }

    this.spawnZCursor = -48;
    for (let i = 0; i < 5; i++) {
      this.spawnNextChunk();
    }

    this.sound.setGrooveActive(true);
    this.emitHud();
  }

  public togglePause(): void {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.sound.setGrooveActive(false);
      this.sound.playClick();
      this.emitHud();
    } else if (this.phase === 'paused') {
      this.phase = 'playing';
      this.lastFrameTime = performance.now();
      this.sound.setGrooveActive(true);
      this.sound.playClick();
      this.emitHud();
    }
  }

  public returnToTitle(): void {
    this.phase = 'title';
    this.sound.setGrooveActive(false);
    this.sound.playClick();
    this.currentLane = 1;
    this.playerX = 0;
    this.playerY = 0;
    this.playerVy = 0;
    this.rollTimer = 0;
    this.runner.root.visible = true;
    this.runner.hoverboardGroup.visible = false;
    this.runner.jetpackGroup.visible = false;
    this.runner.magnetHalo.visible = false;
    this.boardActive = false;
    this.magnetTimer = 0;
    this.jetpackTimer = 0;
    this.sneakersTimer = 0;
    this.multiplierTimer = 0;
    this.seedTitleSceneryTrains();
    this.emitHud();
  }

  public toggleMute(): void {
    this.sound.unlock();
    const muted = this.sound.toggleMute();
    this.save.muted = muted;
    persistSaveData(this.save);
    this.emitHud();
  }

  public moveLane(dir: -1 | 1): void {
    if (this.phase !== 'playing') return;
    const target = THREE.MathUtils.clamp(this.currentLane + dir, 0, 2);
    if (target === this.currentLane) {
      // Gentle bump feedback when already at track wall edge
      this.laneTilt = -dir * 0.14;
      return;
    }
    this.prevLane = this.currentLane;
    this.currentLane = target;
    this.lastLaneSwitchTime = performance.now();
    this.sound.playLaneSwitch();
  }

  public triggerJump(): void {
    if (this.phase !== 'playing') return;
    if (this.jetpackTimer > 0) return;

    // Buffer jump input so slightly early presses fire instantly on landing
    this.jumpBufferTimer = 0.14;
    if (this.isGrounded || this.coyoteTimer > 0) {
      this.executeJump();
    }
  }

  private executeJump(): void {
    const superJump = this.sneakersTimer > 0;
    this.playerVy = superJump ? TRACK.SUPER_JUMP_VELOCITY : TRACK.JUMP_VELOCITY;
    this.isGrounded = false;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.rollTimer = 0; // Cancel roll instantly for snappy jump response
    this.sound.playJump(superJump);
    this.spawnBurst(this.playerX, this.playerY + 0.1, 0, superJump ? 0x22c55e : 0xe7e5e4, 6, 3.2, 8);
  }

  public triggerRoll(): void {
    if (this.phase !== 'playing') return;
    if (this.jetpackTimer > 0) return;

    if (!this.isGrounded && this.playerY > this.groundY + 0.15) {
      // Classic Subway Surfers fast-drop slam straight into a roll!
      this.playerVy = -36;
      this.rollTimer = this.rollDuration + 0.18;
      this.sound.playRoll();
      return;
    }
    this.rollTimer = this.rollDuration;
    this.sound.playRoll();
    this.spawnBurst(this.playerX, this.playerY + 0.15, 0.2, 0xd6d3d1, 5, 2.6, 4);
  }

  public activateHoverboard(): void {
    if (this.phase !== 'playing') return;
    if (this.boardActive || this.jetpackTimer > 0 || this.save.hoverboards <= 0) return;
    this.save.hoverboards -= 1;
    persistSaveData(this.save);
    this.boardActive = true;
    this.boardRemaining = TRACK.HOVERBOARD_DURATION;
    this.runner.hoverboardGroup.visible = true;
    this.sound.playHoverboardActivate();
    this.spawnBurst(this.playerX, this.playerY + 0.35, 0, 0xfacc15, 14, 5.5, 6);
    this.emitHud();
  }

  public selectOrBuyBoard(boardId: string): void {
    this.sound.unlock();
    const style = BOARD_STYLES.find((b) => b.id === boardId);
    if (!style) return;
    if (this.save.unlockedBoards.includes(boardId)) {
      this.save.selectedBoard = boardId;
      this.runner.setBoardStyle(boardId);
      this.sound.playClick();
      persistSaveData(this.save);
      this.emitHud();
      return;
    }
    if (this.save.totalCoins >= style.cost) {
      this.save.totalCoins -= style.cost;
      this.save.unlockedBoards = [...this.save.unlockedBoards, boardId];
      this.save.selectedBoard = boardId;
      this.runner.setBoardStyle(boardId);
      this.sound.playPowerUp();
      persistSaveData(this.save);
      this.emitHud();
    }
  }

  public selectOrBuySkin(skinId: string): void {
    this.sound.unlock();
    const skin = RUNNER_SKINS.find((s) => s.id === skinId);
    if (!skin) return;
    if (this.save.unlockedSkins.includes(skinId)) {
      this.save.selectedSkin = skinId;
      this.runner.setSkin(skinId);
      this.sound.playClick();
      persistSaveData(this.save);
      this.emitHud();
      return;
    }
    if (this.save.totalCoins >= skin.cost) {
      this.save.totalCoins -= skin.cost;
      this.save.unlockedSkins = [...this.save.unlockedSkins, skinId];
      this.save.selectedSkin = skinId;
      this.runner.setSkin(skinId);
      this.sound.playPowerUp();
      persistSaveData(this.save);
      this.emitHud();
    }
  }

  public buyHoverboards(count = 1, unitCost = 30): void {
    this.sound.unlock();
    const total = count * unitCost;
    if (this.save.totalCoins < total) return;
    this.save.totalCoins -= total;
    this.save.hoverboards += count;
    this.sound.playCoin();
    persistSaveData(this.save);
    this.emitHud();
  }

  private addCoin(x: number, y: number, z: number): void {
    const mesh = createCoinMesh(this.textures);
    mesh.position.set(x, y, z);
    this.scene.add(mesh);
    this.coins.push({ x, y, z, mesh, magnetized: false, phaseOffset: Math.abs(z) * 0.25 });
  }

  private addCoinArc(lane: number, startZ: number, count: number, peakY: number, spacing = 2.5, baseY = 1.15): void {
    const x = TRACK.LANES[lane];
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0.5 : i / (count - 1);
      const y = baseY + Math.sin(t * Math.PI) * (peakY - baseY);
      this.addCoin(x, y, startZ - i * spacing);
    }
  }

  private addPowerUp(type: PowerUpType, lane: number, z: number, y = 1.45): void {
    const x = TRACK.LANES[lane];
    const mesh = createPowerUpMesh(type);
    mesh.position.set(x, y, z);
    this.scene.add(mesh);
    this.powerUps.push({ type, lane, x, y, z, mesh });
  }

  private addTrainObstacle(
    lane: number,
    centerZ: number,
    paletteIdx: number,
    withRamp: boolean,
    extraSpeed: number,
  ): void {
    const length = TRACK.TRAIN_LENGTH;
    const mesh = createTrainCar(this.textures, paletteIdx, length, withRamp);
    const x = TRACK.LANES[lane];
    mesh.position.set(x, 0, centerZ);
    this.scene.add(mesh);
    this.obstacles.push({
      id: this.obstacleIdCounter++,
      kind: withRamp ? 'rampTrain' : 'train',
      lane,
      x,
      z: centerZ,
      length,
      rampLength: withRamp ? TRACK.RAMP_LENGTH : 0,
      height: TRACK.TRAIN_HEIGHT,
      extraSpeed,
      hornPlayed: false,
      mesh,
      cleared: false,
    });
  }

  private addBarrier(kind: 'lowBarrier' | 'highBarrier' | 'fullBarrier', lane: number, z: number): void {
    const mesh =
      kind === 'lowBarrier'
        ? createLowBarrier(this.textures)
        : kind === 'highBarrier'
          ? createHighBarrier(this.textures)
          : createFullBarrier(this.textures);
    const x = TRACK.LANES[lane];
    mesh.position.set(x, 0, z);
    this.scene.add(mesh);
    this.obstacles.push({
      id: this.obstacleIdCounter++,
      kind,
      lane,
      x,
      z,
      length: 0.7,
      rampLength: 0,
      height: kind === 'lowBarrier' ? TRACK.BARRIER_LOW_HEIGHT : kind === 'highBarrier' ? TRACK.BARRIER_HIGH_TOP : TRACK.BARRIER_FULL_HEIGHT,
      extraSpeed: 0,
      hornPlayed: false,
      mesh,
      cleared: false,
    });
  }

  private spawnNextChunk(): void {
    const difficulty = THREE.MathUtils.clamp(this.distance / 1400, 0, 1);
    const zStart = this.spawnZCursor;
    const chunkGap = THREE.MathUtils.lerp(36, 26, difficulty);
    const lanes = [0, 1, 2];
    const shuffle = () => {
      for (let i = lanes.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [lanes[i], lanes[j]] = [lanes[j], lanes[i]];
      }
    };
    shuffle();

    const pattern = Math.random();

    if (this.distance < 90 || pattern < 0.24) {
      // Classic Jump + Roll barrier combo with a completely clear coin lane
      const lowLane = lanes[0];
      const highLane = lanes[1];
      const freeLane = lanes[2];
      this.addBarrier('lowBarrier', lowLane, zStart);
      this.addCoinArc(lowLane, zStart + 5.5, 5, 3.0, 2.7, 1.15);

      this.addBarrier('highBarrier', highLane, zStart - 6);
      for (let i = 0; i < 4; i++) {
        this.addCoin(TRACK.LANES[highLane], 0.9, zStart - 2 - i * 2.7);
      }

      if (Math.random() < 0.6) {
        for (let i = 0; i < 5; i++) {
          this.addCoin(TRACK.LANES[freeLane], 1.15, zStart + 2 - i * 2.8);
        }
      }
    } else if (pattern < 0.5) {
      // Ramp train run! Run right up the ramp onto the roof to scoop sky-row coins
      const rampLane = lanes[0];
      const staticLane = lanes[1];
      const openLane = lanes[2];
      const pal = Math.floor(Math.random() * 4);
      this.addTrainObstacle(rampLane, zStart - 7, pal, true, 0);
      // Guide coins up the ramp and along the roof!
      const rx = TRACK.LANES[rampLane];
      for (let i = 0; i < 3; i++) {
        const t = (i + 1) / 3;
        this.addCoin(rx, 1.0 + t * TRACK.TRAIN_HEIGHT, zStart - 7 + TRACK.TRAIN_LENGTH / 2 + TRACK.RAMP_LENGTH * (1 - t));
      }
      for (let i = 0; i < 5; i++) {
        this.addCoin(rx, TRACK.TRAIN_HEIGHT + 1.15, zStart - 2 - i * 2.5);
      }

      if (difficulty > 0.15) {
        this.addTrainObstacle(staticLane, zStart - 10, (pal + 1) % 4, false, 0);
      }
      this.addBarrier(Math.random() < 0.5 ? 'lowBarrier' : 'highBarrier', openLane, zStart - 2);
    } else if (pattern < 0.74) {
      // Twin parked trains with one crisp open slalom lane containing a barrier
      const trainA = lanes[0];
      const trainB = lanes[1];
      const slalom = lanes[2];
      const pal = Math.floor(Math.random() * 4);
      this.addTrainObstacle(trainA, zStart - 8, pal, false, 0);
      this.addTrainObstacle(trainB, zStart - 12, (pal + 2) % 4, Math.random() < 0.5, 0);
      this.addBarrier('lowBarrier', slalom, zStart - 3);
      this.addCoinArc(slalom, zStart + 2.2, 5, 3.0, 2.5, 1.15);
    } else {
      // Thrilling oncoming Express Train with horn telegraph + side safe lanes!
      const expressLane = lanes[0];
      const safeA = lanes[1];
      const safeB = lanes[2];
      const extraSpd = THREE.MathUtils.lerp(13, 21, difficulty);
      this.addTrainObstacle(expressLane, zStart - 24, Math.floor(Math.random() * 4), false, extraSpd);
      this.addBarrier('highBarrier', safeA, zStart - 2);
      this.addBarrier('fullBarrier', safeB, zStart - 16);
      for (let i = 0; i < 5; i++) {
        this.addCoin(TRACK.LANES[safeA], 1.0, zStart + 3 - i * 2.8);
      }
    }

    // Occasional power-up pickup in a clean lane
    if (Math.random() < 0.34) {
      const types: PowerUpType[] = ['magnet', 'jetpack', 'sneakers', 'multiplier', 'hoverboard'];
      const chosen = types[Math.floor(Math.random() * types.length)];
      const pLane = Math.floor(Math.random() * 3);
      this.addPowerUp(chosen, pLane, zStart - chunkGap * 0.52, 1.5);
    }

    this.spawnZCursor -= chunkGap;
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick(): void {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = (now - this.lastFrameTime) / 1000;
    this.lastFrameTime = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    if (!this.webglLost) {
      if (this.phase === 'title') {
        this.updateTitle(dt);
      } else if (this.phase === 'playing') {
        if (this.hitstopTimer > 0) {
          this.hitstopTimer -= dt;
        } else {
          this.updatePlaying(dt);
        }
      }
      this.updateParticles(dt);
      this.updateCamera(dt);
      this.renderer.render(this.scene, this.camera);
    }

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.08 && this.phase === 'playing') {
      this.hudEmitAccum = 0;
      this.emitHud();
    }

    this.scheduleNextFrame();
  }

  private updateTitle(dt: number): void {
    this.titleTime += dt;
    const cruiseSpeed = 12;
    this.scrollEnvironment(dt, cruiseSpeed);

    // Animate coins bobbing gently on title screen
    for (const c of this.coins) {
      c.mesh.rotation.y += dt * 2.8;
      c.mesh.position.y = c.y + Math.sin(this.titleTime * 3 + c.phaseOffset) * 0.14;
    }

    // Runner casually jogging in center lane
    this.runCycle += dt * 11;
    this.runner.root.position.set(0, 0, 0);
    this.animateRunnerPose(dt, true, false, false);
    this.chaser.root.visible = true;
    this.chaser.root.position.set(0.35, 0, 3.6 + Math.sin(this.titleTime * 2) * 0.25);
    this.animateChaserPose(dt, 11);
  }

  private updatePlaying(dt: number): void {
    // Progressive speed ramp
    const targetSpeed = Math.min(TRACK.MAX_SPEED, TRACK.BASE_SPEED + this.distance * 0.0115);
    this.speed = THREE.MathUtils.damp(this.speed, targetSpeed, 2.5, dt);
    const activeSpeed = this.jetpackTimer > 0 ? this.speed * 1.28 : this.speed;

    // Timers
    if (this.invulnTimer > 0) this.invulnTimer -= dt;
    if (this.stumbleCooldown > 0) this.stumbleCooldown -= dt;
    if (this.jumpBufferTimer > 0) this.jumpBufferTimer -= dt;
    if (this.chaserTimer > 0) this.chaserTimer -= dt;
    if (this.boardActive) {
      this.boardRemaining -= dt;
      if (this.boardRemaining <= 0) {
        this.boardActive = false;
        this.boardRemaining = 0;
        this.runner.hoverboardGroup.visible = false;
        this.emitHud();
      }
    }
    if (this.magnetTimer > 0) this.magnetTimer = Math.max(0, this.magnetTimer - dt);
    if (this.sneakersTimer > 0) this.sneakersTimer = Math.max(0, this.sneakersTimer - dt);
    if (this.multiplierTimer > 0) this.multiplierTimer = Math.max(0, this.multiplierTimer - dt);
    if (this.jetpackTimer > 0) {
      this.jetpackTimer = Math.max(0, this.jetpackTimer - dt);
      this.jetpackCoinCooldown -= dt;
      if (this.jetpackCoinCooldown <= 0) {
        this.jetpackCoinCooldown = 0.16;
        const lane = Math.floor(Math.sin(this.distance * 0.055) * 1.3 + 1);
        const clampedLane = THREE.MathUtils.clamp(lane, 0, 2);
        this.addCoin(TRACK.LANES[clampedLane], TRACK.JETPACK_HEIGHT + 0.5, -88);
      }
      if (this.jetpackTimer === 0) {
        this.invulnTimer = Math.max(this.invulnTimer, 1.3);
      }
    }

    // Distance & score accumulation
    const dz = activeSpeed * dt;
    this.distance += dz;
    const mult = this.multiplierTimer > 0 ? 2 : 1;
    this.score += dz * 1.8 * mult;

    // 3-lane lateral movement with crisp exponential damping & dynamic banking lean
    const targetX = TRACK.LANES[this.currentLane];
    const dx = targetX - this.playerX;
    this.playerX = THREE.MathUtils.damp(this.playerX, targetX, 18.5, dt);
    this.laneTilt = THREE.MathUtils.damp(this.laneTilt, THREE.MathUtils.clamp(-dx * 0.14, -0.35, 0.35), 14, dt);

    // Move world & obstacles toward player (+Z)
    this.scrollEnvironment(dt, activeSpeed);
    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const o = this.obstacles[i];
      o.z += (activeSpeed + o.extraSpeed) * dt;
      o.mesh.position.z = o.z;

      // Audible subway horn telegraph as oncoming express train enters midrange
      if (o.extraSpeed > 0 && !o.hornPlayed && o.z > -82 && o.z < -20) {
        o.hornPlayed = true;
        this.sound.playTrainHorn();
      }

      if (o.z > 28) {
        this.scene.remove(o.mesh);
        this.obstacles.splice(i, 1);
      }
    }

    // Advance spawn cursor & generate fair upcoming chunks
    this.spawnZCursor += activeSpeed * dt;
    while (this.spawnZCursor > -165) {
      this.spawnNextChunk();
    }

    // Compute ground elevation underneath player (track = 0, ramp = sloped, train roof = TRAIN_HEIGHT)
    this.groundY = this.computeGroundHeight(this.playerX);

    // Vertical physics (jetpack flight vs standard gravity/jump)
    if (this.jetpackTimer > 0) {
      this.playerY = THREE.MathUtils.damp(this.playerY, TRACK.JETPACK_HEIGHT, 6, dt);
      this.playerVy = 0;
      this.isGrounded = false;
      this.rollTimer = 0;
      if (Math.random() < 0.65) {
        this.spawnBurst(this.playerX + (Math.random() - 0.5) * 0.4, this.playerY + 0.55, 0.45, 0xfef08a, 1, 2.2, 2);
      }
    } else {
      const wasGrounded = this.isGrounded;
      this.playerVy -= TRACK.GRAVITY * dt;
      this.playerY += this.playerVy * dt;

      if (this.playerY <= this.groundY) {
        if (!wasGrounded && this.playerVy < -8) {
          this.sound.playLand();
          this.spawnBurst(this.playerX, this.groundY + 0.08, 0, 0xd6d3d1, 5, 2.8, 6);
        }
        this.playerY = this.groundY;
        this.playerVy = 0;
        this.isGrounded = true;
        this.coyoteTimer = 0.1;
        if (this.jumpBufferTimer > 0) {
          this.executeJump();
        }
      } else {
        this.isGrounded = false;
        if (wasGrounded && this.playerVy <= 0) {
          this.coyoteTimer = 0.1;
        } else if (this.coyoteTimer > 0) {
          this.coyoteTimer -= dt;
        }
      }
    }

    // Roll timer
    const isRolling = this.rollTimer > 0;
    if (isRolling) {
      this.rollTimer = Math.max(0, this.rollTimer - dt);
    }

    // Runner transform & animation
    this.runner.root.position.set(this.playerX, this.playerY, 0);
    this.runner.root.visible = this.invulnTimer <= 0 || Math.floor(this.invulnTimer * 18) % 2 === 0;
    this.runner.hoverboardGroup.visible = this.boardActive;
    this.runner.jetpackGroup.visible = this.jetpackTimer > 0;
    this.runner.magnetHalo.visible = this.magnetTimer > 0;
    if (this.magnetTimer > 0) {
      this.runner.magnetHalo.rotation.y += dt * 4.5;
    }
    this.runner.sneakerWings.forEach((w) => {
      w.visible = this.sneakersTimer > 0;
    });
    if (this.boardActive) {
      this.runner.boardThruster.scale.y = 0.8 + Math.sin(performance.now() * 0.03) * 0.25;
    }
    if (this.jetpackTimer > 0) {
      this.runner.jetpackFlames.forEach((f, i) => {
        f.scale.y = 0.75 + Math.sin(performance.now() * 0.04 + i) * 0.35;
      });
    }

    // Contact shadow sits right on the ground surface beneath runner
    this.runner.contactShadow.position.y = this.groundY - this.playerY + 0.03;
    const heightAbove = Math.max(0, this.playerY - this.groundY);
    const shadowScale = THREE.MathUtils.clamp(1 - heightAbove * 0.08, 0.35, 1);
    this.runner.contactShadow.scale.setScalar(shadowScale);
    (this.runner.contactShadow.material as THREE.MeshBasicMaterial).opacity = 0.55 * shadowScale;

    this.runCycle += dt * (9.5 + activeSpeed * 0.28);
    this.animateRunnerPose(dt, this.isGrounded, isRolling, this.jetpackTimer > 0);

    // Chaser inspector & dog position
    if (this.chaserTimer > 0 && this.jetpackTimer <= 0) {
      this.chaser.root.visible = true;
      const targetZ = this.chaserTimer > 2.5 ? 3.2 : 5.8;
      this.chaserZ = THREE.MathUtils.damp(this.chaserZ, targetZ, 4, dt);
      const chX = THREE.MathUtils.damp(this.chaser.root.position.x, this.playerX, 5.5, dt);
      this.chaser.root.position.set(chX, Math.min(this.groundY, this.playerY), this.chaserZ);
      this.animateChaserPose(dt, 14);
    } else {
      this.chaser.root.visible = false;
    }

    // Check collisions with obstacles (skipped while flying on jetpack)
    if (this.jetpackTimer <= 0 && this.invulnTimer <= 0) {
      this.checkObstacleCollisions(isRolling);
    }

    // Update & collect coins (with magnet pull!)
    this.updateCoins(dt, activeSpeed);
    this.updatePowerUps(dt, activeSpeed);
  }

  private computeGroundHeight(px: number): number {
    let bestY = 0;
    const halfW = TRACK.TRAIN_WIDTH / 2 + 0.32;
    for (const o of this.obstacles) {
      if (o.kind !== 'train' && o.kind !== 'rampTrain') continue;
      if (Math.abs(px - o.x) > halfW) continue;

      const backZ = o.z - o.length / 2;
      const frontZ = o.z + o.length / 2;

      // On top of the train car roof
      if (backZ <= 0.4 && frontZ >= -0.4 && this.playerY >= o.height - 0.85) {
        bestY = Math.max(bestY, o.height);
      }

      // Smoothly walking up the angled steel ramp attached to front (+Z) of rampTrain
      if (o.kind === 'rampTrain' && o.rampLength > 0) {
        const rampStartZ = frontZ + o.rampLength;
        const rampEndZ = frontZ;
        if (0 <= rampStartZ + 0.3 && 0 >= rampEndZ - 0.3) {
          const t = THREE.MathUtils.clamp((rampStartZ - 0) / o.rampLength, 0, 1);
          const slopeY = t * o.height;
          if (this.playerY >= slopeY - 1.1) {
            bestY = Math.max(bestY, slopeY);
          }
        }
      }
    }
    return bestY;
  }

  private checkObstacleCollisions(isRolling: boolean): void {
    const playerHalfW = 0.38;
    const playerTop = this.playerY + (isRolling ? 0.92 : 1.75);
    const recentlySwitched = performance.now() - this.lastLaneSwitchTime < 220;

    for (let i = 0; i < this.obstacles.length; i++) {
      const o = this.obstacles[i];
      if (o.cleared) continue;

      const halfW = o.kind === 'train' || o.kind === 'rampTrain' ? TRACK.TRAIN_WIDTH / 2 : 1.2;
      if (Math.abs(this.playerX - o.x) > halfW + playerHalfW - 0.16) continue;

      const zHalf = o.length / 2;
      if (Math.abs(o.z) > zHalf + 0.36) continue;

      if (o.kind === 'train' || o.kind === 'rampTrain') {
        // Safely running on the roof!
        if (this.playerY >= o.height - 0.72) continue;
        // On a ramp train, player is allowed to be on the ramp side
        const frontZ = o.z + zHalf;
        if (o.kind === 'rampTrain' && frontZ < 0.8 && this.playerY >= o.height - 1.15) continue;

        // Lateral side-scrape stumble vs direct front crash
        if (recentlySwitched && o.z > -zHalf + 0.6 && o.z < zHalf - 0.85) {
          this.triggerStumble();
          return;
        }
        this.triggerImpact('train');
        return;
      }

      if (o.kind === 'lowBarrier') {
        if (this.playerY >= 0.82) continue; // Jumped cleanly over!
        this.triggerImpact('barrier');
        return;
      }

      if (o.kind === 'highBarrier') {
        if (isRolling || this.playerY >= 3.05) continue; // Rolled under or vaulted over!
        this.triggerImpact('barrier');
        return;
      }

      if (o.kind === 'fullBarrier') {
        if (this.playerY >= TRACK.BARRIER_FULL_HEIGHT - 0.25) continue;
        this.triggerImpact('barrier');
        return;
      }
    }
  }

  private triggerStumble(): void {
    // Bounce back to the previous safe lane
    this.currentLane = this.prevLane;
    this.sound.playStumble();
    this.shakeTimer = 0.28;
    this.shakeIntensity = 0.32;
    this.spawnBurst(this.playerX, this.playerY + 1.0, 0, 0xfbbf24, 10, 5, 14);

    if (this.stumbleCooldown > 0 && this.chaserTimer > 0.5) {
      // Second stumble while Inspector is right on your heels!
      this.triggerImpact('caught');
      return;
    }

    this.stumbleCooldown = 6.5;
    this.chaserTimer = 6.5;
    this.chaserZ = 2.6;
    this.invulnTimer = 0.45;
    this.emitHud();
  }

  private triggerImpact(reason: 'train' | 'barrier' | 'caught'): void {
    if (this.boardActive) {
      // Hoverboard saves your life with a blast clearing nearby obstacles!
      this.boardActive = false;
      this.boardRemaining = 0;
      this.runner.hoverboardGroup.visible = false;
      this.hitstopTimer = 0.06;
      this.shakeTimer = 0.42;
      this.shakeIntensity = 0.65;
      this.invulnTimer = 1.6;
      this.sound.playHoverboardBreak();
      this.spawnBurst(this.playerX, this.playerY + 0.6, 0, 0xfacc15, 22, 9.5, 16);
      this.spawnBurst(this.playerX, this.playerY + 0.9, 0, 0x38bdf8, 14, 8, 12);

      // Clear obstacles inside blast radius
      for (let i = this.obstacles.length - 1; i >= 0; i--) {
        const o = this.obstacles[i];
        if (Math.abs(o.z) < 18) {
          this.scene.remove(o.mesh);
          this.obstacles.splice(i, 1);
        }
      }
      this.emitHud();
      return;
    }

    // Fatal crash -> Game Over
    this.phase = 'gameover';
    this.deathReason = reason;
    this.hitstopTimer = 0.05;
    this.shakeTimer = 0.52;
    this.shakeIntensity = 0.78;
    this.sound.setGrooveActive(false);
    this.sound.playCrash();
    this.spawnBurst(this.playerX, this.playerY + 1.1, 0, 0xef4444, 24, 9, 20);
    this.spawnBurst(this.playerX, this.playerY + 0.8, 0, 0xfef08a, 14, 7, 14);

    // Pull inspector right next to the player on crash
    this.chaser.root.visible = true;
    this.chaser.root.position.set(this.playerX + 0.75, Math.max(0, this.playerY), 1.4);

    const finalScore = Math.floor(this.score);
    if (finalScore > this.save.highScore) {
      this.save.highScore = finalScore;
      this.isNewRecord = true;
    }
    this.save.totalCoins += this.runCoins;
    persistSaveData(this.save);
    this.emitHud();
  }

  private updateCoins(dt: number, activeSpeed: number): void {
    const magnetOn = this.magnetTimer > 0;
    const collectRadius = magnetOn ? 1.85 : 1.38;
    const tNow = performance.now() * 0.004;

    for (let i = this.coins.length - 1; i >= 0; i--) {
      const c = this.coins[i];
      c.z += activeSpeed * dt;

      if (magnetOn && c.z > -24 && c.z < 5) {
        c.magnetized = true;
      }

      if (c.magnetized) {
        c.x = THREE.MathUtils.damp(c.x, this.playerX, 16, dt);
        c.y = THREE.MathUtils.damp(c.y, this.playerY + 1.0, 16, dt);
        c.z = THREE.MathUtils.damp(c.z, 0, 14, dt);
      }

      c.mesh.position.set(c.x, c.y + Math.sin(tNow + c.phaseOffset) * 0.14, c.z);
      c.mesh.rotation.y += dt * 3.8;

      const distSq =
        (c.x - this.playerX) * (c.x - this.playerX) +
        (c.y - (this.playerY + 0.95)) * (c.y - (this.playerY + 0.95)) +
        c.z * c.z;
      if (distSq < collectRadius * collectRadius) {
        this.runCoins += 1;
        this.score += 10 * (this.multiplierTimer > 0 ? 2 : 1);
        this.sound.playCoin();
        this.spawnBurst(c.x, c.y, c.z, 0xfde047, 5, 3.6, 8);
        this.scene.remove(c.mesh);
        this.coins.splice(i, 1);
        continue;
      }

      if (c.z > 14) {
        this.scene.remove(c.mesh);
        this.coins.splice(i, 1);
      }
    }
  }

  private updatePowerUps(dt: number, activeSpeed: number): void {
    const tNow = performance.now() * 0.003;
    for (let i = this.powerUps.length - 1; i >= 0; i--) {
      const p = this.powerUps[i];
      p.z += activeSpeed * dt;
      p.mesh.position.set(p.x, p.y + Math.sin(tNow + p.lane) * 0.22, p.z);
      p.mesh.rotation.y += dt * 2.4;

      const distSq =
        (p.x - this.playerX) * (p.x - this.playerX) +
        (p.y - (this.playerY + 1.0)) * (p.y - (this.playerY + 1.0)) +
        p.z * p.z;
      if (distSq < 2.2) {
        this.collectPowerUp(p.type);
        this.spawnBurst(p.x, p.y, p.z, 0x38bdf8, 14, 6.2, 8);
        this.scene.remove(p.mesh);
        this.powerUps.splice(i, 1);
        continue;
      }

      if (p.z > 14) {
        this.scene.remove(p.mesh);
        this.powerUps.splice(i, 1);
      }
    }
  }

  private collectPowerUp(type: PowerUpType): void {
    this.sound.playPowerUp();
    if (type === 'magnet') {
      this.magnetTimer = TRACK.POWERUP_DURATION;
    } else if (type === 'jetpack') {
      this.jetpackTimer = 8.5;
      this.rollTimer = 0;
    } else if (type === 'sneakers') {
      this.sneakersTimer = TRACK.POWERUP_DURATION;
    } else if (type === 'multiplier') {
      this.multiplierTimer = TRACK.POWERUP_DURATION + 3;
    } else if (type === 'hoverboard') {
      this.save.hoverboards += 1;
      persistSaveData(this.save);
    }
    this.emitHud();
  }

  private scrollEnvironment(dt: number, spd: number): void {
    // Scroll UV maps seamlessly for crisp, zero-jitter gravel & wall speed sensation
    this.textures.trackBed.offset.y -= spd * dt * 0.064;
    this.textures.platformEdge.offset.y -= spd * dt * 0.045;
    this.textures.concreteWall.offset.x += spd * dt * 0.027;

    for (const arch of this.sideArches) {
      arch.position.z += spd * dt;
      if (arch.position.z > 18) {
        arch.position.z -= 216;
      }
    }
    for (const b of this.buildings) {
      b.z += spd * b.speedScale * dt;
      b.mesh.position.z = b.z;
      if (b.z > 24) {
        b.z -= 216;
        b.mesh.position.z = b.z;
      }
    }
    for (const cl of this.clouds) {
      cl.z += spd * cl.speedScale * dt;
      cl.mesh.position.z = cl.z;
      if (cl.z > 20) {
        cl.z -= 185;
        cl.mesh.position.z = cl.z;
      }
    }
  }

  private animateRunnerPose(dt: number, grounded: boolean, rolling: boolean, flying: boolean): void {
    const bp = this.runner.bodyPivot;
    if (rolling) {
      bp.scale.set(1.08, 0.56, 1.08);
      bp.position.y = 0.28;
      this.runner.torso.rotation.x = -0.95;
      this.runner.leftArm.rotation.x = 1.2;
      this.runner.rightArm.rotation.x = 1.2;
      this.runner.leftLeg.rotation.x = -0.9;
      this.runner.rightLeg.rotation.x = -0.9;
      bp.rotation.z = this.laneTilt * 0.5;
      return;
    }

    bp.scale.x = THREE.MathUtils.damp(bp.scale.x, 1, 14, dt);
    bp.scale.y = THREE.MathUtils.damp(bp.scale.y, 1, 14, dt);
    bp.scale.z = THREE.MathUtils.damp(bp.scale.z, 1, 14, dt);
    bp.rotation.z = this.laneTilt;

    if (this.boardActive) {
      // Surfer stance riding the hoverboard!
      bp.position.y = 0.22 + Math.sin(this.runCycle * 0.6) * 0.04;
      this.runner.torso.rotation.x = -0.14;
      this.runner.torso.rotation.y = 0.45;
      this.runner.leftArm.rotation.z = 0.42;
      this.runner.rightArm.rotation.z = -0.42;
      this.runner.leftArm.rotation.x = 0.1;
      this.runner.rightArm.rotation.x = -0.1;
      this.runner.leftLeg.rotation.x = 0.18;
      this.runner.rightLeg.rotation.x = -0.18;
      return;
    }

    this.runner.torso.rotation.y = THREE.MathUtils.damp(this.runner.torso.rotation.y, 0, 12, dt);
    this.runner.leftArm.rotation.z = THREE.MathUtils.damp(this.runner.leftArm.rotation.z, 0, 12, dt);
    this.runner.rightArm.rotation.z = THREE.MathUtils.damp(this.runner.rightArm.rotation.z, 0, 12, dt);

    if (flying) {
      bp.position.y = Math.sin(this.runCycle * 0.4) * 0.08;
      this.runner.torso.rotation.x = -0.42;
      this.runner.leftLeg.rotation.x = 0.48;
      this.runner.rightLeg.rotation.x = 0.35;
      this.runner.leftArm.rotation.x = -0.4;
      this.runner.rightArm.rotation.x = -0.4;
      return;
    }

    if (!grounded) {
      bp.position.y = 0;
      this.runner.torso.rotation.x = -0.22;
      this.runner.leftLeg.rotation.x = -0.65;
      this.runner.rightLeg.rotation.x = 0.55;
      this.runner.leftArm.rotation.x = -0.9;
      this.runner.rightArm.rotation.x = 0.7;
      return;
    }

    // Energetic sprint stride
    const s = Math.sin(this.runCycle);
    bp.position.y = Math.abs(s) * 0.12;
    this.runner.torso.rotation.x = -0.18;
    this.runner.leftLeg.rotation.x = s * 0.85;
    this.runner.rightLeg.rotation.x = -s * 0.85;
    this.runner.leftArm.rotation.x = -s * 0.8;
    this.runner.rightArm.rotation.x = s * 0.8;
  }

  private animateChaserPose(dt: number, cycleRate: number): void {
    const s = Math.sin(this.runCycle * (cycleRate / 12));
    this.chaser.inspector.position.y = Math.abs(s) * 0.08;
    this.chaser.leftLeg.rotation.x = s * 0.75;
    this.chaser.rightLeg.rotation.x = -s * 0.75;
    this.chaser.leftArm.rotation.x = -s * 0.7;
    this.chaser.rightArm.rotation.x = -0.45 + s * 0.25;
    this.chaser.dog.position.y = Math.abs(Math.sin(this.runCycle * 1.4)) * 0.1;
    this.chaser.dogTail.rotation.z = Math.sin(this.runCycle * 2.2) * 0.45;
    this.chaser.dogLegs.forEach((leg, idx) => {
      leg.rotation.x = Math.sin(this.runCycle * 1.4 + (idx % 2 === 0 ? 0 : Math.PI)) * 0.65;
    });
    void dt;
  }

  private updateParticles(dt: number): void {
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      p.vy -= p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.mesh.position.set(p.x, p.y, p.z);
      p.mesh.rotation.x += dt * 7;
      p.mesh.rotation.y += dt * 5;
      p.mesh.scale.setScalar(p.size * (p.life / p.maxLife));
    }
  }

  private updateCamera(dt: number): void {
    if (this.phase === 'title') {
      const swayX = Math.sin(this.titleTime * 0.42) * 1.4;
      const swayY = 4.6 + Math.sin(this.titleTime * 0.65) * 0.28;
      this.camX = THREE.MathUtils.damp(this.camX, swayX, 3.5, dt);
      this.camY = THREE.MathUtils.damp(this.camY, swayY, 3.5, dt);
      this.camZ = THREE.MathUtils.damp(this.camZ, 9.6, 3.5, dt);
      this.camLookY = THREE.MathUtils.damp(this.camLookY, 3.2, 3.5, dt);
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 54, 4, dt);
      this.camera.updateProjectionMatrix();
      this.camera.position.set(this.camX, this.camY, this.camZ);
      this.camera.lookAt(0, this.camLookY, -14);
      return;
    }

    const desiredX = this.playerX * 0.62;
    const desiredY = (this.jetpackTimer > 0 ? this.playerY + 3.2 : Math.max(5.5, this.playerY + 5.3));
    const desiredZ = this.jetpackTimer > 0 ? 11.4 : 10.6;
    const desiredLookY = this.playerY + 1.9;
    const desiredFov = this.jetpackTimer > 0 ? 64 : THREE.MathUtils.clamp(56 + (this.speed - TRACK.BASE_SPEED) * 0.45, 56, 68);

    this.camX = THREE.MathUtils.damp(this.camX, desiredX, 8, dt);
    this.camY = THREE.MathUtils.damp(this.camY, desiredY, 7, dt);
    this.camZ = THREE.MathUtils.damp(this.camZ, desiredZ, 6, dt);
    this.camLookY = THREE.MathUtils.damp(this.camLookY, desiredLookY, 9, dt);

    if (Math.abs(this.camera.fov - desiredFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, desiredFov, 5, dt);
      this.camera.updateProjectionMatrix();
    }

    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeTimer > 0) {
      this.shakeTimer -= dt;
      const amt = this.shakeIntensity * (this.shakeTimer / 0.45);
      shakeX = (Math.random() - 0.5) * amt;
      shakeY = (Math.random() - 0.5) * amt;
    }

    _scratchPos.set(this.camX + shakeX, this.camY + shakeY, this.camZ);
    this.camera.position.copy(_scratchPos);
    this.camera.lookAt(this.playerX * 0.42, this.camLookY, -16);
    _scratchColor.setHex(0x000000);
  }

  private emitHud(): void {
    const activePowerUps: ActivePowerUp[] = [];
    if (this.magnetTimer > 0) {
      activePowerUps.push({ type: 'magnet', remaining: this.magnetTimer, duration: TRACK.POWERUP_DURATION });
    }
    if (this.jetpackTimer > 0) {
      activePowerUps.push({ type: 'jetpack', remaining: this.jetpackTimer, duration: 8.5 });
    }
    if (this.sneakersTimer > 0) {
      activePowerUps.push({ type: 'sneakers', remaining: this.sneakersTimer, duration: TRACK.POWERUP_DURATION });
    }
    if (this.multiplierTimer > 0) {
      activePowerUps.push({ type: 'multiplier', remaining: this.multiplierTimer, duration: TRACK.POWERUP_DURATION + 3 });
    }

    this.onHudUpdate({
      phase: this.phase,
      score: Math.floor(this.score),
      highScore: this.save.highScore,
      isNewRecord: this.isNewRecord,
      coins: this.runCoins,
      totalCoins: this.save.totalCoins,
      distance: Math.floor(this.distance),
      speed: Math.round(this.speed),
      multiplier: this.multiplierTimer > 0 ? 2 : 1,
      hoverboards: this.save.hoverboards,
      boardActive: this.boardActive,
      boardRemaining: this.boardRemaining,
      boardDuration: TRACK.HOVERBOARD_DURATION,
      chaserDanger: this.chaserTimer > 0 && this.jetpackTimer <= 0 ? THREE.MathUtils.clamp(this.stumbleCooldown / 6.5, 0, 1) : 0,
      activePowerUps,
      deathReason: this.deathReason,
      muted: this.sound.isMuted(),
      selectedBoard: this.save.selectedBoard,
      selectedSkin: this.save.selectedSkin,
      unlockedBoards: this.save.unlockedBoards,
      unlockedSkins: this.save.unlockedSkins,
      webglError: this.webglLost,
    });
  }

  private handleResize(): void {
    const width = Math.max(1, this.container.clientWidth || window.innerWidth);
    const height = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
  }

  private handleKeyDown(e: KeyboardEvent): void {
    const code = e.code;
    if (
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'Space'
    ) {
      e.preventDefault();
    }
    if (e.repeat) return;

    this.sound.unlock();

    if (code === 'KeyM') {
      this.toggleMute();
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (this.phase === 'playing' || this.phase === 'paused') {
        this.togglePause();
      }
      return;
    }

    if (this.phase === 'title') {
      if (code === 'Enter' || code === 'Space') {
        this.startGame();
      }
      return;
    }

    if (this.phase === 'gameover') {
      if (code === 'Enter' || code === 'Space') {
        this.startGame();
      }
      return;
    }

    if (this.phase !== 'playing') return;

    if (code === 'ArrowLeft' || code === 'KeyA') {
      this.moveLane(-1);
    } else if (code === 'ArrowRight' || code === 'KeyD') {
      this.moveLane(1);
    } else if (code === 'ArrowUp' || code === 'KeyW') {
      this.triggerJump();
    } else if (code === 'ArrowDown' || code === 'KeyS') {
      this.triggerRoll();
    } else if (code === 'Space' || code === 'KeyB') {
      this.activateHoverboard();
    }
  }

  private handleBlur(): void {
    // Clear transient input buffers when window loses focus
    this.jumpBufferTimer = 0;
    this.touchHandled = true;
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.sound.setGrooveActive(false);
      this.emitHud();
    }
  }

  private handleTouchStart(e: TouchEvent): void {
    this.sound.unlock();
    if (e.touches.length === 0) return;
    const t = e.touches[0];
    this.touchStartX = t.clientX;
    this.touchStartY = t.clientY;
    this.touchHandled = false;

    const now = performance.now();
    if (this.phase === 'playing' && now - this.lastTapTime < 280) {
      this.activateHoverboard();
      this.lastTapTime = 0;
    } else {
      this.lastTapTime = now;
    }
  }

  private handleTouchMove(e: TouchEvent): void {
    if (this.phase !== 'playing' || this.touchHandled || e.touches.length === 0) return;
    const t = e.touches[0];
    const dx = t.clientX - this.touchStartX;
    const dy = t.clientY - this.touchStartY;
    const threshold = 24;
    if (Math.hypot(dx, dy) < threshold) return;

    e.preventDefault();
    this.touchHandled = true;
    if (Math.abs(dx) > Math.abs(dy)) {
      this.moveLane(dx > 0 ? 1 : -1);
    } else {
      if (dy < 0) this.triggerJump();
      else this.triggerRoll();
    }
  }

  private handleTouchEnd(): void {
    this.touchHandled = true;
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResizeBound);
    window.removeEventListener('keydown', this.handleKeyDownBound);
    window.removeEventListener('blur', this.handleBlurBound);
    this.container.removeEventListener('touchstart', this.handleTouchStartBound);
    this.container.removeEventListener('touchmove', this.handleTouchMoveBound);
    this.container.removeEventListener('touchend', this.handleTouchEndBound);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLostBound);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestoredBound);

    this.sound.dispose();
    this.textures.dispose();
    this.particleGeo.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
