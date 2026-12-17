---
title: Coreografía
slug: coreografía
category: cloud
kind: pattern
summary: Deja que cada servicio reaccione a los eventos de los demás y publique los suyos, para que un proceso de negocio surja de decisiones locales sin un coordinador central.
aliases:
  - Coreografía de eventos
  - Coreografía de servicios
  - Saga basada en coreografía
  - Choreography
  - Event choreography
  - Service choreography
  - Choreography-based saga
tags:
  - microservices
  - event-driven
  - distributed-systems
  - messaging
related:
  - orquestación
  - saga
  - arquitectura-dirigida-por-eventos
  - canal-de-publicación-suscripción
  - gestor-de-procesos
  - bandeja-de-salida-transaccional
  - receptor-idempotente
  - identificador-de-correlación
---
# Coreografía

## Resumen

En la coreografía, un proceso de negocio de varios pasos no tiene director. Cada servicio se suscribe a los eventos que le importan, hace su propia parte del trabajo y publica un evento que describe lo que pasó. El flujo general es la suma de estas reacciones locales, y ningún componente individual guarda el plan completo.

## También conocido como

Coreografía de eventos (event choreography), coreografía de servicios (service choreography). Cuando el proceso es una transacción distribuida con compensaciones, a menudo se le llama saga basada en coreografía (choreography-based saga).

## Intención

Coordinar el trabajo entre servicios desplegados de forma independiente sin un coordinador central, para que cada servicio se mantenga autónomo, nuevos participantes puedan unirse suscribiéndose, y ningún componente individual se vuelva un cuello de botella o un punto único de falla para el proceso.

## Problema

Imagina una tienda en línea dividida en un servicio de Pedidos, un servicio de Inventario, un servicio de Pagos y un servicio de Envíos. Levantar un pedido toca los cuatro: apartar existencias, cobrar a la tarjeta, reservar un mensajero y confirmar el pedido. Si algo falla, hay que deshacer los pasos anteriores: liberar las existencias, reembolsar el cargo.

La primera versión normalmente es una cadena de llamadas síncronas. El servicio de Pedidos llama a Inventario, luego a Pagos, luego a Envíos, y espera a cada uno. Eso funciona hasta que Pagos está lento durante diez minutos y el levantamiento de pedidos se detiene por completo, porque cada solicitud está estacionada esperándolo. También significa que el servicio de Pedidos conoce la API de cada otro servicio, así que un cambio al contrato de envíos necesita una publicación coordinada de Pedidos. Y cuando marketing pide un servicio de puntos de lealtad que otorgue puntos después del pago, alguien tiene que editar otra vez el servicio de Pedidos, aunque los pedidos no tienen nada que ver con los puntos de lealtad.

El equipo quiere servicios que puedan desplegarse, escalarse y bajarse de forma independiente, y un proceso que tolere que un participante no esté disponible temporalmente. También quiere agregar nuevas reacciones a eventos de negocio existentes sin tocar los servicios que los producen.

## Contexto y fuerzas

