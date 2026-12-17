---
title: Seguimiento del registro de transacciones
slug: seguimiento-del-registro-de-transacciones
category: microservices
kind: pattern
summary: Publica los mensajes escritos en una tabla de bandeja de salida leyendo el registro de transacciones de la base de datos, para que cada cambio confirmado se retransmita al intermediario de mensajes en el orden de confirmación y sin sondeo.
aliases:
  - Retransmisión de mensajes basada en el registro
  - Bandeja de salida mediante captura de datos de cambios
  - Transaction Log Tailing
  - Log-Based Message Relay
  - Outbox via Change Data Capture
tags:
  - messaging
  - microservices
  - change-data-capture
  - consistency
related:
  - bandeja-de-salida-transaccional
  - publicador-por-sondeo
  - captura-de-datos-de-cambios
  - receptor-idempotente
  - registro-de-escritura-anticipada
  - fuente-de-eventos
  - saga
  - intermediario-de-mensajes
---
# Seguimiento del registro de transacciones

## Resumen

El seguimiento del registro de transacciones es una forma de implementar el retransmisor de mensajes de una [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/). Un proceso retransmisor lee el registro de transacciones de la base de datos (el write-ahead log de PostgreSQL, el binary log de MySQL, un oplog de MongoDB), escoge las filas insertadas en la tabla de bandeja de salida y las publica en un intermediario de mensajes. Como el registro solo anota los cambios confirmados, en el orden de confirmación, el retransmisor publica exactamente lo que la aplicación confirmó, con baja latencia y sin consultas de sondeo contra las tablas.

## También conocido como

