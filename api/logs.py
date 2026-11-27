from http.server import BaseHTTPRequestHandler
import json

class handler(BaseHTTPRequestHandler):
    """Vercel Serverless Function untuk API endpoint log riwayat."""

    def do_GET(self):
        self.send_response(200)
        self.send_header('Content-type', 'application/json')
        self.send_header('Access-Control-Allow-Origin', '*')
        self.end_headers()
        
        response = {
            "status": "success",
            "message": "Logs API active on Vercel"
        }
        self.wfile.write(json.dumps(response).encode('utf-8'))
