---
title: Canal punto a punto
slug: canal-punto-a-punto
category: enterprise-integration
kind: pattern
summary: Un canal que entrega cada mensaje a exactamente un receptor, aunque estén escuchando varios receptores.
aliases:
  - Cola
  - Cola de mensajes
  - Point-to-Point Channel
  - Queue
  - Message Queue
tags:
  - messaging
  - queues
  - integration
  - eip
related:
  - canal-de-mensajes
  - canal-de-publicación-suscripción
  - consumidores-en-competencia
  - mensaje-de-comando
  - nivelación-de-carga-basada-en-colas
  - receptor-idempotente
  - canal-de-mensajes-muertos
  - consumidor-por-sondeo
---
# Canal punto a punto

## Resumen

Un canal punto a punto garantiza que cada mensaje que lleva lo consuma exactamente un receptor. Muchos receptores pueden escuchar en el canal, pero cuando uno de ellos toma un mensaje, ningún otro receptor lo recibe. Esta es la semántica de una cola de trabajo, y es el canal correcto para los comandos y los trabajos que deben hacerse una vez, no una vez por cada oyente.

## También conocido como

Cola (queue), cola de mensajes. En Jakarta Messaging (antes JMS) es una `Queue` en contraste con un `Topic`; en Azure Service Bus y en Amazon SQS es simplemente una cola.

## Intención

Asegurar que exactamente un receptor consuma cualquier mensaje dado, para que el trabajo que describe el mensaje se realice una sola vez.

## Problema

Una tienda en línea envía solicitudes de captura de pago a un servicio de pagos. Cuando un pedido se envía, el servicio de preparación de pedidos publica «captura 84,20 $ del pedido 7781». Para gestionar el tráfico del Black Friday, el equipo de pagos ejecuta seis instancias de su trabajador de capturas.

El primer diseño usó la función de difusión del broker, porque era lo que el equipo ya tenía para los eventos de pedidos. Cada instancia recibía cada solicitud de captura. Cada instancia revisaba la base de datos, veía que el pago todavía no estaba capturado y llamaba al proveedor de pagos. A varios clientes se les cobró dos veces antes de que alguien lo notara, y la «corrección» (un candado distribuido alrededor de cada captura) redujo el rendimiento al de una sola instancia.

El trabajo de una solicitud de captura debe ocurrir una vez. Quieres agregar trabajadores para ir más rápido, no para hacer el mismo trabajo más veces. El propio canal debería decidir quién hace el trabajo, y debería hacerlo exactamente una vez por mensaje.

## Contexto y fuerzas

- **Algunos mensajes describen trabajo, no noticias.** Un comando como «captura este pago» o «genera esta factura» debería ejecutarse una vez. Un evento como «pedido enviado» puede interesarles a muchas partes.
- **El rendimiento necesita escalado horizontal.** Quieres agregar receptores para procesar más mensajes por segundo sin código de coordinación.
- **Los receptores fallan.** Un receptor puede caerse después de tomar un mensaje y antes de terminarlo. El mensaje no debe perderse.
- **El procesamiento exactamente una vez es difícil.** Los brokers normalmente pueden prometer entrega al menos una vez, lo que significa que un mensaje ocasionalmente puede llegar dos veces.
- **El orden compite con el paralelismo.** Varios receptores trabajando en paralelo terminarán los mensajes en un orden distinto al que se enviaron.
- **Los emisores no deberían elegir un trabajador específico.** Dirigirse a una instancia en particular acopla al emisor con el despliegue del receptor.

## Solución

Envía el mensaje por un canal punto a punto. El canal guarda los mensajes hasta que un receptor los toma y entrega cada mensaje a un solo receptor. Si hay varios receptores conectados, se convierten en [Consumidores en competencia](../consumidores-en-competencia/): el canal reparte los mensajes entre ellos, y cada mensaje se consume una vez.

Para sobrevivir a los fallos de los receptores, los brokers combinan la entrega punto a punto con confirmaciones. Un receptor toma un mensaje, lo que lo oculta de los demás receptores por un tiempo (un arrendamiento, un candado o un tiempo de visibilidad). Si el receptor confirma antes de que expire el arrendamiento, el mensaje se elimina. Si se cae o el arrendamiento expira, el mensaje vuelve a estar disponible para otro receptor. Después de un número configurado de intentos fallidos, el broker mueve el mensaje a un [Canal de mensajes muertos](../canal-de-mensajes-muertos/).

