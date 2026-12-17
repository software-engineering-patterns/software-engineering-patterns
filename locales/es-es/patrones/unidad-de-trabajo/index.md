---
title: Unidad de trabajo
slug: unidad-de-trabajo
category: enterprise-application
kind: pattern
summary: Lleva una lista de los objetos que una transacción de negocio crea, cambia y elimina, y luego escribe todos esos cambios en la base de datos juntos, de una sola vez.
aliases:
  - Unit of Work
tags:
  - persistence
  - transactions
  - object-relational-mapping
  - databases
  - orm
related:
  - mapa-de-identidad
  - mapeador-de-datos
  - repositorio
  - bloqueo-optimista-fuera-de-línea
  - bandeja-de-salida-transaccional
  - registro-activo
  - capa-de-servicio
---
# Unidad de trabajo

## Resumen

Una unidad de trabajo rastrea cada objeto que una operación de negocio carga, crea, modifica o elimina. En lugar de escribir en la base de datos cada vez que algo cambia, el código trabaja sobre objetos en memoria y, al final, le pide a la unidad de trabajo que confirme. Entonces la unidad de trabajo abre una [transacción de base de datos](https://en.wikipedia.org/wiki/Database_transaction), emite las inserciones, actualizaciones y eliminaciones en un orden sensato y confirma, de modo que la operación se aplica por completo o no se aplica.

## Intención

Coordinar la escritura de todos los cambios hechos durante una transacción de negocio, para que lleguen a la base de datos de forma atómica, en el orden correcto, con la menor cantidad posible de viajes de ida y vuelta, y sin que cada objeto de dominio o servicio tenga que gestionar la persistencia por su cuenta.

## Problema

Un cliente paga un carrito con tres artículos. Para cada artículo, el servicio de inventario debe encontrar el registro de existencias en el almacén más cercano, reservar la cantidad y crear un registro de reserva ligado al pedido. Resulta que del tercer artículo no hay suficientes existencias.

Si cada paso escribe en la base de datos sobre la marcha, ya hay dos reservas guardadas cuando falla la tercera. Ahora necesitas código de limpieza para deshacerlas, y entre las escrituras y la limpieza otro pago puede ver existencias que en realidad no están disponibles. Podrías envolver todo el método en una transacción de base de datos desde el principio, pero entonces la transacción queda abierta mientras el código toma decisiones, llama a un servicio de precios y escribe logs, lo que retiene bloqueos mucho más tiempo del necesario.

También hay contabilidad que hacer bien. ¿Qué objetos cambiaron? Un objeto cargado pero nunca modificado no debería escribirse. Un objeto creado y luego eliminado dentro de la misma operación nunca debería llegar a la base de datos. Las filas hijas deben insertarse después de sus padres y eliminarse antes que ellos para respetar la [integridad referencial](https://en.wikipedia.org/wiki/Referential_integrity). Repartir esa lógica entre servicios significa que cada uno la hace ligeramente mal.

## Contexto y fuerzas

- **Las transacciones de negocio son más grandes que una sola sentencia.** Una acción de la persona usuaria a menudo cambia varios objetos en varias tablas.
- **Se espera atomicidad.** Las personas usuarias y otros sistemas suponen que una acción ocurrió o no ocurrió.
- **Las transacciones de base de datos cortas son más sanas.** Retener bloqueos mientras se ejecuta lógica de negocio o llamadas remotas perjudica el rendimiento e invita a los interbloqueos.
- **Los viajes de ida y vuelta cuestan tiempo.** Escribir cada cambio de campo de inmediato multiplica el tráfico de red.
- **Los objetos de dominio no deberían gestionar la persistencia.** Sobre todo con un [Mapeador de datos](../mapeador-de-datos/), los objetos no saben guardarse a sí mismos, así que algo más debe acordarse de guardarlos.
- **El orden importa.** Las claves foráneas y las restricciones de unicidad requieren inserciones, actualizaciones y eliminaciones en una secuencia particular.

## Solución

Crea un objeto que viva lo que dura una transacción de negocio (normalmente una solicitud o un comando) y que registre los cambios en tres listas:

- **Objetos nuevos**, registrados al crearse, para insertarlos.
- **Objetos modificados**, registrados al cambiar, para actualizarlos.
- **Objetos eliminados**, registrados al borrarse, para eliminarlos.

Cuando la lógica de negocio termina, quien llama invoca `commit`. La unidad de trabajo abre una transacción de base de datos, le pide al mapeador apropiado que inserte, actualice o elimine cada objeto registrado en un orden seguro, y confirma la transacción. Si algo falla, revierte y no se escribe nada. Si la lógica de negocio lanza una excepción antes de confirmar, nunca se escribió nada.

Hay tres formas en que la unidad de trabajo se entera de los cambios:

- **Registro por quien llama**: el código que cambia un objeto también llama a `registerDirty`. Es explícito y fácil de olvidar.
- **Registro por el objeto**: el objeto de dominio se registra a sí mismo desde sus propios setters o métodos. Es fiable, pero acopla el dominio a la unidad de trabajo.
- **Comparación de instantáneas**: la unidad de trabajo guarda una copia del estado original de cada objeto cargado y compara al confirmar. Esto es lo que hacen la mayoría de los mapeadores objeto-relacionales (ORMs) modernos; no necesita llamadas de registro y cuesta memoria y CPU al confirmar.

Los participantes son:

- **Unidad de trabajo**: las listas de cambios, la lógica de confirmación y la frontera de la transacción.
- **Mapeadores**: objetos por tipo que saben insertar, actualizar y eliminar.
- **Objetos de dominio**: lo que se está cambiando.
- **Código de la aplicación**: una [Capa de servicio](../capa-de-servicio/) o un manejador de comandos que define dónde empieza y termina la transacción de negocio.

La unidad de trabajo suele confundirse con dos vecinos. Una transacción de base de datos es la frontera atómica de bajo nivel que la unidad de trabajo usa al confirmar; la unidad de trabajo en sí abarca también la parte en memoria de la operación. Un [Mapa de identidad](../mapa-de-identidad/) asegura que cada fila se cargue como un solo objeto; responde «¿ya tengo esto?», mientras que la unidad de trabajo responde «¿qué necesito escribir?». Los dos suelen vivir en el mismo objeto de sesión, pero resuelven problemas distintos.

## Estructura

```mermaid
sequenceDiagram
    participant S as Service
    participant U as UnitOfWork
    participant M as Mappers
    participant D as Database
    S->>M: find stock items
    M->>D: SELECT
    S->>S: item.reserve(qty)
    S->>U: registerDirty(item)
    S->>U: registerNew(reservation)
    S->>U: commit()
    U->>D: BEGIN
    U->>M: insert new, update dirty, delete removed
    M->>D: INSERT, UPDATE, DELETE
    U->>D: COMMIT
```

El servicio lee lo que necesita y cambia objetos libremente en memoria, informándole a la unidad de trabajo lo que pasó. No ocurre ninguna escritura hasta `commit`. Entonces, dentro de una sola transacción de base de datos corta, la unidad de trabajo despacha cada cambio al mapeador correcto y confirma. Si el servicio lanza una excepción antes de confirmar, la unidad de trabajo se descarta y la base de datos nunca se enteró.

## Ejemplo

La unidad de trabajo de abajo usa registro por quien llama, delega el SQL a mapeadores por tipo y abre una transacción de base de datos solo en el momento de confirmar.

```typescript
export interface Database {
  query<Row>(sql: string, params?: readonly unknown[]): Promise<Row[]>;
  transaction<T>(work: (tx: Database) => Promise<T>): Promise<T>;
}

export interface Entity {
  readonly id: string;
}

export interface Mapper<T extends Entity> {
  insert(entity: T, tx: Database): Promise<void>;
  update(entity: T, tx: Database): Promise<void>;
  delete(entity: T, tx: Database): Promise<void>;
}

type EntityClass<T extends Entity> = abstract new (...args: never[]) => T;

export class UnitOfWork {
  private readonly newObjects = new Set<Entity>();
  private readonly dirtyObjects = new Set<Entity>();
  private readonly removedObjects = new Set<Entity>();
  private readonly mappers = new Map<object, Mapper<Entity>>();
  // Insert parents before children; delete in reverse.
  private readonly order: object[] = [];

  constructor(private readonly db: Database) {}

  registerMapper<T extends Entity>(type: EntityClass<T>, mapper: Mapper<T>): this {
    this.mappers.set(type, mapper as Mapper<Entity>);
    this.order.push(type);
    return this;
  }

  registerNew(entity: Entity): void {
    if (this.dirtyObjects.has(entity) || this.removedObjects.has(entity)) {
      throw new Error(`Entity ${entity.id} is already tracked`);
    }
    this.newObjects.add(entity);
  }

  registerDirty(entity: Entity): void {
    if (this.removedObjects.has(entity)) throw new Error(`Entity ${entity.id} was removed`);
    if (!this.newObjects.has(entity)) this.dirtyObjects.add(entity);
  }

  registerRemoved(entity: Entity): void {
    if (this.newObjects.delete(entity)) return; // never persisted, nothing to delete
    this.dirtyObjects.delete(entity);
    this.removedObjects.add(entity);
  }

  async commit(): Promise<void> {
    await this.db.transaction(async (tx) => {
      for (const e of this.sorted(this.newObjects)) await this.mapperFor(e).insert(e, tx);
      for (const e of this.sorted(this.dirtyObjects)) await this.mapperFor(e).update(e, tx);
      for (const e of this.sorted(this.removedObjects).reverse()) await this.mapperFor(e).delete(e, tx);
    });
    this.newObjects.clear();
    this.dirtyObjects.clear();
    this.removedObjects.clear();
  }

  private sorted(entities: Set<Entity>): Entity[] {
    return [...entities].sort(
      (a, b) => this.order.indexOf(a.constructor) - this.order.indexOf(b.constructor),
    );
  }

  private mapperFor(entity: Entity): Mapper<Entity> {
    const mapper = this.mappers.get(entity.constructor);
    if (!mapper) throw new Error(`No mapper for ${entity.constructor.name}`);
    return mapper;
  }
}
```

El dominio de inventario y sus mapeadores. El mapeador de existencias usa una columna de versión, así que un pago concurrente que cambió la misma fila hace que toda la confirmación se revierta (consulta [Bloqueo optimista fuera de línea](../bloqueo-optimista-fuera-de-línea/)).

```typescript
export class StockItem implements Entity {
  constructor(
    readonly id: string,
    readonly sku: string,
    public onHand: number,
    public reserved: number,
    public version: number,
  ) {}

  get available(): number {
    return this.onHand - this.reserved;
  }

  reserve(quantity: number): void {
    if (quantity > this.available) {
      throw new Error(`Insufficient stock for ${this.sku}: wanted ${quantity}, have ${this.available}`);
    }
    this.reserved += quantity;
  }
}

export class Reservation implements Entity {
  readonly id = crypto.randomUUID();
  constructor(readonly orderId: string, readonly stockItemId: string, readonly quantity: number) {}
}

export class StockItemMapper implements Mapper<StockItem> {
  constructor(private readonly db: Database) {}

  async findBySku(sku: string): Promise<StockItem> {
    const [row] = await this.db.query<{ id: string; on_hand: number; reserved: number; version: number }>(
      "SELECT id, on_hand, reserved, version FROM stock_items WHERE sku = $1",
      [sku],
    );
    if (!row) throw new Error(`Unknown SKU ${sku}`);
    return new StockItem(row.id, sku, row.on_hand, row.reserved, row.version);
  }

  async insert(item: StockItem, tx: Database): Promise<void> {
    await tx.query(
      "INSERT INTO stock_items (id, sku, on_hand, reserved, version) VALUES ($1, $2, $3, $4, 1)",
      [item.id, item.sku, item.onHand, item.reserved],
    );
  }

  async update(item: StockItem, tx: Database): Promise<void> {
    const rows = await tx.query(
      "UPDATE stock_items SET on_hand = $2, reserved = $3, version = version + 1 " +
        "WHERE id = $1 AND version = $4 RETURNING id",
      [item.id, item.onHand, item.reserved, item.version],
    );
    if (rows.length === 0) throw new Error(`Stock item ${item.sku} was changed concurrently`);
    item.version += 1;
  }

  async delete(item: StockItem, tx: Database): Promise<void> {
    await tx.query("DELETE FROM stock_items WHERE id = $1", [item.id]);
  }
}

export const reservationMapper: Mapper<Reservation> = {
  async insert(r, tx) {
    await tx.query(
      "INSERT INTO reservations (id, order_id, stock_item_id, quantity) VALUES ($1, $2, $3, $4)",
      [r.id, r.orderId, r.stockItemId, r.quantity],
    );
  },
  async update() {
    throw new Error("Reservations are immutable");
  },
  async delete(r, tx) {
    await tx.query("DELETE FROM reservations WHERE id = $1", [r.id]);
  },
};
```

El servicio de pago nunca escribe directamente. Si del tercer artículo faltan existencias, `reserve` lanza una excepción, `commit` nunca se llama y no existe ninguna reserva.

```typescript
async function reserveForOrder(
  db: Database,
  orderId: string,
  lines: { sku: string; quantity: number }[],
): Promise<void> {
  const stockItems = new StockItemMapper(db);
  const uow = new UnitOfWork(db)
    .registerMapper(StockItem, stockItems)
    .registerMapper(Reservation, reservationMapper);

  for (const line of lines) {
    const item = await stockItems.findBySku(line.sku);
    item.reserve(line.quantity); // may throw: nothing has been written yet
    uow.registerDirty(item);
    uow.registerNew(new Reservation(orderId, item.id, line.quantity));
  }

  await uow.commit(); // one short transaction: updates and inserts together
}
```

El orden de registro de los mapeadores funciona también como orden de dependencias: las existencias se escriben antes que las reservas que las referencian, y las eliminaciones van en sentido contrario.

## Cuándo usarlo

- Una sola operación de negocio cambia varios objetos o tablas y debe ser atómica.
- Usas un [Mapeador de datos](../mapeador-de-datos/) o un [Repositorio](../repositorio/), así que los objetos de dominio no pueden guardarse a sí mismos y algo debe recordar qué escribir.
- Quieres que las transacciones de base de datos sean cortas y se abran solo cuando ya se tomaron las decisiones.
- Quieres agrupar escrituras para reducir los viajes de ida y vuelta, u ordenarlas para respetar las claves foráneas.
- Necesitas un solo lugar donde agregar comportamiento transversal al confirmar: verificaciones de bloqueo optimista, registros de auditoría o mensajes de bandeja de salida.

## Cuándo no usarlo

- Cada operación cambia una fila. Una actualización directa, o un `save` de [Registro activo](../registro-activo/), es más claro.
- El trabajo abarca varios servicios o bases de datos. Una unidad de trabajo no puede hacerlos atómicos; usa en su lugar una [Saga](../saga/) o una [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/).
- Conversaciones de larga duración donde las personas usuarias editan durante minutos u horas. Mantener abierta una unidad de trabajo entre solicitudes retiene objetos desactualizados; usa [Bloqueo optimista fuera de línea](../bloqueo-optimista-fuera-de-línea/) y una unidad de trabajo nueva por solicitud.
- Operaciones masivas de datos sobre miles de filas. Rastrear cada objeto en memoria es un desperdicio; usa SQL basado en conjuntos.
- Tu ORM ya ofrece una (la mayoría lo hace). Escribe la tuya solo cuando estés construyendo tú mismo la capa de persistencia.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Las operaciones de negocio se confirman de forma atómica con una sola transacción corta | Otro objeto que pasar por los servicios, o que acotar por solicitud |
| El código de dominio y de servicio queda libre de llamadas de persistencia | Los cambios son invisibles para la base de datos hasta confirmar, lo que sorprende a la gente |
| Las escrituras pueden agruparse y ordenarse según las restricciones | El registro por quien llama es fácil de olvidar; la comparación de instantáneas cuesta memoria y CPU |
| Un solo punto de enganche para bloqueos, auditoría y eventos | Las unidades de trabajo de larga vida acumulan objetos desactualizados y memoria |
| No se escribe nada si la lógica de negocio falla a la mitad | Los errores aparecen al confirmar, lejos del código que los causó |

La tensión central está entre la escritura diferida y la inmediatez. Diferir todas las escrituras a una sola confirmación da atomicidad, transacciones cortas y código de dominio limpio. Esa misma postergación significa que una violación de restricción o un conflicto de concurrencia aparece al confirmar, lejos de la línea que lo causó, y que las consultas ejecutadas antes de confirmar no ven los cambios pendientes a menos que la unidad de trabajo los vacíe primero. La mayoría de los equipos aceptan ese intercambio: acotan una unidad de trabajo por solicitud o comando, confirman una vez al final y tratan los fallos al confirmar como un resultado normal que gestiona quien llama.

## Notas de implementación

- **Acótala a una transacción de negocio.** Una por solicitud HTTP, mensaje o manejador de comandos. No compartas una entre hilos ni la guardes en una variable global.
- **Combínala con un mapa de identidad.** Si la misma fila puede cargarse como dos objetos, la unidad de trabajo puede escribir actualizaciones en conflicto. La mayoría de los ORMs combinan ambos en una «sesión» o «contexto».
- **Ordena las escrituras.** Inserta los padres antes que los hijos y elimina los hijos antes que los padres. Los ORMs reales calculan esto a partir de las claves foráneas del mapeo.
- **Vacía antes de consultar cuando haga falta.** Si el código consulta la base de datos después de cambiar objetos, el ORM puede vaciar automáticamente («auto-flush») los cambios pendientes dentro de la transacción abierta primero. Averigua si el tuyo lo hace.
- **Haz de la confirmación el lugar de los efectos secundarios.** Registra los eventos de dominio o las filas de bandeja de salida en la misma transacción (consulta [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/)), y publica solo después de que la confirmación tenga éxito.
- **Prueba con un falso.** Una unidad de trabajo falsa que registra las llamadas de registro mantiene las pruebas de servicio rápidas y sin base de datos.

## Usos conocidos

- La `Session` de Hibernate y el `EntityManager` de JPA actúan como unidades de trabajo: las entidades gestionadas se revisan en busca de cambios y se vacían al confirmar.
- El `DbContext` de Entity Framework Core rastrea los cambios y los escribe en `SaveChanges`.
- La `Session` de SQLAlchemy está documentada explícitamente como una unidad de trabajo, con `flush` y `commit`.
- El `EntityManager` de Doctrine ORM se apoya en una clase llamada literalmente `UnitOfWork`.
- MikroORM para TypeScript implementa el patrón y lo documenta con ese nombre.

## Patrones relacionados

- [Mapa de identidad](../mapa-de-identidad/): garantiza un objeto por fila; la unidad de trabajo depende de él para evitar escrituras en conflicto.
- [Mapeador de datos](../mapeador-de-datos/): ejecuta el SQL real de cada objeto al confirmar.
- [Repositorio](../repositorio/): una interfaz parecida a una colección para cargar y agregar agregados; los repositorios a menudo registran sus objetos en una unidad de trabajo.
- [Bloqueo optimista fuera de línea](../bloqueo-optimista-fuera-de-línea/): verificaciones de versión que la unidad de trabajo ejecuta al confirmar para detectar ediciones concurrentes.
- [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/): escribe los mensajes salientes en la misma confirmación para que los eventos y el estado nunca discrepen.
- [Capa de servicio](../capa-de-servicio/): define dónde empieza y termina cada unidad de trabajo.
- [Registro activo](../registro-activo/): la alternativa en la que cada objeto se guarda a sí mismo, sin rastreo central.

## Referencias y lecturas adicionales

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. El capítulo 11 define Unit of Work, incluidos el registro por quien llama y por el objeto. <https://martinfowler.com/books/eaa.html>
- Martin Fowler, «Unit of Work», Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/unitOfWork.html>
- Harry Percival y Bob Gregory, *Architecture Patterns with Python*, O'Reilly Media, 2020. Capítulo 6, «Unit of Work Pattern». <https://www.cosmicpython.com/book/chapter_06_uow.html>
- Documentación de SQLAlchemy, «Session Basics». <https://docs.sqlalchemy.org/en/20/orm/session_basics.html>
- Microsoft, «Change Tracking in EF Core». <https://learn.microsoft.com/en-us/ef/core/change-tracking/>
- Documentación de Doctrine ORM, «Doctrine Internals explained», que cubre su UnitOfWork. <https://www.doctrine-project.org/projects/doctrine-orm/en/latest/reference/unitofwork.html>
- Documentación de MikroORM, «Unit of Work». <https://mikro-orm.io/docs/unit-of-work>
- Microsoft, «Design the infrastructure persistence layer», .NET Microservices: Architecture for Containerized .NET Applications. <https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/infrastructure-persistence-layer-design>
- Wikipedia, «Unit of work». <https://en.wikipedia.org/wiki/Unit_of_work>
