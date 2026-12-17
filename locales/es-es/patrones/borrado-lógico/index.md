---
title: Borrado lógico
slug: borrado-lógico
category: data
kind: pattern
summary: Marca un registro como borrado con una bandera o una marca de tiempo en lugar de quitarlo, para que desaparezca del uso normal pero todavía pueda restaurarse, auditarse o purgarse después.
aliases:
  - Borrado suave
  - Eliminación lógica
  - Lápidas
  - Soft Delete
  - Logical Delete
  - Logical Deletion
  - Tombstoning
tags:
  - persistence
  - databases
  - data-retention
  - auditing
related:
  - tabla-temporal
  - pista-de-auditoría
  - repositorio
  - fuente-de-eventos
  - captura-de-datos-de-cambios
  - datos-bitemporales
  - vista-materializada
---
# Borrado lógico

## Resumen

El borrado lógico reemplaza `DELETE` con una actualización que marca la fila como borrada, normalmente asignando una marca de tiempo `deleted_at`. Cada consulta normal filtra entonces las filas marcadas, así que para las personas usuarias el registro ya no está, mientras que los datos siguen disponibles para deshacer, para las investigaciones de soporte y para la consistencia referencial. Un proceso separado y deliberado quita los datos de verdad cuando las reglas de retención dicen que deben irse.

## También conocido como

