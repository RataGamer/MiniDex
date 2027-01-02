const TAU = Math.PI * 2;
const rand = (min, max) => min + Math.random() * (max - min);

const KINDS = {
  raindance: 'rain',
  primordialsea: 'storm',
  sunnyday: 'sun',
  desolateland: 'heat',
  sandstorm: 'sand',
  snow: 'snow',
  snowscape: 'snow',
  hail: 'hail',
  deltastream: 'wind',
};

const DENSITY = {
  rain: 190, storm: 320, sun: 38, heat: 80, sand: 210, snow: 170, hail: 120, wind: 34,
};

function makeSprite(size, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  paint(canvas.getContext('2d'), size);
  return canvas;
}

function softDot(rgb, core = 0.25) {
  return makeSprite(64, (ctx, size) => {
    const c = size / 2;
    const grad = ctx.createRadialGradient(c, c, 0, c, c, c);
    grad.addColorStop(0, `rgba(${rgb},1)`);
    grad.addColorStop(core, `rgba(${rgb},.85)`);
    grad.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  });
}

function puff(rgb) {
  return makeSprite(256, (ctx, size) => {
    for (let i = 0; i < 16; i++) {
      const r = rand(size * 0.14, size * 0.27);
      const x = rand(r, size - r);
      const y = size / 2 + rand(-size * 0.16, size * 0.16);
      const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
      grad.addColorStop(0, `rgba(${rgb},.3)`);
      grad.addColorStop(1, `rgba(${rgb},0)`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
    }
  });
}

function crystal() {
  return makeSprite(72, (ctx, size) => {
    ctx.translate(size / 2, size / 2);
    ctx.strokeStyle = 'rgba(255,255,255,.95)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.shadowColor = 'rgba(150,220,255,.9)';
    ctx.shadowBlur = 6;
    for (let i = 0; i < 6; i++) {
      ctx.rotate(TAU / 6);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -29);
      ctx.moveTo(-8, -25);
      ctx.lineTo(0, -17);
      ctx.lineTo(8, -25);
      ctx.moveTo(-6, -14);
      ctx.lineTo(0, -8);
      ctx.lineTo(6, -14);
      ctx.stroke();
    }
  });
}

