---
title: Consumidores en competencia
slug: consumidores-en-competencia
category: enterprise-integration
kind: pattern
summary: Ejecuta varios consumidores sobre el mismo canal punto a punto para que compartan el trabajo, y cada mensaje lo procese solo uno de ellos.
aliases:
  - Grupo de trabajadores
  - Cola de trabajo
  - Grupo de consumidores
  - Competing Consumers
  - Worker Pool
  - Work Queue
  - Consumer Group
tags:
  - messaging
  - scalability
  - queues
  - integration
  - eip
related:
  - canal-punto-a-punto
  - consumidor-por-sondeo
  - consumidor-dirigido-por-eventos
  - despachador-de-mensajes
  - nivelación-de-carga-basada-en-colas
  - receptor-idempotente
  - convoy-secuencial
  - cola-de-prioridad
---
# Consumidores en competencia

## Resumen

Los consumidores en competencia son varios receptores independientes conectados a un [Canal punto a punto](../canal-punto-a-punto/). El canal le entrega cada mensaje a exactamente uno de ellos, así que agregar consumidores agrega rendimiento, y perder uno solo vuelve más lento el sistema. Es la forma estándar de escalar horizontalmente el procesamiento de mensajes y de mantener el procesamiento en marcha cuando fallan trabajadores individuales.

## También conocido como

Grupo de trabajadores (worker pool), cola de trabajo (work queue). En Apache Kafka el equivalente es un grupo de consumidores (consumer group); en NATS es un grupo de cola (queue group).

## Intención

Procesar los mensajes de un canal de forma concurrente con varios consumidores, para que el rendimiento escale con el número de consumidores y el fallo de cualquiera de ellos no detenga el procesamiento.

## Problema

Una plataforma de contabilidad genera facturas en PDF a fin de mes. El último día hábil, los clientes disparan alrededor de 400 000 generaciones de facturas en unas cuantas horas. Cada generación carga las partidas de la cuenta, diseña el documento y sube el PDF al almacenamiento de objetos, y tarda entre uno y cinco segundos.

Un proceso trabajador en una máquina procesa alrededor de 1500 facturas por hora. A ese ritmo, el fin de mes tomaría más de diez días. Hacer multihilo al trabajador único ayuda hasta que la máquina se queda sin CPU y memoria, y luego el problema vuelve, con el riesgo agregado de que si esa única máquina muere, la facturación se detiene por completo.

El equipo necesita lanzar más máquinas al trabajo durante el pico y menos durante las semanas tranquilas, sin que los productores sepan ni les importe cuántos trabajadores existen, y sin que ninguna factura se genere dos veces o se salte.

## Contexto y fuerzas

- **La carga varía.** Los picos pueden ser 50 veces la línea base, y pagar la capacidad de pico todo el mes es un desperdicio.
- **Los productores no deberían saber de los consumidores.** El servicio de facturación debería enviar «genera la factura 2024-11-00042» sin elegir qué trabajador la hace.
- **Cada trabajo debe hacerse una vez.** Dos trabajadores generando y enviando por correo la misma factura es un error visible.
- **Los trabajadores fallan.** Las máquinas se reinician, los despliegues se escalonan, los contenedores se desalojan; el trabajo en curso no debe perderse.
- **Algún trabajo debe seguir en orden.** Las actualizaciones a la misma cuenta pueden necesitar aplicarse en secuencia, lo cual el paralelismo amenaza.
- **Los sistemas posteriores tienen límites.** Cincuenta trabajadores pueden abrumar a una base de datos que estaba cómoda con cinco.

## Solución

Crea varios consumidores sobre un solo canal punto a punto y deja que el sistema de mensajería decida qué consumidor recibe cada mensaje. Hohpe y Woolf lo resumen así: «Crea varios Competing Consumers sobre un solo canal para que los consumidores puedan procesar varios mensajes de forma concurrente».

El canal hace la coordinación. Un consumidor que toma un mensaje lo retiene bajo un candado o un arrendamiento (llamado tiempo de visibilidad, peek-lock o entrega sin acuse de recibo según el broker). Si el consumidor acusa recibo, el mensaje se quita. Si el consumidor se cae o el arrendamiento expira, el mensaje queda disponible para otro consumidor. Los consumidores nunca hablan entre sí; solo compiten a través del canal.

Dos notas mantienen honesta la idea. Primero, solo funciona con semántica punto a punto: conecta varios consumidores a un [Canal de publicación-suscripción](../canal-de-publicación-suscripción/) y cada uno recibe su propia copia, lo que multiplica el trabajo en lugar de dividirlo. Segundo, la garantía es al menos una vez, no exactamente una vez: un consumidor puede terminar el trabajo y caerse antes de acusar recibo, y otro consumidor lo volverá a hacer.

