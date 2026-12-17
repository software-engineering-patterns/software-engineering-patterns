---
title: Puente
slug: puente
category: object-oriented-design
kind: pattern
summary: Separa una abstracción de su implementación en dos jerarquías de clases distintas unidas por una referencia, para que cada lado crezca sin multiplicar al otro.
aliases:
  - Manejador/Cuerpo
  - Bridge
  - Handle/Body
tags:
  - gof
  - structural
  - composition
  - decoupling
related:
  - adaptador
  - estrategia
  - fábrica-abstracta
  - explosión-combinatoria
  - jerarquías-de-herencia-paralelas
  - composición-sobre-herencia
  - principio-de-inversión-de-dependencias
  - puente-de-mensajería
---
# Puente

## Resumen

El Puente separa lo que algo hace por sus clientes (la abstracción) de cómo se hace en una plataforma o formato particular (la implementación). Cada lado obtiene su propia jerarquía, y la abstracción guarda una referencia a un objeto de implementación en lugar de heredar de él. Cuando tienes dos dimensiones de variación independientes, el Puente convierte una cuadrícula de M × N subclases en M + N clases.

## También conocido como

Manejador/Cuerpo (Handle/Body). El libro [Design Patterns](https://en.wikipedia.org/wiki/Design_Patterns) lo da como alias, tomado de los modismos de C++ de James Coplien. Quienes programan en C++ también conocen una forma estrecha de él como «pimpl» (puntero a la implementación), una manera de ocultar los miembros privados de una clase detrás de un [puntero opaco](https://en.wikipedia.org/wiki/Opaque_pointer).

## Intención

Desacoplar una abstracción de su implementación para que ambas puedan variar de forma independiente. La palabra clave es *independiente*: esperas agregar nuevas abstracciones y nuevas implementaciones con el tiempo, y no quieres que cada adición en un lado obligue a hacer adiciones en el otro.

## Problema

Tu back office produce informes: facturas, alertas de inventario bajo, resúmenes mensuales de ventas. Los clientes quieren las facturas como HTML en el navegador, el equipo de contabilidad quiere Markdown que pueda pegar en su wiki y el terminal del almacén solo muestra texto plano. La primera versión usaba herencia: `InvoiceReport`, y luego `HtmlInvoiceReport` y `MarkdownInvoiceReport` como subclases que sobrescriben cómo se escriben los encabezados y las tablas.

Funcionó para un informe. Con tres informes y tres formatos tienes nueve clases, y cada una mezcla dos responsabilidades: qué va en el informe (líneas, totales, el umbral de «inventario bajo») y cómo se escribe un encabezado o una tabla en un formato dado. Agregar un formato apto para CSV significa tres clases nuevas. Agregar un informe nuevo significa tres clases nuevas. Corregir un error de escape de HTML significa encontrar cada subclase HTML y esperar que todas hayan construido las tablas de la misma manera. El equipo ha empezado a copiar código entre `HtmlInvoiceReport` y `HtmlLowStockReport`, y las copias ya se han desviado.

Este es el olor [Explosión combinatoria](../explosión-combinatoria/), y las dos familias que deben crecer al mismo paso son un caso de [Jerarquías de herencia paralelas](../jerarquías-de-herencia-paralelas/). La herencia ata las dos dimensiones en tiempo de compilación. Necesitas que se unan en tiempo de ejecución.

## Contexto y fuerzas

- **Varían dos dimensiones.** Los informes cambian porque el negocio cambia; los formatos cambian porque los consumidores cambian. Los dos ritmos de cambio no tienen relación.
- **Las subclases se multiplican.** La herencia solo puede expresar un eje limpiamente. El segundo eje se vuelve un producto cruzado.
- **El lado de la implementación tiene un vocabulario pequeño.** Todo formato puede escribir un encabezado, un párrafo y una tabla. Los informes se construyen con esas primitivas.
- **Los clientes no deberían ver la implementación.** El código que pide una factura no debería necesitar saber qué clase de formato hace el escape.
- **La elección puede ocurrir en tiempo de ejecución.** El formato a menudo viene de un encabezado HTTP `Accept`, de una preferencia del usuario o del dispositivo.
- **La indirección cuesta algo.** Una segunda jerarquía y una referencia entre ambas es más que leer que una sola clase, así que el beneficio tiene que ser real.

## Solución

Divide el diseño en dos jerarquías. La jerarquía de la abstracción describe las operaciones que usan los clientes, expresadas en términos de alto nivel. La jerarquía de la implementación ofrece un conjunto estrecho de operaciones primitivas que cada plataforma o formato implementa. La abstracción guarda una referencia a un implementador (el «puente») y construye su comportamiento de alto nivel a partir de llamadas a esas primitivas.

Los participantes son:

- **Abstracción**: la interfaz que usan los clientes, por ejemplo `Report` con un método `render()`. Guarda una referencia a un implementador.
- **Abstracciones refinadas**: variantes de la abstracción, como `InvoiceReport` y `LowStockReport`. Agregan o cambian comportamiento de alto nivel usando solo las primitivas del implementador.
- **Implementador**: la interfaz de las primitivas, por ejemplo `DocumentFormat` con `heading`, `paragraph`, `table` y `document`. No tiene que reflejar la interfaz de la abstracción; normalmente es de más bajo nivel.
- **Implementadores concretos**: `HtmlFormat`, `MarkdownFormat`, `PlainTextFormat`.

El mecanismo es la composición de objetos ordinaria, por eso el Puente se cita a menudo como caso de libro de [Composición sobre herencia](../composición-sobre-herencia/). También aplica el [Principio de inversión de dependencias](../principio-de-inversión-de-dependencias/): los informes dependen de la abstracción `DocumentFormat`, nunca de detalles de HTML o Markdown.

## Estructura

```mermaid
classDiagram
    class Report {
        <<abstract>>
        #format: DocumentFormat
        +render() RenderedDocument
        #compose()* string[]
    }
    class InvoiceReport {
        #compose() string[]
    }
    class LowStockReport {
        #compose() string[]
    }
    class DocumentFormat {
        <<interface>>
        +heading(text, level) string
        +paragraph(text) string
        +table(columns, rows) string
        +document(title, blocks) string
    }
    class HtmlFormat
    class MarkdownFormat
    class PlainTextFormat
    Report <|-- InvoiceReport
    Report <|-- LowStockReport
    Report o--> DocumentFormat : bridge
    DocumentFormat <|.. HtmlFormat
    DocumentFormat <|.. MarkdownFormat
    DocumentFormat <|.. PlainTextFormat
```

El lado izquierdo crece cuando el negocio necesita un informe nuevo; el lado derecho crece cuando un consumidor necesita un formato nuevo. La única flecha de agregación entre `Report` y `DocumentFormat` es el puente. Un cliente elige una clase de informe y un objeto de formato y los conecta en el momento de la construcción, así que tres informes y tres formatos necesitan seis clases, no nueve, y un cuarto de cualquiera de los dos agrega una sola clase.

## Ejemplo

El implementador es una interfaz pequeña y sin estado. Cada método devuelve un fragmento de cadena, lo que permite compartir sin riesgo los objetos de formato entre solicitudes.

```typescript
type Cell = string | number;

interface DocumentFormat {
  readonly mediaType: string;
  heading(text: string, level: 1 | 2 | 3): string;
  paragraph(text: string): string;
  table(columns: readonly string[], rows: readonly (readonly Cell[])[]): string;
  document(title: string, blocks: readonly string[]): string;
}

const HTML_ENTITIES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => HTML_ENTITIES[c] ?? c);

class HtmlFormat implements DocumentFormat {
  readonly mediaType = "text/html";
  heading(text: string, level: 1 | 2 | 3) { return `<h${level}>${escapeHtml(text)}</h${level}>`; }
  paragraph(text: string) { return `<p>${escapeHtml(text)}</p>`; }
  table(columns: readonly string[], rows: readonly (readonly Cell[])[]) {
    const head = columns.map((c) => `<th>${escapeHtml(c)}</th>`).join("");
    const body = rows
      .map((r) => `<tr>${r.map((c) => `<td>${escapeHtml(String(c))}</td>`).join("")}</tr>`)
      .join("");
    return `<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
  }
  document(title: string, blocks: readonly string[]) {
    return `<!doctype html><html><head><title>${escapeHtml(title)}</title></head><body>${blocks.join("\n")}</body></html>`;
  }
}

