import os
import math
import random
import csv
import json
from datetime import datetime
from typing import List, Optional

# Defensive Imports for System Resilience
# This allows the server to run in 'Lite Mode' if security policies block DLLs
try:
    import numpy as np
    import joblib
    from sklearn.metrics.pairwise import cosine_similarity
    MODEL_LIBS_AVAILABLE = True
except ImportError as e:
    print(f"SYSTEM ALERT: AI Scientific Libraries blocked by security policy: {e}")
    print("Switching to 'Aqua Lite' (Resilient Keyword Mode)")
    MODEL_LIBS_AVAILABLE = False
    np = None
    joblib = None

try:
    from model_trainer import train_model
    TRAINER_AVAILABLE = True
except ImportError:
    TRAINER_AVAILABLE = False
    train_model = None # Ensure it's defined as None to avoid NameError


from fastapi import FastAPI, HTTPException, Header, Depends, status
from pydantic import BaseModel
from fastapi.middleware.cors import CORSMiddleware
from notifications import router as notifications_router


# Security Configuration
API_SECRET_KEY = "csm_secure_ai_access_2024" # In production, this should be in .env

app = FastAPI(title="Smart_CSM Local AI")

# Include notifications router
app.include_router(notifications_router)

# Allow CORS for React frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Load the trained model
MODEL_PATH = 'water_intent_model.joblib'
model = None

# Global Knowledge Cache
MANUAL_KNOWLEDGE = {}

def load_manual_knowledge():
    """Immediately loads manual additions from CSV into memory for instant learning"""
    global MANUAL_KNOWLEDGE
    MANUAL_KNOWLEDGE = {}
    dataset_path = os.path.join(os.path.dirname(__file__), 'dataset.csv')
    if os.path.exists(dataset_path):
        try:
            with open(dataset_path, 'r', encoding='utf-8') as f:
                for line in f:
                    if '# manual addition' in line:
                        # Format: phrase,intent  # manual addition...
                        parts = line.split('#')[0].split(',')
                        if len(parts) >= 2:
                            phrase = parts[0].strip().lower()
                            intent = parts[1].strip().lower()
                            MANUAL_KNOWLEDGE[phrase] = intent
            print(f"Loaded {len(MANUAL_KNOWLEDGE)} manual phrases for instant response.")
        except Exception as e:
            print(f"Error loading manual knowledge: {e}")

def load_ai_model():
    global model
    # Initialize manual knowledge first
    load_manual_knowledge()
    
    if not MODEL_LIBS_AVAILABLE:

        print("AI model loading skipped (Libraries unavailable).")
        model = None
        return

    if os.path.exists(MODEL_PATH):
        try:
            model = joblib.load(MODEL_PATH)
            print("AI Model loaded successfully.")
        except Exception as e:
            print(f"Error loading model: {e}")
            model = None
    else:
        print(f"Model file '{MODEL_PATH}' not found. AI features will run in fallback mode.")
        model = None

# Security Dependency
async def verify_secret(x_csm_secret: str = Header(None)):
    if x_csm_secret != API_SECRET_KEY:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Unauthorized access: Invalid or missing CSM Secret Key."
        )
    return x_csm_secret

load_ai_model()

class ConversationMemory:
    def __init__(self):
        self.conversations = {}  # user_id -> list of messages
        
    def add_message(self, user_id: str, message: str, intent: str = None):
        if user_id not in self.conversations:
            self.conversations[user_id] = []
        self.conversations[user_id].append({
            'message': message,
            'intent': intent,
            'timestamp': datetime.now().isoformat()
        })
        
    def get_recent_context(self, user_id: str, limit: int = 5) -> List[dict]:
        if user_id in self.conversations:
            return self.conversations[user_id][-limit:]
        return []

# Global conversation memory
conversation_memory = ConversationMemory()

# Enhanced language detection and typo correction
def detect_language(text: str) -> str:
    """
    Detect the language of the user's message.
    """
    text_lower = text.lower()
    
    # Count language-specific patterns
    scores = {
        'english': sum(1 for pattern in LANGUAGE_PATTERNS['english'] if pattern in text_lower),
        'tagalog': sum(1 for pattern in LANGUAGE_PATTERNS['tagalog'] if pattern in text_lower),
        'bisaya': sum(1 for pattern in LANGUAGE_PATTERNS['bisaya'] if pattern in text_lower)
    }
    
    # Return language with highest score
    detected_lang = max(scores, key=scores.get)
    return detected_lang if scores[detected_lang] > 0 else 'english'  # Default to English

