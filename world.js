"use strict";

window.GardenWorld = (() => {
  const width = 960;
  const height = 570;
  const path = [[0, 119], [218, 119], [218, 378], [470, 378], [470, 178], [714, 178], [714, 404], [960, 404]];
  const pads = [[123, 208], [310, 92], [300, 222], [123, 330], [300, 466], [400, 296], [560, 262], [594, 90], [630, 364], [806, 258], [820, 494]];

  // 砲台の役わり
  // マメほう  … 1体ずつ すばやく連射。はやい敵に強いが、かたい敵には弾かれやすい。
  // ベリーほう… 着弾地点をまとめて攻撃し、かたさを無視する。弾がおそく、はやい敵には当てにくい。
  // しずくほう… ダメージは小さいが、敵をおそくして ほかの砲台が当てやすくなる。
  const towers = [
    {
      id: "pea", name: "マメほう", icon: "🌱", role: "れんしゃ", detail: "はやい てきに つよい",
      color: "#477e38", tint: "#dff1c7", shot: "homing", shotSpeed: 560,
      levels: [
        { cost: 50, range: 125, damage: 10, cooldown: .42 },
        { cost: 65, range: 135, damage: 15, cooldown: .38 },
        { cost: 95, range: 145, damage: 21, cooldown: .34 }
      ]
    },
    {
      id: "berry", name: "ベリーほう", icon: "🍓", role: "ばくはつ", detail: "まとめて こうげき・かたい てきに つよい",
      color: "#c64872", tint: "#fadde6", shot: "lob", flight: .7, pierce: true,
      levels: [
        { cost: 75, range: 145, damage: 22, cooldown: 1.3, splash: 50 },
        { cost: 80, range: 155, damage: 34, cooldown: 1.2, splash: 58 },
        { cost: 110, range: 165, damage: 48, cooldown: 1.1, splash: 64 }
      ]
    },
    {
      id: "drop", name: "しずくほう", icon: "💧", role: "あしどめ", detail: "てきを おそくする",
      color: "#347bae", tint: "#dbedf9", shot: "homing", shotSpeed: 430,
      levels: [
        { cost: 60, range: 155, damage: 5, cooldown: .7, slow: .55, slowTime: 1.6, slowArea: 0 },
        { cost: 55, range: 170, damage: 8, cooldown: .62, slow: .45, slowTime: 1.8, slowArea: 42 },
        { cost: 80, range: 185, damage: 12, cooldown: .55, slow: .36, slowTime: 2, slowArea: 62 }
      ]
    }
  ];

  const enemies = {
    blob: { name: "ぷるん", speed: 68, health: 44, armor: 0, reward: 7, harm: 1, color: "#a06ad2", radius: 16 },
    fast: { name: "ぴょん", speed: 130, health: 40, armor: 0, reward: 8, harm: 1, color: "#f08652", radius: 12 },
    big: { name: "かちかち", speed: 44, health: 120, armor: 12, reward: 14, harm: 2, color: "#537bcd", radius: 22 },
    boss: { name: "おやぶん", speed: 34, health: 900, armor: 14, reward: 60, harm: 6, color: "#3f5fa8", radius: 30, boss: true }
  };
  const symbols = { b: "blob", f: "fast", B: "big", X: "boss" };

  // list: 出てくる順（b=ぷるん f=ぴょん B=かちかち X=おやぶん） gap: 出てくる間かく（秒）
  const waves = [
    { list: "bbbbbb", gap: .95 },
    { list: "bbbbbbbbbbb", gap: .5 },
    { list: "fbfbfbfff", gap: .75 },
    { list: "bBbbBbbB", gap: .85 },
    { list: "ffffffffffff", gap: 1.1 },
    { list: "bbbbbbbbbbbbbbbbb", gap: .38 },
    { list: "BfBfBfBfBf", gap: .75 },
    { list: "ffbbffbbBBffbbB", gap: .5 },
    { list: "BBffffffffbbbBBB", gap: .6 },
    { list: "bbffBBffbbXffBB", gap: .6 }
  ];

  const difficulties = [
    { id: "easy", name: "やさしい", icon: "🌱", detail: "はじめてでも あんしん", life: 30, coins: 220, health: .72 },
    { id: "normal", name: "ふつう", icon: "🌻", detail: "くみあわせが だいじ", life: 20, coins: 150, health: 1 },
    { id: "hard", name: "むずかしい", icon: "🔥", detail: "ちからだめし", life: 12, coins: 150, health: 1.25 }
  ];

  const rules = {
    healthGrowth: .17, // ウェーブごとに敵の体力が17%ずつふえる
    waveBonus: wave => 15 + wave * 2,
    sellRate: .6,
    firstSpawn: .4
  };

  let length = 0;
  const segments = path.slice(1).map(([endX, endY], index) => {
    const [x, y] = path[index];
    const size = Math.hypot(endX - x, endY - y);
    const segment = { x, y, dx: endX - x, dy: endY - y, start: length, size };
    length += size;
    return segment;
  });

  function position(distance) {
    const segment = segments.find(part => distance < part.start + part.size);
    if (!segment) return path[path.length - 1];
    const progress = (distance - segment.start) / segment.size;
    return [segment.x + segment.dx * progress, segment.y + segment.dy * progress];
  }

  function wave(number, difficulty) {
    const { list, gap } = waves[number - 1];
    const scale = (1 + (number - 1) * rules.healthGrowth) * difficulty.health;
    const queue = Array.from(list, symbol => {
      const kind = symbols[symbol];
      const type = enemies[kind];
      const health = Math.round(type.health * scale);
      return { ...type, kind, health, maxHealth: health, distance: 0, slowEffects: [], slow: 1, pending: 0, flash: 0 };
    });
    return { queue, gap };
  }

  function preview(number) {
    if (!waves[number - 1]) return [];
    const counts = {};
    for (const symbol of waves[number - 1].list) counts[symbols[symbol]] = (counts[symbols[symbol]] ?? 0) + 1;
    return Object.entries(counts).map(([kind, count]) => ({ kind, count, ...enemies[kind] }));
  }

  return { width, height, path, pads, towers, enemies, difficulties, rules, length, position, wave, preview, waveCount: waves.length };
})();
