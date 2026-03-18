const WIN_CONDITIONS = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

let board = Array(9).fill(null);
let gameOver = false;
let currentPlayer = 'X';
let vsAI = true;
let difficulty = 'medium';
let playerSide = 'X'; // which side the human plays
let scores = JSON.parse(localStorage.getItem('ttt-scores')) || { X: 0, O: 0, draws: 0 };

// Web Audio
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

function playSound(freq, type = 'sine', duration = 0.08, gain = 0.15) {
  const osc = audioCtx.createOscillator();
  const vol = audioCtx.createGain();
  osc.connect(vol);
  vol.connect(audioCtx.destination);
  osc.type = type;
  osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
  vol.gain.setValueAtTime(gain, audioCtx.currentTime);
  vol.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
  osc.start();
  osc.stop(audioCtx.currentTime + duration);
}

function playPlace() { playSound(440, 'sine', 0.08); }
function playWin()   { [523, 659, 784].forEach((f, i) => setTimeout(() => playSound(f, 'sine', 0.18, 0.2), i * 120)); }
function playLose()  { [300, 220].forEach((f, i) => setTimeout(() => playSound(f, 'sawtooth', 0.2, 0.1), i * 150)); }
function playDraw()  { playSound(350, 'triangle', 0.3, 0.1); }

const cells = document.querySelectorAll('.cell');
const statusEl = document.getElementById('status');
const restartBtn = document.getElementById('restart');
const resetScoreBtn = document.getElementById('resetScore');
const vsAIBtn = document.getElementById('vsAI');
const vs2PBtn = document.getElementById('vs2P');
const difficultyGroup = document.getElementById('difficultyGroup');
const difficultyBtns = document.querySelectorAll('.difficulty');
const xWinsEl = document.getElementById('xWins');
const oWinsEl = document.getElementById('oWins');
const drawsEl = document.getElementById('draws');
const confettiCanvas = document.getElementById('confetti');
const ctx = confettiCanvas.getContext('2d');
const sideBtns = document.querySelectorAll('.side');
const sideGroup = document.getElementById('sideGroup');

function resizeCanvas() {
  confettiCanvas.width = window.innerWidth;
  confettiCanvas.height = window.innerHeight;
}
resizeCanvas();
window.addEventListener('resize', resizeCanvas);

function checkWinner(b) {
  for (const [a, c, d] of WIN_CONDITIONS) {
    if (b[a] && b[a] === b[c] && b[a] === b[d]) {
      return { winner: b[a], line: [a, c, d] };
    }
  }
  return null;
}

function isBoardFull(b) {
  return b.every(cell => cell !== null);
}

function getEmptyCells(b) {
  return b.map((cell, i) => cell === null ? i : -1).filter(i => i !== -1);
}

function minimax(b, depth, isMaximizing, alpha, beta, aiSide, humanSide) {
  const result = checkWinner(b);
  if (result) return result.winner === aiSide ? 10 - depth : depth - 10;
  if (isBoardFull(b)) return 0;

  if (isMaximizing) {
    let best = -Infinity;
    for (let i = 0; i < 9; i++) {
      if (!b[i]) {
        b[i] = aiSide;
        best = Math.max(best, minimax(b, depth + 1, false, alpha, beta, aiSide, humanSide));
        b[i] = null;
        alpha = Math.max(alpha, best);
        if (beta <= alpha) break;
      }
    }
    return best;
  } else {
    let best = Infinity;
    for (let i = 0; i < 9; i++) {
      if (!b[i]) {
        b[i] = humanSide;
        best = Math.min(best, minimax(b, depth + 1, true, alpha, beta, aiSide, humanSide));
        b[i] = null;
        beta = Math.min(beta, best);
        if (beta <= alpha) break;
      }
    }
    return best;
  }
}

