---
title: Bloqueo implícito
slug: bloqueo-implícito
category: enterprise-application
kind: pattern
summary: Deja que el framework o un supertipo de capa adquieran, verifiquen y liberen automáticamente los bloqueos fuera de línea, para que quienes desarrollan la aplicación no puedan olvidarse de bloquear.
aliases:
  - Bloqueo automático
  - Bloqueo gestionado por el framework
  - Implicit Lock
  - Automatic Locking
  - Framework-Managed Locking
tags:
  - concurrency
  - transactions
  - persistence
  - locking
  - frameworks
related:
  - bloqueo-optimista-fuera-de-línea
  - bloqueo-pesimista-fuera-de-línea
  - bloqueo-de-grano-grueso
  - supertipo-de-capa
  - mapeador-de-datos
  - unidad-de-trabajo
  - decorador
  - bloqueo-con-alcance
---
# Bloqueo implícito

## Resumen

Un bloqueo implícito saca el trabajo de bloquear del código de la aplicación y lo pasa al framework: los mapeadores, la unidad de trabajo o el envoltorio de transacciones. Quienes desarrollan escriben código ordinario de «carga esto, cambia aquello, guarda», y la infraestructura agrega las verificaciones de versión de un [Bloqueo optimista fuera de línea](../bloqueo-optimista-fuera-de-línea/) o adquiere y libera los bloqueos de un [Bloqueo pesimista fuera de línea](../bloqueo-pesimista-fuera-de-línea/). Un esquema de bloqueo es tan bueno como su camino de código más débil, y el bloqueo implícito se asegura de que no haya ningún camino de código que lo omita.

## También conocido como

Bloqueo automático (automatic locking), bloqueo gestionado por el framework (framework-managed locking). La mayoría de los mapeadores objeto-relacionales implementan su mitad optimista cuando declaras un atributo de versión.

## Intención

Hacer fiable el control de concurrencia fuera de línea haciendo que el framework o un supertipo común apliquen los bloqueos en cada operación relevante, en lugar de confiar en que cada persona desarrolladora se acuerde en cada camino de código.

## Problema

Un equipo de preparación de pedidos adoptó el [Bloqueo pesimista fuera de línea](../bloqueo-pesimista-fuera-de-línea/) para los planes de envío, que las personas planificadoras del almacén editan durante largos periodos. El gestor de bloqueos funciona. El problema es el código que lo usa. La pantalla de «editar plan» adquiere el bloqueo. El endpoint de «reasignar transportista», escrito seis meses después por otra persona, carga el plan directamente mediante el mapeador y lo guarda, sin tocar nunca el gestor de bloqueos. Un proceso por lotes que consolida envíos hace lo mismo. El camino de liberación también es frágil: una excepción entre la adquisición y la liberación deja el bloqueo colgando hasta que expira, y las personas planificadoras llaman a soporte para preguntar por qué un plan lleva toda la tarde «bloqueado por Dana».

El lado optimista tiene la misma debilidad. Una sola sentencia `UPDATE` escrita a mano sin la cláusula `AND version = $n`, agregada con prisa para corregir un bug, vuelve a abrir el hueco de las actualizaciones perdidas que el resto del código había cerrado con cuidado.

El argumento a favor de este patrón en PoEAA es simple: un esquema de bloqueo que depende de que quienes desarrollan se acuerden de bloquear es un esquema con huecos, y esos huecos producen los bugs de corrupción de datos raros y difíciles de reproducir que nadie puede rastrear. El problema no es el diseño del bloqueo; es que aplicar el bloqueo es opcional.

## Contexto y fuerzas

- **El bloqueo debe ser universal para funcionar.** Un solo camino sin protección basta para perder actualizaciones o dejar entrar a dos escritores.
- **Quienes desarrollan se olvidan.** Sobre todo en los endpoints nuevos, los procesos por lotes y las correcciones de bugs escritas bajo presión.
- **El código de bloqueo es repetitivo.** Adquirir, verificar, liberar y gestionar los fallos tienen el mismo aspecto en todas partes, que es exactamente para lo que existen los frameworks.
- **Algunas decisiones se quedan en la aplicación.** Qué bloquear, qué tipo de bloqueo y cómo presentar un conflicto son decisiones de negocio.
- **El comportamiento oculto puede sorprender.** Los bloqueos que aparecen sin ser visibles en el código pueden confundir a quienes no los esperaban.
- **La liberación debe garantizarse.** Los bloqueos deben liberarse al confirmar, al revertir y en cada excepción intermedia.

