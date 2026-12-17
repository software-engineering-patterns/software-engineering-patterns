---
title: Flux
slug: flux
category: user-interface
kind: pattern
summary: Pasa cada cambio del estado del lado del cliente por un único despachador como un objeto de acción simple, para que los datos fluyan en una sola dirección de las acciones a los almacenes y a las vistas.
aliases:
  - Arquitectura Flux
  - Flujo de datos unidireccional
  - Flux
  - Flux Architecture
  - Unidirectional Data Flow
tags:
  - react
  - state-management
  - unidirectional-data-flow
  - front-end
related:
  - modelo-vista-controlador
  - modelo-vista-actualización
  - reductor
  - observador
  - comando
  - mediador
  - fuente-de-eventos
  - proveedor
---
# Flux

## Resumen

Flux es una arquitectura de aplicaciones para interfaces de usuario del lado del cliente en la que los cambios de estado viajan en una sola dirección: una vista o una respuesta del servidor crea una acción, un único despachador entrega esa acción a cada almacén, los almacenes se actualizan y las vistas se vuelven a dibujar a partir de los almacenes. Las vistas nunca escriben directamente en los almacenes, y los almacenes nunca llaman a los setters de los demás. Facebook la presentó en 2014 junto con React, y le dio forma a casi todas las bibliotecas de estado que vinieron después, Redux de la forma más visible.

## También conocido como

