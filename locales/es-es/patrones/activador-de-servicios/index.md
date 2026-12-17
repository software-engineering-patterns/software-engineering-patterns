---
title: Activador de servicios
slug: activador-de-servicios
category: enterprise-integration
kind: pattern
summary: Un extremo de mensajería delgado que recibe un mensaje, lo convierte en una llamada común a un servicio de la aplicación y devuelve cualquier resultado como respuesta.
aliases:
  - Service Activator
tags:
  - messaging
  - endpoints
  - integration
  - decoupling
related:
  - pasarela-de-mensajería
  - adaptador-de-canal
  - consumidor-dirigido-por-eventos
  - solicitud-respuesta
  - mensaje-de-comando
  - capa-de-servicio
  - canal-de-mensajes-inválidos
  - dirección-de-retorno
---
# Activador de servicios

## Resumen

Un activador de servicios conecta un canal de mensajes con un servicio de aplicación simple. Recibe un mensaje, extrae los datos, llama al servicio de la misma forma en que lo haría cualquier otro cliente y, si la llamada devuelve algo, empaqueta el resultado como un mensaje de respuesta. El servicio en sí nunca sabe que lo invocaron mediante mensajería, así que el mismo código puede atender solicitudes HTTP, trabajos por lotes, pruebas y colas.

## Intención

Permitir que una aplicación exponga un servicio a clientes de mensajería sin poner nada de código de mensajería dentro del servicio, para que el servicio pueda invocarse de forma síncrona, asíncrona o desde distintas tecnologías de mensajería.

## Problema

Tu equipo de inventario tiene un método `InventoryService.reserve(sku, quantity, orderId)` bien probado. La tienda lo llama por HTTP. Ahora el pipeline de pedidos, que se ejecuta sobre un broker de mensajes, necesita reservar existencias de forma asíncrona, y un sistema de almacén quiere enviar comandos de reserva por otra cola con un sobre un poco distinto.

El atajo tentador es hacer que `InventoryService` lea de la cola por su cuenta: suscribirse en el constructor, analizar JSON en el método, acusar recibo al final. En un mes, el servicio tiene importaciones del broker, banderas de reintento y nombres de colas de respuesta mezclados con la lógica de negocio. Las pruebas unitarias necesitan un broker falso. El camino HTTP empieza a llevar campos que solo tienen sentido para los mensajes. Y cuando llega la integración del almacén con su propio formato de mensaje, duplicas el método de negocio o le enseñas un segundo sobre.

La necesidad real es más estrecha: algo tiene que ubicarse entre el canal y el servicio, ser dueño de todas las preocupaciones de mensajería y dejar el servicio como una llamada a método común.

## Contexto y fuerzas

- **La lógica de negocio debería ser agnóstica del transporte.** Un servicio que solo funciona cuando se llama desde una cola es más difícil de probar y reutilizar.
- **La mensajería tiene sus propias preocupaciones.** La deserialización, la gestión de encabezados, el acuse de recibo, el direccionamiento de respuestas, la correlación, el enrutamiento de errores y las transacciones necesitan todos un hogar.
- **Un servicio, muchos puntos de entrada.** La misma operación puede invocarse por HTTP, por un planificador y por varios canales con formatos de mensaje distintos.
- **Servicios síncronos, quienes llaman asíncronos.** El servicio puede ser una llamada a método local y rápida; quien llama puede estar en otro continente y esperar una respuesta minutos después.
- **Los errores significan cosas distintas.** Un mensaje mal formado no es lo mismo que un rechazo de negocio, y ninguno de los dos es lo mismo que una caída transitoria de la base de datos.
- **Delgado es bueno, invisible es arriesgado.** Un activador muy genérico, basado en reflexión, ahorra código pero oculta qué mensajes llaman a qué métodos.

## Solución

Coloca un activador de servicios entre el canal y el servicio. El activador es un [Extremo de mensajes](../extremo-de-mensajes/) que hace cuatro trabajos:

1. **Recibe** un mensaje del canal, como un [Consumidor dirigido por eventos](../consumidor-dirigido-por-eventos/) o un [Consumidor por sondeo](../consumidor-por-sondeo/).
2. **Traduce** el mensaje a los parámetros del servicio, validando la estructura y los tipos.
3. **Invoca** al servicio como cualquier otro cliente, normalmente un método de un objeto de la [Capa de servicio](../capa-de-servicio/).
4. **Responde**, en las interacciones de doble sentido, envolviendo el valor de retorno en un mensaje de respuesta, enviándolo a la [Dirección de retorno](../dirección-de-retorno/) de la solicitud y copiando el [Identificador de correlación](../identificador-de-correlación/) de la solicitud.

