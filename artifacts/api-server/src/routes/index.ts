import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import epicgramProxyRouter from "./epicgram-proxy";
import terminalRouter from "./terminal";
import operatorChatRouter from "./operator-chat";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(terminalRouter);
router.use(operatorChatRouter);
router.use(epicgramProxyRouter);

export default router;
