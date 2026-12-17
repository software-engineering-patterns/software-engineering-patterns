---
title: Introducir objeto parámetro
slug: introducir-objeto-parámetro
category: refactorings
kind: refactoring
summary: Reemplaza un grupo de parámetros que siempre viajan juntos con un solo objeto, y después dale a ese objeto el comportamiento que le corresponde al grupo.
aliases:
  - Introduce Parameter Object
tags:
  - refactoring
  - functions
  - parameters
  - value-objects
related:
  - preservar-el-objeto-completo
  - grupos-de-datos
  - lista-de-parámetros-larga
  - cambiar-declaración-de-función
  - reemplazar-primitivo-con-objeto
  - objeto-de-valor
  - combinar-funciones-en-clase
  - extraer-clase
---
# Introducir objeto parámetro

## Resumen

Introducir objeto parámetro toma un grupo de [parámetros](https://en.wikipedia.org/wiki/Parameter_(computer_programming)) que siguen apareciendo juntos, como una fecha de inicio y una de fin, o un importe y una moneda, y los reemplaza con un solo objeto. La ganancia inmediata es una firma más corta y más difícil de usar mal. La ganancia mayor viene después: en cuanto el grupo tiene un nombre y un tipo, tienes un hogar para la lógica que estaba dispersa en cada función que recibía esos valores, y ese hogar a menudo crece hasta convertirse en un concepto real del dominio.

## Motivación

Algunos valores solo tienen significado juntos. Una reserva no tiene un «inicio» aislado; tiene una estancia que va de una fecha a otra. Un precio no es solo un número; es un número en una moneda. Cuando el código pasa estos valores como argumentos separados, se cuelan tres problemas.

Primero, las firmas se hacen largas y repetitivas. Cada función que trata con una estancia recibe `from: Date, to: Date`, y cada llamador tiene que recordar el orden. Dos parámetros adyacentes del mismo tipo son una invitación a intercambiarlos, y el verificador de tipos no te puede ayudar porque los dos son `Date`.

Segundo, las reglas sobre el grupo están duplicadas o faltan. ¿La fecha final es inclusiva? ¿El inicio puede ser posterior al fin? Cada función contesta esas preguntas por su cuenta, normalmente no contestándolas en absoluto.

Tercero, el concepto sigue siendo invisible. Nadie puede buscar «estancia» en el código porque no existe como cosa. Vive solo en la costumbre de poner dos fechas una junto a la otra.

Fowler llama a este grupo de valores un caso de [Grupos de datos](../grupos-de-datos/): los mismos tres o cuatro elementos que aparecen juntos en campos y listas de parámetros. Su prueba es borrar uno de los valores y preguntar si los demás todavía tienen sentido por sí solos. Si no, quieren ser un objeto. Una [Lista de parámetros larga](../lista-de-parámetros-larga/) es el otro disparador común. Agrupar la mitad de los parámetros en un objeto suele ser la forma más barata de acortar una lista sin cambiar lo que hace la función.

La refactorización rinde dos veces. El primer beneficio es mecánico: menos argumentos, campos con nombre, se acabaron los errores de orden. El segundo es de diseño: en cuanto existe `DateRange`, funciones como «¿este rango contiene esa fecha?» y «¿cuántas noches son?» se mueven a él, y los llamadores vuelven a simplificarse. Fowler señala que este segundo paso es donde está el valor real. Un objeto parámetro que solo empaqueta campos es un comienzo; uno que reúne el comportamiento alrededor de esos campos cambia cómo se organiza el código.

## Mecánica

Estos son los pasos de la segunda edición de *Refactoring*, adaptados a TypeScript. Ejecuta las pruebas después de cada uno.

1. **Crea una estructura adecuada si todavía no existe.** Prefiere una clase, o al menos una interfaz de solo lectura, para tener después un lugar para el comportamiento. Hazla inmutable: un [Objeto de valor](../objeto-de-valor/) se compara por contenido y se puede compartir con seguridad entre llamadores.
2. **Ejecuta las pruebas.** Nada usa todavía el tipo nuevo, así que esto solo verifica que compile.
3. **Añade un parámetro del tipo nuevo** a la función usando [Cambiar declaración de función](../cambiar-declaración-de-función/). Por ahora conserva los parámetros antiguos. Si la función tiene muchos llamadores, usa la forma de migración: crea una función nueva con la firma nueva y haz que la antigua delegue en ella.
4. **Ejecuta las pruebas.**
5. **Actualiza cada llamador para que pase una instancia de la estructura nueva.** Hazlo un llamador a la vez, ejecutando las pruebas después de cada uno.
6. **Reemplaza cada uso de un parámetro original dentro del cuerpo con el elemento correspondiente del objeto nuevo.** Después quita el parámetro original. Prueba después de cada eliminación.
7. **Busca comportamiento que mover.** Cualquier lógica de la función, o de sus llamadores, que trabaje solo sobre los valores agrupados es candidata para [Mover función](../mover-función/) a la clase nueva. Este es el paso que convierte una bolsa de campos en un concepto.

En TypeScript, el paso 3 es más fácil que en muchos lenguajes: puedes añadir un parámetro opcional, migrar los llamadores y después hacerlo obligatorio. Con un editor que admita la refactorización «Convert parameters to destructured object» (Visual Studio Code la ofrece para TypeScript), los pasos 3 a 6 se pueden automatizar en parte, aunque la herramienta produce un tipo de objeto anónimo en lugar de una clase con nombre. Todavía tienes que ponerle nombre.

## Ejemplo

Un sistema pequeño de hotel contesta tres preguntas sobre las reservas: qué reservas caen en un periodo, si una habitación está libre y cuántos ingresos generó un periodo. Cada función recibe el periodo como dos fechas separadas.

```typescript
interface Booking {
  id: string;
  roomId: string;
  checkIn: Date;
  checkOut: Date;
  nightlyRateCents: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export function bookingsBetween(bookings: readonly Booking[], from: Date, to: Date): Booking[] {
  return bookings.filter((b) => b.checkIn < to && b.checkOut > from);
}

export function isRoomFree(bookings: readonly Booking[], roomId: string, from: Date, to: Date): boolean {
  return !bookings.some((b) => b.roomId === roomId && b.checkIn < to && b.checkOut > from);
}

export function revenueBetween(bookings: readonly Booking[], from: Date, to: Date): number {
  let total = 0;
  for (const b of bookingsBetween(bookings, from, to)) {
    const start = Math.max(b.checkIn.getTime(), from.getTime());
    const end = Math.min(b.checkOut.getTime(), to.getTime());
    total += Math.round((end - start) / DAY_MS) * b.nightlyRateCents;
  }
  return total;
}

// Somewhere in a controller: the arguments are in the wrong order, and it compiles.
const free = isRoomFree(allBookings, "R-204", requestedCheckOut, requestedCheckIn);
```

La prueba de solapamiento `checkIn < to && checkOut > from` aparece dos veces, la lógica de recorte vive solo dentro de `revenueBetween`, y nada impide que un llamador pase el fin antes del inicio.

**Paso 1: crea la estructura.** Hazla una clase pequeña e inmutable, e impón la única regla de la que dependía cada llamador sin enunciarla.

```typescript
export class DateRange {
  constructor(
    readonly start: Date,
    readonly end: Date,
  ) {
    if (end.getTime() <= start.getTime()) {
      throw new RangeError(`DateRange end (${end.toISOString()}) must be after start (${start.toISOString()})`);
    }
  }
}
```

**Pasos 3 a 6: cambia las firmas.** Añade un parámetro `DateRange`, migra los llamadores y después quita `from` y `to`. Con pocos llamadores, lo puedes hacer en un movimiento por función.

```typescript
export function bookingsBetween(bookings: readonly Booking[], period: DateRange): Booking[] {
  return bookings.filter((b) => b.checkIn < period.end && b.checkOut > period.start);
}
```

**Paso 7: mueve comportamiento a la clase nueva.** La prueba de solapamiento y el cálculo de recorte operan solo sobre rangos. Pertenecen a `DateRange`, y la estancia propia de una reserva también es un rango.

```typescript
export class DateRange {
  constructor(
    readonly start: Date,
    readonly end: Date,
  ) {
    if (end.getTime() <= start.getTime()) {
      throw new RangeError(`DateRange end (${end.toISOString()}) must be after start (${start.toISOString()})`);
    }
  }

  overlaps(other: DateRange): boolean {
    return this.start < other.end && this.end > other.start;
  }

  intersection(other: DateRange): DateRange | undefined {
    if (!this.overlaps(other)) return undefined;
    const start = new Date(Math.max(this.start.getTime(), other.start.getTime()));
    const end = new Date(Math.min(this.end.getTime(), other.end.getTime()));
    return new DateRange(start, end);
  }

  get nights(): number {
    return Math.round((this.end.getTime() - this.start.getTime()) / DAY_MS);
  }
}

interface Booking {
  id: string;
  roomId: string;
  stay: DateRange;
  nightlyRateCents: number;
}

export function bookingsBetween(bookings: readonly Booking[], period: DateRange): Booking[] {
  return bookings.filter((b) => b.stay.overlaps(period));
}

export function isRoomFree(bookings: readonly Booking[], roomId: string, period: DateRange): boolean {
  return !bookings.some((b) => b.roomId === roomId && b.stay.overlaps(period));
}

export function revenueBetween(bookings: readonly Booking[], period: DateRange): number {
  return bookings.reduce((total, b) => {
    const billed = b.stay.intersection(period);
    return billed ? total + billed.nights * b.nightlyRateCents : total;
  }, 0);
}
```

El uso ahora se lee en términos del dominio, y el bug de argumentos intercambiados se convierte en un `RangeError` en la frontera en lugar de una respuesta equivocada en silencio:

```typescript
const requested = new DateRange(new Date("2026-07-03"), new Date("2026-07-06"));

if (isRoomFree(allBookings, "R-204", requested)) {
  console.log(`Room R-204 is free for ${requested.nights} nights`);
}

const julyRevenue = revenueBetween(
  allBookings,
  new DateRange(new Date("2026-07-01"), new Date("2026-08-01")),
);
```

Cambiar `Booking` para que guarde un `stay: DateRange` en lugar de dos fechas fue un paso separado (una aplicación de [Reemplazar primitivo con objeto](../reemplazar-primitivo-con-objeto/) a nivel de campo). No tienes que hacerlo al mismo tiempo, pero en cuanto existe el objeto parámetro, el mismo grupo en tus estructuras de datos suele ser lo siguiente que notas.

Fíjate en lo que ahora es posible. `DateRange` se puede probar de forma unitaria por sí solo, con casos límite como reservas consecutivas (salida el mismo día que la siguiente llegada) que antes estaban repartidos en tres funciones. Una regla futura, como «los rangos están en la zona horaria local del hotel», tiene un solo lugar donde vivir.

## Cuándo usarlo

- **Cuando los mismos dos a cuatro parámetros aparecen juntos en varias funciones.** Los rangos (`start`, `end`), las coordenadas (`latitude`, `longitude`), el dinero (`amount`, `currency`) y la paginación (`offset`, `limit`) son casos clásicos.
- **Cuando los llamadores pueden intercambiar parámetros adyacentes del mismo tipo.** Un objeto con nombre quita el orden como fuente de bugs, y un constructor puede validar la relación entre los valores.
- **Cuando la misma regla sobre el grupo está escrita en varios lugares.** Las verificaciones de solapamiento, los cálculos de distancia o las conversiones de moneda repetidas en varias funciones quieren un solo hogar.
- **Cuando estás acortando una [Lista de parámetros larga](../lista-de-parámetros-larga/)** y algunos de los parámetros forman un grupo natural. Agrupa esos; deja los que no tienen relación como argumentos simples.
- **Como primer paso hacia un modelo más rico.** Un objeto parámetro suele ser como un concepto del dominio que faltaba (un `Stay`, un `Money`, un `Coordinate`) recibe nombre por primera vez.

## Cuándo no usarlo

- **Cuando el llamador ya tiene un objeto que contiene los valores.** Si estás sacando `order.customerId` y `order.region` de un `order` solo para pasarlos, usa [Preservar el objeto completo](../preservar-el-objeto-completo/) y pasa el pedido en lugar de inventar un tipo nuevo.
- **Cuando los parámetros no tienen relación.** Envolver `userId`, `retryCount` y `locale` en un objeto `ProcessArgs` esconde una lista larga sin hacerla coherente. Si no le puedes dar al objeto un nombre del dominio, probablemente no es un concepto. Considera mejor dividir la función.
- **Cuando el agrupamiento es solo una comodidad para una llamada.** Una sola función con tres parámetros que nunca aparecen juntos en otro sitio no necesita un tipo nuevo.
- **Cuando lo que de verdad quieres son argumentos con nombre para configuración.** Un objeto de opciones en línea (`{ timeoutMs, retries }`) con valores predeterminados es un modismo razonable de TypeScript para ajustes opcionales. Esa es una convención de llamada, no esta refactorización: no intenta capturar un concepto del dominio ni atraer comportamiento.
- **En un camino caliente donde la asignación de memoria importa de forma medible.** Crear un objeto pequeño por llamada casi siempre es barato en los motores de JavaScript modernos, pero en un bucle numérico ajustado que procesa millones de puntos, mide antes de envolver las coordenadas en objetos.
- **En una API pública estable que no puedes cambiar.** Usa la forma de migración de Cambiar declaración de función, conserva la firma antigua como envoltorio obsoleto, o deja la API en paz e introduce el objeto solo internamente.

## Patrones relacionados

- [Preservar el objeto completo](../preservar-el-objeto-completo/): la refactorización hermana para cuando el grupo ya existe como objeto; pasa ese objeto en lugar de construir uno nuevo.
- [Grupos de datos](../grupos-de-datos/): el olor de código que esta refactorización trata más directamente.
- [Lista de parámetros larga](../lista-de-parámetros-larga/): un síntoma frecuente que un objeto parámetro acorta.
- [Cambiar declaración de función](../cambiar-declaración-de-función/): el paso mecánico que se usa para cambiar los parámetros por el objeto nuevo.
- [Reemplazar primitivo con objeto](../reemplazar-primitivo-con-objeto/): la misma idea aplicada a un solo valor o a un campo en lugar de a un grupo de parámetros.
- [Objeto de valor](../objeto-de-valor/): el diseño en el que suele convertirse un buen objeto parámetro: inmutable, comparado por contenido y con sus propias reglas.
- [Combinar funciones en clase](../combinar-funciones-en-clase/): cuando las funciones que comparten un objeto parámetro forman una familia, muévelas a una clase construida alrededor de él.
- [Extraer clase](../extraer-clase/): la contraparte a nivel de campos, que se usa cuando el mismo grupo vive dentro de una clase en lugar de en listas de parámetros.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. El capítulo 6 cubre Introduce Parameter Object, con su mecánica y un ejemplo de un rango de temperaturas. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Introduce Parameter Object», catálogo de Refactoring, refactoring.com. <https://refactoring.com/catalog/introduceParameterObject.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1.ª edición (con Kent Beck, John Brant, William Opdyke y Don Roberts), Addison-Wesley, 1999. La entrada original, con ejemplos en Java.
- Martin Fowler, «DataClump», martinfowler.com. El olor que más a menudo lleva a esta refactorización. <https://martinfowler.com/bliki/DataClump.html>
- Martin Fowler, «ValueObject», martinfowler.com. En lo que tiende a convertirse un objeto parámetro. <https://martinfowler.com/bliki/ValueObject.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. La discusión de los objetos de valor y de hacer explícitos los conceptos implícitos.
- Joshua Bloch, *Effective Java*, 3.ª edición, Addison-Wesley, 2018. El ítem 51, «Design method signatures carefully», recomienda clases auxiliares para acortar las listas de parámetros largas.
- Wikipedia, «Data clump». <https://en.wikipedia.org/wiki/Data_clump>
