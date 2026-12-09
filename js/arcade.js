import { createAudio } from "./audio.js";
import { input, loadEngine } from "./engine.js";
import { createView, drawPortrait, loadSprites } from "./view.js";

const byId = (id) => document.getElementById(id);
const canvas = byId("game");
const shell = byId("arcade");
const board = byId("screen");
const lobby = byId("lobby");
const result = byId("result");
const missionChoice = byId("mission");
const keyboard = {
  ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right",
  ArrowUp: "up", KeyW: "up", ArrowDown: "down", KeyS: "down",
  Space: "jump", KeyJ: "fire", KeyK: "strike", KeyE: "help", KeyQ: "equip", KeyL: "bomb",
};
const weaponNames = ["Pulsa", "Pulsa cepat", "Pulsa sebar", "Ion berat"];
const storagePrefix = "ga-excel:" + new URL("../", import.meta.url).pathname;
const touchButtons = [...document.querySelectorAll("[data-input]")];
const healthCells = [];
const pressedKeys = new Set();
const activeTouches = new Map();
const characters = [];

let mode = "loading";
let campaign;
let sprites;
let engine;
let view;
let frame;
let selected = 0;
let missionScore = 0;
let pendingInputs = 0;
let gameAccumulator = 0;
let escapeTime = 0;
let clock = 0;
let flashUntil = 0;
let lastFrame = 0;
let resultAction = null;

function readPreference(key) {
  try { return localStorage.getItem(storagePrefix + ":" + key); } catch { return null; }
}
function writePreference(key, value) {
  try { localStorage.setItem(storagePrefix + ":" + key, value); } catch { /* Play continues in private browsing. */ }
}

let muted = readPreference("muted") === "1";
let record = Number(readPreference("record")) || 0;
const audio = createAudio(!muted);
const showScore = (score) => String(score).padStart(6, "0");
const countActive = (markers) => markers.filter((item) => item.active).length;

function setMode(value) {
  mode = value;
  board.dataset.mode = value;
  const onMission = value !== "lobby" && value !== "loading";
  lobby.hidden = value !== "lobby";
  byId("hud").hidden = !onMission;
  byId("mission-bar").hidden = !onMission;
  byId("touch-controls").hidden = value !== "playing";
  byId("pause-button").disabled = value !== "playing" && value !== "paused";
  byId("pause-button").textContent = value === "paused" ? "Lanjut" : "Jeda";
  result.hidden = value !== "paused" && value !== "result";
  if (!onMission) byId("boss-hud").hidden = true;
  if (value !== "playing") clearInput();
}

function notice(message, duration = 2.2) {
  byId("feedback").textContent = message;
  flashUntil = clock + duration;
}

function syncCharacter(index) {
  selected = (index + campaign.roster.length) % campaign.roster.length;
  for (const [i, option] of characters.entries()) {
    option.setAttribute("aria-pressed", i === selected);
  }
}

function updateMissionChoice() {
  const index = Number(missionChoice.value);
  byId("mission-help").textContent = campaign.stages[index].subtitle;
}

function buildMenu() {
  for (const [index, name] of campaign.roster.entries()) {
    const option = document.createElement("button");
    const portrait = document.createElement("canvas");
    portrait.width = portrait.height = 92;
    portrait.setAttribute("aria-hidden", "true");
    drawPortrait(portrait, sprites.characters[index]);
    option.type = "button";
    option.className = "hero-option";
    option.setAttribute("aria-label", name);
    const number = document.createElement("span");
    number.className = "hero-number";
    number.textContent = index + 1;
    number.setAttribute("aria-hidden", "true");
    const label = document.createElement("span");
    label.textContent = name;
    option.append(number, portrait, label);
    option.addEventListener("click", () => syncCharacter(index));
    option.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      syncCharacter(index + (event.key === "ArrowRight" ? 1 : -1));
      characters[selected].focus();
    });
    characters.push(option);
    byId("roster").append(option);
  }
  for (const [index, stage] of campaign.stages.entries()) {
    const option = document.createElement("option");
    option.value = index;
    option.textContent = String(index + 1).padStart(2, "0") + " · " + stage.title;
    missionChoice.append(option);
  }
  for (let index = 0; index < 5; index++) {
    const cell = document.createElement("i");
    healthCells.push(cell);
    byId("health").append(cell);
  }
  syncCharacter(0);
  updateMissionChoice();
  byId("record-label").textContent = showScore(record);
}

function labelIfChanged(id, text) {
  const node = byId(id);
  if (node.textContent !== text) node.textContent = text;
}

