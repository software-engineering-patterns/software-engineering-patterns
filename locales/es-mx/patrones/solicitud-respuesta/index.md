---
title: Solicitud-respuesta
slug: solicitud-respuesta
category: enterprise-integration
kind: pattern
summary: Obtén una respuesta sobre mensajería de un solo sentido enviando una solicitud por un canal y recibiendo la respuesta por un canal de respuesta separado.
aliases:
  - Solicitud-respuesta por mensajería
  - RPC por mensajería
  - Request-Reply
  - Request-Response
  - Messaging RPC
tags:
  - messaging
  - integration
  - asynchronous
  - two-way-communication
related:
  - dirección-de-retorno
  - identificador-de-correlación
  - mensaje-de-comando
  - mensaje-de-documento
  - invocación-de-procedimiento-remoto
  - solicitud-respuesta-asíncrona
  - pasarela-de-mensajería
  - dispersión-recolección
---
# Solicitud-respuesta

## Resumen

Los canales de mensajería son de un solo sentido: un emisor pone un mensaje, un receptor lo saca. La solicitud-respuesta construye una conversación de dos sentidos encima de ellos. El solicitante envía un mensaje de solicitud por un canal de solicitudes y escucha en un canal de respuestas; el respondedor procesa la solicitud y envía de vuelta un mensaje de respuesta. Dos patrones compañeros la hacen funcionar a escala: una [Dirección de retorno](../dirección-de-retorno/) dice a dónde enviar la respuesta, y un [Identificador de correlación](../identificador-de-correlación/) dice a qué solicitud contesta la respuesta.

## También conocido como

