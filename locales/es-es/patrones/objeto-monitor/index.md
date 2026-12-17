---
title: Objeto monitor
slug: objeto-monitor
category: concurrency
kind: pattern
summary: Haz que un objeto sea seguro para quienes llaman de forma concurrente dejando que solo uno a la vez ejecute sus métodos, con variables de condición para quienes deben esperar a que cambie el estado del objeto.
aliases:
  - Objeto pasivo seguro para hilos
  - Monitor
  - Monitor Object
  - Thread-Safe Passive Object
tags:
  - concurrency
  - synchronization
  - posa2
  - condition-variables
related:
  - objeto-activo
  - bloqueo-con-alcance
  - interfaz-segura-para-hilos
  - suspensión-con-guarda
  - productor-consumidor
  - candado-de-lectura-escritura
  - desistimiento
---
# Objeto monitor

## Resumen

Un objeto monitor junta el estado compartido con el candado que lo protege y las condiciones sobre las que pueden esperar quienes llaman. Cada método público adquiere el candado del objeto al entrar y lo libera al salir, así que como máximo una persona que llama está dentro del objeto a la vez. Cuando quien llama no puede avanzar (el búfer está lleno, no hay ningún recurso libre), espera en una condición, lo que libera el candado hasta que otro método señale que el estado cambió.

## También conocido como

