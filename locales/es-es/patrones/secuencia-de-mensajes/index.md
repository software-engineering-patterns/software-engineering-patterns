---
title: Secuencia de mensajes
slug: secuencia-de-mensajes
category: enterprise-integration
kind: pattern
summary: Envía una carga lógica grande como una serie numerada de mensajes que el receptor puede reconocer, ordenar y volver a montar.
aliases:
  - Grupo de mensajes
  - Mensaje fragmentado
  - Message Sequence
  - Message Group
  - Chunked Message
tags:
  - messaging
  - integration
  - large-payloads
  - ordering
related:
  - divisor
  - agregador
  - resecuenciador
  - comprobante-de-reclamo
  - identificador-de-correlación
  - mensaje
  - receptor-idempotente
  - convoy-secuencial
---
# Secuencia de mensajes

## Resumen

Una secuencia de mensajes lleva una pieza lógica de datos a través de un sistema de mensajería como varios mensajes físicos. Cada mensaje lleva un identificador de secuencia compartido por todo el conjunto, su posición dentro del conjunto y el total de partes o una marca de fin. El receptor usa esos tres campos para saber cuándo tiene todas las partes, ponerlas en orden y reconstruir la carga original.

## También conocido como

Grupo de mensajes (message group, el término que usan las propiedades del Java Message Service (JMS) y varios brokers), mensaje fragmentado (chunked message), mensaje de varias partes.

## Intención

Mover datos que son demasiado grandes, o demasiado incrementales por naturaleza, para un solo mensaje, conservando en cada parte suficientes metadatos para que el receptor pueda tratar las partes como una unidad y detectar cuando falta algo.

## Problema

Supón que un sistema de almacén publica cada noche una instantánea del inventario hacia un servicio de precios: 400 000 filas, unos 60 MB como JSON. El broker que usas limita los mensajes a alrededor de un megabyte, e incluso donde el límite es configurable, los mensajes enormes hacen lentos a los brokers, consumen memoria en cada salto y convierten un solo tropiezo de red en un reenvío completo.

El movimiento obvio es cortar la instantánea en pedazos de 200 filas y enviar cada uno como su propio mensaje. Ahora el servicio de precios recibe un flujo de fragmentos sin idea de a qué noche pertenecen, si llegaron en orden o si los tiene todos. Si recalcula precios en cuanto llegan los fragmentos, puede actuar sobre media instantánea. Si las instantáneas de dos noches se solapan porque la ejecución de ayer se retrasó, los fragmentos de ambas se mezclan. Si el fragmento 1412 de 2000 se pierde o cae en un [Canal de mensajes muertos](../canal-de-mensajes-muertos/), nada le dice al receptor que espere o que se rinda.

Los sistemas de mensajería tratan deliberadamente cada mensaje como independiente, lo cual es excelente para escalar y terrible para los datos que solo tienen sentido como un todo. Necesitas una convención que restaure el «todo» encima de mensajes independientes.

## Contexto y fuerzas

- **Los límites de tamaño son reales.** Los brokers, las colas y las pasarelas HTTP imponen tamaños máximos de mensaje, y el rendimiento se degrada mucho antes del límite duro.
- **Los mensajes son independientes por defecto.** Los brokers pueden entregarlos fuera de orden, a consumidores distintos o más de una vez.
- **Los datos parciales pueden ser peligrosos.** Actuar sobre el 70 por ciento de una lista de precios o de un archivo de nómina a menudo es peor que no actuar sobre nada.
- **El receptor debe saber cuándo terminó.** Sin un recuento o una marca de fin, «no hay más mensajes por ahora» no se distingue de «no hay más mensajes nunca».
- **La retransmisión debería ser barata.** Perder una parte no debería requerir reenviar toda la carga.
- **El estado tiene un coste.** El receptor debe guardar las partes en un búfer hasta que el conjunto esté completo, lo que implica memoria, almacenamiento y limpieza de los conjuntos que nunca terminan.

## Solución

Etiqueta cada mensaje del conjunto con tres piezas de metadatos, normalmente en los encabezados en lugar de en el cuerpo:

- **Identificador de secuencia**: un valor único compartido por todas las partes de una carga lógica, como un UUID o una clave de negocio más una marca de tiempo de la ejecución.
- **Posición**: el índice de la parte dentro del conjunto (empezando en 0 o en 1; elige uno y documéntalo).
- **Tamaño o indicador de fin**: el recuento total de partes en cada mensaje, o una bandera en el último mensaje que diga «este es el final». Un recuento total es más fácil de gestionar, porque el receptor puede revisar la completitud en cualquier momento; una bandera de fin permite que el emisor transmita sin conocer la longitud de antemano.

Los participantes son:

