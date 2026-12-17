---
title: Arquitectura dirigida por eventos
slug: arquitectura-dirigida-por-eventos
category: architecture
kind: pattern
summary: Construye un sistema a partir de componentes que anuncian como eventos hechos sobre lo que ocurrió y reaccionan a los eventos de otros componentes, en lugar de llamarse directamente entre sí.
aliases:
  - EDA
  - Arquitectura basada en eventos
  - Event-Driven Architecture
  - Event-Based Architecture
tags:
  - architecture-style
  - asynchronous
  - messaging
  - distributed-systems
  - decoupling
related:
  - canal-de-publicación-suscripción
  - fuente-de-eventos
  - coreografía
  - transferencia-de-estado-transportada-por-eventos
  - bandeja-de-salida-transaccional
  - receptor-idempotente
  - arquitectura-de-microservicios
  - observador
---
# Arquitectura dirigida por eventos

## Resumen

En una arquitectura dirigida por eventos, los componentes se comunican publicando eventos, registros de algo que ya ocurrió, como «pedido realizado» o «pago capturado». Otros componentes se suscriben a los eventos que les interesan y reaccionan a su propio ritmo. El productor no sabe quién está escuchando, lo que te permite añadir comportamiento sin tocar el código que lo causó, al precio de un sistema cuyo flujo general es más difícil de ver.

## También conocido como

EDA (por sus siglas en inglés), arquitectura basada en eventos. Mark Richards y Neal Ford describen dos topologías de ella, la de «intermediario» (sin coordinador central) y la de «mediador» (un mediador de eventos orquesta los pasos); esta página usa por defecto la topología de intermediario.

## Intención

Desacoplar el componente donde algo ocurre de los componentes que necesitan responder, para que cada uno se pueda construir, desplegar, escalar y fallar de forma independiente, y para que se puedan añadir reacciones nuevas sin cambiar el origen.

## Problema

Imagina el servicio de pedidos de una tienda en línea. Cuando un cliente hace un pedido, el servicio lo guarda y luego, en la misma solicitud, llama al servicio de inventario para reservar existencias, al servicio de correo para enviar una confirmación, al servicio de fidelización para otorgar puntos, al servicio antifraude para puntuar el pedido y a la canalización de analítica para registrar la venta.

Cada una de esas llamadas es una razón para que el pago falle o se ralentice. Si el servicio de fidelización está caído por un despliegue, ¿debería fallar el pedido? Si la analítica tarda dos segundos, ¿debería esperar el cliente dos segundos? Peor aún, cada requisito nuevo cae en la misma función. Marketing quiere un correo con cupón de «primer pedido»; el almacén quiere una notificación de lista de preparación de pedidos; finanzas quiere un asiento contable. Cada solicitud significa editar, probar y volver a desplegar el servicio de pedidos, cuyo equipo ahora es dueño de la lista de integraciones de media empresa.

El servicio de pedidos no es realmente responsable de los puntos de fidelización ni de la analítica. Es responsable de los pedidos. Conoce un hecho que les importa a muchos otros: se realizó un pedido. El problema de diseño es cómo compartir ese hecho sin hacerse dueño de la reacción de todo el mundo.

## Contexto y fuerzas

- **Muchos consumidores, un hecho.** Un solo evento de negocio (un pedido, un registro, un envío) les interesa a varios equipos, y la lista crece.
- **Distintas velocidades y disponibilidad.** Algunas reacciones deben ocurrir en milisegundos; otras pueden esperar minutos. Algunos consumidores son inestables. No quieres que el consumidor más lento o menos disponible marque el ritmo del productor.
- **Cambio independiente.** Los equipos quieren añadir reacciones sin coordinar una publicación con el equipo productor.
- **Expectativas de consistencia.** Las personas usuarias y los sistemas posteriores a menudo toleran un retraso corto, pero algunos flujos (cobrar una tarjeta antes de enviar) necesitan un orden y garantías claros.
- **Visibilidad.** Las llamadas directas son fáciles de rastrear en el código; las reacciones indirectas no.
- **Gestión de fallos.** La entrega asíncrona significa que los reintentos, los duplicados y la llegada fuera de orden son normales, no excepcionales.

