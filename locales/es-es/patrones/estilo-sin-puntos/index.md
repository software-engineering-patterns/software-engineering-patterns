---
title: Estilo sin puntos
slug: estilo-sin-puntos
category: functional
kind: pattern
summary: Define funciones componiendo otras funciones, sin nombrar los argumentos sobre los que operan, para que una transformación de datos se lea como una secuencia de pasos.
aliases:
  - Programación tácita
  - Estilo sin sentido
  - Point-Free Style
  - Tacit Programming
  - Pointless Style
tags:
  - composition
  - higher-order-functions
  - readability
  - pipelines
related:
  - composición-de-funciones
  - currificación
  - aplicación-parcial
  - función-de-orden-superior
  - tuberías-y-filtros
  - reemplazar-bucle-con-pipeline
  - función-pura
  - interfaz-fluida
---
# Estilo sin puntos

## Resumen

El estilo sin puntos define una función como una combinación de otras funciones en lugar de describir lo que le pasa a un argumento con nombre. Donde el código con puntos dice `orders => sumTotals(filterPaid(orders))`, el código sin puntos dice `flow(filterPaid, sumTotals)`. Usado con mesura, convierte el procesamiento de datos en una lista legible de pasos con nombre. Llevado demasiado lejos, produce acertijos que nadie, incluida la persona autora un mes después, puede leer.

## También conocido como

