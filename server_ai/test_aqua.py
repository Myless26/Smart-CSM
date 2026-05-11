import requests
import json
import sys

# Ensure UTF-8 output
if sys.stdout.encoding != 'utf-8':
    import io
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

# Configuration
API_URL = "http://localhost:8000/chat"
SECRET_KEY = "csm_secure_ai_access_2024"

test_queries = [
    {
        "name": "Bisaya Localization Test (Aglayan)",
        "query": "Way tubig diri sa Aglayan sukad pa hapon.",
        "expected_loc": "Aglayan",
        "lang": "bisaya"
    },
    {
        "name": "Tagalog Localization Test (Linabo)",
        "query": "Walang tubig dito sa Linabo, kailan babalik?",
        "expected_loc": "Linabo",
        "lang": "tagalog"
    },
    {
        "name": "English Localization Test (Barangay 7)",
        "query": "No water here in Barangay 7 since 8 AM.",
        "expected_loc": "Barangay 7",
        "lang": "english"
    }
]

def run_tests():
    print("="*20 + " HYPER-LOCAL TRILINGUAL TEST " + "="*20)
    for test in test_queries:
        print(f"\n[TEST] {test['name']}")
        print(f"User Query: \"{test['query']}\"")
        
        payload = {
            "user_id": "test_user_local",
            "message": test['query']
        }
        headers = {
            "X-CSM-Secret": SECRET_KEY,
            "Content-Type": "application/json"
        }
        
        try:
            response = requests.post(API_URL, json=payload, headers=headers)
            if response.status_code == 200:
                data = response.json()
                resp_text = data.get('response', 'No response field found')
                
                print(f"Aqua's Response: {resp_text}")
                
                # Check for Localization
                if test['expected_loc'] in resp_text:
                    print(f"SUCCESS: Location Detection ({test['expected_loc']}): PASSED")
                else:
                    print(f"FAILED: Location Detection ({test['expected_loc']}): FAILED (Name missing in response)")
                
                # Check for Trilingual Bridge
                staff_keywords = {
                    "english": "staff",
                    "tagalog": "admin staff",
                    "bisaya": "admin staff"
                }
                if staff_keywords[test['lang']] in resp_text.lower():
                     print(f"SUCCESS: {test['lang'].capitalize()} Bridge check: PASSED")
                else:
                     print(f"FAILED: {test['lang'].capitalize()} Bridge check: FAILED")
            else:
                print(f"Error: {response.status_code} - {response.text}")
        except Exception as e:
            print(f"Connection Failed: {e}")
    print("\n" + "="*60)

if __name__ == "__main__":
    run_tests()
