/*
 * SANKOFA logo 捲動動畫
 * 階段 1（浮現）：往下捲時，logo 在畫面中央由透明慢慢浮現，尺寸很大
 * 階段 2（縮小）：繼續捲，logo 一邊縮小一邊移到頂部中間
 * 階段 3（固定）：到達頂部後固定不動
 */

// ===== 可調整的參數（捲動距離以「視窗高度」為單位，1 = 捲了一整個畫面） =====
const LOGO = {
  fadeStart: 0.05,  // 開始浮現
  fadeEnd:   0.5,   // 完全浮現（之後開始縮小）
  moveEnd:   1.3,   // 縮小完成、固定在頂部
  bigVw:     0.8,   // 中央大 logo 最多佔視窗寬度的比例
  bigVh:     0.6,   // 中央大 logo 最多佔視窗高度的比例
  bigMax:    960,   // 中央大 logo 的最大寬度（px）
  smallW:    160,   // 頂部小 logo 的寬度（px）
  top:       16,    // 頂部小 logo 距離視窗上緣（px）
  ease:      0.12,  // 跟隨的柔順度（0~1，越小越有慣性）
};

const logo = document.querySelector('.site-logo');
const logoImg = logo.querySelector('img');
const hint = document.querySelector('.scroll-hint');

let logoCurrent = window.scrollY;
let logoRunning = false;
const logoReduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const clamp01 = (t) => Math.min(1, Math.max(0, t));
const lerp = (a, b, t) => a + (b - a) * t;
const easeInOut = (t) => t * t * (3 - 2 * t);   // 頭尾放慢，中間較快

function renderLogo(s) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const ratio = (logoImg.naturalHeight / logoImg.naturalWidth) || 689 / 1200;

  // 大 logo 的寬度：不超過視窗寬、高的比例，也不超過最大值
  const bigW = Math.min(vw * LOGO.bigVw, (vh * LOGO.bigVh) / ratio, LOGO.bigMax);
  const smallW = Math.min(LOGO.smallW, vw * 0.35);
  logo.style.width = bigW + 'px';

  const fadeT = easeInOut(clamp01((s - LOGO.fadeStart * vh) / ((LOGO.fadeEnd - LOGO.fadeStart) * vh)));
  const moveT = easeInOut(clamp01((s - LOGO.fadeEnd * vh) / ((LOGO.moveEnd - LOGO.fadeEnd) * vh)));

  const scale = lerp(1, smallW / bigW, moveT) * lerp(0.9, 1, fadeT); // 浮現時從 90% 放大到 100%
  const y = lerp((vh - bigW * ratio) / 2, LOGO.top, moveT);          // 從畫面中央移到頂部

  logo.style.opacity = fadeT;
  logo.style.transform = `translate(-50%, ${y}px) scale(${scale})`;
  logo.style.pointerEvents = fadeT > 0.5 ? 'auto' : 'none';

  // logo 完全停在頂部時，讓 menu 按鈕出現（樣式見 style.css 的 .logo-docked）
  document.body.classList.toggle('logo-docked', moveT > 0.98);

  // 「往下捲」提示：一開始捲就淡出
  if (hint) hint.style.opacity = 1 - clamp01(s / (LOGO.fadeEnd * vh));
}

function logoTick() {
  const target = window.scrollY;
  logoCurrent = logoReduceMotion ? target : logoCurrent + (target - logoCurrent) * LOGO.ease;

  if (Math.abs(target - logoCurrent) < 0.1) {
    logoCurrent = target;
    renderLogo(logoCurrent);
    logoRunning = false;
    return;
  }
  renderLogo(logoCurrent);
  requestAnimationFrame(logoTick);
}

function startLogo() {
  if (!logoRunning) {
    logoRunning = true;
    requestAnimationFrame(logoTick);
  }
}

window.addEventListener('scroll', startLogo, { passive: true });
window.addEventListener('resize', () => renderLogo(logoCurrent));
logoImg.addEventListener('load', () => renderLogo(logoCurrent));
renderLogo(logoCurrent);
