---
title: Trampolín
slug: trampolín
category: functional
kind: pattern
summary: Haz segura para la pila la recursión profunda o mutua haciendo que cada paso devuelva una descripción de la siguiente llamada, que luego ejecuta un pequeño ciclo, en lugar de llamarla directamente.
aliases:
  - Estilo con trampolín
  - Recursión segura para la pila
  - Trampoline
  - Trampolined Style
  - Stack-Safe Recursion
tags:
  - recursion
  - stack-safety
  - tail-calls
  - interpreters
related:
  - estilo-de-paso-de-continuaciones
  - evaluación-perezosa
  - mónada-libre
  - plegado
  - mónada
  - máquina-de-estados-finitos
  - clausura
  - intérprete
---
# Trampolín

## Resumen

Un trampolín convierte la recursión en iteración sin reescribir tu algoritmo como un ciclo. En lugar de llamar al siguiente paso, una función devuelve un pequeño valor que dice «llama a esto después» (un thunk) o «aquí está la respuesta». Un ciclo motor sigue rebotando: llama al thunk, mira lo que devuelve y repite hasta obtener una respuesta. La [pila de llamadas](https://en.wikipedia.org/wiki/Call_stack) nunca crece más allá de un par de marcos, así que la profundidad de la recursión la limita la memoria, no la pila.

## También conocido como

Estilo con trampolín (trampolined style), recursión segura para la pila (stack-safe recursion). Al motor a veces se le llama ciclo de ejecución o ciclo de rebote.

## Intención

Permitir que un programa escrito en estilo recursivo se ejecute a cualquier profundidad en un lenguaje o entorno de ejecución que no elimina las [llamadas de cola](https://en.wikipedia.org/wiki/Tail_call), reemplazando las llamadas directas con descripciones devueltas de las llamadas y ejecutándolas en un ciclo.

## Problema

Una empresa de pagos importa archivos de estados de cuenta bancarios. Cada registro es una línea de valores separados por comas, y algunos campos van entre comillas para poder contener comas y comillas escapadas. El analizador está escrito como una pequeña [máquina de estados finitos](https://en.wikipedia.org/wiki/Finite-state_machine) donde cada estado es una función: `inField` maneja los caracteres simples, `inQuoted` maneja los caracteres dentro de las comillas, `afterQuote` decide si una comilla terminó el campo o estaba escapada. Cada estado lee un carácter y llama al siguiente estado con el siguiente índice. El código es corto, refleja la especificación y las pruebas pasan.

Luego un banco envía un estado de cuenta donde un campo de nota contiene un adjunto en base64 de 400 KB. Cada carácter es una llamada anidada, y el analizador muere con `RangeError: Maximum call stack size exceeded`. El proceso de importación falla, se reintenta todo el lote, y vuelve a fallar.

Las funciones son recursivas de cola: el último acto de cada estado es llamar al siguiente estado. En un lenguaje con llamadas de cola adecuadas, esas llamadas reutilizarían el marco actual. La especificación ECMAScript 2015 sí exige llamadas de cola adecuadas en modo estricto, pero en la práctica solo JavaScriptCore de Safari las implementa; V8 (Node.js, Chrome) y SpiderMonkey (Firefox) no. La JVM, Python y Go tampoco eliminan las llamadas de cola en general.

Podrías reescribir el analizador como un gran ciclo `while` con una variable `state` y un `switch`. Eso funciona, pero la recursión mutua que hacía que el código se leyera como la especificación desaparece. El mismo problema aparece con la recursión que no es de cola: plegar un árbol profundamente anidado, evaluar una larga cadena de referencias entre reglas o recorrer una lista enlazada construida por una importación de datos que salió mal.

## Contexto y fuerzas

- **La recursión es la expresión natural.** Las máquinas de estados, los recorridos de árboles y los intérpretes se leen mejor como funciones que llaman a funciones.
- **La pila es pequeña y fija.** Un motor de JavaScript típico permite algo del orden de diez mil marcos, y el límite exacto varía según el motor, la plataforma y el tamaño del marco.
- **El tamaño de la entrada no está bajo tu control.** Los datos reales a veces son mucho más grandes o profundos que los datos de prueba.
- **La eliminación de llamadas de cola no es portable.** No puedes depender de que el entorno de ejecución la haga por ti.
- **El rendimiento importa, pero no a cualquier precio.** Asignar un thunk por paso es más lento que un ciclo escrito a mano, pero mucho más barato que un fallo.
- **El código debe seguir siendo probable y legible.** Una transformación mecánica es mejor que una reescritura ingeniosa que nadie puede revisar.

## Solución

Cambia el tipo de retorno de cada función recursiva. En lugar de devolver `A`, devuelve un `Trampoline<A>`, que es `done(value)` o `more(() => nextStep)`. Donde la función antes hacía una llamada de cola `f(x)`, ahora devuelve `more(() => f(x))`: la llamada se describe, no se hace. Una función `run` separada contiene un ciclo que desenvuelve los pasos `more` hasta llegar a `done`.

Cada rebote vuelve a `run` antes de que empiece el siguiente paso, así que la profundidad de la pila se mantiene constante. El costo es un objeto pequeño y una clausura por paso.

Para la recursión que no está en posición de cola (por ejemplo, «pliega los hijos, luego suma mi propio valor»), la forma simple no basta, porque el trabajo después de la llamada recursiva todavía tiene que recordarse. El trampolín general agrega un caso `flatMap` que significa «ejecuta esto, luego pásale el resultado a aquello». El ciclo de ejecución mantiene las continuaciones pendientes en una pila explícita asignada en el heap en lugar de la pila de llamadas. Esta forma general es una [Mónada](../mónada/), y Rúnar Bjarnason mostró en «Stackless Scala With Free Monads» que es una [Mónada libre](../mónada-libre/) sobre thunks.

Los participantes son:

- **Funciones de paso**: las funciones recursivas, reescritas para devolver `Trampoline<A>`.
- **Valores de trampolín**: `done`, `more` (un thunk suspendido) y opcionalmente `flatMap` (secuencia).
- **Ciclo de ejecución**: el motor que rebota hasta terminar y, en la forma general, gestiona una pila de continuaciones.

## Estructura

```mermaid
sequenceDiagram
    participant Caller
    participant Run as run loop
    participant Step as step function
    Caller->>Run: run(inField(line, 0))
    loop until done
        Run->>Step: call thunk
        Step-->>Run: more(next thunk)
    end
    Step-->>Run: done(fields)
    Run-->>Caller: fields
```

Quien llama le entrega un trampolín inicial a `run`. Cada iteración llama al thunk actual, que hace un paso de trabajo real y devuelve el siguiente thunk o el valor final. El control siempre devuelve al ciclo, así que la pila nunca se hace más profunda, sin importar cuántos pasos haya.

## Ejemplo

La forma simple maneja las llamadas de cola, incluida la recursión mutua. Aquí está el escáner de campos CSV del problema:

```typescript
type Bounce<A> = { readonly tag: "done"; readonly value: A } | { readonly tag: "more"; readonly next: () => Bounce<A> };

const done = <A>(value: A): Bounce<A> => ({ tag: "done", value });
const more = <A>(next: () => Bounce<A>): Bounce<A> => ({ tag: "more", next });

function bounce<A>(start: Bounce<A>): A {
  let current = start;
  while (current.tag === "more") current = current.next();
  return current.value;
}

interface ScanState { line: string; i: number; field: string; fields: string[] }

const emit = (s: ScanState): string[] => [...s.fields, s.field];

function inField(s: ScanState): Bounce<string[]> {
  if (s.i >= s.line.length) return done(emit(s));
  const ch = s.line[s.i];
  if (ch === ",") return more(() => inField({ ...s, i: s.i + 1, field: "", fields: emit(s) }));
  if (ch === '"' && s.field === "") return more(() => inQuoted({ ...s, i: s.i + 1 }));
  return more(() => inField({ ...s, i: s.i + 1, field: s.field + ch }));
}

function inQuoted(s: ScanState): Bounce<string[]> {
  if (s.i >= s.line.length) throw new SyntaxError("Unterminated quoted field");
  const ch = s.line[s.i];
  if (ch === '"') return more(() => afterQuote({ ...s, i: s.i + 1 }));
  return more(() => inQuoted({ ...s, i: s.i + 1, field: s.field + ch }));
}

function afterQuote(s: ScanState): Bounce<string[]> {
  if (s.i < s.line.length && s.line[s.i] === '"') {
    return more(() => inQuoted({ ...s, i: s.i + 1, field: s.field + '"' })); // escaped quote
  }
  return more(() => inField(s));
}

export const parseCsvLine = (line: string): string[] => bounce(inField({ line, i: 0, field: "", fields: [] }));

const memo = "x".repeat(400_000);
const record = parseCsvLine(`2026-03-04,ACME Ltd,"Invoice ""Q1"", paid",${memo}`);
console.log(record.length, record[2]); // 4 Invoice "Q1", paid
```

Las funciones de estado se leen exactamente igual que antes; solo `return f(s)` se volvió `return more(() => f(s))`. La línea de 400,000 caracteres ahora se analiza con una profundidad de pila de dos. (Un escáner de producción evitaría copiar `fields` en cada coma, pero el punto aquí es la seguridad de la pila.)

La recursión que no es de cola necesita la forma general. Piensa en un organigrama cuyo costo debe acumularse, donde un error de migración produjo una cadena de informes de 100,000 gerentes de profundidad:

```typescript
type Trampoline<A> =
  | { readonly tag: "done"; readonly value: A }
  | { readonly tag: "suspend"; readonly thunk: () => Trampoline<A> }
  | { readonly tag: "flatMap"; readonly source: Trampoline<unknown>; readonly f: (x: unknown) => Trampoline<A> };

const pure = <A>(value: A): Trampoline<A> => ({ tag: "done", value });
const suspend = <A>(thunk: () => Trampoline<A>): Trampoline<A> => ({ tag: "suspend", thunk });
const flatMap = <A, B>(source: Trampoline<A>, f: (a: A) => Trampoline<B>): Trampoline<B> =>
  ({ tag: "flatMap", source, f: f as (x: unknown) => Trampoline<B> });
const map = <A, B>(t: Trampoline<A>, f: (a: A) => B): Trampoline<B> => flatMap(t, (a) => pure(f(a)));

function run<A>(program: Trampoline<A>): A {
  let current: Trampoline<unknown> = program;
  const continuations: Array<(x: unknown) => Trampoline<unknown>> = [];
  for (;;) {
    if (current.tag === "suspend") {
      current = current.thunk();
    } else if (current.tag === "flatMap") {
      continuations.push(current.f);
      current = current.source;
    } else {
      const k = continuations.pop();
      if (!k) return current.value as A;
      current = k(current.value);
    }
  }
}

interface Employee { id: string; salaryCents: number; reports: readonly Employee[] }

// Reads like the naive recursive version, but never grows the call stack.
function totalCostCents(e: Employee): Trampoline<number> {
  return suspend(() =>
    e.reports.reduce<Trampoline<number>>(
      (soFar, report) => flatMap(soFar, (acc) => map(totalCostCents(report), (c) => acc + c)),
      pure(e.salaryCents),
    ),
  );
}

let chain: Employee = { id: "e-0", salaryCents: 100_000, reports: [] };
for (let n = 1; n < 100_000; n++) chain = { id: `e-${n}`, salaryCents: 100_000, reports: [chain] };

console.log(run(totalCostCents(chain))); // 10000000000
```

La versión ingenua, `e.salaryCents + sum(e.reports.map(totalCostCents))`, se desborda mucho antes de 100,000 niveles. La versión con trampolín usa memoria del heap proporcional a la profundidad y una cantidad constante de pila.

## Cuándo usarlo

- La profundidad de la recursión depende de una entrada que no controlas: archivos de las personas usuarias, datos importados, JSON profundamente anidado, cadenas largas de eventos.
- Tienes funciones mutuamente recursivas, como los estados de una máquina de estados o las reglas de un analizador de descenso recursivo, y quieres conservar esa estructura.
- Estás escribiendo un intérprete, un evaluador o un sistema de efectos cuyos programas pueden ejecutarse durante un número ilimitado de pasos.
- Tu entorno de ejecución no elimina las llamadas de cola (Node.js, los navegadores distintos de Safari, la JVM, Python).
- Estás portando código de un lenguaje con eliminación de llamadas de cola (Scheme, Haskell, OCaml) y quieres conservar su forma.

## Cuándo no usarlo

- La recursión es recursión de cola simple sobre una sola función. Un ciclo `while` es más corto, más rápido y más claro que un trampolín.
- La profundidad está acotada y es pequeña por construcción, como un árbol balanceado de tamaño conocido o un archivo de configuración con un límite de anidamiento fijo.
- El código está en un camino caliente donde asignar una clausura por paso se puede medir. Conviértelo a mano a un ciclo con una pila explícita.
- Tu lenguaje garantiza la eliminación de llamadas de cola (Scheme, y muchas implementaciones de lenguajes funcionales) u ofrece una anotación revisada (`tailrec` de Kotlin, `@tailrec` de Scala). Usa la facilidad nativa.
- El trabajo es asíncrono de todos modos. Cada `await` ya devuelve al bucle de eventos, así que una cadena de awaits no hace crecer la pila síncrona de la misma forma, aunque todavía puede hacer crecer la memoria.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| La profundidad de la recursión la limita el heap, no la pila | Una asignación (objeto y clausura) por paso lo hace más lento que un ciclo |
| Conserva la forma recursiva, parecida a la especificación, del código | Los tipos de retorno cambian en todas partes, lo que es invasivo en las bases de código grandes |
| Funciona para la recursión mutua, donde convertir a un ciclo es incómodo | Las trazas de la pila muestran el ciclo de ejecución, no la cadena de llamadas lógica |
| La forma general se compone como cualquier mónada | La forma general necesita conversiones forzadas o un sistema de tipos más rico para tiparse con precisión |
| Una transformación mecánica y que se puede revisar | Es fácil romperlo llamando a un paso directamente por accidente en lugar de devolverlo |

La tensión central está entre la expresividad y la eficiencia bruta. Un trampolín te permite conservar código recursivo que coincide con el problema, a costa de asignaciones e indirección. Un ciclo escrito a mano es más rápido pero a menudo menos claro, sobre todo para la recursión mutua y las llamadas que no son de cola, que te obligan a gestionar tú mismo una pila explícita. Usa un trampolín donde la corrección con entradas grandes importa y la estructura del código te ayuda a hacerlo bien, y mide antes de recurrir al ciclo.

## Notas de implementación

- **Nunca llames a una función de paso directamente desde otro paso.** Siempre devuelve `more(() => next(...))`. Una sola llamada directa reintroduce el crecimiento de la pila que solo aparece con entradas grandes. Una prueba con una entrada muy grande es la única protección confiable.
- **Distingue los thunks de los valores.** Si tu tipo de resultado pudiera ser en sí una función, la codificación simple de «devuelve una función para continuar» (como en `trampoline` de Clojure) se vuelve ambigua; una unión etiquetada evita esto.
- **Prefiere una biblioteca en producción.** Los sistemas de efectos como Cats Effect y Effect (TypeScript), y utilidades como `Eval` de Cats y `TailCalls` de Scala, implementan ciclos de ejecución seguros para la pila y manejan los casos límite.
- **Depuración.** Como la pila muestra solo el ciclo de ejecución, agrega un contador de pasos opcional o un gancho de rastreo a `run` al diagnosticar problemas.
- **Combínalo con CPS.** El [Estilo de paso de continuaciones](../estilo-de-paso-de-continuaciones/) convierte cada llamada en una llamada de cola; un trampolín luego hace seguras para la pila esas llamadas de cola. Muchos compiladores de lenguajes funcionales a C o JavaScript usan esta combinación.
- **Cuida la memoria.** La seguridad de la pila mueve la profundidad al heap. Una recursión que no es de cola de 10 millones de pasos todavía mantiene vivas 10 millones de continuaciones.

## Usos conocidos

- La función `trampoline` de Clojure existe porque la JVM carece de eliminación de llamadas de cola; la documentación de Clojure la recomienda para la recursión mutua.
- La biblioteca estándar de Scala proporciona `scala.util.control.TailCalls`, con `done`, `tailcall` y `result`.
- `Eval` de la biblioteca Cats y los ciclos de ejecución de `IO` de Cats Effect y de ZIO usan trampolines para mantener seguras para la pila las cadenas largas de `flatMap`.
- La clase de tipos `MonadRec` de PureScript, descrita en el artículo «Stack Safety for Free» de Phil Freeman, proporciona recursión monádica segura para la pila.
- Los compiladores que traducen Scheme u otros lenguajes con llamadas de cola a C han usado trampolines para implementar llamadas de cola adecuadas, una técnica que se discute junto con el enfoque «Cheney on the M.T.A.» de Henry Baker.

## Patrones relacionados

- [Estilo de paso de continuaciones](../estilo-de-paso-de-continuaciones/): convierte cada llamada en una llamada de cola; el trampolín hace que esas llamadas sean baratas para la pila.
- [Evaluación perezosa](../evaluación-perezosa/): el paso `more` de un trampolín es un thunk, el mismo cómputo diferido que los lenguajes perezosos usan en todas partes.
- [Mónada libre](../mónada-libre/): el trampolín general es la mónada libre sobre thunks, y los intérpretes de mónadas libres suelen usar trampolines.
- [Mónada](../mónada/): el `pure` y el `flatMap` del trampolín general lo hacen una mónada, así que se compone con el código monádico ordinario.
- [Plegado](../plegado/): los plegados de árboles profundos son una razón común para recurrir a un trampolín.
- [Máquina de estados finitos](../máquina-de-estados-finitos/): los estados escritos como funciones mutuamente recursivas son el caso de uso clásico del trampolín simple.
- [Clausura](../clausura/): cada paso suspendido es una clausura que captura los argumentos de la siguiente llamada.
- [Intérprete](../intérprete/): los intérpretes de lenguajes con recursión ilimitada necesitan un ciclo de evaluación seguro para la pila.

## Referencias y lecturas adicionales

- Steven E. Ganz, Daniel P. Friedman y Mitchell Wand, «Trampolined Style», *Proceedings of the ACM SIGPLAN International Conference on Functional Programming* (ICFP), 1999.
- Rúnar Óli Bjarnason, «Stackless Scala With Free Monads», 2012. <https://blog.higher-order.com/assets/trampolines.pdf>
- Phil Freeman, «Stack Safety for Free», 2015.
- Henry G. Baker, «CONS Should Not CONS Its Arguments, Part II: Cheney on the M.T.A.», *ACM SIGPLAN Notices*, 1995.
- Wikipedia, «Trampoline (computing)». <https://en.wikipedia.org/wiki/Trampoline_(computing)>
- Wikipedia, «Tail call». <https://en.wikipedia.org/wiki/Tail_call>
- ClojureDocs, «clojure.core/trampoline». <https://clojuredocs.org/clojure.core/trampoline>
- Documentación de la API de Scala, «scala.util.control.TailCalls». <https://www.scala-lang.org/api/current/scala/util/control/TailCalls$.html>
