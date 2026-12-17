---
title: Mapa de identidad
slug: mapa-de-identidad
category: enterprise-application
kind: pattern
summary: Mantén por sesión un mapa de la identidad en la base de datos al objeto cargado, para que cada fila se cargue en exactamente un objeto y cada búsqueda devuelva ese mismo objeto.
aliases:
  - Identity Map
tags:
  - persistence
  - object-relational-mapping
  - consistency
  - orm
related:
  - unidad-de-trabajo
  - mapeador-de-datos
  - campo-de-identidad
  - carga-diferida
  - repositorio
  - caché-lateral
  - registro
---
# Mapa de identidad

## Resumen

Un mapa de identidad registra cada objeto cargado desde la base de datos durante una sesión, indexado por su tipo y su clave primaria. Antes de construir un objeto nuevo a partir de una fila, el código de acceso a datos revisa el mapa; si el objeto ya está ahí, devuelve la instancia existente. El resultado es que, dentro de una sesión, una fila de la base de datos corresponde exactamente a un objeto en memoria, así que los cambios hechos a través de una referencia son visibles a través de todas las demás.

## Intención

Asegurar que cada registro de la base de datos se cargue una sola vez por sesión, para que la identidad de los objetos en memoria coincida con la identidad de las filas en la base de datos y las distintas partes del código nunca trabajen sobre copias inconsistentes de los mismos datos.

## Problema

Una solicitud de aprobación de pedido hace dos cosas. El servicio de crédito carga a la clienta 17 para reservar el total del pedido contra su límite de crédito, y el servicio de fidelización, llamado desde la misma solicitud, carga a la clienta 17 para sumarle puntos. Cada servicio llama a `customerMapper.findById("17")` y recibe su propio objeto `Customer` recién creado.

El servicio de crédito reduce `availableCreditCents` en su copia. El servicio de fidelización aumenta `loyaltyPoints` en su copia. Ambas copias se guardan al final de la solicitud. El guardado que se ejecute en segundo lugar escribe su visión desactualizada del otro campo, y la reserva de crédito o los puntos de fidelización desaparecen en silencio. Nada lanzó un error; dos objetos afirmaban ser la misma clienta y no estaban de acuerdo.

Hay una versión más silenciosa del mismo problema. El servicio de crédito cambia a la clienta y luego llama a una rutina de validación que vuelve a cargarla para revisar una regla. La validación ve la versión de la base de datos, no el cambio en memoria, y aprueba algo que debería haber rechazado. Y hay una versión de coste: una página que lista 50 pedidos, todos de 3 clientes, carga a los mismos 3 clientes 50 veces.

## Contexto y fuerzas