Objeto pasivo seguro para hilos (Thread-Safe Passive Object), de POSA2. La construcción subyacente del lenguaje es simplemente un [monitor](https://en.wikipedia.org/wiki/Monitor_(synchronization)), y los métodos `synchronized` de Java con `wait` y `notify` son la implementación más conocida.

## Intención

Sincronizar la ejecución concurrente de métodos para que solo un método se ejecute dentro de un objeto a la vez, y permitir que los métodos planifiquen su ejecución de forma cooperativa esperando y señalando los cambios en el estado del objeto.

## Problema

Un centro de distribución tiene seis andenes de carga. Camiones de varios transportistas llegan a lo largo del día, y el servicio de gestión del patio le asigna un andén a cada camión. El servicio expone `acquireDock(truckId)` y `releaseDock(dockId)`. Cada asignación también se escribe en un registro de auditoría, porque los contratos con los transportistas cobran el tiempo de espera.

La primera versión mantenía un conjunto de andenes libres y lo revisaba en cada método. Bajo carga falló de dos formas. Dos camiones de vez en cuando obtenían el mismo andén, porque la asignación leía el conjunto de libres, esperaba la escritura de auditoría y solo entonces quitaba el andén; otra solicitud se ejecutaba en ese hueco. Y los camiones que llegaban cuando el patio estaba lleno recibían un error, así que la app que llamaba reintentaba cada pocos segundos, llenando los registros y dándoles a los camiones que llegaban después la oportunidad de brincarse la fila.

Necesitas dos cosas: exclusión mutua, para que la revisión y la actualización ocurran como un solo paso, y una forma de que quien llama espere hasta que haya un andén libre sin dar vueltas. Repartir los candados entre quienes llaman («acuérdate de bloquear el patio antes de llamar a estos tres métodos») ya falló antes; la protección pertenece al objeto.

## Contexto y fuerzas

- **Muchos de quienes llaman, una pieza de estado compartido.** La corrección requiere que las transiciones de estado no se intercalen.
- **Quienes llaman no deberían tener que saber de candados.** Si cada llamador debe bloquear correctamente, alguno no lo hará.
- **Algunos de quienes llaman deben esperar un cambio de estado** que otro causará, y deberían dormir en lugar de sondear.
- **Esperar no debe retener el candado,** o nadie más puede hacer el cambio que se está esperando.
- **El trabajo dentro de cada método es corto,** y quienes llaman están contentos de ejecutarlo en su propio hilo en lugar de delegarlo.

## Solución

Haz al objeto mismo responsable de la sincronización. Sus participantes son:

- **Objeto monitor**: la clase con el estado compartido y los métodos públicos. Es pasivo; no tiene un hilo propio y se ejecuta en el hilo de quien lo invoque.
- **Métodos sincronizados**: cada uno adquiere el candado del monitor al entrar y lo libera en cada camino de salida, incluidas las excepciones.
- **Candado del monitor**: un candado de [exclusión mutua](https://en.wikipedia.org/wiki/Mutual_exclusion), uno por objeto, que serializa los métodos sincronizados.
- **Condiciones del monitor**: [variables de condición](https://en.wikipedia.org/wiki/Condition_variable) atadas al candado. `wait()` libera de forma atómica el candado y suspende a quien llama; `signal()` despierta a uno de los que esperan y `broadcast()` los despierta a todos. Quien despierta vuelve a adquirir el candado antes de continuar.

Siempre espera en un bucle que vuelva a revisar la condición. La mayoría de los monitores reales siguen la semántica «Mesa»: una señal es una pista de que el estado pudo haber cambiado, y para cuando quien espera recupera el candado, otro pudo haberlo cambiado de nuevo. Los monitores originales de Hoare le pasaban el candado directamente a quien despertaba, lo que garantizaba que la condición todavía se cumplía, pero eso rara vez es lo que obtienes hoy.

## Estructura

```mermaid
sequenceDiagram
    participant T1 as Truck A caller
    participant M as LoadingDocks monitor
    participant T2 as Truck B caller
    T1->>M: acquireDock() (lock)
    Note over M: no dock free
    M-->>M: dockFreed.wait() releases lock
    T2->>M: releaseDock(3) (lock)
    M-->>M: dockFreed.signal()
    M-->>T2: return (unlock)
    M-->>M: Truck A reacquires lock, re-checks
    M-->>T1: dock 3 (unlock)
```

El camión A entra al monitor, no encuentra un andén libre y espera en la condición `dockFreed`, lo que libera el candado. El camión B puede entonces entrar, liberar el andén 3 y señalar. Cuando el camión B sale, el camión A vuelve a adquirir el candado, vuelve a revisar la condición en su bucle, encuentra el andén 3 y lo devuelve. En ningún momento hay dos de quienes llaman dentro del monitor a la vez.

## Ejemplo

JavaScript tiene un solo hilo por bucle de eventos, así que podrías esperar que los monitores sean innecesarios. Se necesitan en el momento en que un método espera algo en mitad de un cambio de estado, porque cualquier `await` deja que se ejecuten otros de quienes llaman. Este ejemplo construye un candado de monitor asíncrono y una condición, y luego los usa para implementar los andenes de carga.

```typescript
class MonitorLock {
  private held = false;
  private readonly queue: Array<() => void> = [];

  async acquire(): Promise<void> {
    if (!this.held) {
      this.held = true;
      return;
    }
    // Ownership is handed over directly in release(), so no re-check is needed.
    await new Promise<void>((resolve) => this.queue.push(resolve));
  }

  release(): void {
    const next = this.queue.shift();
    if (next) next();
    else this.held = false;
  }
}

class MonitorCondition {
  private readonly waiters: Array<() => void> = [];

  constructor(private readonly lock: MonitorLock) {}

  // Caller must hold the lock. Releases it while waiting, reacquires before returning.
  async wait(): Promise<void> {
    const signaled = new Promise<void>((resolve) => this.waiters.push(resolve));
    this.lock.release();
    await signaled;
    await this.lock.acquire();
  }

  signal(): void {
    this.waiters.shift()?.();
  }

  broadcast(): void {
    for (const wake of this.waiters.splice(0)) wake();
  }
}

abstract class MonitorObject {
  protected readonly lock = new MonitorLock();

  protected async synchronized<T>(body: () => Promise<T> | T): Promise<T> {
    await this.lock.acquire();
    try {
      return await body();
    } finally {
      this.lock.release();
    }
  }
}
```

El auxiliar `synchronized` es el [Bloqueo con alcance](../bloqueo-con-alcance/): el bloque `finally` garantiza que el candado se libere en cada camino. Ahora el objeto monitor en sí:

```typescript
interface AuditLog {
  record(event: { type: "assigned" | "released"; dockId: number; truckId: string; at: Date }): Promise<void>;
}

export class LoadingDocks extends MonitorObject {
  private readonly free: number[];
  private readonly occupiedBy = new Map<number, string>();
  private readonly dockFreed = new MonitorCondition(this.lock);
  private readonly allIdle = new MonitorCondition(this.lock);
  private closed = false;

  constructor(dockCount: number, private readonly audit: AuditLog) {
    super();
    this.free = Array.from({ length: dockCount }, (_, i) => i + 1);
  }

  acquireDock(truckId: string): Promise<number> {
    return this.synchronized(async () => {
      while (this.free.length === 0 && !this.closed) {
        await this.dockFreed.wait(); // Mesa semantics: always re-check in a loop
      }
      if (this.closed) throw new Error("yard is closed for the day");
      const dockId = this.free.shift()!;
      this.occupiedBy.set(dockId, truckId);
      // Safe to await while holding the lock: nobody else can see a half-made change.
      await this.audit.record({ type: "assigned", dockId, truckId, at: new Date() });
      return dockId;
    });
  }

  releaseDock(dockId: number): Promise<void> {
    return this.synchronized(async () => {
      const truckId = this.occupiedBy.get(dockId);
      if (truckId === undefined) throw new Error(`dock ${dockId} is not occupied`);
      this.occupiedBy.delete(dockId);
      this.free.push(dockId);
      await this.audit.record({ type: "released", dockId, truckId, at: new Date() });
      this.dockFreed.signal();
      if (this.occupiedBy.size === 0) this.allIdle.broadcast();
    });
  }

  // End of day: refuse new trucks, wake waiters so they fail, wait for docks to empty.
  closeAndDrain(): Promise<void> {
    return this.synchronized(async () => {
      this.closed = true;
      this.dockFreed.broadcast();
      while (this.occupiedBy.size > 0) {
        await this.allIdle.wait();
      }
    });
  }

  snapshot(): Promise<{ free: number; occupied: number }> {
    return this.synchronized(() => ({ free: this.free.length, occupied: this.occupiedBy.size }));
  }
}
```

Y en uso, con más camiones que andenes:

```typescript
const audit: AuditLog = {
  async record(event) {
    await new Promise((r) => setTimeout(r, 5)); // simulated I/O
    console.log(`${event.type} dock ${event.dockId} for ${event.truckId}`);
  },
};

const docks = new LoadingDocks(2, audit);

async function unloadTruck(truckId: string, minutes: number): Promise<void> {
  const dockId = await docks.acquireDock(truckId); // waits if the yard is full
  try {
    await new Promise((r) => setTimeout(r, minutes * 10)); // compressed time
  } finally {
    await docks.releaseDock(dockId);
  }
}

await Promise.all([
  unloadTruck("TRK-ACME-17", 3),
  unloadTruck("TRK-NORTH-02", 1),
  unloadTruck("TRK-ACME-18", 2), // waits for the first free dock
  unloadTruck("TRK-FAST-44", 1), // waits too
]);
await docks.closeAndDrain();
console.log(await docks.snapshot()); // { free: 2, occupied: 0 }
```

Dos detalles importan. Primero, los bucles `while` alrededor de `wait()`: cuando alguien que espera despierta, otro pudo haber tomado ya el andén, así que debe volver a mirar. Segundo, `closeAndDrain` usa `broadcast` porque cada camión que espera necesita ver la bandera de cerrado, mientras que `releaseDock` usa `signal` porque un andén libre puede satisfacer a lo sumo a uno de los que esperan.

## Cuándo usarlo

- Varios hilos o llamadas asíncronas comparten una pieza pequeña de estado mutable, y cada operación es corta.
- Las operaciones a veces deben esperar un cambio de estado causado por otro: un búfer acotado, un pool de recursos, una compuerta de tasa, un latch.
- Quieres que la sincronización sea trabajo del objeto, para que quienes llaman no puedan olvidarla.
- Quienes llaman pueden permitirse el lujo de ejecutar la operación en su propio hilo y esperar el candado; no necesitan un futuro.

## Cuándo no usarlo

- Los métodos hacen trabajo largo o bloqueante. Retener el candado del monitor durante ese trabajo serializa a todos detrás del más lento; considera un [Objeto activo](../objeto-activo/) o reestructura para que la parte lenta ocurra fuera del candado.
- Las lecturas superan por mucho a las escrituras. Un candado para todo desperdicia concurrencia; un [Candado de lectura-escritura](../candado-de-lectura-escritura/) o la [Copia en escritura](../copia-en-escritura/) encajan mejor.
- Los métodos del objeto llaman a otros monitores mientras retienen su candado. Las llamadas anidadas a monitores son una fuente clásica de interbloqueos.
- El estado vive en una base de datos o en otro proceso. Un monitor dentro del proceso no protege nada en cuanto ejecutas una segunda instancia; usa transacciones, el [Control de concurrencia optimista](../control-de-concurrencia-optimista/) o un [Candado distribuido](../candado-distribuido/).
- Quien encuentra el objeto en el estado equivocado debería rendirse en lugar de esperar. Eso es el [Desistimiento](../desistimiento/), que solo necesita el candado, no condiciones.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Quienes llaman obtienen seguridad para hilos sin escribir código de candados | Solo uno a la vez se ejecuta dentro del objeto, incluso para operaciones independientes |
| Las variables de condición permiten que quienes llaman esperen sin sondear | Fácil de usar mal: esperar con `if` en lugar de `while`, señalar la condición equivocada, olvidar señalar |
| Estilo de llamada síncrono; sin futuros ni callbacks | Retener el candado durante trabajo lento serializa a todos |
| Simple de razonar: los invariantes se cumplen siempre que el candado esté libre | Las llamadas anidadas a monitores pueden causar interbloqueos |
| Bajo coste extra comparado con entregarle el trabajo a otro hilo | La equidad depende del candado y del planificador; los que esperan pueden quedarse sin turno |

La tensión central está entre la seguridad de grano grueso y la concurrencia. Un candado alrededor de todo el objeto hace fácil argumentar la corrección, porque cada método ve un estado consistente, pero significa que dos de quienes llaman que hacen cosas no relacionadas todavía se hacen fila entre sí. Empieza con un candado por objeto; divídelo solo cuando la medición muestre contención, y cuando lo hagas, escribe qué candado protege qué campo.

## Notas de implementación

- **Siempre vuelve a revisar en un bucle.** Los despertares espurios (consulta [despertar espurio](https://en.wikipedia.org/wiki/Spurious_wakeup)) y las carreras perdidas hacen de `if (!ready) wait()` un error en la mayoría de los entornos de ejecución.
- **Señala después de cambiar el estado, mientras retienes el candado.** Señalar antes del cambio, o fuera del candado, abre ventanas donde quien espera despierta, ve el estado antiguo y vuelve a dormir para siempre.
- **Prefiere `signal` cuando exactamente uno de los que esperan puede avanzar,** y `broadcast` cuando el cambio podría dejar avanzar a varios o cuando distintos de los que esperan aguardan predicados distintos sobre la misma condición.
- **No llames a código desconocido mientras retienes el candado.** Un callback de un listener que vuelve a llamar al monitor se interbloqueará con un candado no reentrante y corromperá los invariantes con uno reentrante. El patrón [Interfaz segura para hilos](../interfaz-segura-para-hilos/) separa los métodos públicos con candado de los internos sin candado para evitar el interbloqueo consigo mismo.
- **En JavaScript,** el candado importa solo a través de `await`. Si un método no tiene ningún `await` entre leer y escribir el estado, ya es atómico en el bucle de eventos.
- **Prueba con intercalados deliberados.** Inyecta un `AuditLog` lento para ensanchar las ventanas de carrera, y afirma los invariantes (ningún andén asignado dos veces) después de miles de ejecuciones aleatorias.

## Usos conocidos

- Java integra los monitores en cada objeto: los métodos `synchronized` toman el candado intrínseco del objeto, y `wait`, `notify` y `notifyAll` actúan sobre su única condición. `java.util.concurrent.locks.ReentrantLock` con `Condition` da varias condiciones con nombre.
- C# ofrece la sentencia `lock` y la clase `System.Threading.Monitor` con `Wait`, `Pulse` y `PulseAll`.
- Los hilos POSIX proporcionan `pthread_mutex_t` y `pthread_cond_t`, los bloques de construcción de los objetos monitor en C y C++.
- Concurrent Pascal, diseñado por Per Brinch Hansen, fue el primer lenguaje con monitores como construcción integrada.
- `sync.Mutex` con `sync.Cond` de Go, y `threading.Condition` de Python, siguen el mismo modelo.

## Patrones relacionados

- [Objeto activo](../objeto-activo/): la alternativa asíncrona; el objeto ejecuta las llamadas en su propio hilo y devuelve futuros, en lugar de ejecutarlas en el hilo de quien llama bajo un candado.
- [Bloqueo con alcance](../bloqueo-con-alcance/): asegura que el candado del monitor se libere en cada camino de salida.
- [Interfaz segura para hilos](../interfaz-segura-para-hilos/): evita el interbloqueo consigo mismo cuando los métodos del monitor se llaman entre sí.
- [Suspensión con guarda](../suspensión-con-guarda/): la parte de «esperar hasta que se cumpla una condición» de un monitor, como patrón propio.
- [Desistimiento](../desistimiento/): retorna de inmediato cuando el estado es el equivocado, en lugar de esperar.
- [Productor-consumidor](../productor-consumidor/): un búfer acotado es el objeto monitor de libro de texto.
- [Candado de lectura-escritura](../candado-de-lectura-escritura/): relaja la regla de uno a la vez para los lectores.

## Referencias y lecturas adicionales

- Douglas C. Schmidt, Michael Stal, Hans Rohnert y Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000. <https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/> El capítulo 5 cubre Monitor Object.
- C. A. R. Hoare, «Monitors: An Operating System Structuring Concept», *Communications of the ACM* 17(10), 1974. <https://doi.org/10.1145/355620.361161>
- Per Brinch Hansen, «The Programming Language Concurrent Pascal», *IEEE Transactions on Software Engineering* SE-1(2), 1975.
- Butler W. Lampson y David D. Redell, «Experience with Processes and Monitors in Mesa», *Communications of the ACM* 23(2), 1980.
- Brian Goetz, Tim Peierls, Joshua Bloch, Joseph Bowbeer, David Holmes y Doug Lea, *Java Concurrency in Practice*, Addison-Wesley, 2006, capítulo 14, «Building Custom Synchronizers». <https://jcip.net/>
- Doug Lea, *Concurrent Programming in Java: Design Principles and Patterns*, 2.ª edición, Addison-Wesley, 1999.
- Wikipedia, «Monitor (synchronization)». <https://en.wikipedia.org/wiki/Monitor_(synchronization)>
