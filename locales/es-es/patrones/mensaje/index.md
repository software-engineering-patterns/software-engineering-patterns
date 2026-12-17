---
title: Mensaje
slug: mensaje
category: enterprise-integration
kind: pattern
summary: Empaca los datos que una aplicación envía a otra como un registro autocontenido con un encabezado que entienden el sistema de mensajería y los receptores, y un cuerpo que interpreta el receptor.
aliases:
  - Sobre
  - Message
  - Envelope
tags:
  - messaging
  - eip
  - message-construction
  - data-exchange
related:
  - mensajería
  - canal-de-mensajes
  - mensaje-de-comando
  - mensaje-de-documento
  - mensaje-de-evento
  - envoltura-de-sobre
  - identificador-de-correlación
  - indicador-de-formato
---
# Mensaje

## Resumen

Un mensaje es la unidad de datos que viaja por un sistema de mensajería: un encabezado con metadatos como un identificador, un tipo y marcas de tiempo, más un cuerpo con los datos de la aplicación. Las aplicaciones nunca empujan objetos ni llaman a las funciones de las otras a través de un canal; se ponen de acuerdo en las formas de los mensajes, convierten sus datos en mensajes y convierten los mensajes recibidos de vuelta en datos. Diseñar bien el mensaje (qué va en el encabezado, qué va en el cuerpo y cómo evoluciona) decide qué tan robusta es toda la integración.

## También conocido como

Sobre (envelope), por la estructura de encabezado y cuerpo. Los productos específicos usan sus propios términos: un record en Kafka, un evento en CloudEvents, un datagrama en los protocolos de red.

## Intención

Transferir información entre aplicaciones conectadas por un canal de mensajes empacándola en un registro discreto y que se describe a sí mismo, que el sistema de mensajería puede guardar y entregar y que el receptor puede entender sin preguntarle nada al emisor.

## Problema

El servicio de pedidos y el servicio del almacén están conectados por un canal. Quienes desarrollan el servicio de pedidos, acostumbrados a llamar funciones, empiezan serializando su objeto `Order` en memoria con `JSON.stringify` y escribiéndolo en el canal.

Funciona una semana. Luego el equipo de pedidos renombra `shipping` a `shipTo`, y el almacén falla con cada mensaje. Soporte pregunta qué mensaje creó una lista de preparación de pedidos duplicada; no hay ningún identificador que buscar. El almacén recibe un mensaje entregado dos veces y no tiene forma de saberlo. Una cancelación llega antes del pedido que cancela, y nadie puede decir qué pasó primero porque no hay marca de tiempo. Cuando un mensaje mal formado cae en el canal de mensajes muertos, nadie puede saber qué tipo de mensaje debía ser ni qué sistema lo envió.

Cada uno de estos problemas tiene la misma causa: la carga se trató como si fuera el mensaje. Un argumento de función puede apoyarse en que quien llama y quien es llamado comparten un proceso, una versión y un momento en el tiempo. Un mensaje no. Debe llevar todo lo que un receptor necesita para interpretarlo, días después, en otro código, posiblemente después de haberse guardado, reintentado y enrutado por varios intermediarios.

## Contexto y fuerzas

- **El receptor solo tiene el mensaje.** No puede preguntarle al emisor qué significaba un campo ni qué versión estaba usando.
- **La infraestructura necesita metadatos que no debería extraer del cuerpo.** El enrutamiento, la expiración, la deduplicación y el rastreo deben funcionar sin entender los datos de negocio.
- **Los mensajes sobreviven al código.** Un mensaje escrito hoy puede reproducirse desde un log el año que viene, después de que ambas aplicaciones cambiaron.
- **El tamaño importa.** Los brokers tienen límites de tamaño y puntos óptimos de rendimiento; las cargas grandes hacen lento cada salto.
- **Neutralidad de plataforma.** El emisor y el receptor pueden usar lenguajes distintos, así que el formato debe ser independiente del lenguaje.
- **La intención importa.** Los mismos datos pueden significar «haz esto», «esto pasó» o «este es el estado actual», y un receptor debe saber cuál.

## Solución

Envía los datos como mensajes hechos de dos partes:

