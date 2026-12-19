/* 절세 시뮬레이터 페이지 */
(function () {
  'use strict';
  if (!window.UI || !UI.guardData()) return;

  var form = document.getElementById('calc-form');
  var res = document.getElementById('result');
  var copySrc = document.getElementById('copy-src');
  var data = window.TAX_DATA;

  function render() {
    var income = UI.readNum(document.getElementById('income-amount'));
    var dependents = Number((document.getElementById('dependents') || {}).value || 1);
    var children = Number((document.getElementById('children') || {}).value || 0);
    var yy = UI.readNum(document.getElementById('yellow-umbrella'));
    var pension = UI.readNum(document.getElementById('pension'));

    if (!income) {
      res.innerHTML = '<div class="notice warn">종합소득금액을 입력하면 바로 계산됩니다.</div>';
      if (copySrc) copySrc.textContent = '';
      return;
    }

    var r = TaxCalc.taxSaving({
      incomeAmount: income, dependents: dependents, children: children,
      yellowUmbrella: yy, pensionAccount: pension
    }, data);

    var saved = r.savedTotal;
    var zero = saved <= 0;

    res.innerHTML =
      '<div class="result' + (zero ? ' result--neutral' : '') + '">' +
        '<p class="r-label">줄어드는 세금 (지방소득세 포함)</p>' +
        '<p class="r-value">' + UI.fmt(saved) + '<small>원</small></p>' +
        '<p class="r-sub">총부담 ' + UI.fmt(r.before.total) + '원 → ' + UI.fmt(r.after.total) + '원 · 내 한계세율 ' + UI.pct(r.marginalRate, 0) + '</p>' +
        '<div class="r-badges">' +
          '<span class="badge">노란우산 ' + UI.fmt(r.savedYellowUmbrella) + '원</span>' +
          '<span class="badge">연금계좌 ' + UI.fmt(r.savedPension) + '원</span>' +
        '</div>' +
      '</div>' +
      '<div class="card" style="margin-top:0">' +
        '<h2 style="margin-top:0;font-size:1rem">넣기 전 / 넣은 뒤</h2>' +
        '<div class="table-wrap" style="margin-bottom:8px">' +
          '<table>' +
            '<thead><tr><th>항목</th><th class="num">지금</th><th class="num">넣은 뒤</th></tr></thead>' +
            '<tbody>' +
              '<tr><td>과세표준</td><td class="num">' + UI.fmt(r.before.taxBase) + '</td><td class="num">' + UI.fmt(r.after.taxBase) + '</td></tr>' +
              '<tr><td>산출세액</td><td class="num">' + UI.fmt(r.before.calculatedTax) + '</td><td class="num">' + UI.fmt(r.after.calculatedTax) + '</td></tr>' +
              '<tr><td>세액공제</td><td class="num">' + UI.fmt(r.before.credits.total) + '</td><td class="num">' + UI.fmt(r.after.credits.total) + '</td></tr>' +
              '<tr><td>결정세액</td><td class="num">' + UI.fmt(r.before.determinedTax) + '</td><td class="num">' + UI.fmt(r.after.determinedTax) + '</td></tr>' +
              '<tr><td>지방소득세</td><td class="num">' + UI.fmt(r.before.localTax) + '</td><td class="num">' + UI.fmt(r.after.localTax) + '</td></tr>' +
              '<tr><td><b>총부담</b></td><td class="num"><b>' + UI.fmt(r.before.total) + '</b></td><td class="num"><b>' + UI.fmt(r.after.total) + '</b></td></tr>' +
            '</tbody>' +
          '</table>' +
        '</div>' +
        '<ul class="breakdown">' +
          '<li><span class="k">노란우산 납입<small>한도 ' + UI.fmt(r.yellowUmbrella.limit) + '원 · ' + r.yellowUmbrella.limitLabel + '</small></span><span class="v">' + UI.fmt(r.yellowUmbrella.paid) + '원</span></li>' +
          '<li><span class="k">노란우산으로 줄어든 세금<small>소득공제 · 한계세율 적용</small></span><span class="v">' + UI.fmt(r.savedYellowUmbrella) + '원</span></li>' +
          '<li><span class="k">연금계좌 납입<small>한도 900만원 · 공제율 ' + UI.pct(r.pensionAccount.rate, 0) + '</small></span><span class="v">' + UI.fmt(r.pensionAccount.paid) + '원</span></li>' +
          '<li><span class="k">연금계좌로 줄어든 세금<small>세액공제 + 지방소득세 효과</small></span><span class="v">' + UI.fmt(r.savedPension) + '원</span></li>' +
          '<li class="total"><span class="k"><b>합계 절세액</b></span><span class="v">' + UI.fmt(saved) + '원</span></li>' +
        '</ul>' +
        '<details class="steps">' +
          '<summary>계산 과정 보기</summary>' +
          '<div class="steps-body">' +
            '<span class="formula">과세표준(전) = ' + UI.fmt(r.before.incomeAmount) + ' − 기본공제 ' + UI.fmt(r.before.deductions.personal) + ' = ' + UI.fmt(r.before.taxBase) + '원</span>' +
            '<span class="formula">과세표준(후) = ' + UI.fmt(r.after.incomeAmount) + ' − 기본공제 ' + UI.fmt(r.after.deductions.personal) + ' − 노란우산 ' + UI.fmt(r.after.deductions.yellowUmbrella) + ' = ' + UI.fmt(r.after.taxBase) + '원</span>' +
            '<span class="formula">총부담 차이 = ' + UI.fmt(r.before.total) + ' − ' + UI.fmt(r.after.total) + ' = ' + UI.fmt(saved) + '원</span>' +
            '<p class="note-list" style="margin-top:8px">노란우산 소득공제 → 과세표준 감소 → 산출세액 감소, 연금계좌는 산출세액에서 직접 차감. 지방소득세(10%)는 결정세액에 붙으므로 절세액에도 함께 반영됩니다.</p>' +
          '</div>' +
        '</details>' +
      '</div>' +
      '<div class="notice">' +
        '<p><b>이 조합이 최선인지는 소득 구간에 따라 다릅니다.</b> 한계세율이 낮으면(6%) 노란우산의 1만원당 효과가 작고, 연금계좌의 고정 공제율이 더 유리합니다. 반대로 소득이 높으면 노란우산 한도가 줄어 연금계좌 비중이 커집니다.</p>' +
        '<p style="margin:0"><a href="../../income-tax/estimate/index.html">→ 공제 전 세금부터 확인하기</a></p>' +
      '</div>' +
      (yy > r.yellowUmbrella.limit ? '<div class="notice warn">노란우산 납입액 중 한도를 넘는 ' + UI.fmt(r.yellowUmbrella.overLimit) + '원은 공제되지 않았습니다.</div>' : '') +
      (pension > r.pensionAccount.limit ? '<div class="notice warn">연금계좌 납입액 중 한도를 넘는 ' + UI.fmt(r.pensionAccount.overLimit) + '원은 세액공제되지 않았습니다.</div>' : '') +
      (saved === 0 ? '<div class="notice">낼 세금이 없거나 공제 한도가 0이라 절세 효과가 0원입니다. 소득금액과 납입액을 확인하세요.</div>' : '');

    if (copySrc) {
      copySrc.textContent =
        '[절세 시뮬레이션]\n' +
        '종합소득금액 ' + UI.fmt(income) + '원\n' +
        '노란우산 ' + UI.fmt(yy) + '원 (한도 ' + UI.fmt(r.yellowUmbrella.limit) + '원) → 절세 ' + UI.fmt(r.savedYellowUmbrella) + '원\n' +
        '연금계좌 ' + UI.fmt(pension) + '원 (공제율 ' + UI.pct(r.pensionAccount.rate, 0) + ') → 절세 ' + UI.fmt(r.savedPension) + '원\n' +
        '총부담 ' + UI.fmt(r.before.total) + '원 → ' + UI.fmt(r.after.total) + '원 (절세 ' + UI.fmt(saved) + '원)\n' +
        '(세금셈 · 기준일 2026-12-17 · 추정치)';
    }
    // 결과 한 줄 복사 카드(카톡·메모에 바로 붙여넣기)
    UI.setLine('절세 시뮬레이션: 노란우산 ' + UI.fmt(yy) + '원 + 연금계좌 ' + UI.fmt(pension) + '원 → 세금 ' + UI.fmt(saved) + '원 감소(총부담 ' +
      UI.fmt(r.before.total) + '원 → ' + UI.fmt(r.after.total) + '원) (세금셈 · 추정치)');
  }

  UI.bindExamples(form);
  UI.bind(form, render);
})();
