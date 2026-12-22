/* V18 add-ons, batch 1. Loaded after the main script, so it shares appSettings, saveSettings, getJson, etc.
   All data is kept in localStorage under "v18:*". All prayer texts come from Sefaria at run time - none are typed here. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem('v18:' + k)); return v == null ? d : v; } catch (e) { return d; } };
  const save = (k, v) => { try { localStorage.setItem('v18:' + k, JSON.stringify(v)); return true; } catch (e) { alert('אין מקום לשמור במכשיר'); return false; } };
  const json = async u => { const r = await fetch(u); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); };
  const todayKey = (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');

  // ---------- Hebrew calendar (from the browser's own Hebrew calendar) ----------
  const hebFmt = new Intl.DateTimeFormat('en-u-ca-hebrew', { day: 'numeric', month: 'long', year: 'numeric' });
  function heb(d) {
    const p = hebFmt.formatToParts(d), get = t => (p.find(x => x.type === t) || {}).value || '';
    const y = parseInt(get('year'), 10);
    return { d: parseInt(get('day'), 10), m: get('month'), y, leap: (7 * y + 1) % 19 < 7 };
  }
  // days since a Hebrew date of the same year season (walks back at most `max` days)
  function daysSince(date, month, day, max) {
    for (let i = 0; i < max; i++) { const x = new Date(date); x.setDate(x.getDate() - i); const h = heb(x); if (h.m === month && h.d === day) return i; }
    return -1;
  }
  function insertions(date) {
    const h = heb(date), out = [];
    if (h.d === 30 || (h.d === 1 && h.m !== 'Tishri')) out.push(['ראש חודש', 'יעלה ויבוא - בעמידה ובברכת המזון']);
    if (h.m === 'Tishri' && h.d >= 15 && h.d <= 21) out.push(['סוכות', 'יעלה ויבוא']);
    if (h.m === 'Nisan' && h.d >= 15 && h.d <= 21) out.push(['פסח', 'יעלה ויבוא']);
    if ((h.m === 'Sivan' && h.d === 6) || (h.m === 'Tishri' && [1, 2, 22].includes(h.d))) out.push(['יום טוב', 'יעלה ויבוא']);
    const chan = daysSince(date, 'Kislev', 25, 8);
    if (chan >= 0) out.push(['חנוכה - יום ' + (chan + 1), 'על הניסים - בעמידה ובברכת המזון']);
    const adar = h.leap ? 'Adar II' : 'Adar';
    if (h.m === adar && h.d === 14) out.push(['פורים', 'על הניסים']);
    return out;
  }
  function seasonNotes(date) {
    const h = heb(date), notes = [];
    const between = (m1, d1, m2, d2) => { const order = ['Tishri', 'Heshvan', 'Kislev', 'Tevet', 'Shevat', 'Adar', 'Adar I', 'Adar II', 'Nisan', 'Iyar', 'Sivan', 'Tamuz', 'Av', 'Elul']; const v = (m, d) => order.indexOf(m) * 100 + d; return v(h.m, h.d) >= v(m1, d1) && v(h.m, h.d) <= v(m2, d2); };
    notes.push(between('Tishri', 22, 'Nisan', 14) ? 'משיב הרוח ומוריד הגשם' : 'מוריד הטל');
    notes.push(between('Heshvan', 7, 'Nisan', 14) ? 'ברך עלינו (ברכת השנים של החורף)' : 'ברכנו (ברכת השנים של הקיץ)');
    const fresh = [['Tishri', 22], ['Heshvan', 7], ['Nisan', 15]].some(([m, d]) => { const n = daysSince(date, m, d, 14); return n >= 0; });
    return { notes, fresh };
  }

  // ---------- dialog ----------
  const dlg = document.createElement('dialog');
  dlg.id = 'v18Dlg';
  dlg.innerHTML = '<div class="modal-header"><h2 id="v18Title"></h2><button class="close-btn" id="v18Close">✖</button></div><div id="v18Body"></div>';
  document.body.appendChild(dlg);
  $('v18Close').onclick = () => dlg.close();
  let cleanup = null;
  dlg.addEventListener('close', () => { if (cleanup) { cleanup(); cleanup = null; } });
  function open(title, html) { if (cleanup) { cleanup(); cleanup = null; } $('v18Title').textContent = title; $('v18Body').innerHTML = html; if (!dlg.open) dlg.showModal(); return $('v18Body'); }

  // ---------- Sefaria text viewer ----------
  const strip = h => String(h).replace(/<sup[^>]*>.*?<\/sup>|<i class="footnote">.*?<\/i>/g, '').replace(/<br\s*\/?>/g, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;|&thinsp;/g, ' ');
  async function sefaria(title, ref, filter) {
    const box = open(title, '<div class="v18-text">טוען מ-Sefaria...</div>').firstChild;
    const key = 'txt:' + ref;
    let he = load(key, null);
    try {
      if (!he) { const j = await json('https://www.sefaria.org/api/texts/' + encodeURIComponent(ref) + '?context=0&commentary=0'); he = [].concat(j.he || []).flat(3).map(strip).filter(Boolean); if (!he.length) throw new Error('empty'); save(key, he); }
      const lines = filter ? filter(he) : he;
      box.innerHTML = '<div class="v18-size"><button class="btn" data-z="1">A+</button><button class="btn" data-z="-1">A−</button></div>' + lines.map(l => '<p>' + esc(l) + '</p>').join('') + '<small>מקור: Sefaria</small>';
      let z = load('zoom', 0); const apply = () => box.style.fontSize = (1.25 + z * 0.15) + 'rem'; apply();
      box.querySelectorAll('[data-z]').forEach(b => b.onclick = () => { z = Math.max(-3, Math.min(8, z + Number(b.dataset.z))); save('zoom', z); apply(); });
    } catch (e) { box.innerHTML = 'לא הצלחתי לטעון את הטקסט (אין אינטרנט?). <a target="_blank" href="https://www.sefaria.org.il/' + encodeURIComponent(ref) + '">לפתוח ב-Sefaria</a>'; }
  }
  const SID = 'Siddur Edot HaMizrach, ';
  const TEHILLIM = ['1-9', '10-17', '18-22', '23-28', '29-34', '35-38', '39-43', '44-48', '49-54', '55-59', '60-65', '66-68', '69-71', '72-76', '77-78', '79-82', '83-87', '88-89', '90-96', '97-103', '104-105', '106-107', '108-112', '113-118', '119:1-96', '119:97-176', '120-134', '135-139', '140-144', '145-150'];
  function dailyTehillim() {
    const now = new Date(), h = heb(now), tomorrow = new Date(now.getTime() + 86400000);
    let range = TEHILLIM[h.d - 1];
    if (h.d === 29 && heb(tomorrow).d === 1) range = '140-150'; // short month: day 29 reads both
    const list = range.includes(':') ? null : range.split('-').map(Number);
    const body = open('תהילים ליום ' + h.d + ' בחודש', '<p>פרקים ' + esc(range) + '</p><div class="v18-grid" id="v18Th"></div>');
    const refs = list ? Array.from({ length: list[1] - list[0] + 1 }, (_, i) => 'Psalms ' + (list[0] + i)) : ['Psalms ' + range];
    refs.forEach(r => { const b = document.createElement('button'); b.className = 'btn'; b.textContent = r.replace('Psalms', 'פרק'); b.onclick = () => sefaria(b.textContent, r); body.querySelector('#v18Th').appendChild(b); });
  }
  function psalmByName() {
    const L = 'אבגדהוזחטיכלמנסעפצקרשת', fin = { 'ך': 'כ', 'ם': 'מ', 'ן': 'נ', 'ף': 'פ', 'ץ': 'צ' };
    const b = open('קי"ט לפי אותיות השם', '<input id="v18Name" class="task-input" placeholder="לדוגמה: שם ושם האם"><label><input type="checkbox" id="v18Nsh" checked> להוסיף אותיות "נשמה"</label> <button class="btn" id="v18Go">הצג</button>');
    b.querySelector('#v18Go').onclick = () => {
      const letters = [...(b.querySelector('#v18Name').value + (b.querySelector('#v18Nsh').checked ? 'נשמה' : ''))].map(c => fin[c] || c).filter(c => L.includes(c));
      if (!letters.length) return;
      sefaria('פרק קי"ט: ' + letters.join(' '), 'Psalms 119', he => letters.flatMap(c => ['— אות ' + c + ' —', ...he.slice(L.indexOf(c) * 8, L.indexOf(c) * 8 + 8)]));
    };
  }
  async function calendarItem(name, title) {
    open(title, 'טוען...');
    try {
      const j = await json('https://www.sefaria.org/api/calendars?timezone=Asia/Jerusalem');
      const it = j.calendar_items.find(i => i.title.en === name);
      if (!it) throw new Error('missing');
      sefaria(title + ' - ' + it.displayValue.he, it.ref);
    } catch (e) { $('v18Body').textContent = 'לא הצלחתי לטעון (אין אינטרנט?)'; }
  }
  function avot() {
    const now = new Date(), sat = new Date(now); sat.setDate(sat.getDate() + (6 - sat.getDay()));
    let weeks = -1;
    for (let d = new Date(sat); daysSince(d, 'Nisan', 22, 1) !== 0 && weeks < 30; weeks++) { const h = heb(d); if (h.m === 'Tishri' || (h.m === 'Nisan' && h.d <= 22) || ['Heshvan', 'Kislev', 'Tevet', 'Shevat', 'Adar', 'Adar I', 'Adar II'].includes(h.m)) break; d.setDate(d.getDate() - 7); }
    const h = heb(sat), summer = (h.m === 'Nisan' && h.d > 22) || ['Iyar', 'Sivan', 'Tamuz', 'Av', 'Elul'].includes(h.m);
    if (!summer) { open('פרקי אבות', '<p>נאמרים בשבתות שבין פסח לראש השנה.</p><div class="v18-grid">' + [1, 2, 3, 4, 5, 6].map(n => '<button class="btn" data-p="' + n + '">פרק ' + n + '</button>').join('') + '</div>').querySelectorAll('[data-p]').forEach(x => x.onclick = () => sefaria('אבות פרק ' + x.dataset.p, 'Pirkei Avot ' + x.dataset.p)); return; }
    const p = (((weeks % 6) + 6) % 6) + 1; sefaria('אבות - פרק ' + p + ' (השבוע)', 'Pirkei Avot ' + p);
  }

  // ---------- generic lists (one engine for many trackers) ----------
  // field types: text, date, number, time, check, photo
  const LISTS = {
    names: { t: 'שמות לתפילה', f: [['name', 'שם ושם האם'], ['why', 'בקשה (רפואה/זיווג/פרנסה)']] },
    study: { t: 'מעקב לימוד אישי', f: [['name', 'מסכת / ספר'], ['total', 'סה"כ יחידות', 'number'], ['done', 'למדתי', 'number']], bar: 1 },
    mishna: { t: 'חלוקת משניות לעילוי נשמת', f: [['who', 'שם הנפטר'], ['part', 'מסכת / פרקים'], ['by', 'מי לוקח'], ['ok', 'סיים', 'check']] },
    family: { t: 'לוח משפחתי', f: [['date', 'תאריך', 'date'], ['who', 'מי'], ['what', 'מה']], sort: 'date' },
    chores: { t: 'תורנות מטלות', f: [['what', 'מטלה'], ['people', 'שמות, מופרדים בפסיק']], note: r => { const p = (r.people || '').split(',').map(s => s.trim()).filter(Boolean); return p.length ? 'השבוע: ' + p[Math.floor((Date.now() / 86400000 + 4) / 7) % p.length] : ''; } },
    points: { t: 'ניקוד ופרסים לילדים', f: [['who', 'ילד/ה'], ['points', 'נקודות', 'number'], ['prize', 'פרס ביעד'], ['goal', 'יעד', 'number']], plus: 'points', bar: 2 },
    menu: { t: 'תפריט שבת', f: [['meal', 'סעודה'], ['dish', 'מנה'], ['buy', 'מה לקנות'], ['ok', 'מוכן', 'check']] },
    guests: { t: 'אורחים לשבת', f: [['name', 'שם'], ['count', 'כמה', 'number'], ['sleep', 'איפה ישן'], ['food', 'אלרגיות / הערות']] },
    bills: { t: 'תשלומים קבועים', f: [['what', 'תשלום'], ['date', 'לתשלום עד', 'date'], ['sum', 'סכום', 'number'], ['ok', 'שולם', 'check']], sort: 'date', due: 'date' },
    meds: { t: 'מעקב תרופות', f: [['who', 'למי'], ['what', 'תרופה'], ['time', 'שעה', 'time']], daily: 'נלקח היום', note: () => 'אינו תחליף להנחיות רופא' },
    memorial: { t: 'אלבום זיכרון', f: [['name', 'שם הנפטר'], ['date', 'תאריך פטירה', 'date'], ['story', 'כמה מילים'], ['photo', 'תמונה', 'photo']], note: r => r.date ? 'תאריך עברי: ' + new Intl.DateTimeFormat('he-u-ca-hebrew', { day: 'numeric', month: 'long' }).format(new Date(r.date + 'T12:00')) : '' },
    events: { t: 'מונה לאירוע משפחתי', f: [['what', 'אירוע'], ['date', 'תאריך', 'date'], ['prep', 'הכנות']], sort: 'date', due: 'date' },
    hours: { t: 'שעות פתיחה בערב חג', f: [['place', 'מקום'], ['hours', 'שעות'], ['phone', 'טלפון']] }
  };
  function list(key) {
    const L = LISTS[key], rows = load('list:' + key, []);
    if (L.sort) rows.sort((a, b) => String(a[L.sort] || '9999').localeCompare(String(b[L.sort] || '9999')));
    const persist = () => { save('list:' + key, rows); list(key); };
    const inp = ([k, label, type]) => type === 'check' ? '' : type === 'photo' ? '<label class="btn">📷 ' + label + '<input type="file" accept="image/*" data-k="' + k + '" hidden></label>' : '<label>' + label + '<input class="task-input" data-k="' + k + '" type="' + (type || 'text') + '"></label>';
    const days = d => Math.round((new Date(d + 'T12:00') - new Date(todayKey() + 'T12:00')) / 86400000);
    const body = open(L.t, '<div class="v18-form">' + L.f.map(inp).join('') + '<button class="btn" id="v18Add">➕ הוסף</button></div>' + (rows.length ? rows.map((r, i) => {
      const cells = L.f.map(([k, label, type]) => type === 'check' ? '<label><input type="checkbox" data-c="' + k + '" data-i="' + i + '"' + (r[k] ? ' checked' : '') + '> ' + label + '</label>' : type === 'photo' ? (r[k] ? '<img src="' + esc(r[k]) + '" alt="">' : '') : r[k] ? '<span><small>' + label + ':</small> ' + esc(r[k]) + '</span>' : '').join('');
      let extra = L.note ? '<span class="v18-note">' + esc(L.note(r)) + '</span>' : '';
      if (L.due && r[L.due] && !r.ok) { const n = days(r[L.due]); extra += '<span class="v18-note">' + (n < 0 ? 'עבר לפני ' + -n + ' ימים' : n === 0 ? 'היום' : 'בעוד ' + n + ' ימים') + '</span>'; }
      if (L.bar === 1 && +r.total) extra += '<progress max="' + +r.total + '" value="' + (+r.done || 0) + '"></progress><button class="btn" data-inc="done" data-i="' + i + '">+1</button>';
      if (L.bar === 2) extra += (+r.goal ? '<progress max="' + +r.goal + '" value="' + (+r.points || 0) + '"></progress>' : '') + '<button class="btn" data-inc="points" data-i="' + i + '">+1</button>';
      if (L.daily) extra += '<label><input type="checkbox" data-day="' + i + '"' + (r.last === todayKey() ? ' checked' : '') + '> ' + L.daily + '</label>';
      return '<div class="v18-row">' + cells + extra + '<button class="btn" data-del="' + i + '">🗑️</button></div>';
    }).join('') : '<p class="v18-note">עדיין אין רשומות</p>'));
    const draft = {};
    body.querySelectorAll('input[type=file]').forEach(f => f.onchange = () => {
      const img = new Image(); img.onload = () => { const s = Math.min(1, 600 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = img.width * s; c.height = img.height * s; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); draft[f.dataset.k] = c.toDataURL('image/jpeg', 0.8); f.parentElement.style.outline = '2px solid var(--gold)'; }; img.src = URL.createObjectURL(f.files[0]);
    });
    body.querySelector('#v18Add').onclick = () => {
      const r = Object.assign({}, draft);
      body.querySelectorAll('.v18-form input[data-k]:not([type=file])').forEach(x => { if (x.value.trim()) r[x.dataset.k] = x.value.trim(); });
      if (!Object.keys(r).length) return; rows.push(r); persist();
    };
    body.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { if (confirm('למחוק את הרשומה?')) { rows.splice(+b.dataset.del, 1); persist(); } });
    body.querySelectorAll('[data-c]').forEach(b => b.onchange = () => { rows[+b.dataset.i][b.dataset.c] = b.checked; persist(); });
    body.querySelectorAll('[data-inc]').forEach(b => b.onclick = () => { const r = rows[+b.dataset.i]; r[b.dataset.inc] = (+r[b.dataset.inc] || 0) + 1; persist(); });
    body.querySelectorAll('[data-day]').forEach(b => b.onchange = () => { rows[+b.dataset.day].last = b.checked ? todayKey() : ''; persist(); });
  }

  // ---------- tools ----------
  function meat() {
    const t = load('meat', []);
    const fmt = ms => { const s = Math.max(0, Math.round(ms / 1000)); return Math.floor(s / 3600) + ':' + String(Math.floor(s % 3600 / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
    const b = open('טיימר בשר-חלב', '<div class="v18-form"><label>מי<input class="task-input" id="v18Who"></label><label>שעות המתנה<input class="task-input" id="v18Hrs" type="number" value="6" min="0.5" step="0.5"></label><button class="btn" id="v18Start">אכלתי בשרי עכשיו</button></div><div id="v18Meat"></div>');
    const draw = () => { $('v18Meat').innerHTML = t.map((x, i) => '<div class="v18-row"><b>' + esc(x.who) + '</b><span>' + (x.end > Date.now() ? 'נשארו ' + fmt(x.end - Date.now()) : '✅ מותר בחלבי') + '</span><button class="btn" data-i="' + i + '">🗑️</button></div>').join(''); $('v18Meat').querySelectorAll('[data-i]').forEach(x => x.onclick = () => { t.splice(+x.dataset.i, 1); save('meat', t); draw(); }); };
    b.querySelector('#v18Start').onclick = () => { t.push({ who: b.querySelector('#v18Who').value.trim() || 'אני', end: Date.now() + Number(b.querySelector('#v18Hrs').value || 6) * 3600000 }); save('meat', t); draw(); };
    draw(); const iv = setInterval(draw, 1000); cleanup = () => clearInterval(iv);
  }
  function maaser() {
    const rows = load('maaser', []);
    const due = rows.reduce((s, r) => s + (r.type === 'in' ? r.sum * r.pct / 100 : -r.sum), 0);
    const b = open('מחשבון מעשר כספים', '<div class="v18-form"><label>סכום ₪<input class="task-input" id="v18Sum" type="number"></label><label>אחוז<select class="task-input" id="v18Pct"><option value="10">מעשר 10%</option><option value="20">חומש 20%</option></select></label><button class="btn" data-t="in">הכנסה</button><button class="btn" data-t="out">נתתי צדקה</button></div><h3>יתרה להפרשה: ₪' + due.toFixed(0) + '</h3>' + rows.slice(-15).reverse().map(r => '<div class="v18-row"><span>' + r.date + '</span><span>' + (r.type === 'in' ? 'הכנסה' : 'צדקה') + ' ₪' + r.sum + '</span></div>').join(''));
    b.querySelectorAll('[data-t]').forEach(x => x.onclick = () => { const sum = Number(b.querySelector('#v18Sum').value); if (!(sum > 0)) return; rows.push({ type: x.dataset.t, sum, pct: Number(b.querySelector('#v18Pct').value), date: todayKey() }); save('maaser', rows); maaser(); });
  }
  async function currency() {
    const b = open('שער מטבעות', 'טוען...');
    try { const j = await json('https://open.er-api.com/v6/latest/ILS'); b.innerHTML = [['USD', 'דולר'], ['EUR', 'אירו'], ['GBP', 'ליש"ט'], ['JOD', 'דינר ירדני']].map(([c, n]) => '<div class="v18-row"><span>' + n + '</span><b>₪' + (1 / j.rates[c]).toFixed(3) + '</b></div>').join('') + '<small>מקור: open.er-api.com, מתעדכן פעם ביום. לא שער בנק ישראל. ' + esc(j.time_last_update_utc) + '</small>'; }
    catch (e) { b.textContent = 'אין חיבור לשער המטבעות'; }
  }
  function compass() {
    const lat = (typeof currentLat === 'number' ? currentLat : 31.67) * Math.PI / 180, lng = (typeof currentLng === 'number' ? currentLng : 34.57) * Math.PI / 180;
    const jLat = 31.7781 * Math.PI / 180, jLng = 35.2354 * Math.PI / 180, dl = jLng - lng;
    const bearing = (Math.atan2(Math.sin(dl) * Math.cos(jLat), Math.cos(lat) * Math.sin(jLat) - Math.sin(lat) * Math.cos(jLat) * Math.cos(dl)) * 180 / Math.PI + 360) % 360;
    const b = open('כיוון לירושלים', '<div class="v18-compass"><div id="v18Needle" style="transform:rotate(' + bearing + 'deg)">⬆</div></div><p id="v18CompTxt">כיוון להר הבית: ' + Math.round(bearing) + '° מהצפון</p><button class="btn" id="v18Sensor">הפעל חיישן כיוון</button><p class="v18-note">בלי חיישן: ראש המסך נחשב צפון. כדאי לכייל את המצפן ולהתרחק ממתכות.</p>');
    const onO = e => { const head = e.webkitCompassHeading != null ? e.webkitCompassHeading : e.absolute && e.alpha != null ? 360 - e.alpha : null; if (head == null) return; $('v18Needle').style.transform = 'rotate(' + (bearing - head) + 'deg)'; };
    b.querySelector('#v18Sensor').onclick = async () => { try { if (window.DeviceOrientationEvent && DeviceOrientationEvent.requestPermission && await DeviceOrientationEvent.requestPermission() !== 'granted') throw 0; addEventListener('deviceorientationabsolute', onO); addEventListener('deviceorientation', onO); cleanup = () => { removeEventListener('deviceorientationabsolute', onO); removeEventListener('deviceorientation', onO); }; } catch (e) { $('v18CompTxt').textContent = 'אין הרשאה לחיישן הכיוון'; } };
  }
  function voice() {
    const notes = load('voice', []);
    const b = open('פתק קולי משפחתי', '<button class="btn" id="v18Rec">🎤 הקלט (עד 20 שניות)</button>' + notes.map((n, i) => '<div class="v18-row"><span>' + n.date + '</span><audio controls src="' + n.data + '"></audio><button class="btn" data-i="' + i + '">🗑️</button></div>').join(''));
    b.querySelectorAll('[data-i]').forEach(x => x.onclick = () => { notes.splice(+x.dataset.i, 1); save('voice', notes); voice(); });
    let rec = null;
    b.querySelector('#v18Rec').onclick = async function () {
      if (rec) { rec.stop(); return; }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true }), chunks = [];
        rec = new MediaRecorder(stream); rec.ondataavailable = e => chunks.push(e.data);
        rec.onstop = () => { stream.getTracks().forEach(t => t.stop()); const fr = new FileReader(); fr.onload = () => { notes.unshift({ date: new Date().toLocaleString('he-IL'), data: fr.result }); if (save('voice', notes.slice(0, 5)) && dlg.open) voice(); }; fr.readAsDataURL(new Blob(chunks, { type: rec.mimeType })); rec = null; };
        rec.start(); this.textContent = '⏹ עצור'; const r = rec; setTimeout(() => { if (r.state === 'recording') r.stop(); }, 20000);
        cleanup = () => { if (r.state === 'recording') r.stop(); };
      } catch (e) { this.textContent = 'אין הרשאה למיקרופון'; }
    };
  }
  function lessons() {
    const url = load('lesson', '');
    const b = open('שיעור יומי', '<div class="v18-form"><label>קישור לקובץ שמע (mp3) או לדף שיעור<input class="task-input" id="v18Url" value="' + esc(url) + '"></label><button class="btn" id="v18SaveUrl">שמור</button></div>' + (/^https:/.test(url) ? (/\.(mp3|m4a|ogg)(\?|$)/i.test(url) ? '<audio controls style="width:100%" src="' + esc(url) + '"></audio>' : '<a class="btn" target="_blank" rel="noopener" href="' + esc(url) + '">▶ פתח את השיעור</a>') : ''));
    b.querySelector('#v18SaveUrl').onclick = () => { save('lesson', b.querySelector('#v18Url').value.trim()); lessons(); };
  }

  // ---------- today card (insertions + season) ----------
  function today() {
    const now = new Date(), ins = insertions(now), s = seasonNotes(now), h = heb(now);
    open('מה אומרים היום', (ins.length ? ins.map(([n, w]) => '<div class="v18-row"><b>' + n + '</b><span>' + w + '</span></div>').join('') : '<p>אין היום תוספות מיוחדות.</p>') + s.notes.map(n => '<div class="v18-row"><span>' + n + (s.fresh ? ' ⚠️ שינוי לאחרונה' : '') + '</span></div>').join('') + '<p class="v18-note">לפי התאריך העברי של היום (' + h.d + ' בחודש), מתחלף בחצות ולא בשקיעה. ביום טוב ובשבת יש דינים נוספים.</p>');
  }
  function banner() {
    const now = new Date(), ins = insertions(now), s = seasonNotes(now);
    let el = $('v18Today');
    const text = ins.map(x => x[0] + ': ' + x[1].split(' - ')[0]).concat(s.fresh ? s.notes : []).join(' · ');
    if (!text) { if (el) el.remove(); return; }
    if (!el) { const host = document.querySelector('.greeting-weather'); if (!host) return; el = document.createElement('div'); el.id = 'v18Today'; el.className = 'weather-info'; el.onclick = today; host.appendChild(el); }
    el.textContent = '📿 ' + text;
  }

  // ---------- system ----------
  const CHANGES = ['מרכז תוספות חדש בכפתור "➕ תוספות"', 'מה אומרים היום: יעלה ויבוא, על הניסים, ברכת השנים', 'קידוש, הבדלה, ברכת הבנים ותיקון חצות מסידור עדות המזרח', 'תהילים יומי וקי"ט לפי שם', 'מעקבים למשפחה ולבית, טיימר בשר-חלב, מעשר', 'מצפן לירושלים, פתק קולי, שער מטבעות'];
  function whatsNew() { open('מה חדש', '<ul>' + CHANGES.map(c => '<li>' + c + '</li>').join('') + '</ul>'); }
  function help() { open('עזרה', '<p>כל כלי נפתח מהכפתור "➕ תוספות". הרשומות נשמרות במכשיר הזה בלבד, ולכן כדאי לגבות מדי פעם ("גיבוי התוספות").</p><p>נוסחי התפילה נטענים מ-Sefaria ונשמרים במכשיר אחרי הפתיחה הראשונה.</p><p>לחיצה כפולה על מקום ריק מחליפה בין זמני היום לתחזית.</p>'); }
  function backup() {
    const data = () => JSON.stringify(Object.fromEntries(Object.keys(localStorage).filter(k => k.startsWith('v18:') && !k.startsWith('v18:txt:')).map(k => [k, localStorage.getItem(k)])));
    const last = load('lastBackup', '');
    const b = open('גיבוי התוספות', '<p>גיבוי אחרון: ' + (last || 'עדיין לא') + '</p><button class="btn" id="v18Exp">💾 ייצוא</button> <label class="btn">📂 ייבוא<input type="file" id="v18Imp" accept=".json" hidden></label><p class="v18-note">הגיבוי הקיים בהגדרות אינו כולל את התוספות החדשות.</p>');
    b.querySelector('#v18Exp').onclick = () => { const a = document.createElement('a'), text = data(), name = 'dashboard-addons-' + todayKey() + '.json'; if (window.AndroidBridge && AndroidBridge.saveFile) AndroidBridge.saveFile(name, text); else { a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = name; a.click(); } save('lastBackup', todayKey()); };
    b.querySelector('#v18Imp').onchange = async e => { try { const j = JSON.parse(await e.target.files[0].text()); Object.entries(j).forEach(([k, v]) => { if (k.startsWith('v18:') && typeof v === 'string') localStorage.setItem(k, v); }); alert('הגיבוי שוחזר'); } catch (err) { alert('קובץ לא תקין'); } };
  }
  addEventListener('error', e => { const log = load('errors', []); log.push(new Date().toISOString() + ' ' + e.message + ' @' + e.lineno); save('errors', log.slice(-40)); });
  function errorLog() {
    const log = load('errors', []);
    const b = open('יומן תקלות', '<button class="btn" id="v18Copy">📋 העתק</button> <button class="btn" id="v18Clr">נקה</button><pre dir="ltr">' + (log.length ? log.map(esc).join('\n') : 'אין תקלות') + '</pre>');
    b.querySelector('#v18Copy').onclick = () => navigator.clipboard && navigator.clipboard.writeText(log.join('\n'));
    b.querySelector('#v18Clr').onclick = () => { save('errors', []); errorLog(); };
  }

  // ---------- hub ----------
  const HUB = [
    ['תפילה', [['📿 מה אומרים היום', today], ['📖 תהילים יומי', dailyTehillim], ['🕊️ קי"ט לפי שם', psalmByName], ['📝 שמות לתפילה', () => list('names')], ['🍷 קידוש ליל שבת', () => sefaria('קידוש ליל שבת', SID + 'Shabbat Evening, Kiddush')], ['🍇 קידוש יום שבת', () => sefaria('קידוש היום', SID + 'Daytime Meal, Kiddush')], ['🕯️ הבדלה', () => sefaria('הבדלה', SID + 'Havdalah, Havdala')], ['🤲 ברכת הבנים', () => sefaria('ברכת הבנים', SID + 'Shabbat Evening, Blessing of Children')], ['🌑 תיקון רחל', () => sefaria('תיקון רחל', SID + 'The Midnight Rite, Tikkun Rachel')], ['🌒 תיקון לאה', () => sefaria('תיקון לאה', SID + 'The Midnight Rite, Tikkun Leah')], ['🧭 כיוון לירושלים', compass]]],
    ['לימוד', [['📜 פרשת השבוע', () => calendarItem('Parashat Hashavua', 'פרשת השבוע')], ['📚 הפטרה', () => calendarItem('Haftarah', 'הפטרה')], ['⚖️ הלכה יומית', () => calendarItem('Halakhah Yomit', 'הלכה יומית')], ['👴 פרקי אבות', avot], ['📈 מעקב לימוד', () => list('study')], ['🕯️ חלוקת משניות', () => list('mishna')], ['🎧 שיעור יומי', lessons]]],
    ['בית ומשפחה', [['🗓️ לוח משפחתי', () => list('family')], ['🧹 תורנות מטלות', () => list('chores')], ['⭐ ניקוד לילדים', () => list('points')], ['🍲 תפריט שבת', () => list('menu')], ['🧳 אורחים', () => list('guests')], ['🎙️ פתק קולי', voice], ['🥛 בשר-חלב', meat], ['🪙 מעשר כספים', maaser], ['💳 תשלומים', () => list('bills')], ['💊 תרופות', () => list('meds')], ['🖼️ אלבום זיכרון', () => list('memorial')], ['🎉 מונה לאירוע', () => list('events')], ['🏪 שעות ערב חג', () => list('hours')]]],
    ['מידע ומערכת', [['💱 שער מטבעות', currency], ['🆕 מה חדש', whatsNew], ['❓ עזרה', help], ['💾 גיבוי התוספות', backup], ['🐞 יומן תקלות', errorLog]]]
  ];
  function hub() {
    const b = open('➕ תוספות', HUB.map(([g, items], gi) => '<h3>' + g + '</h3><div class="v18-grid">' + items.map(([n], i) => '<button class="btn" data-g="' + gi + '" data-i="' + i + '">' + n + '</button>').join('') + '</div>').join(''));
    b.querySelectorAll('[data-g]').forEach(x => x.onclick = () => HUB[+x.dataset.g][1][+x.dataset.i][1]());
  }

  const style = document.createElement('style');
  style.textContent = '#v18Dlg{width:min(900px,92vw);max-height:88vh}#v18Body{max-height:70vh;overflow:auto;font-size:1.05rem;padding:4px}#v18Body .btn{font-size:1rem;min-height:44px;color:var(--text-color)}#v18Body h3{margin:14px 0 6px;color:var(--gold)}' +
    '.v18-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:8px}.v18-form{display:flex;flex-wrap:wrap;gap:8px;align-items:flex-end;margin-bottom:12px}.v18-form label{display:flex;flex-direction:column;font-size:.85rem;gap:3px}' +
    '.v18-row{display:flex;flex-wrap:wrap;gap:12px;align-items:center;border-bottom:1px solid var(--card-border);padding:8px 0}.v18-row img{width:70px;height:70px;object-fit:cover;border-radius:8px}.v18-row [data-del]{margin-inline-start:auto}.v18-note{color:var(--muted-text);font-size:.85rem}' +
    '.v18-text{line-height:1.9;font-family:"Frank Ruhl Libre","David","Times New Roman",serif}.v18-text p{margin:0 0 .5em}.v18-size{position:sticky;top:0;display:flex;gap:6px;justify-content:flex-end}.v18-compass{font-size:110px;width:170px;height:170px;border:3px solid var(--gold);border-radius:50%;margin:auto;display:flex;align-items:center;justify-content:center}#v18Today{cursor:pointer;color:var(--gold);font-weight:800;font-size:.9vw}';
  document.head.appendChild(style);

  const actions = document.querySelector('.header-actions');
  if (actions) { const b = document.createElement('button'); b.className = 'btn'; b.id = 'btnAddons'; b.style.cssText = 'background:linear-gradient(45deg,#d97706,#f59e0b);color:#111;margin-left:1vw'; b.textContent = '➕ תוספות'; b.onclick = hub; actions.insertBefore(b, actions.firstChild); }
  banner(); setInterval(banner, 10 * 60000);
  window.V18 = { hub, insertions, seasonNotes, heb, HUB, ui: { open, sefaria, load, save, esc, list, LISTS } };
})();
