/* 세금셈 — 화면 공통 유틸 (포맷·이벤트·복사·D-day) */
(function () {
  'use strict';

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  // 천 단위 콤마 — toLocaleString 은 실행 환경(ICU)에 따라 결과가 달라질 수 있어 직접 처리
  function fmt(n) {
    var v = Number(n);
    if (!isFinite(v)) v = 0;
    v = Math.round(v);
    var neg = v < 0;
    var s = String(Math.abs(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (neg ? '-' : '') + s;
  }
  function won(n) { return fmt(n) + '원'; }
  function pct(n, digits) {
    var v = Number(n) * 100;
    if (!isFinite(v)) return '0%';
    var d = typeof digits === 'number' ? digits : 2;
    var s = v.toFixed(d);
    if (s.indexOf('.') >= 0) s = s.replace(/0+$/, '').replace(/\.$/, '');
    return s + '%';
  }
  function readNum(el, fallback) {
    if (!el) return fallback || 0;
    var v = Number(String(el.value).replace(/[,\s]/g, ''));
    return isFinite(v) ? v : (fallback || 0);
  }
  function debounce(fn, wait) {
    var t = null;
    return function () {
      var args = arguments, ctx = this;
      clearTimeout(t);
      t = setTimeout(function () { fn.apply(ctx, args); }, wait == null ? 250 : wait);
    };
  }
  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function rows(items) {
    return items.map(function (it) {
      var cls = it.total ? 'total' : '';
      return '<li class="' + cls + '"><span class="k">' + it.k +
        (it.sub ? '<small>' + it.sub + '</small>' : '') +
        '</span><span class="v' + (it.neg ? ' neg' : '') + '">' + it.v + '</span></li>';
    }).join('');
  }

  // 입력 폼 공통 배선: 값이 바뀔 때마다 render 실행 (버튼 없음)
  function bind(formEl, render) {
    if (!formEl) return;
    var run = debounce(render, 200);
    formEl.addEventListener('input', run);
    formEl.addEventListener('change', run);
    formEl.addEventListener('submit', function (e) { e.preventDefault(); render(); });
    render();
  }

  // 예시값 버튼: <button data-example='{"gross":3000000}'>
  function bindExamples(scope) {
    $all('[data-example]', scope || document).forEach(function (btn) {
      btn.addEventListener('click', function () {
        var data;
        try { data = JSON.parse(btn.getAttribute('data-example')); } catch (e) { return; }
        Object.keys(data).forEach(function (id) {
          var el = document.getElementById(id);
          if (!el) return;
          if (el.type === 'radio') {
            var r = document.querySelector('input[name="' + el.name + '"][value="' + data[id] + '"]');
            if (r) { r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); }
          } else if (el.type === 'checkbox') {
            el.checked = !!data[id];
            el.dispatchEvent(new Event('change', { bubbles: true }));
          } else {
            el.value = data[id];
            el.dispatchEvent(new Event('input', { bubbles: true }));
            // <select>는 change 로 연동되는 동작(예: 업종 프리셋 → 경비율 채우기)이 있어 change 도 보냄
            if (el.tagName === 'SELECT') el.dispatchEvent(new Event('change', { bubbles: true }));
          }
        });
      });
    });
  }

  // 결과 복사: <button data-copy="#result-text">
  function bindCopy() {
    $all('[data-copy]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var target = document.querySelector(btn.getAttribute('data-copy'));
        if (!target) return;
        var text = (target.innerText || target.textContent || '').trim();
        var done = function () {
          var old = btn.textContent;
          btn.textContent = '복사됨';
          setTimeout(function () { btn.textContent = old; }, 1400);
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(done, fallback);
        } else { fallback(); }
        function fallback() {
          var ta = document.createElement('textarea');
          ta.value = text; ta.setAttribute('readonly', '');
          ta.style.position = 'fixed'; ta.style.opacity = '0';
          document.body.appendChild(ta); ta.select();
          try { document.execCommand('copy'); done(); } catch (e) {}
          document.body.removeChild(ta);
        }
      });
    });
  }

  // 신고 시즌 D-day (한국 시간 기준 날짜만 비교)
  function dday() {
    $all('[data-dday]').forEach(function (el) {
      var target = new Date(el.getAttribute('data-dday') + 'T00:00:00+09:00');
      var now = new Date();
      var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      var t = new Date(target.getFullYear(), target.getMonth(), target.getDate());
      var days = Math.round((t - today) / 86400000);
      var label = days > 0 ? 'D-' + days : (days === 0 ? 'D-Day' : 'D+' + Math.abs(days));
      var span = el.querySelector('[data-dday-value]');
      if (span) span.textContent = label;
    });
  }

  function guardData() {
    if (!window.TAX_DATA || !window.TaxCalc) {
      $all('[data-calc-root]').forEach(function (root) {
        root.innerHTML = '<div class="notice danger" role="alert"><b>계산 데이터를 불러오지 못했습니다.</b>' +
          ' 페이지를 새로 고치고, 계속되면 assets/js/tax-data.js 파일이 있는지 확인해 주세요.</div>';
      });
      return false;
    }
    return true;
  }

  window.UI = {
    $: $, $all: $all, fmt: fmt, won: won, pct: pct, readNum: readNum,
    debounce: debounce, escapeHtml: escapeHtml, rows: rows, bind: bind,
    bindExamples: bindExamples, bindCopy: bindCopy, guardData: guardData
  };

  document.addEventListener('DOMContentLoaded', function () {
    dday();
    bindCopy();
  });
})();
