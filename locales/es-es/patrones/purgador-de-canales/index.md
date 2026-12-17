---
title: Purgador de canales
slug: purgador-de-canales
category: enterprise-integration
kind: pattern
summary: Quita a propósito los mensajes no deseados o sobrantes de un canal, para que las pruebas empiecen limpias y un sistema reiniciado no procese trabajo obsoleto.
aliases:
  - Purgador de colas
  - Channel Purger
  - Queue Purger
tags:
  - messaging
  - system-management
  - testing
  - operations
related:
  - expiración-de-mensajes
  - canal-de-mensajes-muertos
  - canal-de-mensajes-inválidos
  - filtro-de-mensajes
  - bus-de-control
  - mensaje-de-prueba
  - almacén-de-mensajes
  - canal-punto-a-punto
---
# Purgador de canales

## Resumen

Un purgador de canales es una pequeña herramienta o componente que borra mensajes de un canal, ya sea todos o los que cumplen una regla. Lo usas para darles a las pruebas un estado inicial conocido, para limpiar el trabajo obsoleto después de una caída o para quitar mensajes que nunca debieron enviarse. Existe porque los canales persistentes son muy buenos para conservar mensajes, incluidos los que ya no quieres.

## También conocido como

Purgador de colas (Queue Purger). La mayoría de los brokers exponen la operación básica como «purge queue».

## Intención

Evitar que los mensajes sobrantes en un canal perturben una prueba o un sistema en ejecución, quitándolos de forma deliberada y visible en lugar de dejar que algún consumidor se tropiece con ellos.

## Problema

Hohpe y Woolf encontraron este patrón por las malas. Mientras construían un ejemplo simple de solicitud-respuesta, su solicitante seguía recibiendo una respuesta que no correspondía a la solicitud que acababa de enviar. Una ejecución anterior se había caído después de que el respondedor contestó, así que la respuesta antigua seguía en la cola de respuestas persistente. Cada nueva ejecución tomaba la sobra de la ejecución anterior, y la respuesta «fresca» se quedaba para la siguiente ejecución. Con la [Entrega garantizada](../entrega-garantizada/), el broker hacía exactamente lo que prometía.

Lo mismo pasa a mayor escala. Imagina un sistema de almacén que reserva existencias mediante una cola `inventory.reservations`. El servicio de reservas está caído seis horas durante una migración de base de datos. Mientras tanto, la tienda web sigue encolando solicitudes, y su propia lógica de tiempo de espera se rinde con cada una después de 30 segundos y le dice a la persona cliente que el artículo no está disponible. Cuando el servicio de reservas vuelve, encuentra 40 000 solicitudes esperando. Si las procesa, reserva existencias para pedidos que ya se le dijo al cliente que fallaron, y el almacén no envía nada mientras el inventario muestra retenciones fantasma durante días.

O imagina una suite de pruebas de integración que se ejecuta contra un broker compartido. Una prueba falla a la mitad y deja tres mensajes en `payments.requests`. La siguiente prueba lee uno de ellos, hace una aserción sobre el importe equivocado y falla con un error confuso. Volver a ejecutar la suite falla de forma distinta cada vez.

En todos los casos, el canal tiene mensajes válidos en forma pero equivocados en tiempo. Ningún consumidor puede saberlo mirándolos, a menos que alguien lo haya decidido de antemano.

## Contexto y fuerzas

- **La durabilidad corta en ambos sentidos.** Los canales persistentes sobreviven a las caídas, lo que mantiene seguro el trabajo real y mantiene viva la basura con la misma fidelidad.
- **Las pruebas necesitan aislamiento.** Una prueba que depende del estado que dejó una prueba anterior es inestable por construcción.
- **Borrar mensajes es irreversible.** Purgar el canal equivocado en producción pierde trabajo real, posiblemente dinero.
- **La purga selectiva es costosa.** La mayoría de los brokers pueden descartar todo rápidamente, pero quitar solo algunos mensajes implica leer cada uno.
- **La validez basada en tiempo suele gestionarse mejor por mensaje.** Si cada mensaje lleva una expiración, el broker puede descartar los obsoletos por su cuenta.
- **Quienes operan necesitan control.** Purgar es una acción operativa que debería estar autorizada, registrada y, preferiblemente, ensayada.

