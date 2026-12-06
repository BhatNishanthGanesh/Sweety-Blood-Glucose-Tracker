const path = require("path");
const createJestConfig = require("react-scripts/scripts/utils/createJestConfig");

const reactScriptsDirectory = path.dirname(require.resolve("react-scripts/package.json"));
const config = createJestConfig(
  (filePath) => path.resolve(reactScriptsDirectory, filePath),
  process.cwd(),
  false
);

config.roots = ["<rootDir>/src", "<rootDir>/tests"];
config.testMatch.push("<rootDir>/tests/**/*.{spec,test}.{js,jsx,ts,tsx}");

module.exports = config;
