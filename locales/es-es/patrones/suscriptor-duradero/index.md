---
title: Suscriptor duradero
slug: suscriptor-duradero
category: enterprise-integration
kind: pattern
summary: Una suscripción que el sistema de mensajería mantiene viva mientras el suscriptor está desconectado, guardando los mensajes publicados y entregándolos cuando se vuelve a conectar.
aliases:
  - Suscripción duradera
  - Sesión persistente
  - Durable Subscriber
  - Durable Subscription
  - Persistent Session
tags:
  - messaging
  - publish-subscribe
  - reliability
  - integration
  - eip
related:
  - canal-de-publicación-suscripción
  - entrega-garantizada
  - expiración-de-mensajes
  - canal-punto-a-punto
  - consumidor-dirigido-por-eventos
  - receptor-idempotente
  - canal-de-mensajes-muertos
  - fuente-de-eventos
---
# Suscriptor duradero

## Resumen

Un suscriptor duradero es un suscriptor de un [Canal de publicación-suscripción](../canal-de-publicación-suscripción/) cuya suscripción sobrevive a su conexión. Mientras el suscriptor está desconectado, por un despliegue, una caída o una partición de red, el sistema de mensajería sigue guardando en su nombre los mensajes publicados en el canal. Cuando el suscriptor se vuelve a conectar, recibe todo lo que se perdió, en orden, como si nunca se hubiera ido.

## También conocido como