## Solución

Ofrece un purgador: un componente que se conecta a un canal, quita mensajes e informa de lo que quitó. Viene en tres formas comunes:

- **Purga completa.** Quita todo. Normalmente es una sola operación del broker. Se usa para preparar y desmontar las pruebas, y para descartar el rezago de un canal cuando tienes la certeza de que nada de él se quiere.
- **Purga selectiva.** Lee cada mensaje, quita los que cumplen una regla (más antiguos que un corte, de un emisor retirado, marcados como tráfico de prueba) y deja el resto. Es más lenta y, en la mayoría de los brokers, implica sacar los mensajes y volver a poner los que se conservan.
- **Purga al arrancar.** Un componente limpia su propio canal de respuestas o privado cuando arranca, porque cualquier cosa que haya ahí pertenece a una encarnación anterior que ya no existe.

Antes de quitar cualquier cosa que pudiera importar, un purgador cuidadoso la archiva, por ejemplo, en un [Almacén de mensajes](../almacén-de-mensajes/), para que la decisión pueda revisarse. Las purgas en producción deberían ejecutarse mediante el [Bus de control](../bus-de-control/) o una herramienta operativa equivalente, con autorización y un log de auditoría.

Varios patrones vecinos también hacen desaparecer mensajes, y vale la pena elegir de forma deliberada:

- La [Expiración de mensajes](../expiración-de-mensajes/) adjunta un límite de tiempo a cada mensaje; el broker lo descarta automáticamente. Prefiérela cuando la obsolescencia es predecible al momento de enviar.
- El [Canal de mensajes muertos](../canal-de-mensajes-muertos/) y el [Canal de mensajes inválidos](../canal-de-mensajes-inválidos/) apartan los mensajes que no se pueden entregar o leer para inspeccionarlos. No los borran.
- El [Filtro de mensajes](../filtro-de-mensajes/) es una parte permanente del flujo que descarta los mensajes que un consumidor no quiere. Un purgador es una intervención única u ocasional sobre mensajes que ya están en un canal.

## Estructura

```mermaid
flowchart LR
    Op[Operator or test fixture] -->|purge command| Purger[Channel purger]
    Purger -->|receive| Q[(inventory.reservations)]
    Purger -->|stale: archive| Store[(Message store)]
    Purger -->|fresh: republish| Q
    Purger -->|report counts| Bus[Control bus and audit log]
    Q --> Svc[Reservation service]
```

Quien opera, o un fixture de prueba, dispara el purgador. Para una purga completa, el purgador emite un comando del broker. Para una purga selectiva, lee un número acotado de mensajes, archiva y confirma los obsoletos, vuelve a publicar los que aún se quieren e informa de lo que hizo. El servicio de reservas se pausa durante la purga para que no compita con el purgador por los mensajes.

## Ejemplo

El cliente del broker se abstrae detrás de una interfaz. `purgeAll` se mapea a las operaciones de purga nativas; `receive` y `ack` soportan el caso selectivo.

