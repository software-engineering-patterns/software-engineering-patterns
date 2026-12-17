---
title: Funtor
slug: funtor
category: functional
kind: pattern
summary: Un tipo que envuelve valores en alguna estructura o contexto y ofrece una operación map que cumple leyes, para que puedas transformar los valores sin desempaquetar ni alterar la estructura que los rodea.
aliases:
  - Mapeable
  - Functor
  - Mappable
tags:
  - functional-programming
  - type-classes
  - category-theory
  - composition
related:
  - funtor-aplicativo
  - mónada
  - tipo-opción
  - tipo-resultado
  - función-de-orden-superior
  - composición-de-funciones
  - función-pura
  - plegado
---
# Funtor

## Resumen

Un funtor es cualquier tipo que guarda valores dentro de alguna estructura (una lista, un valor opcional, una respuesta de red pendiente, una página paginada) y proporciona una operación `map` que aplica una función ordinaria a esos valores mientras deja la estructura exactamente como estaba. Dos leyes simples hacen predecible a `map`: mapear la función identidad no cambia nada, y mapear dos funciones una tras otra es igual a mapear su composición. Si has llamado a `Array.prototype.map`, ya usaste uno.

## También conocido como

Mapeable (Mappable). Haskell llama a la operación `fmap`; Rust, Java, Scala y JavaScript la llaman `map`; la especificación Fantasy Land para JavaScript llama a la interfaz Functor y al método `fantasy-land/map`.

## Intención

Separar «qué hacer con un valor» de «dónde vive el valor». Escribes una sola vez una función simple de `A` a `B`, y cada funtor la eleva a su propio mundo: de una lista de `A` a una lista de `B`, de un quizá-`A` a un quizá-`B`, de un `A` cargando-o-fallido-o-cargado al mismo estado con un `B`.

## Problema

Imagina la pantalla de pedidos de una aplicación de back-office. La API devuelve una página de registros de pedidos en su propio formato de transmisión: claves en snake_case, marcas de tiempo como cadenas ISO, importes como céntimos enteros. La pantalla necesita filas de vista con objetos `Date` y moneda con formato. Además, la página está envuelta en un estado de datos remotos, porque la solicitud puede estar inactiva, cargando, fallida o terminada.

La primera versión del convertidor queda así:

```typescript
function toView(state: any) {
  if (state.status !== "success") return state;
  const rows = [];
  for (const dto of state.data.items) {
    rows.push({ id: dto.id, placedAt: new Date(dto.placed_at), total: formatMoney(dto) });
  }
  return { status: "success", data: { items: rows, cursor: state.data.cursor, total: state.data.total } };
}
```

La lógica de negocio real, convertir un registro de pedido en una fila, es una sola línea. Todo lo demás es plomería: revisar el estado, recorrer en un bucle y reconstruir la página acordándose de copiar `cursor` y `total`. La siguiente pantalla (facturas) necesita la misma plomería con otra línea en medio, y también la que sigue (reembolsos). Alguien terminará olvidando copiar `cursor`, y la paginación se romperá en silencio en una sola pantalla. La plomería también es donde se pierden los tipos, que es por lo que esta versión está tipada con `any`.

## Contexto y fuerzas

- **La lógica de negocio trata por naturaleza de valores individuales.** «Dale formato a este pedido» no se preocupa de si hay cero, uno o cincuenta pedidos, ni de si ya llegaron.
- **Los datos llegan envueltos.** Las colecciones, los valores opcionales, los resultados asíncronos, las páginas, los árboles y los resultados de análisis guardan valores dentro de una estructura extra.
- **Las reglas del envoltorio deben preservarse.** Una página debe conservar su cursor; una solicitud fallida debe seguir fallida; un árbol debe conservar su forma.
- **La repetición genera desviaciones.** El código de desempaquetar, transformar y volver a empaquetar escrito a mano se copia, y las copias divergen.
- **Los tipos deberían sobrevivir al viaje.** Una transformación de `OrderDto` a `OrderRow` debería convertir `Page<OrderDto>` en `Page<OrderRow>` sin conversiones forzadas.
- **TypeScript no tiene tipos de orden superior.** No puedes escribir directamente una sola interfaz genérica `Functor<F>`, así que el patrón normalmente vive como una convención: cada contenedor recibe su propio `map`.

## Solución

Dale a cada tipo envoltorio una función `map` con la firma `map<A, B>(fa: F<A>, f: (a: A) => B): F<B>`. La función entra en la estructura, aplica `f` a cada valor que contiene (cero, uno o muchos) y reconstruye la misma estructura alrededor de los resultados. Nunca inspecciona lo que hace `f` y nunca cambia la estructura según los valores.