- **Encabezado**: información *sobre* el mensaje, que usan el sistema de mensajería y el código receptor genérico. Los campos típicos son un identificador único del mensaje, un tipo y una versión del mensaje, la hora en que se creó, el tipo de contenido, un [Identificador de correlación](../identificador-de-correlación/), una [Dirección de retorno](../dirección-de-retorno/) para las respuestas y una hora de expiración.
- **Cuerpo (carga)**: los datos de la aplicación, en un formato acordado por ambos lados, normalmente JSON, Avro, Protocol Buffers o XML. El sistema de mensajería lo trata como bytes opacos.

La aplicación emisora construye los mensajes mediante un paso deliberado que mapea su modelo interno al formato de mensaje acordado, y la aplicación receptora hace lo inverso, validando en el camino. El formato del mensaje es un contrato público; el modelo interno no.

Cada mensaje también tiene una intención, y Hohpe y Woolf nombran tres tipos comunes:

- **[Mensaje de comando](../mensaje-de-comando/)**: le pide al receptor que haga algo («ShipOrder»).
- **[Mensaje de evento](../mensaje-de-evento/)**: les dice a los receptores que algo pasó («OrderPlaced»).
- **[Mensaje de documento](../mensaje-de-documento/)**: transfiere una estructura de datos y deja al receptor qué hacer con ella («CustomerProfile»).

Los participantes son:

- **Emisor**: mapea sus datos a un mensaje y lo envía.
- **Mensaje**: encabezado más cuerpo, inmutable una vez enviado.
- **Sistema de mensajería**: guarda y entrega el mensaje, leyendo solo el encabezado.
- **Receptor**: valida y mapea el mensaje de vuelta a su propio modelo.

El mensaje es el concepto general; los patrones de comando, evento y documento lo refinan por intención, y la [Envoltura de sobre](../envoltura-de-sobre/) cubre envolver el formato de un mensaje dentro del de otro para un transporte particular. Un [Evento de dominio](../evento-de-dominio/) es un concepto de modelado dentro de un contexto delimitado; cuando lo publicas a otras aplicaciones, se convierte en el cuerpo de un mensaje de evento.

## Estructura

```mermaid
classDiagram
    class Message~T~ {
        +MessageHeaders headers
        +T body
    }
    class MessageHeaders {
        +string messageId
        +string type
        +number version
        +string occurredAt
        +string source
        +string contentType
        +string correlationId
        +string causationId
        +string replyTo
        +string expiresAt
    }
    Message *-- MessageHeaders
    Message <|-- CommandMessage
    Message <|-- EventMessage
    Message <|-- DocumentMessage
```

Cada mensaje tiene la misma forma de encabezado, así que el código genérico (deduplicación, registro, rastreo, expiración, enrutamiento) puede trabajar con cualquier mensaje. Solo difieren el cuerpo y el `type`. Las especializaciones de comando, evento y documento se distinguen por convenciones de nombres y de manejo, no por un formato de transmisión distinto.

## Ejemplo

Los tipos de abajo definen un sobre de mensaje usado en todo un dominio de pedidos, fábricas que construyen comandos y eventos con encabezados consistentes, la serialización hacia y desde el formato de transmisión, y una validación del lado del receptor que rechaza cualquier cosa que no entienda. La disposición del encabezado sigue el espíritu de la especificación CloudEvents sin depender de ella.

```typescript
export interface MessageHeaders {
  messageId: string;       // unique per message; receivers deduplicate on it
  type: string;            // what the body is, e.g. "sales.order-placed"
  version: number;         // body schema version
  occurredAt: string;      // ISO 8601, set by the sender
  source: string;          // sending application
  contentType: "application/json";
  correlationId: string;   // ties together all messages of one business flow
  causationId?: string;    // the message that caused this one
  replyTo?: string;        // channel for a reply, if one is expected
  expiresAt?: string;      // after this, the message is worthless
}

export interface Message<T> {
  readonly headers: Readonly<MessageHeaders>;
  readonly body: Readonly<T>;
}

type HeaderInput = Pick<MessageHeaders, "type" | "version"> &
  Partial<Pick<MessageHeaders, "correlationId" | "replyTo" | "expiresAt">>;

export function createMessage<T>(source: string, header: HeaderInput, body: T, cause?: Message<unknown>): Message<T> {
  const messageId = crypto.randomUUID();
  return Object.freeze({
    headers: Object.freeze({
      ...header,
      messageId,
      occurredAt: new Date().toISOString(),
      source,
      contentType: "application/json" as const,
      correlationId: header.correlationId ?? cause?.headers.correlationId ?? messageId,
      causationId: cause?.headers.messageId,
    }),
    body: Object.freeze(structuredClone(body)),
  });
}

// Body contracts, versioned independently of the services' internal models.
export interface OrderPlacedV2 {
  orderId: string;
  customerId: string;
  lines: { sku: string; quantity: number; unitPriceCents: number }[];
  currency: string;
}

export interface ShipOrderV1 {
  orderId: string;
  lines: { sku: string; quantity: number }[];
  shipTo: { name: string; line1: string; postalCode: string; country: string };
}
```