```typescript
export interface QueuedMessage {
  messageId: string;
  enqueuedAt: Date;
  headers: Record<string, string>;
  body: unknown;
}

export interface QueueClient {
  purgeAll(queue: string): Promise<void>;
  approximateDepth(queue: string): Promise<number>;
  receive(queue: string, max: number, waitMs: number): Promise<QueuedMessage[]>;
  ack(queue: string, message: QueuedMessage): Promise<void>;
  send(queue: string, message: Omit<QueuedMessage, "messageId" | "enqueuedAt">): Promise<void>;
}

export interface Archive {
  save(queue: string, message: QueuedMessage, reason: string): Promise<void>;
}

export interface PurgeReport {
  queue: string;
  inspected: number;
  removed: number;
  kept: number;
  dryRun: boolean;
}

export interface SelectivePurgeOptions {
  shouldRemove: (message: QueuedMessage) => boolean;
  reason: string;
  dryRun?: boolean;
  batchSize?: number;
}

export class ChannelPurger {
  constructor(
    private readonly client: QueueClient,
    private readonly archive: Archive,
    private readonly audit: (report: PurgeReport, actor: string) => void,
  ) {}

  async purgeAll(queue: string, actor: string): Promise<PurgeReport> {
    const depth = await this.client.approximateDepth(queue);
    await this.client.purgeAll(queue);
    const report = { queue, inspected: depth, removed: depth, kept: 0, dryRun: false };
    this.audit(report, actor);
    return report;
  }

  async purgeWhere(queue: string, actor: string, options: SelectivePurgeOptions): Promise<PurgeReport> {
    const { shouldRemove, reason, dryRun = false, batchSize = 100 } = options;
    // Snapshot the depth so republished keepers are not read again forever.
    let remaining = await this.client.approximateDepth(queue);
    const report: PurgeReport = { queue, inspected: 0, removed: 0, kept: 0, dryRun };

    while (remaining > 0) {
      const batch = await this.client.receive(queue, Math.min(batchSize, remaining), 1_000);
      if (batch.length === 0) break;

      for (const message of batch) {
        remaining--;
        report.inspected++;
        if (shouldRemove(message)) {
          report.removed++;
          if (!dryRun) await this.archive.save(queue, message, reason);
        } else {
          report.kept++;
          if (!dryRun) {
            await this.client.send(queue, { headers: message.headers, body: message.body });
          }
        }
        // In a dry run, skip ack so the message becomes visible again after its lock expires.
        if (!dryRun) await this.client.ack(queue, message);
      }
    }

    this.audit(report, actor);
    return report;
  }
}
```

Después de la caída, quien opera primero ejecuta una simulación para ver cuántas reservas están obsoletas, y luego la ejecuta de verdad mientras el servicio de reservas está pausado.

```typescript
declare const client: QueueClient;
declare const archive: Archive;
declare function pauseConsumers(queue: string): Promise<void>;
declare function resumeConsumers(queue: string): Promise<void>;

const purger = new ChannelPurger(client, archive, (report, actor) =>
  console.info(JSON.stringify({ event: "channel-purge", actor, ...report })),
);

const cutoff = new Date(Date.now() - 60_000); // the web store gave up after 30 seconds
const staleReservations: SelectivePurgeOptions = {
  shouldRemove: (m) => m.enqueuedAt < cutoff,
  reason: "reservation requests abandoned by callers during migration outage",
};

await pauseConsumers("inventory.reservations");
try {
  const preview = await purger.purgeWhere("inventory.reservations", "ops:jlee", { ...staleReservations, dryRun: true });
  console.info(`would remove ${preview.removed}, keep ${preview.kept}`);
  await purger.purgeWhere("inventory.reservations", "ops:jlee", staleReservations);
} finally {
  await resumeConsumers("inventory.reservations");
}
```

En una suite de pruebas, el purgador es un fixture que se ejecuta antes de cada prueba, para que ninguna prueba herede las sobras de otra.

```typescript
declare function beforeEach(fn: () => Promise<void>): void;

const TEST_QUEUES = ["payments.requests", "payments.replies"] as const;

beforeEach(async () => {
  await Promise.all(TEST_QUEUES.map((q) => purger.purgeAll(q, "test-fixture")));
});
```

