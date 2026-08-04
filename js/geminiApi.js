document.addEventListener('DOMContentLoaded', () => {

    /* =========================================
       0. ELEMENTI
    ========================================= */
    const sidebar = document.getElementById('sidebar');
    const chatScroll = document.getElementById('chat-scroll');
    const emptyState = document.getElementById('empty-state');
    const messageList = document.getElementById('message-list');
    const typingIndicator = document.getElementById('typing-indicator');
    const chatTitleEl = document.getElementById('chat-title');

    const chatInput = document.getElementById('chat-input');
    const sendBtn = document.getElementById('send-btn');

    const attachFileBtn = document.getElementById('attach-file-btn');
    const attachImageBtn = document.getElementById('attach-image-btn');
    const fileInputGeneric = document.getElementById('file-input-generic');
    const fileInputImage = document.getElementById('file-input-image');
    const attachmentPreview = document.getElementById('attachment-preview');

    const composerZone = document.getElementById('composer-zone');
    const dropOverlay = document.getElementById('drop-overlay');

    // Historija u glavnom sidebar meniju
    const newChatBtn = document.getElementById('new-chat-btn');
    const historyList = document.getElementById('history-list');
    const historyEmpty = document.getElementById('history-empty');
    const aiHistorySublist = document.getElementById('ai-history-sublist');
    const aiNavChevronBtn = document.getElementById('ai-nav-chevron-btn');
    const aiNavChevron = document.getElementById('ai-nav-chevron');

    // Dropdown izbor modela
    const modelSelectBtn = document.getElementById('model-select-btn');
    const modelSelectMenu = document.getElementById('model-select-menu');
    const modelSelectLabel = document.getElementById('model-select-label');
    const modelSelectDot = document.getElementById('model-select-dot');

    let pendingAttachments = []; // { id, file, name, size, ext, isImage, previewUrl }

    /* =========================================
       1. POMOĆNE FUNKCIJE
    ========================================= */
    function escapeHtml(str) {
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }

    function formatBytes(bytes, decimals = 1) {
        if (!+bytes) return '0 KB';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return `${parseFloat((bytes / Math.pow(k, i)).toFixed(decimals))} ${sizes[i]}`;
    }

    function getExt(filename) {
        const i = filename.lastIndexOf('.');
        return (i < 0) ? '' : filename.substr(i).toLowerCase();
    }

    function badgeColorForExt(ext) {
        if (ext === '.pdf') return 'bg-red-500';
        if (ext === '.docx' || ext === '.doc') return 'bg-blue-500';
        if (ext === '.xlsx' || ext === '.xls') return 'bg-green-500';
        if (['.jpg', '.jpeg', '.png', '.webp', '.gif'].includes(ext)) return 'bg-purple-500';
        return 'bg-gray-500';
    }

    function scrollToBottom() {
        chatScroll.scrollTo({ top: chatScroll.scrollHeight, behavior: 'smooth' });
    }

    /* =========================================
       2. DROPDOWN ZA IZBOR MODELA
       (samo frontend - kada spojiš API, iskoristi
       window.__selectedModel da odlučiš koji endpoint zvati)
    ========================================= */
    const MODEL_STORAGE_KEY = 'aiAssistantSelectedModel';
    const models = {
        claude: { label: 'Claude', color: 'bg-orange-500' },
        gpt:    { label: 'ChatGPT', color: 'bg-emerald-500' },
        gemini: { label: 'Gemini', color: 'bg-blue-500' },
        grok:   { label: 'Grok', color: 'bg-gray-900' }
    };

    window.__selectedModel = localStorage.getItem(MODEL_STORAGE_KEY) || 'gemini';

    function applyModelToUI(key) {
        const model = models[key];
        if (!model) return;
        modelSelectLabel.textContent = model.label;
        modelSelectDot.className = `w-2 h-2 ${model.color} mr-2.5 shrink-0`;
    }

    applyModelToUI(window.__selectedModel);

    modelSelectBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        modelSelectMenu.classList.toggle('hidden');
    });

    document.querySelectorAll('.model-option').forEach(btn => {
        btn.addEventListener('click', () => {
            const key = btn.dataset.model;
            window.__selectedModel = key;
            localStorage.setItem(MODEL_STORAGE_KEY, key);
            applyModelToUI(key);
            modelSelectMenu.classList.add('hidden');
        });
    });

    document.addEventListener('click', (e) => {
        if (!modelSelectMenu.contains(e.target) && e.target !== modelSelectBtn) {
            modelSelectMenu.classList.add('hidden');
        }
    });

    /* =========================================
       3. TOGGLE HISTORIJE U SIDEBARU
    ========================================= */
    function setHistoryExpanded(expanded) {
        if (expanded) {
            aiHistorySublist.classList.add('expanded');
            aiNavChevron.classList.add('rotate-180');
        } else {
            aiHistorySublist.classList.remove('expanded');
            aiNavChevron.classList.remove('rotate-180');
        }
    }

    aiNavChevronBtn.addEventListener('click', (e) => {
        e.preventDefault();
        setHistoryExpanded(!aiHistorySublist.classList.contains('expanded'));
    });

    // Otvorena po defaultu jer smo na AI Asistent stranici
    setHistoryExpanded(true);

    // Kada se glavni sidebar skupi (uska traka), sakrij podmeni historije da ne izgleda razbijeno
    const sidebarToggleBtn = document.getElementById('sidebar-toggle');
    if (sidebarToggleBtn) {
        sidebarToggleBtn.addEventListener('click', () => {
            setTimeout(() => {
                const collapsed = sidebar.classList.contains('w-16');
                if (collapsed) {
                    aiHistorySublist.classList.remove('expanded');
                }
            }, 0);
        });
    }

    /* =========================================================
       4. HISTORIJA RAZGOVORA
       -----------------------------------------------------------
       Za sada u localStorage (samo tekst + nazivi priloga, ne i
       sadržaj fajlova). Kada backend/baza budu spojeni, zamijeni
       loadConversations/saveConversations pravim API pozivima —
       ostatak logike (render, switch, create, delete) ostaje isti.
    ========================================================= */
    const STORAGE_KEY = 'aiAssistantConversations';

    function loadConversations() {
        try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || []; }
        catch (e) { return []; }
    }
    function saveConversations(list) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    }

    let conversations = loadConversations();
    let activeConversationId = null;

    function createConversation() {
        const convo = { id: 'conv-' + Date.now(), title: 'Novi razgovor', messages: [], updatedAt: Date.now() };
        conversations.unshift(convo);
        saveConversations(conversations);
        return convo;
    }

    function getActiveConversation() {
        return conversations.find(c => c.id === activeConversationId) || null;
    }

    function touchConversation(convo) {
        convo.updatedAt = Date.now();
        conversations = conversations.filter(c => c.id !== convo.id);
        conversations.unshift(convo);
        saveConversations(conversations);
    }

    function deriveTitle(text) {
        const clean = text.trim().replace(/\s+/g, ' ');
        return clean.length > 34 ? clean.slice(0, 34) + '…' : (clean || 'Novi razgovor');
    }

    function relativeTime(ts) {
        const mins = Math.floor((Date.now() - ts) / 60000);
        if (mins < 1) return 'sada';
        if (mins < 60) return `${mins} min`;
        const hrs = Math.floor(mins / 60);
        if (hrs < 24) return `${hrs} h`;
        const days = Math.floor(hrs / 24);
        if (days === 1) return 'jučer';
        return `${days} d`;
    }

    function renderHistoryList() {
        historyList.innerHTML = '';

        if (conversations.length === 0) {
            historyEmpty.classList.remove('hidden');
            return;
        }
        historyEmpty.classList.add('hidden');

        conversations.forEach(convo => {
            const isActive = convo.id === activeConversationId;
            const item = document.createElement('div');
            item.className = `group flex items-center px-2 py-2 cursor-pointer transition-colors border-l-2 ${
                isActive ? 'border-black bg-white' : 'border-transparent hover:bg-white hover:border-gray-300'
            }`;
            item.innerHTML = `
                <div class="min-w-0 flex-1">
                    <p class="text-xs font-medium truncate ${isActive ? 'text-black' : 'text-gray-600'}">${escapeHtml(convo.title)}</p>
                </div>
                <span class="text-[10px] text-gray-400 shrink-0 ml-1.5 group-hover:hidden">${relativeTime(convo.updatedAt)}</span>
                <button data-id="${convo.id}" title="Obriši razgovor" class="delete-convo-btn hidden group-hover:flex shrink-0 w-5 h-5 items-center justify-center text-gray-400 hover:text-black transition-colors ml-1.5">
                    <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
                </button>
            `;
            item.addEventListener('click', (e) => {
                if (e.target.closest('.delete-convo-btn')) return;
                switchConversation(convo.id);
            });
            item.querySelector('.delete-convo-btn').addEventListener('click', (e) => {
                e.stopPropagation();
                deleteConversation(convo.id);
            });
            historyList.appendChild(item);
        });
    }

    function switchConversation(id) {
        activeConversationId = id;
        const convo = getActiveConversation();
        if (!convo) return;

        chatTitleEl.textContent = convo.title;
        messageList.innerHTML = '';

        if (convo.messages.length === 0) {
            emptyState.classList.remove('hidden');
            messageList.classList.add('hidden');
        } else {
            emptyState.classList.add('hidden');
            messageList.classList.remove('hidden');
            convo.messages.forEach(msg => {
                if (msg.role === 'user') renderUserMessage(msg.text, msg.attachments || []);
                else renderAssistantMessage(msg.text);
            });
        }

        typingIndicator.classList.add('hidden');
        typingIndicator.classList.remove('flex');
        renderHistoryList();
        scrollToBottom();
    }

    function deleteConversation(id) {
        conversations = conversations.filter(c => c.id !== id);
        saveConversations(conversations);
        if (id === activeConversationId) startNewConversation();
        else renderHistoryList();
    }

    /* =========================================
       5. AUTO-RESIZE TEXTAREA + SEND DUGME STATE
    ========================================= */
    function autoResize() {
        chatInput.style.height = 'auto';
        chatInput.style.height = Math.min(chatInput.scrollHeight, 160) + 'px';
    }

    function updateSendState() {
        const hasText = chatInput.value.trim().length > 0;
        const hasAttachments = pendingAttachments.length > 0;
        sendBtn.disabled = !(hasText || hasAttachments);
    }

    chatInput.addEventListener('input', () => { autoResize(); updateSendState(); });
    chatInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }
    });

    /* =========================================
       6. PRILOZI (FAJLOVI / SLIKE)
    ========================================= */
    attachFileBtn.addEventListener('click', () => fileInputGeneric.click());
    attachImageBtn.addEventListener('click', () => fileInputImage.click());

    fileInputGeneric.addEventListener('change', function () { addAttachments(this.files); this.value = ''; });
    fileInputImage.addEventListener('change', function () { addAttachments(this.files); this.value = ''; });

    function addAttachments(fileList) {
        Array.from(fileList).forEach(file => {
            const ext = getExt(file.name);
            const isImage = file.type.startsWith('image/');
            pendingAttachments.push({
                id: 'att-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7),
                file, name: file.name, size: formatBytes(file.size), ext, isImage,
                previewUrl: isImage ? URL.createObjectURL(file) : null
            });
        });
        renderAttachmentPreview();
        updateSendState();
    }

    function removeAttachment(id) {
        pendingAttachments = pendingAttachments.filter(a => a.id !== id);
        renderAttachmentPreview();
        updateSendState();
    }

    function renderAttachmentPreview() {
        if (pendingAttachments.length === 0) {
            attachmentPreview.classList.add('hidden');
            attachmentPreview.classList.remove('flex');
            attachmentPreview.innerHTML = '';
            return;
        }
        attachmentPreview.classList.remove('hidden');
        attachmentPreview.classList.add('flex');
        attachmentPreview.innerHTML = '';

        pendingAttachments.forEach(att => {
            const chip = document.createElement('div');
            chip.className = 'flex items-center border border-gray-200 bg-gray-50 pl-1.5 pr-2 py-1.5 group hover:border-gray-300 transition-colors';

            if (att.isImage) {
                chip.innerHTML = `
                    <img src="${att.previewUrl}" class="w-7 h-7 object-cover border border-gray-200 shrink-0" />
                    <span class="text-xs text-gray-700 font-medium ml-2 max-w-[120px] truncate" title="${escapeHtml(att.name)}">${escapeHtml(att.name)}</span>
                    <button data-id="${att.id}" class="remove-att-btn ml-2 text-gray-400 hover:text-black transition-colors shrink-0">
                        <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12"></path></svg>
                    </button>`;
            } else {
                const badge = badgeColorForExt(att.ext);
                chip.innerHTML = `
                    <span class="w-7 h-7 shrink-0 flex items-center justify-center relative border border-gray-200 bg-white">
                        <svg class="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z"></path></svg>
                        <span class="absolute -bottom-1 left-1/2 -translate-x-1/2 ${badge} text-white text-[7px] font-bold px-1">${att.ext.replace('.', '').toUpperCase()}</span>
                    </span>
                    <div class="ml-2">
                        <span class="text-xs text-gray-700 font-medium block max-w-[120px] truncate" title="${escapeHtml(att.name)}">${escapeHtml(att.name)}</span>
                        <span class="text-[10px] text-gray-400">${att.size}</span>
                    </div>
                    <button data-id="${att.id}" class="remove-att-btn ml-2 text-gray-400 hover:text-black transition-colors shrink-0">
                        <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12"></path></svg>
                    </button>`;
            }
            attachmentPreview.appendChild(chip);
        });

        attachmentPreview.querySelectorAll('.remove-att-btn').forEach(btn => {
            btn.addEventListener('click', () => removeAttachment(btn.dataset.id));
        });
    }

    /* =========================================
       7. DRAG & DROP PRILOGA
    ========================================= */
    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
        composerZone.addEventListener(eventName, (e) => { e.preventDefault(); e.stopPropagation(); });
    });
    ['dragenter', 'dragover'].forEach(eventName => {
        composerZone.addEventListener(eventName, () => {
            dropOverlay.classList.remove('hidden'); dropOverlay.classList.add('flex');
        });
    });
    ['dragleave', 'drop'].forEach(eventName => {
        composerZone.addEventListener(eventName, () => {
            dropOverlay.classList.add('hidden'); dropOverlay.classList.remove('flex');
        });
    });
    composerZone.addEventListener('drop', (e) => {
        const files = e.dataTransfer.files;
        if (files && files.length) addAttachments(files);
    });

    /* =========================================
       8. RENDEROVANJE PORUKA U CHATU
    ========================================= */
    function renderUserMessage(text, attachments) {
        emptyState.classList.add('hidden');
        messageList.classList.remove('hidden');

        const row = document.createElement('div');
        row.className = 'flex justify-end msg-in';

        let attachmentsHtml = '';
        if (attachments.length) {
            attachmentsHtml = `<div class="flex flex-wrap gap-2 mb-2 justify-end">` +
                attachments.map(att => {
                    if (att.isImage && att.previewUrl) {
                        return `<img src="${att.previewUrl}" class="w-20 h-20 object-cover border border-gray-700" />`;
                    }
                    const badge = badgeColorForExt(att.ext);
                    return `
                        <div class="flex items-center border border-gray-700 bg-gray-900 pl-1.5 pr-2 py-1.5">
                            <span class="w-6 h-6 shrink-0 flex items-center justify-center relative">
                                <svg class="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z"></path></svg>
                                <span class="absolute -bottom-1 left-1/2 -translate-x-1/2 ${badge} text-white text-[7px] font-bold px-1">${att.ext.replace('.', '').toUpperCase()}</span>
                            </span>
                            <span class="text-xs text-gray-200 font-medium ml-1.5 max-w-[110px] truncate">${escapeHtml(att.name)}</span>
                        </div>`;
                }).join('') + `</div>`;
        }

        const textHtml = text ? `<p class="text-sm whitespace-pre-wrap break-words">${escapeHtml(text)}</p>` : '';

        row.innerHTML = `
            <div class="max-w-lg">
                ${attachmentsHtml}
                ${textHtml ? `<div class="bg-black text-white px-4 py-3">${textHtml}</div>` : ''}
            </div>`;
        messageList.appendChild(row);
        scrollToBottom();
    }

    function renderAssistantMessage(text) {
        const row = document.createElement('div');
        row.className = 'flex items-start space-x-3 msg-in';
        row.innerHTML = `
            <div class="w-8 h-8 shrink-0 bg-black text-white flex items-center justify-center">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z"></path></svg>
            </div>
            <div class="max-w-lg border border-gray-200 bg-white px-4 py-3">
                <p class="text-sm text-gray-900 whitespace-pre-wrap break-words">${escapeHtml(text)}</p>
            </div>`;
        messageList.appendChild(row);
        scrollToBottom();
    }

    /* =========================================
       9. SLANJE PORUKE
    ========================================= */
    function sendMessage() {
        const text = chatInput.value.trim();
        if (!text && pendingAttachments.length === 0) return;

        let convo = getActiveConversation();
        if (!convo) { convo = createConversation(); activeConversationId = convo.id; }

        const priorMessages = convo.messages.slice(); // historija PRIJE ove poruke (kontekst za Gemini)
        const attachmentsForRequest = pendingAttachments.slice(); // File objekti za slanje na API

        const attachmentsMeta = pendingAttachments.map(a => ({
            name: a.name, ext: a.ext, isImage: a.isImage, previewUrl: a.previewUrl
        }));

        renderUserMessage(text, pendingAttachments);
        convo.messages.push({ role: 'user', text, attachments: attachmentsMeta });

        if (convo.messages.filter(m => m.role === 'user').length === 1) {
            convo.title = deriveTitle(text || (attachmentsMeta[0] ? attachmentsMeta[0].name : 'Novi razgovor'));
            chatTitleEl.textContent = convo.title;
        }

        touchConversation(convo);
        renderHistoryList();

        pendingAttachments = [];
        renderAttachmentPreview();
        chatInput.value = '';
        autoResize();
        updateSendState();

        typingIndicator.classList.remove('hidden');
        typingIndicator.classList.add('flex');
        scrollToBottom();

        window.__requestAIResponse(text, attachmentsForRequest, priorMessages, (replyText) => {
            typingIndicator.classList.add('hidden');
            typingIndicator.classList.remove('flex');
            renderAssistantMessage(replyText);
            convo.messages.push({ role: 'assistant', text: replyText, attachments: [] });
            touchConversation(convo);
            renderHistoryList();
        });
    }

    /* =========================================
       9b. STVARNI POZIV NA GEMINI API (preko backenda)
       -----------------------------------------
       Ostali modeli (Claude/GPT/Grok) nemaju još backend
       proxy, pa i dalje prikazuju simulirani odgovor dok se
       ne dodaju analogne rute (npr. routes/ai.js -> /claude).
    ========================================= */
    const AI_API_BASE = (window.PREVODILAC_API_BASE || 'http://localhost:3000') + '/api/ai';

    function fileToBase64(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => {
                // reader.result je "data:<mime>;base64,<data>" — uzimamo dio poslije zareza
                const base64 = String(reader.result).split(',')[1] || '';
                resolve({ mimeType: file.type || 'application/octet-stream', data: base64 });
            };
            reader.onerror = () => reject(new Error('Greška pri čitanju fajla: ' + file.name));
            reader.readAsDataURL(file);
        });
    }

    function buildGeminiHistory(messages) {
        return messages
            .filter(m => m.text && m.text.trim())
            .map(m => ({
                role: m.role === 'assistant' ? 'model' : 'user',
                parts: [{ text: m.text }]
            }));
    }

    window.__requestAIResponse = async function (text, attachmentsForRequest, priorMessages, onDone) {
        if (window.__selectedModel !== 'gemini') {
            setTimeout(() => {
                const modelLabel = models[window.__selectedModel] ? models[window.__selectedModel].label : 'AI';
                onDone(`Ovo je prikaz izgleda odgovora (${modelLabel}) — model još nije povezan. Trenutno je stvarno spojen samo Gemini.`);
            }, 900);
            return;
        }

        try {
            const attachments = await Promise.all(attachmentsForRequest.map(a => fileToBase64(a.file)));
            const history = buildGeminiHistory(priorMessages);

            const res = await fetch(AI_API_BASE + '/gemini', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ message: text, history, attachments })
            });

            let data = null;
            try { data = await res.json(); } catch (e) { /* npr. prazan odgovor */ }

            if (!res.ok || !data || data.success === false) {
                throw new Error((data && data.message) || `HTTP ${res.status}`);
            }

            onDone(data.reply);
        } catch (err) {
            onDone('⚠️ Greška prilikom poziva Gemini API-ja: ' + err.message);
        }
    };

    sendBtn.addEventListener('click', sendMessage);

    document.querySelectorAll('.suggestion-chip').forEach(chip => {
        chip.addEventListener('click', () => {
            chatInput.value = chip.textContent.trim();
            autoResize();
            updateSendState();
            chatInput.focus();
        });
    });

    /* =========================================
       10. NOVI RAZGOVOR
    ========================================= */
    function startNewConversation() {
        activeConversationId = null;
        chatTitleEl.textContent = 'AI Asistent';
        messageList.innerHTML = '';
        messageList.classList.add('hidden');
        emptyState.classList.remove('hidden');
        pendingAttachments = [];
        renderAttachmentPreview();
        chatInput.value = '';
        autoResize();
        updateSendState();
        typingIndicator.classList.add('hidden');
        typingIndicator.classList.remove('flex');
        renderHistoryList();
        chatInput.focus();
    }

    newChatBtn.addEventListener('click', startNewConversation);

    /* =========================================
       11. INICIJALNO STANJE
    ========================================= */
    updateSendState();
    renderHistoryList();

    if (conversations.length > 0) switchConversation(conversations[0].id);
    else startNewConversation();
});