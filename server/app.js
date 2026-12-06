
const express = require("express");
const cors = require("cors");

const authRoutes = require("./routes/authRoutes");
const readingsRoutes = require("./routes/readingsRoutes");
const reportsRoutes = require("./routes/reportsRoutes");

const app = express();
const configuredOrigins = (process.env.FRONTEND_URL || "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean)
    .map((origin) => new URL(origin).origin);
const allowedOrigins = new Set(configuredOrigins);

if (process.env.NODE_ENV !== "production") {
    allowedOrigins.add("http://localhost:3000");
    allowedOrigins.add("http://127.0.0.1:3000");
}

app.use(cors({
    origin(origin, callback) {
        callback(null, !origin || allowedOrigins.has(origin));
    },
}));
app.use(express.json());

app.use("/api/auth", authRoutes);
app.use("/api/readings", readingsRoutes);
app.use("/api/reports", reportsRoutes);

module.exports = app;
