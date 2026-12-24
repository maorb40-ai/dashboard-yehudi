/* V19: "relevant now" card, weekly fridge page, simple screen, and optional free sync (Google Apps Script). */
(function () {
  'use strict';
  const { open, load, save, esc } = V18.ui;
  const $ = id => document.getElementById(id);
  const hm = d => d ? new Date(d).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' }) : '--:--';
  const addDays = (n, d = new Date()) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const txt = id => (($(id) || {}).textContent || '').trim();
  const hub = label => () => { const it = V18.HUB.flatMap(g => g[1]).find(x => x[0].includes(label)); if (it) it[1](); };
  const hebKey = d => { const h = V18.heb(d); return h.m + ' ' + h.d; };

  // ---------- upcoming personal dates (birthdays / memorials) ----------
  function personalOn(d) {
    const h = V18.heb(d);
    return (appSettings.personalEvents || []).filter(e => e.dateType === 'gregorian' ? e.gday === d.getDate() && e.gmonth === d.getMonth() + 1 : e.day === h.d && (e.month === h.m || (e.month === 'Adar' && h.m === 'Adar II') || (e.month === 'Adar I' && h.m === 'Adar')))
      .map(e => (e.type === 'memorial' ? '🕯️ אזכרה: ' : '🎂 ') + e.name);
  }

  // ---------- what matters right now ----------
  function relevant() {
    const now = new Date(), out = [], h = V18.heb(now), t = zmanimDataCache;
    const sunset = t && t.sunset ? new Date(t.sunset) : new Date(new Date().setHours(18, 0, 0, 0));
    const evening = now > new Date(sunset - 3600000), shab = document.body.classList.contains('shabbat-active');
    if (shab) return out;
    const iv = (shabbatIntervals || []).find(x => x.start && x.start > now);
    if (iv && iv.start - now < 30 * 3600000) { const m = Math.round((iv.start - now) / 60000); out.push(['🕯️ הדלקת נרות ב-' + hm(iv.start) + (m < 600 ? ' · בעוד ' + Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0') : ''), hub('ספירה לשבת')]); }
    if (V18.ui.eruvDue && V18.ui.eruvDue()) out.push(['🍲 צריך לעשות עירוב תבשילין', hub('עירוב')]);
    const last = (shabbatIntervals || []).find(x => x.end && now > x.end && now - x.end < 4 * 3600000);
    if (last) out.push(['🍷 שבוע טוב - הבדלה', () => $('siddurModal').showModal()]);
    let night = 0; for (let i = 0; i < 8; i++) { const x = V18.heb(addDays(1 - i)); if (x.m === 'Kislev' && x.d === 25) night = i + 1; }
    if (night && evening) out.push(['🕎 הערב מדליקים נר ' + night + ' של חנוכה', hub('נרות חנוכה')]);
    const omer = (h.m === 'Nisan' && h.d >= 15) || h.m === 'Iyar' || (h.m === 'Sivan' && h.d <= 4);
    if (omer && evening && localStorage.getItem('lastOmerCountDate') !== now.toDateString()) out.push(['🌾 ספירת העומר - עוד לא סומן הלילה', () => $('omerModal').showModal()]);
    if (h.d === 30 || h.d === 1) out.push(['🌙 ראש חודש - יעלה ויבוא והלל', hub('הלל')]);
    else if (V18.heb(addDays(1)).d === 1 || V18.heb(addDays(1)).d === 30) out.push(['🌙 ערב ראש חודש', hub('הלל')]);
    if (h.m === 'Nisan' && h.d === 14 || V18.heb(addDays(1)).m === 'Nisan' && V18.heb(addDays(1)).d === 14) out.push(['🍞 זמני ביעור חמץ', hub('ביעור')]);
    [[0, 'היום'], [1, 'מחר']].forEach(([n, w]) => personalOn(addDays(n)).forEach(s => out.push([w + ' · ' + s, () => openPersonalDatesModal()])));
    const late = tasks.filter(x => !x.done && x.due && x.due <= localDateStr()).length;
    if (late) out.push(['✅ ' + late + ' משימות שהגיע זמנן', hub('משימות+')]);
    if (forecastData && forecastData.d.precipitation_probability_max[1] >= 50) out.push(['☂️ מחר צפוי גשם (' + forecastData.d.precipitation_probability_max[1] + '%)', () => V18.ui.dayDetail(1)]);
    return out.slice(0, 5);
  }
  const bar = document.createElement('div'); bar.id = 'v19Now'; document.body.appendChild(bar);
  let sig = '', items = [];
  function drawNow() {
    items = load('nowCard', true) && !document.body.classList.contains('clock-focus') && !document.querySelector('.v19-simple-on') ? relevant() : [];
    // in the new interfaces the card sits inside the layout (under the header) so it never covers the buttons
    const skin = $('skinRoot'), host = document.documentElement.classList.contains('skin-on') && skin && skin.children.length ? skin : document.body;
    if (bar.parentNode !== host) host.insertBefore(bar, host === skin ? skin.children[1] : null);
    const s = items.map(x => x[0]).join('|'), hidden = load('nowHidden', '') === new Date().toDateString() + s;
    bar.style.display = items.length && !hidden ? 'flex' : 'none';
    if (s !== sig) { sig = s; bar.innerHTML = items.map((x, i) => '<button data-i="' + i + '">' + esc(x[0]) + '</button>').join('') + '<button data-x="1" title="הסתר להיום">✕</button>'; }
  }
  bar.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.x) { save('nowHidden', new Date().toDateString() + sig); drawNow(); } else items[+b.dataset.i][1](); };
  setInterval(drawNow, 20000); setTimeout(drawNow, 4000);
  new MutationObserver(() => setTimeout(drawNow, 0)).observe($('skinRoot'), { childList: true });

  // ---------- weekly page for the fridge ----------
  async function fridge() {
    if (!forecastData) await fetchForecast7();
    const days = Array.from({ length: 7 }, (_, i) => addDays(i));
    const rows = days.map((d, i) => {
      const k = localDateStr(d), iv = (shabbatIntervals || []).find(x => x.start && localDateStr(x.start) === k || x.end && localDateStr(x.end) === k);
      const marks = personalOn(d);
      if (iv && iv.start && localDateStr(iv.start) === k) marks.unshift('🕯️ כניסה ' + hm(iv.start));
      if (iv && iv.end && localDateStr(iv.end) === k) marks.unshift('✨ צאת ' + hm(iv.end));
      const fam = load('list:family', []).filter(x => x.date === k).map(x => x.what);
      const fc = forecastData && forecastData.d.time.indexOf(k), w = fc >= 0 && forecastData ? Math.round(forecastData.d.temperature_2m_max[fc]) + '°/' + Math.round(forecastData.d.temperature_2m_min[fc]) + '°' : '';
      return '<tr><td><b>' + d.toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'numeric' }) + '</b></td><td>' + new Intl.DateTimeFormat('he-IL-u-ca-hebrew', { day: 'numeric', month: 'long' }).format(d) + '</td><td>' + marks.concat(fam).map(esc).join('<br>') + '</td><td dir="ltr">' + w + '</td></tr>';
    }).join('');
    const open_ = tasks.filter(t => !t.done).slice(0, 12).map(t => '<li>☐ ' + esc(t.text) + '</li>').join('');
    const shop = get_shoppingItems().filter(t => !t.done).slice(0, 24).map(t => '<li>☐ ' + esc(t.text) + '</li>').join('');
    const body = '<h2>השבוע בבית' + (txt('parashaVal') && txt('parashaVal') !== '--' ? ' · ' + esc(txt('parashaVal')) : '') + '</h2><table class="v18-table"><tr><th>יום</th><th>תאריך עברי</th><th>מה יש</th><th>מזג אוויר</th></tr>' + rows + '</table><div class="v19-two"><div><h3>משימות</h3><ul>' + open_ + '</ul></div><div><h3>קניות</h3><ul>' + shop + '</ul></div></div>';
    const b = open('🖨️ דף שבועי למקרר', '<button class="btn" id="frP">הדפס</button>' + body);
    b.querySelector('#frP').onclick = () => { const w = window.open('', '_blank'); if (!w) return alert('הדפדפן חסם את חלון ההדפסה'); w.document.write('<html dir="rtl"><meta charset="utf-8"><style>@page{size:A4 portrait;margin:10mm}body{font:13px Arial}table{border-collapse:collapse;width:100%}td,th{border:1px solid #999;padding:6px;text-align:right;vertical-align:top}.v19-two{display:flex;gap:30px}.v19-two>div{flex:1}ul{list-style:none;padding:0;line-height:1.9}</style>' + body); w.document.close(); w.focus(); w.print(); };
  }

  // ---------- simple screen: clock, date, next zman, shabbat ----------
  const simple = document.createElement('div'); simple.id = 'v19Simple'; document.body.appendChild(simple);
  function drawSimple() {
    if (!load('simple', false)) return;
    const now = new Date(), t = gridTimes || zmanimDataCache;
    const next = t && ZMANIM_KEYS.filter(z => !z.calc).map(z => [z.label, zmanRaw(t, z)]).filter(z => z[1] && z[1] > now).sort((a, b) => a[1] - b[1])[0];
    const iv = (shabbatIntervals || []).find(x => x.end > now);
    simple.innerHTML = '<div class="c" dir="ltr">' + hm(now) + '</div><div class="h">' + esc(txt('hebrewDate')) + '</div><div class="g">' + now.toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'long' }) + '</div>' + (next ? '<div class="n">' + esc(next[0]) + ' · <b>' + hm(next[1]) + '</b></div>' : '') + (iv ? '<div class="s">שבת: כניסה ' + hm(iv.start) + ' · צאת ' + hm(iv.end) + '</div>' : '') + '<button>חזרה ללוח המלא</button>';
    simple.querySelector('button').onclick = () => setSimple(false);
  }
  function setSimple(on) { save('simple', on); simple.style.display = on ? 'flex' : 'none'; simple.classList.toggle('v19-simple-on', on); drawSimple(); drawNow(); }
  setInterval(drawSimple, 1000);

  // ---------- sync ----------
  // Three-way merge per item against the last synced copy, so additions and deletions from both sides survive.
  const keyOf = x => String(x && (x.id !== undefined ? x.id : x.text));
  function mergeList(base, mine, theirs) {
    const B = new Map((base || []).map(x => [keyOf(x), JSON.stringify(x)])), M = new Map((mine || []).map(x => [keyOf(x), x])), T = new Map((theirs || []).map(x => [keyOf(x), x])), out = [];
    new Set([...T.keys(), ...M.keys()]).forEach(k => {
      const m = M.get(k), t = T.get(k), b = B.get(k);
      if (m && t) out.push(JSON.stringify(m) !== b ? m : t);
      else if (m) { if (b === undefined || JSON.stringify(m) !== b) out.push(m); }
      else if (b === undefined || JSON.stringify(t) !== b) out.push(t);
    });
    return out;
  }
  function merge(base, mine, theirs) {
    base = base || {}; theirs = theirs || {};
    const shop = {};
    new Set([...Object.keys(mine.shop), ...Object.keys(theirs.shop || {})]).forEach(n => {
      const inBase = base.shop && base.shop[n], m = mine.shop[n], t = (theirs.shop || {})[n];
      if (inBase && (!m || !t)) return;
      shop[n] = mergeList(inBase, m, t);
    });
    return { tasks: mergeList(base.tasks, mine.tasks, theirs.tasks), notes: mergeList(base.notes, mine.notes, theirs.notes), shop };
  }
  // note images stay on the device (too big to sync)
  const snapshot = () => JSON.parse(JSON.stringify({ tasks, notes: notes.map(n => Object.assign({}, n, { img: undefined })), shop: shoppingLists }));
  function applyData(d) {
    tasks.splice(0, tasks.length, ...d.tasks);
    const img = new Map(notes.map(n => [keyOf(n), n.img]));
    notes.splice(0, notes.length, ...d.notes.map(n => img.get(keyOf(n)) ? Object.assign(n, { img: img.get(keyOf(n)) }) : n));
    Object.keys(shoppingLists).forEach(k => delete shoppingLists[k]);
    Object.assign(shoppingLists, d.shop);
    if (!shoppingLists[currentShoppingList]) { currentShoppingList = Object.keys(shoppingLists)[0] || 'כללי'; shoppingLists[currentShoppingList] = shoppingLists[currentShoppingList] || []; }
    localStorage.setItem('dashNotes', JSON.stringify(notes)); renderNotes(); saveTasks(); saveShoppingLists(); renderShoppingListSelect();
  }
  let busy = false, status = '';
  async function syncNow() {
    const c = load('sync', null); if (!c || !c.url || busy || !navigator.onLine) return;
    busy = true;
    try {
      const got = await (await fetch(c.url + '?token=' + encodeURIComponent(c.token))).json();
      if (got.error) throw new Error(got.error);
      const mine = snapshot(), merged = got.data ? merge(load('syncBase', null), mine, got.data) : mine;
      if (JSON.stringify(merged) !== JSON.stringify(mine)) applyData(merged);
      if (JSON.stringify(merged) !== JSON.stringify(got.data)) {
        const put = await (await fetch(c.url, { method: 'POST', body: JSON.stringify({ token: c.token, data: merged }) })).json();
        if (put.error) throw new Error(put.error);
      }
      save('syncBase', merged); save('calendar', got.events || []);
      status = '✅ סונכרן ב-' + hm(new Date());
    } catch (e) { status = '❌ הסנכרון נכשל: ' + e.message; }
    busy = false;
  }
  setInterval(() => { if (!document.hidden) syncNow(); }, 45000); setTimeout(syncNow, 8000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) syncNow(); });
  const validUrl = u => /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(u);
  function syncPanel() {
    const c = load('sync', {});
    const b = open('🔄 סנכרון עם הטלפון', '<p class="v18-note">חינם, דרך סקריפט בחשבון Google שלך. ההוראות בקובץ "הוראות_סנכרון.md".</p><div class="v18-form"><label>כתובת הסקריפט<input class="task-input" id="syU" dir="ltr" value="' + esc(c.url || '') + '"></label><label>סיסמת סנכרון<input class="task-input" id="syT" dir="ltr" value="' + esc(c.token || '') + '"></label></div><button class="btn" id="syS">שמור וסנכרן</button> <button class="btn" id="syL">📋 העתק קישור לטלפון</button> <button class="btn" id="syX">נתק</button><p id="syM">' + esc(status) + '</p>');
    b.querySelector('#syS').onclick = async () => {
      const url = $('syU').value.trim(), token = $('syT').value.trim();
      if (!validUrl(url) || token.length < 12) { $('syM').textContent = 'צריך כתובת שמסתיימת ב-/exec וסיסמה של 12 תווים לפחות'; return; }
      save('sync', { url, token }); save('syncBase', null); $('syM').textContent = 'מסנכרן...'; await syncNow(); $('syM').textContent = status;
    };
    b.querySelector('#syL').onclick = () => { const s = load('sync', null); if (!s) { $('syM').textContent = 'קודם שומרים'; return; } const link = location.origin + location.pathname + '#sync=' + btoa(JSON.stringify(s)); navigator.clipboard.writeText(link).then(() => $('syM').textContent = 'הקישור הועתק. לשלוח רק לעצמך - הוא כולל את הסיסמה.', () => prompt('העתק את הקישור:', link)); };
    b.querySelector('#syX').onclick = () => { localStorage.removeItem('v18:sync'); localStorage.removeItem('v18:syncBase'); status = 'נותק'; $('syM').textContent = status; };
  }
  // opening the link on the phone: the settings are in the #fragment, which is never sent to any server
  const m = /#sync=([A-Za-z0-9+/=]+)/.exec(location.hash);
  if (m) {
    try { const s = JSON.parse(atob(m[1])); if (validUrl(s.url) && confirm('לחבר את המכשיר הזה לסנכרון? לאשר רק אם הקישור הגיע ממך.')) { save('sync', s); save('syncBase', null); } } catch (e) { /* bad link */ }
    history.replaceState(null, '', location.pathname + location.search);
  }
  function calendarView() {
    const ev = load('calendar', []);
    open('📆 יומן Google', (ev.length ? ev.map(e => '<div class="v18-row"><b>' + new Date(e.start).toLocaleDateString('he-IL', { weekday: 'short', day: 'numeric', month: 'numeric' }) + (e.allDay ? '' : ' ' + hm(e.start)) + '</b><span>' + esc(e.title) + '</span></div>').join('') : '<p>אין אירועים, או שהסנכרון עוד לא הוגדר.</p>') + '<p class="v18-note">14 הימים הקרובים, מתעדכן עם הסנכרון.</p>');
  }

  V18.HUB.unshift(['חדש ב-V19', [['🖨️ דף שבועי למקרר', fridge], ['👓 מצב פשוט', () => { const d = $('v18Dlg'); if (d && d.open) d.close(); setSimple(true); }], ['🔄 סנכרון עם הטלפון', syncPanel], ['📆 יומן Google', calendarView], ['💡 כרטיס "מה עכשיו"', () => { const v = !load('nowCard', true); save('nowCard', v); save('nowHidden', ''); drawNow(); open('מה רלוונטי עכשיו', v ? '✅ הכרטיס מוצג בתחתית המסך' : 'הכרטיס כבוי'); }]]]);

  const st = document.createElement('style');
  st.textContent = `
  #v19Now{display:none;position:fixed;bottom:8px;left:50%;transform:translateX(-50%);z-index:920;gap:6px;flex-wrap:wrap;justify-content:center;max-width:94vw;direction:rtl}
  #skinRoot #v19Now{position:static;transform:none;max-width:none;flex:none}
  #v19Now button{background:#f5b942;color:#111;border:0;border-radius:999px;padding:8px 16px;font:800 15px 'Assistant',Arial,sans-serif;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.45)}
  #v19Now button[data-x]{background:#334155;color:#fff}
  #v19Simple{display:none;position:fixed;inset:0;z-index:930;background:#05070d;color:#fff;flex-direction:column;align-items:center;justify-content:center;gap:1.5vh;text-align:center;direction:rtl;font-family:'Assistant',Arial,sans-serif;overflow:auto}
  #v19Simple .c{font-size:24vmin;font-weight:800;line-height:1}#v19Simple .h{font-size:8vmin;color:#f5b942;font-weight:800}#v19Simple .g{font-size:4.5vmin;opacity:.8}
  #v19Simple .n,#v19Simple .s{font-size:5.5vmin;border:2px solid #334155;border-radius:3vmin;padding:1.2vh 4vmin}
  #v19Simple button{margin-top:2vh;background:none;border:1px solid #475569;color:#cbd5e1;border-radius:999px;padding:10px 22px;font-size:16px;cursor:pointer;min-height:44px}
  .v19-two{display:flex;gap:2em;flex-wrap:wrap}.v19-two>div{flex:1;min-width:180px}`;
  document.head.appendChild(st);
  if (load('simple', false)) setSimple(true);
})();
