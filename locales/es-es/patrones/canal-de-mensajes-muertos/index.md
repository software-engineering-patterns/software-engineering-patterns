---
title: Canal de mensajes muertos
slug: canal-de-mensajes-muertos
category: enterprise-integration
kind: pattern
summary: Cuando el sistema de mensajería no puede entregar un mensaje, mueve el mensaje a un canal dedicado en lugar de perderlo o reintentarlo para siempre.
aliases:
  - Cola de mensajes muertos
  - Tópico de mensajes muertos
  - Dead Letter Channel
  - Dead letter queue
  - DLQ
  - Dead letter topic
  - Dead letter exchange
tags:
  - messaging
  - error-handling
  - fault-tolerance
  - integration
related:
  - canal-de-mensajes-inválidos
  - entrega-garantizada
  - expiración-de-mensajes
  - reintento
  - receptor-idempotente
  - consumidores-en-competencia
  - almacén-de-mensajes
  - purgador-de-canales
---
# Canal de mensajes muertos

## Resumen

Un canal de mensajes muertos es donde el sistema de mensajería pone los mensajes que ya dejó de intentar entregar: mensajes que expiraron, mensajes que superaron su máximo de intentos de entrega y mensajes que no pudieron enrutarse a ninguna parte. En lugar de descartarse o volver a entregarse para siempre, el mensaje cae en un canal que el personal de operaciones y las herramientas pueden supervisar, inspeccionar y desde el cual pueden reproducir. El nombre viene de la oficina de [correo muerto](https://en.wikipedia.org/wiki/Dead_mail) del servicio postal para las cartas que no pueden entregarse.

## También conocido como

Cola de mensajes muertos (dead letter queue, DLQ), tópico de mensajes muertos (dead letter topic), exchange de mensajes muertos (dead letter exchange, en RabbitMQ). Algunos equipos llaman «redrive» al paso de reproducción, por el término que usa Amazon SQS.

## Intención

Limitar el esfuerzo que el sistema de mensajería gasta en un mensaje que no puede entregar, y conservar ese mensaje, con la razón por la que falló, en algún lugar visible, para que un mensaje malo no pueda dar vueltas para siempre y nada se pierda en silencio.

## Problema

Un servicio de pagos consume eventos `PaymentCaptured` de una cola y los escribe en un libro mayor. Un evento hace referencia a una cuenta de comercio que se borró una hora antes, así que la inserción en el libro mayor viola una clave foránea. El consumidor lanza una excepción, el broker vuelve a entregar, el consumidor lanza otra vez. El broker seguirá haciéndolo mientras se lo permitas.

De ahí salen tres cosas malas. El consumidor quema CPU y volumen de logs en un mensaje que nunca tendrá éxito. Si la cola está ordenada, cada pago que viene detrás espera. Y con varios consumidores en competencia, el mensaje venenoso rebota entre ellos, a veces tumbando procesos que luego sueltan los mensajes sanos que tenían.

Otros mensajes no entregables tienen otro aspecto pero causan el mismo dolor. Una actualización de precio se queda en la cola más allá de su expiración porque los consumidores estaban caídos por mantenimiento; entregarla ahora aplicaría un precio antiguo. Un mensaje se publica en un exchange cuyo binding se eliminó en un despliegue, así que el broker no tiene ninguna cola dónde ponerlo. Una cola llega a su límite de longitud durante un pico de tráfico.

En cada caso, el sistema de mensajería se enfrenta a un mensaje que no puede entregar de forma útil. Necesita una regla para saber cuándo dejar de intentar, y un lugar dónde poner el mensaje cuando deja de hacerlo.

## Contexto y fuerzas

- **Los reintentos ayudan con los fallos transitorios y estorban con los permanentes.** Un interbloqueo se resuelve en el segundo intento. Una clave foránea faltante no.
- **El broker no puede distinguirlas.** Desde el punto de vista del broker, un consumidor que se cayó y un consumidor que rechazó un mensaje parecen iguales: sin confirmación.
- **La [Entrega garantizada](../entrega-garantizada/) promete no perder mensajes.** Descartar un mensaje no entregable rompe esa promesa.
- **El rendimiento y el orden importan.** Un mensaje que se reintenta a la cabeza de una cola bloquea todo lo que viene detrás.
- **Alguien tiene que decidir tarde o temprano.** Un mensaje muerto necesita una persona o una política automatizada que lo corrija y lo reproduzca, o que lo descarte de forma consciente.
- **El volumen puede ser grande.** Una caída en una dependencia posterior puede mandar a mensajes muertos miles de mensajes en minutos, así que el canal, sus alertas y sus herramientas de reproducción deben aguantar volúmenes grandes.

## Solución

Configura el sistema de mensajería con una política de entrega y un canal de mensajes muertos. La política dice cuándo un mensaje está muerto: un recuento de entregas por encima de un límite, una antigüedad por encima de su tiempo de vida, ninguna ruta que coincida o un rechazo explícito sin volver a encolar. Cuando la política se activa, el sistema mueve el mensaje, junto con metadatos que describen el porqué, al canal de mensajes muertos, y lo quita del canal original.

Los participantes son:

- **Canal de origen**: la cola o la suscripción en la que estaba el mensaje.
- **Sistema de mensajería**: el broker, o una biblioteca de consumo que actúa en su nombre, que cuenta los intentos, revisa la expiración y realiza el movimiento.
- **Política de entrega**: el máximo de intentos de entrega, el tiempo de vida y qué rechazos cuentan como definitivos.
- **Canal de mensajes muertos**: el destino de los mensajes muertos. Normalmente uno por cola de origen, a veces uno compartido por sistema.
- **Metadatos de mensajes muertos**: el motivo, el canal de origen, el recuento de entregas, la hora de la primera y el último fallo, y el último error del que informó el consumidor.
- **Herramientas de operación**: alertas sobre la profundidad de los mensajes muertos, un visor para inspeccionar los mensajes y una herramienta de redrive que los devuelve al origen después de corregir la causa.

Ayuda tener claro qué va dónde. El canal de mensajes muertos es el mecanismo del sistema de mensajería para los mensajes que no pudo entregar. El [Canal de mensajes inválidos](../canal-de-mensajes-inválidos/) es el mecanismo de la aplicación receptora para los mensajes que recibió pero juzgó mal formados. Muchos brokers ofrecen una sola cola de mensajes muertos que sirve para ambos, lo cual está bien, siempre que los metadatos registren qué tipo de fallo puso ahí cada mensaje. Tratarlos igual en tus runbooks lleva a reproducir mensajes que nunca podrán tener éxito.

## Estructura

```mermaid
sequenceDiagram
    participant P as Producer
    participant Q as payments.captured
    participant C as Consumer
    participant D as payments.captured.dlq
    participant O as Operator tool
    P->>Q: PaymentCaptured
    loop up to maxDeliveries
        Q->>C: deliver (attempt n)
        C-->>Q: failure, no ack
    end
    Q->>D: move with reason and delivery count
    D->>O: depth alert
    O->>D: inspect, then fix the cause
    O->>Q: redrive selected messages
    Q->>C: deliver again
    C-->>Q: ack
```

El productor publica como siempre. El broker entrega el mensaje, el consumidor falla y el broker cuenta el intento. Después del número configurado de intentos, el broker mueve el mensaje a la cola de mensajes muertos con propiedades de diagnóstico. Una alerta sobre la profundidad de la cola de mensajes muertos hace intervenir a una persona, que encuentra y corrige la causa (aquí, restaurar el registro del comercio) y luego hace el redrive de los mensajes a la cola de origen, donde ahora tienen éxito.

## Ejemplo

La mayoría de los brokers implementan el movimiento por ti, así que el trabajo del lado de la aplicación está en tres lugares: clasificar los fallos para que los permanentes mueran rápido, registrar diagnósticos útiles y construir herramientas de redrive seguras. El consumidor de abajo se ejecuta sobre un broker con un recuento máximo de entregas configurado, y se salta ese recuento para los fallos que sabe que son permanentes.

```typescript
interface Delivery<T> {
  messageId: string;
  body: T;
  deliveryCount: number;
  enqueuedAt: Date;
}

interface QueueReceiver<T> {
  receive(maxMessages: number): Promise<Delivery<T>[]>;
  complete(delivery: Delivery<T>): Promise<void>;
  abandon(delivery: Delivery<T>): Promise<void>; // makes it visible again; counts an attempt
  deadLetter(delivery: Delivery<T>, reason: string, description: string): Promise<void>;
}

interface PaymentCaptured {
  paymentId: string;
  merchantId: string;
  amountCents: number;
  currency: string;
  capturedAt: string;
}

export class PermanentFailure extends Error {
  constructor(public readonly code: string, message: string) {
    super(message);
    this.name = "PermanentFailure";
  }
}

const MAX_DELIVERIES = 5; // mirrors the queue's configured limit

export async function runLedgerConsumer(
  receiver: QueueReceiver<PaymentCaptured>,
  recordInLedger: (event: PaymentCaptured) => Promise<void>,
  log: (entry: Record<string, unknown>) => void,
  signal: AbortSignal,
): Promise<void> {
  while (!signal.aborted) {
    const batch = await receiver.receive(10);
    for (const delivery of batch) {
      try {
        await recordInLedger(delivery.body);
        await receiver.complete(delivery);
      } catch (error) {
        if (error instanceof PermanentFailure) {
          // No point waiting for the broker to count to MAX_DELIVERIES.
          await receiver.deadLetter(delivery, error.code, error.message);
          log({ level: "warn", event: "dead-lettered", messageId: delivery.messageId, code: error.code });
        } else {
          log({
            level: delivery.deliveryCount >= MAX_DELIVERIES ? "error" : "info",
            event: "delivery-failed",
            messageId: delivery.messageId,
            attempt: delivery.deliveryCount,
            error: String(error),
          });
          await receiver.abandon(delivery); // the broker dead-letters after the limit
        }
      }
    }
  }
}
```

La herramienta de redrive es donde ocurre la mayor parte del daño real, porque la gente la ejecuta con prisa durante un incidente. Esta versión devuelve los mensajes en lotes pequeños, conserva sus identificadores para que un [Receptor idempotente](../receptor-idempotente/) pueda descartar los duplicados, se salta los mensajes cuyo motivo dice que nunca podrán tener éxito y se detiene en un tope para que un error no inunde la cola de origen.

```typescript
interface DeadLetter<T> {
  messageId: string;
  body: T;
  reason: string;           // for example "MaxDeliveryCountExceeded" or "merchant-not-found"
  sourceQueue: string;
  deadLetteredAt: Date;
}

interface DeadLetterQueue<T> {
  peekBatch(max: number): Promise<DeadLetter<T>[]>;
  remove(letter: DeadLetter<T>): Promise<void>;
}

interface QueueSender<T> {
  send(queue: string, body: T, options: { messageId: string; headers: Record<string, string> }): Promise<void>;
}

export interface RedriveOptions {
  maxMessages: number;
  batchSize: number;
  pauseBetweenBatchesMs: number;
  include: (letter: DeadLetter<unknown>) => boolean;
}

export async function redrive<T>(
  dlq: DeadLetterQueue<T>,
  sender: QueueSender<T>,
  options: RedriveOptions,
): Promise<{ moved: number; skipped: number }> {
  let moved = 0;
  let skipped = 0;
  while (moved < options.maxMessages) {
    const batch = await dlq.peekBatch(Math.min(options.batchSize, options.maxMessages - moved));
    const eligible = batch.filter((letter) => options.include(letter));
    skipped += batch.length - eligible.length;
    if (eligible.length === 0) break;
    for (const letter of eligible) {
      await sender.send(letter.sourceQueue, letter.body, {
        messageId: letter.messageId, // same id, so duplicates are detectable downstream
        headers: { "x-redriven-at": new Date().toISOString(), "x-dead-letter-reason": letter.reason },
      });
      await dlq.remove(letter); // only after the send succeeded
      moved++;
    }
    await new Promise((resolve) => setTimeout(resolve, options.pauseBetweenBatchesMs));
  }
  return { moved, skipped };
}

// During an incident review: replay only messages that died from the outage.
declare const paymentsDlq: DeadLetterQueue<PaymentCaptured>;
declare const paymentsSender: QueueSender<PaymentCaptured>;

const result = await redrive(paymentsDlq, paymentsSender, {
  maxMessages: 5_000,
  batchSize: 50,
  pauseBetweenBatchesMs: 500,
  include: (letter) => letter.reason === "MaxDeliveryCountExceeded",
});
console.log(`redriven ${result.moved}, left for review ${result.skipped}`);
```

Del lado de la infraestructura, la propia cola lleva la política. En Amazon SQS, eso es una política de redrive con un `maxReceiveCount` en la cola de origen. En RabbitMQ, es un argumento o una política `dead-letter-exchange` en la cola, más un límite de entregas en las colas quorum. En Azure Service Bus, cada cola y cada suscripción tiene una subcola de mensajes muertos integrada y una configuración `MaxDeliveryCount`.

## Cuándo usarlo

- Usas la [Entrega garantizada](../entrega-garantizada/) y no puedes permitirte el lujo de perder mensajes, pero debes dejar de reintentar los mensajes que nunca tendrán éxito.
- Los consumidores reintentan cuando fallan, así que, de otro modo, un solo mensaje venenoso podría dar vueltas para siempre.
- Los mensajes llevan un tiempo de vida mediante la [Expiración de mensajes](../expiración-de-mensajes/), y quieres saber cuáles expiraron en lugar de perderlos en silencio.
- El enrutamiento se configura en tiempo de ejecución (bindings, suscripciones, filtros), así que un mensaje puede terminar sin destino.
- Ejecutas [Consumidores en competencia](../consumidores-en-competencia/), donde un mensaje venenoso puede tumbar repetidamente a los trabajadores.

## Cuándo no usarlo

- Como la única gestión de errores para los fallos transitorios. Si una API posterior está caída diez minutos y tu límite de entregas es de tres intentos rápidos, mandarás a mensajes muertos mensajes sanos. Usa primero una política de [Reintento](../reintento/) con espera creciente.
- Para los datos de mejor esfuerzo donde la pérdida es aceptable, como las lecturas de sensores que se refrescan con frecuencia. Descartar el mensaje es más simple.
- Cuando no hay responsable. Una cola de mensajes muertos sobre la que nadie recibe alertas ni la vacía es una fuga de memoria lenta con un nombre engañoso.
- Como cola de trabajo para los resultados normales del negocio, como «pago rechazado». Un pago rechazado es un resultado válido y merece su propio evento, no un mensaje muerto.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los mensajes venenosos dejan de bloquear y tumbar a los consumidores | Quitar un mensaje del flujo rompe el orden por clave |
| Los mensajes no entregables se conservan, no se pierden | Requiere supervisión, responsables y runbooks |
| Los límites de entrega acotan el trabajo desperdiciado | Los límites demasiado bajos mandan a mensajes muertos durante caídas breves |
| Los metadatos explican por qué murió cada mensaje | El redrive puede crear duplicados y debe ser idempotente más adelante |
| La mayoría de los brokers lo admiten de forma nativa | Los mensajes muertos envejecen; reproducir un mensaje antiguo puede aplicar datos obsoletos |

La tensión central está entre darle a un mensaje suficientes oportunidades y proteger todo lo demás de él. Un límite de entregas alto tolera caídas más largas pero permite que los mensajes venenosos consuman más recursos y retrasen más tráfico. Un límite bajo protege el rendimiento pero manda a mensajes muertos los mensajes buenos cada vez que una dependencia tiene un tropiezo. La solución habitual combina tres cosas: espera creciente entre los intentos para que un límite modesto abarque una cantidad de tiempo significativa, el envío temprano y explícito a mensajes muertos para los fallos que se sabe que son permanentes, y herramientas de redrive lo bastante buenas para que mandar a mensajes muertos un mensaje sano sea una molestia menor y no una crisis.

## Notas de implementación

- **Alerta sobre la profundidad y la antigüedad.** Una cola de mensajes muertos que no está vacía merece atención; una que crece merece una alerta urgente. Lleva también la cuenta de la antigüedad del mensaje más antiguo.
- **Conserva el motivo.** Guarda el último mensaje de excepción y un resumen de la traza de pila con el mensaje muerto. «MaxDeliveryCountExceeded» por sí solo no te dice nada sobre el porqué.
- **Cuida el periodo de retención.** Las colas de mensajes muertos normalmente tienen su propia retención de mensajes. En las colas estándar de SQS, el reloj de retención de un mensaje muerto empieza desde la hora original en que se encoló, así que fija la retención de la cola de mensajes muertos más larga que la de la cola de origen.
- **Considera las consecuencias en el orden.** Si los consumidores dependen del orden por clave (por ejemplo, por cuenta), mandar a mensajes muertos un mensaje puede permitir que mensajes posteriores de la misma clave se apliquen fuera de orden. Pausa esa clave o haz tolerantes a los manejadores.
- **Cuídate de los venenosos en pub-sub.** Con tópicos y suscripciones, configura un destino de mensajes muertos por suscripción; el fallo de un suscriptor no debería afectar a los demás.
- **Purga de forma deliberada.** Los mensajes que nunca podrán tener éxito deberían archivarse en un [Almacén de mensajes](../almacén-de-mensajes/) o descartarse de forma consciente con un [Purgador de canales](../purgador-de-canales/), con un registro de la decisión.
- **Prueba el límite.** Escribe una prueba de integración que publique un mensaje que el manejador siempre rechaza, y verifica que llegue a la cola de mensajes muertos después del número configurado de intentos con los metadatos esperados.

## Usos conocidos

- Amazon SQS admite colas de mensajes muertos mediante una política de redrive con `maxReceiveCount`, y ofrece una función de redrive para devolver los mensajes a la cola de origen.
- RabbitMQ manda a mensajes muertos los mensajes que se rechazan sin volver a encolar, expiran, superan un límite de longitud de cola o superan un límite de entregas de una cola quorum, y los enruta a un exchange de mensajes muertos configurado.
- Azure Service Bus le da a cada cola y a cada suscripción de tópico una subcola de mensajes muertos y manda ahí los mensajes que superan `MaxDeliveryCount` o expiran (cuando está habilitado).
- Google Cloud Pub/Sub admite tópicos de mensajes muertos en las suscripciones con un número máximo de intentos de entrega.
- Amazon SNS admite colas de mensajes muertos para los mensajes que no pueden entregarse a un extremo suscrito.
- Apache Camel implementa un manejador de errores Dead Letter Channel que aplica políticas de reentrega antes de mover un mensaje a un extremo de mensajes muertos.

## Patrones relacionados

- [Canal de mensajes inválidos](../canal-de-mensajes-inválidos/): la contraparte a nivel de aplicación para los mensajes que llegan bien pero no pueden entenderse.
- [Entrega garantizada](../entrega-garantizada/): la promesa de no perder mensajes, que el canal de mensajes muertos cumple cuando la entrega es imposible.
- [Expiración de mensajes](../expiración-de-mensajes/): una de las razones principales por las que un mensaje queda muerto.
- [Reintento](../reintento/): gestiona los fallos transitorios antes de que el canal de mensajes muertos tome el control.
- [Receptor idempotente](../receptor-idempotente/): hace seguro el redrive cuando un mensaje se procesó parcialmente antes de fallar.
- [Consumidores en competencia](../consumidores-en-competencia/): donde los mensajes venenosos hacen más daño sin un límite de entregas.
- [Almacén de mensajes](../almacén-de-mensajes/): el archivo a largo plazo para los mensajes muertos que deben conservarse.
- [Purgador de canales](../purgador-de-canales/): vacía un canal de forma deliberada, incluida una cola de mensajes muertos después de revisarla.

## Referencias y lecturas adicionales

- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe y Bobby Woolf, «Dead Letter Channel», enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/DeadLetterChannel.html>
- Amazon Web Services, «Using dead-letter queues in Amazon SQS», Amazon SQS Developer Guide. <https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-dead-letter-queues.html>
- Documentación de RabbitMQ, «Dead Letter Exchanges». <https://www.rabbitmq.com/docs/dlx>
- Microsoft, «Overview of Service Bus dead-letter queues», documentación de Azure Service Bus. <https://learn.microsoft.com/en-us/azure/service-bus-messaging/service-bus-dead-letter-queues>
- Google Cloud, «Dead-letter topics», documentación de Pub/Sub. <https://cloud.google.com/pubsub/docs/dead-letter-topics>
- Documentación de Apache Camel, «Dead Letter Channel». <https://camel.apache.org/components/latest/eips/dead-letter-channel.html>
- Robin Moffatt, «Kafka Connect Deep Dive: Error Handling and Dead Letter Queues», blog de Confluent. <https://www.confluent.io/blog/kafka-connect-deep-dive-error-handling-dead-letter-queues/>
- Wikipedia, «Dead letter queue». <https://en.wikipedia.org/wiki/Dead_letter_queue>
