/**
 * Aqua Neural Knowledge Base
 * This dataset contains human-curated, natural-sounding responses for Prime Water services.
 * Aqua uses this to provide a "person-to-person" feel for common inquiries based on user scripts.
 */

export const AQUA_KNOWLEDGE_BASE = [
    // Greeting intent removed - Gemini handles this naturally now.
    {
        intent: "no_supply",
        keywords: ["no water", "interruption", "walang tubig", "cut off", "zero pressure", "outage", "stopped", "not flowing", "dry", "sumpong", "casisang", "barangay", "out", "wala", "way tubig", "way agas", "walay agas", "walay tubig", "city hall", "poblacion", "fortich"],
        response: "I'm sorry for the dry taps. Our technical team is currently checking the main lines in the Poblacion/Sumpong area. Could you please provide your Account Number? This will allow me to see if there is a specific repair on your street. If I can't find a resolution, I will immediately forward your case to our dispatch team for a physical inspection."
    },
    {
        intent: "low_pressure",
        keywords: ["low pressure", "weak flow", "mahina ang tubig", "small flow", "trickle", "mahina", "slow", "weak", "pressure", "hina", "tulo", "hinay", "hinay ang agas", "hinay kaayo", "impalambong", "heights"],
        response: "Low pressure in the City Proper is often due to high demand or a localized leak. If you are in a higher area like Sumpong Heights or Impalambong, the flow may be slower. Please ensure your gate valve is fully open. If the pressure remains too low for basic needs, please provide your address so I can loop in a technician to check the pressure in your zone."
    },
    {
        intent: "report_leak",
        keywords: ["leak", "broken pipe", "burst", "water waste", "gushing", "leakage", "hole", "road", "street", "pipe", "leaking", "flowing", "wasting", "tumatagas", "tagas", "butas", "pumutok", "tubo", "buslot", "nibuto", "nag-agas", "cathedral", "san isidro", "jail", "south elementary"],
        response: "Thank you for reporting this! To help our team reach the site faster, please provide a landmark (e.g., BukSU, Gaisano, or Cathedral). I am alerting our Malaybalay field office immediately. A staff member will monitor this report until the leak is contained. If you have a photo, please upload it to the incident report form."
    },
    {
        intent: "emergency_shutoff",
        keywords: ["shut off", "turn off", "stop the water", "emergency valve", "close the valve", "stop the flow", "emergency", "flood", "shut", "paki-off", "paki-patay", "sirado", "paki-close", "buksu", "gaisano", "gate"],
        response: "URGENT: I am notifying our emergency response team for the City Proper right now. Please stay clear of the flooding area. I am connecting this chat to our emergency coordinator's dashboard for immediate action. Please confirm the exact establishment nearby (e.g., BukSU or Gaisano) so they can find the valve faster."
    },
    {
        intent: "broken_meter",
        keywords: ["meter broken", "stuck meter", "stolen meter", "meter leak", "faulty meter", "meter issue", "meter problem", "meter dial", "broke", "stuck", "broken", "sira", "metro", "guba", "buak", "plaza", "spinning fast"],
        response: "It sounds like your meter needs a physical inspection. I am creating a maintenance ticket now. I will also forward this to our technical staff so they can contact you for the exact schedule. A technician will visit your location within 24-48 hours. Please ensure someone is available at the site."
    },
    {
        intent: "contaminated_water",
        keywords: ["dirty water", "brown water", "muddy", "smelly", "rusty", "color", "chlorine", "dirty", "brown", "yellow", "soil", "smell", "madumi", "putik", "mabaho", "kalawang", "hugaw", "lapok", "dalag", "lubog", "murky"],
        response: "We apologize for the water quality. Murky water in Barangay 1-11 usually occurs after repairs. Please let your faucet run for 2 minutes. If it remains brown, please provide your address. I will notify our maintenance crew to perform a flush-out of the main lines in your area immediately."
    },
    {
        intent: "request_maintenance",
        keywords: ["new connection", "apply", "application", "senior citizen", "discount", "requirement", "requirements", "new line", "install", "installation", "pag-apply", "koneksyon", "pag-install", "bag-ong linya", "transfer", "shop"],
        response: "To apply for a new connection or a discount, you will need to submit a Valid ID and Proof of Ownership. You can drop these at our office near the Public Market. I can also notify our New Accounts team to send you the full digital application form via email or SMS. Would you like me to connect you to a staff member for this?"
    },
    {
        intent: "reach_admin",
        keywords: ["contact number", "customer service", "hotline", "agent", "talk to a person", "facebook", "admin", "manager", "support", "person", "call", "phone", "makausap", "makig-istorya", "complain"],
        response: "I am looping in our Malaybalay admin staff for you. Please wait a moment while I transfer your concern to our support queue. In the meantime, please provide your contact number so they can reach you if the connection is interrupted."
    },
    {
        intent: "unrelated_electricity",
        keywords: ["buseco", "power", "electricity", "brownout", "light", "transformer", "electric", "power out", "no light", "flicker", "kuryente", "ilaw", "suga", "way suga", "garbage", "collection"],
        response: "I notice you're asking about non-water services. I am your PrimeWater assistant, but I want to make sure you are helped. For BUSECO or city services, please contact the Malaybalay City Hall hotlines directly. If you have a water-related emergency, I'm here to help!"
    },
    {
        intent: "unrelated_internet",
        keywords: ["internet", "pldt", "converge", "globe", "wifi", "no connection", "network", "slow internet", "pldt", "dsl", "network down"],
        response: "I notice you're asking about non-water services. I am your PrimeWater assistant, but I want to make sure you are helped. For internet concerns, please contact your respective provider. If you have a water-related concern, I can connect you to our technical staff immediately."
    },
    {
        intent: "gratitude",
        keywords: ["thank you", "thanks", "salamat", "good bot", "helpful", "appreciated", "thank", "maraming salamat", "dako kaayo ug tabang"],
        response: "You are very welcome! It’s my pleasure to serve the residents of Malaybalay. I have recorded our conversation for our quality assurance team to ensure you received the best help. If you need anything else, I'm right here!"
    }
];

/**
 * Finds the best human-made match for a user query
 */
export const findManMadeReply = (query) => {
    const lowerQuery = query.toLowerCase();
    
    // Check for exact keyword matches
    for (const item of AQUA_KNOWLEDGE_BASE) {
        if (item.keywords.some(keyword => lowerQuery.includes(keyword))) {
            return item.response;
        }
    }
    
    return null; // Fallback to AI if no match found
};
