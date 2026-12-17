---
title: Interfaz optimista
slug: interfaz-optimista
category: user-interface
kind: pattern
summary: Muestra de inmediato el resultado esperado de una acción de la persona usuaria, envía la petición en segundo plano y concilia o revierte cuando el servidor responde.
aliases:
  - Actualizaciones optimistas
  - Renderizado optimista
  - Optimistic UI
  - Optimistic Updates
  - Optimistic Rendering
tags:
  - perceived-performance
  - state-management
  - client-server
  - user-experience
related:
  - pantalla-esqueleto
  - control-de-concurrencia-optimista
  - clave-de-idempotencia
  - reintento
  - transacción-compensatoria
  - mejora-progresiva
  - flux
  - comando
---
# Interfaz optimista

## Resumen

Una interfaz optimista actualiza la pantalla como si la acción de una persona usuaria ya hubiera tenido éxito, antes de que el servidor lo confirme. La petición se ejecuta en segundo plano. Cuando el servidor responde, el cliente reemplaza su suposición con el resultado autorizado o, si la petición falló, revierte el cambio y se lo dice a la persona usuaria. Como la mayoría de las acciones tienen éxito, la mayoría de las personas usuarias simplemente ven una interfaz que responde al instante.

## También conocido como

Actualizaciones optimistas (optimistic updates), renderizado optimista (optimistic rendering). Las bibliotecas usan estos nombres para el mismo mecanismo: el `optimisticResponse` de Apollo Client, el hook `useOptimistic` de React y las guías de actualizaciones optimistas de TanStack Query.

## Intención

Quitar la latencia de la red de la percepción de la persona usuaria en las acciones comunes que probablemente tendrán éxito, manteniendo al servidor como la fuente de verdad y gestionando con honestidad el fallo poco frecuente.

## Problema

Piensa en una aplicación de compra a domicilio. Una persona prepara su pedido semanal tocando «+» junto a los artículos: leche, huevos, dos paquetes de pan de molde. Cada toque envía una petición al servicio del carrito, y la aplicación muestra un indicador de carga en la fila hasta que llega la respuesta, y después actualiza la cantidad y el total del carrito.

En una conexión de casa, el viaje de ida y vuelta tarda 150 milisegundos y nadie lo nota. En un teléfono en un pasillo del supermercado, tarda 1,5 segundos. La persona toca «+» dos veces rápido, ve que la cantidad se queda en 1, toca otra vez y termina con tres paquetes. Los indicadores de carga hacen que la aplicación se sienta lenta, la persona pierde la confianza en lo que significan los números y soporte recibe quejas por artículos «fantasma».

El servidor no es el problema. Acepta el 99,9 % de estas peticiones. La interfaz está haciendo que la persona espere para ver un resultado que era casi seguro desde el momento en que tocó.

## Contexto y fuerzas

- **La latencia es visible.** La investigación sobre tiempos de respuesta que se remonta a Robert Miller en 1968, resumida después por Jakob Nielsen, sugiere que alrededor de 0,1 segundos se percibe como instantáneo y que los retrasos de más de un segundo interrumpen el hilo de pensamiento de la persona usuaria.
- **La mayoría de las acciones tienen éxito.** Los «me gusta», añadir al carrito, cambiar un ajuste, reordenar una lista y enviar un mensaje de chat rara vez fallan cuando la entrada es válida.
- **El servidor es la autoridad.** Valida, aplica las reglas de negocio, asigna IDs y puede cambiar el resultado (redondear un precio, fusionar un duplicado).
- **Los fallos siguen ocurriendo.** Las redes se caen, las sesiones expiran, las existencias se agotan y otro dispositivo puede haber cambiado los mismos datos.
- **Las acciones sucesivas rápidas se solapan.** Una segunda petición puede empezar antes de que responda la primera, y las respuestas pueden llegar fuera de orden.
- **Algunas acciones son irreversibles o costosas.** Pagar, borrar una cuenta o enviar un formulario legal nunca debería aparecer como hecho antes de estarlo.

## Solución

Mantén dos tipos de estado en el cliente: el último estado que confirmó el servidor y una lista de acciones pendientes que todavía no se confirman. Lo que ve la persona usuaria es el estado confirmado con cada acción pendiente aplicada encima. Cuando la persona usuaria actúa, añade la acción a la lista de pendientes (la pantalla se actualiza de inmediato) y envía la petición. Cuando la petición tiene éxito, incorpora la respuesta del servidor al estado confirmado y quita la acción de la lista de pendientes. Cuando falla, quita la acción, lo que elimina automáticamente su efecto de la pantalla, y dile a la persona usuaria qué pasó.

Este enfoque de «rebase» es más robusto que mutar el estado visible y tratar de deshacerlo después, porque nunca hay que deshacer las acciones concurrentes en orden inverso. Así funcionan conceptualmente las capas optimistas de Apollo Client y el `useOptimistic` de React.

