---
title: Objeto de consulta
slug: objeto-de-consulta
category: enterprise-application
kind: pattern
summary: Representa una consulta a la base de datos como un objeto construido con términos del dominio, que luego puede traducirse a sí mismo a SQL o a otro lenguaje de consulta.
aliases:
  - Objeto de criterios
  - Consulta por criterios
  - Query Object
  - Criteria Object
  - Criteria Query
tags:
  - object-relational-mapping
  - persistence
  - querying
  - domain-specific-language
related:
  - repositorio
  - especificación
  - intérprete
  - mapeo-de-metadatos
  - mapeador-de-datos
  - interfaz-fluida
  - constructor
  - compuesto
---
# Objeto de consulta

## Resumen

Un objeto de consulta es un objeto que representa una consulta a la base de datos en términos del modelo de dominio: campos, comparaciones, combinaciones, orden y paginación. Quienes llaman lo construyen componiendo criterios, y el objeto de consulta se convierte a sí mismo en SQL (o en una consulta de documentos, o en una llamada a una API) solo en el último momento. Permite que el resto de la aplicación le haga preguntas a la base de datos sin escribir cadenas SQL ni conocer los nombres de tablas y columnas.

## También conocido como

Objeto de criterios (Criteria Object), consulta por criterios (Criteria Query). Hibernate y la Jakarta Persistence API llaman a sus versiones Criteria API; los árboles de expresiones de LINQ (Language Integrated Query) de .NET son un pariente a nivel del lenguaje.

## Intención

Permitir que el código exprese consultas con el vocabulario del dominio, como objetos componibles, y mantener en un solo lugar la traducción al lenguaje de consulta de la base de datos.

## Problema

Gestionas el back office de una tienda en línea. La pantalla de búsqueda de pedidos tiene una docena de filtros opcionales: estado, total mínimo, fecha de realización posterior a, correo del cliente que contiene, país de envío y unos cuantos más. Cada combinación produce una cláusula `WHERE` distinta.

La primera versión concatena cadenas: `if (filters.status) sql += " AND status = '" + filters.status + "'"`. Funciona hasta que alguien busca a un cliente llamado O'Brien y la consulta se rompe, que es también cuando te das cuenta de que siempre fue un hueco de [inyección SQL](https://en.wikipedia.org/wiki/SQL_injection). La segunda versión usa marcadores de posición, pero ahora el código es una maraña de contadores de índices, los nombres de columnas (`total_cents`, `placed_at`, `ship_country`) están dispersos por la capa de servicio, y cuando el equipo de base de datos renombra `ship_country` a `shipping_country_code`, te toca buscar literales de cadena por toda la base de código.

Luego el equipo de informes quiere los mismos filtros para una exportación CSV, y la herramienta de atención al cliente quiere «pedidos de este cliente que siguen abiertos», que es otra vez la misma lógica. Cada copia del código que monta cadenas se desvía un poco. Lo que necesitas es una forma de describir «pedidos pendientes o pagados, de más de 100 dólares, realizados este mes» como un valor, pasarlo de un lado a otro, reutilizarlo, probarlo, y dejar que una sola pieza de código lo convierta en SQL correcto.

## Contexto y fuerzas

- **Las consultas se montan de forma dinámica.** Los filtros opcionales, los órdenes elegidos por la persona usuaria y la paginación significan que el texto SQL no se conoce hasta el tiempo de ejecución.
- **Las cadenas SQL son frágiles.** Las cadenas montadas a mano invitan a bugs de inyección, errores tipográficos y desajustes de marcadores de posición que solo aparecen cuando se ejecuta una consulta.
- **Quienes llaman piensan en términos del dominio.** La capa de servicio sabe de «pedidos» y de «total», no de `orders.total_cents`.
- **El conocimiento del esquema debería estar en un solo lugar.** Los nombres de columnas dispersos por el código convierten cada renombre en una caza.
- **Las consultas deberían poder reutilizarse y probarse.** Los mismos criterios deberían servir a una pantalla, una exportación y una prueba, idealmente sin una base de datos.
- **La abstracción puede tener fugas o costar.** Un lenguaje de consulta propio puede ocultar qué SQL se ejecuta realmente, y nunca cubre todo lo que puede hacer SQL.

