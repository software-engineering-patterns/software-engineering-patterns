---
title: Bus de mensajes
slug: bus-de-mensajes
category: enterprise-integration
kind: pattern
summary: Dale a un conjunto de aplicaciones una columna vertebral de mensajería compartida, un modelo de datos común y un conjunto común de comandos y eventos, para que cualquiera de ellas pueda agregarse o quitarse sin que las demás lo noten.
aliases:
  - Bus de servicios
  - Bus de integración
  - Bus de eventos
  - Message Bus
  - Service bus
  - Integration bus
  - Event bus
tags:
  - messaging
  - integration
  - architecture
  - decoupling
related:
  - intermediario-de-mensajes
  - modelo-de-datos-canónico
  - canal-de-publicación-suscripción
  - adaptador-de-canal
  - pasarela-de-mensajería
  - mensaje-de-comando
  - mensaje-de-evento
  - arquitectura-dirigida-por-eventos
---
# Bus de mensajes

## Resumen

Un bus de mensajes es una arquitectura de integración en la que aplicaciones separadas colaboran mediante una sola infraestructura de mensajería compartida, poniéndose de acuerdo en un formato de mensaje común y en un catálogo común de comandos y eventos. Cada aplicación se conecta al bus una vez, mediante su propio adaptador o pasarela, en lugar de conectarse a cada una de las otras aplicaciones que necesita. Las aplicaciones nuevas se conectan hablando el lenguaje del bus; las antiguas se desconectan sin que nadie más cambie.

## También conocido como