Los participantes son:

- **Estado confirmado.** Los datos autorizados por el servidor más recientes.
- **Acciones pendientes.** Descripciones de las intenciones de la persona usuaria, cada una con un ID generado en el cliente, que esperan confirmación.
- **Reductor.** Una función pura que aplica una acción al estado; se usa tanto para la vista optimista como, a menudo, para predecir el resultado del servidor.
- **Emisor de mutaciones.** Envía la petición, idealmente con una [Clave de idempotencia](../clave-de-idempotencia/) para que un reintento no pueda aplicar la acción dos veces.
- **Conciliador.** Ante una respuesta, actualiza el estado confirmado y quita la acción pendiente; ante un fallo, la quita e informa del error.
- **Retroalimentación.** Indicadores discretos de pendiente y mensajes de fallo claros, para que la persona usuaria nunca quede engañada por mucho tiempo.

## Estructura

```mermaid
sequenceDiagram
    participant U as User
    participant C as Client store
    participant S as Cart service
    U->>C: tap "+" on bread
    C->>C: add pending action, view = confirmed + pending
    C-->>U: quantity shows 2 immediately
    C->>S: POST /cart/lines (idempotency key)
    alt success
        S-->>C: 200 with updated cart
        C->>C: confirmed = server cart, drop pending action
        C-->>U: view matches server (often unchanged)
    else failure
        S-->>C: 409 out of stock
        C->>C: drop pending action
        C-->>U: quantity back to 1, message shown
    end
```

La persona usuaria ve el resultado del toque sin esperar. El viaje de ida y vuelta por la red sigue ocurriendo, pero fuera del camino crítico de la percepción. En el caso común, la respuesta del servidor coincide con la suposición y nada cambia de forma visible. En el raro caso de fallo, la vista se revierte y explica por qué.

## Ejemplo

Este almacén en TypeScript, neutral respecto al framework, implementa el enfoque de rebase para un carrito de la compra. Cualquier biblioteca de interfaz puede suscribirse a él.

```typescript
// optimistic-cart.ts
export interface CartLine { sku: string; name: string; quantity: number; unitPriceCents: number }
export interface Cart { lines: CartLine[]; version: number }

export type CartAction =
  | { type: "set-quantity"; sku: string; quantity: number }
  | { type: "remove"; sku: string };

interface Pending { id: string; action: CartAction }

export function applyAction(cart: Cart, action: CartAction): Cart {
  switch (action.type) {
    case "set-quantity":
      return {
        ...cart,
        lines: cart.lines.map((l) => (l.sku === action.sku ? { ...l, quantity: action.quantity } : l)),
      };
    case "remove":
      return { ...cart, lines: cart.lines.filter((l) => l.sku !== action.sku) };
  }
}

type Listener = (view: { cart: Cart; pendingSkus: Set<string>; error?: string }) => void;

export class OptimisticCartStore {
  private pending: Pending[] = [];
  private listeners = new Set<Listener>();
  private lastError?: string;

  constructor(
    private confirmed: Cart,
    private readonly send: (action: CartAction, idempotencyKey: string) => Promise<Cart>,
  ) {}

  get view(): Cart {
    return this.pending.reduce((cart, p) => applyAction(cart, p.action), this.confirmed);
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    this.emit();
    return () => this.listeners.delete(listener);
  }

  async dispatch(action: CartAction): Promise<void> {
    const entry: Pending = { id: crypto.randomUUID(), action };
    this.pending.push(entry);
    this.lastError = undefined;
    this.emit(); // the screen updates now

    try {
      const serverCart = await this.send(action, entry.id);
      // Ignore stale responses that arrive after a newer confirmed version.
      if (serverCart.version >= this.confirmed.version) this.confirmed = serverCart;
    } catch (error) {
      this.lastError = error instanceof Error ? error.message : "Could not update your cart.";
    } finally {
      this.pending = this.pending.filter((p) => p.id !== entry.id);
      this.emit(); // either confirmed or rolled back
    }
  }

  private emit(): void {
    const pendingSkus = new Set(this.pending.map((p) => p.action.sku));
    for (const listener of this.listeners) listener({ cart: this.view, pendingSkus, error: this.lastError });
  }
}
```

El uso conecta el almacén con la API del carrito y con un dibujador simple. La clave de idempotencia viaja con cada petición para que un reintento de red no pueda añadir el pan dos veces.

