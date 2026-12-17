---
title: Cliente transaccional
slug: cliente-transaccional
category: enterprise-integration
kind: pattern
summary: Hace transaccional la sesión de un cliente con el sistema de mensajería, para que un grupo de envíos y recepciones, y a veces trabajo de base de datos, surtan efecto todos o ninguno.
aliases:
  - Sesión transaccional
  - Mensajería transaccional
  - Transactional Client
  - Transacted Session
  - Transactional Messaging
tags:
  - messaging
  - endpoints
  - transactions
  - consistency
related:
  - bandeja-de-salida-transaccional
  - bandeja-de-entrada-transaccional
  - receptor-idempotente
  - entrega-garantizada
  - confirmación-en-dos-fases
  - consumidores-en-competencia
  - consumidor-dirigido-por-eventos
  - saga
---
# Cliente transaccional

## Resumen

Un cliente transaccional agrupa operaciones de mensajería en una transacción. Los mensajes que envía dentro de la transacción no son visibles para los receptores hasta que confirma, y los mensajes que recibe no se quitan del canal hasta que confirma. Si algo falla, revierte: los mensajes enviados se descartan y los mensajes recibidos vuelven al canal para volver a entregarse. Extendida con una base de datos, la misma idea liga el procesamiento de mensajes a los cambios de estado para que tengan éxito o fallen juntos.

## También conocido como

Sesión transaccional (transacted session, el término que usa Java Message Service), mensajería transaccional (transactional messaging). La versión de Kafka normalmente se llama «transacciones» o «semántica de exactamente una vez» para los bucles de consumir-transformar-producir.

## Intención

Permitir que un cliente de mensajería controle el alcance de una transacción, para que recibir un mensaje, hacer el trabajo que pide y enviar los mensajes resultantes se comporten como una sola unidad atómica.

## Problema

Un servicio de inventario consume mensajes `OrderPlaced`. Para cada uno, reserva existencias y publica `StockReserved` o `StockUnavailable`. Un consumidor ingenuo hace cuatro cosas en secuencia: recibe el mensaje (que el broker cuenta como entregado), actualiza la tabla de reservas, publica el resultado y acusa recibo.

Ahora considera qué pasa cuando el proceso se cae en cada paso:

- Después de recibir pero antes de actualizar la base de datos: si se acusó recibo del mensaje de forma automática al recibirlo, el pedido se pierde. No hay reserva ni respuesta, y el pedido se queda en «esperando existencias» para siempre.
- Después de actualizar la base de datos pero antes de publicar: las existencias quedan reservadas, pero nadie se entera. El servicio de pedidos con el tiempo agota su tiempo de espera y cancela, y las existencias se quedan bloqueadas.
- Después de publicar pero antes de acusar recibo: el broker vuelve a entregar `OrderPlaced`, el servicio reserva existencias por segunda vez y publica un segundo `StockReserved`.

Cada fallo es raro, pero con miles de pedidos por hora en muchas instancias, «raro» significa «cada semana». La causa de fondo es que recibir, actualizar, enviar y acusar recibo son cuatro operaciones independientes contra dos sistemas distintos, sin una noción compartida de todo o nada.

## Contexto y fuerzas

