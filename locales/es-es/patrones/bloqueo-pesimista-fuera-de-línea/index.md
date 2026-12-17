---
title: Bloqueo pesimista fuera de línea
slug: bloqueo-pesimista-fuera-de-línea
category: enterprise-application
kind: pattern
summary: Previene los conflictos en una transacción de negocio de larga duración haciendo que una sesión adquiera un bloqueo sobre los datos antes de empezar a editarlos, para que solo una sesión a la vez pueda trabajar con ellos.
aliases:
  - Bloqueo de check-out
  - Bloqueo de edición
  - Pessimistic Offline Lock
  - Check-out Lock
  - Edit Lock
tags:
  - concurrency
  - transactions
  - persistence
  - locking
related:
  - bloqueo-optimista-fuera-de-línea
  - bloqueo-de-grano-grueso
  - bloqueo-implícito
  - arrendamiento
  - candado-distribuido
  - candado-de-lectura-escritura
  - estado-de-sesión-en-el-servidor
  - token-de-cercado
---
# Bloqueo pesimista fuera de línea

## Resumen

Un bloqueo pesimista fuera de línea hace que una transacción de negocio reclame los datos que pretende cambiar antes de cargarlos. Los bloqueos se registran en una tabla de bloqueos gestionada por la aplicación que sobrevive entre solicitudes, así que una persona usuaria que abre un registro para editarlo lo conserva hasta que guarda, cancela o el bloqueo expira. Cualquier otra persona que intente editarlo es rechazada de inmediato, antes de invertir ningún esfuerzo, en lugar de descubrir un conflicto al guardar.

## También conocido como

