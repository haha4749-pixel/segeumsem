/* 단순경비율·기준경비율 종합소득세 추정 페이지 */
(function () {
  'use strict';
  if (!window.UI || !UI.guardData()) return;

  var form = document.getElementById('calc-form');
  var res = document.getElementById('result');
  var copySrc = document.getElementById('copy-src');
  var data = window.TAX_DATA;
  var er = data.expenseRate;
  var esc = UI.escapeHtml;
  var $ = function (id) { return document.getElementById(id); };

  // 업종 예시·구분 선택지는 데이터에서 생성
  // 선택지 값은 업종 코드(예시 버튼이 data-example 의 "preset":"940908" 로 지정)
  $('preset').innerHTML = er.examples.map(function (x, i) {
    return '<option value="' + esc(x.code) + '"' + (i === 0 ? ' selected' : '') + '>' + esc(x.code + ' ' + x.label) + '</option>';
  }).join('') + '<option value="custom">직접 입력</option>';
  $('group').innerHTML = er.groups.map(function (g) {
    return '<option value="' + esc(g.code) + '"' + (g.code === 'da' ? ' selected' : '') + '>' + esc(g.label) + '</option>';
  }).join('');

  function pctVal(v) { return Math.round(v * 1000) / 10; }
  function applyPreset() {
    var v = $('preset').value;
    if (v === 'custom') return;
    var x = er.examples.filter(function (e) { return e.code === v; })[0];
    if (!x) return;
    $('group').value = x.group;
    $('personal').checked = !!x.personalService;
    $('simple-base').value = pctVal(x.simpleBase);
    $('simple-excess').value = x.simpleExcess ? pctVal(x.simpleExcess) : '';
    $('standard').value = pctVal(x.standard);
    syncPersonal();
  }
  // 인적용역은 기장의무 판단 시 다군으로 고정(calc-core 와 같은 규칙) — 업종 구분 선택을 잠금
  function syncPersonal() {
    var on = $('personal').checked;
    if (on) $('group').value = er.personalServiceBookGroup;
    $('group').disabled = on;
  }
  $('preset').addEventListener('change', applyPreset);
  $('personal').addEventListener('change', syncPersonal);
  ['group', 'personal', 'simple-base', 'simple-excess', 'standard'].forEach(function (id) {
    $(id).addEventListener('input', function (e) { if (e.isTrusted) $('preset').value = 'custom'; });
  });
  applyPreset();

  // 세율표
  var tb = $('bracket-table');
  if (tb) {
    tb.innerHTML = data.incomeTax.brackets.map(function (b) {
      return '<tr><td>' + esc(b.label) + '</td><td>' + UI.pct(b.rate, 0) + '</td><td>' + UI.fmt(b.progressiveDeduction) + '원</td></tr>';
    }).join('');
  }

  function render() {
    var isNew = $('is-new').checked;
    $('prev-revenue').disabled = isNew;
    var input = {
      revenue: UI.readNum($('revenue')),
      prevRevenue: isNew ? 0 : UI.readNum($('prev-revenue')),
      isNew: isNew,
      group: $('group').value,
      personalService: $('personal').checked,
      simpleBase: UI.readNum($('simple-base')) / 100,
      simpleExcess: UI.readNum($('simple-excess')) / 100,
      standard: UI.readNum($('standard')) / 100,
      majorExpenses: UI.readNum($('major')),
      dependents: Number($('dependents').value || 1),
      withheld: UI.readNum($('withheld'))
    };
    if (!input.revenue) {
      res.innerHTML = '<div class="notice warn">올해 수입금액을 입력하면 바로 계산됩니다.</div>';
      if (copySrc) copySrc.textContent = '';
      return;
    }
    var r = TaxCalc.expenseRateEstimate(input, data);
    var d = r.detail;
    var methodLabel = r.method === 'simple' ? '단순경비율' : '기준경비율';
    var reason;
    if (r.revenue >= r.doubleEntryThreshold) reason = '올해 수입 ' + UI.fmt(r.revenue) + '원 ≥ 복식부기의무자 기준 ' + UI.fmt(r.doubleEntryThreshold) + '원 → 단순경비율 제외';
    else if (r.isNew) reason = '신규 사업자 · 올해 수입이 복식부기의무자 기준(' + UI.fmt(r.doubleEntryThreshold) + '원) 미만';
    else reason = '직전 연도 수입 ' + UI.fmt(r.prevRevenue) + '원 ' + (r.method === 'simple' ? '<' : '≥') + ' 기준 ' + UI.fmt(r.simpleRateLimit) + '원';

    var simpleParts = r.simple.parts.filter(function (p) { return p.amount > 0; }).map(function (p) {
      return UI.fmt(p.amount) + ' × ' + UI.pct(p.rate, 1);
    }).join(' + ');

    var settle = r.withheld > 0
      ? '<li class="total"><span class="k"><b>' + (r.settlement < 0 ? '환급 예상' : '추가납부 예상') + '</b><small>총부담 − 이미 낸 세금 ' + UI.fmt(r.withheld) + '원</small></span><span class="v">' + UI.fmt(Math.abs(r.settlement)) + '원</span></li>'
      : '';
    var penalty = '';
    if (r.noBookPenaltyType === 'no-book') penalty = '<div class="notice warn"><p><b>무기장가산세 약 ' + UI.fmt(r.noBookPenalty) + '원</b> — 간편장부대상자가 장부 없이 추계신고하면 산출세액의 20%가 붙습니다. ' + esc(r.notices.small) + '</p></div>';
    else if (r.noBookPenaltyType === 'double-entry-no-filing') penalty = '<div class="notice danger"><p><b>복식부기의무자입니다.</b> ' + esc(r.notices.doubleEntry) + '</p></div>';

    res.innerHTML =
      '<div class="result">' +
        '<p class="r-label">' + methodLabel + ' 적용 · ' + (r.bookType === 'double' ? '복식부기의무자' : '간편장부대상자') + '</p>' +
        '<p class="r-value">' + UI.fmt(d.total) + '<small>원</small></p>' +
        '<p class="r-sub">소득세 ' + UI.fmt(d.determinedTax) + '원 + 지방소득세 ' + UI.fmt(d.localTax) + '원 · 소득금액 ' + UI.fmt(r.income) + '원</p>' +
        '<div class="r-badges"><span class="badge">' + reason + '</span></div>' +
      '</div>' +
      penalty +
      '<div class="card" style="margin-top:0">' +
        '<div class="table-wrap"><table>' +
          '<thead><tr><th scope="col">방법</th><th scope="col">계산</th><th scope="col">소득금액</th></tr></thead><tbody>' +
            '<tr' + (r.method === 'simple' ? ' class="total"' : '') + '><th scope="row">단순경비율' + (r.method === 'simple' ? ' ✔' : '') + '</th><td>' + UI.fmt(r.revenue) + ' − (' + simpleParts + ')</td><td>' + UI.fmt(r.simple.income) + '원</td></tr>' +
            '<tr' + (r.method === 'standard' ? ' class="total"' : '') + '><th scope="row">기준경비율' + (r.method === 'standard' ? ' ✔' : '') + '</th><td>' + UI.fmt(r.revenue) + ' − 주요경비 ' + UI.fmt(r.standard.majorExpenses) + ' − ' + UI.fmt(r.revenue) + ' × ' + UI.pct(r.standard.rate, 1) + (r.standard.factor !== 1 ? ' × ½' : '') + ' = ' + UI.fmt(r.standard.raw) + '원' +
              (r.standard.capped ? '<br><small>배율 한도: 단순경비율 소득 × ' + r.standard.multiplier + ' = ' + UI.fmt(r.standard.cap) + '원 적용</small>' : '') + '</td><td>' + UI.fmt(r.standard.income) + '원</td></tr>' +
          '</tbody></table></div>' +
        '<ul class="breakdown">' +
          '<li><span class="k">소득금액 (' + methodLabel + ')</span><span class="v">' + UI.fmt(r.income) + '원</span></li>' +
          '<li><span class="k">기본공제<small>' + d.dependents + '명 × 150만원</small></span><span class="v neg">−' + UI.fmt(d.deductions.personal) + '원</span></li>' +
          '<li><span class="k"><b>과세표준</b></span><span class="v">' + UI.fmt(d.taxBase) + '원</span></li>' +
          '<li><span class="k">산출세액<small>세율 ' + UI.pct(d.bracket.rate, 0) + ' · 누진공제 ' + UI.fmt(d.bracket.progressiveDeduction) + '원</small></span><span class="v">' + UI.fmt(d.calculatedTax) + '원</span></li>' +
          '<li><span class="k">세액공제<small>표준세액공제 등</small></span><span class="v neg">−' + UI.fmt(d.credits.total) + '원</span></li>' +
          '<li><span class="k">지방소득세<small>결정세액 × 10%</small></span><span class="v">' + UI.fmt(d.localTax) + '원</span></li>' +
          '<li class="total"><span class="k"><b>총부담</b></span><span class="v">' + UI.fmt(d.total) + '원</span></li>' +
          settle +
        '</ul>' +
        '<ul class="note-list">' +
          '<li>' + esc(r.notices.rates) + '</li>' +
          (input.personalService ? '<li>' + esc(r.notices.split) + '</li>' : '') +
          '<li>' + esc(r.notices.multiplier) + '</li>' +
          '<li>' + esc(r.notices.newBusiness) + '</li>' +
        '</ul>' +
      '</div>';

    if (copySrc) {
      copySrc.textContent = [
        '[세금셈] 경비율 종합소득세 추정 (참고용)',
        '수입 ' + UI.fmt(r.revenue) + '원 · ' + methodLabel + ' · 소득금액 ' + UI.fmt(r.income) + '원',
        '총부담 ' + UI.fmt(d.total) + '원 (소득세 ' + UI.fmt(d.determinedTax) + ' + 지방세 ' + UI.fmt(d.localTax) + ')',
        r.noBookPenalty ? '무기장가산세 약 ' + UI.fmt(r.noBookPenalty) + '원' : '',
        'https://haha4749-pixel.github.io/segeumsem/income-tax/expense-rate/'
      ].filter(Boolean).join('\n');
    }
    // 결과 한 줄 복사 카드(카톡·메모에 바로 붙여넣기)
    UI.setLine('경비율 추정: 수입 ' + UI.fmt(r.revenue) + '원 · ' + methodLabel + ' → 소득금액 ' + UI.fmt(r.income) + '원 · 총부담 ' + UI.fmt(d.total) + '원' +
      (r.noBookPenalty ? ' · 무기장가산세 약 ' + UI.fmt(r.noBookPenalty) + '원' : '') + ' (세금셈 · 참고용)');
  }

  UI.bindExamples(form);
  UI.bind(form, render);
})();
