---
title: Mapeo de tabla de asociación
slug: mapeo-de-tabla-de-asociación
category: enterprise-application
kind: pattern
summary: Guarda una asociación muchos a muchos entre objetos como una tabla de vínculos aparte cuyas filas contienen una clave foránea hacia cada lado.
aliases:
  - Tabla de unión
  - Tabla de vínculos
  - Tabla intermedia
  - Association Table Mapping
  - Join Table
  - Link Table
  - Junction Table
tags:
  - object-relational-mapping
  - persistence
  - associations
  - relational-databases
related:
  - mapeo-de-clave-foránea
  - campo-de-identidad
  - mapa-de-identidad
  - carga-diferida
  - mapeador-de-datos
  - problema-de-consultas-n-1
  - modelo-entidad-atributo-valor
  - unidad-de-trabajo
---
# Mapeo de tabla de asociación

## Resumen

El mapeo de tabla de asociación guarda una relación muchos a muchos en una tabla propia. Cada fila de esa tabla de vínculos empareja la clave de un objeto con la clave de otro, así que un producto que está en tres categorías produce tres filas. La tabla de vínculos no tiene una clase equivalente en memoria: el mapeador la lee para llenar las colecciones de ambos lados y la escribe cuando esas colecciones cambian.

## También conocido como