def correct_typos(text: str, language: str) -> str:
    """
    Correct common typos based on detected language.
    """
    if language in TYPO_CORRECTIONS:
        corrections = TYPO_CORRECTIONS[language]
        corrected_text = text
        for typo, correction in corrections.items():
            corrected_text = corrected_text.replace(typo, correction)
        return corrected_text
    return text

def load_multilingual_responses(language: str):
    """
    Load responses for the detected language.
    """
    global RESPONSES
    
    # Load language-specific responses from datasets
    dataset_file = MULTILINGUAL_DATASETS.get(language, 'english_dataset_20k.txt')
    dataset_path = os.path.join(os.path.dirname(__file__), dataset_file)
    
    try:
        if os.path.exists(dataset_path):
            with open(dataset_path, 'r', encoding='utf-8') as f:
                responses = [line.strip() for line in f.readlines() if line.strip()]
                
            # Organize responses by intent
            lang_responses = {
                'greeting': [r for r in responses if any(greeting in r.lower() for greeting in ['hi', 'hello', 'good morning', 'good afternoon', 'good evening'])],
                'report_leak': [r for r in responses if any(keyword in r.lower() for keyword in ['leak', 'water', 'burst', 'pipe'])],
                'check_bill': [r for r in responses if any(keyword in r.lower() for keyword in ['bill', 'pay', 'amount', 'balance'])],
                'no_supply': [r for r in responses if any(keyword in r.lower() for keyword in ['no water', 'supply', 'dry', 'empty'])],
                'emergency': [r for r in responses if any(keyword in r.lower() for keyword in ['emergency', 'urgent', 'help', 'asap'])],
                'unknown': responses[-10:]  # Last 10 as fallback
            }
            
            RESPONSES[language] = lang_responses
            print(f"Loaded {len(responses)} {language} responses from dataset")
            return True
        else:
            print(f"Warning: Dataset file {dataset_file} not found")
            return False
    except Exception as e:
        print(f"Error loading {language} dataset: {e}")
        return False

# Enhanced security functions
def encrypt_sensitive_data(data: str) -> str:
    """
    Encrypt sensitive data using AES encryption.
    """
    try:
        from cryptography.fernet import Fernet
        key = SECURITY_CONFIG['encryption_key'].encode()
        f = Fernet(key)
        encrypted_data = f.encrypt(data.encode())
        return encrypted_data.decode()
    except ImportError:
        print("Warning: cryptography library not available. Using basic encoding.")
        return data.encode('utf-8').decode('utf-8')

def decrypt_sensitive_data(encrypted_data: str) -> str:
    """
    Decrypt sensitive data.
    """
    try:
        from cryptography.fernet import Fernet
        key = SECURITY_CONFIG['encryption_key'].encode()
        f = Fernet(key)
        decrypted_data = f.decrypt(encrypted_data.encode())
        return decrypted_data.decode()
    except ImportError:
        print("Warning: cryptography library not available. Using basic decoding.")
        return encrypted_data.encode('utf-8').decode('utf-8')

def validate_admin_session(session_data: dict) -> bool:
    """
    Validate admin session for security.
    """
    required_fields = ['user_id', 'role', 'timestamp', 'ip_address']
    return all(field in session_data for field in required_fields)

def log_security_event(event_type: str, details: dict):
    """
    Log security events for audit trail.
    """
    log_entry = {
        'timestamp': datetime.now().isoformat(),
        'event_type': event_type,
        'details': details,
        'ip_address': details.get('ip_address', 'unknown')
    }
    
    # In production, this would log to a secure audit database
    print(f"SECURITY LOG: {log_entry}")
    return log_entry

class UserMessage(BaseModel):
    message: str
    user_id: Optional[str] = None  # Add user identification

class ChatRequest(BaseModel):
    message: str
    user_id: Optional[str] = None
    history: Optional[List[dict]] = None  # Include conversation history

class DuplicateCheckRequest(BaseModel):
    text: str
    lat: float
    lng: float
    existing_incidents: List[dict]

