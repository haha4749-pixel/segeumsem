#!/usr/bin/env python3
"""세금셈 계산 대조 테스트 (외부 패키지·외부 통신 없음)

1) 손으로 계산한 기대값(GOLDEN)과 파이썬 참조 구현을 대조합니다.
2) node 가 있으면 assets/js/calc-core.js 를 실제로 실행해 같은 기대값·격자 입력에서
   파이썬 참조 구현과 원 단위까지 같은지 대조합니다. node 가 없으면 그 부분은 SKIP.
3) 경비율 페이지 예시 버튼(data-example)이 가리키는 업종·값으로 계산해 GOLDEN 과 맞는지 확인합니다.
4) node 가 있으면 tests/pages.test.js(실제 HTML·화면 JS 배선 테스트)도 실행해 집계합니다.

실행: python tests/run_tests.py        (저장소 루트 또는 아무 위치에서)
종료 코드: 실패 0건이면 0, 아니면 1
"""
import json
import math
import re
import os
import shutil
import subprocess
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = json.load(open(os.path.join(ROOT, 'data', 'tax-rates-2026.json'), encoding='utf-8'))
EPS = 1e-6

# ---------------------------------------------------------------- 참조 구현
# calc-core.js 와 같은 연산 순서로 씁니다(부동소수 결과가 같아야 원 단위가 일치).

def nz(v):
    try:
        n = float(v)
    except (TypeError, ValueError):
        return 0
    return n if math.isfinite(n) and n > 0 else 0


def won(x):
    if not math.isfinite(x):
        return 0
    return math.floor(x + EPS)


def clamp(v, lo, hi):
    return min(max(v, lo), hi)


def js_round(x):
    return math.floor(x + 0.5)


def card_rule(year, d=DATA):
    y = int(year or d['meta']['effectiveYear'])
    picked = d['vat']['cardCredit'][0]
    for r in d['vat']['cardCredit']:
        if int(str(r['from'])[:4]) <= y:
            picked = r
    return picked


def card_credit(card_sales, year, d=DATA):
    rule = card_rule(year, d)
    raw = won(nz(card_sales) * rule['rate'])
    return min(raw, rule['cap'])


def vat_from_gross(g, d=DATA):
    r = d['vat']['rate']
    g = nz(g)
    tax = won((g * r) / (1 + r))
    return g, tax


def vat_from_net(n, d=DATA):
    r = d['vat']['rate']
    n = nz(n)
    return n, won(n * r)


def general_vat(inp, d=DATA):
    year = inp.get('year') or d['meta']['effectiveYear']
    sale_tax = (vat_from_gross if inp.get('mode') == 'gross' else vat_from_net)(inp.get('amount'), d)[1]
    pur_tax = (vat_from_gross if inp.get('purchaseMode') == 'gross' else vat_from_net)(inp.get('purchaseAmount'), d)[1]
    etax_count = max(0, js_round(float(inp.get('etaxCount') or 0)))
    before = sale_tax - pur_tax
    card = card_credit(inp.get('cardSales'), year, d)
    refund = -before if before < 0 else 0
    payable = 0
    if before > 0:
        card_applied = min(card, before)
        remain = before - card_applied
        s = d['vat']['simplified']
        etax_applied = min(etax_count * s['etaxCreditPerCount'], s['etaxCreditCap'], remain)
        payable = before - card_applied - etax_applied
    return {'payable': payable, 'refund': refund, 'outputTax': sale_tax, 'inputTax': pur_tax}


def simplified_vat(inp, d=DATA):
    cfg = d['vat']['simplified']
    year = inp.get('year') or d['meta']['effectiveYear']
    supply = nz(inp.get('supply'))
    va = float(inp.get('valueAddedRate') or 0)
    if not va > 0:
        va = cfg['valueAddedRates'][0]['rate']
    va = clamp(va, 0.05, 0.5)
    purchase = nz(inp.get('purchaseSupply'))
    card_sales = nz(inp.get('cardSales'))
    etax_count = max(0, js_round(float(inp.get('etaxCount') or 0)))
    output = won(supply * va * d['vat']['rate'])
    pc = won(purchase * cfg['purchaseCreditRate'])
    cc = card_credit(card_sales, year, d)
    ec = min(etax_count * cfg['etaxCreditPerCount'], cfg['etaxCreditCap'])
    credit = pc + cc + ec
    exempt = 0 < supply < cfg['exemptionThreshold']
    payable = 0 if exempt else max(0, output - credit)
    gen = general_vat({'mode': 'gross', 'amount': supply, 'purchaseMode': 'gross', 'purchaseAmount': purchase,
                       'cardSales': card_sales, 'etaxCount': etax_count, 'year': year}, d)
    return {'payable': payable, 'outputTax': output, 'exempt': exempt, 'general': gen, 'valueAddedRate': va,
            'cardSales': card_sales}


def general_net(g):
    return g['payable'] - g['refund']


def break_even(supply, va, card_sales, etax, year, d=DATA):
    supply = nz(supply)
    if not supply:
        return None

    def cmp(p):
        s = simplified_vat({'supply': supply, 'valueAddedRate': va, 'purchaseSupply': p, 'cardSales': card_sales,
                            'etaxCount': etax, 'year': year}, d)
        return general_net(s['general']) <= s['payable']

    if cmp(0):
        return 0
    hi = supply * 2
    if not cmp(hi):
        return None
    lo = 0
    while hi - lo > 1:
        mid = math.floor((lo + hi) / 2)
        if cmp(mid):
            hi = mid
        else:
            lo = mid
    return hi


