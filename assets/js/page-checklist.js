/* 절세 체크리스트 페이지 */
(function () {
  'use strict';
  if (!window.UI || !UI.guardData()) return;

  var form = document.getElementById('calc-form');
  var res = document.getElementById('result');
  var copySrc = document.getElementById('copy-src');
  var data = window.TAX_DATA;
  var esc = UI.escapeHtml;
  var $ = function (id) { return document.getElementById(id); };

  $('group').innerHTML = data.expenseRate.groups.map(function (g) {
    return '<option value="' + esc(g.code) + '"' + (g.code === 'da' ? ' selected' : '') + '>' + esc(g.label) + '</option>';
  }).join('');

  // 인적용역(940***)이면 기장의무 판단은 다군 고정 — 업종 구분 선택을 잠금(calc-core 와 같은 규칙)
  function syncPersonal() {
    var on = $('personal').checked;
    if (on) $('group').value = data.expenseRate.personalServiceBookGroup;
    $('group').disabled = on;
  }
  $('personal').addEventListener('change', syncPersonal);
  syncPersonal();

  var BADGE = {
    todo: ['warn', '할 일'],
    done: ['ok', '완료'],
    na: ['info', '해당 없음'],
    check: ['info', '확인']
  };

  function render() {
    var isNew = $('is-new').checked;
    $('prev-revenue').disabled = isNew;
    var r = TaxCalc.taxChecklist({
      incomeAmount: UI.readNum($('income')),
      revenue: UI.readNum($('revenue')),
      prevRevenue: isNew ? 0 : UI.readNum($('prev-revenue')),
      isNew: isNew,
      group: $('group').value,
      personalService: $('personal').checked,
      bookkeeping: $('book').value,
      yellowUmbrella: UI.readNum($('yy')),
      pensionAccount: UI.readNum($('pension')),
      cardSales: UI.readNum($('card')),
      rentalOnly: $('rental').checked,
      year: data.meta.effectiveYear
    }, data);

    var list = r.items.map(function (it) {
      var b = BADGE[it.status] || BADGE.check;
      return '<li class="check-item">' +
        '<div><span class="badge ' + b[0] + '">' + b[1] + '</span> <b>' + esc(it.title) + '</b>' +
        (it.amount !== null ? ' <span class="v">약 ' + UI.fmt(it.amount) + '원</span>' : '') + '</div>' +
        (it.note ? '<div class="small">' + esc(it.note) + '</div>' : '') +
        '<div class="small muted">' + esc(it.tip) + ' · 근거: ' + esc(it.basis) + '</div>' +
      '</li>';
    }).join('');

    res.innerHTML =
      '<div class="result' + (r.todoCount ? '' : ' result--neutral') + '">' +
        '<p class="r-label">할 일 ' + r.todoCount + '개 · 현재 예상 총부담 ' + UI.fmt(r.current.total) + '원</p>' +
        '<p class="r-value">' + UI.fmt(r.potentialSaving) + '<small>원</small></p>' +
        '<p class="r-sub">노란우산·연금계좌·기장세액공제를 모두 챙기면 줄어들 수 있는 세금(항목별 추정의 단순 합)</p>' +
        (r.doubleEntryDuty ? '<div class="r-badges"><span class="badge">복식부기의무자</span></div>' : '') +
      '</div>' +
      '<div class="card" style="margin-top:0">' +
        '<ul class="check-list">' + list + '</ul>' +
        '<ul class="note-list">' + r.notes.map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('') + '</ul>' +
      '</div>';

    if (copySrc) {
      copySrc.textContent = ['[세금셈] 절세 체크리스트 (참고용)'].concat(r.items.map(function (it) {
        var b = BADGE[it.status] || BADGE.check;
        return '- [' + b[1] + '] ' + it.title + (it.amount !== null ? ' 약 ' + UI.fmt(it.amount) + '원' : '') + (it.note ? ' — ' + it.note : '');
      })).concat(['https://haha4749-pixel.github.io/segeumsem/tax-saving/checklist/']).join('\n');
    }
    // 결과 한 줄 복사 카드(카톡·메모에 바로 붙여넣기)
    UI.setLine('절세 체크리스트: 할 일 ' + r.todoCount + '개' +
      ' · 모두 챙기면 약 ' + UI.fmt(r.potentialSaving) + '원 절세 가능 · 현재 예상 총부담 ' + UI.fmt(r.current.total) + '원 (세금셈 · 추정치)');
  }

  UI.bind(form, render);
})();
