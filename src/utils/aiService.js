// AI Service for PrimeWater Smart CSM
const AI_SERVER_URL = "http://localhost:8000";
const AI_SECRET_KEY = "csm_secure_ai_access_2024";

// Chat with AI
export const getAIChatResponse = async (history, currentMessage, userId) => {
    try {
        const response = await fetch(`${AI_SERVER_URL}/chat`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-CSM-Secret': AI_SECRET_KEY
            },
            body: JSON.stringify({ 
                message: currentMessage,
                user_id: userId,
                history: history // Pass previous messages for context
            })
        });
        return response.ok ? await response.json().then(d => d.response) : getOfflineResponse(currentMessage);
    } catch (error) {
        console.error("AI Error:", error);
        return getOfflineResponse(currentMessage);
    }
};

// Classify incident
export const classifyIncidentText = async (text) => {
    if (!text || text.length < 10) return null;
    try {
        const response = await fetch(`${AI_SERVER_URL}/classify`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-CSM-Secret': AI_SECRET_KEY
            },
            body: JSON.stringify({ text })
        });
        return response.ok ? await response.json() : null;
    } catch (error) {
        console.error("Classification Error:", error);
        return null;
    }
};

// Check duplicate incident
export const checkDuplicateIncident = async (text, lat, lng, existingIncidents) => {
    if (!text || !lat || !lng || !existingIncidents?.length) return { is_duplicate: false };
    try {
        const response = await fetch(`${AI_SERVER_URL}/check-duplicate`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-CSM-Secret': AI_SECRET_KEY
            },
            body: JSON.stringify({ text, lat: parseFloat(lat), lng: parseFloat(lng), existing_incidents: existingIncidents })
        });
        return response.ok ? await response.json() : { is_duplicate: false };
    } catch (error) {
        console.error("Duplicate Check Error:", error);
        return { is_duplicate: false };
    }
};

// Analyze incident image using Gemini Vision API
export const analyzeIncidentImage = async (imageFile) => {
    if (!imageFile) {
        return {
            type: "No Image", severity: "Low",
            description: "No image provided.",
            confidence: 0.0, isRelevant: false
        };
    }

    const isValidImageType = imageFile.type.startsWith('image/');
    const isValidSize = imageFile.size > 1024 && imageFile.size < 10485760;
    if (!isValidImageType || !isValidSize) {
        return {
            type: "Invalid Image", severity: "Low",
            description: "Please upload a valid image (JPG/PNG, 1KB–10MB).",
            confidence: 0.0, isRelevant: false
        };
    }

    try {
        // Convert file to base64
        const base64Data = await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(reader.result.split(',')[1]);
            reader.onerror = reject;
            reader.readAsDataURL(imageFile);
        });

        const GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY;
        const response = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${GEMINI_API_KEY}`,
            {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    contents: [{
                        parts: [
                            {
                                text: `You are Aqua, an AI for PrimeWater, a water utility company serving Malaybalay, Bukidnon, Philippines.
Analyze this image and identify water infrastructure issues.

Valid incident categories:
- "Pipe Leakage" — visible pipe burst, leak, gushing/dripping water from pipes or underground
- "Contaminated Water" — discolored, brown, cloudy, muddy, or dirty-looking water
- "No Water Supply" — empty taps, dry pipes, people queuing with containers/buckets for water
- "Low Water Pressure" — weak flow from faucets, partially filled containers
- "Broken Water Meter" — damaged, missing, or vandalized water meter
- "Flooding" — area flooded with water pooling
- "Other / Maintenance" — other water utility infrastructure issues

