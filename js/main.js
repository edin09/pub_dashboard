document.addEventListener('DOMContentLoaded', () => {
    
    /* =========================================
       1. DINAMIČKI EVROPSKI DATUM
    ========================================= */
    const dateElement = document.getElementById('current-date');
    if (dateElement) {
        const days = ['Nedjelja', 'Ponedjeljak', 'Utorak', 'Srijeda', 'Četvrtak', 'Petak', 'Subota'];
        const months = ['januar', 'februar', 'mart', 'april', 'maj', 'juni', 'juli', 'august', 'septembar', 'oktobar', 'novembar', 'decembar'];
        
        const today = new Date();
        const dayName = days[today.getDay()];
        const day = today.getDate();
        const monthName = months[today.getMonth()];
        const year = today.getFullYear();
        
        // Sklapa datum tačno u format: Dan, DD. mjesec YYYY. (npr. Srijeda, 8. juli 2026.)
        dateElement.textContent = `${dayName}, ${day}. ${monthName} ${year}.`;
    }

    /* =========================================
       2. LOGIKA ZA SKLAPANJE SIDEBARA
    ========================================= */
    const sidebar = document.getElementById('sidebar');
    const mainContent = document.getElementById('main-content');
    const toggleBtn = document.getElementById('sidebar-toggle');
    const iconClose = document.getElementById('icon-close');
    const iconOpen = document.getElementById('icon-open');
    const sidebarTexts = document.querySelectorAll('.sidebar-text');
    const logoText = document.getElementById('logo-text');

    const collapseSidebar = () => {
        // Sužavanje na 64px (w-16)
        sidebar.classList.replace('w-64', 'w-16');
        mainContent.classList.replace('pl-64', 'pl-16');

        // Sakrivanje logo teksta
        logoText.classList.add('opacity-0', 'w-0');

        // Sakrivanje teksta navigacije potpuno (širina 0 i margina 0 da ikone ostanu centrirane)
        sidebarTexts.forEach(text => {
            text.classList.remove('opacity-100', 'ml-3');
            text.classList.add('opacity-0', 'w-0', 'ml-0');
        });

        // Zamjena ikona na dugmetu
        iconClose.classList.add('hidden');
        iconOpen.classList.remove('hidden');
    };

    const expandSidebar = () => {
        // Vraćanje na originalnih 256px (w-64)
        sidebar.classList.replace('w-16', 'w-64');
        mainContent.classList.replace('pl-16', 'pl-64');

        // Prikaz logo teksta
        logoText.classList.remove('opacity-0', 'w-0');

        // Prikaz teksta navigacije
        sidebarTexts.forEach(text => {
            text.classList.remove('opacity-0', 'w-0', 'ml-0');
            text.classList.add('opacity-100', 'ml-3');
        });

        // Zamjena ikona na dugmetu
        iconOpen.classList.add('hidden');
        iconClose.classList.remove('hidden');
    };

    // Provjera stanja iz prethodne sesije
    const isCollapsed = localStorage.getItem('sidebarCollapsed') === 'true';
    if (isCollapsed) {
        collapseSidebar();
    }

    if (toggleBtn) {
        toggleBtn.addEventListener('click', () => {
            if (sidebar.classList.contains('w-64')) {
                collapseSidebar();
                localStorage.setItem('sidebarCollapsed', 'true');
            } else {
                expandSidebar();
                localStorage.setItem('sidebarCollapsed', 'false');
            }
        });
    }
});