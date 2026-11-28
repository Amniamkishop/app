/* eslint-disable @typescript-eslint/no-require-imports -- Node's CommonJS loader is used only by these tests. */
// Run focused server tests without adding a separate test framework.
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");
const root = path.resolve(__dirname, "..");
const original = Module.prototype.require;
Module.prototype.require = function (name) {
  if (name === "server-only") return {};
  if (name.startsWith("@/")) name = path.join(root, name.slice(2));
  return original.call(this, name);
};
const compile = (module, filename) => {
  const result = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX },
    fileName: filename,
  });
  module._compile(result.outputText, filename);
};
require.extensions[".ts"] = compile;
require.extensions[".tsx"] = compile;
