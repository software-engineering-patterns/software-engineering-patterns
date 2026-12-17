---
title: Objeto de valor
slug: objeto-de-valor
category: enterprise-application
kind: pattern
summary: Un objeto pequeño, normalmente inmutable, cuya igualdad se basa en los valores que contiene y no en su identidad, como un rango de fechas, una dirección de correo o una cantidad de dinero.
aliases:
  - Tipo de valor
  - Value Object
  - Value Type
tags:
  - poeaa
  - domain-driven-design
  - immutability
  - modeling
related:
  - dinero
  - entidad
  - objeto-inmutable
  - valor-incrustado
  - obsesión-por-los-primitivos
  - reemplazar-primitivo-con-objeto
  - cambiar-referencia-a-valor
  - constructor-inteligente
---
# Objeto de valor

## Resumen

Un objeto de valor modela un concepto descriptivo, como un rango de fechas, una dirección de correo, una cantidad o un monto de dinero, como un objeto cuya identidad no es nada más que sus valores. Dos objetos de valor con los mismos valores son intercambiables, así que la igualdad compara valores, no referencias. Como son intercambiables, los objetos de valor deberían ser inmutables: reemplazas uno, nunca lo editas. Son los bloques de construcción pequeños y precisos que mantienen honesto un modelo de dominio.

## También conocido como

Tipo de valor (Value Type). El patrón anterior "Whole Value" de Ward Cunningham describe el mismo instinto: representar una cantidad del dominio como un objeto que lleva su propio significado, en lugar de como un número o una cadena sueltos.

## Intención

Representar un concepto del dominio que se define por sus atributos como un objeto inmutable, que se valida a sí mismo y tiene igualdad basada en valores, para que pueda compartirse, copiarse, compararse y pasarse libremente sin bugs de aliasing, y para que las reglas sobre ese concepto vivan en un solo lugar.

## Problema

Imagina el servicio de reservaciones de una pequeña cadena de hoteles. Una reservación tiene el correo de la persona huésped y una fecha de entrada y otra de salida. En la primera versión son campos simples:

```typescript
interface Booking {
  roomId: string;
  guestEmail: string;
  checkIn: Date;
  checkOut: Date;
}
```

En un año, los siguientes bugs llegan al sistema de seguimiento:

- **Aliasing.** Una herramienta del personal copia una reservación para crear una parecida para un segundo cuarto: `{ ...original, roomId: "204" }`. El spread copia la referencia a los mismos objetos `Date`. Cuando el recepcionista extiende la segunda estancia con `copy.checkOut.setDate(copy.checkOut.getDate() + 1)`, la salida de la primera reservación también se mueve. Fowler lo llama el [bug de aliasing](https://martinfowler.com/bliki/AliasingBug.html), y solo existe porque un objeto mutable se está tratando como un valor.
- **Reglas dispersas.** "La salida debe ser después de la entrada" se hace cumplir en el formulario web, en el manejador de la API y en el proceso de importación, cada uno de forma ligeramente distinta. El proceso de importación acepta estancias de cero noches.
- **Igualdad equivocada.** La detección de duplicados hace `a.checkIn === b.checkIn`, que compara referencias y siempre es falso para dos fechas analizadas por separado.
- **Normalización inconsistente.** `Pat@Example.COM` y `Pat@example.com` producen dos perfiles de huésped porque nadie se puso de acuerdo en dónde normalizar el correo.
- **Cálculos duplicados.** El número de noches se calcula en cuatro lugares, y uno de ellos se equivoca con el horario de verano porque divide los milisegundos en hora local entre 24 horas.

Cada bug es pequeño. Juntos son el mal olor de la [Obsesión por los primitivos](../obsesión-por-los-primitivos/): un concepto del dominio con reglas está representado por un tipo de propósito general que no conoce ninguna de ellas.

## Contexto y fuerzas

- **Algunos conceptos no tienen identidad.** Una persona huésped tiene identidad (la misma persona puede cambiar su correo). Un rango de fechas no: dos rangos que cubren las mismas noches son el mismo rango.
- **Las referencias son baratas de compartir y peligrosas de mutar.** Compartir un objeto es eficiente hasta que alguien lo cambia en su lugar.
- **La validación quiere un solo hogar.** Si cada quien llama valida, cada quien valida de forma distinta.
- **Los lenguajes usan por defecto la igualdad por referencia.** En JavaScript, `===`, las claves de `Map` y la pertenencia a un `Set` comparan referencias para los objetos.
- **Los tipos pequeños tienen un costo.** Cada tipo nuevo necesita construcción, serialización, mapeo de persistencia y un nombre en el que la gente esté de acuerdo.
- **La persistencia prefiere columnas planas.** Las bases de datos guardan un rango de fechas como dos columnas, no como un objeto.

## Solución

Envuelve el concepto en una clase pequeña que:

1. **Valida al construirse.** Un constructor privado y una fábrica estática (un [Constructor inteligente](../constructor-inteligente/)) garantizan que no pueda existir ninguna instancia inválida. En cuanto tienes un `DateRange`, es un rango válido.
2. **Es inmutable.** Todos los campos son de solo lectura, y las operaciones que "cambian" devuelven una instancia nueva. Esto elimina por completo los bugs de aliasing: compartir un valor inmutable siempre es seguro. (Consulta [Objeto inmutable](../objeto-inmutable/).)
3. **Compara por valor.** Un método `equals` compara los atributos. Cuando el lenguaje lo permite, sobrescribe también la igualdad y el hash; en TypeScript proporcionas `equals` y, cuando necesitas colecciones con hash, una `key` canónica de tipo cadena.
4. **Es dueño de su comportamiento.** Los métodos como `nights`, `overlaps` y `extendBy` viven en el valor, no en funciones utilitarias dispersas por el código.

Los participantes son simplemente:

- **Objeto de valor**: el tipo inmutable con igualdad por valor y comportamiento de dominio.
- **Dueño**: normalmente una [Entidad](../entidad/) u otro objeto de valor que contiene valores como atributos y los reemplaza en lugar de mutarlos.

Los objetos de valor son centrales en el [diseño guiado por el dominio](https://en.wikipedia.org/wiki/Domain-driven_design), donde Eric Evans los contrasta con las entidades: una entidad se define por un hilo de identidad que persiste a través del cambio; un objeto de valor, solo por sus atributos. En *Patterns of Enterprise Application Architecture* (PoEAA), Fowler presenta el objeto de valor como un patrón base y señala que la pregunta decisiva es si la igualdad se basa en la identidad o en los valores. El [Dinero](../dinero/) es el objeto de valor más conocido de todos y tiene su propia entrada.

## Estructura

```mermaid
classDiagram
    class Booking {
        +id: string
        +roomId: string
        +guest: EmailAddress
        +stay: DateRange
        +extend(nights)
    }
    class DateRange {
        <<value object>>
        +checkIn: string
        +checkOut: string
        +nights: number
        +overlaps(other) boolean
        +extendBy(nights) DateRange
        +equals(other) boolean
    }
    class EmailAddress {
        <<value object>>
        +value: string
        +domain: string
        +equals(other) boolean
    }
    Booking *-- DateRange
    Booking *-- EmailAddress
```

`Booking` es una entidad: tiene un id y su estado cambia con el tiempo. Sus atributos `stay` y `guest` son valores. Cuando se extiende una estancia, la reservación reemplaza su `DateRange` por uno nuevo que devuelve `extendBy`; el rango viejo nunca se modifica, así que cualquier otro código que lo tenga no se ve afectado.

## Ejemplo

Un tipo de error compartido y dos objetos de valor. Las fechas se guardan como números de día desde la época Unix en UTC, lo que esquiva las zonas horarias y el horario de verano para conceptos de días completos como las noches de hotel.

```typescript
export class InvalidValueError extends Error {
  constructor(kind: string, raw: string) {
    super(`Invalid ${kind}: "${raw}"`);
    this.name = "InvalidValueError";
  }
}

const DAY_MS = 86_400_000;

function toEpochDay(iso: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) throw new InvalidValueError("date", iso);
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const ms = Date.UTC(year, month - 1, day);
  const check = new Date(ms);
  if (check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) throw new InvalidValueError("date", iso);
  return ms / DAY_MS;
}

const toIso = (epochDay: number): string => new Date(epochDay * DAY_MS).toISOString().slice(0, 10);

export class DateRange {
  private constructor(private readonly start: number, private readonly end: number) {
    Object.freeze(this);
  }

  static of(checkIn: string, checkOut: string): DateRange {
    const start = toEpochDay(checkIn);
    const end = toEpochDay(checkOut);
    if (end <= start) throw new InvalidValueError("date range", `${checkIn}..${checkOut}`);
    return new DateRange(start, end);
  }

  get checkIn(): string { return toIso(this.start); }
  get checkOut(): string { return toIso(this.end); }
  get nights(): number { return this.end - this.start; }

  overlaps(other: DateRange): boolean {
    return this.start < other.end && other.start < this.end;
  }

  includesNightOf(date: string): boolean {
    const day = toEpochDay(date);
    return day >= this.start && day < this.end;
  }

  extendBy(nights: number): DateRange {
    if (!Number.isInteger(nights) || this.end + nights <= this.start) {
      throw new InvalidValueError("extension", String(nights));
    }
    return new DateRange(this.start, this.end + nights);
  }

  equals(other: DateRange): boolean {
    return this.start === other.start && this.end === other.end;
  }

  get key(): string { return `${this.checkIn}/${this.checkOut}`; }
  toString(): string { return this.key; }
  toJSON(): { checkIn: string; checkOut: string } { return { checkIn: this.checkIn, checkOut: this.checkOut }; }
}

export class EmailAddress {
  private constructor(readonly value: string) {
    Object.freeze(this);
  }

  static parse(raw: string): EmailAddress {
    const trimmed = raw.trim();
    const at = trimmed.lastIndexOf("@");
    if (at < 1 || at === trimmed.length - 1 || /\s/.test(trimmed)) throw new InvalidValueError("email", raw);
    // The domain part is case-insensitive; the local part is kept as entered.
    return new EmailAddress(`${trimmed.slice(0, at)}@${trimmed.slice(at + 1).toLowerCase()}`);
  }

  get domain(): string { return this.value.slice(this.value.lastIndexOf("@") + 1); }
  equals(other: EmailAddress): boolean { return this.value === other.value; }
  toString(): string { return this.value; }
  toJSON(): string { return this.value; }
}
```

La entidad contiene valores y los reemplaza. Nunca se mete dentro de uno para cambiarlo:

```typescript
export class Booking {
  constructor(
    readonly id: string,
    readonly roomId: string,
    private guestEmail: EmailAddress,
    private dates: DateRange,
  ) {}

  get guest(): EmailAddress { return this.guestEmail; }
  get stay(): DateRange { return this.dates; }

  extend(nights: number): void {
    this.dates = this.dates.extendBy(nights); // replace, never mutate
  }

  changeGuestEmail(email: EmailAddress): void {
    this.guestEmail = email;
  }

  conflictsWith(other: Booking): boolean {
    return this.roomId === other.roomId && this.id !== other.id && this.stay.overlaps(other.stay);
  }
}

// Usage
const stay = DateRange.of("2026-07-10", "2026-07-13");
const first = new Booking("b-1", "203", EmailAddress.parse(" Pat@Example.COM "), stay);
const second = new Booking("b-2", "204", EmailAddress.parse("pat@example.com"), stay); // sharing is safe

second.extend(1);
console.log(first.stay.toString(), second.stay.toString()); // 2026-07-10/2026-07-13 2026-07-10/2026-07-14
console.log(first.guest.equals(second.guest));              // false: local part case is preserved
console.log(stay.equals(DateRange.of("2026-07-10", "2026-07-13"))); // true
console.log(stay === DateRange.of("2026-07-10", "2026-07-13"));      // false: never use === for values

// JavaScript collections compare object references, so key by the canonical string.
const nightsByRange = new Map<string, number>();
nightsByRange.set(stay.key, stay.nights);
console.log(nightsByRange.get(DateRange.of("2026-07-10", "2026-07-13").key)); // 3

DateRange.of("2026-02-30", "2026-03-02"); // throws InvalidValueError: Invalid date: "2026-02-30"
```

Observa lo que desapareció. La regla de "salida después de la entrada", el conteo de noches, la verificación de traslape y la normalización del correo existen exactamente una vez cada una. El bug de aliasing del problema no puede ocurrir, porque `extend` pone un rango nuevo y el compartido está congelado. Y cualquier función que recibe un `DateRange` puede saltarse la validación, porque no se puede construir uno inválido.

## Cuándo usarlo

- Un concepto se define por completo por sus atributos: montos, cantidades, medidas, rangos, coordenadas, direcciones, identificadores como SKUs o ISBNs, direcciones de correo, colores.
- Un primitivo (`string`, `number`, `Date`) lleva reglas que hoy se verifican en varios lugares.
- Varios campos siempre viajan juntos (un inicio y un fin, un monto y una moneda, una latitud y una longitud); este es el mal olor de los [Grupos de datos](../grupos-de-datos/).
- Estás compartiendo un objeto entre varios dueños y necesitas descartar los bugs de aliasing.
- Quieres que las firmas de las funciones digan lo que significan: `reserve(room: RoomNumber, stay: DateRange)` en lugar de `reserve(room: string, from: Date, to: Date)`.

## Cuándo no usarlo

- La cosa tiene una identidad que persiste mientras sus atributos cambian, como un cliente, un pedido o una cuenta bancaria. Modélala como una [Entidad](../entidad/).
- Los datos son un transporte pasajero que cruza una frontera sin comportamiento, como el cuerpo de una solicitud. Basta con un [Objeto de transferencia de datos](../objeto-de-transferencia-de-datos/); conviértelo en objetos de valor en el borde.
- El tipo extra no aporta nada: un `number` simple para un contador de ciclo o una bandera `boolean` están bien.
- Solo necesitas que el compilador deje de confundir dos cadenas, sin comportamiento ni validación. Un [Tipo con marca](../tipo-con-marca/) es más ligero.
- En un ciclo numérico ajustado donde asignar millones de objetos pequeños es mediblemente demasiado lento. Conserva los primitivos dentro del ciclo crítico y envuelve los resultados.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| La validación y las reglas de dominio viven en un solo lugar | Más tipos que nombrar, construir, serializar y mapear al almacenamiento |
| Los valores inmutables son seguros de compartir, cachear y usar entre hilos | Cada "cambio" asigna un objeto nuevo |
| La igualdad por valor coincide con cómo habla el dominio del concepto | JavaScript no ofrece igualdad por valor nativa; debes usar `equals` y claves de forma consistente |
| Las firmas se documentan solas y se verifican por tipos | La persistencia y la serialización necesitan código de mapeo explícito |
| Elimina los bugs de aliasing por construcción | Los equipos nuevos en la idea pueden envolver todo, incluidos los conceptos con identidad |

La tensión central está entre la expresividad y la ceremonia. Un primitivo no cuesta ningún esfuerzo crearlo y no cuesta nada hasta que sus reglas empiezan a filtrarse por todas partes; un objeto de valor cuesta una clase, una fábrica y algo de mapeo, y luego paga cada vez que quien llama puede confiar en él sin verificar. Crea objetos de valor para los conceptos que llevan reglas o viajan en grupos, y deja que los datos verdaderamente sin reglas sigan siendo primitivos. La inmutabilidad es la parte en la que no hay que ceder: un "objeto de valor" mutable es lo peor de ambos mundos, con el costo de una clase y los bugs de aliasing de una referencia compartida.

## Notas de implementación

- **Congela, y haz los campos de solo lectura.** `readonly` solo lo hace cumplir el compilador; `Object.freeze(this)` además detiene la mutación en tiempo de ejecución. Congelar es superficial, así que un objeto de valor solo debería contener primitivos u otros valores inmutables.
- **Nunca expongas internos mutables.** Devolver un `Date` o un arreglo guardado permite que quien llama lo mute. Guarda primitivos (como hace el ejemplo con los números de día) o devuelve copias.
- **Ofrece una clave canónica para las colecciones.** `Map` y `Set` comparan los objetos por referencia. Una cadena `key`, o una caché de internado que devuelva la misma instancia para valores iguales, hace que los valores se puedan usar como claves.
- **Serializa de forma deliberada.** `toJSON` controla el formato de transmisión; una función estática de análisis correspondiente restaura el valor. No dejes que un serializador genérico reconstruya instancias saltándose la fábrica y su validación.
- **Persiste como columnas, no como tablas.** Mapea un valor a la tabla de su dueño con [Valor incrustado](../valor-incrustado/), o a una sola columna con [LOB serializado](../lob-serializado/) cuando es complejo. Los valores rara vez merecen su propia tabla y nunca merecen su propia columna de identidad en el dominio.
- **Llega mediante refactorización.** [Reemplazar primitivo con objeto](../reemplazar-primitivo-con-objeto/) introduce un objeto de valor para un primitivo; [Cambiar referencia a valor](../cambiar-referencia-a-valor/) convierte un objeto mutable compartido en un valor inmutable.
- **Pruébalos como funciones puras.** Los objetos de valor no tienen dependencias, así que sus pruebas son rápidas y exhaustivas: reglas de construcción, igualdad y cada operación.
- **Usa el soporte del lenguaje cuando exista.** Los records de Java, los tipos record de C# y las data classes de Kotlin ofrecen igualdad por valor de fábrica; TypeScript no, así que mantén el método `equals` cerca de los campos que compara.

## Usos conocidos

- Los tipos `java.time` de la plataforma Java (`LocalDate`, `Duration`, `Instant`) son valores inmutables con igualdad por valor, una reacción directa al mutable `java.util.Date`.
- `java.math.BigDecimal` y `decimal.Decimal` de Python son valores numéricos inmutables.
- Los tipos `record` de C# y las clases `record` de Java son funcionalidades del lenguaje diseñadas para tipos parecidos a valores con igualdad estructural.
- La guía de arquitectura de microservicios .NET de Microsoft muestra una clase base `ValueObject` con un ejemplo de `Address` en sus capítulos de diseño guiado por el dominio.
- Las cadenas en Java, C#, Python y JavaScript son valores inmutables, y por eso pueden compartirse y usarse como claves sin copias defensivas.

## Patrones relacionados

- [Dinero](../dinero/): un objeto de valor para montos y monedas, con reglas de aritmética, redondeo y asignación.
- [Entidad](../entidad/): la contraparte con identidad y ciclo de vida; las entidades contienen objetos de valor como atributos.
- [Objeto inmutable](../objeto-inmutable/): la técnica general; los objetos de valor agregan encima igualdad por valor y comportamiento de dominio.
- [Valor incrustado](../valor-incrustado/): cómo guardar los campos de un objeto de valor dentro de la tabla de su dueño.
- [Obsesión por los primitivos](../obsesión-por-los-primitivos/): el mal olor que curan los objetos de valor.
- [Reemplazar primitivo con objeto](../reemplazar-primitivo-con-objeto/): la refactorización que introduce un objeto de valor.
- [Cambiar referencia a valor](../cambiar-referencia-a-valor/): la refactorización que convierte un objeto mutable compartido en un valor.
- [Constructor inteligente](../constructor-inteligente/): la técnica de construcción que garantiza que cada instancia sea válida.

## Referencias y lecturas adicionales

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. Las entradas del catálogo "Value Object" y "Money". <https://martinfowler.com/books/eaa.html>
- Martin Fowler, "Value Object", resumen del catálogo en martinfowler.com. <https://martinfowler.com/eaaCatalog/valueObject.html>
- Martin Fowler, "ValueObject", bliki de martinfowler.com, 2016. <https://martinfowler.com/bliki/ValueObject.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. El capítulo 5 contrasta las entidades y los objetos de valor.
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013. Un capítulo completo sobre el diseño de objetos de valor.
- Dan Bergh Johnsson, Daniel Deogun y Daniel Sawano, *Secure by Design*, Manning, 2019. Introduce los "domain primitives", objetos de valor usados como medida de seguridad. <https://www.manning.com/books/secure-by-design>
- Ward Cunningham, "The CHECKS Pattern Language of Information Integrity", en James O. Coplien y Douglas C. Schmidt (editores), *Pattern Languages of Program Design*, Addison-Wesley, 1995. Incluye el patrón "Whole Value".
- Microsoft, "Implement value objects", .NET Microservices: Architecture for Containerized .NET Applications. <https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/implement-value-objects>
- Wikipedia, "Value object". <https://en.wikipedia.org/wiki/Value_object>
