import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const manifest = JSON.parse(execFileSync("git", ["show", "HEAD:manifest.json"], { encoding: "utf8" }));
const { id, update_url, strict_min_version, strict_max_version } = manifest.applications.zotero;
const tag = "v" + manifest.version;
if (process.argv[2] !== tag || !/^v\d+\.\d+\.\d+$/.test(tag)) {
  throw Error("La etiqueta debe coincidir con la versión estable del manifiesto: " + tag);
}

const nombre = "revision-bibliografica-" + manifest.version + ".xpi";
mkdirSync("build", { recursive: true });
execFileSync("git", ["archive", "--format=zip", "--output=build/" + nombre, "HEAD",
  "manifest.json", "bootstrap.js", "comprobar-referencias.js", "panel.js", "preferencias.xhtml"]);
const hash = createHash("sha256").update(readFileSync("build/" + nombre)).digest("hex");
const actualizacion = {
  version: manifest.version,
  update_link: new URL("../../download/" + tag + "/" + nombre, update_url).href,
  update_hash: "sha256:" + hash,
  applications: { zotero: { strict_min_version, strict_max_version } },
};
writeFileSync("build/updates.json", JSON.stringify({ addons: { [id]: { updates: [actualizacion] } } }, null, 2) + "\n");
