const path = require("path");

// Single APP_ROOT constant defaulting to C:/Users/sriva/easy-khata
const APP_ROOT = process.env.APP_ROOT || path.resolve("C:/Users/sriva/easy-khata");
const serverSrc = path.resolve(APP_ROOT, "server/src");
const serverSrcGlob = serverSrc.replace(/\\/g, "/");

const testProjectRoot = __dirname.replace(/\\/g, "/");

module.exports = {
  rootDir: testProjectRoot,
  testEnvironment: "node",
  testMatch: ["<rootDir>/tests/server/**/*.test.js"],
  roots: [
    "<rootDir>/tests/server",
    serverSrc,
  ],
  modulePaths: ["<rootDir>/node_modules"],
  moduleNameMapper: {
    "^@server/(.*)$": `${serverSrcGlob}/$1`,
    "^winston$": "<rootDir>/tests/server/mocks/winston.js",
    "^winston-daily-rotate-file$": "<rootDir>/tests/server/mocks/winstonDailyRotate.js",
    "^mongoose$": require.resolve("mongoose"),
    "^jsonwebtoken$": require.resolve("jsonwebtoken"),
    "^bcryptjs$": require.resolve("bcryptjs"),
    "^mongodb-memory-server$": require.resolve("mongodb-memory-server"),
  },
  setupFilesAfterEnv: ["<rootDir>/tests/server/setup.js"],
  collectCoverageFrom: [
    "<rootDir>/../easy-khata/server/src/**/*.js",
  ],
  coverageDirectory: "<rootDir>/reports/coverage/server",
  coverageProvider: "v8",
  coverageReporters: ["text", "text-summary", "html"],
  verbose: true,
};
