---
title: Canal de publicación-suscripción
slug: canal-de-publicación-suscripción
category: enterprise-integration
kind: pattern
summary: Un canal que entrega una copia de cada mensaje a cada suscriptor, para que un solo anuncio pueda llegar a cualquier número de receptores independientes.
aliases:
  - Publicación-suscripción
  - Tópico
  - Publicador-suscriptor
  - Publish-Subscribe Channel
  - Pub/Sub
  - Topic
  - Publisher-Subscriber
tags:
  - messaging
  - events
  - fan-out
  - integration
  - eip
related:
  - canal-punto-a-punto
  - observador
  - suscriptor-duradero
  - mensaje-de-evento
  - lista-de-destinatarios
  - bus-de-mensajes
  - arquitectura-dirigida-por-eventos
  - consumidores-en-competencia
---
# Canal de publicación-suscripción

## Resumen

Un canal de publicación-suscripción toma cada mensaje que publica un emisor y entrega una copia separada a cada receptor que se ha suscrito. El publicador no sabe quiénes son los suscriptores ni cuántos hay, y los suscriptores pueden agregarse o quitarse sin tocar al publicador. Es el canal natural para los eventos: «se realizó un pedido» es una noticia que muchas partes de un sistema pueden querer escuchar.

## También conocido como

Pub/sub, tópico (topic, en Jakarta Messaging, Azure Service Bus, Kafka y Amazon SNS), publicador-suscriptor (Publisher-Subscriber, el nombre que el Azure Architecture Center da al patrón más amplio), exchange fanout (RabbitMQ).

## Intención

Difundir un evento a todos los receptores interesados, entregándole a cada suscriptor su propia copia, mientras el emisor no sabe quién lo recibe.

## Problema

Cuando un cliente realiza un pedido, el servicio de pedidos debe avisarles a varias otras partes del negocio. El servicio de correo envía una confirmación. El servicio de fidelización otorga puntos. El pipeline de analítica registra la venta. El servicio de fraude califica el pedido. El próximo trimestre, el equipo de recomendaciones también quiere aprender de las compras.

La primera implementación hacía que el servicio de pedidos llamara a cada uno por turno: una llamada HTTP a correo, una a fidelización, una a analítica, una a fraude. Cada consumidor nuevo implicaba un cambio y una nueva versión del servicio de pedidos, que era el servicio más crítico y desplegado con más cuidado de la empresa. Cuando el extremo de analítica estaba lento, el pago estaba lento. Cuando fidelización estaba caído, el servicio de pedidos tenía que decidir si hacer fallar el pedido, reintentar u omitir, y tomaba mal esa decisión de formas distintas para cada dependencia.

Una sola cola compartida tampoco ayudaba: con un [Canal punto a punto](../canal-punto-a-punto/), cada mensaje de pedido va a exactamente un receptor, así que correo y fidelización competirían por los mensajes en lugar de que cada uno los recibiera todos.

El servicio de pedidos debería decir una vez «se realizó este pedido», y cada parte interesada debería escucharlo, de forma independiente, a su propio ritmo.

## Contexto y fuerzas

- **El emisor no debería conocer a su audiencia.** Con el tiempo aparecen consumidores nuevos; el publicador no debería cambiar cuando aparecen.
- **Cada consumidor necesita cada mensaje.** A diferencia del reparto de trabajo, un evento le importa completo a cada parte interesada.
- **Los consumidores fallan de forma independiente.** Un suscriptor lento o roto no debe hacer lento al publicador ni a los demás suscriptores.
- **Los consumidores pueden estar desconectados.** Un suscriptor que se reinicia no debería perderse los eventos publicados mientras estaba caído, al menos los eventos que importan.
- **La difusión cuesta recursos.** Cada suscriptor implica otra copia guardada, transmitida y procesada.
- **El acoplamiento débil corta en ambos sentidos.** Es fácil publicar en un tópico que nadie lee, y difícil ver quién depende de un evento antes de cambiarlo.

## Solución

Publica el mensaje en un canal de publicación-suscripción. El canal tiene una entrada y una salida por suscriptor. Cuando llega un mensaje, el canal entrega una copia a cada salida, y cada copia se consume de forma independiente. Una vez que un suscriptor consumió su copia, esa copia desaparece solo para ese suscriptor.

Los participantes son:

- **Publicador**: envía cada mensaje una vez al canal y termina. No espera a los suscriptores.
- **Canal de publicación-suscripción** (tópico): acepta los mensajes y los [reparte en abanico](https://en.wikipedia.org/wiki/Fan-out_(software)) a cada suscripción actual.
- **Suscripciones**: las salidas del canal por suscriptor. En la mayoría de los brokers, una suscripción es un búfer parecido a una cola que guarda las copias de ese suscriptor.
- **Suscriptores**: los receptores. Cada uno registra su interés y procesa su copia de cada mensaje.

Dos refinamientos importan en la práctica. Primero, una suscripción que solo existe mientras el suscriptor está conectado pierde los mensajes enviados mientras está ausente; hacer que persista es el patrón [Suscriptor duradero](../suscriptor-duradero/). Segundo, un suscriptor que necesita más rendimiento puede ejecutar varias instancias que comparten una suscripción, lo que las convierte en [Consumidores en competencia](../consumidores-en-competencia/) dentro de ese suscriptor, mientras cada suscriptor sigue recibiendo cada mensaje. Combinar así los dos tipos de canal, tópico para el reparto en abanico entre servicios y un reparto tipo cola dentro de un servicio, es como se construyen la mayoría de los sistemas en producción.

El patrón es el pariente de mensajería y distribuido del [Observador](../observador/) orientado a objetos. El observador notifica a oyentes dentro del proceso, normalmente de forma síncrona, y el sujeto guarda referencias a ellos. Un canal de publicación-suscripción pone un broker entre el publicador y los suscriptores, así que no comparten ni proceso, ni tiempos, ni referencias. El artículo de Wikipedia sobre el [patrón de publicación-suscripción](https://en.wikipedia.org/wiki/Publish%E2%80%93subscribe_pattern) cubre la familia más amplia, incluida la suscripción basada en tópicos y la basada en contenido.

## Estructura

```mermaid
flowchart LR
    O[Order service] -->|OrderPlaced| T((orders.events<br/>topic))
    T --> S1[(subscription: email)]
    T --> S2[(subscription: loyalty)]
    T --> S3[(subscription: analytics)]
    T --> S4[(subscription: fraud)]
    S1 --> E[Email service]
    S2 --> L1[Loyalty instance 1]
    S2 --> L2[Loyalty instance 2]
    S3 --> A[Analytics pipeline]
    S4 --> F[Fraud service]
```

El servicio de pedidos publica cada `OrderPlaced` una vez. El tópico lo copia en cuatro suscripciones. Cada servicio lee de su propia suscripción a su propio ritmo, así que un atraso en analítica no retrasa al correo. El servicio de fidelización ejecuta dos instancias sobre una suscripción; compiten por las copias de fidelización, y juntas, como grupo, siguen viendo cada pedido exactamente una vez. Agregar un servicio de recomendaciones implica crear una quinta suscripción; el servicio de pedidos no cambia.

## Ejemplo

El código de la aplicación depende de una abstracción pequeña de tópico. Cada suscriptor nombra su suscripción, que es lo que la hace duradera en los brokers que lo admiten.

```typescript
interface EventEnvelope<T> {
  id: string;
  type: string;
  occurredAt: string;
  data: T;
}

interface Topic<T> {
  publish(event: EventEnvelope<T>): Promise<void>;
  subscribe(subscription: string, handler: (event: EventEnvelope<T>) => Promise<void>): Promise<() => Promise<void>>;
}

interface OrderPlaced {
  orderId: string;
  customerId: string;
  email: string;
  totalCents: number;
  currency: string;
  lines: { sku: string; quantity: number; unitPriceCents: number }[];
}
```

El publicador anuncia el hecho y devuelve. No sabe que existen correo, fidelización ni analítica:

```typescript
class OrderService {
  constructor(private readonly orderEvents: Topic<OrderPlaced>) {}

  async placeOrder(order: OrderPlaced): Promise<void> {
    // ...persist the order first (see the outbox note below)...
    await this.orderEvents.publish({
      id: crypto.randomUUID(),
      type: "OrderPlaced",
      occurredAt: new Date().toISOString(),
      data: order,
    });
  }
}
```

Cada suscriptor registra su propia suscripción y hace su propio trabajo:

```typescript
declare const orderEvents: Topic<OrderPlaced>;
declare const mailer: { sendOrderConfirmation(to: string, orderId: string): Promise<void> };
declare const loyalty: { award(customerId: string, points: number, reference: string): Promise<void> };
declare const warehouse: { record(row: Record<string, unknown>): Promise<void> };

await orderEvents.subscribe("email", async ({ data }) => {
  await mailer.sendOrderConfirmation(data.email, data.orderId);
});

await orderEvents.subscribe("loyalty", async ({ id, data }) => {
  // One point per whole dollar; the event ID makes the award idempotent.
  await loyalty.award(data.customerId, Math.floor(data.totalCents / 100), id);
});

await orderEvents.subscribe("analytics", async ({ occurredAt, data }) => {
  await warehouse.record({ orderId: data.orderId, totalCents: data.totalCents, currency: data.currency, occurredAt });
});
```

Para las pruebas y el desarrollo local, un tópico en memoria hace concreta la semántica: un búfer por suscripción, una copia por suscriptor y fallos aislados en el suscriptor que las causó.

```typescript
class InMemoryTopic<T> implements Topic<T> {
  private readonly subscriptions = new Map<string, (event: EventEnvelope<T>) => Promise<void>>();

  async subscribe(name: string, handler: (event: EventEnvelope<T>) => Promise<void>) {
    if (this.subscriptions.has(name)) throw new Error("subscription already exists: " + name);
    this.subscriptions.set(name, handler);
    return async () => {
      this.subscriptions.delete(name);
    };
  }

  async publish(event: EventEnvelope<T>): Promise<void> {
    const deliveries = [...this.subscriptions].map(async ([name, handler]) => {
      try {
        await handler(structuredClone(event)); // each subscriber gets its own copy
      } catch (error) {
        console.error("subscriber failed", { subscription: name, eventId: event.id, error });
      }
    });
    await Promise.all(deliveries);
  }
}
```

Un broker real va más allá de este bosquejo: guarda de forma durable las copias de cada suscripción, reintenta las entregas fallidas y manda a mensajes muertos los mensajes que un suscriptor no puede procesar. Pero la forma es la misma, y `InMemoryTopic` basta para probar que el servicio de pedidos publica el evento correcto y que cada suscriptor reacciona correctamente.

## Cuándo usarlo

- Pasó algo que les importa a varias partes independientes del sistema, como un pedido realizado, una persona usuaria registrada o un precio cambiado.
- El conjunto de receptores interesados cambia con el tiempo, y el emisor no debería cambiar cuando eso pasa.
- Los receptores deben estar aislados de la velocidad y los fallos de los demás.
- Quieres alimentar el mismo flujo tanto a los servicios operativos como a la analítica o la auditoría sin integraciones separadas.
- Estás construyendo una [Arquitectura dirigida por eventos](../arquitectura-dirigida-por-eventos/) donde los servicios reaccionan a mensajes del patrón [Mensaje de evento](../mensaje-de-evento/).

## Cuándo no usarlo

- El mensaje es un comando que debe hacerse una vez. Usa un [Canal punto a punto](../canal-punto-a-punto/); difundir «captura este pago» a cada oyente provoca trabajo duplicado.
- El emisor debe elegir el conjunto exacto de receptores por mensaje. Eso es una [Lista de destinatarios](../lista-de-destinatarios/).
- El publicador necesita un resultado de los receptores para continuar. Pub/sub es disparar y olvidar; usa una llamada síncrona o la [Solicitud-respuesta](../solicitud-respuesta/).
- Hay un consumidor y solo habrá uno. Una cola es más simple de operar y de razonar.
- Dentro de un solo proceso, donde un [Observador](../observador/) o un emisor de eventos en memoria hace el mismo trabajo sin broker.
- Los eventos llevan datos sensibles que la mayoría de los suscriptores no deberían ver. Difundir y pedir «por favor ignora lo que no necesites» es una historia débil de protección de datos; publica eventos más delgados o enruta de forma explícita.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| El publicador está desacoplado del número y la identidad de los suscriptores | Es difícil saber quién depende de un evento antes de cambiarlo |
| Se agregan consumidores nuevos sin cambiar al publicador | Cada suscriptor agrega coste de almacenamiento, red y procesamiento |
| Los suscriptores fallan y escalan de forma independiente | No hay confirmación de extremo a extremo de que alguien actuó sobre el evento |
| Un evento alimenta por igual los usos operativos, analíticos y de auditoría | Los consumidores ven un estado eventualmente consistente, lo que complica los flujos de cara a las personas usuarias |
| Fomenta modelar el negocio como hechos que ocurrieron | Las cadenas de eventos entre muchos suscriptores pueden ser difíciles de rastrear y depurar |

La tensión central está entre el desacoplamiento y la visibilidad. Pub/sub le da al publicador la libertad de ignorar a su audiencia, que es lo que hace tan fácil agregar consumidores. La misma libertad significa que nadie tiene una vista única de quién reacciona a qué, y un cambio de esquema en un evento popular puede romper consumidores de los que el publicador nunca ha oído hablar. Conserva el desacoplamiento y recupera la visibilidad: registra las suscripciones en código de infraestructura, documenta los eventos en un catálogo (AsyncAPI es un formato para esto), versiona los esquemas de eventos y rastrea los mensajes de extremo a extremo con IDs de correlación.

## Notas de implementación

- **Nombra las suscripciones por el suscriptor, no por la instancia.** Un nombre de suscripción estable permite que un suscriptor se reinicie y continúe donde se quedó, y que varias instancias compartan el trabajo.
- **Espera duplicados y reordenamiento.** La mayoría de los brokers entregan al menos una vez y no ordenan entre particiones. Haz idempotentes a los suscriptores, usando el ID del evento como clave (consulta [Receptor idempotente](../receptor-idempotente/)).
- **Publica de forma fiable.** Escribir el pedido y luego publicar puede perder el evento si el proceso muere entre ambos pasos. Usa una [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/).
- **Decide cuántos datos llevan los eventos.** Las notificaciones delgadas obligan a los suscriptores a llamar de vuelta para obtener los detalles; los eventos gruesos les permiten actuar solos. La distinción de Martin Fowler entre la notificación de eventos y la [Transferencia de estado transportada por eventos](../transferencia-de-estado-transportada-por-eventos/) es un buen marco para la elección.
- **Filtra en el broker cuando puedas.** Los filtros de suscripción (las políticas de filtro de Amazon SNS, las reglas de Azure Service Bus, los bindings de tópico de RabbitMQ) les evitan a los suscriptores descartar los mensajes por su cuenta.
- **Elige entre colas y logs a propósito.** Los tópicos clásicos borran la copia de cada suscriptor después de consumirla. Los sistemas basados en logs como Apache Kafka conservan los mensajes durante un periodo de retención y permiten que cada grupo de consumidores lleve su propia posición, lo que habilita la reproducción y los suscriptores que llegan tarde.
- **Vigila los atrasos de las suscripciones.** Una suscripción abandonada en un tópico duradero crece sin límite. Alerta sobre la antigüedad del atraso y borra las suscripciones cuando los consumidores se retiran.

## Usos conocidos

- Los tópicos de Amazon SNS, que a menudo reparten en abanico hacia colas de Amazon SQS para que cada suscriptor obtenga una copia durable y consumida de forma independiente.
- Los tópicos y las suscripciones de Azure Service Bus, con reglas de filtro por suscripción.
- Los tópicos y las suscripciones de Google Cloud Pub/Sub.
- Los tópicos de Apache Kafka leídos por varios grupos de consumidores, cada uno de los cuales recibe cada registro.
- Los exchanges fanout y topic de RabbitMQ ligados a una cola por suscriptor.
- Los destinos `Topic` de Jakarta Messaging, con suscripciones duraderas.

## Patrones relacionados

- [Canal punto a punto](../canal-punto-a-punto/): el otro tipo básico de canal; cada mensaje va a un receptor en lugar de a todos.
- [Observador](../observador/): el ancestro orientado a objetos y dentro del proceso de la publicación-suscripción.
- [Suscriptor duradero](../suscriptor-duradero/): conserva los mensajes de un suscriptor mientras está desconectado.
- [Mensaje de evento](../mensaje-de-evento/): el tipo de mensaje que normalmente llevan los canales de pub/sub.
- [Lista de destinatarios](../lista-de-destinatarios/): el emisor o un enrutador elige de forma explícita a los receptores, en lugar de que los receptores se suscriban.
- [Bus de mensajes](../bus-de-mensajes/): una arquitectura de canales compartidos, normalmente de pub/sub, que permite que las aplicaciones se conecten.
- [Arquitectura dirigida por eventos](../arquitectura-dirigida-por-eventos/): el estilo arquitectónico construido sobre publicar eventos y reaccionar a ellos.
- [Consumidores en competencia](../consumidores-en-competencia/): escala a un solo suscriptor repartiendo su suscripción entre instancias.

## Referencias y lecturas adicionales

- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. Capítulo 4, «Messaging Channels».
- Gregor Hohpe y Bobby Woolf, «Publish-Subscribe Channel», sitio web de Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/PublishSubscribeChannel.html>
- Microsoft, «Publisher-Subscriber pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/publisher-subscriber>
- Patrick Th. Eugster, Pascal A. Felber, Rachid Guerraoui y Anne-Marie Kermarrec, «The Many Faces of Publish/Subscribe», *ACM Computing Surveys* 35(2), 2003.
- Martin Fowler, «What do you mean by 'Event-Driven'?», martinfowler.com, 2017. <https://martinfowler.com/articles/201701-event-driven.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017. El capítulo 11, «Stream Processing», compara los brokers de mensajes y los logs.
- Amazon Web Services, «What is Amazon SNS?». <https://docs.aws.amazon.com/sns/latest/dg/welcome.html>
- Google Cloud, «What is Pub/Sub?». <https://cloud.google.com/pubsub/docs/overview>
- Documentación de AsyncAPI. <https://www.asyncapi.com/docs>
- Wikipedia, «Publish-subscribe pattern». <https://en.wikipedia.org/wiki/Publish%E2%80%93subscribe_pattern>