## Solución

Pon la lógica de bloqueo donde ya pasa cada operación relevante, y haz que ahí sea inevitable.

Para el bloqueo **optimista**, ese lugar es la capa de mapeadores. Un [Supertipo de capa](../supertipo-de-capa/) para los mapeadores (o los metadatos del ORM) agrega la versión a cada `UPDATE` y `DELETE`, la incrementa y lanza una excepción de concurrencia cuando ninguna fila coincide. La [Unidad de trabajo](../unidad-de-trabajo/) puede además verificar las versiones de los objetos que se leyeron pero no se cambiaron. El código de la aplicación nunca escribe una verificación de versión.

Para el bloqueo **pesimista**, envuelve los mapeadores para que cargar un objeto para editarlo adquiera primero el bloqueo. El ejemplo de Fowler es un `LockingMapper` que decora un mapeador normal y adquiere un bloqueo exclusivo de lectura en su método `find` antes de delegar. Combínalo con un envoltorio de transacción de negocio que libere todos los bloqueos que tiene la sesión cuando termina la transacción de negocio, sea cual sea el resultado. Así, el caso común no requiere ningún código de bloqueo.

Lo que se queda explícito es el diseño: qué objetos se pueden bloquear, si un tipo usa la semántica optimista, la pesimista o la de [Bloqueo de grano grueso](../bloqueo-de-grano-grueso/), y cómo llegan los conflictos a la persona usuaria. El bloqueo implícito automatiza la mecánica, no la política. Implícito no significa invisible, de todos modos: quienes desarrollan todavía necesitan saber que un find puede lanzar «bloqueado por otra persona» y deben gestionarlo.

Los participantes son:

- **Mapeador con bloqueo**: un [Decorador](../decorador/) o supertipo alrededor del acceso a datos que adquiere o verifica los bloqueos en cada operación.
- **Gestor de bloqueos**: el almacén de bloqueos fuera de línea que usa el bloqueo pesimista.
- **Envoltorio de transacción de negocio**: inicia la transacción de negocio y, al terminar, libera todos los bloqueos de los que es dueña la sesión.
- **Supertipo con conocimiento de versiones**: agrega las verificaciones de versión a las actualizaciones y eliminaciones para el bloqueo optimista.
- **Código de la aplicación**: carga y guarda objetos con normalidad, y gestiona las excepciones de bloqueo.

## Estructura

```mermaid
classDiagram
    class Mapper~T~ {
        <<interface>>
        +find(id) Promise~T~
        +update(entity) Promise~void~
    }
    class ShipmentPlanMapper {
        +find(id)
        +update(entity)
    }
    class LockingMapper~T~ {
        -inner Mapper~T~
        -locks LockManager
        -session Session
        +find(id)
        +update(entity)
    }
    class LockManager {
        +acquire(type, id, owner)
        +assertHeld(type, id, owner)
        +releaseAll(owner)
    }
    class BusinessTransaction {
        +run(work)
    }
    Mapper <|.. ShipmentPlanMapper
    Mapper <|.. LockingMapper
    LockingMapper o-- Mapper : decorates
    LockingMapper --> LockManager
    BusinessTransaction --> LockManager : releaseAll on finish
```

La aplicación le pide a un registro «el mapeador de planes de envío» y recibe un `LockingMapper` envuelto alrededor del real. Cada `find` adquiere el bloqueo antes de cargar; cada `update` verifica que todavía se tenga. `BusinessTransaction.run` garantiza la liberación.

## Ejemplo

Un servicio de planificación de envíos con bloqueos pesimistas fuera de línea aplicados implícitamente por un decorador del mapeador, más una verificación optimista de versión aplicada implícitamente por un supertipo del mapeador.

