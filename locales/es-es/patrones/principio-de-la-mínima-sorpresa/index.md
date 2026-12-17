---
title: Principio de la mínima sorpresa
slug: principio-de-la-mínima-sorpresa
category: principles
kind: principle
summary: Haz que un componente se comporte como la mayoría de quienes lo usan ya esperan, para que nada de lo que hace los sorprenda.
aliases:
  - POLA
  - Principio de la menor sorpresa
  - Regla de la menor sorpresa
  - Principle of Least Astonishment
  - Principle of Least Surprise
  - Rule of Least Surprise
tags:
  - api-design
  - usability
  - naming
  - developer-experience
related:
  - separación-de-comandos-y-consultas
  - convención-sobre-configuración
  - interfaz-que-revela-la-intención
  - mantenlo-simple
  - principio-de-sustitución-de-liskov
  - nombre-misterioso
  - aceptabilidad-psicológica
  - falla-rápido
---
# Principio de la mínima sorpresa

## Resumen

El Principio de la mínima sorpresa (POLA, por sus siglas en inglés) dice que un componente debería comportarse como esperan quienes lo usan. Esas personas pueden ser quienes hacen clic en botones, quienes desarrollan y llaman a una función, o quienes operan y leen un archivo de configuración. Cuando el comportamiento coincide con la expectativa, la gente usa el componente correctamente sin leer cada línea de la documentación. Cuando no, comete errores que ninguna cantidad de pruebas de tu lado detectará, porque el error vive en la brecha entre lo que hace tu código y lo que ellos supusieron.

## Enunciado

Una formulación común: si una funcionalidad necesaria tiene un factor de sorpresa alto, puede ser necesario rediseñarla. La versión de Eric Raymond en *The Art of Unix Programming* (2003) es más corta, como la «Regla de la menor sorpresa»: en el diseño de interfaces, haz siempre lo menos sorprendente.

Aplicado al código: un nombre, una firma y un valor por defecto hacen promesas. Cúmplelas.

## Origen

La idea ha formado parte del folclor de los lenguajes de programación y de las interfaces de usuario durante décadas, y es difícil precisar el primer uso exacto de la frase. Aparece en discusiones sobre el diseño de lenguajes, en la interacción persona-ordenador y en la tradición Unix, donde Raymond la recogió como una de sus reglas de la filosofía Unix. Joshua Bloch incluye «obedece el principio de la mínima sorpresa» entre sus pautas en su charla «How to Design a Good API and Why it Matters» (2006).

La comunidad de Ruby hizo famosa la frase de otra manera. A menudo se describe a Ruby como un lenguaje que sigue el principio de la menor sorpresa, y su creador, Yukihiro Matsumoto, ha señalado que se refería a su propia sorpresa, no a la de todo el mundo. Esa salvedad resulta ser el corazón del principio: la expectativa depende de quién está esperando.

La idea de fondo también aparece en el diseño de seguridad, donde el principio de [Aceptabilidad psicológica](../aceptabilidad-psicológica/) de Saltzer y Schroeder (1975) pide que los mecanismos de protección coincidan con el modelo mental de quien los usa para que la gente los use correctamente.

## Explicación