Retransmisión de mensajes basada en el registro (Log-Based Message Relay), bandeja de salida mediante [captura de datos de cambios](https://en.wikipedia.org/wiki/Change_data_capture) (CDC). Debezium llama a su implementación el «outbox event router».

## Intención

Publicar de forma confiable los mensajes que un servicio confirmó en su tabla de bandeja de salida, en orden y con baja latencia, sin agregar carga de consultas a la base de datos ni requerir que la aplicación haga nada más allá de insertar la fila en la bandeja de salida.

## Problema

Un servicio de pedidos escribe un pedido nuevo en PostgreSQL y debe avisarle al resto del sistema con un evento `OrderCreated` en Kafka. Escribir en la base de datos y luego publicar en Kafka es una escritura doble: si el proceso se cae entre las dos, el pedido existe y nadie se entera; si publica primero, los consumidores pueden enterarse de un pedido que se revirtió. La [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/) corrige esto insertando el evento en una tabla `outbox` en la misma transacción local que el pedido. Ahora algo tiene que mover las filas de esa tabla a Kafka.

El retransmisor más simple es un [Publicador por sondeo](../publicador-por-sondeo/) que consulta la tabla de bandeja de salida cada pocos cientos de milisegundos. A 3,000 pedidos por segundo, ese retransmisor se vuelve un problema. Las consultas de sondeo frecuentes compiten con la carga de trabajo de los pedidos, la latencia queda acotada por el intervalo de sondeo, y publicar en estricto orden de confirmación entre transacciones concurrentes es sorprendentemente difícil solo con consultas: una fila con un ID más bajo puede confirmarse después de una fila con un ID más alto, así que «todo lo que viene después del último ID que vi» se salta mensajes en silencio.

La base de datos ya mantiene un registro perfecto y ordenado de cada cambio confirmado para su propia durabilidad y replicación. Quieres leer eso en su lugar.

## Contexto y fuerzas

- **Atomicidad.** El cambio de negocio y el mensaje deben confirmarse o fallar juntos, lo que la bandeja de salida ya proporciona.
- **Orden.** Los consumidores a menudo necesitan los eventos de un agregado en el orden en que se confirmaron.
- **Latencia.** Los servicios posteriores quieren los eventos en milisegundos, no después del siguiente sondeo.
- **Carga de la base de datos.** Las consultas de sondeo y el mantenimiento de índices en una tabla de bandeja de salida muy activa cuestan capacidad real.
- **Complejidad operativa.** Los lectores del registro son específicos de cada base de datos, necesitan privilegios de replicación y deben rastrear su posición con cuidado.
- **Duplicados.** Cualquier retransmisor que se caiga entre publicar y registrar su avance volverá a publicar algunos mensajes.

## Solución

Ejecuta un retransmisor que se conecte a la base de datos como cliente de replicación, o que use la API de flujo de cambios de la base de datos, y lea los cambios confirmados del registro de transacciones. El retransmisor filtra las inserciones en la tabla de bandeja de salida, convierte cada una en un mensaje del intermediario, lo publica y luego registra hasta dónde ha leído (la posición en el registro) para poder reanudar después de un reinicio.

Los participantes son:

- **Servicio**: inserta las filas de negocio y las filas de la bandeja de salida en una sola transacción local. Nunca le habla al intermediario para estos mensajes.
- **Tabla de bandeja de salida**: guarda los mensajes: un ID, el tipo y el ID del agregado, el tipo de evento, la carga útil y los encabezados.
- **Registro de transacciones**: el registro durable y ordenado propio de la base de datos con los cambios confirmados; consulta [Registro de escritura anticipada](../registro-de-escritura-anticipada/).
- **Seguidor del registro (retransmisor de mensajes)**: lee el registro, filtra las inserciones en la bandeja de salida, las publica y guarda un punto de control de su posición. Debezium ejecutándose en Kafka Connect es un ejemplo muy extendido.
- **Intermediario de mensajes**: recibe los mensajes, típicamente particionados por ID de agregado para conservar el orden por agregado.
- **Consumidores**: procesan los mensajes, eliminando duplicados con un [Receptor idempotente](../receptor-idempotente/) porque la entrega es al menos una vez.

Cómo se relaciona con sus vecinos: la [Captura de datos de cambios](../captura-de-datos-de-cambios/) es la técnica general de transmitir los cambios de la base de datos desde el registro. El seguimiento del registro de transacciones es CDC aplicada a una tabla, la bandeja de salida, cuyas filas son mensajes diseñados a propósito en lugar de cambios en bruto de las tablas. El [Publicador por sondeo](../publicador-por-sondeo/) es la otra forma de retransmitir la misma bandeja de salida, que cambia latencia y carga por simplicidad.

## Estructura

```mermaid
sequenceDiagram
    participant S as Order service
    participant DB as PostgreSQL
    participant L as Log tailer
    participant B as Kafka
    participant C as Consumer
    S->>DB: BEGIN; INSERT order; INSERT outbox; COMMIT
    DB-->>L: committed change from WAL (outbox insert)
    L->>B: publish OrderCreated (key = orderId)
    B-->>L: ack
    L->>DB: confirm log position (LSN)
    B->>C: deliver OrderCreated
    C->>C: deduplicate by message ID, then handle
```

El servicio confirma una sola vez, en su propia base de datos. La base de datos escribe la confirmación en su registro, como siempre lo hace. El seguidor recibe la inserción confirmada en la bandeja de salida, la publica, espera el acuse del intermediario y solo entonces confirma la posición en el registro. Si el seguidor se cae antes de confirmar, vuelve a leer desde la última posición confirmada, así que no se pierde nada y algunos mensajes pueden publicarse dos veces.

## Ejemplo

El lado del servicio es ordinario: una transacción escribe el pedido y su fila en la bandeja de salida. El retransmisor de abajo consume un flujo de replicación lógica decodificado. La interfaz `ChangeStream` representa el decodificador que uses (por ejemplo, una biblioteca cliente de `pgoutput`, o Debezium si prefieres no escribir el seguidor en absoluto); la publicación usa la API del productor de KafkaJS.

```typescript
import type { Pool } from "pg";
import type { Producer } from "kafkajs";
import { randomUUID } from "node:crypto";

// Service side: business row and message in one local transaction.
export async function createOrder(pool: Pool, customerId: string, totalCents: number): Promise<string> {
  const orderId = randomUUID();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(
      "INSERT INTO orders (id, customer_id, total_cents, status) VALUES ($1, $2, $3, 'created')",
      [orderId, customerId, totalCents],
    );
    await client.query(
      `INSERT INTO outbox (id, aggregate_type, aggregate_id, event_type, payload)
       VALUES ($1, 'order', $2, 'OrderCreated', $3)`,
      [randomUUID(), orderId, JSON.stringify({ orderId, customerId, totalCents })],
    );
    await client.query("COMMIT");
    return orderId;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

// Relay side: tail the log, publish outbox inserts, then confirm the position.
export interface RowInsert {
  lsn: bigint;                       // log sequence number of the commit
  table: string;
  row: Record<string, string | null>;
}

export interface ChangeStream {
  start(fromLsn: bigint | null): AsyncIterable<RowInsert[]>; // one batch per transaction
  confirm(lsn: bigint): Promise<void>; // lets the database recycle older WAL
}

export class OutboxLogTailer {
  constructor(
    private readonly changes: ChangeStream,
    private readonly producer: Producer,
    private readonly topicFor: (aggregateType: string) => string,
  ) {}

  async run(resumeFrom: bigint | null): Promise<void> {
    for await (const transaction of this.changes.start(resumeFrom)) {
      const outboxRows = transaction.filter((change) => change.table === "outbox");
      if (outboxRows.length > 0) {
        await this.producer.send({
          topic: this.topicFor(outboxRows[0].row.aggregate_type ?? "unknown"),
          messages: outboxRows.map(({ row }) => ({
            key: row.aggregate_id,            // same key, same partition, same order
            value: row.payload,
            headers: { messageId: row.id ?? "", eventType: row.event_type ?? "" },
          })),
        });
      }
      // Confirm only after the broker has acknowledged.
      const last = transaction.at(-1);
      if (last) await this.changes.confirm(last.lsn);
    }
  }
}

// Usage
const tailer = new OutboxLogTailer(walStream, kafkaProducer, (type) => `${type}-events`);
await kafkaProducer.connect();
await tailer.run(await checkpoints.lastConfirmedLsn("order-outbox"));
```

`walStream`, `kafkaProducer` y `checkpoints` se crean al arrancar. Por brevedad, el ejemplo supone un tipo de agregado por transacción; un retransmisor de producción agrupa las filas por tema. Del lado de la base de datos crearías una publicación para la tabla de bandeja de salida y un slot de replicación lógica para el seguidor, y evitarías que el slot se quede muy atrás, porque PostgreSQL retiene el WAL hasta que el slot lo confirma. Muchos equipos borran las filas de la bandeja de salida poco después de insertarlas, o particionan la tabla y eliminan las particiones viejas, ya que el registro ya las capturó.

## Cuándo usarlo

- Usas una [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/) y necesitas una latencia baja o un rendimiento alto que el sondeo no puede dar de forma barata.
- Los consumidores necesitan los mensajes en orden de confirmación, al menos por agregado.
- La tabla de bandeja de salida está tan activa que las consultas de sondeo competirían con la carga de trabajo del negocio.
- Tu base de datos expone un registro o flujo de cambios admitido: la decodificación lógica de PostgreSQL, el binary log de MySQL, los change streams de MongoDB, DynamoDB Streams.
- Ya operas infraestructura de CDC, como Debezium en Kafka Connect, para otros propósitos.

## Cuándo no usarlo

- El volumen de mensajes es modesto y unos cientos de milisegundos de retraso están bien. Un [Publicador por sondeo](../publicador-por-sondeo/) es mucho más simple de construir, probar y operar.
- No puedes obtener privilegios de replicación ni acceso al registro, lo cual es común en algunos niveles de bases de datos administradas y en entornos restringidos.
- La base de datos no tiene una interfaz de registro de cambios estable y documentada. Analizar un formato de registro no documentado te ata a detalles internos que cambian entre versiones.
- Tu equipo no tiene experiencia operando slots de replicación, conectores o la retención del registro. Un slot atorado puede llenar el disco de una base de datos.
- Quieres transmitir los cambios en bruto de las tablas a otros sistemas en lugar de retransmitir mensajes deliberados. Eso es la [Captura de datos de cambios](../captura-de-datos-de-cambios/) general, con otras preocupaciones de diseño en torno al acoplamiento con el esquema.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Sin carga de sondeo en la base de datos | Específico de cada base de datos, y a menudo necesita privilegios de replicación elevados |
| Baja latencia: los mensajes fluyen en cuanto se confirman las transacciones | Un seguidor detenido hace que la base de datos retenga segmentos del registro, lo que puede agotar el disco |
| Publica en orden de confirmación, incluso entre transacciones concurrentes | Más infraestructura: conectores, almacenamiento de offsets, monitoreo |
| La aplicación solo inserta filas; no hay código de publicación en el servicio | Más difícil de probar localmente que un ciclo de sondeo simple |
| Escala a un rendimiento alto | La entrega es al menos una vez, así que los consumidores deben eliminar duplicados |

La tensión central está entre la simplicidad operativa y la eficiencia. El sondeo es fácil de razonar y se ejecuta en cualquier lugar donde se ejecute SQL, pero cuesta consultas, agrega latencia y se equivoca sutilmente en el orden bajo concurrencia. El seguimiento del registro acierta en el orden y la latencia reutilizando el propio registro de la base de datos, al precio de depender de maquinaria de bajo nivel y específica de cada base de datos que debe monitorearse con cuidado. Si ya operas herramientas de CDC, el precio ya está casi pagado. Si no, empieza con el sondeo y cambia cuando puedas medir la necesidad.

## Notas de implementación

- **Guarda el punto de control después de publicar.** Confirma la posición en el registro solo después de que el intermediario dé el acuse. El orden inverso pierde mensajes ante una caída.
- **Espera duplicados.** Incluye un ID de mensaje único en cada mensaje y haz idempotentes a los consumidores; consulta [Receptor idempotente](../receptor-idempotente/).
- **Usa el agregado como clave.** Usa el ID del agregado como clave de partición para que los eventos de un pedido se mantengan en orden.
- **Monitorea el retraso.** Alerta sobre la distancia entre la posición actual del registro y la posición confirmada del seguidor, y sobre el tamaño retenido del slot de replicación.
- **Planea para la pérdida del slot y la conmutación por error.** Los slots de replicación pueden no sobrevivir a una conmutación por error de la base de datos en todas las configuraciones. Conoce cómo se recupera tu seguidor, y espera una ráfaga de duplicados cuando lo haga.
- **Mantén estable el esquema de la bandeja de salida.** El seguidor depende de él. Versiona la carga útil, no la forma de la tabla.
- **Prefiere un seguidor existente.** El outbox event router de Debezium maneja el enrutamiento, las claves y los encabezados; escribir tu propio decodificador del registro rara vez vale la pena.

## Usos conocidos

- Debezium, una plataforma de CDC de código abierto, proporciona conectores para PostgreSQL, MySQL, MongoDB, SQL Server y otras, más una transformación outbox event router diseñada para este patrón.
- El framework Eventuate Tram de Chris Richardson incluye un servicio de CDC que sigue el binary log de MySQL o el WAL de PostgreSQL para retransmitir los mensajes de la bandeja de salida, y también puede sondear.
- Amazon DynamoDB Streams y los change streams de MongoDB exponen la misma capacidad como una API admitida, lo que hace del seguimiento del registro el retransmisor natural en esas bases de datos.
- Microsoft documenta una implementación de la bandeja de salida transaccional para Azure Cosmos DB que retransmite los documentos de la bandeja de salida usando el change feed de Cosmos DB.

## Patrones relacionados

- [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/): el patrón al que sirve este retransmisor.
- [Publicador por sondeo](../publicador-por-sondeo/): el retransmisor alternativo que consulta periódicamente la tabla de bandeja de salida.
- [Captura de datos de cambios](../captura-de-datos-de-cambios/): la técnica general; el seguimiento del registro es CDC enfocada en una bandeja de salida de mensajes deliberados.
- [Registro de escritura anticipada](../registro-de-escritura-anticipada/): el mecanismo de la base de datos que lee el seguidor.
- [Receptor idempotente](../receptor-idempotente/): maneja los duplicados que produce la retransmisión de al menos una vez.
- [Fuente de eventos](../fuente-de-eventos/): cuando el almacén de eventos es la base de datos, seguir su registro publica los eventos.
- [Saga](../saga/): los participantes de una saga dependen de una publicación confiable de eventos y comandos.
- [Intermediario de mensajes](../intermediario-de-mensajes/): el destino de los mensajes retransmitidos.

## Referencias y lecturas adicionales

- Chris Richardson, *Microservices Patterns*, Manning, 2018, capítulo 3, sección sobre la mensajería transaccional. <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, «Pattern: Transaction log tailing», microservices.io. <https://microservices.io/patterns/data/transaction-log-tailing.html>
- Chris Richardson, «Pattern: Transactional outbox», microservices.io. <https://microservices.io/patterns/data/transactional-outbox.html>
- Documentación de Debezium, «Outbox Event Router». <https://debezium.io/documentation/reference/stable/transformations/outbox-event-router.html>
- Documentación de PostgreSQL, «Logical Decoding». <https://www.postgresql.org/docs/current/logicaldecoding.html>
- Documentación de MongoDB, «Change Streams». <https://www.mongodb.com/docs/manual/changeStreams/>
- Amazon Web Services, «Change data capture for DynamoDB Streams», Amazon DynamoDB Developer Guide. <https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/Streams.html>
- Microsoft, «Implement the Transactional Outbox pattern by using Azure Cosmos DB», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/best-practices/transactional-outbox-cosmos>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017, capítulo 11, «Stream Processing».
- Wikipedia, «Change data capture». <https://en.wikipedia.org/wiki/Change_data_capture>
