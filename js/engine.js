export const input = Object.freeze({
  left: 1 << 0, right: 1 << 1, up: 1 << 2, down: 1 << 3, jump: 1 << 4,
  fire: 1 << 5, strike: 1 << 6, help: 1 << 7, equip: 1 << 8, bomb: 1 << 9,
});

export async function loadEngine() {
  const response = await fetch(new URL("../wasm/ga_arcade.wasm", import.meta.url));
  if (!response.ok) throw new Error("Modul permainan tidak ditemukan.");
  const { instance } = await WebAssembly.instantiate(await response.arrayBuffer());
  const wasm = instance.exports;
  const decoder = new TextDecoder();

  function snapshot() {
    const bytes = new Uint8Array(wasm.memory.buffer, wasm.frame_pointer(), wasm.frame_length());
    return JSON.parse(decoder.decode(bytes));
  }

  return {
    start(hero, mission, score) {
      wasm.start_game(hero, mission, score);
      return snapshot();
    },
    step(steps, held, pressed) {
      wasm.advance_game(steps, held, pressed);
      return snapshot();
    },
  };
}
