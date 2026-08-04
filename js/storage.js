/* =========================================
   PREVODILAC_OS — ZAJEDNIČKO SKLADIŠTE FAJL SISTEMA
   -----------------------------------------
   Ovaj fajl je zajednička "baza" za fajl sistem
   (files.html) koju koriste i druge stranice
   (npr. fakture.html) kako bi mogle spremiti
   dokumente direktno u odgovarajući folder, a da
   se promjene vide svugdje (preko localStorage-a).
========================================= */
(function (window) {
    const STORAGE_KEY = 'prevodilac_os_files';

    let idCounter = 1;
    function makeId() { return 'item-' + (idCounter++) + '-' + Date.now(); }

    // Početna (demo) struktura — koristi se samo ako localStorage još nema podataka
    function defaultFileSystem() {
        return {
            id: 'root',
            name: 'Server',
            type: 'folder',
            children: [
                {
                    id: makeId(), name: 'Njemački Prevodi', type: 'folder', children: [
                        {
                            id: makeId(), name: '2026', type: 'folder', children: [
                                { id: makeId(), name: 'Januar', type: 'folder', children: [] },
                                { id: makeId(), name: 'Ugovor_BMW.pdf', type: 'file', ext: '.pdf', size: '2.4 MB' },
                                { id: makeId(), name: 'Nalaz_Prevod.docx', type: 'file', ext: '.docx', size: '14 KB' }
                            ]
                        }
                    ]
                }
            ]
        };
    }

    // fileObj (pravi File objekat) se ne može spremiti u localStorage — uklonimo ga prije snimanja
    function stripUnstorable(node) {
        const clone = { id: node.id, name: node.name, type: node.type };
        if (node.type === 'folder') {
            clone.children = (node.children || []).map(stripUnstorable);
        } else {
            clone.ext = node.ext;
            clone.size = node.size;
            if (node.dataUrl) clone.dataUrl = node.dataUrl; // baza64 sadržaj (npr. generisani PDF)
        }
        return clone;
    }

    function loadFileSystem() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (raw) return JSON.parse(raw);
        } catch (e) { /* fallback ispod */ }
        const fresh = defaultFileSystem();
        saveFileSystem(fresh);
        return fresh;
    }

    function saveFileSystem(tree) {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(stripUnstorable(tree)));
        } catch (e) {
            console.error('Greška prilikom snimanja fajl sistema:', e);
        }
    }

    // Pronađi (ili kreiraj) folder direktno u korijenu servera po nazivu — koristi se
    // za automatsko spremanje generisanih faktura u folder "Fakture i Računi"
    function ensureRootFolder(name) {
        const tree = loadFileSystem();
        let folder = tree.children.find(c => c.type === 'folder' && c.name === name);
        if (!folder) {
            folder = { id: makeId(), name: name, type: 'folder', children: [] };
            tree.children.unshift(folder);
        }
        saveFileSystem(tree);
        return tree;
    }

    // Doda fajl (npr. generisani PDF, sa base64 dataUrl sadržajem) u folder po nazivu u korijenu.
    // Kreira folder ako ne postoji. Vraća id novog fajla.
    function addFileToRootFolder(folderName, fileName, ext, size, dataUrl) {
        const tree = loadFileSystem();
        let folder = tree.children.find(c => c.type === 'folder' && c.name === folderName);
        if (!folder) {
            folder = { id: makeId(), name: folderName, type: 'folder', children: [] };
            tree.children.unshift(folder);
        }
        const newItem = { id: makeId(), name: fileName, type: 'file', ext: ext, size: size, dataUrl: dataUrl || null };
        folder.children.unshift(newItem);
        saveFileSystem(tree);
        return newItem.id;
    }

    window.PrevodilacStorage = {
        STORAGE_KEY,
        makeId,
        defaultFileSystem,
        loadFileSystem,
        saveFileSystem,
        ensureRootFolder,
        addFileToRootFolder
    };
})(window);
