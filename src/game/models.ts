import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PaintFinish, ProtagonistId, SpoilerStyle, VehicleKind, WeaponId, WheelRimStyle } from '../types/game';
import type { TaiwanStreetCarVariant } from './worldLayout';
import {
  ClothingPatternKind,
  createAltis60BadgeTexture,
  createAltis60FrontFasciaTexture,
  createAltis60RearFasciaTexture,
  createAltis60SideStripeTexture,
  createClothingTexture,
  createFabricNormalTexture,
  createHumanFaceTexture,
  createMetallicFlakeNormalTexture,
  createNameplateTexture,
  createPaintedSteelTexture,
  createPlateTexture,
  createSpeechBubbleTexture,
  createTireTreadTexture,
} from './textures';

/** Unscaled human rig height in meters (pelvis + torso + head/neck). */
export const HUMAN_BASE_HEIGHT_M = 1.86;
/** Lowest 1:1 passenger-car / sports-car roof height in meters. */
export const MIN_CAR_ROOF_HEIGHT_M = 1.34;
/** Maximum character root scale so standing characters never exceed MIN_CAR_ROOF_HEIGHT_M. */
export const MAX_HUMAN_STAND_SCALE = 0.70;

export type HumanPose =
  | 'idle'
  | 'idle_look_around'
  | 'idle_check_phone'
  | 'idle_stretch'
  | 'idle_gaze_sky'
  | 'walk'
  | 'run'
  | 'dodge'
  | 'wave'
  | 'gaze_sea'
  | 'pickup_trash'
  | 'drive_car'
  | 'drive_scooter'
  | 'passenger'
  | 'aim_gun';

export type HumanHeadgear = 'swept' | 'ponytail' | 'helmet' | 'police_cap';

export interface HumanBuildOptions {
  skinHex?: string;
  shirtHex?: string;
  shirtPattern?: ClothingPatternKind;
  pantsHex?: string;
  hairHex?: string;
  shoeHex?: string;
  helmetHex?: string;
  headgear?: HumanHeadgear;
  shades?: boolean;
  stubble?: boolean;
  lipstick?: boolean;
  backpack?: boolean;
  backpackHex?: string;
  tieColorHex?: string;
  scale?: number;
  withShadow?: boolean;
}

export interface HumanVisual {
  root: THREE.Group;
  contactShadow: THREE.Mesh | null;
  shadowCasters: THREE.Mesh[];
  pelvis: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftKnee: THREE.Group;
  rightKnee: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftElbow: THREE.Group;
  rightElbow: THREE.Group;
  handgun?: THREE.Group;
  weaponMeshes?: Partial<Record<Exclude<WeaponId, 'none'>, THREE.Group>>;
  umbrella?: THREE.Group;
  trashBag?: THREE.Group;
  phoneProp?: THREE.Group;
}

export type PlayerVisual = HumanVisual;

export interface VehicleVisual {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  contactShadow: THREE.Mesh | null;
  shadowCasters: THREE.Mesh[];
  driverAnchor: THREE.Group;
  passengerAnchor: THREE.Group;
  steeringWheel?: THREE.Group;
  tachNeedleMesh?: THREE.Mesh;
  speedNeedleMesh?: THREE.Mesh;
  gearShifterMesh?: THREE.Mesh;
  cockpitEyeOffset: { x: number; y: number; z: number };
  wheels: THREE.Group[];
  frontSteerPivots: THREE.Group[];
  rimMeshes: THREE.Mesh[];
  wheelDims: Array<{ radius: number; width: number }>;
  rimStyle: WheelRimStyle;
  rimColorHex: number;
  paintFinish: PaintFinish;
  spoilerStyle: SpoilerStyle;
  neonColorHex: number | null;
  paintMat: THREE.MeshStandardMaterial;
  taillightMat: THREE.MeshStandardMaterial;
  headlightMat: THREE.MeshStandardMaterial;
  lightbarRed?: THREE.MeshStandardMaterial;
  lightbarBlue?: THREE.MeshStandardMaterial;
  lipSpoilerMesh?: THREE.Mesh;
  gtSpoilerGroup?: THREE.Group;
  neonMesh?: THREE.Mesh;
  neonMat?: THREE.MeshBasicMaterial;
  glassMeshes: THREE.Mesh[];
  glassMat: THREE.MeshPhysicalMaterial;
  glassBroken: boolean;
  gltfRimMat?: THREE.MeshStandardMaterial;
  gltfRimTexturedMat?: THREE.MeshStandardMaterial;
}

let cachedTireTex: THREE.CanvasTexture | null = null;
function getTireTex(): THREE.CanvasTexture {
  if (!cachedTireTex) {
    cachedTireTex = createTireTreadTexture();
  }
  return cachedTireTex;
}

let cachedGltfSidewallTex: THREE.CanvasTexture | null = null;
function getGltfSidewallTex(): THREE.CanvasTexture {
  if (!cachedGltfSidewallTex) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#1b1f26';
      ctx.fillRect(0, 0, 256, 256);
      // Tire tread & sidewall ribs so rolling rotation is clearly visible on any GLTF tire
      for (let y = 0; y < 256; y += 16) {
        ctx.fillStyle = y % 32 === 0 ? '#111419' : '#282e38';
        ctx.fillRect(0, y, 256, 6);
        ctx.fillStyle = '#333b48';
        ctx.fillRect((y * 3) % 220, y + 6, 36, 4);
      }
      ctx.fillStyle = '#475569';
      for (let i = 0; i < 8; i++) {
        ctx.fillRect(16 + i * 30, 8, 12, 5);
        ctx.fillRect(8 + i * 30, 128, 14, 5);
      }
    }
    cachedGltfSidewallTex = new THREE.CanvasTexture(canvas);
    cachedGltfSidewallTex.wrapS = THREE.RepeatWrapping;
    cachedGltfSidewallTex.wrapT = THREE.RepeatWrapping;
    cachedGltfSidewallTex.repeat.set(3, 3);
    cachedGltfSidewallTex.colorSpace = THREE.SRGBColorSpace;
  }
  return cachedGltfSidewallTex;
}

let cachedFabricNormal: THREE.Texture | null = null;
function getFabricNormal(): THREE.Texture {
  if (!cachedFabricNormal) {
    cachedFabricNormal = createFabricNormalTexture(4);
  }
  return cachedFabricNormal;
}

let cachedFlakeNormal: THREE.Texture | null = null;
function getFlakeNormal(): THREE.Texture {
  if (!cachedFlakeNormal) {
    cachedFlakeNormal = createMetallicFlakeNormalTexture(4);
  }
  return cachedFlakeNormal;
}

export function createPlayerNameplate(name: string, accentColor = '#38bdf8'): THREE.Sprite {
  const tex = createNameplateTexture(name, accentColor);
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: true,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.35, 0.58, 1);
  return sprite;
}

const faceTexCache = new Map<string, THREE.CanvasTexture>();
function getFaceTex(skinHex: string, stubble: boolean, lipstick: boolean): THREE.CanvasTexture {
  const key = `${skinHex}_${stubble ? 1 : 0}_${lipstick ? 1 : 0}`;
  let tex = faceTexCache.get(key);
  if (!tex) {
    tex = createHumanFaceTexture(skinHex, { stubble, lipstick }, 4);
    faceTexCache.set(key, tex);
  }
  return tex;
}

const clothTexCache = new Map<string, THREE.CanvasTexture>();
function getClothTex(
  baseHex: string,
  pattern: ClothingPatternKind
): THREE.CanvasTexture {
  const key = `${baseHex}_${pattern}`;
  let tex = clothTexCache.get(key);
  if (!tex) {
    tex = createClothingTexture(baseHex, pattern, 4);
    clothTexCache.set(key, tex);
  }
  return tex;
}

const steelTexCache = new Map<number, THREE.CanvasTexture>();
function getSteelTex(hex: number): THREE.CanvasTexture {
  let tex = steelTexCache.get(hex);
  if (!tex) {
    tex = createPaintedSteelTexture(hex, 4);
    steelTexCache.set(hex, tex);
  }
  return tex;
}

interface WheelRubberBundle {
  mergedRubberGeo: THREE.BufferGeometry;
  rotorGeo: THREE.BufferGeometry;
  caliperGeo: THREE.BoxGeometry;
}

const wheelRubberCache = new Map<string, WheelRubberBundle>();
const wheelRimGeoCache = new Map<string, THREE.BufferGeometry>();
const wheelRimMatCache = new Map<number, THREE.MeshStandardMaterial>();
const wheelCaliperMatCache = new Map<number, THREE.MeshStandardMaterial>();
let sharedTireMat: THREE.MeshStandardMaterial | null = null;
let sharedRotorMat: THREE.MeshStandardMaterial | null = null;

function mergeSimpleParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const allHaveUv = parts.every((g) => Boolean(g.getAttribute('uv')));
  const nonIdx = parts.map((g) => {
    const target = g.index ? g.toNonIndexed() : g;
    if (target !== g) g.dispose();
    if (!target.getAttribute('normal')) {
      target.computeVertexNormals();
    }
    if (!allHaveUv && target.getAttribute('uv')) {
      target.deleteAttribute('uv');
    }
    for (const attrName of Object.keys(target.attributes)) {
      if (attrName !== 'position' && attrName !== 'normal' && !(allHaveUv && attrName === 'uv')) {
        target.deleteAttribute(attrName);
      }
    }
    return target;
  });
  const merged = mergeGeometries(nonIdx, false) ?? nonIdx[0].clone();
  nonIdx.forEach((g) => g.dispose());
  return merged;
}

function getWheelRimMaterial(rimColor: number): THREE.MeshStandardMaterial {
  let rimMat = wheelRimMatCache.get(rimColor);
  if (!rimMat) {
    rimMat = new THREE.MeshStandardMaterial({
      color: rimColor,
      roughness: 0.22,
      metalness: 0.88,
      envMapIntensity: 0.95,
    });
    wheelRimMatCache.set(rimColor, rimMat);
  }
  return rimMat;
}

function getRimGeo(radius: number, width: number, rimStyle: WheelRimStyle): THREE.BufferGeometry {
  const rKey = `${radius.toFixed(3)}_${width.toFixed(3)}_${rimStyle}`;
  const cached = wheelRimGeoCache.get(rKey);
  if (cached) return cached;

  const rimParts: THREE.BufferGeometry[] = [];
  if (rimStyle === 'mesh_10spoke') {
    const discGeo = new THREE.CylinderGeometry(radius * 0.42, radius * 0.42, width * 0.56, 14);
    discGeo.rotateZ(Math.PI / 2);
    rimParts.push(discGeo);
    [-width * 0.48, width * 0.48].forEach((ox) => {
      const ringGeo = new THREE.TorusGeometry(radius * 0.63, radius * 0.044, 6, 20);
      ringGeo.rotateY(Math.PI / 2);
      ringGeo.translate(ox, 0, 0);
      rimParts.push(ringGeo);
    });
    const innerRing = new THREE.TorusGeometry(radius * 0.44, radius * 0.032, 6, 16);
    innerRing.rotateY(Math.PI / 2);
    innerRing.translate(width * 0.36, 0, 0);
    rimParts.push(innerRing);
    for (let i = 0; i < 10; i++) {
      const spokeGeo = new THREE.BoxGeometry(width + 0.015, radius * 1.2, radius * 0.055);
      spokeGeo.rotateX((i * Math.PI) / 10 + (i % 2 === 0 ? 0.09 : -0.09));
      rimParts.push(spokeGeo);
    }
    const hubGeo = new THREE.CylinderGeometry(radius * 0.17, radius * 0.17, width + 0.04, 10);
    hubGeo.rotateZ(Math.PI / 2);
    rimParts.push(hubGeo);
  } else if (rimStyle === 'deep_dish') {
    const discGeo = new THREE.CylinderGeometry(radius * 0.48, radius * 0.48, width * 0.42, 16);
    discGeo.rotateZ(Math.PI / 2);
    rimParts.push(discGeo);
    [-width * 0.49, width * 0.49].forEach((ox) => {
      const lipGeo = new THREE.TorusGeometry(radius * 0.63, radius * 0.068, 7, 20);
      lipGeo.rotateY(Math.PI / 2);
      lipGeo.translate(ox, 0, 0);
      rimParts.push(lipGeo);
    });
    [-width * 0.3, width * 0.3].forEach((ox) => {
      const stepBarrel = new THREE.CylinderGeometry(radius * 0.62, radius * 0.56, width * 0.24, 16, 1, true);
      stepBarrel.rotateZ(Math.PI / 2);
      stepBarrel.translate(ox, 0, 0);
      rimParts.push(stepBarrel);
    });
    for (let i = 0; i < 6; i++) {
      const spokeGeo = new THREE.BoxGeometry(width * 0.68, radius * 1.12, radius * 0.11);
      spokeGeo.rotateX((i * Math.PI) / 6);
      rimParts.push(spokeGeo);
    }
    const hubGeo = new THREE.CylinderGeometry(radius * 0.21, radius * 0.21, width * 0.85, 12);
    hubGeo.rotateZ(Math.PI / 2);
    rimParts.push(hubGeo);
  } else if (rimStyle === 'aero_turbine') {
    const aeroPlate = new THREE.CylinderGeometry(radius * 0.6, radius * 0.56, width * 0.78, 18);
    aeroPlate.rotateZ(Math.PI / 2);
    rimParts.push(aeroPlate);
    [-width * 0.46, width * 0.46].forEach((ox) => {
      const ringGeo = new THREE.TorusGeometry(radius * 0.62, radius * 0.048, 6, 20);
      ringGeo.rotateY(Math.PI / 2);
      ringGeo.translate(ox, 0, 0);
      rimParts.push(ringGeo);
    });
    for (let i = 0; i < 12; i++) {
      const vane = new THREE.BoxGeometry(width + 0.028, radius * 0.46, radius * 0.075);
      const ang = (i * Math.PI * 2) / 12;
      vane.rotateX(ang + 0.35);
      vane.translate(0, Math.cos(ang) * radius * 0.34, Math.sin(ang) * radius * 0.34);
      rimParts.push(vane);
    }
    const lockCap = new THREE.CylinderGeometry(radius * 0.16, radius * 0.2, width + 0.055, 6);
    lockCap.rotateZ(Math.PI / 2);
    rimParts.push(lockCap);
  } else {
    const discGeo = new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, width * 0.65, 12);
    discGeo.rotateZ(Math.PI / 2);
    rimParts.push(discGeo);

    [-width * 0.48, width * 0.48].forEach((ox) => {
      const ringGeo = new THREE.TorusGeometry(radius * 0.61, radius * 0.052, 6, 16);
      ringGeo.rotateY(Math.PI / 2);
      ringGeo.translate(ox, 0, 0);
      rimParts.push(ringGeo);
    });
    for (let i = 0; i < 5; i++) {
      const spokeGeo = new THREE.BoxGeometry(width + 0.015, radius * 1.18, radius * 0.11);
      spokeGeo.rotateX((i * Math.PI) / 5);
      rimParts.push(spokeGeo);
    }
    const hubGeo = new THREE.CylinderGeometry(radius * 0.19, radius * 0.19, width + 0.035, 10);
    hubGeo.rotateZ(Math.PI / 2);
    rimParts.push(hubGeo);
  }

  const mergedRimGeo = mergeSimpleParts(rimParts);
  rimParts.forEach((g) => g.dispose());
  wheelRimGeoCache.set(rKey, mergedRimGeo);
  return mergedRimGeo;
}

function getWheelResources(
  radius: number,
  width: number,
  rimColor: number,
  caliperColor: number,
  rimStyle: WheelRimStyle = 'classic_5spoke'
) {
  if (!sharedTireMat) {
    sharedTireMat = new THREE.MeshStandardMaterial({
      map: getTireTex(),
      color: 0x22262e,
      roughness: 0.88,
      metalness: 0.04,
    });
  }

  if (!sharedRotorMat) {
    sharedRotorMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.34,
      metalness: 0.86,
    });
  }

  const gKey = `${radius.toFixed(3)}_${width.toFixed(3)}`;
  let geos = wheelRubberCache.get(gKey);
  if (!geos) {
    const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 16);
    tireGeo.rotateZ(Math.PI / 2);
    const wallGeo = new THREE.CylinderGeometry(radius * 0.82, radius * 0.82, width + 0.01, 14);
    wallGeo.rotateZ(Math.PI / 2);
    const mergedRubberGeo = mergeSimpleParts([tireGeo, wallGeo]);
    tireGeo.dispose();
    wallGeo.dispose();

    const rotorGeo = new THREE.CylinderGeometry(radius * 0.54, radius * 0.54, width * 0.16, 16);
    rotorGeo.rotateZ(Math.PI / 2);
    const caliperGeo = new THREE.BoxGeometry(width * 0.72, radius * 0.36, radius * 0.24);
    geos = { mergedRubberGeo, rotorGeo, caliperGeo };
    wheelRubberCache.set(gKey, geos);
  }

  const mergedRimGeo = getRimGeo(radius, width, rimStyle);
  const rimMat = getWheelRimMaterial(rimColor);

  let caliperMat = wheelCaliperMatCache.get(caliperColor);
  if (!caliperMat) {
    caliperMat = new THREE.MeshStandardMaterial({
      color: caliperColor,
      roughness: 0.35,
      metalness: 0.5,
    });
    wheelCaliperMatCache.set(caliperColor, caliperMat);
  }

  return {
    geos,
    mergedRimGeo,
    tireMat: sharedTireMat,
    rotorMat: sharedRotorMat,
    rimMat,
    caliperMat,
  };
}

function createWheel(
  radius: number,
  width: number,
  rimColor = 0xd4d8e0,
  caliperColor = 0xdc2626,
  rimStyle: WheelRimStyle = 'classic_5spoke'
): { wheel: THREE.Group; rimMesh: THREE.Mesh } {
  const wheel = new THREE.Group();
  const res = getWheelResources(radius, width, rimColor, caliperColor, rimStyle);

  wheel.add(new THREE.Mesh(res.geos.mergedRubberGeo, res.tireMat));
  wheel.add(new THREE.Mesh(res.geos.rotorGeo, res.rotorMat));
  const rimMesh = new THREE.Mesh(res.mergedRimGeo, res.rimMat);
  wheel.add(rimMesh);

  const caliper = new THREE.Mesh(res.geos.caliperGeo, res.caliperMat);
  caliper.position.set(0, radius * 0.28, radius * 0.25);
  wheel.add(caliper);
  return { wheel, rimMesh };
}

let cachedUnderglowTex: THREE.CanvasTexture | null = null;
function getUnderglowTex(): THREE.CanvasTexture {
  if (!cachedUnderglowTex) {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, 128, 128);
    const grad = ctx.createRadialGradient(64, 64, 14, 64, 64, 62);
    grad.addColorStop(0, 'rgba(255,255,255,0.92)');
    grad.addColorStop(0.55, 'rgba(255,255,255,0.48)');
    grad.addColorStop(0.85, 'rgba(255,255,255,0.12)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    cachedUnderglowTex = new THREE.CanvasTexture(canvas);
    cachedUnderglowTex.colorSpace = THREE.SRGBColorSpace;
  }
  return cachedUnderglowTex;
}

export function applyVehicleWorkshopAppearance(
  visual: VehicleVisual,
  paintHex: number,
  rimStyle: WheelRimStyle,
  rimColorHex: number,
  paintFinish?: PaintFinish,
  spoilerStyle?: SpoilerStyle,
  neonColorHex?: number | null
): void {
  visual.paintMat.color.setHex(paintHex);
  visual.rimStyle = rimStyle;
  visual.rimColorHex = rimColorHex;
  if (visual.gltfRimMat) {
    visual.gltfRimMat.color.setHex(rimColorHex);
    visual.gltfRimMat.needsUpdate = true;
    if (visual.gltfRimTexturedMat) {
      visual.gltfRimTexturedMat.color.setHex(rimColorHex);
      visual.gltfRimTexturedMat.needsUpdate = true;
    }
  } else {
    const rimMat = getWheelRimMaterial(rimColorHex);
    for (let i = 0; i < visual.rimMeshes.length; i++) {
      const dim = visual.wheelDims[i];
      if (!dim) continue;
      visual.rimMeshes[i].geometry = getRimGeo(dim.radius, dim.width, rimStyle);
      visual.rimMeshes[i].material = rimMat;
    }
  }

  if (paintFinish) {
    visual.paintFinish = paintFinish;
    if (paintFinish === 'matte') {
      visual.paintMat.roughness = 0.72;
      visual.paintMat.metalness = 0.16;
      visual.paintMat.clearcoat = 0.04;
      visual.paintMat.clearcoatRoughness = 0.7;
      visual.paintMat.normalScale.set(0.01, 0.01);
    } else if (paintFinish === 'metallic') {
      visual.paintMat.roughness = 0.18;
      visual.paintMat.metalness = 0.56;
      visual.paintMat.clearcoat = 0.96;
      visual.paintMat.clearcoatRoughness = 0.07;
      visual.paintMat.normalScale.set(0.14, 0.14);
    } else {
      visual.paintMat.roughness = 0.14;
      visual.paintMat.metalness = 0.32;
      visual.paintMat.clearcoat = 1.0;
      visual.paintMat.clearcoatRoughness = 0.05;
      visual.paintMat.normalScale.set(0.03, 0.03);
    }
    visual.paintMat.needsUpdate = true;
  }

  if (spoilerStyle) {
    visual.spoilerStyle = spoilerStyle;
    if (visual.lipSpoilerMesh) visual.lipSpoilerMesh.visible = spoilerStyle === 'lip';
    if (visual.gtSpoilerGroup) visual.gtSpoilerGroup.visible = spoilerStyle === 'gt_wing';
  }

  if (neonColorHex !== undefined) {
    visual.neonColorHex = neonColorHex;
    if (visual.neonMesh && visual.neonMat) {
      if (neonColorHex === null) {
        visual.neonMesh.visible = false;
      } else {
        visual.neonMat.color.setHex(neonColorHex);
        visual.neonMesh.visible = true;
      }
    }
  }
}

const shadowGeoCache = new Map<string, THREE.PlaneGeometry>();
const shadowMatPairCache = new WeakMap<
  THREE.Texture,
  { dynamic: THREE.MeshBasicMaterial; baked: THREE.MeshBasicMaterial }
>();

function getContactShadowMaterialPair(shadowTex: THREE.Texture) {
  let pair = shadowMatPairCache.get(shadowTex);
  if (!pair) {
    pair = {
      dynamic: new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
      baked: new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        opacity: 0.56,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    };
    shadowMatPairCache.set(shadowTex, pair);
  }
  return pair;
}

function collectShadowCasters(root: THREE.Object3D): THREE.Mesh[] {
  const casters: THREE.Mesh[] = [];
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh && mesh.castShadow) {
      casters.push(mesh);
    }
  });
  return casters;
}

export function applyShadowLodVisual(
  shadowCasters: THREE.Mesh[],
  contactShadow: THREE.Mesh | null,
  tier: 'dynamic' | 'baked',
  allowDynamicShadows: boolean
): void {
  const wantDynamicCast = tier === 'dynamic' && allowDynamicShadows;
  for (let i = 0; i < shadowCasters.length; i++) {
    if (shadowCasters[i].castShadow !== wantDynamicCast) {
      shadowCasters[i].castShadow = wantDynamicCast;
    }
  }
  if (contactShadow && contactShadow.userData.shadowMatPair) {
    const pair = contactShadow.userData.shadowMatPair as {
      dynamic: THREE.MeshBasicMaterial;
      baked: THREE.MeshBasicMaterial;
    };
    const nextMat = wantDynamicCast ? pair.dynamic : pair.baked;
    if (contactShadow.material !== nextMat) {
      contactShadow.material = nextMat;
    }
  }
}

function createContactShadowPlane(
  width: number,
  length: number,
  shadowTex: THREE.Texture
): THREE.Mesh {
  const gKey = `${width.toFixed(2)}_${length.toFixed(2)}`;
  let geo = shadowGeoCache.get(gKey);
  if (!geo) {
    geo = new THREE.PlaneGeometry(width, length);
    geo.rotateX(-Math.PI / 2);
    shadowGeoCache.set(gKey, geo);
  }
  const pair = getContactShadowMaterialPair(shadowTex);
  const mesh = new THREE.Mesh(geo, pair.dynamic);
  mesh.userData.shadowMatPair = pair;
  mesh.position.y = 0.025;
  return mesh;
}

const extrudeGeoCache = new Map<string, THREE.ExtrudeGeometry>();

function createSymmetricProfileExtrude(
  width: number,
  profilePts: Array<[number, number]>,
  bevelSize = 0.07,
  bevelThickness = 0.08
): THREE.ExtrudeGeometry {
  const key = `${width.toFixed(3)}|${bevelSize.toFixed(3)}|${bevelThickness.toFixed(3)}|${profilePts
    .map(([x, y]) => `${x.toFixed(3)},${y.toFixed(3)}`)
    .join(';')}`;
  const cached = extrudeGeoCache.get(key);
  if (cached) return cached;

  const shape = new THREE.Shape();
  shape.moveTo(profilePts[0][0], profilePts[0][1]);
  for (let i = 1; i < profilePts.length; i++) {
    shape.lineTo(profilePts[i][0], profilePts[i][1]);
  }
  shape.closePath();

  const innerDepth = Math.max(0.1, width - bevelThickness * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerDepth,
    bevelEnabled: true,
    bevelThickness,
    bevelSize,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -innerDepth / 2);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  extrudeGeoCache.set(key, geo);
  return geo;
}

function createContouredSeat(seatMat: THREE.Material): THREE.Group {
  const seat = new THREE.Group();
  const cushion = new THREE.Mesh(
    createSymmetricProfileExtrude(
      0.44,
      [
        [-0.24, 0.0],
        [0.24, 0.0],
        [0.26, 0.11],
        [-0.22, 0.13],
      ],
      0.02,
      0.025
    ),
    seatMat
  );
  const backrest = new THREE.Mesh(
    createSymmetricProfileExtrude(
      0.42,
      [
        [-0.24, 0.1],
        [-0.1, 0.1],
        [-0.18, 0.62],
        [-0.31, 0.62],
      ],
      0.02,
      0.025
    ),
    seatMat
  );
  const headrest = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.08, 4, 10), seatMat);
  headrest.scale.set(1.25, 1.0, 0.65);
  headrest.position.set(0, 0.72, -0.25);
  seat.add(cushion, backrest, headrest);
  return seat;
}

