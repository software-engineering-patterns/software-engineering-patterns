---
title: Vista de transformación
slug: vista-de-transformación
category: enterprise-application
kind: pattern
summary: Genera la salida recorriendo los datos del dominio elemento por elemento y aplicando una regla de transformación a cada tipo de elemento, en lugar de llenar una plantilla con forma de página.
aliases:
  - Vista transformadora
  - Vista XSLT
  - Transform View
  - Transformer View
  - XSLT View
tags:
  - web
  - presentation
  - rendering
  - xslt
  - poeaa
related:
  - vista-de-plantilla
  - vista-en-dos-pasos
  - visitante
  - intérprete
  - compuesto
  - modelo-vista-controlador
  - tuberías-y-filtros
---
# Vista de transformación

## Resumen

La vista de transformación produce la salida procesando los datos de entrada, un elemento a la vez, y aplicando una regla por cada tipo de elemento que encuentra. No hay una plantilla con forma de página; hay un conjunto de transformaciones, una por tipo de elemento, y la estructura de la salida sigue la estructura de la entrada. XSLT es la implementación clásica, y hoy te encuentras la misma idea cada vez que un árbol de texto enriquecido o de Markdown se genera mediante un mapa de renderizadores de nodos.

## También conocido como

Vista transformadora (Transformer View), vista XSLT (XSLT View). En los sistemas de contenido, el conjunto de reglas a menudo se llama serializador, mapa de renderizadores o conjunto de renderizadores de nodos.

## Intención

Convertir los datos del dominio en presentación transformando cada elemento de la entrada según reglas indexadas por tipo de elemento, para que la salida se adapte a cualquier estructura que tenga la entrada.

## Problema

El equipo de contenido de una tienda escribe las descripciones de los productos en un editor estructurado. Una descripción no es una cadena plana: es un árbol de encabezados, párrafos, listas con viñetas, texto enfatizado, enlaces a otros productos, tablas de tallas y recuadros destacados como «Instrucciones de cuidado» o «Aviso de retiro». Cada página de producto, la app móvil, el boletín por correo y el feed del marketplace deben mostrar estas descripciones.

El primer intento usó una [Vista de plantilla](../vista-de-plantilla/) para la página de producto. Funcionó para un layout fijo, pero la estructura de una descripción no es fija: una tiene tres párrafos, otra un encabezado, una lista anidada dentro de un recuadro y una tabla. La plantilla se llenó de bucles sobre «bloques» y una larga cadena de condicionales `if block.type === ...`, cada rama con su propio bucle anidado para los hijos. Luego el equipo de correo necesitó las mismas descripciones con estilos en línea y sin iconos en los recuadros, y el feed del marketplace necesitó texto plano. Cada salida copió la cadena de condicionales. Un tipo de bloque nuevo, «vídeo incrustado», tuvo que agregarse en cuatro lugares, y en dos se olvidó, lo que eliminó en silencio el vídeo del boletín.

La forma de la salida depende de la forma de la entrada. Una plantilla con forma de página es la herramienta equivocada para eso.

## Contexto y fuerzas

- **La estructura de la entrada varía.** Los documentos, los árboles de contenido y los datos jerárquicos tienen anidamiento arbitrario y un conjunto abierto de tipos de elementos.
- **Varias salidas comparten una entrada.** HTML para la web, HTML con estilos en línea para el correo, texto plano para los feeds y quizá PDF.
- **Las reglas son locales.** Cómo generar un elemento de lista rara vez depende de algo más que el elemento de lista y sus hijos.
- **Los elementos desconocidos ocurren.** El contenido creado por un editor más nuevo puede contener tipos que un renderizador más viejo nunca ha visto.
- **Legibilidad de la salida.** Con una plantilla puedes ver la página; con transformaciones ves reglas, y la página final solo surge cuando se ejecutan.
- **El escape y la seguridad siguen importando.** Los nodos de texto de los editores deben escaparse, y los enlaces deben validarse.

## Solución

Escribe una transformación por cada tipo de elemento de entrada. El renderizador recorre el árbol de entrada. Para cada nodo busca la regla del tipo de ese nodo, y la regla produce la salida del nodo, normalmente transformando de forma recursiva los hijos del nodo y envolviendo el resultado. La salida completa es la composición de esas salidas pequeñas.

Los participantes son:

