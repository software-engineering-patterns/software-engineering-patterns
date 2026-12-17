---
title: Constructor inteligente
slug: constructor-inteligente
category: functional
kind: pattern
summary: Esconde el constructor en bruto de un tipo y expón una función que revisa la entrada y devuelve un valor válido o una falla explícita, para que nunca puedan crearse instancias inválidas.
aliases:
  - Constructor que valida
  - Fábrica con revisión
  - Smart Constructor
  - Validating Constructor
  - Checked Factory
tags:
  - type-safety
  - validation
  - domain-modeling
  - invariants
related:
  - tipo-con-marca
  - analiza-no-valides
  - objeto-de-valor
  - tipo-resultado
  - tipo-opción
  - haz-irrepresentables-los-estados-ilegales
  - reemplazar-constructor-con-función-de-fábrica
  - validación-de-entradas
---
# Constructor inteligente

## Resumen

Un constructor inteligente es la única forma pública de crear un valor de algún tipo. Revisa la entrada contra las reglas del tipo y devuelve un valor válido o una falla explícita, normalmente un [Tipo resultado](../tipo-resultado/) o un [Tipo opción](../tipo-opción/). Como el constructor en bruto está escondido, se sabe que cada valor del tipo en tu programa cumple sus reglas, y el código que recibe uno nunca tiene que volver a revisar.

## También conocido como

Constructor que valida (validating constructor), fábrica con revisión (checked factory). En el código orientado a objetos la misma idea aparece como un método de fábrica estático con un constructor privado.

## Intención

Hacer cumplir los [invariantes](https://en.wikipedia.org/wiki/Class_invariant) de un tipo en el único punto de creación, para que la existencia de un valor sea prueba de que es válido, y hacer visible la posibilidad de falla en el tipo de retorno del constructor.

## Problema

El sistema de citas de una clínica representa los espacios de citas como objetos simples:

```typescript
interface TimeSlot { start: Date; end: Date }
```

Las reglas son simples: un espacio debe empezar antes de terminar, empezar y terminar en un límite de 15 minutos, durar no más de cuatro horas y caer dentro del horario de atención. Las reglas se revisan en el manejador del formulario de reservas. Luego se agrega la API móvil y alguien copia la mitad de las revisiones. Luego un proceso de importación masiva crea espacios a partir de una hoja de cálculo y no revisa nada. Luego la funcionalidad de reprogramación construye espacios nuevos sumando minutos a los viejos, y nadie vuelve a revisar la alineación de 15 minutos.

Seis meses después, el renderizador del calendario falla con un espacio cuyo fin es anterior a su inicio, el proceso de facturación cobra por una cita de 26 horas, y cada función que toca un `TimeSlot` desarrolló su propio `if (slot.end <= slot.start)` defensivo porque nadie confía en los datos. Las revisiones no faltan; están dispersas, duplicadas e inconsistentes. Cada camino nuevo que crea un espacio es una oportunidad nueva de saltárselas.

La causa de fondo es que cualquiera puede construir un `TimeSlot` a partir de cualquier cosa. El tipo dice «dos fechas», mientras que el dominio dice «una ventana de cita válida». El hueco entre esas dos afirmaciones es donde viven los errores.

## Contexto y fuerzas

- **Los invariantes pertenecen al tipo, no a quien llama.** Las reglas de un espacio válido no cambian según si vino de un formulario, una API o una importación.
- **La construcción ocurre en muchos lugares.** Cada punto de entrada nuevo es una oportunidad de olvidar una revisión.
- **La falla es normal.** La entrada de las personas usuarias a menudo es inválida. Lanzar excepciones para los casos esperados esconde la falla del sistema de tipos y obliga a quienes llaman a adivinar.
- **El código posterior quiere certeza.** El código de facturación, de renderizado y de notificaciones debería poder asumir la validez, no volver a verificarla.
- **Algunas reglas necesitan contexto.** «Dentro del horario de atención» depende de la configuración de la clínica, así que no todas las revisiones caben en un constructor simple.
- **Límites del lenguaje.** TypeScript es estructural, así que esconder un constructor requiere una técnica deliberada: una clase con un constructor `private`, un módulo que no exporta una fábrica, o un [Tipo con marca](../tipo-con-marca/).

## Solución

Haz inaccesible el constructor en bruto, y exporta una función que reciba la entrada sin validar, revise cada regla y devuelva un tipo que haga explícita la falla. El constructor inteligente es la única puerta del tipo. Si un valor existe, pasó por la puerta.

Los participantes son:

- **Tipo protegido**: el tipo cuyos invariantes deben cumplirse, como `TimeSlot`. Su constructor en bruto es privado, o su tipo tiene marca para que los objetos literales no puedan satisfacerlo.
- **Constructor inteligente**: una función como `TimeSlot.create(start, end)` que revisa las reglas y devuelve `Result<TimeSlot, SlotError>` (o `TimeSlot | undefined` cuando la razón no importa).
- **Tipo de error**: una descripción de por qué falló la construcción, idealmente una unión discriminada, para que quienes llaman puedan reaccionar a fallas específicas.
- **Operaciones derivadas**: funciones que producen valores nuevos a partir de valores válidos (`slot.extendBy(minutes)`). O preservan el invariante por construcción o vuelven a pasar por el constructor inteligente.

La idea viene de la comunidad de Haskell, donde un módulo exporta un tipo sin su constructor de datos y exporta en su lugar una función que revisa. La entrada de HaskellWiki describe exactamente esto: mantén privado el constructor, exporta una función que haga cumplir la regla en tiempo de ejecución. El patrón se traslada bien a cualquier lenguaje con alguna forma de [encapsulamiento](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming)).

