---
title: Espera activa
slug: espera-activa
category: anti-patterns
kind: anti-pattern
summary: El código espera una condición verificándola una y otra vez en un bucle cerrado, quemando tiempo de procesador y dejando sin recursos al trabajo que espera.
aliases:
  - Bucle ocupado
  - Giro
  - Sondeo cerrado
  - Busy Waiting
  - Busy-looping
  - Spinning
  - Tight polling
tags:
  - concurrency
  - performance
  - asynchronous-programming
  - resource-usage
related:
  - suspensión-con-guarda
  - consumidor-por-sondeo
  - consumidor-dirigido-por-eventos
  - observador
  - retroceso-exponencial-con-fluctuación
  - objeto-monitor
  - bucle-de-eventos
  - tormenta-de-reintentos
---
# Espera activa

## Resumen

La espera activa consiste en verificar una condición repetidamente en un bucle, sin ceder el control, hasta que pasa a ser verdadera: «¿ya está el archivo? ¿ya está libre el cerrojo? ¿ya terminó el trabajo?». El código que espera no hace nada útil, y sin embargo consume todo ese tiempo un núcleo del procesador, una conexión a la base de datos o una cuota de API. En un entorno de ejecución de un solo hilo como JavaScript puede ser peor, porque bloquea el mismo [bucle de eventos](https://en.wikipedia.org/wiki/Event_loop) que habría hecho verdadera la condición, así que la espera nunca termina.

## También conocido como

Bucle ocupado, giro o espera giratoria. El artículo de Wikipedia sobre la [espera activa](https://en.wikipedia.org/wiki/Busy_waiting) cubre la visión de los sistemas operativos. Cuando la verificación va por la red («consulta el endpoint de estado lo más rápido posible»), la gente a menudo lo llama sondeo cerrado. Un [spinlock](https://en.wikipedia.org/wiki/Spinlock) es una forma deliberada y acotada de espera activa, que se discute en «Cuándo usarlo».

## Síntomas

- **Un bucle cuyo cuerpo solo verifica y repite.** `while (!ready) {}`, `while (Date.now() < until) {}` o `for (;;) { if (await isDone()) break; }` sin nada en medio.
- **Un núcleo fijo al 100 % mientras está «inactivo».** El proceso muestra un uso completo de CPU (unidad central de procesamiento) durante periodos en los que debería estar esperando.
- **Una interfaz de usuario congelada o un servidor que no responde.** En un navegador o en un proceso de Node.js, un giro síncrono bloquea el renderizado, los temporizadores y las solicitudes entrantes.
- **Avalanchas de solicitudes contra tus propias dependencias.** Los endpoints de estado, las tablas de colas o los almacenes de objetos reciben miles de solicitudes idénticas por minuto de un puñado de clientes que esperan.
- **Esperas que tardan más bajo carga.** Los hilos que esperan compiten por los mismos núcleos que los hilos trabajadores a los que esperan, así que cuanto más esperan, más lento es el trabajo.
- **Pausas hechas a mano.** Una «pausa» implementada como un bucle que lee el reloj hasta que pasa suficiente tiempo.
- **Respuestas ralentizadas o limitadas por tasa.** Errores HTTP 429 (Too Many Requests) de un proveedor cuya API solo usas para verificar el estado de un trabajo.

## Causas

- **No hay mecanismo de notificación, o no saber que existe.** Si el productor no tiene forma de avisar «terminé», el sondeo es la única opción, y el sondeo más simple no tiene pausa.
- **Traducir «espera hasta X» de forma literal.** Un bucle que verifica X es la transcripción más directa del requisito.
- **No entender el entorno de ejecución.** Los desarrolladores acostumbrados a los hilos con apropiación escriben un giro en JavaScript y esperan que otro hilo cambie el indicador; no hay otro hilo.
- **Miedo a la latencia.** Añadir una pausa parece hacer el sistema más lento, así que la pausa se deja en cero.
- **Pruebas que pasan en la máquina del desarrollador.** Con una sola persona usuaria y un portátil inactivo, la CPU desperdiciada es invisible.
- **Copiar código de bajo nivel en contextos de alto nivel.** Un giro que tiene sentido en un kernel durante unos cientos de nanosegundos se copia en código de aplicación que espera segundos.

## Consecuencias

- **Capacidad y coste desperdiciados.** Cada núcleo que gira es un núcleo que no hace trabajo real. En la infraestructura en la nube lo pagas directamente; en portátiles y teléfonos lo pagas en duración de batería y en calor.
- **Inanición e inversión de prioridades.** Un hilo de alta prioridad que gira sobre un cerrojo que tiene un hilo de baja prioridad puede impedir que el dueño se ejecute, así que el cerrojo nunca se libera. Este es el riesgo clásico de la [inversión de prioridades](https://en.wikipedia.org/wiki/Priority_inversion).
- **Interbloqueo en entornos de ejecución de un solo hilo.** En JavaScript, un giro síncrono nunca puede observar un cambio hecho por un callback, porque los callbacks solo se ejecutan después de que el giro devuelve el control.
- **Carga autoinfligida sobre los servicios compartidos.** El sondeo cerrado convierte a unos cuantos clientes que esperan en una denegación de servicio contra la base de datos o la API que sondean, y cuando ese servicio se hace lento, el sondeo se convierte en una [Tormenta de reintentos](../tormenta-de-reintentos/).
- **Mala escalabilidad.** Los que esperan escalan de forma lineal con la carga y consumen recursos cambie algo o no.
- **Acoplamiento oculto a los tiempos.** El código que «funciona» porque un giro casualmente dura lo suficiente se rompe en hardware más rápido o más lento.

## Ejemplo

Un servicio de informes le pide a un almacén de datos exportar un informe grande, y después espera a que el archivo exportado aparezca en el almacenamiento de objetos antes de enviar por correo un enlace de descarga.

```typescript
interface ObjectStore {
  exists(key: string): Promise<boolean>;
  signedUrl(key: string, ttlSeconds: number): Promise<string>;
}
interface Warehouse { startExport(reportId: string, targetKey: string): Promise<void> }
interface Mailer { send(to: string, subject: string, body: string): Promise<void> }

export class ReportExporter {
  constructor(
    private readonly warehouse: Warehouse,
    private readonly store: ObjectStore,
    private readonly mailer: Mailer,
  ) {}

  async exportAndNotify(reportId: string, recipient: string): Promise<void> {
    const key = `exports/${reportId}.csv.gz`;
    await this.warehouse.startExport(reportId, key);

    // Busy wait: thousands of storage requests per minute until the file lands.
    const deadline = Date.now() + 15 * 60_000;
    while (!(await this.store.exists(key))) {
      if (Date.now() > deadline) throw new Error(`export ${reportId} timed out`);
    }

    const url = await this.store.signedUrl(key, 24 * 3600);
    await this.mailer.send(recipient, "Your report is ready", url);
  }
}

// A "sleep" elsewhere in the same codebase, used between batch retries.
export function pause(ms: number): void {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    // Blocks the event loop: no requests, timers, or I/O run meanwhile.
  }
}
```

El `await` dentro del bucle significa que el bucle de eventos no está bloqueado por completo, así que el bug es fácil de pasar por alto en una revisión. Pero cada iteración dispara una solicitud nueva al almacenamiento en cuanto devuelve la anterior. Una exportación que tarda cinco minutos genera decenas de miles de llamadas a `exists`, cada una facturable y cada una contada contra los límites de solicitudes del proveedor de almacenamiento. Ejecuta cincuenta exportaciones en el pico de fin de mes y el cliente de almacenamiento empieza a recibir errores de limitación, que hacen más lentas todas las demás partes del sistema que usan el mismo bucket.

La función `pause` es peor: es un giro puro de CPU. Mientras se ejecuta, el proceso de Node.js no puede atender una verificación de salud, así que el orquestador puede decidir que el proceso está muerto y reiniciarlo a mitad de un lote.

## Solución refactorizada

La mejor corrección es dejar de preguntar y empezar a recibir avisos. Cuando eso es imposible, pregunta con educación: con una pausa, un intervalo creciente, una fecha límite y una forma de cancelar.

**Prefiere una notificación.** Muchos almacenes de objetos pueden publicar un evento cuando se crea un objeto, y muchos sistemas de trabajos llaman a un [Webhook](../webhook/) o publican un mensaje cuando termina un trabajo. El código que espera entonces se suscribe en lugar de sondear, que es la forma del [Consumidor dirigido por eventos](../consumidor-dirigido-por-eventos/). Dentro de un proceso, un `EventEmitter` y `events.once` te dan lo mismo.

```typescript
import { EventEmitter, once } from "node:events";

// Fed by an object-created notification from storage (queue consumer not shown).
export const storageEvents = new EventEmitter();

export async function waitForObject(key: string, signal: AbortSignal): Promise<void> {
  for (;;) {
    const [createdKey] = (await once(storageEvents, "object-created", { signal })) as [string];
    if (createdKey === key) return;
  }
}
```

**Cuando debas sondear, sondea con retroceso.** Si el productor no ofrece notificación, usa un bucle de [Consumidor por sondeo](../consumidor-por-sondeo/) que duerma entre verificaciones, haga crecer el intervalo, añada fluctuación para que muchos que esperan no se sincronicen y respete una fecha límite mediante un `AbortSignal`.

```typescript
import { setTimeout as sleep } from "node:timers/promises";

interface PollOptions { initialDelayMs: number; maxDelayMs: number; signal: AbortSignal }

export async function pollUntil(check: () => Promise<boolean>, opts: PollOptions): Promise<void> {
  let delay = opts.initialDelayMs;
  while (!(await check())) {
    const jittered = delay / 2 + Math.random() * (delay / 2);
    await sleep(jittered, undefined, { signal: opts.signal }); // throws AbortError on timeout
    delay = Math.min(delay * 2, opts.maxDelayMs);
  }
}

export class ReportExporter {
  constructor(
    private readonly warehouse: Warehouse,
    private readonly store: ObjectStore,
    private readonly mailer: Mailer,
  ) {}

  async exportAndNotify(reportId: string, recipient: string): Promise<void> {
    const key = `exports/${reportId}.csv.gz`;
    await this.warehouse.startExport(reportId, key);

    await pollUntil(() => this.store.exists(key), {
      initialDelayMs: 2_000,
      maxDelayMs: 30_000,
      signal: AbortSignal.timeout(15 * 60_000),
    });

    const url = await this.store.signedUrl(key, 24 * 3600);
    await this.mailer.send(recipient, "Your report is ready", url);
  }
}

// Usage
// await new ReportExporter(warehouse, store, mailer).exportAndNotify("rpt-2026-11", "finance@example.com");
```

Una exportación de cinco minutos ahora cuesta unas veinte solicitudes al almacenamiento en lugar de decenas de miles, y el bucle de eventos se queda libre todo el tiempo. El intervalo creciente sigue el mismo razonamiento que el [Retroceso exponencial con fluctuación](../retroceso-exponencial-con-fluctuación/) para los reintentos.

**Reemplaza las pausas por giro con temporizadores reales.** `await sleep(ms)` de `node:timers/promises` le cede el control al bucle de eventos. En los worker threads que comparten memoria, `Atomics.wait` bloquea un worker de forma eficiente hasta que otro hilo llama a `Atomics.notify`, sin quemar CPU.

**Entre hilos, usa una condición, no un indicador.** En los lenguajes multihilo la herramienta estándar es una [variable de condición](https://en.wikipedia.org/wiki/Condition_variable) dentro de un [monitor](https://en.wikipedia.org/wiki/Monitor_(synchronization)): el hilo que espera duerme hasta que otro hilo avisa que el estado cambió. Ese es el patrón de [Suspensión con guarda](../suspensión-con-guarda/), y el [Objeto monitor](../objeto-monitor/) lo empaqueta. Las colas bloqueantes, los semáforos, los latches y los futuros son versiones de más alto nivel de la misma idea.

## Cuándo usarlo

Girar es una técnica legítima en unos cuantos lugares acotados, donde la espera esperada es más corta que el coste de dormirse y volver a despertar:

- **Spinlocks en kernels y entornos de ejecución.** En un multiprocesador, sobre un cerrojo que se retiene por unas docenas de instrucciones es más barato girar que bloquearse, porque un cambio de contexto cuesta más que la espera. Los kernels de sistemas operativos y las bibliotecas sin cerrojos usan esto de forma deliberada.
- **Candados adaptativos que giran brevemente y después se bloquean.** Muchas implementaciones de mutex de los entornos de ejecución giran por un tiempo corto y acotado antes de aparcar el hilo, obteniendo lo mejor de ambos.
- **Código de hardware y embebido.** Esperar unos microsegundos a un registro de un dispositivo cuando no hay interrupción, o en un microcontrolador sin nada más que ejecutar, es una técnica normal.
- **Sistemas de latencia ultrabaja con núcleos dedicados.** Algunos sistemas de trading y de procesamiento de paquetes fijan un hilo a un núcleo y sondean una cola de forma continua, cambiando un núcleo entero por el menor tiempo de reacción posible. Esta es una decisión de capacidad deliberada, no un accidente.

En cada caso el giro está acotado, medido y se ejecuta donde nada más necesita el núcleo.

## Cuándo no usarlo

- **En JavaScript y otros entornos de ejecución de un solo hilo con bucle de eventos.** Un giro síncrono bloquea el único hilo, y un bucle asíncrono cerrado inunda lo que sea que verifica.
- **Cuando la espera esperada es de milisegundos o más.** Cualquier cosa que involucre E/S (entrada/salida), una red u otro proceso debería bloquearse o suscribirse, no girar.
- **Cuando la verificación llama a un servicio compartido o medido.** Sondear una API o una base de datos sin pausa cuesta dinero y capacidad para todos.
- **Cuando el productor te puede notificar.** Usa la notificación. El sondeo es la alternativa, y el sondeo ocupado nunca es la alternativa correcta.
- **En hardware con batería o compartido.** Los teléfonos, los portátiles y los servidores multiinquilino pagan por los ciclos desperdiciados.
- **Cuando hay más esperando que núcleos.** Los hilos que giran compiten con los hilos que esperan.

## Patrones relacionados

- [Suspensión con guarda](../suspensión-con-guarda/): la forma correcta dentro de un proceso de esperar una condición, durmiendo hasta que se reciba un aviso.
- [Objeto monitor](../objeto-monitor/): agrupa un cerrojo y variables de condición para que la espera sea segura y eficiente.
- [Consumidor por sondeo](../consumidor-por-sondeo/): el sondeo bien hecho, con intervalos y límites; la espera activa es el sondeo sin el intervalo.
- [Consumidor dirigido por eventos](../consumidor-dirigido-por-eventos/) y [Observador](../observador/): reemplazan el preguntar con el recibir avisos.
- [Retroceso exponencial con fluctuación](../retroceso-exponencial-con-fluctuación/): la misma técnica de intervalo creciente aplicada a los reintentos.
- [Bucle de eventos](../bucle-de-eventos/): el modelo de ejecución que un giro síncrono bloquea por completo.
- [Tormenta de reintentos](../tormenta-de-reintentos/): un pariente cercano a nivel de sistema, donde muchos clientes reintentan demasiado rápido y amplifican una caída.

## Referencias y lecturas adicionales

- Wikipedia, «Busy waiting». <https://en.wikipedia.org/wiki/Busy_waiting>
- Wikipedia, «Spinlock». <https://en.wikipedia.org/wiki/Spinlock>
- Maurice Herlihy y Nir Shavit, *The Art of Multiprocessor Programming*, Morgan Kaufmann, 2008. Los capítulos sobre spinlocks y contención explican cuándo vale la pena girar y cuándo no.
- Abraham Silberschatz, Peter Baer Galvin y Greg Gagne, *Operating System Concepts*, Wiley. Los capítulos sobre sincronización de procesos hablan de la espera activa en los semáforos y los spinlocks.
- Doug Lea, *Concurrent Programming in Java: Design Principles and Patterns*, 2.ª edición, Addison-Wesley, 1999. Cubre los métodos con guarda y wait/notify como alternativa a girar.
- Douglas C. Schmidt, Michael Stal, Hans Rohnert y Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000. Describe Monitor Object y patrones de sincronización relacionados.
- Documentación de Node.js, «Events: events.once». <https://nodejs.org/api/events.html>
- MDN Web Docs, «Atomics.wait()». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Atomics/wait>