El nombre viene de la [teoría de categorías](https://en.wikipedia.org/wiki/Category_theory), donde un [funtor](https://en.wikipedia.org/wiki/Functor) mapea tanto objetos como flechas entre categorías preservando la identidad y la composición. En programación las dos leyes son:

1. **Identidad.** `map(fa, x => x)` es igual a `fa`.
2. **Composición.** `map(fa, x => g(f(x)))` es igual a `map(map(fa, f), g)`.

Las leyes son lo que hace útil al patrón en lugar de decorativo. La identidad dice que `map` no puede colar cambios propios, como descartar elementos o reiniciar un cursor. La composición dice que puedes fusionar dos pasadas en una, o dividir una en dos, sin cambiar el resultado, lo que te permite refactorizar los pipelines con confianza.

Los participantes son:

- **El tipo funtor** `F<A>`: la estructura o el contexto, como `Array<A>`, `Page<A>` o `RemoteData<E, A>`.
- **`map`**: la operación que eleva una función dentro de la estructura.
- **La función mapeada** `f: A => B`: código simple que no sabe nada de `F`. Debería ser una [Función pura](../función-pura/) para que las leyes se cumplan en la práctica.

Los funtores se componen. Si `Page` es un funtor y `RemoteData` es un funtor, entonces `RemoteData<E, Page<A>>` también es un funtor: mapeas el exterior con una función que mapea el interior. Así es como la pantalla de pedidos se reducirá a una línea.

## Estructura

```mermaid
flowchart LR
    A["A: OrderDto"] -- "f" --> B["B: OrderRow"]
    FA["F of A: Page of OrderDto"] -- "map(f)" --> FB["F of B: Page of OrderRow"]
    A -. "held inside" .-> FA
    B -. "held inside" .-> FB
```

La fila de arriba es código ordinario: una función de un valor a un valor. La fila de abajo es la misma función después de que `map` la elevó a la estructura `F`. Las flechas punteadas muestran que cada `F` simplemente guarda valores del tipo de arriba. El cuadrado «conmuta»: convertir un DTO y luego envolverlo da la misma respuesta que envolverlo y luego mapear, que es la ley de composición en forma de dibujo.

## Ejemplo

Empieza con los dos envoltorios del problema. Cada uno recibe un `map` pequeño y con tipos.

```typescript
type RemoteData<E, A> =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "failure"; error: E }
  | { status: "success"; data: A };

const mapRemote = <E, A, B>(rd: RemoteData<E, A>, f: (a: A) => B): RemoteData<E, B> =>
  rd.status === "success" ? { status: "success", data: f(rd.data) } : rd;

interface Page<A> {
  readonly items: readonly A[];
  readonly cursor: string | null;
  readonly totalCount: number;
}

const mapPage = <A, B>(page: Page<A>, f: (a: A) => B): Page<B> => ({
  ...page,
  items: page.items.map(f),
});
```

El código de dominio ahora es una función simple sobre un pedido:

```typescript
interface OrderDto {
  id: string;
  placed_at: string;
  total_cents: number;
  currency: string;
}

interface OrderRow {
  id: string;
  placedAt: Date;
  total: string;
}

const toRow = (dto: OrderDto): OrderRow => ({
  id: dto.id,
  placedAt: new Date(dto.placed_at),
  total: new Intl.NumberFormat("en-US", { style: "currency", currency: dto.currency }).format(
    dto.total_cents / 100,
  ),
});
```

Y la pantalla compone los dos funtores con la función de dominio. Sin revisiones de estado, sin bucles, sin copiar `cursor`:

```typescript
const ordersState: RemoteData<Error, Page<OrderDto>> = {
  status: "success",
  data: {
    items: [
      { id: "ord_1042", placed_at: "2026-03-02T14:05:00Z", total_cents: 12_950, currency: "USD" },
      { id: "ord_1043", placed_at: "2026-03-02T15:40:00Z", total_cents: 4_200, currency: "USD" },
    ],
    cursor: "eyJpZCI6Im9yZF8xMDQzIn0",
    totalCount: 318,
  },
};

const view: RemoteData<Error, Page<OrderRow>> = mapRemote(ordersState, (page) => mapPage(page, toRow));
// view.status === "success", rows formatted, cursor and totalCount untouched.
// If ordersState were "loading" or "failure", view would be the same state, retyped.
```

Las pantallas de facturas y de reembolsos reutilizan `mapRemote` y `mapPage` con sus propios convertidores de una línea. Como cada `map` se escribe una sola vez, el error del cursor del problema solo puede existir en un lugar, y las pruebas de abajo lo atraparían.

Las leyes son baratas de probar con aserciones ordinarias, y son la mejor prueba de regresión que puede tener un `map`:

```typescript
import assert from "node:assert/strict";

const samplePage: Page<OrderDto> = ordersState.status === "success" ? ordersState.data : { items: [], cursor: null, totalCount: 0 };
const cents = (dto: OrderDto) => dto.total_cents;
const withTax = (amount: number) => Math.round(amount * 1.08);

// Identity: mapping x => x changes nothing, including cursor and totalCount.
assert.deepEqual(mapPage(samplePage, (x) => x), samplePage);

// Composition: one pass with the composed function equals two passes.
assert.deepEqual(
  mapPage(samplePage, (dto) => withTax(cents(dto))),
  mapPage(mapPage(samplePage, cents), withTax),
);
```

## Cuándo usarlo

- Tienes un tipo envoltorio (página, árbol, valor opcional, resultado, estado de datos remotos, sobre de evento) y el código no deja de desempaquetarlo, cambiar el contenido y volver a empaquetarlo.
- Quieres que las funciones de dominio que operan sobre valores individuales funcionen sin cambios sobre colecciones, resultados asíncronos y valores opcionales.
- Estás diseñando un tipo de biblioteca y quieres que quienes llaman transformen su contenido sin depender de sus detalles internos.
- Quieres refactorizar un pipeline de datos (fusionar o dividir pasadas) y necesitas una garantía de que el resultado no cambiará.
- Estás construyendo hacia el [Funtor aplicativo](../funtor-aplicativo/) o la [Mónada](../mónada/); ambos requieren primero un `map` que cumpla las leyes.

## Cuándo no usarlo

- La transformación debe cambiar la estructura en sí, por ejemplo, filtrar los pedidos cancelados u ordenar por fecha. Eso no es `map`; usa `filter`, un ordenamiento o un [Plegado](../plegado/).
- La función que quieres aplicar devuelve otro valor envuelto (un opcional, un resultado, una promesa). Mapear produce `F<F<B>>` anidado; lo que quieres es el `flatMap` de la [Mónada](../mónada/).
- Necesitas combinar dos valores envueltos independientes, como un correo validado y una dirección validada. El `map` simple solo admite uno; recurre al [Funtor aplicativo](../funtor-aplicativo/).
- La función mapeada tiene efectos secundarios que deben ejecutarse un número preciso de veces o en un orden preciso. Las leyes del funtor permiten que las implementaciones fusionen, salten o pospongan llamadas (las colecciones perezosas lo hacen), así que los efectos dentro de `map` son una trampa.
- El equipo no gana nada con el vocabulario. Un bucle `for` local sobre un array, en un solo lugar, no necesita una abstracción con nombre de la teoría de categorías.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| La lógica de dominio se reduce a funciones simples sobre valores individuales | Cada contenedor necesita su propio `map`; TypeScript no puede abstraer sobre todos los funtores a la vez sin trucos de codificación |
| Las reglas que preservan la estructura viven exactamente en un lugar por tipo | Las leyes son convenciones; el compilador no las revisa |
| La ley de composición permite fusionar y refactorizar los pipelines con seguridad | Los funtores anidados llevan a llamadas `map` anidadas que algunas personas encuentran densas |
| Los tipos fluyen: `Page<OrderDto>` se vuelve `Page<OrderRow>` sin conversiones forzadas | Los efectos dentro de las funciones mapeadas rompen el razonamiento que te dan las leyes |
| Vocabulario compartido entre arrays, opcionales, resultados y valores asíncronos | El nombre abstracto puede intimidar a quienes ya usan `.map` a diario |

La tensión central está entre la generalidad y lo directo. Un `map` convierte cada envoltorio en algo que puedes tratar de forma uniforme, y las leyes hacen fiable esa uniformidad. El coste es un nivel más de indirección y, en TypeScript, algo de repetición, porque el lenguaje no puede expresar «cualquier `F` con un `map`» como una sola interfaz. En la práctica el trato se inclina mucho a favor de `map` para los tipos que son tuyos: escríbelo una vez, prueba las dos leyes, y el resto de la base de código se simplifica.

## Notas de implementación

- **Mantén `map` total y ciego a la estructura.** No debe ramificarse según los valores, descartar elementos ni tocar los metadatos. Si lo hace, es una operación distinta y merece otro nombre.
- **Las promesas son casi funtores.** `Promise.prototype.then` mapea, pero también aplana cualquier thenable devuelto, así que `then` con una función que devuelve una promesa se comporta como `flatMap`. Esto rompe la ley de composición para esas funciones, que es por lo que la comunidad de Fantasy Land no trata a las promesas nativas como funtores que cumplen las leyes. Usa `then` como `map` solo con funciones que devuelven valores simples.
- **Existen codificaciones de tipos de orden superior.** Bibliotecas como fp-ts y Effect simulan los [tipos de orden superior](https://en.wikipedia.org/wiki/Higher-kinded_type) con registros a nivel de tipos para que una sola interfaz `Functor` pueda describir muchos contenedores. Funcionan, a costa de tipos y mensajes de error más pesados. Para la mayor parte del código de aplicación, un `map` por tipo basta.
- **Cuidado con los tipos de varios parámetros.** Para `RemoteData<E, A>` o `Result<E, A>`, `map` apunta por convención al último parámetro. Un `mapError` separado (a veces llamado `mapLeft`) gestiona el otro lado, y tener ambos hace del tipo un bifuntor.
- **Primos contravariantes.** Algunos tipos consumen valores en lugar de producirlos, como los comparadores y los validadores. Admiten `contramap` (adaptar la entrada), no `map`. Un `Comparator<Order>` construido a partir de un `Comparator<number>` mediante `contramap(order => order.totalCents)` es el patrón al revés.
- **Prueba las leyes con propiedades.** Las herramientas de pruebas basadas en propiedades como fast-check pueden generar páginas y funciones aleatorias y revisar la identidad y la composición en miles de casos.

## Usos conocidos

- `Array.prototype.map` de JavaScript, la operación de funtor más usada en la práctica.
- La [clase de tipos](https://en.wikipedia.org/wiki/Type_class) `Functor` de Haskell en la biblioteca `base`, con `fmap` y el operador `<$>`.
- `Option::map`, `Result::map` e `Iterator::map` de Rust.
- `Optional.map` y `Stream.map` de Java.
- Las colecciones estándar de Scala, más la clase de tipos `Functor` de la biblioteca Cats.
- Las especificaciones Fantasy Land y Static Land, que definen una interfaz Functor para las bibliotecas de JavaScript; fp-ts proporciona instancias de `Functor` para sus tipos de datos.

## Patrones relacionados

- [Funtor aplicativo](../funtor-aplicativo/): agrega la capacidad de combinar varios valores envueltos independientes; cada aplicativo es un funtor.
- [Mónada](../mónada/): agrega `flatMap` para secuenciar pasos donde cada paso devuelve un valor envuelto; cada mónada es un funtor.
- [Tipo opción](../tipo-opción/): un funtor sobre «quizá un valor»; `map` se salta la función cuando el valor está ausente.
- [Tipo resultado](../tipo-resultado/): un funtor sobre «un valor o un error»; `map` transforma el éxito y deja pasar los errores.
- [Función de orden superior](../función-de-orden-superior/): `map` es una función de orden superior, y el patrón del funtor es lo que la hace reutilizable entre estructuras.
- [Composición de funciones](../composición-de-funciones/): la ley de composición ata `map` directamente a la composición de funciones simples.
- [Función pura](../función-pura/): las leyes solo se cumplen en la práctica cuando las funciones mapeadas son puras.
- [Plegado](../plegado/): cuando necesitas colapsar la estructura en un resumen en lugar de preservarla.

## Referencias y lecturas adicionales

- Philip Wadler, «Theorems for free!», *Proceedings of the Fourth International Conference on Functional Programming Languages and Computer Architecture* (FPCA), ACM, 1989. Muestra cómo un tipo polimórfico restringe lo que puede hacer una función, incluido cómo debe conmutar con `map`.
- Philip Wadler, «Comprehending Monads», *Mathematical Structures in Computer Science*, 2(4), 1992. Introduce `map` como parte de la estructura detrás de las listas por comprensión y las mónadas.
- Brent Yorgey, «The Typeclassopedia», *The Monad.Reader*, número 13, 2009. El recorrido estándar por Functor, Applicative, Monad y Monoid. <https://wiki.haskell.org/Typeclassopedia>
- Saunders Mac Lane, *Categories for the Working Mathematician*, 2.ª edición, Springer, 1998. La fuente matemática del término.
- Bartosz Milewski, *Category Theory for Programmers*, 2019. Un tratamiento orientado a quienes programan de los funtores y sus leyes.
- Documentación de la biblioteca `base` de Haskell, «Data.Functor». <https://hackage.haskell.org/package/base/docs/Data-Functor.html>
- Especificación Fantasy Land. <https://github.com/fantasyland/fantasy-land>
- Documentación de fp-ts. <https://gcanti.github.io/fp-ts/>
- Wikipedia, «Functor (functional programming)». <https://en.wikipedia.org/wiki/Functor_(functional_programming)>
