#!/usr/bin/env node
/* 세금셈 0008 계산 결과 CSV(엑셀 호환) 내려받기 테스트 (외부 패키지·외부 통신 없음)
 *
 * 계산기 페이지 8개의 실제 HTML 을 아주 작은 DOM 으로 읽어 assets/report/print-report.js 의 toCsv·csvFilename·downloadCsv·start(CSV 버튼)를 돌린다.
 *   - UTF-8 BOM·CRLF·모든 칸 큰따옴표(엑셀에서 한글·쉼표가 깨지지 않게), 머리글 5칸(구역·구분·항목·값·숫자)
 *   - 1장 보고서(0007)와 같은 모델: 입력값 이름·값, 결과 줄이 그대로
 *   - =,+,-,@ 로 시작하는 칸은 ' 를 붙여 글자로(수식 주입 방지), 숫자 칸은 단위·쉼표를 뺀 값
 *   - 내려받기는 브라우저 안 Blob → a[download] 만(서버 전송·저장 없음)
 * 실행: node tests/csv-export.test.js   (python3 tests/run_tests.py 가 함께 실행)
 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const PR = require('../assets/report/print-report.js');
const results = [];
function check(name, ok, detail) { results.push([name, !!ok, detail || '']); }
function tryCheck(name, fn) { try { const r = fn(); check(name, r === undefined ? true : r); } catch (e) { check(name, false, e && e.message); } }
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

// ---- 0008 CSV 테스트 공용 부분(생성기가 각 테스트 파일에 그대로 넣는다. 저장소 밖 원본)
// CSV 한 글 → 칸 배열. 모든 칸이 큰따옴표라 따옴표 밖에는 , 와 CRLF 만 있어야 한다.
function parseCsv(s) {
  if (s.charCodeAt(0) !== 0xFEFF) throw new Error('UTF-8 BOM(\\uFEFF) 으로 시작하지 않음');
  s = s.slice(1);
  const rows = []; let row = [], cell = '', q = false, opened = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (q) {
      if (ch === '"') { if (s[i + 1] === '"') { cell += '"'; i++; } else q = false; }
      else cell += ch;
    } else if (ch === '"') { if (opened) throw new Error('칸 하나에 따옴표 묶음이 둘 @' + i); q = true; opened = true; }
    else if (ch === ',') { if (!opened) throw new Error('따옴표 없는 칸 @' + i); row.push(cell); cell = ''; opened = false; }
    else if (ch === '\r' && s[i + 1] === '\n') { if (!opened) throw new Error('따옴표 없는 칸 @' + i); row.push(cell); rows.push(row); row = []; cell = ''; opened = false; i++; }
    else throw new Error('따옴표 밖 글자 ' + JSON.stringify(ch) + ' @' + i);
  }
  if (q || opened || row.length) throw new Error('마지막 줄이 CRLF 로 끝나지 않음');
  return rows;
}
// 엑셀이 수식으로 읽을 수 있는 칸(순수 숫자 -123 만 예외)
const FORMULA_RISK = s => /^[=+\-@\t\r\uFF1D\uFF0B\uFF0D\uFF20]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s);
// 화면의 글자 입력칸(text·number·빈 type·textarea)에 같은 값을 넣는다
function fillAllInputs(d, v) {
  let n = 0;
  d.all().forEach(e => {
    if ((e.tagName === 'INPUT' && /^(text|number|search|tel|)$/.test(String(e.attrs.type || '').toLowerCase())) || e.tagName === 'TEXTAREA') { e.value = v; n++; }
  });
  return n;
}
// 브라우저 대신 쓰는 가짜 window: Blob·URL.createObjectURL·a[download] 클릭을 기록만 한다(파일·네트워크 없음)
function fakeWin(d, opts) {
  opts = opts || {};
  const log = { blobs: [], urls: [], revoked: [], clicks: [] };
  class FakeBlob { constructor(parts, o) { this.parts = parts; this.type = o && o.type; log.blobs.push(this); } }
  const win = {
    document: d, location: { protocol: 'file:', pathname: '/index.html' }, navigator: {},
    addEventListener() {}, print() { log.printed = true; },
    URL: opts.noURL ? undefined : { createObjectURL: b => { const u = 'blob:fake/' + log.urls.length; log.urls.push([u, b]); return u; }, revokeObjectURL: u => log.revoked.push(u) }
  };
  if (!opts.noBlob) win.Blob = FakeBlob;
  return { win, log };
}
// minidom 에 start() 가 쓰는 브라우저 메서드만 더한다(a 클릭은 log 에 기록)
function browserize(d, log) {
  const proto = Object.getPrototypeOf(d.body);
  const td = Object.getOwnPropertyDescriptor(proto, 'type');
  if (td && !td.set) Object.defineProperty(proto, 'type', { get: td.get, set(v) { this.attrs.type = String(v); }, configurable: true });
  proto.addEventListener = function (t, f) { ((this._l = this._l || {})[t] = this._l[t] || []).push(f); };
  proto.click = function () {
    if (this.tagName === 'A') log.clicks.push({ href: this.getAttribute('href'), download: this.getAttribute('download'), inBody: !!this.parentNode, hidden: this.style.display === 'none' });
    ((this._l && this._l.click) || []).forEach(f => f({ target: this }));
  };
  d.querySelector = sel => { if (sel !== '[data-print-report]') throw new Error('테스트 DOM 은 [data-print-report] 만'); return d.all().find(e => e.hasAttribute('data-print-report')) || null; };
  d.addEventListener = () => {};
  return d;
}

const CALC = ['freelance/3-3/index.html', 'income-tax/estimate/index.html', 'income-tax/expense-rate/index.html', 'tax-saving/checklist/index.html',
  'tax-saving/index.html', 'vat/compare/index.html', 'vat/general/index.html', 'vat/simplified/index.html'];
const DATE = '2026-12-19 10:00';
const bar = d => d.all().find(e => e.hasAttribute('data-print-report'));
const optsOf = b => ({ scope: b.getAttribute('data-scope') || '.panel', results: b.getAttribute('data-results') || '.result', date: DATE });
const modelOf = d => PR.collect(d, optsOf(bar(d)));
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// 1) 모듈 정적 검사
(function () {
  const js = read('assets/report/print-report.js');
  const pats = [/\bfetch\s*\(/, /XMLHttpRequest/, /sendBeacon/, /WebSocket/, /localStorage/, /sessionStorage/, /indexedDB/, /document\.cookie/, /\beval\s*\(/, /new Function/, /innerHTML/, /insertAdjacentHTML/, /https?:\/\//, /window\.open\s*\(/];
  const hit = pats.filter(p => p.test(js)).map(String);
  check('print-report.js 0008: CSV 함수 공개, 외부 요청·저장·HTML 문자열 없음(Blob·임시 주소만)', PR.VERSION === '0008' && hit.length === 0 &&
    ['toCsv', 'toCsvRows', 'csvCell', 'csvSafe', 'numberOf', 'csvFilename', 'downloadCsv'].every(k => typeof PR[k] === 'function') &&
    /new win\.Blob\(\[text\], \{ type: 'text\/csv;charset=utf-8' \}\)/.test(js) && /U\.revokeObjectURL\(url\)/.test(js), hit.join(' '));
  check('ko/en 문구 키가 같다(CSV 문구 포함)', eq(Object.keys(PR.TXT.en).sort(), Object.keys(PR.TXT.ko).sort()) && PR.TXT.ko.csv === 'CSV(엑셀) 내려받기');
})();

// 2) 계산기 8쪽 실제 화면
for (const rel of CALC) {
  const html = read(rel);
  tryCheck(rel + ': CSV BOM·CRLF·큰따옴표, 머리글·제목·작성일, 입력값이 보고서 모델과 같음', () => {
    const m = modelOf(parse(html));
    const csv = PR.toCsv(m);
    const rows = parseCsv(csv);
    if (!csv.endsWith('\r\n') || /[^\r]\n/.test(csv)) throw new Error('CRLF 아님');
    if (!eq(rows[0], ['구역', '구분', '항목', '값', '숫자(단위·쉼표 뺌)'])) throw new Error('머리글 ' + rows[0]);
    if (!eq(rows[1], ['', '보고서', '계산 결과 보고', m.title, '']) || !m.title) throw new Error('제목 줄 ' + rows[1]);
    if (!eq(rows[2], ['', '보고서', '작성', DATE, ''])) throw new Error('작성 줄');
    let kv = 0, res = 0;
    m.sections.forEach(s => {
      s.inputs.forEach(it => { if (it.type === 'kv') { kv++; if (!rows.some(r => r[1] === '입력값' && r[2] === it.name && r[3] === it.value)) throw new Error('입력값 빠짐: ' + it.name); } });
      res += s.results.length;
    });
    if (!kv) throw new Error('입력값 0개');
    if (rows.filter(r => r[1] === '계산 결과').length !== (res || 1)) throw new Error('결과 줄 수 다름');
  });
  tryCheck(rel + ': 수식 주입 방지(=·+·@·- 로 시작하는 입력도 \' 를 붙여 글자로)', () => {
    for (const evil of ['=1+2', '+SUM(1,2)', '@SUM(1)', '-2+3']) {
      const d = parse(html);
      if (!fillAllInputs(d, evil)) throw new Error('글자 입력칸 없음');
      const cells = [].concat(...parseCsv(PR.toCsv(modelOf(d))));
      const bad = cells.filter(FORMULA_RISK);
      if (bad.length) throw new Error(evil + ' → 수식 칸 ' + bad.slice(0, 3).join(' / '));
      if (!cells.some(c => c.startsWith("'" + evil))) throw new Error(evil + ' 가 \' 없이 들어감');
    }
  });
  tryCheck(rel + ': start() → 복사 다음 CSV 버튼, 누르면 지금 화면 CSV 를 a[download] 로', () => {
    const d = parse(html);
    const { win, log } = fakeWin(d);
    browserize(d, log);
    const inst = PR.start(win, d);
    const b = bar(d);
    const inBar = e => { for (let n = e; n; n = n.parentNode) if (n === b) return true; return false; };
    const names = d.all().filter(e => e.tagName === 'BUTTON' && inBar(e)).map(e => e.className.split(' ').find(c => /^pr-/.test(c)));
    if (!eq(names.slice(-2), ['pr-copy', 'pr-csv'])) throw new Error('버튼 순서 ' + names);
    const xb = d.all().find(e => e.hasCls('pr-csv'));
    if (xb.textContent !== 'CSV(엑셀) 내려받기' || xb.type !== 'button') throw new Error('버튼 글자/type');
    xb.click();
    if (log.blobs.length !== 1 || log.blobs[0].type !== 'text/csv;charset=utf-8') throw new Error('Blob');
    const csv = log.blobs[0].parts[0];
    if (parseCsv(csv)[1][3] !== modelOf(d).title || inst.csv() !== csv) throw new Error('CSV 내용');
    if (log.clicks.length !== 1 || !/_계산결과_\d{8}-\d{4}\.csv$/.test(log.clicks[0].download) || !log.clicks[0].hidden) throw new Error('a[download] ' + JSON.stringify(log.clicks));
    if (d.all().find(e => e.hasCls('pr-status')).textContent !== PR.TXT.ko.csvDone) throw new Error('안내 문구');
    if (log.printed) throw new Error('인쇄 창이 열림');
  });
}

// 3) 순수 함수
tryCheck('숫자 칸: 단위·쉼표·통화 기호를 뺀 값, 문장·날짜·범위는 빈칸', () => {
  const cases = { '25,000원': '25000', '-1,250 원': '-1250', '12.5%': '12.5', '₩3,000': '3000', '1,234,567': '1234567', '\u22125,000원': '-5000', '0원': '0', '3건': '3',
    '2026-12-19': '', '10~20개': '', '예': '', '': '', '약 3,000원 내외입니다': '' };
  const bad = Object.entries(cases).filter(([v, w]) => PR.numberOf(v) !== w).map(([v, w]) => v + '→' + PR.numberOf(v) + '(기대 ' + w + ')');
  if (bad.length) throw new Error(bad.join(', '));
});
check('csvCell: 큰따옴표 두 번·줄바꿈 공백·수식 시작만 \' (순수 숫자 음수 그대로)',
  PR.csvCell('오이 "절임", 3kg') === '"오이 ""절임"", 3kg"' && PR.csvCell('a\r\nb\nc') === '"a b c"' && PR.csvCell('=HYPERLINK("x")') === '"\'=HYPERLINK(""x"")"' &&
  PR.csvCell('-1,234원') === '"\'-1,234원"' && PR.csvCell('-1234') === '"-1234"' && PR.csvCell('\uFF1D1') === '"\'\uFF1D1"' && PR.csvCell(null) === '""');
check('파일 이름: 제목_계산결과_YYYYMMDD-HHMM.csv, 못 쓰는 글자 제거 · 영어는 results',
  PR.csvFilename({ lang: 'ko', title: 'a/b:c*?"<>| d', date: '2026-01-02 03:04' }) === 'abc_d_계산결과_20260102-0304.csv' &&
  PR.csvFilename({ lang: 'en', title: '', date: '2026-01-02 03:04' }) === 'report_results_20260102-0304.csv');
tryCheck('표 입력·표 결과는 칸을 나눠서, 출처 주소는 http(s) 일 때만 끝 줄', () => {
  const m = { version: '0008', lang: 'ko', title: 'T', date: DATE, url: 'https://tools.example/vat/', sections: [
    { heading: 'H', inputs: [{ type: 'table', head: ['항목', '금액'], rows: [['매출', '1,000']] }], results: [{ t: '구분 | 세액', h: true }, { t: '납부세액: 100원', h: false }] }] };
  const rows = parseCsv(PR.toCsv(m));
  if (!eq(rows.slice(3, 7), [['H', '입력값', '항목', '금액'], ['H', '입력값', '매출', '1,000'], ['H', '계산 결과', '구분', '세액'], ['H', '계산 결과', '납부세액', '100원', '100']])) throw new Error(JSON.stringify(rows));
  if (!eq(rows[rows.length - 1], ['', '참고', '출처', 'https://tools.example/vat/', ''])) throw new Error('출처 줄');
});
tryCheck('downloadCsv: Blob·URL 없는 브라우저면 false(버튼은 안내 문구)', () => {
  const d = parse(read(CALC[0]));
  if (PR.downloadCsv(fakeWin(d, { noBlob: true }).win, d, 'x', 'x.csv') !== false || PR.downloadCsv(fakeWin(d, { noURL: true }).win, d, 'x', 'x.csv') !== false) throw new Error('false 아님');
  const { win, log } = fakeWin(d, { noBlob: true });
  browserize(d, log); PR.start(win, d);
  d.all().find(e => e.hasCls('pr-csv')).click();
  if (d.all().find(e => e.hasCls('pr-status')).textContent !== PR.TXT.ko.csvFail || d.all().find(e => e.hasCls('pr-details')).open !== true) throw new Error('안내/미리보기');
});

// 4) 임시 주소 해제(1.5초 뒤) 확인 후 결과
(function () {
  const d = parse(read(CALC[0]));
  const { win, log } = fakeWin(d);
  browserize(d, log);
  const before = d.body.childNodes.length;
  const ok = PR.downloadCsv(win, d, '\uFEFF"a"\r\n', 'x.csv');
  setTimeout(function () {
    check('downloadCsv: 숨긴 a[download] 클릭 → 바로 떼고 → 1.5초 뒤 임시 주소 해제', ok && log.clicks.length === 1 && log.clicks[0].download === 'x.csv' &&
      d.body.childNodes.length === before && eq(log.revoked, ['blob:fake/0']) && eq(log.blobs[0].parts, ['\uFEFF"a"\r\n']));
    let failed = 0;
    for (const [name, okk, detail] of results) {
      console.log((okk ? 'PASS ' : 'FAIL ') + name + (detail && !okk ? ' — ' + detail : ''));
      if (!okk) failed++;
    }
    console.log('결과: 통과 ' + (results.length - failed) + ' / 실패 ' + failed);
    process.exit(failed ? 1 : 0);
  }, 1700);
})();
