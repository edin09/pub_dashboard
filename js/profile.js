document.addEventListener('DOMContentLoaded', () => {

    // Ključ pod kojim ćemo čuvati profil u localStorage-u
    const STORAGE_KEY = 'prevodilac_os_profile';

    // Podrazumijevani (mock) podaci u slučaju da je aplikacija tek pokrenuta
    const defaultData = {
        firstName: 'Amra',
        lastName: 'Krupa',
        email: 'info@prevodilac.ba',
        phone: '+387 61 123 456',
        company: 'Prevodilac OS',
        bio: 'Sudski tumač i prevodilac za njemački i engleski jezik.',
        settings: {
            'toggle-email': true,
            'toggle-autosave': false,
            'toggle-darkmode': false
        }
    };

    // Selektori za tekstualna polja (Prilagodi ID-jeve ako se razlikuju u html-u)
    const inputs = {
        firstName: document.getElementById('input-first-name') || document.getElementById('first-name'),
        lastName: document.getElementById('input-last-name') || document.getElementById('last-name'),
        email: document.getElementById('input-email') || document.getElementById('email'),
        phone: document.getElementById('input-phone') || document.getElementById('phone'),
        company: document.getElementById('input-company') || document.getElementById('company'),
        bio: document.getElementById('input-bio') || document.getElementById('bio')
    };

    // Ostali UI elementi
    const toggleSwitches = document.querySelectorAll('.toggle-switch');
    const saveProfileBtn = document.getElementById('save-profile-btn');
    const saveToast = document.getElementById('save-toast');
    const deleteAccountBtn = document.getElementById('delete-account-btn');

    /* =========================================
       1. INICIJALNO UCITAVANJE PODATAKA
    ========================================= */
    function getProfileData() {
        const data = localStorage.getItem(STORAGE_KEY);
        if (!data) {
            // Ako baza ne postoji, kreiramo je sa početnim demo podacima
            localStorage.setItem(STORAGE_KEY, JSON.stringify(defaultData));
            return defaultData;
        }
        return JSON.parse(data);
    }

    function populateForm() {
        const data = getProfileData();

        // Popunjavanje input polja
        if (inputs.firstName && data.firstName) inputs.firstName.value = data.firstName;
        if (inputs.lastName && data.lastName) inputs.lastName.value = data.lastName;
        if (inputs.email && data.email) inputs.email.value = data.email;
        if (inputs.phone && data.phone) inputs.phone.value = data.phone;
        if (inputs.company && data.company) inputs.company.value = data.company;
        if (inputs.bio && data.bio) inputs.bio.value = data.bio;

        // Popunjavanje toggle prekidača
        toggleSwitches.forEach(btn => {
            const toggleId = btn.id;
            if (toggleId && data.settings && data.settings[toggleId] !== undefined) {
                if (data.settings[toggleId]) {
                    btn.classList.add('active');
                } else {
                    btn.classList.remove('active');
                }
            }
        });
    }

    /* =========================================
       2. EDIT I SPAŠAVANJE (MOCK BACKEND UPDATE)
    ========================================= */
    if (saveProfileBtn) {
        saveProfileBtn.addEventListener('click', (e) => {
            e.preventDefault(); // Sprečava reload stranice kod form submission-a

            // Skupljanje stanja svih toggle prekidača
            const currentSettings = {};
            toggleSwitches.forEach(btn => {
                if (btn.id) {
                    currentSettings[btn.id] = btn.classList.contains('active');
                }
            });

            // Kreiranje objekta sa novim vrijednostima iz formi
            const updatedData = {
                firstName: inputs.firstName ? inputs.firstName.value.trim() : '',
                lastName: inputs.lastName ? inputs.lastName.value.trim() : '',
                email: inputs.email ? inputs.email.value.trim() : '',
                phone: inputs.phone ? inputs.phone.value.trim() : '',
                company: inputs.company ? inputs.company.value.trim() : '',
                bio: inputs.bio ? inputs.bio.value.trim() : '',
                settings: currentSettings
            };

            // Upisivanje u lokalnu bazu podataka
            localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedData));

            // Pokretanje pop-up obavještenja
            showToastNotification();
        });
    }

    // Prikazivanje i sakrivanje ugrađenog toast-a
    function showToastNotification() {
        if (!saveToast) return;

        // Zamjena 'hidden' klase sa 'flex' radi Tailwind rasporeda ikone i teksta
        saveToast.classList.remove('hidden');
        saveToast.classList.add('flex');

        // Automatsko zatvaranje nakon 3 sekunde
        setTimeout(() => {
            saveToast.classList.remove('flex');
            saveToast.classList.add('hidden');
        }, 3000);
    }

    /* =========================================
       3. BRISANJE PROFILA (MOCK DELETE DATA)
    ========================================= */
    if (deleteAccountBtn) {
        deleteAccountBtn.addEventListener('click', (e) => {
            e.preventDefault();

            const confirmDelete = confirm('Da li ste sigurni da želite trajno obrisati profil? Svi lokalni podaci biće obrisani, a postavke vraćene na fabričke.');

            if (confirmDelete) {
                // Brisanje specifičnog ključa profila
                localStorage.removeItem(STORAGE_KEY);

                // Opcionalno: Ako želiš očistiti i ostale fajlove/kalendar, otkomentariši liniju ispod:
                // localStorage.clear();

                alert('Profil je uspješno obrisan. Sistem će se osvježiti.');
                
                // Osvježavanje stranice vraća formu na fabričko prazno ili defaultno stanje
                window.location.reload();
            }
        });
    }

    /* =========================================
       4. INTERAKCIJA ZA TOGGLE PREKIDAČE
    ========================================= */
    toggleSwitches.forEach(btn => {
        btn.addEventListener('click', () => {
            btn.classList.toggle('active');
        });
    });

    /* =========================================
       5. PRIKAZ I SAKRIVANJE LOZINKE
    ========================================= */
    const togglePwBtns = document.querySelectorAll('.toggle-pw-btn');
    togglePwBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const targetId = btn.getAttribute('data-target');
            if (!targetId) return;

            const inputEl = document.getElementById(targetId);
            if (inputEl) {
                if (inputEl.type === 'password') {
                    inputEl.type = 'text';
                    btn.classList.add('text-black');
                } else {
                    inputEl.type = 'password';
                    btn.classList.remove('text-black');
                }
            }
        });
    });

    /* =========================================
       6. LOGIKA BOČNOG MENIJA (SIDEBAR TOGGLE)
    ========================================= */
    const sidebar = document.getElementById('sidebar');
    const sidebarToggle = document.getElementById('sidebar-toggle');
    const logoText = document.getElementById('logo-text');
    const iconClose = document.getElementById('icon-close');
    const iconOpen = document.getElementById('icon-open');
    const sidebarTexts = document.querySelectorAll('.sidebar-text');

    if (sidebarToggle && sidebar) {
        let sidebarOpen = true;

        sidebarToggle.addEventListener('click', () => {
            sidebarOpen = !sidebarOpen;

            if (sidebarOpen) {
                sidebar.classList.remove('w-20');
                sidebar.classList.add('w-64');
                if (logoText) logoText.classList.remove('opacity-0', 'w-0');
                if (logoText) logoText.classList.add('opacity-100', 'w-auto');
                if (iconClose) iconClose.classList.remove('hidden');
                if (iconOpen) iconOpen.classList.add('hidden');
                sidebarTexts.forEach(el => {
                    el.classList.remove('opacity-0', 'w-0', 'hidden');
                    el.classList.add('opacity-100', 'w-auto');
                });
            } else {
                sidebar.classList.remove('w-64');
                sidebar.classList.add('w-20');
                if (logoText) logoText.classList.remove('opacity-100', 'w-auto');
                if (logoText) logoText.classList.add('opacity-0', 'w-0');
                if (iconClose) iconClose.classList.add('hidden');
                if (iconOpen) iconOpen.classList.remove('hidden');
                sidebarTexts.forEach(el => {
                    el.classList.remove('opacity-100', 'w-auto');
                    el.classList.add('opacity-0', 'w-0', 'hidden');
                });
            }
        });
    }

    // Pokretanje procesa učitavanja podataka odmah pri otvaranju stranice
    populateForm();
});