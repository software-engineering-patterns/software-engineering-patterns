---
title: Currificación
slug: currificación
category: functional
kind: pattern
summary: Convierte una función que recibe varios argumentos en una cadena de funciones que reciben un argumento cada una, para que cualquier prefijo de los argumentos pueda aportarse antes.
aliases:
  - Schönfinkelización
  - Currying
  - Schönfinkelization
tags:
  - functional-programming
  - arity
  - specialization
  - composition
related:
  - aplicación-parcial
  - clausura
  - función-de-orden-superior
  - composición-de-funciones
  - estilo-sin-puntos
  - inyección-de-dependencias
---
# Currificación

## Resumen

La currificación transforma una función de varios argumentos, `f(a, b, c)`, en una secuencia de funciones de un argumento, `f(a)(b)(c)`. Cada llamada devuelve una función nueva que espera el siguiente argumento hasta que llega el último y se calcula el resultado. La recompensa es que puedes detenerte en cualquier punto de la cadena y obtener gratis una función especializada, lo que encaja muy bien en `map`, `filter` y los pipelines de composición que esperan funciones de un argumento.

## También conocido como

Schönfinkelización (Schönfinkelization), por Moses Schönfinkel, que usó la técnica en 1924, antes de que Haskell Curry la desarrollara más en la lógica combinatoria. El nombre «currying» suele atribuirse a Christopher Strachey.

## Intención

Hacer que cada función de varios argumentos se pueda usar como una función de un argumento, para que los argumentos de tipo configuración puedan fijarse antes, la función restante pueda pasarse a funciones de orden superior y componerse con otras, y la especialización no necesite ningún auxiliar extra.

## Problema

El servicio de agenda de una clínica tiene una función que revisa si una cita cabe en el calendario de un profesional de la salud:

```typescript
function fitsCalendar(calendar: Calendar, durationMinutes: number, start: Date): boolean {
  /* checks working hours, existing bookings, and buffers */
}
```

La página de reservas necesita mostrar cada espacio libre de 30 minutos de la Dra. Okafor hoy, y el proceso de reprogramación necesita cada espacio libre de 60 minutos a lo largo de una semana para varios profesionales. Ambos empiezan con una lista de horas de inicio candidatas y la filtran. Como `fitsCalendar` recibe tres argumentos y `filter` pasa uno, cada punto de llamada escribe un adaptador:

```typescript
const free30 = candidates.filter((start) => fitsCalendar(okafor, 30, start));
const free60 = candidates.filter((start) => fitsCalendar(calendar, 60, start));
```

Eso es tolerable una vez. En una base de código con docenas de funciones así (`formatMoney(locale, currency, cents)`, `hasPermission(policy, role, action)`, `priceFor(rateTable, zone, weight)`), los adaptadores de funciones flecha se multiplican, y el mismo paso de «fijar los primeros argumentos» se escribe a mano en cada lugar. Los adaptadores también oscurecen la intención: quien lee tiene que revisar en qué argumento cae el parámetro de la lambda.

## Contexto y fuerzas

- **Las funciones de orden superior esperan funciones unarias.** `map`, `filter`, `then` y `pipe` llaman a su argumento de función con un valor.
- **Los argumentos tienen vidas distintas.** Un calendario o una moneda se conocen temprano y cambian rara vez; una hora de inicio o un importe cambian en cada llamada.
- **La especialización debería ser barata.** Derivar «el revisor de 30 minutos para la Dra. Okafor» no debería requerir una función nueva con nombre cada vez.
- **El orden de los argumentos se vuelve una decisión de diseño.** La currificación solo ayuda si los argumentos con más probabilidad de fijarse van primero.
- **TypeScript y JavaScript no están currificados por defecto.** A diferencia de Haskell o F#, cada función recibe todos sus argumentos a la vez, así que la currificación es un estilo por el que optas, y tiene que convivir con el código ordinario.
- **La legibilidad varía según el equipo.** `f(a)(b)(c)` parece natural para alguien que escribe Haskell y raro para quien no.

## Solución

Escribe (o convierte) la función para que reciba su primer argumento y devuelva una función que recibe el siguiente, y así sucesivamente:

```typescript
const fitsCalendar = (calendar: Calendar) => (durationMinutes: number) => (start: Date): boolean => { /* ... */ };
```

Cada función intermedia recuerda los argumentos aportados hasta ahora mediante una [Clausura](../clausura/). Llamarla con todos los argumentos, `fitsCalendar(cal)(30)(start)`, da el mismo resultado que la versión sin currificar. Llamarla con algunos argumentos da una función especializada que puedes nombrar, guardar o pasar a otro sitio.

