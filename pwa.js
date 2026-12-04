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

    // ---------- دخول الأدمن (من ملف config.js) ----------
    const adminBtn = document.getElementById('admin-login-btn');
    if (adminBtn) {
        adminBtn.addEventListener('click', () => {
            const pass = prompt('الرجاء إدخال كلمة المرور لدخول لوحة الإدارة:');
            if (pass === null) return;
            if (pass === ADMIN_PASSWORD) {
                window.location.href = 'editor.html?user=' + encodeURIComponent(ADMIN_USER_KEY);
            } else {
                alert('كلمة مرور خاطئة!');
            }
        });
    }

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

    // ---------- فك تشفير وعرض الخطة ----------
    const renderSavedPlan = (fileContent) => {
        try {
            const base64Match = fileContent.match(/atob\('([^']+)'\)/);
            if (!base64Match) return false;

            const decodedHtml = decodeURIComponent(escape(atob(base64Match[1])));
            const doc = new DOMParser().parseFromString(decodedHtml, 'text/html');
            const container = doc.querySelector('.container');
            const styles = doc.querySelector('style');
            if (!container || !styles) return false;

            // 1. التنسيقات والسمات
            document.body.className = doc.body.className;
            document.documentElement.classList.add('plan-open');
            document.head.appendChild(styles.cloneNode(true));
            // تصميم الموبايل فوق أي ملف خطة (حتى القديم)
            if (!document.getElementById('plan-phone-css')) {
                const link = document.createElement('link');
                link.id = 'plan-phone-css';
                link.rel = 'stylesheet';
                link.href = 'plan-phone.css';
                document.head.appendChild(link);
            }
            pwaContentArea.innerHTML = container.outerHTML;

            // 2. ملفات الخطة القديمة (حقول data-id)
            pwaContentArea.querySelectorAll('[data-id]').forEach(field => {
                const savedValue = localStorage.getItem('pwa-val-' + field.dataset.id);
                if (savedValue) field.textContent = savedValue;
            });
            pwaContentArea.addEventListener('input', (e) => {
                if (e.target.hasAttribute && e.target.hasAttribute('data-id')) {
                    localStorage.setItem('pwa-val-' + e.target.dataset.id, e.target.textContent);
                }
            }, { passive: true });

            // 3. ملفات الخطة الجديدة (أشرطة المجموعات)
            initWorkoutControls(pwaContentArea);

            // 4. زر تغيير الخطة
            const resetBtn = document.createElement('button');
            resetBtn.id = 'reset-plan-btn';
            resetBtn.textContent = '🔄 تغيير الخطة الحالية';
            pwaContentArea.appendChild(resetBtn);

            initialSetup.style.display = 'none';
            pwaContentArea.style.display = 'block';
            if (dbManagement) dbManagement.classList.remove('hidden');

            // 5. الطي/الفتح + إعادة التعيين + الواتساب
            pwaContentArea.addEventListener('click', (e) => {
                const header = e.target.closest('.day-header');
                if (header && !e.target.closest('a')) header.closest('.day-block').classList.toggle('collapsed');

                if (e.target.id === 'reset-plan-btn') {
                    if (confirm('هل تريد حذف الخطة الحالية واختيار ملف آخر؟')) {
                        Object.keys(localStorage).forEach(key => { if (isPwaKey(key)) localStorage.removeItem(key); });
                        localStorage.removeItem('km_saved_pwa_file');
                        location.reload();
                    }
                }

                const wa = e.target.closest('.whatsapp-button');
                if (wa) {
                    e.preventDefault();
                    const phone = wa.dataset.phone || '';
                    const message = wa.dataset.message ? decodeURIComponent(wa.dataset.message) : 'أهلاً كابتن، لدي استفسار بخصوص الخطة.';
                    window.open('https://wa.me/' + phone + '?text=' + encodeURIComponent(message), '_blank');
                }
            });
            return true;
        } catch (err) {
            console.error('خطأ في معالجة الملف:', err);
        }
        return false;
    };

    // خطة محفوظة من قبل؟
    const savedFile = localStorage.getItem('km_saved_pwa_file');
    if (savedFile) renderSavedPlan(savedFile);

    pwaAddBtn.addEventListener('click', () => pwaInput.click());
    pwaInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (event) => {
            const content = event.target.result;
            if (renderSavedPlan(content)) {
                localStorage.setItem('km_saved_pwa_file', content);
                showInstallModal();
            } else {
                alert('الملف غير صحيح. يرجى اختيار ملف HTML ناتج عن المحرر.');
            }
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
