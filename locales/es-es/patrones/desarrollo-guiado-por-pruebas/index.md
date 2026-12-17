---
title: Desarrollo guiado por pruebas
slug: desarrollo-guiado-por-pruebas
category: testing
kind: pattern
summary: Escribe una prueba pequeña que falla antes del código que la hace pasar, y después limpia el diseño, en ciclos cortos y repetidos.
aliases:
  - TDD
  - Desarrollo con pruebas primero
  - Rojo-verde-refactorizar
  - Test-Driven Development
  - Test-First Development
  - Red-Green-Refactor
tags:
  - test-first
  - design
  - refactoring
  - extreme-programming
related:
  - desarrollo-guiado-por-el-comportamiento
  - pirámide-de-pruebas
  - preparar-actuar-afirmar
  - doble-de-prueba
  - pruebas-de-mutación
  - prueba-de-caracterización
  - mantenlo-simple
  - integración-continua
---
# Desarrollo guiado por pruebas

## Resumen

El desarrollo guiado por pruebas (TDD, por test-driven development) es una forma de escribir código en la que escribes una pequeña prueba automatizada para el siguiente trozo de comportamiento, la ves fallar, escribes solo el código suficiente para hacerla pasar y después mejoras el diseño mientras todas las pruebas siguen en verde. Repites este ciclo cada pocos minutos. Las pruebas son un subproducto; los productos principales son un diseño moldeado por su uso y la confianza para seguir cambiándolo.

## También conocido como

