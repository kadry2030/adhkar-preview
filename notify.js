/* تنبيهات الأذكار — بيتحمّل OneSignal بس لما الزائر يفتح لوحة التنبيهات،
   ومش بيتحمّل خالص لباقي الزوار. الاختيارات بتتحفظ في المتصفح وبتتسجل على
   الاشتراك نفسه كـtags (adhkar_morning / adhkar_evening / adhkar_sleep) عشان
   كل تنبيه يروح بس للناس اللي طلبته. */
(function () {
    'use strict';

    var APP_ID = '4e4ea5e4-94da-441e-bc2f-d4cb1fdd76bb';
    var CATS = ['morning', 'evening', 'sleep'];
    var KEY = 'adhkar.notify';
    var sdk = null, loading = null;

    function prefs() {
        var out = {};
        CATS.forEach(function (c) { out[c] = false; });
        try {
            var raw = window.localStorage.getItem(KEY);
            if (raw) {
                var p = JSON.parse(raw);
                CATS.forEach(function (c) { out[c] = p[c] === true; });
            }
        } catch (e) {}
        return out;
    }

    function save(p) {
        try { window.localStorage.setItem(KEY, JSON.stringify(p)); } catch (e) {}
    }

    function tagOf(cat) { return 'adhkar_' + cat; }

    function sync() {
        if (!sdk) return Promise.resolve();
        var p = prefs();
        return Promise.all(CATS.map(function (c) {
            try { return sdk.User.addTag(tagOf(c), p[c] ? '1' : '0'); } catch (e) { return null; }
        })).catch(function () {});
    }

    /* نفس اختبار الـloader بتاع OneSignal: لو فشل، السكربت بيسجّل "Incompatible browser" ومش بيحمّل حاجة */
    function browserSupported() {
        try {
            var pushApi = (typeof PushSubscriptionOptions !== 'undefined' &&
                PushSubscriptionOptions.prototype &&
                PushSubscriptionOptions.prototype.hasOwnProperty('applicationServerKey'));
            var safariPush = (typeof window.safari !== 'undefined' && window.safari && window.safari.pushNotification);
            return !!(pushApi || safariPush);
        } catch (e) {
            return false;
        }
    }

    function log(stage, err) {
        try {
            console.warn('[adhkar-notify] stage=' + stage + ' error=' + String((err && err.message) || err || ''));
        } catch (e) {}
    }

    var LOAD_TIMEOUT_MS = 15000;
    var scriptReady = false;
    var initError = null;   /* init فشل مرة؟ منعيدهاش في نفس الصفحة */

    function startSdk() {
        return new Promise(function (resolve, reject) {
            var done = false;
            var timer = null;
            function fail(err) {
                if (done) return;
                done = true;
                if (timer) window.clearTimeout(timer);
                reject(err);
            }
            function ok(OneSignal) {
                if (done) return;
                done = true;
                if (timer) window.clearTimeout(timer);
                resolve(OneSignal);
            }

            function runInit() {
                window.OneSignalDeferred = window.OneSignalDeferred || [];
                window.OneSignalDeferred.push(async function (OneSignal) {
                    scriptReady = true;
                    try {
                        await OneSignal.init({
                            appId: APP_ID,
                            serviceWorkerPath: 'push/onesignal/OneSignalSDKWorker.js',
                            serviceWorkerParam: { scope: '/push/onesignal/' },
                            allowLocalhostAsSecureOrigin: false
                        });
                        sdk = OneSignal;
                        await sync();
                        ok(OneSignal);
                    } catch (e) {
                        initError = e;
                        fail(e);
                    }
                });
            }

            if (initError) { fail(initError); return; }

            /* على نت الموبايل البطيء الملف ممكن يتأخر؛ مانستناش للأبد */
            timer = window.setTimeout(function () { fail(new Error('timeout')); }, LOAD_TIMEOUT_MS);

            if (scriptReady) { runInit(); return; }

            var tag = document.createElement('script');
            tag.src = 'https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js';
            tag.defer = true;
            tag.onerror = function () { fail(new Error('script')); };
            document.head.appendChild(tag);
            runInit();
        });
    }

    function ensureSdk() {
        if (sdk) return Promise.resolve(sdk);
        if (loading) return loading;
        loading = startSdk().then(function (OneSignal) {
            sdk = OneSignal;
            return OneSignal;
        }, function (err) {
            loading = null;   /* فشل مؤقت؟ المحاولة الجاية تبدأ من الأول */
            throw err;
        });
        return loading;
    }

    /* إعادة المحاولة مفيدة بس لما الملف نفسه ماجاش؛ لو init فشل منعيدهاش */
    function isLoadError(err) {
        var m = String((err && err.message) || err || '');
        return m === 'script' || m === 'timeout';
    }

    /* محاولة تانية صامتة قبل ما نقول للزائر إن فيه مشكلة */
    function withRetry(fn) {
        return fn().catch(function (err) {
            if (!isLoadError(err)) throw err;
            return new Promise(function (r) { window.setTimeout(r, 1200); }).then(fn);
        });
    }

    function set(cat, on) {
        var p = prefs();
        p[cat] = on === true;
        save(p);

        if (!p[cat]) {
            return sync().then(function () { return { ok: true }; });
        }

        if (!browserSupported()) {
            p[cat] = false; save(p);
            log('browser', 'not supported');
            return Promise.resolve({ ok: false, reason: 'browser' });
        }

        return withRetry(ensureSdk).then(function (OneSignal) {
            if (!OneSignal.Notifications || !OneSignal.Notifications.isPushSupported || !OneSignal.Notifications.isPushSupported()) {
                p[cat] = false; save(p);
                return { ok: false, reason: 'unsupported' };
            }
            var ask = OneSignal.Notifications.permission
                ? Promise.resolve(true)
                : OneSignal.Notifications.requestPermission();
            return Promise.resolve(ask).then(function (granted) {
                if (!granted) {
                    p[cat] = false; save(p);
                    var blocked = false;
                    try { blocked = window.Notification && window.Notification.permission === 'denied'; } catch (e) {}
                    return { ok: false, reason: blocked ? 'denied' : 'dismissed' };
                }
                var opt = (OneSignal.User.PushSubscription.optedIn)
                    ? Promise.resolve()
                    : OneSignal.User.PushSubscription.optIn();
                return Promise.resolve(opt)
                    .then(function () { return OneSignal.User.addTag(tagOf(cat), '1'); })
                    .then(function () { return { ok: true }; });
            });
        }).catch(function (err) {
            p[cat] = false; save(p);
            var msg = String((err && err.message) || err || '');
            var reason = 'init';
            if (!browserSupported()) reason = 'browser';
            else if (msg === 'script' || msg === 'timeout') reason = 'load';
            else if (/service ?worker/i.test(msg)) reason = 'sw';
            log(reason, msg);
            try { window.AdhkarNotify.lastError = reason + ': ' + msg; } catch (e) {}
            return { ok: false, reason: reason };
        });
    }

    window.AdhkarNotify = {
        prefs: prefs,
        set: set,
        warm: function () { ensureSdk().catch(function () {}); }
    };
})();
