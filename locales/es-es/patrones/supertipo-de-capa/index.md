---
title: Supertipo de capa
slug: supertipo-de-capa
category: enterprise-application
kind: pattern
summary: Dale a cada clase de una capa un tipo base común que contenga el comportamiento que todas comparten, como la identidad, el versionado o la recolección de eventos.
aliases:
  - Clase base de capa
  - Layer Supertype
  - Layer Base Class
tags:
  - poeaa
  - inheritance
  - domain-model
  - reuse
related:
  - modelo-de-dominio
  - mapeador-de-datos
  - campo-de-identidad
  - registro-activo
  - extraer-superclase
  - método-plantilla
  - composición-sobre-herencia
  - arquitectura-en-capas
---
# Supertipo de capa

## Resumen

Un supertipo de capa es una clase abstracta que extiende cada clase de una capa, para que el comportamiento que necesita toda la capa se escriba una sola vez. Todos los objetos de dominio podrían heredar la identidad y la igualdad de una base `Entity`; todos los mapeadores de datos podrían heredar el flujo de carga y guardado de un `AbstractMapper`. El patrón es pequeño y casi obvio, y justamente por eso vale la pena nombrarlo: marca un uso deliberado y acotado de la herencia en lugar de uno accidental.

## También conocido como

Clase base de capa (Layer Base Class). Martin Fowler también usa la palabra «seedwork» para el pequeño conjunto de clases base e interfaces que un equipo copia de proyecto en proyecto, y un supertipo de capa suele ser su corazón.

## Intención

Eliminar la duplicación que comparten todos los tipos de una capa moviéndola a un solo supertipo, y darle al resto del sistema un solo tipo en el que pueda apoyarse cuando trata con «cualquier objeto de dominio» o «cualquier mapeador».

## Problema

Imagina la capa de dominio de un sistema de pedidos construido con un [Modelo de dominio](../modelo-de-dominio/) y el patrón [Mapeador de datos](../mapeador-de-datos/). Hay una docena de clases de entidad: `Order`, `Customer`, `Product`, `Shipment`, `Invoice`, etcétera. Cada una necesita las mismas pocas cosas:

- Un identificador, asignado al crearla y que nunca cambia después (un [Campo de identidad](../campo-de-identidad/)).
- Igualdad basada en ese identificador, para que dos objetos cargados de la misma fila se comparen como iguales.
- Un número de versión para el bloqueo optimista, que el código de persistencia incrementa después de cada escritura exitosa.
- Una lista de eventos de dominio generados durante una operación de negocio, que se vacía después de que se confirma la transacción.

Las primeras dos entidades implementan esto a mano. La tercera copia de la primera. Para la décima, hay tres métodos `equals` ligeramente distintos (uno compara `constructor.name`, otro se olvida por completo de comparar los tipos), dos entidades que nunca limpian sus listas de eventos y un campo de versión llamado `version` en algunas clases y `rowVersion` en otras.

La capa de mapeadores tiene la misma enfermedad. Cada mapeador monta un `INSERT` o un `UPDATE`, verifica la versión, la incrementa y publica los eventos. Cada uno lo hace en un orden ligeramente distinto, y uno de ellos publica los eventos antes de que la escritura tenga éxito.

Nada de esto es difícil. Simplemente se repite, y el código repetido diverge. Además, no tienes ningún tipo que signifique «una entidad», así que la infraestructura genérica (una unidad de trabajo, un registro de auditoría, una caché) tiene que aceptar `unknown` y esperar lo mejor.

## Contexto y fuerzas

- **Cada tipo de la capa comparte de verdad cierto comportamiento.** La identidad, el versionado, las marcas de tiempo de auditoría y la recolección de eventos son los sospechosos de siempre.
- **La duplicación diverge.** Diez copias de un método de igualdad se convierten en diez métodos de igualdad sutilmente distintos.
- **La infraestructura quiere un tipo común.** Una [Unidad de trabajo](../unidad-de-trabajo/) o un mapeador genérico es mucho más simple cuando puede decir `T extends Entity`.
- **La herencia es un acoplamiento fuerte.** Cada subclase depende de cada detalle de su padre, y un cambio en la base toca toda la capa.
- **La herencia simple es escasa.** En TypeScript, Java y C#, una clase solo puede extender un padre, así que gastar ese lugar en una base de capa descarta otras jerarquías.
- **Las clases base atraen desorden.** En cuanto existe un padre compartido, es tentador meterle cualquier cosa que necesiten dos subclases.

