import { EnemyArt } from "./enemy-art.js";

const WIDTH = 640;
const HEIGHT = 360;
const FLOOR = 303;
const BEAMS = {
  0: ["#17283d", "#577780", "#d29476", "#ffd0a0"],
  2: ["#203441", "#5e8380", "#a38e70", "#fbd0a0"],
  3: ["#1b2339", "#4a5e77", "#9a7785", "#ffc49a"],
};
const PULSE = ["#a1f9df", "#8deafa", "#ffe4a3", "#e6b5ff"];

function loadSprite(path) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Gagal memuat sprite " + path.split("/").at(-1)));
    image.src = new URL(path, import.meta.url).href;
  });
}

export async function loadSprites(roster) {
  const names = ["gear1", "gear2", "gear3", "heli0", "heli1", "medkit", "civilian0", "civilian1",
    "weapon0", "weapon1", "weapon2", "weapon3"];
  const [characters, equipment] = await Promise.all([
    Promise.all(roster.map((name) => loadSprite("../assets/characters/" + name.toLowerCase() + ".png"))),
    Promise.all(names.map((name) => loadSprite("../assets/props/" + name + ".png"))),
  ]);
  return { characters, props: Object.fromEntries(names.map((name, index) => [name, equipment[index]])) };
}

export function drawPortrait(canvas, sheet, column = 0) {
  const context = canvas.getContext("2d");
  context.imageSmoothingEnabled = false;
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.drawImage(sheet, 128 * column, 0, 128, 128, 0, 0, canvas.width, canvas.height);
}

const rgba = (color) => color.slice(1).match(/.{2}/g).map((channel) => parseInt(channel, 16));
const blend = (a, b, fraction) => "rgb(" + a.map((value, i) =>
  Math.round((value + (b[i] - value) * fraction) / 4) * 4).join(",") + ")";
const wrap = (value, size) => (value % size + size) % size;
const visible = (x, camera, extra = 55) => x > camera - extra && x < camera + WIDTH + extra;

