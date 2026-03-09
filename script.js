(() => {
  "use strict";

  const canvas = document.getElementById("board");
  const ctx = canvas.getContext("2d", { alpha: false });

  const elScore = document.getElementById("score");
  const elBest = document.getElementById("best");
  const elTime = document.getElementById("time");
  const elOverlay = document.getElementById("overlay");
  const elOverlayTitle = document.getElementById("overlayTitle");
  const elOverlayText = document.getElementById("overlayText");
  const btnStart = document.getElementById("btnStart");
  const btnHow = document.getElementById("btnHow");
  const elHelp = document.getElementById("help");

  const btnPause = document.getElementById("btnPause");
  const btnRestart = document.getElementById("btnRestart");
  const selSpeed = document.getElementById("speed");
  const chkWrap = document.getElementById("wrapWalls");
  const selMode = document.getElementById("mode");
  const chkShowPad = document.getElementById("showPad");
  const chkSound = document.getElementById("enableSound");
  const chkVibrate = document.getElementById("enableVibrate");
  const chkReduceMotion = document.getElementById("reduceMotion");
  const selTheme = document.getElementById("theme");
  const elDpad = document.getElementById("dpad");
  const elLeaderboard = document.getElementById("leaderboard");
  const elStats = document.getElementById("stats");

  const STORAGE_BEST = "snake_best_v1";
  const STORAGE_SETTINGS = "snake_settings_v1";
  const STORAGE_STATS = "snake_stats_v1";
  const STORAGE_LEADERBOARD = "snake_leaderboard_v1";

  const MODES = {
    classic: { id: "classic", label: "Classic", timed: false, duration: 0, obstacles: false, wrap: false },
    wrap: { id: "wrap", label: "No walls", timed: false, duration: 0, obstacles: false, wrap: true },
    timed: { id: "timed", label: "Timed 60s", timed: true, duration: 60, obstacles: false, wrap: false },
    obstacles: { id: "obstacles", label: "Obstacles", timed: false, duration: 0, obstacles: true, wrap: false },
  };

  const grid = {
    cols: 24,
    rows: 24,
  };

  const THEMES = {
    neon: {
      bg0: "#070A12",
      bg1: "#0B1020",
      gridA: "rgba(255,255,255,0.05)",
      gridB: "rgba(255,255,255,0.025)",
      snakeHead: "#2DE2E6",
      snakeBody: "#7C5CFF",
      food: "#FF4D6D",
      foodGlow: "rgba(255,77,109,0.25)",
      text: "#EAF0FF",
      obstacle: "#F7B731",
      powerSlow: "#2DE2E6",
      powerDouble: "#FF9F1C",
    },
    retro: {
      bg0: "#041C32",
      bg1: "#04293A",
      gridA: "rgba(255,255,255,0.04)",
      gridB: "rgba(255,255,255,0.015)",
      snakeHead: "#E9C46A",
      snakeBody: "#2A9D8F",
      food: "#E76F51",
      foodGlow: "rgba(231,111,81,0.25)",
      text: "#F1FAEE",
      obstacle: "#264653",
      powerSlow: "#A8DADC",
      powerDouble: "#F4A261",
    },
    dark: {
      bg0: "#050608",
      bg1: "#050608",
      gridA: "rgba(255,255,255,0.04)",
      gridB: "rgba(255,255,255,0.02)",
      snakeHead: "#F8F9FA",
      snakeBody: "#ADB5BD",
      food: "#FF6B6B",
      foodGlow: "rgba(255,107,107,0.25)",
      text: "#F8F9FA",
      obstacle: "#343A40",
      powerSlow: "#4DABF7",
      powerDouble: "#FF922B",
    },
  };

  const colors = { ...THEMES.neon };

  const defaultSettings = {
    sound: true,
    vibrate: false,
    reduceMotion: false,
    theme: "neon",
    mode: "classic",
    showPad: false,
  };

  const defaultStats = {
    gamesPlayed: 0,
    totalTime: 0,
    highestScore: 0,
    longestRun: 0,
  };

  let settings = loadSettings();
  let stats = loadStats();
  let leaderboard = loadLeaderboard();

  let state = makeFreshState();
  let rafId = null;
  let lastTs = 0;
  let accumulator = 0;

  const devicePixelRatioSafe = Math.max(1, Math.min(3, window.devicePixelRatio || 1));

  function loadSettings() {
    try {
      const raw = localStorage.getItem(STORAGE_SETTINGS);
      if (!raw) return { ...defaultSettings };
      const parsed = JSON.parse(raw);
      return { ...defaultSettings, ...parsed };
    } catch {
      return { ...defaultSettings };
    }
  }

  function saveSettings() {
    try {
      localStorage.setItem(STORAGE_SETTINGS, JSON.stringify(settings));
    } catch {
      // ignore
    }
  }

  function loadStats() {
    try {
      const raw = localStorage.getItem(STORAGE_STATS);
      if (!raw) return { ...defaultStats };
      const parsed = JSON.parse(raw);
      return { ...defaultStats, ...parsed };
    } catch {
      return { ...defaultStats };
    }
  }

  function saveStats() {
    try {
      localStorage.setItem(STORAGE_STATS, JSON.stringify(stats));
    } catch {
      // ignore
    }
  }

  function loadLeaderboard() {
    try {
      const raw = localStorage.getItem(STORAGE_LEADERBOARD);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveLeaderboard() {
    try {
      localStorage.setItem(STORAGE_LEADERBOARD, JSON.stringify(leaderboard.slice(0, 10)));
    } catch {
      // ignore
    }
  }

  function makeFreshState() {
    const start = { x: Math.floor(grid.cols / 2), y: Math.floor(grid.rows / 2) };
    return {
      running: false,
      paused: false,
      over: false,
      wrapWalls: false,
      speed: 9,
      score: 0,
      time: 0,
      best: loadBest(),
      dir: { x: 1, y: 0 },
      nextDir: { x: 1, y: 0 },
      snake: [
        { x: start.x - 1, y: start.y },
        { x: start.x, y: start.y },
        { x: start.x + 1, y: start.y },
      ],
      grow: 0,
      food: { x: 3, y: 3 },
      inputLocked: false,
      mode: settings.mode || "classic",
      obstacles: [],
      powerUp: null,
      powerUpType: null,
      effects: {
        slowUntil: 0,
        doubleUntil: 0,
      },
      baseSpeed: Number(selSpeed && selSpeed.value) || 9,
    };
  }

  function loadBest() {
    const raw = localStorage.getItem(STORAGE_BEST);
    const n = raw ? Number(raw) : 0;
    return Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
  }

  function saveBest(best) {
    localStorage.setItem(STORAGE_BEST, String(best));
  }

  function resizeCanvasToDisplaySize() {
    const cssPx = Math.floor(canvas.getBoundingClientRect().width);
    const target = Math.max(320, Math.min(860, cssPx));
    const px = Math.floor(target * devicePixelRatioSafe);
    if (canvas.width !== px || canvas.height !== px) {
      canvas.width = px;
      canvas.height = px;
    }
  }

  function cellSize() {
    return Math.floor(canvas.width / grid.cols);
  }

  function clamp(n, min, max) {
    return Math.max(min, Math.min(max, n));
  }

  function sameCell(a, b) {
    return a.x === b.x && a.y === b.y;
  }

  function inSnake(cell) {
    return state.snake.some((s) => sameCell(s, cell));
  }

  function cellBlocked(cell) {
    if (inSnake(cell)) return true;
    if (state.obstacles && state.obstacles.some((o) => sameCell(o, cell))) return true;
    if (state.powerUp && sameCell(state.powerUp, cell)) return true;
    return false;
  }

  function randomEmptyCell() {
    // Try fast random sampling first; fall back to scan if packed.
    for (let i = 0; i < 4000; i++) {
      const c = { x: (Math.random() * grid.cols) | 0, y: (Math.random() * grid.rows) | 0 };
      if (!cellBlocked(c)) return c;
    }
    for (let y = 0; y < grid.rows; y++) {
      for (let x = 0; x < grid.cols; x++) {
        const c = { x, y };
        if (!cellBlocked(c)) return c;
      }
    }
    return { x: 0, y: 0 };
  }

  function updateHud() {
    elScore.textContent = String(state.score);
    elBest.textContent = String(state.best);
    if (elTime) elTime.textContent = formatTime(state.time);
    btnPause.textContent = state.paused ? "Resume" : "Pause";
    renderLeaderboard();
    renderStats();
  }

  function formatTime(seconds) {
    const total = Math.max(0, Math.floor(seconds || 0));
    const mins = Math.floor(total / 60);
    const secs = total % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  }

  function renderLeaderboard() {
    if (!elLeaderboard) return;
    if (!leaderboard.length) {
      elLeaderboard.innerHTML = "<li>No scores yet. Play a game!</li>";
      return;
    }
    elLeaderboard.innerHTML = leaderboard
      .slice(0, 5)
      .map((run, idx) => {
        const place = idx + 1;
        const label = run.mode === "timed" ? "Timed" : run.mode.charAt(0).toUpperCase() + run.mode.slice(1);
        return `<li>#${place} – ${run.score} pts · ${formatTime(run.time)} · <span class="muted">${label}</span></li>`;
      })
      .join("");
  }

  function renderStats() {
    if (!elStats) return;
    if (!stats.gamesPlayed) {
      elStats.textContent = "No games played yet.";
      return;
    }
    const avgTime = stats.gamesPlayed ? stats.totalTime / stats.gamesPlayed : 0;
    elStats.innerHTML = [
      `Games: <strong>${stats.gamesPlayed}</strong>`,
      `Best score: <strong>${stats.highestScore}</strong>`,
      `Longest run: <strong>${formatTime(stats.longestRun)}</strong>`,
      `Avg time: <strong>${formatTime(avgTime)}</strong>`,
    ].join("<br />");
  }

  function showOverlay(kind) {
    elOverlay.hidden = false;
    if (kind === "start") {
      elOverlayTitle.textContent = "Snake";
      elOverlayText.innerHTML =
        "Press <kbd>Enter</kbd> to start. Use <kbd>WASD</kbd> or <kbd>←↑→↓</kbd>.";
      btnStart.textContent = "Start";
    } else if (kind === "paused") {
      elOverlayTitle.textContent = "Paused";
      elOverlayText.innerHTML = "Press <kbd>Space</kbd> to continue.";
      btnStart.textContent = "Resume";
    } else if (kind === "gameover") {
      elOverlayTitle.textContent = "Game over";
      elOverlayText.innerHTML = `Score: <strong>${state.score}</strong> · Time: <strong>${formatTime(
        state.time,
      )}</strong> · Press <kbd>R</kbd> to restart.`;
      btnStart.textContent = "Play again";
    }
  }

  function hideOverlay() {
    elOverlay.hidden = true;
    elHelp.hidden = true;
  }

  function startGame() {
    if (state.over) {
      restartGame();
    }
    state.running = true;
    state.paused = false;
    hideOverlay();
    updateHud();
    ensureLoop();
  }

  function pauseToggle() {
    if (!state.running) return;
    state.paused = !state.paused;
    updateHud();
    if (state.paused) showOverlay("paused");
    else hideOverlay();
  }

  function restartGame() {
    const best = state.best;
    state = makeFreshState();
    state.best = best;
    state.baseSpeed = Number(selSpeed && selSpeed.value) || 9;
    state.speed = state.baseSpeed;
    state.wrapWalls = chkWrap.checked;
    state.mode = settings.mode || "classic";
    state.food = randomEmptyCell();
    state.time = 0;
    state.running = true;
    state.paused = false;
    state.over = false;
    hideOverlay();
    updateHud();
    ensureLoop();
  }

  function gameOver() {
    state.running = false;
    state.paused = false;
    state.over = true;
    // Update stats and leaderboard.
    stats.gamesPlayed += 1;
    stats.totalTime += state.time;
    stats.highestScore = Math.max(stats.highestScore, state.score);
    stats.longestRun = Math.max(stats.longestRun, state.time);
    saveStats();

    leaderboard.push({
      score: state.score,
      time: state.time,
      mode: state.mode,
    });
    leaderboard.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return a.time - b.time;
    });
    leaderboard = leaderboard.slice(0, 10);
    saveLeaderboard();

    showOverlay("gameover");
    playFeedback("gameover");
  }

  function trySetDirection(dx, dy) {
    if (!state.running || state.paused || state.over) return;
    if (state.inputLocked) return;
    // Disallow reversing direction directly.
    if (dx === -state.dir.x && dy === -state.dir.y) return;
    state.nextDir = { x: dx, y: dy };
    state.inputLocked = true;
  }

  function tick() {
    state.dir = state.nextDir;

    const head = state.snake[state.snake.length - 1];
    let nx = head.x + state.dir.x;
    let ny = head.y + state.dir.y;

    if (state.wrapWalls) {
      nx = (nx + grid.cols) % grid.cols;
      ny = (ny + grid.rows) % grid.rows;
    } else {
      if (nx < 0 || ny < 0 || nx >= grid.cols || ny >= grid.rows) {
        gameOver();
        return;
      }
    }

    const nextHead = { x: nx, y: ny };

    // Tail moves unless we're growing; allow moving into the current tail cell
    // because it will vacate on this tick.
    const tail = state.snake[0];
    const willRemoveTail = state.grow === 0;
    const hitsSelf = state.snake.some((seg, idx) => {
      const isTail = idx === 0;
      if (isTail && willRemoveTail) return false;
      return sameCell(seg, nextHead);
    });
    if (hitsSelf) {
      gameOver();
      return;
    }

    // Obstacles collision.
    if (state.obstacles && state.obstacles.some((o) => sameCell(o, nextHead))) {
      gameOver();
      return;
    }

    state.snake.push(nextHead);

    if (sameCell(nextHead, state.food)) {
      state.grow += 2;
      const gain = state.effects.doubleUntil > state.time ? 20 : 10;
      state.score += gain;
      if (state.score > state.best) {
        state.best = state.score;
        saveBest(state.best);
      }
      state.food = randomEmptyCell();

      // Difficulty ramp: gently increase speed over time.
      const bonus = Math.floor(state.score / 40);
      state.speed = state.baseSpeed + bonus;

      // In obstacle mode, occasionally spawn a new obstacle.
      if (state.mode === "obstacles") {
        spawnObstacle();
      }

      // Chance to spawn a power-up when eating food.
      maybeSpawnPowerUp();
      playFeedback("eat");
    }

    if (state.grow > 0) state.grow--;
    else state.snake.shift();

    // Power-up collision.
    if (state.powerUp && sameCell(nextHead, state.powerUp)) {
      applyPowerUp(state.powerUpType);
      state.powerUp = null;
      state.powerUpType = null;
    }
    state.inputLocked = false;
  }

  function draw() {
    resizeCanvasToDisplaySize();
    const cs = cellSize();
    const pad = Math.floor(cs * 0.18);

    const w = canvas.width;
    const h = canvas.height;

    // Background gradient.
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, colors.bg0);
    g.addColorStop(1, colors.bg1);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // Grid.
    for (let y = 0; y < grid.rows; y++) {
      for (let x = 0; x < grid.cols; x++) {
        ctx.fillStyle = (x + y) % 2 === 0 ? colors.gridA : colors.gridB;
        ctx.fillRect(x * cs, y * cs, cs, cs);
      }
    }

    // Food.
    const fx = state.food.x * cs;
    const fy = state.food.y * cs;
    ctx.fillStyle = colors.foodGlow;
    ctx.beginPath();
    ctx.arc(fx + cs / 2, fy + cs / 2, cs * 0.52, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = colors.food;
    roundRect(ctx, fx + pad, fy + pad, cs - pad * 2, cs - pad * 2, Math.floor(cs * 0.28));
    ctx.fill();

    // Power-up (if any).
    if (state.powerUp) {
      const px = state.powerUp.x * cs;
      const py = state.powerUp.y * cs;
      const isSlow = state.powerUpType === "slow";
      ctx.fillStyle = isSlow ? colors.powerSlow : colors.powerDouble;
      ctx.beginPath();
      ctx.arc(px + cs / 2, py + cs / 2, cs * 0.32, 0, Math.PI * 2);
      ctx.fill();
    }

    // Obstacles.
    if (state.obstacles && state.obstacles.length) {
      ctx.fillStyle = colors.obstacle;
      for (const o of state.obstacles) {
        const ox = o.x * cs;
        const oy = o.y * cs;
        roundRect(ctx, ox + pad, oy + pad, cs - pad * 2, cs - pad * 2, Math.floor(cs * 0.2));
        ctx.fill();
      }
    }

    // Snake.
    for (let i = 0; i < state.snake.length; i++) {
      const s = state.snake[i];
      const isHead = i === state.snake.length - 1;
      const sx = s.x * cs;
      const sy = s.y * cs;
      ctx.fillStyle = isHead ? colors.snakeHead : colors.snakeBody;
      roundRect(ctx, sx + pad, sy + pad, cs - pad * 2, cs - pad * 2, Math.floor(cs * 0.34));
      ctx.fill();

      if (isHead) {
        // Eyes (subtle).
        ctx.fillStyle = "rgba(7,10,18,0.65)";
        const ex = sx + cs / 2;
        const ey = sy + cs / 2;
        const eyeOff = cs * 0.16;
        const r = cs * 0.08;
        const facing = state.dir;
        const ox = clamp(facing.x, -1, 1) * eyeOff;
        const oy = clamp(facing.y, -1, 1) * eyeOff;
        ctx.beginPath();
        ctx.arc(ex - eyeOff + ox, ey - eyeOff + oy, r, 0, Math.PI * 2);
        ctx.arc(ex + eyeOff + ox, ey - eyeOff + oy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Subtle vignette.
    const vg = ctx.createRadialGradient(w / 2, h / 2, w * 0.18, w / 2, h / 2, w * 0.72);
    vg.addColorStop(0, "rgba(0,0,0,0)");
    vg.addColorStop(1, "rgba(0,0,0,0.34)");
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, w, h);
  }

  function roundRect(context, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    context.beginPath();
    context.moveTo(x + rr, y);
    context.arcTo(x + w, y, x + w, y + h, rr);
    context.arcTo(x + w, y + h, x, y + h, rr);
    context.arcTo(x, y + h, x, y, rr);
    context.arcTo(x, y, x + w, y, rr);
    context.closePath();
  }

  function spawnObstacle() {
    if (!state.obstacles) state.obstacles = [];
    if (state.obstacles.length >= Math.floor((grid.cols * grid.rows) / 6)) return;
    const cell = randomEmptyCell();
    state.obstacles.push(cell);
  }

  function maybeSpawnPowerUp() {
    // Roughly 20% chance to spawn, only one at a time.
    if (state.powerUp) return;
    if (Math.random() > 0.2) return;
    const cell = randomEmptyCell();
    const type = Math.random() < 0.5 ? "slow" : "double";
    state.powerUp = cell;
    state.powerUpType = type;
  }

  function applyPowerUp(type) {
    if (!type) return;
    const now = state.time;
    if (type === "slow") {
      state.effects.slowUntil = now + 8;
    } else if (type === "double") {
      state.effects.doubleUntil = now + 10;
    }
    playFeedback("power");
  }

  function effectiveSpeed() {
    let s = state.speed;
    if (state.effects.slowUntil > state.time) s *= 0.6;
    return s;
  }

  function applyTheme(id) {
    const theme = THEMES[id] || THEMES.neon;
    Object.assign(colors, theme);
    document.body.dataset.theme = id;
  }

  function playFeedback(kind) {
    if (!settings.sound && !settings.vibrate) return;
    if (settings.vibrate && navigator.vibrate) {
      if (kind === "power") navigator.vibrate(40);
      else if (kind === "eat") navigator.vibrate(20);
      else if (kind === "gameover") navigator.vibrate([0, 60, 40, 60]);
    }
    if (!settings.sound) return;
    try {
      const ctxAudio = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctxAudio.createOscillator();
      const gain = ctxAudio.createGain();
      osc.connect(gain);
      gain.connect(ctxAudio.destination);
      let freq = 440;
      let duration = 0.12;
      if (kind === "eat") {
        freq = 740;
      } else if (kind === "power") {
        freq = 520;
        duration = 0.18;
      } else if (kind === "gameover") {
        freq = 180;
        duration = 0.3;
      }
      osc.frequency.value = freq;
      const now = ctxAudio.currentTime;
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch {
      // ignore
    }
  }

  function ensureLoop() {
    if (rafId !== null) return;
    lastTs = performance.now();
    accumulator = 0;
    rafId = requestAnimationFrame(loop);
  }

  function stopLoop() {
    if (rafId !== null) cancelAnimationFrame(rafId);
    rafId = null;
  }

  function loop(ts) {
    rafId = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;

    const active = state.running && !state.paused && !state.over;
    if (!active) {
      draw();
      updateHud();
      return;
    }

    state.time += dt;
    accumulator += dt;
    const step = 1 / clamp(effectiveSpeed(), 4, 24);
    while (accumulator >= step) {
      tick();
      accumulator -= step;
      if (!state.running) break;
    }
    draw();
    updateHud();
  }

  function onKeyDown(e) {
    const key = e.key.toLowerCase();
    if (key === " " || key === "spacebar") {
      e.preventDefault();
      if (!state.running && !state.over) startGame();
      else pauseToggle();
      return;
    }
    if (key === "enter") {
      if (!state.running) startGame();
      return;
    }
    if (key === "r") {
      restartGame();
      return;
    }

    if (key === "arrowup" || key === "w") trySetDirection(0, -1);
    else if (key === "arrowdown" || key === "s") trySetDirection(0, 1);
    else if (key === "arrowleft" || key === "a") trySetDirection(-1, 0);
    else if (key === "arrowright" || key === "d") trySetDirection(1, 0);
  }

  // Touch / pointer swipe
  let pointerActive = false;
  let startPt = { x: 0, y: 0 };
  canvas.addEventListener("pointerdown", (e) => {
    pointerActive = true;
    startPt = { x: e.clientX, y: e.clientY };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointerup", (e) => {
    if (!pointerActive) return;
    pointerActive = false;
    const endPt = { x: e.clientX, y: e.clientY };
    const dx = endPt.x - startPt.x;
    const dy = endPt.y - startPt.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 18) {
      // On mobile, tapping the board shouldn't pause accidentally.
      // Use the Pause button / Space to pause; tap only starts.
      if (!state.running && !state.over) startGame();
      return;
    }
    if (Math.abs(dx) > Math.abs(dy)) {
      trySetDirection(dx > 0 ? 1 : -1, 0);
    } else {
      trySetDirection(0, dy > 0 ? 1 : -1);
    }
  });

  canvas.addEventListener("pointercancel", () => {
    pointerActive = false;
  });

  // On-screen D-pad buttons.
  if (elDpad) {
    elDpad.addEventListener("click", (e) => {
      const btn = e.target.closest(".pad-btn");
      if (!btn) return;
      const dir = btn.getAttribute("data-dir");
      if (dir === "up") trySetDirection(0, -1);
      else if (dir === "down") trySetDirection(0, 1);
      else if (dir === "left") trySetDirection(-1, 0);
      else if (dir === "right") trySetDirection(1, 0);
    });
  }

  btnStart.addEventListener("click", () => {
    if (state.paused) pauseToggle();
    else startGame();
  });
  btnHow.addEventListener("click", () => {
    elHelp.hidden = !elHelp.hidden;
  });

  // Make the overlay itself tappable to start/resume.
  elOverlay.addEventListener("click", (e) => {
    if (e.target && e.target.closest && e.target.closest("button, a, select, input, label")) return;
    if (state.over) restartGame();
    else if (!state.running) startGame();
    else if (state.paused) pauseToggle();
  });
  btnPause.addEventListener("click", () => {
    if (!state.running && !state.over) startGame();
    else pauseToggle();
  });
  btnRestart.addEventListener("click", () => restartGame());
  selSpeed.addEventListener("change", () => {
    state.speed = Number(selSpeed.value) || 9;
    state.baseSpeed = state.speed;
  });
  chkWrap.addEventListener("change", () => {
    state.wrapWalls = chkWrap.checked;
  });

  if (selMode) {
    selMode.addEventListener("change", () => {
      const next = selMode.value in MODES ? selMode.value : "classic";
      settings.mode = next;
      saveSettings();
      state.mode = next;
      // Some modes imply wrap walls or timed limit.
      const cfg = MODES[next];
      if (cfg.wrap) {
        state.wrapWalls = true;
        if (chkWrap) chkWrap.checked = true;
      }
    });
  }

  if (chkShowPad) {
    chkShowPad.addEventListener("change", () => {
      settings.showPad = chkShowPad.checked;
      saveSettings();
      if (elDpad) elDpad.hidden = !chkShowPad.checked;
    });
  }

  if (chkSound) {
    chkSound.addEventListener("change", () => {
      settings.sound = chkSound.checked;
      saveSettings();
    });
  }

  if (chkVibrate) {
    chkVibrate.addEventListener("change", () => {
      settings.vibrate = chkVibrate.checked;
      saveSettings();
    });
  }

  if (chkReduceMotion) {
    chkReduceMotion.addEventListener("change", () => {
      settings.reduceMotion = chkReduceMotion.checked;
      saveSettings();
      document.body.classList.toggle("reduce-motion", settings.reduceMotion);
    });
  }

  if (selTheme) {
    selTheme.addEventListener("change", () => {
      const next = selTheme.value in THEMES ? selTheme.value : "neon";
      settings.theme = next;
      saveSettings();
      applyTheme(next);
    });
  }

  window.addEventListener("keydown", onKeyDown, { passive: false });
  window.addEventListener("resize", () => draw());

  // PWA offline support (works on HTTPS / localhost).
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    });
  }

  // Init
  state.speed = Number(selSpeed.value) || 9;
  state.wrapWalls = chkWrap.checked;
  state.food = randomEmptyCell();
  updateHud();
  showOverlay("start");
  draw();
  stopLoop();
})();
