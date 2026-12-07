/*
 * SANKOFA 首頁動態背景
 * 三色小球按「豎排」排列；捲動頁面時，每一排上下移動，
 * 相鄰的排方向相反，形成交錯的動態感。
 */

// ===== 可調整的參數 =====
const CONFIG = {
  columnsAcross: 4.5,  // 視窗寬度內大約放幾排（越大球越小）
  minPitch: 120,       // 球間距的最小值（px），手機上不會太小
  maxPitch: 380,       // 球間距的最大值（px）
  overlap: 1.24,       // 直徑 ÷ 間距；>1 就會重疊，參考圖約 1.24
  speed: 0.4,          // 捲動 1px 時，排移動幾 px
  ease: 0.08,          // 跟隨的柔順度（0~1，越小越有慣性）
};

const bg = document.getElementById('ball-bg');
let columns = [];      // 每一排：{ el, base, dir }
let pitch = 0;
let current = window.scrollY; // 目前顯示的捲動位置（平滑後）
let running = false;

// 使用者在系統設定裡關掉動畫時，背景保持靜止
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function build() {
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  pitch = Math.min(CONFIG.maxPitch, Math.max(CONFIG.minPitch, vw / CONFIG.columnsAcross));
  const d = pitch * CONFIG.overlap;
  document.documentElement.style.setProperty('--pitch', pitch + 'px');
  document.documentElement.style.setProperty('--d', d + 'px');

  bg.querySelectorAll('.ball-col').forEach((el) => el.remove());
  columns = [];

  const colCount = Math.ceil(vw / pitch) + 2;            // 左右各多一排，避免邊緣露空
  const ballsPerCol = Math.ceil((vh + d) / pitch) + 3;   // 上下多留幾顆，移動時不會斷

  for (let c = 0; c < colCount; c++) {
    const col = document.createElement('div');
    col.className = 'ball-col';
    col.style.left = (c - 1) * pitch + (pitch - d) / 2 + 'px';
    col.style.zIndex = c % 2 === 0 ? 2 : 1;               // 偶數排疊在奇數排上面

    for (let i = 0; i < ballsPerCol; i++) {
      const ball = document.createElement('div');
      ball.className = 'ball';
      ball.style.top = i * pitch + 'px';                 // 後面的球自然疊在前面的球上
      col.appendChild(ball);
    }

    bg.appendChild(col);
    columns.push({
      el: col,
      base: c % 2 === 0 ? 0 : pitch / 2,                 // 奇數排錯開半顆，和參考圖一樣
      dir: c % 2 === 0 ? 1 : -1,                         // 相鄰排移動方向相反
    });
  }

  render();
}

function render() {
  const move = reduceMotion ? 0 : current * CONFIG.speed;
  for (const col of columns) {
    // 取餘數讓排無限循環：每移動一個間距，畫面看起來完全一樣
    const offset = (((col.base + move * col.dir) % pitch) + pitch) % pitch;
    col.el.style.transform = `translate3d(0, ${offset - pitch * 2}px, 0)`;
  }
}

function tick() {
  const target = window.scrollY;
  current += (target - current) * CONFIG.ease;

  if (Math.abs(target - current) < 0.1) {
    current = target;
    render();
    running = false;   // 停下來後不再空跑，省電
    return;
  }

  render();
  requestAnimationFrame(tick);
}

function start() {
  if (!running) {
    running = true;
    requestAnimationFrame(tick);
  }
}

window.addEventListener('scroll', start, { passive: true });

let resizeTimer;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(build, 150);
});

build();
