---
title: Mapeo de clave foránea
slug: mapeo-de-clave-foránea
category: enterprise-application
kind: pattern
summary: Mapea una referencia entre objetos a una columna de clave foránea en la tabla que hace la referencia, y mapea una colección a las claves foráneas que apuntan de regreso a su dueño.
aliases:
  - Asociación por clave foránea
  - Foreign Key Mapping
  - Foreign Key Association
tags:
  - object-relational-mapping
  - persistence
  - associations
  - relational-databases
related:
  - mapeo-de-tabla-de-asociación
  - mapeo-dependiente
  - campo-de-identidad
  - mapa-de-identidad
  - carga-diferida
  - mapeador-de-datos
  - unidad-de-trabajo
  - problema-de-consultas-n-1
---
# Mapeo de clave foránea

## Resumen

El mapeo de clave foránea convierte una referencia entre dos objetos en una [clave foránea](https://en.wikipedia.org/wiki/Foreign_key) entre sus tablas. Una referencia de un solo valor se convierte en una columna en la fila que hace la referencia, con la clave de la otra fila; una colección se guarda al revés, como claves foráneas en las filas hijas que apuntan de regreso al dueño. El mapeador traduce entre referencias en memoria y valores de clave en ambas direcciones.

## También conocido como

Asociación por clave foránea (Foreign Key Association). La mayoría de las herramientas de mapeo objeto-relacional (ORM) lo describen mediante sus anotaciones en lugar de con un nombre: "many-to-one" y "one-to-many" en Hibernate y la Java Persistence API, "belongs_to" y "has_many" en Rails, y relaciones "required" u "optional" en Entity Framework Core.

## Intención

Preservar los vínculos entre objetos cuando los guardas en una base de datos relacional, usando el propio mecanismo de vínculos de la base de datos, para que puedas reconstruir el grafo de objetos al cargar y la base de datos siga haciendo cumplir la integridad referencial.

## Problema

Los objetos se refieren unos a otros directamente. En una aplicación de mesa de ayuda, un objeto `Agent` tiene una referencia al `Team` al que pertenece, y un `Team` tiene una lista de sus agentes. Esas referencias son direcciones de memoria. No significan nada una vez que el proceso termina, y una tabla relacional no puede guardarlas.

Las tablas vinculan filas de otra forma: guardando la clave de otra fila como un valor ordinario. El [desajuste de impedancia objeto-relacional](https://en.wikipedia.org/wiki/Object%E2%80%93relational_impedance_mismatch) se nota mucho aquí. Los objetos pueden tener una colección de referencias en un campo, mientras que una columna relacional guarda un solo valor, así que un equipo no puede guardar "una lista de IDs de agentes" en una sola celda sin abandonar la [primera forma normal](https://en.wikipedia.org/wiki/First_normal_form). Un vínculo uno a muchos tiene que invertirse: el lado de muchos guarda la clave, y el lado de uno encuentra a sus hijos con una consulta.

Así que necesitas una traducción disciplinada. Al guardar, convierte cada referencia en una clave. Al cargar, convierte cada clave de nuevo en una referencia, sin crear una segunda copia de un objeto que ya está en memoria. Y cuando alguien cambia una colección (mueve a un agente de Facturación a Escalamientos), determina qué filas actualizar.

## Contexto y fuerzas

- **Los objetos navegan en ambos sentidos; las tablas guardan una dirección.** Un equipo lista a sus agentes y un agente conoce a su equipo, pero la base de datos registra el vínculo una sola vez, en `agents.team_id`.
- **La identidad debe sobrevivir al viaje de ida y vuelta.** Dos agentes del mismo equipo deben referenciar el mismo objeto `Team` después de cargar. De lo contrario, las ediciones a una copia desaparecen en silencio.
- **Las colecciones cambian en su lugar.** El código agrega y quita elementos de listas; la base de datos necesita inserciones, actualizaciones o eliminaciones de filas específicas.
- **Cargar de forma demasiado anticipada es caro.** Seguir cada clave foránea al cargar puede traer media base de datos a memoria. Seguirlas de forma diferida puede producir una consulta por fila.
- **La base de datos puede protegerte.** Una restricción de clave foránea rechaza las referencias huérfanas. Mapear sobre restricciones reales mantiene fuera los datos malos incluso cuando el código de la aplicación tiene bugs.
- **El orden de escritura importa.** Una fila debe existir antes de que otra fila pueda referenciarla, y un padre no puede eliminarse mientras haya hijos que todavía lo apunten.

## Solución

Dale a cada objeto mapeado un [Campo de identidad](../campo-de-identidad/) para que tenga una clave que otras filas puedan guardar. Luego mapea cada asociación según su dirección:

- **Referencia de un solo valor.** Agrega una columna de clave foránea a la tabla del objeto que hace la referencia. Al guardar, escribe la clave del objeto referenciado (o null). Al cargar, lee la clave y pídele el objeto al otro mapeador, revisando primero un [Mapa de identidad](../mapa-de-identidad/) para reutilizar un objeto que ya esté cargado.
- **Colección (uno a muchos).** Pon en la tabla hija una clave foránea que apunte al dueño. Al cargar, consulta la tabla hija por la clave del dueño. Al guardar, compara la colección con lo que tiene la base de datos y actualiza los hijos que se unieron o se fueron.

Hay tres formas comunes de guardar una colección modificada. Puedes eliminar todas las filas hijas y volver a insertarlas, lo cual solo es seguro cuando los hijos pertenecen exclusivamente al dueño (consulta [Mapeo dependiente](../mapeo-dependiente/)). Puedes hacer que el hijo sea el único lado que se guarda: la clave foránea del hijo refleja su referencia de regreso, y la lista del dueño es una vista de solo lectura. O puedes comparar la colección con las claves guardadas y emitir actualizaciones específicas. La comparación funciona para hijos que tienen vida propia, como los agentes, que nunca deben eliminarse solo porque dejaron un equipo.

Participantes:

- **Objeto que hace la referencia** (`Agent`), que tiene una referencia en memoria y una columna de clave foránea en su tabla.
- **Objeto referenciado** (`Team`), cuyo campo de identidad proporciona la clave.
- **Mapeadores**, uno por clase, que convierten claves en referencias y viceversa.
- **Mapa de identidad**, que garantiza un objeto en memoria por fila.

## Estructura

```mermaid
flowchart LR
  subgraph Memory["In memory"]
    T["Team<br/>id, name<br/>members: Agent[]"]
    A["Agent<br/>id, name<br/>team: Team or null"]
  end
  subgraph Database["Database"]
    TT["teams<br/>id PK<br/>name"]
    AT["agents<br/>id PK<br/>name<br/>team_id FK"]
  end
  A -- "team" --> T
  T -- "members" --> A
  AT -- "team_id references teams.id" --> TT
  M["Mappers + Identity Map"] -. "key to reference" .-> Memory
  M -. "reference to key" .-> Database
```

En memoria, la asociación se puede navegar en ambas direcciones. En la base de datos vive en un solo lugar: la columna `team_id` de `agents`. Los mapeadores leen esa columna para llenar tanto el campo `team` del agente como la lista `members` del equipo, y la vuelven a escribir cuando cualquiera de los dos lados cambia. El mapa de identidad está entre ellos para que todos los agentes de Facturación apunten a la misma instancia de `Team`.

## Ejemplo

El ejemplo usa una pequeña interfaz SQL con la forma de los clientes comunes de PostgreSQL para Node.js. Ambos mapeadores comparten un mapa de identidad, y `TeamMapper.saveMembership` compara la colección en lugar de eliminar agentes.

```typescript
interface Sql {
  query<T>(text: string, params?: readonly unknown[]): Promise<T[]>;
  transaction<T>(work: (tx: Sql) => Promise<T>): Promise<T>;
}

class Team {
  readonly members: Agent[] = [];
  constructor(readonly id: number, public name: string) {}
}

class Agent {
  constructor(readonly id: number, public name: string, public team: Team | null) {}
}

type TeamRow = { id: number; name: string };
type AgentRow = { id: number; name: string; team_id: number | null };

class IdentityMap {
  readonly teams = new Map<number, Team>();
  readonly agents = new Map<number, Agent>();
}

class TeamMapper {
  constructor(private readonly db: Sql, private readonly map: IdentityMap) {}

  async find(id: number): Promise<Team> {
    const cached = this.map.teams.get(id);
    if (cached) return cached;

    const [row] = await this.db.query<TeamRow>("SELECT id, name FROM teams WHERE id = $1", [id]);
    if (!row) throw new Error(`Team ${id} not found`);
    const team = new Team(row.id, row.name);
    this.map.teams.set(id, team); // register before loading members to stop cycles

    const rows = await this.db.query<AgentRow>(
      "SELECT id, name, team_id FROM agents WHERE team_id = $1 ORDER BY name",
      [id],
    );
    for (const r of rows) {
      const agent = this.map.agents.get(r.id) ?? new Agent(r.id, r.name, team);
      this.map.agents.set(r.id, agent);
      team.members.push(agent);
    }
    return team;
  }

  // Diff the in-memory collection against the stored foreign keys.
  async saveMembership(team: Team, db: Sql = this.db): Promise<void> {
    const stored = await db.query<{ id: number }>("SELECT id FROM agents WHERE team_id = $1", [team.id]);
    const before = new Set(stored.map((r) => r.id));
    const after = new Set(team.members.map((a) => a.id));

    const removed = [...before].filter((id) => !after.has(id));
    const added = [...after].filter((id) => !before.has(id));

    if (removed.length > 0) {
      // The team_id guard stops us from undoing a move another team already saved.
      await db.query("UPDATE agents SET team_id = NULL WHERE id = ANY($1) AND team_id = $2", [removed, team.id]);
    }
    if (added.length > 0) {
      await db.query("UPDATE agents SET team_id = $1 WHERE id = ANY($2)", [team.id, added]);
    }
  }
}

class AgentMapper {
  constructor(
    private readonly db: Sql,
    private readonly map: IdentityMap,
    private readonly teams: TeamMapper,
  ) {}

  async find(id: number): Promise<Agent> {
    const cached = this.map.agents.get(id);
    if (cached) return cached;

    const [row] = await this.db.query<AgentRow>("SELECT id, name, team_id FROM agents WHERE id = $1", [id]);
    if (!row) throw new Error(`Agent ${id} not found`);
    // Single-valued reference: key to object, through the identity map.
    const team = row.team_id === null ? null : await this.teams.find(row.team_id);
    return this.map.agents.get(id) ?? this.register(new Agent(row.id, row.name, team));
  }

  async insert(name: string, team: Team | null): Promise<Agent> {
    const [row] = await this.db.query<{ id: number }>(
      "INSERT INTO agents (name, team_id) VALUES ($1, $2) RETURNING id",
      [name, team?.id ?? null], // object to key
    );
    const agent = this.register(new Agent(row.id, name, team));
    team?.members.push(agent);
    return agent;
  }

  private register(agent: Agent): Agent {
    this.map.agents.set(agent.id, agent);
    return agent;
  }
}

function moveAgent(agent: Agent, to: Team): void {
  const from = agent.team;
  if (from) from.members.splice(from.members.indexOf(agent), 1);
  to.members.push(agent);
  agent.team = to; // keep both sides of the association consistent
}

// Usage: reassign an agent and persist both collections in one transaction.
export async function reassign(db: Sql, agentId: number, toTeamId: number): Promise<void> {
  const map = new IdentityMap();
  const teams = new TeamMapper(db, map);
  const agents = new AgentMapper(db, map, teams);

  const agent = await agents.find(agentId);
  const from = agent.team;
  const to = await teams.find(toTeamId);
  moveAgent(agent, to);

  await db.transaction(async (tx) => {
    await teams.saveMembership(to, tx);
    if (from) await teams.saveMembership(from, tx);
  });
}
```

Observa tres detalles. `find` registra el equipo en el mapa de identidad antes de cargar a los miembros, lo que evita que un ciclo (el equipo carga al agente, el agente carga al equipo) se repita para siempre. `moveAgent` actualiza ambos lados de la asociación, porque nada en memoria lo hace por ti. Y la guarda `AND team_id = $2` hace irrelevante el orden de guardado: si Escalamientos guarda primero y reclama al agente, el "quitar" posterior de Facturación no encuentra ninguna fila que coincida y deja al agente en paz.

El esquema correspondiente es corto: `agents.team_id integer NULL REFERENCES teams(id)` más un índice sobre `team_id`. Muchas bases de datos no indexan automáticamente las columnas de clave foránea, y sin el índice cada `find` de un equipo recorre toda la tabla de agentes.

## Cuándo usarlo

- Dos clases tienen una relación uno a uno o muchos a uno, como un pedido y su cliente, o un envío y su almacén.
- Un padre tiene una colección uno a muchos de hijos que son objetos independientes por derecho propio, como un equipo y sus agentes.
- Quieres que la base de datos haga cumplir la [integridad referencial](https://en.wikipedia.org/wiki/Referential_integrity) del vínculo con una restricción.
- Estás escribiendo o configurando un [Mapeador de datos](../mapeador-de-datos/) y necesitas la forma por defecto de persistir referencias.
- Las consultas de las herramientas de reportes deben poder hacer join de las tablas directamente con SQL simple.

## Cuándo no usarlo

- La relación es muchos a muchos, como personas empleadas y habilidades. Una columna de clave foránea no puede contener varios valores; usa [Mapeo de tabla de asociación](../mapeo-de-tabla-de-asociación/).
- Los hijos pertenecen por completo a un solo padre, nunca se comparten y nunca se consultan solos. [Mapeo dependiente](../mapeo-dependiente/) permite que el mapeador del dueño los guarde en bloque, sin comparar.
- El "objeto" referenciado es en realidad un valor sin identidad, como una cantidad de dinero o una dirección. Usa [Valor incrustado](../valor-incrustado/) y guarda sus campos en la fila del dueño.
- Los datos referenciados viven en otro servicio o base de datos. Una clave foránea no puede cruzar esa frontera; guarda el identificador remoto como un valor simple y acepta que nada lo hace cumplir.
- Un subgrafo completo solo se carga y se guarda como un solo bloque y nunca se consulta. [LOB serializado](../lob-serializado/) puede ser más simple.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Usa el mecanismo nativo de vínculos de la base de datos, así que las restricciones, las cascadas y los joins funcionan. | Las colecciones se guardan al revés, así que guardar una lista implica comparar o reescribir filas hijas. |
| El esquema se mantiene normalizado y legible para cualquier herramienta SQL. | Cargar un grafo de forma ingenua dispara el [Problema de consultas N+1](../problema-de-consultas-n-1/). |
| Una columna por referencia es barata de guardar e indexar. | Los vínculos muchos a muchos necesitan otro patrón. |
| Funciona con cualquier base de datos relacional y cualquier ORM. | El orden de inserción y eliminación debe respetar las restricciones, lo que complica el procesamiento por lotes. |
| La navegación bidireccional en memoria no cuesta nada extra en almacenamiento. | Ambos lados en memoria deben mantenerse consistentes a mano. |

La tensión central está entre cómo los objetos guardan colecciones y cómo las tablas guardan vínculos. El mapeo de clave foránea adopta la visión de la tabla, lo que te da integridad, forma normal y acceso con SQL simple, y a cambio tu código de mapeo tiene que traducir las ediciones de colecciones en actualizaciones de filas y decidir cuánto del grafo cargar. La mayoría de los bugs viven en esa traducción, sobre todo en el camino de guardado de las colecciones y en cadenas accidentales de cargas diferidas.

## Notas de implementación

- **Elige un lado dueño.** En las asociaciones bidireccionales, decide qué lado escribe su estado. La Java Persistence API lo llama el "lado dueño" e ignora el otro lado (`mappedBy`) al guardar. Escribir desde ambos lados invita a actualizaciones en conflicto.
- **Carga por lotes para evitar N+1.** Cuando cargues 200 pedidos, junta los IDs de sus clientes y trae a los clientes en una sola consulta `WHERE id = ANY($1)`, o haz un join. Combínalo con [Carga diferida](../carga-diferida/) para las referencias que rara vez sigues.
- **Ordena las escrituras por dependencia.** Inserta los padres antes que los hijos y elimina los hijos antes que los padres. Una [Unidad de trabajo](../unidad-de-trabajo/) puede ordenar sus cambios pendientes, o puedes declarar las restricciones como `DEFERRABLE INITIALLY DEFERRED` en las bases de datos que lo admiten.
- **Elige a propósito la regla de eliminación.** `ON DELETE CASCADE` es la correcta para los hijos que pertenecen al dueño, `SET NULL` encaja con vínculos opcionales como el equipo del agente, y `RESTRICT` protege registros que nunca debes dejar huérfanos.
- **Indexa cada columna de clave foránea** por la que consultes. Las verificaciones de restricciones al eliminar padres también lo necesitan.
- **Prueba el caso de mover.** Los bugs más engañosos aparecen cuando un objeto sale de una colección y entra a otra en la misma transacción. Prueba ambos órdenes de guardado.

## Usos conocidos

- Hibernate y otros proveedores de la Java Persistence API mapean las asociaciones `@ManyToOne` y `@OneToMany` a columnas de clave foránea, con `@JoinColumn` para nombrar la columna.
- Active Record de Ruby on Rails implementa `belongs_to` y `has_many` con una columna `<name>_id` en la tabla hija.
- Entity Framework Core modela las relaciones uno a muchos y uno a uno con propiedades de clave foránea y puede generar las restricciones en las migraciones.
- El campo `ForeignKey` de Django crea una columna `<name>_id`, una restricción y un índice, y expone la colección inversa mediante un related manager.

## Patrones relacionados

- [Mapeo de tabla de asociación](../mapeo-de-tabla-de-asociación/): la alternativa para vínculos muchos a muchos, usando una tabla de vínculos aparte.
- [Mapeo dependiente](../mapeo-dependiente/): una especialización en la que el mapeador del dueño guarda los hijos que le pertenecen en exclusiva, lo que simplifica la actualización de colecciones.
- [Campo de identidad](../campo-de-identidad/): proporciona la clave que guarda una clave foránea.
- [Mapa de identidad](../mapa-de-identidad/): asegura que seguir una clave foránea devuelva el objeto que ya está en memoria.
- [Carga diferida](../carga-diferida/): pospone seguir una clave foránea hasta que el código toca la referencia.
- [Mapeador de datos](../mapeador-de-datos/): la capa que normalmente implementa este mapeo.
- [Unidad de trabajo](../unidad-de-trabajo/): ordena las inserciones y eliminaciones para que se cumplan las restricciones.
- [Problema de consultas N+1](../problema-de-consultas-n-1/): la trampa clásica de rendimiento al seguir claves foráneas una fila a la vez.

## Referencias y lecturas adicionales

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. La fuente del patrón, en el capítulo sobre patrones estructurales objeto-relacionales. <https://martinfowler.com/books/eaa.html>
- Martin Fowler, "Foreign Key Mapping", Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/foreignKeyMapping.html>
- Bill Karwin, *SQL Antipatterns: Avoiding the Pitfalls of Database Programming*, Pragmatic Bookshelf, 2010. El capítulo "Keyless Entry" defiende declarar restricciones de clave foránea. <https://pragprog.com/titles/bksqla/sql-antipatterns/>
- Scott W. Ambler, "Mapping Objects to Relational Databases: O/R Mapping In Detail", Agile Data. <http://www.agiledata.org/essays/mappingObjects.html>
- Documentación de PostgreSQL, "Constraints" (claves foráneas y acciones referenciales). <https://www.postgresql.org/docs/current/ddl-constraints.html>
- Microsoft, "Introduction to relationships", documentación de Entity Framework Core. <https://learn.microsoft.com/en-us/ef/core/modeling/relationships>
- Ruby on Rails Guides, "Active Record Associations". <https://guides.rubyonrails.org/association_basics.html>
- Hibernate ORM User Guide, "Associations". <https://docs.jboss.org/hibernate/orm/current/userguide/html_single/Hibernate_User_Guide.html>
- Wikipedia, "Foreign key". <https://en.wikipedia.org/wiki/Foreign_key>
