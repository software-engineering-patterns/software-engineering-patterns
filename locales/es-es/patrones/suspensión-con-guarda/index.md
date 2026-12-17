---
title: Suspensión con guarda
slug: suspensión-con-guarda
category: concurrency
kind: pattern
summary: Quien llama y necesita que se cumpla una precondición se suspende hasta que otra parte la vuelve verdadera, luego la revisa de nuevo y procede, en lugar de fallar o girar en un ciclo.
aliases:
  - Espera con guarda
  - Método con guarda
  - Guarded Suspension
  - Guarded Wait
  - Guarded Method
tags:
  - concurrency
  - state-dependence
  - condition-variable
  - synchronization
related:
  - desistimiento
  - objeto-monitor
  - productor-consumidor
  - futuro-y-promesa
  - tiempo-de-espera
  - consumidor-por-sondeo
  - vigilancia-de-estado
  - solicitud-respuesta-asíncrona
---
# Suspensión con guarda

## Resumen

La suspensión con guarda hace que un método espere su precondición. El método revisa una condición de guarda; si la guarda es falsa, quien llama se suspende (sin girar en un ciclo, sin fallar) hasta que alguna otra actividad cambia el estado y envía una notificación. Quien despierta revisa la guarda de nuevo y procede solo cuando se cumple. Es el patrón detrás de cada cola bloqueante, cada variable de condición y cada llamada de «esperar hasta que esté listo» que hayas usado.

## También conocido como