## Solución

Modela una consulta como un árbol de objetos. Los criterios hoja comparan un campo del dominio con un valor (`total >= 10000`, `status in (pending, paid)`). Los criterios compuestos combinan otros con `and` y `or`. El objeto de consulta contiene los criterios más el orden y la paginación, y expone un método que convierte todo el árbol en una cadena de consulta con parámetros enlazados. Los nombres de los campos son nombres del dominio; el objeto de consulta usa información de mapeo, a menudo de un [Mapeo de metadatos](../mapeo-de-metadatos/), para traducirlos a columnas.

Es el patrón [Intérprete](../intérprete/) aplicado a las consultas: el árbol de criterios es la sintaxis abstracta, y convertirlo a SQL es una interpretación. Como el árbol son solo datos, puedes agregar otras interpretaciones, como evaluarlo contra objetos en memoria para pruebas o caché.

Los participantes son:

- **Criterio**: una condición hoja sobre un campo, o un compuesto que combina otros criterios (un [Compuesto](../compuesto/)).
- **Objeto de consulta**: contiene los criterios, el orden y la paginación; ofrece una [Interfaz fluida](../interfaz-fluida/) para construirlos.
- **Mapeo de campos**: traduce nombres de campos del dominio a nombres de columnas.
- **Renderizador**: recorre el árbol de criterios y produce el texto de la consulta más los parámetros. A menudo es un método de la propia consulta.
- **Ejecutor**: normalmente un [Repositorio](../repositorio/) o un [Mapeador de datos](../mapeador-de-datos/), que ejecuta la consulta generada y convierte las filas en objetos de dominio.

## Estructura

```mermaid
classDiagram
    class Query~T~ {
        +where(criterion) Query
        +orderBy(field, direction) Query
        +page(number, size) Query
        +toSql(table, columns) SqlText
        +matches(entity: T) boolean
    }
    class Criterion~T~ {
        <<union>>
    }
    class Comparison {
        field
        op
        value
    }
    class InList {
        field
        values
    }
    class Junction {
        op: and or
        criteria
    }
    class OrderRepository {
        +search(query) Order[]
    }
    Query o-- Criterion
    Criterion <|-- Comparison
    Criterion <|-- InList
    Criterion <|-- Junction
    Junction o-- Criterion
    OrderRepository --> Query : renders and runs
```

Quien llama construye una `Query` agregando criterios en términos del dominio. Una `Junction` contiene otros criterios, así que las condiciones `and` y `or` anidadas arbitrariamente forman un árbol. El repositorio le pide a la consulta que se genere contra una tabla y un mapa de campos a columnas, ejecuta el texto resultante con sus parámetros y mapea las filas de vuelta a pedidos. El mismo árbol puede evaluarse directamente contra objetos con `matches`.

## Ejemplo

Empieza con el tipo de dominio y los criterios. Las funciones auxiliares usan el sistema de tipos para que `gte("totalCents", "lots")` o `eq("stauts", "paid")` no compilen.

```typescript
export type OrderStatus = "pending" | "paid" | "shipped" | "cancelled";

export interface Order {
  id: string;
  customerEmail: string;
  status: OrderStatus;
  totalCents: number;
  shippingCountry: string;
  placedAt: Date;
}

type Field<T> = keyof T & string;
type Scalar = string | number | boolean | Date;

export type Criterion<T> =
  | { kind: "compare"; field: Field<T>; op: "=" | "<>" | ">" | ">=" | "<" | "<="; value: Scalar }
  | { kind: "in"; field: Field<T>; values: readonly Scalar[] }
  | { kind: "contains"; field: Field<T>; text: string }
  | { kind: "junction"; op: "AND" | "OR"; criteria: readonly Criterion<T>[] };

export const eq = <T, K extends Field<T>>(field: K, value: T[K] & Scalar): Criterion<T> =>
  ({ kind: "compare", field, op: "=", value });
export const gte = <T, K extends Field<T>>(field: K, value: T[K] & Scalar): Criterion<T> =>
  ({ kind: "compare", field, op: ">=", value });
export const lt = <T, K extends Field<T>>(field: K, value: T[K] & Scalar): Criterion<T> =>
  ({ kind: "compare", field, op: "<", value });
export const isIn = <T, K extends Field<T>>(field: K, values: readonly (T[K] & Scalar)[]): Criterion<T> =>
  ({ kind: "in", field, values });
export const contains = <T, K extends Field<T>>(field: K, text: string): Criterion<T> =>
  ({ kind: "contains", field, text });
export const anyOf = <T>(...criteria: Criterion<T>[]): Criterion<T> =>
  ({ kind: "junction", op: "OR", criteria });
```

