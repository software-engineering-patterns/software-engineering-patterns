---
title: Convoy secuencial
slug: convoy-secuencial
category: cloud
kind: pattern
summary: Procesa los mensajes relacionados estrictamente en orden, uno a la vez por grupo, mientras los distintos grupos se procesan en paralelo.
aliases:
  - Sesiones de mensajes
  - Grupos de mensajes ordenados
  - Sequential Convoy
  - Message Sessions
  - Ordered Message Groups
tags:
  - messaging
  - ordering
  - concurrency
  - scalability
related:
  - consumidores-en-competencia
  - resecuenciador
  - secuencia-de-mensajes
  - cola-de-actualización-singular
  - receptor-idempotente
  - cola-de-prioridad
  - fragmentación
  - canal-de-mensajes-muertos
---
# Convoy secuencial

## Resumen

Un convoy secuencial agrupa los mensajes relacionados por una clave, como un ID de pedido, y garantiza que los mensajes de cada grupo se procesen uno a la vez, en el orden en que se enviaron. Los distintos grupos son independientes, así que muchos consumidores pueden trabajar en paralelo sin procesar nunca dos mensajes del mismo grupo a la vez. Obtienes orden donde importa y escala en todo lo demás.

## También conocido como

Sesiones de mensajes (message sessions, en Azure Service Bus), grupos de mensajes (message groups, en Amazon SQS FIFO y Apache ActiveMQ) y claves de ordenamiento (ordering keys, en Google Cloud Pub/Sub). El nombre «sequential convoy» viene de Microsoft BizTalk Server, donde un convoy es un conjunto de mensajes relacionados que deben enrutarse a la misma instancia de orquestación.

## Intención

