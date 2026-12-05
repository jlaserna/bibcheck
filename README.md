# BibCheck

Extensión personal para revisar en Zotero la bibliografía de robótica, automática e investigación operativa. La versión 1.0.1 añade una columna de solo lectura en Mi biblioteca. Identifica datos ausentes, DOI redundantes, variantes de nombres y posibles duplicados.

## Uso

Instala el XPI desde Herramientas → Extensiones → engranaje → Instalar complemento desde archivo. Activa **Revisión bibliográfica** con el menú contextual de las cabeceras. Ordena por la columna y corrige la ficha en Zotero. Las actualizaciones del XPI son manuales.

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
git archive --format=zip --output=revision-bibliografica-1.0.1.xpi HEAD manifest.json bootstrap.js comprobar-referencias.js
```
