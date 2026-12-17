---
title: Campo de identidad
slug: campo-de-identidad
category: enterprise-application
kind: pattern
summary: Guarda la clave primaria de la base de datos dentro de cada objeto en memoria, para que el objeto siempre sepa a qué fila pertenece.
aliases:
  - Campo de clave primaria
  - Identity Field
  - Primary Key Field
tags:
  - persistence
  - object-relational-mapping
  - identity
  - databases
  - orm
related:
  - mapa-de-identidad
  - mapeo-de-clave-foránea
  - entidad
  - objeto-de-valor
  - valor-incrustado
  - mapeador-de-datos
  - supertipo-de-capa
  - unidad-de-trabajo
---
# Campo de identidad

## Resumen

Un campo de identidad es un campo en un objeto de dominio que contiene la [clave primaria](https://en.wikipedia.org/wiki/Primary_key) de la fila de la base de datos de la que vino el objeto o en la que se guardará. Es el puente entre las dos nociones de identidad: la identidad por referencia en memoria y la identidad por clave en la base de datos. El patrón es diminuto; las decisiones a su alrededor (qué clave, de qué tipo, quién la genera y cuándo) le dan forma al resto de tu capa de persistencia.

## También conocido como

Campo de clave primaria (Primary Key Field). Las bibliotecas de mapeo objeto-relacional (ORM) suelen llamarlo la "propiedad id" o la "propiedad clave".

## Intención

Permitir que cada objeto persistente lleve suficiente información para encontrar, actualizar y referenciar su fila, de modo que guardar, cargar y enlazar objetos no sea ambiguo.

## Problema

Un objeto en memoria se identifica por su referencia: dos variables apuntan al mismo objeto o no. Una fila en una base de datos relacional se identifica por su clave. Cuando cargas una fila en un objeto, cambias el objeto y lo guardas, el guardado debe saber qué fila actualizar. Cuando un pedido hace referencia a un cliente en memoria, guardar el pedido requiere saber qué clave escribir en `orders.customer_id`. Sin la clave guardada en algún lugar, el código de persistencia no tiene de dónde agarrarse.

Guardarla es fácil. Elegirla no. Piensa en una tienda que identificaba a sus clientes por su dirección de correo porque "los correos son únicos". Luego una clienta cambia su correo. Cada pedido, sesión, reseña y evento de analítica que guardó el correo anterior debe actualizarse, y la exportación al sistema del almacén ya usó el anterior. O piensa en una tienda que depende de la base de datos para generar las claves al insertar: un pedido creado en memoria no tiene id hasta que se guarda, así que no puede ponerse en un [Mapa de identidad](../mapa-de-identidad/), las líneas de pedido creadas junto con él no pueden referenciarlo, y la API no puede devolver su id hasta después de un viaje de ida y vuelta.

## Contexto y fuerzas

- **Las filas necesitan claves estables.** Una clave que cambia obliga a actualizaciones en cascada en cada tabla y sistema que la referencia.
- **Las claves con significado son tentadoras.** Los números de pedido, las direcciones de correo y los códigos de producto ya parecen únicos, pero el significado de negocio tiende a cambiar.
- **La generación tiene que ocurrir en algún lugar.** En la base de datos (autoincremento, secuencias), en la aplicación ([identificadores únicos universales](https://en.wikipedia.org/wiki/Universally_unique_identifier), o UUIDs) o en un esquema híbrido.
- **Los objetos nuevos necesitan identidad pronto.** Una [Unidad de trabajo](../unidad-de-trabajo/) y un mapa de identidad funcionan mejor cuando los ids existen antes de insertar.
- **El tamaño y el orden de la clave afectan el rendimiento.** Las claves aleatorias de 128 bits fragmentan los índices B-tree; los enteros secuenciales de 64 bits son compactos, pero revelan cuántas filas hay y necesitan coordinación.
- **Algunas tablas tienen claves compuestas.** Las tablas de unión y las filas dependientes a menudo se identifican por dos o más columnas.

## Solución

Agrega a cada clase persistente un campo que contenga la clave primaria de la fila. El mapeador lo lee al cargar, lo escribe al insertar y lo usa en la cláusula `WHERE` al actualizar o eliminar. Luego toma cuatro decisiones de forma deliberada:

1. **Clave con o sin significado.** Una [clave natural](https://en.wikipedia.org/wiki/Natural_key) lleva significado de negocio (un correo, un ISBN). Una [clave sustituta](https://en.wikipedia.org/wiki/Surrogate_key) no tiene ninguno y existe solo para identificar la fila. Prefiere las claves sustitutas para la identidad y haz cumplir la unicidad natural con restricciones de unicidad separadas, para que los datos de negocio puedan cambiar sin tocar la identidad.
2. **Clave simple o compuesta.** Una sola columna es lo más fácil para los mapeadores, los mapas de identidad y las claves foráneas. Las claves compuestas convienen a las tablas de unión y a las filas que solo existen dentro de un padre, como la línea 3 del pedido 42; represéntalas con un pequeño objeto clave.
3. **Tipo de clave.** Los enteros de 64 bits son compactos y rápidos. Los UUIDs pueden generarse en cualquier lugar sin coordinación. Los UUIDs ordenados por tiempo (versión 7 en el RFC 9562) conservan la mayor parte de la localidad de índice de los enteros.
4. **Quién la genera y cuándo.** Las claves generadas por la base de datos llegan solo después de insertar. Las claves generadas por la aplicación existen desde la construcción. El [algoritmo Hi/Lo](https://en.wikipedia.org/wiki/Hi/Lo_algorithm) es un híbrido: la aplicación reserva un bloque de enteros de la base de datos y los reparte localmente.

Los participantes son:

- **Entidad**: el objeto de dominio con un campo de identidad. En términos del diseño guiado por el dominio, esto es lo que lo hace una [Entidad](../entidad/) y no un [Objeto de valor](../objeto-de-valor/).
- **Clave**: un primitivo, un tipo con marca o un objeto clave para las claves compuestas.
- **Generador de claves**: la base de datos, una secuencia, una función de UUID o un asignador hi/lo.
- **Mapeador**: lee y escribe la clave y la usa para actualizaciones, eliminaciones y búsquedas en el mapa de identidad.

El campo de identidad es la base de varios patrones vecinos. [Mapeo de clave foránea](../mapeo-de-clave-foránea/) guarda el campo de identidad de otro objeto para representar una referencia. [Mapa de identidad](../mapa-de-identidad/) indexa los objetos cargados por él. [Valor incrustado](../valor-incrustado/) es el caso opuesto: un objeto guardado en la fila de su dueño sin un campo de identidad propio.

## Estructura

```mermaid
classDiagram
    class Entity~TId~ {
        <<abstract>>
        +id: TId
        +equals(other) boolean
    }
    class Order {
        +id: OrderId
        +customerId: CustomerId
        +lines: OrderLine[]
    }
    class OrderLine {
        +key: OrderLineKey
        +sku: string
        +quantity: number
    }
    class OrderLineKey {
        +orderId: OrderId
        +lineNo: number
    }
    Entity <|-- Order
    Order *-- OrderLine
    OrderLine --> OrderLineKey
```

Un [Supertipo de capa](../supertipo-de-capa/) contiene el campo de identidad y la igualdad basada en la identidad para todas las entidades. `Order` usa una clave sustituta simple generada en la aplicación. `OrderLine` es una fila dependiente con una clave compuesta formada por el id de su padre y un número de línea. El campo `customerId` es un mapeo de clave foránea que hace referencia al campo de identidad de otra entidad.

## Ejemplo

Los tipos string con marca evitan que se pase un `OrderId` donde se espera un `CustomerId`, sin costo en tiempo de ejecución. Las claves se generan en la aplicación como UUIDs ordenados por tiempo, así que cada objeto tiene su id desde el momento en que se construye.

```typescript
// ids.ts
declare const brand: unique symbol;
type Id<Tag extends string> = string & { readonly [brand]: Tag };

export type OrderId = Id<"Order">;
export type CustomerId = Id<"Customer">;

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

// Time-ordered UUID (version 7, RFC 9562): 48-bit Unix milliseconds, then random bits.
export function uuidv7(nowMs: number = Date.now()): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  let ts = BigInt(nowMs);
  for (let i = 5; i >= 0; i--) {
    bytes[i] = Number(ts & 0xffn);
    ts >>= 8n;
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x70; // version 7
  bytes[8] = (bytes[8] & 0x3f) | 0x80; // RFC variant
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function parseId<T extends string>(kind: string, raw: string): T {
  if (!UUID_PATTERN.test(raw)) throw new Error(`Invalid ${kind} id: ${raw}`);
  return raw as T;
}

export const OrderId = {
  next: (): OrderId => uuidv7() as OrderId,
  parse: (raw: string): OrderId => parseId<OrderId>("order", raw),
};

export const CustomerId = {
  parse: (raw: string): CustomerId => parseId<CustomerId>("customer", raw),
};
```

Un supertipo de capa le da a cada entidad su campo de identidad y una igualdad basada en la identidad. La línea de pedido tiene una clave compuesta representada por un pequeño objeto de valor.

```typescript
// domain.ts
import { OrderId, type CustomerId } from "./ids";

export abstract class Entity<TId> {
  protected constructor(readonly id: TId) {}

  equals(other: Entity<TId>): boolean {
    return other.constructor === this.constructor && this.idEquals(other.id);
  }

  protected idEquals(otherId: TId): boolean {
    return this.id === otherId;
  }
}

export class OrderLineKey {
  constructor(readonly orderId: OrderId, readonly lineNo: number) {}
  equals(other: OrderLineKey): boolean {
    return this.orderId === other.orderId && this.lineNo === other.lineNo;
  }
  toString(): string {
    return `${this.orderId}#${this.lineNo}`; // handy as an identity map key
  }
}

export class OrderLine extends Entity<OrderLineKey> {
  constructor(key: OrderLineKey, readonly sku: string, readonly quantity: number) {
    super(key);
  }
  protected override idEquals(otherId: OrderLineKey): boolean {
    return this.id.equals(otherId);
  }
}

export class Order extends Entity<OrderId> {
  private readonly lines: OrderLine[] = [];

  private constructor(id: OrderId, readonly customerId: CustomerId) {
    super(id);
  }

  static create(customerId: CustomerId): Order {
    return new Order(OrderId.next(), customerId); // id exists before any insert
  }

  static load(id: OrderId, customerId: CustomerId, lines: OrderLine[]): Order {
    const order = new Order(id, customerId);
    order.lines.push(...lines);
    return order;
  }

  addLine(sku: string, quantity: number): OrderLine {
    const line = new OrderLine(new OrderLineKey(this.id, this.lines.length + 1), sku, quantity);
    this.lines.push(line);
    return line;
  }

  get orderLines(): readonly OrderLine[] {
    return this.lines;
  }
}
```

El mapeador escribe las claves de forma explícita. Como los ids existen desde el principio, el pedido y sus líneas pueden insertarse en un solo lote sin leer de vuelta valores generados.

```typescript
// order-mapper.ts
import { CustomerId, OrderId } from "./ids";
import { Order, OrderLine, OrderLineKey } from "./domain";

interface Database {
  query<Row>(sql: string, params?: readonly unknown[]): Promise<Row[]>;
}

export class OrderMapper {
  constructor(private readonly db: Database) {}

  async insert(order: Order): Promise<void> {
    await this.db.query("INSERT INTO orders (id, customer_id) VALUES ($1, $2)", [order.id, order.customerId]);
    for (const line of order.orderLines) {
      await this.db.query(
        "INSERT INTO order_lines (order_id, line_no, sku, quantity) VALUES ($1, $2, $3, $4)",
        [line.id.orderId, line.id.lineNo, line.sku, line.quantity],
      );
    }
  }

  async findById(id: OrderId): Promise<Order | null> {
    const [row] = await this.db.query<{ customer_id: string }>("SELECT customer_id FROM orders WHERE id = $1", [id]);
    if (!row) return null;
    const lineRows = await this.db.query<{ line_no: number; sku: string; quantity: number }>(
      "SELECT line_no, sku, quantity FROM order_lines WHERE order_id = $1 ORDER BY line_no",
      [id],
    );
    const lines = lineRows.map((l) => new OrderLine(new OrderLineKey(id, l.line_no), l.sku, l.quantity));
    return Order.load(id, CustomerId.parse(row.customer_id), lines);
  }
}

// Usage
async function placeOrder(mapper: OrderMapper, rawCustomerId: string) {
  const order = Order.create(CustomerId.parse(rawCustomerId));
  order.addLine("SKU-BLUE-KETTLE", 1);
  order.addLine("SKU-TEA-SAMPLER", 3);
  await mapper.insert(order);
  return order.id; // known before the insert, safe to return to the client
}
```

El lado del esquema es sencillo: `orders.id` es una clave primaria `uuid`, `order_lines` tiene la clave primaria compuesta `(order_id, line_no)` con una clave foránea a `orders`, y cualquier identificador natural, como un número de pedido visible para el cliente, tiene su propia restricción de unicidad.

## Cuándo usarlo

- Todo objeto persistente que sea una entidad: cualquier cosa que actualices, elimines o referencies por identidad.
- Usas un [Mapeador de datos](../mapeador-de-datos/) o una [Unidad de trabajo](../unidad-de-trabajo/) y necesitas una forma confiable de hacer coincidir objetos con filas.
- Mantienes un [Mapa de identidad](../mapa-de-identidad/), que necesita una clave para indexar los objetos.
- Los objetos se referencian entre tablas, servicios, URLs o mensajes, y esas referencias deben seguir siendo válidas durante años.

## Cuándo no usarlo

- Para objetos de valor como dinero, direcciones o rangos de fechas. Se definen por sus atributos; guárdalos con [Valor incrustado](../valor-incrustado/) o [LOB serializado](../lob-serializado/) y no les des id.
- No expongas una clave natural con significado como campo de identidad cuando el valor de negocio puede cambiar (correos, números de teléfono, códigos de producto). Mantenla como un atributo ordinario con una restricción de unicidad.
- No uses ids enteros secuenciales en URLs públicas cuando filtran el volumen del negocio o permiten enumerar los registros de otros clientes. Usa un identificador público aleatorio u opaco.
- En modelos de lectura puros y reportes que nunca actualizan filas. Una columna id puede seguir siendo útil, pero no hay identidad que administrar.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Un vínculo sin ambigüedad entre el objeto y la fila para actualizaciones y eliminaciones | Mete un concepto de base de datos en cada objeto de dominio |
| Hace posibles los mapas de identidad, los mapeos de clave foránea y las cachés | Las malas elecciones de clave (con significado, mutables) son caras de deshacer |
| Las claves generadas por la aplicación dan identidad a los objetos antes de insertar | Los UUIDs aleatorios son más grandes y pueden fragmentar los índices |
| Las claves sustitutas permiten que los datos de negocio cambien libremente | Las claves sustitutas necesitan restricciones de unicidad separadas para la unicidad natural |
| Los objetos clave compuestos modelan fielmente las filas dependientes | Las claves compuestas complican los mapeadores, las claves foráneas y los mapas de identidad |

La tensión central está entre el significado y la estabilidad. Las claves que significan algo son cómodas ahora: son legibles, sirven también como identificadores de negocio y no necesitan generador. También atan la identidad a hechos de negocio que tarde o temprano cambian. Las claves sustitutas sin significado cuestan un poco más al principio (un generador, una restricción de unicidad extra) y nunca necesitan cambiar. Una segunda tensión está entre las claves generadas por la base de datos y las generadas por la aplicación: la base de datos garantiza la unicidad sin pensarlo, mientras que la aplicación obtiene la identidad antes y evita viajes de ida y vuelta. Para la mayoría de los sistemas nuevos, una clave sustituta ordenada por tiempo y generada por la aplicación es el valor por defecto pragmático.

## Notas de implementación

- **Trata los ids como inmutables.** Haz el campo de solo lectura después de la construcción. Cambiar un id equivale a un objeto nuevo.
- **Usa ids tipados.** Los tipos con marca o las clases envoltorio diminutas detectan en tiempo de compilación "se pasó un id de cliente donde iba un id de pedido".
- **Decide cómo se detecta lo "nuevo".** Con claves generadas por la base de datos, un id nulo a menudo significa "todavía no insertado". Con claves de la aplicación, rastrea por separado si es nuevo, por ejemplo mediante la [Unidad de trabajo](../unidad-de-trabajo/).
- **Cuida la localidad del índice.** Los UUIDs aleatorios de versión 4 dispersan las inserciones por todo un B-tree; los esquemas ordenados por tiempo, como UUID versión 7 o los [Snowflake IDs](https://en.wikipedia.org/wiki/Snowflake_ID), mantienen juntas las inserciones recientes.
- **Alcance de la unicidad de la clave.** Lo normal son claves únicas por tabla. Las claves únicas en toda la base de datos (o en todo el sistema) simplifican los mapas de identidad, las bitácoras de auditoría y la fusión de datos de varias fuentes.
- **Mantén honesta la igualdad.** Dos entidades con el mismo tipo e id son la misma entidad. Las entidades sin guardar con claves generadas por la base de datos todavía no tienen id, así que compáralas por referencia.

## Usos conocidos

- JPA e Hibernate marcan el campo de identidad con `@Id`, admiten estrategias de generación como columnas de identidad, secuencias y asignadores basados en tablas, y modelan las claves compuestas con `@EmbeddedId` o `@IdClass`.
- Entity Framework Core trata por convención como clave una propiedad llamada `Id` (o `<Type>Id`) y admite claves compuestas y estrategias de generación de valores, incluido hi/lo en SQL Server.
- Active Record de Ruby on Rails usa por defecto una columna `id` y admite claves primarias compuestas en versiones recientes.
- PostgreSQL ofrece columnas de identidad y secuencias para las claves generadas por la base de datos, y un tipo `uuid` para las generadas por la aplicación.

## Patrones relacionados

- [Mapa de identidad](../mapa-de-identidad/): indexa los objetos cargados por el campo de identidad para garantizar un objeto por fila.
- [Mapeo de clave foránea](../mapeo-de-clave-foránea/): representa una referencia guardando el campo de identidad de otro objeto.
- [Entidad](../entidad/): el concepto del diseño guiado por el dominio que los campos de identidad implementan en la persistencia.
- [Objeto de valor](../objeto-de-valor/): el tipo de objeto opuesto, definido por sus atributos y guardado sin campo de identidad.
- [Valor incrustado](../valor-incrustado/): mapea un objeto de valor a la fila de su dueño, sin clave propia.
- [Supertipo de capa](../supertipo-de-capa/): un hogar natural para el campo de identidad y la igualdad basada en la identidad.
- [Mapeador de datos](../mapeador-de-datos/): lee y escribe la clave y la usa para dirigir actualizaciones y eliminaciones.
- [Unidad de trabajo](../unidad-de-trabajo/): se beneficia de claves que existen antes de insertar, para que los objetos nuevos puedan referenciarse entre sí.

## Referencias y lecturas adicionales

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. El capítulo 12 define Identity Field y discute las claves con y sin significado, las claves compuestas y la generación de claves. <https://martinfowler.com/books/eaa.html>
- Martin Fowler, "Identity Field", Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/identityField.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. Las entidades y la identidad. <https://www.domainlanguage.com/ddd/>
- K. Davis, B. Peabody y P. Leach, "Universally Unique IDentifiers (UUIDs)", RFC 9562, IETF, 2024. Define la versión 7 de UUID. <https://www.rfc-editor.org/rfc/rfc9562>
- Microsoft, "Keys", documentación de Entity Framework Core. <https://learn.microsoft.com/en-us/ef/core/modeling/keys>
- Microsoft, "Generated Values", documentación de Entity Framework Core. <https://learn.microsoft.com/en-us/ef/core/modeling/generated-properties>
- Hibernate ORM User Guide, secciones sobre identificadores y generadores. <https://docs.hibernate.org/orm/current/userguide/html_single/>
- Wikipedia, "Surrogate key". <https://en.wikipedia.org/wiki/Surrogate_key>
- Wikipedia, "Hi/Lo algorithm". <https://en.wikipedia.org/wiki/Hi/Lo_algorithm>
