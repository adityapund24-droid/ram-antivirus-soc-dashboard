#!/usr/bin/env python3
"""
Quick connectivity test for the Testing Dashboard backend.
Run: python test_connection.py <wazuh_password>

Example: python test_connection.py MyActualPassword123
"""
import sys
import httpx

WAZUH_URL = "https://192.168.0.104:55000"
USERNAME = "admin"

def test_wazuh(password: str):
    print(f"\n{'='*50}")
    print(f"Testing Wazuh API connection")
    print(f"URL: {WAZUH_URL}")
    print(f"User: {USERNAME}")
    print(f"Password: {'*' * len(password)}")
    print('='*50)

    try:
        r = httpx.post(
            f"{WAZUH_URL}/security/user/authenticate",
            auth=(USERNAME, password),
            verify=False,
            timeout=15,
        )
        print(f"\n[AUTH] Status: {r.status_code}")
        if r.status_code == 200:
            token = r.json().get("data", {}).get("token", "")
            print(f"[AUTH] ✅ SUCCESS - Token: {token[:40]}...")

            # Test agents endpoint
            headers = {"Authorization": f"Bearer {token}"}
            r2 = httpx.get(f"{WAZUH_URL}/agents", headers=headers, verify=False, timeout=15)
            print(f"\n[AGENTS] Status: {r2.status_code}")
            if r2.status_code == 200:
                data = r2.json()
                total = data.get("data", {}).get("total_affected_items", 0)
                print(f"[AGENTS] ✅ {total} agent(s) found")
            else:
                print(f"[AGENTS] ❌ {r2.text[:200]}")
        else:
            print(f"[AUTH] ❌ FAILED: {r.text[:300]}")
            print("\n💡 Hint: Check the password in backend/.env")
    except Exception as e:
        print(f"[ERROR] Connection failed: {e}")

if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: python test_connection.py <wazuh_password>")
        sys.exit(1)
    test_wazuh(sys.argv[1])