def vat_type_compare(inp, d=DATA):
    cfg = d['vat']['simplified']
    vc = d['vatCompare']
    year = inp.get('year') or d['meta']['effectiveYear']
    supply = nz(inp.get('supply'))
    pr = clamp(float(inp.get('purchaseRatio') or 0), 0, 2)
    cr = clamp(float(inp.get('cardRatio') or 0), 0, 1)
    etax = max(0, js_round(float(inp.get('etaxCount') or 0)))
    va = float(inp.get('valueAddedRate') or 0) or cfg['valueAddedRates'][0]['rate']

    def run(s):
        return simplified_vat({'supply': s, 'valueAddedRate': va, 'purchaseSupply': won(s * pr),
                               'cardSales': won(s * cr), 'etaxCount': etax, 'year': year}, d)

    main = run(supply)
    be = break_even(supply, main['valueAddedRate'], main['cardSales'], etax, year, d)
    if not supply:
        status = 'empty'
    elif supply < cfg['exemptionThreshold']:
        status = 'exempt'
    elif supply < cfg['generalConversionThreshold']:
        status = 'simplified-invoice'
    else:
        status = 'general'
    sweep = []
    for lv in vc['sweepLevels']:
        r = run(lv)
        sweep.append([lv, r['payable'], general_net(r['general'])])
    g = general_net(main['general'])
    return {'simplifiedPayable': main['payable'], 'generalNet': g, 'diff': g - main['payable'], 'status': status,
            'breakEvenPurchase': be, 'invoiceIssuer': supply >= vc['invoiceThreshold'],
            'nextTypeGeneral': supply >= cfg['generalConversionThreshold'], 'sweep': sweep}


def bracket_of(base, d=DATA):
    for b in d['incomeTax']['brackets']:
        if b['upTo'] is None or base <= b['upTo']:
            return b
    return d['incomeTax']['brackets'][-1]


def yy_limit(income, d=DATA):
    income = nz(income)
    for l in d['saving']['yellowUmbrella']['limits']:
        if l['maxIncome'] is None or income <= l['maxIncome']:
            return l['limit']
    return d['saving']['yellowUmbrella']['limits'][-1]['limit']


def child_credit(n, d=DATA):
    c = d['incomeTax']['childTaxCredit']
    n = max(0, js_round(float(n or 0)))
    if n <= 0:
        return 0
    if n == 1:
        return c['one']
    if n == 2:
        return c['two']
    return c['threePlusBase'] + (n - 2) * c['threePlusPerExtra']


def income_tax_detail(p, d=DATA):
    income = nz(p.get('incomeAmount'))
    deps = max(1, js_round(float(p.get('dependents') or 1)))
    personal = d['incomeTax']['personalDeductionPerPerson'] * deps
    yy = min(nz(p.get('yellowUmbrella')), yy_limit(income, d))
    base = max(0, income - personal - yy)
    b = bracket_of(base, d)
    calc = max(0, won(base * b['rate'] - b['progressiveDeduction']))
    pc = d['saving']['pensionAccount']
    pc_base = min(nz(p.get('pensionAccount')), pc['limit'])
    pc_rate = pc['rateLowIncome'] if income <= pc['lowIncomeThreshold'] else pc['rateHighIncome']
    pc_credit = won(pc_base * pc_rate)
    std = d['incomeTax']['standardTaxCredit'] if income > 0 else 0
    credits = std + child_credit(p.get('children'), d) + pc_credit
    determined = max(0, calc - credits)
    local = won(determined * d['incomeTax']['localTaxRate'])
    return {'taxBase': base, 'calculatedTax': calc, 'determinedTax': determined, 'localTax': local,
            'total': determined + local}


def group_of(code, d=DATA):
    for g in d['expenseRate']['groups']:
        if g['code'] == code:
            return g
    return d['expenseRate']['groups'][-1]


def simple_rate_income(rev, rates, d=DATA):
    er = d['expenseRate']
    rev = nz(rev)
    base = clamp(float(rates.get('simpleBase') or 0), 0, 1)
    if rates.get('personalService') and float(rates.get('simpleExcess') or 0) > 0:
        ex = clamp(float(rates['simpleExcess']), 0, 1)
        p1 = min(rev, er['personalServiceSplit'])
        p2 = max(0, rev - er['personalServiceSplit'])
        e1 = won(p1 * base)
        e2 = won(p2 * ex)
        return rev - e1 - e2
    return rev - won(rev * base)