Preservar el orden [primero en entrar, primero en salir (FIFO)](https://en.wikipedia.org/wiki/FIFO_(computing_and_electronics)) dentro de cada grupo lógico de mensajes mientras el sistema sigue siendo escalable horizontalmente entre grupos.

## Problema

Un sistema de gestión de pedidos recibe un flujo de eventos de la tienda en línea: se crea un pedido, se agrega una línea, se cambia la cantidad de una línea, se aplica un descuento y se envía el pedido. Cada evento modifica el estado del pedido, y cada uno tiene sentido solo después de los anteriores. Aplicar «cambiar la cantidad de la línea 3» antes de «agregar la línea 3» falla; aplicar «enviar» antes de «aplicar el descuento» le cobra al cliente el importe equivocado.

Los eventos de miles de pedidos llegan intercalados en una cola. Con un solo consumidor, el orden es trivialmente correcto, pero un consumidor procesa unos 200 eventos por segundo y el Black Friday trae 3000. Con [Consumidores en competencia](../consumidores-en-competencia/), el rendimiento escala, pero dos workers pueden tomar eventos consecutivos del mismo pedido y procesarlos simultáneamente, o el segundo puede terminar primero. El equipo intentó agregar un número de versión a cada evento y hacer que los consumidores rechazaran los eventos que llegaran antes de tiempo, lo que solo convirtió los errores de orden en una tormenta de reintentos.

El orden global entre todos los pedidos es innecesario. Al pedido 1001 no le importa el pedido 1002. Lo que el sistema necesita es orden por pedido, con tanto paralelismo entre pedidos como permita el hardware.

## Contexto y fuerzas

- **El orden normalmente importa solo dentro de un grupo.** Una cuenta, un dispositivo, un pedido o un documento tiene su propia historia; las entidades no relacionadas no.
- **El rendimiento requiere paralelismo.** Un solo consumidor no puede seguir el ritmo de la carga pico.
- **Los consumidores en paralelo rompen el orden.** Sin coordinación, los consumidores en competencia reordenan los mensajes de la misma entidad.
- **El rendimiento por grupo está topado.** El procesamiento secuencial significa que un grupo solo puede ir tan rápido como un mensaje a la vez.
- **Un mensaje malo puede bloquear su grupo.** Si un mensaje sigue fallando, todo lo que está detrás de él en ese grupo espera; esto es el [bloqueo de cabeza de línea](https://en.wikipedia.org/wiki/Head-of-line_blocking).
- **Los tamaños de los grupos son desiguales.** Unos cuantos grupos muy ocupados pueden dominar a un consumidor mientras otros están ociosos.

## Solución

Dale a cada mensaje una clave de categoría que identifique su grupo, y asegúrate de que en cualquier momento a lo sumo un consumidor tenga el derecho de procesar cada grupo. Dentro de un grupo, el consumidor procesa los mensajes estrictamente en el orden de llegada y no toma el siguiente mensaje hasta que termina el actual. Entre grupos, los consumidores trabajan en paralelo.

Hay dos formas comunes de imponerlo:

- **Grupos gestionados por el broker (sesiones).** El broker sigue los grupos por sí mismo. Un consumidor pide «el siguiente grupo disponible», recibe un candado exclusivo y con tiempo limitado sobre él, y lee los mensajes de ese grupo en orden. Cuando el grupo está ocioso o el consumidor lo libera, otro consumidor puede tomarlo. Las sesiones de Azure Service Bus, los grupos de mensajes de Amazon SQS FIFO y las claves de ordenamiento de Google Cloud Pub/Sub funcionan así.
- **Asignación basada en particiones.** El productor aplica un hash a la clave hacia una de un número fijo de particiones, cada partición es un registro ordenado y cada partición se asigna a exactamente un consumidor a la vez. Apache Kafka y Azure Event Hubs funcionan así. El orden se mantiene por partición, y por lo tanto por clave, pero las claves no relacionadas que caen en la misma partición también se esperan entre sí.

Los participantes son:

- **Productor**: fija la clave de categoría en cada mensaje, por ejemplo, el ID del pedido.
- **Broker o registro particionado**: preserva el orden dentro de cada grupo y concede acceso exclusivo a un consumidor a la vez.
- **Consumidor**: adquiere un grupo, procesa sus mensajes uno por uno, liquida cada uno (completado o fallido) y renueva o libera el candado.
- **Manejo de mensajes envenenados**: decide qué pasa con un mensaje que sigue fallando, porque bloquea el resto de su grupo.

## Estructura

```mermaid
flowchart LR
    P[Storefront] -->|key = orderId| Q[[Queue with groups]]
    Q -->|group 1001: lock| C1[Consumer 1]
    Q -->|group 1002: lock| C2[Consumer 2]
    Q -->|group 1003: lock| C2
    Q -->|group 1004: lock| C3[Consumer 3]
    C1 -->|in order| S[(Order state)]
    C2 -->|in order| S
    C3 -->|in order| S
```

Los mensajes de muchos pedidos están intercalados en una cola. El broker le entrega cada grupo a un solo consumidor a la vez. El consumidor 2 tiene dos grupos y procesa cada uno de forma secuencial, posiblemente intercalando entre ellos, mientras los consumidores 1 y 3 trabajan en paralelo en otros grupos. Si el consumidor 1 se cae, su candado sobre el grupo 1001 expira y otro consumidor reanuda ese grupo en el primer mensaje sin liquidar.

## Ejemplo

Este worker en TypeScript procesa eventos de pedidos mediante una interfaz de broker estilo sesiones, parecida a lo que exponen Service Bus y otros brokers. Cada worker gestiona varias sesiones de forma concurrente, pero nunca más de un mensaje por sesión a la vez.

```typescript
type OrderEvent =
  | { type: "OrderCreated"; orderId: string; customerId: string }
  | { type: "LineAdded"; orderId: string; lineId: string; sku: string; quantity: number; unitPriceCents: number }
  | { type: "QuantityChanged"; orderId: string; lineId: string; quantity: number }
  | { type: "DiscountApplied"; orderId: string; percent: number }
  | { type: "OrderSubmitted"; orderId: string };

interface SessionMessage<T> { messageId: string; sequenceNumber: bigint; deliveryCount: number; body: T }

interface SessionReceiver<T> {
  readonly sessionId: string;
  receive(maxWaitMs: number): Promise<SessionMessage<T> | undefined>; // next message in this session, in order
  complete(message: SessionMessage<T>): Promise<void>;
  abandon(message: SessionMessage<T>): Promise<void>;       // stays at the head of the session
  deadLetter(message: SessionMessage<T>, reason: string): Promise<void>;
  close(): Promise<void>;                                   // releases the session lock
}

interface SessionBroker<T> {
  acceptNextSession(maxWaitMs: number): Promise<SessionReceiver<T> | undefined>;
  send(sessionId: string, body: T): Promise<void>;
}

export class ConvoyWorker {
  constructor(
    private readonly broker: SessionBroker<OrderEvent>,
    private readonly handle: (event: OrderEvent) => Promise<void>,
    private readonly maxConcurrentSessions = 8,
    private readonly maxDeliveries = 5,
  ) {}

  async run(signal: AbortSignal): Promise<void> {
    const loops = Array.from({ length: this.maxConcurrentSessions }, () => this.sessionLoop(signal));
    await Promise.all(loops);
  }

  private async sessionLoop(signal: AbortSignal): Promise<void> {
    while (!signal.aborted) {
      const session = await this.broker.acceptNextSession(5_000);
      if (!session) continue; // no idle sessions with messages right now
      try {
        await this.drain(session, signal);
      } finally {
        await session.close();
      }
    }
  }

  private async drain(session: SessionReceiver<OrderEvent>, signal: AbortSignal): Promise<void> {
    while (!signal.aborted) {
      const message = await session.receive(1_000);
      if (!message) return; // session idle: release it so others can be served

      try {
        await this.handle(message.body); // strictly one at a time within this session
        await session.complete(message);
      } catch (error) {
        if (message.deliveryCount >= this.maxDeliveries) {
          // Park the poison message so the rest of this order can move on.
          await session.deadLetter(message, String(error));
          continue;
        }
        await session.abandon(message);
        return; // back off: release the session and let the lock time pass
      }
    }
  }
}
```

Los productores solo tienen que fijar la clave. El manejador puede suponer que los eventos de un pedido llegan en orden, lo que lo mantiene simple:

```typescript
interface OrderState { customerId: string; lines: Map<string, { quantity: number; unitPriceCents: number }>; discountPercent: number; submitted: boolean }

declare const orders: { load(id: string): Promise<OrderState | undefined>; save(id: string, s: OrderState): Promise<void> };
declare const broker: SessionBroker<OrderEvent>;
declare function chargeCustomer(customerId: string, cents: number, idempotencyKey: string): Promise<void>;

export async function publish(event: OrderEvent): Promise<void> {
  await broker.send(event.orderId, event); // the order ID is the convoy key
}

async function applyOrderEvent(event: OrderEvent): Promise<void> {
  if (event.type === "OrderCreated") {
    await orders.save(event.orderId, { customerId: event.customerId, lines: new Map(), discountPercent: 0, submitted: false });
    return;
  }
  const order = await orders.load(event.orderId);
  if (!order) throw new Error(`Order ${event.orderId} not found`); // cannot happen if order is preserved

  switch (event.type) {
    case "LineAdded":
      order.lines.set(event.lineId, { quantity: event.quantity, unitPriceCents: event.unitPriceCents });
      break;
    case "QuantityChanged": {
      const line = order.lines.get(event.lineId);
      if (!line) throw new Error(`Line ${event.lineId} missing on order ${event.orderId}`);
      line.quantity = event.quantity;
      break;
    }
    case "DiscountApplied":
      order.discountPercent = event.percent;
      break;
    case "OrderSubmitted": {
      if (order.submitted) return; // redelivery after a crash: already done
      const subtotal = [...order.lines.values()].reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
      const total = Math.round(subtotal * (1 - order.discountPercent / 100));
      await chargeCustomer(order.customerId, total, `submit:${event.orderId}`);
      order.submitted = true;
      break;
    }
  }
  await orders.save(event.orderId, order);
}

const worker = new ConvoyWorker(broker, applyOrderEvent, 16);
const controller = new AbortController();
void worker.run(controller.signal);
```

Fíjate en lo que el manejador no contiene: ni revisiones de versión, ni reintentos de «el evento llegó demasiado pronto», ni candados alrededor del registro del pedido. El convoy le da acceso exclusivo y ordenado a cada pedido. Todavía tiene que ser idempotente, porque una caída entre procesar un mensaje y completarlo causa una nueva entrega, por eso el cobro lleva una clave de idempotencia y el paso de envío revisa la bandera `submitted`.

## Cuándo usarlo

- Los mensajes describen cambios a una entidad, y aplicarlos fuera de orden corrompe el estado de esa entidad.
- El orden importa dentro de cada entidad o grupo, pero no entre grupos.
- Necesitas más rendimiento del que puede dar un solo consumidor, y hay muchos grupos activos en cualquier momento.
- Tu broker admite sesiones, grupos de mensajes, claves de ordenamiento o particiones por clave.
- Quieres evitar los candados distribuidos sobre cada entidad haciendo que la capa de mensajería conceda el acceso exclusivo en su lugar.

## Cuándo no usarlo

- Los mensajes son independientes y pueden procesarse en cualquier orden. Los [Consumidores en competencia](../consumidores-en-competencia/) simples dan más rendimiento con menos maquinaria.
- Necesitas un orden total entre todos los mensajes. Eso requiere un solo consumidor secuencial, como una [Cola de actualización singular](../cola-de-actualización-singular/), y aceptar su límite de rendimiento.
- Los mensajes llegan fuera de orden desde los propios productores. El broker solo puede preservar el orden que recibió; usa primero un [Resecuenciador](../resecuenciador/) para restaurar el orden.
- Unas cuantas claves llevan la mayor parte del tráfico. Un solo grupo caliente está limitado a un rendimiento de uno a la vez, y ningún número de consumidores ayudará.
- Los mensajes urgentes deben adelantar a los rutinarios. Ese es el trabajo de una [Cola de prioridad](../cola-de-prioridad/), que reordena por diseño.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Orden correcto por grupo sin candados a nivel de aplicación | El rendimiento por grupo está limitado a un mensaje a la vez |
| Escala entre grupos agregando consumidores | Un mensaje que falla bloquea cada mensaje posterior de su grupo |
| Los manejadores se vuelven más simples: sin lógica de llegada anticipada ni de conflictos de versión | Las claves calientes crean rezagados que dominan la latencia |
| Los candados del broker y sus tiempos de espera gestionan las caídas de los consumidores | Requiere funcionalidades del broker que no todas las colas tienen |
| Una unidad clara de paralelismo para la planificación de capacidad | Elegir la clave es una decisión de diseño difícil de cambiar después |

La tensión central está entre el orden y el rendimiento. Entre más fina la clave, más paralelismo obtienes, pero más débil es la garantía de orden: usar como clave el ID del pedido ordena los eventos dentro de un pedido pero no entre dos pedidos del mismo cliente. Entre más gruesa la clave, más fuerte el orden, y más tráfico se forma detrás de un solo candado. Elige el grupo más pequeño de cuyo orden interno dependa tu lógica de negocio, mide las claves más ocupadas y mantén corto el tiempo de procesamiento por mensaje, porque en un convoy ese tiempo fija directamente el límite de velocidad de cada grupo.

## Notas de implementación

- **Elige la clave a partir de la invariante.** Pregunta qué mensajes corromperían el estado si se reordenaran. Ese conjunto define el grupo; cualquier cosa más grande desperdicia paralelismo.
- **Gestiona los mensajes envenenados de forma explícita.** Decide si un mensaje que falla repetidamente se envía a mensajes muertos para que su grupo avance, como en el ejemplo, o si todo el grupo se estaciona porque los mensajes posteriores dependen de él. Para los libros contables financieros, estacionar el grupo normalmente es más seguro. Consulta [Canal de mensajes muertos](../canal-de-mensajes-muertos/).
- **Mantén idempotentes los manejadores.** Las sesiones garantizan orden y exclusividad, no entrega exactamente una vez. Un candado puede expirar mientras un manejador lento todavía se ejecuta, y el siguiente consumidor verá el mismo mensaje otra vez. Consulta [Receptor idempotente](../receptor-idempotente/).
- **Renueva o dimensiona los candados para el mensaje más lento.** Si el procesamiento puede superar la duración del candado de la sesión, renueva el candado o el broker le entregará el grupo a otro consumidor a medio vuelo.
- **Libera los grupos ociosos.** Un consumidor que tiene una sesión sin mensajes deja a otros grupos sin el espacio de ese consumidor. El ejemplo retorna en cuanto una recepción agota su tiempo de espera.
- **Cuidado con los convoyes basados en particiones durante el rebalanceo.** Cuando las particiones se mueven entre consumidores, el trabajo en vuelo puede procesarse dos veces. Confirma los offsets solo después de procesar.
- **Prueba el orden ante fallos.** Inyecta caídas entre procesar y completar, y verifica que el estado final de cada entidad coincida con una reproducción secuencial de sus eventos.

## Usos conocidos

- Las sesiones de mensajes de Azure Service Bus, que el Azure Architecture Center usa como la implementación de referencia de este patrón.
- Las colas FIFO de Amazon SQS, donde los mensajes que comparten un ID de grupo de mensajes se entregan en orden y se procesa un grupo a la vez.
- Las claves de ordenamiento de Google Cloud Pub/Sub, que entregan los mensajes con la misma clave en el orden en que se publicaron.
- Apache Kafka, donde los registros con la misma clave van a la misma partición y cada partición la consume un miembro de un grupo de consumidores.
- Los convoyes secuenciales de Microsoft BizTalk Server, que correlacionan mensajes relacionados con una sola instancia de orquestación y los procesan en orden.

## Patrones relacionados

- [Consumidores en competencia](../consumidores-en-competencia/): escala el consumo pero renuncia al orden; el convoy secuencial restaura el orden por grupo encima de él.
- [Resecuenciador](../resecuenciador/): reordena los mensajes que llegaron fuera de secuencia; un convoy preserva el orden que ya existe.
- [Secuencia de mensajes](../secuencia-de-mensajes/): numera las partes de un mensaje lógico grande; un convoy ordena un flujo de mensajes separados sobre una entidad.
- [Cola de actualización singular](../cola-de-actualización-singular/): un hilo aplica todas las actualizaciones en orden; un convoy es la misma idea aplicada por grupo.
- [Receptor idempotente](../receptor-idempotente/): hace inofensiva la nueva entrega, que el procesamiento ordenado todavía necesita.
- [Cola de prioridad](../cola-de-prioridad/): reordena por urgencia, lo que entra en conflicto con el orden del convoy dentro de un grupo.
- [Fragmentación](../fragmentación/): particiona los datos por clave de la misma forma en que un convoy particiona los mensajes, y los dos a menudo comparten la clave.
- [Canal de mensajes muertos](../canal-de-mensajes-muertos/): a donde van los mensajes envenenados para que su grupo pueda continuar.

## Referencias y lecturas adicionales

- Microsoft, «Sequential Convoy pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/sequential-convoy>
- Microsoft, «Message sessions», documentación de Azure Service Bus. <https://learn.microsoft.com/en-us/azure/service-bus-messaging/message-sessions>
- Microsoft, «Sequential Convoys», documentación de BizTalk Server. <https://learn.microsoft.com/en-us/biztalk/core/sequential-convoys>
- Amazon Web Services, «Using the message group ID with Amazon SQS FIFO Queues», Amazon SQS Developer Guide. <https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/using-messagegroupid-property.html>
- Google Cloud, «Order messages», documentación de Pub/Sub. <https://cloud.google.com/pubsub/docs/ordering>
- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. Consulta «Competing Consumers» y «Resequencer». <https://www.enterpriseintegrationpatterns.com/patterns/messaging/Resequencer.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017. El capítulo 11 analiza el orden en los registros particionados. <https://dataintensive.net/>
- Documentación de Apache Kafka. <https://kafka.apache.org/documentation/>
