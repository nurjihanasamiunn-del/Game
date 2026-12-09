const MELODY = [0, 0, 196, 0, 233, 0, 196, 175, 0, 0, 220, 0, 196, 0, 147, 175,
  0, 0, 196, 0, 233, 0, 262, 233, 0, 0, 220, 196, 0, 175, 0, 147];
const BASS = [98, 98, 87, 87, 98, 117, 110, 73];

export function createAudio(initiallyEnabled) {
  let context;
  let master;
  let enabled = initiallyEnabled;
  let nextNote = 0;
  let meter = 0;

  function enable() {
    if (!enabled) return;
    try {
      if (!context) {
        const Audio = window.AudioContext ?? window.webkitAudioContext;
        if (!Audio) return;
        context = new Audio();
        master = context.createGain();
        master.gain.value = 0.62;
        master.connect(context.destination);
      }
      if (context.state === "suspended") void context.resume().catch(() => {});
    } catch {
      context = undefined;
    }
  }

  function setEnabled(value) {
    enabled = value;
    if (master) master.gain.value = enabled ? 0.62 : 0;
    if (enabled) enable();
  }

  function tone(hertz, end, duration, volume, shape, offset = 0) {
    if (!enabled || context?.state !== "running") return;
    const time = context.currentTime + offset;
    const sound = context.createOscillator();
    const envelope = context.createGain();
    sound.type = shape;
    sound.frequency.setValueAtTime(hertz, time);
    sound.frequency.exponentialRampToValueAtTime(Math.max(12, end), time + duration);
    envelope.gain.setValueAtTime(volume, time);
    envelope.gain.exponentialRampToValueAtTime(0.001, time + duration);
    sound.connect(envelope);
    envelope.connect(master);
    sound.start(time);
    sound.stop(time + duration + 0.01);
  }

  function event(kind, variant) {
    switch (kind) {
      case "fire": tone(variant === 2 ? 270 : 610 - variant * 78, 145, 0.064, 0.075, "square"); break;
      case "strike": tone(160, 54, 0.096, 0.13, "triangle"); break;
      case "jump": tone(214, 463, 0.072, 0.060, "triangle"); break;
      case "damage": tone(176, 57, 0.14, 0.086, "sawtooth"); break;
      case "pickup": tone(470, 840, 0.14, 0.066, "triangle"); break;
      case "rescue":
      case "relay":
        [392, 494, 587].forEach((note, i) => tone(note, note, 0.13, 0.061, "square", i * 0.064));
        break;
      case "blast":
      case "wreck": tone(variant ? 87 : 132, 32, variant ? 0.27 : 0.16, 0.16, "triangle"); break;
      case "enemy_fire": tone(188, 119, 0.080, 0.042, "triangle"); break;
      case "warning": tone(263, 263, 0.14, 0.068, "sawtooth"); break;
      case "cleared":
        [330, 392, 523, 659].forEach((note, i) => tone(note, note, 0.19, 0.072, "triangle", i * 0.086));
        break;
    }
  }

  function music() {
    if (!enabled || context?.state !== "running") return;
    const now = context.currentTime;
    if (nextNote < now - 0.15) nextNote = now;
    if (now + 0.026 < nextNote) return;
    const wait = Math.max(0, nextNote - now);
    const note = MELODY[meter % MELODY.length];
    if (note) tone(note, note * 0.997, 0.097, 0.041, "square", wait);
    if (meter % 4 === 0) {
      const bass = BASS[Math.floor(meter / 4) % BASS.length];
      tone(bass, bass, 0.24, 0.085, "triangle", wait);
    }
    if (meter % 4 === 2) tone(77, 28, 0.058, 0.061, "triangle", wait);
    meter++;
    nextNote += 0.132;
  }

  return { enable, setEnabled, event, music };
}