La serialización mantiene separados los encabezados y el cuerpo en la transmisión, que es como la mayoría de los brokers los transportan (propiedades y encabezados de AMQP, encabezados de los records de Kafka, encabezados HTTP). La deserialización trata los bytes como entrada no confiable:

```typescript
export interface WireMessage {
  headers: Record<string, string>;
  payload: Buffer;
}

export function toWire<T>(message: Message<T>): WireMessage {
  const headers: Record<string, string> = {};
  for (const [key, value] of Object.entries(message.headers)) {
    if (value !== undefined) headers[key] = String(value);
  }
  return { headers, payload: Buffer.from(JSON.stringify(message.body), "utf8") };
}

export class InvalidMessageError extends Error {
  constructor(message: string, public readonly wire: WireMessage) {
    super(message);
    this.name = "InvalidMessageError";
  }
}

type BodyParser<T> = (raw: unknown) => T;

export function fromWire<T>(wire: WireMessage, expectedType: string, parsers: Record<number, BodyParser<T>>): Message<T> {
  const h = wire.headers;
  if (!h.messageId || !h.type || !h.version || !h.occurredAt || !h.source || !h.correlationId) {
    throw new InvalidMessageError("missing required header", wire);
  }
  if (h.type !== expectedType) throw new InvalidMessageError(`expected ${expectedType}, got ${h.type}`, wire);
  if (h.expiresAt && Date.parse(h.expiresAt) < Date.now()) throw new InvalidMessageError("message expired", wire);

  const parse = parsers[Number(h.version)];
  if (!parse) throw new InvalidMessageError(`unsupported version ${h.version} of ${h.type}`, wire);

  return {
    headers: {
      messageId: h.messageId,
      type: h.type,
      version: Number(h.version),
      occurredAt: h.occurredAt,
      source: h.source,
      contentType: "application/json",
      correlationId: h.correlationId,
      causationId: h.causationId,
      replyTo: h.replyTo,
      expiresAt: h.expiresAt,
    },
    body: parse(JSON.parse(wire.payload.toString("utf8"))),
  };
}
```

Un receptor que acepta tanto la versión actual como la anterior de un mensaje actualiza los cuerpos viejos al entrar, así que el resto de su código ve una sola forma:

```typescript
interface OrderPlacedV1 { orderId: string; customerId: string; skus: string[]; totalCents: number }

const asRecord = (raw: unknown): Record<string, unknown> => {
  if (typeof raw !== "object" || raw === null) throw new TypeError("body is not an object");
  return raw as Record<string, unknown>;
};

const orderPlacedParsers: Record<number, BodyParser<OrderPlacedV2>> = {
  1: (raw) => {
    const v1 = asRecord(raw) as unknown as OrderPlacedV1;
    // V1 had no per-line quantities or prices; treat each SKU as one unit at an unknown price.
    return { orderId: v1.orderId, customerId: v1.customerId, currency: "USD",
      lines: v1.skus.map((sku) => ({ sku, quantity: 1, unitPriceCents: 0 })) };
  },
  2: (raw) => asRecord(raw) as unknown as OrderPlacedV2,
};

// Sender: the order service publishes an event, and the warehouse command it causes.
const placed = createMessage<OrderPlacedV2>("order-service", { type: "sales.order-placed", version: 2 }, {
  orderId: "8812", customerId: "c-1042", currency: "USD",
  lines: [{ sku: "KETTLE-1", quantity: 2, unitPriceCents: 4_499 }],
});
const ship = createMessage<ShipOrderV1>("order-service", {
  type: "warehouse.ship-order", version: 1,
  expiresAt: new Date(Date.now() + 24 * 3_600_000).toISOString(),
}, {
  orderId: "8812", lines: [{ sku: "KETTLE-1", quantity: 2 }],
  shipTo: { name: "R. Alvarez", line1: "12 Elm St", postalCode: "02139", country: "US" },
}, placed);

// Receiver: billing reads the event from the wire.
const received = fromWire(toWire(placed), "sales.order-placed", orderPlacedParsers);
console.info(received.headers.messageId, received.body.lines.length);
console.info(ship.headers.correlationId === placed.headers.correlationId); // true: same business flow
```

