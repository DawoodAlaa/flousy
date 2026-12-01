/* فلوسي — ديون، أقساط، ومصاريف. كل البيانات محفوظة على الجهاز بس. */
'use strict';
(() => {
  const KEY = 'flousy-data-v1';
  const APP_VERSION = '1.3.0';

  // ===================== أدوات مساعدة =====================
  const $ = (s, r = document) => r.querySelector(s);
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const pad = (n) => String(n).padStart(2, '0');
  const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const today = () => toISO(new Date());
  const parseISO = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const r2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const nf = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
  const money = (n, sign = '') => `<span class="amt"><bdi>${r2(Math.abs(n)) === 0 ? '' : sign}${nf.format(r2(Math.abs(n)))}</bdi> <small>ج.م</small></span>`;
  const moneyTxt = (n) => `${nf.format(r2(Math.abs(n)))} ج.م`;

  const LOC = 'ar-EG-u-nu-latn';
  const dfLong = new Intl.DateTimeFormat(LOC, { day: 'numeric', month: 'long', year: 'numeric' });
  const dfDay = new Intl.DateTimeFormat(LOC, { weekday: 'long', day: 'numeric', month: 'long' });
  const dfMonth = new Intl.DateTimeFormat(LOC, { month: 'long', year: 'numeric' });
  const fDate = (iso) => dfLong.format(parseISO(iso));
  const fDay = (iso) => dfDay.format(parseISO(iso));
  const fMonth = (ym) => dfMonth.format(parseISO(ym + '-01'));

  function addMonths(iso, n) {
    const [y, m, d] = iso.split('-').map(Number);
    const t = new Date(y, m - 1 + n, 1);
    const last = new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate();
    t.setDate(Math.min(d, last));
    return toISO(t);
  }
  function addDays(iso, n) { const t = parseISO(iso); t.setDate(t.getDate() + n); return toISO(t); }
  const daysBetween = (a, b) => Math.round((parseISO(b) - parseISO(a)) / 86400000);
  const shiftMonth = (ym, n) => addMonths(ym + '-01', n).slice(0, 7);

  function whenLabel(iso) {
    const d = daysBetween(today(), iso);
    if (d === 0) return 'النهارده';
    if (d === 1) return 'بكرة';
    if (d === -1) return 'متأخر يوم';
    if (d === 2) return 'بعد يومين';
    if (d === -2) return 'متأخر يومين';
    if (d < 0) return `متأخر ${-d} ${-d <= 10 ? 'أيام' : 'يوم'}`;
    return `بعد ${d} ${d <= 10 ? 'أيام' : 'يوم'}`;
  }

  // يقبل أرقام عربي وإنجليزي وفواصل
  function parseAmount(s) {
    if (s == null) return NaN;
    s = String(s).trim()
      .replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
      .replace(/[۰-۹]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d))
      .replace(/٫/g, '.')
      .replace(/[,،٬\s]/g, '');
    if (s === '') return NaN;
    return Number(s);
  }

  // ===================== البيانات =====================
  const DEFAULT_CATS = [
    ['food', '🍔', 'أكل وشرب'], ['grocery', '🛒', 'بقالة وسوبر ماركت'], ['transport', '🚗', 'مواصلات وبنزين'],
    ['bills', '💡', 'فواتير (كهربا/مية/نت)'], ['phone', '📱', 'موبايل وشحن'], ['home', '🏠', 'إيجار وبيت'],
    ['health', '💊', 'صحة وعلاج'], ['clothes', '👕', 'لبس'], ['fun', '🎉', 'خروج وترفيه'],
    ['edu', '🎓', 'تعليم'], ['gifts', '🎁', 'هدايا ومناسبات'], ['inst', '💳', 'أقساط'], ['other', '📦', 'أخرى'],
  ];

  function freshDB() {
    return {
      v: 1,
      people: [], tx: [], plans: [], expenses: [], wallets: [], moves: [],
      cats: DEFAULT_CATS.map(([id, icon, name]) => ({ id, icon, name, budget: 0 })),
      settings: { pin: null, theme: 'auto', lastBackup: null, hideInstall: false },
    };
  }
  function normalize(d) {
    const f = freshDB();
    if (!d || typeof d !== 'object') return f;
    const o = { ...f, ...d, settings: { ...f.settings, ...(d.settings || {}) } };
    for (const k of ['people', 'tx', 'plans', 'expenses', 'cats', 'wallets', 'moves']) if (!Array.isArray(o[k])) o[k] = f[k];
    for (const id of ['inst', 'other']) {
      if (!o.cats.some((c) => c.id === id)) o.cats.push(f.cats.find((c) => c.id === id));
    }
    return o;
  }
  function load() {
    try { const raw = localStorage.getItem(KEY); if (raw) return normalize(JSON.parse(raw)); } catch (e) { /* بيانات بايظة */ }
    return freshDB();
  }
  let db = load();
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(db)); }
    catch (e) { toast('مقدرتش أحفظ! ممكن المساحة تكون خلصت', true); }
  }
  const hasData = () => db.people.length || db.plans.length || db.expenses.length || db.wallets.length;

  const ui = { tab: 'home', debtFilter: 'all', planDir: 'out', month: today().slice(0, 7), search: '' };

  // ===================== الحسابات =====================
  const TX_KINDS = {
    lend:    { label: 'سلّفته',      sign: +1, hint: 'إديته فلوس هيرجّعها' },
    repaid:  { label: 'رجّعلي',      sign: -1, hint: 'سدّد جزء أو كل اللي عليه' },
    borrow:  { label: 'استلفت منه',  sign: -1, hint: 'خدت منه فلوس هترجّعها' },
    payback: { label: 'رجّعتله',     sign: +1, hint: 'سدّدت جزء أو كل اللي عليك' },
  };

  function balances() {
    const m = new Map();
    for (const t of db.tx) m.set(t.pid, r2((m.get(t.pid) || 0) + TX_KINDS[t.kind].sign * t.amount));
    return m;
  }
  function debtTotals(bal = balances()) {
    let mine = 0, owe = 0;
    for (const p of db.people) { const b = bal.get(p.id) || 0; if (b > 0) mine += b; else owe -= b; }
    return { mine: r2(mine), owe: r2(owe) };
  }
  const lastTxDate = (pid) => db.tx.filter((t) => t.pid === pid).reduce((m, t) => (t.date > m ? t.date : m), '');

  const FREQS = {
    m1: { label: 'شهري', step: (d, i) => addMonths(d, i) },
    w1: { label: 'أسبوعي', step: (d, i) => addDays(d, i * 7) },
    m3: { label: 'كل 3 شهور', step: (d, i) => addMonths(d, i * 3) },
    m6: { label: 'كل 6 شهور', step: (d, i) => addMonths(d, i * 6) },
    y1: { label: 'سنوي', step: (d, i) => addMonths(d, i * 12) },
  };

  function planStats(p) {
    const t = today();
    let paid = 0, paidAmt = p.down || 0, rem = 0, next = null, overdue = 0;
    p.items.forEach((it, i) => {
      if (it.paid) { paid++; paidAmt += it.amount; }
      else { rem += it.amount; if (!next) next = { ...it, i }; if (it.due < t) overdue++; }
    });
    const total = (p.down || 0) + p.items.reduce((s, it) => s + it.amount, 0);
    return { paid, count: p.items.length, paidAmt: r2(paidAmt), rem: r2(rem), next, overdue, total: r2(total), done: paid === p.items.length };
  }
  function planTotals() {
    let inRem = 0, outRem = 0;
    for (const p of db.plans) { const s = planStats(p); if (p.dir === 'in') inRem += s.rem; else outRem += s.rem; }
    return { inRem: r2(inRem), outRem: r2(outRem) };
  }
  function upcoming(days = 30) {
    const limit = addDays(today(), days), list = [];
    for (const p of db.plans) p.items.forEach((it, i) => { if (!it.paid && it.due <= limit) list.push({ p, it, i }); });
    return list.sort((a, b) => a.it.due.localeCompare(b.it.due));
  }

  // ===== المحافظ (الفلوس اللي معايا) =====
  // كل سجل فيه wallet بيأثر على رصيدها. السجلات القديمة (من غير wallet) مبتأثرش.
  const WALLET_ICONS = ['💵', '🏦', '📱', '💳', '🐷', '👛'];
  const mainWallet = () => db.wallets[0]?.id || null;
  const walletName = (id) => { const w = db.wallets.find((x) => x.id === id); return w ? `${w.icon} ${w.name}` : 'محفظة اتمسحت'; };

  function walletBalances() {
    const m = new Map(db.wallets.map((w) => [w.id, w.opening || 0]));
    const add = (id, a) => { if (id && m.has(id)) m.set(id, r2(m.get(id) + a)); };
    for (const e of db.expenses) add(e.wallet, -e.amount);
    for (const t of db.tx) add(t.wallet, -TX_KINDS[t.kind].sign * t.amount);
    for (const p of db.plans) {
      if (p.down && p.downWallet) add(p.downWallet, p.dir === 'in' ? p.down : -p.down);
      for (const it of p.items) if (it.paid && it.wallet && !it.expId) add(it.wallet, p.dir === 'in' ? it.amount : -it.amount);
    }
    for (const mv of db.moves) {
      if (mv.type === 'transfer') { add(mv.wallet, -mv.amount); add(mv.to, mv.amount); }
      else add(mv.wallet, mv.amount); // دخل أو تعديل رصيد
    }
    return m;
  }
  const cashTotal = (wb = walletBalances()) => r2([...wb.values()].reduce((s, v) => s + v, 0));

  function walletHistory(wid) {
    const L = [], cm = catMap();
    for (const e of db.expenses) if (e.wallet === wid) {
      const c = cm.get(e.cat);
      L.push({ date: e.date, c: e.created || 0, amt: -e.amount, t: `${c?.icon || '🧾'} ${e.note || c?.name || 'مصروف'}`, act: 'editExpense', id: e.id });
    }
    for (const t of db.tx) if (t.wallet === wid) {
      const p = db.people.find((x) => x.id === t.pid);
      L.push({ date: t.date, c: t.created || 0, amt: -TX_KINDS[t.kind].sign * t.amount, t: `🤝 ${TX_KINDS[t.kind].label} — ${p?.name || ''}`, act: 'openPerson', id: t.pid });
    }
    for (const p of db.plans) {
      if (p.down && p.downWallet === wid) L.push({ date: p.start, c: p.created || 0, amt: p.dir === 'in' ? p.down : -p.down, t: `📅 ${p.title} — المقدّم`, act: 'openPlan', id: p.id });
      p.items.forEach((it, i) => {
        if (it.paid && it.wallet === wid && !it.expId) L.push({ date: it.paid, c: 0, amt: p.dir === 'in' ? it.amount : -it.amount, t: `📅 ${p.title} — قسط ${i + 1}`, act: 'openPlan', id: p.id });
      });
    }
    for (const mv of db.moves) {
      const base = { date: mv.date, c: mv.created || 0, act: 'delMove', id: mv.id };
      if (mv.type === 'transfer') {
        if (mv.wallet === wid) L.push({ ...base, amt: -mv.amount, t: `⇄ تحويل لـ ${walletName(mv.to)}` });
        if (mv.to === wid) L.push({ ...base, amt: mv.amount, t: `⇄ تحويل من ${walletName(mv.wallet)}` });
      } else if (mv.wallet === wid) {
        L.push({ ...base, amt: mv.amount, t: mv.type === 'income' ? `💰 ${mv.note || 'دخل'}` : `✎ تعديل الرصيد${mv.note ? ' — ' + mv.note : ''}` });
      }
    }
    return L.sort((a, b) => b.date.localeCompare(a.date) || b.c - a.c);
  }

  // اختيار المحفظة في الفورمز. selected = undefined يعني الأساسية
  function walletField(selected, { label = 'المحفظة', none = true, hint = '' } = {}) {
    if (!db.wallets.length) return '';
    const sel = selected === undefined ? mainWallet() : (selected || '');
    return `<label class="field"><span>${label}</span><select name="wallet">
      ${db.wallets.map((w) => `<option value="${w.id}" ${w.id === sel ? 'selected' : ''}>${esc(w.icon)} ${esc(w.name)}</option>`).join('')}
      ${none ? `<option value="" ${sel === '' ? 'selected' : ''}>ميأثرش على رصيدي</option>` : ''}
    </select></label>${hint ? `<p class="hint">${hint}</p>` : ''}`;
  }

  const catMap = () => new Map(db.cats.map((c) => [c.id, c]));
  const monthExp = (ym) => db.expenses.filter((e) => e.date.startsWith(ym));
  const sum = (arr, f = (x) => x.amount) => r2(arr.reduce((s, x) => s + f(x), 0));
  function byCat(list) {
    const m = new Map();
    for (const e of list) m.set(e.cat, r2((m.get(e.cat) || 0) + e.amount));
    return m;
  }

  // ===================== واجهة عامة =====================
  let toastT;
  function toast(msg, err = false) {
    const t = $('#toast');
    t.textContent = msg; t.className = 'show' + (err ? ' err' : '');
    clearTimeout(toastT); toastT = setTimeout(() => { t.className = ''; }, 2400);
  }

  let sheetTimer, sheetCtx = null;
  function openSheet(html, ctx = null) {
    clearTimeout(sheetTimer);
    sheetCtx = ctx;
    const w = $('#sheet'), body = $('#sheetBody');
    body.innerHTML = html;
    w.hidden = false;
    $('.sheet', w).scrollTop = 0;
    requestAnimationFrame(() => w.classList.add('open'));
    document.body.classList.add('noscroll');
    const af = $('[autofocus]', body);
    if (af) af.focus({ preventScroll: true });
  }
  function refreshSheet(html) {
    const s = $('.sheet'); const top = s.scrollTop;
    $('#sheetBody').innerHTML = html; s.scrollTop = top;
  }
  function closeSheet() {
    const w = $('#sheet');
    w.classList.remove('open');
    document.body.classList.remove('noscroll');
    sheetCtx = null;
    if (document.activeElement) document.activeElement.blur();
    sheetTimer = setTimeout(() => { w.hidden = true; $('#sheetBody').innerHTML = ''; }, 280);
  }

  const TITLES = { home: 'فلوسي', debts: 'الديون', plans: 'الأقساط', expenses: 'المصاريف', more: 'الإعدادات' };

  function render() {
    $('#title').textContent = TITLES[ui.tab];
    $('#topAction').hidden = !['debts', 'plans', 'expenses'].includes(ui.tab);
    document.querySelectorAll('.tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === ui.tab));
    const v = $('#view');
    v.innerHTML = VIEWS[ui.tab]();
    if (ui.tab === 'debts') { const s = $('#peopleSearch'); if (s) s.value = ui.search; }
  }

  function seg(name, current, options) {
    return `<div class="seg">${options.map(([v, l]) =>
      `<button data-act="seg" data-name="${name}" data-v="${v}" class="${v === current ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  }
  const empty = (icon, title, text, btn) =>
    `<div class="empty"><div class="big">${icon}</div><h3>${title}</h3><p>${text}</p>${btn || ''}</div>`;

  // ===================== الشاشة الرئيسية =====================
  function viewHome() {
    const bal = balances();
    const d = debtTotals(bal), pl = planTotals();
    const mine = r2(d.mine + pl.inRem), owe = r2(d.owe + pl.outRem), net = r2(mine - owe);
    const ym = today().slice(0, 7);
    const mList = monthExp(ym), mTotal = sum(mList);
    const budget = sum(db.cats, (c) => c.budget || 0);
    let html = '';

    if (ui.updateReady) {
      html += `<div class="banner upd"><div class="bi">🎉</div><div><b>فيه نسخة جديدة من التطبيق</b>بياناتك مش هتتأثر.</div>
        <button class="mini-btn" data-act="applyUpdate">حدّث</button></div>`;
    }
    const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
    if (isIOS && !navigator.standalone && !db.settings.hideInstall) {
      html += `<div class="banner"><div class="bi">📲</div><div><b>ثبّت التطبيق على الموبايل</b>
        اضغط زرار المشاركة <bdi>⬆️</bdi> في Safari وبعدين «إضافة إلى الشاشة الرئيسية». استخدمه دايمًا من الأيقونة عشان بياناتك تفضل في مكان واحد.</div>
        <button class="x" data-act="hideInstall" aria-label="إخفاء">✕</button></div>`;
    }

    if (hasData()) {
      const lb = db.settings.lastBackup;
      const age = lb ? daysBetween(lb, today()) : null;
      if (age === null || age >= 14) {
        html += `<div class="banner"><div class="bi">💾</div><div><b>${lb ? `آخر نسخة احتياطية من ${age} يوم` : 'معملتش نسخة احتياطية لسه'}</b>
          لو الموبايل ضاع أو اتمسح التطبيق، النسخة دي هي اللي هترجّع بياناتك.</div>
          <button class="mini-btn" data-act="exportBackup">احفظ دلوقتي</button></div>`;
      }
    }

    const hasW = db.wallets.length > 0;
    const wb = walletBalances(), cash = cashTotal(wb);
    const monthEnd = addDays(addMonths(ym + '-01', 1), -1);
    let outDue = 0;
    for (const p of db.plans) if (p.dir === 'out') for (const it of p.items) if (!it.paid && it.due <= monthEnd) outDue += it.amount;
    outDue = r2(outDue);
    const left = r2(cash - outDue);

    if (hasW) {
      html += `<section class="hero">
        <div class="hero-label">معايا دلوقتي</div>
        <div class="hero-amt">${cash < 0 ? '<small>بالسالب </small>' : ''}${money(cash)}</div>
        <div class="wallet-chips">${db.wallets.map((w) =>
          `<button data-act="openWallet" data-id="${w.id}">${esc(w.icon)} ${esc(w.name)} <b><bdi>${nf.format(wb.get(w.id))}</bdi></b></button>`).join('')}
          <button data-act="newWallet" aria-label="محفظة جديدة">＋</button></div>
        <div class="hero-split">
          <div><div class="k"><span class="dot neg"></span>باقي أقساط الشهر</div><div class="v">${money(outDue)}</div></div>
          <div><div class="k"><span class="dot pos"></span>المتبقي بعدها</div><div class="v">${left < 0 ? '<small>ناقصك </small>' : ''}${money(left)}</div></div>
        </div>
      </section>`;
    } else {
      html += `<section class="hero">
        <div class="hero-label">معايا كام؟</div>
        <div class="hero-sub" style="margin:4px 0 12px">سجّل الفلوس اللي معاك دلوقتي (كاش، بنك، فودافون كاش…)، وكل مصروف أو دخل أو دين هيتخصم أو يتزوّد لوحده، فتعرف المتبقي على طول.</div>
        <button class="btn block" style="background:#fff;color:#0f766e" data-act="newWallet">💵 سجّل اللي معايا</button>
      </section>`;
    }
    html += `<div class="quick q4">
      <button data-act="addExpense"><span class="qi">🧾</span>مصروف</button>
      <button data-act="addIncome"><span class="qi">💰</span>دخل</button>
      <button data-act="addTx"><span class="qi">🤝</span>دين</button>
      <button data-act="addPlan"><span class="qi">📅</span>قسط</button>
    </div>`;

    // الصورة الكاملة
    const worth = r2(cash + mine - owe);
    html += `<div class="card"><div class="card-title"><h3>صافي موقفك</h3></div><div class="rows">
      ${hasW ? `<div class="row"><div class="grow"><div class="t">💵 معايا</div></div><div class="end">${money(cash, cash < 0 ? '−' : '')}</div></div>` : ''}
      <button class="row" data-act="goDebts" data-f="mine"><div class="grow"><div class="t">ديون ليّا عند الناس</div></div><div class="end pos">${money(d.mine, '+')}</div></button>
      <button class="row" data-act="goPlans" data-dir="in"><div class="grow"><div class="t">أقساط ليّا متبقية</div></div><div class="end pos">${money(pl.inRem, '+')}</div></button>
      <button class="row" data-act="goDebts" data-f="owe"><div class="grow"><div class="t">ديون عليّا للناس</div></div><div class="end neg">${money(d.owe, '−')}</div></button>
      <button class="row" data-act="goPlans" data-dir="out"><div class="grow"><div class="t">أقساط عليّا متبقية</div></div><div class="end neg">${money(pl.outRem, '−')}</div></button>
      <div class="row total"><div class="grow"><div class="t">${hasW ? 'الصافي لو لمّيت اللي ليك وسدّدت اللي عليك' : 'الصافي (ليّا − عليّا)'}</div></div>
        <div class="end ${(hasW ? worth : net) < 0 ? 'neg' : 'pos'}">${money(hasW ? worth : net, (hasW ? worth : net) < 0 ? '−' : '')}</div></div>
    </div></div>`;

    // المواعيد
    const up = upcoming(30);
    html += `<div class="card"><div class="card-title"><h3>مواعيد الأقساط (30 يوم)</h3><button class="link" data-act="tab" data-tab="plans">الكل</button></div>`;
    if (!up.length) html += `<p class="muted" style="margin:0">مفيش أقساط مستحقة الفترة الجاية ✨</p>`;
    else {
      html += `<div class="rows">${up.slice(0, 8).map(({ p, it, i }) => {
        const late = it.due < today();
        return `<div class="row">
          <div class="grow" data-act="openPlan" data-id="${p.id}">
            <div class="t">${esc(p.title)} <small>· ${i + 1}/${p.items.length}</small></div>
            <div class="s"><span class="badge ${late ? 'danger' : daysBetween(today(), it.due) <= 3 ? 'warn' : ''}">${whenLabel(it.due)}</span> ${p.dir === 'in' ? 'هتقبضه' : 'هتدفعه'}</div>
          </div>
          <div class="end"><div class="${p.dir === 'in' ? 'pos' : 'neg'}">${money(it.amount)}</div>
          <button class="mini-btn" data-act="toggleItem" data-id="${p.id}" data-i="${i}">${p.dir === 'in' ? '✓ قبضته' : '✓ دفعته'}</button></div>
        </div>`;
      }).join('')}</div>`;
      if (up.length > 8) html += `<p class="muted" style="margin:6px 0 0;font-size:13px">و${up.length - 8} كمان…</p>`;
    }
    html += `</div>`;

    // مصاريف الشهر
    const cm = catMap();
    const top = [...byCat(mList)].sort((a, b) => b[1] - a[1]).slice(0, 5);
    html += `<div class="card"><div class="card-title"><h3>مصاريف ${fMonth(ym)}</h3><button class="link" data-act="tab" data-tab="expenses">التفاصيل</button></div>
      <div style="font-size:26px;font-weight:800">${money(mTotal)}</div>`;
    if (budget > 0) {
      const pct = Math.min(100, (mTotal / budget) * 100);
      html += `<div class="s muted" style="font-size:13px">من ميزانية ${money(budget)} — ${mTotal <= budget ? `فاضل ${moneyTxt(budget - mTotal)}` : `<span class="danger-t">زيادة ${moneyTxt(mTotal - budget)}</span>`}</div>
        <div class="bar ${mTotal > budget ? 'over' : pct > 85 ? 'near' : ''}"><i style="width:${pct}%"></i></div>`;
    }
    if (top.length) {
      html += `<div class="rows" style="margin-top:8px">${top.map(([cid, amt]) => {
        const c = cm.get(cid) || cm.get('other');
        return `<div class="row"><div class="emoji">${esc(c.icon)}</div><div class="grow"><div class="t">${esc(c.name)}</div>
          <div class="bar"><i style="width:${(amt / top[0][1]) * 100}%"></i></div></div><div class="end">${money(amt)}</div></div>`;
      }).join('')}</div>`;
    } else html += `<p class="muted" style="margin:6px 0 0">مسجلتش مصاريف الشهر ده لسه.</p>`;
    html += `</div>`;
    return html;
  }

  // ===================== الديون =====================
  function peopleListHTML() {
    const bal = balances();
    const q = ui.search.trim();
    let list = db.people.map((p) => ({ p, b: bal.get(p.id) || 0, last: lastTxDate(p.id) }));
    if (ui.debtFilter === 'mine') list = list.filter((x) => x.b > 0);
    else if (ui.debtFilter === 'owe') list = list.filter((x) => x.b < 0);
    else if (ui.debtFilter === 'zero') list = list.filter((x) => x.b === 0);
    if (q) list = list.filter((x) => x.p.name.includes(q) || (x.p.phone || '').includes(q));
    list.sort((a, b) => (b.b !== 0) - (a.b !== 0) || Math.abs(b.b) - Math.abs(a.b) || b.last.localeCompare(a.last));
    if (!list.length) return `<p class="muted" style="text-align:center;margin:20px 0">مفيش حد هنا.</p>`;
    return `<div class="rows">${list.map(({ p, b, last }) => `
      <button class="row" data-act="openPerson" data-id="${p.id}">
        <div class="avatar ${b > 0 ? 'pos' : b < 0 ? 'neg' : ''}">${esc([...p.name.trim()][0] || '؟')}</div>
        <div class="grow"><div class="t">${esc(p.name)}</div><div class="s">${last ? 'آخر حركة ' + fDate(last) : 'مفيش حركات'}</div></div>
        <div class="end">${b === 0 ? '<span class="badge">خالص</span>' : `<div class="${b > 0 ? 'pos' : 'neg'}">${money(b)}</div><small>${b > 0 ? 'ليك' : 'عليك'}</small>`}</div>
      </button>`).join('')}</div>`;
  }
  function viewDebts() {
    if (!db.people.length) {
      return empty('🤝', 'مفيش ديون متسجلة', 'سجّل أي حد سلّفته أو استلفت منه، والتطبيق هيحسبلك الباقي أول بأول.',
        `<button class="btn primary" data-act="addTx">➕ أول حركة</button>`);
    }
    const d = debtTotals();
    return `<div class="stats">
        <div class="stat"><div class="k">ليّا عند الناس</div><div class="v pos">${money(d.mine)}</div></div>
        <div class="stat"><div class="k">عليّا للناس</div><div class="v neg">${money(d.owe)}</div></div>
      </div>
      ${seg('debtFilter', ui.debtFilter, [['all', 'الكل'], ['mine', 'ليّا'], ['owe', 'عليّا'], ['zero', 'خالصين']])}
      ${db.people.length > 5 ? `<input id="peopleSearch" class="search" type="search" placeholder="🔍 دوّر على اسم…" autocomplete="off">` : ''}
      <div class="card" id="peopleList" style="padding-block:4px">${peopleListHTML()}</div>`;
  }

  function personSheet(pid) {
    const p = db.people.find((x) => x.id === pid);
    if (!p) return '';
    const b = balances().get(pid) || 0;
    const txs = db.tx.filter((t) => t.pid === pid).sort((a, b2) => b2.date.localeCompare(a.date) || b2.created - a.created);
    return `<div class="sheet-head">
        <div class="avatar big ${b > 0 ? 'pos' : b < 0 ? 'neg' : ''}">${esc([...p.name.trim()][0] || '؟')}</div>
        <h2>${esc(p.name)}</h2>
        ${p.phone ? `<a class="link" href="tel:${esc(p.phone)}"><bdi>${esc(p.phone)}</bdi></a>` : ''}
        ${p.note ? `<div class="muted" style="font-size:14px">${esc(p.note)}</div>` : ''}
      </div>
      <div class="bal-card ${b > 0 ? 'pos' : b < 0 ? 'neg' : ''}">
        <div class="k">${b > 0 ? 'ليك عنده' : b < 0 ? 'عليك ليه' : 'الحساب خالص'}</div>
        <div class="v ${b > 0 ? 'pos' : b < 0 ? 'neg' : ''}">${money(b)}</div>
      </div>
      <div class="kind-grid">${Object.entries(TX_KINDS).map(([k, v]) =>
        `<button data-act="addTx" data-pid="${pid}" data-kind="${k}" class="${v.sign > 0 ? 'pos' : 'neg'}">${v.label}<small class="muted">${v.hint}</small></button>`).join('')}</div>
      <h3>الحركات (${txs.length})</h3>
      ${txs.length ? `<div class="card" style="padding-block:4px"><div class="rows">${txs.map((t) => `
        <div class="row">
          <button class="grow" style="text-align:start" data-act="editTx" data-id="${t.id}"><div class="t">${TX_KINDS[t.kind].label} ${t.wallet ? `<small>· ${esc(walletName(t.wallet))}</small>` : ''}</div><div class="s">${fDate(t.date)}${t.note ? ' · ' + esc(t.note) : ''}</div></button>
          <div class="end ${TX_KINDS[t.kind].sign > 0 ? 'pos' : 'neg'}">${money(t.amount, TX_KINDS[t.kind].sign > 0 ? '+' : '−')}</div>
          <button class="del-btn" data-act="delTx" data-id="${t.id}" aria-label="حذف">🗑</button>
        </div>`).join('')}</div></div>` : '<p class="muted">مفيش حركات لسه.</p>'}
      <div class="btn-row">
        <button class="btn" data-act="sharePerson" data-id="${pid}">📤 كشف حساب</button>
        <button class="btn" data-act="editPerson" data-id="${pid}">✏️ تعديل</button>
      </div>
      <button class="btn danger block" style="margin-top:10px" data-act="delPerson" data-id="${pid}">حذف ${esc(p.name)} وكل حركاته</button>`;
  }

  // السلف الجديدة غالبًا بتكون ديون قديمة بتتسجل، فمبتأثرش على الرصيد إلا لو اخترت.
  // السداد غالبًا بيحصل دلوقتي، فبيتخصم/يتزود من المحفظة الأساسية.
  const txDefaultWallet = (kind) => (kind === 'repaid' || kind === 'payback' ? mainWallet() || '' : '');
  const TX_MOVE = {
    lend:    { q: 'الفلوس دي طلعت من محفظتك دلوقتي؟', yes: 'أيوه، طلعت من', dir: -1, rec: 'هيتسجل إن ليك عنده' },
    repaid:  { q: 'الفلوس دي دخلت في إيدك؟',          yes: 'أيوه، دخلت في', dir: +1, rec: 'اللي ليك عنده هيقل' },
    borrow:  { q: 'الفلوس دي دخلت في إيدك دلوقتي؟',   yes: 'أيوه، دخلت في', dir: +1, rec: 'هيتسجل إن عليك ليه' },
    payback: { q: 'الفلوس دي طلعت من محفظتك؟',       yes: 'أيوه، طلعت من', dir: -1, rec: 'اللي عليك ليه هيقل' },
  };

  function txForm({ pid = '', kind = 'lend', id = '' } = {}) {
    const t = id ? db.tx.find((x) => x.id === id) : null;
    if (t) { pid = t.pid; kind = t.kind; }
    const p = pid && db.people.find((x) => x.id === pid);
    const wSel = t ? (t.wallet || '') : txDefaultWallet(kind);
    return `<form data-form="tx" autocomplete="off">
      <h2>${t ? 'تعديل حركة' : p ? 'حركة مع ' + esc(p.name) : 'دين أو سداد'}</h2>
      <input type="hidden" name="pid" value="${esc(pid)}">
      <input type="hidden" name="id" value="${esc(id)}">
      ${p ? '' : `<label class="field"><span>الاسم</span><input name="name" list="peopleNames" required placeholder="اسم الشخص">
        <datalist id="peopleNames">${db.people.map((x) => `<option value="${esc(x.name)}">`).join('')}</datalist></label>`}
      <div class="chips kinds">${Object.entries(TX_KINDS).map(([k, v]) =>
        `<label><input type="radio" name="kind" value="${k}" ${k === kind ? 'checked' : ''}><span>${v.label}</span></label>`).join('')}</div>
      <label class="field amount"><span>المبلغ</span><input name="amount" inputmode="decimal" placeholder="0" required value="${t ? t.amount : ''}" ${p && !t ? 'autofocus' : ''}></label>
      <div class="two">
        <label class="field"><span>التاريخ</span><input type="date" name="date" value="${t ? t.date : today()}" required></label>
        <label class="field"><span>ملاحظة</span><input name="note" placeholder="اختياري" value="${esc(t?.note)}"></label>
      </div>
      ${db.wallets.length ? `<div class="field"><span id="txQ">${TX_MOVE[kind].q}</span>
        <select name="wallet" ${t ? 'data-touched="1"' : ''}>
          <option value="" ${wSel === '' ? 'selected' : ''}>لا — دين قديم، ميأثرش على رصيدي</option>
          ${db.wallets.map((w) => `<option value="${w.id}" ${w.id === wSel ? 'selected' : ''} data-yes="1">${TX_MOVE[kind].yes} ${esc(w.icon)} ${esc(w.name)}</option>`).join('')}
        </select></div>
        <div class="preview" id="txEffect"></div>` : ''}
      <button class="btn primary block">حفظ</button>
      ${t ? `<button type="button" class="btn danger block" style="margin-top:10px" data-act="delTx" data-id="${t.id}">حذف الحركة</button>` : ''}
    </form>`;
  }

  // بيوضح قبل الحفظ: رصيدك هيتغير ولا لأ
  function updateTxForm(f, kindChanged) {
    const sel = f.wallet;
    if (!sel) return;
    const kind = f.kind.value, mv = TX_MOVE[kind];
    $('#txQ').textContent = mv.q;
    for (const o of sel.options) if (o.dataset.yes) {
      const w = db.wallets.find((x) => x.id === o.value);
      o.textContent = `${mv.yes} ${w.icon} ${w.name}`;
    }
    if (kindChanged && !sel.dataset.touched) sel.value = txDefaultWallet(kind);
    const amt = parseAmount(f.amount.value) || 0;
    const fx = $('#txEffect');
    const label = mv.rec;
    if (!sel.value) { fx.innerHTML = `${label} ${amt ? moneyTxt(amt) : ''}، و<b>رصيدك مش هيتغير</b>.`; return; }
    const t = f.id.value ? db.tx.find((x) => x.id === f.id.value) : null;
    let bal = walletBalances().get(sel.value) || 0;
    if (t && t.wallet === sel.value) bal = r2(bal + TX_KINDS[t.kind].sign * t.amount); // نشيل الحركة القديمة من الحساب
    const after = r2(bal + mv.dir * amt);
    fx.innerHTML = `${label} ${amt ? moneyTxt(amt) : ''}، و<b>${walletName(sel.value)} ${mv.dir > 0 ? 'هيزيد' : 'هينقص'}</b>${amt ? ` ← يبقى ${after < 0 ? '−' : ''}${moneyTxt(after)}` : ''}.`;
  }

  function personForm(pid = '') {
    const p = pid ? db.people.find((x) => x.id === pid) : {};
    return `<form data-form="person" autocomplete="off">
      <h2>${pid ? 'تعديل البيانات' : 'شخص جديد'}</h2>
      <input type="hidden" name="id" value="${esc(pid)}">
      <label class="field"><span>الاسم</span><input name="name" required value="${esc(p.name)}" autofocus></label>
      <label class="field"><span>رقم الموبايل (اختياري)</span><input name="phone" type="tel" inputmode="tel" value="${esc(p.phone)}"></label>
      <label class="field"><span>ملاحظة (اختياري)</span><input name="note" value="${esc(p.note)}"></label>
      <button class="btn primary block">حفظ</button>
    </form>`;
  }

  // ===================== الأقساط =====================
  function viewPlans() {
    if (!db.plans.length) {
      return empty('📅', 'مفيش أقساط', 'سجّل أي حاجة بتقسّطها (موبايل، عربية، جمعية…) أو حد بيقسّطلك، والتطبيق هيعملك جدول المواعيد.',
        `<button class="btn primary" data-act="addPlan">➕ أضف قسط</button>`);
    }
    const list = db.plans.filter((p) => p.dir === ui.planDir).map((p) => ({ p, s: planStats(p) }));
    const active = list.filter((x) => !x.s.done).sort((a, b) => (a.s.next?.due || '').localeCompare(b.s.next?.due || ''));
    const done = list.filter((x) => x.s.done);
    const ym = today().slice(0, 7);
    let thisMonth = 0;
    for (const { p } of list) for (const it of p.items) if (it.due.startsWith(ym)) thisMonth += it.amount;
    const totalRem = sum(list, (x) => x.s.rem);

    const card = ({ p, s }) => {
      const late = s.overdue > 0;
      return `<button class="card" data-act="openPlan" data-id="${p.id}" style="display:block;width:100%;text-align:start">
        <div class="card-title" style="margin-bottom:4px"><h3>${esc(p.title)}</h3>
          ${s.done ? '<span class="badge pos">خلص ✓</span>' : late ? `<span class="badge danger">${s.overdue} متأخر</span>` : `<span class="badge">${s.paid}/${s.count}</span>`}</div>
        ${p.party ? `<div class="muted" style="font-size:14px">${esc(p.party)}</div>` : ''}
        <div class="bar"><i style="width:${(s.paid / s.count) * 100}%"></i></div>
        <div style="display:flex;justify-content:space-between;margin-top:8px;font-size:14px">
          <span>${s.done ? 'اتدفع ' + moneyTxt(s.total) : `باقي ${moneyTxt(s.rem)}`}</span>
          ${s.next ? `<span class="muted">الجاي: ${moneyTxt(s.next.amount)} · ${whenLabel(s.next.due)}</span>` : ''}
        </div>
      </button>`;
    };

    return `${seg('planDir', ui.planDir, [['out', 'عليّا (بدفعها)'], ['in', 'ليّا (بقبضها)']])}
      <div class="stats">
        <div class="stat"><div class="k">المتبقي كله</div><div class="v ${ui.planDir === 'in' ? 'pos' : 'neg'}">${money(totalRem)}</div></div>
        <div class="stat"><div class="k">أقساط الشهر ده</div><div class="v">${money(thisMonth)}</div></div>
      </div>
      ${active.length ? active.map(card).join('') : `<p class="muted" style="text-align:center">مفيش أقساط ${ui.planDir === 'in' ? 'ليك' : 'عليك'} شغالة.</p>`}
      ${done.length ? `<h3 style="margin:18px 2px 10px;font-size:15px" class="muted">خلصت</h3>${done.map(card).join('')}` : ''}`;
  }

  function planSheet(pid) {
    const p = db.plans.find((x) => x.id === pid);
    if (!p) return '';
    const s = planStats(p), t = today();
    return `<h2>${esc(p.title)}</h2>
      <div class="muted" style="margin:-10px 0 12px;font-size:14px">${p.dir === 'in' ? 'ليّا — بقبضه' : 'عليّا — بدفعه'} · ${FREQS[p.freq]?.label || ''}${p.party ? ' · ' + esc(p.party) : ''}</div>
      <div class="stats">
        <div class="stat"><div class="k">الإجمالي</div><div class="v">${money(s.total)}</div></div>
        <div class="stat"><div class="k">الباقي</div><div class="v ${p.dir === 'in' ? 'pos' : 'neg'}">${money(s.rem)}</div></div>
        <div class="stat"><div class="k">${p.dir === 'in' ? 'اتقبض' : 'اتدفع'}${p.down ? ' (مع المقدم)' : ''}</div><div class="v">${money(s.paidAmt)}</div></div>
        <div class="stat"><div class="k">الأقساط</div><div class="v">${s.paid} / ${s.count}</div></div>
      </div>
      ${p.note ? `<p class="muted">${esc(p.note)}</p>` : ''}
      <p class="hint">دوس على أي قسط عشان تعلّم عليه إنه ${p.dir === 'in' ? 'اتقبض' : 'اتدفع'}.</p>
      <div class="card" style="padding-block:2px">${p.items.map((it, i) => {
        const late = !it.paid && it.due < t;
        return `<button class="sched-row ${it.paid ? 'paid' : ''} ${late ? 'late' : ''}" data-act="toggleItem" data-id="${p.id}" data-i="${i}">
          <span class="circle">✓</span>
          <div class="grow" style="flex:1"><div class="t">القسط ${i + 1} · ${fDate(it.due)}</div>
            <div class="s" style="font-size:13px">${it.paid ? `<span class="pos">${p.dir === 'in' ? 'اتقبض' : 'اتدفع'} ${fDate(it.paid)}</span>` : late ? `<span class="danger-t">${whenLabel(it.due)}</span>` : `<span class="muted">${whenLabel(it.due)}</span>`}</div></div>
          <div class="end">${money(it.amount)}</div>
        </button>`;
      }).join('')}</div>
      <div class="btn-row">
        <button class="btn" data-act="editPlan" data-id="${p.id}">✏️ تعديل الاسم</button>
        <button class="btn danger" data-act="delPlan" data-id="${p.id}">حذف</button>
      </div>`;
  }

  function planForm() {
    return `<form data-form="plan" autocomplete="off">
      <h2>قسط جديد</h2>
      <label class="field"><span>اسمه</span><input name="title" required placeholder="مثلًا: موبايل، عربية، جمعية"></label>
      <div class="chips kinds">
        <label><input type="radio" name="dir" value="out" ${ui.planDir === 'out' ? 'checked' : ''}><span>أنا اللي بدفع</span></label>
        <label><input type="radio" name="dir" value="in" ${ui.planDir === 'in' ? 'checked' : ''}><span>حد بيدفعلي</span></label>
      </div>
      <label class="field"><span>الجهة أو الشخص (اختياري)</span><input name="party" placeholder="مثلًا: البنك، المحل، أحمد"></label>
      <div class="two">
        <label class="field"><span>قيمة القسط</span><input name="amount" inputmode="decimal" required placeholder="0"></label>
        <label class="field"><span>عدد الأقساط</span><input name="count" inputmode="numeric" required placeholder="12"></label>
      </div>
      <div class="two">
        <label class="field"><span>ميعاد أول قسط</span><input type="date" name="start" value="${today()}" required></label>
        <label class="field"><span>كل قد إيه</span><select name="freq">${Object.entries(FREQS).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('')}</select></label>
      </div>
      <div class="two">
        <label class="field"><span>المقدّم (اختياري)</span><input name="down" inputmode="decimal" placeholder="0"></label>
        <label class="field"><span>أقساط اتدفعت قبل كده</span><input name="already" inputmode="numeric" placeholder="0"></label>
      </div>
      <p class="hint">لو بدأت تدفع من زمان، اكتب أول ميعاد قسط خالص وعدد اللي اتدفع، والتطبيق هيعلّم عليهم.</p>
      <div id="downWalletWrap">${walletField(undefined, { label: 'المقدّم طلع من / دخل في', hint: 'لو المقدّم اتدفع زمان، اختار «ميأثرش على رصيدي».' })}</div>
      <label class="check" id="toExpWrap"><input type="checkbox" name="toExpense" checked> سجّل القسط في المصاريف لما أدفعه</label>
      <label class="field"><span>ملاحظة (اختياري)</span><input name="note"></label>
      <div class="preview" id="planPreview">اكتب قيمة القسط وعددهم عشان تشوف الإجمالي.</div>
      <button class="btn primary block">حفظ وعمل الجدول</button>
    </form>`;
  }
  function updatePlanPreview(f) {
    const a = parseAmount(f.amount.value), c = parseInt(parseAmount(f.count.value), 10), dn = parseAmount(f.down.value) || 0;
    $('#toExpWrap').hidden = f.dir.value !== 'out';
    $('#downWalletWrap').hidden = !(dn > 0);
    const pv = $('#planPreview');
    if (!(a > 0) || !(c > 0)) { pv.textContent = 'اكتب قيمة القسط وعددهم عشان تشوف الإجمالي.'; return; }
    const step = FREQS[f.freq.value].step, start = f.start.value || today();
    pv.innerHTML = `الإجمالي: <b>${money(dn + a * c)}</b>${dn ? ` (منهم مقدّم ${moneyTxt(dn)})` : ''}<br>آخر قسط: <b>${fDate(step(start, c - 1))}</b>`;
  }

  // ===================== المصاريف =====================
  function viewExpenses() {
    const ym = ui.month, list = monthExp(ym), total = sum(list);
    const prev = sum(monthExp(shiftMonth(ym, -1)));
    const budget = sum(db.cats, (c) => c.budget || 0);
    const cm = catMap(), bc = byCat(list);
    let html = `<div class="month-nav">
      <button data-act="month" data-d="-1" aria-label="الشهر اللي فات">›</button>
      <h2>${fMonth(ym)}</h2>
      <button data-act="month" data-d="1" aria-label="الشهر الجاي">‹</button></div>`;

    const inc = sum(db.moves.filter((m) => m.type === 'income' && m.date.startsWith(ym)));
    html += `<div class="card"><div class="muted" style="font-size:14px">إجمالي الشهر</div>
      <div style="font-size:30px;font-weight:800">${money(total)}</div>`;
    if (inc > 0) {
      const rest = r2(inc - total);
      html += `<div class="io"><div><small>دخل</small><b class="pos">${money(inc)}</b></div><div><small>صرفت</small><b class="neg">${money(total)}</b></div>
        <div><small>${rest >= 0 ? 'فاضل من الدخل' : 'صرفت زيادة'}</small><b class="${rest >= 0 ? 'pos' : 'neg'}">${money(rest)}</b></div></div>`;
    }
    if (prev > 0) {
      const diff = r2(total - prev);
      html += `<div style="font-size:13px" class="${diff > 0 ? 'neg' : 'pos'}">${diff === 0 ? 'زي الشهر اللي فات بالظبط' : `${diff > 0 ? 'أكتر' : 'أقل'} من الشهر اللي فات بـ ${moneyTxt(diff)}`}</div>`;
    }
    if (budget > 0) {
      const pct = Math.min(100, (total / budget) * 100);
      html += `<div class="bar ${total > budget ? 'over' : pct > 85 ? 'near' : ''}"><i style="width:${pct}%"></i></div>
        <div style="font-size:13px;margin-top:4px" class="muted">الميزانية ${moneyTxt(budget)} · ${total <= budget ? 'فاضل ' + moneyTxt(budget - total) : '<span class="danger-t">عدّيت بـ ' + moneyTxt(total - budget) + '</span>'}</div>`;
    }
    html += `</div>`;

    const cats = db.cats.filter((c) => bc.has(c.id) || c.budget > 0)
      .map((c) => ({ c, amt: bc.get(c.id) || 0 }))
      .sort((a, b) => b.amt - a.amt);
    // مصاريف بتصنيف اتمسح
    for (const [cid, amt] of bc) if (!cm.has(cid)) cats.push({ c: { id: cid, icon: '❔', name: 'غير مصنف', budget: 0 }, amt });
    if (cats.length) {
      html += `<div class="card"><div class="card-title"><h3>حسب التصنيف</h3><button class="link" data-act="editCats">الميزانية</button></div><div class="rows">`;
      html += cats.map(({ c, amt }) => {
        const b = c.budget || 0;
        const pct = b > 0 ? Math.min(100, (amt / b) * 100) : total ? (amt / total) * 100 : 0;
        const cls = b > 0 ? (amt > b ? 'over' : pct > 85 ? 'near' : '') : '';
        return `<div class="row"><div class="emoji">${esc(c.icon)}</div><div class="grow">
          <div style="display:flex;justify-content:space-between;gap:8px"><span class="t">${esc(c.name)}</span>${money(amt)}</div>
          <div class="bar ${cls}"><i style="width:${pct}%"></i></div>
          ${b > 0 ? `<div class="s">${amt > b ? `<span class="danger-t">عدّيت الميزانية (${moneyTxt(b)}) بـ ${moneyTxt(amt - b)}</span>` : `من ${moneyTxt(b)} · فاضل ${moneyTxt(b - amt)}`}</div>` : ''}
        </div></div>`;
      }).join('');
      html += `</div></div>`;
    }

    if (!list.length) {
      html += empty('🧾', 'مفيش مصاريف الشهر ده', 'سجّل كل مصروف أول ما تصرفه، حتى لو صغير.', `<button class="btn primary" data-act="addExpense">➕ مصروف</button>`);
      return html;
    }
    const days = new Map();
    [...list].sort((a, b) => b.date.localeCompare(a.date) || b.created - a.created).forEach((e) => {
      if (!days.has(e.date)) days.set(e.date, []);
      days.get(e.date).push(e);
    });
    for (const [d, es] of days) {
      html += `<div class="day-head"><span>${fDay(d)}</span><span>${moneyTxt(sum(es))}</span></div>
        <div class="card" style="padding-block:2px;margin-bottom:4px"><div class="rows">${es.map((e) => {
          const c = cm.get(e.cat) || { icon: '❔', name: 'غير مصنف' };
          return `<button class="row" data-act="editExpense" data-id="${e.id}"><div class="emoji">${esc(c.icon)}</div>
            <div class="grow"><div class="t">${esc(e.note || c.name)}</div>${e.note ? `<div class="s">${esc(c.name)}</div>` : ''}</div>
            <div class="end">${money(e.amount)}</div></button>`;
        }).join('')}</div></div>`;
    }
    return html;
  }

  function expenseForm(id = '', presetWallet) {
    const e = id ? db.expenses.find((x) => x.id === id) : null;
    const wSel = e ? (e.wallet || '') : presetWallet;
    const cat = e ? e.cat : (db.settings.lastCat && db.cats.some((c) => c.id === db.settings.lastCat) ? db.settings.lastCat : db.cats[0]?.id);
    const date = e ? e.date : (ui.tab === 'expenses' && ui.month !== today().slice(0, 7) ? ui.month + '-01' : today());
    return `<form data-form="expense" autocomplete="off">
      <h2>${e ? 'تعديل مصروف' : 'مصروف جديد'}</h2>
      <input type="hidden" name="id" value="${esc(id)}">
      <label class="field amount"><span>المبلغ</span><input name="amount" inputmode="decimal" placeholder="0" required value="${e ? e.amount : ''}" ${e ? '' : 'autofocus'}></label>
      <div class="chips">${db.cats.map((c) =>
        `<label><input type="radio" name="cat" value="${esc(c.id)}" ${c.id === cat ? 'checked' : ''}><span>${esc(c.icon)} ${esc(c.name)}</span></label>`).join('')}</div>
      <div class="two">
        <label class="field"><span>التاريخ</span><input type="date" name="date" value="${date}" required></label>
        <label class="field"><span>وصف (اختياري)</span><input name="note" value="${esc(e?.note)}" placeholder="مثلًا: غدا"></label>
      </div>
      ${walletField(wSel, { label: 'اتدفع من' })}
      <button class="btn primary block">حفظ</button>
      ${e ? `<button type="button" class="btn danger block" style="margin-top:10px" data-act="delExpense" data-id="${e.id}">حذف المصروف</button>` : ''}
    </form>`;
  }

  function catsForm() {
    return `<form data-form="cats" autocomplete="off">
      <h2>التصنيفات والميزانية</h2>
      <p class="hint">حط ميزانية شهرية لأي تصنيف (أو سيبها 0). التطبيق هينبهك لما تقرب منها.</p>
      <div class="cat-edit muted" style="font-size:13px;border:0;padding-bottom:0"><span>رمز</span><span>الاسم</span><span>الميزانية</span><span></span></div>
      ${db.cats.map((c) => `<div class="cat-edit">
        <input class="ic" name="icon_${esc(c.id)}" value="${esc(c.icon)}" maxlength="4">
        <input name="name_${esc(c.id)}" value="${esc(c.name)}" required>
        <input name="budget_${esc(c.id)}" value="${c.budget || ''}" inputmode="decimal" placeholder="0">
        ${['inst', 'other'].includes(c.id) ? '<span></span>' : `<button type="button" class="del-btn" data-act="delCat" data-id="${esc(c.id)}" aria-label="حذف">🗑</button>`}
      </div>`).join('')}
      <button type="button" class="btn block" style="margin:12px 0" data-act="addCat">➕ تصنيف جديد</button>
      <button class="btn primary block">حفظ</button>
    </form>`;
  }
  function applyCatsForm(f) {
    const fd = new FormData(f);
    for (const c of db.cats) {
      const name = (fd.get('name_' + c.id) || '').trim();
      if (name) c.name = name;
      c.icon = (fd.get('icon_' + c.id) || '').trim() || '📦';
      const b = parseAmount(fd.get('budget_' + c.id));
      c.budget = b > 0 ? r2(b) : 0;
    }
  }

  // ===================== الإعدادات =====================
  function viewMore() {
    const s = db.settings;
    const lb = s.lastBackup ? `آخر نسخة: ${fDate(s.lastBackup)}` : 'معملتش نسخة لسه';
    const wb = walletBalances();
    return `<div class="card"><div class="card-title"><h3>💵 المحافظ</h3></div>
        <p class="muted" style="margin:0 0 6px;font-size:14px">الأولى في القائمة هي الأساسية: الأقساط اللي بتعلّم عليها بتتخصم منها.</p>
        <div class="rows">${db.wallets.map((w, i) => `<button class="setting" data-act="openWallet" data-id="${w.id}">
            <div>${esc(w.icon)} ${esc(w.name)} ${i === 0 ? '<small>⭐</small>' : ''}</div><div>${money(wb.get(w.id))} <span class="chev">‹</span></div></button>`).join('')}
          <button class="setting" data-act="newWallet"><div class="link">➕ ${db.wallets.length ? 'محفظة جديدة' : 'سجّل الفلوس اللي معاك'}</div><span class="chev">‹</span></button>
        </div></div>
      <div class="card"><div class="card-title"><h3>💾 النسخ الاحتياطي</h3></div>
        <p class="muted" style="margin:0 0 6px;font-size:14px">بياناتك متخزنة على الموبايل ده بس. احفظ نسخة على iCloud Drive أو ابعتها لنفسك كل فترة.</p>
        <div class="rows">
          <button class="setting" data-act="exportBackup"><div><div>حفظ نسخة احتياطية</div><div class="s">${lb}</div></div><span class="chev">‹</span></button>
          <button class="setting" data-act="importBackup"><div><div>استرجاع نسخة</div><div class="s">هيستبدل البيانات الحالية</div></div><span class="chev">‹</span></button>
          <button class="setting" data-act="exportCSV"><div><div>تصدير لـ Excel</div><div class="s">المصاريف والديون والأقساط (CSV)</div></div><span class="chev">‹</span></button>
        </div></div>
      <div class="card"><div class="card-title"><h3>🔒 القفل</h3></div><div class="rows">
        ${s.pin
          ? `<button class="setting" data-act="setPin"><div>تغيير الرقم السري</div><span class="chev">‹</span></button>
             <button class="setting" data-act="removePin"><div class="danger-t">إلغاء القفل</div><span class="chev">‹</span></button>`
          : `<button class="setting" data-act="setPin"><div><div>قفل برقم سري</div><div class="s">التطبيق يطلب رقم من 4 أرقام لما تفتحه</div></div><span class="chev">‹</span></button>`}
      </div></div>
      <div class="card"><div class="card-title"><h3>🎨 الشكل</h3></div>
        ${seg('theme', s.theme, [['auto', 'تلقائي'], ['light', 'فاتح'], ['dark', 'غامق']])}
        <div class="rows"><button class="setting" data-act="editCats"><div><div>التصنيفات والميزانية</div><div class="s">${db.cats.length} تصنيف</div></div><span class="chev">‹</span></button></div>
      </div>
      <div class="card"><div class="card-title"><h3>🔄 التحديث</h3></div><div class="rows">
        <button class="setting" data-act="checkUpdate"><div><div>${ui.updateReady ? '<b class="pos">فيه تحديث جاهز — دوس هنا</b>' : 'دوّر على تحديث'}</div>
          <div class="s">النسخة اللي عندك ${APP_VERSION} · محتاج نت</div></div><span class="chev">‹</span></button>
      </div></div>
      <div class="card"><div class="card-title"><h3>📊 بياناتك</h3></div>
        <div class="muted" style="font-size:14px">${db.wallets.length} محفظة · ${db.people.length} شخص · ${db.tx.length} حركة دين · ${db.plans.length} خطة أقساط · ${db.expenses.length} مصروف · ${db.moves.filter((m) => m.type === 'income').length} دخل</div>
        <button class="btn danger block" style="margin-top:12px" data-act="wipe">مسح كل البيانات</button>
      </div>
      <div class="foot">فلوسي ${APP_VERSION} · بيشتغل من غير نت<br>بياناتك على الموبايل ده بس، ومحدش يقدر يشوفها غيرك.</div>`;
  }

  function pinForm() {
    return `<form data-form="pin" autocomplete="off">
      <h2>${db.settings.pin ? 'تغيير الرقم السري' : 'رقم سري جديد'}</h2>
      ${db.settings.pin ? `<label class="field"><span>الرقم الحالي</span><input name="old" type="password" inputmode="numeric" maxlength="4" pattern="[0-9٠-٩]{4}" required></label>` : ''}
      <label class="field"><span>الرقم الجديد (4 أرقام)</span><input name="p1" type="password" inputmode="numeric" maxlength="4" pattern="[0-9٠-٩]{4}" required ${db.settings.pin ? '' : 'autofocus'}></label>
      <label class="field"><span>اكتبه تاني</span><input name="p2" type="password" inputmode="numeric" maxlength="4" pattern="[0-9٠-٩]{4}" required></label>
      <p class="hint">مهم: لو نسيت الرقم مش هتقدر تفتح التطبيق غير لو مسحت البيانات. خلي عندك نسخة احتياطية.</p>
      <button class="btn primary block">حفظ</button>
    </form>`;
  }

  // ===================== شاشات المحافظ =====================
  function walletSheet(wid) {
    const w = db.wallets.find((x) => x.id === wid);
    if (!w) return '';
    const bal = walletBalances().get(wid) || 0;
    const hist = walletHistory(wid);
    const isMain = db.wallets[0]?.id === wid;
    return `<div class="sheet-head"><div class="avatar big">${esc(w.icon)}</div><h2>${esc(w.name)}</h2>
        ${isMain ? '<span class="badge">الأساسية ⭐</span>' : ''}</div>
      <div class="bal-card ${bal < 0 ? 'neg' : 'pos'}"><div class="k">الرصيد دلوقتي</div>
        <div class="v ${bal < 0 ? 'neg' : 'pos'}">${money(bal, bal < 0 ? '−' : '')}</div></div>
      <div class="kind-grid">
        <button data-act="addIncome" data-wallet="${wid}" class="pos">💰 دخل<small class="muted">مرتب، شغل، أي فلوس دخلت</small></button>
        <button data-act="addExpense" data-wallet="${wid}" class="neg">🧾 مصروف<small class="muted">فلوس صرفتها</small></button>
        ${db.wallets.length > 1 ? `<button data-act="transfer" data-wallet="${wid}">⇄ تحويل<small class="muted">من المحفظة دي لغيرها</small></button>` : ''}
        <button data-act="adjust" data-wallet="${wid}">✎ تظبيط الرصيد<small class="muted">لو الرقم مش مطابق للي معاك</small></button>
      </div>
      <h3>الحركات (${hist.length})</h3>
      <div class="card" style="padding-block:4px"><div class="rows">
        ${hist.slice(0, 150).map((h) => `<button class="row" data-act="${h.act}" data-id="${h.id}" data-wallet="${wid}">
          <div class="grow"><div class="t">${esc(h.t)}</div><div class="s">${fDate(h.date)}</div></div>
          <div class="end ${h.amt < 0 ? 'neg' : 'pos'}">${money(h.amt, h.amt < 0 ? '−' : '+')}</div></button>`).join('')}
        <div class="row"><div class="grow"><div class="t">💼 رصيد البداية</div><div class="s">${w.created ? fDate(w.created) : ''}</div></div><div class="end">${money(w.opening || 0)}</div></div>
      </div></div>
      <div class="btn-row">
        <button class="btn" data-act="editWallet" data-id="${wid}">✏️ تعديل</button>
        ${isMain ? '' : `<button class="btn" data-act="makeMain" data-id="${wid}">⭐ خليها الأساسية</button>`}
      </div>
      <button class="btn danger block" style="margin-top:10px" data-act="delWallet" data-id="${wid}">حذف المحفظة</button>`;
  }

  function walletForm(id = '') {
    const w = id ? db.wallets.find((x) => x.id === id) : null;
    const first = !db.wallets.length;
    const icon = w?.icon || WALLET_ICONS[0];
    return `<form data-form="wallet" autocomplete="off">
      <h2>${w ? 'تعديل المحفظة' : first ? 'معاك كام دلوقتي؟' : 'محفظة جديدة'}</h2>
      ${first ? '<p class="hint" style="margin-top:-6px">ابدأ بالكاش اللي في جيبك. تقدر تضيف بعدين البنك أو فودافون كاش أو إنستاباي كمحافظ منفصلة.</p>' : ''}
      <input type="hidden" name="id" value="${esc(id)}">
      <label class="field"><span>اسمها</span><input name="name" required value="${esc(w?.name || (first ? 'كاش' : ''))}" placeholder="كاش، البنك، فودافون كاش…"></label>
      <div class="chips">${WALLET_ICONS.map((i) => `<label><input type="radio" name="icon" value="${i}" ${i === icon ? 'checked' : ''}><span style="font-size:20px">${i}</span></label>`).join('')}</div>
      ${w ? '' : `<label class="field amount"><span>فيها كام دلوقتي؟</span><input name="opening" inputmode="decimal" placeholder="0" autofocus></label>
        <p class="hint">من دلوقتي، أي مصروف أو دخل أو دين تسجّله هيتحسب من الرقم ده. اللي سجّلته قبل كده مش هيأثر عليه.</p>`}
      <button class="btn primary block">حفظ</button>
    </form>`;
  }

  function incomeForm(wid) {
    return `<form data-form="income" autocomplete="off">
      <h2>دخل جديد 💰</h2>
      <label class="field amount"><span>المبلغ</span><input name="amount" inputmode="decimal" placeholder="0" required autofocus></label>
      <label class="field"><span>منين؟</span><input name="note" list="incomeSrc" placeholder="مرتب، شغل إضافي، هدية…">
        <datalist id="incomeSrc">${[...new Set(['مرتب', 'شغل إضافي', 'عمولة', 'هدية', 'إيجار', ...db.moves.filter((m) => m.type === 'income' && m.note).map((m) => m.note)])].map((s) => `<option value="${esc(s)}">`).join('')}</datalist></label>
      <div class="two">
        <label class="field"><span>التاريخ</span><input type="date" name="date" value="${today()}" required></label>
        <div>${walletField(wid || undefined, { label: 'دخل في', none: false })}</div>
      </div>
      <button class="btn primary block">حفظ</button>
    </form>`;
  }

  function transferForm(wid) {
    const from = wid || mainWallet();
    const to = db.wallets.find((w) => w.id !== from)?.id;
    const opts = (sel) => db.wallets.map((w) => `<option value="${w.id}" ${w.id === sel ? 'selected' : ''}>${esc(w.icon)} ${esc(w.name)}</option>`).join('');
    return `<form data-form="transfer" autocomplete="off">
      <h2>تحويل بين المحافظ ⇄</h2>
      <p class="hint" style="margin-top:-6px">مثلًا: سحبت من البنك كاش، أو شحنت فودافون كاش.</p>
      <div class="two">
        <label class="field"><span>من</span><select name="from">${opts(from)}</select></label>
        <label class="field"><span>إلى</span><select name="to">${opts(to)}</select></label>
      </div>
      <label class="field amount"><span>المبلغ</span><input name="amount" inputmode="decimal" placeholder="0" required></label>
      <label class="field"><span>التاريخ</span><input type="date" name="date" value="${today()}" required></label>
      <button class="btn primary block">حفظ</button>
    </form>`;
  }

  function adjustForm(wid) {
    const w = db.wallets.find((x) => x.id === wid);
    const bal = walletBalances().get(wid) || 0;
    return `<form data-form="adjust" autocomplete="off">
      <h2>تظبيط رصيد ${esc(w.icon)} ${esc(w.name)}</h2>
      <p class="hint" style="margin-top:-6px">عدّ الفلوس اللي معاك فعلًا واكتب الرقم. الفرق هيتسجل كـ«تعديل رصيد».</p>
      <input type="hidden" name="wallet" value="${wid}">
      <label class="field amount"><span>معاك كام فعلًا؟</span><input name="actual" inputmode="decimal" value="${bal}" required autofocus></label>
      <label class="field"><span>سبب (اختياري)</span><input name="note" placeholder="مثلًا: مصاريف صغيرة نسيت أسجّلها"></label>
      <button class="btn primary block">حفظ</button>
    </form>`;
  }

  // بعد حفظ فورم: لو كان مفتوح من شاشة محفظة نرجعلها
  function finishForm() {
    const back = sheetCtx?.back;
    if (back && db.wallets.some((w) => w.id === back)) openSheet(walletSheet(back), { type: 'wallet', id: back });
    else closeSheet();
  }
  const fromWallet = (d) => (d.wallet ? { back: d.wallet } : null);

  const VIEWS = { home: viewHome, debts: viewDebts, plans: viewPlans, expenses: viewExpenses, more: viewMore };

  // ===================== القفل =====================
  const digits = (s) => String(s).replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
  async function hashPin(pin) {
    const s = 'flousy|' + digits(pin);
    if (window.crypto && crypto.subtle) {
      const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
      return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
    }
    let h = 2166136261;
    for (const ch of s) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
    return 'f' + (h >>> 0).toString(16);
  }
  let lockBuf = '';
  const renderDots = () => document.querySelectorAll('#lockDots i').forEach((d, i) => d.classList.toggle('f', i < lockBuf.length));
  function showLock() { if (!db.settings.pin) return; lockBuf = ''; renderDots(); $('#lock').hidden = false; }

  let hiddenAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hiddenAt = Date.now(); if (db.settings.pin) document.body.classList.add('privacy'); }
    else {
      document.body.classList.remove('privacy');
      if (db.settings.pin && hiddenAt && Date.now() - hiddenAt > 60000) showLock();
      quietCheck();
    }
  });

  // ===================== التصدير والاستيراد =====================
  async function shareOrDownload(files) {
    if (navigator.canShare && navigator.share) {
      try {
        if (navigator.canShare({ files })) { await navigator.share({ files }); return true; }
      } catch (e) {
        if (e && e.name === 'AbortError') return false;
      }
    }
    for (const f of files) {
      const url = URL.createObjectURL(f);
      const a = document.createElement('a');
      a.href = url; a.download = f.name; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    }
    return true;
  }
  const csv = (rows) => '﻿' + rows.map((r) => r.map((v) => {
    v = String(v ?? '');
    return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
  }).join(',')).join('\r\n');

  // ===================== الأكشنز =====================
  const findPerson = (id) => db.people.find((x) => x.id === id);
  const findPlan = (id) => db.plans.find((x) => x.id === id);

  function afterChange() {
    save();
    render();
    if (sheetCtx?.type === 'person') refreshSheet(personSheet(sheetCtx.id));
    if (sheetCtx?.type === 'plan') refreshSheet(planSheet(sheetCtx.id));
    if (sheetCtx?.type === 'wallet') refreshSheet(walletSheet(sheetCtx.id));
  }

  const ACT = {
    tab: (d) => { ui.tab = d.tab; render(); window.scrollTo(0, 0); },
    topAction: () => ({ debts: ACT.addTx, plans: ACT.addPlan, expenses: ACT.addExpense })[ui.tab]?.({}),
    seg: (d) => {
      if (d.name === 'theme') { db.settings.theme = d.v; applyTheme(); save(); }
      else ui[d.name] = d.v;
      render();
    },
    closeSheet: () => closeSheet(),
    checkUpdate: () => checkUpdate(),
    applyUpdate: () => applyUpdate(),
    hideInstall: () => { db.settings.hideInstall = true; save(); render(); },
    goDebts: (d) => { ui.tab = 'debts'; ui.debtFilter = d.f; render(); window.scrollTo(0, 0); },
    goPlans: (d) => { ui.tab = 'plans'; ui.planDir = d.dir; render(); window.scrollTo(0, 0); },
    month: (d) => { ui.month = shiftMonth(ui.month, Number(d.d)); render(); },

    // ديون
    addTx: (d) => {
      openSheet(txForm({ pid: d.pid || '', kind: d.kind || 'lend' }), d.pid ? { type: 'txFromPerson', id: d.pid } : null);
      const f = $('form[data-form="tx"]'); if (f) updateTxForm(f, false);
    },
    editTx: (d) => {
      const t = db.tx.find((x) => x.id === d.id); if (!t) return;
      openSheet(txForm({ id: t.id }), { type: 'txEdit', id: t.pid });
      updateTxForm($('form[data-form="tx"]'), false);
    },
    newPerson: () => openSheet(personForm()),
    openPerson: (d) => openSheet(personSheet(d.id), { type: 'person', id: d.id }),
    editPerson: (d) => openSheet(personForm(d.id), { type: 'editPerson', id: d.id }),
    delTx: (d) => {
      const t = db.tx.find((x) => x.id === d.id);
      if (!t || !confirm(`تمسح الحركة دي؟\n${TX_KINDS[t.kind].label} ${moneyTxt(t.amount)} — ${fDate(t.date)}`)) return;
      db.tx = db.tx.filter((x) => x.id !== d.id);
      if (sheetCtx?.type === 'txEdit') { save(); render(); openSheet(personSheet(t.pid), { type: 'person', id: t.pid }); }
      else afterChange();
      toast('اتمسحت');
    },
    delPerson: (d) => {
      const p = findPerson(d.id);
      if (!p || !confirm(`تمسح ${p.name} وكل الحركات بتاعته؟ مش هينفع ترجّعها.`)) return;
      db.people = db.people.filter((x) => x.id !== d.id);
      db.tx = db.tx.filter((x) => x.pid !== d.id);
      save(); closeSheet(); render(); toast('اتمسح');
    },
    sharePerson: async (d) => {
      const p = findPerson(d.id); if (!p) return;
      const b = balances().get(p.id) || 0;
      const txs = db.tx.filter((t) => t.pid === p.id).sort((a, b2) => a.date.localeCompare(b2.date));
      const lines = [`كشف حساب: ${p.name}`, `بتاريخ ${fDate(today())}`, ''];
      for (const t of txs) lines.push(`${fDate(t.date)} — ${TX_KINDS[t.kind].label}: ${moneyTxt(t.amount)}${t.note ? ' (' + t.note + ')' : ''}`);
      lines.push('', b === 0 ? 'الحساب خالص ✅' : b > 0 ? `الباقي عليك: ${moneyTxt(b)}` : `الباقي ليك: ${moneyTxt(b)}`);
      const text = lines.join('\n');
      try {
        if (navigator.share) await navigator.share({ text });
        else { await navigator.clipboard.writeText(text); toast('اتنسخ — الصقه في واتساب'); }
      } catch (e) { /* اتلغى */ }
    },

    // أقساط
    addPlan: () => {
      openSheet(planForm(), { type: 'planForm' });
      updatePlanPreview($('form[data-form="plan"]'));
    },
    openPlan: (d) => openSheet(planSheet(d.id), { type: 'plan', id: d.id }),
    editPlan: (d) => {
      const p = findPlan(d.id); if (!p) return;
      const t = prompt('الاسم الجديد:', p.title);
      if (t && t.trim()) { p.title = t.trim(); afterChange(); }
    },
    delPlan: (d) => {
      const p = findPlan(d.id);
      if (!p || !confirm(`تمسح «${p.title}» وجدول الأقساط بتاعه؟\n(المصاريف اللي اتسجلت منه هتفضل موجودة)`)) return;
      db.plans = db.plans.filter((x) => x.id !== d.id);
      save(); closeSheet(); render(); toast('اتمسح');
    },
    toggleItem: (d) => {
      const p = findPlan(d.id); if (!p) return;
      const i = Number(d.i), it = p.items[i]; if (!it) return;
      if (!it.paid) {
        it.paid = today();
        const w = mainWallet();
        if (p.dir === 'out' && p.toExpense) {
          const e = { id: uid(), amount: it.amount, cat: 'inst', date: today(), note: `${p.title} — قسط ${i + 1}/${p.items.length}`, plan: p.id, wallet: w, created: Date.now() };
          db.expenses.push(e); it.expId = e.id;
        } else if (w) it.wallet = w;
        toast(p.dir === 'in' ? 'اتسجل إنه اتقبض ✓' : 'اتسجل إنه اتدفع ✓');
      } else {
        if (!confirm(`تلغي تسجيل القسط ${i + 1} إنه ${p.dir === 'in' ? 'اتقبض' : 'اتدفع'}؟`)) return;
        it.paid = null;
        delete it.wallet;
        if (it.expId) { db.expenses = db.expenses.filter((e) => e.id !== it.expId); delete it.expId; }
      }
      afterChange();
    },

    // مصاريف
    addExpense: (d = {}) => openSheet(expenseForm('', d.wallet), fromWallet(d)),
    editExpense: (d) => openSheet(expenseForm(d.id), fromWallet(d)),
    delExpense: (d) => {
      if (!confirm('تمسح المصروف ده؟')) return;
      db.expenses = db.expenses.filter((x) => x.id !== d.id);
      save(); render(); finishForm(); toast('اتمسح');
    },

    // المحافظ
    newWallet: () => openSheet(walletForm()),
    openWallet: (d) => openSheet(walletSheet(d.id), { type: 'wallet', id: d.id }),
    editWallet: (d) => openSheet(walletForm(d.id), { back: d.id }),
    addIncome: (d = {}) => {
      if (!db.wallets.length) { openSheet(walletForm()); toast('سجّل الفلوس اللي معاك الأول'); return; }
      openSheet(incomeForm(d.wallet), fromWallet(d));
    },
    transfer: (d) => openSheet(transferForm(d.wallet), fromWallet(d)),
    adjust: (d) => openSheet(adjustForm(d.wallet), fromWallet(d)),
    makeMain: (d) => {
      const i = db.wallets.findIndex((w) => w.id === d.id); if (i < 1) return;
      db.wallets.unshift(...db.wallets.splice(i, 1));
      afterChange(); toast('بقت الأساسية ⭐ — الأقساط والمصاريف الجديدة هتتخصم منها');
    },
    delWallet: (d) => {
      const w = db.wallets.find((x) => x.id === d.id); if (!w) return;
      if (!confirm(`تمسح محفظة «${w.name}»؟\nرصيدها هيختفي من «معايا»، بس المصاريف والديون نفسها هتفضل متسجلة.`)) return;
      db.wallets = db.wallets.filter((x) => x.id !== d.id);
      db.moves = db.moves.filter((m) => !(m.type !== 'transfer' && m.wallet === d.id));
      save(); closeSheet(); render(); toast('اتمسحت');
    },
    delMove: (d) => {
      const m = db.moves.find((x) => x.id === d.id); if (!m) return;
      const what = m.type === 'income' ? `دخل ${moneyTxt(m.amount)}${m.note ? ' (' + m.note + ')' : ''}`
        : m.type === 'transfer' ? `تحويل ${moneyTxt(m.amount)} من ${walletName(m.wallet)} لـ ${walletName(m.to)}`
        : `تعديل رصيد ${m.amount < 0 ? '−' : '+'}${moneyTxt(m.amount)}`;
      if (!confirm(`تمسح الحركة دي؟\n${what} — ${fDate(m.date)}`)) return;
      db.moves = db.moves.filter((x) => x.id !== d.id);
      afterChange(); toast('اتمسحت');
    },
    editCats: () => openSheet(catsForm()),
    addCat: () => {
      const f = $('form[data-form="cats"]');
      if (f) applyCatsForm(f);
      db.cats.splice(db.cats.length - 2, 0, { id: uid(), icon: '🏷️', name: 'تصنيف جديد', budget: 0 });
      save(); refreshSheet(catsForm());
      const inputs = document.querySelectorAll('form[data-form="cats"] .cat-edit');
      const row = inputs[inputs.length - 3];
      if (row) { const n = row.querySelectorAll('input')[1]; n.focus(); n.select(); }
    },
    delCat: (d) => {
      const c = db.cats.find((x) => x.id === d.id); if (!c) return;
      const n = db.expenses.filter((e) => e.cat === c.id).length;
      if (!confirm(`تمسح تصنيف «${c.name}»؟${n ? `\n${n} مصروف هيتنقلوا لـ «أخرى».` : ''}`)) return;
      const f = $('form[data-form="cats"]'); if (f) applyCatsForm(f);
      db.expenses.forEach((e) => { if (e.cat === c.id) e.cat = 'other'; });
      db.cats = db.cats.filter((x) => x.id !== c.id);
      save(); refreshSheet(catsForm()); render();
    },

    // إعدادات
    exportBackup: async () => {
      const data = JSON.stringify({ app: 'flousy', version: APP_VERSION, exported: new Date().toISOString(), data: db });
      const file = new File([data], `flousy-backup-${today()}.json`, { type: 'application/json' });
      const ok = await shareOrDownload([file]);
      if (ok) { db.settings.lastBackup = today(); save(); render(); toast('النسخة جاهزة — احفظها في Files أو iCloud'); }
    },
    importBackup: () => $('#importFile').click(),
    exportCSV: async () => {
      const cm = catMap();
      const wn = (id) => (id ? db.wallets.find((w) => w.id === id)?.name || '' : '');
      const exp = [['التاريخ', 'التصنيف', 'المبلغ', 'الوصف', 'اتدفع من']].concat(
        [...db.expenses].sort((a, b) => a.date.localeCompare(b.date)).map((e) => [e.date, cm.get(e.cat)?.name || 'غير مصنف', e.amount, e.note || '', wn(e.wallet)]));
      const MT = { income: 'دخل', transfer: 'تحويل', adjust: 'تعديل رصيد' };
      const moves = [['التاريخ', 'النوع', 'المبلغ', 'المحفظة', 'إلى', 'ملاحظة']].concat(
        [...db.moves].sort((a, b) => a.date.localeCompare(b.date)).map((m) => [m.date, MT[m.type], m.amount, wn(m.wallet), wn(m.to), m.note || '']));
      const wb = walletBalances();
      moves.push([], ['المحفظة', 'الرصيد الحالي']);
      for (const w of db.wallets) moves.push([w.name, wb.get(w.id)]);
      const bal = balances();
      const debts = [['الشخص', 'التاريخ', 'النوع', 'المبلغ', 'التأثير', 'ملاحظة']];
      for (const p of db.people) {
        for (const t of db.tx.filter((x) => x.pid === p.id).sort((a, b) => a.date.localeCompare(b.date))) {
          debts.push([p.name, t.date, TX_KINDS[t.kind].label, t.amount, TX_KINDS[t.kind].sign * t.amount, t.note || '']);
        }
        const b = bal.get(p.id) || 0;
        debts.push([p.name, '', 'الرصيد', Math.abs(b), b, b > 0 ? 'ليّا' : b < 0 ? 'عليّا' : 'خالص'], []);
      }
      const plans = [['القسط', 'الجهة', 'النوع', 'رقم القسط', 'الميعاد', 'المبلغ', 'الحالة', 'تاريخ الدفع']];
      for (const p of db.plans) p.items.forEach((it, i) => plans.push([p.title, p.party || '', p.dir === 'in' ? 'ليّا' : 'عليّا', i + 1, it.due, it.amount, it.paid ? 'اتدفع' : 'لسه', it.paid || '']));
      const mk = (name, rows) => new File([csv(rows)], name, { type: 'text/csv' });
      await shareOrDownload([mk(`flousy-expenses-${today()}.csv`, exp), mk(`flousy-income-wallets-${today()}.csv`, moves),mk(`flousy-debts-${today()}.csv`, debts), mk(`flousy-installments-${today()}.csv`, plans)]);
    },
    setPin: () => openSheet(pinForm()),
    removePin: async () => {
      const old = prompt('اكتب الرقم السري الحالي:');
      if (old == null) return;
      if ((await hashPin(old.trim())) !== db.settings.pin) return toast('الرقم غلط', true);
      db.settings.pin = null; save(); render(); toast('القفل اتلغى');
    },
    wipe: () => {
      if (!confirm('هتمسح كل الديون والأقساط والمصاريف من الموبايل ده. متأكد؟')) return;
      if (!confirm('آخر تأكيد: مفيش رجوع في الخطوة دي إلا لو عندك نسخة احتياطية. أمسح؟')) return;
      db = freshDB(); save(); applyTheme(); ui.tab = 'home'; render(); toast('اتمسح كل حاجة');
    },

    // شاشة القفل
    lockKey: async (d) => {
      if (d.k === 'del') lockBuf = lockBuf.slice(0, -1);
      else if (lockBuf.length < 4) lockBuf += d.k;
      renderDots();
      if (lockBuf.length === 4) {
        const ok = (await hashPin(lockBuf)) === db.settings.pin;
        if (ok) { $('#lock').hidden = true; lockBuf = ''; renderDots(); }
        else {
          const dots = $('#lockDots'); dots.classList.add('shake');
          if (navigator.vibrate) navigator.vibrate(200);
          setTimeout(() => { dots.classList.remove('shake'); lockBuf = ''; renderDots(); }, 400);
        }
      }
    },
    forgotPin: () => {
      if (!confirm('مفيش طريقة تفتح من غير الرقم السري إلا إنك تمسح كل البيانات من الموبايل ده، وبعدين ترجّع نسخة احتياطية لو عندك.\n\nتمسح البيانات؟')) return;
      if (!confirm('متأكد؟ كل الديون والأقساط والمصاريف هتتمسح.')) return;
      db = freshDB(); save(); applyTheme(); $('#lock').hidden = true; ui.tab = 'home'; render();
    },
  };

  // ===================== الفورمز =====================
  const FORMS = {
    tx(f, fd) {
      const amount = parseAmount(fd.get('amount'));
      if (!(amount > 0)) return toast('اكتب مبلغ صحيح', true);
      let pid = fd.get('pid');
      if (!pid) {
        const name = (fd.get('name') || '').trim();
        if (!name) return toast('اكتب الاسم', true);
        let p = db.people.find((x) => x.name.trim() === name);
        if (!p) { p = { id: uid(), name, phone: '', note: '', created: Date.now() }; db.people.push(p); }
        pid = p.id;
      }
      const data = { kind: fd.get('kind'), amount: r2(amount), date: fd.get('date') || today(), note: (fd.get('note') || '').trim(), wallet: fd.get('wallet') || null };
      const id = fd.get('id');
      const old = id && db.tx.find((x) => x.id === id);
      if (old) Object.assign(old, data);
      else db.tx.push({ id: uid(), pid, ...data, created: Date.now() });
      save(); render();
      openSheet(personSheet(pid), { type: 'person', id: pid });
      toast(old ? 'اتعدلت ✓' : 'اتسجلت ✓');
    },
    person(f, fd) {
      const name = (fd.get('name') || '').trim();
      if (!name) return toast('اكتب الاسم', true);
      const id = fd.get('id');
      const data = { name, phone: (fd.get('phone') || '').trim(), note: (fd.get('note') || '').trim() };
      let p;
      if (id) { p = findPerson(id); Object.assign(p, data); }
      else { p = { id: uid(), ...data, created: Date.now() }; db.people.push(p); }
      save(); render();
      openSheet(personSheet(p.id), { type: 'person', id: p.id });
    },
    plan(f, fd) {
      const amount = parseAmount(fd.get('amount'));
      const count = parseInt(parseAmount(fd.get('count')), 10);
      const down = parseAmount(fd.get('down')) || 0;
      const already = parseInt(parseAmount(fd.get('already')), 10) || 0;
      if (!(amount > 0)) return toast('اكتب قيمة القسط', true);
      if (!(count > 0 && count <= 600)) return toast('عدد الأقساط لازم يكون من 1 لـ 600', true);
      if (already < 0 || already > count) return toast('عدد الأقساط المدفوعة أكبر من العدد الكلي', true);
      const freq = fd.get('freq'), start = fd.get('start') || today(), dir = fd.get('dir');
      const items = Array.from({ length: count }, (_, i) => {
        const due = FREQS[freq].step(start, i);
        return { due, amount: r2(amount), paid: i < already ? due : null };
      });
      const p = {
        id: uid(), title: (fd.get('title') || '').trim(), party: (fd.get('party') || '').trim(), dir, freq,
        down: r2(down), downWallet: down > 0 ? (fd.get('wallet') || null) : null,
        start, note: (fd.get('note') || '').trim(), toExpense: dir === 'out' && fd.get('toExpense') === 'on',
        items, created: Date.now(),
      };
      db.plans.push(p); ui.planDir = dir;
      save(); render();
      openSheet(planSheet(p.id), { type: 'plan', id: p.id });
      toast('الجدول اتعمل ✓');
    },
    expense(f, fd) {
      const amount = parseAmount(fd.get('amount'));
      if (!(amount > 0)) return toast('اكتب مبلغ صحيح', true);
      const id = fd.get('id');
      const data = { amount: r2(amount), cat: fd.get('cat') || 'other', date: fd.get('date') || today(), note: (fd.get('note') || '').trim() };
      if (db.wallets.length) data.wallet = fd.get('wallet') || null;
      if (id) Object.assign(db.expenses.find((x) => x.id === id), data);
      else db.expenses.push({ id: uid(), ...data, created: Date.now() });
      db.settings.lastCat = data.cat;
      if (ui.tab === 'expenses') ui.month = data.date.slice(0, 7);
      save(); render(); finishForm();
      toast(id ? 'اتعدل ✓' : 'اتسجل ✓');
    },
    cats(f) {
      applyCatsForm(f); save(); closeSheet(); render(); toast('اتحفظ ✓');
    },
    wallet(f, fd) {
      const name = (fd.get('name') || '').trim();
      if (!name) return toast('اكتب اسم المحفظة', true);
      const id = fd.get('id');
      if (id) {
        Object.assign(db.wallets.find((w) => w.id === id), { name, icon: fd.get('icon') || '💵' });
        save(); render(); finishForm(); return;
      }
      const raw = fd.get('opening');
      const opening = raw && String(raw).trim() ? parseAmount(raw) : 0;
      if (Number.isNaN(opening)) return toast('اكتب رقم صحيح', true);
      db.wallets.push({ id: uid(), name, icon: fd.get('icon') || '💵', opening: r2(opening), created: today() });
      save(); render(); closeSheet(); toast('اتسجل ✓ — من دلوقتي كل حاجة هتتحسب منه');
    },
    income(f, fd) {
      const amount = parseAmount(fd.get('amount'));
      if (!(amount > 0)) return toast('اكتب مبلغ صحيح', true);
      db.moves.push({ id: uid(), type: 'income', wallet: fd.get('wallet') || mainWallet(), amount: r2(amount), date: fd.get('date') || today(), note: (fd.get('note') || '').trim(), created: Date.now() });
      save(); render(); finishForm(); toast('اتسجل ✓');
    },
    transfer(f, fd) {
      const amount = parseAmount(fd.get('amount'));
      if (!(amount > 0)) return toast('اكتب مبلغ صحيح', true);
      if (fd.get('from') === fd.get('to')) return toast('اختار محفظتين مختلفين', true);
      db.moves.push({ id: uid(), type: 'transfer', wallet: fd.get('from'), to: fd.get('to'), amount: r2(amount), date: fd.get('date') || today(), note: '', created: Date.now() });
      save(); render(); finishForm(); toast('اتحوّل ✓');
    },
    adjust(f, fd) {
      const actual = parseAmount(fd.get('actual'));
      if (Number.isNaN(actual)) return toast('اكتب رقم صحيح', true);
      const wid = fd.get('wallet');
      const delta = r2(actual - (walletBalances().get(wid) || 0));
      if (delta === 0) { finishForm(); return toast('الرصيد مظبوط أصلًا 👌'); }
      db.moves.push({ id: uid(), type: 'adjust', wallet: wid, amount: delta, date: today(), note: (fd.get('note') || '').trim(), created: Date.now() });
      save(); render(); finishForm(); toast('الرصيد اتظبط ✓');
    },
    async pin(f, fd) {
      if (db.settings.pin && (await hashPin(fd.get('old'))) !== db.settings.pin) return toast('الرقم الحالي غلط', true);
      const p1 = digits(fd.get('p1')), p2 = digits(fd.get('p2'));
      if (!/^\d{4}$/.test(p1)) return toast('الرقم لازم يكون 4 أرقام', true);
      if (p1 !== p2) return toast('الرقمين مش زي بعض', true);
      db.settings.pin = await hashPin(p1);
      save(); closeSheet(); render(); toast('القفل اتفعّل 🔒');
    },
  };

  // ===================== ربط الأحداث =====================
  document.addEventListener('click', (e) => {
    const w = $('#sheet');
    if (e.target === w) { closeSheet(); return; }
    const el = e.target.closest('[data-act]');
    if (!el) return;
    const fn = ACT[el.dataset.act];
    if (fn) { e.preventDefault(); fn(el.dataset, el, e); }
  });
  document.addEventListener('submit', (e) => {
    const f = e.target.closest('form[data-form]');
    if (!f) return;
    e.preventDefault();
    FORMS[f.dataset.form]?.(f, new FormData(f));
  });
  document.addEventListener('input', (e) => {
    if (e.target.id === 'peopleSearch') { ui.search = e.target.value; $('#peopleList').innerHTML = peopleListHTML(); }
    const pf = e.target.closest('form[data-form="plan"]');
    if (pf) updatePlanPreview(pf);
    const tf = e.target.closest('form[data-form="tx"]');
    if (tf) updateTxForm(tf, false);
  });
  document.addEventListener('change', (e) => {
    const pf = e.target.closest('form[data-form="plan"]');
    if (pf) updatePlanPreview(pf);
    const tf = e.target.closest('form[data-form="tx"]');
    if (tf) {
      if (e.target.name === 'wallet') e.target.dataset.touched = '1';
      updateTxForm(tf, e.target.name === 'kind');
    }
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#sheet').hidden) closeSheet(); });

  $('#importFile').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const json = JSON.parse(await file.text());
      const data = json && json.app === 'flousy' ? json.data : json;
      if (!data || !Array.isArray(data.people) || !Array.isArray(data.expenses)) throw new Error('bad');
      const when = json.exported ? fDate(json.exported.slice(0, 10)) : 'غير معروف';
      if (!confirm(`النسخة دي من ${when} وفيها:\n${data.people.length} شخص · ${(data.plans || []).length} أقساط · ${data.expenses.length} مصروف\n\nهتستبدل كل البيانات الحالية. تكمل؟`)) return;
      // القفل بيفضل زي ما هو على الجهاز ده، مش اللي جاي من النسخة
      const keepPin = db.settings.pin;
      db = normalize(data);
      db.settings.pin = keepPin;
      save(); applyTheme(); render(); toast('البيانات رجعت ✓');
    } catch (err) {
      toast('الملف ده مش نسخة احتياطية من فلوسي', true);
    }
  });

  // ===================== التحديث =====================
  let swReg = null, reloading = false, lastCheck = 0;
  const hadController = 'serviceWorker' in navigator && !!navigator.serviceWorker.controller;
  function markUpdateReady() { if (!ui.updateReady) { ui.updateReady = true; render(); } }
  function watchWorker(w) {
    if (!w) return;
    const chk = () => { if (w.state === 'installed' && navigator.serviceWorker.controller) markUpdateReady(); };
    chk(); w.addEventListener('statechange', chk);
  }
  async function setupSW() {
    if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;
    try { swReg = await navigator.serviceWorker.register('sw.js'); } catch (e) { return; }
    if (swReg.waiting && navigator.serviceWorker.controller) markUpdateReady();
    swReg.addEventListener('updatefound', () => watchWorker(swReg.installing));
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || reloading) return; // أول تثبيت مش محتاج ريلود
      reloading = true; location.reload();
    });
    quietCheck();
  }
  function quietCheck() {
    if (!swReg || !navigator.onLine || Date.now() - lastCheck < 10 * 60000) return;
    lastCheck = Date.now();
    swReg.update().catch(() => {});
  }
  function applyUpdate() {
    const w = swReg?.waiting;
    if (!w) { location.reload(); return; }
    toast('بيتحدّث…');
    w.postMessage({ type: 'SKIP_WAITING' });
    setTimeout(() => { if (!reloading) location.reload(); }, 4000);
  }
  async function checkUpdate() {
    if (!swReg) return toast('التحديث بيشتغل من التطبيق المتثبت بس', true);
    if (swReg.waiting) return applyUpdate();
    if (!navigator.onLine) return toast('محتاج نت عشان تدوّر على تحديث', true);
    toast('بدوّر على تحديث…');
    lastCheck = Date.now();
    try { await swReg.update(); } catch (e) { return toast('مقدرتش أوصل للموقع، جرّب تاني', true); }
    const w = swReg.installing || swReg.waiting;
    if (!w) return toast(`عندك آخر نسخة ✓ (${APP_VERSION})`);
    if (w.state === 'installed') return applyUpdate();
    toast('بينزّل التحديث…');
    w.addEventListener('statechange', () => {
      if (w.state === 'installed') applyUpdate();
      else if (w.state === 'redundant') toast('التحديث منزلش، جرّب تاني', true);
    });
  }

  function applyTheme() {
    const t = db.settings.theme;
    if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t;
    else delete document.documentElement.dataset.theme;
  }

  // ===================== التشغيل =====================
  applyTheme();
  render();
  showLock();
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  window.addEventListener('load', setupSW);
})();
