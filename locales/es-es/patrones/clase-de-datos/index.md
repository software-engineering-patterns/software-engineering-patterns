---
title: Clase de datos
slug: clase-de-datos
category: code-smells
kind: code-smell
summary: Una clase que guarda campos y accesores pero ningún comportamiento, mientras la lógica que trabaja sobre sus datos vive en otras clases que la manipulan con detalle.
aliases:
  - Contenedor de datos tonto
  - Data Class
  - Dumb Data Holder
tags:
  - encapsulation
  - domain-modeling
  - refactoring
  - code-quality
related:
  - modelo-de-dominio-anémico
  - envidia-de-funcionalidad
  - tráfico-de-información-privilegiada
  - objeto-de-transferencia-de-datos
  - objeto-de-valor
  - encapsular-registro
  - eliminar-método-de-asignación
  - ordena-no-preguntes
---
# Clase de datos

## Resumen

Una clase de datos tiene campos, getters, setters y nada más. Por sí solo, eso no es un delito. El olor es lo que suele rodearla: otras clases leen sus campos, toman decisiones y escriben los resultados de vuelta, así que las reglas sobre los datos viven en todas partes excepto junto a los datos. Fowler y Beck describen estas clases en *Refactoring* como contenedores de datos tontos que casi con seguridad otras clases están manipulando con demasiado detalle. La corrección es ver quién usa los getters y los setters, y mover ese comportamiento a la clase. La excepción importante es un registro inmutable deliberado que lleva datos entre fases o a través de una frontera, lo cual está bien.

## Síntomas

- Una clase cuyos miembros son todos campos públicos, o campos privados con un getter y un setter cada uno, y ningún método que haga algo.
- Cada campo tiene un setter, incluidos los que nunca deberían cambiar después de la creación (un ID, una fecha de creación, la moneda de un pedido).
- Servicios, managers o funciones utilitarias con el nombre de la clase (`InvoiceService`, `InvoiceUtils`) que contienen la lógica sobre ella.
- El mismo cálculo sobre los datos de la clase (un total, una verificación de vencimiento, una transición de estado) escrito en varios llamadores.
- Llamadores que modifican directamente las colecciones de la clase: `invoice.lines.push(...)`.
- Estados inválidos fáciles de alcanzar, porque nada en la clase impide que un llamador fije `status = "paid"` con `paidAt = null`.
- Del lado del llamador, [Envidia de funcionalidad](../envidia-de-funcionalidad/): funciones que tocan los campos de otro objeto más que los suyos.

## Por qué perjudica

El [encapsulamiento](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming)) es más que esconder campos. Se trata de poner las reglas de ciertos datos junto a esos datos, para que haya un solo lugar que las imponga. Una clase de datos renuncia a ese lugar. Las reglas siguen existiendo, pero están repartidas entre los llamadores, y cada llamador impone su propia versión de ellas.

Eso lleva a tres problemas predecibles. **Las invariantes se rompen**: si cualquier código puede fijar cualquier campo, tarde o temprano algún código fija una combinación que debería ser imposible, y el bug aparece lejos de donde se causó. **La lógica se duplica**: tres servicios calculan cada uno el total de una factura, y uno de ellos olvida el descuento. **Los cambios se esparcen**: cambiar cómo se guardan los datos (una cadena `dueDate` pasa a ser un `Date`) significa editar cada llamador en lugar de una sola clase.

Una clase de datos también debilita el vocabulario de tu código. Un `Invoice` que puede hacer `recordPayment` y contestar `isOverdue` se lee como el negocio. Un `Invoice` con ocho setters se lee como una fila de base de datos, y el lenguaje del negocio migra a servicios procedimentales donde es más difícil de encontrar.

## Causas

- **Diseño que empieza por la base de datos.** Las clases se generan a partir de las tablas, o se escriben a mano para reflejarlas, y el comportamiento se añade «en otro sitio».
- **Frameworks que quieren bolsas de propiedades.** Algunos mapeadores objeto-relacionales y serializadores exigen un constructor sin argumentos y setters públicos, y los equipos toman eso como el modelo para todas las clases.
- **Arquitectura en capas tomada al pie de la letra.** «Las entidades guardan datos; los servicios guardan lógica» se convierte en una regla en lugar de un compromiso, y produce un [Modelo de dominio anémico](../modelo-de-dominio-anémico/).
- **Una clase extraída a medias.** Alguien agrupó campos relacionados en una clase (un buen primer paso) y se detuvo antes de mover el comportamiento.
- **Hábitos funcionales en un diseño de objetos.** Datos simples más funciones es un buen estilo, pero mezclarlo con objetos mutables te da los costes de ambos.

## Ejemplo

Un sistema de facturación tiene una clase `Invoice` que guarda datos, y un `InvoiceService` que le hace todo.

