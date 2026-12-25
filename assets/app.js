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
    window: {
      calc: 'window_pvc',
      inputs: function(){ return [
        {t:'range', k:'qty', label:'Количество окон', min:1, max:12, step:1, unit:' шт'},
        {t:'range', k:'width', label:'Ширина окна', min:70, max:220, step:5, unit:' см'},
        {t:'range', k:'height', label:'Высота окна', min:80, max:260, step:5, unit:' см'},
        {t:'seg', k:'pak', label:'Стеклопакет', options:[
          {v:'1kam', l:'Однокамерный 24 мм (дача/лето)'},{v:'2kam', l:'Двухкамерный 32 мм (квартира)'},{v:'multif', l:'Мультифункциональный'}
        ]},
        {t:'seg', k:'tier', label:'Уровень профиля', options:[
          {v:'economy', l:'Эконом: 58–60 мм'},{v:'optimal', l:'Стандарт: 70 мм'},{v:'reserve', l:'Премиум: 82 мм'}
        ]},
        {t:'seg', k:'stvorki', label:'Открывающиеся створки (на окно)', options:[
          {v:1, l:'1 открывающаяся'},{v:2, l:'2 открывающиеся'},{v:3, l:'3 открывающиеся'}
        ]},
        {t:'toggle', k:'demontaz', label:'Демонтаж старого окна'},
        {t:'toggle', k:'podokonnik', label:'Подоконник ПВХ с установкой'},
        {t:'toggle', k:'otliv', label:'Отлив с установкой'},
        {t:'toggle', k:'otkosy', label:'Откосы сэндвич-панель (2 стороны)'}
      ];},
      compute: function(p){
        var c = this.calc, t = p.tier, n = p.qty;
        var key = p.pak==='1kam' ? 'okno_m2_1kam' : (p.pak==='multif' ? 'okno_m2_multif' : 'okno_m2_2kam');
        var rate = pick(c, key)[t];
        var S = n * p.width * p.height / 10000;
        var items = [
          {l:'Конструкция окна ('+(p.pak==='1kam'?'однокамерный 24 мм':(p.pak==='multif'?'мультифункциональный':'двухкамерный 32 мм'))+')',
           q:(Math.round(S*100)/100)+' м² × '+fmt(rate[0])+'–'+fmt(rate[1])+' ₽/м²', v:[S*rate[0], S*rate[1]]}
        ];
        if(p.stvorki > 1){
          var ds = pick(c,'dop_stvorka_sht')[t];
          var k2 = (p.stvorki-1)*n;
          items.push({l:'Дополнительные открывающиеся створки', q:k2+' шт × '+fmt(ds[0])+'–'+fmt(ds[1])+' ₽', v:[k2*ds[0], k2*ds[1]]});
        }
        var works = [];
        var mz = pick(c,'montaz_okna_sht')[t];
        works.push({l:'Монтаж по ГОСТ (ПСУЛ, пароизоляция)', q:n+' шт × '+fmt(mz[0])+'–'+fmt(mz[1])+' ₽', v:[n*mz[0], n*mz[1]]});
        if(p.demontaz){ var dz = pick(c,'demontaz_staro_okna_sht')[t]; works.push({l:'Демонтаж старых окон', q:n+' шт × '+fmt(dz[0])+'–'+fmt(dz[1])+' ₽', v:[n*dz[0], n*dz[1]]}); }
        if(p.podokonnik){ var pk = pick(c,'podokonnik_pvh_sht')[t]; works.push({l:'Подоконники ПВХ с установкой', q:n+' шт × '+fmt(pk[0])+'–'+fmt(pk[1])+' ₽', v:[n*pk[0], n*pk[1]]}); }
        if(p.otliv){ var ol = pick(c,'otliv_sht')[t]; works.push({l:'Отливы с установкой', q:n+' шт × '+fmt(ol[0])+'–'+fmt(ol[1])+' ₽', v:[n*ol[0], n*ol[1]]}); }
        if(p.otkosy){ var os = pick(c,'otkosy_sandwich_okno_sht')[t]; works.push({l:'Откосы сэндвич-панель', q:n+' шт × '+fmt(os[0])+'–'+fmt(os[1])+' ₽', v:[n*os[0], n*os[1]]}); }
        var sum = sums(items.concat(works));
        var res = [sum[0]*.1, sum[1]*.1];
        return { sections: [
          {h:'Конструкция', items: items},
          {h:'Монтаж и отделка проёма', items: works}
        ], res: res, delivery: null };
      }
    },

    balcony: {
      calc: 'balcony_glazing',
      inputs: function(){ return [
        {t:'range', k:'len', label:'Длина балкона/лоджии', min:1.5, max:8, step:0.5, unit:' м'},
        {t:'range', k:'hh', label:'Высота остекления', min:0.8, max:2.4, step:0.1, unit:' м'},
        {t:'seg', k:'type', label:'Тип остекления', options:[
          {v:'holod', l:'Холодное: алюминий, раздвижное'},{v:'teplo', l:'Тёплое: ПВХ, распашное'}
        ]},
        {t:'seg', k:'tier', label:'Уровень бюджета', options:[
          {v:'economy', l:'Эконом'},{v:'optimal', l:'Оптимальный'},{v:'reserve', l:'С запасом'}
        ]},
        {t:'seg', k:'vynos', label:'Вынос по подоконнику', options:[
          {v:'none', l:'Нет'},{v:'sill', l:'До 30 см'}
        ]},
        {t:'seg', k:'out', label:'Наружная отделка парапета', options:[
          {v:'none', l:'Не нужна'},{v:'proflist', l:'Профлист'},{v:'saiding', l:'Сайдинг'}
        ]},
        {t:'toggle', k:'usilenie', label:'Усиление парапета'},
        {t:'toggle', k:'krysha', label:'Крыша / козырёк'},
        {t:'toggle', k:'demontaz', label:'Демонтаж старого остекления'},
        {t:'toggle', k:'otdelka', label:'Внутренняя отделка ПВХ-панелями'}
      ];},
      compute: function(p){
        var c = this.calc, t = p.tier, L = p.len;
        var rate = pick(c, p.type==='teplo' ? 'osteklenie_teploe_m2' : 'osteklenie_holodnoe_m2')[t];
        var S = L * p.hh;
        var items = [
          {l:(p.type==='teplo'?'Тёплое остекление (ПВХ, распашное)':'Холодное остекление (алюминий, раздвижное)'),
           q:(Math.round(S*100)/100)+' м² × '+fmt(rate[0])+'–'+fmt(rate[1])+' ₽/м²', v:[S*rate[0], S*rate[1]]}
        ];
        var extras = [];
        if(p.vynos==='sill'){ var vn = pick(c,'vynos_mpm')[t]; extras.push({l:'Вынос по подоконнику', q:L+' м.п. × '+fmt(vn[0])+'–'+fmt(vn[1])+' ₽/м.п.', v:[L*vn[0], L*vn[1]]}); }
        if(p.usilenie){ var us = pick(c,'usilenie_parapeta_mpm')[t]; extras.push({l:'Усиление парапета', q:L+' м.п. × '+fmt(us[0])+'–'+fmt(us[1])+' ₽/м.п.', v:[L*us[0], L*us[1]]}); }
        if(p.out!=='none'){ var so = L*0.6; var kk = pick(c, p.out==='saiding' ? 'parapet_saiding_m2' : 'parapet_proflist_m2')[t]; extras.push({l:'Наружная отделка парапета: '+(p.out==='saiding'?'сайдинг':'профлист'), q:(Math.round(so*100)/100)+' м² × '+fmt(kk[0])+'–'+fmt(kk[1])+' ₽/м²', v:[so*kk[0], so*kk[1]]}); }
        if(p.krysha){ var kr = pick(c,'krysha_mpm')[t]; extras.push({l:'Крыша / козырёк', q:L+' м.п. × '+fmt(kr[0])+'–'+fmt(kr[1])+' ₽/м.п.', v:[L*kr[0], L*kr[1]]}); }
        if(p.demontaz){ var dm = pick(c,'demontaz_ostekleniya_sht')[t]; extras.push({l:'Демонтаж старого остекления', q:'1 шт × '+fmt(dm[0])+'–'+fmt(dm[1])+' ₽', v:dm}); }
        if(p.otdelka){ var od = pick(c,'otdelka_pvh_m2')[t]; extras.push({l:'Внутренняя отделка ПВХ-панелями', q:(Math.round(S*100)/100)+' м² × '+fmt(od[0])+'–'+fmt(od[1])+' ₽/м²', v:[S*od[0], S*od[1]]}); }
        var sum = sums(items.concat(extras));
        var res = [sum[0]*.1, sum[1]*.1];
        return { sections: [
          {h:'Остекление', items: items},
          {h:'Допы и отделка', items: extras}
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
    },
    smesi: {
      calc: 'micro_materials', qtyMode: true,
      tips: ['Миксер или насадка на дрель — мешать 30 кг вручную тяжело', 'Ёмкость 20–30 л: раствор теряет свойства при повторном замесе', 'Правило и сокол — разглаживать до схватывания', 'Плёнка на пол и скотч — капли смеси тяжело оттирать'],
      inputs: function(){ return [
        {t:'range', k:'area', label:'Площадь', min:5, max:100, step:1, unit:' м²'},
        {t:'range', k:'mm', label:'Толщина слоя', min:10, max:50, step:1, unit:' мм'},
        {t:'seg', k:'mix', label:'Тип смеси', options:[
          {v:'shtuk', l:'Гипсовая штукатурка'},{v:'styazhka', l:'Стяжка (цементная)'},{v:'naliv', l:'Наливной пол'}
        ]},
        {t:'seg', k:'pack', label:'Фасовка мешка', options:[
          {v:25, l:'25 кг'},{v:30, l:'30 кг'}
        ]},
        {t:'seg', k:'prim', label:'Фасовка канистры грунтовки', options:[
          {v:5, l:'5 л'},{v:10, l:'10 л'}
        ]}
      ];},
      compute: function(p){
        var r = p.mix==='shtuk'?[0.8,0.9]:(p.mix==='styazhka'?[1.8,2.0]:[1.5,1.7]);
        var m0 = Math.ceil(p.area*r[0]*p.mm/p.pack - 1e-9), m1 = Math.ceil(p.area*r[1]*p.mm/p.pack - 1e-9);
        var c0 = Math.ceil(p.area*0.10/p.prim - 1e-9), c1 = Math.ceil(p.area*0.15/p.prim - 1e-9);
        var mk = null;
        if(p.mix==='shtuk') mk = [Math.ceil(p.area/4.5-1e-9), Math.ceil(p.area/3.5-1e-9)];
        else if(p.mix==='styazhka') mk = [Math.ceil(p.area/7-1e-9), Math.ceil(p.area/5-1e-9)];
        var primkg = p.prim===10?11:5.5;
        var kg0 = Math.round(m0*p.pack + c0*primkg + (mk?mk[0]*0.5:0));
        var kg1 = Math.round(m1*p.pack + c1*primkg + (mk?mk[1]*0.5:0));
        var mq = (m0===m1?(m0===1?'1 мешок':m0+' '+qty_word(m1,'мешок','мешка','мешков')):m0+'–'+m1+' '+qty_word(m1,'мешок','мешка','мешков'));
        var cq = (c0===c1?(c0===1?'1 канистра по '+p.prim+' л':c0+' '+qty_word(c1,'канистра','канистры','канистр')+' по '+p.prim+' л'):c0+'–'+c1+' '+qty_word(c1,'канистра','канистры','канистр')+' по '+p.prim+' л');
        var kgq = (kg0===kg1?kg0:kg0+'–'+kg1)+' кг';
        var verdict, vq;
        if(kg1<=90){ verdict='увезёте сами'; vq='легковушка в одну поездку'; }
        else if(kg1<=240){ verdict='увезёте сами'; vq='2–3 поездки легковой'; }
        else if(kg1<=400){ verdict='«Газель» или 2–3 рейса легковой'; vq='много мешков — легче один рейс'; }
        else { verdict='нужна «Газель»'; vq='легковушка не увезёт'; }
        var items = [
          {l:(p.mix==='shtuk'?'Штукатурка, мешки':p.mix==='styazhka'?'Стяжка, мешки':'Наливной пол, мешки'),
           qty:mq,
           q:'расход '+String(r[0]).replace('.',',')+'–'+String(r[1]).replace('.',',')+' кг/м² на мм слоя · слой '+p.mm+' мм'},
          {l:'Грунтовка глубокого проникновения',
           qty:cq,
           q:'расход 0,1–0,15 л/м² на один слой — до укладки смеси'},
          (mk?{l:'Маяки 3 м, штуки', qty:(mk[0]===mk[1]?mk[0]+' шт':mk[0]+'–'+mk[1]+' шт'), q:'шаг 1,5–2 м по стенам / 2–3 м по полу'}:{l:'Маяки', qty:'не нужны', q:'наливной растекается сам — контроль по «ласточке» и игольчатому валику'}),
          {l:'Вес и доставка',
           qty:verdict,
           q:'вес '+kgq+' · '+vq}
        ];
        var total = mq+' · '+kgq;
        return { sections:[{h:'К покупке', items: items}], total: total, res:[0,0], delivery:null };
      }
    },
    plitka: {
      calc: 'micro_materials', qtyMode: true,
      tips: ['Крестики 2–3 мм — если укладываете без СВП', 'Губка и ведро — затирку смывают до схватывания', 'Насадка-миксер на дрель — замес клея однородный', 'Клинья СВП — многоразовые, продаются отдельно'],
      inputs: function(){ return [
        {t:'range', k:'area', label:'Площадь (стены или пол)', min:5, max:100, step:1, unit:' м²'},
        {t:'seg', k:'pack', label:'Площадь пачки (с этикетки)', options:[
          {v:1.08, l:'1,08 м²'},{v:1.44, l:'1,44 м²'},{v:2.16, l:'2,16 м²'}
        ]},
        {t:'seg', k:'zub', label:'Зубец шпателя (по размеру плитки)', options:[
          {v:6, l:'6 мм (до 30×30)'},{v:8, l:'8 мм (30×60)'},{v:10, l:'10 мм (от 60×60)'}
        ]},
        {t:'seg', k:'seam', label:'Ширина шва', options:[
          {v:2, l:'2 мм'},{v:4, l:'4 мм'},{v:6, l:'6 мм'}
        ]},
        {t:'seg', k:'jar', label:'Фасовка затирки', options:[
          {v:2, l:'Банка 2 кг'},{v:5, l:'Банка 5 кг'}
        ]},
        {t:'seg', k:'svp', label:'Фасовка пачки зажимов СВП', options:[
          {v:50, l:'50 шт'},{v:100, l:'100 шт'}
        ]}
      ];},
      compute: function(p){
        var t = Math.ceil(p.area*1.10/p.pack - 1e-9);
        var zub = p.zub===6?[2.5,3.5]:(p.zub===10?[4.5,5.5]:[3.5,4.5]);
        var seam = p.seam===4?[0.8,1.0]:(p.seam===6?[1.2,1.5]:[0.4,0.5]);
        var b0 = Math.ceil(p.area*zub[0]/25 - 1e-9), b1 = Math.ceil(p.area*zub[1]/25 - 1e-9);
        var j0 = Math.ceil(p.area*seam[0]/p.jar - 1e-9), j1 = Math.ceil(p.area*seam[1]/p.jar - 1e-9);
        var s0 = Math.ceil(p.area*3.5/p.svp - 1e-9), s1 = Math.ceil(p.area*5/p.svp - 1e-9);
        var kg0 = Math.round(t*p.pack*15 + b0*25 + j0*p.jar + s0*0.5);
        var kg1 = Math.round(t*p.pack*22 + b1*25 + j1*p.jar + s1*0.5);
        var tq = (t===1?'1 пачка':t+' '+pw(t));
        var bq = (b0===b1?(b0===1?'1 мешок':b0+' '+qty_word(b1,'мешок','мешка','мешков')):b0+'–'+b1+' '+qty_word(b1,'мешок','мешка','мешков'))+' по 25 кг';
        var jq = (j0===j1?(j0===1?'1 банка по '+p.jar+' кг':j0+' '+qty_word(j1,'банка','банки','банок')+' по '+p.jar+' кг'):j0+'–'+j1+' '+qty_word(j1,'банка','банки','банок')+' по '+p.jar+' кг');
        var sq = (s0===s1?(s0===1?'1 пачка по '+p.svp+' шт':s0+' '+pw(s1)+' по '+p.svp+' шт'):s0+'–'+s1+' '+pw(s1)+' по '+p.svp+' шт');
        var kgq = (kg0===kg1?kg0:kg0+'–'+kg1)+' кг';
        var verdict, vq;
        if(kg1<=90){ verdict='увезёте сами'; vq='легковушка в одну поездку'; }
        else if(kg1<=240){ verdict='увезёте сами'; vq='2–3 поездки легковой'; }
        else if(kg1<=400){ verdict='«Газель» или 2–3 рейса легковой'; vq='много плитки — легче один рейс'; }
        else { verdict='нужна «Газель»'; vq='легковушка не увезёт'; }
        var items = [
          {l:'Плитка (керамогранит), пачки',
           qty:tq,
           q:'пачка '+String(p.pack).replace('.',',')+' м² · запас 10% на подрезку · незапечатанную пачку вернёте'},
          {l:'Клей для плитки, мешки',
           qty:bq,
           q:'расход '+String(zub[0]).replace('.',',')+'–'+String(zub[1]).replace('.',',')+' кг/м² при зубце '+p.zub+' мм'},
          {l:'Затирка для швов',
           qty:jq,
           q:'расход '+String(seam[0]).replace('.',',')+'–'+String(seam[1]).replace('.',',')+' кг/м² при шве '+p.seam+' мм'},
          {l:'Зажимы СВП, пачки',
           qty:sq,
           q:'нужно '+Math.round(p.area*3.5)+'–'+Math.round(p.area*5)+' зажимов · клинья отдельно, многоразовые'},
          {l:'Вес и доставка',
           qty:verdict,
           q:'вес '+kgq+' · '+vq}
        ];
        var total = tq+' · '+kgq;
        return { sections:[{h:'К покупке', items: items}], total: total, res:[0,0], delivery:null };
      }
    },
    kraska: {
      calc: 'micro_materials', qtyMode: true,
      tips: ['Валик с ворсом 10–12 мм и кювета — слой ровнее кисти', 'Малярный скотч и плёнка — закрыть плинтус и розетки', 'Грунтовка под покраску — снизит расход краски', 'Лоток для валика и плёнка на ведро — не даст схватиться'],
      inputs: function(){ return [
        {t:'range', k:'area', label:'Площадь под покраску', min:5, max:100, step:1, unit:' м²'},
        {t:'seg', k:'coats', label:'Слоёв краски', options:[
          {v:1, l:'1 слой'},{v:2, l:'2 слоя (стандарт)'},{v:3, l:'3 слоя (тёмные цвета)'}
        ]}
      ];},
      compute: function(p){
        var v0 = Math.round(p.area*p.coats*0.8), v1 = Math.round(p.area*p.coats*1.1);
        function pick(V){
          var best = null;
          for(var b9=0; b9<=Math.ceil(V/90); b9++){
            for(var b27=0; b27<=Math.ceil(Math.max(V-90*b9,0)/27); b27++){
              var rem = V - 90*b9 - 27*b27;
              var b09 = rem > 0 ? Math.ceil(rem/9 - 1e-9) : 0;
              var total = 90*b9 + 27*b27 + 9*b09;
              var exc = total - V, cans = b9+b27+b09;
              if(!best || exc < best.exc || (exc===best.exc && cans < best.cans))
                best = {b9:b9, b27:b27, b09:b09, exc:exc, cans:cans, total:total};
            }
          }
          return best;
        }
        var pk = pick(v1);
        var lit = function(x){ return (x%10===0 ? String(x/10) : (x/10).toFixed(1).replace('.',','))+' л'; };
        var num = function(x){ return (x%10===0 ? String(x/10) : (x/10).toFixed(1).replace('.',',')); };
        var parts = [];
        if(pk.b9) parts.push(pk.b9+' '+qty_word(pk.b9,'ведро','ведра','вёдер')+' 9 л');
        if(pk.b27) parts.push(pk.b27+' '+qty_word(pk.b27,'банка','банки','банок')+' 2,7 л');
        if(pk.b09) parts.push(pk.b09+' '+qty_word(pk.b09,'банка','банки','банок')+' 0,9 л');
        var kg0 = Math.round(pk.total*1.2/10), kg1 = Math.round(pk.total*1.5/10);
        var kgq = (kg0===kg1?kg0:kg0+'–'+kg1)+' кг';
        var verdict, vq;
        if(kg1<=90){ verdict='увезёте сами'; vq='легковушка в одну поездку'; }
        else if(kg1<=240){ verdict='увезёте сами'; vq='2–3 поездки легковой'; }
        else { verdict='нужна «Газель» или доставка'; vq='много банок — легче один рейс'; }
        var items = [
          {l:'Краска, оптимальный набор банок',
           qty:parts.join(' + '),
           q:'итого '+lit(pk.total)+' при потребности '+num(v0)+'–'+num(v1)+' л · остаток '+lit(pk.exc)+' — на подкраску и углы'},
          {l:'Вес и доставка',
           qty:verdict,
           q:'вес '+kgq+' · '+vq}
        ];
        var total = parts.join(' + ')+' · '+kgq;
        return { sections:[{h:'К покупке', items: items}], total: total, res:[0,0], delivery:null };
      }
    },
    compare: {
      calc: 'micro_materials', qtyMode: true,
      tips: ['Сравнивайте в одной единице: кг с кг/м², л с л/м²', 'Расход берите с этикетки — на фактурной поверхности он выше', 'Учтите целые упаковки: 24,2 мешка — это 25', 'Сверьте вес и объём с этикетки — производители их «сжимают»'],
      inputs: function(){ return [
        {t:'range', k:'area', label:'Площадь покрытия', min:5, max:100, step:1, unit:' м²'},
        {t:'seg', k:'unit', label:'Единица измерения', options:[
          {v:'kg', l:'Килограммы (смеси)'},{v:'l', l:'Литры (краска, грунт)'}
        ]},
        {t:'num', k:'p1', label:'Товар 1: цена упаковки', unit:' ₽'},
        {t:'num', k:'v1', label:'Товар 1: вес или объём упаковки', unit:''},
        {t:'num', k:'r1', label:'Товар 1: расход на м² покрытия', unit:''},
        {t:'num', k:'p2', label:'Товар 2: цена упаковки', unit:' ₽'},
        {t:'num', k:'v2', label:'Товар 2: вес или объём упаковки', unit:''},
        {t:'num', k:'r2', label:'Товар 2: расход на м² покрытия', unit:''}
      ];},
      compute: function(p){
        var u = p.unit==='l'?'л':'кг';
        function side(c, vol, r){
          if(!(c>0) || !(vol>0) || !(r>0)) return null;
          var packs = Math.ceil(p.area*r/vol - 1e-9);
          return {per:c*r/vol, packs:packs, cost:packs*c, rest:packs*vol - p.area*r};
        }
        var a = side(p.p1, p.v1, p.r1), b = side(p.p2, p.v2, p.r2);
        function f1(x){ return (Math.round(x*10)/10).toFixed(1).replace('.',','); }
        if(!a || !b){
          return { sections:[{h:'К покупке', items:[{l:'Данные', qty:'—', q:'заполните цену, вес/объём и расход обоих товаров'}]}], total:'Введите данные обоих товаров', res:[0,0], delivery:null };
        }
        var m1 = p.v1/p.r1, m2 = p.v2/p.r2;
        var d = a.cost - b.cost;
        var win, total;
        if(Math.abs(a.per - b.per) < 0.05 && Math.abs(d) < 0.5){
          total = 'Паритет: цена за м² одинакова';
          win = 0;
        } else {
          win = d > 0 ? 2 : 1;
          total = 'Товар '+win+' выгоднее на '+fmt(Math.round(Math.abs(d)))+' ₽';
        }
        var items = [
          {l:'Товар 1',
           qty:fmt(a.per)+' ₽/м² · '+f1(m1)+' м² с упаковки',
           q:a.packs+' уп. на '+p.area+' м² → '+fmt(a.cost)+' ₽ · остаток '+f1(a.rest)+' '+u},
          {l:'Товар 2',
           qty:fmt(b.per)+' ₽/м² · '+f1(m2)+' м² с упаковки',
           q:b.packs+' уп. на '+p.area+' м² → '+fmt(b.cost)+' ₽ · остаток '+f1(b.rest)+' '+u},
          {l:'Итог сравнения',
           qty:(win===0?'паритет':(win===2?'Товар 2':'Товар 1'))+(win===0?'':' · выгода '+fmt(Math.round(Math.abs(d)))+' ₽'),
           q:'цена за м²: '+fmt(win===2?b.per:a.per)+' против '+fmt(win===2?a.per:b.per)+' · упаковок: '+a.packs+' против '+b.packs}
        ];
        return { sections:[{h:'Сравнение', items: items}], total: total, res:[0,0], delivery:null };
      }
    },
    profil: {
      calc: 'micro_materials', qtyMode: true,
      tips: ['Саморезы кровельные с EPDM-прокладкой — не «дешёвые»', 'Торцевая и стартовая планки — по периметру обшивки', 'Раскрой на плёнке и маркером — не царапать полимерное покрытие', 'Перчатки с обрезиненной ладонью — края листа острые'],
      inputs: function(){ return [
        {t:'range', k:'area', label:'Площадь обшивки', min:5, max:200, step:1, unit:' м²'},
        {t:'seg', k:'profil', label:'Материал (рабочая ширина)', options:[
          {v:'s8', l:'Профлист С8 (1,15 м)'},{v:'s20', l:'Профлист С20 (1,10 м)'},{v:'s21', l:'Профлист С21 (1,00 м)'},{v:'sayding', l:'Металлосайдинг (0,20 м)'},{v:'vagonka', l:'Вагонка (0,088 м)'}
        ]},
        {t:'range', k:'length', label:'Длина листа', min:0.8, max:6, step:0.1, unit:' м'},
        {t:'seg', k:'pack', label:'Фасовка саморезов', options:[
          {v:250, l:'Коробка 250 шт'},{v:500, l:'Коробка 500 шт'}
        ]}
      ];},
      compute: function(p){
        var P = {
          s8:{w:1.15, kg:[4.2,4.8], u:['лист','листа','листов'], name:'Профлист С8'},
          s20:{w:1.10, kg:[4.6,5.2], u:['лист','листа','листов'], name:'Профлист С20'},
          s21:{w:1.00, kg:[5.0,5.7], u:['лист','листа','листов'], name:'Профлист С21'},
          sayding:{w:0.20, kg:[3.5,4.5], u:['панель','панели','панелей'], name:'Металлосайдинг'},
          vagonka:{w:0.088, kg:[3.8,4.6], u:['доска','доски','досок'], name:'Вагонка'}
        }[p.profil];
        var w = P.w, L = p.length;
        var n0 = Math.ceil(p.area*1.05/(w*L) - 1e-9), n1 = Math.ceil(p.area*1.10/(w*L) - 1e-9);
        var s0 = Math.ceil(p.area*6*1.1/p.pack - 1e-9), s1 = Math.ceil(p.area*8*1.1/p.pack - 1e-9);
        var kg0 = Math.round(n0*w*L*P.kg[0] + s0*p.pack*0.005);
        var kg1 = Math.round(n1*w*L*P.kg[1] + s1*p.pack*0.005);
        var lq = (L%1===0 ? L : L.toFixed(1).replace('.',','))+' м';
        var nq = (n0===n1 ? (n0===1?'1 '+P.u[0] : n0+' '+qty_word(n1,P.u[0],P.u[1],P.u[2])) : n0+'–'+n1+' '+qty_word(n1,P.u[0],P.u[1],P.u[2]));
        var sq = (s0===s1 ? (s0===1?'1 пачка по '+p.pack+' шт':s0+' '+pw(s1)+' по '+p.pack+' шт') : s0+'–'+s1+' '+pw(s1)+' по '+p.pack+' шт');
        var kgq = (kg0===kg1?kg0:kg0+'–'+kg1)+' кг';
        var verdict, vq;
        if(kg1<=90){ verdict='увезёте сами'; vq='легковушка в одну поездку'; }
        else if(kg1<=240){ verdict='увезёте сами'; vq='2–3 поездки легковой или «Газель» на 1 рейс'; }
        else { verdict='нужна «Газель» или доставка металлобазы'; vq='листы тяжёлые — легковушка не увезёт'; }
        var items = [
          {l:P.name,
           qty:nq+' по '+lq,
           q:'рабочая ширина '+String(w).replace('.',',')+' м · запас 5–10% на подрезку · полную ширину не считайте'},
          {l:'Саморезы, пачки',
           qty:sq,
           q:'нужно '+Math.round(p.area*6*1.1)+'–'+Math.round(p.area*8*1.1)+' шт (6–8 на м², запас 10% включён)'},
          {l:'Вес и доставка',
           qty:verdict,
           q:'вес '+kgq+' · '+vq}
        ];
        var total = nq+' · '+kgq;
        return { sections:[{h:'К покупке', items: items}], total: total, res:[0,0], delivery:null };
      }
    },
    pilomat: {
      calc: 'micro_materials', qtyMode: true,
      tips: ['Проверьте счёт: число досок × объём одной = сколько кубов вы платите', 'Сорт и обзол уточняйте до оплаты — по торцам пачки', 'Длину планируйте с отпилом: фактическая 5,9–6,1 м', 'Доставку от 2 м³ многие лесобазы делают бесплатной'],
      inputs: function(){ return [
        {t:'range', k:'qty', label:'Количество, штук', min:1, max:200, step:1, unit:' шт'},
        {t:'seg', k:'board', label:'Сечение', options:[
          {v:'25x100', l:'Доска 25×100'},{v:'25x150', l:'Доска 25×150'},{v:'40x150', l:'Доска 40×150'},{v:'50x150', l:'Доска 50×150'},{v:'50x200', l:'Доска 50×200'},{v:'100x100', l:'Брус 100×100'}
        ]},
        {t:'range', k:'length', label:'Длина доски', min:2, max:6.5, step:0.5, unit:' м'},
        {t:'num', k:'price', label:'Цена за куб на лесобазе', unit:' ₽/м³'},
        {t:'seg', k:'wet', label:'Влажность', options:[
          {v:'dry', l:'Сухая (500–550 кг/м³)'},{v:'est', l:'Естественной влажности (650–750)'}
        ]}
      ];},
      compute: function(p){
        var mm = String(p.board).split('x');
        var w = parseInt(mm[0],10)/1000, h = parseInt(mm[1],10)/1000;
        var vol = w*h*p.length, V = p.qty*vol, pcs = 1/vol;
        var f1 = function(x){ return (Math.round(x*10)/10).toFixed(1).replace('.',','); };
        var fV = function(x){ return (x<0.1? x.toFixed(3):x.toFixed(2)).replace('.',','); };
        var d = p.wet==='dry' ? [500,550] : [650,750];
        var kg0 = Math.round(V*d[0]), kg1 = Math.round(V*d[1]);
        var kgq = (kg0===kg1?kg0:kg0+'–'+kg1)+' кг';
        var bl = String(p.board).replace('x','×');
        var lq = (p.length%1===0? p.length : p.length.toFixed(1).replace('.',','))+' м';
        var sw = qty_word(p.qty,'штука','штуки','штук');
        var pricePer = p.price>0 ? fmt(Math.round(vol*p.price))+' ₽' : '—';
        var sum = p.price>0 ? fmt(Math.round(V*p.price))+' ₽' : '—';
        var verdict, vq;
        if(kg1<=90){ verdict='увезёте сами'; vq='легковушка в одну поездку'; }
        else if(kg1<=240){ verdict='увезёте сами'; vq='2–3 поездки легковой или «Газель» на 1 рейс'; }
        else { verdict='нужна «Газель» или доставка лесобазы'; vq='лёгкие рейсы не увезут — заказывайте доставку'; }
        var items = [
          {l:'Штук в 1 м³',
           qty: f1(pcs)+' шт',
           q:'доска '+bl+'×'+lq+' — '+fV(vol)+' м³'},
          {l:'Ваш заказ',
           qty: fV(V)+' м³ · '+pricePer+' за доску',
           q: p.qty+' '+sw+' → '+sum+' · проверьте счёт: куб × объём доски'},
          {l:'Вес и доставка',
           qty: verdict,
           q: 'вес '+kgq+' · плотность '+d[0]+'–'+d[1]+' кг/м³ · '+vq}
        ];
        var total = p.qty+' '+sw+(p.price>0? ' · '+sum : ' · введите цену за куб');
        return { sections:[{h:'К покупке', items: items}], total: total, res:[0,0], delivery:null };
      }
    },
    plintus: {
      calc: 'micro_materials', qtyMode: true,
      tips: ['Монтажный клей или саморезы в пазы — по типу стены', 'Герметик в цвет плинтуса — для щелей на стыках', 'Ножовка с мелким зубом и стусло — ровные резы в углах', 'Промеряйте каждую стену отдельно — периметр «в среднем» подводит'],
      inputs: function(){ return [
        {t:'range', k:'perim', label:'Периметр помещения', min:8, max:60, step:1, unit:' м'},
        {t:'range', k:'doors', label:'Дверных проёмов (вычет 0,9 м)', min:0, max:4, step:1, unit:' шт'},
        {t:'seg', k:'kl', label:'Длина хлыста', options:[
          {v:2.2, l:'Хлыст 2,2 м'},{v:2.4, l:'Хлыст 2,4 м'},{v:2.5, l:'Хлыст 2,5 м'}
        ]},
        {t:'range', k:'in_ang', label:'Внутренних углов', min:0, max:8, step:1, unit:' шт'},
        {t:'range', k:'out_ang', label:'Наружных углов', min:0, max:4, step:1, unit:' шт'}
      ];},
      compute: function(p){
        var Pw = Math.max(p.perim - p.doors*0.9, 0), L = p.kl;
        if(Pw <= 0){
          return { sections:[{h:'К покупке', items:[{l:'Данные', qty:'—', q:'периметр минус проёмы — укажите размеры'}]}], total:'Укажите периметр и проёмы', res:[0,0], delivery:null };
        }
        var k = Math.max(1, p.in_ang);
        var n = Math.ceil(Pw*1.10/L - 1e-9);
        var conn = Math.max(0, k*(Math.ceil(Pw/k/L - 1e-9) - 1));
        var fin = p.in_ang + p.out_ang + conn + p.doors*2;
        var nq = (n===1?'1 хлыст':n+' '+qty_word(n,'хлыст','хлыста','хлыстов'))+' по '+(L.toFixed(1).replace('.',','))+' м';
        var dw = (p.doors===1?'1 дверь':p.doors+' дверей');
        var items = [
          {l:'Плинтус, хлысты',
           qty:nq,
           q:'периметр '+(Math.round(Pw*10)/10).toFixed(1).replace('.',',')+' м после вычета '+dw+'×0,9 м · запас 10% на подрезку'},
          {l:'Уголки внутренние',
           qty:p.in_ang+' шт',
           q:'на каждый внутренний угол; берите в цвет плинтуса'},
          {l:'Уголки наружные',
           qty:p.out_ang+' шт',
           q:'на выступающие углы — эркеры, колонны, ниши'},
          {l:'Соединители',
           qty:conn+' шт',
           q:'стыки хлыстов по прямым участкам; при неровных стенах возьмите на 1–2 больше'},
          {l:'Заглушки левые',
           qty:p.doors+' шт',
           q:'торец плинтуса у двери слева; по дверям — '+dw},
          {l:'Заглушки правые',
           qty:p.doors+' шт',
           q:'торец справа; не уверены в стороне — берите по одной каждой'}
        ];
        var total = nq+' · фурнитура '+fin+' шт';
        return { sections:[{h:'К покупке', items: items}], total: total, res:[0,0], delivery:null };
      }
    },
    pvh: {
      calc: 'micro_materials', qtyMode: true,
      tips: ['Санитарный силикон (белый/прозрачный, 1 туба) — стыки в ванной', 'Пистолет для герметика/клея — если нет дома', 'Строительный нож с запасными лезвиями (или ножовка по металлу)', 'Уровень и угольник — зарезка галтели под 45°'],
      inputs: function(){ return [
        {t:'seg', k:'scope', label:'Что обшиваем', options:[
          {v:'steny', l:'Только стены'},{v:'oba', l:'Стены + потолок'},{v:'potolok', l:'Только потолок'}
        ]},
        {t:'range', k:'len', label:'Длина помещения', min:0.8, max:8, step:0.1, unit:' м'},
        {t:'range', k:'wid', label:'Ширина помещения', min:0.8, max:8, step:0.1, unit:' м'},
        {t:'range', k:'hgt', label:'Высота потолка', min:2.2, max:3.2, step:0.05, unit:' м'},
        {t:'range', k:'drs', label:'Дверей (ширина 0,7 м)', min:0, max:4, step:1, unit:' шт'},
        {t:'range', k:'wnd', label:'Окон', min:0, max:4, step:1, unit:' шт'},
        {t:'range', k:'ina', label:'Внутренних углов', min:0, max:12, step:1, unit:' шт'},
        {t:'range', k:'out', label:'Наружных углов (короб стояка)', min:0, max:6, step:1, unit:' шт'},
        {t:'seg', k:'pw', label:'Ширина панели', options:[
          {v:25, l:'25 см (самая ходовая)'},{v:37.5, l:'37,5 см'},{v:50, l:'50 см'},{v:10, l:'10 см (вагонка)'}
        ]},
        {t:'seg', k:'pl', label:'Длина панели', options:[{v:2.7, l:'2,7 м'},{v:3, l:'3,0 м'}]},
        {t:'seg', k:'mnt', label:'Способ монтажа', options:[
          {v:'glue', l:'На клей (жидкие гвозди)'},{v:'latte', l:'На обрешётку (брусок/профиль)'},{v:'clips', l:'На ПВХ-рейку с клипсами'}
        ]},
        {t:'toggle', k:'plinth', label:'Под панелями будет напольный плинтус'}
      ];},
      compute: function(p){
        var Wp = p.pw/100, Pl = p.pl;
        var Pper = 2*(p.len + p.wid), H = p.hgt;
        var Lst = Math.max(Pper - p.drs*0.7, 0);
        var walls = (p.scope !== 'potolok');
        var ceilr = (p.scope !== 'steny');
        var lenLong = Math.max(p.len, p.wid), lenShort = Math.min(p.len, p.wid);
        var items = [], warn = null;
        var pan = [], prof = [], supp = [];
        if (walls && H > Pl + 1e-9){
          warn = {l:'⚠ Панель '+Pl+' м короче высоты стен '+H+' м',
            qty:'нужна панель 3,0 м',
            q:'иначе каждую полосу придётся стыковать через H-профиль — стыков больше, а вида меньше'};
        }
        var nSt = 0, nBase = 0;
        if (walls){
          nBase = Math.ceil(Lst/Wp - 1e-9);
          if (p.drs > 0 && H > 2.3) nBase += p.drs;
          nSt = Math.max(Math.ceil(nBase*1.1 - 1e-9), nBase + 1);
          pan.push({l:'Панели на стены',
            qty:nSt+' шт по '+String(Pl).replace('.',',')+' м',
            q:'полос '+nBase+' · ширина полосы '+String(Wp).replace('.',',')+' м · вычет дверей '+p.drs+'×0,7 м · запас 10% на подрезку'+(p.drs>0&&H>2.3?', +1 на наддверный участок':'')});
        }
        var nCe = 0, strips = 0, perPanel = 0;
        if (ceilr){
          strips = Math.ceil(lenShort/Wp - 1e-9);
          if (lenLong <= Pl){
            perPanel = Math.max(Math.floor(Pl/lenLong - 1e-9), 1);
            nCe = Math.ceil(strips/perPanel - 1e-9);
          } else {
            nCe = strips * Math.ceil(lenLong/Pl - 1e-9);
          }
          pan.push({l:'Панели на потолок',
            qty:nCe+' шт по '+String(Pl).replace('.',',')+' м',
            q:'полос '+strips+' × '+(perPanel>=1?String(perPanel)+' полосы с панели — кроем вдоль стены '+String(lenLong).replace('.',',')+' м':'стыковка по длине — ')+String(lenShort).replace('.',',')+' м поперёк'});
        }
        // Профили, хлысты по 3,0 м
        var galt = Math.ceil(Pper*1.1/3.0 - 1e-9);
        var start = 0, fprof = 0, hprof = 0;
        if (walls){
          start = p.plinth ? Math.ceil(p.drs*5.0/3.0 - 1e-9) : Math.ceil((Lst + p.drs*5.0)/3.0 - 1e-9);
          fprof = 2*p.drs + 2*p.wnd;
          if (H > Pl) hprof += nBase;
        }
        if (ceilr && lenLong > Pl) hprof += strips * (Math.ceil(lenLong/Pl - 1e-9) - 1);
        prof.push({l:'Внутренний угол', qty:p.ina+' шт', q:'1 хлыст на угол при высоте до 3 м'});
        prof.push({l:'Наружный угол', qty:p.out+' шт', q:'короб стояка, выступы, откосы'});
        prof.push({l:'Потолочный плинтус (галтель)',
          qty:galt+' шт по 3,0 м',
          q:'периметр '+String(Pper).replace('.',',')+' м × 1,1 — запас на зарезку углов под 45°'});
        if (start) prof.push({l:'Стартовый (П-профиль)',
          qty:start+' шт по 3,0 м',
          q:(p.plinth?'только вокруг проёмов: '+p.drs+'×5 м':'низ стен '+String(Lst).replace('.',',')+' м + двери '+p.drs+'×5 м')+' · с напольным плинтусом старт не нужен'});
        if (fprof) prof.push({l:'F-профиль (финишный)',
          qty:fprof+' шт по 3,0 м',
          q:'2 хлыста на дверь и 2 на окно: стойки по 2 м + верх'});
        if (hprof) prof.push({l:'Соединительный (H-профиль)',
          qty:hprof+' шт по 3,0 м',
          q:warn?'высота больше длины панели — стыковка каждой полосы':'стыки панелей по длине — берите в цвет панели'});
        prof.push({l:'Проверьте на полке', qty:'толщина профиля',
          q:'должна совпадать с панелью — обычно 8 или 10 мм; несовпадение = щели на стыках'});
        // Сопутствующие по способу монтажа
        var Sst = walls ? Lst*H : 0, Spot = ceilr ? p.len*p.wid : 0, S = Sst + Spot;
        if (p.mnt === 'glue'){
          var tubs = Math.max(1, Math.ceil(S/3.5 - 1e-9));
          var prim = Math.max(1, Math.ceil(S/30 - 1e-9));
          supp.push({l:'Жидкие гвозди (300 мл)',
            qty:tubs+' '+qty_word(tubs,'туба','тубы','туб'),
            q:'1 туба на 3,5 м² · берите клей без растворителей (для ПВХ), иначе пластик поведёт'});
          supp.push({l:'Грунтовка глубокого проникновения',
            qty:prim+' '+qty_word(prim,'канистра','канистры','канистр')+' по 5 л',
            q:'до 30 м² с канистры — перед монтажом на клей'});
        } else {
          var rowsW = walls ? Math.floor(H/0.5) + 1 : 0;
          var rowsC = ceilr ? Math.floor(lenShort/0.5) + 1 : 0;
          var mtr = (walls ? Pper*rowsW : 0) + (ceilr ? lenLong*rowsC : 0);
          mtr = mtr*1.1;
          var kh = Math.ceil(mtr/3.0 - 1e-9);
          var dyl = Math.round(mtr*2);
          var isClips = p.mnt === 'clips';
          var kr = Math.round((nSt*rowsW + nCe*rowsC)*(isClips?0:6));
          var clips = isClips ? Math.ceil((nSt*rowsW + nCe*rowsC)*1.15 - 1e-9) : 0;
          supp.push({l:(isClips?'ПВХ-рейка, хлысты 3,0 м':'Обрешётка, хлысты 3,0 м'),
            qty:kh+' шт',
            q:'ряды через 0,5 м: стен '+(walls?rowsW:0)+', потолок '+(ceilr?rowsC:0)+' · метраж '+Math.round(mtr)+' м с запасом 10%'});
          supp.push({l:'Дюбель-гвозди 6×40/6×60',
            qty:dyl+' шт',
            q:'шаг крепления рейки к стене 50 см — 2 шт на метр'});
          if (isClips){
            supp.push({l:'Монтажные клипсы (кляймеры)',
              qty:clips+' шт · '+Math.ceil(clips/100 - 1e-9)+' '+pw(Math.ceil(clips/100))+' по 100',
              q:'панели × ряды с запасом 15% — пачками по 50 и 100 шт'});
          } else {
            supp.push({l:'Саморезы «клопы» (или скобы 8–10 мм)',
              qty:kr+' шт · '+Math.ceil(kr/500 - 1e-9)+' '+pw(Math.ceil(kr/500))+' по 500',
              q:'~6 шт на панель на каждый ряд — пачки 250–500 шт на весь санузел'});
          }
        }
        supp.push({l:'Логистика', qty:'не влезет в седан',
          q:'длина панелей '+String(Pl).replace('.',',')+' м и профилей 3,0 м — нужен универсал, багажник на крышу или доставка магазина'});
        var tPan = nSt + nCe;
        var tProf = p.ina + p.out + galt + start + fprof + hprof;
        var total = 'Панелей: '+tPan+' · профилей: '+tProf+' шт';
        var secPan = []; if (warn) secPan.push(warn); secPan = secPan.concat(pan);
        return { sections:[
          {h:'Панели', items: secPan},
          {h:'Профили — хлысты 3,0 м', items: prof},
          {h:'Сопутствующие материалы', items: supp}
        ], total: total, res:[0,0], delivery:null };
      }
    }
  };

  function qty_word(n, one, few, many){ var m=n%10,h=n%100; return (m===1&&h!==11)?one:(m>=2&&m<=4&&(h<12||h>14))?few:many; }

  function sums(items){
    return [items.reduce(function(s,i){return s+i.v[0];},0), items.reduce(function(s,i){return s+i.v[1];},0)];
  }

  var CALC_NAMES = { repair:'Ремонт в новостройке', ceiling:'Натяжные потолки', fence:'Забор и ворота', door:'Межкомнатные двери', oboi:'Обои: рулоны', laminat:'Ламинат: пачки', smesi:'Сухие смеси: мешки', plitka:'Плитка: пачки', kraska:'Краска: набор банок', compare:'Сравнение: ₽/м²', profil:'Профлист: листы', pilomat:'Пиломатериал: штуки ↔ кубы', plintus:'Плинтусы: хлысты и фурнитура', pvh:'ПВХ-панели и профили', window:'Окна ПВХ', balcony:'Остекление балкона', 'kalkulyator-materialov-tyumen':'Калькуляторы материалов', 'planirovshchik-pomeshcheniya-tyumen':'Планировщик помещения', 'priemka-etapov-tyumen':'Приёмка этапов', 'chto-sprosit-u-prodavtsa-tyumen':'Вопросы продавцу', 'moy-remont':'Мой ремонт', 'kalkulyator-ipoteki-tyumen':'Досрочка по ипотеке', 'cena-vladeniya-kvartiry-tyumen':'Цена владения квартирой', 'passport-deal':'Паспорт сделки', 'statyi-tyumen':'Статьи о ремонте', 'putevoditel-po-remontu-tyumen':'Путеводитель по ремонту', 'kak-vybrat-tyumen':'Как выбрать: гайды' };
  var SHARE_SLUG = { repair:'remont-v-novostroyke-tyumen.html', ceiling:'natyazhnye-potolki-tyumen.html', fence:'kalkulyator-zabora-tyumen.html', door:'mezhkomnatnye-dveri-tyumen.html', oboi:'skolko-oboev-tyumen.html', laminat:'skolko-laminata-tyumen.html', smesi:'sukhie-smesi-tyumen.html', plitka:'skolko-plitki-tyumen.html', kraska:'skolko-kraski-tyumen.html', compare:'vygodnee-na-polke-tyumen.html', profil:'skolko-proflista-tyumen.html', pilomat:'skolko-pilomateriala-tyumen.html', plintus:'skolko-plintusa-tyumen.html', pvh:'skolko-pvh-panelej-tyumen.html', window:'okna-pvh-tyumen.html', balcony:'osteklenie-balkona-tyumen.html', 'kalkulyator-materialov-tyumen':'kalkulyator-materialov-tyumen.html', 'planirovshchik-pomeshcheniya-tyumen':'planirovshchik-pomeshcheniya-tyumen.html', 'priemka-etapov-tyumen':'priemka-etapov-tyumen.html', 'chto-sprosit-u-prodavtsa-tyumen':'chto-sprosit-u-prodavtsa-tyumen.html', 'moy-remont':'moy-remont.html', 'kalkulyator-ipoteki-tyumen':'kalkulyator-ipoteki-tyumen.html', 'cena-vladeniya-kvartiry-tyumen':'cena-vladeniya-kvartiry-tyumen.html', 'passport-deal':'passport-deal.html', 'statyi-tyumen':'statyi-tyumen.html', 'putevoditel-po-remontu-tyumen':'putevoditel-po-remontu-tyumen.html', 'kak-vybrat-tyumen':'kak-vybrat-tyumen.html' };
  var TIER_LABEL = { economy:'Эконом', optimal:'Оптимальный', reserve:'С запасом' };

  function paramsLine(def, pr){
    return def.inputs().filter(function(i){return i.t==='range'||i.t==='seg'||i.t==='toggle'||i.t==='num';}).map(function(i){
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
    try {
      if (location.search && location.search.length > 1 && window.URLSearchParams) {
        var qp = new URLSearchParams(location.search);
        def.inputs().forEach(function(inp){
          if (!qp.has(inp.k)) return;
          if (inp.t==='range' || inp.t==='num'){
            var nn = parseFloat(String(qp.get(inp.k)).replace(',','.'));
            if (isFinite(nn)) state[inp.k] = Math.min(inp.max, Math.max(inp.min, nn));
          } else if (inp.t==='toggle') { state[inp.k] = qp.get(inp.k) === '1'; }
          else { state[inp.k] = qp.get(inp.k); }
        });
        if (qp.get('pm') === '1') state.perimManual = true;
      }
    } catch(e){}
    var html = '';
    def.inputs().forEach(function(inp){
      var v = state[inp.k];
      if(v === undefined){
        if(inp.t==='toggle') v = false;
        else if(inp.t==='range') v = inp.min + (inp.max-inp.min)/2;
        else if(inp.t==='num') v = (inp.min||0);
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
      } else if(inp.t==='num'){
        html += '<div class="ctl"><label><span>'+inp.label+'</span></label>'+
          '<input type="text" inputmode="decimal" id="in_'+inp.k+'" class="ninput" value="'+v+'"></div>';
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
      html += '<div class="noprint" style="margin:8px 0 2px;display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn ghost" id="slist_'+type+'">Скопировать список покупок</button><button type="button" class="btn ghost" id="share_'+type+'">Поделиться расчётом</button></div>';
      html += '<div class="installbar noprint on" id="ib_'+type+'"><button class="installbtn" type="button">📲 Добавить на экран телефона, чтобы не потерять расчёт</button><div class="installhint">На iPhone: нажмите кнопку «Поделиться» внизу экрана → «На экран Домой». На Android: меню браузера (⋮) → «Установить приложение».</div></div>';
    } else {
      html += '<div class="noprint" style="margin:8px 0 2px;display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn ghost" id="share_'+type+'">Поделиться расчётом</button></div>';
    }
    el.innerHTML = html;

    var page = SHARE_SLUG[type] || location.pathname.replace(/^\//,'');
    var shareBtn = function(btn){
      btn.addEventListener('click', function(){
        var qs = '';
        try {
          var pr = new URLSearchParams();
          def.inputs().forEach(function(inp){
            var vv = state[inp.k];
            if (typeof vv === 'number' && isFinite(vv)) pr.set(inp.k, String(vv));
            else if (typeof vv === 'boolean') pr.set(inp.k, vv ? '1' : '0');
            else if (typeof vv === 'string') pr.set(inp.k, vv);
          });
          if (state.perimManual) pr.set('pm', '1');
          qs = pr.toString();
        } catch(e){}
        var url = location.origin + '/' + page + (qs ? '?' + qs : '');
        var label = function(t){ btn.textContent = t; setTimeout(function(){ btn.textContent = 'Поделиться расчётом'; }, 2500); };
        if (window.navigator.share){
          navigator.share({title: document.title, text: CALC_NAMES[type] + ' — расчёт на lut72.ru', url: url}).then(function(){ label('Поделились ✓'); }).catch(function(){});
          if(window.ym) ym(window.YM_ID,'reachGoal','share_calc',{calc:type});
        } else {
          var done = false;
          try {
            if (navigator.clipboard && navigator.clipboard.writeText) {
              navigator.clipboard.writeText(url).then(function(){ label('Ссылка скопирована ✓'); }, function(){ label('Скопируйте адрес из браузера'); });
              done = true;
            }
          } catch(e){}
          if (!done) {
            try {
              var ta = document.createElement('textarea');
              ta.value = url;
              ta.style.position = 'fixed'; ta.style.opacity = '0';
              document.body.appendChild(ta); ta.focus(); ta.select();
              done = !!(document.execCommand && document.execCommand('copy'));
              document.body.removeChild(ta);
            } catch(e){}
            label(done ? 'Ссылка скопирована ✓' : 'Скопируйте адрес из браузера');
          }
          if(window.ym) ym(window.YM_ID,'reachGoal','share_calc',{calc:type});
        }
      });
    };
    var sh = $('#share_'+type, el);
    if (sh) shareBtn(sh);

    var rowsBox = $('#rows_'+type);
    var totalBox = $('#total_'+type);
    var lastHigh = false;

    function read(){
      def.inputs().forEach(function(inp){
        var el2 = $('#in_'+inp.k, el);
        if(!el2) return;
        if(inp.t==='range'){ state[inp.k] = parseFloat(el2.value); }
        else if(inp.t==='num'){ var xn = parseFloat(String(el2.value).replace(',','.')); state[inp.k] = isNaN(xn)?0:xn; }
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

  // Кнопка «Добавить на экран телефона» (PWA)
  var deferred = null;
  var isStandalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
  var isIOS = /iPhone|iPad|iPod/i.test(navigator.userAgent) && !window.MSStream;
  var el;
  function showI(){ document.querySelectorAll('.installbar,.dfoot,.installlink').forEach(function(e2){ e2.classList.add('on'); }); }
  function hideI(){ document.querySelectorAll('.installbar,.dfoot,.installlink').forEach(function(e2){ e2.classList.remove('on'); }); }
  if (isStandalone){ hideI(); }
  else {
    if (isIOS) showI();
    window.addEventListener('beforeinstallprompt', function(e){
      e.preventDefault();
      deferred = e;
      showI();
    });
    document.addEventListener('click', function(ev){
      var btn = ev.target && ev.target.closest ? ev.target.closest('.installbtn') : null;
      if(!btn) return;
      ev.preventDefault();
      if (deferred){
        deferred.prompt();
        if (deferred.userChoice && deferred.userChoice.then){
          deferred.userChoice.then(function(r){
            if (r && r.outcome === 'accepted') hideI();
            deferred = null;
          });
        } else { deferred = null; }
      } else {
        el = btn.parentElement ? btn.parentElement.querySelector('.installhint') : null;
        if (el) el.classList.toggle('on');
      }
    });
    window.addEventListener('appinstalled', hideI);
  }
  if ('serviceWorker' in navigator){ try { navigator.serviceWorker.register('assets/sw.js'); } catch(e){} }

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

  // ---------- Избранное (localStorage, без сервера) ----------
  var FAV_KEY='lut72_favorites', FAV_HINT='lut72_fav_pwa_hidden';
  function favGet(){
    try{ var v=JSON.parse(localStorage.getItem(FAV_KEY)||'[]'); return Array.isArray(v)?v.filter(function(x){return CALC_NAMES[x];}):[]; }catch(e){ return []; }
  }
  function favSet(a){ try{ localStorage.setItem(FAV_KEY, JSON.stringify(a)); }catch(e){} }
  var favToastT=null;
  function favToast(msg){
    var t=document.getElementById('favtoast');
    if(!t){ t=document.createElement('div'); t.id='favtoast'; t.className='favtoast'; document.body.appendChild(t); }
    t.textContent=msg; t.classList.add('on');
    if(favToastT) clearTimeout(favToastT);
    favToastT=setTimeout(function(){ t.classList.remove('on'); }, 2000);
  }
  function updateStars(){
    var f=favGet();
    document.querySelectorAll('[data-fav]').forEach(function(b){
      var on=f.indexOf(b.getAttribute('data-fav'))>=0;
      b.classList.toggle('faved', on);
      b.textContent = on ? '\u2605' : '\u2606';
      b.setAttribute('aria-label', on ? 'Убрать из избранного' : 'В избранное');
    });
  }
  function renderFavBar(){
    var bar=document.getElementById('favbar');
    if(!bar) return;
    var f=favGet();
    if(!f.length){ bar.style.display='none'; bar.innerHTML=''; return; }
    var chips=f.map(function(id){
      return '<span class="favchip"><a href="/'+SHARE_SLUG[id]+'">'+CALC_NAMES[id]+'</a><button type="button" class="x" data-unfav="'+id+'" aria-label="Убрать из избранного">\u00d7</button></span>';
    }).join('');
    var pwa='';
    var standalone = window.matchMedia && window.matchMedia('(display-mode: standalone)').matches;
    if(f.length<=2 && !standalone){
      var hidden=false; try{ hidden = localStorage.getItem(FAV_HINT)==='1'; }catch(e){}
      if(!hidden) pwa='<div class="favpwa"><span>Добавьте lut72.ru на главный экран телефона, чтобы открывать избранные расчёты в одно касание.</span><a href="install.html">Установить →</a><button type="button" class="x" data-favpwa-hide="1" aria-label="Скрыть подсказку">\u00d7</button></div>';
    }
    bar.style.display='';
    bar.innerHTML='<div class="favtitle">\u2605 Избранное</div><div class="favchips">'+chips+'</div>'+pwa;
  }
  document.addEventListener('click', function(e){
    if(!e.target.closest) return;
    var add=e.target.closest('[data-fav]');
    if(add){
      var id=add.getAttribute('data-fav');
      if(!CALC_NAMES[id]) return;
      var f=favGet(), i=f.indexOf(id);
      if(i>=0){ f.splice(i,1); favToast('Убрано из избранного'); }
      else { f.unshift(id); favToast('Добавлено в избранное на этом устройстве'); }
      favSet(f); updateStars(); renderFavBar();
      if(window.ym) ym(window.YM_ID,'reachGoal', i>=0 ? 'fav_remove' : 'fav_add', {calc:id});
      return;
    }
    var rm=e.target.closest('[data-unfav]');
    if(rm){
      var id2=rm.getAttribute('data-unfav');
      var f2=favGet(), j=f2.indexOf(id2);
      if(j>=0) f2.splice(j,1);
      favSet(f2); favToast('Убрано из избранного'); updateStars(); renderFavBar();
      return;
    }
    if(e.target.closest('[data-favpwa-hide]')){
      try{ localStorage.setItem(FAV_HINT,'1'); }catch(err){}
      renderFavBar();
      return;
    }
  });
  updateStars(); renderFavBar();

  // ---------- Путеводитель по ремонту: квиз + сводка + маршрутизация ----------
  var GKEY = 'lut72_guide';
  var gq = document.getElementById('gquiz');
  if (gq){
    function gi(calc, key){ return P.calculators[calc].items[key]; }
    function gmul(v, n){ return [v[0]*n, v[1]*n]; }
    function gsave(s){ try{ localStorage.setItem(GKEY, JSON.stringify(s)); }catch(e){} }
    function gload(){ try{ var s = JSON.parse(localStorage.getItem(GKEY)||'null'); return (s && typeof s.step === 'number') ? s : null; }catch(e){ return null; } }
    function gclear(){ try{ localStorage.removeItem(GKEY); }catch(e){} }
    function gTrack(el){
      if(!el || !el.style) return;
      var min = parseFloat(el.min)||20, max = parseFloat(el.max)||100, v = parseFloat(el.value)||min;
      el.style.setProperty('--p', ((v-min)/(max-min)*100).toFixed(1)+'%');
    }
    function ggoal(n, p){ if(window.ym){ try{ ym(window.YM_ID,'reachGoal',n,p||{}); }catch(e){} } }

    var G_TYPES = [
      {v:'chernovaya', t:'Новостройка — черновая', d:'Стены и пол «серые», разводка электрики и сантехники сделана застройщиком. Полный цикл работ.'},
      {v:'predchistovaya', t:'Новостройка — предчистовая («белая»)', d:'Штукатурка и стяжка уже сделаны застройщиком. Сразу чистовая отделка.'},
      {v:'vtorichka', t:'Вторичка', d:'Жильё с историей: добавляем демонтаж и вывоз мусора, пакет работ — «под ключ».'}
    ];
    var G_TIERS = [
      {v:'economy', t:'Эконом', d:'Минимум: простые материалы и разумный объём работ.'},
      {v:'optimal', t:'Оптимальный', d:'Качественный уровень — середина вилок. Наша рекомендация.'},
      {v:'reserve', t:'С запасом', d:'Материалы дороже и полный набор работ без компромиссов.'}
    ];
    var G_NAME = {
      chernovaya: 'Новостройка, черновая',
      predchistovaya: 'Новостройка, «белая»',
      vtorichka: 'Вторичка',
      economy: 'Эконом', optimal: 'Оптимальный', reserve: 'С запасом'
    };
    var GS_TIPS = {1:'sovety-plan-i-zamery-tyumen',2:'sovety-demontaz-vyvoz-musora-tyumen',3:'sovety-elektrika-razvodka-tyumen',4:'sovety-shtukaturka-styazhka-pol-tyumen',5:'sovety-okna-pvh-tyumen',6:'sovety-natyazhnye-potolki-tyumen',7:'sovety-oboi-kraska-tyumen',8:'sovety-laminat-pol-tyumen',9:'sovety-sanuzel-plitka-tyumen',10:'sovety-dveri-plintus-tyumen',11:'sovety-svet-rozetki-tyumen',12:'sovety-priyomka-remonta-tyumen'};

    var G;
    function gnormalize(s){
      s = s || {};
      s.area = Math.min(100, Math.max(20, Math.round(+s.area) || 50));
      if(['chernovaya','predchistovaya','vtorichka'].indexOf(s.state) < 0) s.state = null;
      if(['economy','optimal','reserve'].indexOf(s.tier) < 0) s.tier = null;
      if(typeof s.step !== 'number' || s.step < 0 || s.step > 4) s.step = 0;
      if(s.step === 4 && (!s.state || !s.tier)) s.step = 0;
      return s;
    }
    function gDerive(s){
      var a = s.area;
      var pts = Math.max(20, Math.round(a*1.2));
      return {
        area: a,
        pts: pts,
        bath: a > 60 ? 8 : 5,
        peri: Math.round(4*Math.sqrt(a)),
        lights: Math.max(4, Math.round(pts/3)),
        qwin: Math.max(1, Math.round(a/17)),
        dqty: Math.min(4, Math.max(2, Math.round(a/18)))
      };
    }
    function gqp(calc, s, d){
      if(calc === 'repair') return 'area='+s.area+'&state='+(s.state==='chernovaya'?'chernovaya':'predchistovaya')+'&tier='+s.tier+'&points='+d.pts+'&bath='+d.bath+'&san=1&lift=1';
      if(calc === 'window') return 'qty='+d.qwin+'&width=130&height=140&pak=2kam&tier='+s.tier;
      if(calc === 'ceiling') return 'area='+s.area+'&shape=room&tier='+s.tier+'&lights='+d.lights+'&lustra=1';
      if(calc === 'oboi') return 'peri='+d.peri+'&hh=2.7&rulon=0.53&draw=direct';
      if(calc === 'kraska') return 'area='+s.area+'&coats=2';
      if(calc === 'laminat') return 'area='+s.area+'&lay=direct';
      if(calc === 'plitka') return 'area='+d.bath;
      if(calc === 'door') return 'qty='+d.dqty+'&dobor=1&tier='+s.tier;
      if(calc === 'plintus') return 'perim='+d.peri+'&doors='+d.dqty;
      return 'area='+s.area;
    }

    function gRows(s, d){
      var t = s.tier, st = s.state, S = s.area, c = 'repair_novostroyka';
      var rows = [];
      if(st === 'vtorichka'){
        var dm = gi(c,'musor_vyvoz')[t];
        var pd = gi(c,'podyem_chas')[t];
        rows.push({l:'Демонтаж и вывоз мусора (+ подъём 4 ч)', v:[dm[0]+pd[0]*4, dm[1]+pd[1]*4], c:'repair', t:2});
      }
      var chern = st === 'chernovaya';
      var w = gi(c, chern ? 'work_chernovaya_m2' : 'work_chistovaya_m2')[t];
      var m = gi(c, chern ? 'materials_chernovye_m2' : 'materials_chistovye_m2')[t];
      rows.push({l:(chern ? 'Черновые работы' : 'Отделка «под ключ», работы')+': '+S+' м² × '+fmt(w[0])+'–'+fmt(w[1])+' ₽/м²', v:gmul(w, S), c:'repair', t:4});
      rows.push({l:(chern ? 'Черновые материалы' : 'Чистовые материалы')+': '+S+' м² × '+fmt(m[0])+'–'+fmt(m[1])+' ₽/м²', v:gmul(m, S), c:'repair', t:4});
      rows.push({l:'Электрика: точки ('+d.pts+' шт)', v:gmul(gi(c,'elektro_tochka')[t], d.pts), c:'repair', t:3});
      var aw = 1.3*1.4;
      var o1 = gi('window_pvc','okno_m2_2kam')[t], o2 = gi('window_pvc','montaz_okna_sht')[t], o3 = gi('window_pvc','podokonnik_pvh_sht')[t], o4 = gi('window_pvc','otliv_sht')[t];
      var wv = [(o1[0]*aw + o2[0] + o3[0] + o4[0])*d.qwin, (o1[1]*aw + o2[1] + o3[1] + o4[1])*d.qwin];
      if(st === 'vtorichka'){
        var wd = gi('window_pvc','demontaz_staro_okna_sht')[t];
        wv = [wv[0]+wd[0]*d.qwin, wv[1]+wd[1]*d.qwin];
      }
      rows.push({l:'Окна ПВХ: '+d.qwin+' шт (2-кам, под ключ)', v:wv, c:'window', t:5});
      var pol = t === 'economy' ? gi('ceiling_stretch','polotno_m2_standard')[t] : t === 'optimal' ? gi('ceiling_stretch','polotno_m2_premium_msdp')[t] : gi('ceiling_stretch','polotno_m2_premium')[t];
      var cl = gi('ceiling_stretch','tochka_sveta_sht')[t], lu = gi('ceiling_stretch','montaz_lyustry_sht')[t];
      rows.push({l:'Потолки: полотно, точки ('+d.lights+' шт), люстра', v:[pol[0]*S + cl[0]*d.lights + lu[0], pol[1]*S + cl[1]*d.lights + lu[1]], c:'ceiling', t:6});
      var obi = gi('micro_materials','oboi_rulon')[t];
      var strips = Math.ceil(d.peri/0.53), perRoll = Math.floor(10.05/(2.7+0.1));
      var rn = Math.ceil(strips/perRoll) + 1;
      rows.push({l:'Обои: '+rn+' рулонов (периметр '+d.peri+' м)', v:gmul(obi, rn), c:'oboi', t:7});
      var dk = gi('door_interior','door_komplekt_sht')[t], du = gi('door_interior','ustanovka_sht')[t], do1 = gi('door_interior','dobor_mat_kompl')[t], do2 = gi('door_interior','dobor_ust_kompl')[t], dz = gi('door_interior','zamok_vrezka_sht')[t];
      rows.push({l:'Двери: '+d.dqty+' шт (с доборами и замками)', v:[(dk[0]+du[0]+do1[0]+do2[0]+dz[0])*d.dqty, (dk[1]+du[1]+do1[1]+do2[1]+dz[1])*d.dqty], c:'door', t:10});
      rows.push({l:'Плитка в санузле: работа ('+d.bath+' м²)', v:gmul(gi(c,'santehnik_plitka_m2')[t], d.bath), c:'plitka', t:9});
      var su = [gi(c,'santehnik_vanna_sht')[t], gi(c,'santehnik_unitaz_sht')[t], gi(c,'santehnik_rakovina_sht')[t]];
      rows.push({l:'Сантехника под ключ: ванна, унитаз, раковина', v:[su[0][0]+su[1][0]+su[2][0], su[0][1]+su[1][1]+su[2][1]], c:'repair', t:9});
      return rows;
    }

    function gResult(){
      var s = gnormalize(G), d = gDerive(s);
      var rows = gRows(s, d);
      var tot = [0,0];
      var items = rows.map(function(r){
        tot[0] += r.v[0]; tot[1] += r.v[1];
        return '<div class="grow"><span>'+r.l+'<a class="glink noprint" data-cta="tips" href="'+GS_TIPS[r.t]+'.html">Полезные советы →</a></span><b>'+money(r.v)+'</b></div>';
      }).join('');
      var html = '<h2 class="gtitle">Ваш маршрут: '+G_NAME[s.state]+', '+s.area+' м², «'+G_NAME[s.tier]+'»</h2>';
      html += '<p class="gsub">Ориентир по этапам — оценка по средним вилкам Тюмени (декабрь 2026), не оферта.</p>';
      html += '<div class="grows">'+items+'</div>';
      html += '<div class="grow gtotal"><span>Итого по учтённым этапам</span><b>'+money(tot)+'</b></div>';
      html += '<div class="grow"><span>+ резерв на непредвиденное (10%)</span><b>'+money([tot[0]*0.1, tot[1]*0.1])+'</b></div>';
      html += '<p class="gsub">Не учтено (считается по количеству, без цены): смеси, ламинат, краска, плитка и панели, плинтус — расход этих материалов считает страница «Калькуляторы материалов».</p>';
      html += '<p class="gnav"><a class="btn" href="moy-remont.html">Мой ремонт</a> <button type="button" class="btn ghost" data-gshare="1">Поделиться</button> <button type="button" class="btn ghost" data-greset="1">Начать сначала</button></p>';
      return html;
    }

    function gRender(){
      var s = gnormalize(G);
      G = s;
      var html = '';
      if(s.step === 0){
        html = '<h2 class="gtitle">Путеводитель по ремонту</h2>'
          + '<p class="gsub">Ответьте на 3 вопроса — покажем порядок работ, подводные камни и вилку бюджета для вашей квартиры.</p>'
          + '<ul class="gpoints"><li>12 этапов в правильном порядке</li><li>Ориентир по деньгам на каждом шаге</li><li>Кнопки «советы» открывают подробный разбор этапа: материалы и где сэкономить</li></ul>'
          + '<p class="gnav"><button type="button" class="btn" data-gnext="1">Начать</button></p>';
      } else if(s.step === 1){
        html = '<p class="gqno">Вопрос 1 из 3</p><h2 class="gtitle">Что за объект?</h2><div class="gopts">'
          + G_TYPES.map(function(o){ return '<button type="button" class="gopt" data-gv="'+o.v+'"><b>'+o.t+'</b><span>'+o.d+'</span></button>'; }).join('') + '</div>'
          + '<p class="gnav"><button type="button" class="btn ghost" data-gback="1">← Назад</button></p>';
      } else if(s.step === 2){
        html = '<p class="gqno">Вопрос 2 из 3</p><h2 class="gtitle">Площадь квартиры</h2>'
          + '<div class="garea"><button type="button" class="stepbtn" data-garea="-5" aria-label="Меньше">−</button><span class="gval">'+s.area+' м²</span><button type="button" class="stepbtn" data-garea="5" aria-label="Больше">+</button></div>'
          + '<input type="range" min="20" max="100" step="1" value="'+s.area+'" data-grange="area" aria-label="Площадь квартиры">'
          + '<p class="gnav"><button type="button" class="btn ghost" data-gback="1">← Назад</button> <button type="button" class="btn" data-gnext="3">Дальше</button></p>';
      } else if(s.step === 3){
        html = '<p class="gqno">Вопрос 3 из 3</p><h2 class="gtitle">Уровень бюджета</h2><div class="gopts">'
          + G_TIERS.map(function(o){ return '<button type="button" class="gopt" data-gv="'+o.v+'"><b>'+o.t+'</b><span>'+o.d+'</span></button>'; }).join('') + '</div>'
          + '<p class="gnav"><button type="button" class="btn ghost" data-gback="1">← Назад</button></p>';
      } else {
        html = gResult();
      }
      gq.innerHTML = html;
      gTrack(gq.querySelector('[data-grange]'));
    }

    function applyRoute(){
      var s = gnormalize(G), d = gDerive(s);
      document.querySelectorAll('.gstage').forEach(function(sec){
        var b = sec.getAttribute('data-b');
        if(b === 'v' && s.state !== 'vtorichka'){ sec.classList.add('gskip'); return; }
        sec.classList.add('grouted');
        if(sec.hasAttribute('data-pc') && s.state === 'predchistovaya'){
          sec.classList.add('gdone');
          var note = sec.querySelector('.gpc');
          if(note) note.hidden = false;
        }
        sec.querySelectorAll('.gcta').forEach(function(a){
          var c = a.getAttribute('data-cta');
          if(!c || c === 'none') return;
          a.setAttribute('href', a.getAttribute('href') + '?' + gqp(c, s, d));
        });
      });
      var el = document.getElementById('gs1');
      if(el && el.scrollIntoView) el.scrollIntoView({behavior:'smooth', block:'start'});
    }

    gq.addEventListener('click', function(e){
      var b = e.target && e.target.closest ? e.target.closest('[data-gv],[data-gnext],[data-gback],[data-garea],[data-gshow],[data-gshare],[data-greset]') : null;
      if(!b) return;
      if(b.hasAttribute('data-gv')){
        var val = b.getAttribute('data-gv');
        if(G.step === 1){ G.state = val; G.step = 2; ggoal('guide_step', {q:1, v:val}); }
        else if(G.step === 3){ G.tier = val; G.step = 4; gsave(G); ggoal('guide_finish', {type:G.state, tier:G.tier, area:G.area}); }
        gRender(); return;
      }
      if(b.hasAttribute('data-gnext')){
        G.step = parseInt(b.getAttribute('data-gnext'), 10);
        if(G.step === 1) ggoal('guide_start');
        gRender(); return;
      }
      if(b.hasAttribute('data-gback')){
        G.step = Math.max(0, G.step - (parseInt(b.getAttribute('data-gback'), 10) || 1));
        gsave(G);
        gRender(); return;
      }
      if(b.hasAttribute('data-garea')){
        G.area = Math.min(100, Math.max(20, G.area + parseInt(b.getAttribute('data-garea'), 10)));
        gsave(G);
        gq.querySelector('.gval').textContent = G.area+' м²';
        var rg = gq.querySelector('[data-grange]');
        if(rg){ rg.value = G.area; gTrack(rg); }
        return;
      }
      if(b.hasAttribute('data-grange')) return;
      if(b.hasAttribute('data-gshow')){ applyRoute(); return; }
      if(b.hasAttribute('data-gshare')){
        var s2 = gnormalize(G);
        var txt = 'Маршрут ремонта в Тюмени: '+G_NAME[s2.state]+', '+s2.area+' м², «'+G_NAME[s2.tier]+'». Этапы, подводные камни и вилка бюджета: https://lut72.ru/putevoditel-po-remontu-tyumen.html';
        if(navigator.share){ navigator.share({title:'Путеводитель по ремонту — Тюмень', text:txt}).catch(function(){}); ggoal('guide_share'); }
        else if(navigator.clipboard){ navigator.clipboard.writeText(txt).then(function(){ favToast('Ссылка на маршрут скопирована'); }).catch(function(){}); ggoal('guide_share'); }
        else { location.href = 'https://t.me/share/url?url=' + encodeURIComponent('https://lut72.ru/putevoditel-po-remontu-tyumen.html') + '&text=' + encodeURIComponent(txt); ggoal('guide_share'); }
        return;
      }
      if(b.hasAttribute('data-greset')){ gclear(); G = {step:0}; gRender(); if(gq.scrollIntoView) gq.scrollIntoView({behavior:'smooth', block:'start'}); ggoal('guide_reset'); return; }
    });
    gq.addEventListener('input', function(e){
      if(!e.target.matches || !e.target.matches('[data-grange]')) return;
      G.area = parseInt(e.target.value, 10) || 50;
      gsave(G);
      gTrack(e.target);
      gq.querySelector('.gval').textContent = G.area+' м²';
    });
    document.addEventListener('click', function(e){
      if(!e.target.closest) return;
      var a = e.target.closest('.gcta, .glink');
      if(a) ggoal('guide_to_calc', {to: a.getAttribute('data-cta')||''});
    });
    G = gload() || {step:0};
    gRender();
    if(location.hash === '#gquiz' && G.step === 4 && gq.scrollIntoView) gq.scrollIntoView({behavior:'smooth', block:'start'});
  }

  // ---------- Мой ремонт: трекер этапов (moy-remont.html) + отметки в путеводителе и советах ----------
  var TKEY = 'lut72_track';
  var TR = null;
  var T_NAMES = {
    1:'План и замеры', 2:'Демонтаж и вывоз мусора', 3:'Электрика и сантехника',
    4:'Штукатурка и пол', 5:'Окна и входная дверь', 6:'Потолки',
    7:'Стены: обои или краска', 8:'Пол: ламинат', 9:'Санузел: плитка',
    10:'Двери и плинтус', 11:'Свет, розетки и чистовая', 12:'Приёмка и контроль'
  };
  function tload(){
    try{
      var s = JSON.parse(localStorage.getItem(TKEY) || 'null');
      if(s && s.steps && s.notes) return s;
    }catch(e){}
    return { steps:{}, notes:{} };
  }
  function tsave(){ try{ localStorage.setItem(TKEY, JSON.stringify(TR)); }catch(e){} }
  function tgoal(n, p){ if(window.ym){ try{ ym(window.YM_ID,'reachGoal',n,p||{}); }catch(e){} } }
  function tdate(ts){
    var d = new Date(ts);
    return ('0'+d.getDate()).slice(-2)+'.'+('0'+(d.getMonth()+1)).slice(-2);
  }
  function tguides(){
    try{
      var s = JSON.parse(localStorage.getItem('lut72_guide') || 'null');
      if(s && s.step === 4 && s.area) return s;
    }catch(e){}
    return null;
  }
  function tderive(s){
    var a = s.area, pts = Math.max(20, Math.round(a*1.2));
    return {
      pts: pts, bath: a > 60 ? 8 : 5,
      peri: Math.round(4*Math.sqrt(a)),
      lights: Math.max(4, Math.round(pts/3)),
      qwin: Math.max(1, Math.round(a/17)),
      dqty: Math.min(4, Math.max(2, Math.round(a/18)))
    };
  }
  function tqp(calc, s, d){
    if(calc === 'remont-v-novostroyke-tyumen') return 'area='+s.area+'&state='+(s.state==='chernovaya'?'chernovaya':'predchistovaya')+'&tier='+s.tier+'&points='+d.pts+'&bath='+d.bath+'&san=1&lift=1';
    if(calc === 'okna-pvh-tyumen') return 'qty='+d.qwin+'&width=130&height=140&pak=2kam&tier='+s.tier;
    if(calc === 'natyazhnye-potolki-tyumen') return 'area='+s.area+'&shape=room&tier='+s.tier+'&lights='+d.lights+'&lustra=1';
    if(calc === 'skolko-oboev-tyumen') return 'peri='+d.peri+'&hh=2.7&rulon=0.53&draw=direct';
    if(calc === 'skolko-laminata-tyumen') return 'area='+s.area+'&lay=direct';
    if(calc === 'skolko-plitki-tyumen') return 'area='+d.bath;
    if(calc === 'mezhkomnatnye-dveri-tyumen') return 'qty='+d.dqty+'&dobor=1&tier='+s.tier;
    if(calc === 'skolko-plintusa-tyumen') return 'perim='+d.peri+'&doors='+d.dqty;
    if(calc === 'sukhie-smesi-tyumen') return 'area='+s.area;
    return '';
  }
  var BOXES = [].slice.call(document.querySelectorAll('.tstage'));
  var PENDING = null;
  var MODES = { novostroyka:'Новостройка', vtorichka:'Вторичка', dom:'Частный дом' };
  var GREET = document.getElementById('tgreet');
  var TOGGLERS = [].slice.call(document.querySelectorAll('button[data-tgl]'));
  function tdoneCount(){
    var c = 0;
    for(var i=0;i<BOXES.length;i++){
      var n = +BOXES[i].getAttribute('data-n');
      if(statOf(n) === 'done' && !skipOf(n)) c++;
    }
    return c;
  }
  function tfirstOpen(){
    for(var i=0;i<BOXES.length;i++){
      var n=+BOXES[i].getAttribute('data-n');
      if(!TR.steps[n] && statOf(n) !== 'done' && !skipOf(n)) return n;
    }
    return 0;
  }
  function tsummary(){
    var lines = ['МОЙ РЕМОНТ — lut72.ru', ''];
    var dn = 0;
    for(var i=0;i<BOXES.length;i++){
      var n = +BOXES[i].getAttribute('data-n');
      var t = BOXES[i].getAttribute('data-title') || (T_NAMES[n] || ('Этап '+n));
      var done = statOf(n) === 'done' && !skipOf(n);
      if(done) dn++;
      var s = statOf(n);
      var mark = s==='done' ? ('готово '+tdate(TR.steps[n])) : (skipOf(n) ? 'пропущен' : (s==='work' ? 'в работе' : (s==='wait' ? 'ждёт материалов/мастера' : (n === tfirstOpen() ? 'СЕЙЧАС' : 'впереди'))));
      var extra = [];
      if((TR.buy || {})[n]) extra.push('купить: ' + TR.buy[n]);
      if((TR.ask || {})[n]) extra.push('вопросы: ' + TR.ask[n]);
      if((TR.contacts || {})[n]) extra.push('контакты: ' + TR.contacts[n]);
      if((TR.links || {})[n]) extra.push('ссылки: ' + TR.links[n]);
      lines.push('Этап '+n+' · '+t+' — '+mark + (TR.notes[n] ? ('\n  заметка: '+TR.notes[n]) : '') + (extra.length ? ('\n  ' + extra.join('\n  ')) : ''));
    }
    lines.push('');
    lines.push('Пройдено '+dn+' из 12 · https://lut72.ru/moy-remont.html');
    return lines.join('\n');
  }
  function tshare(){
    if(!BOXES.length) return;
    var txt = tsummary();
    if(navigator.share){ navigator.share({title:'Мой ремонт — lut72.ru', text:txt}).catch(function(){}); tgoal('track_copy'); }
    else if(navigator.clipboard && navigator.clipboard.writeText){
      navigator.clipboard.writeText(txt).then(function(){ if(typeof favToast === 'function') favToast('Список этапов скопирован'); }).catch(function(){});
      tgoal('track_copy');
    } else { tgoal('track_copy'); }
  }
  function renderGreet(){
    if(!GREET) return;
    var dn = tdoneCount(), fo = tfirstOpen();
    var tot = ttotal();
    var pct = Math.round(dn/tot*100);
    var html = '<div class="tprogwrap">'
      + '<div class="tprog"><div class="tprog-fill" style="width:'+pct+'%"></div></div>'
      + '<p class="tcount">Пройдено '+dn+' из '+tot+' этапов'+(pct ? ' · '+pct+'%' : '')+'</p></div>';
    if(dn === tot){
      html += '<h2 class="tgr">Ремонт завершён 🎉</h2>'
        + '<p class="gsub">Все 12 этапов отмечены. Сохраните итог — список с заметками пригодится при следующем ремонте или приёмке у подрядчика.</p>'
        + '<p class="tga"><button type="button" class="btn" data-tcopy="1">📋 Скопировать мой ремонт</button>'
        + '<button type="button" class="btn ghost" data-treset="1">Начать новый ремонт</button></p>';
    } else if(dn === 0){
      html += '<h2 class="tgr">Отметьте первый этап</h2>'
        + '<p class="gsub">Начните с плана и замеров или пройдите путеводитель — получите маршрут и бюджет под свою квартиру. Этапы можно отмечать здесь или прямо в путеводителе.</p>'
        + '<p class="tga"><a class="btn" href="putevoditel-po-remontu-tyumen.html#gquiz">Пройти путеводитель</a>'
        + '<button type="button" class="btn ghost" data-tcopy="1">📋 Скопировать мой ремонт</button></p>';
    } else {
      var nm = T_NAMES[fo] || ('этап '+fo);
      var left = tot-dn;
      html += '<h2 class="tgr">Продолжить с этапа '+fo+': '+nm+'</h2>'
        + '<p class="gsub">Осталось '+left+(left === 1 ? ' этап' : ' этапа')+'. Отметки и заметки сохраняются в браузере — возвращайтесь в любой момент.</p>'
        + '<p class="tga"><button type="button" class="btn" data-tgo="'+fo+'">Перейти к этапу '+fo+'</button>'
        + '<button type="button" class="btn ghost" data-tcopy="1">📋 Скопировать мой ремонт</button></p>';
    }
    var gs = tguides();
    if(gs){
      var GN = {chernovaya:'Новостройка, черновая', predchistovaya:'Новостройка, «белая»', vtorichka:'Вторичка', economy:'Эконом', optimal:'Оптимальный', reserve:'С запасом'};
      html += '<p class="tchip">Ваш маршрут: '+(GN[gs.state] || gs.state)+' · '+gs.area+' м² · «'+(GN[gs.tier] || gs.tier)+'» <a class="glink" href="putevoditel-po-remontu-tyumen.html#gquiz">открыть →</a></p>';
    }
    GREET.innerHTML = html;
  }
  function renderStage(box, cur){
    var n = +box.getAttribute('data-n');
    var done = !!TR.steps[n];
    box.classList.toggle('isdone', done);
    box.classList.toggle('cur', !!cur);
    var st = box.querySelector('.tstate');
    if(st){
      st.textContent = done ? '✓ '+tdate(TR.steps[n]) : '';
      st.style.display = done ? 'inline-block' : 'none';
    }
    var btn = box.querySelector('.tdone');
    if(btn){
      btn.textContent = done ? '✓ Завершён' : 'Отметить выполненным';
      btn.title = done ? 'Нажмите, чтобы снять отметку' : 'Сохранить как выполненный';
      btn.classList.toggle('ghost', done);
      btn.classList.toggle('tdone-on', done);
    }
    var ta = box.querySelector('.tnote');
    if(ta && document.activeElement !== ta) ta.value = TR.notes[n] || '';
    var tf = [['tbuy','buy'],['task','ask'],['tcontact','contacts'],['tlinks','links']];
    for(var fi=0; fi<tf.length; fi++){
      var fe = box.querySelector('[data-'+tf[fi][0]+']');
      if(fe && document.activeElement !== fe) fe.value = ((TR[tf[fi][1]] || {})[n]) || '';
    }
    renderTcl(box, n);
    renderStatBox(box, n);
  }
  function renderAll(){
    if(!BOXES.length) return;
    renderGreet();
    var fo = tfirstOpen();
    for(var i=0;i<BOXES.length;i++){
      var n = +BOXES[i].getAttribute('data-n');
      var cur = !TR.steps[n] && n === fo && tdoneCount() > 0;
      renderStage(BOXES[i], cur);
    }
  }
  function renderChips(){
    for(var i=0;i<TOGGLERS.length;i++){
      var b = TOGGLERS[i], n = +b.getAttribute('data-tgl');
      var done = !!TR.steps[n];
      b.textContent = done ? ('✓ Выполнен · '+tdate(TR.steps[n])) : 'Отметить выполненным';
      b.classList.toggle('ghost', !done);
      b.classList.toggle('tdone-on', done);
      b.title = done ? 'Нажмите, чтобы снять отметку' : 'Сохранить как выполненный';
    }
  }
  if (BOXES.length || GREET){
    TR = tload();
    var gState = tguides();
    if(gState){
      var gd = tderive(gState);
      BOXES.forEach(function(box){
        [].slice.call(box.querySelectorAll('[data-tcalc]')).forEach(function(a){
          var q = tqp(a.getAttribute('data-tcalc'), gState, gd);
          if(q) a.setAttribute('href', a.getAttribute('href') + '?' + q);
        });
      });
    }
    renderAll();
    tgoal('track_open', {open: tfirstOpen()});
  }
  if (TOGGLERS.length){
    if(!TR) TR = tload();
    renderChips();
  }
  var GST = [].slice.call(document.querySelectorAll('.gstage'));
  if(GST.length && !BOXES.length){
    if(!TR) TR = tload();
    GST.forEach(function(sec){
      var m = (sec.getAttribute('id') || '').replace('gs', '');
      if(!/^\d+$/.test(m)) return;
      var wrap = sec.querySelector('.gbtns');
      if(!wrap) return;
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn ghost tgdone';
      b.setAttribute('data-tgl', m);
      wrap.appendChild(b);
      TOGGLERS.push(b);
    });
    renderChips();
  }
  BOXES.forEach(function(box){
    var ta = box.querySelector('.tnote');
    if(ta) ta.addEventListener('input', function(){
      var n = +box.getAttribute('data-n');
      TR.notes[n] = ta.value.replace(/^\s+|\s+$/g, '');
      tsave();
      if(!TR.noteSent){ TR.noteSent = true; tgoal('track_note'); tsave(); }
    });
    var tfields = [['tbuy','buy'],['task','ask'],['tcontact','contacts'],['tlinks','links']];
    tfields.forEach(function(pair){
      var fe = box.querySelector('[data-'+pair[0]+']');
      if(!fe) return;
      fe.addEventListener('input', function(){
        var n = +box.getAttribute('data-n');
        if(!TR[pair[1]]) TR[pair[1]] = {};
        TR[pair[1]][n] = fe.value.replace(/^\s+|\s+$/g, '');
        tsave(); renderTcl(box, n);
        if(!TR.orgSent){ TR.orgSent = true; tgoal('track_org'); }
      });
    });
  });
  document.addEventListener('click', function(e){
    if(!e.target.closest) return;
    var b = e.target.closest('[data-done],[data-tgo],[data-tcopy],[data-treset],[data-tgl]');
    if(!b) return;
    if(!TR) TR = tload();
    if(b.hasAttribute('data-done')){
      var n = +b.getAttribute('data-done');
      if(TR.steps[n]){ delete TR.steps[n]; if(TR.stat) delete TR.stat[n]; tgoal('track_undone', {stage:n}); }
      else { TR.steps[n] = Date.now(); tgoal('track_done', {stage:n}); }
      tsave(); renderAll();
      return;
    }
    if(b.hasAttribute('data-tgo')){
      var box = document.querySelector('.tstage[data-n="'+b.getAttribute('data-tgo')+'"]');
      if(box && box.scrollIntoView) box.scrollIntoView({behavior:'smooth', block:'center'});
      return;
    }
    if(b.hasAttribute('data-tcopy')){ tshare(); return; }
    if(b.hasAttribute('data-treset')){
      if(window.confirm && !confirm('Начать новый ремонт? Отметки и заметки будут удалены.')) return;
      TR = { steps:{}, notes:{}, plan:{}, fact:{}, extras:{}, reserve:12, stat:{}, skip:{}, mode:'', depOk:{}, buy:{}, ask:{}, contacts:{}, links:{}, accOk:{} }; tsave(); renderAll(); tgoal('track_reset');
      return;
    }
    if(b.hasAttribute('data-tgl')){
      var n2 = +b.getAttribute('data-tgl');
      if(TR.steps[n2]){ delete TR.steps[n2]; if(TR.stat) delete TR.stat[n2]; tgoal('track_undone', {stage:n2}); }
      else { TR.steps[n2] = Date.now(); tgoal('track_done', {stage:n2}); }
      tsave();
      var done2 = !!TR.steps[n2];
      b.textContent = done2 ? ('✓ Выполнен · '+tdate(TR.steps[n2])) : 'Отметить выполненным';
      b.classList.toggle('ghost', !done2);
      b.classList.toggle('tdone-on', done2);
      b.title = done2 ? 'Нажмите, чтобы снять отметку' : 'Сохранить как выполненный';
      return;
    }
  });
  // ---------- Мой ремонт: финансы этапа (план/факт, допы, резерв) ----------
  var FKEY_PCT = [10, 12, 15];
  var EXTRAS = {
    1:[['Аренда лазерного уровня, день', 800], ['Печать плана в копицентре', 400]],
    2:[['Допчасы грузчиков (+2 часа)', 2000], ['Контейнер для мусора 8 м³', 4500], ['Вынос сантехники и мебели на утилизацию', 2500]],
    3:[['Автоматы и щиток: замена или допы', 10000], ['Комплектующие к точкам: розетки, выключатели', 12000], ['Кабель, гофра и короб (материалы)', 20000]],
    4:[['Гидроизоляция санузла', 4500], ['Грунтовка стен и пола', 4000], ['Доставка сухих смесей', 2500]],
    5:[['Откосы и подоконник (за окно)', 3000], ['Отлив (за окно)', 600], ['Демонтаж старых окон (за окно)', 1200]],
    6:[['Обводы труб и закладные', 600], ['Углы и вставки полотна', 300], ['Уборка после монтажа', 1000]],
    7:[['Грунтовка под обои или краску', 2200], ['Клей для обоев (пачки)', 900], ['Доставка рулонов и краски', 1500]],
    8:[['Подложка под ламинат', 11000], ['Пороги и стыковки', 600]],
    9:[['Гидроизоляция и профили', 3000], ['Клей и затирка', 3000], ['Ревизионные люки', 1500]],
    10:[['Доборы (если не в комплекте, за дверь)', 2200], ['Замки и ручки (за дверь)', 1800]],
    11:[['Карнизы и гардины', 5000], ['Лицевые розетки и выключатели (за шт)', 250]],
    12:[['Уборка после ремонта', 7000]]
  };
  function tguideArea(){ var g = tguides(); return (g && g.area) ? +g.area : 0; }
  function torient(n, area){
    var a = area || 49, pts = Math.max(20, Math.round(a*1.2)), bath = a > 60 ? 8 : 5,
        peri = Math.round(4*Math.sqrt(a)), lights = Math.max(4, Math.round(pts/3)),
        qwin = Math.max(1, Math.round(a/17)), dqty = Math.min(4, Math.max(2, Math.round(a/18))),
        wall = Math.max(20, Math.round(peri*2.7 - 10));
    var O = {
      1:[0,0],
      2: tmode() === 'novostroyka' ? [0,0] : (tmode() === 'dom' ? [10400,15000] : [8000,11500]),
      3:[pts*400, pts*800],
      4:[Math.round(a*13000), Math.round(a*16500)],
      5:[qwin*20300, qwin*28800],
      6:[Math.round(a*400+lights*500+360), Math.round(a*580+lights*670+670)],
      7:[Math.round(wall*100), Math.round(wall*350)],
      8:[Math.round(a*970), Math.round(a*1900)],
      9:[bath*1300+12000, bath*1500+bath*2500+11000],
      10:[dqty*9700+peri*300, dqty*15500+peri*500],
      11:[15000,40000],
      12:[0,0]
    };
    return O[n] || [0,0];
  }
  function tfmt(v){ return String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' ₽'; }
  function torange(o){ return (o[1] > o[0]*1.15) ? '~' + tfmt(o[0]) + '–' + tfmt(o[1]) : '~' + tfmt(o[0]); }
  function texSum(n){
    var sum = 0, arr = EXTRAS[n] || [], ex = TR.extras[n] || [];
    for(var i=0;i<arr.length;i++){ if(ex[i]) sum += arr[i][1]; }
    return sum;
  }
  function tstagePlan(n, area){
    var o = torient(n, area), mid = Math.round((o[0]+o[1])/2);
    return (TR.plan[n] != null && TR.plan[n] !== '') ? +TR.plan[n] : (mid + texSum(n));
  }
  function tstageFact(n){ return (+TR.fact[n] || 0); }
  function renderFin(){
    if(!BOXES.length) return;
    var area = tguideArea(), tsumEl = document.getElementById('tsum');
    var oMin = 0, oMax = 0, planSum = 0, factSum = 0, over = 0;
    for(var i=0;i<BOXES.length;i++){
      var n = +BOXES[i].getAttribute('data-n');
      var o = torient(n, area);
      oMin += o[0]; oMax += o[1]; planSum += tstagePlan(n, area); factSum += tstageFact(n);
    }
    for(var j=0;j<BOXES.length;j++){
      var n2 = +BOXES[j].getAttribute('data-n');
      over += Math.max(0, tstageFact(n2) - tstagePlan(n2, area));
    }
    var pct = TR.reserve || 12;
    var reserve = Math.round(planSum*pct/100);
    var left = Math.max(0, reserve - over);
    var fp = planSum > 0 ? Math.min(100, Math.round(factSum/planSum*100)) : 0;
    if(tsumEl){
      var om = (oMax > oMin*1.15) ? '~' + tfmt(oMin) + '–' + tfmt(oMax) : '~' + tfmt(oMin);
      var sc = statCounts(), md = tmode(), tot = ttotal();
      tsumEl.innerHTML = '<h2>Бюджет ремонта' + (area ? ' — ' + area + ' м²' : '') + '</h2>'
        + '<div class="tmodebtn noprint">' + ['novostroyka','vtorichka','dom'].map(function(mk){
            return '<button type="button" data-mode="' + mk + '"' + (mk === md ? ' class="on"' : '') + '>' + MODES[mk] + '</button>';
          }).join('')
        + '<span class="tord">— режим помечает лишние шаги: в новостройке демонтаж (этап 2) не нужен</span></div>'
        + '<div class="tsumrow"><span>Готово: <b>' + sc.done + '/' + tot + '</b></span><span>В работе: <b>' + sc.work + '</b></span><span>Ждёт: <b>' + sc.wait + '</b></span>'
        + '<span>Ориентир этапов: <b>' + om + '</b></span>'
        + '<span>План: <b>' + tfmt(planSum) + '</b></span>'
        + '<span>Потрачено: <b>' + tfmt(factSum) + '</b> <span class="tpct">' + fp + '%</span></span>'
        + '<span>Резерв ' + pct + '%: <b>' + tfmt(reserve) + '</b></span>'
        + '<span>Осталось резерва: <b>' + tfmt(left) + '</b></span></div>'
        + '<div class="tbar"><div class="tbar-fill" style="width:' + fp + '%"></div></div>'
        + '<div class="tresbtn noprint">' + FKEY_PCT.map(function(p){ return '<button type="button" data-res="' + p + '"' + (p===pct?' class="on"':'') + '>Резерв ' + p + '%</button>'; }).join('') + '</div>'
        + '<p class="tord" style="margin-top:8px">Ориентир — вилки бюджета этапов по прайсам Тюмени (декабрь 2026). Перерасход этапа сверх плана вычитается из резерва.</p>';
    }
    for(var k=0;k<BOXES.length;k++){
      var box = BOXES[k], n3 = +box.getAttribute('data-n');
      var fin = box.querySelector('.tfin');
      if(!fin || fin.dataset.built) continue;
      fin.dataset.built = '1';
      var o3 = torient(n3, area), ex = EXTRAS[n3] || [], exArr = TR.extras[n3] || [], exs = texSum(n3);
      var h = '<div class="tfin-row">'
        + '<label>План, ₽ <input type="number" inputmode="numeric" min="0" step="500" class="tin" data-f="plan" data-n="' + n3 + '" value="' + (TR.plan[n3] != null ? TR.plan[n3] : '') + '" placeholder="' + Math.round((o3[0]+o3[1])/2 + exs) + '"></label>'
        + '<label>Факт, ₽ <input type="number" inputmode="numeric" min="0" step="500" class="tin" data-f="fact" data-n="' + n3 + '" value="' + (TR.fact[n3] != null ? TR.fact[n3] : '') + '" placeholder="потрачено"></label>'
        + '<span class="tord">Ориентир: <b>' + torange(o3) + '</b></span>'
        + '</div>';
      if(ex.length){
        h += '<details class="textras"><summary>Частые допы этапа <span class="texsum">' + (exs ? '+' + tfmt(exs) : '') + '</span></summary>'
          + ex.map(function(x, i2){
              return '<label class="texitem"><input type="checkbox" data-x="' + n3 + ':' + i2 + '"' + (exArr[i2] ? ' checked' : '') + '> ' + x[0] + ' <span>~' + tfmt(x[1]) + '</span></label>';
            }).join('')
          + '<p class="tord" style="margin-top:6px">Отмеченные допы прибавляются к плану, пока вы не вписали свою сумму плана.</p></details>';
      }
      fin.innerHTML = h;
    }
  }
  document.addEventListener('input', function(e){
    var t = e.target;
    if(!t.classList || !t.classList.contains('tin')) return;
    var n = +t.getAttribute('data-n'), f = t.getAttribute('data-f');
    var v = t.value === '' ? null : Math.max(0, +t.value || 0);
    if(!TR[f]) TR[f] = {};
    if(v === null) delete TR[f][n]; else TR[f][n] = v;
    tsave(); renderFin();
    if(v !== null && f === 'fact' && !TR.factSent){ TR.factSent = true; tsave(); tgoal('track_finance'); }
  });
  document.addEventListener('change', function(e){
    var t = e.target;
    if(!t.getAttribute || !t.getAttribute('data-x')) return;
    var p = t.getAttribute('data-x').split(':'), n = +p[0], i = +p[1];
    if(!TR.extras) TR.extras = {};
    if(!TR.extras[n]) TR.extras[n] = [];
    TR.extras[n][i] = t.checked ? 1 : 0;
    tsave(); renderFin();
    if(t.checked && !TR.exSent){ TR.exSent = true; tsave(); tgoal('track_extras'); }
  });
  document.addEventListener('click', function(e){
    if(!e.target.closest) return;
    var b = e.target.closest('[data-res]');
    if(!b) return;
    TR.reserve = +b.getAttribute('data-res');
    tsave(); renderFin(); tgoal('track_reserve');
  });
  if(BOXES.length){
    if(!TR.plan) TR.plan = {};
    if(!TR.fact) TR.fact = {};
    if(!TR.extras) TR.extras = {};
    if(!TR.reserve) TR.reserve = 12;
    if(!TR.stat) TR.stat = {};
    if(!TR.skip) TR.skip = {};
    if(!TR.mode) TR.mode = '';
    if(!TR.depOk) TR.depOk = {};
    if(!TR.buy) TR.buy = {};
    if(!TR.ask) TR.ask = {};
    if(!TR.contacts) TR.contacts = {};
    if(!TR.links) TR.links = {};
    if(!TR.accOk) TR.accOk = {};
  }
  // ---------- Мой ремонт: статусы этапов, режим жилья, предупреждения о зависимостях ----------
  var DEPS = {
    2:{dep:[], msg:''},
    3:{dep:[1], msg:'Без утверждённого плана розеток и света электрику лучше не запускать — переделки обойдутся дороже. Сначала зафиксируйте план (этап 1).'},
    4:{dep:[3], msg:'Электрику и разводку воды делают до штукатурки и стяжки: штробить готовые стены — двойная работа.'},
    5:{dep:[], msg:'Окна и входную дверь ставят до чистовой отделки: откосы, подоконники и отливы портят свежие обои.'},
    6:{dep:[3], msg:'Натяжное полотно тянут после закладных для светильников из этапа электрики.'},
    7:{dep:[6], msg:'Обои и краску — после натяжного потолка: капли от полотна не должны попасть на свежее покрытие.'},
    8:{dep:[4], msg:'Чистовой пол кладут по готовому основанию из этапа штукатурки и стяжки.'},
    9:{dep:[4], msg:'Мокрые работы в санузле идут до установки дверей и плинтуса.'},
    10:{dep:[9], msg:'Двери и плинтус ставят после готовых мокрых работ в санузле.'},
    11:{dep:[3,6], msg:'Люстры и светильники крепятся на закладные из этапов электрики и потолка.'},
    12:{dep:[], msg:''}
  };
  var CHECKS = {
    1:['Фото и обмеры всех комнат с размерами сохранены', 'План расстановки мебели и розеток согласован с семьёй', 'Понятно, где ввод воды, счётчик и щиток'],
    2:['Все коммуникации перекрыты и помечены', 'Мусор вывезен, контейнер убран', 'Фото «до» сохранены — пригодятся при спорах'],
    3:['Фото трасс проводки до заштукатуривания', 'Автоматы и УЗО подписаны в щитке', 'Точки проверены тестером или лампочкой', 'Вода опрессована до заделки штроб'],
    4:['Правило 2 м: просветы не больше 3–4 мм', 'Маяки сняты, штробы заделаны', 'Фото до финишной отделки сохранены'],
    5:['Створки открываются, ручки и замки работают', 'Пена закрыта, отливы с уклоном от стены', 'Акт монтажа и гарантия на руках'],
    6:['Стыки полотна и углы ровные', 'Закладные светильников на месте', 'Реальная высота уточнена (обычно минус 3–5 см)'],
    7:['Швы и углы обоев ровные', 'На полотне нет капель и подтёков', 'Фото после поклейки сохранены'],
    8:['Стыки ровные, пороги на месте', 'Пустот нет — простук даёт глухой звук', 'Плинтус примыкает без щелей'],
    9:['Плитка по уровню, швы ровные', 'Герметик по периметру ванны', 'Слив проверен: вода уходит свободно'],
    10:['Дверь не заедает, зазоры ровные', 'Ручки и замки работают', 'Наличники и порожки на месте'],
    11:['Свет работает со всех клавиш', 'Розетки проверены нагрузкой (чайник, зарядка)', 'Мелочи: уголки, наличники, декор на месте'],
    12:['Акт приёмки подписан или дефекты зафиксированы', 'Фото всего ремонта в облаке', 'Гарантийные документы собраны в одном месте']
  };
  function tesc(s){
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function renderTcl(box, n){
    var cl = box.querySelector('[data-tcl]');
    if(!cl) return;
    var html = '';
    var cts = (((TR.contacts || {})[n]) || '').split('\n');
    for(var i=0;i<cts.length;i++){
      var c = cts[i].trim();
      if(!c) continue;
      var tel = (c.match(/[\d][\d\s\-\(\)]{5,}\d/) || [''])[0];
      html += '<span class="tchip">' + tesc(c) + (tel ? ' <button type="button" class="tchipbtn" data-copytel="' + tesc(tel) + '">Копировать номер</button>' : '') + '</span>';
    }
    var lns = (((TR.links || {})[n]) || '').split('\n');
    for(var j=0;j<lns.length;j++){
      var u = lns[j].trim();
      if(!u) continue;
      var safe = /^https?:\/\//i.test(u);
      html += safe ? '<a class="tchip tlink" href="' + tesc(u) + '" target="_blank" rel="noopener">' + tesc(u) + '</a>' : '<span class="tchip">' + tesc(u) + '</span>';
    }
    cl.innerHTML = html;
  }
  function tmode(){
    if(TR.mode && MODES[TR.mode]) return TR.mode;
    var g = tguides();
    if(g && (g.state === 'chernovaya' || g.state === 'predchistovaya')) return 'novostroyka';
    return 'vtorichka';
  }
  function ttotal(){ return 12 - (tmode() === 'novostroyka' ? 1 : 0); }
  function statOf(n){ var st = TR.stat || {}; return st[n] || (TR.steps[n] ? 'done' : ''); }
  function skipOf(n){ var sk = TR.skip || {}; return sk[n] === 1; }
  function statCounts(){
    var work = 0, wait = 0, done = 0;
    for(var i=0;i<BOXES.length;i++){
      var n = +BOXES[i].getAttribute('data-n');
      if(skipOf(n)) continue;
      var s = statOf(n);
      if(s === 'done') done++; else if(s === 'work') work++; else if(s === 'wait') wait++;
    }
    return { work:work, wait:wait, done:done };
  }
  function renderStatBox(box, n){
    if(!TR.stat) TR.stat = {};
    if(!TR.skip) TR.skip = {};
    if(!TR.depOk) TR.depOk = {};
    var st = box.querySelector('.tstate');
    var btn = box.querySelector('.tdone');
    var seg = box.querySelector('.tseg');
    var mode = tmode();
    var isSkippable = (n === 2 && mode === 'novostroyka');
    if(!seg && btn){
      seg = document.createElement('div');
      seg.className = 'tseg noprint';
      seg.innerHTML = '<button type="button" data-stat="work">▶ В работе</button>'
        + '<button type="button" data-stat="wait">⏳ Ждёт</button>'
        + '<button type="button" data-stat="done">✓ Готово</button>';
      btn.parentNode.insertBefore(seg, btn);
    }
    if(btn) btn.style.display = 'none';
    if(isSkippable){
      box.classList.add('tskip');
      if(seg) seg.style.display = 'none';
      if(st){
        st.textContent = skipOf(n) ? '⏭ Пропущен' : '⏭ Не нужен: в новостройке демонтаж обычно не требуется';
        st.style.display = 'inline-block';
        st.classList.toggle('tskipmark', !skipOf(n));
      }
      if(!box.querySelector('[data-skip="2"]')){
        var sb = document.createElement('button');
        sb.type = 'button';
        sb.className = 'btn ghost noprint';
        sb.setAttribute('data-skip', '2');
        if(seg && seg.parentNode) seg.parentNode.insertBefore(sb, seg.nextSibling);
        else if(btn && btn.parentNode) btn.parentNode.insertBefore(sb, btn);
      }
      var skb = box.querySelector('[data-skip="2"]');
      if(skb) skb.textContent = skipOf(n) ? 'Вернуть этап' : 'Пропустить этап';
      var dep = box.querySelector('.tdep');
      if(dep) dep.remove();
      return;
    }
    box.classList.remove('tskip');
    if(seg) seg.style.display = 'flex';
    var skb2 = box.querySelector('[data-skip="2"]');
    if(skb2) skb2.remove();
    var s = statOf(n);
    if(st){
      st.textContent = s === 'done' ? ('✓ Готово · ' + tdate(TR.steps[n])) : (skipOf(n) ? '⏭ Пропущен' : (s === 'work' ? '▶ В работе' : (s === 'wait' ? '⏳ Ждёт материалов' : '')));
      st.style.display = s ? 'inline-block' : 'none';
      st.classList.remove('tskipmark');
    }
    if(seg){
      [].slice.call(seg.querySelectorAll('[data-stat]')).forEach(function(b){
        var v = b.getAttribute('data-stat');
        b.classList.toggle('on', s === v);
        b.title = (s === v) ? 'Нажмите, чтобы сбросить статус' : 'Установить статус';
      });
    }
    var dep2 = box.querySelector('.tdep');
    if(PENDING && PENDING.n === n){
      if(!dep2){
        dep2 = document.createElement('div');
        dep2.className = 'tdep noprint';
        box.appendChild(dep2);
      }
      if(PENDING.ck){
        var accItems = CHECKS[n] || [];
        dep2.innerHTML = '<b>Приёмка этапа — проверьте перед отметкой:</b><ul class="taclist">'
          + accItems.map(function(c, i){ return '<li><label><input type="checkbox" data-acc="' + i + '"> ' + c + '</label></li>'; }).join('')
          + '</ul><div class="tdepbtns"><button type="button" class="btn ghost" data-doyes="1">Всё верно, отметить готовым</button>'
          + '<button type="button" class="btn ghost" data-docancel="1">Отмена</button></div>';
      } else {
        dep2.innerHTML = '<b>Зависимость:</b> ' + PENDING.msg
          + '<div class="tdepbtns"><button type="button" class="btn ghost" data-doyes="1">Всё равно отметить</button>'
          + '<button type="button" class="btn ghost" data-docancel="1">Отмена</button></div>';
      }
    } else if(dep2){
      dep2.remove();
    }
  }
  document.addEventListener('click', function(e){
    if(!e.target.closest) return;
    var ct = e.target.closest('[data-copytel]');
    if(ct){
      var tel = ct.getAttribute('data-copytel');
      if(navigator.clipboard && navigator.clipboard.writeText){
        navigator.clipboard.writeText(tel).catch(function(){});
      } else {
        var tmp = document.createElement('textarea');
        tmp.value = tel;
        document.body.appendChild(tmp);
        tmp.select();
        try { document.execCommand('copy'); } catch(err) {}
        document.body.removeChild(tmp);
      }
      ct.textContent = 'Скопировано';
      setTimeout(function(){ ct.textContent = 'Копировать номер'; }, 1500);
      tgoal('track_copytel');
      return;
    }
    var mb = e.target.closest('[data-mode]');
    if(mb && !mb.classList.contains('cchip')){
      var nm = mb.getAttribute('data-mode');
      TR.mode = (MODES[nm] && TR.mode !== nm) ? nm : '';
      tsave(); renderAll(); renderFin(); tgoal('track_mode');
      return;
    }
    var skb3 = e.target.closest('[data-skip]');
    if(skb3){
      var n1 = +skb3.getAttribute('data-skip');
      if(skipOf(n1)) delete TR.skip[n1];
      else { TR.skip[n1] = 1; tgoal('track_skip', {stage:n1}); }
      tsave(); renderAll(); renderFin();
      return;
    }
    var stb = e.target.closest('[data-stat]');
    if(stb){
      var host = stb.closest('.tstage');
      if(!host) return;
      var n2 = +host.getAttribute('data-n');
      var s2 = stb.getAttribute('data-stat');
      if(statOf(n2) === s2 && !TR.steps[n2]){
        delete TR.stat[n2];
      } else {
        var d = DEPS[n2], blocked = [];
        if(d && d.dep && d.dep.length){
          for(var i=0;i<d.dep.length;i++){
            var m = d.dep[i];
            if(statOf(m) !== 'done' && !skipOf(m)) blocked.push(m);
          }
        }
        if(blocked.length && !TR.depOk[n2]){
          PENDING = { n:n2, stat:s2, msg:d.msg };
          renderAll();
          return;
        }
        if(s2 === 'done' && CHECKS[n2] && CHECKS[n2].length && !TR.accOk[n2]){
          PENDING = { n:n2, stat:s2, ck:1 };
          renderAll();
          return;
        }
        TR.stat[n2] = s2;
        if(s2 === 'done'){ TR.steps[n2] = Date.now(); tgoal('track_done', {stage:n2}); }
      }
      tsave(); renderAll();
      return;
    }
    if(e.target.closest('[data-doyes]') && PENDING){
      var pn = PENDING.n, ps = PENDING.stat;
      if(PENDING.msg){ TR.depOk[pn] = 1; tgoal('track_dep_over', {stage:pn}); }
      if(PENDING.ck){ TR.accOk[pn] = 1; }
      if(!PENDING.ck && CHECKS[pn] && CHECKS[pn].length && !TR.accOk[pn]){
        PENDING = { n:pn, stat:ps, ck:1 };
        renderAll();
        return;
      }
      TR.stat[pn] = ps;
      if(ps === 'done'){ TR.steps[pn] = Date.now(); tgoal('track_done', {stage:pn}); }
      PENDING = null;
      tsave(); renderAll();
      return;
    }
    if(e.target.closest('[data-docancel]')){
      PENDING = null;
      renderAll();
      return;
    }
  });
  if(BOXES.length){ renderFin(); renderAll(); }
})();