- **Modelo de entrada**: un árbol de elementos tipados, a menudo una estructura [Compuesto](../compuesto/) como un documento XML, un [árbol de sintaxis abstracta](https://en.wikipedia.org/wiki/Abstract_syntax_tree) o un modelo de contenido JSON.
- **Reglas de transformación**: una función por tipo de elemento, cada una produce la salida de su elemento y delega los hijos de vuelta al recorrido.
- **Transformador**: el motor que recorre la entrada, selecciona las reglas y une los resultados. En XSLT es el procesador que aplica plantillas por patrón de coincidencia.
- **Regla de respaldo**: qué hacer con un tipo de elemento que no tiene regla.

La descripción de Fowler en *Patterns of Enterprise Application Architecture* contrasta directamente las dos familias. Una [Vista de plantilla](../vista-de-plantilla/) se organiza alrededor de la salida: escribes la página y atraes datos hacia ella. Una vista de transformación se organiza alrededor de la entrada: visitas cada pieza de datos y empujas hacia fuera lo que debería llegar a ser. Ninguna es mejor en general; encajan en formas distintas de problema.

La vista de transformación es cercana en espíritu a [Visitante](../visitante/) y a [Intérprete](../intérprete/): los tres recorren una estructura y hacen algo por cada tipo de nodo. La diferencia es el propósito. Visitante es una forma general de agregar operaciones a una estructura de objetos; Intérprete evalúa un lenguaje; la vista de transformación convierte específicamente datos en presentación.

## Estructura

```mermaid
flowchart TB
    D[Input tree] --> W[Transformer]
    W -->|node.type = heading| R1[heading rule]
    W -->|node.type = paragraph| R2[paragraph rule]
    W -->|node.type = list| R3[list rule]
    W -->|unknown type| R4[fallback rule]
    R3 -->|children| W
    R1 --> O[Output fragments]
    R2 --> O
    R3 --> O
    R4 --> O
```

El transformador recibe el nodo raíz y despacha según su tipo. Una regla que tiene hijos, como una lista o un recuadro destacado, vuelve a llamar al transformador por cada hijo, así que la recursión sigue el anidamiento de la entrada. Los fragmentos se devuelven hacia arriba y se unen. Cambiar el conjunto de reglas cambia el formato de salida sin tocar la entrada ni el recorrido.

## Ejemplo

La descripción del producto llega como un árbol de contenido JSON. Una tabla de reglas tipada asocia cada tipo de nodo con una función de generación. Los tipos mapeados de TypeScript hacen que el compilador exija que cada tipo de nodo tenga una regla.

```typescript
type Inline =
  | { type: "text"; value: string }
  | { type: "emphasis"; children: Inline[] }
  | { type: "strong"; children: Inline[] }
  | { type: "productLink"; sku: string; children: Inline[] };

type Block =
  | { type: "heading"; level: 2 | 3; children: Inline[] }
  | { type: "paragraph"; children: Inline[] }
  | { type: "list"; ordered: boolean; items: Block[][] }
  | { type: "callout"; tone: "info" | "warning"; title: string; children: Block[] }
  | { type: "sizeChart"; columns: string[]; rows: string[][] };

type ContentNode = Inline | Block;
type NodeOf<T extends ContentNode["type"]> = Extract<ContentNode, { type: T }>;

interface Transformer {
  node(n: ContentNode): string;
  all(nodes: readonly ContentNode[]): string;
}

type RuleSet = { [T in ContentNode["type"]]: (node: NodeOf<T>, t: Transformer) => string };

function createTransformer(rules: RuleSet): Transformer {
  const t: Transformer = {
    node(n) {
      const rule = rules[n.type] as (node: ContentNode, t: Transformer) => string;
      return rule(n, t);
    },
    all(nodes) {
      return nodes.map((n) => t.node(n)).join("");
    },
  };
  return t;
}

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
```

Ahora dos conjuntos de reglas: uno para el sitio web y otro para el feed del marketplace, que necesita texto plano. Cada regla gestiona exactamente un elemento y delega los hijos de vuelta al transformador.

```typescript
const productUrl = (sku: string) => `/products/${encodeURIComponent(sku)}`;

export const webHtmlRules: RuleSet = {
  text: (n) => escapeHtml(n.value),
  emphasis: (n, t) => `<em>${t.all(n.children)}</em>`,
  strong: (n, t) => `<strong>${t.all(n.children)}</strong>`,
  productLink: (n, t) => `<a href="${productUrl(n.sku)}">${t.all(n.children)}</a>`,
  heading: (n, t) => `<h${n.level}>${t.all(n.children)}</h${n.level}>`,
  paragraph: (n, t) => `<p>${t.all(n.children)}</p>`,
  list: (n, t) => {
    const tag = n.ordered ? "ol" : "ul";
    return `<${tag}>${n.items.map((item) => `<li>${t.all(item)}</li>`).join("")}</${tag}>`;
  },
  callout: (n, t) =>
    `<aside class="callout callout-${n.tone}" role="note"><h4>${escapeHtml(n.title)}</h4>${t.all(n.children)}</aside>`,
  sizeChart: (n) => {
    const head = n.columns.map((c) => `<th scope="col">${escapeHtml(c)}</th>`).join("");
    const body = n.rows.map((r) => `<tr>${r.map((c) => `<td>${escapeHtml(c)}</td>`).join("")}</tr>`).join("");
    return `<table class="size-chart"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
  },
};

