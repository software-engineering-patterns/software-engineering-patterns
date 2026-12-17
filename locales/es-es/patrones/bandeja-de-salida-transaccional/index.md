---
title: Bandeja de salida transaccional
slug: bandeja-de-salida-transaccional
category: distributed-systems
kind: pattern
summary: Escribe los mensajes salientes en una tabla de bandeja de salida en la misma transacción de base de datos que el cambio de negocio, y luego publícalos en el broker desde esa tabla, para que el estado y los mensajes nunca estén en desacuerdo.
aliases:
  - Bandeja de salida
  - Patrón de bandeja de salida
  - Transactional Outbox
  - Outbox
  - Outbox pattern
tags:
  - distributed-systems
  - microservices
  - messaging
  - consistency
  - reliability
related:
  - bandeja-de-entrada-transaccional
  - publicador-por-sondeo
  - seguimiento-del-registro-de-transacciones
  - captura-de-datos-de-cambios
  - saga
  - evento-de-dominio
  - entrega-garantizada
  - receptor-idempotente
---
# Bandeja de salida transaccional

## Resumen

Un servicio que cambia su base de datos y también publica un mensaje enfrenta el problema de la doble escritura: una escritura puede tener éxito mientras la otra falla. La bandeja de salida transaccional elimina el problema insertando el mensaje en una tabla de bandeja de salida dentro de la misma [transacción de base de datos](https://en.wikipedia.org/wiki/Database_transaction) local que el cambio de negocio. Un proceso relé separado lee la bandeja de salida y publica cada mensaje en el [broker de mensajes](https://en.wikipedia.org/wiki/Message_broker), reintentando hasta que el broker lo acepte.

## También conocido como

Bandeja de salida (outbox), patrón de bandeja de salida (outbox pattern). La literatura de mensajería más antigua describe la misma idea como «almacenar y reenviar» (store and forward) y como el lado del productor de la [Entrega garantizada](../entrega-garantizada/).

## Intención

Garantizar que un mensaje se publique si, y solo si, se confirma la transacción de base de datos que lo produjo, sin una transacción distribuida que abarque la base de datos y el broker.

## Problema

Un servicio de pedidos guarda un pedido nuevo y publica un evento `OrderPlaced` para que los servicios de inventario, facturación y correo puedan reaccionar. El primer borrador natural se ve así: inicia una transacción, inserta el pedido, confirma y luego llama a `broker.publish(...)`.

Ahora recorre los casos de falla. Si el proceso se cae, se vuelve a desplegar o pierde su conexión de red después de la confirmación pero antes de la publicación, el pedido existe y nadie en los servicios posteriores se entera nunca. Las existencias nunca se apartan y el cliente nunca recibe una confirmación. Invierte el orden (publicar primero, luego confirmar) y obtienes el error opuesto: la confirmación falla por una violación de restricción o un interbloqueo, y los servicios posteriores actúan con base en un pedido que no existe. Envolver la publicación dentro de la transacción abierta tampoco ayuda: el broker ya aceptó el mensaje antes de que la base de datos decida si confirma.

El arreglo de libro de texto es una transacción distribuida entre la base de datos y el broker usando la [Confirmación en dos fases](../confirmación-en-dos-fases/). En la práctica, la mayoría de los brokers modernos (Apache Kafka, Amazon SQS, la mayoría de los servicios pub/sub en la nube) no participan en transacciones XA, y los que sí lo hacen lo pagan en latencia y fragilidad operativa. Necesitas atomicidad entre dos sistemas que no se van a coordinar entre sí.

## Contexto y fuerzas

- **La base de datos y el broker son sistemas separados.** No hay una transacción compartida, y una caída puede ocurrir entre dos escrituras cualesquiera.
- **Perder mensajes es inaceptable.** Los servicios posteriores, los flujos del patrón [Saga](../saga/) y los modelos de lectura dependen de que se anuncie cada cambio de estado.
- **Los mensajes fantasma son igual de malos.** Un mensaje que describe un cambio que se revirtió corrompe el estado posterior.
- **El camino de la solicitud debería seguir siendo rápido.** Las personas usuarias no deberían esperar un viaje de ida y vuelta al broker, y una interrupción del broker no debería impedir que el servicio acepte pedidos.
- **El orden a menudo importa.** Los consumidores normalmente esperan los eventos sobre una entidad en el orden en que ocurrieron.
- **La entrega exactamente una vez no está disponible.** Cualquier esquema práctico entrega al menos una vez, así que los consumidores deben lidiar con duplicados.

## Solución

Trata la base de datos como la única fuente de verdad tanto del estado como de la intención de publicar. En la misma transacción local que cambia los datos de negocio, inserta una fila en una tabla `outbox` que describa el mensaje: un ID, el tópico de destino, una clave de partición o de agregado, la carga y una marca de tiempo de creación. Se confirman ambas filas o ninguna.

Luego, un relé de mensajes mueve las filas de la bandeja de salida al broker. Publica cada fila, espera la confirmación del broker y solo entonces marca la fila como publicada (o la borra). Si el relé se cae después de publicar pero antes de marcar, la fila se vuelve a publicar al reiniciar. Ese duplicado es el precio de nunca perder un mensaje.

Hay dos formas comunes de construir el relé:

- **[Publicador por sondeo](../publicador-por-sondeo/):** el relé consulta periódicamente la bandeja de salida en busca de filas no publicadas. Simple, portable y funciona en cualquier base de datos, a costa de la carga del sondeo y algo de latencia.
- **[Seguimiento del registro de transacciones](../seguimiento-del-registro-de-transacciones/):** el relé lee el registro de confirmaciones de la base de datos (el registro de escritura anticipada de PostgreSQL, el binlog de MySQL) mediante la [Captura de datos de cambios](../captura-de-datos-de-cambios/) y convierte las filas insertadas en la bandeja de salida en mensajes. Menor latencia, sin consultas de sondeo, más infraestructura.

Los participantes son:

- **Servicio de negocio**: realiza el cambio de estado y escribe la fila de la bandeja de salida en la misma transacción.
- **Tabla de bandeja de salida**: almacenamiento durable y ordenado para los mensajes que esperan publicarse.
- **Relé de mensajes**: lee la bandeja de salida, publica en el broker y registra el progreso.
- **Broker de mensajes**: entrega los mensajes a los suscriptores.
- **Consumidores**: procesan los mensajes de forma idempotente, porque la entrega es al menos una vez. La [Bandeja de entrada transaccional](../bandeja-de-entrada-transaccional/) es la contraparte del lado del consumidor.

## Estructura

```mermaid
flowchart LR
    C[Client] -->|place order| S[Order service]
    subgraph DB[Order database, one local transaction]
        T[(orders)]
        O[(outbox)]
    end
    S -->|insert order| T
    S -->|insert OrderPlaced| O
    R[Message relay] -->|poll or tail log| O
    R -->|publish, await ack| B[[Message broker]]
    R -->|mark published| O
    B --> I[Inventory service]
    B --> E[Email service]
```

El servicio de pedidos nunca habla con el broker. Confirma el pedido y la fila de la bandeja de salida juntos, así que una caída en cualquier punto deja ambas o ninguna. El relé se ejecuta según su propio calendario: lee las filas confirmadas de la bandeja de salida, las publica y registra cuáles ya terminó. Los suscriptores reciben cada evento al menos una vez, normalmente en orden por agregado.

## Ejemplo

Este ejemplo usa una interfaz cliente de SQL mínima que coincide con la forma de los drivers comunes de PostgreSQL. El servicio de pedidos escribe el pedido y su evento en una transacción.

```typescript
interface QueryResult<R> { rows: R[]; rowCount: number | null }
interface SqlClient {
  query<R = unknown>(text: string, params?: unknown[]): Promise<QueryResult<R>>;
}
interface Database {
  transaction<T>(work: (tx: SqlClient) => Promise<T>): Promise<T>;
}

interface OutboxMessage {
  id: string;
  topic: string;
  aggregateId: string; // used as the partition key to keep per-order ordering
  type: string;
  payload: unknown;
}

async function appendToOutbox(tx: SqlClient, message: OutboxMessage): Promise<void> {
  await tx.query(
    `INSERT INTO outbox (id, topic, aggregate_id, type, payload, created_at)
     VALUES ($1, $2, $3, $4, $5, now())`,
    [message.id, message.topic, message.aggregateId, message.type, JSON.stringify(message.payload)],
  );
}

interface PlaceOrderCommand {
  customerId: string;
  lines: { sku: string; quantity: number; unitPriceCents: number }[];
}

export async function placeOrder(db: Database, command: PlaceOrderCommand): Promise<string> {
  const orderId = crypto.randomUUID();
  const totalCents = command.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);

  await db.transaction(async (tx) => {
    await tx.query(
      `INSERT INTO orders (id, customer_id, status, total_cents) VALUES ($1, $2, 'placed', $3)`,
      [orderId, command.customerId, totalCents],
    );
    for (const line of command.lines) {
      await tx.query(
        `INSERT INTO order_lines (order_id, sku, quantity, unit_price_cents) VALUES ($1, $2, $3, $4)`,
        [orderId, line.sku, line.quantity, line.unitPriceCents],
      );
    }
    await appendToOutbox(tx, {
      id: crypto.randomUUID(),
      topic: "orders",
      aggregateId: orderId,
      type: "OrderPlaced",
      payload: { orderId, customerId: command.customerId, lines: command.lines, totalCents },
    });
  });

  return orderId; // no broker call on the request path
}
```

El relé es un publicador por sondeo. `FOR UPDATE SKIP LOCKED` permite que varias instancias del relé compartan el trabajo sin publicar la misma fila dos veces de forma concurrente, y el lote se publica en orden de creación.

```typescript
interface MessagePublisher {
  // Resolves only after the broker has durably accepted the message.
  publish(topic: string, key: string, message: { id: string; type: string; body: string }): Promise<void>;
}

interface OutboxRow {
  id: string;
  topic: string;
  aggregate_id: string;
  type: string;
  payload: string;
}

export class OutboxRelay {
  private stopped = false;

  constructor(
    private readonly db: Database,
    private readonly publisher: MessagePublisher,
    private readonly batchSize = 100,
    private readonly idleDelayMs = 500,
  ) {}

  async runForever(): Promise<void> {
    while (!this.stopped) {
      const published = await this.publishBatch().catch((error: unknown) => {
        console.error("outbox relay batch failed", error);
        return 0;
      });
      if (published === 0) await new Promise((r) => setTimeout(r, this.idleDelayMs));
    }
  }

  stop(): void {
    this.stopped = true;
  }

  async publishBatch(): Promise<number> {
    return this.db.transaction(async (tx) => {
      const { rows } = await tx.query<OutboxRow>(
        `SELECT id, topic, aggregate_id, type, payload::text AS payload
           FROM outbox
          WHERE published_at IS NULL
          ORDER BY created_at, id
          LIMIT $1
          FOR UPDATE SKIP LOCKED`,
        [this.batchSize],
      );
      for (const row of rows) {
        // If this throws, the transaction rolls back and the rows stay unpublished.
        await this.publisher.publish(row.topic, row.aggregate_id, {
          id: row.id,
          type: row.type,
          body: row.payload,
        });
      }
      if (rows.length > 0) {
        await tx.query(`UPDATE outbox SET published_at = now() WHERE id = ANY($1)`, [rows.map((r) => r.id)]);
      }
      return rows.length;
    });
  }
}

declare const db: Database;
declare const kafkaPublisher: MessagePublisher;

const relay = new OutboxRelay(db, kafkaPublisher);
void relay.runForever();
await placeOrder(db, { customerId: "cus-311", lines: [{ sku: "KB-TKL-RED", quantity: 1, unitPriceCents: 12_900 }] });
```

Fíjate en lo que pasa cuando el broker acepta los primeros tres mensajes de un lote y luego falla con el cuarto: todo el lote se revierte, así que los primeros tres se vuelven a publicar en la siguiente pasada. Por lo tanto, cada consumidor debe deduplicar con el `id` del mensaje, que el relé reenvía sin cambios.

## Cuándo usarlo

- Un servicio debe cambiar su propia base de datos y notificar a otros servicios sobre ese cambio, y perder o inventar una notificación causaría un daño real.
- Tu broker no puede unirse a una transacción distribuida con tu base de datos, que es el caso habitual.
- Ejecutas flujos del patrón [Saga](../saga/) o flujos de trabajo dirigidos por eventos donde cada paso confirma su estado local y luego emite el siguiente comando o evento.
- Quieres que el servicio siga aceptando escrituras mientras el broker está caído, publicando los pendientes cuando devuelva.
- Publicas eventos del patrón [Evento de dominio](../evento-de-dominio/) generados por los agregados y quieres guardarlos de forma atómica con el agregado.

## Cuándo no usarlo

- El mensaje es de mejor esfuerzo, como una pista para precalentar una caché o un ping de métricas, y una pérdida ocasional está bien. Publica directamente.
- El servicio usa la [Fuente de eventos](../fuente-de-eventos/), donde el almacén de eventos ya es el registro del estado y los suscriptores pueden leerlo; una bandeja de salida lo duplicaría.
- El almacén de datos no tiene transacciones que abarquen los datos de negocio y la bandeja de salida (algunos almacenes de llave-valor). Busca en su lugar un flujo de cambios nativo o reestructura la escritura.
- Los consumidores necesitan el mensaje de forma síncrona, dentro de la misma solicitud. Una cola en medio, con o sin bandeja de salida, no te dará eso.
- El broker y la base de datos son el mismo sistema y ya confirman juntos, por ejemplo, una tabla de cola en la misma base de datos que se consume directamente.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los cambios de estado y los mensajes son atómicos con solo una transacción local | La entrega se vuelve al menos una vez, así que cada consumidor debe ser idempotente |
| El camino de la solicitud no depende de la disponibilidad del broker | Agrega latencia entre la confirmación y la publicación (intervalo de sondeo o rezago del registro) |
| Funciona con cualquier broker, incluidos los que no admiten XA | La tabla de bandeja de salida necesita índices, limpieza y monitoreo |
| Preserva el orden por agregado cuando el relé publica en orden | Un solo relé ordenado limita el rendimiento; escalarlo arriesga el reordenamiento |
| Los mensajes pueden inspeccionarse y reproducirse desde la base de datos | El seguimiento del registro agrega infraestructura de captura de datos de cambios que operar |

La tensión central está entre la confiabilidad y la simplicidad. Una publicación directa es una línea de código y es correcta casi siempre; la bandeja de salida agrega una tabla, un proceso relé y la obligación de manejar duplicados en cada consumidor, para cubrir la caída poco común en el hueco entre dos escrituras. Para cualquier cosa financiera, relacionada con el inventario o que alimente una saga, esa caída poco común va a ocurrir a escala, así que la maquinaria extra se paga sola. Decide por tipo de mensaje, y sé honesto sobre lo que costaría un mensaje perdido.

## Notas de implementación

- **Limpia la bandeja de salida.** Borra o archiva las filas publicadas de forma programada. Una bandeja de salida que crece sin parar hace más lenta la consulta del relé e infla los respaldos.
- **Indexa la consulta del relé.** Un índice parcial sobre las filas no publicadas (`WHERE published_at IS NULL`) mantiene barato el sondeo.
- **Mantén el orden por clave, no global.** Publica con el ID del agregado como clave de partición. Si fragmentas el relé, fragmenta por ID de agregado para que los eventos de un pedido se queden en un relé.
- **Cuidado con los mensajes venenosos.** Un mensaje que el broker rechaza de forma permanente (demasiado grande, tópico inválido) bloquea el lote para siempre. Cuenta los intentos y mueve las fallas persistentes a una tabla de [Canal de mensajes muertos](../canal-de-mensajes-muertos/) con una alerta.
- **No mantengas la transacción abierta demasiado tiempo.** Publicar dentro de una transacción de base de datos, como hace el ejemplo, retiene los candados de fila durante las llamadas al broker. Los lotes pequeños lo mantienen barato. Una alternativa es reclamar las filas con una columna de arrendamiento, publicar fuera de la transacción y marcarlas después.
- **Separa el evento de la tabla.** Guarda una carga de mensaje deliberada y versionada, no un volcado de la fila. La bandeja de salida es parte de tu contrato público.
- **Monitorea el rezago.** Alerta sobre la antigüedad de la fila no publicada más vieja; es la mejor señal de salud individual para el relé.
- **Distínguela de sus vecinos.** El [Publicador por sondeo](../publicador-por-sondeo/) y el [Seguimiento del registro de transacciones](../seguimiento-del-registro-de-transacciones/) son formas de implementar el relé, no alternativas a la bandeja de salida. La [Captura de datos de cambios](../captura-de-datos-de-cambios/) pura sobre las tablas de negocio publica cambios de filas sin una bandeja de salida, lo que acopla a los consumidores con tu esquema. La [Bandeja de entrada transaccional](../bandeja-de-entrada-transaccional/) resuelve el problema espejo del lado del consumo.

## Usos conocidos

- Debezium proporciona un Outbox Event Router que convierte las inserciones en una tabla de bandeja de salida, capturadas desde el registro de la base de datos, en mensajes de Kafka.
- NServiceBus tiene una funcionalidad Outbox integrada que guarda los mensajes salientes con la transacción de base de datos del manejador y también deduplica los mensajes entrantes.
- MassTransit ofrece soporte para la bandeja de salida transaccional con Entity Framework Core y MongoDB.
- Eventuate Tram, de Chris Richardson, implementa la bandeja de salida con relés tanto de sondeo como de seguimiento del registro.
- El Azure Architecture Center de Microsoft documenta una implementación de la bandeja de salida sobre Azure Cosmos DB usando lotes transaccionales y el change feed.

## Patrones relacionados

- [Bandeja de entrada transaccional](../bandeja-de-entrada-transaccional/): la contraparte del lado del consumidor que deduplica y registra los mensajes recibidos.
- [Publicador por sondeo](../publicador-por-sondeo/): una forma de implementar el relé, consultando la bandeja de salida.
- [Seguimiento del registro de transacciones](../seguimiento-del-registro-de-transacciones/): la otra forma, leyendo el registro de confirmaciones de la base de datos.
- [Captura de datos de cambios](../captura-de-datos-de-cambios/): la técnica subyacente del seguimiento del registro.
- [Saga](../saga/): depende de las bandejas de salida para que el cambio de estado de cada paso y su siguiente mensaje se confirmen juntos.
- [Evento de dominio](../evento-de-dominio/): el tipo de mensaje que se escribe con más frecuencia en la bandeja de salida.
- [Entrega garantizada](../entrega-garantizada/): la durabilidad del lado del broker que la bandeja de salida extiende hacia el productor.
- [Receptor idempotente](../receptor-idempotente/): lo que necesitan los consumidores, porque la bandeja de salida entrega al menos una vez.

## Referencias y lecturas adicionales

- Chris Richardson, *Microservices Patterns*, Manning, 2018, capítulo 3, «Interprocess communication in a microservice architecture». <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, «Pattern: Transactional outbox», microservices.io. <https://microservices.io/patterns/data/transactional-outbox.html>
- Chris Richardson, «Pattern: Polling publisher», microservices.io. <https://microservices.io/patterns/data/polling-publisher.html>
- Chris Richardson, «Pattern: Transaction log tailing», microservices.io. <https://microservices.io/patterns/data/transaction-log-tailing.html>
- Gunnar Morling, «Reliable Microservices Data Exchange With the Outbox Pattern», blog de Debezium, 2019. <https://debezium.io/blog/2019/02/19/reliable-microservices-data-exchange-with-the-outbox-pattern/>
- Documentación de Debezium, «Outbox Event Router». <https://debezium.io/documentation/reference/stable/transformations/outbox-event-router.html>
- Microsoft, «Transactional Outbox pattern with Azure Cosmos DB», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/databases/guide/transactional-out-box-cosmos>
- Particular Software, documentación de NServiceBus, «Outbox». <https://docs.particular.net/nservicebus/outbox/>
- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns*, Addison-Wesley, 2003, «Guaranteed Delivery» y «Transactional Client». <https://www.enterpriseintegrationpatterns.com/>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017, capítulo 11, «Stream Processing».
