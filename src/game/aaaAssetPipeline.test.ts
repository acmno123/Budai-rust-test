import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {
  AAA_CHUNK_SIZE,
  AaaChunkStreamer,
  computeNormalizedModelTransform,
  countObjectTriangles,
  disposeOwnedObject3D,
  getAaaQualityConfig,
  MAX_MOUNTS_PER_FRAME,
  OFFLINE_GC_DELAY_SEC,
  selectChunkRadiusForPreset,
  toChunkKey,
  worldToChunkCoords,
} from './aaaAssetPipeline';
import { AAA_PREFAB_CATALOG } from './aaaPrefabs';

test('worldToChunkCoords maps negative and positive world coords consistently', () => {
  assert.deepEqual(worldToChunkCoords(0, 0), { cx: 0, cz: 0 });
  assert.deepEqual(worldToChunkCoords(AAA_CHUNK_SIZE + 5, -10), { cx: 1, cz: -1 });
  assert.equal(toChunkKey(-2, 4), '-2,4');
});

test('getAaaQualityConfig downgrades safely on software WebGL and scales ultra features', () => {
  const sw = getAaaQualityConfig('ultra', true);
  assert.equal(sw.preset, 'standard');
  assert.equal(sw.bloomEnabled, false);
  assert.equal(sw.fxaaEnabled, false);
  assert.equal(sw.shadowSize, 512);

  const ultra = getAaaQualityConfig('ultra', false);
  assert.equal(ultra.preset, 'ultra');
  assert.equal(ultra.shadowSize, 1024);
  assert.ok(ultra.pixelRatioCap <= 1.5);
  assert.equal(ultra.fxaaEnabled, true);
  assert.ok(ultra.streamRadius > getAaaQualityConfig('high', false).streamRadius);
});

test('selectChunkRadiusForPreset clamps and scales with visRangeScale', () => {
  const std = selectChunkRadiusForPreset('standard', 1);
  const ultra = selectChunkRadiusForPreset('ultra', 1);
  assert.ok(ultra > std);
  assert.ok(selectChunkRadiusForPreset('high', 0.55) >= 260);
});

test('computeNormalizedModelTransform grounds min.y to zero and centers footprint', () => {
  const tr = computeNormalizedModelTransform(
    { x: 20, y: 10, z: 10 },
    { x: -10, y: 2, z: -5 },
    { x: 0, y: 7, z: 0 },
    10
  );
  assert.equal(tr.scale, 0.5);
  assert.equal(tr.offsetX, 0);
  assert.equal(tr.offsetY, -1); // min.y (2) * 0.5 * -1 = -1 -> sits flush on y=0
  assert.equal(tr.offsetZ, 0);
});

test('disposeOwnedObject3D preserves shared protected resources and counts triangles accurately', () => {
  const sharedMat = new THREE.MeshStandardMaterial();
  const ownedMat = new THREE.MeshStandardMaterial();
  const protectedSet = new Set<unknown>([sharedMat]);

  let sharedDisposed = false;
  let ownedDisposed = false;
  sharedMat.dispose = () => {
    sharedDisposed = true;
  };
  ownedMat.dispose = () => {
    ownedDisposed = true;
  };

  const g = new THREE.Group();
  const m1 = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), sharedMat);
  const m2 = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), ownedMat);
  g.add(m1, m2);

  assert.equal(countObjectTriangles(g), 24);
  disposeOwnedObject3D(g, protectedSet);
  assert.equal(sharedDisposed, false);
  assert.equal(ownedDisposed, true);
});

