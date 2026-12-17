---
title: Valor incrustado
slug: valor-incrustado
category: enterprise-application
kind: pattern
summary: Guarda un objeto de valor pequeño, como una cantidad de dinero o un rango de fechas, como un conjunto de columnas en la tabla de su dueño en lugar de en una tabla propia.
aliases:
  - Mapeo de objeto agregado
  - Mapeo de componente
  - Incrustable
  - Embedded Value
  - Aggregate Object Mapping
  - Component Mapping
  - Embeddable
tags:
  - object-relational-mapping
  - persistence
  - value-objects
  - relational-databases
related:
  - objeto-de-valor
  - dinero
  - mapeo-dependiente
  - lob-serializado
  - mapeo-de-clave-foránea
  - mapeador-de-datos
  - obsesión-por-los-primitivos
  - grupos-de-datos
---
# Valor incrustado

## Resumen

El valor incrustado mapea un objeto pequeño a varias columnas de la tabla que guarda a su dueño. La tarifa por noche de una reservación se convierte en `rate_amount` y `rate_currency` en la fila de `reservations`, y su estancia se convierte en `check_in` y `check_out`. El valor no tiene tabla, ni clave, ni mapeador propios; el mapeador del dueño lo construye a partir de esas columnas y lo aplana de nuevo al guardar.

## También conocido como

Mapeo de objeto agregado (aggregate object mapping) en Oracle TopLink (sin relación con los agregados del diseño guiado por el dominio), mapeo de componente (component mapping) en Hibernate, `@Embeddable` y `@Embedded` en la Java Persistence API, tipos propios y tipos complejos en Entity Framework Core, y `composed_of` en Rails.

## Intención

