---
title: Herencia de tabla concreta
slug: herencia-de-tabla-concreta
category: enterprise-application
kind: pattern
summary: Mapea una jerarquía de herencia a tablas relacionales con una tabla autocontenida por clase concreta, cada una con todos los campos que tiene esa clase, incluidos los heredados.
aliases:
  - Tabla por clase concreta
  - Tabla por tipo concreto
  - Herencia de tabla hoja
  - Concrete Table Inheritance
  - Table per Concrete Class
  - Table per Concrete Type
  - Leaf Table Inheritance
tags:
  - object-relational-mapping
  - persistence
  - inheritance
  - database-design
related:
  - herencia-de-tabla-por-clase
  - herencia-de-tabla-única
  - mapeador-de-datos
  - campo-de-identidad
  - mapeo-de-clave-foránea
  - mapeo-de-metadatos
  - objeto-de-consulta
---
# Herencia de tabla concreta

## Resumen

La herencia de tabla concreta guarda cada clase concreta de una jerarquía de herencia en su propia tabla, y cada una de esas tablas contiene todas las columnas que la clase necesita, incluidos los campos que hereda. Las superclases abstractas no tienen tabla. Leer o escribir un objeto toca exactamente una tabla, lo que hace rápido y simple el acceso a una sola clase, mientras que las preguntas que abarcan toda la jerarquía necesitan un `UNION`, y las reglas entre tablas, como las claves únicas, necesitan cuidado extra.

## También conocido como

Tabla por clase concreta (Table per Concrete Class) en Hibernate (`InheritanceType.TABLE_PER_CLASS`), tabla por tipo concreto (Table per Concrete Type, TPC) en Entity Framework Core y herencia de tabla hoja (Leaf Table Inheritance) en algunos textos. SQLAlchemy la llama herencia de tabla concreta.

## Intención

Representar cada clase concreta como una tabla completa e independiente, para que cada objeto viva exactamente en una fila y el caso común de trabajar con un tipo conocido no necesite joins ni columnas sin usar.

## Problema

Imagina una tienda que vende dos tipos muy distintos de producto. Los productos físicos tienen un peso, las dimensiones del paquete, una clase de envío y una ubicación en el almacén. Los productos digitales tienen una URL de descarga, un tamaño de archivo y una cantidad de licencias. Ambos comparten un SKU (unidad de mantenimiento de inventario), un nombre, un precio y un indicador de activo, así que en el código modelas un `Product` abstracto con `PhysicalProduct` y `DigitalProduct` debajo.

El servicio de preparación de pedidos solo trata con productos físicos: los recoge, los embala y los pesa, miles de veces por hora. El servicio de licencias solo trata con productos digitales. Ninguno quiere ver las filas ni las columnas del otro.