Arquitectura Flux (Flux Architecture). Mucha gente usa «[flujo de datos unidireccional](https://en.wikipedia.org/wiki/Unidirectional_data_flow)» (unidirectional data flow) como sinónimo aproximado, aunque esa frase también cubre diseños relacionados como [Modelo-vista-actualización](../modelo-vista-actualización/) y Redux.

## Intención

Hacer que la forma en que cambia el estado del lado del cliente sea predecible y rastreable, canalizando cada cambio por un solo lugar, en una sola dirección, como una descripción en datos simples de lo que ocurrió.

## Problema

Imagina el cliente web de una tienda en línea. Una insignia del carrito en el encabezado muestra el número de artículos. La página de producto muestra «Quedan 3 en existencia». Un cajón con el minicarrito enumera las líneas con sus precios. Un aviso de promociones dice «Envío gratis desbloqueado» cuando el subtotal pasa de 75 $.

En la primera versión, cada widget es dueño de un pequeño objeto de modelo, y los modelos hablan entre sí. Cuando haces clic en «Añadir al carrito», la vista de producto llama a `cartModel.add(item)`. El modelo del carrito se actualiza y notifica al encabezado. También llama a `inventoryModel.reserve(sku)`, que notifica a la página de producto. El modelo de promociones escucha al modelo del carrito y recalcula el aviso, lo que a veces vuelve a llamar al carrito para aplicar una línea de descuento, lo que notifica otra vez al encabezado.

Esto es el cableado clásico en ambos sentidos de [Modelo-vista-controlador](../modelo-vista-controlador/) a escala, y se rompe de formas conocidas. Un informe de bug dice que la insignia a veces muestra 2 mientras el cajón muestra 3. Para averiguar por qué, tienes que rastrear una red de callbacks de [observadores](https://en.wikipedia.org/wiki/Observer_pattern) a través de cuatro modelos, y el orden de esos callbacks depende de quién se suscribió primero. Una promoción que dispara una actualización del carrito que dispara otra verificación de promociones puede entrar en un bucle. Nadie puede responder la pregunta simple «¿qué cambió, y por qué?», porque los cambios no tienen nombre: son solo llamadas a métodos dispersas por el código.

Facebook describió exactamente este tipo de problema con su contador de mensajes no leídos, que seguía reapareciendo después de que las personas usuarias ya habían leído sus mensajes. La corrección no fue un modelo más ingenioso. Fue una regla sobre cómo pueden fluir los cambios.

## Contexto y fuerzas

- **Muchas vistas dependen de datos que se solapan.** El número de artículos del carrito, el subtotal y el nivel de existencias aparecen en varios lugares a la vez y deben coincidir.
- **Los cambios vienen de varias fuentes.** Los clics de la persona usuaria, las respuestas del servidor, los envíos por WebSocket y los temporizadores mutan el estado.
- **Las actualizaciones en cascada son difíciles de razonar.** Cuando los modelos actualizan otros modelos, el estado final depende del orden de los callbacks.
- **Depurar necesita una narrativa.** Quieres un registro de eventos con nombre que explique cómo llegó la pantalla a su estado actual.
- **Parte del estado depende de otro estado.** El coste de envío depende del subtotal del carrito, así que su almacén debe actualizarse después del almacén del carrito.
- **La ceremonia tiene un coste.** Cada cambio ahora necesita un tipo de acción, un despacho y un gestor. Para un formulario pequeño, eso es sobrecarga con poca recompensa.

## Solución

Separa «describir un cambio» de «aplicar un cambio», y obliga a cada cambio a pasar por un único punto de estrangulamiento.

Los participantes son:

- **Acción**: un objeto simple con un `type` y una carga útil, como `{ type: "cart/item-added", sku: "TEE-RED-M", quantity: 1 }`. Una acción describe algo que ocurrió. No contiene comportamiento. Las funciones auxiliares que construyen acciones se llaman creadores de acciones (action creators).
- **Despachador**: el núcleo único. Recibe cada acción y la entrega a cada callback de almacén registrado, de forma síncrona, una acción a la vez. Se niega a empezar un despacho nuevo mientras hay uno en curso, lo que descarta las cascadas. También ofrece `waitFor`, para que un almacén pueda decir «aplica la actualización del almacén del carrito antes que la mía».
- **Almacén**: contiene el estado y la lógica de un dominio (carrito, inventario, envíos). Registra un callback con el despachador, actualiza su propio estado en respuesta a las acciones que le importan y emite un evento de cambio. Los almacenes solo exponen getters; no hay setters públicos.
- **Vista**: dibuja a partir del estado de los almacenes y se suscribe a los eventos de cambio. En términos de Flux, una «vista controladora» (controller-view) de nivel superior lee de los almacenes y pasa los datos hacia abajo a los componentes hijos. Las vistas crean acciones en respuesta a la entrada de la persona usuaria pero nunca tocan directamente los almacenes.

La regla que los une: los datos fluyen de la acción al despachador, al almacén, a la vista y de vuelta a la acción. Nada fluye hacia atrás. Un almacén no puede despachar desde dentro de su gestor, y una vista no puede mutar un almacén. El despachador es un [Mediador](../mediador/) con un contrato estrecho, y cada acción se parece mucho a un objeto [Comando](../comando/), excepto que lleva un hecho en lugar de una instrucción.

## Estructura

```mermaid
flowchart LR
    V[View] -- user input --> AC[Action creator]
    API[Server response] --> AC
    AC -- action --> D[Dispatcher]
    D -- every action --> S1[CartStore]
    D -- every action --> S2[InventoryStore]
    D -- every action --> S3[ShippingStore]
    S3 -. waitFor .-> S1
    S1 -- change event --> V
    S2 -- change event --> V
    S3 -- change event --> V
```

Un clic en la vista llama a un creador de acciones, que construye una acción y la despacha. El despachador llama al callback registrado de cada almacén con esa acción. El almacén de envíos necesita el subtotal nuevo, así que llama a `waitFor` con el token del almacén del carrito antes de calcular. Cada almacén que cambió emite un evento de cambio, y las vistas vuelven a leer los almacenes y se vuelven a dibujar. Las respuestas del servidor entran de la misma forma, como acciones, así que siguen el mismo camino que la entrada de la persona usuaria.

## Ejemplo

El despachador de abajo sigue la forma del `Dispatcher` original de Facebook: `register`, `dispatch`, `waitFor` y una protección contra los despachos anidados.

```typescript
type DispatchToken = string;

export class Dispatcher<A> {
  private callbacks = new Map<DispatchToken, (action: A) => void>();
  private pending = new Set<DispatchToken>();
  private handled = new Set<DispatchToken>();
  private current: A | null = null;
  private dispatching = false;
  private nextId = 1;

  register(callback: (action: A) => void): DispatchToken {
    const token = `store_${this.nextId++}`;
    this.callbacks.set(token, callback);
    return token;
  }

  waitFor(tokens: DispatchToken[]): void {
    if (!this.dispatching) throw new Error("waitFor must be called while dispatching");
    for (const token of tokens) {
      if (this.pending.has(token)) {
        if (!this.handled.has(token)) throw new Error(`Circular waitFor on ${token}`);
        continue;
      }
      this.invoke(token);
    }
  }

  dispatch(action: A): void {
    if (this.dispatching) throw new Error("Cannot dispatch in the middle of a dispatch");
    this.dispatching = true;
    this.current = action;
    this.pending.clear();
    this.handled.clear();
    try {
      for (const token of this.callbacks.keys()) {
        if (!this.pending.has(token)) this.invoke(token);
      }
    } finally {
      this.dispatching = false;
      this.current = null;
    }
  }

  private invoke(token: DispatchToken): void {
    this.pending.add(token);
    this.callbacks.get(token)!(this.current as A);
    this.handled.add(token);
  }
}
```

Las acciones son una unión discriminada, así que el compilador verifica el `switch` de cada almacén.

```typescript
export type ShopAction =
  | { type: "cart/item-added"; sku: string; unitPriceCents: number; quantity: number }
  | { type: "cart/item-removed"; sku: string }
  | { type: "inventory/loaded"; stock: Record<string, number> }
  | { type: "checkout/completed"; orderId: string };

export const dispatcher = new Dispatcher<ShopAction>();

export const cartActions = {
  addItem(sku: string, unitPriceCents: number, quantity = 1) {
    dispatcher.dispatch({ type: "cart/item-added", sku, unitPriceCents, quantity });
  },
  removeItem(sku: string) {
    dispatcher.dispatch({ type: "cart/item-removed", sku });
  },
};

export async function loadInventory(): Promise<void> {
  const response = await fetch("/api/inventory");
  const stock = (await response.json()) as Record<string, number>;
  dispatcher.dispatch({ type: "inventory/loaded", stock }); // server data enters as an action too
}
```

Los almacenes comparten una pequeña clase base para la notificación de cambios. Cada uno expone getters y registra un callback.

```typescript
abstract class Store {
  private listeners = new Set<() => void>();
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };
  protected emitChange(): void {
    for (const listener of this.listeners) listener();
  }
}

interface LineItem { sku: string; unitPriceCents: number; quantity: number }

class CartStore extends Store {
  private items: ReadonlyArray<LineItem> = [];
  readonly token = dispatcher.register((action) => {
    switch (action.type) {
      case "cart/item-added": {
        const existing = this.items.find((i) => i.sku === action.sku);
        this.items = existing
          ? this.items.map((i) => (i.sku === action.sku ? { ...i, quantity: i.quantity + action.quantity } : i))
          : [...this.items, { sku: action.sku, unitPriceCents: action.unitPriceCents, quantity: action.quantity }];
        this.emitChange();
        break;
      }
      case "cart/item-removed":
        this.items = this.items.filter((i) => i.sku !== action.sku);
        this.emitChange();
        break;
      case "checkout/completed":
        this.items = [];
        this.emitChange();
        break;
    }
  });

  getItems = (): ReadonlyArray<LineItem> => this.items;
  getSubtotalCents = (): number => this.items.reduce((sum, i) => sum + i.unitPriceCents * i.quantity, 0);
}

export const cartStore = new CartStore();

class ShippingStore extends Store {
  private feeCents = 599;
  readonly token = dispatcher.register((action) => {
    if (action.type.startsWith("cart/") || action.type === "checkout/completed") {
      dispatcher.waitFor([cartStore.token]); // read the subtotal only after the cart has updated
      const next = cartStore.getSubtotalCents() >= 7_500 ? 0 : 599;
      if (next !== this.feeCents) {
        this.feeCents = next;
        this.emitChange();
      }
    }
  });

  getFeeCents = (): number => this.feeCents;
}

export const shippingStore = new ShippingStore();
```

Una vista de React lee los almacenes mediante `useSyncExternalStore`, que se suscribe y vuelve a dibujar cuando hay cambios. La vista solo lee estado y llama a creadores de acciones.

```tsx
import { useSyncExternalStore } from "react";

export function MiniCart() {
  const items = useSyncExternalStore(cartStore.subscribe, cartStore.getItems);
  const subtotal = useSyncExternalStore(cartStore.subscribe, cartStore.getSubtotalCents);
  const shipping = useSyncExternalStore(shippingStore.subscribe, shippingStore.getFeeCents);

  return (
    <aside aria-label="Cart">
      <ul>
        {items.map((item) => (
          <li key={item.sku}>
            {item.sku} x {item.quantity}
            <button onClick={() => cartActions.removeItem(item.sku)}>Remove</button>
          </li>
        ))}
      </ul>
      <p>Subtotal: ${(subtotal / 100).toFixed(2)}</p>
      <p>{shipping === 0 ? "Free shipping unlocked" : `Shipping: $${(shipping / 100).toFixed(2)}`}</p>
    </aside>
  );
}
```

Fíjate en lo que obtienes a cambio de la ceremonia. Cada cambio tiene un nombre que puedes registrar. La tarifa de envío nunca se puede calcular a partir de un subtotal obsoleto, porque `waitFor` ordena los almacenes de forma explícita en lugar de depender del orden de suscripción. Y si un almacén intentara despachar desde dentro de su gestor, el despachador lanzaría un error de inmediato en lugar de dejar que empiece una cascada.

## Cuándo usarlo

- Varias vistas muestran datos que se solapan y que deben mantenerse consistentes, como recuentos, totales e indicadores de estado.
- Los cambios de estado vienen de muchas fuentes (entrada de la persona usuaria, envíos del servidor, consultas periódicas) y quieres que todos sigan un solo camino.
- Necesitas responder «¿cómo llegó la pantalla a este estado?» a partir de un registro de eventos con nombre.
- El estado derivado en un dominio depende de otro, y quieres que ese orden sea explícito y no accidental.
- Un equipo grande trabaja sobre el mismo cliente, y una forma uniforme y aburrida para los cambios vale más que el ingenio local.

## Cuándo no usarlo

- La mayor parte del estado es local a un componente, como un campo de formulario o un interruptor de abierto y cerrado. El estado del componente es más simple y claro.
- La aplicación es sobre todo datos del servidor que pides, guardas en caché y muestras. Una biblioteca de caché para la obtención de datos encaja mejor con ese trabajo que los almacenes escritos a mano.
- Estás empezando desde cero en React hoy. Un diseño de [Reductor](../reductor/) con un solo almacén (Redux o `useReducer` con contexto) da el mismo flujo unidireccional con menos maquinaria, y la propia biblioteca Flux de Facebook está archivada.
- Las actualizaciones son finas y sensibles al rendimiento, y un modelo reactivo como las [Señales](../señales/) rastrearía las dependencias por ti.
- El equipo es pequeño y hay pocas pantallas. El código repetitivo de las acciones pesará más que el beneficio para depurar.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Cada cambio es una acción con nombre que se puede registrar | Código repetitivo: tipos de acción, creadores y gestores de almacén para cada cambio |
| Una sola dirección de flujo elimina las cascadas de actualizaciones y los bugs de orden | La indirección hace que seguir los cambios simples requiera varios archivos |
| `waitFor` hace explícitas las dependencias entre almacenes | Varios almacenes siguen necesitando coordinación manual; las cadenas de `waitFor` pueden enredarse |
| Las vistas pasan a ser funciones simples del estado de los almacenes | Los almacenes son singletons mutables, lo que complica las pruebas y el dibujado en el servidor |
| Las respuestas del servidor y la entrada de la persona usuaria siguen el mismo camino | Los flujos asíncronos no tienen un lugar estándar; los equipos inventan sus propias convenciones |

La tensión central está entre la trazabilidad y lo directo. Flux hace que cada cambio pase por la misma puerta para que puedas verlo y ordenarlo, y el precio es que hasta los cambios triviales dan la vuelta larga. El patrón compensa una vez que el coste de «no sé por qué este número está mal» supera el coste de escribir una acción para cada cambio. Redux ajustó el intercambio colapsando muchos almacenes en uno y reemplazando la mutación de los almacenes con un reductor que es una [Función pura](../función-pura/), lo que eliminó la necesidad de `waitFor` e hizo práctica la depuración que viaja en el tiempo.

## Notas de implementación

- **Mantén las acciones como hechos.** Nómbralas en pasado (`item-added`, `checkout-completed`) para que describan lo que ocurrió. Varios almacenes pueden reaccionar a un hecho; una acción imperativa de «fija el recuento del carrito» acopla la vista a los detalles internos de un almacén.
- **Haz el trabajo asíncrono en los creadores de acciones, no en los almacenes.** Pide los datos en el creador y después despacha acciones de éxito o de fallo. Los almacenes se mantienen síncronos y fáciles de probar.
- **Nunca despaches desde el gestor de un almacén.** La protección del despachador existe por una razón. Si un almacén necesita disparar trabajo posterior, hazlo en el creador de acciones después de que devuelva el primer despacho.
- **Devuelve instantáneas inmutables desde los getters.** `useSyncExternalStore` compara por referencia, así que un almacén que muta su array en su lugar no volverá a dibujar la vista.
- **Prueba los almacenes despachando.** Crea un despachador nuevo por prueba, registra el almacén, despacha una secuencia de acciones y afirma sobre los getters.
- **Registra en el despachador.** Una línea en `dispatch` te da un registro completo de acciones, que es la mayor parte de lo que después convirtió en producto Redux DevTools.
- **Considera tener menos almacenes.** Muchas bases de código de Flux derivaron hacia un almacén por pantalla o un solo almacén en total, que es como se llegó a Redux.

## Usos conocidos

- Facebook usó Flux en sus funciones web de chat y de notificaciones, y publicó el paquete `flux` con el `Dispatcher` que se usa en este ejemplo; el repositorio ahora está archivado.
- Redux se describe a sí mismo como una evolución de Flux y lo enumera como antecedente.
- Vuex, la biblioteca oficial de estado anterior de Vue, se inspiró de forma explícita en Flux, en Redux y en la arquitectura Elm.
- NgRx lleva a las aplicaciones de Angular un almacén al estilo Redux, descendiente de Flux.

## Patrones relacionados

- [Modelo-vista-controlador](../modelo-vista-controlador/): la arquitectura frente a la que se posicionó Flux; Flux reemplaza los vínculos en ambos sentidos entre modelo y vista con un flujo unidireccional.
- [Modelo-vista-actualización](../modelo-vista-actualización/): la versión de la arquitectura Elm del flujo unidireccional, con un solo modelo y una función de actualización pura.
- [Reductor](../reductor/): la función pura que Redux usa en lugar de los almacenes mutables de Flux.
- [Observador](../observador/): la forma en que los almacenes notifican los cambios a las vistas.
- [Mediador](../mediador/): el despachador es un mediador a través del cual hablan todos los almacenes.
- [Comando](../comando/): las acciones se parecen a los objetos comando, pero describen eventos en lugar de instrucciones.
- [Fuente de eventos](../fuente-de-eventos/): el primo del lado del servidor, donde un registro de eventos es la fuente de verdad.
- [Proveedor](../proveedor/): la forma habitual de hacer disponibles los almacenes para un árbol de React sin pasarlos por props.

## Referencias y lecturas adicionales

- Facebook, «Flux: An Application Architecture for React», blog de React, mayo de 2014. <https://legacy.reactjs.org/blog/2014/05/06/flux.html>
- Facebook, documentación de Flux, «In-Depth Overview». <https://facebookarchive.github.io/flux/docs/in-depth-overview>
- Facebook, repositorio `flux` en GitHub (archivado). <https://github.com/facebookarchive/flux>
- Jing Chen y Tom Occhino, «Hacker Way: Rethinking Web App Development at Facebook», charla en F8, 2014. La charla que presentó Flux públicamente.
- Documentación de Redux, «Prior Art». <https://redux.js.org/understanding/history-and-design/prior-art>
- Documentación de Redux, «Three Principles». <https://redux.js.org/understanding/thinking-in-redux/three-principles>
- Evan Czaplicki y colaboradores, «The Elm Architecture», An Introduction to Elm. <https://guide.elm-lang.org/architecture/>
- Documentación de React, «useSyncExternalStore». <https://react.dev/reference/react/useSyncExternalStore>
- Martin Fowler, «GUI Architectures», martinfowler.com, 2006. <https://martinfowler.com/eaaDev/uiArchs.html>
