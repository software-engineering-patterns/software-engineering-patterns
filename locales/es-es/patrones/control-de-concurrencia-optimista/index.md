---
title: Control de concurrencia optimista
slug: control-de-concurrencia-optimista
category: concurrency
kind: pattern
summary: Deja que las transacciones avancen sin cerrojos, luego revisa al confirmar que nada de lo que leyeron haya cambiado, y reintenta o rechaza las que entran en conflicto.
aliases:
  - OCC
  - Bloqueo optimista
  - Concurrencia optimista
  - Optimistic Concurrency Control
  - Optimistic locking
  - Optimistic concurrency
tags:
  - concurrency
  - transactions
  - databases
  - versioning
related:
  - bloqueo-optimista-fuera-de-línea
  - bloqueo-pesimista-fuera-de-línea
  - memoria-transaccional-de-software
  - valor-versionado
  - solicitud-condicional
  - reintento
  - retroceso-exponencial-con-fluctuación
  - unidad-de-trabajo
---
# Control de concurrencia optimista

## Resumen

El control de concurrencia optimista (OCC, por sus siglas en inglés) supone que los conflictos son raros y no bloquea nada mientras el trabajo está en curso. Cada transacción lee lo que necesita, calcula sus cambios en privado y, al confirmar, revisa que los datos que leyó sigan siendo la versión que vio. Si lo son, los cambios se escriben; si no, la transacción se aborta y se reintenta o se notifica como un conflicto.

## También conocido como

OCC, bloqueo optimista (optimistic locking, aunque no se retiene ningún cerrojo) y concurrencia optimista. En las APIs HTTP la misma idea aparece como solicitudes condicionales con etiquetas de entidad (ETags).

## Intención

Evitar las actualizaciones perdidas y las escrituras inconsistentes sin hacer que los lectores y los escritores se esperen entre sí, detectando los conflictos en el momento de confirmar en lugar de prevenirlos de antemano.

## Problema

