// Арендаторы VK-версии. Код арендатора = ID сообщества с минусом.
// Ссылка арендатора: https://vk.ru/app<VK_APP_ID>#<код>  (задаётся после регистрации приложения).
// После правки этого файла — пересборка и заливка, кэш сбрасывается версиями app.js/style.css.
window.VK_APP_ID = 54948374; // ID мини-приложения в VK (подтверждено пользователем 07.12.2026)

window.VK_TENANTS = {
  // "-176123456": { name: 'Строй-Тюмень', phone: '+7 900 000-00-00',
  //   tagline: 'Калькуляторы предоставлены группой «Строй-Тюмень»' }
};

window.VK_DEFAULT = { name: 'Честный калькулятор 72', tagline: '' };

window.renderTenant = function(){
  var key = window.__TENANT_KEY || '';
  var t = window.VK_TENANTS[key] || window.VK_DEFAULT;
  var br = document.getElementById('vkbrand');
  if (br) { br.textContent = t.tagline || ''; br.style.display = t.tagline ? '' : 'none'; }
  var hd = document.getElementById('brandtitle');
  if (hd) hd.textContent = t.name || window.VK_DEFAULT.name;
  window.VK_APP_URL = (window.VK_APP_ID > 0)
    ? ('https://vk.ru/app' + window.VK_APP_ID + (key ? '#' + key : ''))
    : '';
};
window.renderTenant();
