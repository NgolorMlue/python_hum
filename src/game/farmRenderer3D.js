import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Directions, Entities, Grounds, Items } from './constants.js';
import { ITEM_COLORS } from './soundEngine.js';

const TILE_STEP = 2.0;
const TILE_TOP_W = 1.88;
const WATER_LEVEL = -0.14;

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function facingToYaw(dir) {
  switch (dir) {
    case Directions.North:
      return Math.PI;
    case Directions.South:
      return 0;
    case Directions.East:
      return Math.PI / 2;
    case Directions.West:
      return -Math.PI / 2;
    default:
      return 0;
  }
}

function disposeObject3D(root) {
  root.traverse((obj) => {
    if (obj.geometry) obj.geometry.dispose();
    if (obj.material) {
      if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
      else obj.material.dispose();
    }
  });
}

function pseudoRand(seed) {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export class FarmRenderer3D {
  constructor(canvas, engine, options = {}) {
    this.canvas = canvas;
    this.engine = engine;
    this.overlayEl = options.overlayEl || null;
    this.avatar = options.avatar === 'human' ? 'human' : 'ai_farmer';
    this.onHoverTile = options.onHoverTile || null;
    this.onCompassChange = options.onCompassChange || null;
    this.onFollowChange = options.onFollowChange || null;

    this.time = 0;
    this.builtSize = -1;
    this.builtCampLevel = -1;
    this.cameraMode = 'pan';
    this.followWorker = false;
    this.reducedMotion = false;
    this.visualChangeAt = 0;
    this._lastAzimuthDeg = null;

    // Merchant live speech & wave animation
    this.merchantSpeech = '';
    this.merchantSpeechUntil = 0;
    this.merchantWaveUntil = 0;
    this.merchantNpc = null;
    this.merchantArmR = null;
    this.conversationMode = false;

    this.workerVis = {
      fromX: engine.worker.x,
      fromY: engine.worker.y,
      toX: engine.worker.x,
      toY: engine.worker.y,
      moveStart: 0,
      moveDuration: 0.18,
      wrapped: false,
      actionType: null,
      actionStart: 0,
      actionDuration: 0.25,
      x: engine.worker.x,
      y: engine.worker.y,
      yaw: facingToYaw(engine.worker.facing),
    };

    this.cameraTween = null;
    this.keysHeld = new Set();
    this.hoveredTile = null;
    this.particles = [];
    this.ripples = [];
    this.popups = [];
    this.clouds = [];
    this.smokePuffs = [];
    this.flameCones = [];
    this.campfireLight = null;
    this.windmillBlades = null;

    this.tileRecords = new Map();
    this.hitMeshes = [];
    this.megaGroup = new THREE.Group();
    this.particleGroup = new THREE.Group();
    this.rippleGroup = new THREE.Group();
    this.worldGroup = new THREE.Group();
    this.tilesGroup = new THREE.Group();
    this.campGroup = new THREE.Group();
    this.marketGroup = new THREE.Group();
    this.cloudsGroup = new THREE.Group();

    this._raycaster = new THREE.Raycaster();
    this._pointerNdc = new THREE.Vector2();
    this._projVec = new THREE.Vector3();
    this._panFwd = new THREE.Vector3();
    this._panRight = new THREE.Vector3();

    this._initThree();
    this._initSharedMaterials();
    this._buildWorker();
    this._buildHoverCursor();
    this._buildClouds();

    this.scene.add(this.worldGroup);
    this.scene.add(this.tilesGroup);
    this.scene.add(this.campGroup);
    this.scene.add(this.marketGroup);
    this.scene.add(this.megaGroup);
    this.scene.add(this.workerRoot);
    this.scene.add(this.hoverMesh);
    this.scene.add(this.particleGroup);
    this.scene.add(this.rippleGroup);
    this.scene.add(this.cloudsGroup);
    this.stageMarkers = new THREE.Group();
    this.scene.add(this.stageMarkers);

    this._rebuildWorld();
    this._buildMarketStall();
    this._syncCampLandmark();
    this._syncTilesAndCrops(true);
    this.resetCamera(true);

    this._bindEvents();
    this._setupResizeObserver();
  }

  _initThree() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xc8e7f7);
    this.scene.fog = new THREE.Fog(0xd4edf7, 30, 74);

    this.camera = new THREE.PerspectiveCamera(40, 1.33, 0.2, 160);
    this.camera.position.set(6.4, 9.2, 12.0);

    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.screenSpacePanning = false;
    this.controls.minDistance = 6.0;
    this.controls.maxDistance = 36;
    this.controls.minPolarAngle = 0.28;
    this.controls.maxPolarAngle = 1.24;
    this.controls.panSpeed = 1.05;
    this.controls.rotateSpeed = 0.72;
    this.controls.zoomSpeed = 0.9;
    this.controls.mouseButtons = {
      LEFT: THREE.MOUSE.PAN,
      MIDDLE: THREE.MOUSE.DOLLY,
      RIGHT: THREE.MOUSE.ROTATE,
    };
    this.controls.touches = {
      ONE: THREE.TOUCH.PAN,
      TWO: THREE.TOUCH.DOLLY_ROTATE,
    };

    this.controls.addEventListener('start', () => {
      this.cameraTween = null;
      if (this.followWorker) {
        this.followWorker = false;
        this.onFollowChange?.(false);
      }
      this.canvas.classList.add('grabbing');
    });
    this.controls.addEventListener('end', () => {
      this.canvas.classList.remove('grabbing');
    });

    const hemi = new THREE.HemisphereLight(0xc2e6ff, 0x5d8848, 0.98);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff4d6, 2.2);
    sun.position.set(16, 26, 14);
    sun.castShadow = true;
    sun.shadow.mapSize.width = 2048;
    sun.shadow.mapSize.height = 2048;
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 75;
    sun.shadow.camera.left = -15;
    sun.shadow.camera.right = 15;
    sun.shadow.camera.top = 15;
    sun.shadow.camera.bottom = -15;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.03;
    this.scene.add(sun);

    const fill = new THREE.DirectionalLight(0xd6eeff, 0.48);
    fill.position.set(-14, 12, -14);
    this.scene.add(fill);
  }

  _initSharedMaterials() {
    this.mat = {
      meadowA: new THREE.MeshStandardMaterial({ color: 0x84c260, roughness: 0.9, flatShading: true }),
      meadowB: new THREE.MeshStandardMaterial({ color: 0x77b754, roughness: 0.9, flatShading: true }),
      forestGround: new THREE.MeshStandardMaterial({ color: 0x467440, roughness: 0.95, flatShading: true }),
      campStone: new THREE.MeshStandardMaterial({ color: 0xd8cbb2, roughness: 0.92, flatShading: true }),
      marketPad: new THREE.MeshStandardMaterial({ color: 0xe3d6bd, roughness: 0.9, flatShading: true }),
      earthLip: new THREE.MeshStandardMaterial({ color: 0x7b5636, roughness: 0.95, flatShading: true }),
      woodFence: new THREE.MeshStandardMaterial({ color: 0xa47448, roughness: 0.85, flatShading: true }),
      woodDark: new THREE.MeshStandardMaterial({ color: 0x6f482a, roughness: 0.9, flatShading: true }),
      woodLight: new THREE.MeshStandardMaterial({ color: 0xd1a36e, roughness: 0.86, flatShading: true }),
      pineDark: new THREE.MeshStandardMaterial({ color: 0x26592f, roughness: 0.88, flatShading: true }),
      pineMid: new THREE.MeshStandardMaterial({ color: 0x35783d, roughness: 0.85, flatShading: true }),
      pineBright: new THREE.MeshStandardMaterial({ color: 0x4b9449, roughness: 0.84, flatShading: true }),
      wheatGold: new THREE.MeshStandardMaterial({ color: 0xf1c74d, roughness: 0.72, flatShading: true }),
      wheatStalk: new THREE.MeshStandardMaterial({ color: 0x8ab548, roughness: 0.85, flatShading: true }),
      carrotOrange: new THREE.MeshStandardMaterial({ color: 0xf07824, roughness: 0.65, flatShading: true }),
      leafGreen: new THREE.MeshStandardMaterial({ color: 0x409142, roughness: 0.8, flatShading: true }),
      berryRed: new THREE.MeshStandardMaterial({ color: 0xd84c35, roughness: 0.55, flatShading: true }),
      pumpkinOrange: new THREE.MeshStandardMaterial({ color: 0xe66a1e, roughness: 0.62, flatShading: true }),
      pumpkinDark: new THREE.MeshStandardMaterial({ color: 0xc24c14, roughness: 0.66, flatShading: true }),
      pumpkinDead: new THREE.MeshStandardMaterial({ color: 0x68594d, roughness: 0.95, flatShading: true }),
      sunflowerGold: new THREE.MeshStandardMaterial({ color: 0xf8c82e, roughness: 0.58, flatShading: true }),
      sunflowerCenter: new THREE.MeshStandardMaterial({ color: 0x57361c, roughness: 0.9, flatShading: true }),
      waterSurface: new THREE.MeshStandardMaterial({
        color: 0x3096cc,
        roughness: 0.18,
        metalness: 0.08,
        transparent: true,
        opacity: 0.86,
        flatShading: true,
      }),
      riverBed: new THREE.MeshStandardMaterial({ color: 0x2a6988, roughness: 0.95, flatShading: true }),
      rock: new THREE.MeshStandardMaterial({ color: 0x9aa09a, roughness: 0.92, flatShading: true }),
      road: new THREE.MeshStandardMaterial({ color: 0xc9b086, roughness: 0.96, flatShading: true }),
      terracotta: new THREE.MeshStandardMaterial({ color: 0xc85a32, roughness: 0.72, flatShading: true }),
      cream: new THREE.MeshStandardMaterial({ color: 0xf6eedf, roughness: 0.8, flatShading: true }),
      stoneWall: new THREE.MeshStandardMaterial({ color: 0xd7d1c5, roughness: 0.88, flatShading: true }),
      metalGrey: new THREE.MeshStandardMaterial({ color: 0xa2b0b5, roughness: 0.42, metalness: 0.45, flatShading: true }),
      robotShell: new THREE.MeshStandardMaterial({ color: 0xf4f2ec, roughness: 0.32, metalness: 0.18, flatShading: true }),
      visorDark: new THREE.MeshStandardMaterial({ color: 0x1b2930, roughness: 0.18, metalness: 0.35 }),
      cyanGlow: new THREE.MeshStandardMaterial({
        color: 0x62f2ff,
        emissive: 0x22d5ee,
        emissiveIntensity: 1.15,
        roughness: 0.2,
      }),
      overalls: new THREE.MeshStandardMaterial({ color: 0x33638d, roughness: 0.72, flatShading: true }),
      goldCoin: new THREE.MeshStandardMaterial({
        color: 0xf8ca3a,
        emissive: 0xc98a12,
        emissiveIntensity: 0.35,
        roughness: 0.28,
        metalness: 0.65,
      }),
      windowGlow: new THREE.MeshStandardMaterial({ color: 0xffe485, emissive: 0xffb838, emissiveIntensity: 0.85, roughness: 0.3 }),
      lilyPad: new THREE.MeshStandardMaterial({ color: 0x4ca351, roughness: 0.75, flatShading: true }),
      cloud: new THREE.MeshStandardMaterial({ color: 0xfdfcf8, roughness: 0.95, transparent: true, opacity: 0.92, flatShading: true }),
      hatStraw: new THREE.MeshStandardMaterial({ color: 0xe6b84c, roughness: 0.82, flatShading: true }),
    };
  }

  tileToWorld(tx, ty) {
    const half = (this.engine.size - 1) * TILE_STEP * 0.5;
    return {
      wx: tx * TILE_STEP - half,
      wz: -ty * TILE_STEP + half,
    };
  }

  _buildAxeTool() {
    const g = new THREE.Group();
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.72, 6), this.mat.woodDark);
    handle.position.y = 0.25;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.26), this.mat.metalGrey);
    head.position.set(0, 0.56, 0.09);
    g.add(handle, head);
    return g;
  }

  _buildHoeTool() {
    const g = new THREE.Group();
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.74, 6), this.mat.woodDark);
    handle.position.y = 0.26;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.05), this.mat.metalGrey);
    blade.position.set(0, 0.62, 0.11);
    blade.rotation.x = 0.85;
    g.add(handle, blade);
    return g;
  }

  _buildSickleTool() {
    const g = new THREE.Group();
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.34, 6), this.mat.woodDark);
    handle.position.y = 0.14;
    const blade = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.028, 6, 12, Math.PI * 1.1), this.mat.metalGrey);
    blade.position.set(0, 0.35, 0.1);
    blade.rotation.y = Math.PI / 2;
    g.add(handle, blade);
    return g;
  }

  _buildBucketTool() {
    const g = new THREE.Group();
    const tub = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.11, 0.24, 10), this.mat.waterSurface);
    tub.position.y = 0.12;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.02, 6, 10), this.mat.metalGrey);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.24;
    g.add(tub, rim);
    return g;
  }

  _buildCarryModels() {
    const wood = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.44, 7), this.mat.woodDark);
      log.rotation.z = Math.PI / 2;
      log.position.set(0, i === 2 ? 0.12 : 0, i === 0 ? -0.07 : i === 1 ? 0.07 : 0);
      wood.add(log);
    }

    const water = new THREE.Group();
    water.add(new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.12, 0.26, 9), this.mat.waterSurface));

    const wheat = new THREE.Group();
    wheat.add(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.22), this.mat.woodLight));
    const grain = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), this.mat.wheatGold);
    grain.position.set(0, 0.13, 0);
    wheat.add(grain);

    const carrot = new THREE.Group();
    carrot.add(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.22), this.mat.woodLight));
    const c1 = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.24, 7), this.mat.carrotOrange);
    c1.position.set(-0.06, 0.16, 0);
    const c2 = c1.clone();
    c2.position.set(0.07, 0.15, 0.03);
    carrot.add(c1, c2);

    const pumpkin = new THREE.Group();
    pumpkin.add(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.16, 0.26), this.mat.woodLight));
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 7), this.mat.pumpkinOrange);
    p.position.y = 0.15;
    pumpkin.add(p);

    const coins = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.05, 10), this.mat.goldCoin);
      coin.position.set((i - 1) * 0.09, i * 0.06 + 0.06, 0);
      coins.add(coin);
    }

    return {
      [Items.Wood]: wood,
      [Items.Water]: water,
      [Items.Wheat]: wheat,
      [Items.Carrot]: carrot,
      [Items.Pumpkin]: pumpkin,
      [Items.Coins]: coins,
      [Items.Power]: coins,
      [Items.Food]: wheat,
    };
  }

  _buildWorker() {
    this.workerRoot = new THREE.Group();

    // --- 1. FLOATING AI FARMER ROBOT (Default hero!) ---
    const ai = new THREE.Group();

    // Hover thruster base & glowing cyan ring
    const thrusterBase = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.16, 0.18, 12), this.mat.metalGrey);
    thrusterBase.position.y = 0.28;
    thrusterBase.castShadow = true;
    ai.add(thrusterBase);

    this.hoverRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.34, 0.045, 8, 22),
      this.mat.cyanGlow
    );
    this.hoverRing.rotation.x = Math.PI / 2;
    this.hoverRing.position.y = 0.14;
    ai.add(this.hoverRing);

    this.hoverDisc = new THREE.Mesh(
      new THREE.CircleGeometry(0.38, 18),
      new THREE.MeshBasicMaterial({ color: 0x52efff, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false })
    );
    this.hoverDisc.rotation.x = -Math.PI / 2;
    this.hoverDisc.position.y = 0.04;
    ai.add(this.hoverDisc);

    // Rounded cream robot torso + denim overalls chest panel
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.48, 0.4), this.mat.robotShell);
    torso.position.y = 0.6;
    torso.castShadow = true;
    ai.add(torso);

    const bib = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.34, 0.42), this.mat.overalls);
    bib.position.y = 0.54;
    bib.castShadow = true;
    ai.add(bib);

    // Brass rivets on overalls
    for (const bx of [-0.14, 0.14]) {
      const btn = new THREE.Mesh(new THREE.SphereGeometry(0.036, 6, 5), this.mat.goldCoin);
      btn.position.set(bx, 0.64, 0.215);
      ai.add(btn);
    }

    // Floating rounded robot head + dark visor + glowing cyan LED eyes
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.44, 0.48), this.mat.robotShell);
    head.position.y = 1.09;
    head.castShadow = true;
    ai.add(head);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.26, 0.08), this.mat.visorDark);
    visor.position.set(0, 1.09, 0.22);
    ai.add(visor);

    this.aiEyeL = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), this.mat.cyanGlow);
    this.aiEyeL.position.set(-0.125, 1.1, 0.262);
    this.aiEyeL.scale.set(1, 0.85, 0.5);
    this.aiEyeR = this.aiEyeL.clone();
    this.aiEyeR.position.x = 0.125;
    ai.add(this.aiEyeL, this.aiEyeR);

    // Iconic woven straw farmer sunhat with terracotta ribbon on the robot!
    const aiBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.58, 0.075, 18), this.mat.hatStraw);
    aiBrim.position.y = 1.32;
    aiBrim.castShadow = true;
    const aiCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.35, 0.24, 16), this.mat.hatStraw);
    aiCrown.position.y = 1.46;
    aiCrown.castShadow = true;
    const aiRibbon = new THREE.Mesh(new THREE.CylinderGeometry(0.355, 0.358, 0.07, 16), this.mat.terracotta);
    aiRibbon.position.y = 1.38;
    ai.add(aiBrim, aiCrown, aiRibbon);

    // Sprouting green antenna poking up from the side of the hat
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.26, 6), this.mat.metalGrey);
    stem.position.set(0.32, 1.42, 0);
    stem.rotation.z = -0.3;
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.08, 7, 5), this.mat.leafGreen);
    leaf.position.set(0.38, 1.54, 0);
    leaf.scale.set(1.3, 0.55, 0.7);
    ai.add(stem, leaf);

    // Floating articulated robot hands
    const makeBotHand = (ox) => {
      const pivot = new THREE.Group();
      pivot.position.set(ox, 0.68, 0.04);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 8), this.mat.robotShell);
      hand.castShadow = true;
      const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.025, 6, 12), this.mat.cyanGlow);
      cuff.rotation.x = Math.PI / 2;
      cuff.position.y = 0.06;
      pivot.add(hand, cuff);
      return pivot;
    };
    this.aiHandL = makeBotHand(-0.44);
    this.aiHandR = makeBotHand(0.44);
    ai.add(this.aiHandL, this.aiHandR);

    this.aiToolGroup = new THREE.Group();
    this.aiToolGroup.position.set(0, -0.05, 0.14);
    this.aiToolGroup.rotation.x = 0.5;
    this.aiHandR.add(this.aiToolGroup);

    this.aiTools = {
      axe: this._buildAxeTool(),
      hoe: this._buildHoeTool(),
      sickle: this._buildSickleTool(),
      bucket: this._buildBucketTool(),
    };
    Object.values(this.aiTools).forEach((t) => {
      t.visible = false;
      this.aiToolGroup.add(t);
    });

    // Hovering woven crop basket behind the AI Farmer
    this.aiBasketGroup = new THREE.Group();
    this.aiBasketGroup.position.set(0, 0.64, -0.36);
    const basketShell = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.24, 0.24), this.mat.woodLight);
    basketShell.castShadow = true;
    this.aiBasketGroup.add(basketShell);
    this.aiCarryModels = this._buildCarryModels();
    Object.values(this.aiCarryModels).forEach((m) => {
      m.visible = false;
      m.position.y = 0.12;
      this.aiBasketGroup.add(m);
    });
    ai.add(this.aiBasketGroup);

    // Translucent work beam cone beneath the hovering AI Farmer
    this.aiBeam = new THREE.Mesh(
      new THREE.ConeGeometry(0.55, 0.85, 14, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xffe478, transparent: true, opacity: 0.26, side: THREE.DoubleSide, depthWrite: false })
    );
    this.aiBeam.position.y = 0.05;
    this.aiBeam.visible = false;
    ai.add(this.aiBeam);

    this.aiFarmerMesh = ai;
    this.workerRoot.add(ai);

    // --- 2. Optional Human Farmer Skin ---
    const farmer = new THREE.Group();
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xf4cfa9, roughness: 0.78, flatShading: true });

    const makeLeg = (ox) => {
      const pivot = new THREE.Group();
      pivot.position.set(ox, 0.34, 0);
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.28, 0.18), this.mat.overalls);
      leg.position.y = -0.14;
      leg.castShadow = true;
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.11, 0.26), this.mat.woodDark);
      boot.position.set(0, -0.28, 0.04);
      boot.castShadow = true;
      pivot.add(leg, boot);
      return pivot;
    };
    this.legL = makeLeg(-0.14);
    this.legR = makeLeg(0.14);
    farmer.add(this.legL, this.legR);

    const hTorso = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.34), this.mat.overalls);
    hTorso.position.y = 0.56;
    hTorso.castShadow = true;
    const hChest = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.2, 0.35), this.mat.cream);
    hChest.position.y = 0.72;
    farmer.add(hTorso, hChest);

    const makeArm = (ox) => {
      const pivot = new THREE.Group();
      pivot.position.set(ox, 0.74, 0);
      const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.36, 0.15), this.mat.cream);
      sleeve.position.y = -0.16;
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 6), skinMat);
      hand.position.y = -0.35;
      pivot.add(sleeve, hand);
      return pivot;
    };
    this.armL = makeArm(-0.34);
    this.armR = makeArm(0.34);
    farmer.add(this.armL, this.armR);

    this.humanToolGroup = new THREE.Group();
    this.humanToolGroup.position.set(0, -0.32, 0.1);
    this.humanToolGroup.rotation.x = 0.4;
    this.armR.add(this.humanToolGroup);

    this.humanTools = {
      axe: this._buildAxeTool(),
      hoe: this._buildHoeTool(),
      sickle: this._buildSickleTool(),
      bucket: this._buildBucketTool(),
    };
    Object.values(this.humanTools).forEach((t) => {
      t.visible = false;
      this.humanToolGroup.add(t);
    });

    const hHead = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), skinMat);
    hHead.position.y = 1.04;
    hHead.castShadow = true;
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x221f1c, roughness: 0.4 });
    const eL = new THREE.Mesh(new THREE.SphereGeometry(0.036, 6, 5), eyeMat);
    eL.position.set(-0.095, 1.05, 0.245);
    const eR = eL.clone();
    eR.position.x = 0.095;
    const hBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.49, 0.51, 0.07, 16), this.mat.hatStraw);
    hBrim.position.y = 1.24;
    const hCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.22, 14), this.mat.hatStraw);
    hCrown.position.y = 1.36;
    const hRib = new THREE.Mesh(new THREE.CylinderGeometry(0.305, 0.308, 0.065, 14), this.mat.terracotta);
    hRib.position.y = 1.29;
    farmer.add(hHead, eL, eR, hBrim, hCrown, hRib);

    this.humanCarryGroup = new THREE.Group();
    this.humanCarryGroup.position.set(0, 0.62, -0.28);
    farmer.add(this.humanCarryGroup);
    this.humanCarryModels = this._buildCarryModels();
    Object.values(this.humanCarryModels).forEach((m) => {
      m.visible = false;
      this.humanCarryGroup.add(m);
    });

    this.farmerMesh = farmer;
    this.workerRoot.add(farmer);

    this.setAvatar(this.avatar);
  }

  _buildMarketStall() {
    while (this.marketGroup.children.length) {
      disposeObject3D(this.marketGroup.children.pop());
    }

    const { wx, wz } = this.tileToWorld(1, 0);
    this.marketGroup.position.set(wx, 0, wz);

    // Stall wooden counter
    const counter = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.54, 0.58), this.mat.woodLight);
    counter.position.set(0, 0.27, 0.28);
    counter.castShadow = true;
    counter.receiveShadow = true;
    this.marketGroup.add(counter);

    const topBoard = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.08, 0.66), this.mat.woodDark);
    topBoard.position.set(0, 0.56, 0.28);
    topBoard.castShadow = true;
    this.marketGroup.add(topBoard);

    // 4 Corner posts
    for (const [px, pz] of [[-0.64, -0.44], [0.64, -0.44], [-0.64, 0.52], [0.64, 0.52]]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.38, 0.1), this.mat.woodDark);
      post.position.set(px, 0.69, pz);
      post.castShadow = true;
      this.marketGroup.add(post);
    }

    // Striped terracotta-and-cream awning
    for (let i = 0; i < 5; i++) {
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.1, 1.34),
        i % 2 === 0 ? this.mat.terracotta : this.mat.cream
      );
      stripe.position.set(-0.64 + i * 0.32, 1.4, 0.06);
      stripe.rotation.x = 0.22;
      stripe.castShadow = true;
      this.marketGroup.add(stripe);
    }

    // Display crate of orange carrots & seed sacks on counter
    const crate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.3), this.mat.woodFence);
    crate.position.set(-0.36, 0.66, 0.28);
    this.marketGroup.add(crate);
    for (let i = 0; i < 3; i++) {
      const carrot = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.18, 6), this.mat.carrotOrange);
      carrot.position.set(-0.46 + i * 0.1, 0.77, 0.28);
      this.marketGroup.add(carrot);
    }
    const sack1 = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), this.mat.wheatGold);
    sack1.position.set(0.36, 0.7, 0.26);
    sack1.scale.set(1, 1.2, 0.9);
    const coinDish = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.06, 10), this.mat.goldCoin);
    coinDish.position.set(0.05, 0.63, 0.32);
    this.marketGroup.add(sack1, coinDish);

    // Friendly 3D Merchant NPC behind counter
    const npc = new THREE.Group();
    npc.position.set(0, 0.12, -0.2);

    const apron = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.56, 0.28), this.mat.terracotta);
    apron.position.y = 0.48;
    apron.castShadow = true;
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0xf4cfa9, roughness: 0.78, flatShading: true })
    );
    head.position.y = 0.92;
    head.castShadow = true;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.14, 12), this.mat.pineMid);
    cap.position.y = 1.09;
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x221f1c });
    const eL = new THREE.Mesh(new THREE.SphereGeometry(0.028, 6, 5), eyeMat);
    eL.position.set(-0.075, 0.93, 0.195);
    const eR = eL.clone();
    eR.position.x = 0.075;

    const armR = new THREE.Group();
    armR.position.set(0.28, 0.66, 0);
    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.32, 0.12), this.mat.cream);
    sleeve.position.y = -0.14;
    armR.add(sleeve);

    npc.add(apron, head, cap, eL, eR, armR);
    this.marketGroup.add(npc);
    this.merchantNpc = npc;
    this.merchantArmR = armR;
  }

  showMerchantSpeech(text) {
    this.merchantSpeech = String(text || '').slice(0, 56);
    this.merchantSpeechUntil = this.time + 4.0;
    this.merchantWaveUntil = this.time + 1.8;
  }

  setConversationMode(active) {
    if (this.conversationMode === active) return;
    this.conversationMode = active;
    this.setAvatar(active ? 'human' : 'ai_farmer');
    this.controls.enabled = !active;
    this.controls.minDistance = active ? 2 : 6;
    this.followWorker = false;
    for (const group of [this.worldGroup, this.tilesGroup, this.campGroup, this.megaGroup,
      this.particleGroup, this.rippleGroup, this.cloudsGroup]) group.visible = !active;
    this.hoveredTile = null;
    this.hoverMesh.visible = false;
    this.onHoverTile?.(null);
    this.marketGroup.children.forEach((child) => { child.visible = !active || child === this.merchantNpc; });
    this.farmerMesh.position.x = active ? -0.8 : 0;
    this.merchantNpc.position.x = active ? 0.8 : 0;
    this.merchantNpc.scale.setScalar(active ? 1.2 : 1);
    this.scene.background.set(active ? 0xe9d6b7 : 0xc8e7f7);
    if (active) {
      const { wx, wz } = this.tileToWorld(1, 0);
      this.cameraTween = null;
      this.controls.target.set(wx, 1.05, wz);
      this.camera.position.set(wx, 1.7, wz + 3.5);
      this.controls.update();
    } else {
      this.resetCamera(true);
    }
  }

  _buildHoverCursor() {
    const geo = new THREE.EdgesGeometry(new THREE.BoxGeometry(TILE_TOP_W + 0.06, 0.12, TILE_TOP_W + 0.06));
    const mat = new THREE.LineBasicMaterial({ color: 0xfff9e2, linewidth: 2 });
    this.hoverMesh = new THREE.LineSegments(geo, mat);
    this.hoverMesh.visible = false;
  }

  _buildClouds() {
    for (let i = 0; i < 8; i++) {
      const c = new THREE.Group();
      const puffs = 3 + (i % 3);
      for (let p = 0; p < puffs; p++) {
        const r = 1.0 + pseudoRand(i * 11 + p) * 0.85;
        const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), this.mat.cloud);
        m.position.set((p - 1) * 1.15, pseudoRand(i * 7 + p) * 0.4, (p % 2) * 0.45);
        m.scale.set(1.25, 0.62, 0.95);
        c.add(m);
      }
      c.position.set((pseudoRand(i * 19) - 0.5) * 48, 13.5 + pseudoRand(i * 29) * 4.5, (pseudoRand(i * 23) - 0.5) * 44);
      this.clouds.push({ group: c, speed: 0.32 + pseudoRand(i * 31) * 0.35 });
      this.cloudsGroup.add(c);
    }
  }

  _rebuildWorld() {
    while (this.worldGroup.children.length) disposeObject3D(this.worldGroup.children.pop());
    while (this.tilesGroup.children.length) disposeObject3D(this.tilesGroup.children.pop());
    this.tileRecords.clear();
    this.hitMeshes = [];

    const n = this.engine.size;
    this.builtSize = n;
    const boardSpan = n * TILE_STEP;
    const halfSpan = boardSpan * 0.5;
    const riverX = halfSpan - TILE_STEP * 0.5;

    // 1. Subdivided rolling Town Star meadow terrain
    const terrainGeo = new THREE.PlaneGeometry(76, 76, 42, 42);
    terrainGeo.rotateX(-Math.PI / 2);
    const pos = terrainGeo.attributes.position;
    const colors = [];
    const flatColor = new THREE.Color(0x90cb6b);
    const hillColor = new THREE.Color(0x73b256);
    const peakColor = new THREE.Color(0x63a04b);

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const dx = Math.max(0, Math.abs(x) - (halfSpan + 1.8));
      const dz = Math.max(0, Math.abs(z) - (halfSpan + 1.8));
      const distOut = Math.hypot(dx, dz);
      const nearRiver = Math.abs(x - riverX) < 1.9;

      let h = -0.18;
      if (!nearRiver && distOut > 0) {
        const wave = Math.sin(x * 0.21) * Math.cos(z * 0.19) * 1.45 + Math.sin((x + z) * 0.11) * 1.1;
        h = -0.18 + Math.min(5.8, Math.pow(distOut * 0.19, 1.35)) + Math.max(0, wave * Math.min(1, distOut / 6));
      } else if (nearRiver && distOut > 0) {
        h = -0.62;
      }

      pos.setY(i, h);
      const t = clamp((h + 0.18) / 4.2, 0, 1);
      const c = t < 0.5 ? flatColor.clone().lerp(hillColor, t * 2) : hillColor.clone().lerp(peakColor, (t - 0.5) * 2);
      colors.push(c.r, c.g, c.b);
    }
    terrainGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    terrainGeo.computeVertexNormals();

    const terrain = new THREE.Mesh(
      terrainGeo,
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94, flatShading: true })
    );
    terrain.receiveShadow = true;
    this.worldGroup.add(terrain);

    // 2. Continuous animated River ribbon running North/South past east edge
    const extBed = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.2, 76), this.mat.riverBed);
    extBed.position.set(riverX, -0.58, 0);
    this.worldGroup.add(extBed);

    this.riverRibbon = new THREE.Mesh(new THREE.PlaneGeometry(2.25, 76, 4, 24), this.mat.waterSurface);
    this.riverRibbon.rotation.x = -Math.PI / 2;
    this.riverRibbon.position.set(riverX, WATER_LEVEL - 0.02, 0);
    this.riverRibbon.receiveShadow = true;
    this.worldGroup.add(this.riverRibbon);

    // 3. Dirt country road leading South from Camp/Market
    const campPos = this.tileToWorld(0, 0);
    const roadMesh = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.06, 12), this.mat.road);
    roadMesh.position.set(campPos.wx + 0.9, -0.15, campPos.wz + 5.8);
    roadMesh.rotation.y = 0.08;
    roadMesh.receiveShadow = true;
    this.worldGroup.add(roadMesh);

    // 4. Warm earth raised border plinth strictly beneath playable LAND columns (never covers East River!)
    const landSpan = (n - 1) * TILE_STEP;
    const basePlinth = new THREE.Mesh(
      new THREE.BoxGeometry(landSpan + 0.28, 0.34, boardSpan + 0.44),
      this.mat.earthLip
    );
    basePlinth.position.set(-TILE_STEP * 0.5 - 0.14, -0.2, 0);
    basePlinth.receiveShadow = true;
    this.worldGroup.add(basePlinth);

    const bankWall = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, boardSpan + 0.2), this.mat.earthLip);
    bankWall.position.set(riverX - TILE_STEP * 0.5, -0.21, 0);
    bankWall.receiveShadow = true;
    this.worldGroup.add(bankWall);

    // 5. Wooden split-rail fence around playable homestead (open gate by Camp & Market)
    const fPad = halfSpan + 0.32;
    const buildFenceEdge = (x1, z1, x2, z2, skipGate = false) => {
      const length = Math.hypot(x2 - x1, z2 - z1);
      const count = Math.max(2, Math.round(length / TILE_STEP));
      for (let i = 0; i <= count; i++) {
        const t = i / count;
        const px = x1 + (x2 - x1) * t;
        const pz = z1 + (z2 - z1) * t;
        if (skipGate && px < -halfSpan + TILE_STEP * 2.0) continue;
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.56, 0.14), this.mat.woodDark);
        post.position.set(px, 0.22, pz);
        post.castShadow = true;
        this.worldGroup.add(post);

        if (i < count) {
          const nx = x1 + (x2 - x1) * ((i + 1) / count);
          const nz = z1 + (z2 - z1) * ((i + 1) / count);
          if (skipGate && nx < -halfSpan + TILE_STEP * 2.0) continue;
          const midX = (px + nx) / 2;
          const midZ = (pz + nz) / 2;
          const segLen = Math.hypot(nx - px, nz - pz);
          const ang = Math.atan2(nz - pz, nx - px);
          for (const ry of [0.18, 0.38]) {
            const rail = new THREE.Mesh(new THREE.BoxGeometry(segLen, 0.08, 0.08), this.mat.woodFence);
            rail.position.set(midX, ry, midZ);
            rail.rotation.y = -ang;
            rail.castShadow = true;
            this.worldGroup.add(rail);
          }
        }
      }
    };
    buildFenceEdge(-fPad, -fPad, fPad, -fPad);
    buildFenceEdge(-fPad, fPad, fPad, fPad, true);
    buildFenceEdge(-fPad, -fPad, -fPad, fPad);
    buildFenceEdge(fPad + 0.08, -fPad, fPad + 0.08, fPad);

    // 6. Outer low-poly pine clusters & boulders
    for (let i = 0; i < 48; i++) {
      const ang = (i / 48) * Math.PI * 2 + pseudoRand(i * 13) * 0.15;
      const dist = halfSpan + 3.2 + pseudoRand(i * 17) * 14;
      const sx = Math.cos(ang) * dist;
      const sz = Math.sin(ang) * dist;
      if (Math.abs(sx - riverX) < 2.2) continue;
      if (Math.abs(sx - (campPos.wx + 1)) < 3.0 && sz > halfSpan) continue;

      const dx = Math.max(0, Math.abs(sx) - (halfSpan + 1.8));
      const dz = Math.max(0, Math.abs(sz) - (halfSpan + 1.8));
      const dOut = Math.hypot(dx, dz);
      const wave = Math.sin(sx * 0.21) * Math.cos(sz * 0.19) * 1.45 + Math.sin((sx + sz) * 0.11) * 1.1;
      const groundY = -0.18 + Math.min(5.8, Math.pow(dOut * 0.19, 1.35)) + Math.max(0, wave * Math.min(1, dOut / 6));

      if (i % 6 === 0) {
        const rock = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.45 + pseudoRand(i * 3) * 0.45, 0),
          this.mat.rock
        );
        rock.position.set(sx, groundY + 0.18, sz);
        rock.scale.set(1.2, 0.72, 1.0);
        rock.castShadow = true;
        rock.receiveShadow = true;
        this.worldGroup.add(rock);
      } else {
        const pine = this._createPineMesh(0.75 + pseudoRand(i * 5) * 0.65);
        pine.position.set(sx, groundY, sz);
        pine.rotation.y = pseudoRand(i * 9) * Math.PI * 2;
        this.worldGroup.add(pine);
      }
    }

    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const key = `${x},${y}`;
        const { wx, wz } = this.tileToWorld(x, y);
        const group = new THREE.Group();
        group.position.set(wx, 0, wz);
        this.tilesGroup.add(group);
        this.tileRecords.set(key, {
          x,
          y,
          key,
          group,
          groundType: null,
          soilMeshes: [],
          waterMesh: null,
          hitMesh: null,
          cropGroup: null,
          cropKey: '',
          petals: 0,
        });
      }
    }
  }

  _createPineMesh(scale = 1) {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * scale, 0.19 * scale, 0.75 * scale, 7), this.mat.woodDark);
    trunk.position.y = 0.37 * scale;
    trunk.castShadow = true;
    g.add(trunk);

    for (const t of [
      { r: 0.72, h: 0.92, y: 0.88, mat: this.mat.pineDark },
      { r: 0.56, h: 0.82, y: 1.38, mat: this.mat.pineMid },
      { r: 0.38, h: 0.7, y: 1.82, mat: this.mat.pineBright },
    ]) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(t.r * scale, t.h * scale, 7), t.mat);
      cone.position.y = t.y * scale;
      cone.castShadow = true;
      cone.receiveShadow = true;
      g.add(cone);
    }
    return g;
  }

  _syncCampLandmark() {
    const level = this.engine.getCampLevel();
    if (level === this.builtCampLevel && this.builtSize === this.engine.size) return;
    this.builtCampLevel = level;

    while (this.campGroup.children.length) disposeObject3D(this.campGroup.children.pop());
    this.flameCones = [];
    this.smokePuffs = [];
    this.campfireLight = null;
    this.windmillBlades = null;

    const { wx, wz } = this.tileToWorld(0, 0);
    this.campGroup.position.set(wx, 0, wz);

    if (level === 1) {
      const tent = new THREE.Mesh(new THREE.ConeGeometry(0.68, 0.95, 4), this.mat.terracotta);
      tent.position.set(-0.24, 0.48, -0.18);
      tent.rotation.y = Math.PI / 4;
      tent.castShadow = true;
      const flap = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.48, 3), this.mat.cream);
      flap.position.set(-0.18, 0.24, 0.16);
      flap.rotation.y = 0.2;
      this.campGroup.add(tent, flap);

      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.08, 0), this.mat.rock);
        st.position.set(0.45 + Math.cos(a) * 0.2, 0.05, 0.34 + Math.sin(a) * 0.2);
        this.campGroup.add(st);
      }
      const flame1 = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.34, 6), new THREE.MeshBasicMaterial({ color: 0xf47a22 }));
      flame1.position.set(0.45, 0.2, 0.34);
      const flame2 = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.24, 6), new THREE.MeshBasicMaterial({ color: 0xffe066 }));
      flame2.position.set(0.45, 0.18, 0.34);
      this.campGroup.add(flame1, flame2);
      this.flameCones.push(flame1, flame2);

      const light = new THREE.PointLight(0xffa43c, 1.8, 5.5);
      light.position.set(0.45, 0.65, 0.34);
      this.campGroup.add(light);
      this.campfireLight = light;
    } else if (level === 2) {
      const walls = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.72, 0.96), this.mat.woodFence);
      walls.position.set(-0.08, 0.36, -0.08);
      walls.castShadow = true;
      walls.receiveShadow = true;
      const roof = new THREE.Mesh(new THREE.ConeGeometry(0.95, 0.68, 4), this.mat.terracotta);
      roof.position.set(-0.08, 1.04, -0.08);
      roof.rotation.y = Math.PI / 4;
      roof.scale.set(1.12, 1, 0.96);
      roof.castShadow = true;
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.42, 0.06), this.mat.woodDark);
      door.position.set(-0.26, 0.22, 0.41);
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.06), this.mat.windowGlow);
      win.position.set(0.18, 0.38, 0.41);
      const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.48, 0.2), this.mat.stoneWall);
      chimney.position.set(0.26, 1.15, -0.25);
      chimney.castShadow = true;
      this.campGroup.add(walls, roof, door, win, chimney);

      for (let i = 0; i < 3; i++) {
        const log = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.44, 6), this.mat.woodDark);
        log.rotation.x = Math.PI / 2;
        log.position.set(0.64, i === 2 ? 0.2 : 0.08, i === 0 ? -0.18 : i === 1 ? -0.04 : -0.11);
        this.campGroup.add(log);
      }
      for (let i = 0; i < 3; i++) {
        const puff = new THREE.Mesh(
          new THREE.IcosahedronGeometry(0.14, 0),
          new THREE.MeshBasicMaterial({ color: 0xf7f5f0, transparent: true, opacity: 0.6 })
        );
        puff.position.set(0.26, 1.48 + i * 0.32, -0.25);
        this.campGroup.add(puff);
        this.smokePuffs.push({ mesh: puff, phase: i / 3 });
      }
    } else if (level === 3) {
      const house = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.85, 0.92), this.mat.stoneWall);
      house.position.set(-0.24, 0.42, -0.05);
      house.castShadow = true;
      const roof = new THREE.Mesh(new THREE.ConeGeometry(0.86, 0.65, 4), this.mat.terracotta);
      roof.position.set(-0.24, 1.16, -0.05);
      roof.rotation.y = Math.PI / 4;
      roof.castShadow = true;
      const win1 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.06), this.mat.windowGlow);
      win1.position.set(-0.44, 0.44, 0.42);
      const win2 = win1.clone();
      win2.position.x = -0.04;
      const silo = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 1.42, 12), this.mat.metalGrey);
      silo.position.set(0.56, 0.71, -0.18);
      silo.castShadow = true;
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), this.mat.stoneWall);
      dome.position.set(0.56, 1.42, -0.18);
      this.campGroup.add(house, roof, win1, win2, silo, dome);
    } else {
      const manor = new THREE.Mesh(new THREE.BoxGeometry(1.16, 1.0, 0.96), this.mat.cream);
      manor.position.set(-0.24, 0.5, 0.02);
      manor.castShadow = true;
      const roof = new THREE.Mesh(new THREE.ConeGeometry(0.95, 0.7, 4), this.mat.pineMid);
      roof.position.set(-0.24, 1.32, 0.02);
      roof.rotation.y = Math.PI / 4;
      roof.castShadow = true;
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, 0.06), this.mat.windowGlow);
      win.position.set(-0.42, 0.58, 0.51);
      const win2 = win.clone();
      win2.position.x = -0.06;
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.34, 1.9, 8), this.mat.woodLight);
      tower.position.set(0.58, 0.95, -0.2);
      tower.castShadow = true;
      this.windmillBlades = new THREE.Group();
      this.windmillBlades.position.set(0.58, 1.72, 0.05);
      for (let i = 0; i < 4; i++) {
        const arm = new THREE.Group();
        arm.rotation.z = (i * Math.PI) / 2;
        const spar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.92, 0.04), this.mat.woodDark);
        spar.position.y = 0.46;
        const sail = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.7, 0.02), this.mat.cream);
        sail.position.set(0.13, 0.52, 0.02);
        arm.add(spar, sail);
        this.windmillBlades.add(arm);
      }
      this.campGroup.add(manor, roof, win, win2, tower, this.windmillBlades);
    }
  }

  _rebuildTileBase(rec, tile) {
    while (rec.group.children.length) disposeObject3D(rec.group.children.pop());
    rec.soilMeshes = [];
    rec.waterMesh = null;
    rec.cropGroup = null;
    rec.cropKey = '';

    const hitIdx = this.hitMeshes.indexOf(rec.hitMesh);
    if (hitIdx >= 0) this.hitMeshes.splice(hitIdx, 1);

    let padMat = (rec.x + rec.y) % 2 === 0 ? this.mat.meadowA : this.mat.meadowB;
    let padY = 0;
    let padH = 0.24;

    if (tile.ground === Grounds.Camp) padMat = this.mat.campStone;
    else if (tile.ground === Grounds.Market) padMat = this.mat.marketPad;
    else if (tile.ground === Grounds.Forest) padMat = this.mat.forestGround;
    else if (tile.ground === Grounds.Water) {
      padMat = this.mat.riverBed;
      padY = -0.34;
      padH = 0.14;
    } else if (tile.ground === Grounds.Soil) {
      padMat = new THREE.MeshStandardMaterial({ color: 0x6e4729, roughness: 0.95, flatShading: true });
      rec.soilMeshes.push(padMat);
    }

    const pad = new THREE.Mesh(new THREE.BoxGeometry(TILE_TOP_W, padH, TILE_TOP_W), padMat);
    pad.position.y = padY - padH / 2;
    pad.receiveShadow = true;
    pad.userData = { tx: rec.x, ty: rec.y };
    rec.group.add(pad);
    rec.hitMesh = pad;
    this.hitMeshes.push(pad);

    if (tile.ground === Grounds.Soil) {
      const furrowMat = new THREE.MeshStandardMaterial({ color: 0x57361d, roughness: 0.96, flatShading: true });
      rec.soilMeshes.push(furrowMat);
      for (let i = 0; i < 4; i++) {
        const ridge = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.11, 0.24), furrowMat);
        ridge.position.set(0, 0.04, -0.62 + i * 0.41);
        ridge.receiveShadow = true;
        ridge.castShadow = true;
        rec.group.add(ridge);
      }
    }

    if (tile.ground === Grounds.Water) {
      const water = new THREE.Mesh(new THREE.BoxGeometry(TILE_TOP_W + 0.12, 0.08, TILE_TOP_W + 0.12), this.mat.waterSurface);
      water.position.y = WATER_LEVEL;
      water.receiveShadow = true;
      rec.group.add(water);
      rec.waterMesh = water;

      if (rec.y === 3) {
        const lily = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.04, 10, 1, false, 0.35, Math.PI * 1.8), this.mat.lilyPad);
        lily.position.set(0.28, WATER_LEVEL + 0.05, -0.18);
        rec.group.add(lily);
      }

      if (rec.y === 2) {
        const deck = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.1, 0.72), this.mat.woodLight);
        deck.position.set(-0.46, 0.06, 0);
        deck.castShadow = true;
        deck.receiveShadow = true;
        rec.group.add(deck);
        for (const [px, pz] of [[-0.08, -0.26], [-0.08, 0.26]]) {
          const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.48, 7), this.mat.woodDark);
          piling.position.set(px, -0.12, pz);
          rec.group.add(piling);
        }
        const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.12, 0.24, 9), this.mat.waterSurface);
        bucket.position.set(-0.08, 0.22, 0.14);
        bucket.castShadow = true;
        rec.group.add(bucket);
      }
    }

    rec.groundType = tile.ground;
  }

  _buildCropMesh(entity, petals = 9) {
    const g = new THREE.Group();
    switch (entity) {
      case Entities.Tree:
        g.add(this._createPineMesh(0.95));
        break;
      case Entities.Stump: {
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.3, 8), this.mat.woodDark);
        trunk.position.y = 0.15;
        trunk.castShadow = true;
        const top = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.03, 8), this.mat.woodLight);
        top.position.y = 0.31;
        const sprout = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.26, 6), this.mat.leafGreen);
        sprout.position.set(0.24, 0.18, 0.1);
        g.add(trunk, top, sprout);
        break;
      }
      case Entities.Wheat:
        for (let i = 0; i < 6; i++) {
          const ox = (pseudoRand(i * 11) - 0.5) * 0.9;
          const oz = (pseudoRand(i * 13) - 0.5) * 0.9;
          const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.58, 5), this.mat.wheatStalk);
          stalk.position.set(ox, 0.28, oz);
          stalk.rotation.z = (pseudoRand(i * 7) - 0.5) * 0.2;
          const head = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.16, 4, 6), this.mat.wheatGold);
          head.position.set(ox, 0.62, oz);
          head.castShadow = true;
          g.add(stalk, head);
        }
        break;
      case Entities.Bush:
        for (const [bx, by, bz, r] of [[0, 0.36, 0, 0.36], [-0.28, 0.26, 0.16, 0.26], [0.28, 0.26, -0.14, 0.24]]) {
          const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), this.mat.pineMid);
          puff.position.set(bx, by, bz);
          puff.castShadow = true;
          g.add(puff);
        }
        for (const [rx, ry, rz] of [[-0.2, 0.45, 0.28], [0.22, 0.38, 0.22], [0.02, 0.6, -0.12]]) {
          const b = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 5), this.mat.berryRed);
          b.position.set(rx, ry, rz);
          g.add(b);
        }
        break;
      case Entities.Carrot:
        for (const [cx, cz] of [[-0.28, 0.12], [0.28, -0.12]]) {
          const root = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.34, 8), this.mat.carrotOrange);
          root.position.set(cx, 0.16, cz);
          root.rotation.x = Math.PI;
          root.castShadow = true;
          const top = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.36, 6), this.mat.leafGreen);
          top.position.set(cx, 0.44, cz);
          top.castShadow = true;
          g.add(root, top);
        }
        break;
      case Entities.Pumpkin: {
        for (let i = 0; i < 4; i++) {
          const lobe = new THREE.Mesh(new THREE.SphereGeometry(0.36, 10, 8), i % 2 === 0 ? this.mat.pumpkinOrange : this.mat.pumpkinDark);
          lobe.scale.set(0.68, 0.85, 1.08);
          lobe.rotation.y = (i / 4) * Math.PI;
          lobe.position.y = 0.32;
          lobe.castShadow = true;
          g.add(lobe);
        }
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.24, 6), this.mat.pineDark);
        stem.position.y = 0.66;
        g.add(stem);
        break;
      }
      case Entities.Dead_Pumpkin: {
        const husk = new THREE.Mesh(new THREE.DodecahedronGeometry(0.34, 0), this.mat.pumpkinDead);
        husk.scale.set(1.15, 0.6, 0.95);
        husk.position.y = 0.18;
        husk.castShadow = true;
        g.add(husk);
        break;
      }
      case Entities.Sunflower: {
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 0.92, 6), this.mat.leafGreen);
        stem.position.y = 0.46;
        stem.castShadow = true;
        g.add(stem);
        const head = new THREE.Group();
        head.position.set(0, 0.98, 0.06);
        head.rotation.x = -0.35;
        const center = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.12, 12), this.mat.sunflowerCenter);
        center.rotation.x = Math.PI / 2;
        head.add(center);

        const pCount = clamp(petals || 9, 7, 15);
        for (let i = 0; i < pCount; i++) {
          const ang = (i / pCount) * Math.PI * 2;
          const pet = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.09, 0.04), this.mat.sunflowerGold);
          pet.position.set(Math.cos(ang) * 0.3, Math.sin(ang) * 0.3, 0);
          pet.rotation.z = ang;
          head.add(pet);
        }
        g.add(head);
        break;
      }
      default:
        break;
    }
    return g;
  }

  _syncTilesAndCrops(force = false) {
    if (this.builtSize !== this.engine.size) {
      this._rebuildWorld();
      this._buildMarketStall();
      this._syncCampLandmark();
      force = true;
    }
    this._syncCampLandmark();

    const n = this.engine.size;
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const tile = this.engine.tiles[y][x];
        const rec = this.tileRecords.get(`${x},${y}`);
        if (!rec) continue;

        if (force || rec.groundType !== tile.ground) {
          this._rebuildTileBase(rec, tile);
        }

        if (tile.ground === Grounds.Soil && rec.soilMeshes.length) {
          const wet = clamp(tile.water, 0, 1);
          rec.soilMeshes[0].color.setHSL(0.075, 0.44, 0.32 - wet * 0.13);
          if (rec.soilMeshes[1]) rec.soilMeshes[1].color.setHSL(0.075, 0.46, 0.25 - wet * 0.11);
        }

        const wantKey = tile.entity && !tile.pumpkinGroupId ? `${tile.entity}:${tile.petals}` : '';
        if (rec.cropKey !== wantKey) {
          if (rec.cropGroup) {
            rec.group.remove(rec.cropGroup);
            disposeObject3D(rec.cropGroup);
            rec.cropGroup = null;
          }
          rec.cropKey = wantKey;
          rec.petals = tile.petals;
          if (wantKey) {
            rec.cropGroup = this._buildCropMesh(tile.entity, tile.petals);
            rec.group.add(rec.cropGroup);
          }
        }

        if (rec.cropGroup) {
          if (tile.entity === Entities.Stump || tile.entity === Entities.Dead_Pumpkin) {
            rec.cropGroup.scale.setScalar(1);
          } else {
            const s = 0.28 + clamp(tile.growth, 0, 1) * 0.72;
            rec.cropGroup.scale.set(s, s, s);
          }
          if (tile.entity === Entities.Wheat || tile.entity === Entities.Tree || tile.entity === Entities.Sunflower) {
            rec.cropGroup.rotation.z = Math.sin(this.time * 1.9 + x * 1.2 + y * 0.9) * 0.035;
          }
        }
      }
    }

    const megaKey = this.engine.megaPumpkins.map((m) => `${m.id}:${m.x}:${m.y}:${m.size}`).join('|');
    if (this._megaKey !== megaKey) {
      this._megaKey = megaKey;
      while (this.megaGroup.children.length) disposeObject3D(this.megaGroup.children.pop());
      for (const m of this.engine.megaPumpkins) {
        const a = this.tileToWorld(m.x, m.y);
        const b = this.tileToWorld(m.x + m.size - 1, m.y + m.size - 1);
        const cx = (a.wx + b.wx) / 2;
        const cz = (a.wz + b.wz) / 2;
        const mega = this._buildCropMesh(Entities.Pumpkin);
        mega.position.set(cx, 0.05, cz);
        mega.scale.setScalar(m.size * 1.15);

        const halo = new THREE.Mesh(
          new THREE.RingGeometry(m.size * 0.85, m.size * 0.96, 24),
          new THREE.MeshBasicMaterial({ color: 0xffd564, transparent: true, opacity: 0.7, side: THREE.DoubleSide })
        );
        halo.rotation.x = -Math.PI / 2;
        halo.position.set(cx, 0.06, cz);
        this.megaGroup.add(mega, halo);
      }
    }
  }

  setAvatar(avatar) {
    this.avatar = avatar === 'human' ? 'human' : 'ai_farmer';
    if (this.aiFarmerMesh) this.aiFarmerMesh.visible = this.avatar === 'ai_farmer';
    if (this.farmerMesh) this.farmerMesh.visible = this.avatar === 'human';
  }

  setCameraMode(mode) {
    this.cameraMode = mode === 'orbit' ? 'orbit' : 'pan';
    this.controls.mouseButtons.LEFT = this.cameraMode === 'orbit' ? THREE.MOUSE.ROTATE : THREE.MOUSE.PAN;
    this.controls.mouseButtons.RIGHT = this.cameraMode === 'orbit' ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE;
  }

  setFollowWorker(follow) {
    this.followWorker = Boolean(follow);
  }

  setReducedMotion(enabled) {
    this.reducedMotion = Boolean(enabled);
  }

  setStageMarkers(start, goal) {
    while (this.stageMarkers.children.length) {
      const marker = this.stageMarkers.children.pop();
      disposeObject3D(marker);
    }
    for (const [tile, color, width] of [[start, 0x28704c, 1.78], [goal, 0xc6562b, 1.58]]) {
      if (!tile) continue;
      const marker = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(width, 0.06, width)),
        new THREE.LineBasicMaterial({ color })
      );
      const { wx, wz } = this.tileToWorld(tile.x, tile.y);
      marker.position.set(wx, 0.12, wz);
      this.stageMarkers.add(marker);
    }
  }

  rotateCamera(deltaRad) {
    const offset = this.camera.position.clone().sub(this.controls.target);
    offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), deltaRad);
    this._startCameraTween(this.controls.target.clone(), this.controls.target.clone().add(offset));
  }

  zoomCamera(factor) {
    const offset = this.camera.position.clone().sub(this.controls.target);
    const nextLen = clamp(offset.length() * factor, this.controls.minDistance, this.controls.maxDistance);
    offset.setLength(nextLen);
    this._startCameraTween(this.controls.target.clone(), this.controls.target.clone().add(offset));
  }

  resetCamera(immediate = false) {
    const span = this.engine.size * TILE_STEP;
    const target = new THREE.Vector3(0, 0, 0);
    const pos = new THREE.Vector3(span * 0.64, span * 0.92, span * 1.2);
    if (immediate) {
      this.controls.target.copy(target);
      this.camera.position.copy(pos);
      this.controls.update();
    } else {
      this._startCameraTween(target, pos);
    }
  }

  _startCameraTween(targetEnd, posEnd) {
    this.cameraTween = {
      start: this.time,
      duration: 0.42,
      targetStart: this.controls.target.clone(),
      targetEnd,
      posStart: this.camera.position.clone(),
      posEnd,
    };
  }

  syncWorkerImmediate() {
    this.visualChangeAt = 0;
    this.workerVis.fromX = this.engine.worker.x;
    this.workerVis.fromY = this.engine.worker.y;
    this.workerVis.toX = this.engine.worker.x;
    this.workerVis.toY = this.engine.worker.y;
    this.workerVis.x = this.engine.worker.x;
    this.workerVis.y = this.engine.worker.y;
    this.workerVis.actionType = null;
    this.workerVis.yaw = facingToYaw(this.engine.worker.facing);
  }

  animateAction(event, durationSec = 0.22) {
    if (!event) return;
    const dur = durationSec === 0 ? 0 : clamp(durationSec, 0.08, 0.65);
    if (['till', 'plow', 'plant', 'harvest', 'mega_harvest'].includes(event.type)) {
      this.visualChangeAt = this.time + dur * 0.45;
    }

    if (event.type === 'move') {
      const dx = Math.abs(event.x - event.fromX);
      const dy = Math.abs(event.y - event.fromY);
      this.workerVis.wrapped = dx > 1 || dy > 1;
      this.workerVis.fromX = event.fromX;
      this.workerVis.fromY = event.fromY;
      this.workerVis.toX = event.x;
      this.workerVis.toY = event.y;
      this.workerVis.moveStart = this.time;
      this.workerVis.moveDuration = dur;
      return;
    }

    this.workerVis.fromX = this.engine.worker.x;
    this.workerVis.fromY = this.engine.worker.y;
    this.workerVis.toX = this.engine.worker.x;
    this.workerVis.toY = this.engine.worker.y;
    this.workerVis.wrapped = false;
    this.workerVis.actionType = event.type;
    this.workerVis.actionStart = this.time;
    this.workerVis.actionDuration = event.type === 'flip' ? Math.max(0.45, dur) : Math.max(0.18, dur);

    const { wx, wz } = this.tileToWorld(event.x ?? this.engine.worker.x, event.y ?? this.engine.worker.y);

    if (event.type === 'chop') {
      this._spawnParticles(wx, 0.6, wz, 0xb47846, 12, 3.8);
      this._addPopup(wx, 1.55, wz, `+${event.amount} Wood`, '#f7d19b', false);
    } else if (event.type === 'fetch_water') {
      this._spawnParticles(wx, 0.15, wz, 0x62c2f5, 14, 3.4);
      this._spawnRipple(wx, WATER_LEVEL + 0.08, wz);
      this._addPopup(wx, 1.45, wz, `+${event.amount} Water`, '#93daff', false);
    } else if (event.type === 'buy_seed') {
      const m = this.tileToWorld(1, 0);
      this._spawnParticles(m.wx, 1.0, m.wz, 0xffe066, 14, 3.2);
      this._addPopup(m.wx, 1.85, m.wz, `-${event.cost}g · +${event.count} ${event.entity} Seed`, '#ffe685', false);
      this.showMerchantSpeech(`Here are ${event.count} ${event.entity} seed${event.count > 1 ? 's' : ''}!`);
    } else if (event.type === 'sell') {
      const m = this.tileToWorld(1, 0);
      this._spawnParticles(m.wx, 1.0, m.wz, 0xf8c93a, 18, 4.0);
      this._addPopup(m.wx, 1.95, m.wz, `+${event.earned} Coins!`, '#ffdf6b', true);
      this.showMerchantSpeech(`Pleasure trading! +${event.earned} Coins!`);
    } else if (event.type === 'upgrade_camp') {
      const c = this.tileToWorld(0, 0);
      this._spawnParticles(c.wx, 1.0, c.wz, 0xffd66b, 22, 5.2);
      this._addPopup(c.wx, 2.2, c.wz, `Camp Lv ${event.level}!`, '#ffe685', true);
    } else if (event.type === 'till') {
      this._spawnParticles(wx, 0.2, wz, 0x734b2c, 10, 3.0);
    } else if (event.type === 'plant') {
      this._spawnParticles(wx, 0.25, wz, 0xf2d36b, 8, 2.4);
    } else if (event.type === 'water') {
      this._spawnParticles(wx, 0.4, wz, 0x5bb5e8, 12, 2.9);
    } else if (event.type === 'harvest') {
      const colHex = ITEM_COLORS[event.item] || '#f0cf65';
      this._spawnParticles(wx, 0.45, wz, new THREE.Color(colHex).getHex(), event.bonus ? 20 : 10, 3.6);
      this._addPopup(wx, 1.45, wz, `+${event.amount} ${event.item}`, colHex, event.bonus);
    } else if (event.type === 'mega_harvest') {
      this._spawnParticles(wx, 0.7, wz, 0xf59c3d, 26, 5.5);
      this._addPopup(wx, 2.2, wz, `MEGA +${event.amount}!`, '#ffd466', true);
    } else if (event.type === 'flip') {
      this._spawnParticles(wx, 0.8, wz, 0xf6d463, 12, 3.5);
    } else if (event.type === 'clear') {
      this.syncWorkerImmediate();
      this.popups = [];
    }
  }

  _spawnParticles(x, y, z, colorHex, count, speed) {
    if (this.reducedMotion) return;
    const geo = new THREE.BoxGeometry(0.11, 0.11, 0.11);
    const mat = new THREE.MeshBasicMaterial({ color: colorHex });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      const ang = Math.random() * Math.PI * 2;
      const spd = speed * (0.4 + Math.random() * 0.7);
      this.particleGroup.add(m);
      this.particles.push({
        mesh: m,
        vx: Math.cos(ang) * spd,
        vy: 2.2 + Math.random() * 2.6,
        vz: Math.sin(ang) * spd,
        life: 0,
        maxLife: 0.42 + Math.random() * 0.34,
      });
    }
  }

  _spawnRipple(x, y, z) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.18, 0.28, 20),
      new THREE.MeshBasicMaterial({ color: 0xc2ecff, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, y, z);
    this.rippleGroup.add(ring);
    this.ripples.push({ mesh: ring, life: 0, maxLife: 0.7 });
  }

  _addPopup(x, y, z, text, color, big = false) {
    this.popups.push({ x, y, z, text, color, big, life: 0, maxLife: big ? 1.55 : 1.15 });
  }

  _bindEvents() {
    this._onPointerMove = (e) => {
      if (this.conversationMode) return;
      const rect = this.canvas.getBoundingClientRect();
      this._pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this._pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this._raycaster.setFromCamera(this._pointerNdc, this.camera);
      const hits = this._raycaster.intersectObjects(this.hitMeshes, false);
      const hit = hits[0]?.object?.userData || null;
      const changed = (hit?.tx ?? -1) !== (this.hoveredTile?.x ?? -1) || (hit?.ty ?? -1) !== (this.hoveredTile?.y ?? -1);
      if (hit) {
        this.hoveredTile = { x: hit.tx, y: hit.ty };
        const { wx, wz } = this.tileToWorld(hit.tx, hit.ty);
        this.hoverMesh.position.set(wx, 0.08, wz);
        this.hoverMesh.visible = true;
      } else {
        this.hoveredTile = null;
        this.hoverMesh.visible = false;
      }
      if (changed && this.onHoverTile) {
        this.onHoverTile(this.hoveredTile ? this.engine.getTile(this.hoveredTile.x, this.hoveredTile.y) : null);
      }
    };

    this._onPointerLeave = () => {
      this.hoveredTile = null;
      this.hoverMesh.visible = false;
      this.onHoverTile?.(null);
    };

    this._onKeyDown = (e) => {
      const active = document.activeElement;
      if (active && (active.closest('.cm-editor') || active.tagName === 'INPUT' || active.tagName === 'TEXTAREA')) {
        return;
      }
      this.keysHeld.add(e.key.toLowerCase());
    };

    this._onKeyUp = (e) => {
      this.keysHeld.delete(e.key.toLowerCase());
    };

    this.canvas.addEventListener('pointermove', this._onPointerMove);
    this.canvas.addEventListener('pointerleave', this._onPointerLeave);
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
  }

  _setupResizeObserver() {
    this._resize();
    this._ro = new ResizeObserver(() => this._resize());
    this._ro.observe(this.canvas.parentElement || this.canvas);
  }

  _resize() {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const rect = parent.getBoundingClientRect();
    const w = Math.max(240, rect.width);
    const h = Math.max(220, rect.height);
    this.width = w;
    this.height = h;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  _updateKeyboardPan(dt) {
    if (this.conversationMode) return;
    if (!this.keysHeld.size) return;
    let fx = 0;
    let rx = 0;
    if (this.keysHeld.has('w') || this.keysHeld.has('arrowup')) fx += 1;
    if (this.keysHeld.has('s') || this.keysHeld.has('arrowdown')) fx -= 1;
    if (this.keysHeld.has('d') || this.keysHeld.has('arrowright')) rx += 1;
    if (this.keysHeld.has('a') || this.keysHeld.has('arrowleft')) rx -= 1;
    if (fx === 0 && rx === 0) return;

    if (this.followWorker) {
      this.followWorker = false;
      this.onFollowChange?.(false);
    }
    this.cameraTween = null;

    this.camera.getWorldDirection(this._panFwd);
    this._panFwd.y = 0;
    this._panFwd.normalize();
    this._panRight.crossVectors(this._panFwd, THREE.Object3D.DEFAULT_UP).normalize();

    const speed = 11 * dt;
    const delta = new THREE.Vector3()
      .addScaledVector(this._panFwd, fx * speed)
      .addScaledVector(this._panRight, rx * speed);
    this.controls.target.add(delta);
    this.camera.position.add(delta);
  }

  render(dt) {
    this.time += dt;
    if (this.time >= this.visualChangeAt) this._syncTilesAndCrops(false);
    this._updateKeyboardPan(dt);

    if (this.cameraTween) {
      const t = clamp((this.time - this.cameraTween.start) / this.cameraTween.duration, 0, 1);
      const e = this.reducedMotion ? 1 : easeOutCubic(t);
      this.controls.target.lerpVectors(this.cameraTween.targetStart, this.cameraTween.targetEnd, e);
      this.camera.position.lerpVectors(this.cameraTween.posStart, this.cameraTween.posEnd, e);
      if (t >= 1) this.cameraTween = null;
    }

    const moveT = clamp((this.time - this.workerVis.moveStart) / this.workerVis.moveDuration, 0, 1);
    const eased = this.reducedMotion ? 1 : easeInOutCubic(moveT);
    if (this.workerVis.wrapped) {
      this.workerVis.x = moveT < 0.5 ? this.workerVis.fromX : this.workerVis.toX;
      this.workerVis.y = moveT < 0.5 ? this.workerVis.fromY : this.workerVis.toY;
    } else {
      this.workerVis.x = this.workerVis.fromX + (this.workerVis.toX - this.workerVis.fromX) * eased;
      this.workerVis.y = this.workerVis.fromY + (this.workerVis.toY - this.workerVis.fromY) * eased;
    }

    const wPos = this.tileToWorld(this.workerVis.x, this.workerVis.y);
    const moving = this.time - this.workerVis.moveStart < this.workerVis.moveDuration;
    const actionAge = this.time - this.workerVis.actionStart;
    const inAction = Boolean(this.workerVis.actionType && actionAge < this.workerVis.actionDuration);
    const actProg = inAction ? actionAge / this.workerVis.actionDuration : 0;

    const curTile = this.engine.getTile(Math.round(this.workerVis.x), Math.round(this.workerVis.y));
    const baseY = curTile?.ground === Grounds.Water ? WATER_LEVEL + 0.08 : 0.02;
    const jumpY = !this.reducedMotion && inAction && this.workerVis.actionType === 'flip' ? Math.sin(actProg * Math.PI) * 1.45 : 0;

    this.workerRoot.position.set(wPos.wx, baseY + jumpY, wPos.wz);

    const targetYaw = facingToYaw(this.engine.worker.facing);
    let diff = targetYaw - this.workerVis.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.workerVis.yaw += diff * Math.min(1, dt * 14);
    this.workerRoot.rotation.y = this.conversationMode ? 0 : this.workerVis.yaw;
    this.workerRoot.rotation.x = inAction && this.workerVis.actionType === 'flip' ? actProg * Math.PI * 2 : 0;

    const carryItem = this.engine.worker.carrying?.item || null;

    if (this.avatar === 'ai_farmer') {
      const hover = 0.22 + (this.reducedMotion ? 0 : Math.sin(this.time * 4.2) * 0.04);
      this.aiFarmerMesh.position.y = hover;
      this.hoverRing.scale.setScalar(0.95 + (this.reducedMotion ? 0 : Math.sin(this.time * 5) * 0.04));
      this.aiBasketGroup.position.y = 0.64 + (this.reducedMotion ? 0 : Math.sin(this.time * 3 + 1) * 0.025);

      // Cheerful cyan eye pulse during harvest / trade
      const eyeScale = inAction && ['harvest', 'mega_harvest', 'sell', 'buy_seed'].includes(this.workerVis.actionType) ? 1.3 : 1.0;
      this.aiEyeL.scale.set(eyeScale, 0.85 * eyeScale, 0.5);
      this.aiEyeR.scale.set(eyeScale, 0.85 * eyeScale, 0.5);

      if (inAction && ['chop', 'till', 'harvest', 'mega_harvest', 'fetch_water', 'water'].includes(this.workerVis.actionType)) {
        const swing = Math.sin(actProg * Math.PI);
        this.aiHandR.rotation.x = -1.5 + swing * 2.1;
        this.aiTools.axe.visible = this.workerVis.actionType === 'chop';
        this.aiTools.hoe.visible = this.workerVis.actionType === 'till';
        this.aiTools.sickle.visible = this.workerVis.actionType === 'harvest' || this.workerVis.actionType === 'mega_harvest';
        this.aiTools.bucket.visible = this.workerVis.actionType === 'fetch_water' || this.workerVis.actionType === 'water';
      } else {
        this.aiHandR.rotation.x = this.reducedMotion ? 0 : Math.sin(this.time * 2) * 0.08;
        this.aiHandL.rotation.x = this.reducedMotion ? 0 : -Math.sin(this.time * 2) * 0.08;
        Object.values(this.aiTools).forEach((t) => (t.visible = false));
      }

      this.aiBeam.visible = inAction && this.workerVis.actionType !== 'say' && this.workerVis.actionType !== 'flip';
      if (this.aiBeam.visible) {
        this.aiBeam.material.color.setHex(
          this.workerVis.actionType === 'water' || this.workerVis.actionType === 'fetch_water'
            ? 0x62d6ff
            : this.workerVis.actionType === 'sell' || this.workerVis.actionType === 'buy_seed'
            ? 0xffdc5e
            : 0x92f6c2
        );
      }

      Object.entries(this.aiCarryModels).forEach(([k, m]) => (m.visible = k === carryItem));
    } else {
      const stride = moving && !this.reducedMotion ? Math.sin(moveT * Math.PI * 4) * 0.58 : 0;
      this.legL.rotation.x = stride;
      this.legR.rotation.x = -stride;
      this.armL.rotation.x = -stride * 0.8;

      if (inAction && ['chop', 'till', 'harvest', 'mega_harvest', 'fetch_water', 'water'].includes(this.workerVis.actionType)) {
        const swing = Math.sin(actProg * Math.PI);
        this.armR.rotation.x = -1.6 + swing * 2.2;
        this.humanTools.axe.visible = this.workerVis.actionType === 'chop';
        this.humanTools.hoe.visible = this.workerVis.actionType === 'till';
        this.humanTools.sickle.visible = this.workerVis.actionType === 'harvest' || this.workerVis.actionType === 'mega_harvest';
        this.humanTools.bucket.visible = this.workerVis.actionType === 'fetch_water' || this.workerVis.actionType === 'water';
      } else {
        this.armR.rotation.x = stride * 0.8;
        Object.values(this.humanTools).forEach((t) => (t.visible = false));
      }
      Object.entries(this.humanCarryModels).forEach(([k, m]) => (m.visible = k === carryItem));
    }

    // Merchant NPC idle bob & cheerful wave
    if (this.merchantNpc) {
      const waving = this.time < this.merchantWaveUntil;
      this.merchantNpc.position.y = 0.12 + (this.reducedMotion ? 0 : Math.abs(Math.sin(this.time * (waving ? 11 : 2.5))) * (waving ? 0.1 : 0.015));
      if (this.merchantArmR) {
        this.merchantArmR.rotation.z = !this.reducedMotion && waving ? 2.4 + Math.sin(this.time * 18) * 0.45 : 0.15;
      }
    }

    if (this.followWorker && !this.cameraTween) {
      const targetPos = new THREE.Vector3(wPos.wx, 0, wPos.wz);
      const delta = targetPos.clone().sub(this.controls.target).multiplyScalar(Math.min(1, dt * 4));
      this.controls.target.add(delta);
      this.camera.position.add(delta);
    }

    this.controls.target.x = clamp(this.controls.target.x, -16, 16);
    this.controls.target.z = clamp(this.controls.target.z, -16, 16);
    this.controls.target.y = this.conversationMode ? 1.05 : 0;
    this.controls.update();

    const azDeg = Math.round((this.controls.getAzimuthalAngle() * 180) / Math.PI);
    if (azDeg !== this._lastAzimuthDeg) {
      this._lastAzimuthDeg = azDeg;
      this.onCompassChange?.(azDeg);
    }

    if (this.flameCones.length && !this.reducedMotion) {
      const f = 0.88 + Math.sin(this.time * 14) * 0.18;
      this.flameCones[0].scale.set(f, 0.9 + Math.cos(this.time * 11) * 0.22, f);
      this.flameCones[1].scale.set(f, 0.95 + Math.sin(this.time * 17) * 0.2, f);
      if (this.campfireLight) this.campfireLight.intensity = 1.65 + Math.sin(this.time * 13) * 0.35;
    }
    if (!this.reducedMotion) for (const s of this.smokePuffs) {
      const t = (this.time * 0.48 + s.phase) % 1;
      s.mesh.position.y = 1.44 + t * 1.1;
      s.mesh.position.x = 0.26 + Math.sin(t * 5) * 0.1;
      s.mesh.scale.setScalar(0.65 + t * 1.1);
      s.mesh.material.opacity = (1 - t) * 0.55;
    }
    if (this.windmillBlades && !this.reducedMotion) this.windmillBlades.rotation.z -= dt * 1.6;
    if (this.riverRibbon && !this.reducedMotion) this.riverRibbon.position.y = WATER_LEVEL - 0.02 + Math.sin(this.time * 2.2) * 0.018;
    if (!this.reducedMotion) for (const c of this.clouds) {
      c.group.position.x += c.speed * dt;
      if (c.group.position.x > 28) c.group.position.x = -28;
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particleGroup.remove(p.mesh);
        p.mesh.geometry.dispose();
        p.mesh.material.dispose();
        this.particles.splice(i, 1);
        continue;
      }
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.vy -= 9.2 * dt;
      p.mesh.scale.setScalar(Math.max(0.05, 1 - p.life / p.maxLife));
    }
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const r = this.ripples[i];
      r.life += dt;
      if (r.life >= r.maxLife) {
        this.rippleGroup.remove(r.mesh);
        r.mesh.geometry.dispose();
        r.mesh.material.dispose();
        this.ripples.splice(i, 1);
        continue;
      }
      const t = r.life / r.maxLife;
      r.mesh.scale.setScalar(1 + t * 3.8);
      r.mesh.material.opacity = (1 - t) * 0.85;
    }
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.life += dt;
      pop.y += dt * 0.9;
      if (pop.life >= pop.maxLife) this.popups.splice(i, 1);
    }

    this.renderer.render(this.scene, this.camera);
    this._renderOverlay(wPos);
  }

  _projectToScreen(wx, wy, wz) {
    this._projVec.set(wx, wy, wz).project(this.camera);
    if (this._projVec.z > 1) return null;
    return {
      sx: (this._projVec.x * 0.5 + 0.5) * this.width,
      sy: (-this._projVec.y * 0.5 + 0.5) * this.height,
    };
  }

  _renderOverlay(workerWorld) {
    if (!this.overlayEl) return;
    if (this.conversationMode) {
      this.overlayEl.replaceChildren();
      return;
    }
    let html = '';

    const n = this.engine.size;
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const tile = this.engine.tiles[y][x];
        if (tile.entity === Entities.Sunflower && tile.petals > 0) {
          const p = this.tileToWorld(x, y);
          const sc = this._projectToScreen(p.wx, 1.38, p.wz);
          if (sc) {
            html += `<div class="ov-badge ov-petal" style="left:${sc.sx.toFixed(1)}px;top:${sc.sy.toFixed(1)}px">${tile.petals}p</div>`;
          }
        }
      }
    }

    for (const m of this.engine.megaPumpkins) {
      const a = this.tileToWorld(m.x, m.y);
      const b = this.tileToWorld(m.x + m.size - 1, m.y + m.size - 1);
      const sc = this._projectToScreen((a.wx + b.wx) / 2, m.size * 0.85, (a.wz + b.wz) / 2);
      if (sc) {
        html += `<div class="ov-badge ov-mega" style="left:${sc.sx.toFixed(1)}px;top:${sc.sy.toFixed(1)}px">${m.size}×${m.size} MEGA</div>`;
      }
    }

    for (const pop of this.popups) {
      const sc = this._projectToScreen(pop.x, pop.y, pop.z);
      if (!sc) continue;
      const alpha = Math.max(0, 1 - Math.pow(pop.life / pop.maxLife, 1.8));
      html += `<div class="ov-popup ${pop.big ? 'big' : ''}" style="left:${sc.sx.toFixed(1)}px;top:${sc.sy.toFixed(1)}px;color:${pop.color};opacity:${alpha.toFixed(2)}">${pop.text}</div>`;
    }

    const farmerLine = this.engine.worker.speech;
    if (farmerLine) {
      const sc = this._projectToScreen(workerWorld.wx, this.avatar === 'ai_farmer' ? 2.08 : 1.92, workerWorld.wz);
      if (sc) {
        const clampedX = clamp(sc.sx, 110, Math.max(110, this.width - 110));
        const clampedY = Math.max(46, sc.sy);
        const safe = farmerLine.replace(/</g, '&lt;').replace(/>/g, '&gt;');
        html += `<div class="ov-speech" style="left:${clampedX.toFixed(1)}px;top:${clampedY.toFixed(1)}px">${safe}</div>`;
      }
    }

    // Merchant Stall speech bubble
    if (this.merchantSpeech && this.time < this.merchantSpeechUntil) {
      const mp = this.tileToWorld(1, 0);
      const sc = this._projectToScreen(mp.wx, 2.05, mp.wz);
      if (sc) {
        const clampedX = clamp(sc.sx, 145, Math.max(145, this.width - 145));
        const clampedY = Math.max(58, sc.sy);
        const safe = this.merchantSpeech.replace(/</g, '&lt;').replace(/>/g, '&gt;');
        html += `<div class="ov-speech ov-merchant-speech" style="left:${clampedX.toFixed(1)}px;top:${clampedY.toFixed(1)}px">Merchant: ${safe}</div>`;
      }
    }

    this.overlayEl.innerHTML = html;
  }

  destroy() {
    if (this._ro) this._ro.disconnect();
    this.canvas.removeEventListener('pointermove', this._onPointerMove);
    this.canvas.removeEventListener('pointerleave', this._onPointerLeave);
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    this.controls.dispose();
    disposeObject3D(this.scene);
    this.renderer.dispose();
  }
}
