// Canvas drawing: background, entities, particles, HUD and the four screens.
// All art is drawn in code (no image files): neon shapes on a deep-space field.
import { FIELD, FONT, PALETTE, PLAYER } from './config.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const stars = [];
  const starRandom = createRandom(20261201);
  for (let i = 0; i < 170; i += 1) {
    stars.push({
      x: starRandom.range(0, FIELD.width), y: starRandom.range(0, FIELD.height),
      size: starRandom.range(0.6, 2.2), twinkle: starRandom.range(0, Math.PI * 2),
      speed: starRandom.range(4, 18),
    });
  }
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth || FIELD.width;
    const h = canvas.clientHeight || FIELD.height;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    offsetX = (canvas.width - FIELD.width * scale) / 2;
    offsetY = (canvas.height - FIELD.height * scale) / 2;
  }

  function drawBackground(time) {
    ctx.fillStyle = PALETTE.background;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);
    // Nebula blobs.
    const nebulae = [
      { x: 180, y: 130, r: 220, color: PALETTE.nebulaA },
      { x: 780, y: 460, r: 260, color: PALETTE.nebulaB },
      { x: 820, y: 90, r: 160, color: PALETTE.nebulaA },
    ];
    for (const n of nebulae) {
      const g = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
      g.addColorStop(0, n.color);
      g.addColorStop(1, 'rgba(10,6,24,0)');
      ctx.fillStyle = g;
      ctx.fillRect(n.x - n.r, n.y - n.r, n.r * 2, n.r * 2);
    }
    // Grid.
    ctx.strokeStyle = PALETTE.grid;
    ctx.lineWidth = 1;
    ctx.globalAlpha = 0.5;
    for (let x = 0; x <= FIELD.width; x += 48) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, FIELD.height); ctx.stroke();
    }
    for (let y = 0; y <= FIELD.height; y += 48) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(FIELD.width, y); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // Parallax starfield, drifting slowly downward.
    for (const s of stars) {
      const y = (s.y + time * s.speed) % FIELD.height;
      const alpha = 0.35 + 0.4 * Math.abs(Math.sin(time * 1.5 + s.twinkle));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#cfd8ff';
      ctx.fillRect(s.x, y, s.size, s.size);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  function drawShip(p, time) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    const blink = p.invuln > 0 && Math.floor(time * 14) % 2 === 0;
    ctx.globalAlpha = blink ? 0.35 : 1;
    // Flame trail.
    const flame = 10 + Math.sin(time * 30) * 3 + p.thrust * 8;
    ctx.fillStyle = '#ff9f43';
    ctx.beginPath();
    ctx.moveTo(-12, 6);
    ctx.lineTo(-12 - flame, 0);
    ctx.lineTo(-12, -6);
    ctx.closePath();
    ctx.fill();
    // Hull: a swept ember-skiff.
    ctx.shadowColor = '#ff9f43';
    ctx.shadowBlur = 16;
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(-12, 11);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-12, -11);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#0a0618';
    ctx.beginPath();
    ctx.arc(4, 0, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7fe7ff';
    ctx.beginPath();
    ctx.arc(4, 0, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawEnemy(e, time) {
    ctx.save();
    ctx.translate(e.x, e.y);
    const colors = { cinder: '#ff9f43', dart: '#ff5e78', spinner: '#c77dff', splitter: '#4fc3f7', mini: '#7fe7ff' };
    const color = colors[e.kind] || '#ffffff';
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    if (e.kind === 'cinder') {
      // Ember shard: a jagged crystal.
      ctx.rotate(Math.sin(e.wobble) * 0.3);
      ctx.beginPath();
      ctx.moveTo(0, -e.radius);
      ctx.lineTo(e.radius * 0.8, 0);
      ctx.lineTo(0, e.radius);
      ctx.lineTo(-e.radius * 0.8, 0);
      ctx.closePath();
      ctx.fill();
    } else if (e.kind === 'dart') {
      ctx.rotate(e.angle);
      const aiming = e.state === 'aim';
      ctx.globalAlpha = aiming && Math.floor(time * 12) % 2 === 0 ? 0.4 : 1;
      ctx.beginPath();
      ctx.moveTo(e.radius + 6, 0);
      ctx.lineTo(-e.radius, e.radius * 0.7);
      ctx.lineTo(-e.radius * 0.4, 0);
      ctx.lineTo(-e.radius, -e.radius * 0.7);
      ctx.closePath();
      ctx.fill();
      if (aiming) {
        ctx.globalAlpha = 0.5;
        ctx.strokeStyle = '#ff5e78';
        ctx.beginPath();
        ctx.moveTo(e.radius, 0);
        ctx.lineTo(e.radius + 90, 0);
        ctx.stroke();
      }
    } else if (e.kind === 'spinner') {
      ctx.rotate(time * 2);
      for (let i = 0; i < 3; i += 1) {
        ctx.rotate((Math.PI * 2) / 3);
        ctx.beginPath();
        ctx.moveTo(e.radius, 0);
        ctx.lineTo(-e.radius * 0.5, e.radius * 0.6);
        ctx.lineTo(-e.radius * 0.5, -e.radius * 0.6);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#0a0618';
      ctx.beginPath();
      ctx.arc(0, 0, 6, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.kind === 'splitter') {
      ctx.rotate(time * 0.6);
      ctx.beginPath();
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2;
        const r = i % 2 === 0 ? e.radius : e.radius * 0.62;
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowBlur = 0;
    // HP pips for tough enemies.
    if (e.maxHp > 1) {
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < e.maxHp; i += 1) {
        ctx.beginPath();
        ctx.arc(-8 + i * 8, -e.radius - 10, i < e.hp ? 2.5 : 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawHud(s, best, muted) {
    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    // Score, top centre, big.
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 34px ${FONT}`;
    ctx.fillText(String(s.score).padStart(6, '0'), FIELD.width / 2, 12);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 12px ${FONT}`;
    ctx.fillText('SCORE', FIELD.width / 2, 48);
    // Combo bar under the score.
    if (s.combo > 1) {
      const w = 120;
      const frac = Math.max(0, s.comboTimer / 2.5);
      ctx.fillStyle = 'rgba(255,209,102,0.25)';
      roundRect(ctx, FIELD.width / 2 - w / 2, 66, w, 6, 3);
      ctx.fill();
      ctx.fillStyle = '#ffd166';
      roundRect(ctx, FIELD.width / 2 - w / 2, 66, w * frac, 6, 3);
      ctx.fill();
      ctx.fillStyle = '#ffd166';
      ctx.font = `800 15px ${FONT}`;
      ctx.fillText(`COMBO x${s.combo}`, FIELD.width / 2, 76);
    }
    // Wave, top left.
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 22px ${FONT}`;
    ctx.fillText(`WAVE ${s.wave}`, 18, 14);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 12px ${FONT}`;
    ctx.fillText(`KILLS ${s.kills}`, 18, 42);
    // Lives (hull hearts), top right.
    ctx.textAlign = 'right';
    ctx.font = `800 22px ${FONT}`;
    ctx.fillStyle = '#ff5e78';
    let hearts = '';
    for (let i = 0; i < 3; i += 1) hearts += i < s.lives ? '♥' : '♡';
    ctx.fillText(hearts, FIELD.width - 18, 14);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 12px ${FONT}`;
    ctx.fillText(`HULL ${Math.max(0, s.lives)} / 3`, FIELD.width - 18, 42);
    // Dash cooldown, bottom left.
    const p = s.player;
    const dashFrac = p.dashCooldown <= 0 ? 1 : 1 - p.dashCooldown / PLAYER.dashCooldown;
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 12px ${FONT}`;
    ctx.fillText(p.dashCooldown <= 0 ? 'DASH READY  [SHIFT]' : 'DASH …', 18, FIELD.height - 26);
    ctx.fillStyle = '#7fe7ff';
    roundRect(ctx, 18, FIELD.height - 12, 110 * dashFrac, 5, 2);
    ctx.fill();
    // Best + mute, bottom right.
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 12px ${FONT}`;
    ctx.fillText(`BEST ${Math.max(best, s.score)}   ${muted ? 'MUTED [M]' : 'SOUND [M]'}`, FIELD.width - 18, FIELD.height - 26);
    ctx.restore();
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = 'rgba(10,6,24,0.82)';
    roundRect(ctx, x, y, w, h, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,209,102,0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  function drawTitle(s, best) {
    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);
    panel(FIELD.width / 2 - 300, 92, 600, 416);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#ffd166';
    ctx.font = `800 58px ${FONT}`;
    ctx.fillText('EMBER DRIFT', FIELD.width / 2, 122);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 19px ${FONT}`;
    ctx.fillText('A neon salvage-arena arcade game', FIELD.width / 2, 192);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `400 16px ${FONT}`;
    ctx.fillText('Pilot the ember-skiff. Blast the drift. Chain kills,', FIELD.width / 2, 236);
    ctx.fillText('grab shards, and never let the swarm touch you.', FIELD.width / 2, 260);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 16px ${FONT}`;
    ctx.fillText('WASD / ARROWS — fly      MOUSE — aim      CLICK / SPACE — fire', FIELD.width / 2, 306);
    ctx.fillText('SHIFT / RIGHT-CLICK — dash      P — pause      M — mute', FIELD.width / 2, 332);
    ctx.fillStyle = '#7fe7ff';
    ctx.font = `600 15px ${FONT}`;
    ctx.fillText('Close-range kills pay BRAVE bonus. Combos multiply your score.', FIELD.width / 2, 372);
    ctx.fillStyle = '#ffd166';
    ctx.font = `800 22px ${FONT}`;
    ctx.fillText('CLICK OR PRESS SPACE TO LAUNCH', FIELD.width / 2, 418);
    if (best > 0) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `600 15px ${FONT}`;
      ctx.fillText(`BEST SCORE  ${best}`, FIELD.width / 2, 458);
    }
    ctx.restore();
  }

  function drawPaused() {
    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);
    panel(FIELD.width / 2 - 190, FIELD.height / 2 - 70, 380, 140);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 34px ${FONT}`;
    ctx.fillText('PAUSED', FIELD.width / 2, FIELD.height / 2 - 48);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 16px ${FONT}`;
    ctx.fillText('Press P or click to resume', FIELD.width / 2, FIELD.height / 2 + 8);
    ctx.restore();
  }

  function drawOver(s, best) {
    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);
    panel(FIELD.width / 2 - 280, 110, 560, 380);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#ff5e78';
    ctx.font = `800 52px ${FONT}`;
    ctx.fillText('GAME OVER', FIELD.width / 2, 138);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 15px ${FONT}`;
    ctx.fillText('FINAL SCORE', FIELD.width / 2, 216);
    ctx.fillStyle = '#ffd166';
    ctx.font = `800 56px ${FONT}`;
    ctx.fillText(String(s.score), FIELD.width / 2, 238);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 18px ${FONT}`;
    ctx.fillText(`WAVE ${s.wave}   •   ${s.kills} KILLS   •   BEST COMBO x${s.comboBest}`, FIELD.width / 2, 318);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 16px ${FONT}`;
    ctx.fillText(s.score >= best && s.score > 0 ? '★ NEW BEST SCORE ★' : `BEST  ${best}`, FIELD.width / 2, 352);
    ctx.fillStyle = '#ffd166';
    ctx.font = `800 20px ${FONT}`;
    ctx.fillText('PRESS R OR CLICK TO FLY AGAIN', FIELD.width / 2, 412);
    ctx.restore();
  }

  return {
    resize,
    draw(s, screen, best, time, muted) {
      resize();
      const shakeX = s.shake > 0 ? (Math.random() - 0.5) * s.shake : 0;
      const shakeY = s.shake > 0 ? (Math.random() - 0.5) * s.shake : 0;
      drawBackground(time);
      ctx.save();
      ctx.translate(offsetX + shakeX * scale, offsetY + shakeY * scale);
      ctx.scale(scale, scale);
      // Pickups.
      for (const pk of s.pickups) {
        ctx.save();
        ctx.translate(pk.x, pk.y);
        const pulse = 1 + Math.sin(time * 6 + pk.x) * 0.15;
        ctx.scale(pulse, pulse);
        if (pk.kind === 'heart') {
          ctx.fillStyle = '#7dff9e';
          ctx.shadowColor = '#7dff9e';
          ctx.shadowBlur = 12;
          ctx.font = '20px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('♥', 0, 0);
        } else {
          ctx.fillStyle = '#ffd166';
          ctx.shadowColor = '#ffd166';
          ctx.shadowBlur = 10;
          ctx.rotate(time * 2);
          ctx.fillRect(-5, -5, 10, 10);
        }
        ctx.restore();
      }
      // Enemy bolts.
      for (const b of s.enemyBolts) {
        ctx.fillStyle = b.color;
        ctx.shadowColor = b.color;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.shadowBlur = 0;
      // Enemies.
      for (const e of s.enemies) drawEnemy(e, time);
      // Player bolts.
      for (const b of s.bolts) {
        ctx.fillStyle = '#ffe9a8';
        ctx.shadowColor = '#ffd166';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.shadowBlur = 0;
      // Player (hidden on the over screen: the ship is gone).
      if (screen !== SCREEN_OVER) drawShip(s.player, time);
      // Particles.
      for (const pt of s.particles) {
        ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
        ctx.fillStyle = pt.color;
        ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
      }
      ctx.globalAlpha = 1;
      // Floating score popups.
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const pop of s.popups) {
        ctx.globalAlpha = Math.max(0, pop.life);
        ctx.fillStyle = pop.color;
        ctx.font = `800 15px ${FONT}`;
        ctx.fillText(pop.text, pop.x, pop.y);
      }
      ctx.globalAlpha = 1;
      // Wave banner.
      if (s.waveBanner > 0 && screen === SCREEN_PLAY) {
        ctx.globalAlpha = Math.min(1, s.waveBanner);
        ctx.fillStyle = '#ffd166';
        ctx.font = `800 40px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.fillText(`WAVE ${s.wave}`, FIELD.width / 2, FIELD.height / 2 - 60);
        ctx.globalAlpha = 1;
      }
      ctx.restore();
      // Hit flash.
      if (s.flash > 0) {
        ctx.fillStyle = `rgba(255,94,120,${(s.flash * 0.5).toFixed(3)})`;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHud(s, best, muted);
      if (screen === SCREEN_TITLE) drawTitle(s, best);
      else if (screen === SCREEN_PAUSED) drawPaused();
      else if (screen === SCREEN_OVER) {
        drawHud(s, best, muted);
        drawOver(s, best);
      }
    },
  };
}
