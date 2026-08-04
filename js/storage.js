/* =========================================
   PREVODILAC_OS — ZAJEDNIČKO SKLADIŠTE FAJL SISTEMA
   -----------------------------------------
   Ranije je ovaj fajl čuvao cijeli fajl sistem u
   localStorage-u u browseru, kako bi ga i druge
   stranice (npr. fakture.html) mogle dijeliti.

   Sada je "izvor istine" pravi Express backend
   (routes/files.js), pa ove funkcije samo šalju
   zahtjeve na server — fajlovi dodani sa bilo koje
   stranice (npr. generisane fakture) stvarno se
   snimaju na disk i vidljivi su svugdje, uključujući
   files.html.

   VAŽNO — funkcije su sada ASINHRONE (vraćaju Promise)
   jer rade prave mrežne (fetch) pozive. Kod koji ih
   poziva mora koristiti `await` ili `.then()`, npr.:

       const id = await window.PrevodilacStorage.addFileToRootFolder(
           'Fakture i Računi', 'Faktura_001.pdf', '.pdf', '84 KB', dataUrl
       );
========================================= */
(function (window) {
    const API_BASE = (window.PREVODILAC_API_BASE || 'http://localhost:3000') + '/api/files';

    async function apiRequest(path, options = {}) {
        let res;
        try {
            res = await fetch(API_BASE + path, options);
        } catch (networkErr) {
            throw new Error('Server nije dostupan (' + API_BASE + '). Provjeri da li je backend pokrenut.');
        }
        let data = null;
        try { data = await res.json(); } catch (e) { /* npr. binarni odgovor */ }
        if (!res.ok || (data && data.success === false)) {
            throw new Error((data && data.message) || `HTTP ${res.status}`);
        }
        return data;
    }

    // Vraća cijelo trenutno stablo fajl sistema sa servera
    async function loadFileSystem() {
        return apiRequest('/');
    }

    // Osigura da folder sa datim nazivom postoji u korijenu servera
    // (npr. "Fakture i Računi"). Vraća ažurirano stablo.
    async function ensureRootFolder(name) {
        const data = await apiRequest('/folder', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ parentId: 'root', name })
        });
        return data.tree;
    }

    // Doda fajl (npr. generisani PDF fakture, kao base64 dataUrl) u folder po
    // nazivu u korijenu servera. Backend kreira folder ako ne postoji i
    // stvarno snima fajl na disk. Vraća id novog fajla.
    async function addFileToRootFolder(folderName, fileName, ext, size, dataUrl) {
        const data = await apiRequest('/dataurl', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ folderName, fileName, ext, size, dataUrl })
        });
        return data.item.id;
    }

    window.PrevodilacStorage = {
        loadFileSystem,
        ensureRootFolder,
        addFileToRootFolder
    };
})(window);