- **Los clientes de mensajería normalmente confirman cada operación por separado.** Un envío es visible de inmediato; una recepción es definitiva cuando se acusa recibo.
- **Las operaciones de negocio abarcan varios pasos.** Recibir una solicitud, cambiar el estado y responder forman una unidad lógica.
- **Las caídas ocurren entre pasos.** Los procesos se matan, los contenedores se reprograman, las redes se particionan.
- **La base de datos y el broker son gestores de recursos separados.** Hacer que confirmen juntos requiere un protocolo de transacciones distribuidas o un diseño que evite necesitarlo.
- **Las transacciones distribuidas son caras.** La [confirmación en dos fases](https://en.wikipedia.org/wiki/Two-phase_commit_protocol) agrega latencia, necesita soporte de coordinador en cada participante y se bloquea cuando el coordinador falla. Muchos brokers modernos no la admiten en absoluto.
- **La reentrega es el mecanismo habitual de recuperación.** Si el trabajo se revierte, el mensaje vuelve, así que el procesamiento debe tolerar ver el mismo mensaje otra vez.

## Solución

Haz transaccional la sesión del cliente con el sistema de mensajería, y pon la frontera de la transacción alrededor de toda la unidad de trabajo. Las formas básicas, de la más simple a la más exigente, son:

1. **Transacción solo de envío**: un productor envía varios mensajes y los confirma juntos, así que los receptores ven todos o ninguno. Útil para publicar un lote o un conjunto de eventos relacionados.
2. **Transacción de recibir-procesar-enviar**: un consumidor recibe un mensaje, envía los mensajes resultantes y confirma. Al confirmar, la entrada se consume y las salidas se vuelven visibles de forma atómica. Al revertir, las salidas desaparecen y la entrada se vuelve a entregar. Esta es la forma clásica local al broker, que admiten las sesiones transaccionales de JMS, las transacciones de Azure Service Bus y las transacciones de Kafka.
3. **Mensajería más base de datos**: la recepción, la actualización de la base de datos y los envíos se confirman juntos. Con un broker y una base de datos que admitan el protocolo X/Open XA, un gestor de transacciones puede coordinarlos con confirmación en dos fases. Hoy es más común evitar la transacción distribuida poniendo tanto el estado de los mensajes como el estado de negocio en la base de datos: los mensajes salientes van a una tabla de bandeja de salida en la misma transacción local ([Bandeja de salida transaccional](../bandeja-de-salida-transaccional/)), y los IDs de los mensajes entrantes procesados van a una tabla de bandeja de entrada ([Bandeja de entrada transaccional](../bandeja-de-entrada-transaccional/)).

Los participantes son:

- **Cliente transaccional**: el productor o consumidor que inicia, confirma y revierte.
- **Sesión o productor transaccional**: el objeto de la API de mensajería que retiene los envíos en un búfer y difiere los acuses de recibo hasta la confirmación.
- **Sistema de mensajería**: mantiene los envíos no confirmados invisibles para los receptores y mantiene bloqueadas o sin acuse de recibo las recepciones no confirmadas.
- **Otros recursos** (opcional): una base de datos, inscrita en la misma transacción mediante un gestor de transacciones, o mantenida consistente mediante una bandeja de salida.

Ten claro lo que este patrón no te da. Una transacción acota las operaciones de un cliente; no hace atómico un proceso de negocio de varios servicios. Para eso necesitas una [Saga](../saga/). Y como revertir lleva a la reentrega, un cliente transaccional sigue necesitando un [Receptor idempotente](../receptor-idempotente/) siempre que los efectos secundarios escapen de la transacción, como un correo enviado o una API externa llamada.

## Estructura

```mermaid
sequenceDiagram
    participant B as Broker
    participant C as Transactional consumer
    participant DB as Database
    B->>C: deliver OrderPlaced (locked, not yet consumed)
    C->>DB: BEGIN
    C->>DB: check inbox for message ID
    C->>DB: reserve stock
    C->>DB: insert StockReserved into outbox
    C->>DB: insert message ID into inbox
    C->>DB: COMMIT
    C->>B: acknowledge OrderPlaced
    Note over C,B: crash before ack: broker redelivers, inbox check skips it
    participant R as Outbox relay
    R->>DB: read unpublished outbox rows
    R->>B: publish StockReserved
    R->>DB: mark rows published
```

El diagrama muestra la forma centrada en la base de datos que usan hoy la mayoría de los equipos. La transacción local de la base de datos es la verdadera unidad atómica: la reserva, el mensaje saliente y el registro de haber procesado el mensaje entrante se confirman juntos. El acuse de recibo al broker ocurre después de la confirmación; si se pierde, la reentrega choca con la revisión de la bandeja de entrada y se vuelve una operación nula. Un retransmisor separado publica las filas de la bandeja de salida, lo que da entrega al menos una vez de los mensajes salientes. La forma local al broker parece más simple: el consumidor abre una transacción del broker, recibe, envía y confirma, y el broker hace visibles las salidas y consumida la entrada en un solo paso.

## Ejemplo

El primer ejemplo en TypeScript muestra la forma local al broker, un bucle de consumir-transformar-producir modelado según clientes de brokers transaccionales como el de Kafka. Las interfaces son pequeñas para que las fronteras de la transacción sigan visibles.

```typescript
export interface IncomingMessage {
  id: string;
  topic: string;
  partition: number;
  offset: string;
  body: string;
}

export interface BrokerTransaction {
  send(topic: string, key: string, body: string): Promise<void>;
  markConsumed(message: IncomingMessage): Promise<void>; // commit input position with the transaction
  commit(): Promise<void>;
  abort(): Promise<void>;
}

export interface TransactionalProducer {
  beginTransaction(): Promise<BrokerTransaction>;
}

interface OrderPlaced { orderId: string; lines: { sku: string; quantity: number }[] }

// Pure decision logic: what to emit for a given order, given current stock.
function decide(order: OrderPlaced, available: Map<string, number>) {
  const short = order.lines.filter((l) => (available.get(l.sku) ?? 0) < l.quantity);
  return short.length === 0
    ? { topic: "inventory.stock-reserved", body: { orderId: order.orderId } }
    : { topic: "inventory.stock-unavailable", body: { orderId: order.orderId, skus: short.map((l) => l.sku) } };
}

export async function handleInTransaction(
  producer: TransactionalProducer,
  message: IncomingMessage,
  stockLevels: () => Promise<Map<string, number>>,
): Promise<void> {
  const order = JSON.parse(message.body) as OrderPlaced;
  const tx = await producer.beginTransaction();
  try {
    const outcome = decide(order, await stockLevels());
    await tx.send(outcome.topic, order.orderId, JSON.stringify(outcome.body));
    await tx.markConsumed(message); // input is consumed only if the outputs commit
    await tx.commit();
  } catch (error) {
    await tx.abort(); // outputs discarded; the input will be read again
    throw error;
  }
}
```

Esto es atómico dentro del broker, pero los niveles de existencias viven en una base de datos que la transacción del broker no puede ver. Cuando el trabajo cambia el estado de la base de datos, la forma centrada en la base de datos de abajo es más segura. Usa una tabla de bandeja de entrada para la deduplicación y una tabla de bandeja de salida para los mensajes salientes, todo en una transacción local.

```typescript
export interface Sql {
  query<T = unknown>(text: string, params?: unknown[]): Promise<{ rows: T[]; rowCount: number }>;
}
export interface Database {
  transaction<T>(work: (sql: Sql) => Promise<T>): Promise<T>; // BEGIN ... COMMIT, ROLLBACK on throw
}

export interface Delivery {
  messageId: string;
  body: string;
  ack(): Promise<void>;
  nack(requeue: boolean): Promise<void>;
}

export async function reserveStock(db: Database, delivery: Delivery): Promise<void> {
  const order = JSON.parse(delivery.body) as OrderPlaced;
  try {
    await db.transaction(async (sql) => {
      const inbox = await sql.query(
        "INSERT INTO inbox (message_id, received_at) VALUES ($1, now()) ON CONFLICT DO NOTHING",
        [delivery.messageId],
      );
      if (inbox.rowCount === 0) return; // already processed; commit nothing new

      let reserved = true;
      for (const line of order.lines) {
        const updated = await sql.query(
          "UPDATE stock SET available = available - $2 WHERE sku = $1 AND available >= $2",
          [line.sku, line.quantity],
        );
        if (updated.rowCount === 0) { reserved = false; break; }
      }
      if (!reserved) throw new StockShortError(order.orderId);

      await sql.query(
        "INSERT INTO outbox (topic, message_key, body) VALUES ($1, $2, $3)",
        ["inventory.stock-reserved", order.orderId, JSON.stringify({ orderId: order.orderId })],
      );
    });
  } catch (error) {
    if (error instanceof StockShortError) {
      await recordUnavailable(db, delivery.messageId, order.orderId); // separate transaction, no partial reservation
    } else {
      await delivery.nack(true); // transient failure: roll back and let the broker redeliver
      return;
    }
  }
  await delivery.ack(); // after commit; a lost ack only causes a deduplicated redelivery
}

class StockShortError extends Error {
  constructor(readonly orderId: string) { super(`Insufficient stock for order ${orderId}`); }
}

async function recordUnavailable(db: Database, messageId: string, orderId: string): Promise<void> {
  await db.transaction(async (sql) => {
    const inbox = await sql.query(
      "INSERT INTO inbox (message_id, received_at) VALUES ($1, now()) ON CONFLICT DO NOTHING",
      [messageId],
    );
    if (inbox.rowCount === 0) return;
    await sql.query(
      "INSERT INTO outbox (topic, message_key, body) VALUES ($1, $2, $3)",
      ["inventory.stock-unavailable", orderId, JSON.stringify({ orderId })],
    );
  });
}
```

Repasa de nuevo los casos de caída del problema. Una caída antes de confirmar revierte la reserva, la fila de la bandeja de salida y la fila de la bandeja de entrada, y el broker vuelve a entregar. Una caída después de confirmar pero antes del acuse de recibo lleva a una reentrega que la inserción en la bandeja de entrada convierte en una operación nula. El evento saliente no puede perderse, porque es una fila en la misma transacción que la reserva. Cuando faltan existencias, la primera transacción se revierte por completo, así que una reserva parcial de algunas líneas nunca sobrevive, y una segunda transacción registra el resultado negativo.

## Cuándo usarlo

- Un consumidor debe convertir cada mensaje entrante en mensajes salientes, y perder o duplicar ese paso causaría errores de negocio visibles.
- Un productor debe publicar varios mensajes que solo tienen sentido juntos.
- El procesamiento de mensajes cambia el estado de la base de datos, y el cambio de estado y los mensajes salientes deben coincidir.
- Necesitas recuperarte de las caídas mediante la reentrega sin limpieza manual.
- Tu broker admite transacciones de forma nativa, o controlas una base de datos donde pueden vivir una bandeja de salida y una de entrada.

## Cuándo no usarlo

- Los mensajes son notificaciones independientes e idempotentes donde un duplicado o una pérdida ocasional son aceptables. Los acuses de recibo simples son más baratos.
- Necesitas atomicidad entre varios servicios. Una transacción en un cliente no puede abarcarlos; usa una [Saga](../saga/) con pasos de compensación.
- El rendimiento y la latencia importan más que la atomicidad, y un [Receptor idempotente](../receptor-idempotente/) con entrega al menos una vez ya da resultados correctos.
- Necesitarías una confirmación en dos fases XA entre un broker y una base de datos que no la admiten bien. Usa una bandeja de salida en lugar de forzar una transacción distribuida.
- El trabajo llama a sistemas externos que no pueden participar en la transacción, como proveedores de pagos o el correo electrónico. Revertir no puede deshacer esas llamadas; diséñalas para que sean idempotentes.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Elimina los resultados parciales dentro del alcance de la transacción | Menor rendimiento y mayor latencia que la mensajería no transaccional |
| La recuperación ante caídas se reduce a la reentrega | Las transacciones largas retienen candados y retrasan la reentrega a otros consumidores |
| Fronteras de unidad de trabajo claras y que pueden revisarse | Las transacciones locales al broker no cubren las escrituras en la base de datos |
| Se combina de forma natural con la bandeja de salida y la de entrada para la consistencia con la base de datos | La confirmación en dos fases XA es compleja, lenta y a menudo no está disponible |
| La admiten de forma nativa JMS, Kafka, Azure Service Bus y otros | Da una falsa sensación de seguridad cuando los efectos secundarios externos escapan de la transacción |

La tensión central está entre la atomicidad y el alcance. Cuanto más amplia hagas la transacción (broker más base de datos más otras cosas), más fuerte es la garantía y más alto el coste, hasta que llegas a la confirmación en dos fases con todas sus cargas operativas. La industria se ha asentado en gran medida en un camino intermedio: mantener la unidad atómica local a una base de datos o a un broker, meter los mensajes en esa unidad con una bandeja de salida y una de entrada, y aceptar la entrega al menos una vez entre unidades, con consumidores idempotentes que vuelven inofensivos los duplicados.

## Notas de implementación

- **Mantén cortas las transacciones.** Recibe, procesa, envía, confirma. No mantengas abierta una transacción mientras llamas a servicios externos lentos; eso alarga el tiempo de los candados y el retraso de la reentrega para todos los demás consumidores.
- **Acusa recibo después de confirmar**, nunca antes. Los modos de acuse de recibo automático anulan el patrón.
- **Espera la reentrega.** Aun con transacciones, una caída entre la confirmación y el acuse de recibo, o una conmutación por error del broker, puede entregar un mensaje dos veces. Deduplica con una bandeja de entrada o un [Receptor idempotente](../receptor-idempotente/).
- **Limita los mensajes envenenados.** Un mensaje que siempre falla se revertirá y volverá a entregarse para siempre. Configura un recuento máximo de entregas y un [Canal de mensajes muertos](../canal-de-mensajes-muertos/).
- **Entiende la semántica de tu broker.** Las transacciones de Kafka hacen atómicas las salidas y los offsets del consumidor para los lectores que usan el aislamiento `read_committed`, pero no cubren las bases de datos externas. Las transacciones AMQP 0-9-1 de RabbitMQ son pesadas, y su documentación recomienda las confirmaciones del publicador para la mayoría de las publicaciones fiables.
- **Cuida el orden con [Consumidores en competencia](../consumidores-en-competencia/).** Revertir y volver a entregar puede reordenar los mensajes; si el orden importa, particiona por clave.
- **Prueba los puntos de caída.** Inyecta fallos después de cada paso en una prueba de integración y verifica que el estado final sea correcto y que ningún mensaje se pierda ni se aplique dos veces.

## Usos conocidos

- Java Message Service (JMS) admite sesiones transaccionales en las que los envíos y las recepciones se confirman o se revierten juntos, y el `JmsTransactionManager` de Spring las integra con transacciones declarativas.
- Apache Kafka admite transacciones desde la versión 0.11, lo que permite que un productor escriba de forma atómica en varias particiones y confirme los offsets del consumidor, algo que Kafka Streams usa para el procesamiento de exactamente una vez.
- Azure Service Bus admite transacciones que agrupan operaciones sobre una sola entidad de mensajería, incluido recibir y enviar mediante una entidad «send via».
- RabbitMQ implementa la clase de transacciones de AMQP 0-9-1 (`tx.select`, `tx.commit`, `tx.rollback`) para las publicaciones y los acuses de recibo.
- Apache Camel y Spring Integration ofrecen rutas y flujos transaccionales que envuelven el procesamiento de mensajes en una transacción.

## Patrones relacionados

- [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/): escribe los mensajes salientes en la base de datos en la misma transacción local que los cambios de estado; la forma habitual de extender un cliente transaccional a una base de datos sin confirmación en dos fases.
- [Bandeja de entrada transaccional](../bandeja-de-entrada-transaccional/): registra los IDs de los mensajes entrantes en la misma transacción, lo que hace segura la reentrega.
- [Receptor idempotente](../receptor-idempotente/): vuelve inofensivo el procesamiento duplicado; es necesario siempre que los efectos escapen de la transacción.
- [Entrega garantizada](../entrega-garantizada/): persiste los mensajes para que sobrevivan a los reinicios del broker; las transacciones deciden cuándo cuentan como enviados o consumidos.
- [Confirmación en dos fases](../confirmación-en-dos-fases/): el protocolo que permite que un broker y una base de datos confirmen de forma atómica, con un coste considerable.
- [Consumidores en competencia](../consumidores-en-competencia/): muchos clientes transaccionales que leen una cola; las reversiones devuelven los mensajes para que otro consumidor los tome.
- [Consumidor dirigido por eventos](../consumidor-dirigido-por-eventos/): el estilo de consumidor que usan la mayoría de los clientes transaccionales, con la transacción envolviendo cada llamada al manejador.
- [Saga](../saga/): coordina una transacción de negocio entre servicios, a donde una sola transacción de cliente no puede llegar.

## Referencias y lecturas adicionales

- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. El capítulo 10, «Messaging Endpoints», presenta Transactional Client.
- Gregor Hohpe y Bobby Woolf, «Transactional Client», sitio web de Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/TransactionalClient.html>
- Chris Richardson, «Pattern: Transactional outbox», microservices.io. <https://microservices.io/patterns/data/transactional-outbox.html>
- Chris Richardson, *Microservices Patterns*, Manning, 2018. El capítulo 3 cubre la mensajería transaccional.
- Apurva Mehta y Jason Gustafson, «Transactions in Apache Kafka», blog de Confluent, 2017. <https://www.confluent.io/blog/transactions-apache-kafka/>
- Microsoft, «Transactions in Azure Service Bus», documentación de Azure Service Bus. <https://learn.microsoft.com/en-us/azure/service-bus-messaging/service-bus-transactions>
- Documentación de RabbitMQ, «Consumer Acknowledgements and Publisher Confirms». <https://www.rabbitmq.com/docs/confirms>
- Documentación de referencia de Spring Integration, «Transaction Support». <https://docs.spring.io/spring-integration/reference/transactions.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017. El capítulo 9 trata las transacciones distribuidas, XA y el procesamiento de mensajes de exactamente una vez.
- Wikipedia, «Two-phase commit protocol». <https://en.wikipedia.org/wiki/Two-phase_commit_protocol>
