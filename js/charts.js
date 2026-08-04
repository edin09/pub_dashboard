document.addEventListener('DOMContentLoaded', () => {
    
    const ctx = document.getElementById('revenueChart');
    if (!ctx) return; 

    /* =========================================
       1. GLOBALNI STATE (Simulacija Baze Podataka)
       -----------------------------------------
       appState.transactions je JEDINI izvor istine.
       Zarada, broj prevoda, aktivni klijenti i graf
       se UVIJEK računaju iz ovog niza (vidi
       recalculateStats ispod) — ne drže se ručno.
    ========================================= */
    
    let appState = {
        transactions: []
    };

    const API_STATS = 'http://localhost:3000/api/stats';

    // Funkcija koja povlači podatke sa tvog Node.js servera
    async function loadStatsFromServer() {
        try {
            const response = await fetch(API_STATS);
            if (!response.ok) throw new Error('HTTP ' + response.status);
            appState.transactions = await response.json();
            renderTable();
            recalculateStats();
        } catch (error) {
            console.error("Greška pri dohvatanju statistike:", error);
        }
    }

    // POST: dodaj novu ili uredi postojeću transakciju na serveru
    async function saveStatsToServer(transaction, editId = null) {
        try {
            const response = await fetch(API_STATS, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ transaction, editId })
            });
            if (!response.ok) throw new Error('HTTP ' + response.status);
            const data = await response.json();
            if (data.success && data.transactions) {
                appState.transactions = data.transactions;
                renderTable();
                recalculateStats();
            }
        } catch (error) {
            console.error("Greška pri čuvanju statistike na serveru:", error);
        }
    }

    // DELETE: izbriši transakciju na serveru
    async function deleteStatsFromServer(id) {
        try {
            const response = await fetch(`${API_STATS}/${id}`, {
                method: 'DELETE'
            });
            if (!response.ok) throw new Error('HTTP ' + response.status);
            const data = await response.json();
            if (data.success && data.transactions) {
                appState.transactions = data.transactions;
                renderTable();
                recalculateStats();
            }
        } catch (error) {
            console.error("Greška pri brisanju statistike sa servera:", error);
        }
    }

    loadStatsFromServer(); // Pozivamo funkciju odmah

    let currentEditId = null; // Prati da li trenutno dodajemo novi ili uređujemo stari

    /* =========================================
       2. INICIJALIZACIJA GRAFIKONA
    ========================================= */
    Chart.defaults.font.family = "'Inter', sans-serif";
    Chart.defaults.color = '#6B7280'; 
    
    const revenueChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: ['Jan', 'Feb', 'Mar', 'Apr', 'Maj', 'Jun', 'Jul', 'Avg', 'Sep', 'Okt', 'Nov', 'Dec'],
            datasets: [{
                label: 'Zarada (KM)',
                data: new Array(12).fill(0),
                borderColor: '#000000', 
                backgroundColor: 'rgba(0, 0, 0, 0.05)', 
                borderWidth: 2,
                pointBackgroundColor: '#ffffff', 
                pointBorderColor: '#000000', 
                pointBorderWidth: 2,
                pointRadius: 4,
                pointHoverRadius: 6,
                fill: true, 
                tension: 0 
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: {
                    backgroundColor: '#ffffff',
                    titleColor: '#000000',
                    bodyColor: '#000000',
                    borderColor: '#e5e7eb',
                    borderWidth: 1,
                    cornerRadius: 0,
                    displayColors: false,
                    padding: 12,
                    callbacks: { label: function(context) { return context.parsed.y + ' KM'; } }
                }
            },
            scales: {
                x: { grid: { display: false, drawBorder: false } },
                y: {
                    beginAtZero: true,
                    grid: { color: '#f3f4f6', drawBorder: false },
                    ticks: { maxTicksLimit: 6, callback: function(value) { return value + ' KM'; } }
                }
            },
            interaction: { intersect: false, mode: 'index' },
        }
    });

    /* =========================================
       3. LOGIKA ZA TABELU (Render, Delete, Edit)
    ========================================= */
    const transactionList = document.getElementById('transaction-list');
    const domRevenue = document.getElementById('stat-revenue');
    const domCount = document.getElementById('stat-count');
    const domClients = document.getElementById('stat-clients');

    // Funkcija koja iscrtava redove u tabeli
    function renderTable() {
        transactionList.innerHTML = ''; // Očisti trenutnu tabelu
        
        // Sortiraj najnovije prema ID-u (timestampu)
        const sorted = [...appState.transactions].sort((a, b) => b.id - a.id);

        sorted.forEach(t => {
            // Konverzija formata datuma za prikaz (YYYY-MM-DD u DD.MM.YYYY)
            const [year, month, day] = t.date.split('-');
            const displayDate = `${day}.${month}.${year}.`;

            const html = `
                <tr class="hover:bg-gray-50 transition-colors group">
                    <td class="p-4 font-medium text-gray-900">${t.client}</td>
                    <td class="p-4 text-gray-500">${displayDate}</td>
                    <td class="p-4 font-medium text-gray-900 text-right">${t.price} KM</td>
                    <td class="p-4 text-right">
                        <div class="flex items-center justify-end gap-3">
                            <button class="text-gray-400 hover:text-black transition-colors edit-btn" data-id="${t.id}" title="Uredi">
                                <svg class="w-4 h-4 pointer-events-none" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path></svg>
                            </button>
                            <button class="text-red-400 hover:text-red-600 transition-colors delete-btn" data-id="${t.id}" title="Izbriši">
                                <svg class="w-4 h-4 pointer-events-none" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
                            </button>
                        </div>
                    </td>
                </tr>
            `;
            transactionList.insertAdjacentHTML('beforeend', html);
        });
    }

    // Preračunavanje SVIH statistika direktno iz appState.transactions
    // (ukupna zarada, broj prevoda, aktivni klijenti, graf po mjesecima)
    function recalculateStats() {
        const currentYear = new Date().getFullYear();

        let totalRevenue = 0;
        const monthlyRevenue = new Array(12).fill(0);
        const uniqueClients = new Set();

        appState.transactions.forEach(t => {
            totalRevenue += t.price;
            uniqueClients.add(t.client);

            const txDate = new Date(t.date);
            if (txDate.getFullYear() === currentYear) {
                monthlyRevenue[txDate.getMonth()] += t.price;
            }
        });

        // Ukupna zarada
        domRevenue.innerText = totalRevenue.toLocaleString();

        // Završeni prevodi = broj stavki u dnevniku
        domCount.innerText = appState.transactions.length;

        // Aktivni klijenti = broj jedinstvenih klijenata u dnevniku
        domClients.innerText = uniqueClients.size;

        // Graf prihoda po mjesecima (za tekuću godinu)
        revenueChart.data.datasets[0].data = monthlyRevenue;
        revenueChart.update();
    }

    // Klikovi na dugmad "Uredi" / "Izbriši" (koristi closest() da rade i kad se
    // klikne direktno na ikonicu unutar dugmeta)
    transactionList.addEventListener('click', (e) => {
        const deleteBtn = e.target.closest('.delete-btn');
        const editBtn = e.target.closest('.edit-btn');

        if (deleteBtn) {
            const id = parseInt(deleteBtn.getAttribute('data-id'));
            // Briše na serveru; lokalno stanje se osvježava iz odgovora
            deleteStatsFromServer(id);
        }

        if (editBtn) {
            const id = parseInt(editBtn.getAttribute('data-id'));
            const transaction = appState.transactions.find(t => t.id === id);

            if (transaction) {
                currentEditId = id; // Postavi da smo u "Edit" modu
                document.getElementById('stat-client').value = transaction.client;
                document.getElementById('stat-price').value = transaction.price;
                document.getElementById('stat-date').value = transaction.date;
                openStatsModal(true); // true = mijenjamo naslov modala
            }
        }
    });

    /* =========================================
       4. MODAL ZA UNOS / UREĐIVANJE
    ========================================= */
    const modal = document.getElementById('modal-stats');
    const modalContent = document.getElementById('modal-stats-content');
    const inputClient = document.getElementById('stat-client');
    const inputPrice = document.getElementById('stat-price');
    const inputDate = document.getElementById('stat-date');
    const modalTitle = modalContent.querySelector('h3');

    // Postavi današnji datum po defaultu u input polje
    const today = new Date().toISOString().split('T')[0];

    window.openStatsModal = (isEdit = false) => {
        if (!isEdit) {
            currentEditId = null;
            inputClient.value = '';
            inputPrice.value = '';
            inputDate.value = today;
            modalTitle.innerText = "Evidentiraj novi prevod";
        } else {
            modalTitle.innerText = "Uredi podatke prevoda";
        }

        modal.classList.remove('hidden');
        modal.classList.add('flex');
        setTimeout(() => modalContent.classList.replace('scale-95', 'scale-100'), 10);
        inputClient.focus();
    };

    window.closeStatsModal = () => {
        modalContent.classList.replace('scale-100', 'scale-95');
        setTimeout(() => {
            modal.classList.add('hidden');
            modal.classList.remove('flex');
        }, 200);
    };

    window.saveTranslation = async () => {
        const client = inputClient.value.trim() || "Nepoznati Klijent";
        const price = parseFloat(inputPrice.value);
        const dateVal = inputDate.value;
        
        if (!price || price <= 0 || !dateVal) {
            inputPrice.classList.add('border-red-500');
            return;
        }
        inputPrice.classList.remove('border-red-500');

        if (currentEditId) {
            // -- LOGIKA ZA UREĐIVANJE (UPDATE) na serveru --
            await saveStatsToServer(
                { client, price, date: dateVal },
                currentEditId
            );
        } else {
            // -- LOGIKA ZA NOVI UNOS (CREATE) na serveru --
            const newTransaction = {
                id: Date.now(), // Unikatan ID
                client: client,
                date: dateVal,
                price: price
            };
            await saveStatsToServer(newTransaction, null);
        }

        closeStatsModal();
    };

    [inputClient, inputPrice, inputDate].forEach(el => {
        el.addEventListener('keypress', (e) => { 
            if (e.key === 'Enter') saveTranslation(); 
        });
    });

});