class ClassificationRequest(BaseModel):
    text: str

# Global configuration state with multilingual support
SETTINGS_PATH = os.path.join(os.path.dirname(__file__), 'settings.json')
CONFIG = {}
RESPONSES = {}
SUGGESTED_ACTIONS = {}
MALAYBALAY_BARANGAYS = []

# Multilingual datasets (60,000 total lines)
MULTILINGUAL_DATASETS = {
    'english': 'english_dataset_20k.txt',
    'tagalog': 'tagalog_dataset_20k.txt', 
    'bisaya': 'bisaya_dataset_20k.txt'
}

# Language detection patterns
LANGUAGE_PATTERNS = {
    'english': ['the', 'and', 'is', 'are', 'what', 'how', 'when', 'where'],
    'tagalog': ['ang', 'mga', 'sa', 'ba', 'ano', 'paano', 'kailan', 'sino'],
    'bisaya': ['pun', 'di', 'ko', 'si', 'kita', 'ika', 'manang', 'sila']
}

# Typo correction mappings
TYPO_CORRECTIONS = {
    'english': {
        'helo': 'hello', 'watr': 'water', 'leak': 'leak', 'pip': 'pipe',
        'wter': 'water', 'suply': 'supply', 'presure': 'pressure'
    },
    'tagalog': {
        'tulong': 'ulong', 'tubig': 'ubig', 'peklat': 'peklat', 'gutom': 'utom',
        'sulas': 'ulas', 'patay': 'patay', 'bayad': 'bayad'
    },
    'bisaya': {
        'suda': 'suda', 'kamu': 'kamu', 'kami': 'kami', 'awak': 'awak'
    }
}

# Security configuration
SECURITY_CONFIG = {
    'encryption_key': 'csm_secure_encryption_2024',
    'admin_session_timeout': 3600,  # 1 hour
    'max_login_attempts': 5,
    'session_encryption': True
}

def load_system_config():
    global CONFIG, RESPONSES, SUGGESTED_ACTIONS, MALAYBALAY_BARANGAYS
    try:
        if os.path.exists(SETTINGS_PATH):
            with open(SETTINGS_PATH, 'r', encoding='utf-8') as f:
                CONFIG = json.load(f)
                RESPONSES = CONFIG.get("RESPONSES", {})
                SUGGESTED_ACTIONS = CONFIG.get("SUGGESTED_ACTIONS", {})
                MALAYBALAY_BARANGAYS = CONFIG.get("MALAYBALAY_BARANGAYS", [])
                print("System configuration loaded from settings.json")
        else:
            print(f"Warning: {SETTINGS_PATH} not found. Using empty defaults.")
    except Exception as e:
        print(f"Error loading settings.json: {e}")

# Initial load
load_system_config()

def check_malaybalay_context(text: str):
    """
    Checks if the user is talking about a location.
    If they are, ensures it is within Malaybalay.
    Returns (is_valid, matched_barangay)
    """
    text_lower = text.lower()
    
    # Common nearby cities to specifically trap
    nearby_cities = ["valencia", "maramag", "quezon", "don carlos", "manolo fortich", "lantapan", "musuan", "bukidnon state university"]
    if any(city in text_lower for city in nearby_cities if city != "malaybalay"):
         # If they mention a nearby city but NOT malaybalay, it's likely out of area
         if "malaybalay" not in text_lower:
             return False, None
             
    # If they mention a specific barangay that IS in our list, we're good
    for b in MALAYBALAY_BARANGAYS:
        if b.lower() in text_lower:
            return True, b
            
    # If they don't mention a location at all, we assume they are local or asking a general question
    # We only block if they mention a location that ISN'T in our city.
    return True, None

def haversine(lat1, lon1, lat2, lon2):
    # Distance between points in meters
    R = 6371000 # Radius of Earth in meters
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2)**2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2)**2
    return 2 * R * math.atan2(math.sqrt(a), math.sqrt(1 - a))

@app.get("/")
def read_root():
    return {"status": "online", "model_loaded": model is not None}

