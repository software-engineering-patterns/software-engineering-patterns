---
title: Publicador por sondeo
slug: publicador-por-sondeo
category: microservices
kind: pattern
summary: Publica los mensajes escritos en una tabla de bandeja de salida consultando periódicamente la tabla en busca de filas sin publicar, enviándolas al intermediario de mensajes y marcándolas como publicadas.
aliases:
  - Sondeador de la bandeja de salida
  - Retransmisor de mensajes por sondeo
  - Polling Publisher
  - Outbox Poller
  - Polling Message Relay
tags:
  - messaging
  - microservices
  - consistency
  - databases
related:
  - bandeja-de-salida-transaccional
  - seguimiento-del-registro-de-transacciones
  - receptor-idempotente
  - captura-de-datos-de-cambios
  - consumidor-por-sondeo
  - consumidores-en-competencia
  - entrega-garantizada
  - saga
---
# Publicador por sondeo

## Resumen

Un publicador por sondeo es el retransmisor de mensajes más simple para una [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/). Un proceso en segundo plano [sondea](https://en.wikipedia.org/wiki/Polling_(computer_science)) repetidamente la tabla de bandeja de salida en busca de mensajes que todavía no se han publicado, los envía al intermediario de mensajes y luego los marca como publicados o los borra. No necesita nada más que SQL ordinario, así que funciona con cualquier base de datos relacional, al coste de carga de consultas y un retraso de hasta un intervalo de sondeo.

## También conocido como

Sondeador de la bandeja de salida (Outbox Poller), retransmisor de mensajes por sondeo (Polling Message Relay).

## Intención

Mover al intermediario de mensajes, de forma fiable, los mensajes que un servicio confirmó en su tabla de bandeja de salida, usando solo consultas simples a la base de datos, para que cada mensaje confirmado termine publicándose al menos una vez.

## Problema

Un negocio pequeño de suscripciones opera un servicio de facturación sobre MySQL. Cuando se emite una factura, el servicio debe publicar `InvoiceIssued` para que el servicio de correo la envíe y el servicio de contabilidad la registre. El equipo ya aprendió por las malas que publicar justo después de la confirmación en la base de datos pierde eventos cuando el proceso muere entre ambas cosas, así que adoptó la [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/): la factura y una fila en la bandeja de salida se confirman juntas.

Ahora necesitan un retransmisor. Revisaron el [Seguimiento del registro de transacciones](../seguimiento-del-registro-de-transacciones/), pero su plan de MySQL gestionado restringe el acceso al binary log, nadie en el equipo ha operado un conector de CDC (captura de datos de cambios), y emiten unas 40 facturas por minuto. Un retransmisor que necesita un clúster dedicado, privilegios de replicación y supervisión nueva es mucha más maquinaria de la que merece el problema. Necesitan algo que se ejecute dentro del servicio que ya despliegan, que use la conexión a la base de datos que ya tienen y que cualquier persona ingeniera pueda leer en cinco minutos.

## Contexto y fuerzas

- **Confiabilidad.** No se puede perder ningún mensaje confirmado, aunque el retransmisor se caiga a la mitad de un lote.
- **Simplicidad.** El retransmisor debería ser fácil de construir, probar y operar con las habilidades y la infraestructura existentes.
- **Portabilidad.** Debería funcionar en cualquier base de datos SQL, incluidos los servicios gestionados que esconden sus registros.
- **Latencia.** Los mensajes deberían llegar razonablemente pronto, aunque no necesariamente en milisegundos.
- **Carga de la base de datos.** Cada sondeo es una consulta contra la base de datos primaria.
- **Concurrencia.** Varias instancias del servicio pueden ejecutar el retransmisor a la vez; no deben pisarse entre sí.
- **Orden.** Los consumidores pueden necesitar en orden los mensajes de la misma entidad.

## Solución

Ejecuta un bucle, normalmente dentro del proceso del servicio o como un pequeño worker junto a él, que haga esto en cada intervalo:

1. Inicia una transacción.
2. Selecciona un lote de filas sin publicar de la bandeja de salida, las más antiguas primero, bloqueándolas para que otras instancias del retransmisor se las salten (`FOR UPDATE SKIP LOCKED` en PostgreSQL y MySQL 8).
3. Publica cada fila en el intermediario y espera el acuse.
4. Marca las filas como publicadas (o bórralas).
5. Confirma.

Si el retransmisor se cae después de publicar y antes de confirmar, las filas se quedan sin publicar y se enviarán de nuevo en la siguiente pasada. Por lo tanto la entrega es al menos una vez, y los consumidores deben ser idempotentes.

Los participantes son:

- **Servicio**: inserta las filas de negocio y las filas de la bandeja de salida en la misma transacción local.
- **Tabla de bandeja de salida**: la cola de mensajes pendientes, con un índice que hace barato encontrar «el más antiguo sin publicar».
- **Publicador por sondeo**: el bucle que lee, publica y marca las filas.
- **Intermediario de mensajes**: recibe los mensajes.
- **Consumidores**: eliminan duplicados por ID de mensaje, siguiendo el [Receptor idempotente](../receptor-idempotente/).

No confundas esto con el [Consumidor por sondeo](../consumidor-por-sondeo/), el patrón de mensajería donde un receptor extrae mensajes de un canal cuando está listo. El publicador por sondeo está del lado que envía y sondea una tabla de la base de datos, no un canal de mensajes. Comparado con el [Seguimiento del registro de transacciones](../seguimiento-del-registro-de-transacciones/), que lee el propio registro de la base de datos, el publicador por sondeo cambia latencia, rendimiento y orden estricto de confirmación por simplicidad y portabilidad.

## Estructura

```mermaid
sequenceDiagram
    participant S as Billing service
    participant DB as Database
    participant P as Polling publisher
    participant B as Broker
    S->>DB: BEGIN; INSERT invoice; INSERT outbox row; COMMIT
    loop every interval
        P->>DB: BEGIN; SELECT unpublished rows FOR UPDATE SKIP LOCKED
        DB-->>P: batch of rows
        P->>B: publish each message
        B-->>P: ack
        P->>DB: UPDATE outbox SET published_at = now(); COMMIT
    end
```

El servicio solo escribe en su base de datos. El publicador despierta, reclama un lote de filas bajo bloqueos de fila, las publica y las marca en la misma transacción que mantiene los bloqueos. Una segunda instancia del publicador que se ejecuta de forma concurrente se salta las filas bloqueadas y reclama el siguiente lote, así que las instancias comparten el trabajo al estilo de los [Consumidores en competencia](../consumidores-en-competencia/).

## Ejemplo

Este publicador usa node-postgres y KafkaJS. Sondea rápido mientras hay trabajo acumulado y retrocede cuando la tabla está vacía, y puede ejecutarse de forma segura en cada instancia del servicio.

```typescript
import type { Pool } from "pg";
import type { Producer } from "kafkajs";

/*
CREATE TABLE outbox (
  id             uuid PRIMARY KEY,
  aggregate_type text        NOT NULL,
  aggregate_id   text        NOT NULL,
  event_type     text        NOT NULL,
  payload        jsonb       NOT NULL,
  created_at     timestamptz NOT NULL DEFAULT now(),
  published_at   timestamptz
);
CREATE INDEX outbox_unpublished ON outbox (created_at) WHERE published_at IS NULL;
*/

interface OutboxRow {
  id: string;
  aggregate_type: string;
  aggregate_id: string;
  event_type: string;
  payload: unknown;
}

export interface PollingPublisherOptions {
  batchSize: number;
  idleDelayMs: number;   // wait when nothing was found
  busyDelayMs: number;   // wait between full batches
}

export class PollingPublisher {
  private stopped = false;

  constructor(
    private readonly pool: Pool,
    private readonly producer: Producer,
    private readonly options: PollingPublisherOptions,
  ) {}

  async run(): Promise<void> {
    while (!this.stopped) {
      let published = 0;
      try {
        published = await this.publishBatch();
      } catch (error) {
        console.error("outbox publish failed; will retry", error);
      }
      const delay = published === this.options.batchSize ? this.options.busyDelayMs : this.options.idleDelayMs;
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }

  stop(): void {
    this.stopped = true;
  }

  async publishBatch(): Promise<number> {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const { rows } = await client.query<OutboxRow>(
        `SELECT id, aggregate_type, aggregate_id, event_type, payload
           FROM outbox
          WHERE published_at IS NULL
          ORDER BY created_at
          LIMIT $1
          FOR UPDATE SKIP LOCKED`,
        [this.options.batchSize],
      );
      if (rows.length === 0) {
        await client.query("COMMIT");
        return 0;
      }

      // Group by topic so each send is one request per topic.
      await this.producer.sendBatch({
        topicMessages: groupByTopic(rows).map(([topic, batch]) => ({
          topic,
          messages: batch.map((row) => ({
            key: row.aggregate_id,
            value: JSON.stringify(row.payload),
            headers: { messageId: row.id, eventType: row.event_type },
          })),
        })),
      });

      await client.query("UPDATE outbox SET published_at = now() WHERE id = ANY($1::uuid[])", [
        rows.map((row) => row.id),
      ]);
      await client.query("COMMIT");
      return rows.length;
    } catch (error) {
      await client.query("ROLLBACK"); // rows stay unpublished and are retried
      throw error;
    } finally {
      client.release();
    }
  }
}

function groupByTopic(rows: readonly OutboxRow[]): [string, OutboxRow[]][] {
  const groups = new Map<string, OutboxRow[]>();
  for (const row of rows) {
    const topic = `${row.aggregate_type}-events`;
    groups.set(topic, [...(groups.get(topic) ?? []), row]);
  }
  return [...groups.entries()];
}

// Usage: started alongside the HTTP server in every billing-service instance.
await kafkaProducer.connect();
const publisher = new PollingPublisher(pool, kafkaProducer, {
  batchSize: 100,
  idleDelayMs: 500,
  busyDelayMs: 0,
});
void publisher.run();
process.on("SIGTERM", () => publisher.stop());
```

`pool` y `kafkaProducer` son el pool de base de datos existente del servicio y un productor de KafkaJS. El índice parcial mantiene barata la consulta de «sin publicar» aun cuando la tabla guarda millones de filas publicadas. Un proceso de mantenimiento aparte borra las filas publicadas hace más de unos cuantos días, lo que mantiene pequeña la tabla y deja un rastro de auditoría corto para depurar.

## Cuándo usarlo

- Usas una [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/) y el volumen de mensajes es de bajo a moderado, digamos hasta cientos de mensajes por segundo.
- Un retraso de cientos de milisegundos a unos cuantos segundos es aceptable.
- No puedes o no quieres acceder al registro de transacciones de la base de datos (bases de datos gestionadas, privilegios limitados, sin experiencia en CDC).
- Quieres que el retransmisor viva en el código del propio servicio, probado con sus pruebas de integración ordinarias.
- Estás empezando con la bandeja de salida y quieres el retransmisor correcto más simple, con la opción de pasar al seguimiento del registro después.

## Cuándo no usarlo

- El rendimiento es lo bastante alto como para que las consultas de sondeo compitan de forma notable con la carga de trabajo del negocio.
- Los consumidores necesitan un orden de confirmación global estricto. Las transacciones concurrentes pueden confirmarse fuera del orden de `created_at`, y varias instancias del publicador intercalan lotes.
- Los requisitos de latencia son de pocos milisegundos. Sondear más rápido sobre todo quema capacidad de la base de datos.
- Ya operas infraestructura de CDC; el [Seguimiento del registro de transacciones](../seguimiento-del-registro-de-transacciones/) entonces sale casi gratis y es estrictamente mejor en latencia y orden.
- No hay ninguna bandeja de salida y solo quieres transmitir los cambios de una tabla a otro sistema. Eso es la [Captura de datos de cambios](../captura-de-datos-de-cambios/).

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Funciona con cualquier base de datos SQL y con privilegios ordinarios | Agrega una carga constante de consultas a la base de datos primaria |
| Simple de construir, leer, probar y depurar | Latencia de hasta un intervalo de sondeo |
| Se ejecuta dentro del servicio existente; sin infraestructura nueva | El orden es aproximado, sobre todo con varias instancias del publicador |
| Los bloqueos de fila con `SKIP LOCKED` permiten que todas las instancias compartan el trabajo | La tabla de bandeja de salida necesita mantenimiento para mantenerse pequeña y rápida |
| La gestión de fallos se reduce a transacciones y reintentos simples | La entrega es al menos una vez, así que los consumidores deben eliminar duplicados |

La tensión central está entre la simplicidad y la eficiencia. El publicador por sondeo le pregunta a la base de datos «¿algo nuevo?» una y otra vez, lo cual es un desperdicio cuando la respuesta normalmente es no y demasiado lento cuando la respuesta es «mucho». A cambio, no necesita privilegios, ni conectores, ni habilidades operativas nuevas. Para la mayoría de los servicios que publican volúmenes modestos, ese intercambio es excelente. Mide el coste de las consultas y la latencia de punta a punta, y pasa al seguimiento del registro cuando los números lo digan, no antes.

## Notas de implementación

- **Publica y luego marca, en una sola transacción.** Marcar primero y publicar después pierde mensajes ante una caída. Mantener los bloqueos de fila hasta la confirmación evita que los publicadores concurrentes envíen dos veces en el caso normal.
- **Indexa para la consulta.** Un índice parcial sobre las filas sin publicar (o una tabla de pendientes aparte) mantiene barato el sondeo a medida que crece la tabla.
- **Retrocede cuando no haya trabajo.** Los retrasos adaptativos reducen la carga en los periodos tranquilos sin dañar el rendimiento durante las ráfagas.
- **Conserva el orden por entidad cuando se necesite.** Usa el ID del agregado como clave de partición del intermediario. Si importa el orden estricto por agregado con varias instancias, ejecuta un solo publicador (elegido con un arrendamiento o un bloqueo consultivo) o reclama las filas por agregado.
- **Espera duplicados.** Cada mensaje lleva un ID único; los consumidores registran los IDs procesados, como en el [Receptor idempotente](../receptor-idempotente/).
- **Vigila el trabajo acumulado.** Alerta sobre la cantidad y la antigüedad de la fila sin publicar más antigua. Un trabajo acumulado que crece es la primera señal de una caída del intermediario o de un publicador atascado.
- **Gestiona los mensajes venenosos.** Si una fila siempre falla al publicarse (demasiado grande, tema inválido), registra el error y sepárala en lugar de bloquear el lote para siempre.
- **No mantengas transacciones abiertas durante esperas largas.** Usa un tiempo de espera del intermediario para que un intermediario lento no mantenga bloqueos y conexiones abiertos de forma indefinida.

## Usos conocidos

- El framework Eventuate Tram de Chris Richardson admite un modo de sondeo para su servicio de CDC como alternativa al seguimiento del registro.
- La funcionalidad de bandeja de salida de NServiceBus guarda los mensajes salientes en la base de datos de negocio en la misma transacción y los despacha después, un diseño estrechamente relacionado integrado en el framework.
- Muchos equipos implementan el publicador por sondeo directamente en sus servicios con consultas `SKIP LOCKED` de PostgreSQL o MySQL, por eso la documentación de ambas bases de datos describe `SKIP LOCKED` como adecuado para tablas tipo cola.

## Patrones relacionados

- [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/): el patrón que completa este retransmisor.
- [Seguimiento del registro de transacciones](../seguimiento-del-registro-de-transacciones/): el retransmisor alternativo que lee el registro de la base de datos; mejor latencia y orden, más maquinaria.
- [Receptor idempotente](../receptor-idempotente/): requerido del lado que consume porque la entrega es al menos una vez.
- [Captura de datos de cambios](../captura-de-datos-de-cambios/): la técnica general de transmitir los cambios de la base de datos, que el seguimiento del registro aplica a la bandeja de salida.
- [Consumidor por sondeo](../consumidor-por-sondeo/): un patrón distinto que sondea un canal de mensajes del lado que recibe.
- [Consumidores en competencia](../consumidores-en-competencia/): describe cómo varias instancias del publicador comparten la bandeja de salida usando bloqueos de fila.
- [Entrega garantizada](../entrega-garantizada/): la propiedad que proporcionan juntos la bandeja de salida y el retransmisor.
- [Saga](../saga/): los pasos de una saga dependen de una publicación fiable de sus eventos y comandos.

## Referencias y lecturas adicionales

- Chris Richardson, *Microservices Patterns*, Manning, 2018, capítulo 3, sección sobre la mensajería transaccional. <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, «Pattern: Polling publisher», microservices.io. <https://microservices.io/patterns/data/polling-publisher.html>
- Chris Richardson, «Pattern: Transactional outbox», microservices.io. <https://microservices.io/patterns/data/transactional-outbox.html>
- Documentación de PostgreSQL, «SELECT», sección sobre la cláusula de bloqueo y `SKIP LOCKED`. <https://www.postgresql.org/docs/current/sql-select.html>
- Microsoft, «Implement the Transactional Outbox pattern by using Azure Cosmos DB», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/best-practices/transactional-outbox-cosmos>
- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns*, Addison-Wesley, 2003, «Guaranteed Delivery» y «Polling Consumer».
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017, capítulo 11, «Stream Processing».
- Wikipedia, «Polling (computer science)». <https://en.wikipedia.org/wiki/Polling_(computer_science)>