## Solución

Crea una clase abstracta por capa y haz que cada clase de esa capa la extienda. Pon en ella solo lo que es cierto para cada miembro de la capa, y mantenla pequeña. La descripción del propio Fowler en *Patterns of Enterprise Application Architecture* (PoEAA) es breve: cuando todos los objetos de una capa tienen métodos que no quieres duplicar, mueve ese comportamiento a un supertipo común.

Los participantes son:

- **Supertipo de capa**: la clase base abstracta, como `Entity` para la capa de dominio o `Mapper` para la capa de fuente de datos. Contiene el estado y el comportamiento compartidos y a menudo define ganchos abstractos o protegidos para las subclases.
- **Miembros de la capa**: las clases concretas de la capa, como `Order` u `OrderMapper`. Heredan el comportamiento compartido y agregan el suyo.
- **Clientes e infraestructura**: el código que trata con los miembros mediante el supertipo, por ejemplo, una base de mapeador que acepta cualquier `Entity`.

Una capa puede tener más de un supertipo cuando tiene más de un tipo de objeto. Una capa de dominio a menudo tiene una base `Entity` y una base aparte para los objetos de valor ([Objeto de valor](../objeto-de-valor/)), porque los dos tipos tienen reglas de igualdad opuestas. Lo que el patrón desalienta es una clase base universal para todas las capas: un `BaseObject` que extiendan los objetos de dominio, los controladores y los mapeadores no tiene nada significativo en común que contener.

El supertipo de capa es un uso estrecho e intencional de la [herencia](https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming)). A menudo se combina con el [Método plantilla](../método-plantilla/): el supertipo implementa el flujo fijo y llama a pasos abstractos que llena cada subclase, como hace el mapeador del ejemplo de abajo.

## Estructura

```mermaid
classDiagram
    class Entity~TId~ {
        <<abstract>>
        +id: TId
        +version: number
        +equals(other) boolean
        #record(event)
        +pullEvents() DomainEvent[]
    }
    class Order
    class Customer
    class Mapper~T~ {
        <<abstract>>
        +findById(id) Promise~T~
        +save(entity) Promise~void~
        #toRow(entity)*
        #fromRow(row)*
    }
    class OrderMapper
    class CustomerMapper
    Entity <|-- Order
    Entity <|-- Customer
    Mapper <|-- OrderMapper
    Mapper <|-- CustomerMapper
    Mapper ..> Entity : works with any
```

Dos capas, dos supertipos. En la capa de dominio, `Entity` le da identidad, igualdad, versionado y recolección de eventos a cada entidad. En la capa de fuente de datos, `Mapper` aporta el flujo de carga y guardado, incluida la verificación optimista de la versión y la publicación de eventos, y a cada mapeador concreto solo le pregunta cómo convertir entre su entidad y una fila de la base de datos. Como `Mapper` está escrito contra `Entity`, puede leer `id` y `version` de cualquier entidad sin conocer su clase concreta.

## Ejemplo

Primero el supertipo del dominio. Es delgado a propósito: identidad, igualdad, una versión y eventos pendientes.

```typescript
export interface DomainEvent {
  readonly type: string;
  readonly entityId: string;
  readonly occurredAt: Date;
}

export abstract class Entity<TId extends string = string> {
  private pendingEvents: DomainEvent[] = [];
  private currentVersion: number;

  protected constructor(readonly id: TId, version = 0) {
    this.currentVersion = version;
  }

  get version(): number {
    return this.currentVersion;
  }

  get isNew(): boolean {
    return this.currentVersion === 0;
  }

  equals(other: Entity<TId> | null | undefined): boolean {
    if (!other) return false;
    if (other === this) return true;
    return other.constructor === this.constructor && other.id === this.id;
  }

  protected record(type: string, occurredAt = new Date()): void {
    this.pendingEvents.push({ type, entityId: this.id, occurredAt });
  }

  pullEvents(): DomainEvent[] {
    const events = this.pendingEvents;
    this.pendingEvents = [];
    return events;
  }

  // Called by the persistence layer after a successful write.
  markPersisted(version: number): void {
    this.currentVersion = version;
  }
}
```

