/*
 * about 背景的捲動動畫
 *   畫作：圓形從中心長大（像一顆球出現），裡面的畫慢慢往下滑、微微縮小
 *   人物：顆粒溶解的方式浮現（SVG 濾鏡 #about-dissolve），同時有視差往上
 * 進度 0 = about 區塊頂端碰到畫面底部，1 = about 區塊底端碰到畫面底部。往回捲就倒著播。
 */

// ===== 可調整的參數（進度 0~1） =====
const ABOUT_BG = {
  circleFrom: 0.02, circleTo: 0.32,   // 畫作圓形長大
  dissolveFrom: 0.1, dissolveTo: 0.42, // 人物溶解浮現
  paintingDrift: 9,    // 畫作往下滑多少（%）
  figureRise: 22,      // 人物整段往上升多少（vh）
  ease: 0.1,           // 跟隨捲動的柔順度
};

(() => {
  const section = document.querySelector('.about');
  const painting = document.querySelector('.about-painting');
  const paintingImg = painting && painting.querySelector('img');
  const figure = document.querySelector('.about-figure');
  const figureImg = figure && figure.querySelector('img');
  const funcA = document.getElementById('about-dissolve-a');
  if (!section || !painting || !figure) return;

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduceMotion) return;   // 減少動態效果：CSS 直接顯示靜態的畫

  const clamp = (x) => Math.min(1, Math.max(0, x));
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const SLOPE = 14;   // 溶解邊緣的銳利度（和 index.html 濾鏡裡的 slope 一致）

  let current = window.scrollY, running = false, last = -1;

  function progress(scroll) {
    const vh = window.innerHeight;
    const top = section.getBoundingClientRect().top + scroll;
    return clamp((scroll + vh - top) / section.offsetHeight);
  }

  function render() {
    const p = progress(current);
    if (p === last) return;
    last = p;

    // 畫作：圓形半徑 0 → 50%（滿圓），畫往下滑、從 1.15 倍縮到 1 倍
    const c = smooth(ABOUT_BG.circleFrom, ABOUT_BG.circleTo, p);
    painting.style.clipPath = `circle(${c * 50.5}% at 50% 50%)`;
    paintingImg.style.transform = `translateY(${(p - 0.5) * ABOUT_BG.paintingDrift}%) scale(${1.15 - 0.15 * c})`;

    // 人物：溶解浮現（雜訊門檻由「全部隱藏」移到「全部顯示」），浮現完就拿掉濾鏡省效能
    const d = smooth(ABOUT_BG.dissolveFrom, ABOUT_BG.dissolveTo, p);
    if (d >= 1) {
      figureImg.style.filter = 'none';
    } else {
      figureImg.style.filter = '';
      funcA.setAttribute('intercept', (-SLOPE * 0.8 + (1 - SLOPE * 0.2 + SLOPE * 0.8) * d).toFixed(3));
    }
    figure.style.transform = `translateY(${(1 - p) * ABOUT_BG.figureRise}vh)`;   // 由下往上升，最後貼齊畫面底部
  }

  function tick() {
    const target = window.scrollY;
    current += (target - current) * ABOUT_BG.ease;
    if (Math.abs(target - current) < 0.5) { current = target; render(); running = false; return; }
    render();
    requestAnimationFrame(tick);
  }

  window.addEventListener('scroll', () => { if (!running) { running = true; requestAnimationFrame(tick); } }, { passive: true });
  window.addEventListener('resize', () => { last = -1; render(); });
  render();
})();
