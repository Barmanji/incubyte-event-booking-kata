import express from "express";
import swaggerUi from "swagger-ui-express";
import healthcheckRoutes from "./routes/healthcheck.routes.js";
import { openApiDocument } from "./swagger_docs/index.js";
import authRoutes from "./routes/auth.routes.js";
import { errorMiddleware } from "./middlewares/error.middleware.js";

const app = express();

app.use(express.json({ limit: "16kb" }));

app.get("/api/docs.json", (_request, response) => {
  response.json(openApiDocument);
});

app.use("/api/docs", swaggerUi.serve, swaggerUi.setup(openApiDocument));
app.use("/api/healthcheck", healthcheckRoutes);
app.use("/api/auth", authRoutes);
app.use(errorMiddleware);

export default app;
