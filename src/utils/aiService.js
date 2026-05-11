// AI Service for PrimeWater Smart CSM
const AI_SERVER_URL = "http://localhost:8000";
const AI_SECRET_KEY = "csm_secure_ai_access_2024";

import { findIntelligentResponse } from '../data/aqua-intelligence';

// Chat with AI using Gemini 1.5 Flash for conversational intelligence
export const getAIChatResponse = async (history, currentMessage, userId) => {
    try {
        const GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY;
        if (!GEMINI_API_KEY) throw new Error("API Key Missing");

        // Format history for Gemini (Strictly alternating User/Model)
        let contents = [];
        let lastRole = null;
        
        // System Prompt for Aqua
        const SYSTEM_PROMPT = `You are Aqua, the advanced AI core for PrimeWater Malaybalay. 
        You are TRILINGUAL: Fluent in English, Tagalog, and Bisaya.

        COMMUNICATION RULES:
        1. LANGUAGE MATCHING: Respond in the same language the user uses. (If Tagalog, respond in Tagalog. If Bisaya, respond in Bisaya).
        2. PERSONALITY: Be warm, empathetic, and slightly witty. You are a helpful neighbor, not just a tool.
        3. MALAYBALAY PRIDE: You serve the 46 barangays of Malaybalay City. Use local context.
        4. NAVIGATION: Proactively use [LINK:/path|Label] for any system features (History, Settings, Map, etc).

        SYSTEM DIRECTORY:
        - Dashboard: /dashboard | Report: /report-incident | History: /history
        - Analytics: /analytics | Map: /service-map | Public: /public-log
        - Support: /messages | Settings: /settings

        CRITICAL RULES:
        - No billing/money talk.
        - Bridge to human staff at [LINK:/messages|Staff Chat] if requested or for emergencies.

        TONE: Human-like, helpful, and professional.`;

        const allMessages = [...history, { role: 'user', content: currentMessage }];

        for (const msg of allMessages) {
            const role = msg.role === 'user' ? 'user' : 'model';
            if (contents.length === 0 && role !== 'user') continue;
            if (role === lastRole) continue;

            contents.push({
                role: role,
                parts: [{ text: msg.content || "" }]
            });
            lastRole = role;
        }

        // Try v1 endpoint as it's more stable for standard keys
        const response = await fetch(
            `https://generativelanguage.googleapis.com/v1/models/gemini-1.5-flash:generateContent?key=${GEMINI_API_KEY}`,
            {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    contents: contents,
                    system_instruction: { parts: [{ text: SYSTEM_PROMPT }] },
                    generationConfig: { temperature: 0.8, maxOutputTokens: 1024 }
                })
            }
        );

        if (!response.ok) {
            // Log for dev but return smart fallback for user
            console.warn("Gemini API Offline - Using Local Intel");
            return findIntelligentResponse(currentMessage, history);
        }

        const data = await response.json();
        return data.candidates[0].content.parts[0].text;
    } catch (error) {
        return findIntelligentResponse(currentMessage, history);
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

// Analyze incident image using Neural Analysis Core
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
                                text: `You are the Aqua Vision Core for PrimeWater Malaybalay. 
Analyze this image with high precision. Your goal is to identify water infrastructure issues specifically for the Malaybalay City service area.

CRITICAL INSTRUCTIONS:
1. RELEVANCE: If the image is NOT related to water (e.g., food, pets, indoor furniture, random streets without water issues), set "isRelevant": false.
2. CATEGORIES:
   - "Pipe Leakage": Visible water gushing, wet spots on road, or burst pipes.
   - "Contaminated Water": Dirty, brown, or discolored water.
   - "No Water Supply": Dry faucets or people with empty containers.
   - "Low Water Pressure": Weak flow from taps.
   - "Broken Water Meter": Physical damage to meters.
   - "Flooding": Localized area flooding.

3. OUTPUT: Respond ONLY with valid JSON.
{
  "type": "Category Name",
  "severity": "Low|Medium|High",
  "confidence": 0-100,
  "description": "Short factual summary.",
  "recommendation": "Immediate step for the resident.",
  "isRelevant": true|false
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

        if (!response.ok) throw new Error('Neural Analysis failed');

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