Los participantes son:

- **Canal de solicitudes**: a donde quienes llaman envían mensajes del patrón [Mensaje de comando](../mensaje-de-comando/) o documentos.
- **Activador de servicios**: es dueño de todos los detalles de mensajería, incluidos el acuse de recibo y el enrutamiento de errores.
- **Servicio**: código de aplicación simple sin dependencias de mensajería.
- **Canal de respuestas** (opcional): a donde van los resultados, elegido por la solicitud.
- **Canal de mensajes inválidos**: a donde el activador envía los mensajes que no puede interpretar.

Un activador puede estar cableado a una operación o despachar según un tipo de mensaje o un encabezado a varias. Hohpe y Woolf señalan que puede ser de un solo sentido (disparar y olvidar) o de doble sentido ([Solicitud-respuesta](../solicitud-respuesta/)).

## Estructura

```mermaid
flowchart LR
    C[Client] -->|ReserveStock command| Q[(inventory.commands)]
    Q --> A[Service Activator]
    A -->|reserve sku, qty, orderId| S[InventoryService]
    S -->|Reservation| A
    A -->|reply + correlation id| RQ[(reply channel from message)]
    A -->|unparseable| IQ[(invalid messages)]
    H[HTTP controller] -->|same call| S
```

El cliente envía un comando al canal de solicitudes y nombra un canal de respuestas en un encabezado. El activador lo consume, valida la carga y llama a `InventoryService`. Envuelve el resultado en una respuesta, copia el ID de correlación y la envía a donde pidió la solicitud. Los mensajes mal formados van al canal de mensajes inválidos. Observa el controlador HTTP a un lado: llama exactamente al mismo método del servicio, que es todo el punto.

## Ejemplo

El servicio es TypeScript simple y no sabe nada de mensajes.

```typescript
export class InsufficientStockError extends Error {
  constructor(public readonly sku: string, public readonly available: number) {
    super(`Only ${available} units of ${sku} available`);
    this.name = "InsufficientStockError";
  }
}

export interface Reservation {
  reservationId: string;
  sku: string;
  quantity: number;
  expiresAt: string;
}

export interface InventoryService {
  reserve(sku: string, quantity: number, orderId: string): Promise<Reservation>;
}
```

El activador es dueño del análisis, el despacho, las respuestas y el enrutamiento de errores. El cliente del broker es una interfaz pequeña para que el ejemplo no esté atado a un producto.

```typescript
interface Message {
  id: string;
  headers: Record<string, string | undefined>;
  body: string;
}

interface Broker {
  consume(queue: string, handler: (m: Message) => Promise<void>): void;
  send(queue: string, message: Omit<Message, "id">): Promise<void>;
}

interface ReserveStockCommand {
  sku: string;
  quantity: number;
  orderId: string;
}

function parseReserveStock(body: string): ReserveStockCommand {
  const data: unknown = JSON.parse(body);
  if (typeof data !== "object" || data === null) throw new TypeError("Body must be an object");
  const { sku, quantity, orderId } = data as Record<string, unknown>;
  if (typeof sku !== "string" || typeof orderId !== "string") throw new TypeError("sku and orderId are required");
  if (typeof quantity !== "number" || !Number.isInteger(quantity) || quantity <= 0) {
    throw new TypeError("quantity must be a positive integer");
  }
  return { sku, quantity, orderId };
}

export class ReserveStockActivator {
  constructor(
    private readonly broker: Broker,
    private readonly inventory: InventoryService,
    private readonly invalidChannel = "inventory.invalid",
  ) {}

  start(requestQueue: string): void {
    this.broker.consume(requestQueue, (message) => this.handle(message));
  }

  private async handle(message: Message): Promise<void> {
    let command: ReserveStockCommand;
    try {
      command = parseReserveStock(message.body);
    } catch (error) {
      await this.broker.send(this.invalidChannel, {
        headers: { ...message.headers, "x-invalid-reason": String(error), "x-original-id": message.id },
        body: message.body,
      });
      return; // consumed: retrying a malformed message will never help
    }

    const replyTo = message.headers["reply-to"];
    const correlationId = message.headers["correlation-id"] ?? message.id;

    try {
      const reservation = await this.inventory.reserve(command.sku, command.quantity, command.orderId);
      if (replyTo) await this.reply(replyTo, correlationId, "StockReserved", reservation);
    } catch (error) {
      if (error instanceof InsufficientStockError) {
        // A business outcome, not a failure: tell the caller.
        if (replyTo) {
          await this.reply(replyTo, correlationId, "StockUnavailable", {
            sku: error.sku,
            available: error.available,
            orderId: command.orderId,
          });
        }
        return;
      }
      throw error; // infrastructure failure: let the broker redeliver
    }
  }

  private reply(queue: string, correlationId: string, type: string, payload: unknown): Promise<void> {
    return this.broker.send(queue, {
      headers: { "correlation-id": correlationId, "message-type": type, "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
  }
}

declare const broker: Broker;
declare const inventoryService: InventoryService;

new ReserveStockActivator(broker, inventoryService).start("inventory.commands");
```