- **Emisor**: corta la carga en partes, estampa los metadatos de secuencia y envía cada parte por el mismo canal.
- **Canal**: entrega las partes, posiblemente fuera de orden o más de una vez.
- **Receptor (reensamblador)**: agrupa las partes por identificador de secuencia, las guarda por posición, ignora los duplicados y libera la carga reensamblada una vez que cada posición está presente. También impone una fecha límite para que los conjuntos incompletos no vivan para siempre.

El lado receptor es un [Agregador](../agregador/) especializado cuya regla de completitud es «todas las posiciones de 0 a n-1 están presentes». Si la carga debe procesarse en orden pero no como un todo, el receptor puede actuar en su lugar como un [Resecuenciador](../resecuenciador/), liberando las partes en orden a medida que se cierran los huecos.

## Estructura

```mermaid
sequenceDiagram
    participant S as Sender
    participant C as Channel
    participant R as Reassembler
    participant H as Handler
    S->>C: part 0 of 3 (seq=snap-42)
    S->>C: part 2 of 3 (seq=snap-42)
    S->>C: part 1 of 3 (seq=snap-42)
    C->>R: part 0
    C->>R: part 2
    Note over R: buffer, wait for gap at position 1
    C->>R: part 1
    Note over R: all 3 positions present
    R->>H: reassembled payload
```

El emisor emite las partes en orden, pero el canal puede reordenarlas. El reensamblador indexa su búfer por identificador de secuencia, coloca cada parte en su posición y le entrega la carga completa al manejador de negocio solo cuando el recuento coincide. Las partes de un identificador de secuencia distinto van a un búfer distinto, así que las ejecuciones que se solapan no pueden contaminarse entre sí.

## Ejemplo

Un almacén publica su instantánea de inventario en fragmentos; el servicio de precios la reensambla. El emisor estampa los encabezados, y el receptor gestiona los duplicados, la llegada fuera de orden y la expiración de los conjuntos incompletos.

```typescript
import { randomUUID } from "node:crypto";

interface SequenceHeaders {
  sequenceId: string;
  position: number; // 0-based
  size: number;     // total parts in this sequence
}

interface Envelope<T> {
  headers: SequenceHeaders & { messageId: string; sentAt: string };
  body: T;
}

interface StockRow { sku: string; warehouse: string; onHand: number }

interface Publisher {
  publish(channel: string, message: Envelope<StockRow[]>): Promise<void>;
}

export async function publishSnapshot(
  publisher: Publisher,
  rows: StockRow[],
  chunkSize = 200,
): Promise<string> {
  const sequenceId = `snapshot-${new Date().toISOString().slice(0, 10)}-${randomUUID()}`;
  const size = Math.max(1, Math.ceil(rows.length / chunkSize));
  for (let position = 0; position < size; position++) {
    const body = rows.slice(position * chunkSize, (position + 1) * chunkSize);
    await publisher.publish("inventory.snapshots", {
      headers: { sequenceId, position, size, messageId: randomUUID(), sentAt: new Date().toISOString() },
      body,
    });
  }
  return sequenceId;
}
```

El reensamblador mantiene un búfer por secuencia. En producción guardarías este estado en una base de datos o en un almacén clave-valor para que un reinicio no pierda las secuencias recibidas a medias; un mapa en memoria mantiene corto el ejemplo.

```typescript
interface PartialSequence<T> {
  size: number;
  parts: Map<number, T>;
  firstSeenAt: number;
}

export class SequenceReassembler<T> {
  private readonly pending = new Map<string, PartialSequence<T>>();
  private readonly completed = new Set<string>(); // guards against late duplicates

  constructor(
    private readonly onComplete: (sequenceId: string, parts: T[]) => Promise<void>,
    private readonly onAbandoned: (sequenceId: string, received: number, size: number) => void,
    private readonly maxAgeMs = 15 * 60_000,
    private readonly now: () => number = Date.now,
  ) {}

  async accept(message: Envelope<T>): Promise<void> {
    const { sequenceId, position, size } = message.headers;
    if (this.completed.has(sequenceId)) return; // redelivery after completion
    if (!Number.isInteger(position) || position < 0 || position >= size) {
      throw new Error(`Invalid position ${position} for sequence ${sequenceId} of size ${size}`);
    }

    let seq = this.pending.get(sequenceId);
    if (!seq) {
      seq = { size, parts: new Map(), firstSeenAt: this.now() };
      this.pending.set(sequenceId, seq);
    } else if (seq.size !== size) {
      throw new Error(`Inconsistent size for sequence ${sequenceId}: ${seq.size} vs ${size}`);
    }

    if (!seq.parts.has(position)) seq.parts.set(position, message.body); // duplicates are ignored

    if (seq.parts.size === seq.size) {
      const ordered = Array.from({ length: seq.size }, (_, i) => seq.parts.get(i)!);
      this.pending.delete(sequenceId);
      this.completed.add(sequenceId);
      await this.onComplete(sequenceId, ordered);
    }
  }

  sweepExpired(): void {
    const cutoff = this.now() - this.maxAgeMs;
    for (const [id, seq] of this.pending) {
      if (seq.firstSeenAt < cutoff) {
        this.pending.delete(id);
        this.onAbandoned(id, seq.parts.size, seq.size);
      }
    }
  }
}

// Usage in the pricing service
const reassembler = new SequenceReassembler<StockRow[]>(
  async (sequenceId, chunks) => {
    const rows = chunks.flat();
    await repriceFromSnapshot(rows); // runs only on a complete snapshot
    console.info(`Repriced from ${sequenceId}: ${rows.length} rows`);
  },
  (sequenceId, received, size) =>
    console.error(`Abandoned ${sequenceId}: ${received}/${size} parts after timeout`),
);

setInterval(() => reassembler.sweepExpired(), 60_000);
subscribe("inventory.snapshots", (message: Envelope<StockRow[]>) => reassembler.accept(message));

declare function repriceFromSnapshot(rows: StockRow[]): Promise<void>;
declare function subscribe<T>(channel: string, handler: (message: T) => Promise<void>): void;
```

