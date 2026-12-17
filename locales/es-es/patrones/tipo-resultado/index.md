---
title: Tipo resultado
slug: tipo-resultado
category: functional
kind: pattern
summary: Devuelve un valor de éxito o un error con tipo desde una función que puede fallar, para que los fallos esperados aparezcan en la firma y el compilador obligue a quienes llaman a gestionarlos, en lugar de esconderlos en excepciones.
aliases:
  - Tipo resultado
  - Either
  - Expected
  - Outcome
  - Result Type
tags:
  - functional-programming
  - error-handling
  - type-safety
  - domain-modeling
related:
  - tipo-opción
  - programación-orientada-a-rieles
  - mónada
  - funtor-aplicativo
  - excepciones-como-control-de-flujo
  - reemplazar-código-de-error-con-excepción
  - tipo-de-datos-algebraico
  - analiza-no-valides
---
# Tipo resultado

## Resumen

Un tipo resultado es un valor que es `Ok(value)` o `Err(error)`. Una función que puede fallar de formas esperadas devuelve `Result<T, E>` en lugar de lanzar una excepción, así que su firma enumera tanto lo que produce como la forma en que puede fallar, y quienes llaman deben revisar el resultado antes de poder usar el valor. Con una unión discriminada para `E`, el compilador puede incluso revisar que se gestione cada tipo de fallo. Las excepciones se quedan para los errores de programación y los fallos de verdad inesperados; los resultados llevan los fallos que son parte del negocio.

## También conocido como

Either (Haskell, Scala, fp-ts), donde por convención `Left` guarda el error y `Right` el éxito. `std::expected` en C++23. Outcome, o el tipo «Try» en algunas bibliotecas, que envuelve específicamente una excepción atrapada.

## Intención

Hacer que los fallos esperados sean parte del tipo de una función, como valores ordinarios, para que no puedan ignorarse en silencio, puedan gestionarse de forma exhaustiva y puedan componerse con las mismas herramientas que los éxitos.

## Problema

Un servicio de pedidos tiene una función `placeOrder`. Puede fallar de al menos cuatro formas que son parte del negocio normal: un artículo está agotado, la dirección de envío no admite entregas, la tarjeta es rechazada o el cupón expiró. El código actual lanza una excepción para todas:

```typescript
async function placeOrder(input: PlaceOrderInput): Promise<Order> {
  const items = await reserveStock(input.lines);          // throws OutOfStockError
  const address = validateAddress(input.address);          // throws AddressError
  await chargeCard(input.paymentToken, total(items));      // throws CardDeclinedError
  return saveOrder(items, address);
}
```

La firma dice «devuelve un pedido». No dice nada de los cuatro fallos, así que el manejador HTTP atrapa `unknown`, revisa con `instanceof` contra las clases de error que la persona autora recordó, y cae a un 500 para el resto. Cuando alguien del equipo agrega un quinto fallo (una revisión de fraude), nada en el compilador le avisa al manejador, a la aplicación móvil ni al importador por lotes que existe un caso nuevo. Los clientes con una tarjeta marcada ven «Something went wrong» en lugar de «Please contact your bank». Mientras tanto, un error de programación genuino, como un `TypeError` por un campo faltante, viaja por los mismos bloques `catch` que una tarjeta rechazada y se registra con el mismo nivel.

