#!/usr/bin/env python3
"""세금셈 정적 검사 (외부 패키지·외부 통신 없음)

검사 항목
  - data/tax-rates-2026.json 이 올바른 JSON 이고 assets/js/tax-data.js 와 내용이 같은지
  - 핵심 세법 수치(간이과세 1억 400만원·4,800만원, 세율표, 경비율 기준금액·배율, 기장 공제·가산세)
  - 경비율 예시가 국세청 고시 확인값(verified)이고 범위가 맞는지
  - 모든 HTML: lang="ko", 면책 문구, 내부 링크·스크립트 경로가 실제 파일로 이어지는지, 외부 스크립트·스타일 없음
  - 계산기 페이지가 tax-data.js → calc-core.js → ui.js → page-*.js 순서로 읽는지
  - assets/js 에 외부 요청·저장(fetch, XMLHttpRequest, sendBeacon, WebSocket, localStorage, cookie) 코드 없음
  - sitemap.xml 에 계산기 페이지가 모두 있는지
  - desktop.ini·__pycache__ 없음, tests/ 아래 테스트 아닌 .js 없음

실행: python tests/verify.py              검사
      python tests/verify.py --write-data 데이터 JS 재생성 후 검사
"""
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_JSON = os.path.join(ROOT, 'data', 'tax-rates-2026.json')
DATA_JS = os.path.join(ROOT, 'assets', 'js', 'tax-data.js')
HEADER = ('/* 자동 생성 파일 — 직접 수정하지 마세요.\n'
          ' * 원본: data/tax-rates-2026.json  (생성: python3 tools/build_data.py)\n'
          ' */\n')
CALC_PAGES = ['freelance/3-3/index.html', 'vat/simplified/index.html', 'vat/general/index.html',
              'vat/compare/index.html', 'income-tax/estimate/index.html', 'income-tax/expense-rate/index.html',
              'tax-saving/index.html', 'tax-saving/checklist/index.html']

results = []


def check(name, ok, detail=''):
    results.append((name, bool(ok), detail))


def read(p):
    with open(os.path.join(ROOT, p), encoding='utf-8') as f:
        return f.read()


def render_data_js(data):
    return HEADER + 'window.TAX_DATA = ' + json.dumps(data, ensure_ascii=False, indent=2) + ';\n'


def all_files():
    for dp, dns, fns in os.walk(ROOT):
        dns[:] = [d for d in dns if d not in ('.git', 'tools', '_drafts')]
        for fn in fns:
            yield os.path.relpath(os.path.join(dp, fn), ROOT).replace(os.sep, '/')


