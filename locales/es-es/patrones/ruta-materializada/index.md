---
title: Ruta materializada
slug: ruta-materializada
category: data
kind: pattern
summary: Guarda la cadena completa de ancestros de cada nodo de un árbol como una columna de texto, para que las consultas de subárboles y de ancestros pasen a ser coincidencias de prefijo simples.
aliases:
  - Enumeración de rutas
  - Columna de linaje
  - Materialized Path
  - Path Enumeration
  - Lineage Column
tags:
  - hierarchical-data
  - sql
  - trees
  - schema-design
related:
  - lista-de-adyacencia
  - tabla-de-clausura
  - modelo-de-conjuntos-anidados
  - desnormalización
  - tabla-de-índices
  - vista-materializada
---
# Ruta materializada

## Resumen

Una ruta materializada guarda, en cada fila de un árbol, la secuencia de claves desde la raíz hasta esa fila, por ejemplo `/1/4/9/`. Encontrar todos los descendientes de un nodo se convierte en una coincidencia de prefijo sobre esa columna, y encontrar todos los ancestros es cuestión de dividir la cadena. Es una de las cuatro formas clásicas de poner un árbol en una tabla relacional, y la que con más frecuencia da en el punto justo entre simplicidad y poder de consulta.

## También conocido como

Enumeración de rutas (Path Enumeration, el nombre que usa Bill Karwin en *SQL Antipatterns*), columna de linaje (lineage column), columna de ruta. La extensión `ltree` de PostgreSQL es una implementación integrada de la misma idea.

## Intención

Hacer que las consultas jerárquicas comunes (subárbol completo, todos los ancestros, profundidad, ruta de navegación) puedan responderse con una sola consulta indexada, sin recursión, registrando la posición de cada nodo en el árbol directamente en el nodo.

## Problema

Gestionas el catálogo de productos de una tienda en línea. Las categorías se anidan: Electronics contiene Audio, que contiene Headphones, que contiene Wireless y Wired. Marketing añade niveles nuevos cuando quiere, así que la profundidad no es fija.

El primer esquema es el obvio: una tabla `categories` con una columna `parent_id`, la [Lista de adyacencia](../lista-de-adyacencia/). Es fácil insertar en ella y fácil de entender. Luego la página de listado de productos necesita «todos los productos de Audio, incluida cada subcategoría a cualquier profundidad». La ruta de navegación en la parte superior de cada página de producto necesita «Electronics > Audio > Headphones > Wireless». Las facetas de búsqueda necesitan «cuántos productos hay bajo cada categoría de primer nivel».

Con solo `parent_id`, cada una de estas necesita un bucle en el código de aplicación (una consulta por nivel, la forma clásica de las «N+1 consultas») o una expresión de tabla común recursiva. Las CTE recursivas funcionan, pero son difíciles de indexar bien, difíciles de leer, se comportan distinto entre bases de datos y se ejecutan en cada vista de página para datos que cambian quizá dos veces por semana. La página que lista los productos de Audio ahora cuesta diez veces lo que cuesta un listado plano, y el coste crece con la profundidad del árbol.

Lo que quieres es una forma de pedir «todo lo que está bajo Audio» tan barata como pedir «todo lo que tiene la categoría 4».

## Contexto y fuerzas

- **Las lecturas superan con creces a las escrituras.** Los árboles de categorías, los organigramas, las estructuras de carpetas y los comentarios en hilos se leen en cada solicitud y se reestructuran rara vez.
- **La profundidad no tiene límite.** No puedes añadir una columna por nivel.
- **Las consultas de subárboles dominan.** «Todo lo que está bajo X» y «la ruta hasta X» son las dos preguntas que se hacen con más frecuencia.
- **La integridad referencial importa.** Una clave foránea `parent_id` simple permite que la base de datos garantice que cada padre existe. Las codificaciones desnormalizadas renuncian a parte de eso.
- **Los movimientos suceden.** Tarde o temprano alguien moverá Headphones de Audio a Accessories, y todo el subárbol debe seguirlo.
- **Los índices son el presupuesto.** La codificación que elijas debe convertir las consultas calientes en recorridos por rango de índice, o no gana nada.

