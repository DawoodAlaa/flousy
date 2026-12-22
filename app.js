/* فلوسي — ديون، أقساط، ومصاريف. كل البيانات محفوظة على الجهاز بس. */
'use strict';
(() => {
  const KEY = 'flousy-data-v1';
  const APP_VERSION = '2.0';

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

  // التواريخ بالأرقام بس (18/12) — من غير أسماء الشهور الميلادية
  const LOC = 'ar-EG-u-nu-latn';
  const WEEKDAYS = ['الأحد', 'الاتنين', 'التلات', 'الأربع', 'الخميس', 'الجمعة', 'السبت'];
  const thisYear = () => today().slice(0, 4);
  function fDate(iso) {
    const [y, m, d] = iso.split('-').map(Number);
    return `${d}/${m}${String(y) === thisYear() ? '' : '/' + y}`;
  }
  const fDay = (iso) => `${WEEKDAYS[parseISO(iso).getDay()]} ${fDate(iso)}`;
  function fMonth(ym) {
    const [y, m] = ym.split('-').map(Number);
    return `شهر ${m}${String(y) === thisYear() ? '' : ' / ' + y}`;
  }
  const fMonthFull = (ym) => { const [y, m] = ym.split('-').map(Number); return `شهر ${m} / ${y}`; };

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

  // اختيار التاريخ من غير كالندر: النهارده / امبارح / يوم تاني (يوم / شهر / سنة بالأرقام)
  function dateField(name, value = today(), label = 'إمتى؟') {
    const t = today(), y = addDays(t, -1);
    const custom = value !== t && value !== y;
    const [yy, mm, dd] = value.split('-').map(Number);
    return `<div class="field datef"><span>${label}</span>
      <input type="hidden" name="${name}" value="${value}">
      <div class="seg dseg">
        <button type="button" data-act="pickDate" data-v="${t}" class="${value === t ? 'on' : ''}">النهارده</button>
        <button type="button" data-act="pickDate" data-v="${y}" class="${value === y ? 'on' : ''}">امبارح</button>
        <button type="button" data-act="pickDate" data-v="custom" class="${custom ? 'on' : ''}">يوم تاني</button>
      </div>
      <div class="dparts" ${custom ? '' : 'hidden'}>
        <label><input data-part="d" inputmode="numeric" maxlength="2" value="${dd}"><small>يوم</small></label><b>/</b>
        <label><input data-part="m" inputmode="numeric" maxlength="2" value="${mm}"><small>شهر</small></label><b>/</b>
        <label><input data-part="y" inputmode="numeric" maxlength="4" value="${yy}"><small>سنة</small></label>
      </div></div>`;
  }
  function readDateParts(wrap) {
    const g = (p) => parseInt(String(wrap.querySelector(`[data-part="${p}"]`).value).replace(/[٠-٩]/g, (c) => '٠١٢٣٤٥٦٧٨٩'.indexOf(c)), 10);
    const d = g('d'), m = g('m'), y = g('y');
    if (!(m >= 1 && m <= 12) || !(d >= 1 && d <= 31) || !(y >= 2000 && y <= 2100)) return null;
    if (d > new Date(y, m, 0).getDate()) return null;
    return `${y}-${pad(m)}-${pad(d)}`;
  }
  // نفس اليوم في كل شهر (31 في الشهر القصير = آخر يوم، وبعدها يرجع 31)
  const withDay = (iso, day) => {
    if (!day) return iso;
    const [y, m] = iso.split('-').map(Number);
    return `${y}-${pad(m)}-${pad(Math.min(day, new Date(y, m, 0).getDate()))}`;
  };

  // «يوم كام في الشهر» + «الشهر ده / الشهر الجاي» → أول ميعاد
  function dayField(day, first = 'this', label = 'يوم كام في الشهر؟') {
    return `<div class="two">
      <label class="field"><span>${label}</span><input name="day" inputmode="numeric" maxlength="2" required value="${day}" placeholder="1"></label>
      <div class="field"><span>أول مرة</span><div class="seg dseg">
        <label><input type="radio" name="first" value="this" ${first === 'this' ? 'checked' : ''}><span>الشهر ده</span></label>
        <label><input type="radio" name="first" value="next" ${first === 'next' ? 'checked' : ''}><span>الجاي</span></label>
      </div></div></div>`;
  }
  function firstDate(day, first) {
    const t = today();
    const [y, m] = t.split('-').map(Number);
    const d = Math.max(1, Math.min(31, parseInt(day, 10) || 1));
    const base = `${y}-${pad(m)}-01`;
    const at = (iso) => { const [yy, mm] = iso.split('-').map(Number); return `${yy}-${pad(mm)}-${pad(Math.min(d, new Date(yy, mm, 0).getDate()))}`; };
    return first === 'next' ? at(addMonths(base, 1)) : at(base);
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
    ['edu', '🎓', 'تعليم'], ['gifts', '🎁', 'هدايا ومناسبات'], ['subs', '🔁', 'اشتراكات'], ['charity', '🤲', 'صدقة'],
    ['invest', '📈', 'استثمار'], ['inst', '💳', 'أقساط'], ['other', '📦', 'أخرى'],
  ];

  function freshDB() {
    return {
      v: 1,
      people: [], tx: [], plans: [], expenses: [], wallets: [], moves: [], subs: [], goals: [], quick: [],
      cats: DEFAULT_CATS.map(([id, icon, name]) => ({ id, icon, name, budget: 0 })),
      settings: { pin: null, theme: 'auto', lastBackup: null, hideInstall: false, m2: true, m3: true },
    };
  }
  function normalize(d) {
    const f = freshDB();
    if (!d || typeof d !== 'object') return f;
    const o = { ...f, ...d, settings: { ...f.settings, ...(d.settings || {}) } };
    for (const k of ['people', 'tx', 'plans', 'expenses', 'cats', 'wallets', 'moves', 'subs', 'goals', 'quick']) if (!Array.isArray(o[k])) o[k] = f[k];
    for (const id of ['inst', 'other']) {
      if (!o.cats.some((c) => c.id === id)) o.cats.push(f.cats.find((c) => c.id === id));
    }
    // ترقية: تصنيفات الاشتراكات والصدقة والاستثمار (مرة واحدة بس)
    if (!(d.settings && d.settings.m2)) {
      for (const id of ['subs', 'charity', 'invest']) {
        if (!o.cats.some((c) => c.id === id)) o.cats.splice(Math.max(0, o.cats.findIndex((c) => c.id === 'inst')), 0, { ...f.cats.find((c) => c.id === id) });
      }
      o.settings.m2 = true;
    }
    // دمج تصنيف «اشتراك» اللي اتعمل بالإيد مع «اشتراكات» (مرة واحدة بس)
    if (!(d.settings && d.settings.m3)) {
      const main = o.cats.find((c) => c.id === 'subs');
      if (main) for (const c of o.cats.filter((x) => x.id !== 'subs' && ['اشتراك', 'اشتراكات'].includes((x.name || '').trim()))) {
        for (const e of o.expenses) if (e.cat === c.id) e.cat = 'subs';
        for (const x of o.subs) if (x.cat === c.id) x.cat = 'subs';
        if (c.budget) main.budget = (main.budget || 0) + c.budget;
        if (c.target) main.target = (main.target || 0) + c.target;
        o.cats = o.cats.filter((x) => x !== c);
      }
      o.settings.m3 = true;
    }
    return o;
  }
  function load() {
    try { const raw = localStorage.getItem(KEY); if (raw) return normalize(JSON.parse(raw)); } catch (e) { /* بيانات بايظة */ }
    return freshDB();
  }
  let db = load();

  // ===================== الأصوات والحركة =====================
  const motionOn = () => db.settings.motion !== 'off' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let actx = null;
  // الآيفون مبيسمحش بالصوت غير بعد لمسة
  function wakeAudio() {
    if (db.settings.sound === 'off') return;
    try {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return;
      if (!actx) actx = new C();
      if (actx.state !== 'running') actx.resume().catch(() => {});
    } catch (e) { actx = null; }
  }
  function tone(freq, at, dur, { type = 'sine', vol = 0.12, to } = {}) {
    const t = actx.currentTime + at, o = actx.createOscillator(), g = actx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(actx.destination);
    o.start(t); o.stop(t + dur + 0.02);
  }
  const SOUNDS = {
    tap: () => tone(520, 0, 0.045, { type: 'triangle', vol: 0.05, to: 380 }),
    ok: () => { tone(660, 0, 0.1); tone(990, 0.08, 0.16); },
    out: () => { tone(600, 0, 0.12, { type: 'triangle', to: 330 }); tone(300, 0.1, 0.2, { type: 'triangle', to: 180 }); },
    in: () => { tone(988, 0, 0.09, { type: 'square', vol: 0.06 }); tone(1319, 0.08, 0.35, { type: 'square', vol: 0.06 }); },
    jar: () => [1568, 2093, 1760, 2637].forEach((f, i) => tone(f, i * 0.09, 0.18, { vol: 0.09 })),
    win: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.25 + i * 0.11, i === 5 ? 0.6 : 0.16, { type: 'triangle', vol: 0.14 })),
    del: () => tone(260, 0, 0.18, { to: 110, vol: 0.12 }),
    err: () => { tone(160, 0, 0.13, { type: 'sawtooth', vol: 0.08 }); tone(130, 0.15, 0.2, { type: 'sawtooth', vol: 0.08 }); },
  };
  function sfx(name) {
    if (!actx || db.settings.sound === 'off') return;
    try { SOUNDS[name](); } catch (e) { /* مفيش صوت */ }
  }
  // فلوس بتطير (صرف) أو بتنزل (دخل وتحويش)
  function fly(emoji, dir) {
    if (!motionOn() || document.hidden) return;
    const box = document.createElement('div');
    box.className = 'fly ' + dir;
    box.innerHTML = Array.from({ length: 8 }, (_, i) =>
      `<i style="left:${12 + Math.random() * 76}%;--x:${Math.random() * 120 - 60}px;animation-delay:${i * 55}ms">${emoji}</i>`).join('');
    document.body.appendChild(box);
    setTimeout(() => box.remove(), 1800);
  }
  // بنعرف إيه اللي حصل من الفرق في البيانات، ونطلع الصوت المناسب
  function snap() {
    const count = (type, plus) => db.moves.filter((m) => m.type === type && (!plus || m.amount > 0)).length;
    return {
      inc: count('income'), sv: count('save', true), exp: db.expenses.length, tx: db.tx.length,
      paid: db.plans.reduce((n, p) => n + p.items.filter((i) => i.paid).length, 0),
      all: ['people', 'tx', 'plans', 'expenses', 'moves', 'subs', 'goals', 'wallets', 'quick', 'cats'].reduce((n, k) => n + db[k].length, 0),
    };
  }
  let lastSnap = snap();
  function feedback() {
    const b = lastSnap, n = (lastSnap = snap());
    if (n.all < b.all) sfx('del');
    else if (n.inc > b.inc) { sfx('in'); fly('💰', 'down'); }
    else if (n.sv > b.sv) { sfx('jar'); fly('🪙', 'down'); }
    else if (n.exp > b.exp || n.paid > b.paid) { sfx('out'); fly('💸', 'up'); }
    else if (n.tx > b.tx || n.all > b.all) sfx('ok');
  }
  // الأرقام بتعد والدايرة بتتملي
  const lastNum = {};
  function tween(from, to, step, done) {
    const start = performance.now(), ms = 650;
    let over = false;
    const end = () => { if (!over) { over = true; done(); } };
    const frame = (now) => {
      if (over) return;
      const k = Math.min(1, (now - start) / ms);
      if (k >= 1) return end();
      step(from + (to - from) * (1 - Math.pow(1 - k, 3)));
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
    setTimeout(end, ms + 100); // الرقم الصح لازم يظهر حتى لو الحركة وقفت
  }
  function countEl(el, key) {
    const text = el.textContent, m = text.match(/^([^0-9]*)([0-9,]+(?:\.[0-9]+)?)$/);
    if (!m) return;
    const to = Number(m[2].replace(/,/g, ''));
    const from = key ? lastNum[key] ?? 0 : 0;
    if (key) lastNum[key] = to;
    if (from === to) return;
    tween(from, to, (v) => { el.textContent = m[1] + Math.round(v).toLocaleString('en-US'); }, () => { el.textContent = text; });
  }
  function animateNumbers(view, entering) {
    if (!motionOn() || document.hidden) return;
    const ring = view.querySelector('.ring');
    if (ring) {
      const to = Number(ring.style.getPropertyValue('--p')) || 0, from = lastNum.pct ?? 0;
      lastNum.pct = to;
      if (from !== to) tween(from, to, (v) => ring.style.setProperty('--p', v.toFixed(1)), () => ring.style.setProperty('--p', to));
      const big = ring.querySelector('.ring-in b bdi');
      if (big) countEl(big, 'ring');
    }
    const cash = view.querySelector('.hero-cash .amt bdi');
    if (cash) countEl(cash, 'cash');
    if (entering) view.querySelectorAll('.stat .v bdi').forEach((el) => countEl(el));
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(db)); }
    catch (e) { toast('مقدرتش أحفظ! ممكن المساحة تكون خلصت', true); return; }
    feedback();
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

  // «تظبيط المبلغ» حركة عادية عليها علامة fix: بتغيّر حساب الشخص بس
  const txLabel = (t) => (t.fix ? 'تظبيط المبلغ' : TX_KINDS[t.kind].label);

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
  // ===== تقسيط الدين: الدين بيفضل متسجل كله، والمطلوب كل فترة هو الدفعة بس =====
  // p.pay = { amount, freq, day, start, since }. أي سداد بعد since (حتى لو زيادة) بيغطي الدفعات بالترتيب.
  const PAY_FREQS = { m1: { label: 'كل شهر', perMonth: 1 }, w2: { label: 'كل أسبوعين', perMonth: 26 / 12, days: 14 }, w1: { label: 'كل أسبوع', perMonth: 52 / 12, days: 7 } };
  const payDate = (pay, k) => (pay.freq === 'm1' ? withDay(addMonths(pay.start, k), pay.day) : addDays(pay.start, k * PAY_FREQS[pay.freq].days));
  const paidOnPlan = (p) => sum(db.tx.filter((t) => t.pid === p.id && t.kind === 'payback' && !t.fix && (t.created || 0) >= p.pay.since));

  function debtPlan(p, bal = balances().get(p.id) || 0, extra = 0) {
    if (!p.pay || bal >= 0) return null;
    const owe = r2(-bal), a = p.pay.amount, paid = r2(paidOnPlan(p) + extra);
    const k = Math.floor((paid + 0.001) / a);
    const amt = r2(Math.min(owe, a * (k + 1) - paid));
    const left = 1 + Math.max(0, Math.ceil((owe - amt) / a - 1e-9));
    return { owe, amt, left, k, due: payDate(p.pay, k), end: payDate(p.pay, k + left - 1) };
  }
  // الدفعات المطلوبة لحد تاريخ معين (المتأخر منها داخل)
  function debtDue(p, to, bal) {
    const pl = debtPlan(p, bal);
    const out = [];
    if (!pl) return out;
    let rest = pl.owe;
    for (let i = 0; i < 60 && rest > 0; i++) {
      const date = payDate(p.pay, pl.k + i);
      if (date > to) break;
      const amt = r2(Math.min(rest, i ? p.pay.amount : pl.amt));
      out.push({ date, amt });
      rest = r2(rest - amt);
    }
    return out;
  }

  // المرتب اللي بنحسب منه النسبة: الدخل الثابت، ولو مفيش يبقى دخل الشهر اللي فات
  function monthlySalary() {
    const fixed = sum(db.subs.filter((s) => s.active !== false && isInc(s)), (s) => subFreq(s).perMonth(s.amount));
    if (fixed > 0) return r2(fixed);
    const ym = today().slice(0, 7);
    const inc = (m) => sum(db.moves.filter((x) => x.type === 'income' && x.date.startsWith(m)));
    return r2(inc(shiftMonth(ym, -1)) || inc(ym));
  }

  function payForm(pid) {
    const p = db.people.find((x) => x.id === pid);
    const owe = r2(-(balances().get(pid) || 0));
    const pay = p.pay || {};
    const salarySub = db.subs.find((s) => s.active !== false && isInc(s) && s.freq !== 'w1');
    const day = pay.day || salarySub?.day || 1;
    const first = day <= Number(today().slice(8)) ? 'next' : 'this';
    const sal = monthlySalary();
    return `<form data-form="pay" autocomplete="off">
      <h2>📅 قسّط دين ${esc(p.name)}</h2>
      <p class="hint" style="margin-top:-6px">عليك ${moneyTxt(owe)}. حدّد هتدفع كام كل مرة. ولو معاك زيادة، ادفع أكتر في أي وقت والدين يخلص أسرع.</p>
      <input type="hidden" name="pid" value="${pid}">
      <label class="field"><span>مرتبك في الشهر (عشان أقترح عليك)</span><input name="salary" inputmode="decimal" placeholder="0" value="${sal || ''}"></label>
      <div id="paySuggest"></div>
      <label class="field amount"><span>هتدفع كام كل مرة؟</span><input name="amount" inputmode="decimal" placeholder="0" required value="${pay.amount || ''}"></label>
      <div class="chips kinds">${Object.entries(PAY_FREQS).map(([k, v]) =>
        `<label><input type="radio" name="freq" value="${k}" ${(pay.freq || 'm1') === k ? 'checked' : ''}><span>${v.label}</span></label>`).join('')}</div>
      <div id="payDayWrap">${dayField(day, first)}</div>
      <div class="preview" id="payPreview"></div>
      <button class="btn primary block">حفظ</button>
      ${p.pay ? `<button type="button" class="btn danger block" style="margin-top:10px" data-act="stopPay" data-id="${pid}">إلغاء التقسيط</button>` : ''}
    </form>`;
  }

  function payFormPlan(f) {
    const freq = f.freq.value;
    const day = Math.max(1, Math.min(31, parseInt(digits(f.day.value || ''), 10) || 1));
    const start = freq === 'm1' ? firstDate(day, f.first.value) : addDays(today(), PAY_FREQS[freq].days);
    return { amount: r2(parseAmount(f.amount.value) || 0), freq, day: freq === 'm1' ? day : 0, start };
  }

  function updatePayForm(f) {
    const p = db.people.find((x) => x.id === f.pid.value);
    const owe = r2(-(balances().get(p.id) || 0));
    const sal = parseAmount(f.salary.value) || 0;
    const per = PAY_FREQS[f.freq.value].perMonth;
    $('#payDayWrap').hidden = f.freq.value !== 'm1';

    // اللي محجوز أصلًا كل شهر، عشان الاقتراح ميبقاش أكبر من طاقتك
    const fixedOut = sum(db.subs.filter((s) => s.active !== false && !isInc(s)), (s) => subFreq(s).perMonth(s.amount))
      + sum(db.cats, (c) => c.target || 0)
      + sum(db.plans.filter((x) => x.dir === 'out'), (x) => { const s = planStats(x); return s.next ? s.next.amount : 0; })
      + sum(db.people.filter((x) => x.id !== p.id && x.pay), (x) => (debtPlan(x) ? x.pay.amount * PAY_FREQS[x.pay.freq].perMonth : 0));
    const room = sal - fixedOut;
    const best = room >= sal * 0.3 ? 15 : room >= sal * 0.1 ? 10 : 5;
    $('#paySuggest').innerHTML = !(sal > 0) ? '' : `<div class="field"><span>اقتراحي من المرتب</span><div class="quick-picks">${[5, 10, 15, 20].map((pc) => {
      const v = Math.min(owe, Math.max(10, Math.round((sal * pc) / 100 / per / 10) * 10));
      return `<button type="button" class="mini-btn${pc === best ? ' best' : ''}" data-act="payPick" data-v="${v}">${pc === best ? '⭐ ' : ''}${pc}% = ${nf.format(v)}</button>`;
    }).join('')}</div></div>`;

    const pay = payFormPlan(f);
    if (!(pay.amount > 0)) { $('#payPreview').innerHTML = 'دوس على نسبة، أو اكتب المبلغ اللي يريحك.'; return; }
    const count = Math.ceil(owe / pay.amount - 1e-9);
    const monthly = pay.amount * per;
    let html = `<b>${nf.format(count)}</b> ${count <= 10 && count > 2 ? 'دفعات' : 'دفعة'} · أول دفعة <b>${fDate(pay.start)}</b> · تخلص <b>${fDate(payDate(pay, count - 1))}</b>`;
    if (sal > 0) {
      html += `<br>يعني <b>${Math.round((monthly / sal) * 100)}%</b> من المرتب`;
      if (monthly > room) html += ` — <span class="danger-t">كتير: بعد التزاماتك فاضل ${moneyTxt(Math.max(0, room))} بس</span>`;
      else if (monthly > sal * 0.3) html += ` — <span class="danger-t">مبلغ كبير، اتأكد إنه مش هيزنقك</span>`;
    }
    $('#payPreview').innerHTML = html;
  }

  // كارت التقسيط في صفحة الشخص
  function payCard(p, b) {
    const pl = debtPlan(p, b);
    if (!pl) return `<button class="btn block" style="margin-bottom:12px" data-act="paySetup" data-id="${p.id}">📅 قسّط الدين على دفعات</button>`;
    const late = pl.due < today();
    return `<div class="card pay-card">
      <div class="t">📅 متقسّط: <b>${moneyTxt(p.pay.amount)}</b> ${PAY_FREQS[p.pay.freq].label}</div>
      <div class="s ${late ? 'danger-t' : 'muted'}">${late ? 'متأخرة: ' : 'الجاية: '}<b>${moneyTxt(pl.amt)}</b> يوم ${fDate(pl.due)}</div>
      <div class="s muted">فاضل ${nf.format(pl.left)} ${pl.left <= 10 && pl.left > 2 ? 'دفعات' : 'دفعة'} — تخلص ${fDate(pl.end)}</div>
      <div class="btn-row" style="margin:10px 0 0">
        <button class="btn" data-act="payDebt" data-id="${p.id}">✓ ادفع الدفعة</button>
        <button class="btn" data-act="paySetup" data-id="${p.id}">✏️ غيّر</button>
      </div></div>`;
  }

  // وإنت بتسدد: لو دفعت المبلغ ده، هيحصل إيه في التقسيط وفي مصروفك
  function payEffect(p, amt, balBefore, balAfter, fromWallet) {
    if (!p?.pay || balBefore >= 0) return '';
    if (balAfter >= 0) return '<div class="eff"><span>📅 التقسيط</span><b>هيخلص خالص 🎉</b></div>';
    const now = debtPlan(p, balBefore), next = debtPlan(p, balAfter, amt);
    let html = `<div class="eff"><span>📅 الدفعة الجاية</span><b>${moneyTxt(next.amt)} يوم ${fDate(next.due)}</b></div>`;
    if (next.end !== now.end) html += `<div class="eff"><span>🏁 تخلص</span><b>${fDate(now.end)} ← ${fDate(next.end)}</b></div>`;
    if (fromWallet) {
      const dp = dayPlan();
      const held = sum(debtDue(p, dp.cm.end, balBefore), (x) => x.amt);
      const after = Math.max(0, Math.floor((dp.cash - amt - (dp.cm.total - Math.min(amt, held)) + dp.spent) / dp.days));
      if (after !== dp.allow) html += `<div class="eff"><span>🪙 مصروفك اليومي</span><b>${nf.format(dp.allow)} ← ${nf.format(after)}</b></div>`;
    }
    return html;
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
      else if (mv.type === 'save') add(mv.wallet, -mv.amount); // تحويش: بيطلع من المحفظة للهدف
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
      L.push({ date: t.date, c: t.created || 0, amt: -TX_KINDS[t.kind].sign * t.amount, t: `🤝 ${txLabel(t)} — ${p?.name || ''}`, act: 'openPerson', id: t.pid });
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
      } else if (mv.type === 'save') {
        if (mv.wallet === wid) { const g = db.goals.find((x) => x.id === mv.goal); L.push({ ...base, amt: -mv.amount, t: `🎯 ${mv.amount > 0 ? 'حوّشت لـ' : 'سحبت من'} ${g ? g.name : 'هدف'}` }); }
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
    if (err) sfx('err');
    clearTimeout(toastT); toastT = setTimeout(() => { t.className = ''; }, 2400);
  }

  let sheetTimer, sheetCtx = null;
  function openSheet(html, ctx = null) {
    clearTimeout(sheetTimer);
    sheetCtx = ctx;
    const w = $('#sheet'), body = $('#sheetBody');
    body.classList.add('enter');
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
    $('#sheetBody').classList.remove('enter');
    $('#sheetBody').innerHTML = html; s.scrollTop = top;
  }
  function closeSheet() {
    const w = $('#sheet');
    w.classList.remove('open');
    document.body.classList.remove('noscroll');
    sheetCtx = null;
    if (document.activeElement) document.activeElement.blur();
    clearTimeout(sheetTimer);
    sheetTimer = setTimeout(() => { w.hidden = true; $('#sheetBody').innerHTML = ''; }, 280);
  }

  const TITLES = { home: 'فلوسي', debts: 'الديون', plans: 'الالتزامات', expenses: 'المصاريف', goals: 'أهدافي', more: 'الإعدادات' };

  function render() {
    $('#title').textContent = TITLES[ui.tab];
    $('#topAction').hidden = !['debts', 'plans', 'expenses', 'goals'].includes(ui.tab);
    $('#gearBtn').hidden = ui.tab !== 'home';
    document.querySelectorAll('.tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === ui.tab));
    const v = $('#view');
    const entering = v.dataset.tab !== ui.tab;
    v.dataset.tab = ui.tab;
    v.classList.toggle('enter', entering);
    v.innerHTML = VIEWS[ui.tab]();
    animateNumbers(v, entering);
    if (ui.tab === 'debts') { const s = $('#peopleSearch'); if (s) s.value = ui.search; }
  }

  function seg(name, current, options) {
    return `<div class="seg">${options.map(([v, l]) =>
      `<button data-act="seg" data-name="${name}" data-v="${v}" class="${v === current ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  }
  const empty = (icon, title, text, btn) =>
    `<div class="empty"><div class="big">${icon}</div><h3>${title}</h3><p>${text}</p>${btn || ''}</div>`;

  // ===================== الالتزامات الباقية في الشهر =====================
  const monthEndOf = (ym) => addDays(addMonths(ym + '-01', 1), -1);
  // المرتب الجاي: أكبر دخل ثابت (شهري/أسبوعي) ميعاده خلال 45 يوم
  function nextPayday() {
    const sub = db.subs.filter((x) => x.active !== false && isInc(x) && x.freq !== 'y1').sort((a, b) => b.amount - a.amount)[0];
    if (!sub) return null;
    const date = subNext(sub), n = daysBetween(today(), date);
    return n > 0 && n <= 45 ? { date, sub } : null;
  }
  // اللي لازم يتحجز من الفلوس اللي معاك لحد المرتب الجاي (أو آخر الشهر)
  function commitments() {
    const ym = today().slice(0, 7), monthEnd = monthEndOf(ym);
    const payday = nextPayday();
    const end = payday ? addDays(payday.date, -1) : monthEnd;
    const items = [];
    for (const p of db.plans) if (p.dir === 'out') p.items.forEach((it, i) => {
      if (!it.paid && it.due <= end) items.push({ icon: '📅', t: `${p.title} — قسط ${i + 1}`, amt: it.amount, when: it.due, act: 'openPlan', id: p.id });
    });
    for (const s of db.subs) if (s.active !== false && !isInc(s)) {
      for (let k = s.posted || 0, n = 0; n < 40; k++, n++) {
        const d = subDate(s, k); if (d > end) break;
        items.push({ icon: s.icon || '🔁', t: `${s.name} (اشتراك)`, amt: s.amount, when: d, act: 'openSub', id: s.id });
      }
    }
    for (const p of db.people) for (const x of debtDue(p, end)) {
      items.push({ icon: '🤝', t: `دفعة دين — ${p.name}`, amt: x.amt, when: x.date, act: 'openPerson', id: p.id });
    }
    // البنود الشهرية والتحويش: لو المرتب جاي قبل آخر الشهر هيتدفعوا منه
    if (!payday || payday.date > monthEnd) {
      const bc = byCat(monthExp(ym));
      for (const c of db.cats) if (c.target > 0) {
        const r = r2(c.target - (bc.get(c.id) || 0));
        if (r > 0) items.push({ icon: c.icon, t: `${c.name} (باقي من ${moneyTxt(c.target)})`, amt: r, when: null, act: 'openCat', id: c.id });
      }
      for (const g of db.goals) {
        const gs = goalStats(g);
        if (gs.monthLeft > 0) items.push({ icon: g.icon || '🎯', t: `تحويش: ${g.name}`, amt: gs.monthLeft, when: null, act: 'openGoal', id: g.id });
      }
    }
    items.sort((a, b) => (a.when || '9999').localeCompare(b.when || '9999'));
    return { items, total: r2(items.reduce((s, x) => s + x.amt, 0)), end, payday };
  }

  // ===================== مصروف اليوم =====================
  // المصروف اليومي = أي حاجة غير الأقساط والاشتراكات والبنود الشهرية
  const isDaily = (e) => !e.sub && !e.plan && e.cat !== 'inst' && e.cat !== 'subs' && !(db.cats.find((c) => c.id === e.cat)?.target > 0);
  const dailySpent = (date) => sum(db.expenses.filter((e) => e.date === date && isDaily(e) && (!db.wallets.length || e.wallet)));
  function dayPlan() {
    const cm = commitments(), cash = cashTotal();
    const days = Math.max(1, daysBetween(today(), cm.end) + 1);
    const spent = dailySpent(today());
    const allow = Math.max(0, Math.floor((cash - cm.total + spent) / days));
    return { cm, cash, days, spent, allow, rest: r2(allow - spent), free: r2(cash - cm.total) };
  }
  function trackDay(dp) {
    const t = today(), st = db.settings;
    if (st.day?.date !== t) { if (st.day) st.prevDay = st.day; st.day = { date: t, allow: dp.allow }; save(); }
    else if (st.day.allow !== dp.allow) { st.day.allow = dp.allow; save(); }
  }
  // اللي فضل من مصروف امبارح ولسه متحوّشش
  function yesterdayLeft(dp) {
    const p = db.settings.prevDay;
    if (!p || p.date !== addDays(today(), -1) || db.settings.leftDone === p.date || !db.goals.some((g) => !goalStats(g).done)) return 0;
    const left = Math.floor(Math.min(p.allow - dailySpent(p.date), dp.free));
    return left >= 5 ? left : 0;
  }
  function heroHTML(wb, cash, saved) {
    const dp = dayPlan();
    trackDay(dp);
    const over = dp.rest < 0 || dp.free < 0;
    const pct = over ? 100 : dp.allow > 0 ? Math.max(0, Math.min(100, (dp.rest / dp.allow) * 100)) : 0;
    const cls = over ? 'over' : dp.rest < dp.allow * 0.25 ? 'low' : '';
    const until = dp.cm.payday ? `لحد المرتب يوم ${fDate(dp.cm.payday.date)}` : 'لحد آخر الشهر';
    const note = dp.free < 0 ? `التزاماتك أكتر من اللي معاك بـ <b>${moneyTxt(dp.free)}</b>`
      : dp.rest < 0 ? 'عدّيت مصروف النهارده — الأيام الجاية هتقل شوية'
      : `${until} (${dp.days} ${dp.days <= 10 && dp.days > 2 ? 'أيام' : 'يوم'})`;
    return `<section class="hero day">
      <div class="hero-label">مصروف النهارده</div>
      <div class="ring ${cls}" style="--p:${pct.toFixed(1)}"><div class="ring-in">
        <small>${dp.rest < 0 ? 'عدّيت بـ' : 'فاضلك'}</small><b><bdi>${nf.format(Math.abs(dp.rest))}</bdi></b><small>من ${nf.format(dp.allow)} ج.م</small>
      </div></div>
      <div class="hero-note">${note}</div>
      <button class="hero-btn" data-act="canBuy">🤔 أقدر أشتريها؟</button>
      <div class="hero-cash">معايا <b>${cash < 0 ? '<small>بالسالب </small>' : ''}${money(cash)}</b></div>
      <div class="wallet-chips">${db.wallets.map((w) =>
        `<button data-act="openWallet" data-id="${w.id}">${esc(w.icon)} ${esc(w.name)} <b><bdi>${nf.format(wb.get(w.id))}</bdi></b></button>`).join('')}
        ${saved > 0 ? `<button data-act="tab" data-tab="goals">🎯 محوّش <b><bdi>${nf.format(saved)}</bdi></b></button>` : ''}
        <button data-act="newWallet" aria-label="محفظة جديدة">＋</button></div>
      <button class="hero-line" data-act="showCommit">محجوز للالتزامات <b>${moneyTxt(dp.cm.total)}</b> ‹</button>
    </section>`;
  }

  // ===================== أقدر أشتريها؟ =====================
  function buySheet() {
    if (!db.wallets.length) return `<h2>🤔 أقدر أشتريها؟</h2><p class="muted">سجّل الفلوس اللي معاك الأول عشان أقدر أحسبلك.</p>
      <button class="btn primary block" data-act="newWallet">💵 سجّل اللي معايا</button>`;
    return `<form data-form="buy" autocomplete="off">
      <h2>🤔 أقدر أشتريها؟</h2>
      <label class="field amount"><span>سعرها كام؟</span><input name="amount" inputmode="decimal" placeholder="0" autofocus></label>
      <label class="field"><span>هي إيه؟ (اختياري)</span><input name="what" placeholder="جزمة، سماعة…"></label>
      <div id="buyResult"></div>
    </form>`;
  }
  function updateBuy(f) {
    const price = parseAmount(f.amount.value), box = $('#buyResult');
    if (!(price > 0)) { box.innerHTML = ''; return; }
    const dp = dayPlan();
    const until = dp.cm.payday ? `لحد المرتب يوم ${fDate(dp.cm.payday.date)}` : 'لحد آخر الشهر';
    const free = dp.free, after = r2(free - price);
    let cls = 'good', text;
    if (price <= dp.rest && after >= 0) {
      text = `✅ <b>أيوه</b>، من مصروف النهارده. هيفضلك <b>${moneyTxt(dp.rest - price)}</b> للنهارده.`;
    } else if (after >= 0 && dp.days > 1) {
      const was = Math.floor(free / (dp.days - 1)), now = Math.floor(after / (dp.days - 1));
      const tight = now < was * 0.5;
      cls = tight ? 'warn' : 'good';
      text = `${tight ? '⚠️ <b>تقدر، بس هتتزنق</b>' : '👍 <b>تقدر</b>'}. مصروفك من بكرة هينزل من <b>${moneyTxt(was)}</b> لـ <b>${moneyTxt(now)}</b> في اليوم ${until}.`;
    } else if (after >= 0) {
      text = `👍 <b>تقدر</b>. هيفضلك <b>${moneyTxt(after)}</b> ${until}.`;
    } else if (price <= dp.cash) {
      cls = 'bad';
      text = `✋ <b>الأحسن لأ</b>. معاك تمنها، بس هتاخد <b>${moneyTxt(Math.min(price, price - free))}</b> من فلوس الأقساط والالتزامات.`;
    } else {
      cls = 'bad';
      text = `✋ <b>لأ</b>، معاكش تمنها. ناقصك <b>${moneyTxt(price - dp.cash)}</b>.`;
    }
    const goal = db.goals.map((g) => ({ g, st: goalStats(g) })).find((x) => !x.st.done && x.st.perDay > 0);
    const n = goal ? Math.ceil(price / goal.st.perDay) : 0;
    box.innerHTML = `<div class="verdict ${cls}">${text}</div>
      ${goal ? `<div class="preview">سعرها = تحويش <b>${n} ${n <= 10 && n > 2 ? 'أيام' : 'يوم'}</b> في ${esc(goal.g.icon || '🎯')} ${esc(goal.g.name)}</div>` : ''}
      <div class="btn-row">
        ${price <= dp.cash ? '<button type="button" class="btn" data-act="buyRecord">🧾 اشتريتها</button>' : ''}
        <button type="button" class="btn primary" data-act="buyGoal">🫙 حوّش لها</button>
      </div>`;
  }

  // ===================== الزراير السريعة =====================
  function quickRow() {
    const last = ui.lastQuick && db.expenses.find((e) => e.id === ui.lastQuick);
    return `<div class="fast">${db.quick.map((q) =>
        `<button data-act="quickAdd" data-id="${q.id}"><span>${esc(q.icon)}</span>${esc(q.name)} <b><bdi>${nf.format(q.amount)}</bdi></b></button>`).join('')}
      <button class="edit" data-act="manageQuick">${db.quick.length ? '✎' : '⚡ ضيف زرار سريع'}</button></div>
      ${last ? `<div class="undo">اتسجل ${esc(last.note)} ${moneyTxt(last.amount)} ✓ <button class="link" data-act="undoQuick">تراجع</button></div>` : ''}`;
  }
  function quickSheet() {
    const cm = catMap(), seen = new Set(db.quick.map((q) => `${q.cat}|${q.amount}|${q.name}`)), recent = [];
    for (const e of [...db.expenses].sort((a, b) => (b.created || 0) - (a.created || 0))) {
      if (!isDaily(e) || recent.length >= 5) continue;
      const name = e.note || cm.get(e.cat)?.name || 'مصروف', key = `${e.cat}|${e.amount}|${name}`;
      if (!seen.has(key)) { seen.add(key); recent.push({ e, name }); }
    }
    const cats = db.cats.filter((c) => !['inst', 'subs'].includes(c.id) && !(c.target > 0));
    return `<h2>⚡ الزراير السريعة</h2>
      <p class="hint" style="margin-top:-6px">دوسة واحدة من الرئيسية تسجل المصروف.</p>
      ${db.quick.length ? `<div class="card" style="padding-block:2px"><div class="rows">${db.quick.map((q) => `<div class="row"><div class="emoji">${esc(q.icon)}</div>
        <div class="grow"><div class="t">${esc(q.name)}</div></div><div class="end">${money(q.amount)}</div>
        <button class="del-btn" data-act="delQuick" data-id="${q.id}" aria-label="حذف">🗑</button></div>`).join('')}</div></div>` : ''}
      ${recent.length ? `<h3>من آخر مصاريفك</h3><div class="chips">${recent.map(({ e, name }) =>
        `<button class="chip-btn" data-act="quickFrom" data-id="${e.id}">➕ ${esc(cm.get(e.cat)?.icon || '🧾')} ${esc(name)} ${nf.format(e.amount)}</button>`).join('')}</div>` : ''}
      <form data-form="quick" autocomplete="off">
        <h3>زرار جديد</h3>
        <div class="two"><label class="field"><span>اسمه</span><input name="name" required placeholder="مواصلات، قهوة…"></label>
          <label class="field"><span>المبلغ</span><input name="amount" inputmode="decimal" required placeholder="0"></label></div>
        <div class="chips">${cats.map((c, i) => `<label><input type="radio" name="cat" value="${esc(c.id)}" ${i === 0 ? 'checked' : ''}><span>${esc(c.icon)} ${esc(c.name)}</span></label>`).join('')}</div>
        <button class="btn primary block">ضيف الزرار</button>
      </form>`;
  }
  function addQuick(name, amount, cat) {
    db.quick.push({ id: uid(), name, amount: r2(amount), cat, icon: catMap().get(cat)?.icon || '🧾' });
    save(); render(); refreshSheet(quickSheet()); toast('الزرار اتضاف ✓');
  }

  // ===================== حوّش الأول =====================
  function payRows() {
    const goals = db.goals.map((g) => ({ g, amt: Math.ceil(goalStats(g).monthLeft) })).filter((x) => x.amt > 0);
    const bc = byCat(monthExp(today().slice(0, 7)));
    const cats = db.cats.filter((c) => c.target > 0).map((c) => ({ c, amt: r2(c.target - (bc.get(c.id) || 0)) })).filter((x) => x.amt > 0);
    return { goals, cats };
  }
  function payPending() {
    const p = db.settings.payFirst;
    if (!p || daysBetween(p.date, today()) > 10) return null;
    const r = payRows();
    return r.goals.length || r.cats.length ? p : null;
  }
  function payFirstSheet() {
    const p = db.settings.payFirst, { goals, cats } = payRows();
    const line = (kind, id, icon, label, amt, on) => `<div class="pay-row">
      <label><input type="checkbox" name="on_${kind}_${esc(id)}" ${on ? 'checked' : ''}><span>${esc(icon)} ${label}</span></label>
      <input name="amt_${kind}_${esc(id)}" inputmode="decimal" value="${amt}"></div>`;
    return `<form data-form="payfirst" autocomplete="off">
      <h2>💼 حوّش الأول</h2>
      <p class="hint" style="margin-top:-6px">${esc(p.name)} نزل ${moneyTxt(p.amount)}. شيل دول على جنب قبل ما تصرف.</p>
      ${goals.length ? `<h3>التحويش</h3>${goals.map((x) => line('g', x.g.id, x.g.icon || '🎯', esc(x.g.name), x.amt, true)).join('')}` : ''}
      ${cats.length ? `<h3>بنود الشهر</h3><p class="hint">علّم على اللي دفعته فعلًا بس.</p>${cats.map((x) => line('c', x.c.id, x.c.icon, esc(x.c.name), x.amt, false)).join('')}` : ''}
      ${walletField(p.wallet || undefined, { label: 'من', none: false })}
      <div class="preview" id="payPreview"></div>
      <button class="btn primary block">وزّعهم ✓</button>
      <button type="button" class="btn block" style="margin-top:10px" data-act="skipPay">مش دلوقتي</button>
    </form>`;
  }
  const checkedPay = (f) => [...f.querySelectorAll('.pay-row')].map((row) => {
    const box = row.querySelector('input[type="checkbox"]'), [, kind, ...id] = box.name.split('_');
    return { on: box.checked, kind, id: id.join('_'), amt: parseAmount(row.querySelector('input[inputmode]').value) };
  }).filter((x) => x.on && x.amt > 0);
  function updatePayPreview(f) {
    const total = r2(checkedPay(f).reduce((a, x) => a + x.amt, 0)), left = r2(cashTotal() - total);
    $('#payPreview').innerHTML = `هتوزّع <b>${moneyTxt(total)}</b> · هيفضل معاك <b>${left < 0 ? '−' : ''}${moneyTxt(left)}</b>`;
  }

  function commitSheet() {
    const cm = commitments(), cash = cashTotal(), left = r2(cash - cm.total);
    return `<h2>محجوز لحد ${cm.payday ? 'المرتب' : 'آخر الشهر'}</h2>
      <p class="hint" style="margin-top:-6px">اللي لسه هيطلع من فلوسك لحد ${fDate(cm.end)}. مصروف اليوم بيتحسب من اللي بيفضل بعدهم.</p>
      ${cm.items.length ? `<div class="card" style="padding-block:2px"><div class="rows">${cm.items.map((x) => `
        <button class="row" data-act="${x.act}" data-id="${x.id}"><div class="emoji">${esc(x.icon)}</div>
          <div class="grow"><div class="t">${esc(x.t)}</div><div class="s">${x.when ? fDate(x.when) + ' · ' + whenLabel(x.when) : 'خلال الشهر'}</div></div>
          <div class="end neg">${money(x.amt)}</div></button>`).join('')}
        <div class="row total"><div class="grow"><div class="t">المجموع</div></div><div class="end neg">${money(cm.total)}</div></div>
      </div></div>` : '<p class="muted">مفيش التزامات قريبة 🎉</p>'}
      <div class="stats">
        <div class="stat"><div class="k">معايا</div><div class="v">${money(cash, cash < 0 ? '−' : '')}</div></div>
        <div class="stat"><div class="k">فاضل بعدهم</div><div class="v ${left < 0 ? 'neg' : 'pos'}">${money(left, left < 0 ? '−' : '')}</div></div>
      </div>`;
  }

  // ===================== الشاشة الرئيسية =====================
  function viewHome() {
    const ym = today().slice(0, 7);
    const mList = monthExp(ym), mTotal = sum(mList);
    const budget = sum(db.cats, (c) => c.budget || 0);
    let html = '';

    if (ui.updateReady) {
      html += `<div class="banner upd"><div class="bi">🎉</div><div><b>فيه نسخة جديدة من التطبيق</b>بياناتك مش هتتأثر.</div>
        <button class="mini-btn" data-act="applyUpdate">حدّث</button></div>`;
    }
    {
      const dd = Number(today().slice(8)), cur = today().slice(0, 7);
      const last = new Date(Number(cur.slice(0, 4)), Number(cur.slice(5)), 0).getDate();
      const sym = dd <= 5 ? shiftMonth(cur, -1) : dd >= last - 1 ? cur : null;
      if (sym && db.settings.seenSummary !== sym && (db.expenses.length || db.moves.length)) {
        html += `<button class="banner sum" data-act="openSummary" data-ym="${sym}"><div class="bi">📊</div><div><b>ملخص ${fMonth(sym)} جاهز</b>دخلت كام، صرفت كام، وفضل كام.</div><span class="chev">‹</span></button>`;
      }
    }
    const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
    if (isIOS && !navigator.standalone && !db.settings.hideInstall) {
      html += `<div class="banner"><div class="bi">📲</div><div><b>ثبّت التطبيق على الموبايل</b>
        من Safari: زرار المشاركة <bdi>⬆️</bdi> ← «إضافة إلى الشاشة الرئيسية».</div>
        <button class="x" data-act="hideInstall" aria-label="إخفاء">✕</button></div>`;
    }
    if (hasData()) {
      const lb = db.settings.lastBackup;
      const age = lb ? daysBetween(lb, today()) : null;
      if (age === null || age >= 14) {
        html += `<div class="banner"><div class="bi">💾</div><div><b>${lb ? `آخر نسخة احتياطية من ${age} يوم` : 'معملتش نسخة احتياطية لسه'}</b>
          عشان بياناتك متضيعش لو حصل حاجة للموبايل.</div>
          <button class="mini-btn" data-act="exportBackup">احفظ دلوقتي</button></div>`;
      }
    }

    const hasW = db.wallets.length > 0;
    const wb = walletBalances(), cash = cashTotal(wb), saved = savedTotal();
    if (hasW) {
      html += heroHTML(wb, cash, saved);
    } else {
      html += `<section class="hero">
        <div class="hero-label">معايا كام؟</div>
        <div class="hero-sub" style="margin:4px 0 12px">سجّل الفلوس اللي معاك، وأنا أحسبلك الباقي أول بأول.</div>
        <button class="btn block" style="background:#fff;color:#0f766e" data-act="newWallet">💵 سجّل اللي معايا</button>
      </section>`;
    }
    html += quickRow();
    const pay = payPending();
    if (pay) html += `<button class="banner sum" data-act="payFirst"><div class="bi">💼</div><div><b>${esc(pay.name)} نزل — حوّش الأول</b>وزّع التحويش قبل ما تصرف.</div><span class="chev">‹</span></button>`;
    const yl = hasW ? yesterdayLeft(dayPlan()) : 0;
    if (yl) html += `<div class="banner sum"><div class="bi">🐷</div><div><b>امبارح فضل منك ${moneyTxt(yl)}</b>تحوّشهم؟</div>
      <button class="mini-btn" data-act="saveLeft" data-v="${yl}">حوّش</button><button class="x" data-act="skipLeft" aria-label="لأ">✕</button></div>`;
    // المواعيد الجاية: أقساط + اشتراكات
    const lim = addDays(today(), 30);
    const ups = upcoming(30).map((x) => ({ ...x, d: x.it.due, kind: 'inst' }));
    for (const s of db.subs) if (s.active !== false) {
      const d = subDate(s, s.posted || 0);
      if (d <= lim) ups.push({ s, d, kind: 'sub' });
    }
    for (const p of db.people) { const pl = debtPlan(p); if (pl && pl.due <= lim) ups.push({ p, pl, d: pl.due, kind: 'debt' }); }
    ups.sort((a, b) => a.d.localeCompare(b.d));
    html += `<div class="card"><div class="card-title"><h3>مواعيد جاية (30 يوم)</h3><button class="link" data-act="tab" data-tab="plans">الكل</button></div>`;
    if (!ups.length) html += `<p class="muted" style="margin:0">مفيش أقساط ولا اشتراكات الفترة الجاية ✨</p>`;
    else {
      html += `<div class="rows">${ups.slice(0, 8).map((x) => {
        const late = x.d < today();
        const badge = `<span class="badge ${late ? 'danger' : daysBetween(today(), x.d) <= 3 ? 'warn' : ''}">${whenLabel(x.d)}</span>`;
        if (x.kind === 'sub') {
          const inc = isInc(x.s);
          return `<button class="row" data-act="openSub" data-id="${x.s.id}"><div class="grow">
            <div class="t">${esc(x.s.icon || (inc ? '💼' : '🔁'))} ${esc(x.s.name)}</div><div class="s">${badge} ${inc ? 'هينزل لوحده' : 'هيتخصم لوحده'}</div></div>
            <div class="end ${inc ? 'pos' : 'neg'}">${money(x.s.amount)}</div></button>`;
        }
        if (x.kind === 'debt') {
          return `<div class="row"><div class="grow" data-act="openPerson" data-id="${x.p.id}">
            <div class="t">🤝 دفعة ${esc(x.p.name)}</div><div class="s">${badge} هتدفعها</div></div>
            <div class="end"><div class="neg">${money(x.pl.amt)}</div>
            <button class="mini-btn" data-act="payDebt" data-id="${x.p.id}">✓ دفعتها</button></div></div>`;
        }
        const { p, it, i } = x;
        return `<div class="row">
          <div class="grow" data-act="openPlan" data-id="${p.id}">
            <div class="t">📅 ${esc(p.title)} <small>· ${i + 1}/${p.items.length}</small></div>
            <div class="s">${badge} ${p.dir === 'in' ? 'هتقبضه' : 'هتدفعه'}</div>
          </div>
          <div class="end"><div class="${p.dir === 'in' ? 'pos' : 'neg'}">${money(it.amount)}</div>
          <button class="mini-btn" data-act="toggleItem" data-id="${p.id}" data-i="${i}">${p.dir === 'in' ? '✓ قبضته' : '✓ دفعته'}</button></div>
        </div>`;
      }).join('')}</div>`;
      if (ups.length > 8) html += `<p class="muted" style="margin:6px 0 0;font-size:13px">و${ups.length - 8} كمان…</p>`;
    }
    html += `</div>`;

    // الأهداف
    if (db.goals.length) {
      html += `<div class="card"><div class="card-title"><h3>🎯 أهدافك</h3><button class="link" data-act="tab" data-tab="goals">الكل</button></div><div class="jar-row">
        ${db.goals.slice(0, 3).map((g) => { const s = goalStats(g); return `<button data-act="openGoal" data-id="${g.id}">
          ${jarSVG(s.pct, 'mini')}<b>${esc(g.name)}</b><small>${Math.floor(s.pct)}%</small></button>`; }).join('')}
      </div></div>`;
    }

    // مصاريف الشهر
    const cmap = catMap();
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
        const c = cmap.get(cid) || cmap.get('other');
        return `<button class="row" data-act="openCat" data-id="${esc(cid)}"><div class="emoji">${esc(c.icon)}</div><div class="grow"><div class="t">${esc(c.name)}</div>
          <div class="bar"><i style="width:${(amt / top[0][1]) * 100}%"></i></div></div><div class="end">${money(amt)}</div></button>`;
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
        <div class="grow"><div class="t">${esc(p.name)}</div><div class="s">${p.pay && b < 0 ? `📅 ${nf.format(p.pay.amount)} ${PAY_FREQS[p.pay.freq].label}` : last ? 'آخر حركة ' + fDate(last) : 'مفيش حركات'}</div></div>
        <div class="end">${b === 0 ? '<span class="badge">خالص</span>' : `<div class="${b > 0 ? 'pos' : 'neg'}">${money(b)}</div><small>${b > 0 ? 'ليك' : 'عليك'}</small>`}</div>
      </button>`).join('')}</div>`;
  }

  // صافي موقفك: معايا + محوّش + اللي ليّا − اللي عليّا
  function netCard() {
    const d = debtTotals(), pl = planTotals();
    const hasW = db.wallets.length > 0, cash = cashTotal(), saved = savedTotal();
    const bal = balances(), monthEnd = monthEndOf(today().slice(0, 7));
    let split = 0, dueNow = 0;
    for (const p of db.people) {
      const b = bal.get(p.id) || 0;
      if (!debtPlan(p, b)) continue;
      split = r2(split - b);
      dueNow = r2(dueNow + sum(debtDue(p, monthEnd, b), (x) => x.amt));
    }
    const later = r2(split - dueNow);
    const worth = r2((hasW ? cash : 0) + saved + d.mine + pl.inRem - (d.owe - later) - pl.outRem);
    const row = (label, amt, sign, cls, attrs = '') => `<${attrs ? 'button' : 'div'} class="row" ${attrs}><div class="grow"><div class="t">${label}</div></div><div class="end ${cls}">${money(amt, sign)}</div></${attrs ? 'button' : 'div'}>`;
    return `<div class="card"><div class="card-title"><h3>صافي موقفك</h3></div><div class="rows">
      ${hasW ? row('💵 معايا', cash, cash < 0 ? '−' : '', '') : ''}
      ${saved > 0 ? row('🎯 محوّش', saved, '+', 'pos', 'data-act="tab" data-tab="goals"') : ''}
      ${row('ديون ليّا عند الناس', d.mine, '+', 'pos', 'data-act="seg" data-name="debtFilter" data-v="mine"')}
      ${row('أقساط ليّا متبقية', pl.inRem, '+', 'pos', 'data-act="goPlans" data-dir="in"')}
      ${row('ديون عليّا للناس', r2(d.owe - split), '−', 'neg', 'data-act="seg" data-name="debtFilter" data-v="owe"')}
      ${split > 0 ? row('📅 متقسّط — المطلوب الشهر ده', dueNow, '−', 'neg', 'data-act="seg" data-name="debtFilter" data-v="owe"') : ''}
      ${row('أقساط عليّا متبقية', pl.outRem, '−', 'neg', 'data-act="goPlans" data-dir="out"')}
      <div class="row total"><div class="grow"><div class="t">${split > 0 ? 'الصافي بعد المطلوب منك دلوقتي' : hasW ? 'الصافي لو لمّيت اللي ليك وسدّدت اللي عليك' : 'الصافي (ليّا − عليّا)'}</div></div>
        <div class="end ${worth < 0 ? 'neg' : 'pos'}">${money(worth, worth < 0 ? '−' : '')}</div></div>
    </div>${later > 0 ? `<p class="hint" style="margin:6px 0 0">وفيه ${moneyTxt(later)} متأجلين للشهور الجاية (مش محسوبين فوق).</p>` : ''}</div>`;
  }

  function viewDebts() {
    if (!db.people.length) {
      return empty('🤝', 'مفيش ديون متسجلة', 'سجّل أي حد سلّفته أو استلفت منه، وأنا أحسبلك الباقي.',
        `<button class="btn primary" data-act="addTx">➕ أول حركة</button>`);
    }
    return `${netCard()}
      ${seg('debtFilter', ui.debtFilter, [['all', 'الكل'], ['mine', 'ليّا'], ['owe', 'عليّا'], ['zero', 'خالصين']])}
      ${db.people.length > 5 ? `<input id="peopleSearch" class="search" type="search" placeholder="🔍 دوّر على اسم…" autocomplete="off">` : ''}
      <div class="card" id="peopleList" style="padding-block:4px">${peopleListHTML()}</div>`;
  }

  const balLabel = (b) => (b > 0 ? `ليك ${moneyTxt(b)}` : b < 0 ? `عليك ${moneyTxt(b)}` : 'خالص ✅');

  function personSheet(pid) {
    const p = db.people.find((x) => x.id === pid);
    if (!p) return '';
    const b = balances().get(pid) || 0;
    const cls = b > 0 ? 'pos' : b < 0 ? 'neg' : '';
    // السجل مع الرصيد بعد كل حركة
    let run = 0;
    const rows = db.tx.filter((t) => t.pid === pid)
      .sort((a, c) => a.date.localeCompare(c.date) || (a.created || 0) - (c.created || 0))
      .map((t) => { run = r2(run + TX_KINDS[t.kind].sign * t.amount); return { t, run }; })
      .reverse();
    const acts = b > 0 ? [['repaid', '💵 رجّعلي', 'primary'], ['lend', '➕ سلّفته تاني', '']]
      : b < 0 ? [['payback', '💵 رجّعتله', 'primary'], ['borrow', '➕ استلفت تاني', '']]
      : [['lend', '➕ سلّفته', ''], ['borrow', '➕ استلفت منه', '']];
    return `<div class="person-top">
        <div class="avatar ${cls}">${esc([...p.name.trim()][0] || '؟')}</div>
        <div class="grow"><h2>${esc(p.name)}</h2>${p.phone ? `<a class="link" href="tel:${esc(p.phone)}"><bdi>${esc(p.phone)}</bdi></a>` : ''}</div>
      </div>
      <div class="bal-card ${cls}">
        <div class="k">${b > 0 ? 'ليك عنده' : b < 0 ? 'عليك ليه' : 'الحساب خالص ✅'}</div>
        <div class="v ${cls}">${money(b)}</div>
      </div>
      <div style="text-align:center;margin:-6px 0 12px"><button class="mini-btn" data-act="fixBalance" data-id="${pid}">🛠 الرقم مش مظبوط؟ ظبّطه</button></div>
      ${b < 0 ? payCard(p, b) : ''}
      <div class="btn-row">${acts.map(([k, l, c]) => `<button class="btn ${c}" data-act="addTx" data-pid="${pid}" data-kind="${k}">${l}</button>`).join('')}</div>
      <h3>السجل</h3>
      ${rows.length ? `<div class="card" style="padding-block:2px"><div class="rows">${rows.map(({ t, run: r }) => {
        const sg = TX_KINDS[t.kind].sign;
        return `<button class="row" data-act="editTx" data-id="${t.id}">
          <div class="grow"><div class="t">${txLabel(t)}${t.note ? ' · ' + esc(t.note) : ''}</div>
            <div class="s">${fDate(t.date)}${t.wallet ? ' · ' + esc(walletName(t.wallet)) : ''}</div></div>
          <div class="end"><div class="${sg > 0 ? 'pos' : 'neg'}">${money(t.amount, sg > 0 ? '+' : '−')}</div>
            <small class="muted">${r === 0 ? 'بقى خالص' : 'بقى ' + balLabel(r)}</small></div>
        </button>`;
      }).join('')}</div></div><p class="hint" style="margin-top:6px">دوس على أي حركة عشان تعدّلها أو تمسحها.</p>` : '<p class="muted">مفيش حركات لسه.</p>'}
      <div class="link-row">
        <button class="link" data-act="sharePerson" data-id="${pid}">📤 كشف حساب</button>
        <button class="link" data-act="editPerson" data-id="${pid}">✏️ تعديل البيانات</button>
      </div>`;
  }

  // السلف الجديدة غالبًا بتكون ديون قديمة بتتسجل، فمبتأثرش على الرصيد إلا لو اخترت.
  // السداد غالبًا بيحصل دلوقتي، فبيتخصم/يتزود من المحفظة الأساسية.
  const txDefaultWallet = (kind) => (kind === 'repaid' || kind === 'payback' ? mainWallet() || '' : '');
  const TX_MOVE = {
    lend:    { q: 'الفلوس دي طلعت من محفظتك دلوقتي؟', yes: 'أيوه، طلعت من', dir: -1 },
    repaid:  { q: 'الفلوس دي دخلت في إيدك؟',          yes: 'أيوه، دخلت في', dir: +1 },
    borrow:  { q: 'الفلوس دي دخلت في إيدك دلوقتي؟',   yes: 'أيوه، دخلت في', dir: +1 },
    payback: { q: 'الفلوس دي طلعت من محفظتك؟',       yes: 'أيوه، طلعت من', dir: -1 },
  };

  function txForm({ pid = '', kind = 'lend', id = '', amt = '' } = {}) {
    const t = id ? db.tx.find((x) => x.id === id) : null;
    if (t) { pid = t.pid; kind = t.kind; }
    const p = pid && db.people.find((x) => x.id === pid);
    const wSel = t ? (t.wallet || '') : txDefaultWallet(kind);
    return `<form data-form="tx" autocomplete="off">
      <h2>${t ? 'تعديل حركة' : p ? esc(p.name) : 'دين أو سداد'}</h2>
      <input type="hidden" name="pid" value="${esc(pid)}">
      <input type="hidden" name="id" value="${esc(id)}">
      ${p ? '' : `<label class="field"><span>الاسم</span><input name="name" list="peopleNames" required placeholder="اسم الشخص">
        <datalist id="peopleNames">${db.people.map((x) => `<option value="${esc(x.name)}">`).join('')}</datalist></label>`}
      <div class="chips kinds">${Object.entries(TX_KINDS).map(([k, v]) =>
        `<label><input type="radio" name="kind" value="${k}" ${k === kind ? 'checked' : ''}><span>${v.label}</span></label>`).join('')}</div>
      <label class="field amount"><span>المبلغ</span><input name="amount" inputmode="decimal" placeholder="0" required value="${t ? t.amount : amt}" ${p && !t && !amt ? 'autofocus' : ''}></label>
      <div style="text-align:center;margin:-4px 0 10px"><button type="button" class="mini-btn" id="txFill" data-act="txFill" hidden></button></div>
      <div class="effect" id="txEffect"></div>
      <div class="two">
        ${dateField('date', t ? t.date : today())}
        <label class="field"><span>ملاحظة</span><input name="note" placeholder="اختياري" value="${esc(t?.note)}"></label>
      </div>
      ${db.wallets.length ? `<div class="field"><span id="txQ">${TX_MOVE[kind].q}</span>
        <select name="wallet" ${t ? 'data-touched="1"' : ''}>
          <option value="" ${wSel === '' ? 'selected' : ''}>لا — دين قديم، ميأثرش على رصيدي</option>
          ${db.wallets.map((w) => `<option value="${w.id}" ${w.id === wSel ? 'selected' : ''} data-yes="1">${TX_MOVE[kind].yes} ${esc(w.icon)} ${esc(w.name)}</option>`).join('')}
        </select></div>` : ''}
      <button class="btn primary block">حفظ</button>
      ${t ? `<button type="button" class="btn danger block" style="margin-top:10px" data-act="delTx" data-id="${t.id}">حذف الحركة</button>` : ''}
    </form>`;
  }

  // معاينة لحظية قبل الحفظ: حساب الشخص هيبقى كام، ورصيدك هيتغير ولا لأ
  function updateTxForm(f, kindChanged) {
    const kind = f.kind.value, mv = TX_MOVE[kind];
    const sel = f.wallet;
    if (sel) {
      $('#txQ').textContent = mv.q;
      for (const o of sel.options) if (o.dataset.yes) {
        const w = db.wallets.find((x) => x.id === o.value);
        o.textContent = `${mv.yes} ${w.icon} ${w.name}`;
      }
      if (kindChanged && !sel.dataset.touched) sel.value = txDefaultWallet(kind);
    }
    const amt = parseAmount(f.amount.value) || 0;
    const t = f.id.value ? db.tx.find((x) => x.id === f.id.value) : null;
    let pid = f.pid.value;
    const typed = f.name ? f.name.value.trim() : '';
    if (!pid && typed) pid = db.people.find((x) => x.name.trim() === typed)?.id || '';
    let pb = pid ? (balances().get(pid) || 0) : 0;
    if (t) pb = r2(pb - TX_KINDS[t.kind].sign * t.amount); // من غير الحركة اللي بتتعدل
    const pAfter = r2(pb + TX_KINDS[kind].sign * amt);
    const who = pid ? esc(db.people.find((x) => x.id === pid).name) : typed ? esc(typed) + ' <small>(جديد)</small>' : 'الشخص';
    const fmtW = (x) => `${x < 0 ? '−' : ''}${moneyTxt(x)}`;
    let html = `<div class="eff"><span>👤 ${who}</span><b>${balLabel(pb)} ← <span class="${pAfter > 0 ? 'pos' : pAfter < 0 ? 'neg' : ''}">${balLabel(pAfter)}</span></b></div>`;
    if (pb !== 0 && pAfter !== 0 && Math.sign(pAfter) !== Math.sign(pb)) html += `<div class="eff warn">⚠️ المبلغ أكبر من الباقي، والحساب هيتقلب</div>`;
    if (sel) {
      if (!sel.value) html += `<div class="eff"><span>💼 رصيدك</span><b>مش هيتغير</b></div>`;
      else {
        let wbal = walletBalances().get(sel.value) || 0;
        if (t && t.wallet === sel.value) wbal = r2(wbal + TX_KINDS[t.kind].sign * t.amount);
        html += `<div class="eff"><span>${esc(walletName(sel.value))}</span><b>${fmtW(wbal)} ← ${fmtW(r2(wbal + mv.dir * amt))}</b></div>`;
      }
    }
    if (!t && kind === 'payback' && amt > 0 && pid) html += payEffect(db.people.find((x) => x.id === pid), amt, pb, pAfter, !!sel?.value);
    $('#txEffect').innerHTML = html;
    const fill = $('#txFill');
    const canFill = (kind === 'repaid' && pb > 0) || (kind === 'payback' && pb < 0);
    fill.hidden = !canFill;
    if (canFill) { fill.dataset.v = Math.abs(pb); fill.textContent = `سدّد الباقي كله (${moneyTxt(pb)})`; }
  }

  function fixForm(pid) {
    const p = db.people.find((x) => x.id === pid);
    const b = balances().get(pid) || 0;
    return `<form data-form="fix" autocomplete="off">
      <h2>تظبيط المبلغ — ${esc(p.name)}</h2>
      <p class="hint" style="margin-top:-6px">اكتب الرقم الصح، والفرق يتسجل لوحده. رصيد فلوسك مش هيتغير.</p>
      <input type="hidden" name="pid" value="${pid}">
      <div class="chips kinds">${[['owe', 'عليّا ليه'], ['mine', 'ليّا عنده']].map(([v, l]) =>
        `<label><input type="radio" name="side" value="${v}" ${(b > 0 ? 'mine' : 'owe') === v ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>
      <label class="field amount"><span>المبلغ الصح كام؟</span><input name="actual" inputmode="decimal" placeholder="0" value="${Math.abs(b)}" required autofocus></label>
      <div class="effect" id="fixEffect"></div>
      <label class="field"><span>سبب (اختياري)</span><input name="note" placeholder="مثلًا: نسيت أسجّل حاجة"></label>
      <button class="btn primary block">حفظ</button>
    </form>`;
  }

  // الرقم اللي المفروض الحساب يبقى عليه (موجب = ليّا، سالب = عليّا)
  function fixTarget(f) {
    const v = parseAmount(f.actual.value);
    return v >= 0 ? r2(f.side.value === 'mine' ? v : -v) : NaN;
  }

  function updateFixForm(f) {
    const b = balances().get(f.pid.value) || 0, to = fixTarget(f);
    $('#fixEffect').innerHTML = Number.isNaN(to) ? ''
      : `<div class="eff"><span>👤 الحساب</span><b>${balLabel(b)} ← <span class="${to > 0 ? 'pos' : to < 0 ? 'neg' : ''}">${balLabel(to)}</span></b></div>`;
  }

  function fixEntry(t) {
    return `<h2>تظبيط المبلغ</h2>
      <p>يوم ${fDate(t.date)} — الفرق ${moneyTxt(t.amount)}${t.note ? ' · ' + esc(t.note) : ''}</p>
      <button type="button" class="btn danger block" data-act="delTx" data-id="${t.id}">حذف التظبيط</button>`;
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
      ${pid ? `<button type="button" class="btn danger block" style="margin-top:10px" data-act="delPerson" data-id="${pid}">حذف ${esc(p.name)} وكل حركاته</button>` : ''}
    </form>`;
  }

  // ===================== الأقساط =====================
  function viewPlans() {
    const top = seg('planDir', ui.planDir, [['out', 'أقساط عليّا'], ['in', 'أقساط ليّا'], ['subs', 'مرتب واشتراكات']]);
    if (ui.planDir === 'subs') return top + viewSubs();
    if (!db.plans.some((p) => p.dir === ui.planDir)) {
      return top + empty('📅', 'مفيش أقساط', 'سجّل أي حاجة بتقسّطها، وأنا أعملك جدول المواعيد.',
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

    return `${top}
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
        <label class="field"><span>القسط كام؟</span><input name="amount" inputmode="decimal" required placeholder="0"></label>
        <label class="field"><span>كام قسط كلهم؟</span><input name="count" inputmode="numeric" required placeholder="12"></label>
      </div>
      <div class="two">
        <label class="field"><span>اتدفع منهم كام؟</span><input name="already" inputmode="numeric" placeholder="0"></label>
        <label class="field"><span>كل قد إيه</span><select name="freq">${Object.entries(FREQS).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('')}</select></label>
      </div>
      <div id="planDayWrap">${dayField(today().slice(8, 10).replace(/^0/, ''), 'this', 'القسط الجاي يوم كام؟')}</div>
      <label class="field"><span>المقدّم (لو فيه)</span><input name="down" inputmode="decimal" placeholder="0"></label>
      <div id="downWalletWrap">${walletField(undefined, { label: 'المقدّم طلع من', hint: 'لو اتدفع زمان اختار «ميأثرش على رصيدي».' })}</div>
      <label class="check" id="toExpWrap"><input type="checkbox" name="toExpense" checked> سجّل القسط في المصاريف لما أدفعه</label>
      <div class="preview" id="planPreview">اكتب القسط وعددهم.</div>
      <button class="btn primary block">حفظ</button>
    </form>`;
  }
  // القسط الجاي (اللي لسه مدفعش) وبعده الباقي، واللي قبله اتدفع
  function planNextDue(freq, day, first) {
    if (freq === 'w1') return first === 'next' ? addDays(today(), 7) : today();
    return firstDate(day, first);
  }
  function updatePlanPreview(f) {
    const a = parseAmount(f.amount.value), c = parseInt(parseAmount(f.count.value), 10), dn = parseAmount(f.down.value) || 0;
    const already = parseInt(parseAmount(f.already.value), 10) || 0;
    $('#toExpWrap').hidden = f.dir.value !== 'out';
    $('#downWalletWrap').hidden = !(dn > 0);
    $('#planDayWrap').querySelector('label.field').hidden = f.freq.value === 'w1';
    const pv = $('#planPreview');
    if (!(a > 0) || !(c > 0)) { pv.textContent = 'اكتب القسط وعددهم.'; return; }
    const step = FREQS[f.freq.value].step;
    const next = planNextDue(f.freq.value, f.day.value, f.first.value);
    const left = Math.max(0, c - already);
    pv.innerHTML = `الإجمالي: <b>${money(dn + a * c)}</b>${dn ? ` (مقدّم ${moneyTxt(dn)})` : ''}<br>`
      + (left ? `باقي <b>${left}</b> قسط = <b>${moneyTxt(a * left)}</b> · الجاي <b>${fDate(next)}</b> · الأخير <b>${fDate(step(next, left - 1))}</b>` : '<b>كله اتدفع ✓</b>');
  }

  // ===================== المصاريف =====================
  function viewExpenses() {
    const ym = ui.month, list = monthExp(ym), total = sum(list);
    const prev = sum(monthExp(shiftMonth(ym, -1)));
    const budget = sum(db.cats, (c) => c.budget || 0);
    const cm = catMap(), bc = byCat(list);
    let html = `<div class="month-nav">
      <button data-act="month" data-d="-1" aria-label="الشهر اللي فات">›</button>
      <h2>${fMonthFull(ym)}</h2>
      <button data-act="month" data-d="1" aria-label="الشهر الجاي">‹</button></div>
      <button class="btn block sum-btn" data-act="openSummary" data-ym="${ym}">📊 ملخص ${fMonth(ym)}</button>`;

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
      html += `<div class="card"><div class="card-title"><h3>حسب التصنيف</h3><button class="link" data-act="editCats">الميزانية</button></div>
        <p class="hint" style="margin:-4px 0 4px">دوس على أي تصنيف تشوف التفاصيل.</p><div class="rows">`;
      html += cats.map(({ c, amt }) => {
        const b = c.budget || 0;
        const pct = b > 0 ? Math.min(100, (amt / b) * 100) : total ? (amt / total) * 100 : 0;
        const cls = b > 0 ? (amt > b ? 'over' : pct > 85 ? 'near' : '') : '';
        const n = list.filter((e) => e.cat === c.id).length;
        return `<button class="row" data-act="openCat" data-id="${esc(c.id)}"><div class="emoji">${esc(c.icon)}</div><div class="grow">
          <div style="display:flex;justify-content:space-between;gap:8px"><span class="t">${esc(c.name)} <small>${n ? `· ${n} مرة` : ''}</small></span>${money(amt)}</div>
          <div class="bar ${cls}"><i style="width:${pct}%"></i></div>
          ${b > 0 ? `<div class="s">${amt > b ? `<span class="danger-t">عدّيت الميزانية (${moneyTxt(b)}) بـ ${moneyTxt(amt - b)}</span>` : `من ${moneyTxt(b)} · فاضل ${moneyTxt(b - amt)}`}</div>` : ''}
        </div><span class="chev">‹</span></button>`;
      }).join('');
      html += `</div></div>`;
    }

    if (!list.length) {
      html += empty('🧾', 'مفيش مصاريف الشهر ده', 'سجّل كل مصروف أول ما تصرفه.', `<button class="btn primary" data-act="addExpense">➕ مصروف</button>`);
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

  // صفحة التصنيف: صرفت فيه إيه وإمتى، ومقارنة بالشهور اللي فاتت
  function catSheet(cid, ym = ui.tab === 'expenses' ? ui.month : today().slice(0, 7)) {
    const c = catMap().get(cid) || { id: cid, icon: '❔', name: 'غير مصنف', budget: 0 };
    const list = monthExp(ym).filter((e) => e.cat === cid).sort((a, b) => b.date.localeCompare(a.date) || (b.created || 0) - (a.created || 0));
    const total = sum(list);
    const hist = Array.from({ length: 6 }, (_, i) => { const m = shiftMonth(ym, i - 5); return { m, amt: sum(monthExp(m).filter((e) => e.cat === cid)) }; });
    const max = Math.max(1, ...hist.map((h) => h.amt));
    const prev = hist[4].amt;
    const lim = c.target > 0 ? c.target : c.budget || 0;
    return `<h2>${esc(c.icon)} ${esc(c.name)}</h2>
      <div class="muted" style="margin:-10px 0 12px;font-size:14px">${fMonth(ym)}</div>
      <div class="stats">
        <div class="stat"><div class="k">${c.target > 0 ? 'اديت' : 'صرفت'}</div><div class="v">${money(total)}</div></div>
        <div class="stat"><div class="k">عدد المرات</div><div class="v">${list.length}</div></div>
      </div>
      ${lim > 0 ? `<div class="card"><div style="font-size:14px">${c.target > 0
        ? (total >= c.target ? `<span class="pos">✓ وصلت للمبلغ الشهري (${moneyTxt(c.target)})</span>` : `باقي <b>${moneyTxt(c.target - total)}</b> عشان توصل لـ ${moneyTxt(c.target)}`)
        : (total > c.budget ? `<span class="danger-t">عدّيت الميزانية (${moneyTxt(c.budget)}) بـ ${moneyTxt(total - c.budget)}</span>` : `من ميزانية ${moneyTxt(c.budget)} · فاضل ${moneyTxt(c.budget - total)}`)}</div>
        <div class="bar ${c.target > 0 ? '' : total > c.budget ? 'over' : total > c.budget * 0.85 ? 'near' : ''}"><i style="width:${Math.min(100, (total / lim) * 100)}%"></i></div></div>` : ''}
      <div class="card"><div class="card-title"><h3>آخر 6 شهور</h3>${prev > 0 ? `<small class="${total > prev ? 'neg' : 'pos'}">${total > prev ? 'أكتر' : total < prev ? 'أقل' : 'زي'} الشهر اللي فات${total !== prev ? ' بـ ' + moneyTxt(total - prev) : ''}</small>` : ''}</div>
        <div class="mini-chart">${hist.map((h) => `<div class="mc ${h.m === ym ? 'cur' : ''}"><span>${h.amt ? nf.format(Math.round(h.amt)) : ''}</span><i style="height:${Math.max(2, (h.amt / max) * 100)}%"></i><small>${Number(h.m.slice(5))}</small></div>`).join('')}</div></div>
      <h3>صرفت في إيه وإمتى</h3>
      ${list.length ? `<div class="card" style="padding-block:2px"><div class="rows">${list.map((e) => `
        <button class="row" data-act="editExpense" data-id="${e.id}" data-backcat="${esc(cid)}">
          <div class="grow"><div class="t">${esc(e.note || c.name)}</div><div class="s">${fDay(e.date)}${e.wallet ? ' · ' + esc(walletName(e.wallet)) : ''}${e.sub ? ' · 🔁 تلقائي' : ''}</div></div>
          <div class="end">${money(e.amount)}</div></button>`).join('')}</div></div>` : '<p class="muted">مفيش حاجة في الشهر ده.</p>'}
      <button class="btn primary block" style="margin-top:12px" data-act="addExpense" data-cat="${esc(cid)}" data-backcat="${esc(cid)}">➕ ${c.target > 0 ? 'سجّل مبلغ' : 'مصروف'} في ${esc(c.name)}</button>
      ${c.target > 0 ? `<div class="btn-row"><button class="btn" data-act="addMonthly" data-id="${esc(cid)}">✏️ المبلغ الشهري</button>
        <button class="btn danger" data-act="stopMonthly" data-id="${esc(cid)}">🗑 حذف البند</button></div>` : ''}`;
  }

  function expenseForm(id = '', presetWallet, presetCat) {
    const e = id ? db.expenses.find((x) => x.id === id) : null;
    const wSel = e ? (e.wallet || '') : presetWallet;
    const cat = e ? e.cat : presetCat && db.cats.some((c) => c.id === presetCat) ? presetCat : (db.settings.lastCat && db.cats.some((c) => c.id === db.settings.lastCat) ? db.settings.lastCat : db.cats[0]?.id);
    const date = e ? e.date : (ui.tab === 'expenses' && ui.month !== today().slice(0, 7) ? ui.month + '-01' : today());
    return `<form data-form="expense" autocomplete="off">
      <h2>${e ? 'تعديل مصروف' : 'مصروف جديد'}</h2>
      <input type="hidden" name="id" value="${esc(id)}">
      <label class="field amount"><span>المبلغ</span><input name="amount" inputmode="decimal" placeholder="0" required value="${e ? e.amount : ''}" ${e ? '' : 'autofocus'}></label>
      <div class="chips">${db.cats.map((c) =>
        `<label><input type="radio" name="cat" value="${esc(c.id)}" ${c.id === cat ? 'checked' : ''}><span>${esc(c.icon)} ${esc(c.name)}</span></label>`).join('')}</div>
      <div class="two">
        ${dateField('date', date)}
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
      <p class="hint">حط حد أقصى في الشهر لأي تصنيف (أو سيبه 0).</p>
      <div class="cat-edit muted" style="font-size:13px;border:0;padding-bottom:0"><span>رمز</span><span>الاسم</span><span>الميزانية</span><span></span></div>
      ${db.cats.map((c) => `<div class="cat-edit">
        <input class="ic" name="icon_${esc(c.id)}" value="${esc(c.icon)}" maxlength="4">
        <input name="name_${esc(c.id)}" value="${esc(c.name)}" required>
        <input name="budget_${esc(c.id)}" value="${c.budget || ''}" inputmode="decimal" placeholder="0">
        ${['inst', 'other', 'subs'].includes(c.id) ? '<span></span>' : `<button type="button" class="del-btn" data-act="delCat" data-id="${esc(c.id)}" aria-label="حذف">🗑</button>`}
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
        <p class="hint">🔊 الأصوات</p>
        ${seg('sound', s.sound || 'on', [['on', 'شغالة'], ['off', 'مقفولة']])}
        <p class="hint">✨ الحركة</p>
        ${seg('motion', s.motion || 'on', [['on', 'شغالة'], ['off', 'هادية']])}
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

  // ===================== المتكرر: مرتب (دخل ثابت) + اشتراكات =====================
  const SUB_FREQS = {
    m1: { label: 'شهري', at: (s, k) => addMonths(s, k), perMonth: (a) => a },
    y1: { label: 'سنوي', at: (s, k) => addMonths(s, k * 12), perMonth: (a) => a / 12 },
    w1: { label: 'أسبوعي', at: (s, k) => addDays(s, k * 7), perMonth: (a) => (a * 52) / 12 },
  };
  const SUB_ICONS = ['🔁', '📺', '🎵', '☁️', '📶', '🏋️', '📱', '💻', '🎮', '📰'];
  const INC_ICONS = ['💼', '💰', '🏦', '🏠', '💻', '🧾'];
  const isInc = (s) => s.dir === 'in';
  const subFreq = (s) => SUB_FREQS[s.freq] || SUB_FREQS.m1;
  const subDate = (s, k) => (s.freq === 'w1' ? subFreq(s).at(s.start, k) : withDay(subFreq(s).at(s.start, k), s.day));
  const subNext = (s) => subDate(s, s.posted || 0);
  const subHist = (s) => (isInc(s) ? db.moves.filter((m) => m.type === 'income' && m.sub === s.id) : db.expenses.filter((e) => e.sub === s.id))
    .sort((a, b) => b.date.localeCompare(a.date));

  // المرتب لما ينزل: نفتكره عشان نعرض «حوّش الأول»
  function notePay(name, amount, date, wallet) {
    const p = db.settings.payFirst;
    if (daysBetween(date, today()) > 10) return;
    if (!p || date > p.date || (date === p.date && amount > p.amount)) db.settings.payFirst = { name, amount, date, wallet };
  }
  // أي مرتب أو اشتراك جه ميعاده بيتسجل لوحده
  function postDueSubs() {
    const t = today();
    const posted = [];
    for (const s of db.subs) {
      if (s.active === false) continue;
      for (let guard = 0; guard < 200; guard++) {
        const d = subNext(s);
        if (d > t) break;
        const wallet = s.wallet && db.wallets.some((w) => w.id === s.wallet) ? s.wallet : null;
        if (isInc(s)) {
          db.moves.push({ id: uid(), type: 'income', wallet: wallet || mainWallet(), amount: s.amount, date: d, note: s.name, sub: s.id, created: Date.now() });
          posted.push(`💰 ${s.name}`);
          notePay(s.name, s.amount, d, wallet || mainWallet());
        } else {
          const cat = db.cats.some((c) => c.id === s.cat) ? s.cat : db.cats.some((c) => c.id === 'subs') ? 'subs' : 'other';
          db.expenses.push({ id: uid(), amount: s.amount, cat, date: d, note: s.name, wallet, sub: s.id, created: Date.now() });
          posted.push(`🔁 ${s.name}`);
        }
        s.posted = (s.posted || 0) + 1;
      }
    }
    if (posted.length) save();
    return posted;
  }

  function subRow(s) {
    const inc = isInc(s), off = s.active === false;
    return `<button class="row" data-act="openSub" data-id="${s.id}">
      <div class="emoji">${esc(s.icon || (inc ? '💼' : '🔁'))}</div>
      <div class="grow"><div class="t">${esc(s.name)}</div>
        <div class="s">${off ? 'موقوف' : `${subFreq(s).label} · ${inc ? 'بينزل' : 'بيتخصم'} ${whenLabel(subNext(s))}`}</div></div>
      <div class="end ${off ? 'muted' : inc ? 'pos' : 'neg'}">${money(s.amount)}</div></button>`;
  }

  function viewSubs() {
    const on = (s) => s.active !== false;
    const sorted = (arr) => [...arr].sort((a, b) => on(b) - on(a) || subNext(a).localeCompare(subNext(b)));
    const incs = sorted(db.subs.filter(isInc)), outs = sorted(db.subs.filter((s) => !isInc(s)));
    const pm = (arr) => r2(arr.filter(on).reduce((x, s) => x + subFreq(s).perMonth(s.amount), 0));
    return `<div class="stats">
        <div class="stat"><div class="k">دخل ثابت في الشهر</div><div class="v pos">${money(pm(incs))}</div></div>
        <div class="stat"><div class="k">اشتراكات في الشهر</div><div class="v neg">${money(pm(outs))}</div></div>
      </div>
      <div class="section-h"><h3>💼 مرتب ودخل ثابت</h3><button class="link" data-act="addSub" data-dir="in">➕ إضافة</button></div>
      ${incs.length ? `<div class="card" style="padding-block:2px"><div class="rows">${incs.map(subRow).join('')}</div></div>`
        : `<button class="card hint-card" data-act="addSub" data-dir="in">💼 ضيف مرتبك، وهيتسجل لوحده كل شهر في ميعاده</button>`}
      <div class="section-h" style="margin-top:18px"><h3>🔁 اشتراكات</h3><button class="link" data-act="addSub" data-dir="out">➕ إضافة</button></div>
      ${outs.length ? `<div class="card" style="padding-block:2px"><div class="rows">${outs.map(subRow).join('')}</div></div>`
        : `<button class="card hint-card" data-act="addSub" data-dir="out">🔁 نت، باقة، برنامج، جيم… بتتخصم لوحدها كل شهر</button>`}`;
  }

  function subSheet(id) {
    const s = db.subs.find((x) => x.id === id);
    if (!s) return '';
    const inc = isInc(s), hist = subHist(s);
    const pm = subFreq(s).perMonth(s.amount);
    return `<div class="sheet-head"><div class="avatar big">${esc(s.icon || (inc ? '💼' : '🔁'))}</div><h2>${esc(s.name)}</h2>
        <span class="badge ${s.active === false ? '' : 'pos'}">${s.active === false ? 'موقوف' : 'شغال'}</span></div>
      <div class="stats">
        <div class="stat"><div class="k">${subFreq(s).label}</div><div class="v ${inc ? 'pos' : 'neg'}">${money(s.amount)}</div></div>
        <div class="stat"><div class="k">في السنة</div><div class="v">${money(pm * 12)}</div></div>
      </div>
      ${s.active !== false ? `<div class="preview">${inc ? 'هينزل' : 'هيتخصم'} <b>${fDate(subNext(s))}</b> (${whenLabel(subNext(s))})${s.wallet ? ` ${inc ? 'في' : 'من'} ${esc(walletName(s.wallet))}` : ''}</div>` : ''}
      <h3>${inc ? 'نزل قبل كده' : 'اتخصم قبل كده'} (${hist.length})</h3>
      ${hist.length ? `<div class="card" style="padding-block:2px"><div class="rows">${hist.slice(0, 24).map((e) => `<div class="row"><div class="grow"><div class="t">${fDay(e.date)}</div></div><div class="end">${money(e.amount)}</div></div>`).join('')}</div></div>` : '<p class="muted">لسه.</p>'}
      <div class="btn-row">
        <button class="btn" data-act="editSub" data-id="${id}">✏️ تعديل</button>
        <button class="btn" data-act="toggleSub" data-id="${id}">${s.active === false ? '▶️ شغّله' : '⏸ وقّفه'}</button>
      </div>
      <button class="btn danger block" style="margin-top:10px" data-act="delSub" data-id="${id}">حذف</button>`;
  }

  function subForm(id = '', dir = 'out') {
    const s = id ? db.subs.find((x) => x.id === id) : null;
    if (s) dir = s.dir || 'out';
    const inc = dir === 'in';
    const icons = inc ? INC_ICONS : SUB_ICONS;
    const icon = s?.icon || icons[0];
    const day = s ? (s.day || Number(s.start.slice(8))) : Number(today().slice(8));
    const month = s ? (s.month || Number(s.start.slice(5, 7))) : Number(today().slice(5, 7));
    const freq = s?.freq || 'm1';
    const names = inc ? ['المرتب', 'إيجار', 'معاش', 'شغل إضافي'] : ['نت البيت', 'باقة الموبايل', 'جيم', 'iCloud', 'Netflix', 'Spotify', 'ChatGPT', 'Claude'];
    return `<form data-form="sub" autocomplete="off">
      <h2>${s ? 'تعديل' : inc ? '💼 مرتب / دخل ثابت' : '🔁 اشتراك جديد'}</h2>
      <input type="hidden" name="id" value="${esc(id)}"><input type="hidden" name="dir" value="${dir}">
      <label class="field"><span>اسمه</span><input name="name" required value="${esc(s?.name || (inc ? 'المرتب' : ''))}" list="subNames" placeholder="${inc ? 'المرتب' : 'نت البيت، باقة، جيم…'}">
        <datalist id="subNames">${names.map((n) => `<option value="${n}">`).join('')}</datalist></label>
      <div class="chips">${icons.map((i) => `<label><input type="radio" name="icon" value="${i}" ${i === icon ? 'checked' : ''}><span style="font-size:20px">${i}</span></label>`).join('')}</div>
      <div class="two">
        <label class="field amount sm"><span>المبلغ</span><input name="amount" inputmode="decimal" required placeholder="0" value="${s ? s.amount : ''}" ${s ? '' : 'autofocus'}></label>
        <label class="field"><span>كل قد إيه</span><select name="freq">${Object.entries(SUB_FREQS).map(([k, v]) => `<option value="${k}" ${freq === k ? 'selected' : ''}>${v.label}</option>`).join('')}</select></label>
      </div>
      <div id="subDayWrap">${dayField(day, s ? 'next' : 'this', inc ? 'بينزل يوم كام؟' : 'بيتخصم يوم كام؟')}</div>
      <label class="field" id="subMonthWrap" ${freq === 'y1' ? '' : 'hidden'}><span>في شهر رقم كام؟</span><input name="month" inputmode="numeric" maxlength="2" value="${month}"></label>
      <p class="hint">${inc ? 'لو نزل الشهر ده خلاص اختار «الجاي».' : 'لو اتدفع الشهر ده خلاص اختار «الجاي».'}</p>
      ${walletField(s ? (s.wallet || (inc ? undefined : '')) : undefined, { label: inc ? 'بينزل في' : 'بيتخصم من', none: !inc })}
      <button class="btn primary block">حفظ</button>
    </form>`;
  }
  function updateSubForm(f) {
    $('#subMonthWrap').hidden = f.freq.value !== 'y1';
    $('#subDayWrap').querySelector('label.field').hidden = f.freq.value === 'w1';
  }
  function subStart(freq, day, month, first) {
    if (freq === 'w1') return first === 'next' ? addDays(today(), 7) : today();
    if (freq === 'y1') {
      const y = Number(thisYear()), m = Math.max(1, Math.min(12, month || 1));
      const iso = `${y}-${pad(m)}-${pad(Math.min(day, new Date(y, m, 0).getDate()))}`;
      return first === 'next' ? addMonths(iso, 12) : iso;
    }
    return firstDate(day, first);
  }

  // ===================== التحويش =====================
  const GOAL_ICONS = ['🎯', '🏠', '🚗', '💍', '✈️', '📱', '🕋', '🛡️', '🎓', '💻'];
  const savedFor = (gid) => r2(db.moves.filter((m) => m.type === 'save' && m.goal === gid).reduce((s, m) => s + m.amount, 0));
  const savedTotal = () => r2(db.goals.reduce((s, g) => s + savedFor(g.id), 0));

  function goalStats(g) {
    const t = today(), ym = t.slice(0, 7);
    const mv = db.moves.filter((m) => m.type === 'save' && m.goal === g.id);
    const saved = r2(mv.reduce((s, m) => s + m.amount, 0));
    const savedMonth = r2(mv.filter((m) => !m.initial && m.date.startsWith(ym)).reduce((s, m) => s + m.amount, 0));
    const rem = r2(Math.max(0, g.target - saved));
    const pct = g.target > 0 ? Math.min(100, (saved / g.target) * 100) : 0;
    const done = g.target > 0 && rem <= 0;
    let perDay = 0, monthNeed = 0, finish = null, late = false, daysLeft = null;
    if (!done && g.deadline) {
      daysLeft = daysBetween(t, g.deadline);
      late = daysLeft < 0;
      perDay = r2(rem / Math.max(1, daysLeft + 1));
      const [dy, dm] = g.deadline.split('-').map(Number), [ty, tm] = ym.split('-').map(Number);
      const monthsLeft = Math.max(1, dy * 12 + dm - (ty * 12 + tm) + 1);
      monthNeed = Math.ceil((rem + savedMonth) / monthsLeft); // المطلوب في الشهر ده بالكامل
    } else if (!done && g.monthly > 0) {
      monthNeed = g.monthly;
      perDay = r2((g.monthly * 12) / 365);
      const afterThis = Math.max(0, rem - Math.max(0, g.monthly - savedMonth));
      finish = addMonths(ym + '-01', Math.ceil(afterThis / g.monthly)).slice(0, 7);
    }
    const monthLeft = done ? 0 : r2(Math.min(rem, Math.max(0, monthNeed - savedMonth)));
    return { saved, savedMonth, rem, pct, done, perDay, monthNeed, monthLeft, finish, late, daysLeft };
  }

  const monthsUntil = (iso) => Math.max(0, Math.round(daysBetween(today(), iso) / 30.44));
  function monthsLabel(n) {
    if (n <= 1) return 'شهر';
    if (n === 2) return 'شهرين';
    if (n <= 10) return `${n} شهور`;
    if (n === 12) return 'سنة';
    if (n === 24) return 'سنتين';
    return `${n} شهر`;
  }
  function goalPlanText(g, s) {
    if (s.done) return '🎉 وصلت للهدف!';
    if (g.deadline) {
      if (s.late) return `<span class="danger-t">المدة خلصت — باقي ${moneyTxt(s.rem)}</span>`;
      return `عشان توصل خلال <b>${monthsLabel(monthsUntil(g.deadline))}</b>: حوّش <b>${moneyTxt(Math.ceil(s.perDay))} في اليوم</b> أو <b>${moneyTxt(Math.ceil(s.monthNeed))} في الشهر</b>`;
    }
    if (g.monthly > 0) {
      const n = monthsUntil(s.finish + '-01');
      return `لو حوّشت <b>${moneyTxt(g.monthly)} في الشهر</b> (≈ ${moneyTxt(Math.ceil(s.perDay))} في اليوم) هتوصل خلال <b>${monthsLabel(Math.max(1, n + 1))}</b>`;
    }
    return 'قولّي خلال كام شهر أو هتحوّش كام في الشهر، وأنا أحسبلك.';
  }

  // برطمان 3D بيتملي دهب على قد اللي اتحوّش
  let jarSeq = 0;
  function jarSVG(pct, cls = '') {
    const n = ++jarSeq;
    const level = pct <= 0 ? 0 : Math.max(5, Math.min(100, pct));
    const top = 120 - (level / 100) * 82;
    const body = 'M30 24 H70 V30 C70 36 88 38 88 52 V106 C88 118 78 124 66 124 H34 C22 124 12 118 12 106 V52 C12 38 30 36 30 30 Z';
    const coin = (x, y) => `<ellipse cx="${x}" cy="${y}" rx="11" ry="4.2" fill="url(#c${n})" stroke="#92600a" stroke-width=".7"/>`;
    const coins = level
      ? [[28, 2], [50, -1], [71, 2], [39, 5], [62, 5]].map(([x, d]) => coin(x, top + d)).join('')
        + [[30, 116], [52, 118], [72, 115], [40, 109], [64, 108]].filter(([, y]) => y > top + 8).map(([x, y]) => coin(x, y)).join('')
      : '';
    return `<svg class="jar ${cls}" viewBox="0 0 100 136" aria-hidden="true">
      <defs>
        <clipPath id="k${n}"><path d="${body}"/></clipPath>
        <linearGradient id="f${n}" x1="0" x2="1"><stop offset="0" stop-color="#d97706"/><stop offset=".35" stop-color="#fcd34d"/><stop offset=".65" stop-color="#f59e0b"/><stop offset="1" stop-color="#92400e"/></linearGradient>
        <linearGradient id="c${n}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fef3c7"/><stop offset="1" stop-color="#f59e0b"/></linearGradient>
        <linearGradient id="g${n}" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity=".34"/><stop offset=".25" stop-color="#fff" stop-opacity=".06"/><stop offset=".75" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></linearGradient>
        <linearGradient id="l${n}" x1="0" x2="1"><stop offset="0" stop-color="#0f766e"/><stop offset=".35" stop-color="#5eead4"/><stop offset="1" stop-color="#115e59"/></linearGradient>
      </defs>
      <ellipse cx="50" cy="129" rx="36" ry="5.5" fill="#000" opacity=".22"/>
      <path d="${body}" class="jar-back"/>
      <g clip-path="url(#k${n})">
        <g class="jar-fill">
        ${level ? `<rect x="0" y="${top}" width="100" height="${130 - top}" fill="url(#f${n})"/><ellipse cx="50" cy="${top}" rx="42" ry="6" fill="#fde68a"/>` : ''}
        ${coins}
        </g>
        <rect x="0" y="20" width="100" height="110" fill="url(#g${n})"/>
        <rect x="19" y="50" width="7" height="58" rx="3.5" fill="#fff" opacity=".38"/>
      </g>
      <path d="${body}" class="jar-glass"/>
      <rect x="25" y="12" width="50" height="14" rx="4" fill="url(#l${n})"/>
      <ellipse cx="50" cy="12.5" rx="25" ry="4" fill="#99f6e4"/>
      <ellipse class="drop-coin" cx="50" cy="0" rx="10" ry="4" fill="url(#c${n})" stroke="#92600a" stroke-width=".8" style="--to:${Math.min(top, 112)}px"/>
    </svg>`;
  }

  function goalCard(g) {
    const s = goalStats(g);
    const line = s.done ? '<span class="pos">🎉 اكتمل</span>'
      : s.late ? '<span class="danger-t">المدة خلصت</span>'
      : s.perDay > 0 ? `حوّش ${moneyTxt(Math.ceil(s.perDay))} في اليوم` : 'دوس وحدد المدة';
    return `<button class="card jar-card" data-act="openGoal" data-id="${g.id}">
      ${jarSVG(s.pct)}
      <b>${esc(g.icon || '🎯')} ${esc(g.name)}</b>
      <span class="pct">${Math.floor(s.pct)}%</span>
      <small>${moneyTxt(s.saved)} من ${moneyTxt(g.target)}</small>
      <small>${line}</small>
    </button>`;
  }

  function celebrate() {
    sfx('win');
    if (!motionOn()) return;
    const box = document.createElement('div');
    box.className = 'confetti';
    box.innerHTML = Array.from({ length: 40 }, (_, i) =>
      `<i style="left:${Math.random() * 100}%;animation-delay:${Math.random() * 0.6}s;background:${['#fbbf24', '#34d399', '#60a5fa', '#fb7185'][i % 4]}"></i>`).join('');
    document.body.appendChild(box);
    setTimeout(() => box.remove(), 3200);
  }

  function viewGoals() {
    const saved = savedTotal();
    const monthly = db.cats.filter((c) => c.target > 0);
    const ym = today().slice(0, 7), bc = byCat(monthExp(ym));
    let html = '';
    html += `<div class="section-h"><h3>🎯 التحويش</h3><button class="link" data-act="addGoal">➕ هدف جديد</button></div>`;
    if (!db.goals.length) {
      html += `<div class="card" style="text-align:center"><p class="muted" style="margin:4px 0 12px">حدد هدفك ومبلغه وخلال كام شهر، وأنا أقولك تحوّش كام في اليوم.</p>
        <button class="btn primary" data-act="addGoal">➕ أول هدف</button></div>`;
    } else {
      html += `<div class="stats"><div class="stat"><div class="k">محوّش كله</div><div class="v pos">${money(saved)}</div></div>
        <div class="stat"><div class="k">مطلوب الشهر ده</div><div class="v">${money(db.goals.reduce((x, g) => x + goalStats(g).monthLeft, 0))}</div></div></div>`;
      html += `<div class="jars">${db.goals.map(goalCard).join('')}</div>`;
    }
    html += `<div class="section-h" style="margin-top:20px"><h3>📆 مبالغ ثابتة كل شهر</h3><button class="link" data-act="addMonthly">➕ بند</button></div>
      <p class="hint" style="margin-top:-4px">صدقة، استثمار… حدد مبلغ كل شهر وسجّل اللي بتدفعه.</p>`;
    if (monthly.length) {
      html += `<div class="card" style="padding-block:2px"><div class="rows">${monthly.map((c) => {
        const paid = bc.get(c.id) || 0, rest = r2(c.target - paid);
        return `<div class="row"><button class="grow" style="text-align:start;display:flex;gap:12px;align-items:center" data-act="openCat" data-id="${esc(c.id)}">
            <div class="emoji">${esc(c.icon)}</div><div style="flex:1;min-width:0">
            <div style="display:flex;justify-content:space-between;gap:8px"><span class="t">${esc(c.name)}</span><small>${moneyTxt(paid)} / ${moneyTxt(c.target)}</small></div>
            <div class="bar"><i style="width:${Math.min(100, (paid / c.target) * 100)}%"></i></div>
            <div class="s">${rest > 0 ? `فاضل ${moneyTxt(rest)} الشهر ده` : '<span class="pos">✓ خلّصت الشهر ده</span>'}</div></div></button>
          <button class="mini-btn" data-act="addExpense" data-cat="${esc(c.id)}">سجّل</button>
          <button class="del-btn" data-act="stopMonthly" data-id="${esc(c.id)}" aria-label="حذف ${esc(c.name)}">🗑</button></div>`;
      }).join('')}</div></div>`;
    }
    const sugg = db.cats.filter((c) => ['charity', 'invest'].includes(c.id) && !(c.target > 0));
    if (sugg.length) html += `<div class="chips">${sugg.map((c) => `<button class="chip-btn" data-act="addMonthly" data-id="${c.id}">➕ ${esc(c.icon)} ${esc(c.name)}</button>`).join('')}</div>`;
    return html;
  }

  function goalSheet(id) {
    const g = db.goals.find((x) => x.id === id);
    if (!g) return '';
    const s = goalStats(g);
    const mv = db.moves.filter((m) => m.type === 'save' && m.goal === id).sort((a, b) => b.date.localeCompare(a.date) || (b.created || 0) - (a.created || 0));
    const drop = ui.coin === id; ui.coin = null;
    return `<div class="sheet-head">${jarSVG(s.pct, drop ? 'big drop' : 'big')}<h2>${esc(g.icon || '🎯')} ${esc(g.name)}</h2></div>
      <div class="bal-card pos"><div class="k">محوّش</div><div class="v pos">${money(s.saved)}</div>
        <div style="font-size:13px">${Math.floor(s.pct)}% من ${moneyTxt(g.target)}${s.done ? '' : ` · باقي ${moneyTxt(s.rem)}`}</div></div>
      <div class="preview">${goalPlanText(g, s)}</div>
      <div class="btn-row">
        <button class="btn primary" data-act="addSave" data-goal="${id}" data-dir="1">➕ حوّش</button>
        <button class="btn" data-act="addSave" data-goal="${id}" data-dir="-1">➖ سحبت منه</button>
      </div>
      <h3>الحركات (${mv.length})</h3>
      ${mv.length ? `<div class="card" style="padding-block:2px"><div class="rows">${mv.map((m) => `
        <button class="row" data-act="delMove" data-id="${m.id}"><div class="grow"><div class="t">${m.amount > 0 ? 'حوّشت' : 'سحبت'}${m.note ? ' · ' + esc(m.note) : ''}</div>
          <div class="s">${fDate(m.date)} · ${m.wallet ? (m.amount > 0 ? 'من ' : 'في ') + esc(walletName(m.wallet)) : 'برا المحافظ'}</div></div>
          <div class="end ${m.amount > 0 ? 'pos' : 'neg'}">${money(m.amount, m.amount > 0 ? '+' : '−')}</div></button>`).join('')}</div></div>
        <p class="hint" style="margin-top:6px">دوس على حركة عشان تمسحها.</p>` : '<p class="muted">لسه محوّشتش فيه.</p>'}
      <div class="btn-row"><button class="btn" data-act="editGoal" data-id="${id}">✏️ تعديل</button>
        <button class="btn danger" data-act="delGoal" data-id="${id}">حذف</button></div>`;
  }

  function goalForm(id = '') {
    const g = id ? db.goals.find((x) => x.id === id) : null;
    const icon = g?.icon || GOAL_ICONS[0];
    return `<form data-form="goal" autocomplete="off">
      <h2>${g ? 'تعديل الهدف' : 'هدف تحويش جديد'}</h2>
      <input type="hidden" name="id" value="${esc(id)}">
      <label class="field"><span>بتحوّش لإيه؟</span><input name="name" required value="${esc(g?.name)}" placeholder="عربية، جواز، فلوس طوارئ…"></label>
      <div class="chips">${GOAL_ICONS.map((i) => `<label><input type="radio" name="icon" value="${i}" ${i === icon ? 'checked' : ''}><span style="font-size:20px">${i}</span></label>`).join('')}</div>
      <label class="field amount"><span>المبلغ المطلوب</span><input name="target" inputmode="decimal" required placeholder="0" value="${g ? g.target : ''}"></label>
      <input type="hidden" name="months0" value="${g?.deadline ? monthsUntil(g.deadline) : ''}">
      <label class="field"><span>عايز توصل خلال كام شهر؟</span><input name="months" inputmode="numeric" placeholder="12" value="${g?.deadline ? monthsUntil(g.deadline) : ''}"></label>
      <div class="chips" style="margin-top:-4px">${[3, 6, 12, 24].map((n) => `<button type="button" class="chip-btn" data-act="setMonths" data-v="${n}">${monthsLabel(n)}</button>`).join('')}</div>
      <label class="field"><span>أو: هتحوّش كام في الشهر؟</span><input name="monthly" inputmode="decimal" placeholder="0" value="${g?.monthly || ''}"></label>
      ${g ? '' : `<label class="field"><span>محوّش فيه كام لحد دلوقتي؟</span><input name="initial" inputmode="decimal" placeholder="0"></label>`}
      <div class="preview" id="goalPreview">اكتب المبلغ والمدة وأنا أحسبلك.</div>
      <button class="btn primary block">حفظ</button>
    </form>`;
  }
  function updateGoalPreview(f) {
    const target = parseAmount(f.target.value), initial = f.initial ? parseAmount(f.initial.value) || 0 : 0;
    const months = parseInt(digits(f.months.value || ''), 10) || 0;
    const fake = { id: f.id.value || '__new', target, deadline: months > 0 ? addMonths(today(), months) : null, monthly: months > 0 ? 0 : parseAmount(f.monthly.value) || 0 };
    const pv = $('#goalPreview');
    if (!(target > 0)) { pv.textContent = 'اكتب المبلغ والمدة وأنا أحسبلك.'; return; }
    const s = goalStats(fake);
    if (!f.id.value && initial > 0) { // نحسبها كأن المبلغ اللي اتحوّش قبل كده موجود
      const rem = Math.max(0, target - initial);
      const tmp = { ...fake, target: rem };
      const s2 = goalStats(tmp);
      pv.innerHTML = goalPlanText(tmp, s2); return;
    }
    pv.innerHTML = goalPlanText(fake, s);
  }

  function saveForm(gid, dir = 1) {
    const g = gid ? db.goals.find((x) => x.id === gid) : null;
    const s = g ? goalStats(g) : null;
    const chips = [];
    if (s && dir > 0 && !s.done) {
      if (s.perDay > 0) chips.push(Math.ceil(s.perDay));
      if (s.monthLeft > 0) chips.push(Math.ceil(s.monthLeft));
    }
    return `<form data-form="save" autocomplete="off">
      <h2>${dir > 0 ? '➕ حوّش' : '➖ سحبت من التحويش'}</h2>
      <input type="hidden" name="dir" value="${dir}">
      ${g ? `<input type="hidden" name="goal" value="${g.id}"><p class="muted" style="margin:-8px 0 12px">${esc(g.icon || '🎯')} ${esc(g.name)} · محوّش ${moneyTxt(s.saved)}</p>`
        : `<label class="field"><span>للهدف</span><select name="goal">${db.goals.map((x) => `<option value="${x.id}">${esc(x.icon || '🎯')} ${esc(x.name)}</option>`).join('')}</select></label>`}
      <label class="field amount"><span>المبلغ</span><input name="amount" inputmode="decimal" placeholder="0" required autofocus></label>
      ${chips.length ? `<div class="chips" style="justify-content:center">${chips.map((v, i) => `<button type="button" class="chip-btn" data-act="fillAmount" data-v="${v}">${i === 0 && s.perDay > 0 ? 'بتاع النهارده' : 'باقي الشهر'} ${moneyTxt(v)}</button>`).join('')}</div>` : ''}
      ${walletField(undefined, { label: dir > 0 ? 'من فين؟' : 'رجّعتها في', hint: dir > 0 ? 'اختار «ميأثرش على رصيدي» لو الفلوس دي مش من المحافظ (مثلًا محوّشة في حتة تانية).' : '' })}
      ${dateField('date')}
      <button class="btn primary block">حفظ</button>
    </form>`;
  }

  // بند شهري ثابت (صدقة، استثمار…) = تصنيف ليه مبلغ لازم يتدفع كل شهر
  function monthlyForm(cid = '') {
    const c = cid ? db.cats.find((x) => x.id === cid) : null;
    return `<form data-form="monthly" autocomplete="off">
      <h2>${c ? `${esc(c.icon)} ${esc(c.name)}` : 'بند شهري جديد'}</h2>
      <input type="hidden" name="id" value="${esc(cid)}">
      ${c ? '' : `<label class="field"><span>اسمه</span><input name="name" required placeholder="صدقة، استثمار، مساعدة الأهل…"></label>
        <label class="field"><span>رمز</span><input name="icon" value="📌" maxlength="4" style="font-size:22px;text-align:center"></label>`}
      <label class="field amount"><span>كام كل شهر؟</span><input name="target" inputmode="decimal" placeholder="0" required value="${c?.target || ''}" autofocus></label>
      <p class="hint">كل ما تدفع منه دوس «سجّل»، والباقي بيظهر في الرئيسية.</p>
      <button class="btn primary block">حفظ</button>
      ${c && c.target > 0 ? `<button type="button" class="btn danger block" style="margin-top:10px" data-act="stopMonthly" data-id="${esc(c.id)}">🗑 حذف البند</button>` : ''}
    </form>`;
  }

  // ===================== ملخص الشهر =====================
  function monthSummary(ym) {
    const inMonth = (x) => x.date && x.date.startsWith(ym);
    const exps = db.expenses.filter(inMonth);
    const spent = sum(exps);
    const income = sum(db.moves.filter((m) => m.type === 'income' && inMonth(m)));
    const saved = sum(db.moves.filter((m) => m.type === 'save' && !m.initial && inMonth(m)));
    const rest = r2(income - spent - saved);
    const prevSpent = sum(monthExp(shiftMonth(ym, -1)));
    const cm = catMap();
    const top = [...byCat(exps)].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([cid, amt]) => ({ c: cm.get(cid) || { icon: '❔', name: 'غير مصنف' }, amt }));
    const isCur = ym === today().slice(0, 7);
    const [y, m] = ym.split('-').map(Number);
    const days = isCur ? Number(today().slice(8)) : new Date(y, m, 0).getDate();
    const perDay = days ? Math.round(spent / days) : 0;
    const byDay = new Map();
    for (const e of exps) byDay.set(e.date, r2((byDay.get(e.date) || 0) + e.amount));
    const maxDay = [...byDay].sort((a, b) => b[1] - a[1])[0] || null;
    const subsAmt = sum(exps.filter((e) => e.sub));
    let instOut = 0, instOutN = 0, instIn = 0;
    for (const p of db.plans) for (const it of p.items) if (it.paid && it.paid.startsWith(ym)) {
      if (p.dir === 'in') instIn += it.amount; else { instOut += it.amount; instOutN++; }
    }
    const tx = {};
    for (const t of db.tx) if (!t.fix && inMonth(t)) tx[t.kind] = r2((tx[t.kind] || 0) + t.amount);
    return { ym, isCur, spent, income, saved, rest, prevSpent, top, perDay, maxDay, subsAmt, instOut: r2(instOut), instOutN, instIn: r2(instIn), tx, n: exps.length };
  }

  function summarySheet(ym) {
    const s = monthSummary(ym);
    const diff = r2(s.spent - s.prevSpent);
    const pct = s.prevSpent > 0 ? Math.round((Math.abs(diff) / s.prevSpent) * 100) : 0;
    const verdict = s.income <= 0 ? '' : s.rest >= 0
      ? `<div class="verdict good">👏 ${s.isCur ? 'لحد دلوقتي ' : ''}فضل معاك <b>${moneyTxt(s.rest)}</b> من دخلك</div>`
      : `<div class="verdict bad">⚠️ اللي طلع أكتر من اللي دخل بـ <b>${moneyTxt(s.rest)}</b></div>`;
    const line = (icon, label, val) => `<div class="row"><div class="emoji sm">${icon}</div><div class="grow"><div class="t">${label}</div></div><div class="end">${val}</div></div>`;
    const lines = [];
    if (s.subsAmt) lines.push(line('🔁', 'اشتراكات اتخصمت', money(s.subsAmt)));
    if (s.instOut) lines.push(line('📅', `أقساط دفعتها (${s.instOutN})`, money(s.instOut)));
    if (s.instIn) lines.push(line('📅', 'أقساط قبضتها', money(s.instIn)));
    if (s.tx.repaid) lines.push(line('🤝', 'ناس رجّعولك', `<span class="pos">${money(s.tx.repaid)}</span>`));
    if (s.tx.payback) lines.push(line('🤝', 'رجّعت لناس', money(s.tx.payback)));
    if (s.tx.lend) lines.push(line('🤝', 'سلّفت', money(s.tx.lend)));
    if (s.tx.borrow) lines.push(line('🤝', 'استلفت', `<span class="neg">${money(s.tx.borrow)}</span>`));
    return `<h2>📊 ملخص ${fMonthFull(ym)}</h2>
      ${s.isCur ? '<p class="hint" style="margin-top:-8px">الشهر لسه مخلصش — دي الأرقام لحد النهارده.</p>' : ''}
      <div class="sum-grid">
        <div class="tile in"><small>دخل</small><b>${money(s.income)}</b></div>
        <div class="tile out"><small>صرفت</small><b>${money(s.spent)}</b></div>
        <div class="tile sv"><small>حوّشت</small><b>${money(s.saved)}</b></div>
        <div class="tile ${s.rest >= 0 ? 'in' : 'out'}"><small>${s.rest >= 0 ? 'فضل' : 'ناقص'}</small><b>${money(s.rest)}</b></div>
      </div>
      ${verdict}
      <div class="card">
        ${s.prevSpent > 0 ? `<p style="margin:0 0 8px">${diff ? `صرفت <b class="${diff > 0 ? 'neg' : 'pos'}">${diff > 0 ? 'أكتر' : 'أقل'}</b> من الشهر اللي قبله بـ <b>${moneyTxt(diff)}</b>` : 'صرفت زي الشهر اللي قبله بالظبط'}</p>` : ''}
        <p style="margin:0 0 4px">متوسط صرفك: <b>${moneyTxt(s.perDay)}</b> في اليوم</p>
        ${s.maxDay ? `<p style="margin:0">أكتر يوم صرفت فيه: <b>${fDay(s.maxDay[0])}</b> (${moneyTxt(s.maxDay[1])})</p>` : ''}
      </div>
      ${s.top.length ? `<div class="card"><div class="card-title"><h3>أكتر حاجات صرفت فيها</h3></div><div class="rows">${s.top.map((x, i) => `
        <div class="row"><div class="emoji">${esc(x.c.icon)}</div><div class="grow"><div style="display:flex;justify-content:space-between"><span class="t">${i + 1}. ${esc(x.c.name)}</span>${money(x.amt)}</div>
          <div class="bar"><i style="width:${(x.amt / s.top[0].amt) * 100}%"></i></div></div></div>`).join('')}</div></div>` : ''}
      ${lines.length ? `<div class="card" style="padding-block:2px"><div class="rows">${lines.join('')}</div></div>` : ''}
      <button class="btn block" data-act="shareSummary" data-ym="${ym}">📤 ابعت الملخص</button>`;
  }

  function summaryText(ym) {
    const s = monthSummary(ym);
    const L = [`📊 ملخص ${fMonthFull(ym)} — فلوسي`, '',
      `💰 دخل: ${moneyTxt(s.income)}`, `🧾 صرفت: ${moneyTxt(s.spent)}`, `🎯 حوّشت: ${moneyTxt(s.saved)}`,
      `${s.rest >= 0 ? '✅ فضل' : '⚠️ ناقص'}: ${moneyTxt(s.rest)}`, ''];
    if (s.top.length) { L.push('أكتر حاجات صرفت فيها:'); s.top.forEach((x, i) => L.push(`${i + 1}. ${x.c.name}: ${moneyTxt(x.amt)}`)); }
    return L.join('\n');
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
      ${first ? '<p class="hint" style="margin-top:-6px">ابدأ بالكاش. وبعدين تقدر تضيف البنك أو فودافون كاش.</p>' : ''}
      <input type="hidden" name="id" value="${esc(id)}">
      <label class="field"><span>اسمها</span><input name="name" required value="${esc(w?.name || (first ? 'كاش' : ''))}" placeholder="كاش، البنك، فودافون كاش…"></label>
      <div class="chips">${WALLET_ICONS.map((i) => `<label><input type="radio" name="icon" value="${i}" ${i === icon ? 'checked' : ''}><span style="font-size:20px">${i}</span></label>`).join('')}</div>
      ${w ? '' : `<label class="field amount"><span>فيها كام دلوقتي؟</span><input name="opening" inputmode="decimal" placeholder="0" autofocus></label>
        <p class="hint">من دلوقتي كل حاجة هتتحسب من الرقم ده.</p>`}
      <button class="btn primary block">حفظ</button>
    </form>`;
  }

  function incomeForm(wid) {
    return `<form data-form="income" autocomplete="off">
      <h2>💰 دخل</h2>
      <label class="field amount"><span>المبلغ</span><input name="amount" inputmode="decimal" placeholder="0" required autofocus></label>
      <label class="check"><input type="checkbox" name="repeat"> ده مرتب بينزل كل شهر (يتسجل لوحده بعد كده)</label>
      <label class="field"><span>منين؟</span><input name="note" list="incomeSrc" placeholder="مرتب، شغل إضافي، هدية…">
        <datalist id="incomeSrc">${[...new Set(['مرتب', 'شغل إضافي', 'عمولة', 'هدية', 'إيجار', ...db.moves.filter((m) => m.type === 'income' && m.note).map((m) => m.note)])].map((s) => `<option value="${esc(s)}">`).join('')}</datalist></label>
      ${dateField('date')}
      ${walletField(wid || undefined, { label: 'دخل في', none: false })}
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
      ${dateField('date')}
      <button class="btn primary block">حفظ</button>
    </form>`;
  }

  function adjustForm(wid) {
    const w = db.wallets.find((x) => x.id === wid);
    const bal = walletBalances().get(wid) || 0;
    return `<form data-form="adjust" autocomplete="off">
      <h2>تظبيط رصيد ${esc(w.icon)} ${esc(w.name)}</h2>
      <p class="hint" style="margin-top:-6px">اكتب اللي معاك فعلًا، والفرق يتسجل لوحده.</p>
      <input type="hidden" name="wallet" value="${wid}">
      <label class="field amount"><span>معاك كام فعلًا؟</span><input name="actual" inputmode="decimal" value="${bal}" required autofocus></label>
      <label class="field"><span>سبب (اختياري)</span><input name="note" placeholder="مثلًا: مصاريف صغيرة نسيت أسجّلها"></label>
      <button class="btn primary block">حفظ</button>
    </form>`;
  }

  // بعد حفظ فورم: نرجع للشاشة اللي اتفتح منها (محفظة، تصنيف، هدف، اشتراك)
  function finishForm() {
    const back = sheetCtx?.back;
    if (back?.cat) openSheet(catSheet(back.cat), { type: 'cat', id: back.cat });
    else if (back?.goal && db.goals.some((g) => g.id === back.goal)) openSheet(goalSheet(back.goal), { type: 'goal', id: back.goal });
    else if (back?.sub && db.subs.some((s) => s.id === back.sub)) openSheet(subSheet(back.sub), { type: 'sub', id: back.sub });
    else if (typeof back === 'string' && db.wallets.some((w) => w.id === back)) openSheet(walletSheet(back), { type: 'wallet', id: back });
    else closeSheet();
  }
  const fromWallet = (d) => (d.backcat ? { back: { cat: d.backcat } } : d.backgoal ? { back: { goal: d.backgoal } } : d.wallet ? { back: d.wallet } : null);

  const VIEWS = { home: viewHome, debts: viewDebts, plans: viewPlans, expenses: viewExpenses, goals: viewGoals, more: viewMore };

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
      if (postDueSubs().length) render(); // اشتراك جه ميعاده والتطبيق مفتوح في الخلفية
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
    if (sheetCtx?.type === 'cat') refreshSheet(catSheet(sheetCtx.id));
    if (sheetCtx?.type === 'goal') refreshSheet(goalSheet(sheetCtx.id));
    if (sheetCtx?.type === 'sub') refreshSheet(subSheet(sheetCtx.id));
    if (sheetCtx?.type === 'commit') refreshSheet(commitSheet());
  }

  const ACT = {
    tab: (d) => { ui.tab = d.tab; render(); window.scrollTo(0, 0); },
    topAction: () => ({ debts: ACT.addTx, plans: ui.planDir === 'subs' ? ACT.addRecurring : ACT.addPlan, expenses: ACT.addExpense, goals: ACT.addGoal })[ui.tab]?.({}),
    seg: (d) => {
      if (d.name === 'theme') { db.settings.theme = d.v; applyTheme(); save(); }
      else if (d.name === 'sound' || d.name === 'motion') {
        db.settings[d.name] = d.v; applyTheme(); save();
        if (d.name === 'sound' && d.v === 'on') { wakeAudio(); sfx('in'); }
      }
      else ui[d.name] = d.v;
      render();
    },
    closeSheet: () => closeSheet(),
    canBuy: () => openSheet(buySheet()),
    buyRecord: (d, el) => {
      const f = el.closest('form'), amount = parseAmount(f.amount.value), what = f.what.value.trim();
      openSheet(expenseForm());
      const x = $('form[data-form="expense"]'); x.amount.value = amount; x.note.value = what;
    },
    buyGoal: (d, el) => {
      const f = el.closest('form'), amount = parseAmount(f.amount.value), what = f.what.value.trim();
      openSheet(goalForm());
      const g = $('form[data-form="goal"]'); g.name.value = what; g.target.value = amount;
      updateGoalPreview(g);
    },
    addMenu: () => openSheet(`<h2>تضيف إيه؟</h2><div class="choice">
      <button class="card" data-act="addExpense"><span class="ci">🧾</span><b>مصروف</b><small>فلوس صرفتها</small></button>
      <button class="card" data-act="addIncome"><span class="ci">💰</span><b>دخل</b><small>فلوس دخلتلك</small></button>
      <button class="card" data-act="addTx"><span class="ci">🤝</span><b>دين</b><small>سلف أو سداد</small></button>
      <button class="card" data-act="addSave"><span class="ci">🫙</span><b>حوّش</b><small>في برطمان هدف</small></button>
      <button class="card wide" data-act="canBuy"><b>🤔 أقدر أشتريها؟</b><small>اكتب السعر وأنا أقولك</small></button></div>`),
    manageQuick: () => openSheet(quickSheet(), { type: 'quick' }),
    quickAdd: (d) => {
      const q = db.quick.find((x) => x.id === d.id); if (!q) return;
      const e = { id: uid(), amount: q.amount, cat: db.cats.some((c) => c.id === q.cat) ? q.cat : 'other', date: today(), note: q.name, wallet: mainWallet(), created: Date.now() };
      db.expenses.push(e); ui.lastQuick = e.id; save(); render();
      if (navigator.vibrate && navigator.userActivation?.isActive) navigator.vibrate(30);
      clearTimeout(ui.undoT); ui.undoT = setTimeout(() => { ui.lastQuick = null; if (ui.tab === 'home') render(); }, 8000);
    },
    undoQuick: () => { db.expenses = db.expenses.filter((e) => e.id !== ui.lastQuick); ui.lastQuick = null; save(); render(); toast('اتلغى'); },
    quickFrom: (d) => { const e = db.expenses.find((x) => x.id === d.id); if (e) addQuick(e.note || catMap().get(e.cat)?.name || 'مصروف', e.amount, e.cat); },
    delQuick: (d) => { db.quick = db.quick.filter((q) => q.id !== d.id); save(); render(); refreshSheet(quickSheet()); },
    payFirst: () => { openSheet(payFirstSheet()); updatePayPreview($('form[data-form="payfirst"]')); },
    skipPay: () => { delete db.settings.payFirst; save(); closeSheet(); render(); },
    saveLeft: (d) => {
      const open = db.goals.filter((g) => !goalStats(g).done);
      openSheet(saveForm(open.length === 1 ? open[0].id : '', 1));
      const f = $('form[data-form="save"]');
      f.amount.value = d.v;
      f.insertAdjacentHTML('afterbegin', `<input type="hidden" name="left" value="${db.settings.prevDay.date}">`);
    },
    skipLeft: () => { db.settings.leftDone = db.settings.prevDay?.date; save(); render(); },
    openSummary: (d) => {
      openSheet(summarySheet(d.ym), { type: 'summary' });
      if (db.settings.seenSummary !== d.ym) { db.settings.seenSummary = d.ym; save(); render(); }
    },
    shareSummary: async (d) => {
      const text = summaryText(d.ym);
      try {
        if (navigator.share) await navigator.share({ text });
        else { await navigator.clipboard.writeText(text); toast('اتنسخ ✓'); }
      } catch (e) { /* اتلغى */ }
    },
    pickDate: (d, el) => {
      const w = el.closest('.datef'), hid = w.querySelector('input[type="hidden"]'), parts = w.querySelector('.dparts');
      w.querySelectorAll('.dseg button').forEach((b) => b.classList.toggle('on', b === el));
      if (d.v === 'custom') {
        const [y, m, dd] = hid.value.split('-').map(Number);
        parts.querySelector('[data-part="d"]').value = dd;
        parts.querySelector('[data-part="m"]').value = m;
        parts.querySelector('[data-part="y"]').value = y;
        parts.hidden = false;
        parts.querySelector('[data-part="d"]').select();
      } else { parts.hidden = true; hid.value = d.v; }
    },
    showCommit: () => openSheet(commitSheet(), { type: 'commit' }),
    openCat: (d) => openSheet(catSheet(d.id), { type: 'cat', id: d.id }),
    txFill: (d) => { const f = $('form[data-form="tx"]'); f.amount.value = d.v; updateTxForm(f, false); },
    fillAmount: (d, el) => { const f = el.closest('form'); f.amount.value = d.v; f.amount.dispatchEvent(new Event('input', { bubbles: true })); },

    // الاشتراكات
    addSub: (d = {}) => { openSheet(subForm('', d.dir || 'out')); updateSubForm($('form[data-form="sub"]')); },
    addRecurring: () => openSheet(`<h2>تضيف إيه؟</h2><div class="choice">
      <button class="card" data-act="addSub" data-dir="in"><span class="ci">💼</span><b>مرتب / دخل ثابت</b><small>بينزل لوحده كل شهر</small></button>
      <button class="card" data-act="addSub" data-dir="out"><span class="ci">🔁</span><b>اشتراك</b><small>بيتخصم لوحده كل شهر</small></button></div>`),
    openSub: (d) => openSheet(subSheet(d.id), { type: 'sub', id: d.id }),
    editSub: (d) => { openSheet(subForm(d.id), { back: { sub: d.id } }); updateSubForm($('form[data-form="sub"]')); },
    toggleSub: (d) => {
      const s = db.subs.find((x) => x.id === d.id); if (!s) return;
      if (s.active === false) {
        s.active = true;
        while (subNext(s) < today()) s.posted = (s.posted || 0) + 1; // منخصمش الشهور اللي كان موقوف فيها
        const posted = postDueSubs();
        toast(posted.length ? 'اشتغل تاني واتسجل النهارده ✓' : 'اشتغل تاني ✓');
      } else { s.active = false; toast('اتوقف ⏸'); }
      afterChange();
    },
    delSub: (d) => {
      const s = db.subs.find((x) => x.id === d.id); if (!s) return;
      if (!confirm(`تمسح «${s.name}»؟\nاللي اتسجل منه قبل كده هيفضل زي ما هو.`)) return;
      db.subs = db.subs.filter((x) => x.id !== d.id);
      save(); closeSheet(); render(); toast('اتمسح');
    },

    // التحويش
    addGoal: () => { openSheet(goalForm()); },
    setMonths: (d, el) => { const f = el.closest('form'); f.months.value = d.v; f.monthly.value = ''; updateGoalPreview(f); },
    openGoal: (d) => openSheet(goalSheet(d.id), { type: 'goal', id: d.id }),
    editGoal: (d) => { openSheet(goalForm(d.id), { back: { goal: d.id } }); updateGoalPreview($('form[data-form="goal"]')); },
    delGoal: (d) => {
      const g = db.goals.find((x) => x.id === d.id); if (!g) return;
      const s = savedFor(g.id);
      if (!confirm(`تمسح هدف «${g.name}»؟${s > 0 ? `\nالـ${moneyTxt(s)} اللي محوّشهم هيرجعوا للمحافظ اللي اتحوّشوا منها.` : ''}`)) return;
      db.goals = db.goals.filter((x) => x.id !== d.id);
      db.moves = db.moves.filter((m) => !(m.type === 'save' && m.goal === d.id));
      save(); closeSheet(); render(); toast('اتمسح');
    },
    addSave: (d = {}) => {
      if (!db.goals.length) { openSheet(goalForm()); toast('حدد هدف التحويش الأول'); return; }
      openSheet(saveForm(d.goal || (db.goals.length === 1 ? db.goals[0].id : ''), Number(d.dir) || 1), d.goal ? { back: { goal: d.goal } } : null);
    },
    addMonthly: (d) => openSheet(monthlyForm(d.id || '')),
    stopMonthly: (d) => {
      const c = db.cats.find((x) => x.id === d.id); if (!c) return;
      const used = db.expenses.some((e) => e.cat === c.id);
      if (!confirm(`تحذف «${c.name}» من المبالغ الشهرية؟${used ? '\nاللي دفعته فيه قبل كده هيفضل متسجل في المصاريف.' : ''}`)) return;
      c.target = 0;
      // البند اللي إنت ضيفته ومفيش فيه مصاريف بيتمسح خالص
      const builtIn = DEFAULT_CATS.some(([id]) => id === c.id);
      if (!builtIn && !used && !c.budget) db.cats = db.cats.filter((x) => x.id !== c.id);
      save(); closeSheet(); render(); toast('اتحذف ✓');
    },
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
      if (t.fix) return openSheet(fixEntry(t), { type: 'txEdit', id: t.pid });
      openSheet(txForm({ id: t.id }), { type: 'txEdit', id: t.pid });
      updateTxForm($('form[data-form="tx"]'), false);
    },
    fixBalance: (d) => {
      openSheet(fixForm(d.id), { type: 'fix', id: d.id });
      updateFixForm($('form[data-form="fix"]'));
    },
    paySetup: (d) => {
      openSheet(payForm(d.id), { type: 'pay', id: d.id });
      updatePayForm($('form[data-form="pay"]'));
    },
    payPick: (d) => { const f = $('form[data-form="pay"]'); f.amount.value = d.v; updatePayForm(f); },
    payDebt: (d) => {
      const p = db.people.find((x) => x.id === d.id), pl = p && debtPlan(p); if (!pl) return;
      openSheet(txForm({ pid: p.id, kind: 'payback', amt: pl.amt }), { type: 'txFromPerson', id: p.id });
      updateTxForm($('form[data-form="tx"]'), false);
    },
    stopPay: (d) => {
      const p = db.people.find((x) => x.id === d.id);
      if (!p || !confirm(`تلغي تقسيط دين ${p.name}؟\nالدين نفسه والدفعات اللي سجّلتها مش هيتمسحوا.`)) return;
      delete p.pay; save(); render(); openSheet(personSheet(p.id), { type: 'person', id: p.id }); toast('التقسيط اتلغى ✓');
    },
    newPerson: () => openSheet(personForm()),
    openPerson: (d) => openSheet(personSheet(d.id), { type: 'person', id: d.id }),
    editPerson: (d) => openSheet(personForm(d.id), { type: 'editPerson', id: d.id }),
    delTx: (d) => {
      const t = db.tx.find((x) => x.id === d.id);
      if (!t || !confirm(`تمسح الحركة دي؟\n${txLabel(t)} ${moneyTxt(t.amount)} — ${fDate(t.date)}`)) return;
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
      for (const t of txs) lines.push(`${fDate(t.date)} — ${txLabel(t)}: ${moneyTxt(t.amount)}${t.note ? ' (' + t.note + ')' : ''}`);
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
    addExpense: (d = {}) => openSheet(expenseForm('', d.wallet, d.cat), fromWallet(d)),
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
      if (!confirm(`تمسح محفظة «${w.name}»؟\nرصيدها هيختفي من «معايا»، بس المصاريف والديون والدخل والتحويش هيفضلوا متسجلين.`)) return;
      db.wallets = db.wallets.filter((x) => x.id !== d.id);
      db.moves = db.moves.filter((m) => !(m.type === 'adjust' && m.wallet === d.id));
      for (const m of db.moves) if ((m.type === 'income' || m.type === 'save') && m.wallet === d.id) m.wallet = null;
      save(); closeSheet(); render(); toast('اتمسحت');
    },
    delMove: (d) => {
      const m = db.moves.find((x) => x.id === d.id); if (!m) return;
      const what = m.type === 'income' ? `دخل ${moneyTxt(m.amount)}${m.note ? ' (' + m.note + ')' : ''}`
        : m.type === 'save' ? `${m.amount > 0 ? 'تحويش' : 'سحب من التحويش'} ${moneyTxt(m.amount)}`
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
      const MT = { income: 'دخل', transfer: 'تحويل', adjust: 'تعديل رصيد', save: 'تحويش' };
      const moves = [['التاريخ', 'النوع', 'المبلغ', 'المحفظة', 'إلى', 'ملاحظة']].concat(
        [...db.moves].sort((a, b) => a.date.localeCompare(b.date)).map((m) => [m.date, MT[m.type], m.amount, wn(m.wallet), wn(m.to), m.note || '']));
      const wb = walletBalances();
      moves.push([], ['المحفظة', 'الرصيد الحالي']);
      for (const w of db.wallets) moves.push([w.name, wb.get(w.id)]);
      const bal = balances();
      const debts = [['الشخص', 'التاريخ', 'النوع', 'المبلغ', 'التأثير', 'ملاحظة']];
      for (const p of db.people) {
        for (const t of db.tx.filter((x) => x.pid === p.id).sort((a, b) => a.date.localeCompare(b.date))) {
          debts.push([p.name, t.date, txLabel(t), t.amount, TX_KINDS[t.kind].sign * t.amount, t.note || '']);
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
      if (data.kind === 'borrow' && !old && (balances().get(pid) || 0) >= 0) delete db.people.find((x) => x.id === pid).pay;
      if (old) Object.assign(old, data);
      else db.tx.push({ id: uid(), pid, ...data, created: Date.now() });
      save(); render();
      openSheet(personSheet(pid), { type: 'person', id: pid });
      toast(old ? 'اتعدلت ✓' : 'اتسجلت ✓');
    },
    fix(f, fd) {
      const pid = fd.get('pid');
      const to = fixTarget(f);
      if (Number.isNaN(to)) return toast('اكتب رقم صحيح', true);
      const b = balances().get(pid) || 0;
      const delta = r2(to - b);
      if (delta !== 0) {
        const kind = delta > 0 ? (b < 0 ? 'payback' : 'lend') : (b > 0 ? 'repaid' : 'borrow');
        db.tx.push({ id: uid(), pid, kind, fix: true, amount: Math.abs(delta), date: today(), note: (fd.get('note') || '').trim(), wallet: null, created: Date.now() });
        save(); render();
      }
      openSheet(personSheet(pid), { type: 'person', id: pid });
      toast(delta === 0 ? 'الرقم مظبوط أصلًا 👌' : 'المبلغ اتظبط ✓');
    },
    pay(f, fd) {
      const p = db.people.find((x) => x.id === fd.get('pid'));
      const pay = payFormPlan(f);
      if (!(pay.amount > 0)) return toast('اكتب هتدفع كام', true);
      // تغيير المبلغ أو الميعاد بيبدأ جدول جديد على الباقي
      p.pay = { ...pay, since: Date.now() };
      save(); render();
      openSheet(personSheet(p.id), { type: 'person', id: p.id });
      toast('الدين اتقسّط ✓');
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
      const freq = fd.get('freq'), dir = fd.get('dir');
      const next = planNextDue(freq, fd.get('day'), fd.get('first'));
      const items = Array.from({ length: count }, (_, i) => {
        let due = FREQS[freq].step(next, i - already);
        if (freq !== 'w1') due = withDay(due, Math.max(1, Math.min(31, parseInt(digits(fd.get('day') || ''), 10) || 0)));
        return { due, amount: r2(amount), paid: i < already ? due : null };
      });
      const start = items[0].due;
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
    sub(f, fd) {
      const name = (fd.get('name') || '').trim(), amount = parseAmount(fd.get('amount'));
      if (!name) return toast('اكتب الاسم', true);
      if (!(amount > 0)) return toast('اكتب مبلغ صحيح', true);
      const dir = fd.get('dir') === 'in' ? 'in' : 'out';
      const freq = fd.get('freq') || 'm1', first = fd.get('first') || 'this';
      const day = Math.max(1, Math.min(31, parseInt(digits(fd.get('day') || ''), 10) || 1));
      const month = Math.max(1, Math.min(12, parseInt(digits(fd.get('month') || ''), 10) || 1));
      const id = fd.get('id');
      const data = { name, icon: fd.get('icon') || (dir === 'in' ? '💼' : '🔁'), amount: r2(amount), freq, dir, day, month,
        wallet: db.wallets.length ? (fd.get('wallet') || null) : null };
      let s = id && db.subs.find((x) => x.id === id);
      if (s) {
        const oldDay = s.day || Number(s.start.slice(8)), oldMonth = s.month || Number(s.start.slice(5, 7));
        const changed = freq !== s.freq || (freq !== 'w1' && day !== oldDay) || (freq === 'y1' && month !== oldMonth);
        Object.assign(s, data);
        if (changed) { s.start = subStart(freq, day, month, first); s.posted = 0; }
      } else {
        s = { id: uid(), ...data, cat: 'subs', start: subStart(freq, day, month, first), posted: 0, active: true, created: Date.now() };
        db.subs.push(s);
      }
      const posted = postDueSubs();
      ui.tab = 'plans'; ui.planDir = 'subs';
      save(); render();
      openSheet(subSheet(s.id), { type: 'sub', id: s.id });
      toast(posted.length ? (dir === 'in' ? 'اتسجل ✓ ونزل النهارده' : 'اتسجل ✓ واتخصم النهارده') : 'اتسجل ✓');
    },
    goal(f, fd) {
      const name = (fd.get('name') || '').trim(), target = parseAmount(fd.get('target'));
      if (!name) return toast('اكتب اسم الهدف', true);
      if (!(target > 0)) return toast('اكتب المبلغ المطلوب', true);
      const id = fd.get('id');
      const months = parseInt(digits(fd.get('months') || ''), 10) || 0;
      const months0 = parseInt(fd.get('months0') || '', 10) || 0;
      let g = id && db.goals.find((x) => x.id === id);
      // لو المدة متغيرتش في التعديل، نسيب الميعاد زي ما هو
      const deadline = months > 0 ? (g && g.deadline && months === months0 ? g.deadline : addMonths(today(), months)) : null;
      const data = { name, icon: fd.get('icon') || '🎯', target: r2(target), deadline, monthly: deadline ? 0 : r2(parseAmount(fd.get('monthly')) || 0) };
      if (g) Object.assign(g, data);
      else {
        g = { id: uid(), ...data, created: Date.now() };
        db.goals.push(g);
        const init = parseAmount(fd.get('initial'));
        if (init > 0) db.moves.push({ id: uid(), type: 'save', goal: g.id, wallet: null, amount: r2(init), date: today(), note: 'محوّش قبل كده', initial: true, created: Date.now() });
      }
      save(); render();
      openSheet(goalSheet(g.id), { type: 'goal', id: g.id });
      toast('اتحفظ ✓');
    },
    save(f, fd) {
      const amount = parseAmount(fd.get('amount'));
      if (!(amount > 0)) return toast('اكتب مبلغ صحيح', true);
      const gid = fd.get('goal'), dir = Number(fd.get('dir')) || 1;
      if (!db.goals.some((g) => g.id === gid)) return toast('اختار الهدف', true);
      if (dir < 0 && amount > savedFor(gid)) return toast(`محوّش فيه ${moneyTxt(savedFor(gid))} بس`, true);
      if (fd.get('left')) db.settings.leftDone = fd.get('left');
      const goal = db.goals.find((g) => g.id === gid), wasDone = goalStats(goal).done;
      db.moves.push({ id: uid(), type: 'save', goal: gid, wallet: fd.get('wallet') || null, amount: r2(dir * amount), date: fd.get('date') || today(), note: '', created: Date.now() });
      save(); render();
      if (dir > 0) ui.coin = gid;
      openSheet(goalSheet(gid), { type: 'goal', id: gid });
      if (!wasDone && goalStats(goal).done) celebrate();
      toast(dir > 0 ? 'حوّشت ✓ 💪' : 'اتسجل ✓');
    },
    monthly(f, fd) {
      const target = parseAmount(fd.get('target'));
      if (!(target > 0)) return toast('اكتب المبلغ', true);
      let c = db.cats.find((x) => x.id === fd.get('id'));
      if (!c) {
        const name = (fd.get('name') || '').trim();
        if (!name) return toast('اكتب الاسم', true);
        c = { id: uid(), icon: (fd.get('icon') || '').trim() || '📌', name, budget: 0 };
        db.cats.splice(Math.max(0, db.cats.findIndex((x) => x.id === 'inst')), 0, c);
      }
      c.target = r2(target);
      save(); closeSheet(); render(); toast('اتحفظ ✓');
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
    quick(f, fd) {
      const name = (fd.get('name') || '').trim(), amount = parseAmount(fd.get('amount'));
      if (!name) return toast('اكتب الاسم', true);
      if (!(amount > 0)) return toast('اكتب مبلغ صحيح', true);
      addQuick(name, amount, fd.get('cat') || 'other');
    },
    payfirst(f, fd) {
      const list = checkedPay(f);
      if (!list.length) return toast('علّم على حاجة واحدة على الأقل', true);
      const wallet = fd.get('wallet') || mainWallet();
      const doneBefore = db.goals.filter((g) => goalStats(g).done).length;
      for (const x of list) {
        if (x.kind === 'g') db.moves.push({ id: uid(), type: 'save', goal: x.id, wallet, amount: r2(x.amt), date: today(), note: '', created: Date.now() });
        else db.expenses.push({ id: uid(), amount: r2(x.amt), cat: x.id, date: today(), note: '', wallet, created: Date.now() });
      }
      delete db.settings.payFirst;
      save(); closeSheet(); render(); toast('اتوزّعوا ✓ 💪');
      if (db.goals.filter((g) => goalStats(g).done).length > doneBefore) celebrate();
    },
    buy() {}, // النتيجة بتظهر وإنت بتكتب
    income(f, fd) {
      const amount = parseAmount(fd.get('amount'));
      if (!(amount > 0)) return toast('اكتب مبلغ صحيح', true);
      const date = fd.get('date') || today(), note = (fd.get('note') || '').trim(), wallet = fd.get('wallet') || mainWallet();
      if (fd.get('repeat') === 'on') {
        // مرتب متكرر: بيبدأ من التاريخ ده ويتسجل لوحده كل شهر
        db.subs.push({ id: uid(), name: note || 'المرتب', icon: '💼', amount: r2(amount), freq: 'm1', dir: 'in', day: Number(date.slice(8)), month: Number(date.slice(5, 7)),
          wallet, cat: 'subs', start: date, posted: 0, active: true, created: Date.now() });
        postDueSubs();
        save(); render(); finishForm(); toast(`اتسجل ✓ وهينزل لوحده يوم ${Number(date.slice(8))} كل شهر`);
        return;
      }
      db.moves.push({ id: uid(), type: 'income', wallet, amount: r2(amount), date, note, created: Date.now() });
      if (note.includes('مرتب')) notePay(note, r2(amount), date, wallet);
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
  document.addEventListener('pointerdown', wakeAudio, true);
  document.addEventListener('click', (e) => {
    if (e.target.closest('button, .chips label, .seg label, .check')) sfx('tap');
  }, true);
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
    const badDate = [...f.querySelectorAll('.dparts:not([hidden])')].some((p) => !readDateParts(p.closest('.datef')));
    if (badDate) return toast('التاريخ مش صح — راجع اليوم والشهر', true);
    FORMS[f.dataset.form]?.(f, new FormData(f));
  });
  document.addEventListener('input', (e) => {
    if (e.target.dataset && e.target.dataset.part) {
      const w = e.target.closest('.datef'), iso = readDateParts(w);
      if (iso) w.querySelector('input[type="hidden"]').value = iso;
    }
    if (e.target.id === 'peopleSearch') { ui.search = e.target.value; $('#peopleList').innerHTML = peopleListHTML(); }
    const pf = e.target.closest('form[data-form="plan"]');
    if (pf) updatePlanPreview(pf);
    const tf = e.target.closest('form[data-form="tx"]');
    if (tf) updateTxForm(tf, false);
    const xf = e.target.closest('form[data-form="fix"]');
    if (xf) updateFixForm(xf);
    const qf = e.target.closest('form[data-form="pay"]');
    if (qf) updatePayForm(qf);
    const gf = e.target.closest('form[data-form="goal"]');
    if (gf) updateGoalPreview(gf);
    const sf = e.target.closest('form[data-form="sub"]');
    if (sf) updateSubForm(sf);
    const yf = e.target.closest('form[data-form="payfirst"]');
    if (yf) updatePayPreview(yf);
    const bf = e.target.closest('form[data-form="buy"]');
    if (bf) updateBuy(bf);
  });
  document.addEventListener('change', (e) => {
    const pf = e.target.closest('form[data-form="plan"]');
    if (pf) updatePlanPreview(pf);
    const tf = e.target.closest('form[data-form="tx"]');
    if (tf) {
      if (e.target.name === 'wallet') e.target.dataset.touched = '1';
      updateTxForm(tf, e.target.name === 'kind');
    }
    const gf = e.target.closest('form[data-form="goal"]');
    if (gf) updateGoalPreview(gf);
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
    document.documentElement.classList.toggle('calm', !motionOn());
    const t = db.settings.theme;
    if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t;
    else delete document.documentElement.dataset.theme;
  }

  // ===================== التشغيل =====================
  applyTheme();
  const autoPosted = postDueSubs();
  render();
  showLock();
  if (autoPosted.length) setTimeout(() => toast(`اتسجل لوحده: ${autoPosted.join("، ")}`), 600);
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  window.addEventListener('load', setupSW);
})();
