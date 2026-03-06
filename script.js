/**
 * ============================================
 * VÒNG QUAY TRÚNG THƯỞNG — Main Game Script
 * ============================================
 *
 * Features:
 * - Canvas-based spinning wheel with easing animation
 * - Three game modes: Wheel Spin, Card Flip, Lucky Box
 * - Probability-weighted prize selection
 * - Admin panel (add / delete / reset prizes)
 * - LocalStorage persistence (prizes + history)
 * - Confetti celebration effects
 * - LED lights decoration around the wheel
 * - Toast notifications
 * - Fully responsive design
 */

/* ================================================================
   SECTION 1: CONSTANTS
   ================================================================ */

/** LocalStorage keys */
const STORAGE_KEYS = {
  PRIZES: 'luckywheel_prizes',
  HISTORY: 'luckywheel_history'
};

/** Vibrant color palette for wheel segments */
const WHEEL_COLORS = [
  '#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7',
  '#DDA0DD', '#98D8C8', '#F7DC6F', '#BB8FCE', '#85C1E9',
  '#FF9FF3', '#54A0FF', '#5F27CD', '#01a3a4', '#C44569'
];

/** Confetti particle colors */
const CONFETTI_COLORS = [
  '#ff6b6b', '#ffd700', '#00d4ff', '#2ed573', '#ff6348',
  '#a55eea', '#ff4757', '#1e90ff', '#ff9ff3', '#ffeaa7'
];

/** CSS class names for lucky-box color variations */
const BOX_COLORS = [
  'box-color-0', 'box-color-1', 'box-color-2',
  'box-color-3', 'box-color-4', 'box-color-5'
];

/** Human-readable mode labels for history display */
const MODE_LABELS = {
  wheel: '🎡 Wheel',
  card: '🃏 Card',
  box: '📦 Box'
};

/* ================================================================
   SECTION 2: GAME STATE
   ================================================================ */

let currentPrizes = [];       // Active prizes still in the game
let history = [];             // Array of { id, name, image, description, time, mode }
let currentMode = 'wheel';    // 'wheel' | 'card' | 'box'

// Wheel-specific state
let wheelState = 'idle';      // 'idle' | 'spinning' | 'stopping'
let wheelRotation = 0;        // Current cumulative rotation (degrees)
let wheelVelocity = 0;        // Angular velocity during free spin (deg/frame)
let targetRotation = 0;       // Where the wheel should stop
let animFrameId = null;       // requestAnimationFrame ID

// Card / Box busy flags (prevent double-click)
let isCardBusy = false;
let isBoxBusy = false;

// Confetti instance (initialized in init)
let confetti = null;

// LED blink interval
let ledInterval = null;

// Audio
let currentAudio = null;          // Currently playing HTMLAudioElement
let availableAudio = [];          // Indices of songs not yet played this game

/* ================================================================
   SECTION 3: DOM REFERENCES (cached for performance)
   ================================================================ */

const DOM = {};

function cacheDOM() {
  DOM.wheelCanvas    = document.getElementById('wheel-canvas');
  DOM.spinBtn        = document.getElementById('spin-btn');
  DOM.spinBtnText    = document.querySelector('.btn-spin-text');
  DOM.spinBtnIcon    = document.querySelector('.btn-spin-icon');
  DOM.spinHint       = document.getElementById('spin-hint');
  DOM.cardsGrid      = document.getElementById('cards-grid');
  DOM.boxesGrid      = document.getElementById('boxes-grid');
  DOM.prizeList      = document.getElementById('prize-list');
  DOM.prizeCount     = document.getElementById('prize-count');
  DOM.historyList    = document.getElementById('history-list');
  DOM.noPrizesMsg    = document.getElementById('no-prizes-msg');
  DOM.modalOverlay   = document.getElementById('modal-overlay');
  DOM.modalPrizeName = document.getElementById('modal-prize-name');
  DOM.modalPrizeImage = document.getElementById('modal-prize-image');
  DOM.modalPrizeDesc = document.getElementById('modal-prize-desc');
  DOM.modalDetail    = document.getElementById('modal-detail');
  DOM.wheelLeds      = document.getElementById('wheel-leds');
  DOM.confettiCanvas = document.getElementById('confetti-canvas');
  DOM.inputName      = document.getElementById('input-name');
  DOM.inputDesc      = document.getElementById('input-desc');
  DOM.inputImage     = document.getElementById('input-image');
  DOM.inputProb      = document.getElementById('input-prob');
}

/* ================================================================
   SECTION 4: INITIALIZATION
   ================================================================ */

function init() {
  cacheDOM();
  loadState();
  confetti = new ConfettiEffect(DOM.confettiCanvas);

  // Wait one frame so CSS layout is fully computed
  requestAnimationFrame(() => {
    createLEDs();
    drawWheel();
    renderPrizeList();
    renderHistory();
    setupCards();
    setupBoxes();
    updateNoPrizesVisibility();
  });

  setupEventListeners();

  // Debounced resize handler
  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      createLEDs();
      drawWheel();
    }, 200);
  });
}