def expense_rate_estimate(inp, d=DATA):
    er = d['expenseRate']
    bk = d['bookkeeping']
    rev = nz(inp.get('revenue'))
    prev = nz(inp.get('prevRevenue'))
    is_new = bool(inp.get('isNew'))
    personal = bool(inp.get('personalService'))
    # 인적용역(940***)은 기장의무 판단 시 다군 고정
    g = group_of(er['personalServiceBookGroup'] if personal else inp.get('group'), d)
    rates = {'simpleBase': inp.get('simpleBase'), 'simpleExcess': inp.get('simpleExcess'), 'personalService': personal}
    std_rate = clamp(float(inp.get('standard') or 0), 0, 1)
    major = nz(inp.get('majorExpenses'))
    simple_limit = er['personalServiceSimpleRateLimit'] if personal else g['simpleRateLimit']
    double = False if is_new else prev >= g['doubleEntryThreshold']
    if rev >= g['doubleEntryThreshold']:
        method = 'standard'
    elif is_new:
        method = 'simple'
    else:
        method = 'simple' if prev < simple_limit else 'standard'
    simple = simple_rate_income(rev, rates, d)
    factor = er['doubleEntryStandardFactor'] if double else 1
    std_exp = won(rev * std_rate * factor)
    std_raw = max(0, rev - min(rev, major + std_exp))
    mult = er['multiplier']['doubleEntry'] if double else er['multiplier']['simpleBook']
    cap = won(simple * mult)
    std_income = min(std_raw, cap)
    income = simple if method == 'simple' else std_income
    det = income_tax_detail({'incomeAmount': income, 'dependents': inp.get('dependents'),
                             'children': inp.get('children'), 'yellowUmbrella': inp.get('yellowUmbrella'),
                             'pensionAccount': inp.get('pensionAccount')}, d)
    small = is_new or prev < bk['smallBusinessThreshold']
    penalty = 0
    ptype = 'none'
    if double:
        ptype = 'double-entry-no-filing'
    elif not small:
        ptype = 'no-book'
        penalty = won(det['calculatedTax'] * bk['noBookPenaltyRate'])
    return {'method': method, 'bookType': 'double' if double else 'simple', 'simpleIncome': simple,
            'standardRaw': std_raw, 'cap': cap, 'income': income, 'total': det['total'],
            'calculatedTax': det['calculatedTax'], 'noBookPenalty': penalty, 'noBookPenaltyType': ptype}


def checklist_amounts(inp, d=DATA):
    bk = d['bookkeeping']
    income = nz(inp.get('incomeAmount'))
    prev = nz(inp.get('prevRevenue'))
    is_new = bool(inp.get('isNew'))
    personal = bool(inp.get('personalService'))
    g = group_of(d['expenseRate']['personalServiceBookGroup'] if personal else inp.get('group'), d)
    book = inp.get('bookkeeping') or 'none'
    yy = nz(inp.get('yellowUmbrella'))
    pc = nz(inp.get('pensionAccount'))

    def det(y, p):
        return income_tax_detail({'incomeAmount': income, 'dependents': inp.get('dependents'),
                                  'children': inp.get('children'), 'yellowUmbrella': y, 'pensionAccount': p}, d)

    now = det(yy, pc)
    out = {}
    lim = yy_limit(income, d)
    if not inp.get('rentalOnly') and yy < lim:
        out['yellow-umbrella'] = now['total'] - det(lim, pc)['total']
    pl = d['saving']['pensionAccount']['limit']
    if pc < pl:
        out['pension'] = now['total'] - det(yy, pl)['total']
    duty = (not is_new) and prev >= g['doubleEntryThreshold']
    if not duty:
        out['bookkeeping'] = min(won(now['calculatedTax'] * bk['creditRate']), bk['creditCap'])
    if nz(inp.get('cardSales')):
        out['card-credit'] = card_credit(inp.get('cardSales'), inp.get('year') or d['meta']['effectiveYear'], d)
    return out


# 체크리스트의 판정 2개: 복식부기의무자 여부, 장부 없을 때 경비율 방법(simple/standard)
def checklist_flags(inp, d=DATA):
    er = d['expenseRate']
    rev = nz(inp.get('revenue'))
    prev = nz(inp.get('prevRevenue'))
    is_new = bool(inp.get('isNew'))
    personal = bool(inp.get('personalService'))
    g = group_of(er['personalServiceBookGroup'] if personal else inp.get('group'), d)
    lim = er['personalServiceSimpleRateLimit'] if personal else g['simpleRateLimit']
    simple_ok = rev < g['doubleEntryThreshold'] if is_new else (prev < lim and rev < g['doubleEntryThreshold'])
    return {'doubleEntryDuty': (not is_new) and prev >= g['doubleEntryThreshold'],
            'expenseMethod': 'simple' if simple_ok else 'standard'}


# ---------------------------------------------------------------- 손계산 기대값
E = {r['code']: r for r in DATA['expenseRate']['examples']}


def ex(code, **kw):
    r = E[code]
    base = {'group': r['group'], 'personalService': r['personalService'], 'simpleBase': r['simpleBase'],
            'simpleExcess': r['simpleExcess'], 'standard': r['standard']}
    base.update(kw)
    return base


