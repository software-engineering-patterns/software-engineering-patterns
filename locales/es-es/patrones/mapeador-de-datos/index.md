---
title: Mapeador de datos
slug: mapeador-de-datos
category: enterprise-application
kind: pattern
summary: Una capa de objetos mapeadores que mueve datos entre los objetos de dominio y la base de datos, manteniendo a cada uno sin conocer al otro.
aliases:
  - Data Mapper
tags:
  - persistence
  - object-relational-mapping
  - databases
  - orm
  - layering
related:
  - registro-activo
  - repositorio
  - unidad-de-trabajo
  - mapa-de-identidad
  - modelo-de-dominio
  - mapeo-de-metadatos
  - mapeador
  - pasarela-de-datos-de-tabla
---
# Mapeador de datos

## Resumen

Un mapeador de datos es un objeto aparte cuyo único trabajo es transferir datos entre los objetos de dominio en memoria y las tablas de la base de datos. Los objetos de dominio contienen la lógica de negocio y no saben nada de SQL; el esquema de la base de datos no sabe nada de los objetos; el mapeador traduce entre ambos. Cuesta más código que poner la persistencia en los propios objetos y, a cambio, permite que el modelo de dominio y el esquema tomen cada uno la forma que mejor les queda.

## Intención

Separar el modelo de objetos en memoria del esquema de la base de datos, para que cada uno pueda evolucionar de forma independiente y la lógica de dominio pueda escribirse y probarse sin saber nada de la persistencia.

## Problema

Tu dominio de pedidos ya se les ha quedado grande a sus tablas. Un pedido tiene líneas; cada línea tiene un SKU (unidad de mantenimiento de inventario), una cantidad y un precio unitario; los precios son valores monetarios con una moneda, nunca números sueltos; el total del pedido se deriva de sus líneas; y hacer un pedido aplica reglas que miran todas las líneas juntas. En el código quieres un objeto `Order` que contenga una lista de objetos `OrderLine` y use un [Objeto de valor](../objeto-de-valor/) `Money`.

Mientras tanto, la base de datos tiene una tabla `orders` y una tabla `order_lines`, los precios guardados en dos columnas (`unit_price_cents` y `currency`), y una columna de posición para mantener el orden de las líneas. Otros trabajos de informes leen las mismas tablas, así que no puedes cambiarles la forma para que se ajusten a tus clases.

