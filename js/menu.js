/*
 * SANKOFA 選單
 * - logo 停到頂部後，右上角出現 menu 按鈕
 * - 滑鼠移到 menu 上（或點擊），右上角展開四分之一個紅色太陽，頁面變暗
 * - 太陽有四道光芒，各自指向一個子選單；選項上下等距
 * - 滑鼠離開、按 Esc、或往上捲到 logo 離開頂部時收起
 */

// ===== 可調整的參數（以 1440×900 的畫面為基準，小畫面會等比縮小） =====
const SUN = {
  core: 190,      // 最內圈紅色圓的半徑（menu 字收在這裡面）
  band: 34,       // 每一圈紅色的寬度
  gap: 11,        // 圈與圈之間鏤空的寬度
  rings: 4,       // 外圈數量
  ray: 170,       // 光芒長度
  rayHalf: 6,     // 光芒底部的半角（度）
  labelR: 660,    // 選項排在這個半徑的弧上
  y0: 130,        // 第一個選項的高度（px）
  step: 140,      // 選項之間的上下間距（px）
  labelSize: 34,  // 選項字高（px）
  closeDelay: 250 // 滑鼠離開後多久收起（毫秒）
};

const menu = document.getElementById('menu');
const menuBtn = menu.querySelector('.menu-btn');
const sunSvg = menu.querySelector('.menu-sun');
const navLinks = [...menu.querySelectorAll('.menu-nav > a')];
let closeTimer;

const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

// 有第三級選單的選項（例如 art）：data-sub 指向選單的 id
const subMenus = navLinks
  .filter((a) => a.dataset.sub)
  .map((parent) => ({ parent, list: document.getElementById(parent.dataset.sub), timer: 0 }));

function openSub(s) {
  clearTimeout(s.timer);
  subMenus.forEach((o) => o !== s && closeSub(o));
  s.list.classList.add('is-open');
  s.parent.setAttribute('aria-expanded', 'true');
}
function closeSub(s) {
  clearTimeout(s.timer);
  s.list.classList.remove('is-open');
  s.parent.setAttribute('aria-expanded', 'false');
}

function buildSun() {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const S = Math.max(0.55, Math.min(1, vw / 1300, vh / 820)); // 小畫面等比縮小
  const P = 900;                                              // SVG 內部座標範圍
  const outer = SUN.core + SUN.rings * (SUN.gap + SUN.band);
  const tip = outer + SUN.ray;

  // 光芒角度：從右上角指向每個選項（選項上下等距，排在弧上）
  const angles = navLinks.map((_, i) =>
    Math.asin(Math.min(1, (SUN.y0 + i * SUN.step) / SUN.labelR)) * 180 / Math.PI);

  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const pt = (r, deg) => {
    const a = (deg * Math.PI) / 180;
    return [-r * Math.cos(a), r * Math.sin(a)];       // 原點在右上角，往左下展開
  };
  const arc = (r, wob = 2.5) => {                     // 帶一點手刻抖動的四分之一圓
    let d = 'M0,0';
    for (let a = -4; a <= 94; a += 2) {
      const [x, y] = pt(r + (rnd() - 0.5) * wob * 2, a);
      d += `L${x.toFixed(1)},${y.toFixed(1)}`;
    }
    return d + 'Z';
  };

  let shapes = `<path d="${arc(outer)}"/>`;
  let cuts = '';
  angles.forEach((a) => {
    const b1 = pt(outer - 8, a - SUN.rayHalf);
    const b2 = pt(outer - 8, a + SUN.rayHalf);
    const t = pt(tip, a);
    shapes += `<path d="M${b1}L${t}L${b2}Z"/>`;
    for (let k = 1; k <= 4; k++) {                    // 光芒裡的刻線
      const base = pt(outer + 4, a - SUN.rayHalf + 2 * SUN.rayHalf * (k / 5));
      const f = 0.24 + rnd() * 0.1;
      const end = [t[0] + (base[0] - t[0]) * f, t[1] + (base[1] - t[1]) * f];
      cuts += `<path d="M${base}L${end}" stroke="black" stroke-width="${(2.4 + rnd() * 1.4).toFixed(1)}" stroke-linecap="round" fill="none"/>`;
    }
  });
  for (let i = 0; i < SUN.rings; i++) {               // 同心圓之間的鏤空細縫
    const r0 = SUN.core + i * (SUN.gap + SUN.band);
    cuts += `<path d="${arc(r0 + SUN.gap, 2)}${arc(r0, 2)}" fill="black" fill-rule="evenodd"/>`;
  }

  // 滑鼠感應範圍：比選項再大一圈的四分之一圓
  const hit = `<path class="menu-hit" d="${arc(SUN.labelR + 150, 0)}"/>`;

  sunSvg.setAttribute('width', P * S);
  sunSvg.setAttribute('height', P * S);
  sunSvg.setAttribute('viewBox', `${-P} 0 ${P} ${P}`);
  sunSvg.innerHTML = `
    <defs>
      <filter id="sun-print" x="-5%" y="-5%" width="110%" height="110%">
        <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="3" result="w"/>
        <feDisplacementMap in="SourceGraphic" in2="w" scale="5" result="d"/>
        <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="1" seed="9" result="n"/>
        <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -3 2.6" result="holes"/>
        <feComposite in="d" in2="holes" operator="in"/>
      </filter>
      <mask id="sun-cut" maskUnits="userSpaceOnUse" x="${-P}" y="0" width="${P}" height="${P}">
        <rect x="${-P}" y="0" width="${P}" height="${P}" fill="white"/>${cuts}
      </mask>
    </defs>
    ${hit}
    <g filter="url(#sun-print)"><g class="menu-sun-red" mask="url(#sun-cut)">${shapes}</g></g>`;

  // 選項位置
  document.documentElement.style.setProperty('--menu-scale', S);
  navLinks.forEach((link, i) => {
    link.style.setProperty('--i', i);
    link.style.fontSize = SUN.labelSize * S + 'px';
    const w = link.offsetWidth;
    const h = link.offsetHeight;
    const r = SUN.labelR * S;
    const y = (SUN.y0 + i * SUN.step) * S;
    const x = vw - r * Math.cos((angles[i] * Math.PI) / 180);
    link.style.left = Math.max(12, Math.min(x - w / 2, vw - 12 - w)) + 'px';
    link.style.top = y - h / 2 + 'px';
  });

  // 第三級選單：右緣貼著父選項的左邊，第一項和父選項同高
  subMenus.forEach(({ parent, list }) => {
    const pl = parseFloat(parent.style.left);
    const pt = parseFloat(parent.style.top);
    list.style.right = Math.max(0, vw - pl) + 'px';
    const listH = list.offsetHeight;
    const top = Math.max(8, Math.min(pt - 6, vh - listH - 8));
    list.style.top = top + 'px';
  });
}

