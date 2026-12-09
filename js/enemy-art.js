// Pixel shapes are posed from the enemy's live state rather than a shared animation loop.
export const EnemyArt = (() => {
  const steel = '#141b20';
  const shades = [
    ['#67725b', '#aeb381', '#ffe384'], ['#305b65', '#70a9ac', '#a7fff4'],
    ['#676855', '#b5a87b', '#ffd889'], ['#775049', '#c27959', '#ffcd7a'],
    ['#485963', '#8799a0', '#a5f7d4'], ['#6a514a', '#b98a67', '#ffce80'],
    ['#514966', '#8f80b2', '#f3b9ff'], ['#665844', '#b59b60', '#ffe19a'],
    ['#544f57', '#a29597', '#ffb17b'], ['#473b4e', '#94859a', '#ffcb88']
  ];

  function rect(g, color, x, y, w, h) {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
  }

  function panel(g, x, y, w, h, base, light) {
    rect(g, steel, x, y, w, h);
    rect(g, base, x + 2, y + 2, w - 4, h - 4);
    rect(g, light, x + 2, y + 2, w - 5, 2);
    rect(g, light, x + 2, y + 4, 2, h - 8);
  }

  function tracks(g, x, y, width, e, base, light) {
    panel(g, x, y, width, 13, base, light);
    rect(g, '#272d30', x + 4, y + 5, width - 8, 5);
    const offset = Math.floor(e.travel * 1.4) % 7;
    for (let t = x + 5 + offset; t < x + width - 6; t += 7) {
      rect(g, light, t, y + 6, 3, 3);
    }
  }

  function eye(g, x, y, w, h, light) {
    rect(g, steel, x, y, w, h);
    rect(g, light, x + 2, y + 2, w - 4, h - 4);
    rect(g, '#fff0c6', x + w - 5, y + 2, 2, h - 4);
  }

  function claws(g, e, light) {
    const a = Math.floor(e.travel / 6) % 3 - 1;
    for (let i = 0; i < 3; i++) {
      const x = -22 + 16 * i;
      const step = i % 2 ? -a : a;
      rect(g, steel, x, 8, 8, 15);
      rect(g, light, x + 1 + step * 3, 15 - Math.abs(step), 4, 7);
      rect(g, steel, x - 2 + step * 4, 21 - Math.abs(step), 12, 3);
    }
  }

  function barrel(g, y, kick, base, light) {
    panel(g, 10 - kick, y - 5, 20, 10, base, light);
    rect(g, steel, 26 - kick, y - 6, 6, 12);
    rect(g, light, 28 - kick, y - 3, 3, 6);
  }

  function winged(g, e, base, light, glow, kick, sleek) {
    const flap = Math.round(Math.sin(e.clock * (sleek ? 39 : 31)) * 4);
    const wingY = sleek ? 4 : -10;
    rect(g, steel, -30, wingY - 4 + flap, 24, 10);
    rect(g, light, -28, wingY - 3 + flap, 18, 4);
    rect(g, base, -30, wingY + 3 + flap, 21, 3);
    panel(g, -22, -16, 45, 30, base, light);
    panel(g, -17, -20, 26, 13, base, light);
    rect(g, steel, -16, 11, 12, 7);
    rect(g, glow, -13, 15, 6, 2 + Math.abs(flap));
    eye(g, 3, -10, 16, 10, glow);
    barrel(g, -2, kick, base, light);
  }

  function drawMachine(g, e, base, light, glow, kick) {
    switch (e.type) {
      case 0: {
        const lean = e.state === 'attack' ? 5 : 0;
        claws(g, e, light);
        panel(g, -25 + lean, -9, 47, 26, base, light);
        panel(g, -9 + lean, -19, 30, 20, base, light);
        eye(g, 9 + lean, -13, 11, 9, glow);
        rect(g, steel, 23 + lean, 1, 9 - lean, 8);
        rect(g, light, 24 + lean, 3, 7 - lean, 3);
        break;
      }

      case 1:
        winged(g, e, base, light, glow, kick, false);
        break;

      case 2:
        panel(g, -23, 11, 45, 13, base, light);
        panel(g, -13, -4, 23, 20, base, light);
        panel(g, -20, -18, 36, 24, base, light);
        rect(g, steel, -16, -24, 4, 16);
        eye(g, -8, -13, 17, 10, glow);
        barrel(g, -3, kick, base, light);
        break;

      case 3:
        tracks(g, -30, 11, 55, e, base, light);
        panel(g, -24, -10, 43, 26, base, light);
        panel(g, -20, -20, 29, 16, base, light);
        eye(g, -6, -16, 14, 8, glow);
        rect(g, steel, 13, -4, 18, 17);
        for (let j = 0; j < 4; j++) {
          rect(g, j % 2 ? glow : light, 15 + j * 4, -2 + Math.max(0, j - 1) * 2, 3, 12 - j * 2);
        }
        break;

      case 4: {
        const guard = e.guarding;
        claws(g, e, light);
        panel(g, -24, -13, 40, 34, base, light);
        panel(g, -12, -22, 27, 16, base, light);
        eye(g, 0, -18, 13, 8, glow);
        barrel(g, -2, kick, base, light);
        if (e.armor > 0) {
          const y = guard ? -18 : 3;
          panel(g, 15, y, 15, guard ? 38 : 18, '#475b64', light);
          rect(g, glow, 24, y + 4, 2, guard ? e.armor * 9 : 8);
          if (guard) rect(g, '#c9e4da', 18, y + 6, 2, 25);
        }
        break;
      }

      case 5: {
        tracks(g, -28, 11, 54, e, base, light);
        panel(g, -22, -8, 48, 25, base, light);
        panel(g, -23, -18, 22, 15, base, light);
        eye(g, -18, -14, 14, 8, glow);
        const raised = e.state === 'windup' || e.state === 'attack' ? 5 : 0;
        panel(g, 2 - kick, -13 - raised, 21, 16, base, light);
        panel(g, 15 - kick, -20 - raised, 14, 13, base, light);
        rect(g, glow, 21 - kick, -17 - raised, 6, 3);
        break;
      }

      case 6:
        winged(g, e, base, light, glow, kick, true);
        rect(g, '#7b5e95', -28, 11, 18, 3);
        break;

      case 7:
        claws(g, e, light);
        panel(g, -27, -8, 50, 25, base, light);
        panel(g, -26, -20, 21, 16, base, light);
        eye(g, -21, -17, 12, 8, glow);
        panel(g, 12, 6, 19, 13, base, light);
        barrel(g, 12, kick, base, light);
        break;

      case 8:
        tracks(g, -30, 11, 60, e, base, light);
        panel(g, -24, -11, 47, 27, base, light);
        panel(g, -14, -20, 38, 21, base, light);
        eye(g, 0, -16, 18, 9, glow);
        barrel(g, -3, kick, base, light);
        rect(g, '#c8735b', -19, -7, 4, 14);
        rect(g, '#d79667', -12, -7, 3, 14);
        break;

      case 9: {
        tracks(g, -31, 11, 61, e, base, light);
        panel(g, -26, -12, 49, 31, base, light);
        panel(g, -20, -23, 41, 26, base, light);
        panel(g, -29, -16, 17, 22, base, light);
        panel(g, 16, -17, 14, 27, base, light);
        eye(g, -10, -18, 26, 11, glow);
        barrel(g, -3, kick, base, light);
        if (e.phase === 1) {
          panel(g, -18, 2, 34, 8, '#373543', light);
          rect(g, glow, -13, 6, 23, 2);
        } else {
          rect(g, steel, -17, 2, 31, 7);
          rect(g, '#e47162', -13, 4, 9, 3);
          rect(g, glow, 1, 4, 10, 3);
          barrel(g, 13, kick, base, light);
        }
        break;
      }
    }
  }

  function marker(g, x, y, radius, pulse) {
    g.save();
    g.translate(Math.round(x), Math.round(y));
    g.globalAlpha = .56 + pulse * .34;
    rect(g, '#f7a65f', -radius, -3, radius * 2, 3);
    rect(g, '#ffd685', -radius, -8, 2, 7);
    rect(g, '#ffd685', radius - 2, -8, 2, 7);
    for (let k = -4; k <= 4; k += 4) rect(g, '#fff2be', k, -9 + Math.abs(k) / 2, 3, 3);
    g.restore();
  }

  function draw(g, e, cameraX) {
    const wreckTime = e.kind.boss ? .83 : .50;
    if (e.hp <= 0 && e.time >= wreckTime) return;

    const x = Math.round(e.x - cameraX), y = Math.round(e.y);
    const windup = e.state === 'windup';
    const wreck = e.state === 'wreck';
    const breakTime = e.state === 'phaseChange';
    const flinch = e.flash > .08 || (breakTime && Math.floor(e.time * 20) % 2 === 0);
    const [base, light, color] = shades[e.type];
    const glow = windup || e.phase === 2 ? '#ff9e62' : color;
    const kick = Math.round(Math.max(0, e.recoil) * 27);
    const width = e.kind.w, height = e.kind.h;

    if (windup && e.attack.radius) {
      marker(g, e.aimX - cameraX, e.impactY - 2, e.attack.radius, .5 + .5 * Math.sin(e.time * 21));
    }

    g.save();
    if (wreck) g.globalAlpha = Math.max(0, 1 - e.time / wreckTime);
    if (!e.kind.air) {
      rect(g, '#10151c', x - Math.round(width * .41), y + Math.floor(height / 2) - 1, Math.floor(width * .82), 3);
    }
    const bodyShift = wreck ? e.time * 13 : windup && e.attack.charge ? 2 : 0;
    g.translate(x + (flinch ? -e.dir * 2 : 0), y + bodyShift);
    g.scale(e.dir * width / 64, height / 48);
    if (wreck) g.rotate(-e.time * .38);
    drawMachine(g, e, base, flinch ? '#ffeecc' : light, glow, kick);

    if (e.recoil > .075 && e.state === 'attack') {
      const muzzleY = e.attack.lane ? 13 : -3;
      rect(g, '#ffac65', 29, muzzleY - 4, 8, 8);
      rect(g, '#fff4bb', 31, muzzleY - 2, 9, 4);
    }
    g.restore();

    if (e.state === 'alert' || windup) {
      const top = y - Math.floor(height / 2) - 15;
      rect(g, steel, x - 6, top - 1, 12, 13);
      rect(g, windup ? '#ffc770' : '#b9d9cb', x - 1, top + 1, 2, 5);
      rect(g, windup ? '#ffe2a1' : '#b9d9cb', x - 1, top + 8, 2, 2);
      if (windup) {
        rect(g, steel, x - 12, top + 13, 24, 4);
        rect(g, '#f49159', x - 11, top + 14, 22 * Math.min(1, e.time / e.attack.tell), 2);
      }
    }
  }

  return {draw, marker};
})();
