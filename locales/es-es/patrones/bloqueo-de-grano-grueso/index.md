---
title: Bloqueo de grano grueso
slug: bloqueo-de-grano-grueso
category: enterprise-application
kind: pattern
summary: Bloquea todo un grupo de objetos relacionados con un solo bloqueo, para que cambiar cualquier miembro del grupo implique adquirir o verificar ese único bloqueo.
aliases:
  - Bloqueo de agregado
  - Bloqueo de raíz
  - Versión compartida
  - Coarse-Grained Lock
  - Aggregate Lock
  - Root Lock
  - Shared Version
tags:
  - concurrency
  - transactions
  - persistence
  - locking
  - domain-driven-design
related:
  - bloqueo-optimista-fuera-de-línea
  - bloqueo-pesimista-fuera-de-línea
  - bloqueo-implícito
  - agregado
  - unidad-de-trabajo
  - mapeo-dependiente
  - mapa-de-identidad
---
# Bloqueo de grano grueso

## Resumen

Un bloqueo de grano grueso trata un grupo de objetos que cambian juntos como una sola unidad bloqueable. En lugar de una versión o un bloqueo en cada fila, el grupo comparte una sola versión (para el bloqueo optimista) o un solo bloqueo en su raíz (para el bloqueo pesimista). Cambiar cualquier parte del grupo, ya sea el encabezado del pedido o una de sus cincuenta líneas, pasa por ese único bloqueo, lo que hace el bloqueo más simple, más barato y correcto para las invariantes que abarcan el grupo.

## También conocido como

