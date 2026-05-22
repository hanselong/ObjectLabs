const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");

const altoRoutes = require("./routes/alto");

const app = express();
const port = Number(process.env.PORT || 3000);
const allowedOrigin = process.env.CORS_ORIGIN || "*";
const allowedOrigins = allowedOrigin === "*"
  ? "*"
  : allowedOrigin.split(",").map((origin) => origin.trim()).filter(Boolean);

app.disable("x-powered-by");
app.use(helmet({ crossOriginResourcePolicy: false }));
app.use(cors({ origin: allowedOrigins }));
app.use(express.json({ limit: "50kb" }));
app.use(morgan("combined"));

app.get("/health", (_req, res) => {
  res.json({ ok: true, service: "css143-alto-api" });
});

app.use("/api/alto", altoRoutes);

app.use((_req, res) => {
  res.status(404).json({ error: "Not found." });
});

app.listen(port, "0.0.0.0", () => {
  console.log(`CSS 143 Alto API listening on http://0.0.0.0:${port}`);
});