/* ================================================================
   SECTION 5: LOCAL STORAGE
   ================================================================ */

/** Load prizes and history from localStorage (or default) */
function loadState() {
  try {
    const savedPrizes  = localStorage.getItem(STORAGE_KEYS.PRIZES);
    const savedHistory = localStorage.getItem(STORAGE_KEYS.HISTORY);

    currentPrizes = savedPrizes
      ? JSON.parse(savedPrizes)
      : JSON.parse(JSON.stringify(defaultPrizes));   // deep clone defaults

    history = savedHistory ? JSON.parse(savedHistory) : [];
  } catch (e) {
    console.warn('localStorage load error:', e);
    currentPrizes = JSON.parse(JSON.stringify(defaultPrizes));
    history = [];
  }
}

/** Persist current state to localStorage */
function saveState() {
  try {
    localStorage.setItem(STORAGE_KEYS.PRIZES, JSON.stringify(currentPrizes));
    localStorage.setItem(STORAGE_KEYS.HISTORY, JSON.stringify(history));
  } catch (e) {
    console.warn('localStorage save error:', e);
  }
}

/* ================================================================
   SECTION 6: WHEEL CANVAS DRAWING
   ================================================================ */

/**
 * Draw the current prize wheel onto the canvas.
 * Called once at init and whenever the prize list changes.
 */
