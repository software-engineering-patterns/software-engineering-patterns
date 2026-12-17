---
title: Bloqueo con alcance
slug: bloqueo-con-alcance
category: concurrency
kind: pattern
summary: Adquiere un candado cuando el control entra a un alcance y libéralo automáticamente cuando el control sale, como sea que salga, atando el candado a la vida de un objeto guardián.
aliases:
  - Guardián
  - Bloque sincronizado
  - Scoped Locking
  - Guard
  - Synchronized Block
tags:
  - posa2
  - locking
  - synchronization
  - idiom
related:
  - la-adquisición-de-recursos-es-inicialización
  - bloqueo-con-estrategia
  - interfaz-segura-para-hilos
  - objeto-monitor
  - candado-de-lectura-escritura
  - bloqueo-implícito
  - candado-distribuido
---
# Bloqueo con alcance

## Resumen

El bloqueo con alcance hace que liberar un candado sea algo que el lenguaje hace por ti. Adquieres el candado creando un objeto guardián al inicio de un bloque, y el guardián lo libera cuando el bloque termina, ya sea llegando al final, por un `return` anticipado, un `break` o una excepción lanzada. Es el patrón [La adquisición de recursos es inicialización](../la-adquisición-de-recursos-es-inicialización/) aplicado a los candados, y elimina de tajo el error de bloqueo más común: olvidar desbloquear en algún camino.

## También conocido como

Guardián (Guard), bloque sincronizado (Synchronized Block). Quienes programan en C++ lo conocen como `std::lock_guard` o `std::scoped_lock`; Java y C# lo integran en el lenguaje como bloques `synchronized` y `lock`.

## Intención

Asegurar que un candado se adquiera cuando el control entra a una sección crítica y se libere automáticamente cuando el control sale de ella, en cada camino de salida de la sección.

## Problema

