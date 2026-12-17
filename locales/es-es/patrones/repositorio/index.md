---
title: Repositorio
slug: repositorio
category: enterprise-application
kind: pattern
summary: Dale al dominio una interfaz parecida a una colección para encontrar y guardar agregados, y oculta detrás de ella el código de mapeo y de consultas.
aliases:
  - Repository
tags:
  - persistence
  - domain-driven-design
  - object-relational-mapping
  - testing
related:
  - mapeador-de-datos
  - objeto-de-consulta
  - unidad-de-trabajo
  - agregado
  - especificación
  - pasarela-de-datos-de-tabla
  - capa-de-servicio
  - mapa-de-identidad
---
# Repositorio

## Resumen

Un repositorio se ubica entre el modelo de dominio y la capa de mapeo de datos y presenta los objetos guardados como si fueran una colección en memoria. El código de dominio y de aplicación le pide agregar, encontrar y quitar objetos de dominio completos en el lenguaje del dominio («pedidos en espera de envío»), y el repositorio se encarga de las consultas, el mapeo y el almacenamiento detrás de una interfaz de la que es dueño el dominio. En el [diseño guiado por el dominio](https://en.wikipedia.org/wiki/Domain-driven_design), hay un repositorio por cada raíz de agregado.

## Intención

Desacoplar el modelo de dominio de la tecnología de persistencia dándole una interfaz con forma de colección de objetos de dominio, para que el código de negocio exprese lo que necesita y nunca cómo se obtiene o se guarda.

## Problema

Piensa en un servicio de preparación de pedidos. El caso de uso `ShipOrder` carga un pedido, verifica que esté pagado, lo marca como enviado con un número de seguimiento y lo guarda. Un segundo caso de uso cancela los pedidos impagados que se han quedado antiguos. Un tercero muestra el historial de pedidos de un cliente.

En la primera versión, cada caso de uso habla directamente con la base de datos. `ShipOrder` ejecuta `SELECT * FROM orders WHERE id = $1`, luego una segunda consulta para `order_lines`, luego construye un objeto `Order` campo por campo y, al final, ejecuta dos sentencias `UPDATE`. El trabajo de cancelación hace la misma carga con otra cláusula `WHERE` y copia la construcción campo por campo, pero olvida las líneas. La pantalla de historial lo hace de una tercera forma.

Entonces aparecen tres problemas. Las reglas de negocio de `ShipOrder` están enterradas en SQL y en la manipulación de filas, así que quien revisa no puede verlas de un vistazo. Probar la regla «no puedes enviar un pedido sin pagar» requiere una base de datos, lo que hace la prueba lenta y engorrosa. Y cuando el equipo agrega una tabla de descuentos que un pedido necesita para estar completo, hay tres lugares que corregir, y uno se va a quedar sin corregir. Lo que los casos de uso realmente quieren es «dame el pedido 42», «dame los pedidos sin pagar desde el lunes» y «guarda este pedido», en su propio vocabulario, con los detalles del cómo en un solo lugar.

## Contexto y fuerzas

- **El código de dominio debería expresar la intención de negocio.** Los detalles de persistencia ocultan las reglas que importan.
- **Cargar un agregado correctamente es sutil.** Un pedido sin sus líneas, o con líneas desactualizadas, es un objeto roto. Esa lógica pertenece a un solo lugar.
- **Las pruebas no deberían necesitar una base de datos para las reglas de negocio.** Un almacén falso permite que las pruebas de reglas se ejecuten en milisegundos.
- **La lógica de consultas tiende a duplicarse.** Cláusulas `WHERE` parecidas aparecen en muchos casos de uso a menos que tengan un hogar.
- **La abstracción puede ocultar el coste.** Una interfaz parecida a una colección invita a llamadas dentro de bucles que van cada una a la base de datos.
- **La tecnología de persistencia cambia.** Los ORMs, las bases de datos y las estrategias de caché cambian a lo largo de la vida de un sistema con más frecuencia que sus reglas de negocio.

## Solución

Define, en la capa de dominio, una interfaz que parezca una colección de un tipo de objeto de dominio: agregar un objeto, obtener uno por identidad, encontrar los que cumplen ciertos criterios y quitar uno. Los métodos hablan en términos del dominio y devuelven objetos de dominio completos, nunca filas. Implementa esa interfaz en la capa de infraestructura usando el mecanismo de persistencia que tengas: un [Mapeador de datos](../mapeador-de-datos/), un ORM, un almacén de documentos o una API remota.

Siguiendo el diseño guiado por el dominio, crea un repositorio solo para cada raíz de agregado (el punto de entrada de un grupo de objetos que cambian juntos, como un pedido y sus líneas). El código llega a los objetos internos a través de la raíz, nunca a través de un repositorio aparte, lo que mantiene consistente cada [Agregado](../agregado/).

Hay dos variantes, y Vaughn Vernon las nombra bien:

- **Orientado a colecciones**: el repositorio imita un conjunto. Agregas (`add`) los objetos nuevos una sola vez; los cambios a los objetos ya recuperados se rastrean y se escriben automáticamente, normalmente mediante una [Unidad de trabajo](../unidad-de-trabajo/).
- **Orientado a la persistencia**: guardas (`save`) explícitamente un objeto después de cambiarlo. Es más simple de implementar sin un ORM que rastree los cambios, y es lo que hace el ejemplo de abajo.

Los participantes son:

- **Interfaz del repositorio**: propiedad del dominio, redactada en el lenguaje del dominio, una por raíz de agregado.
- **Implementación del repositorio**: en la infraestructura, usa mapeadores, objetos de consulta o un ORM para cumplir la interfaz.
- **Raíz de agregado**: el objeto de dominio que el repositorio guarda y devuelve, siempre completo.
- **Criterios**: métodos buscadores con nombre, un [Objeto de consulta](../objeto-de-consulta/) o una [Especificación](../especificación/) que describe qué objetos devolver.
- **Cliente**: normalmente un servicio de aplicación en una [Capa de servicio](../capa-de-servicio/), que coordina un caso de uso usando uno o más repositorios.

## Estructura

```mermaid
classDiagram
    direction LR
    class ShipOrderService {
        +ship(orderId, trackingNumber)
    }
    class OrderRepository {
        <<interface>>
        +nextId() OrderId
        +findById(id) Order
        +findUnpaidSince(cutoff) Order[]
        +save(order)
    }
    class PostgresOrderRepository {
        -db: Sql
    }
    class InMemoryOrderRepository {
        -orders: Map
    }
    class Order {
        +ship(trackingNumber)
        +cancel(reason)
    }
    ShipOrderService --> OrderRepository
    OrderRepository <|.. PostgresOrderRepository
    OrderRepository <|.. InMemoryOrderRepository
    OrderRepository ..> Order : stores and returns
```

El servicio de aplicación depende solo de la interfaz `OrderRepository`, que vive junto a `Order` en el dominio. En producción, un `PostgresOrderRepository` carga y guarda los pedidos con sus líneas. En las pruebas, un `InMemoryOrderRepository` guarda los pedidos en un `Map`. Ni el servicio ni `Order` pueden saber cuál tienen, y ese es justamente el punto. Es el [Principio de inversión de dependencias](../principio-de-inversión-de-dependencias/) en la frontera de la persistencia.

## Ejemplo

La capa de dominio contiene el agregado y la interfaz del repositorio:

```typescript
// domain/order.ts
export type OrderStatus = "pending_payment" | "paid" | "shipped" | "cancelled";

export interface OrderLine {
  sku: string;
  quantity: number;
  unitPriceCents: number;
}

export class Order {
  constructor(
    readonly id: string,
    readonly customerId: string,
    readonly lines: readonly OrderLine[],
    private _status: OrderStatus,
    readonly placedAt: Date,
    private _trackingNumber: string | null = null,
    readonly version = 0,
  ) {}

  get status(): OrderStatus { return this._status; }
  get trackingNumber(): string | null { return this._trackingNumber; }
  get totalCents(): number {
    return this.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }

  markPaid(): void {
    if (this._status !== "pending_payment") throw new Error(`Order ${this.id} is ${this._status}`);
    this._status = "paid";
  }

  ship(trackingNumber: string): void {
    if (this._status !== "paid") throw new Error(`Order ${this.id} cannot ship while ${this._status}`);
    this._status = "shipped";
    this._trackingNumber = trackingNumber;
  }

  cancel(): void {
    if (this._status === "shipped") throw new Error(`Order ${this.id} has already shipped`);
    this._status = "cancelled";
  }
}

export class ConcurrentModificationError extends Error {}

// domain/order-repository.ts
export interface OrderRepository {
  nextId(): string;
  findById(id: string): Promise<Order | undefined>;
  findByCustomer(customerId: string): Promise<Order[]>;
  findUnpaidSince(cutoff: Date): Promise<Order[]>;
  save(order: Order): Promise<void>;
}
```

El servicio de aplicación es pura coordinación de negocio. No puede saber si los pedidos viven en PostgreSQL o en un `Map`:

```typescript
// application/fulfillment.ts
export class FulfillmentService {
  constructor(private readonly orders: OrderRepository) {}

  async ship(orderId: string, trackingNumber: string): Promise<void> {
    const order = await this.orders.findById(orderId);
    if (!order) throw new Error(`Order ${orderId} not found`);
    order.ship(trackingNumber);
    await this.orders.save(order);
  }

  async cancelStaleOrders(now: Date): Promise<number> {
    const cutoff = new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000);
    const stale = await this.orders.findUnpaidSince(cutoff);
    for (const order of stale) {
      order.cancel();
      await this.orders.save(order);
    }
    return stale.length;
  }
}
```

La implementación de producción carga el agregado completo (pedido más líneas) y lo guarda en una sola transacción con una verificación optimista de versión, para que dos actualizaciones concurrentes no puedan sobrescribirse en silencio:

```typescript
// infrastructure/postgres-order-repository.ts
export interface Sql {
  query<Row>(text: string, params?: readonly unknown[]): Promise<Row[]>;
  transaction<T>(work: (tx: Sql) => Promise<T>): Promise<T>;
}

interface OrderRow {
  id: string;
  customer_id: string;
  status: OrderStatus;
  placed_at: Date;
  tracking_number: string | null;
  version: number;
}
interface LineRow {
  order_id: string;
  sku: string;
  quantity: number;
  unit_price_cents: number;
}

export class PostgresOrderRepository implements OrderRepository {
  constructor(private readonly db: Sql) {}

  nextId(): string {
    return crypto.randomUUID();
  }

  async findById(id: string): Promise<Order | undefined> {
    const [order] = await this.loadWhere("id = $1", [id]);
    return order;
  }

  findByCustomer(customerId: string): Promise<Order[]> {
    return this.loadWhere("customer_id = $1 ORDER BY placed_at DESC", [customerId]);
  }

  findUnpaidSince(cutoff: Date): Promise<Order[]> {
    return this.loadWhere("status = 'pending_payment' AND placed_at < $1", [cutoff]);
  }

  async save(order: Order): Promise<void> {
    await this.db.transaction(async (tx) => {
      const updated = await tx.query<{ id: string }>(
        `INSERT INTO orders (id, customer_id, status, placed_at, tracking_number, version)
         VALUES ($1, $2, $3, $4, $5, $6 + 1)
         ON CONFLICT (id) DO UPDATE
           SET status = EXCLUDED.status, tracking_number = EXCLUDED.tracking_number,
               version = orders.version + 1
           WHERE orders.version = $6
         RETURNING id`,
        [order.id, order.customerId, order.status, order.placedAt, order.trackingNumber, order.version],
      );
      if (updated.length === 0) {
        throw new ConcurrentModificationError(`Order ${order.id} was changed by someone else`);
      }
      await tx.query("DELETE FROM order_lines WHERE order_id = $1", [order.id]);
      for (const line of order.lines) {
        await tx.query(
          "INSERT INTO order_lines (order_id, sku, quantity, unit_price_cents) VALUES ($1, $2, $3, $4)",
          [order.id, line.sku, line.quantity, line.unitPriceCents],
        );
      }
    });
  }

  // Two queries per call, regardless of how many orders match: no N+1.
  private async loadWhere(condition: string, params: unknown[]): Promise<Order[]> {
    const orderRows = await this.db.query<OrderRow>(`SELECT * FROM orders WHERE ${condition}`, params);
    if (orderRows.length === 0) return [];
    const lineRows = await this.db.query<LineRow>(
      "SELECT * FROM order_lines WHERE order_id = ANY($1)",
      [orderRows.map((r) => r.id)],
    );
    const linesByOrder = Map.groupBy(lineRows, (l) => l.order_id);
    return orderRows.map(
      (r) =>
        new Order(
          r.id,
          r.customer_id,
          (linesByOrder.get(r.id) ?? []).map((l) => ({
            sku: l.sku,
            quantity: l.quantity,
            unitPriceCents: l.unit_price_cents,
          })),
          r.status,
          r.placed_at,
          r.tracking_number,
          r.version,
        ),
    );
  }
}
```

Las cadenas `condition` son constantes privadas dentro del repositorio, nunca entrada de quien llama. El objeto `Order` conserva la versión con la que se cargó; el repositorio incrementa la versión guardada en cada guardado, así que el siguiente guardado de una copia desactualizada falla. Quien llama y quiere guardar dos veces vuelve a cargar primero.

Para las pruebas, una implementación en memoria respeta la misma interfaz. Devuelve copias para que las pruebas se comporten como la base de datos real, donde cambiar un objeto cargado no hace nada hasta `save`:

```typescript
// test/in-memory-order-repository.ts
export class InMemoryOrderRepository implements OrderRepository {
  private readonly orders = new Map<string, Order>();
  private seq = 0;

  nextId(): string { return `order-${++this.seq}`; }
  async findById(id: string) { const o = this.orders.get(id); return o && clone(o); }
  async findByCustomer(customerId: string) {
    return [...this.orders.values()].filter((o) => o.customerId === customerId).map(clone);
  }
  async findUnpaidSince(cutoff: Date) {
    return [...this.orders.values()]
      .filter((o) => o.status === "pending_payment" && o.placedAt < cutoff)
      .map(clone);
  }
  async save(order: Order) { this.orders.set(order.id, clone(order)); }
}

const clone = (o: Order) =>
  new Order(o.id, o.customerId, o.lines.map((l) => ({ ...l })), o.status, o.placedAt, o.trackingNumber, o.version);

// A fast rule test, no database:
const repo = new InMemoryOrderRepository();
const order = new Order(repo.nextId(), "cust-7", [{ sku: "MUG-BLUE-12", quantity: 2, unitPriceCents: 1_800 }],
  "pending_payment", new Date("2026-03-01"));
await repo.save(order);

const fulfillment = new FulfillmentService(repo);
await fulfillment.ship(order.id, "1Z999").catch((e: Error) => console.log(e.message));
// "Order order-1 cannot ship while pending_payment"
console.log(await fulfillment.cancelStaleOrders(new Date("2026-03-10"))); // 1
```

La versión en memoria no verifica versiones; conserva un pequeño conjunto de pruebas de integración que ejecute los mismos escenarios contra `PostgresOrderRepository` y una base de datos real.

## Cuándo usarlo

- Tienes un [Modelo de dominio](../modelo-de-dominio/) rico con agregados cuyas reglas de carga y guardado deberían vivir en un solo lugar.
- La lógica de negocio debería poder probarse sin una base de datos, mediante una implementación en memoria de la misma interfaz.
- La lógica de consultas de un agregado se repite entre casos de uso y necesita un hogar único y con nombre.
- Quieres que el dominio sea dueño de la interfaz de persistencia para que la infraestructura pueda cambiar (actualización del ORM, base de datos nueva, caché agregada) sin tocar el código de negocio.
- Varios mecanismos de almacenamiento sirven a los mismos objetos, como una base de datos principal con una caché o un servicio remoto, y a quienes llaman no debería importarles cuál responde.

## Cuándo no usarlo

- La aplicación es sobre todo CRUD (crear, leer, actualizar, eliminar) sobre tablas con poca lógica de dominio. Una [Pasarela de datos de tabla](../pasarela-de-datos-de-tabla/) o un [Registro activo](../registro-activo/) es más simple, y un repositorio agrega una capa sin nada que ocultar.
- La sesión o el contexto de tu ORM ya es un repositorio y una unidad de trabajo, y envolverlo en un `Repository<T>` genérico y delgado con `getAll` y `update` solo oculta funciones útiles. Envuélvelo solo cuando ganes una interfaz con forma de dominio.
- Las pantallas con mucha lectura necesitan proyecciones, joins y agregaciones flexibles sobre muchas tablas. Consúltalas mediante un modelo de lectura dedicado o SQL simple, en el espíritu de la [Segregación de responsabilidades de comandos y consultas](../segregación-de-responsabilidades-de-comandos-y-consultas/), en lugar de cargar agregados completos.
- Necesitas operaciones masivas («cambiar el precio de 2 millones de productos»). Cargar agregados uno por uno mediante una interfaz de colección es la herramienta equivocada; escribe una sentencia basada en conjuntos.
- No hay una frontera de agregado. Los repositorios para cada tabla, incluidas las entidades hijas, socavan la consistencia que se supone que protegen.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| El código de dominio expresa la intención; los detalles de persistencia viven en un solo lugar | Otra capa e interfaz que escribir y mantener |
| Las reglas de negocio se pueden probar con una implementación en memoria | Los falsos en memoria pueden divergir del comportamiento de la base de datos (transacciones, versiones, orden) |
| Las reglas de carga y guardado de los agregados están centralizadas y son consistentes | Una interfaz parecida a una colección oculta el coste e invita a consultas N+1 |
| La tecnología de persistencia puede cambiar detrás de una interfaz estable | Cargar agregados completos es un desperdicio para pantallas de solo lectura que necesitan unos cuantos campos |
| La lógica de consultas obtiene métodos con nombre y reutilizables en el lenguaje del dominio | Los métodos buscadores se multiplican a menos que introduzcas objetos de consulta o especificaciones |
| El dominio es dueño de la interfaz, lo que impone una dirección de dependencias limpia | Los repositorios genéricos sobre ORMs a menudo agregan ceremonia con poca ganancia |

La tensión central está entre un modelo de dominio limpio y el aprovechamiento completo de la base de datos. Un repositorio permite que el código de negocio finja que los agregados viven en memoria, lo que hace que las reglas sean fáciles de leer y probar. Sin embargo, la base de datos no desaparece, y fingir que sí puede producir código lento, sobre todo en las lecturas. Usa repositorios para el lado de escritura de un dominio rico, donde cargar un agregado completo y consistente es exactamente lo que necesitas, y deja que las pantallas con mucha lectura los eviten con consultas hechas a la medida de la pantalla.

## Notas de implementación

- **Un repositorio por raíz de agregado.** A las líneas de pedido se llega a través del pedido, no mediante un `OrderLineRepository`.
- **Nombra los buscadores en el lenguaje del dominio.** `findUnpaidSince(cutoff)` es mejor que `findByStatusAndPlacedAtLessThan`. Cuando los buscadores se multipliquen, acepta un [Objeto de consulta](../objeto-de-consulta/) o una [Especificación](../especificación/) en un solo método `matching`.
- **Devuelve agregados completos.** Carga los objetos hijos de forma anticipada en una cantidad fija de consultas, como hace `loadWhere`, o usa [Carga diferida](../carga-diferida/) a propósito y con sus costes en mente.
- **Decide entre orientado a colecciones u orientado a la persistencia.** Con un ORM que rastrea cambios, los repositorios orientados a colecciones más una [Unidad de trabajo](../unidad-de-trabajo/) resultan naturales. Sin uno, un `save` explícito es más simple y más honesto.
- **Gestiona la concurrencia.** Usa una verificación optimista de versión, como arriba, u otra estrategia de bloqueo para que dos personas usuarias que editan el mismo agregado no pierdan los cambios de la otra.
- **Mantén las transacciones en el servicio de aplicación cuando un caso de uso abarca varios agregados.** El repositorio guarda un agregado; el servicio decide la frontera de la transacción. Prefiere un cambio de agregado por transacción cuando puedas.
- **Usa un [Mapa de identidad](../mapa-de-identidad/) si los objetos se cargan repetidamente en una solicitud**, para que la misma fila produzca el mismo objeto.
- **Evita filtrar el ORM.** Devolver `IQueryable` o un constructor de consultas del ORM desde un repositorio vuelve a poner la persistencia en manos del dominio.
- **Ejecuta pruebas de contrato contra cada implementación.** El mismo conjunto de pruebas, parametrizado por repositorio, detecta la divergencia entre el falso en memoria y el almacén real.

## Usos conocidos

- Spring Data genera implementaciones de repositorios a partir de interfaces como `CrudRepository` y admite métodos de consulta derivados, Query by Example y especificaciones.
- La guía de arquitectura de microservicios de .NET de Microsoft (eShopOnContainers) usa un repositorio por agregado sobre Entity Framework Core, combinado con una unidad de trabajo.
- Doctrine ORM para PHP ofrece repositorios de entidades como la forma estándar de encontrar entidades.
- TypeORM expone un `Repository` por entidad, y muchas aplicaciones de Node.js lo envuelven en repositorios específicos del dominio.

## Patrones relacionados

- [Mapeador de datos](../mapeador-de-datos/): la capa en la que normalmente delega un repositorio; el mapeador mueve los datos, el repositorio le presenta una colección al dominio.
- [Objeto de consulta](../objeto-de-consulta/): una forma de pasarle criterios a un repositorio en lugar de agregar un buscador por cada pregunta.
- [Especificación](../especificación/): reglas de negocio como objetos que un repositorio puede aceptar como criterios de selección.
- [Unidad de trabajo](../unidad-de-trabajo/): rastrea los cambios a los objetos recuperados de los repositorios y los confirma juntos.
- [Agregado](../agregado/): la frontera de consistencia que decide qué objetos reciben un repositorio.
- [Pasarela de datos de tabla](../pasarela-de-datos-de-tabla/): un objeto de acceso a datos con forma de tabla que devuelve filas; un repositorio devuelve objetos de dominio y habla el lenguaje del dominio.
- [Capa de servicio](../capa-de-servicio/): el cliente habitual de los repositorios, que coordina los casos de uso y las transacciones.
- [Mapa de identidad](../mapa-de-identidad/): asegura que cada registro se cargue en un solo objeto por sesión, y a menudo se usa dentro de los repositorios.

## Referencias y lecturas adicionales

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. La entrada original del catálogo, con Edward Hieatt y Rob Mee. <https://martinfowler.com/books/eaa.html>
- Martin Fowler, «Repository», Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/repository.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. El capítulo 6 presenta los repositorios junto con los agregados y las fábricas. <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013. El capítulo 12 contrasta los repositorios orientados a colecciones y los orientados a la persistencia. <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Jimmy Nilsson, *Applying Domain-Driven Design and Patterns: With Examples in C# and .NET*, Addison-Wesley, 2006.
- Microsoft, «Designing the infrastructure persistence layer», .NET Microservices: Architecture for Containerized .NET Applications. <https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/infrastructure-persistence-layer-design>
- Referencia de Spring Data Commons, «Core concepts» de los repositorios. <https://docs.spring.io/spring-data/commons/reference/repositories/core-concepts.html>
- Martin Fowler, «DDD_Aggregate», bliki de martinfowler.com. <https://martinfowler.com/bliki/DDD_Aggregate.html>
