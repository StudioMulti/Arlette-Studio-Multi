import express from "express";
import cors from "cors";
import env from "./utils/env.js";
import { migrate } from "./config/db.js";
import router from "./routes/index.js";
import { notFound, errorHandler } from "./middleware/errorHandler.js";

await migrate();

const app = express();
// Behind a reverse proxy: req.ip (rate limits) is the visitor, not the proxy
app.set('trust proxy', env.server.trustProxy);

const allowedOrigins = env.frontend.url.split(',').map(origin => origin.trim());

app.use(cors({ origin: allowedOrigins, credentials: true }));
app.use(express.json());

app.use('/api', router);
app.use('/api', notFound);
app.use(errorHandler);

export default app;
