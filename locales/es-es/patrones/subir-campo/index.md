---
title: Subir campo
slug: subir-campo
category: refactorings
kind: refactoring
summary: Mueve a su superclase compartida un campo que dos o más subclases declaran cada una con el mismo propósito, y decláralo ahí una sola vez.
aliases:
  - Pull Up Field
tags:
  - refactoring
  - inheritance
  - duplication
  - object-oriented
related:
  - bajar-campo
  - subir-método
  - subir-cuerpo-del-constructor
  - extraer-superclase
  - código-duplicado
  - renombrar-campo
  - grupos-de-datos
---
# Subir campo

## Resumen

Subir campo toma un [campo](https://en.wikipedia.org/wiki/Field_(computer_science)) que varias subclases declaran por separado, a menudo con nombres distintos, y lo mueve a la superclase para que se declare una sola vez. Quita declaraciones de datos duplicadas, y normalmente es el primer paso que hace posible [Subir método](../subir-método/), porque un método no se puede mover a una superclase que no tiene los datos que lee.

## Motivación

Las subclases a menudo se desarrollan de forma independiente, o una superclase se introduce tarde con [Extraer superclase](../extraer-superclase/), mucho después de que existen sus hijas. De cualquier forma, terminas con clases hermanas que guardan la misma pieza de información en sus propias declaraciones: `durationMinutes` en una, `lengthMins` en otra, `duration` en una tercera. Después a cada subclase le crece su propio código para validar, formatear y calcular con ese valor.

Fowler describe el análisis como fijarse en cómo se usan los campos. Si se usan de formas parecidas, probablemente son el mismo concepto, y los puedes subir. Hacerlo tiene dos beneficios:

- **Quita declaraciones duplicadas.** Los datos duplicados son menos peligrosos que la lógica duplicada, pero aun así permiten que las subclases discrepen, por ejemplo que una guarde minutos y otra segundos, o que una haga opcional el campo y otra no.
- **Habilita mover el comportamiento.** En cuanto el campo vive en la superclase, los métodos de las subclases que lo usan pasan a ser candidatos para [Subir método](../subir-método/). Esta es la ganancia más grande. Subir campo rara vez se hace por sí mismo.

El trabajo interesante está en la primera parte: decidir que dos campos con nombres distintos son la misma cosa. Los nombres mienten, y los tipos solos no bastan. Dos campos `number` llamados `limit` pueden ser un límite de crédito en una clase y un límite de tasa en otra. Lee el código que los usa. Revisa unidades, rangos, valores predeterminados, si admiten nulos y quién los asigna. Si los usos coinciden, usa [Renombrar campo](../renombrar-campo/) para darles el mismo nombre, y entonces subirlos es mecánico.

En TypeScript hay una complicación extra. Los campos se pueden declarar de varias formas: como un campo de clase con o sin inicializador, como una propiedad de parámetro del constructor (`constructor(readonly id: string)`), o con `declare` para decir «esto existe pero no emitas nada». Bajo la semántica moderna de `useDefineForClassFields`, que es la predeterminada cuando apuntas a ES2022 o posterior, una declaración de campo en una subclase no es solo una anotación de tipo. Define una propiedad nueva en la instancia después de que se ejecuta el constructor de la superclase. Eso significa que una declaración sobrante en una subclase puede reiniciar en silencio a `undefined` el valor que subiste. La mecánica siguiente lo tiene en cuenta.

## Mecánica

1. **Inspecciona cada uso de los campos candidatos** para asegurarte de que se usan de la misma forma: mismo significado, mismas unidades, mismo ciclo de vida. Si no, detente; esto no es un solo campo.
2. **Si los campos tienen nombres distintos, usa [Renombrar campo](../renombrar-campo/)** para que compartan el nombre que quieres en la superclase. Ejecuta las pruebas.
3. **Si los campos tienen tipos distintos o distinta opcionalidad, reconcílialos.** Elige el tipo que sea correcto para todas las subclases. Endurece el más laxo solo si sus llamadores ya respetan el contrato más estricto.
4. **Crea el campo en la superclase.** Hazlo `protected` si las subclases lo usan directamente pero el código de fuera no debería, o `public readonly` si es parte de la forma pública. Un campo `private` en la superclase es invisible para las subclases, así que aquí rara vez es lo correcto.
5. **Decide dónde se inicializa el campo.** Si cada subclase lo asigna en su constructor, el movimiento correcto más simple es aceptarlo como parámetro del constructor de la superclase y pasarlo mediante `super(...)`. Eso lleva de forma natural a [Subir cuerpo del constructor](../subir-cuerpo-del-constructor/).
6. **Borra los campos de las subclases.** Borra la declaración por completo; no dejes atrás un `fieldName: Type;` a secas. TypeScript señala el error 2612 («Property will overwrite the base property») cuando `useDefineForClassFields` está activado y una subclase vuelve a declarar un campo de la base sin inicializador, lo que detecta la mayoría de los sobrantes.
7. **Ejecuta las pruebas.**

## Ejemplo

Un sistema de citas de una clínica tiene citas presenciales y por vídeo. Las dos subclases registran la duración de la cita y al profesional clínico, pero las escribieron personas distintas.

```typescript
abstract class Appointment {
  constructor(
    readonly id: string,
    readonly patientId: string,
    readonly startsAt: Date,
  ) {}
}

class InPersonAppointment extends Appointment {
  readonly durationMinutes: number;
  readonly clinicianId: string;
  readonly roomCode: string;

  constructor(id: string, patientId: string, startsAt: Date, durationMinutes: number, clinicianId: string, roomCode: string) {
    super(id, patientId, startsAt);
    this.durationMinutes = durationMinutes;
    this.clinicianId = clinicianId;
    this.roomCode = roomCode;
  }

  endsAt(): Date {
    return new Date(this.startsAt.getTime() + this.durationMinutes * 60_000);
  }
}

class VideoAppointment extends Appointment {
  readonly lengthMins: number;
  readonly providerId: string;
  readonly meetingUrl: string;

  constructor(id: string, patientId: string, startsAt: Date, lengthMins: number, providerId: string, meetingUrl: string) {
    super(id, patientId, startsAt);
    this.lengthMins = lengthMins;
    this.providerId = providerId;
    this.meetingUrl = meetingUrl;
  }

  finishTime(): Date {
    return new Date(this.startsAt.getTime() + this.lengthMins * 60_000);
  }
}
```

Al leer los usos, `durationMinutes` y `lengthMins` son los dos minutos, los dos obligatorios, y los dos se asignan una vez al reservar. `clinicianId` y `providerId` guardan los dos un ID de la misma tabla de personal; el equipo de citas confirma que «provider» era solo otra palabra para el mismo rol. `roomCode` y `meetingUrl` de verdad son distintos y se quedan donde están.

**Paso 1: renombra.** Usa la refactorización de renombrar de tu editor para cambiar `lengthMins` a `durationMinutes` y `providerId` a `clinicianId` en `VideoAppointment`, actualizando a cada llamador. Ejecuta las pruebas.

**Paso 2: añade los campos a la superclase e inicialízalos mediante `super`.**

```typescript
abstract class Appointment {
  constructor(
    readonly id: string,
    readonly patientId: string,
    readonly startsAt: Date,
    readonly durationMinutes: number,
    readonly clinicianId: string,
  ) {}
}
```

**Paso 3: borra las declaraciones de las subclases y pasa los valores hacia arriba.**

```typescript
class InPersonAppointment extends Appointment {
  constructor(
    id: string,
    patientId: string,
    startsAt: Date,
    durationMinutes: number,
    clinicianId: string,
    readonly roomCode: string,
  ) {
    super(id, patientId, startsAt, durationMinutes, clinicianId);
  }

  endsAt(): Date {
    return new Date(this.startsAt.getTime() + this.durationMinutes * 60_000);
  }
}

class VideoAppointment extends Appointment {
  constructor(
    id: string,
    patientId: string,
    startsAt: Date,
    durationMinutes: number,
    clinicianId: string,
    readonly meetingUrl: string,
  ) {
    super(id, patientId, startsAt, durationMinutes, clinicianId);
  }

  finishTime(): Date {
    return new Date(this.startsAt.getTime() + this.durationMinutes * 60_000);
  }
}
```

Si hubieras dejado `readonly durationMinutes: number;` en una subclase después de añadirlo a la superclase, la semántica de campos de clase de ES2022 definiría una propiedad propia nueva en la instancia después de que devuelve `super()`, con valor `undefined`, y `endsAt()` devolvería una fecha inválida. El compilador de TypeScript señala este caso, lo que es una buena razón para mantener activados `useDefineForClassFields` y el modo estricto.

**Paso 4: la ganancia.** Con el campo en la superclase, `endsAt` y `finishTime` son visiblemente el mismo método. Renombra uno para que coincida con el otro y aplica [Subir método](../subir-método/):

```typescript
abstract class Appointment {
  constructor(
    readonly id: string,
    readonly patientId: string,
    readonly startsAt: Date,
    readonly durationMinutes: number,
    readonly clinicianId: string,
  ) {}

  endsAt(): Date {
    return new Date(this.startsAt.getTime() + this.durationMinutes * 60_000);
  }

  overlaps(other: Appointment): boolean {
    return this.clinicianId === other.clinicianId &&
      this.startsAt < other.endsAt() &&
      other.startsAt < this.endsAt();
  }
}

// Usage: double-booking check across both kinds of appointment
const booked: Appointment[] = [
  new InPersonAppointment("a1", "p9", new Date("2026-05-04T09:00:00Z"), 30, "dr-lee", "B-12"),
  new VideoAppointment("a2", "p3", new Date("2026-05-04T09:15:00Z"), 20, "dr-lee", "https://video.example.com/r/77"),
];
const [first, second] = booked;
console.log(first.overlaps(second)); // true
```

El método `overlaps` es nuevo. Antes no se podía escribir de forma sensata, porque la superclase no tenía forma de pedirle a ninguno de los dos tipos de cita su profesional clínico ni su duración. Ese es el patrón habitual: Subir campo parece limpieza doméstica, y su valor aparece en el comportamiento que desbloquea.

## Cuándo usarlo

- **Cuando subclases hermanas declaran campos con el mismo significado.** Mismo concepto, mismas unidades, mismo ciclo de vida, posiblemente nombres distintos.
- **Como preparación para [Subir método](../subir-método/).** Un método que lee un campo de una subclase no puede subir hasta que suba el campo.
- **Después de [Extraer superclase](../extraer-superclase/).** La superclase nueva empieza vacía; subir los campos compartidos es como obtiene su estado.
- **Cuando las subclases se están alejando en un concepto compartido.** Si una subclase hace opcional un campo y otra no, o una usa segundos y otra minutos, subirlo obliga a tomar una sola decisión.
- **Cuando el código fuera de la jerarquía necesita el valor de forma polimórfica.** Si los llamadores escriben `if (a instanceof VideoAppointment) a.lengthMins else a.durationMinutes`, el campo pertenece al padre.

## Cuándo no usarlo

- **Cuando los campos solo comparten un nombre o un tipo.** Dos cadenas `status` con distintos valores permitidos son campos distintos. Subirlas crea un solo campo con un significado incoherente. Revisa los usos, no las declaraciones.
- **Cuando solo algunas subclases tienen el campo.** Ponerlo en la superclase obliga a cada subclase a cargar un valor que no significa nada para ella, normalmente como `null` o un valor de relleno. Eso es un [Campo temporal](../campo-temporal/) o un [Legado rechazado](../legado-rechazado/) en ciernes. Introduce una superclase intermedia para las subclases que lo comparten, o deja la duplicación.
- **Cuando la superclase es una clase compartida de un framework o una biblioteca.** No es tuya, y añadirle estado afecta a todos sus demás usuarios. Añade una clase intermedia propia.
- **Cuando las subclases necesitan invariantes distintos sobre el valor.** Si las citas presenciales tienen que durar de 15 a 120 minutos y las de vídeo de 5 a 60, un solo campo sigue estando bien, pero cada subclase tiene que conservar su propia validación. No subas la validación junto con el campo a menos que las reglas sean las mismas.
- **Cuando varios campos siempre viajan juntos.** Si estás a punto de subir por separado un inicio, un fin y una zona horaria, considera si son un olor de [Grupos de datos](../grupos-de-datos/) que primero merece su propio objeto de valor.

## Refactorización inversa

[Bajar campo](../bajar-campo/) mueve un campo de la superclase a las subclases que de verdad lo usan. Recurre a ella cuando un campo que subiste resulta importar solo para algunas subclases.

## Patrones relacionados

- [Bajar campo](../bajar-campo/): la inversa; baja el estado cuando solo algunas subclases lo necesitan.
- [Subir método](../subir-método/): la contraparte de comportamiento, y normalmente la razón por la que subiste el campo en primer lugar.
- [Subir cuerpo del constructor](../subir-cuerpo-del-constructor/): donde termina la inicialización del campo en cuanto el campo está en la superclase.
- [Extraer superclase](../extraer-superclase/): crea la superclase a la que se suben los campos.
- [Renombrar campo](../renombrar-campo/): el paso preparatorio que convierte en uno dos campos con nombres distintos.
- [Código duplicado](../código-duplicado/): las declaraciones de campos duplicadas son una forma leve de él, e invitan a la lógica duplicada.
- [Grupos de datos](../grupos-de-datos/): cuando varios campos se mueven juntos, quizá quieran ser un objeto propio.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. Capítulo 12, «Dealing with Inheritance». <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Pull Up Field», catálogo de Refactoring, refactoring.com. <https://refactoring.com/catalog/pullUpField.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1.ª edición (con Kent Beck, John Brant, William Opdyke y Don Roberts), Addison-Wesley, 1999. La entrada original de Pull Up Field.
- William F. Opdyke, *Refactoring Object-Oriented Frameworks*, tesis doctoral, University of Illinois at Urbana-Champaign, 1992. Un análisis temprano de cómo mover variables entre clases de una jerarquía preservando el comportamiento.
- Documentación de TypeScript, opción del compilador «useDefineForClassFields». <https://www.typescriptlang.org/tsconfig/#useDefineForClassFields>
- Manual de TypeScript, «Classes», que cubre los campos, las propiedades de parámetro y la visibilidad de los miembros. <https://www.typescriptlang.org/docs/handbook/2/classes.html>
- MDN Web Docs, «Public class fields». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Classes/Public_class_fields>
- Wikipedia, «Inheritance (object-oriented programming)». <https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming)>