## Solución

Añade una columna `path` a cada fila. Su valor es la lista de claves desde la raíz hasta la fila misma, unidas con un delimitador y, por convención, envueltas en delimitadores para que cada ruta empiece y termine con uno: Electronics es `/1/`, Audio es `/1/4/`, Headphones es `/1/4/9/`.

Las operaciones se desprenden de esa codificación:

- **Insertar un hijo**: lee la ruta del padre y añade al final la clave del nodo nuevo.
- **Descendientes de X**: cada fila cuya ruta empieza con la ruta de X. Con el delimitador final, `/1/4/` no puede coincidir por accidente con `/1/40/`.
- **Ancestros de X**: divide la ruta de X en sus claves y búscalas por clave primaria, o pide cada fila cuya ruta sea un prefijo de la ruta de X.
- **Profundidad**: cuenta los delimitadores.
- **Mover un subárbol**: un solo `UPDATE` que reemplaza el prefijo antiguo por el nuevo en cada fila que empieza con él.
- **Orden en profundidad**: ordena por la ruta, siempre que las claves se ordenen correctamente como cadenas (rellénalas a un ancho fijo).

Los participantes son:

- **Tabla de nodos**: las filas del árbol, cada una con su propia clave, una ruta y normalmente un `parent_id` que se conserva al lado por integridad y comodidad.
- **Columna de ruta**: el linaje desnormalizado (consulta [Desnormalización](../desnormalización/)), indexado para que las búsquedas por prefijo se conviertan en recorridos por rango.
- **Servicio de árbol**: el único código al que se le permite escribir rutas, para que las inserciones y los movimientos mantengan consistente cada ruta.

## Estructura

```mermaid
flowchart TD
    E["Electronics<br/>path /1/"] --> A["Audio<br/>path /1/4/"]
    E --> C["Cameras<br/>path /1/5/"]
    A --> H["Headphones<br/>path /1/4/9/"]
    A --> S["Speakers<br/>path /1/4/12/"]
    H --> W["Wireless<br/>path /1/4/9/20/"]
    H --> D["Wired<br/>path /1/4/9/21/"]
```

Cada nodo lleva su linaje completo. El subárbol de Audio es exactamente el conjunto de filas cuya ruta empieza con `/1/4/`: Audio mismo, Headphones, Speakers, Wireless y Wired. La ruta de navegación de Wired es su ruta leída de izquierda a derecha: 1, 4, 9, 21. Ninguna consulta necesita visitar los nodos intermedios para responder cualquiera de las dos preguntas.

## Ejemplo

El servicio de abajo mantiene un árbol de categorías en PostgreSQL usando el driver `pg`. La tabla conserva `parent_id` por integridad y `path` para las consultas. La clase de operadores `text_pattern_ops` hace que `LIKE 'prefix%'` use el índice B-tree sin importar la intercalación.

