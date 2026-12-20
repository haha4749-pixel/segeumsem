#!/usr/bin/env node
/* 세금셈 0009 검색 노출(SEO)·JSON-LD·테크노트 실무 가이드 슬롯 테스트 (외부 패키지·외부 통신 없음)
 *
 * 계산기 8쪽 + 첫 화면의 실제 HTML 을 읽는다.
 *   - JSON-LD 1개(JSON 으로 읽힘). 계산기: @graph = SoftwareApplication(url = canonical, 무료) [+ FAQPage], 첫 화면: WebSite(url = canonical)
 *   - 화면에 '자주 하는 질문'(div.faq) 이 있는 계산기만 FAQPage, 질문·답 = 화면 글자(태그 뺀 글자) 그대로
 *   - launch-switch 가 주소를 바꾸면(옛 주소 → 새 주소 문자열 치환) canonical·og:url·JSON-LD url 이 함께 바뀌어 계속 같음
 *   - format-detection telephone=no, twitter:card 한 줄
 *   - 계산기 8쪽 테크노트 슬롯: 1개·data-technote-slot="segeumsem"·같은 블록, technotehq.com 글 2~4개, 쿼리·추적·target 없음, </main> 안
 * 실행: node tests/seo.test.js   (python3 tests/run_tests.py 가 함께 실행)
 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const CALC = ['freelance/3-3/index.html', 'income-tax/estimate/index.html', 'income-tax/expense-rate/index.html', 'tax-saving/checklist/index.html',
  'tax-saving/index.html', 'vat/compare/index.html', 'vat/general/index.html', 'vat/simplified/index.html'];
const results = [];
function check(name, ok, detail) { results.push([name, !!ok, detail || '']); }
function tryCheck(name, fn) { try { const r = fn(); check(name, r === undefined ? true : r); } catch (e) { check(name, false, e && e.message); } }
function eq(a, b, what) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${what || '값'} 다름: ${JSON.stringify(a).slice(0, 160)} ≠ ${JSON.stringify(b).slice(0, 160)}`); }
function ok(c, msg) { if (!c) throw new Error(msg); }

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", nbsp: ' ' };
const plain = s => String(s).replace(/<[^>]+>/g, '').replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (_, k) => ENT[k]).replace(/\s+/g, ' ').trim();
const meta = (src, k) => { const m = src.match(new RegExp(`<meta\\s+(?:name|property)="${k}"\\s+content="([^"]*)"`)); return m ? m[1] : null; };
const canonOf = src => (src.match(/<link rel="canonical" href="([^"]+)">/) || [])[1];
const ldBlocks = src => [...src.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => m[1]);
const nodesOf = ld => (Array.isArray(ld['@graph']) ? ld['@graph'] : [ld]);
function visibleFaq(src) {
  const st = src.indexOf('<div class="faq">');
  if (st < 0) return [];
  const sec = src.slice(st, src.indexOf('\n    </div>\n', st));
  return [...sec.matchAll(/<details>\s*<summary>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>/g)].map(m => [plain(m[1]), plain(m[2])]);
}
const TN_BEGIN = '<!-- BEGIN:TECHNOTE (트랙2 허브 technote.js 생성 — 직접 고치지 말 것) -->';
const TN_END = '<!-- END:TECHNOTE -->';
const slot = src => { const a = src.indexOf(TN_BEGIN); const b = src.indexOf(TN_END); return a >= 0 && b > a ? src.slice(a, b + TN_END.length) : null; };

const pages = Object.fromEntries(CALC.concat(['index.html']).map(p => [p, read(p)]));
let withFaq = 0;
const slots = new Set();
for (const p of CALC.concat(['index.html'])) {
  const src = pages[p];
  tryCheck(`[${p}] JSON-LD 1개·<head> 안·JSON 으로 읽힘`, () => {
    const b = ldBlocks(src);
    ok(b.length === 1, `JSON-LD ${b.length}개`);
    ok(src.indexOf(b[0]) < src.indexOf('</head>'), '<head> 밖');
    JSON.parse(b[0]);
  });
  tryCheck(`[${p}] format-detection telephone=no·twitter:card 한 줄`, () => {
    ok(meta(src, 'format-detection') === 'telephone=no', 'format-detection 없음');
    ok((src.match(/<meta name="twitter:card" content="summary">/g) || []).length === 1, 'twitter:card');
    ok(/<meta name="twitter:card" content="summary">\n<meta name="format-detection" content="telephone=no">\n/.test(src), '순서');
  });
  if (p === 'index.html') {
    tryCheck('[index.html] WebSite: 이름 세금셈·ko-KR·url = canonical, 테크노트 슬롯 없음(계산기 쪽)', () => {
      const ld = JSON.parse(ldBlocks(src)[0]);
      eq([ld['@type'], ld.name, ld.inLanguage, ld.url], ['WebSite', '세금셈', 'ko-KR', canonOf(src)], 'WebSite');
      ok(!src.includes('BEGIN:TECHNOTE'), '첫 화면에 슬롯');
    });
    continue;
  }
  tryCheck(`[${p}] SoftwareApplication: url = canonical, 무료 Offer(KRW 0)·Web·ko-KR`, () => {
    const ld = JSON.parse(ldBlocks(src)[0]);
    eq(ld['@context'], 'https://schema.org', '@context');
    const app = nodesOf(ld).find(n => n['@type'] === 'SoftwareApplication');
    ok(app, 'SoftwareApplication 없음');
    eq([app.url, app.operatingSystem, app.inLanguage, app.isAccessibleForFree, app.offers.price, app.offers.priceCurrency], [canonOf(src), 'Web', 'ko-KR', true, '0', 'KRW'], 'SoftwareApplication');
    ok(app.name && app.description && app.applicationCategory === 'FinanceApplication', '이름·설명·분류');
    ok(!('aggregateRating' in app) && !('review' in app), '가짜 평점 금지');
  });
  tryCheck(`[${p}] FAQPage = 화면 자주 하는 질문 글자(없으면 FAQPage 없음)`, () => {
    const vis = visibleFaq(src);
    const fq = nodesOf(JSON.parse(ldBlocks(src)[0])).find(n => n['@type'] === 'FAQPage');
    if (!vis.length) { ok(!fq, '화면 FAQ 없는데 FAQPage 있음'); return; }
    withFaq++;
    ok(vis.length >= 3, `화면 FAQ ${vis.length}개`);
    ok(fq && fq.inLanguage === 'ko-KR', 'FAQPage 없음');
    eq(fq.mainEntity.map(q => [q['@type'], q.acceptedAnswer['@type']]), vis.map(() => ['Question', 'Answer']), '형식');
    eq(fq.mainEntity.map(q => [q.name, q.acceptedAnswer.text]), vis, 'FAQ 글자');
  });
  tryCheck(`[${p}] launch-switch 주소 치환 뒤에도 canonical = og:url = JSON-LD url`, () => {
    const oldBase = canonOf(pages['index.html']);
    const moved = src.split(oldBase).join('https://segeumsem.track2-dryrun.test/');
    const app = nodesOf(JSON.parse(ldBlocks(moved)[0])).find(n => n['@type'] === 'SoftwareApplication');
    ok(canonOf(moved).startsWith('https://segeumsem.track2-dryrun.test/'), 'canonical 치환 안 됨');
    eq([meta(moved, 'og:url'), app.url], [canonOf(moved), canonOf(moved)], '치환 뒤 주소');
  });
  tryCheck(`[${p}] 테크노트 슬롯: 1개·segeumsem·technotehq.com 글만·</main> 안`, () => {
    ok(src.split(TN_BEGIN).length === 2 && src.split(TN_END).length === 2, '표지 1쌍 아님');
    const s = slot(src);
    ok(s.includes('<section class="technote-guides" id="technote-guides" data-technote-slot="segeumsem" lang="ko" aria-labelledby="technote-guides-h">'), 'section');
    const items = [...s.matchAll(/<li><a href="([^"]+)">([^<]+)<\/a> <span class="technote-why">([^<]+)<\/span><\/li>/g)];
    ok(items.length >= 2 && items.length <= 4 && items.length === (s.match(/<a /g) || []).length, `${items.length}개`);
    ok(items.every(m => /^https:\/\/technotehq\.com\/posts\/[a-z0-9-]+\.html$/.test(m[1]) && m[2].length >= 10 && m[3].length >= 8), '주소·제목·설명');
    ok(!/target=|utm_|[?#&]ref=|onclick|gtag|googletagmanager/i.test(s), '쿼리·추적');
    ok(src.indexOf(TN_END) < src.indexOf('</main>') && src.indexOf(TN_BEGIN) > src.indexOf('<main'), '</main> 밖');
    slots.add(s.replace(/^[ \t]+/gm, ''));
  });
}
check('화면 FAQ 가 있는 계산기 5쪽 모두 FAQPage', withFaq === 5, `${withFaq}쪽`);
check('계산기 8쪽 테크노트 슬롯은 모두 같은 블록', slots.size === 1, `${slots.size}종`);
// 0014(트랙2 허브 0015): 슬롯 4번째 = 테크노트 12/20 발행 전자세금계산서 글, 앞 3개는 0009 그대로, 업무 계정 2단계 인증 글은 넣지 않음(it-security-checklist 와 주제 중복)
tryCheck('0014 테크노트 슬롯 4개: 앞 3개 0009 그대로 + 4번째 전자세금계산서 글(계산기 8쪽)', () => {
  const WANT = ['excel-sheets-notion', 'it-security-checklist', 'cloud-backup-comparison-office', 'hometax-e-tax-invoice-automation'];
  for (const p of CALC) {
    const s = slot(pages[p]);
    const items = [...s.matchAll(/<li><a href="https:\/\/technotehq\.com\/posts\/([a-z0-9-]+)\.html">([^<]+)<\/a> <span class="technote-why">([^<]+)<\/span><\/li>/g)];
    eq(items.map(m => m[1]), WANT, `[${p}] 글 순서`);
    eq([items[3][2], items[3][3]], ['전자세금계산서 발행·수집·대조, 어디까지 자동화할 수 있나', '부가세 계산 뒤 발행·수취한 세금계산서를 홈택스 목록과 승인번호로 대조할 때'], `[${p}] 4번째`);
    ok(!s.includes('work-account-password-2fa-guide'), `[${p}] 2단계 인증 글은 제외`);
  }
});
tryCheck('base.css: 슬롯 스타일·인쇄 시 숨김', () => {
  const css = read('assets/css/base.css');
  ok(/\.technote-guides a \{/.test(css) && /@media print \{ \.technote-guides \{ display: none !important; \} \}/.test(css), 'css');
});

let failed = 0;
for (const [name, okk, detail] of results) {
  console.log((okk ? 'PASS ' : 'FAIL ') + name + (detail && !okk ? ' — ' + detail : ''));
  if (!okk) failed++;
}
console.log('결과: 통과 ' + (results.length - failed) + ' / 실패 ' + failed);
process.exit(failed ? 1 : 0);