El objeto de consulta reúne criterios, orden y paginación, y conoce dos interpretaciones: la generación de SQL y la evaluación en memoria.

```typescript
export type ColumnMap<T> = Record<Field<T>, string>;
export interface SqlText {
  text: string;
  params: unknown[];
}

export class Query<T> {
  private readonly criteria: Criterion<T>[] = [];
  private readonly ordering: { field: Field<T>; direction: "ASC" | "DESC" }[] = [];
  private limit?: number;
  private offset = 0;

  where(criterion: Criterion<T>): this {
    this.criteria.push(criterion);
    return this;
  }

  orderBy(field: Field<T>, direction: "ASC" | "DESC" = "ASC"): this {
    this.ordering.push({ field, direction });
    return this;
  }

  page(pageNumber: number, pageSize: number): this {
    this.limit = pageSize;
    this.offset = (Math.max(pageNumber, 1) - 1) * pageSize;
    return this;
  }

  toSql(table: string, columns: ColumnMap<T>): SqlText {
    const params: unknown[] = [];
    const bind = (value: unknown) => `$${params.push(value)}`;

    const render = (c: Criterion<T>): string => {
      switch (c.kind) {
        case "compare":
          return `${columns[c.field]} ${c.op} ${bind(c.value)}`;
        case "in":
          return c.values.length ? `${columns[c.field]} = ANY(${bind(c.values)})` : "FALSE";
        case "contains":
          return `${columns[c.field]} ILIKE ${bind(`%${c.text.replace(/[\\%_]/g, "\\$&")}%`)}`;
        case "junction":
          return c.criteria.length
            ? `(${c.criteria.map(render).join(` ${c.op} `)})`
            : c.op === "AND" ? "TRUE" : "FALSE";
      }
    };

    let text = `SELECT * FROM ${table}`;
    if (this.criteria.length) text += ` WHERE ${this.criteria.map(render).join(" AND ")}`;
    if (this.ordering.length) {
      text += ` ORDER BY ${this.ordering.map((o) => `${columns[o.field]} ${o.direction}`).join(", ")}`;
    }
    if (this.limit !== undefined) text += ` LIMIT ${bind(this.limit)} OFFSET ${bind(this.offset)}`;
    return { text, params };
  }

  // A second interpretation of the same tree, for in-memory fakes and caches.
  matches(entity: T): boolean {
    const test = (c: Criterion<T>): boolean => {
      if (c.kind === "junction") {
        return c.op === "AND" ? c.criteria.every(test) : c.criteria.some(test);
      }
      const actual = entity[c.field] as unknown;
      switch (c.kind) {
        case "in":
          return c.values.some((v) => sameValue(actual, v));
        case "contains":
          return String(actual).toLowerCase().includes(c.text.toLowerCase());
        case "compare":
          return compare(actual, c.op, c.value);
      }
    };
    return this.criteria.every(test);
  }
}

const comparable = (v: unknown) => (v instanceof Date ? v.getTime() : v) as string | number | boolean;
const sameValue = (a: unknown, b: unknown) => comparable(a) === comparable(b);

function compare(a: unknown, op: string, b: unknown): boolean {
  const [x, y] = [comparable(a), comparable(b)];
  switch (op) {
    case "=": return x === y;
    case "<>": return x !== y;
    case ">": return x > y;
    case ">=": return x >= y;
    case "<": return x < y;
    default: return x <= y;
  }
}
```