export function createView(canvas, sprites) {
  const context = canvas.getContext("2d", { alpha: false });
  context.imageSmoothingEnabled = false;
  const motes = [];
  let tremor = 0;

  function rect(x, y, width, height, color) {
    context.fillStyle = color;
    context.fillRect(Math.round(x), Math.round(y), Math.ceil(width), Math.ceil(height));
  }

  function polygon(color, points) {
    context.fillStyle = color;
    context.beginPath();
    context.moveTo(...points[0]);
    for (const point of points.slice(1)) context.lineTo(...point);
    context.closePath();
    context.fill();
  }

  function label(message, x, y, size = 11, color = "#f9e7c3") {
    context.fillStyle = color;
    context.font = "800 " + size + "px monospace";
    context.textAlign = "center";
    context.fillText(message, Math.round(x), Math.round(y));
  }

  function card(x, y, width, height, color = "#bfac86") {
    rect(x, y, width, height, "#16222b");
    rect(x + 1, y + 1, width - 2, 1, color);
    rect(x + 1, y + height - 2, width - 2, 1, "#58666a");
  }

  function prop(name, x, y, width, height, flip = 1) {
    context.save();
    context.translate(Math.round(x), Math.round(y));
    context.scale(flip, 1);
    context.drawImage(sprites.props[name], Math.round(-width / 2), Math.round(-height / 2), width, height);
    context.restore();
  }

  function sky(theme, camera, clock) {
    const [upper, middle, lower, sun] = BEAMS[theme] ?? BEAMS[0];
    const a = rgba(upper), b = rgba(middle), c = rgba(lower);
    for (let y = 0; y < FLOOR; y += 5) {
      const t = y / FLOOR;
      rect(0, y, WIDTH, 5, t < 0.58 ? blend(a, b, t / 0.58) : blend(b, c, (t - 0.58) / 0.42));
    }
    const sunX = 498 - camera * 0.023;
    for (let y = -34; y <= 34; y += 2) {
      const width = Math.floor(Math.sqrt(Math.max(0, 36 * 36 - y * y)));
      rect(sunX - width, 102 + y, 2 * width, 2, sun);
    }
    for (let i = 0; i < 8; i++) {
      const x = wrap(i * 112 - camera * 0.038 + clock * 2, 825) - 80;
      const y = 39 + (i * 23) % 135;
      rect(x, y, 32 + (i % 4) * 13, 2, "#a8a6a87e");
      rect(x + 22, y + 5, 40, 1, "#dfbb9a68");
    }
    for (let i = -1; i < 8; i++) {
      const x = i * 138 - wrap(camera * 0.14, 138);
      polygon("#445964", [[x, 240], [x + 26, 200], [x + 57, 170 - (i % 3) * 8],
        [x + 88, 198], [x + 114, 174], [x + 157, 224], [x + 172, 267], [x, 267]]);
    }

    for (let i = -1; i < 6; i++) {
      const x = i * 188 - wrap(camera * 0.27, 188);
      const y = 232 - (i % 3 + 1) * 13;
      const paint = theme === 3 ? "#3d485c" : "#354954";
      rect(x - 16, y + 28, 116, 38, paint);
      if (theme === 3) {
        rect(x + 25, y - 57, 21, 104, "#3f4a65");
        rect(x + 19, y - 60, 33, 5, "#6c737e");
        rect(x + 35, y - 89, 3, 29, "#626d7c");
        if (Math.floor(clock * 2 + i) % 2 === 0) rect(x + 34, y - 91, 5, 3, "#e9a682");
      } else {
        polygon(paint, [[x - 24, y + 32], [x + 3, y + 8], [x + 80, y + 8],
          [x + 108, y + 29], [x + 96, y + 42], [x - 12, y + 42]]);
        rect(x + 21, y - 28, 5, 63, "#344854");
        rect(x + 9, y - 28, 78, 5, "#344854");
        rect(x + 75, y - 25, 2, 34, "#64707b");
        rect(x + 70, y + 8, 12, 3, "#566273");
      }
      for (let j = 0; j < 6; j++) {
        rect(x + j * 14 - 3, y + 35, 7, 3, (j + i) % 3 ? "#73827b" : "#bb9676");
      }
    }
    rect(0, 258, WIDTH, 48, theme === 3 ? "#2e4159" : "#3b5661");
    for (let i = 0; i < 33; i++) {
      const x = wrap(i * 57 + (i % 3 + 1) * Math.floor(clock * 5) - camera * 0.45, 710) - 36;
      rect(x, 261 + i * 7 % 42, 9 + i % 5 * 7, i % 9 ? 1 : 2, i % 4 ? "#688383" : "#c6a78a");
    }
  }

  function crate(x, y, width, height, theme) {
    const color = theme === 2 ? "#606e5b" : theme === 3 ? "#6a6478" : "#837765";
    rect(x, y, width, height, "#192a32");
    rect(x + 2, y + 3, width - 4, height - 7, color);
    rect(x + 2, y + 2, width - 4, 3, "#bfb093");
    rect(x + 3, y + height - 7, width - 6, 2, "#3b4c4a");
    for (let rib = 9; rib < width - 5; rib += 12) {
      rect(x + rib, y + 8, 2, Math.max(2, height - 17), "#465755");
      rect(x + rib + 2, y + 8, 1, Math.max(2, height - 17), "#cbbb8c45");
    }
    for (let bolt = 6; bolt < width - 4; bolt += 20) {
      rect(x + bolt, y + 7, 2, 2, "#f3d2a1");
    }
  }

  function terrain(stage, camera, clock) {
    for (let k = Math.floor(camera / 150); k <= Math.floor((camera + WIDTH) / 150); k++) {
      const x = k * 150 - camera;
      rect(x + 1, 270, 149, 4, "#9d9f8f");
      rect(x + 1, 281, 149, 3, "#58676b");
      rect(x + 5, 272, 4, 31, "#384b53");
      rect(x + 143, 272, 4, 31, "#34444d");
    }
    for (const [x, width, height] of stage.platforms) {
      if (visible(x + width / 2, camera, width / 2 + 10)) crate(x - camera, height, width, FLOOR - height, stage.theme);
    }
    for (const [x, text] of stage.signs) {
      if (!visible(x, camera)) continue;
      const screenX = x - camera;
      rect(screenX - 1, FLOOR - 51, 3, 52, "#8b9890");
      card(screenX - 37, FLOOR - 61, 74, 19);
      label(text, screenX, FLOOR - 48, 9);
    }
    for (let x = 414; x < stage.end; x += 441) {
      if (!visible(x, camera, 70)) continue;
      const lamp = x - camera;
      rect(lamp, 174, 4, FLOOR - 173, "#49585d");
      rect(lamp, 174, 36, 3, "#596a6c");
      rect(lamp + 28, 177, 11, 3, "#ffcf90");
      polygon("#ffe19b16", [[lamp + 28, 180], [lamp + 39, 180], [lamp + 83, 303], [lamp - 19, 303]]);
    }
    const base = stage.theme === 2 ? "#303e38" : stage.theme === 3 ? "#2c2c3b" : "#3a3330";
    rect(0, FLOOR, WIDTH, HEIGHT - FLOOR, base);
    rect(0, FLOOR, WIDTH, 2, "#f1c990");
    rect(0, FLOOR + 7, WIDTH, 2, "#927b61");
    rect(0, FLOOR + 24, WIDTH, 3, "#252b2c");
    for (let x = -wrap(camera, 40); x < WIDTH; x += 40) {
      polygon("#bd9d68", [[x, FLOOR + 10], [x + 14, FLOOR + 10], [x + 8, FLOOR + 15], [x - 6, FLOOR + 15]]);
      rect(x + 17, FLOOR + 34, 17, 12, "#20292b");
      for (let j = 0; j < 3; j++) rect(x + 19 + j * 5, FLOOR + 35, 1, 9, "#7e8881");
      rect(x + 35, FLOOR + 28, 2, 29, "#535555");
      rect(x + 34, FLOOR + 31, 4, 2, "#a69a7f");
    }
    rect(0, HEIGHT - 4, WIDTH, 4, "#182429");
    if (stage.theme === 3 && Math.floor(clock * 3) % 2) rect(0, HEIGHT - 5, WIDTH, 1, "#8c6659");
  }

  function worldObjects(stage, frame, camera, elapsed, exitTime) {
    const player = frame.player;
    for (const relay of frame.relays) {
      if (!visible(relay.x, camera)) continue;
      const x = relay.x - camera;
      const y = relay.y - 24;
      const color = relay.active ? "#a1edcb" : "#f9c27c";
      rect(x - 8, y + 9, 16, 15, "#526367");
      card(x - 15, y - 16, 30, 31, color);
      rect(x - 8, y - 8, 16, 10, color);
      rect(x - 4, y - 6, 8, 2, "#233339");
      if (!relay.active) label(Math.abs(player.x - relay.x) < 50 ? "E · AKTIFKAN" : "PANEL", x, y - 22, 9, color);
    }
    for (const crew of frame.crew) {
      if (!visible(crew.x, camera)) continue;
      const x = crew.x - camera;
      if (crew.active) {
        rect(x - 9, crew.y - 5, 18, 2, "#a2dfb3");
        continue;
      }
      prop("civilian" + (Math.floor(elapsed * 5) % 2), x, crew.y - 26, 36, 47);
      if ((player.x - crew.x) ** 2 < 51 ** 2 && Math.abs(player.y - crew.y) < 46) {
        card(x - 37, crew.y - 69, 74, 16, "#b0d3a8");
        label("E · TOLONG", x, crew.y - 58, 9, "#dcf3bd");
      } else {
        label("!", x, crew.y - 52 - Math.round(2 * Math.sin(elapsed * 6)), 14, "#ffd6a2");
      }
    }
    for (const pickup of frame.pickups) {
      if (pickup.taken || !visible(pickup.x, camera, 25)) continue;
      const x = pickup.x - camera;
      const y = pickup.y + Math.round(2.7 * Math.sin(elapsed * 5 + pickup.x));
      rect(x - 14, y + 10, 28, 1, "#b1c8a9");
      prop(pickup.kind === 0 ? "medkit" : "gear" + pickup.kind, x, y, 30, 24);
    }
    const pad = stage.end - 82;
    if (visible(pad, camera, 110)) {
      const x = pad - camera;
      const clr = frame.canExtract ? "#ceffc1" : "#ffd1a3";
      const y = 145 + 5 * Math.sin(elapsed * 3) - exitTime * 67;
      prop("heli" + (Math.floor(elapsed * 16) % 2), x + exitTime * 46, y, 160, 82);
      rect(x - 28, FLOOR - 5, 56, 3, clr);
      if (frame.canExtract && exitTime < 0.3) {
        rect(x + 4, y + 26, 2, FLOOR - y - 28, "#b4b39a");
        for (let rung = 0; rung < 10; rung++) rect(x - 1, y + 31 + rung * 12, 11, 1, "#afaf94");
      }
      card(x - 52, FLOOR - 40, 104, 16, clr);
      label(frame.canExtract ? "E · EVAKUASI" : "LENGKAPI MISI", x, FLOOR - 29, 9, clr);
    }
  }

  function drawShot(shot, camera, elapsed) {
    if (!visible(shot.x, camera, 60)) return;
    const x = shot.x - camera, y = shot.y;
    if (shot.kind === 4) {
      const color = shot.friendly ? "#a9efc9" : "#ff975f";
      rect(x - 6, y - 3, 13, 7, "#4a3d3f");
      rect(x - 4, y - 2, 8, 4, color);
      EnemyArt.marker(context, shot.targetX - camera, shot.targetY, shot.radius, 0.5 + 0.48 * Math.sin(elapsed * 22));
      return;
    }
    context.save();
    context.translate(Math.round(x), Math.round(y));
    context.rotate(Math.atan2(shot.vy, shot.vx));
    rect(-9, -2, shot.friendly ? 17 : 12, 4, shot.friendly ? PULSE[shot.kind] : "#ff9364");
    rect(-1, -1, 7, 2, "#fff1c0");
    context.restore();
  }

  function actor(frame, camera, exitTime) {
    const p = frame.player;
    if (exitTime > 0.35 || (p.inv > 0 && p.hurt <= 0 && Math.floor(p.inv * 22) % 2)) return;
    const row = p.hurt > 0 ? 5 : p.swing > 0 ? 4 : p.assist > 0 ? 1
      : !p.ground ? 3 : Math.abs(p.vx) > 18 ? 2 : p.shotAnim > 0 ? 1 : 0;
    const column = row === 4 ? Math.min(3, Math.floor((0.29 - p.swing) * 15))
      : row === 3 ? (p.vy < -80 ? 1 : p.vy > 60 ? 2 : 0)
      : Math.floor(p.animation * (row === 2 ? 13 : 6)) % 4;
    const x = p.x - camera;
    const width = 79, height = p.duck ? 62 : 79;
    rect(x - 16, p.y - 2, 31, 3, "#151f25");
    context.save();
    context.translate(Math.round(x), Math.round(p.y));
    context.scale(p.dir, 1);
    context.drawImage(sprites.characters[frame.hero], 128 * column, 128 * row, 128, 128,
      Math.round(-width / 2), Math.round(-height * 0.94), width, height);
    context.restore();
    if (p.shotAnim > 0) {
      const y = p.y - (p.duck ? 18 : 31);
      context.save();
      context.translate(Math.round(x), Math.round(y));
      context.rotate(p.angle);
      if (Math.cos(p.angle) < 0) context.scale(1, -1);
      const recoil = p.shotAnim > 0.105 ? 3 : 0;
      prop("weapon" + p.shotGear, 17 - recoil, 0, 34, 18);
      if (p.shotAnim > 0.102) {
        polygon("#ffe7a5", [[24, 0], [30, -7], [39, 0], [30, 6]]);
        rect(27, -2, 10, 4, "#fff9df");
      }
      context.restore();
    }
  }

  function addEvents(events) {
    for (const event of events) {
      const rescue = event.kind === "rescue" || event.kind === "relay";
      const heavy = event.kind === "blast" || event.kind === "wreck";
      const spark = event.kind === "spark" || event.kind === "strike";
      if (!rescue && !heavy && !spark && event.kind !== "damage" && event.kind !== "pickup") continue;
      if (heavy || event.kind === "damage") tremor = Math.max(tremor, event.variant ? 6 : 3);
      const palette = rescue || event.kind === "pickup"
        ? ["#c2ffad", "#eaf5b9", "#6ddcbf"]
        : ["#ffd892", "#fca272", "#f9edc7", "#b79183"];
      const number = heavy ? (event.variant ? 43 : 26) : rescue ? 19 : 8;
      for (let i = 0; i < number; i++) {
        const angle = Math.random() * Math.PI * 2;
        const velocity = 36 + Math.random() * (heavy ? 198 : 92);
        motes.push({ x: event.x, y: event.y,
          vx: Math.cos(angle) * velocity, vy: Math.sin(angle) * velocity - 28,
          life: 0.20 + Math.random() * 0.40, size: 2 + (i % 4 === 0 ? 2 : 0),
          color: palette[i % palette.length], text: "",
        });
      }
      if (rescue) motes.push({ x: event.x, y: event.y - 10, vx: 0, vy: -37,
        life: 0.92, size: 0, color: "#dbf8a9", text: event.kind === "rescue" ? "+500" : "+300" });
    }
  }

  function draw(stage, frame, clock, delta, exitTime = 0) {
    tremor = Math.max(0, tremor - delta * 19);
    const jitter = tremor ? Math.round(Math.sin(clock * 131) * tremor) : 0;
    const camera = frame ? Math.max(0, frame.camera + jitter) : 35 + 32 * Math.sin(clock * 0.27);
    sky(stage.theme, camera, clock);
    terrain(stage, camera, clock);
    if (!frame) return;
    worldObjects(stage, frame, camera, clock, exitTime);
    for (const enemy of frame.enemies) {
      if (visible(enemy.x, camera, 95)) EnemyArt.draw(context, enemy, camera);
    }
    for (const shot of frame.shots) drawShot(shot, camera, clock);
    actor(frame, camera, exitTime);
    for (let index = motes.length - 1; index >= 0; index--) {
      const mote = motes[index];
      mote.life -= delta;
      if (mote.life <= 0) {
        motes.splice(index, 1);
        continue;
      }
      mote.x += mote.vx * delta;
      mote.y += mote.vy * delta;
      if (mote.text) label(mote.text, mote.x - camera, mote.y, 13, mote.color);
      else {
        mote.vy += 215 * delta;
        rect(mote.x - camera, mote.y, mote.size, mote.size, mote.color);
      }
    }
  }

  function reset() {
    motes.length = 0;
    tremor = 0;
  }

  return { draw, addEvents, reset };
}
