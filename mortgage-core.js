/* Ядро расчёта «Калькулятор досрочного погашения ипотеки (Чит-код)»
   lut72.ru · Честный калькулятор 72 · 2026-12-15
   Чистые функции: без DOM, без внешних зависимостей.
   Подключение: тег script с src="mortgage-core.js" — окно MortgageCalc
   Node: require('./mortgage-core.js')
   Модель (по ТЗ):
   - проценты начисляются на остаток долга: I_t = B_(t-1) * i, i = годовая/100/12;
   - аннуитет: A = S*i / (1 - (1+i)^-N); дифференцированный: базовая часть S/N + проценты на остаток;
   - досрочка E_t = ежемесячная доплата + разовые платежи этого месяца, ограничена остатком долга;
   - стратегии: 'term' (платёж прежний, срок сокращается), 'payment' (срок исходный, платёж
     пересчитывается на оставшиеся месяцы), 'hybrid' (обязательный платёж снижается, но пользователь
     продолжает вносить исходную комфортную сумму A0 + доплата — разница идёт в досрочку);
   - «досрочка vs вклад»: одинаковый ежемесячный отток (A0 + доплата) в обоих сценариях;
     в сценарии «досрочно» после закрытия долга та же сумма откладывается на вклад до исходного срока;
     в сценарии «вклад» доплата кладётся на вклад сразу, кредит платится по графику; НДФЛ 13% — упрощённо. */