El mapeo de columnas es el único lugar donde aparece el esquema. Un repositorio ejecuta la consulta:

```typescript
export interface Sql {
  query<Row>(text: string, params?: readonly unknown[]): Promise<Row[]>;
}

const orderColumns: ColumnMap<Order> = {
  id: "id",
  customerEmail: "customer_email",
  status: "status",
  totalCents: "total_cents",
  shippingCountry: "shipping_country_code",
  placedAt: "placed_at",
};

interface OrderRow {
  id: string;
  customer_email: string;
  status: OrderStatus;
  total_cents: number;
  shipping_country_code: string;
  placed_at: Date;
}

export class OrderRepository {
  constructor(private readonly db: Sql) {}

  async search(query: Query<Order>): Promise<Order[]> {
    const { text, params } = query.toSql("orders", orderColumns);
    const rows = await this.db.query<OrderRow>(text, params);
    return rows.map((r) => ({
      id: r.id,
      customerEmail: r.customer_email,
      status: r.status,
      totalCents: r.total_cents,
      shippingCountry: r.shipping_country_code,
      placedAt: r.placed_at,
    }));
  }
}
```

La pantalla de búsqueda traduce su formulario a una consulta, sin un solo nombre de columna ni fragmento de SQL:

```typescript
interface OrderSearchForm {
  statuses?: OrderStatus[];
  minTotalCents?: number;
  emailContains?: string;
  placedAfter?: Date;
  page?: number;
}

export function orderSearch(form: OrderSearchForm): Query<Order> {
  const q = new Query<Order>();
  if (form.statuses?.length) q.where(isIn<Order, "status">("status", form.statuses));
  if (form.minTotalCents !== undefined) q.where(gte<Order, "totalCents">("totalCents", form.minTotalCents));
  if (form.emailContains) q.where(contains<Order, "customerEmail">("customerEmail", form.emailContains));
  if (form.placedAfter) q.where(gte<Order, "placedAt">("placedAt", form.placedAfter));
  return q.orderBy("placedAt", "DESC").page(form.page ?? 1, 50);
}

const query = orderSearch({ statuses: ["pending", "paid"], minTotalCents: 10_000, emailContains: "o'brien" });
console.log(query.toSql("orders", orderColumns));
// { text: "SELECT * FROM orders WHERE status = ANY($1) AND total_cents >= $2
//          AND customer_email ILIKE $3 ORDER BY placed_at DESC LIMIT $4 OFFSET $5",
//   params: [["pending", "paid"], 10000, "%o'brien%", 50, 0] }

const results = await new OrderRepository(db).search(query);

// The same query object filters an in-memory list in a unit test:
const fixture: Order[] = [
  { id: "o1", customerEmail: "kate.obrien@example.com", status: "paid", totalCents: 12_500, shippingCountry: "IE", placedAt: new Date() },
];
console.log(new Query<Order>().where(anyOf<Order>(eq<Order, "status">("status", "paid"), lt<Order, "totalCents">("totalCents", 500))).matches(fixture[0]!));
```

El apóstrofo en el correo es inofensivo porque cada valor es un parámetro enlazado, y el renombre de la columna de país tocó una sola línea en `orderColumns`. Los argumentos de tipo explícitos están ahí solo porque las funciones auxiliares son genéricas sobre la entidad; en una base de código real los fijarías una sola vez, por ejemplo con un pequeño objeto `orderCriteria` cuyas funciones estén tipadas para `Order`.

## Cuándo usarlo