function updateHud() {
  const { player, mission, score, enemies } = frame;
  labelIfChanged("player-label", campaign.roster[frame.hero]);
  byId("health").setAttribute("aria-label", "Energi " + player.hp + " dari 5");
  healthCells.forEach((cell, index) => { cell.dataset.active = player.hp > index; });
  labelIfChanged("weapon-label", weaponNames[player.gear]);
  labelIfChanged("ammo-label", player.gear ? String(player.ammo[player.gear]) : "∞");
  labelIfChanged("bomb-label", String(player.bombs));
  labelIfChanged("rescue-label", countActive(frame.crew) + "/" + frame.crew.length);
  labelIfChanged("relay-label", countActive(frame.relays) + "/" + frame.relays.length);
  labelIfChanged("score-label", showScore(score));
  labelIfChanged("current-mission", campaign.stages[mission].title);
  const boss = enemies.find((enemy) => enemy.type === 9 && enemy.hp > 0 && Math.abs(player.x - enemy.x) < 405);
  byId("boss-hud").hidden = !boss;
  if (boss) {
    const energy = byId("boss-energy");
    energy.setAttribute("aria-valuenow", boss.hp);
    energy.firstElementChild.style.transform = "scaleX(" + boss.hp / boss.maxHp + ")";
  }
}

function startMission(index, score = 0) {
  audio.enable();
  missionScore = score;
  missionChoice.value = index;
  updateMissionChoice();
  frame = engine.start(selected, index, score);
  gameAccumulator = 0;
  escapeTime = 0;
  clearInput();
  setMode("playing");
  view.reset();
  updateHud();
  notice("Selamatkan tim, aktifkan panel, lalu menuju helikopter.", 4.1);
  canvas.focus({ preventScroll: true });
}

function recordRun() {
  if (frame.score > record) {
    record = frame.score;
    writePreference("record", String(record));
    labelIfChanged("record-label", showScore(record));
  }
}

function showResult(kind) {
  const stage = campaign.stages[frame.mission];
  const last = frame.mission === campaign.stages.length - 1;
  setMode(kind === "pause" ? "paused" : "result");
  const primary = byId("result-primary");
  byId("result-kicker").textContent = stage.title;
  if (kind === "pause") {
    byId("result-title").textContent = "Misi dijeda";
    byId("result-message").textContent = "Lanjutkan untuk kembali ke posisi terakhir.";
    primary.textContent = "Lanjut bermain";
    resultAction = resume;
  } else if (kind === "down") {
    recordRun();
    byId("result-title").textContent = "Energi habis";
    byId("result-message").textContent = "Skor " + showScore(frame.score) + " · Tim " + countActive(frame.crew) + "/" + frame.crew.length;
    primary.textContent = "Ulangi misi";
    resultAction = () => startMission(frame.mission, missionScore);
  } else {
    recordRun();
    byId("result-title").textContent = last ? "Evakuasi berhasil" : "Misi selesai";
    byId("result-message").textContent = "Skor " + showScore(frame.score) + " · " + frame.crew.length + " anggota tim selamat.";
    primary.textContent = last ? "Main lagi" : "Misi berikutnya";
    resultAction = () => last ? showLobby() : startMission(frame.mission + 1, frame.score);
  }
  primary.focus({ preventScroll: true });
}

function resume() {
  audio.enable();
  clearInput();
  gameAccumulator = 0;
  setMode("playing");
  canvas.focus({ preventScroll: true });
}

function pause() {
  if (mode === "playing") showResult("pause");
  else if (mode === "paused") resume();
}

function showLobby() {
  frame = undefined;
  view.reset();
  setMode("lobby");
  byId("feedback").textContent = "";
  characters[selected].focus({ preventScroll: true });
}

function clearInput() {
  pendingInputs = 0;
  pressedKeys.clear();
  activeTouches.clear();
  for (const button of touchButtons) button.classList.remove("is-pressed");
}

function heldInputs() {
  let held = 0;
  for (const code of pressedKeys) held |= input[keyboard[code]];
  for (const control of activeTouches.values()) held |= input[control];
  return held;
}

function installInput() {
  window.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const { code } = event;
    if ((code === "Escape" || code === "KeyP") && (mode === "playing" || mode === "paused")) {
      event.preventDefault();
      if (!event.repeat) pause();
      return;
    }
    if (mode === "lobby" && event.target !== missionChoice) {
      const number = /^Digit([1-6])$/.exec(code);
      if (number) {
        event.preventDefault();
        syncCharacter(Number(number[1]) - 1);
      }
      if (code === "Enter" && event.target.tagName !== "BUTTON") {
        event.preventDefault();
        startMission(Number(missionChoice.value));
      }
      return;
    }
    if (mode !== "playing" || !keyboard[code]) return;
    if (event.target instanceof HTMLButtonElement && code === "Space") return;
    event.preventDefault();
    if (!pressedKeys.has(code)) pendingInputs |= input[keyboard[code]];
    pressedKeys.add(code);
  });
  window.addEventListener("keyup", (event) => { pressedKeys.delete(event.code); });

  for (const button of touchButtons) {
    const control = button.dataset.input;
    button.addEventListener("pointerdown", (event) => {
      if (mode !== "playing" || (event.pointerType === "mouse" && event.button !== 0)) return;
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      activeTouches.set(event.pointerId, control);
      pendingInputs |= input[control];
      button.classList.add("is-pressed");
    });
    const release = (event) => {
      activeTouches.delete(event.pointerId);
      if (![...activeTouches.values()].includes(control)) button.classList.remove("is-pressed");
    };
    for (const event of ["pointerup", "pointercancel", "lostpointercapture"]) button.addEventListener(event, release);
    button.addEventListener("click", (event) => {
      if (mode === "playing" && event.detail === 0) pendingInputs |= input[control];
    });
  }
  window.addEventListener("blur", () => {
    clearInput();
    if (mode === "playing") showResult("pause");
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && mode === "playing") showResult("pause");
  });
}

