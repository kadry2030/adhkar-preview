/* أذكار المسلم — صوت الأذان في شاشة المواقيت.
   ملف مستقل؛ extras.js بيرسم شاشة المواقيت، والملف ده بيحط زرار «شغّل الأذان»
   تحتها، وبيجرّب يشغّل الأذان لوحده لما يدخل وقت صلاة والصفحة مفتوحة.
   المتصفح بيمنع الصوت من غير لمسة من المستخدم، فالتشغيل التلقائي بيتوقف على إذنه
   — والزرار هو الطريق المضمون. */
(function () {
    'use strict';

    var VERSION = '2';
    var SRC = 'adhan.mp3';
    var KEY_AUTO = 'adhkar.adhan.auto';
    var KEY_DONE = 'adhkar.adhan.done';
    var PRAY_KEY = 'adhkar.prayer.v1';
    var TZ = 'Africa/Cairo';
    var DUE_WINDOW = 180; /* ثواني: لو الصفحة اتفتحت متأخرة أكتر من كده، مبنشغّلش تلقائي */
    var PRAYERS = [
        ['fajr', 'الفجر'], ['dhuhr', 'الظهر'], ['asr', 'العصر'],
        ['maghrib', 'المغرب'], ['isha', 'العشاء']
    ];
    var AR = '٠١٢٣٤٥٦٧٨٩';

    var ICON_PLAY = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="M16 9a4 4 0 0 1 0 6"/><path d="M19 6a8 8 0 0 1 0 12"/></svg>';
    var ICON_STOP = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="7" y="7" width="10" height="10" rx="2"/></svg>';

    var audio = null;
    var panel = null;
    var btn = null;
    var note = null;
    var pill = null;
    var auto = true;
    var want = false;      /* المستخدم طالب تشغيل دلوقتي (بيمنع فتح الصوت الصامت إنه يقفل التشغيل) */
    var unlocked = false;
    var blocked = false;
    var due = null;        /* { key, name } الصلاة اللي دخل وقتها والصفحة مفتوحة */
    var mounted = false;

    function lsGet(k, d) {
        try { var v = window.localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; }
    }
    function lsSet(k, v) { try { window.localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

    function ar(v) { return String(v).replace(/[0-9]/g, function (d) { return AR[+d]; }); }

    function cairoNow() {
        var now = new Date();
        try {
            var parts = new Intl.DateTimeFormat('en-GB', {
                timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit',
                hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false
            }).formatToParts(now);
            var o = {};
            parts.forEach(function (p) { o[p.type] = p.value; });
            return {
                y: parseInt(o.year, 10), m: parseInt(o.month, 10), d: parseInt(o.day, 10),
                secs: (parseInt(o.hour, 10) % 24) * 3600 + parseInt(o.minute, 10) * 60 + parseInt(o.second, 10)
            };
        } catch (e) {
            return {
                y: now.getFullYear(), m: now.getMonth() + 1, d: now.getDate(),
                secs: now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds()
            };
        }
    }

    function todayTimes(now) {
        var c = lsGet(PRAY_KEY, null);
        if (!c || c.y !== now.y || c.m !== now.m || !c.days) return null;
        return c.days[now.d] || null;
    }

    function fmt12(minutes) {
        if (minutes == null) return '—';
        var h = Math.floor(minutes / 60) % 24, m = minutes % 60;
        var suffix = h < 12 ? 'ص' : 'م';
        var h12 = h % 12; if (h12 === 0) h12 = 12;
        return ar(h12 + ':' + (m < 10 ? '0' + m : m)) + ' ' + suffix;
    }

    function nextOne(now) {
        var t = todayTimes(now);
        if (!t) return null;
        for (var i = 0; i < PRAYERS.length; i++) {
            var at = t[PRAYERS[i][0]];
            if (at != null && at * 60 > now.secs) return { key: PRAYERS[i][0], name: PRAYERS[i][1], at: at };
        }
        return null;
    }

    /* ---------- الصوت ---------- */

    function ensureAudio() {
        if (audio) return audio;
        if (typeof window.Audio === 'undefined') return null;
        audio = new window.Audio(SRC);
        audio.preload = 'auto';
        audio.volume = 0.95;
        audio.addEventListener('play', paint);
        audio.addEventListener('pause', paint);
        audio.addEventListener('ended', function () {
            want = false;
            try { audio.currentTime = 0; } catch (e) {}
            paint();
        });
        audio.addEventListener('error', function () {
            want = false;
            setNote('مش قادر أحمّل ملف الأذان — اتأكد من النت أو حدّث الصفحة.');
            paint();
        });
        return audio;
    }

    function isPlaying() { return !!(audio && !audio.paused && !audio.ended); }

    function play(autoStart) {
        var a = ensureAudio();
        if (!a) { setNote('المتصفح ده مش بيدعم تشغيل الصوت.'); return; }
        want = true;
        a.muted = false;
        try { if (a.ended || (a.duration && a.currentTime >= a.duration)) a.currentTime = 0; } catch (e) {}
        var p = a.play();
        if (p && typeof p.catch === 'function') {
            p.catch(function (err) {
                want = false;
                /* NotAllowedError: المتصفح منع التشغيل من غير لمسة — بنقولها بصراحة. */
                if (autoStart) blocked = true;
                paint();
            });
        }
        paint();
    }

    function stop() {
        want = false;
        blocked = false;
        if (!audio) { paint(); return; }
        try { audio.pause(); audio.currentTime = 0; } catch (e) {}
        paint();
    }

    function toggle() {
        if (isPlaying()) stop(); else { blocked = false; play(false); }
    }

    /* فتح قناة الصوت بأول لمسة على الصفحة (بصمت) — عشان التشغيل التلقائي يبقى ممكن بعدين.
       لو المستخدم دوس «شغّل الأذان» في نفس اللمسة، بنسيب التشغيل شغّال ومبنقفلوش. */
    function unlock() {
        if (unlocked) return;
        unlocked = true;
        var a = ensureAudio();
        if (!a) return;
        a.muted = true;
        var p = a.play();
        function back() {
            if (want) { a.muted = false; return; }
            try { a.pause(); a.currentTime = 0; } catch (e) {}
            a.muted = false;
            paint();
        }
        if (p && typeof p.then === 'function') p.then(back).catch(function () { a.muted = false; });
        else back();
    }

    ['pointerdown', 'touchstart', 'keydown'].forEach(function (ev) {
        document.addEventListener(ev, unlock, { once: true, passive: true });
    });

    /* ---------- واجهة ---------- */

    function setNote(text) { if (note) note.textContent = text; }

    function buildPanel() {
        var box = document.createElement('div');
        box.className = 'adhan-box';
        box.setAttribute('data-adhan', VERSION);

        btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'adhan-btn';
        btn.addEventListener('click', toggle);

        var autoBox = document.createElement('label');
        autoBox.className = 'adhan-auto';
        var cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.checked = auto;
        cb.addEventListener('change', function () {
            auto = cb.checked;
            lsSet(KEY_AUTO, auto);
            paint();
        });
        autoBox.appendChild(cb);
        autoBox.appendChild(document.createTextNode(' شغّله لوحده مع وقت الصلاة'));

        note = document.createElement('p');
        note.className = 'adhan-note';

        box.appendChild(btn);
        box.appendChild(autoBox);
        box.appendChild(note);
        return box;
    }

    function ensurePill() {
        if (pill) return pill;
        pill = document.createElement('button');
        pill.type = 'button';
        pill.className = 'adhan-pill';
        pill.textContent = 'أوقف الأذان';
        pill.addEventListener('click', stop);
        document.body.appendChild(pill);
        return pill;
    }

    function paint() {
        var playing = isPlaying();
        if (btn) {
            var label = playing ? 'أوقف الأذان' : 'شغّل الأذان';
            if (btn.getAttribute('data-state') !== label) {
                btn.innerHTML = (playing ? ICON_STOP : ICON_PLAY) + '<span>' + label + '</span>';
                btn.setAttribute('data-state', label);
                btn.setAttribute('aria-pressed', playing ? 'true' : 'false');
            }
            btn.classList.toggle('on', playing);
            btn.classList.toggle('ring', !playing && blocked);
        }
        if (note) {
            var text;
            if (playing) {
                text = due ? 'بيتشغّل أذان ' + due.name + '.' : 'الأذان شغّال.';
            } else if (due && blocked) {
                text = 'حان وقت صلاة ' + due.name + ' — المتصفح منع التشغيل التلقائي، دوس «شغّل الأذان».';
            } else if (due) {
                text = 'حان وقت صلاة ' + due.name + '. دوس «شغّل الأذان».';
            } else {
                var np = nextOne(cairoNow());
                text = np
                    ? 'الأذان الجاي: ' + np.name + ' ' + fmt12(np.at) + '. المتصفح مش بيشغّل الصوت لوحده من غير لمسة، فالزرار فوق هو اللي مضمون.'
                    : 'المتصفح مش بيشغّل الصوت لوحده من غير لمسة، فالزرار فوق هو اللي مضمون.';
            }
            if (note.textContent !== text) note.textContent = text;
        }
        ensurePill().classList.toggle('show', playing && !mounted);
    }

    function mount() {
        var body = document.getElementById('pray-body');
        var on = !!body;
        mounted = on;
        if (!on) {
            if (panel && panel.parentNode) panel.parentNode.removeChild(panel);
            if (pill) pill.classList.remove('show');
            return;
        }
        if (!panel) panel = buildPanel();
        if (panel.previousElementSibling !== body || panel.parentNode !== body.parentNode) {
            body.parentNode.insertBefore(panel, body.nextSibling);
        }
        paint();
    }

    /* ---------- وقت الصلاة ---------- */

    function checkDue() {
        var now = cairoNow();
        var t = todayTimes(now);
        if (!t) return;
        var stamp = now.y + '-' + now.m + '-' + now.d;
        var live = null;
        for (var i = 0; i < PRAYERS.length; i++) {
            var key = PRAYERS[i][0];
            var at = t[key];
            if (at == null) continue;
            var start = at * 60;
            if (now.secs >= start && now.secs < start + DUE_WINDOW) {
                live = { key: key, name: PRAYERS[i][1] };
                var id = stamp + '|' + key;
                if (lsGet(KEY_DONE, '') !== id) {
                    lsSet(KEY_DONE, id);
                    due = live;
                    blocked = false;
                    if (auto) play(true);
                    paint();
                }
                break;
            }
        }
        /* وقت الصلاة عدّى من غير ما الصفحة تتفتح: بنشيل حالة «حان الوقت» القديمة. */
        if (due && !live) { due = null; blocked = false; paint(); }
    }

    function boot() {
        auto = lsGet(KEY_AUTO, true) !== false;
        var style = document.createElement('style');
        style.setAttribute('data-adhan-style', VERSION);
        style.textContent = [
            '.adhan-box{margin:14px 0 0;padding:14px 14px 12px;border:1px solid var(--hair);border-radius:var(--radius);background:var(--card);box-shadow:var(--shadow);text-align:center}',
            '.adhan-btn{display:inline-flex;align-items:center;gap:8px;font:inherit;font-size:15px;font-weight:700;color:#fff;background:var(--teal);border:0;border-radius:999px;padding:11px 22px;cursor:pointer}',
            '.adhan-btn svg{width:18px;height:18px}',
            '.adhan-btn.on{background:var(--ink-2)}',
            '.adhan-btn.ring{animation:adhanRing 1.8s ease-in-out infinite}',
            '@keyframes adhanRing{0%,100%{box-shadow:0 0 0 0 var(--teal-soft)}50%{box-shadow:0 0 0 7px var(--teal-soft)}}',
            '.adhan-auto{display:inline-flex;align-items:center;gap:6px;margin:11px 0 0;font-size:12.5px;color:var(--ink-2);cursor:pointer}',
            '.adhan-auto input{width:15px;height:15px;accent-color:var(--teal)}',
            '.adhan-note{margin:8px 2px 0;font-size:12px;color:var(--ink-3);line-height:1.75}',
            '.adhan-pill{position:fixed;left:50%;bottom:calc(74px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:60;display:none;font:inherit;font-size:14px;font-weight:700;color:#fff;background:var(--teal);border:0;border-radius:999px;padding:11px 20px;box-shadow:0 6px 20px rgba(0,0,0,.25);cursor:pointer}',
            '.adhan-pill.show{display:block}',
            '@media (prefers-reduced-motion: reduce){.adhan-btn.ring{animation:none}}'
        ].join('\n');
        document.head.appendChild(style);

        var root = document.getElementById('adhkar-root') || document.body;
        try {
            new MutationObserver(function () { mount(); }).observe(root, { childList: true, subtree: true });
        } catch (e) {}
        mount();
        window.setInterval(function () { mount(); checkDue(); }, 1000);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', boot);
    } else {
        boot();
    }
})();
