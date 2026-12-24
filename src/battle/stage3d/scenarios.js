import * as THREE from 'three';

export const SELF_POS = new THREE.Vector3(-3.6, 0, 1.9);
export const FOE_POS = new THREE.Vector3(3.6, 0, -2.1);

export const SCENARIOS = [
  { id: 'random', name: 'Aleatorio', icon: '🎲', desc: 'Cambia de escenario en cada combate' },
  { id: 'champions', name: 'Estadio Campeones', icon: '🏟️', desc: 'Arena nocturna con focos y anillos luminosos' },
  { id: 'meadow', name: 'Pradera', icon: '🌿', desc: 'Campo soleado rodeado de árboles y colinas' },
  { id: 'volcano', name: 'Cráter Volcánico', icon: '🌋', desc: 'Basalto sobre lava incandescente y brasas' },
  { id: 'glacier', name: 'Cumbre Helada', icon: '❄️', desc: 'Pista cristalina entre picos nevados y hielo' },
  { id: 'astral', name: 'Templo Astral', icon: '✨', desc: 'Plataforma flotante entre anillos y estrellas' },
];

export const CONCRETE_SCENARIO_IDS = SCENARIOS.filter((s) => s.id !== 'random').map((s) => s.id);

export function getScenarioMeta(id) {
  return SCENARIOS.find((s) => s.id === id) || SCENARIOS[1];
}

export function pickRandomScenario(excludeId = null) {
  const pool = CONCRETE_SCENARIO_IDS.filter((id) => id !== excludeId);
  const src = pool.length ? pool : CONCRETE_SCENARIO_IDS;
  return src[Math.floor(Math.random() * src.length)];
}

function makeBattlePads(group, track, ringColor, padColor, rimColor) {
  const padGeo = new THREE.CylinderGeometry(1.55, 1.72, 0.14, 40);
  const padMat = new THREE.MeshStandardMaterial({
    color: padColor,
    roughness: 0.55,
    metalness: 0.25,
  });
  const rimGeo = new THREE.TorusGeometry(1.62, 0.055, 10, 48);
  const rimMat = new THREE.MeshBasicMaterial({ color: rimColor });
  track(padGeo, padMat, rimGeo, rimMat);

  for (const pos of [SELF_POS, FOE_POS]) {
    const pad = new THREE.Mesh(padGeo, padMat);
    pad.position.set(pos.x, 0.06, pos.z);
    group.add(pad);

    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(pos.x, 0.14, pos.z);
    group.add(rim);
  }

  // Center emblem line & rings on the arena floor
  const lineGeo = new THREE.PlaneGeometry(13.2, 0.08);
  const lineMat = new THREE.MeshBasicMaterial({ color: ringColor, transparent: true, opacity: 0.45 });
  const line = new THREE.Mesh(lineGeo, lineMat);
  line.rotation.x = -Math.PI / 2;
  line.position.set(0, 0.02, -0.1);
  group.add(line);

  const centerRingGeo = new THREE.RingGeometry(1.15, 1.28, 48);
  const centerRingMat = new THREE.MeshBasicMaterial({
    color: ringColor,
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide,
  });
  const centerRing = new THREE.Mesh(centerRingGeo, centerRingMat);
  centerRing.rotation.x = -Math.PI / 2;
  centerRing.position.set(0, 0.025, -0.1);
  group.add(centerRing);
  track(lineGeo, lineMat, centerRingGeo, centerRingMat);
}

function makeParticleField(count, area, color, size, track) {
  const geo = new THREE.BufferGeometry();
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * area.x;
    positions[i * 3 + 1] = Math.random() * area.y + (area.yMin || 0);
    positions[i * 3 + 2] = (Math.random() - 0.5) * area.z;
  }
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    color,
    size,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
  });
  track(geo, mat);
  return new THREE.Points(geo, mat);
}

