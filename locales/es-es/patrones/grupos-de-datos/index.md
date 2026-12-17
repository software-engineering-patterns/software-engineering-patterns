---
title: Grupos de datos
slug: grupos-de-datos
category: code-smells
kind: code-smell
summary: Los mismos pocos datos siguen viajando juntos por campos y listas de parámetros sin que nunca se conviertan en un objeto propio.
aliases:
  - Data Clumps
tags:
  - refactoring
  - parameters
  - domain-modeling
  - abstraction
related:
  - lista-de-parámetros-larga
  - obsesión-por-los-primitivos
  - introducir-objeto-parámetro
  - extraer-clase
  - preservar-el-objeto-completo
  - objeto-de-valor
  - clase-de-datos
  - envidia-de-funcionalidad
---
# Grupos de datos

## Resumen

Los grupos de datos son conjuntos de valores que siguen apareciendo juntos: los mismos tres o cuatro campos en varias clases, el mismo puñado de parámetros en muchas firmas de funciones. Una hora de inicio, una hora de fin y una zona horaria. Una calle, una ciudad, un código postal y un país. Un importe y una moneda. Es claro que van juntos, y aun así el código nunca lo dice, así que cada función tiene que aceptarlos, validarlos y pasarlos por separado. La cura es darle al grupo un nombre y un tipo, y después dejar que el comportamiento se reúna a su alrededor.

## Síntomas

- El mismo grupo de parámetros aparece, en el mismo orden o casi, en muchas firmas de funciones: `(startsAt, endsAt, timeZone)` en el calendario, en el servicio de reservas, en el verificador de conflictos y en el programador de recordatorios.
- Varias clases declaran el mismo conjunto de campos con prefijos que coinciden: `billingStreet`, `billingCity`, `billingPostalCode` junto a `shippingStreet`, `shippingCity`, `shippingPostalCode`.
- Las tablas de la base de datos, las cargas útiles de las API y los modelos de los formularios repiten los mismos grupos de columnas.
- La validación del grupo (el fin después del inicio, el código postal válido para el país) se repite dondequiera que se recibe el grupo, o falta en algunos de esos lugares.
- Los llamadores a veces pasan los valores en el orden equivocado y el compilador no puede ayudar, porque todos comparten un tipo.
- Funciones auxiliares pequeñas reciben el grupo y calculan algo a partir de él (duración, dirección con formato), dispersas entre módulos.

Fowler y Beck ofrecen una prueba nítida: borra uno de los valores. Si los demás ya no tienen sentido por sí solos, forman un grupo y quieren ser un objeto. Una hora de inicio sin su hora de fin es media idea; un código postal sin su país es ambiguo.

## Por qué perjudica

Un grupo de datos es un concepto que falta. El dominio tiene un «intervalo de tiempo» o una «dirección», pero el código solo tiene valores sueltos, así que todo lo que esa idea debería poseer termina en otro sitio.

- **Las firmas se hacen largas y frágiles.** Cada función que toca el concepto recibe tres o cuatro parámetros en lugar de uno. Eso por sí solo causa el olor de la [Lista de parámetros larga](../lista-de-parámetros-larga/), y añadir un quinto integrante (una zona horaria añadida después, por ejemplo) significa editar cada firma de la cadena.
- **Las reglas se duplican o se olvidan.** «El fin debe ser después del inicio» se debería verificar una vez, cuando se crea un intervalo. Con valores sueltos, cada receptor o lo vuelve a verificar o confía en que alguien más arriba lo hizo. Las dos cosas son malas: la primera duplica código, la segunda deja entrar datos inválidos por la única ruta que lo olvidó.
- **Los argumentos confundidos compilan.** Dos parámetros `Date`, o dos parámetros `string`, se pueden intercambiar sin ningún error de tipos. Intercambiar el inicio y el fin produce duraciones negativas y verificaciones de solapamiento invertidas que solo aparecen en los casos límite.
- **El comportamiento no tiene hogar.** La duración, el solapamiento, la contención y el formato son operaciones naturales de un intervalo de tiempo. Sin un tipo donde ponerlas, se convierten en funciones libres en módulos de utilidades, a menudo escritas dos veces.
- **Esconde el lenguaje del dominio.** La gente del equipo dice «intervalo». El código dice `startsAt, endsAt, timeZone`. El desajuste hace el código más difícil de leer y de discutir.