```typescript
// cart-page.ts
import { OptimisticCartStore, type Cart, type CartAction } from "./optimistic-cart.js";

class CartError extends Error {}

async function sendCartAction(action: CartAction, idempotencyKey: string): Promise<Cart> {
  const response = await fetch("/api/cart/actions", {
    method: "POST",
    headers: { "content-type": "application/json", "idempotency-key": idempotencyKey },
    body: JSON.stringify(action),
    signal: AbortSignal.timeout(10_000),
  });
  if (response.status === 409) {
    const body = (await response.json()) as { message: string };
    throw new CartError(body.message); // for example "Only 1 loaf of sourdough left"
  }
  if (!response.ok) throw new CartError("We could not update your cart. Please try again.");
  return (await response.json()) as Cart;
}

const initial = JSON.parse(document.getElementById("cart-state")!.textContent!) as Cart;
const store = new OptimisticCartStore(initial, sendCartAction);
const list = document.querySelector<HTMLUListElement>("#cart-lines")!;
const total = document.querySelector<HTMLElement>("#cart-total")!;
const alertBox = document.querySelector<HTMLElement>("#cart-alert")!;
const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

store.subscribe(({ cart, pendingSkus, error }) => {
  list.replaceChildren(
    ...cart.lines.map((line) => {
      const li = document.createElement("li");
      li.dataset.sku = line.sku;
      li.classList.toggle("is-pending", pendingSkus.has(line.sku)); // subtle visual hint
      li.innerHTML = `<span class="name"></span>
        <button type="button" data-delta="-1" aria-label="Remove one">-</button>
        <span class="qty"></span>
        <button type="button" data-delta="1" aria-label="Add one">+</button>`;
      li.querySelector(".name")!.textContent = line.name;
      li.querySelector(".qty")!.textContent = String(line.quantity);
      return li;
    }),
  );
  const cents = cart.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  total.textContent = money.format(cents / 100);
  alertBox.textContent = error ?? "";
});

list.addEventListener("click", (event) => {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>("button[data-delta]");
  const sku = button?.closest<HTMLLIElement>("li")?.dataset.sku;
  if (!button || !sku) return;
  const line = store.view.lines.find((l) => l.sku === sku);
  if (!line) return;
  const quantity = line.quantity + Number(button.dataset.delta);
  void store.dispatch(quantity <= 0 ? { type: "remove", sku } : { type: "set-quantity", sku, quantity });
});
```

Ahora dos toques seguidos producen dos acciones pendientes, y la cantidad pasa de 1 a 2 y a 3 de inmediato. Cada acción lleva una cantidad absoluta, no un incremento, así que aunque el servidor las procese fuera de orden, el estado final es predecible una vez que se comparan las versiones. Si la segunda acción falla porque se agotaron las existencias, solo se descarta esa acción, la vista muestra 2 y la alerta explica por qué.

## Cuándo usarlo

- Acciones que tienen éxito en la enorme mayoría de los casos: «me gusta», favoritos, cambios de cantidad en el carrito, interruptores, renombrar, reordenar, enviar un mensaje de chat.
- El resultado de la acción es predecible en el cliente, sin información que solo tiene el servidor.
- La latencia es notoria para tus personas usuarias, por ejemplo en redes móviles o con servidores lejanos.
- Una reversión es barata y comprensible: la persona usuaria puede ver qué se revirtió e intentarlo de nuevo.
- El endpoint del servidor es idempotente o acepta una clave de idempotencia, así que los reintentos son seguros.

## Cuándo no usarlo

- Pagos, pedidos, reservas con capacidad limitada, eliminación de cuentas o cualquier cosa con consecuencias legales o financieras. Muestra el progreso real y espera la confirmación.
- Acciones que fallan a menudo (validación estricta, mucha competencia por existencias escasas), donde las personas usuarias verían reversiones frecuentes.
- El servidor transforma de manera sustancial el resultado (precios, contenido generado, búsqueda), así que el cliente no puede adivinarlo bien.
- Los efectos secundarios ocurren de inmediato fuera de tu interfaz, como un correo enviado a otra persona; mostrar «enviado» antes de que se envíe engaña.
- Cuando una [Pantalla esqueleto](../pantalla-esqueleto/) o un indicador de progreso simple es honesto y suficientemente rápido. El optimismo añade coste de gestión de estado.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| La interfaz se siente instantánea sin importar la latencia de la red | Más estado en el cliente: acciones pendientes, conciliación, reversión |
| Las personas usuarias mantienen su ritmo y hacen menos toques duplicados | Las personas usuarias pueden ver brevemente un estado que nunca llega a ser cierto |
| Funciona bien con el agrupamiento y los reintentos en segundo plano | Los bugs de concurrencia (respuestas fuera de orden, acciones que se solapan) son sutiles |
| El servidor sigue siendo la autoridad; la suposición siempre se reemplaza | Requiere endpoints idempotentes para reintentar con seguridad |
| Se combina de forma natural con las colas sin conexión | Los mensajes de fallo deben diseñarse con cuidado o las personas usuarias no notan las reversiones |

