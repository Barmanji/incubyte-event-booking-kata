import { Router } from "express";
import { getHealthcheck } from "../controllers/healthcheck.controller.js";

const healthcheckRoutes = Router();

healthcheckRoutes.get("/", getHealthcheck);

export default healthcheckRoutes;
