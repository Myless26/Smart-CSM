import csv
import random
import os

# Configuration
OUTPUT_FILE = 'dataset.csv'
ENTRIES_PER_LANGUAGE = 20000  # Enhanced to 60k total (20k per language)
LANGUAGES = ['english', 'tagalog', 'bisaya']

BARANGAYS = [
    "Casisang", "Sumpong", "Poblacion", "Aglayan", "Bangcud", "Busdi", "Cabangahan", 
    "Caburacanan", "Can-ayan", "Capitan Angel", "Indalasa", "Kibalabag", "Kulaman", 
    "Laguitas", "Linabo", "Magsaysay", "Maligaya", "Managok", "Manalog", "Mapayag", 
    "Mapulo", "Miglamin", "San Jose", "Silae", "Sinanglanan", "Sinalac", "St. Peter", 
    "Zamboanguita", "Barangay 1", "Barangay 2", "Barangay 3", "Barangay 4", "Barangay 5",
    "Barangay 6", "Barangay 7", "Barangay 8", "Barangay 9", "Barangay 10", "Barangay 11"
]

INTENTS = {
    "report_leak": {
        "english": ["leak", "water gushing", "broken pipe", "burst pipe", "pipe leak", "leakage", "water waste", "water flowing", "pipe broken", "main break", "water escaping", "continuous leak", "minor leak", "major leak", "underground leak", "surface leak", "pipe damage"],
        "tagalog": ["may leak", "tumatagas", "sira ang tubo", "nagbubuhos ang tubig", "may tagas", "butas na tubo", "tulo ang tubig", "sira ang pipe", "malakas ang tulo", "maliit na tagas", "malaking leak", "tagas sa ilalim", "tagas sa ibabaw", "sira ang tubo"],
        "bisaya": ["naay Leak", "nagbuswak", "buslot ang tubo", "nag-agas ang tubig", "tulo sa linya", "guba ang tubo", "daghan ang tulo", "sira ang pipe", "kusog ang tulo", "gamay nga leak", "dako kaayo ang leak", "tagas sa ilalom", "tagas sa ibabaw", "guba ang tubo"]
    },
    "no_supply": {
        "english": ["no water", "interruption", "dry tap", "waterless", "why no water", "water cut", "no supply", "water outage", "dry pipes", "no flow", "water stopped", "supply cut", "temporary interruption", "water shortage", "no running water"],
        "tagalog": ["walang tubig", "nawalan ng tubig", "bakit walang tubig", "putol ang tubig", "tuyo ang gripo", "walang supply", "water outage", "tuyo ang tubig", "hindi tumutulo", "water stopped", "supply cut", "temporary interruption"],
        "bisaya": ["way tubig", "nawad-an mig tubig", "nganong way tubig", "putol ang tubig", "uga ang gripo", "way supply", "water outage", "uga ang tubig", "dili mutulo", "water stopped", "supply cut", "temporary interruption"]
    },
    "broken_meter": {
        "english": ["broken meter", "defective water meter", "meter stolen", "meter issues", "stuck meter", "faulty meter", "meter not working", "meter damaged", "meter replacement", "meter reading problem", "meter malfunction", "digital meter broken", "analog meter stuck"],
        "tagalog": ["sirang metro", "nanakaw na metro", "guba ang metro", "problem sa metro", "ayaw umikot ng metro", "sira metro", "hindi gumagana ang metro", "nasira ang metro", "metro replacement", "metro problem", "digital meter sira", "analog meter stuck"],
        "bisaya": ["guba ang metro", "gikawat ang metro", "dili mutuyok ang metro", "metro sa tubig guba", "metro issues", "sira metro", "dili muwork ang metro", "nasira ang metro", "metro replacement", "metro problem", "digital metro guba", "analog metro stuck"]
    },
    "low_pressure": {
        "english": ["low pressure", "weak flow", "hardly any water", "poor pressure", "weak water", "insufficient pressure", "low flow rate", "poor water flow", "weak stream", "pressure problems", "flow issues", "inadequate pressure", "slow water", "weak stream"],
        "tagalog": ["mahinang tulo", "mababa ang pressure", "walang pressure", "mahina ang daloy", "hindi makaakyat sa 2nd floor", "mahina ang tubig", "mabagal ang tubig", "low pressure", "weak flow", "pressure problems", "flow issues"],
        "bisaya": ["hinay ang agas", "way pressure", "hinay kaayo ang tubig", "dili kasaka sa taas", "pait ang tubig", "hinay kaayo ang tubig", "low pressure", "weak flow", "pressure problems", "flow issues"]
    },
    "contaminated_water": {
        "english": ["dirty water", "brown water", "smelly water", "muddy water", "unclear water", "contaminated", "cloudy water", "yellow water", "rusty water", "bad taste", "unpleasant odor", "water quality issue", "suspicious water", "unsafe water"],
        "tagalog": ["maduming tubig", "kulay brown", "mabaho ang tubig", "maputik", "hindi malinis ang tubig", "makulay na tubig", "malansa ang tubig", "may kalawang", "masama ang lasa", "amoy panis", "water quality issue"],
        "bisaya": ["lubog ang tubig", "pula ang tubig", "nanimaho", "lapok ang tubig", "hugaw ang tubig", "brown ang tubig", "malansa ang tubig", "may lawom", "masakit ang lasa", "amoy lansa", "water quality issue"]
    },
    "request_maintenance": {
        "english": ["request maintenance", "new connection", "repair line", "apply for water", "check connection", "install water", "service request", "line inspection", "pipe repair", "connection issue", "water service", "maintenance schedule", "emergency repair"],
        "tagalog": ["pa-check ng linya", "bagong connection", "magpapakabit ng tubig", "maintenance request", "pa-repair", "install tubig", "service request", "line inspection", "pipe repair", "connection issue", "water service", "maintenance schedule"],
        "bisaya": ["pa-check sa linya", "bag-ong connection", "magpataod ug tubig", "maintenance request", "pa-ayo", "install tubig", "service request", "line inspection", "pipe repair", "connection issue", "water service", "maintenance schedule"]
    },
    "emergency_shutoff": {
        "english": ["emergency shutoff", "stop water", "close valve", "flood", "massive leak emergency", "urgent shutoff", "emergency stop", "water emergency", "main valve", "emergency closure", "critical leak", "water main break", "emergency repair"],
        "tagalog": ["emergency shutoff", "paki-patay ang tubig", "isara ang valve", "baha sa loob", "emergency stop", "water emergency", "main valve", "emergency closure", "critical leak", "water main break", "emergency repair"],
        "bisaya": ["emergency shutoff", "paderahan ang tubig", "isirado ang valve", "baha na sa balay", "emergency stop", "water emergency", "main valve", "emergency closure", "critical leak", "water main break", "emergency repair"]
    },
    "reach_admin": {
        "english": ["talk to admin", "message support", "customer service", "speak with someone", "help please", "contact support", "agent assistance", "human representative", "live chat", "phone support", "technical support", "customer help", "service desk"],
        "tagalog": ["makausap ang admin", "message sa support", "tulong po", "pakausap sa staff", "assistance please", "contact support", "agent assistance", "human representative", "live chat", "phone support", "technical support", "customer help"],
        "bisaya": ["makaistorya sa admin", "message sa support", "tabang palihug", "pakistorya sa staff", "assistance please", "contact support", "agent assistance", "human representative", "live chat", "phone support", "technical support", "customer help"]
    },
    "greeting": {
        "english": ["hi", "hello", "good morning", "good day", "hey", "aqua help", "good afternoon", "good evening", "hi there", "hello aqua", "help me", "assist me"],
        "tagalog": ["hi", "hello", "magandang umaga", "kumusta", "po", "magandang araw", "magandang hapon", "magandang gabi", "hi there", "hello aqua", "tulong", "tulungan mo ako"],
        "bisaya": ["hi", "hello", "maayong buntag", "kumusta", "sir", "maayong adlaw", "maayong hapon", "maayong gabii", "hi there", "hello aqua", "tabang", "tabangi ako"]
    },
    "unrelated_internet": {
        "english": ["my internet is slow", "no wifi", "slow connection", "no signal", "globe is down", "smart is down", "lagging internet", "loss of connection", "internet outage", "wifi problems", "network issues", "connection lost", "poor signal"],
        "tagalog": ["mabagal ang internet", "walang signal", "walang wifi", "sira ang globe", "hinahina ng connection", "nawala ang internet", "internet outage", "wifi problems", "network issues", "connection lost", "poor signal"],
        "bisaya": ["hinay ang internet", "way signal", "way wifi", "guba ang globe", "hinay connection", "nawala ang internet", "internet outage", "wifi problems", "network issues", "connection lost", "poor signal"]
    },
    "unrelated_electricity": {
        "english": ["power outage", "no electricity", "brownout", "fibeco issue", "when will power return", "no power", "electricity problem", "power failure", "line down", "transformer issue", "electrical problem", "no lights", "power interruption"],
        "tagalog": ["walang kuryente", "brownout dito", "kailan babalik ang kuryente", "sira ang poste ng kuryente", "patay sindi kuryente", "electricity problem", "power failure", "line down", "transformer issue", "electrical problem", "no lights"],
        "bisaya": ["way kuryente", "brownout dire", "kanus-a mubalik ang kuryente", "guba ang poste", "putol kuryente", "electricity problem", "power failure", "line down", "transformer issue", "electrical problem", "no lights"]
    },
    "unrelated_garbage": {
        "english": ["garbage collection", "trash not picked up", "where to throw garbage", "smelly garbage", "waste management", "trash disposal", "garbage truck", "collection schedule", "waste collection", "trash bin", "garbage area", "dump site"],
        "tagalog": ["hindi nakolekta ang basura", "saan itatapon ang basura", "mabaho ang basura", "collection ng basura", "trash disposal", "garbage truck", "collection schedule", "waste collection", "trash bin", "garbage area"],
        "bisaya": ["wala gikuha ang basura", "aha ilabay ang basura", "baho ang basura", "pagkuha sa basura", "trash disposal", "garbage truck", "collection schedule", "waste collection", "trash bin", "garbage area", "dump site"]
    },
    "unrelated_road": {
        "english": ["road repair", "potholes", "broken road", "street lights not working", "traffic issue", "heavy traffic", "road construction", "street maintenance", "traffic jam", "road closure", "street cleaning", "road damage", "pothole repair"],
        "tagalog": ["sira ang kalsada", "may lubak", "hindi gumagana ang street light", "traffic jam", "paayos ng kalsada", "road construction", "street maintenance", "traffic jam", "road closure", "street cleaning", "road damage"],
        "bisaya": ["guba ang kalsada", "dako nga libaong", "wala nagsiga ang street light", "traffic kaayo", "paayo sa kalsada", "road construction", "street maintenance", "traffic jam", "road closure", "street cleaning", "road damage"]
    },
    "unrelated_general": {
        "english": ["where is the hospital", "pizza delivery", "how to apply for a loan", "where to buy food", "i want to eat", "stray dogs", "noise complaint", "weather update", "time inquiry", "directions", "government office", "school enrollment", "job application"],
        "tagalog": ["saan ang ospital", "peso loan", "gusto ko kumain", "may asong pagala-gala", "masyadong maingay ang kapitbahay", "saan makakabili ng pagkain", "panahon na ba", "asa ang government office", "enrollment sa school", "trabaho application"],
        "bisaya": ["aha ang ospital", "aha makapalit ug pagkaon", "gusto ko mokaon", "naay iro nga libod suroy", "saba kaayo ang silingan", "panahon na ba", "aha ang government office", "enrollment sa school", "trabaho application"]
    }
}