Una entidad concreta ahora solo contiene comportamiento de negocio:

```typescript
export type OrderStatus = "draft" | "placed" | "canceled";
export interface OrderLine { sku: string; quantity: number; unitPriceCents: number }

export class Order extends Entity {
  private lineItems: OrderLine[] = [];
  private orderStatus: OrderStatus = "draft";

  constructor(id: string, readonly customerId: string, version = 0) {
    super(id, version);
  }

  static restore(id: string, customerId: string, status: OrderStatus, lines: OrderLine[], version: number): Order {
    const order = new Order(id, customerId, version);
    order.orderStatus = status;
    order.lineItems = lines;
    return order;
  }

  get status(): OrderStatus { return this.orderStatus; }
  get lines(): readonly OrderLine[] { return this.lineItems; }
  get totalCents(): number {
    return this.lineItems.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }

  addLine(line: OrderLine): void {
    if (this.orderStatus !== "draft") throw new Error(`Order ${this.id} is already ${this.orderStatus}`);
    this.lineItems.push(line);
  }

  place(): void {
    if (this.lineItems.length === 0) throw new Error("Cannot place an empty order");
    this.orderStatus = "placed";
    this.record("OrderPlaced");
  }
}
```

La capa de fuente de datos tiene su propio supertipo. Es dueño del flujo (insertar o actualizar con versión, luego marcar como persistido, luego publicar los eventos) y les deja a las subclases solo la conversión de filas, lo cual es un Método plantilla.

```typescript
export interface Db {
  query<R>(sql: string, params: readonly unknown[]): Promise<R[]>;
  execute(sql: string, params: readonly unknown[]): Promise<number>; // rows affected
}
export interface EventPublisher { publish(events: readonly DomainEvent[]): Promise<void> }

export class ConcurrencyError extends Error {
  constructor(table: string, id: string) {
    super(`${table} ${id} was changed by someone else`);
    this.name = "ConcurrencyError";
  }
}

type PersistedRow = { id: string; version: number };

export abstract class Mapper<T extends Entity, Row extends Record<string, unknown>> {
  protected constructor(
    protected readonly db: Db,
    private readonly events: EventPublisher,
    private readonly table: string, // a constant from code, never user input
  ) {}

  protected abstract toRow(entity: T): Row;
  protected abstract fromRow(row: Row & PersistedRow): T;

  async findById(id: string): Promise<T | undefined> {
    const [row] = await this.db.query<Row & PersistedRow>(`SELECT * FROM ${this.table} WHERE id = $1`, [id]);
    return row ? this.fromRow(row) : undefined;
  }

  async save(entity: T): Promise<void> {
    const row = this.toRow(entity);
    const columns = Object.keys(row);
    const values = Object.values(row);
    const next = entity.version + 1;

    if (entity.isNew) {
      const slots = columns.map((_, i) => `$${i + 3}`).join(", ");
      await this.db.execute(
        `INSERT INTO ${this.table} (id, version, ${columns.join(", ")}) VALUES ($1, $2, ${slots})`,
        [entity.id, next, ...values],
      );
    } else {
      const sets = columns.map((c, i) => `${c} = $${i + 4}`).join(", ");
      const affected = await this.db.execute(
        `UPDATE ${this.table} SET version = $1, ${sets} WHERE id = $2 AND version = $3`,
        [next, entity.id, entity.version, ...values],
      );
      if (affected === 0) throw new ConcurrencyError(this.table, entity.id);
    }

    entity.markPersisted(next);
    await this.events.publish(entity.pullEvents());
  }
}
```

Cada mapeador concreto ahora son unas cuantas líneas de traducción:

```typescript
type OrderRow = { customer_id: string; status: string; lines: string };

export class OrderMapper extends Mapper<Order, OrderRow> {
  constructor(db: Db, events: EventPublisher) {
    super(db, events, "orders");
  }

  protected toRow(order: Order): OrderRow {
    return { customer_id: order.customerId, status: order.status, lines: JSON.stringify(order.lines) };
  }

  protected fromRow(row: OrderRow & PersistedRow): Order {
    const lines = JSON.parse(row.lines) as OrderLine[];
    return Order.restore(row.id, row.customer_id, row.status as OrderStatus, lines, row.version);
  }
}

// Usage
declare const db: Db;
declare const publisher: EventPublisher;

const orders = new OrderMapper(db, publisher);
const order = new Order(crypto.randomUUID(), "cust-42");
order.addLine({ sku: "KETTLE-01", quantity: 1, unitPriceCents: 4_999 });
order.place();

await orders.save(order); // INSERT with version 1, then publishes OrderPlaced
const reloaded = await orders.findById(order.id);
console.log(reloaded?.equals(order), reloaded?.version); // true 1
```

