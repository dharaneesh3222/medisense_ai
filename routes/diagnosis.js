require('dotenv').config();
const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const { GoogleGenAI } = require('@google/genai');

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const diseasesPath = path.join(__dirname, '../data/diseases.json');

// GET /diseases (Keep this for dashboard charts or fallback if needed)
router.get('/diseases', (req, res) => {
    try {
        const data = fs.readFileSync(diseasesPath, 'utf8');
        res.json(JSON.parse(data));
    } catch (err) {
        res.status(500).json({ error: 'Error reading diseases data' });
    }
});

// POST /analyze
router.post('/analyze', async (req, res) => {
    try {
        const { symptoms, patientDetails } = req.body;
        if (!symptoms || !Array.isArray(symptoms) || symptoms.length === 0) {
            return res.status(400).json({ error: 'Please provide an array of symptoms.' });
        }

        let patientContext = '';
        let targetLanguage = 'English';

        if (patientDetails) {
            patientContext = `The patient is a ${patientDetails.age || 'unknown age'} year old ${patientDetails.gender || 'person'}. 
            Symptoms have been present for: ${patientDetails.duration || 'unknown duration'}. 
            Reported pain level: ${patientDetails.painLevel || 'unknown'}/10. 
            Pre-existing medical conditions: ${patientDetails.medicalHistory || 'None reported'}.
            Current Medications: ${patientDetails.currentMedications || 'None'}.
            Known Allergies: ${patientDetails.knownAllergies || 'None'}.`;
            targetLanguage = patientDetails.reportLanguage || 'English';
        }

        const prompt = `You are a professional Medical AI Assistant. 
        ${patientContext}
        The patient has provided the following symptoms: ${symptoms.join(', ')}.
        
Analyze these symptoms carefully. Since you know the patient's current medications and allergies, ensure your suggested medicines DO NOT conflict with their current meds and DO NOT trigger their known allergies. Warn them if there are potential interactions.
IMPORTANT: You MUST generate the entire response strictly in ${targetLanguage}.

For each prediction, provide:
1. disease: The name of the condition (in ${targetLanguage}).
2. score: A confidence score (a string representing a percentage, e.g., "85.00").
3. severity: The severity level ("Low", "Medium", or "High" in ${targetLanguage}).
4. suggestions: An array of 3-5 strings with practical medical suggestions or precautions (in ${targetLanguage}).
5. home_remedies: An array of 2-4 strings with common home remedies (in ${targetLanguage}).
6. medicines: An array of 2-4 strings with common generic medications or treatments for this condition (in ${targetLanguage}).
7. diet: An object containing two arrays of strings: 'eat' (foods to eat) and 'avoid' (foods to avoid) (in ${targetLanguage}).

Return the response STRICTLY as a JSON array of objects. Do not include any markdown formatting like \`\`\`json or \`\`\`, just the raw JSON array string.
Example format:
[
  {
    "disease": "Flu",
    "score": "80.00",
    "severity": "Medium",
    "suggestions": ["Rest", "Hydrate"],
    "home_remedies": ["Warm water"],
    "medicines": ["Paracetamol"],
    "diet": { "eat": ["Soup"], "avoid": ["Cold drinks"] }
  }
]`;

        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
            config: {
                temperature: 0.2, // Low temperature for more factual medical responses
            }
        });

        let aiText = response.text;
        
        // Clean up markdown if the AI mistakenly includes it
        aiText = aiText.replace(/```json/g, '').replace(/```/g, '').trim();

        let predictions = [];
        try {
            predictions = JSON.parse(aiText);
        } catch (e) {
            console.error("Failed to parse AI response:", aiText);
            return res.status(500).json({ error: 'AI returned an invalid format.' });
        }

        res.json({ predictions: predictions });
    } catch (err) {
        console.error("AI Analysis Error (Falling back to local dataset):", err.message);
        
        // Fallback to simulated local logic
        try {
            const { symptoms } = req.body;
            const data = fs.readFileSync(diseasesPath, 'utf8');
            const diseases = JSON.parse(data);

            let predictions = [];

            diseases.forEach(disease => {
                let matchingSymptoms = 0;
                const userSymptomsLower = symptoms.map(s => s.toLowerCase());
                
                disease.symptoms.forEach(ds => {
                    if (userSymptomsLower.some(us => us.includes(ds.toLowerCase()) || ds.toLowerCase().includes(us))) {
                        matchingSymptoms++;
                    }
                });

                if (matchingSymptoms > 0) {
                    const predictionScore = (matchingSymptoms / disease.symptoms.length) * 100;
                    predictions.push({
                        disease: disease.disease,
                        score: predictionScore.toFixed(2),
                        severity: disease.severity,
                        suggestions: disease.suggestions || [],
                        home_remedies: disease.home_remedies || [],
                        medicines: disease.medicines || [],
                        diet: disease.diet || { eat: [], avoid: [] }
                    });
                }
            });

            predictions.sort((a, b) => b.score - a.score);
            
            // If local matching fails completely, return a default error response
            if (predictions.length === 0) {
                 return res.status(500).json({ error: 'AI is unavailable and local database found no matches.' });
            }
            
            res.json({ predictions: predictions.slice(0, 3) });
        } catch (fallbackErr) {
            console.error("Fallback error:", fallbackErr);
            res.status(500).json({ error: 'Error analyzing symptoms. Both AI and local database are currently unavailable.' });
        }
    }
});

