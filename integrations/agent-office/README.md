# Agent Office: WebGL compatibility hotfix

Target: IVibeStuff/agent-office upstream 60ebc82, deployed at /opt/agent-office (office.puseta.art). Confirmed API returns HTTP 200, while the cloud browser reports “Error creating WebGL context”. This patch adds a DOM 2D view using the existing status feed, usage and simulation. It preserves 3D when WebGL2 works and stops classifying renderer errors as server outages. Open `/?view=2d` to select the lightweight view explicitly.

Apply: `python3 apply-fallback.py /opt/agent-office`; validate `node --check src/main.js`, `node --check src/view2d.js`, `npm run build`. Deploy only the rebuilt static dist; do not restart the live queue or overwrite unrelated local changes. Back up src/main.js and dist first. The script rejects source drift and is idempotent for the same module. Upstream repo is read-only for this account, so this integration patch is tracked here, separately from the online game PR.
