/* أذكار المسلم — الشاشات الجديدة: القرآن، المسبحة، مواقيت الصلاة.
   ملف مستقل؛ site.js بينده AdhkarExtras.render(route, el) لما المسار يبقى واحد منهم.
   الشاشة الأولى (index) مابتتلمسش: الشاشات دي بتترسم في <main id="extra"> لوحدها. */
(function () {
    'use strict';

    var AR = '٠١٢٣٤٥٦٧٨٩';
    function ar(v) { return String(v).replace(/[0-9]/g, function (d) { return AR[+d]; }); }
    function esc(s) {
        return String(s).replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    }
    function lsGet(k, d) {
        try { var v = window.localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; }
    }
    function lsSet(k, v) { try { window.localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

    var BACK = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
    var BOOK = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 016.5 3H19v15H6.5A2.5 2.5 0 004 20.5z"/><path d="M8 7h7M8 11h5"/></svg>';

    var state = {
        route: '/', el: null,
        scrollT: null, timer: null, wired: false
    };

    /* ================= المسبحة ================= */

    var TASBEEH = [
        'سُبْحَانَ اللَّهِ',
        'الْحَمْدُ لِلَّهِ',
        'اللَّهُ أَكْبَرُ',
        'لَا إِلَٰهَ إِلَّا اللَّهُ',
        'أَسْتَغْفِرُ اللَّهَ',
        'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ',
        'اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ'
    ];
    var GOALS = [33, 99, 100];
    var TAS_KEY = 'adhkar.tasbih';

    function tasState() {
        var s = lsGet(TAS_KEY, null);
        if (!s || typeof s !== 'object') s = {};
        if (typeof s.i !== 'number' || !TASBEEH[s.i]) s.i = 0;
        if (typeof s.c !== 'number' || s.c < 0) s.c = 0;
        if (GOALS.indexOf(s.g) === -1) s.g = 33;
        if (typeof s.total !== 'number') s.total = 0;
        var day = new Date().toISOString().slice(0, 10);
        if (s.day !== day) { s.day = day; s.total = 0; }
        return s;
    }
    function tasSave(s) { lsSet(TAS_KEY, s); }

    var tasSound = null;
    function tasBeep(done) {
        try { if (window.localStorage.getItem('adhkar.sound') === 'off') return; } catch (e) {}
        try {
            if (!tasSound) tasSound = new Audio(done ? 'done.wav' : 'tap.wav');
            tasSound.currentTime = 0;
            var p = tasSound.play();
            if (p && p.catch) p.catch(function () {});
        } catch (e) {}
    }

    function tasbihView() {
        var s = tasState();
        var circ = 2 * Math.PI * 45;
        var html = '<div class="vhead"><h2>المسبحة</h2><span class="vmeta">اضغط في أي حتة في الدايرة</span></div>' +
            '<div class="tas-wrap">' +
            '<div class="tas-chips">';
        TASBEEH.forEach(function (t, i) {
            html += '<button type="button" class="chip' + (i === s.i ? ' on' : '') + '" data-tas="' + i + '">' + esc(t) + '</button>';
        });
        html += '</div>' +
            '<p class="tas-dhikr" id="tas-dhikr">' + esc(TASBEEH[s.i]) + '</p>' +
            '<button class="tas-btn" type="button" id="tas-btn" aria-label="عدّ التسبيح">' +
            '<svg class="ring" viewBox="0 0 100 100" aria-hidden="true">' +
            '<circle class="trk" cx="50" cy="50" r="45"></circle>' +
            '<circle class="val" cx="50" cy="50" r="45" stroke-dasharray="' + circ.toFixed(1) + '" stroke-dashoffset="' + circ.toFixed(1) + '"></circle>' +
            '</svg>' +
            '<span class="tas-count" id="tas-count">0</span>' +
            '<span class="tas-sub" id="tas-sub">من ' + s.g + '</span>' +
            '</button>' +
            '<div class="tas-row"><span class="tas-goal">الهدف</span>';
        GOALS.forEach(function (g) {
            html += '<button type="button" class="chip' + (g === s.g ? ' on' : '') + '" data-goal="' + g + '">' + g + '</button>';
        });
        html += '</div>' +
            '<div class="tas-row"><button class="tas-reset" type="button" data-tas-act="reset">تصفير</button></div>' +
            '<p class="tas-total" id="tas-total"></p>' +
            '</div>';
        return html;
    }

    function paintTas(justDone) {
        var s = tasState();
        var el = state.el;
        if (!el) return;
        var count = el.querySelector('#tas-count');
        var sub = el.querySelector('#tas-sub');
        var total = el.querySelector('#tas-total');
        var btn = el.querySelector('#tas-btn');
        var ring = el.querySelector('.tas-btn svg.ring .val');
        var circ = 2 * Math.PI * 45;
        var shown = s.c > s.g ? s.g : s.c;
        if (count) count.textContent = s.c;
        if (sub) sub.textContent = 'من ' + s.g;
        if (total) total.textContent = s.total ? 'إجمالي النهاردة: ' + s.total + ' تسبيحة' : '';
        if (ring) ring.setAttribute('stroke-dashoffset', String(circ * (1 - shown / s.g)));
        if (btn) btn.classList.toggle('done', s.c >= s.g);
        if (justDone && navigator.vibrate) { try { navigator.vibrate([24, 60, 24]); } catch (e) {} }
    }

    function tasTap() {
        var s = tasState();
        s.c += 1;
        s.total += 1;
        tasSave(s);
        var done = s.c === s.g;
        tasBeep(done);
        if (!done && navigator.vibrate) { try { navigator.vibrate(9); } catch (e) {} }
        paintTas(done);
    }

    /* ================= مواقيت الصلاة ================= */

    var CITY = { name: 'الإسكندرية', lat: 31.2001, lon: 29.9187, tz: 'Africa/Cairo', method: 5 };
    var PRAY_KEY = 'adhkar.prayer.v1';
    var PRAYERS = [
        ['fajr', 'الفجر'],
        ['dhuhr', 'الظهر'],
        ['asr', 'العصر'],
        ['maghrib', 'المغرب'],
        ['isha', 'العشاء']
    ];
    var pray = { cache: null, error: null, loading: false };

    function cairoNow() {
        var now = new Date();
        var parts;
        try {
            parts = new Intl.DateTimeFormat('en-GB', {
                timeZone: CITY.tz, year: 'numeric', month: '2-digit', day: '2-digit',
                hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false
            }).formatToParts(now);
        } catch (e) {
            return { y: now.getFullYear(), m: now.getMonth() + 1, d: now.getDate(), secs: now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds() };
        }
        var o = {};
        parts.forEach(function (p) { o[p.type] = p.value; });
        var hh = parseInt(o.hour, 10) % 24;
        return {
            y: parseInt(o.year, 10), m: parseInt(o.month, 10), d: parseInt(o.day, 10),
            secs: hh * 3600 + parseInt(o.minute, 10) * 60 + parseInt(o.second, 10)
        };
    }

    function hhmm(t) {
        var m = String(t).match(/(\d{1,2}):(\d{2})/);
        return m ? (parseInt(m[1], 10) * 60 + parseInt(m[2], 10)) : null;
    }
    function fmt12(minutes) {
        if (minutes == null) return '—';
        var h = Math.floor(minutes / 60) % 24, m = minutes % 60;
        var suffix = h < 12 ? 'ص' : 'م';
        var h12 = h % 12; if (h12 === 0) h12 = 12;
        return h12 + ':' + (m < 10 ? '0' + m : m) + ' ' + suffix;
    }
    function pad2(n) { return n < 10 ? '0' + n : String(n); }

    function monthUrl(y, m) {
        return 'https://api.aladhan.com/v1/calendar/' + y + '/' + m +
            '?latitude=' + CITY.lat + '&longitude=' + CITY.lon +
            '&method=' + CITY.method + '&timezonestring=' + encodeURIComponent(CITY.tz);
    }

    function readPrayCache() {
        var c = lsGet(PRAY_KEY, null);
        if (c && c.y && c.m && c.days) return c;
        return null;
    }

    function fetchMonth(y, m, done) {
        pray.loading = true;
        var xhr = new XMLHttpRequest();
        xhr.open('GET', monthUrl(y, m), true);
        xhr.timeout = 12000;
        xhr.onload = function () {
            pray.loading = false;
            var j = null;
            try { j = JSON.parse(xhr.responseText); } catch (e) { j = null; }
            if (!j || !j.data || !j.data.length) { pray.error = 'تعذّر تحميل المواقيت'; return done(null); }
            var days = {};
            j.data.forEach(function (row) {
                var g = row.date && row.date.gregorian ? row.date.gregorian.date : '';
                var dd = parseInt(String(g).split('-')[0], 10);
                if (!dd) return;
                var t = row.timings || {};
                days[dd] = {
                    fajr: hhmm(t.Fajr), sunrise: hhmm(t.Sunrise), dhuhr: hhmm(t.Dhuhr),
                    asr: hhmm(t.Asr), maghrib: hhmm(t.Maghrib), isha: hhmm(t.Isha),
                    hijri: row.date && row.date.hijri ? row.date.hijri.day + ' ' + row.date.hijri.month.ar + ' ' + row.date.hijri.year : ''
                };
            });
            var c = { y: y, m: m, days: days, at: Date.now() };
            lsSet(PRAY_KEY, c);
            pray.error = null;
            done(c);
        };
        xhr.onerror = xhr.ontimeout = function () {
            pray.loading = false;
            pray.error = 'مفيش اتصال بالإنترنت';
            done(null);
        };
        xhr.send();
    }

    function dayOf(cache, y, m, d) {
        if (!cache || cache.y !== y || cache.m !== m) return null;
        return cache.days[d] || null;
    }

    function nextPrayer(cache, now) {
        var today = dayOf(cache, now.y, now.m, now.d);
        if (!today) return null;
        for (var i = 0; i < PRAYERS.length; i++) {
            var t = today[PRAYERS[i][0]];
            if (t != null && t * 60 > now.secs) {
                return { key: PRAYERS[i][0], name: PRAYERS[i][1], at: t, left: t * 60 - now.secs, tomorrow: false };
            }
        }
        var tomorrow = now.d + 1;
        var td = dayOf(cache, now.y, now.m, tomorrow);
        if (!td) {
            var nextMonth = new Date(Date.UTC(now.y, now.m, 1));
            td = dayOf(cache, nextMonth.getUTCFullYear(), nextMonth.getUTCMonth() + 1, 1);
        }
        var fajr = td ? td.fajr : today.fajr;
        return { key: 'fajr', name: 'الفجر', at: fajr, left: (fajr + 1440) * 60 - now.secs, tomorrow: true };
    }

    function countdown(secs) {
        if (secs == null || secs < 0) secs = 0;
        var h = Math.floor(secs / 3600), m = Math.floor((secs % 3600) / 60), s = secs % 60;
        if (h > 0) return h + ':' + pad2(m) + ':' + pad2(s);
        return m + ':' + pad2(s);
    }

    function prayerShell() {
        return '<div class="vhead"><h2>مواقيت الصلاة</h2><span class="vmeta">' + esc(CITY.name) + '</span></div>' +
            '<div id="pray-body"><div class="qloading">جارٍ تحميل المواقيت…</div></div>';
    }

    function renderPrayerBody() {
        var body = state.el && state.el.querySelector('#pray-body');
        if (!body) return;
        var cache = pray.cache || readPrayCache();
        var now = cairoNow();
        var today = dayOf(cache, now.y, now.m, now.d);
        if (!today) {
            body.innerHTML = '<div class="qloading">' + (pray.loading ? 'جارٍ تحميل المواقيت…' : 'مش قادر أجيب مواقيت النهاردة') + '</div>' +
                '<div class="pray-meta" style="justify-content:center"><button type="button" data-pray="refresh">حاول تاني</button></div>';
            return;
        }
        var np = nextPrayer(cache, now);
        var html = '';
        if (np) {
            html += '<div class="pray-next">' +
                '<div class="k">' + (np.tomorrow ? 'الصلاة الجاية (بكرة)' : 'الصلاة الجاية') + '</div>' +
                '<div class="name">' + esc(np.name) + '</div>' +
                '<div class="time">' + fmt12(np.at) + '</div>' +
                '<div class="left">باقي <strong id="pray-left">' + countdown(np.left) + '</strong></div>' +
                '</div>';
        }
        html += '<div class="pray-list">';
        PRAYERS.forEach(function (p) {
            var t = today[p[0]];
            var isNow = np && np.key === p[0] && !np.tomorrow;
            var past = t != null && t * 60 <= now.secs && !isNow;
            html += '<div class="pray-row' + (isNow ? ' now' : '') + (past ? ' past' : '') + '">' +
                '<span class="dot"></span><span class="pn">' + p[1] + '</span>' +
                '<span class="pt">' + fmt12(t) + '</span></div>';
        });
        html += '</div>';
        html += '<p class="pray-sub">' +
            (today.hijri ? esc(today.hijri) + ' هـ' : '') +
            '<span class="sep">·</span>الشروق ' + fmt12(today.sunrise) +
            '</p>' +
            '<p class="pray-src">' + esc(CITY.name) + ' — توقيت القاهرة' +
            '<span class="sep">·</span><button type="button" data-pray="refresh">تحديث المواقيت</button></p>';
        if (pray.error && cache) {
            html += '<p class="pray-warn">' + esc(pray.error) + ' — المواقيت المعروضة محفوظة من آخر تحديث' +
                (cache.at ? ' (' + esc(new Date(cache.at).toLocaleString('ar-EG', { timeZone: CITY.tz })) + ')' : '') + '.</p>';
        }
        html += '<p class="qsrc">طريقة الحساب: الهيئة المصرية العامة للمساحة، من ' +
            '<a href="https://aladhan.com" target="_blank" rel="noopener noreferrer">Aladhan</a>.</p>';
        body.innerHTML = html;
    }

    function tickPrayer() {
        if (state.route !== '/prayer') return;
        var el = state.el && state.el.querySelector('#pray-left');
        if (!el) return;
        var now = cairoNow();
        var np = nextPrayer(pray.cache || readPrayCache(), now);
        if (!np) { renderPrayerBody(); return; }
        if (np.left <= 0) { renderPrayerBody(); return; }
        el.textContent = countdown(np.left);
        var row = state.el.querySelector('.pray-row.now');
        if (np.tomorrow && row) renderPrayerBody();
    }

    function loadPrayer(force) {
        var now = cairoNow();
        var cached = readPrayCache();
        pray.cache = cached;
        if (cached && !force) {
            var fresh = cached.y === now.y && cached.m === now.m && (Date.now() - (cached.at || 0) < 3 * 864e5);
            if (fresh) return;
        }
        fetchMonth(now.y, now.m, function (c) {
            if (c) pray.cache = c;
            renderPrayerBody();
        });
    }

    /* ================= التوجيه والأحداث ================= */

    function render(route, el) {
        if (!el) return;
        if (route !== '/qibla') qbStopCompass();
        state.el = el;
        state.route = route;
        if (state.timer) { window.clearInterval(state.timer); state.timer = null; }
        if (!state.wired) {
            state.wired = true;
            el.addEventListener('click', onClick);
            el.addEventListener('input', onInput);
            el.addEventListener('change', onInput);
        }

        if (route === '/tasbih') {
            el.innerHTML = tasbihView();
            paintTas(false);
            return;
        }
        if (route === '/prayer') {
            el.innerHTML = prayerShell();
            renderPrayerBody();
            loadPrayer(false);
            state.timer = window.setInterval(tickPrayer, 1000);
            return;
        }
        if (route === '/qibla') {
            qb.note = '';
            el.innerHTML = qbView();
            return;
        }
        if (route === '/zakat') {
            el.innerHTML = zkView();
            zk.edited = false;
            zk.goldBase = '';
            zk.silverBase = '';
            zkPrefill();
            zkPaint();
            if (!zk.loaded) {
                zkLoadPrices(function () {
                    if (state.route !== '/zakat') return;
                    zkPrefill();
                    zkPaint();
                });
            }
            return;
        }

        el.innerHTML = '';
    }

    /* أي كتابة في الحاسبة بتحسب من جديد على طول — مفيش زرار «احسب». */
    function onInput(e) {
        if (state.route !== '/zakat' || !state.el) return;
        var g = state.el.querySelector('#zk-gold');
        var s = state.el.querySelector('#zk-silver');
        if (g && s) zk.edited = (g.value.trim() !== zk.goldBase) || (s.value.trim() !== zk.silverBase);
        zkPaint();
    }

    function onClick(e) {
        var t = e.target;
        if (!t.closest) return;

        var nis = t.closest('[data-zk-nisab]');
        if (nis) {
            e.preventDefault(); e.stopPropagation();
            zk.standard = nis.getAttribute('data-zk-nisab') === 'silver' ? 'silver' : 'gold';
            zkPaint();
            return;
        }

        if (t.closest('#qb-locate')) { e.preventDefault(); e.stopPropagation(); qbLocate(); return; }
        if (t.closest('#qb-city-go')) { e.preventDefault(); e.stopPropagation(); qbCityGo(); return; }
        if (t.closest('#qb-coord-go')) { e.preventDefault(); e.stopPropagation(); qbCoordGo(); return; }
        if (t.closest('#qb-live')) { e.preventDefault(); e.stopPropagation(); qbStartCompass(); return; }
        if (t.closest('#qb-change')) {
            e.preventDefault(); e.stopPropagation();
            try { window.localStorage.removeItem('adhkar.place'); } catch (err) {}
            qb.note = '';
            qbRender();
            return;
        }

        if (t.closest('#zk-reset')) {
            e.preventDefault(); e.stopPropagation();
            zk.edited = false;
            var gEl = state.el.querySelector('#zk-gold');
            var sEl = state.el.querySelector('#zk-silver');
            if (zk.prices && gEl && sEl) {
                gEl.value = Number(zk.prices.gold.egp_per_g).toFixed(2);
                sEl.value = Number(zk.prices.silver.egp_per_g).toFixed(2);
                zk.goldBase = gEl.value;
                zk.silverBase = sEl.value;
            }
            zkPaint();
            return;
        }

        var tap = t.closest('#tas-btn');
        if (tap) { e.preventDefault(); e.stopPropagation(); tasTap(); return; }

        var goal = t.closest('[data-goal]');
        if (goal) {
            e.preventDefault(); e.stopPropagation();
            var s = tasState();
            s.g = parseInt(goal.getAttribute('data-goal'), 10) || 33;
            tasSave(s);
            var chips = state.el.querySelectorAll('[data-goal]');
            Array.prototype.forEach.call(chips, function (c) { c.classList.toggle('on', c === goal); });
            paintTas(false);
            return;
        }

        var pick = t.closest('[data-tas]');
        if (pick) {
            e.preventDefault(); e.stopPropagation();
            var st = tasState();
            st.i = parseInt(pick.getAttribute('data-tas'), 10) || 0;
            st.c = 0;
            tasSave(st);
            var list = state.el.querySelectorAll('[data-tas]');
            Array.prototype.forEach.call(list, function (c) { c.classList.toggle('on', c === pick); });
            var label = state.el.querySelector('#tas-dhikr');
            if (label) label.textContent = TASBEEH[st.i];
            paintTas(false);
            return;
        }

        var reset = t.closest('[data-tas-act="reset"]');
        if (reset) {
            e.preventDefault(); e.stopPropagation();
            var r = tasState();
            r.c = 0;
            tasSave(r);
            paintTas(false);
            return;
        }

        var refresh = t.closest('[data-pray="refresh"]');
        if (refresh) {
            e.preventDefault(); e.stopPropagation();
            pray.error = null;
            loadPrayer(true);
            renderPrayerBody();
            return;
        }
    }

    /* ================= حاسبة الزكاة ================= */
    /* الأسعار بتيجي من zakat-prices.json: جوب في جيت هَب بيحدّثه كل يوم من السعر
       العالمي للدهب والفضة (دولار للأونصة) + سعر الدولار مقابل الجنيه. الصفحة
       بتقرا الملف، ولو النت قطع بتيجي آخر سعر محفوظ وبتقول تاريخه — ومابتخمّنش
       سعر من عندها، ولو مفيش سعر خالص بتطلب من الزائر يكتبه. */

    var ZK_KEY = 'adhkar.zakat.prices';
    var ZK_GOLD_G = 85;      /* نصاب الدهب: 85 جرام عيار 21 على طريقة دار الإفتاء */
    var ZK_GOLD_KARAT = 21;  /* عيار النصاب عند دار الإفتاء المصرية */
    var ZK_SILVER_G = 595;   /* نصاب الفضة: 595 جرام فضة خالصة */
    var ZK_RATE = 0.025;     /* ربع العشر */

    var zk = {
        prices: null,        /* آخر ملف أسعار اتقرا (من النت أو من آخر مرة) */
        loaded: false,
        edited: false,       /* الزائر كتب سعر بنفسه */
        goldBase: '',
        silverBase: '',
        standard: 'gold'     /* النصاب اللي بيتحسب بيه الحكم */
    };

    function zkNum(v) {
        if (v == null) return 0;
        var s = String(v).trim()
            .replace(/[\u0660-\u0669]/g, function (c) { return String(c.charCodeAt(0) - 0x0660); })
            .replace(/[\u06F0-\u06F9]/g, function (c) { return String(c.charCodeAt(0) - 0x06F0); })
            .replace(/[,٬\s]/g, '');
        if (!s) return 0;
        var n = parseFloat(s);
        return isFinite(n) && n > 0 ? n : 0;
    }

    function zkMoney(n) {
        var r = Math.round((n || 0) * 100) / 100;
        try {
            return r.toLocaleString('en-US', { maximumFractionDigits: 2 });
        } catch (e) {
            return String(r);
        }
    }

    /* التاريخ اللي السعر اتاخد فيه — بتوقيت القاهرة. */
    function zkWhen(iso) {
        var d = new Date(iso);
        if (!iso || !isFinite(d.getTime())) return '';
        try {
            return new Intl.DateTimeFormat('ar-EG', {
                day: 'numeric', month: 'long', year: 'numeric',
                hour: 'numeric', minute: '2-digit', timeZone: 'Africa/Cairo'
            }).format(d);
        } catch (e) {
            return d.toISOString().slice(0, 16).replace('T', ' ');
        }
    }

    /* التاريخ لوحده، من غير ساعة — لسعر الزائر اللي كتبه بنفسه. */
    function zkDay(iso) {
        var d = new Date(iso);
        if (!isFinite(d.getTime())) return '';
        try {
            return new Intl.DateTimeFormat('ar-EG', {
                day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Cairo'
            }).format(d);
        } catch (e) {
            return d.toISOString().slice(0, 10);
        }
    }

    function zkAgeHours(iso) {
        var d = new Date(iso);
        if (!isFinite(d.getTime())) return 0;
        return (Date.now() - d.getTime()) / 3600000;
    }

    function zkLoadPrices(done) {
        var saved = lsGet(ZK_KEY, null);
        if (saved && saved.gold && saved.silver) zk.prices = saved;
        var finish = function () { zk.loaded = true; if (done) done(); };
        var xhr = new XMLHttpRequest();
        /* ?_= بتكسر الكاش عشان السعر يبان طازة مش نسخة قديمة */
        xhr.open('GET', 'zakat-prices.json?_=' + Date.now(), true);
        xhr.timeout = 8000;
        xhr.onload = function () {
            try {
                var d = JSON.parse(xhr.responseText);
                if (d && d.gold && d.silver && d.gold.egp_per_g > 0 && d.silver.egp_per_g > 0) {
                    zk.prices = d;
                    lsSet(ZK_KEY, d);
                }
            } catch (e) {}
            finish();
        };
        xhr.onerror = xhr.ontimeout = finish;
        try { xhr.send(); } catch (e) { finish(); }
    }

    /* السعر اللي في الخانات: السعر العالمي، إلا لو الزائر كتب سعره. */
    function zkPrefill() {
        var el = state.el;
        if (!el || state.route !== '/zakat' || !zk.prices) return;
        var g = el.querySelector('#zk-gold');
        var s = el.querySelector('#zk-silver');
        if (!g || !s) return;
        if (!g.value) g.value = Number(zk.prices.gold.egp_per_g).toFixed(2);
        if (!s.value) s.value = Number(zk.prices.silver.egp_per_g).toFixed(2);
        if (!zk.edited) {
            zk.goldBase = g.value;
            zk.silverBase = s.value;
        }
    }

    function zkPriceSource() {
        if (!zk.prices) return 'مفيش سعر متاح دلوقتي — اكتب سعر الجرام بنفسك.';
        var p = zk.prices;
        var src = [];
        if (p.gold && p.gold.source) src.push(p.gold.source);
        if (p.fx && p.fx.source) src.push(p.fx.source);
        if (zk.edited) {
            return 'السعر اللي كتبته إنت (مش السعر العالمي) — النهاردة ' + zkDay(new Date().toISOString()) + '.';
        }
        var line = 'السعر العالمي — اتاخد في ' + zkWhen(p.updated_at) + ' (القاهرة)' +
            (src.length ? ' من ' + src.join(' و ') : '') + '.';
        if (zkAgeHours(p.updated_at) > 48) {
            line += ' السعر ده قديم — راجعه قبل ما تعتمد على الحساب.';
        }
        return line;
    }

    function zkView() {
        var money = '<span class="zk-u">ج.م</span>';
        function field(id, label, ph) {
            return '<div class="zk-row"><label for="' + id + '">' + label + '</label>' +
                '<span class="zk-in"><input id="' + id + '" class="zk-num" type="text" inputmode="decimal" ' +
                'autocomplete="off" spellcheck="false" placeholder="' + (ph || '0') + '">' + money + '</span></div>';
        }
        return '<div class="vhead"><h2>حاسبة الزكاة</h2></div>' +
            '<p class="zk-intro">اكتب اللي معاك واللي عليك، والحاسبة تجيب النصاب وتطلع الزكاة — وكل رقم باين إزاي اتحسب.</p>' +

            '<section class="zk-card">' +
                '<h3 class="zk-h">سعر الذهب والفضة</h3>' +
                '<div class="zk-row"><label for="zk-gold">سعر جرام الذهب عيار 24</label>' +
                    '<span class="zk-in"><input id="zk-gold" class="zk-num" type="text" inputmode="decimal" autocomplete="off" placeholder="0">' + money + '</span></div>' +
                '<div class="zk-row"><label for="zk-silver">سعر جرام الفضة</label>' +
                    '<span class="zk-in"><input id="zk-silver" class="zk-num" type="text" inputmode="decimal" autocomplete="off" placeholder="0">' + money + '</span></div>' +
                '<p class="zk-src" id="zk-prices-src"></p>' +
                '<button type="button" class="zk-link" id="zk-reset" hidden>رجّع السعر العالمي</button>' +
            '</section>' +

            '<section class="zk-card">' +
                '<h3 class="zk-h">اللي معاك</h3>' +
                field('zk-cash', 'كاش في اليد') +
                field('zk-bank', 'فلوس في البنك') +
                '<div class="zk-row"><label for="zk-gold-g">الدهب (جرام)</label>' +
                    '<span class="zk-in"><input id="zk-gold-g" class="zk-num zk-num-sm" type="text" inputmode="decimal" autocomplete="off" placeholder="0">' +
                    '<select id="zk-karat" class="zk-sel" aria-label="عيار الدهب">' +
                        '<option value="24">عيار 24</option>' +
                        '<option value="21" selected>عيار 21</option>' +
                        '<option value="18">عيار 18</option>' +
                    '</select></span></div>' +
                '<p class="zk-calc" id="zk-gold-val"></p>' +
                field('zk-gold-v', 'أو قيمة الدهب') +
                '<div class="zk-row"><label for="zk-silver-g">الفضة (جرام)</label>' +
                    '<span class="zk-in"><input id="zk-silver-g" class="zk-num" type="text" inputmode="decimal" autocomplete="off" placeholder="0"></span></div>' +
                '<p class="zk-calc" id="zk-silver-val"></p>' +
                field('zk-silver-v', 'أو قيمة الفضة') +
                field('zk-shares', 'أسهم واستثمارات') +
                field('zk-goods', 'بضاعة للتجارة') +
                field('zk-due-in', 'فلوس لك عند الناس') +
            '</section>' +

            '<section class="zk-card">' +
                '<h3 class="zk-h">اللي عليك</h3>' +
                field('zk-debt', 'ديون عليك (حالّة)') +
            '</section>' +

            '<section class="zk-res" id="zk-res" aria-live="polite"></section>' +

            '<ul class="zk-notes">' +
                '<li>الزكاة بتجب لما المال يعدّي النصاب، ويحول عليه الحول (سنة قمرية كاملة)، ويكون فاضل عن حاجتك وحاجة اللي بتصرف عليهم.</li>' +
                '<li>الرقم اللي فوق تقدير على الأرقام اللي كتبتها، مش حكم نهائي على مالك.</li>' +
                '<li>اللي عليك من ديون حالّة بيتخصم، واللي لك عند الناس بيتحسب لو متأكد إنه هيرجعلك.</li>' +
                '<li>الدهب اللي بتتلبس فيه (الحلي) فيه خلاف بين العلماء؛ الحاسبة بتحسبه ضمن مالك.</li>' +
                '<li>الدهب اللي معاك بيتحسب بسعر العيار اللي تختاره؛ والنصاب على عيار 21 زي دار الإفتاء.</li>' +
            '</ul>' +
            '<p class="zk-foot">سعر الذهب المستخدم هو السعر العالمي، وسعر السوق في مصر بيبقى أعلى منه شوية. لو عايز تحسب على سعر السوق، عدّل السعر بنفسك.</p>' +
            '<p class="zk-foot">دي حاسبة مش فتوى — لو حالتك فيها تفاصيل، اسأل عالم.</p>' +
            '<p class="zk-foot zk-foot-src">الطريقة: النصاب على مذهب دار الإفتاء المصرية — 85 جرام من الدهب عيار 21، يعني 85 × سعر الجرام عيار 24 × 21÷24. ونصاب الفضة 595 جرام. والمقدار ربع العشر (2.5%) من صافي المال بعد خصم الديون.</p>';
    }

    function zkPaint() {
        var el = state.el;
        if (!el || state.route !== '/zakat') return;
        var box = el.querySelector('#zk-res');
        if (!box) return;
        function val(id) { var n = el.querySelector('#' + id); return n ? zkNum(n.value) : 0; }

        var goldP = val('zk-gold');
        var silverP = val('zk-silver');
        var karatEl = el.querySelector('#zk-karat');
        var karat = karatEl ? (parseInt(karatEl.value, 10) || 24) : 24;
        var goldG = val('zk-gold-g');
        var silverG = val('zk-silver-g');

        var goldFromG = goldG * goldP * karat / 24;
        var silverFromG = silverG * silverP;
        var goldV = goldFromG + val('zk-gold-v');
        var silverV = silverFromG + val('zk-silver-v');

        var assets = val('zk-cash') + val('zk-bank') + goldV + silverV +
            val('zk-shares') + val('zk-goods') + val('zk-due-in');
        var debts = val('zk-debt');
        var net = assets - debts;
        if (net < 0) net = 0;

        var gLine = el.querySelector('#zk-gold-val');
        if (gLine) gLine.textContent = goldFromG > 0 ? '= ' + zkMoney(goldFromG) + ' ج.م' : '';
        var sLine = el.querySelector('#zk-silver-val');
        if (sLine) sLine.textContent = silverFromG > 0 ? '= ' + zkMoney(silverFromG) + ' ج.م' : '';

        var srcEl = el.querySelector('#zk-prices-src');
        if (srcEl) srcEl.textContent = zkPriceSource();
        var resetBtn = el.querySelector('#zk-reset');
        if (resetBtn) resetBtn.hidden = !(zk.edited && zk.prices);

        /* نصاب الدهب عند دار الإفتاء: 85 جرام عيار 21 = 85 × سعر عيار 24 × 21÷24 */
        /* بنقرّب سعر الجرام عيار 21 لقرشين الأول، عشان الرقم اللي بيتضرب في 85
           هو نفسه اللي مكتوب في السطر — الحساب يبقى قابل للمراجعة بالآلة الحاسبة. */
        var goldG21 = Math.round(goldP * ZK_GOLD_KARAT / 24 * 100) / 100;
        var goldNisab = goldP > 0 ? ZK_GOLD_G * goldG21 : 0;
        var silverNisab = silverP > 0 ? ZK_SILVER_G * silverP : 0;
        var isSilver = zk.standard === 'silver';
        var nisab = isSilver ? silverNisab : goldNisab;
        var nisabLabel = 'النصاب';
        if (nisab > 0) {
            nisabLabel += isSilver
                ? ' (595 جم فضة × ' + zkMoney(silverP) + ')'
                : ' (85 جم عيار 21 × ' + zkMoney(goldG21) + ')';
        }

        var h = '';
        if (debts > 0) {
            h += '<div class="zk-line"><span>إجمالي اللي معاك</span><b>' + zkMoney(assets) + '</b></div>';
            h += '<div class="zk-line"><span>اللي عليك</span><b><span dir="ltr">\u2212' + zkMoney(debts) + '</span></b></div>';
        }
        h += '<div class="zk-line zk-net"><span>صافي المال</span><b>' + zkMoney(net) + '</b></div>';

        h += '<div class="zk-seg" role="group" aria-label="النصاب المستخدم">' +
            '<button type="button" data-zk-nisab="gold" class="' + (isSilver ? '' : 'on') + '">الدهب · دار الإفتاء</button>' +
            '<button type="button" data-zk-nisab="silver" class="' + (isSilver ? 'on' : '') + '">الفضة · قول تاني</button>' +
            '</div>';

        h += '<div class="zk-line"><span>' + nisabLabel + '</span><b>' + (nisab > 0 ? zkMoney(nisab) : '—') + '</b></div>';
        h += '<div class="zk-line"><span>النسبة</span><b>2.5%</b></div>';

        var due = nisab > 0 && net >= nisab;
        if (nisab <= 0) {
            h += '<div class="zk-out none"><span class="k">النتيجة</span><span class="v">محتاجين السعر</span>' +
                '<span class="d">اكتب سعر جرام ' + (isSilver ? 'الفضة' : 'الدهب') + ' فوق عشان نعرف النصاب.</span></div>';
        } else if (due) {
            h += '<div class="zk-out"><span class="k">الزكاة المستحقة</span><span class="v">' + zkMoney(net * ZK_RATE) + ' ج.م</span>' +
                '<span class="d">' + zkMoney(net) + ' × 2.5% — صافي مالك عدّى النصاب.</span></div>';
        } else {
            h += '<div class="zk-out none"><span class="k">النتيجة</span><span class="v">مفيش زكاة</span>' +
                '<span class="d">صافي مالك أقل من النصاب بـ ' + zkMoney(nisab - net) + ' ج.م.</span></div>';
        }

        /* لو النصاب التاني بيغيّر الإجابة، بنقولها — عشان الفرق بين المذهبين يبان. */
        var other = isSilver ? goldNisab : silverNisab;
        if (other > 0 && (nisab <= 0 || (net >= other) !== due)) {
            h += '<p class="zk-alt">' + (isSilver
                ? 'ونصاب الدهب عند دار الإفتاء (' + zkMoney(other) + ' ج.م): ' + (net >= other ? 'الزكاة واجبة' : 'مفيش زكاة') + '.'
                : 'ونصاب الفضة (' + zkMoney(other) + ' ج.م) — وهو قول لبعض العلماء، مش قول دار الإفتاء: ' + (net >= other ? 'الزكاة واجبة' : 'مفيش زكاة') + '.') +
                '</p>';
        }

        var priceLine = 'السعر المستخدم: دهب ' + zkMoney(goldP) + ' ج.م للجرام';
        if (silverP > 0) priceLine += ' · فضة ' + zkMoney(silverP);
        priceLine += zk.prices && !zk.edited && zk.prices.updated_at
            ? ' — اتاخد في ' + zkWhen(zk.prices.updated_at) + ' (القاهرة).'
            : ' — سعر كتبته إنت.';
        h += '<p class="zk-price">' + priceLine + '</p>';

        box.innerHTML = h;
    }

    /* ================= اتجاه القبلة ================= */
    /* اتجاه القبلة بيتحسب من إحداثيات المكان اللي إنت فيه للكعبة (21.4225N,
       39.8262E) — مفيش زاوية محفوظة لأي مدينة. الموقع بيتاخد من المتصفح، ولو
       الزائر رفض أو المتصفح ماعندوش GPS بيختار مدينته أو يكتب إحداثياتها. */

    var KAABA = { lat: 21.4225, lon: 39.8262 };
    var PLACE_KEY = 'adhkar.place';

    var CITIES = [
        ['الإسكندرية', 31.2001, 29.9187],
        ['القاهرة', 30.0444, 31.2357],
        ['الجيزة', 30.0131, 31.2089],
        ['طنطا', 30.7865, 31.0004],
        ['المنصورة', 31.0409, 31.3785],
        ['بورسعيد', 31.2653, 32.3019],
        ['أسيوط', 27.1809, 31.1837],
        ['الأقصر', 25.6872, 32.6396],
        ['أسوان', 24.0889, 32.8998],
        ['الغردقة', 27.2579, 33.8116],
        ['شرم الشيخ', 27.9158, 34.33],
        ['مرسى مطروح', 31.3543, 27.2373],
        ['مكة المكرمة', 21.4225, 39.8262],
        ['المدينة المنورة', 24.4672, 39.6111],
        ['جدة', 21.4858, 39.1925],
        ['الرياض', 24.7136, 46.6753],
        ['دبي', 25.2048, 55.2708],
        ['الدوحة', 25.2854, 51.531],
        ['الكويت', 29.3759, 47.9774],
        ['عمّان', 31.9539, 35.9106],
        ['بيروت', 33.8938, 35.5018],
        ['لندن', 51.5074, -0.1278],
        ['باريس', 48.8566, 2.3522],
        ['برلين', 52.52, 13.405],
        ['نيويورك', 40.7128, -74.006],
        ['تورونتو', 43.6532, -79.3832]
    ];

    var qb = { heading: null, live: false, onOrient: null, timer: null, note: '' };

    function qbPlace() {
        var p = lsGet(PLACE_KEY, null);
        if (!p || typeof p.lat !== 'number' || typeof p.lon !== 'number') return null;
        if (!isFinite(p.lat) || !isFinite(p.lon)) return null;
        return p;
    }

    function qbSavePlace(lat, lon, name) {
        var p = { lat: lat, lon: lon, name: name || '', at: Date.now() };
        lsSet(PLACE_KEY, p);
        qb.heading = null;
        qb.live = false;
        return p;
    }

    /* زاوية القبلة من الشمال (بالدرجات، في اتجاه عقارب الساعة). */
    function qbBearing(lat, lon) {
        var d = Math.PI / 180;
        var p1 = lat * d, p2 = KAABA.lat * d, dl = (KAABA.lon - lon) * d;
        var y = Math.sin(dl) * Math.cos(p2);
        var x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
        var b = Math.atan2(y, x) / d;
        return (b + 360) % 360;
    }

    function qbDistance(lat, lon) {
        var d = Math.PI / 180, R = 6371;
        var dp = (KAABA.lat - lat) * d, dl = (KAABA.lon - lon) * d;
        var a = Math.sin(dp / 2) * Math.sin(dp / 2) +
            Math.cos(lat * d) * Math.cos(KAABA.lat * d) * Math.sin(dl / 2) * Math.sin(dl / 2);
        return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
    }

    function qbDirName(deg) {
        var names = ['الشمال', 'شمال شرق', 'الشرق', 'جنوب شرق', 'الجنوب', 'جنوب غرب', 'الغرب', 'شمال غرب'];
        return names[Math.round(((deg % 360) + 360) % 360 / 45) % 8];
    }

    function qbTicks() {
        var out = '';
        for (var a = 0; a < 360; a += 15) {
            var major = a % 90 === 0;
            var inner = major ? 88 : 95;
            out += '<line x1="130" y1="26" x2="130" y2="' + inner + '" transform="rotate(' + a + ' 130 130)" class="' +
                (major ? 'qb-tk-major' : 'qb-tk') + '"></line>';
        }
        return out;
    }

    /* البوصلة: الورد (الشرطات والاتجاهات) بيلف مع الموبايل، والسهم بيفضل على زاوية القبلة. */
    function qbDial(bearing) {
        return '<svg class="qb-svg" viewBox="0 0 260 260" role="img" aria-label="بوصلة اتجاه القبلة">' +
            '<g id="qb-rose">' +
            '<circle cx="130" cy="130" r="104" class="qb-ring"></circle>' +
            qbTicks() +
            '<text x="130" y="20" class="qb-lbl qb-lbl-n">ش</text>' +
            '<text x="243" y="130" class="qb-lbl">ق</text>' +
            '<text x="130" y="246" class="qb-lbl">ج</text>' +
            '<text x="17" y="130" class="qb-lbl">غ</text>' +
            '</g>' +
            '<g id="qb-needle" transform="rotate(' + bearing.toFixed(1) + ' 130 130)">' +
            '<path d="M130 26 L138 112 L130 104 L122 112 Z" class="qb-arrow"></path>' +
            '</g>' +
            '<circle cx="130" cy="130" r="5.5" class="qb-hub"></circle>' +
            '</svg>';
    }

    function qbView() {
        var p = qbPlace();
        var head = '<div class="vhead"><h2>اتجاه القبلة</h2>' +
            (p && p.name ? '<span class="vmeta">' + esc(p.name) + '</span>' : '') + '</div>';

        if (!p) {
            return head +
                '<section class="zk-card qb-ask">' +
                    '<p class="qb-ask-txt">محتاجين مكانك عشان نطلع اتجاه القبلة منه — من غير مكان مفيش زاوية.</p>' +
                    '<button type="button" class="qb-btn" id="qb-locate">استخدم موقعي</button>' +
                    '<p class="zk-src" id="qb-note"></p>' +
                    '<div class="qb-alt">' +
                        '<label class="qb-alt-lbl" for="qb-city">أو اختار مدينتك</label>' +
                        '<div class="qb-alt-row">' +
                            '<select id="qb-city" class="zk-sel qb-city">' +
                                CITIES.map(function (c, i) { return '<option value="' + i + '">' + esc(c[0]) + '</option>'; }).join('') +
                            '</select>' +
                            '<button type="button" class="qb-btn qb-btn-sm" id="qb-city-go">استخدمها</button>' +
                        '</div>' +
                        '<p class="qb-alt-lbl">أو اكتب إحداثياتك</p>' +
                        '<div class="qb-alt-row">' +
                            '<input id="qb-lat" class="zk-num qb-coord" type="text" inputmode="decimal" autocomplete="off" placeholder="خط العرض">' +
                            '<input id="qb-lon" class="zk-num qb-coord" type="text" inputmode="decimal" autocomplete="off" placeholder="خط الطول">' +
                            '<button type="button" class="qb-btn qb-btn-sm" id="qb-coord-go">تمام</button>' +
                        '</div>' +
                        '<p class="zk-src">الإحداثيات زي ما بتظهر في خرائط جوجل: مثال 31.20 و29.92.</p>' +
                    '</div>' +
                '</section>' +
                '<p class="zk-foot">القبلة بتتحسب رياضياً للكعبة، وبتتأكد من اتجاه المسجد اللي إنت فيه لو قريب.</p>';
        }

        var bearing = qbBearing(p.lat, p.lon);
        var dist = qbDistance(p.lat, p.lon);
        return head +
            '<div class="qb-wrap">' +
                '<div class="qb-dial">' + qbDial(bearing) + '</div>' +
                '<p class="qb-deg"><b>' + Math.round(bearing) + '°</b> من الشمال</p>' +
                '<p class="qb-sub">القبلة في اتجاه <b>' + qbDirName(bearing) + '</b> · المسافة لمكة ' + Math.round(dist).toLocaleString('en-US') + ' كم</p>' +
                '<div class="qb-actions">' +
                    '<button type="button" class="qb-btn qb-btn-sm" id="qb-live">شغّل البوصلة</button>' +
                    '<button type="button" class="qb-btn qb-btn-sm qb-btn-ghost" id="qb-change">تغيير المكان</button>' +
                '</div>' +
                '<p class="zk-src" id="qb-note"></p>' +
            '</div>' +
            '<p class="zk-foot">الزاوية دي محسوبة لمكانك من الشمال الحقيقي. بوصلة الموبايل بتتأثر بالمعادن والمغناطيس، فلو الرقم بيتحرك لوحده اعتمد على الزاوية المكتوبة.</p>' +
            '<p class="zk-foot zk-foot-src">الحساب: زاوية الدائرة العظمى من إحداثياتك للكعبة (21.4225 شمالاً، 39.8262 شرقاً).</p>';
    }

    /* إعادة رسم الشاشة بعد ما المكان يتغير. */
    function qbRender() {
        if (state.route !== '/qibla' || !state.el) return;
        qbStopCompass();
        state.el.innerHTML = qbView();
        var note = state.el.querySelector('#qb-note');
        if (note && qb.note) note.textContent = qb.note;
    }

    function qbNote(msg) {
        var n = state.el && state.el.querySelector('#qb-note');
        if (n) n.textContent = msg || '';
        qb.note = msg || '';
    }

    function qbLocate() {
        if (!navigator.geolocation) {
            qbNote('المتصفح مابيدعمش تحديد الموقع — اختار مدينتك من تحت.');
            return;
        }
        qbNote('بندوّر على موقعك…');
        navigator.geolocation.getCurrentPosition(function (pos) {
            var c = pos.coords;
            qbSavePlace(c.latitude, c.longitude, 'موقعك الحالي');
            qb.note = '';
            qbRender();
        }, function (err) {
            var msg = 'مش عارفين نحدد موقعك دلوقتي.';
            if (err && err.code === 1) msg = 'المتصفح رفض الإذن بالموقع — اختار مدينتك من تحت.';
            else if (err && err.code === 2) msg = 'الموقع مش متاح دلوقتي — اختار مدينتك من تحت.';
            else if (err && err.code === 3) msg = 'تحديد الموقع أخد وقت طويل — جرّب تاني أو اختار مدينتك.';
            qbNote(msg);
        }, { enableHighAccuracy: false, timeout: 12000, maximumAge: 600000 });
    }

    function qbCityGo() {
        var sel = state.el.querySelector('#qb-city');
        if (!sel) return;
        var c = CITIES[parseInt(sel.value, 10)] || CITIES[0];
        qbSavePlace(c[1], c[2], c[0]);
        qb.note = '';
        qbRender();
    }

    function qbCoordGo() {
        var la = state.el.querySelector('#qb-lat');
        var lo = state.el.querySelector('#qb-lon');
        var lat = zkNum(la ? la.value : '');
        var lonRaw = lo ? String(lo.value).trim() : '';
        var neg = /^-/.test(lonRaw);
        var lon = zkNum(lonRaw);
        if (!lat || lat > 90) { qbNote('خط العرض لازم يكون رقم بين 0 و90.'); return; }
        if (!lon || lon > 180) { qbNote('خط الطول لازم يكون رقم بين 0 و180.'); return; }
        qbSavePlace(lat, neg ? -lon : lon, 'إحداثياتك');
        qb.note = '';
        qbRender();
    }

    function qbStopCompass() {
        if (qb.onOrient) {
            window.removeEventListener('deviceorientationabsolute', qb.onOrient, true);
            window.removeEventListener('deviceorientation', qb.onOrient, true);
            qb.onOrient = null;
        }
        if (qb.timer) { window.clearTimeout(qb.timer); qb.timer = null; }
        qb.live = false;
        qb.heading = null;
    }

    function qbSetNeedle() {
        var p = qbPlace();
        if (!p || !state.el) return;
        var bearing = qbBearing(p.lat, p.lon);
        var rose = state.el.querySelector('#qb-rose');
        var needle = state.el.querySelector('#qb-needle');
        if (needle) needle.setAttribute('transform', 'rotate(' + bearing.toFixed(1) + ' 130 130)');
        if (rose) {
            var rot = qb.live && qb.heading != null ? -qb.heading : 0;
            rose.setAttribute('transform', 'rotate(' + rot.toFixed(1) + ' 130 130)');
        }
    }

    function qbStartCompass() {
        var btn = state.el && state.el.querySelector('#qb-live');
        function listen() {
            if (qb.onOrient) return;
            qb.onOrient = function (e) {
                var h = null;
                if (typeof e.webkitCompassHeading === 'number' && isFinite(e.webkitCompassHeading)) {
                    h = e.webkitCompassHeading;
                } else if (e.absolute && typeof e.alpha === 'number' && isFinite(e.alpha)) {
                    h = (360 - e.alpha) % 360;
                }
                if (h == null) return;
                qb.heading = h;
                qb.live = true;
                qbSetNeedle();
                if (btn) btn.textContent = 'البوصلة شغالة';
                qbNote('لفّ الموبايل على المستوى لحد ما سهم القبلة يطلع فوق.');
            };
            window.addEventListener('deviceorientationabsolute', qb.onOrient, true);
            window.addEventListener('deviceorientation', qb.onOrient, true);
            qb.timer = window.setTimeout(function () {
                qb.timer = null;
                if (qb.heading == null) {
                    qbNote('مفيش بوصلة في الجهاز أو مفيش إذن ليها — الزاوية المكتوبة فوق هي المرجع.');
                }
            }, 1500);
        }
        if (window.DeviceOrientationEvent && typeof window.DeviceOrientationEvent.requestPermission === 'function') {
            window.DeviceOrientationEvent.requestPermission().then(function (res) {
                if (res === 'granted') listen();
                else qbNote('مفيش إذن للبوصلة — الزاوية المكتوبة فوق هي المرجع.');
            })['catch'](function () {
                qbNote('مفيش إذن للبوصلة — الزاوية المكتوبة فوق هي المرجع.');
            });
        } else if (window.DeviceOrientationEvent) {
            listen();
        } else {
            qbNote('الجهاز مافيهوش بوصلة — الزاوية المكتوبة فوق هي المرجع.');
        }
    }

    window.AdhkarExtras = {
        render: render,
        isExtra: function (route) {
            return route === '/tasbih' || route === '/prayer' || route === '/zakat' || route === '/qibla';
        }
    };
})();
