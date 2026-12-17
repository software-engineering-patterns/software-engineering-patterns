---
title: Canal de mensajes
slug: canal-de-mensajes
category: enterprise-integration
kind: pattern
summary: Conecta una aplicación emisora con las aplicaciones receptoras mediante una tubería lógica con nombre en el sistema de mensajería, para que los emisores se dirijan a un canal en lugar de a un receptor.
aliases:
  - Canal
  - Cola
  - Tópico
  - Message Channel
  - Channel
  - Queue
  - Topic
tags:
  - messaging
  - eip
  - channels
  - asynchronous
related:
  - mensajería
  - mensaje
  - canal-punto-a-punto
  - canal-de-publicación-suscripción
  - canal-por-tipo-de-datos
  - canal-de-mensajes-muertos
  - canal-de-mensajes-inválidos
  - extremo-de-mensajes
---
# Canal de mensajes

## Resumen

Un canal de mensajes es una dirección lógica con nombre dentro de un sistema de mensajería. Un emisor escribe un mensaje en un canal; un receptor lee mensajes de un canal; ninguno necesita saber quién está del otro lado. El conjunto de canales de un sistema, con sus nombres, su semántica y el tipo de datos que lleva cada uno, es la verdadera interfaz entre las aplicaciones que los usan.

## También conocido como

Canal (channel). Los productos usan sus propios nombres: una *cola* (queue) para la entrega uno a uno y un *tópico* (topic, o un exchange, o un subject) para la entrega uno a muchos. Kafka llama tópicos a sus canales, particionados para escalar.

## Intención

Darles a emisores y receptores una dirección compartida y estable por la que fluyen los mensajes, para que las aplicaciones se pongan de acuerdo en *dónde* intercambiar datos sin saber nada de la identidad, la ubicación o el número de las otras.

## Problema

Una tienda en línea adopta la [Mensajería](../mensajería/) y empieza en pequeño: una cola llamada `orders`. El servicio de pedidos pone ahí cada mensaje relacionado con pedidos: pedidos nuevos, cancelaciones, cambios de dirección y reembolsos, cada uno con un campo `type`. El servicio del almacén consume de `orders` y gestiona los pedidos nuevos y las cancelaciones.

Luego el equipo de facturación también necesita los reembolsos y los pedidos nuevos, así que también consume de `orders`. En una hora, ambos equipos informan de mensajes que faltan. No faltan: una cola entrega cada mensaje a exactamente un consumidor, así que los servicios del almacén y de facturación compiten por los mismos mensajes, y cada uno ve aproximadamente la mitad. Facturación factura la mitad de los pedidos; el almacén envía la mitad.

El equipo lo corrige haciendo que facturación vuelva a publicar lo que recibe, lo que crea un bucle. Alguien sugiere que los consumidores «miren y devuelvan» lo que no quieren. Mientras tanto, el código del almacén tiene un `switch` sobre `type` cada vez más grande, y cada tipo de mensaje nuevo, incluso uno pensado solo para facturación, debe desplegarse primero en el almacén para que no falle con un tipo desconocido.

El error de fondo es tratar «el canal» como un detalle de implementación. Qué canales existen, si cada uno entrega a un receptor o a todos, y qué lleva cada uno son decisiones de diseño, y aquí nadie las tomó.

## Contexto y fuerzas

- **Los emisores no deberían conocer a los receptores.** Agregar un receptor nuevo no debe requerir cambiar al emisor.
- **La semántica de entrega varía.** Algunos mensajes son trabajo que debe hacer una sola vez uno de muchos trabajadores; otros son noticias que toda parte interesada debería ver.
- **Los receptores necesitan saber qué reciben.** Un canal que lleva muchos tipos no relacionados obliga a cada receptor a entenderlos todos.
- **Los canales no son gratis.** Cada uno es configuración que crear, asegurar, supervisar y eventualmente retirar. Miles de canales improvisados son tan difíciles de gestionar como un solo canal sobrecargado.
- **Los canales son contratos de larga duración.** Renombrar uno implica coordinar a cada emisor y receptor.
- **Los mensajes inválidos y no entregables necesitan un lugar a dónde ir**, o bloquean o desaparecen.

