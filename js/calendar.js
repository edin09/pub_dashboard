document.addEventListener('DOMContentLoaded', () => {

    /* =========================================
       0. KONSTANTE I STANJE
    ========================================= */
    const monthNames = ['Januar', 'Februar', 'Mart', 'April', 'Maj', 'Juni', 'Juli', 'Avgust', 'Septembar', 'Oktobar', 'Novembar', 'Decembar'];
    const dayFullNames = ['Nedjelja', 'Ponedjeljak', 'Utorak', 'Srijeda', 'Četvrtak', 'Petak', 'Subota'];

    const categoryStyles = {
        prevod: { label: 'Prevod', dot: 'bg-blue-500' },
        rok: { label: 'Rok', dot: 'bg-red-500' },
        sastanak: { label: 'Sastanak', dot: 'bg-purple-500' },
        ostalo: { label: 'Ostalo', dot: 'bg-gray-400' }
    };

    let viewDate = new Date();
    viewDate.setDate(1);

    let selectedDateKey = null;

    let events = {};
    try {
        events = JSON.parse(localStorage.getItem('calendarEvents')) || {};
    } catch (e) {
        events = {};
    }

    // Ubaci par demo obaveza samo prilikom prvog pokretanja (prazan localStorage)
    if (Object.keys(events).length === 0) {
        const today = new Date();
        const todayKey = formatDateKey(today);
        const inThreeDays = new Date(today);
        inThreeDays.setDate(today.getDate() + 3);
        const nextWeek = new Date(today);
        nextWeek.setDate(today.getDate() + 7);

        events[todayKey] = [
            { id: 'seed-1', title: 'Isporuka prevoda ugovora', time: '14:00', category: 'rok', note: 'Klijent: N.N. Logistika' },
            { id: 'seed-2', title: 'Notarska ovjera dokumenata', time: '16:30', category: 'sastanak', note: 'Sudski tumač' }
        ];
        events[formatDateKey(inThreeDays)] = [
            { id: 'seed-3', title: 'Prevod tehničke dokumentacije', time: '10:00', category: 'prevod', note: 'Njemački → BHS' }
        ];
        events[formatDateKey(nextWeek)] = [
            { id: 'seed-4', title: 'Sastanak sa novim klijentom', time: '11:30', category: 'sastanak', note: '' }
        ];
        saveEvents();
    }

    /* =========================================
       1. POMOĆNE FUNKCIJE ZA DATUME
    ========================================= */
    function formatDateKey(date) {
        const y = date.getFullYear();
        const m = String(date.getMonth() + 1).padStart(2, '0');
        const d = String(date.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
    }

    function isSameDay(a, b) {
        return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
    }

    function saveEvents() {
        localStorage.setItem('calendarEvents', JSON.stringify(events));
    }

    /* =========================================
       2. RENDEROVANJE KALENDARA
    ========================================= */
    const grid = document.getElementById('calendar-grid');
    const titleEl = document.getElementById('current-month-year');

    function renderCalendar() {
        titleEl.textContent = `${monthNames[viewDate.getMonth()]} ${viewDate.getFullYear()}.`;

        const firstOfMonth = new Date(viewDate.getFullYear(), viewDate.getMonth(), 1);
        const startOffset = (firstOfMonth.getDay() + 6) % 7; // Ponedjeljak = 0

        const gridStart = new Date(firstOfMonth);
        gridStart.setDate(gridStart.getDate() - startOffset);

        const today = new Date();

        grid.innerHTML = '';

        for (let i = 0; i < 42; i++) {
            const cellDate = new Date(gridStart);
            cellDate.setDate(gridStart.getDate() + i);

            const dateKey = formatDateKey(cellDate);
            const isCurrentMonth = cellDate.getMonth() === viewDate.getMonth();
            const isToday = isSameDay(cellDate, today);
            const dayEvents = events[dateKey] || [];

            const cell = document.createElement('div');
            cell.className = 'min-h-[120px] border-r border-b border-gray-200 p-2 hover:bg-gray-50 relative cursor-pointer transition-colors group' + (isCurrentMonth ? '' : ' bg-gray-50/40');
            cell.dataset.date = dateKey;

            const numberSpan = document.createElement('span');
            numberSpan.className = 'inline-flex items-center justify-center text-sm mb-1.5 ' +
                (isToday
                    ? 'bg-black text-white font-bold w-6 h-6'
                    : (isCurrentMonth ? 'text-gray-900 font-medium w-6 h-6' : 'text-gray-300 w-6 h-6'));
            numberSpan.textContent = cellDate.getDate();
            cell.appendChild(numberSpan);

            const eventsWrap = document.createElement('div');
            eventsWrap.className = 'space-y-1';

            const visibleEvents = dayEvents.slice(0, 3);
            visibleEvents.forEach(ev => {
                const style = categoryStyles[ev.category] || categoryStyles.ostalo;
                const pill = document.createElement('div');
                pill.className = 'flex items-center text-[11px] bg-white border border-gray-200 group-hover:border-gray-300 px-1.5 py-1 truncate';
                pill.innerHTML = `<span class="w-1.5 h-1.5 ${style.dot} shrink-0 mr-1.5"></span><span class="truncate text-gray-700">${escapeHtml(ev.title)}</span>`;
                eventsWrap.appendChild(pill);
            });

            if (dayEvents.length > 3) {
                const more = document.createElement('div');
                more.className = 'text-[10px] text-gray-400 font-medium pl-1 hover:text-black';
                more.textContent = `+${dayEvents.length - 3} više`;
                eventsWrap.appendChild(more);
            }

            cell.appendChild(eventsWrap);

            // Dugme za brzo dodavanje, vidljivo na hover
            const addBtn = document.createElement('button');
            addBtn.className = 'absolute top-1.5 right-1.5 w-5 h-5 items-center justify-center border border-gray-200 bg-white text-gray-400 hover:text-black hover:border-black transition-colors hidden group-hover:flex';
            addBtn.innerHTML = '<svg class="w-3 h-3" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 4v16m8-8H4"></path></svg>';
            addBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                openDayModal(dateKey);
            });
            cell.appendChild(addBtn);

            cell.addEventListener('click', () => openDayModal(dateKey));

            grid.appendChild(cell);
        }
    }

    function escapeHtml(str) {
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }

    /* =========================================
       3. NAVIGACIJA MJESECIMA
    ========================================= */
    document.getElementById('prev-month').addEventListener('click', () => {
        viewDate.setMonth(viewDate.getMonth() - 1);
        renderCalendar();
    });

    document.getElementById('next-month').addEventListener('click', () => {
        viewDate.setMonth(viewDate.getMonth() + 1);
        renderCalendar();
    });

    document.getElementById('today-btn').addEventListener('click', () => {
        viewDate = new Date();
        viewDate.setDate(1);
        renderCalendar();
    });

    document.getElementById('new-event-btn').addEventListener('click', () => {
        openDayModal(formatDateKey(new Date()));
    });

    /* =========================================
       4. MODAL ZA DAN (LISTA + DODAVANJE)
    ========================================= */
    const modal = document.getElementById('modal-day');
    const modalContent = document.getElementById('modal-day-content');
    const modalDateTitle = document.getElementById('modal-date-title');
    const modalEventList = document.getElementById('modal-event-list');

    const inputTitle = document.getElementById('event-title');
    const inputTime = document.getElementById('event-time');
    const inputCategory = document.getElementById('event-category');
    const inputNote = document.getElementById('event-note');

    window.openDayModal = (dateKey) => {
        selectedDateKey = dateKey;
        const [y, m, d] = dateKey.split('-').map(Number);
        const dateObj = new Date(y, m - 1, d);

        modalDateTitle.textContent = `${dayFullNames[dateObj.getDay()]}, ${d}. ${monthNames[m - 1].toLowerCase()} ${y}.`;

        renderEventList();

        inputTitle.value = '';
        inputTime.value = '09:00';
        inputCategory.value = 'prevod';
        inputNote.value = '';

        modal.classList.remove('hidden');
        modal.classList.add('flex');
        setTimeout(() => modalContent.classList.replace('scale-95', 'scale-100'), 10);
        inputTitle.focus();
    };

    window.closeDayModal = () => {
        modalContent.classList.replace('scale-100', 'scale-95');
        setTimeout(() => {
            modal.classList.add('hidden');
            modal.classList.remove('flex');
        }, 200);
    };

    function renderEventList() {
        const dayEvents = (events[selectedDateKey] || []).slice().sort((a, b) => a.time.localeCompare(b.time));

        if (dayEvents.length === 0) {
            modalEventList.innerHTML = `<p class="text-sm text-gray-400 text-center py-4">Nema zakazanih obaveza za ovaj dan.</p>`;
            return;
        }

        modalEventList.innerHTML = '';
        dayEvents.forEach(ev => {
            const style = categoryStyles[ev.category] || categoryStyles.ostalo;
            const row = document.createElement('div');
            row.className = 'flex items-start justify-between p-3 border border-gray-200 hover:border-black transition-colors group';
            row.innerHTML = `
                <div class="flex items-start">
                    <span class="w-2 h-2 ${style.dot} mt-1.5 mr-3 shrink-0"></span>
                    <div>
                        <p class="text-sm font-medium text-gray-900">${escapeHtml(ev.title)}</p>
                        <p class="text-xs text-gray-500 mt-0.5">${ev.time} h &middot; ${style.label}${ev.note ? ' &middot; ' + escapeHtml(ev.note) : ''}</p>
                    </div>
                </div>
                <button data-id="${ev.id}" class="delete-event-btn text-gray-300 group-hover:text-gray-400 hover:text-black transition-colors ml-3 shrink-0">
                    <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
                </button>
            `;
            modalEventList.appendChild(row);
        });

        modalEventList.querySelectorAll('.delete-event-btn').forEach(btn => {
            btn.addEventListener('click', () => deleteEvent(btn.dataset.id));
        });
    }

    window.saveEvent = () => {
        const title = inputTitle.value.trim();
        if (!title) {
            inputTitle.classList.add('border-red-400');
            inputTitle.focus();
            return;
        }
        inputTitle.classList.remove('border-red-400');

        const newEvent = {
            id: 'ev-' + Date.now(),
            title: title,
            time: inputTime.value || '09:00',
            category: inputCategory.value,
            note: inputNote.value.trim()
        };

        if (!events[selectedDateKey]) events[selectedDateKey] = [];
        events[selectedDateKey].push(newEvent);
        saveEvents();

        renderEventList();
        renderCalendar();

        inputTitle.value = '';
        inputNote.value = '';
        inputTitle.focus();
    };

    function deleteEvent(id) {
        if (!events[selectedDateKey]) return;
        events[selectedDateKey] = events[selectedDateKey].filter(ev => ev.id !== id);
        if (events[selectedDateKey].length === 0) delete events[selectedDateKey];
        saveEvents();
        renderEventList();
        renderCalendar();
    }

    // Enter u poljima za dodavanje obaveze odmah sprema obavezu
    [inputTitle, inputNote].forEach(el => {
        el.addEventListener('keypress', (e) => { if (e.key === 'Enter') saveEvent(); });
    });

    // Zatvaranje modala klikom na pozadinu
    modal.addEventListener('click', (e) => {
        if (e.target === modal) closeDayModal();
    });

    /* =========================================
       5. INICIJALNI RENDER
    ========================================= */
    renderCalendar();
});