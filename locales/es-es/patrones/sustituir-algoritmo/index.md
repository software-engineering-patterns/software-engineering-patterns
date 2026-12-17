---
title: Sustituir algoritmo
slug: sustituir-algoritmo
category: refactorings
kind: refactoring
summary: Reemplaza el cuerpo de una función con un algoritmo más claro o más simple que produce los mismos resultados, sin cambiar el nombre ni la firma de la función.
aliases:
  - Substitute Algorithm
tags:
  - refactoring
  - algorithms
  - readability
  - performance
related:
  - extraer-función
  - integrar-función
  - descomponer-condicional
  - reemplazar-bucle-con-pipeline
  - prueba-de-caracterización
  - reinventar-la-rueda
  - estrategia
  - optimización-prematura
---
# Sustituir algoritmo

## Resumen

Sustituir algoritmo reemplaza todo el cuerpo de una función con un [algoritmo](https://en.wikipedia.org/wiki/Algorithm) distinto que da las mismas respuestas. El nombre, los parámetros y el tipo de retorno se quedan igual; solo cambia el «cómo». Recurres a esta refactorización cuando te das cuenta de que hay una forma más simple de calcular el resultado, cuando una función de biblioteca ya hace el trabajo, o cuando el enfoque actual es demasiado lento o demasiado enrevesado para cambiarlo con seguridad. Es el movimiento más directo del catálogo *Refactoring* de Martin Fowler: en lugar de mejorar el código paso a paso, desechas el cuerpo antiguo y escribes uno nuevo.

## Motivación

La mayoría de las [refactorizaciones](https://en.wikipedia.org/wiki/Code_refactoring) son pasos pequeños y mecánicos que puedes aplicar sin pensar mucho en el problema que resuelve el código. Sustituir algoritmo es distinta. Te pide entender el problema lo suficiente para reconocer que existe una mejor solución, y después cambiarla por completo.

Hay algunas razones comunes para hacerlo:

- **Encontraste una forma más simple.** La primera versión de una función a menudo se escribe mientras su autor todavía está descubriendo el problema. En cuanto lo entiendes, un bucle anidado lleno de indicadores puede reducirse a una búsqueda en tabla, una ordenación o una sola pasada. El propio ejemplo de Fowler reemplaza una cadena de sentencias `if`, cada una buscando un nombre, con una lista y un solo `find`.
- **Una biblioteca ya lo hace.** La aritmética de fechas escrita a mano, la eliminación de duplicados, la agrupación o el relleno de cadenas casi siempre se pueden reemplazar con una llamada a la biblioteca estándar mejor probada que cualquier cosa que escribas hoy. Ver [Reinventar la rueda](../reinventar-la-rueda/).
- **El algoritmo ya no encaja con los datos.** Una comparación O(n²) que estaba bien para 50 registros se convierte en un incidente en producción con 50 000. Lo que corrige eso es un algoritmo distinto, no un ajuste al existente.
- **Estás a punto de cambiar el comportamiento.** Si el código actual está tan enredado que añadir el siguiente requisito es arriesgado, puede salir más barato reescribirlo con una forma que haga obvio el cambio, y después hacer el cambio como un paso aparte.

El consejo de Fowler en la segunda edición es descomponer primero. Una función grande y compleja es demasiado grande para sustituirla en un solo movimiento, y no vas a tener confianza en que el reemplazo sea equivalente. Usa [Extraer función](../extraer-función/) y [Descomponer condicional](../descomponer-condicional/) para partirla en piezas, y después sustituye el algoritmo de la pieza pequeña que lo merezca. La sustitución funciona mejor en una función lo bastante corta para tenerla en la cabeza y con un contrato claro.

La red de seguridad importa aquí más que en casi cualquier otra refactorización. Como estás escribiendo lógica nueva en lugar de mover líneas existentes, cada caso límite que gestionaba el código antiguo (a menudo por accidente) es algo que el código nuevo podría gestionar de otra forma. Las buenas pruebas, o una comparación directa de las salidas antigua y nueva, son lo que hace de esto una refactorización en lugar de una reescritura con esperanza incluida.

## Mecánica

1. **Reduce el objetivo.** Asegúrate de que el código que quieres reemplazar viva en una sola función con una entrada y una salida claras. Si no es así, extráelo primero. Cuanto más pequeña sea la función, más fácil es demostrar que el reemplazo es equivalente.
2. **Fija el comportamiento actual.** Asegúrate de que haya pruebas que cubran la función, incluidos los casos raros: entrada vacía, duplicados, empates, valores frontera y datos inválidos. Si el código es heredado y no tiene pruebas, escribe pruebas que sigan la [Prueba de caracterización](../prueba-de-caracterización/) y registren lo que de verdad hace hoy, no lo que crees que debería hacer.
3. **Escribe el algoritmo nuevo junto al antiguo.** Dale un nombre temporal, o conserva el cuerpo antiguo en una segunda función, para poder llamar a las dos. Prefiere primero la versión correcta más simple; optimiza solo si tienes una razón medida.
4. **Compara lo antiguo con lo nuevo.** Ejecuta las pruebas existentes contra la versión nueva. Después ve más allá: genera muchas entradas (al azar, o a partir de muestras de producción) y afirma que las funciones antigua y nueva coinciden en cada una. Esta verificación diferencial es la forma más rápida de encontrar casos límite para los que nadie escribió una prueba.
5. **Decide qué significa «lo mismo».** Si las salidas difieren solo en formas que los llamadores no pueden observar, como el orden de una colección sin orden, documéntalo y normaliza la comparación. Si difieren de una forma que los llamadores sí pueden observar, detente: o corriges el algoritmo nuevo o tratas la diferencia como un cambio de comportamiento deliberado en un commit aparte.
6. **Cambia el cuerpo.** Reemplaza el cuerpo antiguo con el nuevo, borra la función temporal y ejecuta toda la suite de pruebas. Haz commit.
7. **Conserva la prueba de comparación solo mientras sea útil.** En cuanto desaparece la implementación antigua, la prueba diferencial no tiene contra qué comparar. Convierte los casos límite que encontró en pruebas unitarias ordinarias.

## Ejemplo

Un servicio de reserva de salas de una empresa de coworking tiene una función que encuentra reservas dobles. Se escribió cuando cada sede tenía una docena de salas y unas cuantas docenas de reservas al día. Ahora se ejecuta cada noche sobre todas las sedes y tarda minutos.

```typescript
export interface Booking {
  id: string;
  roomId: string;
  start: Date;
  end: Date;
}

/** Returns every pair of bookings that overlap in the same room. */
export function findConflicts(bookings: readonly Booking[]): Array<[string, string]> {
  const conflicts: Array<[string, string]> = [];
  for (let i = 0; i < bookings.length; i++) {
    for (let j = i + 1; j < bookings.length; j++) {
      const a = bookings[i]!;
      const b = bookings[j]!;
      if (a.roomId === b.roomId) {
        if (a.start.getTime() < b.end.getTime() && b.start.getTime() < a.end.getTime()) {
          conflicts.push([a.id, b.id]);
        }
      }
    }
  }
  return conflicts;
}
```

El código es correcto, pero compara cada reserva con todas las demás, incluidas las de otras salas. Un mejor algoritmo agrupa las reservas por sala, ordena cada grupo por hora de inicio y lo recorre manteniendo una lista de reservas que siguen «activas». Solo las reservas activas pueden solaparse con la actual.

Antes de escribirlo, fija el comportamiento. Un par de pruebas centradas describen el contrato, y una prueba diferencial compara las versiones antigua y nueva con miles de entradas aleatorias. El orden dentro de cada par y el orden de los pares en el resultado no son parte del contrato (los llamadores los ponen en un conjunto), así que la comparación los normaliza.

```typescript
import { findConflicts as findConflictsOld } from "./conflicts-old.js";
import { findConflicts as findConflictsNew, type Booking } from "./conflicts.js";

function normalize(pairs: Array<[string, string]>): string[] {
  return pairs.map(([a, b]) => (a < b ? `${a}|${b}` : `${b}|${a}`)).sort();
}

function randomBookings(count: number): Booking[] {
  const day = Date.UTC(2026, 4, 4);
  return Array.from({ length: count }, (_, i) => {
    const startMinutes = Math.floor(Math.random() * 48) * 15;
    const lengthMinutes = Math.floor(Math.random() * 9) * 15; // 0 to 120, zero included on purpose
    return {
      id: `B${i}`,
      roomId: `R${Math.floor(Math.random() * 4)}`,
      start: new Date(day + startMinutes * 60_000),
      end: new Date(day + (startMinutes + lengthMinutes) * 60_000),
    };
  });
}

test("new conflict finder agrees with the old one", () => {
  for (let run = 0; run < 2_000; run++) {
    const bookings = randomBookings(Math.floor(Math.random() * 30));
    expect(normalize(findConflictsNew(bookings))).toEqual(normalize(findConflictsOld(bookings)));
  }
});
```

La primera versión del recorrido era así:

```typescript
// First attempt: fails the differential test.
for (const booking of sorted) {
  active = active.filter((other) => other.end.getTime() > booking.start.getTime());
  for (const other of active) conflicts.push([other.id, booking.id]);
  active.push(booking);
}
```

La prueba diferencial falló en pocas ejecuciones. La culpable fue una reserva de duración cero, donde `start` es igual a `end`. El código antiguo nunca la notificaba como conflicto, porque `a.start < b.end` es falso cuando `b` no tiene duración y empieza en el mismo momento que `a`. El primer recorrido sí la notificaba. ¿Una reserva de duración cero es un conflicto? Quizá no, pero decidirlo es una pregunta de producto, y esto es una refactorización. Así que el algoritmo nuevo conserva la regla antigua de forma explícita:

```typescript
export function findConflicts(bookings: readonly Booking[]): Array<[string, string]> {
  const conflicts: Array<[string, string]> = [];
  const byRoom = Map.groupBy(bookings, (booking) => booking.roomId);

  for (const roomBookings of byRoom.values()) {
    const sorted = roomBookings.toSorted((a, b) => a.start.getTime() - b.start.getTime());
    let active: Booking[] = [];

    for (const booking of sorted) {
      const start = booking.start.getTime();
      const end = booking.end.getTime();
      active = active.filter((other) => other.end.getTime() > start);
      for (const other of active) {
        if (other.start.getTime() < end) conflicts.push([other.id, booking.id]);
      }
      active.push(booking);
    }
  }
  return conflicts;
}
```

(`Map.groupBy` y `toSorted` necesitan una configuración `lib` de ES2023 o ES2024 en `tsconfig.json`; en objetivos más antiguos, un pequeño bucle de agrupación y `[...roomBookings].sort(...)` hacen el mismo trabajo.)

Los llamadores no cambian en absoluto:

```typescript
const tonight = await bookingRepository.findForDate(new Date("2026-05-04"));
const conflicts = findConflicts(tonight);
for (const [first, second] of conflicts) {
  await alerts.notifyFrontDesk(`Bookings ${first} and ${second} overlap`);
}
```

La versión nueva agrupa por sala en una pasada, ordena cada sala una vez y solo compara reservas cuyos rangos de tiempo podrían solaparse. Para una noche típica de miles de reservas repartidas entre cientos de salas, eso convierte millones de comparaciones en unos cuantos miles. El caso de duración cero ahora es una prueba unitaria con nombre, la prueba diferencial se puede retirar junto con el archivo antiguo, y si el equipo de producto decide después que las reservas de duración cero deberían entrar en conflicto, ese cambio es una condición en un lugar obvio.

Fíjate en el orden de las operaciones: la mejora de velocidad era la motivación, pero la corrección fue primero. Si hubieras cambiado el cuerpo y lo hubieras publicado, la diferencia de la duración cero habría salido como una alerta inexplicable en una recepción.

## Cuándo usarlo

- **Cuando ves una forma claramente más simple de calcular el mismo resultado.** Una secuencia de casos especiales que en realidad es una búsqueda en tabla, un bucle que en realidad es una llamada a biblioteca, o una solución recursiva que en realidad es una sola pasada.
- **Cuando una biblioteca estándar o una dependencia fiable ya lo implementa.** Reemplazar la ordenación, la agrupación, la aritmética de fechas o el análisis hechos a mano con la versión de la plataforma quita código que de otro modo tendrías que mantener.
- **Cuando la medición muestra que el algoritmo es el cuello de botella.** Un perfilador señala una función, y la corrección es una mejor [estructura de datos](https://en.wikipedia.org/wiki/Data_structure) o un mejor enfoque en lugar de microajustar el bucle existente.
- **Cuando necesitas cambiar el comportamiento de una función y la implementación actual se resiste.** Sustituye primero, sin cambiar el comportamiento, para que el siguiente cambio de funcionalidad sea pequeño y revisable.
- **Cuando la función es pequeña y está bien cubierta por pruebas.** Esa es la condición que hace seguro un cambio completo.

## Cuándo no usarlo

- **Cuando la función es grande y enredada.** Sustituir una función de 200 líneas en un solo movimiento es una reescritura, no una refactorización. Descomponla primero con [Extraer función](../extraer-función/), y después sustituye las partes que lo necesiten.
- **Cuando no puedes verificar la equivalencia.** Sin pruebas ni una forma de comparar las salidas antigua y nueva, no vas a saber de qué comportamientos accidentales dependen los llamadores. Escribe pruebas de caracterización antes de tocar nada.
- **Cuando «más simple» es cuestión de gustos.** Cambiar un bucle legible por una cadena densa de combinadores, o al revés, cuesta tiempo de revisión y añade riesgo sin mejorar nada. Usa [Reemplazar bucle con pipeline](../reemplazar-bucle-con-pipeline/) cuando el pipeline sea claramente más claro, y si no, déjalo en paz.
- **Cuando no hace falta el algoritmo más rápido.** Un algoritmo más ingenioso suele ser más difícil de leer. Si el actual es lo bastante rápido para datos realistas, el intercambio es malo. Ver [Optimización prematura](../optimización-prematura/).
- **Cuando en realidad quieres cambiar el comportamiento.** Corregir un bug y sustituir un algoritmo en el mismo commit hace que los dos sean más difíciles de revisar y de revertir. Hazlos como dos pasos separados.
- **Cuando necesitas algoritmos distintos en tiempo de ejecución.** Si la elección del algoritmo depende de la configuración, del tamaño de los datos o del cliente, lo que quieres es el patrón [Estrategia](../estrategia/), no una sustitución de una sola vez.

## Patrones relacionados

- [Extraer función](../extraer-función/): aísla el algoritmo en una función pequeña antes de sustituirlo.
- [Integrar función](../integrar-función/): a veces el algoritmo nuevo más claro sale de integrar primero los helpers que reparten una idea simple en varios lugares.
- [Descomponer condicional](../descomponer-condicional/): parte una condicional compleja en partes con nombre, lo que a menudo revela que una parte se puede reemplazar por completo.
- [Reemplazar bucle con pipeline](../reemplazar-bucle-con-pipeline/): una sustitución más estrecha y más mecánica que reescribe un bucle como un pipeline de colecciones sin cambiar la idea del algoritmo.
- [Reemplazar código en línea con llamada a función](../reemplazar-código-en-línea-con-llamada-a-función/): la prima más pequeña, donde un fragmento (en lugar de todo el cuerpo de una función) se reemplaza con una llamada a código que ya existe.
- [Prueba de caracterización](../prueba-de-caracterización/): las pruebas que registran el comportamiento actual para que puedas demostrar que la sustitución lo conservó.
- [Reinventar la rueda](../reinventar-la-rueda/): el antipatrón que esta refactorización suele curar, cambiando código propio por una implementación estándar.
- [Estrategia](../estrategia/): para cuando varios algoritmos tienen que coexistir y elegirse en tiempo de ejecución, en lugar de que uno reemplace a otro de forma permanente.
- [Optimización prematura](../optimización-prematura/): la razón para no sustituir un algoritmo legible por uno más rápido y más difícil sin una medición.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. Substitute Algorithm cierra el capítulo sobre encapsulamiento, con el consejo de descomponer antes de sustituir. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Substitute Algorithm», catálogo de Refactoring, refactoring.com. <https://refactoring.com/catalog/substituteAlgorithm.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1.ª edición (con Kent Beck, John Brant, William Opdyke y Don Roberts), Addison-Wesley, 1999. La entrada original, entre las refactorizaciones para componer métodos.
- Michael C. Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004. Las pruebas de caracterización y otras técnicas para fijar el comportamiento antes de cambiar una implementación.
- Koen Claessen y John Hughes, «QuickCheck: A Lightweight Tool for Random Testing of Haskell Programs», *Proceedings of the Fifth ACM SIGPLAN International Conference on Functional Programming (ICFP)*, 2000. El origen de las pruebas basadas en propiedades, la forma general de la verificación diferencial usada arriba. <https://doi.org/10.1145/351240.351266>
- Joshua Bloch, *Effective Java*, 3.ª edición, Addison-Wesley, 2018. El ítem «Know and use the libraries» defiende reemplazar los algoritmos escritos a mano con los estándar.
- Thomas H. Cormen, Charles E. Leiserson, Ronald L. Rivest y Clifford Stein, *Introduction to Algorithms*, 4.ª edición, MIT Press, 2022. Una referencia para los algoritmos que probablemente vas a sustituir.
- Alexander Shvets, «Substitute Algorithm», Refactoring.Guru. <https://refactoring.guru/substitute-algorithm>
- Wikipedia, «Test oracle». Contexto sobre cómo una prueba decide si una salida es correcta; en una prueba diferencial, la implementación antigua cumple ese papel. <https://en.wikipedia.org/wiki/Test_oracle>
