---
title: Pasarela de datos de fila
slug: pasarela-de-datos-de-fila
category: enterprise-application
kind: pattern
summary: Representa cada fila de la base de datos como un objeto cuyos campos reflejan las columnas y que sabe insertarse, actualizarse y eliminarse a sí mismo, con los buscadores en una clase aparte.
aliases:
  - Row Data Gateway
tags:
  - poeaa
  - data-source
  - persistence
  - sql
related:
  - pasarela-de-datos-de-tabla
  - registro-activo
  - mapeador-de-datos
  - guion-de-transacción
  - mapa-de-identidad
  - pasarela
  - modelo-de-dominio
---
# Pasarela de datos de fila

## Resumen

Una pasarela de datos de fila es un objeto que representa exactamente una [fila](https://en.wikipedia.org/wiki/Row_%28database%29) de una tabla de la base de datos. Sus campos reflejan las columnas de la fila, y tiene métodos para insertarse (`insert`), actualizarse (`update`) y eliminarse (`delete`) a sí mismo. Encontrar filas es trabajo de una clase buscadora aparte que devuelve objetos pasarela. La pasarela no contiene lógica de negocio: es un manejador tipado con forma de objeto sobre un registro, para que el código de arriba pueda trabajar con `member.email` en lugar de `row["email"]` y nunca escriba SQL.

## Intención

Darle a cada registro una interfaz de objeto que oculte el SQL y el mapeo de columnas, para que el código procedimental pueda cargar, modificar y guardar filas individuales con naturalidad, manteniendo el acceso a datos separado de la lógica de negocio.

## Problema

Mantienes un sistema de membresías para una cadena de gimnasios, escrito con el patrón [Guion de transacción](../guion-de-transacción/). La mayoría de las operaciones trabajan sobre un registro a la vez: congelar una membresía, cambiar el club base de una persona socia, renovar un contrato, actualizar un correo electrónico. Cada guion trae una fila con SQL incrustado, manipula campos en un resultado sin tipos y escribe una sentencia `UPDATE` con las columnas que se acordó de incluir.

El costo aparece en bugs pequeños e irritantes. Un guion actualiza `home_club_id`, pero su `UPDATE` restablece en silencio `frozen_until` porque reescribe todas las columnas a partir de una lectura desactualizada. Otro lee `row.homeClubId` cuando el driver devuelve `home_club_id`, y el valor es `undefined` hasta que un cliente se queja. Cada guion repite las mismas listas de columnas. Una [Pasarela de datos de tabla](../pasarela-de-datos-de-tabla/) centralizaría el SQL, pero los guiones piensan en términos de "esta persona socia", y pasar una bolsa de campos a `updateMember(id, fields)` no se siente mucho mejor que el SQL que reemplazó.

Quieres un objeto por registro que puedas cargar, cambiar y guardar, sin el compromiso de un [Modelo de dominio](../modelo-de-dominio/) completo.

## Contexto y fuerzas

- **Las operaciones son por registro.** La mayor parte de la lógica carga una fila, cambia algunos campos y la guarda.
- **Los tipos y los nombres importan.** El código debería ver campos bien nombrados y tipados, con la traducción de columnas hecha una sola vez.
- **El SQL debería estar aislado.** Los guiones no deberían construir sentencias `INSERT` y `UPDATE`.
- **La lógica de negocio debería quedarse fuera del acceso a datos.** Mezclar reglas en el objeto de persistencia hace más difícil probarlo y cambiar cualquiera de los dos lados.
- **El esquema dicta la forma.** El objeto refleja la tabla uno a uno; no hay una estructura de dominio separada a la cual mapear.
- **Cargar dos veces es un riesgo.** Dos pasarelas para la misma fila en la misma solicitud pueden sobrescribir los cambios una de la otra.

## Solución

Crea una clase pasarela por tabla cuyas instancias representen cada una una fila. Cada instancia tiene un campo por columna, ya convertido a tipos de la aplicación (fechas, números, booleanos), además de `insert()`, `update()` y `delete()`. Pon las consultas que localizan filas en una clase buscadora aparte con métodos como `findById` y `findByClub`, cada uno de los cuales devuelve instancias de la pasarela. Las reglas de negocio viven en quienes llaman: guiones de transacción o una [Capa de servicio](../capa-de-servicio/) delgada.

Los participantes son:

- **Pasarela de datos de fila**: `MembershipGateway`, una instancia por fila, que contiene los valores de las columnas y se persiste a sí misma.
- **Buscador**: `MembershipFinder`, sin estado, que contiene las sentencias `SELECT` y construye pasarelas a partir de las filas del resultado.
- **Conexión a la base de datos**: inyectada para que quienes llaman controlen las transacciones.
- **Quienes llaman**: guiones de transacción que cargan pasarelas, aplican reglas y llaman a `update()`.

Fowler separa los buscadores de la pasarela para que puedan sustituirse por versiones en memoria en las pruebas, y porque los métodos buscadores estáticos en la clase pasarela hacen incómoda la sustitución.

En qué se diferencia de sus vecinos cercanos:

- [Pasarela de datos de tabla](../pasarela-de-datos-de-tabla/): un objeto por tabla que devuelve datos simples; la pasarela de datos de fila te da un objeto por fila.
- [Registro activo](../registro-activo/): también un objeto por fila, pero con lógica de negocio. En el momento en que agregas `canFreeze()` a `MembershipGateway`, se ha convertido en un registro activo.
- [Mapeador de datos](../mapeador-de-datos/): mueve datos entre objetos de dominio independientes y la base de datos; una pasarela de datos de fila es la forma misma de la base de datos.

## Estructura

```mermaid
classDiagram
    class MembershipFinder {
      +findById(id) MembershipGateway
      +findByMember(memberId) MembershipGateway[]
    }
    class MembershipGateway {
      +id
      +memberId
      +homeClubId
      +plan
      +status
      +frozenUntil
      +insert()
      +update()
      +delete()
    }
    class FreezeMembershipScript
    FreezeMembershipScript --> MembershipFinder : finds
    FreezeMembershipScript --> MembershipGateway : changes, saves
    MembershipFinder ..> MembershipGateway : creates
    MembershipGateway --> Database
    MembershipFinder --> Database
```

El guion le pide una pasarela al buscador, lee y cambia sus campos según las reglas de negocio de las que el guion es dueño, y llama a `update()`. Solo el buscador y la pasarela conocen los nombres de la tabla y de las columnas.

## Ejemplo

```typescript
export interface SqlClient {
  query<T>(sql: string, params?: unknown[]): Promise<{ rows: T[]; rowCount: number }>;
}

type MembershipStatus = "active" | "frozen" | "canceled";

interface MembershipRecord {
  id: string;
  member_id: string;
  home_club_id: string;
  plan: string;
  status: MembershipStatus;
  frozen_until: Date | null;
  version: number;
}

export class StaleRowError extends Error {}

export class MembershipGateway {
  id: string;
  memberId: string;
  homeClubId: string;
  plan: string;
  status: MembershipStatus;
  frozenUntil: Date | null;
  private version: number;

  constructor(private readonly db: SqlClient, record: MembershipRecord) {
    this.id = record.id;
    this.memberId = record.member_id;
    this.homeClubId = record.home_club_id;
    this.plan = record.plan;
    this.status = record.status;
    this.frozenUntil = record.frozen_until;
    this.version = record.version;
  }

  async insert(): Promise<void> {
    await this.db.query(
      `INSERT INTO memberships (id, member_id, home_club_id, plan, status, frozen_until, version)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [this.id, this.memberId, this.homeClubId, this.plan, this.status, this.frozenUntil, this.version],
    );
  }

  /** Optimistic check: fails if someone else saved this row since we loaded it. */
  async update(): Promise<void> {
    const { rowCount } = await this.db.query(
      `UPDATE memberships
          SET home_club_id = $2, plan = $3, status = $4, frozen_until = $5, version = version + 1
        WHERE id = $1 AND version = $6`,
      [this.id, this.homeClubId, this.plan, this.status, this.frozenUntil, this.version],
    );
    if (rowCount !== 1) throw new StaleRowError(`Membership ${this.id} was changed by someone else`);
    this.version++;
  }

  async delete(): Promise<void> {
    await this.db.query("DELETE FROM memberships WHERE id = $1", [this.id]);
  }
}

