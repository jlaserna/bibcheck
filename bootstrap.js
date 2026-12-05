// Complemento local para Zotero 10. Los resultados solo se mantienen en memoria.
let columna;
let observador;
let generacion = 0;
let activo = false;
let resultados = new Map();
let estado = "Calculando…";
const reglas = {};

async function actualizar() {
  const turno = ++generacion;
  // Agrupa notificaciones de una importación o sincronización.
  await Zotero.Promise.delay(300);
  if (!activo || turno !== generacion) return;
  try {
    const biblioteca = Zotero.Libraries.userLibrary;
    await biblioteca.waitForDataLoad("item");
    const items = await Zotero.Items.getAll(biblioteca.libraryID, true);
    if (!activo || turno !== generacion) return;
    const fichas = items.filter(item => item.isRegularItem()).map(item => item.toJSON());
    resultados = reglas.revisarBiblioteca(fichas);
    estado = "Pendiente de cálculo";
  } catch (error) {
    if (!activo || turno !== generacion) return;
    resultados = new Map();
    estado = "Error al revisar. Consultar el registro de Zotero.";
    Zotero.logError(error);
  }
  Zotero.ItemTreeManager.refreshColumns();
}

function install() {}
function uninstall() {}

function startup({ id, rootURI }) {
  activo = true;
  Services.scriptloader.loadSubScript(rootURI + "comprobar-referencias.js", reglas);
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
  activo = false;
  ++generacion;
  if (reason === APP_SHUTDOWN) return;
  Zotero.Notifier.unregisterObserver(observador);
  Zotero.ItemTreeManager.unregisterColumn(columna);
  resultados.clear();
}
