const fs = require('fs');
let data = JSON.parse(fs.readFileSync('./data/diseases.json', 'utf8'));

const medicineMap = {
  "Flu": ["Oseltamivir (Tamiflu)", "Paracetamol", "Ibuprofen"],
  "Common Cold": ["Cetirizine", "Paracetamol", "Dextromethorphan (Cough syrup)"],
  "COVID-19": ["Paxlovid", "Paracetamol", "Vitamin C & Zinc"],
  "Dengue": ["Paracetamol", "IV Fluids"],
  "Malaria": ["Artemisinin-based combination therapies (ACTs)", "Chloroquine"],
  "Typhoid": ["Ciprofloxacin", "Ceftriaxone"],
  "Asthma": ["Albuterol (Inhaler)", "Fluticasone (Corticosteroid)"],
  "Migraine": ["Sumatriptan", "Ibuprofen", "Naproxen"],
  "Pneumonia": ["Amoxicillin", "Azithromycin"],
  "Diabetes": ["Metformin", "Insulin"],
  "Hypertension": ["Amlodipine", "Lisinopril"],
  "Gastritis": ["Omeprazole (Prilosec)", "Pantoprazole"],
  "Food Poisoning": ["Loperamide", "Oral Rehydration Salts (ORS)"],
  "Anemia": ["Ferrous Sulfate (Iron supplement)", "Folic Acid"],
  "Tuberculosis": ["Isoniazid", "Rifampin", "Ethambutol", "Pyrazinamide"],
  "Arthritis": ["Methotrexate", "Celecoxib"],
  "Bronchitis": ["Albuterol", "Guaifenesin"],
  "Chickenpox": ["Acyclovir", "Calamine lotion", "Paracetamol"],
  "Cholera": ["Oral Rehydration Solution (ORS)", "Doxycycline", "Azithromycin"],
  "Peptic Ulcer": ["Omeprazole", "Amoxicillin", "Clarithromycin"],
  "Kidney Stones": ["Tamsulosin", "Ibuprofen", "Allopurinol (for uric acid stones)"],
  "Urinary Tract Infection": ["Nitrofurantoin", "Trimethoprim/Sulfamethoxazole", "Fosfomycin"],
  "Measles": ["Vitamin A Supplements", "Paracetamol", "Ibuprofen"],
  "Gastroenteritis": ["Oral Rehydration Salts (ORS)", "Loperamide", "Bismuth Subsalicylate"],
  "Hyperthyroidism": ["Methimazole", "Propylthiouracil", "Beta blockers"],
  "Hypothyroidism": ["Levothyroxine"],
  "Appendicitis": ["Cefoxitin", "Metronidazole", "Surgery required"],
  "Allergic Rhinitis": ["Loratadine", "Fluticasone nasal spray", "Cetirizine"],
  "Conjunctivitis": ["Ciprofloxacin eye drops", "Erythromycin eye ointment", "Artificial tears"],
  "Tonsillitis": ["Amoxicillin", "Penicillin", "Ibuprofen"],
  "Sinusitis": ["Amoxicillin", "Guaifenesin", "Fluticasone nasal spray"],
  "Eczema": ["Hydrocortisone cream", "Tacrolimus ointment", "Antihistamines"],
  "Psoriasis": ["Clobetasol", "Methotrexate", "Salicylic acid"],
  "Gout": ["Colchicine", "Allopurinol", "Indomethacin"],
  "Osteoarthritis": ["Acetaminophen", "Duloxetine", "Topical capsaicin"],
  "Rheumatoid Arthritis": ["Methotrexate", "Adalimumab", "Prednisone"],
  "Hemorrhoids": ["Hydrocortisone suppositories", "Witch hazel pads", "Docusate (stool softener)"],
  "Irritable Bowel Syndrome": ["Dicyclomine", "Loperamide", "Linaclotide"],
  "Celiac Disease": ["Vitamin supplements", "Iron supplements", "Gluten-free diet"],
  "Crohn's Disease": ["Mesalamine", "Prednisone", "Infliximab"],
  "Ulcerative Colitis": ["Sulfasalazine", "Mesalamine", "Corticosteroids"],
  "Hepatitis A": ["Supportive care", "Rest", "Fluids"],
  "Hepatitis B": ["Entecavir", "Tenofovir", "Interferon alfa"],
  "Hepatitis C": ["Sofosbuvir", "Velpatasvir", "Glecaprevir"],
  "Cirrhosis": ["Diuretics (Spironolactone)", "Lactulose", "Beta blockers"],
  "Pancreatitis": ["Pain relievers", "Pancreatic enzymes", "IV fluids"],
  "Gallstones": ["Ursodiol", "Chenodiol", "Pain relievers"],
  "Endometriosis": ["Ibuprofen", "Hormonal contraceptives", "GnRH agonists"],
  "Polycystic Ovary Syndrome (PCOS)": ["Metformin", "Birth control pills", "Clomiphene"],
  "Osteoporosis": ["Alendronate", "Risedronate", "Denosumab"]
};

data = data.map(d => {
    let baseSuggestions = d.suggestions;
    if (d.severity === 'High') {
        baseSuggestions = ["Seek immediate medical attention", "Do not self-medicate", ...baseSuggestions];
    } else if (d.severity === 'Medium') {
        baseSuggestions = ["Consult a healthcare professional", "Monitor your symptoms closely", ...baseSuggestions];
    } else {
        baseSuggestions = ["Rest and observe for a few days", "Stay hydrated", ...baseSuggestions];
    }
    d.suggestions = [...new Set(baseSuggestions)];
    d.medicines = medicineMap[d.disease] || ["Paracetamol", "Ibuprofen"];
    return d;
});

fs.writeFileSync('./data/diseases.json', JSON.stringify(data, null, 2));
console.log('Modified diseases.json with medicines');
