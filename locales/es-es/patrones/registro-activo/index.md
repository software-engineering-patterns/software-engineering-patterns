---
title: Registro activo
slug: registro-activo
category: enterprise-application
kind: pattern
summary: Un objeto de dominio que envuelve una fila de la base de datos, contiene la lógica de negocio de esos datos y sabe cargarse, guardarse y eliminarse a sí mismo.
aliases:
  - Active Record
tags:
  - persistence
  - object-relational-mapping
  - databases
  - orm
related:
  - mapeador-de-datos
  - pasarela-de-datos-de-fila
  - modelo-de-dominio
  - guion-de-transacción
  - campo-de-identidad
  - repositorio
  - pasarela-de-datos-de-tabla
  - supertipo-de-capa
---
# Registro activo

## Resumen

Un registro activo es un objeto que corresponde a una fila de una tabla de la base de datos. Sus campos reflejan las columnas, lleva las reglas de negocio que operan sobre esos datos y tiene métodos como `save`, `delete` y buscadores estáticos que leen y escriben la fila directamente. Es la forma más simple de poner el comportamiento y la persistencia en el mismo lugar, que es justo la razón por la que es tan popular y justo de donde vienen sus límites.

## Intención

Darle a cada fila de una tabla un objeto que se comporte como objeto de dominio y que además se persista a sí mismo, para que la lógica de negocio simple y con forma de tabla no necesite una capa de mapeo aparte.

## Problema

Estás construyendo la parte de gestión de pedidos de una tienda en línea pequeña. Hay una tabla `orders` con un id, un id de cliente, un estado, un total en céntimos y una marca de tiempo de realización. Las reglas de negocio son modestas: un pedido solo puede realizarse mientras es un borrador, debe tener un total positivo, y un pedido realizado puede cancelarse dentro de una ventana de tiempo.

Si escribes estas reglas como procedimientos independientes (consulta [Guion de transacción](../guion-de-transacción/)), cada procedimiento carga una fila en un registro suelto, revisa algunos campos y escribe un `UPDATE`. Después de unos meses tienes una docena de guiones que reimplementan cada uno «¿este pedido sigue siendo un borrador?» de formas ligeramente distintas, y el SQL de la tabla `orders` está disperso entre todos ellos.

Si vas por el otro camino y construyes un [Modelo de dominio](../modelo-de-dominio/) completo con un [Mapeador de datos](../mapeador-de-datos/) aparte, escribes dos clases por cada tabla, más código de mapeo para copiar campos de ida y vuelta, para objetos cuya forma ya es idéntica a la de la tabla. Es mucha ceremonia para un esquema con una correspondencia uno a uno entre filas y objetos.

Quieres un hogar obvio para las reglas sobre un pedido y un hogar obvio para el SQL de la tabla `orders`, y para un modelo tan simple te gustaría que fueran el mismo hogar.

## Contexto y fuerzas