GOLDEN = [
    # 국세청 경비율 고시 계산례: 서적외판원(940908) 수입 4,500만원 → {4,000만−4,000만×75%}+{500만−500만×65%} = 1,175만원
    ('expenseRateEstimate', ex('940908', revenue=45000000, prevRevenue=30000000),
     {'method': 'simple', 'income': 11750000, 'total': 599500, 'noBookPenalty': 0}),
    # 940926 수입 6,000만, 직전 5,000만(≥3,600만) → 기준경비율. 6,000만−500만−6,000만×20.9%(1,254만)=4,246만
    #   한도: 단순 소득 (4,000만×35.6% + 2,000만×49.8%) = 1,424만+996만 = 2,420만 × 2.8 = 6,776만 → 4,246만 유지
    #   과표 4,096만 ×15% −126만 = 488.4만, −7만 = 481.4만, 지방세 48.14만 → 529.54만. 무기장가산세 488.4만×20% = 97.68만
    ('expenseRateEstimate', ex('940926', revenue=60000000, prevRevenue=50000000, majorExpenses=5000000),
     {'method': 'standard', 'bookType': 'simple', 'income': 42460000, 'calculatedTax': 4884000, 'total': 5295400,
      'noBookPenalty': 976800}),
    # 940918 퀵서비스 6,000만, 주요경비 0 → 기준 4,812만 > 단순 1,400만×2.8 = 3,920만 → 배율 한도 3,920만
    ('expenseRateEstimate', ex('940918', revenue=60000000, prevRevenue=50000000),
     {'method': 'standard', 'standardRaw': 48120000, 'cap': 39200000, 'income': 39200000, 'total': 4757500}),
    # 신규 940909 7,000만(<7,500만) → 단순: 4,000만×35.9% + 3,000만×50.3% = 1,436만+1,509만 = 2,945만
    ('expenseRateEstimate', ex('940909', revenue=70000000, isNew=True),
     {'method': 'simple', 'income': 29450000, 'noBookPenalty': 0}),
    # 신규 8,000만(≥7,500만) → 기준경비율, 신규라 소규모(가산세 없음)
    ('expenseRateEstimate', ex('940909', revenue=80000000, isNew=True),
     {'method': 'standard', 'bookType': 'simple', 'noBookPenalty': 0, 'noBookPenaltyType': 'none'}),
    # 직전 8,000만(≥7,500만) 복식부기의무자: 기준경비율 1/2 → 7,000만−1,000만−7,000만×17.4%×0.5(609만)=5,391만
    ('expenseRateEstimate', ex('940909', revenue=70000000, prevRevenue=80000000, majorExpenses=10000000),
     {'method': 'standard', 'bookType': 'double', 'income': 53910000, 'noBookPenaltyType': 'double-entry-no-filing'}),
    # 가군 일반 업종(직접 입력 90%), 직전 5,500만(<6,000만) → 단순 500만
    ('expenseRateEstimate', {'group': 'ga', 'revenue': 50000000, 'prevRevenue': 55000000, 'simpleBase': 0.9},
     {'method': 'simple', 'income': 5000000}),
    # 소매 15%, 6,000만·매입 1/3·카드 2/3 → 간이 90만−10만−52만=28만, 일반 5,454,545−1,818,181−52만=3,116,364
    ('vatTypeCompare', {'supply': 60000000, 'valueAddedRate': 0.15, 'purchaseRatio': 1 / 3, 'cardRatio': 2 / 3,
                        'year': 2026},
     {'simplifiedPayable': 280000, 'generalNet': 3116364, 'diff': 2836364, 'status': 'simplified-invoice',
      'breakEvenPurchase': 53015864, 'invoiceIssuer': True, 'nextTypeGeneral': False}),
    ('vatTypeCompare', {'supply': 60000000, 'valueAddedRate': 0.15, 'purchaseRatio': 1 / 3, 'cardRatio': 2 / 3,
                        'year': 2027},
     {'simplifiedPayable': 280000, 'generalNet': 3116364}),
    # 2028년: 카드 1%·500만 → 90만−10만−40만 = 40만
    ('vatTypeCompare', {'supply': 60000000, 'valueAddedRate': 0.15, 'purchaseRatio': 1 / 3, 'cardRatio': 2 / 3,
                        'year': 2028},
     {'simplifiedPayable': 400000}),
    ('vatTypeCompare', {'supply': 47000000, 'valueAddedRate': 0.15, 'purchaseRatio': 0.2, 'cardRatio': 0.5},
     {'simplifiedPayable': 0, 'status': 'exempt', 'invoiceIssuer': False}),
    ('vatTypeCompare', {'supply': 104000000, 'valueAddedRate': 0.3}, {'status': 'general', 'nextTypeGeneral': True}),
    # 전문서비스 40%, 매입·카드 0 → 간이 240만, 일반 5,454,545
    ('vatTypeCompare', {'supply': 60000000, 'valueAddedRate': 0.4},
     {'simplifiedPayable': 2400000, 'generalNet': 5454545}),
    # 체크리스트: 소득 3,000만·노란우산 100만 → 한도 600만까지 500만×16.5% = 82.5만, 연금 900만×16.5% = 148.5만,
    #   산출세액(과표 2,750만) 286.5만×20% = 57.3만 기장세액공제, 카드 1,000만×1.3% = 13만
    ('taxChecklist', {'incomeAmount': 30000000, 'revenue': 60000000, 'prevRevenue': 55000000, 'group': 'da',
                      'bookkeeping': 'none', 'yellowUmbrella': 1000000, 'cardSales': 10000000},
     {'amounts': {'yellow-umbrella': 825000, 'pension': 1485000, 'bookkeeping': 573000, 'card-credit': 130000},
      'potentialSaving': 2883000}),
    # 기존 기능 회귀: 3.3% 100만원 → 33,000원 원천징수
    ('freelance33', {'gross': 1000000, 'count': 1}, {'withheld': 33000, 'net': 967000}),
    ('incomeTaxOf', 14000000, {'tax': 840000}),
    ('incomeTaxOf', 50000000, {'tax': 6240000}),
    ('incomeTaxOf', 88000000, {'tax': 15360000}),
    ('incomeTaxOf', 150000000, {'tax': 37060000}),
    # [재제출 v2 회귀] 체크리스트 인적용역: 직전 3,000만원(<3,600만원) 프리랜서 → 단순경비율 (검수 반려 ①의 재현 입력)
    ('taxChecklist', {'incomeAmount': 20000000, 'revenue': 35000000, 'prevRevenue': 30000000, 'isNew': False, 'group': 'da',
                      'bookkeeping': 'none', 'personalService': True},
     {'expenseMethod': 'simple', 'doubleEntryDuty': False}),
    # 같은 입력, 인적용역 아님(다군 2,400만원 기준) → 기준경비율
    ('taxChecklist', {'incomeAmount': 20000000, 'revenue': 35000000, 'prevRevenue': 30000000, 'isNew': False, 'group': 'da',
                      'bookkeeping': 'none', 'personalService': False},
     {'expenseMethod': 'standard', 'doubleEntryDuty': False}),
    # 나군을 골랐어도 인적용역이면 기장의무는 다군(7,500만원) → 직전 8,000만원은 복식부기의무자
    ('taxChecklist', {'incomeAmount': 30000000, 'revenue': 60000000, 'prevRevenue': 80000000, 'group': 'na',
                      'bookkeeping': 'none', 'personalService': True},
     {'expenseMethod': 'standard', 'doubleEntryDuty': True}),
    # 인적용역 아닌 나군(복식부기 기준 1억 5,000만원) → 직전 8,000만원은 간편장부대상자
    ('taxChecklist', {'incomeAmount': 30000000, 'revenue': 60000000, 'prevRevenue': 80000000, 'group': 'na',
                      'bookkeeping': 'none', 'personalService': False},
     {'expenseMethod': 'standard', 'doubleEntryDuty': False}),
    # 경비율 추정도 같은 규칙: 940909 를 나군으로 바꿔도 인적용역이면 직전 8,000만원 → 복식부기의무자(기준경비율 1/2)
    ('expenseRateEstimate', ex('940909', group='na', revenue=70000000, prevRevenue=80000000, majorExpenses=10000000),
     {'method': 'standard', 'bookType': 'double', 'income': 53910000, 'noBookPenaltyType': 'double-entry-no-filing'}),
]