Con [Registro activo](../registro-activo/), cada clase debe reflejar una tabla, así que `Money` no puede existir como un objeto real, `Order` no puede simplemente ser dueño de sus líneas, y cada prueba de la regla «un pedido necesita al menos una línea» necesita una base de datos. Las formas ya no coinciden. Este desajuste entre grafos de objetos y conjuntos de filas es el [desajuste de impedancia objeto-relacional](https://en.wikipedia.org/wiki/Object%E2%80%93relational_impedance_mismatch), y necesitas un lugar donde resolverlo que no esté dentro de los objetos de dominio.

## Contexto y fuerzas

- **La lógica de dominio rica merece objetos simples.** Las reglas sobre los pedidos deberían poder expresarse con clases, colecciones y objetos de valor ordinarios, y probarse en milisegundos.
- **El esquema tiene sus propias restricciones.** La normalización, las columnas heredadas, las necesidades de informes y otros consumidores de la misma base de datos le dan forma a las tablas.
- **La traducción es trabajo real.** Dividir objetos de valor en columnas, montar colecciones hijas y convertir tipos tiene que ocurrir en algún lugar.
- **Más capas significan más código.** Un mapeador por agregado es más que escribir y mantener que métodos en los objetos.
- **Las preocupaciones de persistencia no desaparecen.** El rastreo de cambios, la identidad, la carga diferida y las transacciones todavía deben gestionarse, ahora fuera de los objetos.
- **Las dependencias deberían apuntar hacia dentro.** El código de negocio no debería importar código de base de datos; la capa de persistencia puede depender del dominio, no al revés.

## Solución

Introduce un mapeador por cada clase de dominio o [Agregado](../agregado/). El mapeador:

- **Carga**: ejecuta las consultas, lee las filas y construye objetos de dominio completos, incluidas las colecciones hijas y los objetos de valor.
- **Guarda**: lee el estado de un objeto de dominio y lo escribe como inserciones, actualizaciones y eliminaciones en todas las tablas que abarque.
- **Busca**: ofrece métodos de consulta como `findById` o `findPlacedBetween` que devuelven objetos de dominio, no filas.

Los participantes son:

- **Objetos de dominio**: clases simples con estado y comportamiento, sin referencia al mapeador ni a la base de datos. Necesitan una forma de reconstruirse a partir del estado guardado sin volver a ejecutar las reglas de creación, como una fábrica `reconstitute`.
- **Mapeador de datos**: el traductor. Depende tanto de las clases de dominio como de la base de datos, y ninguna de ellas depende de él.
- **Base de datos**: tablas, conexión, transacciones.
- **Patrones de apoyo**, que la mayoría de los mapeadores reales agregan: un [Mapa de identidad](../mapa-de-identidad/) para que cada fila se cargue una sola vez por sesión, una [Unidad de trabajo](../unidad-de-trabajo/) para rastrear qué cambió y escribirlo en una sola transacción, [Carga diferida](../carga-diferida/) para las asociaciones y [Campo de identidad](../campo-de-identidad/) para enlazar cada objeto con su fila.

Vale la pena detallar la diferencia con sus vecinos. Una [Pasarela de datos de tabla](../pasarela-de-datos-de-tabla/) o una [Pasarela de datos de fila](../pasarela-de-datos-de-fila/) también oculta el SQL, pero devuelve registros con la forma de la tabla, y quien llama todavía construye los objetos de dominio a partir de ellos. Un mapeador de datos devuelve objetos de dominio. Un [Repositorio](../repositorio/) está un nivel más arriba: presenta una interfaz parecida a una colección en términos del dominio («todos los pedidos vencidos») y normalmente se implementa con uno o más mapeadores de datos por debajo. El mapeador de datos es una especialización del patrón general [Mapeador](../mapeador/), que conecta dos subsistemas cualesquiera que deben ignorarse mutuamente.

## Estructura

```mermaid
classDiagram
    class Order {
        +id: string
        +customerId: string
        +lines: OrderLine[]
        +total: Money
        +addLine(sku, price, qty)
        +place(now)
        +reconstitute(state)$ Order
    }
    class OrderLine {
        +sku: string
        +unitPrice: Money
        +quantity: number
    }
    class OrderMapper {
        +findById(id) Order
        +save(order)
        -toDomain(orderRow, lineRows) Order
    }
    class Database {
        +query(sql, params)
        +transaction(work)
    }
    Order *-- OrderLine
    OrderMapper ..> Order : builds and reads
    OrderMapper --> Database : SQL
```

La aplicación le pide un pedido al mapeador. El mapeador consulta `orders` y `order_lines`, y luego llama a `Order.reconstitute` para reconstruir el grafo de objetos. La aplicación llama a métodos de dominio sobre el pedido, que nunca tocan la base de datos. Cuando termina, le devuelve el pedido al `save` del mapeador, que escribe la fila del pedido y sus líneas en una sola transacción. Las flechas apuntan del mapeador al dominio y a la base de datos, nunca del dominio hacia fuera.

## Ejemplo

El módulo de dominio no importa nada de la persistencia.

```typescript
// domain/order.ts
export class Money {
  constructor(readonly cents: number, readonly currency: string) {
    if (!Number.isInteger(cents)) throw new Error("Money must be whole cents");
  }
  static zero(currency: string): Money {
    return new Money(0, currency);
  }
  add(other: Money): Money {
    if (other.currency !== this.currency) throw new Error("Currency mismatch");
    return new Money(this.cents + other.cents, this.currency);
  }
  times(quantity: number): Money {
    return new Money(this.cents * quantity, this.currency);
  }
}

export class OrderLine {
  constructor(readonly sku: string, readonly unitPrice: Money, readonly quantity: number) {
    if (!Number.isInteger(quantity) || quantity <= 0) throw new Error("Quantity must be positive");
  }
  get total(): Money {
    return this.unitPrice.times(this.quantity);
  }
}

export type OrderStatus = "draft" | "placed";

export interface OrderState {
  id: string;
  customerId: string;
  currency: string;
  status: OrderStatus;
  placedAt: Date | null;
  lines: OrderLine[];
}

export class Order {
  private constructor(private state: OrderState) {}

  static create(customerId: string, currency: string): Order {
    return new Order({ id: crypto.randomUUID(), customerId, currency, status: "draft", placedAt: null, lines: [] });
  }

  // For mappers only: rebuild from storage without re-running creation rules.
  static reconstitute(state: OrderState): Order {
    return new Order({ ...state, lines: [...state.lines] });
  }

  get id(): string { return this.state.id; }
  get customerId(): string { return this.state.customerId; }
  get currency(): string { return this.state.currency; }
  get status(): OrderStatus { return this.state.status; }
  get placedAt(): Date | null { return this.state.placedAt; }
  get lines(): readonly OrderLine[] { return this.state.lines; }

  get total(): Money {
    return this.state.lines.reduce((sum, line) => sum.add(line.total), Money.zero(this.currency));
  }

  addLine(sku: string, unitPrice: Money, quantity: number): void {
    if (this.status !== "draft") throw new Error("Order is no longer editable");
    if (unitPrice.currency !== this.currency) throw new Error("Currency mismatch");
    this.state.lines.push(new OrderLine(sku, unitPrice, quantity));
  }

  place(now: Date): void {
    if (this.status !== "draft") throw new Error("Order already placed");
    if (this.state.lines.length === 0) throw new Error("Order has no lines");
    this.state.status = "placed";
    this.state.placedAt = now;
  }
}
```

El mapeador vive en la capa de persistencia y conoce ambos lados.

```typescript
// persistence/order-mapper.ts
import { Money, Order, OrderLine, type OrderStatus } from "../domain/order";

export interface Database {
  query<Row>(sql: string, params?: readonly unknown[]): Promise<Row[]>;
  transaction<T>(work: (tx: Database) => Promise<T>): Promise<T>;
}

interface OrderRow {
  id: string;
  customer_id: string;
  currency: string;
  status: OrderStatus;
  placed_at: Date | null;
}

interface OrderLineRow {
  sku: string;
  unit_price_cents: number;
  currency: string;
  quantity: number;
}

export class OrderMapper {
  constructor(private readonly db: Database) {}

  async findById(id: string): Promise<Order | null> {
    const [orderRow] = await this.db.query<OrderRow>(
      "SELECT id, customer_id, currency, status, placed_at FROM orders WHERE id = $1",
      [id],
    );
    if (!orderRow) return null;
    const lineRows = await this.db.query<OrderLineRow>(
      "SELECT sku, unit_price_cents, currency, quantity FROM order_lines WHERE order_id = $1 ORDER BY position",
      [id],
    );
    return this.toDomain(orderRow, lineRows);
  }

  async save(order: Order): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.query(
        `INSERT INTO orders (id, customer_id, currency, status, placed_at)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, placed_at = EXCLUDED.placed_at`,
        [order.id, order.customerId, order.currency, order.status, order.placedAt],
      );
      // Lines are owned by the order, so replace them wholesale.
      await tx.query("DELETE FROM order_lines WHERE order_id = $1", [order.id]);
      for (const [position, line] of order.lines.entries()) {
        await tx.query(
          "INSERT INTO order_lines (order_id, position, sku, unit_price_cents, currency, quantity) " +
            "VALUES ($1, $2, $3, $4, $5, $6)",
          [order.id, position, line.sku, line.unitPrice.cents, line.unitPrice.currency, line.quantity],
        );
      }
    });
  }

  private toDomain(row: OrderRow, lineRows: OrderLineRow[]): Order {
    return Order.reconstitute({
      id: row.id,
      customerId: row.customer_id,
      currency: row.currency,
      status: row.status,
      placedAt: row.placed_at,
      lines: lineRows.map(
        (l) => new OrderLine(l.sku, new Money(l.unit_price_cents, l.currency), l.quantity),
      ),
    });
  }
}
```

Un servicio de aplicación los une, y una prueba unitaria del dominio no necesita ninguna base de datos:

```typescript
async function placeOrder(mapper: OrderMapper, orderId: string): Promise<void> {
  const order = await mapper.findById(orderId);
  if (!order) throw new Error(`Order ${orderId} not found`);
  order.place(new Date());
  await mapper.save(order);
}

// In a test: pure domain, no mapper, no SQL.
const order = Order.create("cust-17", "USD");
order.addLine("SKU-RED-MUG", new Money(1_250, "USD"), 2);
order.place(new Date("2026-03-01T10:00:00Z"));
console.assert(order.total.cents === 2_500);
```

Eliminar y volver a insertar las líneas mantiene corto el mapeador. Un mapeador de producción normalmente compararía las líneas, o se apoyaría en una [Unidad de trabajo](../unidad-de-trabajo/) que sabe exactamente cuáles cambiaron.

## Cuándo usarlo

- El modelo de dominio es lo bastante rico como para que su forma deba diferir del esquema: objetos de valor, agregados con colecciones hijas, herencia o estado calculado.
- Quieres probar unitariamente las reglas de negocio con rapidez y sin una base de datos.
- El esquema es compartido, heredado o está afinado para otros consumidores, y tus objetos no deben quedar como rehenes de él.
- Sigues una arquitectura en capas o hexagonal en la que el dominio no debe depender de la infraestructura.
- Usas una biblioteca de mapeo objeto-relacional (ORM) que ya implementa el patrón, así que el coste de la capa extra ya está pagado en su mayor parte.

## Cuándo no usarlo

- Los objetos y las tablas coinciden uno a uno y la lógica es delgada. [Registro activo](../registro-activo/) te da el mismo resultado con una fracción del código.
- No hay ningún modelo de dominio, solo informes o pipelines de datos. Usa SQL directamente, o una [Pasarela de datos de tabla](../pasarela-de-datos-de-tabla/).
- El equipo es pequeño, el plazo es corto y nadie mantendrá una capa de mapeo escrita a mano. Un mapeador de datos a medio construir es peor que un registro activo limpio.
- Las lecturas críticas para el rendimiento necesitan SQL afinado a mano que devuelva exactamente lo que muestra una pantalla. Los modelos de lectura que se saltan por completo el dominio (consulta [Segregación de responsabilidades de comandos y consultas](../segregación-de-responsabilidades-de-comandos-y-consultas/)) encajan mejor.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los objetos de dominio son simples, enfocados y se pueden probar sin una base de datos | Una capa extra de código, a menudo un mapeador por agregado |
| El modelo de objetos y el esquema evolucionan de forma independiente | El código de mapeo es repetitivo y una fuente de bugs sutiles |
| El dominio no depende de la infraestructura | El encapsulamiento sufre: los mapeadores necesitan leer y reconstruir el estado privado |
| Puede mapear esquemas incómodos o heredados | Las implementaciones reales necesitan mapas de identidad, unidades de trabajo y carga diferida |
| La tecnología de persistencia puede cambiar detrás del mapeador | Es más difícil razonar sobre qué SQL se ejecuta y cuándo, sobre todo con un ORM |

La tensión central está entre la independencia y el coste. El mapeador de datos te compra un modelo de dominio que no le debe nada a la base de datos, y esa independencia rinde frutos justo cuando el dominio es complejo y de larga vida. En aplicaciones simples, esa misma independencia es una sobrecarga: pagas por traducir entre dos formas que siempre fueron la misma. Una segunda tensión, más silenciosa, es el encapsulamiento. El mapeador debe leer cada campo y reconstruir objetos sin ejecutar las reglas de negocio de los constructores, así que necesitas una puerta trasera deliberada, como `reconstitute`, un memento o reflexión. Elige una, documéntala y mantenla fuera del código de la aplicación.

## Notas de implementación

- **Mapea agregados, no tablas.** Escribe un mapeador por raíz de agregado y deja que gestione las tablas hijas. Mapear `order_lines` por separado invita a guardados parciales.
- **Dale al dominio un camino de reconstitución.** Una fábrica estática que acepte el estado guardado, o un [Memento](../memento/), evita ejecutar las reglas de creación (como «los pedidos nuevos empiezan como borradores») sobre datos cargados.
- **Agrega pronto un mapa de identidad.** Sin uno, cargar dos veces el mismo pedido da dos objetos y, después, escrituras en conflicto.
- **Prefiere el mapeo generado para modelos grandes.** Los mapeadores escritos a mano son claros para un puñado de clases; más allá de eso, usa [Mapeo de metadatos](../mapeo-de-metadatos/) a través de un ORM o un generador de código.
- **Sé explícito sobre la carga.** Decide por cada consulta si las asociaciones se cargan de forma anticipada o mediante [Carga diferida](../carga-diferida/), y prueba las pantallas de listas en busca de consultas N+1.
- **Prueba los mapeadores contra una base de datos real.** Las pruebas de ida y vuelta (guardar, cargar, comparar) detectan confusiones de columnas que las verificaciones de tipos no pueden detectar.

## Usos conocidos

- Hibernate y la Jakarta Persistence API (JPA) en Java mapean clases de entidad simples a través de un entity manager, que actúa como mapeador, mapa de identidad y unidad de trabajo.
- Entity Framework Core en .NET mapea clases simples a través de un `DbContext`.
- El ORM de SQLAlchemy en Python mapea clases simples a tablas y las mantiene libres de métodos de persistencia.
- Doctrine ORM para PHP es un mapeador de datos explícito, en contraste con Eloquent de Laravel, de estilo registro activo.
- TypeORM y MikroORM para TypeScript admiten un estilo de mapeador de datos mediante repositorios y un entity manager.

## Patrones relacionados

- [Registro activo](../registro-activo/): la principal alternativa, que pone la persistencia en el objeto de dominio; más simple cuando las formas coinciden.
- [Repositorio](../repositorio/): una interfaz parecida a una colección y orientada al dominio, normalmente construida sobre mapeadores de datos.
- [Unidad de trabajo](../unidad-de-trabajo/): rastrea los objetos modificados para que los mapeadores puedan escribirlos en una sola transacción.
- [Mapa de identidad](../mapa-de-identidad/): asegura que cada fila se convierta exactamente en un objeto por sesión.
- [Carga diferida](../carga-diferida/): permite que los mapeadores posterguen la carga de asociaciones hasta que se usen.
- [Mapeo de metadatos](../mapeo-de-metadatos/): describe los mapeos como datos para que mapeadores genéricos reemplacen a los escritos a mano.
- [Modelo de dominio](../modelo-de-dominio/): el tipo de modelo de objetos que justifica un mapeador de datos.
- [Mapeador](../mapeador/): el patrón general del cual el mapeador de datos es el caso específico de persistencia.

## Referencias y lecturas adicionales

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. El capítulo 10 define Data Mapper; los capítulos 11 y 12 cubren los patrones de comportamiento y estructurales que lo apoyan. <https://martinfowler.com/books/eaa.html>
- Martin Fowler, «Data Mapper», Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/dataMapper.html>
- Martin Fowler, «OrmHate», martinfowler.com, 2012. <https://martinfowler.com/bliki/OrmHate.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. Los agregados y los repositorios como las fronteras a las que sirve un mapeador. <https://www.domainlanguage.com/ddd/>
- Harry Percival y Bob Gregory, *Architecture Patterns with Python*, O'Reilly Media, 2020. El capítulo 2 invierte la dependencia del ORM para que el dominio siga ignorando la persistencia. <https://www.cosmicpython.com/book/chapter_02_repository.html>
- Documentación de SQLAlchemy, «ORM Mapped Class Overview». <https://docs.sqlalchemy.org/en/20/orm/mapping_styles.html>
- Microsoft, «Design the infrastructure persistence layer», .NET Microservices: Architecture for Containerized .NET Applications. <https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/infrastructure-persistence-layer-design>
- Documentación de TypeORM, «Active Record vs Data Mapper». <https://typeorm.io/docs/guides/active-record-data-mapper/>
- Wikipedia, «Data mapper pattern». <https://en.wikipedia.org/wiki/Data_mapper_pattern>
