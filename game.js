(() => {
  'use strict';

  const BEST_SCORE_KEY = 'narwhalRingsBestScore';
  const LANES = [1 / 6, 1 / 2, 5 / 6];
  const COLORS = ['red', 'blue', 'yellow'];
  const HORN_CAPACITY = 8;
  const HORN_RING_STEP = 15;
  const HORN_RING_BOTTOM = 6;
  const HORN_TIP_CATCH_TOP_OFFSET = 10;
  const HORN_TIP_CATCH_BOTTOM_OFFSET = 34;

  const gameArea = document.getElementById('gameArea');
  const ringsLayer = document.getElementById('ringsLayer');
  const narwhal = document.getElementById('narwhal');
  const horn = document.getElementById('horn');

  const startScreen = document.getElementById('startScreen');
  const pauseScreen = document.getElementById('pauseScreen');
  const gameOverScreen = document.getElementById('gameOverScreen');

  const scoreValue = document.getElementById('scoreValue');
  const ringsValue = document.getElementById('ringsValue');
  const bestValue = document.getElementById('bestValue');
  const startBestValue = document.getElementById('startBestValue');
  const finalScoreValue = document.getElementById('finalScoreValue');
  const finalRingsValue = document.getElementById('finalRingsValue');
  const finalBestValue = document.getElementById('finalBestValue');
  const newRecordText = document.getElementById('newRecordText');

  const startButton = document.getElementById('startButton');
  const resumeButton = document.getElementById('resumeButton');
  const restartButton = document.getElementById('restartButton');

  const state = {
    status: 'start',
    lane: 1,
    score: 0,
    caught: 0,
    best: 0,
    hornStack: [],
    fallingRings: [],
    lastTime: 0,
    spawnTimer: 0,
    spawnDelay: 1050,
    fallSpeed: 220,
    colorBag: [],
  };

  function readBestScore() {
    const value = Number(localStorage.getItem(BEST_SCORE_KEY));
    return Number.isFinite(value) && value > 0 ? value : 0;
  }

  function saveBestScore(value) {
    localStorage.setItem(BEST_SCORE_KEY, String(value));
  }

  function updateBestViews() {
    bestValue.textContent = String(state.best);
    startBestValue.textContent = String(state.best);
  }

  function updateHud() {
    scoreValue.textContent = String(state.score);
    ringsValue.textContent = String(state.caught);
    bestValue.textContent = String(state.best);
  }

  function showOverlay(overlay) {
    startScreen.classList.remove('visible');
    pauseScreen.classList.remove('visible');
    gameOverScreen.classList.remove('visible');

    if (overlay) {
      overlay.classList.add('visible');
    }
  }

  function setNarwhalLane(lane) {
    state.lane = Math.max(0, Math.min(2, lane));
    narwhal.classList.remove('lane-pos-0', 'lane-pos-1', 'lane-pos-2');
    narwhal.classList.add(`lane-pos-${state.lane}`);
  }

  function moveNarwhal(direction) {
    if (state.status !== 'playing') {
      return;
    }

    setNarwhalLane(state.lane + direction);
  }

  function getLaneX(lane) {
    return gameArea.clientWidth * LANES[lane];
  }

  function refillColorBag() {
    state.colorBag = [...COLORS, ...COLORS];

    for (let i = state.colorBag.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [state.colorBag[i], state.colorBag[j]] = [state.colorBag[j], state.colorBag[i]];
    }
  }

  function nextColor() {
    if (state.colorBag.length === 0) {
      refillColorBag();
    }

    return state.colorBag.pop();
  }

  function nextSpawnDelay() {
    const minDelay = Math.max(430, 900 - state.caught * 6);
    const maxDelay = Math.max(650, 1280 - state.caught * 8);
    return minDelay + Math.random() * (maxDelay - minDelay);
  }

  function currentFallSpeed() {
    return Math.min(440, 220 + state.caught * 4);
  }

  function getHornTipCatchZone() {
    const gameRect = gameArea.getBoundingClientRect();
    const hornRect = horn.getBoundingClientRect();
    const hornTipY = hornRect.top - gameRect.top - 14;

    return {
      top: hornTipY - HORN_TIP_CATCH_TOP_OFFSET,
      bottom: hornTipY + HORN_TIP_CATCH_BOTTOM_OFFSET,
    };
  }

  function createFallingRing() {
    const lane = Math.floor(Math.random() * 3);
    const color = nextColor();
    const el = document.createElement('div');

    el.className = `falling-ring ring-${color}`;
    el.style.left = `${getLaneX(lane)}px`;
    el.style.top = '-35px';
    ringsLayer.appendChild(el);

    state.fallingRings.push({
      el,
      lane,
      color,
      y: -35,
      caught: false,
    });
  }

  function clearFallingRings() {
    state.fallingRings.forEach((ring) => ring.el.remove());
    state.fallingRings = [];
  }

  function clearHorn() {
    [...horn.querySelectorAll('.horn-ring')].forEach((el) => el.remove());
  }

  function renderHornStack() {
    clearHorn();

    state.hornStack.forEach((color, index) => {
      const ring = document.createElement('div');
      ring.className = `horn-ring ring-${color}`;
      ring.style.bottom = `${HORN_RING_BOTTOM + index * HORN_RING_STEP}px`;
      horn.appendChild(ring);
    });
  }

  function checkTripleAtEnd() {
    if (state.hornStack.length < 3) {
      return false;
    }

    const last = state.hornStack[state.hornStack.length - 1];
    const second = state.hornStack[state.hornStack.length - 2];
    const third = state.hornStack[state.hornStack.length - 3];

    if (last === second && second === third) {
      state.hornStack.splice(state.hornStack.length - 3, 3);
      state.score += 3;
      return true;
    }

    return false;
  }

  function catchRing(ring) {
    ring.caught = true;
    ring.el.remove();

    state.hornStack.push(ring.color);
    state.caught += 1;
    state.score += 1;

    checkTripleAtEnd();
    renderHornStack();
    updateHud();

    if (state.hornStack.length >= HORN_CAPACITY) {
      finishGame();
    }
  }

  function updateFallingRings(delta) {
    const areaHeight = gameArea.clientHeight;
    const missY = areaHeight + 60;
    const speed = currentFallSpeed();
    const hornTipZone = getHornTipCatchZone();

    for (let i = state.fallingRings.length - 1; i >= 0; i -= 1) {
      const ring = state.fallingRings[i];
      ring.y += speed * delta;
      ring.el.style.top = `${ring.y}px`;
      ring.el.style.left = `${getLaneX(ring.lane)}px`;

      const isInHornTipZone = ring.y >= hornTipZone.top && ring.y <= hornTipZone.bottom;

      if (!ring.caught && ring.lane === state.lane && isInHornTipZone) {
        state.fallingRings.splice(i, 1);
        catchRing(ring);
        continue;
      }

      if (ring.y > missY) {
        ring.el.remove();
        state.fallingRings.splice(i, 1);
      }
    }
  }

  function gameLoop(timestamp) {
    if (!state.lastTime) {
      state.lastTime = timestamp;
    }

    const delta = Math.min((timestamp - state.lastTime) / 1000, 0.04);
    state.lastTime = timestamp;

    if (state.status === 'playing') {
      state.spawnTimer -= delta * 1000;

      if (state.spawnTimer <= 0) {
        createFallingRing();
        state.spawnTimer = nextSpawnDelay();
      }

      updateFallingRings(delta);
    }

    requestAnimationFrame(gameLoop);
  }

  function resetGame() {
    state.status = 'playing';
    state.lane = 1;
    state.score = 0;
    state.caught = 0;
    state.hornStack = [];
    state.lastTime = 0;
    state.spawnTimer = 350;
    state.spawnDelay = 1050;
    state.fallSpeed = 220;
    state.colorBag = [];

    clearFallingRings();
    clearHorn();
    setNarwhalLane(1);
    updateHud();
    showOverlay(null);
  }

  function finishGame() {
    state.status = 'gameover';
    clearFallingRings();

    const oldBest = state.best;
    let isNewRecord = false;

    if (state.score > state.best) {
      state.best = state.score;
      saveBestScore(state.best);
      isNewRecord = true;
    }

    finalScoreValue.textContent = String(state.score);
    finalRingsValue.textContent = String(state.caught);
    finalBestValue.textContent = String(state.best);
    newRecordText.classList.toggle('hidden', !isNewRecord || oldBest === state.best && !isNewRecord);

    updateBestViews();
    updateHud();
    showOverlay(gameOverScreen);
  }

  function togglePause() {
    if (state.status === 'playing') {
      state.status = 'paused';
      showOverlay(pauseScreen);
      return;
    }

    if (state.status === 'paused') {
      state.status = 'playing';
      state.lastTime = 0;
      showOverlay(null);
    }
  }

  function handleKeydown(event) {
    if (event.key === 'ArrowLeft' || event.key.toLowerCase() === 'a') {
      event.preventDefault();
      moveNarwhal(-1);
      return;
    }

    if (event.key === 'ArrowRight' || event.key.toLowerCase() === 'd') {
      event.preventDefault();
      moveNarwhal(1);
      return;
    }

    if (event.code === 'Space') {
      event.preventDefault();

      if (state.status === 'start' || state.status === 'gameover') {
        resetGame();
      } else {
        togglePause();
      }
    }
  }

  function handlePointer(event) {
    if (state.status !== 'playing') {
      return;
    }

    const rect = gameArea.getBoundingClientRect();
    const x = event.clientX - rect.left;

    if (x < rect.width / 2) {
      moveNarwhal(-1);
    } else {
      moveNarwhal(1);
    }
  }

  function init() {
    state.best = readBestScore();
    updateBestViews();
    updateHud();
    setNarwhalLane(1);

    startButton.addEventListener('click', resetGame);
    restartButton.addEventListener('click', resetGame);
    resumeButton.addEventListener('click', togglePause);
    document.addEventListener('keydown', handleKeydown);
    gameArea.addEventListener('pointerdown', handlePointer);

    requestAnimationFrame(gameLoop);
  }

  init();
})();