Con herencia de tabla única, ambos servicios leen una tabla `products` ancha llena de columnas vacías en la mitad de las filas, y no puedes hacer `weight_grams` `NOT NULL`. Con herencia de tabla por clase, cada búsqueda de preparación de pedidos hace join de `products` con `physical_products`, y cada inserción toca dos tablas. Ambos pagan un coste por un [polimorfismo](https://en.wikipedia.org/wiki/Polymorphism_(computer_science)) que estos servicios nunca usan.

Lo que quieres es que «un producto físico» sea una fila en una tabla, con cada columna con significado y restringida, y que el `Product` abstracto exista en el código sin forzar una tabla propia.

## Contexto y fuerzas

- **La mayor parte del acceso es por tipo concreto conocido.** Cada funcionalidad, pantalla o servicio trabaja con un tipo de objeto.
- **Cada tabla debería describirse por sí misma.** Cada columna se aplica a cada fila, así que las restricciones `NOT NULL` y `CHECK` son honestas.
- **Los joins y las escrituras en varias tablas agregan latencia y contención de bloqueos.** Evitarlos ayuda en las rutas críticas.
- **Algunas preguntas todavía abarcan la jerarquía.** Buscar por nombre, «¿este SKU ya está ocupado?» o un informe de precios de todo el sitio necesitan todos los productos.
- **La identidad debe ser única en toda la jerarquía.** Una línea de pedido que dice «producto 9f3c...» tiene que significar un solo producto, viva en la tabla que viva.
- **Los cambios en la superclase se propagan.** Un campo agregado a la clase abstracta debe agregarse a cada tabla concreta.

## Solución

Dale a cada clase concreta su propia tabla. En esa tabla van las columnas de los campos propios de la clase y de cada campo que hereda de sus superclases. Las clases abstractas no tienen tabla; sus campos aparecen, duplicados, en cada tabla concreta debajo de ellas. Un objeto es una fila en una tabla.

Para cargar un objeto cuya clase conoces, lee esa única tabla. Para cargar un objeto cuya clase no conoces, consulta todas las tablas concretas (normalmente con `UNION ALL` sobre las columnas compartidas), o guarda información suficiente en otro lugar, como en la fila que hace la referencia, para saber en qué tabla buscar.

Como no hay una tabla común, la base de datos no puede garantizar por sí sola que un identificador o un SKU sea único entre tablas. Eso se resuelve con claves que son únicas por construcción (UUIDs o una secuencia compartida), y con verificaciones en la aplicación o una pequeña tabla de claves compartida para las claves de negocio.

Los participantes son:

- **Tablas concretas**: una por clase concreta, cada una completa e independiente.
- **Clases abstractas**: existen solo en el código; sus campos se repiten en cada tabla concreta.
- **Mapeadores por clase**: normalmente un [Mapeador de datos](../mapeador-de-datos/) por clase concreta, cada uno trivialmente simple.
- **Buscador polimórfico**: un componente que responde las preguntas sobre toda la jerarquía consultando todas las tablas concretas y combinando los resultados.
- **Generador de claves**: la fuente de identificadores únicos en todas las tablas (consulta [Campo de identidad](../campo-de-identidad/)).

## Estructura

```mermaid
flowchart LR
    subgraph Code
        Product["Product (abstract)<br/>id, sku, name, priceCents, active"]
        Physical["PhysicalProduct<br/>weightGrams, shippingClass"]
        Digital["DigitalProduct<br/>downloadUrl, fileSizeBytes, licenseSeats"]
        Product --> Physical
        Product --> Digital
    end
    subgraph Database
        PT[("physical_products<br/>id, sku, name, price_cents, active,<br/>weight_grams, shipping_class")]
        DT[("digital_products<br/>id, sku, name, price_cents, active,<br/>download_url, file_size_bytes, license_seats")]
    end
    Physical -. "one row" .-> PT
    Digital -. "one row" .-> DT
```

`Product` no tiene tabla. `PhysicalProduct` se mapea a `physical_products`, que repite las columnas compartidas (`id`, `sku`, `name`, `price_cents`, `active`) junto a las suyas. `DigitalProduct` hace lo mismo en `digital_products`. Una consulta de preparación de pedidos lee una tabla sin joins. Una búsqueda en todo el catálogo lee ambas tablas y las combina, y solo las columnas compartidas se alinean en esa combinación.

## Ejemplo

El esquema repite las columnas compartidas en cada tabla. Una pequeña tabla `product_skus` hace cumplir la unicidad del SKU en toda la jerarquía, porque ninguna de las tablas concretas puede hacerlo sola.

```sql
CREATE TABLE product_skus (
  sku  text PRIMARY KEY,
  kind text NOT NULL CHECK (kind IN ('physical', 'digital'))
);

CREATE TABLE physical_products (
  id             uuid PRIMARY KEY,
  sku            text NOT NULL UNIQUE REFERENCES product_skus (sku),
  name           text NOT NULL,
  price_cents    integer NOT NULL CHECK (price_cents >= 0),
  active         boolean NOT NULL,
  weight_grams   integer NOT NULL CHECK (weight_grams > 0),
  shipping_class text NOT NULL
);

CREATE TABLE digital_products (
  id              uuid PRIMARY KEY,
  sku             text NOT NULL UNIQUE REFERENCES product_skus (sku),
  name            text NOT NULL,
  price_cents     integer NOT NULL CHECK (price_cents >= 0),
  active          boolean NOT NULL,
  download_url    text NOT NULL,
  file_size_bytes bigint NOT NULL,
  license_seats   integer NOT NULL CHECK (license_seats > 0)
);
```

Las clases de dominio:

```typescript
export type ProductKind = "physical" | "digital";
export type ShippingClass = "letter" | "parcel" | "freight";

export interface ProductFields {
  id: string;
  sku: string;
  name: string;
  priceCents: number;
  active: boolean;
}

export abstract class Product {
  abstract readonly kind: ProductKind;
  constructor(readonly fields: ProductFields) {}
}

export class PhysicalProduct extends Product {
  readonly kind = "physical";
  constructor(fields: ProductFields, readonly weightGrams: number, readonly shippingClass: ShippingClass) {
    super(fields);
  }
}

export class DigitalProduct extends Product {
  readonly kind = "digital";
  constructor(
    fields: ProductFields,
    readonly downloadUrl: string,
    readonly fileSizeBytes: number,
    readonly licenseSeats: number,
  ) {
    super(fields);
  }
}
```

Cada clase concreta tiene un mapeador simple de una sola tabla. Una clase base compartida gestiona las columnas heredadas para que no se escriban dos veces.

```typescript
export interface Sql {
  query<Row>(text: string, params?: readonly unknown[]): Promise<Row[]>;
  transaction<T>(work: (tx: Sql) => Promise<T>): Promise<T>;
}

interface ProductRow {
  id: string;
  sku: string;
  name: string;
  price_cents: number;
  active: boolean;
}

const fieldsFrom = (row: ProductRow): ProductFields => ({
  id: row.id,
  sku: row.sku,
  name: row.name,
  priceCents: row.price_cents,
  active: row.active,
});

abstract class ConcreteProductMapper<T extends Product, Row extends ProductRow> {
  protected abstract readonly table: string;
  protected abstract readonly kind: ProductKind;
  protected abstract ownColumns(product: T): Record<string, unknown>;
  protected abstract load(row: Row): T;

  constructor(protected readonly db: Sql) {}

  async insert(product: T): Promise<void> {
    const f = product.fields;
    const columns: Record<string, unknown> = {
      id: f.id, sku: f.sku, name: f.name, price_cents: f.priceCents, active: f.active,
      ...this.ownColumns(product),
    };
    const names = Object.keys(columns);
    const placeholders = names.map((_, i) => `$${i + 1}`).join(", ");
    await this.db.transaction(async (tx) => {
      await tx.query("INSERT INTO product_skus (sku, kind) VALUES ($1, $2)", [f.sku, this.kind]);
      await tx.query(
        `INSERT INTO ${this.table} (${names.join(", ")}) VALUES (${placeholders})`,
        Object.values(columns),
      );
    });
  }

  async findById(id: string): Promise<T | undefined> {
    const [row] = await this.db.query<Row>(`SELECT * FROM ${this.table} WHERE id = $1`, [id]);
    return row ? this.load(row) : undefined;
  }

  async findActive(): Promise<T[]> {
    const rows = await this.db.query<Row>(`SELECT * FROM ${this.table} WHERE active ORDER BY name`);
    return rows.map((row) => this.load(row));
  }
}

interface PhysicalRow extends ProductRow {
  weight_grams: number;
  shipping_class: ShippingClass;
}

export class PhysicalProductMapper extends ConcreteProductMapper<PhysicalProduct, PhysicalRow> {
  protected readonly table = "physical_products";
  protected readonly kind = "physical";
  protected ownColumns(p: PhysicalProduct) {
    return { weight_grams: p.weightGrams, shipping_class: p.shippingClass };
  }
  protected load(row: PhysicalRow) {
    return new PhysicalProduct(fieldsFrom(row), row.weight_grams, row.shipping_class);
  }
}

interface DigitalRow extends ProductRow {
  download_url: string;
  file_size_bytes: string; // bigint arrives as a string from most drivers
  license_seats: number;
}

export class DigitalProductMapper extends ConcreteProductMapper<DigitalProduct, DigitalRow> {
  protected readonly table = "digital_products";
  protected readonly kind = "digital";
  protected ownColumns(p: DigitalProduct) {
    return { download_url: p.downloadUrl, file_size_bytes: p.fileSizeBytes, license_seats: p.licenseSeats };
  }
  protected load(row: DigitalRow) {
    return new DigitalProduct(fieldsFrom(row), row.download_url, Number(row.file_size_bytes), row.license_seats);
  }
}
```

Las preguntas sobre toda la jerarquía pasan por un buscador aparte que une con union las columnas compartidas y luego, si hace falta, delega en el mapeador concreto correcto:

```typescript
export interface ProductSummary extends ProductFields {
  kind: ProductKind;
}

export class ProductCatalog {
  constructor(
    private readonly db: Sql,
    private readonly physical: PhysicalProductMapper,
    private readonly digital: DigitalProductMapper,
  ) {}

  async search(term: string, limit = 20): Promise<ProductSummary[]> {
    const rows = await this.db.query<ProductRow & { kind: ProductKind }>(
      `SELECT id, sku, name, price_cents, active, 'physical' AS kind FROM physical_products
         WHERE active AND name ILIKE $1
       UNION ALL
       SELECT id, sku, name, price_cents, active, 'digital' AS kind FROM digital_products
         WHERE active AND name ILIKE $1
       ORDER BY name
       LIMIT $2`,
      [`%${term}%`, limit],
    );
    return rows.map((row) => ({ ...fieldsFrom(row), kind: row.kind }));
  }

  async load(summary: ProductSummary): Promise<Product | undefined> {
    return summary.kind === "physical"
      ? this.physical.findById(summary.id)
      : this.digital.findById(summary.id);
  }
}
```

En uso, el servicio de preparación de pedidos toca una tabla y nada más, mientras que la búsqueda de la tienda paga por la unión:

```typescript
const physical = new PhysicalProductMapper(db);
const digital = new DigitalProductMapper(db);
const catalog = new ProductCatalog(db, physical, digital);

await physical.insert(
  new PhysicalProduct(
    { id: crypto.randomUUID(), sku: "MUG-BLUE-12", name: "Blue mug", priceCents: 1_800, active: true },
    420,
    "parcel",
  ),
);

const shippable = await physical.findActive(); // one table, no joins
const hits = await catalog.search("mug");      // both tables, shared columns only
const first = hits[0] ? await catalog.load(hits[0]) : undefined;
console.log(shippable.length, first?.kind);
```

El nombre de la tabla en el mapeador viene de una constante, nunca de la entrada de la persona usuaria, así que la interpolación de cadenas es segura; cada valor sigue pasando por un parámetro enlazado para evitar la [inyección SQL](https://en.wikipedia.org/wiki/SQL_injection).

## Cuándo usarlo

- Casi todas las lecturas y escrituras apuntan a una clase concreta conocida, y las consultas sobre toda la jerarquía son raras o pueden ser más lentas.
- Las clases concretas comparten pocos campos y tienen muchos propios, así que una sola tabla estaría casi vacía.
- Distintos equipos o servicios son dueños de distintos tipos concretos y quieren tablas independientes que puedan indexar, particionar y migrar a su propio ritmo.
- La superclase es una comodidad para reutilizar código y no un concepto que otras tablas necesiten referenciar.
- Quieres la menor cantidad de piezas móviles por objeto: una fila, una tabla, un mapeador simple.

## Cuándo no usarlo

- Otras tablas necesitan una clave foránea a «cualquier producto» (líneas de pedido, reseñas, listas de deseos). Sin una tabla compartida no hay nada que referenciar; [Herencia de tabla por clase](../herencia-de-tabla-por-clase/) te da una.
- Las consultas polimórficas son comunes, como listar colecciones mixtas en un solo feed ordenado y paginado. Las uniones sobre muchas tablas son lentas de escribir, difíciles de indexar y penosas de paginar.
- La superclase cambia a menudo. Cada campo compartido nuevo es una migración en cada tabla concreta, y es fácil equivocarse.
- La jerarquía es pequeña y las subclases difieren en una o dos columnas. [Herencia de tabla única](../herencia-de-tabla-única/) es más simple y admite consultas polimórficas sin coste.
- Los objetos cambian de clase concreta durante su vida, lo que aquí significa mover una fila de una tabla a otra.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Un objeto es una fila en una tabla; sin joins para el acceso a una sola clase | Las consultas sobre toda la jerarquía necesitan `UNION ALL` entre todas las tablas concretas |
| Cada columna se aplica a cada fila, así que las restricciones son honestas | No hay una tabla única que referenciar, así que no son posibles las claves foráneas al tipo base |
| Cada tabla puede indexarse, particionarse y afinarse para su propia carga de trabajo | Los identificadores y las claves de negocio deben mantenerse únicos entre tablas por otros medios |
| Mapeadores simples, inserciones simples, sin transacciones de varias tablas para un objeto | Las columnas compartidas se duplican; un cambio en la superclase es una migración en cada tabla |
| Agregar una clase concreta agrega una tabla sin tocar las demás | Mover un objeto a otra clase implica mover su fila entre tablas |
| Las tablas son fáciles de entender para quienes las leen desde fuera | Los informes sobre «todos los productos» deben conocer cada tabla y mantenerse al día a medida que se agregan tablas |

La tensión central está entre el acceso rápido e independiente a cada tipo concreto y la capacidad de tratar la jerarquía como una sola cosa. La herencia de tabla concreta optimiza fuertemente lo primero: es el mapeo más simple posible cuando el código trabaja con una clase a la vez. Renuncia a la identidad compartida que facilita las referencias y las consultas entre tipos. Si te encuentras escribiendo el mismo `UNION` en varios lugares, o deseando una clave foránea a la clase base, la jerarquía se está usando de forma polimórfica más de lo que este patrón espera, y la herencia de tabla por clase o la de tabla única te servirán mejor.

## Notas de implementación

- **Haz que las claves primarias sean únicas entre tablas.** Usa UUIDs o una sola secuencia compartida de la base de datos para todas las tablas concretas. Los contadores de autoincremento separados por tabla repartirán el mismo `id` dos veces, y un [Mapa de identidad](../mapa-de-identidad/) indexado solo por `id` confundirá entonces dos objetos.
- **Protege explícitamente las claves de negocio.** Se necesita una pequeña tabla de claves (como `product_skus` arriba), un trigger o una verificación en un solo servicio para mantener únicos entre tablas valores como los SKUs.
- **Gestiona a propósito las referencias al tipo base.** Las opciones comunes son un par de columnas (`product_kind`, `product_id`) sin clave foránea impuesta por la base de datos, o una columna de clave foránea que admite nulos por cada tabla concreta con un `CHECK` de que exactamente una tenga valor. Ambas son soluciones alternativas, así que cuenta cuántas necesitas antes de elegir este patrón.
- **Mantén la unión en un solo lugar.** Pon las consultas sobre toda la jerarquía en un buscador o en una vista de base de datos, para que una tabla concreta nueva se agregue en un solo sitio. Selecciona solo las columnas compartidas, rellenando con `NULL` todo lo demás, y lista las columnas explícitamente en lugar de depender del orden de columnas de `SELECT *`.
- **Automatiza las columnas compartidas.** Un cambio de campo en la superclase debe llegar a cada tabla; genera las migraciones a partir de las definiciones de clase o de un [Mapeo de metadatos](../mapeo-de-metadatos/) en lugar de editar cada una a mano.
- **Conoce lo que trae integrado tu base de datos.** La herencia de tablas de PostgreSQL permite que una tabla padre consulte automáticamente a sus hijas, lo que se parece a este patrón, pero su documentación advierte que las restricciones de unicidad y las claves foráneas no abarcan a la padre y sus hijas.
- **Prueba las invariantes entre tablas.** Escribe pruebas que intenten insertar identificadores y SKUs duplicados entre tablas, ya que ninguna restricción por sí sola te protege.

## Usos conocidos

- Hibernate y la Jakarta Persistence API admiten este mapeo como `@Inheritance(strategy = InheritanceType.TABLE_PER_CLASS)`, usando consultas `UNION` para las cargas polimórficas.
- Entity Framework Core lo admite como la estrategia de tabla por tipo concreto (TPC) desde EF Core 7.0, y su documentación recomienda una generación de claves única entre tablas, como secuencias o GUIDs.
- SQLAlchemy admite la herencia de tabla concreta, incluida la carga polimórfica mediante una unión.
- Las clases base abstractas de Django producen la misma disposición de tablas: cada modelo hijo obtiene una tabla con los campos heredados y el padre abstracto no obtiene ninguna, aunque Django no ofrece consultas polimórficas entre ellas.
- TypeORM documenta esta disposición como «Concrete Table Inheritance» usando una entidad base abstracta.

## Patrones relacionados

- [Herencia de tabla por clase](../herencia-de-tabla-por-clase/): una tabla por clase con claves compartidas; admite referencias al tipo base a costa de joins.
- [Herencia de tabla única](../herencia-de-tabla-única/): toda la jerarquía en una tabla; consultas polimórficas baratas, muchas columnas vacías.
- [Mapeador de datos](../mapeador-de-datos/): la capa que implementa el mapeo; aquí, normalmente un mapeador pequeño por clase concreta.
- [Campo de identidad](../campo-de-identidad/): la identidad debe ser única en todas las tablas concretas, lo que determina cómo la generas.
- [Mapeo de clave foránea](../mapeo-de-clave-foránea/): más difícil aquí, porque no hay una sola tabla destino para las referencias al tipo base.
- [Mapeo de metadatos](../mapeo-de-metadatos/): permite que un ORM genere las columnas repetidas y las consultas de unión a partir de una sola declaración.
- [Objeto de consulta](../objeto-de-consulta/): un buen hogar para la unión sobre toda la jerarquía, para que quienes llaman no la repitan.

## Referencias y lecturas adicionales

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. La entrada original del catálogo, incluida la discusión de las claves que deben ser únicas entre tablas. <https://martinfowler.com/books/eaa.html>
- Martin Fowler, «Concrete Table Inheritance», Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/concreteTableInheritance.html>
- Scott W. Ambler, «Mapping Objects to Relational Databases: O/R Mapping In Detail», agiledata.org. <http://www.agiledata.org/essays/mappingObjects.html>
- Microsoft, «Inheritance», documentación de Entity Framework Core. Cubre la estrategia TPC y sus requisitos de generación de claves. <https://learn.microsoft.com/en-us/ef/core/modeling/inheritance>
- Hibernate ORM User Guide, sección «Inheritance». <https://docs.jboss.org/hibernate/orm/current/userguide/html_single/Hibernate_User_Guide.html>
- Documentación de SQLAlchemy, «Mapping Class Inheritance Hierarchies». <https://docs.sqlalchemy.org/en/20/orm/inheritance.html>
- Documentación de PostgreSQL, «Inheritance». Incluye las advertencias sobre las restricciones de unicidad y las claves foráneas entre tablas que heredan. <https://www.postgresql.org/docs/current/ddl-inherit.html>
- Wikipedia, «Object-relational mapping». <https://en.wikipedia.org/wiki/Object%E2%80%93relational_mapping>