Espera con guarda (Guarded Wait), método con guarda (Guarded Method). *Concurrent Programming in Java* de Doug Lea lo trata bajo los métodos con guarda y las esperas con guarda. El mecanismo subyacente es una [variable de condición](https://en.wikipedia.org/wiki/Condition_variable), como la que proporciona un [monitor](https://en.wikipedia.org/wiki/Monitor_(synchronization)).

## Intención

Permitir que una operación que no puede proceder en el estado actual espere de forma eficiente hasta que el estado cambie, garantizando a la vez que proceda solo cuando su precondición de verdad se cumple en el momento en que actúa.

## Problema

Una página de checkout envía un pago con tarjeta. El proveedor de pagos confirma la mayoría de los pagos de forma asíncrona: tu servidor recibe un webhook de «authorized» o «declined» uno o dos segundos después de la solicitud de cobro. El equipo de producto quiere que la solicitud de checkout espere brevemente el estatus final, para que la mayoría de los clientes vean «Pago confirmado» en la siguiente pantalla en lugar de «Estamos procesando tu pago».

La primera implementación sondea: cada 200 milisegundos, lee el estatus de un mapa y devuelve si es final. Funciona, pero cada checkout en espera quema callbacks de temporizador y lecturas de la base de datos, la respuesta es hasta 200 milisegundos más lenta de lo necesario, y en un día ocupado miles de ciclos giran sobre datos que no cambian. Eso es [espera activa](https://en.wikipedia.org/wiki/Busy_waiting) con una pausa adentro.

La segunda implementación guarda un solo callback por pago y lo llama desde el webhook. Ahora dos pestañas del navegador que esperan el mismo pago se sobrescriben el callback entre sí, un webhook que llega antes de que la solicitud empiece a esperar se pierde, y nadie maneja el caso en que el webhook nunca llega.

Lo que quieres es una forma limpia de decir «suspéndeme hasta que el estatus de este pago sea final, o hasta que pasen 10 segundos», con un manejador de webhooks capaz de decir «algo cambió, quienes esperan deben revisar de nuevo».

## Contexto y fuerzas

- **La precondición depende de alguien más.** Otro hilo, solicitud o evento cambiará el estado en algún momento; quien espera no puede volverla verdadera por sí mismo.
- **Fallar de inmediato no ayuda.** Se espera que el estado cambie pronto, y quien llama necesita el resultado. (Si no lo necesita, consulta [Desistimiento](../desistimiento/).)
- **Girar en un ciclo desperdicia recursos** y agrega una latencia igual al intervalo de sondeo.
- **Despertar no es una garantía.** Una notificación significa «el estado cambió», no «tu condición ahora es verdadera». Otro que espera pudo haber consumido el cambio primero, y algunas plataformas producen [despertares espurios](https://en.wikipedia.org/wiki/Spurious_wakeup).
- **Esperar para siempre es un error.** Cada espera necesita un límite: un tiempo de espera, una señal de cancelación o ambos.
- **Revisar y actuar debe ser atómico.** Si pasa tiempo entre «la guarda es verdadera» y «actúo según ella», la guarda puede volver a ser falsa.

## Solución

Envuelve los métodos que dependen del estado en un ciclo de guarda atado a una condición que otros métodos señalan:

1. Adquiere acceso exclusivo al estado (un candado en código con hilos; en JavaScript, una sección de código síncrona).
2. **Mientras** la guarda sea falsa, suspéndete en la condición. La suspensión libera el candado para que otros puedan cambiar el estado.
3. Al despertar, reevalúa la guarda. Devuelve al ciclo si todavía es falsa.
4. Con la guarda verdadera y el acceso exclusivo todavía retenido, realiza la acción.
5. Cualquier método que cambie el estado de una forma que podría volver verdadera una guarda notifica a quienes esperan en la condición.

Los participantes son:

- **Objeto con guarda**: guarda el estado compartido y los métodos que esperan sobre él.
- **Guarda**: un predicado sobre el estado («el estatus del pago es final», «la cola no está vacía»).
- **Condición**: el conjunto de espera donde quienes llaman suspendidos se estacionan hasta que se les notifica.
- **Métodos que cambian el estado**: actualizan el estado y notifican a quienes esperan.

El detalle más importante de todos es la palabra *mientras* del paso 2. Usar *si* en su lugar (revisar una vez, esperar una vez, luego actuar) es el error clásico de la suspensión con guarda, porque quien despierta puede encontrar la guarda falsa de nuevo.

## Estructura

```mermaid
sequenceDiagram
    participant C as Checkout request
    participant B as Payment status board
    participant W as Webhook handler
    C->>B: waitForFinal(pay_123, 10 s)
    B->>B: guard: status final? no
    Note over C,B: caller suspended, no polling
    W->>B: update(pay_123, pending_3ds)
    B-->>C: notify
    C->>B: re-check guard: still not final
    Note over C,B: suspended again
    W->>B: update(pay_123, authorized)
    B-->>C: notify
    C->>B: re-check guard: final
    B-->>C: return authorized
```

La solicitud de checkout se suspende sin consumir nada más que memoria. El primer webhook cambia el estado pero no a un valor final, así que quien despierta revisa de nuevo y se suspende otra vez. El segundo webhook vuelve verdadera la guarda y quien llama procede. Si ningún webhook hubiera llegado en 10 segundos, la espera habría terminado con un tiempo de espera agotado.

## Ejemplo

Una pequeña clase de condición proporciona el ciclo de guarda. Su método `when` ejecuta la acción de forma síncrona en el mismo turno que la revisión final de la guarda, que es lo que hace atómicas la revisión y la acción en un bucle de eventos de un solo hilo.

```typescript
export class GuardTimeoutError extends Error {
  constructor(timeoutMs: number) {
    super(`guard not satisfied within ${timeoutMs} ms`);
    this.name = "GuardTimeoutError";
  }
}

export interface WaitOptions {
  timeoutMs: number;
  signal?: AbortSignal;
}

export class AsyncCondition {
  private readonly waiters = new Set<() => void>();

  /** Suspend until guard() is true, then run action() in the same synchronous step. */
  async when<T>(guard: () => boolean, action: () => T, options: WaitOptions): Promise<T> {
    const deadline = Date.now() + options.timeoutMs;
    while (!guard()) {
      options.signal?.throwIfAborted();
      const remaining = deadline - Date.now();
      if (remaining <= 0) throw new GuardTimeoutError(options.timeoutMs);
      await this.nextNotification(remaining, options.signal);
    }
    return action();
  }

  notifyAll(): void {
    const waking = [...this.waiters];
    this.waiters.clear();
    for (const wake of waking) wake();
  }

  private nextNotification(timeoutMs: number, signal?: AbortSignal): Promise<void> {
    return new Promise<void>((resolve) => {
      const wake = (): void => {
        clearTimeout(timer);
        signal?.removeEventListener("abort", wake);
        this.waiters.delete(wake);
        resolve();
      };
      const timer = setTimeout(wake, timeoutMs);
      signal?.addEventListener("abort", wake, { once: true });
      this.waiters.add(wake);
    });
  }
}
```

El tablero de estatus de pagos usa una condición para todos los pagos. Los webhooks actualizan el estado y notifican; las solicitudes de checkout esperan con un límite y una señal de aborto de la solicitud entrante, para que un cliente que cierra la pestaña detenga la espera.

```typescript
type PaymentStatus = "created" | "pending_3ds" | "authorized" | "declined" | "failed";
const FINAL: ReadonlySet<PaymentStatus> = new Set(["authorized", "declined", "failed"]);

export class PaymentStatusBoard {
  private readonly statuses = new Map<string, PaymentStatus>();
  private readonly changed = new AsyncCondition();

  update(paymentId: string, status: PaymentStatus): void {
    const previous = this.statuses.get(paymentId);
    if (previous && FINAL.has(previous)) return; // final states never regress
    this.statuses.set(paymentId, status);
    this.changed.notifyAll();
  }

  async waitForFinal(paymentId: string, options: WaitOptions): Promise<PaymentStatus> {
    return this.changed.when(
      () => FINAL.has(this.statuses.get(paymentId) ?? "created"),
      () => this.statuses.get(paymentId)!,
      options,
    );
  }
}

const board = new PaymentStatusBoard();

// Webhook handler: change state, notify.
export function onPaymentWebhook(event: { paymentId: string; status: PaymentStatus }): void {
  board.update(event.paymentId, event.status);
}

// Checkout handler: wait up to 10 s, then fall back to a "processing" page.
export async function confirmCheckout(paymentId: string, request: { signal: AbortSignal }) {
  try {
    const status = await board.waitForFinal(paymentId, { timeoutMs: 10_000, signal: request.signal });
    return status === "authorized"
      ? { page: "order-confirmed" }
      : { page: "payment-problem", status };
  } catch (error) {
    if (error instanceof GuardTimeoutError) return { page: "payment-processing" };
    throw error;
  }
}
```

Un webhook que llega antes de que la solicitud de checkout empiece a esperar no se pierde: la guarda lee primero el estado guardado y devuelve de inmediato. Dos pestañas que esperan el mismo pago despiertan ambas. Y ninguna solicitud espera más que su fecha límite.

## Cuándo usarlo

- Una operación necesita una precondición que otra actividad establecerá pronto: datos que llegan, un recurso que se libera, una máquina de estados que llega a un estado objetivo.
- Quien llama de verdad necesita proceder con el resultado en lugar de rendirse.
- Estás construyendo un sincronizador: una cola bloqueante, un cerrojo de cuenta, un recurso acotado, una compuerta de «esperar hasta que esté listo».
- Los cambios de estado ocurren en el mismo proceso, así que es posible una notificación directa.
- Puedes acotar cada espera con un tiempo de espera o una cancelación.

## Cuándo no usarlo

- Quien llama no necesita esperar porque el trabajo en curso cubre su necesidad. Usa el [Desistimiento](../desistimiento/).
- La condición es «este único resultado asíncrono está listo». Un [Futuro y promesa](../futuro-y-promesa/) es una especialización de una sola vez más simple de usar.
- El estado vive en otro proceso o servicio y no puede notificarte. Usa la [Vigilancia de estado](../vigilancia-de-estado/) si el almacén admite vigilancias, o un sondeo explícito con retroceso; a través de HTTP, consulta [Solicitud-respuesta asíncrona](../solicitud-respuesta-asíncrona/).
- Esperar retendría un recurso escaso, como una transacción de base de datos, un candado que otras partes necesitan o un hilo de un pool pequeño. Suspenderse ahí invita al interbloqueo o a la inanición del pool.
- La espera podría ser larga (minutos o más). Persiste el trabajo y reanúdalo desde un evento en lugar de mantener abierta una solicitud.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| No se gasta CPU mientras se espera, a diferencia del sondeo | Cada espera necesita un camino de tiempo de espera y de cancelación, o puede colgarse para siempre |
| Quien llama se reanuda de inmediato cuando el estado cambia | Las notificaciones perdidas u olvidadas causan cuelgues silenciosos |
| Encapsula la espera dentro del objeto, así que quienes llaman ven una llamada bloqueante simple | `notifyAll` despierta a cada quien espera, y la mayoría revisa de nuevo y vuelve a dormir |
| Es correcto con varios que esperan de forma concurrente cuando la guarda se revisa de nuevo | Es fácil escribirlo mal con `if` en lugar de `while` |
| Bloque de construcción para colas, cerrojos de cuenta y semáforos | Quienes esperan retienen memoria y, en código con hilos, hilos |

La tensión central está entre esperar de forma eficiente y esperar de forma segura. La suspensión es eficiente solo si las notificaciones son confiables, y es segura solo si cada quien espera revisa de nuevo su guarda, respeta una fecha límite y actúa de forma atómica con la revisión final. La notificación amplia que usa el ejemplo (despertar a todos, que cada uno revise de nuevo) es un desperdicio cuando muchos que esperan vigilan estado no relacionado, pero es difícil equivocarse con ella. Las notificaciones dirigidas (una condición por clave, o `notify` en lugar de `notifyAll`) son más baratas e introducen el riesgo de despertar al que espera equivocado o a ninguno. Empieza amplio, mide y estrecha solo cuando aparezca el costo de despertar.

## Notas de implementación

- **Siempre usa un ciclo.** Revisa la guarda en un ciclo `while`, nunca en un `if`. `Object.wait` de Java y las variables de condición de POSIX permiten explícitamente los despertares espurios.
- **Actúa de forma atómica con la revisión final.** En código con hilos, actúa mientras todavía tienes el candado. En un bucle de eventos, no hagas `await` entre la revisión final de la guarda y la acción; por eso el `when` del ejemplo recibe la acción como un callback. Resolver una promesa y actuar en la continuación de quien llama deja un hueco en el que otro que despierta puede actuar sobre el mismo estado.
- **Notifica después de cada cambio relevante.** Cualquier método que podría volver verdadera alguna guarda debe notificar. Una notificación olvidada es la causa más común de los cuelgues.
- **Prefiere `notifyAll` a menos que puedas demostrar lo contrario.** Un solo `notify` es seguro solo cuando todos los que esperan esperan la misma condición y cualquiera de ellos puede avanzar.
- **Condiciones separadas para guardas separadas.** `Lock.newCondition()` de Java y `threading.Condition` de Python te permiten mantener separados a quienes esperan «no lleno» y «no vacío», que es como las colas acotadas evitan despertar a los productores por eventos de los consumidores.
- **Acota el número de quienes esperan** si muchas personas que llaman pueden esperar sobre el mismo objeto; cada una cuesta memoria y, en entornos de ejecución con hilos, un hilo.
- **Prueba con un reloj falso** los tiempos de espera, y con notificaciones intercaladas a propósito la lógica de revisar de nuevo.

## Usos conocidos

- `Object.wait` y `notifyAll` de Java, `Condition.await` y cada implementación de `BlockingQueue`.
- `threading.Condition.wait_for(predicate, timeout)` de Python, que integra el ciclo de guarda en la biblioteca.
- `pthread_cond_wait` de POSIX, cuya documentación exige que quienes llaman revisen de nuevo el predicado al despertar.
- `Monitor.Wait` y `Monitor.PulseAll` de .NET.
- `sync.Cond` de Go, cuya documentación muestra la espera dentro de un ciclo.

## Patrones relacionados

- [Desistimiento](../desistimiento/): la misma guarda, la reacción opuesta: devolver de inmediato en lugar de esperar.
- [Objeto monitor](../objeto-monitor/): aporta el candado y las variables de condición que usan los métodos con guarda.
- [Productor-consumidor](../productor-consumidor/): un búfer acotado son dos suspensiones con guarda, «no lleno» para los productores y «no vacío» para los consumidores.
- [Futuro y promesa](../futuro-y-promesa/): una suspensión con guarda de una sola vez sobre «el resultado está disponible».
- [Tiempo de espera](../tiempo-de-espera/): cada suspensión necesita uno.
- [Consumidor por sondeo](../consumidor-por-sondeo/): la alternativa de sondeo, apropiada cuando la fuente no puede notificarte.
- [Vigilancia de estado](../vigilancia-de-estado/): el análogo distribuido, donde un almacén notifica a los clientes los cambios de las claves.
- [Solicitud-respuesta asíncrona](../solicitud-respuesta-asíncrona/): qué hacer cuando la espera es demasiado larga para una sola solicitud.

## Referencias y lecturas adicionales

- Doug Lea, *Concurrent Programming in Java: Design Principles and Patterns*, 2.ª edición, Addison-Wesley, 1999, capítulo 3, «State Dependence».
- Mark Grand, *Patterns in Java, Volume 1: A Catalog of Reusable Design Patterns Illustrated with UML*, Wiley, 1998. Cataloga Guarded Suspension entre sus patrones de concurrencia.
- C. A. R. Hoare, «Monitors: An Operating System Structuring Concept», *Communications of the ACM* 17(10), 1974. <https://doi.org/10.1145/355620.361161>
- Brian Goetz, Tim Peierls, Joshua Bloch, Joseph Bowbeer, David Holmes y Doug Lea, *Java Concurrency in Practice*, Addison-Wesley, 2006, capítulo 14, «Building Custom Synchronizers». <https://jcip.net/>
- Documentación de Python, «threading: Thread-based parallelism», sección sobre los objetos Condition. <https://docs.python.org/3/library/threading.html>
- Documentación de la biblioteca estándar de Go, paquete `sync` (`Cond`). <https://pkg.go.dev/sync>
- Wikipedia, «Guarded suspension». <https://en.wikipedia.org/wiki/Guarded_suspension>
