function montarPanel(root, api) {
  const doc = root.ownerDocument;
  const win = doc.defaultView;
  const el = id => root.querySelector("#bc-" + id);
  const crear = tag => doc.createElementNS("http://www.w3.org/1999/xhtml", tag);
  const opcion = (lista, valor, texto) => {
    const o = crear("option");
    o.value = valor;
    o.textContent = texto;
    lista.append(o);
  };
  let perfil = api.leerPerfil();
  let seleccionado = "";
  const estado = mensaje => { el("estado").textContent = mensaje; };
  function guardar(nuevo) {
    if (JSON.stringify(api.leerPerfil()) !== JSON.stringify(perfil)) throw Error("El perfil ha cambiado en otra ventana. Vuelve a abrir los ajustes.");
    api.guardar(nuevo);
    perfil = nuevo;
    estado("Guardado. Se están recalculando los avisos.");
  }
  function campos() {
    const tipo = el("tipo").value;
    const requeridos = new Set(perfil.campos[tipo] ?? camposIniciales(tipo));
    el("campos").replaceChildren();
    for (const [campo, titulo] of Object.entries(api.esquema[tipo]).sort((a,b) => a[1].localeCompare(b[1]))) {
      const linea = crear("label");
      linea.style.display = "block";
      const casilla = crear("input");
      casilla.type = "checkbox";
      casilla.checked = requeridos.has(campo);
      casilla.onchange = () => {
        const seleccion = new Set(perfil.campos[tipo] ?? camposIniciales(tipo));
        if (casilla.checked) seleccion.add(campo);
        else seleccion.delete(campo);
        try { guardar({...perfil, campos: {...perfil.campos, [tipo]: [...seleccion]}}); }
        catch (e) { estado(e.message); campos(); }
      };
      linea.append(casilla, doc.createTextNode(titulo));
      el("campos").append(linea);
    }
  }
  function editar(id) {
    seleccionado = id;
    const e = perfil.catalogo.find(v => v.id === id);
    el("lista").value = id;
    el("clase").value = e?.tipo ?? "revista";
    el("nombre").value = e?.nombre ?? "";
    el("sigla").value = e?.sigla ?? "";
    el("alias").value = (e?.alias ?? []).join("\n");
    el("issn").value = (e?.issn ?? []).join(", ");
    el("quitar").disabled = !e;
  }
  function listar() {
    const filtro = identidad(el("buscar").value);
    el("lista").replaceChildren();
    for (const e of [...perfil.catalogo].sort((a,b) => a.nombre.localeCompare(b.nombre))) {
      if (identidad([e.nombre,e.sigla,...e.alias,...e.issn].join(" ")).includes(filtro)) opcion(el("lista"), e.id, e.nombre + " · " + e.sigla);
    }
    el("lista").value = seleccionado;
  }
  for (const t of Object.keys(api.esquema).sort((a,b) => api.tipo(a).localeCompare(api.tipo(b)))) opcion(el("tipo"),t,api.tipo(t));
  el("tipo").value = "journalArticle";
  el("tipo").onchange = campos;
  el("buscar").oninput = listar;
  el("lista").onchange = () => editar(el("lista").value);
  el("nueva").onclick = () => { editar(""); el("nombre").focus(); };
  function propuesta() {
      const entrada = { id: seleccionado || win.crypto.randomUUID(), tipo: el("clase").value,
        nombre: el("nombre").value.trim(), sigla: el("sigla").value.trim(),
        alias: el("alias").value.split(/\r?\n/).map(s => s.trim()).filter(Boolean),
        issn: el("issn").value.split(",").map(s => s.trim().toUpperCase().replace("-","")).filter(Boolean) };
      const catalogo = perfil.catalogo.filter(e => e.id !== seleccionado);
      return {entrada, nuevo: {...perfil, catalogo: [...catalogo, entrada]}};
  }
  el("impacto").onclick = async () => {
    try {
      const total = await api.impacto(propuesta().nuevo);
      estado("Fichas cuyos avisos cambiarían al guardar: " + total);
    } catch (e) { estado(e.message); }
  };
  el("aplicar").onclick = () => {
    try {
      const {entrada, nuevo} = propuesta();
      guardar(nuevo);
      el("buscar").value = "";
      listar();
      editar(entrada.id);
    } catch (e) { estado(e.message); }
  };
  el("quitar").onclick = () => {
    if (!win.confirm("¿Quitar esta publicación del catálogo?")) return;
    try {
      guardar({...perfil, catalogo: perfil.catalogo.filter(e => e.id !== seleccionado)});
      editar(""); listar();
    } catch (e) { estado(e.message); }
  };
  el("exportar").onclick = async () => {
    try { await api.archivo(true, perfil); } catch (e) { estado(e.message); }
  };
  el("importar").onclick = async () => {
    try {
      const nuevo = await api.archivo(false);
      if (!nuevo || !win.confirm("¿Sustituir el perfil actual por el importado? Contiene " + nuevo.catalogo.length + " publicaciones.")) return;
      guardar(nuevo);
      el("buscar").value = "";
      campos(); listar(); editar("");
    } catch (e) { estado(e.message); }
  };
  campos(); listar(); editar(perfil.catalogo[0]?.id ?? "");
}
