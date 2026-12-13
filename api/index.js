import "dotenv/config";
import express from "express";
import cors from "cors";
import { connectDatabase } from "../server/db/store.js";
import apiRoutes from "../server/routes/apiRoutes.js";

const app = express();

app.use(cors({ origin: true, credentials: false }));
app.use(express.json());

let dbReady = null;
app.use(async (_req, _res, next) => {
  if (!dbReady) {
    dbReady = connectDatabase(process.env.MONGODB_URI || "");
  }
  await dbReady;
  next();
});

app.use("/api", apiRoutes);

export default app;