```typescript
import pg from "pg";

// CREATE TABLE categories (
//   id        bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
//   parent_id bigint REFERENCES categories(id),
//   name      text NOT NULL,
//   path      text NOT NULL UNIQUE
// );
// CREATE INDEX categories_path_prefix ON categories (path text_pattern_ops);

export interface Category {
  id: number;
  parentId: number | null;
  name: string;
  path: string;
}

type Row = { id: string; parent_id: string | null; name: string; path: string };

const toCategory = (r: Row): Category => ({
  id: Number(r.id),
  parentId: r.parent_id === null ? null : Number(r.parent_id),
  name: r.name,
  path: r.path,
});

export class CategoryTree {
  constructor(private readonly pool: pg.Pool) {}

  async create(name: string, parentId: number | null): Promise<Category> {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const parentPath = parentId === null ? "/" : await this.pathOf(client, parentId, true);
      // Insert first to obtain the generated id, then set the final path.
      const inserted = await client.query<{ id: string }>(
        "INSERT INTO categories (parent_id, name, path) VALUES ($1, $2, $3) RETURNING id",
        [parentId, name, `pending:${crypto.randomUUID()}`],
      );
      const id = inserted.rows[0].id;
      const result = await client.query<Row>(
        "UPDATE categories SET path = $1 WHERE id = $2 RETURNING *",
        [`${parentPath}${id}/`, id],
      );
      await client.query("COMMIT");
      return toCategory(result.rows[0]);
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  async subtree(id: number): Promise<Category[]> {
    const path = await this.pathOf(this.pool, id, false);
    // A constant prefix pattern lets the planner use the text_pattern_ops index.
    const { rows } = await this.pool.query<Row>(
      "SELECT * FROM categories WHERE path LIKE $1 ORDER BY path",
      [`${path}%`],
    );
    return rows.map(toCategory);
  }

  async breadcrumb(id: number): Promise<Category[]> {
    const path = await this.pathOf(this.pool, id, false);
    const ancestorIds = path.split("/").filter(Boolean).map(Number);
    const { rows } = await this.pool.query<Row>(
      "SELECT * FROM categories WHERE id = ANY($1::bigint[])",
      [ancestorIds],
    );
    const byId = new Map(rows.map((r) => [Number(r.id), toCategory(r)]));
    return ancestorIds.map((a) => byId.get(a)).filter((c): c is Category => c !== undefined);
  }

  async move(id: number, newParentId: number): Promise<void> {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const oldPath = await this.pathOf(client, id, true);
      const parentPath = await this.pathOf(client, newParentId, true);
      if (parentPath.startsWith(oldPath)) {
        throw new Error(`Cannot move category ${id} under its own descendant ${newParentId}`);
      }
      const newPath = `${parentPath}${id}/`;
      await client.query(
        `UPDATE categories
            SET path = $2 || substring(path FROM length($1) + 1),
                parent_id = CASE WHEN id = $3 THEN $4 ELSE parent_id END
          WHERE path LIKE $1 || '%'`,
        [oldPath, newPath, id, newParentId],
      );
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  private async pathOf(db: pg.Pool | pg.PoolClient, id: number, lock: boolean): Promise<string> {
    const sql = `SELECT path FROM categories WHERE id = $1${lock ? " FOR UPDATE" : ""}`;
    const { rows } = await db.query<{ path: string }>(sql, [id]);
    if (rows.length === 0) throw new Error(`Category ${id} not found`);
    return rows[0].path;
  }
}
```

Usarlo desde un endpoint de listado de productos se ve así:

```typescript
const tree = new CategoryTree(new pg.Pool({ connectionString: process.env.DATABASE_URL }));

const electronics = await tree.create("Electronics", null);
const audio = await tree.create("Audio", electronics.id);
const headphones = await tree.create("Headphones", audio.id);
await tree.create("Wireless", headphones.id);

// "All products in Audio, at any depth" is now one indexed query.
const audioIds = (await tree.subtree(audio.id)).map((c) => c.id);
console.log("Category ids under Audio:", audioIds);

const crumbs = await tree.breadcrumb(headphones.id);
console.log(crumbs.map((c) => c.name).join(" > ")); // Electronics > Audio > Headphones

const accessories = await tree.create("Accessories", null);
await tree.move(headphones.id, accessories.id); // Headphones and Wireless follow
```

Tres detalles sostienen el diseño. La barra final mantiene los prefijos sin ambigüedad. `FOR UPDATE` sobre las filas que se leen serializa los movimientos concurrentes del mismo subárbol. Y la protección en `move` se niega a hacer que un nodo sea su propio ancestro, algo que la columna de ruta por sí sola no puede impedir.