- **La lógica de dominio es simple y tiene forma de tabla.** Cada clase corresponde de cerca a una tabla, y la mayoría de las reglas tratan sobre una sola fila a la vez.
- **La velocidad de desarrollo importa.** Las pantallas de crear, leer, actualizar y eliminar (CRUD) forman la mayor parte de la aplicación, y quieres que sean rápidas de construir y fáciles de leer.
- **Que se pueda descubrir importa.** Una persona recién llegada debería encontrar todo sobre los pedidos en un solo archivo: campos, reglas y consultas.
- **El acoplamiento al esquema es un coste.** Atar los objetos de dominio a la estructura de la tabla hace que los cambios de esquema repercutan en el código de negocio y que ese código sea difícil de probar sin una base de datos.
- **Los dominios complejos tensan el patrón.** La herencia, las colecciones, los objetos de valor y las reglas que abarcan muchos objetos no encajan limpiamente en «un objeto por fila».
- **El [desajuste de impedancia objeto-relacional](https://en.wikipedia.org/wiki/Object%E2%80%93relational_impedance_mismatch) es real**, pero pequeño cuando el modelo de objetos se mantiene a propósito cerca del relacional.

## Solución

Crea una clase por tabla. Cada instancia representa una fila. La clase tiene:

- **Campos** que corresponden uno a uno con las columnas de la tabla, normalmente con una conversión de tipos ligera (marcas de tiempo a `Date`, enteros a enums).
- **Buscadores**, normalmente métodos estáticos como `find(id)` o `findOpenForCustomer(customerId)`, que ejecutan SQL y devuelven instancias.
- **Métodos de persistencia** en la instancia: `save` (inserta o actualiza, según si el objeto ya tiene un id) y `delete`.
- **Lógica de dominio**: métodos como `place()` o `cancel()` que hacen cumplir las reglas de negocio y cambian los campos.

Los participantes son:

- **Clase de registro activo**: la combinación de datos, comportamiento y persistencia de una tabla.
- **Conexión a la base de datos**: una conexión o pool compartido que usan los registros, a menudo guardado en un [Registro](../registro/) o configurado una vez al arrancar.
- **Supertipo de capa (opcional)**: un [Supertipo de capa](../supertipo-de-capa/) que implementa una sola vez las partes genéricas de `save`, `delete` y `find`, para que cada registro concreto solo declare su tabla y sus columnas. Todo framework de registro activo es, en esencia, un supertipo de capa muy capaz.

La definición de Martin Fowler en *Patterns of Enterprise Application Architecture* es la distinción clave frente a sus vecinos: un registro activo es una [Pasarela de datos de fila](../pasarela-de-datos-de-fila/) con lógica de dominio agregada. Una pasarela de datos de fila también envuelve una fila y sabe guardarla, pero es deliberadamente tonta: no contiene reglas de negocio. En cuanto pones `place()` y `cancel()` en la pasarela, se ha convertido en un registro activo.

## Estructura

```mermaid
classDiagram
    class Order {
        +id: number | null
        +customerId: number
        +status: OrderStatus
        +totalCents: number
        +placedAt: Date | null
        +find(id)$ Order
        +findOpenForCustomer(customerId)$ Order[]
        +place(now)
        +cancel(now)
        +save()
        +delete()
    }
    class Database {
        +query(sql, params) Row[]
    }
    class orders_table {
        id
        customer_id
        status
        total_cents
        placed_at
    }
    Order --> Database : uses
    Database --> orders_table : reads and writes
```

El código de la aplicación llama a un buscador estático, que ejecuta un `SELECT`, construye un `Order` a partir de cada fila y lo devuelve. Luego la aplicación llama a métodos de dominio como `place()`, que validan y cambian campos en memoria. Por último llama a `save()`, que emite un `INSERT` o un `UPDATE` para esa única fila. La clase es a la vez el concepto de dominio y el portavoz de la tabla.

## Ejemplo

El ejemplo usa una interfaz mínima de base de datos con la forma de los drivers comunes de Node.js, para que el código de persistencia quede a la vista. Un framework generaría la mayor parte de esto por ti.

```typescript
export interface Database {
  query<Row>(sql: string, params?: readonly unknown[]): Promise<Row[]>;
}

let database: Database | undefined;

export function configureDatabase(db: Database): void {
  database = db;
}

function db(): Database {
  if (!database) throw new Error("Database not configured");
  return database;
}

type OrderStatus = "draft" | "placed" | "canceled";

interface OrderRow {
  id: number;
  customer_id: number;
  status: OrderStatus;
  total_cents: number;
  placed_at: Date | null;
}

const CANCELLATION_WINDOW_MS = 30 * 60 * 1000;

export class Order {
  id: number | null = null;
  status: OrderStatus = "draft";
  totalCents = 0;
  placedAt: Date | null = null;

  constructor(public readonly customerId: number) {}

  // Finders

  static async find(id: number): Promise<Order | null> {
    const rows = await db().query<OrderRow>(
      "SELECT id, customer_id, status, total_cents, placed_at FROM orders WHERE id = $1",
      [id],
    );
    return rows[0] ? Order.fromRow(rows[0]) : null;
  }

  static async findOpenForCustomer(customerId: number): Promise<Order[]> {
    const rows = await db().query<OrderRow>(
      "SELECT id, customer_id, status, total_cents, placed_at FROM orders " +
        "WHERE customer_id = $1 AND status <> 'canceled' ORDER BY id",
      [customerId],
    );
    return rows.map((row) => Order.fromRow(row));
  }

  private static fromRow(row: OrderRow): Order {
    const order = new Order(row.customer_id);
    order.id = row.id;
    order.status = row.status;
    order.totalCents = row.total_cents;
    order.placedAt = row.placed_at;
    return order;
  }

  // Domain logic

  addItem(unitPriceCents: number, quantity: number): void {
    if (this.status !== "draft") throw new Error("Only draft orders can change");
    if (!Number.isInteger(quantity) || quantity <= 0) throw new Error("Quantity must be a positive integer");
    this.totalCents += unitPriceCents * quantity;
  }

  place(now: Date = new Date()): void {
    if (this.status !== "draft") throw new Error(`Order ${this.id} is already ${this.status}`);
    if (this.totalCents <= 0) throw new Error("Cannot place an empty order");
    this.status = "placed";
    this.placedAt = now;
  }

  cancel(now: Date = new Date()): void {
    if (this.status !== "placed" || !this.placedAt) throw new Error("Only placed orders can be canceled");
    if (now.getTime() - this.placedAt.getTime() > CANCELLATION_WINDOW_MS) {
      throw new Error("Cancellation window has closed");
    }
    this.status = "canceled";
  }

  // Persistence

  async save(): Promise<void> {
    if (this.id === null) {
      const [row] = await db().query<{ id: number }>(
        "INSERT INTO orders (customer_id, status, total_cents, placed_at) " +
          "VALUES ($1, $2, $3, $4) RETURNING id",
        [this.customerId, this.status, this.totalCents, this.placedAt],
      );
      this.id = row.id;
    } else {
      await db().query(
        "UPDATE orders SET status = $2, total_cents = $3, placed_at = $4 WHERE id = $1",
        [this.id, this.status, this.totalCents, this.placedAt],
      );
    }
  }

  async delete(): Promise<void> {
    if (this.id === null) return;
    await db().query("DELETE FROM orders WHERE id = $1", [this.id]);
    this.id = null;
  }
}
```

Usarlo se lee como código de objetos simple, que es todo su atractivo:

```typescript
async function checkout(customerId: number, cart: { priceCents: number; quantity: number }[]) {
  const order = new Order(customerId);
  for (const item of cart) order.addItem(item.priceCents, item.quantity);
  order.place();
  await order.save(); // INSERT, assigns order.id
  return order.id;
}

async function cancelOrder(orderId: number): Promise<void> {
  const order = await Order.find(orderId);
  if (!order) throw new Error(`Order ${orderId} not found`);
  order.cancel();
  await order.save(); // UPDATE
}
```

Observa lo que sabe la clase `Order`: sus reglas de negocio, el nombre de su tabla, los nombres de sus columnas, su dialecto de SQL y dónde vive la conexión. Son muchas responsabilidades para una sola clase. Para un modelo como este, es un precio justo por tener todo en un lugar. Observa también que `id` sirve además como indicador de «¿esta fila es nueva?», que es una pequeña aplicación de [Campo de identidad](../campo-de-identidad/).

## Cuándo usarlo

- La lógica de dominio es simple: validaciones, valores derivados y cambios de estado que en su mayoría tratan sobre una fila a la vez.
- Tus clases corresponden de cerca a tablas, con pocos objetos de valor, poca herencia y pocas asociaciones complejas.
- Estás construyendo aplicaciones con mucho CRUD, herramientas de administración, sistemas internos o prototipos donde domina la velocidad de desarrollo.
- Tu equipo usa un framework construido alrededor del patrón (Ruby on Rails, Laravel, Django) y la aplicación sigue la veta del framework.
- Quieres que quienes llegan al equipo encuentren los campos, las reglas y las consultas de una tabla en un solo archivo.

## Cuándo no usarlo

- El modelo de dominio es rico: agregados que abarcan varias tablas, herencia profunda, comportamiento polimórfico o reglas que coordinan muchos objetos. Usa un [Modelo de dominio](../modelo-de-dominio/) con un [Mapeador de datos](../mapeador-de-datos/).
- Quieres probar unitariamente las reglas de negocio sin una base de datos. Los registros activos pueden probarse en memoria, pero la clase sigue arrastrando su persistencia, y los frameworks a menudo dificultan construir uno sin una conexión.
- El modelo de objetos y el esquema necesitan evolucionar de forma independiente, por ejemplo cuando un esquema heredado es incómodo o se comparte con otros sistemas.
- No hay lógica de negocio en absoluto, solo datos que entran y salen. Una simple [Pasarela de datos de fila](../pasarela-de-datos-de-fila/) o una [Pasarela de datos de tabla](../pasarela-de-datos-de-tabla/) es más simple y más honesta.
- La persistencia debe poder intercambiarse, o los mismos objetos deben guardarse en varios back ends.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Muy poco código para modelos simples; los frameworks generan la mayor parte | Acopla fuertemente los objetos de dominio a la estructura de la tabla |
| Un lugar por tabla para campos, reglas y consultas | La lógica de negocio es difícil de probar aislada de la base de datos |
| Fácil de aprender y leer; el código de objetos se parece a los datos | Se desmorona con la herencia, las colecciones y las asociaciones complejas |
| Retroalimentación rápida para pantallas CRUD y prototipos | Fomenta consultas perezosas por fila que causan el problema de «consultas N+1» |
| Soporte maduro de frameworks en muchos lenguajes | Las clases crecen a medida que las reglas se acumulan junto al SQL y los callbacks |

La tensión central está entre la simplicidad de ahora y la flexibilidad de después. El registro activo gana al negarse a separar el dominio de la base de datos: cuando ambos tienen la misma forma, esa negativa ahorra toda una capa de código. Cuando el dominio se vuelve más rico que el esquema, esa misma negativa se convierte en el problema, porque cada regla vive ahora en una clase que también es una tabla y las dos formas tiran en direcciones opuestas. Elige el registro activo a propósito para modelos que seguirán cerca de sus tablas, y vigila las señales de que ya se te ha quedado pequeño: clases de modelo gordas, pruebas que necesitan una base de datos para reglas de negocio puras y trucos de SQL para que los objetos encajen.

## Notas de implementación

- **Mantén los buscadores en la clase y la lógica en la instancia.** Métodos estáticos para las consultas, métodos de instancia para las reglas y la persistencia. Resiste la tentación de poner consultas no relacionadas en cualquier modelo que esté a mano.
- **Usa un supertipo de capa.** Implementa una sola vez `save`, `delete` y `find` genéricos, guiados por un nombre de tabla y una lista de columnas (una forma ligera de [Mapeo de metadatos](../mapeo-de-metadatos/)).
- **Cuidado con las consultas N+1.** Un bucle sobre 100 pedidos que lee `order.customer` puede disparar 100 consultas extra si las asociaciones se cargan de forma perezosa (consulta [Carga diferida](../carga-diferida/)). Los frameworks ofrecen carga anticipada, por ejemplo `includes` en Rails; úsala en las vistas de listas.
- **Ten cuidado con los callbacks.** Los hooks como «antes de guardar» y «después de confirmar» son cómodos, pero los efectos secundarios ocultos en ellos (enviar correos, llamar a otros servicios) son una fuente común de sorpresas. Para todo lo que vaya más allá de la fila misma, prefiere llamadas explícitas en una [Capa de servicio](../capa-de-servicio/).
- **Objetos duplicados para una fila.** Llamar dos veces a `Order.find(42)` da dos objetos independientes; actualizar ambos lleva a actualizaciones perdidas. Un [Mapa de identidad](../mapa-de-identidad/) o un [Bloqueo optimista fuera de línea](../bloqueo-optimista-fuera-de-línea/) resuelven esto cuando importa.
- **Cómo salir.** Cuando un modelo supera al patrón, extrae primero las reglas de negocio a clases simples, conserva el registro activo como objeto de persistencia detrás de un [Repositorio](../repositorio/) y avanza poco a poco hacia un mapeador de datos.

## Usos conocidos

- La biblioteca Active Record de Ruby on Rails, nombrada por el patrón, es la implementación más conocida y moldeó la forma en que toda una generación de frameworks web gestiona la persistencia.
- El ORM Eloquent de Laravel para PHP sigue el patrón: los modelos extienden una clase base y exponen `save`, `delete` y métodos de consulta estáticos.
- El ORM de Django les da a las instancias de modelo `save()` y `delete()` y pone las consultas en un manager, lo que es un estilo de registro activo.
- TypeORM para TypeScript admite ambos estilos; las entidades que extienden `BaseEntity` obtienen métodos de registro activo, mientras que la alternativa usa repositorios al estilo del mapeador de datos.
- Yii, CakePHP y Sequelize también ofrecen modelos al estilo de registro activo.

## Patrones relacionados

- [Pasarela de datos de fila](../pasarela-de-datos-de-fila/): la misma forma de un objeto por fila sin lógica de dominio; agrégale reglas de negocio y se convierte en un registro activo.
- [Mapeador de datos](../mapeador-de-datos/): la principal alternativa, que separa por completo los objetos de dominio de la persistencia, a costa de más código.
- [Modelo de dominio](../modelo-de-dominio/): el registro activo es una forma de persistir un modelo de dominio simple; los modelos ricos normalmente necesitan un mapeador de datos.
- [Guion de transacción](../guion-de-transacción/): la alternativa procedimental cuando la lógica es demasiado delgada para merecer objetos.
- [Pasarela de datos de tabla](../pasarela-de-datos-de-tabla/): un objeto por tabla en lugar de uno por fila, sin lógica de dominio.
- [Campo de identidad](../campo-de-identidad/): cómo cada registro recuerda de qué fila vino.
- [Supertipo de capa](../supertipo-de-capa/): la clase base en la que se apoya la mayoría de las implementaciones de registro activo.
- [Repositorio](../repositorio/): una forma de ocultar las consultas del registro activo detrás de una interfaz parecida a una colección al migrar hacia un modelo más rico.

## Referencias y lecturas adicionales

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. El capítulo 10 define Active Record y lo contrasta con Row Data Gateway y Data Mapper. <https://martinfowler.com/books/eaa.html>
- Martin Fowler, «Active Record», Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/activeRecord.html>
- Martin Fowler, «OrmHate», martinfowler.com, 2012. Una visión equilibrada de lo que los mapeadores objeto-relacionales pueden y no pueden hacer. <https://martinfowler.com/bliki/OrmHate.html>
- Ruby on Rails Guides, «Active Record Basics». <https://guides.rubyonrails.org/active_record_basics.html>
- Ruby on Rails Guides, «Active Record Query Interface», incluida la carga anticipada para evitar las consultas N+1. <https://guides.rubyonrails.org/active_record_querying.html>
- Documentación de Laravel, «Eloquent: Getting Started». <https://laravel.com/docs/eloquent>
- Documentación de TypeORM, «Active Record vs Data Mapper». <https://typeorm.io/docs/guides/active-record-data-mapper/>
- Harry Percival y Bob Gregory, *Architecture Patterns with Python*, O'Reilly Media, 2020. El capítulo 2 explica por qué los autores mantienen su modelo de dominio independiente del ORM. <https://www.cosmicpython.com/book/chapter_02_repository.html>
- Wikipedia, «Active record pattern». <https://en.wikipedia.org/wiki/Active_record_pattern>
