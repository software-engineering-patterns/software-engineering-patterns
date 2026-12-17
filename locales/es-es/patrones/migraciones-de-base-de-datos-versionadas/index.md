---
title: Migraciones de base de datos versionadas
slug: migraciones-de-base-de-datos-versionadas
category: data
kind: pattern
summary: Haz evolucionar un esquema de base de datos mediante una serie ordenada e inmutable de scripts de cambio numerados, con una tabla dentro de la base de datos que registra cuáles se han aplicado.
aliases:
  - Migraciones de esquema
  - Gestión de esquemas basada en migraciones
  - Scripts de cambio
  - Versioned Database Migrations
  - Schema Migrations
  - Migration-Based Schema Management
  - Change Scripts
tags:
  - schema-evolution
  - continuous-delivery
  - devops
  - version-control
related:
  - expandir-y-contraer
  - pipeline-de-despliegue
  - infraestructura-como-código
  - entrega-continua
  - despliegue-gradual
  - compila-una-vez-despliega-muchas
  - base-de-datos-por-servicio
---
# Migraciones de base de datos versionadas

## Resumen

Las migraciones de base de datos versionadas tratan cada cambio de esquema como un script pequeño con un número de versión único y ordenado, que se guarda en el control de versiones junto al código de la aplicación. Un ejecutor de migraciones compara los scripts en disco con una tabla de historial dentro de la base de datos y aplica, en orden, exactamente los que faltan. El resultado es que cada entorno, desde un portátil hasta producción, llega al mismo esquema repitiendo los mismos pasos.

## También conocido como

Migraciones de esquema (schema migrations), gestión de esquemas basada en migraciones (en contraste con la basada en el estado), scripts de cambio (change scripts), migraciones numeradas. Los nombres de las herramientas se han convertido en términos genéricos: «migraciones de Rails», «migraciones de Flyway», «changesets de Liquibase».

## Intención

Hacer que el esquema de la base de datos sea tan reproducible, revisable y desplegable como el código de la aplicación, registrando cada cambio como un paso inmutable, ordenado y aplicado automáticamente.

## Problema

Tu equipo opera un servicio de gestión de pedidos respaldado por PostgreSQL, en cuatro entornos: el portátil de cada persona desarrolladora, una base de datos de pruebas compartida, staging y producción. Los cambios de esquema se hacen a mano. Una persona desarrolladora añade un índice en staging con un cliente SQL, lo menciona en el pull request, y se supone que alguien ejecutará la misma sentencia en producción durante el lanzamiento.

En unos cuantos meses:

- Producción tiene un índice que staging no tiene, así que una consulta que es rápida en producción agota su tiempo de espera en staging y nadie puede reproducir un informe de rendimiento.
- Una columna se renombró en staging pero no en producción; el despliegue falla a las 18:00 con «column does not exist».
- La base de datos local de una persona desarrolladora nueva se construye a partir de un volcado `schema.sql` de hace tres meses, y la mitad de las pruebas fallan.
- Nadie puede decir cómo era el esquema cuando salió la versión del trimestre pasado, así que no se puede investigar un informe de error contra esa versión.

