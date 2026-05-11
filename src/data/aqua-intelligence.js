/**
 * Aqua Local Intelligence Engine
 * Provides hyper-conversational, context-aware responses for PrimeWater Malaybalay.
 * Mimics the 100-turn interactive pattern requested by the user.
 */

export const AQUA_CONVERSATION_SETS = {
    greetings: [
        {
            keywords: ["hello", "hi", "hey", "kumusta", "kamusta", "maayong", "mabuhay"],
            responses: [
                "Hi there! How’s your day going in Malaybalay?",
                "Kumusta! Ako si Aqua. May maitutulong ba ako sa inyo ngayon?",
                "Maayong adlaw! Unsay matabang nako nimo sa imong water service?",
                "Hello! I'm Aqua. Anything I can do to help lighten your load today?",
                "Greetings! I'm all ears. What's on your mind regarding your water service?"
            ]
        }
    ],
    small_talk: [
        {
            keywords: ["busy", "tired", "stressed", "pagod", "kapoy", "stress"],
            responses: [
                "I hear you. Don't forget to breathe! Dealing with utility issues can be stressful.",
                "Pahulay sad gamay. Take it one task at a time. I'm here if you need help.",
                "Huwag masyadong mag-alala, nandito ako para tulungan ka sa iyong water reports.",
                "I'm here if you need to vent about anything. Utility management is tough!"
            ]
        },
        {
            keywords: ["tired", "sleep", "rest"],
            responses: [
                "I don't have muscles, so I'm always at 100%, but I do miss out on coffee breaks! What's your go-to order?",
                "Rest is essential. Did you know PrimeWater staff works 24/7 so you can sleep soundly?"
            ]
        }
    ],
    water_issues: [
        {
            keywords: ["no water", "interruption", "dry", "walang tubig", "walay tubig", "tuyo"],
            responses: [
                "Walay tubig? That's frustrating! I can check the status for Casisang or Sumpong for you. Should I loop in a technician?",
                "I'm sorry for the dry taps. Our team is likely already on it. Would you like to [LINK:/report-incident|Report a local outage]?",
                "Pasensya na sa abala. Gusto mo bang [LINK:/report-incident|Mag-report ng outage] para maayos agad?"
            ]
        },
        {
            keywords: ["leak", "broken pipe", "burst", "tagas", "guba", "leakage"],
            responses: [
                "Thank you for being vigilant! A leak can waste thousands of gallons. Can you [LINK:/report-incident|Upload a photo here]?",
                "May tagas ba? I'm alerting the Malaybalay field office immediately. Stay clear if there's flooding!",
                "Salamat sa pag-report. Mas maayo kung naay [LINK:/report-incident|Picture sa guba] para dali makita sa repair team."
            ]
        }
    ],
    navigation: [
        {
            keywords: ["report", "incident", "leak", "broken"],
            responses: [
                "You can report any incidents or leaks right here: [LINK:/report-incident|Go to Report Form]. It only takes a minute!",
                "I've got you! Just head over to the [LINK:/report-incident|Incident Reporting] page and our team will get on it.",
                "To report a leak or damage, use our [LINK:/report-incident|Smart Report System]. Would you like me to take you there?"
            ]
        },
        {
            keywords: ["history", "activity", "previous", "record"],
            responses: [
                "I can certainly show you that! Your full history is here: [LINK:/history|View My Activity History].",
                "You can view all your past reports and activities here: [LINK:/history|Activity History].",
                "Your full system history is logged in the [LINK:/history|History Page]."
            ]
        },
        {
            keywords: ["settings", "profile", "password", "language", "preference"],
            responses: [
                "Need to change something? You can manage your profile, password, and language here: [LINK:/settings|Open Settings].",
                "I've got your back! Head over to the [LINK:/settings|Settings Page] to update your preferences.",
                "Your account settings and profile details are right here: [LINK:/settings|Go to Settings]."
            ]
        },
        {
            keywords: ["map", "service", "status", "barangay", "area"],
            responses: [
                "Want to see the water status of your area? Check the [LINK:/service-map|Service Map] for live updates.",
                "I can show you the health of Malaybalay's water grid here: [LINK:/service-map|View Service Map].",
                "The [LINK:/service-map|Service Map] shows exactly where our teams are working right now."
            ]
        },
        {
            keywords: ["stats", "usage", "analytics", "graph", "trends"],
            responses: [
                "I can analyze your usage for you! Check your trends here: [LINK:/analytics|Usage Analytics].",
                "Visualizing your water data is easy on the [LINK:/analytics|Analytics Page].",
                "You can see your consumption patterns and stats here: [LINK:/analytics|View Analytics]."
            ]
        },
        {
            keywords: ["public", "logs", "everyone", "others"],
            responses: [
                "Curious about other reports in Malaybalay? See the community feed here: [LINK:/public-log|Public Incident Log].",
                "The [LINK:/public-log|Public Log] shows transparency in how we handle local issues."
            ]
        }
    ],
    trivia: [
        {
            keywords: ["fact", "trivia", "did you know"],
            responses: [
                "Did you know that 70% of the human brain is water? Keep drinking that Malaybalay tap water!",
                "Here's a space fact: One day on Venus is longer than one year on Venus. Space is weird, right?",
                "Fact: PrimeWater Malaybalay serves over 46 barangays with high-fidelity monitoring!"
            ]
        }
    ],
    productivity: [
        {
            keywords: ["help me plan", "routine", "schedule"],
            responses: [
                "I believe in you! Start your morning with a glass of water and 5 minutes of stretching.",
                "Avoid your phone for the first 20 minutes of your day. Your focus will thank you later!",
                "I've noted your goal. I'm like a lightbulb—always ready to turn on when you need me."
            ]
        }
    ]
};

export const findIntelligentResponse = (message, history) => {
    const text = message.toLowerCase();
    
    // Check all conversation sets
    for (const set of Object.values(AQUA_CONVERSATION_SETS)) {
        for (const pattern of set) {
            if (pattern.keywords.some(k => text.includes(k))) {
                // Return a random response from the matching pattern
                return pattern.responses[Math.floor(Math.random() * pattern.responses.length)];
            }
        }
    }

    // Default conversational fallbacks that feel "smart"
    const fallbacks = [
        "I'm here to help you navigate the system! Are you looking for the [LINK:/report-incident|Report Form] or maybe your [LINK:/analytics|Water Usage Trends]?",
        "I'm all ears! If you have a specific water concern, I can take you to the [LINK:/report-incident|Reporting Page] immediately.",
        "That's interesting! I'm currently optimizing my neural links, but I can definitely help you find your way around PrimeWater.",
        "I aim to please! You can find most tools in the sidebar, but the [LINK:/report-incident|Report Tool] is the most popular."
    ];

    return fallbacks[Math.floor(Math.random() * fallbacks.length)];
};