## Estructura

```mermaid
flowchart LR
    Form[booking form] --> SC["TimeSlot.create(start, end)"]
    Api[mobile API] --> SC
    Import[bulk import] --> SC
    SC -->|ok| Slot[TimeSlot: always valid]
    SC -->|error| Err["SlotError: reversed, misaligned, too long"]
    Slot --> Billing[billing]
    Slot --> Calendar[calendar]
    Slot --> Ext["slot.extendBy(m)"] --> SC
```

Cada punto de entrada se canaliza por una sola función. Los éxitos se vuelven valores `TimeSlot` que los consumidores posteriores aceptan sin volver a revisar. Las fallas devuelven como datos, así que cada punto de entrada decide cómo reportarlas: un formulario muestra un mensaje en el campo, la API devuelve un 422, el proceso de importación escribe una fila en un informe de errores. Las operaciones que derivan espacios nuevos vuelven a pasar por la misma puerta.

## Ejemplo

Un pequeño tipo `Result` mantiene explícita la falla:

```typescript
type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };
const ok = <T>(value: T): Result<T, never> => ({ ok: true, value });
const err = <E>(error: E): Result<never, E> => ({ ok: false, error });
```

El tipo protegido tiene un constructor privado, así que `new TimeSlot(...)` no compila fuera de la clase, y sus campos son de solo lectura:

