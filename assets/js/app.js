/* أثر عامر — app.js
   مصحف كامل، أذكار، دعاء، تسبيح، مواقيت صلاة. بلا مكتبات خارجية غير adhan للحساب الفلكي. */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var TZ = 'Africa/Cairo';
  var VERSION = '1.0.0';

  /* ---------------- storage ---------------- */
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem('athar.' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem('athar.' + k, JSON.stringify(v)); } catch (e) {} }
  };

  var AR = '٠١٢٣٤٥٦٧٨٩';
  function toAr(n) { return String(n).replace(/[0-9]/g, function (d) { return AR[+d]; }); }
  function pad(n, l) { n = String(n); while (n.length < (l || 2)) n = '0' + n; return n; }
  function todayKey(d) { d = d || new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }

  var toastEl = $('#toast'), toastT;
  function toast(msg) {
    toastEl.textContent = msg; toastEl.classList.add('on');
    clearTimeout(toastT); toastT = setTimeout(function () { toastEl.classList.remove('on'); }, 2200);
  }
  function buzz(ms) { try { if (navigator.vibrate) navigator.vibrate(ms || 12); } catch (e) {} }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }

  /* ---------------- errors ---------------- */
  function fail(msg) {
    return '<div class="card" style="text-align:center"><b>تعذّر التحميل</b><div class="note" style="margin-top:6px">' + esc(msg) +
      '</div><button class="btn ghost" style="margin-top:12px" onclick="location.reload()">حاول تاني</button></div>';
  }
  function getJSON(url) {
    return fetch(url, { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    });
  }

  /* ---------------- hijri ---------------- */
  function hijri(d) {
    d = d || new Date();
    try {
      return new Intl.DateTimeFormat('ar-EG-u-ca-islamic-umalqura', { day: 'numeric', month: 'long', year: 'numeric' }).format(d);
    } catch (e) { return ''; }
  }
  function greg(d) {
    d = d || new Date();
    try { return new Intl.DateTimeFormat('ar-EG', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: TZ }).format(d); }
    catch (e) { return d.toDateString(); }
  }
  function hhmm(d) {
    try { return new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: TZ }).format(d); }
    catch (e) { return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  }

  /* ---------------- city / prayer ---------------- */
  var CITIES = [
    { n: 'بنها', r: 'القليوبية', lat: 30.466, lng: 31.184 },
    { n: 'قليوب', r: 'القليوبية', lat: 30.179, lng: 31.205 },
    { n: 'شبرا الخيمة', r: 'القليوبية', lat: 30.128, lng: 31.242 },
    { n: 'القاهرة', r: '', lat: 30.044, lng: 31.236 },
    { n: 'الجيزة', r: '', lat: 30.013, lng: 31.209 },
    { n: 'الإسكندرية', r: '', lat: 31.2, lng: 29.918 },
    { n: 'طنطا', r: 'الغربية', lat: 30.789, lng: 31.001 },
    { n: 'المنصورة', r: 'الدقهلية', lat: 31.04, lng: 31.38 },
    { n: 'الزقازيق', r: 'الشرقية', lat: 30.587, lng: 31.502 },
    { n: 'دمياط', r: '', lat: 31.416, lng: 31.813 },
    { n: 'بورسعيد', r: '', lat: 31.265, lng: 32.302 },
    { n: 'الإسماعيلية', r: '', lat: 30.604, lng: 32.271 },
    { n: 'السويس', r: '', lat: 29.966, lng: 32.549 },
    { n: 'الفيوم', r: '', lat: 29.308, lng: 30.844 },
    { n: 'بني سويف', r: '', lat: 29.066, lng: 31.099 },
    { n: 'المنيا', r: '', lat: 28.109, lng: 30.75 },
    { n: 'أسيوط', r: '', lat: 27.181, lng: 31.184 },
    { n: 'سوهاج', r: '', lat: 26.56, lng: 31.694 },
    { n: 'قنا', r: '', lat: 26.164, lng: 32.727 },
    { n: 'الأقصر', r: '', lat: 25.687, lng: 32.64 },
    { n: 'أسوان', r: '', lat: 24.09, lng: 32.899 },
    { n: 'الغردقة', r: 'البحر الأحمر', lat: 27.257, lng: 33.812 },
    { n: 'شرم الشيخ', r: 'جنوب سيناء', lat: 27.915, lng: 34.33 },
    { n: 'مرسى مطروح', r: '', lat: 31.354, lng: 27.237 }
  ];
  var S = {
    city: store.get('city', CITIES[0]),
    method: 'egyptian'
  };
  var P_NAMES = { fajr: 'الفجر', sunrise: 'الشروق', dhuhr: 'الظهر', asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء' };
  var P_ORDER = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];

  function prayerParams() {
    var p = adhan.CalculationMethod.Egyptian();
    p.madhab = adhan.Madhab.Shafi;
    p.highLatitudeRule = adhan.HighLatitudeRule.MiddleOfTheNight;
    return p;
  }
  function prayerTimesFor(date) {
    var c = new adhan.Coordinates(S.city.lat, S.city.lng);
    return new adhan.PrayerTimes(c, date, prayerParams());
  }
  function nextPrayer() {
    var now = new Date();
    var t = prayerTimesFor(now);
    for (var i = 0; i < P_ORDER.length; i++) {
      var k = P_ORDER[i];
      if (k === 'sunrise') continue;
      if (t[k] > now) return { key: k, at: t[k], today: true };
    }
    var t2 = prayerTimesFor(new Date(now.getTime() + 864e5));
    return { key: 'fajr', at: t2.fajr, today: false };
  }

  function renderPrayer() {
    var t = prayerTimesFor(new Date());
    var np = nextPrayer();
    var cityLabel = S.city.n + (S.city.r ? ' — ' + S.city.r : '');
    $('#phCity').textContent = cityLabel;
    $('#phDate').textContent = greg();
    $('#phHijri').textContent = hijri();
    $('#phNext').textContent = 'الصلاة القادمة: ' + P_NAMES[np.key] + (np.today ? '' : ' (غداً)');
    $('#phNextTime').textContent = hhmm(np.at);
    var rows = '';
    P_ORDER.forEach(function (k) {
      var d = t[k];
      rows += '<div class="pt" data-k="' + k + '"><div class="l"><div><b>' + P_NAMES[k] + '</b><small>' +
        (k === 'sunrise' ? 'شروق الشمس' : (k === 'fajr' ? 'صلاة الفجر' : (k === 'dhuhr' ? 'صلاة الظهر' : (k === 'asr' ? 'صلاة العصر' : (k === 'maghrib' ? 'صلاة المغرب' : 'صلاة العشاء'))))) +
        '</small></div></div><div class="t">' + hhmm(d) + '</div></div>';
    });
    $('#prayerList').innerHTML = rows;
    markNow();
    // month table
    var now = new Date();
    var y = now.getFullYear(), m = now.getMonth();
    var head = '<tr><th>اليوم</th><th>فجر</th><th>شروق</th><th>ظهر</th><th>عصر</th><th>مغرب</th><th>عشاء</th></tr>';
    var body = '';
    var days = new Date(y, m + 1, 0).getDate();
    for (var d = 1; d <= days; d++) {
      var dd = new Date(y, m, d);
      var tt = prayerTimesFor(dd);
      var cls = (d === now.getDate()) ? ' class="today"' : '';
      body += '<tr' + cls + '><td>' + toAr(d) + '</td>' + P_ORDER.map(function (k) { return '<td>' + hhmm(tt[k]) + '</td>'; }).join('') + '</tr>';
    }
    $('#monthTbl').innerHTML = head + body;
    $('#tblMonth').textContent = new Intl.DateTimeFormat('ar-EG', { month: 'long', year: 'numeric' }).format(now);
    try {
      var q = adhan.Qibla(new adhan.Coordinates(S.city.lat, S.city.lng));
      $('#qiblaDeg').textContent = toAr(q.toFixed(1)) + '°';
    } catch (e) { $('#qiblaDeg').textContent = '—'; }
  }
  function markNow() {
    var t = prayerTimesFor(new Date()), now = new Date(), current = null;
    P_ORDER.forEach(function (k) { if (t[k] <= now) current = k; });
    $$('#prayerList .pt').forEach(function (el) { el.classList.toggle('now', el.getAttribute('data-k') === current); });
  }

  function tickCountdown() {
    var np = nextPrayer();
    var now = new Date();
    var diff = Math.max(0, np.at - now);
    var h = Math.floor(diff / 36e5), m = Math.floor((diff % 36e5) / 6e4);
    var label = (h > 0 ? toAr(h) + ' س\n' : '') + toAr(m) + ' د';
    var t = prayerTimesFor(now);
    var prev = null;
    P_ORDER.forEach(function (k) { if (k !== 'sunrise' && t[k] <= now) prev = k; });
    var total = np.at - (prev ? t[prev] : np.at - 6 * 36e5);
    var frac = total > 0 ? Math.min(1, Math.max(0, (now - (np.at - total)) / total)) : 0;
    ['#pcLeft', '#phLeft'].forEach(function (s) { var el = $(s); if (el) { el.textContent = label; el.style.whiteSpace = 'pre-line'; } });
    ['#pcArc', '#phArc'].forEach(function (s) {
      var el = $(s); if (!el) return;
      el.style.strokeDashoffset = String(263.9 * (1 - frac));
    });
    var pn = $('#pcName'), pt = $('#pcTime'), pd = $('#pcDate');
    if (pn) { pn.textContent = P_NAMES[np.key] + (np.today ? '' : ' (غداً)'); pt.textContent = hhmm(np.at); pd.textContent = hijri(); }
  }

  /* ---------------- router ---------------- */
  var SCREENS = ['home', 'quran', 'reader', 'adhkar', 'dua', 'tasbih', 'prayer', 'seerah', 'about'];
  function show(name, arg) {
    if (SCREENS.indexOf(name) < 0) name = 'home';
    SCREENS.forEach(function (s) {
      var el = $('#screen-' + s);
      if (el) el.classList.toggle('on', s === name);
    });
    $$('nav.bottom a').forEach(function (a) {
      var t = a.getAttribute('data-nav');
      a.classList.toggle('on', t === name || (name === 'reader' && t === 'quran'));
    });
    window.scrollTo(0, 0);
    if (name === 'quran') renderSurahs();
    if (name === 'adhkar') renderAdhkar();
    if (name === 'dua') renderDua();
    if (name === 'prayer') renderPrayer();
    if (name === 'seerah') renderSeerah();
    if (name === 'tasbih') renderTasbih();
    if (name === 'about') renderOfflineState();
    if (name === 'reader' && arg) openSurah(arg);
  }
  function route() {
    var h = (location.hash || '#home').replace('#', '');
    var parts = h.split('/');
    show(parts[0], parts[1] ? +parts[1] : null);
  }
  window.addEventListener('hashchange', route);
  document.addEventListener('click', function (e) {
    var go = e.target.closest('[data-go]');
    if (go) { e.preventDefault(); location.hash = '#' + go.getAttribute('data-go'); }
  });

  /* ---------------- Quran ---------------- */
  var QIDX = null, QCACHE = {}, qFilter = 'all', qQuery = '';
  function loadIndex() {
    if (QIDX) return Promise.resolve(QIDX);
    return getJSON('assets/data/quran-index.json').then(function (d) { QIDX = d; return d; });
  }
  function loadSurah(n) {
    if (QCACHE[n]) return Promise.resolve(QCACHE[n]);
    return getJSON('assets/data/quran/' + pad(n, 3) + '.json').then(function (d) { QCACHE[n] = d; return d; });
  }
  function favs() { return store.get('favs', []); }
  function isFav(n) { return favs().indexOf(n) > -1; }
  function toggleFav(n) {
    var f = favs(), i = f.indexOf(n);
    if (i > -1) f.splice(i, 1); else f.push(n);
    store.set('favs', f); buzz(10); renderSurahs(); syncFavBtn();
  }
  function khatma() { return store.get('khatma', { read: {}, last: null }); }
  function khatmaPct() {
    var k = khatma(), done = 0, total = 6236;
    if (!QIDX) return 0;
    QIDX.forEach(function (s) { if (k.read[s.n]) done += s.count; });
    return Math.round((done / total) * 100);
  }
  function renderKhatma() {
    if (!QIDX) return;
    var pct = khatmaPct(), k = khatma();
    ['#khPct', '#khPct2'].forEach(function (s) { var el = $(s); if (el) el.textContent = toAr(pct) + '٪'; });
    ['#khBar', '#khBar2'].forEach(function (s) { var el = $(s); if (el) el.style.width = pct + '%'; });
    var t1 = $('#khTitle'), t2 = $('#khTitle2');
    var nRead = Object.keys(k.read).length;
    if (t1) t1.textContent = nRead ? 'قرأت ' + toAr(nRead) + ' سورة' : 'لم تبدأ الختمة';
    if (t2) t2.textContent = nRead ? 'الختمة — ' + toAr(nRead) + ' / ١١٤' : 'الختمة';
    var line = $('#khLine');
    if (line) {
      line.textContent = k.last ? ('آخر ما وقفت عنده: ' + (QIDX[k.last.n - 1] ? QIDX[k.last.n - 1].name : '') + ' — آية ' + toAr(k.last.a || 1)) : 'اضغط لتكمل من حيث وقفت';
    }
  }
  function renderSurahs() {
    var list = $('#surahList');
    if (!list) return;
    loadIndex().then(function (idx) {
      var items = idx.filter(function (s) {
        if (qFilter === 'makkah' && s.type !== 'مكية') return false;
        if (qFilter === 'madinah' && s.type !== 'مدنية') return false;
        if (qFilter === 'fav' && !isFav(s.n)) return false;
        if (qQuery) {
          var q = qQuery.trim();
          if (!(s.name.indexOf(q) > -1 || s.en.toLowerCase().indexOf(q.toLowerCase()) > -1 || String(s.n) === q)) return false;
        }
        return true;
      });
      if (!items.length) { list.innerHTML = '<div class="loading">مفيش نتائج مطابقة</div>'; return; }
      list.innerHTML = items.map(function (s) {
        return '<button class="srow" data-surah="' + s.n + '"><span class="snum">' + toAr(s.n) + '</span>' +
          '<span style="flex:1"><b>' + esc(s.name) + '</b><small>' + s.type + ' · ' + toAr(s.count) + ' آية · جزء ' + toAr(s.juz) + '</small></span>' +
          (khatma().read[s.n] ? '<span class="done">✓</span>' : (isFav(s.n) ? '<span class="done">★</span>' : '')) +
          '</button>';
      }).join('');
      renderKhatma();
    }).catch(function (e) {
      list.innerHTML = fail('فهرس السور. ' + e.message);
    });
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-surah]');
    if (b) { location.hash = '#reader/' + b.getAttribute('data-surah'); }
  });
  var rdN = 1, rdSize = store.get('qsize', 1.55);
  function openSurah(n) {
    n = Math.max(1, Math.min(114, n | 0));
    rdN = n;
    auStop(false);
    var box = $('#rdAyahs'), title = $('#rdTitle');
    box.innerHTML = '<div class="spinner"></div>';
    loadSurah(n).then(function (s) {
      title.textContent = 'سورة ' + s.name;
      AU.count = s.count; AU.a = 1;
      auState('اضغط تشغيل السورة أو آية');
      $('#rdBism').classList.toggle('hidden', n === 1 || n === 9);
      box.style.fontSize = rdSize + 'rem';
      box.innerHTML = s.ayahs.map(function (t, i) {
        return '<span class="ayah" data-a="' + (i + 1) + '">' + esc(t) + ' <span class="no">' + toAr(i + 1) + '</span></span> ';
      }).join('');
      $('#rdMeta').textContent = s.type + ' · ' + toAr(s.count) + ' آية · ' + s.tr;
      syncFavBtn();
      var k = khatma(); k.last = { n: n, a: 1 }; store.set('khatma', k);
      var k2 = khatma(); k2.read[n] = true; store.set('khatma', k2);
      renderKhatma();
    }).catch(function (e) {
      box.innerHTML = fail('سورة ' + n + '. ' + e.message);
    });
  }
  function syncFavBtn() { var b = $('#rdFav'); if (b) b.style.color = isFav(rdN) ? 'var(--bronze)' : ''; }
  if ($('#rdFav')) $('#rdFav').addEventListener('click', function () { toggleFav(rdN); toast(isFav(rdN) ? 'اتحفظت' : 'اتشالت من المحفوظات'); });
  if ($('#rdCopy')) $('#rdCopy').addEventListener('click', function () {
    loadSurah(rdN).then(function (s) {
      var txt = 'سورة ' + s.name + '\n\n' + s.ayahs.map(function (t, i) { return t + ' (' + (i + 1) + ')'; }).join(' ');
      copy(txt, 'اتنسخت السورة');
    });
  });
  if ($('#rdShare')) $('#rdShare').addEventListener('click', function () {
    loadSurah(rdN).then(function (s) {
      var txt = 'سورة ' + s.name + '\n\n' + s.ayahs.slice(0, 5).join(' ') + ' …\n\nمن «أثر عامر» — ' + location.href;
      if (navigator.share) navigator.share({ title: 'سورة ' + s.name, text: txt }).catch(function () {});
      else copy(txt, 'اتنسخ النص');
    });
  });
  if ($('#rdPrev')) $('#rdPrev').addEventListener('click', function () { location.hash = '#reader/' + Math.max(1, rdN - 1); });
  if ($('#rdNext')) $('#rdNext').addEventListener('click', function () { location.hash = '#reader/' + Math.min(114, rdN + 1); });
  if ($('#rdSettings')) $('#rdSettings').addEventListener('click', function () {
    openSheet('إعدادات القراءة', [
      { t: 'تكبير الخط', d: 'أ +', f: function () { rdSize = Math.min(2.4, rdSize + 0.12); store.set('qsize', rdSize); $('#rdAyahs').style.fontSize = rdSize + 'rem'; } },
      { t: 'تصغير الخط', d: 'أ −', f: function () { rdSize = Math.max(1.1, rdSize - 0.12); store.set('qsize', rdSize); $('#rdAyahs').style.fontSize = rdSize + 'rem'; } },
      { t: 'انتقل إلى آية', d: 'اكتب رقم الآية', f: function () {
          var v = prompt('رقم الآية؟'); if (!v) return;
          var el = document.querySelector('.ayah[data-a="' + (parseInt(v, 10) || 1) + '"]');
          if (el) { el.classList.add('hl'); el.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
        } }
    ]);
  });
  if ($('#qSearch')) $('#qSearch').addEventListener('input', function (e) { qQuery = e.target.value; renderSurahs(); });
  $$('#qFilters .chip').forEach(function (c) {
    c.addEventListener('click', function () {
      $$('#qFilters .chip').forEach(function (x) { x.classList.remove('on'); });
      c.classList.add('on'); qFilter = c.getAttribute('data-f'); renderSurahs();
    });
  });
  if ($('#khResume')) $('#khResume').addEventListener('click', function () {
    var k = khatma();
    if (k.last) location.hash = '#reader/' + k.last.n; else location.hash = '#reader/1';
  });
  if ($('#khNew')) $('#khNew').addEventListener('click', function () {
    if (!confirm('تبدأ ختمة جديدة من الأول؟')) return;
    store.set('khatma', { read: {}, last: null }); renderKhatma(); renderSurahs(); toast('ختمة جديدة — بالتوفيق');
  });

  function copy(txt, okMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(function () { toast(okMsg || 'اتنسخ'); }).catch(function () { fallbackCopy(txt, okMsg); });
    } else fallbackCopy(txt, okMsg);
  }
  function fallbackCopy(txt, okMsg) {
    var ta = document.createElement('textarea'); ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); toast(okMsg || 'اتنسخ'); } catch (e) { toast('مش قادر أنسخ'); }
    document.body.removeChild(ta);
  }

  /* ---------------- recitation (Mishary Alafasy) ---------------- */
  var AU_BASE = 'https://everyayah.com/data/Alafasy_128kbps/';
  var FULL_BASE = 'https://server8.mp3quran.net/afs/';
  var AUDIO_CACHE_NAME = 'athar-amer-audio-v2';
  var AU = { n: 1, a: 1, mode: null, repeat: false, speed: 1, playing: false, count: 0 };
  var player = document.getElementById('player');

  function auUrl(n, a) { return AU_BASE + pad(n, 3) + pad(a, 3) + '.mp3'; }
  function fullUrl(n) { return FULL_BASE + pad(n, 3) + '.mp3'; }
  function mmss(t) { if (!isFinite(t)) return '٠:٠٠'; var m = Math.floor(t / 60), sec = Math.floor(t % 60); return toAr(m) + ':' + (sec < 10 ? '٠' : '') + toAr(sec); }
  function auState(msg, isErr) {
    var el = $('#auState'); if (!el) return;
    el.textContent = msg; el.classList.toggle('err', !!isErr);
  }
  function auHighlight(a, scroll) {
    $$('#rdAyahs .ayah').forEach(function (el) { el.classList.toggle('play', +el.getAttribute('data-a') === a); });
    if (scroll) {
      var el = document.querySelector('#rdAyahs .ayah[data-a="' + a + '"]');
      if (el) { var r = el.getBoundingClientRect(); if (r.top < 120 || r.bottom > window.innerHeight - 120) el.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
    }
  }
  function auErr(err) {
    if (err && err.name === 'NotAllowedError') auState('اضغط زر التشغيل مرة تانية');
    else if (!navigator.onLine) auState('مفيش إنترنت. السور اللي سمعتها قبل كده بس هي اللي هتشتغل.', true);
    else auState('مش قادر أجيب التلاوة — المصدر مش متاح دلوقتي. باقي الموقع شغال عادي.', true);
  }
  function auPlay(n, a, mode) {
    if (!player) return;
    AU.n = n; AU.a = a; AU.mode = mode || 'ayah';
    player.playbackRate = AU.speed;
    var prog = $('#auProg');
    if (AU.mode === 'full') {
      player.src = fullUrl(n);
      $$('#rdAyahs .ayah').forEach(function (el) { el.classList.remove('play'); });
      if (prog) { prog.style.display = 'block'; prog.querySelector('i').style.width = '0'; }
      auState('بيحمّل السورة كاملة…');
      var pf = player.play(); if (pf && pf.catch) pf.catch(auErr);
      return;
    }
    if (prog) prog.style.display = 'none';
    player.src = auUrl(n, a);
    auState('بيحمّل الآية ' + toAr(a) + '…');
    var pr = player.play();
    if (pr && pr.catch) pr.catch(auErr);
    auHighlight(a, true);
  }
  function auStop(msg) {
    if (!player) return;
    try { player.pause(); player.removeAttribute('src'); player.load(); } catch (e) {}
    AU.playing = false; AU.mode = null;
    $$('#rdAyahs .ayah').forEach(function (el) { el.classList.remove('play'); });
    if (msg !== false) auState('متوقف');
  }
  function auPlayBtnLabel() { var b = $('#auPlay'); if (b) b.textContent = AU.playing ? '⏸' : '▶'; }

  if (player) {
    player.addEventListener('playing', function () { AU.playing = true; auPlayBtnLabel();
      auState(AU.mode === 'full' ? 'السورة كاملة — العفاسي' : 'بيتلا ' + toAr(AU.a) + ' — العفاسي'); });
    player.addEventListener('timeupdate', function () {
      if (AU.mode !== 'full') return;
      var d = player.duration, t = player.currentTime;
      var prog = $('#auProg');
      if (prog && d) prog.querySelector('i').style.width = Math.round(t / d * 100) + '%';
      if (d) auState(mmss(t) + ' / ' + mmss(d) + ' — السورة كاملة');
    });
    player.addEventListener('pause', function () { AU.playing = false; auPlayBtnLabel(); });
    player.addEventListener('ended', function () {
      if (AU.repeat) { auPlay(AU.n, AU.a, AU.mode); return; }
      if (AU.mode === 'surah' && AU.a < AU.count) { auPlay(AU.n, AU.a + 1, 'surah'); return; }
      AU.playing = false; auPlayBtnLabel(); auState('خلصت السورة ✓');
    });
    player.addEventListener('error', function () {
      if (!navigator.onLine) auState('مفيش إنترنت. السور اللي سمعتها قبل كده بس هي اللي هتشتغل.', true);
      else auState('مش قادر أجيب التلاوة — يمكن المصدر مش متاح. باقي الموقع شغال عادي.', true);
    });
  }
  if ($('#auPlay')) $('#auPlay').addEventListener('click', function () {
    if (AU.playing) { player.pause(); return; }
    auPlay(AU.n, AU.a, AU.mode || 'ayah');
  });
  if ($('#auSurah')) $('#auSurah').addEventListener('click', function () { auPlay(rdN, 1, 'full'); });
  if ($('#auAyah')) $('#auAyah').addEventListener('click', function () { auPlay(rdN, AU.a || 1, 'ayah'); });
  if ($('#auNext')) $('#auNext').addEventListener('click', function () {
    var nxt = Math.min(AU.count || 1, AU.a + 1); auPlay(AU.n, nxt, AU.mode || 'ayah');
  });
  if ($('#auPrev')) $('#auPrev').addEventListener('click', function () {
    var prv = Math.max(1, AU.a - 1); auPlay(AU.n, prv, AU.mode || 'ayah');
  });
  if ($('#auSpeed')) $('#auSpeed').addEventListener('click', function () {
    var opts = [1, 1.25, 1.5, 0.75];
    AU.speed = opts[(opts.indexOf(AU.speed) + 1) % opts.length];
    player.playbackRate = AU.speed;
    $('#auSpeed').textContent = (AU.speed === 1 ? '١' : toAr(String(AU.speed).replace('.', '٫'))) + '×';
    toast('السرعة: ' + $('#auSpeed').textContent);
  });
  if ($('#auSave')) $('#auSave').addEventListener('click', function () {
    if (!('caches' in window)) { toast('المتصفح مش بيدعم التخزين'); return; }
    var n = rdN, url = fullUrl(n);
    var bar = $('#auSaveBar'), fill = bar ? bar.querySelector('i') : null;
    if (bar) { bar.style.display = 'block'; if (fill) fill.style.width = '0'; }
    $('#auSave').disabled = true; $('#auSave').textContent = 'بنزّل…';
    caches.open(AUDIO_CACHE_NAME).then(function (cache) {
      return cache.match(url).then(function (hit) {
        if (hit) return 'done';
        return fetch(url, { mode: 'cors' }).then(function (res) {
          if (!res.ok) throw new Error('bad ' + res.status);
          var total = +res.headers.get('content-length') || 0;
          var reader = (res.body && res.body.getReader) ? res.body.getReader() : null;
          if (!reader) return cache.add(url).then(function () { return 'done'; });
          var chunks = [], got = 0;
          function pump() {
            return reader.read().then(function (r) {
              if (r.done) {
                var blob = new Blob(chunks, { type: 'audio/mpeg' });
                return cache.put(url, new Response(blob, { headers: { 'Content-Type': 'audio/mpeg', 'Content-Length': String(blob.size) } })).then(function () { return 'done'; });
              }
              chunks.push(r.value); got += r.value.length;
              if (total) {
                if (fill) fill.style.width = Math.round(got / total * 100) + '%';
                $('#auSave').textContent = toAr(Math.round(got / total * 100)) + '٪';
              }
              return pump();
            });
          }
          return pump();
        });
      });
    }).then(function () {
      $('#auSave').disabled = false; $('#auSave').textContent = 'تحميل السورة';
      auState('السورة اتحفظت أوفلاين ✓'); toast('السورة كاملة جاهزة أوفلاين');
      if (bar) setTimeout(function () { bar.style.display = 'none'; }, 1400);
    }).catch(function () {
      $('#auSave').disabled = false; $('#auSave').textContent = 'تحميل السورة';
      if (bar) bar.style.display = 'none';
      toast(navigator.onLine ? 'مش قادر أحفظ السورة — جرّب تاني' : 'محتاج إنترنت عشان تحمّل السورة');
    });
  });
  document.addEventListener('click', function (e) {
    var ay = e.target.closest('#rdAyahs .ayah');
    if (ay && !e.target.closest('.no')) {
      var a = +ay.getAttribute('data-a');
      auPlay(rdN, a, 'ayah');
    }
  });

  /* ---------------- adhkar ---------------- */
  var ADH = null, adhCat = null;
  function adhState() {
    var d = todayKey(), s = store.get('adh', { d: d, c: {} });
    if (s.d !== d) { s = { d: d, c: {} }; store.set('adh', s); }
    return s;
  }
  function renderAdhkar() {
    if (!ADH) {
      getJSON('assets/data/adhkar.json').then(function (d) {
        ADH = d; adhCat = adhCat || d.cats[0].id; renderAdhkar();
      }).catch(function (e) { $('#adhList').innerHTML = fail('الأذكار. ' + e.message); });
      return;
    }
    var chips = ADH.cats.map(function (c) {
      return '<button class="chip' + (c.id === adhCat ? ' on' : '') + '" data-cat="' + c.id + '">' + esc(c.title.replace(/^أذكار\s*/, '').replace(/^ال/, '')) + '</button>';
    }).join('');
    $('#adhCats').innerHTML = chips;
    var cat = ADH.cats.filter(function (c) { return c.id === adhCat; })[0] || ADH.cats[0];
    var st = adhState();
    var done = 0;
    var html = cat.items.map(function (it, i) {
      var id = cat.id + ':' + i;
      var c = st.c[id] || 0, isDone = c >= it.r;
      if (isDone) done++;
      return '<div class="dh' + (isDone ? ' done' : '') + '" data-item="' + id + '">' +
        '<div class="txt">' + esc(it.t) + '</div>' +
        '<div class="meta"><span class="ref">' + esc(cat.ref) + '</span>' +
        '<span class="cnt"><b>' + toAr(c) + ' من ' + toAr(it.r) + '</b>' +
        '<button class="tap" data-tap="' + id + '" data-max="' + it.r + '" aria-label="عدّ">✓</button></span></div></div>';
    }).join('');
    $('#adhList').innerHTML = html;
    var pct = Math.round((done / cat.items.length) * 100);
    $('#adhBar').style.width = pct + '%';
    $('#adhPct').textContent = toAr(pct) + '٪';
  }
  document.addEventListener('click', function (e) {
    var c = e.target.closest('[data-cat]');
    if (c) { adhCat = c.getAttribute('data-cat'); renderAdhkar(); return; }
    var t = e.target.closest('[data-tap]');
    if (t) {
      var id = t.getAttribute('data-tap'), max = +t.getAttribute('data-max') || 1;
      var st = adhState();
      st.c[id] = Math.min(max, (st.c[id] || 0) + 1);
      store.set('adh', st); buzz(10);
      if (st.c[id] >= max) toast('تم ✓');
      renderAdhkar();
    }
  });

  /* ---------------- dua ---------------- */
  var DUA = null, duaCat = 'amer';
  var AMER = {
    id: 'amer', title: 'دعاء لعامر', ref: 'صيغ دعاء مأثورة عامة + دعاء خاص له',
    items: [
      { t: 'اللهم اجعل هذا العمل في ميزان حسنات عامر، واجعله صدقة جارية له ينتفع بها ما دام في الأرض من يذكر الله.', r: 1 },
      { t: 'اللهم بارك لعامر في عمره وعمله وعلمه، واجعل أيامه كلها في طاعتك، ووفقه لما تحب وترضى.', r: 1 },
      { t: 'اللهم إن كان عامر حياً فاحفظه بعينك التي لا تنام، وإن قبضته فاجعل قبره روضة من رياض الجنة واجعل هذا الأثر شفيعاً له.', r: 1 },
      { t: 'اللهم اجعل كل آية يقرأها هنا نوراً له، وكل تسبيحة حسنة في ميزانه، وكل دعاء يخرج من قلب أحدهم رحمة تنزل عليه.', r: 1 },
      { t: 'اللهم اغفر لعامر وارحمه، وعافه واعفُ عنه، وأكرم نُزُله، ووسّع مُدخله، واجعل الجنة مثواه.', r: 1 },
      { t: 'اللهم أبدله داراً خيراً من داره، وأهلاً خيراً من أهله، وأدخله الجنة، وأعذه من عذاب القبر ومن عذاب النار.', r: 1 },
      { t: 'اللهم اجعل عامر من أهل القرآن الذين هم أهل الله وخاصته، واحشره مع النبيين والصديقين والشهداء والصالحين.', r: 1 },
      { t: 'اللهم لا تحرم عامر أجر ما نقرأه هنا، واجعلنا وإياه من عبادك الصالحين.', r: 1 }
    ]
  };
  function renderDua() {
    if (!DUA) {
      getJSON('assets/data/dua.json').then(function (d) { DUA = d; renderDua(); })
        .catch(function (e) { $('#duaList').innerHTML = fail('الأدعية. ' + e.message); });
      return;
    }
    var cats = [AMER].concat(DUA.cats);
    $('#duaCats').innerHTML = cats.map(function (c) {
      return '<button class="chip' + (c.id === duaCat ? ' on' : '') + '" data-dcat="' + c.id + '">' + esc(c.title) + '</button>';
    }).join('');
    var cat = cats.filter(function (c) { return c.id === duaCat; })[0] || cats[0];
    $('#duaList').innerHTML = cat.items.map(function (it, i) {
      return '<div class="dh" data-dua="' + i + '"><div class="txt">' + esc(it.t) + '</div>' +
        '<div class="meta"><span class="ref">' + esc(cat.ref) + '</span><span class="cnt">' +
        '<button class="tap" data-copy="' + i + '" aria-label="نسخ">⧉</button></span></div></div>';
    }).join('');
  }
  document.addEventListener('click', function (e) {
    var c = e.target.closest('[data-dcat]');
    if (c) { duaCat = c.getAttribute('data-dcat'); renderDua(); return; }
    var cp = e.target.closest('[data-copy]');
    if (cp) {
      var cats = [AMER].concat(DUA ? DUA.cats : []);
      var cat = cats.filter(function (x) { return x.id === duaCat; })[0];
      var it = cat.items[+cp.getAttribute('data-copy')];
      if (it) copy(it.t, 'اتنسخ الدعاء');
    }
  });

  /* ---------------- tasbih ---------------- */
  var PRESETS = [
    { l: 'سبحان الله', t: 'سُبْحَانَ اللَّه' },
    { l: 'الحمد لله', t: 'الْحَمْدُ لِلَّه' },
    { l: 'الله أكبر', t: 'اللَّهُ أَكْبَر' },
    { l: 'لا إله إلا الله', t: 'لَا إِلَهَ إِلَّا اللَّه' },
    { l: 'أستغفر الله', t: 'أَسْتَغْفِرُ اللَّه' },
    { l: 'لا حول ولا قوة إلا بالله', t: 'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّه' },
    { l: 'الصلاة على النبي', t: 'اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَى نَبِيِّنَا مُحَمَّد' },
    { l: 'سبحان الله وبحمده', t: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ' }
  ];
  function tasState() {
    var d = todayKey(), s = store.get('tas', { i: 0, c: 0, t: 33, total: 0, day: d, today: 0 });
    if (s.day !== d) { s.day = d; s.today = 0; s.c = 0; }
    return s;
  }
  function renderTasbih() {
    var s = tasState();
    $('#tasChips').innerHTML = PRESETS.map(function (p, i) {
      return '<button class="chip' + (i === s.i ? ' on' : '') + '" data-dh="' + i + '">' + esc(p.l) + '</button>';
    }).join('');
    $('#tasDhikr').textContent = PRESETS[s.i].t;
    $('#tasCount').textContent = toAr(s.c);
    $('#tasOf').textContent = s.t ? ('من ' + toAr(s.t)) : 'بلا حد';
    $('#tasToday').textContent = toAr(s.today);
    $('#tasTotal').textContent = toAr(s.total);
    var max = s.t || 33, beads = '';
    for (var i = 0; i < Math.min(max, 40); i++) beads += '<i class="' + (i < (s.c % (max + 1)) ? 'on' : '') + '"></i>';
    $('#tasBeads').innerHTML = beads;
    $$('#tasTargets .chip').forEach(function (c) { c.classList.toggle('on', +c.getAttribute('data-t') === s.t); });
  }
  if ($('#tasTap')) $('#tasTap').addEventListener('click', function () {
    var s = tasState();
    s.c++; s.today++; s.total++;
    if (s.t && s.c >= s.t) { buzz([30, 40, 30]); toast('تم الورد ✓'); s.c = 0; }
    else buzz(10);
    store.set('tas', s); renderTasbih();
  });
  document.addEventListener('click', function (e) {
    var d = e.target.closest('[data-dh]');
    if (d) { var s = tasState(); s.i = +d.getAttribute('data-dh'); s.c = 0; store.set('tas', s); renderTasbih(); return; }
    var t = e.target.closest('#tasTargets .chip');
    if (t) { var s2 = tasState(); s2.t = +t.getAttribute('data-t'); store.set('tas', s2); renderTasbih(); }
  });
  if ($('#tasReset')) $('#tasReset').addEventListener('click', function () {
    if (!confirm('تصفير عداد التسبيح؟ الإجمالي الكلي مش هيتأثر.')) return;
    var s = tasState(); s.c = 0; store.set('tas', s); renderTasbih(); toast('اتصفّر');
  });

  /* ---------------- seerah ---------------- */
  var SEERAH = null;
  function renderSeerah() {
    if (SEERAH) return;
    getJSON('assets/data/seerah.json').then(function (d) {
      SEERAH = d;
      $('#seerahList').innerHTML = d.map(function (s) {
        return '<div class="tl-i"><div class="yr">' + esc(s.yr) + '</div><h3>' + esc(s.t) + '</h3><p>' + esc(s.d) + '</p></div>';
      }).join('');
    }).catch(function (e) { $('#seerahList').innerHTML = fail('السيرة. ' + e.message); });
  }

  /* ---------------- sheet / menu ---------------- */
  function openSheet(title, opts) {
    $('#sheetTitle').textContent = title;
    $('#sheetBody').innerHTML = opts.map(function (o, i) {
      return '<button class="opt" data-opt="' + i + '"><span style="flex:1"><b>' + esc(o.t) + '</b>' + (o.d ? '<small>' + esc(o.d) + '</small>' : '') + '</span><span class="faint">›</span></button>';
    }).join('');
    $$('#sheetBody .opt').forEach(function (b, i) {
      b.addEventListener('click', function () { closeSheet(); opts[i].f(); });
    });
    $('#sheet').classList.add('on'); $('#sheetBg').classList.add('on');
  }
  function closeSheet() { $('#sheet').classList.remove('on'); $('#sheetBg').classList.remove('on'); }
  $('#sheetBg').addEventListener('click', closeSheet);

  $('#menuBtn').addEventListener('click', function () {
    openSheet('المزيد', [
      { t: 'الدعاء', d: 'دعاء لعامر وأدعية مأثورة', f: function () { location.hash = '#dua'; } },
      { t: 'السيرة النبوية', d: '٢١ محطة', f: function () { location.hash = '#seerah'; } },
      { t: 'المصحف', d: '١١٤ سورة كاملة', f: function () { location.hash = '#quran'; } },
      { t: 'عن الموقع والتوثيق', d: 'المصادر والأوفلاين', f: function () { location.hash = '#about'; } },
      { t: 'التوثيق الكامل', d: 'صفحة مستقلة', f: function () { location.href = 'docs.html'; } }
    ]);
  });

  /* ---------------- city picker ---------------- */
  if ($('#phChange')) $('#phChange').addEventListener('click', function () {
    var opts = CITIES.map(function (c) {
      return { t: c.n + (c.r ? ' — ' + c.r : ''), d: c.lat.toFixed(2) + ', ' + c.lng.toFixed(2), f: function () { S.city = c; store.set('city', c); renderPrayer(); tickCountdown(); toast('اتغيّر الموقع: ' + c.n); } };
    });
    opts.push({ t: 'استخدم موقعي الحالي', d: 'يطلب إذن الموقع من المتصفح', f: function () { useGeo(); } });
    openSheet('مكان المواقيت', opts);
  });
  function useGeo() {
    if (!navigator.geolocation) { toast('جهازك مش بيدعم تحديد الموقع'); return; }
    toast('بجيب موقعك…');
    navigator.geolocation.getCurrentPosition(function (p) {
      var c = { n: 'موقعي', r: '', lat: p.coords.latitude, lng: p.coords.longitude };
      S.city = c; store.set('city', c); renderPrayer(); tickCountdown(); toast('اتحسبت على موقعك');
    }, function () { toast('مش قادر أجيب الموقع — اختار مدينة'); }, { timeout: 10000, maximumAge: 600000 });
  }

  /* ---------------- offline / SW ---------------- */
  var SW_OK = false;
  function registerSW() {
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('sw.js').then(function () { SW_OK = true; renderOfflineState(); })
      .catch(function () { SW_OK = false; });
  }
  function quranUrls() {
    var urls = [];
    for (var i = 1; i <= 114; i++) urls.push('assets/data/quran/' + pad(i, 3) + '.json');
    return urls;
  }
  function cachedCount() {
    if (!('caches' in window)) return Promise.resolve(0);
    return caches.open('athar-amer-v1').then(function (c) {
      return Promise.all(quranUrls().map(function (u) { return c.match(u).then(function (r) { return r ? 1 : 0; }); }));
    }).then(function (a) { return a.reduce(function (x, y) { return x + y; }, 0); }).catch(function () { return 0; });
  }
  function renderOfflineState() {
    cachedCount().then(function (n) {
      var pct = Math.round((n / 114) * 100);
      var b = $('#offBadge'), bar = $('#offBar'), note = $('#offNote');
      if (b) b.textContent = n === 114 ? 'مكتمل ✓' : toAr(n) + ' / ١١٤ سورة';
      if (bar) bar.style.width = pct + '%';
      if (note) note.textContent = n === 114 ? 'المصحف كامل متاح بلا إنترنت على الجهاز ده.' :
        (n === 0 ? 'لسه ما اتحملش. اضغط الزر وتحمّله مرة واحدة.' : 'بيتحمّل في الخلفية — سيب الصفحة مفتوحة شوية.');
    });
  }
  function prefetchAll() {
    if (!('caches' in window)) { toast('المتصفح مش بيدعم التخزين'); return; }
    var urls = quranUrls(), i = 0, done = 0;
    var btn = $('#offBtn'); if (btn) { btn.disabled = true; btn.textContent = 'بيتحمّل…'; }
    caches.open('athar-amer-v1').then(function (cache) {
      function step() {
        if (i >= urls.length) {
          if (btn) { btn.disabled = false; btn.textContent = 'تحميل المصحف كامل الآن'; }
          toast('المصحف كامل بقى أوفلاين ✓'); renderOfflineState(); return;
        }
        var batch = urls.slice(i, i + 6); i += 6;
        Promise.all(batch.map(function (u) {
          return cache.match(u).then(function (hit) { return hit ? null : cache.add(u).catch(function () {}); });
        })).then(function () {
          done += batch.length;
          if (btn) btn.textContent = 'بيتحمّل… ' + toAr(Math.min(done, 114)) + ' / ١١٤';
          renderOfflineState();
          setTimeout(step, 120);
        });
      }
      step();
    });
  }
  if ($('#offBtn')) $('#offBtn').addEventListener('click', prefetchAll);

  /* ---------------- install ---------------- */
  var deferred = null;
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault(); deferred = e;
    var c = $('#installCard'); if (c) c.classList.remove('hidden');
  });
  function doInstall() {
    if (deferred) { deferred.prompt(); deferred = null; return; }
    var isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
    openSheet('تثبيت التطبيق', [{
      t: isIOS ? 'من سفاري: زر المشاركة ⤴ ثم «إضافة إلى الشاشة الرئيسية»' : 'من قائمة المتصفح ⋮ اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية»',
      d: 'بعد التثبيت يفتح كتطبيق مستقل ويشتغل بلا إنترنت', f: function () {}
    }]);
  }
  ['#installBtn', '#installBtn2'].forEach(function (s) { var b = $(s); if (b) b.addEventListener('click', doInstall); });
  window.addEventListener('appinstalled', function () { var c = $('#installCard'); if (c) c.classList.add('hidden'); toast('اتثبّت ✓'); });

  /* ---------------- dua ribbon rotation ---------------- */
  var RIBBONS = [
    'اللهم اجعل هذا العمل في ميزان حسنات عامر',
    'اللهم اجعل أثر عامر باقياً بعد رحيله',
    'اللهم تقبّل من عامر واغفر له وارحمه',
    'اللهم اجعل كل حرف هنا حسنة في ميزانه',
    'اللهم اجعل هذا صدقة جارية لعامر',
    'اللهم اجعل القرآن رفيقاً لعامر في قبره'
  ];
  var ri = 0;
  setInterval(function () {
    var els = $$('.dua-ribbon');
    if (!els.length) return;
    ri = (ri + 1) % RIBBONS.length;
    els.forEach(function (el, k) { el.textContent = RIBBONS[(ri + k) % RIBBONS.length]; });
  }, 9000);

  /* ---------------- daily dhikr ---------------- */
  function renderDayDhikr() {
    if (!ADH) {
      getJSON('assets/data/adhkar.json').then(function (d) { ADH = d; renderDayDhikr(); }).catch(function () {});
      return;
    }
    var all = [];
    ADH.cats.forEach(function (c) { c.items.forEach(function (it) { all.push({ t: it.t, r: c.ref }); }); });
    var day = Math.floor(Date.now() / 864e5);
    var pick = all[day % all.length];
    var a = $('#dayDhikr'); if (a) a.textContent = pick.t;
    var b = $('#dayDhikrRef'); if (b) b.textContent = pick.r;
  }

  /* ---------------- live clock + day rollover ---------------- */
  var lastDayKey = todayKey();
  function clockTime(d) {
    try { return new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false, timeZone: TZ }).format(d); }
    catch (e) { return pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds()); }
  }
  function dayName(d) {
    try { return new Intl.DateTimeFormat('ar-EG', { weekday: 'long', timeZone: TZ }).format(d); } catch (e) { return ''; }
  }
  function tickClock() {
    var now = new Date();
    var el = $('#clkTime'); if (!el) return;
    el.textContent = clockTime(now);
    var dk = todayKey(now);
    if (dk !== lastDayKey) { lastDayKey = dk; onNewDay(); }
    var cd = $('#clkDay'); if (cd) cd.textContent = dayName(now) + ' · ' + new Intl.DateTimeFormat('ar-EG', { day: 'numeric', month: 'long', year: 'numeric', timeZone: TZ }).format(now);
    var hb = $('#clkBadge'); if (hb) hb.textContent = hijri(now);
    var t = prayerTimesFor(now), np = nextPrayer();
    $('#clkPrayers').innerHTML = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].map(function (k) {
      return '<div class="p' + (k === np.key ? ' next' : '') + '"><b>' + P_NAMES[k] + '</b><span>' + hhmm(t[k]) + '</span></div>';
    }).join('');
    var diff = Math.max(0, np.at - now), h = Math.floor(diff / 36e5), m = Math.floor((diff % 36e5) / 6e4), s = Math.floor((diff % 6e4) / 1000);
    $('#clkNext').textContent = 'باقي ' + (h > 0 ? toAr(h) + ' س ' : '') + toAr(pad(m)) + ' د ' + toAr(pad(s)) + ' ث على ' + P_NAMES[np.key];
    try {
      var q = adhan.Qibla(new adhan.Coordinates(S.city.lat, S.city.lng));
      $('#clkQibla').textContent = 'القبلة ' + toAr(q.toFixed(0)) + '°';
    } catch (e) {}
  }
  function onNewDay() {
    var ht = $('#hijriTop'); if (ht) ht.textContent = hijri();
    renderDayDhikr();
    renderPrayer();
    renderKhatma();
    renderTasbih();
    if ($('#screen-adhkar').classList.contains('on')) renderAdhkar();
  }

  /* ---------------- boot ---------------- */
  function boot() {
    var ht = $('#hijriTop'); if (ht) ht.textContent = hijri();
    var sp = $('#splash');
    if (sp) { setTimeout(function () { sp.classList.add('hide'); setTimeout(function () { sp.remove(); }, 700); }, 1100); sp.addEventListener('click', function () { sp.classList.add('hide'); }); }
    var ab = $('#abVer'); if (ab) ab.textContent = VERSION;
    loadIndex().then(function () { renderKhatma(); renderSurahs(); }).catch(function () {});
    renderDayDhikr();
    renderPrayer(); tickCountdown(); tickClock();
    setInterval(tickCountdown, 1000);
    setInterval(tickClock, 1000);
    setInterval(markNow, 60000);
    renderTasbih();
    registerSW();
    route();
    // prefetch in background after idle
    setTimeout(function () { if ('caches' in window) prefetchAll(); }, 6000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
