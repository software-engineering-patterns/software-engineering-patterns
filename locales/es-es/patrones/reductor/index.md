---
title: Reductor
slug: reductor
category: functional
kind: pattern
summary: Calcula el siguiente estado de una pieza de datos como una función pura del estado actual y una acción, para que cada cambio sea explícito, se pueda repetir y sea fácil de probar.
aliases:
  - Función reductora
  - Función de actualización
  - Función de transición de estado
  - Reducer
  - Reducer function
  - Update function
  - State transition function
tags:
  - functional-programming
  - state-management
  - immutability
  - redux
related:
  - plegado
  - flux
  - modelo-vista-actualización
  - fuente-de-eventos
  - función-pura
  - máquina-de-estados-finitos
  - tipo-de-datos-algebraico
  - objeto-inmutable
---
# Reductor

## Resumen

Un reductor es una función con la forma `(state, action) => nextState`. Recibe el estado actual y una descripción de algo que pasó, y devuelve un estado nuevo sin mutar el antiguo ni tocar el mundo exterior. Como es pura, puedes repetir una lista de acciones a través de ella, probarla con valores simples y razonar sobre cada cambio de estado en un solo lugar.

## También conocido como

Función reductora (reducer function), función de actualización (update function, el nombre que usa la Arquitectura Elm), función de transición de estado (state transition function). En los sistemas con fuente de eventos la misma función a menudo se llama `apply`, `evolve` o `when`.

## Intención

Centralizar cada cambio a una pieza de estado en una sola [Función pura](../función-pura/) que mapea el estado antiguo y una acción al estado nuevo, para que los cambios de estado sean explícitos, ordenados, deterministas y se puedan repetir.

## Problema

Imagina la pantalla de pedidos de una herramienta de gestión de almacenes. Un pedido puede tener líneas agregadas y quitadas, un código de descuento aplicado, una dirección de envío asignada, y luego pasa por `draft`, `submitted`, `picking`, `shipped` y `canceled`. La primera versión guardaba el pedido en un objeto mutable, y cada manejador de botones, listener de websocket y callback de reintento lo cambiaba directamente:

```typescript
order.lines.push(line);
order.totalCents += line.unitPriceCents * line.quantity;
if (socketMessage.type === "picked") order.status = "picking";
```

Seis meses después los errores son difíciles de ubicar. Llega una actualización por websocket mientras una persona usuaria edita una línea, y el total ya no coincide con las líneas. Un pedido aparece como `shipped` con un cambio de descuento pendiente. Soporte pregunta «¿cómo llegó este pedido a este estado?» y nadie puede decirlo, porque los cambios están repartidos en quince archivos y ninguno deja rastro. Las pruebas necesitan un DOM falso, un socket falso y una sincronización cuidadosa, porque la lógica que decide el siguiente estado está enredada con el código que reacciona a los eventos.

Lo que quieres es un solo lugar que responda la pregunta «dado este pedido y este evento, ¿cómo queda el pedido?», sin entradas ocultas y sin efectos secundarios.

## Contexto y fuerzas

- **Los cambios de estado vienen de muchas fuentes.** La entrada de las personas usuarias, los envíos del servidor, los temporizadores y los reintentos quieren todos cambiar los mismos datos.
- **El orden importa.** Aplicar «quitar línea» antes de «agregar línea» da un resultado distinto que al revés, así que los cambios deben secuenciarse.
- **Necesitas explicar el estado actual.** La depuración, la auditoría y el soporte se benefician de saber qué cambios lo produjeron.
- **Los invariantes abarcan varios campos.** El total debe coincidir con las líneas; un pedido enviado no debe aceptar líneas nuevas. Las mutaciones dispersas rompen las reglas entre campos.
- **Las pruebas deberían ser baratas.** Las reglas para cambiar el estado son la lógica más valiosa de probar y no deberían necesitar infraestructura.
- **Los efectos secundarios son inevitables en algún lado.** Todavía tienes que llamar a API, escribir al almacenamiento y actualizar la pantalla.
- **Copiar datos cuesta algo.** Devolver un estado nuevo en lugar de mutarlo cuesta asignaciones y algo de código extra.

