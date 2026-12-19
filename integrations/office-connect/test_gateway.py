import importlib.util, tempfile, unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch
import bridge
spec=importlib.util.spec_from_file_location("connect_plugin",Path(__file__).parent/"plugin"/"__init__.py")
plugin=importlib.util.module_from_spec(spec);spec.loader.exec_module(plugin)
JOB="00000000-0000-4000-8000-000000000001"
class Tests(unittest.TestCase):
    def test_dm_gate(self):
        self.assertEqual(plugin.identity(SimpleNamespace(chat_type="dm",user_id="123",chat_id="123"),"telegram"),"123")
        for src,platform in [(SimpleNamespace(chat_type="group",user_id="123",chat_id="-123"),"telegram"),(SimpleNamespace(chat_type="dm",user_id="123",chat_id="456"),"telegram"),(SimpleNamespace(chat_type="dm",user_id="123",chat_id="123"),"cli")]:
            self.assertIsNone(plugin.identity(src,platform))
    def test_job_binding_and_tools(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(bridge,"ROOT",Path(tmp)), patch.object(bridge,"dictator") as api:
            api.return_value={"id":JOB,"status":"queued"}
            self.assertEqual(bridge.submit("123","test")["id"],JOB)
            self.assertEqual(api.call_args.args[0],"/v1/jobs")
            self.assertIs(api.call_args.args[1]["payload"]["allow_tools"],False)
            self.assertIsNone(bridge.result("456",JOB))
            api.return_value={"status":"succeeded","result":{"hermes_result":{"final_response":"OK"}}}
            self.assertEqual(bridge.result("123",JOB)["text"],"OK")
    def test_rejected_prompt(self):
        for x in ["", " "*10, "a"*4001, 123]:
            with self.assertRaises(ValueError): bridge.submit("123",x)
    def test_owner_gate(self):
        import json
        with tempfile.TemporaryDirectory() as tmp:
            config=Path(tmp)/"owners.json"
            config.write_text(json.dumps({"owners":["123","456"]}))
            with patch.object(bridge,"CONFIG",config), patch.object(plugin,"CONFIG",config):
                self.assertTrue(bridge.owner_ok("123"))
                self.assertFalse(bridge.owner_ok("789"))
                self.assertEqual(plugin.owner_for(SimpleNamespace(chat_type="dm",user_id="456",chat_id="456"),"telegram"),"456")
                self.assertIsNone(plugin.owner_for(SimpleNamespace(chat_type="dm",user_id="789",chat_id="789"),"telegram"))
    def test_unix_http_and_peer_gate(self):
        import os, pwd, json, threading
        with tempfile.TemporaryDirectory() as tmp:
            folder=Path(tmp)
            config=folder/"owners.json"
            config.write_text(json.dumps({"owners":["123"]}))
            sock=str(folder/"control.sock")
            with patch.object(bridge,"CONFIG",config), patch.object(bridge,"PEER_USER",pwd.getpwuid(os.getuid()).pw_name), patch.object(plugin,"CONFIG",config), patch.object(plugin,"SOCKET",sock), patch.object(bridge,"status",return_value={"office":True,"seller":True,"dictator":True}):
                with bridge.Server(sock,bridge.Handler) as srv:
                    worker=threading.Thread(target=srv.serve_forever,daemon=True);worker.start()
                    try:
                        self.assertTrue(plugin.call("/status","123")["dictator"])
                        with patch.object(bridge,"PEER_USER","nonexistent-office-user"):
                            with self.assertRaises(plugin.BridgeError) as err: plugin.call("/status","123")
                            self.assertEqual(err.exception.code,401)
                        with patch.object(bridge,"owners",return_value={"456"}):
                            with self.assertRaises(plugin.BridgeError) as err: plugin.call("/status","123")
                            self.assertEqual(err.exception.code,403)
                    finally: srv.shutdown();worker.join()
if __name__=="__main__": unittest.main()


