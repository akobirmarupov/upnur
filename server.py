#!/usr/bin/env python3
"""UpPro Group — sayt serveri (bitta port).

Faqat Python standart kutubxonasi, o'rnatish kerak emas:
    python3 server.py            # http://127.0.0.1:8070
    PORT=9000 HOST=0.0.0.0 python3 server.py

Vazifalari:
  * saytning statik fayllarini beradi (/loyihalar → loyihalar.html);
  * POST /api/ariza — saytdagi arizani Telegram'ga yuboradi. Bot tokeni
    brauzerga chiqmaydi: u faqat shu papkadagi .env faylida turadi;
  * GET /api/status — loyihalarimiz hozir ishlayaptimi (har 5 daqiqada tekshiriladi).
"""
import json
import os
import re
import threading
import time
import urllib.parse
import urllib.request
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

ROOT = os.path.dirname(os.path.abspath(__file__))


def load_env(path):
    """Oddiy KEY=VALUE .env o'qish (mavjud muhit o'zgaruvchilari ustun)."""
    if not os.path.exists(path):
        return
    with open(path, encoding="utf-8") as fh:
        for line in fh:
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, val = line.split("=", 1)
            os.environ.setdefault(key.strip(), val.strip().strip('"').strip("'"))


load_env(os.path.join(ROOT, ".env"))

HOST = os.environ.get("HOST", "127.0.0.1")
PORT = int(os.environ.get("PORT", "8070"))
TG_TOKEN = os.environ.get("TG_BOT_TOKEN", "")
TG_CHAT = os.environ.get("TG_CHAT_ID", "")

# Brauzerga beriladigan fayl turlari. Qolgani (server.py, .env, .md, .git ...) — 404.
ALLOWED_EXT = {
    ".html", ".css", ".js", ".svg", ".png", ".jpg", ".jpeg", ".webp", ".ico",
    ".mp4", ".webm", ".woff", ".woff2", ".txt", ".xml", ".json", ".webmanifest",
}

# Loyihalar holati: (id, tekshiriladigan manzil)
STATUS_TARGETS = [
    ("promaster", "https://promaster.com.uz/"),
    ("monitoring", "https://pm-monitor.uz/accounts/login/"),
    ("txd", "https://promasterkas.vps.webdock.cloud/login/"),
    ("yukla", "https://t.me/yuklavedio_bot"),
]
STATUS_EVERY = 300  # soniya
_status = {"checked_at": None, "items": {}}
_status_lock = threading.Lock()

# Ariza: bitta IP'dan 10 daqiqada ko'pi bilan 3 ta
RATE_WINDOW, RATE_MAX = 600, 3
_rate = {}
_rate_lock = threading.Lock()

SERVICES = {
    "sayt": "🌐 Veb-sayt / internet do'kon",
    "bot": "🤖 Telegram bot",
    "ilova": "📱 Mobil ilova",
    "erp": "📊 ERP / biznesni avtomatlashtirish",
    "monitoring": "📈 Raqobatchilar monitoringi",
    "boshqa": "💡 Boshqa / maslahat",
}


def check_targets():
    items = {}
    for key, url in STATUS_TARGETS:
        started = time.monotonic()
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "UpPro-status/1.0"})
            with urllib.request.urlopen(req, timeout=10) as resp:
                ok = 200 <= resp.status < 400
        except Exception:
            ok = False
        items[key] = {"up": ok, "ms": int((time.monotonic() - started) * 1000)}
    with _status_lock:
        _status["items"] = items
        _status["checked_at"] = int(time.time())


def status_loop():
    while True:
        check_targets()
        time.sleep(STATUS_EVERY)


def rate_ok(ip):
    now = time.time()
    with _rate_lock:
        hits = [t for t in _rate.get(ip, []) if now - t < RATE_WINDOW]
        if len(hits) >= RATE_MAX:
            _rate[ip] = hits
            return False
        hits.append(now)
        _rate[ip] = hits
        return True


def esc(text):
    return str(text).replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


def send_telegram(text):
    data = urllib.parse.urlencode({
        "chat_id": TG_CHAT, "text": text, "parse_mode": "HTML",
        "disable_web_page_preview": "true",
    }).encode()
    url = f"https://api.telegram.org/bot{TG_TOKEN}/sendMessage"
    with urllib.request.urlopen(url, data=data, timeout=15) as resp:
        return json.loads(resp.read().decode()).get("ok", False)


NAME_RE = re.compile(r"^[A-Za-zА-Яа-яЁёЎўҚқҒғҲҳʻʼ'‘’`\- ]{2,40}$")


