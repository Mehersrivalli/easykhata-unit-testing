import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "node:path";

// Single APP_ROOT constant defaulting to C:/Users/sriva/easy-khata (ESM safe, no __dirname used)
const APP_ROOT = process.env.APP_ROOT || path.resolve("C:/Users/sriva/easy-khata");
const clientSrcPath = path.resolve(APP_ROOT, "client/src").replace(/\\/g, "/");

const testProjectRoot = path.resolve(".").replace(/\\/g, "/");

export default defineConfig({
  root: testProjectRoot,
  plugins: [
    react({
      jsxRuntime: "automatic",
    }),
  ],
  esbuild: {
    jsx: "automatic",
  },
  test: {
    testTimeout: 15000,
    environment: "jsdom",
    globals: true,
    setupFiles: [`${testProjectRoot}/tests/client/setup.js`],
    include: [`${testProjectRoot}/tests/client/**/*.{test,spec}.{js,jsx}`],
    coverage: {
      provider: "v8",
      all: true,
      allowExternal: true,
      reportsDirectory: `${testProjectRoot}/reports/coverage/client`,
      include: [`${clientSrcPath}/**/*.{js,jsx}`],
      exclude: [
        `${clientSrcPath}/main.jsx`,
        `${clientSrcPath}/**/*.css`,
        `${clientSrcPath}/assets/**`,
        `${clientSrcPath}/i18n/locales/**`,
        `${clientSrcPath}/index.css`,
      ],
      reporter: ["text", "text-summary", "html", "lcov", "json-summary"],
    },
  },
  resolve: {
    alias: [
      { find: "@client", replacement: path.resolve(APP_ROOT, "client/src") },
      { find: "@server", replacement: path.resolve(APP_ROOT, "server/src") },
      // Force all packages to resolve from test project node_modules
      { find: /^react$/, replacement: path.resolve("node_modules/react/index.js") },
      { find: /^react\/(.*)$/, replacement: path.resolve("node_modules/react/$1") },
      { find: /^react-dom$/, replacement: path.resolve("node_modules/react-dom/index.js") },
      { find: /^react-dom\/(.*)$/, replacement: path.resolve("node_modules/react-dom/$1") },
      { find: /^react-datepicker$/, replacement: path.resolve("node_modules/react-datepicker/dist/index.js") },
      { find: /^react-datepicker\/dist\/(.*)$/, replacement: path.resolve("node_modules/react-datepicker/dist/$1") },
      { find: /^react-i18next$/, replacement: path.resolve("node_modules/react-i18next") },
      { find: /^react-router$/, replacement: path.resolve("node_modules/react-router") },
      { find: /^react-router\/(.*)$/, replacement: path.resolve("node_modules/react-router/$1") },
      { find: /^react-router-dom$/, replacement: path.resolve("node_modules/react-router-dom") },
      { find: /^react-router-dom\/(.*)$/, replacement: path.resolve("node_modules/react-router-dom/$1") },
      { find: /^@tanstack\/react-query$/, replacement: path.resolve("node_modules/@tanstack/react-query") },
      { find: /^@tanstack\/react-query\/(.*)$/, replacement: path.resolve("node_modules/@tanstack/react-query/$1") },
      { find: /^react-select$/, replacement: path.resolve("node_modules/react-select") },
      { find: /^react-icons$/, replacement: path.resolve("node_modules/react-icons") },
      { find: /^react-icons\/(.*)$/, replacement: path.resolve("node_modules/react-icons/$1") },
      { find: /^i18next$/, replacement: path.resolve("node_modules/i18next") },
      { find: /^i18next-browser-languagedetector$/, replacement: path.resolve("node_modules/i18next-browser-languagedetector") },
      { find: /^axios$/, replacement: path.resolve("node_modules/axios") },
      { find: /^prop-types$/, replacement: path.resolve("node_modules/prop-types") },
      { find: /^xlsx-js-style$/, replacement: path.resolve("node_modules/xlsx-js-style") },
    ],
    dedupe: [
      "react",
      "react-dom",
      "react-router",
      "react-router-dom",
      "@tanstack/react-query",
      "react-i18next",
      "react-datepicker",
      "react-select",
      "react-icons",
    ],
  },
});
