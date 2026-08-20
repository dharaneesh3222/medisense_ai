import { auth, db, doc, getDoc, updateDoc } from './auth.js';
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.11.0/firebase-auth.js";

document.addEventListener('DOMContentLoaded', () => {
    const totalDiagnosesEl = document.getElementById('total-diagnoses');
    const mostCommonDiseaseEl = document.getElementById('most-common-disease');
    const recentDateEl = document.getElementById('recent-date');
    const historyBody = document.getElementById('history-body');

    // Wait for auth to resolve
    onAuthStateChanged(auth, async (user) => {
        let localHistory = JSON.parse(localStorage.getItem('healthHistory') || '[]');
        let history = [];

        if (user) {
            try {
                const docSnap = await getDoc(doc(db, "users", user.uid));
                if (docSnap.exists()) {
                    history = docSnap.data().history || [];
                }
                
                // Migrate old local data to Firestore
                if (localHistory.length > 0) {
                    const existingIds = new Set(history.map(h => h.id));
                    const newItems = localHistory.filter(h => !existingIds.has(h.id));
                    
                    if (newItems.length > 0) {
                        history = [...newItems, ...history]; // Put older local history at top or bottom? Let's assume it's recent.
                        // Sort by date descending
                        history.sort((a, b) => new Date(b.date) - new Date(a.date));
                        
                        await updateDoc(doc(db, "users", user.uid), { history: history });
                        console.log("Migrated local history to Firestore.");
                    }
                    localStorage.removeItem('healthHistory');
                }
            } catch (error) {
                console.error("Error fetching or migrating history:", error);
            }
        } else {
            history = localHistory;
        }

        renderDashboard(history, user);
    });

    function renderDashboard(history, user) {
        totalDiagnosesEl.textContent = history.length;

        if (history.length > 0) {
            recentDateEl.textContent = new Date(history[0].date).toLocaleDateString();

            const diseaseCount = {};
            const symptomCount = {};

            history.forEach(item => {
                if (item.topPrediction) {
                    const dName = item.topPrediction.disease;
                    diseaseCount[dName] = (diseaseCount[dName] || 0) + 1;
                }

                item.symptoms.forEach(s => {
                    symptomCount[s] = (symptomCount[s] || 0) + 1;
                });
            });

            let maxCount = 0;
            let commonDisease = '-';
            for (const [disease, count] of Object.entries(diseaseCount)) {
                if (count > maxCount) {
                    maxCount = count;
                    commonDisease = disease;
                }
            }
            mostCommonDiseaseEl.textContent = commonDisease;

            // Render Charts
            const isDarkMode = document.body.getAttribute('data-theme') === 'dark';
            const chartTextColor = isDarkMode ? '#f3f4f6' : '#2b2b2b';
            const chartBgColor = isDarkMode ? 'rgba(0, 210, 210, 0.2)' : 'rgba(0, 168, 168, 0.2)';
            const chartBorderColor = isDarkMode ? '#00D2D2' : '#00A8A8';

            const diseaseLabels = Object.keys(diseaseCount);
            const diseaseData = Object.values(diseaseCount);
            
            new Chart(document.getElementById('diseaseChart'), {
                type: 'doughnut',
                data: {
                    labels: diseaseLabels,
                    datasets: [{
                        data: diseaseData,
                        backgroundColor: ['#00A8A8', '#0077B6', '#4CC9F0', '#f59e0b', '#ef4444'],
                        borderWidth: 1
                    }]
                },
                options: {
                    responsive: true,
                    plugins: {
                        legend: { position: 'bottom', labels: { color: chartTextColor } },
                        title: { display: true, text: 'Disease Frequency', color: chartTextColor }
                    }
                }
            });

            const sortedSymptoms = Object.entries(symptomCount).sort((a, b) => b[1] - a[1]).slice(0, 5);
            const symptomLabels = sortedSymptoms.map(s => s[0]);
            const symptomData = sortedSymptoms.map(s => s[1]);

            new Chart(document.getElementById('symptomsChart'), {
                type: 'bar',
                data: {
                    labels: symptomLabels,
                    datasets: [{
                        label: 'Frequency',
                        data: symptomData,
                        backgroundColor: chartBgColor,
                        borderColor: chartBorderColor,
                        borderWidth: 1
                    }]
                },
                options: {
                    responsive: true,
                    scales: {
                        y: { beginAtZero: true, ticks: { color: chartTextColor, stepSize: 1 } },
                        x: { ticks: { color: chartTextColor } }
                    },
                    plugins: {
                        legend: { display: false },
                        title: { display: true, text: 'Most Common Symptoms', color: chartTextColor }
                    }
                }
            });

            renderTable(history, user);
        } else {
            historyBody.innerHTML = '<tr><td colspan="5" style="text-align:center;">No health history found.</td></tr>';
        }
    }

    function renderTable(history, user) {
        historyBody.innerHTML = '';
        history.forEach((item, index) => {
            const tr = document.createElement('tr');
            
            const dateStr = new Date(item.date).toLocaleDateString() + ' ' + new Date(item.date).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
            const topPrediction = item.topPrediction ? item.topPrediction.disease : 'No match';
            const severity = item.topPrediction ? `<span class="severity-badge severity-${item.topPrediction.severity}" style="padding: 2px 10px; font-size: 0.8rem;">${item.topPrediction.severity}</span>` : '-';
            const symptomsPreview = item.symptoms.slice(0, 3).join(', ') + (item.symptoms.length > 3 ? '...' : '');

            tr.innerHTML = `
                <td>${dateStr}</td>
                <td>${symptomsPreview}</td>
                <td><strong>${topPrediction}</strong></td>
                <td>${severity}</td>
                <td>
                    <i class="fa-solid fa-eye action-icon view-icon" data-index="${index}" title="View"></i>
                    <i class="fa-solid fa-trash action-icon delete-icon" data-index="${index}" title="Delete"></i>
                </td>
            `;
            historyBody.appendChild(tr);
        });

        document.querySelectorAll('.delete-icon').forEach(icon => {
            icon.addEventListener('click', async (e) => {
                const idx = e.target.getAttribute('data-index');
                history.splice(idx, 1);
                
                if (user) {
                    try {
                        const userDocRef = doc(db, "users", user.uid);
                        await updateDoc(userDocRef, { history: history });
                    } catch (err) {
                        console.error("Error deleting from Firestore:", err);
                    }
                } else {
                    localStorage.setItem('healthHistory', JSON.stringify(history));
                }
                
                window.location.reload();
            });
        });

        document.querySelectorAll('.view-icon').forEach(icon => {
            icon.addEventListener('click', async (e) => {
                const idx = e.target.getAttribute('data-index');
                const item = history[idx];
                
                try {
                    const response = await fetch('/api/analyze', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ symptoms: item.symptoms, patientDetails: {} })
                    });
                    const data = await response.json();
                    if(response.ok) {
                        sessionStorage.setItem('currentDiagnosis', JSON.stringify({
                            symptoms: item.symptoms,
                            predictions: data.predictions,
                            date: item.date
                        }));
                        window.location.href = 'results.html';
                    }
                } catch (err) {
                    alert('Error loading report');
                }
            });
        });
    }
});
