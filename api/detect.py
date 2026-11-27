from http.server import BaseHTTPRequestHandler
import json
import random

class handler(BaseHTTPRequestHandler):
    """Vercel Serverless Function untuk simulasi deteksi sampah."""

    def do_GET(self):
        self.send_response(200)
        self.send_header('Content-type', 'application/json')
        self.send_header('Access-Control-Allow-Origin', '*')
        self.end_headers()
        
        # Simulasi kalkulasi deteksi
        num_organic = random.randint(2, 6)
        num_inorganic = random.randint(2, 7)
        organic_pct = round(random.uniform(10.0, 38.0), 1)
        inorganic_pct = round(random.uniform(12.0, 42.0), 1)
        total_pct = round(min(98.0, organic_pct + inorganic_pct), 1)
        
        status = "NORMAL"
        if total_pct >= 70.0:
            status = "BAHAYA"
        elif total_pct >= 30.0:
            status = "WASPADA"

        response = {
            "status": status,
            "organic_percentage": organic_pct,
            "inorganic_percentage": inorganic_pct,
            "total_percentage": total_pct,
            "organic_count": num_organic,
            "inorganic_count": num_inorganic,
            "message": "Deteksi sukses (Vercel Serverless)"
        }
        self.wfile.write(json.dumps(response).encode('utf-8'))

    def do_POST(self):
        # Menerima POST request
        self.do_GET()