# ---------------------------------------------------------------- 경비율 페이지 예시 버튼 → 계산 입력 (화면과 같은 규칙)
# 버튼 라벨이 가리키는 기대값. 국세청 계산례 = GOLDEN 1번(940908 4,500만원 → 소득금액 1,175만원)
EXAMPLE_WANT = {
    '국세청 계산례': {'method': 'simple', 'income': 11750000},
    '직전 5,000만원': {'method': 'standard', 'income': 42460000},
    # 940909 신규 2,400만원 → 2,400만 − 2,400만×64.1% = 861.6만
    '신규 2,400만원': {'method': 'simple', 'income': 8616000, 'noBookPenalty': 0},
}


# income-tax/expense-rate/index.html 의 data-example 를 읽어 계산 입력으로 바꾼다.
# preset(업종 코드)·is-new 가 빠진 버튼은 이전 화면 상태에 따라 값이 달라지므로 실패로 본다.
def example_cases():
    src = open(os.path.join(ROOT, 'income-tax', 'expense-rate', 'index.html'), encoding='utf-8').read()
    out, bad = [], []
    for raw, label in re.findall(r"data-example='([^']+)'>([^<]+)<", src):
        ex_data = json.loads(raw)
        want = next((w for k, w in EXAMPLE_WANT.items() if label.startswith(k)), None)
        if want is None or ex_data.get('preset') not in E or 'is-new' not in ex_data:
            bad.append(label)
            continue
        is_new = bool(ex_data['is-new'])
        inp = ex(ex_data['preset'], revenue=ex_data.get('revenue', 0), isNew=is_new,
                 prevRevenue=0 if is_new else ex_data.get('prev-revenue', 0), majorExpenses=ex_data.get('major', 0))
        out.append(('expenseRateEstimate', inp, want))
    return out, bad


def py_eval(fn, inp):
    if fn == 'expenseRateEstimate':
        return expense_rate_estimate(inp)
    if fn == 'vatTypeCompare':
        return vat_type_compare(inp)
    if fn == 'taxChecklist':
        a = checklist_amounts(inp)
        keys = ('yellow-umbrella', 'pension') + (() if inp.get('bookkeeping') == 'double' else ('bookkeeping',))
        return dict({'amounts': a, 'potentialSaving': sum(v for k, v in a.items() if k in keys)}, **checklist_flags(inp))
    if fn == 'freelance33':
        it = won(inp['gross'] * DATA['withholding']['businessIncome']['incomeTaxRate'])
        lt = won(it * DATA['withholding']['businessIncome']['localTaxRateOnIncomeTax'])
        return {'withheld': it + lt, 'net': inp['gross'] - it - lt}
    if fn == 'incomeTaxOf':
        b = bracket_of(inp)
        return {'tax': max(0, won(inp * b['rate'] - b['progressiveDeduction']))}
    raise ValueError(fn)