def main(argv):
    data = json.load(open(DATA_JSON, encoding='utf-8'))
    if '--write-data' in argv:
        with open(DATA_JS, 'w', encoding='utf-8', newline='\n') as f:
            f.write(render_data_js(data))
        print('tax-data.js 재생성 완료')

    # 1) 데이터 동기화
    js = open(DATA_JS, encoding='utf-8').read()
    m = re.search(r'window\.TAX_DATA = (\{.*\});\s*$', js, re.S)
    check('tax-data.js 파싱', m is not None)
    check('tax-data.js = data JSON (내용)', m is not None and json.loads(m.group(1)) == data)
    check('tax-data.js 생성 형식 일치', js == render_data_js(data), '--write-data 로 재생성' if js != render_data_js(data) else '')

    # 2) 핵심 세법 수치
    s = data['vat']['simplified']
    check('간이과세 기준 1억 400만원', s['generalConversionThreshold'] == 104000000)
    check('납부면제 4,800만원', s['exemptionThreshold'] == 48000000)
    check('세금계산서 발급 기준 4,800만원', data['vatCompare']['invoiceThreshold'] == 48000000)
    rates = sorted({v['rate'] for v in s['valueAddedRates']})
    check('업종별 부가가치율 15·20·25·30·40%', rates == [0.15, 0.2, 0.25, 0.3, 0.4], str(rates))
    cc = data['vat']['cardCredit']
    check('카드 공제 2026~2027 1.3%·1,000만원', cc[0]['rate'] == 0.013 and cc[0]['cap'] == 10000000 and cc[0]['to'] == '2027-12-31')
    br = data['incomeTax']['brackets']
    exp = [(14000000, .06, 0), (50000000, .15, 1260000), (88000000, .24, 5760000), (150000000, .35, 15440000),
           (300000000, .38, 19940000), (500000000, .40, 25940000), (1000000000, .42, 35940000), (None, .45, 65940000)]
    check('종합소득세 세율표 8구간', [(b['upTo'], b['rate'], b['progressiveDeduction']) for b in br] == exp)
    # 누진공제 연속성: 경계에서 두 구간 세액이 같아야 함
    cont = all(abs(br[i]['upTo'] * br[i]['rate'] - br[i]['progressiveDeduction'] -
                   (br[i]['upTo'] * br[i + 1]['rate'] - br[i + 1]['progressiveDeduction'])) < 1 for i in range(len(br) - 1))
    check('누진공제 경계 연속', cont)
    er = data['expenseRate']
    g = {x['code']: (x['simpleRateLimit'], x['doubleEntryThreshold']) for x in er['groups']}
    check('경비율 기준금액 가·나·다군', g == {'ga': (60000000, 300000000), 'na': (36000000, 150000000),
                                       'da': (24000000, 75000000)}, str(g))
    check('인적용역 기준 3,600만원·초과율 분기 4,000만원', er['personalServiceSimpleRateLimit'] == 36000000 and er['personalServiceSplit'] == 40000000)
    check('기준경비율 배율 2.8·3.4', er['multiplier'] == {'simpleBook': 2.8, 'doubleEntry': 3.4})
    check('복식부기의무자 기준경비율 1/2', er['doubleEntryStandardFactor'] == 0.5)
    bad_ex = [x['code'] for x in er['examples'] if not (x.get('verified') is True and 0 < x['standard'] < x['simpleExcess'] < x['simpleBase'] < 1 and re.fullmatch(r'94\d{4}', x['code']))]
    check('경비율 예시: 고시 확인값·범위(기준 < 초과율 < 기본율)', not bad_ex, ','.join(bad_ex))
    bk = data['bookkeeping']
    check('기장세액공제 20%·100만원, 무기장가산세 20%, 소규모 4,800만원',
          (bk['creditRate'], bk['creditCap'], bk['noBookPenaltyRate'], bk['smallBusinessThreshold']) == (0.2, 1000000, 0.2, 48000000))
    ids = [c['id'] for c in data['checklist']]
    check('체크리스트 항목 id 중복 없음·기본 9개', len(ids) == len(set(ids)) and len(ids) >= 9, str(len(ids)))
    srcs = ' '.join(x['label'] for x in data['meta']['sources'])
    check('출처에 경비율 고시·장부기장 안내 포함', '경비율 고시' in srcs and '장부기장의무' in srcs)

    # 3) HTML 공통
    files = list(all_files())
    htmls = [f for f in files if f.endswith('.html')]
    link_bad, ext_bad, lang_bad, disc_bad = [], [], [], []
    for h in htmls:
        src = read(h)
        if '<html lang="ko">' not in src:
            lang_bad.append(h)
        if '참고용' not in src or '세무 상담' not in src:
            disc_bad.append(h)
        for tag, attr, url in re.findall(r'<(script|link|a|img)\b[^>]*?\b(src|href)="([^"]+)"', src):
            if re.match(r'https?://', url):
                if tag in ('script', 'img') or (tag == 'link' and 'rel="canonical"' not in re.search(r'<link\b[^>]*' + re.escape(url) + r'[^>]*>', src).group(0)):
                    ext_bad.append('%s: %s' % (h, url))
                continue
            if url.startswith(('#', 'mailto:', 'tel:', 'data:')):
                continue
            path = url.split('#')[0].split('?')[0]
            if not path:
                continue
            target = os.path.normpath(os.path.join(ROOT, os.path.dirname(h), path))
            if path.endswith('/'):
                target = os.path.join(target, 'index.html')
            if not os.path.exists(target):
                link_bad.append('%s → %s' % (h, url))
    check('HTML lang="ko"', not lang_bad, ', '.join(lang_bad))
    check('HTML 면책 문구(참고용·세무 상담 아님)', not disc_bad, ', '.join(disc_bad))
    check('내부 링크·경로가 실제 파일로 연결', not link_bad, '; '.join(link_bad[:8]))
    check('외부 스크립트·스타일·이미지 없음', not ext_bad, '; '.join(ext_bad[:8]))

    order_bad = []
    for p in CALC_PAGES:
        src = read(p)
        seq = re.findall(r'<script src="[^"]*assets/js/([\w-]+)\.js"', src)
        if len(seq) != 4 or seq[:3] != ['tax-data', 'calc-core', 'ui'] or not seq[3].startswith('page-') or not os.path.exists(os.path.join(ROOT, 'assets', 'js', seq[3] + '.js')):
            order_bad.append('%s %s' % (p, seq))
    check('계산기 페이지 스크립트 순서', not order_bad, '; '.join(order_bad))

    # 4) JS 외부 요청·저장 금지
    js_bad = []
    for f in files:
        if f.startswith('assets/js/') and f.endswith('.js'):
            src = read(f)
            for pat in (r'\bfetch\s*\(', r'XMLHttpRequest', r'sendBeacon', r'WebSocket', r'localStorage', r'sessionStorage', r'document\.cookie', r'\beval\s*\(', r'new Function'):
                if re.search(pat, src):
                    js_bad.append('%s: %s' % (f, pat))
    check('assets/js 외부 요청·저장·eval 없음', not js_bad, '; '.join(js_bad))
    core = read('assets/js/calc-core.js')
    check('calc-core.js DOM 의존 없음', not re.search(r'\bdocument\.|\bwindow\.', core.split("factory();", 1)[-1]))
    for fn in ('vatTypeCompare', 'expenseRateEstimate', 'taxChecklist'):
        check('calc-core.js 공개 함수 ' + fn, re.search(r'\b' + fn + r': ' + fn + r'\b', core) is not None)

    # 5) 사이트맵
    sm = read('sitemap.xml')
    miss = [p for p in CALC_PAGES if ('/segeumsem/' + p.replace('index.html', '')) not in sm]
    check('sitemap 에 계산기 페이지 전부', not miss, ', '.join(miss))

    # 6) 저장소 위생
    junk = [f for f in files if re.search(r'(^|/)(desktop\.ini|__pycache__/|Thumbs\.db)', f, re.I)]
    check('desktop.ini·__pycache__ 없음', not junk, ', '.join(junk))
    bad_js = [f for f in files if re.match(r'tests?/', f) and f.endswith('.js') and not f.endswith('.test.js')]
    check('tests/ 아래 테스트 아닌 .js 없음', not bad_js, ', '.join(bad_js))

    failed = 0
    for name, ok, detail in results:
        print(('PASS ' if ok else 'FAIL ') + name + (' — ' + detail if detail and not ok else ''))
        failed += 0 if ok else 1
    print('결과: 통과 %d / 실패 %d' % (len(results) - failed, failed))
    return 1 if failed else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
