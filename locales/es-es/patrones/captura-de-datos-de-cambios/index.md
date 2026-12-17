---
title: Captura de datos de cambios
slug: captura-de-datos-de-cambios
category: data
kind: pattern
summary: Convierte cada inserción, actualización y borrado confirmado en una base de datos en un flujo ordenado de eventos de cambio que otros sistemas pueden consumir.
aliases:
  - CDC
  - Captura de cambios basada en el registro
  - Change Data Capture
  - Log-based change capture
tags:
  - data-integration
  - streaming
  - databases
  - event-driven
related:
  - seguimiento-del-registro-de-transacciones
  - bandeja-de-salida-transaccional
  - publicador-por-sondeo
  - fuente-de-eventos
  - registro-de-escritura-anticipada
  - extraer-transformar-cargar
  - transferencia-de-estado-transportada-por-eventos
  - receptor-idempotente
---
# Captura de datos de cambios

## Resumen

La captura de datos de cambios (CDC) observa una base de datos y emite un evento por cada cambio confirmado en las filas que te importan, en el orden de confirmación. La forma más robusta lee el propio registro de transacciones de la base de datos, así que ve cada escritura, de cualquier aplicación, sin cambiar el código que escribe. Los sistemas río abajo, como los índices de búsqueda, las cachés, los almacenes de datos y otros servicios, se suscriben al flujo y se mantienen al día.

## También conocido como

CDC, captura de cambios basada en el registro (log-based change capture). También existen variantes basadas en triggers y en consultas, y los nombres específicos de cada base de datos incluyen decodificación lógica (logical decoding, PostgreSQL), replicación del binlog (MySQL), flujos de cambios (change streams, MongoDB) y fuentes de cambios (change feeds, Azure Cosmos DB).

## Intención

Hacer que los cambios que ya ocurren en un sistema de registro estén disponibles como un flujo de eventos ordenado y confiable, para que los datos derivados puedan mantenerse al día de forma continua sin escrituras dobles, exportaciones por lotes ni modificaciones a cada escritor.

## Problema

Un marketplace guarda sus publicaciones de productos en PostgreSQL. Otros tres sistemas necesitan saber cuándo cambian las publicaciones: el clúster de búsqueda, una caché de Redis frente a la API de publicaciones y el almacén de datos que usa el equipo de precios.

El primer enfoque son las escrituras dobles: después de cada `UPDATE listings`, el servicio de publicaciones también llama al motor de búsqueda y borra la clave de la caché. Funciona hasta que deja de funcionar. Cuando el motor de búsqueda agota su tiempo de espera, la confirmación en la base de datos ya ocurrió, así que la búsqueda ahora muestra el precio viejo. Un servicio de herramientas para vendedores y un proceso nocturno de ajuste de precios también escriben directamente en `listings`, y ninguno sabe de la búsqueda ni de la caché. La clientela ve en la búsqueda artículos que se retiraron hace horas.

