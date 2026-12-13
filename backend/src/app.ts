import express from "express";
import cors from "cors";
import helmet from "helmet";
import swaggerUi from "swagger-ui-express";
import healthcheckRoutes from "./routes/healthcheck.routes.js";
import { openApiDocument } from "./swagger_docs/index.js";
import authRoutes from "./routes/auth.routes.js";
import { errorMiddleware } from "./middlewares/error.middleware.js";
import { environment } from "./config/env.config.js";
import eventRoutes from "./routes/event.routes.js";
import bookingRoutes from "./routes/booking.routes.js";
import { AppError } from "./utils/app-error.util.js";

const app = express();
const apiV1Prefix = "/api/v1";

app.use(cors({ origin: environment.FRONTEND_ORIGIN, credentials: true }));
app.use((request, response, next) => {
  const isSwaggerUi =
    request.path.startsWith(`${apiV1Prefix}/docs/`) || request.path === `${apiV1Prefix}/docs`;
  const helmetOptions = isSwaggerUi
    ? { contentSecurityPolicy: false as const }
    : environment.NODE_ENV === "development"
      ? { contentSecurityPolicy: { directives: { "upgrade-insecure-requests": null } } }
      : {};
  const secureHeaders = helmet(helmetOptions);
  secureHeaders(request, response, next);
});
app.use(express.json({ limit: "16kb" }));

app.get(`${apiV1Prefix}/docs.json`, (_request, response) => {
  response.json(openApiDocument);
});

app.use(
  `${apiV1Prefix}/docs`,
  swaggerUi.serve,
  swaggerUi.setup(openApiDocument, {
    swaggerOptions: { withCredentials: true },
  }),
);
app.use(`${apiV1Prefix}/healthcheck`, healthcheckRoutes);
app.use(`${apiV1Prefix}/auth`, authRoutes);
app.use(`${apiV1Prefix}/events`, eventRoutes);
app.use(`${apiV1Prefix}/bookings`, bookingRoutes);
app.use("/api/healthcheck", healthcheckRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/events", eventRoutes);
app.use("/api/bookings", bookingRoutes);
app.use((_request, _response, next) => {
  next(new AppError(404, "ROUTE_NOT_FOUND", "The requested route was not found."));
});
app.use(errorMiddleware);

export default app;