## Cuándo usarlo

- Jerarquías que se leen mucho con más frecuencia de lo que se reestructuran: categorías de productos, árboles de carpetas, organigramas, regiones geográficas, comentarios en hilos.
- Las consultas calientes son «todo lo que está bajo X» y «la ruta hasta X», y las quieres como recorridos de índice únicos.
- La profundidad del árbol no tiene límite pero en la práctica es modesta (decenas de niveles, no miles).
- Estás en un almacén de documentos como MongoDB, donde las uniones recursivas son incómodas o no existen y una consulta por prefijo de cadena es barata.
- Quieres un linaje legible para las personas para depurar, registrar o formar slugs de URL.

## Cuándo no usarlo

- El árbol se reestructura constantemente. Cada movimiento reescribe cada fila del subárbol movido; una [Tabla de clausura](../tabla-de-clausura/) o una [Lista de adyacencia](../lista-de-adyacencia/) simple gestiona mejor los cambios constantes.
- Necesitas integridad referencial estricta en cada enlace de ancestro. La base de datos no puede comprobar que `/1/4/9/` nombre filas reales; una tabla de clausura sí puede.
- El grafo no es un árbol. Un nodo con dos padres (un producto en dos categorías, una persona con dos jefes) necesita una tabla de asociación aparte, no dos rutas.
- Tus consultas son sobre todo «los hijos directos de X». Un `parent_id` indexado responde eso igual de bien sin maquinaria extra.
- La base de datos ya ofrece buenas consultas recursivas y el árbol es pequeño. Una CTE recursiva sobre unos cuantos cientos de filas es lo bastante rápida y mantiene normalizado el esquema.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Las consultas de subárboles y de ancestros son consultas únicas e indexables | Las rutas están desnormalizadas; la base de datos no puede hacer cumplir que sean correctas |
| Fácil de entender y de inspeccionar a simple vista | Mover un subárbol reescribe cada fila dentro de él |
| La profundidad, las rutas de navegación y el orden en profundidad salen casi gratis | La longitud de la ruta crece con la profundidad; algunas bases de datos limitan la longitud de las cadenas indexadas |
| Funciona igual en SQL y en almacenes de documentos | El orden por cadena necesita claves rellenas con ceros para coincidir con el orden numérico |
| Las inserciones solo tocan la fila nueva | Los movimientos concurrentes necesitan bloqueos para evitar prefijos corruptos |

La tensión central está entre la velocidad de lectura y la integridad de escritura. La columna de ruta es una respuesta en caché a «¿dónde está este nodo?», y como toda caché puede quedar desactualizada si algo que no sea el servicio de árbol la escribe. Acepta eso canalizando cada escritura por un solo camino de código, conservando `parent_id` como la fuente de verdad normalizada y añadiendo una comprobación periódica de consistencia que recalcule las rutas a partir de `parent_id` y informe las desviaciones.

## Notas de implementación

