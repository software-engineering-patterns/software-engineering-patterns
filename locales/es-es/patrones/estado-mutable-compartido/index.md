---
title: Estado mutable compartido
slug: estado-mutable-compartido
category: anti-patterns
kind: anti-pattern
summary: Datos que varios hilos, tareas o solicitudes concurrentes pueden leer y cambiar sin un dueño claro ni coordinación, lo que produce carreras, actualizaciones perdidas y bugs difíciles de reproducir.
aliases:
  - Estado compartido sin sincronizar
  - Estado global compartido
  - Shared Mutable State
  - Unsynchronized Shared State
  - Shared Global State
tags:
  - concurrency
  - state-management
  - thread-safety
  - immutability
related:
  - datos-mutables
  - datos-globales
  - objeto-inmutable
  - modelo-de-actores
  - objeto-monitor
  - copia-en-escritura
  - control-de-concurrencia-optimista
  - singleton
---
# Estado mutable compartido

## Resumen

El estado mutable compartido son datos que más de un flujo de control concurrente puede alcanzar y cambiar: hilos en un servicio de Java, funciones `async` que se solapan en Node.js, solicitudes atendidas por el mismo proceso, workers que comparten memoria. Cada pieza es razonable por sí sola; la combinación es el problema. Cuando dos flujos leen y escriben los mismos datos sin coordinación, el resultado depende de los tiempos, así que obtienes actualizaciones perdidas, objetos actualizados a medias y datos de una persona usuaria que se filtran en la solicitud de otra.

## También conocido como

Estado compartido sin sincronizar, estado global compartido. La comunidad de Rust resume la regla que viola como «aliasing XOR mutability»: un valor puede tener muchos lectores o un escritor, nunca ambos a la vez. Brian Goetz y sus coautores enuncian la misma idea al principio de *Java Concurrency in Practice* (2006): cuando varios hilos acceden a una variable de estado mutable sin sincronización, el programa está roto, y lo arreglas no compartiendo la variable, haciéndola inmutable o sincronizando cada acceso.

Esta entrada trata del riesgo de concurrencia. Los olores de código vecinos [Datos mutables](../datos-mutables/) y [Datos globales](../datos-globales/) del *Refactoring* de Fowler describen los mismos ingredientes en código de un solo hilo, donde el coste es sobre todo de comprensión: no puedes saber quién cambió un valor. El estado mutable compartido es en lo que se convierten esos olores una vez que dos cosas se ejecutan al mismo tiempo.

## Síntomas