```typescript
// locking.ts
export interface Session { id: string; userName: string }

export interface LockManager {
  acquire(itemType: string, itemId: string, ownerId: string, ownerName: string): Promise<void>;
  assertHeld(itemType: string, itemId: string, ownerId: string): Promise<void>;
  releaseAll(ownerId: string): Promise<void>;
}

export interface Mapper<T extends { id: string }> {
  readonly entityType: string;
  find(id: string): Promise<T>;
  update(entity: T): Promise<void>;
}

/** Decorates any mapper so that loading acquires the lock and saving verifies it. */
export class LockingMapper<T extends { id: string }> implements Mapper<T> {
  constructor(
    private readonly inner: Mapper<T>,
    private readonly locks: LockManager,
    private readonly session: Session,
  ) {}

  get entityType(): string {
    return this.inner.entityType;
  }

  async find(id: string): Promise<T> {
    await this.locks.acquire(this.entityType, id, this.session.id, this.session.userName); // lock before load
    return this.inner.find(id);
  }

  async update(entity: T): Promise<void> {
    await this.locks.assertHeld(this.entityType, entity.id, this.session.id);
    await this.inner.update(entity);
  }
}

/** Runs one business transaction; locks are always released at the end. */
export class BusinessTransaction {
  constructor(private readonly locks: LockManager, private readonly session: Session) {}

  async run<R>(work: () => Promise<R>): Promise<R> {
    try {
      return await work();
    } finally {
      await this.locks.releaseAll(this.session.id);
    }
  }
}
```

El lado optimista vive en un supertipo de mapeador. Las subclases describen las columnas; el supertipo escribe la verificación de versión para que ninguna subclase pueda olvidarla.

```typescript
// versioned-mapper.ts
import { Mapper } from "./locking.js";

export interface Db {
  query<R = unknown>(text: string, params?: unknown[]): Promise<{ rows: R[]; rowCount: number | null }>;
}
export class ConcurrencyConflict extends Error {}

export abstract class VersionedMapper<T extends { id: string; version: number }> implements Mapper<T> {
  abstract readonly entityType: string;
  protected abstract readonly table: string;
  protected abstract columns(entity: T): Record<string, unknown>;
  protected abstract fromRow(row: Record<string, unknown>): T;

  constructor(protected readonly db: Db) {}

  async find(id: string): Promise<T> {
    const { rows } = await this.db.query<Record<string, unknown>>(`SELECT * FROM ${this.table} WHERE id = $1`, [id]);
    if (!rows[0]) throw new Error(`${this.entityType} ${id} not found`);
    return this.fromRow(rows[0]);
  }

  async update(entity: T): Promise<void> {
    const cols = Object.entries(this.columns(entity));
    const assignments = cols.map(([name], i) => `${name} = $${i + 1}`).join(", ");
    const n = cols.length;
    const res = await this.db.query(
      `UPDATE ${this.table} SET ${assignments}, version = version + 1 WHERE id = $${n + 1} AND version = $${n + 2}`,
      [...cols.map(([, v]) => v), entity.id, entity.version],
    );
    if (res.rowCount !== 1) throw new ConcurrencyConflict(`${this.entityType} ${entity.id} was changed by someone else`);
    entity.version += 1;
  }
}

// shipment-plan-mapper.ts
import { VersionedMapper } from "./versioned-mapper.js";

export interface ShipmentPlan { id: string; version: number; carrier: string; departureDate: string; palletCount: number }

export class ShipmentPlanMapper extends VersionedMapper<ShipmentPlan> {
  readonly entityType = "shipment_plan";
  protected readonly table = "shipment_plans";

  protected columns(p: ShipmentPlan) {
    return { carrier: p.carrier, departure_date: p.departureDate, pallet_count: p.palletCount };
  }

  protected fromRow(r: Record<string, unknown>): ShipmentPlan {
    return {
      id: String(r.id),
      version: Number(r.version),
      carrier: String(r.carrier),
      departureDate: String(r.departure_date),
      palletCount: Number(r.pallet_count),
    };
  }
}
```

La conexión ocurre una vez por solicitud, y el código de la aplicación no contiene ninguna llamada de bloqueo:

```typescript
// request-scope.ts
import { BusinessTransaction, LockingMapper, LockManager, Mapper, Session } from "./locking.js";
import { Db } from "./versioned-mapper.js";
import { ShipmentPlan, ShipmentPlanMapper } from "./shipment-plan-mapper.js";

export function createRequestScope(db: Db, locks: LockManager, session: Session) {
  const plans: Mapper<ShipmentPlan> = new LockingMapper(new ShipmentPlanMapper(db), locks, session);
  return { plans, tx: new BusinessTransaction(locks, session) };
}

// reassign-carrier.ts: the endpoint that used to skip locking
export async function reassignCarrier(
  scope: ReturnType<typeof createRequestScope>,
  planId: string,
  carrier: string,
): Promise<ShipmentPlan> {
  return scope.tx.run(async () => {
    const plan = await scope.plans.find(planId); // lock acquired here, implicitly
    plan.carrier = carrier;
    await scope.plans.update(plan); // lock verified and version checked, implicitly
    return plan;
  }); // all locks released here, even on error
}
```

