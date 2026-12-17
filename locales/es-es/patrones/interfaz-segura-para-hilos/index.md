---
title: Interfaz segura para hilos
slug: interfaz-segura-para-hilos
category: concurrency
kind: pattern
summary: Adquiere los cerrojos solo en los puntos de entrada públicos de un componente y haz el trabajo real en métodos privados que suponen que el cerrojo ya se tiene, para que las llamadas internas nunca bloqueen dos veces.
aliases:
  - Thread-Safe Interface
tags:
  - posa2
  - locking
  - synchronization
  - deadlock
related:
  - bloqueo-con-alcance
  - bloqueo-con-estrategia
  - objeto-monitor
  - objeto-activo
  - cerrojo-de-lectura-escritura
  - ocultamiento-de-información
---
# Interfaz segura para hilos

## Resumen

La interfaz segura para hilos divide un componente concurrente en dos capas. Los métodos públicos forman la interfaz: cada uno adquiere una vez el cerrojo del componente, llama a la implementación y libera el cerrojo. Los métodos privados forman la implementación: suponen que el cerrojo se tiene, nunca lo adquieren y se llaman entre sí con libertad. La división evita que un componente se interbloquee con su propio cerrojo y evita que pague por bloquear una y otra vez en las llamadas que se hace a sí mismo.

## Intención

Minimizar el coste del bloqueo y asegurar que las llamadas a métodos dentro del componente no provoquen un «interbloqueo consigo mismo» al intentar volver a adquirir un cerrojo que el componente ya tiene.

## Problema

Un servicio de preparación de pedidos mantiene en memoria un libro de reservas de existencias frente a una base de datos de existencias más lenta. El libro tiene unos cuantos métodos: `available(sku)`, `reserve(orderId, lines)` y `release(orderId)`, cada uno protegido por un mutex asíncrono porque cada uno espera a la base de datos a la mitad de leer y actualizar el estado compartido. El equipo usa el [Bloqueo con alcance](../bloqueo-con-alcance/), así que cada método empieza con `using guard = await this.mutex.lock()`, y el libro ha sido correcto durante meses.

Luego los clientes obtienen la capacidad de editar un pedido antes de que se envíe. La implementación natural reutiliza lo que hay:

```typescript
async replace(orderId: string, lines: OrderLine[]): Promise<void> {
  using guard = await this.mutex.lock();
  await this.release(orderId);       // tries to lock the same mutex: waits forever
  await this.reserve(orderId, lines);
}
```

