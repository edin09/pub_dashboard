document.addEventListener('DOMContentLoaded', () => {

    /* =========================================
       0. KONSTANTE I STANJE
    ========================================= */
    const PROFILE_KEY = 'prevodilac_os_profile';
    const INVOICES_API_BASE = (window.PREVODILAC_API_BASE || 'http://localhost:3000') + '/api/invoices';
    const TARGET_FOLDER = 'Fakture i Računi';
    const VAT_RATE = 0.17;

    // Fiksni podaci prevodilačkog ureda — prikazuju se u zaglavlju/podnožju PDF fakture
    const AGENCY_NAME = 'Prevodilački ured Beširević';
    const AGENCY_EMAIL = 'info@besirevicprijevodi.com';
    const AGENCY_PHONE = '061 822 864';
    const AGENCY_WEBSITE = 'besirevicprijevodi.com';

    let itemIdCounter = 1;
    let items = []; // { id, desc, qty, price }

    /* =========================================
       1. POMOĆNE FUNKCIJE
    ========================================= */
    function escapeHtml(str) {
        const div = document.createElement('div');
        div.textContent = str == null ? '' : String(str);
        return div.innerHTML;
    }

    function formatKM(num) {
        const n = Number(num) || 0;
        const parts = n.toFixed(2).split('.');
        parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
        return parts[0] + ',' + parts[1] + ' KM';
    }

    function todayISO() {
        return new Date().toISOString().split('T')[0];
    }

    function addDays(dateStr, days) {
        const d = new Date(dateStr);
        d.setDate(d.getDate() + days);
        return d.toISOString().split('T')[0];
    }

    // Generička pomoćna funkcija za pozive na /api/invoices, isti obrazac
    // kao apiRequest() u storage.js.
    async function invoicesApiRequest(path, options = {}) {
        let res;
        try {
            res = await fetch(INVOICES_API_BASE + path, options);
        } catch (networkErr) {
            throw new Error('Server nije dostupan (' + INVOICES_API_BASE + '). Provjeri da li je backend pokrenut.');
        }
        let data = null;
        try { data = await res.json(); } catch (e) { /* npr. prazan odgovor */ }
        if (!res.ok || (data && data.success === false)) {
            throw new Error((data && data.message) || `HTTP ${res.status}`);
        }
        return data;
    }

    async function loadInvoices() {
        const data = await invoicesApiRequest('/');
        return data.invoices || [];
    }

    async function saveInvoiceToServer(invoice) {
        const data = await invoicesApiRequest('/', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(invoice)
        });
        return data.invoice;
    }

    async function deleteInvoiceFromServer(id) {
        await invoicesApiRequest('/' + id, { method: 'DELETE' });
    }

    function loadProfile() {
        try {
            return JSON.parse(localStorage.getItem(PROFILE_KEY)) || null;
        } catch (e) {
            return null;
        }
    }

    async function nextInvoiceNumber() {
        const data = await invoicesApiRequest('/next-number');
        return data.number;
    }

    /* =========================================
       2. DOM ELEMENTI
    ========================================= */
    const inputNumber = document.getElementById('inv-number');
    const inputDate = document.getElementById('inv-date');
    const inputDue = document.getElementById('inv-due');
    const inputClientName = document.getElementById('inv-client-name');
    const inputClientContact = document.getElementById('inv-client-contact');
    const inputClientAddress = document.getElementById('inv-client-address');
    const inputNote = document.getElementById('inv-note');
    const vatToggle = document.getElementById('inv-vat-toggle');

    const itemsList = document.getElementById('items-list');
    const addItemBtn = document.getElementById('add-item-btn');
    const generateBtn = document.getElementById('generate-btn');

    const sumSubtotal = document.getElementById('sum-subtotal');
    const sumVat = document.getElementById('sum-vat');
    const sumTotal = document.getElementById('sum-total');

    const historyBody = document.getElementById('invoice-history');
    const historyEmpty = document.getElementById('invoice-history-empty');

    /* =========================================
       3. STAVKE (DODAVANJE / BRISANJE / RAČUNANJE)
    ========================================= */
    function addItemRow(desc = '', qty = 1, price = 0) {
        const id = 'item-' + (itemIdCounter++);
        items.push({ id, desc, qty, price });
        renderItems();
    }

    function removeItemRow(id) {
        items = items.filter(it => it.id !== id);
        if (items.length === 0) addItemRow();
        else renderItems();
    }

    function renderItems() {
        itemsList.innerHTML = '';
        items.forEach(it => {
            const row = document.createElement('div');
            row.className = 'grid grid-cols-12 gap-2 items-center px-3 py-2 border-b border-gray-100 last:border-0';
            row.innerHTML = `
                <div class="col-span-6">
                    <input type="text" data-field="desc" data-id="${it.id}" value="${escapeHtml(it.desc)}" placeholder="Opis usluge (npr. Prevod ugovora - Njemački)" class="w-full border-0 p-1 text-sm focus:ring-0 outline-none">
                </div>
                <div class="col-span-2">
                    <input type="number" min="0" step="1" data-field="qty" data-id="${it.id}" value="${it.qty}" class="w-full border-0 p-1 text-sm text-right focus:ring-0 outline-none">
                </div>
                <div class="col-span-2">
                    <input type="number" min="0" step="0.01" data-field="price" data-id="${it.id}" value="${it.price}" placeholder="0.00" class="w-full border-0 p-1 text-sm text-right focus:ring-0 outline-none">
                </div>
                <div class="col-span-2 flex items-center justify-end">
                    <span class="text-sm text-gray-700 mr-2 item-line-total">${formatKM(it.qty * it.price)}</span>
                    <button data-remove="${it.id}" class="text-gray-300 hover:text-red-500 transition-colors shrink-0" title="Ukloni stavku">
                        <svg class="w-3.5 h-3.5 pointer-events-none" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12"></path></svg>
                    </button>
                </div>
            `;
            itemsList.appendChild(row);
        });
        recalc();
    }

    itemsList.addEventListener('input', (e) => {
        const field = e.target.getAttribute('data-field');
        const id = e.target.getAttribute('data-id');
        if (!field || !id) return;
        const item = items.find(it => it.id === id);
        if (!item) return;

        if (field === 'desc') item.desc = e.target.value;
        if (field === 'qty') item.qty = parseFloat(e.target.value) || 0;
        if (field === 'price') item.price = parseFloat(e.target.value) || 0;

        const row = e.target.closest('.grid');
        const lineTotalEl = row.querySelector('.item-line-total');
        lineTotalEl.textContent = formatKM(item.qty * item.price);

        recalc();
    });

    itemsList.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-remove]');
        if (btn) removeItemRow(btn.getAttribute('data-remove'));
    });

    addItemBtn.addEventListener('click', () => addItemRow());

    function recalc() {
        let subtotal = 0;
        let vat = 0;
        let total = 0;

        const isVatEnabled = vatToggle.checked;

        items.forEach(it => {
            const lineTotalWithVat = it.qty * it.price;
            
            if (isVatEnabled) {
                const itemSubtotal = lineTotalWithVat / (1 + VAT_RATE);
                const itemVat = lineTotalWithVat - itemSubtotal;

                subtotal += itemSubtotal;
                vat += itemVat;
                total += lineTotalWithVat;
            } else {
                subtotal += lineTotalWithVat;
                total += lineTotalWithVat;
            }
        });

        sumSubtotal.textContent = formatKM(subtotal);
        sumVat.textContent = formatKM(vat);
        sumTotal.textContent = formatKM(total);

        return { subtotal, vat, total };
    }

    vatToggle.addEventListener('change', recalc);

    /* =========================================
       4. GENERISANJE PDF-a
    ========================================= */
    function ensureFontsRegistered(doc) {
        const assets = window.PrevodilacPdfAssets;
        if (!assets || !assets.notoSansRegular) return false;
        doc.addFileToVFS('NotoSans-Regular.ttf', assets.notoSansRegular);
        doc.addFont('NotoSans-Regular.ttf', 'NotoSans', 'normal');
        doc.addFileToVFS('NotoSans-Bold.ttf', assets.notoSansBold);
        doc.addFont('NotoSans-Bold.ttf', 'NotoSans', 'bold');
        return true;
    }

    function buildInvoiceDoc(data) {
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF({ unit: 'mm', format: 'a4' });
        const pageWidth = doc.internal.pageSize.getWidth();
        const marginX = 18;

        const hasUnicodeFont = ensureFontsRegistered(doc);
        const FONT = hasUnicodeFont ? 'NotoSans' : 'helvetica';

        // --- ZAGLAVLJE: LOGO + NAZIV UREDA (lijevo) ---
        const assets = window.PrevodilacPdfAssets;
        const logoW = 14;
        const logoH = assets && assets.logoAspect ? logoW / assets.logoAspect : 18;
        let textX = marginX;

        if (assets && assets.logoPng) {
            doc.addImage('data:image/png;base64,' + assets.logoPng, 'PNG', marginX, 12, logoW, logoH);
            textX = marginX + logoW + 4;
        }

        doc.setFont(FONT, 'bold');
        doc.setFontSize(13.5);
        doc.setTextColor(0);
        
        let companyY = data.from.name ? 17 : 21; 
        doc.text(data.from.company, textX, companyY);

        doc.setFont(FONT, 'normal');
        doc.setFontSize(8.5);
        doc.setTextColor(100);
        let fromY = companyY + 5.5;
        [data.from.name].filter(Boolean).forEach(line => {
            doc.text(line, textX, fromY);
            fromY += 4.2;
        });

        // --- ZAGLAVLJE: NASLOV I BROJ FAKTURE (desno) ---
        doc.setTextColor(0);
        doc.setFont(FONT, 'bold');
        doc.setFontSize(20);
        doc.text('FAKTURA', pageWidth - marginX, 19, { align: 'right' });

        doc.setFont(FONT, 'normal');
        doc.setFontSize(9);
        doc.setTextColor(100);
        doc.text(`Broj: ${data.number}`, pageWidth - marginX, 26, { align: 'right' });
        doc.text(`Datum izdavanja: ${data.dateFormatted}`, pageWidth - marginX, 31, { align: 'right' });
        doc.text(`Datum dospijeća: ${data.dueFormatted}`, pageWidth - marginX, 36, { align: 'right' });

        // Linija razdjeljivač
        doc.setDrawColor(0);
        doc.setLineWidth(0.4);
        doc.line(marginX, 44, pageWidth - marginX, 44);

        // Klijent
        doc.setTextColor(140);
        doc.setFont(FONT, 'normal');
        doc.setFontSize(8);
        doc.text('RAČUN ZA', marginX, 52);

        doc.setTextColor(0);
        doc.setFont(FONT, 'bold');
        doc.setFontSize(11);
        doc.text(data.client.name || 'Nepoznati klijent', marginX, 58);

        doc.setFont(FONT, 'normal');
        doc.setFontSize(9);
        doc.setTextColor(90);
        let clientY = 63.5;
        if (data.client.address) {
            data.client.address.split('\n').forEach(line => {
                doc.text(line, marginX, clientY);
                clientY += 4.5;
            });
        }
        if (data.client.contact) {
            doc.text(data.client.contact, marginX, clientY);
            clientY += 4.5;
        }

        // Tabela
        const tableStartY = Math.max(clientY + 6, 76);
        let tableHeaders = [];
        let body = [];
        let columnStylesConfig = {};

        if (data.vatApplied) {
            tableHeaders = [['Opis', 'Kol.', 'Cijena bez PDV', 'PDV (17%)', 'Ukupno sa PDV']];
            body = data.items.map(it => {
                const totalLineWithVat = it.qty * it.price;
                const basePrice = it.price / (1 + VAT_RATE);
                const lineBase = totalLineWithVat / (1 + VAT_RATE);
                const lineVat = totalLineWithVat - lineBase;
                return [
                    it.desc || '—',
                    String(it.qty),
                    formatKM(basePrice),
                    formatKM(lineVat),
                    formatKM(totalLineWithVat)
                ];
            });
            columnStylesConfig = {
                0: { cellWidth: 'auto', halign: 'left' },
                1: { cellWidth: 15, halign: 'center' },
                2: { cellWidth: 32, halign: 'center' },
                3: { cellWidth: 28, halign: 'center' },
                4: { cellWidth: 32, halign: 'center' }
            };
        } else {
            tableHeaders = [['Opis', 'Kol.', 'Cijena', 'Ukupno']];
            body = data.items.map(it => [
                it.desc || '—',
                String(it.qty),
                formatKM(it.price),
                formatKM(it.qty * it.price)
            ]);
            columnStylesConfig = {
                0: { cellWidth: 'auto', halign: 'left' },
                1: { cellWidth: 20, halign: 'center' },
                2: { cellWidth: 32, halign: 'center' },
                3: { cellWidth: 32, halign: 'center' }
            };
        }

        doc.autoTable({
            startY: tableStartY,
            head: tableHeaders,
            body: body,
            theme: 'plain',
            styles: { font: FONT, fontSize: 9.5, cellPadding: { top: 3, bottom: 3, left: 0, right: 0 }, textColor: 20 },
            headStyles: { font: FONT, fontStyle: 'bold', textColor: 120, fontSize: 8, lineWidth: { bottom: 0.4 }, lineColor: [0, 0, 0] },
            columnStyles: columnStylesConfig,
            margin: { left: marginX, right: marginX },
            didParseCell: (hookData) => {
                if (hookData.section === 'head' && hookData.column.index > 0) {
                    hookData.cell.styles.halign = 'center';
                }
                if (hookData.section === 'body') {
                    hookData.cell.styles.lineWidth = { bottom: 0.2 };
                    hookData.cell.styles.lineColor = [230, 230, 230];
                }
            }
        });

        let finalY = doc.lastAutoTable.finalY + 8;

        // Obračun na dnu (desno poravnat)
        const sumX = pageWidth - marginX;
        doc.setFont(FONT, 'normal');
        doc.setFontSize(9.5);
        doc.setTextColor(90);
        
        doc.text(data.vatApplied ? 'Ukupna osnovica' : 'Osnovica', sumX - 45, finalY, { align: 'left' });
        doc.text(formatKM(data.subtotal), sumX, finalY, { align: 'right' });
        finalY += 6;

        if (data.vatApplied) {
            doc.text('Ukupan PDV (17%)', sumX - 45, finalY, { align: 'left' });
            doc.text(formatKM(data.vat), sumX, finalY, { align: 'right' });
            finalY += 6;
        }

        doc.setDrawColor(0);
        doc.setLineWidth(0.3);
        doc.line(sumX - 45, finalY - 3, sumX, finalY - 3);

        doc.setFont(FONT, 'bold');
        doc.setFontSize(12);
        doc.setTextColor(0);
        doc.text('UKUPNO', sumX - 45, finalY + 3, { align: 'left' });
        doc.text(formatKM(data.total), sumX, finalY + 3, { align: 'right' });
        finalY += 14;

        // --- NAPOMENA I ZAKONSKE ODREDBE ---
        let finalNotes = [];
        
        // Ako nema PDV-a, automatski se dodaje zakonska stavka
        if (!data.vatApplied) {
            finalNotes.push('Napomena o PDV-u: Ured nije obveznik PDV-a po članu 42. Zakona o PDV-u.');
        }
        
        // Dodajemo korisničku napomenu iz dashboarda ako je unesena
        if (data.note) {
            finalNotes.push(data.note);
        }

        if (finalNotes.length > 0) {
            doc.setFont(FONT, 'bold');
            doc.setFontSize(9);
            doc.setTextColor(90);
            doc.text('Napomena:', marginX, finalY);
            finalY += 5;
            
            doc.setFont(FONT, 'normal');
            const combinedNotes = finalNotes.join('\n');
            const noteLines = doc.splitTextToSize(combinedNotes, pageWidth - marginX * 2);
            doc.text(noteLines, marginX, finalY);
        }

        // --- PODNOŽJE ---
        const footerY = 285;
        doc.setDrawColor(230);
        doc.setLineWidth(0.2);
        doc.line(marginX, footerY - 6, pageWidth - marginX, footerY - 6);

        doc.setFont(FONT, 'normal');
        doc.setFontSize(8);
        doc.setTextColor(160);
        doc.text('Hvala na povjerenju.', marginX, footerY, { align: 'left' });
        doc.text(`${AGENCY_WEBSITE}   ·   ${data.from.email}   ·   ${data.from.phone}`, pageWidth / 2, footerY, { align: 'center' });
        doc.text(`Generisano: ${data.generatedFormatted}`, pageWidth - marginX, footerY, { align: 'right' });

        return doc;
    }

    function formatDateDisplay(iso) {
        if (!iso) return '—';
        const [y, m, d] = iso.split('-');
        return `${d}.${m}.${y}.`;
    }

    /* =========================================
       5. GENERIŠI I SAČUVAJ
    ========================================= */
    generateBtn.addEventListener('click', async () => {
        const clientName = inputClientName.value.trim();
        const validItems = items.filter(it => it.desc.trim() && it.qty > 0 && it.price >= 0);

        if (!clientName) {
            inputClientName.classList.add('border-red-400');
            inputClientName.focus();
            return;
        }
        inputClientName.classList.remove('border-red-400');

        if (validItems.length === 0) {
            alert('Dodajte barem jednu stavku sa opisom, količinom i cijenom.');
            return;
        }

        const { subtotal, vat, total } = recalc();
        const profile = loadProfile();

        let invoiceNumber = inputNumber.value.trim();
        if (!invoiceNumber) {
            try {
                invoiceNumber = await nextInvoiceNumber();
            } catch (err) {
                alert('Greška: ne mogu dobiti broj fakture sa servera. ' + err.message);
                return;
            }
        }

        const invoiceData = {
            number: invoiceNumber,
            date: inputDate.value || todayISO(),
            due: inputDue.value || addDays(todayISO(), 15),
            client: {
                name: clientName,
                address: inputClientAddress.value.trim(),
                contact: inputClientContact.value.trim()
            },
            from: {
                company: AGENCY_NAME,
                name: profile ? `${profile.firstName || ''} ${profile.lastName || ''}`.trim() : '',
                email: AGENCY_EMAIL,
                phone: AGENCY_PHONE
            },
            items: validItems,
            subtotal,
            vat,
            total,
            vatApplied: vatToggle.checked,
            note: inputNote.value.trim()
        };

        invoiceData.dateFormatted = formatDateDisplay(invoiceData.date);
        invoiceData.dueFormatted = formatDateDisplay(invoiceData.due);
        invoiceData.generatedFormatted = formatDateDisplay(todayISO());

        const doc = buildInvoiceDoc(invoiceData);
        const fileName = `${invoiceData.number}_${clientName.replace(/[^a-zA-Z0-9-]+/g, '_')}.pdf`;

        // 1) Preuzimanje na računar korisnika
        doc.save(fileName);

        const dataUrl = doc.output('datauristring');
        const approxKB = Math.round((dataUrl.length * 0.75) / 1024);

        try {
            // 2) Spremanje PDF-a na backend (virtuelni fajl sistem — files.js)
            await window.PrevodilacStorage.addFileToRootFolder(TARGET_FOLDER, fileName, '.pdf', approxKB + ' KB', dataUrl);

            // 3) Spremanje fakture u historiju na backendu (invoices.js)
            await saveInvoiceToServer({
                number: invoiceData.number,
                client: clientName,
                date: invoiceData.date,
                total: total,
                fileName: fileName,
                dataUrl: dataUrl
            });

            await renderHistory();
            await resetForm();
        } catch (err) {
            alert('Faktura je preuzeta lokalno, ali spremanje na server nije uspjelo: ' + err.message);
        }
    });

    /* =========================================
       6. HISTORIJA FAKTURA
    ========================================= */
    async function renderHistory() {
        let list;
        try {
            list = await loadInvoices();
        } catch (err) {
            console.error('Historija faktura nije dostupna:', err.message);
            historyBody.innerHTML = '';
            historyEmpty.classList.remove('hidden');
            return;
        }

        historyBody.innerHTML = '';

        if (list.length === 0) {
            historyEmpty.classList.remove('hidden');
            return;
        }
        historyEmpty.classList.add('hidden');

        list.forEach(inv => {
            const tr = document.createElement('tr');
            tr.className = 'hover:bg-gray-50 transition-colors group';
            tr.innerHTML = `
                <td class="p-4 font-medium text-gray-900">${escapeHtml(inv.number)}</td>
                <td class="p-4 text-gray-700">${escapeHtml(inv.client)}</td>
                <td class="p-4 text-gray-500">${formatDateDisplay(inv.date)}</td>
                <td class="p-4 font-medium text-gray-900 text-right">${formatKM(inv.total)}</td>
                <td class="p-4 text-right">
                    <div class="flex items-center justify-end gap-3">
                        <button data-download="${inv.id}" class="text-gray-400 hover:text-black transition-colors" title="Preuzmi PDF">
                            <svg class="w-4 h-4 pointer-events-none" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"></path></svg>
                        </button>
                        <button data-delete="${inv.id}" class="text-red-400 hover:text-red-600 transition-colors" title="Izbriši">
                            <svg class="w-4 h-4 pointer-events-none" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
                        </button>
                    </div>
                </td>
            `;
            historyBody.appendChild(tr);
        });
    }

    historyBody.addEventListener('click', async (e) => {
        const downloadBtn = e.target.closest('[data-download]');
        const deleteBtn = e.target.closest('[data-delete]');

        if (downloadBtn) {
            const id = downloadBtn.getAttribute('data-download');
            try {
                const list = await loadInvoices();
                const inv = list.find(i => i.id === id);
                if (inv && inv.dataUrl) {
                    const a = document.createElement('a');
                    a.href = inv.dataUrl;
                    a.download = inv.fileName;
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                }
            } catch (err) {
                alert('Greška prilikom preuzimanja: ' + err.message);
            }
        }

        if (deleteBtn) {
            const id = deleteBtn.getAttribute('data-delete');
            try {
                await deleteInvoiceFromServer(id);
                await renderHistory();
            } catch (err) {
                alert('Greška prilikom brisanja: ' + err.message);
            }
        }
    });

    /* =========================================
       7. RESET / INICIJALIZACIJA FORME
    ========================================= */
    async function resetForm() {
        try {
            inputNumber.value = await nextInvoiceNumber();
        } catch (err) {
            console.error('Broj fakture nije dobijen sa servera:', err.message);
            inputNumber.value = '';
        }
        inputDate.value = todayISO();
        inputDue.value = addDays(todayISO(), 15);
        inputClientName.value = '';
        inputClientContact.value = '';
        inputClientAddress.value = '';
        inputNote.value = '';
        vatToggle.checked = false;
        items = [];
        itemIdCounter = 1;
        addItemRow();
    }

    resetForm();
    renderHistory();
});