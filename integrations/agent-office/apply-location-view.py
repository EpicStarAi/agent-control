#!/usr/bin/env python3
"""Upgrade the installed 2D adapter using generated fixture-only scene renders."""
import pathlib, shutil, sys
root=pathlib.Path(sys.argv[1]).resolve()
assets=pathlib.Path(sys.argv[2]).resolve()
here=pathlib.Path(__file__).resolve().parent
legacy=(here/'view2d.js').read_bytes()
new=(here/'view2d-locations.js').read_bytes()
main=root/'src/main.js'
target=root/'src/view2d.js'
if "from './view2d.js'" not in main.read_text(encoding='utf-8'):
    raise SystemExit('Apply the WebGL fallback first')
if target.read_bytes() not in (legacy,new):
    raise SystemExit('Unexpected 2D adapter version; refusing to overwrite')
themes=('office','starship','scriptorium','mission','noir','wizard')
for name in themes:
    p=assets/(name+'.jpg')
    if not p.is_file() or p.stat().st_size<10000 or p.read_bytes()[:2]!=b'\xff\xd8':
        raise SystemExit('Invalid or missing render: '+name)
out=root/'public/office-locations'
out.mkdir(parents=True,exist_ok=True)
for name in themes:
    shutil.copyfile(assets/(name+'.jpg'),out/(name+'.jpg'))
target.write_bytes(new)
print('Installed six location renders and 2D location selector')