Ordena los parámetros del más estable al menos estable: la configuración y las dependencias primero, los datos al final. Esta convención de «datos al final» es lo que hace que las funciones currificadas se compongan: el argumento final y variable es el que fluye a través de un pipeline.

Los participantes son:

- **Función currificada**: una cadena de funciones de un argumento.
- **Función especializada**: el resultado de aplicar algún prefijo de los argumentos.
- **Auxiliar de currificación** (opcional): una [Función de orden superior](../función-de-orden-superior/) como `curry3` que convierte una función de varios argumentos existente a la forma currificada.
- **Consumidor**: una función de orden superior o un pipeline que llama a la función especializada con el argumento final.

### Currificación contra aplicación parcial

Las dos son fáciles de confundir porque a menudo se usan juntas. La currificación es una transformación de la forma de una función: convierte una función de `n` argumentos en `n` funciones anidadas de un argumento, y no fija ningún valor. La [Aplicación parcial](../aplicación-parcial/) es el acto de fijar algunos argumentos de una función para producir una función de los restantes. Llamar a una función currificada con su primer argumento es una aplicación parcial, que es por lo que la currificación hace que la aplicación parcial no cueste esfuerzo. Sin embargo, puedes aplicar parcialmente una función sin currificar directamente, con `bind` o un auxiliar `partial`, sin currificarla nunca.

## Estructura

```mermaid
flowchart LR
    F["fitsCalendar(calendar)(minutes)(start)"] --> C1["fitsCalendar(okafor)"]
    C1 -- "returns fn of minutes" --> C2["forOkafor(30)"]
    C2 -- "returns fn of start" --> C3["fits30(start)"]
    C3 -- "returns" --> R[boolean]
    C2 -. "passed to" .-> Filter["candidates.filter(fits30)"]
```

Cada caja es una llamada, y cada llamada devuelve una función hasta que llega el último argumento. La línea punteada muestra el uso típico: detenerse un paso antes y entregarle la función especializada a `filter`, que aporta el argumento final para cada candidato.

## Ejemplo

Primero, el dominio y una revisión de disponibilidad currificada. Los argumentos están ordenados por estabilidad: el calendario dura más que la duración, que dura más que cualquier hora de inicio individual.

```typescript
interface Booking { start: Date; end: Date }

interface Calendar {
  practitionerId: string;
  workdayStartHour: number; // local hour, 0..23
  workdayEndHour: number;
  bufferMinutes: number;
  bookings: readonly Booking[];
}

const MINUTE = 60_000;
const addMinutes = (date: Date, minutes: number) => new Date(date.getTime() + minutes * MINUTE);

export const fitsCalendar =
  (calendar: Calendar) =>
  (durationMinutes: number) =>
  (start: Date): boolean => {
    const end = addMinutes(start, durationMinutes);
    const closing = new Date(start);
    closing.setHours(calendar.workdayEndHour, 0, 0, 0);
    const withinHours = start.getHours() >= calendar.workdayStartHour && end <= closing;
    const clashes = calendar.bookings.some(
      (b) =>
        start < addMinutes(b.end, calendar.bufferMinutes) &&
        end > addMinutes(b.start, -calendar.bufferMinutes),
    );
    return withinHours && !clashes;
  };

export const candidateStarts = (day: Date, stepMinutes: number): Date[] => {
  const first = new Date(day);
  first.setHours(0, 0, 0, 0);
  return Array.from({ length: (24 * 60) / stepMinutes }, (_, i) => addMinutes(first, i * stepMinutes));
};
```

Al usarla, la especialización ocurre simplemente deteniéndose antes. Sin lambdas adaptadoras, y los nombres dicen para qué es cada función:

```typescript
const okafor: Calendar = {
  practitionerId: "pr-okafor",
  workdayStartHour: 9,
  workdayEndHour: 17,
  bufferMinutes: 10,
  bookings: [{ start: new Date("2026-12-14T10:00:00"), end: new Date("2026-12-14T11:00:00") }],
};

const forOkafor = fitsCalendar(okafor);
const okaforFits30 = forOkafor(30);
const okaforFits60 = forOkafor(60);

const day = new Date("2026-12-14T00:00:00");
const slots = candidateStarts(day, 15);

const free30 = slots.filter(okaforFits30);
const free60 = slots.filter(okaforFits60);
console.log(free30.map((d) => d.toTimeString().slice(0, 5)));
// ["09:00", "09:15", "11:15", "11:30", ..., "16:30"]
```