Un servicio de almacén en Node.js gestiona las reservas de existencias de una tienda en línea. Una reserva lee la cantidad actual de un almacén clave-valor, la revisa, escribe la nueva cantidad y registra un movimiento de existencias. Cada uno de esos pasos es un `await`. Node.js ejecuta JavaScript en un solo hilo, pero cada `await` es un punto donde el código de otra solicitud puede ejecutarse. Dos personas que compran las últimas dos unidades de la misma lámpara pueden leer ambas «2 en existencia», restar ambas su cantidad y tener éxito ambas. Esa es una [condición de carrera](https://en.wikipedia.org/wiki/Race_condition) tan real como cualquiera en el código multihilo, y la tienda ahora prometió una lámpara que no tiene.

El equipo agrega un mutex. La primera versión queda así:

```typescript
await mutex.acquire();
const onHand = await store.getOnHand(sku);
if (onHand < quantity) throw new OutOfStockError(sku, quantity, onHand); // lock never released
await store.setOnHand(sku, onHand - quantity);
mutex.release();
```

El camino de agotado lanza un error mientras se retiene el mutex, y cada reserva posterior para ese SKU espera para siempre. La corrección (`mutex.release()` antes del `throw`) funciona hasta que alguien agrega un `return` para un caso límite nuevo, o `setOnHand` se rechaza porque el almacén agotó su tiempo de espera. Cada camino de salida es una oportunidad de fugar el candado, y el número de caminos de salida solo crece. La revisión de código atrapa algunos. Producción encuentra el resto, normalmente como una acumulación lenta y silenciosa de solicitudes atascadas.

## Contexto y fuerzas

- **Las secciones críticas tienen muchas salidas.** Los `return` anticipados, las excepciones lanzadas, las promesas rechazadas y los `break` de bucles salen todos de la sección.
- **Un candado fugado es una caída silenciosa.** Nada se cae; las solicitudes simplemente esperan hasta que algo agota su tiempo de espera, y la causa está lejos del síntoma.
- **Liberar dos veces también es un error.** Con algunos candados corrompe el estado o libera un candado que ahora tiene otro.
- **El emparejamiento manual no escala.** Emparejar a mano cada adquisición con una liberación es fácil de hacer mal durante el mantenimiento, no durante la primera escritura.
- **El alcance del candado debería ser visible.** Quienes leen necesitan ver de un vistazo qué sentencias se ejecutan bajo el candado.
- **El lenguaje debe cooperar.** El modismo depende de una construcción que ejecute la limpieza de forma determinista al salir del alcance.

## Solución

Define un guardián cuya creación adquiere el candado y cuya disposición lo libera. Declara el guardián al inicio de la sección crítica usando una construcción que el lenguaje garantiza limpiar al salir del alcance: el destructor de un objeto en la pila en C++, `Drop` en Rust, una sentencia `with` en Python, una declaración `using` en C# y en el JavaScript y el TypeScript modernos. El alcance del bloque se vuelve el alcance del candado.

Los participantes son:

- **Candado**: el mecanismo de sincronización subyacente, como un mutex, un [Candado de lectura-escritura](../candado-de-lectura-escritura/) o un semáforo.
- **Guardián**: un objeto pequeño que adquiere el candado cuando se crea y lo libera en su gancho de limpieza. Recuerda si todavía tiene el candado, así que una liberación doble es inofensiva.
- **Sección crítica**: el bloque en el que vive el guardián.

En TypeScript 5.2 y posteriores, el guardián implementa `Disposable` (un método `[Symbol.dispose]()`), y la sección crítica lo declara con `using`. El compilador convierte eso en el equivalente de un `try`/`finally` que dispone del guardián en cada salida. Si liberar el candado en sí requiere trabajo asíncrono, por ejemplo, un candado consultivo de base de datos, el guardián implementa `AsyncDisposable` en su lugar y escribes `await using`.

## Estructura

```mermaid
sequenceDiagram
    participant Caller
    participant Section as Critical section (block)
    participant Guard
    participant Lock
    Caller->>Section: enter block
    Section->>Lock: lock()
    Lock-->>Section: Guard (lock held)
    Section->>Section: work, may return or throw
    Section->>Guard: [Symbol.dispose]() at scope exit
    Guard->>Lock: release, or hand over to next waiter
    Section-->>Caller: result or exception
```

El bloque le pide un guardián al candado y lo guarda en una declaración `using`. Pase lo que pase adentro, salir del bloque llama al método de disposición del guardián, que libera el candado o se lo entrega directamente al siguiente que espera. Quien llama ve el resultado o la excepción originales, sin cambios.

## Ejemplo

Primero, un mutex asíncrono cuyo método `lock` devuelve un guardián. Los que esperan se forman en orden, y al liberar, la propiedad pasa directo al siguiente que espera, así que ningún recién llegado puede colarse en medio.

```typescript
export class AsyncMutex {
  private locked = false;
  private readonly waiters: Array<() => void> = [];

  async lock(): Promise<Disposable> {
    if (this.locked) {
      await new Promise<void>((resolve) => this.waiters.push(resolve));
    } else {
      this.locked = true;
    }
    let held = true;
    return {
      [Symbol.dispose]: () => {
        if (!held) return; // a second release is a no-op
        held = false;
        const next = this.waiters.shift();
        if (next) next(); // ownership passes directly to the next waiter
        else this.locked = false;
      },
    };
  }

  get isLocked(): boolean {
    return this.locked;
  }
}

// One mutex per key, so reservations for different SKUs do not wait on each other.
export class KeyedMutex {
  private readonly mutexes = new Map<string, AsyncMutex>();

  for(key: string): AsyncMutex {
    let mutex = this.mutexes.get(key);
    if (!mutex) {
      mutex = new AsyncMutex();
      this.mutexes.set(key, mutex);
    }
    return mutex;
  }
}
```

Ahora el servicio de reservas. La sección crítica es el cuerpo de `reserve`, y la declaración `using` le ata el candado:

```typescript
export class OutOfStockError extends Error {
  constructor(readonly sku: string, readonly requested: number, readonly onHand: number) {
    super(`${sku}: requested ${requested}, only ${onHand} on hand`);
    this.name = "OutOfStockError";
  }
}

export interface StockMovement {
  sku: string;
  delta: number;
  orderId: string;
  at: Date;
}

export interface StockStore {
  getOnHand(sku: string): Promise<number>;
  setOnHand(sku: string, onHand: number): Promise<void>;
  appendMovement(movement: StockMovement): Promise<void>;
}

export class InventoryService {
  private readonly locks = new KeyedMutex();

  constructor(private readonly store: StockStore) {}

  async reserve(sku: string, quantity: number, orderId: string): Promise<number> {
    if (quantity <= 0) throw new RangeError("quantity must be positive"); // no lock needed yet

    using guard = await this.locks.for(sku).lock();

    const onHand = await this.store.getOnHand(sku);
    if (onHand < quantity) throw new OutOfStockError(sku, quantity, onHand); // guard released
    const remaining = onHand - quantity;
    await this.store.setOnHand(sku, remaining); // if this rejects, guard released
    await this.store.appendMovement({ sku, delta: -quantity, orderId, at: new Date() });
    return remaining; // guard released after the return value is computed
  }
}
```

Para revisar que aguanta, ejecuta una ráfaga de reservas concurrentes contra un almacén en memoria que simula latencia de red en cada llamada:

```typescript
class SlowMemoryStore implements StockStore {
  readonly movements: StockMovement[] = [];
  constructor(private readonly levels: Map<string, number>) {}

  private latency(): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, Math.random() * 20));
  }
  async getOnHand(sku: string): Promise<number> {
    await this.latency();
    return this.levels.get(sku) ?? 0;
  }
  async setOnHand(sku: string, onHand: number): Promise<void> {
    await this.latency();
    this.levels.set(sku, onHand);
  }
  async appendMovement(movement: StockMovement): Promise<void> {
    await this.latency();
    this.movements.push(movement);
  }
}

const store = new SlowMemoryStore(new Map([["LAMP-ARC-01", 5]]));
const inventory = new InventoryService(store);

const attempts = Array.from({ length: 8 }, (_, i) => inventory.reserve("LAMP-ARC-01", 1, `ord-${2000 + i}`));
const results = await Promise.allSettled(attempts);

const sold = results.filter((r) => r.status === "fulfilled").length;
console.log({ sold, rejected: results.length - sold, onHand: await store.getOnHand("LAMP-ARC-01") });
// { sold: 5, rejected: 3, onHand: 0 }
```

Quita la línea `using` y ejecútalo de nuevo: varias reservas leen la misma cantidad, `sold` sube a 8 y el almacén todavía dice que queda algo de existencia. Con el guardián en su lugar, exactamente cinco tienen éxito y los tres rechazos liberan el candado al salir, así que nadie espera para siempre. El nombre de la variable `guard` nunca se vuelve a mencionar, y ese es el punto: el único trabajo de la declaración es ser dueña del candado durante el resto del bloque.

Para comparar, `using` se compila más o menos a esto, que es lo que tendrías que escribir, correctamente, cada vez sin él:

```typescript
async function reserveManually(mutex: AsyncMutex, work: () => Promise<number>): Promise<number> {
  const guard = await mutex.lock();
  try {
    return await work();
  } finally {
    guard[Symbol.dispose]();
  }
}
```

## Cuándo usarlo

- Cualquier sección crítica que tenga más de una salida, incluidas las que pueden lanzar errores o rechazarse.
- Código asíncrono donde una secuencia de leer, revisar y escribir abarca un `await` y otras tareas tocan el mismo estado.
- Código multihilo en lenguajes con limpieza determinista (C++, Rust, C#, Python, Java con `synchronized` o try-with-resources).
- Código que mantendrán personas distintas de quien lo escribió, es decir, casi todo el código.
- Cualquier recurso con operaciones emparejadas de adquirir y liberar, no solo los candados: descriptores de archivo, transacciones de base de datos, semáforos, arrendamientos de conexiones.

## Cuándo no usarlo

- Cuando el candado debe sobrevivir al bloque que lo adquirió, por ejemplo, un candado que se pasa entre callbacks o que se retiene a lo largo de varias solicitudes. La liberación basada en el alcance lo soltaría demasiado pronto; gestiona esa vida de forma explícita y cuidadosa, o rediseña.
- Cuando necesitas bloqueo mano sobre mano (bloquear A, bloquear B, liberar A, bloquear C), donde los candados se liberan en un orden distinto del que se tomaron. Los alcances anidados no pueden expresar eso.
- Cuando el estado se protege entre procesos o máquinas. Un mutex local del proceso no hace nada por dos instancias del servicio; usa una transacción de base de datos, concurrencia optimista o un [Candado distribuido](../candado-distribuido/).
- En lenguajes o entornos de ejecución sin limpieza determinista al salir del alcance, donde los finalizadores se ejecutan en un momento desconocido. Usa `try`/`finally` o una función de orden superior «con candado» en su lugar.
- Cuando un candado es la herramienta equivocada del todo: los diseños con un solo escritor, los datos inmutables o el paso de mensajes pueden eliminar la necesidad de bloquear.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| El candado se libera en cada camino de salida, incluidas las excepciones y los `return` anticipados | El alcance del candado es igual al alcance del bloque, que puede ser más amplio que el estado que necesita protección |
| El alcance del candado es visible en la sangría del código | Esconde la liberación, así que quienes leen pueden no notar cuánto tiempo se retiene un candado |
| Elimina el código repetitivo de `try`/`finally` | No ayuda con los interbloqueos, el orden de los candados ni con retener un candado durante E/S lenta |
| La liberación doble se vuelve inofensiva cuando el guardián registra el estado | Requiere soporte del lenguaje (`using`, destructores, `with`) y, en JavaScript, un entorno de ejecución con `Symbol.dispose` o un polyfill |
| Funciona para cualquier recurso emparejado de adquirir y liberar | Liberar antes, antes de que termine el bloque, necesita un método explícito o un bloque anidado extra |

La tensión central está entre la seguridad y la precisión. Atar el candado a un bloque hace la liberación automática y correcta, pero también hace del bloque la unidad de bloqueo, y los bloques tienden a crecer. Un guardián declarado al inicio de una función de 60 líneas retiene el candado durante las 60 líneas, incluida la llamada de registro y la actualización de métricas que nunca lo necesitaron. Mantén pequeñas las secciones críticas: calcula lo que puedas antes de tomar el guardián, e introduce un bloque anidado o una función auxiliar cuando solo una parte de una función necesite el candado.

## Notas de implementación

- **Haz idempotente la liberación.** El guardián debería registrar si todavía tiene el candado, como hace `held` arriba. Una liberación anticipada explícita seguida de la salida del alcance entonces no hace daño.
- **No dejes que el guardián escape.** Devolver un guardián, guardarlo en un campo o capturarlo en un callback rompe la garantía del alcance.
- **Cuidado con el `await` dentro del candado.** Cada `await` bajo un guardián alarga el tiempo que esperan las otras tareas. Obtén los datos de solo lectura que necesitas antes de adquirir el candado cuando la corrección lo permita.
- **Cuidado con el interbloqueo consigo mismo.** Un candado no reentrante tomado por un método que luego llama a otro método que toma el mismo candado espera para siempre. La [Interfaz segura para hilos](../interfaz-segura-para-hilos/) es la cura estándar.
- **Prepara las herramientas.** TypeScript necesita la versión 5.2 o posterior y la biblioteca `esnext.disposable` (o una biblioteca de ECMAScript más nueva que la incluya). Cuando el entorno de ejecución no tiene `using` nativo, TypeScript lo compila a `try`/`finally`, pero `Symbol.dispose` todavía debe existir en tiempo de ejecución. Con `noUnusedLocals` activado, el compilador señala un guardián que nunca se lee; ponle un guion bajo al inicio de su nombre (`_guard`) para indicar que la declaración existe solo por su alcance.
- **Limpia los candados por clave.** Un `KeyedMutex` que nunca olvida las claves crece con el número de SKUs vistos. Quita el mutex de una clave cuando esté desbloqueado y no tenga a nadie esperando si el espacio de claves es grande.
- **Prueba los caminos infelices.** Escribe pruebas que lancen errores, devuelvan antes y se rechacen dentro de la sección crítica, y luego afirma que quien llama después adquiere el candado pronto.

## Usos conocidos

- `std::lock_guard`, `std::scoped_lock` y `std::unique_lock` de C++ adquieren un mutex en sus constructores y lo liberan en sus destructores.
- `Mutex::lock` de Rust devuelve un `MutexGuard`; los datos protegidos solo se alcanzan a través del guardián, y soltarlo desbloquea el mutex.
- Los bloques `synchronized` de Java y la sentencia `lock` de C# liberan el monitor en cada salida, incluidas las excepciones.
- `threading.Lock` de Python admite la sentencia `with`, que libera el candado cuando sale el bloque.
- La plantilla `ACE_Guard` del framework ACE es el ejemplo original del modismo en POSA2.
- TypeScript 5.2 introdujo las declaraciones `using` y `await using` para los objetos que implementan `Symbol.dispose` y `Symbol.asyncDispose`.

## Patrones relacionados

- [La adquisición de recursos es inicialización](../la-adquisición-de-recursos-es-inicialización/): el modismo general; el bloqueo con alcance es su aplicación a los candados.
- [Bloqueo con estrategia](../bloqueo-con-estrategia/): hace intercambiable el tipo de candado que adquiere un guardián, para que un componente pueda ejecutarse con un candado real o sin candado.
- [Interfaz segura para hilos](../interfaz-segura-para-hilos/): decide *dónde* van los guardianes (solo en los métodos públicos) para evitar el interbloqueo consigo mismo y el bloqueo redundante.
- [Objeto monitor](../objeto-monitor/): un objeto cuyos métodos sincronizados usan cada uno un candado con alcance, más variables de condición para esperar.
- [Candado de lectura-escritura](../candado-de-lectura-escritura/): un candado con guardianes separados para lectura y escritura, cada uno usable con este modismo.
- [Bloqueo implícito](../bloqueo-implícito/): mueve la adquisición del candado a una capa de framework para que el código de aplicación no pueda olvidarla, la misma meta a un grano más grueso.
- [Candado distribuido](../candado-distribuido/): lo que necesitas cuando el estado se comparte entre procesos, adonde un guardián local del proceso no llega.

## Referencias y lecturas adicionales

- Douglas C. Schmidt, Michael Stal, Hans Rohnert y Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000. La entrada canónica de catálogo. <https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/>
- Douglas C. Schmidt, «Strategized Locking, Thread-safe Interface, and Scoped Locking: Patterns and Idioms for Simplifying Multi-threaded C++ Components», *C++ Report*, 1999. <https://www.dre.vanderbilt.edu/~schmidt/PDF/locking-patterns.pdf>
- Bjarne Stroustrup, *The C++ Programming Language*, 4.ª edición, Addison-Wesley, 2013. Explica la gestión de recursos mediante constructores y destructores.
- Equipo de TypeScript, «TypeScript 5.2 release notes», sección sobre las declaraciones `using` y la gestión explícita de recursos. <https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-2.html>
- MDN Web Docs, «using». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/using>
- cppreference.com, «std::lock_guard». <https://en.cppreference.com/w/cpp/thread/lock_guard>
- Documentación de la biblioteca estándar de Rust, «MutexGuard». <https://doc.rust-lang.org/std/sync/struct.MutexGuard.html>
- Microsoft, «The lock statement», referencia del lenguaje C#. <https://learn.microsoft.com/en-us/dotnet/csharp/language-reference/statements/lock>
- Wikipedia, «Lock (computer science)». <https://en.wikipedia.org/wiki/Lock_(computer_science)>