- **Autonomía.** Cada equipo quiere ser dueño de su servicio de punta a punta y publicarlo en su propio calendario.
- **Desacoplamiento temporal.** Un participante que está caído unos minutos debería retrasar el proceso, no romperlo.
- **Extensibilidad.** Nuevos consumidores de un hecho de negocio («pago capturado») deberían poder agregarse sin cambiar al productor.
- **Visibilidad.** El negocio todavía necesita responder «¿dónde está el pedido 4711, y por qué está atorado?».
- **Consistencia.** No hay una base de datos compartida ni una [Confirmación en dos fases](../confirmación-en-dos-fases/), así que el proceso debe vivir con la [consistencia eventual](https://en.wikipedia.org/wiki/Eventual_consistency) y deshacer el trabajo mediante compensaciones.
- **Presupuesto de complejidad.** Un proceso con tres pasos es fácil de razonar en cualquier estilo; uno con quince pasos y muchas ramas no lo es.

## Solución

Reemplaza los comandos con eventos. En lugar de que el servicio de Pedidos le diga a Pagos «cobra esta tarjeta», anuncia «pedido levantado» y se detiene. El servicio de Pagos decide por su cuenta que un pedido levantado significa que debería cobrar a la tarjeta, y cuando termina anuncia «pago capturado» o «pago rechazado». Cada otro paso sigue el mismo ritmo: escuchar, actuar de forma local, publicar el resultado.

La falla se maneja de la misma forma. Cuando Pagos publica «pago rechazado», el servicio de Inventario, que apartó existencias antes, reacciona liberando la reserva, y el servicio de Pedidos reacciona marcando el pedido como rechazado. Cada servicio sabe cómo compensar su propio trabajo; nadie se lo dice.

Los participantes son:

- **Productores y consumidores de eventos**: los servicios. La mayoría son ambas cosas. Cada uno es dueño de sus propios datos y de su propia transacción local.
- **Canal de eventos**: un broker o un registro que ofrece un [Canal de publicación-suscripción](../canal-de-publicación-suscripción/), como un tópico de Kafka o un bus de eventos en la nube. Desacopla a los productores de los consumidores en el tiempo y en la identidad.
- **Eventos**: hechos inmutables en tiempo pasado («OrderPlaced», «StockReserved»), cada uno con un [Identificador de correlación](../identificador-de-correlación/) que lo une a una instancia de un proceso de negocio.
- **Máquinas de estados locales**: cada servicio rastrea dónde está su parte de cada proceso, para poder ignorar los duplicados y saber qué compensar.

La propiedad que la define es dónde vive el conocimiento. En la [Orquestación](../orquestación/), un componente guarda la definición del proceso y envía comandos. En la coreografía, la definición del proceso está repartida entre las suscripciones y los manejadores de cada participante.

## Estructura

```mermaid
sequenceDiagram
    participant O as Order service
    participant B as Event channel
    participant I as Inventory service
    participant P as Payment service
    participant S as Shipping service
    O->>B: OrderPlaced
    B->>I: OrderPlaced
    I->>B: StockReserved
    B->>P: StockReserved
    P->>B: PaymentCaptured
    B->>S: PaymentCaptured
    B->>O: PaymentCaptured
    S->>B: ShipmentBooked
    B->>O: ShipmentBooked
    Note over P,I: On PaymentDeclined, Inventory releases stock and Order rejects the order
```

El servicio de Pedidos inicia el proceso publicando un hecho. Inventario reacciona a ese hecho, Pagos reacciona al hecho de Inventario y Envíos reacciona al de Pagos. El servicio de Pedidos escucha los eventos posteriores para actualizar el estatus que le muestra al cliente. Nadie llama a nadie; cada flecha pasa por el canal. El camino de falla son solo más suscripciones: los servicios que hicieron trabajo antes escuchan los eventos que significan «deshaz».

## Ejemplo

El ejemplo usa una pequeña interfaz de bus de eventos para que los servicios puedan mostrarse sin un broker específico. En producción, el bus sería Kafka, RabbitMQ o un servicio de eventos administrado, y la publicación pasaría por una [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/) para que un cambio de estado y su evento nunca se desfasen.

```typescript
type OrderEvent =
  | { type: "OrderPlaced"; orderId: string; customerId: string; lines: { sku: string; quantity: number }[]; totalCents: number }
  | { type: "StockReserved"; orderId: string; reservationId: string; totalCents: number; customerId: string }
  | { type: "StockUnavailable"; orderId: string; sku: string }
  | { type: "PaymentCaptured"; orderId: string; paymentId: string }
  | { type: "PaymentDeclined"; orderId: string; reason: string };

interface Envelope<E> {
  eventId: string;       // unique per event, used for deduplication
  correlationId: string; // the order id ties one process instance together
  occurredAt: string;
  payload: E;
}

type Handler = (event: Envelope<OrderEvent>) => Promise<void>;

interface EventBus {
  publish(event: OrderEvent): Promise<void>;
  subscribe<T extends OrderEvent["type"]>(
    type: T,
    consumer: string,
    handler: (event: Envelope<Extract<OrderEvent, { type: T }>>) => Promise<void>,
  ): void;
}

// In-memory bus for tests and local runs. Delivery is at-least-once in spirit:
// handlers must tolerate seeing the same event twice.
class InMemoryEventBus implements EventBus {
  private readonly handlers = new Map<string, Handler[]>();

  async publish(event: OrderEvent): Promise<void> {
    const envelope: Envelope<OrderEvent> = {
      eventId: crypto.randomUUID(),
      correlationId: event.orderId,
      occurredAt: new Date().toISOString(),
      payload: event,
    };
    for (const handler of this.handlers.get(event.type) ?? []) {
      queueMicrotask(() => void handler(envelope).catch((err) => console.error(event.type, err)));
    }
  }

  subscribe<T extends OrderEvent["type"]>(
    type: T,
    _consumer: string,
    handler: (event: Envelope<Extract<OrderEvent, { type: T }>>) => Promise<void>,
  ): void {
    const list = this.handlers.get(type) ?? [];
    list.push(handler as Handler);
    this.handlers.set(type, list);
  }
}

// Each service remembers which events it has processed (an idempotent receiver).
class ProcessedEvents {
  private readonly seen = new Set<string>();
  firstTime(eventId: string): boolean {
    if (this.seen.has(eventId)) return false;
    this.seen.add(eventId);
    return true;
  }
}
```

Ahora los servicios. Fíjate en que ninguno importa ni llama a otro; cada uno conoce solo los eventos.

```typescript
class InventoryService {
  private readonly reservations = new Map<string, string>(); // orderId -> reservationId
  private readonly processed = new ProcessedEvents();

  constructor(private readonly bus: EventBus, private readonly stock: Map<string, number>) {
    bus.subscribe("OrderPlaced", "inventory", async ({ eventId, payload }) => {
      if (!this.processed.firstTime(eventId)) return;
      const missing = payload.lines.find((l) => (this.stock.get(l.sku) ?? 0) < l.quantity);
      if (missing) {
        await bus.publish({ type: "StockUnavailable", orderId: payload.orderId, sku: missing.sku });
        return;
      }
      for (const l of payload.lines) this.stock.set(l.sku, this.stock.get(l.sku)! - l.quantity);
      const reservationId = `res-${payload.orderId}`;
      this.reservations.set(payload.orderId, reservationId);
      await bus.publish({
        type: "StockReserved",
        orderId: payload.orderId,
        reservationId,
        totalCents: payload.totalCents,
        customerId: payload.customerId,
      });
    });

    // Compensation: Inventory undoes its own work when it hears payment failed.
    bus.subscribe("PaymentDeclined", "inventory", async ({ eventId, payload }) => {
      if (!this.processed.firstTime(eventId)) return;
      if (this.reservations.delete(payload.orderId)) {
        console.log(`inventory: released reservation for ${payload.orderId}`);
        // Restoring quantities is omitted for brevity.
      }
    });
  }
}

class PaymentService {
  private readonly processed = new ProcessedEvents();

  constructor(private readonly bus: EventBus, private readonly charge: (customerId: string, cents: number) => Promise<string | null>) {
    bus.subscribe("StockReserved", "payment", async ({ eventId, payload }) => {
      if (!this.processed.firstTime(eventId)) return;
      const paymentId = await this.charge(payload.customerId, payload.totalCents);
      await bus.publish(
        paymentId
          ? { type: "PaymentCaptured", orderId: payload.orderId, paymentId }
          : { type: "PaymentDeclined", orderId: payload.orderId, reason: "card_declined" },
      );
    });
  }
}

type OrderStatus = "pending" | "confirmed" | "rejected";

class OrderService {
  readonly statuses = new Map<string, OrderStatus>();

  constructor(private readonly bus: EventBus) {
    bus.subscribe("PaymentCaptured", "orders", async ({ payload }) => this.setStatus(payload.orderId, "confirmed"));
    bus.subscribe("PaymentDeclined", "orders", async ({ payload }) => this.setStatus(payload.orderId, "rejected"));
    bus.subscribe("StockUnavailable", "orders", async ({ payload }) => this.setStatus(payload.orderId, "rejected"));
  }

  async placeOrder(orderId: string, customerId: string, lines: { sku: string; quantity: number }[], totalCents: number) {
    this.statuses.set(orderId, "pending");
    await this.bus.publish({ type: "OrderPlaced", orderId, customerId, lines, totalCents });
  }

  private setStatus(orderId: string, status: OrderStatus): void {
    // Only move forward from pending; late or duplicate events cannot flip a final status.
    if (this.statuses.get(orderId) === "pending") this.statuses.set(orderId, status);
  }
}

// Wiring it together.
const bus = new InMemoryEventBus();
const orders = new OrderService(bus);
new InventoryService(bus, new Map([["KB-101", 5]]));
new PaymentService(bus, async (_customer, cents) => (cents <= 50_000 ? `pay-${crypto.randomUUID()}` : null));

await orders.placeOrder("ord-4711", "cust-9", [{ sku: "KB-101", quantity: 1 }], 12_900);
await new Promise((resolve) => setTimeout(resolve, 10));
console.log(orders.statuses.get("ord-4711")); // "confirmed"
```

Agregar un servicio de lealtad después es un nuevo suscriptor a `PaymentCaptured`. Ningún servicio existente cambia, y no se necesita ningún despliegue de Pedidos, Inventario ni Pagos. Ese es el beneficio principal de la coreografía.

El ejemplo también muestra el costo principal. Para saber qué pasa después de que se levanta un pedido, tienes que leer tres clases y unir mentalmente sus suscripciones. Con cuatro servicios eso está bien. Con doce, necesitas herramientas.

## Cuándo usarlo

- El proceso es corto y mayormente lineal, con pocas ramas, por ejemplo, de tres a cinco pasos.
- Cada paso es una reacción natural a un hecho de negocio que otras partes de la organización también pueden querer conocer.
- Los equipos son dueños de sus servicios de forma independiente y quieres evitar un componente compartido que todos deban cambiar.
- Aparecen con regularidad nuevos consumidores de los eventos existentes (analítica, notificaciones, lealtad, revisiones de fraude).
- Ya operas un broker de eventos y tienes prácticas para el [Receptor idempotente](../receptor-idempotente/), las bandejas de salida y la evolución de esquemas.
- Los participantes deben seguir funcionando cuando uno de ellos no está disponible brevemente.

## Cuándo no usarlo

- El proceso tiene muchos pasos, ramas condicionales, tiempos de espera o aprobaciones humanas. Pon esa lógica en una [Orquestación](../orquestación/) en su lugar, donde pueda leerse en un solo lugar.
- El negocio necesita un estatus preciso y consultable para cada instancia del proceso y un solo lugar para cambiar el orden de los pasos.
- Los pasos deben ejecutarse en una secuencia estricta que cambia seguido. Cada cambio se propagaría por las suscripciones de varios servicios.
- Todavía no tienes mensajería confiable, correlación y [Rastreo distribuido](../rastreo-distribuido/). La coreografía sin observabilidad es adivinar.
- Dos o tres servicios bajo el control de un equipo se llaman entre sí de forma síncrona y están contentos así. Agregar un broker agregaría partes móviles sin comprar autonomía.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| No hay un coordinador central que construir, escalar ni mantener disponible | El proceso solo existe de forma implícita, repartido entre muchos manejadores |
| Los servicios se mantienen débilmente acoplados; los productores no conocen a los consumidores | Es difícil responder «¿en qué estado está este pedido?» sin herramientas extra |
| Se puede agregar comportamiento nuevo suscribiéndose, sin tocar a los productores | Pueden aparecer dependencias cíclicas entre eventos sin que nadie lo note |
| Tolera la no disponibilidad temporal de los participantes | La lógica de compensación está dispersa y es fácil hacerla mal |
| Cada equipo es dueño de su propia lógica y la publica | Cambiar el orden de los pasos significa cambios coordinados en varios servicios |
| Escala de forma natural con el broker | Probar el flujo de punta a punta necesita entornos de integración o pruebas de contrato |

La tensión central está entre la autonomía y la legibilidad. La coreografía maximiza la independencia de cada servicio, y lo paga haciendo invisible en el código el proceso general. La regla práctica de Sam Newman en *Building Microservices* es un buen punto de partida: la coreografía tiende a convenir a los procesos de los que son dueños varios equipos, mientras que la orquestación a menudo es más fácil cuando un solo equipo es dueño de todo el flujo. Cuando una coreografía crece más allá del punto en que alguien pueda explicarla de memoria, introduce un orquestador para ese proceso en lugar de amontonar más eventos.

## Notas de implementación

- **Publica hechos, no comandos disfrazados.** Un evento llamado `ChargeCustomer` es un comando enrutado por un broker; acopla al productor con un consumidor. Nombra los eventos según lo que pasó.
- **Usa una bandeja de salida.** Escribir en tu base de datos y publicar en el broker son dos operaciones. Usa una [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/) para que ninguna pueda tener éxito sin la otra.
- **Espera duplicados y reordenamientos.** Los brokers entregan al menos una vez, y los eventos de distintos productores pueden llegar en cualquier orden. Deduplica por el ID del evento y protege las transiciones de estado, como hace `OrderService` con su regla de «solo desde pendiente».
- **Lleva un ID de correlación a todos lados.** Cada evento de una instancia del proceso debería compartirlo, y tus registros y trazas deberían indexarlo.
- **Haz visible el flujo después de los hechos.** Construye un modelo de lectura que escuche todos los eventos del proceso y registre la línea de tiempo por ID de correlación. Algunos equipos lo llaman monitor de procesos; observa y nunca da órdenes.
- **Cuidado con los ciclos de eventos.** Si A reacciona al evento de B y B reacciona al de A, un error puede producir un ciclo infinito. Mantén un diagrama del flujo de eventos en el repositorio y revisa sus cambios.
- **Versiona los esquemas de los eventos.** Consumidores que nunca has conocido dependen de la forma de tus eventos. Agrega campos; no los renombres ni los quites sin un plan de migración. Un [Lector tolerante](../lector-tolerante/) del lado del consumidor ayuda.

## Usos conocidos

- Las sagas basadas en coreografía son uno de los dos estilos de saga descritos en *Microservices Patterns* de Chris Richardson, con ejemplos construidos sobre su framework Eventuate Tram.
- Amazon EventBridge, Azure Event Grid y Google Cloud Eventarc son enrutadores de eventos administrados que se usan comúnmente para construir flujos de trabajo coreografiados entre funciones serverless y servicios.
- Apache Kafka se usa mucho como la columna vertebral de eventos de los microservicios coreografiados, con cada servicio consumiendo tópicos en su propio grupo de consumidores.
- El Azure Architecture Center de Microsoft documenta la coreografía como un patrón de diseño en la nube, con un escenario de referencia de entrega con drones.

## Patrones relacionados

- [Orquestación](../orquestación/): la alternativa, con un coordinador central que es dueño del proceso y emite comandos.
- [Saga](../saga/): una secuencia de transacciones locales con compensaciones; puede implementarse con coreografía o con orquestación.
- [Arquitectura dirigida por eventos](../arquitectura-dirigida-por-eventos/): el estilo arquitectónico más amplio en el que vive la coreografía.
- [Canal de publicación-suscripción](../canal-de-publicación-suscripción/): el canal de mensajería que permite que un evento llegue a muchos consumidores independientes.
- [Gestor de procesos](../gestor-de-procesos/): el nombre de Enterprise Integration Patterns para un coordinador central, lo opuesto a la coreografía.
- [Hoja de ruta](../hoja-de-ruta/): un punto medio donde el mensaje lleva su propio itinerario, así que hay un plan pero no un coordinador en ejecución.
- [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/): hace atómicos los cambios de estado y la publicación de eventos.
- [Receptor idempotente](../receptor-idempotente/): permite que los manejadores sobrevivan a las entregas duplicadas que producen los brokers.
- [Transferencia de estado transportada por eventos](../transferencia-de-estado-transportada-por-eventos/): enriquece los eventos para que los consumidores no necesiten volver a llamar al productor.

## Referencias y lecturas adicionales

- Microsoft, «Choreography pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/choreography>
- Microsoft, «Saga distributed transactions pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/saga>
- Chris Richardson, *Microservices Patterns*, Manning, 2018, capítulo 4, «Managing transactions with sagas». <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, «Pattern: Saga», microservices.io. <https://microservices.io/patterns/data/saga.html>
- Sam Newman, *Building Microservices: Designing Fine-Grained Systems*, 2.ª edición, O'Reilly, 2021, capítulo 6, «Workflow».
- Martin Fowler, «What do you mean by 'Event-Driven'?», martinfowler.com, 2017. <https://martinfowler.com/articles/201701-event-driven.html>
- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns*, Addison-Wesley, 2003. <https://www.enterpriseintegrationpatterns.com/>
- Gregor Hohpe, «Starbucks Does Not Use Two-Phase Commit», 2004. <https://www.enterpriseintegrationpatterns.com/ramblings/18_starbucks.html>
- Bernd Ruecker, *Practical Process Automation*, O'Reilly, 2021.
- Wikipedia, «Service choreography». <https://en.wikipedia.org/wiki/Service_choreography>