## Causas

- **Crecimiento incremental.** Una función empieza con `startsAt` y `endsAt`. Después alguien añade `timeZone` para corregir un bug. Cada paso fue pequeño, y nadie se detuvo a notar que el trío se había convertido en un concepto.
- **Reflejar las formas del almacenamiento o del transporte.** Las filas de la base de datos y las cargas útiles JSON son planas, así que el código que las lee se queda plano, y lo plano se propaga hacia dentro.
- **Copiar y pegar firmas.** Una función nueva se escribe copiando una vecina, y hereda su lista de parámetros.
- **Reticencia a crear tipos pequeños.** Algunos equipos ven una clase de dos campos como ceremonia. En TypeScript, un tipo de objeto en línea parece barato pero rara vez recibe un nombre o comportamiento, así que no arregla el problema.
- **[Obsesión por los primitivos](../obsesión-por-los-primitivos/).** La costumbre de usar tipos integrados para los conceptos del dominio tiende a dejar los conceptos de varios valores como grupos de primitivos.

## Ejemplo

Un sistema de reservas de salas de reuniones pasa la hora de inicio, la hora de fin y la zona horaria por cada capa.

```typescript
interface Booking {
  roomId: string;
  organizerEmail: string;
  startsAt: Date;
  endsAt: Date;
  timeZone: string;
}

function durationMinutes(startsAt: Date, endsAt: Date): number {
  return (endsAt.getTime() - startsAt.getTime()) / 60_000;
}

function overlaps(aStart: Date, aEnd: Date, bStart: Date, bEnd: Date): boolean {
  return aStart < bEnd && bStart < aEnd;
}

function formatSlot(startsAt: Date, endsAt: Date, timeZone: string): string {
  const fmt = new Intl.DateTimeFormat("en-US", { timeZone, dateStyle: "medium", timeStyle: "short" });
  return `${fmt.format(startsAt)} to ${fmt.format(endsAt)}`;
}

class BookingService {
  constructor(private readonly bookings: Booking[] = []) {}

  book(roomId: string, organizerEmail: string, startsAt: Date, endsAt: Date, timeZone: string): Booking {
    if (endsAt <= startsAt) throw new Error("Booking must end after it starts");
    if (durationMinutes(startsAt, endsAt) > 240) throw new Error("Bookings are limited to 4 hours");
    const clash = this.bookings.find(
      (b) => b.roomId === roomId && overlaps(b.startsAt, b.endsAt, startsAt, endsAt),
    );
    if (clash) throw new Error(`Room is taken ${formatSlot(clash.startsAt, clash.endsAt, clash.timeZone)}`);
    const booking = { roomId, organizerEmail, startsAt, endsAt, timeZone };
    this.bookings.push(booking);
    return booking;
  }
}

// A call site where the order of arguments is easy to get wrong.
const service = new BookingService();
service.book("room-4b", "dana@example.com", new Date("2026-03-02T15:00:00Z"), new Date("2026-03-02T16:00:00Z"), "America/Chicago");
```

Aplica la prueba de borrar a `startsAt`, `endsAt` y `timeZone`: ninguno significa mucho sin los otros. La verificación de «fin después del inicio» vive solo en `book`, así que una ruta de reprogramación añadida el próximo trimestre se tiene que acordar de repetirla. Y `overlaps` recibe cuatro fechas seguidas, una firma que prácticamente invita a intercambiar un argumento.

La refactorización empieza con [Introducir objeto parámetro](../introducir-objeto-parámetro/) (o [Extraer clase](../extraer-clase/) para los campos de `Booking`), y crea un `TimeSlot`. Después viene el paso que paga todo el ejercicio: mover al tipo nuevo el comportamiento que usa el grupo.

