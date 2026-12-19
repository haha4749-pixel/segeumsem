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
  // 숫자 입력 정리(모바일 키패드·붙여넣기): 전각 숫자 → 반각, 콤마·공백 제거, 앞의 ₩ · 뒤의 원/% 제거
  //   예) "₩ 3,000,000원" → "3000000", "１２３" → "123", "64.1 %" → "64.1"
  function normalizeNum(s) {
    if (s === null || s === undefined) return '';
    var out = String(s).replace(/[\uFF10-\uFF19]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xFF10 + 48); })
      .replace(/\uFF0E/g, '.').replace(/\uFF0C/g, ',').replace(/\uFF05/g, '%');
    return out.replace(/[\s,]/g, '').replace(/^[₩\uFFE6]+/, '').replace(/(원|%)$/, '');
  }
  // 숫자로 바꾼다. 빈 칸은 0(예전과 같음). "300만", "1억 2,000만원" 같은 만·억 단위도 받는다. 못 읽으면 NaN.
  function parseNum(s) {
    var n = normalizeNum(s);
    if (n === '') return 0;
    if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(n)) return Number(n);
    var m = /^(?:(\d+(?:\.\d+)?)억)?(?:(\d+(?:\.\d+)?)만)?(\d+)?$/.exec(n);
    if (m && (m[1] || m[2])) {
      return Math.round((Number(m[1] || 0) * 100000000) + (Number(m[2] || 0) * 10000) + Number(m[3] || 0));
    }
    return NaN;
  }
  // "1234567" → "1,234,567", "300만" → "3,000,000". 숫자로 읽을 수 없으면 받은 값 그대로(사용자 입력을 지우지 않음)
  function groupDigits(s) {
    var raw = s === null || s === undefined ? '' : String(s);
    var n = normalizeNum(raw);
    if (n === '') return raw;
    var m = /^(\d+)(\.\d*)?$/.exec(n);
    if (!m) {
      var v = parseNum(raw);
      if (!isFinite(v) || v < 0 || /^[+-]?(\d+\.?\d*|\.\d+)$/.test(n)) return raw;
      m = [null, String(v), ''];
    }
    var int = m[1].replace(/^0+(?=\d)/, '');
    return int.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (m[2] || '');
  }
  function readNum(el, fallback) {
    if (!el) return fallback || 0;
    var v = parseNum(el.value);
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
  // render 끝나면 한 줄 요약 카드를 맞춘다: 페이지가 이번 render 에서 UI.setLine 을 부르지 않았으면(입력 부족 등) 비운다
  function bind(formEl, render) {
    if (!formEl) return;
    function renderAll() {
      lineTouched = false;
      render();
      if (!lineTouched) setLine('');
    }
    var run = debounce(renderAll, 200);
    formEl.addEventListener('input', run);
    formEl.addEventListener('change', run);
    formEl.addEventListener('submit', function (e) { e.preventDefault(); renderAll(); });
    renderAll();
  }

  // 결과 한 줄 복사 카드: <p id="copy-line"> + <button id="copy-line-btn" data-copy="#copy-line">
  var LINE_EMPTY = '값을 넣으면 카톡·메모에 붙여넣을 한 줄 요약이 여기에 나옵니다.';
  var lineTouched = false;
  function setLine(text) {
    lineTouched = true;
    var p = document.getElementById('copy-line');
    var b = document.getElementById('copy-line-btn');
    var t = String(text || '').replace(/\s*\n\s*/g, ' ').trim();
    if (p) {
      p.textContent = t || LINE_EMPTY;
      p.setAttribute('data-empty', t ? '0' : '1');
    }
    if (b) b.disabled = !t;
    return t;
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
            el.value = el.getAttribute('data-num') === 'won' ? groupDigits(data[id]) : data[id];
            el.dispatchEvent(new Event('input', { bubbles: true }));
            // <select>는 change 로 연동되는 동작(예: 업종 프리셋 → 경비율 채우기)이 있어 change 도 보냄
            if (el.tagName === 'SELECT') el.dispatchEvent(new Event('change', { bubbles: true }));
          }
        });
      });
    });
  }

  // 결과 복사: <button data-copy="#result-text">
  function selectText(node) { // 복사가 막힌 브라우저: 길게 눌러 복사할 수 있게 문장을 선택해 둔다
    try {
      if (node.hidden) return;
      var range = document.createRange();
      range.selectNodeContents(node);
      var sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
    } catch (e) { /* 무시 */ }
  }
  function bindCopy() {
    $all('[data-copy]').forEach(function (btn) {
      var label = btn.textContent;
      btn.addEventListener('click', function () {
        var target = document.querySelector(btn.getAttribute('data-copy'));
        if (!target || btn.disabled) return;
        var text = (target.innerText || target.textContent || '').trim();
        if (!text) return;
        var settled = false, timer = null;
        function finish(ok) {
          if (settled) return;
          settled = true; clearTimeout(timer);
          if (!ok) { selectText(target); btn.textContent = '선택됨 · 길게 눌러 복사'; }
          else btn.textContent = '복사됨';
          clearTimeout(btn._t);
          btn._t = setTimeout(function () { btn.textContent = label; }, ok ? 1400 : 2600);
        }
        function fallback() {
          if (settled) return;
          var ok = false;
          var ta = document.createElement('textarea');
          ta.value = text; ta.setAttribute('readonly', '');
          ta.style.position = 'fixed'; ta.style.opacity = '0';
          document.body.appendChild(ta); ta.select();
          try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
          document.body.removeChild(ta);
          finish(ok);
        }
        if (navigator.clipboard && navigator.clipboard.writeText && window.isSecureContext !== false) {
          // 권한 창·백그라운드 탭에서 writeText 가 끝나지 않는 경우가 있어 1.5초 안에 답이 없으면 폴백
          timer = setTimeout(fallback, 1500);
          navigator.clipboard.writeText(text).then(function () { finish(true); }, fallback);
        } else { fallback(); }
      });
    });
  }

  // 모바일 입력 편의
  // Enter(키패드의 '다음') → 같은 폼의 다음 입력칸, 마지막 칸이면 키패드를 닫고 결과로 이동
  function focusables(form) {
    return $all('input, select', form).filter(function (el) {
      return !el.disabled && el.type !== 'hidden' && el.type !== 'checkbox' && el.type !== 'radio' && el.offsetParent !== null;
    });
  }
  function onEnter(e) {
    if (e.key !== 'Enter' || e.isComposing) return;
    var el = e.target;
    if (!el || el.tagName !== 'INPUT' || !el.hasAttribute('data-num') || !el.form) return;
    e.preventDefault();
    var list = focusables(el.form);
    var i = list.indexOf(el);
    if (i >= 0 && i < list.length - 1) { list[i + 1].focus(); return; }
    el.blur();
    var res = document.getElementById('result');
    if (res && res.scrollIntoView) res.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }
  // 원 단위 칸은 입력을 마치면 천단위 콤마로 보기 좋게 바꾼다(계산값은 같음)
  function onBlurNum(e) {
    var el = e.target;
    if (!el || !el.getAttribute || el.getAttribute('data-num') !== 'won') return;
    var g = groupDigits(el.value);
    if (g !== el.value) el.value = g;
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
    normalizeNum: normalizeNum, parseNum: parseNum, groupDigits: groupDigits, setLine: setLine,
    debounce: debounce, escapeHtml: escapeHtml, rows: rows, bind: bind,
    bindExamples: bindExamples, bindCopy: bindCopy, guardData: guardData
  };

  document.addEventListener('DOMContentLoaded', function () {
    dday();
    bindCopy();
    document.addEventListener('keydown', onEnter);
    document.addEventListener('focusout', onBlurNum);
  });
})();
