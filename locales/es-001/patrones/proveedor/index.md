---
title: Proveedor
slug: proveedor
category: user-interface
kind: pattern
summary: Coloca un valor en la parte de arriba de un subárbol de componentes para que cualquier descendiente pueda leerlo directamente, sin pasarlo por cada componente intermedio.
aliases:
  - Proveedor de contexto
  - Patrón proveedor
  - Provider
  - Context Provider
  - Provider Pattern
tags:
  - react
  - state-management
  - dependency-injection
  - front-end
related:
  - inyección-de-dependencias
  - localizador-de-servicios
  - datos-globales
  - componentes-compuestos
  - flux
  - observador
  - almacenamiento-local-de-hilo
  - componente-de-orden-superior
---
# Proveedor

## Resumen

El patrón Proveedor pone un valor a disposición de todo un subárbol de un árbol de componentes. Un componente proveedor se coloca cerca de la parte de arriba y guarda el valor; cualquier descendiente, a cualquier profundidad, puede leerlo pidiéndolo, sin que los componentes intermedios lo vayan pasando como props. La API de Context de React es la implementación más conocida, y la misma idea aparece en el `provide`/`inject` de Vue, en el contexto de Svelte, en los inyectores jerárquicos de Angular y en el paquete `provider` de Flutter. Es [inyección de dependencias](https://en.wikipedia.org/wiki/Dependency_injection) con alcance a través del árbol de la interfaz.

## También conocido como

Proveedor de contexto (Context Provider), patrón proveedor (Provider Pattern). Al lado que consume se le suele llamar "consumidor", y al problema que resuelve se le suele llamar "prop drilling" (perforación de props).

## Intención

Compartir datos o servicios con muchos componentes de un subárbol sin pasarlos por las props de cada componente intermedio, manteniendo el valor acotado a ese subárbol y reemplazable para las pruebas.

## Problema

Considera la tienda en línea de un comercio. El carrito de compras se necesita en muchos lugares: la insignia del encabezado muestra el número de artículos, las tarjetas de producto muestran "En el carrito" y un botón para agregar, el cajón del minicarrito enumera los artículos, la página de checkout muestra los totales y un carrusel de recomendaciones en lo profundo de una página de producto esconde los artículos que ya están en el carrito.

El estado del carrito vive en el componente `App`, y cada consumidor está varios niveles más abajo. Así que `App` pasa `cart` y `addToCart` a `Layout`, que los pasa a `Header` y a `Page`. `Page` los pasa a `ProductPage`, que los pasa a `ProductDetails` y a `RecommendationsSection`, que los pasa a `Carousel`, que los pasa a cada `ProductCard`. La mayoría de esos componentes nunca usan el carrito. Lo reenvían porque algo debajo de ellos sí lo usa.

Este prop drilling duele de tres formas. La interfaz de props de cada componente intermedio menciona el carrito, así que agregar una nueva acción del carrito implica editar seis firmas. Los componentes que deberían ser reutilizables (`Carousel`, `Layout`) ahora están acoplados a los tipos del carrito. Y mover `RecommendationsSection` a otra página la rompe hasta que alguien reconstruya la cadena de props en el camino nuevo.

Una variable a nivel de módulo, `export const cart = ...`, evitaría la cadena, pero entonces todas las pruebas comparten un mismo carrito, un servidor que dibuja dos peticiones a la vez mezcla sus carritos y no puedes dibujar una previsualización con un carrito falso. Quieres algo que se comporte como un global para los componentes que lo necesitan, pero que esté acotado y sea reemplazable como una prop.

## Contexto y fuerzas

- **Algunos datos se necesitan a lo ancho y a lo profundo.** La persona usuaria actual, el tema, el idioma y la región, la moneda, los feature flags, el carrito, un cliente para obtener datos.
- **A los componentes intermedios no les debería importar.** Los componentes de layout y de listas deberían seguir siendo genéricos y no reenviar datos que nunca usan.
- **El alcance importa.** Una prueba, una previsualización en storybook, un modal dibujado con otro tema o una petición en el servidor necesitan su propio valor.
- **Los globales son tentadores y peligrosos.** Un singleton a nivel de módulo es fácil de alcanzar e imposible de sobrescribir por subárbol. Ver [Datos globales](../datos-globales/).
- **Las dependencias deberían seguir siendo visibles.** Las entradas escondidas hacen que los componentes sean más difíciles de entender y de reutilizar.
- **Las actualizaciones tienen un costo.** Cuando un valor proporcionado cambia, cada componente que lo lee se vuelve a dibujar.

## Solución

Crea un objeto de contexto, dibuja un componente proveedor con el valor en la parte alta del árbol y lee el valor con una búsqueda desde cualquier descendiente. La búsqueda sube por el árbol y devuelve el valor del proveedor más cercano.

Los participantes son:

- **Contexto**: una llave tipada que identifica un tipo de valor proporcionado, como `CartContext`. Puede definir un valor predeterminado para cuando no existe un proveedor, pero un proveedor faltante normalmente es un bug.
- **Componente proveedor**: es dueño del valor o lo recibe, y dibuja `<CartContext.Provider value={...}>` alrededor de sus hijos. Decide el alcance: todo lo que está debajo de él ve este valor.
- **Consumidor**: cualquier descendiente que lee el valor, en React mediante `useContext`, normalmente envuelto en un hook personalizado como `useCart()` que agrega una verificación de proveedor faltante.
- **Proveedor anidado** (opcional): un proveedor más abajo en el árbol que sobrescribe el valor para su subárbol, como una sección con tema oscuro dentro de una página clara.

La distinción importante con los vecinos de este catálogo:

- Frente a la [Inyección de dependencias](../inyección-de-dependencias/), el Proveedor es inyección de dependencias donde el "contenedor" es el árbol de componentes y el alcance es un subárbol. Los consumidores todavía piden la dependencia por llave, así que el lado que consume se parece más a una búsqueda que a la inyección por constructor.
- Frente al [Localizador de servicios](../localizador-de-servicios/), la búsqueda no es global. Se resuelve contra el ancestro más cercano, y eso es lo que hace posibles las sobrescrituras por subárbol y las pruebas aisladas.
- Frente a los [Datos globales](../datos-globales/), el valor tiene un dueño y un alcance, y puedes reemplazarlo dibujando otro proveedor.
- Frente al [Almacenamiento local de hilo](../almacenamiento-local-de-hilo/), el alcance es una posición en el árbol de la interfaz en lugar de un hilo de ejecución, pero la motivación es la misma: contexto ambiental sin pasar parámetros.

## Estructura

```mermaid
flowchart TD
    App --> CP["CartProvider (value: cart, actions)"]
    CP --> Layout
    Layout --> Header
    Header --> Badge["CartBadge: useCart()"]
    Layout --> Page
    Page --> ProductPage
    ProductPage --> Recs[RecommendationsSection]
    Recs --> Carousel
    Carousel --> Card["ProductCard: useCart(), useCartActions()"]
    Page --> Checkout["CheckoutSummary: useCart()"]
```

`CartProvider` envuelve la aplicación una sola vez. `Layout`, `Page`, `ProductPage`, `RecommendationsSection` y `Carousel` no saben nada del carrito. Los tres consumidores lo leen directamente con hooks, y React los vuelve a dibujar cuando cambia el valor proporcionado.

## Ejemplo

La lógica del carrito es un [Reductor](../reductor/), así que los cambios de estado son puros y fáciles de probar. El proveedor es dueño del reductor, se sincroniza con el servidor y divide el estado y las acciones en dos contextos para que los componentes que solo despachan no se vuelvan a dibujar cuando cambia el contenido del carrito.

```tsx
import { createContext, useContext, useEffect, useMemo, useReducer, type ReactNode } from "react";

export interface CartLine { sku: string; name: string; unitPriceCents: number; quantity: number }
export interface CartState {
  lines: CartLine[];
  status: "idle" | "syncing" | "error";
  revision: number; // bumped by local edits only, so loading never triggers a save
}

type CartAction =
  | { type: "added"; line: Omit<CartLine, "quantity">; quantity: number }
  | { type: "removed"; sku: string }
  | { type: "loaded"; lines: CartLine[] }
  | { type: "sync-started" }
  | { type: "sync-succeeded" }
  | { type: "sync-failed" };

function cartReducer(state: CartState, action: CartAction): CartState {
  switch (action.type) {
    case "added": {
      const existing = state.lines.find((l) => l.sku === action.line.sku);
      const lines = existing
        ? state.lines.map((l) => (l.sku === action.line.sku ? { ...l, quantity: l.quantity + action.quantity } : l))
        : [...state.lines, { ...action.line, quantity: action.quantity }];
      return { ...state, lines, revision: state.revision + 1 };
    }
    case "removed":
      return { ...state, lines: state.lines.filter((l) => l.sku !== action.sku), revision: state.revision + 1 };
    case "loaded":
      return { ...state, lines: action.lines, status: "idle" };
    case "sync-started":
      return { ...state, status: "syncing" };
    case "sync-succeeded":
      return { ...state, status: "idle" };
    case "sync-failed":
      return { ...state, status: "error" };
  }
}

export interface CartActions {
  add: (line: Omit<CartLine, "quantity">, quantity?: number) => void;
  remove: (sku: string) => void;
}

export interface CartApi {
  load(): Promise<CartLine[]>;
  save(lines: CartLine[]): Promise<void>;
}

const CartStateContext = createContext<CartState | null>(null);
const CartActionsContext = createContext<CartActions | null>(null);
```

El proveedor en sí. Fíjate en el `api` inyectado, que hace que el proveedor sea fácil de dibujar con un falso en las pruebas y en las previsualizaciones.

```tsx
export function CartProvider({ api, initial, children }: { api: CartApi; initial?: CartLine[]; children: ReactNode }) {
  const [state, dispatch] = useReducer(cartReducer, { lines: initial ?? [], status: "idle", revision: 0 });

  useEffect(() => {
    if (initial) return;
    let canceled = false;
    api.load().then((lines) => {
      if (!canceled) dispatch({ type: "loaded", lines });
    });
    return () => {
      canceled = true;
    };
  }, [api, initial]);

  useEffect(() => {
    if (state.revision === 0) return; // nothing edited locally yet
    const timer = setTimeout(() => {
      dispatch({ type: "sync-started" });
      api.save(state.lines).then(
        () => dispatch({ type: "sync-succeeded" }),
        () => dispatch({ type: "sync-failed" }),
      );
    }, 500); // debounce rapid clicks into one save
    return () => clearTimeout(timer);
  }, [api, state.revision, state.lines]);

  // dispatch is stable, so this object is created once and consumers of actions never re-render.
  const actions = useMemo<CartActions>(
    () => ({
      add: (line, quantity = 1) => dispatch({ type: "added", line, quantity }),
      remove: (sku) => dispatch({ type: "removed", sku }),
    }),
    [],
  );

  return (
    <CartActionsContext.Provider value={actions}>
      <CartStateContext.Provider value={state}>{children}</CartStateContext.Provider>
    </CartActionsContext.Provider>
  );
}

export function useCart(): CartState & { itemCount: number; subtotalCents: number } {
  const state = useContext(CartStateContext);
  if (!state) throw new Error("useCart must be used inside <CartProvider>");
  const itemCount = state.lines.reduce((n, l) => n + l.quantity, 0);
  const subtotalCents = state.lines.reduce((sum, l) => sum + l.unitPriceCents * l.quantity, 0);
  return { ...state, itemCount, subtotalCents };
}

export function useCartActions(): CartActions {
  const actions = useContext(CartActionsContext);
  if (!actions) throw new Error("useCartActions must be used inside <CartProvider>");
  return actions;
}
```

Consumidores en cualquier lugar del árbol. Nada entre `App` y estos componentes menciona el carrito.

```tsx
export function CartBadge() {
  const { itemCount, status } = useCart();
  return (
    <a href="/cart" aria-label={`Cart, ${itemCount} items`}>
      Cart ({itemCount}){status === "error" && " - not saved"}
    </a>
  );
}

export function ProductCard({ product }: { product: { sku: string; name: string; priceCents: number } }) {
  const { lines } = useCart();
  const { add } = useCartActions();
  const inCart = lines.some((l) => l.sku === product.sku);
  return (
    <article>
      <h3>{product.name}</h3>
      <button disabled={inCart} onClick={() => add({ sku: product.sku, name: product.name, unitPriceCents: product.priceCents })}>
        {inCart ? "In cart" : "Add to cart"}
      </button>
    </article>
  );
}

const httpCartApi: CartApi = {
  load: async () => (await (await fetch("/api/cart")).json()) as CartLine[],
  save: async (lines) => {
    const res = await fetch("/api/cart", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(lines) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
  },
};

export function App({ children }: { children: ReactNode }) {
  return <CartProvider api={httpCartApi}>{children}</CartProvider>;
}
```

Y una prueba dibuja el mismo consumidor bajo su propio proveedor, con una API falsa y un carrito conocido. Nada de simular módulos, nada de estado global compartido entre pruebas.

```tsx
import { render, screen } from "@testing-library/react";

test("badge shows the item count from the nearest provider", () => {
  const fakeApi: CartApi = { load: async () => [], save: async () => {} };
  render(
    <CartProvider api={fakeApi} initial={[{ sku: "MUG-01", name: "Mug", unitPriceCents: 1_200, quantity: 3 }]}>
      <CartBadge />
    </CartProvider>,
  );
  expect(screen.getByRole("link", { name: "Cart, 3 items" })).toBeTruthy();
});
```

## Cuándo usarlo

- Muchos componentes a distintas profundidades necesitan el mismo valor: la persona usuaria con sesión iniciada, el tema, el idioma y la región, la moneda, los feature flags o un objeto cliente.
- Los componentes intermedios son genéricos (layouts, listas, carruseles) y no deberían reenviar datos que no usan.
- El valor debe estar acotado: por prueba, por previsualización, por petición en el servidor o por subárbol con una sobrescritura anidada.
- Quieres inyectar un servicio (un cliente de API, un cliente de analítica) en los componentes sin importar un singleton a nivel de módulo.
- Estás construyendo [Componentes compuestos](../componentes-compuestos/), cuyas partes comparten estado mediante un proveedor privado.

## Cuándo no usarlo

- Los datos solo se necesitan uno o dos niveles más abajo. Las props simples son más claras y hacen visible la dependencia.
- El valor cambia con mucha frecuencia (posición del puntero, desplazamiento, un campo de texto en cada pulsación) y muchos componentes lo leen. Cada cambio vuelve a dibujar a cada consumidor; usa un almacén con suscripciones basadas en selectores o [Señales](../señales/).
- Te tienta poner todo el estado de la aplicación en un solo proveedor. Eso recrea un global con peor rendimiento de actualización; divide por responsabilidad o usa una biblioteca de almacenes dedicada.
- El valor es de verdad constante y no tiene por qué diferir por subárbol o por prueba, como una función de formato pura. Impórtalo.
- La composición de componentes puede resolver el drilling: pasa el elemento profundamente anidado como `children` desde el componente que tiene los datos, y los intermedios nunca lo ven.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Elimina el prop drilling a través de componentes que no usan los datos | Las dependencias se vuelven implícitas; las props de un componente ya no enumeran todo lo que necesita |
| Acotado: las pruebas, las previsualizaciones y los subárboles pueden aportar su propio valor | Cada consumidor se vuelve a dibujar cuando cambia el valor, a menos que dividas los contextos o memoices |
| Soporta sobrescrituras anidadas, como un tema distinto en una sección | Un proveedor faltante falla en tiempo de ejecución, no en tiempo de compilación |
| Mantiene genéricos y reutilizables a los componentes intermedios | Es fácil abusar de él como un cubo de estado global |
| Lugar natural para los servicios inyectados y el estado de los componentes compuestos | El anidamiento profundo de proveedores en la raíz (el "infierno de proveedores") oscurece la estructura de la aplicación |

La tensión central está entre la comodidad y lo explícito. Las props hacen visible cada dependencia en la firma de un componente, lo que ayuda a reutilizarlo y a leerlo, pero obligan a cada capa a cargar datos que no usa. Un proveedor elimina esa carga haciendo ambiental la dependencia, que es justo lo que lo hace cómodo y justo lo que hace fácil esconder demasiado. Usa proveedores para los valores que son de verdad transversales y que se benefician de estar acotados, y sigue usando props para todo lo demás.

## Notas de implementación

- **Envuelve `useContext` en un hook personalizado.** `useCart()` da un mejor nombre, un error claro cuando falta el proveedor y un lugar para agregar valores derivados.
- **Usa `null` como valor predeterminado y lanza un error.** Un valor predeterminado falso hace que un proveedor faltante "funcione" en silencio con datos equivocados.
- **Separa el estado de las acciones.** Los componentes que solo despachan deberían suscribirse a un contexto de acciones estable, para saltarse los redibujados cuando cambia el estado.
- **Memoiza el valor.** Pasar `value={{ state, add }}` crea un objeto nuevo en cada render del proveedor, lo que vuelve a dibujar a cada consumidor aunque nada haya cambiado.
- **Inyecta los servicios a través del proveedor.** Recibir `api` como prop, como hace `CartProvider`, es lo que hace que el proveedor se pueda probar. Es [Inyección de dependencias](../inyección-de-dependencias/) en el borde del árbol.
- **Compón los proveedores de la raíz.** Un pequeño componente `AppProviders` que anida los proveedores de tema, autenticación, cliente de consultas y carrito mantiene legible a `App`.
- **Prefiere primero la composición.** La propia guía de React es intentar pasar componentes como `children` antes de recurrir al contexto, porque mantiene explícito el flujo de datos.

## Usos conocidos

- La API de Context de React (`createContext`, `useContext` y el componente proveedor) es la implementación de referencia.
- El `<Provider store={store}>` de React Redux y el `QueryClientProvider` de TanStack Query ponen un almacén o un cliente a disposición de todo el árbol.
- Los proveedores de temas de MUI, Emotion y styled-components aportan los tokens de diseño a cada componente con estilos que está debajo de ellos.
- El `provide` e `inject` de Vue, el `setContext` y `getContext` de Svelte y la inyección de dependencias jerárquica de Angular implementan la misma idea.
- El paquete `provider` de Flutter envuelve `InheritedWidget` y es una elección común para el manejo de estado en las aplicaciones de Flutter.

## Patrones relacionados

- [Inyección de dependencias](../inyección-de-dependencias/): el Proveedor es inyección de dependencias acotada por el árbol de componentes.
- [Localizador de servicios](../localizador-de-servicios/): los consumidores buscan por llave, pero el Proveedor se resuelve contra el ancestro más cercano en lugar de contra un registro global.
- [Datos globales](../datos-globales/): el mal olor que un proveedor reemplaza con un valor acotado y reemplazable, y que un proveedor sobreutilizado puede recrear.
- [Almacenamiento local de hilo](../almacenamiento-local-de-hilo/): contexto ambiental acotado a un hilo en lugar de a un subárbol.
- [Componentes compuestos](../componentes-compuestos/): usan un proveedor privado para compartir estado entre sus partes.
- [Flux](../flux/): los almacenes normalmente se le entregan al árbol mediante un proveedor.
- [Observador](../observador/): la forma en que se notifica a los consumidores cuando cambia el valor proporcionado.
- [Componente de orden superior](../componente-de-orden-superior/): una forma más antigua de leer un contexto e inyectarlo como props.

## Referencias y lecturas adicionales

- Documentación de React, "Passing Data Deeply with Context". <https://react.dev/learn/passing-data-deeply-with-context>
- Documentación de React, "createContext". <https://react.dev/reference/react/createContext>
- Documentación de React, "useContext". <https://react.dev/reference/react/useContext>
- Documentación de React, "Scaling Up with Reducer and Context". <https://react.dev/learn/scaling-up-with-reducer-and-context>
- Lydia Hallie y Addy Osmani, "Provider Pattern", en *Learning Patterns*, patterns.dev.
- Kent C. Dodds, "How to use React Context effectively", kentcdodds.com. <https://kentcdodds.com/blog/how-to-use-react-context-effectively>
- Documentación de Vue, "Provide / Inject". <https://vuejs.org/guide/components/provide-inject.html>
- Documentación de Angular, "Dependency injection". <https://angular.dev/guide/di>
- Paquete `provider` para Flutter, pub.dev. <https://pub.dev/packages/provider>
- Martin Fowler, "Inversion of Control Containers and the Dependency Injection pattern", martinfowler.com, 2004. <https://martinfowler.com/articles/injection.html>
