import "dotenv/config";
import app from "./app.js";
import { environment } from "./config/env.config.js";
import { getServerStartupMessages } from "./utils/server-startup.util.js";

const server = app.listen(environment.PORT, () => {
  const address = server.address();
  const port = address && typeof address !== "string" ? address.port : environment.PORT;

  for (const message of getServerStartupMessages(port)) {
    console.info(message);
  }
});
