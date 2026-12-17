---
title: Servicio de aplicación
slug: servicio-de-aplicación
category: domain-driven-design
kind: pattern
summary: Un servicio delgado en el borde del modelo de dominio que ejecuta un caso de uso a la vez, cargando agregados, diciéndoles qué hacer y confirmando el resultado, mientras mantiene fuera de sí las reglas de negocio.
aliases:
  - Manejador de casos de uso
  - Manejador de comandos
  - Interactor
  - Application Service
  - Use Case Handler
  - Command Handler
tags:
  - domain-driven-design
  - application-layer
  - use-cases
  - transactions
related:
  - servicio-de-dominio
  - capa-de-servicio
  - agregado
  - repositorio
  - unidad-de-trabajo
  - evento-de-dominio
  - arquitectura-hexagonal
  - objeto-de-transferencia-de-datos
---
# Servicio de aplicación

## Resumen

Un servicio de aplicación es el punto de entrada de un caso de uso de un contexto delimitado. Recibe una solicitud del mundo exterior, carga los agregados involucrados, les pide que hagan el trabajo, persiste el resultado dentro de una transacción y devuelve algo que quien llama puede usar. Coordina; no decide. Las reglas de negocio se quedan en el modelo de dominio, así que el servicio de aplicación se lee como un guion corto del caso de uso.

## También conocido como

Manejador de casos de uso (Use Case Handler), manejador de comandos (Command Handler, cuando cada caso de uso es un objeto comando con su propio manejador) e Interactor en el vocabulario de la Arquitectura Limpia de Robert C. Martin.

## Intención

Darle a cada caso de uso un hogar único y explícito que se encargue de las tareas técnicas alrededor del modelo de dominio (transacciones, seguridad, persistencia, publicación de eventos, traducción de entradas y salidas) para que los objetos de dominio puedan quedar libres de ellas, y para que cada adaptador (HTTP, consumidor de mensajes, herramienta de línea de comandos, prueba) controle el sistema por la misma puerta.

## Problema

Imagina una tienda en línea cuya lógica de pedidos creció dentro de los controladores HTTP. El manejador de `POST /orders` analiza JSON, comprueba que la persona usuaria sea dueña de la cuenta, busca los precios, valida las cantidades, calcula los totales, escribe tres tablas y publica un mensaje para el almacén. Un año después el negocio añade una importación masiva que crea pedidos a partir de un archivo CSV, y una herramienta de soporte que hace pedidos en nombre de una persona cliente. Cada punto de entrada nuevo copia una porción un poco distinta del controlador. Una copia olvida la comprobación de la moneda. Otra publica el mensaje para el almacén antes del commit de la base de datos, así que un pedido revertido se recoge y se empaqueta igualmente.

El fallo opuesto es igual de común. Un equipo que leyó sobre los modelos de dominio ricos empuja todo hacia la clase `Order`, incluidas la transacción de la base de datos, la comprobación de permisos y el cliente del broker de mensajes. Ahora el pedido no puede probarse de forma unitaria sin una base de datos, y el modelo de dominio depende de una infraestructura que no debería conocer.

Lo que falta es una capa intermedia: un lugar que conozca los pasos de «hacer un pedido» como caso de uso, que sea dueño de la transacción y de la fontanería, y que delegue al modelo cada decisión de negocio real.

## Contexto y fuerzas

