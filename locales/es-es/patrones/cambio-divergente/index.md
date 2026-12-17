---
title: Cambio divergente
slug: cambio-divergente
category: code-smells
kind: code-smell
summary: Un módulo se sigue editando por varias razones sin relación, una señal de que mezcla responsabilidades que deberían vivir por separado.
aliases:
  - Divergent Change
tags:
  - refactoring
  - cohesion
  - modularity
  - maintainability
related:
  - cirugía-de-escopeta
  - clase-grande
  - objeto-dios
  - principio-de-responsabilidad-única
  - principio-de-cierre-común
  - alta-cohesión
  - dividir-fase
  - extraer-clase
---
# Cambio divergente

## Resumen

El cambio divergente es el olor que notas cuando un módulo cambia por muchas razones distintas. Abres la misma clase para ajustar una consulta a la base de datos el lunes, una regla fiscal el martes y la disposición de un informe el miércoles, y cada vez tienes que esquivar el código que pertenece a las otras dos responsabilidades. Martin Fowler y Kent Beck le pusieron nombre en *Refactoring*: un módulo que se cambia de formas divergentes. La cura es separar las responsabilidades para que cada tipo de cambio tenga exactamente un hogar.

## Síntomas

- Cuando describes un cambio reciente a una clase, dices «tuve que cambiar X ahí», y X es un tema distinto cada semana: el esquema, las reglas de precios, el formato de exportación, el cliente de la API.
- La clase importa de capas sin relación a la vez: un driver de base de datos, una tabla de reglas del dominio, una biblioteca de plantillas o de formato, un cliente HTTP.
- Sus métodos caen en grupos que nunca se llaman entre sí y nunca comparten campos. Un grupo toca los campos A y B, otro toca C y D.
- Distintas personas, o distintos equipos, editan el mismo archivo para distintos interesados, y se encuentran en conflictos de merge aunque su trabajo no tenga relación.
- En el historial del [control de versiones](https://en.wikipedia.org/wiki/Version_control), los commits que tocan el archivo tienen mensajes que abarcan varias funcionalidades o áreas de negocio, y pocos commits tocan solo una parte de forma consistente.
- Las pruebas de la clase necesitan una preparación elaborada para responsabilidades que no le importan a la prueba. Una prueba de una regla fiscal tiene que simular una conexión a la base de datos; una prueba de disposición tiene que proporcionar tasas de impuestos.
- Dudas antes de cada edición porque no estás seguro de cuál de los muchos trabajos de la clase podría alterar el cambio.

El diagnóstico más rápido es una pregunta que Fowler sugiere en espíritu: «Si agrego una base de datos nueva, cambio estos tres métodos; si agrego un instrumento financiero nuevo, cambio estos cuatro». Cuando puedes ordenar los métodos de un módulo en listas así, encontraste las costuras por donde dividirlo.

## Por qué perjudica

El costo del cambio divergente viene de la baja [cohesión](https://en.wikipedia.org/wiki/Cohesion_(computer_science)). Un módulo cuyas partes sirven a propósitos distintos obliga a cada lector y a cada editor a cargar en la cabeza todos esos propósitos, aunque solo le importe uno.

- **Cada cambio tiene un radio de impacto mayor del que debería.** Querías ajustar una tasa de impuesto, pero el archivo también guarda SQL y lógica de renderizado, así que la revisión de código debe verificar que nada más se haya movido. El riesgo es real: las variables locales y las funciones auxiliares compartidas facilitan el acoplamiento accidental entre responsabilidades.
- **Cambiar de contexto es caro.** Para cambiar una responsabilidad primero la tienes que encontrar entre las otras. Mientras más responsabilidades guarda un módulo, más tarda esa búsqueda y más fácil es editar el lugar equivocado.
- **Probar se vuelve más difícil.** Las pruebas unitarias de una responsabilidad arrastran colaboradores de las otras. Las pruebas se vuelven lentas, frágiles y llenas de mocks que existen solo porque la clase hace demasiado.
- **El trabajo en paralelo choca.** Dos desarrolladores que trabajan en funcionalidades sin relación necesitan editar el mismo archivo, así que serializan su trabajo o resuelven conflictos que nunca debieron haber ocurrido.
- **La reutilización se bloquea.** No puedes reutilizar el cálculo de impuestos en un flujo de checkout nuevo sin arrastrar también el acceso a la base de datos y el renderizado de HTML que viven a su lado.

Este es el problema que el [Principio de responsabilidad única](../principio-de-responsabilidad-única/) describe desde el otro lado. Robert C. Martin define una responsabilidad como una razón para cambiar, ligada a un grupo de personas que pide ese cambio. El cambio divergente es lo que observas en el código cuando un módulo le responde a varios de esos grupos a la vez.

## Causas

- **Crecimiento por acumulación.** Una clase empieza pequeña y enfocada. Cada requisito nuevo le agrega «nada más un método más» al lugar que ya tiene los datos, y después de un año le sirve a cinco amos.
- **Organizar por datos en lugar de por cambio.** Todo lo relacionado con las facturas va a `InvoiceService` porque trata de facturas, aunque cargar, ponerle precio e imprimir una factura cambian por razones distintas y a ritmos distintos.
- **Faltan capas.** En una base de código sin una división clara entre persistencia, lógica de dominio y presentación, las tres terminan en cualquier clase que maneje una solicitud.
- **Presión de las fechas límite.** Agregarle una rama a un método existente es más rápido que diseñar un colaborador nuevo, y nadie vuelve a dividirlo.
- **Miedo a las clases pequeñas.** Algunos equipos tratan muchos módulos pequeños como una sobrecarga, así que amontonan responsabilidades en unos cuantos grandes que se sienten más fáciles de encontrar.

## Ejemplo

Aquí está un servicio de facturas en un sistema de facturación. Carga una factura de la base de datos, calcula los impuestos y genera el resultado como HTML o CSV. Cada uno de esos tres pasos cambia por una razón distinta: el esquema, la ley fiscal y las preferencias de informes de finanzas.

```typescript
interface Db {
  query<T>(sql: string, params: unknown[]): Promise<T[]>;
}

interface InvoiceRow { id: string; customer_name: string; country: string; issued_at: string }
interface LineRow {
  description: string;
  quantity: number;
  unit_price_cents: number;
  category: "standard" | "reduced" | "exempt";
}

export class InvoiceService {
  constructor(private readonly db: Db) {}

  async renderInvoice(invoiceId: string, format: "html" | "csv"): Promise<string> {
    // Persistence: changes when the schema changes.
    const [invoice] = await this.db.query<InvoiceRow>(
      "SELECT id, customer_name, country, issued_at FROM invoices WHERE id = $1",
      [invoiceId],
    );
    if (!invoice) throw new Error(`Invoice ${invoiceId} not found`);
    const lines = await this.db.query<LineRow>(
      "SELECT description, quantity, unit_price_cents, category FROM invoice_lines WHERE invoice_id = $1",
      [invoiceId],
    );

    // Tax: changes when tax law changes.
    let netCents = 0;
    let taxCents = 0;
    for (const line of lines) {
      const lineNet = line.quantity * line.unit_price_cents;
      netCents += lineNet;
      let rate = 0;
      if (invoice.country === "DE") rate = line.category === "reduced" ? 0.07 : line.category === "exempt" ? 0 : 0.19;
      if (invoice.country === "FR") rate = line.category === "reduced" ? 0.055 : line.category === "exempt" ? 0 : 0.2;
      taxCents += Math.round(lineNet * rate);
    }

    // Presentation: changes when finance wants a new layout.
    const money = (cents: number) => (cents / 100).toFixed(2);
    if (format === "csv") {
      const rows = lines.map((l) => `${l.description},${l.quantity},${money(l.unit_price_cents)}`);
      return ["description,quantity,unit_price", ...rows, `TOTAL,,${money(netCents + taxCents)}`].join("\n");
    }
    return `<h1>Invoice ${invoice.id}</h1><p>${invoice.customer_name}</p>` +
      `<p>Net ${money(netCents)} Tax ${money(taxCents)} Total ${money(netCents + taxCents)}</p>`;
  }
}
```

Haz las tres preguntas. Renombrar una columna toca el primer bloque. Una categoría nueva de tasa reducida en Francia toca el segundo. Una solicitud de exportación a PDF toca el tercero. Los tres caen en el mismo método, así que las tres revisiones deben leerlo completo, y una prueba de impuestos necesita una base de datos falsa.

La refactorización aplica [Dividir fase](../dividir-fase/) para convertir el método en un pipeline (cargar, poner precio, renderizar) con una estructura de datos intermedia explícita, y luego [Extraer clase](../extraer-clase/) para darle a cada fase su propio hogar.

```typescript
// Domain model shared by the phases.
export type TaxCategory = "standard" | "reduced" | "exempt";
export interface InvoiceLine { description: string; quantity: number; unitPriceCents: number; category: TaxCategory }
export interface Invoice { id: string; customerName: string; country: string; issuedAt: Date; lines: InvoiceLine[] }
export interface PricedInvoice { invoice: Invoice; netCents: number; taxCents: number; totalCents: number }

// Phase 1: persistence. Only schema changes come here.
export class InvoiceRepository {
  constructor(private readonly db: Db) {}

  async findById(id: string): Promise<Invoice> {
    const [row] = await this.db.query<InvoiceRow>(
      "SELECT id, customer_name, country, issued_at FROM invoices WHERE id = $1",
      [id],
    );
    if (!row) throw new Error(`Invoice ${id} not found`);
    const lines = await this.db.query<LineRow>(
      "SELECT description, quantity, unit_price_cents, category FROM invoice_lines WHERE invoice_id = $1",
      [id],
    );
    return {
      id: row.id,
      customerName: row.customer_name,
      country: row.country,
      issuedAt: new Date(row.issued_at),
      lines: lines.map((l) => ({
        description: l.description,
        quantity: l.quantity,
        unitPriceCents: l.unit_price_cents,
        category: l.category,
      })),
    };
  }
}

// Phase 2: tax rules. Pure, so tests need no database.
const VAT_RATES: Record<string, Record<TaxCategory, number>> = {
  DE: { standard: 0.19, reduced: 0.07, exempt: 0 },
  FR: { standard: 0.2, reduced: 0.055, exempt: 0 },
};

export function priceInvoice(invoice: Invoice): PricedInvoice {
  const rates = VAT_RATES[invoice.country];
  let netCents = 0;
  let taxCents = 0;
  for (const line of invoice.lines) {
    const lineNet = line.quantity * line.unitPriceCents;
    netCents += lineNet;
    taxCents += Math.round(lineNet * (rates?.[line.category] ?? 0));
  }
  return { invoice, netCents, taxCents, totalCents: netCents + taxCents };
}

// Phase 3: presentation. One renderer per format.
export interface InvoiceRenderer { render(priced: PricedInvoice): string }
const money = (cents: number) => (cents / 100).toFixed(2);

export const htmlRenderer: InvoiceRenderer = {
  render: ({ invoice, netCents, taxCents, totalCents }) =>
    `<h1>Invoice ${invoice.id}</h1><p>${invoice.customerName}</p>` +
    `<p>Net ${money(netCents)} Tax ${money(taxCents)} Total ${money(totalCents)}</p>`,
};

export const csvRenderer: InvoiceRenderer = {
  render: ({ invoice, totalCents }) =>
    [
      "description,quantity,unit_price",
      ...invoice.lines.map((l) => `${l.description},${l.quantity},${money(l.unitPriceCents)}`),
      `TOTAL,,${money(totalCents)}`,
    ].join("\n"),
};

// The orchestrator is now three lines that read like the business process.
export class InvoiceService {
  constructor(private readonly repository: InvoiceRepository) {}

  async renderInvoice(invoiceId: string, renderer: InvoiceRenderer): Promise<string> {
    const invoice = await this.repository.findById(invoiceId);
    return renderer.render(priceInvoice(invoice));
  }
}

// Usage
declare const db: Db;
const service = new InvoiceService(new InvoiceRepository(db));
const csv = await service.renderInvoice("INV-2026-0042", csvRenderer);
console.log(csv);
```

Ahora renombrar una columna toca solo `InvoiceRepository`, la tasa francesa nueva toca solo `VAT_RATES`, y una exportación a PDF es un `InvoiceRenderer` nuevo sin ediciones al código existente. Las reglas fiscales se pueden probar con un literal de objeto simple. Fíjate en que el código refactorizado es más largo. Eso es normal: pagaste unas cuantas líneas de estructura para hacer más pequeño y más seguro cada cambio futuro.

## Refactorizaciones que ayudan

- [Dividir fase](../dividir-fase/): cuando las responsabilidades ocurren en secuencia (leer la entrada, calcular, producir la salida), divide el código en fases unidas por una estructura de datos intermedia. Este suele ser el primer movimiento, porque separa las responsabilidades sin decidir todavía las clases.
- [Extraer clase](../extraer-clase/): cuando las responsabilidades están intercaladas en lugar de ir en secuencia, mueve cada grupo de campos y métodos relacionados a su propia clase.
- [Extraer función](../extraer-función/): divide primero los métodos largos en piezas con nombre, para que los grupos de comportamiento se vuelvan visibles antes de moverlos.
- [Mover función](../mover-función/): una vez que existe un hogar separado, mueve cada función al módulo cuya responsabilidad atiende.
- [Combinar funciones en clase](../combinar-funciones-en-clase/): si las funciones extraídas comparten datos, júntalas alrededor de esos datos en una clase nueva.

Un orden práctico: extrae funciones hasta que cada una atienda una sola responsabilidad, etiqueta cada función con la razón por la que cambiaría, y luego divide o mueve siguiendo esas etiquetas. Haz commit y corre las pruebas después de cada paso pequeño.

## Cuándo usarlo

Estas son las situaciones en las que tolerar el olor es una elección razonable.

- El módulo es joven y las responsabilidades todavía no se estabilizan. Dividir demasiado pronto puede trazar las fronteras en el lugar equivocado; esperar hasta ver dos o tres cambios reales revela las costuras verdaderas.
- El módulo es lo bastante pequeño para leerse de una sentada, y las «razones distintas» rara vez ocurren. Un script de 60 líneas que lee un archivo, suma una columna e imprime una línea no necesita tres clases.
- El código es un prototipo desechable, un script de migración de un solo uso o un spike que se va a borrar.
- En la práctica, las responsabilidades siempre cambian juntas. Si cada cambio de esquema también cambia el renderizado, quizá sean una sola responsabilidad después de todo, y dividirlas crearía en cambio una [Cirugía de escopeta](../cirugía-de-escopeta/).

## Cuándo no usarlo

Estas son las situaciones en las que deberías corregir el olor en lugar de vivir con él.

- Distintos equipos o interesados piden cambios al mismo módulo, y su trabajo choca en las revisiones o en los merges.
- No puedes probar una responsabilidad sin preparar las otras, y la suite de pruebas se está volviendo lenta o intermitente por eso.
- Un bug reciente vino de un cambio a una responsabilidad que rompió otra, porque compartían una variable o una función auxiliar.
- Necesitas reutilizar una responsabilidad en otro lado (por ejemplo, las reglas fiscales en una herramienta de cotización) y no puedes, porque está enredada con la persistencia o la presentación.
- El módulo es un punto caliente: cambia mucho con más frecuencia que sus vecinos, así que cada mejora a su estructura se paga una y otra vez.

## Patrones relacionados

- [Cirugía de escopeta](../cirugía-de-escopeta/): la imagen en espejo. El cambio divergente es un módulo que se cambia por muchas razones; la cirugía de escopeta es una razón que obliga a cambiar muchos módulos. Dividir de más para curar uno puede causar el otro.
- [Clase grande](../clase-grande/): a menudo es el mismo módulo visto por su tamaño en lugar de por su historial de cambios. Una clase grande suele sufrir cambio divergente, pero una clase pequeña también puede.
- [Objeto dios](../objeto-dios/): el antipatrón al final del camino, donde un objeto sabe y hace casi todo.
- [Principio de responsabilidad única](../principio-de-responsabilidad-única/): el principio de diseño que viola este olor.
- [Principio de cierre común](../principio-de-cierre-común/): la versión a nivel de paquete de la misma idea: agrupa lo que cambia por la misma razón.
- [Alta cohesión](../alta-cohesión/): la propiedad que restauras cuando eliminas este olor.
- [Dividir fase](../dividir-fase/) y [Extraer clase](../extraer-clase/): las dos refactorizaciones principales que lo resuelven.

## Referencias y lecturas adicionales

- Martin Fowler, con contribuciones de Kent Beck, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018, capítulo 3, «Bad Smells in Code». <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, con Kent Beck, John Brant, William Opdyke y Don Roberts, *Refactoring: Improving the Design of Existing Code*, Addison-Wesley, 1999. La primera edición, donde se presentó el olor.
- Martin Fowler, catálogo en línea de refactorizaciones. <https://refactoring.com/catalog/>
- Robert C. Martin, «The Single Responsibility Principle», The Clean Code Blog, 2014. <https://blog.cleancoder.com/uncle-bob/2014/05/08/SingleReponsibilityPrinciple.html>
- David L. Parnas, «On the Criteria to Be Used in Decomposing Systems into Modules», *Communications of the ACM*, 15(12), 1972. <https://doi.org/10.1145/361598.361623>
- William C. Wake, *Refactoring Workbook*, Addison-Wesley, 2003. <https://www.informit.com/store/refactoring-workbook-9780321109293>
- Mika Mäntylä, Jari Vanhanen y Casper Lassenius, «A Taxonomy and an Initial Empirical Study of Bad Smells in Code», Proceedings of the International Conference on Software Maintenance (ICSM), IEEE, 2003. <https://doi.org/10.1109/ICSM.2003.1235447>
- Adam Tornhill, *Your Code as a Crime Scene*, Pragmatic Bookshelf, 2015. Muestra cómo encontrar los puntos calientes de cambio y el acoplamiento de cambios en el historial del control de versiones.
- Wikipedia, «Code smell». <https://en.wikipedia.org/wiki/Code_smell>