La sorpresa es un desajuste entre el [modelo mental](https://en.wikipedia.org/wiki/Mental_model) de quien usa algo y el comportamiento real. Las personas construyen ese modelo a partir de varias fuentes, y cada una es una palanca que tú controlas:

- **Los nombres.** `getUser` promete leer, no crear. `isValid` promete un booleano y ningún efecto secundario. `delete` promete que la cosa ya no existe.
- **Las convenciones de la plataforma.** En JavaScript, los métodos de array como `map` y `filter` devuelven arrays nuevos. Una colección propia cuyo `filter` muta en su lugar sorprenderá a todo el mundo.
- **La consistencia dentro de tu propia API.** Si `findOrder` devuelve `undefined` cuando nada coincide, `findCustomer` no debería lanzar un error.
- **Las analogías físicas o del dominio.** Un botón de «cancelar» que mantiene activa la suscripción hasta el final del periodo pagado coincide con las expectativas de los clientes; uno que reembolsa y termina de inmediato quizá no, o quizá sí, según tu mercado. Pregúntales.
- **Las versiones anteriores.** Cambiar lo que hace una función, sin cambiar su nombre ni su firma, sorprende a todos los que aprendieron el comportamiento antiguo.

JavaScript mismo ofrece ejemplos bien conocidos de sorpresa. `[10, 9, 1].sort()` devuelve `[1, 10, 9]` porque la comparación por defecto convierte los elementos en cadenas. `new Date(2026, 1, 1)` es el primero de febrero, porque los meses se cuentan desde cero mientras que los días se cuentan desde uno. `Array.prototype.sort` y `reverse` mutan el array en su lugar mientras que la mayoría de los otros métodos de array no lo hacen. Ninguno de estos es un error de la especificación; son sorpresas, y causan errores en los programas.

El principio trata de las expectativas de quien usa el componente, lo que significa que tienes que conocer a tus usuarios. Un comportamiento que sorprende a alguien nuevo puede ser exactamente lo que espera alguien experto, y al revés. El buen diseño elige un público principal y lo atiende de forma consistente.

## Ejemplo

El módulo de agenda de una clínica tiene un auxiliar que programa citas de seguimiento. Aquí está la primera versión, que funciona y pasa sus pruebas.

```typescript
interface Appointment {
  patientId: string;
  start: Date;
  duration: number; // seconds? minutes? Callers have to guess.
}

// Surprise 1: mutates the caller's Date.
// Surprise 2: "days" silently means business days.
// Surprise 3: returns null for one failure and throws for another.
function scheduleFollowUp(previous: Appointment, days: number, slots: Appointment[]): Appointment | null {
  const start = previous.start;
  let added = 0;
  while (added < days) {
    start.setDate(start.getDate() + 1);
    const day = start.getDay();
    if (day !== 0 && day !== 6) added++;
  }
  if (days > 90) throw new Error("too far");
  const clash = slots.find((s) => s.start.getTime() === start.getTime());
  if (clash) return null;
  slots.push({ ...previous, start }); // Surprise 4: also books it into the caller's array.
  return { ...previous, start };
}
```

Quien llama a `scheduleFollowUp(visit, 14, calendar)` descubre, en producción, que la fecha de la visita original se movió, que «14 días» cayó tres semanas después, que un choque devuelve `null` mientras que un intervalo largo lanza un error, y que el array del calendario cambió. Cada sorpresa es defendible por separado. Juntas hacen que la función sea imposible de usar con seguridad sin leer su código fuente.

La versión rediseñada cumple cada promesa que hacen sus nombres y sus tipos.

```typescript
interface Appointment {
  readonly patientId: string;
  readonly start: Date;
  readonly durationMinutes: number;
}

type FollowUpResult =
  | { ok: true; appointment: Appointment }
  | { ok: false; reason: "slot-taken" | "beyond-booking-window"; requestedStart: Date };

const MAX_BOOKING_WINDOW_BUSINESS_DAYS = 60;

function addBusinessDays(from: Date, businessDays: number): Date {
  const result = new Date(from.getTime()); // never mutate the input
  let added = 0;
  while (added < businessDays) {
    result.setDate(result.getDate() + 1);
    const weekday = result.getDay();
    if (weekday !== 0 && weekday !== 6) added++;
  }
  return result;
}

function proposeFollowUp(
  previous: Appointment,
  afterBusinessDays: number,
  booked: readonly Appointment[],
): FollowUpResult {
  if (!Number.isInteger(afterBusinessDays) || afterBusinessDays < 1) {
    // A programming error, not a business outcome: fail loudly.
    throw new RangeError(`afterBusinessDays must be a positive integer, got ${afterBusinessDays}`);
  }
  const requestedStart = addBusinessDays(previous.start, afterBusinessDays);
  if (afterBusinessDays > MAX_BOOKING_WINDOW_BUSINESS_DAYS) {
    return { ok: false, reason: "beyond-booking-window", requestedStart };
  }
  const taken = booked.some((a) => a.start.getTime() === requestedStart.getTime());
  if (taken) return { ok: false, reason: "slot-taken", requestedStart };

  return { ok: true, appointment: { ...previous, start: requestedStart } };
}

// Usage: proposing is a query; booking is a separate, explicit step.
const visit: Appointment = { patientId: "p-311", start: new Date("2026-12-07T09:30:00"), durationMinutes: 20 };
const calendar: Appointment[] = [];

const proposal = proposeFollowUp(visit, 10, calendar);
if (proposal.ok) {
  calendar.push(proposal.appointment); // the caller decides to book
} else {
  console.log(`Cannot book: ${proposal.reason} on ${proposal.requestedStart.toDateString()}`);
}
```

La unidad está en el nombre (`durationMinutes`, `afterBusinessDays`). La función se llama `proposeFollowUp` porque propone y no reserva. Las entradas son `readonly` y nunca se mutan. Los resultados de negocio esperados vuelven como valores, con una sola forma consistente, mientras que el mal uso por parte de quien programa lanza un error. Nada de esto es ingenioso; simplemente elimina los lugares donde un lector razonable adivinaría mal.

## Cuándo usarlo

- Al diseñar cualquier API pública: funciones de biblioteca, endpoints HTTP, banderas de línea de comandos, claves de configuración.
- Al elegir los valores por defecto, ya que la mayoría de las personas nunca los cambia y supone que son seguros.
- Al nombrar funciones, parámetros y campos, sobre todo donde hay unidades, zonas horarias o monedas de por medio.
- Al diseñar el comportamiento visible para las personas usuarias en acciones destructivas o irreversibles como borrar, cancelar o sobrescribir.
- Al evolucionar una interfaz existente: conserva el comportamiento antiguo bajo el nombre antiguo y añade el comportamiento nuevo bajo un nombre nuevo.

## Cuándo no usarlo

- Como argumento contra toda idea poco familiar. Un enfoque nuevo que es mejor puede sorprender a la gente al principio; documéntalo y enséñalo en lugar de rechazarlo.
- Cuando las expectativas de tus usuarios chocan y no puedes satisfacerlas todas. Elige de forma explícita el público principal en lugar de citar el POLA para ambos lados.
- Para justificar copiar una convención extendida pero dañina, como ignorar los errores en silencio porque un sistema heredado lo hacía.
- En las decisiones de seguridad donde el comportamiento esperado es inseguro. Las personas usuarias pueden esperar una verificación de contraseñas permisiva; debería ganar [Seguro por defecto](../seguro-por-defecto/).
- Como sustituto de la investigación con usuarios. «A mí no me sorprendería» no es evidencia sobre tus usuarios.

## Cómo aplicar el principio

1. **Escribe primero el punto de llamada.** Antes de implementar una función, escribe el código que la llama y léelo como lo haría alguien ajeno. Si necesitas un comentario para explicar la llamada, la interfaz es sorprendente.
2. **Pon las unidades y los modos en los nombres.** `timeoutMs`, `amountCents`, `startsAtUtc`, `afterBusinessDays`. Tipos como los números con marca pueden imponer lo que sugieren los nombres.
3. **Sigue los modismos de la plataforma.** Devuelve arrays nuevos desde los métodos que transforman, usa `Promise` para los resultados asíncronos, lanza `TypeError` y `RangeError` donde lo haría el lenguaje.
4. **Sé consistente.** Elige una convención para «no encontrado», una para los errores, una para la paginación, y aplícalas en toda la API.
5. **Haz visibles los efectos secundarios.** Las consultas no deberían cambiar el estado (ver [Separación de comandos y consultas](../separación-de-comandos-y-consultas/)), y las funciones no deberían mutar sus argumentos a menos que el nombre lo diga.
6. **Elige valores por defecto seguros.** El valor por defecto de una operación destructiva debería ser el cauteloso: `dryRun: true`, borrado lógico, confirmación obligatoria.
7. **Prueba con usuarios reales.** Las pruebas de pasillo, las revisiones de diseño de API y observar a alguien usar la interfaz revelan sorpresas que quien la escribió no puede ver.

## Mal uso y límites

Las expectativas no son universales. Lo que sorprende a quien programa en JavaScript puede ser obvio para quien programa en Python, y la idea de «dos semanas» de un médico puede diferir de la de un sistema de agenda. Citar el POLA sin nombrar de quién es la sorpresa lo convierte en un arma retórica en los debates de diseño.

La mínima sorpresa también puede congelar diseños malos. Si una API antigua tenía un comportamiento sorprendente que las personas aprendieron a rodear, «corregirlo» las vuelve a sorprender. A veces lo correcto es conservar el comportamiento antiguo, declararlo obsoleto y ofrecer un reemplazo con un nombre claro.

El principio tampoco significa «nunca sorprendas a nadie en tiempo de ejecución». [Falla rápido](../falla-rápido/) sorprende deliberadamente a quien desarrolla con una excepción durante las pruebas para que las personas usuarias no se sorprendan después con datos corruptos. Una sorpresa ruidosa, temprana y bien explicada a menudo es la más amable.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Menos errores de uso, porque quienes llaman adivinan bien | Requiere saber quiénes son tus usuarios y qué esperan |
| Se necesita menos documentación para los casos comunes | Puede afianzar convenciones mediocres por familiaridad |
| Incorporación más rápida y revisiones de código más fáciles | Públicos distintos esperan cosas distintas |
| Genera confianza en una API o un producto | Los nombres y los tipos más largos y explícitos añaden verbosidad |
| Fomenta la consistencia en una base de código | Es difícil de medir; las discusiones pueden volverse subjetivas |

La tensión central está entre la familiaridad y la mejora. Coincidir con las expectativas hace que un componente sea fácil de usar hoy, mientras que algunos de los mejores diseños cambian las expectativas con el tiempo. Resuélvela siendo poco sorprendente en lo pequeño (nombres, valores por defecto, gestión de errores, efectos secundarios) y deliberado en lo grande: cuando rompas con una convención, hazlo de forma explícita, nómbralo con claridad y explica por qué.

## Patrones relacionados

- [Separación de comandos y consultas](../separación-de-comandos-y-consultas/): un getter que cambia el estado es una de las cosas más sorprendentes que puede hacer una API.
- [Convención sobre configuración](../convención-sobre-configuración/): depende de convenciones compartidas, y funciona solo cuando esas convenciones no sorprenden.
- [Interfaz que revela la intención](../interfaz-que-revela-la-intención/): nombres que les dicen a quienes llaman lo que hace un método sin leer su cuerpo.
- [Mantenlo simple](../mantenlo-simple/): un comportamiento más simple deja menos lugares para la sorpresa.
- [Principio de sustitución de Liskov](../principio-de-sustitución-de-liskov/): un subtipo que se comporta distinto de su tipo base sorprende a cada llamador escrito contra la base.
- [Nombre misterioso](../nombre-misterioso/): el code smell de los nombres que no revelan lo que hace el código.
- [Aceptabilidad psicológica](../aceptabilidad-psicológica/): el principio de seguridad de que las protecciones deben encajar con los modelos mentales de quienes las usan.
- [Falla rápido](../falla-rápido/): prefiere una sorpresa temprana y explícita para quien desarrolla a una tardía y silenciosa para quien usa el sistema.

## Referencias y lecturas adicionales

- Eric S. Raymond, *The Art of Unix Programming*, Addison-Wesley, 2003. Ver «Rule of Least Surprise» en el capítulo 1.
- Joshua Bloch, «How to Design a Good API and Why it Matters», charla, 2006.
- Joshua Bloch, *Effective Java*, 3.ª edición, Addison-Wesley, 2018.
- Jerome H. Saltzer y Michael D. Schroeder, «The Protection of Information in Computer Systems», *Proceedings of the IEEE*, 1975.
- Donald A. Norman, *The Design of Everyday Things*, edición revisada, Basic Books, 2013.
- Steve Krug, *Don't Make Me Think, Revisited*, New Riders, 2014.
- Wikipedia, «Principle of least astonishment». <https://en.wikipedia.org/wiki/Principle_of_least_astonishment>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. Ver «Intention-Revealing Interfaces».