let cachedGaugeClusterTex: THREE.CanvasTexture | null = null;
function getGaugeClusterTexture(): THREE.CanvasTexture {
  if (cachedGaugeClusterTex) return cachedGaugeClusterTex;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 192;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#050914';
  ctx.fillRect(0, 0, 512, 192);

  // Subtle carbon weave background & chrome trim border
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 504, 184);

  const drawDial = (
    cx: number,
    cy: number,
    r: number,
    accent: string,
    label: string,
    labels: string[],
    redFromIdx: number
  ) => {
    const faceGrad = ctx.createRadialGradient(cx, cy, r * 0.15, cx, cy, r);
    faceGrad.addColorStop(0, '#0f172a');
    faceGrad.addColorStop(1, '#020617');
    ctx.fillStyle = faceGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, r + 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(cx, cy, r, Math.PI * 0.78, Math.PI * 2.22);
    ctx.stroke();

    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, r - 6, Math.PI * 0.8, Math.PI * 2.2);
    ctx.stroke();

    // Redline warning arc on tachometer
    if (redFromIdx < labels.length - 1) {
      const aRedStart = Math.PI * 0.8 + (redFromIdx / (labels.length - 1)) * Math.PI * 1.4;
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx, cy, r - 6, aRedStart, Math.PI * 2.2);
      ctx.stroke();
    }

    const totalTicks = (labels.length - 1) * 2;
    for (let i = 0; i <= totalTicks; i++) {
      const frac = i / totalTicks;
      const a = Math.PI * 0.8 + frac * Math.PI * 1.4;
      const isMajor = i % 2 === 0;
      const isRed = i / 2 >= redFromIdx;
      const x1 = cx + Math.cos(a) * (r - 2);
      const y1 = cy + Math.sin(a) * (r - 2);
      const x2 = cx + Math.cos(a) * (r - (isMajor ? 14 : 8));
      const y2 = cy + Math.sin(a) * (r - (isMajor ? 14 : 8));
      ctx.strokeStyle = isRed ? '#f87171' : isMajor ? '#f8fafc' : '#64748b';
      ctx.lineWidth = isMajor ? 2.6 : 1.4;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      if (isMajor) {
        const tx = cx + Math.cos(a) * (r - 25);
        const ty = cy + Math.sin(a) * (r - 25) + 4;
        ctx.fillStyle = isRed ? '#fca5a5' : '#e2e8f0';
        ctx.font = 'bold 12px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(labels[i / 2] ?? '', tx, ty);
      }
    }
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(label, cx, cy + 36);
  };

  drawDial(124, 98, 72, '#38bdf8', 'x1000 RPM', ['0', '1', '2', '3', '4', '5', '6', '7', '8'], 7);
  drawDial(388, 98, 72, '#f59e0b', 'KM/H', ['0', '40', '80', '120', '160', '200', '240'], 99);

  // Top LED shift light bar + center digital info screen
  const ledColors = ['#22c55e', '#22c55e', '#22c55e', '#eab308', '#eab308', '#f97316', '#ef4444'];
  for (let li = 0; li < ledColors.length; li++) {
    ctx.fillStyle = ledColors[li];
    ctx.beginPath();
    ctx.arc(216 + li * 13, 20, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#0c1629';
  ctx.fillRect(210, 32, 92, 128);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2;
  ctx.strokeRect(210, 32, 92, 128);
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 14px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('BUDAI', 256, 58);
  ctx.fillStyle = '#fbbf24';
  ctx.fillText('SPORT', 256, 84);
  ctx.fillStyle = '#34d399';
  ctx.fillText('92°C', 256, 112);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = 'bold 11px monospace';
  ctx.fillText('14.1V  AUTO', 256, 138);

  cachedGaugeClusterTex = new THREE.CanvasTexture(c);
  cachedGaugeClusterTex.colorSpace = THREE.SRGBColorSpace;
  return cachedGaugeClusterTex;
}

let cachedInfotainmentTex: THREE.CanvasTexture | null = null;
function getInfotainmentTexture(): THREE.CanvasTexture {
  if (cachedInfotainmentTex) return cachedInfotainmentTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#07101f';
  ctx.fillRect(0, 0, 256, 128);

  // Coastline & harbor route grid
  ctx.fillStyle = '#0c2340';
  ctx.fillRect(0, 0, 108, 128);
  ctx.strokeStyle = '#1e3a5f';
  ctx.lineWidth = 2;
  for (let y = 20; y < 128; y += 26) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }
  for (let x = 28; x < 256; x += 38) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 128);
    ctx.stroke();
  }
  // Highlighted GPS navigation polyline
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(46, 110);
  ctx.lineTo(74, 72);
  ctx.lineTo(154, 62);
  ctx.lineTo(212, 24);
  ctx.stroke();
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.arc(212, 24, 6, 0, Math.PI * 2);
  ctx.fill();

  // Top status bar & bottom dual-zone climate strip
  ctx.fillStyle = 'rgba(4, 8, 18, 0.88)';
  ctx.fillRect(0, 0, 256, 20);
  ctx.fillRect(0, 108, 256, 20);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 10px sans-serif';
  ctx.fillText('GPS · 布袋港區導航', 8, 14);
  ctx.fillStyle = '#34d399';
  ctx.fillText('FM 98.7', 200, 14);
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 9px monospace';
  ctx.fillText('A/C 22°C   SYNC   AUTO', 62, 121);

  cachedInfotainmentTex = new THREE.CanvasTexture(c);
  cachedInfotainmentTex.colorSpace = THREE.SRGBColorSpace;
  return cachedInfotainmentTex;
}

interface SharedCarMaterials {
  trimMat: THREE.MeshStandardMaterial;
  dashTrimMat: THREE.MeshStandardMaterial;
  seatMat: THREE.MeshStandardMaterial;
  alloyAccentMat: THREE.MeshStandardMaterial;
  carbonMat: THREE.MeshStandardMaterial;
  chromeMat: THREE.MeshStandardMaterial;
  glassMat: THREE.MeshPhysicalMaterial;
  amberMat: THREE.MeshStandardMaterial;
  mirrorGlassMat: THREE.MeshStandardMaterial;
  gaugeClusterMat: THREE.MeshBasicMaterial;
  infotainmentMat: THREE.MeshBasicMaterial;
  needleMat: THREE.MeshBasicMaterial;
}

let cachedCarMats: SharedCarMaterials | null = null;
function getSharedCarMaterials(): SharedCarMaterials {
  if (!cachedCarMats) {
    cachedCarMats = {
      trimMat: new THREE.MeshStandardMaterial({
        color: 0x161922,
        roughness: 0.82,
        metalness: 0.14,
        envMapIntensity: 0.32,
      }),
      dashTrimMat: new THREE.MeshStandardMaterial({
        color: 0x1f2533,
        roughness: 0.68,
        metalness: 0.18,
        envMapIntensity: 0.4,
      }),
      seatMat: new THREE.MeshStandardMaterial({
        color: 0x222630,
        roughness: 0.78,
        metalness: 0.08,
      }),
      alloyAccentMat: new THREE.MeshStandardMaterial({
        color: 0x94a3b8,
        roughness: 0.28,
        metalness: 0.82,
        envMapIntensity: 0.85,
      }),
      carbonMat: new THREE.MeshStandardMaterial({
        color: 0x1e2430,
        roughness: 0.4,
        metalness: 0.42,
        envMapIntensity: 0.6,
      }),
      chromeMat: new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        roughness: 0.16,
        metalness: 0.92,
        envMapIntensity: 1.0,
      }),
      glassMat: new THREE.MeshPhysicalMaterial({
        color: 0x0f2136,
        metalness: 0.06,
        roughness: 0.04,
        transparent: true,
        opacity: 0.19,
        depthWrite: false,
        clearcoat: 0.98,
        clearcoatRoughness: 0.04,
        envMapIntensity: 1.1,
      }),
      amberMat: new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xd97706,
        emissiveIntensity: 0.75,
        roughness: 0.25,
      }),
      mirrorGlassMat: new THREE.MeshStandardMaterial({
        color: 0xcbd5e1,
        metalness: 0.98,
        roughness: 0.04,
        envMapIntensity: 1.25,
      }),
      gaugeClusterMat: new THREE.MeshBasicMaterial({
        map: getGaugeClusterTexture(),
      }),
      infotainmentMat: new THREE.MeshBasicMaterial({
        map: getInfotainmentTexture(),
      }),
      needleMat: new THREE.MeshBasicMaterial({
        color: 0xf97316,
      }),
    };
  }
  return cachedCarMats;
}

const plateMatCache = new Map<string, THREE.MeshBasicMaterial>();
function getPlateMat(code: string, bg = '#f8fafc', fg = '#0f172a'): THREE.MeshBasicMaterial {
  const k = `${code}_${bg}_${fg}`;
  let m = plateMatCache.get(k);
  if (!m) {
    m = new THREE.MeshBasicMaterial({ map: createPlateTexture(code, bg, fg) });
    plateMatCache.set(k, m);
  }
  return m;
}

