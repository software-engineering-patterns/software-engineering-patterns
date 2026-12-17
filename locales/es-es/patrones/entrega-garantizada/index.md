---
title: Entrega garantizada
slug: entrega-garantizada
category: enterprise-integration
kind: pattern
summary: Persiste cada mensaje en cada salto hasta que el siguiente salto lo haya guardado de forma segura, para que una caída o un reinicio en cualquier punto del camino no pueda perderlo.
aliases:
  - Mensajería confiable
  - Mensajería persistente
  - Mensajería durable
  - Guardar y reenviar
  - Guaranteed Delivery
  - Reliable messaging
  - Persistent messaging
  - Durable messaging
  - Store and forward
tags:
  - messaging
  - reliability
  - durability
  - integration
related:
  - bandeja-de-salida-transaccional
  - cliente-transaccional
  - receptor-idempotente
  - suscriptor-duradero
  - canal-de-mensajes-muertos
  - almacén-de-mensajes
  - mensajería
  - reintento
---
# Entrega garantizada

## Resumen

La entrega garantizada hace que el sistema de mensajería escriba cada mensaje en almacenamiento durable antes de confirmar que lo recibió, y que lo conserve ahí hasta que el siguiente salto confirme que, a su vez, guardó o procesó el mensaje. Si el emisor, el broker o el receptor se caen, el mensaje sigue en disco en algún lugar y la entrega se reanuda después del reinicio. El precio es latencia, disco y la casi certeza de que algunos mensajes se entregarán más de una vez.

## También conocido como

