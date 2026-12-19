/* 간이과세 vs 일반과세 비교 시뮬레이터 페이지 */
(function () {
  'use strict';
  if (!window.UI || !UI.guardData()) return;

  var form = document.getElementById('calc-form');
  var res = document.getElementById('result');
  var sweepEl = document.getElementById('sweep');
  var copySrc = document.getElementById('copy-src');
  var sel = document.getElementById('va-rate');
  var data = window.TAX_DATA;
  var esc = UI.escapeHtml;

  if (sel) {
    sel.innerHTML = data.vat.simplified.valueAddedRates.map(function (v) {
      return '<option value="' + esc(v.code) + '" data-rate="' + v.rate + '"' +
        (v.code === 'retail' ? ' selected' : '') + '>' + esc(v.label) + ' — ' + UI.pct(v.rate, 0) + '</option>';
    }).join('');
  }
  function currentRate() {
    var opt = sel && sel.options[sel.selectedIndex];
    return opt ? Number(opt.getAttribute('data-rate')) : 0.15;
  }

  var STATUS = {
    exempt: ['ok', '4,800만원 미만 — 간이과세자면 납부 면제(신고는 필수)'],
    'simplified-invoice': ['info', '4,800만원 이상 1억 400만원 미만 — 세금계산서 발급 간이과세자 구간'],
    general: ['danger', '1억 400만원 이상 — 다음 해 7월부터 일반과세자']
  };

  function render() {
    var supply = UI.readNum(document.getElementById('supply'));
    if (!supply) {
      res.innerHTML = '<div class="notice warn">연 매출을 입력하면 바로 비교합니다.</div>';
      sweepEl.innerHTML = '';
      if (copySrc) copySrc.textContent = '';
      return;
    }
    var r = TaxCalc.vatTypeCompare({
      supply: supply,
      valueAddedRate: currentRate(),
      purchaseRatio: UI.readNum(document.getElementById('purchase-ratio')) / 100,
      cardRatio: UI.readNum(document.getElementById('card-ratio')) / 100,
      etaxCount: UI.readNum(document.getElementById('etax')),
      year: Number(document.getElementById('year').value)
    }, data);
    var s = r.simplified, g = r.general;

    var head, cls = '';
    if (r.better === 'simplified') head = '간이과세가 연 ' + UI.fmt(r.diff) + '원 적습니다';
    else if (r.better === 'general') { head = '일반과세가 연 ' + UI.fmt(-r.diff) + '원 적습니다'; cls = ' result--neutral'; }
    else head = '두 유형의 세액이 같습니다';

    var st = STATUS[r.status];
    var badges = st ? '<span class="badge ' + st[0] + '">' + st[1] + '</span>' : '';

    var gLabel = r.generalNet < 0 ? '환급 ' + UI.fmt(-r.generalNet) + '원' : UI.fmt(r.generalNet) + '원';
    var be;
    if (r.breakEvenPurchase === null) be = '매출의 2배까지 매입을 받아도 일반과세가 유리해지지 않습니다.';
    else if (r.breakEvenPurchase === 0) be = '매입이 없어도 일반과세가 간이과세 이하입니다.';
    else be = '매입(부가세 포함)을 <b>' + UI.fmt(r.breakEvenPurchase) + '원</b>(매출의 ' + UI.pct(r.breakEvenRatio, 1) + ') 이상 받으면 일반과세가 간이과세 이하가 됩니다.';

    res.innerHTML =
      '<div class="result' + cls + '">' +
        '<p class="r-label">' + r.year + '년 공급분 · 연 매출 ' + UI.fmt(r.supply) + '원 · 부가가치율 ' + UI.pct(r.valueAddedRate, 0) + '</p>' +
        '<p class="r-value">' + esc(head) + '</p>' +
        '<p class="r-sub">간이 ' + UI.fmt(r.simplifiedPayable) + '원 · 일반 ' + gLabel + '</p>' +
        '<div class="r-badges">' + badges + '</div>' +
      '</div>' +
      '<div class="card" style="margin-top:0">' +
        '<div class="table-wrap"><table>' +
          '<thead><tr><th scope="col">항목</th><th scope="col">간이과세</th><th scope="col">일반과세</th></tr></thead>' +
          '<tbody>' +
            '<tr><th scope="row">매출 쪽 세액</th><td>' + UI.fmt(s.outputTax) + '원<br><small>매출 × ' + UI.pct(r.valueAddedRate, 0) + ' × 10%</small></td><td>' + UI.fmt(g.outputTax) + '원<br><small>매출 × 10/110</small></td></tr>' +
            '<tr><th scope="row">매입 공제</th><td>−' + UI.fmt(s.purchaseCredit) + '원<br><small>매입 × 0.5%</small></td><td>−' + UI.fmt(g.inputTax) + '원<br><small>매입 × 10/110</small></td></tr>' +
            '<tr><th scope="row">카드·현금영수증 공제</th><td>−' + UI.fmt(s.cardCredit) + '원</td><td>−' + UI.fmt(g.cardApplied) + '원</td></tr>' +
            '<tr><th scope="row">전자세금계산서 공제</th><td>−' + UI.fmt(s.etaxCredit) + '원</td><td>−' + UI.fmt(g.etaxApplied) + '원</td></tr>' +
            (s.creditLimited ? '<tr><th scope="row">공제 초과분 (환급 없음)</th><td>+' + UI.fmt(s.creditSum - s.outputTax) + '원</td><td>—</td></tr>' : '') +
            '<tr class="total"><th scope="row">연간 납부(환급)</th><td><b>' + UI.fmt(r.simplifiedPayable) + '원</b>' + (s.exempt ? '<br><small>4,800만원 미만 납부 면제</small>' : '') + '</td><td><b>' + gLabel + '</b></td></tr>' +
          '</tbody></table></div>' +
        '<p class="small"><b>손익분기 매입액:</b> ' + be + '</p>' +
        '<ul class="note-list">' +
          '<li>' + esc(r.notices.year) + '</li>' +
          '<li>' + esc(r.notices.period) + '</li>' +
          (r.invoiceIssuer ? '<li>' + esc(r.notices.invoice) + '</li>' : '') +
          '<li>' + esc(r.notices.noRefund) + '</li>' +
          '<li>' + esc(r.notices.excluded) + '</li>' +
        '</ul>' +
      '</div>';

    sweepEl.innerHTML =
      '<div class="card">' +
        '<h3 style="margin-top:0">매출 구간별 비교 (같은 업종·매입·카드 비중)</h3>' +
        '<div class="table-wrap"><table>' +
          '<thead><tr><th scope="col">연 매출</th><th scope="col">간이과세</th><th scope="col">일반과세</th><th scope="col">차이(일반−간이)</th></tr></thead><tbody>' +
          r.sweep.map(function (x) {
            return '<tr><td>' + UI.fmt(x.supply) + '원</td><td>' + UI.fmt(x.simplified) + '원' + (x.exempt ? ' <small>(면제)</small>' : '') + '</td><td>' +
              (x.general < 0 ? '환급 ' + UI.fmt(-x.general) : UI.fmt(x.general)) + '원</td><td>' + UI.fmt(x.diff) + '원</td></tr>';
          }).join('') +
        '</tbody></table></div>' +
        '<p class="note-list">1억 400만원 줄은 그 해 세액 비교용입니다. 그 매출이면 다음 해 7월부터는 일반과세만 가능합니다.</p>' +
      '</div>';

    if (copySrc) {
      copySrc.textContent = [
        '[세금셈] 간이과세 vs 일반과세 비교 (' + r.year + '년, 참고용)',
        '연 매출 ' + UI.fmt(r.supply) + '원 · 부가가치율 ' + UI.pct(r.valueAddedRate, 0) + ' · 매입 ' + UI.pct(r.purchaseRatio, 0) + ' · 카드 ' + UI.pct(r.cardRatio, 0),
        '간이과세 ' + UI.fmt(r.simplifiedPayable) + '원 / 일반과세 ' + gLabel,
        head,
        '손익분기 매입액: ' + (r.breakEvenPurchase === null ? '없음' : UI.fmt(r.breakEvenPurchase) + '원'),
        'https://haha4749-pixel.github.io/segeumsem/vat/compare/'
      ].join('\n');
    }
    // 결과 한 줄 복사 카드(카톡·메모에 바로 붙여넣기)
    UI.setLine('간이 vs 일반(' + r.year + '년): 연 매출 ' + UI.fmt(r.supply) + '원 → 간이 ' + UI.fmt(r.simplifiedPayable) + '원 / 일반 ' + gLabel + ' · ' + head + ' (세금셈 · 참고용)');
  }

  UI.bindExamples(form);
  UI.bind(form, render);
})();
