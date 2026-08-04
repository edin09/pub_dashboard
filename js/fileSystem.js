document.addEventListener('DOMContentLoaded', () => {

    /* =========================================
       0. STRUKTURA FAJL SISTEMA (Simulacija Baze)
       -----------------------------------------
       Svaki folder ima "children" niz (podfoldere i
       fajlove). currentPath je niz foldera od korijena
       (root) do foldera koji trenutno gledamo — to nam
       omogućava ulazak/izlazak iz foldera i breadcrumb.
    ========================================= */
    let idCounter = 1;
    function makeId() { return 'item-' + (idCounter++) + '-' + Date.now(); }

    // Fajl sistem se sada učitava iz zajedničkog skladišta (storage.js) kako bi
    // fajlovi dodani sa drugih stranica (npr. generisane fakture) ostali vidljivi i ovdje.
    let fileSystem = window.PrevodilacStorage.loadFileSystem();

    function persist() {
        window.PrevodilacStorage.saveFileSystem(fileSystem);
    }

    // Pronađi startni folder "2026" da zadržimo isti prikaz kao prije (ako postoji)
    const startNjemackiPrevodi = fileSystem.children.find(c => c.name === 'Njemački Prevodi') || fileSystem.children[0];
    const start2026 = (startNjemackiPrevodi && startNjemackiPrevodi.children && startNjemackiPrevodi.children.find(c => c.name === '2026')) || (startNjemackiPrevodi ? startNjemackiPrevodi.children[0] : null);
    let currentPath = [fileSystem];
    if (startNjemackiPrevodi) currentPath.push(startNjemackiPrevodi);
    if (start2026) currentPath.push(start2026);

    function currentFolder() {
        return currentPath[currentPath.length - 1];
    }

    /* =========================================
       1. DRAG & DROP LOGIKA (UPLOAD)
    ========================================= */
    const dropZone = document.getElementById('drop-zone');
    const dropOverlay = document.getElementById('drop-overlay');
    const fileInput = document.getElementById('file-upload-input');

    // Sprečavanje defaultnog ponašanja pretraživača (da ne otvori fajl preko cijelog ekrana)
    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
        dropZone.addEventListener(eventName, preventDefaults, false);
    });

    function preventDefaults(e) {
        e.preventDefault();
        e.stopPropagation();
    }

    // Kada fajl "uđe" u zonu, prikaži overlay i tamni okvir
    ['dragenter', 'dragover'].forEach(eventName => {
        dropZone.addEventListener(eventName, () => {
            dropZone.classList.add('drag-active');
            dropOverlay.classList.remove('hidden');
            dropOverlay.classList.add('flex');
        }, false);
    });

    // Kada fajl "izađe" iz zone
    ['dragleave', 'drop'].forEach(eventName => {
        dropZone.addEventListener(eventName, () => {
            dropZone.classList.remove('drag-active');
            dropOverlay.classList.add('hidden');
            dropOverlay.classList.remove('flex');
        }, false);
    });

    // Hvatanje fajlova na ispuštanje (Drop)
    dropZone.addEventListener('drop', handleDrop, false);

    function handleDrop(e) {
        let dt = e.dataTransfer;
        let files = dt.files;
        processUpload(files);
    }

    // Hvatanje fajlova preko klasičnog dugmeta (Input change)
    if (fileInput) {
        fileInput.addEventListener('change', function () {
            processUpload(this.files);
            this.value = '';
        });
    }

    function processUpload(files) {
        if (files.length === 0) return;

        console.log(`Pokušaj uploada ${files.length} fajlova...`);

        // --- BUDUĆA BACKEND INTEGRACIJA ---
        // Ovdje ćeš koristiti FormData object da pošalješ fajlove na svoj lokalni server (ili VPS) preko PHP-a.
        // Primjer:
        // let formData = new FormData();
        // Array.from(files).forEach(file => formData.append('files[]', file));
        // fetch('api/upload.php', { method: 'POST', body: formData })
        //   .then(response => response.json())
        //   .then(data => { /* Kreiraj HTML elemente na osnovu odgovora */ });

        // Simulacija na frontendu: dodaj u TRENUTNI folder (currentPath)
        let lastId = null;
        Array.from(files).forEach(file => {
            lastId = addFileToCurrentFolder(file.name, formatBytes(file.size), getExt(file.name), file);
        });
        renderAll(lastId);
    }

    /* =========================================
       2. MODALI ZA KREIRANJE FOLDERA I FAJLOVA
    ========================================= */
    const modalFolder = document.getElementById('modal-folder');
    const modalFolderContent = document.getElementById('modal-folder-content');
    const folderInput = document.getElementById('new-folder-name');

    const modalFile = document.getElementById('modal-file');
    const modalFileContent = document.getElementById('modal-file-content');
    const fileInputName = document.getElementById('new-file-name');
    const fileInputExt = document.getElementById('new-file-ext');

    // Globalne funkcije pozvane iz HTML onClick atributa
    window.openFolderModal = () => {
        modalFolder.classList.remove('hidden');
        modalFolder.classList.add('flex');
        setTimeout(() => modalFolderContent.classList.replace('scale-95', 'scale-100'), 10);
        folderInput.focus();
    };

    window.closeFolderModal = () => {
        modalFolderContent.classList.replace('scale-100', 'scale-95');
        setTimeout(() => {
            modalFolder.classList.add('hidden');
            modalFolder.classList.remove('flex');
            folderInput.value = '';
        }, 200);
    };

    window.createFolder = () => {
        const name = folderInput.value.trim();
        if (name) {
            // BACKEND: fetch('api/create_folder.php', { method: 'POST', body: JSON.stringify({folderName: name}) })
            const newItem = { id: makeId(), name: name, type: 'folder', children: [] };
            currentFolder().children.unshift(newItem);
            persist();
            renderAll(newItem.id);
            closeFolderModal();
        }
    };

    window.openFileModal = () => {
        modalFile.classList.remove('hidden');
        modalFile.classList.add('flex');
        setTimeout(() => modalFileContent.classList.replace('scale-95', 'scale-100'), 10);
        fileInputName.focus();
    };

    window.closeFileModal = () => {
        modalFileContent.classList.replace('scale-100', 'scale-95');
        setTimeout(() => {
            modalFile.classList.add('hidden');
            modalFile.classList.remove('flex');
            fileInputName.value = '';
        }, 200);
    };

    window.createFile = () => {
        const name = fileInputName.value.trim();
        const ext = fileInputExt.value;
        if (name) {
            // BACKEND: fetch('api/create_file.php', { method: 'POST', ... })
            const newId = addFileToCurrentFolder(name + ext, '0 KB', ext);
            renderAll(newId);
            closeFileModal();
        }
    };

    // Dodavanje eventa za zatvaranje modala na "Enter" taster
    folderInput.addEventListener('keypress', (e) => { if (e.key === 'Enter') createFolder(); });
    fileInputName.addEventListener('keypress', (e) => { if (e.key === 'Enter') createFile(); });

    /* =========================================
       3. POMOĆNE FUNKCIJE ZA STATE (dodavanje/brisanje)
    ========================================= */
    function addFileToCurrentFolder(name, size, ext, fileObj) {
        const newItem = { id: makeId(), name: name, type: 'file', ext: ext, size: size, fileObj: fileObj || null };
        currentFolder().children.push(newItem);
        persist();
        return newItem.id;
    }

    /* =========================================
       4. BREADCRUMB (ulazak/izlazak iz foldera)
    ========================================= */
    const breadcrumbEl = document.getElementById('breadcrumb');
    const breadcrumbUpBtn = document.getElementById('breadcrumb-up');

    function renderBreadcrumb() {
        breadcrumbEl.innerHTML = '';

        currentPath.forEach((folder, index) => {
            const isLast = index === currentPath.length - 1;

            if (index > 0) {
                const sep = document.createElement('span');
                sep.className = 'mx-2';
                sep.textContent = '/';
                breadcrumbEl.appendChild(sep);
            }

            if (isLast) {
                const span = document.createElement('span');
                span.className = 'text-black';
                span.textContent = folder.name;
                breadcrumbEl.appendChild(span);
            } else {
                const a = document.createElement('a');
                a.href = '#';
                a.className = 'hover:text-black transition-colors';
                a.textContent = folder.name;
                a.addEventListener('click', (e) => {
                    e.preventDefault();
                    currentPath = currentPath.slice(0, index + 1);
                    renderAll();
                });
                breadcrumbEl.appendChild(a);
            }
        });

        // Dugme "Nazad" (izlazak jedan nivo) vidljivo samo ako nismo u korijenu
        if (currentPath.length > 1) {
            breadcrumbUpBtn.classList.remove('hidden');
        } else {
            breadcrumbUpBtn.classList.add('hidden');
        }
    }

    breadcrumbUpBtn.addEventListener('click', () => {
        if (currentPath.length > 1) {
            currentPath.pop();
            renderAll();
        }
    });

    /* =========================================
       5. RENDANJE GRIDA (folderi/fajlovi + opcije)
    ========================================= */
    const grid = document.getElementById('file-grid');

    function closeAllMenus() {
        grid.querySelectorAll('.options-menu').forEach(m => m.classList.add('hidden'));
    }

    function optionsControlsHTML(type) {
        const downloadBtn = type === 'file' ? `
                <button class="download-btn w-full text-left px-3 py-2 text-xs text-gray-700 hover:bg-gray-100 transition-colors flex items-center border-b border-gray-100">
                    <svg class="w-3.5 h-3.5 mr-2 pointer-events-none" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"></path></svg>
                    Preuzmi
                </button>` : '';

        return `
            <button class="options-btn absolute top-1 right-1 w-6 h-6 flex items-center justify-center text-gray-400 hover:text-black hover:bg-gray-200 opacity-0 group-hover:opacity-100 transition-opacity rounded-none z-10" title="Opcije">
                <svg class="w-4 h-4 pointer-events-none" fill="currentColor" viewBox="0 0 24 24"><path d="M12 8a2 2 0 100-4 2 2 0 000 4zm0 6a2 2 0 100-4 2 2 0 000 4zm0 6a2 2 0 100-4 2 2 0 000 4z"></path></svg>
            </button>
            <div class="options-menu hidden absolute top-8 right-1 w-36 bg-white border border-gray-200 shadow-lg z-20 text-left rounded-none">
                ${downloadBtn}
                <button class="rename-btn w-full text-left px-3 py-2 text-xs text-gray-700 hover:bg-gray-100 transition-colors flex items-center">
                    <svg class="w-3.5 h-3.5 mr-2 pointer-events-none" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path></svg>
                    Preimenuj
                </button>
                <button class="delete-item-btn w-full text-left px-3 py-2 text-xs text-red-500 hover:bg-red-50 transition-colors flex items-center border-t border-gray-100">
                    <svg class="w-3.5 h-3.5 mr-2 pointer-events-none" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
                    Izbriši
                </button>
            </div>
        `;
    }

    function folderCardHTML(item) {
        return `
            <div class="relative flex flex-col items-center justify-center p-4 border border-transparent hover:border-gray-200 hover:bg-gray-50 cursor-pointer transition-colors group file-card" data-id="${item.id}" data-type="folder">
                ${optionsControlsHTML('folder')}
                <svg class="w-12 h-12 text-gray-300 group-hover:text-black transition-colors pointer-events-none" fill="none" stroke="currentColor" stroke-width="1" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z"></path></svg>
                <span class="item-name mt-3 text-sm font-medium text-gray-900 text-center truncate w-full" title="${item.name}">${item.name}</span>
                <span class="text-xs text-gray-400">Folder</span>
            </div>
        `;
    }

    function fileCardHTML(item) {
        let badgeColor = 'bg-gray-500';
        let extLabel = item.ext.replace('.', '').toUpperCase();
        if (item.ext === '.pdf') badgeColor = 'bg-red-500';
        else if (item.ext === '.docx' || item.ext === '.doc') badgeColor = 'bg-blue-500';
        else if (item.ext === '.xlsx' || item.ext === '.xls') badgeColor = 'bg-green-500';
        else if (['.jpg', '.png', '.jpeg'].includes(item.ext)) badgeColor = 'bg-purple-500';

        return `
            <div class="relative flex flex-col items-center justify-center p-4 border border-transparent hover:border-gray-200 hover:bg-gray-50 cursor-pointer transition-colors group file-card" data-id="${item.id}" data-type="file">
                ${optionsControlsHTML('file')}
                <div class="relative pointer-events-none">
                    <svg class="w-12 h-12 text-gray-300 group-hover:text-black transition-colors" fill="none" stroke="currentColor" stroke-width="1" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path></svg>
                    <span class="absolute bottom-1 left-1/2 transform -translate-x-1/2 ${badgeColor} text-white text-[9px] font-bold px-1 rounded-none">${extLabel}</span>
                </div>
                <span class="item-name mt-3 text-sm font-medium text-gray-900 text-center truncate w-full" title="${item.name}">${item.name}</span>
                <span class="text-xs text-gray-400">${item.size}</span>
            </div>
        `;
    }

    function renderGrid(highlightId) {
        grid.innerHTML = '';

        const folder = currentFolder();
        // Folderi prvo, pa fajlovi
        const folders = folder.children.filter(c => c.type === 'folder');
        const files = folder.children.filter(c => c.type === 'file');

        folders.forEach(item => grid.insertAdjacentHTML('beforeend', folderCardHTML(item)));
        files.forEach(item => grid.insertAdjacentHTML('beforeend', fileCardHTML(item)));

        // Kratka pulse animacija za novododati item
        if (highlightId) {
            const el = grid.querySelector(`[data-id="${highlightId}"]`);
            if (el) {
                el.classList.add('animate-pulse');
                setTimeout(() => el.classList.remove('animate-pulse'), 1000);
            }
        }
    }

    function renderAll(highlightId) {
        renderBreadcrumb();
        renderGrid(highlightId);
    }

    /* =========================================
       6. INTERAKCIJA: ulazak u folder, opcije (⋮),
          preimenovanje, brisanje
    ========================================= */
    function startRename(card) {
        const id = card.getAttribute('data-id');
        const item = currentFolder().children.find(c => c.id === id);
        if (!item) return;

        const nameSpan = card.querySelector('.item-name');
        if (!nameSpan) return;

        const input = document.createElement('input');
        input.type = 'text';
        input.value = item.name;
        input.className = 'item-name-input mt-3 text-sm font-medium text-gray-900 text-center w-full border border-black px-1 py-0.5 outline-none rounded-none bg-white';

        nameSpan.replaceWith(input);
        input.focus();
        input.select();

        let committed = false;
        const commit = () => {
            if (committed) return;
            committed = true;
            const newName = input.value.trim();
            if (newName) {
                item.name = newName;
                persist();
            }
            renderGrid();
        };

        input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') { e.preventDefault(); commit(); }
            if (e.key === 'Escape') { e.preventDefault(); committed = true; renderGrid(); }
        });
        input.addEventListener('blur', commit);
    }

    function downloadItem(card) {
        const id = card.getAttribute('data-id');
        const item = currentFolder().children.find(c => c.id === id);
        if (!item || item.type !== 'file') return;

        if (item.dataUrl) {
            // Fajl generisan u aplikaciji (npr. PDF fakture) — sadržaj je već spremljen kao base64
            const a = document.createElement('a');
            a.href = item.dataUrl;
            a.download = item.name;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            return;
        }

        let blobUrl;

        if (item.fileObj) {
            // Stvarno uploadovan fajl -> preuzmi tačno taj fajl sa mašine na kojoj je uploadovan
            blobUrl = URL.createObjectURL(item.fileObj);
        } else {
            // Demo fajl (kreiran kroz "Novi Fajl" ili seed podaci) nema pravi sadržaj još uvijek,
            // pa preuzimamo placeholder da dugme ipak funkcioniše dok se ne poveže pravi backend
            const placeholder = `Ovo je demo fajl "${item.name}" iz PREVODILAC_OS sistema.\n\nKada se poveže sa serverom, ovdje će stajati pravi sadržaj fajla.`;
            blobUrl = URL.createObjectURL(new Blob([placeholder], { type: 'text/plain' }));
        }

        const a = document.createElement('a');
        a.href = blobUrl;
        a.download = item.name;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);

        setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
    }

    function deleteItem(card) {
        const id = card.getAttribute('data-id');
        currentFolder().children = currentFolder().children.filter(c => c.id !== id);
        persist();
        renderGrid();
    }

    grid.addEventListener('click', (e) => {
        const optionsBtn = e.target.closest('.options-btn');
        const downloadBtn = e.target.closest('.download-btn');
        const renameBtn = e.target.closest('.rename-btn');
        const deleteBtn = e.target.closest('.delete-item-btn');
        const card = e.target.closest('.file-card');

        // Klik na "..." dugme -> otvori/zatvori meni sa opcijama
        if (optionsBtn) {
            e.stopPropagation();
            const menu = optionsBtn.nextElementSibling;
            const isOpen = !menu.classList.contains('hidden');
            closeAllMenus();
            if (!isOpen) menu.classList.remove('hidden');
            return;
        }

        // Klik na "Preuzmi"
        if (downloadBtn) {
            e.stopPropagation();
            closeAllMenus();
            downloadItem(card);
            return;
        }

        // Klik na "Preimenuj"
        if (renameBtn) {
            e.stopPropagation();
            closeAllMenus();
            startRename(card);
            return;
        }

        // Klik na "Izbriši"
        if (deleteBtn) {
            e.stopPropagation();
            closeAllMenus();
            deleteItem(card);
            return;
        }

        // Klik na sam folder/fajl -> uđi u folder (fajlovi za sad nemaju akciju na klik)
        if (card) {
            const type = card.getAttribute('data-type');
            if (type === 'folder') {
                const id = card.getAttribute('data-id');
                const item = currentFolder().children.find(c => c.id === id);
                if (item) {
                    currentPath.push(item);
                    renderAll();
                }
            }
        }
    });

    // Zatvori otvoreni meni sa opcijama klikom bilo gdje van njega
    document.addEventListener('click', closeAllMenus);

    /* =========================================
       7. POMOĆNE FUNKCIJE (formatiranje)
    ========================================= */
    function getExt(filename) {
        let i = filename.lastIndexOf('.');
        return (i < 0) ? '' : filename.substr(i).toLowerCase();
    }

    function formatBytes(bytes, decimals = 1) {
        if (!+bytes) return '0 Bytes';
        const k = 1024;
        const dm = decimals < 0 ? 0 : decimals;
        const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
    }

    // Prvo iscrtavanje pri učitavanju stranice
    renderAll();
});