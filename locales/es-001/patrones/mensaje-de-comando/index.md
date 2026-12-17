---
title: Mensaje de comando
slug: mensaje-de-comando
category: enterprise-integration
kind: pattern
summary: Un mensaje que le pide a un receptor específico que realice una acción, y que lleva el nombre de la operación y sus argumentos.
aliases:
  - Command Message
tags:
  - messaging
  - integration
  - asynchronous
  - distributed-systems
related:
  - mensaje
  - mensaje-de-documento
  - mensaje-de-evento
  - solicitud-respuesta
  - comando
  - canal-punto-a-punto
  - receptor-idempotente
  - activador-de-servicios
---
# Mensaje de comando

## Resumen

Un mensaje de comando es un [Mensaje](../mensaje/) cuyo propósito es hacer que otra aplicación haga algo. Nombra una operación, como "apartar inventario" o "emitir reembolso", y lleva los argumentos que esa operación necesita. Viaja por un canal de mensajería en lugar de una llamada directa, así que el emisor puede delegar el trabajo de forma confiable aunque el receptor esté ocupado o desconectado.

## Intención

Invocar un procedimiento en otra aplicación de forma confiable y asíncrona, convirtiendo la llamada en un mensaje que un sistema de mensajería puede guardar, entregar y reintentar.

## Problema

Tu servicio de pedidos necesita que el servicio de inventario aparte inventario cuando un cliente paga. El enfoque obvio es una llamada HTTP síncrona: `POST /reservations`. Eso funciona hasta que el servicio de inventario se está desplegando, está sobrecargado o es brevemente inalcanzable. Entonces el pago falla, o se cuelga, o (peor) agota su tiempo de espera después de que el servicio de inventario sí hizo la reserva, y nadie sabe si intentar de nuevo.

