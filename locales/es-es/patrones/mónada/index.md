---
title: Mónada
slug: mónada
category: functional
kind: pattern
summary: Un tipo con una forma de envolver un valor simple y una operación flatMap que encadena pasos, donde cada paso recibe el resultado anterior y devuelve un valor envuelto nuevo, para que el contexto (fallo, ausencia, registro, asincronía, varios resultados) se gestione una vez en lugar de en cada paso.
aliases:
  - Constructor de cómputos
  - Flujo de trabajo
  - Monad
  - Computation builder
  - Workflow
tags:
  - functional-programming
  - type-classes
  - effects
  - composition
related:
  - funtor
  - funtor-aplicativo
  - monoide
  - tipo-opción
  - tipo-resultado
  - programación-orientada-a-rieles
  - futuro-y-promesa
  - mónada-libre
---
# Mónada

## Resumen

Una mónada es un tipo `M<A>` con dos operaciones: `of` mete un valor simple en el contexto, y `flatMap` (también llamada `bind`, `chain`, `andThen`, `then` o `>>=`) ejecuta un paso que recibe el valor actual y devuelve un `M<B>` nuevo. `flatMap` se encarga de lo que sea que signifique el contexto, como detenerse ante un fallo, saltarse ante una ausencia, agregar a un registro, esperar un resultado asíncrono o probar cada combinación, así que cada paso puede escribirse como si el contexto no estuviera ahí. Las promesas con `await`, `Array.prototype.flatMap` y el encadenamiento opcional son parientes cercanos que ya usas.

## También conocido como