El activador clasifica los resultados en tres cubetas. Un mensaje mal formado va al [Canal de mensajes inválidos](../canal-de-mensajes-inválidos/) y se consume, porque volver a entregarlo nunca va a ayudar. Un rechazo de negocio, existencias insuficientes, se vuelve una respuesta normal sobre la que el pipeline de pedidos puede actuar. Cualquier otra cosa se vuelve a lanzar para que el broker la vuelva a entregar y, después de suficientes intentos, la mueva a un [Canal de mensajes muertos](../canal-de-mensajes-muertos/). Como la reentrega es posible, `reserve` debería indexarse por `orderId` para que una segunda entrega devuelva la reserva existente; consulta [Receptor idempotente](../receptor-idempotente/).

Probar el servicio no necesita ningún broker. Probar el activador solo necesita un `Broker` falso y un `InventoryService` stub.

## Cuándo usarlo

- Tienes un servicio existente, a menudo en una [Capa de servicio](../capa-de-servicio/), que también debe ser alcanzable mediante mensajería.
- La misma operación se invoca desde varios transportes o formatos de mensaje y quieres una sola implementación de la lógica de negocio.
- Quieres las preocupaciones de mensajería (acuse de recibo, respuestas, correlación, canales de errores) en un solo lugar que pueda probarse.
- Tienes previsto cambiar de broker o ejecutar el servicio después en otro modelo de alojamiento, como una función serverless disparada por una cola.
- Los consumidores necesitan acceso asíncrono a un servicio que es síncrono internamente.

## Cuándo no usarlo

- La aplicación que necesitas conectar es un sistema de terceros cuyo código no puedes cambiar. Eso pide un [Adaptador de canal](../adaptador-de-canal/), que conecta la API, los archivos o la base de datos existentes de una aplicación con el sistema de mensajería.
- Tu aplicación es quien llama, enviando solicitudes hacia fuera mediante mensajería. Eso es una [Pasarela de mensajería](../pasarela-de-mensajería/), la imagen en espejo del activador.
- El manejador es pura fontanería de mensajería sin un servicio reutilizable detrás, por ejemplo, un paso de [Traductor de mensajes](../traductor-de-mensajes/) en un pipeline. Una capa de servicio separada sería pura ceremonia.
- Un activador genérico, dirigido por reflexión, permitiría que cualquier mensaje invocara cualquier método. Eso convierte la cola en una superficie de llamadas a procedimientos remotos sin contrato; prefiere los mapeos explícitos.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Mantiene el código de negocio libre de dependencias de mensajería | Una capa más por operación que escribir y mantener |
| Permite que un servicio atienda a quienes llaman por HTTP, por colas y por lotes | Es fácil difuminarlo: los activadores acumulan reglas de negocio con el tiempo |
| Centraliza el acuse de recibo, las respuestas y el enrutamiento de errores | Los activadores genéricos basados en reflexión ocultan qué mensajes llaman a qué |
| Hace que tanto el servicio como el activador sean fáciles de probar unitariamente | La firma síncrona del servicio puede fomentar mensajes conversadores y de grano fino |
| Suaviza las migraciones de broker | Los errores deben mapearse con cuidado entre excepciones y mensajes |

La tensión central está entre la delgadez y la responsabilidad. El activador debería ser tan delgado como sea posible para que el comportamiento de negocio viva en el servicio y lo compartan todos los puntos de entrada. Pero también es el único lugar que puede distinguir un mensaje mal formado de un rechazo de negocio y de una caída transitoria, y equivocarse en esa clasificación causa mensajes perdidos o una reentrega interminable. Mantén las decisiones de negocio en el servicio y las decisiones de mensajería en el activador; si te descubres escribiendo un `if` sobre el estatus del cliente dentro del activador, muévelo.

