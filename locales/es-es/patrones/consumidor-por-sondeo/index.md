---
title: Consumidor por sondeo
slug: consumidor-por-sondeo
category: enterprise-integration
kind: pattern
summary: Un receptor que le pide al canal el siguiente mensaje cuando está listo, para que el consumidor controle el ritmo del consumo.
aliases:
  - Receptor síncrono
  - Consumidor de extracción
  - Polling Consumer
  - Synchronous Receiver
  - Pull Consumer
tags:
  - messaging
  - queues
  - integration
  - eip
  - flow-control
related:
  - consumidor-dirigido-por-eventos
  - consumidores-en-competencia
  - extremo-de-mensajes
  - canal-punto-a-punto
  - nivelación-de-carga-basada-en-colas
  - contrapresión
  - receptor-idempotente
  - cliente-transaccional
---
# Consumidor por sondeo

## Resumen

Un consumidor por sondeo extrae mensajes de un canal cuando decide que está listo para uno. La aplicación llama a «receive», se bloquea o espera un tiempo corto, procesa lo que obtuvo y luego vuelve a pedir. Como el consumidor conduce el ciclo, nunca recibe más trabajo del que puede manejar, y puede detenerse, ir más despacio o agrupar en lotes cuando quiera.

## También conocido como

Receptor síncrono (synchronous receiver), consumidor de extracción (pull consumer). La mayoría de las bibliotecas cliente de colas simplemente lo llaman «receive» o «poll», y los brokers en la nube llaman «pull» al modo subyacente.

## Intención

Permitir que el consumidor controle cuándo toma el siguiente mensaje, para que el consumo vaya al ritmo de la propia capacidad del consumidor y no al ritmo con que envían los productores.

## Problema

Una empresa de logística genera etiquetas de envío. Los servicios de pedidos ponen un mensaje de «crear etiqueta» en una cola por cada paquete empacado. La creación de etiquetas llama a la API de una paquetería que permite un número limitado de solicitudes por segundo y tarda hasta un segundo en responder, y la estación de trabajo de la impresora de etiquetas solo tiene unos cuantos procesos trabajadores.

La primera versión registró un callback con el broker, que empujaba los mensajes al trabajador tan rápido como llegaban. A las 8 a. m., cuando se empacaron los pedidos de la noche, miles de mensajes llegaron en unos cuantos minutos. El broker se los empujó todos al trabajador, que inició cientos de llamadas concurrentes a la paquetería, chocó con el límite de tasa de la paquetería, se quedó sin memoria por retener mensajes sin acuse de recibo y se cayó. Cuando se reinició, el broker volvió a entregar todo y el ciclo se repitió.

El trabajo en sí estaba bien, y la cola estaba haciendo su trabajo de absorber la ráfaga. El problema era quién decidía cuándo debía procesarse el siguiente mensaje. El trabajador necesitaba decir «dame uno cuando esté libre», no «envíame todo lo que tengas».

## Contexto y fuerzas

- **Los consumidores tienen capacidad finita.** Los hilos, las conexiones, la memoria y los límites de tasa de los sistemas posteriores ponen un techo a cuánto trabajo puede hacer un consumidor a la vez.
- **Los productores trabajan en ráfagas.** El tráfico llega en oleadas; una cola existe precisamente para que los consumidores no tengan que mantener el paso en tiempo real.
- **Sondear en vacío desperdicia recursos.** Preguntarle a una cola vacía cada pocos milisegundos quema CPU, red y, en los brokers en la nube que cobran por uso, dinero.
- **La latencia también importa.** Sondear con muy poca frecuencia deja mensajes esperando en la cola después de que el consumidor está libre.
- **El consumidor puede necesitar detenerse.** Los despliegues, las ventanas de mantenimiento y las caídas de los sistemas posteriores son más fáciles cuando el consumidor simplemente puede dejar de pedir.
- **Agrupar en lotes es más barato.** Muchas operaciones (inserciones en la base de datos, extremos masivos de la paquetería) son más eficientes para 50 elementos que para 50 elementos sueltos.

## Solución

Haz que el consumidor solicite mensajes de forma explícita. El consumidor ejecuta un ciclo: le pide al canal hasta N mensajes, espera un tiempo acotado si no hay ninguno disponible, procesa lo que llegó, acusa recibo de cada mensaje procesado y repite. Cuando el consumidor está ocupado, simplemente no está pidiendo, así que los mensajes se quedan seguros en el canal.

