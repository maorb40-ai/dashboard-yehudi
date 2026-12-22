/* V18 batch 2: more tools and upgrades to existing features. Builds on v18.js (V18.ui) and the main script globals. */
(function () {
  'use strict';
  const { open, sefaria, load, save, esc, list, LISTS } = V18.ui;
  const $ = id => document.getElementById(id);
  const json = async u => { const r = await fetch(u); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); };
  const hm = d => d ? new Date(d).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' }) : '--:--';
  const dk = (d = new Date()) => localDateStr(d);
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const row = h => '<div class="v18-row">' + h + '</div>';
  const note = t => '<p class="v18-note">' + t + '</p>';
  const SID = 'Siddur Edot HaMizrach, ';
  const dayZmanim = async d => (await json('https://www.hebcal.com/zmanim?cfg=json&latitude=' + currentLat + '&longitude=' + currentLng + '&tzid=Asia/Jerusalem&date=' + dk(d))).times;
  const findHeb = (month, day) => { for (let i = 0; i < 400; i++) { const d = addDays(new Date(new Date().setHours(12, 0, 0, 0)), i), h = V18.heb(d); if (h.m === month && h.d === day) return d; } return null; };
  const speak = t => { try { const u = new SpeechSynthesisUtterance(t); u.lang = 'he-IL'; speechSynthesis.speak(u); } catch (e) { /* no speech engine */ } };

  // ---------- holidays ----------
  function chanukah() {
    let night = 0; for (let i = 0; i < 8; i++) { const h = V18.heb(addDays(new Date(), 1 - i)); if (h.m === 'Kislev' && h.d === 25) night = i + 1; }
    const b = open('נרות חנוכה', '<p>' + (night ? 'הערב מדליקים נר ' + night + ' (לפי התאריך הלועזי; ההדלקה אחרי השקיעה)' : 'כרגע לא ימי חנוכה') + '</p><button class="btn" id="v18Cl">🕎 ברכות והדלקה</button>');
    b.querySelector('#v18Cl').onclick = () => sefaria('הדלקת נרות חנוכה', SID + 'Hanukkah, Menorah Lighting');
  }
  async function chametz() {
    const d = findHeb('Nisan', 14);
    const b = open('ביעור חמץ', 'טוען...');
    try {
      const t = await dayZmanim(d), rise = new Date(t.sunrise), h = (new Date(t.sunset) - rise) / 12;
      const mgaStart = new Date(t.alotHaShachar), mgaH = t.tzeit72min ? (new Date(t.tzeit72min) - mgaStart) / 12 : h;
      b.innerHTML = '<h3>ערב פסח ' + d.toLocaleDateString('he-IL') + '</h3>' + row('<b>סוף זמן אכילת חמץ</b><span>גר"א ' + hm(+rise + 4 * h) + ' · מג"א ' + hm(+mgaStart + 4 * mgaH) + '</span>') + row('<b>סוף זמן ביעור</b><span>גר"א ' + hm(+rise + 5 * h) + ' · מג"א ' + hm(+mgaStart + 5 * mgaH) + '</span>') +
        note('חישוב לפי שעות זמניות, למיקום הנוכחי. יש להשוות ללוח של בית הכנסת. בשנה שבה ערב פסח חל בשבת הדינים שונים.') + '<a class="btn" target="_blank" href="https://www.sefaria.org.il/Shulchan_Arukh%2C_Orach_Chayim.431">שו"ע הלכות בדיקת חמץ</a>';
    } catch (e) { b.textContent = 'אין חיבור לחישוב הזמנים'; }
  }
  function haggadah() {
    const P = [['Kadesh', 'קדש'], ['Urchatz', 'ורחץ'], ['Karpas', 'כרפס'], ['Yachatz', 'יחץ'], ['Magid', 'מגיד'], ['Rachtzah', 'רחצה'], ['Motzi Matzah', 'מוציא מצה'], ['Maror', 'מרור'], ['Korech', 'כורך'], ['Shulchan Orech', 'שולחן עורך'], ['Tzafun', 'צפון'], ['Barech', 'ברך'], ['Hallel', 'הלל'], ['Nirtzah', 'נרצה']];
    const show = i => sefaria('הגדה - ' + P[i][1], 'Pesach Haggadah Edot Hamizrah, ' + P[i][0]);
    open('הגדה של פסח (עדות המזרח)', '<div class="v18-grid">' + P.map((p, i) => '<button class="btn" data-i="' + i + '">' + p[1] + '</button>').join('') + '</div>').querySelectorAll('[data-i]').forEach(x => x.onclick = () => show(+x.dataset.i));
  }
  // Yom Tov falling on Friday -> eruv tavshilin is needed the day before the Yom Tov starts
  function eruvDue() {
    const today = V18.heb(new Date());
    for (let i = 1; i <= 2; i++) {
      const d = addDays(new Date(), i); if (d.getDay() !== 5) continue;
      const h = V18.heb(d), yt = (h.m === 'Tishri' && [1, 2, 15, 22].includes(h.d)) || (h.m === 'Nisan' && [15, 21].includes(h.d)) || (h.m === 'Sivan' && h.d === 6);
      const tYt = (today.m === 'Tishri' && [1, 2, 15, 22].includes(today.d)) || (today.m === 'Nisan' && [15, 21].includes(today.d));
      if (yt && !tYt) return d;
    }
    return null;
  }
  function eruv() {
    const d = eruvDue();
    open('עירוב תבשילין', (d ? '<h3>⚠️ יום טוב ביום שישי ' + d.toLocaleDateString('he-IL') + ' - יש לעשות עירוב תבשילין לפני כניסת החג</h3>' : '<p>אין צורך בעירוב תבשילין ביומיים הקרובים.</p>') + '<a class="btn" target="_blank" href="https://www.sefaria.org.il/Shulchan_Arukh%2C_Orach_Chayim.527">שו"ע או"ח תקכ"ז (הנוסח וההלכות)</a>');
  }
  async function levana() {
    const b = open('ברכת הלבנה בליל שמיים בהירים', 'טוען...');
    try {
      const j = await json('https://api.open-meteo.com/v1/forecast?latitude=' + currentLat + '&longitude=' + currentLng + '&hourly=cloud_cover&timezone=Asia%2FJerusalem&forecast_days=7');
      const nights = [];
      for (let i = 0; i < 7; i++) { const d = addDays(new Date(), i), h = V18.heb(d); if (h.d < 4 || h.d > 14) continue; const ix = j.hourly.time.map((t, k) => [t, k]).filter(([t]) => t.startsWith(dk(d)) && +t.slice(11, 13) >= 19).map(x => x[1]); const c = Math.round(ix.reduce((s, k) => s + j.hourly.cloud_cover[k], 0) / ix.length); nights.push(row('<b>' + d.toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'numeric' }) + '</b><span>עננות ' + c + '% ' + (c < 30 ? '✅ בהיר' : c < 70 ? '⛅ חלקית' : '☁️ מעונן') + '</span>')); }
      b.innerHTML = (nights.join('') || '<p>בשבוע הקרוב אין לילות בחלון ברכת הלבנה.</p>') + note('החלון לפי ימים 4-14 בחודש (יש נוהגים להתחיל מ-7). עננות ממוצעת 19:00-23:00.');
    } catch (e) { b.textContent = 'אין חיבור לתחזית'; }
  }
  function shnayim() {
    const week = (($('parashaVal') || {}).textContent || 'השבוע').trim(), st = load('shnayim', {}), cur = st[week] || [];
    const names = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שביעי'];
    const b = open('שניים מקרא - ' + week, '<p>' + cur.filter(Boolean).length + '/7 עליות</p><progress max="7" value="' + cur.filter(Boolean).length + '" style="width:100%"></progress>' + names.map((n, i) => row('<label><input type="checkbox" data-i="' + i + '"' + (cur[i] ? ' checked' : '') + '> עליה ' + n + ' (פעמיים מקרא ואחד תרגום)</label>')).join(''));
    b.querySelectorAll('[data-i]').forEach(x => x.onchange = () => { cur[+x.dataset.i] = x.checked; st[week] = cur; save('shnayim', st); shnayim(); });
  }

  // ---------- info ----------
  async function kinneret() {
    const b = open('מפלס הכנרת', 'טוען...');
    try {
      const r = (await json('https://data.gov.il/api/3/action/datastore_search?resource_id=2de7b543-e13d-4e7e-b4c8-56071bc4d3c8&limit=8&sort=Survey_Date%20desc')).result.records;
      b.innerHTML = '<h3>' + r[0].Kinneret_Level + ' מ׳</h3>' + r.map(x => row('<span>' + new Date(x.Survey_Date).toLocaleDateString('he-IL') + '</span><b>' + x.Kinneret_Level + '</b>')).join('') + note('מקור: data.gov.il. קו אדום עליון -208.8, תחתון -213.');
    } catch (e) { b.textContent = 'אין חיבור למאגר הממשלתי'; }
  }
  async function news() {
    if (document.body.classList.contains('shabbat-active')) return open('חדשות', '<p>שבת שלום. החדשות כבויות בשבת.</p>');
    const b = open('כותרות', 'טוען...');
    try {
      const j = await json('https://api.rss2json.com/v1/api.json?rss_url=' + encodeURIComponent('https://www.ynet.co.il/Integration/StoryRss2.xml'));
      b.innerHTML = j.items.slice(0, 10).map(i => row('<a target="_blank" rel="noopener" href="' + esc(/^https:/.test(i.link) ? i.link : '#') + '">' + esc(i.title) + '</a>')).join('') + note('מקור: ynet, דרך rss2json.');
    } catch (e) { b.textContent = 'לא הצלחתי לטעון כותרות'; }
  }

  // ---------- times ----------
  const ZL = () => ZMANIM_KEYS.filter(z => !z.calc);
  function chooseZmanim() {
    const hidden = load('zmHidden', []), order = load('zmOrder', ZL().map(z => z.key));
    const keys = order.filter(k => ZL().some(z => z.key === k)).concat(ZL().map(z => z.key).filter(k => !order.includes(k)));
    const b = open('אילו זמנים להציג ובאיזה סדר', keys.map((k, i) => row('<label><input type="checkbox" data-k="' + k + '"' + (hidden.includes(k) ? '' : ' checked') + '> ' + esc(ZL().find(z => z.key === k).label) + '</label><button class="btn" data-up="' + i + '">▲</button>')).join('') + note('משפיע על הממשקים החדשים ועל הטבלה בממשק הקיים.'));
    b.querySelectorAll('[data-k]').forEach(x => x.onchange = () => { const s = new Set(load('zmHidden', [])); x.checked ? s.delete(x.dataset.k) : s.add(x.dataset.k); save('zmHidden', [...s]); applyZmanim(); });
    b.querySelectorAll('[data-up]').forEach(x => x.onclick = () => { const i = +x.dataset.up; if (!i) return; [keys[i - 1], keys[i]] = [keys[i], keys[i - 1]]; save('zmOrder', keys); applyZmanim(); chooseZmanim(); });
  }
  function applyZmanim() {
    const hidden = load('zmHidden', []), order = load('zmOrder', []);
    ZMANIM_KEYS.forEach(z => { const c = $('zman-card-' + z.key); if (!c) return; c.style.display = hidden.includes(z.key) ? 'none' : ''; const i = order.indexOf(z.key); c.style.order = i < 0 ? 50 : i; });
  }
  new MutationObserver(applyZmanim).observe($('zmanimGrid'), { childList: true }); applyZmanim();
  function graMga() {
    const t = gridTimes || zmanimDataCache; if (!t) return open('גר"א ומג"א', 'הזמנים עדיין נטענים');
    const rise = new Date(t.sunrise), h = (new Date(t.sunset) - rise) / 12, a = new Date(t.alotHaShachar), mh = (new Date(t.tzeit72min) - a) / 12;
    open('גר"א ומג"א זה לצד זה', '<div class="v18-row"><b style="min-width:12em">זמן</b><b>גר"א</b><b>מג"א (72)</b></div>' + [['סוף זמן ק"ש', 3], ['סוף זמן תפילה', 4], ['חצות', 6], ['מנחה גדולה', 6.5], ['מנחה קטנה', 9.5], ['פלג המנחה', 10.75]].map(([n, x]) => row('<span style="min-width:12em">' + n + '</span><span>' + hm(+rise + x * h) + '</span><span>' + hm(+a + x * mh) + '</span>')).join('') + note('חישוב לפי שעות זמניות מזמני היום של Hebcal. מג"א: מעלות 16.1° עד 72 דקות אחרי השקיעה.'));
  }
  function monthPrint() {
    const b = open('לוח זמנים חודשי', '<p>טוען...</p>');
    const now = new Date(), start = new Date(now.getFullYear(), now.getMonth(), 1), end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    json('https://www.hebcal.com/zmanim?cfg=json&latitude=' + currentLat + '&longitude=' + currentLng + '&tzid=Asia/Jerusalem&start=' + dk(start) + '&end=' + dk(end)).then(j => {
      const cols = [['alotHaShachar', 'עלות'], ['sunrise', 'נץ'], ['sofZmanShma', 'ק"ש'], ['sofZmanTfilla', 'תפילה'], ['chatzot', 'חצות'], ['minchaGedola', 'מנחה ג׳'], ['sunset', 'שקיעה'], ['tzeit7083deg', 'צאת']];
      const rows = []; for (let d = new Date(start); d <= end; d = addDays(d, 1)) rows.push('<tr><td>' + d.toLocaleDateString('he-IL', { weekday: 'short', day: 'numeric' }) + '</td>' + cols.map(([k]) => '<td>' + hm(j.times[k] && j.times[k][dk(d)]) + '</td>').join('') + '</tr>');
      const table = '<table class="v18-table"><tr><th>יום</th>' + cols.map(c => '<th>' + c[1] + '</th>').join('') + '</tr>' + rows.join('') + '</table>';
      b.innerHTML = '<button class="btn" id="v18Pr">🖨️ הדפס</button>' + table;
      b.querySelector('#v18Pr').onclick = () => { const w = window.open('', '_blank'); if (!w) return alert('הדפדפן חסם את חלון ההדפסה'); w.document.write('<html dir="rtl"><style>@page{size:A4 portrait;margin:8mm}body{font:12px Arial}table{border-collapse:collapse;width:100%}td,th{border:1px solid #999;padding:2px 4px;text-align:center}</style><h3>' + now.toLocaleDateString('he-IL', { month: 'long', year: 'numeric' }) + '</h3>' + table); w.document.close(); w.print(); };
    }).catch(() => b.textContent = 'אין חיבור');
  }
  function reminders() {
    const c = load('rem', { voice: false, before: '30,15', shab: '60,40,18', minyan: true });
    const b = open('תזכורות', row('<label><input type="checkbox" id="rV"' + (c.voice ? ' checked' : '') + '> הקראה בקול לפני סוף זמן ק"ש ותפילה</label>') + '<div class="v18-form"><label>דקות לפני (ק"ש/תפילה)<input class="task-input" id="rB" value="' + esc(c.before) + '"></label><label>צלילים לפני כניסת שבת (דקות)<input class="task-input" id="rS" value="' + esc(c.shab) + '"></label></div>' + row('<label><input type="checkbox" id="rM"' + (c.minyan ? ' checked' : '') + '> תזכורת 10 דקות לפני מניין</label>') + '<button class="btn" id="rOk">שמור</button> <button class="btn" id="rT">🔊 בדיקה</button>' + note('פועל כשהלוח פתוח. בחלק מהמכשירים צריך לגעת במסך פעם אחת כדי לאפשר שמע.'));
    b.querySelector('#rOk').onclick = () => { save('rem', { voice: $('rV').checked, before: $('rB').value, shab: $('rS').value, minyan: $('rM').checked }); b.querySelector('#rOk').textContent = '✅ נשמר'; };
    b.querySelector('#rT').onclick = () => { speak('בדיקת תזכורת'); playChime(); };
  }
  const fired = new Set();
  const nums = s => String(s || '').split(',').map(Number).filter(n => n > 0);
  setInterval(() => {
    const c = load('rem', null); if (!c) return;
    const now = new Date(), check = (key, at, before, msg, voice) => { const m = Math.round((at - now) / 60000); if (before.includes(m) && !fired.has(key + m + dk())) { fired.add(key + m + dk()); if (voice) speak(msg + ' בעוד ' + m + ' דקות'); else playChime(); } };
    const t = zmanimDataCache, shab = document.body.classList.contains('shabbat-active');
    if (t && c.voice && !shab) { check('shma', new Date(t.sofZmanShma), nums(c.before), 'סוף זמן קריאת שמע', true); check('tf', new Date(t.sofZmanTfilla), nums(c.before), 'סוף זמן תפילה', true); }
    const iv = (shabbatIntervals || []).find(x => x.start && x.start > now); if (iv && !shab) check('candle', iv.start, nums(c.shab), '', false);
    if (c.minyan && !shab) (appSettings.minyanTimes || []).forEach((m, i) => { const x = /(\d{1,2}):(\d{2})/.exec(m.time || ''); if (x) check('min' + i, new Date(new Date().setHours(+x[1], +x[2], 0, 0)), [10], '', false); });
  }, 30000);
  function shabStages() {
    const iv = (shabbatIntervals || []).find(x => x.start && x.start > new Date());
    if (!iv) return open('הכנות לשבת לפי שעות', 'אין נתוני כניסה טעונים');
    const st = load('stages', [[6, 'קניות אחרונות'], [3, 'בישול ופלטה'], [2, 'מקלחות'], [1, 'שולחן ערוך, מיחם, שעון שבת'], [0.3, 'הדלקת נרות - טלפונים כבויים']]);
    const left = (iv.start - new Date()) / 3600000;
    const b = open('ספירה לכניסת שבת', '<h3>נשארו ' + Math.floor(left) + ' שעות ו-' + Math.round(left % 1 * 60) + ' דקות</h3>' + st.map(([h, t]) => row('<b>' + hm(+iv.start - h * 3600000) + '</b><span>' + esc(t) + '</span><span>' + (left <= h ? '✅ הגיע הזמן' : '') + '</span>')).join('') + '<h3>עריכת שלבים (שעות לפני, פעולה)</h3><textarea class="task-input" id="sgT" rows="5" style="width:100%">' + esc(st.map(x => x[0] + ', ' + x[1]).join('\n')) + '</textarea><button class="btn" id="sgS">שמור</button>');
    b.querySelector('#sgS').onclick = () => { save('stages', $('sgT').value.split('\n').map(l => { const i = l.indexOf(','); return [Number(l.slice(0, i)), l.slice(i + 1).trim()]; }).filter(x => x[0] >= 0 && x[1])); shabStages(); };
  }
  function templates() {
    const t = load('tpl', {});
    const b = open('תבניות רשימת שבת', '<div class="v18-form"><label>שם (שבת / חג / אורחים)<input class="task-input" id="tpN"></label><button class="btn" id="tpS">שמור את הרשימה הנוכחית כתבנית</button></div>' + Object.keys(t).map(n => row('<b>' + esc(n) + '</b><span>' + esc(t[n].pre.join(', ')) + '</span><button class="btn" data-l="' + esc(n) + '">טען</button><button class="btn" data-d="' + esc(n) + '">🗑️</button>')).join(''));
    b.querySelector('#tpS').onclick = () => { const n = $('tpN').value.trim(); if (!n) return; t[n] = { pre: (appSettings.preShabbatChecklist || []).slice(), hav: (appSettings.havdalahChecklist || []).slice() }; save('tpl', t); templates(); };
    b.querySelectorAll('[data-l]').forEach(x => x.onclick = () => { appSettings.preShabbatChecklist = t[x.dataset.l].pre.slice(); appSettings.havdalahChecklist = t[x.dataset.l].hav.slice(); saveSettings(); x.textContent = '✅ נטען'; });
    b.querySelectorAll('[data-d]').forEach(x => x.onclick = () => { delete t[x.dataset.d]; save('tpl', t); templates(); });
  }

  // ---------- weather & location ----------
  async function dayDetail(i) {
    if (!forecastData) { await fetchForecast7(); }
    if (!forecastData) return open('פירוט שעתי', 'אין חיבור לתחזית');
    const D = forecastData.d, day = D.time[i], H = forecastData.h;
    const ix = H.time.map((t, k) => [t, k]).filter(([t]) => t.startsWith(day) && +t.slice(11, 13) % 2 === 0).map(x => x[1]);
    const temp = H.temperature_2m || [], rain = H.precipitation_probability || [];
    const lo = D.temperature_2m_min[i], hi = D.temperature_2m_max[i], p = D.precipitation_probability_max[i] || 0;
    const wear = (lo < 8 ? '🧥 מעיל חם' : lo < 14 ? '🧥 ז׳קט או סוודר' : hi > 30 ? '👕 לבוש קל, מים וכובע' : '👔 לבוש רגיל') + (p >= 40 ? ' · ☂️ מטרייה' : '') + (D.wind_speed_10m_max[i] > 35 ? ' · 💨 רוח חזקה' : '');
    const b = open('פירוט ל-' + new Date(day + 'T12:00').toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'long' }), '<div class="v18-grid">' + D.time.map((t, k) => '<button class="btn" data-i="' + k + '"' + (k === i ? ' style="background:var(--gold);color:#000"' : '') + '>' + new Date(t + 'T12:00').toLocaleDateString('he-IL', { weekday: 'short' }) + '</button>').join('') + '</div><h3>' + wear + '</h3>' + ix.map(k => row('<b>' + H.time[k].slice(11, 16) + '</b><span>' + Math.round(temp[k]) + '°</span><span>💧 ' + (rain[k] || 0) + '%</span>')).join(''));
    b.querySelectorAll('[data-i]').forEach(x => x.onclick = () => dayDetail(+x.dataset.i));
  }
  function places() {
    const saved = load('places', []);
    const b = open('מיקומים שמורים וחיפוש יישוב', '<button class="btn" id="plS">⭐ שמור את המיקום הנוכחי</button>' + saved.map((p, i) => row('<button class="btn" data-go="' + i + '">📍 ' + esc(p.name) + '</button><button class="btn" data-d="' + i + '">🗑️</button>')).join('') + '<div class="v18-form"><label>חיפוש כל יישוב בארץ<input class="task-input" id="plQ"></label><button class="btn" id="plF">🔎 חפש</button></div><div id="plR"></div>');
    b.querySelector('#plS').onclick = () => { const loc = appSettings.location || appSettings.homeCity || {}; saved.push({ name: loc.name || 'מיקום', lat: currentLat, lng: currentLng }); save('places', saved); places(); };
    b.querySelectorAll('[data-go]').forEach(x => x.onclick = () => { const p = saved[+x.dataset.go]; applyLocation({ type: 'city', name: p.name, lat: p.lat, lng: p.lng }); x.textContent = '✅ ' + p.name; });
    b.querySelectorAll('[data-d]').forEach(x => x.onclick = () => { saved.splice(+x.dataset.d, 1); save('places', saved); places(); });
    b.querySelector('#plF').onclick = async () => {
      const q = $('plQ').value.trim(); if (q.length < 2) return;
      try {
        const res = (await json('https://geocoding-api.open-meteo.com/v1/search?language=he&count=10&countryCode=IL&name=' + encodeURIComponent(q))).results || [];
        $('plR').innerHTML = res.map((r, i) => row('<button class="btn" data-r="' + i + '">' + esc(r.name) + ' <small>' + esc(r.admin1 || '') + '</small></button>')).join('') || note('לא נמצא. נסה כתיב אחר.');
        $('plR').querySelectorAll('[data-r]').forEach(x => x.onclick = () => { const r = res[+x.dataset.r]; applyLocation({ type: 'city', name: r.name, lat: r.latitude, lng: r.longitude }); x.textContent = '✅ נבחר: ' + r.name; });
      } catch (e) { $('plR').textContent = 'אין חיבור לחיפוש'; }
    };
  }
  async function locDiag() {
    const out = [['חיבור מאובטח (https)', window.isSecureContext ? '✅' : '❌ איתור מיקום עובד רק ב-https'], ['הדפדפן תומך באיתור', navigator.geolocation ? '✅' : '❌'], ['מופעל כאפליקציה מהמסך הבית', matchMedia('(display-mode: standalone)').matches || navigator.standalone ? 'כן' : 'לא'], ['מכשיר', navigator.userAgent.slice(0, 90)]];
    try { const p = await navigator.permissions.query({ name: 'geolocation' }); out.push(['מצב ההרשאה', { granted: '✅ מאושרת', denied: '❌ חסומה - הגדרות ← פרטיות ← שירותי מיקום', prompt: 'עוד לא נשאלה' }[p.state]]); } catch (e) { out.push(['מצב ההרשאה', 'הדפדפן לא מדווח']); }
    const draw = () => out.map(([a, v]) => row('<b>' + a + '</b><span>' + esc(v) + '</span>')).join('');
    const b = open('אבחון איתור מיקום', draw() + '<button class="btn" id="dgT">▶ נסה איתור עכשיו</button> <button class="btn" id="dgC">📋 העתק</button>');
    b.querySelector('#dgT').onclick = () => { const t0 = Date.now(); navigator.geolocation.getCurrentPosition(p => { out.push(['תוצאה', '✅ ' + p.coords.latitude.toFixed(4) + ', ' + p.coords.longitude.toFixed(4) + ' (דיוק ' + Math.round(p.coords.accuracy) + ' מ׳, ' + (Date.now() - t0) + ' ms)']); locRedraw(); }, e => { out.push(['תוצאה', '❌ קוד ' + e.code + ': ' + e.message + ' (' + (Date.now() - t0) + ' ms)']); locRedraw(); }, { timeout: 20000, enableHighAccuracy: true }); };
    const locRedraw = () => { const h = document.createElement('div'); h.innerHTML = row('<b>תוצאה</b><span>' + esc(out[out.length - 1][1]) + '</span>'); b.appendChild(h); };
    b.querySelector('#dgC').onclick = () => navigator.clipboard && navigator.clipboard.writeText(out.map(x => x.join(': ')).join('\n'));
  }
  function refreshNow() {
    const b = open('רענון נתונים', '<p>' + esc((($('dataFreshness') || {}).textContent) || '') + '</p><button class="btn" id="rfN">🔄 רענן עכשיו</button>');
    b.querySelector('#rfN').onclick = async () => { $('rfN').textContent = '⏳'; await fetchAllData(currentLat, currentLng); await fetchForecast7(); $('rfN').textContent = '✅ עודכן ב-' + hm(new Date()); };
  }

  // ---------- siddur & content ----------
  (function siddurTools() {
    const dlg = $('siddurModal'); if (!dlg) return;
    const bar = document.createElement('div'); bar.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px';
    bar.innerHTML = '<div id="v18Ins" style="flex-basis:100%;color:var(--gold);font-weight:800"></div><input class="task-input" id="sdQ" placeholder="🔎 חיפוש בתפילה" style="flex:1"><button class="btn" data-z="1">A+</button><button class="btn" data-z="-1">A−</button><button class="btn" data-bm="1">🔖 סימנייה</button>';
    dlg.insertBefore(bar, dlg.children[1]);
    let z = load('sdZoom', 0);
    const panes = () => [...dlg.querySelectorAll('[id^="sid-"]')], visible = () => panes().find(p => p.offsetParent) || panes()[0];
    const strip = s => s.replace(/[֑-ׇ]/g, '');
    const apply = () => panes().forEach(p => p.style.zoom = 1 + z * 0.12);
    bar.querySelectorAll('[data-z]').forEach(x => x.onclick = () => { z = Math.max(-3, Math.min(8, z + +x.dataset.z)); save('sdZoom', z); apply(); });
    $('sdQ').oninput = () => { const q = strip($('sdQ').value.trim()), p = visible(); if (!p || q.length < 2) return; const el = [...p.querySelectorAll('p,div,span')].find(e => !e.querySelector('p,div') && strip(e.textContent).includes(q)); if (el) { el.scrollIntoView({ block: 'center' }); el.style.background = 'rgba(245,185,66,.35)'; setTimeout(() => el.style.background = '', 2500); } };
    const scroller = () => { const p = visible(); return p && [p, ...p.querySelectorAll('*'), dlg].find(e => e.scrollHeight > e.clientHeight + 5 && /auto|scroll/.test(getComputedStyle(e).overflowY)); };
    bar.querySelector('[data-bm]').onclick = e => { const s = scroller(), p = visible(); if (!s || !p) return; const m = load('sdMarks', {}); m[p.id] = s.scrollTop; save('sdMarks', m); e.target.textContent = '✅ נשמר'; setTimeout(() => e.target.textContent = '🔖 סימנייה', 1500); };
    new MutationObserver(() => {
      if (!dlg.open) return; const ins = V18.insertions(new Date());
      $('v18Ins').textContent = ins.length ? '⚠️ היום מוסיפים: ' + ins.map(x => x[1].split(' - ')[0] + ' (' + x[0] + ')').join(' · ') : '';
      apply(); setTimeout(() => { const p = visible(), s = scroller(), m = load('sdMarks', {}); if (p && s && m[p.id]) s.scrollTop = m[p.id]; }, 100);
    }).observe(dlg, { attributes: true, attributeFilter: ['open'] });
  })();
  // read Sefaria links inside the app instead of leaving it
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a[href*="sefaria.org"]'); if (!a || a.closest('#v18Dlg') || !load('inApp', true)) return;
    const u = new URL(a.href); if (u.pathname.startsWith('/search') || u.pathname === '/calendars' || u.pathname.length < 3) return;
    e.preventDefault(); e.stopPropagation();
    sefaria(a.textContent.trim() || 'Sefaria', decodeURIComponent(u.pathname.slice(1)).replace(/_/g, ' '));
  }, true);
  function inAppToggle() { const v = !load('inApp', true); save('inApp', v); open('קריאה בתוך האפליקציה', '<p>' + (v ? '✅ קישורי Sefaria נפתחים בתוך הלוח' : 'קישורי Sefaria נפתחים בדפדפן') + '</p>'); }
  function zemirot() {
    const fav = load('zmFav', []);
    const draw = q => { $('zmL').innerHTML = ZEMIROT.filter(z => !q || z.includes(q)).sort((a, b) => fav.includes(b) - fav.includes(a)).map(z => row('<span style="flex:1">' + esc(z) + '</span><button class="btn" data-f="' + esc(z) + '">' + (fav.includes(z) ? '⭐' : '☆') + '</button><a class="btn" target="_blank" rel="noopener" href="https://www.sefaria.org.il/search?q=' + encodeURIComponent(z) + '">מילים</a>')).join(''); $('zmL').querySelectorAll('[data-f]').forEach(x => x.onclick = () => { const i = fav.indexOf(x.dataset.f); i < 0 ? fav.push(x.dataset.f) : fav.splice(i, 1); save('zmFav', fav); draw($('zmQ').value.trim()); }); };
    open('זמירות - חיפוש ומועדפים', '<input class="task-input" id="zmQ" placeholder="🔎"><div id="zmL"></div>'); $('zmQ').oninput = () => draw($('zmQ').value.trim()); draw('');
  }
  function streaks() {
    const s = load('streak', {}), today = dk(), tracks = ['דף יומי', 'משנה', 'רמב"ם', 'הלכה', 'תהילים'];
    const count = a => { let n = 0; for (let d = new Date(); a.includes(dk(d)); d = addDays(d, -1)) n++; if (!n) for (let d = addDays(new Date(), -1); a.includes(dk(d)); d = addDays(d, -1)) n++; return n; };
    const b = open('לימוד יומי - סימון ורצף', tracks.map(t => { const a = s[t] || []; return row('<label><input type="checkbox" data-t="' + esc(t) + '"' + (a.includes(today) ? ' checked' : '') + '> ' + t + '</label><b>🔥 ' + count(a) + ' ימים ברצף</b><small>סה"כ ' + a.length + '</small>'); }).join(''));
    b.querySelectorAll('[data-t]').forEach(x => x.onchange = () => { const a = new Set(s[x.dataset.t] || []); x.checked ? a.add(today) : a.delete(today); s[x.dataset.t] = [...a]; save('streak', s); streaks(); });
  }
  function omerNag() {
    const h = new Date().getHours(), omer = (() => { const d = findHeb('Nisan', 16); const n = V18.heb(new Date()); return ['Nisan', 'Iyar', 'Sivan'].includes(n.m) && !(n.m === 'Nisan' && n.d < 16) && !(n.m === 'Sivan' && n.d > 5) && d; })();
    if (omer && h >= 19 && localStorage.getItem('lastOmerCountDate') !== new Date().toDateString() && !document.body.classList.contains('shabbat-active') && !document.querySelector('dialog[open]')) open('🌾 ספירת העומר', '<p>עוד לא סימנת שספרת הלילה.</p><button class="btn" onclick="document.getElementById(\'v18Dlg\').close(); document.getElementById(\'omerModal\').showModal()">לספירה</button>');
  }
  setInterval(omerNag, 30 * 60000);
  async function verseOfParasha(on) {
    if (on !== undefined) { save('verse', on); if (!on) { open('פסוק עליון', 'הפסוק האישי יחזור בטעינה הבאה'); return; } }
    if (!load('verse', false)) return;
    try {
      const it = (await json('https://www.sefaria.org/api/calendars?timezone=Asia/Jerusalem')).calendar_items.find(i => i.title.en === 'Parashat Hashavua');
      const j = await json('https://www.sefaria.org/api/texts/' + encodeURIComponent(it.ref) + '?context=0&commentary=0');
      const v = String([].concat(j.he).flat(2)[0]).replace(/<sup[^>]*>.*?<\/sup>|<i class="footnote">.*?<\/i>|<[^>]+>|&\w+;/g, '');
      $('pasukBanner').textContent = v + ' (' + it.displayValue.he + ')';
    } catch (e) { /* offline: keep the current verse */ }
  }
  setTimeout(verseOfParasha, 6000); setInterval(verseOfParasha, 60000);

  // ---------- tasks, shopping, notes, money, contacts ----------
  function taskPlus() {
    const b = open('משימות - תאריך יעד וסדר', tasks.map((t, i) => row('<span style="flex:1' + (t.done ? ';text-decoration:line-through' : '') + '">' + esc(t.text) + '</span><input type="date" class="task-input" data-due="' + i + '" value="' + esc(t.due || '') + '"><span class="v18-note">' + (t.due && !t.done && t.due < dk() ? '⚠️ עבר היעד' : '') + '</span><button class="btn" data-up="' + i + '">▲</button><button class="btn" data-dn="' + i + '">▼</button>')).join('') || note('אין משימות') );
    const persist = () => { saveTasks(); taskPlus(); };
    b.querySelectorAll('[data-due]').forEach(x => x.onchange = () => { tasks[+x.dataset.due].due = x.value; persist(); });
    const move = (i, j) => { if (j < 0 || j >= tasks.length) return; [tasks[i], tasks[j]] = [tasks[j], tasks[i]]; persist(); };
    b.querySelectorAll('[data-up]').forEach(x => x.onclick = () => move(+x.dataset.up, +x.dataset.up - 1));
    b.querySelectorAll('[data-dn]').forEach(x => x.onclick = () => move(+x.dataset.dn, +x.dataset.dn + 1));
  }
  function shopPlus() {
    const D = ['ירקות ופירות', 'מוצרי חלב', 'בשר ודגים', 'מאפים', 'יבשים', 'ניקיון', 'אחר'], items = get_shoppingItems();
    const b = open('קניות לפי מחלקות - ' + currentShoppingList, '<div class="v18-form"><label>מוצר<input class="task-input" id="shN"></label><label>כמות<input class="task-input" id="shQ" style="width:6em"></label><label>מחלקה<select class="task-input" id="shD">' + D.map(d => '<option>' + d + '</option>').join('') + '</select></label><button class="btn" id="shA">➕</button></div>' + D.map(d => { const l = items.map((it, i) => ({ it, i })).filter(x => (x.it.dept || 'אחר') === d); return l.length ? '<h3>' + d + '</h3>' + l.map(x => row('<label style="flex:1"><input type="checkbox" data-c="' + x.i + '"' + (x.it.done ? ' checked' : '') + '> ' + esc(x.it.text) + (x.it.qty ? ' × ' + esc(x.it.qty) : '') + '</label><select class="task-input" data-m="' + x.i + '">' + D.map(o => '<option' + (o === d ? ' selected' : '') + '>' + o + '</option>').join('') + '</select>')).join('') : ''; }).join(''));
    b.querySelector('#shA').onclick = () => { const n = $('shN').value.trim(); if (!n) return; items.push({ text: n, done: false, qty: $('shQ').value.trim(), dept: $('shD').value }); saveShoppingLists(); shopPlus(); };
    b.querySelectorAll('[data-c]').forEach(x => x.onchange = () => { items[+x.dataset.c].done = x.checked; saveShoppingLists(); });
    b.querySelectorAll('[data-m]').forEach(x => x.onchange = () => { items[+x.dataset.m].dept = x.value; saveShoppingLists(); shopPlus(); });
  }
  function notesPlus() {
    const C = ['', '#f5b942', '#38d6f5', '#86efac', '#fca5a5'];
    const persist = () => { localStorage.setItem('dashNotes', JSON.stringify(notes)); renderNotes(); notesPlus(); };
    notes.sort((a, b) => !!b.pin - !!a.pin);
    const b = open('פתקים - צבע, נעיצה ותמונה', notes.map((n, i) => row('<span style="flex:1;border-inline-start:6px solid ' + (C.includes(n.color) && n.color ? n.color : 'transparent') + ';padding-inline-start:8px">' + (n.pin ? '📌 ' : '') + esc(n.text) + '</span>' + (/^data:image\//.test(n.img || '') ? '<img src="' + esc(n.img) + '" alt="">' : '') + '<button class="btn" data-p="' + i + '">📌</button><button class="btn" data-c="' + i + '">🎨</button><label class="btn">📷<input type="file" accept="image/*" data-f="' + i + '" hidden></label>')).join('') || note('אין פתקים. הוסף בלשונית הפתקים.'));
    b.querySelectorAll('[data-p]').forEach(x => x.onclick = () => { notes[+x.dataset.p].pin = !notes[+x.dataset.p].pin; persist(); });
    b.querySelectorAll('[data-c]').forEach(x => x.onclick = () => { const n = notes[+x.dataset.c]; n.color = C[(C.indexOf(n.color || '') + 1) % C.length]; persist(); });
    b.querySelectorAll('[data-f]').forEach(x => x.onchange = () => { const img = new Image(); img.onload = () => { const s = Math.min(1, 400 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = img.width * s; c.height = img.height * s; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); notes[+x.dataset.f].img = c.toDataURL('image/jpeg', 0.75); persist(); }; img.src = URL.createObjectURL(x.files[0]); });
  }
  function csvDates() {
    const b = open('ייבוא תאריכים מאקסל', '<p>העתק מאקסל שלוש עמודות: שם, סוג (birthday / memorial), תאריך לועזי יום/חודש.</p><textarea class="task-input" id="csT" rows="8" style="width:100%" placeholder="דוד, birthday, 14/3"></textarea><button class="btn" id="csG">ייבא</button> <label class="btn">📅 קובץ יומן ICS ללוח המשפחתי<input type="file" id="csI" accept=".ics" hidden></label><div id="csR"></div>');
    b.querySelector('#csG').onclick = () => {
      let n = 0, bad = 0;
      $('csT').value.split('\n').filter(l => l.trim()).forEach(l => { const [name, type, date] = l.split(/[\t,;]/).map(s => (s || '').trim()), m = /^(\d{1,2})[/.](\d{1,2})/.exec(date || ''); const ty = /memorial|אזכרה|נפטר/i.test(type) ? 'memorial' : 'birthday'; if (name && m && +m[1] <= 31 && +m[2] <= 12) { (appSettings.personalEvents = appSettings.personalEvents || []).push({ name, type: ty, dateType: 'gregorian', gday: +m[1], gmonth: +m[2] }); n++; } else bad++; });
      saveSettings(); $('csR').textContent = 'יובאו ' + n + (bad ? ', נדחו ' + bad : '');
    };
    b.querySelector('#csI').onchange = async e => {
      const txt = (await e.target.files[0].text()).replace(/\r?\n[ \t]/g, ''), rows = load('list:family', []); let n = 0;
      txt.split('BEGIN:VEVENT').slice(1).forEach(v => { const s = /SUMMARY[^:]*:(.*)/.exec(v), d = /DTSTART[^:]*:(\d{4})(\d{2})(\d{2})/.exec(v); if (s && d) { rows.push({ date: d[1] + '-' + d[2] + '-' + d[3], what: s[1].trim(), who: 'יומן' }); n++; } });
      save('list:family', rows); $('csR').textContent = 'יובאו ' + n + ' אירועים ללוח המשפחתי';
    };
  }
  function tzedaka() {
    const h = load('tzHist', {}), goal = load('tzGoal', 0), m = dk().slice(0, 7); h[m] = tzedakahAmount; save('tzHist', h);
    const max = Math.max(1, goal, ...Object.values(h));
    const b = open('צדקה - יעד והיסטוריה', '<h3>החודש: ₪' + tzedakahAmount + (goal ? ' מתוך ₪' + goal : '') + '</h3>' + (goal ? '<progress style="width:100%" max="' + goal + '" value="' + tzedakahAmount + '"></progress>' : '') + '<div class="v18-form"><label>יעד חודשי ₪<input class="task-input" type="number" id="tzG" value="' + goal + '"></label><button class="btn" id="tzS">שמור</button></div>' + Object.keys(h).sort().slice(-12).map(k => row('<span style="min-width:6em">' + k + '</span><span style="height:14px;background:var(--gold);border-radius:6px;width:' + Math.round(h[k] / max * 60) + '%"></span><b>₪' + h[k] + '</b>')).join('') + note('ההיסטוריה נצברת מהיום והלאה.'));
    b.querySelector('#tzS').onclick = () => { save('tzGoal', +$('tzG').value || 0); tzedaka(); };
  }
  function sos() {
    open('חיוג מהיר', (appSettings.emergencyContacts || []).map(c => row('<b style="flex:1">' + esc(c.name) + '</b><a class="btn" href="tel:' + esc(String(c.phone).replace(/[^\d+*#]/g, '')) + '">📞 ' + esc(c.phone) + '</a>')).join('') + note('עריכת הרשימה: הגדרות ← אנשי קשר לשעת חירום.'));
  }
  function timers() {
    const t = load('timers', []);
    const b = open('כמה טיימרים', '<div class="v18-form"><label>שם<input class="task-input" id="tmN"></label><label>דקות<input class="task-input" type="number" id="tmM" value="10"></label><button class="btn" id="tmA">▶ התחל</button></div><div id="tmL"></div>');
    const draw = () => { $('tmL') && ($('tmL').innerHTML = t.map((x, i) => { const s = Math.max(0, Math.round((x.end - Date.now()) / 1000)); return row('<b style="flex:1">' + esc(x.name) + '</b><span style="font-size:1.6em">' + (s ? Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') : '🔔 הסתיים') + '</span><button class="btn" data-x="' + i + '">🗑️</button>'); }).join('')); $('tmL') && $('tmL').querySelectorAll('[data-x]').forEach(x => x.onclick = () => { t.splice(+x.dataset.x, 1); save('timers', t); draw(); }); };
    b.querySelector('#tmA').onclick = () => { t.push({ name: $('tmN').value.trim() || 'טיימר', end: Date.now() + (+$('tmM').value || 1) * 60000 }); save('timers', t); draw(); };
    draw(); const iv = setInterval(() => { if ($('tmL')) draw(); else clearInterval(iv); }, 1000);
  }
  setInterval(() => { const t = load('timers', []); let ch = false; t.forEach(x => { if (!x.rang && x.end <= Date.now()) { x.rang = true; ch = true; playChime(); speak(x.name + ' הסתיים'); } }); if (ch) save('timers', t); }, 1000);

  // ---------- system ----------
  (function settingsSearch() {
    const dlg = $('settingsModal'); if (!dlg) return;
    const i = document.createElement('input'); i.className = 'task-input'; i.placeholder = '🔎 חיפוש בהגדרות'; i.style.cssText = 'width:100%;margin-bottom:8px';
    dlg.insertBefore(i, dlg.querySelector('details'));
    i.oninput = () => { const q = i.value.trim(); dlg.querySelectorAll('.settings-section').forEach(sec => { let any = false; sec.querySelectorAll('.setting-group').forEach(g => { const m = !q || g.textContent.includes(q); g.style.display = m ? '' : 'none'; any = any || m; }); sec.style.display = !q || any ? '' : 'none'; if (q && any) sec.open = true; }); };
  })();
  // settings PIN
  const openSettingsOrig = window.openSettings;
  window.openSettings = function () {
    const pin = load('pin', '');
    if (pin && prompt('קוד להגדרות:') !== pin) return;
    return openSettingsOrig.apply(this, arguments);
  };
  function pinSet() {
    const b = open('קוד נעילה להגדרות', '<div class="v18-form"><label>קוד (ריק = ללא נעילה)<input class="task-input" id="pnV" type="password" inputmode="numeric"></label><button class="btn" id="pnS">שמור</button></div>' + note('נעילה נגד שינוי בטעות או על ידי ילדים, לא אבטחה. שכחת? ניקוי נתוני האתר מאפס הכול.'));
    b.querySelector('#pnS').onclick = () => { const cur = load('pin', ''); if (cur && prompt('הקוד הנוכחי:') !== cur) return; save('pin', $('pnV').value.trim()); b.querySelector('#pnS').textContent = '✅ נשמר'; };
  }
  async function versionCheck() {
    try {
      const d = await json('./version.json?t=' + Date.now());
      if (d.version && d.version !== APP_VERSION && !$('v18Upd')) { const el = document.createElement('button'); el.id = 'v18Upd'; el.textContent = '🆕 יש גרסה חדשה - לחץ לרענון'; el.style.cssText = 'position:fixed;bottom:10px;right:10px;z-index:950;background:#f5b942;color:#111;border:0;border-radius:12px;padding:12px 18px;font-weight:800;cursor:pointer'; el.onclick = () => location.reload(); document.body.appendChild(el); }
    } catch (e) { /* offline */ }
  }
  setTimeout(versionCheck, 15000); setInterval(versionCheck, 30 * 60000);
  function weeklyBackup() {
    const last = load('lastBackup', ''), age = last ? (Date.now() - new Date(last)) / 86400000 : 999;
    if (age > 7 && localStorage.getItem('dashboardTasks') && !document.querySelector('dialog[open]') && load('askedBackup', '') !== dk()) { save('askedBackup', dk()); const b = open('גיבוי שבועי', '<p>עבר יותר משבוע מהגיבוי האחרון.</p><button class="btn" id="wbS">💾 הורד גיבוי מלא עכשיו</button>'); b.querySelector('#wbS').onclick = () => { const data = JSON.stringify(Object.fromEntries(Object.keys(localStorage).filter(k => !k.startsWith('v18:txt:')).map(k => [k, localStorage.getItem(k)]))), name = 'dashboard-full-' + dk() + '.json'; if (window.AndroidBridge && AndroidBridge.saveFile) AndroidBridge.saveFile(name, data); else { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' })); a.download = name; a.click(); } save('lastBackup', dk()); b.querySelector('#wbS').textContent = '✅'; }; }
  }
  setTimeout(weeklyBackup, 120000);
  function wizard() {
    const b = open('הגדרה ראשונית (1/3) - מיקום', '<button class="btn" id="wzD">📍 איתור אוטומטי</button> <button class="btn" id="wzC">בחירת עיר</button> <button class="btn" id="wzN">הבא ›</button>');
    b.querySelector('#wzD').onclick = () => detectDeviceLocation(); b.querySelector('#wzC').onclick = () => { $('v18Dlg').close(); openLocationModal(); };
    b.querySelector('#wzN').onclick = () => { const s = open('הגדרה ראשונית (2/3) - ממשק', ['classic:הממשק הקיים', 'modern:ממשק חדש', 'board:לוח יומי'].map(x => '<button class="btn" data-s="' + x.split(':')[0] + '">' + x.split(':')[1] + '</button> ').join('')); s.querySelectorAll('[data-s]').forEach(k => k.onclick = () => { V18.setSkin(k.dataset.s); const f = open('הגדרה ראשונית (3/3)', '<p>✅ מוכן. נוסח התפילה והגופן ניתנים לשינוי בהגדרות.</p><button class="btn" id="wzE">סיום</button>'); f.querySelector('#wzE').onclick = () => $('v18Dlg').close(); }); };
  }
  function voiceCmd() {
    const R = window.SpeechRecognition || window.webkitSpeechRecognition;
    const b = open('פקודות קוליות', R ? '<button class="btn" id="vcG">🎤 דבר עכשיו</button><p id="vcO"></p>' + note('לדוגמה: "הוסף חלב לקניות", "הוסף משימה להתקשר לאבא", "פתק לקנות נרות". בדפדפן הזיהוי עשוי להישלח לשרת של יצרן הדפדפן.') : '<p>הדפדפן הזה לא תומך בזיהוי דיבור.</p>');
    if (!R) return;
    b.querySelector('#vcG').onclick = () => { const r = new R(); r.lang = 'he-IL'; r.onerror = e => $('vcO').textContent = 'שגיאה: ' + e.error; r.onresult = e => {
      const t = e.results[0][0].transcript.trim(); let m, msg = 'לא הבנתי: ' + t;
      if ((m = /^(?:הוסף|תוסיף) (.+) (?:לקניות|לרשימת הקניות)$/.exec(t))) { get_shoppingItems().push({ text: m[1], done: false }); saveShoppingLists(); msg = 'נוסף לקניות: ' + m[1]; }
      else if ((m = /^(?:הוסף|תוסיף) משימה (.+)$/.exec(t))) { $('newTaskInput').value = m[1]; addTask(); msg = 'נוספה משימה: ' + m[1]; }
      else if ((m = /^פתק (.+)$/.exec(t))) { $('newNoteInput').value = m[1]; addNote(); msg = 'נוסף פתק: ' + m[1]; }
      $('vcO').textContent = msg; speak(msg); }; r.start(); $('vcO').textContent = 'מקשיב...'; };
  }
  function power() {
    const v = !load('power', false); save('power', v); document.documentElement.classList.toggle('v18-power', v);
    open('חיסכון בסוללה', '<p>' + (v ? '✅ פעיל: בלי אנימציות רקע' : 'כבוי') + '</p>');
  }
  const st = document.createElement('style');
  st.textContent = '.v18-table{width:100%;border-collapse:collapse;font-size:.85rem}.v18-table td,.v18-table th{border:1px solid var(--card-border);padding:3px;text-align:center}html.v18-power *{animation:none!important;transition:none!important}html.v18-power #bgIconsContainer{display:none}';
  document.head.appendChild(st);
  document.documentElement.classList.toggle('v18-power', load('power', false));
  if (navigator.getBattery) navigator.getBattery().then(bt => { const f = () => { if (!bt.charging && bt.level < 0.2) document.documentElement.classList.add('v18-power'); else if (!load('power', false)) document.documentElement.classList.remove('v18-power'); }; bt.addEventListener('levelchange', f); bt.addEventListener('chargingchange', f); f(); });

  // ---------- register in the hub ----------
  const group = name => (V18.HUB.find(g => g[0] === name) || V18.HUB[V18.HUB.push([name, []]) - 1])[1];
  group('חגים').push(['🕎 נרות חנוכה', chanukah], ['🍞 ביעור חמץ', chametz], ['🍷 הגדה', haggadah], ['🍲 עירוב תבשילין', eruv], ['🕯️ סליחות', () => sefaria('סליחות (עדות המזרח)', 'Selichot Edot HaMizrach')], ['🌙 הלל', () => sefaria('הלל', SID + 'Rosh Hodesh, Hallel')]);
  group('זמנים').push(['☑️ בחירת זמנים', chooseZmanim], ['⚖️ גר"א / מג"א', graMga], ['🖨️ לוח חודשי', monthPrint], ['🔔 תזכורות', reminders], ['⏳ ספירה לשבת', shabStages], ['📋 תבניות שבת', templates], ['🌧️ פירוט שעתי', () => dayDetail(0)], ['⭐ מיקומים וחיפוש', places], ['🩺 אבחון מיקום', locDiag], ['🔄 רענון נתונים', refreshNow], ['🌕 ברכת לבנה ושמיים', levana]);
  group('לימוד').push(['📖 שניים מקרא', shnayim], ['🔥 רצף לימוד', streaks], ['🎵 זמירות', zemirot], ['📲 קריאה באפליקציה', inAppToggle], ['✨ פסוק מהפרשה', () => { const v = !load('verse', false); verseOfParasha(v); if (v) open('פסוק עליון', '✅ יוצג הפסוק הראשון של פרשת השבוע'); }]);
  group('בית ומשפחה').push(['✅ משימות+', taskPlus], ['🛒 קניות+', shopPlus], ['📝 פתקים+', notesPlus], ['📥 ייבוא תאריכים', csvDates], ['🪙 צדקה - יעד', tzedaka], ['📞 חיוג חירום', sos], ['⏱️ כמה טיימרים', timers]);
  group('מידע ומערכת').push(['🌊 מפלס הכנרת', kinneret], ['📰 כותרות', news], ['🗣️ פקודות קוליות', voiceCmd], ['🧙 אשף הגדרה', wizard], ['🔒 קוד להגדרות', pinSet], ['🔋 חיסכון בסוללה', power]);
  V18.ui.dayDetail = dayDetail; V18.ui.eruvDue = eruvDue; V18.ui.places = places;
})();