```typescript
export interface InvoiceLine { description: string; quantity: number; unitPriceCents: number }

export class Invoice {
  id = "";
  customerId = "";
  lines: InvoiceLine[] = [];
  taxRate = 0;
  status: "draft" | "issued" | "paid" | "void" = "draft";
  issuedAt: Date | null = null;
  dueAt: Date | null = null;
  paidAt: Date | null = null;
  amountPaidCents = 0;
}

export class InvoiceService {
  total(invoice: Invoice): number {
    const net = invoice.lines.reduce((s, l) => s + l.quantity * l.unitPriceCents, 0);
    return Math.round(net * (1 + invoice.taxRate));
  }

  issue(invoice: Invoice, now: Date): void {
    invoice.status = "issued";
    invoice.issuedAt = now;
    invoice.dueAt = new Date(now.getTime() + 30 * 86_400_000);
  }

  recordPayment(invoice: Invoice, cents: number, now: Date): void {
    invoice.amountPaidCents += cents;
    if (invoice.amountPaidCents >= this.total(invoice)) {
      invoice.status = "paid";
      invoice.paidAt = now;
    }
  }
}

// Somewhere else, in the reminders job:
function isOverdue(invoice: Invoice, now: Date): boolean {
  return invoice.status === "issued" && invoice.dueAt !== null && invoice.dueAt < now;
}

// And in an admin endpoint:
function addLateFee(invoice: Invoice): void {
  invoice.lines.push({ description: "Late fee", quantity: 1, unitPriceCents: 2_500 });
}
```

Nada impide que `addLateFee` cambie una factura que ya se pagó, ni que un llamador pague un borrador, ni que el trabajo de recordatorios y el panel no coincidan en lo que significa «vencida». `recordPayment` confía en que antes se llamó a `issue`. Cada regla es una convención.

Mover el comportamiento a la clase con [Mover función](../mover-función/), esconder los campos con [Encapsular registro](../encapsular-registro/) y [Encapsular colección](../encapsular-colección/), y quitar los setters con [Eliminar método de asignación](../eliminar-método-de-asignación/) te da esto:

