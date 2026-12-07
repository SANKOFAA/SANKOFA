/*
 * 剪紙字體（暫用）
 * 用法：<span data-cut-font="white">menu</span>
 *   data-cut-font 的值是顏色：white / red / dark（對應 images/font/ 下的資料夾）
 *   字的大小跟著 CSS 的 font-size 走（1em = 一個字母的高度）
 * 目前只有小寫 a–z；大寫會自動轉成小寫，其他字元用一般字體顯示。
 * 之後做出正式的字體檔（.woff2）就可以換掉這個檔案。
 */

// 每個字母的 [寬, 高, 底線偏移]，單位：字高 = 100
const CUT_FONT = {"a":[88.1,95.91,-1.12],"b":[86.62,100.37,0.0],"c":[84.39,98.51,0.0],"d":[88.85,102.97,0.37],"e":[89.22,92.57,0.37],"f":[81.41,102.6,0.74],"g":[86.14,100.37,-1.87],"h":[80.15,101.12,-2.25],"i":[36.7,100.75,0.0],"j":[56.55,100.37,0.37],"k":[80.52,94.01,4.49],"l":[55.06,95.88,2.62],"m":[108.66,102.36,-1.97],"n":[107.48,94.88,0.0],"o":[94.49,94.09,1.57],"p":[92.91,107.09,0.39],"q":[94.49,100.39,-7.87],"r":[95.53,96.34,0.0],"s":[89.02,111.79,0.0],"t":[88.62,113.01,0.81],"u":[101.63,97.56,-0.81],"v":[103.66,100.41,0.81],"w":[110.55,100.39,0.0],"x":[111.72,101.17,-0.78],"y":[87.11,99.61,0.39],"z":[93.75,98.05,1.17]};

const CUT_FONT_GAP = 0.07;   // 字母間距（em）
const CUT_FONT_SPACE = 0.4;  // 空白寬度（em）

function renderCutFont(root = document) {
  root.querySelectorAll('[data-cut-font]').forEach((el) => {
    if (el.dataset.cutFontDone) return;
    const text = el.textContent.trim();
    const color = el.dataset.cutFont || 'dark';
    el.textContent = '';
    el.classList.add('cut-word');

    // 給螢幕閱讀器的文字
    const label = document.createElement('span');
    label.className = 'sr-only';
    label.textContent = text;
    el.appendChild(label);

    const glyphs = document.createElement('span');
    glyphs.className = 'cut-glyphs';
    glyphs.setAttribute('aria-hidden', 'true');

    [...text].forEach((raw, i) => {
      const ch = raw.toLowerCase();
      const m = CUT_FONT[ch];
      let node;
      if (m) {
        node = document.createElement('img');
        node.src = `images/font/${color}/${ch}.png`;
        node.alt = '';
        node.style.width = m[0] / 100 + 'em';
        node.style.height = m[1] / 100 + 'em';
        node.style.marginBottom = m[2] / 100 + 'em';
      } else if (raw === ' ') {
        node = document.createElement('span');
        node.style.width = CUT_FONT_SPACE + 'em';
      } else {
        node = document.createElement('span');
        node.className = 'cut-fallback';
        node.textContent = raw;
      }
      if (i) node.style.marginLeft = CUT_FONT_GAP + 'em';
      glyphs.appendChild(node);
    });

    el.appendChild(glyphs);
    el.dataset.cutFontDone = '1';
  });
}

renderCutFont();
