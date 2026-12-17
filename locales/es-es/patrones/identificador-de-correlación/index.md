---
title: Identificador de correlación
slug: identificador-de-correlación
category: enterprise-integration
kind: pattern
summary: Cada respuesta o mensaje de seguimiento lleva un identificador que lo liga a la solicitud o a la conversación a la que pertenece, para que el receptor pueda emparejarlos.
aliases:
  - ID de correlación
  - Correlation Identifier
  - Correlation ID
tags:
  - messaging
  - integration
  - request-reply
  - observability
related:
  - solicitud-respuesta
  - dirección-de-retorno
  - agregador
  - gestor-de-procesos
  - saga
  - secuencia-de-mensajes
  - clave-de-idempotencia
  - rastreo-distribuido
---
# Identificador de correlación

## Resumen

Un identificador de correlación es un valor que se lleva en un encabezado del mensaje y que dice a qué mensaje anterior, o a qué conversación más grande, pertenece este mensaje. En su forma clásica, el solicitante le da a cada solicitud un identificador único y el respondedor lo copia en la respuesta, para que el solicitante pueda saber qué respuesta contesta a qué solicitud. La misma idea escala para unir cada mensaje de una transacción de negocio, lo que hace posible procesar y depurar flujos asíncronos largos.

## También conocido como

ID de correlación (correlation ID). Las APIs de mensajería lo nombran directamente: `JMSCorrelationID` en Jakarta Messaging, `correlation-id` en el Advanced Message Queuing Protocol (AMQP), `CorrelationId` en Azure Service Bus.

## Intención

Permitir que un solicitante que envió muchas solicitudes empareje cada respuesta con la solicitud que contesta, y de forma más general, permitir que cualquier receptor vincule un mensaje con la conversación de la que forma parte.

## Problema

Tu servicio de pago envía solicitudes de cotización a un servicio de precios a través de un broker de mensajes, siguiendo la [Solicitud-respuesta](../solicitud-respuesta/). Una sola instancia de pago tiene 300 solicitudes de cotización en tránsito en el pico, para 300 compradores distintos. Las respuestas llegan a la cola de respuestas de la instancia en el orden en que precios las termina, que no es el orden en que se enviaron: un carrito con cuarenta artículos tarda más que un carrito con uno. Algunas solicitudes agotan su tiempo de espera y sus respuestas aparecen tarde. Unas cuantas respuestas son duplicados, porque el broker volvió a entregar una solicitud después de que una instancia de precios se cayó a la mitad.

Cada respuesta dice «total: 258.00». ¿Para qué comprador es? Sin algo en la respuesta que apunte de vuelta a la solicitud, la instancia de pago no puede saberlo.

El problema crece más allá de las respuestas. Un pedido pasa por pago, cobro, inventario y envío, como una docena de mensajes a lo largo de varios minutos. Cuando un cliente llama para decir que su pedido está atorado, soporte busca en los logs de cinco servicios. Sin un identificador compartido en cada mensaje de ese flujo, no hay forma de reconstruir la historia.

## Contexto y fuerzas

- **Las respuestas llegan fuera de orden.** Los respondedores trabajan en paralelo y a velocidades distintas, así que el orden de llegada no dice nada.
- **Muchas conversaciones comparten un canal.** Una cola de respuestas o un flujo de eventos lleva mensajes de muchas solicitudes a la vez.
- **Los solicitantes deben limpiar.** Una respuesta a una solicitud que ya agotó su tiempo de espera debe reconocerse y descartarse, no confundirse con la respuesta de otra solicitud.
- **Las conversaciones abarcan muchos saltos.** Una transacción de negocio puede involucrar muchos mensajes y servicios, y cada uno necesita saber a qué transacción sirve.
- **Los identificadores deben ser lo bastante únicos.** Dos solicitudes con el mismo identificador hacen que un comprador vea la cotización de otro.
- **Depurar flujos asíncronos es difícil.** Sin una pila de llamadas que seguir, los identificadores en los mensajes son el único hilo del cual extraer.

## Solución

