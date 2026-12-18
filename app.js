"use strict";

(() => {
  const world = window.GardenWorld;
  const sound = window.GardenSound ?? { play() {}, toggle() { return false; }, enabled: false };
  const game = new window.GardenGame(world, "normal");
  const byId = id => document.getElementById(id);
  const canvas = byId("garden");
  const view = window.GardenView.create(canvas, world);
  const board = byId("board");
  const action = byId("action");
  const actionMain = byId("action-main");
  const actionSell = byId("action-sell");
  const message = byId("message");
  const start = byId("start");
  const intro = byId("intro");
  const result = byId("result");
  const backgroundControls = [canvas, byId("pads"), byId("controls"), action, byId("sound")];
  const banner = byId("banner");
  const soundButton = byId("sound");

  let selectedType = 0;
  let selectedPad = null;
  let hoverPad = null;
  let sellArmed = false;
  let previousFrame = null;
  let lastFireSound = 0;
  let shown = { life: game.life, coins: game.coins };

  const tips = { fast: "はやい", big: "かたい", boss: "ボス！" };

  function say(text) {
    message.textContent = text;
    message.classList.remove("flash");
    void message.offsetWidth;
    message.classList.add("flash");
  }

  function bump(id, name) {
    const element = byId(id);
    element.classList.remove("bump", "hurt");
    void element.offsetWidth;
    element.classList.add(name);
    clearTimeout(element.timer);
    element.timer = setTimeout(() => element.classList.remove(name), 350);
  }

  function showBanner(text) {
    banner.textContent = text;
    banner.classList.remove("show");
    void banner.offsetWidth;
    banner.classList.add("show");
  }

  // ---- むずかしさ ----
  const levelButtons = world.difficulties.map(level => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "level";
    button.dataset.level = level.id;
    button.innerHTML = `<span aria-hidden="true">${level.icon}</span><strong>${level.name}</strong>
      <small>${level.detail}</small><small class="meta"><span aria-label="ライフ">💛</span>${level.life}　<span aria-label="コイン">🪙</span>${level.coins}</small>`;
    button.addEventListener("click", () => begin(level.id));
    byId("levels").append(button);
    return button;
  });

  function begin(id) {
    game.reset(id);
    selectedType = 0;
    hoverPad = null;
    intro.hidden = true;
    result.hidden = true;
    shown = { life: game.life, coins: game.coins };
    closeAction();
    sound.play("select");
    say("にわの「＋」を タップして ほうだいを おこう！");
    sync();
    shop[0].focus({ preventScroll: true });
  }

  function chooseLevel() {
    result.hidden = true;
    intro.hidden = false;
    hoverPad = null;
    closeAction();
    const current = levelButtons.find(button => button.dataset.level === game.difficulty.id) ?? levelButtons[1];
    current.focus({ preventScroll: true });
  }

  // ---- ほうだいの おみせ ----
  const shop = world.towers.map((type, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "tower";
    button.style.setProperty("--tint", type.tint);
    button.innerHTML = `<span class="tower-icon" aria-hidden="true">${type.icon}</span>
      <span><strong>${type.name}<span class="role">${type.role}</span></strong><small>${type.detail}</small></span>
      <span class="price">${type.levels[0].cost}<span aria-hidden="true">🪙</span></span>`;
    button.addEventListener("click", () => selectType(index));
    byId("shop").append(button);
    return button;
  });

  function selectType(index) {
    if (!intro.hidden || game.finished) return;
    selectedType = index;
    const type = world.towers[index];
    const cost = type.levels[0].cost;
    sound.play("tap");
    if (selectedPad !== null && !game.placed[selectedPad]) {
      say(game.coins >= cost ? `${type.name}を おく？ もういちど「＋」か「おく」を タップしてね。` : `${type.name}には あと ${cost - game.coins}コイン ひつようだよ。`);
    } else {
      say(game.coins >= cost ? `${type.name}を えらんだよ。にわの「＋」を タップしよう。` : `${type.name}には あと ${cost - game.coins}コイン ひつようだよ。`);
    }
    sync();
  }

  // ---- おく ばしょ ----
  const pads = world.pads.map(([x, y], index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "pad";
    button.style.left = `${x / world.width * 100}%`;
    button.style.top = `${y / world.height * 100}%`;
    button.setAttribute("aria-haspopup", "dialog");
    button.addEventListener("pointerenter", event => { if (event.pointerType === "mouse") hoverPad = index; });
    button.addEventListener("pointerleave", () => { if (hoverPad === index) hoverPad = null; });
    button.addEventListener("click", () => tapPad(index));
    byId("pads").append(button);
    return button;
  });

  function tapPad(index) {
    if (!intro.hidden || game.finished) return;
    if (selectedPad === index && !game.placed[index]) {
      placeHere();
      return;
    }
    selectedPad = index;
    sellArmed = false;
    sound.play("tap");
    const placed = game.placed[index];
    if (placed) {
      const cost = game.upgradeCost(placed);
      say(cost === null ? `${placed.type.name}は さいだいレベルだよ！` : `${placed.type.name}を つよくする？ わの せんが いまの はんい、点せんが つよくした あとの はんいだよ。`);
    } else {
      say(`わの 中に きた てきを ねらうよ。もういちど タップすると ${world.towers[selectedType].name}を おくよ。`);
    }
    sync();
  }

  function placeHere() {
    const index = selectedPad;
    const type = world.towers[selectedType];
    const outcome = game.place(index, selectedType);
    if (outcome === "placed") {
      say(`${type.name}を おいたよ！ ${game.wave === 0 ? "じゅんびが できたら「はじめる」を おそう。" : ""}`);
      closeAction();
      return;
    }
    if (outcome === "poor") {
      sound.play("no");
      say(`あと ${type.levels[0].cost - game.coins}コイン ひつようだよ。てきを たおすと コインが ふえるよ。`);
      bump("coin-box", "hurt");
    }
    sync();
  }

  function upgradeHere() {
    const placed = game.placed[selectedPad];
    if (!placed) return;
    const cost = game.upgradeCost(placed);
    const outcome = game.upgrade(selectedPad);
    if (outcome === "upgraded") {
      say(`${placed.type.name}が レベル${placed.level + 1}に なったよ！`);
    } else if (outcome === "poor") {
      sound.play("no");
      say(`あと ${cost - game.coins}コイン ひつようだよ。`);
      bump("coin-box", "hurt");
    }
    sync();
  }

  function sellHere() {
    const placed = game.placed[selectedPad];
    if (!placed) return;
    if (!sellArmed) {
      sellArmed = true;
      sync();
      return;
    }
    const value = game.sellValue(placed);
    if (game.sell(selectedPad) === "sold") say(`${placed.type.name}を うって ${value}コイン もどったよ。`);
    closeAction();
  }

  function closeAction() {
    selectedPad = null;
    sellArmed = false;
    action.hidden = true;
    sync();
  }

  actionMain.addEventListener("click", () => {
    if (selectedPad === null) return;
    if (game.placed[selectedPad]) upgradeHere();
    else placeHere();
  });
  actionSell.addEventListener("click", sellHere);
  byId("action-close").addEventListener("click", () => {
    const index = selectedPad;
    closeAction();
    if (index !== null) pads[index].focus({ preventScroll: true });
  });
  canvas.addEventListener("click", () => { if (selectedPad !== null) closeAction(); });

  function describeUpgrade(type, now, next) {
    const parts = [`こうげき ${now.damage}→${next.damage}`];
    if (next.range > now.range) parts.push("はんい アップ");
    if (next.splash > now.splash) parts.push("ばくはつ アップ");
    if (next.slow < now.slow) parts.push("もっと おそく");
    if (next.slowArea && !now.slowArea) parts.push("まわりも おそくする");
    return `つよくすると: ${parts.join("・")}`;
  }

  function renderAction() {
    if (selectedPad === null || game.finished) {
      action.hidden = true;
      return;
    }
    const placed = game.placed[selectedPad];
    const icon = byId("action-icon");
    const title = byId("action-title");
    const text = byId("action-text");
    if (!placed) {
      const type = world.towers[selectedType];
      const cost = type.levels[0].cost;
      icon.textContent = type.icon;
      action.style.setProperty("--tint", type.tint);
      title.textContent = `${type.name}を おく？`;
      text.textContent = type.detail;
      actionMain.disabled = game.coins < cost;
      actionMain.textContent = game.coins >= cost ? `おく（${cost}🪙）` : `あと ${cost - game.coins}🪙 たりない`;
      actionSell.hidden = true;
    } else {
      const { type, level } = placed;
      const stats = game.stats(placed);
      const next = type.levels[level + 1];
      const cost = game.upgradeCost(placed);
      icon.textContent = type.icon;
      action.style.setProperty("--tint", type.tint);
      title.textContent = `${type.name} ${"★".repeat(level + 1)} Lv${level + 1}`;
      text.textContent = next ? describeUpgrade(type, stats, next) : "さいだいレベル！ とっても つよい";
      actionMain.disabled = !next || game.coins < cost;
      actionMain.textContent = !next ? "⭐ さいだいレベル" : game.coins >= cost ? `⬆ つよくする（${cost}🪙）` : `⬆ あと ${cost - game.coins}🪙 たりない`;
      actionSell.hidden = false;
      actionSell.textContent = sellArmed ? `ほんとうに うる？（+${game.sellValue(placed)}🪙）` : `うる（+${game.sellValue(placed)}🪙）`;
      actionSell.classList.toggle("warn", sellArmed);
    }
    action.hidden = false;

    // ばしょの 上か下の、ひろく空いている がわに出す。盤面から はみ出さないようにする。
    // （スマホでは CSS で 盤面の下に ならべるので、位置は きめない）
    if (getComputedStyle(action).position !== "absolute") {
      action.style.left = action.style.top = "";
      return;
    }
    const [x, y] = world.pads[selectedPad];
    const scale = board.clientWidth / world.width;
    const width = action.offsetWidth;
    const height = action.offsetHeight;
    const padX = x * scale;
    const padY = y * scale;
    const gap = Math.max(26, 40 * scale);
    const room = board.clientHeight;
    const above = padY - gap - height >= 6 && (padY > room / 2 || padY + gap + height > room - 6);
    const top = above ? padY - gap - height : padY + gap;
    action.style.left = `${Math.min(Math.max(padX - width / 2, 6), board.clientWidth - width - 6)}px`;
    action.style.top = `${Math.min(Math.max(top, 6), room - height - 6)}px`;
  }

  // ---- 画面の 更新 ----
  function renderNext() {
    const active = game.phase === "active";
    const number = active ? game.wave : game.wave + 1;
    byId("next-title").textContent = active ? `いま きている てき（ウェーブ ${number}）` : number > world.waveCount ? "ぜんぶ たおしたよ！" : `つぎに くる てき（ウェーブ ${number}）`;
    const list = byId("next");
    const key = `${number}`;
    if (list.dataset.key === key) return;
    list.dataset.key = key;
    list.replaceChildren(...world.preview(number).map(item => {
      const entry = document.createElement("li");
      entry.style.setProperty("--enemy", item.color);
      entry.innerHTML = `<i aria-hidden="true"></i>${item.name}×${item.count}${tips[item.kind] ? `<em>${tips[item.kind]}</em>` : ""}`;
      return entry;
    }));
  }

  function sync() {
    const finished = game.finished;
    const choosing = !intro.hidden;
    for (const element of backgroundControls) element.inert = choosing;
    byId("wave").textContent = `${game.wave} / ${world.waveCount}`;
    byId("life").textContent = game.life;
    byId("coins").textContent = game.coins;
    const phase = byId("phase");
    phase.textContent = { ready: "じゅんび中", active: "バトル中", won: "クリア！", lost: "ざんねん" }[game.phase];
    phase.dataset.phase = game.phase;
    byId("level").textContent = `${game.difficulty.icon} ${game.difficulty.name}`;
    start.disabled = choosing || game.phase !== "ready";
    start.textContent = game.phase === "ready" ? `▶ ウェーブ ${game.wave + 1} を はじめる` : game.phase === "active" ? "てきが きているよ！" : phase.textContent;

    if (game.coins > shown.coins) bump("coin-box", "bump");
    if (game.life < shown.life) bump("life-box", "hurt");
    shown = { life: game.life, coins: game.coins };

    for (const [index, button] of shop.entries()) {
      button.disabled = choosing || finished;
      button.setAttribute("aria-pressed", String(selectedType === index));
      button.dataset.affordable = String(game.coins >= world.towers[index].levels[0].cost);
    }

    for (const [index, button] of pads.entries()) {
      const placed = game.placed[index];
      const cost = placed ? game.upgradeCost(placed) : null;
      button.classList.toggle("occupied", Boolean(placed));
      button.classList.toggle("upgradable", Boolean(placed) && cost !== null && game.coins >= cost);
      button.textContent = placed ? "" : "＋";
      button.setAttribute("aria-label", placed
        ? `ばしょ ${index + 1}、${placed.type.name} レベル${placed.level + 1}`
        : `ばしょ ${index + 1}、${world.towers[selectedType].name}を おく`);
      button.setAttribute("aria-expanded", String(selectedPad === index));
      button.disabled = choosing || finished;
    }

    renderAction();
    renderNext();

    if (!choosing && finished && result.hidden) showResult();
  }

  function showResult() {
    const won = game.phase === "won";
    const ratio = game.life / game.difficulty.life;
    const types = new Set(game.placed.filter(Boolean).map(item => item.type.id));
    let hint = "⭐ ほうだいを タップして「つよくする」も ためしてみてね。";
    if (!types.has("berry")) hint = "🍓 かたい「かちかち」には ベリーほうが よく きくよ。";
    else if (!types.has("drop")) hint = "💧 しずくほうで おそくすると、ベリーが あたりやすく なるよ。";
    else if (!types.has("pea")) hint = "🌱 はやい「ぴょん」には マメほうが にがさないよ。";
    byId("result-icon").textContent = won ? "🏆" : "🌻";
    byId("result-title").textContent = won ? "にわを まもりきったよ！" : "ざんねん！ もういちど ちょうせん！";
    byId("result-stars").textContent = won ? (ratio >= .8 ? "★★★" : ratio >= .45 ? "★★☆" : "★☆☆") : "";
    byId("result-text").textContent = won
      ? `${game.difficulty.name}で ぜん${world.waveCount}ウェーブ クリア！ のこりライフ ${game.life}`
      : `ウェーブ ${game.wave} まで がんばったよ。${hint}`;
    result.hidden = false;
    closeAction();
    say(byId("result-title").textContent);
    byId("retry").focus({ preventScroll: true });
  }

  start.addEventListener("click", () => {
    if (!intro.hidden) return;
    const outcome = game.start();
    if (outcome === "need-tower") {
      sound.play("no");
      say("さいしょに にわの「＋」へ ほうだいを 1つ おいてから はじめよう。");
      return;
    }
    if (outcome !== "started") return;
    const boss = world.preview(game.wave).some(item => item.boss);
    showBanner(boss ? "おやぶんが くるよ！" : `ウェーブ ${game.wave} スタート！`);
    sound.play("start");
    say("てきが きた！ コインが あれば、とちゅうでも おいたり つよくしたり できるよ。");
    sync();
  });

  byId("retry").addEventListener("click", () => begin(game.difficulty.id));
  byId("change").addEventListener("click", chooseLevel);

  soundButton.addEventListener("click", () => {
    if (!intro.hidden) return;
    const enabled = sound.toggle();
    soundButton.setAttribute("aria-pressed", String(enabled));
    soundButton.textContent = enabled ? "🔊" : "🔇";
  });
  soundButton.setAttribute("aria-pressed", String(sound.enabled));
  soundButton.textContent = sound.enabled ? "🔊" : "🔇";

  document.addEventListener("keydown", event => {
    if (!intro.hidden || !result.hidden || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === "Escape" && selectedPad !== null) {
      const index = selectedPad;
      closeAction();
      pads[index].focus({ preventScroll: true });
    }
    const number = Number(event.key);
    if (number >= 1 && number <= world.towers.length) selectType(number - 1);
  });
  window.addEventListener("resize", () => renderAction());

  // ---- 毎フレーム ----
  function react(events) {
    for (const event of events) {
      if (event.type === "fire") {
        if (performance.now() - lastFireSound > 70) {
          sound.play(`fire-${event.tower}`);
          lastFireSound = performance.now();
        }
      } else if (event.type === "kill") {
        sound.play(event.boss ? "boss" : "kill");
      } else if (event.type === "blast" || event.type === "leak" || event.type === "build" || event.type === "upgrade" || event.type === "sell") {
        sound.play(event.type);
      } else if (event.type === "clear") {
        sound.play("clear");
        showBanner(`ウェーブ ${game.wave} クリア！ +${event.bonus}🪙`);
        say(`ウェーブ ${game.wave} を まもったよ！ ボーナス ${event.bonus}コイン。つよくするなら いまが チャンス！`);
      } else if (event.type === "won") {
        sound.play("won");
        showBanner("ぜんぶ まもった！");
      } else if (event.type === "lost") {
        sound.play("lost");
      }
    }
  }

  function uiState() {
    const describe = (pad, withGhost) => {
      const placed = game.placed[pad];
      if (placed) {
        const next = placed.type.levels[placed.level + 1];
        return { pad, range: game.stats(placed).range, color: placed.type.color, nextRange: withGhost && next && next.range > game.stats(placed).range ? next.range : null };
      }
      const type = world.towers[selectedType];
      return { pad, range: type.levels[0].range, color: type.color, ghost: withGhost ? type : null };
    };
    return {
      selected: selectedPad === null || game.finished ? null : describe(selectedPad, true),
      hover: !intro.hidden || hoverPad === null || hoverPad === selectedPad || game.finished ? null : describe(hoverPad, false)
    };
  }

  function advance(delta) {
    const before = { phase: game.phase, life: game.life, coins: game.coins, wave: game.wave };
    game.update(delta);
    const events = game.events.splice(0);
    view.handle(events);
    react(events);
    if (before.phase !== game.phase || before.life !== game.life || before.coins !== game.coins || before.wave !== game.wave) sync();
    view.draw(game, uiState(), delta);
  }

  function frame(now) {
    const delta = previousFrame === null ? 0 : Math.min(.05, (now - previousFrame) / 1000);
    previousFrame = now;
    advance(delta);
    requestAnimationFrame(frame);
  }

  // テスト用：画面の操作テストから 1フレームずつ進められるようにする
  window.GardenApp = { game, world, advance, state: () => ({ selectedType, selectedPad, sellArmed }) };
  sync();
  levelButtons[1].focus({ preventScroll: true });
  requestAnimationFrame(frame);
})();