TDD. Desarrollo con pruebas primero (test-first development) o programación con pruebas primero, el nombre más antiguo que viene de [Extreme Programming](https://en.wikipedia.org/wiki/Extreme_programming). Rojo-verde-refactorizar (red-green-refactor), por el ritmo del ciclo.

## Intención

Guiar el diseño del código desde fuera, un ejemplo concreto a la vez, para que cada pieza de comportamiento quede especificada por una prueba antes de existir y el código se pueda [refactorizar](https://en.wikipedia.org/wiki/Code_refactoring) con seguridad en cualquier momento.

## Problema

A una desarrolladora de una empresa de alquiler de equipo le piden implementar los recargos por entrega tardía: un periodo de gracia de 30 minutos, después 5 $ por cada hora iniciada, con un tope de 40 $ por día. Escribe la función completa de una sola vez, unas cuarenta líneas con condiciones anidadas para días y horas, y después escribe unas cuantas pruebas. Las pruebas pasan a la primera, lo que se siente bien y demuestra poco: las pruebas escritas después del código tienden a confirmar lo que el código hace y no lo que debería hacer. Dos semanas después, a un cliente que devolvió una hidrolavadora exactamente 24 horas tarde se le cobran 40 $ más 5 $ por una «hora iniciada» de cero minutos. Corregirlo pone los nervios de punta, porque la función es difícil de leer y nadie está seguro de qué ramas ejercitan las pruebas.

Los problemas de fondo son el diseño y la retroalimentación. El código escrito antes de sus pruebas a menudo tiene dependencias escondidas (lee el reloj del sistema, habla con la base de datos), lo que lo hace incómodo de probar en absoluto. Y quien escribe cuarenta líneas entre ejecución y ejecución recibe retroalimentación sobre cuarenta líneas a la vez, lo que encarece localizar cada error.

## Contexto y fuerzas

- **La retroalimentación se encarece con la distancia.** Un error encontrado segundos después de cometerlo cuesta segundos; uno encontrado la semana siguiente cuesta una tarde.
- **Las pruebas escritas a posteriori están sesgadas.** Tienden a codificar lo que el código resulta que hace, incluidos sus bugs.
- **La facilidad de prueba y el buen diseño se solapan.** El código fácil de llamar desde una prueba normalmente tiene entradas explícitas, pocas dependencias escondidas y un propósito claro.
- **Refactorizar necesita una red de seguridad.** Sin pruebas rápidas, la gente deja de mejorar el código porque cada cambio es una apuesta.
- **Los pasos pequeños se sienten lentos.** Escribir primero la prueba, y el código más simple que la haga pasar, parece trabajo de más para quien mide líneas por hora.
- **No todo vale la pena especificarlo de entrada.** Los spikes exploratorios, el layout de la interfaz y los scripts desechables cambian demasiado rápido para que las pruebas se paguen.

## Solución

Trabaja en un ciclo cerrado de tres pasos, que Kent Beck describió en *Test-Driven Development: By Example*:

1. **Rojo.** Escribe una prueba pequeña para la siguiente pieza de comportamiento que quieres. Córrela y mírala fallar. Una prueba que nunca has visto fallar quizá no está probando nada.
2. **Verde.** Escribe el código más simple que haga pasar la prueba. Está permitido fijar la respuesta en el código; la siguiente prueba te obligará a generalizar.
3. **Refactorizar.** Con todas las pruebas en verde, mejora el diseño tanto del código de producción como del de prueba: quita la duplicación, nombra bien las cosas, extrae funciones. Ejecuta las pruebas después de cada cambio.

El resumen posterior de Beck, «Canon TDD», añade un paso antes del ciclo: mantén una **lista de pruebas** con los escenarios que esperas cubrir, elige uno y actualiza la lista conforme aprendes. Los participantes son:

- **Lista de pruebas**: una lista de pendientes viva con ejemplos, ordenada para que cada uno obligue a dar un paso pequeño y obvio.
- **Prueba**: un ejemplo ejecutable, normalmente con la forma de [Preparar-actuar-afirmar](../preparar-actuar-afirmar/), lo bastante pequeño para fallar exactamente por una razón.
- **Código de producción**: crece solo en respuesta a una prueba que falla.
- **Ejecutor de pruebas**: ejecuta toda la suite en segundos, para que puedas ejecutarla después de cada cambio.

Dos técnicas facilitan el paso a verde. *Fíngelo* (fake it): devuelve una constante que haga pasar la prueba. *Triangula*: añade un segundo ejemplo que la constante no pueda satisfacer, lo que obliga a escribir la lógica real. Cuando la implementación es obvia, simplemente escríbela.

## Estructura

```mermaid
stateDiagram-v2
    [*] --> PickTest: choose next item from test list
    PickTest --> Red: write a failing test
    Red --> Green: write the simplest code to pass
    Green --> Refactor: all tests pass
    Refactor --> Refactor: improve design, tests stay green
    Refactor --> PickTest: list not empty
    Refactor --> [*]: list empty
```

Cada vuelta del ciclo lleva minutos. Nunca estás a más de un paso pequeño del verde, así que cuando algo se rompe de forma inesperada, la causa está en las últimas líneas que escribiste. La refactorización ocurre de forma continua, en movimientos diminutos, en lugar de en un temido «sprint de limpieza».

## Ejemplo

Esta es la función de recargos por entrega tardía construida con TDD. La lista de pruebas al inicio:

- Devuelto a tiempo: sin recargo.
- Devuelto dentro del periodo de gracia de 30 minutos: sin recargo.
- 31 minutos tarde: una hora iniciada, 5 $.
- 2 horas 10 minutos tarde: tres horas iniciadas, 15 $.
- 9 horas tarde: con el tope de 40 $ por el día.
- 30 horas tarde: un día completo más seis horas, 70 $.
- Exactamente 24 horas tarde: 40 $, sin hora extra.

**Ciclo 1, rojo.** La primera prueba es trivial a propósito; fija el nombre y la firma de la función.

```typescript
// test/late-fee.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { lateFeeCents } from "../src/late-fee.js";

const due = new Date("2026-03-02T17:00:00Z");
const minutesAfterDue = (minutes: number) => new Date(due.getTime() + minutes * 60_000);

test("no fee when returned on time", () => {
  assert.equal(lateFeeCents(due, due), 0);
});
```

**Ciclo 1, verde.** `export function lateFeeCents(dueAt: Date, returnedAt: Date): number { return 0; }` pasa, y la prueba del periodo de gracia pasa sin cambios, lo cual está bien: documenta una regla.

**Ciclos 2 y 3.** La prueba de 31 minutos falla. Fingirlo con `return 500` después de una verificación de gracia pasa. La prueba de 2h10m triangula y obliga a hacer la aritmética real:

```typescript
// src/late-fee.ts, after cycle 3
export function lateFeeCents(dueAt: Date, returnedAt: Date): number {
  const lateMs = returnedAt.getTime() - dueAt.getTime();
  if (lateMs <= 30 * 60_000) return 0;
  return Math.ceil(lateMs / 3_600_000) * 500;
}
```

**Refactorizar.** Los números mágicos son reglas de negocio que el mostrador de alquileres quiere ajustar por sucursal, así que el paso de refactorización los nombra y los convierte en un parámetro de política con un valor predeterminado. Todas las pruebas siguen en verde.

**Ciclos 4 a 6.** La prueba de 9 horas falla (el código cobra 45 $) y añade un tope. La prueba de 30 horas falla (el tope se aplica a todo el periodo) y obliga a dividir el periodo en días completos y un día parcial. La prueba de exactamente 24 horas pasa de inmediato con ese diseño, lo que confirma que el bug del planteamiento del problema no puede ocurrir. Este es el código final:

```typescript
// src/late-fee.ts
const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

export interface LateFeePolicy {
  graceMinutes: number;
  hourlyFeeCents: number;
  dailyCapCents: number;
}

export const STANDARD_POLICY: LateFeePolicy = {
  graceMinutes: 30,
  hourlyFeeCents: 500,
  dailyCapCents: 4_000,
};

export function lateFeeCents(
  dueAt: Date,
  returnedAt: Date,
  policy: LateFeePolicy = STANDARD_POLICY,
): number {
  const lateMs = returnedAt.getTime() - dueAt.getTime();
  if (lateMs <= policy.graceMinutes * MINUTE_MS) return 0;

  const fullDays = Math.floor(lateMs / DAY_MS);
  const startedHours = Math.ceil((lateMs % DAY_MS) / HOUR_MS);
  const partialDayFee = Math.min(startedHours * policy.hourlyFeeCents, policy.dailyCapCents);
  return fullDays * policy.dailyCapCents + partialDayFee;
}
```

Y las pruebas que lo guiaron, cada una añadida en su propio ciclo:

```typescript
test("no fee within the grace period", () => {
  assert.equal(lateFeeCents(due, minutesAfterDue(30)), 0);
});

test("charges one started hour just after the grace period", () => {
  assert.equal(lateFeeCents(due, minutesAfterDue(31)), 500);
});

test("charges every started hour", () => {
  assert.equal(lateFeeCents(due, minutesAfterDue(130)), 1_500);
});

test("caps the fee for a single day", () => {
  assert.equal(lateFeeCents(due, minutesAfterDue(9 * 60)), 4_000);
});

test("charges full days at the cap plus started hours", () => {
  assert.equal(lateFeeCents(due, minutesAfterDue(30 * 60)), 7_000);
});

test("exactly one day late is one capped day", () => {
  assert.equal(lateFeeCents(due, minutesAfterDue(24 * 60)), 4_000);
});

test("stores can configure their own policy", () => {
  const generous = { graceMinutes: 120, hourlyFeeCents: 300, dailyCapCents: 2_000 };
  assert.equal(lateFeeCents(due, minutesAfterDue(119), generous), 0);
  assert.equal(lateFeeCents(due, minutesAfterDue(121), generous), 900);
});
```

Fíjate en la presión de diseño que aplicaron las pruebas. Como la primera prueba tenía que llamar a la función directamente, la función recibe `returnedAt` como parámetro en lugar de leer el reloj, lo que mantiene determinista cada prueba. Como el paso de refactorización ocurrió mientras el código era pequeño, la política se convirtió en datos antes de que nadie lo pidiera, y la función final es más corta que el original de cuarenta líneas sin pruebas.

## Cuándo usarlo

- Lógica de negocio con reglas claras y casos límite: precios, calendarios, elegibilidad, cálculos, máquinas de estados.
- Al corregir un bug: escribe primero una prueba que falle y lo reproduzca, después corrígelo, y el bug no podrá volver en silencio.
- Al diseñar la interfaz de un módulo nuevo, cuando quieres que las necesidades de quienes lo llaman le den forma.
- Código que esperas que cambie a menudo, donde una red de seguridad rápida se paga muchas veces.
- Programación en pareja o en grupo (mob programming), donde la lista de pruebas y el ritmo de rojo-verde mantienen alineado a un grupo.

## Cuándo no usarlo

- Spikes exploratorios cuyo propósito es aprender si algo es posible. Desecha el spike y desarrolla con pruebas la versión real.
- Layout visual y estilos, donde la «respuesta correcta» se juzga a simple vista. Las herramientas de snapshots visuales o la revisión manual encajan mejor.
- Pegamento delgado sobre un framework o un sistema externo sin lógica propia; una prueba de integración es la verificación más honesta.
- Código heredado sin pruebas que necesitas cambiar hoy: empieza con [Pruebas de caracterización](../prueba-de-caracterización/) para capturar el comportamiento actual, y después desarrolla con pruebas las partes nuevas.
- Como ritual. Si las pruebas reflejan cada método privado y se rompen con cada refactorización, estás probando la implementación, no guiando el comportamiento.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Retroalimentación rápida y precisa sobre cada cambio pequeño | Se siente más lento al principio; la recompensa llega después |
| Produce una suite de regresión exhaustiva como efecto secundario | Las pruebas acopladas a detalles de implementación se convierten en un lastre para refactorizar |
| Fomenta diseños pequeños, desacoplados y con parámetros explícitos | El abuso de simulados puede producir un diseño que solo existe para las pruebas |
| Hace de la refactorización algo rutinario y seguro | Requiere disciplina y práctica para mantener pequeños los pasos |
| Las pruebas documentan el comportamiento con ejemplos ejecutables | Por sí solo no asegura que construiste lo correcto para las personas usuarias |

La tensión central está entre la velocidad a corto plazo y la facilidad de cambio a largo plazo. TDD gasta un poco de tiempo en cada paso para que los cambios posteriores sean baratos; si el código nunca va a cambiar, esa inversión se desperdicia. Una segunda tensión vive dentro de la práctica: las pruebas deberían fijar el comportamiento con la firmeza suficiente para detectar regresiones, pero con la holgura suficiente para no resistirse a la refactorización. Las conversaciones de 2014 «Is TDD Dead?» entre Kent Beck, Martin Fowler y David Heinemeier Hansson son un buen recorrido por los lugares donde ese equilibrio sale mal, sobre todo por el uso intensivo de simulados.

## Notas de implementación

- **Mantén rápida la suite.** Si las pruebas unitarias tardan más de unos cuantos segundos, el ciclo se descompone. Mantén la E/S fuera de ellas; ver la [Pirámide de pruebas](../pirámide-de-pruebas/).
- **Prueba el comportamiento a través de las interfaces públicas.** Las pruebas que llaman a funciones auxiliares privadas se resisten a la refactorización.
- **Elige una escuela a propósito.** El estilo «clasicista» o de Detroit usa colaboradores reales donde es práctico y verifica el estado. El estilo «mockista» o de Londres, descrito en *Growing Object-Oriented Software, Guided by Tests* de Freeman y Pryce, trabaja de fuera hacia dentro y usa un [Doble de prueba](../doble-de-prueba/) para cada colaborador para descubrir interfaces. Ambos funcionan; mezclarlos sin pensar no.
- **Refactoriza también el código de prueba.** La preparación duplicada se convierte en constructores y funciones auxiliares; las aserciones poco claras se convierten en aserciones con nombre.
- **Haz commit en verde.** Los commits pequeños después de cada ciclo facilitan deshacer un giro equivocado.
- **Comprueba tus pruebas de vez en cuando.** Las [Pruebas de mutación](../pruebas-de-mutación/) muestran si las pruebas restringen el código tanto como crees. El código hecho con TDD suele puntuar bien, porque cada línea existe para pasar una prueba.
- **Distínguelo de BDD.** El [Desarrollo guiado por el comportamiento](../desarrollo-guiado-por-el-comportamiento/) surgió de TDD; cambia el vocabulario de «pruebas» a «comportamiento» y añade la colaboración con las personas del negocio sobre los ejemplos. TDD es una técnica de diseño para quien programa; BDD es la forma en que un equipo se pone de acuerdo sobre qué construir.

## Usos conocidos

- Kent Beck popularizó la práctica mediante Extreme Programming a finales de los años noventa y escribió el libro canónico en 2002.
- La familia de frameworks xUnit (SUnit, JUnit, NUnit y sus descendientes, incluido el `node:test` integrado de Node) creció junto con TDD.
- Steve Freeman y Nat Pryce describieron una variante de fuera hacia dentro guiada por simulados, construida sobre años de práctica en Londres.
- Muchos equipos usan TDD principalmente para corregir bugs: cada defecto recibe una prueba que falla antes de su corrección, incluso donde las funciones nuevas no se desarrollan con pruebas.

## Patrones relacionados

- [Desarrollo guiado por el comportamiento](../desarrollo-guiado-por-el-comportamiento/): una derivación de TDD centrada en el comportamiento y en un lenguaje compartido con el negocio.
- [Pirámide de pruebas](../pirámide-de-pruebas/): TDD llena de forma natural su base ancha con pruebas unitarias rápidas.
- [Preparar-actuar-afirmar](../preparar-actuar-afirmar/): la forma habitual de cada prueba escrita en el paso rojo.
- [Doble de prueba](../doble-de-prueba/): aísla la unidad que se prueba, central en el estilo mockista.
- [Pruebas de mutación](../pruebas-de-mutación/): miden lo bien que restringen el código las pruebas resultantes.
- [Prueba de caracterización](../prueba-de-caracterización/): el punto de partida cuando el código ya existe sin pruebas.
- [Mantenlo simple](../mantenlo-simple/): «lo más simple que podría funcionar» del paso verde lo aplica directamente.
- [Integración continua](../integración-continua/): depende de la suite rápida y fiable que produce TDD.

## Referencias y lecturas adicionales

- Kent Beck, *Test-Driven Development: By Example*, Addison-Wesley, 2002. <https://www.informit.com/store/test-driven-development-by-example-9780321146533>
- Kent Beck, «Canon TDD», Software Design: Tidy First?, 2023. <https://newsletter.kentbeck.com/p/canon-tdd>
- Kent Beck con Cynthia Andres, *Extreme Programming Explained: Embrace Change*, 2.ª edición, Addison-Wesley, 2004.
- Steve Freeman y Nat Pryce, *Growing Object-Oriented Software, Guided by Tests*, Addison-Wesley, 2009. <https://growing-object-oriented-software.com/>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «TestDrivenDevelopment», martinfowler.com, 2023. <https://martinfowler.com/bliki/TestDrivenDevelopment.html>
- Martin Fowler, Kent Beck y David Heinemeier Hansson, «Is TDD Dead?», martinfowler.com, 2014. <https://martinfowler.com/articles/is-tdd-dead/>
- Martin Fowler, «Mocks Aren't Stubs», martinfowler.com. <https://martinfowler.com/articles/mocksArentStubs.html>
- Wikipedia, «Test-driven development». <https://en.wikipedia.org/wiki/Test-driven_development>