Los analizadores del ejemplo solo verifican que el cuerpo sea un objeto; un receptor de producción valida cada campo, normalmente con una biblioteca de esquemas o con código generado. Lo que importa es la estructura: un encabezado estable que cualquier infraestructura puede leer, un cuerpo versionado que solo el receptor interpreta y una frontera explícita donde los bytes no confiables se convierten en datos confiables.

## Cuándo usarlo

- Cada vez que usas [Mensajería](../mensajería/). La pregunta no es si usar mensajes, sino cómo diseñarlos.
- La infraestructura (enrutadores, deduplicadores, rastreadores, verificaciones de expiración) debe manejar los mensajes sin entender sus cuerpos.
- Los mensajes pueden guardarse, reproducirse o leerse mucho después de haberse enviado, así que deben describirse a sí mismos.
- Varios equipos, lenguajes o versiones deben ponerse de acuerdo en lo que fluye por un canal.
- Necesitas rastrear un flujo de negocio a través de muchos mensajes y servicios.

## Cuándo no usarlo

- Los datos son demasiado grandes para viajar cómodamente por el sistema de mensajería (imágenes, documentos, extracciones grandes). Guárdalos en otro lado y envía una referencia con un [Comprobante de reclamo](../comprobante-de-reclamo/).
- Una secuencia de datos realmente forma una sola unidad, como un documento de varias partes. Usa una [Secuencia de mensajes](../secuencia-de-mensajes/) en lugar de inventar una división improvisada en el cuerpo.
- No uses un diseño de encabezado completo y genérico dentro de un solo proceso donde los componentes ya comparten tipos y memoria. Basta con una llamada a función simple o un objeto de evento en memoria.
- No uses el mensaje como un objeto remoto: los mensajes llevan datos, no comportamiento ni referencias de vuelta a la memoria del emisor.
- No serialices directamente los objetos internos del dominio como cuerpos de mensaje. Mapéalos a un contrato explícito, o tu refactorización interna se convierte en un cambio incompatible para cada receptor.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Autocontenido: el receptor no necesita nada más que el mensaje | Los metadatos agregan bytes y esfuerzo de diseño a cada mensaje |
| La infraestructura genérica funciona solo con los encabezados | Las convenciones de encabezado deben acordarse y hacerse cumplir entre equipos |
| Los contratos explícitos desacoplan los modelos internos de la transmisión | Código de mapeo en ambos lados de cada canal |
| Los cuerpos versionados permiten despliegues independientes | Admitir versiones viejas acumula código de actualización |
| Los identificadores permiten la deduplicación, el rastreo y la auditoría | Los mensajes más grandes o más ricos cuestan ancho de banda y almacenamiento |

La tensión central está entre la autosuficiencia y el tamaño. Cuanto más lleva un mensaje (estado completo, metadatos ricos, historial), menos depende un receptor de cualquier otra cosa, y más pesado y más acoplado al modelo del emisor se vuelve cada mensaje. Los mensajes delgados que solo llevan identificadores obligan a los receptores a llamar de vuelta para obtener los detalles, lo que reintroduce el acoplamiento temporal que la [Mensajería](../mensajería/) buscaba eliminar. La mayoría de los diseños se quedan con un encabezado consistente y compacto más un cuerpo con exactamente lo que necesitan los receptores conocidos, y lo hacen crecer de forma deliberada mediante versiones.

## Notas de implementación