- **Elige a propósito entre los cuatro modelos de jerarquía.** La [Lista de adyacencia](../lista-de-adyacencia/) es la más simple y la mejor para las escrituras. El [Modelo de conjuntos anidados](../modelo-de-conjuntos-anidados/) da lecturas de subárboles muy rápidas pero hace que cada inserción renumere una parte grande del árbol. La [Tabla de clausura](../tabla-de-clausura/) guarda cada par de ancestro y descendiente en una tabla aparte, lo que da integridad y flexibilidad a costa de un almacenamiento cuadrático en el peor caso. La ruta materializada queda en medio: inserciones baratas, lecturas baratas, movimientos moderadamente caros.
- **Usa el tipo nativo cuando lo tengas.** `ltree` de PostgreSQL guarda etiquetas como `Electronics.Audio.Headphones`, admite índices GiST y tiene operadores de ancestro (`@>`) y de descendiente (`<@`). El tipo `hierarchyid` de SQL Server es una ruta materializada binaria compacta con métodos integrados como `IsDescendantOf`.
- **Usa claves estables, no nombres.** Una ruta construida a partir de nombres visibles se rompe la primera vez que alguien renombra una categoría. Las claves sustitutas nunca cambian.
- **Rellena para ordenar.** Si necesitas que `ORDER BY path` produzca el orden de los hermanos, guarda segmentos de ancho fijo (`/0001/0004/`) o una clave de orden por nivel.
- **Escapa los comodines.** Si los segmentos pueden contener `%` o `_`, escápalos antes de construir un patrón `LIKE`. Las claves numéricas evitan el problema por completo.
- **Cuida la intercalación.** Algunas intercalaciones ignoran la puntuación o no comparan byte a byte, lo que rompe los recorridos por rango de prefijo; usa una intercalación binaria o C, o una clase de operadores como `text_pattern_ops`.
- **Prueba más a fondo el camino de los movimientos.** Las pruebas basadas en propiedades que crean y mueven nodos al azar, y luego recalculan cada ruta a partir de `parent_id` y comparan, detectan casi todos los errores.

## Usos conocidos

- La extensión `ltree` de PostgreSQL implementa rutas materializadas con etiquetas, con operadores dedicados y soporte de índices.
- El tipo de dato `hierarchyid` de SQL Server codifica la posición de un nodo desde la raíz en una forma binaria compacta.
- La documentación de modelado de datos de MongoDB describe las rutas materializadas como uno de sus patrones de árbol.
- Django Treebeard ofrece un árbol de ruta materializada (`MP_Node`) junto con implementaciones de conjuntos anidados y de lista de adyacencia.
- Los sistemas de archivos exponen la misma idea a nivel de API: la ruta absoluta de un archivo es su linaje materializado.

## Patrones relacionados

- [Lista de adyacencia](../lista-de-adyacencia/): la base normalizada; conserva su `parent_id` junto a la ruta como la fuente de verdad.
- [Tabla de clausura](../tabla-de-clausura/): guarda cada relación de ancestro como su propia fila, cambiando almacenamiento por integridad y movimientos baratos.
- [Modelo de conjuntos anidados](../modelo-de-conjuntos-anidados/): codifica el árbol como números izquierdos y derechos; más rápido para algunas lecturas, mucho peor para las inserciones.
- [Desnormalización](../desnormalización/): la técnica general que este patrón aplica a las jerarquías.
- [Tabla de índices](../tabla-de-índices/): otra forma de añadir una estructura secundaria con la forma de las consultas junto a los datos primarios.
- [Vista materializada](../vista-materializada/): precalcula los resultados de las consultas a nivel de vista en lugar de por fila.

## Referencias y lecturas adicionales

- Joe Celko, *Joe Celko's Trees and Hierarchies in SQL for Smarties*, 2.ª edición, Morgan Kaufmann, 2012. El panorama estándar de las codificaciones de árboles en SQL, incluida la enumeración de rutas.
- Bill Karwin, *SQL Antipatterns: Avoiding the Pitfalls of Database Programming*, Pragmatic Bookshelf, 2010, capítulo «Naive Trees». Compara la lista de adyacencia, la enumeración de rutas, los conjuntos anidados y la tabla de clausura.
- Documentación de PostgreSQL, «ltree: hierarchical tree-like data type». <https://www.postgresql.org/docs/current/ltree.html>
- Microsoft, «Hierarchical data (SQL Server)», documentación de SQL Server. <https://learn.microsoft.com/en-us/sql/relational-databases/hierarchical-data-sql-server>
- Documentación de MongoDB, «Model Tree Structures with Materialized Paths». <https://www.mongodb.com/docs/manual/tutorial/model-tree-structures-with-materialized-paths/>
- Wikipedia, «Tree (abstract data type)». <https://en.wikipedia.org/wiki/Tree_(abstract_data_type)>
