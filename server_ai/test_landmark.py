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

test_query = {
    "name": "Landmark Bisaya Test (Gaisano)",
    "query": "Nay dako nga leak duol sa Gaisano Malaybalay, paki-ayo.",
    "expected_loc": "Gaisano"
}

def run_test():
    print("="*20 + " LANDMARK MASTER TEST " + "="*20)
    print(f"User Query: \"{test_query['query']}\"")
    
    payload = {
        "user_id": "test_user_landmark",
        "message": test_query['query']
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
            
            # Check for Landmark Localization
            if test_query['expected_loc'] in resp_text:
                print(f"SUCCESS: Landmark Detection ({test_query['expected_loc']}): PASSED")
            else:
                print(f"FAILED: Landmark Detection ({test_query['expected_loc']}): FAILED")
                
            # Check for Trilingual Bridge
            if "admin staff" in resp_text.lower():
                 print(f"SUCCESS: Bisaya Bridge check: PASSED")
            else:
                 print(f"FAILED: Bisaya Bridge check: FAILED")
        else:
            print(f"Error: {response.status_code} - {response.text}")
    except Exception as e:
        print(f"Connection Failed: {e}")
    print("\n" + "="*60)

if __name__ == "__main__":
    run_test()
