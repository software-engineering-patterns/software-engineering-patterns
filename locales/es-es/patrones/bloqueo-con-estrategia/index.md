---
title: Bloqueo con estrategia
slug: bloqueo-con-estrategia
category: concurrency
kind: pattern
summary: Haz del mecanismo de sincronización de un componente un parámetro intercambiable, para que el mismo código pueda ejecutarse sin candado, con un mutex o con un candado de lectura-escritura según cómo se use.
aliases:
  - Strategized Locking
tags:
  - posa2
  - locking
  - synchronization
  - policy
related:
  - estrategia
  - bloqueo-con-alcance
  - interfaz-segura-para-hilos
  - candado-de-lectura-escritura
  - objeto-nulo
  - objeto-monitor
  - inyección-de-dependencias
---
# Bloqueo con estrategia

## Resumen

El bloqueo con estrategia saca el candado del código fuente de un componente y lo pasa como un parámetro. El componente llama a «adquirir para lectura» y «adquirir para escritura» sobre la estrategia de candado que se le haya dado, y quien llama decide si eso significa no hacer nada, un mutex, un candado de lectura-escritura o algo más exótico. Una sola implementación sirve entonces para herramientas de un solo hilo, servidores muy concurrentes y pruebas, sin copias que se separen entre sí.

## Intención

Parametrizar el mecanismo de sincronización de un componente para que pueda configurarse según la concurrencia que de verdad enfrentará, mientras se conserva una sola implementación de su lógica funcional.

## Problema

Una plataforma de pagos guarda los tipos de cambio en un almacén clave-valor, una clave por moneda. Un pequeño componente `ExchangeRateTable` envuelve ese almacén: `convert` lee dos tipos y calcula un importe, `replaceAll` escribe una instantánea nueva de 160 monedas, una clave a la vez. Como cada llamada al almacén es asíncrona, un `convert` que empieza a la mitad de un `replaceAll` puede leer un tipo nuevo del euro y un tipo antiguo del yen y producir una conversión que nadie cotizó nunca. En el servicio de checkout, que convierte miles de importes por minuto mientras un proceso de actualización se ejecuta cada pocos minutos, esa inconsistencia es un error real.

La primera corrección del equipo es un mutex dentro de `ExchangeRateTable`. Eso hace correcto al checkout, pero las conversiones ahora se esperan entre sí aunque las lecturas nunca entran en conflicto con las lecturas, y la latencia p99 del checkout sube. Mientras tanto, el proceso nocturno de conciliación del equipo de finanzas, que usa el mismo componente desde un solo bucle secuencial, paga por un candado que nunca necesita. Alguien propone una copia, `ExchangeRateTableUnsafe`, para el proceso por lotes, y otra persona propone `ExchangeRateTableRW` con un candado de lectura-escritura para el checkout. Ahora hay tres versiones de la aritmética de conversión, y la siguiente corrección de redondeo caerá en una de ellas.

La lógica funcional es la misma en todos los casos. Solo difiere la sincronización, y difiere por el *contexto de despliegue*, no por una regla de negocio.

## Contexto y fuerzas

- **Un componente, varios contextos de concurrencia.** El mismo código se ejecuta en un proceso por lotes de un solo hilo, en un servidor concurrente muy ocupado y en las pruebas unitarias.
- **Los candados tienen un coste.** Los candados innecesarios añaden latencia y contención; el tipo equivocado de candado (exclusivo donde bastaría uno compartido) desperdicia concurrencia.
- **La lógica duplicada deriva.** Las copias que difieren solo en el bloqueo divergen en cuanto una recibe una corrección de errores que las otras no.
- **La sincronización es un asunto de corrección.** Elegir «sin candado» debe ser una decisión deliberada de alguien que sabe que el componente no está compartido.
- **La adquisición del candado debe seguir siendo segura.** Sea cual sea la estrategia, la liberación todavía debe ocurrir en cada camino de salida.
- **La indirección no es gratis.** Un candado intercambiable añade una interfaz y un parámetro del constructor, y en algunos lenguajes un pequeño coste en tiempo de ejecución.

## Solución

Define una interfaz de estrategia de candado que describa las operaciones que necesita el componente (típicamente adquisición compartida para las lecturas y adquisición exclusiva para las escrituras) y que devuelva un guardián que libera el candado. Dale al componente una estrategia de candado mediante su constructor y úsala, junto con el [Bloqueo con alcance](../bloqueo-con-alcance/), alrededor de cada sección crítica. Proporciona un conjunto de estrategias concretas:

- **Candado nulo**: adquirir y liberar no hacen nada. Es un [Objeto nulo](../objeto-nulo/) para la sincronización, usado cuando el componente está confinado a una tarea o un hilo.
- **Candado mutex**: cada adquisición es exclusiva.
- **Candado de lectura-escritura**: las lecturas comparten, las escrituras excluyen a todos; consulta [Candado de lectura-escritura](../candado-de-lectura-escritura/).
- **Candados especializados**: candados recursivos, candados de archivo, candados sobre memoria compartida entre worker threads o candados instrumentados para las pruebas.

Los participantes son:

- **Componente**: el código con secciones críticas, escrito una sola vez contra la interfaz de estrategia de candado.
- **Estrategia de candado**: la interfaz para adquirir guardianes.
- **Estrategias de candado concretas**: nula, mutex, lectura-escritura y otras.
- **Guardián**: el objeto que libera el candado al salir del alcance, para que la liberación no dependa de la estrategia.
- **Configurador**: el cliente o la raíz de composición que elige una estrategia para cada uso del componente.

Esto es la [Estrategia](../estrategia/) especializada a la sincronización, y la especialización importa. Una Estrategia de comportamiento cambia *qué* calcula un componente. Una estrategia de candado no debe cambiar en absoluto lo que calcula el componente; solo cambia qué intercalados son posibles. Por eso cada estrategia tiene que respetar el mismo contrato: un guardián de lectura excluye a los escritores, un guardián de escritura excluye a todos, y el candado nulo solo es legal cuando no puede ocurrir ningún intercalado.

## Estructura

```mermaid
classDiagram
    class ExchangeRateTable {
        -store: RateStore
        -lock: LockStrategy
        +convert(amount, from, to)
        +replaceAll(snapshot)
    }
    class LockStrategy {
        <<interface>>
        +acquireRead() Guard
        +acquireWrite() Guard
    }
    class NullLock
    class MutexLock
    class ReadWriteLock
    class Guard {
        <<Disposable>>
        +[Symbol.dispose]()
    }
    ExchangeRateTable --> LockStrategy : uses
    LockStrategy <|.. NullLock
    LockStrategy <|.. MutexLock
    LockStrategy <|.. ReadWriteLock
    LockStrategy ..> Guard : returns
```

`ExchangeRateTable` conoce solo la interfaz `LockStrategy`. En cada sección crítica pide un guardián de lectura o de escritura y lo retiene con una declaración `using`. La raíz de composición decide qué estrategia concreta pasar: un `ReadWriteLock` en el servicio de checkout, un `NullLock` en el proceso nocturno.

## Ejemplo

Primero van las estrategias de candado. Cada una devuelve un guardián `Disposable`, ya sea directamente o mediante una promesa, para que los componentes siempre puedan escribir `using guard = await lock.acquireRead()`.

```typescript
export interface LockStrategy {
  readonly name: string;
  acquireRead(): Disposable | Promise<Disposable>;
  acquireWrite(): Disposable | Promise<Disposable>;
}

function guardFor(release: () => void): Disposable {
  let held = true;
  return {
    [Symbol.dispose]() {
      if (!held) return;
      held = false;
      release();
    },
  };
}

// For components confined to a single task: no synchronization at all.
export class NullLock implements LockStrategy {
  readonly name = "none";
  private static readonly guard: Disposable = { [Symbol.dispose]() {} };
  acquireRead(): Disposable {
    return NullLock.guard;
  }
  acquireWrite(): Disposable {
    return NullLock.guard;
  }
}

// Every acquisition is exclusive.
export class MutexLock implements LockStrategy {
  readonly name = "mutex";
  private locked = false;
  private readonly waiters: Array<() => void> = [];

  async acquireRead(): Promise<Disposable> {
    return this.acquireWrite();
  }

  async acquireWrite(): Promise<Disposable> {
    if (this.locked) await new Promise<void>((grant) => this.waiters.push(grant));
    else this.locked = true;
    return guardFor(() => {
      const next = this.waiters.shift();
      if (next) next();
      else this.locked = false;
    });
  }
}

// Readers share; a writer excludes everyone. Requests are granted in arrival order.
export class ReadWriteLock implements LockStrategy {
  readonly name = "read-write";
  private readers = 0;
  private writing = false;
  private readonly queue: Array<{ mode: "read" | "write"; grant: () => void }> = [];

  async acquireRead(): Promise<Disposable> {
    if (!this.writing && this.queue.length === 0) this.readers++;
    else await new Promise<void>((grant) => this.queue.push({ mode: "read", grant }));
    return guardFor(() => {
      this.readers--;
      this.drain();
    });
  }

  async acquireWrite(): Promise<Disposable> {
    if (!this.writing && this.readers === 0 && this.queue.length === 0) this.writing = true;
    else await new Promise<void>((grant) => this.queue.push({ mode: "write", grant }));
    return guardFor(() => {
      this.writing = false;
      this.drain();
    });
  }

  private drain(): void {
    while (!this.writing && this.queue.length > 0) {
      const next = this.queue[0]!;
      if (next.mode === "write") {
        if (this.readers > 0) return;
        this.queue.shift();
        this.writing = true;
        next.grant();
        return;
      }
      this.queue.shift();
      this.readers++;
      next.grant();
    }
  }
}
```

