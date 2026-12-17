---
title: Nivelación de carga basada en colas
slug: nivelación-de-carga-basada-en-colas
category: resilience
kind: pattern
summary: Pon una cola durable entre los productores de trabajo y el servicio que lo hace, para que las ráfagas se acumulen en la cola y el servicio las vacíe a un ritmo constante que pueda sostener.
aliases:
  - Nivelación de carga
  - Búfer de cola
  - Queue-Based Load Leveling
  - Load Leveling
  - Queue Buffering
tags:
  - messaging
  - scalability
  - availability
  - cloud
related:
  - consumidores-en-competencia
  - estrangulamiento
  - contrapresión
  - descarte-de-carga
  - cola-de-prioridad
  - solicitud-respuesta-asíncrona
  - canal-de-mensajes-muertos
  - receptor-idempotente
---
# Nivelación de carga basada en colas

## Resumen

La nivelación de carga basada en colas pone una cola durable entre el código que crea trabajo y el servicio que lo realiza. Los productores encolan las tareas tan rápido como llegan; el servicio las saca al ritmo que puede manejar. Los picos de tráfico se convierten en una cola temporalmente más larga en lugar de un servicio sobrecargado que falla.

## También conocido como

Nivelación de carga (load leveling), búfer de cola (queue buffering). En el catálogo del Microsoft Azure Architecture Center, el patrón se llama «Queue-Based Load Leveling».

## Intención

Desacoplar el ritmo al que llega el trabajo del ritmo al que se procesa, para que un servicio dimensionado para la carga promedio sobreviva la carga pico sin fallar ni descartar solicitudes.

## Problema

Una tienda en línea aparta existencias en un sistema de planificación de recursos empresariales (ERP) heredado cada vez que un cliente levanta un pedido. La API del ERP maneja unas 40 reservas por segundo antes de que sus tiempos de respuesta suban y empiece a devolver errores. En un día normal, la tienda envía 10 por segundo. Durante una oferta relámpago envía 400 por segundo durante veinte minutos.

Cuando el servicio de checkout llama al ERP de forma síncrona, la oferta relámpago sale mal. El ERP se hace lento, las solicitudes de checkout lo esperan, el propio pool de conexiones de checkout se llena, los clientes ven tiempos de espera agotados, y muchos de ellos vuelven a hacer clic en «Levantar pedido», agregando carga. El ERP se cae por completo, y los pedidos que sí llegaron a él ahora están en un estado desconocido. Comprar un ERP lo bastante grande para 400 por segundo costaría mucho más de lo que justifican veinte minutos al mes, y el proveedor del ERP puede que ni siquiera lo ofrezca.

Los pedidos en sí no necesitan apartarse en el mismo segundo en que se levantan. Necesitan aceptarse de forma confiable, y apartarse pronto. Esa brecha entre «aceptar» y «hacer» es lo que este patrón aprovecha.

## Contexto y fuerzas

- **La demanda llega en ráfagas, la capacidad no.** Los servicios posteriores a menudo tienen límites duros: rendimiento licenciado, topes de conexiones, cuotas de terceros, un sistema heredado de un solo hilo.
- **Sobreaprovisionar para el pico es caro.** La capacidad dimensionada para los peores cinco minutos se queda inactiva el resto del mes, y algunos sistemas no pueden escalar en absoluto.
- **El acoplamiento síncrono propaga la sobrecarga.** Cuando quien llama espera, la lentitud del llamado se vuelve la lentitud de quien llama, y luego la de quien llama a quien llama.
- **Algún trabajo puede diferirse.** Muchas tareas (reservas, correos, informes, miniaturas) son aceptables segundos o minutos después, siempre que no se pierdan.
- **Las colas ocultan problemas.** Una cola que crece para siempre es una interrupción en cámara lenta; el ritmo de llegada todavía debe quedar, en promedio, por debajo del ritmo de servicio.
- **La asincronía cambia la interfaz.** Quien llama ya no recibe el resultado en su respuesta y necesita otra forma de conocer el resultado.

## Solución

