---
title: Programación orientada a rieles
slug: programación-orientada-a-rieles
category: functional
kind: pattern
summary: Compone pasos que pueden fallar como un pipeline de dos vías, donde el éxito fluye por una vía y el primer error desvía el resto de la ejecución a una vía de fallo.
aliases:
  - ROP
  - Manejo de errores de dos vías
  - Railway-Oriented Programming
  - Two-track error handling
tags:
  - error-handling
  - composition
  - functional-programming
  - validation
related:
  - tipo-resultado
  - mónada
  - composición-de-funciones
  - tipo-opción
  - falla-rápido
  - analiza-no-valides
  - núcleo-funcional-capa-imperativa
---
# Programación orientada a rieles

## Resumen

La programación orientada a rieles (ROP, por sus siglas en inglés) es una forma de construir un flujo de trabajo a partir de funciones pequeñas que pueden fallar cada una, sin escribir un `if` después de cada llamada. Cada paso devuelve un éxito o un fallo, y un puñado de funciones adaptadoras unen los pasos en un pipeline con dos vías: los valores viajan por la vía del éxito hasta que algo falla, y en ese punto el error viaja por la vía del fallo directo hasta el final. Scott Wlaschin le puso nombre a la metáfora y la popularizó en 2014.

## También conocido como

ROP, gestión de errores de dos vías (two-track error handling). Por debajo es composición monádica sobre un [Tipo resultado](../tipo-resultado/), a menudo llamado `Either` en Haskell, Scala y fp-ts.

## Intención

