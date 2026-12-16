/**
 * bequick v4 — Animated Cute Vector Characters + Bomb Trap + Boss King
 * Every character supports `draw(ctx, r, mood, animTime)` with lively breathing,
 * wiggling ears, blinking, surprised sweet-spot expression, and animated effects!
 */

const OUTLINE_COLOR = '#4A2E4B';

function drawEyes(ctx, r, mood, yOffset = -0.05, spread = 0.28, eyeSize = 0.095, animTime = 0) {
  const lx = -r * spread;
  const rx = r * spread;
  const y = r * yOffset;
  const er = r * eyeSize;

  ctx.strokeStyle = OUTLINE_COLOR;
  ctx.fillStyle = OUTLINE_COLOR;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (mood === 'happy') {
    ctx.lineWidth = Math.max(2.5, r * 0.065);
    [lx, rx].forEach((x) => {
      ctx.beginPath();
      ctx.arc(x, y + er * 0.35, er * 1.15, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    });
  } else if (mood === 'dizzy') {
    ctx.lineWidth = Math.max(2.5, r * 0.06);
    const s = er * 0.9;
    [lx, rx].forEach((x) => {
      ctx.beginPath();
      ctx.moveTo(x - s, y - s);
      ctx.lineTo(x + s, y + s);
      ctx.moveTo(x + s, y - s);
      ctx.lineTo(x - s, y + s);
      ctx.stroke();
    });
  } else if (mood === 'angry') {
    // Cheeky evil/mischievous eyes for Bomb Puff!
    [lx, rx].forEach((x, idx) => {
      const dir = idx === 0 ? 1 : -1;
      ctx.fillStyle = '#FFE45E';
      ctx.beginPath();
      ctx.arc(x, y, er * 1.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = OUTLINE_COLOR;
      ctx.beginPath();
      ctx.arc(x, y + er * 0.1, er * 0.52, 0, Math.PI * 2);
      ctx.fill();
      // Angry brow
      ctx.lineWidth = Math.max(2.5, r * 0.065);
      ctx.beginPath();
      ctx.moveTo(x - dir * er * 1.3, y - er * 1.2);
      ctx.lineTo(x + dir * er * 1.2, y - er * 0.45);
      ctx.stroke();
    });
  } else {
    // Periodic cute blink!
    const blinkCycle = animTime % 3.2;
    const isBlinking = mood === 'normal' && blinkCycle > 3.05;
    if (isBlinking) {
      ctx.lineWidth = Math.max(2.5, r * 0.06);
      [lx, rx].forEach((x) => {
        ctx.beginPath();
        ctx.moveTo(x - er, y);
        ctx.lineTo(x + er, y);
        ctx.stroke();
      });
      return;
    }

    const scaleEye = mood === 'alert' ? 1.22 : 1.0;
    [lx, rx].forEach((x) => {
      ctx.beginPath();
      ctx.arc(x, y, er * scaleEye, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(x + er * 0.32, y - er * 0.32, er * 0.38 * scaleEye, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = OUTLINE_COLOR;
    });
  }
}

function drawBlush(ctx, r, yOffset = 0.1, spread = 0.48, color = 'rgba(255, 133, 168, 0.65)') {
  ctx.fillStyle = color;
  [-1, 1].forEach((dir) => {
    ctx.beginPath();
    ctx.ellipse(dir * r * spread, r * yOffset, r * 0.14, r * 0.085, 0, 0, Math.PI * 2);
    ctx.fill();
  });
}

function drawCuteMouth(ctx, r, mood, yOffset = 0.12, type = 'smile') {
  const y = r * yOffset;
  ctx.strokeStyle = OUTLINE_COLOR;
  ctx.lineWidth = Math.max(2, r * 0.055);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (mood === 'dizzy') {
    ctx.beginPath();
    ctx.moveTo(-r * 0.14, y + r * 0.02);
    ctx.quadraticCurveTo(-r * 0.07, y - r * 0.06, 0, y + r * 0.02);
    ctx.quadraticCurveTo(r * 0.07, y + r * 0.1, r * 0.14, y + r * 0.02);
    ctx.stroke();
    return;
  }

  if (mood === 'alert') {
    // Surprised cute 'o' mouth when right in the sweet spot!
    ctx.fillStyle = '#FF7B9C';
    ctx.beginPath();
    ctx.arc(0, y + r * 0.02, r * 0.095, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    return;
  }

  if (mood === 'happy') {
    ctx.fillStyle = '#FF7B9C';
    ctx.beginPath();
    ctx.arc(0, y - r * 0.02, r * 0.14, 0, Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    return;
  }

  if (type === 'cat') {
    ctx.beginPath();
    ctx.moveTo(-r * 0.13, y);
    ctx.quadraticCurveTo(-r * 0.065, y + r * 0.11, 0, y);
    ctx.quadraticCurveTo(r * 0.065, y + r * 0.11, r * 0.13, y);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(0, y - r * 0.04, r * 0.12, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
  }
}

function applyAliveSquish(ctx, animTime, speed = 8, amp = 0.045) {
  const s = Math.sin(animTime * speed) * amp;
  ctx.scale(1 + s, 1 - s);
}

export const CHARACTERS = [
  // 1. Mochi Cat
  {
    id: 'mochi_cat',
    name: 'Mochi Kedi',
    accent: '#FF6B9D',
    traceOutline(ctx, r) {
      ctx.beginPath();
      ctx.moveTo(-r * 0.72, -r * 0.28);
      ctx.quadraticCurveTo(-r * 0.86, -r * 0.92, -r * 0.34, -r * 0.66);
      ctx.quadraticCurveTo(0, -r * 0.78, r * 0.34, -r * 0.66);
      ctx.quadraticCurveTo(r * 0.86, -r * 0.92, r * 0.72, -r * 0.28);
      ctx.bezierCurveTo(r * 1.05, r * 0.18, r * 0.82, r * 0.84, 0, r * 0.84);
      ctx.bezierCurveTo(-r * 0.82, r * 0.84, -r * 1.05, r * 0.18, -r * 0.72, -r * 0.28);
      ctx.closePath();
    },
    draw(ctx, r, mood = 'normal', animTime = 0) {
      const lw = Math.max(3, r * 0.075);
      ctx.save();
      applyAliveSquish(ctx, animTime, 9, 0.04);
      this.traceOutline(ctx, r);
      ctx.fillStyle = '#FFFDF9';
      ctx.fill();
      ctx.lineWidth = lw;
      ctx.strokeStyle = OUTLINE_COLOR;
      ctx.lineJoin = 'round';
      ctx.stroke();

      ctx.fillStyle = '#FFB3C6';
      [-1, 1].forEach((dir) => {
        ctx.beginPath();
        ctx.moveTo(dir * r * 0.62, -r * 0.32);
        ctx.quadraticCurveTo(dir * r * 0.72, -r * 0.72, dir * r * 0.38, -r * 0.56);
        ctx.closePath();
        ctx.fill();
      });

      ctx.strokeStyle = '#FFD1DC';
      ctx.lineWidth = Math.max(2, r * 0.055);
      ctx.lineCap = 'round';
      [-0.14, 0, 0.14].forEach((ox, i) => {
        ctx.beginPath();
        ctx.moveTo(r * ox, -r * 0.66);
        ctx.lineTo(r * ox, -r * (i === 1 ? 0.45 : 0.52));
        ctx.stroke();
      });

      const wTw = Math.sin(animTime * 11) * r * 0.03;
      ctx.strokeStyle = OUTLINE_COLOR;
      ctx.lineWidth = Math.max(1.8, r * 0.035);
      [-1, 1].forEach((dir) => {
        ctx.beginPath();
        ctx.moveTo(dir * r * 0.58, r * 0.05);
        ctx.lineTo(dir * r * 0.82, wTw);
        ctx.moveTo(dir * r * 0.58, r * 0.18);
        ctx.lineTo(dir * r * 0.8, r * 0.24 - wTw);
        ctx.stroke();
      });

      drawBlush(ctx, r, 0.18, 0.48);
      drawEyes(ctx, r, mood, 0.02, 0.28, 0.095, animTime);
      drawCuteMouth(ctx, r, mood, 0.18, 'cat');
      ctx.restore();
    },
  },

  // 2. Bouncy Bunny
  {
    id: 'bouncy_bunny',
    name: 'Zıpzıp Tavşan',
    accent: '#A67BFF',
    traceOutline(ctx, r) {
      ctx.beginPath();
      ctx.moveTo(-r * 0.54, -r * 0.18);
      ctx.bezierCurveTo(-r * 0.72, -r * 1.08, -r * 0.12, -r * 1.12, -r * 0.16, -r * 0.44);
      ctx.quadraticCurveTo(0, -r * 0.48, r * 0.16, -r * 0.44);
      ctx.bezierCurveTo(r * 0.12, -r * 1.12, r * 0.72, -r * 1.08, r * 0.54, -r * 0.18);
      ctx.bezierCurveTo(r * 0.96, r * 0.08, r * 0.88, r * 0.88, 0, r * 0.88);
      ctx.bezierCurveTo(-r * 0.88, r * 0.88, -r * 0.96, r * 0.08, -r * 0.54, -r * 0.18);
      ctx.closePath();
    },
    draw(ctx, r, mood = 'normal', animTime = 0) {
      const lw = Math.max(3, r * 0.075);
      ctx.save();
      applyAliveSquish(ctx, animTime, 10, 0.05);
      this.traceOutline(ctx, r);
      ctx.fillStyle = '#F7F1FF';
      ctx.fill();
      ctx.lineWidth = lw;
      ctx.strokeStyle = OUTLINE_COLOR;
      ctx.lineJoin = 'round';
      ctx.stroke();

      ctx.fillStyle = '#FFC2D9';
      const earWig = Math.sin(animTime * 12) * 0.06;
      [-1, 1].forEach((dir) => {
        ctx.beginPath();
        ctx.ellipse(dir * r * 0.36, -r * 0.62, r * 0.11, r * 0.28, dir * (0.15 + earWig), 0, Math.PI * 2);
        ctx.fill();
      });

      drawBlush(ctx, r, 0.3, 0.48, 'rgba(255, 145, 185, 0.68)');
      drawEyes(ctx, r, mood, 0.14, 0.28, 0.092, animTime);

      ctx.fillStyle = '#FF7AA2';
      ctx.beginPath();
      ctx.ellipse(0, r * 0.24, r * 0.075, r * 0.055, 0, 0, Math.PI * 2);
      ctx.fill();

      drawCuteMouth(ctx, r, mood, 0.34, 'cat');
      ctx.restore();
    },
  },

  // 3. Sleepy Bear
  {
    id: 'sleepy_bear',
    name: 'Ballı Ayıcık',
    accent: '#FF9B54',
    traceOutline(ctx, r) {
      ctx.beginPath();
      ctx.moveTo(-r * 0.72, -r * 0.25);
      ctx.arc(-r * 0.58, -r * 0.56, r * 0.29, Math.PI * 0.75, Math.PI * 1.92);
      ctx.quadraticCurveTo(0, -r * 0.78, r * 0.32, -r * 0.64);
      ctx.arc(r * 0.58, -r * 0.56, r * 0.29, Math.PI * 1.08, Math.PI * 0.25);
      ctx.bezierCurveTo(r * 1.02, r * 0.2, r * 0.84, r * 0.86, 0, r * 0.86);
      ctx.bezierCurveTo(-r * 0.84, r * 0.86, -r * 1.02, r * 0.2, -r * 0.72, -r * 0.25);
      ctx.closePath();
    },
    draw(ctx, r, mood = 'normal', animTime = 0) {
      const lw = Math.max(3, r * 0.075);
      ctx.save();
      applyAliveSquish(ctx, animTime, 7.5, 0.04);
      this.traceOutline(ctx, r);
      ctx.fillStyle = '#E6A972';
      ctx.fill();
      ctx.lineWidth = lw;
      ctx.strokeStyle = OUTLINE_COLOR;
      ctx.lineJoin = 'round';
      ctx.stroke();

      ctx.fillStyle = '#FFE3C2';
      [-1, 1].forEach((dir) => {
        ctx.beginPath();
        ctx.arc(dir * r * 0.58, -r * 0.56, r * 0.14, 0, Math.PI * 2);
        ctx.fill();
      });

      ctx.fillStyle = '#FFF3E2';
      ctx.beginPath();
      ctx.ellipse(0, r * 0.24, r * 0.32, r * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();

      drawBlush(ctx, r, 0.18, 0.52, 'rgba(255, 118, 118, 0.55)');
      drawEyes(ctx, r, mood, -0.02, 0.3, 0.09, animTime);

      ctx.fillStyle = OUTLINE_COLOR;
      ctx.beginPath();
      ctx.ellipse(0, r * 0.15, r * 0.11, r * 0.08, 0, 0, Math.PI * 2);
      ctx.fill();

      drawCuteMouth(ctx, r, mood, 0.28, 'cat');
      ctx.restore();
    },
  },

  // 4. Star Puff
  {
    id: 'star_puff',
    name: 'Yıldız Puf',
    accent: '#FFB703',
    traceOutline(ctx, r) {
      const spikes = 5;
      const outerR = r * 0.96;
      const innerR = r * 0.54;
      ctx.beginPath();
      for (let i = 0; i < spikes * 2; i++) {
        const rad = i % 2 === 0 ? outerR : innerR;
        const angle = (i * Math.PI) / spikes - Math.PI / 2;
        const nextAngle = ((i + 1) * Math.PI) / spikes - Math.PI / 2;
        const nextRad = (i + 1) % 2 === 0 ? outerR : innerR;
        const x = Math.cos(angle) * rad;
        const y = Math.sin(angle) * rad;
        const nx = Math.cos(nextAngle) * nextRad;
        const ny = Math.sin(nextAngle) * nextRad;
        const mx = (x + nx) / 2;
        const my = (y + ny) / 2;
        if (i === 0) {
          const prevAngle = ((spikes * 2 - 1) * Math.PI) / spikes - Math.PI / 2;
          const px = Math.cos(prevAngle) * innerR;
          const py = Math.sin(prevAngle) * innerR;
          ctx.moveTo((px + x) / 2, (py + y) / 2);
        }
        ctx.quadraticCurveTo(x, y, mx, my);
      }
      ctx.closePath();
    },
    draw(ctx, r, mood = 'normal', animTime = 0) {
      const lw = Math.max(3, r * 0.075);
      ctx.save();
      applyAliveSquish(ctx, animTime, 11, 0.045);
      this.traceOutline(ctx, r);
      const grad = ctx.createRadialGradient(-r * 0.2, -r * 0.2, r * 0.1, 0, 0, r);
      grad.addColorStop(0, '#FFF9C4');
      grad.addColorStop(1, '#FFD152');
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.lineWidth = lw;
      ctx.strokeStyle = OUTLINE_COLOR;
      ctx.lineJoin = 'round';
      ctx.stroke();

      drawBlush(ctx, r, 0.14, 0.36, 'rgba(255, 130, 140, 0.65)');
      drawEyes(ctx, r, mood, -0.02, 0.21, 0.085, animTime);
      drawCuteMouth(ctx, r, mood, 0.15, 'smile');
      ctx.restore();
    },
  },

  // 5. Happy Cloud
  {
    id: 'happy_cloud',
    name: 'Pamuk Bulut',
    accent: '#4CC9F0',
    traceOutline(ctx, r) {
      ctx.beginPath();
      ctx.moveTo(-r * 0.62, r * 0.56);
      ctx.bezierCurveTo(-r * 1.06, r * 0.56, -r * 1.06, -r * 0.18, -r * 0.6, -r * 0.24);
      ctx.bezierCurveTo(-r * 0.66, -r * 0.84, r * 0.04, -r * 0.96, r * 0.24, -r * 0.54);
      ctx.bezierCurveTo(r * 0.66, -r * 0.72, r * 0.94, -r * 0.26, r * 0.74, -r * 0.08);
      ctx.bezierCurveTo(r * 1.08, r * 0.04, r * 1.02, r * 0.56, r * 0.6, r * 0.56);
      ctx.closePath();
    },
    draw(ctx, r, mood = 'normal', animTime = 0) {
      const lw = Math.max(3, r * 0.075);
      ctx.save();
      applyAliveSquish(ctx, animTime, 7, 0.045);
      this.traceOutline(ctx, r);
      const grad = ctx.createLinearGradient(0, -r * 0.8, 0, r * 0.6);
      grad.addColorStop(0, '#FFFFFF');
      grad.addColorStop(1, '#DCF5FF');
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.lineWidth = lw;
      ctx.strokeStyle = OUTLINE_COLOR;
      ctx.lineJoin = 'round';
      ctx.stroke();

      drawBlush(ctx, r, 0.2, 0.42, 'rgba(255, 140, 175, 0.62)');
      drawEyes(ctx, r, mood, 0.04, 0.25, 0.088, animTime);
      drawCuteMouth(ctx, r, mood, 0.22, 'smile');
      ctx.restore();
    },
  },

  // 6. Strawberry Frog
  {
    id: 'berry_frog',
    name: 'Çilek Kurbağa',
    accent: '#4CD97B',
    traceOutline(ctx, r) {
      ctx.beginPath();
      ctx.moveTo(-r * 0.78, -r * 0.1);
      ctx.arc(-r * 0.44, -r * 0.46, r * 0.34, Math.PI * 0.82, Math.PI * 1.92);
      ctx.quadraticCurveTo(0, -r * 0.48, r * 0.12, -r * 0.52);
      ctx.arc(r * 0.44, -r * 0.46, r * 0.34, Math.PI * 1.08, Math.PI * 0.18);
      ctx.bezierCurveTo(r * 1.08, r * 0.12, r * 0.92, r * 0.76, 0, r * 0.76);
      ctx.bezierCurveTo(-r * 0.92, r * 0.76, -r * 1.08, r * 0.12, -r * 0.78, -r * 0.1);
      ctx.closePath();
    },
    draw(ctx, r, mood = 'normal', animTime = 0) {
      const lw = Math.max(3, r * 0.075);
      ctx.save();
      applyAliveSquish(ctx, animTime, 9.5, 0.05);
      this.traceOutline(ctx, r);
      ctx.fillStyle = '#8BE78B';
      ctx.fill();
      ctx.lineWidth = lw;
      ctx.strokeStyle = OUTLINE_COLOR;
      ctx.lineJoin = 'round';
      ctx.stroke();

      ctx.fillStyle = '#E4FFD8';
      ctx.beginPath();
      ctx.ellipse(0, r * 0.44, r * 0.55, r * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      [-1, 1].forEach((dir) => {
        ctx.beginPath();
        ctx.arc(dir * r * 0.44, -r * 0.44, r * 0.21, 0, Math.PI * 2);
        ctx.fill();
      });

      drawEyes(ctx, r, mood, -0.44, 0.44, 0.1, animTime);
      drawBlush(ctx, r, 0.12, 0.54, 'rgba(255, 130, 155, 0.7)');
      drawCuteMouth(ctx, r, mood, 0.12, 'smile');
      ctx.restore();
    },
  },

  // 7. Cute Toastie
  {
    id: 'toastie',
    name: 'Tostik',
    accent: '#F4A261',
    traceOutline(ctx, r) {
      ctx.beginPath();
      ctx.moveTo(-r * 0.66, r * 0.76);
      ctx.lineTo(-r * 0.66, -r * 0.18);
      ctx.bezierCurveTo(-r * 0.94, -r * 0.58, -r * 0.48, -r * 0.94, 0, -r * 0.82);
      ctx.bezierCurveTo(r * 0.48, -r * 0.94, r * 0.94, -r * 0.58, r * 0.66, -r * 0.18);
      ctx.lineTo(r * 0.66, r * 0.76);
      ctx.quadraticCurveTo(r * 0.66, r * 0.88, r * 0.5, r * 0.88);
      ctx.lineTo(-r * 0.5, r * 0.88);
      ctx.quadraticCurveTo(-r * 0.66, r * 0.88, -r * 0.66, r * 0.76);
      ctx.closePath();
    },
    draw(ctx, r, mood = 'normal', animTime = 0) {
      const lw = Math.max(3, r * 0.075);
      ctx.save();
      applyAliveSquish(ctx, animTime, 8.5, 0.04);
      this.traceOutline(ctx, r);
      ctx.fillStyle = '#D98E4E';
      ctx.fill();
      ctx.lineWidth = lw;
      ctx.strokeStyle = OUTLINE_COLOR;
      ctx.lineJoin = 'round';
      ctx.stroke();

      ctx.save();
      ctx.scale(0.84, 0.84);
      this.traceOutline(ctx, r);
      ctx.fillStyle = '#FFF2D6';
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.translate(0, -r * 0.44);
      ctx.rotate(-0.08 + Math.sin(animTime * 9) * 0.07);
      ctx.fillStyle = '#FFE45E';
      ctx.strokeStyle = OUTLINE_COLOR;
      ctx.lineWidth = Math.max(2, r * 0.045);
      ctx.beginPath();
      ctx.roundRect(-r * 0.18, -r * 0.14, r * 0.36, r * 0.28, r * 0.07);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      drawBlush(ctx, r, 0.24, 0.38);
      drawEyes(ctx, r, mood, 0.08, 0.24, 0.088, animTime);
      drawCuteMouth(ctx, r, mood, 0.25, 'smile');
      ctx.restore();
    },
  },

  // 8. Boba Cup
  {
    id: 'boba_cup',
    name: 'Boba Bebek',
    accent: '#E07A5F',
    traceOutline(ctx, r) {
      ctx.beginPath();
      ctx.moveTo(-r * 0.12, -r * 0.52);
      ctx.lineTo(-r * 0.05, -r * 0.96);
      ctx.lineTo(r * 0.18, -r * 0.94);
      ctx.lineTo(r * 0.12, -r * 0.52);
      ctx.lineTo(r * 0.64, -r * 0.52);
      ctx.quadraticCurveTo(r * 0.72, -r * 0.52, r * 0.7, -r * 0.36);
      ctx.lineTo(r * 0.52, r * 0.78);
      ctx.quadraticCurveTo(r * 0.48, r * 0.9, r * 0.32, r * 0.9);
      ctx.lineTo(-r * 0.32, r * 0.9);
      ctx.quadraticCurveTo(-r * 0.48, r * 0.9, -r * 0.52, r * 0.78);
      ctx.lineTo(-r * 0.7, -r * 0.36);
      ctx.quadraticCurveTo(-r * 0.72, -r * 0.52, -r * 0.64, -r * 0.52);
      ctx.closePath();
    },
    draw(ctx, r, mood = 'normal', animTime = 0) {
      const lw = Math.max(3, r * 0.075);
      ctx.save();
      applyAliveSquish(ctx, animTime, 9, 0.04);
      this.traceOutline(ctx, r);
      ctx.fillStyle = '#F7D7B5';
      ctx.fill();

      ctx.save();
      ctx.clip();
      ctx.fillStyle = '#FFF9F0';
      ctx.fillRect(-r, -r * 0.54, r * 2, r * 0.32);
      ctx.fillStyle = '#FF7EB3';
      ctx.fillRect(-r * 0.2, -r * 1.0, r * 0.45, r * 0.52);
      ctx.fillStyle = '#4A2E4B';
      const pearls = [
        [-0.28, 0.74], [-0.08, 0.78], [0.12, 0.75], [0.3, 0.72],
        [-0.18, 0.6], [0.04, 0.62], [0.22, 0.58],
      ];
      pearls.forEach(([px, py], idx) => {
        const bob = Math.sin(animTime * 8 + idx) * r * 0.025;
        ctx.beginPath();
        ctx.arc(r * px, r * py + bob, r * 0.085, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();

      this.traceOutline(ctx, r);
      ctx.lineWidth = lw;
      ctx.strokeStyle = OUTLINE_COLOR;
      ctx.lineJoin = 'round';
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-r * 0.66, -r * 0.36);
      ctx.lineTo(r * 0.66, -r * 0.36);
      ctx.lineWidth = Math.max(2, r * 0.05);
      ctx.stroke();

      drawBlush(ctx, r, 0.22, 0.36);
      drawEyes(ctx, r, mood, 0.08, 0.22, 0.085, animTime);
      drawCuteMouth(ctx, r, mood, 0.24, 'smile');
      ctx.restore();
    },
  },
];

// Bonus Heart Character
export const BONUS_CHARACTER = {
  id: 'golden_mochi',
  name: 'Altın Mochi',
  accent: '#FFD166',
  isBonus: true,
  traceOutline(ctx, r) {
    ctx.beginPath();
    ctx.moveTo(-r * 0.34, -r * 0.56);
    ctx.lineTo(-r * 0.42, -r * 0.94);
    ctx.lineTo(-r * 0.14, -r * 0.76);
    ctx.lineTo(0, -r * 1.0);
    ctx.lineTo(r * 0.14, -r * 0.76);
    ctx.lineTo(r * 0.42, -r * 0.94);
    ctx.lineTo(r * 0.34, -r * 0.56);
    ctx.bezierCurveTo(r * 1.05, -r * 0.35, r * 1.02, r * 0.84, 0, r * 0.84);
    ctx.bezierCurveTo(-r * 1.02, r * 0.84, -r * 1.05, -r * 0.35, -r * 0.34, -r * 0.56);
    ctx.closePath();
  },
  draw(ctx, r, mood = 'normal', animTime = 0) {
    const lw = Math.max(3, r * 0.075);
    ctx.save();
    applyAliveSquish(ctx, animTime, 11, 0.055);
    this.traceOutline(ctx, r);
    const grad = ctx.createRadialGradient(-r * 0.2, -r * 0.1, r * 0.1, 0, r * 0.1, r);
    grad.addColorStop(0, '#FFF8C9');
    grad.addColorStop(0.65, '#FFD966');
    grad.addColorStop(1, '#FFA94D');
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.lineWidth = lw;
    ctx.strokeStyle = OUTLINE_COLOR;
    ctx.lineJoin = 'round';
    ctx.stroke();

    ctx.fillStyle = '#FF5D8F';
    ctx.beginPath();
    ctx.arc(0, -r * 0.7, r * 0.08, 0, Math.PI * 2);
    ctx.fill();

    drawBlush(ctx, r, 0.24, 0.46, 'rgba(255, 110, 140, 0.75)');
    drawEyes(ctx, r, mood, 0.06, 0.28, 0.095, animTime);
    drawCuteMouth(ctx, r, mood, 0.24, 'cat');
    ctx.restore();
  },
};

// NEW: Mischievous Bomb Puff (DON'T TAP! Trap!)
export const BOMB_CHARACTER = {
  id: 'bomb_puff',
  name: 'Bomba Puf',
  accent: '#E63946',
  isBomb: true,
  traceOutline(ctx, r) {
    // Round bomb with fuse cap on top
    ctx.beginPath();
    ctx.arc(0, r * 0.06, r * 0.82, 0, Math.PI * 2);
    ctx.closePath();
  },
  draw(ctx, r, mood = 'angry', animTime = 0) {
    const lw = Math.max(3, r * 0.075);
    ctx.save();
    // Pulsing danger wobble!
    const pulse = 1 + Math.sin(animTime * 22) * 0.05;
    ctx.scale(pulse, pulse);

    // Fuse stem + animated fiery spark!
    ctx.strokeStyle = OUTLINE_COLOR;
    ctx.lineWidth = Math.max(3, r * 0.09);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.74);
    ctx.quadraticCurveTo(r * 0.18, -r * 1.05, r * 0.36, -r * 0.96);
    ctx.stroke();

    // Animated flame spark at tip of fuse
    const sparkR = r * (0.18 + Math.sin(animTime * 35) * 0.06);
    ctx.fillStyle = '#FF4D4D';
    ctx.beginPath();
    ctx.arc(r * 0.38, -r * 0.96, sparkR, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFE45E';
    ctx.beginPath();
    ctx.arc(r * 0.38, -r * 0.96, sparkR * 0.55, 0, Math.PI * 2);
    ctx.fill();

    // Fuse cap
    ctx.fillStyle = '#6D597A';
    ctx.strokeStyle = OUTLINE_COLOR;
    ctx.lineWidth = lw * 0.8;
    ctx.beginPath();
    ctx.roundRect(-r * 0.22, -r * 0.84, r * 0.44, r * 0.2, r * 0.06);
    ctx.fill();
    ctx.stroke();

    // Bomb body (dark plum-crimson gradient)
    this.traceOutline(ctx, r);
    const grad = ctx.createRadialGradient(-r * 0.25, -r * 0.15, r * 0.1, 0, r * 0.06, r * 0.88);
    grad.addColorStop(0, '#59416B');
    grad.addColorStop(0.7, '#352245');
    grad.addColorStop(1, '#241530');
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.lineWidth = lw;
    ctx.strokeStyle = '#FF4D6D';
    ctx.stroke();

    // Danger shine
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.32, -r * 0.25, r * 0.16, r * 0.09, -0.5, 0, Math.PI * 2);
    ctx.fill();

    drawEyes(ctx, r, mood === 'dizzy' ? 'dizzy' : 'angry', 0.06, 0.28, 0.11, animTime);

    // Cheeky zig-zag grin
    ctx.strokeStyle = '#FFE45E';
    ctx.lineWidth = Math.max(2.5, r * 0.055);
    ctx.beginPath();
    ctx.moveTo(-r * 0.24, r * 0.34);
    ctx.lineTo(-r * 0.12, r * 0.26);
    ctx.lineTo(0, r * 0.36);
    ctx.lineTo(r * 0.12, r * 0.26);
    ctx.lineTo(r * 0.24, r * 0.34);
    ctx.stroke();
    ctx.restore();
  },
};

// NEW: Giant Boss Mochi (RAPID TAP / MASH BOSS!)
export const BOSS_CHARACTER = {
  id: 'boss_king',
  name: 'Kral Mochi',
  accent: '#9B5DE5',
  isBoss: true,
  traceOutline(ctx, r) {
    ctx.beginPath();
    ctx.moveTo(-r * 0.42, -r * 0.56);
    ctx.lineTo(-r * 0.52, -r * 1.02);
    ctx.lineTo(-r * 0.18, -r * 0.78);
    ctx.lineTo(0, -r * 1.08);
    ctx.lineTo(r * 0.18, -r * 0.78);
    ctx.lineTo(r * 0.52, -r * 1.02);
    ctx.lineTo(r * 0.42, -r * 0.56);
    ctx.bezierCurveTo(r * 1.12, -r * 0.3, r * 1.08, r * 0.88, 0, r * 0.88);
    ctx.bezierCurveTo(-r * 1.08, r * 0.88, -r * 1.12, -r * 0.3, -r * 0.42, -r * 0.56);
    ctx.closePath();
  },
  draw(ctx, r, mood = 'normal', animTime = 0) {
    const lw = Math.max(3.5, r * 0.075);
    ctx.save();
    applyAliveSquish(ctx, animTime, 14, 0.06);
    this.traceOutline(ctx, r);
    const grad = ctx.createRadialGradient(-r * 0.2, -r * 0.1, r * 0.1, 0, r * 0.1, r * 1.1);
    grad.addColorStop(0, '#E8C5FF');
    grad.addColorStop(0.65, '#B57BFF');
    grad.addColorStop(1, '#7B2CBF');
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.lineWidth = lw;
    ctx.strokeStyle = OUTLINE_COLOR;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Golden crown gems
    ctx.fillStyle = '#FFE45E';
    [-0.22, 0, 0.22].forEach((gx) => {
      ctx.beginPath();
      ctx.arc(r * gx, -r * 0.68, r * 0.075, 0, Math.PI * 2);
      ctx.fill();
    });

    drawBlush(ctx, r, 0.26, 0.48, 'rgba(255, 130, 175, 0.7)');
    drawEyes(ctx, r, mood, 0.06, 0.28, 0.105, animTime);
    drawCuteMouth(ctx, r, mood, 0.26, 'cat');
    ctx.restore();
  },
};
