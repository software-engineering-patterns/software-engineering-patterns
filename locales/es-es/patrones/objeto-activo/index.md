---
title: Objeto activo
slug: objeto-activo
category: concurrency
kind: pattern
summary: Dale a un objeto su propio hilo de control y una cola de solicitudes, para que quienes llaman invoquen sus métodos de forma asíncrona y reciban un futuro mientras el objeto los ejecuta uno a la vez.
aliases:
  - Objeto concurrente
  - Active Object
  - Concurrent Object
tags:
  - concurrency
  - asynchronous
  - posa2
  - futures
related:
  - objeto-monitor
  - futuro-y-promesa
  - modelo-de-actores
  - comando
  - proxy
  - productor-consumidor
  - mitad-síncrono-mitad-asíncrono
  - pool-de-hilos
---
# Objeto activo

## Resumen

Un objeto activo separa llamar a un método de ejecutarlo. Un proxy convierte cada llamada en un objeto de solicitud, lo pone en una cola y de inmediato le entrega a quien llama un futuro. Un planificador que se ejecuta en el propio hilo de control del objeto toma las solicitudes de la cola y las ejecuta una a la vez contra la implementación real, así que la implementación nunca necesita un candado.

## También conocido como

Objeto concurrente (Concurrent Object), el alias que lista POSA2. Muchas bibliotecas de actores también describen sus actores como objetos activos.

## Intención

Desacoplar la invocación de un método de su ejecución, para que los clientes puedan llamar a un objeto de forma concurrente sin bloquearse, mientras el objeto procesa esas llamadas de forma secuencial en su propio hilo y puede decidir el orden en que las ejecuta.

## Problema

Imagina el servicio de inventario de una tienda en línea. El checkout, el mostrador de devoluciones, la app de escaneo del almacén y un proceso nocturno de reabastecimiento cambian todos los niveles de existencias de los mismos SKUs. Cada operación lee la cantidad actual, revisa una regla («nunca vender por debajo de cero», «reservar cinco unidades para los pedidos del marketplace»), escribe la nueva cantidad en la base de datos y publica un evento.