# ---------------------------------------------------------------- node 실행기 (OS 임시 폴더에 실행기를 잠깐 쓰고 지움)
NODE_HARNESS = r"""
const fs = require('fs');
const path = require('path');
const root = process.argv[2];
const data = JSON.parse(fs.readFileSync(path.join(root, 'data', 'tax-rates-2026.json'), 'utf8'));
const T = require(path.join(root, 'assets', 'js', 'calc-core.js'));
const calls = JSON.parse(fs.readFileSync(0, 'utf8'));
const out = calls.map(([fn, inp]) => {
  if (fn === 'expenseRateEstimate') {
    const r = T.expenseRateEstimate(inp, data);
    return { method: r.method, bookType: r.bookType, simpleIncome: r.simple.income, standardRaw: r.standard.raw,
      cap: r.standard.cap, income: r.income, total: r.detail.total, calculatedTax: r.detail.calculatedTax,
      noBookPenalty: r.noBookPenalty, noBookPenaltyType: r.noBookPenaltyType };
  }
  if (fn === 'vatTypeCompare') {
    const r = T.vatTypeCompare(inp, data);
    return { simplifiedPayable: r.simplifiedPayable, generalNet: r.generalNet, diff: r.diff, status: r.status,
      breakEvenPurchase: r.breakEvenPurchase, invoiceIssuer: r.invoiceIssuer, nextTypeGeneral: r.nextTypeGeneral,
      sweep: r.sweep.map(s => [s.supply, s.simplified, s.general]) };
  }
  if (fn === 'taxChecklist') {
    const r = T.taxChecklist(inp, data);
    const amounts = {};
    for (const it of r.items) {
      if (it.amount !== null && ['yellow-umbrella', 'pension', 'bookkeeping', 'card-credit'].includes(it.id)) amounts[it.id] = it.amount;
    }
    const em = r.items.filter(it => it.id === 'expense-method')[0];
    return { amounts, potentialSaving: r.potentialSaving, doubleEntryDuty: r.doubleEntryDuty, expenseMethod: em ? em.method : null };
  }
  if (fn === 'freelance33') { const r = T.freelance33(inp, data); return { withheld: r.perPayment.withheld, net: r.perPayment.net }; }
  if (fn === 'incomeTaxOf') return { tax: T.incomeTaxOf(inp, data).tax };
  throw new Error('unknown ' + fn);
});
process.stdout.write(JSON.stringify(out));
"""


def run_node(calls):
    node = shutil.which('node')
    if not node:
        return None
    fd, harness = tempfile.mkstemp(suffix='.js', prefix='segeumsem-harness-')
    try:
        with os.fdopen(fd, 'w', encoding='utf-8') as f:
            f.write(NODE_HARNESS)
        p = subprocess.run([node, harness, ROOT], input=json.dumps(calls).encode('utf-8'),
                           capture_output=True, timeout=300)
    finally:
        os.remove(harness)
    if p.returncode != 0:
        raise RuntimeError('node 실행 실패: ' + p.stderr.decode('utf-8', 'replace')[:800])
    return json.loads(p.stdout.decode('utf-8'))


def num_eq(a, b):
    if isinstance(a, (int, float)) and isinstance(b, (int, float)) and not isinstance(a, bool) and not isinstance(b, bool):
        return float(a) == float(b)
    if isinstance(a, list) and isinstance(b, list):
        return len(a) == len(b) and all(num_eq(x, y) for x, y in zip(a, b))
    if isinstance(a, dict) and isinstance(b, dict):
        return a.keys() == b.keys() and all(num_eq(a[k], b[k]) for k in a)
    return a == b


def subset_ok(got, want):
    bad = []
    for k, v in want.items():
        if not num_eq(got.get(k), v):
            bad.append('%s: 기대 %r / 실제 %r' % (k, v, got.get(k)))
    return bad