const SELECT = "SELECT id, member_id, home_club_id, plan, status, frozen_until, version FROM memberships";

export class MembershipFinder {
  constructor(private readonly db: SqlClient) {}

  async findById(id: string): Promise<MembershipGateway | null> {
    const { rows } = await this.db.query<MembershipRecord>(`${SELECT} WHERE id = $1`, [id]);
    return rows[0] ? new MembershipGateway(this.db, rows[0]) : null;
  }

  async findActiveByClub(clubId: string): Promise<MembershipGateway[]> {
    const { rows } = await this.db.query<MembershipRecord>(
      `${SELECT} WHERE home_club_id = $1 AND status = 'active' ORDER BY id`,
      [clubId],
    );
    return rows.map((r) => new MembershipGateway(this.db, r));
  }
}
```

Las reglas de negocio viven en guiones de transacción que usan la pasarela:

```typescript
export class RuleViolation extends Error {}

const MAX_FREEZE_DAYS = 90;

export async function freezeMembership(
  finder: MembershipFinder,
  membershipId: string,
  until: Date,
  today = new Date(),
): Promise<void> {
  const membership = await finder.findById(membershipId);
  if (!membership) throw new RuleViolation("Membership not found");
  if (membership.status !== "active") throw new RuleViolation(`Cannot freeze a ${membership.status} membership`);

  const days = Math.ceil((until.getTime() - today.getTime()) / 86_400_000);
  if (days < 7 || days > MAX_FREEZE_DAYS) throw new RuleViolation("Freeze must last 7 to 90 days");

  membership.status = "frozen";
  membership.frozenUntil = until;
  await membership.update(); // only this row, only these columns, with a version check
}