EMOTIONAL_MARKERS = {
    "english": ["Please", "Urgent", "Help!", "Asap", "Now", "Unacceptable", "Disappointed", "Emergency", "Immediately", "Quickly", "Hurry", "Important", "Critical", "Serious", "Attention", "Warning", "Alert"],
    "tagalog": ["Paki", "Agad", "Tulong", "Ngayon na", "Nakakainis", "Grabe", "Please lang", "Emergency", "Agahan", "Mabilis", "Dali", "Mahalaga", "Kritikal", "Serioso", "Atensyon", "Bala", "Alerto"],
    "bisaya": ["Palihug", "Dali", "Tabang", "Karon dayon", "Nakakainit sa ulo", "Yawa", "Intawon", "Emergency", "Agahan", "Mabilis", "Dali", "Mahalaga", "Kritikal", "Serioso", "Atensyon", "Bala", "Alerto"]
}

# Additional variation patterns for more realistic data
VARIATION_PATTERNS = {
    "english": {
        "prefixes": ["hey", "hi", "hello", "good morning", "good day", "excuse me", "sorry to bother"],
        "suffixes": ["please", "asap", "urgent", "help", "thanks", "thank you", "appreciate"],
        "intensifiers": ["very", "really", "extremely", "super", "totally", "completely", "absolutely"],
        "questions": ["what", "when", "where", "how", "why", "who", "which", "can", "could", "would"]
    },
    "tagalog": {
        "prefixes": ["uy", "hello", "kamusta", "magandang umaga", "excuse me", "pasensya na"],
        "suffixes": ["please", "nga", "po", "naman", "salamat", "salamat po"],
        "intensifiers": ["sobrang", "super", "talaga", "grabe", "masyado", "sobra", "lubos"],
        "questions": ["ano", "kailan", "saan", "paano", "bakit", "sino", "alin", "pwede ba", "magagawa ba"]
    },
    "bisaya": {
        "prefixes": ["uy", "hello", "kumusta", "maayong buntag", "excuse me", "pasensya na"],
        "suffixes": ["please", "nga", "po", "naman", "salamat", "salamat po"],
        "intensifiers": ["sobrang", "super", "talaga", "grabe", "masyado", "sobra", "lubos"],
        "questions": [" unsa", "kanus-a", "aha", "unsaon", "ngano", "kinsa", "diin", "pwede ba", "mahimo ba"]
    }
}