El primer espacio libre después de la reserva de las 10:00 es a las 11:15, porque el margen de 10 minutos empuja el inicio más temprano a las 11:10, y los candidatos son cada 15 minutos. El espacio de las 09:15 termina a las 09:45, lo que libra el borde del margen de las 09:50.

A menudo ya tienes funciones ordinarias de varios argumentos y no puedes cambiar sus firmas. Un auxiliar de currificación con tipos las convierte. Los auxiliares de aridad fija son más simples de tipar y de leer que un `curry` variádico completamente genérico:

```typescript
export const curry2 =
  <A, B, R>(fn: (a: A, b: B) => R) =>
  (a: A) =>
  (b: B): R =>
    fn(a, b);

export const curry3 =
  <A, B, C, R>(fn: (a: A, b: B, c: C) => R) =>
  (a: A) =>
  (b: B) =>
  (c: C): R =>
    fn(a, b, c);

// An existing, uncurried helper from the billing module.
function formatMoney(locale: string, currency: string, cents: number): string {
  return new Intl.NumberFormat(locale, { style: "currency", currency }).format(cents / 100);
}

const money = curry3(formatMoney);
const usd = money("en-US")("USD");
const eur = money("de-DE")("EUR");

const invoiceTotals = [12_500, 9_990, 450];
console.log(invoiceTotals.map(usd)); // ["$125.00", "$99.90", "$4.50"]
console.log(eur(12_500));            // "125,00 €"
```

`invoiceTotals.map(usd)` es seguro aquí porque `usd` recibe exactamente un parámetro, así que el índice y el array que `map` también pasa se ignoran. Si `usd` tuviera un segundo parámetro opcional, se colarían en él.

## Cuándo usarlo

- Funciones que reciben configuración o dependencias más datos, donde la configuración se fija mucho antes de que lleguen los datos: formateadores, validadores, reglas de precios, revisiones de permisos.
- Construir funciones especializadas para `map`, `filter`, `sort`, manejadores de eventos o pipelines de composición que esperan un argumento.
- Bibliotecas o módulos escritos en un estilo funcional consistente, con orden de argumentos de datos al final, donde la currificación es la convención de la casa.
- Código que compone mucho, donde las funciones currificadas con datos al final hacen que la [Composición de funciones](../composición-de-funciones/) y el [Estilo sin puntos](../estilo-sin-puntos/) funcionen sin adaptadores.

## Cuándo no usarlo

- La mayoría de las funciones de una base de código de TypeScript típica se llaman con todos sus argumentos a la vez. Currificarlas solo agrega paréntesis.
- Funciones con parámetros opcionales, valores por defecto, sobrecargas o parámetros rest. La currificación necesita un número fijo de argumentos para saber cuándo detenerse, y estas características lo difuminan.
- APIs públicas que consumen personas desarrolladoras que esperan firmas ordinarias. Las exportaciones currificadas sorprenden a quienes llaman y producen errores confusos cuando se llaman de la forma habitual (`fitsCalendar(cal, 30, start)` devuelve una función en silencio).
- Cuando necesitas fijar argumentos en medio o al final. La currificación solo fija un prefijo. La [Aplicación parcial](../aplicación-parcial/) con un auxiliar o una función flecha admite posiciones arbitrarias.
- Cuando la necesidad real es fijar una dependencia una vez para todo un módulo. La [Inyección de dependencias](../inyección-de-dependencias/) mediante un constructor o una fábrica es más clara para los colaboradores de vida larga.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Especialización deteniéndose antes, sin auxiliares extra | Llamar con todos los argumentos a la vez devuelve en silencio una función en lugar de un error |
| Encaja de forma natural en `map`, `filter` y los pipelines | Obliga a un orden de parámetros; el orden equivocado hace inútil la currificación |
| Anima a tener APIs con datos al final que se componen bien | Las trazas de la pila se llenan de funciones anidadas anónimas |
| Los tipos se mantienen precisos con auxiliares simples de aridad fija | Los tipos de un `curry` variádico genérico son complejos y ralentizan al verificador de tipos |
| Hace explícita la configuración en la forma de una función | Es poco familiar para muchas personas desarrolladoras de TypeScript; quienes revisan pueden encontrar raro `f(a)(b)(c)` |

La tensión central está entre la componibilidad y lo convencional. En Haskell o F#, cada función está currificada y el lenguaje está construido a su alrededor, así que no hay ninguna tensión. En TypeScript, la currificación es un dialecto. Da frutos dentro de los módulos donde las funciones se especializan y se componen de forma rutinaria, y cuesta claridad en las fronteras donde otro código espera firmas normales. Una regla práctica: currifica a propósito, dentro de módulos funcionales, con los datos al final; mantén sin currificar las funciones exportadas y muy usadas, y deja que quienes llaman las apliquen parcialmente cuando quieran.

