---
title: Proactor
slug: proactor
category: concurrency
kind: pattern
summary: Inicia las operaciones de E/S de forma asíncrona, deja que el sistema operativo o el entorno de ejecución las realice, y despacha un manejador de finalización con el resultado cuando cada una termina.
aliases:
  - Despacho basado en finalización
  - Proactor
  - Completion-based dispatching
tags:
  - posa2
  - asynchronous-io
  - event-handling
  - networking
related:
  - reactor
  - token-de-finalización-asíncrona
  - aceptador-conector
  - bucle-de-eventos
  - objeto-activo
  - mitad-síncrono-mitad-asíncrono
  - líder-seguidores
  - futuro-y-promesa
---
# Proactor

## Resumen

El proactor estructura un programa guiado por eventos alrededor de la *finalización* de las operaciones asíncronas en lugar de su *disponibilidad*. La aplicación inicia una lectura, escritura, aceptación o conexión, entrega un búfer y un manejador de finalización, y sigue adelante. Otro componente (el kernel, un driver o un pool de hilos del entorno de ejecución) hace la E/S real, encola un evento de finalización cuando termina, y un despachador llama al manejador con el resultado.

## También conocido como

Despacho basado en finalización (Completion-based dispatching). Quienes conocen Windows a menudo dicen «el modelo IOCP», por los I/O completion ports, que implementan el patrón en el sistema operativo.

## Intención

Permitir que un programa atienda muchas operaciones de E/S concurrentes con pocos hilos separando tres asuntos: iniciar las operaciones de larga duración, realizarlas y procesar sus resultados. La aplicación nunca se bloquea en la E/S, y nunca tiene que hacer la E/S ella misma después de que se le diga que un descriptor está listo.

## Problema

Imagina un proceso nocturno en una empresa de pagos que importa archivos de facturas de socios regionales. Cada región deja un archivo CSV grande en un volumen compartido, y el importador tiene que analizar cada línea, sumar los importes y señalar las filas mal formadas. Algunos archivos son de unos cuantos kilobytes; el europeo es de varios gigabytes en un montaje de red lento.

La primera versión lee cada archivo de forma síncrona, uno después del otro. Es simple y terriblemente lenta: la CPU está ocioso mientras el disco y la red trabajan, y un montaje lento detiene a todas las demás regiones. La segunda versión arranca un hilo por archivo. Eso ayuda, hasta que los socios se multiplican, el número de hilos sube a cientos, y los totales y las listas de errores compartidos necesitan candados que nadie probó bien.

