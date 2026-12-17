---
title: Memoria transaccional de software
slug: memoria-transaccional-de-software
category: concurrency
kind: pattern
summary: Agrupa las lecturas y escrituras de memoria compartida en transacciones que se confirman de forma atómica o se reintentan, en lugar de proteger la memoria con candados.
aliases:
  - STM
  - Memoria transaccional
  - Software Transactional Memory
  - Transactional memory
tags:
  - concurrency
  - transactions
  - lock-free
  - composability
related:
  - control-de-concurrencia-optimista
  - objeto-monitor
  - candado-de-lectura-escritura
  - modelo-de-actores
  - copia-en-escritura
  - unidad-de-trabajo
  - procesos-secuenciales-comunicantes
---
# Memoria transaccional de software

## Resumen

La memoria transaccional de software (STM, por sus siglas en inglés) lleva las transacciones al estilo de las bases de datos a las variables ordinarias en memoria. Envuelves un bloque de código en `atomically`, lees y escribes variables transaccionales especiales dentro de él, y el entorno de ejecución hace que todo el bloque parezca ocurrir en un solo instante. Si otra transacción cambió algo que leíste, la tuya se revierte y se vuelve a ejecutar, así que nunca escribes un candado y las operaciones atómicas pequeñas se componen en otras más grandes.

## También conocido como

STM. Memoria transaccional (TM, transactional memory) es el término general que también cubre las implementaciones en hardware como las Transactional Synchronization Extensions (TSX) de Intel.

## Intención

Permitir que quienes programan declaren qué operaciones deben ser atómicas, y dejar al entorno de ejecución la tarea de ejecutarlas de forma concurrente, detectar los conflictos y reintentar, para que el código concurrente correcto se componga como lo hace el código secuencial.

## Problema

Un servicio de entradas lleva el registro de los asientos por evento y de un monedero prepagado por cliente. Comprar entradas debe cargar al monedero y tomar los asientos juntos: nunca uno sin el otro. Un reembolso hace lo contrario, y una transferencia mueve asientos entre dos eventos cuando un espectáculo se reprograma.

