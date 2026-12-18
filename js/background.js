/*
 * SANKOFA 首頁動態背景：平面三色球「往下滑 → 溶解 → about」
 *
 * 首頁頂部的 .intro 區塊很高，畫面黏住不動，只有動畫跟著捲動走：
 *   ① 滑動（整段）     所有球慢慢往下滑，上層的排比下層稍快，有一點前後的層次
 *   ② 溶解（30–85%）   每顆球在不同時間從邊緣開始一顆顆溶解成顆粒消失，從縫隙裡露出後面的畫（.intro-art）
 *   ③ about（80–96%）  畫鋪滿整個畫面，about 標題淡入；之後畫跟著 about 標題一起往上捲走
 * 往回捲就倒著播放。
 *
 * 用 WebGL 逐點畫（溶解的顆粒邊緣需要逐點計算）；瀏覽器不支援 WebGL 時改用一般 canvas，球改成逐顆淡出。
 */

// ===== 可調整的參數 =====
const BALL = {
  columnsAcross: 4.5,  // 視窗寬度內大約放幾排（越大球越小）
  minPitch: 120,       // 球間距的最小值（px）
  maxPitch: 380,       // 球間距的最大值（px）
  overlap: 1.24,       // 直徑 ÷ 間距；>1 就會互相重疊
  slide: 2.2,          // 整段動畫往下滑幾個球間距（越大越快）
  backLayer: 0.8,      // 下層的排滑動速度是上層的幾倍（<1 有前後層次）
  grain: 26,           // 溶解顆粒的大小（px，越小越細）
  ease: 0.08,          // 跟隨捲動的柔順度（0~1，越小越有慣性）
  maxPixels: 2.6e6,    // 畫布像素上限，避免 4K 螢幕太吃效能
};

// 各階段在進度（0~1）中的位置
const PHASE = { dissolveFrom: 0.3, dissolveTo: 0.85, aboutFrom: 0.8, aboutTo: 0.96 };

const COLORS = { red: [0xE8, 0x49, 0x4C], black: [0x2B, 0x2A, 0x2A], green: [0x2E, 0x9A, 0x5E] };

const bgWrap = document.getElementById('ball-bg');
const canvas = bgWrap.querySelector('canvas');
const intro = document.querySelector('.intro');
const aboutHead = document.querySelector('.about-head');
const introArt = bgWrap.querySelector('.intro-art');
const introArtImg = introArt && introArt.querySelector('img');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const TAU = Math.PI * 2;

let vw = 0, vh = 0, dpr = 1;

/* ===== 由捲動進度算出這一格的數值（WebGL 和平面版共用） ===== */
function computeFrame(p) {
  const pitch = Math.min(BALL.maxPitch, Math.max(BALL.minPitch, vw / BALL.columnsAcross));
  const s = reduceMotion ? 0 : p * BALL.slide * pitch;      // 往下滑的距離
  return {
    pitch,
    r: pitch * BALL.overlap / 2,
    offEven: s,                                             // 上層（偶數排）
    offOdd: pitch / 2 + s * BALL.backLayer,                 // 下層（奇數排，錯開半顆）
    dissolve: reduceMotion ? 0 : (p - PHASE.dissolveFrom) / (PHASE.dissolveTo - PHASE.dissolveFrom),
    fade: reduceMotion ? smooth(PHASE.dissolveFrom, PHASE.dissolveTo, p) : 0,
  };
}

/* ===== WebGL 版 ===== */
const VERT = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }`;

const rgbVec = (c) => `vec3(${c.map((v) => (v / 255).toFixed(4)).join(',')})`;
const FRAG = `
precision highp float;
uniform vec2  uView;      // 視窗大小（CSS px）
uniform float uDpr;
uniform float uPitch, uR;
uniform vec2  uOff;       // 上層、下層的往下位移
uniform float uDissolve;  // 溶解進度：<0 還沒開始，>1 全部溶完
uniform float uGrain;     // 顆粒大小