export const plainTextRules: RuleSet = {
  text: (n) => n.value,
  emphasis: (n, t) => t.all(n.children),
  strong: (n, t) => t.all(n.children).toUpperCase(),
  productLink: (n, t) => t.all(n.children),
  heading: (n, t) => `${t.all(n.children)}\n\n`,
  paragraph: (n, t) => `${t.all(n.children)}\n\n`,
  list: (n, t) =>
    n.items.map((item, i) => `${n.ordered ? `${i + 1}.` : "-"} ${t.all(item).trim()}\n`).join("") + "\n",
  callout: (n, t) => `${n.title.toUpperCase()}: ${t.all(n.children)}`,
  sizeChart: (n) => [n.columns, ...n.rows].map((r) => r.join(" | ")).join("\n") + "\n\n",
};
```

Usarlo es una línea por formato de salida. La misma descripción alimenta a ambos.

```typescript
const description: Block[] = [
  { type: "heading", level: 2, children: [{ type: "text", value: "Trail Runner 3" }] },
  {
    type: "paragraph",
    children: [
      { type: "text", value: "A lightweight shoe for " },
      { type: "emphasis", children: [{ type: "text", value: "technical terrain" }] },
      { type: "text", value: ". Pair it with our " },
      { type: "productLink", sku: "SOCK-MERINO-M", children: [{ type: "text", value: "merino socks" }] },
      { type: "text", value: "." },
    ],
  },
  {
    type: "callout",
    tone: "info",
    title: "Care instructions",
    children: [{ type: "paragraph", children: [{ type: "text", value: "Hand wash cold. Air dry away from heat." }] }],
  },
  { type: "sizeChart", columns: ["US", "EU", "cm"], rows: [["9", "42.5", "27"], ["10", "44", "28"]] },
];