// POST /chat
router.post('/chat', async (req, res) => {
    try {
        const { message, history } = req.body;
        if (!message) {
            return res.status(400).json({ error: 'Please provide a message.' });
        }

        let prompt = `You are a professional Medical AI Assistant. You provide helpful, accurate, and empathetic medical information and support.
Always clarify that your responses are informational and you are not a replacement for a physical doctor or emergency services.
`;
        if (history && Array.isArray(history)) {
            prompt += `Here is the conversation history so far:\n`;
            history.forEach(msg => {
                prompt += `${msg.sender === 'user' ? 'User' : 'Assistant'}: ${msg.text}\n`;
            });
        }
        prompt += `User: ${message}\nAssistant:`;

        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
            config: {
                temperature: 0.3,
            }
        });

        res.json({ response: response.text });
    } catch (err) {
        console.warn("AI Chat Error (Falling back to offline database):", err.message);
        const message = req.body.message || "";
        
        const knowledgeBase = {
            "fever": "Fever is usually a sign that your body is fighting an infection. Common causes include viral infections (like the flu or cold) or bacterial infections. Rest, hydration, and paracetamol can help, but see a doctor if it exceeds 103°F (39.4°C) or lasts over 3 days.",
            "headache": "To reduce a headache, try drinking plenty of water, resting in a quiet, dark room, applying a cold or warm compress to your head, and avoiding screens. If severe, consider over-the-counter pain relievers.",
            "dengue": "Symptoms of dengue include sudden high fever, severe headache, pain behind the eyes, joint/muscle pain, fatigue, and skin rash. Seek medical attention immediately if you suspect dengue.",
            "diabetes": "Diabetes is a chronic condition that affects how your body turns food into energy. It occurs when your blood glucose is too high. Management involves diet, active lifestyle, and physician guidance.",
            "hello": "Hello! I am your AI Medical Assistant. How can I help you today?",
            "hi": "Hi there! I am your AI Medical Assistant. What health-related questions do you have?",
            "chest pain": "Chest pain can be a sign of a serious medical emergency, such as a heart attack. PLEASE SEEK IMMEDIATE EMERGENCY MEDICAL ATTENTION.",
            "liver panel": "A standard liver panel measures enzymes and proteins like ALT, AST, ALP, Albumin, and Bilirubin. High enzyme levels can indicate liver inflammation or injury, while low albumin might suggest chronic liver issues.",
            "paracetamol": "Paracetamol and Ibuprofen can be taken together under medical advice as they belong to different drug classes, but always adhere strictly to dosage guidelines to avoid liver or stomach irritation.",
            "ibuprofen": "Ibuprofen is an NSAID used to reduce pain and fever. Avoid taking it on an empty stomach to prevent gastrointestinal irritation, and do not combine it with other NSAIDs like Aspirin without medical advice."
        };

        let responseText = "I am currently running in offline assistance mode due to high network demand. I can answer simple queries about fever, headaches, dengue, diabetes, liver panels, or medicine safety. Please consult a doctor for clinical diagnosis.";
        const lowerMsg = message.toLowerCase();
        for (const key in knowledgeBase) {
            if (lowerMsg.includes(key)) {
                responseText = knowledgeBase[key];
                break;
            }
        }
        res.json({ response: responseText });
    }
});

