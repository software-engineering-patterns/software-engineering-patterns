---
title: Modelo de conjuntos anidados
slug: modelo-de-conjuntos-anidados
category: data
kind: pattern
summary: Numera los nodos de un árbol en un recorrido en profundidad para que cada nodo tenga un valor izquierdo y uno derecho que encierren a todos sus descendientes, haciendo que leer un subárbol sea una sola consulta por rango.
aliases:
  - Conjuntos anidados
  - Recorrido en preorden modificado
  - MPTT
  - Árboles de Celko
  - Nested Set Model
  - Nested sets
  - Modified preorder tree traversal
  - Celko trees
tags:
  - relational-databases
  - hierarchical-data
  - trees
  - sql
related:
  - lista-de-adyacencia
  - tabla-de-clausura
  - ruta-materializada
  - compuesto
  - vista-materializada
  - desnormalización
---
# Modelo de conjuntos anidados

## Resumen

El modelo de conjuntos anidados guarda un árbol recorriéndolo en profundidad y dándole a cada nodo dos números: `lft`, asignado cuando el recorrido entra al nodo, y `rgt`, asignado cuando sale de él. Los descendientes de un nodo son exactamente los nodos cuyos números caen entre los suyos, así que «todo lo que está bajo X» es una sola consulta por rango, ya en orden de visualización. Joe Celko popularizó el modelo para SQL. Se lee de maravilla y se escribe mal: insertar o mover un nodo renumera, en promedio, la mitad de la tabla.

## También conocido como

