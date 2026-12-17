"""Loopback-only Connect Hub bridge. No public route, no Telegram polling."""
import hashlib, hmac, json, os, re, sqlite3, time, urllib.request, urllib.error
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT=Path(os.environ.get("OFFICE_CONNECT_STATE","/var/lib/office-connect"))
TOKEN=os.environ.get("OFFICE_CONNECT_KEY","")
OWNERS=set(os.environ.get("OFFICE_CONNECT_OWNERS","").split(","))
OFFICE=os.environ.get("OFFICE_LOCAL_URL","http://100.94.152.114:5180")
OFFICE_TOKEN=os.environ.get("OFFICE_TOKEN","")
SELLER=os.environ.get("SELLER_LOCAL_URL","http://127.0.0.1:3108")
PORT=int(os.environ.get("OFFICE_CONNECT_PORT","8942"))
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
    return isinstance(owner,str) and owner.isdecimal() and owner in OWNERS
def office(path,body=None):
    return request(OFFICE+path,body,OFFICE_TOKEN)
def status():
    out={"office":False,"seller":reachable(SELLER+"/"),"dictator":False}
    try:
        d=office("/api/state")
        out.update(office=True,agents=len(d.get("team",[])))
    except Exception: pass
    try: out["dictator"]=bool(office("/api/dictator/health").get("ok"))
    except Exception: pass
    return out
def submit(owner,prompt):
    if not isinstance(prompt,str) or not 1<=len(prompt.strip())<=4000: raise ValueError("Введите текст от 1 до 4000 символов.")
    prompt=prompt.strip()
    # Exact duplicate within a 10 minute bucket is one task (including HTTP retry).
    key="tg-office:"+hashlib.sha256((owner+"\0"+str(int(time.time())//600)+"\0"+prompt).encode()).hexdigest()
    # Explicit control-plane policy: text only. No external writes or tool execution.
    instruction="Ты AI DIRECTOR THE OFFICE. Ответь на русском, уточни цель при необходимости, составь конкретный план. Внешние действия и инструменты запрещены. Не утверждай, что работа реально выполнена. Запрос владельца:\n"
    data=office("/api/dictator/jobs",{"prompt":instruction+prompt,"allow_tools":False,"max_attempts":1,"idempotency_key":key})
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
    job=office("/api/dictator/jobs/"+jid)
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
        if not TOKEN or not hmac.compare_digest(self.headers.get("Authorization",""),"Bearer "+TOKEN):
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
def main():
    if not TOKEN or not OFFICE_TOKEN or not OWNERS or not all(x.isdecimal() for x in OWNERS): raise SystemExit("Missing bridge configuration")
    ROOT.mkdir(parents=True,exist_ok=True)
    with db(): pass
    ThreadingHTTPServer(("127.0.0.1",PORT),Handler).serve_forever()
if __name__=="__main__": main()