export function buildScenario(scene, scenarioId = 'champions') {
  const group = new THREE.Group();
  const disposables = [];
  const updaters = [];

  const track = (...items) => {
    for (const item of items) {
      if (item && typeof item.dispose === 'function') disposables.push(item);
    }
  };

  let bgColor = 0x0b0f1d;
  let fogColor = 0x0b0f1d;
  let fogNear = 16;
  let fogFar = 42;

  if (scenarioId === 'meadow') {
    bgColor = 0x5d9ce0;
    fogColor = 0x9ec9f2;
    fogNear = 18;
    fogFar = 48;

    const hemi = new THREE.HemisphereLight(0xdff3ff, 0x3b6e2d, 1.35);
    const sun = new THREE.DirectionalLight(0xfff6dc, 1.6);
    sun.position.set(10, 18, 9);
    group.add(hemi, sun);

    const floorGeo = new THREE.CircleGeometry(36, 56);
    const floorMat = new THREE.MeshStandardMaterial({ color: 0x4b9440, roughness: 0.92 });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    group.add(floor);

    const arenaGeo = new THREE.CylinderGeometry(7.2, 7.6, 0.06, 48);
    const arenaMat = new THREE.MeshStandardMaterial({ color: 0x5dab4e, roughness: 0.88 });
    const arena = new THREE.Mesh(arenaGeo, arenaMat);
    arena.position.y = -0.02;
    group.add(arena);
    track(floorGeo, floorMat, arenaGeo, arenaMat);

    makeBattlePads(group, track, 0xffffff, 0xc7ab7c, 0xfff3cd);

    // Rolling hills
    const hillGeo = new THREE.SphereGeometry(6.5, 24, 16);
    const hillMat = new THREE.MeshStandardMaterial({ color: 0x3e7e38, roughness: 0.95 });
    const hillPositions = [
      [-14, -3.5, -14, 1.4],
      [13, -3.2, -16, 1.6],
      [0, -4.0, -21, 1.9],
      [-18, -3.8, -5, 1.2],
      [18, -3.8, -6, 1.2],
    ];
    for (const [x, y, z, s] of hillPositions) {
      const h = new THREE.Mesh(hillGeo, hillMat);
      h.position.set(x, y, z);
      h.scale.set(s * 1.4, s * 0.65, s);
      group.add(h);
    }

    // Stylized trees
    const trunkGeo = new THREE.CylinderGeometry(0.18, 0.28, 1.5, 8);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4a2b, roughness: 0.95 });
    const crownGeo = new THREE.ConeGeometry(1.15, 2.5, 10);
    const crownMat = new THREE.MeshStandardMaterial({ color: 0x2c6e2f, roughness: 0.85 });
    track(hillGeo, hillMat, trunkGeo, trunkMat, crownGeo, crownMat);

    const treeCoords = [
      [-9.5, -6.5], [-12, -2], [-7.5, -10], [8.5, -8.5], [11.5, -3.5], [6.5, -12], [0, -13],
    ];
    for (const [x, z] of treeCoords) {
      const tree = new THREE.Group();
      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.y = 0.75;
      const c1 = new THREE.Mesh(crownGeo, crownMat);
      c1.position.y = 2.3;
      const c2 = new THREE.Mesh(crownGeo, crownMat);
      c2.position.y = 3.4;
      c2.scale.setScalar(0.76);
      tree.add(trunk, c1, c2);
      tree.position.set(x, 0, z);
      tree.scale.setScalar(0.85 + Math.random() * 0.45);
      group.add(tree);
    }

    // Drifting clouds
    const cloudGeo = new THREE.SphereGeometry(1.4, 12, 10);
    const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.82 });
    track(cloudGeo, cloudMat);
    const clouds = [];
    for (let i = 0; i < 6; i++) {
      const c = new THREE.Group();
      for (let j = 0; j < 3; j++) {
        const puff = new THREE.Mesh(cloudGeo, cloudMat);
        puff.position.set((j - 1) * 1.15, j === 1 ? 0.35 : 0, 0);
        puff.scale.set(1.2, 0.58, 0.8);
        c.add(puff);
      }
      c.position.set(-16 + i * 7, 8 + (i % 2) * 1.6, -18 - (i % 3) * 3);
      group.add(c);
      clouds.push(c);
    }

    updaters.push((dt) => {
      for (const c of clouds) {
        c.position.x += dt * 0.35;
        if (c.position.x > 22) c.position.x = -22;
      }
    });
  } else if (scenarioId === 'volcano') {
    bgColor = 0x1d0b08;
    fogColor = 0x2b110c;
    fogNear = 13;
    fogFar = 34;

    const hemi = new THREE.HemisphereLight(0xffb17a, 0x551206, 1.0);
    const key = new THREE.DirectionalLight(0xffc99e, 1.2);
    key.position.set(5, 14, 7);
    const lavaGlow = new THREE.PointLight(0xff521b, 28, 22);
    lavaGlow.position.set(0, -1, -2);
    group.add(hemi, key, lavaGlow);

    // Lava sea underneath
    const lavaGeo = new THREE.PlaneGeometry(54, 54);
    const lavaMat = new THREE.MeshBasicMaterial({ color: 0xe64512 });
    const lava = new THREE.Mesh(lavaGeo, lavaMat);
    lava.rotation.x = -Math.PI / 2;
    lava.position.y = -0.9;
    group.add(lava);

    // Basalt battle island
    const islandGeo = new THREE.CylinderGeometry(7.8, 8.6, 1.2, 64);
    const islandMat = new THREE.MeshStandardMaterial({ color: 0x2b2626, roughness: 0.9, metalness: 0.15 });
    const island = new THREE.Mesh(islandGeo, islandMat);
    island.position.y = -0.6;
    group.add(island);

    // Glowing crack ring around island
    const rimGeo = new THREE.TorusGeometry(7.8, 0.12, 10, 64);
    const rimMat = new THREE.MeshBasicMaterial({ color: 0xff7b29 });
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.02;
    group.add(rim);

    makeBattlePads(group, track, 0xff7b29, 0x3b3130, 0xff9b4a);

    // Jagged basalt pillars
    const rockGeo = new THREE.ConeGeometry(1.7, 7.5, 6);
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x261d1c, roughness: 0.95 });
    const rockSpots = [
      [-10.5, -6, 1.1], [-8, -11, 1.5], [0, -13, 1.9], [9, -10.5, 1.4], [11.5, -5.5, 1.2], [-12.5, 1, 0.9], [12.5, 1, 0.9],
    ];
    for (const [x, z, s] of rockSpots) {
      const r = new THREE.Mesh(rockGeo, rockMat);
      r.position.set(x, 1.2 * s, z);
      r.scale.set(s, s * (0.9 + Math.random() * 0.4), s);
      r.rotation.y = Math.random() * Math.PI;
      group.add(r);
    }

    const embers = makeParticleField(120, { x: 20, y: 9, z: 16, yMin: -0.5 }, 0xffa63d, 0.14, track);
    group.add(embers);
    track(lavaGeo, lavaMat, islandGeo, islandMat, rimGeo, rimMat, rockGeo, rockMat);

    updaters.push((dt, elapsed) => {
      lavaGlow.intensity = 24 + Math.sin(elapsed * 2.8) * 5;
      const pos = embers.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        let y = pos.getY(i) + dt * (1.2 + (i % 5) * 0.25);
        if (y > 9) y = -0.4;
        pos.setY(i, y);
        pos.setX(i, pos.getX(i) + Math.sin(elapsed * 1.5 + i) * dt * 0.25);
      }
      pos.needsUpdate = true;
    });
  } else if (scenarioId === 'glacier') {
    bgColor = 0x132234;
    fogColor = 0x1e3852;
    fogNear = 15;
    fogFar = 40;

    const hemi = new THREE.HemisphereLight(0xd9f2ff, 0x264863, 1.3);
    const key = new THREE.DirectionalLight(0xf0faff, 1.5);
    key.position.set(-6, 15, 8);
    const rimLight = new THREE.PointLight(0x6bdcff, 16, 24);
    rimLight.position.set(0, 4, -8);
    group.add(hemi, key, rimLight);

    const floorGeo = new THREE.CircleGeometry(34, 48);
    const floorMat = new THREE.MeshStandardMaterial({ color: 0xb7d9ed, roughness: 0.35, metalness: 0.15 });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    group.add(floor);

    const rinkGeo = new THREE.CylinderGeometry(7.2, 7.6, 0.08, 48);
    const rinkMat = new THREE.MeshStandardMaterial({ color: 0x7cbde0, roughness: 0.18, metalness: 0.35 });
    const rink = new THREE.Mesh(rinkGeo, rinkMat);
    rink.position.y = -0.02;
    group.add(rink);

    makeBattlePads(group, track, 0xe6faff, 0xd8effb, 0x7ce6ff);

    // Snow peaks
    const peakGeo = new THREE.ConeGeometry(4.2, 11, 5);
    const peakMat = new THREE.MeshStandardMaterial({ color: 0x89b1cc, roughness: 0.78 });
    const crystalGeo = new THREE.OctahedronGeometry(0.95, 0);
    const crystalMat = new THREE.MeshStandardMaterial({
      color: 0x7be0ff,
      emissive: 0x1b5c7a,
      roughness: 0.15,
      metalness: 0.25,
      transparent: true,
      opacity: 0.85,
    });
    const peaks = [
      [-12, -13, 1.3], [-4, -17, 1.6], [6, -15, 1.4], [14, -11, 1.15],
    ];
    for (const [x, z, s] of peaks) {
      const p = new THREE.Mesh(peakGeo, peakMat);
      p.position.set(x, 3.8 * s, z);
      p.scale.set(s, s, s);
      p.rotation.y = Math.random() * Math.PI;
      group.add(p);
    }
    const crystalSpots = [[-8.5, -5.5], [8.5, -5.5], [-6.8, -9.2], [6.8, -9.2], [0, -10.5]];
    for (const [x, z] of crystalSpots) {
      const cr = new THREE.Mesh(crystalGeo, crystalMat);
      cr.position.set(x, 1.1, z);
      cr.scale.set(0.75, 1.65, 0.75);
      cr.rotation.set(0.1, Math.random() * Math.PI, (Math.random() - 0.5) * 0.25);
      group.add(cr);
    }

    const flakes = makeParticleField(130, { x: 22, y: 10, z: 18, yMin: 0 }, 0xeaf9ff, 0.12, track);
    group.add(flakes);
    track(floorGeo, floorMat, rinkGeo, rinkMat, peakGeo, peakMat, crystalGeo, crystalMat);

    updaters.push((dt, elapsed) => {
      const pos = flakes.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        let y = pos.getY(i) - dt * (0.9 + (i % 4) * 0.2);
        if (y < 0) y = 10;
        pos.setY(i, y);
        pos.setX(i, pos.getX(i) + Math.sin(elapsed + i) * dt * 0.18);
      }
      pos.needsUpdate = true;
    });
  } else if (scenarioId === 'astral') {
    bgColor = 0x060414;
    fogColor = 0x0d0826;
    fogNear = 18;
    fogFar = 50;

    const hemi = new THREE.HemisphereLight(0xbba8ff, 0x1b1240, 1.1);
    const key = new THREE.DirectionalLight(0xffe7b8, 1.3);
    key.position.set(6, 14, 10);
    const violet = new THREE.PointLight(0x8e5cff, 24, 26);
    violet.position.set(0, 3, -4);
    group.add(hemi, key, violet);

    const platGeo = new THREE.CylinderGeometry(7.8, 7.0, 0.5, 64);
    const platMat = new THREE.MeshStandardMaterial({ color: 0x1f1938, roughness: 0.4, metalness: 0.55 });
    const plat = new THREE.Mesh(platGeo, platMat);
    plat.position.y = -0.26;
    group.add(plat);

    const rimGeo = new THREE.TorusGeometry(7.8, 0.09, 12, 64);
    const rimMat = new THREE.MeshBasicMaterial({ color: 0xf4c96b });
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.01;
    group.add(rim);

    makeBattlePads(group, track, 0xf4c96b, 0x2c244e, 0xa882ff);

    // Centered horizontal orbital rings outside the platform (never clip the floor)
    const haloGeo1 = new THREE.TorusGeometry(9.0, 0.075, 10, 80);
    const haloGeo2 = new THREE.TorusGeometry(10.6, 0.055, 8, 80);
    const haloMat1 = new THREE.MeshBasicMaterial({ color: 0xf4c96b, transparent: true, opacity: 0.65 });
    const haloMat2 = new THREE.MeshBasicMaterial({ color: 0x7be0ff, transparent: true, opacity: 0.55 });
    const halo1 = new THREE.Mesh(haloGeo1, haloMat1);
    const halo2 = new THREE.Mesh(haloGeo2, haloMat2);
    halo1.rotation.x = Math.PI / 2;
    halo1.position.set(0, -0.15, 0);
    halo2.rotation.x = Math.PI / 2;
    halo2.position.set(0, -0.55, 0);
    group.add(halo1, halo2);

    // Centered distant celestial halo strictly behind and above the arena
    const skyHaloGeo = new THREE.TorusGeometry(5.2, 0.06, 8, 64);
    const skyHaloMat = new THREE.MeshBasicMaterial({ color: 0xf4c96b, transparent: true, opacity: 0.42 });
    const skyHalo = new THREE.Mesh(skyHaloGeo, skyHaloMat);
    skyHalo.position.set(0, 7.6, -19);
    group.add(skyHalo);

    // Floating obelisks symmetrically framing the arena (clear of both Pokémon sightlines)
    const obGeo = new THREE.OctahedronGeometry(0.65, 0);
    const obMat = new THREE.MeshStandardMaterial({
      color: 0xb18cff,
      emissive: 0x3b1f7a,
      roughness: 0.25,
      metalness: 0.6,
    });
    const obSpots = [
      [-12.5, 2.8, -6.5],
      [12.5, 2.8, -6.5],
      [-10.2, 4.2, -13.5],
      [10.2, 4.2, -13.5],
      [0, 5.2, -17.5],
    ];
    const obs = obSpots.map(([x, y, z], i) => {
      const o = new THREE.Mesh(obGeo, obMat);
      o.position.set(x, y, z);
      o.scale.set(0.7, 2.2, 0.7);
      group.add(o);
      return { mesh: o, baseY: y, phase: i * 1.1 };
    });

    const stars = makeParticleField(220, { x: 46, y: 24, z: 36, yMin: -4 }, 0xffffff, 0.14, track);
    stars.position.z = -12;
    group.add(stars);
    track(platGeo, platMat, rimGeo, rimMat, haloGeo1, haloGeo2, haloMat1, haloMat2, skyHaloGeo, skyHaloMat, obGeo, obMat);

    updaters.push((dt, elapsed) => {
      halo1.rotation.z += dt * 0.22;
      halo2.rotation.z -= dt * 0.15;
      skyHalo.rotation.z += dt * 0.1;
      for (const item of obs) {
        item.mesh.position.y = item.baseY + Math.sin(elapsed * 1.4 + item.phase) * 0.35;
        item.mesh.rotation.y += dt * 0.45;
      }
      stars.rotation.y += dt * 0.012;
    });
  } else {
    // Default: Estadio Campeones
    bgColor = 0x0a0e1b;
    fogColor = 0x0c1224;
    fogNear = 16;
    fogFar = 40;

    const hemi = new THREE.HemisphereLight(0xbcd8ff, 0x161926, 1.15);
    const key = new THREE.DirectionalLight(0xffffff, 1.4);
    key.position.set(4, 14, 9);
    const leftSpot = new THREE.PointLight(0x4cb8ff, 22, 24);
    leftSpot.position.set(-7, 6, -3);
    const rightSpot = new THREE.PointLight(0xffb86b, 20, 24);
    rightSpot.position.set(7, 6, -3);
    group.add(hemi, key, leftSpot, rightSpot);

    const floorGeo = new THREE.CircleGeometry(32, 48);
    const floorMat = new THREE.MeshStandardMaterial({ color: 0x111522, roughness: 0.72, metalness: 0.2 });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    group.add(floor);

    const fieldGeo = new THREE.CylinderGeometry(7.2, 7.5, 0.08, 48);
    const fieldMat = new THREE.MeshStandardMaterial({ color: 0x1b2438, roughness: 0.45, metalness: 0.35 });
    const field = new THREE.Mesh(fieldGeo, fieldMat);
    field.position.y = -0.02;
    group.add(field);

    const outerRingGeo = new THREE.TorusGeometry(7.35, 0.08, 10, 64);
    const outerRingMat = new THREE.MeshBasicMaterial({ color: 0x5cc9ff });
    const outerRing = new THREE.Mesh(outerRingGeo, outerRingMat);
    outerRing.rotation.x = Math.PI / 2;
    outerRing.position.y = 0.03;
    group.add(outerRing);

    makeBattlePads(group, track, 0x72d4ff, 0x24314a, 0xe8f3ff);

    // Stadium tiered bleachers arc behind the field
    const tierMat = new THREE.MeshStandardMaterial({ color: 0x161c2e, roughness: 0.85, metalness: 0.2 });
    const stripMat = new THREE.MeshBasicMaterial({ color: 0x4cc2ff, transparent: true, opacity: 0.55 });
    for (let t = 0; t < 4; t++) {
      const r = 10.5 + t * 1.45;
      const tierGeo = new THREE.CylinderGeometry(r, r, 0.9, 40, 1, true, Math.PI * 0.65, Math.PI * 0.7);
      const tier = new THREE.Mesh(tierGeo, tierMat);
      tier.position.set(0, 0.5 + t * 0.95, 0);
      tier.material.side = THREE.DoubleSide;
      group.add(tier);

      const stripGeo = new THREE.TorusGeometry(r - 0.05, 0.035, 6, 40, Math.PI * 0.68);
      const strip = new THREE.Mesh(stripGeo, stripMat);
      strip.rotation.x = Math.PI / 2;
      strip.rotation.z = -Math.PI * 0.84;
      strip.position.set(0, 0.92 + t * 0.95, 0);
      group.add(strip);
      track(tierGeo, stripGeo);
    }

    // Floodlight pylons + sweeping volumetric beams
    const pylonGeo = new THREE.CylinderGeometry(0.14, 0.24, 9, 8);
    const pylonMat = new THREE.MeshStandardMaterial({ color: 0x2a334d, metalness: 0.6, roughness: 0.4 });
    const beamGeo = new THREE.ConeGeometry(2.4, 12, 16, 1, true);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0x7dd8ff,
      transparent: true,
      opacity: 0.06,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const beams = [];
    for (const sx of [-1, 1]) {
      const pylon = new THREE.Mesh(pylonGeo, pylonMat);
      pylon.position.set(sx * 9.8, 4.5, -5.8);
      group.add(pylon);

      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.set(sx * 7.8, 5.2, -4.4);
      beam.rotation.z = sx * 0.55;
      beam.rotation.x = 0.28;
      group.add(beam);
      beams.push({ mesh: beam, sx });
    }

    const dust = makeParticleField(90, { x: 20, y: 8, z: 16, yMin: 0.5 }, 0xa8e2ff, 0.09, track);
    group.add(dust);
    track(floorGeo, floorMat, fieldGeo, fieldMat, outerRingGeo, outerRingMat, tierMat, stripMat, pylonGeo, pylonMat, beamGeo, beamMat);

    updaters.push((dt, elapsed) => {
      for (const b of beams) {
        b.mesh.rotation.z = b.sx * (0.52 + Math.sin(elapsed * 0.6 + b.sx) * 0.08);
      }
    });
  }

  scene.background = new THREE.Color(bgColor);
  scene.fog = new THREE.Fog(fogColor, fogNear, fogFar);
  scene.add(group);

  return {
    group,
    update(dt, elapsed) {
      for (const fn of updaters) fn(dt, elapsed);
    },
    dispose() {
      scene.remove(group);
      for (const d of disposables) {
        try {
          d.dispose();
        } catch {
          // Ignore dispose errors
        }
      }
    },
  };
}