Bus de servicios, bus de integración, bus de eventos. El [bus de servicios empresariales](https://en.wikipedia.org/wiki/Enterprise_service_bus) (ESB) es una familia de productos que implementan esta idea, a menudo con enrutamiento, transformación y orquestación agregados encima.

## Intención

Permitir que muchas aplicaciones independientes trabajen juntas sin dejar de estar desacopladas, dándoles una sola columna vertebral de comunicación compartida y un solo vocabulario compartido en lugar de una red de conexiones punto a punto.

## Problema

Un minorista mediano ha crecido de integración en integración. El sitio de comercio electrónico llama directamente al sistema de gestión de pedidos. La gestión de pedidos escribe un archivo cada hora para el almacén. El almacén llama a facturación por SOAP, facturación empuja las facturas a contabilidad por FTP, y atención al cliente extrae datos de las pantallas de tres de estos sistemas. Sigue un programa de fidelización, y necesita datos de pedidos, de devoluciones y de clientes.

Cuenta las conexiones. Con `n` aplicaciones, la integración punto a punto tiende a `n(n - 1)/2` enlaces, cada uno con su propio protocolo, formato, gestión de errores y responsable. Cada aplicación nueva necesita varios enlaces nuevos. Cada cambio en la interfaz de una aplicación rompe varios antiguos. Ya nadie puede dibujar el panorama completo, y las integraciones son donde empiezan la mayoría de las caídas.

El equipo del programa de fidelización no quiere construir su cuarta y quinta integración a la medida. Quiere decir, una sola vez, «avísame cada vez que se realice o se devuelva un pedido», y obtener la respuesta de donde sea que venga.

## Contexto y fuerzas

- **Las aplicaciones son independientes.** Las construyen equipos o proveedores distintos, sobre tecnologías distintas, con calendarios de entrega distintos.
- **Los requisitos de integración siguen creciendo.** Cada sistema nuevo quiere datos de varios existentes.
- **Las integraciones punto a punto se multiplican.** Su número, y el conocimiento que requiere cada una, crece más rápido que el número de aplicaciones.
- **Un lenguaje compartido cuesta esfuerzo.** Ponerse de acuerdo en formatos y significados de mensajes comunes entre equipos es lento, político y nunca termina.
- **La infraestructura central es una dependencia.** Todo lo que pasa por una columna vertebral depende de su disponibilidad y su capacidad.
- **La infraestructura inteligente atrae lógica.** Una vez que hay un componente central, hay presión para poner en él enrutamiento, transformación y reglas de negocio, donde pocas personas pueden verlos o probarlos.

## Solución

Establece tres cosas que juntas forman el bus:

1. **Una infraestructura de mensajería compartida.** Un sistema de mensajería lógico (un clúster de brokers, o un conjunto de ellos unidos con puentes) al que cada aplicación puede llegar, con un esquema consistente de nombres de canal.
2. **Un modelo de datos común.** Un [Modelo de datos canónico](../modelo-de-datos-canónico/) para los mensajes en el bus, para que un `OrderPlaced` de la tienda web y un `OrderPlaced` del centro de llamadas se vean iguales.
3. **Un conjunto común de comandos y eventos.** Un catálogo de los mensajes del patrón [Mensaje de comando](../mensaje-de-comando/) que pueden enviar las aplicaciones y de los mensajes del patrón [Mensaje de evento](../mensaje-de-evento/) que pueden publicar, cada uno con un responsable y un esquema.

Cada aplicación se conecta al bus mediante una interfaz que controla. Las aplicaciones construidas para la mensajería usan una [Pasarela de mensajería](../pasarela-de-mensajería/). Las aplicaciones que no pueden cambiar se conectan con un [Adaptador de canal](../adaptador-de-canal/) que traduce su modelo nativo al canónico. Los eventos viajan por canales del patrón [Canal de publicación-suscripción](../canal-de-publicación-suscripción/) para que cualquier número de aplicaciones pueda reaccionar; los comandos viajan por canales punto a punto de los que es dueña la aplicación que los gestiona.

Los participantes son:

- **Infraestructura del bus**: brokers y canales, más las convenciones de nombres y de acceso.
- **Catálogo de mensajes**: esquemas canónicos para cada comando y evento, versionados y con responsable.
- **Extremos del bus**: una pasarela o un adaptador por aplicación.
- **Aplicaciones**: los sistemas que publican, se suscriben, envían y gestionan.
- **Gobernanza**: quien sea que apruebe los tipos de mensaje nuevos y los cambios incompatibles.

Vale la pena contrastar el bus con el [Intermediario de mensajes](../intermediario-de-mensajes/), su vecino más cercano en el catálogo. Un intermediario de mensajes es un componente central que recibe los mensajes y decide a dónde van, un enrutador de concentrador y radios que contiene la lógica de enrutamiento. Un bus de mensajes es una arquitectura de acuerdos: infraestructura compartida, formatos compartidos, comandos compartidos. Un bus puede usar intermediarios por dentro, y un bus puede contener algunos componentes de enrutamiento, pero su promesa principal es que las aplicaciones pueden unirse o salir ajustándose al contrato compartido, sin cambiar a nadie más. Martin Fowler y James Lewis resumieron la preferencia moderna como «extremos inteligentes y tuberías tontas»: mantén simple el bus y pon la lógica en las aplicaciones.

## Estructura

```mermaid
flowchart TB
    subgraph Apps[Applications]
        WEB[Web shop]
        OMS[Order management]
        WH[Warehouse, legacy]
        BILL[Billing]
        LOY[Loyalty program, new]
    end
    WEB -- gateway --> BUS
    OMS -- gateway --> BUS
    WH -- channel adapter --> BUS
    BILL -- gateway --> BUS
    LOY -- gateway --> BUS
    BUS[[Message bus: shared channels, canonical model, command and event catalog]]
```

Cada aplicación tiene exactamente una conexión, al bus. La gestión de pedidos publica `OrderPlaced` en el bus. Facturación, el adaptador del almacén y el nuevo programa de fidelización se suscriben cada uno a él, sin que la gestión de pedidos sepa cuántos suscriptores hay. Cuando llega el programa de fidelización, nada más cambia: conecta su pasarela, se suscribe a los eventos que necesita y empieza a publicar `PointsAwarded` para quien más le interese.

## Ejemplo

El corazón de un bus, desde el punto de vista de una aplicación, es un catálogo de mensajes tipado y un cliente pequeño que hace cumplir las convenciones del bus: los nombres de canal, los sobres y la diferencia entre publicar eventos y enviar comandos. Este cliente de TypeScript está construido sobre un transporte intercambiable, así que el mismo código se ejecuta sobre un broker real en producción y en memoria en las pruebas.

```typescript
// The shared catalog: in practice a versioned package published from one repository.
export interface Money { amountCents: number; currency: string }

export type BusEvent =
  | { type: "sales.OrderPlaced.v1"; orderId: string; customerId: string; total: Money; placedAt: string }
  | { type: "sales.OrderReturned.v1"; orderId: string; refund: Money; returnedAt: string }
  | { type: "loyalty.PointsAwarded.v1"; customerId: string; points: number; reason: string };

export type BusCommand =
  | { type: "billing.CaptureInvoice.v1"; invoiceId: string; orderId: string; amount: Money }
  | { type: "warehouse.ReserveStock.v1"; orderId: string; lines: { sku: string; quantity: number }[] };

type Message = BusEvent | BusCommand;
type ByType<U extends Message, T extends U["type"]> = Extract<U, { type: T }>;

export interface Envelope<M extends Message = Message> {
  messageId: string;
  correlationId: string;
  source: string;
  occurredAt: string;
  message: M;
}

export interface Transport {
  publish(channel: string, envelope: Envelope): Promise<void>;
  subscribe(channel: string, group: string, handler: (envelope: Envelope) => Promise<void>): Promise<void>;
}

// Conventions in one place: events fan out on topics, commands go to the owner's queue.
const eventChannel = (type: string) => `bus.events.${type}`;
const commandChannel = (type: string) => `bus.commands.${type.split(".")[0]}`;

export class MessageBus {
  constructor(private readonly transport: Transport, private readonly applicationName: string) {}

  async publish(event: BusEvent, correlationId: string = crypto.randomUUID()): Promise<void> {
    await this.transport.publish(eventChannel(event.type), this.wrap(event, correlationId));
  }

  async send(command: BusCommand, correlationId: string = crypto.randomUUID()): Promise<void> {
    await this.transport.publish(commandChannel(command.type), this.wrap(command, correlationId));
  }

  async on<T extends BusEvent["type"]>(
    type: T,
    handler: (event: ByType<BusEvent, T>, envelope: Envelope) => Promise<void>,
  ): Promise<void> {
    // Group per application: each application gets its own copy; instances share it.
    await this.transport.subscribe(eventChannel(type), this.applicationName, async (envelope) => {
      await handler(envelope.message as ByType<BusEvent, T>, envelope);
    });
  }

  async handle<T extends BusCommand["type"]>(
    type: T,
    handler: (command: ByType<BusCommand, T>, envelope: Envelope) => Promise<void>,
  ): Promise<void> {
    const owner = type.split(".")[0];
    if (owner !== this.applicationName) {
      throw new Error(`${this.applicationName} cannot handle ${type}; commands belong to ${owner}`);
    }
    await this.transport.subscribe(commandChannel(type), owner, async (envelope) => {
      if (envelope.message.type !== type) return; // the owner's queue carries all of its commands
      await handler(envelope.message as ByType<BusCommand, T>, envelope);
    });
  }

  private wrap(message: Message, correlationId: string): Envelope {
    return {
      messageId: crypto.randomUUID(),
      correlationId,
      source: this.applicationName,
      occurredAt: new Date().toISOString(),
      message,
    };
  }
}
```

Este es el nuevo programa de fidelización uniéndose al bus. No necesita nada de los equipos dueños de los pedidos o las devoluciones: se suscribe a sus eventos publicados y publica los suyos.

```typescript
declare const transport: Transport;
declare const pointsLedger: {
  award(customerId: string, points: number, sourceMessageId: string): Promise<boolean>;
  revokeForOrder(orderId: string, sourceMessageId: string): Promise<void>;
};

const bus = new MessageBus(transport, "loyalty");

await bus.on("sales.OrderPlaced.v1", async (order, envelope) => {
  const points = Math.floor(order.total.amountCents / 100); // one point per currency unit
  const awarded = await pointsLedger.award(order.customerId, points, envelope.messageId);
  if (awarded) {
    await bus.publish(
      { type: "loyalty.PointsAwarded.v1", customerId: order.customerId, points, reason: `order ${order.orderId}` },
      envelope.correlationId,
    );
  }
});

await bus.on("sales.OrderReturned.v1", async (returned, envelope) => {
  await pointsLedger.revokeForOrder(returned.orderId, envelope.messageId);
});
```

Los tipos de TypeScript le dan a cada aplicación verificaciones en tiempo de compilación contra el catálogo, y el sufijo `.v1` permite que un cambio incompatible se publique como `.v2` junto a la versión antigua mientras los suscriptores migran. En una organización políglota, el catálogo se definiría en un esquema neutral respecto al lenguaje (JSON Schema, Avro o Protocol Buffers) y se generaría para cada lenguaje. Del lado de la infraestructura, los canales `bus.events.*` corresponden a tópicos con una suscripción por aplicación consumidora, y los canales `bus.commands.<owner>` corresponden a colas que solo lee la aplicación dueña.

## Cuándo usarlo

- Muchas aplicaciones necesitan compartir datos y reaccionar a la actividad de las demás, y los enlaces punto a punto se están volviendo inmanejables.
- Las aplicaciones entran y salen con el tiempo (adquisiciones, productos nuevos, retiros), y quieres que cada cambio sea local.
- Varios equipos son dueños de varios sistemas, y puedes establecer una propiedad compartida de un catálogo de mensajes.
- Necesitas un solo lugar para observar, asegurar y auditar el tráfico entre aplicaciones.
- Los sistemas heredados y los modernos deben coexistir, con adaptadores que llevan a los heredados a un vocabulario compartido.

## Cuándo no usarlo

- Para un puñado de aplicaciones con integraciones estables y simples. Dos enlaces directos son más fáciles que un bus.
- Dentro de una sola aplicación o de un servicio pequeño. Un [Mediador](../mediador/) dentro del proceso o simples llamadas a funciones hacen el trabajo sin infraestructura.
- Cuando la organización no puede ponerse de acuerdo en un catálogo de mensajes compartido, o mantenerlo. Un bus sin semántica compartida es solo un broker compartido con integraciones punto a punto encima.
- Cuando la mayoría de las interacciones son consultas síncronas que necesitan una respuesta inmediata. Usa APIs para esas y conserva el bus para los eventos y los comandos.
- Cuando te tienta poner lógica de negocio, orquestación y transformaciones en el propio bus. Eso recrea un monolito central del que depende cada equipo y del que nadie es dueño.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Cada aplicación se integra una vez, no una vez por socio | El bus es infraestructura compartida crítica que debe ser altamente disponible |
| Las aplicaciones entran y salen sin afectar a las demás | Un modelo canónico necesita gobernanza y es lento de cambiar |
| Los publicadores no necesitan conocer a sus suscriptores | La indirección hace más difícil rastrear y depurar los flujos de extremo a extremo |
| Convenciones consistentes para la seguridad, la supervisión y la auditoría | Los esquemas compartidos acoplan a los equipos a nivel de vocabulario |
| Los sistemas heredados y nuevos comparten un vocabulario mediante adaptadores | Los productos ESB pesados invitan a poner lógica en el medio |

La tensión central está entre el acuerdo compartido y el cambio independiente. El bus desacopla a las aplicaciones a nivel de conexión (nadie llama directamente a nadie) acoplándolas a nivel de vocabulario (todos hablan el lenguaje canónico). Ese intercambio normalmente vale la pena, porque el vocabulario cambia más lento que las conexiones, pero solo si el vocabulario se mantiene pequeño, versionado y con responsable. Mantén tontas las tuberías, mantén la lógica en las aplicaciones, versiona los mensajes en lugar de editarlos y deja que cada evento sea propiedad de la aplicación que sabe cuándo ocurre.

## Notas de implementación

- **Ten un responsable para cada tipo de mensaje.** Cada comando y evento del catálogo debería nombrar la única aplicación que lo define. La propiedad responde a «¿quién puede cambiar este esquema?».
- **Versiona, no edites.** Los cambios aditivos pueden quedarse en su lugar; los cambios incompatibles reciben una versión nueva en un canal nuevo, y el antiguo se retira una vez que los suscriptores se movieron.
- **Separa los comandos de los eventos.** Los comandos tienen un manejador y expresan intención («captura esta factura»). Los eventos tienen cualquier número de suscriptores y enuncian hechos («pedido realizado»). Mezclarlos difumina la propiedad.
- **Incluye metadatos de rastreo.** El identificador de mensaje, el identificador de correlación, el origen y la hora en cada sobre hacen posible la depuración entre aplicaciones. Los formatos estándar como CloudEvents pueden ayudar.
- **Diseña para al menos una vez.** La mayoría de los buses vuelven a entregar después de los fallos. Los manejadores deberían deduplicar con el identificador de mensaje, como hace arriba el libro de fidelización.
- **Ofrece un [Bus de control](../bus-de-control/).** Las operaciones (pausar consumidores, inspeccionar canales, reproducir mensajes) merecen su propio canal de gestión.
- **Evita el modelo compartido gigante.** Un modelo canónico de toda la empresa nunca se termina. Modela solo lo que cruza las fronteras entre aplicaciones, y deja que cada aplicación conserve su propio modelo interno.

## Usos conocidos

- Los productos de bus de servicios empresariales, como el runtime Mule de MuleSoft y Apache ServiceMix, implementan el bus con funciones de enrutamiento y transformación encima.
- Azure Service Bus y Amazon EventBridge ofrecen columnas vertebrales de mensajería gestionadas sobre las que las organizaciones construyen buses de tópicos, colas y reglas.
- NServiceBus y MassTransit son bibliotecas de .NET que les dan a las aplicaciones una abstracción de bus con comandos, eventos y convenciones sobre brokers como RabbitMQ y Azure Service Bus.
- Apache Kafka se usa ampliamente como columna vertebral de eventos, con un registro de esquemas que actúa como el catálogo compartido.

## Patrones relacionados

- [Intermediario de mensajes](../intermediario-de-mensajes/): un concentrador central de enrutamiento; un bus es la arquitectura más amplia de infraestructura y acuerdos compartidos.
- [Modelo de datos canónico](../modelo-de-datos-canónico/): el vocabulario compartido que hace funcionar al bus.
- [Canal de publicación-suscripción](../canal-de-publicación-suscripción/): cómo llegan los eventos a cada aplicación interesada.
- [Adaptador de canal](../adaptador-de-canal/): conecta las aplicaciones que no pueden hablar de forma nativa con el bus.
- [Pasarela de mensajería](../pasarela-de-mensajería/): cómo se conectan al bus las aplicaciones de las que eres dueño.
- [Mensaje de comando](../mensaje-de-comando/): las solicitudes de acción del bus, cada una con un manejador.
- [Mensaje de evento](../mensaje-de-evento/): los anuncios de hechos del bus, para cualquier número de suscriptores.
- [Arquitectura dirigida por eventos](../arquitectura-dirigida-por-eventos/): el estilo arquitectónico al que sirven la mayoría de los buses modernos.

## Referencias y lecturas adicionales

- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe y Bobby Woolf, «Message Bus», enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageBus.html>
- David A. Chappell, *Enterprise Service Bus*, O'Reilly, 2004.
- James Lewis y Martin Fowler, «Microservices», martinfowler.com, 2014. La fuente de «smart endpoints and dumb pipes». <https://martinfowler.com/articles/microservices.html>
- Microsoft, «Publisher-Subscriber pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/publisher-subscriber>
- Microsoft, «Asynchronous messaging options», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/guide/technology-choices/messaging>
- Chris Richardson, «Pattern: Messaging», microservices.io. <https://microservices.io/patterns/communication-style/messaging.html>
- Especificación CloudEvents, Cloud Native Computing Foundation. <https://cloudevents.io/>
- Wikipedia, «Enterprise service bus». <https://en.wikipedia.org/wiki/Enterprise_service_bus>
