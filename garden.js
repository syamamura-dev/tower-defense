"use strict";

window.GardenView = (() => {
  const TAU = Math.PI * 2;

  function oval(context, x, y, radiusX, radiusY, color) {
    context.fillStyle = color;
    context.beginPath();
    context.ellipse(x, y, Math.max(0, radiusX), Math.max(0, radiusY), 0, 0, TAU);
    context.fill();
  }

  function ring(context, x, y, radius, width, color, dash = []) {
    context.strokeStyle = color;
    context.lineWidth = width;
    context.setLineDash(dash);
    context.beginPath();
    context.arc(x, y, Math.max(0, radius), 0, TAU);
    context.stroke();
    context.setLineDash([]);
  }

  function line(context, points, width, color) {
    context.strokeStyle = color;
    context.lineWidth = width;
    context.lineJoin = "round";
    context.lineCap = "round";
    context.beginPath();
    context.moveTo(...points[0]);
    for (const point of points.slice(1)) context.lineTo(...point);
    context.stroke();
  }

  function label(context, text, x, y, size, color, outline = "#fffdf5") {
    context.font = `900 ${size}px "Hiragino Maru Gothic ProN", "Yu Gothic", Meiryo, sans-serif`;
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.lineJoin = "round";
    context.lineWidth = Math.max(3, size / 4);
    context.strokeStyle = outline;
    context.strokeText(text, x, y);
    context.fillStyle = color;
    context.fillText(text, x, y);
  }

  function flower(context, x, y, color) {
    line(context, [[x, y + 11], [x, y]], 2, "#537e43");
    for (let petal = 0; petal < 5; petal += 1) {
      const angle = petal * Math.PI * .4;
      oval(context, x + Math.cos(angle) * 5, y + Math.sin(angle) * 5, 3.7, 3.7, color);
    }
    oval(context, x, y, 3, 3, "#eea949");
  }

  function tree(context, x, y, size) {
    oval(context, x + 5, y + size * .52, size * .83, size * .28, "#57773d44");
    line(context, [[x, y + size * .42], [x, y - size * .2]], size * .2, "#986447");
    oval(context, x - size * .37, y - size * .22, size * .56, size * .57, "#629a50");
    oval(context, x + size * .4, y - size * .27, size * .56, size * .62, "#70ab54");
    oval(context, x, y - size * .67, size * .64, size * .64, "#82bc5a");
    oval(context, x - size * .19, y - size * .87, size * .33, size * .16, "#a4d36f");
  }

  function sign(context, text, x, y) {
    line(context, [[x, y + 8], [x, y + 25]], 5, "#986447");
    context.fillStyle = "#fff3cf";
    context.beginPath();
    context.roundRect(x - 44, y - 16, 88, 32, 10);
    context.fill();
    context.fillStyle = "#57422d";
    context.font = "900 19px \"Hiragino Maru Gothic ProN\", \"Yu Gothic\", Meiryo, sans-serif";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(text, x, y + 1);
  }

  function house(context) {
    oval(context, 901, 362, 52, 14, "#55794355");
    context.fillStyle = "#fff0bd";
    context.fillRect(865, 302, 72, 58);
    context.fillStyle = "#dc6a54";
    context.beginPath();
    context.moveTo(851, 307);
    context.lineTo(901, 260);
    context.lineTo(951, 307);
    context.closePath();
    context.fill();
    context.fillStyle = "#8d5741";
    context.beginPath();
    context.roundRect(892, 324, 20, 36, [10, 10, 0, 0]);
    context.fill();
    oval(context, 877, 320, 6, 7, "#82b6cf");
    oval(context, 924, 320, 6, 7, "#82b6cf");
  }

  function background(context, world) {
    const { width, height } = world;
    const grass = context.createLinearGradient(0, 0, width, height);
    grass.addColorStop(0, "#bce48e");
    grass.addColorStop(1, "#99cd77");
    context.fillStyle = grass;
    context.fillRect(0, 0, width, height);

    let seed = 572;
    const random = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    for (let patch = 0; patch < 100; patch += 1) {
      oval(context, random() * width, random() * height, 9 + random() * 33, 3 + random() * 8, patch % 2 ? "#e2f2a854" : "#6dab5840");
    }
    for (let sprig = 0; sprig < 230; sprig += 1) {
      const x = random() * width;
      const y = random() * height;
      if (world.pads.some(([padX, padY]) => Math.hypot(x - padX, y - padY) < 40)) continue;
      if (sprig % 4 === 0) {
        flower(context, x, y, ["#fff5c7", "#ffc8de", "#f6e47f"][sprig % 3]);
      } else {
        line(context, [[x - 4, y - 4], [x, y], [x + 3, y - 6]], 1.6, "#6ca3538f");
      }
    }

    line(context, world.path, 82, "#79a654");
    line(context, world.path, 70, "#c18d58");
    line(context, world.path.map(([x, y]) => [x, y - 3]), 64, "#f4cf92");
    for (let distance = 34; distance < world.length; distance += 22) {
      const [x, y] = world.position(distance);
      oval(context, x + (random() - .5) * 28, y + (random() - .5) * 28, 2 + random() * 3, 1.6, "#c7945f66");
    }
    // 進む向きがわかるように、道に小さな矢印をえがく
    for (let distance = 120; distance < world.length - 60; distance += 230) {
      const [x, y] = world.position(distance);
      const [nextX, nextY] = world.position(distance + 10);
      const angle = Math.atan2(nextY - y, nextX - x);
      context.save();
      context.translate(x, y);
      context.rotate(angle);
      line(context, [[-7, -9], [3, 0], [-7, 9]], 5, "#d9a86a");
      context.restore();
    }

    for (const [x, y, size] of [[36, 42, 26], [195, 46, 27], [362, 58, 28], [451, 80, 24], [700, 71, 29], [871, 82, 48], [70, 449, 43], [171, 506, 31], [445, 517, 34], [671, 510, 29], [925, 531, 42]]) {
      tree(context, x, y, size);
    }
    sign(context, "いりぐち", 67, 62);
    house(context);
    sign(context, "おうち", 900, 230);
  }

  // ---- 砲台 ----
  function tower(context, placed, now) {
    const { x, y, type, level, recoil, aim } = placed;
    const grow = 1 + level * .09;
    const squash = recoil > 0 ? 1 - Math.sin(recoil / .16 * Math.PI) * .14 : 1;
    oval(context, x, y + 15, 30 * grow, 17, "#42633e55");
    context.save();
    context.translate(x, y + 8);
    context.scale(grow * (2 - squash), grow * squash);
    oval(context, 0, 0, 27, 22, type.color);
    oval(context, 0, -6, 24, 19, type.tint);
    context.restore();
    // ねらっている向き
    const nozzle = 21 * grow - (recoil > 0 ? 4 : 0);
    oval(context, x + Math.cos(aim) * nozzle, y - 4 + Math.sin(aim) * nozzle * .8, 6, 6, type.color);
    context.font = `${Math.round(30 * grow)}px "Segoe UI Emoji", "Apple Color Emoji", sans-serif`;
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(type.icon, x, y - 4 - (recoil > 0 ? 2 : 0));
    // レベルの星
    for (let star = 0; star <= level; star += 1) {
      const starX = x + (star - level / 2) * 15;
      const twinkle = level === 2 ? Math.sin(now * 5 + star) * 1.2 : 0;
      label(context, "★", starX, y + 30 * grow, 15 + twinkle, "#f5b82e", "#6b4a1d");
    }
  }

  function ghost(context, x, y, type) {
    context.globalAlpha = .6;
    oval(context, x, y + 8, 27, 22, type.color);
    oval(context, x, y + 2, 24, 19, type.tint);
    context.font = '30px "Segoe UI Emoji", "Apple Color Emoji", sans-serif';
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(type.icon, x, y - 4);
    context.globalAlpha = 1;
  }

  function range(context, x, y, radius, color, strong) {
    oval(context, x, y, radius, radius, strong ? "#fffbe24d" : "#fffbe230");
    ring(context, x, y, radius, strong ? 3 : 2, color, strong ? [] : [8, 6]);
  }

  // ---- 敵 ----
  function enemy(context, item, now) {
    const { x, y, radius } = item;
    const hop = Math.sin(item.distance * .17) * 2;
    oval(context, x, y + 6, radius, radius * .45, "#674d3955");
    if (item.slow < 1) {
      oval(context, x, y + 5, radius + 7, radius * .62, "#8fdcf6cc");
      oval(context, x, y + 4, radius + 2, radius * .42, "#d7f5ffcc");
    }
    oval(context, x, y - 3 + hop, radius, radius * .84, item.color);
    if (item.armor) {
      // かたいからを背負っている
      context.fillStyle = "#8b96a6";
      context.beginPath();
      context.ellipse(x, y - 6 + hop, radius * .98, radius * .7, 0, Math.PI, TAU);
      context.fill();
      for (const shift of [-.5, 0, .5]) oval(context, x + radius * shift, y - 6 - radius * .38 + hop + Math.abs(shift) * radius * .3, radius * .1, radius * .1, "#d6dce4");
    }
    oval(context, x - radius * .34, y - 8 + hop, radius * .21, radius * .19, "#ffffff69");
    for (const shift of [-.17, .41]) {
      oval(context, x + radius * shift, y - 1 + hop, radius * .18, radius * .24, "#fffdfa");
      oval(context, x + radius * (shift + .055), y + hop, radius * .09, radius * .13, "#302642");
    }
    if (item.boss) label(context, "👑", x, y - radius - 8 + hop + Math.sin(now * 4) * 2, 24, "#000", "transparent");
    if (item.flash > 0) {
      context.globalAlpha = item.flash / .12 * .75;
      oval(context, x, y - 3 + hop, radius + 1, radius * .86, "#ffffff");
      context.globalAlpha = 1;
    }
    if (item.health < item.maxHealth) {
      const ratio = Math.max(0, item.health / item.maxHealth);
      const barWidth = Math.max(30, radius * 2);
      const top = y - radius - (item.boss ? 26 : 13);
      context.fillStyle = "#3c2a3acc";
      context.beginPath();
      context.roundRect(x - barWidth / 2 - 1, top - 1, barWidth + 2, 8, 4);
      context.fill();
      context.fillStyle = ratio > .5 ? "#8ee05a" : ratio > .25 ? "#ffd23f" : "#ff6b5b";
      context.beginPath();
      context.roundRect(x - barWidth / 2, top, barWidth * ratio, 6, 3);
      context.fill();
    }
  }

  // ---- 弾 ----
  function shot(context, item) {
    const { type, x, y } = item;
    if (type.shot === "lob") {
      const progress = item.progress ?? 0;
      const lift = Math.sin(progress * Math.PI) * 70;
      // 落ちる場所の目じるし
      ring(context, item.endX, item.endY, item.stats.splash * (.35 + progress * .65), 2, "#c6487288", [6, 5]);
      oval(context, x, y + 4, 7 - progress * 2, 3, "#00000033");
      oval(context, x, y - lift, 9, 9, type.color);
      oval(context, x - 3, y - lift - 3, 3, 3, "#ffffffaa");
      oval(context, x + 1, y - lift - 9, 4, 2.5, "#5c9a43");
      return;
    }
    const target = item.target;
    const angle = Math.atan2(target.y - y, target.x - x);
    const back = [x - Math.cos(angle) * 16, y - Math.sin(angle) * 16];
    line(context, [back, [x, y]], type.id === "drop" ? 6 : 5, `${type.color}55`);
    if (type.id === "drop") {
      context.save();
      context.translate(x, y);
      context.rotate(angle - Math.PI / 2);
      context.fillStyle = type.color;
      context.beginPath();
      context.moveTo(0, -11);
      context.quadraticCurveTo(7, 0, 0, 6);
      context.quadraticCurveTo(-7, 0, 0, -11);
      context.fill();
      context.restore();
      oval(context, x - 1, y - 1, 2, 2, "#ffffffcc");
    } else {
      oval(context, x, y, 6, 6, "#5fa046");
      oval(context, x - 2, y - 2, 2, 2, "#e4f7c9");
    }
  }

  // ---- パーティクル ----
  function create(canvas, world) {
    const context = canvas.getContext("2d");
    const ratio = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    canvas.width = world.width * ratio;
    canvas.height = world.height * ratio;
    const scenery = document.createElement("canvas");
    scenery.width = canvas.width;
    scenery.height = canvas.height;
    const sceneryContext = scenery.getContext("2d");
    sceneryContext.scale(ratio, ratio);
    background(sceneryContext, world);

    let particles = [];
    let shake = 0;
    let hurt = 0;
    let now = 0;
    const random = (min, max) => min + Math.random() * (max - min);

    function burst(x, y, count, colors, speed, size, life, kind = "dot") {
      for (let index = 0; index < count; index += 1) {
        const angle = random(0, TAU);
        const power = random(speed * .4, speed);
        particles.push({
          kind, x, y, vx: Math.cos(angle) * power, vy: Math.sin(angle) * power - speed * .3,
          size: random(size * .6, size), color: colors[index % colors.length], life, max: life, spin: random(-8, 8), angle
        });
      }
    }

    function float(text, x, y, color, size = 22, life = .9) {
      particles.push({ kind: "text", text, x, y, vx: 0, vy: -55, size, color, life, max: life });
    }

    function wave(x, y, radius, color, life = .35, width = 5) {
      particles.push({ kind: "ring", x, y, radius, color, life, max: life, width });
    }

    function handle(events) {
      for (const event of events) {
        const { x, y, color } = event;
        if (event.type === "fire") {
          burst(x + Math.cos(event.aim) * 24, y - 4 + Math.sin(event.aim) * 20, 3, [color, "#ffffff"], 60, 3, .18);
        } else if (event.type === "hit") {
          burst(x, y - 4, 5, [color, "#fffbe0"], 140, 3.5, .28);
          if (event.blocked) float("カキン", x + random(-8, 8), y - 26, "#7b8596", 15, .5);
        } else if (event.type === "kill") {
          const big = event.radius >= 20;
          burst(x, y - 3, big ? 22 : 14, [color, "#ffffff", "#ffd6ea", "#fff3a6"], big ? 260 : 200, big ? 8 : 6, .7, "petal");
          wave(x, y - 3, event.radius * (event.boss ? 4 : 2.6), "#fff7c2", .4, 6);
          float(`+${event.reward}🪙`, x, y - 22, "#b77b00", event.boss ? 30 : 22);
          if (event.boss) {
            shake = Math.max(shake, .5);
            burst(x, y, 40, ["#ffd23f", "#ff8fb1", "#8ee05a", "#79c7ff"], 380, 9, 1.2, "petal");
          }
        } else if (event.type === "blast") {
          wave(x, y, event.radius, color, .35, 7);
          wave(x, y, event.radius * .6, "#ffd6e3", .25, 4);
          burst(x, y, 12, [color, "#ff9fbe", "#ffffff"], 220, 6, .5);
        } else if (event.type === "splash") {
          wave(x, y, event.radius, "#7fc8f2", .45, 5);
          burst(x, y, 10, ["#7fc8f2", "#d7f5ff"], 170, 4.5, .45);
        } else if (event.type === "leak") {
          shake = Math.max(shake, .35);
          hurt = .45;
          float(`-${event.harm}💛`, 900, 186, "#d33b4d", 30, 1.1);
        } else if (event.type === "build") {
          wave(x, y + 4, 40, "#fff7c2", .45, 6);
          burst(x, y, 14, ["#fff3a6", "#ffffff", color], 170, 5, .55, "petal");
        } else if (event.type === "upgrade") {
          wave(x, y + 4, 48, "#ffd23f", .55, 7);
          burst(x, y, 20, ["#ffd23f", "#fff7c2", color], 230, 6, .7, "petal");
          float(`Lv${event.level + 1}!`, x, y - 40, "#c77c00", 26, 1);
        } else if (event.type === "sell") {
          float(`+${event.value}🪙`, x, y - 20, "#b77b00", 22);
          burst(x, y, 10, ["#d8c39a", "#ffffff"], 140, 5, .5);
        } else if (event.type === "clear" || event.type === "won") {
          const count = event.type === "won" ? 140 : 50;
          for (let index = 0; index < count; index += 1) {
            particles.push({
              kind: "confetti", x: random(0, world.width), y: random(-80, -10), vx: random(-40, 40), vy: random(120, 260),
              size: random(5, 9), color: ["#ffd23f", "#ff8fb1", "#8ee05a", "#79c7ff", "#ffffff"][index % 5], life: 2.6, max: 2.6, spin: random(-6, 6), angle: random(0, TAU)
            });
          }
        }
      }
    }

    function updateParticles(delta) {
      shake = Math.max(0, shake - delta);
      hurt = Math.max(0, hurt - delta);
      for (const item of particles) {
        item.life -= delta;
        if (item.kind === "ring" || item.kind === "text") {
          item.y += (item.vy ?? 0) * delta;
          continue;
        }
        item.x += item.vx * delta;
        item.y += item.vy * delta;
        if (item.kind === "confetti") {
          item.vx += Math.sin(now * 3 + item.spin) * 20 * delta;
        } else {
          item.vx *= 1 - 3 * delta;
          item.vy = item.vy * (1 - 3 * delta) + 260 * delta;
        }
        item.angle += item.spin * delta;
      }
      particles = particles.filter(item => item.life > 0);
    }

    function drawParticles() {
      for (const item of particles) {
        const fade = Math.min(1, item.life / item.max * 2);
        context.globalAlpha = fade;
        if (item.kind === "ring") {
          const grow = 1 - item.life / item.max;
          ring(context, item.x, item.y, item.radius * (.3 + grow * .7), item.width * (1 - grow) + 1, item.color);
        } else if (item.kind === "text") {
          const pop = 1 + Math.max(0, item.life - item.max + .15) * 3;
          label(context, item.text, item.x, item.y, item.size * pop, item.color);
        } else if (item.kind === "petal" || item.kind === "confetti") {
          context.save();
          context.translate(item.x, item.y);
          context.rotate(item.angle);
          oval(context, 0, 0, item.size, item.size * .55, item.color);
          context.restore();
        } else {
          oval(context, item.x, item.y, item.size, item.size, item.color);
        }
      }
      context.globalAlpha = 1;
    }

    // ui: { selected: {pad, type, nextRange}, hover: {pad, type} }
    function draw(game, ui = {}, delta = 0) {
      now += delta;
      updateParticles(delta);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, world.width, world.height);
      if (shake > 0) {
        const power = shake * 14;
        context.translate(random(-power, power), random(-power, power));
      }
      context.drawImage(scenery, 0, 0, world.width, world.height);

      for (const focus of [ui.hover, ui.selected]) {
        if (!focus) continue;
        const [x, y] = world.pads[focus.pad];
        const strong = focus === ui.selected;
        range(context, x, y, focus.range, focus.color, strong);
        if (strong && focus.nextRange) range(context, x, y, focus.nextRange, "#c77c00", false);
        if (strong && focus.ghost) ghost(context, x, y, focus.ghost);
        if (strong) ring(context, x, y, 34 + Math.sin(now * 6) * 3, 4, "#fff7c2");
      }

      for (const placed of game.placed) {
        if (placed) tower(context, placed, now);
      }
      for (const item of game.enemies) enemy(context, item, now);
      for (const item of game.shots) shot(context, item);
      drawParticles();

      if (hurt > 0) {
        context.setTransform(ratio, 0, 0, ratio, 0, 0);
        const glow = context.createRadialGradient(world.width / 2, world.height / 2, world.height * .3, world.width / 2, world.height / 2, world.width * .65);
        glow.addColorStop(0, "#ff000000");
        glow.addColorStop(1, `rgba(230, 40, 60, ${hurt * .9})`);
        context.fillStyle = glow;
        context.fillRect(0, 0, world.width, world.height);
      }
    }

    return { draw, handle };
  }

  return { create };
})();
