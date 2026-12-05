// Reglas del complemento Revisión bibliográfica. No modifican las fichas.
// Cada fila contiene el nombre oficial seguido de las variantes que conviene reconocer.
const revistas = [
  ["Automatica"],
  ["European Journal of Operational Research", "ejor"],
  ["IEEE Robotics and Automation Letters", "ral", "RA-L"],
  ["IEEE Transactions on Automatic Control", "tac", "ac"],
  ["IEEE Transactions on Pattern Analysis and Machine Intelligence", "pami", "tpami"],
  ["IEEE Transactions on Robotics", "tro", "T-RO", "IEEE Trans. on Robotics"],
  ["IFAC-PapersOnLine", "ifac"],
  ["Mathematical Programming"],
  ["Mathematics of Operations Research", "moor"],
  ["Operations Research"],
  ["The International Journal of Robotics Research", "ijrr", "International Journal of Robotics Research"],
];

const congresos = [
  ["American Control Conference (ACC)", "acc", "American Control Conference"],
  ["IEEE Conference on Decision and Control (CDC)", "cdc", "IEEE Conference on Decision and Control"],
  ["IEEE International Conference on Robotics and Automation (ICRA)", "icra", "IEEE International Conference on Robotics and Automation"],
  ["IEEE/RSJ International Conference on Intelligent Robots and Systems (IROS)", "iros", "IEEE/RSJ International Conference on Intelligent Robots and Systems"],
  ["IFAC World Congress"],
  ["IEEE/CVF Conference on Computer Vision and Pattern Recognition (CVPR)", "cvpr", "IEEE/CVF Conference on Computer Vision and Pattern Recognition"],
  ["IEEE/CVF Conference on Computer Vision and Pattern Recognition Workshops", "cvprws"],
];

const camposPorTipo = {
  journalArticle: [["publicationTitle", "Publicación"]],
  conferencePaper: [["conferenceName", "Nombre de la conferencia"], ["proceedingsTitle", "Título de las actas"]],
  book: [["publisher", "Editorial"]],
  bookSection: [["bookTitle", "Título del libro"], ["publisher", "Editorial"]],
  thesis: [["university", "Universidad"], ["thesisType", "Tipo de tesis"]],
  report: [["institution", "Institución"]],
  preprint: [["repository", "Repositorio"]],
};

function identidad(nombre) { return nombre.normalize("NFKC").trim().replace(/\s+/gu, " ").toLowerCase(); }
const texto = (ficha, campo) => String(ficha[campo] ?? "");
const presente = (ficha, campo) => Boolean(texto(ficha, campo).trim());
const doiSimple = /^10\.\d{4,9}\/\S+$/iu;
const anio = fecha => fecha.match(/\b[12]\d{3}\b/u)?.[0];
const tieneEnlace = valor => /^https?:\/\/[^\s]+$/iu.test(valor);

function nombreCanonico(nombre, catalogo, campo, issn = "") {
  const clave = identidad(nombre);
  const porNombre = catalogo.find(fila => [fila.nombre, fila.sigla, ...fila.alias].some(v => identidad(v) === clave));
  const numeros = new Set(extraerISSN(issn));
  const porISSN = catalogo.find(fila => fila.issn.some(n => numeros.has(n)));
  if (porNombre && porISSN && porNombre.id !== porISSN.id) return "El ISSN y el nombre identifican revistas distintas.";
  const candidato = porNombre || porISSN;
  if (!candidato) {
    return /^[A-Z0-9-]{2,8}$/u.test(nombre.trim()) || /^[a-z]{2,5}$/u.test(nombre.trim())
      ? `${campo} «${nombre}»: comprobar si es una sigla sin desarrollar.`
      : "";
  }
  const oficial = candidato.nombre;
  return nombre === oficial ? "" : `${campo} «${nombre}» → «${oficial}».`;
}