```typescript
type SlotError =
  | { kind: "invalid-date"; field: "start" | "end" }
  | { kind: "reversed" }
  | { kind: "misaligned"; minutes: number }
  | { kind: "too-long"; maxMinutes: number };

const SLOT_GRANULARITY_MIN = 15;
const MAX_SLOT_MIN = 240;
const MINUTE_MS = 60_000;

export class TimeSlot {
  private constructor(readonly start: Date, readonly end: Date) {}

  static create(start: Date, end: Date): Result<TimeSlot, SlotError> {
    if (Number.isNaN(start.getTime())) return err({ kind: "invalid-date", field: "start" });
    if (Number.isNaN(end.getTime())) return err({ kind: "invalid-date", field: "end" });
    if (end <= start) return err({ kind: "reversed" });

    for (const d of [start, end]) {
      const minutes = d.getUTCMinutes();
      if (minutes % SLOT_GRANULARITY_MIN !== 0 || d.getUTCSeconds() !== 0 || d.getUTCMilliseconds() !== 0) {
        return err({ kind: "misaligned", minutes });
      }
    }
    if (end.getTime() - start.getTime() > MAX_SLOT_MIN * MINUTE_MS) {
      return err({ kind: "too-long", maxMinutes: MAX_SLOT_MIN });
    }
    // Defensive copies: callers cannot mutate our dates later.
    return ok(new TimeSlot(new Date(start), new Date(end)));
  }

  get durationMinutes(): number {
    return (this.end.getTime() - this.start.getTime()) / MINUTE_MS;
  }

  // Derived values go back through the gate.
  extendBy(minutes: number): Result<TimeSlot, SlotError> {
    return TimeSlot.create(this.start, new Date(this.end.getTime() + minutes * MINUTE_MS));
  }

  overlaps(other: TimeSlot): boolean {
    return this.start < other.end && other.start < this.end;
  }
}
```

Las reglas que necesitan contexto externo reciben su propio constructor inteligente en una capa encima. El horario de atención varía por clínica, así que una segunda función recibe la configuración y devuelve un tipo más estrecho:

```typescript
interface OpeningHours { opensAtHourUtc: number; closesAtHourUtc: number }

declare const bookable: unique symbol;
export type BookableSlot = TimeSlot & { readonly [bookable]: true };

type BookingError = SlotError | { kind: "outside-hours" };

export function toBookableSlot(slot: TimeSlot, hours: OpeningHours): Result<BookableSlot, BookingError> {
  const startHour = slot.start.getUTCHours();
  const endHour = slot.end.getUTCHours() + slot.end.getUTCMinutes() / 60;
  const sameDay = slot.start.toISOString().slice(0, 10) === slot.end.toISOString().slice(0, 10);
  if (!sameDay || startHour < hours.opensAtHourUtc || endHour > hours.closesAtHourUtc) {
    return err({ kind: "outside-hours" });
  }
  return ok(slot as BookableSlot);
}
```

Ahora los puntos de entrada analizan una vez y la lógica central confía en sus entradas. Fíjate en que `bookAppointment` no contiene ninguna revisión:

```typescript
declare function saveAppointment(patientId: string, slot: BookableSlot): Promise<string>;

async function bookAppointment(patientId: string, slot: BookableSlot): Promise<string> {
  // No validation here: the type guarantees it already happened.
  return saveAppointment(patientId, slot);
}

const messages: Record<BookingError["kind"], string> = {
  "invalid-date": "Please enter a valid date and time.",
  reversed: "The appointment must end after it starts.",
  misaligned: "Appointments start and end on the quarter hour.",
  "too-long": "Appointments can be at most four hours.",
  "outside-hours": "That time is outside opening hours.",
};

export async function handleBookingForm(form: { patientId: string; start: string; end: string }) {
  const hours: OpeningHours = { opensAtHourUtc: 8, closesAtHourUtc: 18 };
  const slot = TimeSlot.create(new Date(form.start), new Date(form.end));
  if (!slot.ok) return { status: 422, message: messages[slot.error.kind] };

  const bookableSlot = toBookableSlot(slot.value, hours);
  if (!bookableSlot.ok) return { status: 422, message: messages[bookableSlot.error.kind] };

  const id = await bookAppointment(form.patientId, bookableSlot.value);
  return { status: 201, message: `Booked ${id}` };
}

// @ts-expect-error: the constructor is private
const forged = new TimeSlot(new Date(), new Date(0));
```

La tabla `Record<BookingError["kind"], string>` es un pequeño extra de modelar los errores como una unión: agrega un tipo de falla nuevo y el compilador señala cada lugar que debe describirlo.

## Cuándo usarlo