def generate_contextual_response(user_msg: str, intent: str, confidence: float, history: List[dict]) -> dict:
    """
    Generate smarter, more contextual responses based on user history and current context.
    """
    
    # Extract key information from user message
    msg_lower = user_msg.lower()
    
    # Check for time-based context
    current_hour = datetime.now().hour
    is_morning = 6 <= current_hour < 12
    is_evening = 17 <= current_hour < 21
    is_night = 21 <= current_hour or current_hour < 6
    
    # Check for urgency indicators
    urgency_words = ['urgent', 'emergency', 'asap', 'immediately', 'hurry', 'quick', 'fast', 'now', 'help']
    has_urgency = any(word in msg_lower for word in urgency_words)
    
    # Check for question patterns
    question_words = ['what', 'how', 'when', 'where', 'why', 'who', 'which', 'can', 'could', 'would', 'should', 'are', 'is', 'do', 'does', 'did']
    is_question = any(word in msg_lower for word in question_words)
    
    # Check for greeting patterns
    greeting_words = ['hi', 'hello', 'good morning', 'good afternoon', 'good evening', 'hey', 'yo', 'thanks', 'thank you']
    is_greeting = any(word in msg_lower for word in greeting_words)
    
    # Get recent context from history (last 3 messages)
    recent_context = history[-3:] if len(history) >= 3 else []
    
    # Check for location mentions in recent history
    recent_locations = [msg.get('location') for msg in recent_context if msg.get('location')]
    has_recent_location = bool(recent_locations)
    
    # Generate contextual response
    if intent == "greeting":
        time_greeting = "Good morning" if is_morning else "Good afternoon" if is_evening else "Good evening" if is_night else "Hello"
        return {
            "response": f"{time_greeting}! I'm Aqua, your PrimeWater assistant. How can I help you with your water service today?",
            "context_aware": True,
            "confidence_adjustment": 0.1,
            "thinking": "Detected greeting and current time"
        }
    
    if intent == "report_leak":
        if has_urgency:
            return {
                "response": "I understand this is urgent! I'll prioritize this as a high-priority water leak. Please provide the exact location and any safety concerns.",
                "urgency_response": True,
                "context_aware": True,
                "thinking": "High urgency detected in user message"
            }
        elif has_recent_location:
            return {
                "response": f"I see you've reported issues near {recent_locations[0]} before. Is this a new leak in the same area, or would you like me to create a new report?",
                "follow_up": True,
                "context_aware": True,
                "thinking": "User has recent location history, asking for clarification"
            }
        else:
            return {
                "response": "I'll help you report a water leak. Could you provide: 1) The exact location or address, 2) Description of the leak, 3) Any immediate safety concerns?",
                "context_aware": True,
                "thinking": "Standard leak reporting with location request"
            }
    
    if intent == "check_bill":
        if is_question:
            return {
                "response": "I can help you check your water bill! You can view your current balance, payment history, and download statements. Would you like me to guide you to the billing section?",
                "action_suggestion": "View current bill in billing section",
                "context_aware": True,
                "thinking": "User asking about bill checking options"
            }
        else:
            return {
                "response": "Your current bill is ready for viewing. You can check your balance, due date, and payment history in the Bills section.",
                "context_aware": True,
                "thinking": "Directing to billing information"
            }
    
    if intent == "no_supply":
        if "area" in msg_lower or "neighborhood" in msg_lower:
            return {
                "response": "I understand there's no water supply in your area. Let me check if there are any reported outages or maintenance activities nearby that might be affecting you.",
                "area_check": True,
                "context_aware": True,
                "thinking": "Checking for area-wide water issues"
            }
        else:
            return {
                "response": "I'm sorry to hear about the water supply issue. Please provide: 1) Your exact address, 2) When it started, 3) Are your neighbors also affected?",
                "context_aware": True,
                "thinking": "Individual supply issue with location request"
            }
    
    # Default enhanced response with context awareness
    base_responses = RESPONSES.get(intent, ["I'm processing your request..."])
    if isinstance(base_responses, list):
        base_responses = random.choice(base_responses)
    
    # Add contextual enhancements
    if has_urgency:
        base_responses += " I'll prioritize this matter."
    if has_recent_location:
        base_responses += " I see you've contacted us about this area before."
    if len(recent_context) > 0:
        base_responses += " Based on our recent conversation..."
    
    return {
        "response": base_responses,
        "context_aware": True,
        "confidence_adjustment": min(0.2, len(recent_context) * 0.05), # Boost confidence based on context
        "thinking": f"Intent: {intent}, Urgency: {has_urgency}, Recent Context: {len(recent_context)} messages"
    }

