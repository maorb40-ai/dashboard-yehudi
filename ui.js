/* V18 appearance layer: everything here is optional and off/neutral by default (settings in v18:look). */
(function () {
  'use strict';
  const { open, load, save, esc } = V18.ui;
  const $ = id => document.getElementById(id);
  const root = $('skinRoot'), html = document.documentElement;
  const DEF = { clock: 'flip', holiday: true, daynight: false, contrast: false, size: 100, dim: false, frame: 0, graph: true, blink: true, font: true, order: 'normal', hide: [] };
  const look = () => Object.assign({}, DEF, load('look', {}));

  const font = document.createElement('link'); font.rel = 'stylesheet'; font.href = 'https://fonts.googleapis.com/css2?family=Frank+Ruhl+Libre:wght@500;800&display=swap'; document.head.appendChild(font);

  function holidayKey() {
    const h = V18.heb(new Date());
    if (h.m === 'Tishri' && h.d >= 15 && h.d <= 22) return 'sukkot';
    if ((h.m === 'Kislev' && h.d >= 25) || (h.m === 'Tevet' && h.d <= 2)) return 'chanukah';
    if ((h.m === 'Adar' && !h.leap || h.m === 'Adar II') && h.d >= 11 && h.d <= 15) return 'purim';
    if (h.m === 'Nisan' && h.d >= 8 && h.d <= 21) return 'pesach';
    if (h.m === 'Tishri' && h.d <= 10) return 'tishrei';
    return '';
  }
  const INFO = ['פרשה', 'דף יומי', 'תחנון', 'מועד קרוב', 'שבת', 'סליחות / שעון'];

  function analog() {
    const d = new Date(), a = (v, len, w, c) => '<line x1="100" y1="100" x2="' + (100 + len * Math.sin(v * 2 * Math.PI)).toFixed(1) + '" y2="' + (100 - len * Math.cos(v * 2 * Math.PI)).toFixed(1) + '" stroke="' + c + '" stroke-width="' + w + '" stroke-linecap="round"/>';
    let marks = ''; const L = 'יב,א,ב,ג,ד,ה,ו,ז,ח,ט,י,יא'.split(',');
    L.forEach((t, i) => marks += '<text x="' + (100 + 80 * Math.sin(i / 12 * 2 * Math.PI)).toFixed(1) + '" y="' + (106 - 80 * Math.cos(i / 12 * 2 * Math.PI)).toFixed(1) + '" text-anchor="middle" font-size="16" fill="#f5c453" font-family="Frank Ruhl Libre,serif">' + t + '</text>');
    const s = d.getSeconds(), m = d.getMinutes() + s / 60, h = (d.getHours() % 12) + m / 60;
    return '<svg viewBox="0 0 200 200"><circle cx="100" cy="100" r="96" fill="rgba(0,0,0,.35)" stroke="#f5c453" stroke-width="3"/>' + marks + a(h / 12, 45, 7, '#fff') + a(m / 60, 66, 5, '#fff') + a(s / 60, 70, 2, '#38d6f5') + '<circle cx="100" cy="100" r="5" fill="#f5c453"/></svg>';
  }
  function graph() {
    if (!forecastData) return '';
    const D = forecastData.d, hi = D.temperature_2m_max, lo = D.temperature_2m_min, max = Math.max(...hi), min = Math.min(...lo), span = Math.max(1, max - min);
    const x = i => 700 - 50 - i * 100, y = t => 12 + (max - t) / span * 56;
    const line = (arr, c) => '<polyline fill="none" stroke="' + c + '" stroke-width="3" points="' + arr.map((t, i) => x(i) + ',' + y(t).toFixed(1)).join(' ') + '"/>' + arr.map((t, i) => '<circle cx="' + x(i) + '" cy="' + y(t).toFixed(1) + '" r="4" fill="' + c + '"/>').join('');
    return '<svg viewBox="0 0 700 80" preserveAspectRatio="none" style="width:100%;height:4.5em">' + line(hi, '#f5b942') + line(lo, '#38d6f5') + '</svg>';
  }

  function apply() {
    const L = look(), h = L.holiday ? holidayKey() : '';
    const hour = new Date().getHours(), t = zmanimDataCache, now = new Date();
    const day = t && t.sunrise ? now > new Date(t.sunrise) && now < new Date(t.sunset) : hour >= 6 && hour < 18;
    html.dataset.clock = L.clock; html.dataset.holiday = h; html.dataset.day = L.daynight ? (day ? 'day' : 'night') : '';
    html.classList.toggle('v18-contrast', !!L.contrast); html.classList.toggle('v18-font', !!L.font); html.classList.toggle('v18-swap', L.order === 'swap');
    let dim = $('v18Dim'); if (!dim) { dim = document.createElement('div'); dim.id = 'v18Dim'; document.body.appendChild(dim); }
    dim.style.display = L.dim && !day ? 'block' : 'none';
    if (getComputedStyle(root).display === 'none') return;
    root.querySelectorAll('.sk-info .sk-i, .sk-cards .sk-i').forEach((el, i) => el.style.display = L.hide.includes(i) ? 'none' : '');
    const host = root.querySelector('.sk-b-clock') || root.querySelector('.sk-hero');
    if (host) {
      let an = host.querySelector('.v18-analog');
      if (L.clock === 'analog') { if (!an) { an = document.createElement('div'); an.className = 'v18-analog'; host.insertBefore(an, host.firstChild); } const s = new Date().getSeconds(); if (an._s !== s) { an._s = s; an.innerHTML = analog(); } } else if (an) an.remove();
    }
    const week = root.querySelector('.sk-b-week');
    if (week) { let g = week.querySelector('.v18-graph'); if (L.graph) { if (!g) { g = document.createElement('div'); g.className = 'v18-graph sk-card'; week.insertBefore(g, week.children[1]); } const k = forecastData ? forecastData.at : 0; if (g._k !== k) { g._k = k; g.innerHTML = graph(); } } else if (g) g.remove(); }
    // gentle blink when the next zman is under 10 minutes away
    const nx = root.querySelector('.sk-z.n'); if (nx) { const m = /(\d\d):(\d\d)/.exec(nx.textContent); const left = m ? (new Date().setHours(+m[1], +m[2], 0, 0) - Date.now()) / 60000 : 99; nx.classList.toggle('v18-blink', L.blink && left > 0 && left < 10); }
  }

  // ---------- photo frame when idle (uses the family photos already chosen in settings) ----------
  let lastTouch = Date.now(), frameEl = null, frameIv = null;
  const wake = () => { lastTouch = Date.now(); if (frameEl) { clearInterval(frameIv); frameEl.remove(); frameEl = null; } };
  ['pointerdown', 'keydown', 'pointermove', 'touchstart'].forEach(ev => addEventListener(ev, wake, { passive: true }));
  function startFrame() {
    let pics = []; try { pics = JSON.parse(localStorage.getItem('customBgList') || '[]'); } catch (e) { /* ignore */ }
    if (!pics.length || frameEl) return false;
    frameEl = document.createElement('dialog'); frameEl.id = 'v18Frame'; let i = 0;
    const draw = () => { frameEl.style.backgroundImage = 'url("' + pics[i++ % pics.length] + '")'; frameEl.innerHTML = '<div>' + new Date().toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' }) + '<small>' + esc((($('hebrewDate') || {}).textContent) || '') + '</small></div>'; };
    document.body.appendChild(frameEl); draw(); frameEl.showModal(); frameEl.onclick = wake; frameIv = setInterval(draw, 20000); return true;
  }
  setInterval(() => { const m = look().frame; if (m && !document.body.classList.contains('shabbat-active') && !document.querySelector('dialog[open]') && Date.now() - lastTouch > m * 60000) startFrame(); }, 20000);

  // ---------- settings dialog ----------
  function panel() {
    const L = look();
    const chk = (k, t) => '<div class="v18-row"><label><input type="checkbox" data-k="' + k + '"' + (L[k] ? ' checked' : '') + '> ' + t + '</label></div>';
    const b = open('🖌️ מראה', '<div class="v18-form"><label>סגנון שעון (ממשקים חדשים)<select class="task-input" data-s="clock">' + [['flip', 'ברירת מחדל'], ['analog', 'אנלוגי עם אותיות'], ['stone', 'אבן ירושלים'], ['minimal', 'מינימלי']].map(([v, t]) => '<option value="' + v + '"' + (L.clock === v ? ' selected' : '') + '>' + t + '</option>').join('') + '</select></label><label>גודל כתב (' + L.size + '%)<input type="range" min="70" max="130" step="5" value="' + L.size + '" data-s="size"></label><label>מסגרת תמונות אחרי (דקות, 0=כבוי)<input class="task-input" type="number" min="0" value="' + L.frame + '" data-s="frame"></label><label>סדר בממשק החדש<select class="task-input" data-s="order"><option value="normal">שעון מימין</option><option value="swap"' + (L.order === 'swap' ? ' selected' : '') + '>זמנים מימין</option></select></label></div>' +
      chk('holiday', 'צבעים לפי החג') + chk('daynight', 'רקע יום/לילה לפי השקיעה') + chk('contrast', 'ניגודיות גבוהה') + chk('dim', 'עמעום בלילה') + chk('graph', 'גרף טמפרטורה בלוח היומי') + chk('blink', 'הבהוב עדין כשזמן מתקרב') + chk('font', 'גופן קודש לתאריך ולתפילות') +
      '<h3>כרטיסי מידע להצגה</h3><div class="v18-grid">' + INFO.map((t, i) => '<label><input type="checkbox" data-h="' + i + '"' + (L.hide.includes(i) ? '' : ' checked') + '> ' + t + '</label>').join('') + '</div><button class="btn" id="lkF">🖼️ הפעל מסגרת תמונות עכשיו</button>');
    const put = (k, v) => { const c = load('look', {}); c[k] = v; save('look', c); dispatchEvent(new Event('resize')); apply(); };
    b.querySelectorAll('[data-k]').forEach(x => x.onchange = () => put(x.dataset.k, x.checked));
    b.querySelectorAll('[data-s]').forEach(x => x.onchange = () => { put(x.dataset.s, x.type === 'range' || x.type === 'number' ? +x.value : x.value); if (x.type === 'range') panel(); });
    b.querySelectorAll('[data-h]').forEach(x => x.onchange = () => { const s = new Set(look().hide); x.checked ? s.delete(+x.dataset.h) : s.add(+x.dataset.h); put('hide', [...s]); });
    b.querySelector('#lkF').onclick = () => { $('v18Dlg').close(); setTimeout(() => { if (!startFrame()) open('מסגרת תמונות', 'קודם בוחרים תמונות בהגדרות ← רקע תמונות משפחה.'); }, 100); };
  }
  V18.HUB[0][1].push(['🖌️ מראה', panel]);

  // ---------- visible toggle zmanim <-> forecast on the classic screen ----------
  const actions = document.querySelector('.header-actions');
  if (actions) { const b = document.createElement('button'); b.className = 'btn'; b.id = 'btnPanelToggle'; b.style.cssText = 'margin-left:1vw;color:var(--text-color)'; b.textContent = '⇄ זמנים/תחזית'; b.onclick = () => setMainPanel(appSettings.mainPanel === 'forecast' ? 'zmanim' : 'forecast'); actions.insertBefore(b, actions.children[2] || null); }

  // ---------- one-row header: four frequent buttons stay, everything else moves into "more" ----------
  if (actions) {
    const KEEP = ['btnSiddur', 'btnCalendar', 'btnAlarm'];
    const menu = document.createElement('dialog'); menu.id = 'v18More';
    menu.innerHTML = '<div class="modal-header"><h2>☰ עוד</h2><button class="close-btn">✖</button></div><div class="v18-more"></div>';
    document.body.appendChild(menu);
    [...actions.children].filter(el => el.tagName === 'BUTTON' && !KEEP.includes(el.id) && !el.classList.contains('btn-settings')).forEach(el => menu.lastChild.appendChild(el));
    // close first (capture), so the chosen button's own dialog opens on top of a clean screen
    menu.addEventListener('click', e => { if (e.target === menu || e.target.closest('button')) menu.close(); }, true);
    const more = document.createElement('button'); more.className = 'btn'; more.id = 'btnMore'; more.textContent = '☰ עוד'; more.style.cssText = 'margin-left:1vw;color:var(--text-color)'; more.onclick = () => menu.showModal();
    actions.insertBefore(more, actions.querySelector('.btn-settings'));
  }

  const st = document.createElement('style');
  st.textContent = `
  #v18More{width:min(640px,94vw);max-height:88vh;overflow:auto}.v18-more{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:8px}
  #v18More .v18-more .btn{margin:0!important;font-size:16px;padding:10px;min-height:48px;border-radius:12px}
  #v18Dim{position:fixed;inset:0;background:#000;opacity:.45;pointer-events:none;z-index:999;display:none}
  dialog{border-radius:14px;animation:v18in .18s ease-out}dialog::backdrop{background:rgba(0,0,0,.6)}
  dialog .close-btn{min-width:44px;min-height:44px}
  @keyframes v18in{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
  .v18-blink{animation:v18bl 1.6s ease-in-out infinite}@keyframes v18bl{50%{background:rgba(245,196,83,.55)}}
  .v18-analog{width:15em;max-width:100%;margin:0 auto}
  html[data-clock=analog] #skinRoot .sk-flip,html[data-clock=analog] #skinRoot .sk-hero>.sk-clock{display:none}
  html[data-clock=stone] #skinRoot .sk-flip i{background:linear-gradient(#e8d9b5,#cbb589);color:#3b2a12}
  html[data-clock=stone] #skinRoot .sk-clock{color:#e8d9b5;font-family:'Frank Ruhl Libre',serif}
  html[data-clock=minimal] #skinRoot .sk-flip i{background:none;box-shadow:none;font-weight:300}
  html[data-clock=minimal] #skinRoot .sk-clock{font-weight:200}html[data-clock=minimal] #skinRoot .sk-clock small,html[data-clock=minimal] #skinRoot .sk-flip i.s{display:none}
  html.v18-font #skinRoot .sk-heb,html.v18-font .v18-text{font-family:'Frank Ruhl Libre','David',serif}
  html[data-holiday=sukkot] #skinRoot{background:radial-gradient(75em 45em at 70% 0,#2f4a22,#0e1a10)}
  html[data-holiday=chanukah] #skinRoot{background:radial-gradient(75em 45em at 70% 0,#1c2f6b,#070b1d)}
  html[data-holiday=purim] #skinRoot{background:radial-gradient(75em 45em at 70% 0,#4a2160,#160a22)}
  html[data-holiday=pesach] #skinRoot{background:radial-gradient(75em 45em at 70% 0,#5a2430,#1a0b10)}
  html[data-holiday=tishrei] #skinRoot{background:radial-gradient(75em 45em at 70% 0,#54616e,#131a22)}
  html[data-day=day] #skinRoot:not(.sk-shabbat){background:linear-gradient(170deg,#3b7ab0,#173253 75%)}
  html[data-day=night] #skinRoot:not(.sk-shabbat){background:radial-gradient(75em 45em at 70% 0,#14203c,#04070f)}
  html.v18-contrast #skinRoot .sk-muted,html.v18-contrast #skinRoot small{color:#fff!important}html.v18-contrast #skinRoot .sk-z.past{opacity:.75}html.v18-contrast{--muted-text:#e2e8f0}
  html.v18-swap #skinRoot:not(.portrait) .sk-modern>section:first-child{order:2}
  #skinRoot .sk-btn svg{width:1.2em;height:1.2em;vertical-align:-.22em;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
  #skinRoot{transition:background .6s}#skinRoot .sk-z,#skinRoot .sk-btn{transition:background .25s,opacity .25s,border-color .25s}
  #v18Frame{width:100vw;height:100vh;max-width:none;max-height:none;margin:0;border:0;border-radius:0;background:#000 center/contain no-repeat;color:#fff;padding:0}
  #v18Frame div{position:absolute;bottom:4vh;right:4vw;font-size:9vmin;font-weight:800;text-shadow:0 0 12px #000}#v18Frame small{display:block;font-size:.4em}
  @media (pointer:coarse){.btn,.tab-btn,.add-btn{min-height:44px}}
  `;
  document.head.appendChild(st);
  setInterval(apply, 1000); setTimeout(apply, 900);
  new MutationObserver(apply).observe(root, { childList: true });
})();
