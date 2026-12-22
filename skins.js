/* V18 interfaces: "classic" (the existing screen, untouched), "modern" (the approved mockup) and "board"
   (based on the screenshot מתי sent). The new ones are an overlay that READS the data the main app already
   loads, and every button calls the existing functions - so there is one source of truth for all data. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const hm = d => d ? d.toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' }) : '--:--';
  const txt = (id, d = '--') => { const e = $(id); return (e && e.textContent.trim()) || d; };
  const SKINS = { classic: 'הממשק הקיים', modern: 'ממשק חדש (ההדמיה)', board: 'לוח יומי' };
  const current = () => SKINS[appSettings.skin] ? appSettings.skin : 'classic';
  const NAMES = { alotHaShachar: 'עלות השחר', misheyakir: 'טלית ותפילין', sunrise: 'נץ החמה', sofZmanShmaMGA: 'ק"ש מג"א', sofZmanShma: 'סוף זמן ק"ש', sofZmanTfilla: 'סוף זמן תפילה', chatzot: 'חצות היום', minchaGedola: 'מנחה גדולה', sunset: 'שקיעה', tzeit7083deg: 'צאת הכוכבים', tzeit72min: 'צאת (ר"ת)' };

  const root = document.createElement('div'); root.id = 'skinRoot'; document.body.appendChild(root);

  // ---------- shared data ----------
  function zmanim() {
    const t = gridTimes || zmanimDataCache; if (!t) return [];
    const hidden = V18.ui.load('zmHidden', []), order = V18.ui.load('zmOrder', []), pos = k => { const i = order.indexOf(k); return i < 0 ? 50 : i; };
    return ZMANIM_KEYS.filter(z => NAMES[z.key] && !hidden.includes(z.key)).sort((a, b) => pos(a.key) - pos(b.key)).map(z => ({ name: NAMES[z.key], at: zmanRaw(t, z) })).filter(z => z.at);
  }
  function nextInfo() {
    const list = zmanim(), now = new Date(), i = list.findIndex(z => z.at > now);
    if (i < 0) return { list, i: -1 };
    const prev = i > 0 ? list[i - 1].at : new Date(new Date(now).setHours(0, 0, 0, 0));
    const left = list[i].at - now, frac = Math.min(1, Math.max(0, (now - prev) / (list[i].at - prev)));
    const mins = Math.ceil(left / 60000);
    return { list, i, next: list[i], after: list[i + 1], frac, mins, leftText: mins >= 60 ? Math.floor(mins / 60) + ':' + String(mins % 60).padStart(2, '0') : String(mins), unit: mins >= 60 ? 'שעות' : 'דקות' };
  }
  function shaah() {
    const t = gridTimes || zmanimDataCache; if (!t || !t.sunrise || !t.sunset) return '';
    const rise = new Date(t.sunrise), set = new Date(t.sunset), len = (set - rise) / 12, now = new Date();
    const idx = now >= rise && now < set ? 'שעה זמנית ' + (Math.floor((now - rise) / len) + 1) + ' מתוך 12 · ' : '';
    return idx + 'אורך שעה (גר"א) ' + Math.floor(len / 60000) + ':' + String(Math.round(len % 60000 / 1000)).padStart(2, '0') + ' דק׳';
  }
  function shabbatLine() {
    const iv = (shabbatIntervals || []).find(x => x.end > new Date());
    return iv ? 'כניסה ' + hm(iv.start) + ' · צאת ' + hm(iv.end) : txt('shabbatEntranceVal');
  }
  let fcAsked = 0;
  function days() {
    const stale = !forecastData || Date.now() - forecastData.at > 30 * 60000 || forecastData.lat !== currentLat;
    if (stale && Date.now() - fcAsked > 60000) { fcAsked = Date.now(); fetchForecast7(); }
    if (!forecastData) return '<div class="sk-muted">טוען תחזית...</div>';
    const D = forecastData.d, today = localDateStr();
    return D.time.map((k, i) => {
      const d = new Date(k + 'T12:00'), dow = d.getDay();
      const name = k === today ? 'היום' : i === 1 ? 'מחר' : d.toLocaleDateString('he-IL', { weekday: 'long' }).replace('יום ', '');
      const hDate = new Intl.DateTimeFormat('he-IL-u-ca-hebrew', { day: 'numeric', month: 'short' }).format(d);
      const iv = (shabbatIntervals || []).find(x => localDateStr(dow === 5 ? x.start || x.end : x.end) === k);
      const mark = iv && dow === 5 && iv.start ? '🕯️ ' + hm(iv.start) : iv && dow === 6 ? '✨ ' + hm(iv.end) : '&nbsp;';
      return '<button class="sk-day' + (k === today ? ' now' : '') + (dow >= 5 ? ' shab' : '') + '" data-wd="' + i + '"><b>' + name + '</b><small>' + esc(hDate) + '</small><small>' + mark + '</small><span class="sk-ico">' + wxIcon(D.weather_code[i]) + '</span><span><strong>' + Math.round(D.temperature_2m_max[i]) + '°</strong> <small>' + Math.round(D.temperature_2m_min[i]) + '°</small></span><small>💧 ' + (D.precipitation_probability_max[i] || 0) + '%</small></button>';
    }).join('');
  }
  function weekLine() {
    if (!forecastData) return '';
    const D = forecastData.d, mm = D.precipitation_sum.reduce((a, b) => a + (b || 0), 0), hi = Math.max(...D.temperature_2m_max), lo = Math.min(...D.temperature_2m_min);
    return (mm >= 0.5 ? '🌧️ גשם צפוי השבוע: ' + mm.toFixed(1) + ' מ"מ' : '☀️ אין גשם צפוי השבוע') + ' · הכי חם ' + Math.round(hi) + '° · הכי קר ' + Math.round(lo) + '° · היום רוח ' + Math.round(D.wind_speed_10m_max[0]) + ' קמ"ש · UV ' + Math.round(D.uv_index_max[0] || 0);
  }
  function alarmLine() {
    const a = (appSettings.alarms || []).filter(x => x.enabled !== false && x.on !== false && x.active !== false);
    return a.length ? a.map(x => x.time).filter(Boolean).slice(0, 2).join(' · ') || a.length + ' פעילים' : 'אין מעורר פעיל';
  }

  // ---------- actions ----------
  const ACT = {
    calendar: () => openCalendarModal(), siddur: () => $('siddurModal').showModal(), torah: () => $('torahModal').showModal(),
    shabbat: () => openShabbatTimesModal(), date: () => openDatePickerModal(), alarm: () => openAlarmModal(), timer: () => openTimerModal(),
    cities: () => openCityCompareModal(), weather: () => openWeatherModal(), dates: () => openPersonalDatesModal(), wa: () => openWaModal(),
    dnd: () => { updateDndStatusText(); $('dndModal').showModal(); }, settings: () => openSettings(), city: () => openLocationModal(),
    device: () => detectDeviceLocation(), full: () => toggleFullscreen(), daf: () => markDafYomiLearned(), skin: () => chooser(),
    classic: () => setSkin('classic'), hub: () => V18.hub(), month: () => monthView(0), home: () => $('homeModal').showModal(), verify: () => openVerifyModal(), qr: () => openQrModal()
  };
  root.addEventListener('click', e => {
    const wd = e.target.closest('[data-wd]'); if (wd) { V18.ui.dayDetail(+wd.dataset.wd); return; }
    const b = e.target.closest('[data-a]'); if (b && ACT[b.dataset.a]) { ACT[b.dataset.a](); setTimeout(render, 100); return; }
    const t = e.target.closest('[data-task]'); if (t) { toggleTask(tasks[+t.dataset.task].id); render(); }
  });
  const ICONS = { siddur: 'M4 5h7a2 2 0 0 1 2 2v13a2 2 0 0 0-2-2H4zM20 5h-7v15a2 2 0 0 1 2-2h5z', calendar: 'M4 6h16v14H4zM4 10h16M9 3v5M15 3v5', city: 'M12 21s7-6 7-11a7 7 0 0 0-14 0c0 5 7 11 7 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5', hub: 'M4 6h16M4 12h16M4 18h16', skin: 'M12 3a9 9 0 1 0 0 18c2 0 1-3 3-3h3c2 0 3-2 3-4 0-6-4-11-9-11zM7.5 11h.01M11 7.5h.01M16 8.5h.01', settings: 'M4 7h10M18 7h2M4 17h4M12 17h8M16 4v6M10 14v6', device: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 2v4M12 18v4M2 12h4M18 12h4', full: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5', alarm: 'M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16M12 9v4l3 2M5 3L2 6M19 3l3 3', timer: 'M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16M12 13V9M9 2h6' };
  const btn = (a, label, cls) => { if (ICONS[a]) label = '<svg viewBox="0 0 24 24"><path d="' + ICONS[a] + '"/></svg> ' + label.replace(/^[^\u0590-\u05FF<]+/, ''); return '<button class="sk-btn ' + (cls || '') + '" data-a="' + a + '">' + label + '</button>'; };
  const locName = () => (appSettings.location && appSettings.location.name) || (appSettings.homeCity && appSettings.homeCity.name) || 'אשקלון';

  // ---------- layouts (static frame + live slots) ----------
  const flip = '<div class="sk-flip" dir="ltr"><i data-d="0">0</i><i data-d="1">0</i><em>:</em><i data-d="2">0</i><i data-d="3">0</i><i class="s" data-d="4">0</i><i class="s" data-d="5">0</i></div>';
  const FRAMES = {
    modern: () => '<header class="sk-card sk-top"><h1 data-s="greet"></h1><span class="sk-muted" data-s="wx"></span><span class="sp"></span>' + btn('siddur', '📖 סידורון') + btn('calendar', '📅 לוח') + btn('city', '📍 <span data-s="loc"></span>') + btn('hub', '☰ עוד') + btn('skin', '🎨') + btn('settings', '⚙️ הגדרות', 'hi') + '</header>' +
      '<main class="sk-modern"><section><div class="sk-card sk-hero"><div class="sk-clock" data-s="clock" dir="ltr"></div><div class="sk-heb" data-s="heb"></div><div class="sk-muted" data-s="greg"></div></div><div class="sk-card sk-next" data-s="next"></div><div class="sk-card"><div class="sk-axis" data-s="axis"></div></div><div class="sk-info" data-s="info"></div></section>' +
      '<section><div class="sk-card"><h3>זמני היום</h3><div class="sk-zg" data-s="zg"></div></div><div class="sk-card grow"><h3>משימות היום</h3><div data-s="tasks"></div></div></section></main>',
    board: () => '<header class="sk-top"><h1>⛅ הלוח היומי</h1><span class="sk-pill">מנהג עדות המזרח</span><span class="sp"></span>' + btn('city', '📍 <span data-s="loc"></span>') + btn('device', '🎯 מיקום שלי', 'hi') + btn('full', '⛶') + btn('hub', '☰') + btn('skin', '🎨') + btn('settings', '⚙️') + '</header>' +
      '<main class="sk-board"><section class="sk-b-clock">' + flip + '<div class="sk-heb" data-s="heb"></div><div class="sk-muted" data-s="greg"></div></section>' +
      '<section class="sk-card sk-b-times"><div class="sk-muted">✳️ זמני היום · <span data-s="shaah"></span></div><div class="sk-ringrow" data-s="ring"></div><div class="sk-zg" data-s="zg"></div></section>' +
      '<section class="sk-b-week"><div class="sk-days" data-s="days"></div><div class="sk-card sk-muted" data-s="week"></div></section></main>' +
      '<div class="sk-cards" data-s="cards"></div><nav class="sk-bar">' + btn('classic', '⛶ פתח את הלוח המלא', 'hi') + btn('calendar', '🗓️ לוח שנה') + btn('siddur', '📖 סידורון') + btn('torah', '📜 תורה והלכה') + btn('shabbat', '🕯️ זמני שבת') + btn('date', '📆 זמנים לתאריך') + btn('alarm', '⏰ שעון מעורר') + btn('timer', '⏱️ טיימר') + btn('cities', '🌍 השוואת ערים') + btn('weather', '🌤️ מזג אוויר מורחב') + btn('dates', '📋 תאריכים אישיים') + btn('wa', '💬 וואטסאפ') + btn('dnd', '🔕 שקט') + btn('hub', '➕ תוספות') + btn('settings', '⚙️ הגדרות הלוח') + '</nav>',
    shabbat: () => '<div class="sk-shab"><div class="sk-candles">🕯️ 🕯️</div><div class="sk-heb big" data-s="parasha"></div><div class="sk-clock big" data-s="clock" dir="ltr"></div><div class="sk-heb" data-s="heb"></div><div class="sk-row" data-s="shtimes"></div><div class="sk-row" data-s="minyan"></div></div>'
  };
  const set = (name, html) => { const el = root.querySelector('[data-s="' + name + '"]'); if (el && el._h !== html) { el._h = html; el.innerHTML = html; } };
  let frame = '';

  function render() {
    const skin = current();
    document.documentElement.classList.toggle('skin-on', skin !== 'classic');
    if (skin === 'classic') { root.style.display = 'none'; frame = ''; return; }
    const shab = document.body.classList.contains('shabbat-advanced'), want = shab ? 'shabbat' : skin;
    root.style.display = 'flex'; root.className = 'sk-' + want + (innerHeight > innerWidth ? ' portrait' : '');
    fit();
    if (frame !== want) { frame = want; root.innerHTML = FRAMES[want](); }
    tick();
    const n = nextInfo(), now = new Date();
    set('greet', esc(txt('greetingText', 'שלום'))); set('wx', esc(txt('weatherInfo', ''))); set('loc', esc(locName()));
    set('heb', esc(txt('hebrewDate', '')));
    set('greg', now.toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }));
    const zg = n.list.map((z, i) => '<div class="sk-z' + (i === n.i ? ' n' : z.at < now ? ' past' : '') + '"><span>' + z.name + '</span><b>' + hm(z.at) + '</b></div>').join('');
    set('zg', zg || '<div class="sk-muted">טוען זמנים...</div>');
    if (want === 'modern') {
      set('next', n.next ? '<b>' + n.next.name + '</b><span>בעוד ' + n.leftText + ' ' + n.unit + ' · ' + hm(n.next.at) + '</span>' : '<b>זמני היום הסתיימו</b>');
      if (n.list.length) {
        const a = n.list[0].at, span = n.list[n.list.length - 1].at - a, pos = d => (3 + 92 * Math.min(1, Math.max(0, (d - a) / span))).toFixed(1);
        set('axis', '<div class="bar"></div>' + n.list.filter(z => !/מג"א|תפילין|תפילה/.test(z.name)).map((z, i) => '<div class="p" style="right:' + pos(z.at) + '%;top:' + (i % 2 ? '62%' : '0') + '">' + z.name + '<b>' + hm(z.at) + '</b></div>').join('') + '<div class="now" style="right:' + pos(now) + '%"></div>');
      }
      set('info', [['פרשה', 'parashaVal'], ['דף יומי', 'dafYomiVal'], ['תחנון', 'tachanunVal'], ['מועד קרוב', 'nextHolidayVal'], ['שבת', null], ['סליחות', 'selichotVal']].map(([l, id]) => '<div class="sk-i"><small>' + l + '</small><b>' + esc(id ? txt(id) : shabbatLine()) + '</b></div>').join(''));
      set('tasks', tasks.map((t, i) => ({ t, i })).filter(x => !x.t.done).slice(0, 8).map(x => '<button class="sk-task" data-task="' + x.i + '"><i></i>' + esc(x.t.text) + '</button>').join('') || '<div class="sk-muted">אין משימות פתוחות</div>');
    }
    if (want === 'board') {
      set('shaah', shaah());
      set('ring', n.next ? '<div class="sk-ring" style="--p:' + Math.round(n.frac * 100) + '"><div><b>' + n.leftText + '</b><small>' + n.unit + '</small></div></div><div><div class="sk-muted">הזמן הבא</div><div class="sk-nextbig">' + n.next.name + ' · ' + hm(n.next.at) + '</div><div class="sk-muted">' + (n.after ? 'אחריו: ' + n.after.name + ' ' + hm(n.after.at) : '') + '</div></div>' : '<div class="sk-muted">זמני היום הסתיימו</div>');
      set('days', days()); set('week', weekLine());
      const card = (ico, l, v, a) => '<button class="sk-i" data-a="' + a + '"><span class="sk-ci">' + ico + '</span><span><small>' + l + '</small><b>' + esc(v) + '</b></span></button>';
      set('cards', card('📖', 'דף יומי ' + txt('dafYomiStreakLabel', ''), txt('dafYomiVal'), 'daf') + card('📜', 'שניים מקרא', txt('parashaVal'), 'torah') + card('🕯️', 'שבת · ' + locName(), shabbatLine(), 'shabbat') + card('🕎', 'מועד קרוב', txt('nextHolidayVal'), 'calendar') + card('🙏', 'תחנון', txt('tachanunVal'), 'siddur') + card('⏰', 'שעון מעורר', alarmLine(), 'alarm'));
    }
    if (want === 'shabbat') {
      set('parasha', 'שבת שלום · ' + esc(txt('parashaVal', '')));
      const it = (l, v) => '<div class="sk-i"><small>' + l + '</small><b>' + esc(v) + '</b></div>';
      set('shtimes', it('כניסה', txt('shabMinchaVal')) + it('צאת', txt('shabTzeitVal')) + it('רבנו תם', txt('shabTzeitRTVal')));
      set('minyan', (appSettings.minyanTimes || []).slice(0, 4).map(m => it(m.name || m.label || '', m.time || '')).join(''));
    }
    squeeze();
  }
  function tick() {
    if (root.style.display === 'none') return;
    const d = new Date(), s = [d.getHours(), d.getMinutes(), d.getSeconds()].map(x => String(x).padStart(2, '0'));
    set('clock', frame === 'shabbat' ? s[0] + ':' + s[1] : s[0] + ':' + s[1] + '<small>:' + s[2] + '</small>');
    const digits = s.join(''); root.querySelectorAll('[data-d]').forEach(e => { const c = digits[+e.dataset.d]; if (e.textContent !== c) e.textContent = c; });
  }
  // One base font size drives the whole layout (everything is in em), so any screen keeps the same proportions.
  function fit() {
    const w = innerWidth, h = innerHeight, p = h > w;
    const base = p ? Math.min(w / 800, h / 1240) : Math.min(w / 1280, h / 760);
    root.style.fontSize = Math.max(p ? 9 : 8, base * 16) * (V18.ui.load('look', {}).size || 100) / 100 + 'px';
  }
  // shrink the type a little when the chosen screen still overflows (unless the user asked for bigger text)
  function squeeze() {
    if ((V18.ui.load('look', {}).size || 100) > 100) return;
    let px = parseFloat(root.style.fontSize), n = 0;
    while (root.scrollHeight > root.clientHeight + 2 && n++ < 14 && px > 8) { px *= 0.97; root.style.fontSize = px + 'px'; }
  }

  // ---------- Hebrew/Gregorian month (mockup "לוח חודשי") ----------
  const md = document.createElement('dialog'); md.id = 'v18Month'; document.body.appendChild(md);
  function monthView(off) {
    const now = new Date(), first = new Date(now.getFullYear(), now.getMonth() + off, 1, 12), dim = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    const hf = new Intl.DateTimeFormat('he-u-ca-hebrew', { day: 'numeric', month: 'long' });
    let cells = ['א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ש'].map(x => '<div class="dow">' + x + '</div>').join('') + '<div></div>'.repeat(first.getDay());
    for (let n = 1; n <= dim; n++) {
      const d = new Date(first.getFullYear(), first.getMonth(), n, 12), marks = V18.insertions(d).map(x => x[0].split(' - ')[0]);
      cells += '<div class="d' + (d.toDateString() === now.toDateString() ? ' today' : '') + '"><b>' + n + '</b>' + hf.format(d) + (d.getDay() === 6 ? '<em>שבת</em>' : '') + (marks.length ? '<em>' + marks.join(', ') + '</em>' : '') + '</div>';
    }
    md.innerHTML = '<div class="modal-header"><button class="btn" data-m="' + (off - 1) + '">‹ הקודם</button><h2>' + first.toLocaleDateString('he-IL', { month: 'long', year: 'numeric' }) + '</h2><button class="btn" data-m="' + (off + 1) + '">הבא ›</button><button class="close-btn">✖</button></div><div class="sk-month">' + cells + '</div>';
    md.querySelectorAll('[data-m]').forEach(b => b.onclick = () => monthView(+b.dataset.m));
    md.querySelector('.close-btn').onclick = () => md.close();
    if (!md.open) md.showModal();
  }

  // ---------- chooser ----------
  const pick = document.createElement('dialog'); pick.id = 'v18Skin'; document.body.appendChild(pick);
  function setSkin(s) { appSettings.skin = s; saveSettings(); frame = ''; root.innerHTML = ''; render(); if (s === 'classic') { window.dispatchEvent(new Event('resize')); } }
  function chooser() {
    pick.innerHTML = '<div class="modal-header"><h2>🎨 בחירת ממשק</h2><button class="close-btn">✖</button></div>' + Object.entries(SKINS).map(([k, v]) => '<button class="btn" style="display:block;width:100%;margin:8px 0;min-height:52px;' + (k === current() ? 'background:var(--gold);color:#000' : 'color:var(--text-color)') + '" data-k="' + k + '">' + v + '</button>').join('');
    pick.querySelector('.close-btn').onclick = () => pick.close();
    pick.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { pick.close(); setSkin(b.dataset.k); });
    pick.showModal();
  }

  const css = `
  html.skin-on .app-layout,html.skin-on #headerToggleBtn{visibility:hidden}
  @media screen and (orientation:portrait) and (hover:none) and (pointer:coarse){
    html.skin-on{position:static;transform:none;width:100%;height:100%}
    html.skin-on body{width:100%;height:100%;width:100dvw;height:100dvh}
  }
  #skinRoot{display:none;position:fixed;inset:0;z-index:900;flex-direction:column;gap:.8em;padding:.9em;overflow:auto;direction:rtl;color:#eef2ff;background:radial-gradient(75em 45em at 70% 0,#1d3050,#0b1220);font-family:'Assistant','Segoe UI',Arial,sans-serif;visibility:visible}
  #skinRoot.sk-board{background:linear-gradient(160deg,#2c5573,#14263c 70%)}
  #skinRoot *{box-sizing:border-box}
  #skinRoot h1{font-size:1.35em;color:#f5c453;margin:0}#skinRoot h3{font-size:.95em;color:#93a4c8;margin:0 0 .5em}
  #skinRoot .sk-card,#skinRoot .sk-i{background:rgba(10,20,40,.55);border:1px solid rgba(255,255,255,.12);border-radius:1.1em;padding:.8em 1em}
  #skinRoot .sk-top{display:flex;flex-wrap:wrap;align-items:center;gap:.6em;flex:none}#skinRoot .sp{flex:1}
  #skinRoot .sk-btn{font:700 1em inherit;min-height:44px;min-width:44px;padding:0 .9em;border-radius:.8em;border:1px solid rgba(255,255,255,.15);background:rgba(20,35,65,.8);color:#eef2ff;cursor:pointer}
  #skinRoot .sk-btn.hi{background:#f5b942;border-color:#f5b942;color:#111}
  #skinRoot .sk-pill{border:1px solid rgba(255,255,255,.2);border-radius:1em;padding:.2em .8em;font-weight:700}
  #skinRoot .sk-muted{color:#a9bbdc;font-size:.95em}
  #skinRoot .sk-heb{font-size:2.3em;font-weight:800;color:#f5c453;text-align:center;font-family:'Frank Ruhl Libre','David',serif}
  #skinRoot .sk-modern{display:grid;grid-template-columns:1.55fr 1fr;gap:.9em;flex:1}
  #skinRoot .sk-modern section{display:flex;flex-direction:column;gap:.8em;min-width:0}
  #skinRoot .sk-hero{text-align:center}#skinRoot .grow{flex:1}
  #skinRoot .sk-clock{font-size:9em;font-weight:800;line-height:1;text-align:center;font-variant-numeric:tabular-nums}#skinRoot .sk-clock small{font-size:.33em;color:#93a4c8}
  #skinRoot .sk-next{display:flex;justify-content:space-between;align-items:center;border-color:#38d6f5;flex-wrap:wrap}#skinRoot .sk-next b{font-size:1.7em}#skinRoot .sk-next span{color:#38d6f5;font-size:1.4em;font-weight:800}
  #skinRoot .sk-axis{position:relative;height:6em}#skinRoot .sk-axis .bar{position:absolute;top:47%;left:0;right:0;height:.6em;border-radius:.4em;background:linear-gradient(to left,#1e3a5f,#f5b942 30%,#7dd3fc 55%,#f97316 80%,#1e1b4b)}
  #skinRoot .sk-axis .p{position:absolute;transform:translateX(50%);text-align:center;font-size:.72em;white-space:nowrap;color:#a9bbdc}#skinRoot .sk-axis .p b{display:block;color:#fff;font-size:1.15em}
  #skinRoot .sk-axis .now{position:absolute;top:34%;width:.25em;height:35%;background:#fff;box-shadow:0 0 .8em #fff}
  #skinRoot .sk-zg{display:grid;grid-template-columns:1fr 1fr;gap:.45em}
  #skinRoot .sk-z{display:flex;justify-content:space-between;gap:.4em;background:rgba(40,60,100,.45);border-radius:.7em;padding:.45em .7em;border:2px solid transparent}
  #skinRoot .sk-z.n{border-color:#f5c453;background:rgba(245,196,83,.18)}#skinRoot .sk-z.past{opacity:.45}
  #skinRoot .sk-info{display:grid;grid-template-columns:repeat(3,1fr);gap:.6em}#skinRoot .sk-i small{display:block;color:#a9bbdc;font-size:.85em}#skinRoot .sk-i b{font-size:1.1em}#skinRoot .sk-info .sk-i{text-align:center}
  #skinRoot .sk-task{display:flex;gap:.6em;align-items:center;width:100%;background:none;border:0;border-bottom:1px solid rgba(255,255,255,.1);color:#eef2ff;font:inherit;font-size:1.05em;padding:.5em 0;text-align:right;cursor:pointer}
  #skinRoot .sk-task i{width:1.2em;height:1.2em;border:2px solid #93a4c8;border-radius:.35em;flex:none}
  #skinRoot .sk-board{display:grid;grid-template-columns:1.35fr 1fr 1.25fr;gap:.9em;flex:1;align-items:center}
  #skinRoot .sk-b-clock{text-align:center;min-width:0}
  #skinRoot .sk-flip{display:flex;justify-content:center;align-items:flex-end;gap:.06em;font-size:6.6em;font-weight:800}
  #skinRoot .sk-flip i{font-style:normal;width:.82em;height:1.25em;line-height:1.25em;border-radius:.12em;background:linear-gradient(#1b2435 49%,#05080f 50%,#232d42 51%);text-align:center;box-shadow:0 .08em .2em rgba(0,0,0,.45)}
  #skinRoot .sk-flip i.s{font-size:.42em}#skinRoot .sk-flip em{font-style:normal;align-self:center;color:#a9bbdc;padding:0 .05em}
  #skinRoot .sk-b-times{display:flex;flex-direction:column;gap:.55em;align-self:stretch;justify-content:center}
  #skinRoot .sk-ringrow{display:flex;gap:.9em;align-items:center}
  #skinRoot .sk-ring{width:4.8em;height:4.8em;border-radius:50%;background:conic-gradient(#f5c453 calc(var(--p)*1%),rgba(255,255,255,.14) 0);display:flex;align-items:center;justify-content:center;flex:none}
  #skinRoot .sk-ring>div{width:3.8em;height:3.8em;border-radius:50%;background:#14263c;display:flex;flex-direction:column;align-items:center;justify-content:center}
  #skinRoot .sk-nextbig{font-size:1.45em;font-weight:800}
  #skinRoot .sk-b-week{display:flex;flex-direction:column;gap:.5em;min-width:0}
  #skinRoot .sk-days{display:grid;grid-template-columns:repeat(7,1fr);gap:.3em}
  #skinRoot .sk-day{display:flex;flex-direction:column;align-items:center;gap:.15em;background:rgba(10,20,40,.55);border:1px solid rgba(255,255,255,.12);border-radius:.9em;padding:.45em .1em;color:#eef2ff;font:inherit;font-size:.92em;cursor:pointer;min-width:0}
  #skinRoot .sk-day.now{border-color:#38d6f5}#skinRoot .sk-day.shab{border-color:#f5c453}#skinRoot .sk-day small{font-size:.8em;color:#a9bbdc;white-space:nowrap}
  #skinRoot .sk-ico svg{width:2.4em;height:2.4em}
  #skinRoot .sk-cards{display:grid;grid-template-columns:repeat(6,1fr);gap:.6em;flex:none}
  #skinRoot button.sk-i{display:flex;gap:.6em;align-items:center;text-align:right;color:#eef2ff;font:inherit;cursor:pointer;min-width:0}#skinRoot .sk-ci{font-size:1.6em}
  #skinRoot .sk-bar{display:flex;flex-wrap:wrap;gap:.45em;flex:none}#skinRoot .sk-bar .sk-btn{flex:1 0 auto;font-size:.92em}
  #skinRoot.sk-shabbat{background:radial-gradient(60em 35em at 50% 10%,#3a2a10,#0a0705)}
  #skinRoot .sk-shab{margin:auto;text-align:center;display:flex;flex-direction:column;gap:1em;align-items:center}
  #skinRoot .sk-candles{font-size:4em}#skinRoot .sk-heb.big{font-size:3em}#skinRoot .sk-clock.big{font-size:12em}
  #skinRoot .sk-row{display:flex;gap:.9em;flex-wrap:wrap;justify-content:center}#skinRoot .sk-row .sk-i{min-width:12em}#skinRoot .sk-row b{font-size:2em}
  #skinRoot.portrait .sk-modern,#skinRoot.portrait .sk-board{grid-template-columns:1fr;flex:none}
  #skinRoot.portrait .sk-flip{font-size:8.5em}
  #skinRoot.portrait .sk-cards{grid-template-columns:1fr 1fr}
  #skinRoot.portrait .sk-info{grid-template-columns:1fr 1fr}
  #skinRoot.portrait .sk-days{grid-template-columns:repeat(7,1fr)}
  #v18Month{width:min(1000px,95vw)}#v18Month .modal-header{display:flex;gap:10px;align-items:center}
  .sk-month{display:grid;grid-template-columns:repeat(7,1fr);gap:5px}.sk-month .dow{text-align:center;font-weight:800;color:var(--muted-text)}
  .sk-month .d{border:1px solid var(--card-border);border-radius:8px;padding:5px;min-height:62px;font-size:.8rem;min-width:0}.sk-month .d b{display:block;font-size:1.15rem}.sk-month .d em{display:block;font-style:normal;color:var(--gold);font-weight:700}.sk-month .today{border:2px solid var(--gold)}
  `;
  const style = document.createElement('style'); style.textContent = css; document.head.appendChild(style);

  const actions = document.querySelector('.header-actions');
  if (actions) { const b = document.createElement('button'); b.className = 'btn'; b.id = 'btnSkin'; b.style.cssText = 'background:linear-gradient(45deg,#7c3aed,#2563eb);color:#fff;margin-left:1vw'; b.textContent = '🎨 ממשק'; b.onclick = chooser; actions.insertBefore(b, actions.firstChild); }
  V18.HUB.unshift(['תצוגה', [['🎨 בחירת ממשק', chooser], ['📅 לוח חודשי עברי-לועזי', () => monthView(0)]]]);
  V18.HUB.push(['כלים קיימים', [['🕯️ זמני שבת', ACT.shabbat], ['📆 זמנים לתאריך', ACT.date], ['🌍 השוואת ערים', ACT.cities], ['⏰ שעון מעורר', ACT.alarm], ['⏱️ טיימר', ACT.timer], ['📜 תורה והלכה', ACT.torah], ['🏠 בית חכם', ACT.home], ['📋 תאריכים אישיים', ACT.dates], ['💬 וואטסאפ', ACT.wa], ['🔕 שקט', ACT.dnd], ['✅ בדיקת נכונות', ACT.verify], ['📱 QR', ACT.qr]]]);
  addEventListener('resize', render); addEventListener('orientationchange', () => setTimeout(render, 300));
  setInterval(tick, 500); setInterval(render, 5000); setTimeout(render, 800); render();
  window.V18.setSkin = setSkin;
})();