El endpoint nuevo y el proceso por lotes reciben la misma protección que la pantalla de edición original, porque la única forma de llegar a un `ShipmentPlan` es mediante un mapeador que bloquea. Si otra persona planificadora tiene el plan, `find` lanza el error «bloqueado por» del gestor de bloqueos, y la capa HTTP lo convierte en una respuesta 409 con el nombre de quien lo tiene.

## Cuándo usarlo

- Usas bloqueo fuera de línea en cualquier parte, y más de una persona desarrolladora o más de un camino de código tocan los datos bloqueados.
- Tu aplicación tiene una capa de acceso a datos clara (mapeadores, repositorios, un ORM) por la que pasan todas las cargas y los guardados.
- Los bloqueos deben liberarse de forma fiable, incluso ante excepciones y tiempos de expiración.
- Estás construyendo un framework o una plataforma sobre la cual otros equipos escriben código de negocio.
- Una auditoría o un incidente ya encontró un camino de código que se saltaba el bloqueo.

## Cuándo no usarlo

- Las decisiones de bloqueo varían tanto por caso de uso que un envoltorio genérico necesitaría una bandera en cada llamada. Conserva el mecanismo compartido, pero llámalo de forma explícita.
- Algunas lecturas no deben bloquear (informes, resultados de búsqueda, paneles) y tu capa de acceso a datos no puede distinguirlas de las ediciones. Bloquear cada lectura para edición bloqueará a las personas usuarias sin razón; ofrece primero mapeadores o caminos de consulta de solo lectura separados.
- No hay un solo camino de acceso a datos (SQL en bruto en muchos lugares, varios servicios que escriben en las mismas tablas). Corrige eso primero, o el bloqueo implícito cubrirá solo una parte del sistema.
- Una aplicación diminuta con una persona desarrolladora y una pantalla de edición, donde una llamada de bloqueo explícita es más clara que la infraestructura.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Ningún camino de código puede olvidarse de bloquear. | El bloqueo se vuelve menos visible, lo que puede sorprender a quienes desarrollan. |
| Los bloqueos se liberan de forma fiable en cada resultado. | Los envoltorios genéricos pueden bloquear más de lo necesario, como en las vistas de solo lectura. |
| Elimina el código repetitivo de bloqueo. | Requiere que todo el acceso a datos pase por el framework. |
| La política se define una vez y se aplica de manera uniforme. | Depurar «¿por qué está bloqueado esto?» implica entender el framework. |
| Los endpoints y procesos nuevos son seguros por defecto. | No decide qué bloquear; un mal diseño de bloqueo se automatiza con la misma fidelidad. |

La tensión central es la seguridad por defecto contra la visibilidad. Hacer implícito el bloqueo cierra los huecos que vienen del olvido humano, que en la práctica son los huecos más comunes. El precio es que ahora el bloqueo ocurre en lugares que quien lee el código de negocio no puede ver, así que una persona desarrolladora que llama a `find` en un bucle para un informe puede sorprenderse al descubrir que tiene doscientos bloqueos. Las buenas implementaciones mantienen implícito el mecanismo y explícita la política: los tipos bloqueables se declaran, los caminos de solo lectura están claramente separados y las excepciones de bloqueo se documentan en la interfaz de acceso a datos.

## Notas de implementación