function openMenu() {
  clearTimeout(closeTimer);
  if (!document.body.classList.contains('logo-docked')) return;
  menu.classList.add('is-open');
  menuBtn.setAttribute('aria-expanded', 'true');
}

function closeMenu() {
  clearTimeout(closeTimer);
  subMenus.forEach(closeSub);
  menu.classList.remove('is-open');
  menuBtn.setAttribute('aria-expanded', 'false');
}

// 滑鼠：移上去打開，離開後稍等再收起（避免移動途中閃一下就關掉）
if (canHover) {
  menuBtn.addEventListener('mouseenter', openMenu);
  menu.addEventListener('mouseenter', () => {
    if (menu.classList.contains('is-open')) clearTimeout(closeTimer);
  });
  menu.addEventListener('mouseleave', () => {
    closeTimer = setTimeout(closeMenu, SUN.closeDelay);
  });
}

// 點擊／觸控／鍵盤：切換開關
menuBtn.addEventListener('click', () => {
  menu.classList.contains('is-open') ? closeMenu() : openMenu();
});
navLinks.forEach((link) => link.addEventListener('click', (e) => {
  // 觸控裝置：第一次點有第三級選單的選項時先展開，再點一次才前往
  const s = subMenus.find((o) => o.parent === link);
  if (s && !canHover && !s.list.classList.contains('is-open')) {
    e.preventDefault();
    openSub(s);
    return;
  }
  closeMenu();
}));

subMenus.forEach((s) => {
  const leave = () => { s.timer = setTimeout(() => closeSub(s), 220); };
  if (canHover) {
    [s.parent, s.list].forEach((el) => {
      el.addEventListener('mouseenter', () => menu.classList.contains('is-open') && openSub(s));
      el.addEventListener('mouseleave', leave);
    });
  }
  // 鍵盤：Tab 到 art 或選單裡的項目時展開，離開後收起
  [s.parent, s.list].forEach((el) => {
    el.addEventListener('focusin', () => openSub(s));
    el.addEventListener('focusout', (e) => {
      if (!s.parent.contains(e.relatedTarget) && !s.list.contains(e.relatedTarget)) leave();
    });
  });
  s.list.querySelectorAll('a').forEach((a) => a.addEventListener('click', closeMenu));
  // 其他主選項被指到時，收起第三級選單
  navLinks.forEach((other) => {
    if (other !== s.parent) other.addEventListener('mouseenter', () => closeSub(s));
  });
});

// 觸控裝置：點選單以外的地方收起
document.addEventListener('click', (e) => {
  if (menu.classList.contains('is-open') && !menuBtn.contains(e.target) &&
      !navLinks.some((a) => a.contains(e.target)) && !sunSvg.contains(e.target) &&
      !subMenus.some((s) => s.list.contains(e.target))) {
    closeMenu();
  }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && menu.classList.contains('is-open')) {
    closeMenu();
    menuBtn.focus();
  }
});

// logo 離開頂部（往上捲回去）時收起選單
window.addEventListener('scroll', () => {
  if (!document.body.classList.contains('logo-docked')) closeMenu();
}, { passive: true });

let menuResizeTimer;
window.addEventListener('resize', () => {
  clearTimeout(menuResizeTimer);
  menuResizeTimer = setTimeout(buildSun, 150);
});

buildSun();
