/* أذكار المسلم — standalone app.
   Works from a plain folder (file://) with classic scripts, and mounts inside a
   host page through window.AdhkarSite.mount(root, options). No dependencies. */
(function () {
    'use strict';

    var STORE_KEY = 'adhkar.v1';
    var BACK_ICON = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';
    var today = function () {
        var d = new Date();
        return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
    };

    /* ---------------- text helpers ---------------- */
    var DIACRITICS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;

    function isMark(ch) {
        var c = ch.charCodeAt(0);
        return (c >= 0x0610 && c <= 0x061A) || (c >= 0x064B && c <= 0x065F) ||
            c === 0x0670 || (c >= 0x06D6 && c <= 0x06ED) || c === 0x0640;
    }

    function normalize(s) {
        if (!s) return '';
        s = String(s).replace(DIACRITICS, '');
        s = s.replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627')
            .replace(/\u0649/g, '\u064A')
            .replace(/\u0629/g, '\u0647')
            .replace(/\u0624/g, '\u0648')
            .replace(/\u0626/g, '\u064A')
            .replace(/\u0621/g, '')
            .replace(/[\u0660-\u0669]/g, function (c) { return String(c.charCodeAt(0) - 0x0660); })
            .replace(/[\u06F0-\u06F9]/g, function (c) { return String(c.charCodeAt(0) - 0x06F0); });
        return s.replace(/[^\w\u0600-\u06FF]+/g, ' ').replace(/\s+/g, ' ').trim();
    }

    /* normalized text plus a map back to original indexes, for highlighting */
    function normalizeWithMap(src) {
        var out = '', map = [], lastSpace = true;
        for (var i = 0; i < src.length; i++) {
            var ch = src[i];
            if (isMark(ch)) continue;
            var n = ch;
            if (/[\u0623\u0625\u0622\u0671]/.test(ch)) n = '\u0627';
            else if (ch === '\u0649') n = '\u064A';
            else if (ch === '\u0629') n = '\u0647';
            else if (ch === '\u0624') n = '\u0648';
            else if (ch === '\u0626') n = '\u064A';
            else if (ch === '\u0621') n = '';
            if (/[\w\u0600-\u06FF]/.test(n)) { out += n; map.push(i); lastSpace = false; }
            else if (!lastSpace) { out += ' '; map.push(i); lastSpace = true; }
        }
        return { text: out.replace(/\s+$/, ''), map: map };
    }

    function escapeHtml(s) {
        return String(s).replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    }

    /* ---------------- storage ---------------- */
    function memoryStorage() {
        var mem = null;
        return { get: function () { return mem; }, set: function (v) { mem = v; } };
    }

    function browserStorage() {
        try {
            var probe = '__adhkar_probe__';
            window.localStorage.setItem(probe, '1');
            window.localStorage.removeItem(probe);
            return {
                get: function () { try { return window.localStorage.getItem(STORE_KEY); } catch (e) { return null; } },
                set: function (v) { try { window.localStorage.setItem(STORE_KEY, v); } catch (e) {} }
            };
        } catch (e) {
            return memoryStorage();
        }
    }

    /* ---------------- install (PWA) ---------------- */
    var INSTALL_KEY = 'adhkar.install';
    var WHERE_KEY = 'adhkar.appwhere';
    var INSTALLED_MS = 365 * 24 * 60 * 60 * 1000;

    var ICON_DOWNLOAD = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v10"/><path d="M8 10l4 4 4-4"/><path d="M5 19h14"/></svg>';
    var ICON_SHARE = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3"/><path d="M8 7l4-4 4 4"/><path d="M5 12v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg>';
    var ICON_ADD = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M12 8.5v7M8.5 12h7"/></svg>';
    var ICON_CHECK = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 13l4 4 10-10"/></svg>';
    var ICON_HOME = '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.8 10.3 12 3.6l8.2 6.7"/><path d="M6.4 9.2V20.2h11.2V9.2"/></svg>';
    var ICON_DOTS = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="12" cy="19" r="1.7"/></svg>';
    var ICON_BELL = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 1 0-12 0c0 5-2 6-2 6h16s-2-1-2-6"/><path d="M10.3 20a2 2 0 0 0 3.4 0"/></svg>';
    var SOUND_ON_ICON = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.2 9.4h3.1L11.6 5.7v12.6L7.3 14.6H4.2z"/><path d="M15.2 9.1a4.1 4.1 0 0 1 0 5.8"/><path d="M17.8 6.6a7.7 7.7 0 0 1 0 10.8"/></svg>';
    var SOUND_OFF_ICON = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.2 9.4h3.1L11.6 5.7v12.6L7.3 14.6H4.2z"/><path d="M15.4 9.6l4.4 4.4"/><path d="M19.8 9.6l-4.4 4.4"/></svg>';

    /* The browser fires this once, when the app is installable. It has to be caught
       before the first mount, so the listeners live outside createApp. */
    var installPrompt = null;
    var installInstalled = false;
    var installWatchers = [];

    function installChanged() {
        for (var i = 0; i < installWatchers.length; i++) {
            try { installWatchers[i](); } catch (e) {}
        }
    }

    function readInstallPref() {
        try {
            var raw = window.localStorage.getItem(INSTALL_KEY);
            var p = raw ? JSON.parse(raw) : null;
            return (p && typeof p === 'object') ? p : {};
        } catch (e) { return {}; }
    }

    function writeInstallPref(patch) {
        var p = readInstallPref();
        for (var k in patch) {
            if (Object.prototype.hasOwnProperty.call(patch, k)) p[k] = patch[k];
        }
        try { window.localStorage.setItem(INSTALL_KEY, JSON.stringify(p)); } catch (e) {}
        return p;
    }

    /* Only the "where is the app" hint can be put away; the install button itself
       is permanent, because a lost app is exactly what it is there to fix. */
    function whereHidden() {
        try { return window.localStorage.getItem(WHERE_KEY) === '1'; } catch (e) { return false; }
    }

    function isStandalone() {
        try {
            if (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) return true;
            if (window.matchMedia && window.matchMedia('(display-mode: minimal-ui)').matches) return true;
        } catch (e) {}
        return !!(window.navigator && window.navigator.standalone === true);
    }

    /* ---------------- analytics (GA4) ----------------
       gtag() is declared inline in index.html. If it is missing (offline, blocked by an
       extension) the event is dropped quietly: analytics must never break the app. */
    function gaEvent(name, params) {
        try {
            var payload = {};
            for (var k in (params || {})) {
                if (Object.prototype.hasOwnProperty.call(params, k)) payload[k] = params[k];
            }
            if (typeof window.gtag === 'function') {
                window.gtag('event', name, payload);
            } else {
                window.dataLayer = window.dataLayer || [];
                payload.event = name;
                window.dataLayer.push(payload);
            }
        } catch (e) {}
    }

    /* 'standalone' = opened from the installed app, 'browser' = a normal tab. */
    function appMode() {
        return isStandalone() ? 'standalone' : 'browser';
    }

    /* '' = not an iPhone/iPad; 'safari' = Safari (Add to Home Screen works);
       'other' = Chrome, Firefox or an in-app browser on iOS. */
    function iosBrowser() {
        var nav = window.navigator || {};
        var ua = nav.userAgent || '';
        var ios = /iPad|iPhone|iPod/.test(ua) || (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1);
        if (!ios) return '';
        if (/CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|GSA\/|DuckDuckGo/.test(ua)) return 'other';
        return /Safari/.test(ua) ? 'safari' : 'other';
    }

    if (typeof window !== 'undefined' && window.addEventListener) {
        window.addEventListener('beforeinstallprompt', function (e) {
            if (e && typeof e.preventDefault === 'function') e.preventDefault();
            installPrompt = e;
            installChanged();
        });
        window.addEventListener('appinstalled', function () {
            installPrompt = null;
            installInstalled = true;
            writeInstallPref({ hideUntil: Date.now() + INSTALLED_MS });
            gaEvent('pwa_install', {});
            installChanged();
        });
    }

    /* One marker per app open, so the reports can separate the installed app from the browser. */
    (function trackAppOpen() {
        var mode = appMode();
        gaEvent(mode === 'standalone' ? 'app_open_standalone' : 'app_open_browser', { app_mode: mode });
    })();

    /* ---------------- app ---------------- */
    function createApp(root, options) {
        options = options || {};
        var data = options.data || window.ADHKAR || { chapters: [] };
        var chapters = data.chapters || [];
        var byId = {};
        chapters.forEach(function (c) { byId[String(c.id)] = c; });

        var store = options.storage || browserStorage();
        var useHash = options.router !== 'memory';

        var state = { route: '/', query: '', armed: false, armTimer: null };
        var saved = readSaved();

        function readSaved() {
            var raw = null;
            try { raw = store.get(); } catch (e) { raw = null; }
            var s = { v: 1, day: today(), counts: {}, favs: {}, celebrated: {}, theme: null, sound: true };
            if (raw) {
                try {
                    var p = JSON.parse(raw);
                    if (p && typeof p === 'object') {
                        s.counts = p.counts && typeof p.counts === 'object' ? p.counts : {};
                        s.favs = p.favs && typeof p.favs === 'object' ? p.favs : {};
                        s.day = p.day || s.day;
                        s.theme = (p.theme === 'dark' || p.theme === 'light') ? p.theme : null;
                        s.sound = (p.sound === true || p.sound === false) ? p.sound : true;
                        s.celebrated = (p.celebrated && typeof p.celebrated === 'object') ? p.celebrated : {};
                    }
                } catch (e) {}
            }
            if (s.day !== today()) { s.day = today(); s.counts = {}; }
            return s;
        }

        function persist() {
            saved.day = today();
            try { store.set(JSON.stringify({ v: 1, day: saved.day, counts: saved.counts, favs: saved.favs, celebrated: saved.celebrated || {}, theme: saved.theme || null, sound: saved.sound !== false })); } catch (e) {}
        }

        /* ---------- index for search ---------- */
        var index = [];
        chapters.forEach(function (c) {
            index.push({ type: 'chapter', id: c.id, title: c.title, ntext: normalize(c.title) });
            (c.items || []).forEach(function (it) {
                index.push({
                    type: 'item', ch: c.id, n: it.n, title: c.title,
                    text: it.text, ntext: normalize(it.text)
                });
            });
        });

        /* ---------- routing ---------- */
        function parseHash() {
            var h = (window.location.hash || '').replace(/^#/, '');
            /* صفحة القبلة اتشالت من التطبيق — أي لينك قديم ليها يفتح الرئيسية، والهاش يتمسح. */
            if (h === '/qibla' || h.indexOf('/qibla/') === 0) {
                try { window.history.replaceState(null, '', window.location.pathname + window.location.search + '#/'); }
                catch (e) { window.location.hash = '/'; }
                return '/';
            }
            return h || '/';
        }

        function tabOf(route) {
            if (route === '/tasbih') return 'tasbih';
            if (route === '/prayer') return 'prayer';
            if (route === '/zakat') return 'zakat';
            return 'home';
        }

        function navigate(route, push) {
            state.route = route;
            trackRoute(route);
            if (useHash && push !== false) {
                if (parseHash() !== route) window.location.hash = route;
            }
            render();
            if (route === '/') window.scrollTo(0, 0);
            else window.scrollTo(0, 0);
        }

        function onHashChange() {
            if (!useHash) return;
            var r = parseHash();
            if (r !== state.route) { state.route = r; render(); trackRoute(r); }
        }

        /* ---------- analytics: one page_view per route ----------
           The app is a single page, so gtag's own page_view only ever reports the landing
           URL. Every chapter (and the new tabs) sends its own page_view with the chapter
           name as the page title, which puts chapters straight into the standard Pages
           report without any custom-dimension setup. */
        var trackedRoute = null;
        function routeTitle(route) {
            var m = route.match(/^\/c\/(\d+)/);
            if (m && byId[m[1]]) return byId[m[1]].title + ' — أذكار المسلم';
            if (route === '/favs') return 'المفضلة — أذكار المسلم';
            if (route === '/tasbih') return 'المسبحة — أذكار المسلم';
            if (route === '/prayer') return 'مواقيت الصلاة — أذكار المسلم';
            if (route === '/zakat') return 'حاسبة الزكاة — أذكار المسلم';
            return 'أذكار المسلم — أذكار وأدعية';
        }
        function trackRoute(route) {
            if (!useHash) return; /* a copy mounted in a host page must not report */
            if (route === trackedRoute) return;
            trackedRoute = route;
            /* Deep links to a single dhikr (#/c/27/3) count as a view of their chapter,
               so the chapter numbers are not split over every item. */
            var cm = route.match(/^\/c\/(\d+)/);
            var path = cm ? '/c/' + cm[1] : route;
            gaEvent('page_view', {
                page_location: (window.location.origin || 'https://azkarak.com') + path,
                page_title: routeTitle(route)
            });
        }

        /* ---------- counts ---------- */
        function key(ch, n) { return ch + ':' + n; }
        /* نص البطاقة بعد ما العدد يخلص: الإعادة بس من زر «إعادة». */
        var DONE_HINT = 'تم ✓ — اضغط «إعادة» للبدء من جديد';
        function getCount(ch, n) { return saved.counts[key(ch, n)] || 0; }

        /* ---------- sound ---------- */
        var soundOn = true;
        var sounds = { tap: null, done: null };

        function preloadSounds() {
            if (sounds.tap || typeof Audio === 'undefined') return;
            try {
                sounds.tap = new Audio('tap.wav');
                sounds.done = new Audio('done.wav');
                sounds.tap.preload = 'auto';
                sounds.done.preload = 'auto';
                sounds.tap.volume = 0.32;
                sounds.done.volume = 0.28;
            } catch (e) { sounds.tap = null; sounds.done = null; }
        }

        /* Only ever called from a tap or a key press, never on load. */
        function playSound(kind) {
            if (!soundOn) return;
            preloadSounds();
            var a = sounds[kind === 'done' ? 'done' : 'tap'];
            if (!a) return;
            try {
                if (a.readyState > 0 && a.currentTime > 0) a.currentTime = 0;
                var p = a.play();
                if (p && p.catch) p.catch(function () {});
            } catch (e) {}
        }

        function applySound(on) {
            soundOn = on !== false;
            var btn = root.querySelector('.sound-btn');
            if (!btn) return;
            btn.innerHTML = soundOn ? SOUND_ON_ICON : SOUND_OFF_ICON;
            btn.classList.toggle('off', !soundOn);
            btn.setAttribute('aria-pressed', soundOn ? 'true' : 'false');
            btn.setAttribute('aria-label', soundOn ? 'قفل صوت العدّاد' : 'تشغيل صوت العدّاد');
            btn.setAttribute('title', soundOn ? 'صوت العدّاد: مفتوح' : 'صوت العدّاد: مقفول');
        }

        function initSound() {
            if (saved.sound === false) return false;
            var stored = null;
            try { stored = window.localStorage.getItem('adhkar.sound'); } catch (e) {}
            if (stored === 'off') return false;
            return true;
        }

        function bump(ch, n, max) {
            var k = key(ch, n);
            var cur = saved.counts[k] || 0;
            /* خلص العدد: البطاقة بتفضل على «تم ✓» لحد ما المستخدم يدوس «إعادة» بنفسه. */
            if (cur >= max) return;
            var finished = false;
            saved.counts[k] = cur + 1;
            finished = saved.counts[k] >= max;
            persist();
            var el = root.querySelector('.card[data-key="' + k + '"]');
            if (el) updateCard(el, ch, n, max);
            updateChapterBar();
            var chObj = null;
            var chapterFinished = false;
            if (finished) {
                try {
                    chObj = byId[String(ch)];
                    chapterFinished = !!(chObj && chapterDone(chObj) && saved.celebrated[ch] !== today());
                } catch (e) { chapterFinished = false; }
            }
            if (!chapterFinished) playSound(finished ? 'done' : 'tap');
            if (finished) {
                try { window.dispatchEvent(new CustomEvent('adhkar:dhikr-done')); } catch (e) {}
                if (chapterFinished) {
                    try {
                        saved.celebrated[ch] = today();
                        persist();
                        celebrate(chObj);
                    } catch (e) {}
                    playCheer();
                }
            }
        }

        function resetItem(ch, n) {
            delete saved.counts[key(ch, n)];
            persist();
            var el = root.querySelector('.card[data-key="' + key(ch, n) + '"]');
            var item = findItem(ch, n);
            if (el && item) updateCard(el, ch, n, item.count);
            updateChapterBar();
        }

        function findItem(ch, n) {
            var c = byId[String(ch)];
            if (!c) return null;
            for (var i = 0; i < c.items.length; i++) if (c.items[i].n === n) return c.items[i];
            return null;
        }

        function updateCard(el, ch, n, max) {
            var done = getCount(ch, n) >= max;
            el.classList.toggle('done', done);
            var pill = el.querySelector('.pill');
            if (pill) pill.textContent = done ? 'تم ✓' : (getCount(ch, n) + ' من ' + max);
            var hint = el.querySelector('.hint');
            if (hint) hint.textContent = done ? DONE_HINT : 'اضغط على البطاقة للعد';
            var bar = el.querySelector('.bar');
            if (bar) bar.setAttribute('aria-label', getCount(ch, n) + ' من ' + max);
        }

        function updateChapterBar() {
            var bar = root.querySelector('.bar > span');
            if (!bar) return;
            var m = state.route.match(/^\/c\/(\d+)/);
            if (!m) return;
            var c = byId[m[1]];
            if (!c) return;
            var done = 0;
            c.items.forEach(function (it) { if (getCount(c.id, it.n) >= it.count) done++; });
            bar.style.width = Math.round((done / c.items.length) * 100) + '%';
            var label = root.querySelector('.chapter-meta');
            if (label) label.textContent = c.items.length + ' ذكرًا · أتممت ' + done;
        }

        /* ---------- احتفال إتمام القسم ---------- */
        /* بيطلع مرة واحدة بس في اليوم لكل قسم، ولما آخر ذكر فيه يتم بالفعل. */
        function chapterDone(c) {
            if (!c || !c.items || !c.items.length) return false;
            for (var i = 0; i < c.items.length; i++) {
                if (getCount(c.id, c.items[i].n) < c.items[i].count) return false;
            }
            return true;
        }

        var cheerTimer = null;
        var cheerReturnFocus = null;
        var CHEER_CHECK = '<svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6L9 17l-5-5"/></svg>';

        function cheerEl() {
            return root.querySelector('.cheer-wrap');
        }

        function closeCheer() {
            var wrap = cheerEl();
            if (cheerTimer) { clearTimeout(cheerTimer); cheerTimer = null; }
            if (!wrap) return;
            if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
            if (cheerReturnFocus && cheerReturnFocus.focus) {
                try { cheerReturnFocus.focus(); } catch (e) {}
            }
            cheerReturnFocus = null;
        }

        /* صوت الاحتفال: ملف التصفيق cheer.mp3 جنب باقي الأصوات، وبيحترم زرار الصوت. */
        var cheerAudio = null;

        function playCheer() {
            if (!soundOn) return;
            try {
                if (!cheerAudio) {
                    cheerAudio = new Audio('cheer.mp3');
                    cheerAudio.preload = 'auto';
                    cheerAudio.volume = 0.55;
                }
                if (cheerAudio.currentTime > 0) cheerAudio.currentTime = 0;
                var p = cheerAudio.play();
                if (p && p.catch) p.catch(function () {});
            } catch (e) {}
        }

        /* ستايل الاحتفال بيسافر مع الجافاسكريبت نفسه، عشان لو نسخة الـ CSS القديمة
           لسه في الكاش عند الزائر، الشاشة تطلع شكلها صح برضه. */
        var CHEER_CSS = [
            '/* ---------- احتفال إتمام القسم ---------- */',
            '.cheer-wrap { position: fixed; inset: 0; z-index: 60; padding: 24px; display: flex; align-items: center; justify-content: center; pointer-events: none; }',
            '.cheer-scrim { position: absolute; inset: 0; background: rgba(14, 11, 12, .16); animation: cheer-fade .25s ease-out; }',
            '.cheer-card { position: relative; z-index: 1; pointer-events: auto; width: 100%; max-width: 320px; overflow: hidden; padding: 24px 20px 18px; text-align: center; background: var(--card); color: var(--ink); border: 1px solid var(--hair); border-radius: 26px; box-shadow: 0 18px 50px rgba(20, 16, 18, .34); animation: cheer-in .42s cubic-bezier(.2, .9, .25, 1.15); }',
            '@keyframes cheer-fade { from { opacity: 0; } to { opacity: 1; } }',
            '@keyframes cheer-in { from { transform: translateY(16px) scale(.94); opacity: 0; } to { transform: none; opacity: 1; } }',
            '.cheer-badge { position: relative; width: 70px; height: 70px; margin: 4px auto 14px; border-radius: 50%; background: var(--teal-soft); color: var(--teal); display: flex; align-items: center; justify-content: center; }',
            '.cheer-badge::after { content: \'\'; position: absolute; inset: -6px; border-radius: 50%; border: 1.5px solid var(--teal); opacity: 0; animation: cheer-ring 1.5s ease-out .1s 2; }',
            '@keyframes cheer-ring { 0% { transform: scale(.86); opacity: .55; } 100% { transform: scale(1.32); opacity: 0; } }',
            '.cheer-card h2 { margin: 0 0 6px; font-size: 23px; line-height: 1.35; letter-spacing: -.01em; }',
            '.cheer-line { margin: 0 0 18px; color: var(--ink-2); font-size: 15px; line-height: 1.7; }',
            '.cheer-line strong { color: var(--ink); font-weight: 700; }',
            '.cheer-ok { width: 100%; min-height: 48px; border: 0; border-radius: 14px; background: #3d7a6c; color: #fff; font: inherit; font-size: 16px; font-weight: 700; cursor: pointer; }',
            '.cheer-ok:active { transform: scale(.985); }',
            '.cheer-ok:focus { outline: none; }',
            '.cheer-ok:focus-visible { outline: 2px solid var(--teal); outline-offset: 3px; }',
            '[data-theme="dark"] .cheer-ok { background: #8ed3bf; color: #06231c; }',
            '.cheer-confetti { position: absolute; inset: 0; overflow: hidden; z-index: 2; pointer-events: none; }',
            '.cheer-confetti span { position: absolute; top: -16px; left: var(--l, 50%); width: var(--w, 8px); height: var(--h, 10px); background: var(--c, var(--teal)); border-radius: 2px; opacity: 0; animation: cheer-fall var(--t, 2.6s) cubic-bezier(.25, .6, .4, 1) var(--d, 0ms) forwards; }',
            '@keyframes cheer-fall { 0% { transform: translate3d(0, -20px, 0) rotate(0deg); opacity: 0; } 6% { opacity: 1; } 85% { opacity: 1; } 100% { transform: translate3d(var(--dx, 0px), 104vh, 0) rotate(var(--rot, 540deg)); opacity: 0; } }',
            '@media (prefers-reduced-motion: reduce) { .cheer-card, .cheer-scrim { animation: none; } .cheer-badge::after { animation: none; } .cheer-confetti { display: none; } }'
        ].join('\n');

        function cheerStyles() {
            if (document.getElementById('cheer-style')) return;
            var st = document.createElement('style');
            st.id = 'cheer-style';
            st.textContent = CHEER_CSS;
            (document.head || document.documentElement).appendChild(st);
        }

        function celebrate(c) {
            if (!c || cheerEl()) return;
            cheerStyles();
            cheerReturnFocus = document.activeElement;
            var COLORS = ['var(--teal)', 'var(--gold)', '#e07a5f', '#7fa9d8'];
            var pieces = '';
            for (var i = 0; i < 44; i++) {
                pieces += '<span style="--l:' + ((i * 37) % 100) + '%;' +
                    '--w:' + (6 + (i % 4) * 2) + 'px;--h:' + (9 + (i % 3) * 3) + 'px;' +
                    '--t:' + (2200 + (i * 61) % 1500) + 'ms;--d:' + ((i * 43) % 1000) + 'ms;' +
                    '--dx:' + ((i % 2 ? 1 : -1) * (14 + (i * 29) % 58)) + 'px;' +
                    '--rot:' + (240 + (i * 53) % 720) + 'deg;' +
                    '--c:' + COLORS[i % 4] + (i % 3 === 0 ? ';border-radius:50%' : '') + '"></span>';
            }
            var wrap = document.createElement('div');
            wrap.className = 'cheer-wrap';
            wrap.innerHTML =
                '<div class="cheer-scrim" aria-hidden="true"></div>' +
                '<div class="cheer-card" role="status" aria-live="polite">' +
                    '<div class="cheer-badge" aria-hidden="true">' + CHEER_CHECK + '</div>' +
                    '<h2 id="cheer-title">ألف مبروك</h2>' +
                    '<p id="cheer-line" class="cheer-line">لقد أتممت <strong>' + escapeHtml(c.title) + '</strong></p>' +
                    '<button class="cheer-ok" type="button" data-cheer="close">تم</button>' +
                '</div>' +
                '<div class="cheer-confetti" aria-hidden="true">' + pieces + '</div>';
            root.appendChild(wrap);
            cheerTimer = setTimeout(closeCheer, 12000);
        }

        /* ---------- install button ---------- */
        /* One permanent button, on every view. It installs the app when it can, and
           once the app is installed it says where the icon lives, because that is
           the thing people lose right after they install. */
        function mobileBrowser() {
            try {
                if (window.matchMedia && window.matchMedia('(max-width: 820px)').matches) return true;
                if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) return true;
            } catch (e) {}
            return false;
        }

        function installMode() {
            if (isStandalone() || installInstalled) return whereHidden() ? 'none' : 'installed';
            if (installPrompt) return 'prompt';
            if (iosBrowser()) return 'ios';
            if (mobileBrowser()) return 'manual';
            return 'none';
        }

        function updateInstall() {
            var slot = root.querySelector('.installbar');
            if (!slot) return;
            var mode = installMode();
            var show = mode !== 'none';
            var installed = mode === 'installed';
            slot.hidden = !show;
            slot.setAttribute('data-mode', mode);
            var label = root.querySelector('.install-label');
            var ico = root.querySelector('.install-ico');
            var x = root.querySelector('.install-x');
            if (label) label.textContent = installed ? 'الأيقونة على الشاشة الرئيسية' : 'ثبّت التطبيق';
            if (ico) ico.innerHTML = installed ? ICON_HOME : ICON_DOWNLOAD;
            if (x) x.hidden = !installed;
            if (!show) setAway(false);
            document.body.classList.toggle('install-on', show);
        }

        function runInstallPrompt() {
            var e = installPrompt;
            installPrompt = null;            /* a prompt event can only be used once */
            try { e.prompt(); } catch (err) {}
            var choice = e.userChoice;
            if (choice && typeof choice.then === 'function') {
                choice.then(function (c) {
                    if (c && c.outcome === 'accepted') {
                        installInstalled = true;
                        writeInstallPref({ hideUntil: Date.now() + INSTALLED_MS });
                    }
                    updateInstall();
                }, function () {
                    updateInstall();
                });
            }
            updateInstall();
        }

        /* The button steps aside while you scroll down or tap through a dhikr, and
           comes back when you scroll up or stop. Top and bottom of the page keep it. */
        var away = false;
        var awayTimer = null;
        var lastY = 0;
        var acc = 0;

        function setAway(next) {
            if (away === next) return;
            away = next;
            var slot = root.querySelector('.installbar');
            if (slot) slot.classList.toggle('away', next);
        }

        function comeBack(delay) {
            if (awayTimer) clearTimeout(awayTimer);
            awayTimer = setTimeout(function () { awayTimer = null; setAway(false); }, delay);
        }

        function onScroll() {
            var y = window.pageYOffset || document.documentElement.scrollTop || 0;
            var vh = window.innerHeight || 0;
            var docH = Math.max(document.body.scrollHeight, document.documentElement.scrollHeight);
            var delta = y - lastY;
            lastY = y;
            if (y <= 48 || y + vh >= docH - 48) {          /* top or bottom: always there */
                acc = 0;
                if (awayTimer) { clearTimeout(awayTimer); awayTimer = null; }
                setAway(false);
                return;
            }
            if ((delta > 0 && acc < 0) || (delta < 0 && acc > 0)) acc = 0;   /* direction flipped */
            acc += delta;
            if (acc > 12) setAway(true);
            else if (acc < -12) setAway(false);
            comeBack(420);                                  /* stopped scrolling */
        }

        /* A tap on a card is someone counting: keep the button out of the way. */
        function countingQuiet() {
            setAway(true);
            comeBack(2200);
        }

        var sheetReturnFocus = null;

        /* ---------- تنبيهات الأذكار ---------- */
        function notifyPrefs() {
            try {
                if (window.AdhkarNotify && window.AdhkarNotify.prefs) return window.AdhkarNotify.prefs();
            } catch (e) {}
            return {};
        }

        function notifyRow(cat, label, time) {
            var on = notifyPrefs()[cat] === true;
            return '<div class="notify-row">' +
                '<div class="notify-txt"><span class="notify-name">' + label + '</span>' +
                '<span class="notify-time">' + time + '</span></div>' +
                '<button class="notify-toggle' + (on ? ' on' : '') + '" type="button" role="switch"' +
                ' data-notify="' + cat + '" aria-checked="' + (on ? 'true' : 'false') + '"' +
                ' aria-label="تنبيه ' + label + '"><span class="knob"></span></button>' +
                '</div>';
        }

        function setNotifyStatus(text) {
            var el = root.querySelector('.notify-status');
            if (!el) return;
            el.textContent = text || '';
            el.hidden = !text;
        }

        function openNotify() {
            var wrap = root.querySelector('.notify-wrap');
            if (!wrap) return;
            sheetReturnFocus = document.activeElement;
            wrap.hidden = false;
            document.body.style.overflow = 'hidden';
            setNotifyStatus('');
            /* بنحمّل SDK هنا بس — الزائر اللي فتح اللوحة ناوي يستخدم التنبيهات،
               والتحميل بدري بيخلّي طلب الإذن يطلع من نفس لمسة الزرار. */
            if (window.AdhkarNotify && window.AdhkarNotify.warm) window.AdhkarNotify.warm();
            var close = wrap.querySelector('.sheet-close');
            if (close && close.focus) close.focus();
        }

        function closeNotify() {
            var wrap = root.querySelector('.notify-wrap');
            if (!wrap || wrap.hidden) return;
            wrap.hidden = true;
            document.body.style.overflow = '';
            if (sheetReturnFocus && sheetReturnFocus.focus) {
                try { sheetReturnFocus.focus(); } catch (e) {}
            }
            sheetReturnFocus = null;
        }

        function toggleNotify(btn) {
            var cat = btn.getAttribute('data-notify');
            var want = !btn.classList.contains('on');
            btn.disabled = true;
            setNotifyStatus('');
            var job = (window.AdhkarNotify && window.AdhkarNotify.set)
                ? window.AdhkarNotify.set(cat, want)
                : Promise.resolve({ ok: false, reason: 'error' });
            /* لو الزائر ساب رسالة المتصفح من غير ما يرد، الزرار مايفضلش مقفول */
            var settled = false;
            var guard = window.setTimeout(function () {
                if (settled) return;
                btn.disabled = false;
                setNotifyStatus('لسه مستنيين موافقتك على التنبيهات من المتصفح.');
            }, 25000);
            job.then(function (res) {
                settled = true;
                window.clearTimeout(guard);
                btn.disabled = false;
                var on = !!(res && res.ok) && want;
                btn.classList.toggle('on', on);
                btn.setAttribute('aria-checked', on ? 'true' : 'false');
                if (!res || !res.ok) {
                    if (res && res.reason === 'denied') setNotifyStatus('التنبيهات مقفولة من إعدادات المتصفح. افتح إعدادات الموقع في المتصفح وفعّل الإشعارات.');
                    else if (res && res.reason === 'dismissed') setNotifyStatus('مفيش موافقة على التنبيهات. جرّب تاني واختار «السماح».');
                    else if (res && res.reason === 'browser') setNotifyStatus('المتصفح ده مش بيدعم التنبيهات. جرّب كروم أو حدّث المتصفح. (كود 1)');
                    else if (res && res.reason === 'load') setNotifyStatus('مش قادرين نحمّل التنبيهات، يمكن مانع إعلانات أو نت ضعيف. جرّب تاني. (كود 2)');
                    else if (res && res.reason === 'sw') setNotifyStatus('التنبيهات مش راضية تتفعّل على المتصفح ده. جرّب تاني أو افتح الموقع من كروم. (كود 3)');
                    else if (res && res.reason === 'unsupported') setNotifyStatus('المتصفح ده مش بيدعم التنبيهات. على الآيفون: ضيف الموقع للشاشة الرئيسية وافتحه من الأيقونة. (كود 1)');
                    else setNotifyStatus('التنبيهات لسه بتتظبط على الموقع. جرّب تاني بعد شوية. (كود 4)');
                }
            }, function () {
                settled = true;
                window.clearTimeout(guard);
                btn.disabled = false;
                setNotifyStatus('مش قادرين نشغّل التنبيهات دلوقتي. جرّب تاني بعد شوية.');
            });
        }

        function step(icon, html) {
            return '<li><span class="step-ico" aria-hidden="true">' + icon + '</span><span>' + html + '</span></li>';
        }

        /* The sheet behind the button. Its words change with the device: the iOS
           share menu, another browser's menu, or where the installed icon lives. */
        function sheetContent(mode) {
            if (mode === 'installed') {
                return {
                    title: 'التطبيق على شاشتك الرئيسية',
                    desc: 'إنت دلوقتي جوه التطبيق نفسه. ترجعله في أي وقت من الأيقونة اللي اسمها «أذكار المسلم».',
                    steps: step(ICON_HOME, 'على <strong>الآيفون</strong>: اسحب لتحت في الشاشة الرئيسية، أو افتح مكتبة التطبيقات وابحث عن <strong>أذكار المسلم</strong>.') +
                        step(ICON_HOME, 'على <strong>أندرويد</strong>: افتح <strong>قائمة التطبيقات</strong> (اسحب لتحت من الشاشة الرئيسية) وهتلاقيها باسم <strong>أذكار المسلم</strong>.') +
                        step(ICON_CHECK, 'لو مسحتها بالغلط، ثبّتها تاني من نفس اللينك: <strong>azkarak.com</strong>.'),
                    note: ''
                };
            }
            if (mode === 'ios') {
                return {
                    title: 'ثبّت التطبيق على الآيفون',
                    desc: iosBrowser() === 'safari'
                        ? 'من سفاري، تلات خطوات وبس:'
                        : 'إنت فاتح الموقع جوه تطبيق تاني. افتحه في سفاري الأول: اضغط زر المشاركة واختار «فتح في سفاري»، وبعدها:',
                    steps: step(ICON_SHARE, 'اضغط زر <strong>المشاركة</strong> (المربع اللي طالع منه سهم لفوق) في شريط سفاري اللي تحت.') +
                        step(ICON_ADD, 'اختار <strong>«إضافة إلى الشاشة الرئيسية»</strong> من القايمة.') +
                        step(ICON_CHECK, 'اضغط <strong>«إضافة»</strong> في أعلى الشاشة، وهتلاقي الأيقونة على موبايلك.'),
                    note: 'لو كنت ثبّتته قبل كده، هتلاقي الأيقونة باسم «أذكار المسلم» على الشاشة الرئيسية.'
                };
            }
            return {
                title: 'ثبّت التطبيق على موبايلك',
                desc: 'من المتصفح اللي فاتح بيه الموقع، خطوتين وبس:',
                steps: step(ICON_DOTS, 'اضغط قائمة المتصفح <strong>⋮</strong> (التلات نقط) في أعلى أو أسفل الشاشة.') +
                    step(ICON_ADD, 'اختار <strong>«تثبيت التطبيق»</strong> أو <strong>«إضافة إلى الشاشة الرئيسية»</strong>.') +
                    step(ICON_CHECK, 'اضغط <strong>«تثبيت»</strong>، وهتلاقي الأيقونة على موبايلك باسم <strong>أذكار المسلم</strong>.'),
                note: 'لو كنت ثبّتته قبل كده، هتلاقي الأيقونة باسم «أذكار المسلم» على الشاشة الرئيسية أو في قائمة التطبيقات.'
            };
        }

        function openSheet() {
            var wrap = root.querySelector('.sheet-wrap:not(.notify-wrap)');
            if (!wrap) return;
            var mode = installMode();
            var c = sheetContent(mode === 'installed' ? 'installed' : (mode === 'ios' ? 'ios' : 'manual'));
            var title = wrap.querySelector('h2');
            var desc = wrap.querySelector('.sheet-desc');
            var steps = wrap.querySelector('.steps');
            var note = wrap.querySelector('.sheet-note');
            if (title) title.textContent = c.title;
            if (desc) desc.textContent = c.desc;
            if (steps) steps.innerHTML = c.steps;
            if (note) { note.innerHTML = c.note; note.hidden = !c.note; }
            sheetReturnFocus = document.activeElement;
            wrap.hidden = false;
            document.body.style.overflow = 'hidden';
            var close = wrap.querySelector('.sheet-close');
            if (close && close.focus) close.focus();
        }

        function closeSheet() {
            var wrap = root.querySelector('.sheet-wrap:not(.notify-wrap)');
            if (!wrap || wrap.hidden) return;
            wrap.hidden = true;
            document.body.style.overflow = '';
            if (sheetReturnFocus && sheetReturnFocus.focus) {
                try { sheetReturnFocus.focus(); } catch (e) {}
            }
            sheetReturnFocus = null;
        }

        function onDocKey(e) {
            if (e.key === 'Escape' || e.key === 'Esc') { closeCheer(); closeSheet(); closeNotify(); }
        }

        /* ---------- views ---------- */
        function chip(href, label, on) {
            return '<a class="chip' + (on ? ' on' : '') + '" href="#' + href + '" data-route="' + href + '">' + label + '</a>';
        }

        function homeView() {
            var q = state.query.trim();
            var html = '<div class="chips">' +
                chip('/c/27', 'أذكار الصباح', false) +
                chip('/c/133', 'أذكار المساء', false) +
                chip('/c/135', 'التحصين', false) +
                chip('/c/28', 'أذكار النوم', false) +
                chip('/c/1', 'الاستيقاظ', false) +
                chip('/favs', 'المفضلة', false) +
                '</div>';
            if (q) return html + searchView(q);
            html += '<div class="listhead"><h2>الأقسام</h2><span class="count">' + chapters.length + ' قسمًا</span></div>';
            html += '<div class="rows">';
            chapters.forEach(function (c) {
                html += '<a class="row" href="#/c/' + c.id + '" data-route="/c/' + c.id + '">' +
                    '<span class="num">' + c.id + '</span>' +
                    '<span class="ttl">' + escapeHtml(c.title) + '</span>' +
                    '<span class="cnt">' + c.items.length + '</span>' +
                    '<span class="dots">›</span></a>';
            });
            html += '</div>';
            return html;
        }

        function searchView(q) {
            var nq = normalize(q);
            if (!nq) return '';
            var chaptersHit = [], itemsHit = [];
            for (var i = 0; i < index.length; i++) {
                var e = index[i];
                if (e.ntext.indexOf(nq) === -1) continue;
                if (e.type === 'chapter') chaptersHit.push(e);
                else itemsHit.push(e);
            }
            if (!chaptersHit.length && !itemsHit.length) {
                return '<div class="empty">لا نتائج لـ «' + escapeHtml(q) + '»<br><span style="font-size:13px">جرّب كلمة أقصر، مثل: سفر، مطر، هم</span></div>';
            }
            var html = '';
            if (chaptersHit.length) {
                html += '<div class="listhead"><h2>أقسام</h2><span class="count">' + chaptersHit.length + '</span></div><div class="rows">';
                chaptersHit.slice(0, 8).forEach(function (c) {
                    html += '<a class="row" href="#/c/' + c.id + '" data-route="/c/' + c.id + '">' +
                        '<span class="num">' + c.id + '</span>' +
                        '<span class="ttl">' + escapeHtml(c.title) + '</span>' +
                        '<span class="dots">›</span></a>';
                });
                html += '</div>';
            }
            if (itemsHit.length) {
                html += '<div class="listhead"><h2>أذكار فيها «' + escapeHtml(q) + '»</h2><span class="count">' + itemsHit.length + '</span></div>';
                itemsHit.slice(0, 40).forEach(function (it) {
                    html += '<a class="res" href="#/c/' + it.ch + '/' + it.n + '" data-route="/c/' + it.ch + '/' + it.n + '">' +
                        '<span class="where">' + escapeHtml(it.title) + '</span>' +
                        '<span class="snip">' + snippet(it.text, nq) + '</span></a>';
                });
                if (itemsHit.length > 40) html += '<div class="empty">وفيه ' + (itemsHit.length - 40) + ' نتيجة أخرى، جرّب كلمة أدق.</div>';
            }
            return html;
        }

        function snippet(text, nq) {
            var m = normalizeWithMap(text);
            var pos = m.text.indexOf(nq);
            if (pos === -1) return escapeHtml(text.slice(0, 120)) + (text.length > 120 ? '…' : '');
            var startOrig = m.map[Math.max(0, pos - 40)] || 0;
            var endIdx = Math.min(m.map.length - 1, pos + nq.length + 60);
            var endOrig = m.map[endIdx] != null ? m.map[endIdx] + 1 : text.length;
            var a = m.map[pos], b = m.map[Math.min(pos + nq.length - 1, m.map.length - 1)] + 1;
            var pre = (startOrig > 0 ? '…' : '') + escapeHtml(text.slice(startOrig, a));
            var mid = '<mark>' + escapeHtml(text.slice(a, b)) + '</mark>';
            var post = escapeHtml(text.slice(b, endOrig)) + (endOrig < text.length ? '…' : '');
            return pre + mid + post;
        }

        function chapterView(id, focusN) {
            var c = byId[String(id)];
            if (!c) return '<div class="empty">القسم غير موجود. <a href="#/" data-route="/">ارجع للرئيسية</a></div>';
            var done = 0;
            c.items.forEach(function (it) { if (getCount(c.id, it.n) >= it.count) done++; });
            var html = '<div class="cbar"><a class="back" href="#/" data-route="/" aria-label="رجوع">' + BACK_ICON + '</a><h2>' + escapeHtml(c.title) + '</h2></div>' +
                '<div class="chapter-meta">' + c.items.length + ' ذكرًا · أتممت ' + done + '</div>' +
                '<div class="bar"><span style="width:' + Math.round((done / c.items.length) * 100) + '%"></span></div>';
            c.items.forEach(function (it) {
                var k = key(c.id, it.n);
                var n = getCount(c.id, it.n);
                var isDone = n >= it.count;
                var isFav = !!saved.favs[k];
                html += '<article class="card' + (isDone ? ' done' : '') + '" data-key="' + k + '" data-ch="' + c.id + '" data-n="' + it.n + '" data-max="' + it.count + '" aria-label="' + escapeHtml(c.title) + '، الذكر رقم ' + it.n + '">' +
                    '<div class="card-top"><span class="card-num">' + it.n + '</span>' +
                    '<button class="card-fav' + (isFav ? ' on' : '') + '" data-act="fav" aria-pressed="' + (isFav ? 'true' : 'false') + '" aria-label="حفظ في المفضلة">' + (isFav ? '★' : '☆') + '</button></div>' +
                    '<p class="dhikr">' + escapeHtml(it.text) + '</p>' +
                    (it.src ? '<p class="card-src">' + escapeHtml(it.src) + '</p>' : '') +
                    '<div class="card-foot">' +
                    '<button type="button" class="pill card-count" aria-label="العد">' + (isDone ? 'تم ✓' : (n + ' من ' + it.count)) + '</button>' +
                    (it.count > 1 ? '<span class="rep">التكرار: ' + it.count + '</span>' : '') +
                    '<span class="hint">' + (isDone ? DONE_HINT : 'اضغط على البطاقة للعد') + '</span>' +
                    '<button class="card-reset" data-act="reset" aria-label="إعادة هذا الذكر">↺ إعادة</button>' +
                    '</div>' +
                    '<div class="card-share-row"><button class="card-share" type="button" data-act="share">' + ICON_SHARE + 'شارك الذكر كصورة</button></div>' +
                    '</article>';
            });
            return html;
        }

        function favView() {
            var keys = Object.keys(saved.favs).filter(function (k) { return saved.favs[k]; });
            if (!keys.length) {
                return '<div class="cbar"><a class="back" href="#/" data-route="/" aria-label="رجوع">' + BACK_ICON + '</a><h2>المفضلة</h2></div>' +
                    '<div class="empty">لا شيء في المفضلة بعد.<br><span style="font-size:13px">اضغط النجمة في أي ذكر لحفظه هنا.</span></div>';
            }
            var html = '<div class="cbar"><a class="back" href="#/" data-route="/" aria-label="رجوع">' + BACK_ICON + '</a><h2>المفضلة</h2></div>' +
                '<div class="chapter-meta">' + keys.length + ' ذكرًا محفوظًا</div>';
            keys.forEach(function (k) {
                var p = k.split(':');
                var c = byId[p[0]];
                var it = findItem(p[0], parseInt(p[1], 10));
                if (!c || !it) return;
                html += '<a class="res" href="#/c/' + c.id + '/' + it.n + '" data-route="/c/' + c.id + '/' + it.n + '">' +
                    '<span class="where">' + escapeHtml(c.title) + '</span>' +
                    '<span class="snip">' + escapeHtml(it.text.slice(0, 140)) + (it.text.length > 140 ? '…' : '') + '</span></a>';
            });
            return html;
        }

        function render() {
            var view = root.querySelector('#view');
            if (!view) return;
            var r = state.route;
            var tab = tabOf(r);
            var extra = root.querySelector('#extra');
            var nav = root.querySelector('.tabbar');
            if (nav) {
                Array.prototype.forEach.call(nav.querySelectorAll('.tab'), function (a) {
                    var on = a.getAttribute('data-tab') === tab;
                    a.classList.toggle('on', on);
                    if (on) a.setAttribute('aria-current', 'page');
                    else a.removeAttribute('aria-current');
                });
            }
            document.body.setAttribute('data-tab', tab);
            if (extra) {
                extra.hidden = tab === 'home';
                view.hidden = tab !== 'home';
                if (tab !== 'home' && window.AdhkarExtras) window.AdhkarExtras.render(r, extra);
            }
            var m;
            if (tab !== 'home') {
                /* شاشة من الشاشات الجديدة: محتواها بيترسم في #extra، والشاشة الأولى بتفضل زي ما هي */
            } else if ((m = r.match(/^\/c\/(\d+)(?:\/(\d+))?/))) view.innerHTML = chapterView(m[1], m[2] ? parseInt(m[2], 10) : null);
            else if (r === '/favs') view.innerHTML = favView();
            else view.innerHTML = homeView();

            if (m && m[2]) {
                var target = view.querySelector('.card[data-n="' + m[2] + '"]');
                if (target) {
                    target.classList.add('flash');
                    var y = target.getBoundingClientRect().top + window.pageYOffset - 70;
                    window.scrollTo(0, Math.max(0, y));
                }
            }
            var q = root.querySelector('.search');
            if (q && q.value !== state.query) q.value = state.query;
            var clr = root.querySelector('.search-clear');
            if (clr) clr.hidden = !state.query;
        }

        var TAB_HOME = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z"/></svg>';
        var TAB_BEADS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.2"/><circle cx="12" cy="3.8" r="1.5"/><circle cx="17.8" cy="6.2" r="1.5"/><circle cx="20.2" cy="12" r="1.5"/><circle cx="17.8" cy="17.8" r="1.5"/><circle cx="12" cy="20.2" r="1.5"/><circle cx="6.2" cy="17.8" r="1.5"/><circle cx="3.8" cy="12" r="1.5"/><circle cx="6.2" cy="6.2" r="1.5"/></svg>';
        var TAB_CLOCK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>';

        var TAB_ZAKAT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4.5" y="3.5" width="15" height="17" rx="2.5"/><path d="M8 7.5h8"/><path d="M8.2 12h.01M12 12h.01M15.8 12h.01M8.2 15.6h.01M12 15.6h.01M15.8 15.6h.01"/></svg>';

        /* ---------- shell ---------- */
        function shell() {
            root.innerHTML =
                '<div class="app">' +
                '<header class="top"><div class="brand"><h1>أذكار المسلم</h1>' +
                '<p class="sub">أذكار وأدعية من الكتاب والسنة</p></div>' +
                '<div class="top-actions">' +
                '<button class="notify-btn" type="button" aria-label="تنبيهات الأذكار" aria-haspopup="dialog">' + ICON_BELL + '</button>' +
                '<button class="sound-btn" type="button" aria-label="قفل صوت العدّاد">' + SOUND_ON_ICON + '</button>' +
                '<button class="theme-btn" type="button" aria-label="تبديل الوضع الليلي">☾</button></div></header>' +
                '<div class="searchwrap"><input class="search" type="search" inputmode="search" placeholder="ابحث في الأذكار أو الأقسام" aria-label="بحث" autocomplete="off" spellcheck="false">' +
                '<button class="search-clear" type="button" aria-label="مسح البحث" hidden>×</button></div>' +
                '<main id="view"></main>' +
                '<main id="extra" hidden></main>' +
                /* السطر بتاع الصدقة الجارية بيظهر في كل الصفحات، وباقي الفوتر على الرئيسية بس
                   (views.css بيخفيه برّه الرئيسية بالكلاس fh). */
                '<footer class="foot"><span class="fh">النصوص من كتاب <strong>حصن المسلم</strong> للشيخ سعيد بن علي بن وهف القحطاني، من موقع ' +
                '<a href="https://www.hisnmuslim.com" target="_blank" rel="noopener noreferrer">hisnmuslim.com</a>.</span><br class="fh">' +
                '<span class="fh">العدّادات محفوظة في متصفحك فقط، ولا تُرسل إلى أي مكان. لا إعلانات ولا تتبّع.</span>' +
                '<p class="dedication">صدقة جارية باسم المرحوم قدري صبحي سليمان</p>' +
                '<br class="fh"><button class="resetall fh" type="button">تصفير عدّادات اليوم</button>' +
                '</footer></div>' +
                '<nav class="tabbar" aria-label="أقسام الموقع">' +
                    '<a class="tab" data-tab="home" href="#/" data-route="/"><span class="tab-ico">' + TAB_HOME + '</span>الرئيسية</a>' +
                    '<a class="tab" data-tab="tasbih" href="#/tasbih" data-route="/tasbih"><span class="tab-ico">' + TAB_BEADS + '</span>المسبحة</a>' +
                    '<a class="tab" data-tab="prayer" href="#/prayer" data-route="/prayer"><span class="tab-ico">' + TAB_CLOCK + '</span>المواقيت</a>' +
                    '<a class="tab" data-tab="zakat" href="#/zakat" data-route="/zakat"><span class="tab-ico">' + TAB_ZAKAT + '</span>الزكاة</a>' +
                '</nav>' +
                '<div class="installbar" hidden>' +
                    '<div class="install-box">' +
                        '<div class="install-row">' +
                            '<button class="install-go" type="button">' +
                                '<span class="install-ico" aria-hidden="true">' + ICON_DOWNLOAD + '</span>' +
                                '<span class="install-label">ثبّت التطبيق</span>' +
                            '</button>' +
                            '<button class="install-x" type="button" aria-label="إخفاء" hidden>×</button>' +
                        '</div>' +
                    '</div>' +
                '</div>' +
                '<div class="sheet-wrap" hidden>' +
                    '<div class="sheet-bd" aria-hidden="true"></div>' +
                    '<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title" aria-describedby="sheet-desc">' +
                        '<div class="sheet-grab" aria-hidden="true"></div>' +
                        '<h2 id="sheet-title">ثبّت التطبيق على الآيفون</h2>' +
                        '<p id="sheet-desc" class="sheet-desc">من سفاري، تلات خطوات وبس:</p>' +
                        '<ol class="steps">' +
                            '<li><span class="step-ico" aria-hidden="true">' + ICON_SHARE + '</span><span>اضغط زر <strong>المشاركة</strong> في شريط سفاري اللي تحت.</span></li>' +
                            '<li><span class="step-ico" aria-hidden="true">' + ICON_ADD + '</span><span>اختار <strong>«إضافة إلى الشاشة الرئيسية»</strong> من القايمة.</span></li>' +
                            '<li><span class="step-ico" aria-hidden="true">' + ICON_CHECK + '</span><span>اضغط <strong>«إضافة»</strong> في أعلى الشاشة، وهتلاقي الأيقونة على موبايلك.</span></li>' +
                        '</ol>' +
                        '<p class="sheet-note" hidden></p>' +
                        '<button class="sheet-close" type="button">تمام</button>' +
                    '</div>' +
                '</div>' +
                '<div class="sheet-wrap notify-wrap" hidden>' +
                    '<div class="sheet-bd" aria-hidden="true"></div>' +
                    '<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="notify-title">' +
                        '<div class="sheet-grab" aria-hidden="true"></div>' +
                        '<h2 id="notify-title">تنبيهات الأذكار</h2>' +
                        '<p class="sheet-desc">اختار اللي تحب ننبّهك بيه كل يوم. تقدر تقفل أي واحدة في أي وقت.</p>' +
                        '<div class="notify-list">' +
                            notifyRow('morning', 'أذكار الصباح', '٦:٣٠ ص') +
                            notifyRow('evening', 'أذكار المساء', '٤:٠٠ م') +
                            notifyRow('sleep', 'أذكار النوم', '١٠:٠٠ م') +
                        '</div>' +
                        '<p class="notify-status" hidden></p>' +
                        '<button class="sheet-close" type="button">تمام</button>' +
                    '</div>' +
                '</div>';
        }

        var currentTheme = 'light';

        function applyTheme(theme) {
            currentTheme = theme === 'dark' ? 'dark' : 'light';
            document.documentElement.setAttribute('data-theme', currentTheme);
            var btn = document.querySelector('.theme-btn');
            if (btn) {
                btn.textContent = currentTheme === 'dark' ? '\u2600' : '\u263E';
                btn.setAttribute('aria-pressed', currentTheme === 'dark' ? 'true' : 'false');
                btn.setAttribute('aria-label', currentTheme === 'dark' ? 'التبديل إلى الوضع النهاري' : 'التبديل إلى الوضع الليلي');
            }
        }

        function initTheme() {
            if (saved.theme === 'dark' || saved.theme === 'light') return saved.theme;
            var stored = null;
            try { stored = window.localStorage.getItem('adhkar.theme'); } catch (e) {}
            if (stored) return stored;
            try {
                if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) return 'dark';
            } catch (e) {}
            return 'light';
        }

        /* ---------- events ---------- */
        function onClick(e) {
            var t = e.target;

            if (t.closest && t.closest('.install-go')) {
                e.preventDefault();
                if (installMode() === 'prompt') runInstallPrompt();
                else openSheet();
                return;
            }

            if (t.closest && t.closest('.install-x')) {
                e.preventDefault();
                try { window.localStorage.setItem(WHERE_KEY, '1'); } catch (err) {}
                updateInstall();
                return;
            }

            if (t.closest && t.closest('.notify-btn')) {
                e.preventDefault();
                openNotify();
                return;
            }

            if (t.closest && t.closest('.notify-toggle')) {
                e.preventDefault();
                toggleNotify(t.closest('.notify-toggle'));
                return;
            }

            if (t.closest && t.closest('.notify-wrap') && (t.closest('.sheet-close') || t.closest('.sheet-bd'))) {
                e.preventDefault();
                closeNotify();
                return;
            }

            if (t.closest && (t.closest('.sheet-close') || t.closest('.sheet-bd'))) {
                e.preventDefault();
                closeSheet();
                return;
            }

            if (t.closest && t.closest('[data-cheer]')) {
                e.preventDefault();
                closeCheer();
                return;
            }

            var routeEl = t.closest ? t.closest('[data-route]') : null;
            var actEl = t.closest ? t.closest('[data-act]') : null;

            if (actEl) {
                e.preventDefault();
                e.stopPropagation();
                var card = actEl.closest('.card');
                if (!card) return;
                var ch = parseInt(card.getAttribute('data-ch'), 10);
                var n = parseInt(card.getAttribute('data-n'), 10);
                if (actEl.getAttribute('data-act') === 'share') {
                    var selected = findItem(ch, n);
                    var chapter = byId[String(ch)];
                    if (selected && chapter && window.AdhkarShareCard) window.AdhkarShareCard.open(selected, chapter.title, actEl);
                } else if (actEl.getAttribute('data-act') === 'fav') {
                    var k = key(ch, n);
                    saved.favs[k] = !saved.favs[k];
                    persist();
                    actEl.classList.toggle('on', !!saved.favs[k]);
                    actEl.textContent = saved.favs[k] ? '★' : '☆';
                    actEl.setAttribute('aria-pressed', saved.favs[k] ? 'true' : 'false');
                } else {
                    resetItem(ch, n);
                }
                return;
            }

            if (t.closest && t.closest('.sound-btn')) {
                e.preventDefault();
                var wantSound = !soundOn;
                saved.sound = wantSound;
                persist();
                try { window.localStorage.setItem('adhkar.sound', wantSound ? 'on' : 'off'); } catch (e2) {}
                applySound(wantSound);
                if (wantSound) playSound('tap');
                return;
            }

            if (t.closest && t.closest('.theme-btn')) {
                var next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
                applyTheme(next);
                saved.theme = next;
                persist();
                try { window.localStorage.setItem('adhkar.theme', next); } catch (e2) {}
                return;
            }

            if (t.closest && t.closest('.search-clear')) {
                state.query = '';
                var inp = root.querySelector('.search');
                if (inp) { inp.value = ''; inp.focus(); }
                render();
                return;
            }

            if (t.closest && t.closest('.resetall')) {
                var btn = t.closest('.resetall');
                if (!state.armed) {
                    state.armed = true;
                    btn.classList.add('armed');
                    btn.textContent = 'متأكد؟ اضغط مرة أخرى للتصفير';
                    state.armTimer = setTimeout(function () {
                        state.armed = false;
                        btn.classList.remove('armed');
                        btn.textContent = 'تصفير عدّادات اليوم';
                    }, 4000);
                    return;
                }
                clearTimeout(state.armTimer);
                state.armed = false;
                saved.counts = {};
                persist();
                btn.classList.remove('armed');
                btn.textContent = 'تم التصفير';
                setTimeout(function () { btn.textContent = 'تصفير عدّادات اليوم'; }, 1500);
                render();
                return;
            }

            var cardEl = t.closest ? t.closest('.card') : null;
            if (cardEl) {
                e.preventDefault();
                countingQuiet();
                bump(parseInt(cardEl.getAttribute('data-ch'), 10), parseInt(cardEl.getAttribute('data-n'), 10), parseInt(cardEl.getAttribute('data-max'), 10));
                return;
            }

            if (routeEl) {
                e.preventDefault();
                navigate(routeEl.getAttribute('data-route'));
                return;
            }
        }

        var searchTimer = null;
        function onInput(e) {
            if (!e.target.classList || !e.target.classList.contains('search')) return;
            var v = e.target.value;
            clearTimeout(searchTimer);
            searchTimer = setTimeout(function () {
                state.query = v;
                if (state.query.trim() && state.route !== '/') {
                    navigate('/', useHash);
                } else {
                    render();
                }
            }, 120);
        }

        function mount() {
            applyTheme(initTheme());
            shell();
            applySound(initSound());
            preloadSounds();
            render();
            applyTheme(currentTheme);
            installWatchers.push(updateInstall);
            updateInstall();
            document.addEventListener('keydown', onDocKey);
            root.addEventListener('click', onClick);
            root.addEventListener('input', onInput);
            lastY = window.pageYOffset || 0;
            window.addEventListener('scroll', onScroll, { passive: true });
            if (useHash) window.addEventListener('hashchange', onHashChange);
            if (useHash && window.location.hash) { state.route = parseHash(); render(); }
            /* The landing page is already counted by gtag's own page_view; only a deep
               link into a chapter or a tab needs a page_view of its own here. */
            if (state.route === '/') trackedRoute = '/';
            else trackRoute(state.route);
        }

        function unmount() {
            var i = installWatchers.indexOf(updateInstall);
            if (i > -1) installWatchers.splice(i, 1);
            document.removeEventListener('keydown', onDocKey);
            closeCheer();
            closeSheet();
            document.body.classList.remove('install-on');
            root.removeEventListener('click', onClick);
            root.removeEventListener('keydown', onKeyDown);
            root.removeEventListener('input', onInput);
            window.removeEventListener('scroll', onScroll);
            if (awayTimer) { clearTimeout(awayTimer); awayTimer = null; }
            if (useHash) window.removeEventListener('hashchange', onHashChange);
            root.innerHTML = '';
        }

        return {
            mount: mount,
            unmount: unmount,
            getState: function () { return JSON.parse(JSON.stringify(saved)); }
        };
    }

    var current = null;

    window.AdhkarSite = {
        mount: function (root, options) {
            if (!root) return;
            if (current) { try { current.unmount(); } catch (e) {} }
            current = createApp(root, options);
            current.mount();
            return current;
        },
        unmount: function () {
            if (current) { try { current.unmount(); } catch (e) {} current = null; }
        },
        getState: function () { return current ? current.getState() : null; }
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', autoMount);
    } else {
        autoMount();
    }

    function autoMount() {
        var el = document.getElementById('adhkar-root');
        if (el && !el.getAttribute('data-mounted')) {
            el.setAttribute('data-mounted', '1');
            window.AdhkarSite.mount(el, {});
        }
    }
})();