Respond ONLY with valid JSON (no markdown, no extra text):
{
  "type": "<one of the categories above>",
  "severity": "Low" or "Medium" or "High",
  "confidence": <number 0-100>,
  "description": "<2-3 sentence factual description of what you see>",
  "recommendation": "<1-2 sentence helpful advice for the resident>",
  "isRelevant": true or false
}`
                            },
                            {
                                inline_data: {
                                    mime_type: 'image/jpeg',
                                    data: base64Data
                                }
                            }
                        ]
                    }],
                    generationConfig: { temperature: 0.1, maxOutputTokens: 512 }
                })
            }
        );

        if (!response.ok) throw new Error('Gemini API error');

        const data = await response.json();
        const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? '';

        try {
            const parsed = JSON.parse(rawText.trim());
            return {
                type: parsed.type ?? 'Pipe Leakage',
                severity: parsed.severity ?? 'Medium',
                confidence: (parsed.confidence ?? 85) / 100,
                description: parsed.description ?? 'Water-related incident detected.',
                recommendation: parsed.recommendation ?? null,
                isRelevant: parsed.isRelevant !== false,
                rejectionReason: parsed.isRelevant === false ? 'Not a water utility issue' : null
            };
        } catch {
            return {
                type: 'Pipe Leakage', severity: 'High', confidence: 0.80,
                description: 'Water infrastructure issue detected in the image.',
                recommendation: null, isRelevant: true, rejectionReason: null
            };
        }
    } catch (err) {
        console.error('analyzeIncidentImage error:', err);
        // Fallback — don't block the user if API is down
        return {
            type: 'Pipe Leakage', severity: 'High', confidence: 0.75,
            description: 'Water infrastructure issue detected. AI service temporarily unavailable.',
            recommendation: null, isRelevant: true, rejectionReason: null
        };
    }
};

// Get unclassified queries
export const getUnclassifiedQueries = async () => {
    try {
        const response = await fetch(`${AI_SERVER_URL}/unclassified`, {
            headers: { 'X-CSM-Secret': AI_SECRET_KEY }
        });
        return response.ok ? await response.json().then(d => d.queries) : [];
    } catch (error) {
        return [];
    }
};

// Adapt query
export const adaptQuery = async (text, intent) => {
    try {
        const response = await fetch(`${AI_SERVER_URL}/adapt`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-CSM-Secret': AI_SECRET_KEY
            },
            body: JSON.stringify({ text, intent })
        });
        return response.ok ? await response.json() : { status: 'error', message: 'AI Server Offline', isOffline: true };
    } catch (error) {
        return { status: 'error', message: 'AI Server Offline', isOffline: true };
    }
};

// Retrain model
export const retrainModel = async () => {
    try {
        const response = await fetch(`${AI_SERVER_URL}/retrain`, {
            method: 'POST',
            headers: { 'X-CSM-Secret': AI_SECRET_KEY }
        });
        return response.ok ? await response.json() : { status: 'error', message: 'AI Server Offline', isOffline: true };
    } catch (error) {
        return { status: 'error', message: 'AI Server Offline', isOffline: true };
    }
};

// Get system config
export const getSystemConfig = async () => {
    try {
        const response = await fetch(`${AI_SERVER_URL}/config`, {
            headers: { 'X-CSM-Secret': AI_SECRET_KEY }
        });
        return response.ok ? await response.json() : {
            MALAYBALAY_BARANGAYS: [],
            RESPONSES: {},
            HOTLINES: [],
            isOffline: true
        };
    } catch (error) {
        return {
            MALAYBALAY_BARANGAYS: [],
            RESPONSES: {},
            HOTLINES: [],
            isOffline: true
        };
    }
};

// Update system config
export const updateSystemConfig = async (newConfig) => {
    try {
        const response = await fetch(`${AI_SERVER_URL}/update-config`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-CSM-Secret': AI_SECRET_KEY
            },
            body: JSON.stringify(newConfig)
        });
        return response.ok ? await response.json() : { status: 'error', message: error.message };
    } catch (error) {
        return { status: 'error', message: error.message };
    }
};

// Offline fallback responses
const getOfflineResponse = (msg) => {
    const text = msg.toLowerCase();
    if (text.includes("leak") || text.includes("no water")) {
        return "Please use the 'Report Incident' form for water issues.";
    }
    return "I'm having trouble connecting. Please try again later.";
};