class Handler(SimpleHTTPRequestHandler):
    server_version = "UpPro"
    sys_version = ""

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    # ---------- umumiy ----------
    def end_headers(self):
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "strict-origin-when-cross-origin")
        self.send_header("X-Frame-Options", "SAMEORIGIN")
        super().end_headers()

    def log_message(self, fmt, *args):
        print("%s  %s" % (self.address_string(), fmt % args))

    def client_ip(self):
        fwd = self.headers.get("X-Forwarded-For", "")
        return fwd.split(",")[0].strip() if fwd else self.client_address[0]

    def send_json(self, code, payload):
        body = json.dumps(payload, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def send_404(self):
        page = os.path.join(ROOT, "404.html")
        body = open(page, "rb").read() if os.path.exists(page) else b"404"
        self.send_response(404)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    # ---------- statik fayllar ----------
    def resolve(self):
        """URL → ruxsat berilgan fayl yo'li yoki None."""
        path = urllib.parse.unquote(urllib.parse.urlsplit(self.path).path)
        if path == "/":
            path = "/index.html"
        parts = [p for p in path.split("/") if p]
        if any(p.startswith(".") for p in parts):
            return None
        rel = "/".join(parts)
        full = os.path.realpath(os.path.join(ROOT, rel))
        if not full.startswith(ROOT + os.sep):
            return None
        if os.path.isdir(full):
            full = os.path.join(full, "index.html")
        if not os.path.splitext(full)[1] and os.path.isfile(full + ".html"):
            full += ".html"  # /loyihalar → loyihalar.html
        ext = os.path.splitext(full)[1].lower()
        if ext not in ALLOWED_EXT or not os.path.isfile(full):
            return None
        return full

    def serve_static(self):
        full = self.resolve()
        if not full:
            return self.send_404()
        rel = os.path.relpath(full, ROOT)
        self.path = "/" + rel.replace(os.sep, "/")
        return super().do_GET() if self.command == "GET" else super().do_HEAD()

    def do_GET(self):
        if self.path.split("?")[0] == "/api/status":
            with _status_lock:
                return self.send_json(200, _status)
        return self.serve_static()

    def do_HEAD(self):
        return self.serve_static()

    # ---------- ariza ----------
    def do_POST(self):
        if self.path.split("?")[0] != "/api/ariza":
            return self.send_json(404, {"ok": False, "error": "not_found"})
        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            length = 0
        if length <= 0 or length > 8192:
            return self.send_json(400, {"ok": False, "error": "bad_request"})
        try:
            data = json.loads(self.rfile.read(length).decode("utf-8"))
            if not isinstance(data, dict):
                raise ValueError
        except ValueError:
            return self.send_json(400, {"ok": False, "error": "bad_json"})

        if data.get("website"):  # bot-spam tuzog'i: odam bu maydonni ko'rmaydi
            return self.send_json(200, {"ok": True})

        ism = str(data.get("ism", "")).strip()
        kompaniya = str(data.get("kompaniya", "")).strip()[:80]
        phone = re.sub(r"\D", "", str(data.get("phone", "")))
        xizmat = str(data.get("xizmat", ""))
        izoh = str(data.get("izoh", "")).strip()[:1000]
        if phone.startswith("998") and len(phone) == 12:
            phone = phone[3:]
        if not NAME_RE.match(ism) or len(phone) != 9 or xizmat not in SERVICES:
            return self.send_json(422, {"ok": False, "error": "invalid"})

        if not TG_TOKEN or not TG_CHAT:
            return self.send_json(503, {"ok": False, "error": "not_configured"})
        if not rate_ok(self.client_ip()):
            return self.send_json(429, {"ok": False, "error": "too_many"})

        tel = f"+998 ({phone[:2]}) {phone[2:5]}-{phone[5:7]}-{phone[7:]}"
        lines = [
            "📝 <b>Yangi ariza — UpPro Group</b>", "",
            f"👤 <b>{esc(ism)}</b>" + (f" · {esc(kompaniya)}" if kompaniya else ""),
            f'📞 <a href="tel:+998{phone}">{tel}</a>',
            f"🧩 Xizmat: <b>{esc(SERVICES[xizmat])}</b>",
        ]
        if izoh:
            lines.append(f"💬 {esc(izoh)}")
        lines += [f"🕒 {time.strftime('%d.%m.%Y %H:%M')}", "🌐 Sayt orqali"]
        try:
            ok = send_telegram("\n".join(lines))
        except Exception as exc:  # internet yo'q, token noto'g'ri va h.k.
            print("Telegram xatosi:", exc)
            ok = False
        if not ok:
            return self.send_json(502, {"ok": False, "error": "send_failed"})
        return self.send_json(200, {"ok": True})


def main():
    if not TG_TOKEN or not TG_CHAT:
        print("⚠️  .env da TG_BOT_TOKEN / TG_CHAT_ID yo'q — ariza formasi ishlamaydi.")
    threading.Thread(target=status_loop, daemon=True).start()
    httpd = ThreadingHTTPServer((HOST, PORT), Handler)
    print(f"UpPro Group sayti: http://{'localhost' if HOST in ('127.0.0.1', '0.0.0.0') else HOST}:{PORT}")
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