```typescript
export class TimeSlot {
  private constructor(
    readonly startsAt: Date,
    readonly endsAt: Date,
    readonly timeZone: string,
  ) {}

  static of(startsAt: Date, endsAt: Date, timeZone: string): TimeSlot {
    if (Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime())) throw new Error("Invalid date");
    if (endsAt <= startsAt) throw new Error("A time slot must end after it starts");
    // Throws a RangeError for an unknown IANA time zone name.
    new Intl.DateTimeFormat("en-US", { timeZone });
    return new TimeSlot(new Date(startsAt), new Date(endsAt), timeZone);
  }

  get durationMinutes(): number {
    return (this.endsAt.getTime() - this.startsAt.getTime()) / 60_000;
  }

  overlaps(other: TimeSlot): boolean {
    return this.startsAt < other.endsAt && other.startsAt < this.endsAt;
  }

  format(): string {
    const fmt = new Intl.DateTimeFormat("en-US", {
      timeZone: this.timeZone,
      dateStyle: "medium",
      timeStyle: "short",
    });
    return `${fmt.format(this.startsAt)} to ${fmt.format(this.endsAt)}`;
  }
}

interface Booking {
  roomId: string;
  organizerEmail: string;
  slot: TimeSlot;
}

class BookingService {
  static readonly MAX_MINUTES = 240;

  constructor(private readonly bookings: Booking[] = []) {}

  book(roomId: string, organizerEmail: string, slot: TimeSlot): Booking {
    if (slot.durationMinutes > BookingService.MAX_MINUTES) throw new Error("Bookings are limited to 4 hours");
    const clash = this.bookings.find((b) => b.roomId === roomId && b.slot.overlaps(slot));
    if (clash) throw new Error(`Room is taken ${clash.slot.format()}`);
    const booking = { roomId, organizerEmail, slot };
    this.bookings.push(booking);
    return booking;
  }

  reschedule(booking: Booking, slot: TimeSlot): void {
    // Validity of the slot is already guaranteed by TimeSlot.of.
    booking.slot = slot;
  }
}

// Usage
const service = new BookingService();
const standUp = TimeSlot.of(new Date("2026-03-02T15:00:00Z"), new Date("2026-03-02T15:30:00Z"), "America/Chicago");
const booking = service.book("room-4b", "dana@example.com", standUp);
console.log(booking.slot.format(), booking.slot.durationMinutes); // "Mar 2, 2026, 9:00 AM to Mar 2, 2026, 9:30 AM" 30
```

El constructor es privado y `TimeSlot.of` valida, así que un intervalo inválido no puede existir en ningún lugar del sistema, y `reschedule` obtiene la verificación gratis. `overlaps` ahora recibe un solo argumento de un tipo con significado. La duración y el formato tienen un hogar que la gente va a encontrar. El intervalo copia de forma defensiva sus fechas porque los objetos `Date` de JavaScript son mutables; exponer campos `readonly` de un tipo mutable permitiría, de otro modo, que un llamador cambiara un intervalo después de validarlo.

Una advertencia: si te detienes después de introducir el objeto parámetro y nunca le mueves comportamiento, cambiaste un grupo de datos por una [Clase de datos](../clase-de-datos/). Eso sigue siendo un avance, porque las firmas son más cortas y el concepto tiene nombre, pero la mayor parte del valor viene del segundo paso.

## Refactorizaciones que ayudan

- [Introducir objeto parámetro](../introducir-objeto-parámetro/): reemplaza un grupo recurrente de parámetros con un solo objeto. Empieza con las firmas que aparecen con más frecuencia.
- [Extraer clase](../extraer-clase/): cuando el grupo es un conjunto de campos dentro de una clase, sácalos a su propia clase y guarda una referencia a ella.
- [Preservar el objeto completo](../preservar-el-objeto-completo/): una vez que el objeto existe, pásalo completo en lugar de volver a desempacarlo en sus partes en cada llamada.
- [Mover función](../mover-función/): mueve al tipo nuevo las funciones libres que operan sobre el grupo (duración, solapamiento, formato). Aquí es donde de verdad se cura el olor.
- [Reemplazar primitivo con objeto](../reemplazar-primitivo-con-objeto/): a menudo útil en la misma pasada, para integrantes individuales del grupo como la zona horaria.

