---
title: Señales
slug: señales
category: user-interface
kind: pattern
summary: Guarda el estado en celdas reactivas que registran quién las lee, para que los valores derivados y los efectos secundarios se recalculen automáticamente, y solo donde algo de verdad cambió.
aliases:
  - Reactividad fina
  - Primitivas reactivas
  - Signals
  - Fine-Grained Reactivity
  - Reactive Primitives
  - Observables (Knockout
  - MobX)
tags:
  - reactivity
  - state-management
  - frontend
  - dependency-tracking
related:
  - observador
  - memoización
  - evaluación-perezosa
  - modelo-vista-modelo-de-vista
  - flux
  - modelo-vista-actualización
  - proveedor
---
# Señales

## Resumen

Una señal es un contenedor de valor que sabe quién depende de él. Leer una señal dentro de un cálculo suscribe automáticamente ese cálculo; escribir la señal marca como obsoleto a cada dependiente. Los valores derivados (computeds) se recalculan de forma perezosa cuando se leen, y los efectos secundarios (effects) vuelven a ejecutarse después del cambio, cada uno tocando solo lo que depende del estado que cambió. El resultado es [programación reactiva](https://en.wikipedia.org/wiki/Reactive_programming) con la granularidad de valores individuales: cambia la cantidad de un artículo del carrito y se actualizan exactamente el subtotal, el total y los tres nodos de texto que los muestran, sin calcular diferencias en el resto de la página.

## También conocido como

Reactividad fina (fine-grained reactivity); primitivas reactivas (reactive primitives); observables y observables calculados (Knockout, MobX); refs y computed (Vue); runas (Svelte 5). El nombre «señal» lo popularizaron S.js y Solid, y después lo adoptaron Preact, Angular, Qwik y la propuesta de TC39.

## Intención

Permitirte declarar una sola vez el estado y los valores derivados de él, y que el sistema mantenga todo consistente y actualizado con el mínimo trabajo conforme cambia el estado, sin suscribirte ni cancelar suscripciones a mano y sin decidir qué volver a dibujar.

## Problema

Una página de checkout muestra un carrito: líneas con selectores de cantidad, un subtotal, un descuento por código de cupón, un envío que pasa a ser gratis por encima de 75 $, impuestos según el estado de envío y un total. También habilita el botón «Realizar pedido» solo cuando el carrito no está vacío y la dirección es válida.

La primera implementación guarda el estado en variables simples y, después de cada cambio, llama a `renderCart()`, que recalcula todo y reescribe todo el panel de resumen. Funciona hasta que el panel crece: cambiar una cantidad ahora vuelve a dibujar cuarenta líneas, reinicia el foco en el campo del cupón y reinicia una transición de CSS en el aviso de envío. El equipo cambia a actualizaciones manuales: cada gestor actualiza exactamente lo que afecta. Dos meses después, el gestor del estado de envío olvida refrescar el aviso de envío gratis, el gestor del cupón calcula los impuestos dos veces y un cambio de cantidad muestra por un instante un total calculado con el subtotal nuevo y el descuento antiguo. Cada bug es pequeño; el patrón de bugs es estructural.

Las actualizaciones manuales exigen que cada escritor conozca a cada lector. Volver a dibujar todo el panel evita ese conocimiento a costa de hacer mucho más trabajo del necesario. Lo que quieres es que cada valor conozca a sus propios lectores, para que el sistema pueda actualizar exactamente a esos.

## Contexto y fuerzas

- **El estado derivado está en todas partes.** Los totales, la validación, las listas filtradas y los indicadores de habilitación son todos funciones de otro estado.
- **La consistencia importa.** Ninguna parte de la interfaz debería mostrar nunca un total calculado con entradas actualizadas a medias (un «glitch»).
- **El coste de actualizar debería corresponder al tamaño del cambio.** Cambiar un valor no debería volver a dibujar todo.
- **Las dependencias son dinámicas.** Que los impuestos dependan del estado de envío puede depender de si el pedido se envía o no; las listas estáticas de suscripción se equivocan en esto.
- **Los escritores no deberían conocer a los lectores.** Añadir una nueva visualización del total no debería requerir editar cada gestor que cambia el carrito.
- **Facilidad de depuración.** El rastreo de dependencias implícito y automático es cómodo y puede ser difícil de seguir cuando algo se actualiza de forma inesperada o no se actualiza.

## Solución

Modela el estado como un grafo con tres tipos de nodos:

- **Señales** (fuentes): guardan un valor. Leer `.value` dentro de un contexto de rastreo registra una dependencia; escribirlo notifica a los dependientes si el valor de verdad cambió.
- **Computeds** (valores derivados): una función pura de señales y de otros computeds. Guardan su resultado en caché, rastrean lo que leen mientras calculan y se marcan como obsoletos cuando cambia una dependencia. Se recalculan solo cuando se leen estando obsoletos, así que las derivaciones que nadie usa no cuestan nada.
- **Effects** (sumideros): efectos secundarios como actualizar el DOM, registrar o guardar. Rastrean lo que leen, y vuelven a ejecutarse después de que cambian sus dependencias.

El rastreo de dependencias funciona mediante un «observador actual» global. Cuando se ejecuta un computed o un effect, se establece a sí mismo como el observador actual; cada lectura de una señal durante esa ejecución añade el observador a su conjunto de suscriptores. Antes de cada nueva ejecución, el observador suelta sus suscripciones antiguas, así que las dependencias siempre son las que de verdad se leyeron la última vez, lo que gestiona correctamente la lógica condicional.

Las actualizaciones usan un enfoque de empujar y extraer (push-pull). Una escritura empuja una marca de «obsoleto» a través del grafo y encola los effects afectados. Después los effects se ejecutan y extraen los valores frescos, y cada computed obsoleto se recalcula como mucho una vez. Como los effects se ejecutan solo después de que terminó el marcado, nunca ven una mezcla de valores antiguos y nuevos; así es como las bibliotecas de señales logran actualizaciones sin glitches. Las bibliotecas de producción añaden números de versión o verificaciones de igualdad para que un computed cuyo resultado no cambió no despierte a sus dependientes, y ordenan el recálculo según el [orden topológico](https://en.wikipedia.org/wiki/Topological_sorting) del grafo.

Las señales son un refinamiento del [Observador](../observador/), con dos diferencias que importan: la suscripción es automática (leer es suscribirse), y los valores derivados son de primera clase, se guardan en caché y se evalúan de forma perezosa, lo que es [Memoización](../memoización/) con invalidación automática. Son distintas de las bibliotecas de flujos como RxJS, que modelan secuencias de eventos en el tiempo, mientras que una señal siempre tiene un valor actual. Son distintas de [Flux](../flux/) y de [Modelo-vista-actualización](../modelo-vista-actualización/), que pasan cada cambio por un despachador o una función de actualización central y vuelven a dibujar a partir del estado nuevo; las señales dejan que los cambios se propaguen de forma local a través del grafo.

## Estructura

```mermaid
flowchart LR
    items["signal: items"] --> subtotal["computed: subtotal"]
    coupon["signal: coupon"] --> discount["computed: discount"]
    subtotal --> discount
    subtotal --> shipping["computed: shipping"]
    subtotal --> total["computed: total"]
    discount --> total
    shipping --> total
    total --> totalText["effect: render total"]
    shipping --> banner["effect: free-shipping banner"]
    items --> button["effect: enable Place order"]
```

Las señales están a la izquierda, los computeds en medio y los effects a la derecha. Cambiar `items` marca como obsoletos a `subtotal`, `discount`, `shipping` y `total` y encola los tres effects que dependen de ellos. Cuando se ejecutan los effects, `total` extrae `subtotal` una sola vez aunque llegue a él por dos caminos (el «diamante» del grafo), y los effects que no dependen de `items` nunca se ejecutan.

## Ejemplo

Una implementación compacta de señales en unas 100 líneas, seguida del carrito de checkout construido encima. Admite señales, computeds perezosos, effects con limpieza y agrupamiento. Las bibliotecas reales añaden cortes por igualdad, detección de ciclos y una mejor planificación, pero la mecánica central es esta.

```typescript
interface Source { observers: Set<Observer> }
interface Observer { sources: Set<Source>; markStale(): void }

let currentObserver: Observer | null = null;
let batchDepth = 0;
let flushing = false;
const queuedEffects = new Set<EffectNode>();

function track(source: Source): void {
  if (!currentObserver) return;
  source.observers.add(currentObserver);
  currentObserver.sources.add(source);
}

function notify(source: Source): void {
  for (const observer of [...source.observers]) observer.markStale();
}

function untrackAll(observer: Observer): void {
  for (const source of observer.sources) source.observers.delete(observer);
  observer.sources.clear();
}

function runTracked<T>(observer: Observer, fn: () => T): T {
  untrackAll(observer); // dependencies are re-discovered on every run
  const previous = currentObserver;
  currentObserver = observer;
  try {
    return fn();
  } finally {
    currentObserver = previous;
  }
}

export interface ReadonlySignal<T> { readonly value: T; peek(): T }
export interface Signal<T> extends ReadonlySignal<T> { value: T }

class SignalNode<T> implements Source, Signal<T> {
  readonly observers = new Set<Observer>();
  constructor(private current: T) {}
  get value(): T { track(this); return this.current; }
  set value(next: T) {
    if (Object.is(next, this.current)) return;
    this.current = next;
    batch(() => notify(this));
  }
  peek(): T { return this.current; }
}

class ComputedNode<T> implements Source, Observer, ReadonlySignal<T> {
  readonly observers = new Set<Observer>();
  readonly sources = new Set<Source>();
  private stale = true;
  private cached: T | undefined;
  constructor(private readonly compute: () => T) {}
  markStale(): void {
    if (this.stale) return;
    this.stale = true;
    notify(this);
  }
  get value(): T { track(this); return this.peek(); }
  peek(): T {
    if (this.stale) {
      this.cached = runTracked(this, this.compute);
      this.stale = false;
    }
    return this.cached as T;
  }
}

class EffectNode implements Observer {
  readonly sources = new Set<Source>();
  private cleanup: (() => void) | undefined;
  private disposed = false;
  constructor(private readonly fn: () => void | (() => void)) {}
  markStale(): void { if (!this.disposed) queuedEffects.add(this); }
  run(): void {
    if (this.disposed) return;
    this.cleanup?.();
    const result = runTracked(this, this.fn);
    this.cleanup = typeof result === "function" ? result : undefined;
  }
  dispose(): void {
    this.disposed = true;
    this.cleanup?.();
    untrackAll(this);
    queuedEffects.delete(this);
  }
}

function flushEffects(): void {
  if (flushing) return; // the outer loop will pick up newly queued effects
  flushing = true;
  try {
    while (queuedEffects.size > 0) {
      const effects = [...queuedEffects];
      queuedEffects.clear();
      for (const effect of effects) effect.run();
    }
  } finally {
    flushing = false;
  }
}

export function batch<T>(fn: () => T): T {
  batchDepth++;
  try {
    return fn();
  } finally {
    if (--batchDepth === 0) flushEffects();
  }
}

export function signal<T>(initial: T): Signal<T> {
  return new SignalNode(initial);
}

export function computed<T>(fn: () => T): ReadonlySignal<T> {
  return new ComputedNode(fn);
}

export function effect(fn: () => void | (() => void)): () => void {
  const node = new EffectNode(fn);
  node.run();
  return () => node.dispose();
}
```

El carrito declara su estado y sus derivaciones una sola vez. Los effects enlazan valores individuales con nodos individuales del DOM, así que un cambio de cantidad solo toca el texto que muestra un número que cambió.

```typescript
interface LineItem { sku: string; name: string; unitCents: number; quantity: number }
interface Coupon { code: string; percentOff: number }

const FREE_SHIPPING_CENTS = 7_500;
const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

const items = signal<readonly LineItem[]>([
  { sku: "TENT-2P", name: "Two-person tent", unitCents: 18_900, quantity: 1 },
  { sku: "MUG-TI", name: "Titanium mug", unitCents: 2_400, quantity: 2 },
]);
const coupon = signal<Coupon | null>(null);
const addressValid = signal(false);

const subtotal = computed(() => items.value.reduce((sum, i) => sum + i.unitCents * i.quantity, 0));
const discount = computed(() => {
  const c = coupon.value;
  return c ? Math.round((subtotal.value * c.percentOff) / 100) : 0;
});
const shipping = computed(() => (subtotal.value - discount.value >= FREE_SHIPPING_CENTS ? 0 : 899));
const total = computed(() => subtotal.value - discount.value + shipping.value);
const canPlaceOrder = computed(() => items.value.length > 0 && addressValid.value);

function bindText(selector: string, source: ReadonlySignal<number>): () => void {
  const node = document.querySelector(selector);
  if (!node) throw new Error(`missing ${selector}`);
  return effect(() => {
    node.textContent = usd.format(source.value / 100);
  });
}

bindText("#subtotal", subtotal);
bindText("#discount", discount);
bindText("#total", total);

effect(() => {
  const banner = document.querySelector<HTMLElement>("#free-shipping");
  if (banner) banner.hidden = shipping.value !== 0;
});

effect(() => {
  const button = document.querySelector<HTMLButtonElement>("#place-order");
  if (button) button.disabled = !canPlaceOrder.value;
});

export function setQuantity(sku: string, quantity: number): void {
  items.value = items.value
    .map((i) => (i.sku === sku ? { ...i, quantity } : i))
    .filter((i) => i.quantity > 0);
}

export function applyCouponAndAddress(code: string, percentOff: number): void {
  // One batch: effects run once, after both writes, and never see half the change.
  batch(() => {
    coupon.value = { code, percentOff };
    addressValid.value = true;
  });
}

setQuantity("MUG-TI", 3);
```

Fíjate en que `items` se reemplaza con un array nuevo en lugar de mutarse. La señal compara con `Object.is`, así que una mutación en el lugar pasaría desapercibida; las actualizaciones inmutables (o un almacén con reactividad profunda) son parte del contrato.

## Cuándo usarlo

- Interfaces con mucho estado derivado: formularios con validación, carritos y precios, paneles, editores, hojas de cálculo.
- Actualizaciones frecuentes y pequeñas donde volver a dibujar todo un árbol de componentes cuesta demasiado, como los datos en vivo, las interacciones de arrastre y las animaciones guiadas por el estado.
- Quieres que los componentes y los módulos compartan estado sin un despachador central, y sin código manual para suscribirse y cancelar suscripciones.
- Tu framework está construido sobre señales (Solid, Preact Signals, Angular, Vue, Svelte 5, Qwik); usa sus primitivas en lugar de poner otro sistema de estado encima.
- Necesitas garantías de consistencia para los valores derivados: ningún estado visible calculado a partir de cambios aplicados a medias.

## Cuándo no usarlo

- Pantallas simples con poco estado compartido o derivado, donde el estado local de los componentes y volver a dibujar son lo bastante rápidos.
- Cuando el equipo valora un registro explícito y reproducible de cada cambio de estado (depuración que viaja en el tiempo, auditoría de las acciones de las personas usuarias). [Flux](../flux/) o [Modelo-vista-actualización](../modelo-vista-actualización/) hacen de cada cambio un mensaje explícito.
- Modelar flujos de eventos con semántica de tiempo (debounce, ventanas, fusión de fuentes). Una señal guarda un valor actual; usa una biblioteca de flujos o [Debounce y throttle](../debounce-y-throttle/) para la dimensión del tiempo.
- Dentro de un framework cuyo modelo de dibujo no está hecho para ellas. Acoplar a la fuerza señales a un framework basado en volver a dibujar puede crear dos fuentes de verdad en competencia.
- Cuando el código depende mucho de mutar objetos anidados en el lugar y no puedes adoptar actualizaciones inmutables ni un almacén con reactividad profunda.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Las actualizaciones tocan solo lo que depende del cambio | Las dependencias implícitas son más difíciles de rastrear que las suscripciones explícitas |
| Los valores derivados se mantienen consistentes de forma automática, sin glitches | Leer fuera de un contexto de rastreo, en silencio, no suscribe |
| Los computeds perezosos no cuestan nada hasta que algo los lee | Los effects que escriben en señales pueden crear ciclos y cascadas de actualizaciones |
| Los escritores nunca necesitan conocer a los lectores | La semántica de igualdad sorprende a la gente (las mutaciones pasan desapercibidas) |
| Las dependencias dinámicas gestionan correctamente la lógica condicional | Fugas de memoria si los effects no se liberan junto con sus dueños |

La tensión central está entre lo automático y lo explícito. Las señales eliminan toda una clase de bugs (actualizaciones olvidadas, recálculos dobles, estado derivado inconsistente) rastreando las dependencias por ti, y a cambio el flujo de datos solo es visible en tiempo de ejecución. Cuando algo se actualiza de forma inesperada, depuras el grafo en lugar de leer el código de arriba abajo. Mantén el grafo poco profundo y con buenos nombres, mantén los efectos secundarios en un número pequeño de effects con dueños claros, y prefiere los computeds a los effects que escriben otras señales.

## Notas de implementación

- **Prefiere los computeds a los effects.** Deriva los valores con `computed`; reserva los effects para la frontera con el mundo exterior (el DOM, el almacenamiento, la red). Un effect que escribe una señal es una fuente común de ciclos.
- **Asígnales dueño a los effects y libéralos.** Ata cada effect a un componente o a un alcance que lo libere, o las suscripciones sobrevivirán a los elementos que actualizan. Los frameworks hacen esto mediante árboles de propiedad.
- **Usa `peek` para las lecturas sin rastreo.** Leer sin suscribirse es útil en los gestores de eventos y para los valores que no deberían disparar nuevas ejecuciones.
- **Agrupa las escrituras relacionadas.** Agrupa las escrituras que van juntas para que los effects se ejecuten una sola vez y vean un estado consistente.
- **Cortes por igualdad.** Las implementaciones de producción detienen la propagación cuando el valor nuevo de un computed es igual al anterior; añade esto antes de usar la implementación de juguete de arriba para cualquier cosa real.
- **Datos asíncronos.** Las señales son síncronas. Envuelve las peticiones en una abstracción de recurso que exponga la carga, el error y el valor como señales, y cancela las peticiones obsoletas.
- **Prueba el grafo, no el DOM.** Los computeds son funciones puras de señales: fija las entradas, lee las salidas, sin necesidad de dibujar.

## Usos conocidos

- Knockout (2010) llevó al desarrollo web convencional los observables y los observables calculados con rastreo automático de dependencias, en un contexto de [Modelo-vista-modelo de vista](../modelo-vista-modelo-de-vista/).
- MobX aplica el mismo modelo al estado de la aplicación, comúnmente con React.
- S.js y Solid hicieron de «señales» el término técnico y construyeron un dibujador que actualiza los nodos del DOM directamente a partir de ellas, sin DOM virtual.
- El `ref` y el `computed` de Vue, Preact Signals, las señales de Angular, las runas de Svelte 5 y Qwik se construyen todos sobre una reactividad al estilo de las señales.
- Una propuesta de TC39 para añadir señales a JavaScript llegó a la Etapa 1 en 2024, con el objetivo de darles a los frameworks un núcleo compartido e interoperable.

## Patrones relacionados

- [Observador](../observador/): la idea de suscripción que está debajo; las señales hacen automática la suscripción y añaden derivaciones en caché.
- [Memoización](../memoización/): los computeds son funciones memoizadas cuya caché se invalida mediante el rastreo de dependencias.
- [Evaluación perezosa](../evaluación-perezosa/): los computeds se evalúan solo cuando se leen, así que las derivaciones que nadie usa no cuestan nada.
- [Modelo-vista-modelo de vista](../modelo-vista-modelo-de-vista/): los modelos de vista construidos con observables fueron el primer uso extendido de la reactividad al estilo de las señales.
- [Flux](../flux/): centraliza los cambios mediante un despachador y un almacén; las señales distribuyen la propagación de los cambios a través de un grafo.
- [Modelo-vista-actualización](../modelo-vista-actualización/): recalcula la vista a partir de un solo estado después de cada mensaje; las señales actualizan solo las partes afectadas.
- [Proveedor](../proveedor/): una forma común de entregarle señales compartidas a un subárbol de componentes.

## Referencias y lecturas adicionales

- TC39, repositorio de la propuesta «Signals» (Etapa 1). <https://github.com/tc39/proposal-signals>
- Documentación de Solid, «Reactivity». <https://docs.solidjs.com/concepts/reactivity>
- Ryan Carniato, «A Hands-on Introduction to Fine-Grained Reactivity», DEV Community. <https://dev.to/ryansolid/a-hands-on-introduction-to-fine-grained-reactivity-3ndf>
- Documentación de Angular, «Signals». <https://angular.dev/guide/signals>
- Documentación de Preact, «Signals». <https://preactjs.com/guide/v10/signals/>
- Documentación de Vue.js, «Reactivity in Depth». <https://vuejs.org/guide/extras/reactivity-in-depth.html>
- Documentación de Knockout, «Observables». <https://knockoutjs.com/documentation/observables.html>
- Adam Haile, repositorio de S.js. <https://github.com/adamhaile/S>
- Documentación de MobX. <https://mobx.js.org/README.html>
- Wikipedia, «Reactive programming». <https://en.wikipedia.org/wiki/Reactive_programming>
