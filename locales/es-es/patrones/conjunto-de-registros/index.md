---
title: Conjunto de registros
slug: conjunto-de-registros
category: enterprise-application
kind: pattern
summary: Una representación en memoria de datos tabulares que parece el resultado de una consulta SQL, pero que puede pasarse de un lado a otro, editarse y volver a escribirse en la base de datos.
aliases:
  - Conjunto de datos
  - Conjunto de filas
  - Conjunto de resultados desconectado
  - Record Set
  - Data Set
  - Row Set
  - Disconnected Result Set
tags:
  - persistence
  - data-access
  - tabular-data
  - databases
related:
  - módulo-de-tabla
  - pasarela-de-datos-de-tabla
  - unidad-de-trabajo
  - objeto-de-transferencia-de-datos
  - pasarela-de-datos-de-fila
  - guion-de-transacción
  - modelo-de-dominio
  - bloqueo-optimista-fuera-de-línea
---
# Conjunto de registros

## Resumen

Un conjunto de registros guarda en memoria las filas y columnas del resultado de una consulta, desligado de la conexión a la base de datos que lo produjo. El resto de la aplicación puede leerlo, filtrarlo, vincularlo a una cuadrícula, cambiar valores en él y devolverlo para que se guarde, todo con una interfaz que refleja la forma de las tablas. Es la estructura de datos que hace práctico el [Módulo de tabla](../módulo-de-tabla/) y alrededor de la cual plataformas como ADO.NET construyeron sus herramientas.

## También conocido como