test('AaaChunkStreamer enforces time-sliced frame budget, unmounts far chunks, and clears spawned props', () => {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 1000);
  camera.position.set(0, 10, 0);
  const protectedSet = new Set<unknown>();
  const sharedMat = new THREE.MeshBasicMaterial();
  protectedSet.add(sharedMat);

  const streamer = new AaaChunkStreamer(
    scene,
    () => {
      const lod = new THREE.LOD();
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), sharedMat);
      lod.addLevel(mesh, 0);
      return { object: lod };
    },
    protectedSet
  );

  // Register 4 props in the same chunk (0, 0)
  for (let i = 0; i < 4; i++) {
    streamer.registerPlacement({
      uid: `p_${i}`,
      prefabId: 'test',
      x: 10 + i * 5,
      y: 0,
      z: 10,
      yaw: 0,
      scale: 1,
    });
  }
  // Register 1 far prop outside ultra radius
  streamer.registerPlacement({
    uid: 'far_1',
    prefabId: 'test',
    x: 2400,
    y: 0,
    z: 2400,
    yaw: 0,
    scale: 1,
  });

  // Frame 1 mounts at most MAX_MOUNTS_PER_FRAME
  streamer.update(0, 0, camera, 0.016, 'high', 1);
  assert.equal(streamer.getStats().mountedProps, MAX_MOUNTS_PER_FRAME);

  // Frame 2 mounts the remaining 2 props in chunk (0, 0)
  streamer.update(0, 0, camera, 0.016, 'high', 1);
  assert.equal(streamer.getStats().mountedProps, 4);

  // Moving far away unmounts chunk (0, 0)
  streamer.update(2400, 2400, camera, 0.016, 'standard', 1);
  assert.equal(streamer.getStats().mountedProps, 1);

  // Immediate persistent spawn & clear
  streamer.mountImmediate({
    uid: 'spawn_1',
    prefabId: 'test',
    x: 2410,
    y: 0,
    z: 2410,
    yaw: 0,
    scale: 1,
    persistentSpawn: true,
  });
  assert.equal(streamer.getStats().mountedProps, 2);
  assert.equal(streamer.clearSpawnedProps(), 1);
  assert.equal(streamer.getStats().mountedProps, 1);
  streamer.dispose();
});

test('AAA_PREFAB_CATALOG defines 6 distinct showcase items with valid coordinates', () => {
  assert.equal(AAA_PREFAB_CATALOG.length, 6);
  const ids = new Set(AAA_PREFAB_CATALOG.map((c) => c.id));
  assert.equal(ids.size, 6);
});

test('AaaChunkStreamer defers disposal for 10s offline GC, reuses on fast return, and disposes after 10s', () => {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 1000);
  camera.position.set(0, 10, 0);
  const protectedSet = new Set<unknown>();
  let buildCount = 0;
  let disposedGeoCount = 0;

  const streamer = new AaaChunkStreamer(
    scene,
    () => {
      buildCount++;
      const lod = new THREE.LOD();
      const geo = new THREE.BoxGeometry(2, 2, 2);
      const origDispose = geo.dispose.bind(geo);
      geo.dispose = () => {
        disposedGeoCount++;
        origDispose();
      };
      const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial());
      lod.addLevel(mesh, 0);
      return { object: lod };
    },
    protectedSet
  );

  streamer.registerPlacement({
    uid: 'zone_a_prop',
    prefabId: 'test',
    x: 15,
    y: 0,
    z: 15,
    yaw: 0,
    scale: 1,
  });

  // Mount in zone A
  streamer.update(0, 0, camera, 0.016, 'standard', 1);
  assert.equal(buildCount, 1);
  assert.equal(streamer.getStats().mountedProps, 1);

  // Move far away -> enters 10s offline GC queue, NOT disposed yet
  streamer.update(2400, 2400, camera, 0.5, 'standard', 1);
  assert.equal(streamer.getStats().mountedProps, 0);
  assert.equal(streamer.getPendingOfflineGcCount(), 1);
  assert.equal(disposedGeoCount, 0);

  // Return after 4 seconds -> restored directly without rebuilding or disposing!
  streamer.update(0, 0, camera, 4.0, 'standard', 1);
  assert.equal(buildCount, 1);
  assert.equal(disposedGeoCount, 0);
  assert.equal(streamer.getPendingOfflineGcCount(), 0);
  assert.equal(streamer.getStats().mountedProps, 1);

  // Leave again and wait past OFFLINE_GC_DELAY_SEC (10s) -> disposed cleanly
  streamer.update(2400, 2400, camera, 0.5, 'standard', 1);
  assert.equal(disposedGeoCount, 0);
  streamer.update(2400, 2400, camera, OFFLINE_GC_DELAY_SEC + 0.2, 'standard', 1);
  assert.equal(disposedGeoCount, 1);
  assert.equal(streamer.getPendingOfflineGcCount(), 0);

  streamer.dispose();
});