function drawWheel() {
  const canvas = DOM.wheelCanvas;
  if (!canvas) return;

  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;

  // Compute usable canvas size from parent (wheel-frame has 12px padding)
  const frame = canvas.parentElement;
  const frameSize = frame ? frame.clientWidth : 356;
  const size = Math.max(frameSize - 24, 100);

  // High-DPI resolution
  canvas.width  = size * dpr;
  canvas.height = size * dpr;
  canvas.style.width  = size + 'px';
  canvas.style.height = size + 'px';
  ctx.scale(dpr, dpr);

  const cx = size / 2;
  const cy = size / 2;
  const outerRadius = size / 2 - 5;
  const N = currentPrizes.length;

  ctx.clearRect(0, 0, size, size);

  /* --- Empty state --- */
  if (N === 0) {
    ctx.beginPath();
    ctx.arc(cx, cy, outerRadius, 0, Math.PI * 2);
    ctx.fillStyle = '#2a2a4a';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.15)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.font = 'bold 15px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Không có giải', cx, cy);
    return;
  }

  const segAngle = (2 * Math.PI) / N;
  const TOP = -Math.PI / 2; // Start drawing from 12 o'clock

  /* --- Segment fills + borders --- */
  for (let i = 0; i < N; i++) {
    const a0 = TOP + i * segAngle;
    const a1 = a0 + segAngle;

    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, outerRadius, a0, a1);
    ctx.closePath();

    ctx.fillStyle = WHEEL_COLORS[i % WHEEL_COLORS.length];
    ctx.fill();

    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  /* --- Prize labels (emoji + name) --- */
  for (let i = 0; i < N; i++) {
    const midAngle = TOP + i * segAngle + segAngle / 2;
    const prize = currentPrizes[i];

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(midAngle);

    // Readable shadow
    ctx.shadowColor = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = 3;
    ctx.shadowOffsetX = 1;
    ctx.shadowOffsetY = 1;

    // Emoji near outer edge
    const emojiSize = Math.min(26, Math.max(14, segAngle * outerRadius * 0.058));
    ctx.font = `${emojiSize}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const emojiStr = isImageUrl(prize.image) ? '🎁' : (prize.image || '🎁');
    ctx.fillText(emojiStr, outerRadius * 0.78, 0);

    // Name closer to center
    const nameSize = Math.min(13, Math.max(8, segAngle * outerRadius * 0.032));
    ctx.font = `bold ${nameSize}px "Segoe UI", sans-serif`;
    ctx.fillStyle = '#ffffff';
    const maxChars = Math.max(5, Math.floor(segAngle * outerRadius * 0.055));
    ctx.fillText(truncateText(prize.name, maxChars), outerRadius * 0.46, 0);

    ctx.shadowBlur = 0;
    ctx.restore();
  }

  /* --- Outer decorative ring --- */
  ctx.beginPath();
  ctx.arc(cx, cy, outerRadius + 2, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,215,0,0.45)';
  ctx.lineWidth = 3;
  ctx.stroke();

  /* --- Small dot markers on outer rim --- */
  const dotCount = N * 2;
  for (let i = 0; i < dotCount; i++) {
    const a = (i / dotCount) * Math.PI * 2;
    const dr = outerRadius - 8;
    ctx.beginPath();
    ctx.arc(cx + dr * Math.cos(a), cy + dr * Math.sin(a), 2, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.fill();
  }

  /* --- Center hub --- */
  // Dark ring
  ctx.beginPath();
  ctx.arc(cx, cy, 28, 0, Math.PI * 2);
  ctx.fillStyle = '#1a1a3e';
  ctx.fill();
  ctx.strokeStyle = '#ffd700';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Gold gradient
  const hubGrad = ctx.createRadialGradient(cx - 4, cy - 4, 2, cx, cy, 24);
  hubGrad.addColorStop(0, '#ffed4a');
  hubGrad.addColorStop(0.6, '#ffd700');
  hubGrad.addColorStop(1, '#cc8800');
  ctx.beginPath();
  ctx.arc(cx, cy, 23, 0, Math.PI * 2);
  ctx.fillStyle = hubGrad;
  ctx.fill();

  // White highlight dot
  ctx.beginPath();
  ctx.arc(cx - 5, cy - 5, 6, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.fill();
}

/* ================================================================
   SECTION 7: WHEEL SPIN ANIMATION
   ================================================================ */

/** Called when the SPIN button is clicked */
function handleSpinClick() {
  if (currentPrizes.length === 0) {
    showToast('Không còn giải thưởng nào!', 'error');
    return;
  }

  if (wheelState === 'idle') {
    startSpinning();
  } else if (wheelState === 'spinning') {
    stopSpinning();
  }
  // If 'stopping', ignore further clicks
}

/** Phase 1: Free spin at constant velocity */
function startSpinning() {
  wheelState = 'spinning';
  wheelVelocity = 14 + Math.random() * 5; // 14-19 deg/frame ≈ fast spin

  // Update UI
  DOM.spinBtn.classList.add('spinning');
  DOM.spinBtn.classList.remove('stopping');
  DOM.spinBtnText.textContent = 'DỪNG';
  DOM.spinBtnIcon.textContent = '✋';
  DOM.spinHint.textContent = 'Bấm để dừng vòng quay!';

  startLEDs();

  // Start audio; begin wheel animation exactly when audio starts playing
  const audioPromise = playSpinAudio();
  if (audioPromise && typeof audioPromise.then === 'function') {
    audioPromise
      .then(() => animateSpinFree())
      .catch(() => animateSpinFree()); // fallback if audio is blocked/missing
  } else {
    animateSpinFree();
  }
}

/** rAF loop for free spinning phase */
function animateSpinFree() {
  if (wheelState !== 'spinning') return;

  wheelRotation += wheelVelocity;
  DOM.wheelCanvas.style.transform = `rotate(${wheelRotation}deg)`;
  animFrameId = requestAnimationFrame(animateSpinFree);
}

/** Phase 2: User clicks stop → decelerate over 1 second then stop */
function stopSpinning() {
  wheelState = 'stopping';
  cancelAnimationFrame(animFrameId);

  // Update UI
  DOM.spinBtn.classList.remove('spinning');
  DOM.spinBtn.classList.add('stopping');
  DOM.spinBtnText.textContent = '...';
  DOM.spinBtnIcon.textContent = '⏳';
  DOM.spinHint.textContent = 'Đang dừng...';

  const startVelocity = wheelVelocity;
  const duration = 1000; // 1 second
  const startTime = performance.now();

  function decelStep(timestamp) {
    const elapsed = timestamp - startTime;
    const progress = Math.min(elapsed / duration, 1);
    // ease-out: velocity decreases from startVelocity to 0
    const currentVelocity = startVelocity * (1 - progress);

    wheelRotation += currentVelocity;
    DOM.wheelCanvas.style.transform = `rotate(${wheelRotation}deg)`;

    if (progress < 1) {
      animFrameId = requestAnimationFrame(decelStep);
    } else {
      // Determine winner from final position
      const N = currentPrizes.length;
      const segDeg = 360 / N;
      const currentNorm = ((wheelRotation % 360) + 360) % 360;
      const angleUnderPointer = (360 - currentNorm + 360) % 360;
      const winnerIndex = Math.floor(angleUnderPointer / segDeg) % N;
      const winner = currentPrizes[winnerIndex];
      onWheelStop(winner);
    }
  }

  animFrameId = requestAnimationFrame(decelStep);
}

/**
 * Smoothly decelerate wheel from current rotation to targetRotation
 * using ease-out cubic easing.
 */
function animateToTarget(winner) {
  const startRot  = wheelRotation;
  const distance  = targetRotation - startRot;
  const duration  = 3500 + Math.random() * 1500; // 3.5-5 seconds
  const startTime = performance.now();

  function step(timestamp) {
    const elapsed  = timestamp - startTime;
    const progress = Math.min(elapsed / duration, 1);
    const eased    = 1 - Math.pow(1 - progress, 3); // ease-out cubic

    wheelRotation = startRot + distance * eased;
    DOM.wheelCanvas.style.transform = `rotate(${wheelRotation}deg)`;

    if (progress < 1) {
      animFrameId = requestAnimationFrame(step);
    } else {
      onWheelStop(winner);
    }
  }

  animFrameId = requestAnimationFrame(step);
}

/** Called when the wheel fully stops */
function onWheelStop(winner) {
  wheelState = 'idle';
  stopLEDs();
  stopSpinAudio();

  // Reset button
  DOM.spinBtn.classList.remove('spinning', 'stopping');
  DOM.spinBtnText.textContent = 'QUAY';
  DOM.spinBtnIcon.textContent = '🎯';
  DOM.spinHint.textContent = 'Bấm để bắt đầu quay!';

  processWin(winner);
}

/* ================================================================
   SECTION 8: PRIZE SELECTION (probability-weighted)
   ================================================================ */

/**
 * Pick a random prize index using weighted probabilities.
 * @returns {number} index in currentPrizes
 */
function selectPrizeByProbability() {
  const totalWeight = currentPrizes.reduce(
    (sum, p) => sum + (p.probability || 1), 0
  );
  let rand = Math.random() * totalWeight;

  for (let i = 0; i < currentPrizes.length; i++) {
    rand -= (currentPrizes[i].probability || 1);
    if (rand <= 0) return i;
  }
  return currentPrizes.length - 1; // fallback
}

/**
 * Compute the exact CSS rotation value that lands the pointer on
 * the centre of the given segment index.
 *
 * Coordinate convention (canvas):
 *   - Segments are drawn clockwise starting from 12 o'clock (TOP = -90°).
 *   - Segment i spans angle [i*segDeg, (i+1)*segDeg] from the top.
 *
 * When CSS rotates the canvas clockwise by R degrees, the pointer
 * (fixed at top) points to the original angle (360 - R%360) % 360.
 */
function calculateTargetAngle(prizeIndex) {
  const N = currentPrizes.length;
  const segDeg = 360 / N;

  // Centre of the target segment (degrees from top, clockwise)
  const segCentre = prizeIndex * segDeg + segDeg / 2;

  // Rotation that puts segCentre under the pointer
  const targetNorm = (360 - segCentre + 360) % 360;

  // Add small random jitter within ±35 % of segment width
  const jitter = (Math.random() - 0.5) * segDeg * 0.7;

  // Forward distance from current rotation
  const currentNorm = ((wheelRotation % 360) + 360) % 360;
  let distance = ((targetNorm + jitter - currentNorm) % 360 + 360) % 360;
  if (distance < 60) distance += 360; // ensure visible spin

  // Add 5-8 full extra rotations for dramatic effect
  const extraSpins = (5 + Math.floor(Math.random() * 4)) * 360;

  return wheelRotation + distance + extraSpins;
}

/* ================================================================
   SECTION 9: CARD FLIP MODE
   ================================================================ */

/** Generate face-down cards for each remaining prize */
function setupCards() {
  const grid = DOM.cardsGrid;
  if (!grid) return;
  grid.innerHTML = '';

  if (currentPrizes.length === 0) return;

  currentPrizes.forEach((_prize, index) => {
    const card = document.createElement('div');
    card.className = 'flip-card';
    card.dataset.index = index;

    card.innerHTML = `
      <div class="flip-card-inner">
        <div class="flip-card-front">
          <span class="card-mystery">❓</span>
        </div>
        <div class="flip-card-back">
          <span class="card-emoji">🎁</span>
          <span class="card-name">???</span>
        </div>
      </div>`;

    card.addEventListener('click', () => handleCardClick(card));
    grid.appendChild(card);
  });
}

/** Flip a card — randomly select a prize (probability-weighted) */
function handleCardClick(cardEl) {
  if (isCardBusy || currentPrizes.length === 0) return;
  if (cardEl.classList.contains('flipped') || cardEl.classList.contains('disabled')) return;

  isCardBusy = true;

  // Select winner
  const winnerIndex = selectPrizeByProbability();
  const winner = currentPrizes[winnerIndex];

  // Reveal the winning prize on the clicked card
  const backEmoji = cardEl.querySelector('.card-emoji');
  const backName  = cardEl.querySelector('.card-name');
  backEmoji.textContent = isImageUrl(winner.image) ? '🎁' : (winner.image || '🎁');
  backName.textContent  = winner.name;

  // Flip animation
  cardEl.classList.add('flipped');

  // Disable all other cards
  DOM.cardsGrid.querySelectorAll('.flip-card').forEach(c => {
    if (c !== cardEl) c.classList.add('disabled');
  });

  // Process win after animation
  setTimeout(() => {
    processWin(winner);
    isCardBusy = false;
  }, 850);
}

/* ================================================================
   SECTION 10: LUCKY BOX MODE
   ================================================================ */

/** Generate gift boxes for each remaining prize */
function setupBoxes() {
  const grid = DOM.boxesGrid;
  if (!grid) return;
  grid.innerHTML = '';

  if (currentPrizes.length === 0) return;

  currentPrizes.forEach((_prize, index) => {
    const box = document.createElement('div');
    box.className = `lucky-box ${BOX_COLORS[index % BOX_COLORS.length]}`;
    box.dataset.index = index;

    box.innerHTML = `
      <div class="box-lid"><span class="box-lid-ribbon">🎀</span></div>
      <div class="box-body">
        <div class="box-body-color"></div>
        <div class="box-ribbon-v"></div>
        <div class="box-ribbon-h"></div>
      </div>
      <div class="box-prize-reveal">🎁</div>`;

    box.addEventListener('click', () => handleBoxClick(box));
    grid.appendChild(box);
  });
}

/** Shake → Open a box → reveal a randomly-selected prize */
function handleBoxClick(boxEl) {
  if (isBoxBusy || currentPrizes.length === 0) return;
  if (boxEl.classList.contains('opened') || boxEl.classList.contains('disabled')) return;

  isBoxBusy = true;

  // Select winner
  const winnerIndex = selectPrizeByProbability();
  const winner = currentPrizes[winnerIndex];

  // Set prize emoji
  const prizeReveal = boxEl.querySelector('.box-prize-reveal');
  prizeReveal.textContent = isImageUrl(winner.image) ? '🎁' : (winner.image || '🎁');

  // Disable others
  DOM.boxesGrid.querySelectorAll('.lucky-box').forEach(b => {
    if (b !== boxEl) b.classList.add('disabled');
  });

  // Shake → then open
  boxEl.classList.add('shaking');

  setTimeout(() => {
    boxEl.classList.remove('shaking');
    boxEl.classList.add('opened');

    setTimeout(() => {
      processWin(winner);
      isBoxBusy = false;
    }, 650);
  }, 600);
}

/* ================================================================
   SECTION 11: WIN PROCESSING (shared by all modes)
   ================================================================ */

function processWin(prize) {
  // Record in history
  history.unshift({
    id: prize.id,
    name: prize.name,
    image: prize.image,
    description: prize.description,
    time: new Date().toISOString(),
    mode: currentMode
  });

  // Remove won prize from active pool
  currentPrizes = currentPrizes.filter(p => p.id !== prize.id);

  saveState();
  confetti.launch();
  showWinModal(prize);
}

/* ================================================================
   SECTION 12: PRIZE MANAGEMENT (Admin CRUD)
   ================================================================ */

/**
 * Add a new prize to the active pool.
 * @returns {boolean} true if successfully added
 */
function addPrize(name, desc, image, probability) {
  if (!name || !name.trim()) {
    showToast('Vui lòng nhập tên giải thưởng!', 'error');
    return false;
  }

  const maxId = Math.max(
    0,
    ...currentPrizes.map(p => p.id),
    ...history.map(h => h.id || 0)
  );

  currentPrizes.push({
    id: maxId + 1,
    name: name.trim().substring(0, 20),
    description: (desc && desc.trim()) || 'Giải thưởng đặc biệt',
    image: (image && image.trim()) || '🎁',
    probability: Math.max(1, Math.min(100, probability || 5))
  });

  saveState();
  refreshAllUI();
  showToast(`Đã thêm: ${name.trim()}`, 'success');
  return true;
}

/** Remove a prize by its id */
function removePrize(id) {
  const prize = currentPrizes.find(p => p.id === id);
  if (!prize) return;

  currentPrizes = currentPrizes.filter(p => p.id !== id);
  saveState();
  refreshAllUI();
  showToast(`Đã xóa: ${prize.name}`, 'success');
}

/** Reset game to original 10 default prizes, clear history */
function resetGame() {
  currentPrizes = JSON.parse(JSON.stringify(defaultPrizes));
  history = [];

  // Reset wheel
  wheelState = 'idle';
  wheelRotation = 0;
  cancelAnimationFrame(animFrameId);
  if (DOM.wheelCanvas) DOM.wheelCanvas.style.transform = 'rotate(0deg)';

  DOM.spinBtn.classList.remove('spinning', 'stopping');
  DOM.spinBtnText.textContent = 'QUAY';
  DOM.spinBtnIcon.textContent = '🎯';
  DOM.spinHint.textContent    = 'Bấm để bắt đầu quay!';

  stopLEDs();
  stopSpinAudio();
  availableAudio = []; // reset audio pool on new game
  saveState();
  refreshAllUI();
  showToast('Game đã được reset!', 'success');
}

/* ================================================================
   SECTION 13: UI RENDERING
   ================================================================ */

/** Full UI refresh — call after any prize list change */
function refreshAllUI() {
  // Restore visibility FIRST so clientWidth is correct when drawWheel() runs
  updateNoPrizesVisibility();
  renderPrizeList();
  renderHistory();
  setupCards();
  setupBoxes();
  // Defer drawWheel until after the browser has applied the display change
  requestAnimationFrame(() => drawWheel());
}

/** Render the admin prize list */
function renderPrizeList() {
  const container = DOM.prizeList;
  if (!container) return;

  DOM.prizeCount.textContent = currentPrizes.length;

  if (currentPrizes.length === 0) {
    container.innerHTML =
      '<p style="color:var(--text-muted);font-size:.85rem;text-align:center;padding:10px">' +
      'Không có giải thưởng nào.</p>';
    return;
  }

  container.innerHTML = currentPrizes.map(p => `
    <div class="prize-item">
      <span class="prize-item-emoji">${isImageUrl(p.image) ? '🎁' : (p.image || '🎁')}</span>
      <span class="prize-item-name" title="${escapeHtml(p.name)}">${escapeHtml(p.name)}</span>
      <span class="prize-item-prob">×${p.probability || 1}</span>
      <button class="btn-delete" data-id="${p.id}" title="Xóa giải này">🗑</button>
    </div>`).join('');

  // Bind delete buttons
  container.querySelectorAll('.btn-delete').forEach(btn => {
    btn.addEventListener('click', () => {
      if (wheelState !== 'idle') {
        showToast('Không thể xóa khi đang quay!', 'error');
        return;
      }
      removePrize(parseInt(btn.dataset.id));
    });
  });
}

/** Render the history panel */
function renderHistory() {
  const container = DOM.historyList;
  if (!container) return;

  if (history.length === 0) {
    container.innerHTML = '<p class="history-empty">Chưa có lượt quay nào.</p>';
    return;
  }

  container.innerHTML = history.map(entry => `
    <div class="history-item">
      <span class="history-item-emoji">${isImageUrl(entry.image) ? '🎁' : (entry.image || '🎁')}</span>
      <div class="history-item-info">
        <div class="history-item-name">${escapeHtml(entry.name)}</div>
        <div class="history-item-time">${formatTime(entry.time)}</div>
      </div>
      <span class="history-item-mode">${MODE_LABELS[entry.mode] || entry.mode}</span>
    </div>`).join('');
}

/** Show or hide the "no prizes" message & disable game modes */
function updateNoPrizesVisibility() {
  const empty = currentPrizes.length === 0;
  DOM.noPrizesMsg.classList.toggle('hidden', !empty);

  document.querySelectorAll('.game-mode').forEach(mode => {
    if (empty) {
      mode.style.display = 'none';
    } else {
      // Clear inline style — let CSS .active class control visibility
      mode.style.display = '';
    }
  });

  DOM.spinBtn.disabled = empty;
}

/** Switch between Wheel / Card / Box modes */
function switchMode(mode) {
  currentMode = mode;

  document.querySelectorAll('.mode-tab').forEach(tab =>
    tab.classList.toggle('active', tab.dataset.mode === mode)
  );

  document.querySelectorAll('.game-mode').forEach(el => el.classList.remove('active'));
  const target = document.getElementById(mode + '-mode');
  if (target) target.classList.add('active');

  if (mode === 'card') setupCards();
  if (mode === 'box')  setupBoxes();

  // Redraw wheel after the DOM paints (clientWidth = 0 when hidden)
  if (mode === 'wheel') requestAnimationFrame(() => drawWheel());

  updateNoPrizesVisibility();
}

/* ================================================================
   SECTION 14: WIN MODAL
   ================================================================ */

function showWinModal(prize) {
  DOM.modalPrizeName.textContent = prize.name;

  // Image or emoji
  if (isImageUrl(prize.image)) {
    DOM.modalPrizeImage.innerHTML =
      `<img src="${escapeHtml(prize.image)}" alt="${escapeHtml(prize.name)}" ` +
      `onerror="this.outerHTML='🎁'">`;
  } else {
    DOM.modalPrizeImage.textContent = prize.image || '🎁';
  }

  DOM.modalPrizeDesc.textContent = prize.description || 'Giải thưởng đặc biệt';
  DOM.modalDetail.classList.add('hidden');
  DOM.modalOverlay.classList.remove('hidden');
}

function hideWinModal() {
  DOM.modalOverlay.classList.add('hidden');
  refreshAllUI();
}

/* ================================================================
   SECTION 15: CONFETTI PARTICLE SYSTEM
   ================================================================ */

class ConfettiEffect {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx    = canvas.getContext('2d');
    this.particles = [];
    this.running   = false;
    this.stopTimer = null;
    this._raf      = null;

    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    this.canvas.width  = window.innerWidth;
    this.canvas.height = window.innerHeight;
  }

  /** Launch a burst of confetti particles */
  launch() {
    this.running   = true;
    this.particles = [];
    this.canvas.style.display = 'block';

    for (let i = 0; i < 220; i++) {
      this.particles.push(this._make());
    }
    this._loop();

    clearTimeout(this.stopTimer);
    this.stopTimer = setTimeout(() => this.stop(), 4000);
  }

  stop() {
    this.running = false;
  }

  _make() {
    return {
      x: Math.random() * this.canvas.width,
      y: -20 - Math.random() * 250,
      w: Math.random() * 12 + 4,
      h: Math.random() * 8 + 3,
      color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
      rot: Math.random() * 360,
      rotSpd: (Math.random() - 0.5) * 14,
      vx: (Math.random() - 0.5) * 9,
      vy: Math.random() * 3 + 1.5,
      grav: 0.07 + Math.random() * 0.05,
      wobble: Math.random() * 10,
      wobSpd: Math.random() * 0.12 + 0.03,
      opacity: 1,
      shape: Math.floor(Math.random() * 3) // 0 rect, 1 circle, 2 triangle
    };
  }

  _loop() {
    // All particles gone and not running → clean up
    if (!this.running && this.particles.length === 0) {
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      this.canvas.style.display = 'none';
      return;
    }

    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    for (const p of this.particles) {
      p.vy += p.grav;
      p.vx *= 0.99;
      p.x  += p.vx + Math.sin(p.wobble) * 0.9;
      p.y  += p.vy;
      p.rot += p.rotSpd;
      p.wobble += p.wobSpd;

      if (!this.running) p.opacity -= 0.018;

      this.ctx.save();
      this.ctx.translate(p.x, p.y);
      this.ctx.rotate((p.rot * Math.PI) / 180);
      this.ctx.globalAlpha = Math.max(0, p.opacity);
      this.ctx.fillStyle = p.color;

      switch (p.shape) {
        case 0: // rectangle
          this.ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
          break;
        case 1: // circle
          this.ctx.beginPath();
          this.ctx.arc(0, 0, p.w / 2, 0, Math.PI * 2);
          this.ctx.fill();
          break;
        case 2: // triangle
          this.ctx.beginPath();
          this.ctx.moveTo(0, -p.h);
          this.ctx.lineTo(p.w / 2, p.h / 2);
          this.ctx.lineTo(-p.w / 2, p.h / 2);
          this.ctx.closePath();
          this.ctx.fill();
          break;
      }

      this.ctx.restore();
    }

    // Remove off-screen / invisible particles
    this.particles = this.particles.filter(
      p => p.y < this.canvas.height + 60 && p.opacity > 0
    );

    this._raf = requestAnimationFrame(() => this._loop());
  }
}

/* ================================================================
   SECTION 16: AUDIO
   ================================================================ */

/**
 * Pick a random unused song from musicAudio, create an Audio element,
 * and start playing it. Returns the play() Promise so the caller can
 * wait until the browser has actually begun audio output before
 * starting the wheel animation — guaranteeing A/V sync.
 */
function playSpinAudio() {
  // Refill pool when all songs have been used
  if (!availableAudio.length) {
    availableAudio = musicAudio.map((_, i) => i);
  }

  // Pick and remove a random entry from the pool
  const poolIdx  = Math.floor(Math.random() * availableAudio.length);
  const audioIdx = availableAudio.splice(poolIdx, 1)[0];

  stopSpinAudio(); // clean up any leftover audio

  currentAudio      = new Audio(musicAudio[audioIdx]);
  currentAudio.loop = true;

  // play() returns a Promise that resolves when audio has actually started
  const playPromise = currentAudio.play();
  if (playPromise !== undefined) {
    playPromise.catch(err => console.warn('Audio play failed:', err));
  }
  return playPromise || Promise.resolve();
}

/** Stop and discard the current spin audio */
function stopSpinAudio() {
  if (currentAudio) {
    currentAudio.pause();
    currentAudio.currentTime = 0;
    currentAudio = null;
  }
}

/* ================================================================
   SECTION 17: LED LIGHTS (decorative ring around wheel)
   ================================================================ */

function createLEDs() {
  const container = DOM.wheelLeds;
  if (!container) return;
  container.innerHTML = '';

  const frame = container.parentElement;
  if (!frame) return;
  const frameSize = frame.offsetWidth;
  if (frameSize === 0) return; // Not rendered yet

  const count = 24;
  const colors = ['#ff6b6b', '#ffd700', '#4ecdc4', '#45b7d1', '#ff9ff3', '#2ed573'];

  for (let i = 0; i < count; i++) {
    const led = document.createElement('div');
    led.className = `led ${i % 2 === 0 ? 'on' : 'off'}`;

    const angle = (i / count) * 2 * Math.PI - Math.PI / 2;
    const r = (frameSize / 2) - 6;
    const x = (frameSize / 2) + r * Math.cos(angle) - 5;
    const y = (frameSize / 2) + r * Math.sin(angle) - 5;

    led.style.left = x + 'px';
    led.style.top  = y + 'px';
    led.style.color = colors[i % colors.length];
    container.appendChild(led);
  }
}

function startLEDs() {
  if (ledInterval) return;
  ledInterval = setInterval(() => {
    if (!DOM.wheelLeds) return;
    DOM.wheelLeds.querySelectorAll('.led').forEach(led => {
      led.classList.toggle('on');
      led.classList.toggle('off');
    });
  }, 250);
}

function stopLEDs() {
  clearInterval(ledInterval);
  ledInterval = null;
  // Set all LEDs to "on"
  if (DOM.wheelLeds) {
    DOM.wheelLeds.querySelectorAll('.led').forEach(led => {
      led.classList.add('on');
      led.classList.remove('off');
    });
  }
}

/* ================================================================
   SECTION 18: TOAST NOTIFICATIONS
   ================================================================ */

function showToast(message, type = '') {
  document.querySelectorAll('.toast').forEach(t => t.remove());

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  document.body.appendChild(toast);

  // Trigger enter animation
  requestAnimationFrame(() => toast.classList.add('show'));

  // Auto-dismiss
  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 400);
  }, 2500);
}

/* ================================================================
   SECTION 19: UTILITY FUNCTIONS
   ================================================================ */

/** Check if a string looks like an image URL rather than an emoji */
function isImageUrl(str) {
  if (!str) return false;
  return (
    str.startsWith('http') ||
    str.startsWith('data:image') ||
    /\.(png|jpe?g|gif|svg|webp)$/i.test(str)
  );
}

/** Truncate text with ellipsis */
function truncateText(text, maxLen) {
  if (!text) return '';
  return text.length <= maxLen ? text : text.substring(0, maxLen - 1) + '…';
}

/** Format an ISO date string for Vietnamese locale display */
function formatTime(isoString) {
  try {
    const d   = new Date(isoString);
    const pad = n => String(n).padStart(2, '0');
    return `${pad(d.getHours())}:${pad(d.getMinutes())} — ` +
           `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
  } catch {
    return isoString || '';
  }
}

