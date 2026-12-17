---
title: Consumidor dirigido por eventos
slug: consumidor-dirigido-por-eventos
category: enterprise-integration
kind: pattern
summary: Un receptor al que el sistema de mensajería invoca mediante un callback en cuanto llega un mensaje, para que la aplicación nunca tenga que pedir.
aliases:
  - Receptor asíncrono
  - Consumidor de empuje
  - Listener de mensajes
  - Event-Driven Consumer
  - Asynchronous Receiver
  - Push Consumer
  - Message Listener
tags:
  - messaging
  - integration
  - eip
  - asynchronous
related:
  - consumidor-por-sondeo
  - extremo-de-mensajes
  - consumidores-en-competencia
  - despachador-de-mensajes
  - activador-de-servicios
  - observador
  - contrapresión
  - receptor-idempotente
---
# Consumidor dirigido por eventos

## Resumen

Un consumidor dirigido por eventos registra un callback con el sistema de mensajería y luego no hace nada hasta que llega un mensaje. El cliente de mensajería llama al manejador con cada mensaje a medida que se entrega, así que la aplicación reacciona de inmediato sin ejecutar su propio bucle de recepción. Es la contraparte basada en el empuje del [Consumidor por sondeo](../consumidor-por-sondeo/), y el estilo predeterminado de la mayoría de las APIs de listeners de mensajes.

## También conocido como

Receptor asíncrono (asynchronous receiver), consumidor de empuje (push consumer). Jakarta Messaging (antes JMS) llama al callback `MessageListener`; Spring llama al componente que lo aloja contenedor de listeners de mensajes.

## Intención

Procesar los mensajes en cuanto están disponibles, dejando que el sistema de mensajería le entregue cada mensaje al código de la aplicación mediante un callback, en lugar de que la aplicación pida uno repetidamente.

## Problema

Una plataforma de pagos publica un mensaje de «pago capturado» cada vez que un cargo a tarjeta tiene éxito. El servicio de pedidos debe marcar el pedido como pagado y liberarlo al almacén en cuestión de segundos, porque los clientes miran la página del pedido y el almacén prepara los pedidos casi en tiempo real.

La primera implementación era un bucle que llamaba a `receive()` con un tiempo de espera de un segundo. Funcionaba, pero cada instancia tenía todo el día un hilo bloqueado en esa llamada, la mayor parte del tiempo sobre una cola vacía. Cuando el equipo añadió una segunda cola para los reembolsos y una tercera para los contracargos, tenían tres bucles por instancia, tres juegos de lógica de tiempo de espera y de apagado, y aún hasta un segundo de latencia extra cada vez que llegaba un mensaje justo después de que un sondeo se rendía. El código que de verdad importaba, «marcar el pedido como pagado», estaba enterrado dentro de una fontanería que no tenía nada que ver con los pedidos.

Lo que el equipo quería era decir «cuando llegue un mensaje de pago capturado, llama a esta función» y dejar que el cliente de mensajería se preocupara por las conexiones, los hilos y la espera.

## Contexto y fuerzas

- **Latencia.** Los mensajes deberían procesarse en el momento en que llegan, sin un intervalo de sondeo de por medio.
- **Coste en inactividad.** La mayor parte del tiempo no hay nada que hacer; un consumidor no debería quemar un hilo ni una solicitud de red esperando.
- **Separación de responsabilidades.** Los manejadores de negocio no deberían contener bucles de recepción, tiempos de espera ni lógica de reconexión.
- **Control de flujo.** Un sistema basado en el empuje puede entregar más rápido de lo que el manejador puede procesar, así que algo debe limitar cuánto hay en tránsito.
- **Concurrencia.** Los callbacks pueden llegar en hilos (o turnos del ciclo de eventos) que la aplicación no creó, lo que afecta el orden y el estado compartido.
- **Gestión de errores.** Cuando el sistema de mensajería te llama, también necesita enterarse de si tuviste éxito, para que los fallos puedan reintentarse o mandarse a mensajes muertos.

## Solución

Dale un manejador al cliente de mensajería y deja que te llame. La aplicación se suscribe a un canal con un callback y devuelve. La biblioteca cliente (o el broker, mediante el cliente) entrega cada mensaje invocando el callback. Cuando el manejador termina, acusa recibo del mensaje; cuando falla, lo rechaza para que el broker pueda volver a entregarlo o enrutarlo a un [Canal de mensajes muertos](../canal-de-mensajes-muertos/).

