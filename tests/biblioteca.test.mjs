import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";

const leer = nombre => readFileSync(new URL("../" + nombre, import.meta.url), "utf8");
const reglas = {};
runInNewContext(leer("comprobar-referencias.js"), reglas);

function articulo(key, campos = {}) {
  return {
    key, itemType: "journalArticle", title: "Test article",
    publicationTitle: "IEEE Transactions on Robotics", date: "2025",
    creators: [{ creatorType: "author", lastName: "Example" }],
    DOI: "10.1234/" + key, ...campos,
  };
}

test("el manifiesto conserva la identidad y los campos exigidos por Zotero 10", () => {
  const { applications, manifest_version, version } = JSON.parse(leer("manifest.json"));
  const zotero = applications.zotero;
  assert.equal(manifest_version, 2);
  assert.match(version, /^\d+\.\d+\.\d+$/);
  assert.equal(zotero.id, "revision-bibliografica@jlaserna.es");
  assert.equal(new URL(zotero.update_url).protocol, "https:");
  assert.ok(zotero.strict_min_version);
  assert.ok(zotero.strict_max_version);
});

test("distingue un DOI redundante en Extra de un resumen legítimo", () => {
  const ficha = articulo("A", { abstractNote: "Resumen de prueba", extra: "DOI: 10.1234/A" });
  assert.deepEqual([...reglas.revisarBiblioteca([ficha]).get("A")], ["Sobra el DOI repetido en Extra."]);
  ficha.extra = "";
  assert.deepEqual([...reglas.revisarBiblioteca([ficha]).get("A")], []);
});

test("propone el nombre oficial de T-RO y reconoce la variante por ISSN", () => {
  const fichas = [articulo("A", { ISSN: "1552-3098" }),
    articulo("B", { publicationTitle: "T-RO", ISSN: "15523098" })];
  const avisos = reglas.revisarBiblioteca(fichas);
  assert.ok(avisos.get("B").some(m => m.includes("→ «IEEE Transactions on Robotics»")));
  for (const ficha of fichas) {
    assert.ok(avisos.get(ficha.key).some(m => m.includes("Mismo ISSN")));
  }
});

test("una comunicación sin actas pide ese campo y reconoce la sigla ICRA", () => {
  const ficha = { ...articulo("C"), itemType: "conferencePaper", conferenceName: "ICRA" };
  const avisos = reglas.revisarBiblioteca([ficha]).get("C");
  assert.ok(avisos.includes("Falta Título de las actas."));
  assert.ok(avisos.some(m => m.includes("→ «IEEE International Conference on Robotics and Automation (ICRA)»")));
});
