---
title: Lente
slug: lente
category: functional
kind: pattern
summary: Un par de getter y setter de primera clase y componible que se enfoca en una parte de una estructura inmutable, para que puedas leer y actualizar campos profundos sin copiar a mano.
aliases:
  - Referencia funcional
  - Óptica
  - Lens
  - Functional reference
  - Optic
tags:
  - immutability
  - composition
  - functional-programming
  - state-management
related:
  - objeto-inmutable
  - copia-en-escritura
  - composición-de-funciones
  - función-de-orden-superior
  - reductor
  - tipo-de-datos-algebraico
  - función-pura
---
# Lente

## Resumen

Una lente es un valor que sabe cómo sacar una parte de una estructura más grande y cómo producir una estructura nueva con esa parte reemplazada. Como las lentes son valores ordinarios, puedes componerlas: una lente de un pedido a su dirección de envío, compuesta con una lente de una dirección a su código postal, es una lente de un pedido a su código postal. Las lentes hacen que las actualizaciones profundas de [objetos inmutables](https://en.wikipedia.org/wiki/Immutable_object) sean cortas, seguras y reutilizables.

## También conocido como

Referencia funcional (functional reference). Las lentes pertenecen a una familia más amplia llamada ópticas, que también incluye los prismas (para un caso de un tipo suma), los opcionales (para una parte que puede estar ausente) y los recorridos (para muchas partes a la vez).

## Intención

Separar la pregunta «¿en qué parte de esta estructura?» de la pregunta «¿qué cambio?», y hacer del «en qué parte» un valor reutilizable y componible que obedece leyes simples.

## Problema

El front end de tu proceso de pago guarda su estado como datos inmutables, como lo fomentan Redux y bibliotecas parecidas. El estado tiene esta forma: un checkout guarda un pedido; el pedido guarda un cliente, un bloque de envío y las líneas de artículos; el bloque de envío guarda una dirección; la dirección guarda un código postal.

La persona usuaria corrige el código postal. En un mundo mutable esto es una línea, `state.order.shipping.address.postalCode = "94107"`. En un mundo inmutable debes reconstruir cada objeto del camino:

```text
{ ...state, order: { ...state.order, shipping: { ...state.order.shipping,
  address: { ...state.order.shipping.address, postalCode: "94107" } } } }
```

Son cuatro niveles de spread para un campo, y la forma del camino se repite dos veces: una para leer y otra para escribir. Ahora multiplícalo por cada campo que la persona usuaria puede editar, cada reductor que toca el envío y cada refactorización que mueve `address` un nivel arriba o abajo. Cada copia es una oportunidad de esparcir el padre equivocado, perder un hermano o mutar por accidente. El conocimiento de que «el código postal vive en order, shipping, address» está embarrado en docenas de reductores en lugar de vivir en un solo lugar.

## Contexto y fuerzas

- **La inmutabilidad es valiosa.** Te da detección de cambios barata, depuración con viaje en el tiempo y compartición segura entre hilos o componentes.
- **La inmutabilidad hace verbosas las actualizaciones profundas.** Cada nivel del camino debe copiarse a mano.
- **Los caminos son conocimiento.** Dónde vive un campo es un hecho sobre tu modelo de datos que debería declararse una vez.
- **Las actualizaciones deberían componerse.** Si puedes actualizar una dirección, y puedes llegar a una dirección desde un pedido, deberías obtener gratis «actualizar la dirección de un pedido».
- **La seguridad de tipos importa.** Los caminos en cadena como `"order.shipping.address.postalCode"` son cortos pero no se revisan.
- **La familiaridad del equipo es limitada.** Las bibliotecas completas de ópticas cargan mucho vocabulario.

## Solución

Representa un enfoque en una parte `A` de un todo `S` como un par de funciones:

- `get: (s: S) => A` lee la parte.
- `set: (a: A) => (s: S) => S` devuelve un todo nuevo con la parte reemplazada, dejando intacto el original.

A partir de esas dos derivas `modify` (también llamada `over`), que aplica una función a la parte enfocada. Las lentes se componen: dadas `Lens<S, A>` y `Lens<A, B>` construyes `Lens<S, B>`, cuyo `get` lee a través de ambas y cuyo `set` reconstruye ambos niveles.

Una lente bien portada obedece tres leyes, nombradas por Foster y colegas en su trabajo sobre las transformaciones bidireccionales:

- **GetPut**: asignar lo que acabas de obtener no cambia nada. `set(get(s))(s)` es igual a `s`.
- **PutGet**: obtienes de vuelta lo que asignaste. `get(set(a)(s))` es igual a `a`.
- **PutPut**: una segunda asignación sobrescribe la primera. `set(b)(set(a)(s))` es igual a `set(b)(s)`.

Los participantes son:

- **Todo** (`S`): una estructura inmutable, como el estado del checkout.
- **Parte** (`A`): el campo enfocado o la vista derivada.
- **Lente**: el par de get y set.
- **Combinadores**: `compose`, `modify` y constructores como `prop` que construyen lentes para las claves de un objeto.
- **Clientes**: reductores, manejadores de formularios y pruebas que usan lentes en lugar de copias escritas a mano.

## Estructura

```mermaid
flowchart LR
    S[Checkout] -->|orderL| O[Order]
    O -->|shippingL| SH[Shipping]
    SH -->|addressL| A[Address]
    A -->|postalCodeL| P[postalCode]
    S -.->|"compose(orderL, shippingL, addressL, postalCodeL)"| P
```

Cada flecha sólida es una lente pequeña que conoce un nivel. La flecha punteada es su composición: una sola lente que lee y escribe el código postal desde la parte superior del estado. Las actualizaciones viajan de vuelta hacia arriba por la cadena, y cada nivel copia solo a sí mismo, así que las ramas no relacionadas del árbol se comparten, no se clonan.

## Ejemplo

Un kit mínimo de lentes:

```typescript
interface Lens<S, A> {
  readonly get: (whole: S) => A;
  readonly set: (part: A) => (whole: S) => S;
}

const lens = <S, A>(get: (s: S) => A, set: (a: A) => (s: S) => S): Lens<S, A> => ({ get, set });

const prop = <S, K extends keyof S>(key: K): Lens<S, S[K]> =>
  lens(
    (s) => s[key],
    (a) => (s) => ({ ...s, [key]: a }),
  );

function compose<S, A, B>(ab: Lens<S, A>, bc: Lens<A, B>): Lens<S, B>;
function compose<S, A, B, C>(ab: Lens<S, A>, bc: Lens<A, B>, cd: Lens<B, C>): Lens<S, C>;
function compose<S, A, B, C, D>(ab: Lens<S, A>, bc: Lens<A, B>, cd: Lens<B, C>, de: Lens<C, D>): Lens<S, D>;
function compose(...lenses: Lens<any, any>[]): Lens<any, any> {
  return lenses.reduce((outer, inner) =>
    lens(
      (s) => inner.get(outer.get(s)),
      (b) => (s) => outer.set(inner.set(b)(outer.get(s)))(s),
    ),
  );
}

const modify =
  <S, A>(l: Lens<S, A>) =>
  (f: (a: A) => A) =>
  (s: S): S =>
    l.set(f(l.get(s)))(s);
```

El modelo de dominio y sus lentes, declaradas una sola vez junto a los tipos:

```typescript
interface Address { readonly line1: string; readonly city: string; readonly postalCode: string; readonly country: string }
interface Shipping { readonly method: "standard" | "express"; readonly address: Address }
interface LineItem { readonly sku: string; readonly quantity: number; readonly unitPriceCents: number }
interface Order { readonly id: string; readonly shipping: Shipping; readonly items: readonly LineItem[] }
interface Checkout { readonly order: Order; readonly step: "cart" | "shipping" | "payment" }

const orderL = prop<Checkout, "order">("order");
const shippingL = prop<Order, "shipping">("shipping");
const addressL = prop<Shipping, "address">("address");
const methodL = prop<Shipping, "method">("method");
const itemsL = prop<Order, "items">("items");

const shippingAddressL = compose(orderL, shippingL, addressL);
const postalCodeL = compose(shippingAddressL, prop<Address, "postalCode">("postalCode"));
const shippingMethodL = compose(orderL, shippingL, methodL);
const orderItemsL = compose(orderL, itemsL);

// A lens to the item with a given SKU, for items known to be present.
const itemBySku = (sku: string): Lens<readonly LineItem[], LineItem> =>
  lens(
    (items) => {
      const found = items.find((i) => i.sku === sku);
      if (!found) throw new Error(`no line item ${sku}`);
      return found;
    },
    (item) => (items) => items.map((i) => (i.sku === sku ? item : i)),
  );
```

Los reductores se vuelven funciones de una línea que declaran la intención, no la plomería:

```typescript
type CheckoutAction =
  | { type: "postalCodeChanged"; postalCode: string }
  | { type: "expressSelected" }
  | { type: "quantityChanged"; sku: string; quantity: number };

function checkoutReducer(state: Checkout, action: CheckoutAction): Checkout {
  switch (action.type) {
    case "postalCodeChanged":
      return postalCodeL.set(action.postalCode.trim().toUpperCase())(state);
    case "expressSelected":
      return shippingMethodL.set("express")(state);
    case "quantityChanged": {
      const quantityL = compose(orderItemsL, itemBySku(action.sku), prop<LineItem, "quantity">("quantity"));
      return modify(quantityL)(() => Math.max(0, action.quantity))(state);
    }
  }
}

const initial: Checkout = {
  step: "shipping",
  order: {
    id: "ord_1042",
    shipping: { method: "standard", address: { line1: "1 Market St", city: "San Francisco", postalCode: "94105", country: "US" } },
    items: [{ sku: "MUG-01", quantity: 1, unitPriceCents: 1200 }],
  },
};

const next = checkoutReducer(initial, { type: "postalCodeChanged", postalCode: " 94107 " });
console.log(postalCodeL.get(next)); // "94107"
console.log(next.order.items === initial.order.items); // true: untouched branches are shared
```

Las leyes son una buena prueba de propiedades para cada lente que escribes a mano:

```typescript
function checkLensLaws<S, A>(l: Lens<S, A>, s: S, a: A, b: A, eq: (x: unknown, y: unknown) => boolean): boolean {
  const getPut = eq(l.set(l.get(s))(s), s);
  const putGet = eq(l.get(l.set(a)(s)), a);
  const putPut = eq(l.set(b)(l.set(a)(s)), l.set(b)(s));
  return getPut && putGet && putPut;
}
```

## Cuándo usarlo

- Mantienes inmutable el estado de la aplicación (Redux, arquitecturas al estilo Elm, proyecciones con fuente de eventos) y actualizas campos a más de uno o dos niveles de profundidad.
- Varios reductores o manejadores tocan el mismo camino anidado, y quieres declarar ese camino una vez.
- Quieres escribir código genérico sobre «algún campo de alguna estructura», como una biblioteca de formularios que enlaza las entradas con campos arbitrarios.
- Trabajas en un lenguaje con buen soporte de ópticas (lens de Haskell, Monocle de Scala, monocle-ts de TypeScript) y el equipo ya conoce el vocabulario.
- Necesitas vistas bidireccionales: presentar una estructura en una forma y escribir las ediciones de vuelta al original, que es el problema que Foster y colegas se propusieron resolver.

## Cuándo no usarlo

- La estructura es plana o poco profunda. El spread de objetos para un nivel es más claro que una lente.
- Igualmente mutas en el lugar, o usas un auxiliar de copia en escritura como Immer que te permite escribir «mutaciones» contra un borrador. Mezclarlos con lentes da dos formas de hacer lo mismo.
- El enfoque no siempre está presente (un campo opcional, una rama de una unión). Una lente simple debe lanzar una excepción o mentir; usa un opcional o un prisma, o código simple.
- El equipo no está familiarizado con las ópticas y la base de código tiene solo unas cuantas actualizaciones profundas. El coste de la abstracción supera el ahorro.
- El rendimiento es crítico en un bucle caliente. Las lentes compuestas asignan clausuras y objetos intermedios; mide el rendimiento antes de recurrir a ellas ahí.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Las actualizaciones inmutables profundas se vuelven una expresión. | Otra abstracción que aprender, sobre todo una vez que aparecen los prismas y los recorridos. |
| Los caminos hacia el modelo de datos tienen nombre y se reutilizan. | Los mensajes de error de las bibliotecas de ópticas muy genéricas pueden ser difíciles de leer. |
| La composición es mecánica y se revisa con tipos. | Los enfoques parciales (campos ausentes, casos de unión) necesitan otras ópticas, o la lente rompe sus leyes. |
| Las lentes que cumplen las leyes son fáciles de probar con propiedades. | Pequeño coste en tiempo de ejecución por las clausuras y las copias. |
| Las ramas sin cambios se comparten estructuralmente. | Las funciones `set` escritas a mano pueden violar las leyes en silencio. |

La tensión central está entre una herramienta pequeña y afilada y una teoría profunda y general. Un puñado de lentes escritas a mano sobre un modelo conocido es fácil de explicar y elimina casi todo el dolor de las actualizaciones anidadas. La jerarquía completa de ópticas (lentes, prismas, recorridos, isos y sus codificaciones de profuntores o de van Laarhoven) es mucho más poderosa, pero también es un vocabulario que todo el equipo debe compartir. Empieza en pequeño y crece solo cuando la versión simple se note forzada.

## Notas de implementación

- **Codificaciones.** El par de getter y setter que se muestra aquí es el más simple. La biblioteca lens de Haskell usa la codificación de van Laarhoven, donde una lente es una sola función polimórfica sobre un funtor, así que la composición de funciones ordinaria compone lentes. Las ópticas de profuntores generalizan esto aún más. No necesitas ninguna de las dos para obtener el beneficio práctico.
- **Lentes derivadas.** Una lente puede enfocarse en una vista calculada (por ejemplo, un precio en dólares respaldado por centavos), siempre que se cumplan las leyes. Revísalas; el redondeo suele romper PutGet.
- **Enfoques parciales.** `itemBySku` de arriba lanza una excepción cuando falta el artículo, lo que rompe la totalidad. El código de producción debería usar un opcional (una lente que puede fallar) o devolver la estructura sin cambios, según tu semántica.
- **Evita copias innecesarias.** Un `set` que escribe el mismo valor puede devolver el objeto original, lo que mantiene baratas las revisiones de igualdad referencial en los frameworks de interfaz.
- **Coloca las lentes junto a los tipos.** Declarar las lentes junto al modelo las vuelve parte de su interfaz pública, y un cambio de nombre de un campo falla al compilar en un solo lugar.
- **Bibliotecas.** monocle-ts proporciona lentes, prismas, opcionales y recorridos para TypeScript, con auxiliares que construyen una lente a partir de un camino de propiedades y eliminan casi todo el código repetitivo.

## Usos conocidos

- El paquete lens de Haskell, de Edward Kmett, es la biblioteca de ópticas más completa y popularizó la codificación de van Laarhoven.
- Monocle proporciona ópticas para Scala.
- monocle-ts lleva el mismo modelo a TypeScript.
- El lenguaje Boomerang y el sincronizador Harmony, de la Universidad de Pensilvania, usaron lentes para transformaciones bidireccionales de cadenas y árboles.
- Las bibliotecas de estado de front end de las tradiciones de Redux y Elm suelen emparejar un selector con un actualizador para el mismo camino, lo que es una lente en todo menos en el nombre.

## Patrones relacionados

- [Objeto inmutable](../objeto-inmutable/): las lentes existen para que los datos inmutables sean agradables de actualizar.
- [Copia en escritura](../copia-en-escritura/): el estilo alternativo (borradores de Immer, colecciones persistentes) para el mismo problema, que cambia los caminos explícitos por código con forma de mutación.
- [Composición de funciones](../composición-de-funciones/): la composición de lentes es composición de enfoques, y en la codificación de van Laarhoven es literalmente composición de funciones.
- [Función de orden superior](../función-de-orden-superior/): `modify` recibe una función y devuelve una función; las lentes se construyen a partir de esos combinadores.
- [Reductor](../reductor/): el principal cliente de las lentes en la gestión del estado de front end.
- [Tipo de datos algebraico](../tipo-de-datos-algebraico/): las lentes se enfocan en los campos de los tipos producto, mientras que los prismas se enfocan en los casos de los tipos suma.
- [Función pura](../función-pura/): `get` y `set` son puras, que es lo que da sentido a las leyes.

## Referencias y lecturas adicionales

- J. Nathan Foster, Michael B. Greenwald, Jonathan T. Moore, Benjamin C. Pierce y Alan Schmitt, «Combinators for bidirectional tree transformations: A linguistic approach to the view-update problem», *ACM Transactions on Programming Languages and Systems* 29(3), 2007.
- Edward Kmett, documentación del paquete lens, Hackage. <https://hackage.haskell.org/package/lens>
- Twan van Laarhoven, «CPS based functional references», 2009. La codificación detrás de la biblioteca lens de Haskell. <https://www.twanvl.nl/blog/haskell/cps-functional-references>
- Matthew Pickering, Jeremy Gibbons y Nicolas Wu, «Profunctor Optics: Modular Data Accessors», *The Art, Science, and Engineering of Programming* 1(2), 2017.
- Chris Penner, *Optics By Example*, Leanpub. <https://leanpub.com/optics-by-example>
- monocle-ts, ópticas funcionales para TypeScript. <https://github.com/gcanti/monocle-ts>
- Monocle, biblioteca de ópticas para Scala. <https://www.optics.dev/Monocle/>
- Documentación de Redux, «Immutable Update Patterns». El problema que resuelven las lentes, descrito desde el otro lado. <https://redux.js.org/usage/structuring-reducers/immutable-update-patterns>
- Wikipedia, «Bidirectional transformation». <https://en.wikipedia.org/wiki/Bidirectional_transformation>
