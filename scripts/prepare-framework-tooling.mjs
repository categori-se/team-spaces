// @ts-nocheck

import {createHash} from "node:crypto";
import {readFile, writeFile} from "node:fs/promises";
import {createRequire} from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const packagePath = require.resolve("@observablehq/framework/package.json");
const info = JSON.parse(await readFile(packagePath, "utf8"));
const target = path.join(path.dirname(packagePath), "dist/jsr.js");
const originalHash = "f5e680c43757ef149b65eb37cc8fc8a1063661768cf1f5bd60aa1090142888f8";
const patchedHash = "6894d8eb86acf1d996ce42e35c1a265938b20717a8e2c79654e4cf45614b6989";
const digest = (value) => createHash("sha256").update(value).digest("hex");
const source = await readFile(target, "utf8");
const hash = digest(source);
if (info.version !== "1.13.4" || ![originalHash, patchedHash].includes(hash)) {
  throw new Error("Framework tooling changed; review the tar API compatibility patch before installation.");
}
if (hash === originalHash) {
  const patched = source
    .replace('import { finished } from "node:stream/promises";\n', "")
    .replace("    await finished(Readable.fromWeb(tarballResponse.body).pipe(x({ strip: 1, C: dir })));",
      "    await x({ input: Readable.fromWeb(tarballResponse.body), strip: 1, cwd: dir });");
  if (digest(patched) !== patchedHash) throw new Error("Framework tooling patch did not match its reviewed result.");
  await writeFile(target, patched);
}
console.log(JSON.stringify({event: "framework.tooling.verified", version: info.version, sha256: patchedHash}));