Permitirte escribir el camino feliz de una operación de varios pasos como una línea recta de pasos con nombre, mientras cada fallo sigue siendo un valor con tipo que quien llama debe gestionar, y ninguno es una [excepción](https://en.wikipedia.org/wiki/Exception_handling) oculta.

## Problema

Imagina un extremo de recepción de pedidos. Llega una solicitud con el correo de un cliente, las líneas del carrito y un token de pago. Antes de poder aceptar el pedido debes revisar el formato del correo, rechazar un carrito vacío, confirmar el inventario de cada línea, calcular el precio, cobrar la tarjeta mediante un SDK de terceros que lanza una excepción ante un rechazo y escribir un registro de auditoría.

Escrito de forma ingenua, el manejador es una escalera de guardas: validar, `if (!valid) return 400`; revisar el inventario, `if (!available) return 409`; envolver el cobro en `try`/`catch`, mapear la excepción a un 402. Cada guarda es fácil. La escalera completa no. El flujo de negocio real (validar, reservar, poner precio, cobrar) queda enterrado bajo la fontanería de errores, los casos de error se expresan de tres formas distintas (códigos de retorno, `null`, excepciones), y nada impide que la siguiente persona desarrolladora agregue un paso y olvide su guarda. Peor aún, la firma de la función no dice nada sobre cómo puede fallar, así que quien llama y mapea los fallos a códigos de estado HTTP tiene que leer el cuerpo para encontrarlos todos.

Las excepciones parecen la cura porque se saltan las guardas, pero cambian un problema por otro: los caminos de fallo se vuelven invisibles en los tipos, un error de dedo y una tarjeta rechazada viajan por el mismo `catch`, y pierdes la capacidad de ver, desde la firma, qué pasos pueden fallar y cómo.

## Contexto y fuerzas

- **Los fallos esperados son parte del dominio.** «Agotado» y «tarjeta rechazada» son resultados del negocio, no errores de programación. Merecen nombres y tipos.
- **El camino feliz debería leerse como el requisito.** Quienes revisan y las personas expertas del dominio deberían reconocer «validar, reservar, poner precio, cobrar» en el código.
- **Cada paso debería ser pequeño y poder probarse solo.** Una función que valida un correo no debería saber de pagos.
- **Quienes llaman necesitan información exhaustiva de los errores.** La capa HTTP debe mapear cada fallo a una respuesta, y el compilador debería quejarse cuando aparece un fallo nuevo.
- **El código real mezcla estilos.** Algunos pasos no pueden fallar, algunos solo causan efectos secundarios y algunos vienen de bibliotecas que lanzan excepciones.
- **El cortocircuito suele ser lo correcto, pero no siempre.** Detenerse en el primer fallo de inventario, sí; informar solo del primero de cinco errores de campos de un formulario, probablemente no.

## Solución

Haz que cada paso que puede fallar sea una función «agujas»: recibe una entrada simple y devuelve un `Result`, que es `ok(value)` o `err(error)`. Luego usa unos cuantos adaptadores pequeños para acomodar cada tipo de paso en un riel de dos vías:

- **`andThen`** (también llamado `bind` o `flatMap`) conecta una función agujas. En la vía del éxito llama a la función; en la vía del fallo deja pasar el error sin tocarlo.
- **`map`** eleva una función que no puede fallar a la vía del éxito.
- **`tee`** ejecuta un efecto secundario (registro, métricas, una escritura de auditoría) en la vía del éxito y deja pasar la entrada sin cambios.
- **`tryCatch`** envuelve una función que lanza excepciones, convirtiéndolas en valores de fallo en la frontera.
- **`mapError`** transforma los errores en la vía del fallo, normalmente para unificar los tipos de error de distintos subsistemas.

Los participantes son:

- **Result**: una [unión etiquetada](https://en.wikipedia.org/wiki/Tagged_union) de éxito y fallo.
- **Funciones agujas**: pasos del dominio de la forma `input => Result<output, error>`.
- **Adaptadores**: los combinadores de arriba que convierten las funciones de una vía y las de callejón sin salida en funciones de dos vías.
- **Pipeline**: el flujo de trabajo compuesto, construido con [composición de funciones](https://en.wikipedia.org/wiki/Function_composition_(computer_science)) o un auxiliar `pipe`.
- **Tipo de error**: una unión de cada fallo del dominio que el flujo de trabajo puede producir.
- **Manejador del borde**: el único lugar, normalmente en la capa imperativa, que hace coincidencia de patrones sobre el `Result` final y lo convierte en una respuesta.

## Estructura

```mermaid
flowchart LR
    In([request]) --> V[validateEmail]
    V -- ok --> C[validateCart]
    C -- ok --> S[reserveStock]
    S -- ok --> P[priceOrder]
    P -- ok --> CH[chargeCard]
    CH -- ok --> Out([ok: confirmation])
    V -- err --> F([err: OrderError])
    C -- err --> F
    S -- err --> F
    CH -- err --> F
```

La vía del éxito corre de izquierda a derecha a través de cada paso. Cada función agujas puede desviarse a la vía del fallo, y una vez ahí, cada adaptador posterior simplemente reenvía el error. `priceOrder` no tiene salida de fallo porque no puede fallar; `map` la eleva al riel. El manejador del borde a la derecha inspecciona en qué vía terminó el valor.

## Ejemplo

Primero, el riel en sí: un tipo `Result` y los adaptadores.

```typescript
type Result<T, E> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: E };

const ok = <T>(value: T): Result<T, never> => ({ ok: true, value });
const err = <E>(error: E): Result<never, E> => ({ ok: false, error });

const andThen =
  <T, U, E>(f: (value: T) => Result<U, E>) =>
  (result: Result<T, E>): Result<U, E> =>
    result.ok ? f(result.value) : result;

const map =
  <T, U, E>(f: (value: T) => U) =>
  (result: Result<T, E>): Result<U, E> =>
    result.ok ? ok(f(result.value)) : result;

const tee =
  <T, E>(f: (value: T) => void) =>
  (result: Result<T, E>): Result<T, E> => {
    if (result.ok) f(result.value);
    return result;
  };

const tryCatch =
  <T, U, E>(f: (value: T) => U, onThrow: (cause: unknown) => E) =>
  (value: T): Result<U, E> => {
    try {
      return ok(f(value));
    } catch (cause) {
      return err(onThrow(cause));
    }
  };

function pipe<A, B>(a: A, ab: (a: A) => B): B;
function pipe<A, B, C>(a: A, ab: (a: A) => B, bc: (b: B) => C): C;
function pipe<A, B, C, D>(a: A, ab: (a: A) => B, bc: (b: B) => C, cd: (c: C) => D): D;
function pipe<A, B, C, D, E>(a: A, ab: (a: A) => B, bc: (b: B) => C, cd: (c: C) => D, de: (d: D) => E): E;
function pipe<A, B, C, D, E, F>(a: A, ab: (a: A) => B, bc: (b: B) => C, cd: (c: C) => D, de: (d: D) => E, ef: (e: E) => F): F;
function pipe<A, B, C, D, E, F, G>(a: A, ab: (a: A) => B, bc: (b: B) => C, cd: (c: C) => D, de: (d: D) => E, ef: (e: E) => F, fg: (f: F) => G): G;
function pipe(a: unknown, ...fns: Array<(x: unknown) => unknown>): unknown {
  return fns.reduce((acc, fn) => fn(acc), a);
}
```

Después, el dominio: una unión de errores y una función pequeña por paso.

```typescript
interface OrderLine { sku: string; quantity: number }
interface OrderRequest { customerEmail: string; lines: OrderLine[]; cardToken: string }
interface ReservedOrder extends OrderRequest { reservationId: string }
interface PricedOrder extends ReservedOrder { totalCents: number }
interface Confirmation { orderId: string; chargeId: string; totalCents: number }

type OrderError =
  | { kind: "InvalidEmail"; email: string }
  | { kind: "EmptyCart" }
  | { kind: "OutOfStock"; sku: string; requested: number; available: number }
  | { kind: "PaymentDeclined"; reason: string };

interface Inventory {
  available(sku: string): number;
  reserve(lines: OrderLine[]): string;
}
interface PaymentGateway {
  charge(token: string, amountCents: number): { id: string }; // throws on decline
}
interface PriceList { unitPriceCents(sku: string): number }

const validateEmail = (req: OrderRequest): Result<OrderRequest, OrderError> =>
  /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(req.customerEmail)
    ? ok(req)
    : err({ kind: "InvalidEmail", email: req.customerEmail });

const validateCart = (req: OrderRequest): Result<OrderRequest, OrderError> =>
  req.lines.length > 0 && req.lines.every((l) => l.quantity > 0) ? ok(req) : err({ kind: "EmptyCart" });

const reserveStock =
  (inventory: Inventory) =>
  (req: OrderRequest): Result<ReservedOrder, OrderError> => {
    for (const line of req.lines) {
      const available = inventory.available(line.sku);
      if (available < line.quantity) {
        return err({ kind: "OutOfStock", sku: line.sku, requested: line.quantity, available });
      }
    }
    return ok({ ...req, reservationId: inventory.reserve(req.lines) });
  };

const priceOrder =
  (prices: PriceList) =>
  (order: ReservedOrder): PricedOrder => ({
    ...order,
    totalCents: order.lines.reduce((sum, l) => sum + prices.unitPriceCents(l.sku) * l.quantity, 0),
  });

const chargeCard = (gateway: PaymentGateway) =>
  tryCatch(
    (order: PricedOrder): Confirmation => ({
      orderId: order.reservationId,
      chargeId: gateway.charge(order.cardToken, order.totalCents).id,
      totalCents: order.totalCents,
    }),
    (cause): OrderError => ({
      kind: "PaymentDeclined",
      reason: cause instanceof Error ? cause.message : String(cause),
    }),
  );
```

El flujo de trabajo ahora se lee como el requisito, y el manejador del borde es el único lugar que trata con el fallo:

```typescript
interface Deps { inventory: Inventory; prices: PriceList; gateway: PaymentGateway; audit: (msg: string) => void }

const placeOrder = (deps: Deps, req: OrderRequest): Result<Confirmation, OrderError> =>
  pipe(
    validateEmail(req),
    andThen(validateCart),
    andThen(reserveStock(deps.inventory)),
    map(priceOrder(deps.prices)),
    tee((o: PricedOrder) => deps.audit(`pricing ${o.reservationId} at ${o.totalCents}`)),
    andThen(chargeCard(deps.gateway)),
  );

function toHttp(result: Result<Confirmation, OrderError>): { status: number; body: unknown } {
  if (result.ok) return { status: 201, body: result.value };
  const e = result.error;
  switch (e.kind) {
    case "InvalidEmail":
      return { status: 400, body: { message: `Invalid email: ${e.email}` } };
    case "EmptyCart":
      return { status: 400, body: { message: "Cart is empty" } };
    case "OutOfStock":
      return { status: 409, body: { sku: e.sku, available: e.available } };
    case "PaymentDeclined":
      return { status: 402, body: { message: e.reason } };
    default: {
      const unreachable: never = e;
      return unreachable;
    }
  }
}

// Usage in a request handler
const response = toHttp(
  placeOrder(deps, { customerEmail: "ana@example.com", lines: [{ sku: "MUG-01", quantity: 2 }], cardToken: "tok_123" }),
);
```

Fíjate en lo que el pipeline no contiene: ningún `if` después de cada paso y ningún `try` alrededor de la llamada de pago. Si agregas un caso `"FraudSuspected"` a `OrderError`, la revisión de `never` en `toHttp` no compila hasta que lo mapees.

## Cuándo usarlo

- Un flujo de trabajo encadena varios pasos, más de uno de los cuales puede fallar con un error de negocio esperado y con significado.
- Quienes llaman necesitan distinguir los tipos de fallo (para los códigos de estado HTTP, los mensajes a las personas usuarias o los reintentos) y quieres que el compilador haga cumplir que se gestione cada tipo.
- Estás construyendo un diseño de [Núcleo funcional, capa imperativa](../núcleo-funcional-capa-imperativa/) y quieres que el núcleo devuelva valores en lugar de lanzar excepciones.
- Integras bibliotecas que lanzan excepciones y quieres contenerlas en una frontera en lugar de dejar que se filtren por tu código de dominio.
- Pipelines de validación y análisis, donde cada etapa refina los datos (consulta [Analiza, no valides](../analiza-no-valides/)).

## Cuándo no usarlo

- Las únicas fallos son errores de programación o fallos de verdad irrecuperables (sin memoria, estado corrupto). Deja que lancen excepciones y fallen; envolverlas en `Result` agrega ceremonia sin beneficio.
- Necesitas recolectar cada error en lugar de detenerte en el primero, como en un formulario con diez campos. Usa un estilo de validación acumuladora (un [Funtor aplicativo](../funtor-aplicativo/) sobre los errores) en lugar del cortocircuito.
- El flujo es de uno o dos pasos. Un `if` simple es más claro que una biblioteca de combinadores.
- Tu equipo o tu base de código se basan firmemente en excepciones, y una isla solitaria de `Result` forzaría conversiones constantes en cada frontera.
- El flujo de control de verdad se ramifica (pasos distintos según los datos, bucles, reintentos). Un riel es lineal; forzar la lógica ramificada en él produce lambdas anidadas ilegibles. Escríbelo como código ordinario que devuelve un `Result`.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| El camino feliz se lee como una lista de pasos del dominio con nombre. | Requiere un vocabulario pequeño (`andThen`, `map`, `tee`) que las personas nuevas deben aprender. |
| Cada fallo esperado es visible en el tipo de retorno. | Los tipos de error deben unificarse, lo que puede significar llamadas repetitivas a `mapError` entre subsistemas. |
| Las revisiones de exhaustividad atrapan los tipos de fallo sin gestionar en tiempo de compilación. | Las trazas de la pila son menos útiles, porque los fallos son valores en lugar de errores lanzados. |
| Los pasos son pequeños, puros y trivialmente probables de forma unitaria. | Los pasos asíncronos necesitan un conjunto paralelo de adaptadores, o una biblioteca que gestione las promesas. |
| Las excepciones se contienen en fronteras explícitas. | El cortocircuito esconde los errores posteriores, lo que está mal para la validación de estilo formulario. |
| Agregar un paso es un cambio de una línea. | El uso excesivo convierte el código simple en acertijos sin puntos. |

La tensión central es visibilidad contra ceremonia. ROP hace explícitos y revisables los caminos de fallo, lo que rinde mucho cuando hay muchos y le importan a quienes llaman. Cuando los fallos son raras, irrecuperables o poco interesantes, ese mismo carácter explícito se vuelve ruido. El propio Wlaschin escribió una continuación, «Against Railway-Oriented Programming», que advierte contra usar la técnica para todo: úsala para los errores del dominio, no para cada fallo concebible.

## Notas de implementación

- **Prefiere una biblioteca en producción.** En TypeScript, neverthrow, fp-ts (`Either` y `TaskEither`) y Effect proporcionan tipos parecidos a `Result` con soporte asíncrono, buena inferencia y `pipe`. La versión hecha a mano de arriba está bien para aprender y para bases de código pequeñas.
- **Rieles asíncronos.** Los pasos reales llegan a bases de datos. O haces que cada adaptador acepte `Promise<Result<T, E>>`, o usas un tipo de resultado asíncrono dedicado. No mezcles funciones `async` que lanzan excepciones con otras que devuelven fallos; elige una convención por capa.
- **Los errores son datos.** Dale a cada error un discriminador `kind` y los campos que quien llama necesita para actuar. Evita envolver solo un mensaje de texto; pierdes la capacidad de hacer coincidencia.
- **Errores del dominio contra pánicos.** Mantén estrecho `tryCatch`. Atrapar cada excepción y convertirla en `PaymentDeclined` también convierte un `TypeError` de un error de programación en un resultado del negocio. Inspecciona la causa y vuelve a lanzar lo que no reconozcas.
- **Efectos secundarios y orden.** `tee` solo se ejecuta en la vía del éxito. Si necesitas un comportamiento de «ejecutar siempre» (liberar una reserva de inventario después de un cobro fallido), haz explícita esa compensación en el borde o en un paso dedicado; el riel no lo hace por ti.
- **Pruebas.** Prueba cada función agujas con entradas que caigan en cada vía, luego prueba el pipeline con una dependencia simulada que falle en cada paso y afirma que llega el tipo de error correcto.

## Usos conocidos

- Las charlas de F# de Scott Wlaschin y su libro *Domain Modeling Made Functional* usan ROP en todo el ejemplo de toma de pedidos.
- El tipo `Result` de Rust y el operador `?` implementan la misma composición con cortocircuito en el lenguaje mismo.
- Las bibliotecas de TypeScript neverthrow, fp-ts y Effect proporcionan tipos de resultado y combinadores de estilo riel.
- La mónada `Either` de Haskell y `Either` de Scala con comprensiones for son la misma idea con nombres monádicos.

## Patrones relacionados

- [Tipo resultado](../tipo-resultado/): el tipo de datos de dos vías que compone ROP; ROP es el estilo de composición, Result es el valor.
- [Mónada](../mónada/): `andThen` es el bind monádico; ROP es una explicación amigable y centrada en el dominio de la mónada `Either`.
- [Tipo opción](../tipo-opción/): un primo de una vía con un hueco para la ausencia sin explicación.
- [Composición de funciones](../composición-de-funciones/): ROP es composición, adaptada para funciones cuya salida tiene dos formas.
- [Funtor aplicativo](../funtor-aplicativo/): la alternativa cuando necesitas acumular todos los errores en lugar de detenerte en el primero.
- [Falla rápido](../falla-rápido/): el principio que hace cumplir la vía con cortocircuito.
- [Analiza, no valides](../analiza-no-valides/): cada paso devuelve un tipo más refinado, lo que encaja de forma natural en un riel.
- [Núcleo funcional, capa imperativa](../núcleo-funcional-capa-imperativa/): el manejador del borde que desenvuelve el resultado final pertenece a la capa.

## Referencias y lecturas adicionales

- Scott Wlaschin, «Railway Oriented Programming», fsharpforfunandprofit.com, 2014. La charla, las diapositivas y el artículo originales. <https://fsharpforfunandprofit.com/rop/>
- Scott Wlaschin, «Against Railway-Oriented Programming», fsharpforfunandprofit.com, 2019. Cuándo no usar la técnica. <https://fsharpforfunandprofit.com/posts/against-railway-oriented-programming/>
- Scott Wlaschin, *Domain Modeling Made Functional*, Pragmatic Bookshelf, 2018. <https://pragprog.com/titles/swdddf/domain-modeling-made-functional/>
- Eugenio Moggi, «Notions of computation and monads», *Information and Computation* 93(1), 1991. La teoría detrás de componer cómputos con efectos como el fallo.
- Philip Wadler, «Monads for functional programming», en *Advanced Functional Programming*, Lecture Notes in Computer Science 925, Springer, 1995.
- Documentación de Rust, «Module std::result». <https://doc.rust-lang.org/std/result/>
- neverthrow, errores con seguridad de tipos para JavaScript y TypeScript. <https://github.com/supermacro/neverthrow>
- Documentación de fp-ts. <https://gcanti.github.io/fp-ts/>
- Wikipedia, «Result type». <https://en.wikipedia.org/wiki/Result_type>