## Solución

Conecta las aplicaciones mediante canales diseñados de forma explícita. Cada canal tiene un nombre, una semántica de entrega y un contrato para los mensajes que lleva. Un emisor escribe en un canal por nombre; el sistema de mensajería guarda ahí el mensaje; los receptores leen del canal por nombre. El canal desacopla los dos lados en identidad (el emisor no sabe quién lee), en número (un receptor o cien) y en tiempo (el receptor puede leer después).

Los canales vienen en dos tipos fundamentales:

- **[Canal punto a punto](../canal-punto-a-punto/)**: cada mensaje lo consume exactamente un receptor, aunque escuchen varios. Úsalo para comandos y elementos de trabajo. Varios receptores en un canal punto a punto actúan como [Consumidores en competencia](../consumidores-en-competencia/).
- **[Canal de publicación-suscripción](../canal-de-publicación-suscripción/)**: cada mensaje se entrega a cada suscriptor. Úsalo para eventos que les importan a varias aplicaciones.

El buen diseño de canales sigue unas cuantas reglas tomadas del catálogo de *Enterprise Integration Patterns*:

- **Un tipo de datos por canal**, el patrón [Canal por tipo de datos](../canal-por-tipo-de-datos/), para que los receptores sepan qué recibirán según de dónde llega.
- **Canales separados para los fallos**: un [Canal de mensajes inválidos](../canal-de-mensajes-inválidos/) para los mensajes que un receptor no puede entender, y un [Canal de mensajes muertos](../canal-de-mensajes-muertos/) para los mensajes que el sistema de mensajería no puede entregar.
- **Nombra los canales por los datos, no por el consumidor**: `sales.order-placed` sobrevive a la llegada de un tercer suscriptor; `warehouse-feed` no.

Los participantes son:

- **Canal**: una dirección lógica con nombre, con semántica de entrega y un tipo de mensaje esperado.
- **Emisor**: escribe mensajes en un canal mediante un extremo de envío.
- **Receptor**: lee mensajes de un canal mediante un extremo de recepción.
- **Sistema de mensajería**: crea los canales, guarda los mensajes en ellos y hace cumplir su semántica.

Un canal es un concepto *lógico*. En RabbitMQ, un canal punto a punto normalmente es una cola durable y un canal de publicación-suscripción es un exchange fanout o topic con una cola por suscriptor; en Kafka ambos son tópicos, y la diferencia viene de si los receptores comparten un grupo de consumidores. El código de la aplicación debería expresar el canal lógico y dejar que un adaptador lo mapee al producto.

## Estructura

```mermaid
flowchart LR
    O[Order service] -- ShipOrder --> P2P[["warehouse.ship-order (point-to-point)"]]
    P2P --> W1[Warehouse worker 1]
    P2P -. or .-> W2[Warehouse worker 2]
    O -- OrderPlaced --> PS[["sales.order-placed (publish-subscribe)"]]
    PS --> B[Billing]
    PS --> L[Loyalty]
    PS --> A[Analytics]
    P2P -. rejected .-> DL[["dead-letter"]]
```

El servicio de pedidos ahora envía a dos canales con semánticas distintas. Un comando `ShipOrder` va a un canal punto a punto, donde exactamente un trabajador del almacén lo toma. Un evento `OrderPlaced` va a un canal de publicación-suscripción, y facturación, fidelización y analítica reciben cada uno su propia copia. Los mensajes que no pueden procesarse van a un canal de mensajes muertos en lugar de dar vueltas o desaparecer. Agregar un cuarto suscriptor implica crear una suscripción nueva, sin cambios en el servicio de pedidos.

## Ejemplo

La aplicación describe sus canales una sola vez, en código, con sus nombres, su semántica y sus analizadores de mensajes. Un adaptador mapea esas definiciones lógicas sobre RabbitMQ usando el cliente `amqplib`; otro adaptador podría mapear las mismas definiciones sobre Kafka o un servicio de la nube.