class MarkdownFormat implements DocumentFormat {
  readonly mediaType = "text/markdown";
  heading(text: string, level: 1 | 2 | 3) { return `${"#".repeat(level)} ${text}`; }
  paragraph(text: string) { return text; }
  table(columns: readonly string[], rows: readonly (readonly Cell[])[]) {
    const line = (cells: readonly Cell[]) => `| ${cells.join(" | ")} |`;
    return [line(columns), line(columns.map(() => "---")), ...rows.map(line)].join("\n");
  }
  document(_title: string, blocks: readonly string[]) { return blocks.join("\n\n") + "\n"; }
}

class PlainTextFormat implements DocumentFormat {
  readonly mediaType = "text/plain";
  heading(text: string, level: 1 | 2 | 3) {
    return level === 1 ? `${text.toUpperCase()}\n${"=".repeat(text.length)}` : text.toUpperCase();
  }
  paragraph(text: string) { return text; }
  table(columns: readonly string[], rows: readonly (readonly Cell[])[]) {
    const all = [columns, ...rows].map((r) => r.map(String));
    const widths = columns.map((_, i) => Math.max(...all.map((r) => r[i]?.length ?? 0)));
    return all.map((r) => r.map((c, i) => c.padEnd(widths[i]!)).join("  ")).join("\n");
  }
  document(_title: string, blocks: readonly string[]) { return blocks.join("\n\n") + "\n"; }
}
```

El lado de la abstracción sabe de facturas y niveles de inventario y nada de corchetes angulares ni de barras verticales. La clase base ofrece un auxiliar de más alto nivel, `section`, construido con dos primitivas:

```typescript
interface RenderedDocument { mediaType: string; body: string }

