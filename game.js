const canvas = document.getElementById('arena');
const ctx = canvas.getContext('2d');

const scoreNode = document.getElementById('score');
const comboNode = document.getElementById('combo');
const timeNode = document.getElementById('time');
const overlay = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlayText = document.getElementById('overlay-text');
const startBtn = document.getElementById('start-btn');
const shareBtn = document.getElementById('share-btn');
const bestScoreNode = document.getElementById('best-score');

const TARGET_TYPES = [
  { type: 'helmet', points: 10, color: '#9da5b1', size: 44, life: 1450 },
  { type: 'mouse', points: 15, color: '#dcb26f', size: 36, life: 1200 },
  { type: 'energy', points: 20, color: '#ff6b6b', size: 30, life: 1100 },
  { type: 'vine', points: 35, color: '#39b36f', size: 27, life: 1050, bonusTime: 2 },
];

let score = 0;
let combo = 1;
let timeLeft = 45;
let bestScore = Number(localStorage.getItem('club23-best') || 0);
let running = false;
let targets = [];
let spawnTimer = 0;
let lastTick = 0;
let gameEndsAt = 0;

bestScoreNode.textContent = bestScore;

function resizeCanvas() {
  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  canvas.width = Math.floor(rect.width * dpr);
  canvas.height = Math.floor(rect.height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function rand(min, max) {
  return Math.random() * (max - min) + min;
}

function spawnTarget() {
  const typeData = TARGET_TYPES[Math.floor(Math.random() * TARGET_TYPES.length)];
  const margin = 50;
  const x = rand(margin, canvas.clientWidth - margin);
  const y = rand(margin, canvas.clientHeight - margin);

  targets.push({
    ...typeData,
    x,
    y,
    born: performance.now(),
    wobble: rand(0, Math.PI * 2),
  });
}

function drawBackground(ts) {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#5a6068');
  grad.addColorStop(0.55, '#3a3f47');
  grad.addColorStop(1, '#2c3e33');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 12; i += 1) {
    const x = (i / 12) * w;
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(x, 0, 2, h * 0.64);
  }

  ctx.fillStyle = '#6b4a2f';
  ctx.fillRect(0, h * 0.68, w, h * 0.32);

  ctx.strokeStyle = 'rgba(41, 130, 71, 0.65)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 5; i += 1) {
    const baseX = (i / 5) * w + 20;
    ctx.beginPath();
    for (let y = h * 0.65; y < h; y += 12) {
      const offset = Math.sin((y + ts * 0.03 + i * 40) * 0.04) * 8;
      if (y === h * 0.65) {
        ctx.moveTo(baseX + offset, y);
      } else {
        ctx.lineTo(baseX + offset, y);
      }
    }
    ctx.stroke();
  }
}

function drawTarget(target, ts) {
  const pulse = Math.sin((ts + target.wobble * 400) * 0.01) * 2;
  const size = target.size + pulse;

  ctx.beginPath();
  ctx.fillStyle = target.color;
  ctx.arc(target.x, target.y, size, 0, Math.PI * 2);
  ctx.fill();

  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.stroke();

  ctx.fillStyle = '#0f1114';
  ctx.font = '700 13px Inter, system-ui';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const labels = {
    helmet: 'Ш',
    mouse: 'М',
    energy: 'Э',
    vine: 'Л',
  };

  ctx.fillText(labels[target.type], target.x, target.y + 0.5);
}

function updateHud() {
  scoreNode.textContent = score;
  comboNode.textContent = `x${combo}`;
  timeNode.textContent = Math.max(0, Math.ceil(timeLeft));
}

function gameLoop(ts) {
  if (!running) {
    return;
  }

  if (!lastTick) {
    lastTick = ts;
  }

  const dt = ts - lastTick;
  lastTick = ts;

  timeLeft = (gameEndsAt - ts) / 1000;
  if (timeLeft <= 0) {
    finishGame();
    return;
  }

  spawnTimer -= dt;
  const desiredTargets = Math.min(9, 3 + Math.floor((45 - timeLeft) / 8));
  if (spawnTimer <= 0 && targets.length < desiredTargets) {
    spawnTarget();
    spawnTimer = rand(240, 450);
  }

  targets = targets.filter((t) => ts - t.born <= t.life);

  drawBackground(ts);
  targets.forEach((t) => drawTarget(t, ts));

  updateHud();
  requestAnimationFrame(gameLoop);
}

function startGame() {
  score = 0;
  combo = 1;
  timeLeft = 45;
  targets = [];
  spawnTimer = 0;
  lastTick = 0;
  running = true;
  gameEndsAt = performance.now() + 45000;

  overlay.classList.add('hidden');
  updateHud();
  requestAnimationFrame(gameLoop);
}

function finishGame() {
  running = false;
  targets = [];

  if (score > bestScore) {
    bestScore = score;
    localStorage.setItem('club23-best', String(bestScore));
  }

  bestScoreNode.textContent = bestScore;
  overlayTitle.textContent = score >= bestScore ? 'Новый рекорд!' : 'Раунд завершён';
  overlayText.textContent = `Ты набрал ${score} очков. Устрой мини-турнир в клубе и проверь, кто лучший кибер-боец.`;
  startBtn.textContent = 'Сыграть ещё';
  overlay.classList.remove('hidden');
}

function hitTarget(x, y) {
  if (!running) {
    return;
  }

  const idx = targets.findIndex((t) => {
    const dx = x - t.x;
    const dy = y - t.y;
    return Math.hypot(dx, dy) <= t.size;
  });

  if (idx === -1) {
    combo = 1;
    updateHud();
    return;
  }

  const target = targets[idx];
  targets.splice(idx, 1);
  score += target.points * combo;
  combo = Math.min(combo + 1, 7);

  if (target.bonusTime) {
    gameEndsAt += target.bonusTime * 1000;
  }

  updateHud();
}

function pointerToCanvas(event) {
  const rect = canvas.getBoundingClientRect();
  const isTouch = event.touches && event.touches[0];
  const clientX = isTouch ? event.touches[0].clientX : event.clientX;
  const clientY = isTouch ? event.touches[0].clientY : event.clientY;
  return {
    x: clientX - rect.left,
    y: clientY - rect.top,
  };
}

canvas.addEventListener('pointerdown', (event) => {
  const { x, y } = pointerToCanvas(event);
  hitTarget(x, y);
});

canvas.addEventListener('touchstart', (event) => {
  const { x, y } = pointerToCanvas(event);
  hitTarget(x, y);
}, { passive: true });

startBtn.addEventListener('click', startGame);

shareBtn.addEventListener('click', async () => {
  const text = `Мой счёт в "Клубный рейд: 23.02" — ${bestScore} очков!`;
  try {
    if (navigator.share) {
      await navigator.share({ title: 'Клубный рейд: 23.02', text });
    } else {
      await navigator.clipboard.writeText(text);
      shareBtn.textContent = 'Скопировано!';
      setTimeout(() => {
        shareBtn.textContent = 'Поделиться счётом';
      }, 1200);
    }
  } catch {
    // ignore cancel/share errors
  }
});

window.addEventListener('resize', resizeCanvas);
resizeCanvas();
drawBackground(0);
updateHud();