Tabla de unión (join table), tabla de vínculos (link table), tabla intermedia (junction table) o tabla de referencias cruzadas. En el modelado de datos, la misma estructura se llama [entidad asociativa](https://en.wikipedia.org/wiki/Associative_entity). Los ORMs la nombran mediante anotaciones como `@ManyToMany` con `@JoinTable` en la Java Persistence API, `has_and_belongs_to_many` en Rails y las skip navigations en Entity Framework Core.

## Intención

Representar una asociación [muchos a muchos](https://en.wikipedia.org/wiki/Many-to-many_(data_model)) entre objetos en un esquema relacional sin romper la forma normal, manteniendo el modelo en memoria libre de un objeto de vínculo artificial.

## Problema

Una tienda en línea vende productos, y los productos pertenecen a categorías. Un tenis para correr en montaña aparece en «Correr», «Calzado» y «Venta de primavera». «Venta de primavera» contiene cientos de productos. En memoria esto es fácil: cada `Product` tiene un arreglo de referencias a `Category`.

El [Mapeo de clave foránea](../mapeo-de-clave-foránea/) no puede guardarlo. Una columna de clave foránea en `products` guarda una categoría, no tres. Poner la clave en `categories` le da a cada categoría un solo producto. Podrías agregar las columnas `category_1`, `category_2` y `category_3`, pero la cuarta categoría rompe el esquema y cada consulta debe revisar las tres columnas. Podrías guardar una lista de IDs separados por comas en una columna de texto, lo que Bill Karwin llama el antipatrón «Jaywalking»: ninguna restricción puede proteger los IDs, ningún índice puede encontrar de forma eficiente «todos los productos de la categoría 12», y una categoría renombrada o eliminada deja basura detrás.

La respuesta relacional es una tercera tabla cuyo único trabajo es registrar qué pares existen. El reto para la aplicación es que esta tabla no tiene un objeto natural. El código que agrega una categoría a un producto no debería tener que construir un «ProductCategoryLink»; el mapeador tiene que ocultar la tabla y, al mismo tiempo, mantenerla correcta y mantener rápidas las cargas.

## Contexto y fuerzas

- **Ambos lados tienen muchas contrapartes.** Ninguna de las dos tablas puede guardar el vínculo sin repetir filas o columnas.
- **El modelo en memoria quiere colecciones simples.** Las categorías de un producto son una lista de objetos `Category`, y eso es lo que debería ver el código de dominio.
- **La integridad importa.** Un vínculo a un producto eliminado o un par duplicado es un bug que la base de datos puede evitar con restricciones y una clave primaria compuesta.
- **Cargar cuesta un salto extra.** Cada carga de un producto debe tocar la tabla de vínculos, y cargar una página de productos uno por uno multiplica las consultas.
- **Las colecciones cambian de forma incremental.** El código de dominio agrega y quita categorías; el mapeador debe traducir eso en inserciones y eliminaciones de filas de vínculo.
- **Los vínculos tienden a acumular datos.** Los equipos de producto pronto piden «posición dentro de la categoría» o «destacado desde», y una tabla de vínculos pura no tiene dónde ponerlo.

## Solución

Crea una tabla de vínculos con dos columnas de clave foránea, una por cada lado de la asociación, y haz del par la [clave compuesta](https://en.wikipedia.org/wiki/Composite_key). Ambas clases referenciadas necesitan un [Campo de identidad](../campo-de-identidad/) que proporcione esas claves.

Para cargar la colección de un objeto, selecciona de la tabla de vínculos con un join a la tabla del otro extremo, filtrando por la clave del extremo cercano. Para cargar a la vez las colecciones de muchos objetos, filtra por un conjunto de claves del extremo cercano y agrupa el resultado en memoria. Pasa cada fila del otro extremo por un [Mapa de identidad](../mapa-de-identidad/) para que «Correr» sea un solo objeto sin importar cuántos productos lo referencien.

Para guardar, compara la colección en memoria con los pares guardados en la tabla de vínculos, y luego elimina los pares que desaparecieron e inserta los nuevos. Una alternativa que usan muchas herramientas es eliminar todas las filas de vínculo del dueño y volver a insertar la colección completa. Es más simple y segura porque las filas de vínculo no llevan datos propios, aunque escribe más y puede agitar los índices.

Participantes:

- **Las dos clases asociadas** (`Product` y `Category`), cada una con una colección (o solo una de ellas, si la asociación se navega en una sola dirección).
- **La tabla de vínculos** (`product_categories`), con dos claves foráneas y una clave primaria compuesta.
- **El mapeador** dueño de la asociación, que lee y escribe la tabla de vínculos y no tiene una clase en memoria para ella.

## Estructura

```mermaid
erDiagram
  PRODUCTS ||--o{ PRODUCT_CATEGORIES : "is listed in"
  CATEGORIES ||--o{ PRODUCT_CATEGORIES : "lists"
  PRODUCTS {
    int id PK
    string sku
    string name
  }
  PRODUCT_CATEGORIES {
    int product_id PK, FK
    int category_id PK, FK
  }
  CATEGORIES {
    int id PK
    string name
  }
```

El diagrama muestra el lado de la base de datos. Un producto tiene cero o más filas de vínculo, y lo mismo una categoría; cada fila de vínculo pertenece exactamente a uno de cada uno. En memoria no hay una clase `ProductCategory`. `Product.categories` es un arreglo simple, y el `ProductMapper` es el único código que sabe que existe la tabla de vínculos.

## Ejemplo

El mapeador carga una página de productos y sus categorías en dos consultas sin importar el tamaño de la página, y guarda los cambios de categorías con una diferencia de conjuntos.

```typescript
interface Sql {
  query<T>(text: string, params?: readonly unknown[]): Promise<T[]>;
  transaction<T>(work: (tx: Sql) => Promise<T>): Promise<T>;
}

class Category {
  constructor(readonly id: number, public name: string) {}
}

class Product {
  constructor(
    readonly id: number,
    readonly sku: string,
    public name: string,
    public categories: Category[] = [],
  ) {}

  addCategory(category: Category): void {
    if (!this.categories.some((c) => c.id === category.id)) this.categories.push(category);
  }

  removeCategory(categoryId: number): void {
    this.categories = this.categories.filter((c) => c.id !== categoryId);
  }
}

type ProductRow = { id: number; sku: string; name: string };
type LinkRow = { product_id: number; category_id: number; category_name: string };

class ProductMapper {
  private readonly categoryMap = new Map<number, Category>();

  constructor(private readonly db: Sql) {}

  async findPage(limit: number, offset: number): Promise<Product[]> {
    const rows = await this.db.query<ProductRow>(
      "SELECT id, sku, name FROM products ORDER BY id LIMIT $1 OFFSET $2",
      [limit, offset],
    );
    const products = rows.map((r) => new Product(r.id, r.sku, r.name));
    await this.loadCategories(products);
    return products;
  }

  // One query for the whole page avoids a link-table lookup per product.
  private async loadCategories(products: Product[]): Promise<void> {
    if (products.length === 0) return;
    const byId = new Map(products.map((p) => [p.id, p]));
    const links = await this.db.query<LinkRow>(
      `SELECT pc.product_id, c.id AS category_id, c.name AS category_name
         FROM product_categories pc
         JOIN categories c ON c.id = pc.category_id
        WHERE pc.product_id = ANY($1)
        ORDER BY c.name`,
      [[...byId.keys()]],
    );
    for (const link of links) {
      const category = this.category(link.category_id, link.category_name);
      byId.get(link.product_id)!.categories.push(category);
    }
  }

  private category(id: number, name: string): Category {
    let c = this.categoryMap.get(id);
    if (!c) {
      c = new Category(id, name);
      this.categoryMap.set(id, c);
    }
    return c;
  }

  async saveCategories(product: Product, db: Sql = this.db): Promise<void> {
    const stored = await db.query<{ category_id: number }>(
      "SELECT category_id FROM product_categories WHERE product_id = $1",
      [product.id],
    );
    const before = new Set(stored.map((r) => r.category_id));
    const after = new Set(product.categories.map((c) => c.id));

    const removed = [...before].filter((id) => !after.has(id));
    const added = [...after].filter((id) => !before.has(id));

    if (removed.length > 0) {
      await db.query(
        "DELETE FROM product_categories WHERE product_id = $1 AND category_id = ANY($2)",
        [product.id, removed],
      );
    }
    if (added.length > 0) {
      await db.query(
        `INSERT INTO product_categories (product_id, category_id)
         SELECT $1, unnest($2::int[])
         ON CONFLICT DO NOTHING`,
        [product.id, added],
      );
    }
  }
}

// Usage: move every product in a discontinued category into "Clearance".
export async function retireCategory(db: Sql, retiredId: number, clearance: Category): Promise<number> {
  const mapper = new ProductMapper(db);
  let changed = 0;
  for (let offset = 0; ; offset += 100) {
    const page = await mapper.findPage(100, offset);
    if (page.length === 0) break;
    const affected = page.filter((p) => p.categories.some((c) => c.id === retiredId));
    await db.transaction(async (tx) => {
      for (const product of affected) {
        product.removeCategory(retiredId);
        product.addCategory(clearance);
        await mapper.saveCategories(product, tx);
      }
    });
    changed += affected.length;
  }
  return changed;
}
```

El esquema detrás:

```sql
CREATE TABLE product_categories (
  product_id  integer NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  category_id integer NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  PRIMARY KEY (product_id, category_id)
);
CREATE INDEX product_categories_by_category ON product_categories (category_id, product_id);
```

La clave primaria compuesta evita los pares duplicados y sirve para las búsquedas por producto. El segundo índice sirve para la pregunta inversa, «qué productos están en esta categoría», que el orden de columnas de la clave primaria no puede responder de forma eficiente. `ON DELETE CASCADE` es seguro aquí porque una fila de vínculo no significa nada una vez que desaparece cualquiera de sus extremos.

## Cuándo usarlo

- La relación es realmente muchos a muchos: productos y categorías, personas usuarias y roles, estudiantes y cursos, artículos y etiquetas.
- Quieres que la base de datos garantice que cada vínculo apunta a filas reales y que ningún par se registra dos veces.
- El vínculo no lleva datos propios, o solo datos que te parece bien tratar como parte del mapeo (como una posición de orden).
- Importan las consultas en ambas direcciones, por ejemplo «categorías de este producto» y «productos de esta categoría».
- Necesitas reemplazar una columna de IDs separados por comas o un conjunto de columnas numeradas (`tag1`, `tag2`, `tag3`) por algo con lo que puedan trabajar las restricciones y los índices.

## Cuándo no usarlo

- La relación es uno a muchos. Una sola clave foránea en el hijo, mediante [Mapeo de clave foránea](../mapeo-de-clave-foránea/), necesita una tabla menos y un join menos.
- El vínculo tiene datos y comportamiento de negocio reales, como una inscripción con una calificación y una fecha de inscripción. Promuévelo a una clase y una tabla de primera clase, mapeadas con dos mapeos de clave foránea, para que el dominio pueda hablar de él.
- El «otro extremo» es un conjunto pequeño y fijo de indicadores. Unas cuantas columnas booleanas, o una columna de tipo arreglo en una base de datos que lo admita, pueden ser más simples cuando nunca consultas por indicador.
- La colección completa solo se lee y se escribe como parte de su dueño y nunca se consulta entre dueños. Un [LOB serializado](../lob-serializado/) puede bastar, a costa de la integridad.
- Te tienta hacer que una sola tabla de vínculos guarde pares de cualquier tipo con una columna «type». Ese vínculo polimórfico no puede tener claves foráneas reales; considera en su lugar tablas de vínculos separadas para cada par.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Representa vínculos muchos a muchos en forma normal con integridad referencial completa. | Cada carga y cada guardado tocan una tabla extra y un join extra. |
| Las consultas funcionan en ambas direcciones con joins e índices ordinarios. | Cargar colecciones de un dueño a la vez causa el [Problema de consultas N+1](../problema-de-consultas-n-1/). |
| El modelo de dominio se mantiene limpio: sin clase de vínculo, solo colecciones. | La tabla de vínculos no tiene identidad en memoria, así que rastrear cambios requiere comparar. |
| Agregar o quitar un vínculo es una inserción o eliminación pequeña y barata. | Cuando el vínculo gana atributos, el mapeo tiene que rehacerse como una entidad real. |
| Las eliminaciones en cascada limpian los vínculos automáticamente. | Las colecciones bidireccionales deben mantenerse sincronizadas a mano si se cargan ambos lados. |

La tensión central está entre un modelo de dominio que quiere fingir que los vínculos son gratis y una base de datos que los convierte en una tabla. El mapeo de tabla de asociación mantiene la ficción en memoria y la paga en el mapeador: consultas extra, lógica de comparación y procesamiento por lotes cuidadoso. Eso funciona bien mientras el vínculo sea puramente estructural. En el momento en que el negocio empieza a hacer preguntas sobre el vínculo en sí («¿cuándo se agregó este producto a la venta?»), la ficción se rompe, y te conviene modelar el vínculo de forma explícita.

## Notas de implementación

- **Elige un lado dueño.** Si tanto `Product` como `Category` exponen colecciones, deja que solo un mapeador escriba la tabla de vínculos. La Java Persistence API lo hace explícito con `mappedBy` en el lado inverso.
- **Procesa por lotes en ambas direcciones.** Carga las filas de vínculo de un conjunto de dueños con `ANY($1)` o `IN`, y luego agrupa en memoria. Aplica [Carga diferida](../carga-diferida/) solo cuando las colecciones a menudo no se usan.
- **Indexa la dirección inversa.** La clave primaria compuesta cubre una dirección; agrega un índice que empiece por la otra columna.
- **Eliminar y volver a insertar es un atajo válido** para colecciones pequeñas cuyas filas de vínculo no llevan datos extra. Es más fácil de hacer bien que la comparación, y una [Unidad de trabajo](../unidad-de-trabajo/) puede aplicarlo al confirmar.
- **Cuidado con las colecciones ordenadas.** Si el orden importa, agrega una columna `position` a la tabla de vínculos y reescribe las posiciones al guardar. En ese punto el vínculo empieza a llevar datos; vigila si merece su propia clase.
- **No lo confundas con entidad-atributo-valor.** Una tabla de vínculos empareja claves de dos tablas de entidades. El [Modelo entidad-atributo-valor](../modelo-entidad-atributo-valor/) guarda atributos arbitrarios como filas, lo cual es un intercambio distinto con tipado más débil.

## Usos conocidos

- `@ManyToMany` con `@JoinTable` de la Java Persistence API, implementado por Hibernate y EclipseLink.
- `has_and_belongs_to_many` de Active Record de Ruby on Rails usa una tabla de unión pura, mientras que `has_many :through` mapea un modelo de unión cuando el vínculo lleva datos.
- Entity Framework Core crea una entidad de unión implícita para las relaciones muchos a muchos con skip navigations, y te permite configurar una entidad de unión explícita con datos adicionales.
- `ManyToManyField` de Django crea automáticamente una tabla intermedia y acepta un modelo `through` para vínculos con campos extra.
- Prisma admite relaciones muchos a muchos implícitas respaldadas por una tabla de relación generada, y explícitas con un modelo para el vínculo.

## Patrones relacionados

- [Mapeo de clave foránea](../mapeo-de-clave-foránea/): el mapeo más simple para vínculos uno a uno y uno a muchos; cada columna de la tabla de vínculos es en sí una clave foránea.
- [Campo de identidad](../campo-de-identidad/): proporciona las claves que guarda la tabla de vínculos.
- [Mapa de identidad](../mapa-de-identidad/): mantiene un solo objeto en memoria por fila compartida, como una categoría referenciada por muchos productos.
- [Carga diferida](../carga-diferida/): pospone la carga de una colección que requiere el join extra.
- [Mapeador de datos](../mapeador-de-datos/): la capa que oculta la tabla de vínculos al modelo de dominio.
- [Unidad de trabajo](../unidad-de-trabajo/): puede juntar las inserciones y eliminaciones de vínculos y aplicarlas al confirmar.
- [Problema de consultas N+1](../problema-de-consultas-n-1/): la trampa de rendimiento de cargar las filas de vínculo dueño por dueño.
- [Modelo entidad-atributo-valor](../modelo-entidad-atributo-valor/): una tabla de filas superficialmente parecida que resuelve un problema distinto.

## Referencias y lecturas adicionales

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. La fuente del patrón. <https://martinfowler.com/books/eaa.html>
- Martin Fowler, «Association Table Mapping», Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/associationTableMapping.html>
- Bill Karwin, *SQL Antipatterns: Avoiding the Pitfalls of Database Programming*, Pragmatic Bookshelf, 2010. El capítulo «Jaywalking» cubre la alternativa separada por comas y por qué una tabla de intersección es mejor. <https://pragprog.com/titles/bksqla/sql-antipatterns/>
- Scott W. Ambler, «Mapping Objects to Relational Databases: O/R Mapping In Detail», Agile Data. <http://www.agiledata.org/essays/mappingObjects.html>
- Microsoft, «Many-to-many relationships», documentación de Entity Framework Core. <https://learn.microsoft.com/en-us/ef/core/modeling/relationships/many-to-many>
- Ruby on Rails Guides, «Active Record Associations». <https://guides.rubyonrails.org/association_basics.html>
- Documentación de Prisma, «Many-to-many relations». <https://www.prisma.io/docs/orm/prisma-schema/data-model/relations/many-to-many-relations>
- Wikipedia, «Associative entity». <https://en.wikipedia.org/wiki/Associative_entity>
- Wikipedia, «Many-to-many (data model)». <https://en.wikipedia.org/wiki/Many-to-many_(data_model)>