El [manejo de excepciones](https://en.wikipedia.org/wiki/Exception_handling) es excelente para los fallos sobre los que quien llama directamente no puede hacer nada. Encaja mal con los resultados que se espera que quien llama gestione, porque las excepciones son invisibles en las firmas de TypeScript y viajan de forma no local.

## Contexto y fuerzas

- **Algunos fallos son resultados del negocio.** Una tarjeta rechazada no es un fallo del programa; cada quien llama debe decidir qué mostrar o hacer.
- **Las firmas deberían decir la verdad.** Si una función puede fallar de cuatro formas, quienes leen y el compilador deberían verlas.
- **Se agregarán nuevos tipos de fallo.** Quieres que el compilador señale cada lugar que debe gestionar un caso nuevo.
- **Los errores de programación deben seguir siendo ruidosos.** Los fallos inesperados no deberían convertirse en silencio en «errores de negocio» y tragarse.
- **La gestión de errores no debería enterrar el camino feliz.** Revisar cada paso a mano puede ahogar la lógica.
- **El ecosistema lanza excepciones.** Las bibliotecas, `fetch` y `JSON.parse` usan excepciones; necesitas una frontera donde se conviertan en resultados.

## Solución

Define `Result<T, E>` como una [unión etiquetada](https://en.wikipedia.org/wiki/Tagged_union) con dos casos, y haz que las funciones de dominio que pueden fallar la devuelvan. Modela `E` como su propia unión discriminada de los fallos específicos, cada uno con los datos que quien llama necesita para responder (qué SKU está agotado, qué razón de rechazo dio la red de tarjetas).

Quienes llaman entonces hacen una de tres cosas:

- **Manejan** el resultado con un switch sobre él, idealmente de forma exhaustiva.
- **Lo propagan**: si es un error, lo devuelven sin cambios; si no, continúan con el valor. El operador `?` de Rust hace esto en un carácter; en TypeScript es un `return` temprano.
- **Lo transforman** con combinadores: `map` cambia el valor de éxito (Result es un [Funtor](../funtor/)), `mapErr` cambia el error, y `andThen` encadena otro paso que puede fallar (Result es una [Mónada](../mónada/)). Encadenar resultados de punta a punta es el estilo que describe la [Programación orientada a rieles](../programación-orientada-a-rieles/) y que dibuja como dos vías paralelas.

Los participantes son:

- **`Result<T, E>`**, con los casos `Ok<T>` y `Err<E>`.
- **Tipos de error del dominio**, una unión cerrada que describe los fallos esperados.
- **Funciones que pueden fallar** y que devuelven resultados.
- **Adaptadores de frontera** que convierten las excepciones lanzadas por las bibliotecas en resultados, y los resultados de vuelta en respuestas HTTP, mensajes o códigos de salida.

Mantén clara la división. Los resultados son para los fallos sobre las que quien llama puede actuar razonablemente. Las excepciones (o el `panic!` de Rust) son para los invariantes violados y los fallos que nadie cercano puede arreglar. Mezclar ambos, por ejemplo, atrapar cada excepción y envolverla como un resultado, borra esa distinción.

## Estructura

```mermaid
flowchart LR
    I["PlaceOrderInput"] --> R["reserveStock"]
    R -- "Ok" --> A["validateAddress"]
    A -- "Ok" --> C["chargeCard"]
    C -- "Ok" --> S["Ok(Order)"]
    R -- "Err: out-of-stock" --> E["Err(PlaceOrderError)"]
    A -- "Err: undeliverable-address" --> E
    C -- "Err: card-declined" --> E
    E --> H["handler: exhaustive switch to HTTP response"]
    S --> H
```

Cada paso pasa un éxito al siguiente paso o se desvía a la vía de error, y una vez en la vía de error los pasos restantes se saltan. El manejador al final recibe un solo `Result` y mapea cada caso, el éxito y cada tipo de error, a una respuesta. Agregar un tipo de error nuevo a la unión hace que el manejador no compile hasta que gestione ese caso.

## Ejemplo

El tipo central y unos cuantos combinadores:

```typescript
type Result<T, E> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: E };

const ok = <T>(value: T): Result<T, never> => ({ ok: true, value });
const err = <E>(error: E): Result<never, E> => ({ ok: false, error });

const Result = {
  map: <T, U, E>(r: Result<T, E>, f: (t: T) => U): Result<U, E> => (r.ok ? ok(f(r.value)) : r),
  mapErr: <T, E, F>(r: Result<T, E>, f: (e: E) => F): Result<T, F> => (r.ok ? r : err(f(r.error))),
  andThen: <T, U, E, F>(r: Result<T, E>, f: (t: T) => Result<U, F>): Result<U, E | F> => (r.ok ? f(r.value) : r),
};

// Boundary adapter: turn a throwing promise into a result, with a chosen error mapping.
async function fromPromise<T, E>(promise: Promise<T>, onError: (cause: unknown) => E): Promise<Result<T, E>> {
  try {
    return ok(await promise);
  } catch (cause) {
    return err(onError(cause));
  }
}
```

Los errores del dominio son una unión cerrada, y cada caso lleva lo que necesita quien llama:

```typescript
type PlaceOrderError =
  | { kind: "out-of-stock"; sku: string; available: number }
  | { kind: "undeliverable-address"; reason: string }
  | { kind: "card-declined"; declineCode: string }
  | { kind: "payment-provider-unavailable" };

interface OrderLine { sku: string; quantity: number; unitPriceCents: number }
interface Address { line1: string; postalCode: string; country: string }
interface PlaceOrderInput { customerId: string; lines: OrderLine[]; address: Address; paymentToken: string }
interface Order { id: string; totalCents: number; chargeId: string }

declare function reserveStock(lines: OrderLine[]): Promise<Result<OrderLine[], PlaceOrderError>>;
declare function chargeCardApi(token: string, cents: number): Promise<{ chargeId: string }>;
declare function saveOrder(input: PlaceOrderInput, totalCents: number, chargeId: string): Promise<Order>;

const SHIPPABLE = new Set(["US", "CA"]);

function validateAddress(address: Address): Result<Address, PlaceOrderError> {
  if (!SHIPPABLE.has(address.country)) return err({ kind: "undeliverable-address", reason: `We do not ship to ${address.country}` });
  if (address.postalCode.trim() === "") return err({ kind: "undeliverable-address", reason: "Postal code is required" });
  return ok(address);
}

class CardDeclined extends Error {
  constructor(public readonly code: string) { super(`card declined: ${code}`); }
}
```

El flujo de trabajo propaga los errores con retornos tempranos, la forma de escribir en TypeScript el `?` de Rust. El adaptador de pagos decide qué excepciones son resultados del negocio; cualquier otra cosa se vuelve a lanzar como el error de programación que es:

```typescript
async function chargeCard(token: string, cents: number): Promise<Result<string, PlaceOrderError>> {
  const charged = await fromPromise(chargeCardApi(token, cents), (cause): PlaceOrderError => {
    if (cause instanceof CardDeclined) return { kind: "card-declined", declineCode: cause.code };
    if (cause instanceof TypeError) throw cause; // a programming error, not a business outcome
    return { kind: "payment-provider-unavailable" };
  });
  return Result.map(charged, (c) => c.chargeId);
}

async function placeOrder(input: PlaceOrderInput): Promise<Result<Order, PlaceOrderError>> {
  const address = validateAddress(input.address);
  if (!address.ok) return address;

  const reserved = await reserveStock(input.lines);
  if (!reserved.ok) return reserved;

  const totalCents = reserved.value.reduce((sum, l) => sum + l.unitPriceCents * l.quantity, 0);
  const charge = await chargeCard(input.paymentToken, totalCents);
  if (!charge.ok) return charge;

  return ok(await saveOrder(input, totalCents, charge.value));
}
```

En el borde, un switch exhaustivo mapea cada resultado a una respuesta. La revisión de `never` hace que un tipo de error nuevo sea un error de compilación aquí hasta que alguien decida cómo presentarlo:

```typescript
interface HttpResponse { status: number; body: unknown }

function toHttp(result: Result<Order, PlaceOrderError>): HttpResponse {
  if (result.ok) return { status: 201, body: result.value };
  const e = result.error;
  switch (e.kind) {
    case "out-of-stock":
      return { status: 409, body: { message: `Only ${e.available} left of ${e.sku}`, sku: e.sku } };
    case "undeliverable-address":
      return { status: 422, body: { message: e.reason } };
    case "card-declined":
      return { status: 402, body: { message: "Your card was declined. Please contact your bank.", code: e.declineCode } };
    case "payment-provider-unavailable":
      return { status: 503, body: { message: "Payments are temporarily unavailable. Please try again." } };
    default: {
      const unhandled: never = e;
      throw new Error(`Unhandled error: ${JSON.stringify(unhandled)}`);
    }
  }
}
```

## Cuándo usarlo

- Una función tiene modos de fallo que se espera que quienes llaman gestionen: validación, violaciones de reglas de negocio, no encontrado con una razón, pagos rechazados, conflictos.
- Quieres que el conjunto de fallos sea visible en las firmas y se revise de forma exhaustiva, para que agregar un tipo de fallo obligue a cada consumidor a responder.
- Los fallos necesitan datos estructurados (qué SKU, qué campo, qué código de rechazo), no solo un mensaje.
- Compones muchos pasos que pueden fallar y quieres una forma uniforme de encadenarlos, como en la [Programación orientada a rieles](../programación-orientada-a-rieles/).
- Quieres una línea clara entre los resultados esperados (resultados) y los errores de programación (excepciones) en los registros, las métricas y las alertas.

## Cuándo no usarlo

- Para los errores de programación y los invariantes rotos: desreferencias de null, estados imposibles, aserciones fallidas. Lanza una excepción, falla de forma ruidosa y corrige el código.
- Para los fallos que nadie en la cadena de llamadas puede gestionar, como quedarse sin memoria o una configuración corrupta al arrancar. Déjalos propagarse a un manejador de nivel superior.
- Cuando el único fallo es «no hay valor» y la razón no importa. Un [Tipo opción](../tipo-opción/) es más simple.
- Cuando necesitas recolectar cada fallo, como en la validación de formularios. Un resultado con cortocircuito se detiene en el primer error; usa una validación acumuladora, un [Funtor aplicativo](../funtor-aplicativo/).
- En una base de código pequeña o un script delgado construidos alrededor de las excepciones, donde los resultados solo se convertirían de vuelta en excepciones una llamada después.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los fallos esperados son visibles en las firmas | Más verboso que lanzar excepciones; cada paso debe revisar o propagar |
| Manejo exhaustivo, que hace cumplir el compilador | TypeScript no tiene un operador `?`, así que propagar significa retornos tempranos o cadenas de combinadores |
| Los errores son valores con tipo que llevan datos estructurados | El código asíncrono mezcla `Promise` y `Result`, y la combinación es torpe sin una biblioteca |
| Separación clara de los fallos de negocio y los errores de programación | Envolver cada excepción como un resultado destruye esa separación |
| Se compone con `map`, `andThen` y la coincidencia de patrones | Las uniones de errores crecen y deben mapearse entre capas |

La tensión central es lo explícito contra el ruido. Los resultados hacen visible cada camino de fallo, que es exactamente lo que quieres para los fallos que ven tus personas usuarias, y exactamente lo que no quieres para los cien fallos improbables que solo un manejador de nivel superior puede atender. Traza la línea a propósito: resultados para los casos sobre los que el negocio tiene una política, excepciones para todo lo demás, y adaptadores en la frontera que traducen uno en el otro.

## Notas de implementación

- **Mantén las uniones de errores por operación, no globales.** Un `PlaceOrderError` que enumera solo los fallos de colocar un pedido es más útil que un `AppError` con sesenta casos. Mapea entre capas con `mapErr`.
- **Convierte en las fronteras.** Envuelve las bibliotecas que lanzan excepciones con un adaptador como `fromPromise`, pero mapea solo las excepciones que entiendes; vuelve a lanzar el resto.
- **Devuelve `Promise<Result<T, E>>`, no una promesa que se rechaza con `E`.** Una promesa rechazada vuelve a ser una excepción, y su tipo es `any`.
- **Usa una biblioteca para un uso intensivo.** neverthrow, Effect y fp-ts proporcionan `ResultAsync`, sintaxis basada en generadores o `Either`, que reducen bastante el código repetitivo.
- **No ignores los resultados.** Rust marca `Result` como `#[must_use]`; en TypeScript, la regla de lint que señala las promesas sueltas no atrapa un resultado sin usar, así que la revisión de código y los nombres ayudan.
- **Evita `unwrap` fuera de las pruebas.** Convierte un fallo esperada de vuelta en un fallo del programa.
- **Prefiere esto sobre los códigos de error.** Un resultado es un código de error estructurado y con tipo que el compilador controla. La refactorización [Reemplazar código de error con excepción](../reemplazar-código-de-error-con-excepción/) resuelve el mismo problema del «código de error ignorado» en la dirección opuesta; elige por tipo de fallo, no por base de código.

## Usos conocidos

- `Result<T, E>` de Rust, el mecanismo de error por defecto para los errores recuperables, con el operador `?` para la propagación.
- `Either` y `ExceptT` de Haskell; `Either` de Scala y `EitherT` de Cats.
- `Result` de Swift, agregado a la biblioteca estándar en Swift 5.
- `Result` de Kotlin y `Either` de Arrow; el tipo `Result` de F#, muy usado con el estilo orientado a rieles.
- `std::expected` de C++23.
- Las bibliotecas de TypeScript neverthrow, Effect y fp-ts.
- La convención de Go de devolver pares `(value, error)` es un pariente cercano sin tipo suma, así que nada impide que quien llama use el valor sin revisar el error.

## Patrones relacionados

- [Tipo opción](../tipo-opción/): ausencia sin una razón; Result agrega la razón.
- [Programación orientada a rieles](../programación-orientada-a-rieles/): un estilo para componer funciones que devuelven resultados en pipelines de dos vías.
- [Mónada](../mónada/): el `andThen` de Result es el `flatMap` monádico, que es por lo que hace cortocircuito.
- [Funtor aplicativo](../funtor-aplicativo/): la alternativa acumuladora cuando necesitas cada error, no el primero.
- [Excepciones como control de flujo](../excepciones-como-control-de-flujo/): el antipatrón que los resultados suelen reemplazar.
- [Reemplazar código de error con excepción](../reemplazar-código-de-error-con-excepción/): la jugada opuesta, adecuada para los fallos que quienes llaman no pueden gestionar.
- [Tipo de datos algebraico](../tipo-de-datos-algebraico/): Result es un tipo suma de dos casos, y su error suele ser otro.
- [Analiza, no valides](../analiza-no-valides/): los analizadores devuelven resultados de forma natural, convirtiendo la entrada en bruto en valores con tipo o fallos explicados.

## Referencias y lecturas adicionales

- Steve Klabnik y Carol Nichols, *The Rust Programming Language*, capítulo 9.2, «Recoverable Errors with Result». <https://doc.rust-lang.org/book/ch09-02-recoverable-errors-with-result.html>
- Documentación de *The Rust Standard Library*, «Module std::result». <https://doc.rust-lang.org/std/result/>
- Scott Wlaschin, «Railway Oriented Programming», F# for Fun and Profit. <https://fsharpforfunandprofit.com/rop/>
- Scott Wlaschin, *Domain Modeling Made Functional*, Pragmatic Bookshelf, 2018. <https://pragprog.com/titles/swdddf/domain-modeling-made-functional/>
- Joe Duffy, «The Error Model», 2016. Una comparación detallada de los códigos de error, las excepciones y los resultados con tipo, desde el proyecto Midori. <https://joeduffyblog.com/2016/02/07/the-error-model/>
- Swift Evolution, «SE-0235: Add Result to the Standard Library». <https://github.com/swiftlang/swift-evolution/blob/main/proposals/0235-add-result.md>
- Documentación de la biblioteca `base` de Haskell, «Data.Either». <https://hackage.haskell.org/package/base/docs/Data-Either.html>
- neverthrow. <https://github.com/supermacro/neverthrow>
- Wikipedia, «Result type». <https://en.wikipedia.org/wiki/Result_type>
