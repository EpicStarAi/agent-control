"""Configure only the two existing approved Telegram owner IDs, no credentials."""
import json, os, re, grp
from pathlib import Path
profile=Path("/home/kestrel/.hermes/.env")
with profile.open() as src:
    rows=[line.partition("=")[2].strip().strip('"').strip("'") for line in src if line.startswith("TELEGRAM_ALLOWED_USERS=")]
if len(rows)!=1 or not re.fullmatch(r"[0-9,;\s]+",rows[0]): raise SystemExit("Expected existing explicit numeric allowlist")
owners=sorted(set(re.findall(r"\d+",rows[0])))
if len(owners)!=2: raise SystemExit("Expected exactly two approved accounts")
dest=Path("/etc/office-connect/owners.json")
dest.parent.mkdir(mode=0o750,parents=True,exist_ok=True)
os.chown(dest.parent,0,grp.getgrnam("kestrel").gr_gid)
os.chmod(dest.parent,0o750)
tmp=dest.with_suffix(".new")
fd=os.open(tmp,os.O_CREAT|os.O_EXCL|os.O_WRONLY,0o640)
with os.fdopen(fd,"w") as out: json.dump({"owners":owners},out)
os.chown(tmp,0,grp.getgrnam("kestrel").gr_gid)
os.chmod(tmp,0o640)
os.replace(tmp,dest)
print("Configured two approved owner accounts")