export function createVehicleMesh(
  kind: VehicleKind,
  primaryHex: number,
  shadowTex: THREE.Texture,
  isSoftwareGl: boolean,
  streetVariant?: TaiwanStreetCarVariant,
  isTrafficNpc = false
): VehicleVisual {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const driverAnchor = new THREE.Group();
  const passengerAnchor = new THREE.Group();
  bodyPivot.add(driverAnchor, passengerAnchor);

  const isHeroAltis60th = streetVariant?.customEdition === 'altis_60th_hybrid';

  const paintMat: THREE.MeshStandardMaterial = isTrafficNpc
    ? new THREE.MeshStandardMaterial({
        color: primaryHex,
        map: kind === 'pickup' || kind === 'police' ? getSteelTex(0xffffff) : null,
        metalness: kind === 'sports' ? 0.42 : 0.3,
        roughness: kind === 'sports' ? 0.24 : 0.32,
        envMapIntensity: 0.85,
      })
    : new THREE.MeshPhysicalMaterial({
        color: primaryHex,
        map: kind === 'pickup' || kind === 'police' ? getSteelTex(0xffffff) : null,
        normalMap: isSoftwareGl ? null : getFlakeNormal(),
        normalScale: new THREE.Vector2(isHeroAltis60th ? 0.025 : 0.06, isHeroAltis60th ? 0.025 : 0.06),
        metalness: isHeroAltis60th ? 0.24 : kind === 'pickup' ? 0.3 : kind === 'sports' ? 0.36 : 0.32,
        roughness: isHeroAltis60th ? 0.36 : kind === 'sports' ? 0.2 : 0.25,
        clearcoat: isSoftwareGl ? 0.24 : isHeroAltis60th ? 0.68 : 1.0,
        clearcoatRoughness: isHeroAltis60th ? 0.16 : 0.06,
        envMapIntensity: isHeroAltis60th ? 0.92 : 1.08,
      });

  const {
    trimMat,
    dashTrimMat,
    seatMat,
    alloyAccentMat,
    carbonMat,
    chromeMat,
    glassMat: sharedGlassMat,
    amberMat,
    mirrorGlassMat,
    gaugeClusterMat,
    infotainmentMat,
    needleMat,
  } = getSharedCarMaterials();
  const glassMat = sharedGlassMat.clone();
  if (isHeroAltis60th) {
    glassMat.color.setHex(0x1f242b);
    glassMat.opacity = 0.24;
  }
  const glassMeshes: THREE.Mesh[] = [];

  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfff9e6,
    emissive: 0xffe4a0,
    emissiveIntensity: 0.95,
    roughness: 0.18,
  });

  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0xef4444,
    emissiveIntensity: 0.85,
    roughness: 0.22,
  });

  const wheels: THREE.Group[] = [];
  const frontSteerPivots: THREE.Group[] = [];
  const rimMeshes: THREE.Mesh[] = [];
  const wheelDims: Array<{ radius: number; width: number }> = [];
  let steeringWheel: THREE.Group | undefined;
  let tachNeedleMesh: THREE.Mesh | undefined;
  let speedNeedleMesh: THREE.Mesh | undefined;
  let gearShifterMesh: THREE.Mesh | undefined;

  if (kind === 'scooter') {
    const scooterShadow = createContactShadowPlane(1.05, 2.15, shadowTex);
    root.add(scooterShadow);

    const frameProfile: Array<[number, number]> = [
      [-0.78, 0.44],
      [-0.22, 0.3],
      [0.36, 0.3],
      [0.72, 0.46],
      [0.78, 0.94],
      [0.54, 1.04],
      [0.42, 0.46],
      [-0.14, 0.46],
      [-0.24, 0.78],
      [-0.82, 0.76],
    ];
    const bodyGeo = createSymmetricProfileExtrude(0.46, frameProfile, 0.04, 0.05);
    const body = new THREE.Mesh(bodyGeo, paintMat);
    body.castShadow = true;
    bodyPivot.add(body);

    const deck = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.05, 0.56), trimMat);
    deck.position.set(0, 0.47, 0.14);
    bodyPivot.add(deck);

    const seatBase = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.64), trimMat);
    seatBase.position.set(0, 0.84, -0.44);
    const seatBolster = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.08, 0.28), carbonMat);
    seatBolster.position.set(0, 0.91, -0.6);
    bodyPivot.add(seatBase, seatBolster);

    const grabRail = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.025, 8, 16, Math.PI), chromeMat);
    grabRail.rotation.x = Math.PI / 2;
    grabRail.rotation.z = Math.PI;
    grabRail.position.set(0, 0.85, -0.78);
    bodyPivot.add(grabRail);

    if (streetVariant?.customEdition === 'delivery_scooter') {
      const deliveryBox = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.34, 0.42),
        new THREE.MeshStandardMaterial({ color: primaryHex, roughness: 0.42, metalness: 0.12 })
      );
      deliveryBox.position.set(0, 1.09, -0.68);
      deliveryBox.castShadow = true;
      const boxStripe = new THREE.Mesh(
        new THREE.BoxGeometry(0.435, 0.055, 0.435),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0x334155, emissiveIntensity: 0.25, roughness: 0.35 })
      );
      boxStripe.position.set(0, 1.1, -0.68);
      bodyPivot.add(deliveryBox, boxStripe);
    }

    const frontFender = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.32, 0.18, 14, 1, false, -0.4, 1.8),
      paintMat
    );
    frontFender.rotation.z = Math.PI / 2;
    frontFender.position.set(0, 0.3, 0.68);
    bodyPivot.add(frontFender);

    [-0.1, 0.1].forEach((fx) => {
      const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.54, 8), chromeMat);
      fork.position.set(fx, 0.54, 0.64);
      fork.rotation.x = 0.22;
      bodyPivot.add(fork);
    });

    const handleGroup = new THREE.Group();
    handleGroup.position.set(0, 1.12, 0.5);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.78, 8), trimMat);
    bar.rotation.z = Math.PI / 2;
    handleGroup.add(bar);

    const cowl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.18, 0.22), paintMat);
    cowl.position.set(0, 0.03, 0.06);
    handleGroup.add(cowl);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.22, 0.04), glassMat);
    visor.position.set(0, 0.18, 0.04);
    visor.rotation.x = -0.35;
    glassMeshes.push(visor);
    handleGroup.add(visor);

    const headLamp = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.11, 0.08), headlightMat);
    headLamp.position.set(0, 0.02, 0.17);
    const scooterClusterTilt = new THREE.Group();
    scooterClusterTilt.position.set(0, 0.115, -0.055);
    scooterClusterTilt.rotation.x = -0.55;
    const scooterClusterFace = new THREE.Group();
    scooterClusterFace.rotation.y = Math.PI;
    const scooterLcd = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.082), gaugeClusterMat);
    const scNeedleGeo = new THREE.PlaneGeometry(0.005, 0.026);
    scNeedleGeo.translate(0, 0.01, 0);
    const scTach = new THREE.Mesh(scNeedleGeo, needleMat);
    scTach.position.set(-0.052, -0.002, 0.003);
    scTach.rotation.z = 2.25;
    const scSpeed = new THREE.Mesh(scNeedleGeo, needleMat);
    scSpeed.position.set(0.052, -0.002, 0.003);
    scSpeed.rotation.z = 2.25;
    scooterClusterFace.add(scooterLcd, scTach, scSpeed);
    scooterClusterTilt.add(scooterClusterFace);
    tachNeedleMesh = scTach;
    speedNeedleMesh = scSpeed;
    handleGroup.add(headLamp, scooterClusterTilt);

    [-0.3, 0.3].forEach((mx) => {
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.2, 6), trimMat);
      stalk.position.set(mx, 0.1, 0);
      stalk.rotation.z = mx < 0 ? 0.35 : -0.35;
      const mir = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.07, 0.04), trimMat);
      mir.position.set(mx * 1.18, 0.2, 0);
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.13, 8), carbonMat);
      grip.rotation.z = Math.PI / 2;
      grip.position.set(mx * 1.15, 0, 0);
      const lever = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.014, 0.02), chromeMat);
      lever.position.set(mx * 1.05, 0, 0.05);
      handleGroup.add(stalk, mir, grip, lever);
    });
    bodyPivot.add(handleGroup);
    steeringWheel = handleGroup;

    const apronLight = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.09, 0.06), headlightMat);
    apronLight.position.set(0, 0.72, 0.78);
    const tailLamp = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.1, 0.06), taillightMat);
    tailLamp.position.set(0, 0.72, -0.85);
    const plateMat = new THREE.MeshBasicMaterial({ map: createPlateTexture('MXY-128', '#f8fafc', '#0f172a') });
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.02), plateMat);
    plate.position.set(0, 0.56, -0.84);
    bodyPivot.add(apronLight, tailLamp, plate);

    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.68, 10), trimMat);
    exhaust.rotation.x = Math.PI / 2;
    exhaust.rotation.z = -0.06;
    exhaust.position.set(0.29, 0.32, -0.45);
    const heatShield = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.09, 0.46), chromeMat);
    heatShield.position.set(0.34, 0.32, -0.45);
    bodyPivot.add(exhaust, heatShield);

    driverAnchor.position.set(0, 0.44, -0.22);
    passengerAnchor.position.set(0, 0.49, -0.58);

    const frontPivot = new THREE.Group();
    frontPivot.position.set(0, 0.27, 0.68);
    const fw = createWheel(0.27, 0.14, 0xd4d8e0, 0xeab308);
    frontPivot.add(fw.wheel);
    root.add(frontPivot);
    wheels.push(fw.wheel);
    rimMeshes.push(fw.rimMesh);
    wheelDims.push({ radius: 0.27, width: 0.14 });
    frontSteerPivots.push(frontPivot);

    const rw = createWheel(0.27, 0.16, 0xd4d8e0, 0xeab308);
    rw.wheel.position.set(0, 0.27, -0.62);
    root.add(rw.wheel);
    wheels.push(rw.wheel);
    rimMeshes.push(rw.rimMesh);
    wheelDims.push({ radius: 0.27, width: 0.16 });

    return {
      root,
      bodyPivot,
      contactShadow: root.children.find((c) => Boolean(c.userData?.shadowMatPair)) as THREE.Mesh ?? null,
      shadowCasters: collectShadowCasters(root),
      driverAnchor,
      passengerAnchor,
      steeringWheel,
      tachNeedleMesh,
      speedNeedleMesh,
      cockpitEyeOffset: { x: 0, y: 1.28, z: -0.18 },
      wheels,
      frontSteerPivots,
      rimMeshes,
      wheelDims,
      rimStyle: 'classic_5spoke',
      rimColorHex: 0xd4d8e0,
      paintFinish: 'gloss',
      spoilerStyle: 'none',
      neonColorHex: null,
      paintMat,
      taillightMat,
      headlightMat,
      glassMeshes,
      glassMat,
      glassBroken: false,
    };
  }

  if (kind === 'boat') {
    const boatShadow = createContactShadowPlane(2.6, 5.6, shadowTex);
    root.add(boatShadow);

    const deckMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.42,
      metalness: 0.08,
      envMapIntensity: 0.65,
    });
    const teakMat = new THREE.MeshStandardMaterial({
      color: 0x9a6539,
      roughness: 0.72,
      metalness: 0.04,
    });

    // Sculpted V-hull
    const hullProfile: Array<[number, number]> = [
      [-2.55, 0.12],
      [1.85, 0.12],
      [2.75, 0.56],
      [2.65, 0.88],
      [-2.5, 0.84],
    ];
    const hullGeo = createSymmetricProfileExtrude(2.08, hullProfile, 0.08, 0.12);
    const hull = new THREE.Mesh(hullGeo, paintMat);
    hull.castShadow = true;
    hull.receiveShadow = true;
    bodyPivot.add(hull);

    // Tapered bow nose cone
    const bowNose = new THREE.Mesh(new THREE.ConeGeometry(1.06, 1.8, 4), paintMat);
    bowNose.rotation.x = Math.PI / 2;
    bowNose.rotation.y = Math.PI / 4;
    bowNose.scale.set(1.0, 1.0, 0.48);
    bowNose.position.set(0, 0.54, 2.95);
    bowNose.castShadow = true;
    bodyPivot.add(bowNose);

    // White gunwale & teak cockpit floor
    const gunwale = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.12, 4.9), deckMat);
    gunwale.position.set(0, 0.9, -0.02);
    const teakFloor = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.08, 3.3), teakMat);
    teakFloor.position.set(0, 0.56, -0.45);
    bodyPivot.add(gunwale, teakFloor);

    // Bow sunpad + chrome bow rail
    const bowPad = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.12, 1.4), deckMat);
    bowPad.position.set(0, 0.96, 1.55);
    bodyPivot.add(bowPad);

    // Tinted wraparound marine windshield
    const wsCenter = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.52, 0.07), glassMat);
    wsCenter.position.set(0, 1.2, 0.72);
    wsCenter.rotation.x = -0.58;
    wsCenter.renderOrder = 3;
    glassMeshes.push(wsCenter);
    bodyPivot.add(wsCenter);

    // Helm console & stainless steering wheel + marine instruments & throttle binnacle
    const consoleBox = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.58, 0.56), deckMat);
    consoleBox.position.set(0.32, 0.88, 0.42);
    const marineClusterTilt = new THREE.Group();
    marineClusterTilt.position.set(0.34, 1.155, 0.145);
    marineClusterTilt.rotation.x = -0.26;
    const marineClusterFace = new THREE.Group();
    marineClusterFace.rotation.y = Math.PI;
    const marineGauge = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.16), gaugeClusterMat);
    const mNeedleGeo = new THREE.PlaneGeometry(0.008, 0.052);
    mNeedleGeo.translate(0, 0.019, 0);
    const marineTach = new THREE.Mesh(mNeedleGeo, needleMat);
    marineTach.position.set(-0.108, -0.002, 0.004);
    marineTach.rotation.z = 2.25;
    const marineSpeed = new THREE.Mesh(mNeedleGeo, needleMat);
    marineSpeed.position.set(0.108, -0.002, 0.004);
    marineSpeed.rotation.z = 2.25;
    marineClusterFace.add(marineGauge, marineTach, marineSpeed);
    marineClusterTilt.add(marineClusterFace);
    tachNeedleMesh = marineTach;
    speedNeedleMesh = marineSpeed;

    const marineChart = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.14), infotainmentMat);
    marineChart.position.set(-0.02, 1.14, 0.15);
    marineChart.rotation.y = Math.PI;
    marineChart.rotation.x = -0.24;
    const boatThrottle = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.16, 8), chromeMat);
    boatThrottle.position.set(0.68, 1.16, 0.24);
    boatThrottle.rotation.x = 0.25;
    gearShifterMesh = boatThrottle;

    const helmGroup = new THREE.Group();
    helmGroup.position.set(0.34, 1.07, 0.11);
    helmGroup.rotation.x = -0.42;
    const helmRim = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.02, 8, 22), chromeMat);
    const helmHub = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.04, 12), trimMat);
    helmHub.rotation.x = Math.PI / 2;
    const helmSpokeH = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.024, 0.018), chromeMat);
    const helmSpokeV = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.14, 0.018), chromeMat);
    helmSpokeV.position.y = -0.07;
    const helmTopMarker = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.026, 0.044), needleMat);
    helmTopMarker.position.set(0, 0.155, 0);
    helmGroup.add(helmRim, helmHub, helmSpokeH, helmSpokeV, helmTopMarker);
    bodyPivot.add(consoleBox, marineClusterTilt, marineChart, boatThrottle, helmGroup);
    steeringWheel = helmGroup;

    // Captain & passenger seats
    const helmSeat = createContouredSeat(deckMat);
    helmSeat.position.set(0.34, 0.62, -0.32);
    const coSeat = createContouredSeat(deckMat);
    coSeat.position.set(-0.42, 0.62, -0.32);
    const sternBench = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.44, 0.54), deckMat);
    sternBench.position.set(0, 0.78, -1.75);
    bodyPivot.add(helmSeat, coSeat, sternBench);

    driverAnchor.position.set(0.36, 0.54, -0.32);
    passengerAnchor.position.set(-0.38, 0.54, -0.32);

    // Outboard motor + arch spotlight
    const outboard = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.82, 0.56), trimMat);
    outboard.position.set(0, 0.76, -2.62);
    const cowlStripe = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.12, 0.58), paintMat);
    cowlStripe.position.set(0, 1.02, -2.62);
    const radarArch = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.06, 8, 18, Math.PI), chromeMat);
    radarArch.position.set(0, 1.0, -1.25);
    bodyPivot.add(outboard, cowlStripe, radarArch);

    // Marine bow headlights & stern/port/starboard lights
    const bowLampL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 0.08), headlightMat);
    bowLampL.position.set(-0.48, 0.88, 2.52);
    const bowLampR = bowLampL.clone();
    bowLampR.position.x = 0.48;
    const sternLamp = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), taillightMat);
    sternLamp.position.set(0, 1.98, -1.25);
    bodyPivot.add(bowLampL, bowLampR, sternLamp);

    return {
      root,
      bodyPivot,
      contactShadow: root.children.find((c) => Boolean(c.userData?.shadowMatPair)) as THREE.Mesh ?? null,
      shadowCasters: collectShadowCasters(root),
      driverAnchor,
      passengerAnchor,
      steeringWheel,
      tachNeedleMesh,
      speedNeedleMesh,
      gearShifterMesh,
      cockpitEyeOffset: { x: 0.36, y: 1.30, z: -0.25 },
      wheels,
      frontSteerPivots,
      rimMeshes,
      wheelDims,
      rimStyle: 'classic_5spoke',
      rimColorHex: 0xd4d8e0,
      paintFinish: 'gloss',
      spoilerStyle: 'none',
      neonColorHex: null,
      paintMat,
      taillightMat,
      headlightMat,
      glassMeshes,
      glassMat,
      glassBroken: false,
    };
  }

  // --- 4-WHEEL VEHICLES ---
  const isSports = kind === 'sports';
  const isSuv = kind === 'suv';
  const isPickup = kind === 'pickup';
  const isPolice = kind === 'police';
  const isHatchback = streetVariant?.bodyStyle === 'hatchback';
  const streetId = streetVariant?.id;
  const streetYear = streetVariant?.year ?? 2016;

  const length = isPickup
    ? 5.20
    : isSuv
      ? 4.68
      : isHeroAltis60th
        ? 4.63
        : isHatchback
          ? 4.30
          : streetId === 'toyota_camry' || streetId === 'nissan_teana'
            ? 4.88
            : streetId === 'toyota_altis' || streetId === 'nissan_sentra'
              ? 4.63
              : isPolice
                ? 4.72
                : isSports
                  ? 4.55
                  : 4.64;
  const halfL = length / 2;
  const width = isPickup
    ? 1.88
    : isSuv
      ? 1.86
      : isHeroAltis60th
        ? 1.78
        : isHatchback
          ? 1.76
          : streetId === 'toyota_camry' || streetId === 'nissan_teana'
            ? 1.84
            : streetId === 'toyota_altis' || streetId === 'nissan_sentra'
              ? 1.78
              : isPolice
                ? 1.84
                : isSports
                  ? 1.92
                  : 1.80;
  const wheelRadius = isPickup ? 0.43 : isSuv ? 0.40 : isHeroAltis60th ? 0.34 : 0.35;
  const wheelY = wheelRadius;
  const axleFrontZ = length * (isHeroAltis60th ? 0.306 : isSports ? 0.32 : 0.315);
  const axleRearZ = -length * (isHeroAltis60th ? 0.294 : isHatchback ? 0.325 : isSports ? 0.31 : 0.305);
  const trackHalfX = width * 0.465;

  const contactShadow = createContactShadowPlane(width * 1.32, length * 1.15, shadowTex);
  root.add(contactShadow);

  const underbody = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.88, 0.16, length * 0.94),
    trimMat
  );
  underbody.position.set(0, wheelRadius * 0.62, 0);
  bodyPivot.add(underbody);

  const archGeo = new THREE.TorusGeometry(wheelRadius + 0.085, 0.07, 8, 16, Math.PI);
  archGeo.rotateY(Math.PI / 2);
  const archMat = isPickup || isSuv ? trimMat : paintMat;
  [
    [-width * 0.47, axleFrontZ],
    [width * 0.47, axleFrontZ],
    [-width * 0.47, axleRearZ],
    [width * 0.47, axleRearZ],
  ].forEach(([ax, az]) => {
    const arch = new THREE.Mesh(archGeo, archMat);
    arch.position.set(ax, wheelRadius * 0.96, az);
    bodyPivot.add(arch);
  });

  // Detailed 3D Interior Cabin (1:1 real-world cabin seating & cockpit scale)
  const interiorY = isPickup ? 0.72 : isSuv ? 0.68 : isSports ? 0.40 : 0.50;
  const seatZ = isPickup ? 0.12 : isSuv ? -0.05 : -0.18;
  const seatL = createContouredSeat(seatMat);
  seatL.position.set(0.36, interiorY, seatZ);
  const seatR = createContouredSeat(seatMat);
  seatR.position.set(-0.36, interiorY, seatZ);
  bodyPivot.add(seatL, seatR);

  // Merge static cabin dark-trim geometries into a single draw call for optimal FPS
  const dashZ = seatZ + 0.58;
  const dashY = interiorY + 0.4;
  const cabinDarkParts: THREE.BufferGeometry[] = [];
  const cabinAlloyParts: THREE.BufferGeometry[] = [];
  const addBox = (
    list: THREE.BufferGeometry[],
    w: number,
    h: number,
    d: number,
    px: number,
    py: number,
    pz: number,
    rx = 0
  ) => {
    const g = new THREE.BoxGeometry(w, h, d);
    if (rx !== 0) g.rotateX(rx);
    g.translate(px, py, pz);
    list.push(g);
  };

  // Main upper & lower dashboard + sculpted instrument cowl binnacle
  addBox(cabinDarkParts, width * 0.78, 0.22, 0.42, 0, dashY, dashZ);
  addBox(cabinDarkParts, 0.48, 0.19, 0.24, 0.39, dashY + 0.13, dashZ - 0.08);
  // Center stack + console tunnel + center armrest + dual cupholder bezel
  addBox(cabinDarkParts, 0.3, 0.46, 0.98, 0, interiorY + 0.16, seatZ + 0.12);
  addBox(cabinDarkParts, 0.25, 0.12, 0.36, 0, interiorY + 0.38, seatZ - 0.12);
  addBox(cabinDarkParts, 0.19, 0.035, 0.17, 0, interiorY + 0.4, seatZ + 0.04);
  // Left & Right Door Cards, Armrests & Inner Window Sills
  addBox(cabinDarkParts, 0.085, 0.28, 0.98, width * 0.38, interiorY + 0.26, seatZ + 0.05);
  addBox(cabinDarkParts, 0.085, 0.28, 0.98, -width * 0.38, interiorY + 0.26, seatZ + 0.05);
  // Dark headliner ceiling + Inner A/B-Pillar Cabin Trim + Rearview Mirror & Visors
  const roofH = isPickup ? 1.66 : isSuv ? 1.60 : isHatchback ? 1.40 : isSports ? 1.24 : 1.34;
  addBox(cabinDarkParts, width * 0.68, 0.032, 0.86, 0, roofH - 0.015, seatZ + 0.04);
  addBox(cabinDarkParts, 0.052, 0.46, 0.075, width * 0.36, dashY + 0.36, dashZ - 0.08, -0.72);
  addBox(cabinDarkParts, 0.052, 0.46, 0.075, -width * 0.36, dashY + 0.36, dashZ - 0.08, -0.72);
  addBox(cabinDarkParts, 0.19, 0.06, 0.036, 0, roofH - 0.07, dashZ - 0.12, 0.15);
  addBox(cabinDarkParts, 0.32, 0.09, 0.02, 0.32, roofH - 0.04, dashZ - 0.16, -0.45);
  addBox(cabinDarkParts, 0.32, 0.09, 0.02, -0.32, roofH - 0.04, dashZ - 0.16, -0.45);
  // Steering column shroud
  addBox(cabinDarkParts, 0.11, 0.1, 0.26, 0.36, dashY + 0.06, dashZ - 0.16, -0.3);

  // Metallic interior accents (AC vents, cupholder rings, door pull handles, AC dials, pedals)
  addBox(cabinAlloyParts, 0.12, 0.055, 0.02, -0.1, dashY + 0.09, dashZ - 0.21);
  addBox(cabinAlloyParts, 0.12, 0.055, 0.02, 0.1, dashY + 0.09, dashZ - 0.21);
  addBox(cabinAlloyParts, 0.16, 0.018, 0.26, 0, interiorY + 0.395, seatZ + 0.18);
  addBox(cabinAlloyParts, 0.13, 0.025, 0.02, 0, dashY + 0.03, dashZ - 0.21);
  addBox(cabinAlloyParts, 0.018, 0.032, 0.12, width * 0.34, interiorY + 0.33, seatZ + 0.22);
  addBox(cabinAlloyParts, 0.018, 0.032, 0.12, -width * 0.34, interiorY + 0.33, seatZ + 0.22);
  // Gas & brake pedals in footwell
  addBox(cabinAlloyParts, 0.045, 0.12, 0.02, 0.28, interiorY + 0.05, dashZ - 0.08, -0.42);
  addBox(cabinAlloyParts, 0.075, 0.085, 0.02, 0.39, interiorY + 0.06, dashZ - 0.08, -0.35);

  const mergedCabinMesh = new THREE.Mesh(mergeSimpleParts(cabinDarkParts), dashTrimMat);
  const mergedAlloyMesh = new THREE.Mesh(mergeSimpleParts(cabinAlloyParts), alloyAccentMat);
  const interiorMirrorFace = new THREE.Mesh(new THREE.PlaneGeometry(0.165, 0.046), mirrorGlassMat);
  interiorMirrorFace.position.set(0, roofH - 0.072, dashZ - 0.141);
  interiorMirrorFace.rotation.y = Math.PI;
  interiorMirrorFace.rotation.x = -0.15;
  bodyPivot.add(mergedCabinMesh, mergedAlloyMesh, interiorMirrorFace);

  // Illuminated Gauge Cluster + Live Rotating Tachometer & Speedometer Needles
  const clusterTiltGroup = new THREE.Group();
  clusterTiltGroup.position.set(0.36, dashY + 0.136, dashZ - 0.192);
  clusterTiltGroup.rotation.x = -0.18;
  const clusterFaceGroup = new THREE.Group();
  clusterFaceGroup.rotation.y = Math.PI;
  const clusterBezel = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.16, 0.016), dashTrimMat);
  clusterBezel.position.set(0, 0, -0.01);
  const gaugePanel = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.145), gaugeClusterMat);

  const needleGeo = new THREE.PlaneGeometry(0.0075, 0.048);
  needleGeo.translate(0, 0.017, 0);
  const hubGeo = new THREE.CircleGeometry(0.011, 10);

  const tachNeedle = new THREE.Mesh(needleGeo, needleMat);
  tachNeedle.position.set(-0.095, -0.002, 0.004);
  tachNeedle.rotation.z = 2.25;
  const tachHub = new THREE.Mesh(hubGeo, carbonMat);
  tachHub.position.set(-0.095, -0.002, 0.005);

  const speedNeedle = new THREE.Mesh(needleGeo, needleMat);
  speedNeedle.position.set(0.095, -0.002, 0.004);
  speedNeedle.rotation.z = 2.25;
  const speedHub = new THREE.Mesh(hubGeo, carbonMat);
  speedHub.position.set(0.095, -0.002, 0.005);

  clusterFaceGroup.add(clusterBezel, gaugePanel, tachNeedle, tachHub, speedNeedle, speedHub);
  clusterTiltGroup.add(clusterFaceGroup);
  bodyPivot.add(clusterTiltGroup);
  tachNeedleMesh = tachNeedle;
  speedNeedleMesh = speedNeedle;

  // Center GPS Infotainment Screen
  const gpsScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.12), infotainmentMat);
  gpsScreen.position.set(0, dashY + 0.145, dashZ - 0.19);
  gpsScreen.rotation.y = Math.PI;
  gpsScreen.rotation.x = -0.12;
  bodyPivot.add(gpsScreen);

  // Center Console Gear Shifter Stick (rotates by gear)
  const shifterGroup = new THREE.Group();
  shifterGroup.position.set(0, interiorY + 0.39, seatZ + 0.19);
  const stalkGeo = new THREE.CylinderGeometry(0.012, 0.016, 0.13, 8);
  stalkGeo.translate(0, 0.065, 0);
  const knobGeo = new THREE.SphereGeometry(0.026, 8, 8);
  knobGeo.translate(0, 0.135, 0);
  const shifterMesh = new THREE.Mesh(stalkGeo, alloyAccentMat);
  const shifterKnob = new THREE.Mesh(knobGeo, carbonMat);
  shifterMesh.add(shifterKnob);
  shifterGroup.add(shifterMesh);
  bodyPivot.add(shifterGroup);
  gearShifterMesh = shifterMesh;

  // Sculpted 3-Spoke Sport Steering Wheel with 12-o'clock alignment stripe & paddle shifters
  const steerGroup = new THREE.Group();
  steerGroup.position.set(0.36, dashY + 0.095, dashZ - 0.255);
  steerGroup.rotation.x = -0.34;
  const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(0.138, 0.0185, 10, 26), trimMat);
  const wheelTopStripe = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.024, 0.04), needleMat);
  wheelTopStripe.position.set(0, 0.138, 0);
  const wheelCenter = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.036, 12), carbonMat);
  wheelCenter.rotation.x = Math.PI / 2;
  const hornCrest = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.04, 10), alloyAccentMat);
  hornCrest.rotation.x = Math.PI / 2;
  const spokeH = new THREE.Mesh(new THREE.BoxGeometry(0.248, 0.024, 0.02), alloyAccentMat);
  spokeH.position.y = -0.012;
  const spokeV = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.125, 0.02), alloyAccentMat);
  spokeV.position.y = -0.066;
  const paddleL = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.088, 0.01), alloyAccentMat);
  paddleL.position.set(0.088, 0.012, 0.024);
  const paddleR = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.088, 0.01), alloyAccentMat);
  paddleR.position.set(-0.088, 0.012, 0.024);
  steerGroup.add(wheelRim, wheelTopStripe, wheelCenter, hornCrest, spokeH, spokeV, paddleL, paddleR);
  bodyPivot.add(steerGroup);
  steeringWheel = steerGroup;

  // Driver (Taiwan LHD +X) & Passenger (-X) anchors + First-Person Cockpit Eye Anchor
  driverAnchor.position.set(0.36, interiorY - 0.08, seatZ);
  passengerAnchor.position.set(-0.36, interiorY - 0.08, seatZ);
  const cockpitEyeOffset = {
    x: 0.36,
    y: interiorY + (isSports ? 0.54 : isPickup ? 0.64 : 0.60),
    z: seatZ + 0.11,
  };

  if (isPickup) {
    const noseProfile: Array<[number, number]> = [
      [-0.1, 0.42],
      [halfL - 0.06, 0.42],
      [halfL, 0.56],
      [halfL - 0.05, 1.02],
      [0.65, 1.12],
      [-0.1, 1.12],
    ];
    const noseGeo = createSymmetricProfileExtrude(width * 0.94, noseProfile, 0.06, 0.07);
    const nose = new THREE.Mesh(noseGeo, paintMat);
    nose.castShadow = true;
    nose.receiveShadow = true;
    bodyPivot.add(nose);

    const cabBaseProfile: Array<[number, number]> = [
      [-0.45, 0.45],
      [0.75, 0.45],
      [0.72, 1.14],
      [-0.45, 1.14],
    ];
    const cabBase = new THREE.Mesh(
      createSymmetricProfileExtrude(width * 0.9, cabBaseProfile, 0.05, 0.06),
      paintMat
    );
    cabBase.castShadow = true;
    bodyPivot.add(cabBase);

    // Roof cap & A/B/C pillars leaving glass translucent (1:1 pickup height ~1.76m)
    const cabRoof = new THREE.Mesh(
      createSymmetricProfileExtrude(
        width * 0.82,
        [
          [-0.4, 1.66],
          [0.34, 1.66],
          [0.3, 1.76],
          [-0.38, 1.76],
        ],
        0.03,
        0.04
      ),
      paintMat
    );
    cabRoof.castShadow = true;
    bodyPivot.add(cabRoof);

    // Translucent windshield & side window wrap
    const glassProfile: Array<[number, number]> = [
      [-0.38, 1.15],
      [0.66, 1.15],
      [0.32, 1.66],
      [-0.36, 1.66],
    ];
    const winGeo = createSymmetricProfileExtrude(width * 0.84, glassProfile, 0.02, 0.02);
    const winMesh = new THREE.Mesh(winGeo, glassMat);
    winMesh.renderOrder = 3;
    glassMeshes.push(winMesh);
    bodyPivot.add(winMesh);

    // A-Pillars
    [-width * 0.4, width * 0.4].forEach((px) => {
      const aPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.56, 8), paintMat);
      aPillar.position.set(px, 1.38, 0.5);
      aPillar.rotation.x = -0.58;
      const rearPillar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.48, 0.14), paintMat);
      rearPillar.position.set(px, 1.38, -0.36);
      bodyPivot.add(aPillar, rearPillar);
    });

    [-width * 0.48, width * 0.48].forEach((sx) => {
      const step = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 1.45), trimMat);
      step.position.set(sx, 0.36, 0.15);
      bodyPivot.add(step);
    });

    const bedFloor = new THREE.Mesh(new THREE.BoxGeometry(width * 0.86, 0.24, 1.95), trimMat);
    bedFloor.position.set(0, 0.62, -1.42);
    bodyPivot.add(bedFloor);

    const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.56, 1.98), paintMat);
    sideL.position.set(-width * 0.43, 0.9, -1.42);
    sideL.castShadow = true;
    const sideR = sideL.clone();
    sideR.position.x = width * 0.43;
    const tailgate = new THREE.Mesh(new THREE.BoxGeometry(width * 0.94, 0.56, 0.14), paintMat);
    tailgate.position.set(0, 0.9, -halfL + 0.08);
    tailgate.castShadow = true;
    bodyPivot.add(sideL, sideR, tailgate);

    const fBumper = new THREE.Mesh(new THREE.BoxGeometry(width * 0.98, 0.22, 0.18), trimMat);
    fBumper.position.set(0, 0.42, halfL + 0.02);
    const rBumper = new THREE.Mesh(new THREE.BoxGeometry(width * 0.98, 0.2, 0.18), trimMat);
    rBumper.position.set(0, 0.44, -halfL - 0.02);
    bodyPivot.add(fBumper, rBumper);

    // Pickup Rollbar behind cab
    const rollBar = new THREE.Mesh(new THREE.TorusGeometry(width * 0.41, 0.055, 8, 16, Math.PI), chromeMat);
    rollBar.position.set(0, 1.15, -0.52);
    bodyPivot.add(rollBar);

    const crate1 = new THREE.Mesh(
      new THREE.BoxGeometry(0.7, 0.36, 0.56),
      new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.6 })
    );
    crate1.position.set(-0.34, 0.92, -1.25);
    const crate2 = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 0.34, 0.55),
      new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.6 })
    );
    crate2.position.set(0.36, 0.91, -1.6);
    const cooler = new THREE.Mesh(
      new THREE.BoxGeometry(0.64, 0.38, 0.46),
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.45 })
    );
    cooler.position.set(-0.32, 0.93, -1.85);
    bodyPivot.add(crate1, crate2, cooler);

    if (streetVariant?.customEdition === 'harbor_freight') {
      const cargoCanopy = new THREE.Mesh(
        new THREE.BoxGeometry(width * 0.88, 0.78, 1.88),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45, metalness: 0.08 })
      );
      cargoCanopy.position.set(0, 1.46, -1.42);
      cargoCanopy.castShadow = true;
      const canopyBand = new THREE.Mesh(
        new THREE.BoxGeometry(width * 0.895, 0.14, 1.89),
        new THREE.MeshStandardMaterial({ color: primaryHex, roughness: 0.4 })
      );
      canopyBand.position.set(0, 1.44, -1.42);
      bodyPivot.add(cargoCanopy, canopyBand);
    }
  } else if (isSuv) {
    // 5-Door Urban & Coastal SUV with higher ground clearance, roof rails & full tailgate
    const suvLower: Array<[number, number]> = [
      [-halfL + 0.04, 0.38],
      [halfL - 0.06, 0.38],
      [halfL, 0.58],
      [halfL - 0.04, 0.98],
      [halfL * 0.46, 1.08],
      [-halfL + 0.04, 1.08],
      [-halfL, 0.72],
    ];
    const lowerHull = new THREE.Mesh(
      createSymmetricProfileExtrude(width * 0.95, suvLower, 0.06, 0.07),
      paintMat
    );
    lowerHull.castShadow = true;
    lowerHull.receiveShadow = true;
    bodyPivot.add(lowerHull);

    // Tall panoramic SUV greenhouse
    const suvGlass: Array<[number, number]> = [
      [-halfL + 0.14, 1.06],
      [halfL * 0.44, 1.06],
      [halfL * 0.16, 1.68],
      [-halfL + 0.22, 1.66],
    ];
    const winMesh = new THREE.Mesh(
      createSymmetricProfileExtrude(width * 0.84, suvGlass, 0.03, 0.04),
      glassMat
    );
    winMesh.renderOrder = 3;
    glassMeshes.push(winMesh);
    bodyPivot.add(winMesh);

    const suvRoof: Array<[number, number]> = [
      [-halfL + 0.2, 1.64],
      [halfL * 0.18, 1.64],
      [halfL * 0.14, 1.72],
      [-halfL + 0.24, 1.72],
    ];
    const roofCap = new THREE.Mesh(
      createSymmetricProfileExtrude(width * 0.82, suvRoof, 0.03, 0.04),
      paintMat
    );
    roofCap.castShadow = true;
    bodyPivot.add(roofCap);

    // Roof rack rails & rear spoiler lip
    [-width * 0.34, width * 0.34].forEach((rx) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, length * 0.56), chromeMat);
      rail.position.set(rx, 1.76, -0.45);
      bodyPivot.add(rail);
    });
    const suvSpoiler = new THREE.Mesh(new THREE.BoxGeometry(width * 0.78, 0.08, 0.24), trimMat);
    suvSpoiler.position.set(0, 1.67, -halfL + 0.2);
    bodyPivot.add(suvSpoiler);

    // Rugged black SUV body cladding + A/B/C/D pillars + side steps
    [-width * 0.4, width * 0.4].forEach((px) => {
      const aP = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.72, 8), paintMat);
      aP.position.set(px, 1.38, 0.66);
      aP.rotation.x = -0.68;
      const bP = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.58, 0.12), trimMat);
      bP.position.set(px, 1.38, -0.05);
      const cP = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.58, 0.12), trimMat);
      cP.position.set(px, 1.38, -0.95);
      const dP = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.62, 8), paintMat);
      dP.position.set(px, 1.38, -halfL + 0.22);
      dP.rotation.x = 0.22;
      bodyPivot.add(aP, bP, cP, dP);
    });
    [-width * 0.48, width * 0.48].forEach((sx) => {
      const clad = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.18, length * 0.6), trimMat);
      clad.position.set(sx, 0.42, 0);
      bodyPivot.add(clad);
    });
    const skidF = new THREE.Mesh(new THREE.BoxGeometry(width * 0.64, 0.14, 0.18), chromeMat);
    skidF.position.set(0, 0.38, halfL + 0.02);
    const skidR = new THREE.Mesh(new THREE.BoxGeometry(width * 0.64, 0.14, 0.18), chromeMat);
    skidR.position.set(0, 0.4, -halfL - 0.02);
    bodyPivot.add(skidF, skidR);
  } else if (isHeroAltis60th) {
    // Custom 3D Toyota Corolla Altis Hybrid 60th Edition sculpted fastback sedan from blueprint
    const altisLower: Array<[number, number]> = [
      [-halfL + 0.06, 0.24],
      [halfL - 0.1, 0.23],
      [halfL - 0.01, 0.36],
      [halfL - 0.045, 0.58],
      [halfL * 0.48, 0.78],
      [-halfL * 0.56, 0.85],
      [-halfL + 0.04, 0.84],
      [-halfL + 0.01, 0.49],
    ];
    const lowerGeo = createSymmetricProfileExtrude(width * 0.935, altisLower, 0.045, 0.06);
    const lowerHull = new THREE.Mesh(lowerGeo, paintMat);
    lowerHull.castShadow = true;
    lowerHull.receiveShadow = true;
    bodyPivot.add(lowerHull);

    const altisGlass: Array<[number, number]> = [
      [-halfL * 0.73, 0.84],
      [halfL * 0.41, 0.78],
      [halfL * 0.11, 1.41],
      [-halfL * 0.36, 1.41],
    ];
    const glassGeo = createSymmetricProfileExtrude(width * 0.78, altisGlass, 0.035, 0.045);
    const glassCabin = new THREE.Mesh(glassGeo, glassMat);
    glassCabin.renderOrder = 3;
    glassMeshes.push(glassCabin);
    bodyPivot.add(glassCabin);

    const altisRoof: Array<[number, number]> = [
      [-halfL * 0.38, 1.38],
      [halfL * 0.13, 1.38],
      [halfL * 0.09, 1.44],
      [-halfL * 0.34, 1.44],
    ];
    const roofCap = new THREE.Mesh(
      createSymmetricProfileExtrude(width * 0.74, altisRoof, 0.02, 0.03),
      paintMat
    );
    roofCap.castShadow = true;
    bodyPivot.add(roofCap);

    // Sculpted matte-black A/B/C pillars & window beltline trim (no chrome trim on 60th Edition)
    [-width * 0.39, width * 0.39].forEach((px) => {
      const bPillar = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.54, 0.11), trimMat);
      bPillar.position.set(px, 1.11, -0.14);
      const aPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.034, 0.78, 8), paintMat);
      aPillar.position.set(px, 1.11, 0.54);
      aPillar.rotation.x = -0.82;
      const cPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.042, 0.78, 8), paintMat);
      cPillar.position.set(px, 1.10, -1.16);
      cPillar.rotation.x = 0.88;
      const belt = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.03, length * 0.5), trimMat);
      belt.position.set(px, 0.85, -0.2);
      bodyPivot.add(aPillar, bPillar, cPillar, belt);
    });

    // Side skirts, subtle front lip & sculpted rear diffuser
    [-width * 0.47, width * 0.47].forEach((sx) => {
      const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.085, length * 0.55), trimMat);
      skirt.position.set(sx, 0.22, 0.02);
      bodyPivot.add(skirt);
    });
    const frontLip = new THREE.Mesh(new THREE.BoxGeometry(width * 0.92, 0.055, 0.18), trimMat);
    frontLip.position.set(0, 0.2, halfL - 0.04);
    const rearDiff = new THREE.Mesh(new THREE.BoxGeometry(width * 0.88, 0.11, 0.14), trimMat);
    rearDiff.position.set(0, 0.26, -halfL - 0.01);
    bodyPivot.add(frontLip, rearDiff);

    // Bronze-gold metallic accent material (#c29b61) matching Altis 60th Edition trim
    const bronzeMat = new THREE.MeshStandardMaterial({
      color: 0xc29b61,
      metalness: 0.62,
      roughness: 0.32,
      envMapIntensity: 0.95,
    });

    // Front fascia high-res graphic bumper + sculpted 3D bronze V-brow, C-fog bezels & active LED lights
    const frontBack = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.4, 0.09), trimMat);
    frontBack.position.set(0, 0.415, halfL - 0.005);
    const frontFasciaMat = new THREE.MeshStandardMaterial({
      map: createAltis60FrontFasciaTexture(4),
      roughness: 0.4,
      metalness: 0.18,
    });
    const frontFascia = new THREE.Mesh(new THREE.PlaneGeometry(1.60, 0.39), frontFasciaMat);
    frontFascia.position.set(0, 0.415, halfL + 0.042);
    bodyPivot.add(frontBack, frontFascia);

    // 3D sculpted bronze V-upper grille bar & C-corner trims
    [-1, 1].forEach((dir) => {
      const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.022, 0.022), bronzeMat);
      vBar.position.set(dir * 0.25, 0.562, halfL + 0.044);
      vBar.rotation.z = dir * 0.14;
      const cVert = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.15, 0.02), bronzeMat);
      cVert.position.set(dir * 0.65, 0.34, halfL + 0.044);
      cVert.rotation.z = dir * -0.18;
      bodyPivot.add(vBar, cVert);

      // Active emissive swept LED headlights + round fog light
      const ledHead = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.055, 0.045), headlightMat);
      ledHead.position.set(dir * 0.56, 0.535, halfL + 0.032);
      ledHead.rotation.y = dir * 0.18;
      const fogSpot = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.02, 10), headlightMat);
      fogSpot.rotation.x = Math.PI / 2;
      fogSpot.position.set(dir * 0.59, 0.295, halfL + 0.042);
      bodyPivot.add(ledHead, fogSpot);
    });

    // Rear fascia graphic trunk & bumper + active LED wrap taillights + chrome trunk strip
    const rearBack = new THREE.Mesh(new THREE.BoxGeometry(1.60, 0.52, 0.09), trimMat);
    rearBack.position.set(0, 0.56, -halfL + 0.005);
    const rearFasciaMat = new THREE.MeshStandardMaterial({
      map: createAltis60RearFasciaTexture(4),
      roughness: 0.4,
      metalness: 0.2,
    });
    const rearFascia = new THREE.Mesh(new THREE.PlaneGeometry(1.58, 0.5), rearFasciaMat);
    rearFascia.position.set(0, 0.56, -halfL - 0.042);
    rearFascia.rotation.y = Math.PI;
    const trunkChromeBar = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.026, 0.02), chromeMat);
    trunkChromeBar.position.set(0, 0.725, -halfL - 0.046);
    const highBrakeBar = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.035, 0.03), taillightMat);
    highBrakeBar.position.set(0, 1.32, -1.04);
    bodyPivot.add(rearBack, rearFascia, trunkChromeBar, highBrakeBar);

    [-1, 1].forEach((dir) => {
      const tailLed = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.068, 0.045), taillightMat);
      tailLed.position.set(dir * 0.58, 0.715, -halfL - 0.035);
      tailLed.rotation.y = dir * -0.15;
      bodyPivot.add(tailLed);
    });

    // Side decals: Bronze COROLLA lower door stripes + 60th front fender badge + fuel door
    const leftStripeMat = new THREE.MeshBasicMaterial({
      map: createAltis60SideStripeTexture('left', 4),
      transparent: true,
      alphaTest: 0.08,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    const rightStripeMat = new THREE.MeshBasicMaterial({
      map: createAltis60SideStripeTexture('right', 4),
      transparent: true,
      alphaTest: 0.08,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    const badge60Mat = new THREE.MeshBasicMaterial({
      map: createAltis60BadgeTexture(4),
      transparent: true,
      alphaTest: 0.08,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });

    const sidePlaneX = width * 0.471;
    const leftStripe = new THREE.Mesh(new THREE.PlaneGeometry(2.15, 0.42), leftStripeMat);
    leftStripe.position.set(sidePlaneX, 0.42, -0.02);
    leftStripe.rotation.y = Math.PI / 2;
    const rightStripe = new THREE.Mesh(new THREE.PlaneGeometry(2.15, 0.42), rightStripeMat);
    rightStripe.position.set(-sidePlaneX, 0.42, -0.02);
    rightStripe.rotation.y = -Math.PI / 2;

    const badgeL = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.11), badge60Mat);
    badgeL.position.set(sidePlaneX, 0.72, axleFrontZ - 0.52);
    badgeL.rotation.y = Math.PI / 2;
    const badgeR = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.11), badge60Mat);
    badgeR.position.set(-sidePlaneX, 0.72, axleFrontZ - 0.52);
    badgeR.rotation.y = -Math.PI / 2;

    // Driver-side rear quarter fuel-filler door outline
    const fuelOutline = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.17, 0.18), trimMat);
    fuelOutline.position.set(sidePlaneX - 0.004, 0.81, axleRearZ - 0.04);
    const fuelInner = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.145, 0.155), paintMat);
    fuelInner.position.set(sidePlaneX - 0.003, 0.81, axleRearZ - 0.04);

    bodyPivot.add(leftStripe, rightStripe, badgeL, badgeR, fuelOutline, fuelInner);
  } else {
    const lowerProfile: Array<[number, number]> = isHatchback
      ? [
          [-halfL + 0.05, 0.27],
          [halfL - 0.08, 0.26],
          [halfL, 0.44],
          [halfL - 0.05, 0.7],
          [halfL * 0.44, 0.84],
          [-halfL + 0.04, 0.86],
          [-halfL, 0.56],
        ]
      : isSports
        ? [
            [-halfL + 0.05, 0.24],
            [halfL - 0.1, 0.22],
            [halfL, 0.36],
            [halfL - 0.06, 0.56],
            [halfL * 0.44, 0.74],
            [-halfL * 0.58, 0.8],
            [-halfL + 0.02, 0.78],
            [-halfL, 0.48],
          ]
        : [
            [-halfL + 0.05, 0.26],
            [halfL - 0.08, 0.26],
            [halfL, 0.44],
            [halfL - 0.04, 0.68],
            [halfL * 0.45, 0.82],
            [-halfL * 0.64, 0.84],
            [-halfL + 0.03, 0.8],
            [-halfL, 0.5],
          ];

    const lowerGeo = createSymmetricProfileExtrude(width * 0.93, lowerProfile, 0.06, 0.07);
    const lowerHull = new THREE.Mesh(lowerGeo, paintMat);
    lowerHull.castShadow = true;
    lowerHull.receiveShadow = true;
    bodyPivot.add(lowerHull);

    // Translucent Glass Cabin Wrap (1:1 real roof heights: Tiida 1.52m, Sports 1.34m, Sedan 1.45m)
    const cabinProfile: Array<[number, number]> = isHatchback
      ? [
          [-halfL + 0.12, 0.84],
          [halfL * 0.38, 0.82],
          [halfL * 0.12, 1.48],
          [-halfL + 0.34, 1.48],
        ]
      : isSports
        ? [
            [-halfL * 0.68, 0.78],
            [halfL * 0.34, 0.74],
            [halfL * 0.04, 1.30],
            [-halfL * 0.36, 1.30],
          ]
        : [
            [-halfL * 0.66, 0.82],
            [halfL * 0.38, 0.80],
            [halfL * 0.14, 1.41],
            [-halfL * 0.36, 1.41],
          ];

    const glassGeo = createSymmetricProfileExtrude(width * 0.78, cabinProfile, 0.04, 0.05);
    const glassCabin = new THREE.Mesh(glassGeo, glassMat);
    glassCabin.renderOrder = 3;
    glassMeshes.push(glassCabin);
    bodyPivot.add(glassCabin);

    const roofCapProfile: Array<[number, number]> = isHatchback
      ? [
          [-halfL + 0.3, 1.45],
          [halfL * 0.14, 1.45],
          [halfL * 0.1, 1.52],
          [-halfL + 0.28, 1.52],
        ]
      : isSports
        ? [
            [-halfL * 0.38, 1.28],
            [halfL * 0.05, 1.28],
            [halfL * 0.02, 1.34],
            [-halfL * 0.35, 1.34],
          ]
        : [
            [-halfL * 0.38, 1.38],
            [halfL * 0.15, 1.38],
            [halfL * 0.12, 1.45],
            [-halfL * 0.35, 1.45],
          ];
    const roofCapGeo = createSymmetricProfileExtrude(width * 0.74, roofCapProfile, 0.02, 0.03);
    const roofMat = isPolice
      ? new THREE.MeshPhysicalMaterial({
          color: 0xf8fafc,
          metalness: 0.35,
          roughness: 0.24,
          clearcoat: isSoftwareGl ? 0.2 : 0.9,
        })
      : paintMat;
    const roofCap = new THREE.Mesh(roofCapGeo, roofMat);
    roofCap.castShadow = true;
    bodyPivot.add(roofCap);

    if (isHatchback) {
      // Rear hatch roof spoiler lip for Big Tiida / Tiida 5D
      const hatchWing = new THREE.Mesh(new THREE.BoxGeometry(width * 0.78, 0.06, 0.22), trimMat);
      hatchWing.position.set(0, 1.50, -halfL + 0.26);
      bodyPivot.add(hatchWing);
    }

    // Sculpted A, B, and C Pillars framing the see-through interior!
    const pillarY = isSports ? 1.03 : isHatchback ? 1.15 : 1.12;
    const pillarH = isSports ? 0.48 : isHatchback ? 0.56 : 0.54;
    [-width * 0.39, width * 0.39].forEach((px) => {
      const bPillar = new THREE.Mesh(new THREE.BoxGeometry(0.05, pillarH, 0.11), trimMat);
      bPillar.position.set(px, pillarY, -0.15);
      const aPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, isSports ? 0.78 : 0.74, 8), paintMat);
      aPillar.position.set(px, pillarY + 0.01, isSports ? 0.44 : 0.56);
      aPillar.rotation.x = isSports ? -0.92 : -0.78;
      const cPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, isSports ? 0.78 : 0.76, 8), paintMat);
      cPillar.position.set(px, pillarY, isSports ? -1.14 : -1.16);
      cPillar.rotation.x = isSports ? 0.94 : 0.84;
      bodyPivot.add(aPillar, bPillar, cPillar);
    });

    [-width * 0.47, width * 0.47].forEach((sx) => {
      const skirt = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.1, length * 0.56),
        isSports ? carbonMat : trimMat
      );
      skirt.position.set(sx, 0.23, 0);
      bodyPivot.add(skirt);
    });
    const frontSplitter = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.95, 0.06, 0.22),
      isSports ? carbonMat : trimMat
    );
    frontSplitter.position.set(0, 0.21, halfL - 0.02);
    const rearDiffuser = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.88, 0.14, 0.16),
      isSports ? carbonMat : trimMat
    );
    rearDiffuser.position.set(0, 0.28, -halfL + 0.01);
    bodyPivot.add(frontSplitter, rearDiffuser);

    // Distinct Sedan chrome window beltline trim
    if (!isSports && !isPolice) {
      [-width * 0.41, width * 0.41].forEach((tx) => {
        const belt = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.035, length * 0.48), chromeMat);
        belt.position.set(tx, 0.84, -0.2);
        bodyPivot.add(belt);
      });
    }

    if (isPolice) {
      const doorWhiteMat = new THREE.MeshPhysicalMaterial({
        color: 0xf8fafc,
        metalness: 0.3,
        roughness: 0.25,
        clearcoat: isSoftwareGl ? 0.2 : 0.9,
      });
      const whiteDoors = new THREE.Mesh(
        new THREE.BoxGeometry(width * 0.95, 0.46, length * 0.43),
        doorWhiteMat
      );
      whiteDoors.position.set(0, 0.56, -0.05);
      bodyPivot.add(whiteDoors);

      const liveryTex = createPlateTexture('POLICE 警車', '#f8fafc', '#1e3a8a');
      const liveryMat = new THREE.MeshStandardMaterial({ map: liveryTex, roughness: 0.35 });
      [-width * 0.482, width * 0.482].forEach((lx) => {
        const decal = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.24, 0.86), liveryMat);
        decal.position.set(lx, 0.58, -0.05);
        bodyPivot.add(decal);
      });

      const pushBar = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.34, 0.14), trimMat);
      pushBar.position.set(0, 0.46, halfL + 0.06);
      bodyPivot.add(pushBar);
    } else if (streetVariant?.customEdition === 'taiwan_taxi') {
      const taxiSignTex = createPlateTexture('TAXI 計程車', '#fef08a', '#111827');
      const taxiSignMat = new THREE.MeshStandardMaterial({
        map: taxiSignTex,
        emissive: 0xfde047,
        emissiveMap: taxiSignTex,
        emissiveIntensity: 0.65,
        roughness: 0.3,
      });
      const taxiTopSign = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.18), taxiSignMat);
      taxiTopSign.position.set(0, 1.51, 0.02);
      const taxiSignBase = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.03, 0.2), trimMat);
      taxiSignBase.position.set(0, 1.45, 0.02);
      bodyPivot.add(taxiSignBase, taxiTopSign);

      const taxiDoorTex = createPlateTexture('BUDAI TAXI', '#111827', '#facc15');
      const taxiDoorMat = new THREE.MeshStandardMaterial({ map: taxiDoorTex, roughness: 0.35 });
      [-width * 0.476, width * 0.476].forEach((tx) => {
        const doorTag = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.16, 0.62), taxiDoorMat);
        doorTag.position.set(tx, 0.58, -0.04);
        bodyPivot.add(doorTag);
      });
    }

    if (isSports) {
      const hoodScoop = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.06, 0.62), carbonMat);
      hoodScoop.position.set(0, 0.72, halfL * 0.52);
      bodyPivot.add(hoodScoop);

      [-width * 0.475, width * 0.475].forEach((vx) => {
        const vent = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.24, 0.42), carbonMat);
        vent.position.set(vx, 0.55, -0.68);
        bodyPivot.add(vent);
      });
    }
  }

  if (!isHeroAltis60th) {
    const grilleY = isPickup ? 0.72 : isSuv ? 0.76 : 0.46;
    const isNissanVMotion =
      (streetId === 'nissan_sentra' && streetYear >= 2014) ||
      (streetId === 'nissan_tiida' && streetYear >= 2013);
    const isToyotaWideGrille =
      (streetId === 'toyota_altis' && streetYear >= 2014) ||
      (streetId === 'toyota_camry' && streetYear >= 2015);

    const grilleW = isToyotaWideGrille ? width * 0.66 : width * (isSuv ? 0.56 : 0.52);
    const grilleH = isToyotaWideGrille ? 0.26 : isPickup || isSuv ? 0.32 : 0.19;
    const grilleMesh = new THREE.Mesh(new THREE.BoxGeometry(grilleW, grilleH, 0.08), trimMat);
    grilleMesh.position.set(0, isToyotaWideGrille ? 0.4 : grilleY, halfL);
    bodyPivot.add(grilleMesh);

    if (isNissanVMotion) {
      // Nissan V-Motion chrome V-blades flanking dark honeycomb grille
      [-1, 1].forEach((s) => {
        const vArm = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.26, 0.1), chromeMat);
        vArm.position.set(s * 0.24, grilleY + 0.01, halfL + 0.01);
        vArm.rotation.z = s * -0.45;
        bodyPivot.add(vArm);
      });
      const vBottom = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.045, 0.1), chromeMat);
      vBottom.position.set(0, grilleY - 0.09, halfL + 0.01);
      bodyPivot.add(vBottom);
    } else if (streetId === 'nissan_teana' || streetId === 'toyota_camry') {
      // Executive 3-slat chrome grille
      [-0.06, 0, 0.06].forEach((gy) => {
        const slat = new THREE.Mesh(new THREE.BoxGeometry(grilleW * 0.94, 0.03, 0.095), chromeMat);
        slat.position.set(0, grilleY + gy, halfL + 0.005);
        bodyPivot.add(slat);
      });
    } else {
      const grilleBar = new THREE.Mesh(
        new THREE.BoxGeometry(width * (isSuv ? 0.58 : 0.56), 0.045, 0.095),
        chromeMat
      );
      grilleBar.position.set(0, grilleY + (isToyotaWideGrille ? 0.09 : 0), halfL);
      bodyPivot.add(grilleBar);
    }

    const hlY = isPickup ? 0.76 : isSuv ? 0.8 : 0.54;
    [-width * 0.35, width * 0.35].forEach((hx) => {
      const hlHousing = new THREE.Mesh(
        new THREE.BoxGeometry(streetYear >= 2018 ? 0.43 : 0.39, isSports || streetYear >= 2018 ? 0.13 : 0.155, 0.05),
        trimMat
      );
      hlHousing.position.set(hx, hlY, halfL - 0.025);
      const hl = new THREE.Mesh(
        new THREE.BoxGeometry(streetYear >= 2018 ? 0.4 : 0.36, isSports || streetYear >= 2018 ? 0.1 : 0.13, 0.08),
        headlightMat
      );
      hl.position.set(hx, hlY, halfL - 0.01);
      const projectorRing = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.008, 6, 12), chromeMat);
      projectorRing.position.set(hx * 0.96, hlY, halfL + 0.032);
      const drl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.035, 0.09), chromeMat);
      drl.position.set(hx, hlY - 0.065, halfL - 0.005);
      const frontTurn = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.055, 0.085), amberMat);
      frontTurn.position.set(hx * 1.16, hlY - 0.01, halfL - 0.02);
      bodyPivot.add(hlHousing, hl, projectorRing, drl, frontTurn);
    });

    const tlY = isPickup ? 0.78 : isSuv ? 0.86 : isHatchback ? 0.72 : 0.64;
    [-width * 0.33, width * 0.33].forEach((tx) => {
      const tl = new THREE.Mesh(
        new THREE.BoxGeometry(isHatchback ? 0.28 : 0.42, isHatchback ? 0.26 : 0.13, 0.08),
        taillightMat
      );
      tl.position.set(tx, tlY, -halfL + 0.01);
      const rearTurn = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.05, 0.085), amberMat);
      rearTurn.position.set(tx * 1.14, tlY - 0.055, -halfL + 0.005);
      bodyPivot.add(tl, rearTurn);
    });
    if (isSports || isSuv || (streetId === 'toyota_camry' && streetYear >= 2015)) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(width * 0.66, 0.045, 0.07), taillightMat);
      bar.position.set(0, tlY, -halfL + 0.005);
      bodyPivot.add(bar);
    }

    const plateStr = isPolice
      ? '警-0168'
      : streetId === 'toyota_altis'
        ? `ALT-${String(streetYear).slice(2)}88`
        : streetId === 'toyota_camry'
          ? `CAM-${String(streetYear).slice(2)}66`
          : streetId === 'nissan_sentra'
            ? `SEN-${String(streetYear).slice(2)}52`
            : streetId === 'nissan_teana'
              ? `TEA-${String(streetYear).slice(2)}39`
              : streetId === 'nissan_tiida'
                ? `TII-${String(streetYear).slice(2)}18`
                : isSports
                  ? 'BU-9988'
                  : isSuv
                    ? 'BV-7721'
                    : isPickup
                      ? 'BDP-668'
                      : 'BU-5218';
    const plateMat = getPlateMat(plateStr);
    const rPlate = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.18, 0.03), plateMat);
    rPlate.position.set(0, isPickup || isSuv ? 0.64 : 0.46, -halfL - 0.01);
    const fPlate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.03), plateMat);
    fPlate.position.set(0, isPickup || isSuv ? 0.46 : 0.32, halfL + 0.02);
    bodyPivot.add(rPlate, fPlate);
  }

  // Realistic side mirrors with reflective glass + door handles + windshield wipers
  const mirY = isPickup ? 1.18 : isSuv ? 1.14 : isHeroAltis60th ? 0.94 : isSports ? 0.84 : 0.94;
  const mirZ = isPickup ? 0.6 : isSuv ? 0.46 : isHeroAltis60th ? 0.36 : 0.32;
  const handleY = isPickup ? 0.92 : isSuv ? 0.92 : isHeroAltis60th ? 0.74 : isSports ? 0.64 : 0.72;
  [-1, 1].forEach((dir) => {
    const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.04, 0.06), trimMat);
    stalk.position.set(dir * (width * 0.46), mirY - 0.02, mirZ);
    const mir = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.14), paintMat);
    mir.position.set(dir * (width * 0.52), mirY, mirZ - 0.02);
    const mirGlass = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.075, 0.02), mirrorGlassMat);
    mirGlass.position.set(dir * (width * 0.52), mirY, mirZ - 0.092);
    const mirBlink = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.02, 0.03), amberMat);
    mirBlink.position.set(dir * (width * 0.54), mirY - 0.02, mirZ + 0.04);

    // Front & rear exterior door handles
    const handleMat = isSports && !isHeroAltis60th ? paintMat : isHeroAltis60th ? trimMat : chromeMat;
    const handleF = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.035, 0.16), handleMat);
    handleF.position.set(dir * (width * 0.47), handleY, isHeroAltis60th ? 0.06 : 0.02);
    bodyPivot.add(stalk, mir, mirGlass, mirBlink, handleF);
    if (!isSports || isHeroAltis60th) {
      const handleR = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.035, 0.15), handleMat);
      handleR.position.set(dir * (width * 0.47), handleY, -0.78);
      bodyPivot.add(handleR);
    }
  });

  // Windshield wipers & shark-fin roof antenna
  const wiperY = isPickup ? 1.15 : isSuv ? 1.09 : isHeroAltis60th ? 0.81 : isSports ? 0.75 : 0.83;
  const wiperZ = isPickup ? 0.68 : isSuv ? 0.98 : isHeroAltis60th ? 0.88 : isSports ? 0.78 : 0.85;
  [-0.26, 0.24].forEach((wx) => {
    const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.022, 0.025), trimMat);
    wiper.position.set(wx, wiperY, wiperZ);
    wiper.rotation.z = -0.14;
    bodyPivot.add(wiper);
  });
  const antenna = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.11, 5), trimMat);
  antenna.position.set(
    0,
    isPickup ? 1.80 : isSuv ? 1.75 : isHatchback ? 1.55 : isHeroAltis60th ? 1.47 : isSports ? 1.38 : 1.48,
    -halfL * 0.34
  );
  antenna.rotation.x = -0.45;
  bodyPivot.add(antenna);

  const exGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.22, 10);
  exGeo.rotateX(Math.PI / 2);
  const exPositions = isHeroAltis60th
    ? [0.46]
    : isSports
      ? [-0.52, -0.38, 0.38, 0.52]
      : [-0.46, 0.46];
  exPositions.forEach((ex) => {
    const tip = new THREE.Mesh(exGeo, isHeroAltis60th ? trimMat : chromeMat);
    tip.position.set(ex, isSuv ? 0.34 : 0.24, -halfL - 0.01);
    bodyPivot.add(tip);
  });

  let lightbarRed: THREE.MeshStandardMaterial | undefined;
  let lightbarBlue: THREE.MeshStandardMaterial | undefined;
  if (isPolice) {
    lightbarRed = new THREE.MeshStandardMaterial({
      color: 0xff2222,
      emissive: 0xff1111,
      emissiveIntensity: 2.2,
      roughness: 0.2,
    });
    lightbarBlue = new THREE.MeshStandardMaterial({
      color: 0x2563eb,
      emissive: 0x3b82f6,
      emissiveIntensity: 0.25,
      roughness: 0.2,
    });

    const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.06, 0.28), trimMat);
    barBase.position.set(0, 1.48, -0.2);
    const centerBridge = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.11, 0.24), chromeMat);
    centerBridge.position.set(0, 1.54, -0.2);
    const redPod = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.12, 0.24), lightbarRed);
    redPod.position.set(-0.35, 1.54, -0.2);
    const bluePod = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.12, 0.24), lightbarBlue);
    bluePod.position.set(0.35, 1.54, -0.2);
    bodyPivot.add(barBase, centerBridge, redPod, bluePod);
  }

  const wheelW = isHeroAltis60th ? 0.25 : isSports ? 0.29 : isSuv ? 0.27 : 0.25;
  const rimStyle: WheelRimStyle = isHeroAltis60th ? 'mesh_10spoke' : 'classic_5spoke';
  const rimCol = isHeroAltis60th
    ? 0xdbe2ea
    : isSports
      ? 0xfbbf24
      : isSuv
        ? 0xcbd5e1
        : isPolice
          ? 0x94a3b8
          : 0xd4d8e0;
  const calCol = isHeroAltis60th
    ? 0x64748b
    : isSports
      ? 0xef4444
      : isPolice
        ? 0x3b82f6
        : 0x64748b;
  const positions: Array<[number, number, boolean]> = [
    [-trackHalfX, axleFrontZ, true],
    [trackHalfX, axleFrontZ, true],
    [-trackHalfX, axleRearZ, false],
    [trackHalfX, axleRearZ, false],
  ];

  const altisWheelBackGeo = isHeroAltis60th
    ? (() => {
        const g = new THREE.CylinderGeometry(wheelRadius * 0.62, wheelRadius * 0.62, wheelW * 0.84, 16);
        g.rotateZ(Math.PI / 2);
        return g;
      })()
    : null;
  const altisWheelBackMat = isHeroAltis60th
    ? new THREE.MeshStandardMaterial({ color: 0x0f1216, metalness: 0.48, roughness: 0.28 })
    : null;

  for (const [wx, wz, isFront] of positions) {
    const w = createWheel(wheelRadius, wheelW, rimCol, calCol, rimStyle);
    if (altisWheelBackGeo && altisWheelBackMat) {
      w.wheel.add(new THREE.Mesh(altisWheelBackGeo, altisWheelBackMat));
    }
    if (isFront) {
      const steerPivot = new THREE.Group();
      steerPivot.position.set(wx, wheelY, wz);
      steerPivot.add(w.wheel);
      root.add(steerPivot);
      frontSteerPivots.push(steerPivot);
    } else {
      w.wheel.position.set(wx, wheelY, wz);
      root.add(w.wheel);
    }
    wheels.push(w.wheel);
    rimMeshes.push(w.rimMesh);
    wheelDims.push({ radius: wheelRadius, width: wheelW });
  }

  // Customizable Spoilers (lip / GT wing) & Underbody Neon Underglow (shared low-overhead meshes)
  const deckY = isPickup ? 1.18 : isSuv ? 1.72 : isHatchback ? 1.44 : isHeroAltis60th ? 0.85 : isSports ? 0.78 : 0.84;
  const deckZ = isPickup ? -halfL + 0.14 : -halfL + 0.2;
  const lipSpoilerMesh = new THREE.Mesh(new THREE.BoxGeometry(width * 0.84, 0.075, 0.17), carbonMat);
  lipSpoilerMesh.position.set(0, deckY + 0.03, deckZ);
  lipSpoilerMesh.rotation.x = 0.18;

  const gtSpoilerGroup = new THREE.Group();
  const gtWingMesh = new THREE.Mesh(new THREE.BoxGeometry(width * 0.94, 0.055, 0.32), carbonMat);
  gtWingMesh.position.set(0, deckY + 0.24, deckZ);
  gtWingMesh.rotation.x = 0.08;
  const strutGeo = new THREE.BoxGeometry(0.06, 0.22, 0.2);
  const strutL = new THREE.Mesh(strutGeo, carbonMat);
  strutL.position.set(-0.56, deckY + 0.11, deckZ + 0.02);
  const strutR = new THREE.Mesh(strutGeo, carbonMat);
  strutR.position.set(0.56, deckY + 0.11, deckZ + 0.02);
  const endplateGeo = new THREE.BoxGeometry(0.04, 0.14, 0.36);
  const plateL = new THREE.Mesh(endplateGeo, paintMat);
  plateL.position.set(-width * 0.47, deckY + 0.24, deckZ);
  const plateR = new THREE.Mesh(endplateGeo, paintMat);
  plateR.position.set(width * 0.47, deckY + 0.24, deckZ);
  gtSpoilerGroup.add(gtWingMesh, strutL, strutR, plateL, plateR);

  const defaultSpoilerStyle: SpoilerStyle = isSports && !isHeroAltis60th ? 'gt_wing' : 'none';
  lipSpoilerMesh.visible = false;
  gtSpoilerGroup.visible = defaultSpoilerStyle === 'gt_wing';
  bodyPivot.add(lipSpoilerMesh, gtSpoilerGroup);

  const neonMat = new THREE.MeshBasicMaterial({
    map: getUnderglowTex(),
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const neonGeo = new THREE.PlaneGeometry(width + 1.05, length + 1.15);
  neonGeo.rotateX(-Math.PI / 2);
  const neonMesh = new THREE.Mesh(neonGeo, neonMat);
  neonMesh.position.set(0, 0.036, 0);
  neonMesh.visible = false;
  root.add(neonMesh);

  return {
    root,
    bodyPivot,
    contactShadow,
    shadowCasters: collectShadowCasters(root),
    driverAnchor,
    passengerAnchor,
    steeringWheel,
    tachNeedleMesh,
    speedNeedleMesh,
    gearShifterMesh,
    cockpitEyeOffset,
    wheels,
    frontSteerPivots,
    rimMeshes,
    wheelDims,
    rimStyle,
    rimColorHex: rimCol,
    paintFinish: isHeroAltis60th ? 'matte' : 'gloss',
    spoilerStyle: defaultSpoilerStyle,
    neonColorHex: null,
    paintMat,
    taillightMat,
    headlightMat,
    lightbarRed,
    lightbarBlue,
    lipSpoilerMesh,
    gtSpoilerGroup,
    neonMesh,
    neonMat,
    glassMeshes,
    glassMat,
    glassBroken: false,
  };
}

// --- GLTF / GLB SUPERCAR LOADER (/public/model/scene.gltf) ---

const GLTF_SUPERCAR_URL = `${import.meta.env.BASE_URL || '/'}model/scene.gltf`;
let gltfSupercarTemplate: THREE.Group | null = null;
let gltfSupercarPromise: Promise<THREE.Group | null> | null = null;

function isPurpleBodyPaintMaterial(mat: THREE.Material): boolean {
  const name = mat.name || '';
  if (
    name === '.014' ||
    name === '.005' ||
    name === '.008' ||
    name === '.024' ||
    name === '.016' ||
    name === 'Material.014' ||
    name === 'Material.012' ||
    name === '.038' ||
    name === '.040'
  ) {
    return true;
  }
  const std = mat as THREE.MeshStandardMaterial;
  if (std.color && !std.map) {
    const c = std.color;
    // Detect the signature purple baseColor ~ [0.3, 0, 0.7]
    if (c.b > 0.36 && c.r > 0.14 && c.g < 0.14 && c.b > c.r * 1.35) {
      return true;
    }
  }
  return false;
}

function isInvisibleBackdropMaterial(mat: THREE.Material): boolean {
  const name = mat.name || '';
  if (name === 'material' || name === 'material_1' || name === 'material_2' || name === 'material_3') {
    return true;
  }
  return Boolean(mat.transparent && typeof mat.opacity === 'number' && mat.opacity <= 0.02);
}

function prepareCleanGltfTemplate(rawScene: THREE.Group): THREE.Group {
  const wrapper = new THREE.Group();
  wrapper.add(rawScene);

  // Strip zero-alpha studio backdrop planes (node_3 / Circle / studio shadow cards)
  const toRemove: THREE.Object3D[] = [];
  rawScene.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const allInvisible = mats.length > 0 && mats.every((m) => m && isInvisibleBackdropMaterial(m));
    if (allInvisible) {
      toRemove.push(mesh);
    }
  });
  for (const obj of toRemove) {
    obj.parent?.remove(obj);
  }

  rawScene.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(rawScene);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  bounds.getSize(size);
  bounds.getCenter(center);

  // Target realistic 4.62m supercar length & min 1.34m roof height; forward is +Z in scene.gltf
  const targetLength = 4.62;
  const scale = size.z > 0.01 ? targetLength / size.z : 0.00494;
  rawScene.scale.set(scale, scale, scale);
  rawScene.position.set(
    -center.x * scale,
    -bounds.min.y * scale,
    -center.z * scale
  );
  wrapper.updateMatrixWorld(true);
  return wrapper;
}