```typescript
export interface InvoiceLine { readonly description: string; readonly quantity: number; readonly unitPriceCents: number }

type InvoiceStatus = "draft" | "issued" | "paid" | "void";

export class Invoice {
  readonly #lines: InvoiceLine[] = [];
  #status: InvoiceStatus = "draft";
  #dueAt: Date | null = null;
  #paidAt: Date | null = null;
  #amountPaidCents = 0;

  constructor(
    readonly id: string,
    readonly customerId: string,
    private readonly taxRate: number,
    private readonly paymentTermsDays = 30,
  ) {}

  get status(): InvoiceStatus { return this.#status; }
  get lines(): readonly InvoiceLine[] { return [...this.#lines]; }
  get paidAt(): Date | null { return this.#paidAt; }

  get totalCents(): number {
    const net = this.#lines.reduce((s, l) => s + l.quantity * l.unitPriceCents, 0);
    return Math.round(net * (1 + this.taxRate));
  }

  get balanceCents(): number {
    return Math.max(0, this.totalCents - this.#amountPaidCents);
  }

  addLine(line: InvoiceLine): void {
    if (this.#status === "paid" || this.#status === "void") {
      throw new Error(`Cannot add lines to a ${this.#status} invoice`);
    }
    this.#lines.push(line);
  }

  issue(now: Date): void {
    if (this.#status !== "draft") throw new Error(`Invoice ${this.id} is already ${this.#status}`);
    if (this.#lines.length === 0) throw new Error("Cannot issue an empty invoice");
    this.#status = "issued";
    this.#dueAt = new Date(now.getTime() + this.paymentTermsDays * 86_400_000);
  }

  recordPayment(cents: number, now: Date): void {
    if (this.#status !== "issued") throw new Error(`Cannot pay a ${this.#status} invoice`);
    if (cents <= 0) throw new Error("Payment must be positive");
    this.#amountPaidCents += cents;
    if (this.balanceCents === 0) {
      this.#status = "paid";
      this.#paidAt = now;
    }
  }

  isOverdue(now: Date): boolean {
    return this.#status === "issued" && this.#dueAt !== null && this.#dueAt < now;
  }
}

// Usage
const invoice = new Invoice("INV-2026-0042", "cust-17", 0.2);
invoice.addLine({ description: "Consulting, March", quantity: 12, unitPriceCents: 15_000 });
invoice.issue(new Date("2026-04-01T00:00:00Z"));
if (invoice.isOverdue(new Date("2026-05-15T00:00:00Z"))) {
  invoice.addLine({ description: "Late fee", quantity: 1, unitPriceCents: 2_500 });
}
invoice.recordPayment(invoice.balanceCents, new Date("2026-05-16T00:00:00Z"));
console.log(invoice.status, invoice.paidAt?.toISOString());
```

Los estados imposibles ahora son imposibles: no puedes pagar un borrador, cambiar una factura pagada ni terminar con `status === "paid"` y sin `paidAt`. «Vencida» tiene una sola definición. `InvoiceService` puede seguir existiendo, pero su trabajo se reduce a orquestar: cargar la factura, llamar a uno de sus métodos, guardarla y publicar un evento.

Fíjate en lo que no se hizo. La clase no recibió un método `toPdf` ni `sendEmail`. El renderizado y el envío cambian por razones distintas a las reglas de facturación, así que se quedan en otros módulos que leen la factura a través de sus getters. Curar una clase de datos no significa meter en ella cada función relacionada; ese camino lleva a una [Clase grande](../clase-grande/).

## Refactorizaciones que ayudan

- [Encapsular registro](../encapsular-registro/): reemplaza los campos públicos con accesores para que controles cómo se leen y escriben los datos.
- [Eliminar método de asignación](../eliminar-método-de-asignación/): para los campos que no deberían cambiar después de la construcción, borra el setter y fíjalos en el constructor.
- [Encapsular colección](../encapsular-colección/): devuelve copias o vistas de solo lectura y añade métodos `add` y `remove` que impongan las reglas.
- [Mover función](../mover-función/): mueve a la clase la lógica de los llamadores que usan los getters y los setters.
- [Extraer función](../extraer-función/): cuando solo una parte de la función de un llamador tiene que ver con los datos, extrae primero esa parte y después muévela.
- [Combinar funciones en clase](../combinar-funciones-en-clase/): cuando varias funciones libres operan todas sobre el mismo registro, dales una clase junto con ese registro.

## Cuándo usarlo

Una clase con solo datos es el diseño correcto cuando:

- Es un [Objeto de transferencia de datos](../objeto-de-transferencia-de-datos/) o un tipo de payload de API cuyo trabajo es cruzar una frontera (red, proceso, persistencia) y serializarse. Ponerle comportamiento filtraría lógica de dominio a la capa de transporte.
- Es un resultado intermedio inmutable, como el registro que pasa entre las fases de un cálculo después de [Dividir fase](../dividir-fase/). Fowler lo nombra como el principal caso legítimo.
- Es un [Objeto de valor](../objeto-de-valor/) sin comportamiento significativo más allá de la igualdad, o un registro de configuración que se lee una vez al arrancar.
- El código sigue un estilo funcional deliberado: datos inmutables más funciones puras sobre ellos, sin setters en ningún sitio. Las reglas siguen viviendo en un solo módulo, solo que no en una clase.
- Es un modelo de lectura o una fila de informe que solo alimenta una vista.

## Cuándo no usarlo

Mueve comportamiento a la clase cuando:

- Sus campos son mutables y varias otras clases los modifican.
- Tiene invariantes (transiciones de estado, totales, rangos) que los llamadores imponen hoy, o que no logran imponer.
- El mismo cálculo sobre sus datos aparece en más de un lugar.
- Está en el centro del dominio (un pedido, una cuenta, una factura), donde las reglas de negocio son el sentido del código.

## Patrones relacionados

- [Modelo de dominio anémico](../modelo-de-dominio-anémico/): el antipatrón arquitectónico que resulta cuando la mayoría de las clases del dominio son clases de datos y toda la lógica vive en servicios.
- [Envidia de funcionalidad](../envidia-de-funcionalidad/): el olor espejo del lado del llamador; una función que sigue metiéndose en una clase de datos normalmente pertenece a ella.
- [Tráfico de información privilegiada](../tráfico-de-información-privilegiada/): cuando la manipulación ocurre entre módulos, las clases de datos a menudo son la mercancía que se intercambia.
- [Objeto de transferencia de datos](../objeto-de-transferencia-de-datos/): una clase legítima y deliberada de solo datos en una frontera.
- [Objeto de valor](../objeto-de-valor/): objetos pequeños e inmutables, a menudo centrados en datos, pero con igualdad por valor y validación.
- [Ordena, no preguntes](../ordena-no-preguntes/): la pauta que te dice que le envíes una orden a la factura en lugar de leer sus campos y decidir por ella.
- [Haz irrepresentables los estados ilegales](../haz-irrepresentables-los-estados-ilegales/): un complemento a nivel de tipos del encapsulamiento para prevenir combinaciones inválidas de campos.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018, capítulo 3, «Bad Smells in Code» (escrito con Kent Beck). <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «AnemicDomainModel», martinfowler.com, 2003. <https://martinfowler.com/bliki/AnemicDomainModel.html>
- Martin Fowler, «TellDontAsk», martinfowler.com, 2013. <https://martinfowler.com/bliki/TellDontAsk.html>
- Martin Fowler, catálogo en línea de refactorizaciones, «Encapsulate Record». <https://refactoring.com/catalog/encapsulateRecord.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003.
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008, capítulo 6, «Objects and Data Structures».
- William C. Wake, *Refactoring Workbook*, Addison-Wesley, 2003.
- Wikipedia, «Code smell». <https://en.wikipedia.org/wiki/Code_smell>
