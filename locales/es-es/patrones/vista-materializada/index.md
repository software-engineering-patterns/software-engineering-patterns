---
title: Vista materializada
slug: vista-materializada
category: cloud
kind: pattern
summary: Precalcula y guarda los datos que necesita una consulta, con la forma que necesita, para que las lecturas sigan siendo rápidas incluso cuando los datos de origen están dispersos o guardados en un formato incómodo de consultar.
aliases:
  - Modelo de lectura
  - Proyección
  - Materialized View
  - Read Model
  - Projection
tags:
  - data
  - performance
  - cqrs
  - eventual-consistency
related:
  - segregación-de-responsabilidades-de-comandos-y-consultas
  - fuente-de-eventos
  - tabla-de-índices
  - caché-lateral
  - desnormalización
  - captura-de-datos-de-cambios
  - transferencia-de-estado-transportada-por-eventos
---
# Vista materializada

## Resumen

Una vista materializada es una copia de los datos que se reorganizó por adelantado para un tipo particular de consulta. En lugar de unir, filtrar y agregar en el momento de la lectura, haces ese trabajo una vez cuando cambian los datos de origen y guardas el resultado. Las lecturas se vuelven búsquedas baratas; el coste se mueve al camino de escritura y a mantener la vista al día.

## También conocido como

Modelo de lectura (read model) y proyección (projection), sobre todo en sistemas construidos con [Segregación de responsabilidades de comandos y consultas](../segregación-de-responsabilidades-de-comandos-y-consultas/) o [Fuente de eventos](../fuente-de-eventos/). Los productos de bases de datos usan «vista materializada» para una versión integrada, gestionada por el motor, de la misma idea; «vista indexada» (indexed view) es el término de SQL Server.

## Intención

Atender una consulta específica, frecuente o costosa desde un almacenamiento que ya guarda la respuesta, para que el modelo de datos en el que escribes pueda seguir optimizado para la escritura, y la consulta no pague por esa decisión.

## Problema

Imagina una tienda en línea cuyos pedidos viven en una base de datos de documentos. Cada documento de pedido guarda el ID del cliente, los artículos, los precios y el estado. Ese modelo es excelente para levantar y actualizar un pedido: un documento, una escritura, sin joins.

Ahora la página de la cuenta necesita mostrarle a cada cliente un resumen: cuántos pedidos ha hecho, cuánto ha gastado este año, cuál fue su pedido más reciente y cuántos pedidos siguen en tránsito. Con el modelo actual, cada vista de la página carga cada pedido de ese cliente y suma las cosas. Para un cliente con tres pedidos eso está bien. Para una cuenta empresarial con 40 000 pedidos tarda segundos, lee megabytes y se ejecuta en cada carga de página. El panel de soporte tiene el mismo problema para todos los clientes, y el equipo de finanzas quiere los ingresos por producto por día, lo que significa escanear cada pedido jamás hecho.

Podrías cambiar el esquema de los pedidos para que se adapte a esas consultas, pero entonces el camino de escritura empeora, y la siguiente consulta querrá otra forma igualmente. Podrías añadir una caché, pero una caché guarda el resultado de la consulta lenta después de los hechos; la primera lectura sigue siendo lenta, y todavía necesitas saber cuándo descartar el valor en caché. El problema de fondo es que los datos están guardados con la forma que le conviene al escritor, y el lector quiere otra forma.

## Contexto y fuerzas

- **Los modelos de escritura y los de lectura quieren formas distintas.** El almacenamiento normalizado u orientado a agregados hace las actualizaciones seguras y simples; las consultas quieren los datos ya unidos, filtrados y agregados.
- **Algunas consultas se ejecutan mucho con más frecuencia de lo que cambian los datos.** Pagar el coste completo en cada lectura es un desperdicio cuando la respuesta cambia rara vez.
- **Los datos de origen pueden estar repartidos entre almacenes o servicios.** Una consulta que necesita datos de pedidos, clientes y envíos no puede unir tres bases de datos de forma barata, o no puede en absoluto.
- **Algunos almacenes no pueden ejecutar la consulta.** Los almacenes clave-valor, el almacenamiento de blobs y muchas bases de datos NoSQL ofrecen capacidades de consulta limitadas.
- **La frescura importa, pero rara vez al milisegundo.** Muchas pantallas de lectura toleran una vista que va un segundo o un minuto atrás del origen.
- **Cada copia de los datos es un pasivo.** Cada copia derivada debe mantenerse correcta, reconstruirse después de errores y asegurarse como el original.