Introduce una [cola de mensajes](https://en.wikipedia.org/wiki/Message_queue) entre los productores de tareas y el servicio. Los productores envían un mensaje que describe cada tarea y devuelven de inmediato. Un consumidor lee los mensajes a un ritmo controlado, típicamente acotado por una concurrencia fija o un presupuesto de solicitudes por segundo que coincide con la capacidad sostenible del servicio, y llama al servicio. La cola absorbe la diferencia entre los ritmos de llegada y de procesamiento.

Los participantes son:

- **Productor**: acepta el trabajo, lo valida, escribe un mensaje en la cola y le confirma la recepción a quien lo llamó (a menudo con HTTP `202 Accepted` y una ubicación de estatus).
- **Cola**: almacenamiento durable que guarda los mensajes hasta que un consumidor los confirma. Proporciona entrega al menos una vez, un tiempo de espera de visibilidad para que el mensaje de un consumidor caído se vuelva a entregar y un destino de mensajes muertos para los mensajes que siguen fallando.
- **Consumidor**: toma los mensajes, llama al servicio y confirma el éxito. Su concurrencia es la perilla de nivelación.
- **Servicio**: el recurso limitado que se protege.
- **Almacén de estatus** (opcional): registra los resultados de las tareas para que quienes llaman a los productores puedan sondear los resultados, como en la [Solicitud-respuesta asíncrona](../solicitud-respuesta-asíncrona/).

Importa cómo difiere de sus vecinos, porque a menudo se combinan:

- Los [Consumidores en competencia](../consumidores-en-competencia/) agregan consumidores para vaciar una cola *más rápido*. La nivelación de carga acota el consumo para vaciarla *no más rápido de lo que el servicio puede soportar*. La misma cola puede hacer ambas cosas, con un autoescalador acotado por el límite del servicio.
- El [Estrangulamiento](../estrangulamiento/) y la [Limitación de tasa](../limitación-de-tasa/) rechazan o retrasan las solicitudes excedentes en la puerta de entrada. La nivelación de carga las acepta y difiere el trabajo.
- La [Contrapresión](../contrapresión/) hace más lento al productor. La nivelación de carga a propósito no lo hace, hasta los límites de la cola.
- El [Descarte de carga](../descarte-de-carga/) descarta trabajo ante la sobrecarga. La nivelación de carga lo guarda, y descarta solo cuando el propio pendiente se vuelve demasiado grande.

## Estructura

```mermaid
flowchart LR
    C1[Checkout instance 1] -->|enqueue| Q[(Reservation queue)]
    C2[Checkout instance 2] -->|enqueue| Q
    C3[Checkout instance 3] -->|enqueue| Q
    Q -->|"at most 4 in flight"| W[Reservation consumer]
    W -->|"~40 req/s"| E[ERP system]
    Q -.->|after 5 failed receives| D[(Dead-letter queue)]
    W -->|outcome| S[(Status store)]
```

Las instancias de checkout encolan un mensaje por pedido, al ritmo que sea que los clientes los produzcan. El consumidor mantiene un número fijo de reservas en vuelo, lo que acota la carga sobre el ERP. Durante la oferta relámpago la cola crece; después, el consumidor la va despachando. Los mensajes que fallan repetidamente pasan a un [Canal de mensajes muertos](../canal-de-mensajes-muertos/) para inspeccionarse en lugar de bloquear la fila.

## Ejemplo

El código de la aplicación depende de una pequeña interfaz de cola. Los servicios de colas administrados (Amazon SQS, Azure Queue Storage, Azure Service Bus, Google Cloud Pub/Sub) y los brokers (RabbitMQ) proporcionan todas las operaciones que necesita: enviar, recibir con un tiempo de espera de visibilidad, confirmar y volver a entregar con retraso. El límite de reentregas y la cola de mensajes muertos se configuran en la propia cola.

```typescript
export interface QueueMessage<T> {
  id: string;
  body: T;
  sentAt: number;       // epoch ms, set by the queue
  receiveCount: number; // 1 on first delivery
}

export interface WorkQueue<T> {
  send(body: T): Promise<void>;
  receive(waitMs: number): Promise<QueueMessage<T> | undefined>;
  ack(message: QueueMessage<T>): Promise<void>;
  retryLater(message: QueueMessage<T>, delayMs: number): Promise<void>;
  approximateDepth(): Promise<number>;
}

export interface ReserveStock {
  orderId: string;
  lines: { sku: string; quantity: number }[];
}

type ReservationStatus = "pending" | "reserved" | "rejected" | "expired";

export interface StatusStore {
  set(orderId: string, status: ReservationStatus): Promise<void>;
}
```

El lado del productor valida, registra un estatus pendiente y encola. Rechaza trabajo nuevo solo cuando el pendiente es tan profundo que no podría vaciarse en un tiempo razonable, lo que es una forma deliberada y explícita de [Descarte de carga](../descarte-de-carga/) en el borde de la cola.

```typescript
type SubmitResult =
  | { accepted: true; statusUrl: string }
  | { accepted: false; retryAfterSeconds: number };

export class ReservationIntake {
  constructor(
    private readonly queue: WorkQueue<ReserveStock>,
    private readonly statuses: StatusStore,
    private readonly maxBacklog: number,
  ) {}

  async submit(command: ReserveStock): Promise<SubmitResult> {
    if (command.lines.length === 0) throw new Error("order has no lines");
    if ((await this.queue.approximateDepth()) >= this.maxBacklog) {
      return { accepted: false, retryAfterSeconds: 30 };
    }
    await this.statuses.set(command.orderId, "pending");
    await this.queue.send(command);
    return { accepted: true, statusUrl: `/orders/${command.orderId}/reservation` };
  }
}
```

El consumidor ejecuta un número fijo de ciclos. Ese número, y no el ritmo de llegada, determina qué tan fuerte se golpea al ERP. Los mensajes más viejos que el plazo de negocio se expiran en lugar de procesarse, para que un pendiente enorme no cause reservas desactualizadas horas después.

```typescript
export class TransientError extends Error {}

export interface LevelingConsumerOptions {
  concurrency: number; // the leveling knob: matches what the service sustains
  maxAgeMs: number;    // work older than this is no longer useful
  pollWaitMs: number;
}

export class LevelingConsumer<T> {
  constructor(
    private readonly queue: WorkQueue<T>,
    private readonly handle: (body: T) => Promise<void>,
    private readonly onExpired: (body: T) => Promise<void>,
    private readonly options: LevelingConsumerOptions,
  ) {}

  async run(signal: AbortSignal): Promise<void> {
    const loops = Array.from({ length: this.options.concurrency }, () => this.loop(signal));
    await Promise.all(loops);
  }

  private async loop(signal: AbortSignal): Promise<void> {
    while (!signal.aborted) {
      const message = await this.queue.receive(this.options.pollWaitMs);
      if (!message) continue;

      if (Date.now() - message.sentAt > this.options.maxAgeMs) {
        await this.onExpired(message.body);
        await this.queue.ack(message);
        continue;
      }

      try {
        await this.handle(message.body);
        await this.queue.ack(message);
      } catch (error) {
        if (error instanceof TransientError) {
          const delayMs = Math.min(1_000 * 2 ** message.receiveCount, 60_000);
          await this.queue.retryLater(message, delayMs);
        }
        // Other errors: do not ack. The visibility timeout redelivers the message,
        // and the queue moves it to the dead-letter queue after maxReceiveCount.
        console.error(`reservation ${message.id} failed (attempt ${message.receiveCount})`, error);
      }
    }
  }
}
```

Conectándolo todo: checkout llama a la recepción, y un despliegue separado ejecuta el consumidor con una concurrencia que mantiene al ERP más o menos en su ritmo sostenible. Como los mensajes pueden entregarse más de una vez, la llamada al ERP usa el ID del pedido como clave de idempotencia.

```typescript
interface ErpClient {
  reserve(orderId: string, lines: ReserveStock["lines"], idempotencyKey: string): Promise<"ok" | "insufficient-stock">;
}
declare const reservationQueue: WorkQueue<ReserveStock>;
declare const statusStore: StatusStore;
declare const erp: ErpClient;

// In the checkout service:
const intake = new ReservationIntake(reservationQueue, statusStore, 600_000);

export async function placeOrder(orderId: string, lines: ReserveStock["lines"]) {
  return intake.submit({ orderId, lines });
}

// In the reservation worker deployment:
const consumer = new LevelingConsumer<ReserveStock>(
  reservationQueue,
  async ({ orderId, lines }) => {
    const result = await erp.reserve(orderId, lines, orderId);
    await statusStore.set(orderId, result === "ok" ? "reserved" : "rejected");
  },
  async ({ orderId }) => statusStore.set(orderId, "expired"),
  { concurrency: 4, maxAgeMs: 6 * 60 * 60 * 1_000, pollWaitMs: 20_000 },
);

const shutdown = new AbortController();
process.once("SIGTERM", () => shutdown.abort());
await consumer.run(shutdown.signal);
```

Con cada llamada al ERP tardando unos 100 milisegundos, cuatro ciclos mantienen fluyendo más o menos 40 solicitudes por segundo. Los 480,000 pedidos de la oferta relámpago llegan en veinte minutos y se vacían en poco más de tres horas, con el ERP a una carga constante y sana todo el tiempo. El pendiente llega a un máximo de unos 430,000 mensajes, por debajo del límite de recepción de 600,000, y ningún pedido se acerca a la expiración de seis horas. Si ese retraso es inaceptable para el negocio, el patrón te dijo algo valioso: necesitas más capacidad del ERP, no una integración más ingeniosa.

## Cuándo usarlo

- Un servicio posterior tiene un límite de capacidad duro o caro, y la carga entrante llega en ráfagas.
- El trabajo puede completarse de forma asíncrona: quien llama necesita saber que se aceptó, no que terminó.
- Perder una tarea es inaceptable, así que descartar la carga excedente no es una opción.
- Quieres dimensionar un servicio para la carga promedio y absorber los picos de forma barata en almacenamiento.
- Los productores y el servicio evolucionan, se despliegan o fallan de forma independiente, y quieres que uno siga funcionando mientras el otro está caído un rato.

## Cuándo no usarlo

- Quien llama necesita el resultado de forma síncrona y rápida, como una cotización de precio o una decisión de autorización. Una cola agrega latencia y complejidad sin ayudar.
- El ritmo de llegada excede el ritmo de servicio en promedio, no solo en los picos. La cola crecerá sin límite; necesitas más capacidad, [Estrangulamiento](../estrangulamiento/) o [Descarte de carga](../descarte-de-carga/).
- El trabajo pierde su valor rápido (actualizaciones de ubicación en vivo, pujas en tiempo real). Vaciar un pendiente de tareas desactualizadas es esfuerzo desperdiciado; descarta o fusiona en su lugar.
- Se requiere un orden global estricto entre todas las tareas y, por lo tanto, el consumidor debe ser de un solo hilo. La nivelación sigue funcionando, pero sé honesto: el rendimiento queda limitado a uno.
- El sistema es pequeño y la carga es plana. Una llamada directa con un [Tiempo de espera](../tiempo-de-espera/) y un [Reintento](../reintento/) es más simple.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Protege a los servicios limitados de las ráfagas y mantiene constante su carga | Agrega latencia: las tareas esperan en fila durante los picos |
| Dimensiona la capacidad para la carga promedio en lugar del pico | Cambia la interfaz a asíncrona; quienes llaman necesitan sondear el estatus o recibir notificaciones |
| Los productores siguen respondiendo y disponibles mientras el servicio está lento o caído | Requiere un procesamiento idempotente porque la entrega es al menos una vez |
| La cola durable significa que el trabajo aceptado no se pierde | Otro componente que operar, monitorear y pagar |
| Desacopla el despliegue y la falla de productores y consumidores | Un pendiente creciente puede ocultar una interrupción hasta que los resultados llegan horas tarde |

La tensión central está entre absorber la carga y ocultar la sobrecarga. Una cola hace que un servicio se vea sano desde fuera aunque se esté quedando atrás sin remedio. La [ley de Little](https://en.wikipedia.org/wiki/Little%27s_law) da la vista honesta: la espera promedio es igual al pendiente dividido entre el rendimiento. Monitorea la edad del mensaje más viejo, no solo la profundidad de la cola, y decide de antemano qué tan viejo puede volverse el trabajo antes de expirarlo o dejar de aceptar más. Una cola es un búfer para los picos, no un sustituto de la capacidad.

## Notas de implementación

- **Alerta según la edad de los mensajes.** La profundidad te dice cuánto trabajo espera; la edad del mensaje más viejo te dice qué tan atrasado vas. Llama a alguien según la edad.
- **Diseña para la entrega al menos una vez.** Los consumidores verán duplicados después de las caídas y de los tiempos de espera de visibilidad. Usa un [Receptor idempotente](../receptor-idempotente/) o claves de idempotencia en las llamadas posteriores.
- **Configura una cola de mensajes muertos.** Sin una, un mensaje venenoso se reintenta para siempre y desperdicia una parte de tu capacidad cuidadosamente limitada. Envíalo a un [Canal de mensajes muertos](../canal-de-mensajes-muertos/) después de unos cuantos intentos.
- **Acota el pendiente y expira el trabajo desactualizado.** El artículo de la Amazon Builders' Library sobre los pendientes de las colas describe cómo un pendiente que tarda horas en vaciarse convierte una interrupción corta en una larga. Un tiempo de vida por mensaje, y un pendiente máximo en la recepción, mantienen acotada la recuperación.
- **Elige un mecanismo de nivelación.** La concurrencia fija se adapta de forma automática a la latencia del servicio. Un límite de tasa con token bucket da una tasa de solicitudes precisa. Muchos equipos usan ambos: la concurrencia como el límite principal y un tope de tasa como protección.
- **Autoescala los consumidores dentro de los límites.** Escalar los consumidores según la profundidad de la cola está bien, siempre que el máximo coincida con el límite posterior. De lo contrario, reconstruiste la sobrecarga original con pasos extra.
- **Usa prioridades cuando no todo el trabajo es igual.** Si algunas tareas deben saltarse la fila, usa una [Cola de prioridad](../cola-de-prioridad/) o colas separadas por clase.
- **Tiempo de espera de visibilidad más largo que el tiempo de procesamiento.** Si es demasiado corto, el mensaje de un consumidor lento pero sano se vuelve a entregar a otro consumidor mientras todavía está en curso.

## Usos conocidos

- Amazon SQS frente a funciones de AWS Lambda o flotas de workers, con la configuración de concurrencia máxima de la fuente de eventos actuando como la perilla de nivelación.
- Las colas de Azure Queue Storage y Azure Service Bus frente a Azure Functions o worker roles, como se describe en el patrón del Azure Architecture Center.
- Las colas de trabajo de RabbitMQ con un límite de prefetch del consumidor, que acota cuántos mensajes sin confirmar retiene cada consumidor.
- Los sistemas de procesos en segundo plano como Sidekiq, Celery y BullMQ, que persisten los trabajos y los ejecutan mediante pools de workers de tamaño fijo.
- Los pipelines de pagos y de pedidos en general, donde la aceptación del pedido se desacopla de los pasos de preparación de pedidos que llaman a sistemas de socios más lentos.

## Patrones relacionados

- [Consumidores en competencia](../consumidores-en-competencia/): varios consumidores en una cola para aumentar el rendimiento; combínalo con la nivelación acotando el número de consumidores.
- [Estrangulamiento](../estrangulamiento/): controla cuánto puede usar un consumidor o un inquilino; la nivelación difiere el trabajo en lugar de rechazarlo.
- [Contrapresión](../contrapresión/): empuja la reducción de velocidad río arriba; la alternativa cuando el trabajo no puede diferirse indefinidamente.
- [Descarte de carga](../descarte-de-carga/): qué hacer cuando el propio pendiente crece demasiado.
- [Cola de prioridad](../cola-de-prioridad/): permite que las tareas urgentes eviten un pendiente largo.
- [Solicitud-respuesta asíncrona](../solicitud-respuesta-asíncrona/): cómo conocen quienes llaman el resultado del trabajo encolado.
- [Canal de mensajes muertos](../canal-de-mensajes-muertos/): a donde van los mensajes cuando el procesamiento sigue fallando.
- [Receptor idempotente](../receptor-idempotente/): hace segura la entrega al menos una vez.

## Referencias y lecturas adicionales

- Microsoft, «Queue-Based Load Leveling pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/queue-based-load-leveling>
- Microsoft, «Competing Consumers pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/competing-consumers>
- Microsoft, «Priority Queue pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/priority-queue>
- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. <https://www.enterpriseintegrationpatterns.com/>
- David Yanacek, «Avoiding insurmountable queue backlogs», Amazon Builders' Library. <https://aws.amazon.com/builders-library/avoiding-insurmountable-queue-backlogs/>
- Betsy Beyer, Chris Jones, Jennifer Petoff y Niall Richard Murphy (editores), *Site Reliability Engineering*, O'Reilly, 2016, capítulo 21, «Handling Overload». <https://sre.google/sre-book/handling-overload/>
- Amazon Web Services, «Using Lambda with Amazon SQS», AWS Lambda Developer Guide. <https://docs.aws.amazon.com/lambda/latest/dg/with-sqs.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017, capítulo 11, «Stream Processing». <https://dataintensive.net/>
