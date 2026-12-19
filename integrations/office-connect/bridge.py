"""Unix-socket Connect Hub bridge. No public route, no Telegram polling."""
import hashlib, json, os, re, socket, socketserver, struct, sqlite3, time, urllib.request, urllib.error, pwd
from http.server import BaseHTTPRequestHandler
from pathlib import Path

ROOT=Path(os.environ.get("OFFICE_CONNECT_STATE","/var/lib/office-connect"))
CONFIG=Path(os.environ.get("OFFICE_CONNECT_OWNERS_FILE","/etc/office-connect/owners.json"))
SOCKET=Path(os.environ.get("OFFICE_CONNECT_SOCKET","/run/office-connect/control.sock"))
PEER_USER=os.environ.get("OFFICE_CONNECT_PEER_USER","kestrel")
DICTATOR_TOKEN=os.environ.get("DICTATOR_API_TOKEN","")
DICTATOR="http://127.0.0.1:8940"
OFFICE="http://100.94.152.114:5180"
SELLER="http://127.0.0.1:3108"
def owners():
    values=json.loads(CONFIG.read_text())["owners"]
    if not isinstance(values,list) or not values or not all(isinstance(x,str) and x.isdecimal() for x in values): raise ValueError("invalid owners")
    return set(values)
def peer_allowed(connection):
    try:
        _, uid, _=struct.unpack("3i", connection.getsockopt(socket.SOL_SOCKET, socket.SO_PEERCRED, struct.calcsize("3i")))
        return uid==pwd.getpwnam(PEER_USER).pw_uid
    except (OSError,KeyError): return False
UUID=re.compile(r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}")
class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*args,**kwargs): return None
OPENER=urllib.request.build_opener(NoRedirect())
def request(url,body=None,token=None):
    headers={"Accept":"application/json"}
    if token: headers["Authorization"]="Bearer "+token
    if body is not None: headers["Content-Type"]="application/json"
    req=urllib.request.Request(url,headers=headers,data=None if body is None else json.dumps(body).encode())
    with OPENER.open(req,timeout=10) as r:
        return json.loads(r.read(2_000_000))
def reachable(url):
    try:
        with OPENER.open(url,timeout=4) as r: return 200<=r.status<400
    except urllib.error.HTTPError as e: return e.code in (301,302,303,307,308,401,403)
    except Exception: return False
def db():
    con=sqlite3.connect(ROOT/"jobs.sqlite3",timeout=12)
    con.execute("CREATE TABLE IF NOT EXISTS jobs (id TEXT PRIMARY KEY, owner TEXT NOT NULL, created INTEGER NOT NULL)")
    return con
def owner_ok(owner):
    return isinstance(owner,str) and owner.isdecimal() and owner in owners()
def dictator(path,body=None):
    return request(DICTATOR+path,body,DICTATOR_TOKEN)
def status():
    out={"office":reachable(OFFICE+"/"),"seller":reachable(SELLER+"/"),"dictator":False}
    try: out["dictator"]=bool(dictator("/health").get("ok"))
    except Exception: pass
    return out
def submit(owner,prompt):
    if not isinstance(prompt,str) or not 1<=len(prompt.strip())<=4000: raise ValueError("Введите текст от 1 до 4000 символов.")
    prompt=prompt.strip()
    # Exact duplicate within a 10 minute bucket is one task (including HTTP retry).
    key="tg-office:"+hashlib.sha256((owner+"\0"+str(int(time.time())//600)+"\0"+prompt).encode()).hexdigest()
    # Explicit control-plane policy: text only. No external writes or tool execution.
    instruction="Ты AI DIRECTOR THE OFFICE. Ответь на русском, уточни цель при необходимости, составь конкретный план. Внешние действия и инструменты запрещены. Не утверждай, что работа реально выполнена. Запрос владельца:\n"
    data=dictator("/v1/jobs",{"type":"hermes.prompt","payload":{"prompt":instruction+prompt,"allow_tools":False},"max_attempts":1,"priority":0,"idempotency_key":key})
    jid=data.get("id","")
    if not isinstance(jid,str) or not UUID.fullmatch(jid): raise RuntimeError("invalid job ID")
    with db() as con:
        con.execute("INSERT OR IGNORE INTO jobs VALUES (?,?,?)",(jid,owner,int(time.time())))
        stored=con.execute("SELECT owner FROM jobs WHERE id=?",(jid,)).fetchone()
        if stored is None or stored[0]!=owner: raise RuntimeError("ownership mismatch")
    return {"id":jid,"status":data.get("status","queued")}
def result(owner,jid):
    with db() as con:
        row=con.execute("SELECT 1 FROM jobs WHERE id=? AND owner=?",(jid,owner)).fetchone()
    if not row: return None
    job=dictator("/v1/jobs/"+jid)
    state=job.get("status","unknown")
    out={"id":jid,"status":state}
    if state=="succeeded":
        res=job.get("result") or {}
        value=(res.get("hermes_result") or {}).get("final_response")
        out["text"]=value[:12000] if isinstance(value,str) and value.strip() else "Задача завершилась, но текст ответа отсутствует."
    elif state in {"failed","cancelled"}: out["text"]="Задача не завершена успешно. Проверьте состояние DICTATOR."
    return out
class Handler(BaseHTTPRequestHandler):
    def log_message(self,*args): pass
    def send(self,code,body):
        data=json.dumps(body,ensure_ascii=False).encode()
        self.send_response(code);self.send_header("Content-Type","application/json; charset=utf-8");self.send_header("Content-Length",str(len(data)));self.send_header("Cache-Control","no-store");self.end_headers();self.wfile.write(data)
    def do_POST(self):
        if not peer_allowed(self.connection):
            return self.send(401,{"error":"unauthorized"})
        try:
            n=int(self.headers.get("Content-Length","0"))
            if not 1<=n<=20000: return self.send(413,{"error":"invalid size"})
            body=json.loads(self.rfile.read(n))
            if not isinstance(body,dict): return self.send(400,{"error":"invalid body"})
            owner=body.get("owner")
            if not owner_ok(owner): return self.send(403,{"error":"forbidden"})
            if self.path=="/status": return self.send(200,status())
            if self.path=="/jobs": return self.send(201,submit(owner,body.get("prompt")))
            match=re.fullmatch("/jobs/("+UUID.pattern+")",self.path)
            if match:
                data=result(owner,match.group(1))
                return self.send(200,data) if data else self.send(404,{"error":"not found"})
            return self.send(404,{"error":"not found"})
        except ValueError: return self.send(400,{"error":"invalid request"})
        except Exception: return self.send(502,{"error":"upstream unavailable"})
class Server(socketserver.ThreadingUnixStreamServer):
    daemon_threads=True
    def server_bind(self):
        super().server_bind()
        os.chmod(self.server_address,0o660)
    def get_request(self):
        conn,address=super().get_request()
        conn.settimeout(15)
        return conn,address
def main():
    if not DICTATOR_TOKEN or not owners(): raise SystemExit("Missing bridge configuration")
    pwd.getpwnam(PEER_USER)
    ROOT.mkdir(parents=True,exist_ok=True)
    with db(): pass
    # RuntimeDirectory is managed by systemd and writable only by the service.
    if SOCKET.exists(): SOCKET.unlink()
    with Server(str(SOCKET),Handler) as server:
        server.serve_forever()
if __name__=="__main__": main()