function streak(rgb) {
  return makeSprite(128, (ctx, size) => {
    const grad = ctx.createLinearGradient(0, 0, size, 0);
    grad.addColorStop(0, `rgba(${rgb},0)`);
    grad.addColorStop(0.75, `rgba(${rgb},.65)`);
    grad.addColorStop(1, `rgba(${rgb},1)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, size / 2);
    ctx.quadraticCurveTo(size * 0.7, size * 0.1, size - 10, size * 0.2);
    ctx.arc(size - 12, size / 2, size * 0.3, -Math.PI / 2, Math.PI / 2);
    ctx.quadraticCurveTo(size * 0.7, size * 0.9, 0, size / 2);
    ctx.fill();
  });
}

export class WeatherFx {
  constructor(back, front, { still = () => false } = {}) {
    this.layers = [back, front].map((canvas) => ({ canvas, ctx: canvas.getContext('2d') }));
    this.still = still;
    this.sprites = new Map();
    this.kind = '';
    this.nextKind = '';
    this.level = 0;
    this.time = 0;
    this.flash = 0;
    this.nextFlash = 4;
    this.width = 0;
    this.height = 0;
    this.items = [];
    this.puffs = [];
    this.ripples = [];
    this.raf = 0;
    this.last = 0;
    this.tick = this.tick.bind(this);
    this.onVisibility = () => this.wake();
    document.addEventListener('visibilitychange', this.onVisibility);
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(back.parentElement);
    this.resize();
  }

  set(weatherId) {
    const kind = KINDS[weatherId] || '';
    if (kind === this.nextKind) return;
    this.nextKind = kind;
    if (!this.kind) this.start(kind);
    this.wake();
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.observer.disconnect();
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.items = [];
    this.puffs = [];
    this.ripples = [];
  }

  refresh() {
    if (this.kind) this.populate();
    this.wake();
  }

  sprite(key, build) {
    if (!this.sprites.has(key)) this.sprites.set(key, build());
    return this.sprites.get(key);
  }

  resize() {
    const box = this.layers[0].canvas.parentElement?.getBoundingClientRect();
    if (!box?.width || !box.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const grew = Math.abs(box.width - this.width) > 2 || Math.abs(box.height - this.height) > 2;
    if (!grew) return;
    this.width = box.width;
    this.height = box.height;
    this.unit = Math.max(0.6, Math.min(1.7, Math.min(box.width / 900, box.height / 480)));
    for (const { canvas, ctx } of this.layers) {
      canvas.width = Math.round(box.width * dpr);
      canvas.height = Math.round(box.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    if (this.kind) this.populate();
    this.wake();
  }

  wake() {
    if (this.raf || document.hidden || !(this.kind || this.nextKind)) return;
    this.last = 0;
    this.raf = requestAnimationFrame(this.tick);
  }

  start(kind) {
    this.kind = kind;
    this.level = 0;
    this.flash = 0;
    this.nextFlash = rand(3, 6);
    this.populate();
  }

  populate() {
    const area = Math.max(0.35, Math.min(1.5, (this.width * this.height) / 921600));
    const count = Math.round((DENSITY[this.kind] || 0) * area);
    this.items = Array.from({ length: count }, () => this.spawn({}, true));
    this.ripples = [];
    const clouds = { rain: 7, storm: 10, sand: 13, snow: 6, hail: 7, wind: 5, heat: 5 }[this.kind] || 0;
    this.puffs = Array.from({ length: clouds }, (_, i) => ({
      x: ((i + Math.random()) / clouds) * this.width * 1.4 - this.width * 0.2,
      y: this.kind === 'sand' ? rand(0.15, 1) * this.height : rand(-0.08, 0.1) * this.height,
      size: rand(0.32, 0.62) * this.width,
      speed: this.kind === 'sand' ? rand(150, 330) : this.kind === 'wind' ? rand(60, 110) : rand(8, 24),
      alpha: rand(0.5, 1),
    }));
  }

  spawn(p, anywhere = false) {
    const { width: w, height: h, unit: u } = this;
    p.z = Math.random();
    p.phase = rand(0, TAU);
    p.x = rand(-0.15, 1.15) * w;
    p.y = anywhere ? rand(-0.1, 1) * h : rand(-0.16, -0.03) * h;
    p.floor = h * (0.42 + p.z * 0.58);
    switch (this.kind) {
      case 'rain':
      case 'storm': {
        const heavy = this.kind === 'storm' ? 1.25 : 1;
        p.speed = (620 + p.z * 720) * u * heavy;
        p.length = (24 + p.z * 62) * u * heavy;
        p.thick = (1 + p.z * 2.1) * u;
        p.alpha = 0.22 + p.z * 0.46;
        break;
      }
      case 'snow':
        p.speed = (28 + p.z * 74) * u;
        p.size = (3.5 + p.z * p.z * 15) * u;
        p.sway = rand(12, 38) * u;
        p.spin = rand(-0.8, 0.8);
        p.alpha = 0.5 + p.z * 0.45;
        p.star = p.z > 0.72 && Math.random() < 0.7;
        break;
      case 'hail':
        p.speed = (400 + p.z * 420) * u;
        p.size = (3 + p.z * 7) * u;
        p.vx = rand(-90, -40) * u;
        p.vy = p.speed;
        p.bounced = false;
        p.alpha = 0.65 + p.z * 0.35;
        break;
      case 'sand':
        p.speed = (430 + p.z * 760) * u;
        p.length = (12 + p.z * 60) * u;
        p.thick = (1.2 + p.z * 2.4) * u;
        p.alpha = 0.25 + p.z * 0.5;
        p.y = rand(0, 1) * h;
        p.x = anywhere ? p.x : rand(-0.25, -0.05) * w;
        break;
      case 'wind':
        p.speed = (330 + p.z * 420) * u;
        p.length = (150 + p.z * 260) * u;
        p.thick = (1.2 + p.z * 2.4) * u;
        p.alpha = 0.2 + p.z * 0.38;
        p.wave = rand(8, 30) * u;
        p.y = rand(0.04, 0.96) * h;
        p.x = anywhere ? p.x : -p.length * 1.3;
        break;
      default:
        p.speed = (this.kind === 'heat' ? rand(38, 105) : rand(8, 24)) * u;
        p.size = (this.kind === 'heat' ? rand(3, 9) : rand(6, 30)) * u;
        p.sway = rand(8, 28) * u;
        p.alpha = this.kind === 'heat' ? rand(0.5, 1) : rand(0.16, 0.46);
        p.y = anywhere ? rand(0, 1) * h : h * rand(1.02, 1.12);
        p.life = rand(0.55, 1.2);
    }
    return p;
  }

  tick(now) {
    this.raf = 0;
    const still = this.still();
    const dt = this.last ? Math.min(0.05, (now - this.last) / 1000) : 1 / 60;
    this.last = now;
    this.time += dt;

    const changing = this.kind !== this.nextKind;
    this.level = still
      ? (changing ? 0 : 1)
      : Math.max(0, Math.min(1, this.level + (changing ? -dt / 0.5 : dt / 1.1)));
    if (changing && this.level === 0) this.start(this.nextKind);

    for (const { ctx } of this.layers) ctx.clearRect(0, 0, this.width, this.height);
    if (!this.kind) return;
    if (this.width) this.draw(still ? 0 : dt);
    if (still && this.kind === this.nextKind) {
      if (this.level < 1) this.raf = requestAnimationFrame(this.tick);
      return;
    }
    if (!document.hidden) this.raf = requestAnimationFrame(this.tick);
  }

  draw(dt) {
    const [back, front] = this.layers.map((layer) => layer.ctx);
    for (const ctx of [back, front]) {
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = this.level;
    }
    if (this.kind === 'sun' || this.kind === 'heat') this.drawSun(back, front, dt);
    this.drawPuffs(back, front, dt);
    if (this.kind === 'rain' || this.kind === 'storm') this.drawRain(back, front, dt);
    else if (this.kind === 'snow') this.drawSnow(back, front, dt);
    else if (this.kind === 'hail') this.drawHail(back, front, dt);
    else if (this.kind === 'sand') this.drawSand(back, front, dt);
    else if (this.kind === 'wind') this.drawWind(back, front, dt);
    this.drawRipples(back, dt);
  }

  drawPuffs(back, front, dt) {
    if (!this.puffs.length) return;
    const look = {
      rain: ['52,70,118', 0.85], storm: ['26,34,70', 1], snow: ['190,214,240', 0.34], hail: ['110,138,176', 0.6],
      sand: ['222,176,104', 0.5], wind: ['172,160,235', 0.3], heat: ['255,120,50', 0.26],
    }[this.kind];
    const sprite = this.sprite(`puff-${this.kind}`, () => puff(look[0]));
    this.puffs.forEach((p, i) => {
      p.x += p.speed * dt;
      if (p.x - p.size / 2 > this.width) p.x = -p.size / 2;
      const ctx = this.kind === 'sand' && i % 4 === 0 ? front : back;
      const height = p.size * (this.kind === 'sand' ? 0.5 : 0.62);
      const y = this.kind === 'heat' ? this.height * 0.94 : p.y;
      ctx.globalAlpha = this.level * p.alpha * look[1] * (ctx === front ? 0.5 : 1);
      ctx.drawImage(sprite, p.x - p.size / 2, y - height / 2, p.size, height);
    });
  }

  drawStreak(ctx, sprite, x, y, angle, length, thick) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.drawImage(sprite, -length, -thick / 2, length, thick);
    ctx.restore();
  }

  drawRain(back, front, dt) {
    const sprite = this.sprite('drop', () => streak('196,226,255'));
    const slant = this.kind === 'storm' ? 0.34 : 0.17;
    const gust = Math.sin(this.time * 0.6) * 0.04;
    const angle = Math.PI / 2 + slant + gust;
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    for (const p of this.items) {
      p.x += dx * p.speed * dt;
      p.y += dy * p.speed * dt;
      if (p.y > p.floor) {
        if (this.ripples.length < 90) this.ripples.push({ x: p.x, y: p.floor, z: p.z, age: 0, life: rand(0.35, 0.6), drops: p.z > 0.45 });
        this.spawn(p);
        p.x += this.width * slant * 0.5;
      }
      const ctx = p.z > 0.78 ? front : back;
      ctx.globalAlpha = this.level * p.alpha;
      this.drawStreak(ctx, sprite, p.x, p.y, angle, p.length, p.thick);
    }
    if (this.kind !== 'storm') return;
    this.nextFlash -= dt;
    if (this.nextFlash <= 0) {
      this.flash = 1;
      this.nextFlash = rand(6, 11);
      this.bolt = this.makeBolt();
    }
    if (this.flash > 0) {
      this.flash = Math.max(0, this.flash - dt / 0.9);
      back.globalAlpha = this.level * this.flash * 0.24;
      back.fillStyle = '#b9ccff';
      back.fillRect(0, 0, this.width, this.height);
      this.drawBolt(back);
    }
  }

  makeBolt() {
    const points = [];
    let x = rand(0.15, 0.85) * this.width;
    const end = this.height * 0.4;
    for (let y = -10; y < end; y += end / 11) {
      points.push([x, y]);
      x += rand(-26, 26) * this.unit;
    }
    return points;
  }

  drawBolt(ctx) {
    if (!this.bolt) return;
    ctx.save();
    ctx.globalAlpha = this.level * this.flash * this.flash;
    ctx.strokeStyle = '#f2f5ff';
    ctx.lineWidth = 3 * this.unit;
    ctx.lineJoin = 'round';
    ctx.shadowColor = '#8fb0ff';
    ctx.shadowBlur = 22;
    ctx.beginPath();
    this.bolt.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
    ctx.restore();
  }

  drawRipples(ctx, dt) {
    this.ripples = this.ripples.filter((r) => {
      r.age += dt;
      return r.age < r.life;
    });
    ctx.lineWidth = 1.3 * this.unit;
    const ice = this.kind === 'hail';
    ctx.strokeStyle = ice ? '#e8faff' : '#bfe0ff';
    ctx.fillStyle = ctx.strokeStyle;
    for (const r of this.ripples) {
      const t = r.age / r.life;
      const radius = (4 + r.z * 17) * t * this.unit;
      ctx.globalAlpha = this.level * (1 - t) * 0.62;
      if (!ice) {
        ctx.beginPath();
        ctx.ellipse(r.x, r.y, radius, radius * 0.34, 0, 0, TAU);
        ctx.stroke();
      }
      if (!r.drops) continue;
      const lift = Math.sin(t * Math.PI) * (5 + r.z * 10) * this.unit;
      for (const side of [-1, -0.25, 0.7]) {
        ctx.beginPath();
        ctx.arc(r.x + side * radius * 0.9, r.y - lift * (1.1 - Math.abs(side) * 0.4), 1.2 * this.unit, 0, TAU);
        ctx.fill();
      }
    }
  }

  drawSnow(back, front, dt) {
    const dot = this.sprite('flake', () => softDot('255,255,255', 0.3));
    const star = this.sprite('crystal', crystal);
    const wind = Math.sin(this.time * 0.35) * 16 - 14;
    for (const p of this.items) {
      p.y += p.speed * dt;
      p.x += (wind * (0.4 + p.z) * this.unit + Math.cos(this.time * 0.9 + p.phase) * p.sway * 0.7) * dt;
      if (p.y > this.height * (0.55 + p.z * 0.6)) this.spawn(p);
      if (p.x < -this.width * 0.18) p.x += this.width * 1.34;
      const fade = Math.min(1, (this.height * (0.55 + p.z * 0.6) - p.y) / (this.height * 0.12));
      const ctx = p.z > 0.72 ? front : back;
      ctx.globalAlpha = this.level * p.alpha * Math.max(0, fade);
      if (p.star) {
        const size = p.size * 1.35;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.phase + this.time * p.spin);
        ctx.drawImage(star, -size / 2, -size / 2, size, size);
        ctx.restore();
      } else {
        ctx.drawImage(dot, p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      }
    }
  }

  drawHail(back, front, dt) {
    const stone = this.sprite('hail', () => makeSprite(48, (ctx) => {
      const grad = ctx.createRadialGradient(18, 16, 2, 24, 24, 20);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.55, '#c9ecff');
      grad.addColorStop(1, '#6fb4de');
      ctx.fillStyle = grad;
      ctx.beginPath();
      [[24, 4], [39, 10], [44, 25], [36, 40], [20, 44], [7, 34], [5, 18]].forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.fill();
    }));
    const trail = this.sprite('hail-trail', () => streak('200,236,255'));
    for (const p of this.items) {
      if (p.bounced) p.vy += 1500 * this.unit * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.y > p.floor && p.vy > 0) {
        if (p.bounced) {
          this.spawn(p);
        } else {
          p.bounced = true;
          p.y = p.floor;
          p.vy = -rand(130, 260) * this.unit;
          p.vx = rand(-90, 90) * this.unit;
          if (this.ripples.length < 50) this.ripples.push({ x: p.x, y: p.floor, z: p.z, age: 0, life: 0.35, drops: true });
        }
      }
      const ctx = p.z > 0.78 ? front : back;
      ctx.globalAlpha = this.level * p.alpha;
      if (!p.bounced) {
        ctx.globalAlpha *= 0.4;
        this.drawStreak(ctx, trail, p.x, p.y, Math.atan2(p.vy, p.vx), p.size * 6, p.size * 0.8);
        ctx.globalAlpha = this.level * p.alpha;
      }
      ctx.drawImage(stone, p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
  }

  drawSand(back, front, dt) {
    const grain = this.sprite('grain', () => streak('255,220,156'));
    for (const p of this.items) {
      const slope = Math.sin(this.time * 1.7 + p.phase) * 0.14 + 0.05;
      p.x += p.speed * dt;
      p.y += p.speed * slope * dt;
      if (p.x - p.length > this.width || p.y > this.height * 1.05) this.spawn(p);
      const ctx = p.z > 0.8 ? front : back;
      ctx.globalAlpha = this.level * p.alpha;
      this.drawStreak(ctx, grain, p.x, p.y, Math.atan(slope), p.length, p.thick);
    }
  }

  drawWind(back, front, dt) {
    for (const p of this.items) {
      p.x += p.speed * dt;
      if (p.x - p.length > this.width) this.spawn(p);
      const ctx = p.z > 0.8 ? front : back;
      const grad = ctx.createLinearGradient(p.x - p.length, 0, p.x, 0);
      grad.addColorStop(0, 'rgba(214,206,255,0)');
      grad.addColorStop(0.7, 'rgba(226,240,255,1)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.globalAlpha = this.level * p.alpha;
      ctx.strokeStyle = grad;
      ctx.lineWidth = p.thick;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = 0; i <= 14; i++) {
        const x = p.x - p.length + (p.length * i) / 14;
        const y = p.y + Math.sin(x / (95 * this.unit) + p.phase) * p.wave;
        if (i) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      }
      ctx.stroke();
    }
  }

  drawSun(back, front, dt) {
    const heat = this.kind === 'heat';
    const { width: w, height: h, unit: u } = this;
    const sx = w * 0.5;
    const sy = -h * 0.1;
    const rgb = heat ? '255,132,58' : '255,214,122';
    back.globalCompositeOperation = 'lighter';
    const glow = back.createRadialGradient(sx, sy, 0, sx, sy, h * 1.05);
    const pulse = 0.9 + Math.sin(this.time * 0.9) * 0.1;
    glow.addColorStop(0, `rgba(${rgb},${0.62 * pulse})`);
    glow.addColorStop(0.35, `rgba(${rgb},${0.22 * pulse})`);
    glow.addColorStop(1, `rgba(${rgb},0)`);
    back.globalAlpha = this.level;
    back.fillStyle = glow;
    back.fillRect(0, 0, w, h);

    const reach = h * 1.5;
    const beam = back.createRadialGradient(sx, sy, h * 0.05, sx, sy, reach);
    beam.addColorStop(0, `rgba(${rgb},.34)`);
    beam.addColorStop(0.6, `rgba(${rgb},.1)`);
    beam.addColorStop(1, `rgba(${rgb},0)`);
    back.fillStyle = beam;
    for (let i = 0; i < 9; i++) {
      const angle = Math.PI / 2 + (i - 4) * 0.27 + Math.sin(this.time * 0.13 + i) * 0.07;
      const base = 0.035 + (i % 3) * 0.022;
      const shine = 0.55 + Math.sin(this.time * 0.55 + i * 1.9) * 0.45;
      for (const widen of [1, 1.7]) {
        back.globalAlpha = this.level * shine * 0.6;
        back.beginPath();
        back.moveTo(sx, sy);
        back.lineTo(sx + Math.cos(angle - base * widen) * reach, sy + Math.sin(angle - base * widen) * reach);
        back.lineTo(sx + Math.cos(angle + base * widen) * reach, sy + Math.sin(angle + base * widen) * reach);
        back.fill();
      }
    }

    const dot = heat
      ? this.sprite('ember', () => softDot('255,150,60', 0.2))
      : this.sprite('mote', () => softDot('255,232,170', 0.12));
    front.globalCompositeOperation = 'lighter';
    for (const p of this.items) {
      p.y -= p.speed * dt;
      p.x += Math.cos(this.time * 0.8 + p.phase) * p.sway * dt;
      if (p.y < h * (1 - p.life) - p.size) this.spawn(p);
      const travelled = (h - p.y) / (h * p.life);
      const fade = Math.max(0, Math.sin(Math.min(1, Math.max(0.02, travelled)) * Math.PI));
      const twinkle = 0.7 + Math.sin(this.time * (heat ? 7 : 1.6) + p.phase) * 0.3;
      const ctx = p.z > 0.7 ? front : back;
      ctx.globalAlpha = this.level * p.alpha * fade * twinkle;
      ctx.drawImage(dot, p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    back.globalCompositeOperation = 'source-over';
    front.globalCompositeOperation = 'source-over';
    back.lineWidth = u;
  }
}