La tensión central está entre la capacidad de respuesta y la honestidad. Cuanto más rápido reacciona la interfaz, más afirma cosas con las que el servidor todavía no ha estado de acuerdo. La interfaz optimista vale ese riesgo cuando el éxito es muchísimo más probable y una reversión es fácil de entender para la persona usuaria. Conforme sube el coste de una suposición equivocada, muévete hacia los patrones pesimistas que muestran el progreso y esperan.

## Notas de implementación

- **Guarda intenciones, no instantáneas.** Mantén las acciones en una lista de pendientes y deriva la vista, como en el ejemplo. Deshacer restaurando una instantánea guardada se rompe cuando dos acciones se solapan.
- **Usa valores absolutos donde puedas.** «Fija la cantidad en 3» es más seguro que «suma 1» cuando las peticiones se pueden duplicar o reordenar. Combínalo con una [Clave de idempotencia](../clave-de-idempotencia/) en el servidor.
- **Gestiona las respuestas obsoletas.** Compara versiones o marcas de tiempo para que una respuesta obsoleta no sobrescriba datos confirmados más nuevos. Este es el primo del lado del cliente del [Control de concurrencia optimista](../control-de-concurrencia-optimista/).
- **Asocia los IDs temporales.** Al crear registros, genera un ID en el cliente y reemplázalo con el ID del servidor al confirmarse, actualizando cualquier referencia.
- **Muestra el estado pendiente con discreción.** Una fila desvanecida o un ícono pequeño les dice a las personas usuarias atentas que hay un cambio en camino sin traer de vuelta el indicador de carga.
- **Decide sobre los reintentos.** Algunas acciones deberían reintentarse de forma automática con [Reintento](../reintento/) y espera creciente antes de revertir; otras deberían fallar rápido y dejar que la persona usuaria decida.
- **Conserva una base.** Construye el formulario o el enlace para que funcione sin la capa optimista, y después añade el optimismo como una [Mejora progresiva](../mejora-progresiva/).
- **Prueba los caminos de fallo.** Inyecta latencia y errores en las pruebas, incluidas las respuestas fuera de orden, y afirma que la vista converge al estado del servidor.

## Usos conocidos

- Apollo Client admite una opción `optimisticResponse` en las mutaciones que escribe un resultado temporal en su caché y después lo reemplaza con la respuesta real.
- React 19 ofrece el hook `useOptimistic`, que deriva un estado optimista a partir del estado actual y de las acciones pendientes.
- TanStack Query documenta las actualizaciones optimistas mediante `onMutate` con reversión en `onError`.
- Las aplicaciones de mensajería y de colaboración comúnmente muestran de inmediato un mensaje enviado con un indicador de pendiente, y lo marcan como fallido con una opción para reintentar si la entrega falla.

## Patrones relacionados

- [Pantalla esqueleto](../pantalla-esqueleto/): mejora la velocidad percibida mientras se espera; la interfaz optimista evita la espera mostrando el resultado esperado.
- [Control de concurrencia optimista](../control-de-concurrencia-optimista/): una técnica de la capa de datos que supone que no hay conflicto y lo verifica al confirmar; el mismo optimismo del lado del servidor.
- [Clave de idempotencia](../clave-de-idempotencia/): hace seguros los reintentos en segundo plano de las acciones optimistas.
- [Reintento](../reintento/): recupera los fallos transitorios antes de recurrir a una reversión.
- [Transacción compensatoria](../transacción-compensatoria/): el análogo de back end de revertir una acción que se presentó como hecha.
- [Mejora progresiva](../mejora-progresiva/): conserva una base funcional y no optimista debajo de la interfaz instantánea.
- [Flux](../flux/): su modelo de acciones y reductores encaja de forma natural con las actualizaciones optimistas.
- [Comando](../comando/): las acciones pendientes son comandos que se pueden volver a reproducir o descartar.

## Referencias y lecturas adicionales

- Documentación de Apollo GraphQL, «Optimistic mutation results». <https://www.apollographql.com/docs/react/performance/optimistic-ui>
- Documentación de React, «useOptimistic». <https://react.dev/reference/react/useOptimistic>
- Documentación de TanStack Query, «Optimistic Updates». <https://tanstack.com/query/latest/docs/framework/react/guides/optimistic-updates>
- Robert B. Miller, «Response time in man-computer conversational transactions», *Proceedings of the AFIPS Fall Joint Computer Conference*, 1968.
- Jakob Nielsen, *Usability Engineering*, Academic Press, 1993. Analiza los límites de tiempo de respuesta de 0,1, 1 y 10 segundos.
- Luke Wroblewski, «Mobile Design Details: Avoid The Spinner», LukeW Ideation + Design. <https://www.lukew.com/ff/entry.asp?1797>
- Wikipedia, «Optimistic replication». <https://en.wikipedia.org/wiki/Optimistic_replication>
