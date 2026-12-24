import * as THREE from 'three';
import { SELF_POS, FOE_POS, DOUBLES_SELF_POS, DOUBLES_FOE_POS } from './scenarios.js';

function easeOutCubic(t) {
  return 1 - (1 - t) ** 3;
}

function easeOutBack(t) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2;
}

function createZeroOffset() {
  return { x: 0, y: 0, z: 0, scale: 1, opacity: 1, flash: 0, sink: 0 };
}

function unitKey(side, slot = 0) {
  return `${side}:${slot === 1 ? 1 : 0}`;
}

function basePosForUnit(side, slot = 0, mySide = 'p1', isDoubles = false) {
  if (isDoubles) {
    const arr = side === mySide ? DOUBLES_SELF_POS : DOUBLES_FOE_POS;
    return arr[slot === 1 ? 1 : 0].clone();
  }
  return side === mySide ? SELF_POS.clone() : FOE_POS.clone();
}

const MOVE_GROUPS = {
  fireStream: new Set(['flamethrower', 'fireblast', 'overheat', 'heatwave', 'flareblitz', 'firepledge', 'blueflare', 'magmastorm', 'eruption', 'blastburn', 'sacredfire', 'torchsong', 'pyroball', 'incinerate', 'ember']),
  waterWave: new Set(['surf', 'muddywater', 'wavecrash', 'originpulse', 'sparklingaria']),
  waterJet: new Set(['hydropump', 'scald', 'waterpulse', 'liquidation', 'waterfall', 'aquajet', 'hydrosteam', 'watergun', 'bubblebeam', 'snipeshot', 'waterpledge']),
  electricBolt: new Set(['thunder', 'thunderbolt', 'voltswitch', 'wildcharge', 'discharge', 'zapcannon', 'thunderclap', 'risingvoltage', 'electrodrift', 'spark', 'shockwave', 'fusionbolt']),
  iceBeam: new Set(['icebeam', 'blizzard', 'iciclecrash', 'freezedry', 'iceshard', 'icefang', 'icepunch', 'avalanche', 'glaciate', 'tripleaxel', 'mountaingale', 'sheercold']),
  drain: new Set(['gigadrain', 'drainpunch', 'leechlife', 'hornleech', 'paraboliccharge', 'bitterblade', 'matchagotcha', 'oblivionwing', 'megadrain', 'absorb', 'drainingkiss']),
  leafStorm: new Set(['leafstorm', 'energyball', 'razorleaf', 'magicalleaf', 'petalblizzard', 'petaldance', 'woodhammer', 'seedbomb', 'solarbeam', 'solarblade', 'frenzyplant']),
  moonFairy: new Set(['moonblast', 'dazzlinggleam', 'playrough', 'spiritbreak', 'mistball', 'alluringvoice', 'fairywind']),
  psychicWave: new Set(['psychic', 'psyshock', 'expandingforce', 'futuresight', 'psystrike', 'storedpower', 'lumina', 'luminacrash', 'synchronoise', 'psybeam', 'extrasensory']),
  shadowBall: new Set(['shadowball', 'darkpulse', 'hex', 'nightshade', 'astralbarrage', 'foulplay', 'snarl', 'fierywrath', 'bittermailce', 'ominouswind']),
  dragonMeteor: new Set(['dracometeor', 'dragonascent', 'coreenforcer']),
  dragonPulse: new Set(['dragonpulse', 'outrage', 'dracodance', 'dragonclaw', 'dragontail', 'glaiverush', 'clangingscales', 'dynamaxcannon']),
  quake: new Set(['earthquake', 'earthpower', 'bulldoze', 'headlongrush', 'highhorsepower', 'precipiceblades', 'scorchingsands', 'mudbomb', 'stompingtantrum']),
  rockBarrage: new Set(['stoneedge', 'rockslide', 'headsmash', 'powergem', 'meteorbeam', 'rockblast', 'smackdown', 'stealthrock', 'rocktomb']),
  poisonSludge: new Set(['sludgebomb', 'sludgewave', 'gunkshot', 'toxic', 'poisonjab', 'mortalspin', 'venoshock', 'direclaw', 'acid']),
  windVortex: new Set(['hurricane', 'airslash', 'bravebird', 'acrobatics', 'aerialace', 'wingattack', 'bleakwindstorm', 'tailwind', 'defog', 'gust']),
  multiPunch: new Set(['closecombat', 'bulletpunch', 'machpunch', 'doubleironbash', 'triplearrows', 'jetpunch', 'meteormash', 'focusblast', 'aurasphere', 'dynamicpunch', 'superpower', 'ironhead', 'heavyslam']),
};

export class BattleVFX3D {
  constructor(scene, dex, mySide = 'p1') {
    this.scene = scene;
    this.dex = dex;
    this.mySide = mySide;
    this.isDoubles = false;
    this.root = new THREE.Group();
    this.scene.add(this.root);

    this.effects = [];
    this.unitAnims = { 'p1:0': [], 'p1:1': [], 'p2:0': [], 'p2:1': [] };
    this.faintedSides = new Set();
    this.shakePower = 0;
    this.teraRings = { 'p1:0': null, 'p1:1': null, 'p2:0': null, 'p2:1': null };

    // Shared reusable geometries
    this._geoSphere = new THREE.SphereGeometry(0.18, 12, 10);
    this._geoSmallSphere = new THREE.SphereGeometry(0.09, 8, 6);
    this._geoRing = new THREE.TorusGeometry(0.95, 0.06, 10, 36);
    this._geoOcta = new THREE.OctahedronGeometry(0.95, 0);
    this._geoShard = new THREE.OctahedronGeometry(0.18, 0);
    this._geoCone = new THREE.ConeGeometry(0.22, 0.95, 7);
    this._geoRock = new THREE.DodecahedronGeometry(0.28, 0);
    this._geoLeaf = new THREE.PlaneGeometry(0.32, 0.16);
    this._geoSlash = new THREE.TorusGeometry(1.05, 0.055, 6, 20, Math.PI * 0.85);
    this._geoBox = new THREE.BoxGeometry(0.08, 0.08, 0.08);
    this._geoWave = new THREE.CylinderGeometry(1.5, 1.8, 1.9, 18, 1, true, -Math.PI * 0.45, Math.PI * 0.9);

    // Environment group (weather + terrain)
    this.envGroup = new THREE.Group();
    this.root.add(this.envGroup);
    this.weatherKey = '';
    this.terrainKey = '';
    this.weatherParticles = null;
    this.terrainRing = null;

    // Persistent side hazards & screen barriers
    this.hazardGroups = { p1: new THREE.Group(), p2: new THREE.Group() };
    this.root.add(this.hazardGroups.p1, this.hazardGroups.p2);
    this.hazardKeys = { p1: '', p2: '' };
    this._hazardAnimTime = 0;
  }

  setDoubles(flag) {
    this.isDoubles = Boolean(flag);
  }

  hasUnitAnim(side, slot = 0) {
    return (this.unitAnims[unitKey(side, slot)]?.length || 0) > 0;
  }

  clearFainted(side, slot = 0) {
    this.faintedSides.delete(unitKey(side, slot));
  }

  _clearGroup(group) {
    const shared = new Set([
      this._geoSphere, this._geoSmallSphere, this._geoRing, this._geoOcta,
      this._geoShard, this._geoCone, this._geoRock, this._geoLeaf, this._geoSlash,
      this._geoBox, this._geoWave,
    ]);
    while (group.children.length > 0) {
      const child = group.children.pop();
      child.traverse?.((node) => {
        if (node.geometry && !shared.has(node.geometry)) {
          node.geometry.dispose();
        }
        if (node.material) {
          if (Array.isArray(node.material)) node.material.forEach((m) => m.dispose?.());
          else node.material.dispose?.();
        }
      });
    }
  }