/** Simple HTML-escape to prevent XSS in dynamically rendered content */
function escapeHtml(str) {
  if (!str) return '';
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

/* ================================================================
   SECTION 20: EVENT LISTENERS
   ================================================================ */

function setupEventListeners() {
  // --- Spin Button ---
  DOM.spinBtn.addEventListener('click', handleSpinClick);

  // --- Mode Tabs ---
  document.querySelectorAll('.mode-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      if (wheelState !== 'idle') {
        showToast('Vui lòng đợi vòng quay kết thúc!', 'error');
        return;
      }
      switchMode(tab.dataset.mode);
    });
  });

  // --- Add Prize Form ---
  document.getElementById('btn-add').addEventListener('click', handleAddPrize);

  // Allow pressing Enter in any form input to submit
  ['input-name', 'input-desc', 'input-image', 'input-prob'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('keydown', e => {
      if (e.key === 'Enter') handleAddPrize();
    });
  });

  // --- Reset Game ---
  document.getElementById('btn-reset').addEventListener('click', () => {
    if (wheelState !== 'idle') {
      showToast('Không thể reset khi đang quay!', 'error');
      return;
    }
    if (confirm('Bạn có chắc muốn reset game?\nTất cả tiến trình sẽ bị mất.')) {
      resetGame();
    }
  });

  // --- Modal Controls ---
  document.getElementById('btn-show-detail').addEventListener('click', () => {
    DOM.modalDetail.classList.toggle('hidden');
  });

  document.getElementById('btn-close-modal').addEventListener('click', hideWinModal);
  document.getElementById('modal-close-x').addEventListener('click', hideWinModal);

  // Close modal on backdrop click
  DOM.modalOverlay.addEventListener('click', e => {
    if (e.target === DOM.modalOverlay) hideWinModal();
  });

  // Close modal on Escape
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !DOM.modalOverlay.classList.contains('hidden')) {
      hideWinModal();
    }
  });
}

/** Handler for the "Add Prize" button / Enter key */
function handleAddPrize() {
  if (wheelState !== 'idle') {
    showToast('Không thể thêm khi đang quay!', 'error');
    return;
  }

  const name  = DOM.inputName.value;
  const desc  = DOM.inputDesc.value;
  const image = DOM.inputImage.value;
  const prob  = parseInt(DOM.inputProb.value) || 5;

  if (addPrize(name, desc, image, prob)) {
    DOM.inputName.value  = '';
    DOM.inputDesc.value  = '';
    DOM.inputImage.value = '';
    DOM.inputProb.value  = '';
    DOM.inputName.focus();
  }
}

/* ================================================================
   SECTION 21: BOOTSTRAP
   ================================================================ */

document.addEventListener('DOMContentLoaded', init);