- **Heisenbugs.** Fallos que desaparecen cuando añades logs o conectas un depurador, porque eso cambia los tiempos. El término es un juego de palabras con el principio de incertidumbre de Heisenberg; ver [Heisenbug](https://en.wikipedia.org/wiki/Heisenbug).
- **Actualizaciones perdidas y totales imposibles.** El inventario pasa a ser negativo, los contadores cuentan de menos, dos clientes obtienen el mismo asiento, un saldo está desfasado exactamente por una transacción.
- **Datos de la persona usuaria equivocada.** Una respuesta contiene el nombre de otro inquilino o el ID de otra solicitud, normalmente bajo carga.
- **Problemas solo bajo carga o en producción.** Todo funciona en una ejecución local de una sola persona usuaria y se rompe con 50 solicitudes concurrentes.
- **Pruebas intermitentes alrededor de la concurrencia.** Pruebas que pasan solas y fallan en paralelo, o que fallan una vez de cada cien ejecuciones. Ver [Prueba intermitente](../prueba-intermitente/).
- **Bloqueos defensivos por todas partes.** Código salpicado de `synchronized` o de llamadas a mutex que nadie puede justificar, más los interbloqueos y la contención que provocan.
- **Variables `let` a nivel de módulo o singletons mutables** que guardan datos por solicitud como «la persona usuaria actual», «el inquilino actual» o «la transacción actual».

## Causas

- **Tratar la concurrencia como algo de último momento.** El código escrito para un llamador a la vez después lo ejecuta un pool de hilos, un framework web asíncrono o un entorno serverless que reutiliza instancias.
- **La comodidad de las globales.** Un mapa a nivel de módulo o un [Singleton](../singleton/) es el lugar más fácil para guardar datos en caché o esconder «la solicitud actual», y funciona perfectamente en una demo.
- **Malentender el entorno de ejecución.** «JavaScript tiene un solo hilo, así que no hay carreras» es verdad a medias. JavaScript no tiene carreras de datos sobre los objetos ordinarios, pero cada `await` es un punto donde se ejecutan otras tareas, así que una secuencia de verificar y después actuar que abarca un `await` es una [condición de carrera](https://en.wikipedia.org/wiki/Race_condition).
- **Aliasing.** Devolver un array o un mapa interno desde un método entrega una referencia mutable. El bliki de Fowler llama a la versión de un solo hilo un aliasing bug; con concurrencia se convierte en una carrera.
- **Verificar y después actuar, y leer-modificar-escribir.** «Si hay suficientes existencias, decreméntalas» y `count = count + 1` son dos o tres pasos que deben ocurrir como uno solo. Sin [atomicidad](https://en.wikipedia.org/wiki/Linearizability), otro flujo se puede colar en medio. Esta es la misma forma que el bug de seguridad de [tiempo de verificación a tiempo de uso](https://en.wikipedia.org/wiki/Time_of_check_to_time_of_use).
- **Escalar hacia fuera sin repensar el estado.** Una caché en memoria que era la fuente de verdad en un servidor está mal en el momento en que arranca una segunda instancia.

## Consecuencias

- **Datos corruptos.** Las actualizaciones perdidas y las invariantes inconsistentes llegan a la base de datos y al libro mayor, donde son caras de encontrar y de reparar.
- **Incidentes de seguridad y privacidad.** Los datos por solicitud en variables compartidas se filtran entre personas usuarias.
- **Defectos que no se pueden reproducir.** El bug depende de un intercalado específico, así que aparece en producción en el tráfico pico y nunca en la máquina de un desarrollador. Los costes de depuración son muy altos.
- **Miedo al cambio.** La gente tiene miedo de tocar código sobre el que no puede razonar, así que se calcifica.
- **Fallos relacionados con los bloqueos.** Arreglar las carreras a trozos con bloqueos introduce interbloqueos, inversión de prioridades y colapso del rendimiento bajo contención.
- **Escalado bloqueado.** No puedes ejecutar de forma segura más instancias ni más hilos, así que el trabajo de rendimiento se estanca.

## Ejemplo

Un servicio de entradas vende entradas de admisión general. Un middleware fija el cliente actual, y el código de reservas verifica las existencias, aplica una retención de pago y después decrementa las existencias.

```typescript
// tickets.ts
export interface PaymentHolds { hold(customerId: string, cents: number): Promise<string> }
export interface Reservation { holdId: string; customerId: string; sku: string; quantity: number }

const PRICE_CENTS = 5_000;
export const stock = new Map<string, number>([["GA-2030-06-01", 2]]);
export const reservations: Reservation[] = [];
let currentCustomerId = "anonymous";

// Called by request middleware before the handler runs.
export function setCurrentCustomer(id: string): void { currentCustomerId = id; }

export async function reserve(sku: string, quantity: number, payments: PaymentHolds): Promise<Reservation> {
  const available = stock.get(sku) ?? 0;
  if (available < quantity) throw new Error(`Sold out: ${sku}`);

  const holdId = await payments.hold(currentCustomerId, quantity * PRICE_CENTS); // other requests run here

  stock.set(sku, available - quantity);
  const reservation = { holdId, customerId: currentCustomerId, sku, quantity };
  reservations.push(reservation);
  return reservation;
}

export function allReservations(): Reservation[] { return reservations; } // hands out the live array
```

Dos solicitudes llegan casi juntas:

```typescript
import { allReservations, reserve, setCurrentCustomer, stock, type PaymentHolds } from "./tickets.js";

const payments: PaymentHolds = {
  async hold(customerId, cents) {
    await new Promise((r) => setTimeout(r, 20)); // network latency
    return `hold-${customerId}-${cents}`;
  },
};

setCurrentCustomer("alice");
const forAlice = reserve("GA-2030-06-01", 2, payments);
setCurrentCustomer("bob");
const forBob = reserve("GA-2030-06-01", 2, payments);

console.log(await Promise.all([forAlice, forBob]));
// [ { holdId: 'hold-alice-10000', customerId: 'bob', ... },
//   { holdId: 'hold-bob-10000',   customerId: 'bob', ... } ]
console.log(stock.get("GA-2030-06-01")); // 0, after selling 4 tickets out of 2

allReservations().length = 0; // any caller can wipe the live list
```

De una sola causa salen tres bugs distintos:

1. **Actualización perdida (sobreventa).** Las dos solicitudes leen `available = 2` antes de que cualquiera llegue a `stock.set`, así que las dos tienen éxito y las dos escriben 0. Se venden cuatro entradas para una sección del recinto que tiene dos.
2. **Fuga de contexto.** `currentCustomerId` se vuelve a leer después del `await`, cuando el middleware de Bob ya lo sobrescribió. La reserva pagada de Alice queda registrada a nombre de Bob.
3. **Aliasing.** `allReservations` devuelve el array interno, así que un endpoint de informes que ordena o vacía su resultado cambia los propios datos del servicio.

No hay hilos involucrados. El mismo código en Java o Go, con hilos reales, añadiría encima lecturas desgarradas y problemas de visibilidad de memoria.

## Solución refactorizada

Las tres correcciones de Goetz son el menú: no compartas, comparte solo datos inmutables, o coordina cada acceso. En la práctica las combinas. Dale a cada pieza de estado mutable un dueño, haz inmutable todo lo que cruza una frontera, y haz que cada verificación y actualización sea un solo paso atómico.

```typescript
// tickets.ts
export interface PaymentHolds { hold(customerId: string, cents: number): Promise<string> }
export interface Reservation {
  readonly holdId: string;
  readonly customerId: string;
  readonly sku: string;
  readonly quantity: number;
}
export interface RequestContext { readonly customerId: string }

const PRICE_CENTS = 5_000;

// Owns the counts. Every method is synchronous, so in JavaScript's event loop
// each call runs to completion with no other task interleaving.
export class Inventory {
  readonly #onHand: Map<string, number>;
  constructor(initial: Iterable<readonly [string, number]>) { this.#onHand = new Map(initial); }

  tryTake(sku: string, quantity: number): boolean {
    const available = this.#onHand.get(sku) ?? 0;
    if (available < quantity) return false;
    this.#onHand.set(sku, available - quantity);
    return true;
  }

  giveBack(sku: string, quantity: number): void {
    this.#onHand.set(sku, (this.#onHand.get(sku) ?? 0) + quantity);
  }

  snapshot(): ReadonlyMap<string, number> { return new Map(this.#onHand); }
}

export class TicketDesk {
  readonly #reservations: Reservation[] = [];
  constructor(private readonly inventory: Inventory, private readonly payments: PaymentHolds) {}

  // Context is a parameter, not a global, so it cannot change under us.
  async reserve(ctx: RequestContext, sku: string, quantity: number): Promise<Reservation> {
    if (!this.inventory.tryTake(sku, quantity)) throw new Error(`Sold out: ${sku}`);
    try {
      const holdId = await this.payments.hold(ctx.customerId, quantity * PRICE_CENTS);
      const reservation: Reservation = Object.freeze({ holdId, customerId: ctx.customerId, sku, quantity });
      this.#reservations.push(reservation);
      return reservation;
    } catch (err) {
      this.inventory.giveBack(sku, quantity); // compensate if the hold fails
      throw err;
    }
  }

  reservations(): readonly Reservation[] { return [...this.#reservations]; }
}
```

```typescript
import { Inventory, TicketDesk, type PaymentHolds } from "./tickets.js";

const payments: PaymentHolds = {
  async hold(customerId, cents) {
    await new Promise((r) => setTimeout(r, 20));
    return `hold-${customerId}-${cents}`;
  },
};

const desk = new TicketDesk(new Inventory([["GA-2030-06-01", 2]]), payments);
const results = await Promise.allSettled([
  desk.reserve({ customerId: "alice" }, "GA-2030-06-01", 2),
  desk.reserve({ customerId: "bob" }, "GA-2030-06-01", 2),
]);
console.log(results.map((r) => (r.status === "fulfilled" ? r.value.customerId : String(r.reason))));
// [ 'alice', 'Error: Sold out: GA-2030-06-01' ]
console.log(desk.reservations().length); // 1, and callers get a copy
```

Qué cambió:

- **Un dueño, operaciones atómicas.** `Inventory` es el único código que toca las cantidades, y `tryTake` verifica y decrementa en un solo paso síncrono. El `await` ahora está después de que las existencias ya se tomaron, con un `giveBack` compensatorio si el pago falla. En un lenguaje con hilos, la misma clase protegería sus métodos con un bloqueo, que es el patrón [Objeto monitor](../objeto-monitor/).
- **Sin contexto ambiental.** El cliente viaja como parámetro. Cuando pasar un parámetro por muchas capas no es práctico, usa un mecanismo por tarea como `AsyncLocalStorage` de Node o el almacenamiento local de hilo, nunca una variable de módulo.
- **Valores inmutables en la frontera.** Cada reserva es un [Objeto inmutable](../objeto-inmutable/) congelado, y las colecciones se devuelven como copias. Los llamadores pueden leer con libertad sin coordinación. Para las colecciones de mucha lectura, la [Copia en escritura](../copia-en-escritura/) da la misma garantía sin copiar en cada lectura.

Esto arregla la carrera dentro de un proceso. Una vez que ejecutas dos instancias, las existencias en memoria están mal sin importar con cuánto cuidado las protejas, porque cada instancia tiene su propia copia. Mueve el estado compartido al sistema construido para coordinarlo, y haz que la actualización sea condicional:

```typescript
interface Sql { query(text: string, params: unknown[]): Promise<{ rowCount: number | null }> }

export async function tryTakeInDb(db: Sql, sku: string, quantity: number): Promise<boolean> {
  const result = await db.query(
    "UPDATE ticket_stock SET on_hand = on_hand - $1 WHERE sku = $2 AND on_hand >= $1",
    [quantity, sku],
  );
  return result.rowCount === 1;
}
```

La base de datos hace la verificación y el decremento como una sola sentencia atómica. Para las actualizaciones que necesitan leer primero, usa columnas de versión y el [Control de concurrencia optimista](../control-de-concurrencia-optimista/). Para el estado con invariantes complejas y muchos escritores, considera el [Modelo de actores](../modelo-de-actores/): un actor es dueño del estado y procesa los mensajes uno a la vez, así que el estado nunca se comparte, solo los mensajes.

## Cuándo usarlo

El estado mutable compartido a veces es la herramienta correcta, siempre que sea deliberado, tenga dueño y esté coordinado:

- **Estructuras de datos críticas para el rendimiento.** Las colas, las cachés y los contadores concurrentes dentro de los entornos de ejecución y de las bases de datos comparten memoria a propósito, construidos por especialistas con atómicos y un razonamiento cuidadoso sobre la ordenación de memoria (`java.util.concurrent` de Java es el ejemplo canónico). Usa estas bibliotecas en lugar de hacer las tuyas.
- **Trabajo numérico en paralelo.** Los workers que dividen un búfer grande en regiones disjuntas (por ejemplo, `SharedArrayBuffer` con `Atomics` en JavaScript) evitan copiar gigabytes de datos. Cada región sigue teniendo exactamente un escritor a la vez.
- **Configuración y cachés de todo el proceso, de lectura casi exclusiva**, que se escriben una vez al arrancar, o que se reemplazan por completo con un intercambio atómico de referencia, para que los lectores siempre vean una versión completa.
- **Herramientas y scripts de un solo hilo** donde nada se ejecuta de forma concurrente. Entonces tienes, como mucho, los olores más leves de [Datos mutables](../datos-mutables/) y [Datos globales](../datos-globales/).

## Cuándo no usarlo

- **Para datos por solicitud o por persona usuaria.** La persona usuaria actual, el inquilino, la configuración regional y la transacción pertenecen a parámetros o a un contexto local de la tarea, nunca a variables de módulo ni a singletons.
- **Cuando una verificación y una actualización abarcan un `await` o la liberación de un bloqueo.** Haz atómico el par o compensa el fallo.
- **Cuando los datos deben ser correctos entre instancias.** El estado en memoria de un servicio escalado de forma horizontal es, en el mejor de los casos, una caché; mantén la fuente de verdad en un almacén con transacciones o actualizaciones condicionales.
- **Cuando devuelves colecciones u objetos internos.** Devuelve copias o vistas inmutables.
- **Cuando no puedes nombrar al dueño.** Si nadie puede decir qué componente tiene permitido cambiar los datos, el diseño necesita un dueño antes que un bloqueo.

## Patrones relacionados

- [Datos mutables](../datos-mutables/): el olor de código de los datos que se cambian desde muchos lugares; el estado mutable compartido le añade concurrencia.
- [Datos globales](../datos-globales/): el olor de los datos alcanzables desde cualquier lugar, un portador común del estado mutable compartido.
- [Objeto inmutable](../objeto-inmutable/): el estado que no puede cambiar se puede compartir sin coordinación.
- [Modelo de actores](../modelo-de-actores/): evita compartir dándole a cada pieza de estado un dueño que procesa los mensajes de forma secuencial.
- [Objeto monitor](../objeto-monitor/): coordina el acceso protegiendo los métodos de un objeto con un bloqueo.
- [Copia en escritura](../copia-en-escritura/): permite que muchos lectores compartan un valor mientras los escritores trabajan sobre copias privadas.
- [Control de concurrencia optimista](../control-de-concurrencia-optimista/): detecta las actualizaciones en conflicto sobre datos compartidos en el momento de confirmar.
- [Singleton](../singleton/): un hogar frecuente del estado mutable compartido accidental.

## Referencias y lecturas adicionales

- Brian Goetz, Tim Peierls, Joshua Bloch, Joseph Bowbeer, David Holmes y Doug Lea, *Java Concurrency in Practice*, Addison-Wesley, 2006. La seguridad entre hilos, la atomicidad, la visibilidad y las tres formas de arreglar el compartir inseguro. <https://jcip.net/>
- Maurice Herlihy y Nir Shavit, *The Art of Multiprocessor Programming*, Morgan Kaufmann, 2008. La teoría de la linealizabilidad y de las estructuras de datos concurrentes.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. Los olores Mutable Data y Global Data. <https://refactoring.com/>
- Martin Fowler, «Aliasing Bug», martinfowler.com. <https://martinfowler.com/bliki/AliasingBug.html>
- Ben Moseley y Peter Marks, «Out of the Tar Pit», 2006. Argumenta que el estado mutable es la principal fuente de complejidad accidental.
- Steve Klabnik y Carol Nichols, *The Rust Programming Language*, capítulo «Fearless Concurrency». Cómo las reglas de propiedad evitan las carreras de datos en tiempo de compilación. <https://doc.rust-lang.org/book/ch16-00-concurrency.html>
- Documentación de Node.js, «Asynchronous context tracking» (`AsyncLocalStorage`). <https://nodejs.org/api/async_context.html>
- MDN Web Docs, «SharedArrayBuffer». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/SharedArrayBuffer>
- Wikipedia, «Thread safety». <https://en.wikipedia.org/wiki/Thread_safety>
