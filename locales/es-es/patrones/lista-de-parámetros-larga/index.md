---
title: Lista de parámetros larga
slug: lista-de-parámetros-larga
category: code-smells
kind: code-smell
summary: Una función que recibe tantos parámetros que los puntos de llamada son difíciles de leer, fáciles de equivocar y dolorosos de cambiar.
aliases:
  - Demasiados parámetros
  - Long Parameter List
  - Too Many Parameters
tags:
  - readability
  - refactoring
  - api-design
  - maintainability
related:
  - introducir-objeto-parámetro
  - preservar-el-objeto-completo
  - reemplazar-parámetro-con-consulta
  - eliminar-argumento-bandera
  - grupos-de-datos
  - argumento-bandera
  - obsesión-por-los-primitivos
  - combinar-funciones-en-clase
---
# Lista de parámetros larga

## Resumen

Una lista de parámetros larga es la firma de una función con tantos parámetros que no puedes leer una llamada y saber qué significa cada argumento. Los llamadores tienen que contar posiciones, los valores del mismo tipo son fáciles de intercambiar y cada opción nueva obliga a cambiar cada punto de llamada. En *Refactoring*, Fowler y Beck señalan que los primeros consejos de programación le decían a la gente que pasara todo como parámetros para evitar las [variables globales](https://en.wikipedia.org/wiki/Global_variable), lo que era correcto, pero las listas largas resultaron ser confusas a su manera. La cura suele ser encontrar los conceptos escondidos entre los parámetros y darles nombre.

## Síntomas

- Puntos de llamada con cinco o más argumentos posicionales, sobre todo rachas del mismo tipo: `schedule("p_19", "dr_4", start, end, "America/Chicago", "loc_2", false, true, 30, "")`.
- Literales booleanos y `null` en las listas de argumentos, cuyo significado solo puedes conocer por la firma.
- El mismo grupo de parámetros (`start`, `end`, `timeZone`) que aparece junto en varias firmas. Ese grupo es un caso de [Grupos de datos](../grupos-de-datos/).
- Parámetros que pasan intactos por varias capas, solo para que los use una función en lo profundo de la pila de llamadas («tramp data», datos vagabundos).
- Parámetros que la función podría calcular por sí misma a partir de otro argumento que ya recibe.
- Añadir una opción nueva significa editar una docena de puntos de llamada, la mayoría de los cuales pasan el valor predeterminado.
- Los linters se quejan, por ejemplo con la regla `max-params` de ESLint.

## Por qué perjudica

- **Los argumentos intercambiados compilan.** `bookAppointment(patientId, providerId, ...)` y `bookAppointment(providerId, patientId, ...)` son correctos en tipos cuando ambos ID son cadenas. El bug aparece en producción, citando a un paciente como si fuera un médico.
- **Los puntos de llamada son ilegibles.** `true, false, 30, null` no le dice nada a quien lee. Tiene que abrir la firma y contar.
- **El cambio se propaga hacia fuera.** Añadir, quitar o reordenar un parámetro toca a cada llamador. En una API publicada, esto es un cambio incompatible.
- **Conceptos escondidos.** Los parámetros que siempre viajan juntos representan un concepto (un intervalo de tiempo, un importe de dinero, una dirección) que no tiene nombre ni hogar. La validación y el comportamiento de ese concepto terminan dispersos.
- **Señal de una función que hace demasiado.** Una función que necesita diez entradas a menudo toma varias decisiones que pertenecen a otro sitio. Los indicadores en particular significan que la función hace cosas distintas según quién la llame.
- **Combinatoria de las pruebas.** Cada parámetro independiente multiplica los casos en los que tienes que pensar, y la mayoría de las combinaciones nunca se prueban.

La [aridad](https://en.wikipedia.org/wiki/Arity) a partir de la cual una lista pasa a ser «larga» es una cuestión de criterio. *Clean Code* de Robert C. Martin defiende de cero a dos parámetros como lo ideal y trata más de tres como algo que necesita una justificación especial; muchos equipos fijan un umbral de lint de cuatro o cinco. La cantidad importa menos que si quien lee puede entender una llamada sin buscar nada.

## Causas

- **Evitar los datos globales.** Pasar todo de forma explícita es una reacción sana ante los [Datos globales](../datos-globales/), llevada demasiado lejos.
- **Crecimiento incremental.** Cada requisito nuevo añade un parámetro opcional. Ningún cambio por separado parece malo.
- **Funciones extraídas.** Cuando aplicas [Extraer función](../extraer-función/) a una [Función larga](../función-larga/), cada variable local que lee el código extraído se convierte en un parámetro.
- **Desacoplamiento tomado al pie de la letra.** A una función se le dan campos individuales en lugar de un objeto, para evitar depender del tipo del objeto, aun cuando cada llamador tiene el objeto a la mano.
- **Tipos primitivos por todas partes.** Sin tipos pequeños como `TimeSlot` o `Money`, cada concepto se tiene que repartir en varios parámetros primitivos (ver [Obsesión por los primitivos](../obsesión-por-los-primitivos/)).
- **Interruptores de comportamiento.** Indicadores añadidos para reutilizar una función con varios propósitos un poco distintos.

## Ejemplo

El servicio de citas de una clínica tiene una función para reservar citas. Empezó con cuatro parámetros. Ahora tiene once.

```typescript
export async function bookAppointment(
  patientId: string,
  providerId: string,
  startsAt: Date,
  endsAt: Date,
  timeZone: string,
  locationId: string | null,
  isTelehealth: boolean,
  sendReminder: boolean,
  reminderMinutesBefore: number,
  notes: string,
  patientEmail: string,
): Promise<Appointment> {
  // ...
}

// A call site in the front-desk API handler.
await bookAppointment(
  body.patientId, body.providerId, new Date(body.start), new Date(body.end),
  clinic.timeZone, null, true, true, 30, "", patient.email,
);
```

Varios problemas distintos se esconden en esa firma:

- `startsAt`, `endsAt` y `timeZone` siempre viajan juntos, y cada función que los recibe vuelve a verificar que el inicio sea antes del fin. Son un solo concepto: un intervalo de tiempo.
- `locationId` e `isTelehealth` codifican una sola elección con una combinación ilegal: una visita presencial sin ubicación, o una visita de telemedicina con una.
- `sendReminder` y `reminderMinutesBefore` son otro par donde un valor no tiene sentido sin el otro.
- `patientEmail` se puede buscar a partir de `patientId`; pasarlo permite que los dos no coincidan.

Aquí está el resultado de aplicar [Introducir objeto parámetro](../introducir-objeto-parámetro/) para el intervalo, una unión discriminada para la modalidad de la visita (ver [Haz irrepresentables los estados ilegales](../haz-irrepresentables-los-estados-ilegales/)), una configuración de recordatorio opcional en lugar del par de indicadores, y [Reemplazar parámetro con consulta](../reemplazar-parámetro-con-consulta/) para el correo.

```typescript
export class TimeSlot {
  private constructor(
    readonly startsAt: Date,
    readonly endsAt: Date,
    readonly timeZone: string,
  ) {}

  static of(startsAt: Date, endsAt: Date, timeZone: string): TimeSlot {
    if (endsAt <= startsAt) throw new RangeError("Slot must end after it starts");
    return new TimeSlot(startsAt, endsAt, timeZone);
  }

  get durationMinutes(): number {
    return (this.endsAt.getTime() - this.startsAt.getTime()) / 60_000;
  }
}

export type VisitMode =
  | { kind: "in-person"; locationId: string }
  | { kind: "telehealth" };

export interface BookingRequest {
  patientId: string;
  providerId: string;
  slot: TimeSlot;
  mode: VisitMode;
  reminder?: { minutesBefore: number };
  notes?: string;
}

export async function bookAppointment(request: BookingRequest, deps: BookingDeps): Promise<Appointment> {
  const patient = await deps.patients.get(request.patientId);
  const appointment = await deps.appointments.create({ ...request, notes: request.notes ?? "" });
  if (request.reminder) {
    await deps.reminders.schedule(patient.email, request.slot.startsAt, request.reminder.minutesBefore);
  }
  return appointment;
}

// The call site now says what it means.
await bookAppointment(
  {
    patientId: body.patientId,
    providerId: body.providerId,
    slot: TimeSlot.of(new Date(body.start), new Date(body.end), clinic.timeZone),
    mode: { kind: "telehealth" },
    reminder: { minutesBefore: 30 },
  },
  deps,
);
```

Los campos con nombre hacen mucho menos probable intercambiar los ID, y las combinaciones imposibles desaparecieron. `TimeSlot` ahora es un [Objeto de valor](../objeto-de-valor/) con un hogar para su validación y para comportamientos como `durationMinutes`, y otras funciones que recibían los mismos tres valores ahora pueden recibir un `TimeSlot`. Para una protección todavía más fuerte contra los ID intercambiados, usa un [Tipo con marca](../tipo-con-marca/) para que `PatientId` y `ProviderId` sean tipos distintos.

El argumento `deps` merece un comentario. Las dependencias como los repositorios son un tipo de entrada distinto de los datos de la solicitud. Mantenerlas en un solo objeto, o en el constructor de una clase mediante [Inyección de dependencias](../inyección-de-dependencias/), las mantiene fuera de los parámetros de negocio. [Combinar funciones en clase](../combinar-funciones-en-clase/) hace esto cuando varias funciones comparten las mismas dependencias.

## Refactorizaciones que ayudan

- [Introducir objeto parámetro](../introducir-objeto-parámetro/): reemplaza un grupo de parámetros que viajan juntos con un solo objeto. A menudo es el inicio de un tipo de dominio nuevo.
- [Preservar el objeto completo](../preservar-el-objeto-completo/): cuando sacas varios valores de un objeto solo para pasarlos, pasa el objeto en su lugar.
- [Reemplazar parámetro con consulta](../reemplazar-parámetro-con-consulta/): quita un parámetro que la función puede derivar de otro parámetro o buscar por sí misma. Su inversa, [Reemplazar consulta con parámetro](../reemplazar-consulta-con-parámetro/), es la correcta cuando la búsqueda añadiría una dependencia no deseada.
- [Eliminar argumento bandera](../eliminar-argumento-bandera/): reemplaza un booleano que selecciona el comportamiento con funciones separadas y con nombres explícitos.
- [Combinar funciones en clase](../combinar-funciones-en-clase/): cuando varias funciones comparten los mismos parámetros, haz que esos parámetros sean campos de una clase.
- [Reemplazar primitivo con objeto](../reemplazar-primitivo-con-objeto/): convierte primitivos relacionados en un solo tipo con significado.

En TypeScript y JavaScript, un solo objeto de opciones con propiedades con nombre es el reemplazo idiomático de las listas posicionales largas. Desestructúralo en la firma (`function f({ slot, mode }: BookingRequest)`) si prefieres nombres locales.

## Cuándo usarlo

Tolerar una lista más larga es razonable cuando:

- Los parámetros son de verdad independientes y no hay ninguna agrupación natural. Forzarlos en un objeto llamado `Params` solo añade un tipo que no significa nada.
- Quieres de forma deliberada que una función no dependa de un objeto más grande, para mantener desacoplados dos módulos. Pasar tres campos es mejor que acoplar un módulo de utilidades a tu modelo de dominio.
- La función refleja una firma matemática o externa muy conocida, como `clamp(value, min, max)` o un constructor que coincide con un mensaje de un protocolo.
- Es una función auxiliar privada que se usa en un solo lugar, y el punto de llamada está justo al lado de la definición.
- El lenguaje o el framework impone la firma, como un callback con una forma fija.

## Cuándo no usarlo

Reduce la lista cuando:

- Dos o más parámetros adyacentes tienen el mismo tipo y se podrían intercambiar en silencio.
- Los puntos de llamada contienen `true`, `false`, `null` o literales numéricos sueltos.
- El mismo grupo de parámetros aparece en varias funciones.
- La función es parte de una API pública o muy usada, donde cada cambio futuro a la lista es un cambio incompatible.
- Algunos parámetros solo son válidos en combinación con otros, o algunas combinaciones son ilegales.
- Estás a punto de añadir todavía otro parámetro.

## Patrones relacionados

- [Grupos de datos](../grupos-de-datos/): los grupos recurrentes de valores que suelen aparecer como partes de las listas de parámetros largas.
- [Argumento bandera](../argumento-bandera/): un parámetro booleano que selecciona el comportamiento; un integrante común de las listas largas.
- [Obsesión por los primitivos](../obsesión-por-los-primitivos/): la razón por la que los conceptos se reparten en varios parámetros primitivos.
- [Datos globales](../datos-globales/): el extremo opuesto; las listas de parámetros largas a menudo resultan de evitarlos.
- [Función larga](../función-larga/): extraer funciones de una función larga puede crear listas de parámetros largas si se hace de forma mecánica.
- [Objeto de valor](../objeto-de-valor/): en lo que suele convertirse un buen objeto parámetro.
- [Constructor](../constructor/): una opción para construir objetos con muchas partes opcionales, cuando un objeto de opciones no basta.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018, capítulo 3, «Bad Smells in Code» (escrito con Kent Beck). <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Introduce Parameter Object», catálogo de refactorizaciones. <https://refactoring.com/catalog/introduceParameterObject.html>
- Martin Fowler, «ValueObject», martinfowler.com. <https://martinfowler.com/bliki/ValueObject.html>
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008, capítulo 3, «Functions».
- Steve McConnell, *Code Complete*, 2.ª edición, Microsoft Press, 2004.
- John Ousterhout, *A Philosophy of Software Design*, Yaknyam Press, 2018.
- William C. Wake, *Refactoring Workbook*, Addison-Wesley, 2003.
- ESLint, regla «max-params». <https://eslint.org/docs/latest/rules/max-params>
- Wikipedia, «Code smell». <https://en.wikipedia.org/wiki/Code_smell>