Dale a cada solicitud un identificador único. El respondedor copia ese identificador en un encabezado de identificador de correlación en la respuesta. Cuando llega una respuesta, el solicitante busca la solicitud pendiente por el identificador de correlación y la completa.

Hohpe y Woolf describen dos elecciones comunes para el valor. El respondedor puede copiar el propio identificador de mensaje de la solicitud en el identificador de correlación de la respuesta, o el solicitante puede fijar un identificador de correlación explícito en la solicitud, que el respondedor copia tal cual. El valor también puede ser una clave de negocio, como un número de pedido, cuando esa identifica la conversación de forma natural. *Microservices Patterns* de Chris Richardson describe el mismo mecanismo para la solicitud/respuesta asíncrona entre microservicios: el mensaje de comando lleva un identificador de mensaje y un canal de respuesta, y el identificador de correlación de la respuesta contiene el identificador de mensaje de la solicitud.

Más allá de las respuestas simples, un identificador de correlación puede atravesar toda una conversación. Cada mensaje producido mientras se maneja un mensaje copia el identificador de correlación entrante, así que todos los mensajes de la transacción de negocio lo comparten. Muchos equipos agregan también un identificador de causalidad: el identificador de mensaje del mensaje que causó directamente este. Juntos te dan tanto el grupo (todo lo del pedido 1042) como la cadena (este envío se reservó a causa de ese pago).

Los participantes son:

- **Solicitante o iniciador**: asigna el identificador y recuerda bajo él las solicitudes o conversaciones pendientes.
- **Mensaje**: lleva su propio identificador de mensaje único y, cuando se relaciona con un mensaje anterior, un identificador de correlación.
- **Respondedor o manejador**: copia el identificador en la respuesta o en cualquier mensaje que envíe como resultado.
- **Correlacionador**: el código que busca el estado por identificador de correlación: un mapa de solicitudes pendientes, un [Agregador](../agregador/), un [Gestor de procesos](../gestor-de-procesos/) o una instancia de [Saga](../saga/).

Mantén separados a los vecinos. Un identificador de mensaje es único para un mensaje; un identificador de correlación vincula mensajes. Una [Clave de idempotencia](../clave-de-idempotencia/) identifica una operación lógica para que puedan detectarse las repeticiones, no una conversación. Una [Secuencia de mensajes](../secuencia-de-mensajes/) usa un identificador más una posición para volver a armar las partes de un mensaje grande. Un identificador de traza en el [Rastreo distribuido](../rastreo-distribuido/) correlaciona spans técnicos para la observabilidad; un identificador de correlación es parte del propio contrato de mensajes de la aplicación y dirige el comportamiento.

## Estructura

```mermaid
sequenceDiagram
    participant C as Checkout
    participant P as Pricing
    C->>P: request A (messageId=a1)
    C->>P: request B (messageId=b2)
    P-->>C: reply (correlationId=b2)
    Note over C: pending[b2] resolved for shopper B
    P-->>C: reply (correlationId=a1)
    Note over C: pending[a1] resolved for shopper A
    P-->>C: duplicate reply (correlationId=a1)
    Note over C: no pending[a1]: drop and count
```

Pago envía dos solicitudes y registra cada una bajo su identificador de mensaje. Precios responde primero a B, copiando `b2` en el identificador de correlación, y pago completa la solicitud del comprador correcto. La respuesta a A llega después y completa A. Una respuesta duplicada para A no encuentra nada pendiente, así que pago la descarta en lugar de aplicarla mal.

## Ejemplo

El código del lado del respondedor rara vez necesita más que una regla: copiar el identificador. Este auxiliar construye los encabezados salientes a partir del mensaje que se está manejando, para que cada manejador propague la correlación de forma consistente.