- Un tipo tiene reglas más allá de su forma: rangos, formatos, orden entre campos, que no esté vacío o consistencia entre sus partes.
- Los valores del tipo se crean a partir de entrada no confiable en más de un lugar.
- Encuentras la misma validación repetida en varias funciones, o revisiones defensivas en lo profundo de la lógica de negocio.
- No poder construir es un resultado esperado (entrada de personas usuarias, importaciones) y quienes llaman deben manejarlo a propósito.
- Quieres un [Objeto de valor](../objeto-de-valor/) cuya validez esté garantizada en lugar de solo esperada.

## Cuándo no usarlo

- El tipo no tiene invariantes más allá de lo que ya declara el sistema de tipos. Un `{ name: string; quantity: number }` que acepta cualquier valor no necesita una puerta.
- La entrada inválida es un error de programación, no un error de la persona usuaria, y debería fallar de forma ruidosa. Un constructor simple que lanza una excepción (o una aserción) es más simple.
- El lenguaje puede declarar la regla directamente en el tipo. Prefiere una unión de literales o un tipo de tupla no vacía sobre una revisión en tiempo de ejecución cuando el sistema de tipos puede expresarla; consulta [Haz irrepresentables los estados ilegales](../haz-irrepresentables-los-estados-ilegales/).
- La regla depende de un estado externo mutable que puede cambiar después de la construcción (niveles de inventario, saldos de cuentas). Un valor construido no puede seguir siendo válido frente a datos que se mueven; revisa esas reglas en el momento del uso.
- El tipo es un simple objeto de transferencia de datos en una frontera del sistema cuyo único trabajo es llevar la entrada en bruto a un analizador.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los invariantes se hacen cumplir en un solo lugar, para cada camino de creación | Cada sitio de creación debe manejar un resultado de falla |
| El código posterior puede confiar en sus entradas y eliminar las revisiones defensivas | Los constructores privados complican la deserialización, los ORM y los datos de prueba |
| La falla es explícita en el tipo de retorno, no una excepción sorpresa | La validación compuesta (recolectar todos los errores) necesita maquinaria extra |
| Los tipos de error documentan las reglas e impulsan los mensajes para las personas usuarias | Las reglas que necesitan contexto externo no caben en un constructor sin contexto |
| Los valores derivados siguen siendo válidos cuando las operaciones pasan por la puerta | Es fácil saltárselo con una conversión forzada o reflexión si el equipo es descuidado |

La tensión central está entre la rigidez en los bordes y la comodidad en todos los demás lugares. Un constructor inteligente mueve el costo de la validación al momento de la creación, donde se paga una vez y lo pagan todos. A cambio, el resto del código se vuelve más simple y más confiable. El costo aparece en los lugares que crean valores en masa o desde fuentes confiables (filas de la base de datos, datos de prueba), y la respuesta habitual es mantener esos caminos pasando por la misma puerta de todos modos, para que la garantía no tenga excepciones.

## Notas de implementación

- **Devuelve un resultado, no lances excepciones, para las fallas esperadas.** Reserva las excepciones para los errores de programación genuinos. Un `Result` con una unión discriminada de errores permite que quienes llaman manejen cada falla sin `try`/`catch`.
- **Acumula los errores cuando las personas usuarias los necesitan todos.** Un formulario con cinco campos inválidos debería mostrar cinco mensajes. Valida los campos de forma independiente y combina los resultados, un trabajo para un estilo de composición de [Funtor aplicativo](../funtor-aplicativo/).
- **Copia las entradas mutables.** El ejemplo copia los objetos `Date`; de lo contrario, quien llama podría mutarlos después de la revisión y romper el invariante.
- **Normaliza mientras revisas.** Recorta las cadenas, pasa los correos a minúsculas, redondea a la precisión correcta. El valor construido debería ser canónico para que funcionen las comparaciones de igualdad.
- **Hidratar desde el almacenamiento.** Las filas cargadas de tu propia base de datos eran válidas cuando se escribieron, pero las reglas cambian. O las pasas por el constructor inteligente y manejas las fallas (normalmente registrándolas y poniéndolas en cuarentena), o proporcionas un `unsafeFromTrusted` con un nombre claro que solo usa el repositorio.
- **Prueba el constructor de forma exhaustiva.** Es el único lugar donde viven las reglas, así que las pruebas basadas en propiedades y los casos límite rinden aquí más que en cualquier otro lugar.
- **Elige la técnica de ocultamiento para tu lenguaje.** En TypeScript: una clase con un `private constructor`, un tipo con marca cuya única conversión vive en el módulo del constructor, o un módulo que exporta el tipo pero no la forma del objeto literal. En Haskell: exporta el tipo sin su constructor de datos.

