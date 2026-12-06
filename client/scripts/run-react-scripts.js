const path = require("path");
const dotenv = require("dotenv");

const scripts = {
  start: "react-scripts/scripts/start",
  build: "react-scripts/scripts/build",
};
const command = process.argv[2];
const script = scripts[command];

if (!script) {
  throw new Error(`Unsupported react-scripts command: ${command || "(missing)"}`);
}

dotenv.config({ path: path.resolve(__dirname, "../.env") });

if (process.env.VITE_API_URL) {
  process.env.REACT_APP_API_URL = process.env.VITE_API_URL;
}

require(script);
