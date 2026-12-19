#!/usr/bin/env python3
"""Install the versioned director UI onto the existing Agent Office checkout.
No credentials, service configuration, git reset or infrastructure changes.
"""
import argparse, json, os, shutil, subprocess, tempfile, time
from pathlib import Path
HERE=Path(__file__).resolve().parent
FILES=("director-core.mjs","director-chat.js","director-chat.css")
TAG='  <script type="module" src="/src/director-chat.js"></script>'
def apply(root):
    package=json.loads((root/"package.json").read_text())
    if package.get("name")!="agent-office" or not (root/"src/style.css").is_file():
        raise SystemExit("Not an Agent Office checkout")
    index=root/"index.html"
    content=index.read_text(encoding="utf-8")
    if 'id="panel"' not in content or content.count("</body>")!=1:
        raise SystemExit("Expected Office panel/body not found")
    if content.count(TAG)>1: raise SystemExit("Duplicate Director script")
    if TAG not in content: content=content.replace("</body>",TAG+"\n</body>")
    backup=root/"backups"/("director-"+time.strftime("%Y%m%d-%H%M%S")+"-"+str(os.getpid()))
    backup.mkdir(parents=True)
    targets=[index]+[root/"src"/name for name in FILES]
    existed={}
    for p in targets:
        if p.is_symlink(): raise SystemExit("Unexpected symlink: "+str(p))
        existed[p]=p.exists()
        if p.exists(): shutil.copy2(p,backup/p.name)
    stage=Path(tempfile.mkdtemp(prefix=".director-dist-",dir=root))
    dist=root/"dist"
    moved=False
    def rollback():
        for p,exists in existed.items():
            if exists: shutil.copy2(backup/p.name,p)
            elif p.exists(): p.unlink()
        if moved and (backup/"dist").exists():
            if dist.exists(): shutil.rmtree(dist)
            os.replace(backup/"dist",dist)
    try:
        for name in FILES: shutil.copy2(HERE/name,root/"src"/name)
        index.write_text(content,encoding="utf-8")
        subprocess.run(["npm","run","build","--","--outDir",str(stage),"--emptyOutDir"],cwd=root,check=True)
        if not (stage/"index.html").is_file(): raise RuntimeError("Missing build index")
        if dist.exists(): os.replace(dist,backup/"dist");moved=True
        os.replace(stage,dist)
    except BaseException:
        rollback()
        raise
    finally:
        if stage.exists(): shutil.rmtree(stage)
    print("DIRECTOR_INSTALL_OK",backup)
if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--root",required=True,type=Path)
    parser.add_argument("--apply",action="store_true",required=True)
    args=parser.parse_args()
    apply(args.root.resolve())
