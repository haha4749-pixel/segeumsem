/* 세금셈 — 계산 코어 (순수 함수, DOM 의존 없음)
 * 브라우저에서는 window.TaxCalc, Node/테스트에서는 module.exports 로 노출됩니다.
 * 세율·한도는 코드에 넣지 않고 TAX_DATA(assets/js/tax-data.js, 원본 data/tax-rates-2026.json)에서 읽습니다.
 *
 * 원 단위 처리 원칙: 모든 세액은 원 미만 절사(버림). 공급대가→공급가액은 두 단계로 절사해 계산합니다.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.TaxCalc = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var EPS = 1e-6;

  function nz(v) {
    var n = Number(v);
    return isFinite(n) && n > 0 ? n : 0;
  }
  function won(x) {
    if (!isFinite(x)) return 0;
    return Math.floor(x + EPS);
  }
  function clamp(v, lo, hi) {
    return Math.min(Math.max(v, lo), hi);
  }

  function defaultData() {
    if (typeof globalThis !== 'undefined' && globalThis.TAX_DATA) return globalThis.TAX_DATA;
    return null;
  }
  function requireData(data) {
    var d = data || defaultData();
    if (!d || !d.vat || !d.incomeTax) throw new Error('TAX_DATA_NOT_LOADED');
    return d;
  }

  /* ---------- 공통 규칙 ---------- */

  // 연도별 카드·현금영수증 발행세액공제 규칙 선택 (2026~2027: 1.3%·1,000만 / 2028~: 1%·500만)
  function cardCreditRule(year, data) {
    var d = requireData(data);
    var y = Number(year) || d.meta.effectiveYear;
    var rules = d.vat.cardCredit;
    var picked = rules[0];
    for (var i = 0; i < rules.length; i++) {
      if (Number(String(rules[i].from).slice(0, 4)) <= y) picked = rules[i];
    }
    return picked;
  }

  function vatRate(data) {
    return requireData(data).vat.rate;
  }

  // 공급대가(부가세 포함) → 매출세액 (부가세법 제30조, 원 미만 절사)
  function vatFromGross(gross, data) {
    var r = vatRate(data);
    var g = nz(gross);
    var tax = won((g * r) / (1 + r));
    return { gross: g, tax: tax, net: g - tax };
  }

  // 공급가액 → 매출세액
  function vatFromNet(net, data) {
    var r = vatRate(data);
    var n = nz(net);
    var tax = won(n * r);
    return { net: n, tax: tax, gross: n + tax };
  }

  function cardCreditAmount(cardSales, year, data) {
    var rule = cardCreditRule(year, data);
    var raw = won(nz(cardSales) * rule.rate);
    return {
      rate: rule.rate,
      cap: rule.cap,
      raw: raw,
      amount: Math.min(raw, rule.cap),
      capped: raw > rule.cap,
      label: rule.label,
      basis: rule.basis
    };
  }

  /* ---------- 1) 3.3% 실수령 ---------- */

  function freelance33(input, data) {
    var d = requireData(data);
    var cfg = d.withholding.businessIncome;
    var per = nz(input && input.gross);
    var count = Math.max(1, Math.round(Number(input && input.count) || 1));

    var incomeTaxPer = won(per * cfg.incomeTaxRate);
    var localTaxPer = won(incomeTaxPer * cfg.localTaxRateOnIncomeTax);
    var netPer = per - incomeTaxPer - localTaxPer;

    var totalGross = per * count;
    var totalIncomeTax = incomeTaxPer * count;
    var totalLocalTax = localTaxPer * count;
    var totalNet = netPer * count;

    return {
      count: count,
      perPayment: {
        gross: per,
        incomeTax: incomeTaxPer,
        localTax: localTaxPer,
        withheld: incomeTaxPer + localTaxPer,
        net: netPer,
        rate: per ? (incomeTaxPer + localTaxPer) / per : 0
      },
      annual: {
        gross: totalGross,
        incomeTax: totalIncomeTax,
        localTax: totalLocalTax,
        withheld: totalIncomeTax + totalLocalTax,
        net: totalNet
      },
      basis: cfg.basis
    };
  }

  // 같은 금액을 기타소득(8.8%)으로 받았을 때 비교용
  function otherIncome88(gross, data) {
    var d = requireData(data);
    var cfg = d.withholding.otherIncome;
    var g = nz(gross);
    var income = won(g * (1 - cfg.expenseRate));
    var tax = won(income * cfg.incomeTaxRate);
    var local = won(tax * cfg.localTaxRateOnIncomeTax);
    return {
      gross: g,
      incomeAmount: income,
      incomeTax: tax,
      localTax: local,
      withheld: tax + local,
      net: g - tax - local,
      rate: g ? (tax + local) / g : 0,
      basis: cfg.basis
    };
  }

  /* ---------- 2) 간이과세 부가세 (+ 일반과세 비교) ---------- */

  function simplifiedVAT(input, data) {
    var d = requireData(data);
    var cfg = d.vat.simplified;
    var year = Number(input && input.year) || d.meta.effectiveYear;

    var supply = nz(input && input.supply);
    var vaRate = Number(input && input.valueAddedRate);
    if (!(vaRate > 0)) vaRate = cfg.valueAddedRates[0].rate;
    vaRate = clamp(vaRate, 0.05, 0.5);

    var purchaseSupply = nz(input && input.purchaseSupply);
    var cardSales = nz(input && input.cardSales);
    var etaxCount = Math.max(0, Math.round(Number(input && input.etaxCount) || 0));

    // ① 산출세액 = 공급대가 × 업종별 부가가치율 × 10%
    var outputTax = won(supply * vaRate * d.vat.rate);

    // ② 매입 공제 = 매입 공급대가 × 0.5%
    var purchaseCredit = won(purchaseSupply * cfg.purchaseCreditRate);

    // ③ 카드·현금영수증 발행세액공제 (연도별 1.3%/1,000만 → 2028년부터 1%/500만)
    var card = cardCreditAmount(cardSales, year, data);

    // ④ 전자세금계산서 발급세액공제 (건당 200원, 연 100만원)
    var etaxRaw = etaxCount * cfg.etaxCreditPerCount;
    var etaxCredit = Math.min(etaxRaw, cfg.etaxCreditCap);

    var creditSum = purchaseCredit + card.amount + etaxCredit;
    var exempt = supply > 0 && supply < cfg.exemptionThreshold;
    var beforeLimit = Math.max(0, outputTax - creditSum);
    var creditLimited = creditSum > outputTax;
    var payable = exempt ? 0 : beforeLimit;
    var creditsApplied = exempt ? 0 : Math.min(creditSum, outputTax);

    // 일반과세였다면 (같은 매출·매입·카드매출 기준)
    var general = generalVAT(
      {
        mode: 'gross',
        amount: supply,
        purchaseMode: 'gross',
        purchaseAmount: purchaseSupply,
        cardSales: cardSales,
        etaxCount: etaxCount,
        year: year
      },
      data
    );

    var converted = supply >= cfg.generalConversionThreshold;

    return {
      year: year,
      valueAddedRate: vaRate,
      supply: supply,
      outputTax: outputTax,
      purchaseSupply: purchaseSupply,
      purchaseCredit: purchaseCredit,
      cardSales: cardSales,
      cardCredit: card.amount,
      cardCreditRaw: card.raw,
      cardCreditCapped: card.capped,
      cardRule: { rate: card.rate, cap: card.cap, label: card.label },
      etaxCount: etaxCount,
      etaxCredit: etaxCredit,
      creditSum: creditSum,
      creditsApplied: creditsApplied,
      creditLimited: creditLimited,
      exempt: exempt,
      exemptionThreshold: cfg.exemptionThreshold,
      converted: converted,
      conversionThreshold: cfg.generalConversionThreshold,
      payable: payable,
      general: general,
      diff: general.payable - payable,
      notices: {
        exemption: cfg.exemptionNote,
        conversion: cfg.conversionNote,
        noRefund: cfg.noRefundNote,
        purchase: cfg.purchaseCreditBasis,
        etax: cfg.etaxCreditBasis,
        cardEligibility: d.vat.cardCreditEligibility
      }
    };
  }

  /* ---------- 3) 일반과세 부가세 (역산 포함) ---------- */

  function generalVAT(input, data) {
    var d = requireData(data);
    var year = Number(input && input.year) || d.meta.effectiveYear;
    var mode = (input && input.mode) || 'net'; // 'net' = 공급가액 입력, 'gross' = 부가세 포함 입력
    var amount = nz(input && input.amount);

    var sale = mode === 'gross' ? vatFromGross(amount, data) : vatFromNet(amount, data);

    var pMode = (input && input.purchaseMode) || 'net';
    var pAmount = nz(input && input.purchaseAmount);
    var purchase = pMode === 'gross' ? vatFromGross(pAmount, data) : vatFromNet(pAmount, data);

    var cardSales = nz(input && input.cardSales);
    var etaxCount = Math.max(0, Math.round(Number(input && input.etaxCount) || 0));

    var beforeCredit = sale.tax - purchase.tax;
    var card = cardCreditAmount(cardSales, year, data);
    var refund = beforeCredit < 0 ? -beforeCredit : 0;
    var cardApplied = 0;
    var etaxApplied = 0;
    var payable = 0;

    if (beforeCredit > 0) {
      cardApplied = Math.min(card.amount, beforeCredit);
      var remain = beforeCredit - cardApplied;
      etaxApplied = Math.min(etaxCount * d.vat.simplified.etaxCreditPerCount, d.vat.simplified.etaxCreditCap, remain);
      payable = beforeCredit - cardApplied - etaxApplied;
    }

    return {
      year: year,
      mode: mode,
      sale: sale,
      purchase: purchase,
      outputTax: sale.tax,
      inputTax: purchase.tax,
      beforeCredit: beforeCredit,
      cardSales: cardSales,
      cardCredit: card.amount,
      cardCreditRaw: card.raw,
      cardCreditCapped: card.capped,
      cardApplied: cardApplied,
      cardRule: { rate: card.rate, cap: card.cap, label: card.label },
      etaxCredit: Math.min(etaxCount * d.vat.simplified.etaxCreditPerCount, d.vat.simplified.etaxCreditCap),
      etaxApplied: etaxApplied,
      payable: payable,
      refund: refund,
      notices: {
        cardEligibility: d.vat.cardCreditEligibility,
        refund: '매입세액이 매출세액보다 크면 그 차액은 환급세액이 됩니다(부가가치세법 제37조제2항). 카드 발행세액공제는 낼 세액이 있을 때만 적용됩니다(같은 법 제46조제2항).'
      }
    };
  }

  /* ---------- 소득세 공통 ---------- */

  function bracketOf(base, data) {
    var d = requireData(data);
    var b = d.incomeTax.brackets;
    for (var i = 0; i < b.length; i++) {
      if (b[i].upTo === null || base <= b[i].upTo) return b[i];
    }
    return b[b.length - 1];
  }

  function incomeTaxOf(base, data) {
    var b = bracketOf(base, data);
    var tax = Math.max(0, won(base * b.rate - b.progressiveDeduction));
    return { taxBase: base, rate: b.rate, progressiveDeduction: b.progressiveDeduction, label: b.label, tax: tax };
  }

  function yellowUmbrellaLimit(incomeAmount, data) {
    var d = requireData(data);
    var limits = d.saving.yellowUmbrella.limits;
    var income = nz(incomeAmount);
    for (var i = 0; i < limits.length; i++) {
      if (limits[i].maxIncome === null || income <= limits[i].maxIncome) return limits[i];
    }
    return limits[limits.length - 1];
  }

  function childCreditOf(children, data) {
    var d = requireData(data);
    var c = d.incomeTax.childTaxCredit;
    var n = Math.max(0, Math.round(Number(children) || 0));
    if (n <= 0) return 0;
    if (n === 1) return c.one;
    if (n === 2) return c.two;
    return c.threePlusBase + (n - 2) * c.threePlusPerExtra;
  }

  // 종합소득금액(사업소득금액) 기준 종합소득세 상세
  function incomeTaxDetail(p, data) {
    var d = requireData(data);
    var income = nz(p && p.incomeAmount);
    var dependents = Math.max(1, Math.round(Number(p && p.dependents) || 1));
    var children = Math.max(0, Math.round(Number(p && p.children) || 0));

    var personal = d.incomeTax.personalDeductionPerPerson * dependents;

    var yyLimit = yellowUmbrellaLimit(income, data);
    var yyPaid = nz(p && p.yellowUmbrella);
    var yyDeduction = Math.min(yyPaid, yyLimit.limit);

    var taxBase = Math.max(0, income - personal - yyDeduction);
    var calc = incomeTaxOf(taxBase, data);

    // 연금계좌 세액공제 (한도 900만, 종합소득금액 4,500만 이하 15% / 초과 12%)
    var pc = d.saving.pensionAccount;
    var pcPaid = nz(p && p.pensionAccount);
    var pcBase = Math.min(pcPaid, pc.limit);
    var pcRate = income <= pc.lowIncomeThreshold ? pc.rateLowIncome : pc.rateHighIncome;
    var pcCredit = won(pcBase * pcRate);

    var standardCredit = income > 0 ? d.incomeTax.standardTaxCredit : 0;
    var childCredit = childCreditOf(children, data);
    var creditTotal = standardCredit + childCredit + pcCredit;

    var determined = Math.max(0, calc.tax - creditTotal);
    var local = won(determined * d.incomeTax.localTaxRate);

    return {
      incomeAmount: income,
      dependents: dependents,
      children: children,
      deductions: {
        personal: personal,
        yellowUmbrellaPaid: yyPaid,
        yellowUmbrellaLimit: yyLimit.limit,
        yellowUmbrellaLimitLabel: yyLimit.label,
        yellowUmbrella: yyDeduction,
        total: personal + yyDeduction
      },
      taxBase: taxBase,
      bracket: { rate: calc.rate, label: calc.label, progressiveDeduction: calc.progressiveDeduction },
      calculatedTax: calc.tax,
      credits: {
        standard: standardCredit,
        child: childCredit,
        pensionAccountBase: pcBase,
        pensionAccountRate: pcRate,
        pensionAccount: pcCredit,
        total: creditTotal
      },
      determinedTax: determined,
      localTax: local,
      total: determined + local,
      effectiveRate: income ? (determined + local) / income : 0
    };
  }

  /* ---------- 4) 종합소득세 추정(추계) ---------- */

  function incomeTaxEstimate(input, data) {
    var d = requireData(data);
    var revenue = nz(input && input.revenue);
    var rate = clamp(Number(input && input.expenseRate) || 0, 0, 0.99);
    var expense = won(revenue * rate);
    var businessIncome = Math.max(0, revenue - expense);

    var detail = incomeTaxDetail(
      {
        incomeAmount: businessIncome,
        dependents: input && input.dependents,
        children: input && input.children,
        yellowUmbrella: input && input.yellowUmbrella,
        pensionAccount: input && input.pensionAccount
      },
      data
    );

    var withheld = nz(input && input.withheld);
    var settlement = detail.total - withheld;

    return {
      revenue: revenue,
      expenseRate: rate,
      expense: expense,
      businessIncome: businessIncome,
      detail: detail,
      withheld: withheld,
      settlement: settlement,
      settleType: settlement >= 0 ? 'pay' : 'refund',
      effectiveRate: revenue ? detail.total / revenue : 0,
      assumptions: [
        '사업소득 외 다른 소득(근로·이자·배당 등)이 없다고 가정합니다.',
        '소득공제는 기본공제(1인당 150만원)와 노란우산공제만 반영합니다. 연금보험료·주택·기부금 등은 반영하지 않습니다.',
        '경비율은 국세청 고시 업종별 경비율을 직접 확인해 넣어야 합니다.',
        '세액공제는 표준세액공제(7만원)·자녀세액공제·연금계좌세액공제만 반영합니다.'
      ]
    };
  }

  /* ---------- 5) 절세 시뮬레이터 ---------- */

  function taxSaving(input, data) {
    var d = requireData(data);
    var income = nz(input && input.incomeAmount);
    var base = {
      incomeAmount: income,
      dependents: input && input.dependents,
      children: input && input.children,
      yellowUmbrella: 0,
      pensionAccount: 0
    };
    var before = incomeTaxDetail(base, data);

    var yyPaid = nz(input && input.yellowUmbrella);
    var pcPaid = nz(input && input.pensionAccount);
    var afterYY = incomeTaxDetail(
      {
        incomeAmount: income,
        dependents: input && input.dependents,
        children: input && input.children,
        yellowUmbrella: yyPaid,
        pensionAccount: 0
      },
      data
    );
    var after = incomeTaxDetail(
      {
        incomeAmount: income,
        dependents: input && input.dependents,
        children: input && input.children,
        yellowUmbrella: yyPaid,
        pensionAccount: pcPaid
      },
      data
    );

    var yyLimit = yellowUmbrellaLimit(income, data);
    var pc = d.saving.pensionAccount;
    var marginal = bracketOf(before.taxBase, data).rate;

    return {
      incomeAmount: income,
      before: before,
      afterYellowUmbrella: afterYY,
      after: after,
      savedTotal: before.total - after.total,
      savedYellowUmbrella: before.total - afterYY.total,
      savedPension: afterYY.total - after.total,
      savedWithLocal: (before.total - after.total),
      marginalRate: marginal,
      yellowUmbrella: {
        paid: yyPaid,
        limit: yyLimit.limit,
        limitLabel: yyLimit.label,
        deducted: Math.min(yyPaid, yyLimit.limit),
        overLimit: Math.max(0, yyPaid - yyLimit.limit)
      },
      pensionAccount: {
        paid: pcPaid,
        limit: pc.limit,
        applied: Math.min(pcPaid, pc.limit),
        rate: income <= pc.lowIncomeThreshold ? pc.rateLowIncome : pc.rateHighIncome,
        overLimit: Math.max(0, pcPaid - pc.limit)
      },
      notes: [
        '노란우산공제는 과세표준을 낮추는 소득공제, 연금계좌는 산출세액을 깎는 세액공제입니다.',
        '절세액은 지방소득세(소득세의 10%)를 포함한 값입니다.',
        '연금계좌 납입액의 세액공제율은 종합소득금액 4,500만원 이하 15%, 초과 12%입니다.'
      ]
    };
  }

  return {
    version: '1.0.0',
    freelance33: freelance33,
    otherIncome88: otherIncome88,
    simplifiedVAT: simplifiedVAT,
    generalVAT: generalVAT,
    incomeTaxOf: incomeTaxOf,
    incomeTaxDetail: incomeTaxDetail,
    incomeTaxEstimate: incomeTaxEstimate,
    taxSaving: taxSaving,
    yellowUmbrellaLimit: yellowUmbrellaLimit,
    cardCreditRule: cardCreditRule,
    vatFromGross: vatFromGross,
    vatFromNet: vatFromNet
  };
});
