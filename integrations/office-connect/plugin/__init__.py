"""Commands for the existing Hermes Telegram gateway: no second polling process."""
import json, re, urllib.request, urllib.error
from pathlib import Path
CONFIG=Path.home()/".hermes"/"office-connect.json"
MENU="""THE ☠️ OFFICE / CONNECT HUB

🏢 Визуальный офис: https://office.puseta.art/
🛍 AI SELLER: https://seller.puseta.website/

/office — открыть меню
/seller — AI SELLER
/office_status — состояние сервисов
/office_task <текст> — поручение AI DIRECTOR (без инструментов)
/office_result <ID> — статус и результат задачи

Запросы сохраняются в DICTATOR; реальные внешние действия не запускаются."""
def identity(source,platform):
    if platform!="telegram" or source is None or getattr(source,"chat_type",None)!="dm": return None
    uid=str(getattr(source,"user_id","") or "")
    chat=str(getattr(source,"chat_id","") or "")
    return uid if uid.isdecimal() and uid==chat else None
def call(path,owner,extra=None):
    cfg=json.loads(CONFIG.read_text())
    if owner not in cfg["owners"]: raise PermissionError
    req=urllib.request.Request("http://127.0.0.1:8942"+path,data=json.dumps({"owner":owner,**(extra or {})}).encode(),headers={"Authorization":"Bearer "+cfg["key"],"Content-Type":"application/json"})
    with urllib.request.urlopen(req,timeout=20) as res: return json.load(res)
def owner_for(source,platform):
    uid=identity(source,platform)
    try: return uid if uid and uid in json.loads(CONFIG.read_text())["owners"] else None
    except (OSError,ValueError,KeyError): return None
def menu(raw_args,*,source=None,platform=""):
    return MENU if owner_for(source,platform) else "Доступ только владельцу в личном чате."
def seller(raw_args,*,source=None,platform=""):
    return "AI SELLER ECOSYSTEM\nhttps://seller.puseta.website/\nВойдите в своё рабочее пространство." if owner_for(source,platform) else "Доступ только владельцу в личном чате."
def status(raw_args,*,source=None,platform=""):
    owner=owner_for(source,platform)
    if not owner: return "Доступ только владельцу в личном чате."
    try:
        d=call("/status",owner); mark=lambda k:"✅ доступен" if d.get(k) else "⚠️ нет подтверждения"
        return f"THE OFFICE: {mark('office')}\nАгенты: {d.get('agents','—')}\nAI SELLER: {mark('seller')}\nDICTATOR: {mark('dictator')}"
    except Exception: return "CONNECT HUB временно недоступен. Попробуйте позже."
def task(raw_args,*,source=None,platform=""):
    owner=owner_for(source,platform)
    if not owner: return "Доступ только владельцу в личном чате."
    if not 1<=len(raw_args.strip())<=4000: return "Использование: /office_task Опишите цель (до 4000 символов)."
    try:
        d=call("/jobs",owner,{"prompt":raw_args.strip()})
        return f"AI DIRECTOR: запрос сохранён в DICTATOR.\nСтатус: {d['status']}\nID: {d['id']}\n\nПроверить: /office_result {d['id']}\nИнструменты отключены; задача текстовая."
    except Exception: return "Не удалось подтвердить постановку задачи. Повторите тот же запрос; одинаковые запросы в пределах 10 минут объединяются."
def result(raw_args,*,source=None,platform=""):
    owner=owner_for(source,platform)
    if not owner: return "Доступ только владельцу в личном чате."
    jid=raw_args.strip().lower()
    if not re.fullmatch(r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}",jid): return "Использование: /office_result <ID задачи>"
    try:
        d=call("/jobs/"+jid,owner)
        return ("DICTATOR • "+d["status"]+"\n"+d.get("text","Результат пока не готов.")).strip()
    except urllib.error.HTTPError as e:
        if e.code==404:return "Задача не найдена среди ваших запросов."
        return "Не удалось прочитать результат."
    except Exception: return "Не удалось прочитать результат."
def register(ctx):
    ctx.register_command("office",menu,description="THE OFFICE — главное меню")
    ctx.register_command("seller",seller,description="AI SELLER — открыть приложение")
    ctx.register_command("office-status",status,description="Статус THE OFFICE и AI SELLER")
    ctx.register_command("office-task",task,description="Задача AI DIRECTOR без инструментов",args_hint="<текст>")
    ctx.register_command("office-result",result,description="Получить результат задачи",args_hint="<ID>")
