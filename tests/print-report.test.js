#!/usr/bin/env node
/* 세금셈 0007 1장 보고서(인쇄·PDF)·보고용 텍스트 테스트 (외부 패키지·외부 통신 없음)
 *
 * 계산기 페이지 8개의 실제 HTML 을 아주 작은 DOM 으로 읽어 assets/report/print-report.js 의 collect·toText·renderSheet 를 돌린다.
 *   - 페이지마다 보고서 칸·CSS·스크립트(page-*.js 다음, related-tools.js 앞) 연결, 가이드·안내 페이지에는 없음
 *   - 입력값: label[for] 이름 + 값 + 단위(원·건), 숨긴 칸(hidden)·버튼·예시 버튼은 빼고 결과 칸(#result·#compare)만 결과로
 *   - 텍스트: 제목·작성일·참고 문구, 출처 주소는 http(s) 일 때 쿼리·해시 없이
 * 실제 브라우저 확인(미리보기 글·PDF 1장)은 저장소 밖 scripts\track2-print-e2e.ps1(헤드리스 Edge).
 * 실행: node tests/print-report.test.js   (python3 tests/run_tests.py 가 함께 실행)
 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const PR = require('../assets/report/print-report.js');
const results = [];
function check(name, ok, detail) { results.push([name, !!ok, detail || '']); }
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');

// ---- 아주 작은 HTML → DOM 트리(테스트 전용, 외부 패키지 없음). print-report.js 가 쓰는 속성·메서드만 흉내 낸다.
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const RAW = new Set(['script', 'style', 'template', 'textarea', 'title']);
const AUTO_CLOSE = { p: new Set(['p', 'div', 'ul', 'ol', 'table', 'section', 'form', 'h1', 'h2', 'h3', 'h4', 'fieldset', 'details']), li: new Set(['li']), option: new Set(['option']), tr: new Set(['tr']), td: new Set(['td', 'th', 'tr']), th: new Set(['td', 'th', 'tr']) };
function decodeEnt(s) { return s.replace(/&nbsp;/g, '\u00a0').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'); }
function parseAttrs(s) {
  const a = {}; const re = /([^\s=/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g; let m;
  while ((m = re.exec(s))) a[m[1].toLowerCase()] = decodeEnt(m[2] !== undefined ? m[2] : m[3] !== undefined ? m[3] : m[4] !== undefined ? m[4] : '');
  return a;
}
class Text { constructor(t) { this.nodeType = 3; this.data = t; this.parentNode = null; } get textContent() { return this.data; } }
class El {
  constructor(tag, attrs, doc) {
    this.nodeType = 1; this.tagName = tag.toUpperCase(); this.attrs = attrs || {}; this.childNodes = []; this.parentNode = null; this.ownerDocument = doc;
    this._value = this.attrs.value !== undefined ? this.attrs.value : null; this._checked = 'checked' in this.attrs; this.style = {};
  }
  get children() { return this.childNodes.filter(n => n.nodeType === 1); }
  get firstChild() { return this.childNodes[0] || null; }
  get nextElementSibling() { const p = this.parentNode; if (!p) return null; const k = p.children; return k[k.indexOf(this) + 1] || null; }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  hasAttribute(k) { return k in this.attrs; }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  removeAttribute(k) { delete this.attrs[k]; }
  get id() { return this.attrs.id || ''; } set id(v) { this.attrs.id = v; }
  get className() { return this.attrs.class || ''; } set className(v) { this.attrs.class = v; }
  get hidden() { return 'hidden' in this.attrs; } set hidden(v) { if (v) this.attrs.hidden = ''; else delete this.attrs.hidden; }
  get disabled() { return 'disabled' in this.attrs; }
  get type() { return (this.attrs.type || (this.tagName === 'SELECT' ? 'select-one' : this.tagName === 'INPUT' ? 'text' : '')).toLowerCase(); }
  get checked() { return this._checked; } set checked(v) { this._checked = !!v; }
  get options() { return this.tagName === 'SELECT' ? all(this).filter(e => e.tagName === 'OPTION') : undefined; }
  get selectedIndex() { const o = this.options || []; const i = o.findIndex(x => 'selected' in x.attrs); return o.length ? (i >= 0 ? i : 0) : -1; }
  get value() {
    if (this.tagName === 'SELECT') { const o = this.options[this.selectedIndex]; return o ? (o.attrs.value !== undefined ? o.attrs.value : o.textContent) : ''; }
    if (this.tagName === 'TEXTAREA') return this._value !== null ? this._value : this.textContent;
    return this._value !== null ? this._value : '';
  }
  set value(v) {
    if (this.tagName === 'SELECT') { (this.options || []).forEach(o => { if ((o.attrs.value !== undefined ? o.attrs.value : o.textContent) === String(v)) o.attrs.selected = ''; else delete o.attrs.selected; }); return; }
    this._value = String(v);
  }
  get textContent() { return this.childNodes.map(n => n.textContent).join(''); }
  set textContent(t) { this.childNodes = []; if (t !== '' && t != null) this.appendChild(new Text(String(t))); }
  appendChild(c) { if (c.parentNode) c.parentNode.removeChild(c); this.childNodes.push(c); c.parentNode = this; return c; }
  removeChild(c) { const i = this.childNodes.indexOf(c); if (i >= 0) this.childNodes.splice(i, 1); c.parentNode = null; return c; }
  get classList() { const el = this; return { add(c) { if (!el.hasCls(c)) el.className = (el.className + ' ' + c).trim(); }, remove(c) { el.className = el.className.split(/\s+/).filter(x => x && x !== c).join(' '); }, contains: c => el.hasCls(c) }; }
  hasCls(c) { return (' ' + this.className + ' ').indexOf(' ' + c + ' ') >= 0; }
}
function all(root) { const out = []; (function w(n) { n.children.forEach(k => { out.push(k); w(k); }); })(root); return out; }
function parse(html) {
  const doc = { nodeType: 9, title: '' };
  const rootEl = new El('#root', {}, doc);
  const stack = [rootEl];
  const re = /<!--[\s\S]*?-->|<!doctype[^>]*>|<\/([a-zA-Z][\w-]*)\s*>|<([a-zA-Z][\w-]*)((?:\s+[^\s=>/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*\/?>|([^<]+|<)/gi;
  let m;
  while ((m = re.exec(html))) {
    const top = stack[stack.length - 1];
    if (m[4] !== undefined) { top.appendChild(new Text(decodeEnt(m[4]))); continue; }
    if (m[1]) { const t = m[1].toLowerCase(); for (let i = stack.length - 1; i > 0; i--) if (stack[i].tagName.toLowerCase() === t) { stack.length = i; break; } continue; }
    if (!m[2]) continue;
    const tag = m[2].toLowerCase();
    const ac = AUTO_CLOSE[top.tagName.toLowerCase()];
    if (ac && ac.has(tag)) stack.pop();
    const el = new El(tag, parseAttrs(m[3] || ''), doc);
    stack[stack.length - 1].appendChild(el);
    if (RAW.has(tag)) {
      const close = html.toLowerCase().indexOf('</' + tag, re.lastIndex);
      const raw = html.slice(re.lastIndex, close < 0 ? html.length : close);
      if (tag === 'textarea' || tag === 'title') el.appendChild(new Text(decodeEnt(raw)));
      if (tag === 'template') el.raw = raw;
      re.lastIndex = close < 0 ? html.length : html.indexOf('>', close) + 1;
      continue;
    }
    if (!VOID.has(tag)) stack.push(el);
  }
  const htmlEl = rootEl.children.find(e => e.tagName === 'HTML') || rootEl;
  doc.documentElement = htmlEl;
  doc.body = all(rootEl).find(e => e.tagName === 'BODY') || htmlEl;
  doc.getElementById = id => all(rootEl).find(e => e.attrs.id === id) || null;
  doc.createElement = tag => new El(tag, {}, doc);
  doc.all = () => all(rootEl);
  const t = all(rootEl).find(e => e.tagName === 'TITLE'); doc.title = t ? t.textContent : '';
  Object.defineProperty(htmlEl, 'lang', { get() { return this.attrs.lang || ''; }, set(v) { this.attrs.lang = v; } });
  return doc;
}
// 조각 HTML 을 요소 안에 넣는다(테스트에서 화면이 그린 결과를 흉내)
function fill(el, html) { const d = parse('<div id="__frag">' + html + '</div>'); const f = d.getElementById('__frag'); f.childNodes.slice().forEach(n => { n.ownerDocument = el.ownerDocument; el.appendChild(n); }); (function own(n) { (n.childNodes || []).forEach(k => { k.ownerDocument = el.ownerDocument; own(k); }); })(el); return el; }
function byText(doc, tag, text) { return doc.all().filter(e => e.tagName === tag.toUpperCase() && e.textContent.indexOf(text) >= 0); }

const CALC = ['freelance/3-3/index.html', 'income-tax/estimate/index.html', 'income-tax/expense-rate/index.html', 'tax-saving/checklist/index.html',
  'tax-saving/index.html', 'vat/compare/index.html', 'vat/general/index.html', 'vat/simplified/index.html'];
const OPTS = { scope: '#calc-form', results: '#result,#compare', date: '2026-12-19 10:00' };

// 1) 연결
(function () {
  const bad = [];
  for (const rel of CALC) {
    const h = read(rel);
    const pre = (h.match(/<link rel="stylesheet" href="([^"]*)assets\/related\/related-tools\.css">/) || [])[1];
    const srcs = [...h.matchAll(/<script src="([^"]+)"/g)].map(m => m[1]);
    const iPage = srcs.findIndex(s => /assets\/js\/page-[\w-]+\.js$/.test(s));
    const iRep = srcs.indexOf(pre + 'assets/report/print-report.js');
    const iRel = srcs.indexOf(pre + 'assets/related/related-tools.js');
    const ok = pre !== undefined && h.includes('<link rel="stylesheet" href="' + pre + 'assets/report/print-report.css">') &&
      (h.match(/data-print-report/g) || []).length === 1 && /<div class="report-bar" id="report-bar" data-print-report data-scope="#calc-form" data-results="#result,#compare"><\/div>/.test(h) &&
      iPage >= 0 && iRep === iPage + 1 && iRel === iRep + 1 && h.indexOf('id="report-bar"') > h.indexOf('</form>');
    if (!ok) bad.push(rel);
  }
  check('계산기 8쪽: 보고서 칸(폼 바로 뒤)·print-report.css·print-report.js(page-*.js 다음, related-tools.js 앞)', bad.length === 0, bad.join(', '));
  const others = fs.readdirSync(path.join(ROOT, 'guides')).filter(f => f.endsWith('.html')).map(f => 'guides/' + f).concat(['index.html', 'about.html', 'privacy.html', 'terms.html', 'sources.html']);
  const leak = others.filter(rel => /print-report|data-print-report/.test(read(rel)));
  check('가이드·안내 페이지에는 보고서 칸·스크립트 없음(계산 결과가 없는 페이지)', leak.length === 0, leak.join(', '));
})();

// 2) 모듈·CSS 정적 검사
(function () {
  const js = read('assets/report/print-report.js');
  const css = read('assets/report/print-report.css');
  const pats = [/\bfetch\s*\(/, /XMLHttpRequest/, /sendBeacon/, /WebSocket/, /localStorage/, /sessionStorage/, /document\.cookie/, /\beval\s*\(/, /new Function/, /innerHTML/, /insertAdjacentHTML/, /history\.(push|replace)State/, /location\.(href|hash|search)\s*=/];
  const hit = pats.filter(p => p.test(js)).map(String);
  check('print-report.js: 외부 요청·저장·eval·HTML 문자열 대입 없음, VERSION 0008(0008 CSV 추가), window.print 사용', hit.length === 0 && PR.VERSION === '0008' && /win\.print\(\)/.test(js), hit.join(' '));
  check('print-report.css: @media print·A4 1장(@page)·스크립트 있을 때만 시트만 인쇄·외부 리소스 없음',
    css.includes('@page { size: A4 portrait; margin: 12mm; }') && css.includes('html.pr-ready body > *:not(.pr-sheet) { display: none !important; }') && !/@import|url\(/.test(css));
  check('ko/en 문구 키 동일', JSON.stringify(Object.keys(PR.TXT.ko).sort()) === JSON.stringify(Object.keys(PR.TXT.en).sort()));
  let fake = true;
  try { PR.autoStart({ document: {} }); PR.autoStart(undefined); } catch (e) { fake = false; }
  check('자동 시작: 브라우저가 아니면(print 없음) 아무 일도 하지 않음(pages.test.js 가짜 DOM 과 공존)', fake);
})();

// 3) 페이지마다 입력값 읽기 + 결과 칸
const expectInputs = {
  'vat/simplified/index.html': { '연 공급대가 (부가세 포함)': '60,000,000 원', '전자세금계산서 발급 건수': '0 건', '공급 연도': '2026년 (1.3% · 1,000만원)' },
  'income-tax/estimate/index.html': { '연 수입금액': null },
  'tax-saving/index.html': { '종합소득금액 (사업소득금액)': null }
};
for (const rel of CALC) {
  const d = parse(read(rel));
  const m = PR.collect(d, OPTS);
  const s = m.sections[0];
  const h1 = (read(rel).match(/<h1>([^<]+)<\/h1>/) || [])[1];
  const kv = s ? Object.fromEntries(s.inputs.filter(i => i.type === 'kv').map(i => [i.name, i.value])) : {};
  const want = expectInputs[rel] || {};
  const miss = Object.entries(want).filter(([k, v]) => !(k in kv) || (v !== null && kv[k] !== v)).map(([k]) => k + '=' + kv[k]);
  check(`${rel}: 제목(h1)·입력값(라벨·값·단위) 읽기`, m.title === h1 && m.sections.length === 1 && s.inputs.length >= 2 && miss.length === 0 && !Object.keys(kv).some(k => /예시|복사/.test(k)),
    `title=${m.title} inputs=${s && s.inputs.length} miss=${miss.join(',')}`);
  // 화면이 그리는 결과 모양(ui.rows: r-label/r-value) + 숨긴 copy-src 는 빼기
  fill(d.getElementById('result'), '<div class="result"><p class="r-label">납부세액</p><p class="r-value">1,234,000<small>원</small></p></div><div class="rows"><div class="row"><span>공제</span><b>10,000원</b></div></div>');
  const cs = d.getElementById('copy-src'); if (cs) fill(cs, '<p>숨김 복사용</p>');
  const t = PR.toText(PR.collect(d, Object.assign({}, OPTS, { location: { protocol: 'https:', origin: 'https://segeumsem.example.test', pathname: '/' + rel.replace('index.html', ''), search: '?supply=1' } })));
  const L = t.split('\n');
  check(`${rel}: 텍스트 리포트(제목·작성일·결과 짝·참고 문구·쿼리 없는 출처)`,
    L[0] === '■ ' + h1 + ' — 계산 결과 보고' && L[1] === '작성: 2026-12-19 10:00' && L.includes('- 납부세액: 1,234,000원') && L.includes('- 공제: 10,000원') &&
    !t.includes('숨김 복사용') && t.includes('※ 참고용 계산 결과입니다.') && t.endsWith('출처: https://segeumsem.example.test/' + rel.replace('index.html', '')) && !t.includes('?supply'), t.slice(0, 300));
}

// 4) 인쇄 전용 시트
(function () {
  const d = parse(read('vat/simplified/index.html'));
  fill(d.getElementById('result'), '<div class="result"><p class="r-label">납부세액</p><p class="r-value">0원</p></div>');
  const m = PR.collect(d, OPTS);
  const sheet = d.createElement('section');
  PR.renderSheet(d, sheet, m);
  PR.renderSheet(d, sheet, m);
  const txt = sheet.textContent;
  check('인쇄 전용 시트: 제목·작성일·입력값(dt/dd)·결과·참고 문구, 다시 그려도 한 벌', txt.startsWith('간이과세 부가세 계산기계산 결과 보고 · 작성 2026-12-19 10:00') &&
    txt.includes('연 공급대가 (부가세 포함)60,000,000 원') && txt.includes('납부세액: 0원') && txt.includes('※ 참고용 계산 결과입니다.') &&
    sheet.children.filter(e => e.className === 'pr-head').length === 1, txt.slice(0, 200));
  const mk = h => { const cls = new Set(); return { style: {}, setAttribute() {}, classList: { add: c => cls.add(c), remove: c => cls.delete(c) }, get offsetHeight() { return cls.has('pr-measure') ? h : 0; } }; };
  check('1장 맞춤: A4 한 장(1000px) 넘으면 비율대로 축소(최소 0.5)', PR.fitOnePage(mk(900)) === 1 && PR.fitOnePage(mk(1250)) === 0.8 && PR.fitOnePage(mk(9999)) === 0.5);
})();

// ------------------------------------------------------------ 결과
let failed = 0;
for (const [name, ok, detail] of results) {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail && !ok ? ' — ' + detail : ''));
  if (!ok) failed++;
}
console.log('결과: 통과 ' + (results.length - failed) + ' / 실패 ' + failed);
process.exit(failed ? 1 : 0);