El segundo enfoque es una exportación [ETL](https://en.wikipedia.org/wiki/Extract,_transform,_load) nocturna: `SELECT * FROM listings WHERE updated_at > :last_run`. Se pierde por completo los borrados (las filas borradas no tienen `updated_at`), se pierde las actualizaciones cuyo código olvidó tocar `updated_at`, y el almacén de datos va un día atrás. Ejecutarla cada minuto en su lugar machaca la base de datos con recorridos completos.

Cada uno de estos cambios ya está registrado, de forma confiable y en orden, en el [registro de escritura anticipada](https://en.wikipedia.org/wiki/Write-ahead_logging) de la base de datos. La base de datos lo usa para recuperarse de fallos y para la replicación. El problema es llegar a él.

## Contexto y fuerzas

- **Varios sistemas derivan datos de una sola fuente.** La búsqueda, las cachés, la analítica y otros servicios necesitan cada uno su propia vista.
- **Las escrituras dobles no son atómicas.** Escribir en una base de datos y luego en otro sistema desde el código de aplicación los deja inconsistentes cada vez que falla la segunda escritura.
- **No todos los escritores están bajo tu control.** Los procesos por lotes, los scripts de administración y otros servicios escriben directamente en las tablas.
- **Los borrados y cada actualización intermedia importan** para algunos consumidores, como la auditoría y el historial del almacén de datos.
- **La frescura importa.** Minutos o segundos, no un lote nocturno.
- **La base de datos de origen no debe sufrir.** Las consultas de sondeo agregan carga; leer el registro es mucho más barato.
- **Los esquemas de las tablas son detalles internos.** Exponerlos a muchos consumidores acopla a esos consumidores con el modelo de datos de la fuente.

## Solución

Conecta un conector de CDC a la base de datos de origen. El conector lee el registro de transacciones mediante la interfaz de replicación de la base de datos, decodifica cada cambio confirmado en un evento estructurado y publica los eventos en un registro durable y ordenado como Apache Kafka, particionado por clave primaria para que todos los cambios de una fila se mantengan en orden. Los consumidores leen a su propio ritmo, rastrean sus propias posiciones y aplican los cambios de forma idempotente.

Un evento de cambio normalmente contiene:

- **Operación**: crear, actualizar, borrar o lectura de instantánea.
- **Imágenes de antes y después** de la fila (la imagen de antes depende de la configuración de la base de datos).
- **Posición en la fuente**: el número de secuencia del registro o la posición del binlog, que da el orden y permite reanudar.
- **Metadatos**: la tabla, el ID de la transacción y la marca de tiempo de la confirmación.

Los participantes son:

- **Base de datos de origen**: el sistema de registro, configurado para retener y exponer su registro para la replicación.
- **Conector de CDC**: lee el registro, toma una instantánea inicial consistente de las filas existentes y emite eventos de cambio, recordando su posición entre reinicios.
- **Registro de cambios**: el flujo de eventos durable y particionado.
- **Consumidores**: indexadores, invalidadores de caché, cargadores del almacén de datos y otros servicios que aplican los cambios de forma idempotente.

Hay tres formas de capturar los cambios, y no son igual de buenas. **La CDC basada en el registro** lee el registro de transacciones: completa, ordenada, con poca sobrecarga, y ve los borrados. **La CDC basada en triggers** escribe los cambios en una tabla sombra desde triggers de la base de datos: completa, y agrega sobrecarga de escritura a cada transacción. **La CDC basada en consultas** sondea las filas con una marca de tiempo más nueva: simple, y se pierde los borrados y las actualizaciones intermedias. Esta página trata sobre todo de la CDC basada en el registro.

Ten claro cómo se relaciona la CDC con sus vecinos. [Seguimiento del registro de transacciones](../seguimiento-del-registro-de-transacciones/) es el patrón de microservicios que usa este mismo mecanismo para publicar los mensajes que un servicio escribió en una tabla de bandeja de salida; es CDC aplicada a una [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/). La diferencia importa: la CDC sobre las tablas de negocio expone el esquema de la tabla como un contrato público, mientras que la CDC sobre una bandeja de salida publica eventos que el servicio diseñó a propósito. [Publicador por sondeo](../publicador-por-sondeo/) es la alternativa basada en consultas. [Fuente de eventos](../fuente-de-eventos/) hace de los eventos la fuente de verdad; la CDC deriva los eventos a partir del estado, que sigue siendo la fuente de verdad.

## Estructura

```mermaid
flowchart LR
    W1[Listing service] -->|SQL writes| DB[(PostgreSQL)]
    W2[Repricing job] -->|SQL writes| DB
    DB -->|write-ahead log via logical replication| C[CDC connector]
    C -->|change events keyed by row| K[[Change log topic]]
    K --> S[Search indexer]
    K --> R[Cache invalidator]
    K --> WH[Warehouse loader]
```

Quienes escriben no hacen nada especial; confirman en la base de datos. El conector lee los cambios confirmados del registro, incluidas las escrituras del proceso de ajuste de precios, y los publica en orden de confirmación. Cada consumidor guarda su propio desplazamiento, así que un cargador lento del almacén de datos no retrasa la búsqueda, y un consumidor nuevo puede empezar a partir de una instantánea fresca.

## Ejemplo

Los eventos de abajo siguen la forma de sobre que usa Debezium, una plataforma de CDC de código abierto muy usada: `before`, `after`, `op` y un bloque `source` con la posición en el registro. El consumidor mantiene un índice de búsqueda y una caché sincronizados con la tabla `listings`.

```typescript
type Op = "c" | "u" | "d" | "r"; // create, update, delete, snapshot read

interface ListingRow {
  id: string;
  seller_id: string;
  title: string;
  price_cents: number;
  status: "active" | "paused" | "removed";
}

interface ChangeEvent<Row> {
  before: Row | null;
  after: Row | null;
  op: Op;
  ts_ms: number;
  source: { table: string; lsn: number; txId: number; snapshot?: string };
}

// The consumer abstraction: at-least-once delivery, ordered per key.
interface ChangeRecord<Row> {
  key: string;
  value: ChangeEvent<Row> | null; // null value is a tombstone that follows a delete
  commit(): Promise<void>;
}

interface SearchIndex {
  // Applies the document only if sourceLsn is newer than the stored one.
  upsertIfNewer(doc: { id: string; title: string; priceCents: number; sellerId: string; sourceLsn: number }): Promise<void>;
  deleteIfNewer(id: string, sourceLsn: number): Promise<void>;
}

interface Cache {
  delete(key: string): Promise<void>;
}

export class ListingChangeConsumer {
  constructor(
    private readonly search: SearchIndex,
    private readonly cache: Cache,
  ) {}

  async handle(record: ChangeRecord<ListingRow>): Promise<void> {
    const event = record.value;
    if (event !== null) await this.apply(event);
    await record.commit(); // only after the change is applied, so a crash means redelivery, not loss
  }

  private async apply(event: ChangeEvent<ListingRow>): Promise<void> {
    const lsn = event.source.lsn;
    const row = event.after ?? event.before;
    if (!row) return; // nothing usable, for example a delete without a before image configured

    await this.cache.delete(`listing:${row.id}`);

    const after = event.op === "d" ? null : event.after;
    if (!after || after.status !== "active") {
      await this.search.deleteIfNewer(row.id, lsn);
      return;
    }
    await this.search.upsertIfNewer({
      id: after.id,
      title: after.title,
      priceCents: after.price_cents,
      sellerId: after.seller_id,
      sourceLsn: lsn,
    });
  }
}

// Wiring with a generic consumer loop:
export async function runListingIndexer(
  records: AsyncIterable<ChangeRecord<ListingRow>>,
  consumer: ListingChangeConsumer,
): Promise<void> {
  for await (const record of records) {
    await consumer.handle(record);
  }
}
```

Varios detalles cargan con la corrección aquí. El consumidor confirma su posición solo después de aplicar un cambio, así que obtiene entrega al menos una vez. Como hay reentregas, ambas operaciones del índice son condicionales al número de secuencia del registro, lo que las hace seguras de repetir y seguras si una instantánea repite filas que el índice ya tiene (un [Receptor idempotente](../receptor-idempotente/)). Una publicación pausada por el proceso de ajuste de precios desaparece de la búsqueda aunque ese proceso no sepa nada de la búsqueda. Y la caché se invalida en lugar de actualizarse, lo que mantiene simple a este consumidor y le deja el rellenado al camino de lectura. En producción, revisa cómo codifica tu conector las posiciones grandes del registro; algunas son valores de 64 bits que deberías comparar como `bigint` o como cadenas.

## Cuándo usarlo

- Varios sistemas río abajo (búsqueda, cachés, almacenes de datos, otros servicios) deben mantenerse sincronizados con una base de datos, y las escrituras dobles han resultado poco confiables.
- Escritores que no controlas modifican las tablas de origen, así que los ganchos a nivel de aplicación no pueden ver cada cambio.
- Necesitas los borrados y las actualizaciones intermedias, no solo el estado más reciente, por ejemplo, para la auditoría o el historial del almacén de datos.
- Quieres una propagación casi en tiempo real con una carga mínima sobre la base de datos de origen.
- Estás migrando datos entre sistemas, por ejemplo, durante una migración al estilo estrangulador, y necesitas que el almacén nuevo siga al viejo de forma continua.

## Cuándo no usarlo

- Los consumidores río abajo necesitan eventos de negocio con significado («OrderShipped»), no diferencias de filas. Publica eventos de dominio mediante una [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/) en su lugar, o aplica la CDC solo a la tabla de la bandeja de salida.
- Estarías exponiendo tablas internas a otros equipos como un contrato implícito. Cada cambio de nombre de columna se vuelve un cambio incompatible para ellos.
- Tu base de datos o tu hospedaje no te dan acceso al registro de transacciones, y los triggers agregarían una sobrecarga de escritura inaceptable.
- Un lote diario de verdad es suficiente. Los procesos de [Extraer, transformar, cargar](../extraer-transformar-cargar/) son más simples de operar que un pipeline de streaming.
- Hay un solo consumidor, en el mismo servicio, que puede actualizarse en la misma transacción. Haz eso en su lugar.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Captura cada cambio confirmado, de cada escritor, sin cambios en la aplicación | Agrega conectores, una plataforma de registros y consumidores que operar |
| Los cambios llegan en orden de confirmación, en segundos | Expone la estructura física de las tablas; los cambios de esquema se propagan a los consumidores |
| Poca carga sobre la fuente comparada con el sondeo | La retención del registro y los slots de replicación deben gestionarse, o el disco de la fuente puede llenarse |
| Elimina las escrituras dobles y sus inconsistencias | Los eventos describen filas, no intenciones; los consumidores deben inferir el significado |
| Los consumidores están desacoplados y pueden repetir o reconstruir a partir de una instantánea | La entrega al menos una vez requiere consumidores idempotentes y conscientes del orden |

La tensión central está entre la completitud y el acoplamiento. La CDC basada en el registro lo ve todo, que es exactamente por lo que es tan útil para mantener correctos los datos derivados. También publica tu esquema interno, que es exactamente por lo que es riesgosa como contrato de integración entre equipos. Usa libremente la CDC sobre tablas crudas para los datos de los que eres dueño y que derivas tú mismo (tu propio índice de búsqueda, tu propia caché, tus propias tablas del almacén de datos), y pon un contrato de eventos diseñado a propósito, normalmente una bandeja de salida, entre tú y otros equipos.

## Notas de implementación

- **Planea la instantánea inicial.** Los conectores leen las filas existentes antes de transmitir; para tablas grandes, eso tarda horas y debe coordinarse con la retención del registro para que no se pierda ningún cambio en medio.
- **Vigila los slots de replicación y la retención del registro.** En PostgreSQL, un slot de replicación lógica inactivo impide que el servidor descarte los segmentos viejos del registro, y el uso de disco crece hasta que el slot se consume o se elimina.
- **Configura a propósito las imágenes de antes.** Algunas bases de datos incluyen solo la clave primaria en la imagen de antes de las actualizaciones y los borrados a menos que se configuren de otra forma.
- **Usa la clave primaria como clave de los eventos** para que cada cambio de una fila caiga en la misma partición, en orden.
- **Maneja la evolución del esquema.** Usa un registro de esquemas o un [Lector tolerante](../lector-tolerante/) del lado del consumidor, y anuncia los cambios de columnas como cualquier otro cambio de API.
- **Haz a los consumidores idempotentes y conscientes del orden**, usando las posiciones del registro o las versiones de las filas, como en el ejemplo.
- **Filtra y transforma cerca de la fuente.** Quita las columnas que los consumidores no deberían ver, como los datos personales, en la configuración del conector en lugar de en cada consumidor.
- **Monitorea el retraso de extremo a extremo** desde el momento de la confirmación hasta el momento en que el consumidor aplica el cambio, no solo la salud del conector.

## Usos conocidos

- Debezium proporciona conectores de CDC basados en el registro para PostgreSQL, MySQL, SQL Server, MongoDB, Oracle y otros, que normalmente se ejecutan sobre Kafka Connect.
- PostgreSQL expone los cambios confirmados mediante la decodificación lógica y los slots de replicación, sobre los que se construyen las herramientas de CDC.
- Microsoft SQL Server tiene una captura de datos de cambios integrada que registra los cambios del registro de transacciones en tablas de cambios.
- Amazon DynamoDB Streams, los change streams de MongoDB y el change feed de Azure Cosmos DB ofrecen flujos de cambios al estilo CDC como funciones de la base de datos.
- LinkedIn construyó y liberó como código abierto Databus, un sistema de CDC para propagar los cambios de la base de datos a consumidores río abajo como los índices de búsqueda y las cachés.

## Patrones relacionados

- [Seguimiento del registro de transacciones](../seguimiento-del-registro-de-transacciones/): CDC aplicada a una tabla de bandeja de salida para publicar mensajes de forma confiable.
- [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/): registra los eventos previstos en la misma transacción que el cambio de estado; la CDC es una forma común de retransmitirlos.
- [Publicador por sondeo](../publicador-por-sondeo/): la alternativa basada en consultas, más simple y menos completa.
- [Fuente de eventos](../fuente-de-eventos/): guarda los eventos como la fuente de verdad en lugar de derivarlos del estado.
- [Registro de escritura anticipada](../registro-de-escritura-anticipada/): el mecanismo de la base de datos que lee la CDC basada en el registro.
- [Extraer, transformar, cargar](../extraer-transformar-cargar/): movimiento de datos por lotes, que la CDC suele reemplazar por frescura.
- [Transferencia de estado transportada por eventos](../transferencia-de-estado-transportada-por-eventos/): los eventos de CDC a menudo llevan el estado completo de la fila, lo que permite que los consumidores mantengan copias locales.
- [Receptor idempotente](../receptor-idempotente/): requerido del lado del consumidor porque la entrega es al menos una vez.

## Referencias y lecturas adicionales

- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017. El capítulo 11 cubre la captura de datos de cambios y su relación con la fuente de eventos. <https://dataintensive.net/>
- Martin Kleppmann, «Turning the database inside-out with Apache Samza», blog de Confluent, 2015. <https://www.confluent.io/blog/turning-the-database-inside-out-with-apache-samza/>
- Jay Kreps, «The Log: What every software engineer should know about real-time data's unifying abstraction», blog de ingeniería de LinkedIn, 2013.
- Chris Richardson, «Pattern: Transaction log tailing», microservices.io. <https://microservices.io/patterns/data/transaction-log-tailing.html>
- Documentación de Debezium. <https://debezium.io/documentation/reference/stable/index.html>
- Documentación de PostgreSQL, «Logical Decoding». <https://www.postgresql.org/docs/current/logicaldecoding.html>
- Microsoft, «What is change data capture (CDC)?», documentación de SQL Server. <https://learn.microsoft.com/en-us/sql/relational-databases/track-changes/about-change-data-capture-sql-server>
- Amazon Web Services, «Change data capture for DynamoDB Streams», Amazon DynamoDB Developer Guide. <https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/Streams.html>
- Documentación de MongoDB, «Change Streams». <https://www.mongodb.com/docs/manual/changeStreams/>
- Wikipedia, «Change data capture». <https://en.wikipedia.org/wiki/Change_data_capture>