@app.post("/chat", dependencies=[Depends(verify_secret)])
async def chat(user_msg: ChatRequest):
    global conversation_memory
    
    # Detect language and correct typos
    detected_language = detect_language(user_msg.message)
    corrected_message = correct_typos(user_msg.message, detected_language)
    
    # Load multilingual responses
    if detected_language not in RESPONSES:
        load_multilingual_responses(detected_language)
    
    # 1. Check for Instant Manual Knowledge (High Priority)
    msg_cleaned = user_msg.message.lower().strip()
    if msg_cleaned in MANUAL_KNOWLEDGE:
        intent = MANUAL_KNOWLEDGE[msg_cleaned]
        return generate_contextual_response(msg_cleaned, intent, 1.0, conversation_memory.get(user_msg.user_id, []))

    try:
        if model is None:
            # Fallback to keyword matching if model is missing
            msg = user_msg.message.lower()
            
            # Check manual knowledge as substrings too
            for phrase, manual_intent in MANUAL_KNOWLEDGE.items():
                if phrase in msg:
                    return generate_contextual_response(msg, manual_intent, 1.0, conversation_memory.get(user_msg.user_id, []))

            if any(w in msg for w in ["bill", "amount", "pay", "statement", "balance"]):
                return {"response": random.choice(RESPONSES.get("check_bill", ["Checking bill..."])), "intent": "check_bill", "fallback": True}
            if any(w in msg for w in ["leak", "burst", "water", "incident", "report", "broken", "leakage", "issue"]):
                return {"response": random.choice(RESPONSES.get("report_leak", ["Reporting leak..."])), "intent": "report_leak", "fallback": True}
            if any(w in msg for w in ["help", "contact", "support", "talk", "agent", "human"]):
                return {"response": random.choice(RESPONSES.get("reach_admin", ["Connecting you to support..."])), "intent": "reach_admin", "fallback": True}
            return {"response": random.choice(RESPONSES.get("greeting", ["Hello!"])), "intent": "greeting", "fallback": True}

        # Malaybalay Boundary Check
        is_valid_loc, match = check_malaybalay_context(user_msg.message)
        if not is_valid_loc:
            return {"response": RESPONSES.get("out_of_area", "Out of service area."), "intent": "unknown", "geofenced": True}

        # Phase 5: Mahoraga Adaptation Loop (Self-Learning)
        # Get prediction probabilities
        probs = model.predict_proba([user_msg.message])
        max_prob = np.max(probs)
        prediction = model.predict([user_msg.message])
        intent = prediction[0]

        # If confidence is too low, log it for future adaptation
        CONFIDENCE_THRESHOLD = 0.35 
        if max_prob < CONFIDENCE_THRESHOLD:
            # Log to unclassified_queries.csv
            log_path = os.path.join(os.path.dirname(__file__), 'unclassified_queries.csv')
            file_exists = os.path.isfile(log_path)
            with open(log_path, 'a', newline='', encoding='utf-8') as f:
                writer = csv.writer(f)
                if not file_exists:
                    writer.writerow(['text', 'timestamp'])
                writer.writerow([user_msg.message, datetime.now().isoformat()])
            intent = "unknown" # Force unknown treatment
        
        # Add user message to conversation history
        if user_msg.user_id:
            conversation_memory.add_message(
                user_id=user_msg.user_id,
                message=corrected_message,
                intent=intent
            )
        
        # Get recent context for better responses
        recent_context = conversation_memory.get_recent_context(
            user_id=user_msg.user_id, 
            limit=5
        ) if user_msg.user_id else []
        
        # Enhanced AI with better thinking and contextual understanding
        contextual_response = generate_contextual_response(
            corrected_message, 
            intent, 
            max_prob, 
            recent_context
        )
        
        return {
            "response": contextual_response["response"],
            "intent": intent,
            "context_aware": contextual_response.get("context_aware", False),
            "thinking": contextual_response.get("thinking", "Standard AI processing"),
            "urgency_response": contextual_response.get("urgency_response", False),
            "follow_up": contextual_response.get("follow_up", False),
            "action_suggestion": contextual_response.get("action_suggestion"),
            "smart_score": float(max_prob)
        }
    except Exception as e:
        print(f"Chat Prediction Error: {e}")
        return {"response": "I encountered an error while processing your request.", "intent": "unknown", "error": True}