export function preloadGltfSupercarAssets(): Promise<THREE.Group | null> {
  if (gltfSupercarTemplate) {
    return Promise.resolve(gltfSupercarTemplate);
  }
  if (gltfSupercarPromise) {
    return gltfSupercarPromise;
  }
  if (typeof window === 'undefined') {
    return Promise.resolve(null);
  }
  gltfSupercarPromise = new Promise((resolve) => {
    const loader = new GLTFLoader();
    loader.load(
      GLTF_SUPERCAR_URL,
      (gltf) => {
        try {
          gltfSupercarTemplate = prepareCleanGltfTemplate(gltf.scene);
          resolve(gltfSupercarTemplate);
        } catch (err) {
          console.warn('Failed preparing GLTF supercar template:', err);
          resolve(null);
        }
      },
      undefined,
      (err) => {
        console.warn('GLTF supercar preload fallback:', err);
        resolve(null);
      }
    );
  });
  return gltfSupercarPromise;
}

export type GltfSupercarVariant = 'obsidian_gt' | 'apex_rs';

export function createGltfSupercarVisual(
  variant: GltfSupercarVariant,
  primaryHex: number,
  shadowTex: THREE.Texture,
  isSoftwareGl: boolean
): VehicleVisual {
  const isApex = variant === 'apex_rs';
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const driverAnchor = new THREE.Group();
  const passengerAnchor = new THREE.Group();
  driverAnchor.position.set(0.36, 0.36, -0.06);
  passengerAnchor.position.set(-0.36, 0.36, -0.06);
  bodyPivot.add(driverAnchor, passengerAnchor);

  const contactShadow = createContactShadowPlane(2.45, 5.25, shadowTex);
  root.add(contactShadow);

  const defaultRimHex = isApex ? 0xfbbf24 : 0x64748b;
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: primaryHex,
    normalMap: isSoftwareGl ? null : getFlakeNormal(),
    normalScale: new THREE.Vector2(isApex ? 0.09 : 0.04, isApex ? 0.09 : 0.04),
    metalness: isApex ? 0.52 : 0.36,
    roughness: isApex ? 0.18 : 0.22,
    clearcoat: isSoftwareGl ? 0.24 : 1.0,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.18,
  });

  const gltfRimMat = new THREE.MeshStandardMaterial({
    color: defaultRimHex,
    metalness: 0.88,
    roughness: 0.22,
    envMapIntensity: 1.1,
  });

  const gltfRimTexturedMat = new THREE.MeshStandardMaterial({
    color: defaultRimHex,
    metalness: 0.78,
    roughness: 0.26,
    envMapIntensity: 1.0,
  });

  const gltfTireRubberMat = new THREE.MeshStandardMaterial({
    map: getGltfSidewallTex(),
    color: 0x2a303a,
    roughness: 0.84,
    metalness: 0.05,
    envMapIntensity: 0.22,
  });

  const gltfCaliperMat = new THREE.MeshStandardMaterial({
    color: isApex ? 0xf59e0b : 0xef4444,
    metalness: 0.56,
    roughness: 0.28,
    envMapIntensity: 0.75,
  });

  const trimAccentMat = new THREE.MeshStandardMaterial({
    color: isApex ? 0xd97706 : 0x181c24,
    metalness: isApex ? 0.78 : 0.45,
    roughness: isApex ? 0.24 : 0.38,
    envMapIntensity: 0.85,
  });

  const {
    trimMat,
    dashTrimMat,
    seatMat,
    alloyAccentMat,
    carbonMat,
    glassMat: sharedGlassMat,
    mirrorGlassMat,
    gaugeClusterMat,
    infotainmentMat,
    needleMat,
  } = getSharedCarMaterials();
  const glassMat = sharedGlassMat.clone();
  glassMat.opacity = 0.24;
  glassMat.color.setHex(isApex ? 0x0b1628 : 0x111827);
  const glassMeshes: THREE.Mesh[] = [];

  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: 0xe0f2fe,
    emissiveIntensity: 1.25,
    roughness: 0.14,
  });

  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0xef4444,
    emissiveIntensity: 1.05,
    roughness: 0.18,
  });

  const wheels: THREE.Group[] = [];
  const frontSteerPivots: THREE.Group[] = [];
  const rimMeshes: THREE.Mesh[] = [];
  const wheelDims: Array<{ radius: number; width: number }> = [];
  const shadowCasters: THREE.Mesh[] = [];

  // Complete 3D Supercar Interior Cabin (aligned inside GLTF greenhouse shell & cockpitEyeOffset)
  const interiorY = 0.28;
  const seatZ = -0.18;
  const dashZ = 0.42;
  const dashY = 0.68;
  const cabinW = 1.44;
  const roofH = 1.22;

  const seatL = createContouredSeat(seatMat);
  seatL.scale.set(0.92, 0.88, 0.92);
  seatL.position.set(0.34, interiorY, seatZ);
  const seatR = createContouredSeat(seatMat);
  seatR.scale.set(0.92, 0.88, 0.92);
  seatR.position.set(-0.34, interiorY, seatZ);
  bodyPivot.add(seatL, seatR);
  driverAnchor.position.set(0.34, interiorY - 0.05, seatZ);
  passengerAnchor.position.set(-0.34, interiorY - 0.05, seatZ);

  const cabinDarkParts: THREE.BufferGeometry[] = [];
  const cabinAlloyParts: THREE.BufferGeometry[] = [];
  const addCabinBox = (
    list: THREE.BufferGeometry[],
    w: number,
    h: number,
    d: number,
    px: number,
    py: number,
    pz: number,
    rx = 0
  ) => {
    const g = new THREE.BoxGeometry(w, h, d);
    if (rx !== 0) g.rotateX(rx);
    g.translate(px, py, pz);
    list.push(g);
  };

  // Floor tub, footwells, front bulkhead, rear firewall shelf & center spine tunnel
  addCabinBox(cabinDarkParts, cabinW, 0.06, 1.32, 0, interiorY - 0.02, -0.02);
  addCabinBox(cabinDarkParts, cabinW * 0.96, 0.42, 0.08, 0, interiorY + 0.24, -0.66);
  addCabinBox(cabinDarkParts, cabinW * 0.92, 0.22, 0.4, 0, dashY, dashZ);
  addCabinBox(cabinDarkParts, 0.44, 0.17, 0.22, 0.34, dashY + 0.12, dashZ - 0.08);
  // Center stack + console tunnel + armrest
  addCabinBox(cabinDarkParts, 0.26, 0.4, 0.92, 0, interiorY + 0.16, seatZ + 0.14);
  addCabinBox(cabinDarkParts, 0.22, 0.1, 0.32, 0, interiorY + 0.36, seatZ - 0.08);
  // Inner door cards & armrests (tucked neatly inside ±0.72m greenhouse shell)
  addCabinBox(cabinDarkParts, 0.065, 0.28, 0.92, 0.64, interiorY + 0.26, seatZ + 0.04);
  addCabinBox(cabinDarkParts, 0.065, 0.28, 0.92, -0.64, interiorY + 0.26, seatZ + 0.04);
  // Dark headliner, angled A-pillars, rearview mirror & steering column shroud
  addCabinBox(cabinDarkParts, 1.06, 0.028, 0.78, 0, roofH - 0.02, seatZ + 0.02);
  addCabinBox(cabinDarkParts, 0.045, 0.42, 0.065, 0.56, dashY + 0.3, dashZ - 0.06, -0.78);
  addCabinBox(cabinDarkParts, 0.045, 0.42, 0.065, -0.56, dashY + 0.3, dashZ - 0.06, -0.78);
  addCabinBox(cabinDarkParts, 0.18, 0.055, 0.032, 0, roofH - 0.08, dashZ - 0.14, 0.15);
  addCabinBox(cabinDarkParts, 0.1, 0.09, 0.24, 0.34, dashY + 0.05, dashZ - 0.16, -0.32);

  // Brushed alloy air vents, shifter trim, door handles & aluminum sport pedals
  addCabinBox(cabinAlloyParts, 0.1, 0.048, 0.018, -0.09, dashY + 0.08, dashZ - 0.2);
  addCabinBox(cabinAlloyParts, 0.1, 0.048, 0.018, 0.09, dashY + 0.08, dashZ - 0.2);
  addCabinBox(cabinAlloyParts, 0.15, 0.016, 0.24, 0, interiorY + 0.365, seatZ + 0.18);
  addCabinBox(cabinAlloyParts, 0.016, 0.028, 0.11, 0.6, interiorY + 0.32, seatZ + 0.2);
  addCabinBox(cabinAlloyParts, 0.016, 0.028, 0.11, -0.6, interiorY + 0.32, seatZ + 0.2);
  addCabinBox(cabinAlloyParts, 0.044, 0.11, 0.018, 0.27, interiorY + 0.05, dashZ - 0.08, -0.42);
  addCabinBox(cabinAlloyParts, 0.072, 0.08, 0.018, 0.38, interiorY + 0.06, dashZ - 0.08, -0.35);

  const mergedCabinMesh = new THREE.Mesh(mergeSimpleParts(cabinDarkParts), dashTrimMat);
  const mergedAlloyMesh = new THREE.Mesh(mergeSimpleParts(cabinAlloyParts), alloyAccentMat);
  cabinDarkParts.forEach((g) => g.dispose());
  cabinAlloyParts.forEach((g) => g.dispose());

  const interiorMirrorFace = new THREE.Mesh(new THREE.PlaneGeometry(0.155, 0.042), mirrorGlassMat);
  interiorMirrorFace.position.set(0, roofH - 0.082, dashZ - 0.16);
  interiorMirrorFace.rotation.y = Math.PI;
  interiorMirrorFace.rotation.x = -0.15;
  bodyPivot.add(mergedCabinMesh, mergedAlloyMesh, interiorMirrorFace);

  // Illuminated Gauge Cluster + Live Tachometer & Speedometer Needles
  const clusterTiltGroup = new THREE.Group();
  clusterTiltGroup.position.set(0.34, dashY + 0.125, dashZ - 0.195);
  clusterTiltGroup.rotation.x = -0.18;
  const clusterFaceGroup = new THREE.Group();
  clusterFaceGroup.rotation.y = Math.PI;
  const clusterBezel = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.148, 0.016), dashTrimMat);
  clusterBezel.position.set(0, 0, -0.01);
  const gaugePanel = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.135), gaugeClusterMat);
  const needleGeo = new THREE.PlaneGeometry(0.007, 0.044);
  needleGeo.translate(0, 0.016, 0);
  const hubGeo = new THREE.CircleGeometry(0.01, 10);
  const tachNeedleMesh = new THREE.Mesh(needleGeo, needleMat);
  tachNeedleMesh.position.set(-0.09, -0.002, 0.004);
  tachNeedleMesh.rotation.z = 2.25;
  const tachHub = new THREE.Mesh(hubGeo, carbonMat);
  tachHub.position.set(-0.09, -0.002, 0.005);
  const speedNeedleMesh = new THREE.Mesh(needleGeo, needleMat);
  speedNeedleMesh.position.set(0.09, -0.002, 0.004);
  speedNeedleMesh.rotation.z = 2.25;
  const speedHub = new THREE.Mesh(hubGeo, carbonMat);
  speedHub.position.set(0.09, -0.002, 0.005);
  clusterFaceGroup.add(clusterBezel, gaugePanel, tachNeedleMesh, tachHub, speedNeedleMesh, speedHub);
  clusterTiltGroup.add(clusterFaceGroup);
  bodyPivot.add(clusterTiltGroup);

  // Center Infotainment Screen + Animated Shifter
  const gpsScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.11), infotainmentMat);
  gpsScreen.position.set(0, dashY + 0.135, dashZ - 0.19);
  gpsScreen.rotation.y = Math.PI;
  gpsScreen.rotation.x = -0.14;
  bodyPivot.add(gpsScreen);

  const shifterGroup = new THREE.Group();
  shifterGroup.position.set(0, interiorY + 0.36, seatZ + 0.19);
  const stalkGeo = new THREE.CylinderGeometry(0.011, 0.015, 0.12, 8);
  stalkGeo.translate(0, 0.06, 0);
  const knobGeo = new THREE.SphereGeometry(0.024, 8, 8);
  knobGeo.translate(0, 0.125, 0);
  const gearShifterMesh = new THREE.Mesh(stalkGeo, alloyAccentMat);
  gearShifterMesh.add(new THREE.Mesh(knobGeo, carbonMat));
  shifterGroup.add(gearShifterMesh);
  bodyPivot.add(shifterGroup);

  // 3-Spoke Sport Supercar Steering Wheel with 12-o'clock Marker & Paddle Shifters
  const steeringWheel = new THREE.Group();
  steeringWheel.position.set(0.34, dashY + 0.09, dashZ - 0.25);
  steeringWheel.rotation.x = -0.34;
  const wheelRimMesh = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.0175, 10, 24), trimMat);
  const wheelTopStripe = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.022, 0.038), needleMat);
  wheelTopStripe.position.set(0, 0.13, 0);
  const wheelCenter = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.034, 12), carbonMat);
  wheelCenter.rotation.x = Math.PI / 2;
  const hornCrest = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.038, 10), alloyAccentMat);
  hornCrest.rotation.x = Math.PI / 2;
  const spokeH = new THREE.Mesh(new THREE.BoxGeometry(0.232, 0.022, 0.018), alloyAccentMat);
  spokeH.position.y = -0.011;
  const spokeV = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.118, 0.018), alloyAccentMat);
  spokeV.position.y = -0.062;
  const paddleL = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.082, 0.01), alloyAccentMat);
  paddleL.position.set(0.082, 0.01, 0.022);
  const paddleR = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.082, 0.01), alloyAccentMat);
  paddleR.position.set(-0.082, 0.01, 0.022);
  steeringWheel.add(
    wheelRimMesh,
    wheelTopStripe,
    wheelCenter,
    hornCrest,
    spokeH,
    spokeV,
    paddleL,
    paddleR
  );
  bodyPivot.add(steeringWheel);

  // Workshop customizable aero & neon layer compatible with GLTF supercars
  const deckY = 0.78;
  const deckZ = -2.02;
  const lipSpoilerMesh = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.075, 0.19), trimAccentMat);
  lipSpoilerMesh.position.set(0, deckY + 0.04, deckZ);
  lipSpoilerMesh.rotation.x = 0.18;

  const gtSpoilerGroup = new THREE.Group();
  const gtWingMesh = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.055, 0.34), trimAccentMat);
  gtWingMesh.position.set(0, deckY + 0.26, deckZ);
  gtWingMesh.rotation.x = 0.08;
  const strutGeo = new THREE.BoxGeometry(0.06, 0.24, 0.2);
  const strutL = new THREE.Mesh(strutGeo, carbonMat);
  strutL.position.set(-0.56, deckY + 0.13, deckZ + 0.02);
  const strutR = new THREE.Mesh(strutGeo, carbonMat);
  strutR.position.set(0.56, deckY + 0.13, deckZ + 0.02);
  const endplateGeo = new THREE.BoxGeometry(0.04, 0.16, 0.38);
  const plateL = new THREE.Mesh(endplateGeo, paintMat);
  plateL.position.set(-0.94, deckY + 0.26, deckZ);
  const plateR = new THREE.Mesh(endplateGeo, paintMat);
  plateR.position.set(0.94, deckY + 0.26, deckZ);
  gtSpoilerGroup.add(gtWingMesh, strutL, strutR, plateL, plateR);

  const defaultSpoiler: SpoilerStyle = isApex ? 'gt_wing' : 'lip';
  lipSpoilerMesh.visible = defaultSpoiler === 'lip';
  gtSpoilerGroup.visible = defaultSpoiler === 'gt_wing';
  bodyPivot.add(lipSpoilerMesh, gtSpoilerGroup);

  // License plate so both GLTF cars integrate cleanly in Taiwan coastal streets
  const plateMat = getPlateMat(isApex ? 'BDX-9902' : 'BDX-9901', '#f8fafc', '#0f172a');
  const rearPlate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.03), plateMat);
  rearPlate.position.set(0, 0.42, -2.31);
  bodyPivot.add(rearPlate);

  const neonMat = new THREE.MeshBasicMaterial({
    map: getUnderglowTex(),
    color: isApex ? 0xf59e0b : 0x38bdf8,
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const neonGeo = new THREE.PlaneGeometry(3.0, 5.7);
  neonGeo.rotateX(-Math.PI / 2);
  const neonMesh = new THREE.Mesh(neonGeo, neonMat);
  neonMesh.position.set(0, 0.036, 0);
  neonMesh.visible = isApex;
  root.add(neonMesh);

  // Lightweight fallback silhouette (1:1 supercar roof height 1.34m) removed once GLTF hydrates
  const fallbackGroup = new THREE.Group();
  const fallbackBody = new THREE.Mesh(new THREE.BoxGeometry(1.90, 0.72, 4.52), paintMat);
  fallbackBody.position.set(0, 0.56, 0);
  fallbackBody.castShadow = true;
  const fallbackCabin = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.44, 1.95), glassMat);
  fallbackCabin.position.set(0, 1.12, -0.1);
  fallbackGroup.add(fallbackBody, fallbackCabin);
  bodyPivot.add(fallbackGroup);

  const visual: VehicleVisual = {
    root,
    bodyPivot,
    contactShadow,
    shadowCasters,
    driverAnchor,
    passengerAnchor,
    steeringWheel,
    tachNeedleMesh,
    speedNeedleMesh,
    gearShifterMesh,
    cockpitEyeOffset: { x: 0.34, y: 0.96, z: 0.02 },
    wheels,
    frontSteerPivots,
    rimMeshes,
    wheelDims,
    rimStyle: isApex ? 'mesh_10spoke' : 'aero_turbine',
    rimColorHex: defaultRimHex,
    paintFinish: isApex ? 'metallic' : 'gloss',
    spoilerStyle: defaultSpoiler,
    neonColorHex: isApex ? 0xf59e0b : null,
    paintMat,
    taillightMat,
    headlightMat,
    lipSpoilerMesh,
    gtSpoilerGroup,
    neonMesh,
    neonMat,
    glassMeshes,
    glassMat,
    glassBroken: false,
    gltfRimMat,
    gltfRimTexturedMat,
  };

  const hydrate = (template: THREE.Group) => {
    bodyPivot.remove(fallbackGroup);
    const clone = template.clone(true);
    clone.updateMatrixWorld(true);

    // 1. Find all 4 tire/rim nodes, sibling brake-disc rotor nodes, and brake caliper nodes
    const wheelNodes: THREE.Object3D[] = [];
    const seenWheelNames = new Set<string>();
    const preferredRoots = new Set(['OBJECTS.004', 'OBJECTS.001', 'OBJECTS.002', 'OBJECTS.003']);
    clone.traverse((obj) => {
      if (preferredRoots.has(obj.name) && !seenWheelNames.has(obj.name)) {
        seenWheelNames.add(obj.name);
        wheelNodes.push(obj);
      }
    });
    if (wheelNodes.length < 4) {
      clone.traverse((obj) => {
        if (
          (obj.name === 'Object_35' || obj.name.startsWith('Object_35.')) &&
          !seenWheelNames.has(obj.name)
        ) {
          seenWheelNames.add(obj.name);
          wheelNodes.push(obj);
        }
      });
    }

    const wheelNodeSet = new Set<THREE.Object3D>();
    for (const wn of wheelNodes) {
      wn.traverse((child) => wheelNodeSet.add(child));
    }

    const caliperNodes: THREE.Object3D[] = [];
    const caliperSet = new Set<THREE.Object3D>();
    clone.traverse((obj) => {
      if (
        (obj.name === 'Object_37' || obj.name.startsWith('Object_37.')) &&
        !wheelNodeSet.has(obj)
      ) {
        caliperNodes.push(obj);
        obj.traverse((c) => caliperSet.add(c));
      }
    });

    const rotorMeshes: THREE.Mesh[] = [];
    const rotorBox = new THREE.Box3();
    const rotorCenter = new THREE.Vector3();
    clone.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh || wheelNodeSet.has(obj) || caliperSet.has(obj)) return;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const isRotorPart = mats.some((m) => {
        const mn = m?.name || '';
        return mn === '.015' || mn === '.019' || mn === '.021';
      });
      if (isRotorPart) {
        rotorMeshes.push(mesh);
      }
    });

    const caliperBox = new THREE.Box3();
    const caliperCenter = new THREE.Vector3();
    const wheelBox = new THREE.Box3();
    const wheelCenter = new THREE.Vector3();
    const wheelSize = new THREE.Vector3();
    const attachedRotors = new Set<THREE.Mesh>();
    const attachedCalipers = new Set<THREE.Object3D>();

    for (const wNode of wheelNodes) {
      wheelBox.setFromObject(wNode);
      if (wheelBox.isEmpty()) continue;
      wheelBox.getCenter(wheelCenter);
      wheelBox.getSize(wheelSize);
      const wheelRadius = Math.max(0.28, wheelSize.y * 0.5);
      const wheelWidth = Math.max(0.2, wheelSize.x);

      const wheelGroup = new THREE.Group();
      wheelGroup.position.copy(wheelCenter);
      wheelGroup.updateMatrixWorld(true);
      wheelGroup.attach(wNode);

      // Attach concentric brake disc / hub parts so discs spin smoothly without staying static inside spokes
      for (const rMesh of rotorMeshes) {
        if (attachedRotors.has(rMesh)) continue;
        rotorBox.setFromObject(rMesh);
        if (rotorBox.isEmpty()) continue;
        rotorBox.getCenter(rotorCenter);
        if (Math.hypot(rotorCenter.x - wheelCenter.x, rotorCenter.z - wheelCenter.z) < 0.65) {
          attachedRotors.add(rMesh);
          wheelGroup.attach(rMesh);
        }
      }

      // Add subtle forged 5-lug center hub & metallic outer spoke contrast markers so rolling motion is unmistakable
      const outSign = wheelCenter.x >= 0 ? 1 : -1;
      const spokeMarkerGeo = new THREE.BoxGeometry(0.016, wheelRadius * 0.88, 0.036);
      for (let si = 0; si < 5; si++) {
        const spokeAccent = new THREE.Mesh(spokeMarkerGeo, gltfRimMat);
        spokeAccent.position.set(outSign * (wheelWidth * 0.43), 0, 0);
        spokeAccent.rotation.x = (si * Math.PI) / 5;
        wheelGroup.add(spokeAccent);
      }
      const centerCap = new THREE.Mesh(
        new THREE.CylinderGeometry(wheelRadius * 0.14, wheelRadius * 0.14, 0.022, 12),
        gltfRimMat
      );
      centerCap.rotation.z = Math.PI / 2;
      centerCap.position.set(outSign * (wheelWidth * 0.44), 0, 0);
      wheelGroup.add(centerCap);

      const isFront = wheelCenter.z > 0;
      if (isFront) {
        const steerPivot = new THREE.Group();
        steerPivot.position.copy(wheelCenter);
        wheelGroup.position.set(0, 0, 0);
        steerPivot.add(wheelGroup);
        steerPivot.updateMatrixWorld(true);

        // Attach front brake caliper onto steerPivot so calipers turn with front wheels without spinning
        for (const cNode of caliperNodes) {
          if (attachedCalipers.has(cNode)) continue;
          caliperBox.setFromObject(cNode);
          if (caliperBox.isEmpty()) continue;
          caliperBox.getCenter(caliperCenter);
          if (Math.hypot(caliperCenter.x - wheelCenter.x, caliperCenter.z - wheelCenter.z) < 0.65) {
            attachedCalipers.add(cNode);
            steerPivot.attach(cNode);
          }
        }
        root.add(steerPivot);
        frontSteerPivots.push(steerPivot);
      } else {
        root.add(wheelGroup);
      }
      wheels.push(wheelGroup);
      wheelDims.push({
        radius: wheelRadius,
        width: wheelWidth,
      });
    }

    bodyPivot.add(clone);

    let capturedTexMap: THREE.Texture | null = null;
    const remapMaterial = (
      mat: THREE.Material,
      mesh: THREE.Mesh,
      inCaliper: boolean,
      inWheel: boolean
    ): THREE.Material => {
      const mName = mat.name || '';
      if (inCaliper) {
        if (mName.includes('Material.014') || mName.includes('Material.012')) {
          return gltfCaliperMat;
        }
        if (mName.includes('CRBN_JANTE')) {
          return gltfRimMat;
        }
        return carbonMat;
      }
      if (isPurpleBodyPaintMaterial(mat)) {
        return paintMat;
      }
      if (mName === '.030') {
        return taillightMat;
      }
      if (mName === '.031' || mName === '.033') {
        return headlightMat;
      }
      if (mName === '.004') {
        if (!glassMeshes.includes(mesh)) {
          mesh.renderOrder = 3;
          glassMeshes.push(mesh);
        }
        return glassMat;
      }
      if (mName.includes('Material.007')) {
        return gltfTireRubberMat;
      }
      if (mName.includes('Material.006') || mName.includes('Material.005')) {
        const std = mat as THREE.MeshStandardMaterial;
        if (std.map && !capturedTexMap && mName.includes('Material.005')) {
          capturedTexMap = std.map;
          gltfRimTexturedMat.map = std.map;
          gltfRimTexturedMat.needsUpdate = true;
        }
        return std.map ? (mName.includes('Material.005') ? gltfRimTexturedMat : gltfRimMat) : gltfRimMat;
      }
      if (mName.includes('CRBN_JANTE')) {
        return gltfRimMat;
      }
      if (mName.includes('Material.009')) {
        return inWheel ? gltfRimMat : trimAccentMat;
      }
      if (mName === '.015' || mName === '.019' || mName === '.021') {
        return sharedRotorMat ?? alloyAccentMat;
      }
      if (mName === '.012') {
        return trimAccentMat;
      }
      return mat;
    };

    const allParts: THREE.Object3D[] = [clone, ...wheels, ...frontSteerPivots];
    for (const partRoot of allParts) {
      partRoot.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh) return;
        const inCaliper = caliperSet.has(obj);
        const inWheel = wheelNodeSet.has(obj);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        shadowCasters.push(mesh);
        if (Array.isArray(mesh.material)) {
          mesh.material = mesh.material.map((m) => (m ? remapMaterial(m, mesh, inCaliper, inWheel) : m));
        } else if (mesh.material) {
          mesh.material = remapMaterial(mesh.material, mesh, inCaliper, inWheel);
        }
      });
    }
  };

  if (gltfSupercarTemplate) {
    hydrate(gltfSupercarTemplate);
  } else {
    void preloadGltfSupercarAssets().then((tpl) => {
      if (tpl) {
        hydrate(tpl);
      }
    });
  }

  return visual;
}