Constructor de cómputos (computation builder, el término de F# para la sintaxis que consume mónadas), flujo de trabajo (workflow). La notación `do` de Haskell, las comprensiones `for` de Scala, la sintaxis de consultas LINQ de C# y `async`/`await` de JavaScript son todas sintaxis para el secuenciamiento monádico.

## Intención

Secuenciar cómputos que producen cada uno un valor en algún contexto, donde los pasos posteriores dependen de los valores de los anteriores, escribiendo la lógica de gestión del contexto exactamente una vez en `flatMap` en lugar de repetirla entre cada par de pasos.

## Problema

Toma la calculadora de precios de una tienda en línea. Un carrito pasa por los descuentos de membresía, luego un cupón, luego el impuesto sobre las ventas. Servicio al cliente no deja de preguntar por qué un cliente pagó lo que pagó, así que el negocio quiere una explicación desglosada en cada factura: una línea por ajuste, en orden.

Un primer intento natural pasa un array a mano a través de cada paso:

```typescript
function price(cart: Cart, trail: string[]): number {
  let cents = cart.subtotalCents;
  trail.push(`Subtotal: ${fmt(cents)}`);
  const discount = memberDiscount(cart.tier, cents);
  cents = discount.cents;
  if (discount.note) trail.push(discount.note);
  const coupon = applyCoupon(cart.couponCode, cents); // depends on the discounted amount
  cents = coupon.cents;
  if (coupon.note) trail.push(coupon.note);
  // ...and the same three lines again for tax, shipping, gift cards
  return cents;
}
```

Cada paso devuelve dos cosas, un importe y quizá una nota, y el código de pegamento entre los pasos desempaqueta ambos, reenvía el importe y agrega la nota. El pegamento es idéntico cada vez y fácil de hacer mal: olvida un `push` y la factura ya no explica el total. Los pasos también mutan un array compartido, así que no puedes probar la explicación de un paso de forma aislada ni reutilizar un paso en otro orden.

Fíjate en que cada paso necesita el resultado del paso anterior. El umbral del cupón se aplica al importe después del descuento de membresía, y el impuesto se aplica después del cupón. Esa dependencia es lo que descarta un `map` simple del [Funtor](../funtor/) (que no puede agregar notas) o un [Funtor aplicativo](../funtor-aplicativo/) (que combina valores independientes), y es exactamente el trabajo que hace una mónada.

## Contexto y fuerzas

- **Los pasos dependen de resultados anteriores.** El siguiente paso ni siquiera puede elegirse hasta que se conozca el valor anterior.
- **Cada paso lleva contexto extra.** Una nota, un posible fallo, una posible ausencia, un valor asíncrono pendiente, un conjunto de alternativas.
- **El pegamento entre los pasos siempre es el mismo.** Desempaquetar, revisar o fusionar el contexto, pasar el valor.
- **Los pasos deberían mantenerse pequeños y puros.** Un paso que devuelve su propio contexto en lugar de mutar estado compartido es trivial de probar y de reordenar.
- **Quienes leen quieren código en línea recta.** Los callbacks o las revisiones profundamente anidados oscurecen el flujo del negocio.
- **La abstracción tiene fama.** La palabra «mónada» asusta a la gente; el patrón debe ganarse su lugar en código simple.

## Solución

Define un tipo envoltorio `M<A>` y dos funciones:

- `of<A>(a: A): M<A>` envuelve un valor con un contexto vacío: sin notas, sin fallo, ya resuelto.
- `flatMap<A, B>(ma: M<A>, f: (a: A) => M<B>): M<B>` extrae el valor de `ma` (si lo hay), se lo pasa a `f` y fusiona el contexto de `ma` con el contexto del `M<B>` que devolvió `f`.

El nombre `flatMap` se explica solo. Mapear un paso que devuelve `M<B>` sobre un `M<A>` da un `M<M<B>>` anidado; aplanar fusiona las dos capas de contexto en una. Cada mónada es un funtor, ya que `map(ma, f)` es igual a `flatMap(ma, a => of(f(a)))`.

Tres leyes hacen predecibles las cadenas:

1. **Identidad por la izquierda.** `flatMap(of(a), f)` es igual a `f(a)`. Envolver y luego encadenar no agrega nada.
2. **Identidad por la derecha.** `flatMap(ma, of)` es igual a `ma`. Encadenar un simple envoltorio no cambia nada.
3. **Asociatividad.** `flatMap(flatMap(ma, f), g)` es igual a `flatMap(ma, a => flatMap(f(a), g))`. Puedes agrupar los pasos en funciones auxiliares como quieras.

Los participantes son:

- **El tipo monádico** `M<A>`, que empareja un valor con su contexto.
- **`of`**, el envoltorio neutro.
- **`flatMap`**, el único lugar donde el contexto se fusiona o se actúa sobre él.
- **Pasos**, funciones ordinarias `A => M<B>` (a veces llamadas flechas de Kleisli), cada una ocupada solo de su propio trabajo.

Eugenio Moggi introdujo las mónadas como una forma de modelar «nociones de cómputo» como el estado, las excepciones y el no determinismo en la semántica de los lenguajes de programación. Philip Wadler mostró después cómo usarlas para estructurar programas funcionales, y Haskell las adoptó para la entrada y la salida. No necesitas nada de esa teoría para usar el patrón; necesitas `flatMap` y las tres leyes.

## Estructura

```mermaid
flowchart LR
    S["of(subtotal)"] --> F1{"flatMap"}
    F1 -- "value" --> D["memberDiscount: number to M of number"]
    D --> F2{"flatMap"}
    F2 -- "value" --> C["coupon: number to M of number"]
    C --> F3{"flatMap"}
    F3 -- "value" --> T["salesTax: number to M of number"]
    T --> R["M of total, with merged context"]
```

La cadena es una línea: cada `flatMap` le entrega el valor actual al siguiente paso y fusiona el contexto que ese paso devuelve. Los pasos nunca ven el contexto, solo el valor. Lo que signifique «fusionar» es decisión de la mónada: agregar notas (una mónada escritora), detenerse en el primer error ([Tipo resultado](../tipo-resultado/)), detenerse ante la ausencia ([Tipo opción](../tipo-opción/)), esperar a que termine ([Futuro y promesa](../futuro-y-promesa/)) o probar cada alternativa (arrays).

## Ejemplo

El problema de los precios explicados pide una mónada escritora: cada valor lleva un rastro de líneas de explicación, y `flatMap` concatena los rastros. La concatenación es un [Monoide](../monoide/), que es exactamente lo que necesita una escritora.

```typescript
interface Explained<A> {
  readonly value: A;
  readonly trail: readonly string[];
}

const Explained = {
  of: <A>(value: A): Explained<A> => ({ value, trail: [] }),
  note: <A>(value: A, line: string): Explained<A> => ({ value, trail: [line] }),
  map: <A, B>(ea: Explained<A>, f: (a: A) => B): Explained<B> => ({ value: f(ea.value), trail: ea.trail }),
  flatMap: <A, B>(ea: Explained<A>, f: (a: A) => Explained<B>): Explained<B> => {
    const eb = f(ea.value);
    return { value: eb.value, trail: [...ea.trail, ...eb.trail] };
  },
};
```

Cada paso de precios es una pequeña función pura que devuelve un importe y su propia explicación. Ninguno sabe de los otros ni del rastro hasta el momento:

```typescript
type Tier = "standard" | "silver" | "gold";

interface Cart {
  subtotalCents: number;
  tier: Tier;
  couponCode?: string;
  shipToState: string;
}

const fmt = (cents: number) => `$${(cents / 100).toFixed(2)}`;
const TAX_RATES: Record<string, number> = { CA: 0.0725, NY: 0.04, OR: 0 };
type Step = (cents: number) => Explained<number>;

const memberDiscount = (tier: Tier): Step => (cents) => {
  const rate = { standard: 0, silver: 0.05, gold: 0.1 }[tier];
  if (rate === 0) return Explained.of(cents);
  const off = Math.round(cents * rate);
  return Explained.note(cents - off, `${tier} member discount: -${fmt(off)}`);
};

const coupon = (code: string | undefined): Step => (cents) => {
  if (code !== "SAVE10") return Explained.of(cents);
  if (cents < 5_000) return Explained.note(cents, "Coupon SAVE10 not applied: needs $50.00 after discounts");
  return Explained.note(cents - 1_000, "Coupon SAVE10: -$10.00");
};

const salesTax = (state: string): Step => (cents) => {
  const rate = TAX_RATES[state] ?? 0;
  const tax = Math.round(cents * rate);
  return Explained.note(cents + tax, `Sales tax ${state} (${(rate * 100).toFixed(2)}%): +${fmt(tax)}`);
};
```

La calculadora ahora es una lista de pasos plegados juntos con `flatMap`. Agregar el envío o las tarjetas de regalo significa agregar una función a la lista:

```typescript
function price(cart: Cart): Explained<number> {
  const steps: Step[] = [memberDiscount(cart.tier), coupon(cart.couponCode), salesTax(cart.shipToState)];
  const start = Explained.note(cart.subtotalCents, `Subtotal: ${fmt(cart.subtotalCents)}`);
  return steps.reduce(Explained.flatMap, start);
}

const invoice = price({ subtotalCents: 6_000, tier: "gold", couponCode: "SAVE10", shipToState: "CA" });
console.log(fmt(invoice.value)); // $47.19
console.log(invoice.trail.join("\n"));
// Subtotal: $60.00
// gold member discount: -$6.00
// Coupon SAVE10: -$10.00
// Sales tax CA (7.25%): +$3.19
```

El paso del cupón vio 54,00 $, no 60,00 $, porque `flatMap` le pasó el importe con descuento. Esa dependencia es la parte monádica.

Ya conoces otras mónadas por su forma. Los arrays aplanan resultados de «cero o más», y las promesas aplanan resultados de «más tarde», con `await` como notación do integrada:

```typescript
interface Order { id: string; lines: { sku: string; warehouse: string }[] }
interface Shipment { orderId: string; warehouse: string }
declare const orders: Order[];
declare function findCart(id: string): Promise<{ id: string; total: number }>;
declare function reserveStock(cart: { id: string }): Promise<{ reservationId: string }>;

// Array: each order becomes one shipment per warehouse.
const shipments: Shipment[] = orders.flatMap((order) =>
  [...new Set(order.lines.map((l) => l.warehouse))].map((warehouse) => ({ orderId: order.id, warehouse })),
);

// Promise: the second call needs the first call's result.
async function reserve(cartId: string) {
  const cart = await findCart(cartId);
  return reserveStock(cart);
}
```

Por último, las leyes son buenas pruebas unitarias para cualquier mónada que escribas:

```typescript
import assert from "node:assert/strict";

const f: Step = memberDiscount("silver");
const g: Step = salesTax("NY");
const m = Explained.note(8_000, "Subtotal: $80.00");

assert.deepEqual(Explained.flatMap(Explained.of(8_000), f), f(8_000)); // left identity
assert.deepEqual(Explained.flatMap(m, Explained.of), m); // right identity
assert.deepEqual(
  Explained.flatMap(Explained.flatMap(m, f), g),
  Explained.flatMap(m, (x) => Explained.flatMap(f(x), g)),
); // associativity
```

## Cuándo usarlo

- Una secuencia de pasos donde cada uno necesita el resultado anterior, y cada paso puede fallar, estar ausente, emitir notas o ejecutarse de forma asíncrona.
- El mismo pegamento de desempaquetar, revisar y reenviar aparece entre muchos pasos y quieres escribirlo una vez.
- Quieres que los pasos sean pequeñas funciones puras que puedan probarse, reordenarse y reutilizarse en otros flujos de trabajo.
- El lenguaje o la biblioteca ya ofrece sintaxis monádica (`async`/`await`, comprensiones `for`, LINQ, notación `do`) y quieres que tus propios tipos encajen en los mismos hábitos.
- Necesitas modelar los efectos como valores, por ejemplo, para describir un flujo de trabajo primero y ejecutarlo después, como hacen la [Mónada libre](../mónada-libre/) y los sistemas de efectos.

## Cuándo no usarlo

- Los pasos son independientes. Usa un [Funtor aplicativo](../funtor-aplicativo/) para poder recolectar cada error o ejecutar el trabajo de forma concurrente; una cadena monádica serializaría y haría cortocircuito sin razón.
- Solo transformas un único valor envuelto con funciones simples. El `map` del [Funtor](../funtor/) es más simple.
- Necesitarías apilar varias mónadas (asincronía más fallos más registro más configuración). Los transformadores de mónadas en TypeScript se vuelven pesados rápido; una biblioteca de efectos o código `async` simple con un [Tipo resultado](../tipo-resultado/) suele ser más claro.
- El equipo no lee el estilo. Las cadenas de `flatMap` hechas a mano en una base de código construida alrededor de excepciones y bucles pueden costar más en confusión de lo que ahorran.
- Los bucles internos críticos para el rendimiento, donde asignar un envoltorio por paso aparece en los perfiles.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| La gestión del contexto se escribe una vez, en `flatMap` | Vocabulario poco familiar y fama de ser difícil |
| Los pasos se vuelven funciones pequeñas, puras y que se pueden probar de forma independiente | Sin sintaxis del lenguaje, las cadenas largas de callbacks se vuelven ruidosas |
| El secuenciamiento dependiente se lee como código en línea recta con la sintaxis adecuada | Las distintas mónadas no se componen directamente; apilarlas necesita transformadores o un sistema de efectos |
| Las leyes permiten refactorizar y reagrupar los pasos con seguridad | Las mónadas con cortocircuito se detienen en el primer error, lo que está mal para la validación |
| Un solo modelo mental cubre el fallo, la ausencia, la asincronía, el registro y las listas | TypeScript no puede abstraer sobre todas las mónadas sin codificaciones a nivel de tipos |

La tensión central es poder contra previsibilidad. `flatMap` permite que cada paso elija qué pasa después, lo que hace de las mónadas las más flexibles de la familia de los funtores y la opción natural para los flujos de trabajo reales. Ese mismo poder significa que no se puede saber nada de una cadena hasta que se ejecuta: no hay acumulación de errores, ni paralelismo automático, ni inspección estática. Usa una mónada donde los pasos de verdad dependan unos de otros, y prefiere el más simple [Funtor](../funtor/) o el [Funtor aplicativo](../funtor-aplicativo/) en todos los demás lugares.

## Notas de implementación

- **Ponle el nombre que tu equipo entienda.** `andThen`, `chain` o `flatMap` funcionan mejor que `bind` en la mayoría de las bases de código. Importa el patrón, no la palabra.
- **Las promesas se parecen a las mónadas pero no cumplen las leyes.** `then` mapea y aplana a la vez, y aplana cualquier objeto con un método `then`, así que no puedes tener un `Promise<Promise<A>>`. En la práctica esto rara vez importa, pero sí significa que el código de promesas no es un banco de pruebas perfecto para las leyes.
- **Usa generadores para la notación do.** Algunas bibliotecas de TypeScript, entre ellas Effect, usan funciones generadoras y `yield*` para darle a cualquier mónada una sintaxis parecida a `await`.
- **Mantén los efectos fuera de los pasos.** Un paso que escribe en la consola o en una base de datos anula el propósito; devuelve el efecto como datos (una nota, un evento, un comando) y deja que quien llama lo ejecute.
- **Cuida la profundidad de la pila.** Las cadenas muy largas de llamadas síncronas a `flatMap` pueden desbordar la pila en algunas codificaciones; un [Trampolín](../trampolín/) lo arregla.
- **Conoce tus instancias.** Option, Result, Array, Promise, escritora (registro), lectora (configuración) y estado son las que encuentras más a menudo.

## Usos conocidos

- La clase de tipos `Monad` de Haskell y la notación `do`, usadas para `IO`, `Maybe`, `Either`, listas, analizadores y estado.
- Las comprensiones `for` de Scala, que se traducen a `flatMap` y `map`, y las bibliotecas Cats y ZIO.
- Las expresiones de cómputo de F#, incluidas `async`, `task` y `seq`.
- LINQ de C#, cuyo `SelectMany` es `flatMap` y cuya sintaxis de consultas funciona con cualquier tipo que lo proporcione.
- Las promesas de JavaScript con `async`/`await`, y `Array.prototype.flatMap`.
- `Optional.flatMap` y `Stream.flatMap` de Java; `Option::and_then` y `Result::and_then` de Rust, con el operador `?` como atajo.

## Patrones relacionados

- [Funtor](../funtor/): `map` sin la capacidad de agregar contexto; cada mónada es un funtor.
- [Funtor aplicativo](../funtor-aplicativo/): combina valores independientes; es más débil que una mónada y, por lo tanto, capaz de acumular errores y ejecutarse en paralelo.
- [Monoide](../monoide/): la mónada escritora necesita un monoide para fusionar sus registros.
- [Tipo opción](../tipo-opción/) y [Tipo resultado](../tipo-resultado/): las dos mónadas más comunes en el código de todos los días.
- [Programación orientada a rieles](../programación-orientada-a-rieles/): una presentación visual y práctica de la mónada Result.
- [Futuro y promesa](../futuro-y-promesa/): valores asíncronos cuyo `then` se comporta como `flatMap`.
- [Mónada libre](../mónada-libre/): construye un programa monádico como datos, para interpretarse después.

## Referencias y lecturas adicionales

- Eugenio Moggi, «Notions of computation and monads», *Information and Computation*, 93(1), 1991. El artículo que llevó las mónadas a la semántica de los lenguajes de programación.
- Philip Wadler, «Comprehending Monads», *Mathematical Structures in Computer Science*, 2(4), 1992.
- Philip Wadler, «The essence of functional programming», *Proceedings of the 19th ACM Symposium on Principles of Programming Languages* (POPL), 1992.
- Philip Wadler, «Monads for functional programming», en *Advanced Functional Programming*, Lecture Notes in Computer Science 925, Springer, 1995. El más amigable de los artículos de Wadler sobre mónadas. <https://homepages.inf.ed.ac.uk/wadler/topics/monads.html>
- Simon Peyton Jones y Philip Wadler, «Imperative functional programming», *Proceedings of the 20th ACM Symposium on Principles of Programming Languages* (POPL), 1993.
- Brent Yorgey, «The Typeclassopedia», *The Monad.Reader*, número 13, 2009. <https://wiki.haskell.org/Typeclassopedia>
- Graham Hutton, *Programming in Haskell*, 2.ª edición, Cambridge University Press, 2016.
- Documentación de la biblioteca `base` de Haskell, «Control.Monad». <https://hackage.haskell.org/package/base/docs/Control-Monad.html>
- Wikipedia, «Monad (functional programming)». <https://en.wikipedia.org/wiki/Monad_(functional_programming)>
