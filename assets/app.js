(function(){
  "use strict";
  var P = window.PRICES;
  var $ = function(s, r){ return (r||document).querySelector(s); };
  function fmt(n){ return Math.round(n).toLocaleString('ru-RU'); }
  function pick(calc, key){ return P.calculators[calc].items[key]; }
  function money(v){ return v[0]===v[1] ? fmt(v[0])+' ₽' : fmt(v[0])+' – '+fmt(v[1])+' ₽'; }
  function rstep(v){ return v>=100000 ? Math.round(v/1000)*1000 : Math.round(v/500)*500; }
  function pw(n){ var m=n%10,h=n%100; return (m===1&&h!==11)?'пачка':(m>=2&&m<=4&&(h<12||h>14))?'пачки':'пачек'; }
  function rw(n){ var m=n%10,h=n%100; return (m===1&&h!==11)?'рулон':(m>=2&&m<=4&&(h<12||h>14))?'рулона':'рулонов'; }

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
        ]},
        {t:'range', k:'points', label:'Точки электрики', min:0, max:80, step:1, unit:' шт'},
        {t:'range', k:'bath', label:'Плитка в санузле', min:0, max:25, step:1, unit:' м²'},
        {t:'toggle', k:'san', label:'Сантехника (ванна, унитаз, раковина)'},
        {t:'toggle', k:'lift', label:'Подъём материалов (без лифта)'}
      ];},
      compute: function(p){
        var c = this.calc, t = p.tier, A = p.area;
        var isChern = p.state === 'chernovaya';
        var w = isChern ? pick(c,'work_chernovaya_m2') : pick(c,'work_chistovaya_m2');
        var m = isChern ? pick(c,'materials_chernovye_m2') : pick(c,'materials_chistovye_m2');
        var e = pick(c,'elektro_tochka')[t];
        var pl = pick(c,'santehnik_plitka_m2')[t];
        var work = [w[t][0]*A, w[t][1]*A];
        var elektro = [e[0]*p.points, e[1]*p.points];
        var tile = [pl[0]*p.bath, pl[1]*p.bath];
        var mat = [m[t][0]*A, m[t][1]*A];
        var items = [
          {l: isChern ? 'Черновая отделка, работы' : 'Чистовая отделка под ключ, работы',
           q: A+' м² × '+fmt(w[t][0])+'–'+fmt(w[t][1])+' ₽/м²', v: work},
          {l: 'Электромонтаж: точки',
           q: p.points+' шт × '+fmt(e[0])+'–'+fmt(e[1])+' ₽/точка', v: elektro},
          {l: 'Плитка в санузле, работы',
           q: p.bath+' м² × '+fmt(pl[0])+'–'+fmt(pl[1])+' ₽/м²', v: tile},
          {l: isChern ? 'Черновые материалы' : 'Чистовые материалы',
           q: A+' м² × '+fmt(m[t][0])+'–'+fmt(m[t][1])+' ₽/м² · оценка', v: mat, est: true}
        ];
        if(p.san){
          var u = pick(c,'santehnik_unitaz_sht')[t];
          var va = pick(c,'santehnik_vanna_sht')[t];
          var ra = pick(c,'santehnik_rakovina_sht')[t];
          items.push(
            {l:'Унитаз с монтажом', q:'1 шт', v:[u[0],u[1]]},
            {l:'Ванна с установкой', q:'1 шт', v:[va[0],va[1]]},
            {l:'Раковина с монтажом', q:'1 шт', v:[ra[0],ra[1]]}
          );
        }
        var mu = pick(c,'musor_vyvoz')[t];
        items.push({l:'Вывоз мусора', q:'весь объём работ', v:[mu[0],mu[1]]});
        if(p.lift){
          var pd = pick(c,'podyem_chas')[t];
          items.push({l:'Подъём материалов (бригада, 4 ч)', q:'4 ч × '+fmt(pd[0])+'–'+fmt(pd[1])+' ₽/ч', v:[pd[0]*4, pd[1]*4]});
        }
        var sum = sums(items);
        var res = [sum[0]*.1, sum[1]*.1];
        var workItems = [items[0], items[1], items[2]];
        var matItems = [items[3]];
        var extraItems = items.slice(4);
        return { sections: [
          {h:'Работы', items: workItems},
          {h:'Материалы', items: matItems},
          {h:'Сантехника и допы', items: extraItems}
        ], res: res, delivery: null };
      }
    },

    ceiling: {
      calc: 'ceiling_stretch',
      inputs: function(){ return [
        {t:'range', k:'area', label:'Площадь потолка', min:5, max:80, step:1, unit:' м²'},
        {t:'seg', k:'shape', label:'Что считаем', options:[
          {v:'room', l:'Одна комната'},{v:'flat', l:'Вся квартира'}
        ]},
        {t:'range', k:'perim', label:'Периметр (по стенам)', min:8, max:60, step:1, unit:' м.п.', fold:true},
        {t:'seg', k:'tier', label:'Уровень полотна', options:[
          {v:'economy', l:'Стандарт ПВХ'},{v:'optimal', l:'MSD Premium'},{v:'reserve', l:'LumFer / Pongs'}
        ]},
        {t:'range', k:'lights', label:'Точки освещения', min:0, max:20, step:1, unit:' шт'},
        {t:'range', k:'lustra', label:'Люстры', min:0, max:3, step:1, unit:' шт'},
        {t:'range', k:'truby', label:'Обходы труб', min:0, max:6, step:1, unit:' шт'},
        {t:'toggle', k:'shadow', label:'Теневой профиль по периметру'},
        {t:'range', k:'gardina', label:'Скрытая гардина (длина ниши)', min:0, max:8, step:.5, unit:' м.п.'}
      ];},
      compute: function(p){
        var c = this.calc, t = p.tier, A = p.area, Pr = p.perim;
        var rate = t==='economy' ? pick(c,'polotno_m2_standard')['economy'] : t==='optimal' ? pick(c,'polotno_m2_premium_msdp')['optimal'] : pick(c,'polotno_m2_premium')['reserve'];
        var items = [
          {l:'Полотно с установкой', q:A+' м² × '+fmt(rate[0])+'–'+fmt(rate[1])+' ₽/м²', v:[A*rate[0], A*rate[1]]}
        ];
        var prof = [0,0];
        if(p.shadow){
          var tp = pick(c,'tenevoy_profil_mpm')[t];
          prof = [Pr*tp[0], Pr*tp[1]];
          items.push({l:'Теневой профиль', q:Pr+' м.п. × '+fmt(tp[0])+'–'+fmt(tp[1])+' ₽/м.п.', v:prof});
        }
        if(p.gardina){
          var gk = pick(c,'skrytyy_karniz_mpm')[t];
          var za = pick(c,'zakladnaya_pod_karniz_sht')[t];
          var gar = [p.gardina*gk[0], p.gardina*gk[1]];
          var zab = [p.gardina*za[0], p.gardina*za[1]];
          items.push(
            {l:'Скрытый карниз (ниша)', q:p.gardina+' м.п. × '+fmt(gk[0])+'–'+fmt(gk[1])+' ₽/м.п.', v:gar},
            {l:'Закладная под карниз', q:p.gardina+' шт × '+fmt(za[0])+'–'+fmt(za[1])+' ₽', v:zab}
          );
        }
        var ug = pick(c,'ugol_dop_sht')[t];
        items.push({l:'Углы', q:'4 шт × '+fmt(ug[0])+'–'+fmt(ug[1])+' ₽', v:[4*ug[0], 4*ug[1]]});
        var ml = pick(c,'maskirovochnaya_lenta_m2')[t];
        items.push({l:'Маскировочная лента', q:A+' м² × '+fmt(ml[0])+'–'+fmt(ml[1])+' ₽/м²', v:[A*ml[0], A*ml[1]]});
        if(p.lights){
          var s = pick(c,'tochka_sveta_sht')[t];
          items.push({l:'Точки освещения под ключ', q:p.lights+' шт × '+fmt(s[0])+'–'+fmt(s[1])+' ₽', v:[p.lights*s[0], p.lights*s[1]]});
        }
        if(p.lustra){
          var mls = pick(c,'montaz_lyustry_sht')[t];
          items.push({l:'Монтаж люстр', q:p.lustra+' шт × '+fmt(mls[0])+'–'+fmt(mls[1])+' ₽', v:[p.lustra*mls[0], p.lustra*mls[1]]});
        }
        if(p.truby){
          var ot = pick(c,'obhod_truby_sht');
          var tv = t==='economy' ? ot.economy : t==='optimal' ? ot.optimal : ot.reserve;
          items.push({l:'Обходы труб', q:p.truby+' шт × '+fmt(tv[0])+'–'+fmt(tv[1])+' ₽', v:[p.truby*tv[0], p.truby*tv[1]]});
        }
        var sum = sums(items);
        var res = [sum[0]*.1, sum[1]*.1];
        var nProf = (p.shadow?1:0) + (p.gardina?2:0);
        return { sections: [
          {h:'Полотно и профиль', items: items.slice(0, 1 + nProf + 2)},
          {h:'Свет и обходы', items: items.slice(1 + nProf + 2)}
        ], res: res, delivery: null };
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
        {t:'seg', k:'tier', label:'Уровень бюджета', options:[
          {v:'economy', l:'Эконом'},{v:'optimal', l:'Оптимальный'},{v:'reserve', l:'С запасом'}
        ]},
        {t:'seg', k:'posts', label:'Установка столбов', options:[{v:'but', l:'Бутование'},{v:'bet', l:'Бетонирование'},{v:'sv', l:'Винтовые сваи'}]},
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
        var postKey = p.posts==='but' ? 'butovanie_stolb_sht' : p.posts==='bet' ? 'betonirovanie_stolb_sht' : 'svaya_sht';
        var postRate = pick(c, postKey)[t];
        var posts = [nPosts*postRate[0], nPosts*postRate[1]];
        var items = [
          {l:'Забор под ключ ('+(p.type==='proflist'?'профлист':p.type==='shtaketnik'?'штакетник':'шахматка')+')',
           q:L+' п.м. × '+fmt(pk[0]*hMult*tMult)+'–'+fmt(pk[1]*hMult*tMult)+' ₽/м.п.', v:per},
          {l:'Установка столбов ('+(p.posts==='but'?'бутование':p.posts==='bet'?'бетонирование':'сваи')+')',
           q:nPosts+' шт × '+fmt(postRate[0])+'–'+fmt(postRate[1])+' ₽', v:posts}
        ];
        if(p.kalitka){
          var kl = pick(c,'kalitka_sht')[t];
          items.push({l:'Калитка с установкой', q:'1 шт × '+fmt(kl[0])+'–'+fmt(kl[1])+' ₽', v:[kl[0],kl[1]]});
        }
        if(p.gates && p.gates!=='none'){
          var gk = pick(c, p.gates==='auto' ? 'vorota_otkatnye_avtomatika_rub' : 'vorota_otkatnye_pod_klyuch_rub')[t];
          items.push({l:'Откатные ворота '+(p.gates==='auto'?'с автоматикой':'без автоматики'),
            q:'1 шт × '+fmt(gk[0])+'–'+fmt(gk[1])+' ₽', v:[gk[0],gk[1]]});
        }
        var dv = pick(c,'dostavka_km');
        var del = p.delivery ? [Math.max(dv.min_charge, dv.economy[0]*p.delivery), Math.max(dv.min_charge, dv.economy[1]*p.delivery)] : [0,0];
        var sum = sums(items);
        var res = [sum[0]*.1, sum[1]*.1];
        var extra = items.slice(2);
        var sections = [{h:'Забор и столбы', items: items.slice(0,2)}];
        if(extra.length) sections.push({h:'Калитка и ворота', items: extra});
        return { sections: sections, res: res, delivery: del };
      }
    },

    door: {
      calc: 'door_interior',
      inputs: function(){ return [
        {t:'range', k:'qty', label:'Количество дверей', min:1, max:12, step:1, unit:' шт'},
        {t:'seg', k:'tier', label:'Класс двери', options:[
          {v:'economy', l:'Эконом: ПВХ/эколайт'},{v:'optimal', l:'Оптимальный: экошпон/шпон'},{v:'reserve', l:'С запасом: эмаль/массив'}
        ]},
        {t:'toggle', k:'dobor', label:'Доборы (стена толще коробки)'},
        {t:'seg', k:'lock', label:'Запирание', options:[
          {v:'none', l:'Только ручка-защёлка'},{v:'magnit', l:'Магнитная защёлка'},{v:'zamok', l:'Замок в полотно'}
        ]},
        {t:'toggle', k:'demontaz', label:'Демонтаж старой двери'},
        {t:'seg', k:'proem', label:'Проём', options:[
          {v:'ready', l:'Готовый'},{v:'prep', l:'Нужна подготовка'}
        ]}
      ];},
      compute: function(p){
        var c = this.calc, t = p.tier, n = p.qty;
        var dk = pick(c,'door_komplekt_sht')[t];
        var rk = pick(c,'ruchka_sht')[t];
        var us = pick(c,'ustanovka_sht')[t];
        var furn = [
          {l:'Двери: комплект (полотно+коробка+наличники)', q:n+' шт × '+fmt(dk[0])+'–'+fmt(dk[1])+' ₽', v:[n*dk[0], n*dk[1]]},
          {l:'Ручки-защёлки', q:n+' шт × '+fmt(rk[0])+'–'+fmt(rk[1])+' ₽', v:[n*rk[0], n*rk[1]]}
        ];
        if(p.lock && p.lock!=='none'){
          var zk = pick(c,'zamok_vrezka_sht')[t];
          furn.push({l:(p.lock==='magnit'?'Магнитные защёлки':'Замки в полотно')+' с врезкой',
            q:n+' шт × '+fmt(zk[0])+'–'+fmt(zk[1])+' ₽', v:[n*zk[0], n*zk[1]]});
        }
        var works = [
          {l:'Установка дверей под ключ', q:n+' шт × '+fmt(us[0])+'–'+fmt(us[1])+' ₽', v:[n*us[0], n*us[1]]}
        ];
        if(p.dobor){
          var dm = pick(c,'dobor_mat_kompl')[t], du = pick(c,'dobor_ust_kompl')[t];
          works.push(
            {l:'Доборы: материал', q:n+' компл. × '+fmt(dm[0])+'–'+fmt(dm[1])+' ₽', v:[n*dm[0], n*dm[1]]},
            {l:'Доборы: установка', q:n+' компл. × '+fmt(du[0])+'–'+fmt(du[1])+' ₽', v:[n*du[0], n*du[1]]}
          );
        }
        if(p.demontaz){
          var dmz = pick(c,'demontaz_sht')[t];
          works.push({l:'Демонтаж старых дверей', q:n+' шт × '+fmt(dmz[0])+'–'+fmt(dmz[1])+' ₽', v:[n*dmz[0], n*dmz[1]]});
        }
        if(p.proem==='prep'){
          var pr = pick(c,'proem_raboty_rub')[t];
          works.push({l:'Подготовка проёмов', q:n+' шт × '+fmt(pr[0])+'–'+fmt(pr[1])+' ₽', v:[n*pr[0], n*pr[1]]});
        }
        var sum = sums(furn.concat(works));
        var res = [sum[0]*.1, sum[1]*.1];
        return { sections: [
          {h:'Двери и фурнитура', items: furn},
          {h:'Монтаж и допы', items: works}
        ], res: res, delivery: null };
      }
    },
    oboi: {
      calc: 'micro_materials', qtyMode: true,
      tips: ['Клей уже в расчёте ниже — берите с запасом на подклейку швов', 'Обойный нож + запасные лезвия и пластиковый шпатель', 'Валик для швов и кисть для клея по краям', 'Все рулоны — с одним номером партии: разные партии отличаются оттенком'],
      inputs: function(){ return [
        {t:'range', k:'peri', label:'Периметр оклейки (все стены)', min:5, max:60, step:0.5, unit:' м'},
        {t:'range', k:'hh', label:'Высота потолков', min:2.2, max:3.5, step:0.1, unit:' м'},
        {t:'range', k:'vichet', label:'Вычет на окна и двери (по ширине)', min:0, max:4, step:0.5, unit:' м'},
        {t:'seg', k:'rulon', label:'Ширина рулона (с этикетки)', options:[
          {v:0.53, l:'0,53 м (стандарт)'},{v:0.70, l:'0,70 м'},{v:1.06, l:'1,06 м (метровые)'}
        ]},
        {t:'range', k:'rcm', label:'Раппорт рисунка (с этикетки)', min:0, max:64, step:2, unit:' см'},
        {t:'seg', k:'draw', label:'Стыковка', options:[
          {v:'none', l:'Свободная (без подбора)'},{v:'direct', l:'Прямая стыковка'},{v:'offset', l:'Смещённая (64/32)'}
        ]}
      ];},
      compute: function(p){
        var Pr = Math.max(p.peri - p.vichet, 0), H = p.hh, R = p.rcm, W = p.rulon;
        var strips = Math.ceil(Pr/W);
        var effH = H + 0.1;
        if(p.draw!=='none' && R > 0){
          var band = Math.ceil(effH/(R/100))*(R/100);
          if(p.draw==='offset') band += R/200;
          effH = band;
        }
        var perRoll = Math.floor(10.05/effH);
        if(perRoll < 1) perRoll = 1;
        var r0 = Math.ceil(strips/perRoll), r1 = r0 + 1;
        var k0 = Math.ceil(r0/8), k1 = Math.ceil(r1/6);
        var items = [
          {l:'Обои, рулон 10,05 × '+String(W).replace('.',',')+' м',
           qty:(r0===r1?(r0===1?'1 рулон':r0+' рулона'):r0+'–'+r1+' рулонов'),
           q:strips+' полос × '+fmt(effH*100)+' см · из рулона '+perRoll+' шт'+(p.draw!=='none'&&R>0?' · раппорт '+R+' см':'')},
          {l:'Клей для обоев',
           qty:(k0===k1?(k0===1?'1 пачка':k0+' пачки'):k0+'–'+k1+' пачки'),
           q:'1 пачка на 6–8 рулонов · 250 г'}
        ];
        var total = (r0===r1?(r0===1?'1 рулон':r0+' рулона'):r0+'–'+r1)+' рулонов · '+(k0===k1?k0:k0+'–'+k1)+' пачк. клея';
        return { sections:[{h:'К покупке', items: items}], total: total, res:[0,0], delivery:null };
      }
    },
    laminat: {
      calc: 'micro_materials', qtyMode: true,
      tips: ['Клинья для зазора 8–10 мм по периметру — без них пол упрётся в стену', 'Подбивочный брусок и молоток — подбивать замки без сколов', 'Плинтус и порожки считайте по периметру, а не по площади', 'Скотч для стыков подложки — чтобы не расходились'],
      inputs: function(){ return [
        {t:'range', k:'area', label:'Площадь комнаты', min:5, max:60, step:0.5, unit:' м²'},
        {t:'seg', k:'pack', label:'Площадь пачки (с этикетки)', options:[
          {v:1.48, l:'1,48 м²'},{v:1.89, l:'1,89 м²'},{v:2.13, l:'2,13 м²'}
        ]},
        {t:'seg', k:'lay', label:'Способ укладки', options:[
          {v:'direct', l:'Прямая (+5–7%)'},{v:'diag', l:'По диагонали (+10–15%)'},{v:'herring', l:'Ёлочка (+15–20%)'}
        ]},
        {t:'seg', k:'kind', label:'Материал', options:[
          {v:'lam', l:'Ламинат 8 мм'},{v:'qvk', l:'Кварцвинил'}
        ]},
        {t:'seg', k:'pod', label:'Фасовка рулона подложки', options:[
          {v:10, l:'10 м²'},{v:15, l:'15 м²'},{v:33, l:'33 м²'}
        ]}
      ];},
      compute: function(p){
        var lay = p.lay==='diag'?[1.10,1.15]:(p.lay==='herring'?[1.15,1.20]:[1.05,1.07]);
        var p0 = Math.ceil(p.area*lay[0]/p.pack - 1e-9), p1 = Math.ceil(p.area*lay[1]/p.pack - 1e-9);
        var pod = Math.ceil(p.area*1.05/p.pod - 1e-9);
        var kgm = p.kind==='lam'?[7.2,7.8]:[9.5,10.5];
        var kg0 = Math.round(p0*p.pack*kgm[0]), kg1 = Math.round(p1*p.pack*kgm[1]);
        var pq = (p0===p1?(p0===1?'1 пачка':p0+' '+pw(p0)):p0+'–'+p1+' '+pw(p1));
        var items = [
          {l:(p.kind==='lam'?'Ламинат, пачки':'Кварцвинил, пачки'),
           qty:pq,
           q:'пачка '+String(p.pack).replace('.',',')+' м² · запас '+Math.round((lay[0]-1)*100)+'–'+Math.round((lay[1]-1)*100)+'%'},
          {l:'Подложка под покрытие',
           qty:(pod===1?'1 рулон по '+p.pod+' м²':pod+' '+rw(pod)+' по '+p.pod+' м²'),
           q:'с запасом 5% на стыки и подрезку'},
          {l:'Общий вес груза',
           qty:(kg0===kg1?kg0:kg0+'–'+kg1)+' кг',
           q:'легковушка просядет: «Газель» или доставка магазина'}
        ];
        var total = pq+' · '+(kg0===kg1?kg0:kg0+'–'+kg1)+' кг';
        return { sections:[{h:'К покупке', items: items}], total: total, res:[0,0], delivery:null };
      }
    }
  };

  function sums(items){
    return [items.reduce(function(s,i){return s+i.v[0];},0), items.reduce(function(s,i){return s+i.v[1];},0)];
  }

  var CALC_NAMES = { repair:'Ремонт в новостройке', ceiling:'Натяжные потолки', fence:'Забор и ворота', door:'Межкомнатные двери', oboi:'Обои: рулоны', laminat:'Ламинат: пачки' };
  var TIER_LABEL = { economy:'Эконом', optimal:'Оптимальный', reserve:'С запасом' };

  function paramsLine(def, pr){
    return def.inputs().filter(function(i){return i.t==='range'||i.t==='seg'||i.t==='toggle';}).map(function(i){
      var v = pr[i.k];
      if(i.t==='toggle') return i.label+': '+(v?'да':'нет');
      if(i.t==='seg'){
        var o = i.options.filter(function(x){return String(x.v)===String(v);})[0];
        return i.label+': '+(o?o.l:v);
      }
      return i.label+': '+v+i.unit;
    }).join(' · ');
  }

  function render(el){
    var type = el.getAttribute('data-calc');
    var preset = {};
    try{ preset = JSON.parse(el.getAttribute('data-preset')||'{}'); }catch(e){}
    var def = DEFS[type];
    var state = Object.assign({}, preset);
    state.perimManual = preset.perimManual || false;
    if(state.shape === undefined) state.shape = 'room';
    var html = '';
    def.inputs().forEach(function(inp){
      var v = state[inp.k];
      if(v === undefined){
        if(inp.t==='toggle') v = false;
        else if(inp.t==='range') v = inp.min + (inp.max-inp.min)/2;
        else v = inp.options[1].v;
      }
      state[inp.k] = v;
      if(inp.t==='range'){
        var ctl = '<div class="ctl">';
        if(inp.fold && !state.perimManual){
          ctl += '<button type="button" class="morelink" data-fold="'+inp.k+'" id="pm_'+inp.k+'"></button>'+
                 '<div id="fold_'+inp.k+'" style="display:none">';
        }
        ctl += '<label><span>'+inp.label+'</span><span class="val" id="v_'+inp.k+'">'+v+inp.unit+'</span></label>'+
          '<div class="rangerow"><button type="button" class="stepbtn" data-st="'+inp.k+'" data-dir="-1" aria-label="Меньше">−</button>'+
          '<input type="range" id="in_'+inp.k+'" min="'+inp.min+'" max="'+inp.max+'" step="'+inp.step+'" value="'+v+'">'+
          '<button type="button" class="stepbtn" data-st="'+inp.k+'" data-dir="1" aria-label="Больше">+</button></div>';
        if(inp.fold && !state.perimManual) ctl += '</div>';
        html += ctl + '</div>';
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
    if(def.tips){
      html += '<div class="tips noprint"><b>Не забудьте в соседнем ряду</b><ul><li>'+def.tips.join('</li><li>')+'</li></ul></div>';
      html += '<div class="noprint" style="margin:8px 0 2px"><button type="button" class="btn ghost" id="slist_'+type+'">Скопировать список покупок</button></div>';
    }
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
          if(inp.fold){
            var pm = $('#pm_'+inp.k);
            if(pm) pm.textContent = inp.label.replace('(по стенам)','') + ': '+state[inp.k]+' '+inp.unit+' — уточнить вручную';
          }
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
      read();
      if(!state.perimManual && state.area > 0){
        var coef = state.shape==='flat' ? 6.5 : 4;
        state.perim = Math.round(coef*Math.sqrt(state.area));
      }
      paint();
      var out = def.compute(state);
      var rows = [];
      if(def.qtyMode){
        out.sections.forEach(function(sec){
          rows.push('<tr class="sec"><td colspan="2">'+sec.h+'</td></tr>');
          sec.items.forEach(function(i){
            rows.push('<tr><td>'+i.l+'<small>'+i.q+'</small></td><td class="qty">'+i.qty+'</td></tr>');
          });
        });
        rows.push('<tr class="sum"><td>К покупке</td><td class="qty">'+out.total+'</td></tr>');
        rowsBox.innerHTML = '<table>'+rows.join('')+'</table>';
        if(totalBox) totalBox.innerHTML = out.total+'<small>'+CALC_NAMES[type]+'</small>';
        el.setAttribute('data-current', JSON.stringify({params:state, total:out.total}));
        var pbox2 = document.getElementById('params_'+type);
        if(pbox2) pbox2.innerHTML = '<b>Параметры расчёта:</b> '+paramsLine(def, state);
        return;
      }
      out.sections.forEach(function(sec){
        rows.push('<tr class="sec"><td colspan="2">'+sec.h+'</td></tr>');
        sec.items.forEach(function(i){
          rows.push('<tr><td>'+i.l+'<small>'+i.q+'</small></td><td>'+money(i.v)+'</td></tr>');
        });
      });
      if(out.delivery && out.delivery[1] > 0){
        rows.push('<tr><td>Доставка<small>'+(state.delivery||0)+' км по тракту</small></td><td>'+money(out.delivery)+'</td></tr>');
      }
      if(out.res[1] > 0){
        rows.push('<tr><td>Резерв на непредвиденное<small>+10% от позиций</small></td><td>'+money(out.res)+'</td></tr>');
      }
      var tmin = out.res[0] + (out.delivery ? out.delivery[0] : 0);
      var tmax = out.res[1] + (out.delivery ? out.delivery[1] : 0);
      out.sections.forEach(function(sec){ sec.items.forEach(function(i){ tmin+=i.v[0]; tmax+=i.v[1]; }); });
      rows.push('<tr class="sum"><td>Итого</td><td>'+money([rstep(tmin), rstep(tmax)])+'</td></tr>');
      rowsBox.innerHTML = '<table>'+rows.join('')+'</table>';
      if(totalBox) totalBox.innerHTML = fmt(rstep(tmin))+' – '+fmt(rstep(tmax))+' ₽<small>'+CALC_NAMES[type]+' · '+TIER_LABEL[state.tier||'optimal']+'</small>';
      el.setAttribute('data-current', JSON.stringify({params:state, tmin:tmin, tmax:tmax, total:null}));
      var pbox = document.getElementById('params_'+type);
      if(pbox) pbox.innerHTML = '<b>Параметры расчёта:</b> '+paramsLine(def, state);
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
      var sb = e.target.closest('[data-st]');
      if(sb){
        var k2 = sb.getAttribute('data-st'), dir = +sb.getAttribute('data-dir');
        var inpd = def.inputs().filter(function(x){return x.k===k2;})[0];
        if(inpd){
          var nv = state[k2] + dir*inpd.step;
          if(nv < inpd.min) nv = inpd.min;
          if(nv > inpd.max) nv = inpd.max;
          state[k2] = nv;
          var rng = $('#in_'+k2, el); if(rng) rng.value = nv;
          calc(); sendUsed();
        }
        return;
      }
      var fl = e.target.closest('[data-fold]');
      if(fl){
        var k = fl.getAttribute('data-fold');
        state[k+'Manual'] = true;
        var f = $('#fold_'+k, el);
        if(f) f.style.display = 'block';
        fl.style.display = 'none';
        sendUsed();
        return;
      }
      var b = e.target.closest('button[data-k]');
      if(!b) return;
      var v = b.getAttribute('data-v');
      var k = b.getAttribute('data-k');
      if(k==='height'||k==='thick') state[k] = parseFloat(v);
      else if(v==='0'||v==='1') state[k] = (v==='1');
      else if(v!=='' && !isNaN(Number(v))) state[k] = Number(v);
      else state[k] = v;
      paint(); calc(); sendUsed();
    });

    calc();

    // Липкая плашка скрывается, когда блок сметы уже на экране
    if(totalBox && typeof IntersectionObserver !== 'undefined'){
      try{
        new IntersectionObserver(function(en){
          totalBox.parentElement.classList.toggle('hide', en[0].isIntersecting);
        },{threshold:.12}).observe(rowsBox);
      }catch(e){}
    }

    function buildText(cur){
      var out = DEFS[type].compute(cur.params);
      var lines = ['Честный калькулятор 72 · '+CALC_NAMES[type]+' · Тюмень', ''];
      var pr = cur.params;
      var pv = paramsLine(def, pr);
      lines.push('Параметры: '+pv);
      lines.push('');
      out.sections.forEach(function(sec){
        lines.push('— '+sec.h+' —');
        sec.items.forEach(function(i){
          lines.push('  '+i.l+' ('+i.q+'): '+money(i.v));
        });
      });
      if(out.delivery && out.delivery[1] > 0){
        lines.push('— Доставка —');
        lines.push('  По тракту ('+(pr.delivery||0)+' км): '+money(out.delivery));
      }
      if(out.res[1] > 0){
        lines.push('— Резерв —');
        lines.push('  На непредвиденное (+10%): '+money(out.res));
      }
      lines.push('');
      lines.push('ИТОГО: '+fmt(rstep(cur.tmin))+' – '+fmt(rstep(cur.tmax))+' ₽');
      lines.push('Уровень бюджета: '+TIER_LABEL[pr.tier||'optimal']);
      lines.push('');
      lines.push('Расчёт и честные вилки цен: '+location.href);
      lines.push('Без телефона и звонков — просто вилка.');
      lines.push('Расчёт справочный, не является офертой.');
      return lines.join('\n');
    }

    var copyBtn = $('#copy_'+type);
    if(copyBtn) copyBtn.addEventListener('click', function(){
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
    var sl = $('#slist_'+type);
    if(sl) sl.addEventListener('click', function(){
      var cur = JSON.parse(el.getAttribute('data-current'));
      var out = DEFS[type].compute(cur.params);
      var lines = ['Список покупок · Честный калькулятор 72 · Тюмень', ''];
      if(def.qtyMode){
        out.sections.forEach(function(sec){ sec.items.forEach(function(i){ lines.push('☐ '+i.l+': '+i.qty); }); });
        lines.push('Итого: '+cur.total);
      } else {
        out.sections.forEach(function(sec){ sec.items.forEach(function(i){ lines.push('☐ '+i.l+': '+i.q.split(' · ')[0]+' — '+money(i.v)); }); });
        lines.push('Итого: '+(cur.tmin===cur.tmax ? fmt(cur.tmin)+' ₽' : fmt(rstep(cur.tmin))+' – '+fmt(rstep(cur.tmax))+' ₽'));
      }
      lines.push('');
      lines.push('Расчёт и честные вилки цен: '+location.href);
      var text = lines.join('\n');
      var self2 = this;
      function done(){ if(window.ym) ym(window.YM_ID,'reachGoal','copy_or_print',{calc:type}); }
      function fallback(){
        var ta = document.createElement('textarea'); ta.value = text;
        document.body.appendChild(ta); ta.select();
        try{ document.execCommand('copy'); done(); }catch(e2){}
        document.body.removeChild(ta);
      }
      if(navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fallback); else fallback();
      self2.textContent = 'Скопировано ✓';
      setTimeout(function(){ self2.textContent = 'Скопировать список покупок'; }, 2000);
    });
    var printBtn = $('#print_'+type);
    if(printBtn) printBtn.addEventListener('click', function(){
      if(window.ym) ym(window.YM_ID,'reachGoal','copy_or_print',{calc:type});
      window.print();
    });
    document.addEventListener('click', function(e){
      var a = e.target.closest('[data-slot]');
      if(a && window.ym) ym(window.YM_ID,'reachGoal','slot_click',{calc: type, slot: a.getAttribute('data-slot')});
      var v = e.target.closest('[data-vote]');
      if(v){
        var nm = v.getAttribute('data-vote');
        var seen = null;
        try{ seen = localStorage.getItem('vote_'+nm); }catch(e2){}
        if(!seen){
          try{ localStorage.setItem('vote_'+nm,'1'); }catch(e2){}
          if(window.ym) ym(window.YM_ID,'reachGoal','vote_soon',{calc: nm});
          v.textContent = 'Голос учтён ✓';
          v.classList.add('voted');
        } else {
          v.textContent = 'Голос уже учтён ✓';
          v.classList.add('voted');
        }
      }
    });
  }

  document.querySelectorAll('[data-calc]').forEach(render);

  // Шторка «Все калькуляторы»
  var dr=document.getElementById('calcDrawer'), ov=document.getElementById('drawerOverlay');
  if(dr&&ov){
    var openD=function(){dr.classList.add('open');ov.classList.add('open');document.body.style.overflow='hidden'};
    var closeD=function(){dr.classList.remove('open');ov.classList.remove('open');document.body.style.overflow=''};
    var ab=document.getElementById('allbtn');
    if(ab) ab.addEventListener('click', openD);
    ov.addEventListener('click', closeD);
    var dc=document.getElementById('dclose');
    if(dc) dc.addEventListener('click', closeD);
    document.addEventListener('keydown', function(e){ if(e.key==='Escape') closeD(); });
  }
})();