function bindUi() {
  missionChoice.addEventListener("change", updateMissionChoice);
  byId("start-button").addEventListener("click", () => startMission(Number(missionChoice.value)));
  byId("pause-button").addEventListener("click", pause);
  byId("result-primary").addEventListener("click", () => resultAction?.());
  byId("result-menu").addEventListener("click", showLobby);
  result.addEventListener("keydown", (event) => {
    if (event.key !== "Tab") return;
    event.preventDefault();
    const next = document.activeElement === byId("result-primary") ? "result-menu" : "result-primary";
    byId(next).focus();
  });
  const sound = byId("sound-button");
  const syncSound = () => {
    sound.setAttribute("aria-pressed", String(!muted));
    sound.textContent = muted ? "Suara mati" : "Suara nyala";
  };
  syncSound();
  sound.addEventListener("click", () => {
    muted = !muted;
    writePreference("muted", muted ? "1" : "0");
    audio.setEnabled(!muted);
    syncSound();
    if (mode === "playing") canvas.focus({ preventScroll: true });
  });

  const fullscreen = byId("fullscreen-button");
  fullscreen.hidden = !document.fullscreenEnabled;
  fullscreen.addEventListener("click", async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await shell.requestFullscreen();
    } catch {
      if (frame) notice("Layar penuh tidak tersedia di browser ini.");
    }
    if (mode === "playing") canvas.focus({ preventScroll: true });
  });
  document.addEventListener("fullscreenchange", () => {
    fullscreen.setAttribute("aria-label", document.fullscreenElement ? "Keluar layar penuh" : "Layar penuh");
  });
}

function handleEvents(previousExit) {
  view.addEvents(frame.events);
  for (const { kind, variant } of frame.events) {
    audio.event(kind, variant);
    if (kind === "rescue") notice("Anggota tim selamat · +500");
    if (kind === "relay") notice("Panel aktif · +300");
    if (kind === "pickup") notice(variant ? weaponNames[variant] + " diambil" : "Medkit · energi pulih");
    if (kind === "warning") notice("WALI-07 bersiap menyerang.");
  }
  if (!previousExit && frame.canExtract) notice("Jalur terbuka. Tekan E dekat helikopter.", 4.0);
}

function loop(now) {
  const delta = lastFrame ? Math.min(0.1, (now - lastFrame) / 1000) : 0;
  lastFrame = now;
  clock += delta;
  if (flashUntil > 0 && clock >= flashUntil) {
    byId("feedback").textContent = "";
    flashUntil = 0;
  }
  if (mode === "playing") {
    gameAccumulator += delta;
    const steps = Math.min(6, Math.floor(gameAccumulator * 60));
    if (steps) {
      gameAccumulator -= steps / 60;
      const wasReady = frame.canExtract;
      frame = engine.step(steps, heldInputs(), pendingInputs);
      pendingInputs = 0;
      handleEvents(wasReady);
      updateHud();
      if (frame.outcome === "down") showResult("down");
      if (frame.outcome === "cleared") {
        escapeTime = 0;
        setMode("evacuating");
        notice("Tim naik helikopter.");
      }
    }
    audio.music();
  }
  if (mode === "evacuating") {
    escapeTime += delta;
    if (escapeTime >= 0.9) showResult("clear");
  }
  const current = frame?.mission ?? Number(missionChoice.value);
  view.draw(campaign.stages[current], frame, clock, mode === "paused" ? 0 : delta, escapeTime);
  requestAnimationFrame(loop);
}

async function ready() {
  const [response, wasm] = await Promise.all([
    fetch(new URL("../assets/missions.json", import.meta.url)),
    loadEngine(),
  ]);
  if (!response.ok) throw new Error("Data misi tidak ditemukan.");
  campaign = await response.json();
  engine = wasm;
  sprites = await loadSprites(campaign.roster);
  view = createView(canvas, sprites);
  buildMenu();
  installInput();
  bindUi();
  byId("loading").hidden = true;
  setMode("lobby");
  requestAnimationFrame(loop);
}

ready().catch((error) => {
  byId("loading").textContent = error.message + " Periksa semua isi paket sebelum membuka halaman kembali.";
});