Los participantes son:

- **Productor**: envía mensajes al canal, sin saber cuántos consumidores existen.
- **Canal**: una cola (o un log particionado) que asigna cada mensaje a un consumidor y lo vuelve a entregar si hay un fallo.
- **Consumidores**: trabajadores idénticos y sin estado, cada uno un [Consumidor por sondeo](../consumidor-por-sondeo/) o un [Consumidor dirigido por eventos](../consumidor-dirigido-por-eventos/).
- **Escalador** (opcional): ajusta el número de consumidores según la profundidad de la cola o la antigüedad de los mensajes.

## Estructura

```mermaid
flowchart LR
    P1[Billing service] --> Q[(invoice-render queue)]
    P2[Admin re-send tool] --> Q
    Q -->|message 1| W1[Worker A]
    Q -->|message 2| W2[Worker B]
    Q -->|message 3| W3[Worker C]
    S[Autoscaler] -. reads queue depth .-> Q
    S -. adds or removes .-> W3
```

Los productores escriben en una cola. Cada mensaje va al trabajador que pida primero o que tenga capacidad libre. El autoescalador vigila el rezago y cambia el número de trabajadores. Nada de los productores cambia cuando los trabajadores llegan y se van.

## Ejemplo

El trabajador de abajo genera facturas. Está escrito contra una pequeña interfaz de cola, así que el mismo código se ejecuta sobre Amazon SQS, Azure Service Bus o RabbitMQ mediante un adaptador delgado. Ejecuta tantas copias como quieras; la cola las hace competir, lo que es una forma de [balanceo de carga](https://en.wikipedia.org/wiki/Load_balancing_(computing)) que no necesita un balanceador de carga.

```typescript
interface LeasedMessage<T> {
  id: string;
  body: T;
  deliveryCount: number;
  complete(): Promise<void>; // delete from the queue
  abandon(): Promise<void>; // make visible to other consumers again
  deadLetter(reason: string): Promise<void>;
}

interface WorkQueue<T> {
  receive(max: number, waitSeconds: number): Promise<LeasedMessage<T>[]>;
}

interface RenderInvoice {
  invoiceId: string;
  accountId: string;
  period: string; // for example "2024-11"
}

interface ProcessedStore {
  has(key: string): Promise<boolean>;
  mark(key: string, ttlSeconds: number): Promise<void>;
}

const MAX_DELIVERIES = 5;

export class InvoiceRenderWorker {
  private running = true;

  constructor(
    private readonly workerId: string,
    private readonly queue: WorkQueue<RenderInvoice>,
    private readonly processed: ProcessedStore,
    private readonly render: (job: RenderInvoice) => Promise<void>,
    private readonly concurrency = 4,
  ) {}

  async run(): Promise<void> {
    while (this.running) {
      const batch = await this.queue.receive(this.concurrency, 20);
      await Promise.all(batch.map((m) => this.process(m)));
    }
  }

  stop(): void {
    this.running = false;
  }

  private async process(message: LeasedMessage<RenderInvoice>): Promise<void> {
    if (message.deliveryCount > MAX_DELIVERIES) {
      await message.deadLetter("too many failed attempts");
      return;
    }

    // Another worker may already have finished this invoice before crashing.
    const key = `invoice-render:${message.body.invoiceId}`;
    if (await this.processed.has(key)) {
      await message.complete();
      return;
    }

    try {
      await this.render(message.body); // overwrites the same PDF path, so a rare re-render is harmless
      await this.processed.mark(key, 7 * 24 * 3600);
      await message.complete();
      console.log(`${this.workerId} rendered ${message.body.invoiceId}`);
    } catch (error) {
      await message.abandon();
      console.error(`${this.workerId} failed ${message.body.invoiceId}`, error);
    }
  }
}

// How many workers should run? Aim to clear the backlog within a target time.
export function desiredWorkers(params: {
  backlog: number;
  perWorkerPerMinute: number;
  targetMinutes: number;
  min: number;
  max: number;
}): number {
  const needed = Math.ceil(params.backlog / (params.perWorkerPerMinute * params.targetMinutes));
  return Math.min(params.max, Math.max(params.min, needed));
}

// Usage: each container starts one worker.
declare const queue: WorkQueue<RenderInvoice>;
declare const processed: ProcessedStore;
declare function renderAndUpload(job: RenderInvoice): Promise<void>;

const worker = new InvoiceRenderWorker(
  process.env.HOSTNAME ?? "worker-local",
  queue,
  processed,
  renderAndUpload,
);
process.once("SIGTERM", () => worker.stop());
await worker.run();

// 400,000 invoices, 100 per worker per minute, finish within 2 hours, at most 60 workers.
console.log(desiredWorkers({ backlog: 400_000, perWorkerPerMinute: 100, targetMinutes: 120, min: 2, max: 60 }));
// 34
```

El trabajador no contiene ningún código de coordinación. Nunca pregunta qué otros trabajadores existen, y no necesita hacerlo. El arrendamiento de la cola garantiza que solo un trabajador retenga un mensaje a la vez, y el almacén de claves procesadas convierte la mayoría de las entregas duplicadas en operaciones nulas. La clave se escribe solo después de que la generación tiene éxito, así que una caída a la mitad de la generación lleva a un reintento en lugar de a una factura saltada en silencio; la ventana restante (una caída entre la subida y el marcado) cuesta una regeneración inofensiva, porque la subida sobrescribe el mismo objeto. La función `desiredWorkers` es la lógica que aplica un autoescalador como KEDA (Kubernetes Event-driven Autoscaling) o una regla de autoescalado en la nube: escalar según el rezago y poner un tope máximo para proteger a los sistemas posteriores.

## Cuándo usarlo

- Un consumidor no puede seguir el ritmo de llegada, y el trabajo de cada mensaje es independiente de los demás.
- La carga llega en ráfagas y quieres agregar y quitar capacidad sin tocar a los productores.
- Necesitas disponibilidad: si un trabajador muere, los demás deberían seguir y recoger sus mensajes sin terminar.
- Los mensajes son comandos o trabajos (generar, redimensionar, enviar, importar) que deberían ocurrir una vez, no notificaciones que necesita cada listener.
- Quieres combinarlo con la [Nivelación de carga basada en colas](../nivelación-de-carga-basada-en-colas/), dejando que la cola absorba un pico mientras un grupo acotado de consumidores la vacía.

## Cuándo no usarlo

- Los mensajes deben procesarse en un orden global estricto. Los consumidores en paralelo reordenan el trabajo; usa un solo consumidor, o particiona por clave y consulta [Convoy secuencial](../convoy-secuencial/).
- Cada consumidor necesita cada mensaje, como en la invalidación de cachés o las fuentes de auditoría. Eso es un [Canal de publicación-suscripción](../canal-de-publicación-suscripción/).
- El cuello de botella es un recurso posterior compartido (una base de datos, una API con límite de tasa). Más consumidores solo aumentan la contención; arregla el cuello de botella o aplica [Estrangulamiento](../estrangulamiento/).
- El trabajo de distintos tipos de mensaje necesita coordinarse dentro de un proceso con recursos compartidos, como una sola conexión o una caché. Un [Despachador de mensajes](../despachador-de-mensajes/) dentro de un consumidor puede encajar mejor.
- Los manejadores no pueden hacerse idempotentes y los duplicados son inaceptables. La entrega al menos una vez tarde o temprano producirá un duplicado.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| El rendimiento escala horizontalmente al agregar consumidores | El orden de los mensajes se pierde entre consumidores |
| El fallo de un consumidor no detiene el procesamiento | El procesamiento duplicado es posible; los manejadores deben ser idempotentes |
| Los productores no saben cuántos consumidores hay | Muchos consumidores pueden abrumar a los sistemas posteriores |
| Encaja de forma natural con el autoescalado según la profundidad de la cola | Los mensajes envenenados pueden tumbar repetidamente a los trabajadores si no se mandan a mensajes muertos |
| Sin código de coordinación en los consumidores | Es más difícil razonar sobre qué consumidor hizo qué; la traza y los IDs de correlación se vuelven necesarios |

La tensión central está entre el paralelismo y el orden. Cada consumidor que agregas aumenta el rendimiento y la resiliencia, y también aumenta la probabilidad de que dos mensajes relacionados se procesen a la vez o fuera de secuencia. La mayoría de los sistemas resuelven esto manteniendo el paralelismo entre claves independientes y serializando dentro de una clave: Kafka particiona por la clave del mensaje, Azure Service Bus ofrece sesiones, las colas FIFO de Amazon SQS ofrecen grupos de mensajes. Cambias un poco de paralelismo de pico por orden por clave, que normalmente es el orden que importa.

## Notas de implementación

- **Haz idempotentes a los consumidores.** Usa el patrón [Receptor idempotente](../receptor-idempotente/): un almacén de mensajes procesados, una clave de idempotencia natural o un upsert, para que la reentrega sea inofensiva.
- **Ajusta el arrendamiento.** El tiempo de visibilidad o de bloqueo debe superar el tiempo de procesamiento, o el mensaje de un trabajador lento se le entrega a un segundo trabajador mientras el primero sigue ocupado. Renueva el bloqueo para los trabajos largos.
- **Limita la precarga.** Si cada consumidor precarga 1000 mensajes, un consumidor puede acaparar la cola mientras los demás están inactivos. Mantén la precarga cerca de la concurrencia del consumidor.
- **Manda los mensajes envenenados a mensajes muertos.** Lleva el recuento de entregas y mueve los fallos repetidos a un [Canal de mensajes muertos](../canal-de-mensajes-muertos/) para que un mensaje malo no pueda pasar en bucle por cada trabajador.
- **Conoce el modelo de tu broker.** En Kafka, cada partición se asigna a un consumidor de un grupo, así que un tópico con 12 particiones admite como máximo 12 consumidores activos en ese grupo; los consumidores extra quedan inactivos. Las colas clásicas (RabbitMQ, SQS, Service Bus) no tienen ese tope.
- **Escala con la señal correcta.** La profundidad de la cola funciona para trabajos uniformes; la antigüedad del mensaje más antiguo funciona mejor cuando el tamaño de los trabajos varía. Fija un máximo que los sistemas posteriores puedan tolerar.
- **Prioriza con colas separadas.** Los consumidores en competencia atienden los mensajes aproximadamente en orden de llegada. Para el trabajo urgente, usa una configuración de [Cola de prioridad](../cola-de-prioridad/) con consumidores dedicados.
- **Prueba con caos.** Mata trabajadores a la mitad de un mensaje en las pruebas y verifica que cada mensaje se procese al menos una vez y que los duplicados no tengan efecto visible.

## Usos conocidos

- Las colas de Amazon SQS, las colas de Azure Service Bus y las colas de RabbitMQ entregan cada mensaje a uno de muchos consumidores; el tutorial «Work Queues» de RabbitMQ enseña exactamente esta configuración.
- Los grupos de consumidores de Apache Kafka reparten las particiones de un tópico entre los miembros del grupo.
- Los grupos de cola de NATS distribuyen cada mensaje a un miembro del grupo.
- Los sistemas de trabajos en segundo plano como Celery (Python) y Sidekiq (Ruby) ejecutan grupos de trabajadores que compiten por los trabajos de un broker o de Redis.
- KEDA escala los despliegues de consumidores en Kubernetes según la longitud de la cola para muchos brokers.

## Patrones relacionados

- [Canal punto a punto](../canal-punto-a-punto/): la semántica de canal que hace posible la competencia.
- [Consumidor por sondeo](../consumidor-por-sondeo/) y [Consumidor dirigido por eventos](../consumidor-dirigido-por-eventos/): las dos formas en que cada consumidor en competencia puede recibir.
- [Despachador de mensajes](../despachador-de-mensajes/): distribuye los mensajes a ejecutores dentro de un consumidor, en lugar de tener consumidores separados compitiendo en el canal.
- [Nivelación de carga basada en colas](../nivelación-de-carga-basada-en-colas/): la cola absorbe los picos; los consumidores en competencia la vacían.
- [Receptor idempotente](../receptor-idempotente/): el compañero que hace seguras las entregas duplicadas.
- [Convoy secuencial](../convoy-secuencial/): restaura el orden por grupo entre consumidores en competencia.
- [Cola de prioridad](../cola-de-prioridad/): les da a los mensajes urgentes sus propios consumidores.
- [Consumidor selectivo](../consumidor-selectivo/): consumidores en competencia que también filtran qué mensajes aceptan.

## Referencias y lecturas adicionales

- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. Capítulo 10, «Messaging Endpoints».
- Gregor Hohpe y Bobby Woolf, «Competing Consumers», sitio web de Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/CompetingConsumers.html>
- Microsoft, «Competing Consumers pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/competing-consumers>
- Microsoft, «Queue-Based Load Leveling pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/queue-based-load-leveling>
- RabbitMQ, tutorial «Work Queues» (JavaScript). <https://www.rabbitmq.com/tutorials/tutorial-two-javascript>
- Documentación de Apache Kafka, «Introduction: Main Concepts and Terminology». <https://kafka.apache.org/documentation/#intro_concepts_and_terms>
- Documentación de NATS, «Queue Groups». <https://docs.nats.io/nats-concepts/core-nats/queue>
- Amazon Web Services, «Amazon SQS visibility timeout», Amazon SQS Developer Guide. <https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-visibility-timeout.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017. El capítulo 11 cubre el balanceo de carga frente al reparto en abanico entre consumidores.
- Wikipedia, «Producer-consumer problem». <https://en.wikipedia.org/wiki/Producer%E2%80%93consumer_problem>
