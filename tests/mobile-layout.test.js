#!/usr/bin/env node
/* 세금셈 0010 모바일(390px) 레이아웃 테스트 (외부 패키지·외부 통신 없음)
 *
 * 12/21 공개 D-1 감사(트랙2 0010)에서 휴대폰 폭 390px(문서 폭 375px)으로 계산기 8쪽을 열어 보니
 * vat/compare 첫 결과 배지 '4,800만원 이상 1억 400만원 미만 — 세금계산서 발급 간이과세자 구간'이
 * .badge 의 white-space: nowrap 때문에 한 줄로 늘어나 문서 폭이 416px 이 됨(가로 스크롤 생김).
 * 결과 카드 안 배지(.result .r-badges .badge)는 줄바꿈되게 하고, 다른 곳의 짧은 배지는 그대로 한 줄.
 *   - base.css: .result .r-badges .badge { white-space: normal; max-width: 100%; overflow-wrap: anywhere } 규칙
 *   - 그 규칙이 .badge 기본 규칙보다 구체적(선택자 3단)이라 순서와 상관없이 이김
 *   - 결과 배지 문구(페이지 스크립트의 고정 문구) 중 긴 것이 실제로 있음 = 이 규칙이 필요한 이유
 *   - 가로 스크롤 표(.table-wrap) 칸은 overflow-wrap: normal — vat/compare·freelance/3-3·income-tax/expense-rate 표에서 '900,00 / 0원'처럼 금액이 끊기던 것
 *   - 계산기 8쪽 + 첫 화면 viewport = width=device-width, initial-scale=1 (확대 막지 않음)
 *   - 0011: 예시(프리셋) 버튼 44px / 0012: 결과 복사 버튼(.copy-row .btn)·FAQ 제목(.faq summary) 44px
 *   - 0013: 계산 과정 보기(details.steps > summary)·1장 보고서 미리보기(.report-bar .pr-details summary, 공용 print-report.css) 44px
 * 실행: node tests/mobile-layout.test.js   (python3 tests/run_tests.py 가 함께 실행)
 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const PAGES = ['index.html', 'freelance/3-3/index.html', 'income-tax/estimate/index.html', 'income-tax/expense-rate/index.html', 'tax-saving/checklist/index.html',
  'tax-saving/index.html', 'vat/compare/index.html', 'vat/general/index.html', 'vat/simplified/index.html'];
const results = [];
function check(name, ok, detail) { results.push([name, !!ok, detail || '']); }

const css = read('assets/css/base.css').replace(/\/\*[\s\S]*?\*\//g, '');
const rules = [];
css.replace(/([^{}]+)\{([^{}]*)\}/g, (m, sel, body) => { rules.push({ sel: sel.trim().replace(/\s+/g, ' '), body }); return m; });
const decl = (body, prop) => { const m = new RegExp('(?:^|;)\\s*' + prop + '\\s*:\\s*([^;]+)').exec(body); return m ? m[1].trim() : null; };

const wrapRule = rules.find(r => r.sel.split(',').map(s => s.trim()).includes('.result .r-badges .badge'));
check('base.css 에 결과 배지 줄바꿈 규칙(.result .r-badges .badge) 있음', !!wrapRule);
check('결과 배지: white-space: normal', wrapRule && decl(wrapRule.body, 'white-space') === 'normal', wrapRule && decl(wrapRule.body, 'white-space'));
check('결과 배지: max-width: 100%', wrapRule && decl(wrapRule.body, 'max-width') === '100%');
check('결과 배지: overflow-wrap: anywhere(긴 숫자·영문도 끊김)', wrapRule && decl(wrapRule.body, 'overflow-wrap') === 'anywhere');
const baseBadge = rules.find(r => r.sel === '.badge');
check('.badge 기본 규칙은 그대로 한 줄(체크리스트 등 짧은 배지)', baseBadge && decl(baseBadge.body, 'white-space') === 'nowrap');
const tw = rules.find(r => r.sel === '.table-wrap');
check('.table-wrap 은 가로 스크롤(overflow-x: auto)', tw && decl(tw.body, 'overflow-x') === 'auto');
const twTd = rules.find(r => r.sel.split(',').map(s => s.trim()).includes('.table-wrap td'));
check('표 칸(.table-wrap td)은 overflow-wrap: normal — 금액이 자리 중간에서 끊기지 않음(본문 anywhere 해제)', twTd && decl(twTd.body, 'overflow-wrap') === 'normal', twTd && decl(twTd.body, 'overflow-wrap'));
const bodyRule = rules.find(r => r.sel.split(',').map(s => s.trim()).includes('body'));
check('본문 기본 overflow-wrap: anywhere 는 그대로(긴 문장·주소 줄바꿈)', bodyRule && decl(bodyRule.body, 'overflow-wrap') === 'anywhere', bodyRule && bodyRule.sel);const rb = rules.find(r => r.sel === '.result .r-badges');
check('.result .r-badges 는 flex-wrap: wrap', rb && decl(rb.body, 'flex-wrap') === 'wrap');

// 결과 배지에 들어가는 고정 문구 중 가장 긴 것 — 375px 카드 안쪽(약 300px, .76rem 굵은 글씨 ≈ 한 줄 25~28자)을 넘는 문구가 실제로 있음
const jsDir = path.join(ROOT, 'assets', 'js');
const lits = [];
for (const f of fs.readdirSync(jsDir).filter(f => /^page-.*\.js$/.test(f))) {
  const src = fs.readFileSync(path.join(jsDir, f), 'utf8');
  for (const m of src.matchAll(/\['(?:info|warn|ok|danger)',\s*'([^']+)'\]/g)) lits.push([f, m[1]]);
  for (const m of src.matchAll(/class="badge[^"]*">([^<'"]+)</g)) lits.push([f, m[1]]);
}
const longest = lits.reduce((a, b) => (b[1].length > a[1].length ? b : a), ['', '']);
check('결과 배지 고정 문구 중 한 줄(28자)을 넘는 것이 있음 → 줄바꿈 규칙 필요', longest[1].length > 28, `${longest[0]}: ${longest[1]} (${longest[1].length}자)`);
check('vat/compare 의 긴 구간 배지 문구가 그대로 있음(이 회귀를 재현하는 문구)', lits.some(([f, t]) => f === 'page-vat-compare.js' && t.includes('세금계산서 발급 간이과세자 구간')));

for (const p of PAGES) {
  const html = read(p);
  const vp = (/<meta name="viewport" content="([^"]+)">/.exec(html) || [])[1];
  check(`[${p}] viewport = width=device-width, initial-scale=1 (확대 허용)`, vp === 'width=device-width, initial-scale=1', vp);
}

// 0011(트랙2 0010 감사 협의 ②): 예시(프리셋) 버튼 터치 영역 36px → 44px 이상. 결과 복사(.btn)는 이번 범위 밖(그대로)
const exRules = rules.filter(r => r.sel.split(',').map(s => s.trim()).includes('.examples button'));
const exMin = exRules.map(r => decl(r.body, 'min-height')).filter(Boolean);
check('0011 예시(프리셋) 버튼(.examples button) min-height 규칙 있음', exMin.length >= 1, exRules.map(r => r.sel).join(' / '));
check('0011 예시 버튼 min-height 는 모두 44px 이상', exMin.length && exMin.every(v => /^\d+(\.\d+)?px$/.test(v) && parseFloat(v) >= 44), exMin.join(', '));
const exOnly = rules.find(r => r.sel === '.examples button');
check('0011 44px 규칙은 예시 버튼만(.btn 결과 복사 버튼과 따로 둠)', exOnly && parseFloat(decl(exOnly.body, 'min-height') || '0') >= 44);
let exCount = 0;
for (const p of PAGES) { const h = read(p); const box = h.match(/<div class="examples"[^>]*>([\s\S]*?)<\/div>/); if (box) exCount += (box[1].match(/<button type="button" data-example=/g) || []).length; }
check('0011 계산기 쪽 예시 버튼이 실제로 있음(이 규칙이 필요한 이유)', exCount >= 20, exCount + '개');

// 0012(트랙2 0011 협의 ①): 결과 복사 버튼(.copy-row .btn) 36px → 44px, 자주 묻는 질문 제목(.faq summary) 39~41px → 44px 이상
const minOf = sel => rules.filter(r => r.sel.split(',').map(s => s.trim()).includes(sel)).map(r => decl(r.body, 'min-height')).filter(Boolean);
const ok44 = v => /^\d+(\.\d+)?px$/.test(v) && parseFloat(v) >= 44;
const cpMin = minOf('.copy-row .btn');
check('0012 결과 복사 버튼(.copy-row .btn) min-height 44px 이상(다른 규칙이 덮어쓰지 않음)', cpMin.length >= 1 && cpMin.every(ok44), cpMin.join(', ') || '규칙 없음');
const fqMin = minOf('.faq summary');
check('0012 FAQ 제목(.faq summary) min-height 44px 이상(다른 규칙이 덮어쓰지 않음)', fqMin.length >= 1 && fqMin.every(ok44), fqMin.join(', ') || '규칙 없음');
check('0012 FAQ 제목 44px 는 box-sizing: border-box 기준(여백 포함 44px)', rules.some(r => r.sel === '*' && decl(r.body, 'box-sizing') === 'border-box'));
let cpCount = 0, fqCount = 0;
for (const p of PAGES) {
  const h = read(p);
  cpCount += (h.match(/<div class="copy-row">\s*<button type="button" class="btn" data-copy="#copy-src">결과 복사<\/button>/g) || []).length;
  const faq = h.match(/<div class="faq">([\s\S]*?)\n {4}<\/div>/); if (faq) fqCount += (faq[1].match(/<summary>/g) || []).length;
}
check('0012 계산기 8쪽 모두 결과 복사 버튼이 .copy-row 안에 있음', cpCount === 8, cpCount + '쪽');
check('0012 계산기 쪽 FAQ 제목이 실제로 있음(이 규칙이 필요한 이유)', fqCount >= 20, fqCount + '개');

// 0013(트랙2 0012 협의 ①): 계산 과정 보기(details.steps > summary) 39px → 44px, 1장 보고서 미리보기 열기(.pr-details summary) 40px → 44px 이상
const stMin = minOf('details.steps > summary');
check('0013 계산 과정 제목(details.steps > summary) min-height 44px 이상', stMin.length >= 1 && stMin.every(ok44), stMin.join(', ') || '규칙 없음');
const stRule = rules.find(r => r.sel === 'details.steps > summary');
check('0013 계산 과정 제목 위아래 여백 10px(details summary 기본 8px 보다 구체적인 선택자라 이김)', stRule && decl(stRule.body, 'padding-top') === '10px' && decl(stRule.body, 'padding-bottom') === '10px');
let stCount = 0;
for (const f of fs.readdirSync(path.join(ROOT, 'assets', 'js')).filter(f => /^page-.*\.js$/.test(f))) stCount += (read('assets/js/' + f).match(/<details class="steps">(\s*'\s*\+\s*')?<summary>/g) || []).length;
check('0013 계산 과정 details.steps 가 페이지 스크립트에 실제로 있음(이 규칙이 필요한 이유)', stCount >= 6, stCount + '개');
const prCss = read('assets/report/print-report.css').replace(/\/\*[\s\S]*?\*\//g, '');
const prRule = (prCss.match(/\.report-bar \.pr-details summary \{([^}]*)\}/) || [])[1];
check('0013 보고서 미리보기 summary(.report-bar .pr-details summary) min-height 44px 이상', prRule && ok44(decl(prRule, 'min-height') || ''), prRule || '규칙 없음');
check('0013 보고서 미리보기 summary 여백 10px 0·border-box(base.css details summary 8px 보다 구체적이라 이김)', prRule && decl(prRule, 'padding') === '10px 0' && decl(prRule, 'box-sizing') === 'border-box');

let failed = 0;
for (const [name, okk, detail] of results) {
  console.log((okk ? 'PASS ' : 'FAIL ') + name + (detail && !okk ? ' — ' + detail : ''));
  if (!okk) failed++;
}
console.log('결과: 통과 ' + (results.length - failed) + ' / 실패 ' + failed);
process.exit(failed ? 1 : 0);