Agregar un `Customer` ahora significa escribir las reglas de negocio del cliente y un mapeador de diez líneas. La identidad, la igualdad, el bloqueo optimista y la publicación de eventos vienen gratis y se comportan igual en todas partes.

## Cuándo usarlo

- Cada clase de una capa necesita el mismo puñado de comportamientos, y ya viste que las copias de ese comportamiento divergen.
- El código de infraestructura (mapeadores, una unidad de trabajo, una pista de auditoría, una caché) necesita un tipo común contra el cual trabajar, como «cualquier entidad».
- El comportamiento compartido es estable y verdaderamente universal dentro de la capa: identidad, versión, marcas de tiempo, recolección de eventos.
- Quieres un flujo fijo para cada miembro de la capa con unos cuantos pasos que varían, lo que un supertipo con métodos plantilla expresa bien.
- Un framework ya espera una clase base (una base de modelo de un ORM, una base de controlador) y quieres un lugar propio entre el framework y tus clases.

## Cuándo no usarlo

- El comportamiento «compartido» se aplica solo a algunos miembros de la capa. Ponlo en un [Mixin](../mixin/), en un auxiliar o en un objeto colaborador en lugar de imponérselo a todos.
- Las clases necesitan su único lugar de herencia para una jerarquía de dominio real, y el supertipo empujaría esa jerarquía hacia formas incómodas.
- La clase base abarcaría varias capas (un `BaseObject` para controladores, entidades y mapeadores por igual). No hay nada significativo que compartir, y el acoplamiento es puro coste.
- El comportamiento son solo un par de líneas que una función simple podría ofrecer. Una función es más fácil de probar y de quitar después.
- Estás construyendo de forma especulativa, antes de que exista una segunda o una tercera clase. Espera a la [Regla de tres](../regla-de-tres/) y luego aplica [Extraer superclase](../extraer-superclase/).

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| El comportamiento compartido vive exactamente en un lugar | Cada subclase está acoplada a cada detalle de la clase base |
| Comportamiento consistente de identidad, igualdad y persistencia en toda la capa | Cambiar la clase base toca toda la capa a la vez |
| La infraestructura genérica puede tiparse contra el supertipo | Consume el único lugar de herencia en la mayoría de los lenguajes |
| Las clases nuevas de la capa son más cortas y se enfocan en sus propias reglas | Las clases base tienden a convertirse en cajones de sastre |
| Un hogar natural para los métodos plantilla que fijan un flujo de toda la capa | Quien lee debe buscar en dos lugares para entender una subclase |

La tensión central está entre eliminar la duplicación y evitar el acoplamiento que trae la herencia. Un supertipo pequeño con tres o cuatro responsabilidades sólidas como roca se paga solo rápidamente y casi nunca cambia. Uno grande se convierte en el archivo más editado y más temido del código, donde un cambio «pequeño» en la auditoría rompe cuarenta subclases. La disciplina que mantiene sano el patrón es una prueba de pertenencia estricta: un miembro pertenece al supertipo solo si es cierto para cada clase de la capa, hoy, sin excepciones ni banderas.

## Notas de implementación

