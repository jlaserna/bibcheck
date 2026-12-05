# Diseño de la biblioteca

## Perfil configurable

En los ajustes de Zotero, BibCheck ofrecerá un selector de tipo documental y una lista de campos obtenida del esquema del propio Zotero. Para cada tipo se podrán elegir campos obligatorios, opcionales y combinaciones como DOI o URL. Los avisos dirán qué falta y cómo corregirlo. Un artículo en publicación anticipada puede carecer de volumen y páginas. Un resumen y las notas del lector se conservan. Los cambios de perfil recalcularán la columna y podrán exportarse e importarse como JSON versionado entre equipos.

## Catálogo de publicaciones

Cada revista o serie de congresos tendrá un identificador estable, nombre oficial, acrónimo para claves, alias e identificadores bibliográficos disponibles. El catálogo inicial y las personalizaciones usarán JSON. El panel permitirá buscar, añadir y editar entradas, comprobar alias ambiguos y previsualizar las fichas afectadas. En una comunicación, la serie y el título de las actas de esa edición son campos distintos. El fichero de referencia distingue cvpr, cvprold y cvprws. Un taller tendrá identidad propia y el catálogo conservará los nombres históricos de las actas.

## Claves de cita

Patrón inicial configurable: apellido del primer autor + acrónimo del catálogo + año, en minúsculas. Ejemplo: zengcvpr2017. Usar el apellido de la ficha completo, con tratamiento explícito de partículas, diacríticos y autores corporativos. Permitir una palabra del título para documentos sin publicación periódica. Mostrar una vista previa cuando falte un componente. Resolver colisiones con sufijos estables a, b, etc. Guardar la clave aceptada en el campo nativo de Zotero. Un cambio de patrón solo propone claves para las fichas existentes y requiere aceptación para sustituir una clave en uso. La clave exportada debe coincidir con la que acepta la orden cite en un proyecto de Overleaf.

## Intercambio BibTeX

Antes de importar, interpretar el archivo con un lector BibTeX y revisar macros, concatenaciones y referencias cruzadas. Señalar qué entrada usa un símbolo ausente. Conservar la clave original cuando esté disponible. La exportación de una selección debe materializar los nombres y los datos heredados, conservar capitalización significativa, autores, DOI, localizadores y metadatos representables. Señalar cualquier campo relevante que el formato elegido no pueda representar. Una referencia con booktitle = CVPR debe poder exportarse sola, reimportarse en una biblioteca vacía y compilar en un proyecto LaTeX sin glorified.bib. Comprobar por separado la sincronización nativa de Overleaf y la ruta mediante archivo.

## Duplicados

Comparar primero DOI normalizado, incluidos prefijos de URL, mayúsculas y espacios externos. Usar tipo, título, autores y año para proponer coincidencias sin DOI. La clave interna de Zotero identifica la ficha y permite abrirla. Dos fichas diferentes pueden representar el mismo artículo. Antes de importar, ofrecer reutilizar la ficha existente. En la biblioteca, mostrar ambas para revisión y delegar la fusión confirmada en Zotero para conservar adjuntos, notas y colecciones. Un preprint y el artículo publicado pueden conservarse como versiones relacionadas.

## Kindle

El servicio kindle-bridge del NAS mantiene la entrega, los reintentos y la vuelta del PDF anotado. La interfaz compartida es la etiqueta a-kindle. Si interesa un acceso directo en BibCheck, bastará una acción que añada esa etiqueta a las fichas seleccionadas.