def grid():
    calls = []
    rates = [r['rate'] for r in DATA['vat']['simplified']['valueAddedRates']]
    for s in [0, 10000000, 30000000, 47999999, 48000000, 60000000, 104000000, 150000000]:
        for va in sorted(set(rates)):
            for pr in [0, 0.2, 0.5, 1.0]:
                for cr in [0, 0.5]:
                    for y in [2026, 2027, 2028]:
                        calls.append(['vatTypeCompare', {'supply': s, 'valueAddedRate': va, 'purchaseRatio': pr,
                                                         'cardRatio': cr, 'etaxCount': 30, 'year': y}])
    presets = [ex(c) for c in E] + [{'group': 'ga', 'simpleBase': 0.86, 'standard': 0.096},
                                     {'group': 'na', 'simpleBase': 0.897, 'standard': 0.1},
                                     {'group': 'da', 'simpleBase': 0.7, 'standard': 0.2}]
    for pre in presets:
        for rev in [0, 20000000, 40000000, 45000000, 70000000, 80000000, 200000000, 400000000]:
            for prev in [0, 20000000, 36000000, 50000000, 80000000, 350000000]:
                for new in [False, True]:
                    for major in [0, 10000000]:
                        inp = dict(pre, revenue=rev, prevRevenue=prev, isNew=new, majorExpenses=major,
                                   dependents=2, children=1, yellowUmbrella=3000000, pensionAccount=2000000)
                        calls.append(['expenseRateEstimate', inp])
    # 인적용역 체크 × 업종 구분(가·나·다) — 기장의무는 항상 다군
    for grp in ['ga', 'na', 'da']:
        for rev in [30000000, 70000000, 120000000]:
            for prev in [20000000, 30000000, 40000000, 80000000, 200000000]:
                for new in [False, True]:
                    calls.append(['expenseRateEstimate', ex('940926', group=grp, revenue=rev, prevRevenue=prev, isNew=new,
                                                            majorExpenses=5000000)])
    for income in [0, 12000000, 30000000, 46000000, 90000000, 160000000]:
        for book in ['none', 'simple', 'double']:
            for prev in [0, 50000000, 90000000]:
                for yy in [0, 6000000]:
                    calls.append(['taxChecklist', {'incomeAmount': income, 'revenue': income * 2, 'prevRevenue': prev,
                                                   'group': 'da', 'bookkeeping': book, 'yellowUmbrella': yy,
                                                   'pensionAccount': 3000000, 'cardSales': 20000000}])
    for grp in ['ga', 'na', 'da']:
        for personal in [False, True]:
            for prev in [0, 20000000, 30000000, 36000000, 50000000, 80000000, 160000000]:
                for rev in [35000000, 90000000, 200000000]:
                    for new in [False, True]:
                        calls.append(['taxChecklist', {'incomeAmount': 30000000, 'revenue': rev, 'prevRevenue': prev,
                                                       'isNew': new, 'group': grp, 'bookkeeping': 'none',
                                                       'personalService': personal, 'yellowUmbrella': 1000000}])
    return calls