- **Separa la carga para editar de la carga para ver.** Ofrece `findForEdit` (con bloqueo) y `findForView` (sin bloqueo), o mapeadores distintos, para que los informes no tomen bloqueos.
- **Libera siempre en `finally`.** El envoltorio de transacción de negocio es el lugar correcto, de forma parecida a como el [Bloqueo con alcance](../bloqueo-con-alcance/) ata los bloqueos dentro del proceso a la salida de un alcance. Libera también al expirar la sesión y al cerrarla.
- **Bloquea antes de cargar, siempre.** Un decorador que delega primero y bloquea después reintroduce la condición de carrera que el bloqueo pesimista existe para prevenir.
- **Aplica también de forma implícita los bloqueos de grupo.** Con un [Bloqueo de grano grueso](../bloqueo-de-grano-grueso/), el mapeador con bloqueo debería resolver cualquier miembro hasta su raíz y bloquear la raíz, para que quienes llaman nunca tengan que conocer las fronteras del grupo.
- **Los interceptores funcionan.** En los frameworks con intercepción de métodos, un [Interceptor](../interceptor/) o un advice de [programación orientada a aspectos](https://en.wikipedia.org/wiki/Aspect-oriented_programming) alrededor de los métodos del repositorio puede aplicar el bloqueo. Mantén la regla lo bastante simple para que la gente pueda predecirla.
- **Elige la estrategia por tipo.** Un registro que asocia los tipos de entidad con bloqueo optimista, pesimista o ninguno mantiene la política en un solo lugar, cerca de la idea del [Bloqueo con estrategia](../bloqueo-con-estrategia/).
- **Prueba el atajo.** Escribe una prueba que intente actualizar una entidad por el camino normal de la aplicación sin haberla cargado para edición, y verifica que falle.

## Usos conocidos

- Jakarta Persistence (JPA) e Hibernate: declarar un atributo `@Version` hace que el proveedor agregue verificaciones de versión a cada actualización y eliminación sin código de la aplicación.
- Entity Framework Core: las propiedades configuradas como tokens de concurrencia se verifican automáticamente en `SaveChanges`.
- Ruby on Rails: agregar una columna `lock_version` activa el bloqueo optimista en cada guardado de ese modelo.
- Hibernate y JPA también permiten que una consulta o un `find` pidan un modo de bloqueo pesimista, que el proveedor convierte en `SELECT ... FOR UPDATE` (un bloqueo de transacción del sistema en lugar de uno fuera de línea).

## Patrones relacionados

- [Bloqueo optimista fuera de línea](../bloqueo-optimista-fuera-de-línea/): el mecanismo de verificación de versión que el bloqueo implícito automatiza con más frecuencia.
- [Bloqueo pesimista fuera de línea](../bloqueo-pesimista-fuera-de-línea/): el mecanismo de gestor de bloqueos que el bloqueo implícito envuelve alrededor de los mapeadores.
- [Bloqueo de grano grueso](../bloqueo-de-grano-grueso/): los bloqueos de grupo son más fáciles de hacer bien cuando se aplican de forma implícita.
- [Supertipo de capa](../supertipo-de-capa/): una clase base común donde las verificaciones de versión se escriben una sola vez.
- [Mapeador de datos](../mapeador-de-datos/): la capa de acceso a datos que envuelve un decorador de bloqueo.
- [Unidad de trabajo](../unidad-de-trabajo/): ejecuta las verificaciones de versión implícitas al confirmar y marca la frontera de la transacción de negocio.
- [Decorador](../decorador/): el patrón estructural detrás de un mapeador con bloqueo.
- [Bloqueo con alcance](../bloqueo-con-alcance/): la contraparte dentro del proceso que garantiza la liberación cuando termina un alcance.

## Referencias y lecturas adicionales

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. El capítulo 16, «Offline Concurrency Patterns», donde David Rice describe Implicit Lock. <https://martinfowler.com/books/eaa.html>
- Martin Fowler, «Implicit Lock», Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/implicitLock.html>
- Jakarta EE, especificación «Jakarta Persistence 3.1», que cubre los atributos de versión y los modos de bloqueo. <https://jakarta.ee/specifications/persistence/3.1/>
- Hibernate ORM User Guide, «Locking». <https://docs.jboss.org/hibernate/orm/6.4/userguide/html_single/Hibernate_User_Guide.html>
- Microsoft, «Handling Concurrency Conflicts», documentación de Entity Framework Core. <https://learn.microsoft.com/en-us/ef/core/saving/concurrency>
- API de Ruby on Rails, «ActiveRecord::Locking::Optimistic». <https://api.rubyonrails.org/classes/ActiveRecord/Locking/Optimistic.html>
- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. Define Decorator, la estructura de un mapeador con bloqueo.
- Douglas C. Schmidt, Michael Stal, Hans Rohnert y Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000. Describe Scoped Locking y Strategized Locking.
- Wikipedia, «Optimistic concurrency control». <https://en.wikipedia.org/wiki/Optimistic_concurrency_control>