```typescript
export interface MessageHeaders {
  messageId: string;      // unique to this message
  correlationId: string;  // shared by the whole conversation
  causationId?: string;   // the message that caused this one
  messageType: string;
  replyTo?: string;
}

export interface Message<T = unknown> {
  headers: MessageHeaders;
  body: T;
}

export interface Broker {
  send(channel: string, message: Message): Promise<void>;
  consume(channel: string, handler: (message: Message) => Promise<void>): void;
}

// Start a new conversation, for example when an HTTP request creates an order.
export function newConversation(messageType: string, correlationId?: string): MessageHeaders {
  const messageId = crypto.randomUUID();
  return { messageId, correlationId: correlationId ?? messageId, messageType };
}

// Continue a conversation: same correlation, new message, causation points at the parent.
export function followUp(parent: MessageHeaders, messageType: string): MessageHeaders {
  return {
    messageId: crypto.randomUUID(),
    correlationId: parent.correlationId,
    causationId: parent.messageId,
    messageType,
  };
}

// Reply to a request: correlate on the request's message id.
export function replyTo(request: MessageHeaders, messageType: string): MessageHeaders {
  return {
    messageId: crypto.randomUUID(),
    correlationId: request.messageId,
    causationId: request.messageId,
    messageType,
  };
}
```

Un manejador de pagos continúa la conversación del pedido. Registra el identificador de correlación en cada línea y lo pasa al siguiente mensaje.

```typescript
interface PaymentRequested { orderId: string; amountCents: number; currency: string }
interface PaymentCaptured { orderId: string; paymentId: string; amountCents: number }

interface Logger {
  info(message: string, fields: Record<string, unknown>): void;
}

declare const broker: Broker;
declare const log: Logger;
declare function capture(orderId: string, amountCents: number, currency: string): Promise<string>;

broker.consume("payments.commands", async (message) => {
  const fields = {
    correlationId: message.headers.correlationId,
    causationId: message.headers.causationId,
    messageId: message.headers.messageId,
  };
  const request = message.body as PaymentRequested;
  log.info("capturing payment", { ...fields, orderId: request.orderId });

  const paymentId = await capture(request.orderId, request.amountCents, request.currency);

  const captured: Message<PaymentCaptured> = {
    headers: followUp(message.headers, "payments.PaymentCaptured.v1"),
    body: { orderId: request.orderId, paymentId, amountCents: request.amountCents },
  };
  await broker.send("payments.events", captured);
  log.info("payment captured", { ...fields, paymentId });
});
```

Un orquestador correlaciona con una clave de negocio. Aquí el número de pedido es el identificador de correlación, así que cada mensaje entrante puede enrutarse a la instancia de saga correcta sin ninguna tabla de búsqueda.

```typescript
type OrderSagaState = "awaiting-payment" | "awaiting-stock" | "completed" | "canceled";

interface SagaStore {
  load(correlationId: string): Promise<{ state: OrderSagaState } | undefined>;
  save(correlationId: string, state: OrderSagaState): Promise<void>;
}

declare const sagas: SagaStore;

// Placing an order starts a conversation whose correlation id is the order number.
const start: Message<PaymentRequested> = {
  headers: newConversation("payments.RequestPayment.v1", "ord-1042"),
  body: { orderId: "ord-1042", amountCents: 25_800, currency: "USD" },
};
await sagas.save("ord-1042", "awaiting-payment");
await broker.send("payments.commands", start);

broker.consume("orders.saga-inbox", async (message) => {
  const saga = await sagas.load(message.headers.correlationId);
  if (!saga) {
    log.info("no saga for message; dropping", { correlationId: message.headers.correlationId });
    return;
  }
  if (message.headers.messageType === "payments.PaymentCaptured.v1" && saga.state === "awaiting-payment") {
    await sagas.save(message.headers.correlationId, "awaiting-stock");
    await broker.send("inventory.commands", {
      headers: followUp(message.headers, "inventory.ReserveStock.v1"),
      body: { orderId: message.headers.correlationId },
    });
  }
});
```

Buscar `ord-1042` en los logs ahora devuelve cada paso de ese pedido a través de los servicios, y los identificadores de causalidad reconstruyen la cadena exacta. El mapa de solicitudes pendientes del ejemplo de [Solicitud-respuesta](../solicitud-respuesta/) es el otro correlacionador común: sigue la regla de respuesta, donde el identificador de correlación es el identificador de mensaje de la solicitud.

