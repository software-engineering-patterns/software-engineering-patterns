---
title: Estilo de paso de continuaciones
slug: estilo-de-paso-de-continuaciones
category: functional
kind: pattern
summary: Escribe funciones que nunca devuelven un resultado directamente, sino que reciben una función extra, la continuación, y la llaman con el resultado, haciendo del flujo de control un valor explícito.
aliases:
  - CPS
  - Continuation-Passing Style
tags:
  - control-flow
  - recursion
  - asynchrony
  - compilers
related:
  - trampolín
  - infierno-de-callbacks
  - futuro-y-promesa
  - función-de-orden-superior
  - clausura
  - mónada
  - programación-orientada-a-rieles
---
# Estilo de paso de continuaciones

## Resumen

En el [estilo de paso de continuaciones](https://en.wikipedia.org/wiki/Continuation-passing_style) (CPS, por sus siglas en inglés), una función no le devuelve su resultado a quien la llama. Recibe un argumento extra, la *continuación*, que es una función que representa «el resto del cómputo», y termina llamando a esa continuación con el resultado. Como «lo que pasa después» se vuelve un valor ordinario, puedes llamarlo después (asincronía), llamar a una de varias (salida temprana y manejo de errores), llamarlo desde un ciclo en lugar de la pila (recursión profunda) o no llamarlo en absoluto (cancelación).

## También conocido como

CPS. El estilo escrito directamente contra una API a menudo se llama simplemente «callbacks»; la convención `(err, result) => ...` de Node.js es CPS con una sola continuación que lleva ambos resultados.

## Intención

Hacer el flujo de control explícito y de primera clase, para que devolver, fallar, suspender y reanudar sean cosas que tu código hace llamando a funciones en lugar de cosas que el entorno de ejecución hace de forma implícita con la [pila de llamadas](https://en.wikipedia.org/wiki/Call_stack).

## Problema

Una empresa manufacturera le pone precio a sus productos acumulando una lista de materiales (BOM, por sus siglas en inglés). Una bicicleta terminada contiene un cuadro y dos ruedas; una rueda contiene un rin, un buje y 32 rayos; un buje contiene rodamientos; y así sucesivamente. El costo de un ensamble es su propio costo de mano de obra más el costo ponderado por cantidad de cada componente.

La función recursiva obvia, `cost(part) = part.labor + sum(cost(child) * quantity)`, es correcta y clara. Funciona bien para las bicicletas. Luego la empresa importa listas de materiales del sistema de gestión del ciclo de vida de productos de un proveedor, donde los productos configurables se modelan como largas cadenas de envoltorios «variant» de un solo componente. Algunas cadenas tienen decenas de miles de niveles de profundidad. La acumulación falla con `RangeError: Maximum call stack size exceeded`. El algoritmo es lineal, los datos caben en memoria y el programa de todos modos muere, porque el lenguaje mantiene un marco de pila por cada suma pendiente y la pila es pequeña.

Un segundo problema vive en el mismo servicio. Antes de que se publique un precio, pasa por un paso de aprobación: una revisión de margen que puede aprobar, rechazar o escalar a una persona. La primera versión devolvía un objeto de estado y cada quien llamaba escribía una escalera de `if` sobre el estado, a veces olvidando el caso de escalamiento.

Ambos problemas vienen de dejar implícito «lo que pasa después». La pila lo guarda en el primer caso; la escalera de `if` de quien llama lo reconstruye en el segundo.

## Contexto y fuerzas

- **La pila de llamadas es limitada.** Los motores de JavaScript te dan de miles a decenas de miles de marcos, no millones, y no eliminan de forma confiable las [llamadas de cola](https://en.wikipedia.org/wiki/Tail_call).
- **El código recursivo es la forma más clara** para los datos con forma de árbol. Reescribirlo como un ciclo manual con una pila explícita es propenso a errores.
- **Algunas operaciones tienen varios resultados** (aprobar, rechazar, escalar) que llevan cada uno a pasos siguientes distintos.
- **Algunos resultados llegan después.** La E/S termina después de que la llamada actual devolvió.
- **La legibilidad importa.** El CPS escrito a mano se anida profundamente y puede convertirse en un [Infierno de callbacks](../infierno-de-callbacks/).
- **Los compiladores necesitan una forma intermedia simple y explícita** donde cada valor intermedio tenga nombre y cada salto sea explícito.

## Solución

Dale a cada función un parámetro extra `k` de tipo `(result) => R` y, en lugar de `return x`, escribe `return k(x)`. Una función que llama a otra le pasa una continuación nueva que dice qué hacer con el resultado interno. Cada llamada es ahora una llamada de cola, porque no queda nada por hacer después de ella: el resto del trabajo vive en la continuación.

Varias técnicas útiles se construyen sobre esa única jugada:

- **Varias continuaciones.** Pasa una continuación por resultado, por ejemplo `onApproved`, `onRejected` y `onEscalated`. La función llamada elige cuál llamar; quien llama no puede olvidar un caso porque debe aportarlos todos.
- **Continuaciones asíncronas.** Llama a `k` después, desde la terminación de una E/S. Así es como funcionan las API basadas en callbacks.
- **Recursión segura para la pila.** Combina CPS con un [Trampolín](../trampolín/): en lugar de llamar directamente al siguiente paso, devuelve una descripción de él, y deja que un ciclo ejecute los pasos. El trabajo pendiente vive en clausuras de continuación en el heap, no en marcos de pila.
- **Compilación.** Traduce los programas fuente a CPS para que el orden de evaluación, los valores intermedios y las transferencias de control (excepciones, generadores, [call/cc](https://en.wikipedia.org/wiki/Call-with-current-continuation)) sean todos explícitos.

Los participantes son:

- **Función CPS**: recibe sus argumentos normales más una o más continuaciones.
- **Continuación**: una función que recibe un resultado y continúa el cómputo.
- **Continuación inicial**: la función parecida a la identidad que se aporta en el nivel superior y que convierte el mundo CPS de vuelta en un valor simple.
- **Motor** (opcional): un ciclo de trampolín o un bucle de eventos que invoca las continuaciones.

## Estructura

```mermaid
flowchart TD
    A["rollUp(bike, k0)"] --> B["rollUp(frame, k1)"]
    B -->|"k1(frameCost)"| C["rollUp(wheel, k2)"]
    C -->|"k2(wheelCost)"| D["k0(labor + frame + 2 x wheel)"]
    D --> E[[trampoline loop returns the value]]
```

Cada llamada le entrega a su hijo una continuación (`k1`, `k2`) que sabe cómo reanudar una vez que se conoce el costo del hijo. Ninguna llamada espera en la pila a que otra devuelva; en su lugar, la cadena de continuaciones, guardada como clausuras en el heap, registra el trabajo pendiente. El trampolín ejecuta repetidamente «el siguiente paso» hasta que aparece un valor final.

## Ejemplo

La acumulación en estilo directo, que es correcta pero no segura para la pila:

```typescript
interface BomLine { readonly part: Part; readonly quantity: number }
interface Part { readonly sku: string; readonly laborCents: number; readonly components: readonly BomLine[] }

function rollUpDirect(part: Part): number {
  let total = part.laborCents;
  for (const line of part.components) total += rollUpDirect(line.part) * line.quantity;
  return total;
}
```

La versión CPS, impulsada por un trampolín. Cada paso devuelve un valor final o un thunk para el siguiente paso:

```typescript
type Step<T> = { readonly done: true; readonly value: T } | { readonly done: false; readonly next: () => Step<T> };
type Cont<A, T> = (a: A) => Step<T>;

const done = <T>(value: T): Step<T> => ({ done: true, value });
const more = <T>(next: () => Step<T>): Step<T> => ({ done: false, next });

function runTrampoline<T>(step: Step<T>): T {
  while (!step.done) step = step.next();
  return step.value;
}

function rollUpK<T>(part: Part, k: Cont<number, T>): Step<T> {
  return sumLinesK(part.components, 0, 0, (componentsCents) => k(part.laborCents + componentsCents));
}

function sumLinesK<T>(lines: readonly BomLine[], index: number, acc: number, k: Cont<number, T>): Step<T> {
  const line = lines[index];
  if (line === undefined) return more(() => k(acc));
  return more(() =>
    rollUpK(line.part, (partCents) => sumLinesK(lines, index + 1, acc + partCents * line.quantity, k)),
  );
}

const rollUpCost = (root: Part): number => runTrampoline(rollUpK(root, (cents) => done(cents)));

// A supplier BOM: 100,000 levels of variant wrappers around a bearing.
let deep: Part = { sku: "BRG-6001", laborCents: 120, components: [] };
for (let i = 0; i < 100_000; i++) {
  deep = { sku: `VAR-${i}`, laborCents: 0, components: [{ part: deep, quantity: 1 }] };
}

console.log(rollUpCost(deep)); // 120
try {
  rollUpDirect(deep);
} catch (e) {
  console.log((e as Error).name); // "RangeError": stack overflow in direct style
}
```

El flujo de aprobación con una continuación por resultado. El tipo obliga a cada quien llama a decir qué pasa en cada caso:

```typescript
interface PriceProposal { sku: string; costCents: number; priceCents: number; proposedBy: string }

interface ApprovalHandlers<R> {
  approved: (p: PriceProposal) => R;
  rejected: (p: PriceProposal, reason: string) => R;
  escalated: (p: PriceProposal, approverRole: "pricing-manager" | "finance-director") => R;
}

function reviewPrice<R>(p: PriceProposal, k: ApprovalHandlers<R>): R {
  if (p.priceCents <= p.costCents) return k.rejected(p, "price at or below cost");
  const margin = (p.priceCents - p.costCents) / p.priceCents;
  if (margin < 0.1) return k.escalated(p, "finance-director");
  if (margin < 0.25) return k.escalated(p, "pricing-manager");
  return k.approved(p);
}

// One caller publishes; another only explains. Neither re-inspects a status object.
const publish = (p: PriceProposal) =>
  reviewPrice(p, {
    approved: (ok) => `published ${ok.sku} at ${ok.priceCents}`,
    rejected: (bad, reason) => `rejected ${bad.sku}: ${reason}`,
    escalated: (pending, role) => `queued ${pending.sku} for ${role}`,
  });

console.log(publish({ sku: "BIKE-ROAD-56", costCents: 61_000, priceCents: 89_900, proposedBy: "dana" }));
```

La acumulación todavía se lee como recursión, pero la pila de llamadas nunca crece más allá de unos cuantos marcos: el ciclo del trampolín llama a `next`, que devuelve de inmediato con el paso siguiente. La memoria que habría usado la pila ahora es una cadena de clausuras en el heap, que es mucho más grande.

## Cuándo usarlo

- Recursión profunda o sin límite sobre árboles, grafos o cadenas largas en un lenguaje sin eliminación garantizada de llamadas de cola, combinada con un trampolín.
- Una operación tiene varios resultados distintos y quieres que cada quien llama los maneje todos de forma explícita.
- Estás escribiendo un compilador, un intérprete o un generador de código; CPS es una representación intermedia estándar, y un intérprete en CPS puede implementar excepciones, generadores y salida temprana de forma sencilla.
- Necesitas capturar «el resto del cómputo» como un valor, para búsqueda con retroceso, corrutinas o flujos de trabajo reanudables.
- Te estás adaptando a una API basada en callbacks o la estás envolviendo y quieres entender su flujo de control con precisión.

## Cuándo no usarlo

- El código de aplicación asíncrono ordinario en TypeScript. Usa promesas y `async`/`await`, que el compilador y el entorno de ejecución convierten en continuaciones por ti, con mejor propagación de errores y trazas de la pila. Consulta [Futuro y promesa](../futuro-y-promesa/).
- La recursión poco profunda que nunca se acerca al límite de la pila. El estilo directo es más claro.
- Los flujos de éxito y falla de dos resultados donde un [Tipo resultado](../tipo-resultado/) con [Programación orientada a rieles](../programación-orientada-a-rieles/) es más fácil de componer y probar.
- El código que mantiene un equipo poco familiarizado con el estilo. El CPS escrito a mano es fácil de hacer mal de forma sutil (llamar a una continuación dos veces, o nunca) y difícil de revisar.
- Los caminos calientes donde asignar una clausura por paso dominaría el costo. Reescríbelo como un ciclo explícito con una pila manual.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| El flujo de control (devolver, fallar, suspender) se vuelve un valor de primera clase. | El código se anida y se invierte; quienes leen deben seguir las continuaciones en lugar de leer de arriba abajo. |
| Cada llamada es una llamada de cola, así que un trampolín hace segura para la pila la recursión profunda. | Asigna una clausura por paso; es más lento que la recursión directa o un ciclo. |
| Varias continuaciones obligan a quienes llaman a manejar cada resultado. | Es fácil llamar a una continuación dos veces u olvidar llamarla, sin ayuda del compilador. |
| Encaja de forma natural con las API asíncronas y los bucles de eventos. | El manejo de errores y las trazas de la pila son peores que con las promesas o las excepciones. |
| Forma intermedia estándar de los compiladores que hace explícito el orden de evaluación. | Poco idiomático en la mayor parte del código de aplicación moderno. |

La tensión central es poder contra legibilidad. CPS puede expresar cualquier flujo de control que quieras, que es por lo que los compiladores lo adoran y por lo que está debajo de las promesas, los generadores y las funciones `async`. Esa misma generalidad, escrita a mano, produce código difícil de leer y fácil de romper. Usa CPS donde su poder resuelve un problema concreto (profundidad de la pila, resultados múltiples, intérpretes) y deja que el lenguaje lo genere en todos los demás lugares.

## Notas de implementación

- **Tipar las continuaciones.** Haz del tipo de la respuesta final un parámetro genérico (`T` arriba) para que la misma función CPS funcione con cualquier continuación inicial.
- **Los trampolines deben rebotar.** Cada camino debe devolver un `Step` de inmediato. Si una continuación llama directamente a otra función CPS y esa función llama directamente a la siguiente continuación, la pila vuelve a crecer. Envuelve las llamadas recursivas en `more`.
- **Llama exactamente una vez.** Para el código sin retroceso, cada continuación debería llamarse exactamente una vez en cada camino. Agrega pruebas que cuenten las llamadas; una llamada doble en un flujo de aprobación puede publicar dos veces.
- **CPS asíncrono.** Los callbacks al estilo de Node.js reciben `(error, result)` como una sola continuación. Envuélvelos una vez con `util.promisify` o un `new Promise` y deja el CPS en la frontera.
- **Relación con las mónadas.** Las funciones CPS con un tipo de respuesta fijo forman la mónada de continuación. Las promesas son, a grandes rasgos, continuaciones que se guardan y se llaman como máximo una vez.
- **Compiladores.** *Compiling with Continuations* de Appel describe cómo el compilador Standard ML of New Jersey usa CPS como su lenguaje intermedio, y «Compiling with Continuations, Continued» de Kennedy revisa las ventajas y desventajas frente a alternativas como la forma normal A y la [forma de asignación única estática](https://en.wikipedia.org/wiki/Static_single-assignment_form).

## Usos conocidos

- Standard ML of New Jersey compila a través de una representación intermedia CPS, como describe Appel.
- Scheme expone las continuaciones directamente mediante `call-with-current-continuation`, y muchas implementaciones de Scheme usan CPS internamente.
- Las API centrales de Node.js usaban históricamente callbacks con el error primero, una convención CPS, antes de que se agregaran las variantes basadas en promesas.
- Los compiladores que implementan `async`/`await` y los generadores (por ejemplo, TypeScript al compilar hacia versiones anteriores de JavaScript) transforman las funciones en máquinas de estados que se reanudan mediante continuaciones.

## Patrones relacionados

- [Trampolín](../trampolín/): el ciclo motor que convierte CPS en iteración segura para la pila.
- [Infierno de callbacks](../infierno-de-callbacks/): el antipatrón de las continuaciones escritas a mano y profundamente anidadas en el código de aplicación.
- [Futuro y promesa](../futuro-y-promesa/): un valor que guarda continuaciones para después y es el reemplazo habitual del CPS asíncrono.
- [Función de orden superior](../función-de-orden-superior/): las funciones CPS son de orden superior por construcción.
- [Clausura](../clausura/): las continuaciones capturan el trabajo pendiente, y las variables que necesita, como clausuras.
- [Mónada](../mónada/): la mónada de continuación empaqueta la composición CPS detrás de `bind`.
- [Programación orientada a rieles](../programación-orientada-a-rieles/): un flujo de dos resultados expresado con valores de retorno en lugar de dos continuaciones.

## Referencias y lecturas adicionales

- Andrew W. Appel, *Compiling with Continuations*, Cambridge University Press, 1992.
- Gerald Jay Sussman y Guy L. Steele Jr., «Scheme: An Interpreter for Extended Lambda Calculus», MIT AI Memo 349, 1975. Introdujo el término «continuation-passing style».
- John C. Reynolds, «The Discoveries of Continuations», *Lisp and Symbolic Computation* 6, 1993.
- Gordon D. Plotkin, «Call-by-name, call-by-value and the lambda-calculus», *Theoretical Computer Science* 1(2), 1975.
- Daniel P. Friedman y Mitchell Wand, *Essentials of Programming Languages*, 3.ª edición, MIT Press, 2008. Capítulos sobre los intérpretes con paso de continuaciones y la transformación CPS.
- Andrew Kennedy, «Compiling with Continuations, Continued», *Proceedings of the 12th ACM SIGPLAN International Conference on Functional Programming* (ICFP), 2007.
- Documentación de Node.js, «JavaScript Asynchronous Programming and Callbacks». <https://nodejs.org/en/learn/asynchronous-work/javascript-asynchronous-programming-and-callbacks>
- Wikipedia, «Continuation-passing style». <https://en.wikipedia.org/wiki/Continuation-passing_style>
- Wikipedia, «Continuation». <https://en.wikipedia.org/wiki/Continuation>