Permitir que el modelo de dominio use [objetos de valor](https://en.wikipedia.org/wiki/Value_object) ricos sin pagar por una tabla aparte, un join y una identidad que los valores no tienen.

## Problema

Un sistema de reservaciones de hotel tiene una `Reservation` con una tarifa por noche, un descuento opcional y una estancia desde la entrada hasta la salida. El código de dominio queda mucho más limpio con un tipo `Money`, que se niega a sumar euros con dólares y maneja el redondeo en un solo lugar, y un tipo `DateRange`, que sabe contar noches y detectar traslapes. Sin ellos, cada servicio se pasa pares de `amount` y `currency` y pares de `start` y `end`, y tarde o temprano alguien compara una fecha de inicio con la fecha de fin equivocada. Ese olor tiene nombres: [Obsesión por los primitivos](../obsesión-por-los-primitivos/) y [Grupos de datos](../grupos-de-datos/).

Persistir los objetos de valor de forma ingenua empeora las cosas. Una tabla `money` con una columna ID, referenciada por clave foránea desde `reservations`, convierte cada lectura en un join y cada escritura en dos inserciones. Peor aún, le da a la cantidad de dinero una identidad que no debería tener: dos reservaciones a 180 USD la noche no comparten una «fila de dinero», y actualizar una no debe actualizar la otra. La estructura de tablas estaría modelando algo falso sobre el dominio.

Lo que quieres es el tipo rico en memoria y columnas simples en disco.

## Contexto y fuerzas

- **Los valores no tienen identidad.** Dos instancias de `Money(180, "USD")` son intercambiables. Darles una clave primaria inventa una identidad que el dominio no tiene.
- **Los valores pertenecen a un dueño.** La tarifa de una reservación nunca se comparte con otra reservación, así que una clave foránea no aporta nada.
- **Los joins y las tablas extra cuestan.** Cada tabla aparte agrega un join a las lecturas y una sentencia a las escrituras.
- **Las columnas deben seguir siendo consultables.** Los informes necesitan «ingresos por moneda» y «reservaciones que se traslapan con la próxima semana», lo que requiere columnas reales, tipadas e indexables.
- **Los valores opcionales complican el aplanado.** Un descuento ausente debe poder distinguirse de un descuento cuyos campos resultan ser nulos o cero.
- **El esquema se vuelve más ancho.** Cada valor incrustado agrega columnas a la tabla del dueño, y los nombres no deben chocar cuando una clase incrusta dos veces el mismo tipo de valor.

## Solución

Cuando el mapeador del dueño carga una fila, lee las columnas del valor y construye el objeto de valor. Cuando guarda al dueño, lee los campos del valor y los escribe en la misma fila. El objeto de valor en sí no sabe nada de la base de datos.

Usa un prefijo para mantener los nombres de columna únicos y legibles: `rate_amount`, `rate_currency`, `discount_amount`, `discount_currency`. Para un valor opcional, decide una regla para la ausencia, normalmente «el valor falta cuando todas sus columnas son nulas», y hazla cumplir con una restricción check para que no puedan existir filas a medio llenar.

Como el valor es inmutable y tiene dueño, nunca lo actualizas en su lugar. El dominio reemplaza el valor completo (`reservation.applyDiscount(new Money(...))`), el dueño se marca como modificado, y el siguiente guardado escribe cada columna del valor nuevo.

Participantes:

- **Dueño** (`Reservation`), una entidad con su propia tabla e identidad.
- **Valor incrustado** (`Money`, `DateRange`), un [Objeto de valor](../objeto-de-valor/) inmutable sin código de persistencia.
- **Mapeador del dueño**, que aplana los valores en columnas y los reconstruye al cargar.

## Estructura

```mermaid
flowchart LR
  subgraph Memory["In memory"]
    R["Reservation<br/>id, guestId"]
    S["DateRange<br/>start, end"]
    M1["Money (rate)<br/>amount, currency"]
    M2["Money (discount)<br/>optional"]
    R --> S
    R --> M1
    R --> M2
  end
  subgraph Table["reservations table"]
    C["id | guest_id<br/>check_in | check_out<br/>rate_amount | rate_currency<br/>discount_amount | discount_currency"]
  end
  Mapper["ReservationMapper"] -- "flatten on save" --> Table
  Mapper -- "rebuild on load" --> Memory
```

Tres objetos de valor en memoria se convierten en seis columnas en una fila. El mapeador es el único código que conoce los prefijos y la regla de nulos. No hay join: toda la reservación, valores incluidos, devuelve en una lectura de una sola fila.

## Ejemplo

`Money` guarda unidades menores (centavos) en una columna `bigint` para evitar errores de punto flotante. El descuento es opcional, y una restricción check mantiene sus dos columnas ambas con valor o ambas nulas.

```typescript
interface Sql {
  query<T>(text: string, params?: readonly unknown[]): Promise<T[]>;
}

class Money {
  constructor(readonly minorUnits: bigint, readonly currency: string) {
    if (!/^[A-Z]{3}$/.test(currency)) throw new RangeError(`bad currency ${currency}`);
  }
  times(n: number): Money {
    return new Money(this.minorUnits * BigInt(n), this.currency);
  }
  minus(other: Money): Money {
    if (other.currency !== this.currency) throw new Error("currency mismatch");
    return new Money(this.minorUnits - other.minorUnits, this.currency);
  }
  equals(other: Money): boolean {
    return this.minorUnits === other.minorUnits && this.currency === other.currency;
  }
}

class DateRange {
  constructor(readonly start: string, readonly end: string) {
    if (end <= start) throw new RangeError("end must be after start"); // ISO dates compare lexically
  }
  get nights(): number {
    return Math.round((Date.parse(this.end) - Date.parse(this.start)) / 86_400_000);
  }
  overlaps(other: DateRange): boolean {
    return this.start < other.end && other.start < this.end;
  }
}

class Reservation {
  constructor(
    readonly id: string,
    readonly guestId: string,
    public stay: DateRange,
    public nightlyRate: Money,
    public discount: Money | null = null,
  ) {}

  get total(): Money {
    const gross = this.nightlyRate.times(this.stay.nights);
    return this.discount ? gross.minus(this.discount) : gross;
  }
}

type ReservationRow = {
  id: string;
  guest_id: string;
  check_in: string;
  check_out: string;
  rate_amount: string; // bigint arrives as a string from most drivers
  rate_currency: string;
  discount_amount: string | null;
  discount_currency: string | null;
};

const COLUMNS =
  "id, guest_id, check_in::text, check_out::text, rate_amount, rate_currency, discount_amount, discount_currency";

class ReservationMapper {
  constructor(private readonly db: Sql) {}

  private static toMoney(amount: string | null, currency: string | null): Money | null {
    if (amount === null && currency === null) return null; // all-null means "no value"
    if (amount === null || currency === null) throw new Error("half-populated Money columns");
    return new Money(BigInt(amount), currency);
  }

  private static load(row: ReservationRow): Reservation {
    return new Reservation(
      row.id,
      row.guest_id,
      new DateRange(row.check_in, row.check_out),
      ReservationMapper.toMoney(row.rate_amount, row.rate_currency)!,
      ReservationMapper.toMoney(row.discount_amount, row.discount_currency),
    );
  }

  async find(id: string): Promise<Reservation | undefined> {
    const [row] = await this.db.query<ReservationRow>(`SELECT ${COLUMNS} FROM reservations WHERE id = $1`, [id]);
    return row && ReservationMapper.load(row);
  }

  // Embedded columns are ordinary columns, so the database can filter on them.
  async findOverlapping(roomId: string, stay: DateRange): Promise<Reservation[]> {
    const rows = await this.db.query<ReservationRow>(
      `SELECT ${COLUMNS} FROM reservations
        WHERE room_id = $1 AND check_in < $3 AND $2 < check_out`,
      [roomId, stay.start, stay.end],
    );
    return rows.map(ReservationMapper.load);
  }

  async save(r: Reservation): Promise<void> {
    await this.db.query(
      `UPDATE reservations
          SET check_in = $2, check_out = $3,
              rate_amount = $4, rate_currency = $5,
              discount_amount = $6, discount_currency = $7
        WHERE id = $1`,
      [
        r.id,
        r.stay.start,
        r.stay.end,
        r.nightlyRate.minorUnits.toString(),
        r.nightlyRate.currency,
        r.discount?.minorUnits.toString() ?? null,
        r.discount?.currency ?? null,
      ],
    );
  }
}

// Usage: extend a stay by one night and apply a loyalty discount.
export async function extendWithLoyalty(db: Sql, reservationId: string, roomId: string): Promise<Money> {
  const mapper = new ReservationMapper(db);
  const r = await mapper.find(reservationId);
  if (!r) throw new Error(`No reservation ${reservationId}`);

  const end = new Date(Date.parse(r.stay.end) + 86_400_000).toISOString().slice(0, 10);
  const longer = new DateRange(r.stay.start, end);
  const clashes = (await mapper.findOverlapping(roomId, longer)).filter((o) => o.id !== r.id);
  if (clashes.length > 0) throw new Error("room is booked for the extra night");

  r.stay = longer; // replace values, never mutate them
  r.discount = new Money(2_000n, r.nightlyRate.currency);
  await mapper.save(r);
  return r.total;
}
```

La restricción de apoyo mantiene coherente el valor opcional:

```sql
ALTER TABLE reservations ADD CONSTRAINT discount_all_or_nothing
  CHECK ((discount_amount IS NULL) = (discount_currency IS NULL));
```

La consulta de traslape muestra la principal ventaja frente a guardar el valor como un blob o un documento JSON: `check_in` y `check_out` son columnas de fecha reales, así que un índice sobre `(room_id, check_in)` puede atender la verificación de disponibilidad.

## Cuándo usarlo

- El objeto es un [Objeto de valor](../objeto-de-valor/): definido por sus atributos, inmutable y nunca compartido por identidad. [Dinero](../dinero/), rangos de fechas, direcciones, coordenadas y medidas son los casos clásicos.
- El valor tiene un puñado de campos y una forma fija.
- Cada dueño tiene como máximo uno de cada uno de esos valores, o una cantidad pequeña y fija (dirección de facturación y de envío).
- Necesitas consultar, ordenar o indexar por los campos del valor.
- Estás refactorizando para dejar atrás la obsesión por los primitivos y quieres que el esquema de la base de datos se quede como está: las columnas ya existen, y solo cambia el modelo en memoria.

## Cuándo no usarlo

- El dueño tiene una cantidad variable de valores, como una lista de números de teléfono. Las columnas no pueden repetirse; usa una tabla hija con [Mapeo dependiente](../mapeo-dependiente/).
- El objeto tiene identidad o se comparte, como un cliente referenciado por muchos pedidos. Usa [Mapeo de clave foránea](../mapeo-de-clave-foránea/).
- El valor es una estructura profunda o irregular (opciones anidadas, un árbol de configuración) que nunca consultas por campo. Un [LOB serializado](../lob-serializado/) evita docenas de columnas dispersas.
- Muchos dueños incrustan el mismo valor grande y el ancho de la tabla ya es un problema. Las filas muy anchas perjudican la eficiencia de la caché y hacen que los esquemas sean difíciles de leer.
- La forma del valor cambia seguido. Cada campo nuevo es una migración de esquema en cada tabla dueña que lo incrusta.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Tipos de valor ricos en memoria, columnas simples en disco. | Las tablas dueñas se vuelven más anchas con cada valor incrustado. |
| Sin join ni inserción extra: el valor se carga y se guarda con su dueño. | Los valores opcionales necesitan una convención para la ausencia, más una restricción que la haga cumplir. |
| Las columnas siguen siendo tipadas, indexables y consultables desde cualquier herramienta SQL. | Solo funciona para valores únicos o una cantidad fija de ellos, no para colecciones. |
| Refleja el dominio con honestidad: el valor tampoco tiene identidad en el esquema. | Cambiar los campos del tipo de valor implica migrar cada tabla que lo incrusta. |
| Las columnas desnormalizadas existentes pueden envolverse en objetos de valor sin cambios de esquema. | Los prefijos y los nombres de columnas deben administrarse a mano o mediante la configuración del ORM. |

La tensión central está entre los tipos expresivos en el código y una fila relacional plana y fija. El valor incrustado la resuelve manteniendo plana la base de datos y moviendo la estructura al mapeador, que casi siempre es la decisión correcta para valores pequeños. Deja de funcionar cuando el «valor» deja de ser pequeño y fijo: en cuanto necesitas una lista, identidad o una estructura profunda, recurre a otro mapeo en lugar de agregar más columnas.

## Notas de implementación

- **Escribe la regla de nulos.** «Todas las columnas nulas significa ausente» es la convención común. Hazla cumplir con una restricción check, y haz que el mapeador falle de forma ruidosa ante filas a medio llenar en lugar de adivinar.
- **Cuidado con la trampa del «valor vacío».** Algunos ORMs no pueden distinguir un valor incrustado ausente de uno cuyos campos son todos nulos, y devuelven `null` en ambos casos. Si en tu dominio un valor con todo nulo tiene significado, agrega una columna explícita de presencia.
- **Usa prefijos de forma consistente.** Elige `<role>_<field>` (`rate_amount`, `discount_amount`) para que dos incrustaciones del mismo tipo no puedan chocar.
- **Guarda el dinero en unidades menores**, como enteros o decimales de punto fijo, nunca en punto flotante.
- **Anida con moderación.** Una dirección que incrusta una coordenada geográfica funciona, pero el anidamiento profundo produce nombres de columna largos y mapeadores complejos.
- **Compara por valor.** Dales a los objetos de valor un método `equals`; una verificación de cambios que compare referencias pensará que un valor recién cargado difiere del guardado.

## Usos conocidos

- Las clases `@Embeddable` de la Java Persistence API, implementadas por Hibernate (que las llama componentes) y EclipseLink, mapean tipos de valor a la tabla de la entidad dueña, con `@AttributeOverride` para los nombres de columna.
- Entity Framework Core mapea por defecto los tipos de entidad propios con `OwnsOne` a columnas de la tabla del dueño, y EF Core 8 agregó los tipos complejos para objetos parecidos a valores.
- `composed_of` de Active Record de Ruby on Rails construye objetos de valor a partir de varias columnas de un modelo.
- TypeORM admite entidades incrustadas que agregan las columnas de la clase incrustada, con un prefijo, a la tabla padre.

## Patrones relacionados

- [Objeto de valor](../objeto-de-valor/): el tipo de objeto que persiste este patrón.
- [Dinero](../dinero/): el valor incrustado más común.
- [Mapeo dependiente](../mapeo-dependiente/): para valores con dueño que vienen en colecciones de longitud variable y necesitan una tabla hija.
- [LOB serializado](../lob-serializado/): guarda un valor o un grafo como una sola columna blob, cambiando la posibilidad de consulta por flexibilidad.
- [Mapeo de clave foránea](../mapeo-de-clave-foránea/): para objetos referenciados que tienen su propia identidad.
- [Mapeador de datos](../mapeador-de-datos/): el mapeador de datos del dueño realiza el aplanado.
- [Obsesión por los primitivos](../obsesión-por-los-primitivos/) y [Grupos de datos](../grupos-de-datos/): los olores de código que los valores incrustados ayudan a eliminar sin cambiar el esquema.

## Referencias y lecturas adicionales

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. La fuente del patrón. <https://martinfowler.com/books/eaa.html>
- Martin Fowler, «Embedded Value», Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/embeddedValue.html>
- Martin Fowler, «ValueObject», bliki de martinfowler.com. <https://martinfowler.com/bliki/ValueObject.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. El capítulo sobre los objetos de valor. <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Microsoft, «Owned Entity Types», documentación de Entity Framework Core. <https://learn.microsoft.com/en-us/ef/core/modeling/owned-entities>
- Microsoft, «What's New in EF Core 8» (objetos de valor usando tipos complejos). <https://learn.microsoft.com/en-us/ef/core/what-is-new/ef-core-8.0/whatsnew>
- Ruby on Rails API, «ActiveRecord::Aggregations::ClassMethods» (`composed_of`). <https://api.rubyonrails.org/classes/ActiveRecord/Aggregations/ClassMethods.html>
- Documentación de TypeORM, «Embedded Entities». <https://typeorm.io/embedded-entities>
- Hibernate ORM User Guide, «Embeddable values». <https://docs.jboss.org/hibernate/orm/current/userguide/html_single/Hibernate_User_Guide.html>