function comprobar(ficha, perfil, etiquetaCampo) {
  const errores = [];
  const tipo = ficha.itemType;
  const requeridos = perfil.campos[tipo] ?? camposIniciales(tipo);
  const etiquetas = Object.fromEntries([["title", "Título"], ...(camposPorTipo[tipo] ?? [])]);
  const obligatorios = requeridos.filter(c => !c.startsWith("@")).map(c => [c, etiquetas[c] || etiquetaCampo(c)]);
  for (const [campo, etiqueta] of obligatorios) {
    if (!presente(ficha, campo)) errores.push(`Falta ${etiqueta}.`);
  }
  const articulo = ["journalArticle", "conferencePaper", "preprint"].includes(tipo);
  if (requeridos.includes("@autor") && !(ficha.creators ?? []).some(persona =>
    (!articulo || persona.creatorType === "author") && (persona.name?.trim() || persona.lastName?.trim())
  )) {
    errores.push(articulo ? "Falta autor." : "Falta responsable de la obra.");
  }
  if (requeridos.includes("@año") && !anio(texto(ficha, "date"))) errores.push("Falta un año de publicación verificable.");

  const doi = texto(ficha, "DOI");
  if (doi && !doiSimple.test(doi)) errores.push("Escribe el DOI como identificador, sin URL ni espacios.");
  // Extra puede contener metadatos CSL útiles. Revisar únicamente pares concretos.
  const doiEnExtra = [...texto(ficha, "extra").matchAll(/^DOI:[ \t]*([^\s][^\r\n]*)\r?$/gimu)];
  for (const [, valor] of doiEnExtra) {
    if (!doi) {
      errores.push("DOI en Extra: trasladarlo al campo DOI si el tipo lo admite.");
    } else {
      errores.push(identidad(valor) === identidad(doi)
        ? "Sobra el DOI repetido en Extra."
        : "El DOI de Extra y el del campo DOI difieren. Contrastar la fuente.");
    }
  }
  if (/^(?:doi\s*:|https?:\/\/doi\.org\/|10\.\d{4,9}\/)/iu.test(texto(ficha, "pages").trim())) {
    errores.push("El campo Páginas contiene un DOI.");
  }
  if (/^(?:file:\/\/|[a-z]:[\\/]|\/(?:Users|home)\/)/iu.test(texto(ficha, "url").trim())) {
    errores.push("La URL contiene una ruta de archivo local.");
  }
  const titulo = texto(ficha, "title").trim();
  for (const campo of ["publicationTitle", "proceedingsTitle"]) {
    if (titulo && identidad(texto(ficha, campo)) === identidad(titulo)) {
      errores.push("Se ha repetido el título de la obra en el campo de publicación.");
    }
  }
  if (requeridos.includes("@enlace") &&
      !doiSimple.test(doi) && !tieneEnlace(texto(ficha, "url"))) {
    errores.push("Contrastar la fuente: falta DOI o URL de la versión consultada.");
  }

  if (tipo === "journalArticle" && presente(ficha, "publicationTitle")) {
    const problema = nombreCanonico(ficha.publicationTitle, perfil.catalogo.filter(e => e.tipo === "revista"), "Publicación", ficha.ISSN);
    if (problema) errores.push(problema);
  }
  if (tipo === "conferencePaper" && presente(ficha, "conferenceName")) {
    const problema = nombreCanonico(ficha.conferenceName, perfil.catalogo.filter(e => e.tipo === "congreso"), "Conferencia");
    if (problema) errores.push(problema);
  }
  if (tipo === "conferencePaper" && presente(ficha, "proceedingsTitle") &&
      !/\s/u.test(ficha.proceedingsTitle.trim())) {
    errores.push("Escribe el título completo de las actas de esa edición.");
  }
  return errores;
}

function registrar(indice, id, entrada) {
  if (!id) return;
  const grupo = indice.get(id) ?? [];
  grupo.push(entrada);
  indice.set(id, grupo);
}

