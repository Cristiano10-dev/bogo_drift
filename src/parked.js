// Autos estacionados: usa modelos livianos del propio juego, dibujados por instancias cerca de la cámara.
import * as THREE from 'three';

const IDS = ['wrx', 's14', 'evo3', 'cedric'], MAX = 40;
export class Parked {
  constructor(scene, world) { this.world = world; this.group = new THREE.Group(); scene.add(this.group); this.next = 0; this.L = []; this.reach = world.quality > 1 ? 170 : world.quality ? 95 : 60; }
  async load() {
    this.kits = await Promise.all(IDS.map(async (id) => { const v = await this.world.newCar(id), parts = []; v.group.updateMatrixWorld(true); v.group.traverse((m) => { if (!m.isMesh || m === v.blob || m.isSprite) return; const mat = m.material.clone(), tint = !!m.material.userData.paint && !mat.map; mat.envMap = null; if (!mat.transparent) mat.side = THREE.FrontSide; if (m.material.customProgramCacheKey) { mat.onBeforeCompile = m.material.onBeforeCompile; mat.customProgramCacheKey = m.material.customProgramCacheKey; } if (tint) mat.color.set('#fff'); const im = new THREE.InstancedMesh(m.geometry, mat, MAX); im.count = 0; im.frustumCulled = false; im.castShadow = !mat.transparent && this.world.quality > 1; im.receiveShadow = true; if (tint) im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3); this.group.add(im); parts.push({ im, local: m.matrixWorld.clone(), tint }); }); return parts; }));
  }
  build(map) { this.L = (map?.solids ?? []).filter((s) => s.k === 'coche').map((s, i) => ({ x: s.x, z: s.z, k: i % IDS.length, c: new THREE.Color(s.c), m: new THREE.Matrix4().makeRotationY(s.a).setPosition(s.x, .02, s.z) })); this.next = 0; this.group.visible = this.L.length > 0; }
  update(dt, cam, cull) {
    if (!this.kits || !this.L.length || (this.next -= dt) > 0) return; this.next = .16; cull?.view(cam, 1.45); const c = cam.position, n = IDS.map(() => 0), M = new THREE.Matrix4(); for (const p of this.L) p.d = (p.x - c.x) ** 2 + (p.z - c.z) ** 2;
    for (const p of [...this.L].filter((q) => q.d < this.reach ** 2 && (q.d < 900 || !cull || cull.sees(q.x, 0, q.z, 2.6, 1.6))).sort((a, b) => a.d - b.d)) { const i = n[p.k]; if (i >= MAX) continue; n[p.k]++; for (const q of this.kits[p.k]) { q.im.setMatrixAt(i, M.multiplyMatrices(p.m, q.local)); if (q.tint) q.im.setColorAt(i, p.c); } } this.kits.forEach((K, k) => { for (const q of K) { q.im.count = n[k]; q.im.visible = n[k] > 0; q.im.instanceMatrix.needsUpdate = true; if (q.tint) q.im.instanceColor.needsUpdate = true; } });
  }
}