Un [Reactor](../reactor/) es el siguiente paso habitual para los sockets: esperar a que un descriptor esté *listo* y luego leer de él sin bloquearse. Los archivos regulares no encajan en ese modelo. Los sistemas operativos típicamente presentan un archivo regular como siempre legible, así que una revisión de disponibilidad no te dice nada y la lectura todavía se bloquea en el disco. Lo que el importador realmente quiere es decir «lee los siguientes 64 KiB de este archivo en este búfer y avísame cuando termines», y luego seguir analizando el trozo que acaba de llegar. Eso es la [E/S asíncrona](https://en.wikipedia.org/wiki/Asynchronous_I/O), y el proactor es la estructura para construir una aplicación encima de ella.

## Contexto y fuerzas

- **La E/S domina el tiempo de ejecución.** El programa pasa la mayor parte de su tiempo esperando discos, redes o dispositivos, no calculando.
- **Los hilos no son gratis.** Cada hilo cuesta memoria para su pila, tiempo del planificador y el coste de los [cambios de contexto](https://en.wikipedia.org/wiki/Context_switch), y el estado compartido entre hilos necesita candados.
- **La disponibilidad no siempre está disponible ni tiene sentido.** Los archivos regulares, algunos dispositivos y algunas plataformas ofrecen notificación de finalización pero ninguna notificación útil de disponibilidad.
- **La plataforma puede ya hacer el trabajo.** Los I/O completion ports de Windows, io_uring de Linux y los pools de hilos de los entornos de ejecución pueden realizar operaciones en tu nombre e informar de los resultados.
- **La lógica de la aplicación debería mantenerse secuencial donde se pueda.** El análisis, la validación y la contabilidad son más fáciles de escribir cuando solo se ejecuta un manejador a la vez.
- **El control invertido es difícil de leer.** Dividir una tarea lógica en una cadena de manejadores de finalización dispersa su estado y hace incómodos los errores y la cancelación.

## Solución

Divide cada tarea limitada por E/S en una *iniciación* y una *finalización*. La aplicación inicia una operación asíncrona, pasando todo lo que la operación necesita (descriptor, búfer, offset) y un manejador de finalización. Un procesador de operaciones asíncronas realiza la operación de forma independiente del hilo de la aplicación. Cuando termina, pone un evento de finalización (resultado, error, bytes transferidos y el manejador o un token que lo identifica) en una cola de finalización. El proactor toma los eventos de esa cola y despacha cada uno a su manejador. Los manejadores normalmente inician la siguiente operación antes de retornar, lo que mantiene lleno el pipeline.

Los participantes son:

- **Descriptor**: el archivo, socket o dispositivo sobre el que trabaja la operación.
- **Operación asíncrona**: una lectura, escritura, aceptación o conexión que se ejecuta sin bloquear a quien llama.
- **Procesador de operaciones asíncronas**: el agente que realiza las operaciones, normalmente el kernel o un pool de hilos del entorno de ejecución.
- **Manejador de finalización**: código de aplicación que procesa el resultado de una operación y a menudo inicia la siguiente.
- **Cola de eventos de finalización**: donde las operaciones terminadas esperan a ser despachadas.
- **Proactor** (el despachador de finalizaciones): ejecuta el bucle que toma los eventos de finalización y llama a sus manejadores.
- **Iniciador**: el código de aplicación que arranca las operaciones. Un manejador de finalización a menudo también es un iniciador.

La diferencia clave con un Reactor es el momento en que la aplicación obtiene el control. Un Reactor te llama cuando *puedes* hacer E/S sin bloquearte, y entonces tú la haces. Un Proactor te llama cuando la E/S *ya se hizo*, y tú solo procesas el resultado. El [Bucle de eventos](../bucle-de-eventos/) de un entorno de ejecución de JavaScript es el mecanismo general de despacho sobre el que puede ejecutarse cualquiera de los dos patrones.

## Estructura

```mermaid
sequenceDiagram
    participant App as Initiator / Handler
    participant Proc as Async Operation Processor
    participant Q as Completion Queue
    participant P as Proactor
    App->>Proc: read(handle, buffer, offset, handler)
    Note over App: returns immediately
    Proc->>Proc: performs I/O in the background
    Proc->>Q: enqueue completion (bytes, error, handler)
    P->>Q: dequeue next completion
    P->>App: handler(result)
    App->>Proc: read(next offset, handler)
```

El iniciador arranca una operación y retorna de inmediato. El procesador hace el trabajo a su propio ritmo. Cuando el resultado está listo cae en la cola de finalización, y el bucle del proactor lo recoge y llama al manejador en el hilo de la aplicación. El manejador procesa el resultado y típicamente arranca la siguiente operación, así que el importador siempre tiene una lectura en vuelo por archivo mientras analiza el trozo que ya tiene.

## Ejemplo

Node.js ya se comporta como un Proactor para las llamadas al sistema de archivos: `fs.read` le entrega el trabajo al pool de hilos de [libuv](https://en.wikipedia.org/wiki/Libuv) y llama a tu callback cuando la lectura termina. El ejemplo de abajo hace explícitos los roles, con su propia cola de finalización y su propio despachador, para que puedas ver a cada participante y agregar instrumentación o reglas de orden en un solo punto. El dominio es el importador de facturas del problema.

```typescript
import { open, read, close } from "node:fs";

type OperationResult<T> = { ok: true; value: T } | { ok: false; error: Error };
type CompletionHandler<T> = (result: OperationResult<T>) => void;

// The completion dispatcher: one loop, one handler at a time.
export class Proactor {
  private readonly completions: Array<() => void> = [];
  private outstanding = 0;
  private wake: (() => void) | null = null;

  operationStarted(): void {
    this.outstanding++;
  }

  // Called by the asynchronous operation processor when an operation finishes.
  complete<T>(handler: CompletionHandler<T>, result: OperationResult<T>): void {
    this.outstanding--;
    this.completions.push(() => handler(result));
    this.wake?.();
    this.wake = null;
  }

  async run(): Promise<void> {
    while (this.outstanding > 0 || this.completions.length > 0) {
      const dispatch = this.completions.shift();
      if (!dispatch) {
        await new Promise<void>((resolve) => (this.wake = resolve));
        continue;
      }
      try {
        dispatch();
      } catch (error) {
        console.error("completion handler failed", error);
      }
    }
  }
}

export interface ReadCompletion {
  bytesRead: number;
  buffer: Buffer;
}

// Wraps the handle; every method initiates an operation and returns immediately.
export class AsyncFile {
  private constructor(private readonly fd: number, private readonly proactor: Proactor) {}

  static open(path: string, proactor: Proactor, handler: CompletionHandler<AsyncFile>): void {
    proactor.operationStarted();
    open(path, "r", (error, fd) =>
      proactor.complete(handler, error ? { ok: false, error } : { ok: true, value: new AsyncFile(fd, proactor) }),
    );
  }

  read(buffer: Buffer, position: number, handler: CompletionHandler<ReadCompletion>): void {
    this.proactor.operationStarted();
    read(this.fd, buffer, 0, buffer.length, position, (error, bytesRead) =>
      this.proactor.complete(handler, error ? { ok: false, error } : { ok: true, value: { bytesRead, buffer } }),
    );
  }

  close(handler: CompletionHandler<void>): void {
    this.proactor.operationStarted();
    close(this.fd, (error) => this.proactor.complete(handler, error ? { ok: false, error } : { ok: true, value: undefined }));
  }
}
```

El importador es un conjunto de manejadores de finalización que comparten el estado de un objeto. Cada manejador procesa un resultado e inicia el siguiente paso:

```typescript
export interface ImportSummary {
  path: string;
  invoices: number;
  totalCents: number;
  rejectedLines: number[];
  error?: string;
}

export class InvoiceFileImport {
  private file: AsyncFile | null = null;
  private position = 0;
  private lineNumber = 0;
  private carry = "";
  private readonly decoder = new TextDecoder("utf-8");
  private readonly buffer = Buffer.alloc(64 * 1024);
  private readonly summary: ImportSummary;

  constructor(
    path: string,
    private readonly proactor: Proactor,
    private readonly onDone: (summary: ImportSummary) => void,
  ) {
    this.summary = { path, invoices: 0, totalCents: 0, rejectedLines: [] };
  }

  start(): void {
    AsyncFile.open(this.summary.path, this.proactor, this.opened);
  }

  private readonly opened: CompletionHandler<AsyncFile> = (result) => {
    if (!result.ok) return this.finish(result.error);
    this.file = result.value;
    this.file.read(this.buffer, this.position, this.chunkRead);
  };

  private readonly chunkRead: CompletionHandler<ReadCompletion> = (result) => {
    if (!result.ok) return this.finish(result.error);
    const { bytesRead, buffer } = result.value;
    if (bytesRead === 0) {
      this.consume(this.decoder.decode() + "\n"); // flush the last partial line
      return this.finish();
    }
    this.position += bytesRead;
    // Decode before the next read reuses the buffer.
    this.consume(this.decoder.decode(buffer.subarray(0, bytesRead), { stream: true }));
    this.file?.read(this.buffer, this.position, this.chunkRead);
  };

  private consume(text: string): void {
    const lines = (this.carry + text).split("\n");
    this.carry = lines.pop() ?? "";
    for (const line of lines) {
      this.lineNumber++;
      if (this.lineNumber === 1 || line.trim() === "") continue; // header or blank
      const [invoiceId, customerId, amount] = line.split(",");
      const cents = Number(amount);
      if (!invoiceId || !customerId || !Number.isInteger(cents)) {
        this.summary.rejectedLines.push(this.lineNumber);
        continue;
      }
      this.summary.invoices++;
      this.summary.totalCents += cents;
    }
  }

  private finish(error?: Error): void {
    if (error) this.summary.error = error.message;
    const report = () => this.onDone(this.summary);
    if (this.file) this.file.close(report);
    else report();
  }
}
```

El uso arranca una importación por archivo regional y luego ejecuta el despachador hasta que cada operación haya terminado:

```typescript
const proactor = new Proactor();
const files = ["inbox/invoices-eu.csv", "inbox/invoices-us.csv", "inbox/invoices-apac.csv"];

for (const path of files) {
  new InvoiceFileImport(path, proactor, (summary) => {
    const status = summary.error ? `failed: ${summary.error}` : "ok";
    console.log(`${summary.path}: ${summary.invoices} invoices, ${summary.totalCents} cents, ${status}`);
  }).start();
}

await proactor.run();
```

Tres archivos regionales se leen de forma concurrente, el disco y la red hacen su trabajo en paralelo, y aun así cada línea del código de análisis se ejecuta en un hilo, un manejador a la vez, sin candados. El archivo pequeño termina primero; el grande mantiene una sola lectura de 64 KiB en vuelo hasta terminar. Fíjate también en que el manejador decodifica el búfer antes de arrancar la siguiente lectura. Mientras una operación está en vuelo, su búfer le pertenece al procesador de operaciones, y tocarlo es una carrera de datos.

## Cuándo usarlo

- El programa está limitado por E/S y debe gestionar muchas operaciones concurrentes (archivos, sockets, dispositivos) con un número pequeño y fijo de hilos.
- La plataforma ofrece E/S eficiente basada en finalización, como los I/O completion ports de Windows, io_uring de Linux o un entorno de ejecución que realiza la E/S en un pool en segundo plano.
- Necesitas acceso asíncrono a archivos regulares, donde la notificación de disponibilidad no tiene sentido.
- Quieres que la lógica propia de la aplicación se ejecute en un solo hilo, o en un pool pequeño, mientras la E/S avanza en paralelo.
- Estás construyendo un framework de redes portable que debería usar el mecanismo nativo más rápido en cada sistema operativo.

## Cuándo no usarlo

- La carga de trabajo está limitada por CPU. La E/S asíncrona no hace más rápido el cálculo; usa un [Pool de hilos](../pool-de-hilos/) o la [Bifurcación-unión](../bifurcación-unión/) en su lugar.
- Un puñado de conexiones o archivos, atendidos por código bloqueante directo con unos cuantos hilos, es lo bastante rápido. La versión bloqueante es mucho más fácil de leer y depurar.
- La plataforma solo ofrece notificación de disponibilidad para los descriptores que te importan y emular la finalización agregaría una capa sin beneficio. Un [Reactor](../reactor/) es más simple ahí.
- Tu lenguaje ya te da `async`/`await` sobre un entorno de ejecución basado en finalización. Construye sobre el entorno de ejecución en lugar de escribir tu propio despachador; el patrón sigue siendo útil como modelo mental.
- Las operaciones deben estar estrictamente ordenadas y fuertemente acopladas. Encadenarlas mediante manejadores de finalización gana poco frente al código secuencial.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Alta concurrencia con pocos hilos, así que menos memoria y menos cambios de contexto | El flujo de control está invertido y dividido entre manejadores, lo que es más difícil de leer y depurar |
| La lógica de la aplicación puede ejecutarse en un solo hilo y sin candados | Los búferes y los manejadores deben mantenerse vivos y sin tocar hasta que la operación termine |
| Funciona para archivos regulares y dispositivos donde la disponibilidad no tiene sentido | La cancelación y los tiempos de espera son incómodos: una operación en vuelo puede terminar después de que te diste por vencido |
| Desacopla el mecanismo de concurrencia del código de la aplicación | El soporte de los sistemas operativos varía, y la emulación sobre APIs de disponibilidad cuesta rendimiento |
| Un solo despachador es un punto natural para métricas, orden y prioridades | Un manejador lento retrasa todas las demás finalizaciones detrás de él |

La tensión central está entre el rendimiento y la comprensibilidad. El proactor exprime al máximo el hardware al nunca esperar, pero lo paga convirtiendo un procedimiento en línea recta en una máquina de estados repartida entre callbacks. La mayoría del código moderno resuelve esto manteniendo el Proactor en el fondo de la pila y presentándolo hacia arriba como [Futuro y promesa](../futuro-y-promesa/) o `async`/`await`, lo que restaura un código de apariencia secuencial mientras el entorno de ejecución todavía despacha las finalizaciones. Escribe manejadores de finalización explícitos solo donde necesites el control: en frameworks, drivers y caminos críticos.

## Notas de implementación

- **Cuida la propiedad de los búferes.** Un búfer que se pasa a una operación asíncrona no debe leerse, escribirse, liberarse ni reutilizarse hasta que llegue la finalización. Asigna uno por operación, o reutiliza uno solo después de que su manejador de finalización haya terminado con él, como hace el ejemplo.
- **Identifica las finalizaciones de forma barata.** El evento de finalización debe llevar de vuelta al manejador y al estado correctos. El patrón [Token de finalización asíncrona](../token-de-finalización-asíncrona/) describe cómo: el iniciador pasa un valor opaco que el procesador devuelve sin tocar.
- **Mantén cortos los manejadores.** El despachador ejecuta un manejador a la vez. Mueve el cálculo pesado a un pool de workers, y publica su resultado de vuelta como otra finalización. [Mitad síncrono, mitad asíncrono](../mitad-síncrono-mitad-asíncrono/) describe esa división.
- **Decide el modelo de hilos.** Un hilo ejecutando el despachador te da manejadores sin candados. Varios hilos sacando de la misma completion port escalan mejor en máquinas multinúcleo, pero entonces los manejadores necesitan sincronización, y [Líder/seguidores](../líder-seguidores/) se vuelve relevante.
- **Planifica para la cancelación.** Una operación cancelada todavía puede terminar, con un error o con datos. Los manejadores deben soportar llegar después de que su dueño se dio por vencido.
- **La emulación es común.** Bibliotecas como libuv y Boost.Asio presentan una interfaz al estilo Proactor en todas partes, usando completion ports en Windows y APIs de disponibilidad más trabajo interno en otros sistemas.
- **Prueba con un procesador falso.** Si el procesador de operaciones es una interfaz, las pruebas pueden terminar las operaciones en cualquier orden, incluido fuera de orden y con errores, sin tocar un disco real.

## Usos conocidos

- Los I/O completion ports de Windows: el kernel es el procesador de operaciones asíncronas y la completion port es la cola de la que sacan los hilos.
- io_uring de Linux: las aplicaciones envían operaciones a un anillo de envío y recogen los resultados de un anillo de finalización.
- Boost.Asio y el `ACE_Proactor` del framework ACE presentan el patrón a los programas de C++ entre plataformas.
- `AsynchronousSocketChannel` y `AsynchronousFileChannel` de NIO.2 de Java reciben un `CompletionHandler` al que se llama cuando una operación termina.
- libuv, la biblioteca debajo de Node.js, ejecuta las operaciones del sistema de archivos en un pool de hilos y notifica las finalizaciones al bucle de eventos; en Windows también usa completion ports para los sockets.

## Patrones relacionados

- [Reactor](../reactor/): el hermano basado en disponibilidad; te dice cuándo puedes hacer E/S, mientras que el Proactor te dice cuándo la E/S ya se hizo.
- [Token de finalización asíncrona](../token-de-finalización-asíncrona/): cómo una finalización encuentra el camino de vuelta al manejador y al estado correctos.
- [Aceptador-conector](../aceptador-conector/): establece las conexiones y crea los manejadores de servicio, a menudo encima de un Proactor.
- [Bucle de eventos](../bucle-de-eventos/): el bucle de despacho general del que el despachador de finalizaciones de un Proactor es una instancia.
- [Objeto activo](../objeto-activo/): también desacopla la invocación de la ejecución, pero para llamadas a métodos arbitrarios en un hilo dedicado en lugar de para la E/S.
- [Mitad síncrono, mitad asíncrono](../mitad-síncrono-mitad-asíncrono/): combina una capa de E/S asíncrona como un Proactor con hilos worker síncronos.
- [Líder/seguidores](../líder-seguidores/): una forma de dejar que varios hilos compartan de forma eficiente una sola fuente de finalizaciones.
- [Futuro y promesa](../futuro-y-promesa/): la abstracción de más alto nivel que la mayoría de los lenguajes ponen encima de los manejadores de finalización.

## Referencias y lecturas adicionales

- Douglas C. Schmidt, Michael Stal, Hans Rohnert y Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000. La entrada canónica de catálogo para Proactor. <https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/>
- Irfan Pyarali, Tim Harrison, Douglas C. Schmidt y Thomas D. Jordan, «Proactor: An Object Behavioral Pattern for Demultiplexing and Dispatching Handlers for Asynchronous Events», 4.ª conferencia Pattern Languages of Programming (PLoP), 1997. <https://www.dre.vanderbilt.edu/~schmidt/PDF/proactor.pdf>
- Microsoft, «I/O Completion Ports», documentación de Win32. <https://learn.microsoft.com/en-us/windows/win32/fileio/i-o-completion-ports>
- Linux man-pages, «io_uring(7)». <https://man7.org/linux/man-pages/man7/io_uring.7.html>
- Documentación de libuv, «Design overview». <https://docs.libuv.org/en/v1.x/design.html>
- Documentación de Boost.Asio, «The Proactor Design Pattern: Concurrency Without Threads». <https://www.boost.org/doc/libs/release/doc/html/boost_asio/overview/core/async.html>
- Oracle, API de Java SE, «CompletionHandler». <https://docs.oracle.com/javase/8/docs/api/java/nio/channels/CompletionHandler.html>
- Wikipedia, «Proactor pattern». <https://en.wikipedia.org/wiki/Proactor_pattern>