## Cuándo usarlo

- Un solicitante tiene más de una solicitud en tránsito en un canal de respuestas compartido, que es casi siempre.
- Las respuestas pueden llegar fuera de orden, tarde o más de una vez.
- Un [Gestor de procesos](../gestor-de-procesos/), una [Saga](../saga/) o un [Agregador](../agregador/) debe enrutar los mensajes entrantes a la instancia o al grupo correcto.
- Necesitas rastrear una transacción de negocio a través de muchos servicios y mensajes para soporte, auditoría o depuración.
- Un lote de solicitudes debe agrupar sus respuestas para un informe o un resumen, como cuando un trabajo nocturno etiqueta cada solicitud con el identificador de su ejecución.

## Cuándo no usarlo

- Una llamada síncrona ya liga la respuesta con la solicitud mediante la conexión, como con una respuesta HTTP. Agregar un encabezado de correlación para emparejar no aporta nada (aunque uno para el rastreo todavía puede ayudar).
- Necesitas deduplicar los reintentos de la misma operación. Eso es una [Clave de idempotencia](../clave-de-idempotencia/): una clave por operación lógica, no por conversación.
- Necesitas volver a armar en orden las partes de un mensaje dividido. Usa la [Secuencia de mensajes](../secuencia-de-mensajes/), que agrega una posición y un tamaño al identificador.
- El único objetivo es el análisis técnico de latencia entre servicios. El contexto de traza estándar (por ejemplo, el encabezado `traceparent` del W3C) y las herramientas de [Rastreo distribuido](../rastreo-distribuido/) lo hacen mejor que un encabezado casero.
- Eventos de un solo sentido sin ninguna conversación a la cual pertenecer. Un identificador de correlación en un evento aislado es inofensivo pero no significa nada.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los solicitantes emparejan las respuestas sin importar el orden, el retraso o la duplicación | Cada manejador debe propagar el identificador; un manejador olvidadizo rompe la cadena |
| Permite que los agregadores, las sagas y los gestores de procesos encuentren su estado | Los identificadores que son claves de negocio pueden chocar entre conversaciones sobre la misma entidad |
| Hace que los flujos asíncronos puedan buscarse en los logs | Los identificadores aleatorios no tienen significado, así que necesitan registrarse para ser útiles |
| Barato: un encabezado, que la mayoría de los brokers admiten de forma nativa | Se traslapa con el rastreo y las claves de idempotencia, lo que confunde a los equipos |
| Permite que el manejador de la respuesta sea distinto del solicitante | Los mapas de solicitudes pendientes sin límite fugan memoria si faltan los tiempos de espera |

La tensión central está entre un significado estrecho y uno amplio. En sentido estrecho, un identificador de correlación empareja una respuesta con una solicitud, lo cual es preciso y fácil. En sentido amplio, etiqueta toda una conversación, lo cual es enormemente útil para la orquestación y la depuración, pero solo si cada componente lo copia fielmente, y solo si todos se ponen de acuerdo en qué significa «conversación». Resuélvelo de forma explícita: define en tu contrato de mensajes qué encabezado lleva el identificador de la conversación, cuál lleva la causa y cuál lleva la identidad del propio mensaje, y haz cumplir la propagación en un auxiliar compartido en lugar de en cada manejador.

## Notas de implementación

