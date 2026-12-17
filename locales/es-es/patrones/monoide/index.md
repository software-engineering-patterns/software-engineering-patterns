---
title: Monoide
slug: monoide
category: functional
kind: pattern
summary: Un tipo con una forma asociativa de combinar dos valores y un valor vacío que no cambia nada, lo que te permite fusionar cualquier número de valores en cualquier agrupación, en paralelo, de forma incremental o entre máquinas, y obtener siempre la misma respuesta.
aliases:
  - Combinable
  - Monoid
tags:
  - functional-programming
  - algebra
  - aggregation
  - parallelism
related:
  - plegado
  - reductor
  - mapreduce
  - tipo-de-datos-replicado-libre-de-conflictos
  - funtor-aplicativo
  - mónada
  - compuesto
  - funtor
---
# Monoide

## Resumen

Un monoide es un tipo junto con una operación de combinación y un valor vacío. Combinar debe ser [asociativo](https://en.wikipedia.org/wiki/Associative_property): `(a + b) + c` es igual a `a + (b + c)`. El valor vacío debe ser un [elemento neutro](https://en.wikipedia.org/wiki/Identity_element): combinarlo con cualquier cosa deja esa cosa sin cambios. Los números con la suma, las cadenas con la concatenación y las listas con la anexión son monoides, y también lo es cualquier registro cuyos campos sean monoides. Esas dos pequeñas reglas bastan para permitirte dividir el trabajo en partes, resumir cada parte en cualquier lugar y fusionar los resúmenes después con confianza.

## También conocido como

Combinable. Haskell llama a las operaciones `mempty` y `<>` (antes `mappend`); Cats y fp-ts las llaman `empty` y `combine` o `concat`. Un monoide sin el valor vacío es un [semigrupo](https://en.wikipedia.org/wiki/Semigroup).

## Intención

Describir cómo se fusionan los valores de un tipo, una sola vez, como un objeto pequeño y reutilizable, para que el código de agregación pueda ser genérico, paralelo, incremental y correcto sin importar cómo se agrupe o divida la entrada.

## Problema

Una empresa minorista con 400 tiendas quiere un panel de ventas: número de pedidos, ingresos, el pedido individual más grande y la hora de la primera y la última venta, por tienda, por región, por día y para el mes. La primera implementación carga cada pedido del rango seleccionado y los recorre en un bucle:

```typescript
let count = 0, revenue = 0, largest = 0, first = Infinity, last = -Infinity;
for (const o of orders) {
  count++;
  revenue += o.totalCents;
  largest = Math.max(largest, o.totalCents);
  first = Math.min(first, o.placedAt);
  last = Math.max(last, o.placedAt);
}
```

Esto está bien para una tienda en un día. Para el mes en todas las tiendas significa recorrer decenas de millones de filas en cada carga de página. La solución obvia es precalcular resúmenes diarios por tienda y combinarlos. Pero entonces el equipo escribe un segundo bucle, un poco distinto, que fusiona resúmenes, y un tercero que fusiona resúmenes regionales en un pool de workers. Uno de ellos inicializa `largest` en `undefined` en lugar de cero. Otro calcula el «valor promedio del pedido» por tienda y luego promedia los promedios, lo que da la respuesta equivocada siempre que las tiendas tienen números de pedidos distintos. Cada camino de fusión es su propio pedacito de aritmética con sus propios errores.

## Contexto y fuerzas

- **Los datos son demasiado grandes para una sola pasada.** Necesitas dividirlos por tiempo, shard o partición y resumir las partes.
- **Los resultados parciales deben fusionarse correctamente.** Los acumulados diarios deben sumar la cifra mensual; los resúmenes de los shards deben sumar el global.
- **La agrupación está fuera de tu control.** Los workers en paralelo, las ventanas de streaming y los reintentos combinan las piezas en agrupaciones arbitrarias.
- **Las entradas vacías ocurren.** Una tienda sin ventas hoy debe producir un resumen que no altere los totales.
- **Algunas estadísticas no se fusionan.** Los promedios, las medianas y los recuentos de distintos no pueden combinarse solo a partir de sus valores finales.
- **La lógica de fusión debería existir una sola vez.** Cada camino de agregación debería usar la misma definición.

## Solución

Define un `Monoid<A>` con dos miembros: `empty: A` y `concat(x: A, y: A): A`. Luego insiste en las dos leyes:

1. **Asociatividad.** `concat(concat(x, y), z)` es igual a `concat(x, concat(y, z))`.
2. **Identidad.** `concat(empty, x)` y `concat(x, empty)` son ambos iguales a `x`.

La asociatividad es lo que compra el paralelismo: puedes dividir una lista en cualquier punto, combinar cada parte de forma independiente y combinar los resultados, y la respuesta es la misma que una sola pasada de izquierda a derecha. La identidad es lo que compra la gestión segura de las particiones vacías y le da a cada [Plegado](../plegado/) un valor inicial.

Construye monoides más grandes a partir de otros más pequeños. Un registro cuyos campos son cada uno monoides es en sí un monoide, que combina campo por campo. Esa es la jugada clave: diseña el tipo del resumen para que cada campo se pueda fusionar, y todo el resumen se vuelve fusionable gratis.

Cuando una estadística no se fusiona directamente, guarda algo que sí lo haga. Un promedio no es un monoide, pero el par (suma, recuento) sí lo es, y el promedio se calcula al final. Los recuentos de distintos no son un monoide como enteros, pero los conjuntos con la unión sí, y también los bosquejos probabilísticos como HyperLogLog.

Los participantes son:

- **El tipo portador** `A`: el resumen que se fusiona.
- **`empty`**: el resumen neutro de nada.
- **`concat`**: la fusión asociativa.
- **Una función de elevación** que convierte un registro de entrada en un resumen de uno.
- **Un plegado** (`concatAll`) que fusiona cualquier número de resúmenes.

La conmutatividad (`concat(x, y)` es igual a `concat(y, x)`) es una propiedad separada y opcional. Las sumas y los máximos la tienen; la concatenación de cadenas no. Algunos sistemas distribuidos la necesitan porque no pueden controlar el orden de llegada.

## Estructura

```mermaid
flowchart TB
    O1["orders, store 17, day 1"] --> L1["summarize"]
    O2["orders, store 17, day 2"] --> L2["summarize"]
    O3["orders, store 42, day 1"] --> L3["summarize"]
    O4["orders, store 42, day 2"] --> L4["summarize"]
    L1 --> C1{"concat"}
    L2 --> C1
    L3 --> C2{"concat"}
    L4 --> C2
    C1 --> C3{"concat"}
    C2 --> C3
    C3 --> M["monthly summary, all stores"]
```

Cada hoja convierte los pedidos en bruto en un resumen usando la función de elevación y `concatAll`. Luego los resúmenes se fusionan por pares en un árbol. Como `concat` es asociativo, la forma del árbol no importa: puedes fusionar primero por tienda, primero por día o en el orden en que terminen los workers, y obtienes la misma cifra mensual. Los resúmenes diarios guardados pueden fusionarse otra vez mañana sin volver a leer un solo pedido.

## Ejemplo

Un pequeño kit de herramientas de monoides: la interfaz, algunas instancias primitivas, un combinador de registros y un plegado.

```typescript
interface Monoid<A> {
  readonly empty: A;
  concat(x: A, y: A): A;
}

const sum: Monoid<number> = { empty: 0, concat: (x, y) => x + y };
const max: Monoid<number> = { empty: -Infinity, concat: (x, y) => Math.max(x, y) };
const min: Monoid<number> = { empty: Infinity, concat: (x, y) => Math.min(x, y) };

// A record of monoids is a monoid, combined field by field.
function struct<A extends object>(fields: { [K in keyof A]: Monoid<A[K]> }): Monoid<A> {
  const keys = Object.keys(fields) as (keyof A)[];
  const build = (pick: <K extends keyof A>(k: K) => A[K]): A => {
    const out = {} as A;
    for (const k of keys) out[k] = pick(k);
    return out;
  };
  return {
    empty: build((k) => fields[k].empty),
    concat: (x, y) => build((k) => fields[k].concat(x[k], y[k])),
  };
}

const concatAll = <A>(m: Monoid<A>, values: Iterable<A>): A => {
  let acc = m.empty;
  for (const v of values) acc = m.concat(acc, v);
  return acc;
};
```

El resumen de ventas está diseñado para que cada campo se fusione. Fíjate en que guarda los ingresos y el número de pedidos, no el valor promedio del pedido:

```typescript
interface Order {
  storeId: string;
  totalCents: number;
  placedAt: number; // epoch milliseconds
}

interface SalesSummary {
  orders: number;
  revenueCents: number;
  largestOrderCents: number;
  firstSaleAt: number;
  lastSaleAt: number;
}

const SalesSummary: Monoid<SalesSummary> = struct<SalesSummary>({
  orders: sum,
  revenueCents: sum,
  largestOrderCents: max,
  firstSaleAt: min,
  lastSaleAt: max,
});

const summarize = (order: Order): SalesSummary => ({
  orders: 1,
  revenueCents: order.totalCents,
  largestOrderCents: order.totalCents,
  firstSaleAt: order.placedAt,
  lastSaleAt: order.placedAt,
});

const averageOrderCents = (s: SalesSummary): number | undefined =>
  s.orders === 0 ? undefined : Math.round(s.revenueCents / s.orders);
```

Un proceso nocturno escribe un resumen por tienda por día. El panel fusiona los resúmenes guardados, nunca los pedidos en bruto, y la respuesta es idéntica a un recorrido completo:

```typescript
const ordersByStoreDay: Order[][] = [
  [{ storeId: "17", totalCents: 4_500, placedAt: Date.parse("2026-05-01T09:12:00Z") },
   { storeId: "17", totalCents: 12_000, placedAt: Date.parse("2026-05-01T17:40:00Z") }],
  [{ storeId: "42", totalCents: 800, placedAt: Date.parse("2026-05-01T08:03:00Z") }],
  [], // store 99 was closed: its summary is SalesSummary.empty
];

const daily = ordersByStoreDay.map((orders) => concatAll(SalesSummary, orders.map(summarize)));
const month = concatAll(SalesSummary, daily);

console.log(month.orders, month.revenueCents, month.largestOrderCents, averageOrderCents(month));
// 3 17300 12000 5767

// Associativity in action: any grouping gives the same answer.
const [a, b, c] = daily;
console.log(
  JSON.stringify(SalesSummary.concat(SalesSummary.concat(a, b), c)) ===
    JSON.stringify(SalesSummary.concat(a, SalesSummary.concat(b, c))),
); // true
```

El mismo `concatAll` fusionaría los resúmenes de un pool de workers, de una ventana de streaming o de una caché de los acumulados de ayer. Hay una sola definición de «fusionar», y se prueba una sola vez.

## Cuándo usarlo

- Agregas conjuntos de datos grandes dividiéndolos en particiones, shards, intervalos de tiempo o lotes y fusionando los resultados parciales.
- Mantienes acumulados (por hora, por día, por mes) y quieres que los niveles superiores se calculen a partir de los inferiores en lugar de los datos en bruto.
- Quieres paralelizar una reducción de forma segura, o hacerla en streaming con ventanas que se fusionan.
- Fusionas capas de configuración, conjuntos de permisos, banderas de funcionalidad o errores de validación, y quieres una sola definición que se pueda probar de cómo se combinan dos capas.
- Necesitas un valor inicial para un [Plegado](../plegado/) o un [Reductor](../reductor/) y quieres que las entradas vacías se gestionen sin casos especiales.

## Cuándo no usarlo

- La operación no es asociativa. La resta, promediar los promedios finales y «la última escritura gana» sin un desempate fiable rompen las leyes y darán respuestas que dependen de la agrupación.
- No hay un valor vacío sensato. Usa un semigrupo (solo combinar) y gestiona el caso vacío de forma explícita, a menudo con un [Tipo opción](../tipo-opción/).
- Los datos caben cómodamente en memoria y se agregan exactamente en un lugar. Un bucle simple es más claro.
- La estadística es exacta y holística, como una mediana exacta o un percentil exacto sobre todos los datos, y ningún resumen fusionable es lo bastante preciso para el negocio. Necesitas los datos en bruto o un bosquejo aproximado que el negocio haya aceptado.
- Las fusiones deben respetar invariantes de negocio que abarcan varios valores (por ejemplo, un inventario que no puede volverse negativo). Una fusión de monoide no tiene forma de rechazar una combinación.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Resultados correctos con cualquier agrupación, así que la agregación paralela e incremental es segura | Te obliga a rediseñar los resúmenes (guardar suma y recuento, no el promedio) |
| Una sola definición pequeña de «fusionar», reutilizable en lotes, streaming y caché | El compilador no revisa las leyes; un `concat` no asociativo falla en silencio |
| Los registros de monoides son monoides, así que los resúmenes complejos se componen de partes simples | Los valores neutros como `Infinity` requieren cuidado al mostrarse o serializarse |
| `empty` gestiona las particiones vacías, sin casos especiales | Algunas estadísticas útiles solo tienen formas de monoide aproximadas |
| Hace posibles acumulados que evitan volver a recorrer los datos en bruto | El vocabulario es abstracto para quienes lo ven como «solo sumar cosas» |

La tensión central está entre la comodidad del número final y la fusionabilidad del intermedio. Los números que la gente quiere ver (promedios, tasas, percentiles) normalmente no son monoides. Los números que debes guardar para llegar ahí (sumas, recuentos, bosquejos) son menos amigables pero se fusionan perfectamente. Guarda la forma fusionable, deriva la forma amigable en el borde, y obtienes ambas.

## Notas de implementación

- **Prueba las leyes.** Genera valores aleatorios y revisa la asociatividad y la identidad con una herramienta de pruebas basadas en propiedades. La suma de punto flotante solo es aproximadamente asociativa, así que usa enteros (céntimos, no dólares) para el dinero.
- **Cuida los valores neutros.** `-Infinity` e `Infinity` son los neutros correctos para `max` y `min`, pero `JSON.stringify` los convierte en `null`. O los mapeas en la frontera de serialización o envuelves el campo en un tipo opcional cuyo valor vacío sea «ninguno».
- **Un tipo puede tener varios monoides.** Los números se combinan con la suma, el producto, el mínimo y el máximo. Pasa el monoide de forma explícita en lugar de asociarle uno al tipo.
- **Las funciones hacia un monoide forman un monoide.** Combinar dos funciones `(order) => Discount` punto por punto da una nueva, una forma elegante de fusionar políticas o reglas.
- **Los monoides conmutativos e idempotentes convergen.** Si `concat` además es conmutativo e idempotente (como la unión de conjuntos o el máximo), los duplicados y el reordenamiento no pueden cambiar el resultado. Esa es la base de los [Tipo de datos replicado libre de conflictos](../tipo-de-datos-replicado-libre-de-conflictos/) basados en estado.
- **Los errores y los registros también son monoides.** La acumulación de errores en un [Funtor aplicativo](../funtor-aplicativo/) y la fusión de registros en una [Mónada](../mónada/) escritora dependen ambas de uno.

## Usos conocidos

- La biblioteca Algebird de Twitter para Scala proporciona monoides para sumas, listas top-K, HyperLogLog, bosquejos Count-Min y filtros de Bloom, y es el motor del framework Summingbird, que ejecuta la misma agregación en sistemas por lotes y de streaming.
- Los combinadores de Hadoop MapReduce y `reduce` y `aggregate` de Apache Spark requieren que la función de combinación sea asociativa (y conmutativa para algunas operaciones), para que los resultados no dependan del particionamiento.
- Las clases de tipos `Semigroup` y `Monoid` de Haskell en `base`, usadas en todo el ecosistema.
- `Monoid` de Cats en Scala y `Monoid` de fp-ts en TypeScript.
- `Stream.reduce(identity, accumulator)` de Java documenta que el acumulador debe ser asociativo y que la identidad debe ser un elemento neutro, las leyes del monoide con otro nombre.

## Patrones relacionados

- [Plegado](../plegado/): el recorrido que consume un monoide; el monoide aporta el valor inicial y el paso de combinación.
- [Reductor](../reductor/): una función de paso `(state, input) => state`; cuando el estado y la entrada comparten un tipo y el paso es asociativo, es un monoide.
- [MapReduce](../mapreduce/): la fase map eleva los registros a resúmenes; la fase reduce los fusiona con un monoide.
- [Tipo de datos replicado libre de conflictos](../tipo-de-datos-replicado-libre-de-conflictos/): las réplicas convergen porque la fusión es asociativa, conmutativa e idempotente.
- [Funtor aplicativo](../funtor-aplicativo/): la validación acumuladora fusiona los errores con un monoide.
- [Mónada](../mónada/): la mónada escritora fusiona los registros con un monoide.
- [Compuesto](../compuesto/): una forma orientada a objetos de tratar un grupo como un individuo; un monoide le da la misma propiedad de «el todo es como una parte» a los valores.

## Referencias y lecturas adicionales

- Brent Yorgey, «The Typeclassopedia», *The Monad.Reader*, número 13, 2009. Incluye las clases Semigroup y Monoid y sus leyes. <https://wiki.haskell.org/Typeclassopedia>
- Brent A. Yorgey, «Monoids: Theme and Variations (Functional Pearl)», *Proceedings of the 2012 Haskell Symposium*, ACM, 2012.
- Jimmy Lin, «Monoidify! Monoids as a Design Principle for Efficient MapReduce Algorithms», arXiv, 2013.
- Oscar Boykin, Sam Ritchie, Ian O'Connell y Jimmy Lin, «Summingbird: A Framework for Integrating Batch and Online MapReduce Computations», *Proceedings of the VLDB Endowment*, 7(13), 2014.
- Marc Shapiro, Nuno Preguiça, Carlos Baquero y Marek Zawirski, «Conflict-free Replicated Data Types», *Stabilization, Safety, and Security of Distributed Systems* (SSS 2011), Lecture Notes in Computer Science 6976, Springer, 2011.
- Documentación de la biblioteca `base` de Haskell, «Data.Monoid». <https://hackage.haskell.org/package/base/docs/Data-Monoid.html>
- Documentación de Typelevel Cats, «Monoid». <https://typelevel.org/cats/typeclasses/monoid.html>
- Twitter, Algebird. <https://github.com/twitter/algebird>
- Wikipedia, «Monoid». <https://en.wikipedia.org/wiki/Monoid>