Bloqueo de check-out (check-out lock), bloqueo de edición (edit lock). Es la contraparte fuera de línea del [bloqueo de registros](https://en.wikipedia.org/wiki/Record_locking) de la base de datos, que solo dura una transacción del sistema.

## Intención

Prevenir los conflictos entre transacciones de negocio concurrentes que abarcan muchas solicitudes, permitiendo que solo una transacción de negocio a la vez acceda a los datos, para que ninguna sesión haga nunca un trabajo que no podrá confirmar.

## Problema

Las personas ajustadoras de siniestros de una aseguradora tramitan las reclamaciones por daños en una aplicación web. Revisar una reclamación lleva de 30 a 90 minutos: la persona ajustadora lee el informe policial, examina las fotos, introduce estimaciones por partida de las reparaciones, aplica los límites de la póliza y finalmente aprueba un pago. En un día de mucho trabajo después de una granizada, las reclamaciones se reasignan con frecuencia, y a veces dos personas ajustadoras abren la misma reclamación.

El equipo usó primero el [Bloqueo optimista fuera de línea](../bloqueo-optimista-fuera-de-línea/). Funcionó como se diseñó: cuando la segunda persona ajustadora guardó, la verificación de versión falló y el guardado se rechazó. Pero «como se diseñó» significó que una persona ajustadora perdió una hora de estimaciones detalladas y tuvo que empezar de nuevo a partir de la versión de la otra. Después de la tercera queja, la gerente de siniestros pidió el comportamiento obvio: «Si otra persona está trabajando en una reclamación, dímelo cuando lo abra, no cuando intente guardar».

Los bloqueos de la base de datos no pueden ofrecer eso. Un bloqueo `SELECT ... FOR UPDATE` vive solo lo que dura la transacción de base de datos, y no puedes mantener una transacción abierta durante una hora mientras alguien mira fotos. La aplicación tiene que recordar el bloqueo entre solicitudes.

## Contexto y fuerzas

- **Los conflictos son probables o caros.** El trabajo perdido cuesta tiempo o dinero real, así que detectar los conflictos tarde es inaceptable.
- **Las transacciones de negocio son largas.** Abarcan muchas solicitudes y mucho tiempo de reflexión humana.
- **Las transacciones de base de datos deben ser cortas.** Las conexiones y los bloqueos de la base de datos no pueden mantenerse entre solicitudes.
- **La disponibilidad sufre.** Cada bloqueo que mantienes bloquea a otra persona; un bloqueo olvidado lo bloquea de forma indefinida.
- **Las sesiones desaparecen.** Los navegadores se cierran, los portátiles se suspenden, los servidores se reinician y nadie llama a «liberar».
- **El bloqueo debe compartirse.** En un clúster, cada servidor de aplicaciones necesita ver los mismos bloqueos.

## Solución

Introduce un gestor de bloqueos que registre qué sesión es dueña de qué elemento bloqueable, guardado en algún lugar que todos los servidores de aplicaciones puedan ver, normalmente una tabla en la misma base de datos. Antes de que una transacción de negocio cargue los datos que pretende editar, le pide un bloqueo al gestor. Si el bloqueo está libre, el gestor registra al dueño y la transacción de negocio continúa. Si otra sesión lo tiene, la solicitud falla de inmediato con un mensaje claro («La reclamación 81723 la está editando Priya desde las 14:05»). Cuando la transacción de negocio se confirma o se abandona, libera sus bloqueos.

PoEAA describe tres tipos de bloqueo. Un **bloqueo exclusivo de escritura** se requiere solo para editar; cualquiera todavía puede leer. Un **bloqueo exclusivo de lectura** se requiere incluso para leer, para cuando ver datos desactualizados es dañino en sí mismo. Un **bloqueo de lectura/escritura** permite muchos lectores concurrentes o un escritor, como en un [Candado de lectura-escritura](../candado-de-lectura-escritura/). La mayoría de las aplicaciones eligen el bloqueo exclusivo de escritura: es el más simple y el menos restrictivo que aun así previene el trabajo perdido.

Fowler también enfatiza el protocolo: adquiere el bloqueo antes de cargar los datos (de lo contrario podrías cargar una versión que está a punto de cambiar), decide qué bloqueas (normalmente un ID, o un grupo mediante un [Bloqueo de grano grueso](../bloqueo-de-grano-grueso/)) y decide cuándo se liberan los bloqueos. Como las sesiones desaparecen, los bloqueos necesitan un tiempo de expiración, lo que en la práctica convierte cada bloqueo en un [Arrendamiento](../arrendamiento/).

Los participantes son:

- **Elemento bloqueable**: lo que se protege, identificado por tipo e ID.
- **Gestor de bloqueos**: adquiere, verifica, renueva y libera los bloqueos; es el único código que toca la tabla de bloqueos.
- **Tabla de bloqueos**: almacenamiento compartido del dueño, el elemento y la expiración.
- **Transacción de negocio**: adquiere los bloqueos antes de cargar los datos y los libera al terminar.
- **Identidad del dueño**: un ID de sesión o de usuario que vincula los bloqueos con la transacción de negocio que los tiene.

## Estructura

```mermaid
sequenceDiagram
    participant P as Priya
    participant M as Marco
    participant App as Claims service
    participant LM as Lock manager
    participant DB as Database
    P->>App: open claim 81723 for editing
    App->>LM: acquire(claim:81723, session P)
    LM->>DB: INSERT lock row (expires 14:35)
    LM-->>App: granted
    App-->>P: claim loaded for editing
    M->>App: open claim 81723 for editing
    App->>LM: acquire(claim:81723, session M)
    LM->>DB: INSERT conflicts, holder is P
    LM-->>App: denied (held by Priya)
    App-->>M: read-only view, "Priya is editing"
    P->>App: approve payout
    App->>DB: save claim (checks Priya still holds lock)
    App->>LM: release(claim:81723, session P)
```

Marco se entera en el momento en que abre la reclamación, no una hora después. El guardado de Priya verifica que su bloqueo siga siendo válido (podría haber expirado mientras ella comía) antes de escribir.

## Ejemplo

Un gestor de bloqueos respaldado por PostgreSQL, que usa una clave primaria sobre el elemento bloqueable para que adquirir un bloqueo sea una sola sentencia atómica. Los bloqueos expiran, y una sesión activa renueva su bloqueo con un latido.

```sql
CREATE TABLE edit_locks (
  item_type   text        NOT NULL,
  item_id     text        NOT NULL,
  owner_id    text        NOT NULL,
  owner_name  text        NOT NULL,
  acquired_at timestamptz NOT NULL DEFAULT now(),
  expires_at  timestamptz NOT NULL,
  PRIMARY KEY (item_type, item_id)
);
```

```typescript
// lock-manager.ts
export interface Db {
  query<R = unknown>(text: string, params?: unknown[]): Promise<{ rows: R[]; rowCount: number | null }>;
}

export interface LockHolder {
  ownerId: string;
  ownerName: string;
  acquiredAt: Date;
  expiresAt: Date;
}

export class LockUnavailable extends Error {
  constructor(readonly itemType: string, readonly itemId: string, readonly holder: LockHolder) {
    super(`${itemType} ${itemId} is being edited by ${holder.ownerName} since ${holder.acquiredAt.toISOString()}`);
  }
}

export class LockLost extends Error {}

export class PessimisticLockManager {
  constructor(private readonly db: Db, private readonly ttlMs = 30 * 60_000) {}

  /** Acquires or renews an exclusive write lock. Idempotent for the same owner. */
  async acquire(itemType: string, itemId: string, ownerId: string, ownerName: string): Promise<void> {
    const expires = new Date(Date.now() + this.ttlMs);
    // Take the lock if it is free, expired, or already ours; otherwise leave it alone.
    const res = await this.db.query(
      `INSERT INTO edit_locks (item_type, item_id, owner_id, owner_name, expires_at)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (item_type, item_id) DO UPDATE
          SET owner_id = EXCLUDED.owner_id, owner_name = EXCLUDED.owner_name,
              acquired_at = CASE WHEN edit_locks.owner_id = EXCLUDED.owner_id
                                 THEN edit_locks.acquired_at ELSE now() END,
              expires_at = EXCLUDED.expires_at
        WHERE edit_locks.owner_id = EXCLUDED.owner_id OR edit_locks.expires_at < now()`,
      [itemType, itemId, ownerId, ownerName, expires],
    );
    if (res.rowCount === 1) return;

    const holder = await this.holder(itemType, itemId);
    if (!holder) return this.acquire(itemType, itemId, ownerId, ownerName); // released in between; try again
    throw new LockUnavailable(itemType, itemId, holder);
  }

  /** Throws unless `ownerId` holds a live lock. Call inside the commit transaction. */
  async assertHeld(itemType: string, itemId: string, ownerId: string): Promise<void> {
    const res = await this.db.query(
      `SELECT 1 FROM edit_locks
        WHERE item_type = $1 AND item_id = $2 AND owner_id = $3 AND expires_at > now()
        FOR UPDATE`,
      [itemType, itemId, ownerId],
    );
    if (res.rowCount !== 1) throw new LockLost(`lock on ${itemType} ${itemId} expired or was taken over`);
  }

  async release(itemType: string, itemId: string, ownerId: string): Promise<void> {
    await this.db.query("DELETE FROM edit_locks WHERE item_type = $1 AND item_id = $2 AND owner_id = $3", [
      itemType,
      itemId,
      ownerId,
    ]);
  }

  async releaseAll(ownerId: string): Promise<void> {
    await this.db.query("DELETE FROM edit_locks WHERE owner_id = $1", [ownerId]);
  }

  async holder(itemType: string, itemId: string): Promise<LockHolder | undefined> {
    const { rows } = await this.db.query<LockHolder>(
      `SELECT owner_id AS "ownerId", owner_name AS "ownerName", acquired_at AS "acquiredAt", expires_at AS "expiresAt"
         FROM edit_locks WHERE item_type = $1 AND item_id = $2 AND expires_at > now()`,
      [itemType, itemId],
    );
    return rows[0];
  }
}
```

El servicio de reclamaciones sigue el protocolo: primero bloquear, luego cargar; verificar el bloqueo otra vez dentro de la transacción de confirmación; liberar después.

```typescript
// claim-editing-service.ts
import { LockUnavailable, PessimisticLockManager, Db } from "./lock-manager.js";

export interface Claim { id: string; status: "open" | "approved"; estimateCents: number; notes: string }
export interface User { id: string; name: string; sessionId: string }

export class ClaimEditingService {
  constructor(private readonly db: Db, private readonly locks: PessimisticLockManager) {}

  async openForEdit(claimId: string, user: User): Promise<{ claim: Claim; editable: boolean; lockedBy?: string }> {
    let editable = true;
    let lockedBy: string | undefined;
    try {
      await this.locks.acquire("claim", claimId, user.sessionId, user.name);
    } catch (err) {
      if (!(err instanceof LockUnavailable)) throw err;
      editable = false;
      lockedBy = err.holder.ownerName;
    }
    // Load after acquiring, so we never edit a copy that someone else is about to change.
    const { rows } = await this.db.query<Claim>(
      `SELECT id, status, estimate_cents AS "estimateCents", notes FROM claims WHERE id = $1`,
      [claimId],
    );
    if (!rows[0]) throw new Error(`claim ${claimId} not found`);
    return { claim: rows[0], editable, lockedBy };
  }

  /** Called every few minutes by the editing page while it stays open. */
  async heartbeat(claimId: string, user: User): Promise<void> {
    await this.locks.acquire("claim", claimId, user.sessionId, user.name);
  }

  async approve(claimId: string, estimateCents: number, notes: string, user: User): Promise<void> {
    await this.db.query("BEGIN");
    try {
      await this.locks.assertHeld("claim", claimId, user.sessionId);
      await this.db.query(
        "UPDATE claims SET status = 'approved', estimate_cents = $1, notes = $2, approved_by = $3 WHERE id = $4",
        [estimateCents, notes, user.id, claimId],
      );
      await this.db.query("COMMIT");
    } catch (err) {
      await this.db.query("ROLLBACK");
      throw err;
    }
    await this.locks.release("claim", claimId, user.sessionId);
  }

  async cancel(claimId: string, user: User): Promise<void> {
    await this.locks.release("claim", claimId, user.sessionId);
  }
}
```

Conecta `releaseAll(sessionId)` al cierre de sesión y a la expiración de la sesión para que una persona usuaria que se va libere todo lo que tenía. El tiempo de expiración cubre los casos en que ni siquiera eso se ejecuta.

## Cuándo usarlo

- Los conflictos entre sesiones concurrentes son frecuentes, o una confirmación fallida echaría a perder un trabajo considerable.
- Las transacciones de negocio son largas y las dirigen personas: gestión de casos, edición de documentos, ajuste de reclamaciones, planificación de calendarios.
- A las personas usuarias les sirve saber quién está trabajando en qué, y el mensaje de «lo está editando» es información útil en sí misma.
- Los registros tienen un dueño único natural en cada momento, como en los flujos de colas de trabajo o de check-out.
- Ya has probado el bloqueo optimista y los conflictos están perjudicando a la gente.

## Cuándo no usarlo

- Los conflictos son raros. El [Bloqueo optimista fuera de línea](../bloqueo-optimista-fuera-de-línea/) es más simple, no puede dejar bloqueos antiguos y nunca bloquea a nadie.
- Todo el cambio cabe en una sola transacción corta de base de datos. Usa en su lugar los bloqueos de fila de la base de datos (`SELECT ... FOR UPDATE`) o el aislamiento.
- Los datos son muy disputados y se comparten ampliamente, como el nivel de inventario de un producto editado desde muchos lugares. El bloqueo pesimista pondrá a todos en fila detrás de una sola persona editora.
- Los clientes son anónimos, automatizados o no fiables, así que no puedes confiar en que liberen los bloqueos ni en que toleren ser bloqueados.
- Necesitas exclusión mutua entre procesos o nodos de la infraestructura, no entre transacciones de negocio de personas usuarias. Ese es un problema de [Candado distribuido](../candado-distribuido/), con modos de fallo distintos.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los conflictos se notifican antes de hacer cualquier trabajo. | Reduce la concurrencia: una persona editora bloquea a todos los demás. |
| Sin trabajo perdido y sin pantallas de fusión. | Las sesiones abandonadas conservan los bloqueos hasta que expiran. |
| Información clara y legible de «quién está editando». | Necesita una tabla de bloqueos, tiempos de expiración, latidos y una forma de anularlos para administración. |
| Funciona bien para ediciones largas y complejas. | Los bloqueos deben verificarse al confirmar, o un bloqueo expirado deja pasar a dos escritores. |
| Predecible para las personas usuarias en los flujos basados en dueños. | Es posible un interbloqueo si las sesiones bloquean varios elementos en distinto orden. |

La tensión central es la seguridad contra la disponibilidad. Un bloqueo pesimista garantiza que nadie desperdicie esfuerzo en una edición en conflicto, y lo hace haciendo esperar a la gente, a veces a un colega que se ha ido a casa con la reclamación todavía abierta. Cada detalle de implementación (los tiempos de expiración, los latidos, los botones de «romper el bloqueo» para supervisión) es una negociación sobre cuánto tiempo se le permite a la seguridad bloquear el avance. Úsalo donde el trabajo perdido sea el coste mayor, y mantén los bloqueos tan estrechos y breves como lo permita el flujo de trabajo.

## Notas de implementación

- **Bloquea antes de cargar.** Si cargas y luego bloqueas, puedes estar editando datos que cambiaron entre los dos pasos. Fowler es enfático en este punto.
- **Siempre fija un tiempo de expiración.** Un bloqueo sin expiración es una entrada para una llamada a soporte. Combínalo con un latido desde la página de edición y trata el bloqueo como un [Arrendamiento](../arrendamiento/).
- **Verifica al confirmar.** Como los bloqueos pueden expirar, la transacción de confirmación debe verificar que la sesión todavía tenga el bloqueo, como hace `assertHeld`. Agregar además una verificación de versión de [Bloqueo optimista fuera de línea](../bloqueo-optimista-fuera-de-línea/) es una segunda línea de defensa barata.
- **Falla rápido en lugar de esperar.** Las solicitudes de bloqueo fuera de línea deberían negarse de inmediato, no ponerse en cola. Una persona usuaria esperando un bloqueo de una hora es peor que un mensaje claro.
- **Bloquea en un orden fijo.** Si una transacción de negocio necesita varios bloqueos, adquiérelos en un orden canónico (por tipo, luego por ID) para evitar el [interbloqueo](https://en.wikipedia.org/wiki/Deadlock_(computer_science)), o bloquea todo el grupo con un [Bloqueo de grano grueso](../bloqueo-de-grano-grueso/).
- **Guarda los bloqueos donde viven los datos.** Una tabla de bloqueos en la misma base de datos te permite adquirir el bloqueo y verificarlo en la misma transacción que el cambio de datos. Un almacén externo (Redis, ZooKeeper) introduce los problemas de sincronización para cuya solución existe el [Token de cercado](../token-de-cercado/).
- **Ofrece una forma de anularlo.** Las personas supervisoras necesitan una forma de romper un bloqueo, con una pista de auditoría.
- **Hazlo automático.** Quienes desarrollan olvidan adquirir los bloqueos; un [Bloqueo implícito](../bloqueo-implícito/) en el framework o en la capa de servicios de la aplicación elimina esa posibilidad.

## Usos conocidos

- Los sistemas de gestión de contenido como WordPress te advierten cuando otra persona usuaria ya está editando una entrada y ofrecen la opción de tomar el control, respaldados por un bloqueo de la entrada que expira a menos que el editor siga enviando latidos.
- Los sistemas de control de versiones con check-outs exclusivos, como el tipo de archivo exclusivo de Perforce y `svn lock` de Subversion, aplican el patrón a los archivos.
- El check-out de documentos de Microsoft SharePoint impide que otros editen un documento hasta que se le haga check-in.
- Muchos sistemas de gestión de casos y de siniestros bloquean un caso para la persona que lo abrió para editarlo.

## Patrones relacionados

- [Bloqueo optimista fuera de línea](../bloqueo-optimista-fuera-de-línea/): detecta los conflictos al confirmar en lugar de prevenirlos; la primera opción habitual.
- [Bloqueo de grano grueso](../bloqueo-de-grano-grueso/): bloquea un grupo de objetos relacionados con un solo bloqueo, evitando muchos bloqueos y los problemas de orden de bloqueo.
- [Bloqueo implícito](../bloqueo-implícito/): hace que el framework adquiera y libere los bloqueos fuera de línea para que el código de la aplicación no pueda olvidarlo.
- [Arrendamiento](../arrendamiento/): la concesión con límite de tiempo que evita que los bloqueos abandonados vivan para siempre.
- [Candado distribuido](../candado-distribuido/): exclusión mutua entre procesos, un primo de más bajo nivel con garantías distintas.
- [Candado de lectura-escritura](../candado-de-lectura-escritura/): el análogo en memoria del bloqueo de lectura/escritura fuera de línea de PoEAA.
- [Estado de sesión en el servidor](../estado-de-sesión-en-el-servidor/): donde normalmente vive la identidad de sesión dueña de los bloqueos.
- [Token de cercado](../token-de-cercado/): protege las escrituras cuando los bloqueos viven fuera de la base de datos que guarda los datos.

## Referencias y lecturas adicionales

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. El capítulo 5, «Concurrency», y el capítulo 16, «Offline Concurrency Patterns», donde David Rice describe Pessimistic Offline Lock. <https://martinfowler.com/books/eaa.html>
- Martin Fowler, «Pessimistic Offline Lock», Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/pessimisticOfflineLock.html>
- Jim Gray y Andreas Reuter, *Transaction Processing: Concepts and Techniques*, Morgan Kaufmann, 1993. El tratamiento estándar del bloqueo, los modos de bloqueo y el interbloqueo.
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017. El capítulo 8 cubre los arrendamientos, la expiración de bloqueos y el cercado.
- Martin Kleppmann, «How to do distributed locking», 2016. <https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html>
- Documentación de PostgreSQL, «Explicit Locking», incluidos los bloqueos a nivel de fila y los bloqueos consultivos. <https://www.postgresql.org/docs/current/explicit-locking.html>
- API de Ruby on Rails, «ActiveRecord::Locking::Pessimistic», para la forma de bloqueo pesimista dentro de una transacción de base de datos. <https://api.rubyonrails.org/classes/ActiveRecord/Locking/Pessimistic.html>
- Wikipedia, «Record locking». <https://en.wikipedia.org/wiki/Record_locking>
- Wikipedia, «Lock (computer science)». <https://en.wikipedia.org/wiki/Lock_(computer_science)>
