(function(){
  var b = window.vkBridge || window.vkbridge || null;
  try { if (b && b.send) b.send('VKWebAppInit'); } catch(e){}
  try {
    if (typeof Navigator !== 'undefined' && Navigator.prototype) {
      Object.defineProperty(Navigator.prototype, 'share', {
        value: function(o){
          var bb = window.vkBridge || window.vkbridge;
          if (bb && bb.send && o && o.url) return bb.send('VKWebAppShare', { link: o.url });
          return Promise.reject(new Error('no-share'));
        },
        writable: true, configurable: true
      });
    }
  } catch(e){}
  var h = '';
  try {
    h = (location.hash || '').replace(/^#/, '').trim();
    if (h) localStorage.setItem('lut72_tenant', h);
  } catch(e){}
  if (!h) { try { h = (localStorage.getItem('lut72_tenant') || '').trim(); } catch(e){} }
  window.__TENANT_KEY = h;
})();