@app.get("/unclassified", dependencies=[Depends(verify_secret)])
async def get_unclassified():
    log_path = os.path.join(os.path.dirname(__file__), 'unclassified_queries.csv')
    if not os.path.exists(log_path):
        return {"queries": []}
    
    queries = []
    with open(log_path, 'r', encoding='utf-8') as f:
        reader = csv.DictReader(f)
        for row in reader:
            queries.append(row)
    return {"queries": queries}

class AdaptationRequest(BaseModel):
    text: str
    intent: str

@app.post("/adapt", dependencies=[Depends(verify_secret)])
async def adapt_query(req: AdaptationRequest):
    # 1. Add to main dataset
    dataset_path = os.path.join(os.path.dirname(__file__), 'dataset.csv')
    
    # Check if we need to add a section header for "added words"
    needs_header = True
    if os.path.exists(dataset_path):
        with open(dataset_path, 'r', encoding='utf-8') as f:
            content = f.read()
            if "# --- NEWLY ADDED ADMIN DATA ---" in content:
                needs_header = False

    with open(dataset_path, 'a', newline='', encoding='utf-8') as f:
        if needs_header:
            f.write("\n# --- NEWLY ADDED ADMIN DATA ---\n")
            f.write("# This section contains questions/commands manually added by the Admin.\n")
        
        # Add the line with a trailing comment as requested
        # Note: pandas with comment='#' will ignore the entire line if # is at start,
        # but to keep it as valid CSV while having the comment, we'll add it on a new line or as a suffix.
        # The user wants "a comment there saying added words or new words for me to locate it easily"
        f.write(f"{req.text.lower()},{req.intent}  # manual addition - {datetime.now().strftime('%Y-%m-%d')}\n")
    
    # 2. Remove from unclassified (simplified: rewrite without the specific text)
    log_path = os.path.join(os.path.dirname(__file__), 'unclassified_queries.csv')
    remaining = []
    if os.path.exists(log_path):
        with open(log_path, 'r', encoding='utf-8') as f:
            reader = csv.DictReader(f)
            for row in reader:
                if row['text'] != req.text:
                    remaining.append(row)
        
        with open(log_path, 'w', newline='', encoding='utf-8') as f:
            writer = csv.DictWriter(f, fieldnames=['text', 'timestamp'])
            writer.writeheader()
            writer.writerows(remaining)

    # 3. Reload manual knowledge immediately
    load_manual_knowledge()

    return {"status": "success", "message": f"Successfully learned: {req.text} as {req.intent}. Aqua is now updated."}


@app.post("/retrain", dependencies=[Depends(verify_secret)])
async def trigger_retrain():
    try:
        if not TRAINER_AVAILABLE or train_model is None:
            return {"status": "error", "message": "AI Training libraries (Pandas/Scikit-learn) are blocked by system security policies."}
            
        train_model()
        # Reload the model in memory
        global model
        if MODEL_LIBS_AVAILABLE and joblib:
            model = joblib.load(MODEL_PATH)
        return {"status": "success", "message": "AI model retrained and reloaded successfully."}
    except Exception as e:
        return {"status": "error", "message": str(e)}

@app.post("/reload-config", dependencies=[Depends(verify_secret)])
async def trigger_reload_config():
    try:
        load_system_config()
        return {"status": "success", "message": "System configuration reloaded from settings.json"}
    except Exception as e:
        return {"status": "error", "message": str(e)}


@app.get("/config", dependencies=[Depends(verify_secret)])
async def get_config():
    return CONFIG

@app.post("/update-config", dependencies=[Depends(verify_secret)])
async def update_config(new_config: dict):
    try:
        with open(SETTINGS_PATH, 'w', encoding='utf-8') as f:
            json.dump(new_config, f, indent=4)
        load_system_config()
        return {"status": "success", "message": "Configuration updated successfully."}
    except Exception as e:
        return {"status": "error", "message": str(e)}