Los participantes son:

- **Emisor**: publica el mensaje en el canal. No sabe cuántos receptores existen ni cuál procesará el mensaje.
- **Canal punto a punto**: una [cola de mensajes](https://en.wikipedia.org/wiki/Message_queue) que guarda los mensajes de forma durable y entrega cada uno a un receptor.
- **Receptores**: uno o más consumidores conectados al canal, normalmente instancias idénticas del mismo servicio.
- **Canal de mensajes muertos**: a donde van los mensajes cuando no pueden procesarse después de intentos repetidos.

Observa lo que el canal no promete. El consumo por exactamente uno desde el punto de vista del canal no es lo mismo que el procesamiento exactamente una vez: si un receptor termina el trabajo y se cae antes de confirmar, el mensaje se vuelve a entregar y el trabajo ocurre de nuevo. Haz que los receptores sean un [Receptor idempotente](../receptor-idempotente/) para que un duplicado sea inofensivo.

## Estructura

```mermaid
flowchart LR
    F[Fulfillment service] -->|CapturePayment| Q[(payments.capture<br/>point-to-point)]
    Q -->|message 1| W1[Capture worker A]
    Q -->|message 2| W2[Capture worker B]
    Q -->|message 3| W3[Capture worker C]
    Q -.->|after max attempts| DLQ[(payments.capture.dlq)]
```

El servicio de preparación de pedidos envía cada solicitud de captura una vez. La cola le da el mensaje 1 al trabajador A, el mensaje 2 al trabajador B y el mensaje 3 al trabajador C. Ningún mensaje va a dos trabajadores al mismo tiempo. Si el trabajador B se cae mientras tiene el mensaje 2, el arrendamiento expira y la cola le entrega el mensaje 2 a otro trabajador. Un mensaje que falla repetidamente se mueve a la cola de mensajes muertos en lugar de bloquear a los demás.

## Ejemplo

El receptor de abajo está escrito contra una interfaz de cola pequeña modelada a partir de las operaciones de recepción, confirmación y extensión del arrendamiento que ofrecen la mayoría de los brokers. Procesa comandos de captura con un número limitado de mensajes concurrentes y registra los IDs de los comandos procesados para que las reentregas sean inofensivas.

```typescript
interface QueueMessage<T> {
  messageId: string;
  deliveryCount: number;
  body: T;
}

interface PointToPointQueue<T> {
  send(body: T, options?: { messageId?: string }): Promise<void>;
  receive(options: { maxMessages: number; waitSeconds: number; leaseSeconds: number }): Promise<QueueMessage<T>[]>;
  complete(message: QueueMessage<T>): Promise<void>;  // remove from the queue
  abandon(message: QueueMessage<T>): Promise<void>;   // make visible again now
}

interface CapturePayment {
  commandId: string;
  orderId: string;
  paymentIntentId: string;
  amountCents: number;
  currency: string;
}
```

El emisor publica un comando y sigue adelante. Fija el ID del mensaje igual al ID del comando, lo que permite que los brokers con detección de duplicados descarten los reenvíos accidentales:

```typescript
async function requestCapture(queue: PointToPointQueue<CapturePayment>, order: { id: string; paymentIntentId: string; totalCents: number }) {
  const command: CapturePayment = {
    commandId: "capture-" + order.id,
    orderId: order.id,
    paymentIntentId: order.paymentIntentId,
    amountCents: order.totalCents,
    currency: "USD",
  };
  await queue.send(command, { messageId: command.commandId });
}
```

Cada instancia del trabajador ejecuta el mismo bucle. Ejecutar seis copias de este proceso te da seis consumidores en competencia sin ninguna otra coordinación:

```typescript
interface ProcessedCommands {
  has(commandId: string): Promise<boolean>;
  record(commandId: string): Promise<void>;
}

interface PaymentProvider {
  capture(paymentIntentId: string, amountCents: number, idempotencyKey: string): Promise<void>;
}

export async function runCaptureWorker(
  queue: PointToPointQueue<CapturePayment>,
  processed: ProcessedCommands,
  provider: PaymentProvider,
  signal: AbortSignal,
): Promise<void> {
  while (!signal.aborted) {
    const batch = await queue.receive({ maxMessages: 10, waitSeconds: 20, leaseSeconds: 60 });

    await Promise.all(
      batch.map(async (message) => {
        const { commandId, paymentIntentId, amountCents } = message.body;
        try {
          if (await processed.has(commandId)) {
            await queue.complete(message); // duplicate delivery: already done
            return;
          }
          // The idempotency key makes a repeated capture a no-op at the provider.
          await provider.capture(paymentIntentId, amountCents, commandId);
          await processed.record(commandId);
          await queue.complete(message);
        } catch (error) {
          console.error("capture failed", { commandId, attempt: message.deliveryCount, error });
          await queue.abandon(message); // broker dead-letters after max attempts
        }
      }),
    );
  }
}

declare const captureQueue: PointToPointQueue<CapturePayment>;
declare const processedCommands: ProcessedCommands;
declare const paymentProvider: PaymentProvider;

const shutdown = new AbortController();
process.once("SIGTERM", () => shutdown.abort());
await runCaptureWorker(captureQueue, processedCommands, paymentProvider, shutdown.signal);
```

Aquí se ven dos capas de protección contra los cobros dobles. La tabla de comandos procesados del trabajador le permite saltarse las reentregas que ya gestionó sin volver a llamar al proveedor. La clave de [idempotencia](https://en.wikipedia.org/wiki/Idempotence) que se le pasa al proveedor de pagos cubre las ventanas estrechas que la tabla no cubre: un trabajador que capturó el pago y se cayó antes de registrarlo, o dos entregas del mismo mensaje compitiendo entre sí después de que expiró un arrendamiento. Registrar solo después de que la captura tiene éxito importa; registrar primero permitiría que una caída entre ambos pasos marcara como hecha una captura que nunca ocurrió. El canal garantiza un consumidor a la vez; el receptor lo convierte en un solo efecto.

## Cuándo usarlo

- El mensaje es un comando o un trabajo que debe realizarse una vez: capturar un pago, enviar un correo, redimensionar una imagen, generar un informe.
- Quieres escalar el procesamiento agregando receptores idénticos sin escribir código de coordinación.
- Necesitas absorber ráfagas: la cola guarda el trabajo mientras los receptores procesan a su propio ritmo (consulta [Nivelación de carga basada en colas](../nivelación-de-carga-basada-en-colas/)).
- El emisor y el receptor deberían estar desacoplados en el tiempo, para que el receptor pueda estar caído por mantenimiento sin que el emisor falle.
- Exactamente un servicio es responsable de gestionar un tipo dado de solicitud, y quieres que esa propiedad se exprese en la topología.

## Cuándo no usarlo

- Varias partes independientes necesitan el mismo mensaje, como el correo, la analítica y la fidelización reaccionando a «pedido realizado». Usa un [Canal de publicación-suscripción](../canal-de-publicación-suscripción/).
- El orden global estricto importa más que el rendimiento. Los receptores en competencia reordenan el trabajo; usa un solo receptor, o un orden por particiones o por sesiones con una clave de entidad.
- Quien llama necesita una respuesta inmediata para continuar. Una llamada síncrona, o la [Solicitud-respuesta](../solicitud-respuesta/) con un tiempo de espera, encaja mejor que disparar y olvidar.
- Tienes previsto tener muchos tipos distintos de receptor en una cola, cada uno tomando solo algunos mensajes. Esa es una señal de que necesitas canales separados, quizás un [Canal por tipo de datos](../canal-por-tipo-de-datos/) para cada tipo de mensaje.
- Los mensajes deben reproducirse después para consumidores nuevos. Una cola borra los mensajes una vez consumidos; un log de solo anexado los conserva.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Cada mensaje lo consume un receptor, lo que coincide con la semántica de los comandos | El procesamiento exactamente una vez todavía requiere receptores idempotentes |
| Escala agregando receptores; el canal equilibra la carga | Los receptores en paralelo procesan los mensajes fuera de orden |
| Un búfer durable desacopla en el tiempo al emisor y al receptor | La profundidad de la cola puede ocultar un atraso creciente hasta que la latencia es inaceptable |
| Los receptores que fallan no pierden mensajes; los arrendamientos y la reentrega los recuperan | Los mensajes venenosos pueden dar vueltas hasta llegar a la cola de mensajes muertos |
| Propiedad clara: una cola, un servicio responsable | Agregar una segunda parte interesada implica cambiar la topología |

La tensión central está entre «una vez» y «de forma fiable». El canal puede asegurarse de que solo un receptor tenga un mensaje a la vez, y las confirmaciones aseguran que el mensaje no se pierda cuando un receptor muere. Esos dos mecanismos juntos producen procesamiento al menos una vez, no exactamente una vez: la brecha entre hacer el trabajo y confirmarlo siempre puede producir un duplicado. Acéptalo y diseña los receptores para que toleren los duplicados, en lugar de perseguir una función del broker que prometa lo contrario en todos los modos de fallo.

## Notas de implementación

- **Fija un arrendamiento más largo que el trabajo.** Si el procesamiento puede tardar más que el tiempo de visibilidad o la duración del candado, extiende el arrendamiento periódicamente, o un segundo receptor empezará el mismo mensaje.
- **Limita los intentos de entrega.** Configura un número máximo de entregas y un canal de mensajes muertos, y alerta sobre la profundidad de la cola de mensajes muertos.
- **Limita la concurrencia por receptor.** Los tamaños de prefetch o de lote demasiado grandes dejan sin trabajo a otros receptores y hacen más costosas las caídas.
- **Usa los IDs de mensaje para detectar duplicados.** Donde el broker lo admita, un ID de mensaje determinista le permite descartar los reenvíos accidentales del emisor.
- **Particiona cuando necesites orden.** Agrupa los mensajes por una clave (por ejemplo, el ID del pedido) en sesiones o particiones para que los mensajes de una entidad se procesen en orden mientras las distintas entidades se ejecutan en paralelo.
- **Supervisa la antigüedad de la cola, no solo su profundidad.** La antigüedad del mensaje más antiguo te dice cuánto retraso llevas en el tiempo, que es lo que sienten las personas usuarias.
- **Mantén un tipo de mensaje por cola.** Hace más simples a los receptores y más fáciles de entender los mensajes muertos.

## Usos conocidos

- Las colas estándar y FIFO de Amazon SQS, con tiempos de visibilidad y políticas de redirección a colas de mensajes muertos.
- Las colas de Azure Service Bus, con recepción peek-lock, sesiones para el procesamiento en orden y detección de duplicados.
- Las colas de RabbitMQ con varios consumidores conectados, donde el broker entrega cada mensaje a un consumidor y requiere confirmación.
- Los destinos `Queue` de Jakarta Messaging en los servidores de aplicaciones Java.
- Los sistemas de trabajos en segundo plano como Sidekiq, Celery y BullMQ son canales punto a punto con una API orientada a trabajos encima.

## Patrones relacionados

- [Canal de mensajes](../canal-de-mensajes/): el concepto general; punto a punto es una de sus dos semánticas de entrega básicas.
- [Canal de publicación-suscripción](../canal-de-publicación-suscripción/): la otra semántica básica, que entrega una copia a cada suscriptor.
- [Consumidores en competencia](../consumidores-en-competencia/): varios receptores en un canal punto a punto que comparten la carga.
- [Mensaje de comando](../mensaje-de-comando/): el tipo de mensaje que normalmente viaja por un canal punto a punto.
- [Nivelación de carga basada en colas](../nivelación-de-carga-basada-en-colas/): usa una cola como búfer para suavizar las ráfagas de trabajo.
- [Receptor idempotente](../receptor-idempotente/): hace inofensivos los mensajes reentregados.
- [Canal de mensajes muertos](../canal-de-mensajes-muertos/): a donde van los mensajes cuando ningún receptor puede procesarlos.
- [Consumidor por sondeo](../consumidor-por-sondeo/): el bucle de recepción que usan la mayoría de los clientes de colas.

## Referencias y lecturas adicionales

- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. Capítulo 4, «Messaging Channels».
- Gregor Hohpe y Bobby Woolf, «Point-to-Point Channel», sitio web de Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/PointToPointChannel.html>
- Microsoft, «Competing Consumers pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/competing-consumers>
- Microsoft, «Queue-Based Load Leveling pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/queue-based-load-leveling>
- Microsoft, «Service Bus queues, topics, and subscriptions», documentación de Azure. <https://learn.microsoft.com/en-us/azure/service-bus-messaging/service-bus-queues-topics-subscriptions>
- Amazon Web Services, «Amazon SQS visibility timeout». <https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-visibility-timeout.html>
- Documentación de RabbitMQ, «AMQP 0-9-1 Model Explained». <https://www.rabbitmq.com/tutorials/amqp-concepts>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017. El capítulo 11 compara las colas de mensajes con los brokers basados en logs.
- Wikipedia, «Message queue». <https://en.wikipedia.org/wiki/Message_queue>
