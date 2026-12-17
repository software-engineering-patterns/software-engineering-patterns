---
title: Segregación de responsabilidades de comandos y consultas
slug: segregación-de-responsabilidades-de-comandos-y-consultas
category: architecture
kind: pattern
summary: Usa un modelo para cambiar el estado y otro modelo separado, hecho a la medida, para leerlo, de modo que cada lado se pueda diseñar, almacenar y escalar para su propio trabajo.
aliases:
  - CQRS
  - Command Query Responsibility Segregation
tags:
  - data
  - domain-driven-design
  - scalability
  - read-models
related:
  - separación-de-comandos-y-consultas
  - fuente-de-eventos
  - vista-materializada
  - evento-de-dominio
  - bandeja-de-salida-transaccional
  - agregado
  - contexto-delimitado
  - arquitectura-dirigida-por-eventos
---
# Segregación de responsabilidades de comandos y consultas

## Resumen

La segregación de responsabilidades de comandos y consultas (CQRS, por sus siglas en inglés) divide en dos el modelo de una aplicación: un *modelo de escritura* que valida y aplica los comandos, y uno o más *modelos de lectura* con la forma de las consultas que de verdad ejecutan las pantallas y los informes. Los dos lados se mantienen sincronizados, a menudo de forma asíncrona mediante eventos. Obtienes lecturas más simples y rápidas y un modelo de escritura libre de preocupaciones de informes, y lo pagas con datos duplicados y [consistencia eventual](https://en.wikipedia.org/wiki/Eventual_consistency).

## También conocido como

CQRS.

## Intención

Dejar de obligar a un solo modelo de datos a servir dos trabajos muy distintos. Que el lado que impone las reglas de negocio se diseñe alrededor de la consistencia y las invariantes, y que el lado que responde preguntas se diseñe alrededor de la forma de las respuestas.

## Problema

Un sistema de pedidos de venta al por mayor tiene un esquema relacional normalizado: `orders`, `order_lines`, `customers`, `products`, `shipments`. La clase `Order` de la capa de dominio protege las reglas: no puedes enviar un pedido que fue cancelado, y no puedes agregar líneas después de que se envió.

El problema empieza del lado de lectura. La página «Mis pedidos» del portal de clientes necesita el número de pedido, el nombre para mostrar del cliente, el número de artículos, el total, el estado del envío y el enlace de rastreo, para 50 pedidos a la vez, ordenados y filtrados. Construir eso desde el modelo de dominio significa cargar agregados `Order` completos con todas sus líneas, y luego hacer joins con clientes y envíos. La consulta lleva siete joins, el mapeador objeto-relacional lanza decenas de consultas extra y la página es lenta. Mientras tanto, el panel de ventas quiere totales por región y día, y el almacén quiere una lista de preparación de pedidos agrupada por ubicación.

El equipo intenta servir todo esto desde un solo modelo. Agregan columnas desnormalizadas a `orders` para el portal, que ahora el código de escritura debe acordarse de actualizar. Agregan a `Order` propiedades de carga perezosa que solo usa el panel. Las lecturas son 50 veces más frecuentes que las escrituras, pero ambas comparten una base de datos, así que un informe pesado ralentiza la creación de pedidos. Cada cambio a una pantalla arriesga romper una regla de negocio, y cada cambio a una regla de negocio arriesga romper una pantalla.

## Contexto y fuerzas

- **Las lecturas y las escrituras tienen formas distintas.** Las escrituras tocan un agregado y deben imponer invariantes. Las lecturas abarcan muchas entidades y quieren filas planas y precalculadas.
- **Las lecturas y las escrituras tienen volúmenes distintos.** Muchos sistemas leen mucho más de lo que escriben, y quieren escalar ambas cosas de forma independiente.
- **Un modelo que sirve a ambos se infla.** Acumula campos y métodos que solo le importan a un lado.
- **La consistencia tiene un coste.** Mantener sincronizado un modelo de lectura separado introduce un retraso, que las personas usuarias y el código deben tolerar.
- **La complejidad tiene un coste.** Dos modelos, un mecanismo de sincronización y sus modos de fallo son más cosas que construir, operar y explicar.
- **La mayor parte de un sistema es simple.** Las pantallas CRUD sin reglas de negocio reales no ganan nada con la división.

## Solución

Divide la aplicación en un lado de comandos y un lado de consultas, cada uno con su propio modelo.

- Un **comando** expresa la intención de cambiar el estado: `PlaceOrder`, `ShipOrder`. Los comandos se validan, se aplican al modelo de escritura y devuelven poco o nada más allá del éxito o el fallo.
- Una **consulta** hace una pregunta y nunca cambia el estado: `ListOrdersForCustomer`. Las consultas leen de un modelo de lectura y no tocan para nada los objetos de dominio del modelo de escritura.

Los participantes son:

- **Los manejadores de comandos** cargan un [Agregado](../agregado/) del almacén de escritura, invocan comportamiento sobre él y lo guardan.
- **Modelo de escritura**: los objetos de dominio y el almacén optimizados para actualizaciones consistentes, a menudo normalizados.
- **Mecanismo de sincronización**: normalmente [Eventos de dominio](../evento-de-dominio/) publicados de forma fiable (por ejemplo con una [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/)), a veces triggers de base de datos o captura de datos de cambios, y en su forma más simple una actualización síncrona en la misma transacción.
- **Las proyecciones** (también llamadas proyectores o desnormalizadores) consumen los cambios y actualizan los modelos de lectura.
- **Modelos de lectura**: tablas desnormalizadas, documentos o índices de búsqueda, cada uno con la forma de una pantalla o de una respuesta de API. Cada uno es un tipo de [Vista materializada](../vista-materializada/).
- **Los manejadores de consultas** leen de los modelos de lectura y devuelven directamente objetos de transferencia de datos.

El nombre viene de Greg Young, que generalizó el principio de [Separación de comandos y consultas](../separación-de-comandos-y-consultas/) de Bertrand Meyer de los métodos individuales a la arquitectura de un sistema. La separación de comandos y consultas dice que un solo método debería cambiar el estado o devolver un valor, no ambas cosas. CQRS dice que los *modelos* que cambian el estado y los que responden preguntas deberían estar separados. CQRS también se combina a menudo con la [Fuente de eventos](../fuente-de-eventos/), donde el modelo de escritura se guarda como una secuencia de eventos, pero ambos son independientes: el ejemplo de abajo guarda el estado actual de forma ordinaria y usa los eventos solo para actualizar el lado de lectura.

La descripción de 2011 de Martin Fowler viene con una advertencia que se aplica aquí también: para la mayoría de los sistemas, CQRS agrega una complejidad arriesgada. Aplícalo a [Contextos delimitados](../contexto-delimitado/) específicos donde las necesidades de lectura y escritura de verdad divergen, nunca como opción por defecto para todo un sistema.

## Estructura

```mermaid
flowchart LR
    UI[Client] -->|command| CH[Command handler]
    CH --> WM[Write model / aggregate]
    WM --> WS[(Write store + outbox)]
    WS -->|domain events| PR[Projection]
    PR --> RS[(Read store)]
    UI -->|query| QH[Query handler]
    QH --> RS
```

Un comando viaja a través de un manejador hasta el modelo de escritura, que impone las reglas y guarda el estado nuevo junto con los eventos que describen el cambio. Una proyección consume esos eventos y actualiza uno o más almacenes de lectura. Las consultas van directamente a un almacén de lectura y nunca cargan un objeto de dominio. El hueco entre guardar y proyectar es donde vive la consistencia eventual: una consulta emitida unos milisegundos después de un comando puede no ver todavía su efecto.

## Ejemplo

El lado de escritura es un pequeño agregado `Order` y un manejador de comandos. Guardar el agregado también registra los eventos en una bandeja de salida, en una sola transacción, así que ningún cambio se puede guardar sin su evento.

```typescript
type OrderStatus = "placed" | "shipped" | "canceled";

interface OrderLine {
  sku: string;
  quantity: number;
  unitPriceCents: number;
}

type OrderEvent =
  | { type: "OrderPlaced"; orderId: string; customerId: string; itemCount: number; totalCents: number; at: string }
  | { type: "OrderShipped"; orderId: string; trackingNumber: string; at: string };

class Order {
  private constructor(
    readonly id: string,
    readonly customerId: string,
    private readonly lines: readonly OrderLine[],
    private status: OrderStatus,
  ) {}

  static place(id: string, customerId: string, lines: OrderLine[], at: Date): [Order, OrderEvent] {
    if (lines.length === 0) throw new Error("An order needs at least one line");
    if (lines.some((l) => l.quantity <= 0)) throw new Error("Quantities must be positive");
    const order = new Order(id, customerId, lines, "placed");
    return [order, {
      type: "OrderPlaced", orderId: id, customerId,
      itemCount: lines.reduce((n, l) => n + l.quantity, 0),
      totalCents: lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0),
      at: at.toISOString(),
    }];
  }

  ship(trackingNumber: string, at: Date): OrderEvent {
    if (this.status !== "placed") throw new Error(`Cannot ship an order that is ${this.status}`);
    this.status = "shipped";
    return { type: "OrderShipped", orderId: this.id, trackingNumber, at: at.toISOString() };
  }
}

interface OrderWriteStore {
  load(orderId: string): Promise<Order | undefined>;
  saveWithEvents(order: Order, events: OrderEvent[]): Promise<void>; // one transaction: state + outbox
}

class OrderCommandHandler {
  constructor(private readonly store: OrderWriteStore, private readonly now: () => Date = () => new Date()) {}

  async placeOrder(cmd: { orderId: string; customerId: string; lines: OrderLine[] }): Promise<void> {
    if (await this.store.load(cmd.orderId)) return; // retried command: already placed
    const [order, event] = Order.place(cmd.orderId, cmd.customerId, cmd.lines, this.now());
    await this.store.saveWithEvents(order, [event]);
  }

  async shipOrder(cmd: { orderId: string; trackingNumber: string }): Promise<void> {
    const order = await this.store.load(cmd.orderId);
    if (!order) throw new Error(`Unknown order ${cmd.orderId}`);
    const event = order.ship(cmd.trackingNumber, this.now());
    await this.store.saveWithEvents(order, [event]);
  }
}
```

El lado de lectura no sabe nada de `Order`. Una proyección convierte los eventos en filas planas con exactamente la forma de la página «Mis pedidos», y el manejador de consultas las devuelve sin joins ni lógica de dominio.

```typescript
interface OrderSummaryRow {
  orderId: string;
  customerId: string;
  customerName: string;
  itemCount: number;
  totalCents: number;
  status: "placed" | "shipped";
  trackingNumber?: string;
  placedAt: string;
}

interface OrderSummaryStore {
  get(orderId: string): Promise<OrderSummaryRow | undefined>;
  upsert(row: OrderSummaryRow): Promise<void>;
  listByCustomer(customerId: string, limit: number): Promise<OrderSummaryRow[]>;
}

class OrderSummaryProjection {
  constructor(
    private readonly rows: OrderSummaryStore,
    private readonly customerNames: (customerId: string) => Promise<string>,
  ) {}

  // Called by the outbox relay or message consumer, possibly more than once per event.
  async handle(event: OrderEvent): Promise<void> {
    switch (event.type) {
      case "OrderPlaced":
        await this.rows.upsert({
          orderId: event.orderId,
          customerId: event.customerId,
          customerName: await this.customerNames(event.customerId),
          itemCount: event.itemCount,
          totalCents: event.totalCents,
          status: "placed",
          placedAt: event.at,
        });
        break;
      case "OrderShipped": {
        const row = await this.rows.get(event.orderId);
        if (!row) throw new Error(`OrderShipped before OrderPlaced for ${event.orderId}; retry later`);
        await this.rows.upsert({ ...row, status: "shipped", trackingNumber: event.trackingNumber });
        break;
      }
    }
  }
}

class OrderQueries {
  constructor(private readonly rows: OrderSummaryStore) {}

  listForCustomer(customerId: string, limit = 50): Promise<OrderSummaryRow[]> {
    return this.rows.listByCustomer(customerId, Math.min(limit, 200));
  }
}

// Wiring, with stores provided by your infrastructure.
declare const writeStore: OrderWriteStore;
declare const summaryStore: OrderSummaryStore;
declare function lookupCustomerName(customerId: string): Promise<string>;

const commands = new OrderCommandHandler(writeStore);
const projection = new OrderSummaryProjection(summaryStore, lookupCustomerName);
const queries = new OrderQueries(summaryStore);

await commands.placeOrder({
  orderId: "ord-1042",
  customerId: "cust-77",
  lines: [{ sku: "BOLT-M8", quantity: 500, unitPriceCents: 12 }],
});
// The outbox relay delivers OrderPlaced to projection.handle(...) shortly afterward.
const page = await queries.listForCustomer("cust-77");
```

Fíjate en lo que te compra la división. La clase `Order` no tiene campos de visualización, ni carga perezosa, ni métodos de informes. Las filas de lectura llevan un nombre de cliente desnormalizado, así que el portal nunca hace joins. Podrías agregar una segunda proyección que alimente un índice de búsqueda o una tabla de ventas diarias sin tocar para nada el lado de escritura. Fíjate también en lo que cuesta: la proyección debe ser [idempotente](https://en.wikipedia.org/wiki/Idempotence) porque los mensajes se pueden entregar dos veces, debe lidiar con eventos que llegan fuera de orden, y `page` puede todavía no incluir `ord-1042`.

## Cuándo usarlo

- Las cargas de trabajo de lectura y escritura difieren mucho en forma, volumen o necesidades de escalado, y un solo modelo no sirve bien a ninguna.
- En un dominio colaborativo con reglas de negocio reales del lado de escritura, donde quieres agregados libres de preocupaciones de visualización y informes.
- Varios consumidores necesitan vistas distintas de los mismos datos: una lista del portal, un índice de búsqueda, una tabla de analítica.
- Ya publicas eventos de dominio, o usas la fuente de eventos, así que las proyecciones son un paso natural.
- Las personas usuarias pueden tolerar un retraso corto entre hacer un cambio y verlo en todas partes, o la interfaz puede esconder ese retraso.

## Cuándo no usarlo

- En pantallas CRUD simples donde la forma de lectura coincide con la de escritura. Un solo modelo con unas cuantas consultas bien elegidas es mucho más barato.
- En todo el sistema por defecto. Aplica CQRS a los contextos delimitados que lo necesitan y deja el resto en paz.
- Cuando las personas usuarias o los procesos posteriores requieren que cada lectura refleje la última escritura, y no puedes diseñar alrededor del retraso.
- Con un equipo nuevo en mensajería, idempotencia y consistencia eventual, con una fecha límite encima. Los modos de fallo son sutiles y la depuración es difícil.
- Cuando una réplica de lectura o una [Vista materializada](../vista-materializada/) en la misma base de datos resolvería por sí sola el problema de rendimiento.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Cada modelo es más simple y está enfocado en un trabajo | Dos modelos, más el código de sincronización, que construir y mantener |
| Los modelos de lectura tienen la forma de cada pantalla, así que las consultas son rápidas y triviales | La consistencia eventual aparece como «lo guardé pero no lo veo» |
| Las lecturas y las escrituras escalan de forma independiente, incluso en almacenes distintos | Las proyecciones deben gestionar duplicados, reordenamientos y reconstrucciones |
| Se pueden agregar vistas nuevas sin tocar la lógica de negocio | Más infraestructura: colas, retransmisores, supervisión del retraso de las proyecciones |
| El modelo de escritura queda libre de preocupaciones de informes y visualización | Es fácil aplicarlo de más, convirtiendo funcionalidades simples en sistemas distribuidos |

La tensión central está entre la claridad del modelo y la simplicidad del sistema. La división hace que cada mitad sea muchísimo más fácil de razonar, pero el conjunto se vuelve un pequeño sistema distribuido, con retraso, garantías de entrega y procedimientos de reconstrucción. Ese intercambio vale la pena cuando las necesidades de lectura y escritura de verdad divergen, y es malo cuando no. Un paso intermedio útil es mantener primero rutas de código separadas para comandos y consultas sobre una sola base de datos; obtienes la mayor parte de la claridad del código y puedes pasar a almacenes separados después si la carga lo exige.

## Notas de implementación

- **Empieza en una sola base de datos.** Rutas de código y tablas de lectura separadas en la misma base de datos, actualizadas en la misma transacción, te dan CQRS sin consistencia eventual. Pasa a proyecciones asíncronas solo cuando lo necesites.
- **Publica los eventos de forma fiable.** Escribir el estado y luego publicar a un intermediario en dos pasos pierde eventos ante las caídas. Usa una [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/) o captura de datos de cambios.
- **Haz las proyecciones idempotentes y reconstruibles.** Lleva la posición del último evento procesado por proyección, y conserva una forma de reproducir el historial hacia un modelo de lectura nuevo.
- **Gestiona en la interfaz la lectura de tus propias escrituras.** Devuelve desde el comando el identificador y la versión nuevos, y luego muestra un resultado optimista o consulta el modelo de lectura hasta que alcance esa versión.
- **Mantén los comandos pequeños y que revelen la intención.** `ShipOrder` es mejor que `UpdateOrder` con un campo de estado, porque le dice al modelo de escritura qué regla imponer.
- **Supervisa el retraso de las proyecciones** como una métrica de primera clase. Los modelos de lectura desactualizados son una caída que ningún log de errores notifica.

## Usos conocidos

- Greg Young y Udi Dahan popularizaron el patrón en la comunidad de .NET alrededor de 2009 y 2010.
- Axon Framework, para Java, ofrece buses de comandos, manejadores de eventos y manejadores de consultas construidos alrededor de CQRS.
- La aplicación de referencia eShopOnContainers de Microsoft usa un enfoque CQRS simplificado en su microservicio de pedidos, documentado en la guía de arquitectura de microservicios de .NET de Microsoft.
- EventStoreDB (ahora KurrentDB) se combina comúnmente con proyecciones CQRS en sistemas con fuente de eventos.

## Patrones relacionados

- [Separación de comandos y consultas](../separación-de-comandos-y-consultas/): el principio a nivel de método que CQRS extiende a modelos completos.
- [Fuente de eventos](../fuente-de-eventos/): un compañero común que guarda el modelo de escritura como eventos; independiente de CQRS.
- [Vista materializada](../vista-materializada/): los modelos de lectura de CQRS son vistas materializadas mantenidas desde el lado de escritura.
- [Evento de dominio](../evento-de-dominio/): los mensajes habituales que llevan los cambios del modelo de escritura a las proyecciones.
- [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/): publica esos eventos de forma fiable junto con el cambio de estado.
- [Agregado](../agregado/): la frontera de consistencia que cargan y guardan los manejadores de comandos.
- [Contexto delimitado](../contexto-delimitado/): el alcance en el que hay que decidir si CQRS vale la pena.
- [Arquitectura dirigida por eventos](../arquitectura-dirigida-por-eventos/): el estilo más amplio al que pertenecen las proyecciones asíncronas.

## Referencias y lecturas adicionales

- Greg Young, «CQRS Documents», 2010. <https://cqrs.files.wordpress.com/2010/11/cqrs_documents.pdf>
- Martin Fowler, «CQRS», martinfowler.com, 2011. <https://martinfowler.com/bliki/CQRS.html>
- Udi Dahan, «Clarified CQRS», 2009. <https://udidahan.com/2009/12/09/clarified-cqrs/>
- Microsoft, «CQRS pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/cqrs>
- Chris Richardson, «Pattern: Command Query Responsibility Segregation (CQRS)», microservices.io. <https://microservices.io/patterns/data/cqrs.html>
- Bertrand Meyer, *Object-Oriented Software Construction*, 2.ª edición, Prentice Hall, 1997. El origen de la separación de comandos y consultas.
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013. El capítulo 4 trata CQRS como una opción arquitectónica.
- Wikipedia, «Command Query Responsibility Segregation». <https://en.wikipedia.org/wiki/Command_Query_Responsibility_Segregation>
