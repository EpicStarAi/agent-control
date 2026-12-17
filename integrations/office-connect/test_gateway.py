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
        with tempfile.TemporaryDirectory() as tmp, patch.object(bridge,"ROOT",Path(tmp)), patch.object(bridge,"office") as api:
            api.return_value={"id":JOB,"status":"queued"}
            self.assertEqual(bridge.submit("123","test")["id"],JOB)
            self.assertEqual(api.call_args.args[0],"/api/dictator/jobs")
            self.assertIs(api.call_args.args[1]["allow_tools"],False)
            self.assertIsNone(bridge.result("456",JOB))
            api.return_value={"status":"succeeded","result":{"hermes_result":{"final_response":"OK"}}}
            self.assertEqual(bridge.result("123",JOB)["text"],"OK")
    def test_rejected_prompt(self):
        for x in ["", " "*10, "a"*4001, 123]:
            with self.assertRaises(ValueError): bridge.submit("123",x)
if __name__=="__main__": unittest.main()