Suscripción duradera (durable subscription). [MQTT](https://en.wikipedia.org/wiki/MQTT) llama al equivalente sesión persistente (persistent session). En los brokers basados en logs como Apache Kafka, un grupo de consumidores con offsets confirmados cumple el mismo papel.

## Intención

Evitar que un suscriptor se pierda los mensajes publicados mientras no está conectado, haciendo que el sistema de mensajería retenga esos mensajes para la suscripción hasta que el suscriptor devuelva.

## Problema

Un catálogo en línea publica un evento `PriceChanged` cada vez que un comerciante cambia un precio. Varios servicios se suscriben: el indexador de búsqueda actualiza los precios en el índice de búsqueda, la caché de la tienda invalida las páginas de productos y un tablero de operaciones en vivo muestra un teletipo de los cambios recientes.

Un martes por la mañana se volvió a desplegar el indexador de búsqueda. El despliegue tardó cuatro minutos, durante los cuales los comerciantes cambiaron 2,300 precios. La suscripción era una simple, con alcance de conexión: cuando el indexador se desconectó, el broker olvidó que existía, y los 2,300 eventos se entregaron a la caché y al tablero pero a nadie en nombre del indexador. Durante la semana siguiente, hasta que una reindexación completa nocturna se puso al día, los clientes que buscaban productos con descuento veían precios viejos, y algunos veían artículos más baratos en la búsqueda que en la página del producto.

El broker tenía los mensajes; la semántica de publicación-suscripción solo dice «entrega a los suscriptores actuales», y durante cuatro minutos el indexador no lo fue. Al tablero, en cambio, de verdad no le importaban los eventos perdidos: un teletipo de cambios de precio de hace cuatro minutos no sirve de nada.

## Contexto y fuerzas

- **Los suscriptores se desconectan.** Los despliegues, las caídas, los eventos de escalamiento y los problemas de red hacen que un suscriptor esté ausente por un rato.
- **Algunos suscriptores necesitan cada mensaje.** Los indexadores, los modelos de lectura, las pistas de auditoría y las integraciones deben ver el flujo completo para seguir siendo correctos.
- **Otros no.** Los tableros en vivo y las cachés pueden tolerar huecos, y reproducirles mensajes viejos es un desperdicio.
- **El almacenamiento es finito.** Si un suscriptor duradero nunca devuelve, el broker sigue acumulando mensajes para él.
- **A los productores no debería importarles.** El catálogo debería publicar una vez, sin seguir qué suscriptores están arriba.
- **La reproducción crea ráfagas.** Un suscriptor que se vuelve a conectar después de una hora enfrenta una hora de rezago de golpe.

## Solución

Haz de la suscripción en sí un objeto durable en el sistema de mensajería, identificado por un nombre estable y no por una conexión. Cuando el suscriptor se conecta, se adjunta a su suscripción con nombre. Cuando se desconecta, la suscripción permanece, y el broker sigue guardando cada mensaje que coincide con ella. Cuando el suscriptor se vuelve a adjuntar con el mismo nombre, el broker entrega los mensajes guardados y luego los que van llegando.

Hohpe y Woolf lo dicen así: el patrón hace que «el sistema de mensajería guarde los mensajes publicados mientras el suscriptor está desconectado». También enfatizan que la durabilidad no cambia nada mientras el suscriptor está conectado; la diferencia está por completo en cómo se comporta el broker durante el hueco.

Ten cuidado de distinguir esto de la [Entrega garantizada](../entrega-garantizada/). La entrega garantizada persiste los mensajes en disco para que una caída del broker no los pierda. Una suscripción duradera mantiene viva una suscripción para que la ausencia de un suscriptor no los pierda. Normalmente necesitas ambas: una suscripción duradera en un broker que lo guarda todo en memoria sobrevive al reinicio de un suscriptor pero no al reinicio del broker.

Por debajo, muchos brokers implementan una suscripción duradera como una cola oculta por suscripción: el tópico copia cada mensaje en la cola de cada suscripción, y cada suscriptor consume su propia cola como un [Canal punto a punto](../canal-punto-a-punto/). Los brokers basados en logs, en cambio, mantienen un solo log compartido y guardan una posición (offset) por suscripción, así que «duradera» significa «recuerda dónde estabas» y la retención se acota por tiempo o por tamaño y no por suscriptor.

Los participantes son:

- **Publicador**: publica en el tópico, sin saber quién está conectado.
- **Suscripción duradera**: una entidad con nombre y persistente en el broker que acumula mensajes o sigue una posición.
- **Suscriptor**: se conecta con el nombre de la suscripción, consume y acusa recibo.
- **Política de retención**: limita cuánto o cuánto tiempo guarda el broker para un suscriptor ausente.

## Estructura

```mermaid
sequenceDiagram
    participant P as Catalog service
    participant T as Topic
    participant S as search-indexer subscription
    participant I as Search indexer
    I->>S: attach (subscription name)
    P->>T: PriceChanged #1
    T->>S: store
    S->>I: deliver #1
    I-->>S: ack
    Note over I: indexer redeploys, disconnected
    P->>T: PriceChanged #2, #3
    T->>S: store #2, #3
    I->>S: attach again (same name)
    S->>I: deliver #2, #3
    I-->>S: ack
```

La suscripción es independiente de la conexión del suscriptor. Los mensajes #2 y #3 se publican mientras el indexador no está; la suscripción los guarda, y cuando el indexador se vuelve a adjuntar con el mismo nombre los recibe antes que cualquier mensaje nuevo.

## Ejemplo

Este ejemplo usa RabbitMQ mediante `amqplib`. En RabbitMQ, una suscripción duradera es una cola durable con nombre vinculada al exchange; una suscripción no duradera es una cola exclusiva con nombre asignado por el servidor que desaparece con su conexión. El código muestra ambas, porque el catálogo necesita ambas.

```typescript
import amqp from "amqplib";
import type { Channel, ConsumeMessage } from "amqplib";

const EXCHANGE = "catalog.price-changed";

interface PriceChanged {
  eventId: string;
  sku: string;
  priceCents: number;
  currency: string;
  changedAt: string;
}

async function declareTopic(channel: Channel): Promise<void> {
  await channel.assertExchange(EXCHANGE, "fanout", { durable: true });
}

// Durable: the queue survives disconnects and broker restarts, and is removed
// only if no consumer has used it for 7 days.
export async function durableSubscribe(
  channel: Channel,
  subscriptionName: string,
  handle: (event: PriceChanged) => Promise<void>,
): Promise<void> {
  await declareTopic(channel);
  const { queue } = await channel.assertQueue(subscriptionName, {
    durable: true,
    exclusive: false,
    autoDelete: false,
    expires: 7 * 24 * 60 * 60 * 1000,
    maxLength: 500_000,
    deadLetterExchange: "catalog.dlx",
  });
  await channel.bindQueue(queue, EXCHANGE, "");
  await channel.prefetch(50);
  await channel.consume(queue, (msg) => void handleDelivery(channel, msg, handle), { noAck: false });
}

// Non-durable: the queue exists only while this connection is open.
export async function liveSubscribe(
  channel: Channel,
  handle: (event: PriceChanged) => Promise<void>,
): Promise<void> {
  await declareTopic(channel);
  const { queue } = await channel.assertQueue("", { exclusive: true, autoDelete: true });
  await channel.bindQueue(queue, EXCHANGE, "");
  await channel.consume(queue, (msg) => void handleDelivery(channel, msg, handle), { noAck: false });
}

async function handleDelivery(
  channel: Channel,
  msg: ConsumeMessage | null,
  handle: (event: PriceChanged) => Promise<void>,
): Promise<void> {
  if (msg === null) return;
  try {
    await handle(JSON.parse(msg.content.toString("utf8")) as PriceChanged);
    channel.ack(msg);
  } catch (error) {
    console.error("price-changed handling failed", error);
    channel.nack(msg, false, false); // to the dead-letter exchange
  }
}

export async function publishPriceChanged(channel: Channel, event: PriceChanged): Promise<void> {
  await declareTopic(channel);
  channel.publish(EXCHANGE, "", Buffer.from(JSON.stringify(event)), {
    persistent: true, // Guaranteed Delivery: written to disk on durable queues
    messageId: event.eventId,
    contentType: "application/json",
  });
}

// Usage in the search indexer: same name on every start, so it reattaches.
declare const searchIndex: {
  upsertPrice(sku: string, priceCents: number, asOf: string): Promise<void>;
};

const connection = await amqp.connect(process.env.AMQP_URL ?? "amqp://localhost");
const channel = await connection.createChannel();
await durableSubscribe(channel, "search-indexer.price-changed", (event) =>
  // Upsert guarded by changedAt, so replays and duplicates cannot regress a price.
  searchIndex.upsertPrice(event.sku, event.priceCents, event.changedAt),
);

// Usage in the dashboard: gaps are fine, so it uses a throwaway subscription.
// await liveSubscribe(channel, async (event) => ticker.push(event));
```

La diferencia entre las dos funciones es un puñado de opciones de cola, y es exactamente la diferencia entre perder 2,300 cambios de precio y no perderlos. La cola durable tiene un nombre estable que el indexador reutiliza en cada arranque, sobrevive a los reinicios del broker y no se borra cuando el consumidor se va. Las opciones `expires` y `maxLength` son la política de retención: una suscripción abandonada durante una semana se quita, y un rezago no puede crecer sin límite. Publicar con `persistent: true` agrega [Entrega garantizada](../entrega-garantizada/), así que los mensajes guardados también sobreviven a un reinicio del broker.

## Cuándo usarlo

- El suscriptor mantiene un estado derivado (un índice de búsqueda, un modelo de lectura, una caché que debe ser correcta, una fuente para un almacén de datos) que se vuelve incorrecto si se pierde un evento.
- Los suscriptores se desconectan de forma rutinaria por periodos cortos: despliegues escalonados, autoescalado, mantenimiento o dispositivos conectados de forma intermitente.
- Los socios o las integraciones posteriores deben recibir cada evento aunque su lado no esté disponible por un rato.
- No puedes reconstruir fácilmente el estado desde el origen después de un hueco, así que evitar los huecos es más barato que repararlos.

## Cuándo no usarlo

- Al suscriptor solo le importa el presente: tableros en vivo, indicadores de presencia, teletipos en tiempo real. Reproducirles eventos viejos es un desperdicio. Usa una suscripción no duradera.
- Los suscriptores llegan y se van de forma dinámica y en grandes cantidades, como uno por sesión de navegador. Cada suscripción duradera acumula almacenamiento; las abandonadas se vuelven una fuga.
- Los mensajes pierden valor rápidamente. Combina la [Expiración de mensajes](../expiración-de-mensajes/) con la durabilidad, o sáltate la durabilidad por completo.
- Necesitas reproducir desde un punto arbitrario de la historia, también para suscriptores nuevos. Un log retenido o un almacén de [Fuente de eventos](../fuente-de-eventos/) es la mejor herramienta; una suscripción duradera solo guarda los mensajes desde el momento en que se creó.
- Hay exactamente un consumidor lógico. Una cola simple en un [Canal punto a punto](../canal-punto-a-punto/) es más simple.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| No se pierden mensajes durante la inactividad del suscriptor | El almacenamiento del broker crece con cada suscriptor ausente |
| Los suscriptores pueden desplegar y reiniciar con libertad | Las suscripciones abandonadas acumulan rezago en silencio hasta que se limpian |
| Los publicadores siguen sin saber de la disponibilidad de los suscriptores | Volver a conectarse después de una caída larga produce una ráfaga grande |
| El orden se conserva a través del hueco | Los nombres de las suscripciones se vuelven identificadores compartidos y de larga vida que necesitan gobierno |
| Se combina de forma natural con el procesamiento idempotente para lograr efectos de exactamente una vez | La durabilidad sin entrega garantizada sigue perdiendo mensajes cuando falla el broker |

La tensión central está entre la completitud y el costo en recursos. Cada suscripción duradera es una promesa del broker de recordar mensajes para alguien que tal vez no devuelva. Esa promesa es barata cuando los suscriptores devuelven en minutos y cara cuando nunca lo hacen. Haz explícita la promesa: fija límites de retención, alerta sobre los rezagos que crecen y trata la cancelación de la suscripción como una operación deliberada que ocurre cuando se retira un consumidor. La durabilidad es una propiedad de cada suscripción, no del tópico, así que elígela por suscriptor.

## Notas de implementación

- **Usa nombres estables.** La identidad de la suscripción debe ser la misma en cada reinicio, por ejemplo, derivada del nombre del servicio, no de un nombre de host ni de un ID aleatorio.
- **Cancela las suscripciones de forma deliberada.** Cuando se retira un servicio, borra su suscripción. De otro modo, el broker la sigue llenando hasta que se alcanza un límite.
- **Acota la retención.** Usa longitud máxima, tiempo de vida de los mensajes o expiración por inactividad, y enruta el desbordamiento a un [Canal de mensajes muertos](../canal-de-mensajes-muertos/) en lugar de perderlo en silencio si los datos importan.
- **Monitorea el rezago por suscripción.** Un rezago que crece en una suscripción es un consumidor lento o uno muerto; ambos merecen una alerta.
- **Planea para las ráfagas de recuperación.** Limita la precarga y la concurrencia para que un suscriptor que devuelve procese su rezago sin abrumar a sus propias dependencias.
- **Espera duplicados.** La reentrega después de volver a conectarse es común; haz de los manejadores un [Receptor idempotente](../receptor-idempotente/).
- **Escala con cuidado una suscripción duradera.** Varias instancias que comparten una suscripción duradera se vuelven consumidores en competencia sobre ella; eso es lo que ofrecen las suscripciones duraderas compartidas de Jakarta Messaging y los grupos de consumidores de Kafka.

## Usos conocidos

- Jakarta Messaging (antes JMS) define suscripciones duraderas, identificadas por un identificador de cliente y un nombre de suscripción, y desde JMS 2.0 también suscripciones duraderas compartidas.
- Las suscripciones a tópicos de Azure Service Bus son entidades durables con borrado automático opcional por inactividad.
- Las suscripciones de Google Cloud Pub/Sub retienen los mensajes sin acuse de recibo durante un periodo configurable, haya o no un suscriptor conectado.
- Los grupos de consumidores de Apache Kafka confirman offsets, así que un consumidor reiniciado retoma donde se quedó, dentro del periodo de retención del tópico.
- Las sesiones persistentes de MQTT conservan las suscripciones y los mensajes encolados para los clientes que se vuelven a conectar sin una sesión limpia, lo que conviene a los dispositivos conectados de forma intermitente.
- RabbitMQ logra el efecto con colas durables con nombre vinculadas a exchanges.

## Patrones relacionados

- [Canal de publicación-suscripción](../canal-de-publicación-suscripción/): el canal cuyas suscripciones este patrón hace duraderas.
- [Entrega garantizada](../entrega-garantizada/): persiste los mensajes frente a la falla del broker; la durabilidad protege frente a la ausencia del suscriptor.
- [Expiración de mensajes](../expiración-de-mensajes/): limita cuánto tiempo siguen valiendo la pena de entregar los mensajes guardados.
- [Canal punto a punto](../canal-punto-a-punto/): una suscripción duradera a menudo se comporta como una cola privada por suscriptor.
- [Consumidor dirigido por eventos](../consumidor-dirigido-por-eventos/): la forma habitual en que un suscriptor duradero recibe una vez que se vuelve a conectar.
- [Receptor idempotente](../receptor-idempotente/): maneja los duplicados que produce la reconexión.
- [Canal de mensajes muertos](../canal-de-mensajes-muertos/): a donde van el desbordamiento y los mensajes fallidos.
- [Fuente de eventos](../fuente-de-eventos/): retiene la historia completa, lo que permite reproducir más allá de lo que guardó una suscripción.

## Referencias y lecturas adicionales

- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. Capítulo 10, «Messaging Endpoints».
- Gregor Hohpe y Bobby Woolf, «Durable Subscriber», sitio web de Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/DurableSubscription.html>
- Jakarta EE, especificación «Jakarta Messaging». <https://jakarta.ee/specifications/messaging/>
- Microsoft, «Service Bus queues, topics, and subscriptions», documentación de Azure. <https://learn.microsoft.com/en-us/azure/service-bus-messaging/service-bus-queues-topics-subscriptions>
- Google Cloud, «Subscription overview», documentación de Pub/Sub. <https://cloud.google.com/pubsub/docs/subscription-overview>
- Documentación de RabbitMQ, «Queues». <https://www.rabbitmq.com/docs/queues>
- RabbitMQ, tutorial «Publish/Subscribe» (JavaScript). <https://www.rabbitmq.com/tutorials/tutorial-three-javascript>
- OASIS, estándar «MQTT Version 5.0». <https://docs.oasis-open.org/mqtt/mqtt/v5.0/mqtt-v5.0.html>
- Documentación de Apache ActiveMQ Classic, «How do durable queues and topics work». <https://activemq.apache.org/components/classic/documentation/how-do-durable-queues-and-topics-work>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017. El capítulo 11 contrasta los brokers basados en colas y los basados en logs, y los offsets de los consumidores.
- Wikipedia, «Publish-subscribe pattern». <https://en.wikipedia.org/wiki/Publish%E2%80%93subscribe_pattern>