El componente se escribe una sola vez. Nunca menciona un candado concreto:

```typescript
export interface RateStore {
  get(currency: string): Promise<number | undefined>; // units per 1 USD
  set(currency: string, rate: number): Promise<void>;
}

export interface RateSnapshot {
  asOf: Date;
  rates: Record<string, number>;
}

export class ExchangeRateTable {
  private asOf: Date | null = null;

  constructor(private readonly store: RateStore, private readonly lock: LockStrategy) {}

  async convert(amountMinor: number, from: string, to: string): Promise<number> {
    using guard = await this.lock.acquireRead();
    const [fromRate, toRate] = await Promise.all([this.store.get(from), this.store.get(to)]);
    if (fromRate === undefined) throw new Error(`no rate for ${from}`);
    if (toRate === undefined) throw new Error(`no rate for ${to}`);
    return Math.round((amountMinor / fromRate) * toRate);
  }

  async replaceAll(snapshot: RateSnapshot): Promise<void> {
    using guard = await this.lock.acquireWrite();
    for (const [currency, rate] of Object.entries(snapshot.rates)) {
      await this.store.set(currency, rate);
    }
    this.asOf = snapshot.asOf;
  }

  get ratesAsOf(): Date | null {
    return this.asOf;
  }
}
```

La configuración ocurre donde se monta cada programa. El servicio de checkout comparte una tabla entre todas las solicitudes, así que necesita un bloqueo real, y como las conversiones superan por mucho a las actualizaciones, un candado de lectura-escritura les permite ejecutarse lado a lado:

```typescript
class LatentStore implements RateStore {
  private readonly rates = new Map<string, number>();
  private pause(): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, 5));
  }
  async get(currency: string): Promise<number | undefined> {
    await this.pause();
    return this.rates.get(currency);
  }
  async set(currency: string, rate: number): Promise<void> {
    await this.pause();
    this.rates.set(currency, rate);
  }
}

// Checkout service: shared by every request.
const checkoutRates = new ExchangeRateTable(new LatentStore(), new ReadWriteLock());
await checkoutRates.replaceAll({ asOf: new Date("2026-03-02T08:00:00Z"), rates: { USD: 1, EUR: 0.9, JPY: 150 } });

const refresh = checkoutRates.replaceAll({
  asOf: new Date("2026-03-02T08:05:00Z"),
  rates: { USD: 1, EUR: 0.8, JPY: 120 },
});
const quotes = await Promise.all([
  checkoutRates.convert(10_000, "EUR", "JPY"), // queued behind the refresh
  checkoutRates.convert(10_000, "EUR", "JPY"),
]);
await refresh;
console.log(quotes, await checkoutRates.convert(10_000, "EUR", "JPY"));
// [ 1500000, 1500000 ] 1500000: new rates only, never a mix such as 0.8 with 150

// Nightly reconciliation: one sequential loop owns its own table.
const nightlyRates = new ExchangeRateTable(new LatentStore(), new NullLock());
```

La actualización tomó primero el guardián de escritura, así que las dos cotizaciones emitidas mientras está pendiente la esperan y luego se sirven de la instantánea nueva completa. Si hubieran llegado primero, se habrían ejecutado juntas sobre la instantánea antigua y la actualización las habría esperado. De cualquier forma cada cotización ve un conjunto consistente de tipos, y las cotizaciones nunca se bloquean entre sí. Cambia `ReadWriteLock` por `NullLock` en el servicio de checkout y nada impide que una cotización que se solapa con la actualización combine el tipo nuevo del euro con el tipo antiguo del yen. Ese es el riesgo que introduce el patrón: el candado nulo es correcto solo donde el componente no está compartido, y configurarlo en un componente compartido trae de vuelta el error original.