abstract class Report {
  constructor(protected readonly format: DocumentFormat) {}

  render(): RenderedDocument {
    return { mediaType: this.format.mediaType, body: this.format.document(this.title(), this.compose()) };
  }

  protected section(title: string, ...paragraphs: string[]): string[] {
    return [this.format.heading(title, 2), ...paragraphs.map((p) => this.format.paragraph(p))];
  }

  protected abstract title(): string;
  protected abstract compose(): string[];
}

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const money = (cents: number) => usd.format(cents / 100);

interface InvoiceLine { sku: string; description: string; quantity: number; unitPriceCents: number }
interface Invoice { number: string; customer: string; issuedOn: string; lines: InvoiceLine[] }

class InvoiceReport extends Report {
  constructor(format: DocumentFormat, private readonly invoice: Invoice) { super(format); }

  protected title() { return `Invoice ${this.invoice.number}`; }

  protected compose(): string[] {
    const { invoice, format } = this;
    const total = invoice.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
    return [
      format.heading(this.title(), 1),
      format.paragraph(`Billed to ${invoice.customer} on ${invoice.issuedOn}.`),
      format.table(
        ["SKU", "Item", "Qty", "Amount"],
        invoice.lines.map((l) => [l.sku, l.description, l.quantity, money(l.quantity * l.unitPriceCents)]),
      ),
      ...this.section("Total due", `${money(total)}, payable within 30 days.`),
    ];
  }
}

interface StockLevel { sku: string; onHand: number; reorderPoint: number }

class LowStockReport extends Report {
  constructor(format: DocumentFormat, private readonly levels: StockLevel[], private readonly warehouse: string) {
    super(format);
  }

  protected title() { return `Low stock: ${this.warehouse}`; }

  protected compose(): string[] {
    const low = this.levels.filter((l) => l.onHand <= l.reorderPoint);
    if (low.length === 0) return [this.format.heading(this.title(), 1), this.format.paragraph("Nothing to reorder.")];
    return [
      this.format.heading(this.title(), 1),
      this.format.table(["SKU", "On hand", "Reorder at"], low.map((l) => [l.sku, l.onHand, l.reorderPoint])),
    ];
  }
}
```

En el borde, una sola búsqueda elige el implementador, y cualquier informe se puede emparejar con cualquier formato:

```typescript
const formats = new Map<string, DocumentFormat>(
  [new HtmlFormat(), new MarkdownFormat(), new PlainTextFormat()].map((f) => [f.mediaType, f]),
);

function negotiate(accept: string | undefined): DocumentFormat {
  const wanted = (accept ?? "").split(",").map((t) => t.split(";")[0]!.trim());
  return wanted.map((t) => formats.get(t)).find((f) => f !== undefined) ?? formats.get("text/plain")!;
}

const invoice: Invoice = {
  number: "INV-2041",
  customer: "Northwind Cafe",
  issuedOn: "2026-11-30",
  lines: [
    { sku: "BEAN-1KG", description: "Espresso beans, 1 kg", quantity: 6, unitPriceCents: 2_400 },
    { sku: "FILTER-100", description: "Paper filters", quantity: 2, unitPriceCents: 650 },
  ],
};