```typescript
// channels.ts: the catalog of channels, shared by senders and receivers
export type ChannelKind = "point-to-point" | "publish-subscribe";

export interface ChannelDefinition<T> {
  name: string;
  kind: ChannelKind;
  parse: (raw: unknown) => T; // throws when the message does not match the channel's type
}

export const defineChannel = <T>(name: string, kind: ChannelKind, parse: (raw: unknown) => T): ChannelDefinition<T> =>
  ({ name, kind, parse });

export interface ShipOrder { orderId: string; lines: { sku: string; quantity: number }[] }
export interface OrderPlaced { orderId: string; customerId: string; totalCents: number; placedAt: string }

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;

export const Channels = {
  shipOrder: defineChannel<ShipOrder>("warehouse.ship-order", "point-to-point", (raw) => {
    if (!isRecord(raw) || typeof raw.orderId !== "string" || !Array.isArray(raw.lines)) {
      throw new TypeError("not a ShipOrder");
    }
    return raw as unknown as ShipOrder;
  }),
  orderPlaced: defineChannel<OrderPlaced>("sales.order-placed", "publish-subscribe", (raw) => {
    if (!isRecord(raw) || typeof raw.orderId !== "string" || typeof raw.totalCents !== "number") {
      throw new TypeError("not an OrderPlaced");
    }
    return raw as unknown as OrderPlaced;
  }),
} as const;
```

El adaptador de RabbitMQ convierte cada canal lógico en los objetos correctos del broker y aplica las mismas reglas de confirmación y de mensajes muertos en todas partes:

```typescript
import amqp, { type ConfirmChannel, type ConsumeMessage } from "amqplib";
import type { ChannelDefinition } from "./channels.js";

const DEAD_LETTER = "dead-letter";

export class RabbitChannels {
  private constructor(private readonly broker: ConfirmChannel) {}

  static async connect(url: string): Promise<RabbitChannels> {
    const connection = await amqp.connect(url);
    const broker = await connection.createConfirmChannel();
    await broker.prefetch(20);
    await broker.assertExchange(DEAD_LETTER, "fanout", { durable: true });
    await broker.assertQueue(DEAD_LETTER, { durable: true });
    await broker.bindQueue(DEAD_LETTER, DEAD_LETTER, "");
    return new RabbitChannels(broker);
  }

  async send<T>(channel: ChannelDefinition<T>, body: T, correlationId?: string): Promise<void> {
    await this.declare(channel);
    const content = Buffer.from(JSON.stringify(body));
    const options = { persistent: true, contentType: "application/json", messageId: crypto.randomUUID(), correlationId };
    if (channel.kind === "point-to-point") this.broker.sendToQueue(channel.name, content, options);
    else this.broker.publish(channel.name, "", content, options);
    await this.broker.waitForConfirms(); // resolve only once the broker has stored the message
  }

  async receive<T>(
    channel: ChannelDefinition<T>,
    subscriber: string,
    handler: (body: T, raw: ConsumeMessage) => Promise<void>,
  ): Promise<void> {
    await this.declare(channel);
    let queue = channel.name;
    if (channel.kind === "publish-subscribe") {
      // Each subscriber gets its own durable queue bound to the exchange, so each sees every message.
      queue = `${channel.name}.${subscriber}`;
      await this.broker.assertQueue(queue, { durable: true, deadLetterExchange: DEAD_LETTER });
      await this.broker.bindQueue(queue, channel.name, "");
    }

    await this.broker.consume(queue, async (message) => {
      if (!message) return; // the broker canceled this consumer
      let body: T;
      try {
        body = channel.parse(JSON.parse(message.content.toString("utf8")));
      } catch {
        this.broker.nack(message, false, false); // wrong type for this channel: dead-letter, never requeue
        return;
      }
      try {
        await handler(body, message);
        this.broker.ack(message);
      } catch {
        this.broker.nack(message, false, !message.fields.redelivered); // retry once, then dead-letter
      }
    });
  }

  private async declare<T>(channel: ChannelDefinition<T>): Promise<void> {
    if (channel.kind === "point-to-point") {
      await this.broker.assertQueue(channel.name, { durable: true, deadLetterExchange: DEAD_LETTER });
    } else {
      await this.broker.assertExchange(channel.name, "fanout", { durable: true });
    }
  }
}
```

