---
title: Composición de funciones
slug: composición-de-funciones
category: functional
kind: pattern
summary: Construye una función nueva pasando la salida de una función a la entrada de la siguiente, para que los pasos pequeños se combinen en un pipeline.
aliases:
  - Componer
  - Tubería de funciones
  - Function Composition
  - Compose
  - Pipe
  - Function pipeline
tags:
  - functional-programming
  - pipelines
  - modularity
  - reuse
related:
  - función-pura
  - función-de-orden-superior
  - estilo-sin-puntos
  - tuberías-y-filtros
  - programación-orientada-a-rieles
  - decorador
  - reemplazar-bucle-con-pipeline
  - monoide
---
# Composición de funciones

## Resumen

La composición de funciones combina dos funciones en una tercera: aplica la primera y luego pasa su resultado a la segunda. Repite eso y obtienes un pipeline en el que cada paso es una función pequeña que se puede probar por separado y el todo se define listando los pasos en orden. En TypeScript compones con un auxiliar `pipe` o `flow`, o escribiendo llamadas anidadas, y el verificador de tipos confirma que la salida de cada paso encaje con la entrada del siguiente.

## También conocido como

Componer (compose), pipe, flow, tubería de funciones (function pipeline). En matemáticas la composición de `f` y `g` se escribe `g ∘ f`. Las bibliotecas difieren en la dirección: `compose(g, f)` aplica de derecha a izquierda, como en matemáticas, mientras que `pipe(f, g)` y `flow(f, g)` aplican de izquierda a derecha, en el orden de lectura.

## Intención

Expresar una transformación compleja como una secuencia ordenada de transformaciones simples, para que cada paso pueda nombrarse, probarse, reutilizarse y reordenarse de forma independiente, y la transformación completa sea visible de un vistazo.

## Problema

Un negocio de mayoreo acepta pedidos masivos como archivos CSV que suben los minoristas. Cada fila tiene que analizarse, recortarse y normalizarse (SKUs en mayúsculas, cantidades como enteros), revisarse contra reglas básicas, enriquecerse con los precios del catálogo y convertirse a la forma que espera el servicio de pedidos. La primera versión lo hacía en una sola función:

```typescript
function importRow(raw: string): OrderLineInput {
  const cols = raw.split(",");
  const sku = cols[0].trim().toUpperCase();
  const qty = parseInt(cols[1], 10);
  if (!sku || Number.isNaN(qty) || qty <= 0) throw new Error("bad row");
  const price = catalog[sku];
  if (price === undefined) throw new Error("unknown SKU");
  return { sku, quantity: qty, unitPriceCents: price, requestedBy: cols[2]?.trim() ?? "" };
}
```

Luego crecieron los requisitos. Un minorista envía puntos y comas en lugar de comas. Otro envía SKUs con espacios. Las cantidades mayores a 500 necesitan una bandera de aprobación manual. La misma normalización se necesita para los pedidos capturados en el formulario web, que se salta el paso de análisis del CSV. Cada cambio va a la mitad de una función que hace cinco trabajos, y reutilizar "normalizar, luego validar, luego ponerle precio" para el formulario web significa copiar líneas de ella. No hay forma de probar la normalización sin también escribir un CSV.

Los pasos siempre fueron ideas separadas. El código simplemente no tenía forma de decir "esto, luego esto, luego esto" más que escribiéndolos uno tras otro en un solo cuerpo.

## Contexto y fuerzas

- **Las transformaciones se descomponen de forma natural en pasos.** Analizar, normalizar, validar, enriquecer y dar formato son asuntos separados con razones separadas para cambiar.
- **Los pasos se reutilizan en distintas combinaciones.** El formulario web y la importación del CSV comparten la mayoría de los pasos, pero no todos.
- **El orden de lectura importa.** Un pipeline que se lee de arriba abajo es más fácil de seguir que llamadas anidadas que se leen de adentro hacia afuera.
- **Los tipos deben alinearse.** La salida de cada paso debe ser una entrada válida para el siguiente, y quieres que el compilador lo revise, no un error en tiempo de ejecución.
- **No todos los pasos son funciones simples de valor a valor.** Algunos pueden fallar, algunos son asíncronos y algunos necesitan configuración.
- **La descomposición excesiva lastima.** Doce funciones de una línea con nombres ingeniosos pueden ser más difíciles de leer que seis líneas honestas.

