---
title: Mensajería
slug: mensajería
category: enterprise-integration
kind: pattern
summary: Integra aplicaciones enviando mensajes pequeños y autocontenidos a través de canales gestionados por un sistema de mensajería, para que emisores y receptores nunca tengan que estar disponibles al mismo tiempo.
aliases:
  - Middleware orientado a mensajes
  - Mensajería asíncrona
  - Messaging
  - Message-Oriented Middleware
  - Asynchronous Messaging
tags:
  - integration-styles
  - asynchronous
  - eip
  - distributed-systems
related:
  - canal-de-mensajes
  - mensaje
  - extremo-de-mensajes
  - intermediario-de-mensajes
  - invocación-de-procedimiento-remoto
  - transferencia-de-archivos
  - base-de-datos-compartida
  - arquitectura-dirigida-por-eventos
---
# Mensajería

## Resumen

La mensajería conecta aplicaciones haciendo que intercambien pequeños paquetes de datos, llamados mensajes, a través de canales con nombre que ofrece un sistema de mensajería. El emisor le entrega un mensaje al sistema de mensajería y sigue con lo suyo; el sistema lo guarda y se lo entrega al receptor cuando el receptor esté listo. Combina el desacoplamiento de la transferencia de archivos con la velocidad de una llamada remota, y es el estilo de integración sobre el que está construido el resto del catálogo de *Enterprise Integration Patterns*.

## También conocido como

