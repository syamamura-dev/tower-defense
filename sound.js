"use strict";

// 効果音。音のファイルは使わず、Web Audio でその場で つくる。
window.GardenSound = (() => {
  const Context = window.AudioContext || window.webkitAudioContext;
  let context = null;
  let master = null;
  let enabled = true;
  const last = {};
  try { enabled = localStorage.getItem("garden-sound") !== "off"; } catch { /* 保存できない環境でも あそべる */ }

  function unlock() {
    if (!Context || !enabled) return;
    if (!context) {
      context = new Context();
      master = context.createGain();
      master.gain.value = .5;
      master.connect(context.destination);
    }
    if (context.state === "suspended") context.resume();
  }
  window.addEventListener("pointerdown", unlock, { passive: true });
  window.addEventListener("keydown", unlock);

  function tone(frequency, { at = 0, length = .1, type = "sine", volume = .2, slide = null } = {}) {
    const start = context.currentTime + at;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    if (slide) oscillator.frequency.exponentialRampToValueAtTime(slide, start + length);
    gain.gain.setValueAtTime(.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + .01);
    gain.gain.exponentialRampToValueAtTime(.0001, start + length);
    oscillator.connect(gain).connect(master);
    oscillator.start(start);
    oscillator.stop(start + length + .02);
  }

  function noise({ length = .2, volume = .25, cutoff = 900 } = {}) {
    const buffer = context.createBuffer(1, Math.floor(context.sampleRate * length), context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < data.length; index += 1) data[index] = (Math.random() * 2 - 1) * (1 - index / data.length);
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    source.buffer = buffer;
    filter.type = "lowpass";
    filter.frequency.value = cutoff;
    gain.gain.value = volume;
    source.connect(filter).connect(gain).connect(master);
    source.start();
  }

  const notes = (list, step, options) => list.forEach((frequency, index) => tone(frequency, { at: index * step, ...options }));

  const sounds = {
    tap: () => tone(660, { length: .06, volume: .12 }),
    select: () => notes([523, 784], .07, { length: .1, volume: .14 }),
    no: () => tone(220, { length: .16, type: "square", volume: .06, slide: 150 }),
    "fire-pea": () => tone(880, { length: .05, type: "triangle", volume: .05, slide: 520 }),
    "fire-berry": () => tone(260, { length: .12, volume: .12, slide: 520 }),
    "fire-drop": () => tone(1250, { length: .08, volume: .07, slide: 650 }),
    blast: () => { noise({ length: .22, volume: .3, cutoff: 700 }); tone(140, { length: .16, volume: .14, slide: 70 }); },
    kill: () => notes([784, 1175], .05, { length: .1, volume: .1 }),
    boss: () => notes([523, 659, 784, 1047, 1319], .08, { length: .25, type: "triangle", volume: .16 }),
    leak: () => tone(240, { length: .3, type: "sawtooth", volume: .09, slide: 110 }),
    build: () => notes([523, 659, 784], .06, { length: .12, type: "triangle", volume: .14 }),
    upgrade: () => notes([659, 784, 1047, 1319], .06, { length: .14, type: "triangle", volume: .15 }),
    sell: () => notes([784, 523], .07, { length: .12, volume: .12 }),
    start: () => notes([392, 523, 659], .09, { length: .14, type: "triangle", volume: .14 }),
    clear: () => notes([523, 659, 784, 1047], .09, { length: .18, type: "triangle", volume: .15 }),
    won: () => notes([523, 659, 784, 1047, 784, 1047, 1319], .12, { length: .3, type: "triangle", volume: .17 }),
    lost: () => notes([392, 330, 262, 196], .18, { length: .3, type: "triangle", volume: .14 })
  };

  function play(name) {
    if (!enabled || !context || context.state !== "running" || !sounds[name]) return;
    const now = context.currentTime;
    if (now - (last[name] ?? -1) < .04) return;
    last[name] = now;
    sounds[name]();
  }

  function toggle() {
    enabled = !enabled;
    try { localStorage.setItem("garden-sound", enabled ? "on" : "off"); } catch { /* なにもしない */ }
    if (enabled) unlock();
    return enabled;
  }

  return { play, toggle, names: Object.keys(sounds), state: () => context?.state ?? "none", get enabled() { return enabled; } };
})();
