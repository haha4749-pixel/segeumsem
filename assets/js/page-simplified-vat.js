/* 간이과세 부가세 계산기 페이지 */
(function () {
  'use strict';
  if (!window.UI || !UI.guardData()) return;

  var form = document.getElementById('calc-form');
  var res = document.getElementById('result');
  var compare = document.getElementById('compare');
  var copySrc = document.getElementById('copy-src');
  var sel = document.getElementById('va-rate');
  var data = window.TAX_DATA;

  // 업종 선택지는 세율 데이터에서 생성 (코드에 세율을 박지 않음)
  if (sel) {
    sel.innerHTML = data.vat.simplified.valueAddedRates.map(function (v) {
      return '<option value="' + v.code + '" data-rate="' + v.rate + '"' +
        (v.code === 'retail' ? ' selected' : '') + '>' +
        v.label + ' — ' + (v.rate * 100) + '%</option>';
    }).join('');
  }

  function currentRate() {
    var opt = sel && sel.options[sel.selectedIndex];
    return opt ? Number(opt.getAttribute('data-rate')) : 0.15;
  }
  function currentRateLabel() {
    var opt = sel && sel.options[sel.selectedIndex];
    return opt ? opt.textContent.split(' — ')[0] : '';
  }

  function render() {
    var supply = UI.readNum(document.getElementById('supply'));
    var purchase = UI.readNum(document.getElementById('purchase'));
    var card = UI.readNum(document.getElementById('card'));
    var etax = UI.readNum(document.getElementById('etax'));
    var year = Number((document.getElementById('year') || {}).value || 2026);
    var vaRate = currentRate();

    if (!supply) {
      res.innerHTML = '<div class="notice warn">연 공급대가를 입력하면 바로 계산됩니다. (예: 60,000,000)</div>';
      compare.innerHTML = '';
      if (copySrc) copySrc.textContent = '';
      return;
    }

    var r = TaxCalc.simplifiedVAT({
      supply: supply, valueAddedRate: vaRate, purchaseSupply: purchase,
      cardSales: card, etaxCount: etax, year: year
    }, data);

    var badges = [];
    if (r.exempt) badges.push('<span class="badge warn">납부면제 (신고는 필요)</span>');
    if (r.converted) badges.push('<span class="badge info">내년 7월 일반과세 전환</span>');
    if (r.creditLimited) badges.push('<span class="badge">공제가 산출세액 초과 · 환급 없음</span>');
    if (r.cardCreditCapped) badges.push('<span class="badge">카드공제 연 한도 적용</span>');

    var mainCls = r.exempt ? ' result--warn' : '';

    res.innerHTML =
      '<div class="result' + mainCls + '">' +
        '<p class="r-label">낼 부가세 (추정) · ' + year + '년 공급분</p>' +
        '<p class="r-value">' + UI.fmt(r.payable) + '<small>원</small></p>' +
        '<p class="r-sub">산출세액 ' + UI.fmt(r.outputTax) + '원 − 공제 ' + UI.fmt(r.creditsApplied) + '원' +
          (r.exempt ? ' · 공급대가 4,800만원 미만으로 납부의무 면제' : '') + '</p>' +
        (badges.length ? '<div class="r-badges">' + badges.join('') + '</div>' : '') +
      '</div>' +
      '<div class="card" style="margin-top:0">' +
        '<ul class="breakdown">' +
          '<li><span class="k">산출세액<small>' + UI.fmt(r.supply) + ' × ' + (r.valueAddedRate * 100) + '% × 10%</small></span><span class="v">' + UI.fmt(r.outputTax) + '원</span></li>' +
          '<li><span class="k">매입 공제<small>매입 공급대가 ' + UI.fmt(r.purchaseSupply) + ' × 0.5%</small></span><span class="v neg">−' + UI.fmt(r.purchaseCredit) + '원</span></li>' +
          '<li><span class="k">카드·현금영수증 공제<small>' + UI.fmt(r.cardSales) + ' × ' + (r.cardRule.rate * 100) + '% (연 한도 ' + UI.fmt(r.cardRule.cap) + '원)</small></span><span class="v neg">−' + UI.fmt(r.cardCredit) + '원</span></li>' +
          (r.etaxCount > 0 ? '<li><span class="k">전자세금계산서 공제<small>' + UI.fmt(r.etaxCount) + '건 × 200원 (연 100만원 한도)</small></span><span class="v neg">−' + UI.fmt(r.etaxCredit) + '원</span></li>' : '') +
          '<li class="total"><span class="k">' + (r.exempt ? '납부세액 (면제)' : '납부세액') + '</span><span class="v">' + UI.fmt(r.payable) + '원</span></li>' +
        '</ul>' +
        '<details class="steps">' +
          '<summary>계산 과정 보기</summary>' +
          '<div class="steps-body">' +
            '<span class="formula">산출세액 = ' + UI.fmt(r.supply) + ' × ' + (r.valueAddedRate * 100) + '% × 10% = ' + UI.fmt(r.outputTax) + '원</span>' +
            '<span class="formula">매입 공제 = ' + UI.fmt(r.purchaseSupply) + ' × 0.5% = ' + UI.fmt(r.purchaseCredit) + '원</span>' +
            '<span class="formula">카드 공제 = ' + UI.fmt(r.cardSales) + ' × ' + (r.cardRule.rate * 100) + '% = ' + UI.fmt(r.cardCreditRaw) + '원' +
              (r.cardCreditCapped ? ' → 연 한도 ' + UI.fmt(r.cardRule.cap) + '원 적용: ' + UI.fmt(r.cardCredit) + '원' : '') + '</span>' +
            (r.etaxCount > 0 ? '<span class="formula">전자세금계산서 공제 = ' + r.etaxCount + '건 × 200원 = ' + UI.fmt(r.etaxCredit) + '원</span>' : '') +
            '<span class="formula">납부세액 = ' + UI.fmt(r.outputTax) + ' − ' + UI.fmt(r.creditSum) + ' = ' + UI.fmt(Math.max(0, r.outputTax - r.creditSum)) + '원' +
              (r.creditLimited ? ' → 공제 초과분은 없는 것으로 봄(환급 없음)' : '') + '</span>' +
            '<p class="note-list" style="margin-top:8px">근거: 부가가치세법 제63조, 시행령 제111조제2항(부가가치율), 제63조제6항(환급 없음)</p>' +
          '</div>' +
        '</details>' +
      '</div>';

    var warn = '';
    if (card > supply) warn += '<div class="notice warn">카드·현금영수증 매출이 공급대가보다 큽니다. 부가세 포함 금액인지, 면세 매출이 섞였는지 확인하세요.</div>';
    if (purchase > supply) warn += '<div class="notice">매입 공급대가가 매출보다 큽니다. 재고 매입이 많은 시기라면 정상일 수 있습니다.</div>';

    compare.innerHTML = warn +
      '<div class="card">' +
        '<h2 style="margin-top:0;font-size:1rem">일반과세였다면? <span class="badge">참고 비교</span></h2>' +
        '<div class="table-wrap" style="margin-bottom:8px">' +
          '<table>' +
            '<thead><tr><th>항목</th><th class="num">간이과세</th><th class="num">일반과세</th></tr></thead>' +
            '<tbody>' +
              '<tr><td>매출세액</td><td class="num">' + UI.fmt(r.outputTax) + '원<small class="muted"><br>공급대가×' + (r.valueAddedRate * 100) + '%×10%</small></td><td class="num">' + UI.fmt(r.general.outputTax) + '원<small class="muted"><br>공급가액×10%</small></td></tr>' +
              '<tr><td>매입 공제</td><td class="num">−' + UI.fmt(r.purchaseCredit) + '원<br><small class="muted">공급대가×0.5%</small></td><td class="num">−' + UI.fmt(r.general.inputTax) + '원<br><small class="muted">매입세액 전액</small></td></tr>' +
              '<tr><td>카드·현금영수증 공제</td><td class="num">−' + UI.fmt(r.cardCredit) + '원</td><td class="num">−' + UI.fmt(r.general.cardApplied) + '원</td></tr>' +
              '<tr><td><b>납부세액</b></td><td class="num"><b>' + UI.fmt(r.payable) + '원</b></td><td class="num"><b>' + UI.fmt(r.general.payable) + '원</b>' + (r.general.refund ? '<br><small class="muted">환급 ' + UI.fmt(r.general.refund) + '원</small>' : '') + '</td></tr>' +
            '</tbody>' +
          '</table>' +
        '</div>' +
        '<p class="note-list">같은 매출·매입 기준으로 일반과세는 <b>' + UI.fmt(Math.abs(r.diff)) + '원 ' + (r.diff > 0 ? '더' : '덜') + '</b> 냅니다. ' +
          (r.diff > 0 ? '이 조건에서는 간이과세가 유리합니다.' : (r.diff < 0 ? '이 조건에서는 일반과세가 유리합니다.' : '두 방식이 같습니다.')) +
          ' 실제 전환 후에는 매입 세금계산서 수취액이 달라져 결과가 바뀝니다.</p>' +
        (r.general.refund ? '<p class="note-list">일반과세는 매입세액이 매출세액보다 크면 차액을 환급받습니다(부가가치세법 제37조제2항). 간이과세에는 환급이 없습니다.</p>' : '') +
        '<details class="steps"><summary>일반과세 비교 계산 과정</summary><div class="steps-body">' +
          '<span class="formula">공급가액 = ' + UI.fmt(r.supply) + ' ÷ 1.1 = ' + UI.fmt(r.general.sale.net) + '원</span>' +
          '<span class="formula">매출세액 = ' + UI.fmt(r.general.sale.net) + ' × 10% = ' + UI.fmt(r.general.outputTax) + '원</span>' +
          '<span class="formula">매입세액 = ' + UI.fmt(r.purchaseSupply) + ' ÷ 1.1 × 10% = ' + UI.fmt(r.general.inputTax) + '원</span>' +
          '<span class="formula">납부세액 = ' + UI.fmt(r.general.outputTax) + ' − ' + UI.fmt(r.general.inputTax) + ' − 카드공제 ' + UI.fmt(r.general.cardApplied) + ' = ' + UI.fmt(r.general.payable) + '원</span>' +
          '<p class="note-list" style="margin-top:8px">근거: 부가가치세법 제30조·제37조·제46조. 원 단위는 단계마다 원 미만 절사.</p>' +
        '</div></details>' +
      '</div>';

    if (copySrc) {
      copySrc.textContent =
        '[간이과세 부가세 계산 · ' + year + '년 공급분]\n' +
        '업종 ' + currentRateLabel() + ' (부가가치율 ' + (r.valueAddedRate * 100) + '%)\n' +
        '연 공급대가 ' + UI.fmt(r.supply) + '원\n' +
        '산출세액 ' + UI.fmt(r.outputTax) + '원\n' +
        '매입 공제 ' + UI.fmt(r.purchaseCredit) + '원\n' +
        '카드·현금영수증 공제 ' + UI.fmt(r.cardCredit) + '원\n' +
        (r.etaxCount > 0 ? '전자세금계산서 공제 ' + UI.fmt(r.etaxCredit) + '원\n' : '') +
        '납부세액(추정) ' + UI.fmt(r.payable) + '원' +
        (r.exempt ? ' (4,800만원 미만 납부면제, 신고 필요)' : '') +
        '\n일반과세였다면 ' + UI.fmt(r.general.payable) + '원' +
        '\n(세금셈 · 기준일 2026-12-17 · 참고용)';
    }
    // 결과 한 줄 복사 카드(카톡·메모에 바로 붙여넣기)
    UI.setLine('간이과세 부가세(' + year + '년): 연 공급대가 ' + UI.fmt(r.supply) + '원 · 부가가치율 ' + UI.pct(r.valueAddedRate, 0) +
      ' → 납부세액(추정) ' + UI.fmt(r.payable) + '원' + (r.exempt ? '(4,800만원 미만 납부면제, 신고 필요)' : '') +
      ' · 일반과세였다면 ' + UI.fmt(r.general.payable) + '원 (세금셈 · 참고용)');
  }

  UI.bindExamples(form);
  UI.bind(form, render);
})();