## Usos conocidos

- `Data.List.NonEmpty.nonEmpty` de Haskell recibe una lista ordinaria y devuelve `Maybe (NonEmpty a)`, el constructor inteligente de libro de texto.
- `NonZero::new` de Rust (por ejemplo `NonZeroU32::new`) devuelve `Option`, y `None` para el cero.
- `URL.parse()` de la plataforma web devuelve `null` para una entrada mal formada, mientras que `new URL()` lanza una excepción; ambos se niegan a crear un objeto URL inválido.
- `java.time.LocalDate.of(year, month, day)` de Java rechaza fechas imposibles como el 30 de febrero con una `DateTimeException`.
- Las bibliotecas de esquemas como Zod (`safeParse`) y Effect Schema producen valores validados, a menudo con marca, a partir de una entrada desconocida, y actúan como constructores inteligentes generados a partir de un esquema.

## Patrones relacionados

- [Tipo con marca](../tipo-con-marca/): le da al valor validado un tipo distinto en los lenguajes con tipado estructural; la marca hace el tipo, el constructor inteligente lo protege.
- [Analiza, no valides](../analiza-no-valides/): el principio de que una revisión debería producir un tipo más preciso; los constructores inteligentes son su herramienta principal.
- [Objeto de valor](../objeto-de-valor/): un constructor inteligente es la forma natural de crear un objeto de valor que siempre es válido.
- [Tipo resultado](../tipo-resultado/) y [Tipo opción](../tipo-opción/): los tipos de retorno que hacen explícita la falla.
- [Haz irrepresentables los estados ilegales](../haz-irrepresentables-los-estados-ilegales/): prefiere codificar una regla en el tipo mismo; usa un constructor inteligente para las reglas que el sistema de tipos no puede expresar.
- [Reemplazar constructor con función de fábrica](../reemplazar-constructor-con-función-de-fábrica/): la refactorización que crea la función que necesita un constructor inteligente.
- [Validación de entradas](../validación-de-entradas/): la práctica de seguridad en las fronteras del sistema; un constructor inteligente lleva su resultado al dominio como un tipo.

## Referencias y lecturas adicionales

- HaskellWiki, «Smart constructors». <https://wiki.haskell.org/Smart_constructors>
- Alexis King, «Parse, don't validate», 2019. <https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/>
- Scott Wlaschin, *Domain Modeling Made Functional*, Pragmatic Bookshelf, 2018. Cubre los tipos restringidos y sus constructores en F#. <https://pragprog.com/titles/swdddf/domain-modeling-made-functional/>
- Yaron Minsky, «Effective ML Revisited», Jane Street Tech Blog, 2011. Fuente de la frase «make illegal states unrepresentable». <https://blog.janestreet.com/effective-ml-revisited/>
- Joshua Bloch, *Effective Java*, 3.ª edición, Addison-Wesley, 2018, ítem 1, «Consider static factory methods instead of constructors».
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. Consulta el capítulo sobre las fábricas y los invariantes. <https://www.domainlanguage.com/ddd/>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. Consulta «Replace Constructor with Factory Function». <https://martinfowler.com/books/refactoring.html>
- Documentación de `base` de Haskell, «Data.List.NonEmpty». <https://hackage.haskell.org/package/base/docs/Data-List-NonEmpty.html>
- Documentación de la biblioteca estándar de Rust, «NonZero». <https://doc.rust-lang.org/std/num/struct.NonZero.html>