Un servicio de inventario guarda una fila por producto: unidades en existencia, unidades reservadas, etcétera. Dos solicitudes de checkout por los últimos tres teclados llegan con unos milisegundos de diferencia. Cada una lee la fila, ve tres disponibles, reserva dos y escribe de vuelta `reserved = 2`. Ambas tienen éxito. El almacén ahora tiene cuatro unidades prometidas y tres en el estante. Esto es una [actualización perdida](https://en.wikipedia.org/wiki/Lost_update): la segunda escritura sobrescribió en silencio a la primera, basándose en datos que ya estaban desactualizados.

La corrección obvia es un cerrojo: `SELECT ... FOR UPDATE`, o un mutex alrededor de leer, modificar y escribir. Funciona, pero cada checkout de un producto popular ahora se forma detrás de los demás, el tiempo de espera por cerrojos aparece en la latencia de cola, y una solicitud que muere mientras tiene un cerrojo detiene a todos hasta un tiempo de espera. La mayor parte del tiempo, dos checkouts tocan productos distintos, así que toda esa espera no compra nada.

El mismo problema aparece con las personas. Una persona de soporte abre el formulario de dirección de un cliente, va por un café y guarda veinte minutos después, sobrescribiendo una corrección que el cliente hizo mientras tanto. No puedes retener un cerrojo de base de datos durante veinte minutos.

## Contexto y fuerzas

- **Los conflictos son poco comunes.** La mayoría de las transacciones concurrentes tocan registros distintos.
- **Esperar es costoso.** Los cerrojos añaden latencia, reducen el rendimiento y arriesgan el [interbloqueo](https://en.wikipedia.org/wiki/Deadlock) y los cerrojos atascados.
- **Las actualizaciones perdidas son inaceptables.** Las sobrescrituras silenciosas corrompen inventarios, saldos y documentos.
- **Cierto trabajo abarca periodos largos.** Las ediciones de las personas usuarias y los flujos de varias solicitudes no pueden retener cerrojos.
- **El retrabajo debe ser costeable.** Una transacción abortada rehace sus lecturas y su cómputo, lo que está bien si eso es barato y no tiene efectos secundarios.
- **Quienes llaman necesitan una señal clara.** Un conflicto debería distinguirse de otros errores para poder reintentarlo o mostrárselo a una persona usuaria.

## Solución

H. T. Kung y John T. Robinson describieron el esquema en 1981 en tres fases:

1. **Fase de lectura.** La transacción lee datos, anotando la versión de cada elemento, y calcula sus escrituras en privado.
2. **Fase de validación.** Al confirmar, el sistema revisa si algún elemento que leyó la transacción fue cambiado por una transacción que confirmó después de la lectura.
3. **Fase de escritura.** Si la validación pasa, las escrituras privadas se vuelven visibles. Si no, la transacción se aborta.

En el código de aplicación, la forma más común es una **columna de versión** combinada con una escritura condicional. Cada fila lleva un número de versión (o una marca de tiempo, un hash o un ETag). La actualización dice «asigna estos valores, e incrementa la versión, solo donde la versión siga siendo la que leí». La base de datos realiza la validación y la escritura como una sola sentencia atómica. Si se afectaron cero filas, otra transacción llegó primero.

Los participantes son:

- **Registro versionado**: datos más una versión que cambia en cada escritura.
- **Transacción**: lee registros y recuerda sus versiones.
- **Validador**: la escritura condicional, la operación de comparar e intercambiar o la revisión al confirmar.
- **Manejador de conflictos**: reintenta todo el ciclo de leer, calcular y escribir, fusiona o le notifica el conflicto a quien llama.

El reintento debe empezar con una lectura fresca. Reintentar solo la escritura con los mismos valores desactualizados simplemente fallaría otra vez o, peor, tendría éxito contra una revisión de versión que te saltaste.

OCC está junto a varias entradas del catálogo. El [Bloqueo optimista fuera de línea](../bloqueo-optimista-fuera-de-línea/) es la versión para aplicaciones empresariales del catálogo de Martin Fowler, enfocada en las transacciones de negocio que abarcan varias solicitudes y el tiempo que una persona usuaria se toma para pensar. La [Memoria transaccional de software](../memoria-transaccional-de-software/) aplica OCC a las variables en memoria. Una [Solicitud condicional](../solicitud-condicional/) lleva la revisión de versión a través de HTTP con `If-Match`. El [Bloqueo pesimista fuera de línea](../bloqueo-pesimista-fuera-de-línea/) es la estrategia opuesta: bloquear primero, para que los conflictos no puedan ocurrir.

## Estructura

```mermaid
sequenceDiagram
    participant A as Checkout A
    participant B as Checkout B
    participant DB as Inventory table
    A->>DB: read KB-101 (reserved 0, version 7)
    B->>DB: read KB-101 (reserved 0, version 7)
    A->>DB: update reserved = 2 where version = 7
    DB-->>A: 1 row updated (now version 8)
    B->>DB: update reserved = 2 where version = 7
    DB-->>B: 0 rows updated (conflict)
    B->>DB: re-read KB-101 (reserved 2, version 8)
    B-->>B: only 1 available, reject or reserve less
```

Ambos checkouts leen la versión 7 y avanzan sin bloquearse entre sí. A confirma primero y la versión se vuelve 8. La actualización condicional de B no coincide con ninguna fila, así que B sabe que su vista estaba desactualizada. Vuelve a leer, reaplica su regla de negocio contra el estado actual y esta vez descubre correctamente que no hay suficientes existencias.

## Ejemplo

El repositorio de abajo usa una columna de versión y un `UPDATE` condicional. La interfaz `Db` coincide con la forma de los clientes de PostgreSQL comunes, donde `rowCount` indica cuántas filas cambiaron.

```typescript
interface QueryResult<Row> { rows: Row[]; rowCount: number | null }
interface Db { query<Row = unknown>(sql: string, params: unknown[]): Promise<QueryResult<Row>> }

export class ConcurrencyConflictError extends Error {
  constructor(public readonly entity: string, public readonly id: string, public readonly expectedVersion: number) {
    super(`${entity} ${id} changed since version ${expectedVersion}`);
    this.name = "ConcurrencyConflictError";
  }
}

export interface InventoryItem { sku: string; onHand: number; reserved: number; version: number }

export class InventoryRepository {
  constructor(private readonly db: Db) {}

  async get(sku: string): Promise<InventoryItem> {
    const { rows } = await this.db.query<InventoryItem>(
      `SELECT sku, on_hand AS "onHand", reserved, version FROM inventory WHERE sku = $1`,
      [sku],
    );
    const item = rows[0];
    if (!item) throw new Error(`unknown sku ${sku}`);
    return item;
  }

  async save(item: InventoryItem): Promise<InventoryItem> {
    const result = await this.db.query(
      `UPDATE inventory
          SET on_hand = $2, reserved = $3, version = version + 1
        WHERE sku = $1 AND version = $4`,
      [item.sku, item.onHand, item.reserved, item.version],
    );
    if (result.rowCount !== 1) throw new ConcurrencyConflictError("inventory", item.sku, item.version);
    return { ...item, version: item.version + 1 };
  }
}
```

Un pequeño auxiliar vuelve a ejecutar todo el ciclo de leer, validar y escribir ante un conflicto, con retroceso exponencial con tope y fluctuación completa para que las solicitudes que chocan se repartan en lugar de volver a chocar.

```typescript
export async function withOptimisticRetry<T>(
  operation: () => Promise<T>,
  { maxAttempts = 5, baseDelayMs = 10, maxDelayMs = 500 } = {},
): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await operation();
    } catch (error) {
      if (!(error instanceof ConcurrencyConflictError) || attempt >= maxAttempts) throw error;
      const ceiling = Math.min(maxDelayMs, baseDelayMs * 2 ** (attempt - 1));
      await new Promise((resolve) => setTimeout(resolve, Math.random() * ceiling));
    }
  }
}

export class InsufficientStockError extends Error {}

export function reserveStock(repo: InventoryRepository, sku: string, quantity: number): Promise<InventoryItem> {
  return withOptimisticRetry(async () => {
    const item = await repo.get(sku); // read phase: always fresh on each attempt
    const available = item.onHand - item.reserved;
    if (available < quantity) throw new InsufficientStockError(`${sku}: ${available} available`);
    return repo.save({ ...item, reserved: item.reserved + quantity }); // validate and write
  });
}
```

El reintento automático es lo correcto cuando una máquina puede recalcular el cambio con seguridad. Cuando el cambio lo hizo una persona, reintentar descartaría su criterio, así que el conflicto vuelve a ella. Este manejador expone la versión como un ETag y exige `If-Match` en las actualizaciones, devolviendo `412 Precondition Failed` cuando no coincide.

```typescript
interface Address { line1: string; city: string; postalCode: string; country: string }

export function createAddressHandler(db: Db) {
  return async function updateCustomerAddress(request: Request, customerId: string): Promise<Response> {
    const ifMatch = request.headers.get("if-match");
    const expected = ifMatch?.match(/^"v(\d+)"$/)?.[1];
    if (expected === undefined) return new Response("If-Match header required", { status: 428 });

    const address = (await request.json()) as Address;
    const result = await db.query<{ version: number }>(
      `UPDATE customers SET address = $2, version = version + 1
        WHERE id = $1 AND version = $3 RETURNING version`,
      [customerId, JSON.stringify(address), Number(expected)],
    );
    const updated = result.rows[0];
    if (!updated) {
      return new Response("Customer changed since you loaded it; reload and reapply", { status: 412 });
    }
    return new Response(null, { status: 204, headers: { etag: `"v${updated.version}"` } });
  };
}
```

Un manejador de producción también distinguiría «no existe ese cliente» (404) de «la versión no coincide» (412), por ejemplo, revisando la existencia cuando no se devuelve ninguna fila.

## Cuándo usarlo

- Los conflictos son raros en relación con el número de transacciones, como en la mayoría de los registros de negocio, los perfiles de usuario, los documentos y la configuración.
- El trabajo abarca el tiempo que una persona usuaria se toma para pensar o varias solicitudes, donde retener cerrojos es imposible.
- Quieres que los lectores nunca se bloqueen, y que los escritores se bloqueen solo brevemente en la escritura condicional atómica de la base de datos.
- El almacén ofrece una escritura condicional o comparar e intercambiar: `WHERE version = ?` de SQL, las expresiones de condición de DynamoDB, las versiones de etcd y ZooKeeper, `If-Match` de HTTP.
- Una nueva ejecución es barata y no tiene efectos secundarios externos.

## Cuándo no usarlo

- Unos cuantos registros están extremadamente calientes, como un contador global o el último asiento de un concierto agotado. Bajo una contención fuerte la mayoría de los intentos fallan y los reintentos desperdician capacidad; usa bloqueo pesimista, una [Cola de actualización singular](../cola-de-actualización-singular/) o un incremento atómico en su lugar.
- La transacción tiene efectos secundarios que no puedes rehacer, como cobrar una tarjeta o enviar un correo, antes del punto de confirmación. Muévelos después de la confirmación o a una bandeja de salida.
- Las transacciones largas leen muchos elementos. La probabilidad de que al menos uno haya cambiado crece con el conjunto de lectura, así que las transacciones largas mueren de inanición.
- Hay que garantizarles a las personas usuarias que su trabajo, una vez empezado, se guardará. El bloqueo pesimista les da esa promesa a costa de hacer esperar a los demás.
- La base de datos ya te da la garantía que necesitas, por ejemplo, un solo `UPDATE ... SET reserved = reserved + 2 WHERE on_hand - reserved >= 2` atómico. Eso es más simple que leer, modificar y escribir con una revisión de versión.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| No se retienen cerrojos durante el trabajo, así que no hay esperas por cerrojos ni interbloqueos | Las transacciones en conflicto se abortan y rehacen su trabajo |
| Alto rendimiento cuando los conflictos son raros | El rendimiento se desploma bajo una contención alta |
| Funciona a través de solicitudes y del tiempo para pensar de las personas usuarias | Cada escritor debe respetar la revisión de versión, o no sirve de nada |
| Simple de implementar con una columna de versión | Los conflictos deben gestionarse: reintentar, fusionar o mostrárselos a la persona usuaria |
| Se mapea limpiamente a los ETags de HTTP y a las escrituras condicionales | Las transacciones largas o grandes pueden morir de inanición |

La tensión central está entre esperar y rehacer. El bloqueo pesimista hace que todos esperen por si hay un conflicto; el control optimista deja que todos avancen y hace que los perdedores rehagan su trabajo. Cuál es más barato depende casi por completo de la tasa de conflictos y del coste de rehacer. Mide las tasas de conflicto por tipo de entidad: lo optimista suele ser lo correcto para la cola larga de registros ordinarios, y el puñado de registros de verdad calientes merece un diseño distinto.

## Notas de implementación

- **Versión, no marca de tiempo, cuando puedas.** Un entero que crece de forma monótona no tiene ambigüedad. Las marcas de tiempo pueden coincidir dentro de la resolución del reloj y desviarse entre servidores.
- **Cada camino de escritura debe revisar.** Un script de administración que actualiza filas sin el predicado de versión reintroduce las actualizaciones perdidas. Muchos mapeadores objeto-relacionales (`@Version` de Hibernate, los tokens de concurrencia de Entity Framework) añaden la revisión automáticamente.
- **Vuelve a leer y a decidir al reintentar.** La regla de negocio debe evaluarse de nuevo contra el estado fresco, como hace `reserveStock`.
- **Acota los reintentos y añade fluctuación.** Combina el bucle de reintentos con el [Retroceso exponencial con fluctuación](../retroceso-exponencial-con-fluctuación/) y ríndete después de unos cuantos intentos con un error claro.
- **Valida todo el conjunto de lectura cuando importe.** Una revisión de versión sobre la fila que escribes no protege las decisiones basadas en otras filas que leíste. Incluye esas versiones en la revisión, o usa el aislamiento serializable de la base de datos.
- **Conoce tu nivel de aislamiento.** Muchas bases de datos implementan el [control de concurrencia multiversión](https://en.wikipedia.org/wiki/Multiversion_concurrency_control) y el [aislamiento de instantánea](https://en.wikipedia.org/wiki/Snapshot_isolation), que son optimistas en sí mismos. El nivel serializable de PostgreSQL aborta las transacciones en conflicto con un fallo de serialización que debes reintentar.
- **Haz observables los conflictos.** Cuenta los errores de conflicto por entidad; una tasa en aumento es tu señal de que un registro se ha vuelto caliente.

## Usos conocidos

- Hibernate y la Jakarta Persistence API admiten el bloqueo optimista mediante un atributo `@Version`.
- Entity Framework Core admite tokens de concurrencia y versiones de fila.
- Amazon DynamoDB admite escrituras condicionales, y su mapeador de objetos de Java ofrece bloqueo optimista con un atributo de versión.
- Azure Cosmos DB usa ETags con `If-Match` para la concurrencia optimista.
- Kubernetes rechaza las actualizaciones cuyo `resourceVersion` está desactualizado, y etcd ofrece transacciones de comparar e intercambiar sobre las revisiones.
- Las solicitudes condicionales de HTTP con `ETag` e `If-Match`, definidas en el RFC 9110, evitan las actualizaciones perdidas en las APIs REST.

## Patrones relacionados

- [Bloqueo optimista fuera de línea](../bloqueo-optimista-fuera-de-línea/): la misma idea aplicada a las transacciones de negocio que abarcan varias transacciones del sistema y el tiempo para pensar de las personas usuarias.
- [Bloqueo pesimista fuera de línea](../bloqueo-pesimista-fuera-de-línea/): la estrategia opuesta, que evita los conflictos bloqueando antes de que empiece el trabajo.
- [Memoria transaccional de software](../memoria-transaccional-de-software/): OCC para las variables en memoria, con transacciones componibles.
- [Valor versionado](../valor-versionado/): guarda versiones junto con los valores, que OCC usa para su revisión.
- [Solicitud condicional](../solicitud-condicional/): lleva la revisión de versión sobre HTTP con ETags.
- [Reintento](../reintento/): la respuesta habitual a un conflicto, que vuelve a ejecutar todo el ciclo de leer, validar y escribir.
- [Retroceso exponencial con fluctuación](../retroceso-exponencial-con-fluctuación/): evita que las transacciones reintentadas vuelvan a chocar.
- [Unidad de trabajo](../unidad-de-trabajo/): registra los objetos cambiados y puede aplicar la revisión de versión a cada uno cuando confirma.

## Referencias y lecturas adicionales

- H. T. Kung y John T. Robinson, «On Optimistic Methods for Concurrency Control», *ACM Transactions on Database Systems*, 6(2), 1981. <https://doi.org/10.1145/319566.319567>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, «Optimistic Offline Lock» (con David Rice). <https://martinfowler.com/eaaCatalog/optimisticOfflineLock.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017. El capítulo 7 cubre las actualizaciones perdidas, comparar y asignar, y el aislamiento de instantánea.
- Philip A. Bernstein, Vassos Hadzilacos y Nathan Goodman, *Concurrency Control and Recovery in Database Systems*, Addison-Wesley, 1987.
- R. Fielding, M. Nottingham y J. Reschke (editores), «HTTP Semantics», RFC 9110, 2022, sección 13, «Conditional Requests». <https://www.rfc-editor.org/rfc/rfc9110>
- Microsoft, «Database transactions and optimistic concurrency control», documentación de Azure Cosmos DB. <https://learn.microsoft.com/en-us/azure/cosmos-db/nosql/database-transactions-optimistic-concurrency>
- Amazon Web Services, «DynamoDB and optimistic locking with version number», Amazon DynamoDB Developer Guide. <https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/DynamoDBMapper.OptimisticLocking.html>
- Wikipedia, «Optimistic concurrency control». <https://en.wikipedia.org/wiki/Optimistic_concurrency_control>
