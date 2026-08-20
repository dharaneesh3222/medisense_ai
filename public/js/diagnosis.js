document.addEventListener('DOMContentLoaded', () => {
    const diagnosisForm = document.getElementById('diagnosis-form');
    const symptomText = document.getElementById('symptom-text');
    const voiceBtn = document.getElementById('voice-btn');
    const errorMsg = document.getElementById('error-msg');
    const loadingScreen = document.getElementById('loading-screen');

    // Web Speech API for Voice Input
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        const recognition = new SpeechRecognition();
        
        recognition.continuous = false;
        recognition.interimResults = false;
        
        const langMap = { 'English': 'en-US', 'Hindi': 'hi-IN', 'Tamil': 'ta-IN' };
        let isRecording = false;
        
        voiceBtn.addEventListener('click', () => {
            const langSelect = document.getElementById('report-language').value;
            recognition.lang = langMap[langSelect] || 'en-US';
            
            if (isRecording) {
                recognition.stop();
            } else {
                recognition.start();
            }
        });

        recognition.onstart = () => {
            isRecording = true;
            voiceBtn.innerHTML = '<i class="fa-solid fa-stop"></i> Stop Recording';
            voiceBtn.classList.add('recording');
        };

        recognition.onresult = (event) => {
            const transcript = event.results[0][0].transcript;
            symptomText.value += (symptomText.value ? ' ' : '') + transcript;
        };

        recognition.onerror = (event) => {
            console.error('Speech recognition error', event.error);
            isRecording = false;
            voiceBtn.innerHTML = '<i class="fa-solid fa-microphone"></i> Start Voice Input';
            voiceBtn.classList.remove('recording');
        };

        recognition.onend = () => {
            isRecording = false;
            voiceBtn.innerHTML = '<i class="fa-solid fa-microphone"></i> Start Voice Input';
            voiceBtn.classList.remove('recording');
        };
    } else {
        voiceBtn.style.display = 'none';
    }

    diagnosisForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        errorMsg.style.display = 'none';

        // Gather text symptoms
        let textSymptoms = symptomText.value.toLowerCase().match(/\b[a-z ]+\b/g) || [];
        textSymptoms = textSymptoms.map(s => s.trim()).filter(s => s.length > 2);
        
        // Split by common separators if needed
        let finalSymptoms = [];
        textSymptoms.forEach(s => {
            const parts = s.split(/(?:and|,|\.|I have|feeling)/i);
            parts.forEach(p => {
                const trimmed = p.trim();
                if(trimmed.length > 2) finalSymptoms.push(trimmed);
            });
        });

        // Gather checkbox symptoms
        const checkboxes = document.querySelectorAll('.checkbox-item input[type="checkbox"]:checked');
        checkboxes.forEach(cb => {
            if(!finalSymptoms.includes(cb.value)) {
                finalSymptoms.push(cb.value);
            }
        });

        const age = document.getElementById('patient-age').value;
        const gender = document.getElementById('patient-gender').value;
        const duration = document.getElementById('symptom-duration').value;
        const painLevel = document.getElementById('pain-level').value;
        const medicalHistory = document.getElementById('medical-history').value;
        const currentMedications = document.getElementById('current-medications').value;
        const knownAllergies = document.getElementById('known-allergies').value;
        const reportLanguage = document.getElementById('report-language').value;

        if (finalSymptoms.length === 0) {
            errorMsg.style.display = 'block';
            return;
        }

        // EMERGENCY SOS DETECTION (Safety Launch Blocker)
        const redFlagSymptoms = ['chest pain', 'heart', 'severe breathing', 'breath', 'unconscious', 'stroke', 'bleeding', 'head injury', 'paralysis'];
        const hasRedFlag = finalSymptoms.some(s => redFlagSymptoms.some(rf => s.toLowerCase().includes(rf) || rf.includes(s.toLowerCase())));

        if (hasRedFlag) {
            const sosModal = document.createElement('div');
            sosModal.style.position = 'fixed';
            sosModal.style.top = '0'; sosModal.style.left = '0'; sosModal.style.width = '100%'; sosModal.style.height = '100%';
            sosModal.style.background = 'rgba(239, 68, 68, 0.98)';
            sosModal.style.zIndex = '99999';
            sosModal.style.display = 'flex'; sosModal.style.flexDirection = 'column';
            sosModal.style.alignItems = 'center'; sosModal.style.justifyContent = 'center';
            sosModal.style.color = 'white';
            sosModal.style.padding = '20px';
            sosModal.innerHTML = `
                <i class="fa-solid fa-truck-medical" style="font-size: 6rem; margin-bottom: 20px; animation: pulse 1s infinite;"></i>
                <h1 style="font-size: 3rem; margin-bottom: 20px; text-align: center;">EMERGENCY SOS</h1>
                <p style="font-size: 1.5rem; text-align: center; max-width: 600px; margin-bottom: 40px; font-weight: 500;">
                    We detected potentially life-threatening symptoms. Please stop using this AI assistant immediately and seek professional emergency medical help.
                </p>
                <div style="background: white; color: var(--danger); font-size: 4rem; font-weight: 800; padding: 20px 60px; border-radius: 20px; box-shadow: 0 10px 30px rgba(0,0,0,0.3);">
                    CALL 108
                </div>
                <button onclick="window.location.href='index.html'" style="margin-top: 50px; background: transparent; color: white; border: 2px solid white; padding: 10px 30px; border-radius: 30px; cursor: pointer; font-size: 1.1rem; transition: background 0.3s;">I Understand, Return to Home</button>
            `;
            document.body.appendChild(sosModal);
            return; // Block API Call
        }

        loadingScreen.style.display = 'flex';

        try {
            const response = await fetch('/api/analyze', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ 
                    symptoms: finalSymptoms,
                    patientDetails: { age, gender, duration, painLevel, medicalHistory, currentMedications, knownAllergies, reportLanguage }
                })
            });

            const data = await response.json();

            if (response.ok) {
                // Save to session storage for results page
                sessionStorage.setItem('currentDiagnosis', JSON.stringify({
                    symptoms: finalSymptoms,
                    predictions: data.predictions,
                    date: new Date().toISOString()
                }));

                const diagnosisRecord = {
                    id: Date.now(),
                    date: new Date().toISOString(),
                    symptoms: finalSymptoms,
                    topPrediction: data.predictions.length > 0 ? data.predictions[0] : null
                };

                // Push to Firestore if logged in
                if (window.firebaseAuth && window.firebaseAuth.currentUser && window.firebaseDb) {
                    try {
                        const userDocRef = window.firebaseDoc(window.firebaseDb, "users", window.firebaseAuth.currentUser.uid);
                        await window.firebaseUpdateDoc(userDocRef, {
                            history: window.firebaseArrayUnion(diagnosisRecord)
                        });
                        console.log("Diagnosis securely saved to Firestore!");
                    } catch (fsError) {
                        console.error("Firestore Save Error:", fsError);
                    }
                }

                // Keep local storage as fallback for guest users
                let history = JSON.parse(localStorage.getItem('healthHistory') || '[]');
                history.unshift(diagnosisRecord);
                localStorage.setItem('healthHistory', JSON.stringify(history));

                window.location.href = 'results.html';
            } else {
                throw new Error(data.error || 'Failed to analyze symptoms');
            }
        } catch (error) {
            console.error('Error:', error);
            errorMsg.textContent = 'Error connecting to server. Please try again later.';
            errorMsg.style.display = 'block';
            loadingScreen.style.display = 'none';
        }
    });
});