[Middleware orientado a mensajes](https://en.wikipedia.org/wiki/Message-oriented_middleware) (MOM), mensajería asíncrona o simplemente «colas». A la infraestructura a menudo se le llama broker de mensajes, cola de mensajes o plataforma de streaming de eventos, según el producto.

## Intención

Permitir que las aplicaciones se transfieran datos y solicitudes de forma frecuente, inmediata, fiable y asíncrona, usando formatos acordados, sin requerir que ambas aplicaciones estén en ejecución al mismo tiempo ni que sepan dónde está la otra.

## Problema

Una tienda en línea confirma los pedidos en su servicio de pedidos, y el sistema del almacén convierte los pedidos confirmados en listas de preparación de pedidos. La primera versión hacía que el pago llamara directamente a la API del almacén. Funcionó hasta que el sistema del almacén se cayó por una actualización de la base de datos a las 2 a. m. durante una venta relámpago: cada pago que intentaba avisarle al almacén fallaba, y los clientes veían errores por una caída en un sistema del que nunca habían oído hablar. La corrección agregó reintentos, lo que hizo el pago más lento durante la caída y no ayudó cuando el almacén estuvo caído una hora.

El equipo consideró volver a los archivos nocturnos, que era como funcionaba la integración antigua del almacén. Pero el envío el mismo día necesita los pedidos en la nave del almacén en minutos, no mañana.

Lo que necesitan es un lugar donde el servicio de pedidos pueda poner «envía el pedido 8812» que lo guarde de forma segura hasta que el almacén esté listo, lo entregue en cuanto el almacén vuelva y lo haga en milisegundos cuando todo está sano. También necesitan que el almacén pueda bajar el ritmo durante una venta sin que el servicio de pedidos tenga que saberlo ni preocuparse.

## Contexto y fuerzas

- **Independencia de disponibilidad.** Cada aplicación debería seguir funcionando cuando la otra está caída, lenta o desplegándose.
- **Oportunidad.** El negocio necesita que los datos fluyan en segundos, lo que descarta los archivos por lotes.
- **Confiabilidad.** Los datos entregados no deben perderse, ni siquiera ante caídas y reinicios.
- **Velocidades distintas.** Los productores pueden tener ráfagas; los consumidores pueden procesar a un ritmo constante. Algo tiene que absorber la diferencia.
- **Independencia de ubicación.** Los emisores no deberían necesitar conocer los nombres de host, el número de instancias ni la topología de despliegue de los receptores.
- **La asincronía es más difícil de razonar.** Sin respuesta inmediata, con posibles duplicados, posible reordenamiento y fallos que aparecen después y en otro lugar.
- **Infraestructura nueva.** Un sistema de mensajería es una cosa más que operar, asegurar y supervisar.

## Solución

Usa un sistema de mensajería para mover datos entre aplicaciones como unidades del patrón [Mensaje](../mensaje/) enviadas a través de un [Canal de mensajes](../canal-de-mensajes/). Una aplicación emisora empaqueta sus datos en un mensaje, una unidad autocontenida con un encabezado y un cuerpo, y lo escribe en un canal. El sistema de mensajería guarda el mensaje de forma durable y se lo entrega a la aplicación receptora, reintentando hasta que el receptor lo confirma. Ninguna aplicación llama a la otra; cada una habla solo con el sistema de mensajería.

Hohpe y Woolf describen cinco pasos por los que pasa cada mensaje: el emisor *crea* el mensaje, lo *envía* a un canal, el sistema de mensajería lo *entrega* en la máquina del receptor, el receptor lo *recibe* del canal y finalmente lo *procesa*. Entre «enviar» y «recibir», el mensaje le pertenece al sistema de mensajería, que es lo que permite que los dos lados vivan en líneas de tiempo separadas. Esto a menudo se resume como «enviar y olvidar» combinado con «guardar y reenviar».

Los participantes son:

- **Sistema de mensajería**: el middleware que guarda, enruta y entrega los mensajes ([RabbitMQ](https://en.wikipedia.org/wiki/RabbitMQ), [Apache Kafka](https://en.wikipedia.org/wiki/Apache_Kafka), Amazon SQS, Azure Service Bus, IBM MQ y muchos más).
- **Canal de mensajes**: una tubería lógica con nombre que conecta a los emisores con los receptores.
- **Mensaje**: los datos que se transfieren, más los encabezados que los describen.
- **Emisor (productor)**: la aplicación que crea y envía los mensajes, mediante un [Extremo de mensajes](../extremo-de-mensajes/).
- **Receptor (consumidor)**: la aplicación que recibe y procesa los mensajes, también mediante un extremo.

La mensajería es un *estilo* de integración, par de la [Transferencia de archivos](../transferencia-de-archivos/), la [Base de datos compartida](../base-de-datos-compartida/) y la [Invocación de procedimiento remoto](../invocación-de-procedimiento-remoto/). Es distinta de un [Intermediario de mensajes](../intermediario-de-mensajes/), que es una topología de enrutamiento específica dentro de una solución de mensajería, y de un [Bus de mensajes](../bus-de-mensajes/), que es una arquitectura para conectar muchas aplicaciones mediante canales compartidos y un modelo de datos común. También es distinta de la [Arquitectura dirigida por eventos](../arquitectura-dirigida-por-eventos/): la mensajería es el transporte, y los eventos son uno de varios tipos de mensaje que puedes enviar por ella, junto con los comandos y los documentos.

## Estructura

```mermaid
flowchart LR
    subgraph Sender application
        O[Order service] --> SE[Sending endpoint]
    end
    SE -- send --> CH[["Channel: warehouse.ship-order"]]
    subgraph Messaging system
        CH
    end
    CH -- deliver --> RE[Receiving endpoint]
    subgraph Receiver application
        RE --> W[Warehouse service]
    end
    RE -. acknowledge .-> CH
```

El servicio de pedidos le entrega el mensaje a su extremo, que lo escribe en el canal y devuelve en cuanto el sistema de mensajería lo guardó. El mensaje espera en el canal hasta que el extremo del almacén lo recibe. Solo cuando el almacén lo procesó, el extremo lo confirma, lo que lo quita del canal. Si el almacén se cae antes, el mensaje se entrega de nuevo. Esa reentrega es la razón por la que los receptores deben tolerar los duplicados.

## Ejemplo

El código de la aplicación debería depender de una interfaz de mensajería pequeña, no de la biblioteca cliente de un broker. La interfaz de abajo captura lo esencial: enviar a un canal con nombre, consumir con confirmación al devolver normalmente y reentrega cuando el manejador lanza una excepción. La implementación en memoria hace concreta la semántica y sirve también como falso de prueba; en producción, un adaptador implementa la misma interfaz sobre RabbitMQ, Amazon SQS u otro broker.

```typescript
export interface Envelope<T> {
  messageId: string;
  type: string;
  sentAt: string;
  deliveryAttempt: number;
  body: T;
}

export type Handler<T> = (message: Envelope<T>) => Promise<void>;

export interface Messaging {
  send<T>(channel: string, type: string, body: T): Promise<string>;
  consume<T>(channel: string, handler: Handler<T>, options?: { maxAttempts?: number }): () => void;
}

export class InMemoryMessaging implements Messaging {
  private readonly queues = new Map<string, Envelope<unknown>[]>();
  private readonly consumers = new Map<string, { handler: Handler<unknown>; maxAttempts: number }>();
  private readonly draining = new Set<string>();
  readonly deadLetters: Envelope<unknown>[] = [];

  async send<T>(channel: string, type: string, body: T): Promise<string> {
    const message: Envelope<T> = {
      messageId: crypto.randomUUID(),
      type,
      sentAt: new Date().toISOString(),
      deliveryAttempt: 0,
      body: structuredClone(body), // the receiver gets a copy, never the sender's object
    };
    this.queueFor(channel).push(message);
    queueMicrotask(() => void this.drain(channel));
    return message.messageId;
  }

  consume<T>(channel: string, handler: Handler<T>, options: { maxAttempts?: number } = {}): () => void {
    this.consumers.set(channel, { handler: handler as Handler<unknown>, maxAttempts: options.maxAttempts ?? 5 });
    queueMicrotask(() => void this.drain(channel));
    return () => void this.consumers.delete(channel);
  }

  private queueFor(channel: string): Envelope<unknown>[] {
    let queue = this.queues.get(channel);
    if (!queue) this.queues.set(channel, (queue = []));
    return queue;
  }

  private async drain(channel: string): Promise<void> {
    if (this.draining.has(channel)) return;
    this.draining.add(channel);
    try {
      const queue = this.queueFor(channel);
      for (let consumer = this.consumers.get(channel); consumer; consumer = this.consumers.get(channel)) {
        const next = queue.shift();
        if (!next) break;
        const delivery = { ...next, deliveryAttempt: next.deliveryAttempt + 1 };
        try {
          await consumer.handler(delivery); // returning normally acknowledges the message
        } catch (error) {
          console.warn(`delivery ${delivery.deliveryAttempt} of ${delivery.messageId} failed`, error);
          if (delivery.deliveryAttempt >= consumer.maxAttempts) this.deadLetters.push(delivery);
          else queue.push(delivery);
        }
      }
    } finally {
      this.draining.delete(channel);
    }
  }
}
```

El servicio de pedidos envía un comando y le responde de inmediato al cliente. No sabe si el almacén está en ejecución, cuántas instancias tiene ni dónde viven.

```typescript
interface ShipOrder {
  orderId: string;
  lines: { sku: string; quantity: number }[];
  shipTo: { name: string; line1: string; postalCode: string; country: string };
  serviceLevel: "standard" | "same-day";
}

export class OrderService {
  constructor(private readonly messaging: Messaging) {}

  async confirm(order: ShipOrder): Promise<void> {
    // In production, write the order and this message in one transaction (Transactional Outbox).
    await this.messaging.send<ShipOrder>("warehouse.ship-order", "ShipOrder.v1", order);
  }
}

export function startWarehouse(messaging: Messaging, createPickList: (order: ShipOrder) => Promise<void>) {
  const alreadyPicked = new Set<string>(); // durable storage in production
  return messaging.consume<ShipOrder>("warehouse.ship-order", async (message) => {
    if (alreadyPicked.has(message.body.orderId)) return; // duplicates are normal; ignore them
    await createPickList(message.body);
    alreadyPicked.add(message.body.orderId);
  });
}

// The warehouse is offline when orders arrive. Nothing fails; the messages wait.
const messaging = new InMemoryMessaging();
const orders = new OrderService(messaging);
await orders.confirm({
  orderId: "8812",
  lines: [{ sku: "KETTLE-1", quantity: 2 }],
  shipTo: { name: "R. Alvarez", line1: "12 Elm St", postalCode: "02139", country: "US" },
  serviceLevel: "same-day",
});

// Later, the warehouse comes back and catches up.
startWarehouse(messaging, async (order) => console.info(`pick list created for ${order.orderId}`));
```

La prueba que importa son las últimas líneas: el emisor tiene éxito mientras el receptor está caído, y el receptor procesa el atraso cuando vuelve. Sin reintentos en el pago, sin páginas de error y sin conocimiento del despliegue del almacén en el servicio de pedidos. El coste aparece en el consumidor, que debe ignorar los duplicados, y en la lista de mensajes muertos, que alguien debe supervisar.

## Cuándo usarlo

- Las aplicaciones deberían seguir funcionando cuando sus socios de integración están caídos, lentos o desplegándose.
- El emisor no necesita una respuesta inmediata, o puede obtenerla después mediante un mensaje de respuesta.
- Los datos deben moverse en segundos, con más frecuencia de lo que permite un calendario de archivos, y de forma tan fiable que perderlos sea inaceptable.
- La carga llega en ráfagas y el receptor debería procesar a su propio ritmo, la idea detrás de la [Nivelación de carga basada en colas](../nivelación-de-carga-basada-en-colas/).
- Un cambio debe llegar a varias aplicaciones, y el emisor no debería necesitar saber cuáles son.
- Necesitas agregar, quitar o escalar receptores sin cambiar a los emisores.

## Cuándo no usarlo

- Quien llama realmente necesita una respuesta antes de poder continuar, y la interacción es corta. Una [Invocación de procedimiento remoto](../invocación-de-procedimiento-remoto/) síncrona es más simple.
- Estás moviendo extracciones grandes en bloque según un calendario. La [Transferencia de archivos](../transferencia-de-archivos/) es más barata y más fácil de auditar.
- Varias aplicaciones deben ver un solo valor fuertemente consistente en todo momento. La mensajería te da [consistencia eventual](https://en.wikipedia.org/wiki/Eventual_consistency).
- Todo el sistema es una aplicación pequeña en un solo proceso. Basta con una llamada a función o un evento dentro del proceso; un broker agrega coste operativo para nada.
- El equipo no tiene capacidad para operar o pagar un sistema de mensajería ni para construir la idempotencia, la supervisión y la gestión de mensajes muertos que requieren los flujos asíncronos.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| El emisor y el receptor no necesitan estar disponibles al mismo tiempo | Más difícil de razonar: sin respuesta inmediata, los flujos se extienden en el tiempo |
| Los mensajes sobreviven a las caídas una vez que el sistema los aceptó | Los duplicados y el reordenamiento son normales; los receptores deben lidiar con ellos |
| Absorbe las ráfagas y permite que los receptores escalen de forma independiente | Otra pieza de infraestructura que ejecutar, asegurar y supervisar |
| Los emisores no conocen la ubicación ni el número de los receptores | El rastreo y la depuración de extremo a extremo necesitan herramientas extra |
| Admite comunicación uno a uno y uno a muchos | Consistencia eventual entre aplicaciones |
| Los mensajes pequeños mueven datos en milisegundos | Los mensajes fallidos se acumulan en silencio a menos que alguien los vigile |

La tensión central está entre el desacoplamiento y la inmediatez. La mensajería elimina el requisito de que ambos lados estén activos a la vez y elimina el conocimiento de la ubicación del otro, y a cambio el emisor renuncia a saber, en este momento, qué pasó. La mayoría de los demás patrones del catálogo existen para gestionar ese intercambio: la [Solicitud-respuesta](../solicitud-respuesta/) y el [Identificador de correlación](../identificador-de-correlación/) traen de vuelta las respuestas, la [Entrega garantizada](../entrega-garantizada/) y el [Canal de mensajes muertos](../canal-de-mensajes-muertos/) gestionan lo que no llega, y el [Receptor idempotente](../receptor-idempotente/) gestiona lo que llega dos veces.

## Notas de implementación

- **Supón entrega al menos una vez.** La mayoría de los brokers vuelven a entregar después de una caída o de una confirmación perdida. Haz [idempotente](https://en.wikipedia.org/wiki/Idempotence) cada manejador, indexado por un identificador de negocio o por el identificador del mensaje.
- **Confirma después de procesar, no antes.** Confirmar al recibir pierde mensajes cuando el manejador se cae.
- **Envía de forma fiable junto con tu base de datos.** Escribir en una base de datos y luego en un broker puede dejar una cosa hecha y la otra no. Usa una [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/) para que el mensaje se guarde en la misma transacción que el cambio de estado.
- **Limita los reintentos.** Reintenta unas cuantas veces, luego mueve el mensaje a un canal de mensajes muertos y alerta. Un mensaje venenoso reintentado sin fin bloquea todo lo que viene detrás.
- **Oculta el broker detrás de un puerto.** Mantén el código cliente del broker en adaptadores, como la interfaz `Messaging` de arriba, para que el código de la aplicación siga siendo fácil de probar y portable.
- **Versiona los formatos de los mensajes.** Pon un tipo y una versión en cada mensaje y acepta las versiones antiguas durante los despliegues.
- **Rastrea a través de los saltos.** Propaga los identificadores de correlación y de rastreo en los encabezados para poder seguir un pedido por cada servicio.
- **Mide el atraso.** La profundidad de la cola y la antigüedad del mensaje más antiguo son las señales de salud más útiles de una integración por mensajería.

## Usos conocidos

- Los sistemas bancarios y de pagos han dependido durante décadas de IBM MQ (antes MQSeries) para mover transacciones entre las aplicaciones del mainframe y las distribuidas.
- La Java Message Service API y el Advanced Message Queuing Protocol (AMQP) estandarizaron la mensajería para Java y para la interoperabilidad a nivel de protocolo, respectivamente.
- Los proveedores de nube ofrecen mensajería gestionada, como Amazon SQS y SNS, Azure Service Bus y Google Cloud Pub/Sub.
- Apache Kafka se usa ampliamente como un log durable y reproducible para la mensajería entre servicios y los pipelines de datos.
- Los frameworks de microservicios como Spring Cloud Stream, MassTransit y NServiceBus ofrecen abstracciones a nivel de aplicación sobre estos brokers.

## Patrones relacionados

- [Canal de mensajes](../canal-de-mensajes/): la tubería lógica por la que viajan los mensajes.
- [Mensaje](../mensaje/): la unidad de datos que transfiere la mensajería.
- [Extremo de mensajes](../extremo-de-mensajes/): el código que conecta una aplicación con el sistema de mensajería.
- [Intermediario de mensajes](../intermediario-de-mensajes/): un concentrador que enruta mensajes entre muchas aplicaciones, una forma de organizar una solución de mensajería.
- [Invocación de procedimiento remoto](../invocación-de-procedimiento-remoto/): la alternativa síncrona, más simple cuando se requiere una respuesta inmediata.
- [Transferencia de archivos](../transferencia-de-archivos/): la alternativa por lotes, con un desacoplamiento parecido pero una latencia mucho mayor.
- [Base de datos compartida](../base-de-datos-compartida/): la alternativa que comparte una sola copia de los datos en lugar de moverlos.
- [Arquitectura dirigida por eventos](../arquitectura-dirigida-por-eventos/): un estilo arquitectónico que normalmente se ejecuta sobre mensajería.

## Referencias y lecturas adicionales

- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe y Bobby Woolf, «Messaging», sitio web de Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/Messaging.html>
- Chris Richardson, «Pattern: Messaging», microservices.io. <https://microservices.io/patterns/communication-style/messaging.html>
- Gregor Hohpe, «Your Coffee Shop Doesn't Use Two-Phase Commit», *IEEE Software*, 2005. <https://www.enterpriseintegrationpatterns.com/docs/IEEE_Software_Design_2PC.pdf>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017. Cubre los brokers de mensajes y la mensajería basada en logs en el capítulo sobre el procesamiento de flujos. <https://dataintensive.net/>
- Microsoft, «Asynchronous messaging options», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/guide/technology-choices/messaging>
- Martin Fowler, «What do you mean by 'Event-Driven'?», martinfowler.com, 2017. <https://martinfowler.com/articles/201701-event-driven.html>
- Documentación de RabbitMQ, «AMQP 0-9-1 Model Explained». <https://www.rabbitmq.com/tutorials/amqp-concepts>
- Wikipedia, «Message-oriented middleware». <https://en.wikipedia.org/wiki/Message-oriented_middleware>