- Las consultas se construyen de forma dinámica a partir de filtros opcionales, opciones de orden y paginación, y la concatenación de cadenas se está volviendo insegura o ilegible.
- Quieres que quienes llaman consulten en términos del dominio y mantener en una sola capa los nombres de columnas y los detalles del dialecto SQL.
- Los mismos criterios deben ejecutarse en varios lugares: una pantalla, una exportación, un trabajo en segundo plano y las pruebas.
- Quieres en las pruebas un repositorio falso en memoria que respete las mismas consultas que la base de datos real.
- Estás construyendo un [Repositorio](../repositorio/) y quieres un método general `matching(query)` en lugar de una larga lista de buscadores de propósito específico.
- Apuntas a más de un back end (SQL más un índice de búsqueda, por ejemplo) y quieres una sola representación de consultas con varios renderizadores.

## Cuándo no usarlo

- Tus consultas son pocas y fijas. Un método de repositorio con nombre y una sentencia SQL parametrizada escrita a mano es más claro y más fácil de afinar.
- Ya usas un ORM o un constructor de consultas con una buena API de criterios, LINQ o un constructor con tipos seguros como Kysely. Usa eso en lugar de escribir el tuyo.
- Las consultas necesitan funciones de SQL más allá de los criterios simples: funciones de ventana, expresiones de tabla comunes recursivas, lateral joins, hints específicos del proveedor. Un lenguaje de consulta hecho en casa se quedará atrás, y el SQL directo es la opción honesta.
- El requisito es una regla de negocio («un pedido está vencido si...») evaluada sobre todo en memoria. Eso es [Especificación](../especificación/); un objeto de consulta puede generarla, pero el punto es la regla.
- Informes y analítica, donde las personas analistas necesitan SQL completo. Dales vistas y una conexión de solo lectura, no tu API de consultas del dominio.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Consultas expresadas en términos del dominio, independientes de los nombres de columnas | Otra abstracción que aprender; quienes desarrollan deben saber qué SQL produce |
| Parámetros enlazados por construcción, lo que elimina los bugs de inyección por montar cadenas | Nunca cubre todo SQL; las consultas complejas necesitan una salida de emergencia |
| Los criterios se componen, así que los filtros se reutilizan entre pantallas y trabajos | El SQL generado puede ser más difícil de afinar que el SQL escrito a mano |
| Un solo lugar que cambiar cuando cambia el esquema o el dialecto | Escribir un objeto de consulta completo es un trabajo grande; normalmente no deberías hacerlo |
| Las consultas son valores: fáciles de registrar, guardar en caché, probar y pasar de un lado a otro | Las interpretaciones en memoria y en SQL pueden no coincidir (collation, tratamiento de nulos, mayúsculas) |
| Varios renderizadores pueden apuntar a distintos back ends | La seguridad de tipos de los nombres de campos y los valores requiere un tipado genérico cuidadoso |

La tensión central está entre la abstracción y el acceso a todo el poder de la base de datos. Un objeto de consulta te da seguridad, reutilización y un vocabulario del dominio, y oculta la base de datos lo suficiente como para que olvides lo que está haciendo. El punto ideal es la gran clase de listas y búsquedas filtradas del día a día, donde los criterios son simples y la composición importa. Cuando una consulta necesita verdadero oficio de SQL, sal del objeto de consulta, escribe el SQL y dale un nombre en el repositorio. Fowler señala que un objeto de consulta completo es sofisticado de construir y que la mayoría de los equipos obtienen uno de una herramienta de mapeo en lugar de escribirlo. Ese consejo vale aún más hoy, cuando existen constructores de consultas y ORMs maduros en todos los lenguajes principales.

## Notas de implementación