const web = createTransformer(webHtmlRules).all(description);
const feed = createTransformer(plainTextRules).all(description).trim();
```

Cuando el equipo de contenido agrega un bloque «videoEmbed», lo agregas a la unión `Block`, y el compilador se niega a compilar hasta que cada conjunto de reglas tenga una regla `videoEmbed`. El bug de la eliminación silenciosa de la primera versión se convierte en un error de compilación. Cada regla son unas cuantas líneas y se puede probar unitariamente con un solo nodo.

## Cuándo usarlo

- La entrada es un árbol o un documento cuya estructura varía: texto enriquecido, Markdown, documentos XML, bloques de un gestor de contenido o configuración anidada.
- Necesitas varios formatos de salida a partir de la misma entrada, como HTML web, HTML para correo, texto plano y un feed.
- Las reglas son naturalmente locales a cada tipo de elemento y no necesitan saber mucho de la página que las rodea.
- La entrada ya es XML y tu plataforma tiene buen soporte para XSLT, así que la transformación puede ser declarativa.
- Quieres una garantía, en tiempo de compilación o a nivel de esquema, de que cada tipo de elemento tiene una forma de generarse.

## Cuándo no usarlo

- La salida tiene un layout fijo y diseñado (un panel, una factura, una página de pago) con datos vertidos en espacios. Una [Vista de plantilla](../vista-de-plantilla/) es mucho más fácil de leer y diseñar.
- Quienes diseñan son dueños del marcado y necesitan ver la página en un solo archivo. Un conjunto de reglas dispersa la página en muchas funciones pequeñas.
- La transformación necesita mucho contexto entre elementos, como numeración, tablas de contenido o notas al pie que se refieren entre sí. Las transformaciones pueden hacerlo, pero necesitarás varias pasadas o estado acumulado, y la simplicidad desaparece.
- Te tienta introducir XSLT solo por introducirlo en un stack sin XML. La curva de aprendizaje y el coste de las herramientas rara vez valen la pena.
- Necesitas un layout para todo el sitio alrededor del contenido transformado. Combínala con una [Vista en dos pasos](../vista-en-dos-pasos/) en lugar de enterrar el layout en las reglas.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| La salida se adapta de forma natural a entradas con estructura arbitraria | La página final no se ve en ninguna parte del código fuente |
| Cada regla es pequeña, local y fácil de probar | A quienes diseñan les cuesta editar los conjuntos de reglas |
| Los formatos de salida nuevos son conjuntos de reglas nuevos, sin cambios en la entrada | Las funcionalidades entre elementos necesitan pasadas extra o estado |
| Las tablas de reglas tipadas o los esquemas pueden garantizar que cada elemento se gestione | XSLT, el motor clásico, tiene una curva de aprendizaje empinada y una sintaxis verbosa |
| Evita las plantillas cargadas de lógica y llenas de verificaciones de tipo | La recursión profunda en documentos muy grandes necesita cuidado |

La tensión central es la visibilidad contra la adaptabilidad. Una plantilla te muestra la página, que es exactamente lo que quieres cuando la página tiene un diseño fijo. La vista de transformación te muestra las reglas, que es exactamente lo que quieres cuando la entrada decide la forma. Si te encuentras escribiendo condicionales de despacho por tipo dentro de una plantilla, la entrada está guiando la salida y deberías cambiar a transformaciones. Si te encuentras escribiendo transformaciones cuya salida es una sola página fija, vuelve a las plantillas.

## Notas de implementación

- **Haz explícito el respaldo.** Decide si los tipos de nodo desconocidos deberían lanzar un error, no generar nada o generar sus hijos. En producción, generar los hijos con una advertencia registrada suele ser la opción más amable.
- **Escapa en las reglas hoja.** Los nodos de texto y los valores de atributos son los únicos lugares por donde el texto de las personas usuarias entra a la salida; escapa ahí, una sola vez.
- **Valida los enlaces.** Las reglas que emiten URLs deberían construirlas, como hace `productUrl`, en lugar de copiar entradas arbitrarias a atributos `href`.
- **Prefiere el tipado exhaustivo.** Un tipo mapeado sobre una unión discriminada, como en el ejemplo, convierte una regla faltante en un error de compilación.
- **Planifica pronto las necesidades de varias pasadas.** Si necesitas una tabla de contenido o notas al pie, agrega una primera pasada que las reúna en un objeto de contexto que se pase a las reglas.
- **Detalles de XSLT.** Con XSLT, `xsl:apply-templates` es la llamada recursiva de «transforma a mis hijos» y `xsl:template match=` declara una regla. Los navegadores exponen una API `XSLTProcessor`, aunque el procesamiento del lado del servidor es más común.

## Usos conocidos

- XSLT, un estándar del W3C, se diseñó exactamente para esto: transformar documentos XML haciendo coincidir plantillas con elementos. Las cadenas de herramientas de DocBook usan hojas de estilo XSLT para producir HTML y salida impresa a partir de una sola fuente.
- Los procesadores de Markdown del ecosistema unified (remark y rehype) analizan hacia árboles de sintaxis y generan la salida mediante manejadores por nodo.
- Los editores de texto enriquecido y los sistemas de contenido headless suelen incluir renderizadores que asocian cada tipo de bloque o marca con un componente o una función HTML; Portable Text de Sanity es un ejemplo documentado.
- Pandoc convierte entre formatos de documento leyendo hacia un árbol de documento abstracto y escribiendo con un escritor específico del formato por tipo de nodo.

## Patrones relacionados

- [Vista de plantilla](../vista-de-plantilla/): la alternativa guiada por la salida; elígela para layouts fijos.
- [Vista en dos pasos](../vista-en-dos-pasos/): a menudo se construye con dos transformaciones, una que produce una página lógica y otra que produce HTML.
- [Visitante](../visitante/): un mecanismo general orientado a objetos para operaciones por tipo de nodo sobre una estructura.
- [Intérprete](../intérprete/): recorre un árbol para evaluar un lenguaje en lugar de para generar su salida.
- [Compuesto](../compuesto/): la estructura habitual del árbol de entrada.
- [Modelo-vista-controlador](../modelo-vista-controlador/): la vista de transformación es una forma de implementar la vista.
- [Tuberías y filtros](../tuberías-y-filtros/): las transformaciones se encadenan de forma natural en pipelines de transformaciones sucesivas.

## Referencias y lecturas adicionales

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, capítulo 14, «Web Presentation Patterns». <https://martinfowler.com/books/eaa.html>
- Martin Fowler, «Transform View», catálogo de PoEAA. <https://martinfowler.com/eaaCatalog/transformView.html>
- W3C, «XSL Transformations (XSLT) Version 3.0», W3C Recommendation, 2017. <https://www.w3.org/TR/xslt-30/>
- Michael Kay, *XSLT 2.0 and XPath 2.0 Programmer's Reference*, 4.ª edición, Wiley/Wrox, 2008.
- MDN Web Docs, «XSLTProcessor». <https://developer.mozilla.org/en-US/docs/Web/API/XSLTProcessor>
- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994 (Visitor e Interpreter).
- Pandoc, «Pandoc User's Guide». <https://pandoc.org/MANUAL.html>
- Wikipedia, «XSLT». <https://en.wikipedia.org/wiki/XSLT>