Bloqueo de agregado (aggregate lock), bloqueo de raíz (root lock), versión compartida (shared version, la forma optimista), bloqueo compartido (shared lock, la forma pesimista). Los motores de bases de datos aplican una idea relacionada con el nombre de [bloqueo de granularidad múltiple](https://en.wikipedia.org/wiki/Multiple_granularity_locking).

## Intención

Bloquear un conjunto de objetos relacionados como una sola unidad, para que una transacción de negocio adquiera o verifique un solo bloqueo para todo el conjunto en lugar de uno por objeto, y para que el control de concurrencia coincida con las fronteras de las invariantes de negocio.

## Problema

Un sistema de pedidos B2B guarda una orden de compra como una fila `orders` con muchas `order_lines` y una fila `shipping_addresses`. La regla de negocio es que el total de un pedido no puede superar el crédito aprobado del cliente para ese pedido. Cada fila tiene su propia columna de versión, como sugiere el [Bloqueo optimista fuera de línea](../bloqueo-optimista-fuera-de-línea/).

Dos compradores de la empresa del cliente editan el mismo pedido en borrador. Lin sube la cantidad de la línea 3. Sam agrega una nueva línea 12. Cada cambio, verificado contra el total del pedido en el momento en que se cargó, cabe dentro del límite de crédito. Cada cambio toca filas distintas, así que ambas verificaciones de versión tienen éxito. Juntos llevan el pedido por encima del límite, y nada lo detectó.

También hay problemas más pequeños. Para cargar el pedido para edición con bloqueo pesimista, necesitas un bloqueo en el encabezado, en la dirección y en cada línea, lo que implica muchas filas de bloqueo y un riesgo de interbloqueo si dos sesiones los bloquean en distinto orden. Con el bloqueo optimista, debes acordarte de verificar la versión de cada línea que leíste, incluso las que no cambiaste, o tendrás lecturas inconsistentes. Y cuando se inserta una línea nueva, no hay ninguna fila existente que bloquear.

La verdadera unidad de consistencia aquí es el pedido, no la fila. El bloqueo debería decirlo.

## Contexto y fuerzas

- **Las invariantes abarcan objetos.** Reglas como «el total dentro del crédito» dependen de varias filas a la vez.
- **Los objetos se editan juntos.** Las personas usuarias cargan, cambian y guardan un pedido completo, no una sola línea.
- **Muchos bloqueos de grano fino son caros.** Cada bloqueo es una fila, una verificación y una oportunidad de olvidar uno.
- **El orden de los bloqueos causa interbloqueos.** Bloquear muchos elementos uno por uno invita a que las sesiones se crucen.
- **Las inserciones no tienen nada que bloquear.** Una fila hija nueva no tiene versión que verificar.
- **Los bloqueos más gruesos reducen la concurrencia.** Bloquear un grupo completo bloquea o hace fallar ediciones que tocan miembros no relacionados.

## Solución

Elige un grupo de objetos que deban bloquearse juntos y dale al grupo un único punto de control. PoEAA describe dos mecanismos.

**Versión compartida (optimista).** Cada objeto del grupo hace referencia a un solo valor de versión, normalmente la columna de versión de la raíz del grupo. Cualquier cambio a cualquier miembro, incluida la inserción o la eliminación de un hijo, incrementa la versión de la raíz verificando que siga siendo igual a la versión leída. Si dos sesiones cambian líneas distintas, ambas intentan incrementar la misma versión, y la segunda falla. Las lecturas inconsistentes dentro del grupo también desaparecen, porque leer el grupo significa leer su única versión.

**Bloqueo compartido (pesimista).** El grupo tiene un solo bloqueo, normalmente sobre su objeto raíz. Una sesión que quiere editar cualquier miembro resuelve el miembro hasta su raíz y bloquea la raíz. Fowler lo llama bloqueo de raíz y señala que requiere navegar desde cualquier miembro hasta la raíz, lo cual es barato si los hijos tienen una referencia o una clave foránea a su raíz.

La elección natural de grupo es un [Agregado](../agregado/) del diseño guiado por el dominio: un grupo con una entidad raíz, una frontera de consistencia y una regla de que los de fuera solo hacen referencia a la raíz. La guía de Eric Evans de que las invariantes se hacen cumplir dentro de un agregado y de que cada transacción modifica un solo agregado coincide exactamente con el bloqueo de grano grueso.

Los participantes son:

- **Grupo (agregado)**: el conjunto de objetos que se bloquean como uno.
- **Raíz**: el miembro dueño de la versión compartida o del bloqueo.
- **Miembros**: los hijos que se resuelven hasta la raíz antes de cambiarse.
- **Almacén del bloqueo o de la versión**: la columna de versión de la raíz, o la tabla de bloqueos fuera de línea indexada por el ID de la raíz.
- **Mapeador o repositorio**: incrementa o verifica la versión de la raíz cada vez que se escribe cualquier miembro.

## Estructura

```mermaid
classDiagram
    class PurchaseOrder {
        +id
        +version
        +customerId
        +creditLimitCents
        +lines
        +addLine()
        +changeQuantity()
        +totalCents()
    }
    class OrderLine {
        +id
        +orderId
        +sku
        +quantity
        +unitPriceCents
    }
    class ShippingAddress {
        +orderId
        +street
        +city
    }
    class PurchaseOrderRepository {
        +load(orderId)
        +save(order)
    }
    PurchaseOrder "1" *-- "many" OrderLine
    PurchaseOrder "1" *-- "1" ShippingAddress
    PurchaseOrderRepository ..> PurchaseOrder : checks and bumps root version
```

`PurchaseOrder` es la raíz y es dueña de la única versión. `OrderLine` y `ShippingAddress` no tienen versiones propias. El repositorio guarda todo el grupo en una transacción, empezando con una actualización de la raíz con verificación de versión, así que cualquier cambio concurrente a cualquier parte del pedido hace que el guardado falle.

## Ejemplo

Un agregado de pedido guardado con una versión compartida. El repositorio sube primero la versión de la raíz, lo que además toma un bloqueo de fila de la base de datos sobre la raíz durante el resto de la transacción, y luego escribe las líneas.

```typescript
// purchase-order.ts
export interface OrderLine {
  id: string;
  sku: string;
  quantity: number;
  unitPriceCents: number;
}

export class CreditLimitExceeded extends Error {}

export class PurchaseOrder {
  private constructor(
    readonly id: string,
    readonly version: number,
    readonly creditLimitCents: number,
    private lines: OrderLine[],
  ) {}

  static rehydrate(id: string, version: number, creditLimitCents: number, lines: OrderLine[]): PurchaseOrder {
    return new PurchaseOrder(id, version, creditLimitCents, lines.map((l) => ({ ...l })));
  }

  get orderLines(): readonly OrderLine[] {
    return this.lines;
  }

  totalCents(): number {
    return this.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }

  addLine(line: OrderLine): void {
    this.lines = [...this.lines, line];
    this.assertWithinCredit();
  }

  changeQuantity(lineId: string, quantity: number): void {
    if (quantity <= 0) throw new Error("quantity must be positive");
    this.lines = this.lines.map((l) => (l.id === lineId ? { ...l, quantity } : l));
    this.assertWithinCredit();
  }

  removeLine(lineId: string): void {
    this.lines = this.lines.filter((l) => l.id !== lineId);
  }

  private assertWithinCredit(): void {
    if (this.totalCents() > this.creditLimitCents) {
      throw new CreditLimitExceeded(`order ${this.id} would exceed its credit limit`);
    }
  }
}
```

```typescript
// purchase-order-repository.ts
import { PurchaseOrder, OrderLine } from "./purchase-order.js";

export interface Tx {
  query<R = unknown>(text: string, params?: unknown[]): Promise<{ rows: R[]; rowCount: number | null }>;
}
export interface Db extends Tx {
  transaction<T>(work: (tx: Tx) => Promise<T>): Promise<T>;
}

export class ConcurrencyConflict extends Error {}

export class PurchaseOrderRepository {
  constructor(private readonly db: Db) {}

  async load(orderId: string): Promise<PurchaseOrder> {
    const head = await this.db.query<{ version: number; creditLimitCents: number }>(
      `SELECT version, credit_limit_cents AS "creditLimitCents" FROM orders WHERE id = $1`,
      [orderId],
    );
    if (!head.rows[0]) throw new Error(`order ${orderId} not found`);
    const lines = await this.db.query<OrderLine>(
      `SELECT id, sku, quantity, unit_price_cents AS "unitPriceCents"
         FROM order_lines WHERE order_id = $1 ORDER BY id`,
      [orderId],
    );
    return PurchaseOrder.rehydrate(orderId, head.rows[0].version, head.rows[0].creditLimitCents, lines.rows);
  }

  /** Saves the whole aggregate. One version guards the header and every line. */
  async save(order: PurchaseOrder): Promise<number> {
    return this.db.transaction(async (tx) => {
      // 1. Check and bump the shared version. This also row-locks the root until commit.
      const bumped = await tx.query<{ version: number }>(
        "UPDATE orders SET version = version + 1, updated_at = now() WHERE id = $1 AND version = $2 RETURNING version",
        [order.id, order.version],
      );
      if (bumped.rowCount !== 1) {
        throw new ConcurrencyConflict(`order ${order.id} changed since version ${order.version}`);
      }

      // 2. Members have no versions of their own: replace the line set wholesale.
      const ids = order.orderLines.map((l) => l.id);
      await tx.query("DELETE FROM order_lines WHERE order_id = $1 AND NOT (id = ANY($2::text[]))", [order.id, ids]);
      for (const l of order.orderLines) {
        await tx.query(
          `INSERT INTO order_lines (id, order_id, sku, quantity, unit_price_cents)
           VALUES ($1, $2, $3, $4, $5)
           ON CONFLICT (id) DO UPDATE SET quantity = EXCLUDED.quantity, unit_price_cents = EXCLUDED.unit_price_cents`,
          [l.id, order.id, l.sku, l.quantity, l.unitPriceCents],
        );
      }
      return bumped.rows[0]!.version;
    });
  }
}
```

Uso en el escenario de la sección del problema:

```typescript
// two buyers editing draft order PO-1001 (credit limit $10,000, current total $9,200)
import { ConcurrencyConflict, Db, PurchaseOrderRepository } from "./purchase-order-repository.js";

declare const db: Db; // your connection pool wrapper
const repo = new PurchaseOrderRepository(db);

const linsCopy = await repo.load("PO-1001"); // version 14
const samsCopy = await repo.load("PO-1001"); // version 14

linsCopy.changeQuantity("line-3", 12); // +$500, total $9,700: fine on its own
samsCopy.addLine({ id: "line-12", sku: "TONER-XL", quantity: 1, unitPriceCents: 60_000 }); // +$600, total $9,800

await repo.save(linsCopy); // version 14 -> 15
try {
  await repo.save(samsCopy); // expects 14, finds 15
} catch (err) {
  if (!(err instanceof ConcurrencyConflict)) throw err;
  const fresh = await repo.load("PO-1001"); // total $9,700
  // Reapplying Sam's line now throws CreditLimitExceeded, which is the correct outcome.
}
```

Con versiones por fila, ambos guardados habrían tenido éxito y el pedido quedaría en 10 300 $. Con una sola versión compartida, el segundo guardado falla, y la invariante se vuelve a verificar contra el estado actual real.

Para la forma pesimista, resuelve cualquier miembro hasta su raíz y bloquea la raíz mediante tu gestor de [Bloqueo pesimista fuera de línea](../bloqueo-pesimista-fuera-de-línea/):

```typescript
import type { Tx } from "./purchase-order-repository.js";

async function lockOrderForLine(db: Tx, locks: { acquire(type: string, id: string, owner: string, name: string): Promise<void> }, lineId: string, user: { sessionId: string; name: string }) {
  const { rows } = await db.query<{ orderId: string }>(`SELECT order_id AS "orderId" FROM order_lines WHERE id = $1`, [lineId]);
  if (!rows[0]) throw new Error(`line ${lineId} not found`);
  await locks.acquire("order", rows[0].orderId, user.sessionId, user.name); // one lock covers the whole order
  return rows[0].orderId;
}
```

## Cuándo usarlo

- Los objetos forman un grupo que se carga, se edita y se guarda junto, como un pedido y sus líneas o una póliza y sus coberturas.
- Las invariantes de negocio abarcan varios objetos del grupo y deben verificarse contra un estado consistente.
- De otro modo necesitarías muchos bloqueos de grano fino por transacción de negocio, con el coste y el riesgo de interbloqueo que eso trae.
- Los objetos hijos se crean y se borran a menudo, así que no hay nada estable que bloquear a nivel de fila.
- Tu modelo de dominio ya define agregados ([Agregado](../agregado/)) con raíces claras.

## Cuándo no usarlo

- Distintas personas editan habitualmente los miembros del grupo de forma independiente, y esas ediciones no interactúan. Un bloqueo grueso convierte un trabajo paralelo inofensivo en conflictos.
- El grupo es muy grande o no tiene límite (un cliente y todos sus pedidos de la historia). El bloqueo se vuelve un punto caliente que pone en fila trabajo no relacionado.
- No hay una raíz clara o los objetos pertenecen a varios grupos. Forzar un dueño único distorsiona el modelo.
- Cada objeto es un registro completamente independiente sin invariantes compartidas. El [Bloqueo optimista fuera de línea](../bloqueo-optimista-fuera-de-línea/) simple por fila es más sencillo.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Un bloqueo o una versión por transacción de negocio en lugar de muchos. | Menos concurrencia: las ediciones no relacionadas dentro de un grupo ahora entran en conflicto. |
| Las invariantes de todo el grupo quedan protegidas. | Cada escritura a un miembro debe tocar la raíz, lo que agrega una escritura. |
| Sin interbloqueos por el orden de los bloqueos dentro del grupo. | Los miembros necesitan una forma barata de encontrar su raíz. |
| Las inserciones y eliminaciones de hijos quedan cubiertas. | Elegir las fronteras del grupo es una decisión de diseño fácil de equivocar. |
| Coincide con las fronteras de los agregados de DDD. | Un grupo grande se vuelve un punto caliente de contención. |

La tensión central es la granularidad. Los bloqueos de grano fino dan la máxima concurrencia y pasan por alto los conflictos que solo aparecen entre objetos; los bloqueos de grano grueso detectan esos conflictos y ponen en fila trabajo que no lo necesitaba. El grano correcto es la frontera de consistencia de las reglas de negocio. Si una invariante cruza la frontera, el grupo es demasiado pequeño; si las personas usuarias chocan constantemente en miembros no relacionados, es demasiado grande. El diseño de agregados y el diseño de bloqueos son la misma decisión.

## Notas de implementación

- **Sube la versión de la raíz en cada cambio de un miembro.** El bug más común es un camino de código que actualiza una línea directamente sin tocar la versión de la raíz. Encauza todas las escrituras por el repositorio del agregado, o hazlo cumplir con un [Bloqueo implícito](../bloqueo-implícito/).
- **Objeto de versión compartida.** La versión de PoEAA de la forma optimista usa un objeto de versión compartida al que hace referencia cada miembro, cargado una vez por sesión mediante un [Mapa de identidad](../mapa-de-identidad/). Una columna de versión en la fila raíz es el equivalente relacional más simple.
- **¿Verificar la versión aunque nada haya cambiado?** Si la transacción de negocio toma una decisión basada en el grupo sin escribirlo, incrementa de todos modos la versión de la raíz (JPA lo llama incremento forzado) o vuelve a leerla en la transacción de confirmación para detectar las lecturas inconsistentes.
- **Mantén pequeños los grupos.** Tanto Evans como Vernon aconsejan agregados pequeños. Un grupo más pequeño te da bloqueos más finos sin renunciar a las invariantes.
- **Mapea los hijos como dependientes.** El [Mapeo dependiente](../mapeo-dependiente/) es adecuado para los miembros que no tienen identidad fuera del grupo, y hace sencillo «reemplazar los hijos al guardar».
- **Pruebas.** Escribe una prueba con dos copias del mismo agregado que cambien miembros distintos, y verifica que el segundo guardado falle.

## Usos conocidos

- Los proveedores de Jakarta Persistence (JPA) como Hibernate ofrecen el modo de bloqueo `OPTIMISTIC_FORCE_INCREMENT`, que se usa para subir la versión de una entidad raíz cuando solo cambiaron sus hijos.
- Las implementaciones de diseño guiado por el dominio suelen poner una sola versión en la raíz del agregado y tratan a las entidades hijas como cubiertas por ella, que es la forma de versión compartida de este patrón.
- Las bases de datos de documentos como Azure Cosmos DB guardan un agregado como un solo documento con un solo `ETag`, lo que hace de cada escritura a cualquier parte de él una verificación optimista de grano grueso.
- Los motores de bases de datos relacionales usan bloqueos de intención sobre tablas y páginas por encima de los bloqueos de fila, la forma del bloqueo de granularidad múltiple a nivel de transacción del sistema.

## Patrones relacionados

- [Bloqueo optimista fuera de línea](../bloqueo-optimista-fuera-de-línea/): el mecanismo por registro; el bloqueo de grano grueso lo amplía a una versión compartida.
- [Bloqueo pesimista fuera de línea](../bloqueo-pesimista-fuera-de-línea/): el mecanismo por registro; el bloqueo de grano grueso lo amplía a un bloqueo de raíz.
- [Bloqueo implícito](../bloqueo-implícito/): se asegura de que cada escritura de un miembro pase por el bloqueo del grupo.
- [Agregado](../agregado/): el concepto del diseño guiado por el dominio que define el grupo natural de bloqueo.
- [Unidad de trabajo](../unidad-de-trabajo/): confirma todo el grupo en una transacción y ejecuta la verificación de versión de la raíz.
- [Mapeo dependiente](../mapeo-dependiente/): mapea los hijos que viven y mueren con su raíz.
- [Mapa de identidad](../mapa-de-identidad/): garantiza que cada miembro vea el mismo objeto de versión compartida.

## Referencias y lecturas adicionales

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. El capítulo 16, «Offline Concurrency Patterns», donde David Rice y Matt Foemmel describen Coarse-Grained Lock. <https://martinfowler.com/books/eaa.html>
- Martin Fowler, «Coarse Grained Lock», Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/coarseGrainedLock.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. El capítulo 6 presenta los agregados y sus fronteras de consistencia.
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013. El capítulo 10, «Aggregates», cubre los agregados pequeños y la concurrencia.
- Jim Gray, Raymond A. Lorie, Gianfranco R. Putzolu e Irving L. Traiger, «Granularity of Locks and Degrees of Consistency in a Shared Data Base», 1976. El origen del bloqueo de granularidad múltiple.
- Hibernate ORM User Guide, «Locking». <https://docs.jboss.org/hibernate/orm/6.4/userguide/html_single/Hibernate_User_Guide.html>
- Microsoft, «Handling Concurrency Conflicts», documentación de Entity Framework Core. <https://learn.microsoft.com/en-us/ef/core/saving/concurrency>
- Wikipedia, «Multiple granularity locking». <https://en.wikipedia.org/wiki/Multiple_granularity_locking>