- **Prefiere la inmutabilidad para reutilizar.** El ejemplo muta el objeto por brevedad. Si las consultas se comparten (una consulta base extendida por varias pantallas), haz que cada método constructor devuelva una instancia nueva para que quien llama no pueda cambiar la consulta de otro.
- **Haz que el renderizador conozca el dialecto.** La sintaxis de los marcadores de posición (`$1` frente a `?`), `ILIKE`, `= ANY(...)` y la sintaxis de paginación difieren entre bases de datos. Pon las decisiones de dialecto en el renderizador, no en los criterios.
- **Escapa los comodines en los patrones `LIKE`.** Los parámetros enlazados evitan la inyección, pero una persona usuaria que escribe `%` todavía cambia el significado de un patrón.
- **Vigila las dos interpretaciones.** Si evalúas las consultas en memoria para las pruebas, los resultados deben coincidir con la base de datos en sensibilidad a mayúsculas, comparaciones con nulos y zonas horarias. Conserva una prueba de integración que ejecute las mismas consultas contra una base de datos real.
- **Usa una lista blanca de campos ordenables y filtrables.** Tomar nombres de campos de los parámetros de la solicitud es seguro solo cuando se verifican contra el mapa de columnas, cosa que los campos tipados con `keyof` hacen en tiempo de compilación, pero no en la frontera HTTP.
- **Considera la consulta por ejemplo.** Para búsquedas simples por igualdad, un objeto de dominio parcial («pedidos con este estado y este país») puede servir como consulta, y el objeto de consulta construye los criterios a partir de sus campos no vacíos.
- **Registra el SQL generado.** Depurar un objeto de consulta sin ver lo que produce es adivinar.

## Usos conocidos

- La Criteria API de Hibernate y la Criteria API de Jakarta Persistence construyen consultas como grafos de objetos que se traducen a SQL.
- LINQ en .NET representa las consultas sobre `IQueryable` como árboles de expresiones, que Entity Framework Core traduce a SQL.
- El lenguaje de expresiones SQL de SQLAlchemy y su API de consultas del ORM componen objetos `select()` a partir de expresiones de columnas y los generan según el dialecto.
- Kysely y Knex.js son constructores de consultas de TypeScript y JavaScript que representan las consultas como objetos y las compilan a SQL con parámetros enlazados.
- Spring Data JPA admite la consulta por ejemplo y las especificaciones sobre la Criteria API de Jakarta Persistence.

## Patrones relacionados

- [Repositorio](../repositorio/): comúnmente acepta objetos de consulta (`matching(query)`) y los ejecuta; el repositorio es la colección, el objeto de consulta es la pregunta.
- [Especificación](../especificación/): un objeto de regla de dominio con `isSatisfiedBy`; un objeto de consulta puede generar SQL a partir de especificaciones, pero una especificación es ante todo un predicado de negocio.
- [Intérprete](../intérprete/): un objeto de consulta es un intérprete de un pequeño lenguaje de consulta, con la generación de SQL como una interpretación.
- [Mapeo de metadatos](../mapeo-de-metadatos/): proporciona la traducción de campos a columnas que permite que las consultas usen nombres del dominio.
- [Mapeador de datos](../mapeador-de-datos/): ejecuta la consulta generada y convierte las filas en objetos.
- [Compuesto](../compuesto/): los criterios `and` y `or` anidados forman un árbol compuesto.
- [Interfaz fluida](../interfaz-fluida/): el estilo habitual para construir consultas paso a paso.
- [Constructor](../constructor/): relacionado en su estilo de construcción; un constructor arma un producto, mientras que un objeto de consulta es en sí el producto y puede interpretarse a sí mismo.

## Referencias y lecturas adicionales

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. La entrada original del catálogo, incluida su relación con Interpreter y Query by Example. <https://martinfowler.com/books/eaa.html>
- Martin Fowler, «Query Object», Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/queryObject.html>
- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. Ver Interpreter y Composite.
- Eric Evans y Martin Fowler, «Specifications». El artículo que conecta los objetos de especificación con la generación de consultas. <https://martinfowler.com/apsupp/spec.pdf>
- Oracle, «Using the Criteria API to Create Queries», The Java EE 7 Tutorial. <https://docs.oracle.com/javaee/7/tutorial/persistence-criteria.htm>
- Microsoft, «Language Integrated Query (LINQ)», documentación de C#. <https://learn.microsoft.com/en-us/dotnet/csharp/linq/>
- Microsoft, «Querying Data», documentación de Entity Framework Core. <https://learn.microsoft.com/en-us/ef/core/querying/>
- Documentación de Kysely. <https://kysely.dev/>
- Wikipedia, «Query by Example». <https://en.wikipedia.org/wiki/Query_by_Example>
