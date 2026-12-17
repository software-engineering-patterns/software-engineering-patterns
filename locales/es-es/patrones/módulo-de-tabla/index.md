---
title: Módulo de tabla
slug: módulo-de-tabla
category: enterprise-application
kind: pattern
summary: Pon la lógica de negocio de cada tabla de la base de datos en una clase que opera sobre todo un conjunto de registros con las filas de esa tabla, en lugar de un objeto por fila.
aliases:
  - Table Module
tags:
  - poeaa
  - domain-logic
  - record-set
  - persistence
related:
  - guion-de-transacción
  - modelo-de-dominio
  - conjunto-de-registros
  - pasarela-de-datos-de-tabla
  - capa-de-servicio
  - pasarela-de-datos-de-fila
---
# Módulo de tabla

## Resumen

Un módulo de tabla es una sola clase que contiene la lógica de negocio de todas las filas de una [tabla de base de datos](https://en.wikipedia.org/wiki/Table_%28database%29) (o vista). En lugar de un objeto `Invoice` por factura, tienes una instancia de `InvoiceModule` que envuelve un [Conjunto de registros](../conjunto-de-registros/) de filas de facturas, y sus métodos reciben un identificador de fila: `module.amountDue(invoiceId)`. Te da más estructura que un montón de procedimientos y conserva la forma tabular de los datos, lo que lo vuelve un ajuste natural para plataformas construidas alrededor de conjuntos de registros.

## Intención

Organizar la lógica de dominio por tabla, para que las reglas de cada tabla vivan en un solo lugar, mientras los datos se mantienen en la forma tabular que la base de datos, la capa de acceso a datos y los componentes de interfaz enlazados a datos ya entienden.

## Problema

Mantienes una aplicación de cuentas por cobrar construida sobre una plataforma donde la biblioteca de acceso a datos devuelve tablas de filas (un `DataTable` en memoria, un result set o un dataframe). Las pantallas están enlazadas directamente a esas tablas: una cuadrícula de facturas abiertas, un formulario que muestra un cliente. La lógica de negocio es modesta pero real. El saldo pendiente de una factura es su total menos los pagos. Una factura está vencida cuando pasó la fecha de vencimiento y todavía se debe algo. Los recargos por pago tardío dependen de las condiciones de pago del cliente. Los pagos se aplican empezando por la factura más antigua.

El código original ponía esta lógica en guiones de transacción y manejadores de eventos de la interfaz. El «saldo pendiente» se calcula en cuatro lugares: la cuadrícula de facturas, el trabajo de cartas de reclamación de cobro, el estado de cuenta del cliente y la pantalla de pagos. Uno de ellos olvidó restar las notas de crédito.

Un [Modelo de dominio](../modelo-de-dominio/) completo significaría mapear cada fila a objetos y de vuelta, luchando contra una plataforma cuyas herramientas (cuadrículas, informes, enlace de datos) esperan tablas. Quieres un hogar por concepto sin renunciar a los conjuntos de registros.

## Contexto y fuerzas

- **La plataforma habla en tablas.** El acceso a datos devuelve conjuntos de registros, y las herramientas de interfaz y de informes se enlazan a ellos directamente.
- **La lógica merece un hogar.** Las reglas de las facturas deberían vivir en un solo lugar, no en manejadores de eventos y guiones.
- **Las operaciones de conjunto son comunes.** Muchas operaciones trabajan sobre muchas filas: el total pendiente, aplicar un pago a las facturas más antiguas, listar las cuentas vencidas.
- **No se necesita identidad de objeto.** Las filas se identifican por claves, y no se gana nada envolviendo cada fila en su propio objeto.
- **La complejidad es moderada.** Hay reglas, pero no tantas que interactúen como para necesitar polimorfismo, herencia u objetos de grano fino.
- **Los objetos no pueden referenciarse directamente.** La lógica entre filas y entre tablas debe pasar por claves, lo que limita hasta dónde escala el patrón.

## Solución

Crea una clase por cada tabla que importe para la lógica de negocio. Constrúyela con un conjunto de registros que contenga las filas sobre las que debe operar (a menudo cargadas por una [Pasarela de datos de tabla](../pasarela-de-datos-de-tabla/)). Cada método que concierne a una sola fila recibe la clave de esa fila. Los métodos que conciernen a muchas filas operan sobre todo el conjunto. Los cambios se hacen sobre el conjunto de registros, que luego la pasarela vuelve a escribir.

Los participantes son:

- **Módulo de tabla**: una clase por tabla, como `InvoiceModule` o `CustomerModule`. No tiene identidad propia; hay una instancia por conjunto de registros, no una por fila.
- **Conjunto de registros**: los datos tabulares en memoria que envuelve el módulo, normalmente con la misma estructura que produjo la consulta a la base de datos.
- **Pasarela de datos de tabla**: carga y guarda conjuntos de registros con SQL. El módulo en sí queda libre de SQL.
- **Quien llama**: una operación de [Capa de servicio](../capa-de-servicio/), un guion de transacción o una capa de presentación que les pide respuestas y cambios a los módulos.

Comparado con el [Guion de transacción](../guion-de-transacción/), el módulo de tabla organiza la lógica por sustantivo (facturas) en lugar de por verbo (aplicar pago). Comparado con el [Modelo de dominio](../modelo-de-dominio/), tiene una instancia por tabla en lugar de una por fila, así que no puedes usar polimorfismo por fila ni grafos de objetos ricos.

## Estructura

```mermaid
flowchart LR
    S[Service or screen] --> IM[InvoiceModule]
    S --> CM[CustomerModule]
    IM --> RS1[(Invoice record set)]
    CM --> RS2[(Customer record set)]
    G[InvoiceGateway] -->|loads, saves| RS1
    G2[CustomerGateway] -->|loads, saves| RS2
    G --> DB[(Database)]
    G2 --> DB
    UI[Data-bound grid] --> RS1
```

Un servicio carga conjuntos de registros mediante pasarelas y le entrega cada uno a su módulo. Los módulos responden preguntas y modifican filas por clave. Una cuadrícula enlazada a datos puede mostrar el mismo conjunto de registros que el módulo acaba de actualizar, que es la principal comodidad del patrón en plataformas de conjuntos de registros. Cuando el trabajo termina, la pasarela persiste las filas modificadas.

## Ejemplo

TypeScript no tiene un `DataTable` integrado, así que el ejemplo usa una pequeña clase de conjunto de registros. En una base de código real, el conjunto de registros podría venir de tu driver, de una biblioteca de dataframes o de un tipo generado.

```typescript
// A minimal record set: rows plus key lookup and change tracking.
export class RecordSet<Row extends { id: string }> {
  private readonly byId: Map<string, Row>;
  private readonly dirty = new Set<string>();

  constructor(readonly rows: Row[]) {
    this.byId = new Map(rows.map((r) => [r.id, r]));
  }
  get(id: string): Row {
    const row = this.byId.get(id);
    if (!row) throw new Error(`No row with id ${id}`);
    return row;
  }
  update(id: string, changes: Partial<Omit<Row, "id">>): void {
    Object.assign(this.get(id), changes);
    this.dirty.add(id);
  }
  changedRows(): Row[] {
    return [...this.dirty].map((id) => this.get(id));
  }
}

export interface InvoiceRow {
  id: string;
  customer_id: string;
  issued_on: Date;
  due_on: Date;
  total_cents: number;
  paid_cents: number;
  credited_cents: number;
  status: "open" | "paid" | "void";
}

export class InvoiceModule {
  constructor(private readonly invoices: RecordSet<InvoiceRow>) {}

  amountDue(invoiceId: string): number {
    const row = this.invoices.get(invoiceId);
    if (row.status === "void") return 0;
    return Math.max(0, row.total_cents - row.paid_cents - row.credited_cents);
  }

  isOverdue(invoiceId: string, today: Date): boolean {
    return this.invoices.get(invoiceId).due_on < today && this.amountDue(invoiceId) > 0;
  }

  outstandingFor(customerId: string): number {
    return this.invoices.rows
      .filter((r) => r.customer_id === customerId)
      .reduce((sum, r) => sum + this.amountDue(r.id), 0);
  }

  overdueInvoiceIds(today: Date): string[] {
    return this.invoices.rows.filter((r) => this.isOverdue(r.id, today)).map((r) => r.id);
  }

  /** Apply a payment to the customer's oldest open invoices first. Returns any unapplied remainder. */
  applyPayment(customerId: string, amountCents: number): number {
    let remaining = amountCents;
    const open = this.invoices.rows
      .filter((r) => r.customer_id === customerId && this.amountDue(r.id) > 0)
      .sort((a, b) => a.issued_on.getTime() - b.issued_on.getTime());

    for (const row of open) {
      if (remaining === 0) break;
      const applied = Math.min(remaining, this.amountDue(row.id));
      const paid = row.paid_cents + applied;
      remaining -= applied;
      this.invoices.update(row.id, {
        paid_cents: paid,
        status: paid + row.credited_cents >= row.total_cents ? "paid" : "open",
      });
    }
    return remaining;
  }
}
```

Una operación de servicio carga el conjunto de registros mediante una pasarela, deja que el módulo haga el trabajo y guarda las filas modificadas en una sola transacción:

```typescript
interface Tx {}
interface Database { transaction<T>(work: (tx: Tx) => Promise<T>): Promise<T> }
interface InvoiceGateway {
  findOpenByCustomer(tx: Tx, customerId: string): Promise<InvoiceRow[]>;
  updatePayments(tx: Tx, rows: InvoiceRow[]): Promise<void>;
}
interface CreditGateway {
  insert(tx: Tx, customerId: string, amountCents: number): Promise<void>;
}

export async function receivePayment(
  db: Database,
  gateways: { invoices: InvoiceGateway; credits: CreditGateway },
  customerId: string,
  amountCents: number,
): Promise<{ unappliedCents: number }> {
  return db.transaction(async (tx) => {
    const rows = new RecordSet(await gateways.invoices.findOpenByCustomer(tx, customerId));
    const module = new InvoiceModule(rows);

    const unapplied = module.applyPayment(customerId, amountCents);
    await gateways.invoices.updatePayments(tx, rows.changedRows());
    if (unapplied > 0) await gateways.credits.insert(tx, customerId, unapplied);

    return { unappliedCents: unapplied };
  });
}
```

La regla del saldo pendiente ahora existe una sola vez, en `InvoiceModule.amountDue`, y el trabajo de estados de cuenta, el de cobros y la pantalla de pagos le preguntan al módulo en lugar de recalcularla. El módulo también es fácil de probar unitariamente: construye un `RecordSet` a partir de un array literal y llama a sus métodos. Lo que el módulo no puede hacer es darle a una factura individual su propio comportamiento. Si las facturas de venta al por mayor y las de venta al por menor necesitaran reglas de recargo distintas, terminarías evaluando una columna de tipo dentro del módulo, que es la señal de que un [Modelo de dominio](../modelo-de-dominio/) serviría mejor.

## Cuándo usarlo

- Tu plataforma y tus herramientas están construidas alrededor de conjuntos de registros: `DataSet` y `DataTable` de .NET, cuadrículas y informes enlazados a datos, o código centrado en dataframes.
- La lógica de negocio es moderada: más de la que unos cuantos guiones pueden contener con limpieza, menos de la que necesita un modelo de objetos rico.
- Gran parte de la lógica opera sobre muchas filas de una tabla a la vez (totales, asignaciones, cambios de estado por lotes).
- Quieres las reglas de cada tabla en una clase sin el coste de mapear cada fila a un objeto.
- Las pantallas se enlazan directamente a datos tabulares y quieres que los mismos datos fluyan sin cambios por la lógica de negocio.

## Cuándo no usarlo

- El dominio necesita polimorfismo por fila, herencia o relaciones ricas entre objetos. Usa un [Modelo de dominio](../modelo-de-dominio/).
- La lógica es tan delgada que un procedimiento por operación es más claro; usa [Guion de transacción](../guion-de-transacción/).
- Tu lenguaje y tus bibliotecas no ofrecen una abstracción cómoda de conjunto de registros, y tendrías que construir y mantener una solo para este patrón.
- Las reglas abarcan varias tablas de formas complicadas, de modo que cada método necesita tres módulos y un puñado de claves foráneas para responder una pregunta.
- Los conjuntos de registros serían muy grandes, así que cargar en memoria las filas de toda una tabla no es práctico.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Un hogar para las reglas de cada tabla, que elimina la duplicación de los guiones | Sin identidad por fila, así que no hay polimorfismo por fila ni grafos de objetos |
| Funciona con conjuntos de registros, enlace de datos y herramientas de informes | La lógica entre tablas requiere pasar claves entre módulos |
| Encaja de forma natural con operaciones de conjunto sobre muchas filas | El comportamiento específico por tipo se convierte en condicionales sobre columnas |
| Poco código de mapeo: los datos se quedan en forma tabular | Acopla la lógica a la estructura de la tabla; los cambios de esquema repercuten en los módulos |
| Fácil de probar con conjuntos de registros en memoria | Hoy es menos conocido fuera de .NET y de entornos centrados en datos |

La tensión central está entre la estructura y la forma de los datos. El módulo de tabla agrega la estructura que le falta al guion de transacción, organizando las reglas por tabla, pero mantiene deliberadamente los datos en tablas, así que no puede expresar el comportamiento de grano fino que sí puede un modelo de dominio. Fowler lo posiciona como la opción intermedia: elígelo cuando tu entorno premie el trabajo con conjuntos de registros y la lógica no sea ni trivial ni profundamente intrincada. Cuando te encuentres escribiendo `if (row.kind === ...)` en varios métodos, los datos quieren ser objetos.

## Notas de implementación

- **Instancia o estático.** Fowler describe los módulos de tabla como instancias que envuelven un conjunto de registros, y también menciona una variante estática donde los métodos reciben el conjunto de registros como parámetro. Las instancias son más fáciles de probar y llevan estado, como una búsqueda en caché.
- **Pasa claves, no filas.** Los métodos que conciernen a una fila reciben su clave, lo que evita que quienes llaman modifiquen filas a espaldas del módulo.
- **Deja que la pasarela sea dueña del SQL.** Una [Pasarela de datos de tabla](../pasarela-de-datos-de-tabla/) que devuelve conjuntos de registros combina de forma natural con este patrón; el módulo nunca construye consultas.
- **Acota los conjuntos de registros.** Carga solo las filas que necesita una operación (las facturas abiertas de un cliente), no la tabla entera.
- **Las vistas y consultas también sirven.** Un módulo de tabla puede envolver el resultado de un join o de una vista de base de datos, no solo una tabla física.
- **Rastrea los cambios.** Escribe de vuelta solo las filas modificadas. Muchas bibliotecas de conjuntos de registros rastrean el estado de las filas por ti; el ejemplo muestra la idea a mano.

## Usos conocidos

- `DataSet` y `DataTable` de ADO.NET de Microsoft se diseñaron alrededor de este estilo, y PoEAA de Fowler usa .NET para ilustrarlo.
- Las aplicaciones de escritorio enlazadas a datos construidas con Visual Basic, Delphi y Windows Forms solían organizar la lógica por tabla sobre conjuntos de registros.
- El código centrado en datos construido sobre dataframes (pandas, por ejemplo) a menudo termina con un módulo por cada frame tipo tabla, aplicando la misma idea.

## Patrones relacionados

- [Guion de transacción](../guion-de-transacción/): organiza la lógica por operación en lugar de por tabla; más simple y menos estructurado.
- [Modelo de dominio](../modelo-de-dominio/): organiza la lógica por objeto, uno por fila o concepto; más rico y más caro.
- [Conjunto de registros](../conjunto-de-registros/): los datos tabulares en memoria sobre los que opera un módulo de tabla.
- [Pasarela de datos de tabla](../pasarela-de-datos-de-tabla/): la fuente de datos habitual, que carga y guarda conjuntos de registros de una tabla.
- [Pasarela de datos de fila](../pasarela-de-datos-de-fila/): un objeto por fila; encaja mal aquí porque el módulo quiere el conjunto completo.
- [Capa de servicio](../capa-de-servicio/): coordina varios módulos y define la frontera de la transacción.

## Referencias y lecturas adicionales

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, capítulos 2 y 9. <https://martinfowler.com/books/eaa.html>
- Martin Fowler, «Table Module», catálogo de PoEAA. <https://martinfowler.com/eaaCatalog/tableModule.html>
- Martin Fowler, «Record Set», catálogo de PoEAA. <https://martinfowler.com/eaaCatalog/recordSet.html>
- Microsoft, «ADO.NET DataSets», documentación de .NET Framework. <https://learn.microsoft.com/en-us/dotnet/framework/data/adonet/ado-net-datasets>
- Microsoft, «DataTable Class», referencia de la API de .NET. <https://learn.microsoft.com/en-us/dotnet/api/system.data.datatable>
- Dino Esposito y Andrea Saltarello, *Microsoft .NET: Architecting Applications for the Enterprise*, 2.ª edición, Microsoft Press, 2014.
- Wikipedia, «Table (database)». <https://en.wikipedia.org/wiki/Table_(database)>