Hohpe y Woolf lo describen como un consumidor «al que se le entregan automáticamente los mensajes a medida que se entregan en el canal». También señalan que la forma en que el sistema de mensajería obtiene el mensaje es un detalle de implementación. Eso importa en la práctica: muchos listeners «dirigidos por eventos» son un bucle de sondeo del framework que invoca tu callback, lo que sigue siendo este patrón desde el punto de vista de la aplicación. La propiedad que lo define es la inversión de control, el [callback](https://en.wikipedia.org/wiki/Callback_(computer_programming)), y no el protocolo de transmisión.

Los participantes son:

- **Canal**: una cola o una suscripción que retiene los mensajes hasta que se entregan.
- **Cliente de mensajería o contenedor de listeners**: mantiene la conexión, recibe las entregas, programa los callbacks y hace cumplir un límite de mensajes sin acuse de recibo (a menudo llamado prefetch).
- **Manejador**: el callback de la aplicación, idealmente un adaptador delgado que convierte el mensaje en una llamada a un servicio de dominio, que es el patrón [Activador de servicios](../activador-de-servicios/).
- **Acuse de recibo**: la señal del manejador de vuelta al broker de que el mensaje se procesó, se rechazó o debe reintentarse.

## Estructura

```mermaid
sequenceDiagram
    participant B as Broker
    participant C as Messaging client
    participant H as Handler
    participant S as Order service
    H->>C: subscribe(queue, handler, prefetch 20)
    Note over C,H: application code is idle
    B->>C: deliver(message)
    C->>H: handler(message)
    H->>S: markPaid(orderId)
    S-->>H: ok
    H->>C: ack(message)
    C->>B: ack
```

La aplicación se suscribe una vez y luego queda inactiva. Cuando el broker entrega un mensaje, el cliente invoca al manejador, que llama a la lógica de dominio y acusa recibo. El límite de prefetch le dice al broker cuántos mensajes sin acuse de recibo puede empujarle a la vez a este consumidor; cuando hay esa cantidad en tránsito, el broker espera los acuses de recibo antes de enviar más.

## Ejemplo

Este consumidor del servicio de pedidos usa RabbitMQ mediante la biblioteca `amqplib` para Node.js. El manejador es un adaptador delgado alrededor de un servicio de dominio, el prefetch acota el trabajo en tránsito y el apagado detiene las entregas nuevas antes de vaciar.

```typescript
import amqp from "amqplib";
import type { Channel, ConsumeMessage } from "amqplib";

interface PaymentCaptured {
  paymentId: string;
  orderId: string;
  amountCents: number;
  currency: string;
  capturedAt: string;
}

interface OrderService {
  markPaid(orderId: string, paymentId: string, amountCents: number): Promise<void>;
}

class InvalidMessageError extends Error {}

function parsePaymentCaptured(msg: ConsumeMessage): PaymentCaptured {
  const body = JSON.parse(msg.content.toString("utf8")) as Partial<PaymentCaptured>;
  if (!body.paymentId || !body.orderId || typeof body.amountCents !== "number") {
    throw new InvalidMessageError("payment-captured message is missing fields");
  }
  return body as PaymentCaptured;
}

export class PaymentCapturedConsumer {
  private consumerTag?: string;
  private inFlight = 0;
  private drained?: () => void;

  constructor(
    private readonly channel: Channel,
    private readonly queue: string,
    private readonly orders: OrderService,
  ) {}

  async start(prefetch = 20): Promise<void> {
    await this.channel.assertQueue(this.queue, {
      durable: true,
      deadLetterExchange: "payments.dlx",
    });
    await this.channel.prefetch(prefetch);
    const { consumerTag } = await this.channel.consume(
      this.queue,
      (msg) => {
        if (msg === null) return; // the broker canceled this consumer
        void this.onMessage(msg);
      },
      { noAck: false },
    );
    this.consumerTag = consumerTag;
  }

  private async onMessage(msg: ConsumeMessage): Promise<void> {
    this.inFlight++;
    try {
      const event = parsePaymentCaptured(msg);
      await this.orders.markPaid(event.orderId, event.paymentId, event.amountCents);
      this.channel.ack(msg);
    } catch (error) {
      // Bad data goes straight to the dead-letter exchange; other failures get one more try.
      const retry = !(error instanceof InvalidMessageError) && !msg.fields.redelivered;
      console.error("payment-captured failed", { retry, error });
      this.channel.nack(msg, false, retry);
    } finally {
      this.inFlight--;
      if (this.inFlight === 0) this.drained?.();
    }
  }

  async stop(): Promise<void> {
    if (this.consumerTag) await this.channel.cancel(this.consumerTag);
    if (this.inFlight > 0) await new Promise<void>((resolve) => (this.drained = resolve));
  }
}

// Usage
const connection = await amqp.connect(process.env.AMQP_URL ?? "amqp://localhost");
const channel = await connection.createChannel();

const orders: OrderService = {
  async markPaid(orderId, paymentId, amountCents) {
    // Update the order row only if it is not already paid, so redeliveries are harmless.
    console.log(`order ${orderId} paid by ${paymentId}: ${amountCents}`);
  },
};

const consumer = new PaymentCapturedConsumer(channel, "orders.payment-captured", orders);
await consumer.start();

process.once("SIGTERM", async () => {
  await consumer.stop();
  await channel.close();
  await connection.close();
});
```

Observa lo que la aplicación no contiene: ningún bucle, ningún tiempo de espera de recepción, ningún sueño. El manejador se ejecuta solo cuando hay trabajo. La llamada `prefetch(20)` es la línea crucial. Sin ella, RabbitMQ empuja tantos mensajes como tenga la cola, y una ráfaga puede abrumar al proceso. Con ella, hay como máximo 20 mensajes sin acuse de recibo en tránsito por canal, lo que le da a un consumidor de empuje la misma [Contrapresión](../contrapresión/) que un consumidor por sondeo obtiene gratis. El apagado primero cancela la suscripción, para que el broker deje de entregar, y luego espera a que los manejadores en tránsito terminen y acusen recibo.

## Cuándo usarlo

- Los mensajes deberían procesarse con una latencia mínima, y el tiempo entre la llegada y el procesamiento les importa a las personas usuarias.
- El tráfico es irregular y no quieres hilos ni solicitudes gastados esperando en colas vacías.
- Quieres que los manejadores contengan solo lógica de negocio, y que la gestión de conexiones y de hilos se le deje a una biblioteca cliente o a un contenedor.
- Un proceso consume de varios canales; registrar varios callbacks es más simple que ejecutar varios bucles de recepción.
- Tu entorno de ejecución ya es dirigido por eventos, como Node.js con su [ciclo de eventos](https://en.wikipedia.org/wiki/Event_loop), donde las llamadas de recepción bloqueantes no serían naturales.

## Cuándo no usarlo

- El consumidor debe decidir cuándo trabajar, por ejemplo, un lote nocturno, una conciliación programada o un trabajo que vacía una cola y termina. Usa un [Consumidor por sondeo](../consumidor-por-sondeo/).
- La biblioteca cliente no te da forma de limitar las entregas sin acuse de recibo, y el manejador no puede seguir el ritmo de las ráfagas. Sin límites de prefetch, la entrega por empuje se convierte en agotamiento de memoria.
- Necesitas agrupar muchos mensajes en una operación. Los consumidores por sondeo agrupan de forma natural; los dirigidos por eventos necesitan una capa de búfer extra.
- Se requiere un orden estricto de procesamiento y el cliente despacha los callbacks de forma concurrente. Fuerza una entrega a la vez o usa un mecanismo ordenado como las sesiones de mensajes o las particiones.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| La latencia más baja desde la llegada hasta el procesamiento | El flujo de control está invertido; el cliente decide cuándo se ejecuta tu código |
| Sin hilos inactivos ni sondeos vacíos en el código de la aplicación | Necesita control de flujo explícito (prefetch, límites de concurrencia) para evitar la sobrecarga |
| Los manejadores de negocio se mantienen pequeños y libres de fontanería | Los hilos de callback o los manejadores concurrentes complican el orden y el estado compartido |
| Pueden consumirse muchos canales con poco código | Los errores en los callbacks son fáciles de tragarse; los rechazos no gestionados pueden perder acuses de recibo |
| Encaja con los entornos de ciclo de eventos y los contenedores de listeners | Es más difícil de pausar o agrupar que un bucle del que eres dueño |

La tensión central está entre la capacidad de respuesta y el control. La entrega por empuje es rápida y mantiene limpio el código de la aplicación, pero le entrega a otra persona el control de cuándo se ejecuta tu código. Recuperas el control mediante la configuración: un límite de prefetch o de concurrencia decide cuánto trabajo puede estar en tránsito, un modo de acuse de recibo decide cuándo cuenta un mensaje como terminado, y un apagado de cancelar y luego vaciar decide cómo detenerse. Haz bien esas tres cosas y un consumidor dirigido por eventos es el tipo más fácil con el cual convivir; déjalas en sus valores predeterminados y es el tipo más fácil de sobrecargar.

## Notas de implementación

- **Fija un límite de prefetch o de concurrencia.** En RabbitMQ usa `basic.qos` (prefetch); en Azure Service Bus fija `maxConcurrentCalls`; en Spring fija la concurrencia del contenedor de listeners. El empuje sin límites es el fallo más común de este patrón.
- **Usa el acuse de recibo manual.** El acuse de recibo automático al entregar significa que una caída a la mitad del manejador pierde el mensaje. Acusa recibo después de que el trabajo se confirme, y haz del manejador un [Receptor idempotente](../receptor-idempotente/) porque las reentregas van a ocurrir.
- **Nunca dejes que un manejador falle en silencio.** En Node.js, un callback asíncrono que lanza una excepción produce un rechazo no gestionado y del mensaje nunca se acusa recibo ni se rechaza. Atrapa cada error dentro del manejador y decide de forma explícita.
- **Distingue los mensajes envenenados de los fallos transitorios.** Los datos mal formados deberían ir de inmediato a un destino de mensajes muertos; un tiempo de espera agotado de la base de datos merece un reintento, idealmente con un retraso.
- **Vigila la vida del consumidor.** Los brokers pueden cancelar consumidores (cola borrada, conmutación por error de un nodo). Gestiona la notificación de cancelación y reconéctate, o deja que el proceso termine y se reinicie.
- **Mantén delgados los manejadores.** Convierte el mensaje, llama a un servicio de dominio, acusa recibo. Esto mantiene la lógica de dominio comprobable sin un broker.
- **Prueba sin un broker.** Llama al manejador directamente con un mensaje falso y un canal falso, y verifica las llamadas a `ack` y `nack`.

## Usos conocidos

- La interfaz `MessageListener` de Jakarta Messaging y los beans dirigidos por mensajes de Jakarta EE son la forma clásica del patrón.
- Los consumidores de RabbitMQ registrados con `basic.consume` reciben entregas empujadas; la documentación de RabbitMQ recomienda esto en lugar de sondear con `basic.get`.
- Las anotaciones `@JmsListener`, `@RabbitListener` y `@KafkaListener` de Spring ocultan el bucle de recepción dentro de un contenedor de listeners e invocan tu método por mensaje. Spring Integration expone la misma idea como un extremo `EventDrivenConsumer`.
- Los SDKs de Azure Service Bus ofrecen un procesador que invoca un manejador de mensajes con concurrencia configurable.
- Google Cloud Pub/Sub admite suscripciones de empuje, donde el servicio llama a un extremo HTTPS por cada mensaje.

## Patrones relacionados

- [Consumidor por sondeo](../consumidor-por-sondeo/): la alternativa basada en la extracción, donde la aplicación decide cuándo recibir.
- [Extremo de mensajes](../extremo-de-mensajes/): la conexión general entre la aplicación y el canal; este es un estilo de extremo.
- [Activador de servicios](../activador-de-servicios/): el manejador que convierte un mensaje en una llamada a un servicio común.
- [Consumidores en competencia](../consumidores-en-competencia/): varios consumidores dirigidos por eventos sobre una cola comparten la carga.
- [Despachador de mensajes](../despachador-de-mensajes/): un consumidor que le entrega cada mensaje a un grupo de ejecutores, a menudo detrás de un callback dirigido por eventos.
- [Observador](../observador/): el patrón de objetos dentro del proceso detrás del registro de callbacks.
- [Contrapresión](../contrapresión/): lo que los límites de prefetch le dan a un consumidor de empuje.
- [Receptor idempotente](../receptor-idempotente/): hace seguras las reentregas.

## Referencias y lecturas adicionales

- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. Capítulo 10, «Messaging Endpoints».
- Gregor Hohpe y Bobby Woolf, «Event-Driven Consumer», sitio web de Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/EventDrivenConsumer.html>
- Documentación de RabbitMQ, «Consumers». <https://www.rabbitmq.com/docs/consumers>
- Documentación de RabbitMQ, «Consumer Prefetch». <https://www.rabbitmq.com/docs/consumer-prefetch>
- Documentación de RabbitMQ, «Consumer Acknowledgements and Publisher Confirms». <https://www.rabbitmq.com/docs/confirms>
- Documentación de referencia de Spring Integration, «Message Endpoints». <https://docs.spring.io/spring-integration/reference/endpoint.html>
- Jakarta EE, especificación «Jakarta Messaging». <https://jakarta.ee/specifications/messaging/>
- Google Cloud, «Subscription overview», documentación de Pub/Sub. <https://cloud.google.com/pubsub/docs/subscription-overview>
- Wikipedia, «Event-driven programming». <https://en.wikipedia.org/wiki/Event-driven_programming>