Los emisores y los receptores ahora hablan en términos de canales, y la semántica se desprende de la definición:

```typescript
import { Channels } from "./channels.js";

const channels = await RabbitChannels.connect(process.env.AMQP_URL ?? "amqp://localhost");

// Order service: one command for the warehouse, one event for whoever cares.
await channels.send(Channels.shipOrder, { orderId: "8812", lines: [{ sku: "KETTLE-1", quantity: 2 }] });
await channels.send(Channels.orderPlaced, {
  orderId: "8812", customerId: "c-1042", totalCents: 8_998, placedAt: new Date().toISOString(),
});

// Billing and loyalty each receive every OrderPlaced; warehouse workers share ShipOrder.
await channels.receive(Channels.orderPlaced, "billing", async (order) => console.info(`invoice ${order.orderId}`));
await channels.receive(Channels.orderPlaced, "loyalty", async (order) => console.info(`points for ${order.customerId}`));
await channels.receive(Channels.shipOrder, "warehouse", async (cmd) => console.info(`pick ${cmd.orderId}`));
```

Observa que el tipo de `body` en cada manejador viene de la definición del canal: un canal por tipo de datos que el compilador hace cumplir del lado del emisor y el analizador del lado del receptor. Observa también que facturación y fidelización ya no compiten, porque el canal de publicación-suscripción le da a cada suscriptor su propia cola.

## Cuándo usarlo

- Cada vez que las aplicaciones se comunican mediante [Mensajería](../mensajería/): cada mensaje viaja por algún canal, así que la única pregunta es si diseñas los canales de forma deliberada.
- Necesitas agregar receptores sin cambiar a los emisores, por ejemplo, consumidores nuevos de los eventos de pedidos.
- El trabajo debe repartirse entre un grupo de trabajadores intercambiables (punto a punto).
- Varias aplicaciones deben reaccionar al mismo hecho (publicación-suscripción).
- Quieres separar el tráfico por tipo, prioridad o inquilino para que un flujo no pueda dejar sin recursos ni corromper a otro.

## Cuándo no usarlo

- Un receptor necesita elegir un subconjunto de mensajes de un canal muy ocupado según su contenido. Considera enrutar con un [Enrutador basado en contenido](../enrutador-basado-en-contenido/) o un [Filtro de mensajes](../filtro-de-mensajes/) en lugar de multiplicar a mano canales casi idénticos.
- Te tienta crear un canal por instancia receptora o por solicitud. Usa una [Dirección de retorno](../dirección-de-retorno/) y correlación para las respuestas en lugar de miles de canales de corta vida, a menos que el broker esté diseñado para eso.
- Dos componentes viven en el mismo proceso y el mismo despliegue. Una cola dentro del proceso o una llamada directa es más simple que un canal de broker.
- El canal llevaría muchos tipos no relacionados «por flexibilidad». Eso recrea la cola `orders` sobrecargada; divide por tipo.
- La interacción necesita una respuesta síncrona inmediata y ambos lados siempre están disponibles. La [Invocación de procedimiento remoto](../invocación-de-procedimiento-remoto/) puede encajar mejor.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los emisores y los receptores están desacoplados en identidad, número y tiempo | Los canales son contratos de larga duración difíciles de renombrar |
| La semántica de entrega (uno o todos) es explícita | Demasiados canales se vuelven una carga operativa y de gobernanza |
| Los canales tipados hacen a los receptores más simples y seguros | Muy pocos canales empujan el enrutamiento y las verificaciones de tipo a cada receptor |
| Pueden agregarse receptores nuevos sin tocar a los emisores | Las diferencias entre productos (colas, exchanges, tópicos, particiones) se filtran si no se abstraen |
| Los fallos tienen un destino definido | La topología de canales es invisible en el código a menos que mantengas un catálogo |

La tensión central está entre pocos canales y muchos. Pocos canales de propósito general son fáciles de configurar y obligan a cada receptor a clasificar y filtrar. Muchos canales específicos hacen simples a los receptores y convierten la gestión de canales en trabajo real. Hohpe y Woolf observan que los canales normalmente se fijan en tiempo de diseño en lugar de crearse de forma dinámica, lo cual es el valor por defecto correcto: trata el conjunto de canales como una API, mantenlo en un catálogo como el objeto `Channels` de arriba y revisa sus cambios como revisarías un cambio de API.

