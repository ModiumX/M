// =====================================================================
// pwa.js - تطبيق العميل (PWA): يعرض ملف الخطة اللي بيطلع من المحرر
// =====================================================================
// ---------- تثبيت التطبيق (PWA) ----------
let deferredInstallPrompt = null;
const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
const isIos = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
// متصفحات داخل التطبيقات (واتساب/فيسبوك/انستجرام) مش بتدعم التثبيت
const isInAppBrowser = /FBAN|FBAV|Instagram|Line\/|Snapchat|TikTok|; wv\)/i.test(navigator.userAgent);

window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    const mh = document.getElementById('manual-hint');
    if (mh) mh.style.display = 'none'; // النافذة التلقائية جاهزة، مفيش داعي للخطوات اليدوية
});
window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    const modal = document.getElementById('install-modal');
    if (modal) modal.style.display = 'none';
    const btn = document.getElementById('install-app-btn');
    if (btn) btn.style.display = 'none';
});

document.addEventListener('DOMContentLoaded', () => {
    const installModal = document.getElementById('install-modal');
    const installNowBtn = document.getElementById('install-now-btn');
    const installLaterBtn = document.getElementById('install-later-btn');
    const installAppBtn = document.getElementById('install-app-btn');
    const iosHint = document.getElementById('ios-hint');
    const manualHint = document.getElementById('manual-hint');

    const updateHints = () => {
        if (iosHint) iosHint.style.display = isIos ? 'block' : 'none';
        if (manualHint) {
            if (isIos || deferredInstallPrompt) { manualHint.style.display = 'none'; return; }
            manualHint.innerHTML = isInAppBrowser
                ? '⚠️ إنت فاتح الرابط من داخل تطبيق (واتساب/فيسبوك..). اضغط <strong>⋮</strong> واختر <strong>"فتح في المتصفح"</strong> (كروم) وبعدها ثبّت التطبيق.'
                : 'من قائمة المتصفح <strong>⋮</strong> اختر <strong>"تثبيت التطبيق"</strong> أو <strong>"إضافة إلى الشاشة الرئيسية"</strong>.';
            manualHint.style.display = 'block';
        }
    };

    const showInstallModal = () => {
        if (isStandalone || !installModal) return; // التطبيق مثبّت بالفعل
        if (iosHint) iosHint.style.display = isIos ? 'block' : 'none';
        updateHints();
        installModal.style.display = 'flex';
    };

    if (installNowBtn) installNowBtn.addEventListener('click', async () => {
        if (deferredInstallPrompt) {
            deferredInstallPrompt.prompt();
            const { outcome } = await deferredInstallPrompt.userChoice;
            deferredInstallPrompt = null;
            if (outcome === 'accepted') installModal.style.display = 'none';
        } else {
            // مفيش نافذة تثبيت تلقائية (آيفون أو متصفح تاني): نعرض الخطوات اليدوية
            updateHints();
        }
    });
    if (installLaterBtn) installLaterBtn.addEventListener('click', () => { installModal.style.display = 'none'; });
    if (installAppBtn) {
        if (!isStandalone) installAppBtn.style.display = 'inline-block';
        installAppBtn.addEventListener('click', showInstallModal);
    }

    const pwaAddBtn = document.getElementById('add-plan-pwa-btn');
    const pwaInput = document.getElementById('pwa-file-input');
    const pwaContentArea = document.getElementById('pwa-content-area');
    const initialSetup = document.getElementById('initial-setup');
    const dbManagement = document.getElementById('db-management');

    // مفاتيح التخزين اللي بتتحفظ/تتسترجع في نسخة الـ DB
    const isPwaKey = (key) => key.startsWith('pwa-val-') || key.startsWith('pwa-workout-');

    // ---------- تصدير / استيراد الأوزان (JSON) ----------
    const exportDatabase = () => {
        const data = {};
        Object.keys(localStorage).forEach(key => {
            if (isPwaKey(key)) data[key] = localStorage.getItem(key);
        });
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `plan_database_${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    };

    const importDatabase = (event) => {
        const file = event.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const data = JSON.parse(e.target.result);
                Object.keys(data).forEach(key => {
                    if (isPwaKey(key)) localStorage.setItem(key, data[key]);
                });
                alert('تم استعادة الأوزان والعدات بنجاح! سيتم تحديث الصفحة الآن.');
                location.reload();
            } catch (err) {
                alert('خطأ في قراءة ملف قاعدة البيانات.');
            }
        };
        reader.readAsText(file);
    };

    // زر الأدمن اتشال من تطبيق العميل
    const adminBtn = document.getElementById('admin-login-btn');
    if (adminBtn) adminBtn.remove();

    // ---------- تفعيل أشرطة المجموعات (ملفات الخطة الجديدة) ----------
    const initWorkoutControls = (root) => {
        const updateDisplay = (block) => {
            const id = block.dataset.workoutId;
            const slider = block.querySelector('.set-slider');
            const current = slider.value;
            block.querySelector('.current-set-number').textContent = current;
            const saved = JSON.parse(localStorage.getItem('pwa-workout-' + id) || '{}');
            const setData = saved[current] || { weight: '0', reps: '0' };
            const meal = block.closest('.meal-block');
            const w = meal.querySelector('[data-type="weight"]');
            const r = meal.querySelector('[data-type="reps"]');
            if (w) w.textContent = setData.weight;
            if (r) r.textContent = setData.reps;
        };

        root.querySelectorAll('.workout-controls').forEach(block => {
            updateDisplay(block);
            block.querySelector('.set-slider').addEventListener('input', () => updateDisplay(block));
            block.closest('.meal-block').addEventListener('input', (e) => {
                if (!e.target.isContentEditable || !e.target.dataset.type) return;
                const id = block.dataset.workoutId;
                const current = block.querySelector('.set-slider').value;
                const saved = JSON.parse(localStorage.getItem('pwa-workout-' + id) || '{}');
                if (!saved[current]) saved[current] = {};
                saved[current][e.target.dataset.type] = e.target.textContent;
                localStorage.setItem('pwa-workout-' + id, JSON.stringify(saved));
            });
        });
    };

    if (!pwaAddBtn) return;

    // ---------- زر الإعدادات (فوق على الشمال) ----------
    // نتأكد إن ملف التعريف والـ Service Worker موجودين (شرط التثبيت)
    if (!document.querySelector('link[rel="manifest"]')) {
        const link = document.createElement('link');
        link.rel = 'manifest';
        link.href = 'manifest.json';
        document.head.appendChild(link);
    }
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(err => console.error(err));

    const settingsBtn = document.createElement('button');
    settingsBtn.id = 'km-settings-btn';
    settingsBtn.type = 'button';
    settingsBtn.textContent = '⚙️';
    settingsBtn.setAttribute('aria-label', 'الإعدادات');
    settingsBtn.style.cssText = 'position:fixed;left:12px;top:calc(12px + env(safe-area-inset-top, 0px));z-index:900;width:46px;height:46px;border-radius:50%;border:0;margin:0;padding:0;font-size:22px;cursor:pointer;background:rgba(255,255,255,.95);box-shadow:0 2px 10px rgba(0,0,0,.35);';

    const menu = document.createElement('div');
    menu.id = 'km-settings-menu';
    menu.dir = 'rtl';
    menu.style.cssText = 'display:none;flex-direction:column;gap:8px;position:fixed;left:12px;top:calc(66px + env(safe-area-inset-top, 0px));z-index:900;width:260px;max-width:calc(100vw - 24px);max-height:75vh;overflow:auto;padding:12px;border-radius:16px;background:#fff;color:#111;box-shadow:0 8px 28px rgba(0,0,0,.35);';
    const itemStyle = 'display:block;width:100%;box-sizing:border-box;margin:0;padding:13px 12px;border:0;border-radius:10px;background:#eef1f5;color:#111;font-family:inherit;font-size:15px;text-align:center;cursor:pointer;';

    const addToMenu = (button) => {
        if (!button) return;
        const shown = button.style.display !== 'none';
        button.style.cssText = itemStyle;
        if (!shown) button.style.display = 'none';
        menu.appendChild(button);
    };
    const newItem = (id, text) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.id = id;
        button.textContent = text;
        return button;
    };

    // فحص أسباب عدم ظهور التثبيت على هاتف العميل
    const checkInstall = async () => {
        const lines = [];
        const mark = (ok, text) => lines.push((ok ? '✅ ' : '❌ ') + text);
        mark(window.isSecureContext, 'الرابط آمن (https)');
        mark(!isInAppBrowser, 'مفتوح في متصفح حقيقي (مش من داخل تطبيق)');
        try {
            const href = document.querySelector('link[rel="manifest"]').href;
            const res = await fetch(href, { cache: 'no-store' });
            const manifest = await res.json();
            mark(res.ok, 'ملف manifest.json سليم');
            for (const icon of manifest.icons) {
                const r = await fetch(new URL(icon.src, href), { cache: 'no-store' });
                mark(r.ok && (r.headers.get('content-type') || '').indexOf('image') === 0, 'الأيقونة ' + icon.src);
            }
        } catch (err) {
            mark(false, 'ملف manifest.json أو الأيقونات غير موجودة أو فيها خطأ');
        }
        const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : null;
        mark(!!(reg && reg.active), 'ملف sw.js شغال');
        mark(!!deferredInstallPrompt, 'المتصفح جاهز لنافذة التثبيت (لو ❌ وكل اللي فوق ✅ غالباً التطبيق متثبت قبل كده)');
        lines.push('', 'الرابط: ' + location.origin + location.pathname);
        alert(lines.join('\n'));
    };

    if (!isStandalone) {
        // زر جديد بدل القديم: يفتح نافذة التثبيت على طول
        if (installAppBtn) installAppBtn.remove();
        const installItem = newItem('install-app-btn', '📲 تثبيت التطبيق');
        installItem.addEventListener('click', async () => {
            if (deferredInstallPrompt) {
                const promptEvent = deferredInstallPrompt;
                deferredInstallPrompt = null;
                promptEvent.prompt();
                await promptEvent.userChoice;
            } else if (isAppleTouch) {
                alert('على الآيفون: افتح الرابط في Safari، اضغط زر المشاركة، ثم "إضافة إلى الشاشة الرئيسية".');
            } else {
                checkInstall(); // المتصفح مش عارض التثبيت: نوضح السبب
            }
        });
        addToMenu(installItem);
        const checkItem = newItem('km-check-btn', '🔍 فحص التثبيت');
        checkItem.addEventListener('click', checkInstall);
        addToMenu(checkItem);
    }

    const showPlanItems = () => {
        addToMenu(document.getElementById('export-db-btn'));
        addToMenu(document.getElementById('import-db-btn'));
        if (dbManagement) dbManagement.style.display = 'none';
    };

    menu.addEventListener('click', () => { menu.style.display = 'none'; });
    settingsBtn.addEventListener('click', () => { menu.style.display = menu.style.display === 'none' ? 'flex' : 'none'; });
    document.addEventListener('click', (e) => {
        if (!menu.contains(e.target) && e.target !== settingsBtn) menu.style.display = 'none';
    });
    document.body.appendChild(settingsBtn);
    document.body.appendChild(menu);
    // أزرار الأوزان بتظهر في الإعدادات بعد إضافة خطة
    ['export-db-btn', 'import-db-btn'].forEach(id => {
        const button = document.getElementById(id);
        if (button) button.style.display = 'none';
    });
    if (dbManagement) dbManagement.style.display = 'none';

    // ---------- لون المتصفح على لون تصميم الخطة ----------
    const applyPlanColor = (planWindow, planBody) => {
        const css = planWindow.getComputedStyle(planBody);
        const color = (css.getPropertyValue('--accent-color') || css.getPropertyValue('--accent') || css.backgroundColor).trim();
        if (!color) return;
        document.querySelectorAll('meta[name="theme-color"]').forEach(meta => meta.remove());
        const meta = document.createElement('meta');
        meta.name = 'theme-color';
        meta.content = color;
        document.head.appendChild(meta);
        document.body.style.backgroundColor = css.backgroundColor;
        planDocClick(planBody);
    };
    // الضغط داخل الخطة يقفل قائمة الإعدادات
    const planDocClick = (planBody) => planBody.addEventListener('click', () => { menu.style.display = 'none'; });

    // ---------- صيغة botta + حفظ الخطة ----------
    const PLAN_KEY = 'km_saved_pwa_file';
    const PLAN_CACHE = 'km-plan';     // احتياطي لو الملف أكبر من مساحة localStorage

    const extractPlanBase64 = (content) => {
        const text = content.replace(/^\uFEFF/, '').trim();
        if (text.indexOf('BOTTA1') === 0) return text.slice(6).replace(/\s+/g, '');
        const old = text.match(/atob\('([^']+)'\)/); // ملفات HTML القديمة
        return old ? old[1] : null;
    };

    const decodePlan = (content) => {
        try {
            const encoded = extractPlanBase64(content);
            if (!encoded) return null;
            const doc = new DOMParser().parseFromString(decodeURIComponent(escape(atob(encoded))), 'text/html');
            return doc.querySelector('.container') && doc.querySelector('style') ? doc : null;
        } catch (err) {
            console.error('خطأ في معالجة الملف:', err);
            return null;
        }
    };

    // الملف جاي من برة، فبنشيل أي كود ممكن يكون مدسوس فيه
    const sanitize = (root) => {
        root.querySelectorAll('script, iframe, object, embed, link, meta, base').forEach(el => el.remove());
        [root].concat(Array.from(root.querySelectorAll('*'))).forEach(el => {
            Array.from(el.attributes).forEach(attr => {
                const value = attr.value.replace(/[\u0000-\u0020]/g, '').toLowerCase();
                if (/^on/i.test(attr.name) || value.indexOf('javascript:') === 0) el.removeAttribute(attr.name);
            });
        });
        return root;
    };

    const savePlan = async (content) => {
        try {
            localStorage.setItem(PLAN_KEY, content);
            if (window.caches) await caches.delete(PLAN_CACHE);
        } catch (err) {
            if (!window.caches) throw err;
            const cache = await caches.open(PLAN_CACHE);
            await cache.put('saved-plan', new Response(content));
            localStorage.removeItem(PLAN_KEY);
        }
    };

    const loadSavedPlan = async () => {
        const local = localStorage.getItem(PLAN_KEY);
        if (local || !window.caches) return local;
        const res = await (await caches.open(PLAN_CACHE)).match('saved-plan');
        return res ? res.text() : null;
    };

    const clearPlan = async () => {
        Object.keys(localStorage).forEach(key => { if (isPwaKey(key)) localStorage.removeItem(key); });
        localStorage.removeItem(PLAN_KEY);
        if (window.caches) await caches.delete(PLAN_CACHE);
    };

    // ---------- فك تشفير وعرض الخطة ----------
    const renderSavedPlan = (fileContent) => {
        try {
            const doc = decodePlan(fileContent);
            if (!doc) return false;
            const container = sanitize(doc.querySelector('.container'));
            const styles = doc.querySelector('style');

            // 1. نعرض الخطة في إطار مستقل بنفس شكل الملف الأصلي (تنسيقات التطبيق ما بتأثرش عليها)
            const fonts = Array.from(doc.querySelectorAll('link[rel="stylesheet"][href^="https://fonts.googleapis.com/"]'));
            const frame = document.createElement('iframe');
            frame.id = 'plan-frame';
            frame.title = 'الخطة';
            frame.setAttribute('scrolling', 'no');
            frame.style.cssText = 'display:block;width:100%;height:100vh;border:0;margin:0;padding:0;';
            document.body.style.margin = '0';
            document.body.style.padding = '0';
            document.body.style.display = 'block';
            document.documentElement.classList.add('plan-open');
            document.body.insertBefore(frame, document.body.firstChild);

            const planDoc = frame.contentDocument;
            planDoc.open();
            planDoc.write('<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="UTF-8">' +
                fonts.map(font => font.outerHTML).join('') + styles.outerHTML +
                '</head><body>' + container.outerHTML + '</body></html>');
            planDoc.close();
            planDoc.body.className = doc.body.className;
            const planRoot = planDoc.body;

            // ارتفاع الإطار على قد محتوى الخطة
            const fitFrame = () => {
                const css = frame.contentWindow.getComputedStyle(planRoot);
                const height = planRoot.getBoundingClientRect().height + parseFloat(css.marginTop) + parseFloat(css.marginBottom);
                frame.style.height = Math.ceil(height) + 'px';
            };
            fitFrame();
            if (window.ResizeObserver) new ResizeObserver(fitFrame).observe(planRoot);
            ['click', 'input'].forEach(type => planDoc.addEventListener(type, () => setTimeout(fitFrame, 50)));
            planDoc.addEventListener('load', fitFrame, true);
            window.addEventListener('resize', fitFrame);
            setTimeout(fitFrame, 600);

            // 2. ملفات الخطة القديمة (حقول data-id)
            planRoot.querySelectorAll('[data-id]').forEach(field => {
                const savedValue = localStorage.getItem('pwa-val-' + field.dataset.id);
                if (savedValue) field.textContent = savedValue;
            });
            planRoot.addEventListener('input', (e) => {
                if (e.target.hasAttribute && e.target.hasAttribute('data-id')) {
                    localStorage.setItem('pwa-val-' + e.target.dataset.id, e.target.textContent);
                }
            }, { passive: true });

            // 3. ملفات الخطة الجديدة (أشرطة المجموعات)
            initWorkoutControls(planRoot);

            // 4. زر تغيير الخطة
            const resetBtn = document.createElement('button');
            resetBtn.id = 'reset-plan-btn';
            resetBtn.textContent = '🔄 تغيير الخطة الحالية';
            addToMenu(resetBtn);
            showPlanItems();
            ['export-db-btn', 'import-db-btn'].forEach(id => {
                const button = document.getElementById(id);
                if (button) button.style.display = 'block';
            });
            applyPlanColor(frame.contentWindow, planRoot);

            initialSetup.style.display = 'none';
            pwaContentArea.style.display = 'none';

            // 5. الطي/الفتح + إعادة التعيين + الواتساب
            const onClick = (e) => {
                const header = e.target.closest('.day-header');
                if (header && !e.target.closest('a')) header.closest('.day-block').classList.toggle('collapsed');

                if (e.target.id === 'reset-plan-btn') {
                    if (confirm('هل تريد حذف الخطة الحالية واختيار ملف آخر؟')) {
                        clearPlan().then(() => location.reload());
                    }
                }

                const wa = e.target.closest('.whatsapp-button');
                if (wa) {
                    e.preventDefault();
                    const phone = wa.dataset.phone || '';
                    const message = wa.dataset.message ? decodeURIComponent(wa.dataset.message) : 'أهلاً كابتن، لدي استفسار بخصوص الخطة.';
                    window.open('https://wa.me/' + phone + '?text=' + encodeURIComponent(message), '_blank');
                }
            };
            planRoot.addEventListener('click', onClick);
            resetBtn.addEventListener('click', onClick);
            return true;
        } catch (err) {
            console.error('خطأ في معالجة الملف:', err);
        }
        return false;
    };

    // ---------- تعليمات إضافة الخطة حسب نوع الهاتف ----------
    // آيباد الحديث بيعرّف نفسه كأنه ماك
    const isAppleTouch = isIos || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
    const isAndroid = /Android/i.test(navigator.userAgent);

    const addHelp = () => {
        if (!initialSetup || (!isAppleTouch && !isAndroid)) return;
        const steps = isAppleTouch ? [
            'ثبّت التطبيق الأول: من Safari اضغط زر المشاركة ثم "إضافة إلى الشاشة الرئيسية".',
            'في الواتساب افتح ملف الخطة، اضغط زر المشاركة، واختر "حفظ في الملفات".',
            'افتح التطبيق من الشاشة الرئيسية واضغط زر إضافة الخطة.',
            'اختر الملف الذي ينتهي بـ .botta من "الملفات".'
        ] : [
            'ثبّت التطبيق الأول من متصفح كروم.',
            'في الواتساب افتح أو نزّل ملف الخطة.',
            'ارجع للتطبيق واضغط زر إضافة الخطة.',
            'اختر الملف من "الأخيرة" أو من مجلد WhatsApp Documents.'
        ];
        const box = document.createElement('div');
        box.id = 'plan-help';
        box.dir = 'rtl';
        box.style.cssText = 'margin:16px auto;max-width:420px;padding:14px 16px;border:1px solid rgba(128,128,128,.45);border-radius:14px;text-align:right;line-height:1.8;';
        const title = document.createElement('strong');
        title.textContent = isAppleTouch ? '📱 طريقة إضافة الخطة على الآيفون' : '📱 طريقة إضافة الخطة على الأندرويد';
        const list = document.createElement('ol');
        list.style.cssText = 'margin:8px 0 0;padding-right:20px;padding-left:0;';
        steps.forEach(text => {
            const li = document.createElement('li');
            li.textContent = text;
            list.appendChild(li);
        });
        box.appendChild(title);
        box.appendChild(list);
        initialSetup.appendChild(box);
    };

    const startUp = async () => {
        try {
            const saved = await loadSavedPlan();
            if (saved) renderSavedPlan(saved);
        } catch (err) {
            console.error(err);
        }
    };

    addHelp();
    // نفتح اختيار "الملفات" بس، من غير كاميرا ولا صور وفيديو
    pwaInput.setAttribute('accept', 'application/octet-stream,application/*,text/html,text/plain');
    pwaInput.removeAttribute('capture');
    pwaInput.removeAttribute('multiple');
    startUp();

    pwaAddBtn.addEventListener('click', () => pwaInput.click());
    pwaInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = async (event) => {
            const content = event.target.result;
            pwaInput.value = '';
            if (!renderSavedPlan(content)) {
                alert('الملف غير صحيح. اختر ملف خطة بصيغة botta.');
                return;
            }
            try {
                await savePlan(content);
            } catch (err) {
                alert('تم فتح الخطة لكن تعذر حفظها على هذا الهاتف.');
            }
            showInstallModal();
        };
        reader.readAsText(file);
    });

    const exportBtn = document.getElementById('export-db-btn');
    const importBtn = document.getElementById('import-db-btn');
    const dbFileInput = document.getElementById('db-file-input');
    if (exportBtn) exportBtn.addEventListener('click', exportDatabase);
    if (importBtn) importBtn.addEventListener('click', () => dbFileInput.click());
    if (dbFileInput) dbFileInput.addEventListener('change', importDatabase);
});