Tres detalles importan en la purga selectiva. La foto de la profundidad acota el bucle, porque los mensajes conservados que se vuelven a publicar van al final de la cola y de otro modo se volverían a leer. Un mensaje conservado se vuelve a publicar antes de confirmar el original, así que una caída entre ambos pasos duplica un mensaje en lugar de perderlo, algo que un consumidor [idempotente](https://en.wikipedia.org/wiki/Idempotence) puede absorber. Y volver a publicar cambia el orden de los mensajes, lo cual es aceptable para reservas independientes pero no para un flujo ordenado.

## Cuándo usarlo

- Las pruebas automatizadas comparten un broker y deben empezar desde un estado de canal vacío y conocido, como un paso de [fixture de prueba](https://en.wikipedia.org/wiki/Test_fixture).
- Un componente es dueño de un canal privado o de respuestas y debería descartar cualquier cosa que haya dejado una ejecución anterior cuando arranca.
- Después de una caída, un rezago está formado por trabajo que quienes llaman ya abandonaron, y procesarlo causaría daño.
- Un error o una mala configuración publicó mensajes que no deben procesarse, como tráfico de prueba que se filtró de una sonda del patrón [Mensaje de prueba](../mensaje-de-prueba/).
- Un [Canal de mensajes muertos](../canal-de-mensajes-muertos/) ya se revisó y se confirmó que su contenido no vale nada.

## Cuándo no usarlo

- La obsolescencia puede decidirse cuando se envía el mensaje. Usa la [Expiración de mensajes](../expiración-de-mensajes/) y deja que el broker descarte los mensajes automáticamente.
- Algún consumidor siempre debería descartar ciertos mensajes. Eso es un [Filtro de mensajes](../filtro-de-mensajes/), una parte permanente del flujo.
- No tienes la certeza de si los mensajes se quieren. Muévelos primero a un canal de retención o archívalos; una purga no puede deshacerse.
- El canal es un log compartido, como un tópico de Kafka, que leen muchos consumidores independientes. Borrar registros afecta a todos; restablecer los offsets de tu propio consumidor suele ser lo correcto.
- Purgar es una parte rutinaria de la operación diaria. Eso apunta a un fallo de diseño anterior, como tiempos de espera faltantes o emisores que nunca se detienen.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Hace deterministas las pruebas al quitar el estado sobrante | Irreversible; una purga equivocada en producción pierde trabajo real |
| Evita que se procese trabajo obsoleto después de una caída | La purga selectiva es lenta y normalmente reordena los mensajes conservados |
| Simple: la mayoría de los brokers tienen operaciones de purga nativas | Compite con los consumidores activos a menos que estén pausados |
| Las purgas al arrancar mantienen limpios los canales de respuestas privados | Oculta los problemas de diseño anteriores si se usa de forma rutinaria |
| Combinada con el archivado, hace que las eliminaciones puedan revisarse | Las purgas completas nativas a menudo son asíncronas o tienen límite de tasa |

La tensión central está entre la limpieza y la seguridad. Una purga es la forma más rápida de llevar un canal a un estado conocido, y la forma más rápida de destruir trabajo que necesitabas. Haz que las purgas completas sean fáciles en los ambientes de prueba y deliberadamente más difíciles en producción: exige el nombre de quien actúa, prefiere las purgas selectivas con una simulación, archiva antes de borrar y registra cada purga en el [Bus de control](../bus-de-control/). Si te descubres purgando a menudo el mismo canal de producción, arregla la causa, normalmente con la [Expiración de mensajes](../expiración-de-mensajes/) o con un tiempo de espera del lado de quien llama que el productor pueda ver.

## Notas de implementación

- **Conoce la semántica de purga de tu broker.** Las purgas nativas pueden ser asíncronas y tener límite de tasa. Amazon SQS, por ejemplo, puede tardar hasta 60 segundos en borrar los mensajes después de una solicitud de purga, y permite una purga por cola cada 60 segundos. Las pruebas que purgan y publican de inmediato deben tenerlo en cuenta, o usar una cola nueva por ejecución de pruebas.
- **Prefiere un canal nuevo para las pruebas cuando puedas.** Crear una cola temporal con nombre único por ejecución de pruebas evita purgar por completo y permite que las ejecuciones corran en paralelo.
- **Pausa primero a los consumidores.** De otro modo, el purgador y el consumidor compiten, y algunos mensajes obsoletos se procesan igualmente.
- **Revisa qué pasa con los mensajes en tránsito.** Los brokers difieren. `PurgeQueue` de Amazon SQS también borra los mensajes en tránsito, mientras que una purga de RabbitMQ quita solo los mensajes que están listos para entregarse, así que los mensajes entregados pero no confirmados pueden volver si su consumidor falla.
- **Protege producción.** Exige una confirmación explícita, restringe los permisos y alerta sobre cualquier purga fuera de un ambiente de prueba.
- **Prueba el purgador.** Verifica que una simulación no cambie nada, que los mensajes conservados sobrevivan a una caída entre volver a publicar y confirmar, y que el bucle termine en una cola que recibe tráfico nuevo.

## Usos conocidos

- Amazon SQS ofrece una acción de API `PurgeQueue` que borra todos los mensajes de una cola.
- RabbitMQ permite purgar una cola mediante `rabbitmqctl purge_queue`, la interfaz de gestión y el método AMQP `queue.purge`.
- Google Cloud Pub/Sub te permite purgar el rezago de una suscripción buscando hasta una marca de tiempo, lo que marca como confirmados los mensajes anteriores.
- Apache Kafka no tiene una purga al estilo de las colas, pero la herramienta `kafka-delete-records` y la operación de borrado de registros de la API de administración quitan los registros anteriores a un offset dado en una partición.

## Patrones relacionados

- [Expiración de mensajes](../expiración-de-mensajes/): eliminación automática, por mensaje, de los mensajes obsoletos; a menudo la mejor solución a largo plazo.
- [Canal de mensajes muertos](../canal-de-mensajes-muertos/): aparta los mensajes que no se pueden entregar para revisarlos; un purgador lo limpia después de la revisión.
- [Canal de mensajes inválidos](../canal-de-mensajes-inválidos/): aparta los mensajes ilegibles; otro candidato para revisar y luego purgar.
- [Filtro de mensajes](../filtro-de-mensajes/): eliminación permanente, dentro del flujo, de los mensajes no deseados.
- [Bus de control](../bus-de-control/): el canal operativo mediante el cual se disparan y registran las purgas.
- [Mensaje de prueba](../mensaje-de-prueba/): tráfico de prueba que un purgador puede tener que limpiar cuando falla la separación.
- [Almacén de mensajes](../almacén-de-mensajes/): donde un purgador cuidadoso archiva lo que quita.
- [Canal punto a punto](../canal-punto-a-punto/): el tipo de canal donde purgar es más común y menos sorprendente.

## Referencias y lecturas adicionales

- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe y Bobby Woolf, «Channel Purger», enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/ChannelPurger.html>
- Gregor Hohpe y Bobby Woolf, «Message Expiration», enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageExpiration.html>
- Amazon Web Services, «PurgeQueue», Amazon Simple Queue Service API Reference. <https://docs.aws.amazon.com/AWSSimpleQueueService/latest/APIReference/API_PurgeQueue.html>
- Documentación de RabbitMQ, «rabbitmqctl(8)». <https://www.rabbitmq.com/docs/man/rabbitmqctl.8>
- Documentación de RabbitMQ, «Queues». <https://www.rabbitmq.com/docs/queues>
- Google Cloud, «Replay and purge messages with seek», documentación de Pub/Sub. <https://cloud.google.com/pubsub/docs/replay-overview>
- Documentación de Apache Kafka. <https://kafka.apache.org/documentation/>
- Wikipedia, «Message queue». <https://en.wikipedia.org/wiki/Message_queue>