[Programación tácita](https://en.wikipedia.org/wiki/Tacit_programming) (tacit programming), el nombre que se usa en las comunidades de APL y J. «Estilo sin sentido» (pointless style) es la broma cariñosa. Los «puntos» son los argumentos, un término prestado de la topología, donde las funciones mapean puntos de un espacio a otro.

## Intención

Expresar un cómputo como un pipeline de transformaciones con buenos nombres, para que quienes leen vean lo que se le hace a los datos en lugar de cómo los datos pasan por las variables, y para que las piezas se mantengan pequeñas y reutilizables.

## Problema

Un negocio de suscripciones calcula los ingresos mensuales por nivel de cliente para su tablero de finanzas. La primera versión es un ciclo:

```typescript
function revenueByTier(orders: Order[]) {
  const result: Record<string, number> = {};
  for (const order of orders) {
    if (order.status !== "paid") continue;
    if (order.currency !== "USD") continue;
    const tier = order.customer.tier;
    let total = 0;
    for (const line of order.lines) total += line.unitPriceCents * line.quantity;
    total -= order.discountCents;
    result[tier] = (result[tier] ?? 0) + total;
  }
  return result;
}
```

Funciona. Pero el equipo de finanzas ahora quiere que se resten los reembolsos, y el equipo de soporte quiere el mismo filtro de «pagado, en USD» para su informe de cancelaciones, y el equipo de crecimiento quiere totales por canal de adquisición en lugar de por nivel. Cada solicitud significa copiar el ciclo y editar su parte de en medio. La regla «el total neto de un pedido es líneas menos descuento» existe en cuatro copias ligeramente distintas. Las reglas de filtrado están enterradas en sentencias `continue`. Nada puede reutilizarse porque cada paso está soldado a las variables del ciclo que lo rodean.

Reescribir el ciclo con `filter`, `map` y `reduce` ayuda, y esa es la refactorización [Reemplazar bucle con pipeline](../reemplazar-bucle-con-pipeline/). El estilo sin puntos va un paso más allá: una vez que cada paso es una función con nombre, el pipeline mismo puede definirse sin mencionar nunca `orders`, y el pipeline se vuelve un valor reutilizable.

## Contexto y fuerzas

- **Las transformaciones se reutilizan.** «Solo pedidos pagados» y «total neto de un pedido» aparecen en muchos informes.
- **Los nombres llevan significado.** Un paso con buen nombre (`isSettled`, `netTotalCents`) se explica mejor que una expresión en línea.
- **Las variables intermedias agregan ruido.** Nombres como `filtered`, `grouped`, `tmp2` describen la plomería, no el dominio.
- **El orden de los argumentos y la aridad importan.** La composición necesita funciones de un argumento, así que los auxiliares de varios argumentos deben [currificarse](https://en.wikipedia.org/wiki/Currying) o aplicarse parcialmente, y los datos deben ir al final.
- **Quienes leen varían.** No todo el equipo lee los combinadores con fluidez, y el código se lee mucho con más frecuencia de lo que se escribe.
- **Las herramientas tienen límites.** La inferencia de TypeScript para la composición genérica es buena pero no perfecta, y los depuradores prefieren las variables con nombre a los pipelines anónimos.

## Solución

Construye funciones pequeñas de un solo propósito que reciban un argumento y devuelvan un resultado. Haz que los auxiliares que necesitan configuración devuelvan funciones así: `filter(isPaid)` devuelve una función que espera un arreglo. Luego define el comportamiento más grande componiendo esas funciones, normalmente con un `flow` de izquierda a derecha (también llamado `pipe` o `>>`) para que el código se lea en el orden en que se ejecuta. La definición final no menciona su argumento en absoluto.

Los participantes son:

- **Funciones del dominio**: funciones pequeñas, con nombre y ordinarias (con puntos) como `isPaid(order)` o `netTotalCents(order)`. El estilo sin puntos las compone; no requiere escribirlas sin puntos.
- **Combinadores**: auxiliares genéricos currificados como `filter`, `map`, `groupBy` y `sumBy` que reciben la configuración primero y los datos al final.
- **Operador de composición**: `flow` o `pipe`, que encadena funciones de un argumento en una sola función, la esencia de la [Composición de funciones](../composición-de-funciones/).
- **Pipeline**: la definición compuesta y sin argumentos que nombras, exportas, pruebas y reutilizas.

La regla práctica: sé sin puntos al nivel del pipeline, y con puntos dentro de los pasos siempre que un argumento con nombre haga más claro el paso.

## Estructura

```mermaid
flowchart LR
    In["Order[]"] --> F1["filter(isSettledUsd)"]
    F1 --> F2["groupBy(tierOf)"]
    F2 --> F3["mapValues(sumBy(netTotalCents))"]
    F3 --> Out["totals per tier, in cents"]
    subgraph revenueByTier ["revenueByTier = flow(...)"]
        F1
        F2
        F3
    end
```

El pipeline es un solo valor de función hecho de tres etapas. Los datos entran por la izquierda y fluyen a través de cada etapa. La definición de `revenueByTier` nombra las etapas y su orden, pero nunca los datos. Cambiar `groupBy(tierOf)` por `groupBy(channelOf)` produce el informe del equipo de crecimiento sin tocar nada más.

## Ejemplo

Un `flow` mínimo con tipos y un puñado de combinadores currificados con los datos al final. En los proyectos reales los importarías de una biblioteca como fp-ts, Effect, Remeda o Ramda.

```typescript
type Fn<A, B> = (a: A) => B;

export function flow<A, B>(ab: Fn<A, B>): Fn<A, B>;
export function flow<A, B, C>(ab: Fn<A, B>, bc: Fn<B, C>): Fn<A, C>;
export function flow<A, B, C, D>(ab: Fn<A, B>, bc: Fn<B, C>, cd: Fn<C, D>): Fn<A, D>;
export function flow<A, B, C, D, E>(ab: Fn<A, B>, bc: Fn<B, C>, cd: Fn<C, D>, de: Fn<D, E>): Fn<A, E>;
export function flow(...fns: Array<Fn<unknown, unknown>>): Fn<unknown, unknown> {
  return (input) => fns.reduce((value, fn) => fn(value), input);
}

export const filter = <T>(predicate: (t: T) => boolean) => (xs: readonly T[]): T[] => xs.filter(predicate);
export const map = <A, B>(f: (a: A) => B) => (xs: readonly A[]): B[] => xs.map(f);
export const sumBy = <T>(f: (t: T) => number) => (xs: readonly T[]): number => xs.reduce((sum, x) => sum + f(x), 0);

export const groupBy = <T, K extends string>(key: (t: T) => K) => (xs: readonly T[]): Partial<Record<K, T[]>> => {
  const groups: Partial<Record<K, T[]>> = {};
  for (const x of xs) (groups[key(x)] ??= []).push(x);
  return groups;
};

export const mapValues = <A, B>(f: (a: A) => B) => <K extends string>(record: Partial<Record<K, A>>): Partial<Record<K, B>> => {
  const out: Partial<Record<K, B>> = {};
  for (const k of Object.keys(record) as K[]) out[k] = f(record[k] as A);
  return out;
};

export const both = <T>(p: (t: T) => boolean, q: (t: T) => boolean) => (t: T): boolean => p(t) && q(t);
```

Las funciones del dominio son ordinarias, con puntos y con nombres del negocio:

```typescript
type Tier = "free" | "pro" | "enterprise";
type Channel = "organic" | "paid-search" | "partner";

interface OrderLine { sku: string; quantity: number; unitPriceCents: number }
interface Order {
  id: string;
  status: "draft" | "paid" | "refunded";
  currency: "USD" | "EUR";
  discountCents: number;
  customer: { id: string; tier: Tier; channel: Channel };
  lines: readonly OrderLine[];
}

const isPaid = (order: Order) => order.status === "paid";
const isUsd = (order: Order) => order.currency === "USD";
const tierOf = (order: Order) => order.customer.tier;
const channelOf = (order: Order) => order.customer.channel;
const lineTotalCents = (line: OrderLine) => line.unitPriceCents * line.quantity;
const netTotalCents = (order: Order) => sumBy(lineTotalCents)(order.lines) - order.discountCents;
```

Los informes ahora son pipelines sin puntos. Cada uno es una sola línea de intención, y los pasos compartidos se definen una vez:

```typescript
const settledUsd = filter(both(isPaid, isUsd));

export const revenueByTier = flow(settledUsd, groupBy(tierOf), mapValues(sumBy(netTotalCents)));
export const revenueByChannel = flow(settledUsd, groupBy(channelOf), mapValues(sumBy(netTotalCents)));
export const settledOrderIds = flow(settledUsd, map((o: Order) => o.id));

const orders: Order[] = [
  { id: "o-1", status: "paid", currency: "USD", discountCents: 500, customer: { id: "c-1", tier: "pro", channel: "organic" }, lines: [{ sku: "PLAN-PRO", quantity: 1, unitPriceCents: 4_900 }] },
  { id: "o-2", status: "paid", currency: "USD", discountCents: 0, customer: { id: "c-2", tier: "enterprise", channel: "partner" }, lines: [{ sku: "SEAT", quantity: 20, unitPriceCents: 3_000 }] },
  { id: "o-3", status: "refunded", currency: "USD", discountCents: 0, customer: { id: "c-3", tier: "pro", channel: "paid-search" }, lines: [{ sku: "PLAN-PRO", quantity: 1, unitPriceCents: 4_900 }] },
];

console.log(revenueByTier(orders));    // { pro: 4400, enterprise: 60000 }
console.log(revenueByChannel(orders)); // { organic: 4400, partner: 60000 }
console.log(settledOrderIds(orders));  // ["o-1", "o-2"]
```

Compara un lugar donde el estilo sin puntos lastima. Este clásico de JavaScript es sin puntos y está mal:

```typescript
const quantities = ["10", "10", "10"].map(parseInt);
// [10, NaN, 2]: map passes (value, index), and parseInt reads index as the radix
const fixed = ["10", "10", "10"].map((s) => Number.parseInt(s, 10)); // [10, 10, 10]
```

El callback recibió más argumentos de los que su autor imaginó. Cuando la aridad de una función o el significado de los parámetros extra no es obvio, nombra el punto.

## Cuándo usarlo

- Transformas colecciones o flujos a través de varios pasos, y los pasos se reutilizan entre funcionalidades.
- Ya tienes funciones del dominio pequeñas y con buenos nombres y quieres ensamblarlas sin variables de plomería.
- Defines pipelines reutilizables: cadenas de validación, pasos de limpieza de datos, constructores de informes, pilas de middleware, cadenas de operadores de RxJS.
- Tu equipo se siente cómodo con `pipe`/`flow` y los auxiliares currificados con los datos al final, o usas una biblioteca que los proporciona.
- La definición resultante se lee como una oración de verbos del dominio.

## Cuándo no usarlo

- Deshacerte del argumento requiere combinadores como `flip`, `converge` o composiciones anidadas de composiciones. Si tienes que pensar mucho para ver a dónde van los datos, quienes leen también.
- La función usa su argumento en varios lugares (`order => order.total > limitFor(order.customer)`). Nombrar `order` es más claro que cualquier truco con combinadores.
- Pasas una función de biblioteca o integrada cuyos parámetros extra no controlas, como `map(parseInt)`, o métodos que dependen de `this` (`items.forEach(cart.add)` pierde su receptor).
- La inferencia de tipos se rompe y tendrías que anotar cada etapa. Una flecha con puntos con un solo tipo de parámetro es más fácil de mantener.
- Necesitas depurar paso a paso. El código con puntos con variables intermedias es más fácil de inspeccionar; puedes convertirlo de vuelta después de encontrar el error.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los pipelines se leen como una lista de pasos del dominio con nombre | El código sin puntos extremo se vuelve críptico e imposible de revisar |
| Fomenta funciones pequeñas, reutilizables y que se pueden probar | Requiere auxiliares currificados con los datos al final y familiaridad con ellos |
| Elimina variables de plomería que no llevan significado | Los argumentos extra ocultos (`parseInt`, `this`) causan errores sutiles |
| Los pipelines son valores que pueden nombrarse, exportarse y combinarse | Las trazas de la pila y los depuradores muestran funciones compuestas anónimas |
| Razonamiento ecuacional: refactoriza sustituyendo iguales por iguales | La inferencia de tipos genéricos a través de las composiciones puede fallar o producir errores pobres |

La tensión central está entre la concisión y la claridad. Quitar nombres quita ruido, pero los nombres también son documentación. El estilo sin puntos está en su mejor momento un nivel por encima de los datos, conectando pasos con nombre en pipelines, y en su peor momento un nivel por debajo, retorciendo una sola expresión para no mencionar una variable. Una regla práctica común de la comunidad de Haskell aplica aquí también: si la versión sin puntos no es obviamente más simple que la versión con puntos, conserva los puntos.

## Notas de implementación

- **Prefiere la composición de izquierda a derecha.** `flow(a, b, c)` se lee en el orden de ejecución; el `compose(c, b, a)` matemático se lee al revés y confunde a las personas nuevas.
- **Diseña los auxiliares con los datos al final.** La configuración primero, los datos al final, para que la aplicación parcial produzca un paso de un argumento. Consulta [Aplicación parcial](../aplicación-parcial/) y [Currificación](../currificación/).
- **Mantén puros los pasos.** La composición solo es predecible cuando cada paso es una [Función pura](../función-pura/). Un paso que registra o muta a la mitad de un pipeline es fácil de pasar por alto.
- **Usa sobrecargas con tipos para `flow`.** Un `compose` variádico sin tipos pierde toda la verificación de tipos. Las bibliotecas incluyen sobrecargas para muchas aridades, como hace el ejemplo hasta cuatro.
- **Envuelve las funciones de aridad desconocida.** Al pasar funciones integradas o de terceros como callbacks, envuélvelas en una flecha de un parámetro para que no se cuelen argumentos extra.
- **Depura con un tap.** Un paso `tap(fn)` que registra y devuelve su entrada te permite inspeccionar un pipeline sin reescribirlo.
- **Las herramientas pueden ayudar y lastimar.** La herramienta `pointfree` de Haskell convierte las expresiones de forma mecánica; su salida es una curiosidad útil y una mala guía para el código legible.

## Usos conocidos

- El código de Haskell usa el operador de composición `.` por todas partes, y HaskellWiki documenta las convenciones sin puntos y la herramienta `pointfree`.
- Los pipelines del shell de Unix (`grep error app.log | sort | uniq -c`) son sin puntos: cada comando transforma un flujo que nunca nombra.
- APL y J admiten definiciones tácitas, llamadas trenes, donde las funciones se combinan sin referirse a los argumentos.
- Los lenguajes concatenativos como Forth y Factor son sin puntos por naturaleza, ya que las palabras consumen y producen valores en una pila.
- Las bibliotecas de JavaScript Ramda, lodash/fp, fp-ts (`flow`, `pipe`) y el `pipe` de RxJS con funciones operadoras están construidas para este estilo.
- F# proporciona el operador de composición `>>` y el operador pipe `|>`.

## Patrones relacionados

- [Composición de funciones](../composición-de-funciones/): el mecanismo; el estilo sin puntos es el hábito de definir funciones puramente mediante la composición.
- [Currificación](../currificación/): convierte las funciones de varios argumentos en cadenas de funciones de un argumento, lo que necesita la composición.
- [Aplicación parcial](../aplicación-parcial/): fija los argumentos de configuración para producir los pasos de un argumento que usa un pipeline.
- [Función de orden superior](../función-de-orden-superior/): los combinadores como `filter` y `flow` son funciones de orden superior.
- [Tuberías y filtros](../tuberías-y-filtros/): la misma idea como estilo arquitectónico entre procesos y servicios.
- [Reemplazar bucle con pipeline](../reemplazar-bucle-con-pipeline/): la refactorización que suele venir primero; el estilo sin puntos luego nombra y reutiliza el pipeline.
- [Función pura](../función-pura/): la composición solo es segura y predecible con pasos puros.
- [Interfaz fluida](../interfaz-fluida/): el pariente orientado a objetos, que encadena llamadas a métodos en lugar de componer funciones.

## Referencias y lecturas adicionales

- Wikipedia, «Tacit programming». <https://en.wikipedia.org/wiki/Tacit_programming>
- HaskellWiki, «Pointfree». <https://wiki.haskell.org/Pointfree>
- John Backus, «Can Programming Be Liberated from the von Neumann Style? A Functional Style and Its Algebra of Programs», *Communications of the ACM*, 21(8), 1978. La conferencia del Premio Turing que propuso programar combinando funciones sin variables. <https://doi.org/10.1145/359576.359579>
- Richard Bird y Oege de Moor, *Algebra of Programming*, Prentice Hall, 1997. Razonamiento calculacional, en gran parte sin puntos, sobre los programas.
- Brian Lonsdorf, *Professor Frisby's Mostly Adequate Guide to Functional Programming*, capítulo 5, «Coding by Composing». <https://mostly-adequate.gitbook.io/mostly-adequate-guide/ch05>
- Michael Fogus, *Functional JavaScript*, O'Reilly Media, 2013.
- Documentación de fp-ts, módulo «function.ts» (`flow` y `pipe`). <https://gcanti.github.io/fp-ts/modules/function.ts.html>
- Documentación de Ramda. <https://ramdajs.com/>
- Wikipedia, «Function composition (computer science)». <https://en.wikipedia.org/wiki/Function_composition_(computer_science)>