export async function closeClub(finder: MembershipFinder, closingClubId: string, newClubId: string): Promise<number> {
  const memberships = await finder.findActiveByClub(closingClubId);
  for (const membership of memberships) {
    membership.homeClubId = newClubId;
    await membership.update();
  }
  return memberships.length;
}
```

Ahora los guiones se leen como el proceso de negocio: encontrar la membresía, verificar las reglas, cambiar dos campos, guardar. La pasarela se encarga de los nombres de columnas, la conversión de tipos y la verificación de versión que evita el bug de actualización perdida descrito antes. Si después mueves las reglas de `freezeMembership` a la propia pasarela, la habrás convertido en un [Registro activo](../registro-activo/), lo cual es un siguiente paso legítimo cuando la lógica es simple y por fila.

## Cuándo usarlo

- Tu lógica de negocio está escrita como [Guion de transacción](../guion-de-transacción/) y trabaja sobre todo con un registro a la vez.
- Quieres campos tipados y con nombre, y un solo lugar por tabla para el mapeo de columnas y el SQL, con la sensación de un objeto por registro.
- Quieres mantener las reglas de negocio fuera del código de persistencia (si no, [Registro activo](../registro-activo/) es más simple).
- El esquema de la base de datos encaja bien con la forma en que el código piensa los datos, así que reflejarlo no es una carga.
- Estás generando código de acceso a datos a partir del esquema y quieres una forma predecible y mecánica.

## Cuándo no usarlo

- Tu código trabaja sobre conjuntos de filas (totales, asignaciones, actualizaciones por lotes); una [Pasarela de datos de tabla](../pasarela-de-datos-de-tabla/) que devuelva conjuntos de registros encaja mejor.
- Tienes un [Modelo de dominio](../modelo-de-dominio/) cuya estructura difiere de las tablas. Usa un [Mapeador de datos](../mapeador-de-datos/); usar pasarelas de fila debajo de un modelo de dominio significa escribir a mano una segunda capa de mapeo.
- La lógica por registro es simple y te parece bien tenerla en el objeto de persistencia; [Registro activo](../registro-activo/) te ahorra una clase.
- Las operaciones masivas sensibles al rendimiento cargarían miles de objetos solo para emitir miles de actualizaciones de una fila; escribe en su lugar un `UPDATE` basado en conjuntos.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Interfaz de un objeto por registro con campos tipados y con nombre | Refleja el esquema, así que los cambios de esquema repercuten en quienes llaman |
| SQL y mapeo de columnas aislados por tabla | Carga filas completas aunque necesites una sola columna |
| Mantiene la lógica de negocio separada de la persistencia | Dos clases por tabla (pasarela y buscador) que mantener |
| Fácil de generar a partir de los metadatos de la base de datos | Guardar fila por fila es ineficiente para el trabajo masivo |
| Lugar natural para las verificaciones optimistas de versión | Sin un [Mapa de identidad](../mapa-de-identidad/), la misma fila puede cargarse dos veces y actualizarse de forma inconsistente |

La tensión central está entre la comodidad de los objetos y la forma de la base de datos. Una pasarela de datos de fila le da al código procedimental la comodidad de los objetos sin fingir que esos objetos son un modelo de dominio. Esa es su fortaleza en bases de código basadas en guiones y su debilidad en todas las demás: en el momento en que quieres comportamiento en el objeto, derivas hacia el registro activo, y en el momento en que quieres que la forma del objeto difiera de la tabla, necesitas un mapeador de datos. Trátala como la herramienta correcta para guiones que trabajan registro por registro contra un esquema que te parece bien reflejar.

## Notas de implementación

- **Mantén separados los buscadores.** Una clase (o módulo) buscadora aparte es más fácil de reemplazar por un falso en memoria que los métodos estáticos en la pasarela.
- **Convierte los tipos en la frontera.** Las fechas, los decimales, las enumeraciones y los booleanos deben convertirse cuando se construye la pasarela y cuando se guarda, nunca en quienes llaman.
- **Usa bloqueo optimista.** Una columna de versión verificada en `update()`, como en el ejemplo, evita las actualizaciones perdidas; consulta [Bloqueo optimista fuera de línea](../bloqueo-optimista-fuera-de-línea/).
- **Considera un mapa de identidad.** Si una solicitud puede cargar la misma fila por dos caminos, un [Mapa de identidad](../mapa-de-identidad/) en el buscador asegura que ambos caminos obtengan la misma instancia de la pasarela.
- **Actualiza solo lo que cambió, si importa.** Rastrear los campos modificados y actualizar solo esos reduce los conflictos de escritura en tablas anchas.
- **Genéralas.** Las pasarelas de fila son mecánicas, lo que las vuelve buenas candidatas para generar código a partir del esquema.
- **Resiste la tentación de agregar lógica.** Si necesitas comportamiento en el registro, decide conscientemente cambiarte a registro activo en lugar de dejar que las reglas se acumulen.

## Usos conocidos

- PoEAA de Fowler presenta el patrón con un ejemplo de una tabla de personas y lo recomienda junto con el guion de transacción.
- Muchos generadores de código para Java, .NET y PHP han producido una clase por tabla con campos por columna más métodos para guardar y eliminar, usada con clases buscadoras o "peer" separadas. Las primeras versiones de la biblioteca Propel de PHP usaban este tipo de división entre objeto y peer.
- Zend Framework 1 incluía `Zend_Db_Table_Row` como pasarela de fila, emparejada con `Zend_Db_Table` como pasarela de tabla.

## Patrones relacionados

- [Pasarela de datos de tabla](../pasarela-de-datos-de-tabla/): un objeto por tabla en lugar de uno por fila; mejor para el trabajo basado en conjuntos.
- [Registro activo](../registro-activo/): una pasarela de datos de fila con lógica de negocio agregada.
- [Mapeador de datos](../mapeador-de-datos/): la elección correcta cuando los objetos de dominio difieren de la forma de la tabla.
- [Guion de transacción](../guion-de-transacción/): quien llama habitualmente, y que contiene las reglas de negocio.
- [Mapa de identidad](../mapa-de-identidad/): asegura una instancia de pasarela por fila dentro de una sesión.
- [Pasarela](../pasarela/): el patrón general de envolver un recurso externo.
- [Modelo de dominio](../modelo-de-dominio/): cuando las pasarelas de fila dejan de ser suficientes.

## Referencias y lecturas adicionales

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, capítulo 10, "Data Source Architectural Patterns". <https://martinfowler.com/books/eaa.html>
- Martin Fowler, "Row Data Gateway", catálogo de PoEAA. <https://martinfowler.com/eaaCatalog/rowDataGateway.html>
- Martin Fowler, "Active Record", catálogo de PoEAA. <https://martinfowler.com/eaaCatalog/activeRecord.html>
- Martin Fowler, "Gateway", martinfowler.com, 2021. <https://martinfowler.com/articles/gateway-pattern.html>
- Deepak Alur, John Crupi y Dan Malks, *Core J2EE Patterns: Best Practices and Design Strategies*, 2.ª edición, Prentice Hall, 2003. Los patrones Data Access Object y Transfer Object.
- Wikipedia, "Row data gateway". <https://en.wikipedia.org/wiki/Row_data_gateway>
- Wikipedia, "Optimistic concurrency control". <https://en.wikipedia.org/wiki/Optimistic_concurrency_control>