Esto es [tecnología de extracción](https://en.wikipedia.org/wiki/Pull_technology) aplicada a la mensajería. En *Enterprise Integration Patterns*, Gregor Hohpe y Bobby Woolf lo describen como un consumidor que «hace explícitamente una llamada cuando quiere recibir un mensaje», en contraste con un [Consumidor dirigido por eventos](../consumidor-dirigido-por-eventos/), cuyo código lo invoca el sistema de mensajería cuando llega un mensaje.

Los participantes son:

- **Canal**: normalmente un [Canal punto a punto](../canal-punto-a-punto/) (una cola), aunque las suscripciones de extracción sobre tópicos funcionan igual.
- **Sondeador**: el ciclo que llama a receive, decide cuántos mensajes pedir y cuánto tiempo esperar.
- **Manejador**: la lógica de la aplicación que procesa un mensaje o un lote.
- **Acusador de recibo**: confirma el procesamiento exitoso para que el broker pueda borrar el mensaje, o lo libera para que se vuelva a entregar si falla.

El refinamiento más útil por mucho es el [sondeo largo](https://en.wikipedia.org/wiki/Push_technology#Long_polling): la llamada a receive espera del lado del broker hasta cierto número de segundos a que llegue un mensaje, y luego devuelve de inmediato. Obtienes una latencia casi de empuje sin martillar una cola vacía.

## Estructura

```mermaid
sequenceDiagram
    participant P as Producer
    participant Q as Queue
    participant C as Polling Consumer
    participant H as Handler
    P->>Q: send(message)
    loop until stopped
        C->>Q: receive(max 10, wait 20s)
        Q-->>C: 0..10 messages
        C->>H: handle(batch)
        H-->>C: results
        C->>Q: acknowledge processed messages
    end
```

Los productores escriben en la cola cuando quieren. El ciclo del consumidor pide un lote, esperando del lado del broker si la cola está vacía. Solo después de que el manejador termina, el ciclo vuelve a pedir, así que el número de mensajes en tránsito nunca supera lo que el consumidor solicitó. Los mensajes sin acuse de recibo vuelven a ser visibles después de un tiempo de espera y se vuelven a entregar.

## Ejemplo

Este consumidor lee solicitudes de etiquetas de Amazon Simple Queue Service (SQS) usando el AWS SDK for JavaScript v3. Hace sondeo largo, procesa los mensajes con concurrencia acotada, borra los exitosos, se retira cuando la paquetería está sobrecargada y se detiene limpiamente al apagarse.

```typescript
import {
  SQSClient,
  ReceiveMessageCommand,
  DeleteMessageBatchCommand,
  type Message,
} from "@aws-sdk/client-sqs";

interface LabelRequest {
  parcelId: string;
  carrier: "ups" | "dhl" | "fedex";
  weightGrams: number;
  destinationPostcode: string;
}

class CarrierBusyError extends Error {}

interface PollingConsumerOptions {
  queueUrl: string;
  batchSize: number; // SQS allows 1 to 10
  waitTimeSeconds: number; // long polling, up to 20
  visibilityTimeoutSeconds: number;
  backoffMs: number;
}

export class LabelRequestConsumer {
  private stopped = false;
  private readonly abort = new AbortController();

  constructor(
    private readonly sqs: SQSClient,
    private readonly options: PollingConsumerOptions,
    private readonly handle: (request: LabelRequest) => Promise<void>,
  ) {}

  async run(): Promise<void> {
    while (!this.stopped) {
      let messages: Message[];
      try {
        const result = await this.sqs.send(
          new ReceiveMessageCommand({
            QueueUrl: this.options.queueUrl,
            MaxNumberOfMessages: this.options.batchSize,
            WaitTimeSeconds: this.options.waitTimeSeconds,
            VisibilityTimeout: this.options.visibilityTimeoutSeconds,
          }),
          { abortSignal: this.abort.signal },
        );
        messages = result.Messages ?? [];
      } catch (error) {
        if (this.stopped) break;
        console.error("receive failed, retrying", error);
        await sleep(this.options.backoffMs);
        continue;
      }

      if (messages.length === 0) continue; // long poll already waited

      const outcomes = await Promise.allSettled(
        messages.map((m) => this.handle(JSON.parse(m.Body ?? "{}") as LabelRequest)),
      );

      const done = messages.filter((_, i) => outcomes[i].status === "fulfilled");
      if (done.length > 0) {
        await this.sqs.send(
          new DeleteMessageBatchCommand({
            QueueUrl: this.options.queueUrl,
            Entries: done.map((m, i) => ({ Id: String(i), ReceiptHandle: m.ReceiptHandle! })),
          }),
        );
      }

      // Failed messages are left alone; they reappear after the visibility timeout.
      const carrierBusy = outcomes.some(
        (o) => o.status === "rejected" && o.reason instanceof CarrierBusyError,
      );
      if (carrierBusy) await sleep(this.options.backoffMs);
    }
  }

  stop(): void {
    this.stopped = true;
    this.abort.abort(); // cut a pending long poll short
  }
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

// Usage
const consumer = new LabelRequestConsumer(
  new SQSClient({ region: "eu-west-1" }),
  {
    queueUrl: "https://sqs.eu-west-1.amazonaws.com/123456789012/label-requests",
    batchSize: 10,
    waitTimeSeconds: 20,
    visibilityTimeoutSeconds: 60,
    backoffMs: 5_000,
  },
  async (request) => {
    const response = await fetch("https://carrier-gateway.internal/labels", {
      method: "POST",
      headers: { "content-type": "application/json", "idempotency-key": request.parcelId },
      body: JSON.stringify(request),
      signal: AbortSignal.timeout(10_000),
    });
    if (response.status === 429) throw new CarrierBusyError("carrier rate limit");
    if (!response.ok) throw new Error(`label creation failed: ${response.status}`);
  },
);

process.once("SIGTERM", () => consumer.stop());
await consumer.run();
```

Unos cuantos detalles sostienen el patrón. El tamaño del lote limita la concurrencia a diez llamadas a la paquetería por proceso, sin importar qué tan profunda se ponga la cola. La espera de 20 segundos significa que un consumidor inactivo hace unas tres solicitudes por minuto en lugar de miles. El tiempo de visibilidad (60 segundos) debe superar con holgura el tiempo de procesar un lote, o un mensaje lento reaparece y se procesa dos veces; la clave de idempotencia lo vuelve inofensivo. Y cuando la paquetería dice «más despacio», el consumidor simplemente espera antes de volver a pedir, que es la [Contrapresión](../contrapresión/) en su forma más simple.

## Cuándo usarlo

- El consumidor tiene un límite de capacidad duro (una API con límite de tasa, un grupo pequeño de conexiones a la base de datos, un dispositivo de un solo hilo) y no debe inundarse.
- Quieres procesamiento por lotes: inserciones masivas, llamadas masivas a APIs o trabajos periódicos que vacían lo que se haya acumulado.
- El consumo debería iniciarse y detenerse según el calendario del consumidor, por ejemplo, una conciliación nocturna que vacía una cola y termina.
- El broker o el protocolo se basa en la extracción por diseño, como Apache Kafka, Amazon SQS o las suscripciones de extracción de Google Cloud Pub/Sub.
- Ejecutas trabajadores de vida corta (trabajos de cron, invocaciones serverless, contenedores por lotes) que no pueden mantener una suscripción de empuje de larga duración.

## Cuándo no usarlo

- La latencia debe ser muy baja y el tráfico es estable; un [Consumidor dirigido por eventos](../consumidor-dirigido-por-eventos/) basado en empuje evita el viaje de ida y vuelta del sondeo.
- Estarías sondeando con tiempos de espera cortos porque el broker no tiene sondeo largo. Los ciclos de sondeo apretados desperdician CPU y, en los servicios que cobran por solicitud, dinero.
- El framework que ya usas ofrece un contenedor de listeners gestionado con límites de precarga. Escribir tu propio ciclo duplica un trabajo que ya hace bien.
- La fuente no es un canal de mensajes en absoluto, por ejemplo, una tabla de base de datos que sondeas en busca de cambios. Considera la [Captura de datos de cambios](../captura-de-datos-de-cambios/) en lugar de sondear una tabla.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| El consumidor controla el rendimiento; es imposible que lo rebasen | Agrega latencia entre la llegada y el procesamiento, hasta el intervalo de sondeo |
| Agrupación en lotes natural y control de flujo simple | Los sondeos vacíos cuestan solicitudes, CPU y a veces dinero |
| Fácil de pausar, detener o ejecutar con un calendario | El ciclo, el retroceso y la lógica de apagado son tu responsabilidad |
| Funciona con procesos de vida corta y funciones serverless | Un receive bloqueante ocupa un hilo o una conexión mientras espera |
| Modelo mental simple: un ciclo, un lugar donde razonar sobre la concurrencia | Los tiempos de espera mal elegidos causan procesamiento duplicado o una recuperación lenta |

La tensión central está entre la capacidad de respuesta y la eficiencia. Sondea seguido y reaccionas rápido pero pagas muchas solicitudes vacías; sondea poco y ahorras recursos pero dejas mensajes esperando. El sondeo largo quita la mayor parte de esa tensión, porque el broker mantiene abierta la solicitud hasta que aparece un mensaje, así que prefiérelo donde el broker lo admita. Lo que queda es elegir el tamaño del lote: los lotes más grandes mejoran el rendimiento y amortizan el costo adicional, mientras que los lotes más pequeños reducen la latencia y el radio de impacto de un lote fallido.

## Notas de implementación

- **Fija siempre un tiempo de espera.** Un receive sin espera sobre una cola vacía devuelve al instante; en un ciclo, eso se vuelve un giro de [espera activa](https://en.wikipedia.org/wiki/Busy_waiting). Si el broker no tiene sondeo largo, duerme con retroceso después de los sondeos vacíos.
- **Dimensiona el tiempo de visibilidad o de bloqueo según el trabajo.** El tiempo de espera debe superar el lote realista más lento. Para los trabajos largos, extiéndelo mientras trabajas (`ChangeMessageVisibility` de SQS, la renovación del bloqueo de Azure Service Bus).
- **Acusa recibo después de procesar, nunca antes.** Acusar recibo primero convierte cualquier caída en un mensaje perdido. Acusar recibo después significa entrega al menos una vez, así que combina el consumidor con un [Receptor idempotente](../receptor-idempotente/).
- **Maneja los mensajes envenenados.** Un mensaje que siempre falla reaparecerá para siempre. Cuenta las entregas y muévelo a un [Canal de mensajes muertos](../canal-de-mensajes-muertos/) después de unos cuantos intentos; la mayoría de los brokers pueden hacerlo por ti.
- **Apágalo de forma ordenada.** Deja de sondear, deja que los mensajes en tránsito terminen o libéralos, y luego termina. Aborta un sondeo largo pendiente en lugar de esperar hasta 20 segundos.
- **Escala agregando sondeadores.** Varios consumidores por sondeo sobre la misma cola se vuelven [Consumidores en competencia](../consumidores-en-competencia/), y la cola reparte el trabajo entre ellos de forma automática.
- **Prueba el ciclo con un canal falso.** Inyecta el cliente para que las pruebas puedan devolver lotes guionizados, sondeos vacíos y errores, y verifica los acuses de recibo.

## Usos conocidos

- Amazon SQS expone solo una API de extracción (`ReceiveMessage` con sondeo largo de hasta 20 segundos); incluso la integración de AWS Lambda con SQS es un sondeador gestionado que la llama en tu nombre.
- El consumidor de Apache Kafka se basa en la extracción: las aplicaciones llaman a `poll()` en un ciclo, y la documentación de diseño de Kafka explica por qué se eligió la extracción en lugar del empuje.
- Google Cloud Pub/Sub ofrece suscripciones de extracción junto con las de empuje y la extracción en streaming.
- Spring Integration ofrece un extremo `PollingConsumer` impulsado por un sondeador configurable.
- Jakarta Messaging (antes JMS) ofrece `receive()` y `receive(timeout)` síncronos en los consumidores de mensajes.
- Apache Camel implementa el patrón mediante su soporte de consumidores por sondeo.

## Patrones relacionados

- [Consumidor dirigido por eventos](../consumidor-dirigido-por-eventos/): la alternativa basada en el empuje, donde el sistema de mensajería llama a tu código.
- [Consumidores en competencia](../consumidores-en-competencia/): lo que obtienes cuando varios consumidores por sondeo leen la misma cola.
- [Extremo de mensajes](../extremo-de-mensajes/): la idea general de la conexión de la aplicación con un canal; un consumidor por sondeo es un tipo de extremo.
- [Canal punto a punto](../canal-punto-a-punto/): la cola que normalmente lee un consumidor por sondeo.
- [Nivelación de carga basada en colas](../nivelación-de-carga-basada-en-colas/): depende de consumidores que extraen a su propio ritmo mientras la cola absorbe las ráfagas.
- [Contrapresión](../contrapresión/): un consumidor por sondeo aplica contrapresión de forma implícita al no pedir más.
- [Receptor idempotente](../receptor-idempotente/): hace seguras las reentregas que produce el sondeo al menos una vez.
- [Cliente transaccional](../cliente-transaccional/): envuelve recibir, procesar y acusar recibo en una transacción.

## Referencias y lecturas adicionales

- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. Capítulo 10, «Messaging Endpoints».
- Gregor Hohpe y Bobby Woolf, «Polling Consumer», sitio web de Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/PollingConsumer.html>
- Amazon Web Services, «Amazon SQS short and long polling», Amazon SQS Developer Guide. <https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-short-and-long-polling.html>
- Amazon Web Services, «Amazon SQS visibility timeout», Amazon SQS Developer Guide. <https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-visibility-timeout.html>
- Documentación de Apache Kafka, «Design». <https://kafka.apache.org/documentation/#design>
- Google Cloud, «Pull subscriptions», documentación de Pub/Sub. <https://cloud.google.com/pubsub/docs/pull>
- Documentación de referencia de Spring Integration, «Polling Consumer». <https://docs.spring.io/spring-integration/reference/polling-consumer.html>
- Documentación de Apache Camel, «Polling Consumer». <https://camel.apache.org/components/latest/eips/polling-consumer.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017. El capítulo 11 trata los brokers de mensajes y el control de flujo del consumidor.
- Wikipedia, «Polling (computer science)». <https://en.wikipedia.org/wiki/Polling_(computer_science)>