// --- SCULPTED ARTICULATED REALISTIC HUMAN CHARACTER (ZERO BOXES & SHARED GEOMETRIES FOR 60FPS) ---

interface HumanSharedGeos {
  sole: THREE.ExtrudeGeometry;
  shoeUpper: THREE.CapsuleGeometry;
  hip: THREE.SphereGeometry;
  torso: THREE.LatheGeometry;
  collar: THREE.TorusGeometry;
  belt: THREE.TorusGeometry;
  buckle: THREE.TorusGeometry;
  neck: THREE.LatheGeometry;
  skull: THREE.SphereGeometry;
  nose: THREE.CapsuleGeometry;
  ear: THREE.SphereGeometry;
  hairCrown: THREE.SphereGeometry;
  hairBack: THREE.SphereGeometry;
  hairBangs: THREE.CapsuleGeometry;
  hairSideLock: THREE.CapsuleGeometry;
  hairTie: THREE.TorusGeometry;
  lapel: THREE.CapsuleGeometry;
  wristWatch: THREE.TorusGeometry;
  ponytail: THREE.TubeGeometry;
  thigh: THREE.LatheGeometry;
  kneeCap: THREE.SphereGeometry;
  calf: THREE.LatheGeometry;
  deltoid: THREE.SphereGeometry;
  upperArm: THREE.LatheGeometry;
  sleeve: THREE.LatheGeometry;
  elbowJoint: THREE.SphereGeometry;
  forearm: THREE.LatheGeometry;
  hand: THREE.SphereGeometry;
  thumb: THREE.CapsuleGeometry;
  backpack: THREE.CapsuleGeometry;
  packPocket: THREE.BoxGeometry;
  packStrap: THREE.CylinderGeometry;
}