- **Mantenlo delgado.** Una buena base `Entity` cabe en una pantalla. Si te encuentras agregando un campo booleano que solo algunas subclases fijan, ese comportamiento pertenece a otro sitio.
- **Un supertipo por tipo de objeto, no por proyecto.** Las entidades y los objetos de valor tienen semánticas de igualdad opuestas; dale a cada uno su propia base.
- **Usa ganchos protegidos en lugar de setters públicos.** En el ejemplo, `record` es protegido para que solo la entidad misma genere eventos, y `markPersisted` es la única puerta documentada que usa la capa de persistencia.
- **Usa genéricos para los tipos de identidad.** `Entity<TId>` permite que una entidad use cadenas UUID y otra use un [Tipo con marca](../tipo-con-marca/) sin conversiones forzadas.
- **Cuida la igualdad entre subclases.** Comparar `constructor` en `equals` evita que un `Order` y un `Invoice` que comparten un id se comparen como iguales, pero también rompe la igualdad para las subclases proxy generadas por un ORM. Decide qué importa en tu stack.
- **Prefiere la composición para las funcionalidades ortogonales.** La auditoría, el borrado lógico y los filtros multiinquilino atraviesan la capa de forma desigual. Funcionan mejor como colaboradores o como un [Mixin](../mixin/) que como más campos en la base. Esto es [Composición sobre herencia](../composición-sobre-herencia/) aplicada dentro del patrón.
- **Prueba el supertipo una vez, mediante una subclase de prueba diminuta.** Así las pruebas de las subclases pueden confiar en él y enfocarse en las reglas de negocio.
- **Vigila la profundidad de la jerarquía.** Un supertipo de capa más un nivel de clases concretas es fácil de seguir. Varias clases abstractas intermedias llevan al [Problema del yoyó](../problema-del-yoyó/).
- **No lo confundas con el [Registro activo](../registro-activo/).** Una clase base de Active Record también es un supertipo de capa, pero uno que mezcla la persistencia con los objetos de dominio; el patrón que se describe aquí funciona igual de bien con objetos de dominio que no saben nada de la base de datos.

## Usos conocidos

- Ruby on Rails genera una clase `ApplicationRecord` que extienden todos los modelos de la aplicación y un `ApplicationController` que extienden todos los controladores, lo que le da a cada capa un lugar para el comportamiento compartido entre la base del framework y las clases de la aplicación.
- Django admite modelos base abstractos (`class Meta: abstract = True`) para que un proyecto pueda definir una sola vez campos comunes, como las marcas de tiempo, para cada modelo.
- La guía de arquitectura de microservicios .NET de Microsoft (la aplicación de referencia eShopOnContainers) describe clases base «seedwork» como `Entity` y `ValueObject` que extiende cada clase de dominio de un servicio.
- Spring Data ofrece las clases base `AbstractPersistable` y `AbstractAuditable` para las entidades JPA.

## Patrones relacionados

- [Modelo de dominio](../modelo-de-dominio/): la capa cuyas entidades comparten con más frecuencia un supertipo `Entity`.
- [Mapeador de datos](../mapeador-de-datos/): los mapeadores suelen compartir un supertipo de mapeador abstracto que contiene el flujo de carga y guardado.
- [Campo de identidad](../campo-de-identidad/): la identidad de la que normalmente es dueño un supertipo de entidad.
- [Método plantilla](../método-plantilla/): el supertipo a menudo fija el flujo y deja pasos abstractos; el supertipo de capa dice dónde está la clase base, el método plantilla dice cómo llama a las subclases.
- [Extraer superclase](../extraer-superclase/): la refactorización que normalmente introduce un supertipo de capa una vez que aparece la duplicación.
- [Registro activo](../registro-activo/): las clases base de los frameworks para Active Record son una forma conocida y más pesada de supertipo de capa.
- [Composición sobre herencia](../composición-sobre-herencia/): el contrapeso que evita que un supertipo se trague comportamiento que solo necesitan algunas subclases.
- [Arquitectura en capas](../arquitectura-en-capas/): define las capas, cada una de las cuales recibe su propio supertipo.

## Referencias y lecturas adicionales

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. La entrada original del catálogo, «Layer Supertype». <https://martinfowler.com/books/eaa.html>
- Martin Fowler, «Layer Supertype», resumen del catálogo en martinfowler.com. <https://martinfowler.com/eaaCatalog/layerSupertype.html>
- Martin Fowler, «Seedwork», bliki de martinfowler.com. <https://martinfowler.com/bliki/Seedwork.html>
- Microsoft, «Seedwork (reusable base classes and interfaces for your domain model)», .NET Microservices: Architecture for Containerized .NET Applications. <https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/seedwork-domain-model-base-classes-interfaces>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. Consulta «Extract Superclass» y «Replace Superclass with Delegate». <https://martinfowler.com/books/refactoring.html>
- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. «Template Method» y la discusión sobre la herencia de clases frente a la composición de objetos.
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. La distinción entre entidades y objetos de valor que motiva supertipos separados.
- Ruby on Rails Guides, «Active Record Basics». <https://guides.rubyonrails.org/active_record_basics.html>