Con candados, cada una de esas operaciones necesita adquirir varios candados. Si `buy` bloquea el monedero y luego el evento, y `reschedule` bloquea el evento y luego el monedero, dos llamadas concurrentes pueden [interbloquearse](https://en.wikipedia.org/wiki/Deadlock). Lo corriges con un orden global de candados, que cada persona desarrolladora debe recordar para siempre. Peor aún, los candados no se componen: tienes un `debit` correcto y seguro para hilos y un `takeSeats` correcto y seguro para hilos, pero llamar uno después del otro no es atómico, y no hay forma de combinarlos sin abrir ambos y reescribir su bloqueo.

El mismo problema existe en el código asíncrono de un solo hilo. Una compra que lee el monedero, hace `await` de una cotización de comisión y luego escribe el saldo nuevo puede intercalarse con otra compra en el `await`, y se pierde un cargo.

## Contexto y fuerzas

- **Atomicidad entre varias variables.** Los invariantes de negocio abarcan más de una pieza de estado.
- **Los candados no se componen.** Dos operaciones correctas basadas en candados combinadas no son automáticamente correctas, y el orden de los candados es una convención global que nadie hace cumplir.
- **Los candados gruesos matan la concurrencia.** Un candado grande es seguro y serializa todo.
- **Los conflictos suelen ser raros.** La mayoría de las operaciones concurrentes tocan datos distintos.
- **Esperar una condición es común.** «Bloquéate hasta que haya asientos disponibles» es difícil de expresar correctamente con candados y variables de condición.
- **Los efectos secundarios no se pueden deshacer.** Nada que salga de la memoria (E/S, llamadas de red) puede revertirlo el entorno de ejecución.

## Solución

Reemplaza las variables mutables compartidas con variables transaccionales (TVars, o refs) y permite tocarlas solo dentro de una transacción.

1. Una transacción registra cada variable que lee, junto con la versión que vio, en un **conjunto de lectura**, y almacena cada escritura en un **conjunto de escritura** sin tocar la memoria compartida.
2. Al confirmar, el entorno de ejecución **valida**: cada variable del conjunto de lectura todavía debe tener la versión que vio la transacción. Si es así, publica el conjunto de escritura de forma atómica e incrementa las versiones. Si no, descarta el conjunto de escritura y vuelve a ejecutar la transacción desde el principio.
3. Una transacción puede llamar a **retry** para decir «el estado todavía no está bien para mí». El entorno de ejecución la abandona y la vuelve a ejecutar solo después de que haya cambiado una de las variables que leyó, lo que reemplaza a las variables de condición.

Los participantes son:

- **Variable transaccional**: guarda un valor y un número de versión.
- **Transacción**: el conjunto de lectura, el conjunto de escritura y la versión de la instantánea con la que empezó.
- **Bloque atómico**: el código que se ejecuta como una transacción y puede volver a ejecutarse muchas veces.
- **Entorno de ejecución**: realiza la validación, la confirmación, el manejo de conflictos y los despertares para `retry`.

Esto es el [Control de concurrencia optimista](../control-de-concurrencia-optimista/) aplicado a la memoria, con soporte del lenguaje. Lo que agrega STM es la composición: cualquier función que recibe una transacción puede llamarse desde cualquier otra, y el trabajo combinado se confirma como uno solo. Tim Harris, Simon Marlow, Simon Peyton Jones y Maurice Herlihy mostraron en 2005 cómo `retry` y `orElse` hacen componibles incluso las operaciones bloqueantes.

## Estructura

```mermaid
flowchart TD
    Start([atomically]) --> Run[run block: reads logged, writes buffered]
    Run --> Retry{called retry?}
    Retry -- yes --> Wait[wait until a variable in the read set changes]
    Wait --> Start
    Retry -- no --> Validate{read set unchanged?}
    Validate -- no --> Start
    Validate -- yes --> Commit[publish write set, bump versions, wake waiters]
    Commit --> Done([return result])
```

Cada intento ejecuta el bloque contra una instantánea consistente, registrando las lecturas y almacenando las escrituras. Si el bloque pide reintentar, el entorno de ejecución lo estaciona hasta que cambie algo que leyó. Si no, el entorno de ejecución valida el conjunto de lectura. Un conflicto manda la transacción de vuelta al inicio con una instantánea fresca; un conjunto de lectura limpio deja que las escrituras almacenadas se vuelvan visibles todas a la vez.

## Ejemplo

Esta STM compacta usa un reloj de versiones global, en el espíritu del algoritmo Transactional Locking II (TL2). En JavaScript el paso de confirmación se ejecuta de forma síncrona, así que es atómico en el bucle de eventos sin ningún candado. Los conflictos interesantes vienen de las transacciones que abarcan puntos `await`.

```typescript
let globalClock = 0;

export class TVar<T> {
  version = 0;
  readonly waiters = new Set<() => void>();
  constructor(public value: T) {} // touch only through a Transaction
}

class ConflictSignal extends Error {}
class RetrySignal extends Error {}

export class Transaction {
  private readonly readVersion = globalClock;
  private readonly reads = new Map<TVar<unknown>, number>();
  private readonly writes = new Map<TVar<unknown>, unknown>();

  read<T>(tvar: TVar<T>): T {
    if (this.writes.has(tvar)) return this.writes.get(tvar) as T;
    // Changed since we started: reading it would mix two snapshots.
    if (tvar.version > this.readVersion) throw new ConflictSignal();
    this.reads.set(tvar, tvar.version);
    return tvar.value;
  }

  write<T>(tvar: TVar<T>, value: T): void {
    this.writes.set(tvar, value);
  }

  modify<T>(tvar: TVar<T>, change: (current: T) => T): void {
    this.write(tvar, change(this.read(tvar)));
  }

  retry(): never {
    throw new RetrySignal();
  }

  commit(): boolean {
    for (const [tvar, seen] of this.reads) if (tvar.version !== seen) return false;
    if (this.writes.size === 0) return true;
    const writeVersion = ++globalClock;
    const toWake = new Set<() => void>();
    for (const [tvar, value] of this.writes) {
      tvar.value = value;
      tvar.version = writeVersion;
      tvar.waiters.forEach((w) => toWake.add(w));
    }
    toWake.forEach((wake) => wake());
    return true;
  }

  waitForChange(signal?: AbortSignal): Promise<void> {
    if (this.reads.size === 0) throw new Error("retry() without reads would wait forever");
    return new Promise((resolve, reject) => {
      const vars = [...this.reads.keys()];
      const cleanup = () => {
        vars.forEach((v) => v.waiters.delete(wake));
        signal?.removeEventListener("abort", onAbort);
      };
      const wake = () => { cleanup(); resolve(); };
      const onAbort = () => { cleanup(); reject(signal?.reason); };
      if ([...this.reads].some(([v, seen]) => v.version !== seen)) return resolve();
      vars.forEach((v) => v.waiters.add(wake));
      signal?.addEventListener("abort", onAbort, { once: true });
    });
  }
}

export async function atomically<T>(
  block: (tx: Transaction) => T | Promise<T>,
  options: { maxConflicts?: number; signal?: AbortSignal } = {},
): Promise<T> {
  const maxConflicts = options.maxConflicts ?? 100;
  for (let conflicts = 0; conflicts < maxConflicts; ) {
    options.signal?.throwIfAborted();
    const tx = new Transaction();
    try {
      const result = await block(tx);
      if (tx.commit()) return result;
      conflicts++;
    } catch (error) {
      if (error instanceof ConflictSignal) conflicts++;
      else if (error instanceof RetrySignal) await tx.waitForChange(options.signal);
      else throw error; // business error: abort, nothing was written
    }
  }
  throw new Error(`transaction gave up after ${maxConflicts} conflicts`);
}
```

Las operaciones pequeñas reciben una transacción y se componen con libertad. `buyTickets` es atómica porque ambos auxiliares se ejecutan dentro de la misma transacción, y a ninguno de los dos le importa ni lo sabe.

```typescript
class InsufficientFundsError extends Error {}
class SoldOutError extends Error {}

function debit(tx: Transaction, wallet: TVar<number>, cents: number): void {
  const balance = tx.read(wallet);
  if (balance < cents) throw new InsufficientFundsError(`balance ${balance} < ${cents}`);
  tx.write(wallet, balance - cents);
}

function takeSeats(tx: Transaction, seats: TVar<number>, count: number): void {
  const available = tx.read(seats);
  if (available < count) throw new SoldOutError(`only ${available} seats left`);
  tx.write(seats, available - count);
}

const wallets = new Map([["cus_77", new TVar(20_000)], ["cus_91", new TVar(9_000)]]);
const concertSeats = new TVar(2);
const priceCents = 4_500;

async function buyTickets(customerId: string, count: number): Promise<number> {
  const wallet = wallets.get(customerId);
  if (!wallet) throw new Error(`unknown customer ${customerId}`);
  return atomically(async (tx) => {
    takeSeats(tx, concertSeats, count);
    const feeCents = await quoteServiceFee(count); // must be a pure, repeatable read
    const total = count * priceCents + feeCents;
    debit(tx, wallet, total);
    return total;
  });
}

// Waits (without polling) until a refund or a new release frees seats.
function waitForSeats(tx: Transaction, minimum: number): void {
  if (tx.read(concertSeats) < minimum) tx.retry();
}

const results = await Promise.allSettled([buyTickets("cus_77", 2), buyTickets("cus_91", 2)]);
// One purchase commits; the other reruns, sees 0 seats, and rejects with SoldOutError.

declare function quoteServiceFee(ticketCount: number): Promise<number>;
```

Ambas compras leen `concertSeats` en la versión 0 y luego se pausan en la cotización de comisión. La primera en reanudar confirma e incrementa la versión. La segunda falla la validación, se vuelve a ejecutar contra la instantánea nueva y lanza `SoldOutError`, dejando intacto el monedero. Un worker de lista de espera podría llamar a `atomically((tx) => { waitForSeats(tx, 2); takeSeats(tx, concertSeats, 2); })` y dormir hasta que aparezcan asientos.

## Cuándo usarlo

- Varias variables compartidas deben cambiar juntas, y las combinaciones de operaciones son abiertas.
- La contención es de baja a moderada: muchas transacciones se ejecutan de forma concurrente, pero rara vez tocan las mismas variables.
- Necesitas bloqueo componible, como «toma de esta cola, o si no de esa otra», lo que es incómodo con candados y variables de condición.
- Tu lenguaje o entorno de ejecución tiene soporte maduro de STM, como Haskell, Clojure o las bibliotecas de Scala.
- La corrección y la mantenibilidad importan más que exprimir el último nanosegundo.

## Cuándo no usarlo

- Las transacciones deben hacer E/S, enviar mensajes o llamar a servicios externos con efectos secundarios. Esos no se pueden revertir, y una nueva ejecución los repetiría.
- Unas cuantas variables están extremadamente calientes. Los conflictos constantes causan nuevas ejecuciones repetidas, trabajo desperdiciado y posible [inanición](https://en.wikipedia.org/wiki/Starvation_(computer_science)) de las transacciones largas; un candado o un solo dueño, como en el [Modelo de actores](../modelo-de-actores/), funciona mejor.
- El estado de todos modos es de un hilo o de un actor. El paso de mensajes evita compartir por completo.
- Tu entorno de ejecución no tiene STM y estarías haciendo la tuya para producción. Las sutilezas (opacidad, recuperación de memoria, justicia) son considerables.
- Los datos viven en una base de datos. Usa las transacciones de la base de datos o el [Control de concurrencia optimista](../control-de-concurrencia-optimista/) sobre las filas, no una capa en memoria que puede contradecirla.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| No hay interbloqueos por el orden de los candados | Trabajo desperdiciado cuando las transacciones chocan y se vuelven a ejecutar |
| Las operaciones atómicas se componen en operaciones atómicas más grandes | No hay E/S ni efectos secundarios irreversibles dentro de las transacciones |
| `retry` da bloqueo sin variables de condición | Costo de contabilidad en cada lectura y escritura |
| Los lectores y escritores de datos disjuntos se ejecutan completamente en paralelo | Las transacciones largas pueden morir de inanición bajo contención |
| El código declara qué debe ser atómico, no cómo bloquearlo | El rendimiento es más difícil de predecir que con candados |

La tensión central está entre la componibilidad y la previsibilidad. Los candados te dan control preciso sobre el costo y el orden, y se desmoronan cuando intentas combinarlos. STM te da composición y libertad frente a los interbloqueos, y a cambio aceptas nuevas ejecuciones cuyo costo depende de una contención que no puedes ver en el código. STM brilla en los lenguajes que pueden hacer cumplir la regla de «nada de efectos secundarios dentro de una transacción», que es por lo que el sistema de tipos de Haskell, donde las acciones `STM` no pueden realizar `IO`, la hizo tan exitosa ahí.

## Notas de implementación

- **Mantén las transacciones cortas y puras.** Haz la E/S antes o después. Si debes leer datos externos adentro, como hace la cotización de comisión, hazlo de forma idempotente y acepta que puede ejecutarse varias veces.
- **Garantiza instantáneas consistentes.** Una transacción que ve la mitad de las escrituras de otra puede ciclarse para siempre o dividir entre cero antes de que la validación la atrape. Un reloj de versiones global, como en el ejemplo, proporciona esta propiedad, llamada opacidad.
- **Guarda valores inmutables.** Un `TVar` que guarda un objeto mutable puede cambiarse sin que el entorno de ejecución lo note. Combínalo con la [Copia en escritura](../copia-en-escritura/) o con datos inmutables.
- **Acota las nuevas ejecuciones y agrega retroceso.** Bajo contención, retrocede entre intentos y muestra un error claro después de demasiados conflictos.
- **Cuidado con lo híbrido.** Mezclar estado protegido por STM con estado protegido por candados o sin protección reintroduce las carreras que eliminaste.
- **Prueba con conflictos forzados.** Inserta puntos `await` o retrasos aleatorios entre las lecturas y la confirmación para que ocurran nuevas ejecuciones en las pruebas.

## Usos conocidos

- El Glasgow Haskell Compiler (GHC) incluye STM en el paquete `stm`, con `TVar`, `retry` y `orElse`.
- Las refs y `dosync` de Clojure implementan una STM multiversión para los cambios coordinados a varias referencias.
- ZIO y Cats Effect proporcionan bibliotecas de STM para Scala.
- Los procesadores Intel TSX e IBM POWER implementaron memoria transaccional en hardware, y algunos entornos de ejecución la usaron para eludir candados.
- Investigadores llevaron STM a C++, Java y .NET; el STM.NET experimental de Microsoft se descontinuó, lo que en sí mismo es un dato útil sobre la dificultad en los lenguajes impuros.

## Patrones relacionados

- [Control de concurrencia optimista](../control-de-concurrencia-optimista/): el esquema general de leer, validar y escribir que STM aplica a las variables en memoria.
- [Objeto monitor](../objeto-monitor/): la alternativa basada en candados que protege un objeto a la vez y no se compone entre objetos.
- [Candado de lectura-escritura](../candado-de-lectura-escritura/): mejora la concurrencia de lectura para un recurso, pero todavía requiere un orden de candados entre varios.
- [Modelo de actores](../modelo-de-actores/): evita por completo la memoria compartida dándole un solo dueño a cada pieza de estado.
- [Procesos secuenciales comunicantes](../procesos-secuenciales-comunicantes/): coordina mediante canales en lugar de variables compartidas.
- [Copia en escritura](../copia-en-escritura/): mantiene inmutables con seguridad los valores guardados en las variables transaccionales.
- [Unidad de trabajo](../unidad-de-trabajo/): la contraparte empresarial que almacena los cambios a los objetos de dominio y los confirma juntos en una base de datos.

## Referencias y lecturas adicionales

- Nir Shavit y Dan Touitou, «Software Transactional Memory», *Proceedings of the 14th ACM Symposium on Principles of Distributed Computing (PODC)*, 1995. <https://doi.org/10.1145/224964.224987>
- Tim Harris, Simon Marlow, Simon Peyton Jones y Maurice Herlihy, «Composable Memory Transactions», *Proceedings of the 10th ACM SIGPLAN Symposium on Principles and Practice of Parallel Programming (PPoPP)*, 2005. <https://doi.org/10.1145/1065944.1065952>
- Maurice Herlihy y J. Eliot B. Moss, «Transactional Memory: Architectural Support for Lock-Free Data Structures», *Proceedings of the 20th Annual International Symposium on Computer Architecture (ISCA)*, 1993. <https://doi.org/10.1145/165123.165164>
- Dave Dice, Ori Shalev y Nir Shavit, «Transactional Locking II», *Distributed Computing (DISC 2006)*, Lecture Notes in Computer Science 4167, Springer, 2006.
- Simon Peyton Jones, «Beautiful Concurrency», en Andy Oram y Greg Wilson (editores), *Beautiful Code*, O'Reilly, 2007.
- Maurice Herlihy y Nir Shavit, *The Art of Multiprocessor Programming*, Morgan Kaufmann, 2008. Incluye un capítulo sobre la memoria transaccional.
- Calin Cascaval y colegas, «Software Transactional Memory: Why Is It Only a Research Toy?», *ACM Queue*, 2008.
- Documentación del paquete `stm` de Haskell. <https://hackage.haskell.org/package/stm>
- Documentación de Clojure, «Refs and Transactions». <https://clojure.org/reference/refs>
- Wikipedia, «Software transactional memory». <https://en.wikipedia.org/wiki/Software_transactional_memory>
