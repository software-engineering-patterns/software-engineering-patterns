---
title: Lens
slug: lens
category: functional
kind: pattern
summary: A first-class, composable getter and setter pair that focuses on one part of an immutable structure, so you can read and update deep fields without hand-written copying.
aliases:
  - Functional reference
  - Optic
tags:
  - immutability
  - composition
  - functional-programming
  - state-management
related:
  - immutable-object
  - copy-on-write
  - function-composition
  - higher-order-function
  - reducer
  - algebraic-data-type
  - pure-function
---

# Lens

## Summary

A lens is a value that knows how to get one part out of a larger structure and how to produce a new structure with that part replaced. Because lenses are ordinary values, you can compose them: a lens from an order to its shipping address, composed with a lens from an address to its postal code, is a lens from an order to its postal code. Lenses make deep updates of [immutable objects](https://en.wikipedia.org/wiki/Immutable_object) short, safe, and reusable.

## Also known as

Functional reference. Lenses belong to a wider family called optics, which also includes prisms (for one case of a sum type), optionals (for a part that may be absent), and traversals (for many parts at once).

## Intent

Separate the question "where in this structure?" from the question "what change?", and make the "where" a reusable, composable value that obeys simple laws.

## Problem

Your checkout front end keeps its state as immutable data, as Redux and similar libraries encourage. The state looks like this: a checkout holds an order; the order holds a customer, a shipping block, and line items; the shipping block holds an address; the address holds a postal code.

The user corrects the postal code. In a mutable world this is one line, `state.order.shipping.address.postalCode = "94107"`. In an immutable world you must rebuild every object on the path:

```text
{ ...state, order: { ...state.order, shipping: { ...state.order.shipping,
  address: { ...state.order.shipping.address, postalCode: "94107" } } } }
```

That is four levels of spread for one field, and the shape of the path is repeated twice: once to read and once to write. Now multiply by every field the user can edit, every reducer that touches shipping, and every refactoring that moves `address` up or down a level. Each copy is a chance to spread the wrong parent, drop a sibling, or mutate by accident. The knowledge "the postal code lives at order, shipping, address" is smeared across dozens of reducers instead of living in one place.

## Context and forces

- **Immutability is valuable.** It gives you cheap change detection, time travel debugging, and safe sharing between threads or components.
- **Immutability makes deep updates verbose.** Every level on the path must be copied by hand.
- **Paths are knowledge.** Where a field lives is a fact about your data model that should be stated once.
- **Updates should compose.** If you can update an address, and you can reach an address from an order, you should get "update an order's address" for free.
- **Type safety matters.** String paths like `"order.shipping.address.postalCode"` are short but unchecked.
- **The team's familiarity is limited.** Full optics libraries carry a lot of vocabulary.

## Solution

Represent a focus on a part `A` of a whole `S` as a pair of functions:

- `get: (s: S) => A` reads the part.
- `set: (a: A) => (s: S) => S` returns a new whole with the part replaced, leaving the original untouched.

From those two you derive `modify` (also called `over`), which applies a function to the focused part. Lenses compose: given `Lens<S, A>` and `Lens<A, B>` you build `Lens<S, B>` whose `get` reads through both and whose `set` rebuilds both levels.

A well-behaved lens obeys three laws, named by Foster and colleagues in their work on bidirectional transformations:

- **GetPut**: setting what you just got changes nothing. `set(get(s))(s)` equals `s`.
- **PutGet**: you get back what you set. `get(set(a)(s))` equals `a`.
- **PutPut**: a second set overwrites the first. `set(b)(set(a)(s))` equals `set(b)(s)`.

The participants are:

- **Whole** (`S`): an immutable structure, such as checkout state.
- **Part** (`A`): the focused field or derived view.
- **Lens**: the get and set pair.
- **Combinators**: `compose`, `modify`, and constructors such as `prop` that build lenses for object keys.
- **Clients**: reducers, form handlers, and tests that use lenses instead of hand-written copies.

## Structure

```mermaid
flowchart LR
    S[Checkout] -->|orderL| O[Order]
    O -->|shippingL| SH[Shipping]
    SH -->|addressL| A[Address]
    A -->|postalCodeL| P[postalCode]
    S -.->|"compose(orderL, shippingL, addressL, postalCodeL)"| P
```

Each solid arrow is a small lens that knows one level. The dashed arrow is their composition: a single lens that reads and writes the postal code from the top of the state. Updates travel back up the chain, and each level copies only itself, so unrelated branches of the tree are shared, not cloned.

## Example

A minimal lens toolkit:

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

The domain model and the lenses for it, declared once next to the types:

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

Reducers become one-liners that state intent, not plumbing:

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

The laws make a good property test for every lens you write by hand:

```typescript
function checkLensLaws<S, A>(l: Lens<S, A>, s: S, a: A, b: A, eq: (x: unknown, y: unknown) => boolean): boolean {
  const getPut = eq(l.set(l.get(s))(s), s);
  const putGet = eq(l.get(l.set(a)(s)), a);
  const putPut = eq(l.set(b)(l.set(a)(s)), l.set(b)(s));
  return getPut && putGet && putPut;
}
```

## When to use

- You keep application state immutable (Redux, Elm-style architectures, event-sourced projections) and update fields more than one or two levels deep.
- Several reducers or handlers touch the same nested path, and you want that path declared once.
- You want to write generic code over "some field of some structure", such as a form library that binds inputs to arbitrary fields.
- You work in a language with good optics support (Haskell's lens, Scala's Monocle, TypeScript's monocle-ts) and the team already knows the vocabulary.
- You need bidirectional views: present a structure in one shape and write edits back to the original, which is the problem Foster and colleagues set out to solve.

## When to not use

- The structure is flat or shallow. Object spread for one level is clearer than a lens.
- You mutate in place anyway, or use a copy-on-write helper such as Immer that lets you write "mutations" against a draft. Mixing those with lenses gives two ways to do the same thing.
- The focus is not always present (an optional field, one branch of a union). A plain lens must throw or lie; use an optional or prism, or plain code.
- The team is unfamiliar with optics and the codebase has only a few deep updates. The abstraction cost outweighs the savings.
- Performance is critical in a hot loop. Composed lenses allocate closures and intermediate objects; profile before you reach for them there.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Deep immutable updates become one expression. | Another abstraction to learn, especially once prisms and traversals appear. |
| Paths into the data model are named and reused. | Error messages from heavily generic optics libraries can be hard to read. |
| Composition is mechanical and type-checked. | Partial foci (absent fields, union cases) need other optics, or the lens breaks its laws. |
| Lawful lenses are easy to test with properties. | Small runtime overhead from closures and copies. |
| Unchanged branches are structurally shared. | Hand-written `set` functions can silently violate the laws. |

The central tension is between a small, sharp tool and a deep, general theory. A handful of hand-written lenses over a known model is easy to explain and removes most of the pain of nested updates. The full optics hierarchy (lenses, prisms, traversals, isos, and their profunctor or van Laarhoven encodings) is far more powerful, but it is also a vocabulary that the whole team must share. Start small and grow only when the simple version visibly strains.

## Implementation notes

- **Encodings.** The getter and setter pair shown here is the simplest. Haskell's lens library uses the van Laarhoven encoding, where a lens is a single function polymorphic over a functor, so ordinary function composition composes lenses. Profunctor optics generalize this further. You do not need either to get the practical benefit.
- **Derived lenses.** A lens can focus on a computed view (for example, a price in dollars backed by cents), as long as the laws hold. Check them; rounding often breaks PutGet.
- **Partial foci.** `itemBySku` above throws when the item is missing, which breaks totality. Production code should use an optional (a lens that may miss) or return the structure unchanged, depending on your semantics.
- **Avoid needless copies.** A `set` that writes the same value can return the original object, which keeps referential-equality checks in UI frameworks cheap.
- **Colocate lenses with types.** Declaring lenses next to the model makes them part of its public interface, and a field rename fails to compile in one place.
- **Libraries.** monocle-ts provides lenses, prisms, optionals, and traversals for TypeScript, with helpers that build a lens from a property path and remove most boilerplate.

## Known uses

- Haskell's lens package by Edward Kmett is the most comprehensive optics library and popularized the van Laarhoven encoding.
- Monocle provides optics for Scala.
- monocle-ts brings the same model to TypeScript.
- The Boomerang language and the Harmony synchronizer, from the University of Pennsylvania, used lenses for bidirectional string and tree transformations.
- Front-end state libraries in the Redux and Elm traditions often pair a selector with an updater for the same path, which is a lens in all but name.

## Related patterns

- [Immutable Object](../immutable-object/): lenses exist to make immutable data pleasant to update.
- [Copy-on-Write](../copy-on-write/): the alternative style (Immer drafts, persistent collections) for the same problem, trading explicit paths for mutation-shaped code.
- [Function Composition](../function-composition/): lens composition is composition of focus, and in the van Laarhoven encoding it is literally function composition.
- [Higher-Order Function](../higher-order-function/): `modify` takes a function and returns a function; lenses are built from such combinators.
- [Reducer](../reducer/): the main client of lenses in front-end state management.
- [Algebraic Data Type](../algebraic-data-type/): lenses focus on fields of product types, while prisms focus on cases of sum types.
- [Pure Function](../pure-function/): `get` and `set` are pure, which is what makes the laws meaningful.

## References and further reading

- J. Nathan Foster, Michael B. Greenwald, Jonathan T. Moore, Benjamin C. Pierce, and Alan Schmitt, "Combinators for bidirectional tree transformations: A linguistic approach to the view-update problem", *ACM Transactions on Programming Languages and Systems* 29(3), 2007.
- Edward Kmett, lens package documentation, Hackage. <https://hackage.haskell.org/package/lens>
- Twan van Laarhoven, "CPS based functional references", 2009. The encoding behind Haskell's lens library. <https://www.twanvl.nl/blog/haskell/cps-functional-references>
- Matthew Pickering, Jeremy Gibbons, and Nicolas Wu, "Profunctor Optics: Modular Data Accessors", *The Art, Science, and Engineering of Programming* 1(2), 2017.
- Chris Penner, *Optics By Example*, Leanpub. <https://leanpub.com/optics-by-example>
- monocle-ts, functional optics for TypeScript. <https://github.com/gcanti/monocle-ts>
- Monocle, optics library for Scala. <https://www.optics.dev/Monocle/>
- Redux documentation, "Immutable Update Patterns". The problem lenses solve, described from the other side. <https://redux.js.org/usage/structuring-reducers/immutable-update-patterns>
- Wikipedia, "Bidirectional transformation". <https://en.wikipedia.org/wiki/Bidirectional_transformation>