Podrías agregar reintentos y tiempos de espera alrededor de la llamada HTTP, y deberías hacerlo si la conservas. Pero el problema de fondo es que el servicio de pedidos solo necesita que la reserva ocurra tarde o temprano y de forma confiable. No necesita que el servicio de inventario esté arriba en el mismo momento. Una [llamada a procedimiento remoto](https://en.wikipedia.org/wiki/Remote_procedure_call) acopla los dos servicios en el tiempo: ambos deben estar en ejecución, ser alcanzables y ser rápidos para que la solicitud tenga éxito.

La mensajería elimina ese acoplamiento temporal, pero un canal de mensajes crudo solo mueve bytes. Si pones "algunos datos sobre el pedido 1042" en una cola, el receptor tiene que adivinar qué quieres que haga con ellos. Necesitas una forma de decir "por favor haz esta cosa específica" mediante un canal que no requiera que el receptor esté escuchando en este momento.

## Contexto y fuerzas

- **El acoplamiento temporal es costoso.** Las llamadas síncronas fallan cada vez que quien es llamado no está disponible, y la disponibilidad se multiplica: dos servicios al 99.9 por ciento te dan juntos menos del 99.9 por ciento.
- **Parte del trabajo debe ocurrir, en efecto, exactamente una vez.** Apartar inventario dos veces o cobrarle dos veces a una tarjeta es un error de negocio real, y sin embargo los sistemas de mensajería normalmente entregan al menos una vez.
- **El emisor sabe lo que quiere.** A diferencia de un evento, un comando expresa la intención desde el punto de vista del emisor, y el emisor asume la responsabilidad de esa solicitud.
- **El receptor es dueño de la decisión.** El servicio de inventario todavía puede rechazar una reserva (sin inventario, almacén desconocido). Un comando es una solicitud, no una garantía.
- **A menudo se necesitan resultados.** Muchos comandos necesitan una respuesta tarde o temprano, lo que trae consigo canales de respuesta y correlación.
- **Los comandos se vuelven obsoletos.** Un comando de "apartar inventario para el pago" que se queda seis horas en una cola puede ser peor que inútil para cuando se ejecuta.

## Solución

Empaca la solicitud como un mensaje cuyo cuerpo (o un encabezado) nombra la operación y cuyo cuerpo lleva los argumentos. Envíalo por un [Canal punto a punto](../canal-punto-a-punto/), para que exactamente un consumidor procese cada comando. La aplicación receptora lee el mensaje, despacha según el nombre de la operación al manejador correcto y realiza el trabajo.

En *Enterprise Integration Patterns*, Gregor Hohpe y Bobby Woolf describen el mensaje de comando como la contraparte en mensajería de una llamada a procedimiento, y señalan que los sistemas de mensajería no tienen ningún tipo de mensaje especial de "comando": un mensaje de comando es un mensaje ordinario cuyo contenido resulta ser un comando. La distinción vive en tu diseño y en tus nombres, no en el broker. Un mensaje de solicitud SOAP es un ejemplo clásico.

Los participantes son:

- **Emisor**: la aplicación que quiere que se realice la acción. Construye el comando y lo pone en el canal.
- **Mensaje de comando**: lleva un tipo (el nombre de la operación, idealmente versionado), un identificador de mensaje único, los argumentos y metadatos opcionales como una hora de expiración y una [Dirección de retorno](../dirección-de-retorno/).
- **Canal de comandos**: normalmente una cola punto a punto de la que es dueño el receptor. Varias instancias del receptor pueden compartirla como [Consumidores en competencia](../consumidores-en-competencia/).
- **Receptor**: la aplicación dueña de la operación. A menudo un [Activador de servicios](../activador-de-servicios/) tiende un puente entre el mensaje y un método de servicio ordinario.

Tres tipos de mensaje comparten el catálogo de EIP, y ayuda distinguirlos por lo que espera el emisor:

- Un mensaje de comando dice "haz esto" y está dirigido a un solo dueño.
- Un [Mensaje de documento](../mensaje-de-documento/) dice "aquí hay unos datos" y deja su uso al receptor.
- Un [Mensaje de evento](../mensaje-de-evento/) dice "esto pasó" y no le importa quién reacciona, si es que alguien lo hace.

La misma idea a nivel de objetos es el patrón [Comando](../comando/) de la Banda de los Cuatro, que convierte una solicitud en un objeto. Un mensaje de comando es ese objeto serializado y enviado a través de una frontera de proceso.

## Estructura

```mermaid
sequenceDiagram
    participant O as Order service (sender)
    participant Q as inventory.commands queue
    participant I as Inventory service (receiver)
    O->>Q: ReserveStock {orderId, lines} + messageId, type, expiresAt
    Note over O: Checkout continues; no waiting on inventory
    Q-->>I: deliver (at least once)
    I->>I: check expiry, deduplicate by messageId
    I->>I: dispatch on type to ReserveStock handler
    I-->>Q: acknowledge
```

El servicio de pedidos pone un comando `ReserveStock` en la cola de comandos del servicio de inventario y sigue adelante. El broker conserva el mensaje hasta que una instancia de inventario lo toma. El receptor revisa que el comando no haya expirado, lo salta si ya procesó el mismo identificador de mensaje, despacha según el tipo de mensaje, ejecuta el manejador y solo entonces confirma el mensaje. Si el receptor se cae a la mitad, el broker vuelve a entregar.

## Ejemplo

El emisor y el receptor comparten un pequeño conjunto de definiciones de comandos tipadas. El cliente del broker se declara como una interfaz, porque el patrón es el mismo ya sea que el canal sea RabbitMQ, Azure Service Bus, Amazon SQS o una cola JMS.

```typescript
export interface MessageHeaders {
  messageId: string;
  messageType: string; // operation name, versioned
  sentAt: string;      // ISO 8601
  replyTo?: string;
  correlationId?: string;
  expiresAt?: string;
}

export interface Message<TBody = unknown> {
  headers: MessageHeaders;
  body: TBody;
}

export interface MessageProducer {
  send(channel: string, message: Message): Promise<void>;
}

export interface MessageConsumer {
  subscribe(channel: string, handler: (message: Message) => Promise<void>): void;
}

// Commands are named in the imperative and addressed to one owner.
export interface ReserveStock {
  orderId: string;
  warehouseId: string;
  lines: { sku: string; quantity: number }[];
}

export interface ReleaseStock {
  orderId: string;
  reason: "order-canceled" | "payment-failed";
}

export type InventoryCommand =
  | { type: "inventory.ReserveStock.v1"; body: ReserveStock }
  | { type: "inventory.ReleaseStock.v1"; body: ReleaseStock };

type CommandType = InventoryCommand["type"];
type BodyOf<T extends CommandType> = Extract<InventoryCommand, { type: T }>["body"];

const COMMAND_TYPES: ReadonlySet<string> = new Set<CommandType>([
  "inventory.ReserveStock.v1",
  "inventory.ReleaseStock.v1",
]);

function isCommandType(type: string): type is CommandType {
  return COMMAND_TYPES.has(type);
}

export const INVENTORY_COMMANDS = "inventory.commands";
```

El lado emisor envuelve el canal en un pequeño cliente tipado para que quienes llaman no puedan enviar un comando mal escrito.

```typescript
export class InventoryCommandSender {
  constructor(private readonly producer: MessageProducer) {}

  async send(
    command: InventoryCommand,
    options: { replyTo?: string; ttlMs?: number } = {},
  ): Promise<string> {
    const now = new Date();
    const messageId = crypto.randomUUID();
    await this.producer.send(INVENTORY_COMMANDS, {
      headers: {
        messageId,
        messageType: command.type,
        sentAt: now.toISOString(),
        ...(options.replyTo ? { replyTo: options.replyTo } : {}),
        ...(options.ttlMs
          ? { expiresAt: new Date(now.getTime() + options.ttlMs).toISOString() }
          : {}),
      },
      body: command.body,
    });
    return messageId;
  }
}
```

El receptor despacha según el tipo de mensaje. Descarta los comandos expirados, enruta los tipos desconocidos a un canal de mensajes inválidos en lugar de caerse e ignora los duplicados.

```typescript
type HandlerMap = {
  [T in CommandType]: (body: BodyOf<T>, headers: MessageHeaders) => Promise<void>;
};

export interface ProcessedMessageStore {
  has(messageId: string): Promise<boolean>;
  add(messageId: string): Promise<void>;
}

export class InventoryCommandProcessor {
  constructor(
    private readonly handlers: HandlerMap,
    private readonly processed: ProcessedMessageStore,
    private readonly producer: MessageProducer,
    private readonly now: () => number = Date.now,
  ) {}

  async onMessage(message: Message): Promise<void> {
    const { headers } = message;

    if (headers.expiresAt && Date.parse(headers.expiresAt) < this.now()) {
      return; // stale command: acknowledge and drop
    }
    if (!isCommandType(headers.messageType)) {
      await this.producer.send("inventory.invalid", message);
      return;
    }
    if (await this.processed.has(headers.messageId)) {
      return; // redelivery of a command we already handled
    }

    // Validate message.body against the command's schema before this cast in production.
    const handler = this.handlers[headers.messageType] as (
      body: unknown,
      headers: MessageHeaders,
    ) => Promise<void>;
    await handler(message.body, headers);
    await this.processed.add(headers.messageId);
  }
}
```

Conectándolo todo en cada servicio:

```typescript
interface StockLedger {
  reserve(orderId: string, warehouseId: string, lines: ReserveStock["lines"]): Promise<void>;
  release(orderId: string): Promise<void>;
}

declare const broker: MessageProducer & MessageConsumer;
declare const processedStore: ProcessedMessageStore;
declare const stock: StockLedger;

// Inventory service: one owner for these commands.
const processor = new InventoryCommandProcessor(
  {
    "inventory.ReserveStock.v1": (cmd) => stock.reserve(cmd.orderId, cmd.warehouseId, cmd.lines),
    "inventory.ReleaseStock.v1": (cmd) => stock.release(cmd.orderId),
  },
  processedStore,
  broker,
);
broker.subscribe(INVENTORY_COMMANDS, (message) => processor.onMessage(message));

// Order service: ask for a reservation and keep going.
const inventory = new InventoryCommandSender(broker);
await inventory.send(
  {
    type: "inventory.ReserveStock.v1",
    body: { orderId: "ord-1042", warehouseId: "wh-east", lines: [{ sku: "KB-201", quantity: 2 }] },
  },
  { replyTo: "orders.inventory-replies", ttlMs: 15 * 60_000 },
);
```

Dos detalles importan. La secuencia de `has` y luego `add` no es atómica: en producción, registra el identificador del mensaje en la misma transacción de base de datos que el cambio de inventario, que es el patrón [Receptor idempotente](../receptor-idempotente/). Y el canal de respuesta es opcional: si el servicio de pedidos necesita saber si la reserva tuvo éxito, proporciona una dirección de retorno y el servicio de inventario contesta con una respuesta, como se describe en [Solicitud-respuesta](../solicitud-respuesta/).

## Cuándo usarlo

- Un servicio necesita que otro servicio realice una acción de la que es dueño, y la acción puede completarse después de que el emisor siga adelante.
- El receptor puede estar no disponible o lento a veces, y quieres que el trabajo se encole en lugar de fallar.
- Quieres nivelar la carga: una ráfaga de tráfico de pagos se convierte en una cola que el servicio de inventario vacía a su propio ritmo.
- El trabajo es costoso o de larga duración (generación de reportes, transcodificación de video, correo masivo) y no debería mantener abierta una conexión HTTP.
- Estás orquestando un proceso de varios pasos, como un orquestador de [Saga](../saga/) que les dice a los participantes qué hacer después.

## Cuándo no usarlo

- Quien llama necesita la respuesta ya para continuar una interacción con la persona usuaria, y la operación es rápida. Una llamada directa y síncrona con un tiempo de espera es más simple y más fácil de depurar.
- Quieres decirle al mundo que algo pasó y dejar que otros decidan qué hacer. Eso es un [Mensaje de evento](../mensaje-de-evento/); disfrazarlo de comando acopla al emisor con cada uno que reacciona.
- Solo necesitas entregar datos, y el receptor decide cómo usarlos. Envía un [Mensaje de documento](../mensaje-de-documento/).
- La operación no puede hacerse idempotente y no puedes deduplicar, pero el broker entrega al menos una vez. Arregla eso primero, o le cobrarás dos veces a alguien.
- Muchos receptores deberían actuar sobre la misma solicitud. Los comandos tienen un dueño; repartir un comando a varios manejadores normalmente indica que en realidad es un evento.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Elimina el acoplamiento temporal: el receptor no necesita estar arriba cuando se envía el comando | El emisor ya no sabe de inmediato si la acción tuvo éxito |
| El broker guarda y vuelve a entregar, así que las fallas transitorias no pierden trabajo | La entrega al menos una vez obliga a tener manejadores idempotentes o deduplicación |
| Las colas absorben las ráfagas y permiten que los receptores escalen como consumidores en competencia | Agrega un broker que operar, monitorear y asegurar |
| Las operaciones explícitas y tipadas dejan claro el contrato entre servicios | El emisor y el receptor comparten un vocabulario de comandos, una forma de acoplamiento |
| Encaja de forma natural con la orquestación y el trabajo de larga duración | Más difícil de depurar que una traza de pila de una llamada directa |

La tensión central está entre la confiabilidad y la inmediatez. Un mensaje de comando cambia una respuesta instantánea por la garantía de que la solicitud se procesará tarde o temprano, incluso a través de caídas. Es un buen intercambio cuando el negocio puede tolerar "reserva pendiente" por unos segundos, y uno malo cuando una persona usuaria está mirando un indicador de carga esperando un sí o un no. Decide por operación, no por sistema: muchos equipos usan llamadas síncronas para las consultas y mensajes de comando para los cambios de estado que importan.

## Notas de implementación

- **Nombra los comandos en imperativo.** `ReserveStock`, `IssueRefund`, `SendInvoice`. Los nombres en pasado (`StockReserved`) pertenecen a los eventos, y mezclarlos confunde a todos.
- **Versiona el tipo.** Pon una versión en el tipo de mensaje o en un encabezado de [Indicador de formato](../indicador-de-formato/), para que los receptores puedan admitir las formas vieja y nueva durante un despliegue.
- **Fija una expiración.** Los comandos ligados a una acción de la persona usuaria pierden valor rápido. Un encabezado de [Expiración de mensajes](../expiración-de-mensajes/) permite que el broker o el receptor los descarten.
- **Trata el rechazo como un resultado normal.** "Sin inventario" es un resultado de negocio, no una excepción. Envíalo como una respuesta o un evento; no dejes que haga rebotar el mensaje a la cola de mensajes muertos para siempre.
- **Enruta los mensajes venenosos.** Un comando que falla repetidamente debería caer en un [Canal de mensajes muertos](../canal-de-mensajes-muertos/) después de un número acotado de intentos, con suficientes encabezados para diagnosticarlo.
- **Publica de forma confiable.** Si el emisor cambia su propia base de datos y envía un comando, usa una [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/) para que ambos no puedan divergir.
- **Prueba el manejador sin el broker.** Como el procesador recibe un `Message` simple, las pruebas unitarias pueden alimentarlo directamente con mensajes, incluidos duplicados y expirados.

## Usos conocidos

- NServiceBus distingue los comandos de los eventos en su API: los comandos se envían a un extremo lógico, los eventos se publican a los suscriptores, y por defecto el framework rechaza un intento de publicar un comando o de enviar un evento.
- MassTransit ofrece operaciones separadas `Send` (a una cola específica) y `Publish` (a los suscriptores) por la misma razón.
- Jakarta Messaging (antes JMS) no tiene un tipo de comando propio; los mensajes de comando son mensajes ordinarios en una cola, a menudo con un `JMSType` o una propiedad personalizada que nombra la operación.
- Los mensajes de solicitud SOAP sobre JMS y SOAP sobre HTTP son mensajes de comando: el cuerpo nombra una operación y sus parámetros.
- Los frameworks de sagas como Eventuate Tram envían mensajes de comando desde los orquestadores a los servicios participantes y reciben las respuestas en un canal de respuesta.

## Patrones relacionados

- [Mensaje](../mensaje/): el patrón general; un mensaje de comando es una de sus intenciones.
- [Mensaje de documento](../mensaje-de-documento/): lleva datos para que el receptor los use como mejor le parezca, sin ninguna acción solicitada.
- [Mensaje de evento](../mensaje-de-evento/): anuncia un hecho a cualquier suscriptor interesado; el emisor no solicita nada.
- [Comando](../comando/): el patrón de objetos dentro del proceso que un mensaje de comando serializa a través de una red.
- [Solicitud-respuesta](../solicitud-respuesta/): combina un comando con una respuesta cuando el emisor necesita un resultado.
- [Canal punto a punto](../canal-punto-a-punto/): el canal habitual para los comandos, para que un receptor realice la acción.
- [Receptor idempotente](../receptor-idempotente/): hace seguros los comandos reentregados.
- [Activador de servicios](../activador-de-servicios/): conecta un comando entrante con un método de servicio ordinario.

## Referencias y lecturas adicionales

- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. La fuente del patrón. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-and-9780321200686>
- Gregor Hohpe y Bobby Woolf, "Command Message", enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/CommandMessage.html>
- Gregor Hohpe, "Message Construction" (introducción a los mensajes de comando, de documento y de evento), enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageConstructionIntro.html>
- Chris Richardson, *Microservices Patterns*, Manning, 2018, capítulos 3 y 4 sobre la mensajería y las sagas. <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, "Pattern: Messaging", microservices.io. <https://microservices.io/patterns/communication-style/messaging.html>
- Martin Fowler, "What do you mean by 'Event-Driven'?", martinfowler.com, 2017. Útil para separar los comandos de las notificaciones de eventos. <https://martinfowler.com/articles/201701-event-driven.html>
- Microsoft, "Asynchronous messaging options", Azure Architecture Center. Analiza los comandos frente a los eventos en los servicios de mensajería de Azure. <https://learn.microsoft.com/en-us/azure/architecture/guide/technology-choices/messaging>
- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. El patrón Command a nivel de objetos.
- Wikipedia, "Message-oriented middleware". <https://en.wikipedia.org/wiki/Message-oriented_middleware>
