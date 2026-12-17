---
title: Indicador de formato
slug: indicador-de-formato
category: enterprise-integration
kind: pattern
summary: Pon en cada mensaje un campo que diga qué formato o versión usa, para que los receptores puedan analizarlo correctamente mientras el formato evoluciona.
aliases:
  - Versión del mensaje
  - Identificador de esquema
  - Format Indicator
  - Message Version
  - Schema Identifier
tags:
  - messaging
  - integration
  - versioning
  - schema-evolution
related:
  - mensaje
  - canal-por-tipo-de-datos
  - traductor-de-mensajes
  - normalizador
  - lector-tolerante
  - versionado-de-api
  - modelo-de-datos-canónico
  - envoltura-de-sobre
---
# Indicador de formato

## Resumen

Un indicador de formato es un dato dentro de un mensaje que le dice al receptor cómo leer el resto. Puede ser un número de versión, una referencia a un esquema guardado en otro sitio o el esquema mismo. Con él, los productores pueden cambiar el formato de un mensaje con el tiempo, y los receptores pueden gestionar los formatos antiguos y nuevos en paralelo en lugar de adivinar.

## También conocido como

Versión del mensaje, identificador de esquema, tipo de contenido (cuando se expresa como un [tipo de medio](https://en.wikipedia.org/wiki/Media_type)).

## Intención

Permitir que el formato de un mensaje cambie sin una actualización coordinada y simultánea de cada emisor y receptor, haciendo que cada mensaje se describa a sí mismo en cuanto a su propio formato.

## Problema

Un servicio de pedidos publica eventos `OrderPlaced` que consumen facturación, envíos, analítica y un programa de fidelización. El equipo necesita admitir varias monedas, así que el total cambia de `"total": 49.90` (implícitamente en dólares estadounidenses) a `"total": { "amountMinor": 4990, "currency": "USD" }`.

Cuatro consumidores, de tres equipos, no pueden desplegar todos en el mismo momento. Algunos eventos ya están en colas y tópicos en el formato antiguo; analítica reproduce un año de historial cada trimestre. Facturación recibe un evento donde `total` es un objeto, intenta tratarlo como un número y o se cae o, peor, calcula `NaN` y lo escribe en silencio en una factura.

Los receptores podrían olfatear la forma («si `total` es un objeto, debe ser el formato nuevo»), pero olfatear se viene abajo rápido. Dos versiones pueden tener la misma forma con significados distintos (centavos contra dólares), una tercera versión puede parecerse a la primera, y cada consumidor termina con sus propias heurísticas frágiles. Lo que el receptor necesita es que el mensaje diga claramente en qué formato está.

## Contexto y fuerzas

- **Los formatos evolucionan.** Los requisitos de negocio cambian el significado de los campos, agregan estructuras y retiran campos. La [evolución de esquemas](https://en.wikipedia.org/wiki/Schema_evolution) es un hecho de la vida.
- **Los emisores y los receptores despliegan de forma independiente.** En cualquier integración con más de un equipo, habrá una ventana en la que coexistan versiones antiguas y nuevas.
- **Los mensajes sobreviven al código.** Los mensajes esperan en colas, se quedan en logs y tópicos, y se reproducen meses después.
- **La forma no es el significado.** Dos formatos pueden ser estructuralmente idénticos y semánticamente distintos, así que los receptores no pueden inferir el formato de forma fiable.
- **Describirse a sí mismo cuesta bytes.** Enviar un esquema completo con cada mensaje es costoso; enviar solo un número necesita algún lugar donde buscar el número.
- **Canales separados por formato multiplican la infraestructura.** Un [Canal por tipo de datos](../canal-por-tipo-de-datos/) por versión es limpio pero difícil de escalar a muchas versiones.

## Solución

Agrega un indicador de formato a cada mensaje, en el encabezado o en una posición fija del cuerpo, y haz que los receptores lo lean antes de interpretar cualquier otra cosa. El libro Enterprise Integration Patterns describe tres formas:

- **Número de versión**: un identificador simple como `2` u `orders.order-placed.v2`. Los emisores y los receptores comparten la definición de cada versión mediante documentación, código o contratos.
- **Clave foránea**: un identificador que apunta a un documento de formato guardado en otro sitio, como un ID de esquema en un registro de esquemas o una URL a un JSON Schema. Pequeño en la transmisión, pero el receptor necesita acceso al registro.
- **Documento de formato**: el esquema mismo, incrustado en el mensaje. Totalmente autocontenido, y costoso en tamaño; se usa sobre todo en archivos y contenedores por lotes más que en mensajes individuales.

Los participantes son:

- **Emisor**: estampa el indicador en cada mensaje que produce, siempre coincidiendo con el formato que realmente escribió.
- **Registro de formatos o contrato**: define qué significa cada valor del indicador. Puede ser una biblioteca de código compartida, un documento o un servicio de registro de esquemas.
- **Receptor**: lee primero el indicador y luego despacha al analizador o al actualizador de ese formato. Los formatos desconocidos se rechazan de forma explícita, por ejemplo, hacia un [Canal de mensajes inválidos](../canal-de-mensajes-inválidos/).

Una técnica común del receptor es «subir» (upcast) cada versión antigua conocida al modelo actual en memoria en cuanto se analiza, para que la lógica de negocio solo vea una forma. Ese es un [Traductor de mensajes](../traductor-de-mensajes/) pequeño y local, y una flota de ellos frente a un canal compartido es un [Normalizador](../normalizador/).

## Estructura

```mermaid
flowchart LR
    P1[Order service v1] -->|"format: order-placed/1"| CH[(orders channel)]
    P2[Order service v2] -->|"format: order-placed/2"| CH
    CH --> R[Receiver]
    R --> D{Read format indicator}
    D -->|order-placed/1| U1[Parse v1, upcast to v2]
    D -->|order-placed/2| U2[Parse v2]
    D -->|unknown| INV[(Invalid message channel)]
    U1 --> B[Business logic on current model]
    U2 --> B
```

Ambas versiones del productor escriben en el mismo canal. El receptor mira solo el indicador para decidir qué analizador usar, convierte los formatos antiguos al modelo actual y envía lo que no reconoce a un canal de mensajes inválidos en lugar de adivinar.

## Ejemplo

El servicio de pedidos etiqueta cada evento con un encabezado `format`. Facturación registra un decodificador por versión y sube la versión 1 al modelo de la versión 2.

```typescript
interface Envelope {
  headers: {
    messageId: string;
    format: string; // for example "orders.order-placed/2"
    contentType: "application/json";
  };
  payload: string; // serialized body
}

// The current in-memory model that business logic uses.
interface OrderPlaced {
  orderId: string;
  customerId: string;
  total: { amountMinor: number; currency: string };
  placedAt: Date;
}

// Wire shapes for each published version.
interface OrderPlacedV1 { orderId: string; customerId: string; total: number; placedAt: string }
interface OrderPlacedV2 {
  orderId: string;
  customerId: string;
  total: { amountMinor: number; currency: string };
  placedAt: string;
}

type Decoder<T> = (payload: string) => T;

class UnknownFormatError extends Error {
  constructor(public readonly format: string) {
    super(`No decoder registered for format "${format}"`);
    this.name = "UnknownFormatError";
  }
}

export class FormatDispatcher<T> {
  private readonly decoders = new Map<string, Decoder<T>>();

  register(format: string, decoder: Decoder<T>): this {
    this.decoders.set(format, decoder);
    return this;
  }

  decode(envelope: Envelope): T {
    const decoder = this.decoders.get(envelope.headers.format);
    if (!decoder) throw new UnknownFormatError(envelope.headers.format);
    return decoder(envelope.payload);
  }
}

const orderPlaced = new FormatDispatcher<OrderPlaced>()
  .register("orders.order-placed/1", (payload) => {
    const v1 = JSON.parse(payload) as OrderPlacedV1;
    // Version 1 totals were US dollars as a decimal number.
    return {
      orderId: v1.orderId,
      customerId: v1.customerId,
      total: { amountMinor: Math.round(v1.total * 100), currency: "USD" },
      placedAt: new Date(v1.placedAt),
    };
  })
  .register("orders.order-placed/2", (payload) => {
    const v2 = JSON.parse(payload) as OrderPlacedV2;
    return { ...v2, placedAt: new Date(v2.placedAt) };
  });
```

Del lado productor, la cadena de formato vive junto al serializador, así que no puede desviarse de la forma que realmente se escribe. Del lado consumidor, los formatos desconocidos se enrutan aparte en lugar de tumbar el bucle del consumidor.

```typescript
// Producer: one constant per published format, kept next to the serializer.
const ORDER_PLACED_FORMAT = "orders.order-placed/2";

export function serializeOrderPlaced(event: OrderPlaced, messageId: string): Envelope {
  const wire: OrderPlacedV2 = { ...event, placedAt: event.placedAt.toISOString() };
  return {
    headers: { messageId, format: ORDER_PLACED_FORMAT, contentType: "application/json" },
    payload: JSON.stringify(wire),
  };
}

// Consumer: billing.
export async function onOrderMessage(envelope: Envelope): Promise<void> {
  let event: OrderPlaced;
  try {
    event = orderPlaced.decode(envelope);
  } catch (error) {
    if (error instanceof UnknownFormatError) {
      await invalidMessages.send("billing.invalid", envelope, error.message);
      return;
    }
    throw error;
  }
  await createInvoice(event.orderId, event.customerId, event.total);
}

declare const invalidMessages: { send(channel: string, envelope: Envelope, reason: string): Promise<void> };
declare function createInvoice(
  orderId: string,
  customerId: string,
  total: { amountMinor: number; currency: string },
): Promise<void>;
```

La subida desde la versión 1 codifica conocimiento real («la versión 1 significaba dólares»), que es exactamente el conocimiento que una heurística de olfateo de forma haría mal. Una vez que no queden mensajes de la versión 1 en ninguna parte, incluido el historial reproducible, puedes borrar ese decodificador.

## Cuándo usarlo

- El formato de un mensaje va a cambiar mientras todavía existen mensajes, productores o consumidores antiguos.
- Los mensajes se guardan y se reproducen, como en los logs de eventos o la [Fuente de eventos](../fuente-de-eventos/), así que los formatos antiguos deben seguir siendo legibles de forma indefinida.
- Varios formatos comparten un canal y crear un canal por formato no es práctico.
- Los productores y los consumidores pertenecen a equipos u organizaciones distintos con calendarios de entrega independientes.
- Quieres rechazar los formatos desconocidos de forma explícita en lugar de fallar en lo profundo de la lógica de negocio.

## Cuándo no usarlo

- El productor y el consumidor se despliegan juntos como una unidad y ningún mensaje persiste entre versiones; un campo de formato agrega ceremonia sin beneficio.
- Tu formato de serialización ya gestiona la evolución compatible y solo haces cambios compatibles. Agregar campos opcionales para un [Lector tolerante](../lector-tolerante/) no necesita subir la versión.
- Cada formato tiene su propio canal natural, y un [Canal por tipo de datos](../canal-por-tipo-de-datos/) por tipo es más simple para tu topología.
- Te tienta versionar cada cambio pequeño. Una versión por cada campo agregado crea docenas de decodificadores; reserva las versiones nuevas para los cambios incompatibles.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los productores y los consumidores pueden actualizarse de forma independiente | Los receptores deben conservar decodificadores para cada versión todavía en circulación |
| Los mensajes antiguos en colas y logs siguen siendo legibles | El indicador y el contenido real pueden desviarse si se fijan a mano |
| Los formatos desconocidos fallan rápido y de forma visible | Los indicadores de clave foránea hacen que los receptores dependan de un registro |
| Varios formatos pueden compartir un canal | Los documentos de formato incrustados inflan cada mensaje |
| La subida mantiene la lógica de negocio en un solo modelo | Decidir qué cuenta como «cambio incompatible» necesita disciplina del equipo |

La tensión central está entre la flexibilidad y el coste acumulado. Cada formato que publicas se vuelve una promesa que los receptores siguen cumpliendo, a menudo durante todo el tiempo que se conservan los mensajes. Un indicador de formato hace posible la coexistencia; no la hace gratis. Combínalo con reglas de compatibilidad (los cambios aditivos se quedan en la misma versión, los incompatibles reciben una versión nueva), con un proceso de deprecación y con una forma de saber cuándo desapareció el último mensaje antiguo.

## Notas de implementación

- **Pon el indicador donde pueda leerse sin analizar el cuerpo.** Un encabezado o un prefijo fijo funcionan. Si el indicador está dentro de un cuerpo JSON, el receptor debe analizar antes de saber cómo analizar.
- **Nombra los formatos, no solo los numeres.** `orders.order-placed/2` sobrevive a que lo copien en logs y paneles; `2` no.
- **Genera el indicador desde el serializador.** Las cadenas de versión fijadas a mano se desvían. Liga cada constante de formato con el código o el esquema que lo produce.
- **Usa tipos de medio donde encajen.** Sobre HTTP y en muchos brokers, un tipo de contenido como `application/vnd.example.order-placed.v2+json` es un lugar estándar para el indicador; el [RFC 6838](https://www.rfc-editor.org/rfc/rfc6838) cubre los tipos de medio de proveedor.
- **Separa la codificación del formato.** «Esto es JSON» y «esto es order-placed versión 2» son hechos distintos. Conserva ambos si tu canal lleva más de una serialización.
- **Sube en el borde.** Convierte los formatos antiguos al modelo actual justo después de decodificar, en un solo lugar, para que la lógica de negocio no se ramifique por versiones.
- **Prueba cada decodificador con muestras grabadas.** Conserva en la suite de pruebas mensajes de ejemplo reales de cada versión; las pruebas de contratos dirigidas por el consumidor ayudan aquí.

## Usos conocidos

- MIME usa el encabezado `Content-Type` para describir el formato de un cuerpo ([RFC 2045](https://www.rfc-editor.org/rfc/rfc2045)), y HTTP lo reutiliza para las solicitudes y las respuestas.
- La especificación CloudEvents define `specversion` para el formato del sobre, `datacontenttype` para la codificación de los datos y un URI `dataschema` opcional que identifica el esquema de los datos.
- Los serializadores de Confluent Schema Registry ponen como prefijo de cada registro de Kafka un byte mágico y un ID de esquema, un indicador de formato al estilo de clave foránea que los consumidores resuelven contra el registro.
- Los archivos contenedores de objetos de Apache Avro incrustan el esquema del escritor en el encabezado del archivo, un ejemplo de enviar el propio documento de formato.
- Los documentos XML comúnmente usan espacios de nombres que incluyen una versión, para que los receptores puedan distinguir las versiones de esquema.

## Patrones relacionados

- [Canal por tipo de datos](../canal-por-tipo-de-datos/): la alternativa de separar los formatos por canal en lugar de etiquetarlos en el mensaje.
- [Traductor de mensajes](../traductor-de-mensajes/): convierte un formato en otro; los actualizadores son traductores pequeños.
- [Normalizador](../normalizador/): usa la detección de formato para enrutar cada mensaje al traductor correcto, produciendo un formato común.
- [Modelo de datos canónico](../modelo-de-datos-canónico/): reduce el número de formatos en juego; las versiones del modelo canónico todavía necesitan un indicador.
- [Envoltura de sobre](../envoltura-de-sobre/): ofrece el espacio de encabezado donde normalmente vive el indicador.
- [Lector tolerante](../lector-tolerante/): absorbe los cambios compatibles para que se necesiten menos versiones.
- [Versionado de API](../versionado-de-api/): la contraparte en las APIs síncronas del mismo problema.
- [Mensaje](../mensaje/): el indicador de formato es parte del encabezado de un mensaje.

## Referencias y lecturas adicionales

- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686> Describe las formas de número de versión, clave foránea y documento de formato.
- Gregor Hohpe, «Format Indicator», sitio web de Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/FormatIndicator.html>
- Especificación CloudEvents, Cloud Native Computing Foundation. <https://github.com/cloudevents/spec/blob/main/cloudevents/spec.md>
- N. Freed y N. Borenstein, «Multipurpose Internet Mail Extensions (MIME) Part One: Format of Internet Message Bodies», RFC 2045, IETF, 1996. <https://www.rfc-editor.org/rfc/rfc2045>
- N. Freed, J. Klensin y T. Hansen, «Media Type Specifications and Registration Procedures», RFC 6838, IETF, 2013. <https://www.rfc-editor.org/rfc/rfc6838>
- Documentación de Confluent, «Formats, Serializers, and Deserializers», Schema Registry. <https://docs.confluent.io/platform/current/schema-registry/fundamentals/serdes-develop/index.html>
- Documentación de Apache Avro. <https://avro.apache.org/docs/>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017. Capítulo 4, «Encoding and Evolution».
- Greg Young, *Versioning in an Event Sourced System*, Leanpub, 2017.
- Martin Fowler, «TolerantReader», martinfowler.com, 2011. <https://martinfowler.com/bliki/TolerantReader.html>
