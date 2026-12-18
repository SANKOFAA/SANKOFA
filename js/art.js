/*
 * SANKOFA art 區塊的動態效果
 * - 進入畫面時：剪紙字逐字跳出、段落往上浮現、人名標籤依序彈出、重點詞畫底線
 * - 捲動時：背景大數字視差移動、太陽紋圓環旋轉、左側目錄的進度條和目前章節
 * - 跑馬燈：平常慢慢跑，捲得越快跑越快
 */

// ===== 可調整的參數 =====
const ART = {
  numParallax: 0.25,   // 大數字的視差強度
  ringSpin: 0.06,      // 圓環旋轉速度（度／捲動 1px）
  marqueeSpeed: 0.6,   // 跑馬燈平常的速度（px／frame）
  marqueeBoost: 0.25,  // 捲動速度對跑馬燈的加速
};

const artRoot = document.getElementById('art');
const artReduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ----- 1. 剪紙字：每個字母一個序號，用來錯開出現時間 -----
artRoot.querySelectorAll('[data-cut-font] .cut-glyphs').forEach((g) => {
  [...g.children].forEach((ch, i) => {
    ch.style.setProperty('--gi', i);
    ch.style.setProperty('--tilt', (i % 2 ? -1 : 1) * (6 + (i * 7) % 9));
  });
});

// 章節標題的字母數（CSS 用來自動縮放字級）
artRoot.querySelectorAll('.art-ch-title').forEach((t) => {
  t.style.setProperty('--len', t.textContent.trim().length);
});

// 人名標籤的序號
artRoot.querySelectorAll('.art-names').forEach((ul) => {
  [...ul.children].forEach((li, i) => li.style.setProperty('--ni', i));
});

// 同一組配圖依序揭開（每個元素各自進場，所以只在同一組裡錯開）
artRoot.querySelectorAll('.art-gallery').forEach((g) => {
  [...g.children].forEach((fig, i) => fig.style.setProperty('--ri', i));
});

// ----- 2. 太陽紋圓環（和選單的太陽同一套語彙） -----
function ringSvg(color, rings = 6) {
  let d = '';
  for (let i = 0; i < rings; i++) {
    const r = 100 - i * 15;
    d += `<circle cx="100" cy="100" r="${r - 4}" fill="none" stroke="${color}" stroke-width="7"
      stroke-dasharray="${i % 2 ? '40 14' : '120 10'}"/>`;
  }
  // 放射狀的光芒
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    d += `<line x1="${100 + Math.cos(a) * 14}" y1="${100 + Math.sin(a) * 14}"
      x2="${100 + Math.cos(a) * 22}" y2="${100 + Math.sin(a) * 22}" stroke="${color}" stroke-width="4" stroke-linecap="round"/>`;
  }
  return `<svg class="art-ring" viewBox="0 0 200 200" aria-hidden="true">${d}</svg>`;
}

const rings = [];
const heroEl = artRoot.querySelector('.art-hero');
heroEl.insertAdjacentHTML('afterbegin', ringSvg('#E8494C', 7));
rings.push({ el: heroEl.querySelector('.art-ring'), dir: 1 });

const chapters = [...artRoot.querySelectorAll('.art-ch')];
chapters.forEach((ch, i) => {
  ch.insertAdjacentHTML('afterbegin', ringSvg(i % 2 ? '#E8494C' : '#2E9A5E'));
  rings.push({ el: ch.querySelector('.art-ring'), dir: i % 2 ? 1 : -1 });
});

// ----- 3. 進入畫面就加上 .is-in（只觸發一次） -----
const revealTargets = artRoot.querySelectorAll(
  '[data-reveal], .art-stripe, .art-hero, .art-ch-head, .art-marquee'
);
if (artReduce || !('IntersectionObserver' in window)) {
  revealTargets.forEach((el) => el.classList.add('is-in'));
} else {
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) {
        e.target.classList.add('is-in');
        io.unobserve(e.target);
      }
    });
  }, { rootMargin: '0px 0px -12% 0px', threshold: 0.1 });
  revealTargets.forEach((el) => io.observe(el));
}