Mensajería confiable, mensajería persistente, mensajería durable. La técnica de fondo es [guardar y reenviar](https://en.wikipedia.org/wiki/Store_and_forward) (store and forward). JMS la llama el modo de entrega `PERSISTENT`.

## Intención

Asegurar que, una vez que un emisor le entregó un mensaje al sistema de mensajería, el mensaje sobreviva a las caídas de procesos, los reinicios del broker y las particiones de red, y se le entregue tarde o temprano a su receptor.

## Problema

El servicio de pedidos de una tienda en línea publica `OrderPlaced` en una cola. El servicio de preparación de pedidos lo consume y aparta inventario; el servicio de facturación consume una copia y captura el pago. Por defecto, muchos brokers guardan en memoria los mensajes encolados, porque la memoria es rápida.

Un viernes muy ocupado, el host del broker se reinicia por un parche de emergencia del kernel. Mil doscientos mensajes `OrderPlaced` estaban en memoria. Desaparecieron. Los clientes recibieron correos de confirmación de pedido, pero sus pedidos nunca se enviarán y a sus tarjetas nunca se les cobrará. Nadie lo nota hasta que los clientes llaman.

La misma pérdida puede pasar en otros saltos. El servicio de pedidos puede caerse después de consolidar el pedido pero antes de que el broker acepte el mensaje. El servicio de preparación de pedidos puede sacar un mensaje de la cola, confirmarlo de inmediato y luego caerse antes de apartar el inventario. Cada salto es un lugar donde un mensaje vive en exactamente una memoria volátil, y cada uno de ellos es una oportunidad para perderlo.

## Contexto y fuerzas

- **La mensajería es asíncrona.** El emisor sigue adelante antes de que el receptor actúe, así que el emisor no puede notar una pérdida y reenviar después a menos que algo lleve el registro.
- **Los procesos y las máquinas fallan.** Las caídas, los reinicios, los despliegues y los cortes de energía son rutina a escala, no excepciones.
- **La durabilidad cuesta tiempo.** Escribir en disco y esperar un fsync, o a que las réplicas confirmen, agrega milisegundos a cada mensaje.
- **La durabilidad cuesta espacio.** Si un receptor está caído durante horas, sus mensajes se acumulan en disco y debes planear la capacidad para el atraso.
- **La entrega exactamente una vez no es alcanzable a través de una red en general.** Como muestra el [problema de los dos generales](https://en.wikipedia.org/wiki/Two_Generals%27_Problem), un emisor que no recibe respuesta no puede saber si el mensaje llegó. Evitar la pérdida implica, por lo tanto, aceptar duplicados.
- **Algunos mensajes son baratos de perder.** Una actualización de un indicador bursátil reemplazada por la siguiente un segundo después no merece el costo.

## Solución

Haz que cada salto guarde el mensaje de forma durable antes de confirmarlo, y que lo borre solo después de que el siguiente salto confirme a su vez. La cadena de custodia nunca se rompe: en todo momento, al menos un almacén durable tiene el mensaje.

Los participantes son:

- **Emisor**: la aplicación que crea el mensaje. No debe considerar enviado el mensaje hasta que el sistema de mensajería confirme que lo guardó.
- **Almacén del lado del emisor**: en la máquina del emisor o, más comúnmente hoy, una tabla en la propia base de datos del emisor (la [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/)), para que el cambio de negocio y el mensaje se registren de forma atómica.
- **Broker con canales persistentes**: escribe cada mensaje en un log o una cola durable, a menudo replicada, antes de confirmarle al emisor. Las colas durables, los mensajes persistentes y las confirmaciones al publicador (o los acuses de recibo del productor) en conjunto ofrecen esto.
- **Receptor**: confirma un mensaje solo después de terminar de procesarlo, o después de registrarlo en su propio almacén durable. Hasta entonces, el broker lo conserva y lo vuelve a entregar después de una caída.
- **Manejo de duplicados**: como una confirmación perdida lleva a una reentrega, el receptor debe ser un [Receptor idempotente](../receptor-idempotente/).

Lo que el patrón garantiza es «al menos una vez», no «exactamente una vez». Las entregas que parecen exactamente una vez en algunos productos son entrega al menos una vez combinada con deduplicación por un identificador de mensaje, que es la misma idea trasladada a la infraestructura.

La entrega garantizada trata de que los mensajes sobrevivan a las fallas. Un [Suscriptor duradero](../suscriptor-duradero/) es una preocupación distinta: asegura que un suscriptor de publicación-suscripción no se pierda los mensajes publicados mientras estaba desconectado. En los tópicos normalmente necesitas ambos: mensajes persistentes en suscripciones duraderas.

## Estructura

```mermaid
sequenceDiagram
    participant S as Order service
    participant DB as Orders DB (outbox)
    participant R as Relay
    participant B as Broker (durable queue)
    participant F as Fulfillment
    S->>DB: commit order + outbox row (one transaction)
    R->>DB: read unsent rows
    R->>B: publish persistent message
    B->>B: write to disk and replicas
    B-->>R: publisher confirm
    R->>DB: mark row sent
    B->>F: deliver
    F->>F: reserve stock (idempotent)
    F-->>B: ack
    B->>B: delete message
```

El pedido y su mensaje saliente se consolidan juntos. Un relevo publica las filas no enviadas como mensajes persistentes y las marca como enviadas solo después de que el broker confirma que el mensaje está guardado de forma segura. El broker le entrega el mensaje a preparación de pedidos y lo borra solo después de que preparación de pedidos lo confirma. Una caída en cualquier paso deja el mensaje en un almacén durable, desde el cual se vuelve a enviar. Una caída entre «el broker confirmó» y «la fila se marcó como enviada» hace que el relevo publique el mensaje otra vez, y por eso preparación de pedidos debe tolerar los duplicados.

## Ejemplo

Este relevo vacía una tabla de bandeja de salida y publica con confirmación del broker. Maneja los tres casos de falla del lado del emisor: el broker rechaza el mensaje, la confirmación nunca llega, o el relevo se cae a mitad de un lote.

```typescript
interface OutboxRow {
  id: string;            // also used as the message id for deduplication
  destination: string;
  payload: string;
  createdAt: Date;
  attempts: number;
}

interface OutboxStore {
  claimUnsent(limit: number, leaseMs: number): Promise<OutboxRow[]>;
  markSent(id: string): Promise<void>;
  recordFailure(id: string, error: string): Promise<void>;
}

interface ConfirmingPublisher {
  // Resolves only after the broker has durably stored the message (publisher confirm / acks=all).
  publishPersistent(
    destination: string,
    body: string,
    options: { messageId: string; timeoutMs: number },
  ): Promise<void>;
}

export class OutboxRelay {
  constructor(
    private readonly outbox: OutboxStore,
    private readonly publisher: ConfirmingPublisher,
    private readonly options = { batchSize: 100, leaseMs: 30_000, confirmTimeoutMs: 5_000, idleMs: 250 },
  ) {}

  async run(signal: AbortSignal): Promise<void> {
    while (!signal.aborted) {
      const rows = await this.outbox.claimUnsent(this.options.batchSize, this.options.leaseMs);
      if (rows.length === 0) {
        await new Promise((resolve) => setTimeout(resolve, this.options.idleMs));
        continue;
      }
      const results = await Promise.allSettled(rows.map((row) => this.publishOne(row)));
      results.forEach((result, i) => {
        if (result.status === "rejected") console.warn(`outbox ${rows[i].id} not sent: ${String(result.reason)}`);
      });
    }
  }

  private async publishOne(row: OutboxRow): Promise<void> {
    try {
      await this.publisher.publishPersistent(row.destination, row.payload, {
        messageId: row.id,
        timeoutMs: this.options.confirmTimeoutMs,
      });
    } catch (error) {
      // Unconfirmed: it may or may not be stored. Leave the row unsent and try again later.
      await this.outbox.recordFailure(row.id, String(error));
      throw error;
    }
    // Crash here, and the next claim republishes: receivers dedupe on messageId.
    await this.outbox.markSent(row.id);
  }
}
```

La aplicación escribe el pedido y la fila de la bandeja de salida en una sola transacción de base de datos, así que un mensaje existe si y solo si existe el pedido.

```typescript
interface Tx {
  query(sql: string, params: unknown[]): Promise<{ rowCount: number }>;
}
interface Database {
  transaction<T>(work: (tx: Tx) => Promise<T>): Promise<T>;
}

interface PlaceOrder {
  customerId: string;
  lines: { sku: string; quantity: number; unitPriceCents: number }[];
}

export async function placeOrder(db: Database, command: PlaceOrder): Promise<string> {
  const orderId = crypto.randomUUID();
  const totalCents = command.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  await db.transaction(async (tx) => {
    await tx.query(
      "insert into orders (id, customer_id, total_cents, status) values ($1, $2, $3, 'placed')",
      [orderId, command.customerId, totalCents],
    );
    await tx.query(
      "insert into outbox (id, destination, payload, created_at, attempts) values ($1, $2, $3, now(), 0)",
      [crypto.randomUUID(), "orders.placed", JSON.stringify({ orderId, ...command, totalCents })],
    );
  });
  return orderId;
}
```

Del lado receptor, preparación de pedidos confirma solo después de que su trabajo se consolida, y registra los identificadores de los mensajes procesados en la misma transacción que la reserva de inventario, para que una reentrega no haga nada.

```typescript
interface Delivered { messageId: string; body: string }
interface Ackable {
  ack(message: Delivered): Promise<void>;
  nack(message: Delivered): Promise<void>;
}

export async function onOrderPlaced(db: Database, channel: Ackable, message: Delivered): Promise<void> {
  try {
    await db.transaction(async (tx) => {
      const inserted = await tx.query(
        "insert into processed_messages (message_id) values ($1) on conflict do nothing",
        [message.messageId],
      );
      if (inserted.rowCount === 0) return; // duplicate delivery: already handled
      const order = JSON.parse(message.body) as { orderId: string; lines: { sku: string; quantity: number }[] };
      for (const line of order.lines) {
        await tx.query(
          "insert into reservations (order_id, sku, quantity) values ($1, $2, $3) on conflict (order_id, sku) do nothing",
          [order.orderId, line.sku, line.quantity],
        );
      }
    });
    await channel.ack(message); // only now may the broker forget the message
  } catch (error) {
    await channel.nack(message);
    throw error;
  }
}
```

Del lado de la infraestructura, la cola debe declararse durable, los mensajes deben publicarse como persistentes y el broker debería replicarlos. En RabbitMQ, eso significa colas quorum durables, modo de entrega persistente y confirmaciones al publicador. En Apache Kafka, significa un factor de replicación de al menos tres, `acks=all` en los productores y un `min.insync.replicas` razonable.

## Cuándo usarlo

- Perder un mensaje significa perder dinero, un pedido, un registro legal o la confianza de un cliente.
- Los emisores y los receptores se ejecutan sobre infraestructura que se reinicia de forma rutinaria: contenedores, hosts con autoescalamiento, despliegues progresivos.
- Los receptores pueden estar desconectados durante periodos largos y deben ponerse al día cuando devuelven.
- Coordinas un proceso de negocio entre servicios con mensajes, como en una [Saga](../saga/), donde un paso perdido deja el proceso atorado a la mitad.
- Necesitas un rastro de auditoría que muestre que cada evento de negocio llegó a sus consumidores.

## Cuándo no usarlo

- Para la telemetría, las métricas o las actualizaciones de presencia, donde el siguiente mensaje reemplaza al anterior y una pérdida ocasional es inofensiva.
- Cuando la latencia de extremo a extremo importa más que la completitud, como el estado de un juego en tiempo real o la señalización de vídeo en vivo.
- Cuando los receptores no pueden hacerse idempotentes y los duplicados serían peores que la pérdida. Arregla primero la idempotencia; el patrón garantiza duplicados tarde o temprano.
- Cuando una solicitud síncrona con un error inmediato para la persona usuaria es más simple y aceptable. Un envío de formulario fallido que la persona usuaria puede reintentar puede ser mejor que un pipeline de entrega elaborado.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los mensajes sobreviven a las caídas, los reinicios y las conmutaciones por error | Cada mensaje cuesta escrituras en disco, replicación y mayor latencia |
| Los receptores pueden estar desconectados sin perder datos | Los atrasos consumen almacenamiento y deben dimensionarse para la caída más larga |
| Hace confiables los flujos de trabajo asíncronos | La entrega se vuelve al menos una vez, así que cada receptor necesita manejar duplicados |
| Desacopla la disponibilidad del emisor de la disponibilidad del receptor | Más piezas móviles: relevos de bandeja de salida, confirmaciones, almacenes durables que operar |
| Se combina con los mensajes muertos para dar cuenta de cada mensaje | Los mensajes venenosos también se conservan y necesitan una política de mensajes muertos |

La tensión central está entre la completitud y el costo. Cada garantía que agregas (fsync por mensaje, replicación síncrona, tablas de bandeja de salida, confirmaciones) compra resistencia ante otro modo de falla y te cobra en latencia y en operación. Decide por canal. Los eventos de negocio que representan dinero o compromisos merecen la cadena completa. La charla operativa no. Una vez que eliges la entrega garantizada, acepta con honestidad su consecuencia: diseña cada receptor para los duplicados en lugar de perseguir la entrega exactamente una vez mediante cada vez más coordinación.

## Notas de implementación

- **Revisa cada salto.** Una cola durable no sirve de nada si los mensajes se publican como no persistentes, o si los consumidores usan confirmación automática. La confiabilidad es tan fuerte como el salto más débil.
- **Usa confirmaciones.** Sin confirmaciones al publicador o acuses de recibo del productor, una caída del broker justo después de aceptar un mensaje todavía puede perderlo.
- **Evita las transacciones distribuidas donde puedas.** El [commit de dos fases](https://en.wikipedia.org/wiki/Two-phase_commit_protocol) entre tu base de datos y el broker funciona en papel, pero es lento, está mal soportado en los brokers modernos y es frágil. Una bandeja de salida logra la atomicidad con una transacción local. Consulta [Cliente transaccional](../cliente-transaccional/) para la alternativa transaccional clásica.
- **Deduplica con un identificador estable.** Genera el identificador del mensaje una sola vez, cuando se crea el mensaje, y consérvalo a través de los reintentos y los relevos.
- **Planea la capacidad para el atraso.** Dimensiona el disco y la retención para la caída de receptor más larga que pretendas sobrevivir, y alerta mucho antes de que se llene.
- **Limita los reintentos.** Combina la entrega garantizada con un [Canal de mensajes muertos](../canal-de-mensajes-muertos/) para que un mensaje que nunca podrá procesarse no se vuelva a entregar para siempre.
- **Prueba con caos.** Mata el broker, el relevo y el consumidor en puntos aleatorios durante una prueba de carga, y luego concilia: cada pedido debe tener exactamente una reserva.

## Usos conocidos

- JMS (ahora Jakarta Messaging) define los modos de entrega `PERSISTENT` y `NON_PERSISTENT`, con el persistente como valor por defecto.
- RabbitMQ ofrece colas durables, mensajes persistentes, colas quorum replicadas con Raft y confirmaciones al publicador; su guía de confiabilidad describe cómo combinarlos.
- Apache Kafka guarda cada registro en un log replicado y durable; los productores fijan `acks=all` para esperar hasta que todas las réplicas sincronizadas lo tengan.
- Azure Service Bus guarda los mensajes de forma durable y ofrece la recepción peek-lock, donde un mensaje se quita solo cuando el receptor lo completa, además de la detección de duplicados por identificador de mensaje.
- Amazon SQS guarda los mensajes de forma redundante en varios servidores y vuelve a entregar un mensaje cuyo tiempo de visibilidad expira sin que se haya borrado.

## Patrones relacionados

- [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/): la forma habitual de hacer durable el salto del emisor y atómico con sus datos de negocio.
- [Cliente transaccional](../cliente-transaccional/): la alternativa clásica, donde el envío y la recepción se unen a una transacción.
- [Receptor idempotente](../receptor-idempotente/): compañero obligatorio, porque la entrega garantizada significa entrega al menos una vez.
- [Suscriptor duradero](../suscriptor-duradero/): mantiene viva una suscripción mientras el suscriptor está desconectado; complementa la persistencia de los mensajes.
- [Canal de mensajes muertos](../canal-de-mensajes-muertos/): a donde van los mensajes garantizados cuando no pueden entregarse en absoluto.
- [Almacén de mensajes](../almacén-de-mensajes/): conserva una copia durable para auditoría y reproducción más allá de la retención de la propia cola.
- [Mensajería](../mensajería/): el estilo de integración que este patrón hace confiable.
- [Reintento](../reintento/): el mecanismo del lado del emisor que vuelve a enviar los mensajes no confirmados.

## Referencias y lecturas adicionales

- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe y Bobby Woolf, «Guaranteed Delivery», enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/GuaranteedMessaging.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017, capítulo 11, «Stream Processing». <https://www.oreilly.com/library/view/designing-data-intensive-applications/9781491903063/>
- Chris Richardson, «Pattern: Transactional outbox», microservices.io. <https://microservices.io/patterns/data/transactional-outbox.html>
- Documentación de RabbitMQ, «Reliability Guide». <https://www.rabbitmq.com/docs/reliability>
- Documentación de RabbitMQ, «Consumer Acknowledgements and Publisher Confirms». <https://www.rabbitmq.com/docs/confirms>
- Documentación de Apache Kafka, «Message Delivery Semantics». <https://kafka.apache.org/documentation/#semantics>
- Microsoft, «Duplicate detection», documentación de Azure Service Bus. <https://learn.microsoft.com/en-us/azure/service-bus-messaging/duplicate-detection>
- Oracle, `javax.jms.DeliveryMode`, documentación de la API de Java EE 7. <https://docs.oracle.com/javaee/7/api/javax/jms/DeliveryMode.html>
- Wikipedia, «Reliable messaging». <https://en.wikipedia.org/wiki/Reliable_messaging>
