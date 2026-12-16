import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import ts from "typescript";

async function importTS(path) {
  const source = fs.readFileSync(new URL(path, import.meta.url), "utf8");
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText;
  return import("data:text/javascript;base64," + Buffer.from(code).toString("base64"));
}
const auth = await importTS("../apps/web/lib/telegramWebAppAuth.ts");
const game = await importTS("../apps/web/lib/officeGame.ts");
const token = "fixture:never-a-real-token";
const now = 2000000000;
function signed(date = now, user = { id: 12345, first_name: "Founder" }) {
  const fields = new URLSearchParams({ auth_date: String(date), user: JSON.stringify(user), query_id: "test" });
  const entries = Array.from(fields.entries()).sort(([a],[b])=>a.localeCompare(b));
  const secret = crypto.createHmac("sha256","WebAppData").update(token).digest();
  fields.set("hash", crypto.createHmac("sha256",secret).update(entries.map(([k,v])=>k+"="+v).join("\n")).digest("hex"));
  return fields;
}
test("valid signed launch, tampering, stale/future and duplicate fields", () => {
  const data = signed();
  const result = auth.verifyTelegramInitData(data.toString(),token,now);
  assert.equal(result.user.id,12345);
  assert.equal(result.proof.length,64);
  assert.equal(auth.verifyTelegramInitData(data.toString(),"wrong",now),null);
  assert.equal(auth.verifyTelegramInitData(signed(now-301).toString(),token,now),null);
  assert.equal(auth.verifyTelegramInitData(signed(now+31).toString(),token,now),null);
  assert.equal(auth.verifyTelegramInitData(data.toString()+"&auth_date="+now,token,now),null);
  data.set("user",JSON.stringify({id:2}));
  assert.equal(auth.verifyTelegramInitData(data.toString(),token,now),null);
});
test("signed but invalid user types rejected",()=>{
  for (const user of [null,{id:0},{id:"123"},{id:123,first_name:42},{id:Number.MAX_SAFE_INTEGER+1}]) {
    assert.equal(auth.verifyTelegramInitData(signed(now,user).toString(),token,now),null);
  }
});
test("launch proof is independent of parameter order",()=>{
  const data=signed();
  const reversed=new URLSearchParams(Array.from(data.entries()).reverse());
  assert.equal(auth.verifyTelegramInitData(data.toString(),token,now).proof,auth.verifyTelegramInitData(reversed.toString(),token,now).proof);
});
test("mission rules require company, prerequisites and correct choices",()=>{
  assert.equal(game.checkMission("audit","measure",[],false).reason,"mission_locked");
  assert.equal(game.checkMission("integration","sandbox",[],true).reason,"mission_locked");
  assert.equal(game.checkMission("audit","guess",[],true).reason,"try_again");
  assert.equal(game.checkMission("unknown","x",[],true).reason,"unknown_mission");
  assert.equal(game.checkMission("audit","measure",[],true).mission.xp,40);
  assert.equal(game.checkMission("audit","measure",["audit"],true).already,true);
  assert.equal(game.checkMission("team","delegate",["audit"],true).ok,true);
  assert.equal(game.levelFor(249),1); assert.equal(game.levelFor(250),2);
  assert.ok(game.publicMissions([],true).every(m=>!("correct" in m)));
});
test("Office auth and progress do not issue legacy sessions",()=>{
  const store=fs.readFileSync(new URL("../apps/web/lib/officeStore.ts",import.meta.url),"utf8");
  assert.match(store,/OFFICE_COOKIE = "office_session"/);
  assert.doesNotMatch(store,/\b(?:INSERT INTO|UPDATE)\s+(?:users|workspaces|sessions)\b/i);
  assert.match(store,/FOR UPDATE OF p/);
  assert.match(store,/ON CONFLICT DO NOTHING RETURNING mission_id/);
  const route=fs.readFileSync(new URL("../apps/web/lib/officeHttp.ts",import.meta.url),"utf8");
  assert.match(route,/path: "\/api\/office"/);
});