const forBrowser = new InvoiceReport(negotiate("text/html,application/xhtml+xml"), invoice).render();
const forWiki = new InvoiceReport(negotiate("text/markdown"), invoice).render();
const forTerminal = new LowStockReport(
  negotiate(undefined),
  [{ sku: "BEAN-1KG", onHand: 4, reorderPoint: 10 }, { sku: "FILTER-100", onHand: 80, reorderPoint: 20 }],
  "Reno DC",
).render();

console.log(forWiki.body);
// # Invoice INV-2041
//
// Billed to Northwind Cafe on 2026-11-30.
//
// | SKU | Item | Qty | Amount |
// ...
```

Agregar un formato de «pegado en hoja de cálculo» al estilo CSV es una clase nueva. Agregar un informe de devoluciones es una clase nueva. Ningún cambio toca al otro lado, y una corrección del escape de HTML vive en exactamente un método.

## Cuándo usarlo

- Una clase varía a lo largo de dos ejes independientes (qué hace y en qué plataforma, proveedor, formato o dispositivo lo hace), y las subclases producirían un producto cruzado.
- Quieres elegir o cambiar la implementación en tiempo de ejecución, por ejemplo a partir de la configuración, la negociación de contenido o el sistema operativo anfitrión.
- Quieres aislar a los clientes de los cambios de implementación, incluidas las recompilaciones o reconstrucciones, como en el modismo pimpl de C++ o en un SDK público que oculta su transporte.
- Varias abstracciones deben compartir un mismo objeto de implementación, como muchas instancias de informes reutilizando un formato sin estado.
- Estás diseñando por adelantado una capa de portabilidad: sistemas de ventanas, motores de almacenamiento, controladores de bases de datos, proveedores de pago con un conjunto común de primitivas.

## Cuándo no usarlo

- Solo hay una dimensión de variación. Si los formatos varían pero los informes no, solo necesitas una [Estrategia](../estrategia/) o una interfaz simple.
- Las dos interfaces existentes ya están escritas y simplemente son incompatibles. Hacer que funcionen juntas después del hecho es un [Adaptador](../adaptador/), no un Puente.
- Solo hay una implementación y ninguna segunda creíble. Un puente hacia un solo implementador es indirección sin recompensa.
- No es posible hacer comunes las primitivas. Si cada implementación necesita un conjunto distinto de operaciones, la interfaz del implementador o crece hasta la unión de todo (y la mayoría de los métodos lanzan «no soportado») o se encoge hasta volverse inútil.
- El rendimiento es crítico en un bucle ajustado y la llamada virtual o la asignación extra es medible. Es raro, pero ocurre en rutas críticas de renderizado y análisis.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| M + N clases en lugar de M × N | Dos jerarquías y una referencia entre ellas son más difíciles de captar a primera vista |
| La abstracción y la implementación evolucionan y se publican de forma independiente | Diseñar por adelantado un buen conjunto de primitivas exige conocer de verdad las implementaciones |
| La implementación se puede elegir e intercambiar en tiempo de ejecución | La interfaz de mínimo común denominador puede ocultar funcionalidades exclusivas de una implementación |
| Los detalles de implementación quedan ocultos a los clientes | La depuración atraviesa una capa extra de delegación |
| Los implementadores concretos se pueden compartir y probar de forma aislada | Es fácil aplicarlo de más donde bastaría un solo eje |

La tensión central está entre la flexibilidad de dos ejes libres y la dificultad de elegir la costura correcta. El Puente solo compensa si la interfaz del implementador capta lo que cada implementación genuinamente puede hacer. Elige primitivas pequeñas y componibles (encabezado, párrafo, tabla), deja que la abstracción construya un comportamiento más rico encima y acepta que una funcionalidad que solo una implementación soporta quizá necesite una capacidad opcional en lugar de un método obligatorio.

## Notas de implementación

- **Diseña el implementador en torno a primitivas, no en torno a la abstracción.** Si a `DocumentFormat` le crece un método `renderInvoice`, el puente se ha colapsado de nuevo en una sola dimensión.
- **Maneja explícitamente las capacidades opcionales.** Expón un objeto de capacidades o métodos opcionales (`pageBreak?(): string`) y deja que la abstracción se degrade con elegancia, en lugar de lanzar errores desde métodos no soportados.
- **Mantén sin estado a los implementadores cuando puedas.** Los implementadores sin estado se pueden compartir libremente entre abstracciones y solicitudes. Si un implementador debe guardar estado (un búfer, una conexión), crea uno por instancia de la abstracción o pasa una fábrica.
- **Elige el implementador en un solo lugar.** Una tabla de búsqueda, una fábrica o una [Fábrica abstracta](../fábrica-abstracta/) que produzca un conjunto compatible de implementadores mantiene la elección fuera del código de negocio.
- **En TypeScript, el implementador puede ser un objeto simple.** Un objeto literal que satisfaga `DocumentFormat` funciona igual que una clase, lo que hace triviales los dobles de prueba: un formato que registra y devuelve cadenas etiquetadas te permite verificar la estructura de un informe sin analizar HTML.
- **No lo confundas con el patrón de mensajería.** El [Puente de mensajería](../puente-de-mensajería/) de la integración empresarial conecta dos sistemas de mensajería para que los mensajes fluyan entre ellos. Comparte el nombre y nada más.
- **Llegar por refactorización.** Cuando encuentres una jerarquía de subclases que varía en dos ejes, [Reemplazar subclase con delegado](../reemplazar-subclase-con-delegado/) saca un eje a su propia jerarquía, que es la primera mitad de introducir un puente.

## Usos conocidos

- El libro Design Patterns describe la abstracción del sistema de ventanas del toolkit ET++, donde `Window` delega en una implementación de ventana específica de la plataforma.
- Los componentes de AWT de Java delegan en objetos «pares» nativos (las interfaces `java.awt.peer`) para que la misma abstracción `Button` funcione en varios sistemas de ventanas.
- JDBC permite que el código de aplicación use `Connection`, `Statement` y `ResultSet` mientras los controladores de cada proveedor aportan la implementación, y el controlador se elige en tiempo de ejecución a partir de la URL de conexión.
- El modismo pimpl de C++, muy usado en Qt (su «d-pointer») para conservar la compatibilidad binaria entre versiones de la biblioteca.
- Los modelos de controladores de dispositivos de los sistemas operativos, donde una interfaz genérica de dispositivo de bloques o de red se implementa por cada fabricante de hardware.

## Patrones relacionados

- [Adaptador](../adaptador/): hace que interfaces existentes y sin relación trabajen juntas después de diseñadas; el Puente se diseña por adelantado para que dos jerarquías puedan variar.
- [Estrategia](../estrategia/): intercambia un algoritmo detrás de una interfaz; el Puente tiene toda una jerarquía de abstracciones del otro lado de la referencia, y su implementador ofrece primitivas en lugar de un algoritmo.
- [Fábrica abstracta](../fábrica-abstracta/): puede crear y configurar un implementador compatible para un puente, por ejemplo todos los widgets de una plataforma.
- [Explosión combinatoria](../explosión-combinatoria/): el olor que el Puente elimina cuando dos ejes se multiplican en subclases.
- [Jerarquías de herencia paralelas](../jerarquías-de-herencia-paralelas/): un olor relacionado; el Puente reemplaza las subclases al mismo paso por una referencia.
- [Composición sobre herencia](../composición-sobre-herencia/): el principio detrás de unir los dos lados en tiempo de ejecución.
- [Principio de inversión de dependencias](../principio-de-inversión-de-dependencias/): la abstracción depende de la interfaz del implementador, no de plataformas concretas.
- [Puente de mensajería](../puente-de-mensajería/): un patrón de integración empresarial sin relación con un nombre parecido.

## Referencias y lecturas adicionales

- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. La entrada original del catálogo para Bridge.
- James O. Coplien, *Advanced C++ Programming Styles and Idioms*, Addison-Wesley, 1992. El origen del modismo Handle/Body.
- Herb Sutter, *Exceptional C++*, Addison-Wesley, 1999. Trata el modismo pimpl y su cortafuegos de compilación.
- Eric Freeman y Elisabeth Robson, *Head First Design Patterns*, 2.ª edición, O'Reilly Media, 2020. Bridge aparece en el apéndice de patrones restantes.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. Ver «Replace Subclass with Delegate». <https://martinfowler.com/books/refactoring.html>
- Refactoring.Guru, «Bridge». <https://refactoring.guru/design-patterns/bridge>
- Wikipedia, «Bridge pattern». <https://en.wikipedia.org/wiki/Bridge_pattern>