const vec3 RED   = ${rgbVec(COLORS.red)};
const vec3 BLACK = ${rgbVec(COLORS.black)};
const vec3 GREEN = ${rgbVec(COLORS.green)};
const vec3 EDGE  = vec3(0.96, 0.92, 0.85);   // 溶解邊緣的米白色細邊

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
// 大小兩層雜訊疊起來：邊緣有大的起伏，也有細碎的顆粒
float grain(vec2 p) { return 0.62 * noise(p) + 0.38 * noise(p * 2.7 + 17.0); }

// 把一顆球疊到目前的顏色上；id 用來決定這顆球什麼時候開始溶解
vec4 paintBall(vec4 col, vec2 P, vec2 c, vec2 id) {
  vec2 q = P - c;
  float d = length(q);
  float px = 1.0 / uDpr;
  float cover = 1.0 - smoothstep(uR - px, uR + px, d);
  if (cover <= 0.0) return col;

  // 上紅、中黑、下綠
  float t = q.y / uR;
  vec3 base = t < -1.0 / 3.0 ? RED : (t < 1.0 / 3.0 ? BLACK : GREEN);

  // 溶解：每顆球隨機早晚開始；從球的外緣往中心吃進去，邊緣是顆粒狀
  float delay = hash(id) * 0.55;
  float a = clamp((uDissolve - delay) / 0.45, 0.0, 1.0);
  if (a > 0.0) {
    float n = grain(q / uGrain + id * 7.31) * 0.75 + (1.0 - d / uR) * 0.25;
    float e = 0.035;
    float thr = a * (1.0 + 2.0 * e + 0.08) - e;
    float keep = smoothstep(thr - e, thr + e, n);
    float rim = keep * (1.0 - smoothstep(thr + e, thr + e + 0.03, n));
    base = mix(base, EDGE, rim * 0.6);
    cover *= keep;
  }
  return mix(col, vec4(base, 1.0), cover);   // 預乘 alpha：沒有球的地方是透明的
}