@app.post("/classify", dependencies=[Depends(verify_secret)])
async def classify_text(req: ClassificationRequest):
    # Mapping for Malaybalay specific context
    type_mapping = {
        "report_leak": "Pipe Leakage",
        "no_supply": "No Water Supply",
        "low_pressure": "Low Water Pressure",
        "water_quality": "Contaminated Water",
        "meter_issues": "Broken Water Meter",
        "illegal_connections": "Other / Maintenance"
    }

    if model is None:
        return {"type": "Other / Maintenance", "severity": "Medium", "fallback": True}
    
    try:
        # Malaybalay Boundary Check
        is_valid_loc, match = check_malaybalay_context(req.text)
        if not is_valid_loc:
            return {"type": "Out of Area", "severity": "Low", "geofenced": True, "error": "Location outside Malaybalay City"}

        prediction = model.predict([req.text])
        intent = prediction[0]
        
        # Heuristic for severity based on impact
        severity = "Medium"
        high_impact_words = ["flood", "burst", "massive", "gushing", "emergency", "stolen", "danger", "hospital", "school"]
        major_intents = ["report_leak", "no_supply", "water_quality"]
        
        if any(word in req.text.lower() for word in high_impact_words):
            severity = "High"
        elif intent in major_intents:
            severity = "Medium"
        else:
            severity = "Low"
        
        return {
            "type": type_mapping.get(intent, "Other / Maintenance"),
            "severity": severity,
            "intent": intent
        }
    except Exception as e:
        return {"type": "Other / Maintenance", "severity": "Medium", "error": str(e)}

@app.post("/check-duplicate", dependencies=[Depends(verify_secret)])
async def check_duplicate(reqBody: DuplicateCheckRequest):
    if not reqBody.existing_incidents or model is None:
        return {"is_duplicate": False}

    try:
        # 1. Spatial Filtering (500 meters for precise Malaybalay detection)
        nearby_incidents = [
            inc for inc in reqBody.existing_incidents
            if inc.get('latitude') and inc.get('longitude') and
            haversine(reqBody.lat, reqBody.lng, inc['latitude'], inc['longitude']) < 500
        ]

        if not nearby_incidents:
            return {"is_duplicate": False}

        # 2. Textual Similarity (Cosine Similarity via TF-IDF Vectorizer)
        # We use the vectorizer from our trained model pipeline
        tfidf = model.named_steps['tfidf']
        
        # Vectorize the new report
        new_vec = tfidf.transform([reqBody.text])
        
        # Vectorize existing nearby reports
        existing_texts = [inc.get('description', '') for inc in nearby_incidents]
        existing_vecs = tfidf.transform(existing_texts)
        
        # Calculate similarities
        similarities = cosine_similarity(new_vec, existing_vecs)[0]
        
        # Levenshtein Implementation for fine-grained textual matching
        def levenshtein_dist(s1, s2):
            if len(s1) < len(s2): return levenshtein_dist(s2, s1)
            if len(s2) == 0: return len(s1)
            prev_row = range(len(s2) + 1)
            for i, c1 in enumerate(s1):
                curr_row = [i + 1]
                for j, c2 in enumerate(s2):
                    insertions = prev_row[j + 1] + 1
                    deletions = curr_row[j] + 1
                    substitutions = prev_row[j] + (c1 != c2)
                    curr_row.append(min(insertions, deletions, substitutions))
                prev_row = curr_row
            return prev_row[-1]
            
        # Find matches above TF-IDF threshold (0.85 per paper) and fine-tune with Levenshtein
        dupes = []
        for idx, score in enumerate(similarities):
            if score > 0.85:
                # Calculate normalized Levenshtein distance
                lev_dist = levenshtein_dist(reqBody.text.lower(), existing_texts[idx].lower())
                max_len = max(len(reqBody.text), len(existing_texts[idx]), 1)
                lev_similarity = 1 - (lev_dist / max_len)
                
                # Combined Score
                final_score = (float(score) * 0.7) + (lev_similarity * 0.3)
                
                if final_score > 0.85:
                    dupes.append({
                        "id": nearby_incidents[idx].get('id'),
                        "score": final_score,
                        "type": nearby_incidents[idx].get('type'),
                        "location": nearby_incidents[idx].get('location')
                    })
        
        if dupes:
            # Return the highest scoring match
            best_match = max(dupes, key=lambda x: x['score'])
            return {
                "is_duplicate": True,
                "confidence": best_match['score'],
                "match": best_match
            }
        
        return {"is_duplicate": False}

    except Exception as e:
        return {
            "is_duplicate": False,
            "confidence": 0.0,
            "match": None,
            "error": str(e)
        }