Las pruebas obtienen su propia estrategia. Un candado grabador envuelve cualquier otra estrategia y registra lo que adquiere el componente, para que una prueba pueda afirmar, por ejemplo, que `replaceAll` toma un guardián de escritura y que `convert` solo toma guardianes de lectura:

```typescript
export class RecordingLock implements LockStrategy {
  readonly name: string;
  readonly events: string[] = [];

  constructor(private readonly inner: LockStrategy) {
    this.name = `recording(${inner.name})`;
  }

  async acquireRead(): Promise<Disposable> {
    return this.record("read", await this.inner.acquireRead());
  }

  async acquireWrite(): Promise<Disposable> {
    return this.record("write", await this.inner.acquireWrite());
  }

  private record(mode: string, guard: Disposable): Disposable {
    this.events.push(`acquire ${mode}`);
    return guardFor(() => {
      this.events.push(`release ${mode}`);
      guard[Symbol.dispose]();
    });
  }
}
```

## Cuándo usarlo

- Un componente reutilizable, una biblioteca o una estructura de datos se usará tanto en entornos compartidos y concurrentes como en entornos confinados con un solo dueño.
- Distintos despliegues del mismo componente enfrentan distintos patrones de contención, como mayormente lecturas en un servicio y muchas escrituras en otro.
- Te tienta copiar una clase para crear variantes «segura para hilos» e «insegura».
- Quieres cambiar los mecanismos de sincronización (mutex dentro del proceso, candado entre workers sobre memoria compartida, candado de archivo) sin tocar la lógica funcional.
- Las pruebas necesitan observar o controlar el bloqueo, por ejemplo, para afirmar la disciplina de los candados o para forzar un intercalado particular.

## Cuándo no usarlo

- El componente tiene exactamente un contexto de uso y siempre lo tendrá. Fija en el código el candado correcto; un parámetro que nadie varía es [Generalidad especulativa](../generalidad-especulativa/).
- Elegir la estrategia equivocada sería fácil y peligroso, y las personas que configuran el componente no pueden saber de forma razonable si está compartido. Un componente que siempre es seguro es mejor que uno flexible que a veces está mal.
- La corrección del componente depende de la semántica de un candado específico, como la reentrada o las variables de condición. Entonces la «estrategia» en realidad no es intercambiable.
- La sincronización no debería estar en el componente en absoluto. Los datos inmutables, la [Copia en escritura](../copia-en-escritura/), el paso de mensajes o confinar el estado a un solo dueño pueden eliminar por completo el bloqueo.
- Cuando el bloqueo debe abarcar varios componentes, un parámetro de candado en cada uno no te da atomicidad entre ellos; coordina a un nivel más alto.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Una implementación de la lógica funcional para cada contexto de concurrencia | Alguien debe elegir la estrategia correcta, y una elección equivocada es una carrera silenciosa |
| Pagas exactamente la sincronización que necesita cada despliegue | Un parámetro y una interfaz extra en cada componente con candado |
| Los tipos de candado nuevos se conectan sin editar el componente | Todas las estrategias deben respetar el mismo contrato semántico, lo que es fácil de violar |
| La disciplina de los candados se vuelve fácil de probar mediante estrategias instrumentadas | Indirección en tiempo de ejecución; en JavaScript incluso un candado nulo añade un `await` por llamada |
| Anima a tener secciones críticas claras, escritas una vez contra una interfaz | Las estrategias que no son de verdad intercambiables (reentrantes contra no reentrantes) causan interbloqueos |

La tensión central está entre la flexibilidad y la seguridad. Hacer del candado un parámetro significa que un componente encaja en cada contexto, pero también le entrega una decisión de corrección a quien construya el componente. Usa por defecto una estrategia segura (un mutex o un candado de lectura-escritura) y exige una elección explícita y con nombre visible, como `new NullLock()` en la raíz de composición, para optar por salir. Asegúrate de que la documentación del componente diga qué contrato debe cumplir cada estrategia.

## Notas de implementación

