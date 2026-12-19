#!/usr/bin/env node
/* 세금셈 화면 배선 테스트 (외부 패키지·외부 통신 없음)
 *
 * 계산 코어가 맞아도 화면이 입력값을 빠뜨리면 틀린 답이 나옵니다(2026-12-19 검수 반려 2건).
 * 이 테스트는 실제 HTML 과 assets/js/*.js 를 아주 작은 가짜 DOM 위에서 그대로 실행해 확인합니다.
 *   1) 경비율 페이지 '국세청 계산례 4,500만원' 버튼 → 940908 적용, 소득금액 11,750,000원(이전 입력 상태와 무관)
 *   2) 절세 체크리스트 인적용역 체크 → 직전 3,000만원 프리랜서는 단순경비율 안내, 기장의무는 다군 고정
 *   3) 모든 계산기 페이지의 예시 버튼: 업종·옵션을 바꿔 둔 상태에서 눌러도 새로 연 페이지와 같은 결과
 *   4) (0003) 모바일 숫자 입력(콤마·원·만/억·전각 숫자), 결과 한 줄 복사 카드, 트랭2 관련 도구 위젯(배포 전 숨김)
 *
 * 실행: node tests/pages.test.js   (python3 tests/run_tests.py 가 함께 실행)
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const results = [];
function check(name, ok, detail) { results.push([name, !!ok, detail || '']); }

// ------------------------------------------------------------ 아주 작은 가짜 DOM
class Ev {
  constructor(type, opts) { this.type = type; this.bubbles = !!(opts && opts.bubbles); this.isTrusted = false; this.defaultPrevented = false; }
  preventDefault() { this.defaultPrevented = true; }
}

function parseAttrs(s) {
  const a = {};
  const re = /([\w:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'))?/g;
  let m;
  while ((m = re.exec(s))) a[m[1].toLowerCase()] = m[2] !== undefined ? m[2] : (m[3] !== undefined ? m[3] : '');
  return a;
}
function decode(s) { return s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'); }

function makeDocument(html) {
  const all = [];
  const byId = {};
  const docListeners = {};
  let formEl = null;
  const formStart = html.indexOf('<form');
  const formEnd = html.indexOf('</form>');

  function El(tag, attrs, pos, end) {
    this.tagName = tag.toUpperCase();
    this.attrs = attrs;
    this.pos = pos;
    this.end = end;
    this.id = attrs.id || '';
    this.name = attrs.name || '';
    this.type = tag === 'input' ? (attrs.type || 'text') : (tag === 'select' ? 'select-one' : (attrs.type || ''));
    this.disabled = 'disabled' in attrs;
    this.hidden = 'hidden' in attrs;
    this.listeners = {};
    this._value = attrs.value !== undefined ? decode(attrs.value) : '';
    this._checked = 'checked' in attrs;
    this._html = '';
    this.options = [];
    this.selectedIndex = -1;
    this.textContent = '';
    this.style = {};
  }
  El.prototype.getAttribute = function (k) { return k in this.attrs ? this.attrs[k] : null; };
  El.prototype.hasAttribute = function (k) { return k in this.attrs; };
  // 관련 도구 위젯이 만드는 노드(li·a·span)를 담기 위한 최소 트리
  El.prototype.appendChild = function (c) { (this.kids = this.kids || []).push(c); c.parentNode = this; return c; };
  El.prototype.removeChild = function (c) { const i = (this.kids || []).indexOf(c); if (i >= 0) this.kids.splice(i, 1); return c; };
  Object.defineProperty(El.prototype, 'firstChild', { get() { return (this.kids && this.kids[0]) || null; } });
  El.prototype.setAttribute = function (k, v) { this.attrs[k] = String(v); };
  El.prototype.addEventListener = function (t, fn) { (this.listeners[t] = this.listeners[t] || []).push(fn); };
  El.prototype.dispatchEvent = function (ev) {
    ev.target = ev.target || this;
    (this.listeners[ev.type] || []).slice().forEach(fn => fn.call(this, ev));
    if (ev.bubbles && this.form && this.form !== this) this.form.dispatchEvent(ev);
    else if (ev.bubbles) (docListeners[ev.type] || []).slice().forEach(fn => fn(ev));
    return !ev.defaultPrevented;
  };
  El.prototype.click = function () { this.dispatchEvent(new Ev('click', { bubbles: true })); };
  El.prototype.querySelector = function (sel) {
    const hit = query(sel, this)[0];
    if (hit) return hit;
    if (/^\w+$/.test(sel)) { // 스크립트가 만든 자식 노드에서 태그 이름으로 찾기
      const stack = (this.kids || []).slice();
      while (stack.length) { const k = stack.shift(); if (k.tagName === sel.toUpperCase()) return k; if (k.kids) stack.push(...k.kids); }
    }
    return null;
  };
  El.prototype.querySelectorAll = function (sel) { return query(sel, this); };
  Object.defineProperty(El.prototype, 'value', {
    get() {
      if (this.tagName === 'SELECT') { const o = this.options[this.selectedIndex]; return o ? o.value : ''; }
      return this._value;
    },
    set(v) {
      v = String(v);
      if (this.tagName === 'SELECT') { this.selectedIndex = this.options.findIndex(o => o.value === v); return; }
      this._value = v;
    }
  });
  Object.defineProperty(El.prototype, 'checked', {
    get() { return this._checked; },
    set(v) {
      this._checked = !!v;
      if (v && this.type === 'radio') all.forEach(e => { if (e !== this && e.type === 'radio' && e.name === this.name) e._checked = false; });
    }
  });
  Object.defineProperty(El.prototype, 'innerHTML', {
    get() { return this._html; },
    set(h) {
      this._html = String(h);
      if (this.tagName === 'SELECT') {
        this.options = [];
        let sel = -1;
        const re = /<option\b([^>]*)>([\s\S]*?)<\/option>/g;
        let m;
        while ((m = re.exec(this._html))) {
          const a = parseAttrs(m[1]);
          const opt = { value: a.value !== undefined ? decode(a.value) : decode(m[2]), text: decode(m[2]), textContent: decode(m[2]), getAttribute: k => (k in a ? a[k] : null) };
          if ('selected' in a) sel = this.options.length;
          this.options.push(opt);
        }
        this.selectedIndex = this.options.length ? (sel >= 0 ? sel : 0) : -1;
      }
    }
  });

  const tagRe = /<(input|select|button|form|div|span|textarea|table|tbody|ul|output|p|section|label)\b([^>]*)>/gi;
  let m;
  while ((m = tagRe.exec(html))) {
    const tag = m[1].toLowerCase();
    const attrs = parseAttrs(m[2]);
    if (!attrs.id && tag !== 'input' && !('data-example' in attrs) && !('data-dday' in attrs) && !('data-calc-root' in attrs) && !('data-copy' in attrs)) continue;
    let end = m.index + m[0].length;
    const el = new El(tag, attrs, m.index, end);
    if (tag === 'select') {
      const close = html.indexOf('</select>', end);
      el.innerHTML = html.slice(end, close);
    }
    if (tag === 'button') {
      const close = html.indexOf('</button>', end);
      el.textContent = decode(html.slice(end, close).replace(/<[^>]+>/g, '')).trim();
    }
    if (tag === 'form') { el.end = formEnd; formEl = el; }
    if (tag === 'section' && 'data-related-tools' in attrs) el.end = html.indexOf('</section>', end);
    all.push(el);
    if (attrs.id) byId[attrs.id] = el;
  }
  all.forEach(e => { if (formEl && e !== formEl && e.pos > formStart && e.pos < formEnd) e.form = formEl; });

  function matches(e, sel) {
    const mm = /^(\w+)?((?:\[[^\]]+\])*)(:checked)?$/.exec(sel.trim());
    if (!mm) throw new Error('지원하지 않는 선택자: ' + sel);
    if (mm[1] && e.tagName !== mm[1].toUpperCase()) return false;
    const conds = mm[2].match(/\[[^\]]+\]/g) || [];
    for (const c of conds) {
      const cm = /^\[([\w-]+)(?:="([^"]*)")?\]$/.exec(c);
      const k = cm[1];
      const cur = k === 'value' ? e.value : (k === 'name' ? e.name : e.getAttribute(k));
      if (cm[2] === undefined) { if (cur === null || cur === undefined || (k !== 'name' && !(k in e.attrs))) return false; }
      else if (String(cur) !== cm[2]) return false;
    }
    if (mm[3] && !e.checked) return false;
    return true;
  }
  function query(sel, scope) {
    return all.filter(e => (!scope || scope === doc || (e.pos > scope.pos && e.pos < (scope.end || scope.pos))) && matches(e, sel));
  }

  const doc = {
    getElementById: id => byId[id] || null,
    querySelector: sel => query(sel, null)[0] || null,
    querySelectorAll: sel => query(sel, null),
    addEventListener: (t, fn) => { (docListeners[t] = docListeners[t] || []).push(fn); },
    createElement: tag => { const e = new El(String(tag || 'div').toLowerCase(), {}, -1, -1); e.ownerDocument = doc; return e; },
    createTextNode: t => ({ nodeType: 3, textContent: String(t) }),
    body: { appendChild() {}, removeChild() {} },
    _all: all,
    _form: () => formEl
  };
  all.forEach(e => { e.ownerDocument = doc; });
  return doc;
}

// 페이지 하나를 새로 연다: HTML 의 <script src> 순서대로 실제 JS 를 실행
function openPage(rel) {
  const file = path.join(ROOT, rel);
  const html = fs.readFileSync(file, 'utf8');
  const doc = makeDocument(html);
  const ctx = { document: doc, navigator: {}, console, setTimeout: () => 0, clearTimeout: () => {}, Event: Ev };
  ctx.window = ctx;
  vm.createContext(ctx);
  const srcs = [...html.matchAll(/<script src="([^"]+)"/g)].map(x => path.resolve(path.dirname(file), x[1]));
  for (const s of srcs) vm.runInContext(fs.readFileSync(s, 'utf8'), ctx, { filename: path.relative(ROOT, s) });
  const $ = id => doc.getElementById(id);
  return {
    doc, $, ctx, html,
    render() { const f = doc._form(); f.dispatchEvent(new Ev('submit', { bubbles: false })); return ($('copy-src') && $('copy-src').textContent) || ($('result') && $('result').innerHTML) || ''; },
    // 사용자가 직접 바꾸는 것처럼: 값 설정 + input/change 이벤트
    set(id, v) {
      const el = $(id);
      if (!el) return; // 없는 입력칸(수정 전 화면 등)은 건너뜀 — 결과 검사에서 실패로 잡힘
      if (el.type === 'checkbox' || el.type === 'radio') el.checked = !!v; else el.value = v;
      const ev1 = new Ev('input', { bubbles: true }); ev1.isTrusted = true; el.dispatchEvent(ev1);
      const ev2 = new Ev('change', { bubbles: true }); ev2.isTrusted = true; el.dispatchEvent(ev2);
    },
    examples() { return doc.querySelectorAll('[data-example]'); }
  };
}

// ------------------------------------------------------------ 1) 경비율 페이지 국세청 계산례 버튼
(function () {
  const rel = 'income-tax/expense-rate/index.html';
  const btnOf = p => p.examples().find(b => b.textContent.indexOf('국세청 계산례') >= 0);
  let p = openPage(rel);
  const b = btnOf(p);
  check('경비율: 국세청 계산례 버튼 존재', !!b);
  if (b) {
    b.click();
    const out = p.render();
    check('경비율: 국세청 계산례 버튼(새 페이지) → 940908·소득금액 11,750,000원',
      p.$('preset').value === '940908' && out.indexOf('소득금액 11,750,000원') >= 0 && out.indexOf('단순경비율') >= 0,
      'preset=' + p.$('preset').value + ' / ' + out.split('\n')[1]);
    // 다른 업종(940918)·직접 입력·신규 체크 상태에서 눌러도 같은 값
    p = openPage(rel);
    p.set('preset', '940918'); p.set('simple-base', '50'); p.set('is-new', true);
    btnOf(p).click();
    const out2 = p.render();
    check('경비율: 국세청 계산례 버튼(업종·신규 바꾼 뒤) → 소득금액 11,750,000원',
      out2.indexOf('소득금액 11,750,000원') >= 0 && p.$('is-new').checked === false, out2.split('\n')[1]);
  }
  // 프리셋 선택지 값은 업종 코드
  p = openPage(rel);
  const codes = p.$('preset').options.map(o => o.value);
  check('경비율: 업종 선택지 값 = 업종 코드', codes.indexOf('940908') >= 0 && codes.indexOf('custom') >= 0, codes.join(','));
  // 인적용역 체크 시 업종 구분은 다군 고정
  p.set('preset', 'custom'); p.set('personal', false); p.set('group', 'na'); p.set('personal', true);
  check('경비율: 인적용역 체크 → 업종 구분 다군 고정(잠금)', p.$('group').value === 'da' && p.$('group').disabled === true, p.$('group').value);
})();

// ------------------------------------------------------------ 2) 절세 체크리스트 인적용역
(function () {
  const rel = 'tax-saving/checklist/index.html';
  const line = out => (out.split('\n').find(l => l.indexOf('경비율') >= 0 && l.indexOf('장부가 없으면') >= 0) || '');
  let p = openPage(rel);
  check('체크리스트: 인적용역 체크박스 존재', !!p.$('personal') && p.$('personal').type === 'checkbox');
  p.set('income', '20000000'); p.set('revenue', '35000000'); p.set('prev-revenue', '30000000'); p.set('book', 'none');
  p.set('personal', true);
  let out = p.render();
  check('체크리스트: 인적용역·직전 3,000만원 → 단순경비율 안내', line(out).indexOf('단순경비율 대상으로 보입니다') >= 0, line(out));
  p.set('personal', false);
  out = p.render();
  check('체크리스트: 인적용역 아님(다군)·직전 3,000만원 → 기준경비율 안내', line(out).indexOf('기준경비율 대상') >= 0, line(out));
  // 나군을 고른 뒤 인적용역 체크 → 다군 고정, 직전 8,000만원이면 복식부기의무자(다군 7,500만원)
  p = openPage(rel);
  p.set('group', 'na'); p.set('prev-revenue', '80000000'); p.set('revenue', '60000000'); p.set('personal', true);
  p.render();
  const res = p.$('result').innerHTML;
  check('체크리스트: 나군 선택 후 인적용역 체크 → 다군 고정·복식부기의무자 판정',
    p.$('group').value === 'da' && p.$('group').disabled === true && res.indexOf('복식부기의무자') >= 0, p.$('group').value);
})();

// ------------------------------------------------------------ 3) 예시 버튼은 이전 입력 상태와 무관해야 함
// 사용자 상황(연도·부양가족 등 버튼이 다루지 않는 값)은 그대로 두고, 업종·옵션 선택을 모두 바꿔 둔 뒤 비교
const CONTEXT_IDS = { year: 1, dependents: 1, children: 1, book: 1, rental: 1 };
const PAGES = ['freelance/3-3/index.html', 'vat/simplified/index.html', 'vat/general/index.html', 'vat/compare/index.html',
  'income-tax/estimate/index.html', 'income-tax/expense-rate/index.html', 'tax-saving/index.html', 'tax-saving/checklist/index.html'];
for (const rel of PAGES) {
  const n = openPage(rel).examples().length;
  for (let i = 0; i < n; i++) {
    const fresh = openPage(rel);
    const label = fresh.examples()[i].textContent;
    fresh.examples()[i].click();
    const want = fresh.render();
    const dirty = openPage(rel);
    const f = dirty.doc._form();
    dirty.doc._all.filter(e => e.form === f && !CONTEXT_IDS[e.id] && !e.disabled).forEach(e => {
      if (e.tagName === 'SELECT' && e.options.length > 1) dirty.set(e.id, e.options[e.options.length - 1 === e.selectedIndex ? 0 : e.options.length - 1].value);
      else if (e.type === 'checkbox') dirty.set(e.id, !e.checked);
      else if (e.type === 'radio' && !e.checked) dirty.set(e.id, true);
    });
    dirty.examples()[i].click();
    const got = dirty.render();
    check('예시 버튼 상태 무관: ' + rel + ' · ' + label, got === want && want !== '',
      got === want ? '' : '새 페이지와 결과 다름');
  }
}

// ------------------------------------------------------------ 4) (0003) 모바일 입력·한 줄 복사 카드·관련 도구 위젯
// 페이지별 주 입력칸(비우면 '입력하면 계산' 안내가 나오는 칸). 체크리스트는 항상 계산하므로 없음
const MAIN = { 'freelance/3-3/index.html': 'gross', 'vat/simplified/index.html': 'supply', 'vat/general/index.html': 'amount',
  'vat/compare/index.html': 'supply', 'income-tax/estimate/index.html': 'revenue', 'income-tax/expense-rate/index.html': 'revenue',
  'tax-saving/index.html': 'income-amount' };
for (const rel of PAGES) {
  const p = openPage(rel);
  // 숫자칸: type=text + inputmode + enterkeyhint + data-num, 마지막 칸만 done
  const nums = p.doc._all.filter(e => e.tagName === 'INPUT' && e.getAttribute('data-num') !== null);
  const badNum = nums.filter(e => e.type !== 'text' || ['numeric', 'decimal'].indexOf(e.getAttribute('inputmode')) < 0 ||
    ['next', 'done'].indexOf(e.getAttribute('enterkeyhint')) < 0 || ['won', 'dec', 'int'].indexOf(e.getAttribute('data-num')) < 0);
  const dones = nums.filter(e => e.getAttribute('enterkeyhint') === 'done');
  check('모바일 숫자칸(text·inputmode·enterkeyhint): ' + rel,
    nums.length > 0 && !badNum.length && !/type="number"/.test(p.html) && dones.length === 1 && dones[0] === nums[nums.length - 1],
    '칸 ' + nums.length + ' / 문제 ' + badNum.map(e => e.id).join(','));
  const wonBad = nums.filter(e => e.getAttribute('data-num') === 'won' && e.value !== p.ctx.UI.groupDigits(e.value));
  check('원 단위 기본값 천단위 콤마 표시: ' + rel, !wonBad.length, wonBad.map(e => e.id + '=' + e.value).join(','));
  // 한 줄 복사 카드: 처음 열자마자 기본값으로 채워지고 버튼이 켜짐
  p.render();
  const line = p.$('copy-line') ? p.$('copy-line').textContent : '';
  const btn = p.$('copy-line-btn');
  check('한 줄 복사 카드 채움(기본값): ' + rel,
    !!btn && btn.disabled === false && btn.getAttribute('data-copy') === '#copy-line' && line.indexOf('\n') < 0 && /\d[\d,]*원/.test(line) &&
    line.indexOf('세금셈') >= 0 && p.$('copy-line').getAttribute('data-empty') === '0' && line.length <= 200, line);
  // 주 입력을 비우면 카드도 비고 버튼 잠김, 다시 넣으면 같은 문장
  if (MAIN[rel]) {
    const before = p.$(MAIN[rel]).value;
    p.set(MAIN[rel], ''); p.render();
    const emptyOk = btn.disabled === true && p.$('copy-line').getAttribute('data-empty') === '1' && p.$('copy-line').textContent.indexOf('한 줄 요약') >= 0;
    p.set(MAIN[rel], before); p.render();
    check('한 줄 복사 카드 비움·복구(주 입력 지웠다 다시 넣기): ' + rel, emptyOk && p.$('copy-line').textContent === line && btn.disabled === false);
  }
  // 관련 도구 위젯: segeumsem, 배포 전 도구 숨김 → 2·3호가 모두 배포 전이라 칸 전체 숨김
  const sec = p.doc.querySelector('[data-related-tools]');
  const othersLive = p.ctx.RelatedTools ? p.ctx.RelatedTools.DATA.tools.filter(t => t.id !== 'segeumsem' && t.status === 'live').length : 0;
  if (othersLive > 0) { // 0006 launch-switch 로 2~5호를 공개한 뒤: 칸이 보이고 공개 도구 링크가 그려짐(정적 HTML 에는 링크 없음)
    check('관련 도구 위젯 부착·공개 도구 표시(일괄 공개 뒤): ' + rel,
      !!sec && sec.getAttribute('data-current') === 'segeumsem' && sec.hidden === false && +sec.getAttribute('data-related-mounted') >= othersLive &&
      !/<section[^>]*data-related-tools[\s\S]*?href=[\s\S]*?<\/section>/.test(p.html.match(/<section[^>]*data-related-tools[\s\S]*?<\/section>/)[0]),
      sec ? 'hidden=' + sec.hidden + ' mounted=' + sec.getAttribute('data-related-mounted') : '없음');
  } else
  check('관련 도구 위젯 부착·배포 전 숨김: ' + rel,
    !!sec && sec.getAttribute('data-current') === 'segeumsem' && sec.hasAttribute('data-hide-predeploy') && !!p.ctx.RelatedTools &&
    sec.hidden === true && sec.getAttribute('data-related-mounted') === '0' && !/<section[^>]*data-related-tools[\s\S]*?href=[\s\S]*?<\/section>/.test(p.html.match(/<section[^>]*data-related-tools[\s\S]*?<\/section>/)[0]),
    sec ? 'hidden=' + sec.hidden + ' mounted=' + sec.getAttribute('data-related-mounted') : '없음');
}

// 숫자 입력 정리: 콤마·원·₩·만/억·전각 숫자로 넣어도 같은 결과
(function () {
  const cases = [
    ['freelance/3-3/index.html', 'gross', '3000000', ['3,000,000', '3,000,000원', '₩ 3,000,000', '300만', '300만원', '３００００００', '3 000 000']],
    ['income-tax/estimate/index.html', 'revenue', '50000000', ['50,000,000원', '5,000만원', '0.5억']],
    ['vat/simplified/index.html', 'supply', '120000000', ['1억 2,000만원', '1억2000만', '120,000,000']],
    ['income-tax/expense-rate/index.html', 'simple-base', '64.1', ['64.1%', '64.1 %', '６４．１']],
    ['vat/compare/index.html', 'card-ratio', '70', ['70%', '７０％']]
  ];
  for (const [rel, id, plain, variants] of cases) {
    const a = openPage(rel); a.set(id, plain); const want = a.render();
    const bad = variants.filter(v => { const b = openPage(rel); b.set(id, v); return b.render() !== want; });
    check('숫자 입력 정리(콤마·원·만/억·전각): ' + rel + ' #' + id, want !== '' && !bad.length, bad.join(' | '));
  }
  const U = openPage('freelance/3-3/index.html').ctx.UI;
  const pn = [['', 0], ['1,234', 1234], ['1억 2,000만원', 120000000], ['1.5억', 150000000], ['300만', 3000000], ['12.5', 12.5], ['abc', NaN], ['3천만', NaN], ['₩10,000', 10000]];
  const pnBad = pn.filter(([s, v]) => { const g = U.parseNum(s); return Number.isNaN(v) ? !Number.isNaN(g) : g !== v; });
  check('UI.parseNum 단위 해석', !pnBad.length, pnBad.map(x => x[0]).join(','));
  const gd = [['1234567', '1,234,567'], ['1,234,567원', '1,234,567'], ['300만', '3,000,000'], ['12.5', '12.5'], ['0012', '12'], ['abc', 'abc'], ['', ''], ['-5', '-5']];
  const gdBad = gd.filter(([s, v]) => U.groupDigits(s) !== v);
  check('UI.groupDigits 천단위 콤마(못 읽는 값은 그대로)', !gdBad.length, gdBad.map(x => x[0] + '→' + U.groupDigits(x[0])).join(','));
  // 잘못된 값은 예전처럼 0(안내 문구)으로 처리
  const z = openPage('freelance/3-3/index.html'); z.set('gross', '삼백만'); z.render();
  check('못 읽는 값 → 입력 안내·한 줄 카드 비움', z.$('result').innerHTML.indexOf('지급액을 입력하면') >= 0 && z.$('copy-line-btn').disabled === true);
  // 예시 버튼: 원 단위 칸은 콤마로 표시
  const e = openPage('freelance/3-3/index.html'); e.examples()[0].click();
  check('예시 버튼 → 원 단위 칸 콤마 표시', e.$('gross').value === '1,000,000' && e.render().indexOf('지급액 1,000,000원') >= 0, e.$('gross').value);
})();

// 한 줄 문장 내용(기본값 기준 손계산 대조 가능한 것만)
(function () {
  const f = openPage('freelance/3-3/index.html'); f.render();
  check('한 줄: 3.3% 기본값(300만원)', f.$('copy-line').textContent === '3.3% 실수령: 지급액 3,000,000원 → 실수령 2,901,000원(원천징수 99,000원) (세금셈 · 참고용)', f.$('copy-line').textContent);
  f.set('count', '12'); f.render();
  check('한 줄: 3.3% 12회 연간 합계', f.$('copy-line').textContent.indexOf('연 12회 실수령 34,812,000원') >= 0, f.$('copy-line').textContent);
  const x = openPage('income-tax/expense-rate/index.html');
  x.examples().find(b => b.textContent.indexOf('국세청 계산례') >= 0).click(); x.render();
  check('한 줄: 경비율 국세청 계산례 → 소득금액 11,750,000원·단순경비율', /단순경비율 → 소득금액 11,750,000원/.test(x.$('copy-line').textContent), x.$('copy-line').textContent);
  const c = openPage('tax-saving/checklist/index.html'); c.render();
  check('한 줄: 체크리스트 할 일 개수·절세 가능액', /^절세 체크리스트: 할 일 \d+개/.test(c.$('copy-line').textContent) && c.$('copy-line').textContent.indexOf('절세 가능') >= 0, c.$('copy-line').textContent);
})();

// 관련 도구 위젯: 허브 주소는 빈 값(배포 때 확정), 2호가 공개되면 그때만 칸이 보임
(function () {
  const p = openPage('vat/simplified/index.html');
  const RT = p.ctx.RelatedTools;
  if (RT.DATA.hub.url !== null || RT.DATA.tools.some(t => t.id !== 'segeumsem' && t.status === 'live')) {
    // 0006 launch-switch 로 공개한 뒤: 데이터는 https 주소, 세금셈 항목 = 2·3·5·4호 + (허브 주소가 있으면) 허브 줄, 칸 표시, 위험한 설정 주소는 무시
    const others = RT.DATA.tools.filter(t => t.id !== 'segeumsem');
    check('위젯 데이터(일괄 공개 뒤): 공개 도구는 https 주소·배포 전 도구는 null, 허브 url null 또는 https',
      others.every(t => t.status === 'live' ? /^https:\/\//.test(t.url) : t.url === null) && (RT.DATA.hub.url === null || /^https:\/\//.test(RT.DATA.hub.url)));
    const its = RT.buildItems('segeumsem', { lang: 'ko' });
    const tl = its.filter(i => !i.hub);
    const want = id => { const t = RT.DATA.tools.find(x => x.id === id); return t.status === 'live' ? t.url : null; };
    check('위젯(일괄 공개 뒤): 세금셈 항목 = 2·3·5·4호, 링크 = 데이터 주소, 허브 줄은 허브 주소 있을 때만 맨 끝',
      tl.map(i => i.id).join(',') === 'import-margin-calc,label-quote-tools,delivery-margin-calc,food-cost-calc' && tl.every(i => i.href === want(i.id)) &&
      (RT.DATA.hub.url ? its[its.length - 1].hub === true && its[its.length - 1].href === RT.DATA.hub.url : its.length === tl.length), JSON.stringify(its.map(i => i.id + '=' + i.href)));
    const sec = p.doc.querySelector('[data-related-tools]');
    const bad = RT.mount(sec, { urls: { 'import-margin-calc': 'javascript:alert(1)', 'label-quote-tools': '//evil.example/' } });
    check('위젯(일괄 공개 뒤): javascript:·// 설정 주소는 무시 → 데이터 주소로 표시',
      bad.every(i => !/^javascript:|^\/\//.test(i.href || '')) && bad.filter(i => !i.hub).every(i => i.href === want(i.id)) && sec.hidden === false, JSON.stringify(bad.map(i => i.href)));
    return;
  }
  check('위젯 데이터: 허브 url 빈 값·세금셈 live·2·3호 배포 전', RT.DATA.hub.url === null &&
    RT.DATA.tools.find(t => t.id === 'segeumsem').status === 'live' &&
    RT.DATA.tools.filter(t => t.id !== 'segeumsem').every(t => t.status === 'predeploy' && t.url === null));
  const sec = p.doc.querySelector('[data-related-tools]');
  const items = RT.mount(sec, { urls: { 'import-margin-calc': '../import-margin-calc/' } });
  const ul = sec.firstChild;
  check('위젯: 2호만 공개됐다고 가정 → 칸 표시·링크 1개·자기 자신 제외·허브 줄 없음',
    sec.hidden === false && items.length === 1 && items[0].id === 'import-margin-calc' && items[0].href === '../import-margin-calc/' &&
    !!ul && ul.kids.length === 1, JSON.stringify(items));
  check('위젯 0005: 1~5호 데이터·세금셈 관련 목록 2·3·5·4호(허브 0005에서 4호 원가 계산기 추가)',
    RT.DATA.tools.map(t => t.no + ':' + t.id).join(',') === '1:segeumsem,2:import-margin-calc,3:label-quote-tools,4:food-cost-calc,5:delivery-margin-calc' &&
    RT.DATA.tools.find(t => t.id === 'segeumsem').related.join(',') === 'import-margin-calc,label-quote-tools,delivery-margin-calc,food-cost-calc',
    RT.DATA.tools.find(t => t.id === 'segeumsem').related.join(','));
  const four = RT.mount(sec, { urls: { 'food-cost-calc': '../food-cost-calc/' } });
  check('위젯 0005: 4호만 공개됐다고 가정 → 칸 표시·링크 1개(4호)',
    sec.hidden === false && four.length === 1 && four[0].id === 'food-cost-calc' && four[0].href === '../food-cost-calc/', JSON.stringify(four));
  const all4 = RT.buildItems('segeumsem', { lang: 'ko' });
  check('위젯 0005: 세금셈 항목 = 2·3·5·4호 순서(관련 목록 우선)', all4.map(i => i.id).join(',') === 'import-margin-calc,label-quote-tools,delivery-margin-calc,food-cost-calc', all4.map(i => i.id).join(','));
  const five = RT.mount(sec, { urls: { 'delivery-margin-calc': '../delivery-margin-calc/' } });
  check('위젯 0004: 5호만 공개됐다고 가정 → 칸 표시·링크 1개(5호)',
    sec.hidden === false && five.length === 1 && five[0].id === 'delivery-margin-calc' && five[0].href === '../delivery-margin-calc/', JSON.stringify(five));
  const bad = RT.mount(sec, { urls: { 'import-margin-calc': 'javascript:alert(1)', 'label-quote-tools': '//evil.example/' } });
  check('위젯: javascript:·// 주소는 무시 → 다시 숨김', bad.length === 0 && sec.hidden === true);
})();

// ------------------------------------------------------------ 결과
let failed = 0;
for (const [name, ok, detail] of results) {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail && !ok ? ' — ' + detail : ''));
  if (!ok) failed++;
}
console.log('결과: 통과 ' + (results.length - failed) + ' / 실패 ' + failed);
process.exit(failed ? 1 : 0);