- **Un caso de uso, muchos puntos de entrada.** La misma operación se dispara desde una API web, un consumidor de cola, un proceso programado y las pruebas. El comportamiento debe ser idéntico en cada caso.
- **Las reglas pertenecen al modelo.** El diseño guiado por el dominio (consulta [domain-driven design](https://en.wikipedia.org/wiki/Domain-driven_design)) pone los invariantes de negocio en las entidades y los agregados, donde se expresan en el lenguaje ubicuo y se prueban de forma aislada.
- **Alguien tiene que ser dueño de la transacción.** Una [transacción de base de datos](https://en.wikipedia.org/wiki/Database_transaction) tiene que empezar y terminar en algún sitio, y no debería hacerlo el agregado.
- **La seguridad y la auditoría son transversales.** Comprobar si quien llama puede realizar esta operación es una preocupación de la aplicación, normalmente no una regla del dominio.
- **La infraestructura debe seguir siendo reemplazable.** Los repositorios, los relojes y los publicadores de mensajes son puertos; algo tiene que recibir sus implementaciones y conectarlas al modelo.
- **Delgado es bueno, vacío es sospechoso.** Un coordinador que acumula lógica de negocio se convierte en un [Guion de transacción](../guion-de-transacción/), y un modelo sin comportamiento se convierte en un [Modelo de dominio anémico](../modelo-de-dominio-anémico/).

## Solución

Crea una capa de aplicación que se ubique entre los adaptadores y el modelo de dominio. Dale un método (o una clase manejadora) por caso de uso. Cada método sigue un ritmo reconocible:

1. Acepta una entrada simple, normalmente un comando o un [Objeto de transferencia de datos](../objeto-de-transferencia-de-datos/) con campos primitivos.
2. Comprueba que quien llama tenga permiso de hacer esto.
3. Obtiene los agregados que necesita de los repositorios (consulta [Repositorio](../repositorio/)), y cualquier dato externo que el dominio necesite mediante puertos.
4. Llama a métodos que revelan la intención en los agregados (o a un [Servicio de dominio](../servicio-de-dominio/) cuando una operación abarca varios objetos).
5. Guarda los agregados y registra los eventos de dominio que generaron (consulta [Evento de dominio](../evento-de-dominio/)), todo dentro de una transacción.
6. Devuelve un resultado pequeño, como un identificador o un modelo de lectura, nunca el agregado vivo.

Los participantes son:

- **Servicio de aplicación**: el coordinador. Sin estado aparte de sus colaboradores inyectados.
- **Objeto comando o de solicitud**: la entrada, con la forma del caso de uso y no de la base de datos.
- **Agregados y servicios de dominio**: donde se toma cada decisión de negocio.
- **Puertos**: interfaces para los repositorios, el control de transacciones, los relojes y las bandejas de salida, implementadas en la capa de infraestructura.
- **Adaptadores**: controladores, consumidores y pruebas que traducen su mundo a comandos y llaman al servicio.

La prueba para saber si una línea pertenece al servicio de aplicación es simple: ¿una persona experta en el dominio la reconocería como una regla de negocio? Si sí, empújala al modelo. Si trata de cargar, guardar, autorizar o traducir, se queda.

Vaughn Vernon también recomienda que cada método de un servicio de aplicación modifique un solo [Agregado](../agregado/) por transacción y use eventos de dominio para cualquier cosa que deba ocurrirles después a otros agregados. Eso mantiene cortas las transacciones y baja la contención.

## Estructura

```mermaid
flowchart LR
    HTTP[HTTP controller] --> AS
    Queue[Queue consumer] --> AS
    Test[Test] --> AS
    AS[Application service] -->|load and save| Repo[(Repository port)]
    AS -->|begin and commit| Tx[Transaction port]
    AS -->|tell| Agg[Aggregate]
    AS -->|append events| Outbox[Outbox port]
    Agg -->|raises| Events[Domain events]
```

Cada adaptador convierte su entrada en un comando y llama al mismo método del servicio de aplicación. El servicio abre una transacción, carga el agregado mediante un repositorio, le dice al agregado qué hacer, lo guarda y añade los eventos que generó el agregado a una bandeja de salida en la misma transacción. Las flechas apuntan hacia adentro: el modelo de dominio no sabe nada del servicio, y el servicio conoce la infraestructura solo mediante interfaces.

## Ejemplo

Un contexto de pedidos expone dos casos de uso: hacer un pedido y cancelar uno. Primero, un modelo de dominio abreviado. Fíjate en que las reglas de negocio (al menos una línea, cantidades enteras positivas, una sola moneda) viven aquí.

```typescript
// ---- Domain layer (abridged): business rules live here ----
export type Money = { amountCents: number; currency: "USD" | "EUR" };

export class DomainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DomainError";
  }
}

export interface OrderLine { sku: string; quantity: number; unitPrice: Money }

export type OrderEvent =
  | { type: "OrderPlaced"; orderId: string; customerId: string; totalCents: number; occurredAt: Date }
  | { type: "OrderCanceled"; orderId: string; reason: string; occurredAt: Date };

export class Order {
  private events: OrderEvent[] = [];

  private constructor(
    readonly id: string,
    readonly customerId: string,
    readonly lines: readonly OrderLine[],
    private status: "placed" | "canceled",
  ) {}

  static place(id: string, customerId: string, lines: OrderLine[], now: Date): Order {
    if (lines.length === 0) throw new DomainError("An order needs at least one line");
    if (lines.some((l) => !Number.isInteger(l.quantity) || l.quantity <= 0)) {
      throw new DomainError("Quantities must be positive whole numbers");
    }
    if (new Set(lines.map((l) => l.unitPrice.currency)).size > 1) {
      throw new DomainError("All lines must use one currency");
    }
    const order = new Order(id, customerId, lines, "placed");
    order.events.push({
      type: "OrderPlaced", orderId: id, customerId,
      totalCents: order.total().amountCents, occurredAt: now,
    });
    return order;
  }

  cancel(reason: string, now: Date): void {
    if (this.status === "canceled") return; // canceling twice is harmless
    this.status = "canceled";
    this.events.push({ type: "OrderCanceled", orderId: this.id, reason, occurredAt: now });
  }

  total(): Money {
    const amountCents = this.lines.reduce((sum, l) => sum + l.unitPrice.amountCents * l.quantity, 0);
    return { amountCents, currency: this.lines[0]!.unitPrice.currency };
  }

  pullEvents(): OrderEvent[] {
    const raised = this.events;
    this.events = [];
    return raised;
  }
}

// Ports, implemented in the infrastructure layer
export interface OrderRepository {
  nextId(): string;
  findById(id: string): Promise<Order | undefined>;
  save(order: Order): Promise<void>;
}
export interface PriceList { unitPrice(sku: string): Promise<Money | undefined> }
export interface Outbox { append(events: readonly OrderEvent[]): Promise<void> }
export interface TransactionRunner { inTransaction<T>(work: () => Promise<T>): Promise<T> }
export interface Clock { now(): Date }
```

Ahora el servicio de aplicación. Cada método es un guion corto: autorizar, reunir, ordenar, guardar, publicar. Ninguna línea en él calcula un total ni decide si un pedido es válido.

```typescript
// ---- Application layer: one method per use case ----
export interface PlaceOrderCommand { customerId: string; lines: { sku: string; quantity: number }[] }
export interface CancelOrderCommand { orderId: string; reason: string }
export interface Caller { userId: string; roles: readonly string[] }

export class ForbiddenError extends Error {}
export class NotFoundError extends Error {}
export class UnknownProductError extends Error {}

export class OrderingService {
  constructor(
    private readonly orders: OrderRepository,
    private readonly prices: PriceList,
    private readonly outbox: Outbox,
    private readonly tx: TransactionRunner,
    private readonly clock: Clock,
  ) {}

  async placeOrder(command: PlaceOrderCommand, caller: Caller): Promise<{ orderId: string; totalCents: number }> {
    if (caller.userId !== command.customerId) {
      throw new ForbiddenError("Customers can only place orders for themselves");
    }

    const lines: OrderLine[] = [];
    for (const { sku, quantity } of command.lines) {
      const unitPrice = await this.prices.unitPrice(sku);
      if (!unitPrice) throw new UnknownProductError(sku);
      lines.push({ sku, quantity, unitPrice });
    }

    return this.tx.inTransaction(async () => {
      const order = Order.place(this.orders.nextId(), command.customerId, lines, this.clock.now());
      await this.orders.save(order);
      await this.outbox.append(order.pullEvents());
      return { orderId: order.id, totalCents: order.total().amountCents };
    });
  }

  async cancelOrder(command: CancelOrderCommand, caller: Caller): Promise<void> {
    await this.tx.inTransaction(async () => {
      const order = await this.orders.findById(command.orderId);
      if (!order) throw new NotFoundError(command.orderId);
      const allowed = order.customerId === caller.userId || caller.roles.includes("support");
      if (!allowed) throw new ForbiddenError("Not allowed to cancel this order");

      order.cancel(command.reason, this.clock.now());
      await this.orders.save(order);
      await this.outbox.append(order.pullEvents());
    });
  }
}
```

Por último, dos adaptadores que controlan el mismo caso de uso: un manejador HTTP que mapea los errores a códigos de estado, y una prueba que conecta fakes en memoria.

```typescript
// ---- Adapter: HTTP (framework-neutral) ----
type HttpResponse = { status: number; body: unknown };

export async function postOrder(body: unknown, caller: Caller, service: OrderingService): Promise<HttpResponse> {
  const command = parsePlaceOrderCommand(body); // shape checks only, no business rules
  try {
    return { status: 201, body: await service.placeOrder(command, caller) };
  } catch (error) {
    if (error instanceof DomainError || error instanceof UnknownProductError) {
      return { status: 422, body: { error: error.message } };
    }
    if (error instanceof ForbiddenError) return { status: 403, body: { error: error.message } };
    throw error;
  }
}
declare function parsePlaceOrderCommand(body: unknown): PlaceOrderCommand;

// ---- Adapter: a test with in-memory fakes ----
class InMemoryOrders implements OrderRepository {
  readonly rows = new Map<string, Order>();
  private sequence = 0;
  nextId(): string { return `ord-${++this.sequence}`; }
  async findById(id: string) { return this.rows.get(id); }
  async save(order: Order) { this.rows.set(order.id, order); }
}

const published: OrderEvent[] = [];
const service = new OrderingService(
  new InMemoryOrders(),
  { unitPrice: async (sku) => (sku === "MUG-01" ? { amountCents: 1200, currency: "USD" } : undefined) },
  { append: async (events) => { published.push(...events); } },
  { inTransaction: (work) => work() },
  { now: () => new Date("2026-03-01T10:00:00Z") },
);

const result = await service.placeOrder(
  { customerId: "c-42", lines: [{ sku: "MUG-01", quantity: 2 }] },
  { userId: "c-42", roles: [] },
);
console.log(result, published.map((e) => e.type)); // { orderId: 'ord-1', totalCents: 2400 } [ 'OrderPlaced' ]
```

La prueba ejercita el caso de uso completo, incluidas la autorización y la publicación de eventos, en milisegundos. Un conjunto aparte de pruebas unitarias cubre `Order` directamente, y unas cuantas pruebas de integración comprueban el repositorio real y el ejecutor de transacciones.

## Cuándo usarlo

- Tu contexto delimitado tiene un modelo de dominio real (agregados con comportamiento) y necesitas un lugar limpio para coordinarlo.
- La misma operación se dispara desde más de un adaptador: una API, un consumidor de mensajes, un proceso por lotes, una herramienta de administración.
- Quieres que las transacciones, la autorización y la publicación de eventos se gestionen de forma consistente, en una capa que puedas leer de principio a fin.
- Estás usando la [Arquitectura hexagonal](../arquitectura-hexagonal/) o un estilo similar de puertos y adaptadores; los servicios de aplicación son la implementación natural de los puertos de entrada.
- Quieres pruebas rápidas de casos de uso completos con infraestructura falsa.

## Cuándo no usarlo

- Para pantallas simples de crear, leer, actualizar y borrar sobre una tabla, donde no hay lógica de dominio significativa. Un controlador delgado sobre una capa de acceso a datos es honesto y más barato.
- Cuando la lógica es mayormente procedimental y elegiste deliberadamente un [Guion de transacción](../guion-de-transacción/). Envolver los guiones en «servicios de aplicación» añade nombres sin añadir estructura.
- Para consultas puras. Las solicitudes del lado de lectura pueden saltarse el modelo de dominio e ir directo a un servicio de consultas o a un modelo de lectura, sobre todo bajo la [Segregación de responsabilidades de comandos y consultas](../segregación-de-responsabilidades-de-comandos-y-consultas/).
- Como hogar para las reglas de negocio que no encajan bien en una entidad. Esas pertenecen a un [Servicio de dominio](../servicio-de-dominio/), no al coordinador.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Un lugar explícito por caso de uso, fácil de encontrar y de leer | Otra capa y otro conjunto de tipos que mantener |
| El modelo de dominio queda libre de transacciones, seguridad e infraestructura | Es fácil dejar que se filtre lógica de negocio, produciendo un modelo anémico |
| Cada adaptador obtiene un comportamiento idéntico | El mapeo entre comandos, agregados y resultados puede sentirse repetitivo |
| Los casos de uso completos pueden probarse con fakes en memoria | Las fronteras de transacción elegidas por método pueden ser demasiado gruesas o demasiado finas |
| Lugar natural para la autorización, la auditoría y las métricas | Los contextos grandes pueden terminar con clases de servicio desparramadas |

La tensión central está entre coordinar y decidir. El servicio de aplicación necesita suficiente conocimiento para secuenciar un caso de uso, y ese conocimiento tienta a añadir «solo una» condicional que en realidad es una regla de negocio. Cada atajo así es pequeño, pero juntos vacían el modelo de dominio hasta que los servicios son guiones de transacción con ceremonia extra. Resístelo preguntando si una persona experta en el dominio reconocería la regla, y manteniendo los métodos del servicio lo bastante cortos para que un `if` añadido destaque en la revisión.

## Notas de implementación

- **Servicio de aplicación frente a servicio de dominio.** Un [Servicio de dominio](../servicio-de-dominio/) expresa una operación de negocio en el lenguaje ubicuo (por ejemplo, «transferir fondos entre cuentas») y es parte del modelo. Un servicio de aplicación expresa un caso de uso y no tiene un vocabulario de negocio propio más allá de los pasos. Si pudieras explicarle el método a una persona experta en el dominio sin mencionar repositorios ni transacciones, probablemente es un servicio de dominio.
- **Servicio de aplicación frente a Capa de servicio.** La [Capa de servicio](../capa-de-servicio/) de Martin Fowler en *Patterns of Enterprise Application Architecture* es la idea más amplia: una capa que define la frontera de una aplicación y su conjunto de operaciones. Fowler describe un rango que va desde una «fachada de dominio» delgada sobre un modelo rico hasta un estilo de «guion de operación» que contiene lógica. El servicio de aplicación de DDD es el extremo delgado de ese rango.
- **Devuelve resultados pequeños.** Devuelve identificadores, valores de estado o modelos de lectura hechos a propósito. Devolver el agregado invita a quienes llaman a modificarlo fuera de la transacción.
- **Mantén las transacciones en un solo lugar.** O el servicio de aplicación controla la transacción directamente, o la delega a una [Unidad de trabajo](../unidad-de-trabajo/) o a un decorador. No dejes que los repositorios hagan commit por su cuenta.
- **Publica los eventos de forma fiable.** Escribir los eventos en una bandeja de salida en la misma transacción que el agregado (consulta [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/)) evita el error clásico donde se envía un mensaje por un cambio que se revirtió.
- **Comandos como objetos.** Muchos equipos modelan cada caso de uso como un tipo de comando más una clase manejadora. Esto facilita añadir comportamiento transversal (registro, reintentos, validación) con decoradores o un [Mediador](../mediador/), a costa de más archivos.
- **División de la validación.** Comprueba la forma de la entrada (tipos, campos obligatorios, longitudes de cadenas) en el adaptador o en el objeto comando. Comprueba la validez de negocio en el modelo. El servicio de aplicación no debería hacer ninguna de las dos más allá de lo que necesita para cargar datos.
- **Idempotencia.** Los casos de uso disparados por mensajes pueden ejecutarse dos veces. Acepta una clave de idempotencia o un identificador generado por el cliente en el comando y deja que el servicio detecte los duplicados.

## Usos conocidos

- El código de ejemplo de Vaughn Vernon para *Implementing Domain-Driven Design* (el repositorio IDDD_Samples) organiza cada contexto delimitado con un paquete `application` de servicios de aplicación frente al modelo de dominio.
- La aplicación de referencia eShopOnContainers de Microsoft implementa la capa de aplicación del microservicio de pedidos como manejadores de comandos despachados mediante MediatR, como se describe en la guía de arquitectura de microservicios .NET.
- *Architecture Patterns with Python* (Percival y Gregory) construye su sistema de ejemplo alrededor de una capa de servicio de funciones de casos de uso que después se convierten en manejadores de mensajes.

## Patrones relacionados

- [Servicio de dominio](../servicio-de-dominio/): contiene las operaciones de negocio que abarcan entidades; el servicio de aplicación lo llama.
- [Capa de servicio](../capa-de-servicio/): el patrón más general de Fowler, del cual el servicio de aplicación es una forma delgada con sabor a DDD.
- [Agregado](../agregado/): la unidad que un servicio de aplicación carga, cambia y guarda, idealmente uno por transacción.
- [Repositorio](../repositorio/): cómo el servicio de aplicación obtiene y guarda los agregados.
- [Unidad de trabajo](../unidad-de-trabajo/): una forma común de implementar la transacción que controla el servicio.
- [Evento de dominio](../evento-de-dominio/): generado por los agregados y publicado por el servicio de aplicación después de guardar el cambio.
- [Arquitectura hexagonal](../arquitectura-hexagonal/): los servicios de aplicación implementan los puertos de entrada del hexágono.
- [Objeto de transferencia de datos](../objeto-de-transferencia-de-datos/): la forma de los comandos y los resultados que cruzan la frontera de la aplicación.

## Referencias y lecturas adicionales

- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013, capítulo 14, «Application». <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. Introduce la capa de aplicación en la discusión de la arquitectura en capas. <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, «Service Layer». <https://martinfowler.com/eaaCatalog/serviceLayer.html>
- Robert C. Martin, *Clean Architecture: A Craftsman's Guide to Software Structure and Design*, Prentice Hall, 2017. <https://www.informit.com/store/clean-architecture-a-craftsmans-guide-to-software-structure-9780134494166>
- Harry Percival y Bob Gregory, *Architecture Patterns with Python*, O'Reilly, 2020, capítulo 4, «Our First Use Case: Flask API and Service Layer». <https://www.cosmicpython.com/book/chapter_04_service_layer.html>
- Microsoft, «Designing the microservice application layer and Web API», .NET Microservices: Architecture for Containerized .NET Applications. <https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/microservice-application-layer-web-api-design>
- Martin Fowler, «AnemicDomainModel», martinfowler.com, 2003. <https://martinfowler.com/bliki/AnemicDomainModel.html>
- Vaughn Vernon, IDDD_Samples, GitHub. <https://github.com/VaughnVernon/IDDD_Samples>
