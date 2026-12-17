---
title: Almacén de mensajes
slug: almacén-de-mensajes
category: enterprise-integration
kind: pattern
summary: Captura una copia de cada mensaje, o de las partes que te importan, en un almacén central que se puede consultar, sin hacer más lento ni acoplar el flujo de mensajes en vivo.
aliases:
  - Archivo de mensajes
  - Registro de mensajes
  - Message Store
  - Message Archive
  - Message Log
tags:
  - messaging
  - system-management
  - observability
  - auditing
related:
  - escucha-de-línea
  - historial-de-mensajes
  - bus-de-control
  - fuente-de-eventos
  - canal-de-mensajes-muertos
  - entrega-garantizada
  - identificador-de-correlación
  - comprobante-de-reclamo
---
# Almacén de mensajes

## Resumen

Un almacén de mensajes guarda un registro durable y consultable de los mensajes que fluyen por una solución de integración. Los componentes (o una [Escucha de línea](../escucha-de-línea/)) envían una copia de cada mensaje a un canal separado, y un consumidor dedicado escribe esas copias en una base de datos. Así puedes responder preguntas como «¿qué pasó con el pedido 4711?» o «¿cuántos reclamos procesamos por hora el martes pasado?» sin tocar los canales en vivo ni los componentes que hay en ellos.

## También conocido como

Archivo de mensajes (Message Archive), registro de mensajes (Message Log). Los productos en la nube llaman a funciones similares almacenamiento de «archive», «capture» o «replay».

## Intención

Darles a quienes operan, auditan y analizan un lugar central para generar informes sobre el tráfico de mensajes, manteniendo el propio sistema de mensajería débilmente acoplado y transitorio. Los mensajes de un canal desaparecen una vez que se consumen; el almacén de mensajes es donde vive su memoria.

## Problema

