import express from "express";
import swaggerUi from "swagger-ui-express";
import healthcheckRoutes from "./routes/healthcheck.routes.js";
import { openApiDocument } from "./swagger_docs/index.js";

const app = express();

app.get("/api/docs.json", (_request, response) => {
  response.json(openApiDocument);
});

app.use("/api/docs", swaggerUi.serve, swaggerUi.setup(openApiDocument));
app.use("/api/healthcheck", healthcheckRoutes);

export default app;
