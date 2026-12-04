(function(){
  "use strict";
  var P = window.PRICES;
  var $ = function(s, r){ return (r||document).querySelector(s); };
  function fmt(n){ return Math.round(n).toLocaleString('ru-RU'); }
  function pick(calc, key){ return P.calculators[calc].items[key]; }

  // Доли «материал/работа» для позиций «с установкой» (регулируется при квартальной сверке)
  var SPLIT = { polotno: .6, profil: .4, karniz: .5, zaborPodKlyuch: .6, vorota: .6 };

  var DEFS = {

    repair: {
      calc: 'repair_novostroyka',
      inputs: function(){ return [
        {t:'range', k:'area', label:'Площадь квартиры', min:20, max:100, step:1, unit:' м²'},
        {t:'seg', k:'state', label:'Состояние квартиры', options:[
          {v:'chernovaya', l:'Черновая'},
          {v:'predchistovaya', l:'Предчистовая (белая)'}
        ]},
        {t:'seg', k:'tier', label:'Уровень бюджета', options:[
          {v:'economy', l:'Эконом'},{v:'optimal', l:'Оптимальный'},{v:'reserve', l:'С запасом'}
        ]}
      ];},
      compute: function(p){
        var t = p.tier, A = p.area;
        var isChern = p.state === 'chernovaya';
        var w = isChern ? pick(this.calc,'work_chernovaya_m2') : pick(this.calc,'work_chistovaya_m2');
        var m = isChern ? pick(this.calc,'materials_chernovye_m2') : pick(this.calc,'materials_chistovye_m2');
        var work = [w[t][0]*A, w[t][1]*A];
        var mat = [m[t][0]*A, m[t][1]*A];
        var sub = [work[0]+mat[0], work[1]+mat[1]];
        var res = [sub[0]*.1, sub[1]*.1];
        return { rows: [
          {l:'Работы', v:work},
          {l:'Материалы', v:mat},
          {l:'Доставка и резерв (+10%)', v:res}
        ]};
      }
    },

    ceiling: {
      calc: 'ceiling_stretch',
      inputs: function(){ return [
        {t:'range', k:'area', label:'Площадь потолка', min:5, max:80, step:1, unit:' м²'},
        {t:'range', k:'perim', label:'Периметр (по стенам)', min:8, max:60, step:1, unit:' м.п.'},
        {t:'seg', k:'tier', label:'Уровень полотна', options:[
          {v:'economy', l:'Стандарт'},{v:'optimal', l:'Premium'},{v:'reserve', l:'LumFer/Pongs'}
        ]},
        {t:'range', k:'lights', label:'Точки освещения', min:0, max:20, step:1, unit:' шт'},
        {t:'range', k:'lustra', label:'Люстры', min:0, max:3, step:1, unit:' шт'},
        {t:'range', k:'truby', label:'Обходы труб', min:0, max:6, step:1, unit:' шт'},
        {t:'toggle', k:'shadow', label:'Теневой профиль по периметру'},
        {t:'range', k:'gardina', label:'Скрытая гардина (длина ниши)', min:0, max:8, step:.5, unit:' м.п.'}
      ];},
      compute: function(p){
        var c = this.calc, t = p.tier, A = p.area, Pr = p.perim;
        var rate = pick(c,'polotno_m2_' + (t==='economy'?'standard':t==='optimal'?'premium':'tkan'));
        // для «С запасом» берём премиум-диапазон, ткань только явно
        if(t==='optimal') rate = pick(c,'polotno_m2_premium').optimal;
        if(t==='reserve') rate = pick(c,'polotno_m2_premium').reserve;
        var pol = [A*rate[0], A*rate[1]];
        var polMat = [pol[0]*SPLIT.polotno, pol[1]*SPLIT.polotno];
        var polWork= [pol[0]*(1-SPLIT.polotno), pol[1]*(1-SPLIT.polotno)];
        var prof = [0,0];
        if(p.shadow){
          var tp = pick(c,'tenevoy_profil_mpm')[t];
          prof = [Pr*tp[0], Pr*tp[1]];
        }
        var profMat = [prof[0]*SPLIT.profil, prof[1]*SPLIT.profil];
        var profWork= [prof[0]*(1-SPLIT.profil), prof[1]*(1-SPLIT.profil)];
        var pts = [0,0];
        if(p.lights){
          var s = pick(c,'tochka_sveta_sht')[t];
          pts = [p.lights*s[0], p.lights*s[1]];
        }
        var lus = [0,0];
        if(p.lustra){
          var ml = pick(c,'montaz_lyustry_sht')[t];
          lus = [p.lustra*ml[0], p.lustra*ml[1]];
        }
        var trb = [0,0];
        if(p.truby){
          var ot = pick(c,'obhod_truby_sht');
          var tv = t==='economy' ? ot.economy : t==='optimal' ? ot.optimal : ot.reserve;
          trb = [p.truby*tv[0], p.truby*tv[1]];
        }
        var gar = [0,0];
        if(p.gardina){
          var gk = pick(c,'skrytyy_karniz_mpm')[t];
          gar = [p.gardina*gk[0], p.gardina*gk[1]];
        }
        var garMat = [gar[0]*SPLIT.karniz, gar[1]*SPLIT.karniz];
        var garWork= [gar[0]*(1-SPLIT.karniz), gar[1]*(1-SPLIT.karniz)];
        var mat = [polMat[0]+profMat[0]+garMat[0], polMat[1]+profMat[1]+garMat[1]];
        var work = [polWork[0]+profWork[0]+garWork[0]+pts[0]+lus[0]+trb[0], polWork[1]+profWork[1]+garWork[1]+pts[1]+lus[1]+trb[1]];
        var res = [(mat[0]+work[0])*.1, (mat[1]+work[1])*.1];
        return { rows: [
          {l:'Полотно, профиль, гардина (материалы)', v:mat},
          {l:'Монтаж, свет, обходы (работы)', v:work},
          {l:'Доставка и резерв (+10%)', v:res}
        ]};
      }
    },

    fence: {
      calc: 'fence_gate',
      inputs: function(){ return [
        {t:'range', k:'length', label:'Длина забора', min:10, max:100, step:1, unit:' п.м.'},
        {t:'seg', k:'height', label:'Высота', options:[{v:1.5,l:'1,5 м'},{v:1.7,l:'1,7 м'},{v:2,l:'2,0 м'}]},
        {t:'seg', k:'type', label:'Заполнение', options:[
          {v:'proflist', l:'Профлист'},{v:'shtaketnik', l:'Штакетник'},{v:'shahmatka', l:'«Шахматка»'}
        ]},
        {t:'seg', k:'thick', label:'Толщина металла', options:[{v:.4,l:'0,4 мм'},{v:.45,l:'0,45 мм'},{v:.5,l:'0,5 мм'}]},
        {t:'seg', k:'posts', label:'Установка столбов', options:[{v:'but', l:'Бутование'},{v:'bet', l:'Бетонирование'}]},
        {t:'seg', k:'gates', label:'Откатные ворота', options:[{v:'none', l:'Нет'},{v:'manual', l:'Без автоматики'},{v:'auto', l:'С автоматикой'}]},
        {t:'toggle', k:'kalitka', label:'Калитка'},
        {t:'range', k:'delivery', label:'Доставка по тракту', min:0, max:80, step:5, unit:' км'}
      ];},
      compute: function(p){
        var c = this.calc, t = p.tier, L = p.length;
        var pkKey = p.type==='proflist' ? 'zabor_proflist_pod_klyuch_mpm_17' :
                    p.type==='shtaketnik' ? 'zabor_shtaketnik_pod_klyuch_mpm_17' :
                    'zabor_shtaketnik_shahmatka_mpm_17';
        var pk = pick(c, pkKey)[t];
        var hMult = p.height===1.5 ? .92 : p.height===2 ? 1.18 : 1;   // интерполяция по таблице высот «КупитьЗабор»
        var tMult = p.thick===.4 ? .93 : p.thick===.5 ? 1.06 : 1;      // поправка на толщину листа
        var per = [pk[0]*hMult*tMult*L, pk[1]*hMult*tMult*L];
        var nPosts = Math.ceil(L/2.5) + 2;
        var postKey = p.posts==='but' ? 'butovanie_stolb_sht' : 'betonirovanie_stolb_sht';
        var postRate = pick(c, postKey)[t];
        var posts = [nPosts*postRate[0], nPosts*postRate[1]];
        var zMat = [per[0]*SPLIT.zaborPodKlyuch, per[1]*SPLIT.zaborPodKlyuch];
        var zWork= [per[0]*(1-SPLIT.zaborPodKlyuch)+posts[0], per[1]*(1-SPLIT.zaborPodKlyuch)+posts[1]];
        var gMat = [0,0], gWork = [0,0];
        if(p.gates && p.gates!=='none'){
          var gk = pick(c, p.gates==='auto' ? 'vorota_otkatnye_avtomatika_rub' : 'vorota_otkatnye_pod_klyuch_rub')[t];
          gMat = [gk[0]*SPLIT.vorota, gk[1]*SPLIT.vorota];
          gWork= [gk[0]*(1-SPLIT.vorota), gk[1]*(1-SPLIT.vorota)];
        }
        if(p.kalitka){
          var kl = pick(c,'kalitka_sht')[t];
          gMat = [gMat[0]+kl[0]*SPLIT.vorota, gMat[1]+kl[1]*SPLIT.vorota];
          gWork= [gWork[0]+kl[0]*(1-SPLIT.vorota), gWork[1]+kl[1]*(1-SPLIT.vorota)];
        }
        var dv = pick(c,'dostavka_km');
        var del = p.delivery ? [Math.max(dv.min_charge, dv.economy[0]*p.delivery), Math.max(dv.min_charge, dv.economy[1]*p.delivery)] : [0,0];
        var sub = [zMat[0]+zWork[0]+gMat[0]+gWork[0], zMat[1]+zWork[1]+gMat[1]+gWork[1]];
        var res = [sub[0]*.1, sub[1]*.1];
        return { rows: [
          {l:'Материалы (лист/штакетник, каркас, ворота)', v:[zMat[0]+gMat[0], zMat[1]+gMat[1]]},
          {l:'Работы (столбы × '+nPosts+', монтаж)', v:[zWork[0]+gWork[0], zWork[1]+gWork[1]]},
          {l:'Доставка и резерв (+10%)', v:[res[0]+del[0], res[1]+del[1]]}
        ]};
      }
    }
  };

  var CALC_NAMES = { repair:'Ремонт в новостройке', ceiling:'Натяжные потолки', fence:'Забор и ворота' };
  var TIER_LABEL = { economy:'Эконом', optimal:'Оптимальный', reserve:'С запасом' };

  function render(el){
    var type = el.getAttribute('data-calc');
    var preset = {};
    try{ preset = JSON.parse(el.getAttribute('data-preset')||'{}'); }catch(e){}
    var def = DEFS[type];
    var state = Object.assign({}, preset);
    var html = '';
    def.inputs().forEach(function(inp){
      var v = state[inp.k];
      if(v === undefined){
        v = inp.t==='range' ? (inp.min + (inp.max-inp.min)/2) : inp.options[1].v;
        if(inp.t==='toggle') v = false;
      }
      state[inp.k] = v;
      if(inp.t==='range'){
        html += '<div class="ctl"><label><span>'+inp.label+'</span><span class="val" id="v_'+inp.k+'">'+v+inp.unit+'</span></label>'+
          '<input type="range" id="in_'+inp.k+'" min="'+inp.min+'" max="'+inp.max+'" step="'+inp.step+'" value="'+v+'"></div>';
      } else if(inp.t==='seg'){
        var btns = inp.options.map(function(o){
          return '<button type="button" data-k="'+inp.k+'" data-v="'+o.v+'" class="'+(String(v)===String(o.v)?'on':'')+'">'+o.l+'</button>';
        }).join('');
        html += '<div class="ctl"><label><span>'+inp.label+'</span></label><div class="seg" id="in_'+inp.k+'">'+btns+'</div></div>';
      } else if(inp.t==='toggle'){
        html += '<div class="ctl"><label><span>'+inp.label+'</span><span class="val" id="v_'+inp.k+'">'+(v?'включено':'нет')+'</span></label>'+
          '<div class="seg" id="in_'+inp.k+'">'+
          '<button type="button" data-k="'+inp.k+'" data-v="0" class="'+(!v?'on':'')+'">Нет</button>'+
          '<button type="button" data-k="'+inp.k+'" data-v="1" class="'+(v?'on':'')+'">Включено</button></div></div>';
      }
    });
    el.innerHTML = html;

    var rowsBox = $('#rows_'+type);
    var totalBox = $('#total_'+type);
    var lastHigh = false;

    function read(){
      def.inputs().forEach(function(inp){
        var el2 = $('#in_'+inp.k, el);
        if(!el2) return;
        if(inp.t==='range'){ state[inp.k] = parseFloat(el2.value); }
      });
    }

    function paint(){
      def.inputs().forEach(function(inp){
        var el2 = $('#in_'+inp.k, el);
        if(!el2) return;
        if(inp.t==='range'){
          var lab = $('#v_'+inp.k);
          if(lab) lab.textContent = state[inp.k] + inp.unit;
          var pct = (state[inp.k]-inp.min)/(inp.max-inp.min)*100;
          el2.style.setProperty('--p', pct.toFixed(1)+'%');
        } else if(inp.t==='seg'){
          el2.querySelectorAll('button').forEach(function(b){
            b.classList.toggle('on', String(state[inp.k])===String(b.getAttribute('data-v')));
          });
        } else {
          el2.querySelectorAll('button').forEach(function(b){
            b.classList.toggle('on', (b.getAttribute('data-v')==='1') === !!state[inp.k]);
          });
          var lab = $('#v_'+inp.k);
          if(lab) lab.textContent = state[inp.k] ? 'включено' : 'нет';
        }
      });
    }

    function calc(){
      read(); paint();
      var res = def.compute(state);
      var rows = res.rows.map(function(r){
        return '<tr><td>'+r.l+'</td><td>'+fmt(r.v[0])+' – '+fmt(r.v[1])+' ₽</td></tr>';
      });
      var tmin = res.rows.reduce(function(s,r){return s+r.v[0];},0);
      var tmax = res.rows.reduce(function(s,r){return s+r.v[1];},0);
      rows.push('<tr class="sum"><td>Итого</td><td>'+fmt(tmin)+' – '+fmt(tmax)+' ₽</td></tr>');
      rowsBox.innerHTML = '<table>'+rows.join('')+'</table>';
      totalBox.innerHTML = fmt(tmin)+' – '+fmt(tmax)+' ₽<small>'+CALC_NAMES[type]+' · '+TIER_LABEL[state.tier||'optimal']+'</small>';
      el.setAttribute('data-current', JSON.stringify({params:state, tmin:tmin, tmax:tmax}));
      var high = tmin > 150000;
      if(high && !lastHigh && window.ym) ym(window.YM_ID, 'reachGoal', 'calc_high_budget', {calc: type});
      lastHigh = high;
    }

    var usedSent = false;
    function sendUsed(){
      if(!usedSent && window.ym){ ym(window.YM_ID, 'reachGoal', 'calc_used', {calc: type}); usedSent = true; }
    }
    el.addEventListener('input', function(){ calc(); sendUsed(); });
    el.addEventListener('click', function(e){
      var b = e.target.closest('button[data-k]');
      if(!b) return;
      var v = b.getAttribute('data-v');
      var k = b.getAttribute('data-k');
      if(k==='height'||k==='thick') state[k] = parseFloat(v);
      else if(v==='0'||v==='1') state[k] = (v==='1');
      else state[k] = v;
      paint(); calc(); sendUsed();
    });

    calc();

    function buildText(cur){
      var lines = ['Честный калькулятор 72 — '+CALC_NAMES[type]+' (Тюмень)', ''];
      def.compute(cur.params).rows.forEach(function(r){
        lines.push('• '+r.l+': '+fmt(r.v[0])+' – '+fmt(r.v[1])+' ₽');
      });
      lines.push('');
      lines.push('ИТОГО: '+fmt(cur.tmin)+' – '+fmt(cur.tmax)+' ₽');
      lines.push('');
      lines.push('Расчёт и честные вилки цен: '+location.href);
      lines.push('Без телефона и звонков — просто вилка.');
      return lines.join('\n');
    }

    $('#copy_'+type).addEventListener('click', function(){
      var cur = JSON.parse(el.getAttribute('data-current'));
      var text = buildText(cur);
      var self = this;
      function done(){ if(window.ym) ym(window.YM_ID,'reachGoal','copy_or_print',{calc:type}); }
      function fallback(){
        var ta = document.createElement('textarea'); ta.value = text;
        document.body.appendChild(ta); ta.select();
        try{ document.execCommand('copy'); done(); }catch(e){}
        document.body.removeChild(ta);
      }
      if(navigator.clipboard && navigator.clipboard.writeText){
        navigator.clipboard.writeText(text).then(done, fallback);
      } else fallback();
      self.textContent = 'Скопировано ✓';
      setTimeout(function(){ self.textContent = 'Скопировать смету текстом'; }, 2000);
    });
    $('#print_'+type).addEventListener('click', function(){
      if(window.ym) ym(window.YM_ID,'reachGoal','copy_or_print',{calc:type});
      window.print();
    });
    document.addEventListener('click', function(e){
      var a = e.target.closest('[data-slot]');
      if(a && window.ym) ym(window.YM_ID,'reachGoal','slot_click',{calc: type, slot: a.getAttribute('data-slot')});
    });
  }

  document.querySelectorAll('[data-calc]').forEach(render);
})();