Imagina una aseguradora que enruta los reclamos por una cadena de servicios: recepción, puntuación de fraude, dictamen y pago. Se comunican mediante colas en un [broker de mensajes](https://en.wikipedia.org/wiki/Message-oriented_middleware). Una clienta llama para decir que un reclamo que envió hace tres días nunca se pagó. La persona ingeniera de soporte abre la consola del broker y no encuentra nada, porque todas las colas están vacías. Así es como se supone que deben estar las colas: los mensajes se entregan, se confirman y desaparecen.

Así que empieza a hacer grep. Los logs de recepción muestran que el reclamo llegó. Los logs de puntuación de fraude están en otro clúster y usan otro identificador. Los logs de dictamen rotaron ayer. Dos horas después, alguien descubre que el evaluador de fraude emitió el reclamo con un código de estatus que el dictaminador ignoró en silencio.

El mismo hueco aparece en otras partes. Finanzas quiere el número de reclamos pagados por región por día. Cumplimiento quiere pruebas de exactamente qué datos se enviaron al procesador de pagos, y cuándo. Una persona arquitecta quiere saber la mediana del tiempo que pasa un reclamo entre la recepción y el pago. Ninguna de estas preguntas puede responderse desde un canal, porque los canales guardan los mensajes solo hasta que alguien los lee, y ninguna debería responderse agregando código de informes a cada servicio del camino.

## Contexto y fuerzas

- **Los canales son transitorios por diseño.** Un broker que guardara cada mensaje para siempre sería una base de datos, y una lenta. Los mensajes consumidos deberían salir del canal.
- **El acoplamiento débil oculta el panorama completo.** Cada componente conoce solo sus propias entradas y salidas. Nadie es dueño de la vista de punta a punta.
- **Los informes no deben hacer más lento el flujo principal.** Escribir de forma síncrona en una tabla de auditoría dentro de cada manejador agrega latencia y una nueva forma de fallar.
- **Los mensajes pueden ser grandes y sensibles.** Guardar las cargas completas multiplica el coste de almacenamiento y pone los [datos personales](https://en.wikipedia.org/wiki/Personal_data) en un lugar más que debes asegurar y, tarde o temprano, borrar.
- **Preguntas distintas necesitan formas distintas.** Quien audita quiere los bytes exactos. Quien analiza quiere unos cuantos campos indexados. Quien opera quiere todo lo de un identificador de correlación.
- **El almacén no debe volverse por accidente un segundo sistema de registro.** En cuanto la gente pueda consultarlo, empezará a construir funcionalidades encima.

## Solución

Envía un duplicado de cada mensaje interesante a un canal separado y haz que un solo consumidor, el almacén de mensajes, lo persista. El mensaje original sigue su camino sin tocarse. Como la copia viaja de forma asíncrona, al estilo de disparar y olvidar, escribir en el almacén no retrasa el flujo principal.

Los participantes son:

- **Canales o componentes instrumentados.** O el componente emisor publica una copia por su cuenta, o una [Escucha de línea](../escucha-de-línea/) insertada en un canal lo hace de forma transparente.
- **Canal del almacén.** Un canal dedicado que lleva las copias. Hohpe y Woolf lo tratan como parte del [Bus de control](../bus-de-control/), el lado de gestión del sistema.
- **Consumidor del almacén de mensajes.** Lee el canal del almacén, extrae lo que decidiste conservar y lo escribe en un almacenamiento durable.
- **Almacenamiento.** Una tabla relacional, una base de datos de documentos, un almacén de objetos o un log de solo anexado, elegido según cómo vayas a consultarlo.
- **Interfaz de consultas y informes.** Paneles, consultas ad hoc o una herramienta de operación que busca un mensaje por su [Identificador de correlación](../identificador-de-correlación/).

La decisión de diseño clave es qué guardar. Conservar el mensaje completo te da reproducción y detalle forense a costa del almacenamiento y la exposición de la privacidad. Conservar solo los encabezados y unas cuantas claves de negocio da informes baratos y rápidos, pero ninguna forma de reconstruir la carga. Muchos equipos guardan un sobre genérico (ID de mensaje, ID de correlación, canal, marca de tiempo, tipo de mensaje) más la carga como un blob opaco con una retención corta, y promueven un puñado de campos a columnas indexadas.

Un almacén de mensajes es distinto del [Historial de mensajes](../historial-de-mensajes/). El historial de mensajes viaja dentro del mensaje y registra por qué componentes pasó; ayuda al siguiente componente y al destinatario final. Un almacén de mensajes se ubica fuera del flujo y recuerda los mensajes después de que se fueron. Los dos se combinan bien: si cada mensaje lleva su historial, el almacén puede reconstruir el camino sin unir muchos registros.

También es distinto de la [Fuente de eventos](../fuente-de-eventos/). En la fuente de eventos, los eventos guardados son el sistema de registro y la aplicación reconstruye su estado a partir de ellos. Un almacén de mensajes es una copia secundaria y observacional; si lo borraras, el negocio seguiría funcionando.

## Estructura

```mermaid
flowchart LR
    Intake[Claim intake] --> Q1[(claims.received)]
    Q1 --> WT1{Wire Tap}
    WT1 --> Fraud[Fraud scoring]
    WT1 -. copy .-> SC[(store channel)]
    Fraud --> Q2[(claims.scored)]
    Q2 --> WT2{Wire Tap}
    WT2 --> Adj[Adjudication]
    WT2 -. copy .-> SC
    SC --> MS[Message store consumer]
    MS --> DB[(Message database)]
    DB --> Ops[Operator lookup and reports]
```

Cada escucha de línea reenvía el mensaje a su destino normal y envía una copia al canal compartido del almacén. El consumidor del almacén de mensajes es el único lector de ese canal. Escribe cada registro en la base de datos, donde quienes operan y los informes lo consultan. Nada en el camino principal espera a la base de datos.

## Ejemplo

El lado de la aplicación tiene dos mitades: un pequeño publicador que envía las copias, y el consumidor que las persiste. El cliente del broker se abstrae detrás de una interfaz para que el código siga siendo neutral respecto del proveedor.

```typescript
export interface Envelope<T = unknown> {
  messageId: string;
  correlationId: string;
  messageType: string;
  channel: string;
  sentAt: string; // ISO 8601
  headers: Record<string, string>;
  body: T;
}

export interface Publisher {
  publish(channel: string, message: Envelope): Promise<void>;
}

// A wire tap around a publisher: forward first, then copy without waiting.
export class TappedPublisher implements Publisher {
  constructor(
    private readonly inner: Publisher,
    private readonly storeChannel: string,
    private readonly onCopyError: (error: unknown) => void = () => {},
  ) {}

  async publish(channel: string, message: Envelope): Promise<void> {
    await this.inner.publish(channel, message);
    this.inner.publish(this.storeChannel, { ...message, channel }).catch(this.onCopyError);
  }
}
```

El consumidor decide qué conservar. Aquí, el almacén conserva el sobre, promueve las claves de negocio que puede encontrar, oculta los campos que no deben retenerse y guarda la carga con una fecha de expiración.

```typescript
export interface StoredMessage {
  messageId: string;
  correlationId: string;
  messageType: string;
  channel: string;
  sentAt: Date;
  storedAt: Date;
  claimId: string | null;
  region: string | null;
  payload: string; // redacted JSON
  expiresAt: Date;
}

export interface MessageRepository {
  // Must be an upsert keyed by messageId so redelivered copies do not duplicate rows.
  upsert(record: StoredMessage): Promise<void>;
  findByCorrelationId(correlationId: string): Promise<StoredMessage[]>;
}

const REDACTED_FIELDS = new Set(["bankAccount", "dateOfBirth", "nationalId"]);
const PAYLOAD_RETENTION_DAYS = 90;

function redact(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redact);
  if (value !== null && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, inner]) =>
        REDACTED_FIELDS.has(key) ? [key, "[redacted]"] : [key, redact(inner)],
      ),
    );
  }
  return value;
}

function readString(body: unknown, key: string): string | null {
  if (body !== null && typeof body === "object" && key in body) {
    const value = (body as Record<string, unknown>)[key];
    return typeof value === "string" ? value : null;
  }
  return null;
}

export class MessageStoreConsumer {
  constructor(
    private readonly repository: MessageRepository,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async handle(message: Envelope): Promise<void> {
    const storedAt = this.now();
    const expiresAt = new Date(storedAt.getTime() + PAYLOAD_RETENTION_DAYS * 86_400_000);

    await this.repository.upsert({
      messageId: message.messageId,
      correlationId: message.correlationId,
      messageType: message.messageType,
      channel: message.channel,
      sentAt: new Date(message.sentAt),
      storedAt,
      claimId: readString(message.body, "claimId"),
      region: readString(message.body, "region"),
      payload: JSON.stringify(redact(message.body)),
      expiresAt,
    });
  }
}
```

El uso une las piezas. Recepción publica mediante el publicador con escucha, y una herramienta de soporte le pide al almacén toda la historia de un reclamo.

```typescript
declare const brokerPublisher: Publisher;
declare const repository: MessageRepository;

const publisher = new TappedPublisher(brokerPublisher, "ops.message-store", (error) =>
  console.warn("message store copy failed", error),
);

await publisher.publish("claims.received", {
  messageId: crypto.randomUUID(),
  correlationId: "claim-4711",
  messageType: "ClaimReceived",
  channel: "claims.received",
  sentAt: new Date().toISOString(),
  headers: { source: "web-intake" },
  body: { claimId: "4711", region: "midwest", amountCents: 182_500, bankAccount: "DE89..." },
});

async function traceClaim(claimId: string): Promise<string[]> {
  const records = await repository.findByCorrelationId(`claim-${claimId}`);
  return records
    .sort((a, b) => a.sentAt.getTime() - b.sentAt.getTime())
    .map((r) => `${r.sentAt.toISOString()} ${r.channel} ${r.messageType}`);
}
```

Observa que la copia se envía solo después de que la publicación real tiene éxito, así que el almacén nunca registra un mensaje que en realidad no se envió. La copia en sí no se espera, así que un canal del almacén lento no puede hacer más lenta la recepción. El upsert indexado por el ID del mensaje hace al consumidor [idempotente](https://en.wikipedia.org/wiki/Idempotence), lo cual importa porque la mayoría de los brokers entregan al menos una vez.

## Cuándo usarlo

- Quienes operan necesitan con regularidad rastrear una transacción de negocio a lo largo de varios saltos asíncronos.
- Debes mantener una [pista de auditoría](https://en.wikipedia.org/wiki/Audit_trail) de lo que se envió a o se recibió de un socio, un regulador o un procesador de pagos.
- Quieres informes de rendimiento, latencia y volumen por tipo de mensaje sin instrumentar cada servicio.
- Necesitas reproducir una ventana de mensajes pasados hacia un consumidor arreglado o nuevo después de un error.
- Varios equipos son dueños de los componentes de un camino y ningún servicio por sí solo puede dar la vista de punta a punta.

## Cuándo no usarlo

- Tu plataforma ya retiene los mensajes en un log reproducible (por ejemplo, un tópico de Kafka con retención larga) y su retención y sus herramientas de consulta cubren tus necesidades.
- Los mensajes son el sistema de registro. Entonces quieres la [Fuente de eventos](../fuente-de-eventos/) con sus propias reglas de diseño, no una copia observacional.
- El rastreo distribuido y los logs estructurados ya responden tus preguntas sobre la latencia y los caminos, y nadie necesita las cargas.
- El volumen de mensajes es enorme y las cargas son grandes, mientras que las preguntas que haces son estadísticas. Emite métricas en su lugar.
- Las cargas contienen datos que no tienes permitido retener, y no puedes ocultarlos de forma fiable.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Visibilidad de punta a punta en un solo lugar, indexada por identificador de correlación | Duplica el tráfico de mensajes en los canales con escucha |
| No hace más lento el flujo principal cuando las copias se envían de forma asíncrona | El almacén puede rezagarse o perder copias, así que no es un registro perfecto |
| Permite auditorías, informes y reproducción sin tocar a los productores ni a los consumidores | El coste de almacenamiento crece con el volumen y la retención |
| Desacopla los informes del sistema operativo | Concentra datos sensibles, lo que aumenta las obligaciones de seguridad y de [retención de datos](https://en.wikipedia.org/wiki/Data_retention) |
| Funciona con componentes que no puedes modificar, mediante escuchas de línea | Tienta a los equipos a construir funcionalidades de negocio sobre una copia secundaria |

La tensión central está entre la completitud y la independencia. Una copia de disparar y olvidar evita que el almacén dañe el sistema en vivo, pero significa que el almacén puede perder un mensaje de vez en cuando. Hacer la copia transaccional con el envío original garantiza la completitud, pero acopla el camino principal a la disponibilidad del almacén. La mayoría de los equipos eligen la independencia y aceptan un hueco pequeño y supervisado; las pistas de auditoría reguladas a veces necesitan lo contrario, y entonces un patrón como la [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/) es la forma honesta de conseguirlo.

## Notas de implementación

- **Decide el esquema desde el principio.** Una tabla de sobres genérica más unas cuantas claves de negocio promovidas cubre la mayoría de las necesidades. No intentes modelar de forma relacional cada tipo de mensaje.
- **Indexa por identificador de correlación y por tiempo.** Esas dos búsquedas cubren la mayoría de las preguntas de quienes operan.
- **Planifica la retención y el borrado.** Fija una expiración para las cargas, elimina o archiva las particiones antiguas y asegúrate de que una solicitud de borrado de un titular de datos bajo reglas como el [Reglamento General de Protección de Datos](https://en.wikipedia.org/wiki/General_Data_Protection_Regulation) también llegue al almacén.
- **Haz idempotente al consumidor.** Las copias reentregadas son normales. Haz upsert por ID de mensaje.
- **Vigila el hueco.** Cuenta los mensajes de los canales principales y las filas del almacén; alerta cuando diverjan.
- **Cargas grandes.** Guarda una referencia en lugar del cuerpo, en el espíritu del [Comprobante de reclamo](../comprobante-de-reclamo/), y conserva el cuerpo en un almacenamiento de objetos más barato.
- **Mantenlo de solo lectura.** Si alguien quiere impulsar comportamiento desde el almacén, es señal de que necesita un flujo de eventos propiamente dicho o un servicio separado con su propio contrato.
- **Pruebas.** Alimenta al consumidor con copias duplicadas, mal formadas y fuera de orden, y comprueba que las filas guardadas sigan siendo correctas.

## Usos conocidos

- Spring Integration define una abstracción `MessageStore` con implementaciones en memoria y JDBC (Java Database Connectivity), que usan los componentes con estado como los agregadores y los comprobantes de reclamo.
- Amazon EventBridge puede archivar los eventos de un bus de eventos y reproducirlos después.
- Azure Event Hubs Capture escribe los datos de streaming en Azure Blob Storage o Azure Data Lake Storage para procesarlos después.
- Los conectores sink de Kafka Connect, como el sink de Amazon S3 de Confluent, se usan comúnmente para persistir el contenido de los tópicos en almacenamiento de objetos para la retención y el análisis a largo plazo.
- El patrón de integración empresarial Wire Tap de Apache Camel es una forma común de alimentar con copias de los mensajes una ruta de archivo.

## Patrones relacionados

- [Escucha de línea](../escucha-de-línea/): la forma habitual de poner copias en el canal del almacén sin cambiar los componentes.
- [Historial de mensajes](../historial-de-mensajes/): registra el camino dentro del mensaje; el almacén registra los mensajes fuera del flujo.
- [Bus de control](../bus-de-control/): la familia de canales de gestión a la que pertenece el canal del almacén.
- [Fuente de eventos](../fuente-de-eventos/): los eventos guardados como fuente de verdad, en lugar de una copia observacional.
- [Canal de mensajes muertos](../canal-de-mensajes-muertos/): retiene los mensajes que no se pueden entregar para que alguien actúe; un almacén de mensajes es donde los archivas a largo plazo.
- [Entrega garantizada](../entrega-garantizada/): persiste los mensajes hasta que se entregan y luego los olvida; el almacén los recuerda después de la entrega.
- [Identificador de correlación](../identificador-de-correlación/): la clave que convierte una pila de mensajes guardados en una historia rastreable.
- [Comprobante de reclamo](../comprobante-de-reclamo/): mantiene las cargas grandes fuera del almacén y fuera del canal.

## Referencias y lecturas adicionales

- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe y Bobby Woolf, «Message Store», enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageStore.html>
- Gregor Hohpe y Bobby Woolf, «Wire Tap», enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/WireTap.html>
- Referencia de Spring Integration, «Message Store». <https://docs.spring.io/spring-integration/reference/message-store.html>
- Amazon Web Services, «Archiving and replaying events in Amazon EventBridge», Amazon EventBridge User Guide. <https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-archive.html>
- Microsoft, «Capture Streaming Events», documentación de Azure Event Hubs. <https://learn.microsoft.com/en-us/azure/event-hubs/event-hubs-capture-overview>
- Documentación de Confluent, «Amazon S3 Sink Connector for Confluent Platform». <https://docs.confluent.io/kafka-connectors/s3-sink/current/overview.html>
- Martin Fowler, «Event Sourcing», martinfowler.com, 2005. <https://martinfowler.com/eaaDev/EventSourcing.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017. <https://dataintensive.net/>