def generate_phrase(language, intent):
    templates = INTENTS[intent][language]
    base = random.choice(templates)
    patterns = VARIATION_PATTERNS[language]
    
    # Apply variations for more realistic phrases (40% chance)
    if random.random() > 0.6:
        variation_type = random.choice(['prefix', 'suffix', 'intensifier', 'question'])
        
        if variation_type == 'prefix':
            prefix = random.choice(patterns['prefixes'])
            base = f"{prefix} {base}"
        elif variation_type == 'suffix':
            suffix = random.choice(patterns['suffixes'])
            base = f"{base} {suffix}"
        elif variation_type == 'intensifier':
            intensifier = random.choice(patterns['intensifiers'])
            base = f"{intensifier} {base}"
        elif variation_type == 'question':
            question = random.choice(patterns['questions'])
            base = f"{question} {base}"
    
    # Randomly add location (50% chance)
    if random.random() > 0.5:
        loc = random.choice(BARANGAYS)
        if language == 'english':
            base = f"{base} in {loc}"
        elif language == 'tagalog':
            base = f"{base} sa {loc}"
        else: # bisaya
            base = f"{base} sa {loc}"
            
    # Randomly add emotional marker (60% chance)
    if random.random() > 0.4:
        marker = random.choice(EMOTIONAL_MARKERS[language])
        if random.random() > 0.5:
            base = f"{marker} {base}"
        else:
            base = f"{base} {marker}"
            
    # Randomly add punctuation (70% chance)
    if random.random() > 0.3:
        punc_options = ['.', '!', '!!!', '?', '...', '??', '!!!!', '']
        punc = random.choice(punc_options)
        base += punc
    
    # Randomly capitalize first letter (20% chance)
    if random.random() > 0.8:
        base = base.capitalize()
    
    return base.lower()

def main():
    print(f"Generating {ENTRIES_PER_LANGUAGE * len(LANGUAGES)} entries...")
    dataset = []
    
    for lang in LANGUAGES:
        for _ in range(ENTRIES_PER_LANGUAGE):
            intent = random.choice(list(INTENTS.keys()))
            phrase = generate_phrase(lang, intent)
            dataset.append({'text': phrase, 'intent': intent})
            
    with open(OUTPUT_FILE, 'w', newline='', encoding='utf-8') as f:
        writer = csv.DictWriter(f, fieldnames=['text', 'intent'])
        writer.writeheader()
        writer.writerows(dataset)
        
    print(f"Dataset saved to {OUTPUT_FILE}")

if __name__ == "__main__":
    main()
