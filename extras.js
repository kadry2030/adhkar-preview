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
        var line = 'السعر من السوق المصري — اتاخد في ' + zkWhen(p.updated_at) + ' (القاهرة)' +
            (src.length ? ' من ' + src.join(' و ') : '') +
            (p.silver && p.silver.source ? '، والفضة من ' + p.silver.source : '') + '.';
        if (zkAgeHours(p.updated_at) > 48) {
            line += ' السعر ده قديم — راجعه قبل ما تعتمد على الحساب.';
        }
        return line;
    }

    function zkView() {
        /* كل صف إدخال بنفس الشكل: ليبيل يمين، مربع بعرض ثابت، وخانة وحدة ثابتة
           (ج.م للفلوس، جم للجرام). عشان الصفوف تطلع كلها على نفس المحاذاة. */
        function field(id, label, unit) {
            return '<div class="zk-row"><label for="' + id + '">' + label + '</label>' +
                '<input id="' + id + '" class="zk-num" type="text" inputmode="decimal" ' +
                'autocomplete="off" spellcheck="false" placeholder="0">' +
                '<span class="zk-u">' + (unit || 'ج.م') + '</span></div>';
        }
        return '<div class="vhead"><h2>حاسبة الزكاة</h2></div>' +
            '<p class="zk-intro">اكتب اللي معاك واللي عليك، والحاسبة تجيب النصاب وتطلع الزكاة — وكل رقم باين إزاي اتحسب.</p>' +

            '<section class="zk-card">' +
                '<h3 class="zk-h">سعر الذهب والفضة</h3>' +
                '<div class="zk-row"><label for="zk-gold">سعر جرام الدهب عيار 21 (سوق مصري)</label>' +
                    '<input id="zk-gold" class="zk-num" type="text" inputmode="decimal" autocomplete="off" placeholder="0">' +
                    '<span class="zk-u">ج.م</span></div>' +
                '<div class="zk-row"><label for="zk-silver">سعر جرام الفضة</label>' +
                    '<input id="zk-silver" class="zk-num" type="text" inputmode="decimal" autocomplete="off" placeholder="0">' +
                    '<span class="zk-u">ج.م</span></div>' +
                '<p class="zk-src" id="zk-prices-src"></p>' +
                '<button type="button" class="zk-link" id="zk-reset" hidden>رجّع السعر العالمي</button>' +
            '</section>' +

            '<section class="zk-card">' +
                '<h3 class="zk-h">اللي معاك</h3>' +
                field('zk-cash', 'كاش في اليد') +
                field('zk-bank', 'فلوس في البنك') +
                '<div class="zk-row"><div class="zk-lbl"><label for="zk-gold-g">الدهب (جرام)</label>' +
                    '<select id="zk-karat" class="zk-sel" aria-label="عيار الدهب">' +
                        '<option value="24">عيار 24</option>' +
                        '<option value="21" selected>عيار 21</option>' +
                        '<option value="18">عيار 18</option>' +
                    '</select></div>' +
                    '<input id="zk-gold-g" class="zk-num" type="text" inputmode="decimal" autocomplete="off" placeholder="0">' +
                    '<span class="zk-u">جم</span></div>' +
                '<p class="zk-calc" id="zk-gold-val"></p>' +
                field('zk-gold-v', 'أو قيمة الدهب') +
                '<div class="zk-row"><label for="zk-silver-g">الفضة (جرام)</label>' +
                    '<input id="zk-silver-g" class="zk-num" type="text" inputmode="decimal" autocomplete="off" placeholder="0">' +
                    '<span class="zk-u">جم</span></div>' +
                '<p class="zk-calc" id="zk-silver-val"></p>' +
                field('zk-silver-v', 'أو قيمة الفضة') +
                field('zk-shares', 'أسهم واستثمارات') +
                field('zk-goods', 'بضاعة للتجارة') +
                field('zk-due-in', 'فلوس لك عند الناس') +
                field('zk-usd', 'دولار (USD)', 'دولار') +
                '<p class="zk-calc" id="zk-usd-val"></p>' +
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
            '<p class="zk-foot">السعر المستخدم هو سعر السوق المصري (سعر بيع المستهلك). المحلات بتختلف شوية عن بعضها، فلو المحل اللي بتتعامل معاه بيدي سعر تاني، عدّل السعر بنفسك.</p>' +
            '<p class="zk-foot">دي حاسبة مش فتوى — لو حالتك فيها تفاصيل، اسأل عالم.</p>' +
            '<p class="zk-foot zk-foot-src">الطريقة: النصاب على مذهب دار الإفتاء المصرية — 85 جرام من الدهب عيار 21، يعني 85 × سعر جرام عيار 21 في السوق المصري. ونصاب الفضة 595 جرام. والمقدار ربع العشر (2.5%) من صافي المال بعد خصم الديون.</p>';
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

        var goldFromG = goldG * goldP * karat / 21;
        var silverFromG = silverG * silverP;
        var goldV = goldFromG + val('zk-gold-v');
        var silverV = silverFromG + val('zk-silver-v');

        /* الدولار بيتحوّل بسعر اليوم؛ لو السعر مش موجود مابيتحوّلش بصفر. */
        var usdRate = zk.prices && zk.prices.fx ? Number(zk.prices.fx.usd_egp) : 0;
        var usdIn = val('zk-usd');
        var usdVal = usdRate > 0 ? usdIn * usdRate : 0;
        var usdLine = el.querySelector('#zk-usd-val');
        if (usdLine) {
            if (usdIn <= 0) usdLine.textContent = '';
            else if (usdRate > 0) usdLine.textContent = '= ' + zkMoney(usdVal) + ' ج.م — الدولار بـ ' + zkMoney(usdRate) +
                (zk.prices.fx.quoted_at ? ' (' + zkDay(zk.prices.fx.quoted_at) + ')' : '');
            else usdLine.textContent = 'سعر الدولار مش متاح دلوقتي — المبلغ ده مش داخل في الحساب.';
        }

        var assets = val('zk-cash') + val('zk-bank') + usdVal + goldV + silverV +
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
        var goldG21 = Math.round(goldP * 100) / 100;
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

        var stale = !!(zk.prices && !zk.edited && zk.prices.updated_at && zkAgeHours(zk.prices.updated_at) > 24);
        var due = nisab > 0 && net >= nisab;
        if (stale && nisab > 0) {
            h += '<div class="zk-out none"><span class="k">النتيجة</span><span class="v">السعر مش محدّث</span>' +
                '<span class="d">آخر سعر متسجل من ' + Math.round(zkAgeHours(zk.prices.updated_at)) +
                ' ساعة — عشان الحساب مايبقاش على رقم قديم من غير ما تعرف. راجع السعر فوق أو اكتبه بنفسك.</span></div>';
        } else if (nisab <= 0) {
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

        var priceLine = 'السعر المستخدم: دهب عيار 21 ' + zkMoney(goldP) + ' ج.م للجرام (سوق مصري)';
        if (silverP > 0) priceLine += ' · فضة ' + zkMoney(silverP);
        priceLine += zk.prices && !zk.edited && zk.prices.updated_at
            ? ' — اتاخد في ' + zkWhen(zk.prices.updated_at) + ' (القاهرة).'
            : ' — سعر كتبته إنت.';
        if (usdRate > 0 && usdIn > 0) priceLine += ' الدولار: ' + zkMoney(usdRate) + ' ج.م.';
        h += '<p class="zk-price">' + priceLine + '</p>';

        box.innerHTML = h;
    }

    window.AdhkarExtras = {
        render: render,
        isExtra: function (route) {
            return route === '/tasbih' || route === '/prayer' || route === '/zakat';
        }
    };
})();