  _buildCaltrop(spikeMat, coreMat, scale = 1) {
    const grp = new THREE.Group();
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.068 * scale, 6, 5), coreMat);
    grp.add(core);
    const prongGeo = new THREE.ConeGeometry(0.064 * scale, 0.36 * scale, 4);
    // 1 prong pointing straight UP
    const up = new THREE.Mesh(prongGeo, spikeMat);
    up.position.set(0, 0.17 * scale, 0);
    grp.add(up);
    // 3 prongs splayed outward & downward at 120° intervals
    const tilt = 1.9; // ~109° from vertical (classic tetrahedron caltrop angle)
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const p = new THREE.Mesh(prongGeo, spikeMat);
      const dir = new THREE.Vector3(Math.sin(tilt) * Math.cos(a), Math.cos(tilt), Math.sin(tilt) * Math.sin(a));
      p.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      p.position.copy(dir.multiplyScalar(0.17 * scale));
      grp.add(p);
    }
    return grp;
  }

  setSideConditions(side, conditions = {}) {
    const group = this.hazardGroups[side];
    if (!group) return;
    const sr = conditions.stealthrock ? 1 : 0;
    const spk = conditions.spikes ? Math.min(3, conditions.spikes.layers || 1) : 0;
    const tspk = conditions.toxicspikes ? Math.min(2, conditions.toxicspikes.layers || 1) : 0;
    const web = conditions.stickyweb ? 1 : 0;
    const ref = conditions.reflect ? 1 : 0;
    const ls = conditions.lightscreen ? 1 : 0;
    const av = conditions.auroraveil ? 1 : 0;

    const key = `${this.mySide}|sr${sr}|sp${spk}|ts${tspk}|w${web}|r${ref}|l${ls}|a${av}`;
    if (key === this.hazardKeys[side]) return;
    this.hazardKeys[side] = key;
    this._clearGroup(group);

    if (!sr && !spk && !tspk && !web && !ref && !ls && !av) return;

    const base = this.isDoubles
      ? basePosForUnit(side, 0, this.mySide, true).add(basePosForUnit(side, 1, this.mySide, true)).multiplyScalar(0.5)
      : basePosForUnit(side, 0, this.mySide, false);
    const foeBase = this.isDoubles
      ? basePosForUnit(side === 'p1' ? 'p2' : 'p1', 0, this.mySide, true).add(basePosForUnit(side === 'p1' ? 'p2' : 'p1', 1, this.mySide, true)).multiplyScalar(0.5)
      : basePosForUnit(side === 'p1' ? 'p2' : 'p1', 0, this.mySide, false);
    const toFoe = new THREE.Vector3().subVectors(foeBase, base).setY(0).normalize();
    const right = new THREE.Vector3(-toFoe.z, 0, toFoe.x);
    const placeOnPad = (fwd, lat, y = 0) => new THREE.Vector3(
      base.x + toFoe.x * fwd + right.x * lat,
      y,
      base.z + toFoe.z * fwd + right.z * lat
    );

    // Stealth Rock: static sharp upward-pointing jagged rock spires anchored on the field
    if (sr) {
      const rockShades = [0x9c8868, 0x857256, 0xae9a79];
      const spires = [
        // Main sharp rock spires around front and flanks of the pad
        { fwd: 1.55, lat: -1.18, r: 0.21, h: 0.88, tx: 0.08, tz: 0.14, shade: 0 },
        { fwd: 1.72, lat: -0.45, r: 0.17, h: 0.62, tx: 0.12, tz: 0.05, shade: 2 },
        { fwd: 1.66, lat: 0.56, r: 0.19, h: 0.72, tx: 0.1, tz: -0.08, shade: 1 },
        { fwd: 1.44, lat: 1.28, r: 0.23, h: 0.96, tx: 0.06, tz: -0.16, shade: 0 },
        { fwd: 0.52, lat: -1.74, r: 0.18, h: 0.78, tx: -0.04, tz: 0.14, shade: 1 },
        { fwd: 0.36, lat: 1.76, r: 0.2, h: 0.82, tx: -0.05, tz: -0.12, shade: 2 },
        // Secondary smaller crags tucked beside main spires
        { fwd: 1.38, lat: -1.46, r: 0.13, h: 0.44, tx: 0.15, tz: 0.18, shade: 1 },
        { fwd: 1.24, lat: 1.54, r: 0.14, h: 0.48, tx: 0.14, tz: -0.18, shade: 2 },
        { fwd: 1.78, lat: 0.08, r: 0.13, h: 0.46, tx: 0.16, tz: 0, shade: 0 },
      ];
      spires.forEach((sp, i) => {
        const geo = new THREE.ConeGeometry(sp.r, sp.h, 5);
        const mat = new THREE.MeshStandardMaterial({
          color: rockShades[sp.shade],
          roughness: 0.88,
          metalness: 0.06,
          flatShading: true,
        });
        const rock = new THREE.Mesh(geo, mat);
        const pos = placeOnPad(sp.fwd, sp.lat, sp.h * 0.42);
        rock.position.copy(pos);
        rock.rotation.set(sp.tx, i * 1.15, sp.tz);
        group.add(rock);
      });
    }

    // Spikes: static Showdown-style metallic 4-pronged caltrops resting on the floor (1–3 layers -> 3, 6, 9)
    if (spk > 0) {
      const spikeMat = new THREE.MeshStandardMaterial({
        color: 0xd8e0eb,
        metalness: 0.78,
        roughness: 0.22,
        flatShading: true,
      });
      const coreMat = new THREE.MeshStandardMaterial({
        color: 0x566070,
        metalness: 0.6,
        roughness: 0.38,
      });
      const slots = [
        [1.15, -0.78, 1.05], [1.28, 0.02, 1.1], [1.1, 0.82, 1.02],
        [0.48, -1.32, 0.95], [0.56, 1.32, 0.98], [1.54, -0.35, 0.88],
        [1.52, 0.42, 0.92], [-0.25, -1.48, 0.9], [-0.2, 1.5, 0.94],
      ];
      const count = spk * 3;
      for (let i = 0; i < count; i++) {
        const [fwd, lat, sc] = slots[i];
        const cal = this._buildCaltrop(spikeMat, coreMat, sc);
        cal.position.copy(placeOnPad(fwd, lat, 0.095 * sc));
        cal.rotation.y = i * 0.85;
        group.add(cal);
      }
    }

    // Toxic Spikes: static Showdown-style venomous purple caltrops + subtle sheen (1–2 layers -> 3, 6)
    if (tspk > 0) {
      const puddleGeo = new THREE.CircleGeometry(tspk > 1 ? 1.72 : 1.36, 28);
      const puddleMat = new THREE.MeshBasicMaterial({
        color: 0x9b3fd1,
        transparent: true,
        opacity: tspk > 1 ? 0.24 : 0.14,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const puddle = new THREE.Mesh(puddleGeo, puddleMat);
      puddle.rotation.x = -Math.PI / 2;
      puddle.position.set(base.x, 0.055, base.z);
      group.add(puddle);

      const spikeMat = new THREE.MeshStandardMaterial({
        color: 0xb95ee8,
        emissive: 0x4b126b,
        emissiveIntensity: 0.5,
        metalness: 0.42,
        roughness: 0.28,
        flatShading: true,
      });
      const coreMat = new THREE.MeshStandardMaterial({
        color: 0x3b0f54,
        metalness: 0.35,
        roughness: 0.4,
      });
      const slots = [
        [0.92, -0.96, 1.02], [1.02, 0.92, 1.0], [1.38, -0.02, 1.08],
        [0.2, -1.42, 0.94], [0.22, 1.44, 0.96], [1.46, 0.54, 0.88],
      ];
      const count = tspk * 3;
      for (let i = 0; i < count; i++) {
        const [fwd, lat, sc] = slots[i];
        const cal = this._buildCaltrop(spikeMat, coreMat, sc);
        cal.position.copy(placeOnPad(fwd, lat, 0.095 * sc));
        cal.rotation.y = i * 1.1 + 0.4;
        group.add(cal);
      }
    }

    // Sticky Web: crisp white radial spiderweb flat on the ground
    if (web) {
      const webVerts = [];
      const spokes = 8;
      const maxR = 2.05;
      const y = 0.068;
      for (let i = 0; i < spokes; i++) {
        const a = (i / spokes) * Math.PI * 2;
        webVerts.push(base.x, y, base.z, base.x + Math.cos(a) * maxR, y, base.z + Math.sin(a) * maxR);
      }
      for (const frac of [0.38, 0.68, 1.0]) {
        const r = maxR * frac;
        for (let i = 0; i < spokes; i++) {
          const a1 = (i / spokes) * Math.PI * 2;
          const a2 = ((i + 1) / spokes) * Math.PI * 2;
          webVerts.push(
            base.x + Math.cos(a1) * r, y, base.z + Math.sin(a1) * r,
            base.x + Math.cos(a2) * r, y, base.z + Math.sin(a2) * r
          );
        }
      }
      const lineGeo = new THREE.BufferGeometry();
      lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(webVerts, 3));
      const lineMat = new THREE.LineBasicMaterial({
        color: 0xf4f8ff,
        transparent: true,
        opacity: 0.62,
      });
      group.add(new THREE.LineSegments(lineGeo, lineMat));
    }

    // Screens & Aurora Veil: curved translucent energy shields facing the opponent
    const screens = [];
    if (ref) screens.push({ color: 0xffb74d, offset: 0 });
    if (ls) screens.push({ color: 0x64d8ff, offset: 0.22 });
    if (av) screens.push({ color: 0x8ef5e4, offset: 0.12 });
    screens.forEach((sc, idx) => {
      const mat = new THREE.MeshBasicMaterial({
        color: sc.color,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const wall = new THREE.Mesh(this._geoWave, mat);
      wall.scale.set(1.1, 1.12, 0.42);
      wall.position.set(
        base.x + toFoe.x * (1.75 + sc.offset + idx * 0.08),
        1.05,
        base.z + toFoe.z * (1.75 + sc.offset + idx * 0.08)
      );
      wall.lookAt(foeBase.x, 1.05, foeBase.z);
      wall.userData.screen = { phase: idx * 1.4 };
      group.add(wall);
    });
  }

  _addFx(mesh, duration, updater, disposeGeo = false) {
    this.root.add(mesh);
    this.effects.push({
      mesh,
      age: 0,
      duration,
      updater,
      disposeGeo,
    });
  }

  _addShake(amount) {
    this.shakePower = Math.max(this.shakePower, amount);
  }

  _addUnitAnim(side, duration, sampler, slot = 0) {
    const k = unitKey(side, slot);
    if (!this.unitAnims[k]) this.unitAnims[k] = [];
    this.unitAnims[k].push({ age: 0, duration, sampler });
  }

  _spawnSparks(center, colorHex, count = 16, speed = 4.2, duration = 0.55) {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 1 });
      const m = new THREE.Mesh(this._geoSmallSphere, mat);
      m.position.copy(center);
      const dir = new THREE.Vector3(
        (Math.random() - 0.5) * 2,
        Math.random() * 1.3 + 0.15,
        (Math.random() - 0.5) * 2
      ).normalize().multiplyScalar(speed * (0.45 + Math.random() * 0.65));
      this._addFx(m, duration, (t) => {
        m.position.addScaledVector(dir, 1 / 60);
        dir.y -= 0.11;
        m.scale.setScalar(Math.max(0.01, 1 - t));
        mat.opacity = 1 - t;
      });
    }
  }

  _spawnRing(pos, colorHex, { maxScale = 2.6, duration = 0.5, flat = true, rise = 0 } = {}) {
    const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.95 });
    const ring = new THREE.Mesh(this._geoRing, mat);
    ring.position.copy(pos);
    if (flat) ring.rotation.x = Math.PI / 2;
    this._addFx(ring, duration, (t) => {
      const e = easeOutCubic(t);
      ring.scale.setScalar(0.25 + e * maxScale);
      if (rise) ring.position.y = pos.y + e * rise;
      mat.opacity = 1 - t;
    });
  }

  _spawnFlash(pos, colorHex, maxScale = 1.9, duration = 0.34) {
    const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.95 });
    const s = new THREE.Mesh(this._geoSphere, mat);
    s.position.copy(pos);
    this._addFx(s, duration, (t) => {
      s.scale.setScalar(0.6 + easeOutCubic(t) * maxScale * 3.5);
      mat.opacity = (1 - t) ** 1.6;
    });
  }

  _spawnLineSegment(a, b, colorHex, thickness = 0.09, duration = 0.24) {
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    if (len < 0.01) return;
    const geo = new THREE.CylinderGeometry(thickness, thickness, len, 6);
    const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 1 });
    const seg = new THREE.Mesh(geo, mat);
    seg.position.copy(a).add(b).multiplyScalar(0.5);
    seg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    this._addFx(seg, duration, (t) => {
      mat.opacity = 1 - t;
    }, true);
  }

  _spawnLightning(from, to, colorHex = 0xffe44d) {
    const steps = 7;
    let prev = from.clone();
    for (let i = 1; i <= steps; i++) {
      const frac = i / steps;
      const next = new THREE.Vector3().lerpVectors(from, to, frac);
      if (i < steps) {
        next.x += (Math.random() - 0.5) * 0.9;
        next.y += (Math.random() - 0.5) * 0.55;
        next.z += (Math.random() - 0.5) * 0.9;
      }
      this._spawnLineSegment(prev, next, i % 2 === 0 ? 0xffffff : colorHex, 0.085, 0.28);
      prev = next;
    }
  }

  playSwitch(side, slot = 0) {
    this.faintedSides.delete(unitKey(side, slot));
    const target = basePosForUnit(side, slot, this.mySide, this.isDoubles);
    const start = side === this.mySide
      ? new THREE.Vector3(-6.2, 2.2, 5.8)
      : new THREE.Vector3(6.2, 2.6, -5.8);

    // Build 3D Poké Ball
    const ball = new THREE.Group();
    const topGeo = new THREE.SphereGeometry(0.28, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2);
    const botGeo = new THREE.SphereGeometry(0.28, 16, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
    const bandGeo = new THREE.TorusGeometry(0.28, 0.032, 6, 20);
    const btnGeo = new THREE.SphereGeometry(0.075, 10, 8);
    const topMat = new THREE.MeshStandardMaterial({ color: 0xe63946, roughness: 0.25, metalness: 0.2 });
    const botMat = new THREE.MeshStandardMaterial({ color: 0xf6f6f8, roughness: 0.3 });
    const blkMat = new THREE.MeshBasicMaterial({ color: 0x16161b });
    const top = new THREE.Mesh(topGeo, topMat);
    const bot = new THREE.Mesh(botGeo, botMat);
    const band = new THREE.Mesh(bandGeo, blkMat);
    band.rotation.x = Math.PI / 2;
    const btn = new THREE.Mesh(btnGeo, botMat);
    btn.position.z = 0.27;
    ball.add(top, bot, band, btn);
    ball.position.copy(start);

    // Hide Pokémon momentarily while ball flies
    this._addUnitAnim(side, 0.72, (t) => {
      if (t < 0.56) return { scale: 0.01, opacity: 0, y: 0.6 };
      const u = (t - 0.56) / 0.44;
      return { scale: easeOutBack(u), opacity: Math.min(1, u * 2.2), y: (1 - u) * 0.4 };
    }, slot);

    let burst = false;
    this._addFx(ball, 0.62, (t) => {
      if (t < 0.72) {
        const u = t / 0.72;
        ball.position.lerpVectors(start, new THREE.Vector3(target.x, 0.45, target.z), u);
        ball.position.y += Math.sin(u * Math.PI) * 2.3;
        ball.rotation.x += 0.35;
        ball.rotation.z += 0.22;
      } else {
        if (!burst) {
          burst = true;
          const burstPos = new THREE.Vector3(target.x, 0.9, target.z);
          this._spawnFlash(burstPos, 0xffffff, 1.4, 0.34);
          this._spawnRing(new THREE.Vector3(target.x, 0.16, target.z), 0x8be2ff, { maxScale: 2.0, duration: 0.45 });
          this._spawnSparks(burstPos, 0xd8f3ff, 16, 3.8, 0.46);
        }
        ball.scale.setScalar(Math.max(0.01, 1 - (t - 0.72) / 0.28));
      }
    }, true);
  }

  playMega(side, slot = 0) {
    const pos = basePosForUnit(side, slot, this.mySide, this.isDoubles);
    const colors = [0x5ce1e6, 0xff5ec4, 0xffd166, 0x9b72ff];
    colors.forEach((col, i) => {
      setTimeout(() => {
        if (!this.root.parent) return;
        this._spawnRing(new THREE.Vector3(pos.x, 0.25 + i * 0.22, pos.z), col, {
          maxScale: 2.3 + i * 0.2,
          duration: 0.72,
          rise: 2.2 - i * 0.2,
        });
      }, i * 65);
    });
    const center = pos.clone().add(new THREE.Vector3(0, 1.25, 0));
    this._spawnSparks(center, 0x5ce1e6, 14, 4.6, 0.72);
    this._spawnSparks(center, 0xff5ec4, 14, 4.4, 0.72);
    this._spawnSparks(center, 0xffd166, 10, 4.0, 0.65);
    this._spawnFlash(center, 0xffffff, 2.2, 0.36);
    this._addShake(0.11);
    this._addUnitAnim(side, 0.85, (t) => ({
      scale: 1 + Math.sin(t * Math.PI) * 0.22,
      flash: t < 0.45 ? Math.sin((t / 0.45) * Math.PI) * 1.1 : 0,
      opacity: 1,
    }), slot);
  }

  playTera(side, teraType = 'normal', slot = 0) {
    const k = unitKey(side, slot);
    const pos = basePosForUnit(side, slot, this.mySide, this.isDoubles).add(new THREE.Vector3(0, 1.25, 0));
    const color = new THREE.Color(this.dex.typeInfo(teraType)[1]).getHex();

    const mat = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.7,
      transparent: true,
      opacity: 0.58,
      roughness: 0.08,
      metalness: 0.3,
    });
    const shell = new THREE.Mesh(this._geoOcta, mat);
    shell.position.copy(pos);

    let shattered = false;
    this._addFx(shell, 0.85, (t) => {
      shell.rotation.y += 0.16;
      shell.rotation.x += 0.05;
      if (t < 0.65) {
        const s = 0.2 + easeOutCubic(t / 0.65) * 1.45;
        shell.scale.setScalar(s);
      } else {
        if (!shattered) {
          shattered = true;
          this._addShake(0.18);
          this._spawnFlash(pos, 0xffffff, 2.2, 0.4);
          this._spawnSparks(pos, color, 24, 5.2, 0.72);
          this._spawnRing(new THREE.Vector3(pos.x, 0.2, pos.z), color, { maxScale: 3.1, duration: 0.65 });
          // Persistent floor crystal ring
          if (this.teraRings[k]) {
            this.root.remove(this.teraRings[k]);
          }
          const prMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8 });
          const pr = new THREE.Mesh(this._geoRing, prMat);
          pr.rotation.x = Math.PI / 2;
          pr.position.set(pos.x, 0.16, pos.z);
          pr.scale.setScalar(1.72);
          this.root.add(pr);
          this.teraRings[k] = pr;
        }
        mat.opacity = 0.58 * (1 - (t - 0.65) / 0.35);
        shell.scale.setScalar(1.65 + (t - 0.65) * 2.5);
      }
    });

    this._addUnitAnim(side, 0.82, (t) => ({
      flash: t > 0.45 && t < 0.75 ? 1 : 0,
      scale: 1 + Math.sin(t * Math.PI) * 0.12,
    }), slot);
  }

  clearTeraRing(side, slot = 0) {
    const k = unitKey(side, slot);
    if (this.teraRings[k]) {
      this.root.remove(this.teraRings[k]);
      this.teraRings[k].material.dispose();
      this.teraRings[k] = null;
    }
  }

  playAttack(ev) {
    const id = String(ev.moveId || '').toLowerCase();
    const type = String(ev.moveType || 'normal').toLowerCase();
    const cat = String(ev.category || 'Physical').toLowerCase();
    const color = new THREE.Color(this.dex.typeInfo(type)[1]).getHex();

    const attSlot = ev.slot || 0;
    const tgtSlot = ev.targetSlot || 0;
    const from = basePosForUnit(ev.side, attSlot, this.mySide, this.isDoubles).add(new THREE.Vector3(0, 1.15, 0));
    const targetSide = ev.targetSide || (ev.side === this.mySide ? (this.mySide === 'p1' ? 'p2' : 'p1') : this.mySide);
    const to = basePosForUnit(targetSide, tgtSlot, this.mySide, this.isDoubles).add(new THREE.Vector3(0, 1.15, 0));
    const delta = new THREE.Vector3().subVectors(to, from);

    // Fire a matching visual toward the second opposing slot for spread moves in Doubles
    if (this.isDoubles && ev.isSpread && !ev._spreadCopy && targetSide !== ev.side) {
      this.playAttack({ ...ev, targetSlot: tgtSlot === 0 ? 1 : 0, _spreadCopy: true });
    }

    // Self-target status move
    if (targetSide === ev.side && tgtSlot === attSlot) {
      this._spawnRing(new THREE.Vector3(from.x, 0.25, from.z), color, { maxScale: 1.9, duration: 0.65, rise: 1.9 });
      this._spawnSparks(from, color, 14, 2.6, 0.58);
      this._addUnitAnim(ev.side, 0.55, (t) => ({
        y: Math.sin(t * Math.PI) * 0.45,
        scale: 1 + Math.sin(t * Math.PI) * 0.08,
      }), attSlot);
      return;
    }

    // Dash impulse for physical moves
    const dash = (reach = 0.58, dur = 0.56) => {
      if (ev._spreadCopy) return;
      this._addUnitAnim(ev.side, dur, (t) => {
        const k = t < 0.48 ? easeOutCubic(t / 0.48) : 1 - easeOutCubic((t - 0.48) / 0.52);
        return { x: delta.x * reach * k, z: delta.z * reach * k, y: Math.sin(t * Math.PI) * 0.35 };
      }, attSlot);
    };

    if (MOVE_GROUPS.fireStream.has(id) || (type === 'fire' && cat !== 'status')) {
      for (let i = 0; i < 30; i++) {
        const delay = i * 0.015;
        const c = i % 3 === 0 ? 0xfff3a1 : i % 2 === 0 ? 0xff9b29 : 0xff451a;
        const mat = new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.95 });
        const puff = new THREE.Mesh(this._geoSphere, mat);
        puff.position.copy(from);
        const jitter = new THREE.Vector3((Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.6);
        this._addFx(puff, 0.45 + delay, (t) => {
          const u = Math.max(0, (t * (0.45 + delay) - delay) / 0.45);
          if (u <= 0) { mat.opacity = 0; return; }
          puff.position.lerpVectors(from, to, u).addScaledVector(jitter, u);
          puff.position.y += u * u * 0.35;
          puff.scale.setScalar(0.55 + Math.sin(u * Math.PI) * 1.45);
          mat.opacity = 1 - u * 0.9;
        });
      }
      setTimeout(() => {
        if (!this.root.parent) return;
        this._addShake(0.14);
        this._spawnSparks(to, 0xff7b29, 20, 4.4, 0.58);
        this._spawnRing(new THREE.Vector3(to.x, 0.2, to.z), 0xff5a1f, { maxScale: 2.3, duration: 0.5 });
      }, 330);
    } else if (MOVE_GROUPS.waterWave.has(id)) {
      const mat = new THREE.MeshStandardMaterial({
        color: 0x3b9eff,
        emissive: 0x0f4d9e,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
      });
      const wave = new THREE.Mesh(this._geoWave, mat);
      wave.position.copy(from);
      wave.lookAt(to.x, from.y, to.z);
      this._addFx(wave, 0.72, (t) => {
        wave.position.lerpVectors(from, to, t);
        wave.position.y = 0.75 + Math.sin(t * Math.PI) * 0.45;
        wave.scale.set(0.8 + t * 1.2, 0.9 + Math.sin(t * Math.PI) * 0.5, 0.8 + t * 0.7);
        mat.opacity = 0.75 * (1 - t ** 2);
      });
      this._spawnSparks(to, 0x99dcff, 22, 4.5, 0.6);
      this._addShake(0.15);
    } else if (MOVE_GROUPS.waterJet.has(id) || (type === 'water' && cat !== 'status')) {
      for (let i = 0; i < 24; i++) {
        const delay = i * 0.016;
        const mat = new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0x62b6ff : 0xc7ecff, transparent: true, opacity: 0.9 });
        const drop = new THREE.Mesh(this._geoSphere, mat);
        drop.position.copy(from);
        this._addFx(drop, 0.42 + delay, (t) => {
          const u = Math.max(0, (t * (0.42 + delay) - delay) / 0.42);
          if (u <= 0) { mat.opacity = 0; return; }
          drop.position.lerpVectors(from, to, u);
          drop.position.x += Math.sin(u * 14 + i) * 0.22;
          drop.position.y += Math.cos(u * 14 + i) * 0.18;
          drop.scale.setScalar(0.75 + u * 0.55);
          mat.opacity = 1 - u * 0.65;
        });
      }
      setTimeout(() => {
        if (!this.root.parent) return;
        this._spawnSparks(to, 0x89d4ff, 20, 4.6, 0.58);
        this._spawnRing(new THREE.Vector3(to.x, 0.2, to.z), 0x4aa3ff, { maxScale: 2.2, duration: 0.48 });
      }, 300);
    } else if (MOVE_GROUPS.electricBolt.has(id) || (type === 'electric' && cat !== 'status')) {
      const skyStart = id === 'thunder' ? to.clone().add(new THREE.Vector3(0, 8, 0)) : from;
      this._spawnLightning(skyStart, to, 0xffea47);
      setTimeout(() => this._spawnLightning(skyStart, to, 0xfff59d), 110);
      setTimeout(() => this._spawnLightning(skyStart, to, 0xffd600), 220);
      this._spawnFlash(to, 0xfff3a1, 1.8, 0.36);
      this._spawnSparks(to, 0xffea47, 22, 5.2, 0.52);
      this._addShake(0.18);
    } else if (MOVE_GROUPS.iceBeam.has(id) || (type === 'ice' && cat !== 'status')) {
      this._spawnLineSegment(from, to, 0x9ef3ff, 0.14, 0.44);
      for (let i = 0; i < 8; i++) {
        const mat = new THREE.MeshStandardMaterial({ color: 0xb9f6ff, emissive: 0x3b8ea5, transparent: true, opacity: 0.9 });
        const shard = new THREE.Mesh(this._geoCone, mat);
        shard.position.copy(from).add(new THREE.Vector3((Math.random() - 0.5) * 0.9, (Math.random() - 0.5) * 0.9, 0));
        shard.lookAt(to);
        shard.rotateX(Math.PI / 2);
        const start = shard.position.clone();
        this._addFx(shard, 0.48 + i * 0.03, (t) => {
          shard.position.lerpVectors(start, to, easeOutCubic(t));
          mat.opacity = 1 - t ** 2;
        });
      }
      setTimeout(() => {
        if (!this.root.parent) return;
        this._spawnSparks(to, 0xd4fbff, 18, 4.4, 0.55);
      }, 280);
    } else if (MOVE_GROUPS.drain.has(id)) {
      // Green orbs drain FROM defender back to attacker!
      for (let i = 0; i < 16; i++) {
        const delay = i * 0.03;
        const mat = new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0x69f08a : 0xd0ffbd, transparent: true, opacity: 0.95 });
        const orb = new THREE.Mesh(this._geoSmallSphere, mat);
        orb.position.copy(to);
        const arcY = 0.8 + Math.random() * 1.4;
        this._addFx(orb, 0.56 + delay, (t) => {
          const u = Math.max(0, (t * (0.56 + delay) - delay) / 0.56);
          if (u <= 0) { mat.opacity = 0; return; }
          orb.position.lerpVectors(to, from, u);
          orb.position.y += Math.sin(u * Math.PI) * arcY;
          mat.opacity = 1 - u * 0.4;
        });
      }
      this._spawnRing(new THREE.Vector3(from.x, 0.25, from.z), 0x69f08a, { maxScale: 1.8, duration: 0.65, rise: 1.6 });
    } else if (MOVE_GROUPS.leafStorm.has(id) || (type === 'grass' && cat !== 'status')) {
      for (let i = 0; i < 20; i++) {
        const mat = new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0x58c443 : 0xa3f071, side: THREE.DoubleSide, transparent: true, opacity: 0.95 });
        const leaf = new THREE.Mesh(this._geoLeaf, mat);
        this._addFx(leaf, 0.62, (t) => {
          leaf.position.lerpVectors(from, to, t);
          leaf.position.x += Math.sin(t * 14 + i) * 0.5;
          leaf.position.y += Math.cos(t * 14 + i) * 0.35;
          leaf.rotation.set(t * 10 + i, t * 8, i);
          mat.opacity = 1 - t ** 2;
        });
      }
      this._spawnSparks(to, 0x8be28b, 14, 3.8, 0.5);
    } else if (MOVE_GROUPS.moonFairy.has(id) || (type === 'fairy' && cat !== 'status')) {
      const moonMat = new THREE.MeshBasicMaterial({ color: 0xffd1f0, transparent: true, opacity: 0.95 });
      const moon = new THREE.Mesh(this._geoSphere, moonMat);
      moon.position.copy(from);
      this._addFx(moon, 0.62, (t) => {
        moon.position.lerpVectors(from, to, easeOutCubic(t));
        moon.position.y += Math.sin(t * Math.PI) * 2.1;
        moon.scale.setScalar(1.4 + Math.sin(t * Math.PI) * 1.1);
        moonMat.opacity = 1 - t * 0.7;
      });
      setTimeout(() => {
        if (!this.root.parent) return;
        this._spawnRing(to, 0xff94d6, { maxScale: 2.5, duration: 0.55, flat: false });
        this._spawnSparks(to, 0xffe0f7, 20, 4.5, 0.6);
      }, 360);
    } else if (MOVE_GROUPS.psychicWave.has(id) || (type === 'psychic' && cat !== 'status')) {
      for (let i = 0; i < 4; i++) {
        setTimeout(() => {
          if (!this.root.parent) return;
          const mat = new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xf95587 : 0xc07eff, transparent: true, opacity: 0.9 });
          const ring = new THREE.Mesh(this._geoRing, mat);
          ring.lookAt(delta.x, delta.y, delta.z);
          this._addFx(ring, 0.48, (t) => {
            ring.position.lerpVectors(from, to, t);
            ring.scale.setScalar(0.35 + t * 1.35);
            mat.opacity = 1 - t;
          });
        }, i * 85);
      }
      this._spawnSparks(to, 0xff8bc2, 14, 3.6, 0.52);
    } else if (MOVE_GROUPS.shadowBall.has(id) || ((type === 'ghost' || type === 'dark') && cat !== 'status')) {
      const mat = new THREE.MeshBasicMaterial({ color: 0x3b1f63, transparent: true, opacity: 0.95 });
      const orb = new THREE.Mesh(this._geoSphere, mat);
      orb.position.copy(from);
      this._addFx(orb, 0.52, (t) => {
        orb.position.lerpVectors(from, to, easeOutCubic(t));
        orb.scale.setScalar(1.6 + Math.sin(t * Math.PI) * 1.2);
        mat.opacity = 1 - t * 0.6;
      });
      setTimeout(() => {
        if (!this.root.parent) return;
        this._spawnRing(to, 0xa874ff, { maxScale: 2.3, duration: 0.5, flat: false });
        this._spawnSparks(to, 0x7e4fd9, 18, 4.2, 0.52);
      }, 310);
    } else if (MOVE_GROUPS.dragonMeteor.has(id)) {
      for (let i = 0; i < 4; i++) {
        setTimeout(() => {
          if (!this.root.parent) return;
          const start = to.clone().add(new THREE.Vector3((Math.random() - 0.5) * 4, 7.5, (Math.random() - 0.5) * 3));
          const mat = new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xff7043 : 0xa371ff, transparent: true, opacity: 0.98 });
          const meteor = new THREE.Mesh(this._geoRock, mat);
          this._addFx(meteor, 0.42, (t) => {
            meteor.position.lerpVectors(start, to, t);
            meteor.scale.setScalar(1.2 + (1 - t) * 0.5);
            if (t > 0.92) {
              this._addShake(0.22);
              this._spawnFlash(to, 0xffd08a, 1.8, 0.3);
            }
          });
        }, i * 110);
      }
    } else if (MOVE_GROUPS.dragonPulse.has(id) || (type === 'dragon' && cat !== 'status')) {
      for (let i = 0; i < 18; i++) {
        const delay = i * 0.018;
        const mat = new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0x7f4aff : 0xff70d9, transparent: true, opacity: 0.9 });
        const seg = new THREE.Mesh(this._geoSphere, mat);
        this._addFx(seg, 0.42 + delay, (t) => {
          const u = Math.max(0, (t * (0.42 + delay) - delay) / 0.42);
          if (u <= 0) { mat.opacity = 0; return; }
          seg.position.lerpVectors(from, to, u);
          seg.position.y += Math.sin(u * 12 + i * 0.7) * 0.35;
          seg.scale.setScalar(1.1 + Math.sin(u * Math.PI) * 0.8);
          mat.opacity = 1 - u * 0.8;
        });
      }
      this._spawnSparks(to, 0xb18cff, 16, 4.4, 0.52);
    } else if (MOVE_GROUPS.quake.has(id) || (type === 'ground' && cat !== 'status')) {
      this._addShake(0.28);
      for (let i = 0; i < 9; i++) {
        const mat = new THREE.MeshStandardMaterial({ color: 0x9e7844, roughness: 0.95 });
        const spike = new THREE.Mesh(this._geoCone, mat);
        const offset = new THREE.Vector3((Math.random() - 0.5) * 2.3, 0, (Math.random() - 0.5) * 2.0);
        spike.position.set(to.x + offset.x, -0.5, to.z + offset.z);
        spike.scale.set(1.2, 1.8, 1.2);
        this._addFx(spike, 0.62, (t) => {
          const k = t < 0.35 ? easeOutCubic(t / 0.35) : 1 - (t - 0.35) / 0.65;
          spike.position.y = -0.45 + k * 1.35;
        });
      }
      this._spawnSparks(new THREE.Vector3(to.x, 0.4, to.z), 0xc49f66, 18, 4.0, 0.6);
    } else if (MOVE_GROUPS.rockBarrage.has(id) || (type === 'rock' && cat !== 'status')) {
      for (let i = 0; i < 7; i++) {
        const delay = i * 0.04;
        const start = to.clone().add(new THREE.Vector3((Math.random() - 0.5) * 3.5, 4.8 + Math.random() * 1.5, (Math.random() - 0.5) * 2.5));
        const mat = new THREE.MeshStandardMaterial({ color: 0x9c8a66, roughness: 0.9 });
        const rock = new THREE.Mesh(this._geoRock, mat);
        rock.position.copy(start);
        this._addFx(rock, 0.42 + delay, (t) => {
          const u = Math.max(0, (t * (0.42 + delay) - delay) / 0.42);
          if (u <= 0) return;
          rock.position.lerpVectors(start, to, u);
          rock.rotation.x += 0.25;
          rock.rotation.y += 0.2;
        });
      }
      setTimeout(() => {
        if (!this.root.parent) return;
        this._addShake(0.16);
        this._spawnSparks(to, 0xc2af82, 18, 4.6, 0.55);
      }, 300);
    } else if (MOVE_GROUPS.poisonSludge.has(id) || (type === 'poison' && cat !== 'status')) {
      for (let i = 0; i < 12; i++) {
        const delay = i * 0.025;
        const mat = new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xa33ea1 : 0xd67ce0, transparent: true, opacity: 0.92 });
        const blob = new THREE.Mesh(this._geoSphere, mat);
        this._addFx(blob, 0.48 + delay, (t) => {
          const u = Math.max(0, (t * (0.48 + delay) - delay) / 0.48);
          if (u <= 0) { mat.opacity = 0; return; }
          blob.position.lerpVectors(from, to, u);
          blob.position.y += Math.sin(u * Math.PI) * 1.5;
          blob.scale.setScalar(0.85 + Math.random() * 0.25);
          mat.opacity = 1 - u * 0.55;
        });
      }
      this._spawnSparks(to, 0xc27ee0, 14, 3.2, 0.55);
    } else if (MOVE_GROUPS.windVortex.has(id) || (type === 'flying' && cat !== 'status')) {
      if (id === 'bravebird') dash(0.75, 0.58);
      for (let i = 0; i < 4; i++) {
        setTimeout(() => {
          if (!this.root.parent) return;
          const mat = new THREE.MeshBasicMaterial({ color: 0xcbeeff, transparent: true, opacity: 0.85 });
          const arc = new THREE.Mesh(this._geoSlash, mat);
          arc.position.copy(from);
          arc.rotation.set(Math.PI / 2, 0, i * 1.2);
          this._addFx(arc, 0.44, (t) => {
            arc.position.lerpVectors(from, to, t);
            arc.rotation.z += 0.35;
            arc.scale.setScalar(0.8 + t * 0.8);
            mat.opacity = 1 - t;
          });
        }, i * 75);
      }
    } else if (MOVE_GROUPS.multiPunch.has(id) || (cat === 'physical' && (type === 'fighting' || type === 'steel'))) {
      dash(0.68, 0.58);
      for (let i = 0; i < 4; i++) {
        setTimeout(() => {
          if (!this.root.parent) return;
          const hitPos = to.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.9, (Math.random() - 0.5) * 0.8, 0));
          this._spawnFlash(hitPos, i % 2 === 0 ? 0xffffff : color, 1.2, 0.26);
          this._spawnRing(hitPos, color, { maxScale: 1.4, duration: 0.34, flat: false });
          this._addShake(0.11);
        }, 160 + i * 75);
      }
    } else if (cat === 'physical') {
      dash(0.66, 0.56);
      setTimeout(() => {
        if (!this.root.parent) return;
        for (const angle of [0.6, -0.6]) {
          const mat = new THREE.MeshBasicMaterial({ color: angle > 0 ? 0xffffff : color, transparent: true, opacity: 0.95 });
          const slash = new THREE.Mesh(this._geoSlash, mat);
          slash.position.copy(to);
          slash.rotation.z = angle;
          this._addFx(slash, 0.36, (t) => {
            slash.scale.setScalar(0.75 + t * 0.9);
            mat.opacity = 1 - t;
          });
        }
        this._spawnSparks(to, color, 18, 4.6, 0.48);
        this._addShake(0.12);
      }, 220);
    } else if (cat === 'status') {
      if (id === 'willowisp') {
        for (let i = 0; i < 3; i++) {
          const mat = new THREE.MeshBasicMaterial({ color: 0x8be2ff, transparent: true, opacity: 0.95 });
          const orb = new THREE.Mesh(this._geoSphere, mat);
          this._addFx(orb, 0.65, (t) => {
            orb.position.lerpVectors(from, to, t);
            orb.position.y += Math.sin(t * 9 + i * 2) * 0.45;
            orb.position.x += Math.cos(t * 9 + i * 2) * 0.35;
          });
        }
      } else {
        for (let i = 0; i < 3; i++) {
          setTimeout(() => {
            if (!this.root.parent) return;
            const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85 });
            const r = new THREE.Mesh(this._geoRing, mat);
            r.lookAt(delta.x, delta.y, delta.z);
            this._addFx(r, 0.5, (t) => {
              r.position.lerpVectors(from, to, t);
              r.scale.setScalar(0.35 + t * 1.1);
              mat.opacity = 1 - t;
            });
          }, i * 100);
        }
      }
    } else {
      // Generic special projectile
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95 });
      const orb = new THREE.Mesh(this._geoSphere, mat);
      this._addFx(orb, 0.48, (t) => {
        orb.position.lerpVectors(from, to, easeOutCubic(t));
        orb.scale.setScalar(1.3 + Math.sin(t * Math.PI) * 0.8);
      });
      setTimeout(() => {
        if (!this.root.parent) return;
        this._spawnSparks(to, color, 16, 4.2, 0.5);
        this._spawnRing(to, color, { maxScale: 2.0, duration: 0.45, flat: false });
      }, 280);
    }
  }

  playDamage(side, intensity = 1, slot = 0) {
    const pos = basePosForUnit(side, slot, this.mySide, this.isDoubles).add(new THREE.Vector3(0, 1.1, 0));
    this._addShake(0.12 * intensity);
    this._spawnSparks(pos, 0xffffff, Math.round(10 * intensity), 3.6, 0.42);
    this._addUnitAnim(side, 0.56, (t) => ({
      x: Math.sin(t * 36) * 0.24 * (1 - t) * intensity,
      flash: t < 0.35 ? 1 : 0,
      opacity: t > 0.15 && t < 0.28 ? 0.45 : 1,
    }), slot);
  }

  playHeal(side, slot = 0) {
    const pos = basePosForUnit(side, slot, this.mySide, this.isDoubles).add(new THREE.Vector3(0, 0.3, 0));
    this._spawnRing(pos, 0x5df28f, { maxScale: 1.9, duration: 0.65, rise: 1.8 });
    this._spawnSparks(pos.clone().add(new THREE.Vector3(0, 0.8, 0)), 0xb2ffc8, 14, 2.2, 0.65);
  }

  playBoost(side, isUp = true, slot = 0) {
    const pos = basePosForUnit(side, slot, this.mySide, this.isDoubles);
    const color = isUp ? 0x62f5a8 : 0xff7b73;
    const startY = isUp ? 0.2 : 2.3;
    const rise = isUp ? 2.1 : -1.9;
    this._spawnRing(new THREE.Vector3(pos.x, startY, pos.z), color, { maxScale: 1.75, duration: 0.58, rise });
    setTimeout(() => {
      if (!this.root.parent) return;
      this._spawnRing(new THREE.Vector3(pos.x, startY, pos.z), color, { maxScale: 1.55, duration: 0.55, rise });
    }, 120);
  }

  playStatus(side, status = '', slot = 0) {
    const pos = basePosForUnit(side, slot, this.mySide, this.isDoubles).add(new THREE.Vector3(0, 1.1, 0));
    const colorMap = { brn: 0xff8a4c, par: 0xf2d14b, psn: 0xc27ee0, tox: 0xa84fd4, slp: 0x9aa8d8, frz: 0x7fd6f0 };
    const color = colorMap[status] || 0xffffff;
    this._spawnSparks(pos, color, 14, 2.6, 0.6);
  }

  playHazard(side) {
    const target = basePosForUnit(side, 0, this.mySide, this.isDoubles);
    for (let i = 0; i < 6; i++) {
      const mat = new THREE.MeshStandardMaterial({ color: 0x8a7d65, roughness: 0.85 });
      const rock = new THREE.Mesh(this._geoRock, mat);
      const land = target.clone().add(new THREE.Vector3((Math.random() - 0.5) * 2.6, 0.18, (Math.random() - 0.5) * 2.0));
      const start = land.clone().add(new THREE.Vector3(0, 3.8, 0));
      this._addFx(rock, 0.55, (t) => {
        rock.position.lerpVectors(start, land, t);
        rock.rotation.x += 0.2;
      });
    }
  }

  playFaint(side, slot = 0) {
    const k = unitKey(side, slot);
    this.unitAnims[k] = [];
    this.faintedSides.add(k);
    const pos = basePosForUnit(side, slot, this.mySide, this.isDoubles);
    this._spawnRing(new THREE.Vector3(pos.x, 0.2, pos.z), 0xff5a5a, { maxScale: 1.85, duration: 0.6 });
    this._addUnitAnim(side, 0.68, (t) => {
      const e = t * t;
      return {
        sink: e,
        opacity: Math.max(0, 1 - Math.pow(t, 1.3) * 1.08),
      };
    }, slot);
    this.clearTeraRing(side, slot);
  }

  setEnvironment(weatherId, terrainId) {
    const wKey = weatherId || '';
    if (wKey !== this.weatherKey) {
      this.weatherKey = wKey;
      if (this.weatherParticles) {
        this.envGroup.remove(this.weatherParticles);
        this.weatherParticles.geometry.dispose();
        this.weatherParticles.material.dispose();
        this.weatherParticles = null;
      }

      if (wKey) {
        const isRain = wKey === 'raindance' || wKey === 'primordialsea';
        const isSnow = wKey === 'snow' || wKey === 'snowscape' || wKey === 'hail';
        const isSand = wKey === 'sandstorm';
        if (isRain || isSnow || isSand) {
          const count = isRain ? 260 : 180;
          const geo = new THREE.BufferGeometry();
          const positions = new Float32Array(count * 3);
          for (let i = 0; i < count; i++) {
            positions[i * 3] = (Math.random() - 0.5) * 18;
            positions[i * 3 + 1] = Math.random() * 10;
            positions[i * 3 + 2] = (Math.random() - 0.5) * 16;
          }
          geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
          const mat = new THREE.PointsMaterial({
            color: isRain ? 0x7dc4ff : isSnow ? 0xffffff : 0xdab372,
            size: isRain ? 0.14 : isSnow ? 0.16 : 0.13,
            transparent: true,
            opacity: isRain ? 0.65 : 0.72,
            depthWrite: false,
          });
          this.weatherParticles = new THREE.Points(geo, mat);
          this.envGroup.add(this.weatherParticles);
        }
      }
    }

    const tKey = terrainId || '';
    if (tKey !== this.terrainKey) {
      this.terrainKey = tKey;
      if (this.terrainRing) {
        this.envGroup.remove(this.terrainRing);
        this.terrainRing.material.dispose();
        this.terrainRing = null;
      }
      const colors = {
        electricterrain: 0xf2d14b,
        grassyterrain: 0x65c458,
        psychicterrain: 0xf95587,
        mistyterrain: 0xe69fc4,
      };
      if (colors[tKey]) {
        const mat = new THREE.MeshBasicMaterial({ color: colors[tKey], transparent: true, opacity: 0.52 });
        const ring = new THREE.Mesh(this._geoRing, mat);
        ring.rotation.x = Math.PI / 2;
        ring.position.set(0, 0.08, -0.1);
        ring.scale.setScalar(6.5);
        this.envGroup.add(ring);
        this.terrainRing = ring;
      }
    }
  }

  getUnitOffset(side, slot = 0) {
    const k = unitKey(side, slot);
    const out = createZeroOffset();
    const list = this.unitAnims[k] || [];
    if (list.length === 0 && this.faintedSides.has(k)) {
      return { x: 0, y: 0, z: 0, scale: 1, opacity: 0, flash: 0, sink: 1 };
    }
    for (const a of list) {
      const t = Math.min(1, a.age / a.duration);
      const s = a.sampler(t);
      if (s.x != null) out.x += s.x;
      if (s.y != null) out.y += s.y;
      if (s.z != null) out.z += s.z;
      if (s.scale != null) out.scale *= s.scale;
      if (s.opacity != null) out.opacity *= s.opacity;
      if (s.flash != null) out.flash = Math.max(out.flash, s.flash);
      if (s.sink != null) out.sink = Math.max(out.sink, s.sink);
    }
    return out;
  }

  getCameraShake() {
    if (this.shakePower < 0.002) return { x: 0, y: 0 };
    return {
      x: (Math.random() - 0.5) * this.shakePower,
      y: (Math.random() - 0.5) * this.shakePower,
    };
  }

  update(dt) {
    // Update active VFX meshes
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const ef = this.effects[i];
      ef.age += dt;
      const t = Math.min(1, ef.age / ef.duration);
      ef.updater(t, dt);
      if (ef.age >= ef.duration) {
        this.root.remove(ef.mesh);
        if (ef.disposeGeo) {
          ef.mesh.traverse?.((node) => {
            if (node.geometry && ![
              this._geoSphere, this._geoSmallSphere, this._geoRing, this._geoOcta,
              this._geoShard, this._geoCone, this._geoRock, this._geoLeaf, this._geoSlash,
              this._geoBox, this._geoWave,
            ].includes(node.geometry)) {
              node.geometry.dispose();
            }
            if (node.material) node.material.dispose?.();
          });
        } else if (ef.mesh.material) {
          ef.mesh.material.dispose?.();
        }
        this.effects.splice(i, 1);
      }
    }

    // Update per-unit animations
    for (const k of ['p1:0', 'p1:1', 'p2:0', 'p2:1']) {
      const list = this.unitAnims[k];
      if (!list) continue;
      for (let i = list.length - 1; i >= 0; i--) {
        list[i].age += dt;
        if (list[i].age >= list[i].duration) list.splice(i, 1);
      }
    }

    // Decay camera shake
    this.shakePower *= Math.pow(0.08, dt);

    // Animate weather particles
    if (this.weatherParticles) {
      const pos = this.weatherParticles.geometry.attributes.position;
      const isRain = this.weatherKey === 'raindance' || this.weatherKey === 'primordialsea';
      const isSand = this.weatherKey === 'sandstorm';
      for (let i = 0; i < pos.count; i++) {
        if (isRain) {
          let y = pos.getY(i) - dt * 11;
          let x = pos.getX(i) - dt * 1.4;
          if (y < 0) y = 10;
          if (x < -9) x = 9;
          pos.setY(i, y);
          pos.setX(i, x);
        } else if (isSand) {
          let x = pos.getX(i) + dt * 8;
          if (x > 9) x = -9;
          pos.setX(i, x);
        } else {
          let y = pos.getY(i) - dt * 1.5;
          if (y < 0) y = 10;
          pos.setY(i, y);
        }
      }
      pos.needsUpdate = true;
    }

    if (this.terrainRing) {
      this.terrainRing.rotation.z += dt * 0.28;
    }

    // Gentle shimmer on persistent screen barriers (Stealth Rock & Spikes remain completely static)
    this._hazardAnimTime += dt;
    for (const side of ['p1', 'p2']) {
      const g = this.hazardGroups[side];
      if (!g || !g.children.length) continue;
      for (const ch of g.children) {
        if (ch.userData.screen && ch.material) {
          ch.material.opacity = 0.17 + Math.sin(this._hazardAnimTime * 2.4 + ch.userData.screen.phase) * 0.06;
        }
      }
    }
  }

  dispose() {
    for (const ef of this.effects) this.root.remove(ef.mesh);
    this.effects = [];
    this.faintedSides.clear();
    this._clearGroup(this.hazardGroups.p1);
    this._clearGroup(this.hazardGroups.p2);
    this.scene.remove(this.root);
    [
      this._geoSphere, this._geoSmallSphere, this._geoRing, this._geoOcta,
      this._geoShard, this._geoCone, this._geoRock, this._geoLeaf, this._geoSlash,
      this._geoBox, this._geoWave,
    ].forEach((g) => g.dispose());
    if (this.weatherParticles) {
      this.weatherParticles.geometry.dispose();
      this.weatherParticles.material.dispose();
    }
    if (this.terrainRing) {
      this.terrainRing.material.dispose();
    }
    this.clearTeraRing('p1', 0);
    this.clearTeraRing('p1', 1);
    this.clearTeraRing('p2', 0);
    this.clearTeraRing('p2', 1);
  }
}