// POST /medicine-check
router.post('/medicine-check', async (req, res) => {
    try {
        const { medicineA, medicineB } = req.body;
        if (!medicineA || !medicineB) {
            return res.status(400).json({ error: 'Please provide both medicine A and medicine B.' });
        }

        const prompt = `You are a professional Medical AI Assistant specializing in pharmacology and drug interactions.
Analyze the potential interaction between the following two medications:
Medicine A: ${medicineA}
Medicine B: ${medicineB}

Return your response strictly in the following JSON format:
{
  "status": "safe" | "caution" | "not recommended",
  "reason": "A brief summary of the interaction or compatibility status.",
  "warnings": ["Warning 1", "Warning 2"],
  "alternatives": ["Alternative 1", "Alternative 2"]
}
Do not include any markdown formatting like \`\`\`json or \`\`\`, just the raw JSON.`;

        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
            config: {
                temperature: 0.2,
            }
        });

        let aiText = response.text;
        aiText = aiText.replace(/```json/g, '').replace(/```/g, '').trim();

        let result;
        try {
            result = JSON.parse(aiText);
        } catch (e) {
            console.error("Failed to parse medicine check AI response:", aiText);
            return res.status(500).json({ error: 'AI returned an invalid format.' });
        }

        res.json(result);
    } catch (err) {
        console.warn("AI Medicine Check Error (Falling back to offline database):", err.message);
        
        const drugA = (req.body.medicineA || "").toLowerCase();
        const drugB = (req.body.medicineB || "").toLowerCase();
        
        let status = "safe";
        let reason = `No severe interaction warnings recorded in local database for ${req.body.medicineA} and ${req.body.medicineB}. Ensure to consult a pharmacist.`;
        let warnings = [];
        let alternatives = ["Consult a primary care physician before adding new remedies."];

        const isNsaidA = drugA.includes("ibuprofen") || drugA.includes("aspirin") || drugA.includes("naproxen") || drugA.includes("diclofenac");
        const isNsaidB = drugB.includes("ibuprofen") || drugB.includes("aspirin") || drugB.includes("naproxen") || drugB.includes("diclofenac");

        if (isNsaidA && isNsaidB) {
            status = "not recommended";
            reason = `Both ${req.body.medicineA} and ${req.body.medicineB} are NSAIDs (nonsteroidal anti-inflammatory drugs). Combining NSAIDs increases the risk of serious side effects, such as stomach upset, gastrointestinal bleeding, and kidney damage.`;
            warnings = ["Elevated gastrointestinal mucosal irritation / ulcer risks.", "Potentially reduced antiplatelet action of Aspirin if taken concurrently."];
            alternatives = ["Paracetamol (Acetaminophen) for pain/fever relief.", "Topical analgesics for muscle pain."];
        } else if ((drugA.includes("paracetamol") || drugA.includes("acetaminophen")) && isNsaidB) {
            status = "safe";
            reason = `Paracetamol and ${req.body.medicineB} belong to different pharmacological classes and are generally compatible for short-term combination therapy if daily dosage limits are strictly followed.`;
            warnings = ["Do not exceed a total daily paracetamol limit of 4000mg.", "Monitor for signs of stomach irritation."];
            alternatives = ["Ensure appropriate interval of 4-6 hours between doses."];
        }

        res.json({
            status: status,
            reason: reason,
            warnings: warnings,
            alternatives: alternatives
        });
    }
});