## Solución

Construye un conjunto de datos separado, con la forma de la consulta, a partir de los datos de origen y mantenlo al día conforme cambia el origen. La vista nunca es el sistema de registro: siempre se puede descartar y reconstruir desde el origen. Las escrituras van al origen; las lecturas que necesitan la forma precalculada van a la vista.

Hay dos formas generales de mantener la vista al día:

- **Actualización incremental.** Cada cambio en el origen (un evento de dominio, un registro de [Captura de datos de cambios](../captura-de-datos-de-cambios/), un mensaje) se aplica a la vista conforme ocurre. Esto mantiene bajo el retraso y el trabajo proporcional al cambio.
- **Refresco completo o periódico.** Un proceso recalcula toda la vista según un horario o bajo demanda. Esto es más simple y se corrige solo, pero la vista está tan desactualizada como el tiempo desde el último refresco, y el coste del refresco crece con los datos.

Muchos sistemas usan ambas: actualizaciones incrementales para la frescura, y una reconstrucción completa ocasional para reparar desviaciones y aplicar cambios en la propia lógica de la vista.

Los participantes son:

- **Almacén de origen**: el sistema de registro en el que escriben los comandos.
- **Flujo de cambios**: el flujo de cambios del origen, como los eventos de dominio, una bandeja de salida o el registro de cambios de una base de datos.
- **Proyector** (también llamado constructor de vistas o desnormalizador): consume los cambios y actualiza la vista. Debe ser [idempotente](https://en.wikipedia.org/wiki/Idempotence) y consciente del orden, porque los flujos vuelven a entregar y a veces reordenan.
- **Almacén de la vista**: guarda los datos precalculados. Puede ser una tabla en la misma base de datos, una base de datos distinta, un índice de búsqueda o una caché.
- **Lado de consulta**: el código de aplicación que lee solo de la vista.

La idea es antigua y está bien estudiada: las bases de datos relacionales han ofrecido una funcionalidad de [vista materializada](https://en.wikipedia.org/wiki/Materialized_view) durante décadas. El patrón en la nube la generaliza a los casos donde el origen y la vista viven en almacenes distintos, a menudo de servicios distintos, y donde es la aplicación, y no el motor de la base de datos, la que mantiene la vista al día.

## Estructura

```mermaid
flowchart LR
    Client[Client] -->|commands| Write[Order service]
    Write -->|writes| Source[(Order store)]
    Write -->|publishes| Feed[[Change feed]]
    Feed --> Projector[Projector]
    Projector -->|upserts| View[(Customer summary view)]
    Client -->|queries| Read[Account page API]
    Read -->|reads| View
    Rebuild[Rebuild job] -.->|replays source| Projector
```

Los comandos van al servicio de pedidos, que escribe en el almacén de pedidos y publica un cambio por cada transición de estado. El proyector consume esos cambios y actualiza una fila por cliente en la vista de resumen. La página de la cuenta lee solo esa fila. Cuando cambia la lógica del proyector o un error corrompe la vista, un proceso de reconstrucción vuelve a pasar los datos de origen por el mismo proyector hacia una vista nueva, que luego reemplaza a la antigua.

## Ejemplo

El servicio de pedidos publica eventos con un número de secuencia por pedido. El proyector mantiene al día un resumen por cliente y registra, por pedido, el último número de secuencia que aplicó. Ese registro hace inofensivos los eventos entregados de nuevo y permite que el proyector ignore los desactualizados.

```typescript
type OrderEvent =
  | { type: "OrderPlaced"; orderId: string; customerId: string; seq: number; totalCents: number; placedAt: string }
  | { type: "OrderShipped"; orderId: string; customerId: string; seq: number; shippedAt: string }
  | { type: "OrderDelivered"; orderId: string; customerId: string; seq: number; deliveredAt: string }
  | { type: "OrderCanceled"; orderId: string; customerId: string; seq: number; refundCents: number };

interface CustomerOrderSummary {
  customerId: string;
  orderCount: number;
  lifetimeSpendCents: number;
  inTransitCount: number;
  lastOrderId: string | null;
  lastOrderAt: string | null;
  version: number; // optimistic concurrency token for the view row
}

interface OrderProgress {
  lastSeq: number;
  status: "placed" | "shipped" | "delivered" | "canceled";
}

interface SummaryViewStore {
  getSummary(customerId: string): Promise<CustomerOrderSummary | undefined>;
  getProgress(orderId: string): Promise<OrderProgress | undefined>;
  // Writes both records atomically, failing if the summary version changed.
  save(summary: CustomerOrderSummary, orderId: string, progress: OrderProgress): Promise<boolean>;
}

export class CustomerSummaryProjector {
  constructor(private readonly store: SummaryViewStore) {}

  async apply(event: OrderEvent): Promise<void> {
    for (let attempt = 0; attempt < 5; attempt++) {
      const progress = await this.store.getProgress(event.orderId);
      if (progress && event.seq <= progress.lastSeq) return; // duplicate or stale: already applied

      const current = (await this.store.getSummary(event.customerId)) ?? emptySummary(event.customerId);
      const { summary, status } = reduce(current, progress?.status, event);
      const saved = await this.store.save(
        { ...summary, version: current.version + 1 },
        event.orderId,
        { lastSeq: event.seq, status },
      );
      if (saved) return;
      // Another projector instance updated this customer first; reload and retry.
    }
    throw new Error(`Could not apply ${event.type} for order ${event.orderId}`);
  }
}

function emptySummary(customerId: string): CustomerOrderSummary {
  return { customerId, orderCount: 0, lifetimeSpendCents: 0, inTransitCount: 0, lastOrderId: null, lastOrderAt: null, version: 0 };
}

function reduce(
  s: CustomerOrderSummary,
  previous: OrderProgress["status"] | undefined,
  e: OrderEvent,
): { summary: CustomerOrderSummary; status: OrderProgress["status"] } {
  switch (e.type) {
    case "OrderPlaced": {
      const newer = !s.lastOrderAt || e.placedAt > s.lastOrderAt;
      return {
        summary: {
          ...s,
          orderCount: s.orderCount + 1,
          lifetimeSpendCents: s.lifetimeSpendCents + e.totalCents,
          lastOrderId: newer ? e.orderId : s.lastOrderId,
          lastOrderAt: newer ? e.placedAt : s.lastOrderAt,
        },
        status: "placed",
      };
    }
    case "OrderShipped":
      return { summary: { ...s, inTransitCount: s.inTransitCount + 1 }, status: "shipped" };
    case "OrderDelivered":
      return {
        summary: { ...s, inTransitCount: previous === "shipped" ? s.inTransitCount - 1 : s.inTransitCount },
        status: "delivered",
      };
    case "OrderCanceled":
      return {
        summary: {
          ...s,
          lifetimeSpendCents: s.lifetimeSpendCents - e.refundCents,
          inTransitCount: previous === "shipped" ? s.inTransitCount - 1 : s.inTransitCount,
        },
        status: "canceled",
      };
  }
}
```

El lado de consulta ahora es trivial, y una reconstrucción reutiliza el mismo proyector contra un almacén vacío:

```typescript
export async function getAccountSummary(store: SummaryViewStore, customerId: string) {
  const summary = await store.getSummary(customerId);
  return summary ?? emptySummary(customerId); // a brand-new customer has no row yet
}

// Rebuild into a fresh store, then switch readers over once it has caught up.
export async function rebuildSummaries(
  history: AsyncIterable<OrderEvent>, // replayed from the order store or event log, in per-order sequence
  freshStore: SummaryViewStore,
): Promise<number> {
  const projector = new CustomerSummaryProjector(freshStore);
  let applied = 0;
  for await (const event of history) {
    await projector.apply(event);
    applied++;
  }
  return applied;
}
```

Tres detalles cargan el peso aquí. La revisión de la secuencia por pedido hace que el proyector sea seguro ante la entrega de al menos una vez, que es lo que te da casi cualquier broker de mensajes. La revisión de versión en la fila de resumen impide que dos instancias del proyector sobrescriban el trabajo de la otra. Y como la vista es derivada, la corrección de un error en `reduce` se despliega reconstruyendo, no escribiendo una migración de datos única.

## Cuándo usarlo

- Una consulta es costosa de calcular desde el origen (joins, agregaciones, escaneos) y se ejecuta mucho con más frecuencia de lo que cambian los datos subyacentes.
- El almacén de origen no puede ejecutar la consulta en absoluto, por ejemplo, un almacén clave-valor o el almacenamiento de blobs, o los datos están repartidos entre varios servicios o bases de datos.
- Usas la [Segregación de responsabilidades de comandos y consultas](../segregación-de-responsabilidades-de-comandos-y-consultas/) o la [Fuente de eventos](../fuente-de-eventos/), donde el registro de eventos tiene una forma pobre para las consultas y los modelos de lectura son la forma esperada de atenderlas.
- Distintos consumidores necesitan distintas formas de los mismos datos: un índice de búsqueda, una tabla de informes y un resumen por cliente.
- Quieres exponer un subconjunto de los datos a un consumidor sin darle acceso al origen completo, por ejemplo, una vista de informes que omite los datos personales.

## Cuándo no usarlo

- El origen es simple y la consulta ya es rápida con un índice ordinario. Añade primero el índice; una [Tabla de índices](../tabla-de-índices/) o un índice de la base de datos es mucho más barato de operar.
- Los lectores necesitan datos estrictamente actuales justo después de una escritura, como un saldo de cuenta usado para autorizar un retiro. Una vista atrasada mentirá en el peor momento.
- Los datos cambian mucho con más frecuencia de lo que se leen. Gastarías la mayor parte de tu capacidad actualizando una vista que nadie mira.
- El resultado de una consulta lenta solo necesita reutilizarse por un rato. La [Caché lateral](../caché-lateral/) es más simple: calcula bajo demanda y expira, sin un flujo de cambios que operar.
- No tienes un flujo de cambios fiable ni una forma de reconstruir. Una vista que no puedes reparar se desviará en silencio.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Las lecturas se vuelven búsquedas baratas con exactamente la forma que necesita la consulta | Las escrituras hacen trabajo extra, ya sea en línea o en un proyector que debes operar |
| El modelo de escritura se mantiene optimizado para la consistencia y la simplicidad | La vista va atrás del origen; los lectores ven [consistencia eventual](https://en.wikipedia.org/wiki/Eventual_consistency) |
| Funciona entre almacenes y servicios que no se pueden unir | Más almacenamiento, más copias de datos que asegurar y gobernar |
| Cada consumidor puede tener su propia vista a la medida | Los proyectores deben gestionar duplicados, reordenamientos y cambios de esquema |
| Las vistas son desechables: arregla la lógica y reconstruye | Las reconstrucciones de vistas grandes consumen tiempo y capacidad, y necesitan un plan de cambio |

La tensión central está entre la velocidad de lectura y la frescura, pagada en complejidad operativa. Una vista materializada hace rápidas las lecturas haciendo el trabajo temprano, y «temprano» significa que la respuesta puede estar desactualizada. Decide por pantalla cuánto retraso es aceptable, mide el retraso real (el tiempo entre un cambio en el origen y su aparición en la vista) y alerta sobre él. Cuando una persona usuaria deba ver su propia escritura de inmediato, gestiona ese caso de forma explícita, por ejemplo, devolviendo el estado nuevo desde el comando o leyendo el origen para esa única solicitud, en lugar de abandonar la vista para todos.

## Notas de implementación

- **Haz el proyector idempotente y consciente del orden.** Rastrea la última posición aplicada por entidad o por partición. Sin eso, un «OrderPlaced» entregado de nuevo duplica el gasto de un cliente.
- **Publica los cambios de forma fiable.** Si el servicio escribe el pedido y luego publica un evento en un paso separado, una caída entre los dos pierde el evento para siempre. Usa una [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/) o la [Captura de datos de cambios](../captura-de-datos-de-cambios/) para que el flujo de cambios no pueda perder una escritura confirmada.
- **Planifica las reconstrucciones desde el primer día.** Construye la vista nueva junto a la antigua, déjala ponerse al día, luego cambia a los lectores y borra la vista antigua. Este enfoque azul-verde también gestiona los cambios de esquema en la vista.
- **Guarda lo que necesita la consulta, y poco más.** Una vista que copia registros de origen completos invita a la gente a tratarla como una segunda fuente de verdad.
- **Expón la desactualización.** Guarda la posición o la marca de tiempo del origen que refleja cada fila, para que la UI pueda decir «actualizado hace 30 segundos» y las personas operadoras puedan medir el retraso.
- **Conoce las opciones de tu motor.** En una sola base de datos relacional, una vista materializada nativa puede bastar. PostgreSQL refresca sus vistas materializadas bajo demanda con `REFRESH MATERIALIZED VIEW`, y la opción `CONCURRENTLY` permite que las lecturas continúen durante el refresco. Las vistas nativas no abarcan varias bases de datos ni servicios, que es donde entra el patrón a nivel de aplicación.
- **Prueba el reductor como una función pura.** Dale una secuencia de eventos y verifica el resumen resultante. Incluye duplicados y eventos fuera de orden en los datos de prueba.

## Usos conocidos

- PostgreSQL, Oracle Database y otras bases de datos relacionales ofrecen vistas materializadas nativas; SQL Server ofrece vistas indexadas, que el motor mantiene en cada escritura.
- Apache Kafka Streams y ksqlDB mantienen tablas actualizadas continuamente a partir de flujos de eventos, que las aplicaciones consultan como vistas materializadas.
- Los sistemas con fuente de eventos construidos sobre frameworks como Axon Framework o EventStoreDB usan proyecciones para construir modelos de lectura a partir del registro de eventos.
- Los índices de búsqueda como Elasticsearch u OpenSearch a menudo se alimentan desde una base de datos primaria como vistas de los mismos datos optimizadas para las consultas.

## Patrones relacionados

- [Segregación de responsabilidades de comandos y consultas](../segregación-de-responsabilidades-de-comandos-y-consultas/): separa el modelo de escritura de los modelos de lectura; las vistas materializadas son los modelos de lectura habituales.
- [Fuente de eventos](../fuente-de-eventos/): guarda los cambios como eventos, lo que hace las proyecciones en vistas tanto necesarias como fáciles de reconstruir.
- [Tabla de índices](../tabla-de-índices/): un índice secundario estrecho sobre un almacén que no lo tiene; una vista materializada es un resultado completo reorganizado, no solo un camino de búsqueda.
- [Caché lateral](../caché-lateral/): guarda en caché los resultados de las consultas bajo demanda y los expira; una vista materializada se calcula por adelantado a partir de los cambios.
- [Desnormalización](../desnormalización/): duplica datos dentro de un esquema para acelerar las lecturas; una vista materializada son datos desnormalizados mantenidos como un artefacto separado y reconstruible.
- [Captura de datos de cambios](../captura-de-datos-de-cambios/): una fuente fiable de eventos de cambio para los proyectores.
- [Transferencia de estado transportada por eventos](../transferencia-de-estado-transportada-por-eventos/): permite que otro servicio construya su propia vista local a partir de los datos en los eventos.

## Referencias y lecturas adicionales

- Microsoft, «Materialized View pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/materialized-view>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017. Los capítulos 3, 11 y 12 tratan las vistas materializadas, los datos derivados y el procesamiento de flujos. <https://dataintensive.net/>
- Martin Kleppmann, *Making Sense of Stream Processing*, O'Reilly Media, 2016. Incluye «Turning the database inside-out», que plantea las cachés y los índices de las aplicaciones como vistas materializadas sobre un registro.
- Ashish Gupta e Inderpal Singh Mumick (editores), *Materialized Views: Techniques, Implementations, and Applications*, MIT Press, 1999.
- Martin Fowler, «CQRS», martinfowler.com, 2011. <https://martinfowler.com/bliki/CQRS.html>
- Microsoft, «CQRS pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/cqrs>
- PostgreSQL Global Development Group, «Materialized Views», documentación de PostgreSQL. <https://www.postgresql.org/docs/current/rules-materializedviews.html>
- Wikipedia, «Materialized view». <https://en.wikipedia.org/wiki/Materialized_view>