En un entorno de ejecución multihilo, dos checkouts pueden leer «quedan 3 unidades» en el mismo momento y vender 2 cada uno. En Node.js podrías pensar que el hilo único te protege, pero no: cada operación espera la escritura en la base de datos, y mientras espera, otra operación se ejecuta y lee la cantidad antigua. De cualquier forma tienes una [condición de carrera](https://en.wikipedia.org/wiki/Race_condition).

La corrección obvia es un candado alrededor de cada método. Eso funciona hasta que los métodos se ponen interesantes. Una reserva de un artículo agotado debería esperar al proceso de reabastecimiento en lugar de fallar. Quienes llaman en el camino de la solicitud no deberían bloquearse mientras la base de datos está lenta. Y cada método nuevo es un lugar más donde alguien puede olvidar tomar el candado, o tomar dos candados en el orden equivocado.

Lo que quieres es que el inventario se comporte como un solo empleado detrás de un mostrador: todos dejan una papeleta de solicitud y reciben una entrada de reclamo, y el empleado va resolviendo las papeletas en el orden que él elija.

## Contexto y fuerzas

- **Quienes llaman no deberían bloquearse.** Los manejadores de solicitudes quieren lanzar el trabajo y seguir con otras cosas, recogiendo el resultado después.
- **El estado debería mantenerse simple.** El código dueño de los niveles de existencias es más fácil de escribir y probar si puede suponer que nada más toca el estado mientras se ejecuta.
- **Algunas llamadas deben esperar una condición.** Una reserva puede necesitar esperar hasta que lleguen existencias, y esa espera no debería detener las llamadas no relacionadas.
- **El orden importa, pero no siempre es primero en llegar, primero en ser atendido.** Los reabastecimientos deberían adelantarse a las reservas que los están esperando.
- **La concurrencia tiene un coste extra.** Una cola, un planificador y un cambio de contexto por llamada cuestan más que una llamada directa a un método.

## Solución

Divide el objeto en una cara pública que ven quienes llaman y un motor privado que hace el trabajo, unidos por una cola.

Los participantes son:

- **Proxy**: expone los mismos métodos que el objeto real. Cada método empaqueta sus argumentos en una solicitud de método, la encola y devuelve un [futuro](https://en.wikipedia.org/wiki/Futures_and_promises) (una `Promise` en TypeScript). Es un [Proxy](../proxy/) en el sentido clásico.
- **Solicitud de método**: un objeto [Comando](../comando/) que guarda los argumentos de la llamada, una guarda que dice si la llamada ya puede ejecutarse y el código que la ejecuta.
- **Lista de activación**: la cola de solicitudes de método pendientes.
- **Planificador**: se ejecuta en el hilo de control del objeto activo. Repetidamente elige de la lista de activación una solicitud ejecutable (una cuya guarda sea verdadera) y la ejecuta.
- **Sirviente**: la implementación real. Solo el planificador lo llama, una solicitud a la vez, así que guarda estado simple sin sincronización.
- **Futuro**: el asa de quien llama sobre el resultado o el error final.

La guarda es lo que hace de esto más que una cola frente a una clase. Una solicitud de método cuya precondición es falsa se queda en la lista mientras se ejecutan las solicitudes posteriores, y el planificador la revisa de nuevo después de cada cambio de estado.

## Estructura

```mermaid
sequenceDiagram
    participant C as Client
    participant P as Proxy
    participant A as Activation list
    participant S as Scheduler
    participant V as Servant
    C->>P: reserve(order, sku, qty)
    P->>A: enqueue(MethodRequest)
    P-->>C: Promise
    S->>A: take next runnable request
    A-->>S: MethodRequest (guard true)
    S->>V: reserve(order, sku, qty)
    V-->>S: reservation id
    S-->>C: resolve Promise
```

La llamada del cliente retorna en cuanto el proxy encola la solicitud. De ahí en adelante el cliente solo tiene un futuro. El planificador, que es dueño del sirviente, saca de la cola las solicitudes cuyas guardas pasan, las ejecuta en turno y resuelve cada futuro. Las solicitudes cuyas guardas fallan se quedan en la cola hasta que una solicitud posterior cambie el estado del sirviente.

## Ejemplo

Este ejemplo serializa las operaciones de inventario en un bucle de planificador asíncrono. Los métodos del sirviente esperan escrituras en la base de datos, y el planificador espera a que termine cada una antes de empezar la siguiente, así que nunca se intercalan dos operaciones. Las reservas pueden, de forma opcional, esperar a que lleguen existencias.

```typescript
interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (reason: unknown) => void;
}

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

interface Runnable {
  readonly name: string;
  canRun(): boolean;
  run(): Promise<void>;
  fail(reason: unknown): void;
}

class MethodRequest<T> implements Runnable {
  private readonly result = deferred<T>();

  constructor(
    readonly name: string,
    private readonly body: () => Promise<T>,
    private readonly guard: () => boolean = () => true,
  ) {}

  get promise(): Promise<T> {
    return this.result.promise;
  }

  canRun(): boolean {
    return this.guard();
  }

  async run(): Promise<void> {
    try {
      this.result.resolve(await this.body());
    } catch (error) {
      this.result.reject(error);
    }
  }

  fail(reason: unknown): void {
    this.result.reject(reason);
  }
}

export class QueueFullError extends Error {}

class Scheduler {
  private readonly activationList: Runnable[] = [];
  private wake: (() => void) | undefined;
  private stopped = false;
  private readonly loop: Promise<void>;

  constructor(private readonly capacity: number) {
    this.loop = this.dispatch();
  }

  submit<T>(request: MethodRequest<T>): Promise<T> {
    if (this.stopped) return Promise.reject(new Error("scheduler stopped"));
    if (this.activationList.length >= this.capacity) {
      return Promise.reject(new QueueFullError(`${request.name}: activation list full`));
    }
    this.activationList.push(request);
    this.nudge();
    return request.promise;
  }

  // Re-check guards, for example after a deadline passes.
  nudge(): void {
    this.wake?.();
    this.wake = undefined;
  }

  async stop(): Promise<void> {
    this.stopped = true;
    this.nudge();
    await this.loop;
    for (const pending of this.activationList.splice(0)) {
      pending.fail(new Error("scheduler stopped"));
    }
  }

  private async dispatch(): Promise<void> {
    while (!this.stopped) {
      const index = this.activationList.findIndex((r) => r.canRun());
      if (index >= 0) {
        const [next] = this.activationList.splice(index, 1);
        await next!.run(); // one request at a time, even across awaits
        continue;
      }
      await new Promise<void>((resolve) => (this.wake = resolve));
    }
  }
}

interface StockStore {
  saveLevel(sku: string, quantity: number): Promise<void>;
  saveReservation(orderId: string, sku: string, quantity: number): Promise<string>;
}

export class InsufficientStockError extends Error {}

// The servant: plain state, no locks.
class InventoryServant {
  private readonly levels = new Map<string, number>();

  constructor(private readonly store: StockStore) {}

  available(sku: string): number {
    return this.levels.get(sku) ?? 0;
  }

  async restock(sku: string, quantity: number): Promise<number> {
    const next = this.available(sku) + quantity;
    await this.store.saveLevel(sku, next);
    this.levels.set(sku, next);
    return next;
  }

  async reserve(orderId: string, sku: string, quantity: number): Promise<string> {
    const current = this.available(sku);
    if (current < quantity) {
      throw new InsufficientStockError(`${sku}: wanted ${quantity}, have ${current}`);
    }
    await this.store.saveLevel(sku, current - quantity);
    this.levels.set(sku, current - quantity);
    return this.store.saveReservation(orderId, sku, quantity);
  }
}

// The proxy: the only thing callers see.
export class Inventory {
  constructor(
    private readonly servant: InventoryServant,
    private readonly scheduler: Scheduler,
  ) {}

  restock(sku: string, quantity: number): Promise<number> {
    return this.scheduler.submit(
      new MethodRequest("restock", () => this.servant.restock(sku, quantity)),
    );
  }

  reserve(orderId: string, sku: string, quantity: number, waitMs = 0): Promise<string> {
    const deadline = Date.now() + waitMs;
    if (waitMs > 0) setTimeout(() => this.scheduler.nudge(), waitMs);
    return this.scheduler.submit(
      new MethodRequest(
        "reserve",
        () => this.servant.reserve(orderId, sku, quantity),
        // Run when stock is there, or when it is time to give up and fail.
        () => this.servant.available(sku) >= quantity || Date.now() >= deadline,
      ),
    );
  }

  available(sku: string): Promise<number> {
    return this.scheduler.submit(
      new MethodRequest("available", async () => this.servant.available(sku)),
    );
  }

  shutdown(): Promise<void> {
    return this.scheduler.stop();
  }
}

export function createInventory(store: StockStore): Inventory {
  return new Inventory(new InventoryServant(store), new Scheduler(10_000));
}
```

Aquí está en uso. Dos checkouts compiten por las últimas unidades, y un pedido pendiente espera el reabastecimiento que llega un momento después.

```typescript
const store: StockStore = {
  async saveLevel() {
    await new Promise((r) => setTimeout(r, 20)); // simulated database latency
  },
  async saveReservation(orderId) {
    return `res-${orderId}`;
  },
};

const inventory = createInventory(store);
await inventory.restock("SKU-BLUE-MUG", 3);

const results = await Promise.allSettled([
  inventory.reserve("A-100", "SKU-BLUE-MUG", 2),
  inventory.reserve("A-101", "SKU-BLUE-MUG", 2),          // fails: only 1 left
  inventory.reserve("A-102", "SKU-BLUE-MUG", 4, 5_000),   // waits for stock
  (async () => {
    await new Promise((r) => setTimeout(r, 100));
    return inventory.restock("SKU-BLUE-MUG", 10);
  })(),
]);

console.log(results.map((r) => r.status)); // fulfilled, rejected, fulfilled, fulfilled
console.log(await inventory.available("SKU-BLUE-MUG")); // 7
await inventory.shutdown();
```

El sirviente espera una escritura de 20 ms a la mitad de `reserve`, que es justo donde una clase asíncrona ingenua dejaría que una segunda reserva lea existencias desactualizadas. Aquí no puede, porque el planificador no empieza la siguiente solicitud hasta que la actual se resuelve. El pedido pendiente (`A-102`) se queda en la lista de activación mientras se ejecuta otro trabajo, y la llegada del reabastecimiento hace verdadera su guarda.

## Cuándo usarlo

- Muchos de quienes llaman invocan operaciones sobre un componente con estado, y quieres que el código del componente se escriba como si fuera de un solo hilo.
- Quienes llaman deberían recibir un futuro en lugar de bloquearse, por ejemplo, un hilo de UI que debe mantenerse con capacidad de respuesta o un manejador de solicitudes con su propio tiempo de espera.
- Algunas operaciones tienen precondiciones que pueden volverse verdaderas después, y quieres que esperen sin bloquear otras operaciones.
- Quieres controlar el orden de ejecución con una política (prioridad, equidad, plazo) en lugar de con quien tomó primero el candado.
- El objeto envuelve un recurso que solo debe tocarse desde un hilo, como un toolkit de UI, un dispositivo de hardware o una biblioteca cliente que no es segura para hilos.

## Cuándo no usarlo

- Las operaciones son cortas y la contención es baja. Un [Objeto monitor](../objeto-monitor/) o un candado simple cuestan mucho menos que una cola y un cambio de contexto por llamada.
- Quienes llaman necesitan el resultado de inmediato y igualmente esperarían el futuro en la siguiente línea; agregaste latencia y no ganaste nada.
- El trabajo está limitado por CPU y es paralelizable. Un objeto activo ejecuta una solicitud a la vez; usa un [Pool de hilos](../pool-de-hilos/) o la [Bifurcación-unión](../bifurcación-unión/) en su lugar.
- Necesitas muchos componentes independientes que serialicen cada uno su propio estado y se envíen mensajes entre sí. Eso es el [Modelo de actores](../modelo-de-actores/), con su supervisión y su direccionamiento, en lugar de un objeto activo construido a mano.
- El estado vive en una base de datos que ya proporciona transacciones o el [Control de concurrencia optimista](../control-de-concurrencia-optimista/); serializar en memoria duplica ese trabajo y se rompe en cuanto ejecutas dos instancias.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| El código del sirviente no necesita candados y es fácil de razonar | Cada llamada paga la asignación, el encolado y un salto de hilo o de tarea |
| Quienes llaman nunca se bloquean en el sirviente | Los resultados llegan después; quienes llaman deben gestionar futuros y errores de forma asíncrona |
| Las guardas permiten que las llamadas esperen precondiciones sin bloquear a otras | Una guarda que nunca se vuelve verdadera deja una solicitud encolada para siempre a menos que agregues plazos |
| El planificador puede aplicar políticas de orden | Un solo planificador es un techo de rendimiento y un punto único de contención |
| Es fácil probar el sirviente por sí solo, de forma síncrona | Depurar es más difícil: las trazas de pila se detienen en la cola |

La tensión central está entre la simplicidad dentro del objeto y el coste en sus bordes. Mover toda la sincronización a una sola cola hace al sirviente trivialmente correcto, pero cada quien llama ahora lidia con la asincronía, y la cola se vuelve el cuello de botella. Usa un objeto activo cuando la corrección de una lógica complicada y con estado valga más que la latencia de cada llamada, y acota la lista de activación para que una avalancha de llamadas se rechace en lugar de encolarse sin límite.

## Notas de implementación

- **Acota la lista de activación.** Una cola sin límite esconde la sobrecarga hasta que se acaba la memoria. Rechaza con un error claro, como hace `QueueFullError`, y deja que quienes llaman apliquen el [Descarte de carga](../descarte-de-carga/) o retrocedan.
- **Dales plazos a las guardas.** Una solicitud con guarda sin tiempo de espera es una fuga esperando a pasar. El ejemplo despierta al planificador cuando pasa un plazo para que la solicitud pueda ejecutarse y fallar de forma limpia.
- **Buscar solicitudes ejecutables es O(n).** Eso está bien para cientos de solicitudes encoladas. Para más, mantén colas separadas por condición de guarda y vuelve a revisar solo aquellas que un cambio de estado podría afectar.
- **Hilos reales.** En Java o C++, el planificador se ejecuta en un hilo dedicado y la lista de activación es una cola segura para hilos. En JavaScript puedes poner el sirviente en un worker (`worker_threads` o un Web Worker) y usar `postMessage` como la lista de activación, lo que agrega paralelismo real con quien llama al coste de copiar los argumentos.
- **No vuelvas a llamar al proxy desde el sirviente para esperarlo.** El planificador está ocupado ejecutando la solicitud actual, así que la solicitud anidada nunca puede empezar: un interbloqueo consigo mismo.
- **Prueba el sirviente directamente.** Es una clase simple; prueba unitariamente sus reglas de forma síncrona y conserva unas cuantas pruebas de integración para el orden y el comportamiento de las guardas.

## Usos conocidos

- Lavender y Schmidt describen el patrón a partir de su uso en pasarelas de comunicación y en el framework de C++ ACE (ADAPTIVE Communication Environment), que incluye `ACE_Task` y `ACE_Activation_Queue` para construir objetos activos.
- `Looper` y `Handler` de Android convierten un hilo en un objeto activo: otros hilos publican mensajes en el handler, y el looper los ejecuta en su propio hilo.
- Los toolkits de UI como Swing (`SwingUtilities.invokeLater`) y WPF (`Dispatcher.InvokeAsync`) hacen del hilo de UI un objeto activo dueño de todo el estado de los widgets.
- Los entornos de ejecución de actores como Akka y Microsoft Orleans generalizan la idea: cada actor es un objeto activo con un buzón y un solo hilo lógico.

## Patrones relacionados

- [Objeto monitor](../objeto-monitor/): la alternativa síncrona. Quienes llaman ejecutan el método en su propio hilo bajo un candado en lugar de entregárselo al hilo del objeto.
- [Futuro y promesa](../futuro-y-promesa/): el asa del resultado que devuelve cada método de un objeto activo.
- [Comando](../comando/): la solicitud de método es un objeto comando con una guarda.
- [Proxy](../proxy/): la mitad del patrón de cara al cliente.
- [Modelo de actores](../modelo-de-actores/): muchos objetos activos que se comunican solo mediante mensajes, con direccionamiento y supervisión.
- [Productor-consumidor](../productor-consumidor/): la lista de activación es una cola productor-consumidor con un solo consumidor.
- [Mitad síncrono, mitad asíncrono](../mitad-síncrono-mitad-asíncrono/): a menudo usa objetos activos como la capa de encolado entre las mitades asíncrona y síncrona.
- [Pool de hilos](../pool-de-hilos/): a lo que recurres cuando las solicitudes son independientes y quieres paralelismo en lugar de serialización.

## Referencias y lecturas adicionales

- Douglas C. Schmidt, Michael Stal, Hans Rohnert y Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000. <https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/> El capítulo 5 cubre Active Object.
- R. Greg Lavender y Douglas C. Schmidt, «Active Object: An Object Behavioral Pattern for Concurrent Programming», en *Pattern Languages of Program Design 2*, editado por John Vlissides, James Coplien y Norman Kerth, Addison-Wesley, 1996. <https://www.dre.vanderbilt.edu/~schmidt/PDF/Act-Obj.pdf>
- Doug Lea, *Concurrent Programming in Java: Design Principles and Patterns*, 2.ª edición, Addison-Wesley, 1999.
- Brian Goetz, Tim Peierls, Joshua Bloch, Joseph Bowbeer, David Holmes y Doug Lea, *Java Concurrency in Practice*, Addison-Wesley, 2006. <https://jcip.net/>
- Android Developers, referencia de la API de «Looper». <https://developer.android.com/reference/android/os/Looper>
- Documentación de Node.js, «Worker threads». <https://nodejs.org/api/worker_threads.html>
- Wikipedia, «Active object». <https://en.wikipedia.org/wiki/Active_object>