## Notas de implementación

- **Mantén un catálogo de canales.** Haz una lista de cada canal con su dueño, su semántica, su tipo de mensaje y sus consumidores. Genera a partir de ella la configuración del broker donde puedas.
- **Usa una convención de nombres.** Algo como `<owning-domain>.<message-name>` (`sales.order-placed`, `warehouse.ship-order`) les dice a quienes leen quién es dueño del canal y qué fluye por él.
- **Declara de forma idempotente.** Afirmar una cola o un exchange que ya existe con la misma configuración es seguro en RabbitMQ; las configuraciones que no coinciden fallan, lo que detecta temprano la desviación de configuración.
- **Separa lo inválido de lo no entregable.** Un mensaje mal formado pertenece a un canal de mensajes inválidos; un mensaje bien formado que sigue fallando pertenece a un canal de mensajes muertos. Muchos equipos los combinan; si lo haces, conserva el motivo en un encabezado.
- **Cuida el orden.** Un canal punto a punto con consumidores en competencia no preserva el orden de procesamiento. Si el orden importa, particiona por clave o usa un solo consumidor por clave.
- **Asegura por canal.** Dale a cada aplicación derechos de envío o de recepción solo en los canales que usa.
- **Supervisa por canal.** La profundidad, la antigüedad del mensaje más antiguo y el número de consumidores por canal son las métricas de salud centrales.

## Usos conocidos

- RabbitMQ implementa los canales como colas y exchanges (direct, fanout, topic y headers) bajo el modelo AMQP 0-9-1.
- La Java Message Service API define los destinos `Queue` y `Topic` para los canales punto a punto y de publicación-suscripción.
- Los tópicos de Apache Kafka actúan como canales de publicación-suscripción, y los grupos de consumidores hacen que un tópico se comporte como un canal punto a punto dentro de cada grupo.
- Las colas de Amazon SQS y los tópicos de SNS, y las colas y los tópicos con suscripciones de Azure Service Bus, se corresponden directamente con los dos tipos de canal.

## Patrones relacionados

- [Mensajería](../mensajería/): el estilo de integración que los canales hacen posible.
- [Mensaje](../mensaje/): lo que viaja por un canal.
- [Canal punto a punto](../canal-punto-a-punto/): un canal que entrega cada mensaje a un receptor.
- [Canal de publicación-suscripción](../canal-de-publicación-suscripción/): un canal que entrega cada mensaje a cada suscriptor.
- [Canal por tipo de datos](../canal-por-tipo-de-datos/): un tipo de mensaje por canal, para que los receptores sepan qué esperar.
- [Canal de mensajes muertos](../canal-de-mensajes-muertos/): donde el sistema de mensajería pone los mensajes que no puede entregar.
- [Canal de mensajes inválidos](../canal-de-mensajes-inválidos/): donde los receptores ponen los mensajes que no pueden entender.
- [Extremo de mensajes](../extremo-de-mensajes/): el código de la aplicación que se conecta a un canal.

## Referencias y lecturas adicionales

- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe y Bobby Woolf, «Message Channel», sitio web de Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageChannel.html>
- Gregor Hohpe y Bobby Woolf, «Introduction to Messaging Channels», sitio web de Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessagingChannelsIntro.html>
- Documentación de RabbitMQ, «AMQP 0-9-1 Model Explained». <https://www.rabbitmq.com/tutorials/amqp-concepts>
- Documentación de RabbitMQ, «Queues». <https://www.rabbitmq.com/docs/queues>
- Documentación de amqplib, «Channel API reference». <https://amqp-node.github.io/amqplib/channel_api.html>
- Documentación de Apache Kafka. <https://kafka.apache.org/documentation/>
- Microsoft, «Publisher-Subscriber pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/publisher-subscriber>
- Wikipedia, «Message queue». <https://en.wikipedia.org/wiki/Message_queue>