El código de la aplicación tiene historial, revisión y despliegue automatizado. El esquema, del que el código depende por completo, no tiene nada de eso. Este es el problema para el que se construyeron las herramientas de [migración de esquemas](https://en.wikipedia.org/wiki/Schema_migration).

## Contexto y fuerzas

- **El esquema y el código deben coincidir.** Cada versión de la aplicación espera una versión particular del esquema.
- **Los datos deben sobrevivir.** A diferencia del código, no puedes volver a desplegar una base de datos desde cero; los cambios deben transformar en su lugar los datos existentes.
- **Los entornos se desvían.** Cualquier paso manual tarde o temprano se omite, se repite o se hace distinto en algún sitio.
- **Los cambios necesitan revisión.** Un cambio de esquema puede bloquear una tabla o perder datos; merece el mismo escrutinio que el código.
- **Varias personas desarrolladoras cambian el esquema de forma concurrente.** Sus cambios deben fusionarse y aplicarse en un orden determinista.
- **Los despliegues están automatizados.** Un [Pipeline de despliegue](../pipeline-de-despliegue/) debería poder llevar cualquier base de datos a la versión requerida sin una persona.

## Solución

Mantén un directorio de scripts de migración en el repositorio de la aplicación. Cada script tiene una versión (un número de secuencia o una marca de tiempo), una descripción corta y el cambio mismo: DDL, correcciones de datos o ambos. Dentro de cada base de datos, mantén una tabla de historial que registra qué versiones se han aplicado, cuándo y con qué checksum.

Un ejecutor de migraciones, invocado en el momento del despliegue, hace lo siguiente:

1. Adquiere un bloqueo para que solo un ejecutor trabaje sobre la base de datos a la vez.
2. Crea la tabla de historial si no existe.
3. Lee las versiones aplicadas y verifica que sus scripts en disco no hayan cambiado (los checksums coinciden). Una migración editada que ya se aplicó es un error.
4. Aplica cada migración pendiente en orden de versión, idealmente cada una en su propia transacción, registrándola en la tabla de historial en la misma transacción.
5. Libera el bloqueo e informa de la versión nueva.

Tres reglas hacen que esto funcione: las migraciones son **inmutables** una vez aplicadas en cualquier lugar compartido (corrige los errores con una migración nueva), **ordenadas** (la versión define el orden, no la marca de tiempo del archivo ni el orden de fusión) y **automáticas** (ningún entorno se cambia a mano).

Los participantes son:

- **Scripts de migración**: pasos de cambio versionados e inmutables.
- **Tabla de historial**: el registro propio de la base de datos sobre su versión.
- **Ejecutor de migraciones**: aplica los scripts pendientes y valida el historial.
- **Pipeline de despliegue**: ejecuta el ejecutor antes de publicar (o como parte de publicar) el código que necesita el esquema nuevo.

Este patrón trata del mecanismo: cómo se aplican los cambios de forma consistente. No decide cómo secuenciar un cambio incompatible para que el código antiguo y el nuevo puedan coexistir. Eso es [Expandir y contraer](../expandir-y-contraer/), que usa migraciones versionadas para cada uno de sus pasos.

## Estructura

```mermaid
flowchart LR
    Repo["Repository<br/>V001__create_orders.sql<br/>V002__add_status.sql<br/>V003__index_customer.sql"] --> Runner["Migration runner"]
    Runner -->|"1. lock and read history"| History[("schema_migrations<br/>V001, V002")]
    Runner -->|"2. apply V003 in a transaction"| DB[("Application schema")]
    Runner -->|"3. record V003 and checksum"| History
    Pipeline["Deployment pipeline"] --> Runner
    Pipeline --> App["Deploy application version"]
```

El pipeline llama al ejecutor con los scripts de la compilación que se despliega. El ejecutor lee la tabla de historial, encuentra que falta V003, la aplica y la registra. Ejecutado contra una base de datos nueva, el mismo ejecutor aplica las tres; ejecutado otra vez de inmediato, no hace nada. Esa propiedad, el mismo comando produciendo el mismo resultado dondequiera que se ejecute, es lo que hace que los entornos converjan.

## Ejemplo

Los proyectos reales suelen usar una herramienta establecida, pero el núcleo es lo bastante pequeño para mostrarlo completo. Este ejecutor lee archivos `.sql` con nombres como `V003__index_orders_by_customer.sql`, se protege contra ejecuciones concurrentes con un bloqueo consultivo de PostgreSQL y se niega a continuar si una migración aplicada fue editada.

```typescript
import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import pg from "pg";

interface Migration {
  version: number;
  description: string;
  sql: string;
  checksum: string;
}

const FILE_PATTERN = /^V(\d+)__([a-z0-9_]+)\.sql$/;
const LOCK_KEY = 72_340_001; // any constant shared by all runners of this app

export async function loadMigrations(dir: string): Promise<Migration[]> {
  const files = (await readdir(dir)).filter((f) => FILE_PATTERN.test(f));
  const migrations = await Promise.all(files.map(async (file) => {
    const [, version, description] = FILE_PATTERN.exec(file)!;
    const sql = await readFile(path.join(dir, file), "utf8");
    return {
      version: Number(version),
      description: description.replaceAll("_", " "),
      sql,
      checksum: createHash("sha256").update(sql).digest("hex"),
    };
  }));
  migrations.sort((a, b) => a.version - b.version);
  for (let i = 1; i < migrations.length; i++) {
    if (migrations[i].version === migrations[i - 1].version) {
      throw new Error(`Duplicate migration version ${migrations[i].version}`);
    }
  }
  return migrations;
}

export async function migrate(pool: pg.Pool, migrations: Migration[]): Promise<number[]> {
  const client = await pool.connect();
  const applied: number[] = [];
  try {
    await client.query("SELECT pg_advisory_lock($1)", [LOCK_KEY]);
    await client.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
      version     integer PRIMARY KEY,
      description text NOT NULL,
      checksum    text NOT NULL,
      applied_at  timestamptz NOT NULL DEFAULT now()
    )`);

    const { rows } = await client.query<{ version: number; checksum: string }>(
      "SELECT version, checksum FROM schema_migrations ORDER BY version",
    );
    const history = new Map(rows.map((r) => [r.version, r.checksum]));
    const onDisk = new Map(migrations.map((m) => [m.version, m]));

    for (const [version, checksum] of history) {
      const m = onDisk.get(version);
      if (!m) throw new Error(`Applied migration V${version} is missing from disk`);
      if (m.checksum !== checksum) throw new Error(`Migration V${version} was edited after it was applied`);
    }

    const latestApplied = Math.max(0, ...history.keys());
    for (const m of migrations) {
      if (history.has(m.version)) continue;
      if (m.version < latestApplied) {
        throw new Error(`V${m.version} is older than applied V${latestApplied}; renumber it`);
      }
      await client.query("BEGIN");
      try {
        await client.query(m.sql);
        await client.query(
          "INSERT INTO schema_migrations (version, description, checksum) VALUES ($1, $2, $3)",
          [m.version, m.description, m.checksum],
        );
        await client.query("COMMIT");
        applied.push(m.version);
      } catch (error) {
        await client.query("ROLLBACK");
        throw new Error(`Migration V${m.version} (${m.description}) failed`, { cause: error });
      }
    }
    return applied;
  } finally {
    await client.query("SELECT pg_advisory_unlock($1)", [LOCK_KEY]).catch(() => undefined);
    client.release();
  }
}
```

El paso de despliegue lo ejecuta antes de que la nueva versión de la aplicación empiece a recibir tráfico:

```typescript
// scripts/migrate.ts, run by the deployment pipeline
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
try {
  const migrations = await loadMigrations(new URL("../migrations", import.meta.url).pathname);
  const applied = await migrate(pool, migrations);
  console.log(applied.length ? `Applied: ${applied.map((v) => `V${v}`).join(", ")}` : "Schema is up to date");
} finally {
  await pool.end();
}
```

Un archivo de migración en sí es SQL simple que quien revisa lee en el pull request. `V003__index_orders_by_customer.sql` contiene una sola sentencia, `CREATE INDEX orders_customer_id_created_at_idx ON orders (customer_id, created_at DESC);`, y nada más: ni condicionales, ni comprobaciones de entorno, ni protecciones «if not exists» que esconderían la desviación.

Tres decisiones del ejecutor importan más que el resto. La comprobación del checksum convierte «alguien editó el historial» de una divergencia silenciosa en un fallo ruidoso. La comprobación de orden detecta dos ramas que eligieron ambas V003 o una rama fusionada después de que salió una versión posterior (algunas herramientas permiten la aplicación fuera de orden como opción; es una elección deliberada, no un valor predeterminado). Y registrar la versión en la misma transacción que el cambio significa que una caída no puede dejar una migración registrada a medias en las bases de datos con DDL transaccional como PostgreSQL. En MySQL, donde la mayoría del DDL hace commit implícito, mantén cada migración en una sola sentencia para que un fallo sea fácil de diagnosticar.

## Cuándo usarlo

- Cualquier aplicación con un esquema relacional que viva más que un prototipo y se ejecute en más de un entorno.
- Equipos que practican la [Entrega continua](../entrega-continua/), donde el pipeline debe desplegar los cambios de esquema sin pasos humanos.
- Varias personas desarrolladoras cambian el esquema en paralelo y necesitan que sus cambios se fusionen y se ordenen de forma determinista.
- Necesitas un rastro de auditoría de cuándo llegó cada cambio de esquema a cada entorno.
- Los datos de referencia (códigos de país, estados de pedido) deben ser idénticos en cada entorno.

## Cuándo no usarlo

- Bases de datos desechables o puramente derivadas (cachés, índices de búsqueda, réplicas de informes reconstruidas a partir de una fuente); reconstrúyelas en lugar de migrarlas.
- Almacenes sin esquema donde la aplicación ya tolera las formas antiguas de los documentos; las migraciones de datos todavía pueden ser útiles, pero un historial completo del esquema aporta poco. Considera actualizaciones perezosas al leer con un [Lector tolerante](../lector-tolerante/).
- Cuando tu equipo prefiere con fuerza la gestión declarativa basada en el estado: describes el esquema deseado y una herramienta calcula la diferencia. Ese enfoque les va bien a algunos equipos, aunque los cambios que transforman datos todavía necesitan pasos escritos a mano.
- Como una forma de hacer seguros por sí solos los cambios incompatibles. Una migración que elimina una columna sigue rompiendo la versión en ejecución; para eso necesitas [Expandir y contraer](../expandir-y-contraer/).

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Cada entorno converge al mismo esquema mediante los mismos pasos | El historial completo se alarga; las instalaciones nuevas repiten cientos de scripts |
| Los cambios de esquema se revisan, se versionan y se publican con el código | La inmutabilidad significa que los errores se corrigen con migraciones nuevas, no con ediciones |
| Los despliegues no necesitan pasos manuales en la base de datos | Las colisiones de versión entre ramas necesitan una convención para resolverse |
| La tabla de historial da un rastro de auditoría por entorno | Las migraciones de reversión a menudo no se prueban y no son fiables |
| Las transformaciones de datos viven junto al DDL que necesitan | Las migraciones de larga duración pueden bloquear los despliegues o las tablas |

La tensión central está entre un historial fiel y un presente cómodo. Las migraciones registran cómo llegaste aquí, que es lo que las hace fiables para aplicarse en cualquier lugar, pero nadie puede leer un esquema a partir de 400 scripts. Combínalas con una instantánea del esquema generada para leer y revisar, y periódicamente «compacta» o «establece una línea base» del historial antiguo (la mayoría de las herramientas lo admiten) una vez que cada entorno pasó una versión dada.

## Notas de implementación

- **Prefiere avanzar a las migraciones de reversión.** Muchas herramientas te permiten escribir un script «down» por migración. Rara vez se ejecutan y a menudo están mal, y no pueden restaurar datos eliminados. Una migración correctiva nueva, más las copias de seguridad, suele ser el camino más seguro.
- **Usa marcas de tiempo o un contador central para las versiones.** Las versiones con marca de tiempo (`20261211153000`) evitan las colisiones entre ramas; los números secuenciales son más legibles pero necesitan una regla para resolver los conflictos al fusionar.
- **Separa las migraciones de datos lentas.** Un relleno de datos sobre millones de filas no pertenece a una migración que bloquea el despliegue. Ejecútalo como un proceso por lotes, y después añade una migración de seguimiento que añada las restricciones.
- **Cuida los bloqueos.** Usa `CREATE INDEX CONCURRENTLY` en PostgreSQL (que no puede ejecutarse dentro de una transacción, así que tu ejecutor necesita una exclusión por migración) o las opciones de DDL en línea de MySQL.
- **Prueba las migraciones en el pipeline.** Aplica cada migración a una copia de un conjunto de datos del tamaño de producción en staging, y también a una base de datos vacía, para que funcionen tanto el camino de actualización como el de instalación nueva.
- **Decide quién ejecuta las migraciones.** Ejecutarlas al arrancar la aplicación es cómodo pero compite entre instancias (el bloqueo consultivo ayuda) y acopla el tiempo de arranque al trabajo del esquema. Un paso dedicado del pipeline o un proceso único antes del despliegue es más predecible.
- **Un solo dueño por esquema.** Con la [Base de datos por servicio](../base-de-datos-por-servicio/), cada servicio es dueño de sus migraciones. Las bases de datos compartidas con migraciones de varias bases de código son una fuente común de conflictos.

## Usos conocidos

- Active Record Migrations de Ruby on Rails, con archivos con marca de tiempo y una tabla `schema_migrations`, popularizó el enfoque en el desarrollo web.
- Flyway aplica migraciones SQL versionadas con nombres como `V1__description.sql` y valida los checksums de las migraciones aplicadas.
- Liquibase rastrea los changesets aplicados en una tabla `DATABASECHANGELOG`.
- Django y Entity Framework Core generan migraciones a partir de los cambios en los modelos y las aplican en orden.
- Herramientas de Node.js como Knex, node-pg-migrate y Prisma Migrate siguen el mismo modelo.

## Patrones relacionados

- [Expandir y contraer](../expandir-y-contraer/): secuencia los cambios incompatibles para que el código antiguo y el nuevo puedan coexistir; cada fase es una migración versionada.
- [Pipeline de despliegue](../pipeline-de-despliegue/): el lugar donde las migraciones se ejecutan automáticamente, antes o junto con el código que las necesita.
- [Infraestructura como código](../infraestructura-como-código/): la misma idea, cambios versionados y revisados, aplicada a servidores y redes.
- [Entrega continua](../entrega-continua/): la práctica que hace insostenibles los cambios manuales en la base de datos.
- [Despliegue gradual](../despliegue-gradual/): obliga a que cada migración sea compatible con la versión anterior del código.
- [Compila una vez, despliega muchas](../compila-una-vez-despliega-muchas/): las migraciones viajan dentro del mismo artefacto que pasa por cada entorno.
- [Base de datos por servicio](../base-de-datos-por-servicio/): le da a cada servicio la propiedad exclusiva de su historial de migraciones.

## Referencias y lecturas adicionales

- Scott W. Ambler y Pramod J. Sadalage, *Refactoring Databases: Evolutionary Database Design*, Addison-Wesley, 2006.
- Pramod Sadalage y Martin Fowler, «Evolutionary Database Design», martinfowler.com. <https://martinfowler.com/articles/evodb.html>
- Jez Humble y David Farley, *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*, Addison-Wesley, 2010, capítulo 12, «Managing Data».
- Guías de Ruby on Rails, «Active Record Migrations». <https://guides.rubyonrails.org/active_record_migrations.html>
- Documentación de Django, «Migrations». <https://docs.djangoproject.com/en/stable/topics/migrations/>
- Microsoft, «Migrations Overview», documentación de Entity Framework Core. <https://learn.microsoft.com/en-us/ef/core/managing-schemas/migrations/>
- Redgate, documentación de Flyway, «Versioned migrations».
- Documentación de PostgreSQL, «Advisory Locks». <https://www.postgresql.org/docs/current/explicit-locking.html#ADVISORY-LOCKS>
- Wikipedia, «Schema migration». <https://en.wikipedia.org/wiki/Schema_migration>
