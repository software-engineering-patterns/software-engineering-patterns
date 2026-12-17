---
title: Tabla de clausura
slug: tabla-de-clausura
category: data
kind: pattern
summary: Guarda un árbol como una tabla aparte que contiene cada par de ancestro y descendiente, para que las consultas de subárboles y de ancestros se vuelvan uniones simples sin recursión.
aliases:
  - Tabla de clausura transitiva
  - Tabla de ancestros
  - Tabla puente (para jerarquías)
  - Closure Table
  - Transitive closure table
  - Ancestor table
  - Bridge table (for hierarchies)
tags:
  - relational-databases
  - hierarchical-data
  - trees
  - sql
related:
  - lista-de-adyacencia
  - modelo-de-conjuntos-anidados
  - ruta-materializada
  - mapeo-de-tabla-de-asociación
  - desnormalización
  - tabla-de-índices
---
# Tabla de clausura

## Resumen

Una tabla de clausura guarda una jerarquía como un conjunto de rutas: una fila por cada par de nodos donde uno es ancestro del otro, incluida una fila que enlaza cada nodo consigo mismo, normalmente con la distancia entre ellos. Pedir un subárbol completo o la ruta completa hasta la raíz se vuelve una sola unión indexada sin recursión. Bill Karwin popularizó el nombre y la recomienda en *SQL Antipatterns* como el modelo de árbol relacional más versátil, a costa de almacenamiento extra y escrituras de varias filas.

## También conocido como

