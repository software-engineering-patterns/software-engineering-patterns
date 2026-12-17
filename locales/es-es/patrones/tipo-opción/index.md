---
title: Tipo opción
slug: tipo-opción
category: functional
kind: pattern
summary: Representa un valor que puede estar ausente con un tipo explícito, ya sea Some(value) o None, para que el compilador obligue a cada quien llama a gestionar el caso faltante en lugar de dejar que se cuele null.
aliases:
  - Tipo opcional
  - Maybe
  - Optional
  - Option Type
tags:
  - functional-programming
  - type-safety
  - null-safety
  - error-handling
related:
  - tipo-resultado
  - objeto-nulo
  - funtor
  - mónada
  - tipo-de-datos-algebraico
  - haz-irrepresentables-los-estados-ilegales
  - caso-especial
  - analiza-no-valides
---
# Tipo opción

## Resumen

Un tipo opción envuelve un valor que podría no existir. Un valor de tipo `Option<A>` es `Some(a)` o `None`, y no puedes usar el `a` de adentro sin antes decir qué pasa cuando no hay ninguno. La ausencia pasa de ser una posibilidad invisible en cada referencia (el [puntero nulo](https://en.wikipedia.org/wiki/Null_pointer)) a la firma del tipo, donde el compilador la revisa. En TypeScript, `T | undefined` con `strictNullChecks` ya te da casi todo esto; un `Option` explícito se gana su lugar cuando la ausencia debe anidarse, viajar por código genérico o encadenarse con otros valores envueltos.

## También conocido como

Maybe (Haskell, Elm), Optional (Java, Swift), Option (Rust, Scala, F#, OCaml). `T?` de Swift y `T?` de Kotlin son [tipos anulables](https://en.wikipedia.org/wiki/Nullable_type) que revisa el compilador, un diseño muy relacionado.

## Intención

Hacer que «podría no haber un valor aquí» sea parte del tipo, para que la ausencia sea visible en cada uso, se gestione exactamente donde importa y sea imposible de olvidar.

## Problema

Un servicio de comercio electrónico envía pedidos. Cada pedido puede tener su propia dirección de envío; si no, se usa la dirección predeterminada del cliente; y si el cliente tampoco tiene una, el pedido debe esperar a que el cliente agregue una. El código que elige la dirección parece inofensivo:

```typescript
function shippingAddressFor(order: Order): Address {
  return order.shippingAddress || customers.get(order.customerId).defaultAddress;
}
```

Hay tres formas en que esto falle en tiempo de ejecución, y ninguna pista de ellas en la firma. La búsqueda del cliente puede devolver `undefined` para una cuenta eliminada, y `.defaultAddress` sobre `undefined` lanza una excepción. La dirección predeterminada en sí puede ser `null`, así que la función promete un `Address` y devuelve `null`, y el fallo ocurre tres llamadas después en la impresora de etiquetas. Y `||` trata un campo de cadena vacía como faltante, lo que puede o no ser lo que alguien pretendía.

Tony Hoare, que introdujo las referencias nulas en ALGOL W en 1965, llamó después a esa decisión su «error de mil millones de dólares», porque cada tipo de referencia incluye en silencio un valor que en realidad no es de ese tipo. El problema de fondo no es null en sí; es que el tipo `Address` no dice nada sobre si de verdad obtendrás una.

Un segundo problema, más sutil, aparece en la caché del mismo servicio. Los perfiles de cliente se guardan en caché, incluido el hecho de que un cliente no existe (caché negativa), para que las búsquedas repetidas de una cuenta eliminada no lleguen a la base de datos. Con `Map<string, Profile | undefined>`, `cache.get(id)` devuelve `undefined` tanto para «no está en caché» como para «está en caché como faltante». Dos tipos distintos de ausencia se colapsan en uno.

## Contexto y fuerzas

- **La ausencia es normal.** Las búsquedas fallan, los campos opcionales se omiten, las búsquedas no encuentran nada. Esto no son errores.
- **La ausencia es fácil de olvidar.** Si el tipo no la muestra, cada quien llama debe recordarla, y algunos no lo harán.
- **El respaldo correcto depende de quien llama.** Quien llama puede usar un valor por defecto, pedirle algo a la persona usuaria u omitir el elemento.
- **La ausencia puede anidarse.** «Todavía no se buscó» y «se buscó y no se encontró» son estados distintos.
- **El código genérico no debe tragarse la ausencia.** Un `find<T>` sobre una lista de `T | undefined` no puede distinguir un elemento faltante de un elemento que es `undefined`.
- **La ergonomía importa.** Si gestionar el caso faltante es torpe, las personas desarrolladoras lo eliminarán con una conversión forzada.

## Solución

Dale a la ausencia su propio tipo, una [unión etiquetada](https://en.wikipedia.org/wiki/Tagged_union) de dos casos, `Some` que guarda un valor y `None` que no guarda nada. Las funciones que podrían no producir un valor devuelven `Option<A>` en lugar de `A`. Quienes llaman no pueden alcanzar el valor sin gestionar `None`, ya sea haciendo coincidencia de patrones sobre los dos casos o usando combinadores:

- `map(f)` transforma el valor si está presente (Option es un [Funtor](../funtor/)).
- `flatMap(f)` encadena otra búsqueda que también podría estar ausente (Option es una [Mónada](../mónada/)).
- `getOrElse(default)` aporta un respaldo en el punto donde quien llama sabe cuál debería ser.
- `orElse(alternative)` prueba otra fuente.
- `match({ some, none })` gestiona ambos casos de forma explícita.

Los participantes son:

- **`Option<A>`**: el tipo unión.
- **`Some<A>`** y **`None`**: sus dos casos.
- **Constructores**: `some(a)`, `none` y `fromNullable(x)`, que convierte el `null` y el `undefined` del mundo exterior en la frontera.
- **Combinadores**: `map`, `flatMap`, `getOrElse`, `orElse`, `match`.

Option trata de la ausencia sin una razón. Si quien llama necesita saber por qué no hay valor (no encontrado, prohibido, se agotó el tiempo), usa un [Tipo resultado](../tipo-resultado/) en su lugar. Si quien llama no debería tener que pensar en la ausencia en absoluto porque existe un comportamiento neutro, puede encajar mejor un [Objeto nulo](../objeto-nulo/) o un [Caso especial](../caso-especial/).

## Estructura

```mermaid
classDiagram
    class Option~A~ {
        <<union>>
        +map(f) Option~B~
        +flatMap(f) Option~B~
        +getOrElse(fallback) A
    }
    class Some~A~ {
        +kind: "some"
        +value: A
    }
    class None {
        +kind: "none"
    }
    Option <|-- Some
    Option <|-- None
```

`Option<A>` es exactamente una de dos formas. `Some` lleva el valor; `None` no lleva nada. Los combinadores miran la etiqueta: en `Some` aplican la función, en `None` pasan `None` sin tocarlo, así que una cadena de búsquedas se detiene en silencio en la primera que falla. Solo el consumidor final decide qué hacer con `None`.

## Ejemplo

Una pequeña implementación de `Option`. En TypeScript basta con una unión discriminada más unas cuantas funciones; no se necesita una jerarquía de clases.

```typescript
type Option<A> = { readonly kind: "some"; readonly value: A } | { readonly kind: "none" };

const some = <A>(value: A): Option<A> => ({ kind: "some", value });
const none: Option<never> = { kind: "none" };
const fromNullable = <A>(a: A | null | undefined): Option<A> => (a == null ? none : some(a));

const Option = {
  map: <A, B>(oa: Option<A>, f: (a: A) => B): Option<B> => (oa.kind === "some" ? some(f(oa.value)) : none),
  flatMap: <A, B>(oa: Option<A>, f: (a: A) => Option<B>): Option<B> => (oa.kind === "some" ? f(oa.value) : none),
  orElse: <A>(oa: Option<A>, alternative: () => Option<A>): Option<A> => (oa.kind === "some" ? oa : alternative()),
  getOrElse: <A>(oa: Option<A>, fallback: () => A): A => (oa.kind === "some" ? oa.value : fallback()),
  match: <A, R>(oa: Option<A>, cases: { some: (a: A) => R; none: () => R }): R =>
    oa.kind === "some" ? cases.some(oa.value) : cases.none(),
};
```

Las funciones de dominio dicen en sus firmas que podrían no encontrar nada:

```typescript
interface Address { line1: string; city: string; postalCode: string; country: string }
interface Customer { id: string; email: string; defaultAddress: Address | null }
interface Order { id: string; customerId: string; shippingAddress?: Address }

const customers = new Map<string, Customer>();

const findCustomer = (id: string): Option<Customer> => fromNullable(customers.get(id));
const defaultAddressOf = (c: Customer): Option<Address> => fromNullable(c.defaultAddress);

function shippingAddressFor(order: Order): Option<Address> {
  return Option.orElse(fromNullable(order.shippingAddress), () =>
    Option.flatMap(findCustomer(order.customerId), defaultAddressOf),
  );
}
```

Quien llama decide qué significa la ausencia para él. El proceso de preparación de pedidos retiene el pedido; la página del pedido muestra un aviso:

```typescript
type FulfillmentStep = { action: "print-label"; address: Address } | { action: "hold"; reason: string };

const nextStep = (order: Order): FulfillmentStep =>
  Option.match<Address, FulfillmentStep>(shippingAddressFor(order), {
    some: (address) => ({ action: "print-label", address }),
    none: () => ({ action: "hold", reason: "Waiting for the customer to add a shipping address" }),
  });

const addressLine = (order: Order): string =>
  Option.getOrElse(
    Option.map(shippingAddressFor(order), (a) => `${a.line1}, ${a.city} ${a.postalCode}`),
    () => "No shipping address yet",
  );
```

El problema de la caché es donde un `Option` explícito le gana a `T | undefined`, porque las opciones se anidan y las uniones no. `undefined` del mapa significa «no está en caché»; un `none` en caché significa «lo revisamos y no existe ese cliente»:

```typescript
interface Profile { customerId: string; displayName: string }
declare function loadProfile(id: string): Promise<Profile | null>;

const profileCache = new Map<string, Option<Profile>>();

async function getProfile(id: string): Promise<Option<Profile>> {
  const cached = profileCache.get(id);
  if (cached !== undefined) return cached; // a hit, possibly a cached "not found"
  const loaded = fromNullable(await loadProfile(id));
  profileCache.set(id, loaded);
  return loaded;
}
```

Para los casos simples, el TypeScript idiomático obtiene casi todo el beneficio sin ningún envoltorio. Con `strictNullChecks` activado, `Address | undefined` es un tipo opción que el compilador hace cumplir, y el encadenamiento opcional y la coalescencia nula son su `flatMap` y su `getOrElse`:

```typescript
function shippingAddressLite(order: Order): Address | undefined {
  return order.shippingAddress ?? customers.get(order.customerId)?.defaultAddress ?? undefined;
}
```

## Cuándo usarlo

- Una función puede legítimamente no devolver nada: una búsqueda por ID, una búsqueda, el primer elemento de una lista posiblemente vacía, analizar un encabezado opcional.
- Un campo o un parámetro es de verdad opcional en el dominio, y quieres que cada quien lee lo vea.
- Necesitas distinguir capas de ausencia, como «no cargado» contra «cargado y vacío», o guardar la ausencia en un contenedor genérico.
- Encadenas varias búsquedas, cada una de las cuales puede fallar, y quieres que la cadena se detenga en silencio en la primera que falla.
- Tu lenguaje carece de seguridad ante null revisada por el compilador, así que un tipo explícito es la única forma de hacer visible la ausencia.

## Cuándo no usarlo

- Quien llama necesita saber por qué falta el valor. Usa un [Tipo resultado](../tipo-resultado/) con un error que describa la razón.
- En TypeScript con `strictNullChecks`, para un campo opcional simple o un valor de retorno. `T | undefined` con `?.` y `??` es el tipo opción idiomático y sin coste; un envoltorio agrega fricción con cada biblioteca que llamas.
- Existe un comportamiento neutro por defecto que todos los que llaman elegirían igualmente, como «sin descuento» o «usuario invitado». Un [Objeto nulo](../objeto-nulo/) elimina por completo la ramificación.
- El valor siempre debe estar presente, y su ausencia sería un error. Haz el campo obligatorio y falla rápido en la frontera en lugar de propagar una opción.
- Envolver colecciones: una lista vacía ya representa «ninguno»; `Option<Order[]>` suele invitar a la confusión entre «no hay lista» y «lista vacía».

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| La ausencia es visible en las firmas y la revisa el compilador | Otro tipo envoltorio que aprender, importar y convertir en las fronteras |
| Quienes llaman eligen el respaldo donde tienen el contexto para elegir bien | En TypeScript se solapa mucho con `T \| undefined`, así que los equipos deben elegir una convención |
| Las cadenas de búsquedas se detienen limpiamente en la primera que falla | No dice nada sobre por qué falta el valor |
| Las opciones se anidan, así que los distintos tipos de ausencia se mantienen distintos | El uso excesivo esparce las opciones hasta lo profundo de código que simplemente debería requerir un valor |
| Funciona de forma uniforme en el código genérico | Una asignación por cada valor envuelto, lo que importa solo en los caminos calientes |

La tensión central es lo explícito contra la fricción. Cada lugar al que podría faltarle un valor debería decirlo, pero cada envoltorio también cuesta una conversión, una importación y una decisión en el punto de llamada. La respuesta pragmática en TypeScript es dejar que las revisiones de null del compilador hagan la mayor parte del trabajo, convertir a un `Option` explícito solo cuando la ausencia se anida o viaja por código genérico, y empujar la gestión de la ausencia a los bordes para que el núcleo del programa trabaje con valores que definitivamente están ahí.

## Notas de implementación

- **Convierte en la frontera.** Usa `fromNullable` donde los datos entran desde JSON, bases de datos o bibliotecas, y mantén `null` fuera del núcleo.
- **Nunca devuelvas `null` desde una función tipada como `Option`.** Eso reintroduce el problema con pasos extra. Lo mismo vale para `Optional` de Java, que nunca debería ser `null` en sí mismo.
- **No uses opciones para los campos de formatos persistidos o de transmisión** a menos que el serializador las entienda. Guarda el valor anulable simple y convierte al leer.
- **Evita `get()` o `unwrap()` en el código de aplicación.** `unwrap` de Rust y `Optional.get` de Java lanzan una excepción ante la ausencia; cada llamada es una pequeña afirmación de que sabes más que el tipo.
- **Prefiere `??` sobre `||`** en TypeScript simple, para que `0`, `""` y `false` no se traten como faltantes.
- **Combina las opciones independientes de forma aplicativa.** Construir un objeto a partir de tres partes opcionales que deben estar todas presentes es una operación del [Funtor aplicativo](../funtor-aplicativo/), no tres revisiones anidadas.

## Usos conocidos

- `Maybe` de Haskell y `Maybe` de Elm, que no tienen null en absoluto.
- `Option<T>` de Rust, con `map`, `and_then`, `unwrap_or` y el operador `?` para el retorno temprano ante `None`.
- `java.util.Optional` de Java, introducido en Java 8 como tipo de retorno para las consultas que pueden no tener resultado.
- `Optional` de Swift (`T?`) con `if let` y el encadenamiento opcional; los tipos anulables de Kotlin con `?.` y `?:`.
- `Option` de Scala, `option` de OCaml y de F#.
- `strictNullChecks`, el encadenamiento opcional (`?.`) y la coalescencia nula (`??`) de TypeScript; fp-ts y Effect proporcionan tipos `Option` explícitos.

## Patrones relacionados

- [Tipo resultado](../tipo-resultado/): como Option, pero el caso de fallo lleva un error que explica qué salió mal.
- [Objeto nulo](../objeto-nulo/): reemplaza la ausencia con un objeto que no hace nada, para que quienes llaman no necesiten revisar en absoluto.
- [Caso especial](../caso-especial/): un objeto específico del dominio para un caso inusual (un cliente desconocido), un primo más rico del Objeto nulo.
- [Funtor](../funtor/) y [Mónada](../mónada/): Option es una de las instancias más simples de cada uno, y el lugar más fácil para aprenderlos.
- [Tipo de datos algebraico](../tipo-de-datos-algebraico/): Option es un tipo suma de dos casos, el ejemplo canónico.
- [Haz irrepresentables los estados ilegales](../haz-irrepresentables-los-estados-ilegales/): Option convierte «usó un valor faltante» en un error de compilación en lugar de un fallo en tiempo de ejecución.
- [Analiza, no valides](../analiza-no-valides/): analizar en la frontera convierte la entrada anulable en opciones o valores obligatorios, una sola vez.

## Referencias y lecturas adicionales

- Tony Hoare, «Null References: The Billion Dollar Mistake», charla en QCon London, 2009. <https://www.infoq.com/presentations/Null-References-The-Billion-Dollar-Mistake-Tony-Hoare/>
- Yaron Minsky, «OCaml for the Masses», *ACM Queue*, 9(9), 2011. Habla de los tipos opción y de cómo un sistema de tipos descarta clases enteras de errores.
- Documentación de *The Rust Standard Library*, «Module std::option». <https://doc.rust-lang.org/std/option/>
- Oracle, documentación de la API de Java SE 8, «Class Optional<T>». <https://docs.oracle.com/javase/8/docs/api/java/util/Optional.html>
- Documentación de la biblioteca `base` de Haskell, «Data.Maybe». <https://hackage.haskell.org/package/base/docs/Data-Maybe.html>
- Documentación de TypeScript, referencia de TSConfig, «strictNullChecks». <https://www.typescriptlang.org/tsconfig#strictNullChecks>
- Scott Wlaschin, *Domain Modeling Made Functional*, Pragmatic Bookshelf, 2018. <https://pragprog.com/titles/swdddf/domain-modeling-made-functional/>
- Wikipedia, «Option type». <https://en.wikipedia.org/wiki/Option_type>
