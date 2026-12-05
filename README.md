# BibCheck

Extensión personal para revisar en Zotero la bibliografía de robótica, automática e investigación operativa. La versión 1.1.1 añade una columna de solo lectura en Mi biblioteca. Identifica datos ausentes, DOI redundantes, variantes de nombres y posibles duplicados.

## Uso

Instala el XPI desde Herramientas → Extensiones → engranaje → Instalar complemento desde archivo. Activa **Revisión bibliográfica** con el menú contextual de las cabeceras. Ordena por la columna y corrige la ficha en Zotero. Desde la versión 1.1.1, Zotero busca las actualizaciones en GitHub Releases. Para pasar de versiones anteriores, instala una vez el XPI de la [última versión](https://github.com/jlaserna/bibcheck/releases/latest).

## Ajustes de BibCheck

En Ajustes → BibCheck selecciona un tipo de entrada y marca los campos que quieres exigir. Cada casilla se guarda al cambiarla. «DOI o URL» admite cualquiera de los dos. La columna se actualiza al cambiar el perfil.

Busca una revista o congreso por nombre, acrónimo, ISSN o alias. Edita sus datos y pulsa **Guardar publicación**. Los alias se escriben uno por línea. Para llevar tus reglas a otro ordenador, usa **Exportar JSON** y después **Importar JSON** en el otro equipo.

## Desarrollo

- [Diseño y criterios de aceptación](docs/diseno.md)
- [Estado del proyecto](docs/status.md)
- [Reglas y catálogo inicial](comprobar-referencias.js)
- [Integración con Zotero](bootstrap.js)
- [Pruebas con referencias ficticias](tests/biblioteca.test.mjs)

Para cambiar una regla, añade un ejemplo que deba producir un aviso y otro que deba aceptarse. Ejecuta las pruebas con Node mediante la orden siguiente.

```sh
node --test
```

Cada mejora entra en una rama corta y pasa las pruebas antes de incorporarse a main. Cada versión lleva una etiqueta y su propio instalador. Para generar el XPI de una revisión confirmada, sustituye HEAD por su etiqueta cuando corresponda.

```sh
git archive --format=zip --output=revision-bibliografica-1.1.1.xpi HEAD manifest.json bootstrap.js comprobar-referencias.js panel.js preferencias.xhtml
```

Para publicar una actualización, cambia la versión del manifiesto y sube su etiqueta estable (por ejemplo, v1.1.1). GitHub Actions construye el XPI desde ese commit y publica el índice updates.json junto al instalador.