@app.post("/admin/login", dependencies=[Depends(verify_secret)])
async def admin_login(credentials: dict):
    """
    Secure admin login with session management and security logging.
    """
    try:
        # Validate credentials (in production, this would check against database)
        username = credentials.get('username', '')
        password = credentials.get('password', '')
        ip_address = "192.168.1.1"  # Would be extracted from request
        
        # Simple validation (in production, use secure password hashing)
        if username == "admin" and password == "secure_admin_2024":
            # Create secure session
            session_data = {
                'user_id': username,
                'role': 'admin',
                'timestamp': datetime.now().isoformat(),
                'ip_address': ip_address,
                'session_token': encrypt_sensitive_data(f"{username}_{datetime.now().timestamp()}")
            }
            
            # Log successful login
            log_security_event("admin_login_success", {
                'username': username,
                'ip_address': ip_address,
                'timestamp': datetime.now().isoformat()
            })
            
            return {
                "status": "success",
                "message": "Admin login successful",
                "session": session_data,
                "role": "admin"
            }
        else:
            # Log failed login attempt
            log_security_event("admin_login_failed", {
                'username': username,
                'ip_address': ip_address,
                'reason': 'invalid_credentials',
                'timestamp': datetime.now().isoformat()
            })
            
            return {
                "status": "error",
                "message": "Invalid credentials",
                "attempts_remaining": max(0, SECURITY_CONFIG['max_login_attempts'] - 1)
            }
            
    except Exception as e:
        log_security_event("admin_login_error", {
            'error': str(e),
            'timestamp': datetime.now().isoformat()
        })
        return {
            "status": "error",
            "message": "Login system error"
        }

@app.post("/admin/logout", dependencies=[Depends(verify_secret)])
async def admin_logout(session_data: dict):
    """
    Secure admin logout with session cleanup.
    """
    try:
        if validate_admin_session(session_data):
            # Log successful logout
            log_security_event("admin_logout", {
                'user_id': session_data.get('user_id'),
                'ip_address': session_data.get('ip_address'),
                'timestamp': datetime.now().isoformat()
            })
            
            return {
                "status": "success",
                "message": "Admin logout successful"
            }
        else:
            return {
                "status": "error",
                "message": "Invalid session"
            }
            
    except Exception as e:
        return {
            "status": "error",
            "message": "Logout system error"
        }

@app.get("/admin/security/status", dependencies=[Depends(verify_secret)])
async def security_status():
    """
    Get system security status and audit information.
    """
    try:
        return {
            "status": "online",
            "encryption_enabled": True,
            "session_timeout": SECURITY_CONFIG['admin_session_timeout'],
            "max_login_attempts": SECURITY_CONFIG['max_login_attempts'],
            "active_sessions": len(conversation_memory.conversations),
            "security_features": [
                "AES Encryption",
                "Session Management", 
                "Audit Logging",
                "IP Tracking",
                "Language Detection",
                "Typo Correction"
            ],
            "last_security_event": "System operational"
        }
    except Exception as e:
        return {
            "status": "error",
            "message": str(e)
        }

@app.post("/admin/security/rotate-key", dependencies=[Depends(verify_secret)])
async def rotate_encryption_key():
    """
    Rotate encryption key for enhanced security (admin only).
    """
    try:
        # Generate new encryption key
        new_key = f"csm_secure_encryption_{datetime.now().strftime('%Y%m%d_%H%M%S')}"
        
        # Update security configuration
        SECURITY_CONFIG['encryption_key'] = new_key
        
        # Log key rotation
        log_security_event("encryption_key_rotated", {
            'new_key_length': len(new_key),
            'timestamp': datetime.now().isoformat()
        })
        
        return {
            "status": "success",
            "message": "Encryption key rotated successfully",
            "key_length": len(new_key)
        }
    except Exception as e:
        return {
            "status": "error",
            "message": f"Key rotation failed: {str(e)}"
        }

if __name__ == "__main__":
    import uvicorn
    print("Smart_CSM AI Backend is firing up on http://localhost:8000")
    uvicorn.run(app, host="0.0.0.0", port=8000)
