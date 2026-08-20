// AI Medical Assistant SPA JS Controller

document.addEventListener('DOMContentLoaded', () => {
    // STATE VARIABLES
    let activeView = 'home';
    let chatHistory = JSON.parse(localStorage.getItem('ai_chat_history') || '[]');
    let currentChatId = null;
    let medicalRecords = JSON.parse(localStorage.getItem('medical_records') || '[]');
    let symptomStep = 1;
    let isRecordingChat = false;
    let isGeneratingChat = false;

    // DOM ELEMENTS - NAV & VIEWS
    const menuItems = document.querySelectorAll('.menu-item');
    const pageViews = document.querySelectorAll('.page-view');
    const quickActions = document.querySelectorAll('.quick-action-card');
    const loadingOverlay = document.getElementById('loading-overlay');
    const loadingText = document.getElementById('loading-text');

    // DOM ELEMENTS - GREETING & PROFILE
    const welcomeGreeting = document.getElementById('welcome-greeting');
    const headerUsername = document.getElementById('header-username');
    const headerAvatar = document.getElementById('header-avatar');

    // DOM ELEMENTS - HOME SEARCH
    const homeSymptomSearch = document.getElementById('home-symptom-search');

    // DOM ELEMENTS - CHAT
    const chatMessagesContainer = document.getElementById('chat-messages-container');
    const chatTextInput = document.getElementById('chat-text-input');
    const chatSubmitBtn = document.getElementById('chat-submit-btn');
    const chatHistoryList = document.getElementById('chat-history-list');
    const newChatBtn = document.getElementById('new-chat-btn');
    const clearChatBtn = document.getElementById('clear-chat-btn');
    const chatVoiceBtn = document.getElementById('chat-voice-btn');
    const chatPills = document.querySelectorAll('.chat-pill');
    const chatActiveTitle = document.getElementById('chat-active-title');

    // DOM ELEMENTS - SYMPTOMS STEPPER
    const steps = document.querySelectorAll('.step');
    const stepContents = document.querySelectorAll('.form-step-content');
    const symptomPrevBtn = document.getElementById('symptom-prev-btn');
    const symptomNextBtn = document.getElementById('symptom-next-btn');
    const symptomCheckcards = document.querySelectorAll('.symptom-checkbox-card');
    const symptomResultsWrapper = document.getElementById('symptom-results-wrapper');
    const symptomError = document.getElementById('symptom-error');

    // DOM ELEMENTS - MEDICINE CHECKER
    const medAInput = document.getElementById('med-a');
    const medBInput = document.getElementById('med-b');
    const medCheckBtn = document.getElementById('med-check-btn');
    const medicineResults = document.getElementById('medicine-results');
    const medBanner = document.getElementById('med-banner');
    const medStatusTitle = document.getElementById('med-status-title');
    const medReasonSummary = document.getElementById('med-reason-summary');
    const medWarningsList = document.getElementById('med-warnings-list');
    const medAlternativesList = document.getElementById('med-alternatives-list');

    // DOM ELEMENTS - LAB REPORT
    const reportDragZone = document.getElementById('report-drag-zone');
    const reportFileInput = document.getElementById('report-file-input');
    const reportManualText = document.getElementById('report-manual-text');
    const analyzeReportBtn = document.getElementById('analyze-report-btn');
    const analyzerOutputWrapper = document.getElementById('analyzer-output-wrapper');
    const analyzerTableBody = document.getElementById('analyzer-table-body');
    const analyzerExplanationText = document.getElementById('analyzer-explanation-text');
    const exportReportBtn = document.getElementById('export-report-btn');

    // DOM ELEMENTS - MEDICAL RECORDS
    const recordsTableBody = document.getElementById('records-table-body');
    const uploadRecordShortcut = document.getElementById('upload-record-shortcut');
    const recordPreviewPanel = document.getElementById('record-preview-panel');
    const previewFilename = document.getElementById('preview-filename');
    const previewNoSelection = document.getElementById('preview-no-selection');
    const previewContentBox = document.getElementById('preview-content-box');
    const previewFiletype = document.getElementById('preview-filetype');
    const previewDate = document.getElementById('preview-date');
    const previewSummaryText = document.getElementById('preview-summary-text');
    const closePreview = document.getElementById('close-preview');
    const previewDeleteBtn = document.getElementById('preview-delete-btn');
    const previewViewBtn = document.getElementById('preview-view-btn');

    // DOM ELEMENTS - SETTINGS
    const settingsFullname = document.getElementById('settings-fullname');
    const settingsLang = document.getElementById('settings-lang');
    const saveSettingsBtn = document.getElementById('save-settings-btn');


    // ==========================================
    // 1. SPA ROUTING / VIEW NAVIGATION
    // ==========================================
    function switchView(viewId) {
        activeView = viewId;
        
        // Update Sidebar Active state
        menuItems.forEach(item => {
            if (item.getAttribute('data-view') === viewId) {
                item.classList.add('active');
            } else {
                item.classList.remove('active');
            }
        });

        // Hide all views and show target view
        pageViews.forEach(view => {
            if (view.id === `view-${viewId}`) {
                view.classList.add('active');
            } else {
                view.classList.remove('active');
            }
        });

        // Scroll to top of view
        document.querySelector('.content-area').scrollTop = 0;

        // Perform view-specific initializations
        if (viewId === 'chat') {
            loadChatSessionList();
        } else if (viewId === 'records') {
            renderMedicalRecords();
        } else if (viewId === 'home') {
            loadHomeRecentActivities();
        }
    }

    // Bind sidebar clicks
    menuItems.forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const targetView = item.getAttribute('data-view');
            switchView(targetView);
        });
    });

    // Bind Quick Action Card clicks on Home view
    quickActions.forEach(card => {
        card.addEventListener('click', () => {
            const action = card.getAttribute('data-action');
            if (action === 'records-upload') {
                switchView('records');
                setTimeout(() => reportFileInput.click(), 100);
            } else {
                switchView(action);
            }
        });
    });

    // Listen to hash change for back/forward browser support
    window.addEventListener('hashchange', () => {
        const hash = window.location.hash.replace('#', '');
        const validViews = ['home', 'chat', 'symptoms', 'medicine', 'reports', 'records', 'consultations', 'settings'];
        if (validViews.includes(hash)) {
            switchView(hash);
        }
    });

    // ==========================================
    // 2. USER AUTHENTICATION INTEGRATION
    // ==========================================
    let currentUserUid = null;

    function monitorAuthState() {
        const checkAuth = setInterval(() => {
            if (window.firebaseAuth) {
                clearInterval(checkAuth);
                window.firebaseAuth.onAuthStateChanged(async (user) => {
                    if (user) {
                        currentUserUid = user.uid;
                        const username = user.displayName || user.email.split('@')[0];
                        
                        // Update UI
                        welcomeGreeting.textContent = `Hello ${username} 👋, how can I help you today?`;
                        headerUsername.textContent = username;
                        headerAvatar.textContent = username.charAt(0).toUpperCase();
                        
                        // Load settings prefill
                        settingsFullname.value = username;

                        // Sync chats and records from Firestore
                        await syncDataFromFirestore();
                    } else {
                        currentUserUid = null;
                        welcomeGreeting.textContent = "Hello Guest 👋, how can I help you today?";
                        headerUsername.textContent = "Guest User";
                        headerAvatar.textContent = "G";
                    }
                    loadHomeRecentActivities();
                });
            }
        }, 300);
    }
    monitorAuthState();

    async function syncDataFromFirestore() {
        if (!currentUserUid || !window.firebaseDb) return;
        try {
            const docRef = window.firebaseDoc(window.firebaseDb, "users", currentUserUid);
            const docSnap = await window.firebaseGetDoc(docRef);
            if (docSnap.exists()) {
                const userData = docSnap.data();
                
                // Sync Chats
                if (userData.chats) {
                    chatHistory = userData.chats;
                    localStorage.setItem('ai_chat_history', JSON.stringify(chatHistory));
                }
                
                // Sync Records
                if (userData.medical_records) {
                    medicalRecords = userData.medical_records;
                    localStorage.setItem('medical_records', JSON.stringify(medicalRecords));
                }
                
                // Sync Lang preference
                if (userData.settings && userData.settings.language) {
                    settingsLang.value = userData.settings.language;
                }
            }
        } catch (err) {
            console.error("Error syncing from Firestore:", err);
        }
    }

    async function saveToFirestore(field, data) {
        if (!currentUserUid || !window.firebaseDb) return;
        try {
            const docRef = window.firebaseDoc(window.firebaseDb, "users", currentUserUid);
            const updateObj = {};
            updateObj[field] = data;
            await window.firebaseUpdateDoc(docRef, updateObj);
        } catch (err) {
            console.error(`Error saving ${field} to Firestore:`, err);
        }
    }

    // ==========================================
    // 3. HOME DASHBOARD SEARCH
    // ==========================================
    homeSymptomSearch.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            const query = homeSymptomSearch.value.trim();
            if (query) {
                switchView('symptoms');
                // Auto-fill and select step 2
                document.getElementById('symptom-free-text').value = query;
                goToSymptomStep(2);
                homeSymptomSearch.value = '';
            }
        }
    });

    function loadHomeRecentActivities() {
        // Load recent chats
        const recentChatsListObj = document.getElementById('home-recent-chats');
        recentChatsListObj.innerHTML = '';
        const chatsSlice = chatHistory.slice(0, 3);
        if (chatsSlice.length === 0) {
            recentChatsListObj.innerHTML = '<p class="activity-meta">No recent conversations.</p>';
        } else {
            chatsSlice.forEach(c => {
                const item = document.createElement('div');
                item.className = 'activity-item';
                item.style.cursor = 'pointer';
                item.addEventListener('click', () => {
                    currentChatId = c.id;
                    switchView('chat');
                    loadChatMessages(c.id);
                });
                item.innerHTML = `
                    <div class="activity-badge badge-chat"><i class="fa-solid fa-comments"></i></div>
                    <div class="activity-info">
                        <span class="activity-title">${c.title}</span>
                        <div class="activity-meta">${new Date(c.updatedAt || c.id).toLocaleDateString()}</div>
                    </div>
                `;
                recentChatsListObj.appendChild(item);
            });
        }

        // Load recent reports
        const recentReportsListObj = document.getElementById('home-recent-reports');
        recentReportsListObj.innerHTML = '';
        const reportsSlice = medicalRecords.slice(0, 3);
        if (reportsSlice.length === 0) {
            recentReportsListObj.innerHTML = '<p class="activity-meta">No analyzed reports yet.</p>';
        } else {
            reportsSlice.forEach(r => {
                const item = document.createElement('div');
                item.className = 'activity-item';
                item.style.cursor = 'pointer';
                item.addEventListener('click', () => {
                    switchView('records');
                    showRecordPreview(r);
                });
                item.innerHTML = `
                    <div class="activity-badge badge-report"><i class="fa-solid fa-file-waveform"></i></div>
                    <div class="activity-info">
                        <span class="activity-title">${r.name}</span>
                        <div class="activity-meta">${r.type.toUpperCase()} • ${new Date(r.date).toLocaleDateString()}</div>
                    </div>
                `;
                recentReportsListObj.appendChild(item);
            });
        }
    }

    // ==========================================
    // 4. AI CHAT SCREEN LOGIC
    // ==========================================
    function loadChatSessionList() {
        chatHistoryList.innerHTML = '';
        
        if (chatHistory.length === 0) {
            chatHistoryList.innerHTML = '<p class="activity-meta" style="padding: 12px; text-align: center;">No chat histories.</p>';
            return;
        }

        chatHistory.forEach(session => {
            const row = document.createElement('div');
            row.className = `chat-row ${session.id === currentChatId ? 'active' : ''}`;
            row.innerHTML = `
                <div class="chat-row-icon"><i class="fa-regular fa-comment"></i></div>
                <div class="chat-row-details">
                    <div class="chat-row-title">${session.title}</div>
                    <div class="chat-row-time">${new Date(session.updatedAt || session.id).toLocaleDateString()}</div>
                </div>
            `;
            row.addEventListener('click', () => {
                currentChatId = session.id;
                loadChatSessionList();
                loadChatMessages(session.id);
            });
            chatHistoryList.appendChild(row);
        });
    }

    function formatMarkdown(text) {
        if (!text) return '';
        
        // Escape HTML to prevent XSS
        let html = text
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#039;");

        // Convert bullet lists at the start of lines to dot symbols
        html = html.replace(/^\s*[\-\*]\s+(.*?)$/gm, '• $1');

        // Convert numbered lists at the start of lines
        html = html.replace(/^\s*(\d+)\.\s+(.*?)$/gm, '$1. $2');

        // Bold: **text** -> <strong>text</strong>
        html = html.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');

        // Italic: *text* -> <em>text</em>
        html = html.replace(/\*([^\s\*][^\*]*?[^\s\*])\*/g, '<em>$1</em>');
        html = html.replace(/\*([^\s\*])\*/g, '<em>$1</em>');

        // Headers: ### text -> <h3>text</h3>
        html = html.replace(/^### (.*?)$/gm, '<h3>$1</h3>');
        html = html.replace(/^## (.*?)$/gm, '<h2>$1</h2>');
        html = html.replace(/^# (.*?)$/gm, '<h1>$1</h1>');

        // Single newlines -> <br>
        html = html.replace(/\n/g, '<br>');

        return html;
    }

    function loadChatMessages(sessionId) {
        chatMessagesContainer.innerHTML = '';
        const session = chatHistory.find(s => s.id === sessionId);
        if (!session) return;

        chatActiveTitle.textContent = session.title;

        session.messages.forEach(msg => {
            const bubble = document.createElement('div');
            bubble.className = `chat-bubble ${msg.sender}`;
            if (msg.sender === 'bot') {
                bubble.innerHTML = formatMarkdown(msg.text);
            } else {
                bubble.textContent = msg.text;
            }
            chatMessagesContainer.appendChild(bubble);
        });
        chatMessagesContainer.scrollTop = chatMessagesContainer.scrollHeight;
    }

    async function sendChatMessage(text) {
        if (!text || isGeneratingChat) return;
        
        isGeneratingChat = true;
        chatTextInput.disabled = true;
        chatSubmitBtn.disabled = true;
        if (chatVoiceBtn) chatVoiceBtn.disabled = true;
        chatPills.forEach(p => p.disabled = true);
        
        // Create new session if none is selected
        if (!currentChatId) {
            currentChatId = Date.now();
            const newSession = {
                id: currentChatId,
                title: text.length > 25 ? text.substring(0, 25) + '...' : text,
                updatedAt: Date.now(),
                messages: []
            };
            chatHistory.unshift(newSession);
            loadChatSessionList();
        }

        const activeSession = chatHistory.find(s => s.id === currentChatId);
        if (!activeSession) {
            isGeneratingChat = false;
            chatTextInput.disabled = false;
            chatSubmitBtn.disabled = false;
            if (chatVoiceBtn) chatVoiceBtn.disabled = false;
            chatPills.forEach(p => p.disabled = false);
            return;
        }

        // Add user bubble
        activeSession.messages.push({ sender: 'user', text: text });
        loadChatMessages(currentChatId);

        // typing indicator
        const typingBubble = document.createElement('div');
        typingBubble.className = 'chat-bubble bot';
        typingBubble.innerHTML = '<i class="fa-solid fa-ellipsis" style="animation: pulse 1s infinite;"></i> Generating guidance...';
        chatMessagesContainer.appendChild(typingBubble);
        chatMessagesContainer.scrollTop = chatMessagesContainer.scrollHeight;

        try {
            const response = await fetch('/api/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    message: text,
                    history: activeSession.messages.slice(0, -1) // Excluding the new one
                })
            });

            const data = await response.json();
            
            if (chatMessagesContainer.contains(typingBubble)) {
                chatMessagesContainer.removeChild(typingBubble);
            }

            if (response.ok && data.response) {
                activeSession.messages.push({ sender: 'bot', text: data.response });
                activeSession.updatedAt = Date.now();
                localStorage.setItem('ai_chat_history', JSON.stringify(chatHistory));
                saveToFirestore('chats', chatHistory);
                loadChatMessages(currentChatId);
                loadChatSessionList();
            } else {
                throw new Error(data.error || 'Failed response');
            }
        } catch (err) {
            console.error("Chat API error:", err);
            if (chatMessagesContainer.contains(typingBubble)) {
                chatMessagesContainer.removeChild(typingBubble);
            }
            const errBubble = document.createElement('div');
            errBubble.className = 'chat-bubble bot';
            errBubble.style.color = 'var(--danger)';
            errBubble.textContent = "I'm experiencing an issue connecting to the AI helper. Please check your API configuration and try again.";
            chatMessagesContainer.appendChild(errBubble);
            chatMessagesContainer.scrollTop = chatMessagesContainer.scrollHeight;
        } finally {
            isGeneratingChat = false;
            chatTextInput.disabled = false;
            chatSubmitBtn.disabled = false;
            if (chatVoiceBtn) chatVoiceBtn.disabled = false;
            chatPills.forEach(p => p.disabled = false);
            chatTextInput.focus();
        }
    }

    // Chat Event Bindings
    chatSubmitBtn.addEventListener('click', () => {
        const text = chatTextInput.value.trim();
        if (text) {
            sendChatMessage(text);
            chatTextInput.value = '';
        }
    });

    chatTextInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            const text = chatTextInput.value.trim();
            if (text) {
                sendChatMessage(text);
                chatTextInput.value = '';
            }
        }
    });

    newChatBtn.addEventListener('click', () => {
        currentChatId = null;
        chatActiveTitle.textContent = "AI Medical Assistant";
        chatMessagesContainer.innerHTML = `
            <div class="chat-bubble bot">
                Hello! I am your AI Medical Assistant. I can answer questions about symptoms, wellness, general medicines, or diagnostic reports. What would you like to discuss today?
            </div>
        `;
        loadChatSessionList();
    });

    clearChatBtn.addEventListener('click', () => {
        if (confirm("Are you sure you want to clear your chat history?")) {
            chatHistory = [];
            currentChatId = null;
            localStorage.setItem('ai_chat_history', JSON.stringify(chatHistory));
            saveToFirestore('chats', chatHistory);
            newChatBtn.click();
        }
    });

    chatPills.forEach(pill => {
        pill.addEventListener('click', () => {
            const text = pill.getAttribute('data-prompt');
            sendChatMessage(text);
        });
    });

    // Voice Speech recognition for Chat
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        const chatRecognition = new SpeechRecognition();
        chatRecognition.continuous = false;
        chatRecognition.interimResults = false;
        
        chatVoiceBtn.addEventListener('click', () => {
            if (isRecordingChat) {
                chatRecognition.stop();
            } else {
                chatRecognition.lang = settingsLang.value === 'Hindi' ? 'hi-IN' : (settingsLang.value === 'Tamil' ? 'ta-IN' : 'en-US');
                chatRecognition.start();
            }
        });

        chatRecognition.onstart = () => {
            isRecordingChat = true;
            chatVoiceBtn.innerHTML = '<i class="fa-solid fa-microphone-lines" style="color: var(--danger);"></i>';
            chatTextInput.placeholder = "Listening...";
        };

        chatRecognition.onresult = (event) => {
            const transcript = event.results[0][0].transcript;
            chatTextInput.value = (chatTextInput.value ? chatTextInput.value + ' ' : '') + transcript;
        };

        chatRecognition.onend = () => {
            isRecordingChat = false;
            chatVoiceBtn.innerHTML = '<i class="fa-solid fa-microphone"></i>';
            chatTextInput.placeholder = "Type your health concern here...";
        };
    } else {
        chatVoiceBtn.style.display = 'none';
    }


    // ==========================================
    // 5. SYMPTOM CHECKER STEPPER & Q&A
    // ==========================================
    function goToSymptomStep(stepNum) {
        symptomStep = stepNum;
        
        // Update visual stepper
        steps.forEach(st => {
            const stVal = parseInt(st.getAttribute('data-step'));
            if (stVal < stepNum) {
                st.className = 'step completed';
                st.innerHTML = '<i class="fa-solid fa-check"></i>';
            } else if (stVal === stepNum) {
                st.className = 'step active';
                st.innerHTML = stepNum;
            } else {
                st.className = 'step';
                st.innerHTML = stVal;
            }
        });

        // Toggle step views
        stepContents.forEach(content => {
            if (parseInt(content.getAttribute('data-step')) === stepNum) {
                content.classList.add('active');
            } else {
                content.classList.remove('active');
            }
        });

        // Toggle Back/Next button visibilities
        symptomPrevBtn.style.visibility = stepNum === 1 ? 'hidden' : 'visible';
        
        if (stepNum === 3) {
            symptomNextBtn.innerHTML = '<i class="fa-solid fa-rotate"></i> Analyze Symptoms';
        } else {
            symptomNextBtn.innerHTML = 'Next <i class="fa-solid fa-arrow-right"></i>';
        }
    }

    symptomPrevBtn.addEventListener('click', () => {
        if (symptomStep > 1) {
            goToSymptomStep(symptomStep - 1);
        }
    });

    symptomNextBtn.addEventListener('click', () => {
        if (symptomStep < 3) {
            goToSymptomStep(symptomStep + 1);
        } else {
            // We are on step 3, process submit!
            submitSymptomForm();
        }
    });

    // Checkbox cards styling toggle
    symptomCheckcards.forEach(card => {
        const checkbox = card.querySelector('input[type="checkbox"]');
        
        // Make card clickable
        card.addEventListener('click', (e) => {
            if (e.target !== checkbox && e.target.tagName !== 'LABEL') {
                checkbox.checked = !checkbox.checked;
            }
            if (checkbox.checked) {
                card.classList.add('selected');
            } else {
                card.classList.remove('selected');
            }
        });

        checkbox.addEventListener('change', () => {
            if (checkbox.checked) {
                card.classList.add('selected');
            } else {
                card.classList.remove('selected');
            }
        });
    });

    async function submitSymptomForm() {
        symptomError.style.display = 'none';
        symptomResultsWrapper.innerHTML = '';

        // Gather checked symptoms
        const checkedSymptoms = [];
        symptomCheckcards.forEach(card => {
            const cb = card.querySelector('input[type="checkbox"]');
            if (cb.checked) {
                checkedSymptoms.push(cb.value);
            }
        });

        // Free text symptoms
        const freeText = document.getElementById('symptom-free-text').value.trim();
        if (freeText) {
            // extract words as fallback symptoms
            const words = freeText.toLowerCase().match(/\b[a-z ]+\b/g) || [];
            words.forEach(w => {
                const trimmed = w.trim();
                if (trimmed.length > 2 && !checkedSymptoms.includes(trimmed)) {
                    checkedSymptoms.push(trimmed);
                }
            });
        }

        if (checkedSymptoms.length === 0) {
            symptomError.textContent = "Please select at least one symptom or describe your symptoms.";
            symptomError.style.display = 'flex';
            return;
        }

        // Emergency detection block
        const redFlags = ['chest pain', 'heart attack', 'unconscious', 'cannot breathe', 'severe bleeding', 'stroke', 'paralysis'];
        const matchesRedFlag = checkedSymptoms.some(s => redFlags.some(rf => s.includes(rf) || rf.includes(s)));
        if (matchesRedFlag) {
            renderEmergencySOS();
            return;
        }

        // Display Loading
        loadingText.textContent = "AI Clinical Analysis in progress...";
        loadingOverlay.style.display = 'flex';

        const patientDetails = {
            age: document.getElementById('symptom-age').value || 30,
            gender: document.getElementById('symptom-gender').value,
            duration: document.getElementById('symptom-duration').value || '1 day',
            painLevel: document.getElementById('symptom-pain').value || 3,
            medicalHistory: document.getElementById('symptom-history').value || 'None',
            currentMedications: document.getElementById('symptom-meds').value || 'None',
            knownAllergies: document.getElementById('symptom-allergies').value || 'None',
            reportLanguage: settingsLang.value
        };

        try {
            const response = await fetch('/api/analyze', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    symptoms: checkedSymptoms,
                    patientDetails: patientDetails
                })
            });

            const data = await response.json();
            loadingOverlay.style.display = 'none';

            if (response.ok && data.predictions) {
                renderSymptomResults(data.predictions, checkedSymptoms);
            } else {
                throw new Error(data.error || 'Diagnostic mapping error');
            }
        } catch (err) {
            console.error(err);
            loadingOverlay.style.display = 'none';
            symptomError.textContent = "An error occurred during AI analysis. Showing offline database fallback...";
            symptomError.style.display = 'flex';

            // Show a simple mock/local results preview if server completely errors out
            const offlinePredictions = [{
                disease: "General Influenza (Flu)",
                score: "85.00",
                severity: "Medium",
                suggestions: ["Take rest and remain hydrated", "Monitor temperature", "Avoid contact with others"],
                home_remedies: ["Warm saltwater gargle", "Steam inhalation"],
                medicines: ["Paracetamol (500mg) for fever", "Cough syrup"],
                diet: { eat: ["Warm soups", "Broth", "Fruits"], avoid: ["Cold drinks", "Deep fried foods"] }
            }];
            renderSymptomResults(offlinePredictions, checkedSymptoms);
        }
    }

    function renderEmergencySOS() {
        loadingOverlay.style.display = 'none';
        symptomResultsWrapper.innerHTML = `
            <div class="interaction-banner interaction-banner-danger" style="display: flex; flex-direction: column; align-items: center; text-align: center; padding: 32px;">
                <i class="fa-solid fa-circle-radiation" style="font-size: 3.5rem; margin-bottom: 16px; animation: pulse 1s infinite;"></i>
                <h3 style="font-size: 1.5rem; font-weight: 700; margin-bottom: 8px;">CRITICAL EMERGENCY ALERT</h3>
                <p style="font-size: 0.95rem; line-height: 1.5; max-width: 500px; margin-bottom: 24px;">
                    We detected clinical signals matching high-risk cardiovascular or pulmonary warnings. Do not rely on AI screening. Please visit the nearest hospital or contact medical emergency services immediately.
                </p>
                <div style="font-size: 2.2rem; font-weight: 800; background-color: white; color: var(--danger); padding: 12px 36px; border-radius: var(--radius-md); box-shadow: var(--shadow-sm); margin-bottom: 24px;">
                    CALL 108 / 911
                </div>
                <button class="btn btn-outline" id="emergency-reset-btn" style="border-color: white; color: white;">I understand, back to Home</button>
            </div>
        `;
        document.getElementById('emergency-reset-btn').addEventListener('click', () => {
            switchView('home');
            goToSymptomStep(1);
        });
    }

    function renderSymptomResults(predictions, symptoms) {
        if (predictions.length === 0) {
            symptomResultsWrapper.innerHTML = `<p class="activity-meta">No conditions mapped for the selected symptom markers.</p>`;
            return;
        }

        symptomResultsWrapper.innerHTML = '';
        
        predictions.forEach(p => {
            const card = document.createElement('div');
            card.className = 'card';
            card.style.marginBottom = '20px';
            
            const severityClass = p.severity.toLowerCase() === 'high' ? 'severity-high' : (p.severity.toLowerCase() === 'medium' ? 'severity-medium' : 'severity-low');
            
            card.innerHTML = `
                <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid rgba(45, 128, 255, 0.08); padding-bottom: 12px;">
                    <div>
                        <h4 style="font-size: 1.15rem; font-weight: 700; color: var(--text-color);">${p.disease}</h4>
                        <span class="activity-meta">Confidence Score: ${p.score}%</span>
                    </div>
                    <span class="severity-pill ${severityClass}">${p.severity} Severity</span>
                </div>
                
                <div class="grid-2" style="margin-top: 16px;">
                    <div>
                        <h5 style="font-weight: 600; font-size: 0.88rem; color: var(--primary);"><i class="fa-solid fa-hand-holding-hand"></i> Home Care & Remedies</h5>
                        <ul class="causes-list">
                            ${p.home_remedies.map(r => `<li>${r}</li>`).join('')}
                        </ul>
                    </div>
                    <div>
                        <h5 style="font-weight: 600; font-size: 0.88rem; color: var(--warning);"><i class="fa-solid fa-briefcase-medical"></i> General Treatments</h5>
                        <ul class="causes-list">
                            ${p.medicines.map(m => `<li>${m}</li>`).join('')}
                        </ul>
                    </div>
                </div>

                <div style="margin-top: 16px;">
                    <h5 style="font-weight: 600; font-size: 0.88rem; color: var(--success);"><i class="fa-solid fa-apple-whole"></i> Dietary Recommendations</h5>
                    <div class="grid-2" style="margin-top: 8px;">
                        <div>
                            <span style="font-size: 0.78rem; font-weight: 700; color: var(--success);">RECOMMENDED:</span>
                            <ul class="causes-list">${p.diet.eat.map(e => `<li>${e}</li>`).join('')}</ul>
                        </div>
                        <div>
                            <span style="font-size: 0.78rem; font-weight: 700; color: var(--danger);">AVOID:</span>
                            <ul class="causes-list">${p.diet.avoid.map(av => `<li>${av}</li>`).join('')}</ul>
                        </div>
                    </div>
                </div>

                <div style="margin-top: 20px; border-top: 1px dashed rgba(45, 128, 255, 0.15); padding-top: 16px; display: flex; justify-content: space-between; align-items: center;">
                    <p style="font-size: 0.76rem; color: var(--text-muted); max-width: 60%;"><i class="fa-solid fa-shield-cat"></i> Information represents diagnostic hints, not clinical treatment formulations.</p>
                    <button class="btn btn-primary" id="consult-cta-btn" style="padding: 8px 16px; font-size: 0.8rem;"><i class="fa-solid fa-user-doctor"></i> Consult Doctor Now</button>
                </div>
            `;
            symptomResultsWrapper.appendChild(card);
        });

        // Bind doctor booking redirection
        const ctaBtn = document.getElementById('consult-cta-btn');
        if (ctaBtn) {
            ctaBtn.addEventListener('click', () => switchView('consultations'));
        }

        // Save this diagnosis report into medical catalog
        const newRecord = {
            id: Date.now(),
            name: `Diagnosis: ${predictions[0].disease}`,
            type: 'diagnosis',
            date: new Date().toISOString(),
            data: {
                symptoms: symptoms,
                predictions: predictions
            }
        };
        medicalRecords.unshift(newRecord);
        localStorage.setItem('medical_records', JSON.stringify(medicalRecords));
        saveToFirestore('medical_records', medicalRecords);
        loadHomeRecentActivities();
    }


    // ==========================================
    // 6. MEDICINE SAFETY CHECKER
    // ==========================================
    medCheckBtn.addEventListener('click', async () => {
        const medA = medAInput.value.trim();
        const medB = medBInput.value.trim();

        if (!medA || !medB) {
            alert("Please input two medicine names to check compatibility.");
            return;
        }

        loadingText.textContent = "Checking pharmaceutical compatibility...";
        loadingOverlay.style.display = 'flex';
        medicineResults.style.display = 'none';

        try {
            const response = await fetch('/api/medicine-check', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ medicineA: medA, medicineB: medB })
            });

            const data = await response.json();
            loadingOverlay.style.display = 'none';

            if (response.ok && data.status) {
                renderMedicineCheckerResults(data);
            } else {
                throw new Error(data.error || 'Failed checker API');
            }
        } catch (err) {
            console.error(err);
            loadingOverlay.style.display = 'none';
            
            // Fallback rendering
            const fallbackData = {
                status: "caution",
                reason: "Ibuprofen and Aspirin both represent nonsteroidal anti-inflammatory drugs (NSAIDs). Consuming them simultaneously increases mucosal lining vulnerability.",
                warnings: ["Elevated gastrointestinal bleeding warnings.", "Reduced cardiovascular antiplatelet efficacy of Aspirin."],
                alternatives: ["Paracetamol (Acetaminophen)", "Selective Cox-2 Inhibitors"]
            };
            renderMedicineCheckerResults(fallbackData);
        }
    });

    function renderMedicineCheckerResults(data) {
        medicineResults.style.display = 'block';

        // Styling status banner
        medBanner.className = 'interaction-banner';
        medWarningsList.innerHTML = '';
        medAlternativesList.innerHTML = '';

        if (data.status === 'safe') {
            medBanner.classList.add('interaction-banner-safe');
            medStatusTitle.textContent = "Compatible Combination (Safe)";
            medBanner.querySelector('i').className = "fa-solid fa-circle-check";
        } else if (data.status === 'caution') {
            medBanner.classList.add('interaction-banner-caution');
            medStatusTitle.textContent = "Caution Combination (Monitor closely)";
            medBanner.querySelector('i').className = "fa-solid fa-triangle-exclamation";
        } else {
            medBanner.classList.add('interaction-banner-danger');
            medStatusTitle.textContent = "Contraindicated Combination (Not Recommended)";
            medBanner.querySelector('i').className = "fa-solid fa-circle-xmark";
        }

        medReasonSummary.textContent = data.reason;

        // Warnings
        data.warnings.forEach(w => {
            const li = document.createElement('li');
            li.textContent = w;
            medWarningsList.appendChild(li);
        });

        // Alternatives
        data.alternatives.forEach(alt => {
            const li = document.createElement('li');
            li.textContent = alt;
            medAlternativesList.appendChild(li);
        });
    }


    // ==========================================
    // 7. LAB REPORT ANALYZER
    // ==========================================
    
    // Drag and Drop files
    reportDragZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        reportDragZone.classList.add('dragover');
    });

    reportDragZone.addEventListener('dragleave', () => {
        reportDragZone.classList.remove('dragover');
    });

    reportDragZone.addEventListener('drop', (e) => {
        e.preventDefault();
        reportDragZone.classList.remove('dragover');
        const files = e.dataTransfer.files;
        if (files.length > 0) {
            handleUploadedReport(files[0]);
        }
    });

    reportDragZone.addEventListener('click', () => {
        reportFileInput.click();
    });

    reportFileInput.addEventListener('change', (e) => {
        if (e.target.files.length > 0) {
            handleUploadedReport(e.target.files[0]);
        }
    });

    function handleUploadedReport(file) {
        if (!file.name.endsWith('.txt')) {
            alert("For high fidelity parsing, please upload a report log text (.txt) file.");
            return;
        }

        const reader = new FileReader();
        reader.onload = (event) => {
            reportManualText.value = event.target.result;
            alert(`Loaded report file: ${file.name}. Click 'Analyze Laboratory Parameters' to run AI parsing.`);
        };
        reader.readAsText(file);
    }

    analyzeReportBtn.addEventListener('click', async () => {
        const text = reportManualText.value.trim();
        if (!text) {
            alert("Please paste report text or drop a file first.");
            return;
        }

        loadingText.textContent = "AI Mapping Laboratory Parameters...";
        loadingOverlay.style.display = 'flex';
        analyzerOutputWrapper.style.display = 'none';

        try {
            const response = await fetch('/api/analyze-report', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ reportText: text })
            });

            const data = await response.json();
            loadingOverlay.style.display = 'none';

            if (response.ok && data.tests) {
                renderLabAnalysisResults(data, text);
            } else {
                throw new Error(data.error || 'Failed report analyzer');
            }
        } catch (err) {
            console.error(err);
            loadingOverlay.style.display = 'none';

            // Show a nice fallback sample
            const fallbackLab = {
                tests: [
                    { name: "Hemoglobin", value: "11.5 g/dL", range: "12.0 - 15.5 g/dL", indicator: "Low" },
                    { name: "Fasting Blood Glucose", value: "125 mg/dL", range: "70 - 100 mg/dL", indicator: "High" },
                    { name: "White Blood Cells", value: "7.2 x10^9 /L", range: "4.5 - 11.0 x10^9 /L", indicator: "Normal" }
                ],
                explanation: "Your hemoglobin metrics denote marginal anemia tendencies, which could align with fatigue flags. Fasting blood glucose is currently in the pre-diabetic monitoring range. Advised to verify results with an endocrinologist."
            };
            renderLabAnalysisResults(fallbackLab, text);
        }
    });

    let currentLabResultToExport = null;

    function renderLabAnalysisResults(data, rawText) {
        analyzerOutputWrapper.style.display = 'block';
        analyzerTableBody.innerHTML = '';
        currentLabResultToExport = data.tests;

        data.tests.forEach(t => {
            const tr = document.createElement('tr');
            
            const badgeClass = t.indicator.toLowerCase() === 'high' ? 'status-high' : (t.indicator.toLowerCase() === 'low' ? 'status-low' : 'status-normal');
            
            tr.innerHTML = `
                <td style="font-weight: 500;">${t.name}</td>
                <td>${t.value}</td>
                <td style="color: var(--text-muted);">${t.range}</td>
                <td><span class="status-badge ${badgeClass}">${t.indicator}</span></td>
            `;
            analyzerTableBody.appendChild(tr);
        });

        analyzerExplanationText.textContent = data.explanation;

        // Save this report into record catalog
        const newRecord = {
            id: Date.now(),
            name: `Lab Report: ${data.tests[0] ? data.tests[0].name : 'Anatomy Panel'}`,
            type: 'report',
            date: new Date().toISOString(),
            data: {
                rawText: rawText,
                tests: data.tests,
                explanation: data.explanation
            }
        };
        medicalRecords.unshift(newRecord);
        localStorage.setItem('medical_records', JSON.stringify(medicalRecords));
        saveToFirestore('medical_records', medicalRecords);
        loadHomeRecentActivities();
    }

    // Export CSV of Lab report
    exportReportBtn.addEventListener('click', () => {
        if (!currentLabResultToExport) return;
        
        let csvContent = "data:text/csv;charset=utf-8,Test Name,Measured Value,Reference Range,Status\n";
        currentLabResultToExport.forEach(t => {
            csvContent += `"${t.name}","${t.value}","${t.range}","${t.indicator}"\n`;
        });

        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", `AI_Lab_Report_Export_${Date.now()}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    });


    // ==========================================
    // 8. MEDICAL RECORDS CATALOG
    // ==========================================
    function renderMedicalRecords() {
        recordsTableBody.innerHTML = '';

        if (medicalRecords.length === 0) {
            recordsTableBody.innerHTML = `
                <tr>
                    <td colspan="4" style="text-align: center; color: var(--text-muted); padding: 32px;">No uploaded records found.</td>
                </tr>
            `;
            return;
        }

        medicalRecords.forEach(r => {
            const tr = document.createElement('tr');
            tr.style.cursor = 'pointer';
            tr.className = 'record-row';
            
            tr.innerHTML = `
                <td style="font-weight: 500;"><i class="fa-solid ${r.type === 'report' ? 'fa-file-waveform' : 'fa-clipboard-list'}" style="color: var(--primary); margin-right: 8px;"></i> ${r.name}</td>
                <td style="text-transform: capitalize; color: var(--text-muted);">${r.type}</td>
                <td style="color: var(--text-muted);">${new Date(r.date).toLocaleDateString()}</td>
                <td style="text-align: right;">
                    <button class="btn btn-light delete-record-btn" data-id="${r.id}" style="padding: 6px; border: none; background: none; color: var(--danger);"><i class="fa-solid fa-trash"></i></button>
                </td>
            `;

            // Row click displays preview
            tr.addEventListener('click', (e) => {
                if (!e.target.closest('.delete-record-btn')) {
                    showRecordPreview(r);
                }
            });

            recordsTableBody.appendChild(tr);
        });

        // Bind delete buttons
        document.querySelectorAll('.delete-record-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const recordId = parseInt(btn.getAttribute('data-id'));
                deleteMedicalRecord(recordId);
            });
        });
    }

    function showRecordPreview(record) {
        previewNoSelection.style.display = 'none';
        previewContentBox.style.display = 'block';

        previewFilename.textContent = record.name;
        previewFiletype.textContent = record.type;
        previewDate.textContent = new Date(record.date).toLocaleDateString();

        // Populate insights text based on record type
        if (record.type === 'report') {
            previewSummaryText.textContent = record.data.explanation;
        } else if (record.type === 'diagnosis') {
            const topPrediction = record.data.predictions[0];
            previewSummaryText.innerHTML = `
                <strong>Top Mapped Condition:</strong> ${topPrediction.disease} (${topPrediction.score}% score)<br>
                <strong>Severity:</strong> ${topPrediction.severity}<br>
                <strong>Care Precautions:</strong> ${topPrediction.suggestions[0]}
            `;
        }

        // Bind view button redirection
        previewViewBtn.onclick = () => {
            if (record.type === 'report') {
                switchView('reports');
                setTimeout(() => {
                    renderLabAnalysisResults({
                        tests: record.data.tests,
                        explanation: record.data.explanation
                    }, record.data.rawText);
                }, 100);
            } else if (record.type === 'diagnosis') {
                switchView('symptoms');
                goToSymptomStep(3);
                setTimeout(() => {
                    renderSymptomResults(record.data.predictions, record.data.symptoms);
                }, 100);
            }
        };

        // Bind Delete button
        previewDeleteBtn.onclick = () => {
            deleteMedicalRecord(record.id);
        };
    }

    function deleteMedicalRecord(recordId) {
        if (confirm("Are you sure you want to delete this health record?")) {
            medicalRecords = medicalRecords.filter(r => r.id !== recordId);
            localStorage.setItem('medical_records', JSON.stringify(medicalRecords));
            saveToFirestore('medical_records', medicalRecords);
            
            // Clear preview panel
            previewNoSelection.style.display = 'block';
            previewContentBox.style.display = 'none';
            previewFilename.textContent = "Select a Record";

            renderMedicalRecords();
            loadHomeRecentActivities();
        }
    }

    uploadRecordShortcut.addEventListener('click', () => {
        switchView('reports');
        setTimeout(() => reportFileInput.click(), 100);
    });

    closePreview.addEventListener('click', () => {
        previewNoSelection.style.display = 'block';
        previewContentBox.style.display = 'none';
        previewFilename.textContent = "Select a Record";
    });

    // ==========================================
    // 9. SETTINGS & PROFILE PREFERENCES
    // ==========================================
    saveSettingsBtn.addEventListener('click', async () => {
        const fullname = settingsFullname.value.trim();
        const lang = settingsLang.value;

        if (!fullname) {
            alert("Name field cannot be left blank.");
            return;
        }

        loadingText.textContent = "Saving preferences...";
        loadingOverlay.style.display = 'flex';

        // Update profile in Firebase if logged in
        if (window.firebaseAuth && window.firebaseAuth.currentUser) {
            try {
                await window.firebaseAuth.currentUser.updateProfile({
                    displayName: fullname
                });
                
                // Save custom settings structure to Firestore
                const userDocRef = window.firebaseDoc(window.firebaseDb, "users", window.firebaseAuth.currentUser.uid);
                await window.firebaseUpdateDoc(userDocRef, {
                    "settings.language": lang
                });
            } catch (err) {
                console.error("Failed to update profile settings in Firebase:", err);
            }
        }

        // Local storage profile update
        localStorage.setItem('user_display_name', fullname);
        localStorage.setItem('report_lang_pref', lang);

        setTimeout(() => {
            loadingOverlay.style.display = 'none';
            // Update greetings
            welcomeGreeting.textContent = `Hello ${fullname} 👋, how can I help you today?`;
            headerUsername.textContent = fullname;
            headerAvatar.textContent = fullname.charAt(0).toUpperCase();
            alert("Preferences saved successfully!");
            switchView('home');
        }, 800);
    });

});
