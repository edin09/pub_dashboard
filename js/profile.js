document.addEventListener('DOMContentLoaded', () => {

    /* =========================================
       0. BACKEND KONEKCIJA
    ========================================= */
    const API_BASE = (window.PREVODILAC_API_BASE || 'http://localhost:3000') + '/api/profile';

    async function apiRequest(path, options = {}) {
        let res;
        try {
            res = await fetch(API_BASE + path, options);
        } catch (networkErr) {
            throw new Error('Server nije dostupan (' + API_BASE + '). Provjeri da li je backend pokrenut.');
        }
        let data = null;
        try { data = await res.json(); } catch (e) { /* npr. prazan odgovor */ }
        if (!res.ok || (data && data.success === false)) {
            throw new Error((data && data.message) || `HTTP ${res.status}`);
        }
        return data;
    }

    /* =========================================
       1. ELEMENTI
    ========================================= */
    const inputs = {
        firstName: document.getElementById('input-first-name'),
        lastName: document.getElementById('input-last-name'),
        email: document.getElementById('input-email'),
        phone: document.getElementById('input-phone'),
        role: document.getElementById('input-role'),
        agency: document.getElementById('input-agency'),
        address: document.getElementById('input-address'),
        idBroj: document.getElementById('input-id-broj'),
        pdvBroj: document.getElementById('input-pdv-broj'),
        languages: document.getElementById('input-languages')
    };

    const saveAllBtn = document.getElementById('save-all-btn');
    const saveToast = document.getElementById('save-toast');
    const deleteAccountBtn = document.getElementById('delete-account-btn');

    const displayName = document.getElementById('display-name');
    const displayRole = document.getElementById('display-role');

    const avatarInitials = document.getElementById('avatar-initials');
    const avatarImg = document.getElementById('avatar-img');
    const avatarUploadBtn = document.getElementById('avatar-upload-btn');
    const avatarInput = document.getElementById('avatar-input');
    const removeAvatarBtn = document.getElementById('remove-avatar-btn');

    const toggleSwitches = document.querySelectorAll('.toggle-switch[data-pref]');

    const currentPwInput = document.getElementById('input-current-password');
    const newPwInput = document.getElementById('input-new-password');
    const confirmPwInput = document.getElementById('input-confirm-password');
    const pwMismatchMsg = document.getElementById('password-mismatch-msg');
    const changePasswordBtn = document.getElementById('change-password-btn');

    /* =========================================
       2. PRIKAZ PROFILA
    ========================================= */
    function initials(first, last) {
        const a = (first || '').trim()[0] || '';
        const b = (last || '').trim()[0] || '';
        return (a + b).toUpperCase() || '—';
    }

    function populateForm(profile) {
        Object.keys(inputs).forEach(key => {
            if (inputs[key] && profile[key] !== undefined && profile[key] !== null) {
                inputs[key].value = profile[key];
            }
        });

        if (displayName) displayName.textContent = `${profile.firstName || ''} ${profile.lastName || ''}`.trim();
        if (displayRole) displayRole.textContent = `${profile.role || ''} · ${profile.agency || ''}`;

        if (profile.avatarDataUrl) {
            avatarImg.src = profile.avatarDataUrl;
            avatarImg.classList.remove('hidden');
            avatarInitials.classList.add('hidden');
            removeAvatarBtn.classList.remove('hidden');
        } else {
            avatarImg.classList.add('hidden');
            avatarImg.removeAttribute('src');
            avatarInitials.textContent = initials(profile.firstName, profile.lastName);
            avatarInitials.classList.remove('hidden');
            removeAvatarBtn.classList.add('hidden');
        }

        toggleSwitches.forEach(btn => {
            const key = btn.dataset.pref;
            const active = !!(profile.notifications && profile.notifications[key]);
            btn.classList.toggle('active', active);
        });
    }

    async function loadProfile() {
        try {
            const data = await apiRequest('/');
            populateForm(data.profile);
        } catch (err) {
            alert('Ne mogu učitati profil: ' + err.message);
        }
    }

    /* =========================================
       3. SNIMANJE (LIČNI + AGENCIJA PODACI + NOTIFIKACIJE)
    ========================================= */
    if (saveAllBtn) {
        saveAllBtn.addEventListener('click', async (e) => {
            e.preventDefault();

            const payload = {};
            Object.keys(inputs).forEach(key => {
                if (inputs[key]) payload[key] = inputs[key].value.trim();
            });

            const notifications = {};
            toggleSwitches.forEach(btn => {
                notifications[btn.dataset.pref] = btn.classList.contains('active');
            });
            payload.notifications = notifications;

            try {
                const data = await apiRequest('/', {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });
                populateForm(data.profile);
                showToastNotification();
            } catch (err) {
                alert('Greška prilikom snimanja: ' + err.message);
            }
        });
    }

    function showToastNotification() {
        if (!saveToast) return;
        saveToast.classList.remove('hidden');
        saveToast.classList.add('flex');
        setTimeout(() => {
            saveToast.classList.remove('flex');
            saveToast.classList.add('hidden');
        }, 3000);
    }

    /* =========================================
       4. TOGGLE PREKIDAČI (notifikacije)
    ========================================= */
    toggleSwitches.forEach(btn => {
        btn.addEventListener('click', () => btn.classList.toggle('active'));
    });

    /* =========================================
       5. AVATAR (UPLOAD / UKLANJANJE)
    ========================================= */
    if (avatarUploadBtn && avatarInput) {
        avatarUploadBtn.addEventListener('click', () => avatarInput.click());

        avatarInput.addEventListener('change', function () {
            const file = this.files[0];
            this.value = '';
            if (!file) return;

            const reader = new FileReader();
            reader.onload = async () => {
                try {
                    const data = await apiRequest('/avatar', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ dataUrl: reader.result })
                    });
                    populateForm(data.profile);
                    showToastNotification();
                } catch (err) {
                    alert('Greška prilikom uploada slike: ' + err.message);
                }
            };
            reader.onerror = () => alert('Ne mogu pročitati sliku.');
            reader.readAsDataURL(file);
        });
    }

    if (removeAvatarBtn) {
        removeAvatarBtn.addEventListener('click', async () => {
            try {
                const data = await apiRequest('/avatar', { method: 'DELETE' });
                populateForm(data.profile);
            } catch (err) {
                alert('Greška: ' + err.message);
            }
        });
    }

    /* =========================================
       6. PROMJENA LOZINKE
    ========================================= */
    if (changePasswordBtn) {
        changePasswordBtn.addEventListener('click', async (e) => {
            e.preventDefault();

            const current = currentPwInput ? currentPwInput.value : '';
            const nova = newPwInput ? newPwInput.value : '';
            const potvrda = confirmPwInput ? confirmPwInput.value : '';

            if (nova !== potvrda) {
                pwMismatchMsg.classList.remove('hidden');
                return;
            }
            pwMismatchMsg.classList.add('hidden');

            try {
                await apiRequest('/password', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ currentPassword: current, newPassword: nova })
                });
                currentPwInput.value = '';
                newPwInput.value = '';
                confirmPwInput.value = '';
                showToastNotification();
            } catch (err) {
                alert('Greška: ' + err.message);
            }
        });
    }

    /* =========================================
       7. PRIKAZ / SAKRIVANJE LOZINKE
    ========================================= */
    document.querySelectorAll('.toggle-pw-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const targetId = btn.getAttribute('data-target');
            if (!targetId) return;
            const inputEl = document.getElementById(targetId);
            if (!inputEl) return;
            if (inputEl.type === 'password') {
                inputEl.type = 'text';
                btn.classList.add('text-black');
            } else {
                inputEl.type = 'password';
                btn.classList.remove('text-black');
            }
        });
    });

    /* =========================================
       8. BRISANJE NALOGA (RESET NA FABRIČKO)
    ========================================= */
    if (deleteAccountBtn) {
        deleteAccountBtn.addEventListener('click', async (e) => {
            e.preventDefault();
            const confirmDelete = confirm('Da li ste sigurni da želite trajno obrisati profil? Svi podaci na serveru biće vraćeni na fabričke.');
            if (!confirmDelete) return;

            try {
                await apiRequest('/', { method: 'DELETE' });
                alert('Profil je resetovan na fabričke postavke.');
                window.location.reload();
            } catch (err) {
                alert('Greška: ' + err.message);
            }
        });
    }

    /* =========================================
       9. INICIJALNO UČITAVANJE
    ========================================= */
    loadProfile();
});