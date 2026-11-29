// Tumbleyard — drawing only: the world's state and the current screen in, pixels out.
// The 1280x720 playfield is scaled to fit the window and centred, the margin filled with
// the backdrop colour. All art is drawn in canvas code: sky, hills, ground, parts, toolbar,
// HUD and panels. Nothing here touches the network or the filesystem.
import { FIELD, FONT, PALETTE, TOOLS, TOOLBAR, TOWER_LINE_Y } from './config.js';
import { challengeHint, challengeLines, challengeTitle } from './challenges.js';
import { partCentre } from './parts.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_RESULT = 'result';

const PANEL = { width: 620, line: 34 };

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function star(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 === 0 ? r : r * 0.45;
    const px = x + Math.cos(a) * rr;
    const py = y + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, bold) {
    const key = size + (bold ? 'b' : '');
    if (!fonts.has(key)) fonts.set(key, `${bold ? 'bold ' : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function drawSky(t) {
    const grad = context.createLinearGradient(0, 0, 0, FIELD.groundY);
    grad.addColorStop(0, PALETTE.skyTop);
    grad.addColorStop(0.6, PALETTE.skyMid);
    grad.addColorStop(1, PALETTE.skyBot);
    context.fillStyle = grad;
    context.fillRect(0, 0, FIELD.width, FIELD.groundY);
    // Sun.
    context.fillStyle = PALETTE.sun;
    context.beginPath();
    context.arc(1120, 90, 38, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = 'rgba(255,217,61,0.25)';
    context.beginPath();
    context.arc(1120, 90, 56, 0, Math.PI * 2);
    context.fill();
    // Drifting clouds.
    context.fillStyle = PALETTE.cloud;
    for (let i = 0; i < 4; i += 1) {
      const cx = ((i * 340 + t * 12) % 1500) - 120;
      const cy = 70 + i * 46;
      context.beginPath();
      context.ellipse(cx, cy, 62, 20, 0, 0, Math.PI * 2);
      context.ellipse(cx + 34, cy + 6, 44, 16, 0, 0, Math.PI * 2);
      context.fill();
    }
    // Hills.
    context.fillStyle = PALETTE.hillFar;
    context.beginPath();
    context.moveTo(0, FIELD.groundY);
    context.quadraticCurveTo(320, 470, 640, FIELD.groundY);
    context.quadraticCurveTo(960, 500, 1280, FIELD.groundY);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.hillNear;
    context.beginPath();
    context.moveTo(0, FIELD.groundY);
    context.quadraticCurveTo(240, 540, 520, FIELD.groundY);
    context.quadraticCurveTo(900, 530, 1280, FIELD.groundY);
    context.closePath();
    context.fill();
    // Faint build grid.
    context.strokeStyle = PALETTE.grid;
    context.lineWidth = 1;
    for (let x = 40; x < FIELD.width; x += 80) {
      context.beginPath();
      context.moveTo(x, FIELD.topBar);
      context.lineTo(x, FIELD.groundY);
      context.stroke();
    }
    for (let y = FIELD.topBar + 40; y < FIELD.groundY; y += 80) {
      context.beginPath();
      context.moveTo(0, y);
      context.lineTo(FIELD.width, y);
      context.stroke();
    }
  }

  function drawGround(world) {
    const gap = world.gap;
    context.fillStyle = PALETTE.groundTop;
    context.fillRect(0, FIELD.groundY - 6, FIELD.width, 8);
    context.fillStyle = PALETTE.ground;
    if (!gap) {
      context.fillRect(0, FIELD.groundY + 2, FIELD.width, FIELD.toolbarY - FIELD.groundY - 2);
    } else {
      context.fillRect(0, FIELD.groundY + 2, gap.x0, FIELD.toolbarY - FIELD.groundY - 2);
      context.fillRect(gap.x1, FIELD.groundY + 2, FIELD.width - gap.x1, FIELD.toolbarY - FIELD.groundY - 2);
      // Pit walls and floor.
      context.fillStyle = PALETTE.groundDark;
      context.fillRect(gap.x0, FIELD.groundY, 10, 56);
      context.fillRect(gap.x1 - 10, FIELD.groundY, 10, 56);
      context.fillRect(gap.x0, FIELD.groundY + 56, gap.x1 - gap.x0, 8);
      context.fillStyle = '#3d2b18';
      context.fillRect(gap.x0 + 10, FIELD.groundY + 56, gap.x1 - gap.x0 - 20, 4);
    }
    // Grass tufts.
    context.strokeStyle = PALETTE.groundTop;
    context.lineWidth = 2;
    for (let x = 24; x < FIELD.width; x += 56) {
      if (gap && x > gap.x0 - 20 && x < gap.x1 + 20) continue;
      context.beginPath();
      context.moveTo(x, FIELD.groundY - 6);
      context.lineTo(x - 4, FIELD.groundY - 16);
      context.moveTo(x + 6, FIELD.groundY - 6);
      context.lineTo(x + 10, FIELD.groundY - 15);
      context.stroke();
    }
    // Static platform segments.
    for (const seg of world.segments) {
      context.strokeStyle = '#8d6e63';
      context.lineWidth = 10;
      context.lineCap = 'round';
      context.beginPath();
      context.moveTo(seg.x1, seg.y1);
      context.lineTo(seg.x2, seg.y2);
      context.stroke();
      context.strokeStyle = '#6d4c41';
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(seg.x1, seg.y1 - 4);
      context.lineTo(seg.x2, seg.y2 - 4);
      context.stroke();
    }
  }

  function drawPart(part, t) {
    const pts = part.particles;
    const c = partCentre(part);
    if (part.type === 'ball' || part.type === 'bomb' || part.type === 'balloon') {
      const p = pts[0];
      if (part.type === 'balloon') {
        // String.
        context.strokeStyle = '#5c5c5c';
        context.lineWidth = 2;
        context.beginPath();
        context.moveTo(p.x, p.y + p.r - 2);
        const sway = Math.sin(t * 2 + p.x * 0.01) * 8;
        context.quadraticCurveTo(p.x + sway, p.y + p.r + 22, p.x + sway * 0.5, p.y + p.r + 44);
        context.stroke();
        // Knot.
        context.fillStyle = '#e64980';
        context.beginPath();
        context.moveTo(p.x - 6, p.y + p.r - 2);
        context.lineTo(p.x + 6, p.y + p.r - 2);
        context.lineTo(p.x, p.y + p.r + 8);
        context.closePath();
        context.fill();
      }
      context.fillStyle = part.color;
      context.beginPath();
      context.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = 'rgba(0,0,0,0.25)';
      context.lineWidth = 2;
      context.stroke();
      // Shine.
      context.fillStyle = 'rgba(255,255,255,0.45)';
      context.beginPath();
      context.arc(p.x - p.r * 0.35, p.y - p.r * 0.4, p.r * 0.28, 0, Math.PI * 2);
      context.fill();
      if (part.type === 'bomb') {
        // Fuse.
        context.strokeStyle = '#8d6e63';
        context.lineWidth = 3;
        context.beginPath();
        context.moveTo(p.x, p.y - p.r);
        context.quadraticCurveTo(p.x + 8, p.y - p.r - 12, p.x + 2, p.y - p.r - 16);
        context.stroke();
        const flick = Math.sin(t * 20) > 0 ? '#ffd93d' : '#ff922b';
        context.fillStyle = flick;
        context.beginPath();
        context.arc(p.x + 2, p.y - p.r - 16, 4, 0, Math.PI * 2);
        context.fill();
        // Skull-ish fuse cap.
        context.fillStyle = 'rgba(255,255,255,0.85)';
        context.beginPath();
        context.arc(p.x, p.y + 2, 4, 0, Math.PI * 2);
        context.fill();
      }
      if (part.isTarget) {
        star(context, p.x, p.y, p.r * 0.75, '#fff3bf');
        context.strokeStyle = '#b58900';
        context.lineWidth = 2;
        context.beginPath();
        context.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        context.stroke();
      }
      return;
    }
    if (part.type === 'box') {
      context.fillStyle = part.color;
      context.beginPath();
      context.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < 4; i += 1) context.lineTo(pts[i].x, pts[i].y);
      context.closePath();
      context.fill();
      context.strokeStyle = 'rgba(0,0,0,0.3)';
      context.lineWidth = 2;
      context.stroke();
      // Cross brace so rotation reads.
      context.strokeStyle = 'rgba(255,255,255,0.35)';
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(pts[0].x, pts[0].y);
      context.lineTo(pts[2].x, pts[2].y);
      context.moveTo(pts[1].x, pts[1].y);
      context.lineTo(pts[3].x, pts[3].y);
      context.stroke();
      // Nail dots.
      context.fillStyle = 'rgba(0,0,0,0.35)';
      for (const p of pts) {
        context.beginPath();
        context.arc(p.x, p.y, 3, 0, Math.PI * 2);
        context.fill();
      }
      if (part.isTarget) star(context, c.x, c.y, 16, '#fff3bf');
      return;
    }
    if (part.type === 'plank') {
      const a = pts[0];
      const b = pts[1];
      context.strokeStyle = part.color;
      context.lineWidth = part.thick || 14;
      context.lineCap = 'round';
      context.beginPath();
      context.moveTo(a.x, a.y);
      context.lineTo(b.x, b.y);
      context.stroke();
      context.strokeStyle = 'rgba(0,0,0,0.3)';
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(a.x, a.y);
      context.lineTo(b.x, b.y);
      context.stroke();
      context.fillStyle = 'rgba(0,0,0,0.35)';
      for (const p of pts) {
        context.beginPath();
        context.arc(p.x, p.y, 3, 0, Math.PI * 2);
        context.fill();
      }
      return;
    }
    if (part.type === 'wheel') {
      const center = pts[0];
      const r = part.radius || 30;
      const rimAngle = Math.atan2(pts[1].y - center.y, pts[1].x - center.x);
      context.fillStyle = part.color;
      context.beginPath();
      context.arc(center.x, center.y, r, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#1d3557';
      context.lineWidth = 4;
      context.stroke();
      // Spokes.
      context.strokeStyle = 'rgba(29,53,87,0.7)';
      context.lineWidth = 3;
      for (let i = 0; i < 6; i += 1) {
        const a = rimAngle + (i / 6) * Math.PI * 2;
        context.beginPath();
        context.moveTo(center.x, center.y);
        context.lineTo(center.x + Math.cos(a) * (r - 4), center.y + Math.sin(a) * (r - 4));
        context.stroke();
      }
      context.fillStyle = '#1d3557';
      context.beginPath();
      context.arc(center.x, center.y, 6, 0, Math.PI * 2);
      context.fill();
      return;
    }
    if (part.type === 'spring') {
      const a = pts[0];
      const b = pts[1];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      context.strokeStyle = PALETTE.spring;
      context.lineWidth = 4;
      context.beginPath();
      const coils = 7;
      for (let i = 0; i <= coils; i += 1) {
        const f = i / coils;
        const off = i === 0 || i === coils ? 0 : (i % 2 === 0 ? -12 : 12);
        const x = a.x + dx * f + nx * off;
        const y = a.y + dy * f + ny * off;
        if (i === 0) context.moveTo(x, y);
        else context.lineTo(x, y);
      }
      context.stroke();
      context.fillStyle = '#343a40';
      for (const p of pts) {
        context.beginPath();
        context.arc(p.x, p.y, 7, 0, Math.PI * 2);
        context.fill();
      }
      return;
    }
    if (part.type === 'rope') {
      context.strokeStyle = PALETTE.rope;
      context.lineWidth = 4;
      context.lineCap = 'round';
      context.beginPath();
      context.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i += 1) context.lineTo(pts[i].x, pts[i].y);
      context.stroke();
      context.fillStyle = '#495057';
      context.beginPath();
      context.arc(pts[0].x, pts[0].y, 6, 0, Math.PI * 2);
      context.fill();
      return;
    }
    if (part.type === 'pin') {
      const p = pts[0];
      context.fillStyle = '#495057';
      context.beginPath();
      context.arc(p.x, p.y, 10, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#f8f9fa';
      context.lineWidth = 2;
      context.beginPath();
      context.arc(p.x, p.y, 10, 0, Math.PI * 2);
      context.stroke();
      context.fillStyle = '#f8f9fa';
      context.beginPath();
      context.arc(p.x, p.y, 3, 0, Math.PI * 2);
      context.fill();
      return;
    }
  }

  function drawGhost(ui) {
    const m = ui.pointer;
    if (!m || m.y > FIELD.toolbarY || m.y < FIELD.topBar) return;
    const tool = ui.tool;
    if (tool === 'grab' || tool === 'weld' || tool === 'delete') {
      context.strokeStyle = tool === 'delete' ? '#ef476f' : PALETTE.ghost;
      context.lineWidth = 2;
      context.beginPath();
      context.arc(m.x, m.y, 26, 0, Math.PI * 2);
      context.stroke();
      return;
    }
    context.globalAlpha = 0.55;
    const fake = { type: tool, color: '#f2c94c', particles: [] };
    if (tool === 'ball') fake.particles = [{ x: m.x, y: m.y, r: 22 }];
    else if (tool === 'bomb') fake.particles = [{ x: m.x, y: m.y, r: 20 }];
    else if (tool === 'balloon') fake.particles = [{ x: m.x, y: m.y, r: 26 }];
    else if (tool === 'wheel') {
      fake.particles = [{ x: m.x, y: m.y, r: 10 }];
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2;
        fake.particles.push({ x: m.x + Math.cos(a) * 30, y: m.y + Math.sin(a) * 30, r: 7 });
      }
      fake.radius = 30;
    }
    else if (tool === 'box') {
      const s = 23;
      fake.particles = [
        { x: m.x - s, y: m.y - s, r: 9 }, { x: m.x + s, y: m.y - s, r: 9 },
        { x: m.x + s, y: m.y + s, r: 9 }, { x: m.x - s, y: m.y + s, r: 9 },
      ];
    } else if (tool === 'plank') {
      fake.particles = [{ x: m.x - 65, y: m.y, r: 8 }, { x: m.x + 65, y: m.y, r: 8 }];
      fake.len = 130;
      fake.thick = 14;
    } else if (tool === 'spring') {
      fake.particles = [{ x: m.x, y: m.y - 60, r: 8 }, { x: m.x, y: m.y + 60, r: 8 }];
    } else if (tool === 'rope') {
      fake.particles = [{ x: m.x, y: m.y, r: 6 }];
      for (let i = 1; i <= 7; i += 1) fake.particles.push({ x: m.x, y: m.y + i * 22, r: 6 });
    } else if (tool === 'pin') {
      fake.particles = [{ x: m.x, y: m.y, r: 8 }];
    }
    if (fake.particles.length) drawPart(fake, 0);
    context.globalAlpha = 1;
  }

  function drawTopBar(world, ui) {
    const s = world.state;
    context.fillStyle = PALETTE.topBar;
    context.fillRect(0, 0, FIELD.width, FIELD.topBar);
    // Challenge tabs.
    let x = 10;
    for (const c of ui.challenges) {
      const w = 118;
      const active = s.challenge === c.id;
      context.fillStyle = active ? PALETTE.accent : '#2a3650';
      roundRect(context, x, 6, w, 32, 8);
      context.fill();
      text(c.label, x + w / 2, 28, 16, active ? '#16213a' : PALETTE.topBarText, 'center', true);
      x += w + 8;
    }
    // Counters on the right.
    const right = FIELD.width - 14;
    let info = `Parts ${s.partsPlaced}   Time ${s.elapsed.toFixed(0)}s`;
    if (s.challenge === 'tower') info += `   Height ${Math.round(world.heightNow())}px`;
    if (s.challenge === 'demolition') info += `   Targets ${s.targetsLeft}   Balls ${s.demoBalls}   Bombs ${s.demoBombs}`;
    if (s.challenge === 'bridge') info += `   Cart ${Math.round(s.cartX)}px`;
    if (!s.running) info += '   PAUSED';
    if (s.gravityScale < 0) info += '   GRAVITY FLIPPED';
    text(info, right, 28, 16, PALETTE.topBarText, 'right');
    // Hint line under the bar, drawn into the sky.
    text(challengeHint(s.challenge), 14, FIELD.topBar + 22, 15, 'rgba(22,33,58,0.85)', 'left');
  }

  function drawToolbar(world, ui) {
    const s = world.state;
    context.fillStyle = PALETTE.toolbar;
    context.fillRect(0, FIELD.toolbarY, FIELD.width, FIELD.height - FIELD.toolbarY);
    let x = TOOLBAR.x0;
    for (const tool of TOOLS) {
      const active = ui.tool === tool.id;
      context.fillStyle = active ? PALETTE.toolbarBtnActive : PALETTE.toolbarBtn;
      roundRect(context, x, FIELD.toolbarY + 6, TOOLBAR.buttonW, TOOLBAR.buttonH, 8);
      context.fill();
      if (active) {
        context.strokeStyle = '#ffffff';
        context.lineWidth = 2;
        roundRect(context, x, FIELD.toolbarY + 6, TOOLBAR.buttonW, TOOLBAR.buttonH, 8);
        context.stroke();
      }
      // Tiny icon: a dot of the tool colour.
      context.fillStyle = tool.color;
      context.beginPath();
      context.arc(x + 16, FIELD.toolbarY + 32, 8, 0, Math.PI * 2);
      context.fill();
      text(tool.label, x + 30, FIELD.toolbarY + 28, 15, active ? '#16213a' : PALETTE.toolbarText, 'left', true);
      text(`[${tool.key}]`, x + 30, FIELD.toolbarY + 48, 12, active ? '#16213a' : PALETTE.muted, 'left');
      x += TOOLBAR.buttonW + TOOLBAR.gap;
    }
    // Right side: run/pause + mute + reset hints.
    const rx = FIELD.width - 10;
    text(s.running ? 'Space: pause' : 'Space: run', rx, FIELD.toolbarY + 26, 14, PALETTE.toolbarText, 'right');
    text('R reset · C clear · G gravity', rx, FIELD.toolbarY + 48, 13, PALETTE.muted, 'right');
  }

  function drawChallengeMarks(world, screen) {
    const s = world.state;
    if (s.challenge === 'tower') {
      // Star line.
      context.strokeStyle = PALETTE.star;
      context.lineWidth = 3;
      context.setLineDash([12, 8]);
      context.beginPath();
      context.moveTo(0, TOWER_LINE_Y);
      context.lineTo(FIELD.width, TOWER_LINE_Y);
      context.stroke();
      context.setLineDash([]);
      star(context, 60, TOWER_LINE_Y, 20, PALETTE.star);
      text('STAR LINE — build above it and hold 2 s', 92, TOWER_LINE_Y + 6, 16, '#8a6d00', 'left', true);
      // The hold countdown is a live-play cue; on the result screen the panel
      // already says the tower is complete, and the text would poke out from
      // behind the panel's top edge.
      if (s.towerHold > 0 && screen !== SCREEN_RESULT) {
        text(`HOLDING… ${s.towerHold.toFixed(1)}s`, FIELD.width / 2, TOWER_LINE_Y + 40, 20, '#8a6d00', 'center', true);
      }
    }
    if (s.challenge === 'bridge' && s.flagX) {
      // Flag pole and flag on the right bank.
      context.strokeStyle = '#343a40';
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(s.flagX, FIELD.groundY);
      context.lineTo(s.flagX, FIELD.groundY - 90);
      context.stroke();
      context.fillStyle = PALETTE.flag;
      context.beginPath();
      context.moveTo(s.flagX, FIELD.groundY - 90);
      context.lineTo(s.flagX + 44, FIELD.groundY - 76);
      context.lineTo(s.flagX, FIELD.groundY - 62);
      context.closePath();
      context.fill();
      text('FLAG', s.flagX - 4, FIELD.groundY - 100, 15, '#343a40', 'center', true);
      text('GAP', (world.gap.x0 + world.gap.x1) / 2, FIELD.groundY - 30, 16, '#8a6d00', 'center', true);
    }
    if (s.challenge === 'demolition') {
      text(`TARGETS LEFT: ${s.targetsLeft}`, FIELD.width / 2, FIELD.topBar + 48, 20, '#8a6d00', 'center', true);
    }
  }

  function drawBlast(world) {
    const b = world.blast;
    if (!b) return;
    const f = b.t / 0.6;
    context.strokeStyle = `rgba(255,146,43,${1 - f})`;
    context.lineWidth = 10 * (1 - f) + 2;
    context.beginPath();
    context.arc(b.x, b.y, 30 + f * 230, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = `rgba(255,217,61,${0.5 * (1 - f)})`;
    context.beginPath();
    context.arc(b.x, b.y, 20 + f * 90, 0, Math.PI * 2);
    context.fill();
  }

  function drawGrabLine(world) {
    const g = world.grab;
    if (!g) return;
    context.strokeStyle = 'rgba(242,201,76,0.8)';
    context.lineWidth = 2;
    context.setLineDash([6, 6]);
    context.beginPath();
    context.moveTo(g.x, g.y);
    context.lineTo(g.particle.x, g.particle.y);
    context.stroke();
    context.setLineDash([]);
  }

  function drawPanel(title, lines, prompt, stars) {
    const height = 150 + lines.length * PANEL.line + 60;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    roundRect(context, x, y, PANEL.width, height, 16);
    context.fill();
    context.strokeStyle = PALETTE.panelBorder;
    context.lineWidth = 3;
    roundRect(context, x, y, PANEL.width, height, 16);
    context.stroke();
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 66, 44, PALETTE.text, 'center', true);
    if (stars) {
      const cy = y + 108;
      for (let i = 0; i < 3; i += 1) {
        star(context, FIELD.width / 2 + (i - 1) * 64, cy, 24, i < stars ? PALETTE.star : '#4a5568');
      }
    }
    const base = stars ? y + 150 : y + 104;
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, base + i * PANEL.line, 21, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 26, 22, PALETTE.accent, 'center', true);
  }

  /** Paint one frame: sky, ground, parts, marks, HUD, then the screen's panel. */
  function draw(world, screen, ui, t) {
    const state = world.state;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawSky(t);
    drawGround(world);
    drawChallengeMarks(world, screen);
    for (const part of world.parts) drawPart(part, t);
    drawBlast(world);
    drawGrabLine(world);
    drawTopBar(world, ui);
    drawToolbar(world, ui);
    if (screen === SCREEN_PLAY && ui.ghost !== false) drawGhost(ui);
    if (screen === SCREEN_TITLE) {
      drawPanel(
        'TUMBLEYARD',
        ['A physics sandbox. Build towers, bridges and chaos.', 'Pick a tool below, click and drag to build.', 'Space runs or pauses. M mutes. Bombs go boom.'],
        'Click or press Space to play',
        0,
      );
    } else if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The parts will wait for you.', 'Space or P resumes.'], 'Press Space to resume', 0);
    } else if (screen === SCREEN_RESULT && state.result) {
      drawPanel(
        challengeTitle(state.result.challenge),
        challengeLines(state.result),
        'Press Space to keep building · R for a fresh level',
        state.result.stars,
      );
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, view };
}
