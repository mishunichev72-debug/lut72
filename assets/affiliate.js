// Блок «Что пригодится для этого этапа» — реферальная программа Яндекс Маркета.
// Конфиг: assets/affiliate.json. Блок показывается только если:
//   - в конфиге вписан clid (площадка lut72.ru прошла модерацию в Яндекс Дистрибуции),
//   - и хотя бы у одного товара рубрики вписана реферальная ссылка (поле "u").
// Пока ссылки не вписаны — скрипт молчит: ничего не рендерит и не грузит.
// Клик по товару шлёт цель «JavaScript-событие» ym_click в Яндекс Метрику
// (параметры: calc — калькулятор, product — товар) и открывает ссылку в новой вкладке.
// Все ссылки — target=_blank, rel="nofollow sponsored noopener" (партнёрские, без передачи веса).
(function(){
  var V = '20261207a';
  function $(s){ return document.querySelector(s); }
  if (window.__AFFILIATE_INIT) return;
  window.__AFFILIATE_INIT = true;
  fetch('assets/affiliate.json?v=' + V)
    .then(function(r){ return r && r.ok ? r.json() : null; })
    .catch(function(){ return null; })
    .then(function(cfg){
      if (!cfg || !cfg.clid) return;
      var calc = $('[data-calc]');
      if (!calc) return;
      var ctype = calc.getAttribute('data-calc');
      var block = cfg.blocks && cfg.blocks[ctype];
      if (!block) return;
      var items = (block.items || []).filter(function(it){ return it && it.n && it.u; });
      if (!items.length) return;
      var css = document.createElement('style');
      css.id = 'affiliate-css';
      css.textContent =
        '.affiliate{margin:18px 0;border:1px solid var(--line);border-radius:var(--radius);background:var(--card);padding:14px 16px}' +
        '.affiliate h2{font-size:17px;margin-bottom:2px}' +
        '.affiliate .affsub{color:var(--muted);font-size:13px;margin-bottom:8px}' +
        '.affiliate .affitems{display:flex;flex-direction:column}' +
        '.affiliate a.afflink{display:flex;justify-content:space-between;gap:10px;align-items:baseline;padding:9px 0;border-bottom:1px dashed var(--line);color:var(--ink);text-decoration:none;font-size:15px}' +
        '.affiliate a.afflink:last-of-type{border-bottom:0}' +
        '.affiliate a.afflink:hover .affname{color:var(--acc);text-decoration:underline}' +
        '.affiliate .affname{font-weight:600}' +
        '.affiliate .affgo{color:var(--muted);font-size:12.5px;white-space:nowrap}' +
        '.affiliate .affad{color:var(--muted);font-size:11.5px;margin-top:10px}';
      document.head.appendChild(css);
      var html = '<h2>' + block.title + '</h2><p class="affsub">' + block.sub + '</p><div class="affitems">';
      for (var i = 0; i < items.length; i++) {
        html += '<a class="afflink" href="' + items[i].u + '" target="_blank" rel="nofollow sponsored noopener" data-n="' + items[i].n.replace(/"/g, '&quot;') + '">' +
                '<span class="affname">' + items[i].n + '</span>' +
                '<span class="affgo">Маркет · ПВЗ у дома →</span></a>';
      }
      html += '</div><p class="affad">Реклама. Информация о рекламодателе — на market.yandex.ru</p>';
      var el = document.createElement('section');
      el.className = 'affiliate noprint';
      el.setAttribute('data-affiliate', ctype);
      el.innerHTML = html;
      var anchor = $('.slot') || $('.traps');
      if (!anchor || !anchor.parentNode) return;
      anchor.parentNode.insertBefore(el, anchor);
      el.addEventListener('click', function(e){
        var a = e.target && e.target.closest ? e.target.closest('a.afflink') : null;
        if (!a) return;
        try {
          var ymFn = window.ym;
          if (typeof ymFn === 'function') {
            ymFn(cfg.ym_id || 114900147, 'reachGoal', 'ym_click', { calc: ctype, product: a.getAttribute('data-n') });
          }
        } catch (err) {}
      });
    });
})();
