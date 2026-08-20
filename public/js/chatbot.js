document.addEventListener('DOMContentLoaded', () => {
    const chatWidget = document.getElementById('chat-widget');
    const chatHeader = document.getElementById('chat-header');
    const chatToggle = document.getElementById('chat-toggle');
    const chatBody = document.getElementById('chat-body');
    const chatInput = document.getElementById('chat-input');
    const chatSend = document.getElementById('chat-send');

    // Toggle Chat Widget
    chatHeader.addEventListener('click', () => {
        chatWidget.classList.toggle('expanded');
        if (chatWidget.classList.contains('expanded')) {
            chatToggle.classList.remove('fa-chevron-up');
            chatToggle.classList.add('fa-chevron-down');
        } else {
            chatToggle.classList.remove('fa-chevron-down');
            chatToggle.classList.add('fa-chevron-up');
        }
    });

    const knowledgeBase = {
        "causes fever": "Fever is usually a sign that your body is fighting an infection. Common causes include viral infections (like the flu or cold), bacterial infections, or sometimes inflammatory conditions.",
        "reduce headache": "To reduce a headache, try drinking plenty of water, resting in a quiet, dark room, applying a cold or warm compress to your head, and avoiding screens. If severe, consider over-the-counter pain relievers.",
        "symptoms of dengue": "Symptoms of dengue include sudden high fever, severe headache, pain behind the eyes, severe joint and muscle pain, fatigue, nausea, vomiting, and skin rash. Seek medical attention immediately if you suspect dengue.",
        "what is diabetes": "Diabetes is a chronic condition that affects how your body turns food into energy. It occurs when your blood glucose (sugar) is too high. Managing it usually involves lifestyle changes, diet, and sometimes medication.",
        "hello": "Hello! I am MediSense AI Assistant. How can I help you today?",
        "hi": "Hi there! I am MediSense AI Assistant. What health-related questions do you have?",
        "chest pain": "Chest pain can be a sign of a serious medical emergency, such as a heart attack. PLEASE SEEK IMMEDIATE EMERGENCY MEDICAL ATTENTION."
    };

    function addMessage(text, sender) {
        const msgDiv = document.createElement('div');
        msgDiv.className = `message ${sender}`;
        msgDiv.textContent = text;
        chatBody.appendChild(msgDiv);
        chatBody.scrollTop = chatBody.scrollHeight;
    }

    function generateResponse(userText) {
        userText = userText.toLowerCase();
        let botResponse = "I'm a basic AI assistant. I can answer simple health queries like 'What causes fever?', 'How to reduce headache?', 'Symptoms of dengue?', or 'What is diabetes?'. For an accurate diagnosis, please use the Symptom Analysis feature.";

        for (const key in knowledgeBase) {
            if (userText.includes(key)) {
                botResponse = knowledgeBase[key];
                break;
            }
        }

        // Typing animation effect
        const typingDiv = document.createElement('div');
        typingDiv.className = 'message bot typing';
        typingDiv.innerHTML = '<i class="fa-solid fa-ellipsis" style="animation: pulse 1s infinite;"></i> Typing...';
        chatBody.appendChild(typingDiv);
        chatBody.scrollTop = chatBody.scrollHeight;

        setTimeout(() => {
            chatBody.removeChild(typingDiv);
            addMessage(botResponse, 'bot');
        }, 1000);
    }

    function handleSend() {
        const text = chatInput.value.trim();
        if (text === '') return;

        addMessage(text, 'user');
        chatInput.value = '';
        generateResponse(text);
    }

    chatSend.addEventListener('click', handleSend);
    chatInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            handleSend();
        }
    });
});
