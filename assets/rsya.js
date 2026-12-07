// РСЯ (Яндекс Медиасеть): рекламные блоки «Честного калькулятора 72».
// После создания RTB-блоков в конструкторе РСЯ (partner.yandex.ru) впишите их
// ID вместо плейсхолдеров R-A-000000 — больше ничего править не нужно:
// файл сам подключит библиотеку и отрендерит блоки в контейнеры.
// Правила проекта: не больше 2 блоков на страницу; полноэкранные форматы (Fullscreen,
// Interstitial) не используем — они ломают PWA-опыт и поведенческие факторы.
(function () {
  'use strict';
  var AFTER = 'R-A-000000'; // блок под итоговой сметой (после карточек компаний)
  var FOOT  = 'R-A-000000'; // блок в самом низу страницы (под FAQ и советами)
  var FLOOR = '';           // липкий floorAd на мобильных — включать отдельным блоком РСЯ
                            // и только после проверки, что не перекрывает sticky-кнопки
  var PLACE = /^R-A-0{6}$/;
  function real(v) { return v && !PLACE.test(v); }
  if (!real(AFTER) && !real(FOOT) && !real(FLOOR)) return; // плейсхолдеры: ничего не делаем
  window.yaContextCb = window.yaContextCb || [];
  var s = document.createElement('script');
  s.async = true;
  s.src = 'https://yandex.ru/ads/system/context.js';
  (document.head || document.documentElement).appendChild(s);
  function render(id, nodeId, extra) {
    if (!id || !document.getElementById(nodeId)) return;
    window.yaContextCb.push(function () {
      try {
        Ya.Context.AdvManager.render(Object.assign({ blockId: id, renderTo: nodeId }, extra || {}));
      } catch (e) {}
    });
  }
  render(real(AFTER) ? AFTER : '', 'rsya_after');
  render(real(FOOT) ? FOOT : '', 'rsya_foot');
  if (real(FLOOR) && matchMedia('(max-width: 768px)').matches) {
    render(FLOOR, 'rsya_floor', { type: 'floorAd' });
  }
})();
