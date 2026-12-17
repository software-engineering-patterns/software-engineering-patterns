---
title: Constructor
slug: constructor
category: object-oriented-design
kind: pattern
summary: Separa la construcción paso a paso de un objeto complejo de su representación final, para que los mismos pasos produzcan resultados válidos y a menudo inmutables.
aliases:
  - Builder
tags:
  - gof
  - creational
  - immutability
  - fluent-api
related:
  - fábrica-abstracta
  - método-de-fábrica
  - interfaz-fluida
  - objeto-inmutable
  - compuesto
  - introducir-objeto-parámetro
  - lista-de-parámetros-larga
  - estado-de-tipo
---
# Constructor

## Resumen

El Constructor traslada la construcción de un objeto complicado a un objeto aparte que reúne las partes un paso a la vez y produce el resultado al final. Quienes lo llaman fijan solo lo que necesitan, en un orden legible, y el constructor verifica que el conjunto sea válido antes de entregarlo. Los mismos pasos de construcción también pueden dirigir distintos constructores para producir distintas representaciones de la misma cosa.

## Intención

Separar la construcción de un objeto complejo de su representación, de modo que el mismo proceso de construcción pueda crear distintas representaciones. Esa es la redacción del libro [Design Patterns](https://en.wikipedia.org/wiki/Design_Patterns). En el código cotidiano, una segunda intención se ha vuelto igual de común: construir un objeto con muchas partes opcionales sin un constructor que nadie pueda leer y sin exponer un objeto a medio construir.

## Problema

Estás escribiendo el módulo de facturación para un negocio de suscripciones. Una factura tiene un cliente, una moneda, una fecha de emisión, una fecha de vencimiento derivada de las condiciones de pago, una o más líneas, descuentos opcionales, un número de orden de compra opcional, configuración de impuestos y notas. Algunos campos dependen de otros: la fecha de vencimiento sale de la fecha de emisión y las condiciones, el descuento no puede superar el subtotal y cada línea debe usar la moneda de la factura.

El primer intento es un constructor:

```typescript
const invoice = new Invoice("cus_88", "USD", new Date(), 30, lines, undefined, 0.0725, undefined, "Thanks!", true);
```

Nadie puede saber qué significan `30`, `0.0725` o `true` sin abrir la clase. Intercambiar dos números compila sin problema. Agregar un campo implica tocar cada lugar de llamada. Este es el olor [Lista de parámetros larga](../lista-de-parámetros-larga/), y su remedio habitual en el código Java antiguo, el "constructor telescópico" (una cadena de sobrecargas con cada vez más parámetros), solo lo esconde.

El segundo intento hace todo mutable y usa setters. Ahora puede existir una factura sin líneas, con una fecha de vencimiento anterior a la de emisión o con una moneda que cambia después de agregar líneas. Cada consumidor tiene que volver a verificar la validez, y una factura configurada a medias puede colarse en el generador de PDF si alguien olvida un setter.

Luego finanzas pide los mismos datos de factura generados como PDF, como documento XML de facturación electrónica para un portal gubernamental y como resumen en texto plano por correo. El código que recorre la factura y emite encabezados, líneas y totales es el mismo cada vez; solo cambia el formato de salida.

## Contexto y fuerzas

- **Muchas partes, la mayoría opcionales.** Un constructor con una docena de argumentos posicionales es ilegible y frágil.
- **El objeto terminado debe ser válido y, de preferencia, inmutable.** Quieres verificar las invariantes una vez, al crearlo, y no en cada uso.
- **La construcción tiene un orden o reglas.** Algunas partes dependen de otras y algunas combinaciones son ilegales.
- **Los mismos pasos de ensamblado pueden apuntar a salidas distintas.** Un documento, un correo y un archivo de datos pueden construirse con el mismo recorrido sobre los datos.
- **La legibilidad en el lugar de llamada importa.** El código de construcción se lee mucho más de lo que se escribe, con frecuencia en pruebas.
- **Los tipos adicionales cuestan algo.** Un constructor duplica la superficie de la clase que construye.

## Solución

Crea un objeto constructor que acumule partes mediante métodos con nombre y exponga un método final `build()` (o `getResult()`). `build()` valida el estado acumulado y devuelve el producto terminado, normalmente un [objeto inmutable](https://en.wikipedia.org/wiki/Immutable_object). El constructor del producto puede entonces ser privado o recibir un solo registro ya validado.

Los participantes del GoF son:

- **Constructor**: la interfaz que declara los pasos de construcción, como `addHeader`, `addLine`, `addTotals`.
- **Constructores concretos**: implementan los pasos para una representación y exponen el resultado, como `TextStatementBuilder` y `HtmlStatementBuilder`.
- **Director**: opcional; conoce el orden de los pasos y guía a cualquier constructor a través de ellos.
- **Producto**: el objeto que se construye.

La forma moderna más común, popularizada por *Effective Java* de Joshua Bloch, elimina el director y la interfaz del constructor. Hay un constructor por producto, sus métodos devuelven `this` para que las llamadas se encadenen en una [Interfaz fluida](../interfaz-fluida/), y `build()` es la única puerta donde ocurre la validación. Ambas formas comparten la idea central: la construcción es una responsabilidad propia, separada del producto.

## Estructura

```mermaid
classDiagram
    class StatementDirector {
        +render(invoice, builder)
    }
    class StatementBuilder {
        <<interface>>
        +header(invoice)
        +line(item)
        +totals(invoice)
        +result() string
    }
    class TextStatementBuilder
    class HtmlStatementBuilder
    class InvoiceBuilder {
        +forCustomer(id) InvoiceBuilder
        +addLine(line) InvoiceBuilder
        +dueInDays(n) InvoiceBuilder
        +build() Invoice
    }
    class Invoice {
        <<immutable>>
    }
    StatementDirector --> StatementBuilder : drives
    StatementBuilder <|.. TextStatementBuilder
    StatementBuilder <|.. HtmlStatementBuilder
    InvoiceBuilder ..> Invoice : creates
```

El diagrama muestra ambas formas. A la derecha, `InvoiceBuilder` reúne las partes y crea una `Invoice` inmutable solo cuando `build()` tiene éxito. A la izquierda, el director conoce el orden de un estado de cuenta (encabezado, cada línea, totales) y guía a cualquier `StatementBuilder` que reciba; cada constructor concreto convierte los mismos pasos en una representación distinta.

## Ejemplo

Primero la forma fluida. El producto es un valor congelado cuyo constructor es privado, así que la única manera de obtener uno es a través del constructor.

```typescript
type Currency = "USD" | "EUR" | "GBP";

interface InvoiceLine { readonly sku: string; readonly description: string; readonly quantity: number; readonly unitPriceCents: number }

class Invoice {
  private constructor(
    readonly customerId: string,
    readonly currency: Currency,
    readonly issuedOn: Date,
    readonly dueOn: Date,
    readonly lines: readonly InvoiceLine[],
    readonly discountCents: number,
    readonly taxRate: number,
    readonly purchaseOrder: string | undefined,
  ) {
    Object.freeze(this);
  }

  get subtotalCents(): number {
    return this.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }
  get totalCents(): number {
    const taxable = this.subtotalCents - this.discountCents;
    return taxable + Math.round(taxable * this.taxRate);
  }

  static builder(customerId: string, currency: Currency): InvoiceBuilder {
    return new InvoiceBuilder(customerId, currency);
  }

  /** @internal Only InvoiceBuilder calls this. */
  static fromBuilder(b: Omit<Invoice, "subtotalCents" | "totalCents">): Invoice {
    return new Invoice(b.customerId, b.currency, b.issuedOn, b.dueOn, b.lines, b.discountCents, b.taxRate, b.purchaseOrder);
  }
}

class InvoiceBuilder {
  private issuedOn = new Date();
  private termsDays = 30;
  private readonly lines: InvoiceLine[] = [];
  private discountCents = 0;
  private taxRate = 0;
  private purchaseOrder: string | undefined;

  constructor(private readonly customerId: string, private readonly currency: Currency) {}

  issuedAt(date: Date): this { this.issuedOn = date; return this; }
  dueInDays(days: number): this { this.termsDays = days; return this; }
  withTaxRate(rate: number): this { this.taxRate = rate; return this; }
  withPurchaseOrder(po: string): this { this.purchaseOrder = po; return this; }
  withDiscount(cents: number): this { this.discountCents = cents; return this; }

  addLine(sku: string, description: string, quantity: number, unitPriceCents: number): this {
    if (!Number.isInteger(quantity) || quantity <= 0) throw new RangeError(`Invalid quantity for ${sku}: ${quantity}`);
    this.lines.push(Object.freeze({ sku, description, quantity, unitPriceCents }));
    return this;
  }

  build(): Invoice {
    if (this.lines.length === 0) throw new Error("An invoice needs at least one line");
    const subtotal = this.lines.reduce((s, l) => s + l.quantity * l.unitPriceCents, 0);
    if (this.discountCents < 0 || this.discountCents > subtotal) throw new RangeError("Discount must be between 0 and the subtotal");
    if (this.taxRate < 0 || this.taxRate > 0.5) throw new RangeError(`Implausible tax rate: ${this.taxRate}`);

    const dueOn = new Date(this.issuedOn);
    dueOn.setUTCDate(dueOn.getUTCDate() + this.termsDays);

    return Invoice.fromBuilder({
      customerId: this.customerId,
      currency: this.currency,
      issuedOn: new Date(this.issuedOn),
      dueOn,
      lines: [...this.lines],
      discountCents: this.discountCents,
      taxRate: this.taxRate,
      purchaseOrder: this.purchaseOrder,
    });
  }
}
```

El lugar de llamada se lee como una descripción de la factura, y cada argumento queda etiquetado por el método por el que pasa:

```typescript
const invoice = Invoice.builder("cus_88", "USD")
  .issuedAt(new Date("2026-03-01T00:00:00Z"))
  .dueInDays(15)
  .addLine("PLAN-PRO", "Pro plan, March", 1, 4_900)
  .addLine("SEAT", "Additional seats", 3, 1_200)
  .withDiscount(500)
  .withTaxRate(0.08)
  .withPurchaseOrder("PO-7731")
  .build();

console.log(invoice.dueOn.toISOString().slice(0, 10), invoice.totalCents); // 2026-03-16 8640
```

El código de pruebas es el que más se beneficia. Un constructor de datos de prueba con valores predeterminados razonables permite que cada prueba declare solo lo que le importa: `anInvoice().withDiscount(10_000).build()` se lee como "una factura cuyo descuento es demasiado grande" y falla en `build()` con un mensaje claro.

Ahora la forma del GoF, para el requisito de "representaciones distintas". El director es dueño del orden de los pasos; cada constructor es dueño de un formato.

```typescript
interface StatementBuilder {
  header(invoice: Invoice): void;
  line(line: InvoiceLine, currency: Currency): void;
  totals(invoice: Invoice): void;
  result(): string;
}

const money = (cents: number, currency: Currency) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency }).format(cents / 100);

class TextStatementBuilder implements StatementBuilder {
  private readonly out: string[] = [];
  header(inv: Invoice) { this.out.push(`Invoice for ${inv.customerId}, due ${inv.dueOn.toDateString()}`); }
  line(l: InvoiceLine, c: Currency) { this.out.push(`  ${l.quantity} x ${l.description.padEnd(24)} ${money(l.quantity * l.unitPriceCents, c)}`); }
  totals(inv: Invoice) { this.out.push(`Total: ${money(inv.totalCents, inv.currency)}`); }
  result() { return this.out.join("\n"); }
}

class HtmlStatementBuilder implements StatementBuilder {
  private readonly rows: string[] = [];
  private head = "";
  private foot = "";
  private static esc(s: string) { return s.replace(/[&<>"]/g, (ch) => `&#${ch.charCodeAt(0)};`); }
  header(inv: Invoice) { this.head = `<h1>Invoice for ${HtmlStatementBuilder.esc(inv.customerId)}</h1>`; }
  line(l: InvoiceLine, c: Currency) {
    this.rows.push(`<tr><td>${l.quantity}</td><td>${HtmlStatementBuilder.esc(l.description)}</td><td>${money(l.quantity * l.unitPriceCents, c)}</td></tr>`);
  }
  totals(inv: Invoice) { this.foot = `<p><strong>Total: ${money(inv.totalCents, inv.currency)}</strong></p>`; }
  result() { return `${this.head}<table>${this.rows.join("")}</table>${this.foot}`; }
}

function renderStatement(invoice: Invoice, builder: StatementBuilder): string {
  builder.header(invoice);
  for (const l of invoice.lines) builder.line(l, invoice.currency);
  builder.totals(invoice);
  return builder.result();
}

const emailBody = renderStatement(invoice, new TextStatementBuilder());
const portalHtml = renderStatement(invoice, new HtmlStatementBuilder());
```

Agregar un formato XML de facturación electrónica significa un constructor nuevo. El recorrido sobre la factura, que en sistemas reales crece con secciones para impuestos, descuentos e instrucciones de pago, se queda en un solo lugar.

## Cuándo usarlo

- Un objeto tiene muchos campos opcionales, o varios campos del mismo tipo que es fácil intercambiar por accidente.
- El objeto terminado debe ser inmutable y quieres validar las reglas entre campos una vez, antes de que exista.
- La construcción ocurre por etapas, posiblemente repartida entre varias funciones o guiada por una entrada analizada, y un objeto a medio construir no debe escaparse.
- El mismo proceso de ensamblado debe producir varias representaciones (texto, HTML, XML, un árbol sintáctico, una cadena SQL).
- Construyes fixtures de prueba con muchos valores predeterminados y quieres que cada prueba sobrescriba solo lo que le concierne.
- Construyes un árbol, como un [Compuesto](../compuesto/) de elementos de menú o una consulta, donde las llamadas anidadas al constructor reflejan la estructura.

## Cuándo no usarlo

- El objeto tiene tres o cuatro campos obligatorios y ninguno opcional. Un constructor o una función de fábrica es más corto e igual de claro.
- Los objetos literales de TypeScript ya resuelven tu problema. Un solo objeto de opciones con propiedades con nombre y tipo (ver [Introducir objeto parámetro](../introducir-objeto-parámetro/)) da lugares de llamada legibles sin una segunda clase, y el constructor todavía puede validar.
- El objeto es un simple registro de datos sin invariantes. Un constructor agrega ceremonia sin ganar seguridad.
- Necesitas elegir entre familias de productos en lugar de ensamblar un producto. Eso es [Fábrica abstracta](../fábrica-abstracta/).
- El constructor solo envolvería setters sobre un objeto mutable. Eso es, en el mejor de los casos, una [Interfaz fluida](../interfaz-fluida/) y no da ninguno de los beneficios de la validación.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Lugares de llamada legibles; cada valor tiene nombre | Una segunda clase que escribir y mantener sincronizada con el producto |
| La validación ocurre una vez, en `build()`, así que los productos siempre son válidos | Los campos obligatorios faltantes a menudo se descubren en tiempo de ejecución, no de compilación |
| Los productos pueden ser inmutables sin constructores enormes | Los constructores son mutables y normalmente no es seguro compartirlos entre hilos o solicitudes |
| Los mismos pasos pueden producir representaciones distintas | La forma con director e interfaz de constructor agrega indirección para salidas simples |
| Excelente para datos de prueba con valores predeterminados | Es fácil abusar de él para objetos que un objeto literal describiría |

La tensión central está entre la seguridad y la ceremonia. Un constructor convierte la construcción en un proceso protegido y legible y permite que el producto se mantenga inmutable y válido, a costa de duplicar la forma del producto en otra clase. En TypeScript, donde los objetos de opciones con nombre son baratos y se verifican por tipo, la vara para usar un constructor es más alta que en Java: recurre a él cuando la construcción tiene reglas reales, etapas reales o varias salidas, no solo muchos campos.

## Notas de implementación

- **Los campos obligatorios van en el constructor del Constructor.** `Invoice.builder(customerId, currency)` no se puede llamar sin ellos, así que el compilador atrapa lo que de otro modo atraparía `build()`.
- **Constructores con estado de tipo.** Para garantías más estrictas, codifica el avance en los tipos para que `build()` solo exista una vez que ocurrieron los pasos obligatorios. Este es el patrón [Estado de tipo](../estado-de-tipo/); es poderoso y también más difícil de leer, así que resérvalo para API públicas.
- **Copia al construir.** Copia arreglos y fechas dentro del producto, como hace el ejemplo. De lo contrario, nuevas llamadas al constructor pueden mutar un objeto que ya entregaste.
- **Decide si un constructor es reutilizable.** Reinícialo en `build()`, documenta que puede construir muchos productos o lanza un error en una segunda llamada. Compartir en silencio los arreglos internos es el error clásico.
- **Devuelve `this` con el tipo polimórfico `this`** para que las subclases de un constructor conserven sus propios métodos en una cadena.
- **Evita los "constructores dios".** Si un constructor tiene cuarenta métodos, el producto probablemente hace demasiado; considera dividirlo con [Extraer clase](../extraer-clase/).
- **El director es opcional.** Usa uno cuando varias salidas comparten un recorrido no trivial; de lo contrario, deja que quienes llaman guíen al constructor directamente.

## Usos conocidos

- `StringBuilder` de Java y `StringBuilder` de .NET ensamblan una cadena inmutable a partir de muchas partes agregadas.
- `java.net.http.HttpRequest.newBuilder()` de Java construye solicitudes HTTP inmutables; Protocol Buffers genera un constructor para cada tipo de mensaje en Java.
- La anotación `@Builder` de Project Lombok genera constructores al estilo de Bloch para clases de Java.
- Los constructores de consultas como Knex.js y jOOQ ensamblan sentencias SQL paso a paso y las generan para distintos dialectos de bases de datos.
- El ejemplo que motiva el patrón en el libro Design Patterns es un lector de RTF que actúa como director y guía convertidores que producen texto plano, TeX o un widget de texto editable.

## Patrones relacionados

- [Fábrica abstracta](../fábrica-abstracta/): devuelve productos terminados de una familia en una llamada; el Constructor ensambla un producto a lo largo de varias llamadas.
- [Método de fábrica](../método-de-fábrica/): un solo paso de creación elegido por una subclase; un constructor puede llamar métodos de fábrica para sus partes.
- [Interfaz fluida](../interfaz-fluida/): el estilo encadenado que usan la mayoría de los constructores; la fluidez es un estilo, mientras que el Constructor trata de separar la construcción.
- [Objeto inmutable](../objeto-inmutable/): el producto habitual de un constructor, que es mutable para que el producto no tenga que serlo.
- [Compuesto](../compuesto/): los constructores son una forma común de ensamblar árboles compuestos.
- [Introducir objeto parámetro](../introducir-objeto-parámetro/): la alternativa más ligera cuando solo necesitas argumentos con nombre.
- [Lista de parámetros larga](../lista-de-parámetros-larga/): el olor que con más frecuencia motiva un constructor.
- [Estado de tipo](../estado-de-tipo/): hace que los pasos del constructor se verifiquen por tipo para que no se puedan construir objetos incompletos.

## Referencias y lecturas adicionales

- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. La entrada original del catálogo para Builder.
- Joshua Bloch, *Effective Java*, 3.ª edición, Addison-Wesley, 2018. Ítem 2, "Consider a builder when faced with many constructor parameters".
- Steve Freeman y Nat Pryce, *Growing Object-Oriented Software, Guided by Tests*, Addison-Wesley, 2009. Muestra constructores de datos de prueba en la práctica.
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004. Ver "Encapsulate Composite with Builder".
- Martin Fowler, "FluentInterface", 2005. <https://martinfowler.com/bliki/FluentInterface.html>
- Eric Freeman y Elisabeth Robson, *Head First Design Patterns*, 2.ª edición, O'Reilly Media, 2020. Builder aparece en el apéndice de patrones restantes.
- Refactoring.Guru, "Builder". <https://refactoring.guru/design-patterns/builder>
- Wikipedia, "Builder pattern". <https://en.wikipedia.org/wiki/Builder_pattern>
