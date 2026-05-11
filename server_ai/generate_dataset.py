import random

barangays = [
    "Aglayan", "Bangcud", "Barangay 1", "Barangay 2", "Barangay 3", "Barangay 4", "Barangay 5", 
    "Barangay 6", "Barangay 7", "Barangay 8", "Barangay 9", "Barangay 10", "Barangay 11", 
    "Busdi", "Cabangahan", "Caburacanan", "Can-ayan", "Capitan Angel", "Casisang", "Dalwangan", 
    "Imbayao", "Indalasa", "Kalasungay", "Kibalabag", "Kulaman", "Laguitas", "Linabo", 
    "Mabuhay", "Magsaysay", "Maligaya", "Managok", "Manay", "Mapayag", "Mapulo", "Miglamin", 
    "Patpat", "Saint Peter", "San Jose", "San Martin", "Santo Niño", "Silae", "Simaya", 
    "Sinanglanan", "Sumpong", "Violeta", "Zamboanguita", "Landing",
    "BukSU gate", "Gaisano Malaybalay", "San Isidro Cathedral", "City Hall", "Malaybalay Public Market",
    "South Elementary School", "City Proper", "Malaybalay City Jail", "Poblacion", "Fortich Street"
]

templates = {
    "no_supply": [
        "No water supply in {loc} since this morning.",
        "Walang tubig sa {loc}, kailan babalik?",
        "Way agas sa {loc} sukad pa ganina.",
        "Is there a water interruption in {loc} today?",
        "Dry taps here in {loc}, what happened?",
        "Way tubig diri sa {loc}, paki-check palihog.",
        "Zero water in {loc}, paki-update mi.",
        "Is there a scheduled interruption for the whole {loc}?",
        "No water since 5 AM here in {loc}."
    ],
    "low_pressure": [
        "Water pressure is very low in {loc}.",
        "Mahina ang agas ng tubig dito sa {loc}.",
        "Hinay kaayo ang pressure sa {loc}.",
        "Weak water flow in {loc}, cannot reach second floor.",
        "Hinay ang agas sa {loc}, paki-ayos.",
        "Low pressure issue in {loc} area.",
        "Patak-patak ra ang tubig sa {loc}.",
        "Very weak flow in the houses behind {loc}.",
        "The flow of water is so slow in {loc}."
    ],
    "report_leak": [
        "There is a big leak on the road in {loc}.",
        "May tumatagas na tubo sa kalsada sa {loc}.",
        "Nay buslot nga tubo sa dalan sa {loc}.",
        "Water is wasting from a broken pipe in {loc}.",
        "Leak reported near {loc}.",
        "Nay nag-awas nga tubig sa {loc}, paki-tan-aw.",
        "Broken main line in {loc} reported.",
        "A main pipe is leaking in front of {loc}.",
        "I found a broken pipe on the road in {loc}."
    ],
    "contaminated_water": [
        "The water is brown and dirty in {loc}.",
        "Madumi ang tubig sa {loc}, parang putik.",
        "Hugaw ang tubig sa {loc}, murag kape.",
        "Smelly and rusty water in {loc}.",
        "Amoy kalawang ang tubig sa {loc}.",
        "Lubog ug hugaw ang tubig sa {loc} human sa ulan.",
        "Murky water coming out in {loc} faucets.",
        "The water in {loc} is yellowish this afternoon.",
        "Brown water after the rain here in {loc}."
    ],
    "bill_dispute": [
        "Why is my bill in {loc} so high?",
        "Masyadong mahal ang bill ko sa {loc}.",
        "Mahal ra kaayo ang akong water bill sa {loc}.",
        "Overcharged water bill in {loc}, I want to complain.",
        "Mataas ang singil sa tubig sa {loc} ngayong buwan.",
        "Complaint about high bill in {loc} area.",
        "Incorrect reading for my account in {loc}.",
        "Why is my bill so high for my house in {loc}?"
    ],
    "broken_meter": [
        "My water meter in {loc} is broken.",
        "Sira ang metro namin sa {loc}.",
        "Guba ang water meter namo sa {loc}.",
        "The meter dial is spinning too fast in {loc}.",
        "Meter leak reported in {loc}.",
        "Stuck meter in {loc}, not moving at all.",
        "Stolen water meter in {loc} area.",
        "The water meter at our house in {loc} is stuck."
    ],
    "emergency_shutoff": [
        "Emergency! Water is gushing out near {loc}.",
        "Paki-off ang tubig sa {loc}, may nasirang tubo!",
        "Paki-patay ang main valve sa tubig sa {loc}, emergency!",
        "Water is flooding our street in {loc}!",
        "Paki-off ang tubig diri sa {loc}, nibuto ang tubo!",
        "The pipe burst in {loc} is causing a flood."
    ],
    "unrelated_electricity": [
        "No electricity in {loc}, is BUSECO aware?",
        "Walang kuryente sa {loc}, kailan babalik ang suga?",
        "Way suga sa {loc}, brownout ba?",
        "Power outage reported in {loc} village.",
        "When will the power return in {loc}?",
        "Brownout sa {loc}, paki-check sa BUSECO.",
        "Electric bill is too high in {loc}."
    ],
    "request_maintenance": [
        "How to transfer an account name for a property in {loc}?",
        "Requesting a new connection for a shop in {loc}.",
        "What are the requirements for a new water line in {loc}?",
        "Hi, how to apply for a water meter in {loc}?",
        "I want to apply for a new connection in {loc}."
    ]
}

data_lines = []

# Generate all possible combinations first to ensure diversity
for loc in barangays:
    for intent, texts in templates.items():
        for t in texts:
            data_lines.append(f'"{t.format(loc=loc)}",{intent}')

# Shuffle to mix locations and intents
random.shuffle(data_lines)

# Fill up to 1000 if needed (though the above already creates many)
while len(data_lines) < 1000:
    loc = random.choice(barangays)
    intent = random.choice(list(templates.keys()))
    t = random.choice(templates[intent])
    line = f'"{t.format(loc=loc)}",{intent}'
    if line not in data_lines:
        data_lines.append(line)

# Take first 1000
final_data = ["text,intent"] + data_lines[:1000]

with open("dataset.csv", "w", encoding="utf-8") as f:
    f.write("\n".join(final_data))

print(f"Generated {len(final_data)-1} shuffled lines for dataset.csv")