## Solución

Describe cada cambio como una **acción**: un valor de datos simple, normalmente un objeto con un campo `type` y un contenido, como `{ type: "lineAdded", line }`. Escribe un **reductor** que acepte el estado actual y una acción y devuelva el siguiente estado. El reductor debe ser puro: sin E/S, sin aleatoriedad, sin leer el reloj, sin mutar sus argumentos. Todo lo que necesite, como una marca de tiempo o un ID generado, llega dentro de la acción.

El nombre viene del [plegado](https://en.wikipedia.org/wiki/Fold_(higher-order_function)), que muchos lenguajes llaman `reduce`. El reductor es exactamente la función de paso que le pasarías a `Array.prototype.reduce`: plegar una lista de acciones sobre un estado inicial con el reductor produce el estado final. Esa identidad es la fuente de casi todo el poder del patrón. Repetir el historial, reconstruir el estado a partir de un registro de eventos y la depuración con viaje en el tiempo son todos la misma llamada a `reduce`.

Los participantes son:

- **Estado**: un valor inmutable (consulta [Objeto inmutable](../objeto-inmutable/)) que guarda todo lo que gobierna el reductor.
- **Acción**: una descripción de lo que pasó, que se modela mejor como un [Tipo de datos algebraico](../tipo-de-datos-algebraico/) (en TypeScript, una unión discriminada) para que el compilador conozca cada caso.
- **Reductor**: la función pura `(state, action) => state`. Normalmente un `switch` sobre el tipo de acción, que delega en pequeños auxiliares.
- **Store o ejecutor** (opcional): la capa impura que guarda el estado actual, acepta las acciones despachadas, ejecuta el reductor y notifica a los suscriptores. En el código con fuente de eventos, el ejecutor es un bucle sobre los eventos guardados.
- **Manejadores de efectos** (fuera del reductor): el código que habla con la red, el almacenamiento o la pantalla, reaccionando a los cambios de estado o despachando acciones nuevas.

Esta división es una pequeña instancia de [Núcleo funcional, capa imperativa](../núcleo-funcional-capa-imperativa/): el reductor es el núcleo, el store y los manejadores de efectos son la capa.

## Estructura

```mermaid
flowchart LR
    UI[UI events] --> D[dispatch action]
    WS[Server push] --> D
    T[Timers] --> D
    D --> R["reducer(state, action)"]
    S[(Current state)] --> R
    R --> N[(Next state)]
    N --> S
    N --> V[Subscribers: view, persistence, effects]
    V -.->|may dispatch| D
```

Cada fuente de cambio produce una acción y la despacha. El ejecutor le pasa el estado actual y la acción al reductor, guarda el valor devuelto como el nuevo estado actual y notifica a los suscriptores. Los suscriptores renderizan, persisten o inician efectos secundarios, y cualquier resultado que produzcan vuelve como otra acción. Los cambios, por lo tanto, fluyen en una sola dirección, y el reductor es el único lugar donde se decide la forma del estado.

## Ejemplo

El dominio es el pedido del problema. Las acciones son una unión discriminada, y el estado usa una unión para el estado del pedido para que el reductor pueda rechazar las transiciones ilegales.

```typescript
type OrderStatus = "draft" | "submitted" | "picking" | "shipped" | "canceled";

interface OrderLine {
  readonly sku: string;
  readonly quantity: number;
  readonly unitPriceCents: number;
}

interface OrderState {
  readonly id: string;
  readonly status: OrderStatus;
  readonly lines: readonly OrderLine[];
  readonly discountPercent: number;
  readonly submittedAt: string | null;
  readonly trackingNumber: string | null;
}

type OrderAction =
  | { type: "lineAdded"; line: OrderLine }
  | { type: "lineRemoved"; sku: string }
  | { type: "discountApplied"; code: string; percent: number }
  | { type: "submitted"; at: string }
  | { type: "pickingStarted" }
  | { type: "shipped"; trackingNumber: string }
  | { type: "canceled"; reason: string };

export const initialOrder = (id: string): OrderState => ({
  id,
  status: "draft",
  lines: [],
  discountPercent: 0,
  submittedAt: null,
  trackingNumber: null,
});

function assertNever(value: never): never {
  throw new Error(`Unhandled action: ${JSON.stringify(value)}`);
}

export function orderReducer(state: OrderState, action: OrderAction): OrderState {
  switch (action.type) {
    case "lineAdded": {
      if (state.status !== "draft") return state;
      const existing = state.lines.find((l) => l.sku === action.line.sku);
      const lines = existing
        ? state.lines.map((l) =>
            l.sku === action.line.sku ? { ...l, quantity: l.quantity + action.line.quantity } : l,
          )
        : [...state.lines, action.line];
      return { ...state, lines };
    }
    case "lineRemoved":
      if (state.status !== "draft") return state;
      return { ...state, lines: state.lines.filter((l) => l.sku !== action.sku) };
    case "discountApplied":
      if (state.status !== "draft") return state;
      return { ...state, discountPercent: Math.min(Math.max(action.percent, 0), 50) };
    case "submitted":
      if (state.status !== "draft" || state.lines.length === 0) return state;
      return { ...state, status: "submitted", submittedAt: action.at };
    case "pickingStarted":
      return state.status === "submitted" ? { ...state, status: "picking" } : state;
    case "shipped":
      return state.status === "picking"
        ? { ...state, status: "shipped", trackingNumber: action.trackingNumber }
        : state;
    case "canceled":
      return state.status === "shipped" ? state : { ...state, status: "canceled" };
    default:
      return assertNever(action);
  }
}

// Derived data is computed from state, never stored beside it.
export const orderTotalCents = (order: OrderState): number => {
  const gross = order.lines.reduce((sum, l) => sum + l.unitPriceCents * l.quantity, 0);
  return Math.round(gross * (1 - order.discountPercent / 100));
};
```

Algunos detalles importan. El reductor devuelve la misma referencia `state` cuando una acción no aplica, lo que permite que los suscriptores se salten el trabajo con una revisión de identidad barata. La marca de tiempo de `submitted` llega en la acción, así que el reductor nunca llama a `Date.now()`. La rama `default` le pasa la acción a `assertNever`, así que agregar un tipo de acción nuevo sin tratarlo es un error de compilación. El total se deriva, lo que elimina por completo la clase de errores de «el total no coincide con las líneas».

Como el reductor es un paso de plegado, reconstruir un pedido a partir de un historial guardado es una línea:

```typescript
const history: OrderAction[] = [
  { type: "lineAdded", line: { sku: "MUG-RED", quantity: 2, unitPriceCents: 1_250 } },
  { type: "lineAdded", line: { sku: "TEA-EARL", quantity: 1, unitPriceCents: 899 } },
  { type: "discountApplied", code: "SPRING10", percent: 10 },
  { type: "submitted", at: "2026-03-14T09:30:00Z" },
  { type: "pickingStarted" },
];

const order = history.reduce(orderReducer, initialOrder("ord-1042"));
console.log(order.status, orderTotalCents(order)); // "picking" 3059
```

Para una aplicación en vivo, un pequeño store guarda el valor actual y ejecuta el reductor en cada despacho. Esta es la capa impura; son unas veinte líneas y no tiene reglas de negocio.

```typescript
type Listener<S> = (state: S, previous: S) => void;

export function createStore<S, A>(reducer: (state: S, action: A) => S, initial: S) {
  let state = initial;
  const listeners = new Set<Listener<S>>();

  return {
    getState: (): S => state,
    dispatch(action: A): void {
      const previous = state;
      state = reducer(state, action);
      if (state !== previous) listeners.forEach((listen) => listen(state, previous));
    },
    subscribe(listener: Listener<S>): () => void {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

const store = createStore(orderReducer, initialOrder("ord-2001"));

store.subscribe((next, prev) => {
  if (next.status === "submitted" && prev.status === "draft") {
    // Side effect lives outside the reducer.
    void fetch(`/api/orders/${next.id}/submit`, { method: "POST" });
  }
});

store.dispatch({ type: "lineAdded", line: { sku: "KETTLE-01", quantity: 1, unitPriceCents: 4_999 } });
store.dispatch({ type: "submitted", at: new Date().toISOString() });
store.dispatch({ type: "lineAdded", line: { sku: "MUG-RED", quantity: 1, unitPriceCents: 1_250 } }); // ignored
```

Probar las reglas no necesita store, ni red, ni reloj:

```typescript
import assert from "node:assert/strict";

const shipped = [
  { type: "lineAdded", line: { sku: "A", quantity: 1, unitPriceCents: 100 } },
  { type: "submitted", at: "2026-01-01T00:00:00Z" },
  { type: "pickingStarted" },
  { type: "shipped", trackingNumber: "1Z999" },
] satisfies OrderAction[];

const finalState = shipped.reduce(orderReducer, initialOrder("t-1"));
assert.equal(finalState.status, "shipped");
assert.equal(orderReducer(finalState, { type: "canceled", reason: "late" }), finalState);
```

A medida que el estado crece, divídelo. Cada porción recibe su propio reductor, y un reductor padre delega, que es lo que hace `combineReducers` de Redux:

```typescript
interface WarehouseState { readonly orders: Readonly<Record<string, OrderState>> }
type WarehouseAction = { type: "order"; orderId: string; action: OrderAction };

function warehouseReducer(state: WarehouseState, wa: WarehouseAction): WarehouseState {
  const current = state.orders[wa.orderId] ?? initialOrder(wa.orderId);
  const next = orderReducer(current, wa.action);
  return next === current ? state : { ...state, orders: { ...state.orders, [wa.orderId]: next } };
}
```

## Cuándo usarlo

- Varias fuentes (entrada de las personas usuarias, envíos del servidor, temporizadores) cambian la misma pieza de estado y necesitas un lugar con autoridad para las reglas.
- Necesitas explicar, auditar o repetir cómo se llegó al estado, por ejemplo, para reproducir un error a partir de un registro de acciones grabado.
- El estado tiene invariantes que abarcan varios campos o un bucle de vida con transiciones legales e ilegales.
- Usas [Fuente de eventos](../fuente-de-eventos/) y necesitas reconstruir un agregado o una proyección a partir de sus eventos.
- Construyes una interfaz de usuario con un flujo de datos unidireccional, como [Flux](../flux/), Redux, `useReducer` de React o [Modelo-vista-actualización](../modelo-vista-actualización/).
- Quieres la lógica más importante cubierta por pruebas unitarias rápidas y deterministas sobre valores simples.

## Cuándo no usarlo

- El estado es local y trivial, como un solo interruptor o un campo de texto. Una variable simple o `useState` es más claro que un tipo de acción y un switch.
- La mayor parte del trabajo son efectos secundarios (llamar a API, transmitir archivos) con poca lógica de estado. Un reductor sería un paso vacío y la complejidad real estaría en otro sitio.
- El estado es muy grande y cambia con alta frecuencia, como una simulación física o una cuadrícula editable grande, donde copiar en cada cambio es medible y demasiado lento y las bibliotecas de compartición estructural no cierran la brecha.
- El equipo enrutaría cada cambio trivial por acciones globales, produciendo código repetitivo y un [Objeto dios](../objeto-dios/) de estado. Limita los reductores a los datos que de verdad necesitan reglas centrales.
- Necesitas un comportamiento que varía según la identidad del objeto y estado mutable encapsulado, que es el terreno propio del patrón orientado a objetos [Estado](../estado/).

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Todas las transiciones de estado viven en una función pura, fácil de leer y revisar | Cada cambio necesita un tipo de acción, un caso y a menudo un auxiliar: más ceremonia que la mutación directa |
| Determinista y trivial de probar unitariamente con valores simples | Las actualizaciones inmutables de estructuras profundas son verbosas sin auxiliares |
| Los registros de acciones permiten la repetición, la depuración con viaje en el tiempo y la auditoría | Copiar el estado cuesta asignaciones; los estados grandes necesitan compartición estructural |
| Las transiciones ilegales pueden rechazarse de forma central, y el compilador revisa la exhaustividad | Los efectos secundarios deben diseñarse por separado (middleware, efectos, suscriptores), lo que agrega conceptos |
| Se compone: los reductores de porciones se combinan en otros más grandes | Un solo store global puede volverse un cajón de sastre de estado no relacionado |

La tensión central está entre lo explícito y lo directo. Escribir `order.lines.push(line)` es más corto y más obvio que despachar una acción y tratarla en un switch. El reductor rinde solo cuando las reglas para cambiar el estado son numerosas, se comparten entre fuentes o necesitan explicarse después. Úsalo donde se cumplan esas condiciones, mantén cada reductor pequeño y enfocado en una porción del estado, y deja el estado local simple como estado local simple.

## Notas de implementación

- **Mantén puros los reductores.** Sin `fetch`, sin `Date.now()`, sin `Math.random()`, sin registros que importen. Pasa las marcas de tiempo y los ID en la acción. Una prueba que ejecuta la misma acción dos veces y obtiene resultados distintos significa que el reductor tiene una entrada oculta.
- **Nunca mutes.** Devuelve objetos nuevos para cada camino cambiado y reutiliza las referencias de los que no cambiaron. Mutar el estado entrante rompe las revisiones de identidad, los selectores memoizados y la repetición. Bibliotecas como Immer te permiten escribir código que parece mutar y produce resultados inmutables.
- **Nombra las acciones como hechos.** `lineAdded` y `submitted` describen lo que pasó; el reductor decide qué significa. Los comandos como `addLine` pertenecen antes del reductor, donde ocurren la validación y los efectos (consulta [Comando](../comando/)). En el código con fuente de eventos esta distinción es obligatoria: los eventos son hechos que ya ocurrieron, así que el reductor no debe rechazarlos.
- **Decide cómo gestionar las acciones inválidas.** En un store de interfaz, ignorar una acción que no aplica (devolver `state`) suele ser lo correcto. En un modelo de dominio, valida los comandos antes de convertirlos en eventos, y mantén total el reductor de eventos.
- **Modela el estado del ciclo de vida como una unión.** Los reductores se combinan de forma natural con una [Máquina de estados finitos](../máquina-de-estados-finitos/) y con [Haz irrepresentables los estados ilegales](../haz-irrepresentables-los-estados-ilegales/): un tipo de estado etiquetado hace más difícil expresar transiciones ilegales.
- **Deriva, no dupliques.** Guarda el estado mínimo y calcula los totales, los recuentos y las listas filtradas con funciones selectoras, memoizadas si son caras.
- **Gestiona los efectos fuera.** Las formas comunes son los suscriptores que reaccionan a los cambios de estado (como en el ejemplo), el middleware que intercepta las acciones (thunks y sagas de Redux) y los reductores que devuelven pares `[state, effects]` para que un entorno de ejecución los ejecute (`Cmd` de Elm). Lo último mantiene puro el reductor mientras hace de los efectos datos que se pueden probar.
- **Toma instantáneas de los historiales largos.** Repetir miles de eventos en cada carga es lento. Guarda periódicamente el estado plegado y repite solo la cola, como se describe en [Instantánea](../instantánea/).
- **Versiona la forma del estado.** Si los estados o los registros de acciones se persisten, planifica las migraciones, porque un registro antiguo repetido a través de un reductor nuevo puede producir sorpresas.

## Usos conocidos

- Redux, el contenedor de estado de JavaScript, está construido alrededor de los reductores y documenta las reglas de pureza e inmutabilidad en su guía de estilo.
- React proporciona el hook `useReducer` para el estado de componentes gestionado por un reductor.
- La Arquitectura Elm usa una función `update` que mapea un mensaje y un modelo a un modelo nuevo (más comandos), el mismo patrón con los efectos devueltos como datos.
- NgRx (para Angular) y las mutaciones de Vuex siguen el mismo modelo, y `createSlice` de Redux Toolkit genera reductores con Immer.
- Los frameworks de fuente de eventos reconstruyen los agregados plegando eventos: Axon Framework usa manejadores de fuente de eventos, y el estilo «decider» popularizado en la comunidad de F# define una función `evolve` con exactamente la forma de un reductor.
- `Array.prototype.reduce` de JavaScript, `foldl` de Haskell e `Iterator::fold` de Rust reciben todos un reductor como su función de paso.

## Patrones relacionados

- [Plegado](../plegado/): el esquema general de recursión; un reductor es la función de paso que le entregas a un plegado, aplicada a lo largo del tiempo en lugar de sobre una lista.
- [Flux](../flux/): la arquitectura unidireccional cuyos stores Redux reimaginó como un solo reductor, sin un despachador separado.
- [Modelo-vista-actualización](../modelo-vista-actualización/): la Arquitectura Elm, en la que la función de actualización es un reductor que también puede devolver efectos.
- [Fuente de eventos](../fuente-de-eventos/): guarda eventos en lugar de estado; el estado actual es el reductor plegado sobre el flujo de eventos.
- [Función pura](../función-pura/): la propiedad que hace que un reductor se pueda repetir y probar.
- [Máquina de estados finitos](../máquina-de-estados-finitos/): un reductor sobre un estado etiquetado es una función de transición; la vista de máquina te ayuda a enumerar las transiciones legales.
- [Estado](../estado/): la alternativa orientada a objetos, donde un objeto cambia su propio comportamiento intercambiando objetos de estado, en lugar de que una función calcule el siguiente valor.
- [Comando](../comando/): los comandos piden un cambio y pueden rechazarse; el reductor aplica los hechos resultantes.
- [Tipo de datos algebraico](../tipo-de-datos-algebraico/): la forma natural de tipar las acciones y el estado para que el compilador revise cada caso.

## Referencias y lecturas adicionales

- Documentación de Redux, «Redux Fundamentals, Part 3: State, Actions, and Reducers». <https://redux.js.org/tutorials/fundamentals/part-3-state-actions-reducers>
- Documentación de Redux, «Redux Style Guide». <https://redux.js.org/style-guide/>
- Documentación de React, «useReducer». <https://react.dev/reference/react/useReducer>
- Evan Czaplicki y colaboradores, «The Elm Architecture», An Introduction to Elm. <https://guide.elm-lang.org/architecture/>
- Graham Hutton, «A tutorial on the universality and expressiveness of fold», *Journal of Functional Programming*, volumen 9, número 4, 1999.
- Martin Fowler, «Event Sourcing», martinfowler.com, 2005. <https://martinfowler.com/eaaDev/EventSourcing.html>
- MDN Web Docs, «Array.prototype.reduce()». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/reduce>
- Gary Bernhardt, «Boundaries», charla, 2012. Introduce la división de núcleo funcional y capa imperativa que encarnan los reductores. <https://www.destroyallsoftware.com/talks/boundaries>
- Wikipedia, «Fold (higher-order function)». <https://en.wikipedia.org/wiki/Fold_(higher-order_function)>
