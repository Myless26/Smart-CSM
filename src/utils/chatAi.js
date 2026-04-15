/**
 * chatAi.js - Aqua's intelligent suggestion engine for the Support Chat.
 * This utility analyzes user messages and provides automated suggestions
 * or tips from "Aqua" to help residents solve common issues faster.
 */

const KNOWLEDGE_BASE = [
    {
        keywords: ['leak', 'leaking', 'pipe', 'burst', 'water flowing'],
        advice: "Aqua suggests: If you have a visible pipe leak, try to locate the isolation valve (usually near your water meter) and turn it clockwise to stop the flow while waiting for support.",
        severity: 'High'
    },
    {
        keywords: ['no water', 'interruption', 'dry'],
        advice: "Aqua suggests: Please check if your neighbors are also experiencing no water. If they are, it might be a scheduled maintenance. You can check the 'Advisories' tab for updates.",
        severity: 'Medium'
    },
    {
        keywords: ['bill', 'payment', 'amount', 'pay'],
        advice: "Aqua suggests: You can view your current balance and payment history in the 'Billing' section of your dashboard. We accept GCash and major bank transfers.",
        severity: 'Low'
    },
    {
        keywords: ['dirty', 'smell', 'contaminated', 'color'],
        advice: "Aqua suggests: For water quality issues, please do not consume the water. We are notifying the testing team. Try letting the faucet run for 2-3 minutes to see if it clears.",
        severity: 'Critical'
    },
    {
        keywords: ['hi', 'hello', 'aqua', 'help'],
        advice: "Hello! I'm Aqua. I'm monitoring this chat to provide quick tips while you wait for a human administrator to respond. How can I assist with your water service today?",
        severity: 'Low'
    }
];

export const getAquaSuggestion = (message) => {
    if (!message) return null;
    const lowerMsg = message.toLowerCase();

    // Find matching entry based on keywords
    const match = KNOWLEDGE_BASE.find(entry =>
        entry.keywords.some(keyword => lowerMsg.includes(keyword))
    );

    return match ? {
        content: match.advice,
        severity: match.severity,
        timestamp: new Date().toISOString()
    } : null;
};