Conjunto de datos (Data Set, el `DataSet` y el `DataTable` de ADO.NET), conjunto de filas (Row Set, la familia `javax.sql.RowSet` de Java), [recordset](https://en.wikipedia.org/wiki/Recordset) (ADO clásico y Microsoft Access), conjunto de resultados desconectado.

## Intención

Darle a la aplicación una estructura tabular que parezca exactamente lo que devuelve una consulta SQL, pero que viva independientemente de la conexión, pueda manipularla código que no sabe nada de SQL y recuerde lo que cambió para que los cambios puedan volver a escribirse.

## Problema

Operas el back office de pedidos de un mayorista. El personal de ventas abre en una cuadrícula los pedidos abiertos de un cliente, ajusta cantidades y descuentos en varias líneas, borra una, agrega otra y pulsa Guardar. La lógica de negocio que hay en medio recalcula los totales de las líneas y verifica los límites de crédito. Los datos son tabulares por naturaleza: la pantalla muestra filas, la base de datos guarda filas y la mayoría de las reglas («suma los importes con descuento de este cliente») están orientadas a conjuntos.

Si construyes esto con un [Modelo de dominio](../modelo-de-dominio/), escribes clases para los pedidos y las líneas, las mapeas con un [Mapeador de datos](../mapeador-de-datos/) y conviertes de vuelta a filas para la cuadrícula. Es mucha maquinaria para una lógica que es mayormente aritmética sobre columnas.

Si en cambio lees las filas con un cursor en bruto de la base de datos, te topas con otros problemas. Un cursor como un `ResultSet` de JDBC de solo avance está atado a una conexión abierta, así que no puedes conservarlo mientras alguien edita durante cinco minutos. Es de solo lectura o se puede actualizar de forma incómoda. No recuerda qué filas cambió la persona usuaria, así que al guardar o reescribes cada fila o calculas las diferencias a mano. Y la lógica de negocio que calcula los totales tiene que escribirse contra la API del driver que te tocó usar.

Quieres algo intermedio: un objeto con forma de tabla que puedas llenar a partir de una consulta, desconectar, dárselo a la cuadrícula y a la lógica de negocio, y después conciliar con la base de datos.

## Contexto y fuerzas

- **La lógica es tabular.** Las operaciones de conjuntos sobre columnas son naturales; los grafos de objetos aportan poco.
- **Las conexiones son escasas.** No puedes conservar una conexión a la base de datos durante toda la sesión de edición de una persona usuaria.
- **Las herramientas de interfaz de usuario quieren tablas.** Las cuadrículas vinculadas a datos, los informes y las hojas de cálculo consumen filas y columnas directamente.
- **Los cambios deben rastrearse.** Guardar debería emitir solo las inserciones, actualizaciones y eliminaciones que realmente ocurrieron.
- **Acoplamiento al esquema.** Una estructura que refleja las tablas hace que quien la llame dependa de los nombres de las columnas, así que un cambio de esquema se propaga hacia fuera.
- **Tipado.** El acceso genérico a columnas por cadena es flexible y propenso a errores; los envoltorios tipados generados son más seguros y necesitan herramientas.

## Solución

Construye (o adopta de tu plataforma) una clase que contenga una colección de tablas, cada una con un esquema de columnas y una lista de filas. Llénala a partir de una consulta mediante una [Pasarela de datos de tabla](../pasarela-de-datos-de-tabla/) y luego cierra la conexión. El código que trabaja con los datos lee y escribe los valores de las columnas mediante la interfaz del conjunto de registros. Cada fila conserva sus valores originales y una bandera de estado (sin cambios, agregada, modificada, eliminada), así que el conjunto de registros actúa como su propia pequeña [Unidad de trabajo](../unidad-de-trabajo/): al guardar, la pasarela le pide los cambios y escribe solo esos.

PoEAA de Fowler enfatiza dos propiedades. Primero, el conjunto de registros debería parecer exactamente el resultado de una consulta, para que las herramientas genéricas (cuadrículas, informes, exportación) puedan consumirlo sin conocer tu dominio. Segundo, debería ser fácil desconectarlo de la fuente de datos y manipularlo en memoria. También distingue una interfaz implícita (`row["discount"]`) de una explícita (`row.discount`), y favorece el acceso explícito y tipado donde la plataforma puede generarlo.

Los participantes son:

- **Conjunto de registros**: el contenedor de una o más tablas, con esquema y seguimiento de cambios.
- **Fila**: los valores actuales, los valores originales y una bandera de estado.
- **Pasarela de datos de tabla**: ejecuta las consultas que llenan el conjunto de registros y aplica sus cambios de vuelta.
- **Módulo de tabla** o **guion de transacción**: la lógica de negocio que lee y edita el conjunto de registros.
- **Presentación**: las cuadrículas y los formularios vinculados directamente al conjunto de registros.

## Estructura

```mermaid
sequenceDiagram
    participant UI as Order grid
    participant TM as OrderLinesModule
    participant RS as Record Set
    participant GW as OrderLineGateway
    participant DB as Database
    UI->>GW: loadOpenLines(customerId)
    GW->>DB: SELECT ... FROM order_lines
    DB-->>GW: rows
    GW-->>RS: fill and disconnect
    UI->>RS: edit quantity, delete row, add row
    UI->>TM: recalculate(rs)
    TM->>RS: write line totals
    UI->>GW: save(rs)
    GW->>RS: getChanges()
    GW->>DB: INSERT / UPDATE / DELETE (only changed rows)
    GW->>RS: acceptChanges()
```

La pasarela es el único participante que toca la base de datos. Entre la carga y el guardado, el conjunto de registros es un objeto ordinario en memoria: la cuadrícula lo edita, el módulo calcula sobre él y nadie conserva una conexión.

## Ejemplo

Un conjunto de registros tipado mínimo con seguimiento de cambios, una pasarela que lo llena y lo guarda, y un módulo de tabla que aplica reglas de descuento. El cliente de la base de datos es cualquier driver con un método `query(text, params)`, como el que ofrece `pg`.

```typescript
// record-set.ts
export type RowState = "unchanged" | "added" | "modified" | "deleted";

export class Row<T extends object> {
  private current: T;
  private original: T | undefined;
  state: RowState;

  constructor(values: T, state: RowState = "unchanged") {
    this.current = { ...values };
    this.original = state === "added" ? undefined : { ...values };
    this.state = state;
  }

  get<K extends keyof T>(column: K): T[K] {
    return this.current[column];
  }

  set<K extends keyof T>(column: K, value: T[K]): void {
    if (this.state === "deleted") throw new Error("cannot edit a deleted row");
    if (this.current[column] === value) return;
    this.current = { ...this.current, [column]: value };
    if (this.state === "unchanged") this.state = "modified";
  }

  delete(): void {
    this.state = "deleted";
  }

  values(): Readonly<T> {
    return this.current;
  }

  originalValues(): Readonly<T> | undefined {
    return this.original;
  }

  accept(): void {
    this.original = { ...this.current };
    this.state = "unchanged";
  }
}

export class RecordSet<T extends object> {
  private rows: Row<T>[] = [];

  constructor(readonly tableName: string, readonly columns: readonly (keyof T & string)[]) {}

  static fill<T extends object>(table: string, columns: readonly (keyof T & string)[], data: T[]): RecordSet<T> {
    const rs = new RecordSet<T>(table, columns);
    rs.rows = data.map((d) => new Row(d));
    return rs;
  }

  add(values: T): Row<T> {
    const row = new Row(values, "added");
    this.rows.push(row);
    return row;
  }

  /** Rows a user or grid should see: everything not deleted. */
  visible(): Row<T>[] {
    return this.rows.filter((r) => r.state !== "deleted");
  }

  getChanges(): Row<T>[] {
    return this.rows.filter((r) => r.state !== "unchanged");
  }

  acceptChanges(): void {
    this.rows = this.rows.filter((r) => r.state !== "deleted");
    for (const r of this.rows) r.accept();
  }
}
```

La pasarela llena el conjunto de registros y luego escribe solo lo que cambió. Las actualizaciones verifican la `version` original para que una edición concurrente se detecte en lugar de sobrescribirse en silencio.

```typescript
// order-line-gateway.ts
import { RecordSet } from "./record-set.js";

export interface Db {
  query<R = unknown>(text: string, params?: unknown[]): Promise<{ rows: R[]; rowCount: number | null }>;
}

export interface OrderLine {
  id: string;
  orderId: string;
  sku: string;
  quantity: number;
  unitPriceCents: number;
  discountPct: number;
  lineTotalCents: number;
  version: number;
}

const COLUMNS = ["id", "orderId", "sku", "quantity", "unitPriceCents", "discountPct", "lineTotalCents", "version"] as const;

export class OrderLineGateway {
  constructor(private readonly db: Db) {}

  async loadOpenLines(customerId: string): Promise<RecordSet<OrderLine>> {
    const { rows } = await this.db.query<OrderLine>(
      `SELECT l.id, l.order_id AS "orderId", l.sku, l.quantity,
              l.unit_price_cents AS "unitPriceCents", l.discount_pct AS "discountPct",
              l.line_total_cents AS "lineTotalCents", l.version
         FROM order_lines l JOIN orders o ON o.id = l.order_id
        WHERE o.customer_id = $1 AND o.status = 'open'`,
      [customerId],
    );
    return RecordSet.fill("order_lines", COLUMNS, rows);
  }

  async save(rs: RecordSet<OrderLine>): Promise<void> {
    await this.db.query("BEGIN");
    try {
      for (const row of rs.getChanges()) {
        const v = row.values();
        if (row.state === "added") {
          await this.db.query(
            `INSERT INTO order_lines (id, order_id, sku, quantity, unit_price_cents, discount_pct, line_total_cents, version)
             VALUES ($1, $2, $3, $4, $5, $6, $7, 1)`,
            [v.id, v.orderId, v.sku, v.quantity, v.unitPriceCents, v.discountPct, v.lineTotalCents],
          );
        } else if (row.state === "modified") {
          const res = await this.db.query(
            `UPDATE order_lines SET quantity = $1, discount_pct = $2, line_total_cents = $3, version = version + 1
              WHERE id = $4 AND version = $5`,
            [v.quantity, v.discountPct, v.lineTotalCents, v.id, row.originalValues()!.version],
          );
          if (res.rowCount !== 1) throw new Error(`order line ${v.id} was changed by someone else`);
        } else if (row.state === "deleted" && row.originalValues()) {
          // rows added and deleted in the same session never reached the database
          await this.db.query("DELETE FROM order_lines WHERE id = $1 AND version = $2", [v.id, row.originalValues()!.version]);
        }
      }
      await this.db.query("COMMIT");
      rs.acceptChanges();
    } catch (err) {
      await this.db.query("ROLLBACK");
      throw err;
    }
  }
}
```

La lógica de negocio es un módulo de tabla que trabaja sobre todo el conjunto a la vez:

```typescript
// order-lines-module.ts
import { RecordSet } from "./record-set.js";
import { OrderLine, OrderLineGateway } from "./order-line-gateway.js";

export class OrderLinesModule {
  constructor(private readonly lines: RecordSet<OrderLine>) {}

  /** Volume discount: 5% off any line of 100 units or more. */
  applyVolumeDiscounts(): void {
    for (const row of this.lines.visible()) {
      if (row.get("quantity") >= 100 && row.get("discountPct") < 5) row.set("discountPct", 5);
    }
  }

  recalculateTotals(): void {
    for (const row of this.lines.visible()) {
      const gross = row.get("quantity") * row.get("unitPriceCents");
      row.set("lineTotalCents", Math.round(gross * (1 - row.get("discountPct") / 100)));
    }
  }

  openBalanceCents(): number {
    return this.lines.visible().reduce((sum, r) => sum + r.get("lineTotalCents"), 0);
  }
}

// usage in an application service
export async function updateOpenOrders(
  gateway: OrderLineGateway,
  customerId: string,
  edits: { lineId: string; quantity: number }[],
  creditLimitCents: number,
): Promise<number> {
  const lines = await gateway.loadOpenLines(customerId); // connection released here
  for (const e of edits) {
    const row = lines.visible().find((r) => r.get("id") === e.lineId);
    if (row) row.set("quantity", e.quantity);
  }
  const module = new OrderLinesModule(lines);
  module.applyVolumeDiscounts();
  module.recalculateTotals();
  const balance = module.openBalanceCents();
  if (balance > creditLimitCents) throw new Error("edit would exceed the customer's credit limit");
  await gateway.save(lines); // only changed rows are written
  return balance;
}
```

Los `get` y `set` tipados te dan la interfaz explícita de Fowler: un nombre de columna mal escrito es un error de compilación, no un `undefined` en tiempo de ejecución.

## Cuándo usarlo

- Tu lógica de negocio está organizada como [Módulo de tabla](../módulo-de-tabla/) o como [Guion de transacción](../guion-de-transacción/) y opera mayormente sobre conjuntos de filas.
- Tu plataforma tiene un buen soporte para conjuntos de registros (ADO.NET, Delphi, `RowSet` de Java) y controles de UI con conocimiento de datos que se vinculan a ellos.
- Las personas usuarias editan datos tabulares en cuadrículas y guardan por lotes, y quieres que solo se escriban los cambios reales.
- Necesitas un contenedor genérico con la forma del esquema para mover resultados de consultas entre capas o hacia herramientas de informes y exportación.
- Debes liberar la conexión a la base de datos mientras los datos se visualizan o se editan.

## Cuándo no usarlo

- La lógica de dominio es rica, con comportamiento que pertenece a las entidades e invariantes que abarcan grafos de objetos. Usa un [Modelo de dominio](../modelo-de-dominio/) con un [Mapeador de datos](../mapeador-de-datos/).
- Cada fila tiene comportamiento significativo propio y la lógica es simple: el [Registro activo](../registro-activo/) o la [Pasarela de datos de fila](../pasarela-de-datos-de-fila/) mantienen el código junto a los datos.
- Estás enviando datos a través de una frontera de servicio a clientes que no controlas. Un [Objeto de transferencia de datos](../objeto-de-transferencia-de-datos/) hecho a propósito da un contrato estable; un conjunto de registros filtra el esquema de tus tablas.
- Solo necesitas recorrer una vez un resultado grande. Un cursor de solo avance usa mucha menos memoria que materializar cada fila.
- Tu lenguaje y tus herramientas no tienen buen soporte para conjuntos de registros y estarías escribiendo tú el seguimiento de cambios para una sola pantalla.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Refleja la base de datos, así que el mapeo es trivial. | Acopla a cada usuario del conjunto de registros al esquema de las tablas. |
| Funciona sin conexión: no se conserva una conexión durante las ediciones. | Guarda todo el resultado en memoria. |
| El seguimiento de cambios integrado guarda solo lo que cambió. | El acceso genérico por claves de cadena es fácil de equivocar sin envoltorios tipados. |
| Las herramientas genéricas (cuadrículas, informes, exportaciones) lo consumen directamente. | El comportamiento no tiene un lugar natural en las filas, así que la lógica se reparte entre módulos. |
| Se combina de forma natural con la lógica de módulo de tabla orientada a conjuntos. | Encaja mal como formato de transmisión público entre servicios. |

La tensión central es la comodidad contra el acoplamiento. Un conjunto de registros es cómodo justamente porque es la forma de la base de datos en memoria: sin mapeo, con herramientas ricas, con seguimiento de cambios gratis. La misma propiedad significa que tu presentación, tu lógica y a veces tus integraciones conocen los nombres de las columnas. Es un buen trato para una aplicación de back office cuyas pantallas son las tablas; es uno malo para un dominio donde el modelo y el esquema deberían evolucionar de forma independiente.

## Notas de implementación

- **Prefiere las interfaces explícitas.** Los data sets tipados de ADO.NET y el `Row<T>` genérico de arriba detectan los errores de columna en tiempo de compilación. El acceso implícito por claves de cadena solo es aceptable para las herramientas genéricas.
- **Conserva los valores originales.** Permiten que la pasarela monte cláusulas `WHERE` precisas para las verificaciones de [Bloqueo optimista fuera de línea](../bloqueo-optimista-fuera-de-línea/) y te permiten mostrar a las personas usuarias «tu valor frente al suyo» ante un conflicto.
- **El orden importa al guardar.** Con varias tablas relacionadas en un conjunto de registros, inserta los padres antes que los hijos y borra los hijos antes que los padres, igual que hace una [Unidad de trabajo](../unidad-de-trabajo/).
- **Limita el tamaño.** Pagina los resultados o restringe las consultas; un conjunto de registros que carga 200 000 filas para una cuadrícula agotará la memoria mucho antes de que la persona usuaria se desplace.
- **Separa el llenado de la lógica.** La pasarela es dueña del SQL; los módulos son dueños de las reglas. Si el código de negocio empieza a montar consultas contra el conjunto de registros, se está convirtiendo en una pasarela.
- **Prueba con datos literales.** Como un conjunto de registros son datos simples, las pruebas pueden construir uno con `RecordSet.fill` y un array de filas, sin base de datos.

## Usos conocidos

- `DataSet`, `DataTable` y `DataRow` de ADO.NET, con `RowState`, `GetChanges` y `AcceptChanges`, actualizados mediante `DataAdapter`.
- `javax.sql.rowset.CachedRowSet` de Java, un conjunto de filas desconectado, desplazable y actualizable que puede sincronizar los cambios de vuelta con su fuente de datos.
- Los objetos `Recordset` del ADO clásico en aplicaciones de Visual Basic y Active Server Pages, incluidos los recordsets desconectados con actualizaciones por lotes.
- El `TClientDataSet` de Delphi (y después los datasets de FireDAC), la columna vertebral de muchas aplicaciones de escritorio con conocimiento de datos.

## Patrones relacionados

- [Módulo de tabla](../módulo-de-tabla/): el estilo de lógica de negocio al que se diseñó para servir un conjunto de registros.
- [Pasarela de datos de tabla](../pasarela-de-datos-de-tabla/): llena los conjuntos de registros a partir de consultas y aplica sus cambios.
- [Unidad de trabajo](../unidad-de-trabajo/): el papel de seguimiento de cambios que un conjunto de registros cumple para sus propias filas.
- [Objeto de transferencia de datos](../objeto-de-transferencia-de-datos/): un conjunto de registros puede actuar como un DTO genérico; un DTO dedicado es más seguro a través de las fronteras de servicio.
- [Pasarela de datos de fila](../pasarela-de-datos-de-fila/): un objeto por fila en lugar de una estructura para todo el resultado.
- [Guion de transacción](../guion-de-transacción/): otro estilo procedural que a menudo trabaja directamente sobre conjuntos de registros.
- [Modelo de dominio](../modelo-de-dominio/): la alternativa cuando la lógica es demasiado rica para las tablas.
- [Bloqueo optimista fuera de línea](../bloqueo-optimista-fuera-de-línea/): usa los valores originales del conjunto de registros para detectar ediciones en conflicto.

## Referencias y lecturas adicionales

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. El capítulo 18, «Base Patterns», describe Record Set; el capítulo 9 lo muestra con Table Module. <https://martinfowler.com/books/eaa.html>
- Martin Fowler, «Record Set», Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/recordSet.html>
- Microsoft, «DataSets, DataTables, and DataViews», documentación de ADO.NET. <https://learn.microsoft.com/en-us/dotnet/framework/data/adonet/dataset-datatable-dataview/>
- Microsoft, «DataSet Class», referencia de la API de .NET. <https://learn.microsoft.com/en-us/dotnet/api/system.data.dataset>
- Oracle, «CachedRowSet», documentación de la API de Java Platform SE 8. <https://docs.oracle.com/javase/8/docs/api/javax/sql/rowset/CachedRowSet.html>
- Oracle, «ResultSet», documentación de la API de Java Platform SE 8. <https://docs.oracle.com/javase/8/docs/api/java/sql/ResultSet.html>
- Wikipedia, «Recordset». <https://en.wikipedia.org/wiki/Recordset>
- Wikipedia, «ADO.NET». <https://en.wikipedia.org/wiki/ADO.NET>