void main() {
  vec2 P = vec2(gl_FragCoord.x, uView.y * uDpr - gl_FragCoord.y) / uDpr;
  vec4 col = vec4(0.0);
  if (uDissolve < 1.0) {
    float c0 = floor((P.x - 0.5 * uPitch) / uPitch + 1.5);
    // 先畫下層（奇數排）再畫上層（偶數排）；同一排由上往下畫，下面的球蓋住上面的球
    for (int pass = 0; pass < 2; pass++) {
      for (int dc = -1; dc <= 1; dc++) {
        float c = c0 + float(dc);
        float odd = mod(c, 2.0);
        if ((pass == 0) != (odd > 0.5)) continue;
        float off = odd > 0.5 ? uOff.y : uOff.x;
        float x = (c - 1.0) * uPitch + 0.5 * uPitch;
        float m0 = floor((P.y - off) / uPitch + 0.5);
        for (int dm = -1; dm <= 1; dm++) {
          float m = m0 + float(dm);
          col = paintBall(col, P, vec2(x, m * uPitch + off), vec2(c, m));
        }
      }
    }
  }
  gl_FragColor = col;
}`;

function createGL() {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: true, premultipliedAlpha: true });
  if (!gl) return null;
  const compile = (type, src) => {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src); gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
    return sh;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'aPos');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  const u = {};
  ['uView', 'uDpr', 'uPitch', 'uR', 'uOff', 'uDissolve', 'uGrain']
    .forEach((n) => { u[n] = gl.getUniformLocation(prog, n); });

  return (f) => {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(u.uView, vw, vh);
    gl.uniform1f(u.uDpr, dpr);
    gl.uniform1f(u.uPitch, f.pitch);
    gl.uniform1f(u.uR, f.r);
    gl.uniform2f(u.uOff, f.offEven, f.offOdd);
    gl.uniform1f(u.uDissolve, f.dissolve);
    gl.uniform1f(u.uGrain, BALL.grain);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}

/* ===== 平面版（沒有 WebGL 時）：同樣往下滑，溶解改成逐顆縮小淡出 ===== */
function create2D() {
  const ctx = canvas.getContext('2d');
  const rgb = (c) => `rgb(${c.join(',')})`;
  const rand = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  return (f) => {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, vw, vh);
    const h = (2 * f.r) / 3;
    for (const odd of [1, 0]) {
      for (let c = 0; c <= Math.ceil(vw / f.pitch) + 1; c++) {
        if (c % 2 !== odd) continue;
        const x = (c - 1) * f.pitch + f.pitch / 2, off = odd ? f.offOdd : f.offEven;
        for (let m = Math.floor((-f.r - off) / f.pitch); m <= Math.ceil((vh + f.r - off) / f.pitch); m++) {
          const a = clamp((f.dissolve - rand(c, m) * 0.55) / 0.45);
          if (a >= 1) continue;
          const y = m * f.pitch + off, r = f.r * (1 - 0.3 * a);
          ctx.save();
          ctx.globalAlpha = 1 - a;
          ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.clip();
          [COLORS.red, COLORS.black, COLORS.green].forEach((col, i) => {
            ctx.fillStyle = rgb(col);
            ctx.fillRect(x - f.r, y - f.r + i * h - (i === 0 ? 1 : 0), 2 * f.r, h + 1);
          });
          ctx.restore();
        }
      }
    }
  };
}

/* ===== 捲動 → 進度 ===== */
let draw;
try { draw = createGL(); } catch (e) { console.warn('WebGL 背景改用平面版：', e); draw = null; }
if (!draw) draw = create2D();

let current = window.scrollY;
let running = false;

function progress(scroll) {
  // .intro 的高度扣掉一個畫面 = 動畫用掉的捲動距離
  const dist = intro ? intro.offsetHeight - vh : vh * 3;
  const top = intro ? intro.offsetTop : 0;
  return clamp((scroll - top) / Math.max(1, dist));
}

let lastP = -1;
function render() {
  const p = progress(current);
  if (p === lastP) return;
  lastP = p;
  const f = computeFrame(p);
  draw(f);
  if (reduceMotion) canvas.style.opacity = 1 - f.fade;   // 減少動態效果：不滑、不溶解，只淡出

  // 後面的畫：溶解開始後淡入（球之間的縫隙先露出一點），同時從 1.15 倍慢慢縮回、往下滑一點
  if (introArt) {
    const a = reduceMotion ? f.fade : smooth(PHASE.dissolveFrom - 0.05, PHASE.dissolveFrom + 0.3, p);
    introArt.style.opacity = a;
    introArtImg.style.transform = reduceMotion ? '' : `translateY(${(p - 1) * 4}%) scale(${1.15 - 0.15 * p})`;
  }

  // 動畫播完後，頂部加深色漸層，見 style.css 的 .past-intro
  document.body.classList.toggle('past-intro', p > 0.95);

  // ③ about 標題：球溶解完後從下方淡入
  if (aboutHead) {
    const a = smooth(PHASE.aboutFrom, PHASE.aboutTo, p);
    aboutHead.style.opacity = a;
    aboutHead.style.transform = `translateY(${(1 - a) * 40}px)`;
    aboutHead.style.visibility = a > 0 ? 'visible' : 'hidden';
  }
}

function tick() {
  const target = window.scrollY;
  current = reduceMotion ? target : current + (target - current) * BALL.ease;
  if (Math.abs(target - current) < 0.5) {
    current = target;
    render();
    running = false;   // 停下來後不再空跑，省電
    return;
  }
  render();
  requestAnimationFrame(tick);
}

function start() {
  if (!running) { running = true; requestAnimationFrame(tick); }
}

function resize() {
  vw = window.innerWidth; vh = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(BALL.maxPixels / (vw * vh)));
  canvas.width = Math.round(vw * dpr);
  canvas.height = Math.round(vh * dpr);
  lastP = -1;
  render();
  if (typeof scrollAway === 'function') scrollAway();
}

// 開場播完後，畫跟著 about 標題一起往上捲走（直接用捲動位置，和標題同步，不加慣性）
function scrollAway() {
  if (!introArt || !intro) return;
  const end = intro.offsetTop + intro.offsetHeight - vh;
  const over = Math.max(0, window.scrollY - end);
  introArt.style.transform = over ? `translate3d(0, ${-over}px, 0)` : '';
  introArt.style.visibility = over > vh ? 'hidden' : '';
}

window.addEventListener('scroll', () => { start(); scrollAway(); }, { passive: true });
let resizeTimer;
window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(resize, 100); });
canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
canvas.addEventListener('webglcontextrestored', () => { draw = createGL() || create2D(); lastP = -1; render(); });
resize();