## Cuándo usarlo

Estas son las situaciones en las que tolerar el olor es una elección razonable.

- Los valores aparecen juntos solo en uno o dos lugares, y el grupo no tiene comportamiento propio. Un par de coordenadas que se pasa a una sola llamada de dibujo no necesita una clase.
- Estás en una frontera del sistema que es plana por naturaleza: parámetros de SQL, columnas de un CSV o un esquema de una API externa que no controlas. Mantén la forma plana en el adaptador, y convierte a un tipo adecuado en cuanto los datos entren a tu dominio.
- La función es crítica para el rendimiento y se ejecuta en un bucle cerrado donde asignar objetos importa de forma medible, como el código numérico sobre arrays grandes. Perfila primero; esto rara vez es el verdadero cuello de botella.
- Los valores aparecen juntos solo por coincidencia. Si borrar uno deja a los demás con significado, no son un grupo, y juntarlos acoplaría ideas sin relación.

## Cuándo no usarlo

Estas son las situaciones en las que deberías corregir el olor en lugar de vivir con él.

- El mismo grupo aparece en tres o más firmas o clases.
- La validación del grupo está duplicada, o falta en algunas rutas.
- Un bug vino de intercambiar valores del mismo tipo.
- Sigues escribiendo funciones auxiliares que reciben todo el grupo como argumentos; esas funciones quieren ser métodos.
- Estás a punto de añadirle otro integrante al grupo, lo que significaría editar cada firma que lo carga.

## Patrones relacionados

- [Lista de parámetros larga](../lista-de-parámetros-larga/): los grupos de datos son una de sus causas más comunes. La lista de parámetros larga trata de la longitud de una firma; los grupos de datos tratan del mismo grupo que se repite en muchas firmas y clases.
- [Obsesión por los primitivos](../obsesión-por-los-primitivos/): el primo de un solo valor. La obsesión por los primitivos usa un primitivo donde corresponde un tipo de dominio; los grupos de datos usan varios valores donde corresponde un solo tipo de dominio. A menudo ocurren juntos.
- [Objeto de valor](../objeto-de-valor/): el destino habitual de un grupo: un tipo inmutable, validado y con igualdad por valor.
- [Clase de datos](../clase-de-datos/): lo que obtienes si empaquetas el grupo pero dejas su comportamiento fuera.
- [Envidia de funcionalidad](../envidia-de-funcionalidad/): las funciones auxiliares libres que operan sobre un grupo envidian una clase que todavía no existe.
- [Introducir objeto parámetro](../introducir-objeto-parámetro/), [Extraer clase](../extraer-clase/) y [Preservar el objeto completo](../preservar-el-objeto-completo/): las refactorizaciones que lo resuelven.

## Referencias y lecturas adicionales

- Martin Fowler, con contribuciones de Kent Beck, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018, capítulo 3, «Bad Smells in Code». <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «DataClump», martinfowler.com. <https://martinfowler.com/bliki/DataClump.html>
- Martin Fowler, «Introduce Parameter Object», catálogo de refactorizaciones. <https://refactoring.com/catalog/introduceParameterObject.html>
- Martin Fowler, «Preserve Whole Object», catálogo de refactorizaciones. <https://refactoring.com/catalog/preserveWholeObject.html>
- Martin Fowler, «ValueObject», martinfowler.com. <https://martinfowler.com/bliki/ValueObject.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. La fuente del bloque de construcción Value Object.
- William C. Wake, *Refactoring Workbook*, Addison-Wesley, 2003. <https://www.informit.com/store/refactoring-workbook-9780321109293>
- Wikipedia, «Data clump». <https://en.wikipedia.org/wiki/Data_clump>
