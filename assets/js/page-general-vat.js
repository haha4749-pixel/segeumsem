/* 일반과세 부가세 계산기 페이지 */
(function () {
  'use strict';
  if (!window.UI || !UI.guardData()) return;

  var form = document.getElementById('calc-form');
  var res = document.getElementById('result');
  var report = document.getElementById('report-table');
  var copySrc = document.getElementById('copy-src');
  var data = window.TAX_DATA;

  function checked(name) {
    var el = document.querySelector('input[name="' + name + '"]:checked');
    return el ? el.value : 'net';
  }

  function syncLabels() {
    var m = checked('mode');
    var label = document.getElementById('amount-label');
    var hint = document.getElementById('amount-hint');
    if (label) label.textContent = m === 'gross' ? '부가세 포함 금액' : '공급가액';
    if (hint) {
      hint.textContent = m === 'gross'
        ? '손님이 실제로 낸 금액(부가세 포함). ÷1.1로 공급가액을 역산합니다.'
        : '부가세를 뺀 금액. 부가세 포함 금액만 알고 있다면 위에서 ‘부가세 포함’을 고르세요.';
    }
    var pm = checked('pmode');
    var pl = document.getElementById('purchase-label');
    if (pl) pl.textContent = pm === 'gross' ? '매입 부가세 포함 금액' : '매입 공급가액';
  }

  function render() {
    syncLabels();
    var mode = checked('mode');
    var pmode = checked('pmode');
    var amount = UI.readNum(document.getElementById('amount'));
    var purchaseAmount = UI.readNum(document.getElementById('purchase-amount'));
    var card = UI.readNum(document.getElementById('card'));
    var etax = UI.readNum(document.getElementById('etax'));
    var year = Number((document.getElementById('year') || {}).value || 2026);

    if (!amount) {
      res.innerHTML = '<div class="notice warn">매출 금액을 입력하면 바로 계산됩니다.</div>';
      report.innerHTML = '';
      if (copySrc) copySrc.textContent = '';
      return;
    }

    var r = TaxCalc.generalVAT({
      mode: mode, amount: amount, purchaseMode: pmode, purchaseAmount: purchaseAmount,
      cardSales: card, etaxCount: etax, year: year
    }, data);

    var isRefund = r.refund > 0;
    res.innerHTML =
      '<div class="result' + (isRefund ? ' result--neutral' : '') + '">' +
        '<p class="r-label">' + (isRefund ? '환급 예상세액' : '납부세액 (추정)') + ' · ' + year + '년 공급분</p>' +
        '<p class="r-value">' + UI.fmt(isRefund ? r.refund : r.payable) + '<small>원</small></p>' +
        '<p class="r-sub">매출세액 ' + UI.fmt(r.outputTax) + '원 − 매입세액 ' + UI.fmt(r.inputTax) + '원' +
          (r.cardApplied ? ' − 카드공제 ' + UI.fmt(r.cardApplied) + '원' : '') +
          (r.etaxApplied ? ' − 전자세금계산서 ' + UI.fmt(r.etaxApplied) + '원' : '') + '</p>' +
        (isRefund ? '<div class="r-badges"><span class="badge">매입이 더 많아 환급세액 발생</span></div>' : '') +
      '</div>' +
      '<div class="card" style="margin-top:0">' +
        '<ul class="breakdown">' +
          '<li><span class="k">공급가액<small>' + (mode === 'gross' ? '부가세 포함 금액 ÷ 1.1' : '입력값') + '</small></span><span class="v">' + UI.fmt(r.sale.net) + '원</span></li>' +
          '<li><span class="k">매출세액<small>공급가액 × 10%</small></span><span class="v">' + UI.fmt(r.outputTax) + '원</span></li>' +
          '<li><span class="k">매입세액<small>' + (pmode === 'gross' ? '매입 부가세 포함 금액 × 10/110' : '매입 공급가액 × 10%') + '</small></span><span class="v neg">−' + UI.fmt(r.inputTax) + '원</span></li>' +
          (r.cardSales > 0 ? '<li><span class="k">카드·현금영수증 공제<small>' + UI.fmt(r.cardSales) + ' × ' + (r.cardRule.rate * 100) + '% (한도 ' + UI.fmt(r.cardRule.cap) + '원)</small></span><span class="v neg">−' + UI.fmt(r.cardApplied) + '원</span></li>' : '') +
          (r.etaxApplied > 0 ? '<li><span class="k">전자세금계산서 발급 공제<small>건당 200원 · 연 100만원 한도</small></span><span class="v neg">−' + UI.fmt(r.etaxApplied) + '원</span></li>' : '') +
          '<li class="total"><span class="k">' + (isRefund ? '환급세액' : '납부세액') + '</span><span class="v">' + UI.fmt(isRefund ? r.refund : r.payable) + '원</span></li>' +
        '</ul>' +
        '<details class="steps">' +
          '<summary>계산 과정 보기</summary>' +
          '<div class="steps-body">' +
            '<span class="formula">공급가액 = ' + UI.fmt(amount) + (mode === 'gross' ? ' ÷ 1.1' : '') + ' = ' + UI.fmt(r.sale.net) + '원</span>' +
            '<span class="formula">매출세액 = ' + UI.fmt(r.sale.net) + ' × 10% = ' + UI.fmt(r.outputTax) + '원</span>' +
            '<span class="formula">매입세액 = ' + UI.fmt(r.purchase.net) + ' × 10% = ' + UI.fmt(r.inputTax) + '원</span>' +
            '<span class="formula">차감 = ' + UI.fmt(r.outputTax) + ' − ' + UI.fmt(r.inputTax) + ' = ' + UI.fmt(r.beforeCredit) + '원</span>' +
            (r.cardApplied ? '<span class="formula">카드공제 적용 = ' + UI.fmt(r.cardApplied) + '원 (낼 세액 한도 내)</span>' : '') +
            '<span class="formula">결과 = ' + (isRefund ? '환급 ' + UI.fmt(r.refund) + '원' : '납부 ' + UI.fmt(r.payable) + '원') + '</span>' +
            '<p class="note-list" style="margin-top:8px">근거: 부가가치세법 제30조·제37조·제46조·제47조. 원 미만 절사.</p>' +
          '</div>' +
        '</details>' +
      '</div>';

    report.innerHTML =
      '<div class="card">' +
        '<h2 style="margin-top:0;font-size:1rem">신고서에 적을 숫자</h2>' +
        '<div class="table-wrap" style="margin-bottom:8px">' +
          '<table>' +
            '<thead><tr><th>항목</th><th class="num">공급가액</th><th class="num">세액</th></tr></thead>' +
            '<tbody>' +
              '<tr><td>과세 매출</td><td class="num">' + UI.fmt(r.sale.net) + '</td><td class="num">' + UI.fmt(r.outputTax) + '</td></tr>' +
              '<tr><td>매입세액 공제</td><td class="num">' + UI.fmt(r.purchase.net) + '</td><td class="num">' + UI.fmt(r.inputTax) + '</td></tr>' +
              (r.cardApplied ? '<tr><td>신용카드매출전표등 발행공제</td><td class="num">' + UI.fmt(r.cardSales) + '</td><td class="num">' + UI.fmt(r.cardApplied) + '</td></tr>' : '') +
              (r.etaxApplied ? '<tr><td>전자세금계산서 발급세액공제</td><td class="num">—</td><td class="num">' + UI.fmt(r.etaxApplied) + '</td></tr>' : '') +
              '<tr><td><b>' + (isRefund ? '환급세액' : '납부세액') + '</b></td><td class="num">—</td><td class="num"><b>' + UI.fmt(isRefund ? r.refund : r.payable) + '</b></td></tr>' +
            '</tbody>' +
          '</table>' +
        '</div>' +
        '<p class="note-list">' + (isRefund
          ? '매입세액이 매출세액보다 커서 차액이 환급세액이 됩니다. 카드 발행세액공제는 이 경우 적용되지 않습니다.'
          : '카드 발행세액공제는 낼 세액을 한도로 적용됩니다. 한도를 넘는 공제액은 사라집니다.') + '</p>' +
      '</div>';

    if (copySrc) {
      copySrc.textContent =
        '[일반과세 부가세 계산 · ' + year + '년 공급분]\n' +
        '공급가액 ' + UI.fmt(r.sale.net) + '원 / 매출세액 ' + UI.fmt(r.outputTax) + '원\n' +
        '매입세액 ' + UI.fmt(r.inputTax) + '원\n' +
        (r.cardApplied ? '카드 공제 ' + UI.fmt(r.cardApplied) + '원\n' : '') +
        (r.etaxApplied ? '전자세금계산서 공제 ' + UI.fmt(r.etaxApplied) + '원\n' : '') +
        (isRefund ? '환급세액 ' : '납부세액 ') + UI.fmt(isRefund ? r.refund : r.payable) + '원\n' +
        '(세금셈 · 기준일 2026-12-17 · 참고용)';
    }
    // 결과 한 줄 복사 카드(카톡·메모에 바로 붙여넣기)
    UI.setLine('일반과세 부가세(' + year + '년): 공급가액 ' + UI.fmt(r.sale.net) + '원 · 매입세액 ' + UI.fmt(r.inputTax) + '원 → ' +
      (isRefund ? '환급세액 ' : '납부세액 ') + UI.fmt(isRefund ? r.refund : r.payable) + '원 (세금셈 · 참고용)');
  }

  UI.bindExamples(form);
  UI.bind(form, render);
})();
