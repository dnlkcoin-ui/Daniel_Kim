// ===== HEALTH CITY 2099 : 달리기 게임 =====
const $ = (id) => document.getElementById(id); // id로 요소 찾기
const canvas = $('canvas');
const ctx = canvas.getContext('2d');           // 그림을 그리는 붓

const GAME_TIME = 300;            // 제한 시간(초). 시험할 때는 30으로 바꿔 보세요
const QUIZ_AT = [0.2, 0.5, 0.8];  // 퀴즈 시점(전체 시간의 비율)
const LANES = [420, 490, 560];    // 아이템이 지나가는 세 줄의 높이
const RUN_SPEED = 210;            // 달리는 빠르기

const ICONS = {
  food: ['🍎', '🥦', '🥚', '🐟', '🥕', '🍌'],
  junk: ['🍔', '🥤', '🍟', '🍕'],
  sport: ['👟', '🚲', '🏀'],
  block: ['🚧', '🛸']
};

const JUNK_TIPS = {
  '🍔': '🍔 햄버거는 가끔! 채소를 곁들여요.',
  '🥤': '🥤 탄산음료는 당이 많아요. 물이 좋아요!',
  '🍟': '🍟 감자튀김은 기름과 소금이 많아요.',
  '🍕': '🍕 피자는 적당히! 골고루 먹어요.'
};

const QUIZZES = [
  { q: '균형 잡힌 식사는 어떤 것일까요?', a: ['좋아하는 것만 먹기', '여러 가지 음식을 골고루 먹기', '아침 거르기'], ok: 1,
    why: '곡류, 단백질, 채소, 과일을 골고루 먹으면 좋아요.' },
  { q: '목이 마를 때 가장 좋은 음료는?', a: ['물', '탄산음료', '에너지 음료'], ok: 0,
    why: '물은 당분 없이 수분을 채워 줘요.' },
  { q: '세계보건기구가 어른에게 권하는 일주일 중간 강도 운동 시간은 최소 얼마일까요?', a: ['10분', '30분', '150분'], ok: 2,
    why: '어른은 일주일에 150분 이상, 어린이·청소년은 하루 평균 60분 이상이 권장돼요.' }
];

let game;                 // 게임의 현재 상태
let character = 'boy';
let running = false;      // true일 때만 게임이 움직입니다
let lastTime = 0;
let msgTimer;
const keys = {};          // 눌린 방향키
let target = null;        // 터치한 위치

// 원하는 화면 하나만 보여 주기
function show(id) {
  ['startScreen', 'selectScreen', 'gameScreen', 'resultScreen'].forEach((s) => $(s).hidden = s !== id);
  window.scrollTo(0, 0);
}
function pick(list) { return list[Math.floor(Math.random() * list.length)]; }

// 새 게임 준비. body는 체형: -2(날씬) ~ 0(보통) ~ 6(많이 통통)
function startGame() {
  game = { left: GAME_TIME, health: 0, exercise: 0, body: 0, width: 1, x: 110, y: 490,
           items: [], spawn: 0, food: 0, junk: 0, sport: 0, hit: 0, quiz: 0, correct: 0,
           safe: 0, clock: 0 };
  target = null;
  clearKeys();
  show('gameScreen');
  updateHud();
  draw();
  running = true;
  say('달려요! 건강한 음식을 골라 지나가세요.');
}

// 체형 이름
function bodyName() {
  return game.body < 0 ? '날씬' : game.body < 2 ? '보통' : game.body < 4 ? '통통' : '많이 통통';
}
// 체형 바꾸기 (범위를 넘지 않게)
function changeBody(amount) {
  game.body = Math.max(-2, Math.min(6, game.body + amount));
}

function updateHud() {
  const s = Math.ceil(game.left);
  $('time').textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  $('health').textContent = game.health;
  $('exercise').textContent = game.exercise;
  $('body').textContent = bodyName();
}

// 알림 잠깐 보여 주기
function say(text) {
  $('message').textContent = text;
  $('message').hidden = false;
  clearTimeout(msgTimer);
  msgTimer = setTimeout(() => $('message').hidden = true, 2500);
}

// 오른쪽에서 새 아이템 만들기 (건강 40%, 패스트푸드 20%, 운동 20%, 장애물 20%)
function spawnItem() {
  const r = Math.random();
  const type = r < 0.4 ? 'food' : r < 0.6 ? 'junk' : r < 0.8 ? 'sport' : 'block';
  game.items.push({ type, icon: pick(ICONS[type]), x: 520, y: pick(LANES) });
}