function getBestMove(b) {
  const aiSide = playerSide === 'X' ? 'O' : 'X';
  const humanSide = playerSide;
  let bestScore = -Infinity;
  let bestMoves = [];

  for (let i = 0; i < 9; i++) {
    if (!b[i]) {
      b[i] = aiSide;
      const score = minimax(b, 0, false, -Infinity, Infinity, aiSide, humanSide);
      b[i] = null;
      if (score > bestScore) {
        bestScore = score;
        bestMoves = [i];
      } else if (score === bestScore) {
        bestMoves.push(i);
      }
    }
  }

  return bestMoves[Math.floor(Math.random() * bestMoves.length)];
}

function getRandomMove(b) {
  const empty = getEmptyCells(b);
  return empty[Math.floor(Math.random() * empty.length)];
}

function getMediumMove(b) {
  if (Math.random() < 0.7) {
    return getBestMove(b);
  }
  return getRandomMove(b);
}

function getAIMove(b) {
  switch (difficulty) {
    case 'easy': return getRandomMove(b);
    case 'medium': return getMediumMove(b);
    case 'hard': return getBestMove(b);
    default: return getBestMove(b);
  }
}

function renderBoard(winLine = []) {
  const preview = !gameOver && (vsAI ? currentPlayer === 'X' : true) ? currentPlayer : '';
  
  cells.forEach((cell, i) => {
    cell.textContent = board[i] || '';
    cell.className = 'cell';
    cell.dataset.preview = preview;
    
    if (board[i]) {
      cell.classList.add(board[i].toLowerCase(), 'taken');
    }
    if (winLine.includes(i)) {
      cell.classList.add('win-cell');
    }
  });
}

function updateScoreboard() {
  xWinsEl.textContent = scores.X;
  oWinsEl.textContent = scores.O;
  drawsEl.textContent = scores.draws;
  localStorage.setItem('ttt-scores', JSON.stringify(scores));
}

function setStatus(msg, type = '') {
  statusEl.textContent = msg;
  statusEl.className = 'status' + (type ? ' ' + type : '');
}

function createConfetti() {
  const particles = [];
  const colors = ['#7ec8e3', '#ff6b6b', '#7bffb0', '#ffd97b', '#e0e0ff', '#ff9ff3'];
  
  for (let i = 0; i < 150; i++) {
    particles.push({
      x: Math.random() * confettiCanvas.width,
      y: Math.random() * confettiCanvas.height - confettiCanvas.height,
      size: Math.random() * 8 + 4,
      color: colors[Math.floor(Math.random() * colors.length)],
      speedY: Math.random() * 3 + 2,
      speedX: (Math.random() - 0.5) * 4,
      rotation: Math.random() * 360,
      rotationSpeed: (Math.random() - 0.5) * 10,
    });
  }
  
  let frame = 0;
  const maxFrames = 180;
  
  function animate() {
    if (frame >= maxFrames) {
      ctx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
      return;
    }
    
    ctx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
    
    particles.forEach(p => {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation * Math.PI / 180);
      ctx.fillStyle = p.color;
      ctx.globalAlpha = Math.max(0, 1 - frame / maxFrames);
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size / 2);
      ctx.restore();
      
      p.y += p.speedY;
      p.x += p.speedX;
      p.rotation += p.rotationSpeed;
      p.speedY += 0.1;
    });
    
    frame++;
    requestAnimationFrame(animate);
  }
  
  animate();
}