Request-Response, el patrón general de intercambio de mensajes de [solicitud-respuesta](https://en.wikipedia.org/wiki/Request%E2%80%93response). Cuando la solicitud es un comando y el solicitante espera el resultado, a menudo se le llama RPC por mensajería (Messaging RPC).

## Intención

Cuando una aplicación envía un mensaje, permitirle recibir una respuesta del receptor, sin renunciar a la confiabilidad y el desacoplamiento de la mensajería.

## Problema

Tu servicio de pago le pide a un servicio de precios una cotización final: precios base, promociones, impuestos y envío de un carrito. El servicio de precios se ejecuta detrás de un broker de mensajes porque las cotizaciones son costosas de calcular y el tráfico llega en ráfagas; las solicitudes se encolan en el pico y se vacían cuando se libera capacidad. Enviar el carrito como un [Mensaje de comando](../mensaje-de-comando/) es fácil. Recibir la cotización de vuelta no lo es.

Un canal de mensajes no tiene camino de regreso. El servicio de precios no tiene conexión de vuelta con quien llama, solo una cola de la que lee. Varias instancias de pago envían solicitudes al mismo tiempo, así que, aunque precios publique sus respuestas en algún lugar, cada instancia necesita recibir solo sus propias respuestas, y necesita emparejar cada respuesta con el cliente correcto que está esperando. Mientras tanto, algunas cotizaciones nunca regresarán: precios puede caerse, la solicitud puede expirar o la respuesta puede llegar mucho después de que el cliente se rindió.

Podrías cambiar a una llamada HTTP síncrona, pero entonces pierdes el búfer de la cola, sus garantías de entrega y la capacidad de que precios escale como [Consumidores en competencia](../consumidores-en-competencia/). Quieres la respuesta y la mensajería.

## Contexto y fuerzas

- **Los canales son de un solo sentido.** Un mensaje no tiene un camino inherente de regreso a su emisor.
- **Muchos solicitantes, muchos respondedores.** Las respuestas deben llegar a la instancia solicitante correcta y, dentro de ella, a quien llamó y está esperando.
- **Quien llama quiere una respuesta.** Algunos se bloquean hasta que llega; otros continúan y manejan la respuesta como un callback.
- **Las respuestas pueden llegar tarde o nunca.** Sin una fecha límite, un solicitante fuga memoria e hilos esperando respuestas que no llegarán.
- **Las fallas también deben viajar de vuelta.** "El carrito contiene un SKU desconocido" es una respuesta que el solicitante necesita, no algo para enterrar en una cola de mensajes muertos.
- **Las llamadas síncronas son más simples.** Cada pieza de maquinaria aquí debe ganarse su lugar frente a una simple solicitud HTTP.

## Solución

Usa un par de canales: uno para las solicitudes y otro para las respuestas. El solicitante envía un mensaje de solicitud y luego espera un mensaje de respuesta en el canal de respuestas. El respondedor recibe la solicitud, hace el trabajo y envía la respuesta.

Hohpe y Woolf describen la solicitud como, típicamente, un mensaje de comando y la respuesta como, típicamente, un mensaje de documento que lleva el resultado, o un error. También describen variantes comunes:

- **RPC por mensajería**: la solicitud invoca una operación, y la respuesta lleva su valor de retorno o su falla.
- **Consulta por mensajería**: la solicitud pide datos, y la respuesta es un documento que los contiene.
- **Notificar y confirmar**: la solicitud es una notificación, y la respuesta solo confirma la recepción.

El solicitante puede consumir las respuestas de dos formas. Un solicitante síncrono bloquea un hilo hasta que llega la respuesta, lo que es simple pero retiene recursos. Un solicitante asíncrono registra un callback (o, en TypeScript, una promesa pendiente) y continúa; un consumidor separado recibe las respuestas y completa el callback correcto. La forma asíncrona escala mucho mejor y es la que encaja de forma natural con Node.js.

Los participantes son:

- **Solicitante**: envía la solicitud, la marca con una dirección de retorno y un identificador de correlación, y espera la respuesta.
- **Canal de solicitudes**: normalmente un [Canal punto a punto](../canal-punto-a-punto/) del que es dueño el respondedor.
- **Respondedor**: procesa las solicitudes y envía las respuestas a la dirección que nombra cada solicitud, a menudo mediante un [Activador de servicios](../activador-de-servicios/).
- **Canal de respuestas**: una cola de la que es dueño el solicitante, a menudo una por instancia solicitante o una cola temporal.
- **Dirección de retorno** e **identificador de correlación**: los dos encabezados que permiten que un respondedor compartido conteste correctamente a muchos solicitantes.

No confundas este patrón con la [Solicitud-respuesta asíncrona](../solicitud-respuesta-asíncrona/), la técnica HTTP en la que un servidor devuelve `202 Accepted` y una URL de estado que el cliente consulta periódicamente. Ambas desacoplan la solicitud de su respuesta, pero aquella es un protocolo sobre HTTP, mientras que la solicitud-respuesta se ejecuta por completo sobre canales de mensajería. Y a diferencia de la [Invocación de procedimiento remoto](../invocación-de-procedimiento-remoto/), el solicitante y el respondedor nunca mantienen una conexión directa entre sí.

## Estructura

```mermaid
sequenceDiagram
    participant C as Checkout (requestor)
    participant RQ as pricing.requests
    participant P as Pricing (replier)
    participant RP as checkout-7.replies
    C->>RQ: QuoteCart {cart}, replyTo=checkout-7.replies, correlationId=c1
    Note over C: pending[c1] waits with a 3 s deadline
    RQ-->>P: deliver
    P->>P: compute quote
    P->>RP: Quote {total...}, correlationId=c1
    RP-->>C: deliver
    C->>C: resolve pending[c1]
```

La instancia de pago 7 envía una solicitud de cotización por la cola de solicitudes de precios, nombrando su propia cola de respuestas y un identificador de correlación nuevo, y registra una entrada pendiente con una fecha límite. Cualquier instancia de precios toma la solicitud, calcula la cotización y la envía a la cola de respuestas que nombró la solicitud, copiando el identificador de correlación. El consumidor de respuestas de pago busca la entrada pendiente por identificador de correlación y la completa. Si la fecha límite pasa primero, la entrada se quita y quien llamó recibe un tiempo de espera agotado.

## Ejemplo

El solicitante mantiene un mapa de solicitudes pendientes indexado por identificador de correlación, cada una con su propio temporizador. Un consumidor en la cola de respuestas de la instancia las completa.

```typescript
export interface MessageHeaders {
  messageId: string;
  messageType: string;
  replyTo?: string;
  correlationId?: string;
  expiresAt?: string;
}

export interface Message<T = unknown> {
  headers: MessageHeaders;
  body: T;
}

export interface Broker {
  send(queue: string, message: Message): Promise<void>;
  consume(queue: string, handler: (message: Message) => Promise<void>): void;
}

export type Reply<T> =
  | { ok: true; result: T }
  | { ok: false; error: { code: string; message: string } };

export class RequestTimeoutError extends Error {
  constructor(public readonly correlationId: string, timeoutMs: number) {
    super(`No reply for ${correlationId} within ${timeoutMs} ms`);
    this.name = "RequestTimeoutError";
  }
}

export class RemoteError extends Error {
  constructor(public readonly code: string, message: string) {
    super(message);
    this.name = "RemoteError";
  }
}

interface Pending {
  resolve: (body: unknown) => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

export class Requestor {
  private readonly pending = new Map<string, Pending>();

  constructor(private readonly broker: Broker, private readonly replyQueue: string) {
    broker.consume(replyQueue, async (message) => this.onReply(message));
  }

  request<TReq, TRes>(queue: string, type: string, body: TReq, timeoutMs: number): Promise<TRes> {
    const correlationId = crypto.randomUUID();

    const reply = new Promise<TRes>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(correlationId);
        reject(new RequestTimeoutError(correlationId, timeoutMs));
      }, timeoutMs);
      this.pending.set(correlationId, { resolve: (b) => resolve(b as TRes), reject, timer });
    });

    const message: Message<TReq> = {
      headers: {
        messageId: correlationId,
        messageType: type,
        replyTo: this.replyQueue,
        correlationId,
        expiresAt: new Date(Date.now() + timeoutMs).toISOString(),
      },
      body,
    };
    this.broker.send(queue, message).catch((error: unknown) => {
      const entry = this.pending.get(correlationId);
      if (!entry) return;
      clearTimeout(entry.timer);
      this.pending.delete(correlationId);
      entry.reject(error instanceof Error ? error : new Error(String(error)));
    });

    return reply;
  }

  private async onReply(message: Message): Promise<void> {
    const id = message.headers.correlationId;
    const entry = id ? this.pending.get(id) : undefined;
    if (!id || !entry) return; // late or unknown reply: drop it and count it
    clearTimeout(entry.timer);
    this.pending.delete(id);
    const reply = message.body as Reply<unknown>;
    if (reply.ok) entry.resolve(reply.result);
    else entry.reject(new RemoteError(reply.error.code, reply.error.message));
  }
}
```

El respondedor es un servicio simple envuelto de forma que cada solicitud reciba exactamente una respuesta, de éxito o de falla, enviada a donde la solicitud pidió.

```typescript
export function serveRequests<TReq, TRes>(
  broker: Broker,
  queue: string,
  handle: (body: TReq) => Promise<TRes>,
): void {
  broker.consume(queue, async (request) => {
    const { replyTo, correlationId, expiresAt } = request.headers;
    if (expiresAt && Date.parse(expiresAt) < Date.now()) return; // nobody is waiting anymore

    let reply: Reply<TRes>;
    try {
      reply = { ok: true, result: await handle(request.body as TReq) };
    } catch (error) {
      const code = error instanceof RemoteError ? error.code : "internal";
      reply = { ok: false, error: { code, message: error instanceof Error ? error.message : "unknown" } };
    }

    if (!replyTo) return; // a request without a return address is fire-and-forget
    await broker.send(replyTo, {
      headers: {
        messageId: crypto.randomUUID(),
        messageType: `${request.headers.messageType}.reply`,
        ...(correlationId ? { correlationId } : {}),
      },
      body: reply,
    });
  });
}
```

Usando ambos lados para las cotizaciones de carritos:

```typescript
interface QuoteCart { cartId: string; lines: { sku: string; quantity: number }[]; postalCode: string }
interface Quote { cartId: string; subtotalCents: number; taxCents: number; shippingCents: number; totalCents: number }

declare const broker: Broker;
declare const instanceId: string;
declare function computeQuote(cart: QuoteCart): Promise<Quote>;

// Pricing service
serveRequests<QuoteCart, Quote>(broker, "pricing.requests", computeQuote);

// Checkout service: one reply queue per instance
const requestor = new Requestor(broker, `checkout.${instanceId}.replies`);

async function quoteForCheckout(cart: QuoteCart): Promise<Quote | undefined> {
  try {
    return await requestor.request<QuoteCart, Quote>("pricing.requests", "pricing.QuoteCart.v1", cart, 3_000);
  } catch (error) {
    if (error instanceof RequestTimeoutError) return undefined; // show "calculating..." and retry
    throw error;
  }
}
```

El encabezado de expiración permite que el servicio de precios se salte las solicitudes que ya nadie está esperando, lo que importa después de un atraso: sin él, precios pasaría su recuperación calculando miles de cotizaciones para clientes que ya se fueron.

## Cuándo usarlo

- Necesitas una respuesta de un servicio al que llegas mediante mensajería, por razones de búfer, nivelación de carga o confiabilidad.
- El respondedor escala como consumidores en competencia sobre una cola compartida, y quieres que los solicitantes no sepan cuántas instancias existen.
- Un orquestador, como una [Saga](../saga/) o un [Gestor de procesos](../gestor-de-procesos/), envía comandos y debe conocer el resultado de cada uno.
- Las solicitudes y las respuestas cruzan fronteras de red o de organización donde una conexión directa no es práctica, pero se comparte un broker.
- Quieres repartir una solicitud entre varios respondedores y reunir las respuestas, como en la [Dispersión-recolección](../dispersión-recolección/).

## Cuándo no usarlo

- Una llamada síncrona HTTP o gRPC con un tiempo de espera bastaría. El RPC por mensajería agrega un salto por el broker, colas de respuesta y código de correlación para una respuesta que podrías haber obtenido directamente.
- El solicitante no necesita una respuesta. Usa un [Mensaje de comando](../mensaje-de-comando/) o un [Mensaje de evento](../mensaje-de-evento/) de un solo sentido.
- La operación es de larga duración (minutos u horas). Mantener una promesa pendiente en memoria tanto tiempo es frágil; modélala como un comando más un evento posterior, o usa un [Gestor de procesos](../gestor-de-procesos/) persistido.
- Estás exponiendo trabajo de larga duración a clientes web por HTTP. La [Solicitud-respuesta asíncrona](../solicitud-respuesta-asíncrona/) con un extremo de estado les queda mejor a los navegadores.
- No puedes tolerar la latencia de dos saltos por el broker en un camino crítico.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Comunicación de dos sentidos con el búfer y las garantías de entrega de la mensajería | Más piezas móviles que una llamada directa: colas de respuesta, correlación, temporizadores |
| Los respondedores escalan de forma independiente y no saben de los solicitantes | Dos saltos por el broker agregan latencia a cada intercambio |
| El solicitante y el respondedor no necesitan conocer la ubicación de red del otro | Los tiempos de espera son ambiguos: la solicitud todavía puede procesarse después de que quien llamó se rindió |
| Los errores viajan de vuelta como respuestas, conservando la conversación | El estado pendiente vive en la memoria del solicitante y se pierde al reiniciar |
| Admite callbacks asíncronos que escalan mejor que los hilos bloqueados | Más difícil de rastrear y depurar que una pila de llamadas síncronas |

La tensión central está entre el desacoplamiento y la simplicidad. La solicitud-respuesta te da una respuesta sin atar a quien llama a la disponibilidad del respondedor en el instante de la llamada, pero reinventa, encima de la mensajería, la forma básica de una llamada remota que HTTP te da gratis. Rinde frutos cuando el broker ya se gana su lugar (nivelación de carga, confiabilidad, orquestación) y le agregas respuestas. Rara vez rinde frutos cuando la única razón del broker es hacer asíncrona una consulta síncrona.

## Notas de implementación

- **Fija siempre una fecha límite.** Cada solicitud pendiente necesita un tiempo de espera, y la solicitud debería llevar una expiración para que los respondedores se salten el trabajo abandonado.
- **Trata los tiempos de espera agotados como "desconocido", no como "fallido".** El respondedor todavía puede actuar sobre la solicitud. Haz idempotentes los comandos y deja que quien llama reintente de forma segura, o consulta el resultado más tarde.
- **Elige de forma deliberada el alcance del canal de respuestas.** Una cola temporal por instancia solicitante es la elección habitual. Una cola por solicitud es simple pero costosa con volumen; una cola de respuestas compartida por todas las instancias significa que cualquier instancia puede recibir una respuesta destinada a otra, así que necesitas un almacén compartido de solicitudes pendientes o un paso de enrutamiento delante de las instancias. La función direct reply-to de RabbitMQ evita declarar colas de respuesta por completo.
- **Responde también a las fallas.** Los errores de negocio y las fallas de validación pertenecen a la respuesta. Solo los mensajes que no pueden procesarse deberían ir a un [Canal de mensajes muertos](../canal-de-mensajes-muertos/).
- **Descarta a propósito las respuestas tardías.** Una respuesta con un identificador de correlación desconocido es normal después de un tiempo de espera agotado. Regístrala y cuéntala; un conteo creciente significa que tu tiempo de espera es demasiado corto o el respondedor demasiado lento.
- **Oculta la mecánica.** Una [Pasarela de mensajería](../pasarela-de-mensajería/) presenta el intercambio como una función `async` ordinaria, como hace `quoteForCheckout` arriba.
- **Prueba los bordes.** Simula una respuesta faltante, una respuesta duplicada, una respuesta de error y una respuesta que llega después del tiempo de espera.

## Usos conocidos

- Jakarta Messaging (antes JMS) ofrece los encabezados `JMSReplyTo` y `JMSCorrelationID`, colas temporales y un auxiliar `QueueRequestor` para la solicitud-respuesta síncrona.
- Los tutoriales de RabbitMQ incluyen un ejemplo de llamada a procedimiento remoto construido con una cola de respuestas y las propiedades de mensaje `reply_to` y `correlation_id`, y RabbitMQ ofrece una función direct reply-to con el mismo propósito.
- NATS tiene solicitud-respuesta integrada: una solicitud lleva un subject de bandeja de entrada único como su subject de respuesta.
- Azure Service Bus admite la solicitud-respuesta mediante las propiedades de mensaje `ReplyTo`, `ReplyToSessionId` y `CorrelationId`.
- Spring for Apache Kafka ofrece `ReplyingKafkaTemplate`, que agrega a los registros de Kafka encabezados de tópico de respuesta y de correlación.

## Patrones relacionados

- [Dirección de retorno](../dirección-de-retorno/): el encabezado de la solicitud que le dice al respondedor a dónde enviar la respuesta.
- [Identificador de correlación](../identificador-de-correlación/): el encabezado de la respuesta que le dice al solicitante a qué solicitud contesta.
- [Mensaje de comando](../mensaje-de-comando/): la forma habitual de la solicitud.
- [Mensaje de documento](../mensaje-de-documento/): la forma habitual de la respuesta.
- [Invocación de procedimiento remoto](../invocación-de-procedimiento-remoto/): el estilo directo y síncrono que la solicitud-respuesta emula sobre la mensajería.
- [Solicitud-respuesta asíncrona](../solicitud-respuesta-asíncrona/): la técnica de consulta periódica por HTTP con un objetivo parecido y una mecánica distinta.
- [Pasarela de mensajería](../pasarela-de-mensajería/): oculta el intercambio detrás de una simple llamada a método.
- [Dispersión-recolección](../dispersión-recolección/): envía una solicitud a muchos respondedores y agrega las respuestas.

## Referencias y lecturas adicionales

- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-and-9780321200686>
- Gregor Hohpe y Bobby Woolf, "Request-Reply", enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/RequestReply.html>
- Chris Richardson, *Microservices Patterns*, Manning, 2018, capítulo 3, sobre la solicitud/respuesta asíncrona sobre mensajería. <https://www.manning.com/books/microservices-patterns>
- RabbitMQ, tutorial "Remote procedure call (RPC)" (JavaScript). <https://www.rabbitmq.com/tutorials/tutorial-six-javascript>
- RabbitMQ, "Direct Reply-to". <https://www.rabbitmq.com/docs/direct-reply-to>
- Documentación de NATS, "Request-Reply". <https://docs.nats.io/nats-concepts/core-nats/reqreply>
- Microsoft, "Messages, payloads, and serialization", documentación de Azure Service Bus, incluidas las propiedades de enrutamiento de solicitud-respuesta. <https://learn.microsoft.com/en-us/azure/service-bus-messaging/service-bus-messages-payloads>
- Microsoft, "Asynchronous Request-Reply pattern", Azure Architecture Center. La contraparte HTTP. <https://learn.microsoft.com/en-us/azure/architecture/patterns/async-request-reply>
- Wikipedia, "Request-response". <https://en.wikipedia.org/wiki/Request%E2%80%93response>