def main():
    passed = failed = skipped = 0
    fails = []

    # 0) 경비율 예시 버튼 → 업종·옵션까지 지정하는지, 계산 입력 생성
    ex_cases, ex_bad = example_cases()
    if ex_bad or len(ex_cases) < 3:
        failed += 1
        fails.append('[예시 버튼] 업종(preset)·신규(is-new) 미지정 또는 기대값 없음: %s (읽은 버튼 %d개)' % (ex_bad, len(ex_cases)))
    else:
        passed += 1
    golden = GOLDEN + ex_cases

    # 1) 손계산 기대값 ↔ 파이썬 참조
    for fn, inp, want in golden:
        bad = subset_ok(py_eval(fn, inp), want)
        if bad:
            failed += 1
            fails.append('[참조/GOLDEN] %s %r → %s' % (fn, inp, '; '.join(bad)))
        else:
            passed += 1

    # 2) 손익분기 매입액의 정의 확인 (그 금액에서 처음으로 일반과세 ≤ 간이과세)
    for va, pr in [(0.15, 2 / 3), (0.4, 0), (0.3, 0.5)]:
        sup = 60000000
        cs = won(sup * pr)
        be = break_even(sup, va, cs, 0, 2026)
        ok = be is not None
        if ok and be > 0:
            def c(p):
                s = simplified_vat({'supply': sup, 'valueAddedRate': va, 'purchaseSupply': p, 'cardSales': cs, 'year': 2026})
                return general_net(s['general']) <= s['payable']
            ok = c(be) and not c(be - 1)
        if ok:
            passed += 1
        else:
            failed += 1
            fails.append('[손익분기 정의] va=%s card=%s be=%s' % (va, cs, be))

    # 3) node 로 calc-core.js 실행 → GOLDEN·격자 대조
    calls = [[fn, inp] for fn, inp, _ in golden]
    g = grid()
    try:
        js = run_node(calls + g)
    except Exception as e:  # node 오류는 실패로 집계
        js = None
        failed += 1
        fails.append('[node] %s' % e)
    if js is None and not any(f.startswith('[node]') for f in fails):
        skipped += len(calls) + len(g)
        print('SKIP: node 가 없어 calc-core.js 대조 %d건을 건너뜁니다.' % (len(calls) + len(g)))
    elif js is not None:
        for (fn, inp, want), got in zip(golden, js[:len(golden)]):
            bad = subset_ok(got, want)
            if bad:
                failed += 1
                fails.append('[JS/GOLDEN] %s %r → %s' % (fn, inp, '; '.join(bad)))
            else:
                passed += 1
        for (fn, inp), got in zip(g, js[len(golden):]):
            ref = py_eval(fn, inp)
            if fn == 'taxChecklist':
                ref = {'amounts': ref['amounts'], 'potentialSaving': ref['potentialSaving'],
                       'doubleEntryDuty': ref['doubleEntryDuty'], 'expenseMethod': ref['expenseMethod']}
            bad = subset_ok(got, ref)
            if bad:
                failed += 1
                if len(fails) < 30:
                    fails.append('[JS↔참조] %s %r → %s' % (fn, inp, '; '.join(bad[:3])))
            else:
                passed += 1

    # 4) 화면 배선 테스트(tests/pages.test.js) — 실제 HTML·page-*.js 를 가짜 DOM 에서 실행
    node = shutil.which('node')
    pages = os.path.join(ROOT, 'tests', 'pages.test.js')
    if node and os.path.exists(pages):
        p = subprocess.run([node, pages], capture_output=True, timeout=300)
        lines = p.stdout.decode('utf-8', 'replace').splitlines()
        np_ = sum(1 for ln in lines if ln.startswith('PASS '))
        nf = [ln for ln in lines if ln.startswith('FAIL ')]
        passed += np_
        failed += len(nf)
        fails.extend('[화면] ' + ln[5:] for ln in nf)
        if p.returncode != 0 and not nf:
            failed += 1
            fails.append('[화면] pages.test.js 실행 오류: ' + p.stderr.decode('utf-8', 'replace')[:500])
        print('화면 배선 테스트: 통과 %d / 실패 %d' % (np_, len(nf)))
    elif os.path.exists(pages):
        print('SKIP: node 가 없어 화면 배선 테스트를 건너뜁니다.')

    # 5) (0007) 1장 보고서·보고용 텍스트 테스트(tests/print-report.test.js) — 실제 HTML + assets/report/print-report.js
    rep = os.path.join(ROOT, 'tests', 'print-report.test.js')
    if node and os.path.exists(rep):
        p = subprocess.run([node, rep], capture_output=True, timeout=300)
        lines = p.stdout.decode('utf-8', 'replace').splitlines()
        np_ = sum(1 for ln in lines if ln.startswith('PASS '))
        nf = [ln for ln in lines if ln.startswith('FAIL ')]
        passed += np_
        failed += len(nf)
        fails.extend('[보고서] ' + ln[5:] for ln in nf)
        if p.returncode != 0 and not nf:
            failed += 1
            fails.append('[보고서] print-report.test.js 실행 오류: ' + p.stderr.decode('utf-8', 'replace')[:500])
        print('1장 보고서 테스트: 통과 %d / 실패 %d' % (np_, len(nf)))
    elif os.path.exists(rep):
        print('SKIP: node 가 없어 1장 보고서 테스트를 건너뜁니다.')

    # 6) (0008) 계산 결과 CSV(엑셀) 내려받기 테스트(tests/csv-export.test.js) — 실제 HTML + assets/report/print-report.js
    csvt = os.path.join(ROOT, 'tests', 'csv-export.test.js')
    if node and os.path.exists(csvt):
        p = subprocess.run([node, csvt], capture_output=True, timeout=300)
        lines = p.stdout.decode('utf-8', 'replace').splitlines()
        np_ = sum(1 for ln in lines if ln.startswith('PASS '))
        nf = [ln for ln in lines if ln.startswith('FAIL ')]
        passed += np_
        failed += len(nf)
        fails.extend('[CSV] ' + ln[5:] for ln in nf)
        if p.returncode != 0 and not nf:
            failed += 1
            fails.append('[CSV] csv-export.test.js 실행 오류: ' + p.stderr.decode('utf-8', 'replace')[:500])
        print('CSV 내려받기 테스트: 통과 %d / 실패 %d' % (np_, len(nf)))
    elif os.path.exists(csvt):
        print('SKIP: node 가 없어 CSV 내려받기 테스트를 건너뜁니다.')

    # 7) (0009) 검색 노출·JSON-LD·테크노트 슬롯 테스트(tests/seo.test.js) — 실제 HTML
    seot = os.path.join(ROOT, 'tests', 'seo.test.js')
    if node and os.path.exists(seot):
        p = subprocess.run([node, seot], capture_output=True, timeout=300)
        lines = p.stdout.decode('utf-8', 'replace').splitlines()
        np_ = sum(1 for ln in lines if ln.startswith('PASS '))
        nf = [ln for ln in lines if ln.startswith('FAIL ')]
        passed += np_
        failed += len(nf)
        fails.extend('[SEO] ' + ln[5:] for ln in nf)
        if p.returncode != 0 and not nf:
            failed += 1
            fails.append('[SEO] seo.test.js 실행 오류: ' + p.stderr.decode('utf-8', 'replace')[:500])
        print('SEO·JSON-LD·테크노트 테스트: 통과 %d / 실패 %d' % (np_, len(nf)))
    elif os.path.exists(seot):
        print('SKIP: node 가 없어 SEO 테스트를 건너뜁니다.')

    # 8) (0010) 모바일(390px) 레이아웃 테스트(tests/mobile-layout.test.js) — base.css 결과 배지 줄바꿈·viewport
    mobt = os.path.join(ROOT, 'tests', 'mobile-layout.test.js')
    if node and os.path.exists(mobt):
        p = subprocess.run([node, mobt], capture_output=True, timeout=300)
        lines = p.stdout.decode('utf-8', 'replace').splitlines()
        np_ = sum(1 for ln in lines if ln.startswith('PASS '))
        nf = [ln for ln in lines if ln.startswith('FAIL ')]
        passed += np_
        failed += len(nf)
        fails.extend('[모바일] ' + ln[5:] for ln in nf)
        if p.returncode != 0 and not nf:
            failed += 1
            fails.append('[모바일] mobile-layout.test.js 실행 오류: ' + p.stderr.decode('utf-8', 'replace')[:500])
        print('모바일 레이아웃 테스트: 통과 %d / 실패 %d' % (np_, len(nf)))
    elif os.path.exists(mobt):
        print('SKIP: node 가 없어 모바일 레이아웃 테스트를 건너뜁니다.')

    for f in fails:
        print('FAIL', f)
    print('결과: 통과 %d / 실패 %d / 건너뜀 %d' % (passed, failed, skipped))
    return 1 if failed else 0


if __name__ == '__main__':
    sys.exit(main())