Conjuntos anidados (nested sets), recorrido en preorden modificado (modified preorder tree traversal, MPTT), árboles de Celko (Celko trees). La numeración es un [recorrido del árbol en preorden](https://en.wikipedia.org/wiki/Tree_traversal) que registra tanto la entrada como la salida.

## Intención

Codificar la estructura de un [árbol](https://en.wikipedia.org/wiki/Tree_(data_structure)) como intervalos numéricos anidados, para que la pertenencia a un subárbol, las cadenas de ancestros, los conteos de descendientes y el recorrido ordenado puedan responderse con comparaciones simples que un índice B-tree atiende bien, sin recursión.

## Problema

Operas una tienda en línea con una taxonomía de productos de unas 8000 categorías: Hogar, después Cocina, después Utensilios de cocina, después Sartenes, después Hierro fundido, y así, hasta ocho niveles de profundidad. Cada página muestra un menú de navegación, cada página de categoría lista los productos de la categoría y de todas sus subcategorías, y cada página de producto muestra una ruta de navegación. Estas solicitudes se ejecutan millones de veces al día.

La taxonomía, en cambio, la edita un equipo de merchandising unas cuantas veces por semana, a menudo en una herramienta de back office que publica los cambios en un lote.

Con una [Lista de adyacencia](../lista-de-adyacencia/), «todos los productos de Cocina y de lo que está debajo» necesita una consulta recursiva en cada vista de página. La caché ayuda pero la invalidación es delicada, y el servicio de búsqueda de productos, que consulta directamente la base de datos, no tiene una buena forma de expresar la recursión. Quieres que la pertenencia a un subárbol sea tan barata como un `BETWEEN`, y estás dispuesto a pagar más cuando cambie la taxonomía.

## Contexto y fuerzas

- **Las lecturas superan con creces a las escrituras,** y las lecturas suelen querer subárboles completos o rutas completas.
- **La salida ordenada importa.** Los menús y los mapas del sitio necesitan el árbol en orden de visualización, en profundidad.
- **La recursión no está disponible o es cara** en algunos caminos de código (herramientas de informes, filtros de búsqueda, bases de datos más antiguas).
- **Las escrituras son raras y pueden agruparse en lotes,** o suceden en una herramienta de back office donde un bloqueo breve es aceptable.
- **La integridad importa,** pero los números de intervalo no pueden protegerse con claves foráneas, solo con código cuidadoso y comprobaciones.
- **Concurrencia.** Cada escritura estructural toca muchas filas, así que las ediciones concurrentes deben serializarse.

## Solución

Recorre el árbol en profundidad, visitando a los hijos en orden de visualización, con un contador que empieza en 1. Cuando entras a un nodo, asigna el contador a `lft` e increméntalo. Cuando sales de él, después de todos sus descendientes, asigna el contador a `rgt` e increméntalo. El intervalo `[lft, rgt]` de cada nodo contiene entonces los intervalos de todos sus descendientes y de ningún otro.

Ese único invariante responde la mayoría de las preguntas:

- **Subárbol de X:** `WHERE lft BETWEEN X.lft AND X.rgt`, ordenado por `lft` para el orden de visualización.
- **Ancestros de X (ruta de navegación):** `WHERE lft < X.lft AND rgt > X.rgt`, ordenado por `lft`.
- **Número de descendientes:** `(rgt - lft - 1) / 2`, sin ninguna consulta.
- **¿X es una hoja?** `rgt = lft + 1`.
- **¿A es ancestro de B?** `A.lft < B.lft AND B.rgt < A.rgt`.

Las escrituras son el coste. Insertar un nodo como último hijo de P hace espacio sumando 2 a cada `lft` y `rgt` a la derecha del punto de inserción, y luego usa el hueco. Borrar un subárbol cierra el hueco. Mover un subárbol es un borrado y una inserción de un intervalo, hechos con aritmética sobre muchas filas. Muchas implementaciones también añaden una columna `depth` y un `parent_id`, para que «los hijos directos» sea fácil y el árbol pueda reconstruirse a partir de las referencias al padre si alguna vez se corrompen los números.

## Estructura

```mermaid
flowchart TB
    H["Home<br/>1, 12"] --> K["Kitchen<br/>2, 9"]
    H --> G["Garden<br/>10, 11"]
    K --> C["Cookware<br/>3, 6"]
    K --> T["Tableware<br/>7, 8"]
    C --> F["Frying Pans<br/>4, 5"]
```

El recorrido entra a Home (1), Kitchen (2), Cookware (3), Frying Pans (4), sale de Frying Pans (5), sale de Cookware (6), entra y sale de Tableware (7, 8), sale de Kitchen (9), entra y sale de Garden (10, 11), y sale de Home (12). El intervalo de Kitchen, de 2 a 9, contiene a Cookware, Frying Pans y Tableware y a nada más. Los ancestros de Frying Pans son los nodos cuyo intervalo rodea al de 4 a 5: Home, Kitchen y Cookware. Kitchen tiene (9 - 2 - 1) / 2 = 3 descendientes.

## Ejemplo

La tabla, en PostgreSQL:

```sql
CREATE TABLE category (
  id        bigserial PRIMARY KEY,
  parent_id bigint REFERENCES category(id),
  name      text NOT NULL,
  slug      text NOT NULL UNIQUE,
  lft       integer NOT NULL,
  rgt       integer NOT NULL,
  depth     integer NOT NULL,
  CHECK (lft < rgt)
);
CREATE INDEX category_lft_rgt_idx ON category (lft, rgt);
```

El TypeScript de abajo cubre los caminos de lectura calientes, una inserción, un borrado de subárbol y una reconstrucción completa a partir de las referencias al padre, que la publicación del back office usa después de las ediciones masivas.

```typescript
interface Db {
  query<T>(sql: string, params?: unknown[]): Promise<T[]>;
  transaction<T>(work: (tx: Db) => Promise<T>): Promise<T>;
}

export interface Category {
  id: number;
  parentId: number | null;
  name: string;
  slug: string;
  lft: number;
  rgt: number;
  depth: number;
}

const COLUMNS = `id, parent_id AS "parentId", name, slug, lft, rgt, depth`;

export class Taxonomy {
  constructor(private readonly db: Db) {}

  private async bySlug(db: Db, slug: string): Promise<Category> {
    const [row] = await db.query<Category>(`SELECT ${COLUMNS} FROM category WHERE slug = $1`, [slug]);
    if (!row) throw new Error(`Unknown category ${slug}`);
    return row;
  }

  /** The category and everything under it, in menu order. */
  async subtree(slug: string): Promise<Category[]> {
    return this.db.query<Category>(
      `SELECT ${COLUMNS.split(", ").map((c) => "c." + c).join(", ")}
         FROM category c JOIN category root ON c.lft BETWEEN root.lft AND root.rgt
        WHERE root.slug = $1
        ORDER BY c.lft`,
      [slug],
    );
  }

  async breadcrumb(slug: string): Promise<Category[]> {
    return this.db.query<Category>(
      `SELECT ${COLUMNS.split(", ").map((c) => "a." + c).join(", ")}
         FROM category a JOIN category node ON a.lft <= node.lft AND a.rgt >= node.rgt
        WHERE node.slug = $1
        ORDER BY a.lft`,
      [slug],
    );
  }

  /** Products in the category or any subcategory: one range join, no recursion. */
  async productIds(slug: string): Promise<number[]> {
    const rows = await this.db.query<{ id: number }>(
      `SELECT p.id
         FROM product p
         JOIN category c ON c.id = p.category_id
         JOIN category root ON c.lft BETWEEN root.lft AND root.rgt
        WHERE root.slug = $1`,
      [slug],
    );
    return rows.map((r) => r.id);
  }

  /** Add a category as the last child of a parent. Shifts every node to the right. */
  async addChild(parentSlug: string, name: string, slug: string): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.query("LOCK TABLE category IN EXCLUSIVE MODE");
      const parent = await this.bySlug(tx, parentSlug);
      await tx.query("UPDATE category SET rgt = rgt + 2 WHERE rgt >= $1", [parent.rgt]);
      await tx.query("UPDATE category SET lft = lft + 2 WHERE lft > $1", [parent.rgt]);
      await tx.query(
        "INSERT INTO category (parent_id, name, slug, lft, rgt, depth) VALUES ($1, $2, $3, $4, $5, $6)",
        [parent.id, name, slug, parent.rgt, parent.rgt + 1, parent.depth + 1],
      );
    });
  }

  async removeSubtree(slug: string): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.query("LOCK TABLE category IN EXCLUSIVE MODE");
      const node = await this.bySlug(tx, slug);
      const width = node.rgt - node.lft + 1;
      await tx.query("DELETE FROM category WHERE lft BETWEEN $1 AND $2", [node.lft, node.rgt]);
      await tx.query("UPDATE category SET rgt = rgt - $1 WHERE rgt > $2", [width, node.rgt]);
      await tx.query("UPDATE category SET lft = lft - $1 WHERE lft > $2", [width, node.rgt]);
    });
  }

  /** Renumber the whole tree from parent references, for example after a batch of edits. */
  async rebuild(): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.query("LOCK TABLE category IN EXCLUSIVE MODE");
      const rows = await tx.query<{ id: number; parentId: number | null; name: string }>(
        `SELECT id, parent_id AS "parentId", name FROM category`,
      );
      for (const n of numberTree(rows)) {
        await tx.query("UPDATE category SET lft = $1, rgt = $2, depth = $3 WHERE id = $4", [
          n.lft,
          n.rgt,
          n.depth,
          n.id,
        ]);
      }
    });
  }
}

/** Depth-first numbering; children are visited in name order. */
export function numberTree(
  rows: { id: number; parentId: number | null; name: string }[],
): { id: number; lft: number; rgt: number; depth: number }[] {
  const children = new Map<number | null, typeof rows>();
  for (const r of rows) children.set(r.parentId, [...(children.get(r.parentId) ?? []), r]);
  for (const list of children.values()) list.sort((a, b) => a.name.localeCompare(b.name));

  const out: { id: number; lft: number; rgt: number; depth: number }[] = [];
  let counter = 1;
  const visit = (id: number, depth: number): void => {
    const entry = { id, lft: counter++, rgt: 0, depth };
    out.push(entry);
    for (const child of children.get(id) ?? []) visit(child.id, depth + 1);
    entry.rgt = counter++;
  };
  for (const root of children.get(null) ?? []) visit(root.id, 0);
  if (out.length !== rows.length) throw new Error("Tree has orphans or a cycle");
  return out;
}
```

La tienda usa las lecturas; el back office usa las escrituras:

```typescript
declare const db: Db;
const taxonomy = new Taxonomy(db);

// Storefront: one range query each, no recursion.
const menu = await taxonomy.subtree("kitchen");
const crumbs = (await taxonomy.breadcrumb("cast-iron-pans")).map((c) => c.name).join(" > ");
const products = await taxonomy.productIds("cookware");
const leafCount = menu.filter((c) => c.rgt === c.lft + 1).length;
console.log(crumbs, products.length, `${leafCount} leaf categories under Kitchen`);

// Back office: structural edits lock the table and shift numbers.
await taxonomy.addChild("cookware", "Carbon Steel Pans", "carbon-steel-pans");
await taxonomy.removeSubtree("seasonal-clearance");
await taxonomy.rebuild(); // after a bulk import edited parent_id directly
```

Mira `addChild`: para añadir una categoría actualiza cada nodo cuyos números están a la derecha del punto de inserción, lo que para un nodo cerca del principio del árbol es casi toda la tabla. Eso está bien para una taxonomía que se edita unas cuantas veces por semana. Sería ruinoso para un hilo de comentarios que recibe una respuesta cada segundo, que es por lo que los sistemas de comentarios usan una [Tabla de clausura](../tabla-de-clausura/) o una lista de adyacencia en su lugar.

## Cuándo usarlo

- El árbol se lee mucho con más frecuencia de lo que cambia: taxonomías de productos, menús de navegación, jerarquías geográficas, esquemas de documentos, esquemas de clasificación publicados.
- Necesitas subárboles completos en orden de visualización en profundidad, o conteos de descendientes, de forma muy barata.
- Las consultas recursivas no están disponibles, son lentas o son difíciles de expresar en las herramientas que leen los datos.
- Los cambios estructurales pueden serializarse o agruparse en lotes, por ejemplo, publicados desde una herramienta de back office.
- Necesitas comprobaciones rápidas de «¿A es ancestro de B?», por ejemplo, para permisos heredados en una jerarquía que casi solo se lee.

## Cuándo no usarlo

- El árbol cambia a menudo o de forma concurrente: hilos de comentarios, respuestas de chat, árboles de carpetas en vivo. Cada inserción bloquea y reescribe partes grandes de la tabla.
- Necesitas integridad referencial en la estructura misma. Los intervalos no pueden protegerse con claves foráneas, y una sola actualización mala corrompe en silencio todo el árbol.
- Necesitas a menudo los hijos directos y no guardas `parent_id` ni `depth`: encontrar a los hijos inmediatos solo a partir de los intervalos es incómodo.
- Un nodo puede tener varios padres. Los intervalos anidados solo describen árboles.
- Una [Lista de adyacencia](../lista-de-adyacencia/) con consultas recursivas ya es lo bastante rápida. Las bases de datos modernas la han convertido en el valor predeterminado más simple para la mayoría de las aplicaciones.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Las consultas de subárboles, de ancestros y de conteos no necesitan recursión | Las inserciones, los borrados y los movimientos actualizan en promedio la mitad de las filas |
| Los resultados salen en orden en profundidad al ordenar por `lft` | Las escrituras estructurales necesitan un bloqueo a nivel de tabla o ejecución en serie |
| El conteo de descendientes y la prueba de hoja no necesitan consulta | Ninguna clave foránea protege los intervalos; la corrupción es silenciosa |
| Funciona en cualquier base de datos SQL, incluidas las antiguas | Las consultas de hijos directos son incómodas sin columnas extra |
| Pruebas rápidas de ancestros para las comprobaciones de permisos | Es difícil de leer, depurar y modificar a mano para quien acaba de llegar |

La tensión central está entre el coste de lectura y el coste de escritura, llevada al extremo. El modelo de conjuntos anidados hace que casi cada lectura sea una comparación de rango codificando en números la forma de todo el árbol, y esa misma codificación significa que cualquier cambio en la forma mueve números a lo largo del árbol. Encaja de maravilla con las jerarquías que en la práctica son documentos publicados y encaja mal con cualquier cosa que las personas usuarias editen en vivo. Antes de elegirlo, comprueba si una [Ruta materializada](../ruta-materializada/) o una [Tabla de clausura](../tabla-de-clausura/) te dan lecturas lo bastante rápidas con escrituras mucho más baratas; a menudo lo hacen.

## Notas de implementación

- **Conserva también `parent_id`.** Hace triviales las consultas de hijos directos, y te permite reconstruir la numeración (como hace `rebuild`) cuando algo sale mal.
- **Usa un bloqueo para los cambios estructurales.** Las inserciones concurrentes que desplazan números corromperán el árbol. Un bloqueo de tabla, un bloqueo consultivo o un solo proceso escritor funcionan.
- **Valida con regularidad.** Comprueba que `lft < rgt`, que cada número de 1 al doble del conteo de nodos aparezca exactamente una vez, y que el intervalo de cada nodo quede dentro del de su padre. Ejecútalo en las pruebas y como un proceso programado.
- **Deja huecos o usa números racionales para reducir la renumeración.** La numeración espaciada (10, 20, 30) o los intervalos anidados con fracciones, como los describe Vadim Tropashko, abaratan muchas inserciones, a costa de una aritmética más compleja.
- **Prefiere las reconstrucciones por lotes a las ediciones incrementales** cuando las ediciones vienen de una herramienta de back office. Renumerar 8000 filas una vez es más barato y más seguro que desplazar números docenas de veces.
- **El orden de los hermanos es el orden del recorrido.** Decide qué lo determina (el nombre, una posición explícita) y úsalo de forma consistente en las inserciones y las reconstrucciones.
- **Varios árboles en una tabla** necesitan una columna `tree_id` en cada consulta e índice, como hace django-mptt.

## Usos conocidos

- django-mptt implementa el recorrido en preorden modificado para los modelos de Django y se usa mucho para árboles de categorías y menús.
- django-treebeard ofrece una implementación de conjuntos anidados junto a la lista de adyacencia y la ruta materializada, lo que lo hace útil para comparar las tres.
- awesome_nested_set proporciona conjuntos anidados para los modelos de Ruby on Rails.
- Doctrine Extensions para PHP admite una estrategia de conjuntos anidados para las entidades de árbol.
- Los libros de Joe Celko presentan los conjuntos anidados como la técnica central para las jerarquías en SQL, y muchos sistemas de gestión de contenidos los adoptaron para los árboles de páginas.

## Patrones relacionados

- [Lista de adyacencia](../lista-de-adyacencia/): el equilibrio opuesto, con escrituras baratas y lecturas recursivas; normalmente se conserva junto con los conjuntos anidados como la fuente de verdad.
- [Tabla de clausura](../tabla-de-clausura/): lecturas no recursivas como los conjuntos anidados, con inserciones baratas y claves foráneas, a costa de una tabla extra.
- [Ruta materializada](../ruta-materializada/): guarda la cadena de ancestros como una cadena de texto; las consultas de subárboles pasan a ser coincidencias de prefijo, y las inserciones tocan una sola fila.
- [Compuesto](../compuesto/): el modelo de objetos en el que normalmente se cargan estos árboles.
- [Vista materializada](../vista-materializada/): otra forma de precalcular las lecturas caras de jerarquías cuando las escrituras son raras.
- [Desnormalización](../desnormalización/): los conjuntos anidados son una desnormalización extrema de la forma del árbol en números.

## Referencias y lecturas adicionales

- Joe Celko, *Joe Celko's Trees and Hierarchies in SQL for Smarties*, 2.ª edición, Morgan Kaufmann, 2012. <https://shop.elsevier.com/books/joe-celkos-trees-and-hierarchies-in-sql-for-smarties/celko/978-0-12-387733-8>
- Joe Celko, *Joe Celko's SQL for Smarties: Advanced SQL Programming*, 5.ª edición, Morgan Kaufmann, 2014, capítulos sobre las jerarquías.
- Bill Karwin, *SQL Antipatterns, Volume 1: Avoiding the Pitfalls of Database Programming*, Pragmatic Bookshelf, 2022, capítulo «Naive Trees», que compara los conjuntos anidados con las alternativas. <https://pragprog.com/titles/bksap1/sql-antipatterns-volume-1/>
- Vadim Tropashko, «Nested Intervals Tree Encoding in SQL», *ACM SIGMOD Record* 34(2), 2005. <https://doi.org/10.1145/1083784.1083793>
- Wikipedia, «Nested set model». <https://en.wikipedia.org/wiki/Nested_set_model>
- Mike Hillyer, «Managing Hierarchical Data in MySQL», un tutorial muy citado que compara las listas de adyacencia y los conjuntos anidados.
- Documentación de django-mptt. <https://django-mptt.readthedocs.io/>
- awesome_nested_set, código fuente y documentación de la gema de Ruby. <https://github.com/collectiveidea/awesome_nested_set>
