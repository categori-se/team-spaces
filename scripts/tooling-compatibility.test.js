// @ts-nocheck

import assert from "node:assert/strict";
import {mkdtemp, mkdir, readFile, rm, writeFile} from "node:fs/promises";
import {createRequire} from "node:module";
import {tmpdir} from "node:os";
import path from "node:path";
import {pathToFileURL} from "node:url";
import test from "node:test";

const require = createRequire(import.meta.url);
const frameworkRequire = createRequire(require.resolve("@observablehq/framework/package.json"));
const {JSDOM} = frameworkRequire("jsdom");
const {c} = frameworkRequire("tar");

test("the Framework HTML parser retains document, fragment and serialization behavior", () => {
  const dom = new JSDOM('<!doctype html><title>Guide &amp; map</title><main><a href="/visit">Berkshire 🌲</a><template><strong>Plan</strong></template></main>');
  try {
    assert.equal(dom.window.document.title, "Guide & map");
    assert.equal(dom.window.document.querySelector("a").textContent, "Berkshire 🌲");
    assert.equal(dom.window.document.querySelector("template").content.querySelector("strong").textContent, "Plan");
    dom.window.document.querySelector("main").append(JSDOM.fragment('<p data-kind="note">A &amp; B</p>'));
    assert.match(dom.serialize(), /<p data-kind="note">A &amp; B<\/p>/);
    assert.equal(dom.window.document.querySelector("a").outerHTML, '<a href="/visit">Berkshire 🌲</a>');
  } finally {
    dom.window.close();
  }
});

test("the Framework JSR resolver extracts a package with the patched archive API", async () => {
  const root = await mkdtemp(path.join(tmpdir(), "teamspaces-tooling-"));
  const originalFetch = globalThis.fetch;
  try {
    const source = path.join(root, "source");
    const archive = path.join(root, "package.tgz");
    await mkdir(path.join(source, "package"), {recursive: true});
    await writeFile(path.join(source, "package", "mod.js"), "export const guide = true;\n");
    await writeFile(path.join(source, "package", "package.json"), JSON.stringify({name: "@teamspaces-compat/guide", version: "1.0.0", type: "module", exports: "./mod.js"}));
    await c({cwd: source, file: archive, gzip: true}, ["package/mod.js", "package/package.json"]);
    const calls = [];
    globalThis.fetch = async (url) => {
      calls.push(String(url));
      if (String(url) === "https://npm.jsr.io/@jsr/teamspaces-compat__guide") {
        return Response.json({"dist-tags": {}, versions: {"1.0.0": {version: "1.0.0", dist: {tarball: "https://packages.invalid/guide.tgz"}}}});
      }
      assert.equal(String(url), "https://packages.invalid/guide.tgz");
      return new Response(await readFile(archive));
    };
    const modulePath = path.join(path.dirname(require.resolve("@observablehq/framework/package.json")), "dist/jsr.js");
    const {resolveJsrImport} = await import(pathToFileURL(modulePath).href);
    const resolved = await resolveJsrImport(root, "@teamspaces-compat/guide@1.0.0");
    assert.match(resolved, /\/_jsr\/@teamspaces-compat\/guide@1\.0\.0\/mod\.js$/);
    assert.equal(await readFile(path.join(root, ".observablehq/cache", resolved), "utf8"), "export const guide = true;\n");
    assert.equal(calls.length, 2);
  } finally {
    globalThis.fetch = originalFetch;
    await rm(root, {recursive: true, force: true});
  }
});