Borrado suave (soft delete), eliminación lógica (logical delete, logical deletion), lápidas (tombstoning). «Lápida» también es el nombre del marcador relacionado que escriben los almacenes distribuidos como Cassandra para que los borrados se propaguen entre réplicas; consulta [lápidas](https://en.wikipedia.org/wiki/Tombstone_(data_store)). Ese marcador existe para la replicación, no para deshacer.

## Intención

Permitir que las personas usuarias y los sistemas «borren» registros sin destruir los datos de forma inmediata e irreversible, mientras se mantienen los registros borrados fuera de las lecturas cotidianas.

## Problema

Una herramienta de gestión de proyectos permite que la clientela borre proyectos. Un proyecto tiene tareas, comentarios, archivos adjuntos y registros de tiempo, y las facturas hacen referencia a esos registros de tiempo. Un lunes, la persona administradora de un cliente borra el proyecto equivocado, el que tiene seis meses de trabajo, y abre un ticket urgente. Con un `DELETE ... CASCADE` duro, las filas ya no están. El único camino de vuelta es restaurar la copia de seguridad de la base de datos de anoche en un entorno temporal, extraer las filas de un inquilino y volver a cargarlas en producción, con la esperanza de que nada haga referencia a identificadores que se hayan reutilizado mientras tanto. A una persona ingeniera le lleva casi todo un día, y los comentarios publicados entre la copia de seguridad y el borrado se pierden de todos modos.

Otras presiones se acumulan. Finanzas necesita que las facturas sigan apuntando a los registros de tiempo que cobraron, incluso después de que se cierra un proyecto. Soporte quiere responder «¿quién borró esto, y cuándo?». Analítica quiere contar los proyectos que se crearon y luego se abandonaron. Un borrado duro no responde ninguna de estas preguntas, porque la evidencia es justo lo que se borró.

## Contexto y fuerzas

- **Los errores ocurren.** Las personas usuarias borran lo que no era, y un «deshacer» o una papelera es una función que la gente espera.
- **Otros registros hacen referencia a este.** La [integridad referencial](https://en.wikipedia.org/wiki/Referential_integrity) y la historia del negocio (facturas, registros de auditoría, pedidos enviados) dependen de que la fila referida siga existiendo.
- **Lo borrado debe verse borrado.** Cada lista, búsqueda, conteo, regla de unicidad y respuesta de API tiene que coincidir en que el registro ya no está, o las personas usuarias ven fantasmas.
- **Las leyes de privacidad a veces exigen un borrado real.** Regulaciones como el Reglamento General de Protección de Datos (RGPD) de la UE les dan a las personas un [derecho de supresión](https://en.wikipedia.org/wiki/Right_to_be_forgotten). Conservar para siempre datos personales «borrados» puede ser un incumplimiento.
- **Las tablas y los índices crecen.** Las filas que nunca se quitan ralentizan las consultas y cuestan almacenamiento.
- **Las personas desarrolladoras olvidan los filtros.** Cada consulta escrita a mano es una oportunidad de filtrar filas borradas.

## Solución

Añade una marca de tiempo `deleted_at` que admite nulos (y a menudo `deleted_by`) a la tabla. Borrar un registro asigna esas columnas; restaurarlo las limpia. Todas las lecturas de la aplicación pasan por una capa que añade `deleted_at IS NULL` automáticamente, así que olvidar el filtro es difícil. Las restricciones de unicidad se reescriben como índices parciales que cubren solo las filas vivas. Un proceso de purga programado borra de forma dura, o anonimiza, las filas que llevan borradas lógicamente más tiempo que el periodo de retención.

Los participantes son:

- **Entidad borrable lógicamente**: una tabla con las columnas de marca de borrado.
- **Capa de acceso a datos**: un [Repositorio](../repositorio/), un scope del ORM, un filtro global de consultas o una vista de la base de datos que esconde por defecto las filas borradas y ofrece métodos explícitos para incluirlas.
- **Operaciones de borrado y restauración**: actualizaciones que asignan o limpian la marca, en cascada hacia los hijos donde el dominio lo requiere.
- **Proceso de purga**: quita o anonimiza las filas vencidas, para que «borrado» signifique eventualmente borrado.

Una marca de tiempo es mejor que una bandera booleana. Registra cuándo ocurrió el borrado, lo que necesita el proceso de purga, y no cuesta nada extra.

El borrado lógico responde una pregunta estrecha: «¿este registro está borrado ahora?». No registra cómo se veía el registro antes de su última edición. Si necesitas la historia completa de cada cambio, usa una [Tabla temporal](../tabla-temporal/) o una [Pista de auditoría](../pista-de-auditoría/); si necesitas saber qué era verdad en una fecha pasada además de lo que sabías entonces, consulta [Datos bitemporales](../datos-bitemporales/). El borrado lógico a menudo se combina con esos, pero no los sustituye.

## Estructura

```mermaid
stateDiagram-v2
    [*] --> Active: create
    Active --> Active: update
    Active --> SoftDeleted: delete (set deleted_at)
    SoftDeleted --> Active: restore (clear deleted_at)
    SoftDeleted --> Purged: retention period elapsed
    Purged --> [*]
```

Un registro empieza como Active. Un borrado de una persona usuaria lo mueve a SoftDeleted, donde es invisible para las lecturas normales pero sigue presente. Dentro de la ventana de retención puede restaurarse. Una vez que pasa la ventana, el proceso de purga lo quita (o le quita sus datos personales), y solo entonces desaparece para siempre.

## Ejemplo

El esquema usa un índice único parcial para que un proyecto borrado no bloquee un proyecto nuevo con el mismo nombre. Esta es sintaxis de PostgreSQL; la mayoría de las bases de datos ofrecen un índice filtrado equivalente.

```sql
ALTER TABLE projects
  ADD COLUMN deleted_at timestamptz,
  ADD COLUMN deleted_by uuid;

CREATE UNIQUE INDEX projects_tenant_name_live
  ON projects (tenant_id, lower(name))
  WHERE deleted_at IS NULL;
```

El repositorio hace del filtro el comportamiento predeterminado y de la lectura sin filtro un método explícito con un nombre aparte.

```typescript
interface Db {
  query<T>(sql: string, params?: unknown[]): Promise<T[]>;
  transaction<T>(work: (tx: Db) => Promise<T>): Promise<T>;
}

export interface Project {
  id: string;
  tenantId: string;
  name: string;
  deletedAt: Date | null;
  deletedBy: string | null;
}

const COLUMNS = `id, tenant_id AS "tenantId", name, deleted_at AS "deletedAt", deleted_by AS "deletedBy"`;

export class ProjectRepository {
  constructor(private readonly db: Db) {}

  async findById(tenantId: string, id: string): Promise<Project | undefined> {
    const rows = await this.db.query<Project>(
      `SELECT ${COLUMNS} FROM projects WHERE tenant_id = $1 AND id = $2 AND deleted_at IS NULL`,
      [tenantId, id],
    );
    return rows[0];
  }

  async list(tenantId: string): Promise<Project[]> {
    return this.db.query<Project>(
      `SELECT ${COLUMNS} FROM projects WHERE tenant_id = $1 AND deleted_at IS NULL ORDER BY name`,
      [tenantId],
    );
  }

  /** For the trash view and support tools only. */
  async listDeleted(tenantId: string): Promise<Project[]> {
    return this.db.query<Project>(
      `SELECT ${COLUMNS} FROM projects WHERE tenant_id = $1 AND deleted_at IS NOT NULL ORDER BY deleted_at DESC`,
      [tenantId],
    );
  }

  async softDelete(tenantId: string, id: string, actorId: string): Promise<void> {
    await this.db.transaction(async (tx) => {
      const now = new Date();
      const updated = await tx.query<{ id: string }>(
        `UPDATE projects SET deleted_at = $3, deleted_by = $4
         WHERE tenant_id = $1 AND id = $2 AND deleted_at IS NULL RETURNING id`,
        [tenantId, id, now, actorId],
      );
      if (updated.length === 0) throw new Error(`Project ${id} not found`);
      // Children share the parent's timestamp so a restore brings back exactly this cascade.
      await tx.query(
        `UPDATE tasks SET deleted_at = $2, deleted_by = $3 WHERE project_id = $1 AND deleted_at IS NULL`,
        [id, now, actorId],
      );
    });
  }

  async restore(tenantId: string, id: string): Promise<void> {
    await this.db.transaction(async (tx) => {
      const rows = await tx.query<{ deletedAt: Date }>(
        `UPDATE projects p SET deleted_at = NULL, deleted_by = NULL
         FROM (SELECT deleted_at FROM projects WHERE tenant_id = $1 AND id = $2) old
         WHERE p.tenant_id = $1 AND p.id = $2 AND p.deleted_at IS NOT NULL
         RETURNING old.deleted_at AS "deletedAt"`,
        [tenantId, id],
      );
      const deletedAt = rows[0]?.deletedAt;
      if (!deletedAt) throw new Error(`Project ${id} is not in the trash`);
      await tx.query(
        `UPDATE tasks SET deleted_at = NULL, deleted_by = NULL WHERE project_id = $1 AND deleted_at = $2`,
        [id, deletedAt],
      );
    });
  }
}
```

La restauración solo revive las tareas que se borraron en la misma cascada, identificadas por la marca de tiempo compartida. Una tarea que la persona usuaria había borrado por su cuenta una semana antes se queda en la papelera.

El proceso de purga hace real la política de retención. Aquí se ejecuta cada noche, en lotes, para que nunca mantenga bloqueos largos.

```typescript
const RETENTION_DAYS = 30;

export async function purgeExpiredProjects(db: Db, batchSize = 500): Promise<number> {
  const cutoff = new Date(Date.now() - RETENTION_DAYS * 24 * 60 * 60 * 1000);
  let total = 0;
  for (;;) {
    const purged = await db.query<{ id: string }>(
      `DELETE FROM projects WHERE id IN (
         SELECT id FROM projects WHERE deleted_at < $1 ORDER BY deleted_at LIMIT $2
       ) RETURNING id`,
      [cutoff, batchSize],
    );
    total += purged.length;
    if (purged.length < batchSize) return total;
  }
}
```

El `DELETE` duro aquí depende de `ON DELETE CASCADE` para las tareas y los comentarios. Las facturas no deberían ir en cascada: si un registro de tiempo todavía está facturado, la clave foránea desde `invoice_lines` debería bloquear la purga, o la purga debería anonimizar el proyecto en lugar de borrarlo.

## Cuándo usarlo

- Las personas usuarias necesitan un deshacer, una papelera o un periodo de gracia antes de que desaparezcan los datos.
- Otros registros, sobre todo los financieros o legales, deben seguir apuntando al registro borrado.
- El personal de soporte y de operaciones necesita responder con regularidad «¿qué le pasó a este registro?».
- El borrado es relativamente raro comparado con las lecturas, así que el filtro extra cuesta poco.
- Puedes hacer cumplir el filtro de forma central mediante un filtro global del ORM, un repositorio o una vista.

## Cuándo no usarlo

- Los datos son personales y deben borrarse cuando se solicite. El borrado lógico por sí solo los conserva; necesitas un paso de purga o anonimización con un plazo definido.
- Necesitas una historia completa de los cambios, no solo del borrado. Una [Tabla temporal](../tabla-temporal/) o la [Fuente de eventos](../fuente-de-eventos/) capturan cada versión; el borrado lógico captura un bit.
- Tablas con mucha rotación, como sesiones, elementos de colas o carritos, donde las filas borradas superarían por mucho a las vivas.
- Muchas consultas escritas a mano y herramientas de informes leen la tabla directamente y no se puede conseguir que filtren de forma consistente.
- Los consumidores aguas abajo de la [Captura de datos de cambios](../captura-de-datos-de-cambios/) tratarían el borrado como una actualización ordinaria y seguirían mostrando el registro. Corrígelos primero, o emite un evento de borrado explícito.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los borrados accidentales son baratos de revertir | Cada consulta debe filtrar, y un filtro olvidado filtra datos borrados |
| Las claves foráneas y los documentos históricos siguen siendo válidos | Las restricciones de unicidad necesitan índices parciales o claves compuestas |
| Se registra quién borró y cuándo | Las tablas y los índices siguen creciendo hasta que se ejecuta una purga |
| Sencillo de añadir a un esquema existente | Los datos «borrados» todavía pueden violar las obligaciones de privacidad |
| Admite papeleras y periodos de gracia como funciones del producto | El borrado y la restauración en cascada pasan a ser lógica de aplicación |

La tensión central está entre la recuperabilidad y el significado de «borrado». Cuanto más conservas, más seguros son los errores, y más cada consulta, restricción y regulación tiene que entender un tercer estado entre presente y desaparecido. Mantén honesto el patrón con tres hábitos: esconde por defecto las filas borradas en un solo lugar central, dales a las filas borradas lógicamente una vida finita que haga cumplir un proceso de purga, y no uses el borrado lógico como una tabla de historia improvisada cuando lo que de verdad necesitas es versionado.

## Notas de implementación

- **Centraliza el filtro.** Los filtros globales de consultas de Entity Framework Core, el trait `SoftDeletes` de Laravel, `@SoftDelete` de Hibernate y las vistas de la base de datos sobre la tabla base mantienen el filtro en un solo lugar. Prefiérelos a las cláusulas `WHERE` escritas a mano.
- **Usa la seguridad a nivel de fila como defensa en profundidad.** En PostgreSQL, una política que esconde las filas borradas al rol de la aplicación detecta las consultas que se saltan el ORM.
- **Indexa para el conjunto vivo.** Los índices parciales con `WHERE deleted_at IS NULL` se mantienen pequeños y rápidos a medida que se acumulan las filas borradas.
- **Decide explícitamente las reglas de cascada.** Anota qué hijos se borran con el padre, cuáles se restauran con él y cuáles bloquean el borrado.
- **Considera una tabla de archivo en su lugar.** Mover las filas borradas a una tabla separada `projects_deleted` mantiene limpia la tabla viva y hace imposibles las lecturas accidentales, a costa de una restauración más compleja.
- **Avisa a los sistemas aguas abajo.** Los índices de búsqueda, las cachés y los pipelines de analítica necesitan una señal explícita de «borrado», o seguirán sirviendo el registro.
- **Prueba la fuga.** Una prueba de integración que borra lógicamente un registro y luego ejercita cada endpoint de listas y búsqueda es un seguro barato.

## Usos conocidos

- El ORM Eloquent de Laravel proporciona un trait `SoftDeletes` que asigna `deleted_at` y filtra las consultas automáticamente.
- Entity Framework Core documenta el borrado lógico como un uso principal de los filtros globales de consultas.
- Hibernate ORM 6.4 añadió una anotación `@SoftDelete`.
- Las aplicaciones de Ruby on Rails suelen usar las gemas `discard` o `paranoia`.
- Muchos productos de software como servicio, incluidos los clientes de correo y los servicios de almacenamiento de archivos, exponen el borrado lógico a las personas usuarias como una carpeta de papelera que se vacía después de un número fijo de días.

## Patrones relacionados

- [Tabla temporal](../tabla-temporal/): conserva cada versión pasada de cada fila, lo que cubre el borrado como un caso de cambio.
- [Pista de auditoría](../pista-de-auditoría/): registra quién hizo qué y cuándo, incluidos los borrados, sin mantener consultables las filas borradas.
- [Datos bitemporales](../datos-bitemporales/): distingue cuándo un hecho era verdad de cuándo se registró, un modelo mucho más rico que una marca de borrado.
- [Repositorio](../repositorio/): el lugar natural para aplicar el filtro predeterminado.
- [Fuente de eventos](../fuente-de-eventos/): modela el borrado como un evento más, así que nunca se quita nada del registro.
- [Captura de datos de cambios](../captura-de-datos-de-cambios/): hay que enseñarle que una actualización de `deleted_at` es un borrado lógico.
- [Vista materializada](../vista-materializada/): una vista solo sobre las filas vivas es una forma de hacer cumplir el filtro para quienes leen.

## Referencias y lecturas adicionales

- Brandur Leach, «Soft Deletion Probably Isn't Worth It», brandur.org, 2022. Una postura crítica con alternativas concretas. <https://brandur.org/soft-deletion>
- Microsoft, «Global Query Filters», documentación de Entity Framework Core. <https://learn.microsoft.com/en-us/ef/core/querying/filters>
- Documentación de Laravel, «Eloquent: Getting Started», sección «Soft Deleting». <https://laravel.com/docs/eloquent#soft-deleting>
- Hibernate ORM 6.4 User Guide, «Soft Delete». <https://docs.jboss.org/hibernate/orm/6.4/userguide/html_single/Hibernate_User_Guide.html>
- Gema discard para Ruby on Rails, README. <https://github.com/jhawthorn/discard>
- Wikipedia, «Tombstone (data store)». <https://en.wikipedia.org/wiki/Tombstone_(data_store)>
- Wikipedia, «Right to be forgotten». <https://en.wikipedia.org/wiki/Right_to_be_forgotten>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. Contexto sobre Repository y las capas de mapeo de datos donde normalmente vive el filtro.
