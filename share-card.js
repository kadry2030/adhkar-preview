/* أذكار المسلم: render an ivory PNG locally, then share or save it. */
(function () {
    'use strict';
    var W = 1080, H = 1350;
    var design = {
        top: 134, bottom: 1140, side: 51, titleTop: 297, titleBottom: 382,
        bodyTop: 399, bodyBottom: 1034, extendedBottom: 1088,
        ornament: 1108, footer: 1232,
        // The source line rides under the dhikr: the body is fitted above it, never over it.
        srcGap: 40, srcCeiling: 1078, srcWidth: 860, srcMax: 34, srcMin: 24, srcLeading: 1.4,
        archShoulder: 255, archCurve: 126, archPeak: 70,
        paper: '#faf7f3', panel: '#fffdf8', ink: '#251f21',
        teal: '#315c51', sage: '#a8bbb1', gold: '#886526'
    };
    var fontReady;
    var activeDialog;
    var scriptBase = new URL('.', document.currentScript.src);

    function loadFonts() {
        if (!fontReady) {
            var load = function (family, file) {
                var face = new FontFace(family, 'url(' + new URL(file, scriptBase).href + ')');
                return face.load().then(function (loaded) { document.fonts.add(loaded); });
            };
            fontReady = Promise.all([
                load('AdhkarNaskh', 'share-noto-naskh.woff2'),
                load('AdhkarKufi', 'share-noto-kufi.woff2')
            ]).catch(function (error) { fontReady = null; throw error; });
        }
        return fontReady;
    }

    function displayText(source) {
        var text = source.trim();
        // The existing dataset wraps some complete entries in spaced editorial parentheses.
        return /^\(\s+[^()]+\s+\)$/u.test(text) ? text.slice(1, -1).trim() : text;
    }

    function wrap(ctx, text, maxWidth) {
        var result = [];
        for (var paragraph of text.split(/\r?\n/u)) {
            var start = result.length;
            var line = '';
            for (var word of paragraph.trim().split(/\s+/u)) {
                if (!word) continue;
                var next = line ? line + ' ' + word : word;
                if (ctx.measureText(next).width > maxWidth) {
                    if (!line || ctx.measureText(word).width > maxWidth) return null;
                    result.push(line);
                    line = word;
                } else line = next;
            }
            if (line && result.length > start && line.split(' ').length <= 2 && ctx.measureText(line).width < maxWidth * 0.25) {
                var prev = result[result.length - 1].split(' ');
                var balanced = prev[prev.length - 1] + ' ' + line;
                if (prev.length >= 5 && ctx.measureText(balanced).width <= maxWidth) {
                    prev.pop();
                    result[result.length - 1] = prev.join(' ');
                    line = balanced;
                }
            }
            if (line) result.push(line);
        }
        return result;
    }

    function fit(ctx, text, opts) {
        var maxHeight = opts.bottom - opts.top;
        for (var size = opts.max; size >= opts.min; size -= 1) {
            ctx.font = size + 'px ' + opts.family;
            var lines = wrap(ctx, text, opts.width);
            if (!lines || !lines.length) continue;
            var metrics = lines.map(function (line) { return ctx.measureText(line); });
            var lineHeight = Math.max(size * opts.leading, ...metrics.slice(1).map(function (m, i) {
                return m.actualBoundingBoxAscent + metrics[i].actualBoundingBoxDescent + size * 0.09;
            }));
            var ascent = metrics[0].actualBoundingBoxAscent;
            var descent = metrics[metrics.length - 1].actualBoundingBoxDescent;
            var height = ascent + (lines.length - 1) * lineHeight + descent;
            if (height <= maxHeight && metrics.every(function (m) {
                return Math.max(m.actualBoundingBoxLeft, m.actualBoundingBoxRight) * 2 <= opts.width + 12;
            })) {
                return { lines: lines, size: size, font: ctx.font, lineHeight: lineHeight,
                    baseline: opts.top + ascent + (maxHeight - height) * (opts.center ? 0.5 : 0) };
            }
        }
        return null;
    }

    // The source is one short attribution line: a collection and hadith number, or a surah and ayah.
    function sourceText(value) {
        return typeof value === 'string' ? value.replace(/\s+/gu, ' ').trim() : '';
    }

    function fitSource(ctx, text) {
        for (var size = design.srcMax; size >= design.srcMin; size -= 1) {
            ctx.font = size + 'px AdhkarNaskh';
            var lines = wrap(ctx, text, design.srcWidth);
            if (!lines || !lines.length) continue;
            var metrics = lines.map(function (line) { return ctx.measureText(line); });
            var lineHeight = size * design.srcLeading;
            var ascent = metrics[0].actualBoundingBoxAscent;
            var descent = metrics[metrics.length - 1].actualBoundingBoxDescent;
            if (metrics.every(function (m) {
                return Math.max(m.actualBoundingBoxLeft, m.actualBoundingBoxRight) * 2 <= design.srcWidth + 12;
            })) {
                return { lines: lines, font: ctx.font, lineHeight: lineHeight, ascent: ascent,
                    descent: descent, height: ascent + (lines.length - 1) * lineHeight + descent };
            }
        }
        return null;
    }

    function inkBottom(ctx, layout) {
        ctx.font = layout.font;
        var last = ctx.measureText(layout.lines[layout.lines.length - 1]);
        return layout.baseline + layout.lineHeight * (layout.lines.length - 1) + last.actualBoundingBoxDescent;
    }

    function paintText(ctx, layout, color) {
        ctx.fillStyle = color;
        ctx.font = layout.font;
        layout.lines.forEach(function (line, i) {
            ctx.fillText(line, W / 2, layout.baseline + layout.lineHeight * i);
        });
    }

    function arch(ctx) {
        var t = design.top, edge = design.side, r = W - edge, y = design.bottom;
        ctx.beginPath();
        ctx.moveTo(edge, y);
        ctx.lineTo(edge, t + design.archShoulder);
        ctx.bezierCurveTo(edge, t + design.archCurve, 340, t + design.archPeak, 540, t);
        ctx.bezierCurveTo(740, t + design.archPeak, r, t + design.archCurve, r, t + design.archShoulder);
        ctx.lineTo(r, y);
        ctx.closePath();
        ctx.fillStyle = design.panel; ctx.fill();
        ctx.strokeStyle = design.sage; ctx.lineWidth = 1.7; ctx.stroke();
    }

    function star(ctx, x, y, r) {
        var c = r * 0.17;
        ctx.beginPath(); ctx.moveTo(x, y-r);
        ctx.quadraticCurveTo(x+c,y-c,x+r,y); ctx.quadraticCurveTo(x+c,y+c,x,y+r);
        ctx.quadraticCurveTo(x-c,y+c,x-r,y); ctx.quadraticCurveTo(x-c,y-c,x,y-r);
        ctx.fillStyle = design.gold; ctx.fill();
    }

    function draw(text, category, source) {
        var canvas = document.createElement('canvas');
        canvas.width = W; canvas.height = H;
        var ctx = canvas.getContext('2d', { alpha: false });
        ctx.direction = 'rtl'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
        var title = fit(ctx, category.replace(/[\uFE70-\uFEFC]/gu, function (c) { return c.normalize('NFKC'); }), {
            top: design.titleTop, bottom: design.titleBottom, width: 700, family: 'AdhkarKufi', max: 35, min: 17, leading: 1.5, center: false
        });
        var reading = displayText(text);
        var compact = reading.length <= 160;
        // A short comma-ended clause can stand on its own without making dense entries taller.
        if (compact) reading = reading.replace(/([،؛])\s+/gu, '$1\n');
        var credit = sourceText(source) ? fitSource(ctx, sourceText(source)) : null;
        var reserve = credit ? design.srcGap + credit.height : 0;
        var bounds = { top: design.bodyTop, bottom: design.bodyBottom - reserve, width: compact ? 908 : 914,
            family: 'AdhkarNaskh', max: 124, min: 43, leading: 1.31, center: true };
        var body = fit(ctx, reading, bounds);
        if (!body) {
            body = fit(ctx, reading, Object.assign({}, bounds, { bottom: design.extendedBottom - reserve, min: 22, width: 924 }));
        }
        // A source too long to wrap is dropped rather than squeezed; the dhikr itself is never cut.
        if (!body && credit) {
            credit = null; reserve = 0;
            body = fit(ctx, reading, Object.assign({}, bounds, { bottom: design.bodyBottom })) ||
                fit(ctx, reading, Object.assign({}, bounds, { bottom: design.extendedBottom, min: 22, width: 924 }));
        }
        // Never silently truncate an entry. The caller shows an error instead of a partial PNG.
        if (!title || !body) throw new Error('Share card text does not fit');
        ctx.fillStyle = design.paper; ctx.fillRect(0, 0, W, H);
        arch(ctx);
        star(ctx, 540, 248, 12);
        paintText(ctx, title, design.teal);
        paintText(ctx, body, design.ink);
        if (credit) {
            var creditBaseline = Math.min(inkBottom(ctx, body) + design.srcGap + credit.ascent,
                design.srcCeiling - credit.height + credit.ascent);
            paintText(ctx, Object.assign({}, credit, { baseline: creditBaseline }), design.gold);
        }
        star(ctx, 540, design.ornament, 5);
        ctx.direction = 'ltr'; ctx.font = '600 35px system-ui, sans-serif'; ctx.fillStyle = design.teal;
        ctx.fillText('azkarak.com', 540, design.footer);
        return canvas;
    }

    function png(canvas) {
        return new Promise(function (resolve, reject) {
            canvas.toBlob(function (blob) {
                if (blob) resolve(blob); else reject(new Error('PNG encoding failed'));
            }, 'image/png');
        });
    }

    var filename = 'azkarak-dhikr.png';
    function canShare(file) {
        try {
            return Boolean(file && typeof navigator.share === 'function' &&
                typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] }));
        } catch (error) { return false; }
    }

    function open(item, category, trigger) {
        if (activeDialog && activeDialog.open) return;
        if (!window.HTMLDialogElement || typeof HTMLDialogElement.prototype.showModal !== 'function') {
            trigger.textContent = 'المشاركة غير متاحة في هذا المتصفح';
            return;
        }
        var dlg = document.createElement('dialog');
        dlg.className = 'share-dialog';
        dlg.setAttribute('aria-labelledby', 'share-card-heading');
        // Only static UI is HTML. The selected item and title go into canvas, not this markup.
        dlg.innerHTML = '<div class="share-head"><h2 id="share-card-heading">كارت المشاركة</h2>' +
            '<button type="button" class="share-close" aria-label="إغلاق" autofocus>×</button></div>' +
            '<p class="share-status" role="status">جاري تجهيز الصورة…</p>' +
            '<div class="share-preview"></div><div class="share-actions" hidden>' +
            '<button type="button" class="share-send" hidden>مشاركة الصورة</button>' +
            '<a class="share-download" download="azkarak-dhikr.png">حفظ الصورة</a></div>';
        var status = dlg.querySelector('.share-status'), share = dlg.querySelector('.share-send');
        var download = dlg.querySelector('.share-download'), url;
        document.body.appendChild(dlg);
        activeDialog = dlg;
        dlg.querySelector('.share-close').addEventListener('click', function () { dlg.close(); });
        dlg.addEventListener('close', function () {
            if (url) URL.revokeObjectURL(url);
            if (activeDialog === dlg) activeDialog = null;
            dlg.remove();
            if (!activeDialog && trigger.isConnected) trigger.focus({ preventScroll: true });
        });
        dlg.showModal();
        loadFonts().then(function () {
            return dlg.open ? png(draw(item.text, category, item.src)) : null;
        }).then(function (blob) {
            if (!blob || !dlg.open) return;
            url = URL.createObjectURL(blob);
            var img = document.createElement('img');
            img.src = url; img.alt = category + ': ' + item.text;
            img.width = W; img.height = H;
            dlg.querySelector('.share-preview').appendChild(img);
            download.href = url;
            var file = typeof File === 'function' ? new File([blob], filename, { type: 'image/png' }) : null;
            var supported = canShare(file);
            status.textContent = supported ? '' : 'تقدر تحفظ الصورة وتشاركها من تطبيق الصور.';
            status.hidden = supported;
            share.hidden = !supported;
            dlg.querySelector('.share-actions').hidden = false;
            // The file is already encoded, so navigator.share runs directly in the next tap.
            share.addEventListener('click', function () {
                share.disabled = true;
                var sharing;
                try { sharing = navigator.share({ files: [file] }); }
                catch (error) { sharing = Promise.reject(error); }
                sharing.catch(function (error) {
                    if (error.name === 'AbortError') return;
                    status.hidden = false;
                    status.textContent = 'المشاركة المباشرة مش متاحة. احفظ الصورة وشاركها من تطبيق الصور.';
                }).finally(function () { share.disabled = false; });
            });
        }).catch(function () {
            if (dlg.open) status.textContent = 'مقدرناش نجهز الصورة. اقفل الكارت وجرّب تاني.';
        });
    }

    window.AdhkarShareCard = { open: open };
})();