Tabla de clausura transitiva (transitive closure table), tabla de ancestros (ancestor table), tabla de rutas (path table). En el modelado dimensional una estructura parecida se llama tabla puente de jerarquía. El nombre viene de la [clausura transitiva](https://en.wikipedia.org/wiki/Transitive_closure) de la relación de padre: cada par alcanzable siguiendo los enlaces al padre.

## Intención

Precalcular la alcanzabilidad de un árbol en una tabla para que las consultas de ancestros, descendientes y profundidad sean uniones simples que cualquier base de datos relacional pueda indexar, mientras se conserva la integridad referencial mediante claves foráneas ordinarias.

## Problema

Operas un foro de discusión. Los hilos pueden anidar respuestas a cualquier profundidad. La página del hilo muestra un comentario y todas sus respuestas, en orden. La herramienta de moderación necesita «borrar este comentario y todo lo que hay debajo». El servicio de notificaciones necesita cada ancestro de una respuesta nueva, para poder avisarle a cada autor de más arriba que alguien respondió en su subhilo. El equipo de analítica quiere los conteos de respuestas por comentario, a todas las profundidades, para el ordenamiento.

Con una [Lista de adyacencia](../lista-de-adyacencia/) (un `parent_id` por comentario), cada uno de estos es una consulta recursiva. Eso funciona, pero la página del hilo es la página más caliente del sitio y los hilos pueden llegar a miles de comentarios; ejecutar una consulta recursiva por cada vista de página, más otra por cada notificación, pone una carga real sobre la base de datos. Un [Modelo de conjuntos anidados](../modelo-de-conjuntos-anidados/) haría rápidas las lecturas, pero los comentarios se insertan constantemente, y cada inserción en conjuntos anidados renumera una parte grande de la tabla.

Necesitas lecturas tan baratas como una unión e inserciones que se mantengan baratas a medida que el foro crece.

## Contexto y fuerzas

- **Las lecturas dominan,** pero las escrituras también son frecuentes: llegan comentarios nuevos todo el tiempo.
- **Las consultas van en ambos sentidos:** hacia abajo (subárbol) y hacia arriba (ancestros), a menudo filtradas por profundidad.
- **La recursión es costosa a escala** o no está disponible en algunos caminos de consulta (un ORM que no puede expresarla, una herramienta de informes).
- **La integridad debería poder hacerse cumplir** con claves foráneas, algo que los modelos basados en intervalos no pueden proporcionar.
- **El almacenamiento es barato,** pero no gratis: el número de filas de rutas crece con la profundidad.
- **Los movimientos son raros** en la mayoría de los dominios (los comentarios casi nunca se mueven), pero algunos dominios (categorías, carpetas) los necesitan.

## Solución

Mantén los nodos en su propia tabla y agrega una segunda tabla, la tabla de clausura, con tres columnas:

- `ancestor`: un id de nodo.
- `descendant`: un id de nodo que está debajo de `ancestor` en el árbol, o que es igual a él.
- `depth`: cuántos niveles los separan (0 para la fila propia, 1 para un hijo directo).

Ambas columnas de id son claves foráneas hacia la tabla de nodos, y `(ancestor, descendant)` es la clave primaria. Entonces:

- **Subárbol de X:** une los nodos con las rutas `WHERE ancestor = X`.
- **Ancestros de X:** `WHERE descendant = X`, ordenados por profundidad descendente para una ruta de navegación.
- **Hijos de X:** `WHERE ancestor = X AND depth = 1`.
- **Insertar una hoja bajo P:** copia cada ruta que termina en P, apuntándola al nodo nuevo con la profundidad más uno, y agrega la fila propia.
- **Borrar un subárbol:** borra cada ruta cuyo descendiente esté en el subárbol, luego los nodos.
- **Mover un subárbol:** borra las rutas que conectan el subárbol con sus ancestros viejos, luego inserta el producto cruz de los ancestros del padre nuevo con los nodos del subárbol.

Muchas implementaciones también conservan una columna `parent_id` en la tabla de nodos. La lista de adyacencia es entonces la fuente de verdad de la estructura, y la tabla de clausura es un índice derivado que puede reconstruirse a partir de ella en cualquier momento.

## Estructura

```mermaid
flowchart LR
    subgraph Tree["Comment tree"]
        C1((1)) --> C2((2))
        C2 --> C3((3))
        C1 --> C4((4))
    end
    subgraph Paths["comment_path (ancestor, descendant, depth)"]
        direction TB
        P1["1,1,0 . 1,2,1 . 1,3,2 . 1,4,1"]
        P2["2,2,0 . 2,3,1"]
        P3["3,3,0"]
        P4["4,4,0"]
    end
    Tree -.->|"every reachable pair"| Paths
```

Para un árbol de cuatro comentarios, la tabla de clausura guarda nueve filas: cuatro filas propias y una fila por cada par de ancestro y descendiente. El subárbol del comentario 2 son las filas con ancestro 2 (los comentarios 2 y 3). Los ancestros del comentario 3 son las filas con descendiente 3 (los comentarios 1, 2 y 3). Ninguna de las dos consultas necesita saber qué tan profundo es el árbol.

## Ejemplo

Las tablas, en PostgreSQL:

```sql
CREATE TABLE comment (
  id         bigserial PRIMARY KEY,
  thread_id  bigint NOT NULL,
  parent_id  bigint REFERENCES comment(id),
  author_id  bigint NOT NULL,
  body       text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE comment_path (
  ancestor   bigint NOT NULL REFERENCES comment(id) ON DELETE CASCADE,
  descendant bigint NOT NULL REFERENCES comment(id) ON DELETE CASCADE,
  depth      integer NOT NULL CHECK (depth >= 0),
  PRIMARY KEY (ancestor, descendant)
);
CREATE INDEX comment_path_descendant_idx ON comment_path (descendant, ancestor);
```

El repositorio mantiene consistentes las dos tablas dentro de transacciones:

```typescript
interface Db {
  query<T>(sql: string, params?: unknown[]): Promise<T[]>;
  transaction<T>(work: (tx: Db) => Promise<T>): Promise<T>;
}

export interface CommentRow {
  id: number;
  parentId: number | null;
  authorId: number;
  body: string;
  depth: number;
}

export class InvalidMoveError extends Error {}

export class CommentTree {
  constructor(private readonly db: Db) {}

  async reply(threadId: number, parentId: number | null, authorId: number, body: string): Promise<number> {
    return this.db.transaction(async (tx) => {
      const [row] = await tx.query<{ id: number }>(
        "INSERT INTO comment (thread_id, parent_id, author_id, body) VALUES ($1, $2, $3, $4) RETURNING id",
        [threadId, parentId, authorId, body],
      );
      await tx.query(
        `INSERT INTO comment_path (ancestor, descendant, depth)
         SELECT ancestor, $1, depth + 1 FROM comment_path WHERE descendant = $2
         UNION ALL
         SELECT $1, $1, 0`,
        [row.id, parentId],
      );
      return row.id;
    });
  }

  /** The comment and every reply beneath it, with depth relative to the comment. */
  async subtree(commentId: number): Promise<CommentRow[]> {
    return this.db.query<CommentRow>(
      `SELECT c.id, c.parent_id AS "parentId", c.author_id AS "authorId", c.body, p.depth
         FROM comment_path p JOIN comment c ON c.id = p.descendant
        WHERE p.ancestor = $1
        ORDER BY p.depth, c.created_at`,
      [commentId],
    );
  }

  /** Authors of every comment above this one, nearest first, for reply notifications. */
  async upstreamAuthors(commentId: number): Promise<number[]> {
    const rows = await this.db.query<{ authorId: number }>(
      `SELECT c.author_id AS "authorId"
         FROM comment_path p JOIN comment c ON c.id = p.ancestor
        WHERE p.descendant = $1 AND p.depth > 0
        ORDER BY p.depth`,
      [commentId],
    );
    return [...new Set(rows.map((r) => r.authorId))];
  }

  async replyCounts(threadId: number): Promise<Map<number, number>> {
    const rows = await this.db.query<{ id: number; replies: number }>(
      `SELECT p.ancestor AS id, count(*)::int - 1 AS replies
         FROM comment_path p JOIN comment c ON c.id = p.ancestor
        WHERE c.thread_id = $1
        GROUP BY p.ancestor`,
      [threadId],
    );
    return new Map(rows.map((r) => [r.id, r.replies]));
  }

  async deleteSubtree(commentId: number): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.query(
        `DELETE FROM comment WHERE id IN (
           SELECT descendant FROM comment_path WHERE ancestor = $1
         )`,
        [commentId],
      ); // path rows go with them through ON DELETE CASCADE
    });
  }

  /** Re-parent a comment and its replies, for example when a moderator fixes a misplaced reply. */
  async move(commentId: number, newParentId: number): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.query("LOCK TABLE comment_path IN SHARE ROW EXCLUSIVE MODE");
      const inside = await tx.query(
        "SELECT 1 FROM comment_path WHERE ancestor = $1 AND descendant = $2",
        [commentId, newParentId],
      );
      if (inside.length > 0) throw new InvalidMoveError("Cannot move a comment beneath its own reply");

      // Disconnect the subtree from its old ancestors (keep paths inside the subtree).
      await tx.query(
        `DELETE FROM comment_path
          WHERE descendant IN (SELECT descendant FROM comment_path WHERE ancestor = $1)
            AND ancestor IN (SELECT ancestor FROM comment_path WHERE descendant = $1 AND ancestor <> $1)`,
        [commentId],
      );
      // Connect every new ancestor to every node in the subtree.
      await tx.query(
        `INSERT INTO comment_path (ancestor, descendant, depth)
         SELECT up.ancestor, down.descendant, up.depth + down.depth + 1
           FROM comment_path up CROSS JOIN comment_path down
          WHERE up.descendant = $2 AND down.ancestor = $1`,
        [commentId, newParentId],
      );
      await tx.query("UPDATE comment SET parent_id = $1 WHERE id = $2", [newParentId, commentId]);
    });
  }
}
```

Un manejador de solicitudes para publicar una respuesta usa la tabla de clausura dos veces: una para insertar y otra para encontrar a quién notificar.

```typescript
declare const db: Db;
declare function notify(userIds: number[], message: string): Promise<void>;

const comments = new CommentTree(db);

export async function postReply(threadId: number, parentId: number, authorId: number, body: string) {
  const id = await comments.reply(threadId, parentId, authorId, body);
  const upstream = (await comments.upstreamAuthors(id)).filter((a) => a !== authorId);
  await notify(upstream, `New reply in a discussion you joined (comment ${id})`);
  return { id, notified: upstream.length };
}

const thread = await comments.subtree(1001);
const counts = await comments.replyCounts(42);
console.log(thread.length, counts.get(1001));
```

Cada lectura es una unión sobre una columna indexada. La inserción copia tantas filas de rutas como ancestros tenga el comentario nuevo, así que una respuesta a profundidad 6 escribe 7 filas: pocas, predecibles e independientes de qué tan grande sea el hilo.

## Cuándo usarlo

- Jerarquías con muchas lecturas donde consultas seguido subárboles completos y cadenas de ancestros: hilos de comentarios, categorías de productos, unidades organizacionales, herencia de permisos.
- Necesitas ambas direcciones (hacia arriba y hacia abajo) y filtros por profundidad, de forma eficiente.
- Quieres integridad referencial en la jerarquía mediante claves foráneas reales.
- Las consultas recursivas son demasiado lentas, o no están disponibles en el camino de código que las necesita.
- Las inserciones son frecuentes y los movimientos son raros, o los movimientos tocan subárboles pequeños.

## Cuándo no usarlo

- Árboles pequeños, o cargas de trabajo donde las consultas recursivas sobre una [Lista de adyacencia](../lista-de-adyacencia/) ya son lo bastante rápidas. La tabla extra es entonces pura complejidad.
- Árboles muy profundos con movimientos frecuentes de subárboles grandes. Un movimiento reescribe filas en proporción al tamaño del subárbol por el número de ancestros.
- Necesitas un recorrido ordenado y rápido de todo el árbol (un menú anidado completo en orden de despliegue). Un [Modelo de conjuntos anidados](../modelo-de-conjuntos-anidados/) o una [Ruta materializada](../ruta-materializada/) se ordenan de forma más natural.
- El almacenamiento es escaso y los árboles son profundos: una sola cadena de *d* nodos necesita unas *d* al cuadrado entre dos filas de rutas.
- La estructura es un grafo general con ciclos. Una tabla de clausura supone un árbol o, como mucho, un [grafo acíclico dirigido](https://en.wikipedia.org/wiki/Directed_acyclic_graph).

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Las consultas de subárboles y de ancestros son uniones únicas no recursivas | Una tabla extra, normalmente varias veces más grande que la tabla de nodos |
| El costo de inserción depende solo de la profundidad del nodo nuevo | Los movimientos reescriben muchas filas de rutas |
| Las claves foráneas mantienen las rutas consistentes con los nodos | Dos tablas deben mantenerse sincronizadas; los errores crean inconsistencias silenciosas |
| Los filtros por profundidad («solo los nietos») son triviales | El orden de los hermanos necesita una columna extra, como en otros modelos |
| Se extiende de forma natural a nodos con varios padres (DAG) | Cada escritura necesita una transacción que abarque ambas tablas |

La tensión central está entre la simplicidad de lectura y el costo de mantener datos derivados. La tabla de clausura es una respuesta precalculada a «quién está arriba o abajo de quién», y como todo precálculo debe mantenerse correcta a medida que cambia el árbol. Gana con claridad cuando las lecturas son frecuentes y los movimientos son raros. La mejor protección contra la desviación es conservar un `parent_id` como la fuente de verdad, mantener la tabla de clausura en la misma transacción (en el código de aplicación o en un trigger) y tener un proceso que pueda reconstruirla a partir de las referencias al padre y comparar.

## Notas de implementación

- **Incluye siempre la fila propia** (profundidad 0). Hace que las consultas de subárboles incluyan la raíz sin casos especiales y hace funcionar las sentencias de inserción y de movimiento.
- **Indexa en ambas direcciones:** la clave primaria sobre `(ancestor, descendant)` sirve a las consultas de subárboles; un segundo índice sobre `(descendant, ancestor)` sirve a las consultas de ancestros.
- **Guarda la profundidad.** Cuesta un entero y hace posibles las consultas de solo hijos, las rutas de navegación en orden y la sangría.
- **Serializa los cambios estructurales** con un candado o transacciones serializables. De lo contrario, dos movimientos concurrentes pueden crear un ciclo o rutas duplicadas.
- **Reconstruye desde cero cuando tengas dudas.** Una consulta recursiva sobre `parent_id` puede regenerar toda la tabla de clausura; ejecútala en las pruebas y en una revisión periódica de consistencia.
- **Triggers o código de aplicación.** Los triggers mantienen honesto a cada escritor; el código de aplicación es más fácil de probar y de leer. Elige uno y no los mezcles.
- **Los grafos acíclicos dirigidos necesitan conteos de rutas.** Cuando un nodo puede tener varios padres, el mismo par puede alcanzarse por varias rutas; guarda un conteo de rutas para que borrar una arista no quite pares que todavía son alcanzables de otra forma.

## Usos conocidos

- La gema `closure_tree` para Ruby on Rails mantiene una tabla de clausura (la llama tabla de jerarquía) junto con una referencia al padre.
- Los almacenes de datos al estilo Kimball usan tablas puente de jerarquía, la misma estructura, para agregar hechos sobre jerarquías organizacionales irregulares.
- *SQL Antipatterns* de Bill Karwin usa un hilo de comentarios con una tabla de clausura como su solución recomendada para los árboles.
- Doctrine Extensions para PHP proporciona una estrategia de tabla de clausura para las entidades de árbol.

## Patrones relacionados

- [Lista de adyacencia](../lista-de-adyacencia/): el modelo mínimo y la fuente de verdad habitual; la tabla de clausura a menudo se deriva de ella.
- [Modelo de conjuntos anidados](../modelo-de-conjuntos-anidados/): también da lecturas de subárboles no recursivas, pero sin claves foráneas y con inserciones costosas.
- [Ruta materializada](../ruta-materializada/): guarda la cadena de ancestros en una sola columna de cadena en lugar de en muchas filas.
- [Mapeo de tabla de asociación](../mapeo-de-tabla-de-asociación/): estructuralmente, la tabla de clausura es una tabla de enlace de muchos a muchos entre una tabla de nodos y ella misma.
- [Tabla de índices](../tabla-de-índices/): como una tabla de índices, es una estructura secundaria que existe para hacer rápidas consultas específicas.
- [Desnormalización](../desnormalización/): la tabla de clausura es una forma disciplinada de desnormalización, con restricciones revisadas.

## Referencias y lecturas adicionales

- Bill Karwin, *SQL Antipatterns, Volume 1: Avoiding the Pitfalls of Database Programming*, Pragmatic Bookshelf, 2022, capítulo «Naive Trees», que presenta la tabla de clausura como una solución. <https://pragprog.com/titles/bksap1/sql-antipatterns-volume-1/>
- Joe Celko, *Joe Celko's Trees and Hierarchies in SQL for Smarties*, 2.ª edición, Morgan Kaufmann, 2012. <https://shop.elsevier.com/books/joe-celkos-trees-and-hierarchies-in-sql-for-smarties/celko/978-0-12-387733-8>
- Ralph Kimball y Margy Ross, *The Data Warehouse Toolkit: The Definitive Guide to Dimensional Modeling*, 3.ª edición, Wiley, 2013, sobre las tablas puente de jerarquía.
- Vadim Tropashko, *SQL Design Patterns: Expert Guide to SQL Programming*, Rampant TechPress, 2006.
- Wikipedia, «Transitive closure». <https://en.wikipedia.org/wiki/Transitive_closure>
- Documentación de PostgreSQL, «WITH Queries (Common Table Expressions)», para reconstruir una tabla de clausura a partir de las referencias al padre. <https://www.postgresql.org/docs/current/queries-with.html>
- closure_tree, código fuente y documentación de la gema de Ruby. <https://github.com/ClosureTree/closure_tree>