## Solución

Modela los cambios de estado significativos como eventos y publícalos en un canal de [eventos](https://en.wikipedia.org/wiki/Event_(computing)), normalmente un [intermediario de mensajes](https://en.wikipedia.org/wiki/Message_broker) o un log como Apache Kafka. Los productores registran el hecho y siguen adelante. Los consumidores se suscriben a los tipos de eventos que necesitan y reaccionan de forma independiente, a menudo publicando eventos propios. La arquitectura descansa en la mensajería de [publicación-suscripción](https://en.wikipedia.org/wiki/Publish%E2%80%93subscribe_pattern) en lugar de en la solicitud y respuesta.

Los participantes son:

- **Evento**: un registro inmutable de un hecho, nombrado en pasado (`OrderPlaced`, no `PlaceOrder`). Tiene un identificador, un tipo, una marca de tiempo, una versión de esquema y una carga útil.
- **Productor** (o publicador): el componente donde se origina el hecho. Es dueño del esquema del evento.
- **Canal de eventos**: el intermediario, tópico, stream o bus que almacena y entrega los eventos. Ver [Canal de publicación-suscripción](../canal-de-publicación-suscripción/) e [Intermediario de mensajes](../intermediario-de-mensajes/).
- **Consumidor** (o suscriptor): un componente que reacciona a un evento. Es dueño de su reacción y debe tolerar duplicados y retrasos.
- **Mediador de eventos** (solo en la topología de mediador): un coordinador que recibe un evento iniciador y despacha los pasos de un flujo de trabajo, que es la [Orquestación](../orquestación/) con otro nombre.

El artículo de 2017 de Martin Fowler señala que «dirigido por eventos» se usa para al menos cuatro cosas distintas: la notificación de eventos (un mensaje delgado de «algo pasó, pregúntame los detalles»), la [Transferencia de estado transportada por eventos](../transferencia-de-estado-transportada-por-eventos/) (el evento lleva los datos para que los consumidores no tengan que volver a llamar), la [Fuente de eventos](../fuente-de-eventos/) (los eventos son el sistema de registro) y la [CQRS](../segregación-de-responsabilidades-de-comandos-y-consultas/) (modelos de escritura y de lectura separados, a menudo alimentados por eventos). Decide a cuál te refieres. La Arquitectura dirigida por eventos es el estilo general; las otras tres son técnicas específicas que puedes usar o no dentro de ella.

## Estructura

```mermaid
flowchart LR
    OS[Order service] -- OrderPlaced --> CH[(Event channel)]
    CH -- OrderPlaced --> INV[Inventory service]
    CH -- OrderPlaced --> EM[Email service]
    CH -- OrderPlaced --> LOY[Loyalty service]
    CH -- OrderPlaced --> AN[Analytics]
    INV -- StockReserved / StockShortage --> CH
    CH -- StockShortage --> OS
```

El servicio de pedidos escribe el pedido y publica `OrderPlaced` en el canal. Cuatro consumidores reciben su propia copia y actúan de forma independiente. El servicio de inventario, a su vez, publica `StockReserved` o `StockShortage`, y el servicio de pedidos se suscribe al evento de faltante para cancelar o dejar el pedido pendiente. Ningún componente llama a otro; cada uno conoce solo los tipos de eventos que produce y consume. Esa es la topología de intermediario, y la cadena de reacciones es la [Coreografía](../coreografía/).

## Ejemplo

El ejemplo muestra el lado de la aplicación en TypeScript: un sobre de evento tipado, una pequeña interfaz de bus que implementaría el cliente de un intermediario real, un productor que escribe mediante una [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/) para que el evento nunca se pierda y un consumidor idempotente.

```typescript
import { randomUUID } from "node:crypto";

interface EventEnvelope<TType extends string, TPayload> {
  id: string;            // unique per event, used for deduplication
  type: TType;
  version: number;       // schema version of the payload
  occurredAt: string;    // ISO 8601
  source: string;
  correlationId: string;
  payload: TPayload;
}

type OrderPlaced = EventEnvelope<"OrderPlaced", {
  orderId: string;
  customerId: string;
  lines: { sku: string; quantity: number; unitPriceCents: number }[];
  totalCents: number;
  currency: string;
}>;

type StockShortage = EventEnvelope<"StockShortage", { orderId: string; sku: string; missing: number }>;

type DomainEvent = OrderPlaced | StockShortage;

type Handler<E extends DomainEvent> = (event: E) => Promise<void>;

interface EventBus {
  publish(event: DomainEvent): Promise<void>;
  subscribe<T extends DomainEvent["type"]>(
    type: T,
    consumerGroup: string,
    handler: Handler<Extract<DomainEvent, { type: T }>>,
  ): void;
}
```

El productor guarda el pedido y el evento en una sola transacción de base de datos. Un retransmisor separado lee la tabla de la bandeja de salida y publica, así que una caída entre «confirmar» y «publicar» no puede perder el evento.

```typescript
interface Tx {
  insertOrder(order: { id: string; customerId: string; totalCents: number; status: string }): Promise<void>;
  insertOutbox(event: DomainEvent): Promise<void>;
}
interface Database {
  transaction<T>(work: (tx: Tx) => Promise<T>): Promise<T>;
}

class OrderService {
  constructor(private readonly db: Database) {}

  async placeOrder(customerId: string, lines: OrderPlaced["payload"]["lines"]): Promise<string> {
    const orderId = randomUUID();
    const totalCents = lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);

    await this.db.transaction(async (tx) => {
      await tx.insertOrder({ id: orderId, customerId, totalCents, status: "placed" });
      await tx.insertOutbox({
        id: randomUUID(),
        type: "OrderPlaced",
        version: 1,
        occurredAt: new Date().toISOString(),
        source: "order-service",
        correlationId: orderId,
        payload: { orderId, customerId, lines, totalCents, currency: "USD" },
      });
    });

    return orderId; // the customer gets an answer without waiting for any consumer
  }
}
```

Un consumidor registra qué eventos ya procesó. Los intermediarios entregan «al menos una vez», así que el mismo evento puede llegar dos veces; la verificación del [Receptor idempotente](../receptor-idempotente/) hace inofensiva la segunda entrega.

```typescript
interface ProcessedEvents {
  // Returns false if the id was already recorded.
  tryRecord(consumer: string, eventId: string): Promise<boolean>;
}

interface LoyaltyLedger {
  award(customerId: string, points: number, reason: string): Promise<void>;
}

function registerLoyaltyConsumer(bus: EventBus, processed: ProcessedEvents, ledger: LoyaltyLedger): void {
  const consumer = "loyalty-service";

  bus.subscribe("OrderPlaced", consumer, async (event) => {
    if (!(await processed.tryRecord(consumer, event.id))) return; // duplicate delivery

    const points = Math.floor(event.payload.totalCents / 100); // one point per dollar
    await ledger.award(event.payload.customerId, points, `order:${event.payload.orderId}`);
  });
}
```

Añadir la lista de preparación de pedidos del almacén o el asiento contable de finanzas ahora es otra llamada a `subscribe` en otro servicio. El servicio de pedidos no cambia, no se vuelve a desplegar y no necesita saber que existen esos consumidores. En producción, `tryRecord` y `award` deberían compartir una transacción, o la escritura en el libro de puntos debería indexarse a su vez por el id del evento, para que una caída entre ambos no pueda perder ni duplicar los puntos.

## Cuándo usarlo

- Un hecho de negocio debe disparar varias reacciones independientes de las que son dueños distintos equipos.
- Los productores deben seguir funcionando cuando los consumidores están lentos, caídos o en despliegue.
- La carga llega en ráfagas y quieres que los consumidores procesen a su propio ritmo, con el canal actuando como búfer (ver [Nivelación de carga basada en colas](../nivelación-de-carga-basada-en-colas/)).
- Esperas que aparezcan consumidores nuevos con regularidad, como analítica, auditoría, indexación para búsqueda o notificaciones.
- Los datos deben fluir entre [contextos delimitados](../contexto-delimitado/) o servicios sin que cada uno consulte la base de datos del otro.
- Necesitas una historia durable de lo que pasó, para reproducirla, auditarla o construir modelos de lectura nuevos.

## Cuándo no usarlo

- Quien llama necesita una respuesta ahora para continuar, como «¿esta tarjeta es válida?» o «¿cuál es el precio?». Usa una solicitud y respuesta síncrona.
- El flujo de trabajo es una secuencia estricta con un solo dueño y reglas de reversión complejas. Una función simple, o un coordinador explícito de [Orquestación](../orquestación/) o de [Saga](../saga/), es más fácil de razonar que una cadena de reacciones que nadie puede ver completa.
- El sistema es pequeño, un solo equipo es dueño de todo y bastaría una llamada dentro del proceso o el patrón [Observador](../observador/). Un intermediario es infraestructura que debes operar, supervisar y asegurar.
- Las personas usuarias no pueden tolerar la [consistencia eventual](https://en.wikipedia.org/wiki/Eventual_consistency), por ejemplo un saldo bancario que debe reflejar una transferencia de inmediato en la siguiente pantalla.
- Tu equipo no tiene herramientas para rastrear a través de saltos asíncronos. Sin [Trazado distribuido](../trazado-distribuido/) e identificadores de correlación, depurar se vuelve arqueología.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los productores y los consumidores se despliegan, escalan y fallan de forma independiente | El flujo de punta a punta es implícito y difícil de ver en cualquier base de código |
| Las reacciones nuevas no requieren cambios en el productor | Consistencia eventual; las personas usuarias pueden ver datos desactualizados por un momento |
| El canal absorbe los picos de carga y las caídas de los consumidores | Los duplicados, los reintentos y la entrega fuera de orden deben gestionarse en todas partes |
| Los eventos forman un rastro de auditoría natural y se pueden reproducir | Los esquemas de los eventos se vuelven contratos públicos difíciles de cambiar |
| Alto rendimiento mediante el procesamiento paralelo y asíncrono | Un intermediario es infraestructura crítica que hay que operar, asegurar y pagar |

La tensión central está entre el desacoplamiento y la comprensibilidad. Cada componente se simplifica porque deja de saber de los demás, mientras que el sistema en su conjunto se vuelve más difícil de entender porque el código de nadie describe el flujo completo. Fowler advierte justamente sobre esto: la notificación de eventos hace fácil añadir comportamiento y difícil responder «¿qué pasa cuando se hace un pedido?». Gestiona la tensión manteniendo los catálogos y los esquemas de eventos en un solo lugar descubrible, rastreando cada evento con un identificador de correlación y pasando a la orquestación explícita en los flujos de trabajo donde la secuencia misma es la regla de negocio.

## Notas de implementación

- **Nombra los eventos como hechos.** `OrderPlaced` invita a los consumidores a reaccionar; `SendConfirmationEmail` es un comando disfrazado y acopla al productor con un consumidor. Ver [Mensaje de evento](../mensaje-de-evento/) y [Mensaje de comando](../mensaje-de-comando/).
- **Nunca publiques fuera de la transacción sin una red de seguridad.** Escribir en la base de datos y luego llamar al intermediario es una escritura doble que perderá eventos ante una caída. Usa la [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/) o la [Captura de datos de cambios](../captura-de-datos-de-cambios/).
- **Supón la entrega al menos una vez.** Haz idempotente a cada consumidor y manda los mensajes venenosos a un [Canal de mensajes muertos](../canal-de-mensajes-muertos/) en lugar de reintentar para siempre.
- **Versiona los esquemas.** Añade campos, no los renombres ni los quites, y haz que los consumidores sean un [Lector tolerante](../lector-tolerante/). Un registro de esquemas ayuda cuando publican muchos equipos.
- **Decide de forma deliberada el tamaño de la carga útil.** Las notificaciones delgadas obligan a los consumidores a volver a llamar, lo que recrea el acoplamiento y la carga; los eventos gruesos copian datos y filtran detalles internos. La [Transferencia de estado transportada por eventos](../transferencia-de-estado-transportada-por-eventos/) explica el intercambio.
- **Particiona para conservar el orden.** La mayoría de los intermediarios ordenan solo dentro de una partición. Indexa los eventos por el id del agregado (por ejemplo `orderId`) para que los eventos de un pedido lleguen en secuencia.
- **Prueba con contratos.** Las pruebas del productor deberían verificar la forma del evento; las pruebas del consumidor deberían alimentarse con eventos grabados. Los [Contratos dirigidos por el consumidor](../contratos-dirigidos-por-el-consumidor/) funcionan tanto para eventos como para HTTP.

## Usos conocidos

- LinkedIn construyó Apache Kafka para mover eventos de actividad entre sistemas, y Kafka es hoy la columna vertebral común de los sistemas dirigidos por eventos.
- Los enrutadores de eventos en la nube como Amazon EventBridge, Azure Event Grid y Google Cloud Eventarc existen para enrutar eventos entre servicios y funciones.
- Los webhooks de servicios como GitHub y Stripe son notificaciones de eventos entregadas por HTTP a consumidores externos.
- Las interfaces gráficas de usuario, desde los eventos del DOM en el navegador hasta los toolkits de escritorio, están dirigidas por eventos a la escala de un solo proceso.

## Patrones relacionados

- [Canal de publicación-suscripción](../canal-de-publicación-suscripción/): el canal de mensajería que entrega un evento a muchos consumidores.
- [Fuente de eventos](../fuente-de-eventos/): guarda los eventos como la fuente de verdad; un sistema dirigido por eventos puede usarla o no.
- [Coreografía](../coreografía/): la forma de la topología de intermediario de ejecutar un flujo de trabajo mediante reacciones; la [Orquestación](../orquestación/) es la alternativa del mediador.
- [Transferencia de estado transportada por eventos](../transferencia-de-estado-transportada-por-eventos/): pon en los eventos suficientes datos para que los consumidores no tengan que volver a llamar.
- [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/): publica eventos de forma fiable junto con una escritura en la base de datos.
- [Receptor idempotente](../receptor-idempotente/): hace seguras las entregas duplicadas.
- [Arquitectura de microservicios](../arquitectura-de-microservicios/): a menudo usa eventos para mantener desacoplados los servicios; la [Arquitectura sin servidor](../arquitectura-sin-servidor/) los usa como disparador de las funciones.
- [Observador](../observador/): la misma idea dentro de un solo proceso, con entrega síncrona y en memoria.

## Referencias y lecturas adicionales

- Mark Richards y Neal Ford, *Fundamentals of Software Architecture: An Engineering Approach*, O'Reilly Media, 2020. El capítulo sobre la arquitectura dirigida por eventos trata las topologías de intermediario y de mediador. <https://www.oreilly.com/library/view/fundamentals-of-software/9781492043447/>
- Martin Fowler, «What do you mean by 'Event-Driven'?», martinfowler.com, 2017. <https://martinfowler.com/articles/201701-event-driven.html>
- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. <https://www.enterpriseintegrationpatterns.com/>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017. Capítulo 11, «Stream Processing». <https://dataintensive.net/>
- Microsoft, «Event-driven architecture style», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/guide/architecture-styles/event-driven>
- Chris Richardson, *Microservices Patterns*, Manning, 2018. Trata los eventos de dominio, la bandeja de salida transaccional y las sagas. <https://www.manning.com/books/microservices-patterns>
- Jonas Bonér, Dave Farley, Roland Kuhn y Martin Thompson, «The Reactive Manifesto», 2014. <https://www.reactivemanifesto.org/>
- Wikipedia, «Event-driven architecture». <https://en.wikipedia.org/wiki/Event-driven_architecture>