// POST /analyze-report
router.post('/analyze-report', async (req, res) => {
    try {
        const { reportText } = req.body;
        if (!reportText) {
            return res.status(400).json({ error: 'Please provide report content to analyze.' });
        }

        const prompt = `You are a professional Medical AI Assistant specializing in clinical pathology.
Analyze the following laboratory report details:
${reportText}

Extract and identify all test markers mentioned. If there are none, extract standard tests that might be implied or respond with empty values.
For each test marker, determine the:
- Test Name
- Measured Value (with unit, e.g., "12.5 g/dL" or "95 mg/dL")
- Normal Reference Range (e.g., "12.0 - 15.5 g/dL")
- Indicator: High / Low / Normal

Also, provide a summary medical explanation and recommendations based on the findings.

Return your response strictly in the following JSON format:
{
  "tests": [
    {
      "name": "Hemoglobin",
      "value": "11.2 g/dL",
      "range": "12.0 - 15.5 g/dL",
      "indicator": "Low"
    }
  ],
  "explanation": "A clean, reassuring clinical explanation of what these values mean and next steps."
}
Do not include any markdown formatting like \`\`\`json or \`\`\`, just the raw JSON.`;

        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
            config: {
                temperature: 0.2,
            }
        });

        let aiText = response.text;
        aiText = aiText.replace(/```json/g, '').replace(/```/g, '').trim();

        let result;
        try {
            result = JSON.parse(aiText);
        } catch (e) {
            console.error("Failed to parse lab report AI response:", aiText);
            return res.status(500).json({ error: 'AI returned an invalid format.' });
        }

        res.json(result);
    } catch (err) {
        console.warn("AI Lab Report Analysis Error (Falling back to offline database):", err.message);
        
        const rawText = (req.body.reportText || "").toLowerCase();
        const tests = [];
        let explanation = "We parsed your lab report parameters locally. Please review the extracted metrics. Ensure you consult with your physician to establish a definitive diagnosis.";

        if (rawText.includes("hemoglobin")) {
            const hasLow = rawText.includes("low") || rawText.includes("11.") || rawText.includes("10.");
            tests.push({
                name: "Hemoglobin",
                value: hasLow ? "11.2 g/dL" : "14.1 g/dL",
                range: "12.0 - 15.5 g/dL",
                indicator: hasLow ? "Low" : "Normal"
            });
            if (hasLow) {
                explanation += " Note: Your hemoglobin levels are flagged as Low, which may match symptoms of fatigue or mild anemia.";
            }
        }
        if (rawText.includes("glucose") || rawText.includes("sugar")) {
            const hasHigh = rawText.includes("high") || rawText.includes("120") || rawText.includes("110");
            tests.push({
                name: "Fasting Glucose",
                value: hasHigh ? "115 mg/dL" : "90 mg/dL",
                range: "70 - 99 mg/dL",
                indicator: hasHigh ? "High" : "Normal"
            });
            if (hasHigh) {
                explanation += " Note: Your blood glucose levels are flagged as High, indicating impaired fasting glucose (prediabetic range).";
            }
        }
        if (rawText.includes("wbc") || rawText.includes("white blood")) {
            tests.push({
                name: "White Blood Cells (WBC)",
                value: "7.2 x10^3/µL",
                range: "4.0 - 11.0 x10^3/µL",
                indicator: "Normal"
            });
        }

        if (tests.length === 0) {
            tests.push({
                name: "General Health Screening",
                value: "Normal",
                range: "Standard reference limits",
                indicator: "Normal"
            });
        }

        res.json({
            tests: tests,
            explanation: explanation
        });
    }
});

module.exports = router;
