---
title: Descomponer condicional
slug: descomponer-condicional
category: refactorings
kind: refactoring
summary: Extrae la condición y cada rama de una sentencia if complicada a funciones con el nombre de su intención, para que la condicional se lea como un enunciado de la regla de negocio.
aliases:
  - Decompose Conditional
tags:
  - refactoring
  - conditionals
  - readability
  - functions
related:
  - extraer-función
  - consolidar-expresión-condicional
  - reemplazar-condicional-anidado-con-cláusulas-de-guarda
  - reemplazar-condicional-con-polimorfismo
  - extraer-variable
  - complejidad-condicional
  - función-larga
  - comentarios
---
# Descomponer condicional

## Resumen

Descomponer condicional toma una sentencia `if` cuya condición y ramas son difíciles de leer, y aplica [Extraer función](../extraer-función/) a cada parte: la condición se convierte en una función como `isPeakPeriod(start)`, y cada rama se convierte en una función como `peakCharge(session)`. La condicional que queda es corta y dice cuál es la regla en lugar de cómo se calcula. Martin Fowler la pone primero en el capítulo sobre simplificar la lógica condicional de *Refactoring*, y a menudo es el primer movimiento ante cualquier [condicional](https://en.wikipedia.org/wiki/Conditional_(computer_programming)) enredada.

## Motivación

La lógica condicional es una de las fuentes más comunes de complejidad en un programa. Una función que calcula un precio, decide si enviar una notificación o enruta una solicitud normalmente gasta la mayoría de sus líneas en verificaciones y en el trabajo que dispara cada verificación. El código te dice con precisión qué pasa en cada caso, pero rara vez te dice por qué.

Compara estas dos líneas:

```typescript
if (start.getUTCDay() !== 0 && start.getUTCDay() !== 6 && start.getUTCHours() >= 16 && start.getUTCHours() < 21) {
```

```typescript
if (isPeakPeriod(start)) {
```

La primera es correcta, y puedes averiguar qué significa en unos segundos. La segunda te lo dice de inmediato, y cuando la compañía eléctrica cambie la definición de las horas punta, hay un solo lugar con un nombre obvio donde cambiarla. Ese es todo el argumento de la refactorización: una condición larga mezcla la intención («¿es hora punta?») con la implementación (qué días y qué horas), y nombrarla separa las dos.

El mismo razonamiento se aplica a las ramas. Cuando cada lado de un `if` son varias líneas de aritmética, quien lee tiene que entender los dos lados para ver la forma de la decisión. Extraer cada lado a una función con el nombre de su propósito, como `peakCharge` y `offPeakCharge`, deja un esqueleto que puedes leer de un vistazo.

Señales típicas:

- Una condición que abarca varias líneas o combina más de dos o tres cláusulas con `&&` y `||`.
- Un comentario encima de un `if` que explica lo que significa la condición («las tardes entre semana son hora punta»). El comentario es el nombre que la función debería tener (ver [Comentarios](../comentarios/)).
- Ramas lo bastante largas como para que no puedas ver el `else` y el `if` en una sola pantalla.
- La misma condición repetida en varios lugares, a veces con pequeñas variaciones que pueden ser bugs.
- Una [Función larga](../función-larga/) donde las condicionales forman la mayor parte de su longitud.

Descomponer condicional está entre varias refactorizaciones de lógica condicional del catálogo de Fowler, y ayuda saber a cuál estás recurriendo. Descomponer condicional conserva la estructura de la decisión exactamente como está y solo añade nombres: una condición, dos ramas, la misma forma. [Consolidar expresión condicional](../consolidar-expresión-condicional/) cambia la estructura al fusionar varias verificaciones separadas que llevan al mismo resultado en una sola. [Reemplazar condicional anidado con cláusulas de guarda](../reemplazar-condicional-anidado-con-cláusulas-de-guarda/) cambia la estructura al sacar los casos especiales al principio como retornos anticipados. [Reemplazar condicional con polimorfismo](../reemplazar-condicional-con-polimorfismo/) quita por completo la condicional moviendo cada rama a una clase. Estas a menudo se aplican en secuencia: aplana con cláusulas de guarda, fusiona lo que va junto, y después descompón lo que queda para que cada condición restante tenga un nombre. Descomponer condicional es la más conservadora de las cuatro, por eso suele ser seguro hacerla primero y por eso rara vez requiere cambiar las pruebas.

Una prueba útil para saber si una descomposición funcionó es leer en voz alta la condicional que queda a alguien que conoce el negocio pero no el código. «Si la sesión empezó durante el periodo punta, cobra la tarifa punta; si no, cobra la tarifa fuera de punta» debería sonar como algo que esa persona diría. Si todavía tienes que traducir, los nombres aún no están bien.

## Mecánica

1. **Aplica [Extraer función](../extraer-función/) a la condición.** Ponle a la función el nombre de una pregunta o un predicado en el lenguaje del dominio: `isPeakPeriod`, `isEligibleForFreeShipping`, `requiresManualReview`. Una función que devuelve un booleano es un [predicado](https://en.wikipedia.org/wiki/Predicate_(mathematical_logic)), y su nombre debería leerse con naturalidad después de «if».
2. **Ejecuta las pruebas.**
3. **Aplica Extraer función a cada rama de la condicional.** Ponle a cada una el nombre de lo que produce o hace, no de su posición («thenBranch» no es un nombre).
4. **Ejecuta las pruebas.**
5. **Ordena el resultado.** Con ramas cortas, la sentencia `if` a menudo se convierte en una expresión [ternaria](https://en.wikipedia.org/wiki/Ternary_conditional_operator) o un solo return. Hazlo solo si se lee mejor.
6. **Haz commit.**

Si la condición es larga pero se usa una sola vez y solo de forma local, [Extraer variable](../extraer-variable/) es una alternativa más ligera que Extraer función para el paso 1: `const isPeak = ...;` nombra la condición sin crear una función nueva. Prefiere una función cuando la condición se reutiliza, cuando merece sus propias pruebas o cuando pertenece a otro objeto.

## Ejemplo

Una red de carga de vehículos eléctricos cobra cada sesión de carga por kilovatio-hora. Durante las horas punta (entre semana de 16:00 a 21:00 UTC) aplica una tarifa más alta y no hay cargo por inactividad; las sesiones fuera de punta usan una tarifa más baja más un cargo por minuto por quedarse conectado después de que la batería está llena.

```typescript
interface Tariff {
  peakRatePerKwh: number; // in cents
  offPeakRatePerKwh: number;
  idleFeePerMinute: number;
  idleGraceMinutes: number;
}

interface ChargingSession {
  stationId: string;
  start: Date;
  energyKwh: number;
  idleMinutes: number;
}

export function sessionCharge(session: ChargingSession, tariff: Tariff): number {
  let charge: number;
  const day = session.start.getUTCDay();
  const hour = session.start.getUTCHours();
  if (day !== 0 && day !== 6 && hour >= 16 && hour < 21) {
    charge = Math.round(session.energyKwh * tariff.peakRatePerKwh);
  } else {
    const billableIdle = Math.max(0, session.idleMinutes - tariff.idleGraceMinutes);
    charge =
      Math.round(session.energyKwh * tariff.offPeakRatePerKwh) +
      billableIdle * tariff.idleFeePerMinute;
  }
  return charge;
}
```

No es una función terrible. Pero la condición es un acertijo (¿qué son los días 0 y 6?), y la regla de negocio «punta contra fuera de punta» está enterrada en la aritmética.

**Paso 1: extrae la condición.** El predicado recibe un nombre del dominio. Mover las horas a constantes con nombre es un pequeño extra que sale de forma natural.

```typescript
const PEAK_START_HOUR_UTC = 16;
const PEAK_END_HOUR_UTC = 21;

function isWeekend(date: Date): boolean {
  const day = date.getUTCDay();
  return day === 0 || day === 6;
}

function isPeakPeriod(start: Date): boolean {
  const hour = start.getUTCHours();
  return !isWeekend(start) && hour >= PEAK_START_HOUR_UTC && hour < PEAK_END_HOUR_UTC;
}
```

**Paso 3: extrae cada rama.** Cada lado se convierte en una función que calcula un tipo de cargo.

```typescript
function peakCharge(session: ChargingSession, tariff: Tariff): number {
  return Math.round(session.energyKwh * tariff.peakRatePerKwh);
}

function offPeakCharge(session: ChargingSession, tariff: Tariff): number {
  const billableIdle = Math.max(0, session.idleMinutes - tariff.idleGraceMinutes);
  return Math.round(session.energyKwh * tariff.offPeakRatePerKwh) + billableIdle * tariff.idleFeePerMinute;
}
```

**Paso 5: ordena.** Con las dos ramas reducidas a una llamada, la variable mutable `charge` ya no tiene razón de existir, y un ternario enuncia la regla en una línea.

```typescript
export function sessionCharge(session: ChargingSession, tariff: Tariff): number {
  return isPeakPeriod(session.start) ? peakCharge(session, tariff) : offPeakCharge(session, tariff);
}

// Usage
const tariff: Tariff = { peakRatePerKwh: 45, offPeakRatePerKwh: 28, idleFeePerMinute: 40, idleGraceMinutes: 10 };

const commuterEvening: ChargingSession = {
  stationId: "SEA-0042",
  start: new Date("2026-05-13T17:30:00Z"), // Wednesday
  energyKwh: 32.5,
  idleMinutes: 25,
};
const saturdayMorning: ChargingSession = { ...commuterEvening, start: new Date("2026-05-16T09:00:00Z") };

console.log(sessionCharge(commuterEvening, tariff)); // 1463 (peak, no idle fee)
console.log(sessionCharge(saturdayMorning, tariff)); // 1510 (910 energy + 15 idle minutes x 40)
```

La función de nivel superior ahora se lee como la regla de negocio. Cada pieza además se puede probar por separado: puedes escribir una tabla de fechas para `isPeakPeriod` sin construir tarifas, y probar la aritmética del cargo por inactividad sin importar qué día es. Cuando la compañía eléctrica añada un periodo «intermedio» entre punta y fuera de punta, la estructura condicional es lo bastante visible como para que detectes el siguiente movimiento correcto, que podría ser una tercera rama o una búsqueda de periodos de tarifa.

## Cuándo usarlo

- **Cuando leer una condición cuesta esfuerzo.** Si tienes que simularla en la cabeza para entenderla, dale un nombre.
- **Cuando un comentario explica una condición o una rama.** Convierte el comentario en un nombre de función y borra el comentario.
- **Cuando las ramas son lo bastante largas como para esconder la forma de la decisión.** Extraerlas convierte la condicional en un esquema legible.
- **Cuando la misma condición aparece en varios lugares.** Un solo predicado con nombre quita la duplicación y el riesgo de que las copias se desvíen.
- **Cuando quieres probar la decisión por separado del trabajo.** Los predicados y las funciones de las ramas pueden tener cada uno pruebas unitarias centradas.
- **Como preparación para un cambio más grande,** como [Reemplazar condicional con polimorfismo](../reemplazar-condicional-con-polimorfismo/), que es más fácil en cuanto cada rama ya es una función.

## Cuándo no usarlo

- **Cuando la condición ya es clara.** `if (cart.items.length === 0)` no necesita convertirse en `if (isCartEmpty(cart))` a menos que la verificación se repita o tenga sutilezas. La extracción tiene un pequeño coste en indirección; gástalo donde compre entendimiento.
- **Cuando el problema real son varias condiciones que llevan al mismo resultado.** Fusiónalas primero con [Consolidar expresión condicional](../consolidar-expresión-condicional/), y después descompón la condición combinada si todavía es difícil de leer.
- **Cuando el problema real es el anidamiento.** Las sentencias `if` profundamente anidadas que existen para gestionar casos especiales se leen mejor como retornos anticipados. Usa primero [Reemplazar condicional anidado con cláusulas de guarda](../reemplazar-condicional-anidado-con-cláusulas-de-guarda/).
- **Cuando el mismo switch sobre un código de tipo aparece por todo el código.** Nombrar cada condición y cada rama ayuda localmente, pero la corrección duradera es [Reemplazar condicional con polimorfismo](../reemplazar-condicional-con-polimorfismo/). Ver [Switches repetidos](../switches-repetidos/).
- **Cuando no encuentras nombres honestos.** `checkCondition1` y `handleCaseA` esconden el código sin explicarlo. Si no entiendes la regla lo suficiente para nombrarla, pregúntale a alguien que sí antes de refactorizar.

## Patrones relacionados

- [Extraer función](../extraer-función/): la refactorización subyacente; Descomponer condicional es Extraer función aplicada a las partes de una condicional.
- [Extraer variable](../extraer-variable/): una forma más ligera de nombrar una condición que se usa una sola vez.
- [Consolidar expresión condicional](../consolidar-expresión-condicional/): fusiona varias verificaciones con el mismo resultado en una sola condición, que después a menudo descompones.
- [Reemplazar condicional anidado con cláusulas de guarda](../reemplazar-condicional-anidado-con-cláusulas-de-guarda/): aplana el anidamiento para que el camino principal destaque; complementa la descomposición.
- [Reemplazar condicional con polimorfismo](../reemplazar-condicional-con-polimorfismo/): el siguiente paso cuando las ramas varían por tipo y se repiten en el código.
- [Complejidad condicional](../complejidad-condicional/): el olor de código que esta refactorización atiende más directamente.
- [Función larga](../función-larga/): las condicionales largas son una causa frecuente de funciones largas.
- [Comentarios](../comentarios/): un comentario que explica una condición es un nombre de función disfrazado.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. El capítulo 10, «Simplifying Conditional Logic», abre con Decompose Conditional. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Decompose Conditional», catálogo de Refactoring, refactoring.com. <https://refactoring.com/catalog/decomposeConditional.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1.ª edición (con Kent Beck, John Brant, William Opdyke y Don Roberts), Addison-Wesley, 1999. La descripción original de la refactorización.
- Kent Beck, *Smalltalk Best Practice Patterns*, Prentice Hall, 1997. Los patrones Composed Method e Intention Revealing Selector que motivan nombrar las condiciones y las ramas.
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004. Refactorizaciones más grandes de la lógica condicional, incluida Replace Conditional Logic with Strategy.
- Steve McConnell, *Code Complete*, 2.ª edición, Microsoft Press, 2004. El capítulo 19, «General Control Issues», cubre las expresiones booleanas y cómo domar las condiciones complicadas.
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008. Consejos sobre encapsular las condicionales en funciones con buenos nombres.
- Wikipedia, «Cyclomatic complexity». Una medida de los caminos de decisión que añaden las condicionales. <https://en.wikipedia.org/wiki/Cyclomatic_complexity>