function handleMove(index) {
  if (gameOver || board[index]) return;
  if (vsAI && currentPlayer !== playerSide) return;

  board[index] = currentPlayer;
  playPlace();
  renderBoard();

  const result = checkWinner(board);
  if (result) {
    renderBoard(result.line);
    scores[result.winner]++;
    updateScoreboard();

    if (vsAI) {
      if (result.winner === playerSide) {
        setStatus('You win!', 'win');
        createConfetti();
        playWin();
      } else {
        setStatus('AI wins!', 'lose');
        playLose();
      }
    } else {
      setStatus(`Player ${result.winner} wins!`, 'win');
      createConfetti();
      playWin();
    }
    gameOver = true;
    return;
  }

  if (isBoardFull(board)) {
    setStatus("It's a draw!", 'draw');
    playDraw();
    scores.draws++;
    updateScoreboard();
    gameOver = true;
    return;
  }

  currentPlayer = currentPlayer === 'X' ? 'O' : 'X';

  if (vsAI && currentPlayer !== playerSide) {
    setStatus('AI is thinking...');
    setTimeout(() => {
      const aiMove = getAIMove(board);
      const aiSide = playerSide === 'X' ? 'O' : 'X';
      board[aiMove] = aiSide;
      playPlace();
      renderBoard();

      const aiResult = checkWinner(board);
      if (aiResult) {
        renderBoard(aiResult.line);
        scores[aiSide]++;
        updateScoreboard();
        setStatus('AI wins!', 'lose');
        playLose();
        gameOver = true;
        return;
      }
      
      if (isBoardFull(board)) {
        setStatus("It's a draw!", 'draw');
        scores.draws++;
        updateScoreboard();
        gameOver = true;
        return;
      }

      currentPlayer = playerSide;
      setStatus(`Your turn (${playerSide})`);
    }, 300);
  } else {
    setStatus(vsAI ? `Your turn (${playerSide})` : `Player ${currentPlayer}'s turn`);
  }
}

function resetGame() {
  board = Array(9).fill(null);
  gameOver = false;
  currentPlayer = 'X';
  renderBoard();

  if (vsAI && playerSide === 'O') {
    setStatus('AI is thinking...');
    setTimeout(() => {
      const aiSide = 'X';
      const aiMove = getAIMove(board);
      board[aiMove] = aiSide;
      playPlace();
      renderBoard();
      currentPlayer = 'O';
      setStatus('Your turn (O)');
    }, 300);
  } else {
    setStatus(vsAI ? `Your turn (${playerSide})` : "Player X's turn");
  }
}

function resetScores() {
  scores = { X: 0, O: 0, draws: 0 };
  updateScoreboard();
}

function setSide(side) {
  playerSide = side;
  sideBtns.forEach(btn => btn.classList.toggle('active', btn.dataset.side === side));
  resetGame();
}

function setGameMode(ai) {
  vsAI = ai;
  vsAIBtn.classList.toggle('active', ai);
  vs2PBtn.classList.toggle('active', !ai);
  difficultyGroup.style.opacity = ai ? '1' : '0.4';
  difficultyGroup.style.pointerEvents = ai ? 'auto' : 'none';
  sideGroup.style.opacity = ai ? '1' : '0.4';
  sideGroup.style.pointerEvents = ai ? 'auto' : 'none';
  resetGame();
}

function setDifficulty(level) {
  difficulty = level;
  difficultyBtns.forEach(btn => {
    btn.classList.toggle('active', btn.dataset.level === level);
  });
  resetGame();
}

cells.forEach(cell => {
  cell.addEventListener('click', () => handleMove(Number(cell.dataset.index)));
});

restartBtn.addEventListener('click', resetGame);
resetScoreBtn.addEventListener('click', resetScores);
vsAIBtn.addEventListener('click', () => setGameMode(true));
vs2PBtn.addEventListener('click', () => setGameMode(false));

difficultyBtns.forEach(btn => {
  btn.addEventListener('click', () => setDifficulty(btn.dataset.level));
});

sideBtns.forEach(btn => {
  btn.addEventListener('click', () => setSide(btn.dataset.side));
});

const keyMap = {
  '7': 0, '8': 1, '9': 2,
  '4': 3, '5': 4, '6': 5,
  '1': 6, '2': 7, '3': 8,
  'q': 0, 'w': 1, 'e': 2,
  'a': 3, 's': 4, 'd': 5,
  'z': 6, 'x': 7, 'c': 8,
};

document.addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase();
  if (key in keyMap) {
    handleMove(keyMap[key]);
  } else if (key === 'r') {
    resetGame();
  }
});

renderBoard();
updateScoreboard();