## Notas de implementación

- **Mapea los errores de forma deliberada.** Decide qué excepciones se vuelven respuestas, cuáles van al canal de mensajes inválidos y cuáles disparan la reentrega. Deja escrito ese mapeo y pruébalo.
- **Cuida las transacciones.** Si el servicio escribe en una base de datos y el activador acusa recibo del mensaje, considera un [Cliente transaccional](../cliente-transaccional/) o un servicio idempotente para que una caída entre ambos no aplique el trabajo dos veces.
- **Pasa el contexto de forma explícita.** Los IDs de correlación, los IDs de inquilino y los encabezados de traza deberían viajar de los encabezados del mensaje al servicio mediante un objeto de contexto explícito, no mediante variables globales.
- **Escala con consumidores.** Ejecutar varias instancias del activador sobre una cola te da gratis [Consumidores en competencia](../consumidores-en-competencia/), siempre que el servicio tolere la concurrencia.
- **Las plataformas serverless son activadores.** Las funciones disparadas por colas, como AWS Lambda con Amazon SQS o Azure Functions con un disparador de Service Bus, implementan la mitad de recepción; el cuerpo de tu función debería delegar igualmente en un servicio simple.
- **Mantén separado el contrato del mensaje.** Define `ReserveStockCommand` como un esquema de mensaje, distinto de los parámetros del método del servicio, para que cada uno pueda evolucionar por su cuenta.

## Usos conocidos

- La anotación `@ServiceActivator` y el elemento `<service-activator>` de Spring Integration invocan un método de un bean por cada mensaje y envían los valores de retorno no nulos al canal de salida o de respuesta.
- Apache Camel documenta el EIP Service Activator, implementado enrutando hacia un bean o un procesador.
- Los [beans dirigidos por mensajes](https://en.wikipedia.org/wiki/Message-driven_bean) de Jakarta EE (antes Java EE) reciben mensajes y normalmente delegan en beans de sesión que contienen la lógica de negocio.
- Los mapeos de fuentes de eventos de AWS Lambda para Amazon SQS y los disparadores de Service Bus de Azure Functions entregan mensajes a una función que llama al código de la aplicación.

## Patrones relacionados

- [Pasarela de mensajería](../pasarela-de-mensajería/): la imagen en espejo de salida; oculta la mensajería del código que envía solicitudes, mientras que el activador la oculta del código que las recibe.
- [Adaptador de canal](../adaptador-de-canal/): conecta con un canal una aplicación que no controlas; el activador conecta un servicio que sí controlas.
- [Consumidor dirigido por eventos](../consumidor-dirigido-por-eventos/) y [Consumidor por sondeo](../consumidor-por-sondeo/): las dos formas en que un activador puede recibir mensajes.
- [Solicitud-respuesta](../solicitud-respuesta/), [Dirección de retorno](../dirección-de-retorno/), [Identificador de correlación](../identificador-de-correlación/): las convenciones que sigue un activador de doble sentido al responder.
- [Mensaje de comando](../mensaje-de-comando/): el tipo habitual de mensaje que un activador convierte en una llamada a método.
- [Capa de servicio](../capa-de-servicio/): el destino habitual de la llamada del activador.
- [Canal de mensajes inválidos](../canal-de-mensajes-inválidos/): a donde el activador envía los mensajes que no puede entender.
- [Despachador de mensajes](../despachador-de-mensajes/): distribuye los mensajes entre varios ejecutores, que pueden ser a su vez activadores.

## Referencias y lecturas adicionales

- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. El capítulo 10, «Messaging Endpoints», presenta Service Activator. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe y Bobby Woolf, «Service Activator», enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessagingAdapter.html>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, «Service Layer». <https://martinfowler.com/eaaCatalog/serviceLayer.html>
- Documentación de referencia de Spring Integration, «Service Activator». <https://docs.spring.io/spring-integration/reference/service-activator.html>
- Documentación de Apache Camel, «Service Activator». <https://camel.apache.org/components/latest/eips/service-activator.html>
- Amazon Web Services, «Using Lambda with Amazon SQS», AWS Lambda Developer Guide. <https://docs.aws.amazon.com/lambda/latest/dg/with-sqs.html>
- Microsoft, «Azure Service Bus trigger for Azure Functions», documentación de Azure Functions. <https://learn.microsoft.com/en-us/azure/azure-functions/functions-bindings-service-bus-trigger>
- Wikipedia, «Message-driven bean». <https://en.wikipedia.org/wiki/Message-driven_bean>
