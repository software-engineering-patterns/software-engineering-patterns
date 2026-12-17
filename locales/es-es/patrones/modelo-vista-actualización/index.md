---
title: Modelo-vista-actualización
slug: modelo-vista-actualización
category: user-interface
kind: pattern
summary: Describe una interfaz como estado inmutable, una función de vista pura que lo dibuja y una función de actualización pura que convierte mensajes en el siguiente estado, con los efectos secundarios devueltos como datos.
aliases:
  - MVU
  - La arquitectura Elm
  - TEA
  - Model-View-Update
  - The Elm Architecture
tags:
  - user-interface
  - unidirectional-data-flow
  - functional-programming
  - state-management
related:
  - modelo-vista-controlador
  - modelo-vista-modelo-de-vista
  - flux
  - reductor
  - función-pura
  - tipo-de-datos-algebraico
  - núcleo-funcional-capa-imperativa
  - fuente-de-eventos
---
# Modelo-vista-actualización

## Resumen

Modelo-vista-actualización (MVU, por Model-View-Update) construye una interfaz a partir de tres partes. El modelo es un solo valor inmutable que contiene todo el estado. La vista es una [función pura](https://en.wikipedia.org/wiki/Pure_function) que va de ese modelo a una descripción de la pantalla. La función de actualización recibe el modelo actual y un mensaje (algo que ocurrió) y devuelve el siguiente modelo, más los efectos secundarios que haya que ejecutar, descritos como datos. Un pequeño runtime los conecta en un bucle, así que los datos fluyen en una sola dirección.

## También conocido como

MVU, la arquitectura Elm (The Elm Architecture) o TEA, por el [lenguaje de programación Elm](https://en.wikipedia.org/wiki/Elm_(programming_language)), donde surgió. Las bibliotecas de otros ecosistemas (Elmish para F#, Bubble Tea para Go, Iced para Rust) usan los mismos nombres.

## Intención

Hacer que cada cambio de estado en una interfaz sea explícito, centralizado y reproducible, para que la pantalla siempre sea una función predecible de un solo valor, y para que la lógica se pueda probar sin dibujar nada.

## Problema

Considera una página de carrito de la compra. Carga productos desde una API, permite que la persona usuaria añada artículos, cambie cantidades y quite líneas, y acepta un código de cupón que el servidor debe verificar. El subtotal, el descuento y el aviso de «envío gratis» dependen de todo eso.

Construida con objetos mutables y observadores, la página funciona al principio. Después llegan los bugs. La verificación del cupón responde después de que la persona usuaria vació el carrito, y el descuento aparece en un carrito vacío. Cambiar una cantidad actualiza el total de la línea pero no el aviso, porque el aviso se suscribió a un evento distinto. Un informe de bug dice «después de hacer unas cuantas cosas, el total estaba mal», y nadie puede reproducirlo porque el estado vive en una docena de objetos que cambiaron cada uno en respuesta a los demás.

La causa de fondo es que el estado está disperso y los cambios llegan desde muchas direcciones. Para responder «¿cuál es el estado ahora, y cómo llegó aquí?» tienes que reproducir en tu cabeza una red de callbacks.

## Contexto y fuerzas

- **Una sola fuente de verdad.** Los valores derivados (subtotal, descuento, aviso) nunca deben discrepar entre sí.
- **Reproducibilidad.** Quieres recrear un bug a partir de una secuencia de acciones de la persona usuaria e, idealmente, reproducirlo en una prueba.
- **Los resultados asíncronos llegan tarde.** Las respuestas del servidor pueden llegar después de que la persona usuaria siguió adelante, y deben gestionarse de forma deliberada.
- **Los efectos secundarios son difíciles de probar.** El código que pide datos, guarda o registra mientras calcula necesita simulados por todas partes.
- **Dibujar todo desde cero suena lento.** Un ingenuo «reconstruye la pantalla en cada cambio» necesita un dibujador eficiente (diferenciación de DOM virtual, actualizaciones finas) para ser práctico.
- **La ceremonia crece con la aplicación.** Cada interacción necesita un tipo de mensaje y una rama en la función de actualización.

## Solución

Convierte la interfaz en un bucle alrededor de un solo valor:

1. El runtime guarda el **modelo** actual.
2. Llama a **view(model)** y dibuja el resultado. La vista es pura: sin estado, sin peticiones, solo una descripción de qué mostrar y de qué **mensaje** debe producir cada interacción.
3. Cuando la persona usuaria interactúa, el runtime despacha ese mensaje.
4. Llama a **update(message, model)**, que devuelve un modelo nuevo y una lista de **comandos** (descripciones de efectos secundarios como «pide los productos» o «valida el cupón SUMMER10»).
5. El runtime guarda el modelo nuevo, vuelve a dibujar y ejecuta los comandos. Cada comando produce tarde o temprano otro mensaje, que vuelve a entrar en el bucle en el paso 3.

Los participantes son:

- **Modelo**: un registro inmutable de todo lo que necesita la pantalla. Prefiere tipos que hagan irrepresentables los estados inválidos (un recurso remoto está `loading`, `loaded` o `failed`, nunca «cargando y fallido»).
- **Mensaje**: una [unión etiquetada](https://en.wikipedia.org/wiki/Tagged_union) de cada evento que entiende la pantalla, tanto las acciones de la persona usuaria como los resultados de los efectos.
- **Actualización**: una función pura `(msg, model) => [model, commands]`. Todas las transiciones de estado viven aquí.
- **Vista**: una función pura que va del modelo a una descripción virtual de la interfaz, con mensajes asociados a las interacciones.
- **Comando**: datos que describen un efecto secundario. La función de actualización nunca realiza efectos; le pide al runtime que los realice.
- **Runtime**: la pequeña capa imperativa que dibuja, despacha y ejecuta los comandos. En Elm está integrado en el lenguaje; en otros sitios es una biblioteca o unas cuantas docenas de líneas.

Compáralo con [Modelo-vista-modelo de vista](../modelo-vista-modelo-de-vista/), donde el modelo de vista es un objeto mutable con propiedades observables y enlaces en ambos sentidos. En MVU no hay nada en ambos sentidos: la vista solo emite mensajes, y solo la actualización produce estado. Es la misma disciplina que [Núcleo funcional, capa imperativa](../núcleo-funcional-capa-imperativa/), aplicada a una interfaz de usuario.

## Estructura

```mermaid
flowchart LR
    Model[(Model)] -- view --> Html[Virtual view]
    Html -- user interaction --> Msg[Message]
    Msg -- update --> Model
    Msg -- update --> Cmd[Commands]
    Cmd -- runtime performs effect --> Msg
```

Las flechas solo van en un sentido alrededor del bucle. La vista no puede cambiar el modelo, y la función de actualización no puede tocar la pantalla ni la red. El runtime es la única parte que hace entrada y salida, y eso es lo que permite que todo lo demás sea puro.

## Ejemplo

El modelo, los mensajes y los comandos del carrito. Fíjate en cómo el resultado del cupón lleva el código que se verificó, para poder reconocer una respuesta obsoleta.

```typescript
export interface Product { sku: string; name: string; priceCents: number }
export interface CartLine { sku: string; quantity: number }

type Remote<T> = { status: "loading" } | { status: "loaded"; data: T } | { status: "failed"; error: string };
type Coupon = { code: string; state: "editing" | "checking" } | { code: string; state: "valid"; percentOff: number } | { code: string; state: "invalid" };

export interface Model {
  readonly products: Remote<readonly Product[]>;
  readonly lines: readonly CartLine[];
  readonly coupon: Coupon;
}

export type Msg =
  | { type: "ProductsLoaded"; products: Product[] }
  | { type: "ProductsFailed"; error: string }
  | { type: "AddToCart"; sku: string }
  | { type: "SetQuantity"; sku: string; quantity: number }
  | { type: "CouponTyped"; code: string }
  | { type: "ApplyCoupon" }
  | { type: "CouponChecked"; code: string; percentOff: number | null };

export type Cmd =
  | { type: "FetchProducts" }
  | { type: "CheckCoupon"; code: string };

export const init: [Model, Cmd[]] = [
  { products: { status: "loading" }, lines: [], coupon: { code: "", state: "editing" } },
  [{ type: "FetchProducts" }],
];
```

La función de actualización es todo el comportamiento de la página. Es pura, así que cada caso es una prueba de una línea.

```typescript
export function update(msg: Msg, model: Model): [Model, Cmd[]] {
  switch (msg.type) {
    case "ProductsLoaded":
      return [{ ...model, products: { status: "loaded", data: msg.products } }, []];
    case "ProductsFailed":
      return [{ ...model, products: { status: "failed", error: msg.error } }, []];
    case "AddToCart": {
      const existing = model.lines.find((l) => l.sku === msg.sku);
      const lines = existing
        ? model.lines.map((l) => (l.sku === msg.sku ? { ...l, quantity: l.quantity + 1 } : l))
        : [...model.lines, { sku: msg.sku, quantity: 1 }];
      return [{ ...model, lines }, []];
    }
    case "SetQuantity": {
      const lines = model.lines
        .map((l) => (l.sku === msg.sku ? { ...l, quantity: Math.max(0, Math.floor(msg.quantity)) } : l))
        .filter((l) => l.quantity > 0);
      return [{ ...model, lines }, []];
    }
    case "CouponTyped":
      return [{ ...model, coupon: { code: msg.code.toUpperCase(), state: "editing" } }, []];
    case "ApplyCoupon":
      if (model.coupon.code === "" || model.lines.length === 0) return [model, []];
      return [{ ...model, coupon: { code: model.coupon.code, state: "checking" } }, [{ type: "CheckCoupon", code: model.coupon.code }]];
    case "CouponChecked":
      if (msg.code !== model.coupon.code || model.coupon.state !== "checking") return [model, []]; // stale reply
      return [
        { ...model, coupon: msg.percentOff === null ? { code: msg.code, state: "invalid" } : { code: msg.code, state: "valid", percentOff: msg.percentOff } },
        [],
      ];
  }
}

export function totals(model: Model): { subtotalCents: number; discountCents: number; freeShipping: boolean } {
  const catalog = model.products.status === "loaded" ? model.products.data : [];
  const subtotalCents = model.lines.reduce((sum, line) => {
    const product = catalog.find((p) => p.sku === line.sku);
    return sum + (product ? product.priceCents * line.quantity : 0);
  }, 0);
  const discountCents = model.coupon.state === "valid" ? Math.round((subtotalCents * model.coupon.percentOff) / 100) : 0;
  return { subtotalCents, discountCents, freeShipping: subtotalCents - discountCents >= 50_00 };
}
```

La vista describe la pantalla como datos, con mensajes asociados a los eventos. Una función auxiliar `h` mínima y un runtime sustituyen al DOM virtual de Elm; un proyecto real usaría un dibujador eficiente que calcule diferencias.

```typescript
type VNode = { tag: string; text?: string; attrs?: Record<string, string>; on?: Partial<Record<"click" | "input", (value: string) => Msg>>; children?: VNode[] };
const h = (tag: string, props: Omit<VNode, "tag" | "children"> = {}, children: VNode[] = []): VNode => ({ tag, ...props, children });
const usd = (cents: number) => (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });

export function view(model: Model): VNode {
  if (model.products.status === "loading") return h("p", { text: "Loading products..." });
  if (model.products.status === "failed") return h("p", { text: `Could not load products: ${model.products.error}` });

  const t = totals(model);
  return h("main", {}, [
    h("ul", {}, model.products.data.map((p) =>
      h("li", {}, [h("span", { text: `${p.name} ${usd(p.priceCents)}` }), h("button", { text: "Add", on: { click: () => ({ type: "AddToCart", sku: p.sku }) } })]))),
    h("ul", {}, model.lines.map((line) =>
      h("li", {}, [
        h("span", { text: line.sku }),
        h("input", { attrs: { type: "number", value: String(line.quantity) }, on: { input: (v) => ({ type: "SetQuantity", sku: line.sku, quantity: Number(v) }) } }),
      ]))),
    h("input", { attrs: { value: model.coupon.code, placeholder: "Coupon" }, on: { input: (v) => ({ type: "CouponTyped", code: v }) } }),
    h("button", { text: model.coupon.state === "checking" ? "Checking..." : "Apply", on: { click: () => ({ type: "ApplyCoupon" }) } }),
    ...(model.coupon.state === "invalid" ? [h("p", { text: "That coupon is not valid." })] : []),
    h("p", { text: `Subtotal ${usd(t.subtotalCents)}, discount ${usd(t.discountCents)}` }),
    ...(t.freeShipping ? [h("p", { text: "You qualify for free shipping." })] : []),
  ]);
}
```

El runtime es la única parte impura: dibuja, despacha y convierte los comandos en peticiones reales.

```typescript
function render(node: VNode, dispatch: (msg: Msg) => void): HTMLElement {
  const el = document.createElement(node.tag);
  if (node.text !== undefined) el.textContent = node.text;
  for (const [name, value] of Object.entries(node.attrs ?? {})) el.setAttribute(name, value);
  if (node.on?.click) { const toMsg = node.on.click; el.addEventListener("click", () => dispatch(toMsg(""))); }
  if (node.on?.input) { const toMsg = node.on.input; el.addEventListener("change", () => dispatch(toMsg((el as HTMLInputElement).value))); }
  for (const child of node.children ?? []) el.append(render(child, dispatch));
  return el;
}

async function perform(cmd: Cmd): Promise<Msg> {
  switch (cmd.type) {
    case "FetchProducts":
      try {
        const res = await fetch("/api/products");
        if (!res.ok) return { type: "ProductsFailed", error: `HTTP ${res.status}` };
        return { type: "ProductsLoaded", products: (await res.json()) as Product[] };
      } catch (e) {
        return { type: "ProductsFailed", error: String(e) };
      }
    case "CheckCoupon": {
      const res = await fetch(`/api/coupons/${encodeURIComponent(cmd.code)}`).catch(() => null);
      const body = res?.ok ? ((await res.json()) as { percentOff: number }) : null;
      return { type: "CouponChecked", code: cmd.code, percentOff: body?.percentOff ?? null };
    }
  }
}

export function start(root: HTMLElement): void {
  let [model, initialCmds] = init;
  const dispatch = (msg: Msg): void => {
    const [next, cmds] = update(msg, model);
    model = next;
    root.replaceChildren(render(view(model), dispatch));
    for (const cmd of cmds) void perform(cmd).then(dispatch);
  };
  root.replaceChildren(render(view(model), dispatch));
  for (const cmd of initialCmds) void perform(cmd).then(dispatch);
}

start(document.getElementById("cart")!);
```

La condición de carrera del planteamiento del problema ahora es una regla de una línea en `update`: un mensaje `CouponChecked` para un código que ya no se está verificando se ignora. Y se prueba sin navegador:

```typescript
const [checking] = update({ type: "ApplyCoupon" }, { ...init[0], lines: [{ sku: "TEA-01", quantity: 1 }], coupon: { code: "SUMMER10", state: "editing" } });
const [retyped] = update({ type: "CouponTyped", code: "WINTER5" }, checking);
const [after] = update({ type: "CouponChecked", code: "SUMMER10", percentOff: 10 }, retyped);
console.assert(after.coupon.state === "editing" && after.coupon.code === "WINTER5");
```

## Cuándo usarlo

- El estado se comparte entre muchas partes de una pantalla y los valores derivados nunca deben discrepar.
- Necesitas un comportamiento reproducible: registrar mensajes, reproducir sesiones o depurar viajando en el tiempo.
- Los resultados asíncronos pueden competir con las acciones de la persona usuaria y quieres gestionar esas carreras en un solo lugar visible.
- Tu lenguaje admite bien las uniones etiquetadas y comparación exhaustiva de patrones (Elm, F#, Rust, TypeScript, Swift).
- Tu capa de dibujo puede volver a dibujar de forma eficiente a partir del estado (un DOM virtual, un dibujador de terminal que calcule diferencias, una GUI de modo inmediato).

## Cuándo no usarlo

- El dibujador de tu plataforma es de modo retenido e imperativo, sin cálculo de diferencias. Reconstruir los widgets en cada mensaje será lento y perderá el foco y la posición de desplazamiento; [Modelo-vista-modelo de vista](../modelo-vista-modelo-de-vista/) o [Modelo-vista-presentador](../modelo-vista-presentador/) encajan mejor.
- La interfaz es mayormente estática con unos cuantos widgets interactivos aislados. El estado local de los componentes es más simple.
- Actualizaciones de alta frecuencia (tiradores de arrastre, animaciones a 60 fotogramas por segundo) donde pasar cada cambio de píxel por una función de actualización global es un desperdicio. Mantén eso en estado local.
- Tu equipo no está familiarizado con los datos inmutables ni con las uniones etiquetadas y la aplicación es pequeña; la curva de aprendizaje va a dominar.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Una sola fuente de verdad; los valores derivados no pueden discrepar | Cada interacción necesita un tipo de mensaje y una rama de actualización |
| La actualización y la vista son puras y trivialmente comprobables | Dibujar desde cero necesita un dibujador eficiente |
| El registro de mensajes hace que los bugs sean reproducibles y depurables | Las aplicaciones grandes necesitan una descomposición deliberada del modelo y los mensajes |
| Los efectos secundarios son explícitos, como datos devueltos | El estado local y efímero (hover, foco) es incómodo de enrutar de forma global |
| Las carreras se gestionan en una sola función visible | Las actualizaciones inmutables de estructuras profundas son verbosas sin funciones auxiliares |

La tensión central está entre la centralización y la localidad. Pasar todo por una sola función de actualización es lo que hace que el comportamiento sea predecible y reproducible, y también es lo que hace que una aplicación grande se sienta como una gigantesca sentencia switch. Resuélvelo anidando: divide el modelo y los mensajes por funcionalidad, dale a cada funcionalidad su propia actualización y su propia vista, y compónlas en un padre, dejando el estado verdaderamente local y efímero (un menú desplegable abierto) en la capa de dibujo.

## Notas de implementación

- **Modela los datos remotos como una unión.** `loading | loaded | failed` le gana a tres booleanos que pueden contradecirse.
- **Haz que los mensajes sean hechos en pasado o intenciones claras.** `CouponChecked` y `AddToCart` se leen bien en un registro; `SetState` no te dice nada.
- **Etiqueta los resultados asíncronos** con lo que sea que identifique la petición (el código del cupón de arriba, o un contador de peticiones), para que las respuestas obsoletas se puedan descartar.
- **Mantén los comandos como datos.** En el momento en que la actualización llama directamente a `fetch`, pierdes la pureza y la facilidad de prueba.
- **Las suscripciones** (temporizadores, mensajes de WebSocket, cambio de tamaño de la ventana) son un tercer tipo de entrada en Elm; modélalas como fuentes de mensajes que registra el runtime.
- **Prueba la actualización como una tabla.** Dado un modelo y un mensaje, afirma el siguiente modelo y los comandos. No se necesitan simulados.
- **Usa switches exhaustivos.** Con el modo estricto de TypeScript y un tipo de retorno de unión, un caso faltante es un error de compilación.

## Usos conocidos

- Elm, donde se originó el patrón y donde el runtime lo hace cumplir.
- Redux, que reconoce en su documentación la influencia de Elm; un reducer de Redux es una función de actualización sin comandos integrados.
- Elmish para F#, y Fabulous, que lo aplica a aplicaciones móviles y de escritorio.
- Bubble Tea, un framework de Go para interfaces de usuario de terminal basado en la arquitectura Elm.
- Iced, una biblioteca de GUI para Rust inspirada en Elm.
- The Composable Architecture para Swift, que se basa en Elm y en Redux.

## Patrones relacionados

- [Reductor](../reductor/): la función pura `(state, action) => state` en el corazón de la actualización de MVU.
- [Flux](../flux/): la arquitectura unidireccional de Facebook con un despachador y almacenes; MVU tiene un solo almacén y ningún despachador aparte.
- [Modelo-vista-controlador](../modelo-vista-controlador/): modelo mutable con observadores, en lugar de estado inmutable y mensajes.
- [Modelo-vista-modelo de vista](../modelo-vista-modelo-de-vista/): modelo de vista mutable con enlaces en ambos sentidos; MVU es estrictamente unidireccional.
- [Núcleo funcional, capa imperativa](../núcleo-funcional-capa-imperativa/): el diseño general que aplica MVU, con el runtime como capa.
- [Función pura](../función-pura/): lo que deben ser la vista y la actualización.
- [Tipo de datos algebraico](../tipo-de-datos-algebraico/): la forma natural de tipar los mensajes y los estados del modelo.
- [Fuente de eventos](../fuente-de-eventos/): un registro de mensajes en MVU es un primo pequeño y en memoria de un almacén de eventos.

## Referencias y lecturas adicionales

- Evan Czaplicki y colaboradores, «The Elm Architecture», *An Introduction to Elm*. <https://guide.elm-lang.org/architecture/>
- «Commands and Subscriptions», *An Introduction to Elm*. <https://guide.elm-lang.org/effects/>
- Evan Czaplicki, «A Farewell to FRP», elm-lang.org, 2016. <https://elm-lang.org/news/farewell-to-frp>
- Documentación de Redux, «Prior Art». <https://redux.js.org/understanding/history-and-design/prior-art>
- Documentación de Redux, «Three Principles». <https://redux.js.org/understanding/thinking-in-redux/three-principles>
- Documentación de Elmish. <https://elmish.github.io/elmish/>
- Bubble Tea, Charm. <https://github.com/charmbracelet/bubbletea>
- Point-Free, «The Composable Architecture». <https://github.com/pointfreeco/swift-composable-architecture>
- Wikipedia, «Elm (programming language)». <https://en.wikipedia.org/wiki/Elm_(programming_language)>