- **Combínalo con el bloqueo con alcance.** Las estrategias devuelven guardianes, y los componentes siempre los retienen en declaraciones `using`, así que la liberación es correcta sin importar la estrategia.
- **Combínalo con la interfaz segura para hilos.** Bloquea solo en los métodos públicos y llama desde ahí a los métodos internos sin candado. Si no, una estrategia no reentrante interbloquea al componente consigo mismo. Consulta [Interfaz segura para hilos](../interfaz-segura-para-hilos/).
- **Configuración en tiempo de compilación contra tiempo de ejecución.** C++ a menudo pasa el candado como un parámetro de plantilla, una forma de [diseño basado en políticas](https://en.wikipedia.org/wiki/Policy-based_design), así que un candado nulo se compila a nada. Los genéricos de TypeScript se borran, así que la estrategia es un objeto elegido en tiempo de ejecución; el coste es pequeño pero no cero.
- **Mantén mínima la interfaz.** La adquisición de lectura y la de escritura cubren a la mayoría de los componentes. Añade intentos de adquisición o tiempos de espera solo cuando un componente los necesite, ya que cada estrategia debe entonces implementarlos.
- **Nombra el candado nulo de forma ruidosa.** Buscar `NullLock` debería encontrar cada lugar donde alguien decidió que un componente no está compartido.
- **Evita mezclar estrategias sobre un mismo recurso.** Dos componentes que protegen el mismo almacén subyacente con instancias de candado distintas no protegen nada. Comparte la instancia de la estrategia cuando compartan estado.
- **Más allá de un proceso.** Los worker threads pueden compartir un candado construido sobre `SharedArrayBuffer` y `Atomics`, que entra como otra estrategia. Los candados entre procesos o máquinas son un problema distinto; consulta [Candado distribuido](../candado-distribuido/).

## Usos conocidos

- El framework ACE parametriza muchos componentes, como sus colas de mensajes y sus asignadores de memoria, por tipo de candado, con `ACE_Null_Mutex` como la estrategia nula.
- Los Booch Components, una de las primeras bibliotecas de clases de C++, parametrizaban las políticas de bloqueo con plantillas; el artículo original del patrón los cita.
- La biblioteca Loki de Andrei Alexandrescu usa una clase de política de modelo de hilos (`SingleThreaded`, `ClassLevelLockable`, `ObjectLevelLockable`) con el mismo propósito.
- Las interfaces `java.util.concurrent.locks.Lock` y `ReadWriteLock` de Java permiten que los componentes acepten cualquier implementación de candado, incluidos `ReentrantReadWriteLock` y las vistas de candado que proporciona `StampedLock`.

## Patrones relacionados

- [Estrategia](../estrategia/): el patrón general; el bloqueo con estrategia lo aplica a la sincronización, donde cada variante debe preservar el comportamiento del componente.
- [Bloqueo con alcance](../bloqueo-con-alcance/): el modismo del guardián que hace que cualquier estrategia libere correctamente.
- [Interfaz segura para hilos](../interfaz-segura-para-hilos/): el patrón compañero que evita el interbloqueo consigo mismo cuando la estrategia no es reentrante.
- [Candado de lectura-escritura](../candado-de-lectura-escritura/): una de las estrategias concretas más útiles para los componentes de mayormente lecturas.
- [Objeto nulo](../objeto-nulo/): el candado nulo es un objeto nulo que apaga la sincronización sin condicionales.
- [Objeto monitor](../objeto-monitor/): una forma de sincronización fija e integrada, la elección de diseño opuesta.
- [Inyección de dependencias](../inyección-de-dependencias/): cómo el configurador le aporta la estrategia elegida al componente.

## Referencias y lecturas adicionales

- Douglas C. Schmidt, Michael Stal, Hans Rohnert y Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000. La entrada canónica de catálogo. <https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/>
- Douglas C. Schmidt, «Strategized Locking, Thread-safe Interface, and Scoped Locking: Patterns and Idioms for Simplifying Multi-threaded C++ Components», *C++ Report*, 1999. <https://www.dre.vanderbilt.edu/~schmidt/PDF/locking-patterns.pdf>
- Andrei Alexandrescu, *Modern C++ Design: Generic Programming and Design Patterns Applied*, Addison-Wesley, 2001. Introduce el diseño basado en políticas, incluidas las políticas de hilos.
- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. El patrón Strategy que este especializa.
- Brian Goetz, Tim Peierls, Joshua Bloch, Joseph Bowbeer, David Holmes y Doug Lea, *Java Concurrency in Practice*, Addison-Wesley, 2006. El capítulo 13 cubre los candados explícitos y de lectura-escritura.
- MDN Web Docs, «Atomics». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Atomics>
- Wikipedia, «Readers-writer lock». <https://en.wikipedia.org/wiki/Readers%E2%80%93writer_lock>
