"use strict";

window.GardenGame = class GardenGame {
  constructor(world, difficulty = "normal") {
    this.world = world;
    this.reset(difficulty);
  }

  reset(difficulty = this.difficulty?.id ?? "normal") {
    const { difficulties } = this.world;
    this.difficulty = difficulties.find(item => item.id === difficulty) ?? difficulties[1];
    this.life = this.difficulty.life;
    this.coins = this.difficulty.coins;
    this.wave = 0;
    this.phase = "ready";
    this.placed = this.world.pads.map(() => null);
    this.enemies = [];
    this.queue = [];
    this.shots = [];
    this.events = [];
    this.spawnTime = 0;
    this.spawnGap = 1;
    this.bonus = 0;
  }

  get finished() {
    return this.phase === "won" || this.phase === "lost";
  }

  emit(type, data = {}) {
    this.events.push({ type, ...data });
  }

  stats(tower) {
    return tower.type.levels[tower.level];
  }

  upgradeCost(tower) {
    return tower.type.levels[tower.level + 1]?.cost ?? null;
  }

  sellValue(tower) {
    const spent = tower.type.levels.slice(0, tower.level + 1).reduce((sum, level) => sum + level.cost, 0);
    return this.wave === 0 ? spent : Math.floor(spent * this.world.rules.sellRate);
  }

  place(index, typeIndex) {
    if (this.finished) return "closed";
    const type = this.world.towers[typeIndex];
    const point = this.world.pads[index];
    if (!point || !type) return "invalid";
    if (this.placed[index]) return "occupied";
    const cost = type.levels[0].cost;
    if (this.coins < cost) return "poor";
    const [x, y] = point;
    this.coins -= cost;
    this.placed[index] = { type, level: 0, x, y, cooldown: 0, recoil: 0, aim: -Math.PI / 2 };
    this.emit("build", { x, y, color: type.color });
    return "placed";
  }

  upgrade(index) {
    if (this.finished) return "closed";
    const tower = this.placed[index];
    if (!tower) return "empty";
    const cost = this.upgradeCost(tower);
    if (cost === null) return "max";
    if (this.coins < cost) return "poor";
    this.coins -= cost;
    tower.level += 1;
    this.emit("upgrade", { x: tower.x, y: tower.y, color: tower.type.color, level: tower.level });
    return "upgraded";
  }

  sell(index) {
    if (this.finished) return "closed";
    const tower = this.placed[index];
    if (!tower) return "empty";
    const value = this.sellValue(tower);
    this.coins += value;
    this.placed[index] = null;
    this.emit("sell", { x: tower.x, y: tower.y, value });
    return "sold";
  }

  start() {
    if (this.phase !== "ready") return "busy";
    if (this.wave === 0 && !this.placed.some(Boolean)) return "need-tower";
    this.wave += 1;
    const { queue, gap } = this.world.wave(this.wave, this.difficulty);
    this.queue = queue;
    this.spawnGap = gap;
    this.spawnTime = this.world.rules.firstSpawn;
    this.bonus = 0;
    this.phase = "active";
    return "started";
  }

  update(delta) {
    for (const tower of this.placed) {
      if (tower) tower.recoil = Math.max(0, tower.recoil - delta);
    }
    if (this.phase !== "active") return;

    this.spawnTime -= delta;
    while (this.queue.length && this.spawnTime <= 0) {
      const enemy = this.queue.shift();
      [enemy.x, enemy.y] = this.world.position(0);
      this.enemies.push(enemy);
      this.spawnTime += this.spawnGap;
    }

    for (const enemy of this.enemies) {
      enemy.distance += enemy.speed * enemy.slow * delta;
      if (enemy.slowEffects.length) {
        enemy.slow = 1;
        enemy.slowEffects = enemy.slowEffects.filter(effect => {
          effect.remaining -= delta;
          if (effect.remaining <= 0) return false;
          enemy.slow = Math.min(enemy.slow, effect.multiplier);
          return true;
        });
      }
      enemy.flash = Math.max(0, enemy.flash - delta);
      [enemy.x, enemy.y] = this.world.position(enemy.distance);
      if (enemy.distance >= this.world.length) {
        this.life = Math.max(0, this.life - enemy.harm);
        this.emit("leak", { harm: enemy.harm, x: enemy.x, y: enemy.y });
      }
    }
    this.enemies = this.enemies.filter(enemy => enemy.distance < this.world.length);
    if (!this.life) {
      this.phase = "lost";
      this.emit("lost");
      return;
    }

    for (const tower of this.placed) {
      if (tower) this.aim(tower, delta);
    }
    this.moveShots(delta);
    this.enemies = this.enemies.filter(enemy => enemy.health > 0);

    if (!this.queue.length && !this.enemies.length) {
      this.shots = [];
      if (this.wave === this.world.waveCount) {
        this.phase = "won";
        this.emit("won");
      } else {
        this.bonus = this.world.rules.waveBonus(this.wave);
        this.coins += this.bonus;
        this.phase = "ready";
        this.emit("clear", { bonus: this.bonus });
      }
    }
  }

  inRange(tower, enemy, range) {
    return Math.hypot(enemy.x - tower.x, enemy.y - tower.y) <= range;
  }

  aim(tower, delta) {
    tower.cooldown = Math.max(0, tower.cooldown - delta);
    if (tower.cooldown > 0) return;
    const stats = this.stats(tower);
    const { type } = tower;
    let target = null;
    for (const enemy of this.enemies) {
      if (enemy.health - enemy.pending <= 0 || !this.inRange(tower, enemy, stats.range)) continue;
      if (!target || enemy.distance > target.distance) target = enemy;
    }
    if (!target) return;
    tower.cooldown = stats.cooldown;
    tower.recoil = .16;
    tower.aim = Math.atan2(target.y - tower.y, target.x - tower.x);
    const shot = { type, stats, x: tower.x, y: tower.y, startX: tower.x, startY: tower.y, time: 0 };
    if (type.shot === "lob") {
      // ベリーは「ねらった場所」に、いつも同じ時間をかけて落ちる。
      // はやい敵は通りすぎてしまうが、しずくでおそくすると当たる。
      shot.endX = target.x;
      shot.endY = target.y;
      shot.flight = type.flight;
    } else {
      shot.target = target;
      shot.damage = this.damageTo(target, stats.damage, type.pierce);
      target.pending += shot.damage;
    }
    this.shots.push(shot);
    this.emit("fire", { tower: type.id, x: tower.x, y: tower.y, aim: tower.aim, color: type.color });
  }

  damageTo(enemy, damage, pierce) {
    return pierce ? damage : Math.max(1, damage - enemy.armor);
  }

  moveShots(delta) {
    const remaining = [];
    for (const shot of this.shots) {
      shot.time += delta;
      if (shot.type.shot === "lob") {
        const progress = Math.min(1, shot.time / shot.flight);
        shot.progress = progress;
        shot.x = shot.startX + (shot.endX - shot.startX) * progress;
        shot.y = shot.startY + (shot.endY - shot.startY) * progress;
        if (progress < 1) remaining.push(shot);
        else this.explode(shot);
        continue;
      }
      const { target } = shot;
      const step = shot.type.shotSpeed * delta;
      const distance = Math.hypot(target.x - shot.x, target.y - shot.y);
      if (distance <= step) {
        target.pending = Math.max(0, target.pending - shot.damage);
        if (target.health > 0 && this.enemies.includes(target)) this.strike(shot, target);
        continue;
      }
      shot.x += (target.x - shot.x) / distance * step;
      shot.y += (target.y - shot.y) / distance * step;
      remaining.push(shot);
    }
    this.shots = remaining;
  }

  strike(shot, target) {
    const { stats, type } = shot;
    this.hit(target, shot.damage, type.color);
    if (!stats.slow) return;
    for (const enemy of this.enemies) {
      if (enemy === target || (stats.slowArea && enemy.health > 0 && Math.hypot(enemy.x - target.x, enemy.y - target.y) <= stats.slowArea)) {
        const matching = enemy.slowEffects.find(effect => effect.multiplier === stats.slow);
        if (matching) matching.remaining = Math.max(matching.remaining, stats.slowTime);
        else enemy.slowEffects.push({ multiplier: stats.slow, remaining: stats.slowTime });
        enemy.slow = Math.min(enemy.slow, stats.slow);
      }
    }
    if (stats.slowArea) this.emit("splash", { x: target.x, y: target.y, radius: stats.slowArea, color: type.color });
  }

  explode(shot) {
    const { stats, type, endX, endY } = shot;
    this.emit("blast", { x: endX, y: endY, radius: stats.splash, color: type.color });
    for (const enemy of this.enemies) {
      if (enemy.health > 0 && Math.hypot(enemy.x - endX, enemy.y - endY) <= stats.splash + enemy.radius * .5) {
        this.hit(enemy, this.damageTo(enemy, stats.damage, type.pierce), type.color);
      }
    }
  }

  hit(enemy, damage, color) {
    enemy.health -= damage;
    enemy.flash = .12;
    this.emit("hit", { x: enemy.x, y: enemy.y, color, damage, blocked: Boolean(enemy.armor) && damage <= 5 });
    if (enemy.health <= 0) {
      this.coins += enemy.reward;
      this.emit("kill", { x: enemy.x, y: enemy.y, color: enemy.color, radius: enemy.radius, reward: enemy.reward, boss: Boolean(enemy.boss) });
    }
  }
};
