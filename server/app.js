
const express = require("express");
const cors = require("cors");

const authRoutes = require("./routes/authRoutes");
const readingsRoutes = require("./routes/readingsRoutes");
const reportsRoutes = require("./routes/reportsRoutes");

const app = express();

app.use(cors());
app.use(express.json());

app.use("/api/auth", authRoutes);
app.use("/api/readings", readingsRoutes);
app.use("/api/reports", reportsRoutes);

module.exports = app;