- **Genera los identificadores de mensaje en el emisor.** Usa un [UUID](https://en.wikipedia.org/wiki/Universally_unique_identifier) u otra clave única, y haz que los receptores dedupliquen con él o con una clave de negocio.
- **Haz inmutables los mensajes.** Una vez enviado, un mensaje es un hecho sobre el pasado. Nunca lo edites; envía uno nuevo.
- **Versiona cada cuerpo.** Pon la versión en el encabezado, agrega campos de forma compatible y conserva analizadores para al menos la versión anterior durante los despliegues. El [Indicador de formato](../indicador-de-formato/) es el patrón para esto.
- **Propaga la correlación y la causalidad.** Copia el identificador de correlación del mensaje entrante en cada mensaje que este cause, y registra el identificador del mensaje entrante como identificador de causalidad.
- **Nombra los tipos según su intención.** `OrderPlaced` es un evento, `ShipOrder` es un comando. Mezclar la gramática confunde a todos sobre quién es dueño de la decisión.
- **Fija una expiración para los mensajes sensibles al tiempo.** Una cotización de precio o un comando de envío el mismo día pueden ser dañinos si se procesan tarde. Consulta [Expiración de mensajes](../expiración-de-mensajes/).
- **Valida en la frontera.** Analiza los bytes no confiables hacia datos tipados en un solo lugar y enruta las fallas a un canal de mensajes inválidos.
- **Considera un sobre estándar.** CloudEvents define atributos de encabezado comunes y vínculos para muchos transportes, lo que ayuda cuando muchos equipos o proveedores comparten canales.

## Usos conocidos

- La Java Message Service API define los mensajes como encabezados, propiedades y un cuerpo, con tipos de mensaje distintos para texto, bytes, mapas y objetos.
- Los mensajes de AMQP 0-9-1 llevan un conjunto de propiedades estándar (como el ID del mensaje, el ID de correlación, reply-to, el tipo de contenido y la expiración) junto con un cuerpo opaco.
- Los records de Apache Kafka llevan una clave, un valor, una marca de tiempo y encabezados opcionales.
- La especificación CloudEvents, un proyecto de la Cloud Native Computing Foundation, estandariza los metadatos de los eventos como `id`, `source`, `type` y `time` entre transportes.
- El correo electrónico sigue la misma estructura: encabezados para el enrutamiento y los metadatos, un cuerpo para el contenido, como lo especifica el Internet Message Format.

## Patrones relacionados

- [Mensajería](../mensajería/): el estilo de integración en el que los mensajes son la unidad de intercambio.
- [Canal de mensajes](../canal-de-mensajes/): la tubería por la que viajan los mensajes.
- [Mensaje de comando](../mensaje-de-comando/): un mensaje que le pide al receptor que actúe.
- [Mensaje de evento](../mensaje-de-evento/): un mensaje que anuncia algo que pasó.
- [Mensaje de documento](../mensaje-de-documento/): un mensaje que transfiere datos y deja la decisión al receptor.
- [Envoltura de sobre](../envoltura-de-sobre/): envuelve un mensaje dentro de otro formato para transportarlo por un sistema particular.
- [Identificador de correlación](../identificador-de-correlación/): un encabezado que vincula mensajes relacionados, como una solicitud y su respuesta.
- [Indicador de formato](../indicador-de-formato/): un encabezado o un campo que le dice al receptor qué versión del formato está leyendo.

## Referencias y lecturas adicionales

- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe y Bobby Woolf, «Message», sitio web de Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/Message.html>
- Gregor Hohpe y Bobby Woolf, «Introduction to Message Construction», sitio web de Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageConstructionIntro.html>
- Especificación CloudEvents, Cloud Native Computing Foundation. <https://github.com/cloudevents/spec/blob/main/cloudevents/spec.md>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017. El capítulo sobre la codificación y la evolución cubre la evolución de esquemas para los datos en los mensajes. <https://dataintensive.net/>
- Martin Fowler, «What do you mean by 'Event-Driven'?», martinfowler.com, 2017. <https://martinfowler.com/articles/201701-event-driven.html>
- P. Resnick (editor), «Internet Message Format», RFC 5322, 2008. <https://www.rfc-editor.org/rfc/rfc5322>
- Documentación de RabbitMQ, «AMQP 0-9-1 Model Explained». <https://www.rabbitmq.com/tutorials/amqp-concepts>
- Wikipedia, «Message passing». <https://en.wikipedia.org/wiki/Message_passing>