// ----- 4. 左側目錄：目前章節 -----
const railLinks = [...artRoot.querySelectorAll('.art-rail a')];
const railFill = artRoot.querySelector('.art-rail-fill');
const bodyEl = artRoot.querySelector('.art-body');

function updateActive() {
  const mid = window.innerHeight * 0.45;
  let active = -1;
  chapters.forEach((ch, i) => {
    if (ch.getBoundingClientRect().top < mid) active = i;
  });
  railLinks.forEach((a, i) => a.classList.toggle('is-active', i === active));
}

// ----- 5. 跑馬燈：內容複製一份，無限循環 -----
const marquee = artRoot.querySelector('.art-marquee-track');
const marqueeCopy = marquee.firstElementChild.cloneNode(true);
marqueeCopy.setAttribute('aria-hidden', 'true');   // 複製的那份只是裝飾，螢幕閱讀器不重複念
marquee.appendChild(marqueeCopy);
let marqueeX = 0;
let marqueeVisible = false;

// ----- 6. 捲動連動（一個 rAF 迴圈，只在 art 區塊出現在畫面上時跑） -----
const nums = chapters.map((ch) => ch.querySelector('.art-ch-num'));
let lastY = window.scrollY;
let velocity = 0;

function frame() {
  const y = window.scrollY;
  velocity += ((y - lastY) - velocity) * 0.2;
  lastY = y;
  const vh = window.innerHeight;

  if (!artReduce) {
    // 大數字：章節越接近畫面上方，偏移越小
    nums.forEach((n, i) => {
      const r = chapters[i].getBoundingClientRect();
      if (r.bottom < -200 || r.top > vh + 200) return;
      n.style.transform = `translate3d(0, ${(r.top - vh * 0.3) * -ART.numParallax}px, 0)`;
    });

    // 圓環旋轉
    rings.forEach((rg) => {
      rg.el.style.transform = `rotate(${y * ART.ringSpin * rg.dir}deg)`;
    });

    // 跑馬燈
    if (marqueeVisible) {
      marqueeX -= ART.marqueeSpeed + Math.abs(velocity) * ART.marqueeBoost;
      const half = marqueeCopy.offsetLeft;            // 第一份的寬度（含間距）
      if (half > 0 && -marqueeX >= half) marqueeX += half;
      marquee.style.transform = `translate3d(${marqueeX}px, 0, 0)`;
    }
  }

  // 目錄進度條
  const br = bodyEl.getBoundingClientRect();
  const p = Math.min(1, Math.max(0, (vh * 0.45 - br.top) / br.height));
  railFill.style.transform = `scaleY(${p})`;
  updateActive();
}

let artVisible = false;
let artLoop = false;
function loop() {
  if (!artVisible) { artLoop = false; return; }
  frame();
  requestAnimationFrame(loop);
}

new IntersectionObserver(([e]) => {
  artVisible = e.isIntersecting;
  if (artVisible && !artLoop) {
    artLoop = true;
    lastY = window.scrollY;
    requestAnimationFrame(loop);
  }
}).observe(artRoot);

new IntersectionObserver(([e]) => {
  marqueeVisible = e.isIntersecting;
}).observe(artRoot.querySelector('.art-marquee'));

// ----- 7. 內文的「fig. N」：點了捲到圖片並閃一下；滑鼠停著時對應的圖亮起 -----
artRoot.querySelectorAll('.art-ref').forEach((ref) => {
  const fig = document.getElementById('fig-' + ref.dataset.fig);
  if (!fig) return;
  ref.addEventListener('mouseenter', () => fig.classList.add('is-hot'));
  ref.addEventListener('mouseleave', () => fig.classList.remove('is-hot'));
  ref.addEventListener('click', (e) => {
    e.preventDefault();
    fig.classList.add('is-in');
    fig.scrollIntoView({ behavior: artReduce ? 'auto' : 'smooth', block: 'center' });
    fig.classList.remove('is-flash');
    void fig.offsetWidth;                 // 重新觸發動畫
    fig.classList.add('is-flash');
  });
});
