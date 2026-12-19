/* 종합소득세 추정 계산기 페이지 */
(function () {
  'use strict';
  if (!window.UI || !UI.guardData()) return;

  var form = document.getElementById('calc-form');
  var res = document.getElementById('result');
  var copySrc = document.getElementById('copy-src');
  var data = window.TAX_DATA;

  function render() {
    var revenue = UI.readNum(document.getElementById('revenue'));
    var ratePct = UI.readNum(document.getElementById('expense-rate'));
    var dependents = Number((document.getElementById('dependents') || {}).value || 1);
    var children = Number((document.getElementById('children') || {}).value || 0);
    var yy = UI.readNum(document.getElementById('yellow-umbrella'));
    var pension = UI.readNum(document.getElementById('pension'));
    var withheld = UI.readNum(document.getElementById('withheld'));

    if (!revenue) {
      res.innerHTML = '<div class="notice warn">연 수입금액을 입력하면 바로 계산됩니다.</div>';
      if (copySrc) copySrc.textContent = '';
      return;
    }

    var r = TaxCalc.incomeTaxEstimate({
      revenue: revenue, expenseRate: ratePct / 100, dependents: dependents, children: children,
      yellowUmbrella: yy, pensionAccount: pension, withheld: withheld
    }, data);
    var d = r.detail;

    var mainLabel, mainValue, mainSub, mainCls = '';
    if (withheld > 0) {
      var refund = r.settlement < 0;
      mainLabel = refund ? '돌려받을 세금 (환급 추정)' : '더 낼 세금 (추가납부 추정)';
      mainValue = Math.abs(r.settlement);
      mainSub = '총부담 ' + UI.fmt(d.total) + '원 − 기납부 ' + UI.fmt(withheld) + '원';
      mainCls = refund ? ' result--neutral' : '';
    } else {
      mainLabel = '총 예상 부담 (소득세 + 지방소득세)';
      mainValue = d.total;
      mainSub = '결정세액 ' + UI.fmt(d.determinedTax) + '원 + 지방소득세 ' + UI.fmt(d.localTax) + '원';
    }

    var credits = [];
    if (d.credits.standard) credits.push('표준 ' + UI.fmt(d.credits.standard) + '원');
    if (d.credits.child) credits.push('자녀 ' + UI.fmt(d.credits.child) + '원');
    if (d.credits.pensionAccount) credits.push('연금계좌 ' + UI.fmt(d.credits.pensionAccount) + '원');

    res.innerHTML =
      '<div class="result' + mainCls + '">' +
        '<p class="r-label">' + mainLabel + '</p>' +
        '<p class="r-value">' + UI.fmt(mainValue) + '<small>원</small></p>' +
        '<p class="r-sub">' + mainSub + ' · 실효세율(총부담/수입) ' + UI.pct(d.effectiveRate, 1) + '</p>' +
      '</div>' +
      '<div class="card" style="margin-top:0">' +
        '<ul class="breakdown">' +
          '<li><span class="k">연 수입금액</span><span class="v">' + UI.fmt(r.revenue) + '원</span></li>' +
          '<li><span class="k">필요경비<small>수입 × ' + UI.pct(r.expenseRate, 1) + ' (입력한 경비율)</small></span><span class="v neg">−' + UI.fmt(r.expense) + '원</span></li>' +
          '<li><span class="k"><b>사업소득금액</b></span><span class="v">' + UI.fmt(r.businessIncome) + '원</span></li>' +
          '<li><span class="k">기본공제<small>' + d.dependents + '명 × 150만원</small></span><span class="v neg">−' + UI.fmt(d.deductions.personal) + '원</span></li>' +
          (d.deductions.yellowUmbrella ? '<li><span class="k">노란우산공제<small>한도 ' + UI.fmt(d.deductions.yellowUmbrellaLimit) + '원 (' + d.deductions.yellowUmbrellaLimitLabel + ')</small></span><span class="v neg">−' + UI.fmt(d.deductions.yellowUmbrella) + '원</span></li>' : '') +
          '<li><span class="k"><b>과세표준</b></span><span class="v">' + UI.fmt(d.taxBase) + '원</span></li>' +
          '<li><span class="k">산출세액<small>세율 ' + UI.pct(d.bracket.rate, 0) + ' 구간 · 누진공제 ' + UI.fmt(d.bracket.progressiveDeduction) + '원</small></span><span class="v">' + UI.fmt(d.calculatedTax) + '원</span></li>' +
          (credits.length ? '<li><span class="k">세액공제<small>' + credits.join(' · ') + '</small></span><span class="v neg">−' + UI.fmt(d.credits.total) + '원</span></li>' : '') +
          '<li><span class="k">결정세액</span><span class="v">' + UI.fmt(d.determinedTax) + '원</span></li>' +
          '<li><span class="k">지방소득세<small>결정세액 × 10%</small></span><span class="v">' + UI.fmt(d.localTax) + '원</span></li>' +
          '<li class="total"><span class="k"><b>총부담</b></span><span class="v">' + UI.fmt(d.total) + '원</span></li>' +
          (withheld > 0 ? '<li><span class="k">기납부 (3.3% 원천징수)</span><span class="v neg">−' + UI.fmt(withheld) + '원</span></li>' +
            '<li class="total"><span class="k"><b>' + (r.settlement < 0 ? '환급 예상' : '추가납부 예상') + '</b></span><span class="v">' + UI.fmt(Math.abs(r.settlement)) + '원</span></li>' : '') +
        '</ul>' +
        '<details class="steps">' +
          '<summary>계산 과정 보기</summary>' +
          '<div class="steps-body">' +
            '<span class="formula">소득금액 = ' + UI.fmt(r.revenue) + ' − (' + UI.fmt(r.revenue) + ' × ' + UI.pct(r.expenseRate, 1) + ') = ' + UI.fmt(r.businessIncome) + '원</span>' +
            '<span class="formula">과세표준 = ' + UI.fmt(r.businessIncome) + ' − ' + UI.fmt(d.deductions.total) + ' = ' + UI.fmt(d.taxBase) + '원</span>' +
            '<span class="formula">산출세액 = ' + UI.fmt(d.taxBase) + ' × ' + UI.pct(d.bracket.rate, 0) + ' − ' + UI.fmt(d.bracket.progressiveDeduction) + ' = ' + UI.fmt(d.calculatedTax) + '원</span>' +
            '<span class="formula">결정세액 = ' + UI.fmt(d.calculatedTax) + ' − 세액공제 ' + UI.fmt(d.credits.total) + ' = ' + UI.fmt(d.determinedTax) + '원</span>' +
            '<span class="formula">총부담 = ' + UI.fmt(d.determinedTax) + ' + 지방소득세 ' + UI.fmt(d.localTax) + ' = ' + UI.fmt(d.total) + '원</span>' +
            '<p class="note-list" style="margin-top:8px">근거: 소득세법 제55조·제50조·제59조의2·제59조의3·제59조의4, 조세특례제한법 제86조의3. 원 미만 절사.</p>' +
          '</div>' +
        '</details>' +
      '</div>' +
      '<div class="notice"><p><b>이 결과의 가정</b></p><ul style="margin:0;padding-left:1.1em">' +
        r.assumptions.map(function (a) { return '<li>' + a + '</li>'; }).join('') +
      '</ul></div>' +
      (pension > 9000000 ? '<div class="notice warn">연금계좌 납입액 중 900만원을 넘는 ' + UI.fmt(pension - 9000000) + '원은 세액공제 대상이 아닙니다.</div>' : '') +
      (yy > d.deductions.yellowUmbrellaLimit ? '<div class="notice warn">노란우산 납입액 중 한도(' + UI.fmt(d.deductions.yellowUmbrellaLimit) + '원)를 넘는 ' + UI.fmt(yy - d.deductions.yellowUmbrellaLimit) + '원은 소득공제되지 않았습니다.</div>' : '');

    if (copySrc) {
      copySrc.textContent =
        '[종합소득세 추정]\n' +
        '수입금액 ' + UI.fmt(r.revenue) + '원 · 경비율 ' + UI.pct(r.expenseRate, 1) + '\n' +
        '소득금액 ' + UI.fmt(r.businessIncome) + '원 · 과세표준 ' + UI.fmt(d.taxBase) + '원\n' +
        '산출세액 ' + UI.fmt(d.calculatedTax) + '원 · 결정세액 ' + UI.fmt(d.determinedTax) + '원\n' +
        '지방소득세 ' + UI.fmt(d.localTax) + '원 · 총부담 ' + UI.fmt(d.total) + '원' +
        (withheld > 0 ? '\n기납부 ' + UI.fmt(withheld) + '원 → ' + (r.settlement < 0 ? '환급 ' : '추가납부 ') + UI.fmt(Math.abs(r.settlement)) + '원' : '') +
        '\n(세금셈 · 기준일 2026-12-17 · 추정치)';
    }
    // 결과 한 줄 복사 카드(카톡·메모에 바로 붙여넣기)
    UI.setLine('종합소득세 추정: 수입 ' + UI.fmt(r.revenue) + '원 · 경비율 ' + UI.pct(r.expenseRate, 1) + ' → 총부담 ' + UI.fmt(d.total) + '원' +
      (withheld > 0 ? ' · 기납부 ' + UI.fmt(withheld) + '원 → ' + (r.settlement < 0 ? '환급 ' : '추가납부 ') + UI.fmt(Math.abs(r.settlement)) + '원' : '') + ' (세금셈 · 추정치)');
  }

  UI.bindExamples(form);
  UI.bind(form, render);
})();