- **Usa el encabezado del broker.** `JMSCorrelationID`, `correlation-id` de AMQP y `CorrelationId` de Service Bus los entienden las herramientas y las funciones de filtrado, como los filtros de correlación de Service Bus.
- **Genera los identificadores como se debe.** Usa un [identificador único universal](https://en.wikipedia.org/wiki/Universally_unique_identifier) (UUID) u otro esquema resistente a colisiones. Los contadores por instancia chocan después de los reinicios.
- **Elige con cuidado las claves de negocio.** Un número de pedido funciona como identificador de conversación solo si cada pedido tiene a lo mucho una conversación de ese tipo a la vez. De lo contrario, combínalo con algo único, como `ord-1042:refund-2`.
- **Quita las entradas pendientes en cada camino.** El éxito, la respuesta de error, el tiempo de espera agotado y la falla de envío deben limpiar la entrada, o el mapa crece para siempre.
- **Trata los identificadores desconocidos como algo normal.** Llegarán respuestas tardías y duplicadas. Descártalas, regístralas y lleva la cuenta.
- **Propaga en un solo lugar.** Un auxiliar como `followUp` o un middleware de mensajería es más confiable que pedirle a cada autor de manejadores que lo recuerde.
- **Tiende un puente con el rastreo.** Pon el identificador de correlación en los campos de log y en los atributos de los spans, y lleva el contexto de traza junto a él, para que las vistas de negocio y técnicas se unan.

## Usos conocidos

- Jakarta Messaging (antes JMS) define el encabezado `JMSCorrelationID` para vincular una respuesta con su solicitud.
- AMQP 0-9-1 y AMQP 1.0 definen las propiedades `message-id` y `correlation-id`; el tutorial de llamada a procedimiento remoto de RabbitMQ usa `correlation_id` para emparejar las respuestas.
- Azure Service Bus ofrece una propiedad `CorrelationId` y filtros de correlación que enrutan los mensajes según ella.
- Los hilos de correo electrónico usan los encabezados `Message-ID`, `In-Reply-To` y `References` definidos en el RFC 5322 para vincular las respuestas con los mensajes que contestan.
- Los frameworks de mensajería como NServiceBus y MassTransit propagan automáticamente los identificadores de conversación y de correlación a través de los manejadores de mensajes.

## Patrones relacionados

- [Solicitud-respuesta](../solicitud-respuesta/): el intercambio en el que los identificadores de correlación emparejan las respuestas con las solicitudes.
- [Dirección de retorno](../dirección-de-retorno/): le dice al respondedor a dónde enviar la respuesta; la correlación le dice al solicitante qué solicitud contesta.
- [Agregador](../agregador/): agrupa los mensajes relacionados por identificador de correlación antes de combinarlos.
- [Gestor de procesos](../gestor-de-procesos/): usa la correlación para enrutar los mensajes a la instancia de proceso correcta.
- [Saga](../saga/): correlaciona las respuestas y los eventos de los participantes con la instancia de saga correcta.
- [Secuencia de mensajes](../secuencia-de-mensajes/): usa un identificador más una posición para volver a armar un mensaje dividido.
- [Clave de idempotencia](../clave-de-idempotencia/): identifica una operación para la deduplicación, un trabajo distinto al de la correlación.
- [Rastreo distribuido](../rastreo-distribuido/): correlaciona spans técnicos entre servicios para la observabilidad.

## Referencias y lecturas adicionales

- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-and-9780321200686>
- Gregor Hohpe y Bobby Woolf, «Correlation Identifier», enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/CorrelationIdentifier.html>
- Chris Richardson, *Microservices Patterns*, Manning, 2018, capítulo 3 (solicitud/respuesta asíncrona) y capítulo 4 (sagas). <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, «Pattern: Distributed tracing», microservices.io. <https://microservices.io/patterns/observability/distributed-tracing.html>
- Gregor Hohpe, «Your Coffee Shop Doesn't Use Two-Phase Commit», 2005. Muestra la correlación en un proceso asíncrono cotidiano. <https://www.enterpriseintegrationpatterns.com/ramblings/18_starbucks.html>
- Microsoft, «Messages, payloads, and serialization», documentación de Azure Service Bus, incluidos el enrutamiento de mensajes y la correlación. <https://learn.microsoft.com/en-us/azure/service-bus-messaging/service-bus-messages-payloads>
- W3C, «Trace Context», recomendación del W3C. <https://www.w3.org/TR/trace-context/>
- RabbitMQ, tutorial «Remote procedure call (RPC)» (JavaScript). <https://www.rabbitmq.com/tutorials/tutorial-six-javascript>
- P. Resnick (editor), RFC 5322, «Internet Message Format», IETF, 2008. Define `Message-ID`, `In-Reply-To` y `References`. <https://www.rfc-editor.org/rfc/rfc5322>
