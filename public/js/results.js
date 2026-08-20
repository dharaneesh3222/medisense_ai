document.addEventListener('DOMContentLoaded', () => {
    const reportContent = document.getElementById('report-content');
    const emergencyAlert = document.getElementById('emergency-alert');
    const downloadPdfBtn = document.getElementById('download-pdf');

    const diagnosisData = JSON.parse(sessionStorage.getItem('currentDiagnosis'));

    if (!diagnosisData) {
        reportContent.innerHTML = '<div class="card"><h3 style="color:var(--danger)">No diagnosis data found. Please complete the symptom analysis first.</h3></div>';
        downloadPdfBtn.style.display = 'none';
        return;
    }

    const { symptoms, predictions, date } = diagnosisData;

    // Check for emergency symptoms
    const emergencySymptoms = ['chest pain', 'severe breathing difficulty', 'loss of consciousness', 'severe bleeding'];
    const isEmergency = symptoms.some(s => emergencySymptoms.some(es => s.toLowerCase().includes(es)));

    if (isEmergency) {
        emergencyAlert.style.display = 'block';
    }

    // Render Predictions
    let html = '';

    // Left Column: Disease Prediction & Suggestions
    html += '<div class="column-left">';
    
    // Top Predictions Card
    html += `<div class="card">
        <div class="card-header">
            <i class="fa-solid fa-laptop-medical" style="font-size: 1.5rem;"></i>
            <h3>Top Predictions</h3>
        </div>`;
    
    if (predictions.length === 0) {
        html += '<p>No specific diseases matched your symptoms. Please consult a doctor.</p>';
    } else {
        predictions.forEach(p => {
            html += `
            <div class="prediction-item">
                <div class="disease-name">${p.disease} <span class="severity-badge severity-${p.severity}">${p.severity}</span></div>
                <div style="display:flex; justify-content:space-between; margin-bottom:5px;">
                    <span>Confidence Score</span>
                    <span class="confidence">${p.score}%</span>
                </div>
                <div class="progress-container">
                    <div class="progress-bar" style="width: ${p.score}%"></div>
                </div>
            </div>`;
        });
    }
    html += '</div>';

    // Medical Suggestions
    if (predictions.length > 0 && predictions[0].suggestions && predictions[0].suggestions.length > 0) {
        html += `<div class="card">
            <div class="card-header">
                <i class="fa-solid fa-user-doctor" style="font-size: 1.5rem;"></i>
                <h3>Medical Suggestions</h3>
            </div>
            <ul class="list-group">
                ${predictions[0].suggestions.map(s => `<li>${s}</li>`).join('')}
            </ul>
        </div>`;
    }
    
    // Recommended Medicines
    if (predictions.length > 0 && predictions[0].medicines && predictions[0].medicines.length > 0) {
        html += `<div class="card">
            <div class="card-header">
                <i class="fa-solid fa-pills" style="font-size: 1.5rem;"></i>
                <h3>Recommended Medicines</h3>
            </div>
            <ul class="list-group">
                ${predictions[0].medicines.map(m => `<li>${m}</li>`).join('')}
            </ul>
        </div>`;
    }
    html += '</div>'; // End Left Column

    // Right Column: Home Remedies & Diet
    html += '<div class="column-right">';
    
    if (predictions.length > 0) {
        // Home Remedies
        if (predictions[0].home_remedies.length > 0) {
            html += `<div class="card">
                <div class="card-header">
                    <i class="fa-solid fa-house-chimney-medical" style="font-size: 1.5rem;"></i>
                    <h3>Home Remedies</h3>
                </div>
                <ul class="list-group">
                    ${predictions[0].home_remedies.map(r => `<li>${r}</li>`).join('')}
                </ul>
            </div>`;
        }

        // Diet Suggestions
        if (predictions[0].diet) {
            html += `<div class="card">
                <div class="card-header">
                    <i class="fa-solid fa-utensils" style="font-size: 1.5rem;"></i>
                    <h3>Diet Recommendations</h3>
                </div>
                <div class="diet-grid">
                    <div class="diet-box diet-eat">
                        <h4><i class="fa-solid fa-check-circle"></i> Foods to Eat</h4>
                        <ul class="list-group" style="padding-left:10px;">
                            ${predictions[0].diet.eat.map(f => `<li style="padding-left:20px; font-size:0.9rem;">${f}</li>`).join('')}
                        </ul>
                    </div>
                    <div class="diet-box diet-avoid">
                        <h4><i class="fa-solid fa-times-circle"></i> Foods to Avoid</h4>
                        <ul class="list-group" style="padding-left:10px;">
                            ${predictions[0].diet.avoid.map(f => `<li style="padding-left:20px; font-size:0.9rem;">${f}</li>`).join('')}
                        </ul>
                    </div>
                </div>
            </div>`;
        }
    }

    html += '</div>'; // End Right Column

    reportContent.innerHTML = html;

    // PDF Generation using html2pdf (Formal Report Layout)
    downloadPdfBtn.addEventListener('click', () => {
        downloadPdfBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Generating PDF...';
        
        // We wrap the entire content in a main div with explicit styles so html2pdf renders it properly from a string
        let formalHtml = `
            <div style="padding: 20px; background: #ffffff; color: #000000; font-family: Arial, sans-serif; width: 100%; box-sizing: border-box; font-size: 11px;">
                <div style="border-bottom: 2px solid #00A8A8; padding-bottom: 10px; margin-bottom: 15px; display: flex; justify-content: space-between; align-items: flex-end;">
                    <div>
                        <h1 style="color: #00A8A8; margin: 0; font-size: 22px;">MediSense AI - Medical Diagnosis Report</h1>
                    </div>
                    <div style="color: #555; font-size: 11px;">Date: ${new Date(date).toLocaleString()}</div>
                </div>
                
                <div style="margin-bottom: 15px;">
                    <h3 style="color: #333; margin: 0 0 5px 0; border-bottom: 1px solid #ccc; padding-bottom: 3px; font-size: 14px;">Reported Symptoms</h3>
                    <p style="margin: 0; line-height: 1.4;">${symptoms.join(', ')}</p>
                </div>
        `;

        if (predictions.length > 0) {
            const topPrediction = predictions[0];
            formalHtml += `
                <div style="margin-bottom: 15px;">
                    <h3 style="color: #333; margin: 0 0 5px 0; border-bottom: 1px solid #ccc; padding-bottom: 3px; font-size: 14px;">Top Predicted Condition</h3>
                    <h2 style="color: #0077B6; margin: 0 0 5px 0; font-size: 18px;">${topPrediction.disease}</h2>
                    <p style="margin: 0;"><strong>Confidence Score:</strong> ${topPrediction.score}% &nbsp;|&nbsp; <strong>Severity:</strong> ${topPrediction.severity}</p>
                </div>
                
                <div style="display: flex; gap: 20px; margin-bottom: 15px;">
                    <div style="flex: 1;">
            `;

            if (topPrediction.suggestions && topPrediction.suggestions.length > 0) {
                formalHtml += `
                        <div style="margin-bottom: 15px;">
                            <h3 style="color: #333; margin: 0 0 5px 0; border-bottom: 1px solid #ccc; padding-bottom: 3px; font-size: 13px;">Medical Suggestions</h3>
                            <ul style="margin: 0; padding-left: 15px; line-height: 1.4;">
                                ${topPrediction.suggestions.map(s => `<li>${s}</li>`).join('')}
                            </ul>
                        </div>
                `;
            }

            if (topPrediction.medicines && topPrediction.medicines.length > 0) {
                formalHtml += `
                        <div style="margin-bottom: 15px;">
                            <h3 style="color: #333; margin: 0 0 5px 0; border-bottom: 1px solid #ccc; padding-bottom: 3px; font-size: 13px;">Recommended Medicines</h3>
                            <ul style="margin: 0; padding-left: 15px; line-height: 1.4;">
                                ${topPrediction.medicines.map(m => `<li>${m}</li>`).join('')}
                            </ul>
                        </div>
                `;
            }

            formalHtml += `
                    </div>
                    <div style="flex: 1;">
            `;

            if (topPrediction.home_remedies && topPrediction.home_remedies.length > 0) {
                formalHtml += `
                        <div style="margin-bottom: 15px;">
                            <h3 style="color: #333; margin: 0 0 5px 0; border-bottom: 1px solid #ccc; padding-bottom: 3px; font-size: 13px;">Home Remedies</h3>
                            <ul style="margin: 0; padding-left: 15px; line-height: 1.4;">
                                ${topPrediction.home_remedies.map(r => `<li>${r}</li>`).join('')}
                            </ul>
                        </div>
                `;
            }

            if (topPrediction.diet && (topPrediction.diet.eat || topPrediction.diet.avoid)) {
                formalHtml += `
                        <div style="margin-bottom: 15px;">
                            <h3 style="color: #333; margin: 0 0 5px 0; border-bottom: 1px solid #ccc; padding-bottom: 3px; font-size: 13px;">Diet Recommendations</h3>
                `;
                if (topPrediction.diet.eat) {
                    formalHtml += `
                            <p style="margin: 5px 0 2px 0; font-weight: bold; color: #2e7d32;">Foods to Eat:</p>
                            <ul style="margin: 0; padding-left: 15px; line-height: 1.4;">
                                ${topPrediction.diet.eat.map(f => `<li>${f}</li>`).join('')}
                            </ul>
                    `;
                }
                if (topPrediction.diet.avoid) {
                    formalHtml += `
                            <p style="margin: 5px 0 2px 0; font-weight: bold; color: #cc0000;">Foods to Avoid:</p>
                            <ul style="margin: 0; padding-left: 15px; line-height: 1.4; color: #cc0000;">
                                ${topPrediction.diet.avoid.map(f => `<li>${f}</li>`).join('')}
                            </ul>
                    `;
                }
                formalHtml += `
                        </div>
                `;
            }
            
            formalHtml += `
                    </div>
                </div>
            `;
        }

        formalHtml += `
                <div style="margin-top: 20px; padding-top: 15px; border-top: 1px solid #eee; text-align: center; color: #777; font-size: 10px; line-height: 1.4;">
                    <strong>Important Medical Disclaimer:</strong> This AI Medical Assistant provides informational predictions only and is not a substitute for professional medical advice, diagnosis, or treatment. Always consult a qualified healthcare professional.
                </div>
            </div> <!-- End main wrapper -->
        `;

        // PDF Options
        const opt = {
            margin:       10,
            filename:     'MediSense_Formal_Health_Report.pdf',
            image:        { type: 'jpeg', quality: 0.98 },
            html2canvas:  { scale: 2, useCORS: true },
            jsPDF:        { unit: 'mm', format: 'a4', orientation: 'portrait' }
        };
        
        // Generate and save directly from the HTML string (this avoids the off-screen rendering bug)
        html2pdf().set(opt).from(formalHtml).save().then(() => {
            downloadPdfBtn.innerHTML = '<i class="fa-solid fa-file-pdf"></i> Download PDF Report';
        });
    });
});
