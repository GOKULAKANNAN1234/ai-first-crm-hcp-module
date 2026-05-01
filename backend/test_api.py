import urllib.request
import json

req = urllib.request.Request(
    'http://127.0.0.1:8000/api/interactions/process-chat',
    data=json.dumps({
        'message': 'I had a meeting with Dr. Smith about diabetes treatment options.',
        'conversation_history': []
    }).encode(),
    headers={'Content-Type': 'application/json'}
)

try:
    resp = urllib.request.urlopen(req)
    print("SUCCESS:", resp.read().decode())
except Exception as e:
    if hasattr(e, 'read'):
        print("ERROR:", e.read().decode())
    else:
        print("ERROR:", str(e))
