/* 3.3% 실수령 계산기 페이지 */
(function () {
  'use strict';
  if (!window.UI || !UI.guardData()) return;

  var form = document.getElementById('calc-form');
  var res = document.getElementById('result');
  var annual = document.getElementById('annual');
  var other = document.getElementById('other88');
  var copySrc = document.getElementById('copy-src');

  function render() {
    var grossEl = document.getElementById('gross');
    var countEl = document.getElementById('count');
    var gross = UI.readNum(grossEl);
    var count = Math.max(1, Math.round(UI.readNum(countEl, 1)));

    if (!gross) {
      res.innerHTML = '<div class="notice warn">지급액을 입력하면 바로 계산됩니다. (예: 3,000,000)</div>';
      annual.innerHTML = '';
      other.innerHTML = '';
      if (copySrc) copySrc.textContent = '';
      return;
    }

    var r = TaxCalc.freelance33({ gross: gross, count: count }, window.TAX_DATA);
    var p = r.perPayment;

    res.innerHTML =
      '<div class="result">' +
        '<p class="r-label">실수령액 (1회)</p>' +
        '<p class="r-value">' + UI.fmt(p.net) + '<small>원</small></p>' +
        '<p class="r-sub">지급액 ' + UI.fmt(p.gross) + '원에서 ' + UI.fmt(p.withheld) + '원(' + UI.pct(p.rate, 2) + ') 차감</p>' +
      '</div>' +
      '<div class="card" style="margin-top:0">' +
        '<ul class="breakdown">' +
          '<li><span class="k">지급액 (세전)</span><span class="v">' + UI.fmt(p.gross) + '원</span></li>' +
          '<li><span class="k">소득세<small>지급액 × 3%</small></span><span class="v neg">−' + UI.fmt(p.incomeTax) + '원</span></li>' +
          '<li><span class="k">지방소득세<small>소득세 × 10% (지급액 × 0.3%)</small></span><span class="v neg">−' + UI.fmt(p.localTax) + '원</span></li>' +
          '<li class="total"><span class="k">실수령액</span><span class="v">' + UI.fmt(p.net) + '원</span></li>' +
        '</ul>' +
        '<details class="steps">' +
          '<summary>계산 과정 보기</summary>' +
          '<div class="steps-body">' +
            '<span class="formula">소득세 = ' + UI.fmt(p.gross) + ' × 3% = ' + UI.fmt(p.incomeTax) + '원 (원 미만 절사)</span>' +
            '<span class="formula">지방소득세 = ' + UI.fmt(p.incomeTax) + ' × 10% = ' + UI.fmt(p.localTax) + '원</span>' +
            '<span class="formula">실수령액 = ' + UI.fmt(p.gross) + ' − ' + UI.fmt(p.incomeTax) + ' − ' + UI.fmt(p.localTax) + ' = ' + UI.fmt(p.net) + '원</span>' +
            '<p class="note-list" style="margin-top:8px">근거: 소득세법 제129조제1항제3호(사업소득 3%), 지방세법 제103조의3(소득세의 10%)</p>' +
          '</div>' +
        '</details>' +
      '</div>';

    if (count > 1) {
      annual.innerHTML =
        '<div class="card">' +
          '<h2 style="margin-top:0;font-size:1rem">연간 합계 (' + count + '회)</h2>' +
          '<ul class="breakdown">' +
            '<li><span class="k">총 지급액</span><span class="v">' + UI.fmt(r.annual.gross) + '원</span></li>' +
            '<li><span class="k">원천징수 합계<small>소득세 ' + UI.fmt(r.annual.incomeTax) + ' + 지방소득세 ' + UI.fmt(r.annual.localTax) + '</small></span><span class="v neg">−' + UI.fmt(r.annual.withheld) + '원</span></li>' +
            '<li class="total"><span class="k">연간 실수령 합계</span><span class="v">' + UI.fmt(r.annual.net) + '원</span></li>' +
          '</ul>' +
          '<p class="note-list">월평균 실수령액 약 ' + UI.fmt(r.annual.net / count) + '원</p>' +
        '</div>';
    } else {
      annual.innerHTML = '';
    }

    var o = TaxCalc.otherIncome88(gross, window.TAX_DATA);
    var diff = p.net - o.net;
    other.innerHTML =
      '<div class="card">' +
        '<h2 style="margin-top:0;font-size:1rem">같은 금액을 기타소득(8.8%)으로 받으면?</h2>' +
        '<ul class="breakdown">' +
          '<li><span class="k">기타소득세<small>소득금액(지급액의 40%) × 20%</small></span><span class="v neg">−' + UI.fmt(o.incomeTax) + '원</span></li>' +
          '<li><span class="k">지방소득세<small>기타소득세 × 10%</small></span><span class="v neg">−' + UI.fmt(o.localTax) + '원</span></li>' +
          '<li class="total"><span class="k">실수령액 (8.8% 기준)</span><span class="v">' + UI.fmt(o.net) + '원</span></li>' +
        '</ul>' +
        '<p class="note-list">3.3% 기준보다 <b>' + UI.fmt(Math.abs(diff)) + '원 ' + (diff >= 0 ? '더' : '덜') + '</b> 받습니다. ' +
        '어느 쪽이 적용되는지는 소득의 성격(계속·반복 vs 일시·우발)으로 정해지며, 유리한 쪽을 골라 신고할 수 있는 문제가 아닙니다.</p>' +
        '<details class="steps"><summary>8.8% 계산 과정</summary><div class="steps-body">' +
          '<span class="formula">소득금액 = ' + UI.fmt(gross) + ' × (1 − 60%) = ' + UI.fmt(o.incomeAmount) + '원</span>' +
          '<span class="formula">기타소득세 = ' + UI.fmt(o.incomeAmount) + ' × 20% = ' + UI.fmt(o.incomeTax) + '원</span>' +
          '<span class="formula">실수령액 = ' + UI.fmt(gross) + ' − ' + UI.fmt(o.withheld) + ' = ' + UI.fmt(o.net) + '원</span>' +
          '<p class="note-list" style="margin-top:8px">근거: 소득세법 제21조·제129조(기타소득 20%), 필요경비 60% 인정 시 실효 8.8%</p>' +
        '</div></details>' +
      '</div>';
    if (copySrc) {
      copySrc.textContent =
        '[3.3% 실수령 계산]\n' +
        '지급액 ' + UI.fmt(p.gross) + '원\n' +
        '소득세(3%) ' + UI.fmt(p.incomeTax) + '원\n' +
        '지방소득세(0.3%) ' + UI.fmt(p.localTax) + '원\n' +
        '실수령액 ' + UI.fmt(p.net) + '원' +
        (count > 1 ? '\n연간(' + count + '회) 실수령 ' + UI.fmt(r.annual.net) + '원' : '') +
        '\n(세금셈 · 기준일 2026-12-17 · 참고용)';
    }
    // 결과 한 줄 복사 카드(카톡·메모에 바로 붙여넣기)
    UI.setLine('3.3% 실수령: 지급액 ' + UI.fmt(p.gross) + '원 → 실수령 ' + UI.fmt(p.net) + '원(원천징수 ' + UI.fmt(p.withheld) + '원)' +
      (count > 1 ? ' · 연 ' + count + '회 실수령 ' + UI.fmt(r.annual.net) + '원' : '') + ' (세금셈 · 참고용)');
  }

  UI.bindExamples(form);
  UI.bind(form, render);
})();