- **La identidad de los objetos y la de las filas difieren.** En memoria, dos objetos son el mismo solo si son la misma referencia. En la base de datos, dos filas son la misma si tienen la misma [clave primaria](https://en.wikipedia.org/wiki/Primary_key). El código de mapeo tiene que reconciliar ambas.
- **El código es modular.** Distintos servicios y auxiliares cargan datos de forma independiente; no deberían tener que pasarse objetos solo para mantenerse consistentes.
- **Los cambios se hacen en memoria antes de guardarse.** Con una [Unidad de trabajo](../unidad-de-trabajo/), las escrituras se difieren, así que el estado en memoria es la verdad hasta la confirmación.
- **Las lecturas repetidas desperdician tiempo.** Cargar la misma fila muchas veces en una solicitud cuesta viajes de ida y vuelta.
- **Los datos desactualizados son un peligro.** Un mapa que vive demasiado sirve objetos obsoletos y crece sin límite.
- **Las fronteras de concurrencia importan.** Los objetos compartidos entre solicitudes o hilos necesitan bloqueos; los objetos acotados a una sesión no.

## Solución

Dale a cada sesión (normalmente una solicitud, un mensaje o un comando) un mapa de identidad. Es un diccionario indexado por tipo y clave primaria, o un conjunto de diccionarios, uno por tipo. Todo el código de acceso a datos sigue dos reglas:

1. **Al buscar por id**, revisa primero el mapa. Si el objeto está ahí, devuélvelo sin consultar.
2. **Al cargar cualquier fila**, ya sea por id o con una consulta más amplia, revisa en el mapa la clave de esa fila. Si existe un objeto, devuelve el objeto existente e ignora la fila recién leída; si no, construye un objeto nuevo, agrégalo al mapa y devuélvelo.

La regla 2 es la que la gente olvida. Una consulta como «todos los clientes de la región Oeste» todavía tiene que ir a la base de datos, porque el mapa no puede saber qué filas coinciden, pero cada fila que devuelve se resuelve a través del mapa, así que nunca terminas con dos objetos para una fila.

Los participantes son:

- **Mapa de identidad**: el diccionario por sesión.
- **Mapeadores o repositorios**: el código de acceso a datos que consulta el mapa en cada carga.
- **Campo de identidad**: la clave, normalmente la clave primaria guardada en cada objeto (consulta [Campo de identidad](../campo-de-identidad/)).
- **Sesión**: lo que sea dueño del mapa y defina su tiempo de vida, a menudo el mismo objeto que la unidad de trabajo.

Es fácil confundir el mapa de identidad con una caché, y la diferencia es importante. Una caché, como [Caché lateral](../caché-lateral/), existe por rendimiento, normalmente se comparte entre solicitudes y tolera cierto grado de desactualización. Un mapa de identidad existe por corrección, está acotado a una sesión y nunca debe devolver un objeto distinto para la misma fila. Sí ahorra algunas consultas, pero eso es un efecto secundario. También difiere de un [Registro](../registro/) o de un singleton global indexado por clave: esos abarcan todo el proceso, mientras que un mapa de identidad muere deliberadamente con su sesión.

## Estructura

```mermaid
flowchart TD
    A[findById type, id] --> B{In identity map?}
    B -- yes --> C[Return existing object]
    B -- no --> D[SELECT row from database]
    D --> E{Row found?}
    E -- no --> F[Return null]
    E -- yes --> G[Build object from row]
    G --> H[Add to identity map]
    H --> I[Return new object]
    Q[Query by criteria] --> R[SELECT rows]
    R --> S{For each row: in map?}
    S -- yes --> C2[Use existing object]
    S -- no --> G
```

Una búsqueda por id puede saltarse por completo la base de datos. Una búsqueda por criterios siempre consulta y luego resuelve cada fila a través del mapa, así que los objetos ya cargados se reutilizan y se preservan sus cambios en memoria.

## Ejemplo

Un mapa de identidad pequeño y tipado, indexado por clase e id:

```typescript
type EntityClass<T> = abstract new (...args: never[]) => T;

export class IdentityMap {
  private readonly byType = new Map<EntityClass<unknown>, Map<string, unknown>>();

  get<T>(type: EntityClass<T>, id: string): T | undefined {
    return this.byType.get(type)?.get(id) as T | undefined;
  }

  add<T>(type: EntityClass<T>, id: string, entity: T): void {
    let objects = this.byType.get(type);
    if (!objects) {
      objects = new Map();
      this.byType.set(type, objects);
    }
    if (objects.has(id)) throw new Error(`${type.name} ${id} is already mapped`);
    objects.set(id, entity);
  }

  remove<T>(type: EntityClass<T>, id: string): void {
    this.byType.get(type)?.delete(id);
  }

  clear(): void {
    this.byType.clear();
  }
}
```

El mapeador de clientes consulta el mapa en cada camino de carga:

```typescript
export interface Database {
  query<Row>(sql: string, params?: readonly unknown[]): Promise<Row[]>;
}

export class Customer {
  constructor(
    readonly id: string,
    public name: string,
    public availableCreditCents: number,
    public loyaltyPoints: number,
  ) {}

  reserveCredit(amountCents: number): void {
    if (amountCents > this.availableCreditCents) throw new Error("Credit limit exceeded");
    this.availableCreditCents -= amountCents;
  }

  addPoints(points: number): void {
    this.loyaltyPoints += points;
  }
}

interface CustomerRow {
  id: string;
  name: string;
  available_credit_cents: number;
  loyalty_points: number;
}

const COLUMNS = "id, name, available_credit_cents, loyalty_points";

export class CustomerMapper {
  constructor(private readonly db: Database, private readonly identityMap: IdentityMap) {}

  async findById(id: string): Promise<Customer | null> {
    const known = this.identityMap.get(Customer, id);
    if (known) return known; // no query at all

    const [row] = await this.db.query<CustomerRow>(`SELECT ${COLUMNS} FROM customers WHERE id = $1`, [id]);
    return row ? this.resolve(row) : null;
  }

  async findByRegion(region: string): Promise<Customer[]> {
    // Criteria queries always hit the database; each row is resolved through the map.
    const rows = await this.db.query<CustomerRow>(
      `SELECT ${COLUMNS} FROM customers WHERE region = $1 ORDER BY name`,
      [region],
    );
    return rows.map((row) => this.resolve(row));
  }

  private resolve(row: CustomerRow): Customer {
    const known = this.identityMap.get(Customer, row.id);
    if (known) return known; // keep in-memory changes; ignore the fresh row
    const customer = new Customer(row.id, row.name, row.available_credit_cents, row.loyalty_points);
    this.identityMap.add(Customer, row.id, customer);
    return customer;
  }
}
```

Cada solicitud obtiene un mapa nuevo, así que ambos servicios ven el mismo objeto `Customer`:

```typescript
async function approveOrder(db: Database, customerId: string, orderTotalCents: number) {
  const identityMap = new IdentityMap(); // one per request
  const customers = new CustomerMapper(db, identityMap);

  const forCredit = await customers.findById(customerId);
  const forLoyalty = await customers.findById(customerId);
  if (!forCredit || !forLoyalty) throw new Error("Unknown customer");

  console.assert(forCredit === forLoyalty); // same object, not just equal data

  forCredit.reserveCredit(orderTotalCents);
  forLoyalty.addPoints(Math.floor(orderTotalCents / 100));
  // Both changes live on one object; a unit of work saves it once.
}
```

Sin el mapa, `forCredit` y `forLoyalty` serían dos objetos, y guardar ambos perdería uno de los cambios.

## Cuándo usarlo

- Usas un [Mapeador de datos](../mapeador-de-datos/) o una capa de persistencia escrita a mano, y las mismas filas pueden cargarse desde varios lugares durante una operación.
- Difieres las escrituras con una [Unidad de trabajo](../unidad-de-trabajo/), así que el objeto en memoria es la versión autorizada hasta la confirmación.
- Los grafos de objetos contienen referencias compartidas (muchos pedidos que apuntan a un cliente) y quieres que también se compartan en memoria.
- La lógica de dominio compara entidades por referencia, o depende de que los cambios sean visibles para todos los que tienen una referencia.
- Quieres evitar cargas redundantes de la misma fila dentro de una solicitud.

## Cuándo no usarlo

- Como caché de rendimiento entre solicitudes. Usa una caché de verdad con expiración e invalidación; un mapa de identidad no tiene ninguna de las dos.
- En procesos de larga duración o trabajos por lotes que procesan millones de filas en flujo. El mapa crece sin límite; límpialo periódicamente o desactiva el rastreo.
- Para consultas de solo lectura que construyen modelos de vista o informes. Rastrear cada objeto cuesta memoria y tiempo sin ningún beneficio; la mayoría de los ORMs ofrecen un modo «sin rastreo» para esto.
- Para un [Objeto de valor](../objeto-de-valor/) inmutable, que no tiene identidad que preservar.
- Con código de [Registro activo](../registro-activo/) que trata a propósito cada carga como una instantánea independiente y resuelve los conflictos con [Bloqueo optimista fuera de línea](../bloqueo-optimista-fuera-de-línea/).

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Un objeto por fila por sesión, así que no hay copias en memoria en conflicto | Cada camino de carga debe pasar por el mapa; un solo atajo rompe la garantía |
| Los cambios en memoria son visibles en toda la sesión | Puede servir datos desactualizados si la sesión vive demasiado |
| Ahorra consultas repetidas en las búsquedas por id | Las consultas por criterios todavía van a la base de datos, lo que sorprende a la gente |
| Hace posible cargar grafos de objetos cíclicos y compartidos | La memoria crece con cada objeto cargado en la sesión |
| Apoya a la unidad de trabajo en el rastreo y guardado de cambios | Se ignoran los cambios que otros hacen en la base de datos durante la sesión |

La tensión central está entre la consistencia dentro de una sesión y la frescura que viene de fuera. El mapa de identidad prefiere deliberadamente su propia copia: una vez que se carga una fila, se ignoran los datos frescos de esa fila para que los cambios en memoria no se sobrescriban. Dentro de una sesión corta, eso es exactamente lo correcto. En una sesión larga, significa que actúas sobre datos que la base de datos ya cambió. Mantén cortas las sesiones, usa un mapa por solicitud o comando, y apóyate en el bloqueo optimista al confirmar para detectar los casos en que otra persona cambió la fila mientras tanto.

## Notas de implementación

- **Acótalo por sesión.** Crea el mapa con la unidad de trabajo y descártalo al final. Nunca lo hagas global ni lo compartas entre solicitudes concurrentes.
- **Indexa por tipo e id.** Con herencia, indexa por el tipo raíz para que cargar un `Customer` y un `PremiumCustomer` con el mismo id se resuelva en un solo objeto.
- **Resuelve cada camino de carga.** Los buscadores por id, las consultas por criterios y las asociaciones cargadas mediante [Carga diferida](../carga-diferida/) deben pasar todos por el mapa.
- **Decide qué significa una fila fresca.** Devolver el objeto existente es la norma. Algunos ORMs ofrecen un «refresh» explícito para sobrescribirlo con el estado de la base de datos; úsalo a propósito.
- **Usa claves explícitas.** El id debe conocerse antes de agregar el objeto; [Campo de identidad](../campo-de-identidad/) cubre la elección de la clave y cuándo se asigna.
- **Las referencias débiles rara vez hacen falta.** Un mapa por solicitud se recolecta junto con la solicitud. Solo las sesiones de larga vida podrían necesitar `WeakRef`, y normalmente es mejor dividirlas en sesiones más cortas.

## Usos conocidos

- El contexto de persistencia de Hibernate (la caché de primer nivel de una `Session` o un `EntityManager`) garantiza una instancia por fila por sesión.
- El `DbContext` de Entity Framework Core rastrea las entidades para que una consulta con rastreo devuelva la misma instancia para la misma clave; `AsNoTracking` lo desactiva.
- La `Session` de SQLAlchemy mantiene un mapa de identidad, documentado con ese nombre.
- MikroORM para TypeScript tiene un mapa de identidad por contexto de solicitud.
- Doctrine ORM mantiene un mapa de identidad dentro de su unidad de trabajo.

## Patrones relacionados

- [Unidad de trabajo](../unidad-de-trabajo/): rastrea qué escribir; el mapa de identidad asegura que haya un solo objeto que escribir por fila. Normalmente viven en la misma sesión.
- [Mapeador de datos](../mapeador-de-datos/): el código de acceso a datos que consulta el mapa.
- [Campo de identidad](../campo-de-identidad/): proporciona la clave con la que se indexa el mapa.
- [Carga diferida](../carga-diferida/): las asociaciones cargadas bajo demanda también deben pasar por el mapa, o crearán duplicados.
- [Repositorio](../repositorio/): los repositorios construidos sobre mapeadores heredan la garantía del mapa.
- [Caché lateral](../caché-lateral/): una caché de rendimiento compartida, no una garantía de identidad por sesión.
- [Registro](../registro/): una búsqueda que abarca todo el proceso, en contraste con el mapa acotado a la sesión.

## Referencias y lecturas adicionales

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. El capítulo 11 define Identity Map. <https://martinfowler.com/books/eaa.html>
- Martin Fowler, «Identity Map», Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/identityMap.html>
- Documentación de SQLAlchemy, «Session Basics», incluido lo que hace y lo que no hace el mapa de identidad. <https://docs.sqlalchemy.org/en/20/orm/session_basics.html>
- Microsoft, «Tracking vs. No-Tracking Queries», documentación de Entity Framework Core. <https://learn.microsoft.com/en-us/ef/core/querying/tracking>
- Documentación de MikroORM, «Identity Map». <https://mikro-orm.io/docs/identity-map>
- Documentación de Doctrine ORM, «Doctrine Internals explained». <https://www.doctrine-project.org/projects/doctrine-orm/en/latest/reference/unitofwork.html>
- Hibernate ORM User Guide. <https://docs.hibernate.org/orm/current/userguide/html_single/>
- Wikipedia, «Identity map pattern». <https://en.wikipedia.org/wiki/Identity_map_pattern>
