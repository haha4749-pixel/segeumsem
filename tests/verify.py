#!/usr/bin/env python3
"""세금셈 정적 검사 (외부 패키지·외부 통신 없음)

검사 항목
  - data/tax-rates-2026.json 이 올바른 JSON 이고 assets/js/tax-data.js 와 내용이 같은지
  - 핵심 세법 수치(간이과세 1억 400만원·4,800만원, 세율표, 경비율 기준금액·배율, 기장 공제·가산세)
  - 경비율 예시가 국세청 고시 확인값(verified)이고 범위가 맞는지
  - 모든 HTML: lang="ko", 면책 문구, 내부 링크·스크립트 경로가 실제 파일로 이어지는지, 외부 스크립트·스타일 없음
  - 계산기 페이지가 tax-data.js → calc-core.js → ui.js → page-*.js 순서로 읽는지
  - 예시 버튼(data-example)이 실제 입력칸만 가리키고, 업종·옵션 선택(preset·va-rate·is-new·mode)까지 지정하는지
  - 인적용역(940***) 입력이 경비율·체크리스트 두 페이지에 모두 있고 계산 코어로 전달되는지
  - (0003) 계산기 숫자칸: type="text" + inputmode + enterkeyhint + data-num(콤마·원 입력 허용), type="number" 없음
  - (0003) 결과 한 줄 복사 카드(#copy-line·#copy-line-btn)가 계산기 8개에 있고 page-*.js 가 UI.setLine 을 부름
  - (0003) 트랭2 관련 도구 위젯: data-current="segeumsem"·data-hide-predeploy·hidden, 정적 링크 없음, 허브 url 빈 값
  - assets/js·assets/related 에 외부 요청·저장(fetch, XMLHttpRequest, sendBeacon, WebSocket, localStorage, cookie) 코드 없음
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

    # 3-2) 예시 버튼: 이전 입력 상태와 무관하게 같은 결과가 나오도록 업종·옵션을 모두 지정 (2026-12-19 검수 반려 ②)
    must_keys = {'preset': 'preset', 'va-rate': 'va-rate', 'is-new': 'is-new', 'mode-net': 'mode-net', 'pmode-net': 'pmode-net'}
    codes = {x['code'] for x in er['examples']}
    va_codes = {v['code'] for v in s['valueAddedRates']}
    ex_bad = []
    for p in CALC_PAGES:
        src = read(p)
        ids = set(re.findall(r'\bid="([\w-]+)"', src))
        need = [k for k in must_keys if k in ids]
        for raw in re.findall(r"data-example='([^']+)'", src):
            try:
                exd = json.loads(raw)
            except ValueError:
                ex_bad.append('%s: JSON 오류 %s' % (p, raw)); continue
            miss = [k for k in exd if k not in ids]
            lack = [k for k in need if k not in exd]
            if miss or lack:
                ex_bad.append('%s: 없는 칸 %s / 빠진 선택 %s' % (p, miss, lack))
            if 'preset' in exd and exd['preset'] not in codes:
                ex_bad.append('%s: 업종 코드 %s 없음' % (p, exd['preset']))
            if 'va-rate' in exd and exd['va-rate'] not in va_codes:
                ex_bad.append('%s: 부가가치율 업종 %s 없음' % (p, exd['va-rate']))
    check('예시 버튼: 실제 입력칸·업종/옵션 선택까지 지정', not ex_bad, '; '.join(ex_bad[:6]))
    ui = read('assets/js/ui.js')
    check('예시 버튼: <select> 에 change 이벤트 전달(업종 프리셋 연동)', re.search(r"tagName === 'SELECT'\) el\.dispatchEvent\(new Event\('change'", ui) is not None)
    check('경비율: 업종 선택지 값 = 업종 코드', "'<option value=\"' + esc(x.code)" in read('assets/js/page-expense-rate.js'))
    # 인적용역 입력: 두 페이지 모두 체크박스 + 계산 코어 전달
    ps_bad = []
    for html, js_f in (('income-tax/expense-rate/index.html', 'assets/js/page-expense-rate.js'),
                       ('tax-saving/checklist/index.html', 'assets/js/page-checklist.js')):
        if not re.search(r'<input type="checkbox" id="personal"', read(html)):
            ps_bad.append(html + ' 체크박스 없음')
        if not re.search(r"personalService: \$\('personal'\)\.checked", read(js_f)):
            ps_bad.append(js_f + ' personalService 미전달')
    check('인적용역(940***) 입력: 경비율·체크리스트 페이지 모두 전달', not ps_bad, '; '.join(ps_bad))
    check('인적용역 기장의무 판단 다군(데이터)', er.get('personalServiceBookGroup') == 'da')

    # 3-3) (0003) 모바일 숫자 입력·한 줄 복사 카드·트랭2 관련 도구 위젯
    # 0006: launch-switch 로 관련 도구(2~5호)가 전부 공개되면 '배포 전 숨김'(data-hide-predeploy hidden)을 뗀다
    _w = read('assets/related/related-tools.js') if os.path.exists(os.path.join(ROOT, 'assets', 'related', 'related-tools.js')) else ''
    _wm = re.search(r"var DATA = (\{.*?\n  \});", _w, re.S)
    _wd = json.loads(_wm.group(1)) if _wm else {'tools': []}
    _seg = next((t for t in _wd['tools'] if t.get('id') == 'segeumsem'), {})
    rel_all_live = bool(_seg.get('related')) and all(any(t.get('id') == r and t.get('status') == 'live' for t in _wd['tools']) for r in _seg.get('related', []))
    num_bad, line_bad, rel_bad = [], [], []
    for p in CALC_PAGES:
        src = read(p)
        if 'type="number"' in src:
            num_bad.append(p + ' type=number 남음')
        nums = re.findall(r'<input type="text"[^>]*\bdata-num="[^"]*"[^>]*>', src)
        if not nums:
            num_bad.append(p + ' 숫자칸 없음')
        for tag in nums:
            if not re.search(r'\binputmode="(numeric|decimal)"', tag) or not re.search(r'\benterkeyhint="(next|done)"', tag) \
                    or not re.search(r'\bdata-num="(won|dec|int)"', tag):
                num_bad.append('%s %s' % (p, re.search(r'id="([\w-]+)"', tag).group(1)))
        if nums and ('enterkeyhint="done"' not in nums[-1] or sum('enterkeyhint="done"' in t for t in nums) != 1):
            num_bad.append(p + ' 마지막 칸만 done 이 아님')
        if not re.search(r'<p class="copy-line" id="copy-line"', src) or not re.search(r'id="copy-line-btn" data-copy="#copy-line" disabled', src):
            line_bad.append(p)
        page_js = re.findall(r'<script src="[^"]*assets/js/(page-[\w-]+)\.js"', src)
        if not page_js or 'UI.setLine(' not in read('assets/js/%s.js' % page_js[0]):
            line_bad.append(p + ' setLine 없음')
        sec = re.search(r'<section\b[^>]*\bdata-related-tools\b[^>]*>([\s\S]*?)</section>', src)
        open_tag = sec.group(0).split('>', 1)[0] if sec else ''
        hide_ok = ('data-hide-predeploy' not in open_tag and ' hidden' not in open_tag) if rel_all_live \
            else ('data-hide-predeploy' in open_tag and ' hidden' in open_tag)
        if not sec or 'data-current="segeumsem"' not in open_tag or not hide_ok or 'href=' in sec.group(1):
            rel_bad.append(p + ' 칸')
        if not re.search(r'<script src="[^"]*assets/related/related-tools\.js" defer></script>', src) or \
                not re.search(r'<link rel="stylesheet" href="[^"]*assets/related/related-tools\.css">', src):
            rel_bad.append(p + ' 스크립트·스타일')
    check('계산기 숫자칸: text·inputmode·enterkeyhint·data-num', not num_bad, '; '.join(num_bad[:6]))
    check('결과 한 줄 복사 카드: 계산기 8개 + UI.setLine', not line_bad, '; '.join(line_bad))
    check('UI: 숫자 입력 정리(parseNum·groupDigits)·한 줄 카드(setLine) 공개', all(re.search(r'\b' + k + r': ' + k + r'\b', ui) for k in ('parseNum', 'groupDigits', 'setLine')))
    widget = os.path.join(ROOT, 'assets', 'related', 'related-tools.js')
    wsrc = open(widget, encoding='utf-8').read() if os.path.exists(widget) else ''
    hub = re.search(r'"hub": \{[^}]*\}', wsrc)
    check('트랭2 관련 도구 위젯: 계산기 8개(segeumsem·배포 전 숨김·정적 링크 없음)', not rel_bad and os.path.exists(widget), '; '.join(rel_bad))
    check('트랭2 위젯: 허브 url 빈 값(배포 때 확정)·innerHTML 미사용', hub is not None and re.search(r'"url": (null|"https://[^"]+/")', hub.group(0)) is not None and 'innerHTML' not in wsrc)  # 0006: 공개 뒤에는 허브 https 주소
    check('트랭2 위젯: 허브 0004 사본(1~5호, 4·5호 포함)', all('"%s"' % k in wsrc for k in ('segeumsem', 'import-margin-calc', 'label-quote-tools', 'food-cost-calc', 'delivery-margin-calc')))
    wdm = re.search(r"var DATA = (\{.*?\n  \});", wsrc, re.S)
    wdata = json.loads(wdm.group(1)) if wdm else {'tools': []}
    seg = next((t for t in wdata['tools'] if t.get('id') == 'segeumsem'), {})
    check('트랭2 위젯: 허브 0005 사본(세금셈 관련 목록 = 2·3·5·4호)', seg.get('related') == ['import-margin-calc', 'label-quote-tools', 'delivery-margin-calc', 'food-cost-calc'], str(seg.get('related')))

    # 3-9) 0007 1장 보고서(인쇄·PDF)·보고용 텍스트: 계산기 8쪽에만, 폼 바로 뒤 칸 + CSS + page-*.js 다음 스크립트
    rep_bad = []
    for p in CALC_PAGES:
        src = read(p)
        pre = re.search(r'<link rel="stylesheet" href="([^"]*)assets/related/related-tools\.css">', src)
        pre = pre.group(1) if pre else '?'
        seq = re.findall(r'<script src="([^"]+)"', src)
        pi = [i for i, s in enumerate(seq) if re.search(r'assets/js/page-[\w-]+\.js$', s)]
        if src.count('data-print-report') != 1 or src.find('id="report-bar"') < src.find('</form>') or \
                ('<link rel="stylesheet" href="%sassets/report/print-report.css">' % pre) not in src or \
                not pi or seq[pi[0] + 1:pi[0] + 2] != [pre + 'assets/report/print-report.js']:
            rep_bad.append(p)
    rep_leak = [f for f in files if f.endswith('.html') and f not in CALC_PAGES and 'print-report' in read(f)]
    rcss = read('assets/report/print-report.css') if os.path.exists(os.path.join(ROOT, 'assets', 'report', 'print-report.css')) else ''
    check('0007 1장 보고서: 계산기 8쪽 연결(칸·CSS·스크립트 순서), 다른 페이지에는 없음', not rep_bad and not rep_leak, '; '.join(rep_bad + rep_leak))
    check('0007 1장 보고서 CSS: A4 1장(@page)·시트만 인쇄·외부 리소스 없음', '@page { size: A4 portrait; margin: 12mm; }' in rcss and
          'html.pr-ready body > *:not(.pr-sheet)' in rcss and re.search(r'@import|url\(', rcss) is None)
    # 3-10) 0008 CSV(엑셀) 내려받기: UTF-8 BOM·브라우저 안 Blob·임시 주소 해제, 테스트 파일
    rjs = read('assets/report/print-report.js') if os.path.exists(os.path.join(ROOT, 'assets', 'report', 'print-report.js')) else ''
    check('0008 CSV(엑셀) 내려받기: VERSION 0008·BOM·Blob·임시 주소 해제·CSV 버튼, tests/csv-export.test.js', "VERSION = '0008'" in rjs and 'function toCsv(' in rjs and
          "'\\uFEFF'" in rjs and 'revokeObjectURL' in rjs and 'pr-csv' in rjs and os.path.exists(os.path.join(ROOT, 'tests', 'csv-export.test.js')))

    # 4) JS 외부 요청·저장 금지
    js_bad = []
    for f in files:
        if (f.startswith('assets/js/') or f.startswith('assets/related/') or f.startswith('assets/report/')) and f.endswith('.js'):
            src = read(f)
            for pat in (r'\bfetch\s*\(', r'XMLHttpRequest', r'sendBeacon', r'WebSocket', r'localStorage', r'sessionStorage', r'document\.cookie', r'\beval\s*\(', r'new Function'):
                if re.search(pat, src):
                    js_bad.append('%s: %s' % (f, pat))
    check('assets/js·assets/related·assets/report 외부 요청·저장·eval 없음', not js_bad, '; '.join(js_bad))
    core = read('assets/js/calc-core.js')
    check('calc-core.js DOM 의존 없음', not re.search(r'\bdocument\.|\bwindow\.', core.split("factory();", 1)[-1]))
    for fn in ('vatTypeCompare', 'expenseRateEstimate', 'taxChecklist'):
        check('calc-core.js 공개 함수 ' + fn, re.search(r'\b' + fn + r': ' + fn + r'\b', core) is not None)

    # 5) 사이트맵
    sm = read('sitemap.xml')
    miss = [p for p in CALC_PAGES if ('/' + p.replace('index.html', '') + '</loc>') not in sm]  # 0006: 공개 주소(도메인·경로)와 무관하게
    check('sitemap 에 계산기 페이지 전부', not miss, ', '.join(miss))

    # 5-1) 공개 대비 정비(0005): OG·트위터 카드·sitemap·robots·ads.txt·하단 문의 자리표시·연락처/광고 코드 없음
    def meta_of(src, key):
        mm = re.search(r'<meta\s+(?:name|property)="%s"\s+content="([^"]*)"' % re.escape(key), src)
        return mm.group(1) if mm else None
    og_bad, foot_bad, contact_bad, canon_urls = [], [], [], []
    for h in htmls:
        src = read(h)
        canon = re.search(r'<link rel="canonical" href="([^"]+)">', src)
        title = re.search(r'<title>([^<]+)</title>', src)
        want_type = 'article' if re.match(r'guides/(?!index\.html$)[\w-]+\.html$', h) else 'website'
        if canon:
            canon_urls.append(canon.group(1))
        if not (canon and title and meta_of(src, 'og:url') == canon.group(1) and meta_of(src, 'og:title') == title.group(1).replace('"', '&quot;')
                and meta_of(src, 'og:description') == meta_of(src, 'description') and meta_of(src, 'og:type') == want_type
                and meta_of(src, 'og:site_name') == '세금셈' and meta_of(src, 'og:locale') == 'ko_KR' and meta_of(src, 'twitter:card') == 'summary'):
            og_bad.append(h)
        foot = re.search(r'<footer class="site-footer">([\s\S]*?)</footer>', src)
        if not foot or 'privacy.html">개인정보처리방침</a>' not in foot.group(1) or 'terms.html">이용약관</a>' not in foot.group(1) \
                or '<span class="contact">문의: haha4749@gmail.com · GitHub Issues: https://github.com/haha4749-pixel/track2-hub/issues</span>' not in foot.group(1):
            foot_bad.append(h)
        if any(e != 'haha4749@gmail.com' for e in re.findall(r'[\w.+-]+@[\w-]+\.[\w.]+', src)) or re.search(r'\b0\d{1,2}-\d{3,4}-\d{4}\b', src) or 'mailto:' in src or 'tel:' in src \
                or re.search(r'adsbygoogle|ca-pub-|pagead2\.googlesyndication|googletagmanager|gtag\(|data-ad-client', src, re.I):
            contact_bad.append(h)
    check('OG·트위터 카드: 모든 HTML(og:url = canonical, og:title/description = title/description, 가이드 글 article)', not og_bad, ', '.join(og_bad))
    check('하단: 개인정보처리방침·이용약관·문의 창구(모든 HTML)', not foot_bad, ', '.join(foot_bad))
    check('정한 문의 창구 외 연락처(이메일·전화)·실제 광고/추적 코드 없음(모든 HTML)', not contact_bad, ', '.join(contact_bad))
    check('privacy.html 8항 문의 창구', '운영자 문의 창구: haha4749@gmail.com · GitHub Issues(https://github.com/haha4749-pixel/track2-hub/issues)' in read('privacy.html'))
    sm_locs = re.findall(r'<loc>([^<]+)</loc>', sm)
    check('sitemap = canonical 주소 전부(누락·중복·여분 없음)', sorted(sm_locs) == sorted(set(canon_urls)) and len(sm_locs) == len(set(sm_locs)) == len(htmls),
          '사이트맵 %d / canonical %d / HTML %d' % (len(sm_locs), len(set(canon_urls)), len(htmls)))
    rb = read('robots.txt')
    sm_line = re.search(r'^Sitemap: (\S+)$', rb, re.M)
    check('robots.txt: 전체 허용·Sitemap 줄 = 사이트맵 주소', re.search(r'^User-agent: \*$', rb, re.M) and re.search(r'^Allow: /$', rb, re.M)
          and sm_line and sm_locs and sm_line.group(1) == sm_locs[0].rstrip('/') + '/sitemap.xml')
    ads = read('ads.txt').split('\n')
    check('ads.txt: 승인 전 주석만(게시자 ID 없음)', all((not l.strip()) or l.startswith('#') for l in ads) and not any(re.search(r'pub-\d', l) for l in ads))

    # 5-2) (0009) JSON-LD: 모든 HTML 에서 JSON 으로 읽힘, 계산기 8쪽·첫 화면 url = canonical, 화면 FAQ 가 있는 계산기는 FAQPage = FAQ 글자,
    #       format-detection, 계산기 8쪽 테크노트 실무 가이드 슬롯(technotehq.com 글만, 추적 파라미터 없음)
    import html as _html
    def _plain(s):
        return re.sub(r'\s+', ' ', _html.unescape(re.sub(r'<[^>]+>', '', s))).strip()
    ld_bad, faq_bad, tn_bad, fd_bad = [], [], [], []
    for h in htmls:
        src = read(h)
        for blk in re.findall(r'<script type="application/ld\+json">([\s\S]*?)</script>', src):
            try:
                json.loads(blk)
            except ValueError:
                ld_bad.append(h)
    for p in CALC_PAGES + ['index.html']:
        src = read(p)
        canon = re.search(r'<link rel="canonical" href="([^"]+)">', src)
        blk = re.findall(r'<script type="application/ld\+json">([\s\S]*?)</script>', src)
        try:
            ld = json.loads(blk[0]) if len(blk) == 1 else {}
        except ValueError:
            ld = {}
        nodes = ld.get('@graph', [ld])
        main_node = next((n for n in nodes if n.get('@type') in ('SoftwareApplication', 'WebSite')), {})
        if not canon or main_node.get('url') != canon.group(1):
            ld_bad.append(p + '(url)')
        if meta_of(src, 'format-detection') != 'telephone=no':
            fd_bad.append(p)
        if p == 'index.html':
            continue
        fst = src.find('<div class="faq">')
        fsec = src[fst:src.find('\n    </div>\n', fst)] if fst >= 0 else ''  # FAQ 칸(들여쓰기 4칸 </div> 까지)
        vis = [(_plain(q), _plain(a)) for q, a in re.findall(r'<details>\s*<summary>([\s\S]*?)</summary>([\s\S]*?)</details>', fsec)]
        fq = next((n for n in nodes if n.get('@type') == 'FAQPage'), None)
        if '<div class="faq">' in src:
            got = [(e['name'], e['acceptedAnswer']['text']) for e in (fq or {}).get('mainEntity', [])]
            if len(got) < 3 or got != vis:
                faq_bad.append(p)
        elif fq is not None:
            faq_bad.append(p + '(화면 FAQ 없음)')
        tn = re.findall(r'<!-- BEGIN:TECHNOTE [^>]*-->([\s\S]*?)<!-- END:TECHNOTE -->', src)
        links = re.findall(r'<a href="([^"]+)"', tn[0]) if len(tn) == 1 else []
        if len(tn) != 1 or 'data-technote-slot="segeumsem"' not in tn[0] or not (2 <= len(links) <= 4) \
                or not all(re.fullmatch(r'https://technotehq\.com/posts/[a-z0-9-]+\.html', u) for u in links) or re.search(r'target=|utm_', tn[0]):
            tn_bad.append(p)
    check('0009 JSON-LD: 모든 HTML 에서 JSON 으로 읽힘, 계산기 8쪽·첫 화면 url = canonical', not ld_bad, ', '.join(ld_bad))
    check('0009 FAQPage: 화면 FAQ 가 있는 계산기만, 질문·답 = 화면 글자', not faq_bad, ', '.join(faq_bad))
    check('0009 format-detection telephone=no(계산기 8쪽·첫 화면)', not fd_bad, ', '.join(fd_bad))
    check('0009 테크노트 실무 가이드 슬롯(계산기 8쪽, technotehq.com 글만·추적 없음)', not tn_bad, ', '.join(tn_bad))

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