(function (root) {
  'use strict';

  function clamp(x, a, b) { return Math.min(b, Math.max(a, x)); }
  function r2(v) { return Math.round(v * 100) / 100; }

  /* Аннуитетный платёж по остатку S на months месяцев */
  function annuity(S, annualPct, months) {
    S = +S || 0;
    months = Math.max(1, Math.round(+months || 0));
    var i = (+annualPct || 0) / 100 / 12;
    if (S <= 0) return 0;
    if (i <= 0) return S / months;
    var f = Math.pow(1 + i, months);
    return S * (i * f) / (f - 1);
  }

  /* Базовый график без досрочек.
     Возвращает { rows: [{m, payment, principal, interest, balance, extra}],
       months, payment, totalPaid, totalInterest } */
  function baseSchedule(P, annualPct, months, paymentType) {
    P = +P || 0;
    months = Math.max(1, Math.round(+months || 0));
    var i = (+annualPct || 0) / 100 / 12;
    if (P <= 0) return { rows: [], months: 0, payment: 0, totalPaid: 0, totalInterest: 0 };
    var rows = [], balance = P, totalPaid = 0, totalInterest = 0, payment;
    if (paymentType === 'diff') {
      var base = P / months;
      payment = r2(base + P * i);
      for (var t = 1; t <= months; t++) {
        var It = balance * i;
        var principal = Math.min(balance, base);
        var pay = principal + It;
        var rr = r2(pay), rp = r2(principal), ri = r2(It);
        balance = Math.max(0, balance - principal);
        totalPaid += rr;
        totalInterest += ri;
        rows.push({ m: t, payment: rr, principal: rp, interest: ri, extra: 0, balance: r2(balance) });
      }
    } else {
      var paymentRaw = annuity(P, annualPct, months);
      payment = r2(paymentRaw);
      for (var t2 = 1; t2 <= months; t2++) {
        var I2 = balance * i;
        var principal2 = (t2 === months) ? balance : Math.min(balance, Math.max(0, paymentRaw - I2));
        var pay2 = principal2 + I2;
        var rr2 = r2(pay2), rp2 = r2(principal2), ri2 = r2(I2);
        balance = Math.max(0, balance - principal2);
        totalPaid += rr2;
        totalInterest += ri2;
        rows.push({ m: t2, payment: rr2, principal: rp2, interest: ri2, extra: 0, balance: r2(balance) });
      }
    }
    return { rows: rows, months: months, payment: payment, totalPaid: r2(totalPaid), totalInterest: r2(totalInterest) };
  }

  /* Помесячная симуляция с досрочными погашениями.
     opts = { principal, annualRatePct, months, paymentType, strategy,
              extraMonthly, oneTimes: [{m, sum}] }
     Возвращает { rows: [{m, payment, principal, interest, extra, balance}],
       months, payment, totalPaid, totalInterest, finalPayment, extraTotal, monthsSaved } */
  function earlySchedule(opts) {
    var P = +opts.principal || 0;
    var months = Math.max(1, Math.round(+opts.months || 0));
    var annualPct = +opts.annualRatePct || 0;
    var i = annualPct / 100 / 12;
    var paymentType = opts.paymentType === 'diff' ? 'diff' : 'annuity';
    var strategy = ['term', 'payment', 'hybrid'].indexOf(opts.strategy) >= 0 ? opts.strategy : 'term';
    var extraMonthly = Math.max(0, +opts.extraMonthly || 0);
    var oneTimes = Array.isArray(opts.oneTimes) ? opts.oneTimes.map(function (t) {
      return { m: Math.max(1, Math.round(+t.m || 1)), sum: Math.max(0, +t.sum || 0) };
    }) : [];
    var empty = { rows: [], months: 0, payment: 0, totalPaid: 0, totalInterest: 0, finalPayment: 0, extraTotal: 0, monthsSaved: 0 };
    if (P <= 0) return empty;

    var A0 = (paymentType === 'annuity')
      ? annuity(P, annualPct, months)
      : P / months + P * i;
    var target = A0 + extraMonthly; /* гибрид: исходная комфортная сумма */
    var oneMap = {};
    oneTimes.forEach(function (t) { oneMap[t.m] = (oneMap[t.m] || 0) + t.sum; });

    var balance = P, A = A0, diffBase = P / months;
    var rows = [], totalPaid = 0, totalInterest = 0, totalExtra = 0, m = 0;
    var guard = 1200; /* предохранитель от бесконечного цикла */
    while (balance > 0.005 && guard-- > 0) {
      m++;
      var I = balance * i;
      var planned, oblig;
      if (paymentType === 'annuity') {
        planned = Math.min(balance, Math.max(0, A - I));
        oblig = planned + I;
      } else {
        /* дифференцированный: базовая часть либо S/N (срок), либо остаток/оставшиеся месяцы */
        planned = (strategy === 'term') ? Math.min(balance, diffBase) : Math.min(balance, balance / Math.max(1, months - m + 1));
        oblig = planned + I;
      }
      var dueOne = oneMap[m] || 0;
      var extra;
      if (strategy === 'hybrid') {
        extra = Math.max(0, target - oblig) + dueOne;
      } else {
        extra = extraMonthly + dueOne;
      }
      /* досрочка не больше остатка долга после планового платежа */
      var maxExtra = Math.max(0, balance - planned);
      if (extra > maxExtra) extra = maxExtra;
      if (planned > balance) planned = balance;
      var pay = oblig + extra;
      var rr = r2(pay), ri = r2(I), re = r2(extra);
      balance = balance - planned - extra;
      if (balance < 0.005) balance = 0;
      totalPaid += rr;
      totalInterest += ri;
      totalExtra += re;
      rows.push({ m: m, payment: rr, principal: r2(planned + extra), interest: ri, extra: re, balance: r2(balance) });
      if (balance <= 0) break;
      if (strategy === 'payment' || strategy === 'hybrid') {
        if (paymentType === 'annuity') {
          A = annuity(balance, annualPct, Math.max(1, months - m));
        } else {
          diffBase = balance / Math.max(1, months - m);
        }
      }
    }
    var finalPayment;
    if (paymentType === 'annuity') {
      finalPayment = (strategy === 'term') ? A0 : A;
    } else {
      /* дифференцированный: обязательное погашение долга за месяц; проценты добавляются помесячно */
      finalPayment = r2(diffBase);
    }
    return {
      rows: rows,
      months: m,
      payment: r2(A0),
      totalPaid: r2(totalPaid),
      totalInterest: r2(totalInterest),
      finalPayment: finalPayment,
      extraTotal: r2(totalExtra),
      monthsSaved: months - m
    };
  }

  /* Сравнение «досрочка vs вклад».
     Оба сценария тратят одинаково: (A0 + extraMonthly) каждый месяц до исходного срока N_base.
     Сценарий «досрочно»: кредит закрыт к M_e (по выбранной стратегии), с M_e+1 вся сумма идёт на вклад.
     Сценарий «вклад»: кредит по графику, доплата идёт на вклад с месяца 1.
     withTax: НДФЛ 13% на процентный доход вклада (упрощённо, консервативно).
     Возвращает { earlyMonths, depositMonths, wealthEarly, wealthDeposit, diff, verdict } */
  function compareDeposit(opts) {
    var P = +opts.principal || 0;
    var months = Math.max(1, Math.round(+opts.months || 0));
    var annualPct = +opts.annualRatePct || 0;
    var depRatePct = Math.max(0, +opts.depRatePct || 0);
    var extraMonthly = Math.max(0, +opts.extraMonthly || 0);
    var oneTimes = Array.isArray(opts.oneTimes) ? opts.oneTimes.map(function (t) {
      return { m: Math.max(1, Math.round(+t.m || 1)), sum: Math.max(0, +t.sum || 0) };
    }) : [];
    var id = depRatePct / 100 / 12;
    var base = baseSchedule(P, annualPct, months, opts.paymentType || 'annuity');
    var early = earlySchedule({ principal: P, annualRatePct: annualPct, months: months,
      paymentType: opts.paymentType, strategy: opts.strategy, extraMonthly: extraMonthly, oneTimes: oneTimes });
    var Me = early.months;
    if (Me <= 0) Me = months;
    var flow = base.payment + extraMonthly; /* одинаковый ежемесячный отток */
    var wealthEarly = 0;
    for (var t = Me + 1; t <= months; t++) {
      wealthEarly = (wealthEarly + flow) * (1 + id);
    }
    var wealthDeposit = 0;
    for (var t2 = 1; t2 <= months; t2++) {
      wealthDeposit = (wealthDeposit + extraMonthly) * (1 + id);
    }
    var tax = 0;
    if (opts.withTax) {
      tax = wealthDeposit - extraMonthly * months; /* весь процентный доход */
      tax = Math.max(0, tax) * 0.13;
      wealthDeposit -= tax;
    }
    wealthEarly = r2(wealthEarly);
    wealthDeposit = r2(wealthDeposit);
    var diff = r2(wealthEarly - wealthDeposit);
    return {
      earlyMonths: Me,
      depositMonths: months,
      wealthEarly: wealthEarly,
      wealthDeposit: wealthDeposit,
      diff: diff,
      tax: r2(tax),
      verdict: diff > 0 ? 'early' : (diff < 0 ? 'deposit' : 'equal')
    };
  }

  /* Формат «X лет Y мес.» */
  function monthsHuman(m) {
    m = Math.max(0, Math.round(+m || 0));
    var y = Math.floor(m / 12), mo = m - y * 12;
    if (y === 0) return mo + ' мес.';
    if (mo === 0) return y + ' г.';
    return y + ' г. ' + mo + ' мес.';
  }

  var api = {
    annuity: annuity,
    baseSchedule: baseSchedule,
    earlySchedule: earlySchedule,
    compareDeposit: compareDeposit,
    monthsHuman: monthsHuman,
    clamp: clamp,
    r2: r2
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.MortgageCalc = api;
})(typeof window !== 'undefined' ? window : this);
