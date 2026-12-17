---
title: Lista de adyacencia
slug: lista-de-adyacencia
category: data
kind: pattern
summary: Guarda un árbol en una tabla relacional dándole a cada fila una clave foránea hacia su padre, y usa consultas recursivas para recorrerlo.
aliases:
  - Referencia al padre
  - Tabla padre-hijo
  - Tabla autorreferenciada
  - Adjacency List
  - Parent reference
  - Parent-child table
  - Self-referencing table
tags:
  - relational-databases
  - hierarchical-data
  - trees
  - sql
related:
  - tabla-de-clausura
  - modelo-de-conjuntos-anidados
  - ruta-materializada
  - compuesto
  - vista-materializada
  - desnormalización
---
# Lista de adyacencia

## Resumen

Una lista de adyacencia guarda una jerarquía en una sola tabla donde cada fila tiene una referencia a su fila padre. Es la forma más simple y más normalizada de poner un árbol en una base de datos relacional: las inserciones y los movimientos tocan una sola fila, y la base de datos puede hacer cumplir el enlace al padre con una clave foránea. Leer un subárbol completo o la ruta hasta la raíz necesita una consulta recursiva, que hoy admiten todas las bases de datos SQL convencionales.

## También conocido como

Referencia al padre (parent reference), tabla padre-hijo (parent-child table), tabla autorreferenciada (self-referencing table). *SQL Antipatterns* de Bill Karwin llama a la versión descuidada «Naive Trees»: una lista de adyacencia consultada con un número fijo de autouniones. El nombre se toma de la teoría de grafos, donde una [lista de adyacencia](https://en.wikipedia.org/wiki/Adjacency_list) es una estructura en memoria que lista los vecinos de cada vértice; el patrón de base de datos lista en cambio el único padre de cada nodo.

## Intención

Representar un [árbol](https://en.wikipedia.org/wiki/Tree_(data_structure)) con una fila por nodo y una referencia al padre por fila, para que la estructura sea fácil de cambiar e imposible de corromper con datos derivados desactualizados, y apoyarse en consultas recursivas para responder preguntas sobre ancestros y descendientes.

## Problema

Estás construyendo un sistema de recursos humanos. Cada persona empleada tiene un jefe, excepto la dirección general. Quienes dirigen personas quieren ver toda su línea de informe, no solo a sus subordinados directos. Nómina necesita el coste total de salarios bajo cada vicepresidencia. La página de perfil de la persona empleada muestra una ruta de navegación desde ella hasta la dirección general. Las reorganizaciones ocurren cada trimestre: equipos completos pasan a depender de una dirección nueva.

Podrías añadir una columna `manager_id` y darlo por hecho. Luego alguien escribe la consulta de «todos los subordinados» como tres autouniones porque hoy el organigrama tiene tres niveles de profundidad, y en silencio deja fuera a personas el día que aparece un cuarto nivel. Alguien más lee toda la tabla en memoria para recorrerla en el código de aplicación, lo que funciona con 200 personas empleadas y falla con 200 000. Mientras tanto, un script de reorganización asigna como jefe de una directora a uno de sus propios subordinados, creando un ciclo, y el generador recursivo de informes entra en un ciclo infinito.

Necesitas una representación de árbol que sea simple de cambiar, y una forma fiable de consultar a profundidad arbitraria.

## Contexto y fuerzas

- **Las escrituras deberían ser baratas y seguras.** Las reorganizaciones, las contrataciones y las salidas no deben requerir reescribir partes grandes de la tabla.
- **Las lecturas necesitan profundidad arbitraria.** Los subárboles y las rutas hasta la raíz pueden tener cualquier profundidad, y la profundidad cambia con el tiempo.
- **La integridad importa.** Cada padre debería existir, debería haber una raíz (o un conjunto conocido de raíces) y no debe haber ciclos.
- **Normalización.** Guardar datos derivados (rutas, listas de ancestros, números de intervalo) acelera las lecturas pero puede desincronizarse.
- **Las capacidades de las bases de datos varían.** Las expresiones de tabla común recursivas son SQL estándar (SQL:1999) y están disponibles en PostgreSQL, SQL Server, Oracle, SQLite y MySQL 8, pero los sistemas más antiguos y algunos ORM las hacen incómodas.
- **Tamaño y forma del árbol.** Un árbol profundo y grande hace que las consultas recursivas cuesten más que uno poco profundo y pequeño.

## Solución

Dale a la tabla una clave foránea autorreferenciada que admite nulos, `parent_id`, que apunta al padre del nodo. Los nodos raíz tienen un padre nulo. Indexa `parent_id` para que «los hijos de X» sea una búsqueda en el índice.

Responde las preguntas así:

- **Hijos de un nodo:** `WHERE parent_id = $1`.
- **Padre de un nodo:** lee la fila.
- **Subárbol completo:** una [expresión de tabla común recursiva](https://en.wikipedia.org/wiki/Hierarchical_and_recursive_queries_in_SQL) que empieza en el nodo y une repetidamente los hijos al resultado.
- **Ruta hasta la raíz:** la misma recursión en la otra dirección, siguiendo `parent_id` hacia arriba.
- **Mover un subárbol:** actualiza el `parent_id` de una fila, después de comprobar que el padre nuevo no esté dentro del subárbol que se mueve.
- **Borrar:** decide si los hijos se borran con el nodo (`ON DELETE CASCADE`), se vuelven a conectar al abuelo o bloquean el borrado (`ON DELETE RESTRICT`).

Los participantes son la **tabla de nodos** con su referencia al padre, la **clave foránea y las restricciones** que la mantienen consistente, y las **consultas recursivas** (o, en unas cuantas bases de datos, sintaxis propietaria como `CONNECT BY` de Oracle) que la recorren.

## Estructura

```mermaid
flowchart TB
    subgraph Table["employee table"]
        direction LR
        R1["id 1, Dana (CEO), parent null"]
        R2["id 2, Lee (VP Eng), parent 1"]
        R3["id 3, Sam (VP Sales), parent 1"]
        R4["id 4, Ari (Director), parent 2"]
        R5["id 5, Kim (Engineer), parent 4"]
    end
    T1((Dana)) --> T2((Lee))
    T1 --> T3((Sam))
    T2 --> T4((Ari))
    T4 --> T5((Kim))
```

Cada fila guarda solo a su padre. El árbol de la derecha está implícito en esas referencias. Para listar la organización de Lee, una consulta recursiva empieza en Lee (id 2), encuentra las filas cuyo padre es 2 (Ari), luego las filas cuyo padre es 4 (Kim), y se detiene cuando un paso no encuentra nada. Para construir la ruta de navegación de Kim, la consulta empieza en Kim y sigue las referencias al padre hasta Dana.

## Ejemplo

La tabla, en PostgreSQL:

```sql
CREATE TABLE employee (
  id         bigserial PRIMARY KEY,
  name       text NOT NULL,
  title      text NOT NULL,
  salary     integer NOT NULL,
  manager_id bigint REFERENCES employee(id) ON DELETE RESTRICT,
  CHECK (manager_id IS NULL OR manager_id <> id)
);
CREATE INDEX employee_manager_idx ON employee (manager_id);
```

Un pequeño repositorio en TypeScript envuelve las consultas recursivas, protege los movimientos contra los ciclos y convierte el resultado plano en una estructura anidada para la interfaz de usuario.

```typescript
interface Db {
  query<T>(sql: string, params?: unknown[]): Promise<T[]>;
  transaction<T>(work: (tx: Db) => Promise<T>): Promise<T>;
}

export interface EmployeeRow {
  id: number;
  name: string;
  title: string;
  salary: number;
  managerId: number | null;
  depth: number;
}

export interface OrgNode extends EmployeeRow {
  reports: OrgNode[];
}

export class CycleError extends Error {}

export class OrgChart {
  constructor(private readonly db: Db) {}

  async hire(name: string, title: string, salary: number, managerId: number | null): Promise<number> {
    const [row] = await this.db.query<{ id: number }>(
      "INSERT INTO employee (name, title, salary, manager_id) VALUES ($1, $2, $3, $4) RETURNING id",
      [name, title, salary, managerId],
    );
    return row.id;
  }

  /** The employee and everyone below them, at any depth. */
  async organization(rootId: number): Promise<EmployeeRow[]> {
    return this.db.query<EmployeeRow>(
      `WITH RECURSIVE org AS (
         SELECT id, name, title, salary, manager_id, 0 AS depth
           FROM employee WHERE id = $1
         UNION ALL
         SELECT e.id, e.name, e.title, e.salary, e.manager_id, org.depth + 1
           FROM employee e JOIN org ON e.manager_id = org.id
       )
       SELECT id, name, title, salary, manager_id AS "managerId", depth
         FROM org ORDER BY depth, name`,
      [rootId],
    );
  }

  /** Breadcrumb from the top of the company down to this employee. */
  async reportingLine(employeeId: number): Promise<EmployeeRow[]> {
    const rows = await this.db.query<EmployeeRow>(
      `WITH RECURSIVE line AS (
         SELECT id, name, title, salary, manager_id, 0 AS depth
           FROM employee WHERE id = $1
         UNION ALL
         SELECT m.id, m.name, m.title, m.salary, m.manager_id, line.depth + 1
           FROM employee m JOIN line ON m.id = line.manager_id
       )
       SELECT id, name, title, salary, manager_id AS "managerId", depth FROM line`,
      [employeeId],
    );
    return rows.reverse();
  }

  async salaryCost(rootId: number): Promise<number> {
    const org = await this.organization(rootId);
    return org.reduce((sum, e) => sum + e.salary, 0);
  }

  /** Move an employee, and implicitly their whole organization, under a new manager. */
  async reassign(employeeId: number, newManagerId: number): Promise<void> {
    await this.db.transaction(async (tx) => {
      // Serialize structural changes so two concurrent moves cannot create a cycle together.
      await tx.query("LOCK TABLE employee IN SHARE ROW EXCLUSIVE MODE");
      const [hit] = await tx.query<{ found: boolean }>(
        `WITH RECURSIVE up AS (
           SELECT id, manager_id FROM employee WHERE id = $1
           UNION ALL
           SELECT e.id, e.manager_id FROM employee e JOIN up ON e.id = up.manager_id
         )
         SELECT EXISTS (SELECT 1 FROM up WHERE id = $2) AS found`,
        [newManagerId, employeeId],
      );
      if (hit.found) throw new CycleError(`Employee ${newManagerId} reports to ${employeeId}`);
      await tx.query("UPDATE employee SET manager_id = $1 WHERE id = $2", [newManagerId, employeeId]);
    });
  }
}

export function toTree(rows: EmployeeRow[]): OrgNode | undefined {
  const nodes = new Map<number, OrgNode>(rows.map((r) => [r.id, { ...r, reports: [] }]));
  let root: OrgNode | undefined;
  for (const node of nodes.values()) {
    const parent = node.managerId === null ? undefined : nodes.get(node.managerId);
    if (parent && node.depth > 0) parent.reports.push(node);
    else root = node;
  }
  return root;
}
```

Usándolo en una reorganización:

```typescript
declare const db: Db;
const chart = new OrgChart(db);

const vpEngineering = 2;
const platformDirector = 4;
const dataDirector = 7;

const before = await chart.salaryCost(vpEngineering);
await chart.reassign(dataDirector, vpEngineering); // the data team now reports to engineering
const after = await chart.salaryCost(vpEngineering);
console.log(`Engineering cost changed by ${after - before}`);

const tree = toTree(await chart.organization(vpEngineering));
const crumbs = (await chart.reportingLine(platformDirector)).map((e) => e.name).join(" / ");
console.log(tree?.reports.length, crumbs);

await chart.reassign(vpEngineering, platformDirector).catch((e) => {
  if (e instanceof CycleError) console.warn("Rejected: would create a reporting cycle");
  else throw e;
});
```

El movimiento del equipo de datos reescribió una sola fila. Con un [Modelo de conjuntos anidados](../modelo-de-conjuntos-anidados/) habría renumerado una parte grande de la tabla; con una [Tabla de clausura](../tabla-de-clausura/) habría borrado e insertado una fila por cada par de ancestros y descendientes afectados. Esa es la fortaleza de la lista de adyacencia, y las consultas recursivas son lo que cuesta.

## Cuándo usarlo

- La jerarquía cambia a menudo: organigramas, árboles de carpetas, hilos de comentarios, desgloses de tareas de proyectos.
- Quieres la representación correcta más simple, que haga cumplir una clave foránea ordinaria, sin datos derivados que mantener sincronizados.
- Tu base de datos admite expresiones de tabla común recursivas, y los árboles son de tamaño moderado o las consultas suelen limitarse a un subárbol.
- La mayoría de las consultas tratan de los hijos o los padres directos, como expandir de forma perezosa una vista de árbol un nivel a la vez.
- Estás empezando y todavía no conoces tus patrones de lectura. Una lista de adyacencia es fácil de migrar a otros modelos después, porque todos pueden derivarse de ella.

## Cuándo no usarlo

- Cargas de trabajo con muchas lecturas que piden constantemente subárboles grandes sobre árboles enormes, donde las consultas recursivas se convierten en un cuello de botella. Considera una [Tabla de clausura](../tabla-de-clausura/), una [Ruta materializada](../ruta-materializada/) o un [Modelo de conjuntos anidados](../modelo-de-conjuntos-anidados/).
- Tu base de datos o tu ORM no puede ejecutar consultas recursivas y terminarías emitiendo una consulta por nivel desde el código de aplicación.
- Un nodo puede tener varios padres, como una lista de materiales donde una pieza aparece en muchos ensamblajes. Eso es un [grafo acíclico dirigido](https://en.wikipedia.org/wiki/Directed_acyclic_graph), y necesita una tabla de aristas separada (un [Mapeo de tabla de asociación](../mapeo-de-tabla-de-asociación/)) en lugar de una sola columna de padre.
- Necesitas consultar la ascendencia dentro de un índice de búsqueda o de un almacén de clave-valor que no puede hacer recursión. Desnormaliza la ruta dentro del documento en su lugar.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| El esquema más simple: una columna y una clave foránea | Las consultas de subárboles y de ancestros necesitan recursión |
| Los movimientos y las inserciones cambian una sola fila | Los subárboles profundos o grandes hacen caras las consultas recursivas |
| La base de datos hace cumplir la integridad referencial | Una clave foránea no impide los ciclos; la aplicación debe comprobarlos |
| No hay datos derivados que puedan desincronizarse | Los agregados sobre los subárboles (conteos, sumas) se recalculan en cada solicitud |
| Cualquier otro modelo de árbol puede derivarse de ella | Las implementaciones ingenuas con autouniones fijas se rompen en silencio en profundidades nuevas |

La tensión central está entre la simplicidad de escritura y el coste de lectura. La lista de adyacencia guarda la información mínima, así que cada cambio es barato y nada puede desincronizarse, pero cada pregunta sobre más de un nivel tiene que redescubrir la estructura en el momento de la consulta. Con consultas recursivas, ese coste suele ser aceptable: una consulta recursiva sobre unos cuantos miles de filas con un índice en la columna del padre se ejecuta en milisegundos. Cuando deja de ser aceptable, conserva la lista de adyacencia como la fuente de verdad y añade una estructura derivada (una tabla de clausura mantenida por triggers, una ruta en caché o una [Vista materializada](../vista-materializada/)) para las lecturas calientes, en lugar de reemplazarla.

## Notas de implementación

- **Indexa la columna del padre.** Sin eso, cada paso de la recursión recorre toda la tabla.
- **Impide explícitamente los ciclos.** Un `CHECK` impide que una fila sea su propio padre, pero los ciclos más largos necesitan la comprobación de ancestros que muestra el ejemplo, hecha en una transacción con bloqueo (o aislamiento serializable) para que los movimientos concurrentes no puedan combinarse en un ciclo.
- **Protege las consultas recursivas.** PostgreSQL 14 y posteriores admiten una cláusula `CYCLE` en las consultas recursivas; en otros sitios, rastrea la ruta visitada en un array o añade un límite de profundidad para que los datos corruptos no puedan causar un ciclo infinito.
- **Ordena a los hermanos a propósito.** Si el orden de visualización importa, añade una columna `position`; la referencia al padre por sí sola no tiene orden.
- **Decide la semántica del borrado.** Los borrados en cascada pueden quitar todo un departamento por accidente. `RESTRICT` más un paso explícito de «reasignar subordinados» suele ser más seguro para los datos de negocio.
- **Una raíz o muchas.** Un índice único de expresión como `CREATE UNIQUE INDEX one_root ON employee ((manager_id IS NULL)) WHERE manager_id IS NULL` hace cumplir una sola raíz, si esa es una regla del dominio.
- **Prueba con árboles profundos y anchos,** con un subárbol movido y con un intento de ciclo.

## Usos conocidos

- PostgreSQL, SQL Server, Oracle, SQLite y MySQL 8 admiten todos expresiones de tabla común recursivas, y su documentación usa tablas con referencia al padre como el ejemplo estándar.
- Oracle Database admite desde hace décadas consultas jerárquicas sobre tablas con referencia al padre con `CONNECT BY`.
- django-treebeard ofrece una implementación de lista de adyacencia junto con la ruta materializada y los conjuntos anidados, para que las ventajas y desventajas puedan compararse en una sola biblioteca.
- Los sistemas de archivos modelan los directorios con referencias al padre, y la entrada `..` de Unix es literalmente un puntero al padre.

## Patrones relacionados

- [Tabla de clausura](../tabla-de-clausura/): guarda cada par de ancestro y descendiente, cambiando almacenamiento y coste de escritura por lecturas rápidas; a menudo se mantiene junto con una lista de adyacencia.
- [Modelo de conjuntos anidados](../modelo-de-conjuntos-anidados/): codifica el árbol como intervalos anidados para lecturas de subárboles rápidas y escrituras lentas, el equilibrio opuesto.
- [Ruta materializada](../ruta-materializada/): guarda la ruta completa de cada nodo como una cadena, dando consultas por prefijo rápidas con un coste de escritura moderado.
- [Compuesto](../compuesto/): la contraparte orientada a objetos; una lista de adyacencia es una forma común de persistir una estructura compuesta.
- [Vista materializada](../vista-materializada/): puede guardar en caché los agregados recursivos caros, como los totales de los subárboles.
- [Desnormalización](../desnormalización/): el movimiento general detrás de cada alternativa a la lista de adyacencia que es más rápida de leer.

## Referencias y lecturas adicionales

- Joe Celko, *Joe Celko's Trees and Hierarchies in SQL for Smarties*, 2.ª edición, Morgan Kaufmann, 2012. <https://shop.elsevier.com/books/joe-celkos-trees-and-hierarchies-in-sql-for-smarties/celko/978-0-12-387733-8>
- Bill Karwin, *SQL Antipatterns, Volume 1: Avoiding the Pitfalls of Database Programming*, Pragmatic Bookshelf, 2022, capítulo «Naive Trees». <https://pragprog.com/titles/bksap1/sql-antipatterns-volume-1/>
- Documentación de PostgreSQL, «WITH Queries (Common Table Expressions)». <https://www.postgresql.org/docs/current/queries-with.html>
- Microsoft, «Hierarchical data (SQL Server)», documentación de SQL Server. <https://learn.microsoft.com/en-us/sql/relational-databases/hierarchical-data-sql-server>
- Wikipedia, «Hierarchical and recursive queries in SQL». <https://en.wikipedia.org/wiki/Hierarchical_and_recursive_queries_in_SQL>
- Vadim Tropashko, *SQL Design Patterns: Expert Guide to SQL Programming*, Rampant TechPress, 2006.
- Documentación de django-treebeard. <https://django-treebeard.readthedocs.io/>
