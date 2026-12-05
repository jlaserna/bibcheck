// Complemento local para Zotero 10. Los resultados solo se mantienen en memoria.
let columna;
let observador;
let generacion = 0;
let activo = false;
let resultados = new Map();
let estado = "Calculando…";
const reglas = {};

async function leerFichas() {
    const biblioteca = Zotero.Libraries.userLibrary;
    await biblioteca.waitForDataLoad("item");
    const items = await Zotero.Items.getAll(biblioteca.libraryID, true);

    return items.filter(item => item.isRegularItem()).map(item => ({ ...item.toJSON(), title: item.getField("title", false, true), date: item.getField("date", false, true) }));
}

async function actualizar() {
  const turno = ++generacion;
  // Agrupa notificaciones de una importación o sincronización.
  await Zotero.Promise.delay(300);
  if (!activo || turno !== generacion) return;
  try {
    const fichas = await leerFichas();
    if (!activo || turno !== generacion) return;
    resultados = reglas.revisarBiblioteca(fichas, leerPerfil(), c => Zotero.ItemFields.getLocalizedString(c));
    estado = "Pendiente de cálculo";
  } catch (error) {
    if (!activo || turno !== generacion) return;
    resultados = new Map();
    estado = "Error al revisar. Consultar el registro de Zotero.";
    Zotero.logError(error);
  }
  Zotero.ItemTreeManager.refreshColumns();
}

const preferencia = "extensions.bibcheck.perfil";
function leerPerfil() {
  const json = Services.prefs.getStringPref(preferencia, "");
  return json ? JSON.parse(json) : reglas.perfilInicial();
}

function esquemaCampos() {
  const esquema = {};
  for (const {id, name} of Zotero.ItemTypes.getTypes()) {
    if (["note","attachment","annotation"].includes(name)) continue;
    const campos = { title: "Título", "@autor": "Autor o responsable", "@año": "Año de publicación", "@enlace": "DOI o URL" };
    for (const campo of Zotero.ItemFields.getItemTypeFields(id)) {
      campos[Zotero.ItemFields.getName(campo)] = Zotero.ItemFields.getLocalizedString(campo);
    }
    esquema[name] = campos;
  }
  return esquema;
}

function abrirPanel(root) {
  const esquema = esquemaCampos();
  const api = {
    esquema, leerPerfil, tipo: t => Zotero.ItemTypes.getLocalizedString(t),
    async impacto(p) {
      reglas.validarPerfil(p, esquema);
      const fichas = await leerFichas();
      const etiqueta = c => Zotero.ItemFields.getLocalizedString(c);
      const antes = reglas.revisarBiblioteca(fichas, leerPerfil(), etiqueta);
      const despues = reglas.revisarBiblioteca(fichas, p, etiqueta);
      return fichas.filter(f => JSON.stringify(antes.get(f.key)) !== JSON.stringify(despues.get(f.key))).length;
    },
    guardar(p) {
      reglas.validarPerfil(p, esquema);
      Services.prefs.setStringPref(preferencia, JSON.stringify(p));
      actualizar().catch(e => Zotero.logError(e));
    },
    async archivo(exportar, perfil) {
      const {FilePicker} = ChromeUtils.importESModule("chrome://zotero/content/modules/filePicker.mjs");
      const fp = new FilePicker();
      fp.init(root.ownerDocument.defaultView, exportar ? "Exportar perfil" : "Importar perfil", exportar ? fp.modeSave : fp.modeOpen);
      fp.appendFilter("Perfil JSON", "*.json");
      if (exportar) fp.defaultString = "bibcheck.json";
      if (await fp.show() === fp.returnCancel) return;
      if (exportar) await IOUtils.writeUTF8(fp.file, JSON.stringify(perfil, null, 2));
      else return reglas.validarPerfil(JSON.parse(await IOUtils.readUTF8(fp.file)), esquema);
    },
  };
  reglas.montarPanel(root, api);
}

function install() {}
function uninstall() {}

async function startup({ id, rootURI }) {
  activo = true;
  Services.scriptloader.loadSubScript(rootURI + "comprobar-referencias.js", reglas);
  Services.scriptloader.loadSubScript(rootURI + "panel.js", reglas);
  Zotero.BibCheck = { abrirPanel };
  await Zotero.PreferencePanes.register({pluginID: id, label: "BibCheck", src: rootURI + "preferencias.xhtml"});
  columna = Zotero.ItemTreeManager.registerColumn({
    pluginID: id,
    dataKey: "revision-bibliografica",
    label: "Revisión bibliográfica",
    minWidth: 140,
    dataProvider(item) {
      if (!item.isRegularItem() || item.libraryID !== Zotero.Libraries.userLibraryID) return "";
      const avisos = resultados.get(item.key);
      if (!avisos) return estado;
      return avisos.length ? "Revisar · " + avisos.join(" · ") : "Sin avisos automáticos";
    },
    renderCell(index, data, column, isFirstColumn, doc) {
      const celda = doc.createElement("span");
      celda.className = "cell " + column.className;
      celda.textContent = data;
      celda.title = data;
      return celda;
    },
  });
  observador = Zotero.Notifier.registerObserver({
    notify(evento) {
      if (["add", "modify", "delete", "trash", "refresh"].includes(evento)) {
        actualizar().catch(error => Zotero.logError(error));
      }
    },
  }, ["item"], id);
  actualizar().catch(error => Zotero.logError(error));
}

function shutdown(_, reason) {
  delete Zotero.BibCheck;
  activo = false;
  ++generacion;
  if (reason === APP_SHUTDOWN) return;
  Zotero.Notifier.unregisterObserver(observador);
  Zotero.ItemTreeManager.unregisterColumn(columna);
  resultados.clear();
}