function revisarBiblioteca(fichas, perfil = perfilInicial(), etiquetaCampo = campo => campo) {
  const entradas = fichas.map(ficha => ({ ficha, errores: comprobar(ficha, perfil, etiquetaCampo) }));
  const porDoi = new Map();
  const porClave = new Map();
  const porEdicion = new Map();
  const porISSN = new Map();
  for (const entrada of entradas) {
    const { ficha } = entrada;
    const doi = texto(ficha, "DOI").trim().replace(/^https?:\/\/(?:dx\.)?doi\.org\//iu, "");
    if (doiSimple.test(doi)) registrar(porDoi, identidad(doi), entrada);
    registrar(porClave, identidad(texto(ficha, "citationKey")), entrada);
    if (ficha.itemType === "journalArticle" && presente(ficha, "publicationTitle")) {
      for (const numero of new Set(texto(ficha, "ISSN").toUpperCase().match(/\b\d{4}-?\d{3}[\dX]\b/g) ?? [])) {
        registrar(porISSN, numero.replace("-", ""), entrada);
      }
    }
    const fecha = anio(texto(ficha, "date"));
    if (ficha.itemType === "conferencePaper" && fecha &&
        presente(ficha, "conferenceName") && presente(ficha, "proceedingsTitle")) {
      registrar(porEdicion, `${identidad(ficha.conferenceName)} / ${fecha}`, entrada);
    }
  }

  for (const [id, grupo] of porDoi) {
    if (grupo.length > 1) grupo.forEach(entrada => entrada.errores.push(`DOI repetido: ${id}.`));
  }
  for (const [id, grupo] of porClave) {
    if (grupo.length > 1) grupo.forEach(entrada => entrada.errores.push(`Clave de cita repetida: ${id}.`));
  }
  for (const grupo of porEdicion.values()) {
    const titulos = [...new Set(grupo.map(entrada => entrada.ficha.proceedingsTitle))];
    if (titulos.length > 1) {
      grupo.forEach(entrada => entrada.errores.push(
        `Títulos de actas distintos para la misma serie y año: ${titulos.join(" | ")}.`
      ));
    }
  }

  for (const [issn, grupo] of porISSN) {
    const nombres = [...new Set(grupo.map(entrada => entrada.ficha.publicationTitle))];
    if (nombres.length > 1) {
      grupo.forEach(entrada => entrada.errores.push(`Mismo ISSN ${issn}, nombres distintos: ${nombres.join(" | ")}.`));
    }
  }
  return new Map(entradas.map(({ ficha, errores }) => [ficha.key, errores]));
}

function camposIniciales(tipo) {
  const campos = ["title", "@autor", "@año", ...(camposPorTipo[tipo] ?? []).map(([campo]) => campo)];
  if (["journalArticle", "conferencePaper", "preprint", "computerProgram", "dataset", "webpage"].includes(tipo)) campos.push("@enlace");
  return campos;
}

function extraerISSN(valor = "") {
  return (valor.toUpperCase().match(/\b\d{4}-?\d{3}[\dX]\b/g) ?? []).map(n => n.replace("-", ""));
}

function perfilInicial() {
  const catalogo = [];
  const siglas = {"Automatica": "AUTO", "Mathematical Programming": "MP", "Operations Research": "OR", "IFAC World Congress": "IFACWC"};
  for (const [tipo, filas] of [["revista", revistas], ["congreso", congresos]]) {
    for (const [nombre, ...alias] of filas) {
      const sigla = siglas[nombre] || alias[0].toUpperCase();
      catalogo.push({id: tipo + "-" + sigla.toLowerCase(), tipo, nombre, sigla, alias, issn: []});
    }
  }
  return {version: 1, campos: {}, catalogo};
}

function validarPerfil(p, esquema) {
  if (p?.version !== 1 || !p.campos || typeof p.campos !== "object" || Array.isArray(p.campos) || !Array.isArray(p.catalogo)) {
    throw Error("El archivo debe ser un perfil BibCheck de versión 1.");
  }
  for (const [tipo, campos] of Object.entries(p.campos)) {
    if (!Object.hasOwn(esquema, tipo) || !Array.isArray(campos) || campos.some(c => !Object.hasOwn(esquema[tipo], c))) {
      throw Error("Tipo o campo desconocido en " + tipo);
    }
  }
  const ids = new Set();
  const nombres = new Map();
  for (const e of p.catalogo) {
    if (!e || !["revista", "congreso"].includes(e.tipo) || ![e.id,e.nombre,e.sigla].every(v => typeof v === "string" && v.trim()) ||
        !Array.isArray(e.alias) || !e.alias.every(v => typeof v === "string" && v.trim()) ||
        !Array.isArray(e.issn) || !e.issn.every(v => typeof v === "string" && /^\d{7}[\dX]$/.test(v))) {
      throw Error("Revisa el nombre, la sigla, los alias y el ISSN de cada publicación.");
    }
    if (ids.has(e.id)) throw Error("Identificador de publicación duplicado.");
    ids.add(e.id);
    for (const v of [e.nombre,e.sigla,...e.alias,...e.issn]) {
      const clave = e.tipo + "/" + identidad(v);
      if (nombres.has(clave) && nombres.get(clave) !== e.id) throw Error("Dos publicaciones comparten «" + v + "».");
      nombres.set(clave,e.id);
    }
  }
  return p;
}