## Notas de implementación

- **Ordena los argumentos por estabilidad.** Las dependencias y la configuración primero, los datos al final. Si te descubres queriendo fijar el último argumento, el orden está mal o necesitas la aplicación parcial en su lugar.
- **Prefiere los auxiliares de aridad fija.** `curry2` y `curry3` son fáciles de tipar y de entender. Los tipos de currificación variádica construidos con tipos condicionales e inferencia de tuplas funcionan, pero producen mensajes de error que pocas personas pueden leer.
- **Cuidado con `Function.length`.** Los auxiliares de currificación en tiempo de ejecución de bibliotecas como Lodash y Ramda usan el número de parámetros declarado de la función. Los parámetros por defecto y los rest no se cuentan, así que currificar esas funciones se detiene demasiado pronto.
- **Cuidado con la currificación laxa.** Bibliotecas como Ramda aceptan `f(a, b)(c)` y `f(a)(b, c)` además de `f(a)(b)(c)`. Esa flexibilidad es conveniente pero complica los tipos y deja pasar errores.
- **Evita los métodos currificados que usan `this`.** Cada función flecha anidada captura `this` de forma léxica, que normalmente es lo que quieres; una expresión `function` anidada no lo hace, que normalmente no es lo que quieres.
- **Nombra los resultados parciales.** Vale la pena nombrar `forOkafor` y `okaforFits30`. Una cadena como `fitsCalendar(okafor)(30)(start)` en línea en cada punto de llamada anula el propósito.
- **Pruebas.** Prueba la función completamente aplicada con entradas ordinarias. La currificación no agrega lógica propia, así que hay poco que probar más allá de una o dos revisiones de especialización.

## Usos conocidos

- Haskell, ML, OCaml y F# currifican cada función por defecto: una función «de dos argumentos» es una función que devuelve una función.
- Ramda currifica todas sus funciones automáticamente y pone los datos al final, específicamente para admitir la composición.
- Lodash proporciona `_.curry`, y su compilación `lodash/fp` ofrece versiones autocurrificadas y con datos al final de sus utilidades.
- El [cálculo lambda](https://en.wikipedia.org/wiki/Lambda_calculus), donde cada función recibe exactamente un argumento, depende de la currificación para expresar funciones de varios argumentos.
- fp-ts y Effect usan firmas currificadas con datos al final para la mayoría de sus operadores para que funcionen con sus funciones `pipe`.

## Patrones relacionados

- [Aplicación parcial](../aplicación-parcial/): fijar algunos argumentos para obtener una función de menos argumentos; la currificación la hace automática para los prefijos.
- [Clausura](../clausura/): el mecanismo que permite que cada paso currificado recuerde los argumentos anteriores.
- [Función de orden superior](../función-de-orden-superior/): una función currificada es una función que devuelve funciones.
- [Composición de funciones](../composición-de-funciones/): las funciones currificadas con datos al final entran directo en los pipelines.
- [Estilo sin puntos](../estilo-sin-puntos/): definir funciones sin nombrar su argumento de datos, lo que depende de la currificación.
- [Inyección de dependencias](../inyección-de-dependencias/): la forma orientada a objetos de fijar las dependencias de vida larga, a menudo más clara que los parámetros currificados para los servicios.

## Referencias y lecturas adicionales

- Wikipedia, «Currying». <https://en.wikipedia.org/wiki/Currying>
- Moses Schönfinkel, «Über die Bausteine der mathematischen Logik», *Mathematische Annalen* 92, 1924. <https://en.wikipedia.org/wiki/Moses_Sch%C3%B6nfinkel>
- Haskell B. Curry y Robert Feys, *Combinatory Logic*, volumen 1, North-Holland, 1958.
- Christopher Strachey, «Fundamental Concepts in Programming Languages», notas de clase, 1967; republicado en *Higher-Order and Symbolic Computation* 13, 2000.
- HaskellWiki, «Currying». <https://wiki.haskell.org/Currying>
- Scott Wlaschin, «Currying», F# for Fun and Profit. <https://fsharpforfunandprofit.com/posts/currying/>
- Brian Lonsdorf, *Professor Frisby's Mostly Adequate Guide to Functional Programming*, capítulo 4, «Currying». <https://github.com/MostlyAdequate/mostly-adequate-guide>
- Kyle Simpson, *Functional-Light JavaScript*, 2017, capítulo 3, «Managing Function Inputs». <https://github.com/getify/Functional-Light-JS>
- Documentación de Ramda. <https://ramdajs.com/docs/>