// 아이템을 지나칠 때
function collect(item) {
  if (item.type === 'food') { game.health += 10; game.food++; changeBody(-1); }
  if (item.type === 'junk') { game.junk++; changeBody(1); say(JUNK_TIPS[item.icon]); }
  if (item.type === 'sport') { game.exercise += 15; game.sport++; changeBody(-1); }
  if (item.type === 'block' && game.safe <= 0) {
    game.health = Math.max(0, game.health - 15);
    game.hit++;
    game.safe = 1.5;       // 잠깐 동안 보호
    say('💥 쿵! 장애물 조심! -15점');
  }
}

// 시간이 흐를 때마다 계산 (dt = 지난 시간, 초)
function update(dt) {
  game.left -= dt;
  game.clock += dt;
  game.safe -= dt;
  // 체형은 부드럽게 변해요
  game.width += (1 + game.body * 0.17 - game.width) * Math.min(1, dt * 6);

  // 통통해질수록 움직임이 조금 느려져요
  const step = (330 - Math.max(0, game.body) * 25) * dt;
  if (keys.ArrowLeft) game.x -= step;
  if (keys.ArrowRight) game.x += step;
  if (keys.ArrowUp) game.y -= step;
  if (keys.ArrowDown) game.y += step;
  if (target) {
    const dx = target.x - game.x, dy = target.y - game.y;
    const d = Math.hypot(dx, dy);
    if (d > 1) {
      const move = Math.min(d, step);
      game.x += dx / d * move;
      game.y += dy / d * move;
    }
  }
  game.x = Math.max(60, Math.min(420, game.x));
  game.y = Math.max(LANES[0], Math.min(LANES[2], game.y));

  game.spawn -= dt;
  if (game.spawn <= 0) { spawnItem(); game.spawn = 0.9; }

  game.items = game.items.filter((item) => {
    item.x -= RUN_SPEED * dt;
    if (Math.hypot(item.x - game.x, item.y - game.y) < 45) { collect(item); return false; }
    return item.x > -40;
  });

  updateHud();
  if (game.left <= 0) endGame();
  else if (game.quiz < 3 && game.clock >= GAME_TIME * QUIZ_AT[game.quiz]) openQuiz();
}

// ===== 그리기 =====
function emoji(icon, x, y, size) {
  ctx.font = size + 'px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#000';
  ctx.fillText(icon, x, y);
}
function box(x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}
function oval(x, y, rx, ry, color) {
  ctx.fillStyle = color;
  ctx.strokeStyle = '#2b2357';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

// 달리는 캐릭터
function drawRunner() {
  const { x, y, width } = game;
  if (game.safe > 0 && Math.floor(game.safe * 8) % 2) return; // 부딪히면 깜빡임
  const swing = Math.sin(game.clock * 14) * 16;                // 다리 흔들기
  ctx.strokeStyle = '#2b2357';
  ctx.lineWidth = 9 * Math.max(0.8, width);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - 6, y + 18); ctx.lineTo(x - 6 + swing, y + 46);
  ctx.moveTo(x + 6, y + 18); ctx.lineTo(x + 6 - swing, y + 46);
  ctx.stroke();
  oval(x, y, 19 * width, 27, character === 'boy' ? '#3478e0' : '#e75a9b'); // 몸통
  emoji(character === 'boy' ? '👦' : '👧', x, y - 40, 40 + Math.max(0, game.body) * 2); // 얼굴
}

function draw() {
  box(0, 0, 480, 640, '#bfeaff');
  // 뒤로 지나가는 미래 건물 (달리는 느낌)
  const colors = ['#b9a5f2', '#8fdcc8', '#ffc2d6', '#9fc9f5'];
  const heights = [220, 290, 180, 250];
  const move = game.clock * 60;
  for (let i = Math.floor(move / 120); i * 120 - move < 480; i++) {
    const x = i * 120 - move, h = heights[i % 4];
    box(x + 10, 370 - h, 95, h, colors[i % 4]);
    for (let y = 385 - h; y < 340; y += 45) {
      box(x + 27, y, 20, 20, '#fff6a8');
      box(x + 68, y, 20, 20, '#fff6a8');
    }
  }
  emoji('🚗', 540 - (game.clock * 90) % 600, 60, 34);
  emoji('🚁', (game.clock * 35) % 600 - 50, 120, 34);
  emoji('🤖', 540 - (game.clock * 60) % 900, 345, 40);

  // 도로와 움직이는 차선
  box(0, 370, 480, 270, '#6d65a3');
  for (let x = -((game.clock * RUN_SPEED) % 80); x < 480; x += 80) {
    box(x, 454, 40, 5, '#fff');
    box(x, 524, 40, 5, '#fff');
  }

  const back = { food: '#d5ffc9', junk: '#ffd9b0', sport: '#fff09a', block: '#ff9d9d' };
  const drawItem = (item) => {
    oval(item.x, item.y, 27, 27, back[item.type]);
    emoji(item.icon, item.x, item.y + 2, 32);
  };
  // 뒤에 있는 것부터 그리기
  game.items.filter((i) => i.y <= game.y).forEach(drawItem);
  drawRunner();
  game.items.filter((i) => i.y > game.y).forEach(drawItem);
}