let humanGeos: HumanSharedGeos | null = null;
function getHumanGeos(): HumanSharedGeos {
  if (humanGeos) return humanGeos;

  const soleShape = new THREE.Shape();
  soleShape.moveTo(-0.048, -0.09);
  soleShape.quadraticCurveTo(0, -0.11, 0.048, -0.09);
  soleShape.lineTo(0.056, 0.08);
  soleShape.quadraticCurveTo(0.052, 0.16, 0, 0.165);
  soleShape.quadraticCurveTo(-0.052, 0.16, -0.056, 0.08);
  soleShape.closePath();
  const sole = new THREE.ExtrudeGeometry(soleShape, {
    depth: 0.028,
    bevelEnabled: true,
    bevelThickness: 0.01,
    bevelSize: 0.008,
    bevelSegments: 2,
  });
  sole.rotateX(Math.PI / 2);

  const shoeUpper = new THREE.CapsuleGeometry(0.048, 0.14, 5, 10);
  shoeUpper.rotateX(Math.PI / 2);

  const hip = new THREE.SphereGeometry(0.165, 14, 10);

  const torso = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.155, 0.01),
      new THREE.Vector2(0.145, 0.12),
      new THREE.Vector2(0.19, 0.28),
      new THREE.Vector2(0.225, 0.44),
      new THREE.Vector2(0.18, 0.53),
      new THREE.Vector2(0.075, 0.56),
      new THREE.Vector2(0.0, 0.56),
    ],
    16
  );
  torso.scale(1.0, 1.0, 0.62);
  torso.computeVertexNormals();

  const collar = new THREE.TorusGeometry(0.088, 0.022, 7, 16);
  const belt = new THREE.TorusGeometry(0.142, 0.022, 7, 20);
  const buckle = new THREE.TorusGeometry(0.024, 0.008, 6, 10);

  const neck = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.068, -0.02),
      new THREE.Vector2(0.056, 0.045),
      new THREE.Vector2(0.058, 0.105),
    ],
    12
  );

  const skull = new THREE.SphereGeometry(0.132, 20, 16);
  skull.rotateY(-Math.PI / 2);

  const nose = new THREE.CapsuleGeometry(0.013, 0.028, 4, 8);
  const ear = new THREE.SphereGeometry(0.024, 8, 8);

  const hairCrown = new THREE.SphereGeometry(0.139, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.64);
  const hairBack = new THREE.SphereGeometry(
    0.138,
    14,
    10,
    Math.PI * 1.04,
    Math.PI * 0.92,
    Math.PI * 0.34,
    Math.PI * 0.44
  );
  const hairBangs = new THREE.CapsuleGeometry(0.036, 0.11, 5, 10);
  const hairSideLock = new THREE.CapsuleGeometry(0.02, 0.085, 4, 8);
  const hairTie = new THREE.TorusGeometry(0.036, 0.011, 6, 12);
  const lapel = new THREE.CapsuleGeometry(0.015, 0.13, 4, 8);
  const wristWatch = new THREE.TorusGeometry(0.038, 0.008, 6, 12);

  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.24, -0.13),
    new THREE.Vector3(0, 0.18, -0.21),
    new THREE.Vector3(0.02, 0.06, -0.23),
    new THREE.Vector3(0.03, -0.05, -0.19),
  ]);
  const ponytail = new THREE.TubeGeometry(tailCurve, 10, 0.034, 8, false);

  const thigh = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.068, -0.4),
      new THREE.Vector2(0.086, -0.2),
      new THREE.Vector2(0.098, -0.02),
      new THREE.Vector2(0.085, 0.02),
    ],
    12
  );
  const kneeCap = new THREE.SphereGeometry(0.068, 10, 8);
  const calf = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.046, -0.38),
      new THREE.Vector2(0.068, -0.18),
      new THREE.Vector2(0.066, 0.0),
    ],
    12
  );

  const deltoid = new THREE.SphereGeometry(0.068, 10, 8);
  const upperArm = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.046, -0.24),
      new THREE.Vector2(0.058, -0.1),
      new THREE.Vector2(0.062, 0.0),
    ],
    10
  );
  const sleeve = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.06, -0.14),
      new THREE.Vector2(0.068, -0.02),
      new THREE.Vector2(0.055, 0.02),
    ],
    10
  );
  const elbowJoint = new THREE.SphereGeometry(0.045, 8, 8);
  const forearm = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.032, -0.23),
      new THREE.Vector2(0.044, -0.08),
      new THREE.Vector2(0.046, 0.0),
    ],
    10
  );
  const hand = new THREE.SphereGeometry(0.038, 9, 8);
  const thumb = new THREE.CapsuleGeometry(0.011, 0.026, 3, 6);

  const backpack = new THREE.CapsuleGeometry(0.11, 0.18, 5, 10);
  const packPocket = new THREE.BoxGeometry(0.16, 0.13, 0.055);
  const packStrap = new THREE.CylinderGeometry(0.016, 0.016, 0.36, 6);

  humanGeos = {
    sole,
    shoeUpper,
    hip,
    torso,
    collar,
    belt,
    buckle,
    neck,
    skull,
    nose,
    ear,
    hairCrown,
    hairBack,
    hairBangs,
    hairSideLock,
    hairTie,
    lapel,
    wristWatch,
    ponytail,
    thigh,
    kneeCap,
    calf,
    deltoid,
    upperArm,
    sleeve,
    elbowJoint,
    forearm,
    hand,
    thumb,
    backpack,
    packPocket,
    packStrap,
  };
  return humanGeos;
}

const matCache = new Map<string, THREE.MeshStandardMaterial>();
function getCachedStdMat(key: string, createFn: () => THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  let m = matCache.get(key);
  if (!m) {
    m = createFn();
    matCache.set(key, m);
  }
  return m;
}

function createSneakerMesh(shoeMat: THREE.Material, soleMat: THREE.Material, castShadow = true): THREE.Group {
  const g = getHumanGeos();
  const shoe = new THREE.Group();
  const sole = new THREE.Mesh(g.sole, soleMat);
  sole.position.set(0, 0.022, 0.025);
  shoe.add(sole);

  const upper = new THREE.Mesh(g.shoeUpper, shoeMat);
  upper.scale.set(1.04, 0.72, 1.0);
  upper.position.set(0, 0.054, 0.036);
  upper.castShadow = castShadow;
  shoe.add(upper);
  return shoe;
}

export function createRealisticHumanMesh(
  opts: HumanBuildOptions,
  shadowTex?: THREE.Texture
): HumanVisual {
  const g = getHumanGeos();
  const root = new THREE.Group();
  const scale = opts.scale ?? 1.0;
  const castShadow = opts.withShadow !== false;
  root.scale.setScalar(scale);

  let contactShadow: THREE.Mesh | null = null;
  if (shadowTex && castShadow) {
    contactShadow = createContactShadowPlane(0.92, 0.92, shadowTex);
    root.add(contactShadow);
  }

  const skinHex = opts.skinHex ?? '#e2b294';
  const shirtHex = opts.shirtHex ?? '#0f766e';
  const shirtPattern = opts.shirtPattern ?? 'hawaiian';
  const pantsHex = opts.pantsHex ?? '#1e3a5f';
  const hairHex = opts.hairHex ?? '#14151a';
  const shoeHex = opts.shoeHex ?? '#f8fafc';

  const fabricNormal = getFabricNormal();
  const skinMat = getCachedStdMat(`skin_${skinHex}`, () =>
    new THREE.MeshStandardMaterial({
      color: skinHex,
      roughness: 0.62,
      metalness: 0.02,
      envMapIntensity: 0.35,
    })
  );
  const faceMat = getCachedStdMat(
    `face_${skinHex}_${opts.stubble ? 1 : 0}_${opts.lipstick ? 1 : 0}`,
    () =>
      new THREE.MeshStandardMaterial({
        map: getFaceTex(skinHex, Boolean(opts.stubble), Boolean(opts.lipstick)),
        roughness: 0.58,
        metalness: 0.02,
        envMapIntensity: 0.35,
      })
  );
  const shirtMat = getCachedStdMat(`shirt_${shirtHex}_${shirtPattern}`, () =>
    new THREE.MeshStandardMaterial({
      map: getClothTex(shirtHex, shirtPattern),
      normalMap: fabricNormal,
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughness: 0.74,
      metalness: 0.03,
    })
  );
  const pantsMat = getCachedStdMat(`pants_${pantsHex}`, () =>
    new THREE.MeshStandardMaterial({
      map: getClothTex(pantsHex, 'denim'),
      normalMap: fabricNormal,
      normalScale: new THREE.Vector2(0.4, 0.4),
      roughness: 0.82,
      metalness: 0.02,
    })
  );
  const hairMat = getCachedStdMat(`hair_${hairHex}`, () =>
    new THREE.MeshStandardMaterial({
      color: hairHex,
      roughness: 0.56,
      metalness: 0.14,
    })
  );
  const shoeMat = getCachedStdMat(`shoe_${shoeHex}`, () =>
    new THREE.MeshStandardMaterial({
      color: shoeHex,
      roughness: 0.5,
      metalness: 0.05,
    })
  );
  const soleMat = getCachedStdMat('sole_white', () =>
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.84,
    })
  );
  const beltMat = getCachedStdMat('belt_black', () =>
    new THREE.MeshStandardMaterial({
      color: 0x1c1917,
      roughness: 0.45,
      metalness: 0.15,
    })
  );
  const metalMat = getCachedStdMat('buckle_gold', () =>
    new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      roughness: 0.25,
      metalness: 0.88,
    })
  );

  // Pelvis anchor (centered at hip height y = 0.88)
  const pelvis = new THREE.Group();
  pelvis.position.set(0, 0.88, 0);
  root.add(pelvis);

  const hipMesh = new THREE.Mesh(g.hip, pantsMat);
  hipMesh.scale.set(1.06, 0.72, 0.74);
  hipMesh.position.set(0, 0.02, 0);
  hipMesh.castShadow = castShadow;
  pelvis.add(hipMesh);

  // Sculpted Anatomical Torso
  const torso = new THREE.Group();
  torso.position.set(0, 0.06, 0);
  pelvis.add(torso);

  const torsoMesh = new THREE.Mesh(g.torso, shirtMat);
  torsoMesh.castShadow = castShadow;
  torso.add(torsoMesh);

  const collar = new THREE.Mesh(g.collar, shirtMat);
  collar.rotation.x = Math.PI / 2 - 0.18;
  collar.position.set(0, 0.535, 0.018);
  torso.add(collar);

  // Tailored 3D jacket / Hawaiian shirt lapels for strong chest silhouette
  if (shirtPattern === 'jacket' || shirtPattern === 'hawaiian') {
    [-1, 1].forEach((sideSign) => {
      const lapelMesh = new THREE.Mesh(g.lapel, shirtMat);
      lapelMesh.position.set(sideSign * 0.048, 0.455, 0.128);
      lapelMesh.rotation.set(0.28, 0, sideSign * -0.34);
      torso.add(lapelMesh);
    });
  }

  // Student uniform tie/ribbon when wearing school uniform
  if (opts.tieColorHex || shirtPattern === 'uniform_jhs' || shirtPattern === 'uniform_elem') {
    const tieHex = opts.tieColorHex ?? (shirtPattern === 'uniform_jhs' ? '#1e3a8a' : '#ef4444');
    const tieMat = getCachedStdMat(`tie_${tieHex}`, () =>
      new THREE.MeshStandardMaterial({ color: tieHex, roughness: 0.65 })
    );
    const tieMesh = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.22, 4), tieMat);
    tieMesh.rotation.x = Math.PI;
    tieMesh.scale.set(0.95, 1.0, 0.35);
    tieMesh.position.set(0, 0.41, 0.145);
    torso.add(tieMesh);
  }

  // Optional 3D School Backpack on torso
  if (opts.backpack) {
    const bpHex = opts.backpackHex ?? '#1e3a8a';
    const bpMat = getCachedStdMat(`bp_${bpHex}`, () =>
      new THREE.MeshStandardMaterial({ color: bpHex, roughness: 0.72 })
    );
    const pack = new THREE.Mesh(g.backpack, bpMat);
    pack.scale.set(1.25, 1.0, 0.75);
    pack.position.set(0, 0.31, -0.17);
    pack.castShadow = castShadow;
    const pocket = new THREE.Mesh(g.packPocket, beltMat);
    pocket.position.set(0, 0.24, -0.24);
    torso.add(pack, pocket);

    [-0.1, 0.1].forEach((sx) => {
      const strap = new THREE.Mesh(g.packStrap, beltMat);
      strap.position.set(sx, 0.34, 0.04);
      torso.add(strap);
    });
  }

  const belt = new THREE.Mesh(g.belt, beltMat);
  belt.rotation.x = Math.PI / 2;
  belt.scale.set(1.12, 0.74, 1);
  belt.position.set(0, 0.02, 0);
  const buckle = new THREE.Mesh(g.buckle, metalMat);
  buckle.position.set(0, 0.02, 0.115);
  torso.add(belt, buckle);

  // Contoured Neck & Realistic Oval Skull with UV-aligned Face Texture
  const head = new THREE.Group();
  head.position.set(0, 0.56, 0.01);
  torso.add(head);

  const neckMesh = new THREE.Mesh(g.neck, skinMat);
  neckMesh.castShadow = castShadow;
  head.add(neckMesh);

  const skullMesh = new THREE.Mesh(g.skull, faceMat);
  skullMesh.scale.set(0.92, 1.12, 0.98);
  skullMesh.position.set(0, 0.205, 0.01);
  skullMesh.castShadow = castShadow;
  head.add(skullMesh);

  const nose = new THREE.Mesh(g.nose, skinMat);
  nose.rotation.x = -0.28;
  nose.position.set(0, 0.195, 0.136);
  head.add(nose);

  [-0.122, 0.122].forEach((ex) => {
    const ear = new THREE.Mesh(g.ear, skinMat);
    ear.scale.set(0.45, 1.0, 0.72);
    ear.position.set(ex, 0.202, -0.004);
    head.add(ear);
  });

  // Headgear / Hair Variants (with natural side-locks framing the jaw/cheeks)
  const headgear = opts.headgear ?? 'swept';
  if (headgear === 'helmet') {
    const helmetHex = opts.helmetHex ?? '#f8fafc';
    const helmetMat = getCachedStdMat(`helmet_${helmetHex}`, () =>
      new THREE.MeshPhysicalMaterial({
        color: helmetHex,
        roughness: 0.18,
        metalness: 0.18,
        clearcoat: 0.95,
      })
    );
    const shell = new THREE.Mesh(
      new THREE.SphereGeometry(0.156, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.64),
      helmetMat
    );
    shell.position.set(0, 0.22, 0.0);
    shell.rotation.x = -0.18;
    shell.castShadow = castShadow;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.152, 0.014, 6, 20), beltMat);
    rim.rotation.x = Math.PI / 2 - 0.18;
    rim.position.set(0, 0.19, 0.0);
    const visor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.158, 0.158, 0.085, 14, 1, true, -Math.PI * 0.36, Math.PI * 0.72),
      new THREE.MeshPhysicalMaterial({
        color: 0x0f172a,
        transparent: true,
        opacity: 0.55,
        roughness: 0.06,
      })
    );
    visor.position.set(0, 0.22, 0.015);
    head.add(shell, rim, visor);
  } else {
    const crown = new THREE.Mesh(g.hairCrown, hairMat);
    crown.scale.set(0.95, 1.08, 1.04);
    crown.position.set(0, 0.214, -0.014);
    crown.rotation.x = -0.26;
    head.add(crown);

    // Full occiput / lower-nape coverage so the back of the head never shows bare skin from 3rd-person chase camera
    const backHair = new THREE.Mesh(g.hairBack, hairMat);
    backHair.scale.set(0.95, 1.08, 1.02);
    backHair.position.set(0, 0.205, 0.004);
    head.add(backHair);

    const bangs = new THREE.Mesh(g.hairBangs, hairMat);
    bangs.rotation.z = Math.PI / 2 - 0.15;
    bangs.position.set(0.01, 0.314, 0.082);
    head.add(bangs);

    // Side temple hair locks for refined facial framing
    [-0.112, 0.112].forEach((lx) => {
      const lock = new THREE.Mesh(g.hairSideLock, hairMat);
      lock.position.set(lx, 0.228, 0.04);
      lock.rotation.x = -0.14;
      head.add(lock);
    });

    if (headgear === 'ponytail') {
      const tailMesh = new THREE.Mesh(g.ponytail, hairMat);
      tailMesh.castShadow = castShadow;
      const tie = new THREE.Mesh(g.hairTie, shirtMat);
      tie.position.set(0, 0.238, -0.132);
      tie.rotation.x = Math.PI * 0.38;
      head.add(tailMesh, tie);
    } else if (headgear === 'police_cap') {
      const capMat = getCachedStdMat('police_cap', () =>
        new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6 })
      );
      const capCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.132, 0.075, 16), capMat);
      capCrown.position.set(0, 0.34, 0.005);
      const brim = new THREE.Mesh(
        new THREE.CylinderGeometry(0.15, 0.15, 0.014, 14, 1, false, -Math.PI * 0.35, Math.PI * 0.7),
        beltMat
      );
      brim.position.set(0, 0.305, 0.05);
      const emblem = new THREE.Mesh(new THREE.OctahedronGeometry(0.018, 0), metalMat);
      emblem.position.set(0, 0.34, 0.14);
      head.add(capCrown, brim, emblem);
    }
  }

  if (opts.shades) {
    const shadeLensMat = getCachedStdMat('shades_lens', () =>
      new THREE.MeshStandardMaterial({
        color: 0x080d16,
        roughness: 0.08,
        metalness: 0.65,
      })
    );
    const frameMat = metalMat;
    [-0.044, 0.044].forEach((lx) => {
      const lens = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), shadeLensMat);
      lens.scale.set(1.12, 0.76, 0.42);
      lens.position.set(lx, 0.222, 0.125);
      head.add(lens);
    });
    const bridge = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.03, 6), frameMat);
    bridge.rotation.z = Math.PI / 2;
    bridge.position.set(0, 0.232, 0.136);
    head.add(bridge);
  }

  // Sculpted Articulated Legs
  const buildLeg = (sideX: number) => {
    const legHip = new THREE.Group();
    legHip.position.set(sideX, -0.02, 0);

    const thigh = new THREE.Mesh(g.thigh, pantsMat);
    thigh.castShadow = castShadow;
    legHip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.4, 0);
    legHip.add(knee);

    const kneeCap = new THREE.Mesh(g.kneeCap, pantsMat);
    knee.add(kneeCap);

    const calf = new THREE.Mesh(g.calf, pantsMat);
    calf.castShadow = castShadow;
    knee.add(calf);

    const shoe = createSneakerMesh(shoeMat, soleMat, castShadow);
    shoe.position.set(0, -0.46, 0);
    knee.add(shoe);

    return { legHip, knee };
  };

  const legL = buildLeg(-0.105);
  const legR = buildLeg(0.105);
  pelvis.add(legL.legHip, legR.legHip);

  // Sculpted Articulated Arms + Refined Hand & Thumb
  const buildArm = (sideX: number) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(sideX, 0.47, 0);

    const deltoid = new THREE.Mesh(g.deltoid, shirtMat);
    shoulder.add(deltoid);

    const isLongSleeve = shirtPattern === 'jacket' || shirtPattern === 'pe_track';
    const upperMat = isLongSleeve ? shirtMat : skinMat;
    const sleeve = new THREE.Mesh(g.sleeve, shirtMat);
    const upper = new THREE.Mesh(g.upperArm, upperMat);
    upper.castShadow = castShadow;
    shoulder.add(upper, sleeve);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.25, 0);
    shoulder.add(elbow);

    const elbowJoint = new THREE.Mesh(g.elbowJoint, upperMat);
    elbow.add(elbowJoint);

    const forearm = new THREE.Mesh(g.forearm, upperMat);
    forearm.castShadow = castShadow;
    elbow.add(forearm);

    if (sideX < 0 && (shirtPattern === 'jacket' || shirtPattern === 'hawaiian')) {
      const watch = new THREE.Mesh(g.wristWatch, metalMat);
      watch.rotation.x = Math.PI / 2;
      watch.position.set(0, -0.21, 0);
      elbow.add(watch);
    }

    const hand = new THREE.Mesh(g.hand, skinMat);
    hand.scale.set(0.68, 1.32, 0.94);
    hand.position.set(0, -0.26, 0.01);
    const thumb = new THREE.Mesh(g.thumb, skinMat);
    thumb.position.set(sideX < 0 ? 0.022 : -0.022, -0.245, 0.032);
    thumb.rotation.x = 0.35;
    elbow.add(hand, thumb);

    return { shoulder, elbow };
  };

  const armL = buildArm(-0.245);
  const armR = buildArm(0.245);
  torso.add(armL.shoulder, armR.shoulder);

  return {
    root,
    contactShadow,
    shadowCasters: castShadow ? collectShadowCasters(root) : [],
    pelvis,
    torso,
    head,
    leftLeg: legL.legHip,
    rightLeg: legR.legHip,
    leftKnee: legL.knee,
    rightKnee: legR.knee,
    leftArm: armL.shoulder,
    rightArm: armR.shoulder,
    leftElbow: armL.elbow,
    rightElbow: armR.elbow,
  };
}