Tres detalles importan. El tamaño viaja en cada parte, así que el receptor puede juzgar la completitud sin importar qué parte llegue primero. Las partes duplicadas se descartan por posición, lo que hace inofensiva la reentrega (la misma idea que un [Receptor idempotente](../receptor-idempotente/)). Y el barredor convierte «una parte nunca llegó» en un evento explícito y registrado en lugar de una fuga de memoria silenciosa.

## Cuándo usarlo

- Una carga supera el límite de tamaño de mensaje del broker, o es lo bastante grande para dañar el rendimiento, y no puedes o no quieres guardarla en otro sitio.
- Los datos se producen de forma incremental (un resultado de consulta largo, un archivo leído por bloques) y quieres empezar a enviar antes de que estén completos.
- El receptor debe actuar solo sobre un conjunto completo, como una lista de precios completa, un lote de nómina o un archivo de conciliación completo.
- Necesitas una retransmisión parcial barata: perder un fragmento debería costar un fragmento.
- Varios mensajes forman un grupo lógico que debe procesar un solo consumidor en orden, y tu broker admite semántica de grupos o de sesiones.

## Cuándo no usarlo

- La carga puede vivir en un almacenamiento de blobs y viajar como una referencia. Un [Comprobante de reclamo](../comprobante-de-reclamo/) normalmente es más simple que fragmentar y volver a montar.
- Las partes tienen significado por sí solas. Si cada línea de pedido puede procesarse de forma independiente, usa un [Divisor](../divisor/) y deja que cada mensaje se sostenga solo, sin paso de reensamblado.
- Los datos son un flujo continuo sin final natural. Trátalos como un flujo de eventos, no como una secuencia que esperas a que se complete.
- Los consumidores escalan como [Consumidores en competencia](../consumidores-en-competencia/) sin afinidad de grupo, y no tienes un almacén compartido para las secuencias parciales. Las partes se dispersarán entre instancias que no pueden ver los búferes de las demás.
- El receptor no puede permitirse el lujo de mantener estado, por ejemplo, una función sin estado con límites de memoria estrictos.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Funciona dentro de los límites de tamaño del broker sin almacenamiento externo | El receptor debe mantener estado para las secuencias parciales |
| Las partes perdidas o fallidas pueden reenviarse de forma individual | Requiere una política de tiempo de espera y la gestión de los conjuntos incompletos |
| El receptor puede verificar la completitud antes de actuar | La lógica de orden y completitud es fácil de hacer mal de formas sutiles |
| El emisor puede transmitir datos antes de conocer su tamaño completo (con una marca de fin) | Una marca de fin sola hace más difícil la detección de huecos que un recuento total |
| La semántica de grupos de los brokers puede enrutar todas las partes a un consumidor | La afinidad de grupo reduce el paralelismo de los consumidores en competencia |

La tensión central está entre mantener pequeños los mensajes y mantener completos los datos. Cada fragmento que añades es otro mensaje que puede retrasarse, duplicarse o perderse, y el receptor lo paga con estado y tiempos de espera. Si la única razón para fragmentar es el tamaño, un comprobante de reclamo normalmente gana. Recurre a una secuencia de mensajes cuando los datos genuinamente se producen por partes, cuando el almacenamiento fuera del sistema de mensajería no es una opción o cuando necesitas que el broker mantenga junto un grupo.

## Notas de implementación