La primera edición se cuelga, y también cada llamada posterior al libro, porque `release` espera un cerrojo que tiene quien lo llamó. Esto es un [interbloqueo consigo mismo](https://en.wikipedia.org/wiki/Deadlock_(computer_science)). Quitar el cerrojo de `replace` hace que el cuelgue desaparezca y rompe en silencio la atomicidad: entre `release` y `reserve`, otro pedido puede tomar las existencias que el cliente acaba de devolver, y la edición falla con los artículos originales del cliente ya perdidos.

El problema de fondo es que cada método mezcla dos responsabilidades: la *sincronización* (obtener acceso exclusivo) y la *funcionalidad* (hacer el trabajo). Mientras cada método haga ambas, los métodos no se pueden componer.

## Contexto y fuerzas

- **Los componentes se llaman a sí mismos.** Las operaciones más grandes se construyen de forma natural a partir de otras más pequeñas, y las más pequeñas ya son métodos.
- **La mayoría de los cerrojos no son reentrantes.** Muchos mutex, y casi todos los asíncronos, se interbloquean o fallan cuando quien los tiene los adquiere de nuevo.
- **Los cerrojos reentrantes esconden problemas.** Un [mutex reentrante](https://en.wikipedia.org/wiki/Reentrant_mutex) evita el cuelgue pero cuesta más por adquisición, y permite que un método se ejecute mientras quien lo llamó tiene los invariantes del objeto a medio actualizar.
- **El código asíncrono no tiene identidad de hilo.** Un cerrojo en JavaScript no puede saber con facilidad si la tarea que lo pide es la misma que ya lo tiene.
- **Bloquear cuesta algo.** Cada adquisición lleva tiempo aunque no haya contención, y retener y liberar repetidamente dentro de una operación abre ventanas para otras tareas.
- **Quienes llaman desde fuera del componente no deberían necesitar saber del cerrojo.** La seguridad para hilos es trabajo del componente.

## Solución

Separa la interfaz de la implementación a lo largo de la frontera de sincronización:

- **Los métodos de interfaz** son públicos. Cada uno adquiere el cerrojo del componente exactamente una vez, idealmente con un guardián con alcance, delega a uno o más métodos de implementación y libera el cerrojo al salir. Los métodos de interfaz nunca llaman a otros métodos de interfaz del mismo componente.
- **Los métodos de implementación** son privados. Confían en que quien llama tiene el cerrojo. Nunca lo adquieren ni lo liberan, y solo llaman a otros métodos de implementación.

Una convención de nombres hace visible la regla en cada punto de llamada. Esta página usa el sufijo `Locked`, que, como en el kernel de Linux, significa «quien llama debe tener el cerrojo», no «este método bloquea». Con la división en su lugar, `replace` se vuelve un método de interfaz que toma el cerrojo una vez y compone `releaseLocked` y `reserveLocked`, así que toda la edición es atómica y nada bloquea dos veces.

Los participantes son:

- **Componente seguro para hilos**: el objeto cuyo estado se comparte entre tareas o hilos concurrentes.
- **Cerrojo**: el mecanismo de sincronización del componente, fijo o aportado mediante el [Bloqueo con estrategia](../bloqueo-con-estrategia/).
- **Métodos de interfaz**: los puntos de entrada públicos que bloquean.
- **Métodos de implementación**: los trabajadores privados que no bloquean y suponen que el cerrojo se tiene.

## Estructura

```mermaid
flowchart LR
    Client1[Client task] --> A[available]
    Client2[Client task] --> R[reserve]
    Client3[Client task] --> X[replace]
    subgraph Interface["Public interface: lock once"]
        A
        R
        X
        L[release]
    end
    subgraph Impl["Private implementation: lock already held"]
        AL[availableLocked]
        RL[reserveLocked]
        LL[releaseLocked]
    end
    A --> AL
    R --> RL
    RL --> AL
    L --> LL
    X --> LL
    X --> RL
```

Las flechas desde los clientes solo entran a la capa pública. Las flechas desde la capa pública solo bajan, nunca van de lado a otro método público. Dentro de la capa de implementación, los métodos se llaman entre sí con libertad porque el cerrojo ya se tiene. Si alguna vez dibujas una flecha de la capa de abajo de vuelta a la de arriba, reintrodujiste el interbloqueo consigo mismo.

## Ejemplo

El ejemplo incluye un pequeño mutex asíncrono para que sea independiente. Su método `lock` devuelve un guardián `Disposable` para usarse con `using`.

```typescript
class AsyncMutex {
  private locked = false;
  private readonly waiters: Array<() => void> = [];

  async lock(): Promise<Disposable> {
    if (this.locked) await new Promise<void>((grant) => this.waiters.push(grant));
    else this.locked = true;
    let held = true;
    return {
      [Symbol.dispose]: () => {
        if (!held) return;
        held = false;
        const next = this.waiters.shift();
        if (next) next();
        else this.locked = false;
      },
    };
  }
}

export interface OrderLine {
  sku: string;
  quantity: number;
}

export interface StockLevels {
  onHand(sku: string): Promise<number>; // slow: backed by the stock database
}

export class InsufficientStockError extends Error {
  constructor(readonly sku: string, readonly requested: number, readonly available: number) {
    super(`${sku}: requested ${requested}, available ${available}`);
    this.name = "InsufficientStockError";
  }
}
```

El libro aplica el patrón. Lee primero la sección pública: cada método ahí son tres líneas de sincronización y delegación.

```typescript
export class ReservationLedger {
  private readonly mutex = new AsyncMutex();
  private readonly reservations = new Map<string, readonly OrderLine[]>();

  constructor(private readonly stock: StockLevels) {}

  // ----- Interface methods: acquire the lock once, then delegate. -----

  async available(sku: string): Promise<number> {
    using _guard = await this.mutex.lock();
    return this.availableLocked(sku);
  }

  async reserve(orderId: string, lines: readonly OrderLine[]): Promise<void> {
    using _guard = await this.mutex.lock();
    await this.reserveLocked(orderId, lines);
  }

  async release(orderId: string): Promise<boolean> {
    using _guard = await this.mutex.lock();
    return this.releaseLocked(orderId);
  }

  // Atomic edit: no other task can take the released stock in between.
  async replace(orderId: string, lines: readonly OrderLine[]): Promise<void> {
    using _guard = await this.mutex.lock();
    const previous = this.reservations.get(orderId);
    this.releaseLocked(orderId);
    try {
      await this.reserveLocked(orderId, lines);
    } catch (error) {
      if (previous) this.reservations.set(orderId, previous); // restore the original order
      throw error;
    }
  }

  // ----- Implementation methods: the caller holds the lock. Never lock here. -----

  private async availableLocked(sku: string): Promise<number> {
    const onHand = await this.stock.onHand(sku);
    let reserved = 0;
    for (const lines of this.reservations.values()) {
      for (const line of lines) if (line.sku === sku) reserved += line.quantity;
    }
    return onHand - reserved;
  }

  private async reserveLocked(orderId: string, lines: readonly OrderLine[]): Promise<void> {
    if (this.reservations.has(orderId)) throw new Error(`order ${orderId} already has a reservation`);
    const wanted = new Map<string, number>();
    for (const { sku, quantity } of lines) wanted.set(sku, (wanted.get(sku) ?? 0) + quantity);

    for (const [sku, quantity] of wanted) {
      const free = await this.availableLocked(sku);
      if (free < quantity) throw new InsufficientStockError(sku, quantity, free);
    }
    this.reservations.set(orderId, lines);
  }

  private releaseLocked(orderId: string): boolean {
    return this.reservations.delete(orderId);
  }
}
```

Usar el libro es como usar cualquier otro objeto. Quienes llaman nunca ven el cerrojo:

```typescript
const stockDb: StockLevels = {
  async onHand(sku) {
    await new Promise((resolve) => setTimeout(resolve, 10)); // simulated query latency
    return ({ "CHAIR-OAK": 4, "TABLE-OAK": 1 } as Record<string, number>)[sku] ?? 0;
  },
};

const ledger = new ReservationLedger(stockDb);

await ledger.reserve("ord-501", [{ sku: "CHAIR-OAK", quantity: 2 }]);

// The customer edits the order while another customer tries to buy chairs.
const [edit, competitor] = await Promise.allSettled([
  ledger.replace("ord-501", [
    { sku: "CHAIR-OAK", quantity: 4 },
    { sku: "TABLE-OAK", quantity: 1 },
  ]),
  ledger.reserve("ord-502", [{ sku: "CHAIR-OAK", quantity: 1 }]),
]);

console.log(edit.status, competitor.status, await ledger.available("CHAIR-OAK"));
// fulfilled rejected 0: the edit ran atomically, and the competitor saw no chairs left
```

La edición y la reserva que compite se ejecutan de forma concurrente, pero como `replace` retiene el cerrojo durante toda la secuencia de liberar y reservar, la competidora se ejecuta o completamente antes o completamente después. Aquí se puso a la cola detrás de la edición y no encontró asientos restantes. Nada se cuelga, y ningún método público espera nunca un cerrojo que tiene quien lo llamó.

## Cuándo usarlo

- Un componente protege su estado con un cerrojo y sus métodos se llaman entre sí.
- El cerrojo no es reentrante, lo que incluye a la mayoría de los mutex asíncronos y a muchos mutex del sistema operativo.
- Quieres que las operaciones compuestas (editar, transferir, intercambiar) sean atómicas, construidas a partir de operaciones más pequeñas que también se ofrecen por sí solas.
- La adquisición del cerrojo es lo bastante cara o disputada como para que tomarlo repetidamente dentro de una operación aparezca en los perfiles.
- Estás diseñando un [Objeto monitor](../objeto-monitor/) o cualquier clase cuyas instancias se compartan entre hilos, workers o tareas asíncronas concurrentes.

## Cuándo no usarlo

- Los métodos del componente nunca se llaman entre sí. Un cerrojo por método público, con el [Bloqueo con alcance](../bloqueo-con-alcance/), ya es suficiente.
- El objeto está confinado a un hilo o una tarea, o es inmutable. No hay nada que bloquear.
- Los clientes necesitan componer varias llamadas de forma atómica desde fuera, por ejemplo «revisar, luego reservar». El patrón hace atómica cada llamada, no las secuencias de llamadas; expón en su lugar un método compuesto o una transacción.
- Los callbacks hacia el código del cliente ocurren mientras se tiene el cerrojo, y ese código puede volver a llamar al componente. El patrón no puede detener esa reentrada; libera el cerrojo antes de llamar hacia afuera, o encola el callback.
- El componente sería más simple como un [Objeto activo](../objeto-activo/) o detrás de una cola de un solo escritor, donde la serialización reemplaza por completo al bloqueo.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Elimina el interbloqueo consigo mismo en las llamadas dentro del componente | Duplica el número de métodos: un envoltorio público y un trabajador privado por cada operación |
| Cada operación pública bloquea exactamente una vez, lo que reduce el coste | La regla de «quien llama tiene el cerrojo» es una convención que el compilador no revisa |
| Las operaciones compuestas se vuelven atómicas y fáciles de construir | Los métodos públicos no pueden reutilizarse entre sí, lo que puede sentirse incómodo |
| Funciona con cerrojos baratos y no reentrantes | No protege contra callbacks u otros objetos que vuelvan a entrar al componente |
| Hace explícita y revisable la frontera de sincronización | Los cerrojos se retienen durante todo el método público, posiblemente más de lo necesario |

La tensión central está entre la componibilidad y la disciplina. El patrón te da métodos internos que se componen con libertad y una sola adquisición del cerrojo por operación, pero solo mientras todos respeten las capas. Un atajo, un método de implementación que llama a uno público «solo esta vez», trae de vuelta el interbloqueo. Un cerrojo reentrante quita ese filo a costa de velocidad y de dejar que el código se ejecute sobre un estado a medio actualizar. Prefiere la división explícita, respáldala con una convención de nombres y revísala en la revisión de código o con una regla de lint que señale las llamadas desde métodos `...Locked` a métodos públicos de la misma clase.

## Notas de implementación

- **Usa una convención de nombres y apégate a ella.** Un sufijo `Locked`, un sufijo `_unlocked` o una clase interna separada para la implementación funcionan todos. Lo que importa es que quien lee pueda saber en un punto de llamada a qué capa pertenece un método.
- **Considera un objeto de implementación interno.** Mover los métodos de implementación a una clase privada que no tenga acceso al cerrojo vuelve estructural la regla: la implementación no puede bloquear ni por accidente.
- **Combínalo con el bloqueo con alcance.** Cada método de interfaz adquiere su guardián con `using`, así que el cerrojo se libera en cada salida, incluido el `throw` en `reserveLocked`.
- **Combínalo con el bloqueo con estrategia.** Como cada método público bloquea exactamente una vez, cualquier estrategia funciona, incluidos los mutex no reentrantes y los cerrojos nulos.
- **Restaura los invariantes antes de lanzar un error.** El método `replace` restaura la reserva anterior cuando la nueva falla. Una operación atómica debe dejar el estado como lo encontró cuando falla.
- **No llames hacia afuera mientras tienes el cerrojo.** Invocar listeners, callbacks u otros componentes desde un método de implementación invita a la reentrada y a los interbloqueos por orden de cerrojos. Junta lo que tiene que pasar y hazlo después de liberar el guardián.
- **Prueba con concurrencia, no solo con llamadas secuenciales.** Ejecuta operaciones compuestas de forma concurrente con operaciones simples y verifica tanto los resultados como la ausencia de cuelgues, por ejemplo, con un tiempo de espera en la prueba.

## Usos conocidos

- El framework ACE aplica el patrón en todos sus componentes concurrentes; el artículo original del patrón usa como ejemplo una caché de archivos basada en ACE.
- La biblioteca estándar de Go usa un sufijo `Locked` para los métodos que requieren que quien llama tenga un mutex; en `net/http`, por ejemplo, `persistConn.CloseWithError` toma el mutex de la conexión y delega a `persistConn.closeLocked`.
- El kernel de Linux a menudo empareja una función que bloquea con una variante que espera que quien llama tenga el cerrojo, marcada con un sufijo `_locked` o un prefijo de doble guion bajo: `skb_dequeue` toma el cerrojo de la cola de búferes de socket, mientras que `__skb_dequeue` supone que ya se tiene.

## Patrones relacionados

- [Bloqueo con alcance](../bloqueo-con-alcance/): cómo cada método de interfaz adquiere y libera el cerrojo de forma segura.
- [Bloqueo con estrategia](../bloqueo-con-estrategia/): hace intercambiable el cerrojo; la interfaz segura para hilos evita que las estrategias no reentrantes se interbloqueen.
- [Objeto monitor](../objeto-monitor/): un objeto sincronizado cuyos métodos siguen esta división, más variables de condición para esperar el estado.
- [Objeto activo](../objeto-activo/): una alternativa que serializa las llamadas mediante una cola y un hilo dedicado, así que el componente no necesita cerrojo.
- [Cerrojo de lectura-escritura](../cerrojo-de-lectura-escritura/): los métodos de interfaz pueden tomar un guardián compartido o exclusivo según si modifican el estado.
- [Ocultamiento de información](../ocultamiento-de-información/): la capa de implementación se oculta precisamente porque llamarla sin el cerrojo es inseguro.

## Referencias y lecturas adicionales

- Douglas C. Schmidt, Michael Stal, Hans Rohnert y Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000. La entrada canónica de catálogo. <https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/>
- Douglas C. Schmidt, «Strategized Locking, Thread-safe Interface, and Scoped Locking: Patterns and Idioms for Simplifying Multi-threaded C++ Components», *C++ Report*, 1999. <https://www.dre.vanderbilt.edu/~schmidt/PDF/locking-patterns.pdf>
- Brian Goetz, Tim Peierls, Joshua Bloch, Joseph Bowbeer, David Holmes y Doug Lea, *Java Concurrency in Practice*, Addison-Wesley, 2006. El capítulo 4 trata la composición de clases seguras para hilos y el bloqueo del lado del cliente.
- Doug Lea, *Concurrent Programming in Java: Design Principles and Patterns*, 2.ª edición, Addison-Wesley, 1999.
- Maurice Herlihy y Nir Shavit, *The Art of Multiprocessor Programming*, Morgan Kaufmann, 2008.
- Wikipedia, «Reentrant mutex». <https://en.wikipedia.org/wiki/Reentrant_mutex>
- Wikipedia, «Thread safety». <https://en.wikipedia.org/wiki/Thread_safety>