const _pose = {
  pelvisX: 0,
  pelvisY: 0.88,
  pelvisZ: 0,
  pelvisRotX: 0,
  pelvisRotY: 0,
  pelvisRotZ: 0,
  torsoX: 0,
  torsoY: 0,
  torsoZ: 0,
  headX: 0,
  headY: 0,
  headZ: 0,
  lLegX: 0,
  lLegY: 0,
  lLegZ: 0,
  rLegX: 0,
  rLegY: 0,
  rLegZ: 0,
  lKneeX: 0,
  rKneeX: 0,
  lArmX: 0,
  lArmY: 0,
  lArmZ: 0,
  rArmX: 0,
  rArmY: 0,
  rArmZ: 0,
  lElbowX: 0,
  rElbowX: 0,
};

export function applyHumanPose(
  human: HumanVisual,
  pose: HumanPose,
  animTime = 0,
  steerAngle = 0,
  dt = 0
): void {
  // Reset scratch pose target (zero heap allocation per frame)
  _pose.pelvisX = 0;
  _pose.pelvisY = 0.88;
  _pose.pelvisZ = 0;
  _pose.pelvisRotX = 0;
  _pose.pelvisRotY = 0;
  _pose.pelvisRotZ = 0;
  _pose.torsoX = 0;
  _pose.torsoY = 0;
  _pose.torsoZ = 0;
  _pose.headX = 0;
  _pose.headY = 0;
  _pose.headZ = 0;
  _pose.lLegX = 0;
  _pose.lLegY = 0;
  _pose.lLegZ = 0;
  _pose.rLegX = 0;
  _pose.rLegY = 0;
  _pose.rLegZ = 0;
  _pose.lKneeX = 0;
  _pose.rKneeX = 0;
  _pose.lArmX = 0;
  _pose.lArmY = 0;
  _pose.lArmZ = 0;
  _pose.rArmX = 0;
  _pose.rArmY = 0;
  _pose.rArmZ = 0;
  _pose.lElbowX = 0;
  _pose.rElbowX = 0;

  if (pose === 'idle') {
    const breath = Math.sin(animTime * 2.1) * 0.016;
    const weightShift = Math.sin(animTime * 0.85);
    const lookAround = Math.sin(animTime * 0.62);
    _pose.pelvisX = weightShift * 0.016;
    _pose.pelvisY = 0.875 + breath * 0.35;
    _pose.pelvisRotZ = weightShift * 0.025;
    _pose.torsoX = 0.022 + breath;
    _pose.torsoY = weightShift * 0.035;
    _pose.torsoZ = -weightShift * 0.018;
    _pose.headX = -0.015 + Math.sin(animTime * 1.1) * 0.02;
    _pose.headY = lookAround * 0.11;
    _pose.headZ = -weightShift * 0.015;
    _pose.lLegX = -0.025;
    _pose.rLegX = 0.02;
    _pose.lLegZ = -0.035;
    _pose.rLegZ = 0.035;
    _pose.lKneeX = 0.065;
    _pose.rKneeX = 0.045;
    _pose.lArmX = 0.05 + breath * 0.6;
    _pose.rArmX = 0.04 - breath * 0.6;
    _pose.lArmZ = -0.085;
    _pose.rArmZ = 0.085;
    _pose.lElbowX = -0.22;
    _pose.rElbowX = -0.22;
  } else if (pose === 'idle_look_around') {
    const scan = Math.sin(animTime * 0.92);
    const tilt = Math.sin(animTime * 1.35 + 0.7);
    const weightShift = Math.sin(animTime * 0.7);
    _pose.pelvisX = weightShift * 0.024;
    _pose.pelvisY = 0.875 + Math.sin(animTime * 2.0) * 0.008;
    _pose.pelvisRotY = scan * 0.08;
    _pose.pelvisRotZ = weightShift * 0.032;
    _pose.torsoX = 0.015;
    _pose.torsoY = scan * 0.22;
    _pose.torsoZ = -weightShift * 0.02;
    _pose.headX = -0.045 + tilt * 0.06;
    _pose.headY = scan * 0.48;
    _pose.headZ = tilt * 0.075;
    _pose.lLegX = -0.035;
    _pose.rLegX = 0.04;
    _pose.lLegZ = -0.048;
    _pose.rLegZ = 0.048;
    _pose.lKneeX = 0.07;
    _pose.rKneeX = 0.04;
    _pose.lArmX = 0.08 + scan * 0.06;
    _pose.lArmZ = -0.1;
    _pose.lElbowX = -0.34;
    _pose.rArmX = -0.18 - Math.max(0, scan) * 0.22;
    _pose.rArmY = -0.08;
    _pose.rArmZ = 0.12;
    _pose.rElbowX = -0.68 - Math.abs(scan) * 0.25;
  } else if (pose === 'idle_check_phone') {
    const breath = Math.sin(animTime * 1.9) * 0.012;
    const scrollPulse = Math.sin(animTime * 3.8) * 0.045;
    const glance = Math.sin(animTime * 0.75) * 0.08;
    _pose.pelvisX = Math.sin(animTime * 0.55) * 0.015;
    _pose.pelvisY = 0.874 + breath * 0.3;
    _pose.pelvisRotZ = 0.022;
    _pose.torsoX = 0.095 + breath;
    _pose.torsoY = -0.06 + glance * 0.4;
    _pose.torsoZ = -0.018;
    // 頭自然微低注視掌心螢幕
    _pose.headX = 0.44 + Math.sin(animTime * 1.4) * 0.03;
    _pose.headY = 0.05 + glance;
    _pose.headZ = 0.025;
    _pose.lLegX = -0.02;
    _pose.rLegX = 0.03;
    _pose.lLegZ = -0.04;
    _pose.rLegZ = 0.04;
    _pose.lKneeX = 0.06;
    _pose.rKneeX = 0.05;
    // 左臂自然垂放或微護胸前
    _pose.lArmX = -0.12;
    _pose.lArmY = 0.14;
    _pose.lArmZ = -0.08;
    _pose.lElbowX = -0.48;
    // 右臂抬起握持手機於胸前閱讀高度
    _pose.rArmX = -0.64 + scrollPulse * 0.25;
    _pose.rArmY = 0.24;
    _pose.rArmZ = 0.07;
    _pose.rElbowX = -1.44 + scrollPulse;
  } else if (pose === 'idle_stretch') {
    const wave = 0.5 - 0.5 * Math.cos(animTime * 1.45);
    const stretch = Math.pow(wave, 0.85);
    const yawnRoll = Math.sin(animTime * 1.1) * 0.05;
    _pose.pelvisY = 0.875 + stretch * 0.028;
    _pose.pelvisRotX = -stretch * 0.05;
    _pose.torsoX = 0.02 - stretch * 0.18;
    _pose.torsoY = yawnRoll;
    _pose.torsoZ = yawnRoll * 0.4;
    _pose.headX = -0.02 - stretch * 0.22;
    _pose.headY = yawnRoll * 0.9;
    _pose.lLegX = -0.03;
    _pose.rLegX = 0.03;
    _pose.lLegZ = -0.055;
    _pose.rLegZ = 0.055;
    _pose.lKneeX = Math.max(0.02, 0.07 - stretch * 0.05);
    _pose.rKneeX = Math.max(0.02, 0.07 - stretch * 0.05);
    // 雙臂大幅舉高外展伸懶腰
    _pose.lArmX = THREE.MathUtils.lerp(0.04, -2.52, stretch);
    _pose.rArmX = THREE.MathUtils.lerp(0.04, -2.48, stretch);
    _pose.lArmY = -0.18 * stretch;
    _pose.rArmY = 0.18 * stretch;
    _pose.lArmZ = THREE.MathUtils.lerp(-0.08, -0.38, stretch);
    _pose.rArmZ = THREE.MathUtils.lerp(0.08, 0.38, stretch);
    _pose.lElbowX = THREE.MathUtils.lerp(-0.24, -0.34, stretch);
    _pose.rElbowX = THREE.MathUtils.lerp(-0.24, -0.34, stretch);
  } else if (pose === 'idle_gaze_sky') {
    const skyScan = Math.sin(animTime * 0.58);
    const breath = Math.sin(animTime * 1.75) * 0.014;
    const sway = Math.sin(animTime * 0.78);
    _pose.pelvisX = sway * 0.018;
    _pose.pelvisY = 0.876 + breath * 0.3;
    _pose.pelvisRotZ = sway * 0.024;
    _pose.torsoX = -0.065 + breath * 0.5;
    _pose.torsoY = skyScan * 0.14;
    _pose.torsoZ = -sway * 0.018;
    // 頭部明顯仰望天空並緩慢巡看雲層或飛鳥
    _pose.headX = -0.48 + Math.sin(animTime * 0.9) * 0.075;
    _pose.headY = skyScan * 0.34;
    _pose.headZ = Math.cos(animTime * 0.65) * 0.055;
    _pose.lLegX = -0.03;
    _pose.rLegX = 0.035;
    _pose.lLegZ = -0.045;
    _pose.rLegZ = 0.045;
    _pose.lKneeX = 0.06;
    _pose.rKneeX = 0.04;
    // 左臂自然垂放微後擺，右臂輕抬叉腰或偶爾遮光觀望天際
    _pose.lArmX = 0.12;
    _pose.lArmZ = -0.1;
    _pose.lElbowX = -0.32;
    const handShield = Math.max(0, Math.sin(animTime * 0.42));
    _pose.rArmX = THREE.MathUtils.lerp(0.08, -1.25, handShield * 0.65);
    _pose.rArmY = THREE.MathUtils.lerp(0.02, -0.18, handShield * 0.65);
    _pose.rArmZ = THREE.MathUtils.lerp(0.11, 0.22, handShield * 0.65);
    _pose.rElbowX = THREE.MathUtils.lerp(-0.42, -1.42, handShield * 0.65);
  } else if (pose === 'walk' || pose === 'run') {
    const isRun = pose === 'run';
    const amp = isRun ? 0.9 : 0.54;
    const phase = animTime;
    const s = Math.sin(phase);
    const c = Math.cos(phase);
    const doubleBob = Math.cos(phase * 2);

    // Double-frequency COM vertical bob + natural pelvic yaw & roll
    _pose.pelvisY = (isRun ? 0.84 : 0.875) + (0.5 - 0.5 * doubleBob) * (isRun ? 0.052 : 0.024);
    _pose.pelvisRotY = -s * (isRun ? 0.14 : 0.075);
    _pose.pelvisRotZ = c * (isRun ? 0.055 : 0.032);

    // Thoracic counter-rotation stabilizes head while running/walking
    _pose.torsoX = isRun ? 0.19 : 0.055;
    _pose.torsoY = s * (isRun ? 0.24 : 0.14);
    _pose.torsoZ = -c * (isRun ? 0.045 : 0.025);
    _pose.headX = isRun ? -0.12 : -0.025;
    _pose.headY = -s * (isRun ? 0.11 : 0.065);

    _pose.lLegX = s * amp;
    _pose.rLegX = -s * amp;
    _pose.lLegZ = -0.025;
    _pose.rLegZ = 0.025;

    // Asymmetric swing-phase knee flexion (foot clears ground cleanly on swing forward)
    const lSwingLift = Math.max(0, -c) * amp * 1.05 + Math.max(0, s) * 0.24;
    const rSwingLift = Math.max(0, c) * amp * 1.05 + Math.max(0, -s) * 0.24;
    _pose.lKneeX = Math.max(0.06, lSwingLift + (isRun ? 0.18 : 0.09));
    _pose.rKneeX = Math.max(0.06, rSwingLift + (isRun ? 0.18 : 0.09));

    _pose.lArmX = -s * amp * (isRun ? 0.85 : 0.72);
    _pose.rArmX = s * amp * (isRun ? 0.85 : 0.72);
    _pose.lArmZ = isRun ? -0.11 : -0.08;
    _pose.rArmZ = isRun ? 0.11 : 0.08;
    _pose.lElbowX = isRun ? -1.28 + Math.max(0, -s) * 0.22 : -0.32 - Math.max(0, s) * 0.34;
    _pose.rElbowX = isRun ? -1.28 + Math.max(0, s) * 0.22 : -0.32 - Math.max(0, -s) * 0.34;
  } else if (pose === 'gaze_sea') {
    const pan = Math.sin(animTime * 0.65);
    const sway = Math.sin(animTime * 0.9);
    const shieldPhase = Math.sin(animTime * 0.35);
    _pose.pelvisX = sway * 0.022;
    _pose.pelvisY = 0.875 + Math.sin(animTime * 1.9) * 0.008;
    _pose.pelvisRotZ = sway * 0.032;
    _pose.torsoX = -0.03;
    _pose.torsoY = pan * 0.09;
    _pose.torsoZ = -sway * 0.02;
    // Slowly scan the horizon & lighthouse
    _pose.headX = -0.075 + Math.sin(animTime * 0.5) * 0.025;
    _pose.headY = pan * 0.28;
    _pose.lLegX = -0.04;
    _pose.rLegX = 0.05;
    _pose.lLegZ = -0.05;
    _pose.rLegZ = 0.05;
    _pose.lKneeX = 0.08;
    _pose.rKneeX = 0.04;
    // Left arm rests relaxed / slightly behind back
    _pose.lArmX = 0.14;
    _pose.lArmZ = -0.08;
    _pose.lElbowX = -0.36;
    // Right hand alternates between shading eyes from coastal glare and relaxed railing rest
    const shadeAmt = THREE.MathUtils.clamp(shieldPhase * 0.5 + 0.55, 0.2, 1);
    _pose.rArmX = THREE.MathUtils.lerp(-0.22, -1.78, shadeAmt);
    _pose.rArmY = THREE.MathUtils.lerp(-0.04, -0.32, shadeAmt);
    _pose.rArmZ = THREE.MathUtils.lerp(0.1, 0.24, shadeAmt);
    _pose.rElbowX = THREE.MathUtils.lerp(-0.65, -1.62, shadeAmt);
  } else if (pose === 'pickup_trash') {
    // Cyclic bend-reach-collect-stand motion
    const cycle = animTime * 1.55;
    const crouchWave = 0.5 - 0.5 * Math.cos(cycle);
    const bend = Math.pow(crouchWave, 1.35);
    const reachSweep = Math.sin(cycle * 2) * 0.11 * bend;
    _pose.pelvisY = 0.875 - bend * 0.28;
    _pose.pelvisZ = -bend * 0.09;
    _pose.pelvisRotX = bend * 0.22;
    _pose.torsoX = 0.08 + bend * 0.72;
    _pose.torsoY = -bend * 0.14 + reachSweep;
    _pose.headX = 0.22 - bend * 0.14;
    _pose.headY = -bend * 0.08;
    _pose.lLegX = -bend * 0.68;
    _pose.rLegX = -bend * 0.54;
    _pose.lLegZ = -0.08;
    _pose.rLegZ = 0.08;
    _pose.lKneeX = 0.08 + bend * 1.05;
    _pose.rKneeX = 0.08 + bend * 0.88;
    // Left arm holds coastal litter bag at side
    _pose.lArmX = 0.16 - bend * 0.24;
    _pose.lArmZ = -0.14;
    _pose.lElbowX = -0.58;
    // Right arm reaches down to pick up coastal litter
    _pose.rArmX = -0.15 - bend * 1.05;
    _pose.rArmY = -0.12 * bend;
    _pose.rArmZ = 0.1 + reachSweep;
    _pose.rElbowX = -0.34 + bend * 0.16;
  } else if (pose === 'drive_car' || pose === 'passenger') {
    _pose.pelvisY = 0.34;
    _pose.pelvisZ = -0.04;
    _pose.torsoX = -0.14;
    _pose.headX = 0.12;
    _pose.headY = steerAngle * 0.35;
    _pose.lLegX = -1.38;
    _pose.rLegX = -1.38;
    _pose.lLegY = 0.06;
    _pose.rLegY = -0.06;
    _pose.lLegZ = -0.04;
    _pose.rLegZ = 0.04;
    _pose.lKneeX = 1.32;
    _pose.rKneeX = 1.32;

    if (pose === 'drive_car') {
      _pose.lArmX = -0.88 - steerAngle * 0.28;
      _pose.rArmX = -0.88 + steerAngle * 0.28;
      _pose.lArmY = 0.12;
      _pose.rArmY = -0.12;
      _pose.lArmZ = -0.14;
      _pose.rArmZ = 0.14;
      _pose.lElbowX = -0.68;
      _pose.rElbowX = -0.68;
    } else {
      _pose.lArmX = -0.42;
      _pose.rArmX = -0.42;
      _pose.lArmZ = -0.12;
      _pose.rArmZ = 0.12;
      _pose.lElbowX = -0.95;
      _pose.rElbowX = -0.95;
    }
  } else if (pose === 'dodge') {
    const flinch = Math.sin(animTime * 8.6);
    _pose.pelvisX = flinch * 0.05;
    _pose.pelvisY = 0.76 + Math.abs(flinch) * 0.045;
    _pose.pelvisRotZ = -flinch * 0.08;
    _pose.torsoX = 0.25;
    _pose.torsoY = flinch * 0.26;
    _pose.torsoZ = flinch * 0.15;
    _pose.headX = -0.16;
    _pose.headY = -flinch * 0.3;
    _pose.lLegX = -0.38;
    _pose.rLegX = 0.32;
    _pose.lLegZ = -0.22;
    _pose.rLegZ = 0.22;
    _pose.lKneeX = 0.62;
    _pose.rKneeX = 0.56;
    _pose.lArmX = -1.36;
    _pose.rArmX = -1.44;
    _pose.lArmY = 0.28;
    _pose.rArmY = -0.28;
    _pose.lArmZ = -0.42;
    _pose.rArmZ = 0.42;
    _pose.lElbowX = -0.98;
    _pose.rElbowX = -0.98;
  } else if (pose === 'wave') {
    const waveOsc = Math.sin(animTime * 8.0);
    _pose.pelvisY = 0.88;
    _pose.torsoX = 0.02;
    _pose.torsoY = 0.08;
    _pose.torsoZ = -0.04;
    _pose.headX = -0.04;
    _pose.headY = 0.06;
    _pose.lLegZ = -0.04;
    _pose.rLegZ = 0.04;
    _pose.lKneeX = 0.06;
    _pose.rKneeX = 0.06;
    _pose.lArmX = 0.06;
    _pose.lArmZ = -0.1;
    _pose.lElbowX = -0.2;
    _pose.rArmX = -2.25 + waveOsc * 0.22;
    _pose.rArmY = -0.15;
    _pose.rArmZ = 0.35 + waveOsc * 0.25;
    _pose.rElbowX = -0.55 + waveOsc * 0.28;
  } else if (pose === 'aim_gun') {
    const sway = Math.sin(animTime * 2.4) * 0.02;
    _pose.pelvisY = 0.855;
    _pose.torsoX = 0.06;
    _pose.torsoY = -0.18 + sway;
    _pose.headX = -0.04;
    _pose.headY = 0.16;
    _pose.lLegX = -0.18;
    _pose.rLegX = 0.22;
    _pose.lLegY = 0.06;
    _pose.rLegY = -0.06;
    _pose.lLegZ = -0.06;
    _pose.rLegZ = 0.06;
    _pose.lKneeX = 0.24;
    _pose.rKneeX = 0.18;
    _pose.rArmX = -1.48;
    _pose.rArmY = -0.14;
    _pose.rArmZ = 0.04;
    _pose.rElbowX = -0.08;
    _pose.lArmX = -1.35;
    _pose.lArmY = 0.34;
    _pose.lArmZ = -0.08;
    _pose.lElbowX = -0.32;
  } else {
    // 'drive_scooter'
    _pose.pelvisY = 0.56;
    _pose.pelvisZ = -0.06;
    _pose.torsoX = 0.24;
    _pose.torsoZ = steerAngle * 0.15;
    _pose.headX = -0.14;
    _pose.headY = steerAngle * 0.45;
    _pose.lLegX = -1.02;
    _pose.rLegX = -1.02;
    _pose.lLegY = 0.24;
    _pose.rLegY = -0.24;
    _pose.lLegZ = -0.18;
    _pose.rLegZ = 0.18;
    _pose.lKneeX = 1.18;
    _pose.rKneeX = 1.18;
    _pose.lArmX = -0.84 - steerAngle * 0.2;
    _pose.rArmX = -0.84 + steerAngle * 0.2;
    _pose.lArmY = 0.06;
    _pose.rArmY = -0.06;
    _pose.lArmZ = -0.14;
    _pose.rArmZ = 0.14;
    _pose.lElbowX = -0.45;
    _pose.rElbowX = -0.45;
  }

  if (dt > 0) {
    const stepDt = Math.min(0.1, dt);
    const lambda =
      pose === 'dodge'
        ? 18
        : pose === 'run'
          ? 15
          : pose === 'drive_car' || pose === 'drive_scooter' || pose === 'passenger'
            ? 20
            : 11;
    human.pelvis.position.x = THREE.MathUtils.damp(human.pelvis.position.x, _pose.pelvisX, lambda, stepDt);
    human.pelvis.position.y = THREE.MathUtils.damp(human.pelvis.position.y, _pose.pelvisY, lambda, stepDt);
    human.pelvis.position.z = THREE.MathUtils.damp(human.pelvis.position.z, _pose.pelvisZ, lambda, stepDt);
    human.pelvis.rotation.x = THREE.MathUtils.damp(human.pelvis.rotation.x, _pose.pelvisRotX, lambda, stepDt);
    human.pelvis.rotation.y = THREE.MathUtils.damp(human.pelvis.rotation.y, _pose.pelvisRotY, lambda, stepDt);
    human.pelvis.rotation.z = THREE.MathUtils.damp(human.pelvis.rotation.z, _pose.pelvisRotZ, lambda, stepDt);

    human.torso.rotation.x = THREE.MathUtils.damp(human.torso.rotation.x, _pose.torsoX, lambda, stepDt);
    human.torso.rotation.y = THREE.MathUtils.damp(human.torso.rotation.y, _pose.torsoY, lambda, stepDt);
    human.torso.rotation.z = THREE.MathUtils.damp(human.torso.rotation.z, _pose.torsoZ, lambda, stepDt);

    human.head.rotation.x = THREE.MathUtils.damp(human.head.rotation.x, _pose.headX, lambda, stepDt);
    human.head.rotation.y = THREE.MathUtils.damp(human.head.rotation.y, _pose.headY, lambda, stepDt);
    human.head.rotation.z = THREE.MathUtils.damp(human.head.rotation.z, _pose.headZ, lambda, stepDt);

    human.leftLeg.rotation.x = THREE.MathUtils.damp(human.leftLeg.rotation.x, _pose.lLegX, lambda, stepDt);
    human.leftLeg.rotation.y = THREE.MathUtils.damp(human.leftLeg.rotation.y, _pose.lLegY, lambda, stepDt);
    human.leftLeg.rotation.z = THREE.MathUtils.damp(human.leftLeg.rotation.z, _pose.lLegZ, lambda, stepDt);

    human.rightLeg.rotation.x = THREE.MathUtils.damp(human.rightLeg.rotation.x, _pose.rLegX, lambda, stepDt);
    human.rightLeg.rotation.y = THREE.MathUtils.damp(human.rightLeg.rotation.y, _pose.rLegY, lambda, stepDt);
    human.rightLeg.rotation.z = THREE.MathUtils.damp(human.rightLeg.rotation.z, _pose.rLegZ, lambda, stepDt);

    human.leftKnee.rotation.x = THREE.MathUtils.damp(human.leftKnee.rotation.x, _pose.lKneeX, lambda, stepDt);
    human.rightKnee.rotation.x = THREE.MathUtils.damp(human.rightKnee.rotation.x, _pose.rKneeX, lambda, stepDt);

    human.leftArm.rotation.x = THREE.MathUtils.damp(human.leftArm.rotation.x, _pose.lArmX, lambda, stepDt);
    human.leftArm.rotation.y = THREE.MathUtils.damp(human.leftArm.rotation.y, _pose.lArmY, lambda, stepDt);
    human.leftArm.rotation.z = THREE.MathUtils.damp(human.leftArm.rotation.z, _pose.lArmZ, lambda, stepDt);

    human.rightArm.rotation.x = THREE.MathUtils.damp(human.rightArm.rotation.x, _pose.rArmX, lambda, stepDt);
    human.rightArm.rotation.y = THREE.MathUtils.damp(human.rightArm.rotation.y, _pose.rArmY, lambda, stepDt);
    human.rightArm.rotation.z = THREE.MathUtils.damp(human.rightArm.rotation.z, _pose.rArmZ, lambda, stepDt);

    human.leftElbow.rotation.x = THREE.MathUtils.damp(human.leftElbow.rotation.x, _pose.lElbowX, lambda, stepDt);
    human.rightElbow.rotation.x = THREE.MathUtils.damp(human.rightElbow.rotation.x, _pose.rElbowX, lambda, stepDt);
    return;
  }

  human.pelvis.position.set(_pose.pelvisX, _pose.pelvisY, _pose.pelvisZ);
  human.pelvis.rotation.set(_pose.pelvisRotX, _pose.pelvisRotY, _pose.pelvisRotZ);
  human.torso.rotation.set(_pose.torsoX, _pose.torsoY, _pose.torsoZ);
  human.head.rotation.set(_pose.headX, _pose.headY, _pose.headZ);
  human.leftLeg.rotation.set(_pose.lLegX, _pose.lLegY, _pose.lLegZ);
  human.rightLeg.rotation.set(_pose.rLegX, _pose.rLegY, _pose.rLegZ);
  human.leftKnee.rotation.x = _pose.lKneeX;
  human.rightKnee.rotation.x = _pose.rKneeX;
  human.leftArm.rotation.set(_pose.lArmX, _pose.lArmY, _pose.lArmZ);
  human.rightArm.rotation.set(_pose.rArmX, _pose.rArmY, _pose.rArmZ);
  human.leftElbow.rotation.x = _pose.lElbowX;
  human.rightElbow.rotation.x = _pose.rElbowX;
}