- **Prefiere un recuento total a una bandera de fin.** Con solo una bandera de fin, el receptor conoce el total únicamente después de que llega la última parte, y debe seguir esperando si llegó antes. Si transmites y no puedes conocer el recuento de antemano, envía la bandera de fin con la posición final para que el receptor aún pueda revisar los huecos.
- **Haz único por ejecución el identificador de secuencia.** «inventory-snapshot» no es un identificador; «inventory-snapshot-2026-12-11-<uuid>» sí lo es. Los identificadores reutilizados mezclan ejecuciones.
- **Persiste el estado parcial.** Si el receptor se reinicia, un búfer en memoria pierde cada secuencia parcial. Guarda las partes en una tabla de base de datos indexada por secuencia y posición, o usa funciones del broker que mantengan intactos los grupos.
- **Decide qué significa una secuencia incompleta.** Abandonar y alertar, pedirle al emisor que reenvíe las posiciones faltantes, o procesar lo que tienes y marcarlo como parcial. Pon la decisión por escrito.
- **Usa el soporte de grupos del broker donde exista.** Los brokers que enrutan a un consumidor todos los mensajes con la misma clave de grupo eliminan el problema del búfer entre instancias, a costa del paralelismo.
- **Valida la consistencia.** Rechaza una parte cuyo tamaño no coincida con el de las partes ya recibidas; normalmente significa que dos ejecuciones comparten un identificador.
- **Prueba con partes revueltas, duplicadas y faltantes.** Una prueba basada en propiedades que permuta el orden de entrega detecta la mayoría de los bugs de reensamblado.

## Usos conocidos

- La especificación JMS define las propiedades opcionales `JMSXGroupID` y `JMSXGroupSeq` para identificar un grupo de mensajes y la posición de un mensaje en él, y brokers como Apache ActiveMQ usan el ID de grupo para enviar todos los mensajes de un grupo al mismo consumidor.
- Las sesiones de Azure Service Bus agrupan los mensajes relacionados bajo un ID de sesión y los entregan en orden a un solo receptor.
- Las colas FIFO de Amazon SQS usan un ID de grupo de mensajes para mantener ordenados los mensajes de un grupo y procesarlos uno a la vez.
- Apache Camel y Spring Integration fijan encabezados de secuencia al dividir un mensaje (por ejemplo, las propiedades de intercambio `CamelSplitIndex` y `CamelSplitSize` de Camel, y los encabezados `sequenceNumber` y `sequenceSize` de Spring Integration) para que un agregador posterior pueda volver a montar el conjunto.
- Los protocolos de red usan la misma idea a un nivel más bajo: la [fragmentación IP](https://en.wikipedia.org/wiki/IP_fragmentation) lleva un identificador, un desplazamiento y una bandera de más fragmentos, y TCP numera cada byte para que el receptor pueda reordenar y detectar huecos.

## Patrones relacionados

- [Divisor](../divisor/): rompe un mensaje compuesto en mensajes independientes; una secuencia rompe una carga en partes dependientes.
- [Agregador](../agregador/): el patrón general para combinar mensajes relacionados; un reensamblador de secuencias es un agregador con una regla de completitud posicional.
- [Resecuenciador](../resecuenciador/): restaura el orden de un flujo sin esperar necesariamente todo el conjunto.
- [Comprobante de reclamo](../comprobante-de-reclamo/): la alternativa habitual para las cargas grandes, que guarda los datos y envía una referencia.
- [Identificador de correlación](../identificador-de-correlación/): vincula una respuesta con su solicitud; el identificador de secuencia cumple un papel de vínculo parecido para las partes.
- [Mensaje](../mensaje/): la unidad entre la que una secuencia reparte una carga.
- [Receptor idempotente](../receptor-idempotente/): hace inofensivas las partes reentregadas.
- [Convoy secuencial](../convoy-secuencial/): procesa en orden los mensajes relacionados sin dejar de escalar entre grupos no relacionados.

## Referencias y lecturas adicionales

- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686> El libro que nombra el patrón.
- Gregor Hohpe, «Message Sequence», sitio web de Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageSequence.html>
- Gregor Hohpe, «Aggregator», sitio web de Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/Aggregator.html>
- Especificación Jakarta Messaging 3.1, Eclipse Foundation. Define las propiedades `JMSXGroupID` y `JMSXGroupSeq`. <https://jakarta.ee/specifications/messaging/3.1/>
- Microsoft, «Message sessions», documentación de Azure Service Bus. <https://learn.microsoft.com/en-us/azure/service-bus-messaging/message-sessions>
- Amazon Web Services, «Amazon SQS FIFO queues», Amazon SQS Developer Guide. <https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/FIFO-queues.html>
- Microsoft, «Sequential Convoy pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/sequential-convoy>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017. El capítulo 11 cubre el orden y el particionamiento en los brokers de mensajes.
- Wikipedia, «Enterprise Integration Patterns». <https://en.wikipedia.org/wiki/Enterprise_Integration_Patterns>