// 반복 실행: 1초에 약 60번
function loop(now) {
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;
  if (running) {
    update(dt);
    draw();
  }
  requestAnimationFrame(loop);
}

// ===== 팝업 창 =====
function openPopup(title, text, buttons) {
  running = false;                 // 팝업 동안 시간 정지
  target = null;
  clearKeys();
  $('popTitle').textContent = title;
  $('popText').textContent = text;
  $('popButtons').innerHTML = '';
  buttons.forEach(([label, action]) => {
    const b = document.createElement('button');
    b.textContent = label;
    b.onclick = action;
    $('popButtons').appendChild(b);
  });
  $('popup').hidden = false;
}
function closePopup() {
  $('popup').hidden = true;
  running = true;
}
function openQuiz() {
  const quiz = QUIZZES[game.quiz];
  const number = ++game.quiz;
  openPopup('❓ 건강 퀴즈 ' + number + '/3', quiz.q, quiz.a.map((answer, i) => [answer, () => {
    const right = i === quiz.ok;
    if (right) { game.correct++; game.health += 50; updateHud(); }
    openPopup(right ? '🎉 정답! +50점' : '😊 아쉬워요!',
      '정답: ' + quiz.a[quiz.ok] + '. ' + quiz.why, [['계속 달리기', closePopup]]);
  }]));
}

// ===== 결과 =====
function endGame() {
  running = false;
  $('popup').hidden = true;
  const total = game.health + game.exercise;
  const [icon, name] =
    total >= 1200 ? ['🦸', '건강 히어로'] :
    total >= 700 ? ['🧭', '건강 탐험가'] :
    total >= 300 ? ['🌱', '건강 새싹'] : ['🐣', '건강 연습생'];
  $('gradeIcon').textContent = icon;
  $('grade').textContent = name;
  $('total').textContent = total;
  $('report').innerHTML = [
    '🏃 마지막 체형: ' + bodyName(),
    '🥗 건강 음식: ' + game.food + '개',
    '🍔 패스트푸드·탄산음료: ' + game.junk + '개',
    '💪 운동 아이템: ' + game.sport + '개 (' + game.exercise + '점)',
    '🚧 장애물 충돌: ' + game.hit + '번',
    '❓ 퀴즈 정답: ' + game.correct + ' / ' + game.quiz + '문제'
  ].map((t) => '<li>' + t + '</li>').join('');
  $('advice').textContent =
    (game.junk > game.food / 3 ? '다음에는 채소, 과일, 단백질 음식을 더 골라 보세요!' :
      '잘 골라 먹었어요. 생활에서도 실천해 보세요!') +
    ' (게임 속 체형 변화는 쉽게 보여 주려고 과장한 표현이에요.)';
  show('resultScreen');
}

// ===== 버튼, 키보드, 터치 =====
function clearKeys() { Object.keys(keys).forEach((k) => keys[k] = false); }

$('startBtn').onclick = () => show('selectScreen');
document.querySelectorAll('.choice').forEach((b) => b.onclick = () => {
  character = b.dataset.char;
  startGame();
});
$('retryBtn').onclick = () => show('selectScreen');
$('pauseBtn').onclick = () => openPopup('⏸ 잠깐 멈춤', '준비되면 계속하기를 눌러 주세요.', [['계속하기', closePopup]]);
$('quitBtn').onclick = endGame;

addEventListener('keydown', (e) => {
  if (running && e.key.startsWith('Arrow')) {
    e.preventDefault();   // 화면 스크롤 막기
    keys[e.key] = true;
    target = null;
  }
});
addEventListener('keyup', (e) => keys[e.key] = false);
addEventListener('blur', clearKeys);

// 터치/마우스 위치를 게임 좌표로 바꾸기
function point(e) {
  const r = canvas.getBoundingClientRect();
  target = { x: (e.clientX - r.left) * 480 / r.width, y: (e.clientY - r.top) * 640 / r.height };
}
canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); point(e); });
canvas.addEventListener('pointermove', (e) => { if (canvas.hasPointerCapture(e.pointerId)) point(e); });

requestAnimationFrame((now) => { lastTime = now; loop(now); });