export function attachHandgun(human: HumanVisual): THREE.Group {
  if (human.handgun) return human.handgun;
  const gun = new THREE.Group();
  const gunMetal = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.78,
    roughness: 0.32,
  });
  const gripMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.72,
  });
  const slide = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.044, 0.22), gunMetal);
  slide.position.set(0, 0.022, 0.09);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.04, 8), gunMetal);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.022, 0.21);
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.11, 0.046), gripMat);
  grip.position.set(0, -0.038, 0.01);
  grip.rotation.x = -0.22;
  gun.add(slide, barrel, grip);
  // Mount into right hand pointing forward along arm (-Y becomes +Z when arm pitches -PI/2)
  gun.position.set(0, -0.27, 0.03);
  gun.rotation.x = Math.PI / 2;
  human.rightElbow.add(gun);
  human.handgun = gun;
  return gun;
}

export function syncHumanWeaponVisual(human: HumanVisual, weapon: WeaponId): void {
  if (!human.weaponMeshes) {
    human.weaponMeshes = {};
  }
  const cache = human.weaponMeshes;
  (['pistol', 'shotgun', 'smg'] as const).forEach((id) => {
    const existing = cache[id];
    if (existing) existing.visible = id === weapon;
  });
  if (weapon === 'none') {
    if (human.handgun) human.handgun.visible = false;
    return;
  }

  if (weapon === 'pistol') {
    const pistol = cache.pistol ?? attachHandgun(human);
    pistol.visible = true;
    cache.pistol = pistol;
    return;
  }

  if (!cache[weapon]) {
    const gun = new THREE.Group();
    const gunMetal = getCachedStdMat('player_gun_metal', () =>
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.82, roughness: 0.28 })
    );
    const gripMat = getCachedStdMat('player_gun_grip', () =>
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.72 })
    );
    if (weapon === 'shotgun') {
      const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.068, 0.32), gunMetal);
      receiver.position.set(0, 0.025, 0.08);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.44, 8), gunMetal);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 0.036, 0.34);
      const pump = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.048, 0.19), gripMat);
      pump.position.set(0, 0.004, 0.32);
      const stock = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.075, 0.24), gripMat);
      stock.position.set(0, 0.005, -0.14);
      stock.rotation.x = 0.14;
      gun.add(receiver, barrel, pump, stock);
    } else {
      // smg
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.072, 0.28), gunMetal);
      body.position.set(0, 0.025, 0.1);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.18, 8), gunMetal);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 0.03, 0.31);
      const mag = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.18, 0.042), gripMat);
      mag.position.set(0, -0.07, 0.15);
      mag.rotation.x = 0.18;
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.11, 0.044), gripMat);
      grip.position.set(0, -0.042, 0.01);
      grip.rotation.x = -0.22;
      gun.add(body, barrel, mag, grip);
    }
    gun.position.set(0, -0.27, 0.03);
    gun.rotation.x = Math.PI / 2;
    human.rightElbow.add(gun);
    cache[weapon] = gun;
  }
  cache[weapon]!.visible = true;
}

let sharedUmbrellaCanopyGeo: THREE.ConeGeometry | null = null;
let sharedUmbrellaShaftGeo: THREE.CylinderGeometry | null = null;
export function attachUmbrella(human: HumanVisual, colorHex = 0x0284c7): THREE.Group {
  if (human.umbrella) return human.umbrella;
  if (!sharedUmbrellaCanopyGeo) {
    sharedUmbrellaCanopyGeo = new THREE.ConeGeometry(0.56, 0.24, 8);
  }
  if (!sharedUmbrellaShaftGeo) {
    sharedUmbrellaShaftGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.72, 6);
  }
  const canopyMat = getCachedStdMat(`umbrella_${colorHex}`, () =>
    new THREE.MeshStandardMaterial({
      color: colorHex,
      roughness: 0.45,
      side: THREE.DoubleSide,
    })
  );
  const shaftMat = getCachedStdMat('umbrella_shaft', () =>
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.6 })
  );

  const umb = new THREE.Group();
  const shaft = new THREE.Mesh(sharedUmbrellaShaftGeo, shaftMat);
  shaft.position.set(0, 0.36, 0);
  const canopy = new THREE.Mesh(sharedUmbrellaCanopyGeo, canopyMat);
  canopy.position.set(0, 0.72, 0);
  umb.add(shaft, canopy);
  umb.position.set(0.05, 0.48, 0.14);
  umb.rotation.x = 0.14;
  umb.visible = false;
  human.torso.add(umb);
  human.umbrella = umb;
  return umb;
}

let sharedTrashBagBodyGeo: THREE.DodecahedronGeometry | null = null;
let sharedTrashBagKnotGeo: THREE.CylinderGeometry | null = null;
let sharedTrashBottleGeo: THREE.CylinderGeometry | null = null;

export function attachPedestrianTrashProp(human: HumanVisual): THREE.Group {
  if (human.trashBag) {
    human.trashBag.visible = true;
    return human.trashBag;
  }
  if (!sharedTrashBagBodyGeo) {
    sharedTrashBagBodyGeo = new THREE.DodecahedronGeometry(0.14, 0);
  }
  if (!sharedTrashBagKnotGeo) {
    sharedTrashBagKnotGeo = new THREE.CylinderGeometry(0.032, 0.048, 0.09, 6);
  }
  if (!sharedTrashBottleGeo) {
    sharedTrashBottleGeo = new THREE.CylinderGeometry(0.028, 0.032, 0.15, 7);
  }
  const bagMat = getCachedStdMat('coastal_trash_bag', () =>
    new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      roughness: 0.42,
      metalness: 0.05,
    })
  );
  const bottleMat = getCachedStdMat('coastal_trash_bottle', () =>
    new THREE.MeshStandardMaterial({
      color: 0xa5f3fc,
      roughness: 0.22,
      metalness: 0.1,
    })
  );

  const prop = new THREE.Group();
  const bagBody = new THREE.Mesh(sharedTrashBagBodyGeo, bagMat);
  bagBody.scale.set(0.95, 1.25, 0.9);
  bagBody.position.set(0, -0.18, 0.02);
  const knot = new THREE.Mesh(sharedTrashBagKnotGeo, bagMat);
  knot.position.set(0, -0.04, 0.02);
  const bottle = new THREE.Mesh(sharedTrashBottleGeo, bottleMat);
  bottle.position.set(0.05, -0.13, 0.06);
  bottle.rotation.z = 0.45;
  prop.add(bagBody, knot, bottle);
  prop.position.set(0, -0.24, 0.02);
  human.leftElbow.add(prop);
  human.trashBag = prop;
  return prop;
}

export function disposePedestrianTrashProp(human: HumanVisual): void {
  if (!human.trashBag) return;
  human.trashBag.parent?.remove(human.trashBag);
  human.trashBag = undefined;
}

let sharedPhoneBodyGeo: THREE.BoxGeometry | null = null;
let sharedPhoneScreenGeo: THREE.PlaneGeometry | null = null;

export function attachPedestrianPhoneProp(human: HumanVisual): THREE.Group {
  if (human.phoneProp) {
    human.phoneProp.visible = true;
    return human.phoneProp;
  }
  if (!sharedPhoneBodyGeo) {
    sharedPhoneBodyGeo = new THREE.BoxGeometry(0.068, 0.01, 0.135);
  }
  if (!sharedPhoneScreenGeo) {
    sharedPhoneScreenGeo = new THREE.PlaneGeometry(0.058, 0.118);
    sharedPhoneScreenGeo.rotateX(-Math.PI / 2);
  }
  const caseMat = getCachedStdMat('ped_phone_case', () =>
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.32,
      metalness: 0.72,
    })
  );
  const screenMat = getCachedStdMat('ped_phone_screen', () =>
    new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.85,
      roughness: 0.18,
    })
  );

  const phone = new THREE.Group();
  const body = new THREE.Mesh(sharedPhoneBodyGeo, caseMat);
  const screen = new THREE.Mesh(sharedPhoneScreenGeo, screenMat);
  screen.position.y = 0.006;
  phone.add(body, screen);
  phone.position.set(0.01, -0.24, 0.045);
  phone.rotation.set(0.18, 0, -0.08);
  human.rightElbow.add(phone);
  human.phoneProp = phone;
  return phone;
}

export function disposePedestrianPhoneProp(human: HumanVisual): void {
  if (!human.phoneProp) return;
  human.phoneProp.parent?.remove(human.phoneProp);
  human.phoneProp = undefined;
}

export function createProtagonistMesh(
  id: ProtagonistId,
  shadowTex: THREE.Texture
): HumanVisual {
  if (id === 'xiaolan') {
    return createRealisticHumanMesh(
      {
        skinHex: '#f0c5ad',
        shirtHex: '#be123c',
        shirtPattern: 'jacket',
        pantsHex: '#172554',
        hairHex: '#1c1512',
        shoeHex: '#f8fafc',
        headgear: 'ponytail',
        shades: true,
        lipstick: true,
        scale: 0.67,
      },
      shadowTex
    );
  }
  return createRealisticHumanMesh(
    {
      skinHex: '#e0ad8c',
      shirtHex: '#0f766e',
      shirtPattern: 'hawaiian',
      pantsHex: '#1e3a5f',
      hairHex: '#11131a',
      shoeHex: '#f8fafc',
      headgear: 'swept',
      shades: true,
      stubble: true,
      scale: MAX_HUMAN_STAND_SCALE,
    },
    shadowTex
  );
}

export function createPlayerMesh(shadowTex: THREE.Texture): PlayerVisual {
  return createProtagonistMesh('ahhai', shadowTex);
}

export function populateVehicleWithNpcCrew(
  visual: VehicleVisual,
  kind: VehicleKind,
  isPolice: boolean,
  seed: number
): void {
  const skinTones = ['#e5b699', '#d89f7c', '#ecc6ae', '#c88c6a'];
  const shirtPalette = ['#0369a1', '#b45309', '#be123c', '#0f766e', '#475569', '#15803d'];
  const helmetPalette = ['#f8fafc', '#ef4444', '#eab308', '#0284c7', '#1e293b'];

  const driver = createRealisticHumanMesh({
    skinHex: skinTones[seed % skinTones.length],
    shirtHex: isPolice ? '#1e3a8a' : shirtPalette[seed % shirtPalette.length],
    shirtPattern: isPolice ? 'police' : seed % 3 === 0 ? 'jacket' : 'casual',
    pantsHex: isPolice ? '#0f172a' : '#1e293b',
    headgear: isPolice ? 'police_cap' : kind === 'scooter' ? 'helmet' : 'swept',
    helmetHex: helmetPalette[seed % helmetPalette.length],
    shades: !isPolice && seed % 2 === 0,
    withShadow: false,
    scale: 0.68,
  });
  applyHumanPose(driver, kind === 'scooter' ? 'drive_scooter' : 'drive_car', 0, 0);
  visual.driverAnchor.add(driver.root);

  // Add front / rear passenger on ~55% of cars and ~35% of scooters
  const hasPassenger = kind === 'scooter' ? seed % 3 === 0 : seed % 2 === 0;
  if (hasPassenger) {
    const pass = createRealisticHumanMesh({
      skinHex: skinTones[(seed + 1) % skinTones.length],
      shirtHex: isPolice ? '#1e3a8a' : shirtPalette[(seed + 3) % shirtPalette.length],
      shirtPattern: isPolice ? 'police' : 'casual',
      pantsHex: isPolice ? '#0f172a' : '#334155',
      headgear: isPolice
        ? 'police_cap'
        : kind === 'scooter'
          ? 'helmet'
          : seed % 2 === 1
            ? 'ponytail'
            : 'swept',
      helmetHex: helmetPalette[(seed + 2) % helmetPalette.length],
      lipstick: seed % 2 === 1 && !isPolice,
      withShadow: false,
      scale: 0.66,
    });
    applyHumanPose(pass, kind === 'scooter' ? 'drive_scooter' : 'passenger', 0, 0);
    visual.passengerAnchor.add(pass.root);
  }
}

interface CachedVesselBundle {
  hullGeo: THREE.BoxGeometry;
  bowGeo: THREE.ConeGeometry;
  stripeGeo: THREE.BoxGeometry;
  deckGeo: THREE.BoxGeometry;
  cabinGeo: THREE.BoxGeometry;
  winGeo: THREE.BoxGeometry;
  mastGeo: THREE.CylinderGeometry;
  boomGeo: THREE.CylinderGeometry;
  lampGeo: THREE.SphereGeometry;
  hullMat: THREE.MeshStandardMaterial;
  trimMat: THREE.MeshStandardMaterial;
  deckMat: THREE.MeshStandardMaterial;
  cabinMat: THREE.MeshStandardMaterial;
  glassMat: THREE.MeshPhysicalMaterial;
  lampMat: THREE.MeshStandardMaterial;
}
let cachedBoatBundle: CachedVesselBundle | null = null;

export function createFishingBoatMesh(): THREE.Group {
  if (!cachedBoatBundle) {
    cachedBoatBundle = {
      hullGeo: new THREE.BoxGeometry(4.2, 1.5, 13.5),
      bowGeo: new THREE.ConeGeometry(2.1, 3.6, 4),
      stripeGeo: new THREE.BoxGeometry(4.32, 0.24, 13.6),
      deckGeo: new THREE.BoxGeometry(3.8, 0.2, 12.6),
      cabinGeo: new THREE.BoxGeometry(2.8, 2.2, 3.6),
      winGeo: new THREE.BoxGeometry(2.86, 0.65, 2.6),
      mastGeo: new THREE.CylinderGeometry(0.1, 0.14, 4.4, 8),
      boomGeo: new THREE.CylinderGeometry(0.06, 0.06, 5.2, 8),
      lampGeo: new THREE.SphereGeometry(0.22, 8, 8),
      hullMat: new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: getSteelTex(0x1e40af),
        roughness: 0.62,
        metalness: 0.16,
        envMapIntensity: 0.45,
      }),
      trimMat: new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: getSteelTex(0xdc2626),
        roughness: 0.62,
        envMapIntensity: 0.3,
      }),
      deckMat: new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: getSteelTex(0xdbe2ea),
        roughness: 0.85,
        envMapIntensity: 0.25,
      }),
      cabinMat: new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: getSteelTex(0xf1f5f9),
        roughness: 0.7,
        envMapIntensity: 0.3,
      }),
      glassMat: new THREE.MeshPhysicalMaterial({
        color: 0x0f172a,
        roughness: 0.12,
        clearcoat: 0.75,
        envMapIntensity: 0.9,
      }),
      lampMat: new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xfacc15,
        emissiveIntensity: 1.5,
      }),
    };
  }
  const b = cachedBoatBundle;
  const boat = new THREE.Group();

  const hull = new THREE.Mesh(b.hullGeo, b.hullMat);
  hull.position.set(0, 0.4, 0);
  hull.castShadow = true;
  boat.add(hull);

  const bow = new THREE.Mesh(b.bowGeo, b.hullMat);
  bow.rotation.x = Math.PI / 2;
  bow.rotation.y = Math.PI / 4;
  bow.scale.set(1, 1, 0.55);
  bow.position.set(0, 0.45, 8.2);
  boat.add(bow);

  const stripe = new THREE.Mesh(b.stripeGeo, b.trimMat);
  stripe.position.set(0, 1.15, 0);
  boat.add(stripe);

  const deck = new THREE.Mesh(b.deckGeo, b.deckMat);
  deck.position.set(0, 1.2, 0);
  boat.add(deck);

  const cabin = new THREE.Mesh(b.cabinGeo, b.cabinMat);
  cabin.position.set(0, 2.35, -1.8);
  cabin.castShadow = true;
  boat.add(cabin);

  const cabinWindow = new THREE.Mesh(b.winGeo, b.glassMat);
  cabinWindow.position.set(0, 2.65, -1.3);
  boat.add(cabinWindow);

  const mast = new THREE.Mesh(b.mastGeo, b.cabinMat);
  mast.position.set(0, 4.4, -1.2);
  boat.add(mast);

  const boom = new THREE.Mesh(b.boomGeo, b.cabinMat);
  boom.rotation.x = Math.PI / 2;
  boom.position.set(0, 5.2, 0.6);
  boat.add(boom);

  for (let i = 0; i < 3; i++) {
    const lamp = new THREE.Mesh(b.lampGeo, b.lampMat);
    lamp.position.set(0, 4.95, -0.4 + i * 1.4);
    boat.add(lamp);
  }

  return boat;
}

interface CachedFerryBundle {
  hullGeo: THREE.BoxGeometry;
  bowGeo: THREE.ConeGeometry;
  bandGeo: THREE.BoxGeometry;
  deck1Geo: THREE.BoxGeometry;
  winGeo: THREE.BoxGeometry;
  bridgeGeo: THREE.BoxGeometry;
  bridgeWinGeo: THREE.BoxGeometry;
  funnelGeo: THREE.CylinderGeometry;
  hullMat: THREE.MeshStandardMaterial;
  upperMat: THREE.MeshStandardMaterial;
  stripeMat: THREE.MeshStandardMaterial;
  glassMat: THREE.MeshPhysicalMaterial;
}
let cachedFerryBundle: CachedFerryBundle | null = null;

export function createFerryShipMesh(): THREE.Group {
  if (!cachedFerryBundle) {
    cachedFerryBundle = {
      hullGeo: new THREE.BoxGeometry(8.5, 3.2, 34),
      bowGeo: new THREE.ConeGeometry(4.25, 8.5, 4),
      bandGeo: new THREE.BoxGeometry(8.65, 0.6, 34.2),
      deck1Geo: new THREE.BoxGeometry(7.6, 2.8, 25),
      winGeo: new THREE.BoxGeometry(7.72, 1.0, 21),
      bridgeGeo: new THREE.BoxGeometry(6.8, 2.2, 7.5),
      bridgeWinGeo: new THREE.BoxGeometry(6.95, 0.9, 6.2),
      funnelGeo: new THREE.CylinderGeometry(0.9, 1.2, 3.2, 10),
      hullMat: new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: getSteelTex(0x0f172a),
        roughness: 0.58,
        metalness: 0.24,
        envMapIntensity: 0.45,
      }),
      upperMat: new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: getSteelTex(0xf8fafc),
        roughness: 0.52,
        envMapIntensity: 0.35,
      }),
      stripeMat: new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: getSteelTex(0x0284c7),
        roughness: 0.48,
      }),
      glassMat: new THREE.MeshPhysicalMaterial({
        color: 0x0b1628,
        roughness: 0.1,
        clearcoat: 0.85,
        envMapIntensity: 0.95,
      }),
    };
  }
  const f = cachedFerryBundle;
  const ship = new THREE.Group();

  const hull = new THREE.Mesh(f.hullGeo, f.hullMat);
  hull.position.set(0, 1.2, 0);
  hull.castShadow = true;
  ship.add(hull);

  const bow = new THREE.Mesh(f.bowGeo, f.hullMat);
  bow.rotation.x = Math.PI / 2;
  bow.rotation.y = Math.PI / 4;
  bow.scale.set(1, 1, 0.58);
  bow.position.set(0, 1.2, 20.5);
  ship.add(bow);

  const blueBand = new THREE.Mesh(f.bandGeo, f.stripeMat);
  blueBand.position.set(0, 2.7, 0);
  ship.add(blueBand);

  const deck1 = new THREE.Mesh(f.deck1Geo, f.upperMat);
  deck1.position.set(0, 4.2, -2);
  deck1.castShadow = true;
  ship.add(deck1);

  const winStrip = new THREE.Mesh(f.winGeo, f.glassMat);
  winStrip.position.set(0, 4.4, -1.5);
  ship.add(winStrip);

  const bridge = new THREE.Mesh(f.bridgeGeo, f.upperMat);
  bridge.position.set(0, 6.6, 4.5);
  bridge.castShadow = true;
  ship.add(bridge);

  const bridgeWin = new THREE.Mesh(f.bridgeWinGeo, f.glassMat);
  bridgeWin.position.set(0, 6.8, 4.9);
  ship.add(bridgeWin);

  const funnel = new THREE.Mesh(f.funnelGeo, f.stripeMat);
  funnel.position.set(0, 6.9, -9.5);
  ship.add(funnel);

  return ship;
}

/**
 * Realistic flared tree trunk with diverging primary boughs (for InstancedMesh broadleaves)
 */
export function createFlaredTreeTrunkGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  // Main tapered trunk with flared root base
  const trunk = new THREE.CylinderGeometry(0.24, 0.54, 4.0, 9);
  trunk.translate(0, 2.0, 0);
  parts.push(trunk);

  // 4 root buttress spurs
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + 0.35;
    const rootSpur = new THREE.CylinderGeometry(0.12, 0.28, 1.15, 6);
    rootSpur.rotateZ(0.45);
    rootSpur.rotateY(a);
    rootSpur.translate(Math.cos(a) * 0.28, 0.42, Math.sin(a) * 0.28);
    parts.push(rootSpur);
  }

  // 3 primary upper limbs branching outward into canopy
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3 + 0.4;
    const branch = new THREE.CylinderGeometry(0.1, 0.19, 2.1, 7);
    branch.rotateZ(0.55);
    branch.rotateY(a);
    branch.translate(Math.cos(a) * 0.62, 3.85, Math.sin(a) * 0.62);
    parts.push(branch);
  }

  const merged = mergeSimpleParts(parts);
  merged.computeVertexNormals();
  return merged;
}

/**
 * Layered multi-lobe Taiwanese banyan/camphor canopy geometry
 */
export function createRealisticBanyanCanopyGeometry(): THREE.BufferGeometry {
  const lobes: Array<[number, number, number, number, number, number]> = [
    [0, 5.2, 0, 2.35, 1.48, 2.25],
    [-1.45, 4.75, 0.85, 1.72, 1.18, 1.65],
    [1.48, 4.82, 0.72, 1.68, 1.16, 1.62],
    [0.25, 4.68, -1.48, 1.75, 1.22, 1.68],
    [-1.12, 5.1, -1.05, 1.45, 1.05, 1.42],
    [1.15, 5.18, -0.95, 1.42, 1.08, 1.38],
    [0.05, 6.08, 0.12, 1.55, 1.12, 1.5],
  ];
  const parts: THREE.BufferGeometry[] = [];
  for (const [lx, ly, lz, sx, sy, sz] of lobes) {
    const g = new THREE.IcosahedronGeometry(1.0, 1);
    g.scale(sx, sy, sz);
    g.translate(lx, ly, lz);
    parts.push(g);
  }
  const merged = mergeSimpleParts(parts);
  merged.computeVertexNormals();
  return merged;
}

/**
 * Gently arched coastal coconut/royal palm trunk geometry
 */
export function createPalmTrunkGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const segs = 6;
  const segH = 1.15;
  for (let i = 0; i < segs; i++) {
    const t = i / segs;
    const g = new THREE.CylinderGeometry(0.18 - t * 0.05, 0.22 - t * 0.05, segH * 1.06, 7);
    const leanX = Math.pow(t, 1.6) * 0.65;
    g.rotateZ(-0.08 * t);
    g.translate(leanX, i * segH + segH * 0.5, 0);
    parts.push(g);
  }
  const merged = mergeSimpleParts(parts);
  merged.computeVertexNormals();
  return merged;
}

/**
 * Radiating arched palm frond crown
 */
export function createPalmCrownGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const topX = 0.54;
  const topY = 6.85;
  const frondCount = 9;
  for (let i = 0; i < frondCount; i++) {
    const a = (i * Math.PI * 2) / frondCount;
    const frond = new THREE.ConeGeometry(0.42, 2.8, 5);
    frond.scale(1.0, 1.0, 0.24);
    frond.rotateX(Math.PI / 2 + 0.34);
    frond.rotateY(a);
    frond.translate(topX + Math.sin(a) * 1.18, topY - 0.16, Math.cos(a) * 1.18);
    parts.push(frond);
  }
  const core = new THREE.DodecahedronGeometry(0.38, 0);
  core.translate(topX, topY, 0);
  parts.push(core);
  const merged = mergeSimpleParts(parts);
  merged.computeVertexNormals();
  return merged;
}

/**
 * Multi-tier coastal casuarina windbreak spire (木麻黃防風林)
 */
export function createCasuarinaCrownGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const tiers: Array<[number, number, number]> = [
    [3.3, 1.45, 2.2],
    [4.4, 1.22, 2.1],
    [5.5, 0.96, 1.9],
    [6.5, 0.68, 1.6],
  ];
  for (const [ty, r, h] of tiers) {
    const cone = new THREE.ConeGeometry(r, h, 7);
    cone.translate(0, ty, 0);
    parts.push(cone);
  }
  const merged = mergeSimpleParts(parts);
  merged.computeVertexNormals();
  return merged;
}

export function createPedestrianSpeechBubble(
  text: string,
  accentHex = '#fbbf24'
): THREE.Sprite {
  const tex = createSpeechBubbleTexture(text, accentHex);
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: true,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.35, 0.64, 1);
  sprite.position.set(0, 2.08, 0);
  sprite.renderOrder = 6;
  return sprite;
}

export function disposePedestrianSpeechBubble(sprite: THREE.Sprite | null | undefined): void {
  if (!sprite) return;
  sprite.removeFromParent();
  const mat = sprite.material;
  if (mat instanceof THREE.SpriteMaterial) {
    mat.map?.dispose();
    mat.map = null;
    mat.dispose();
  }
}