## Solución

Escribe cada paso como una función con una entrada y una salida. Luego combínalos con un auxiliar de composición que devuelva una función nueva:

- `compose(g, f)` devuelve `(x) => g(f(x))`.
- `pipe(f, g, h)` devuelve `(x) => h(g(f(x)))`, listando los pasos en el orden en que se ejecutan.

La composición funciona mejor con pasos que siguen el patrón [Función pura](../función-pura/): si cada paso es puro, la función compuesta es pura, y su comportamiento es la suma de sus partes. También es [asociativa](https://en.wikipedia.org/wiki/Associative_property): `pipe(pipe(f, g), h)` se comporta igual que `pipe(f, pipe(g, h))`. Eso significa que puedes agrupar pasos en sub-pipelines con nombre (`normalize`, `validate`) sin cambiar el comportamiento, que es lo que hace de la composición una herramienta de diseño y no solo sintaxis. Las funciones de un tipo a sí mismo, bajo la composición y con la función identidad como elemento neutro, forman un [Monoide](../monoide/), el nombre algebraico de "combinable, con un elemento neutro".

Los participantes son:

- **Pasos**: funciones unarias, cada una hace una transformación.
- **Operador de composición**: `pipe`, `flow` o `compose`, una [Función de orden superior](../función-de-orden-superior/) que recibe funciones y devuelve su combinación.
- **Función compuesta**: la función nueva, que nombras y llamas como cualquier otra.
- **Adaptadores**: pequeñas funciones que reacomodan las salidas o fijan argumentos extra (a menudo mediante la [Aplicación parcial](../aplicación-parcial/) o la [Currificación](../currificación/)) para que los pasos encajen.

La composición difiere de [Tuberías y filtros](../tuberías-y-filtros/), el patrón arquitectónico, en escala y en mecanismo: tuberías y filtros conecta componentes independientes, a menudo procesos, mediante flujos o colas, mientras que la composición de funciones ocurre dentro de un proceso mediante llamadas a funciones ordinarias. La idea es la misma; el costo y los modos de falla son muy distintos.

## Estructura

```mermaid
flowchart LR
    In["raw CSV line"] --> P[parseCsvLine]
    P --> N[normalize]
    N --> V[validate]
    V --> E["enrichWith(catalog)"]
    E --> Out["Result&lt;OrderLineInput&gt;"]
    subgraph importRow ["importRow = pipe(parseCsvLine, normalize, validate, enrichWith(catalog))"]
        P
        N
        V
        E
    end
```

Los datos fluyen de izquierda a derecha a través de cuatro pasos. La caja es la función compuesta: quienes llaman ven una función, `importRow`, de una línea en bruto a un resultado. El formulario web reutiliza `normalize`, `validate` y `enrichWith(catalog)` en un segundo pipeline que empieza con los campos del formulario en lugar del CSV.

## Ejemplo

Primero, un auxiliar `pipe` con tipos. TypeScript no puede expresar en una sola firma "cualquier número de funciones cuyos tipos se encadenen", así que las bibliotecas usan sobrecargas. Cinco pasos bastan para este ejemplo; las bibliotecas reales llegan más lejos.

```typescript
export function pipe<A, B>(ab: (a: A) => B): (a: A) => B;
export function pipe<A, B, C>(ab: (a: A) => B, bc: (b: B) => C): (a: A) => C;
export function pipe<A, B, C, D>(ab: (a: A) => B, bc: (b: B) => C, cd: (c: C) => D): (a: A) => D;
export function pipe<A, B, C, D, E>(
  ab: (a: A) => B, bc: (b: B) => C, cd: (c: C) => D, de: (d: D) => E,
): (a: A) => E;
export function pipe<A, B, C, D, E, F>(
  ab: (a: A) => B, bc: (b: B) => C, cd: (c: C) => D, de: (d: D) => E, ef: (e: E) => F,
): (a: A) => F;
export function pipe(...fns: Array<(x: any) => unknown>): (x: unknown) => unknown {
  return (x) => fns.reduce((acc, fn) => fn(acc), x);
}
```

Algunos pasos pueden fallar. En lugar de lanzar excepciones, cada paso devuelve un `Result`, y un pequeño auxiliar `andThen` eleva un paso que puede fallar para que se salte el trabajo una vez que un paso anterior falló. Esta es la idea detrás de la [Programación orientada a rieles](../programación-orientada-a-rieles/).

```typescript
type Result<T> = { ok: true; value: T } | { ok: false; error: string };
const ok = <T>(value: T): Result<T> => ({ ok: true, value });
const fail = <T = never>(error: string): Result<T> => ({ ok: false, error });

const andThen =
  <A, B>(step: (a: A) => Result<B>) =>
  (input: Result<A>): Result<B> =>
    input.ok ? step(input.value) : input;

interface RawLine { sku: string; quantity: string; requestedBy: string }
interface NormalizedLine { sku: string; quantity: number; requestedBy: string }
interface OrderLineInput extends NormalizedLine { unitPriceCents: number; needsApproval: boolean }

const parseCsvLine = (line: string): Result<RawLine> => {
  const cols = line.split(/[,;]/).map((c) => c.trim());
  return cols.length < 2 ? fail(`expected at least 2 columns, got ${cols.length}`)
    : ok({ sku: cols[0], quantity: cols[1], requestedBy: cols[2] ?? "" });
};

const normalize = (raw: RawLine): NormalizedLine => ({
  sku: raw.sku.replace(/\s+/g, "").toUpperCase(),
  quantity: Number(raw.quantity),
  requestedBy: raw.requestedBy.trim(),
});

const validate = (line: NormalizedLine): Result<NormalizedLine> =>
  !/^[A-Z0-9-]{3,20}$/.test(line.sku) ? fail(`invalid SKU "${line.sku}"`)
    : !Number.isInteger(line.quantity) || line.quantity <= 0 ? fail(`invalid quantity for ${line.sku}`)
    : ok(line);

const enrichWith =
  (catalog: ReadonlyMap<string, number>) =>
  (line: NormalizedLine): Result<OrderLineInput> => {
    const unitPriceCents = catalog.get(line.sku);
    return unitPriceCents === undefined
      ? fail(`unknown SKU ${line.sku}`)
      : ok({ ...line, unitPriceCents, needsApproval: line.quantity > 500 });
  };

const map =
  <A, B>(fn: (a: A) => B) =>
  (input: Result<A>): Result<B> =>
    input.ok ? ok(fn(input.value)) : input;
```

Ahora cada pipeline es una definición, no un procedimiento. La importación del CSV y el formulario web comparten la parte de en medio, y el compilador revisa cada unión:

```typescript
const catalog = new Map<string, number>([["TEA-OOLONG", 1_250], ["MUG-STONE", 1_800]]);

const checkAndPrice = pipe(validate, andThen(enrichWith(catalog)));

const importCsvLine = pipe(parseCsvLine, map(normalize), andThen(checkAndPrice));

const importFormLine = pipe(normalize, checkAndPrice);

console.log(importCsvLine("tea-oolong; 12; Dana"));
// { ok: true, value: { sku: "TEA-OOLONG", quantity: 12, requestedBy: "Dana", unitPriceCents: 1250, needsApproval: false } }
console.log(importCsvLine("MUG STONE,600"));
// { ok: false, error: "unknown SKU MUGSTONE" }
console.log(importFormLine({ sku: "mug-stone", quantity: "2.5", requestedBy: "Lee" }));
// { ok: false, error: "invalid quantity for MUG-STONE" }
```

Si olvidas `map(normalize)` en el pipeline del CSV, `pipe` no pasa la verificación de tipos, porque el siguiente paso espera un `Result<NormalizedLine>` y `parseCsvLine` produce un `Result<RawLine>`. La segunda salida también muestra por qué ayudan los pasos separados: el error de "MUG STONE" (¿los espacios deberían volverse guiones en lugar de desaparecer?) es una pregunta solo sobre `normalize`, y su prueba no necesita ni CSV ni catálogo.

## Cuándo usarlo

- Una transformación es por naturaleza una secuencia de pasos: analizar, normalizar, validar, enriquecer, dar formato, serializar.
- Los mismos pasos aparecen en varios flujos en distintas combinaciones.
- Quieres que cada paso se pueda probar como una pequeña [Función pura](../función-pura/) y que el flujo completo se lea como una lista.
- Procesamiento de datos sobre colecciones, donde una cadena de `map`, `filter` y `reduce` reemplaza un ciclo con acumuladores enredados (consulta [Reemplazar bucle con pipeline](../reemplazar-bucle-con-pipeline/)).
- Envolver funciones con comportamiento transversal: `pipe` sobre funciones envoltorio aplica varias capas al estilo del [Decorador](../decorador/) en un orden claro.

## Cuándo no usarlo

- Los pasos comparten mucho estado intermedio. Si el paso cuatro necesita salidas de los pasos uno, dos y tres, pasar una tupla o un objeto que crece a través de un pipeline es más torpe que una función con variables locales.
- El flujo se ramifica mucho según los resultados intermedios. Un pipeline es una línea; un árbol de decisiones se escribe mejor como código con sentencias `if`.
- La composición requeriría muchas funciones adaptadoras solo para que las formas encajen. Cuando los adaptadores superan en número a los pasos, la abstracción está peleando contra ti.
- El equipo no está familiarizado con el estilo y el pipeline no agrega nada sobre tres declaraciones `const` secuenciales, que también son composición y no necesitan auxiliar.
- Cadenas sin puntos tan escuetas que nadie puede saber qué fluye entre los pasos. Consulta [Estilo sin puntos](../estilo-sin-puntos/) para saber dónde está esa línea.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Cada paso es pequeño, tiene nombre y se puede probar solo | Indirección: el flujo está en una lista, la lógica está en otro lado |
| Los pipelines son fáciles de leer, reordenar y reutilizar | La inferencia de tipos batalla con los pasos genéricos; puedes necesitar anotaciones |
| La asociatividad te permite agrupar pasos en sub-pipelines con nombre con libertad | Depurar es más difícil: no hay variables locales que inspeccionar entre pasos |
| El compilador revisa cada conexión entre pasos | Los errores y los pasos asíncronos necesitan maquinaria extra (`Result`, pipe asíncrono) |
| Anima a tener funciones puras de un solo propósito | Las firmas sobrecargadas de `pipe` ponen un tope al número de pasos por llamada |

La tensión central está entre la claridad declarativa y la transparencia operativa. Un pipeline te dice qué pasa y en qué orden, lo que es excelente para entender y cambiar el diseño. Esconde los valores intermedios, lo que es inconveniente cuando estás depurando a las 2 a. m. Conserva ambas cosas: nombra tus pipelines intermedios para que la traza de la pila signifique algo, agrega un paso `tap` (una función que registra su entrada y la devuelve sin cambios) cuando necesites ver por dentro, y regresa a las sentencias `const` simples cuando un flujo tenga más decisiones que pasos.

## Notas de implementación

- **Prefiere de izquierda a derecha.** `pipe` y `flow` se leen en el orden de ejecución, que a la mayoría de los equipos les resulta más fácil que el `compose` matemático.
- **Mantén unarios los pasos.** La composición funciona sobre funciones de un argumento. Usa la [Aplicación parcial](../aplicación-parcial/) o una fábrica como `enrichWith(catalog)` para fijar la configuración de antemano.
- **Composición asíncrona.** Para los pasos que devuelven promesas, escribe un pipe asíncrono que espere cada paso, o usa una biblioteca como Effect o fp-ts que modele los efectos de forma explícita. Mezclar pasos síncronos y asíncronos en un `pipe` síncrono pasa promesas en silencio.
- **Manejo de errores.** O dejas que las excepciones se propaguen (simple, pero cualquier paso puede lanzar) o usas `Result` y auxiliares como `andThen` y `map` para que las fallas sean valores. No mezcles ambos dentro de un pipeline.
- **Atento al operador pipeline.** La propuesta del operador pipeline de TC39 (`|>`) haría de la composición sintaxis en lugar de código de biblioteca. Todavía no es parte del lenguaje, así que no dependas de ella sin un transpilador.
- **Depura con `tap`.** `const tap = <T>(fn: (x: T) => void) => (x: T): T => { fn(x); return x; };` te permite registrar entre pasos sin romper la cadena.

## Usos conocidos

- Los pipelines del shell de Unix, donde `|` compone programas que leen la entrada estándar y escriben la salida estándar, la composición más antigua de uso amplio en el software.
- `pipe` y `compose` de Ramda, `flow` y `flowRight` de Lodash, y `pipe` y `flow` de fp-ts.
- La utilidad `compose` de Redux, que se usa para combinar los potenciadores del store y el middleware.
- El operador `.` de Haskell y los operadores `>>` y `|>` de F#, que hacen de la composición parte de la sintaxis cotidiana.
- El método `pipe` de RxJS, que compone operadores sobre flujos observables.

## Patrones relacionados

- [Función pura](../función-pura/): la composición es más segura y predecible cuando cada paso es puro.
- [Función de orden superior](../función-de-orden-superior/): `pipe` y `compose` son funciones de orden superior.
- [Estilo sin puntos](../estilo-sin-puntos/): definir funciones puramente como composiciones, sin nombrar sus argumentos.
- [Tuberías y filtros](../tuberías-y-filtros/): la contraparte arquitectónica, que compone componentes independientes mediante flujos.
- [Programación orientada a rieles](../programación-orientada-a-rieles/): componer pasos que pueden fallar desviando los errores alrededor de los pasos restantes.
- [Decorador](../decorador/): componer envoltorios es la forma funcional de apilar decoradores.
- [Reemplazar bucle con pipeline](../reemplazar-bucle-con-pipeline/): la refactorización que convierte los ciclos en operaciones de colecciones compuestas.
- [Monoide](../monoide/): el álgebra que explica por qué agrupar pasos compuestos no cambia el comportamiento.

## Referencias y lecturas adicionales

- Wikipedia, "Function composition (computer science)". <https://en.wikipedia.org/wiki/Function_composition_(computer_science)>
- Wikipedia, "Function composition" (la operación matemática). <https://en.wikipedia.org/wiki/Function_composition>
- John Hughes, "Why Functional Programming Matters", *The Computer Journal* 32(2), 1989. <https://doi.org/10.1093/comjnl/32.2.98>
- Brian Lonsdorf, *Professor Frisby's Mostly Adequate Guide to Functional Programming*, capítulo 5, "Coding by Composing". <https://github.com/MostlyAdequate/mostly-adequate-guide>
- Scott Wlaschin, "Function composition", F# for Fun and Profit. <https://fsharpforfunandprofit.com/posts/function-composition/>
- Scott Wlaschin, *Domain Modeling Made Functional*, Pragmatic Bookshelf, 2018. Construye todo un flujo de toma de pedidos componiendo pasos con tipos. <https://pragprog.com/titles/swdddf/domain-modeling-made-functional/>
- Martin Fowler, "Replace Loop with Pipeline", catálogo de refactorizaciones. <https://refactoring.com/catalog/replaceLoopWithPipeline.html>
- TC39, propuesta "Pipe Operator (|>) for JavaScript". <https://github.com/tc39/proposal-pipeline-operator>
- Kyle Simpson, *Functional-Light JavaScript*, 2017, capítulo 4, "Composing Functions". <https://github.com/getify/Functional-Light-JS>
