---
title: Principio de Hollywood
slug: principio-de-hollywood
category: principles
kind: principle
summary: "\"No nos llames, nosotros te llamamos\": deja que el framework o el componente de nivel superior decida cuándo se ejecuta tu código, en lugar de que tu código dirija el flujo."
aliases:
  - No nos llames
  - nosotros te llamamos
  - Hollywood Principle
  - Don't call us
  - we'll call you
tags:
  - frameworks
  - inversion-of-control
  - callbacks
  - object-oriented-design
related:
  - inversión-de-control
  - método-plantilla
  - inyección-de-dependencias
  - principio-de-inversión-de-dependencias
  - observador
  - plugin
  - bucle-de-eventos
  - ordena-no-preguntes
---
# Principio de Hollywood

## Resumen

El Principio de Hollywood se resume en la frase que un agente de casting le dice a un actor con esperanzas: «No nos llames, nosotros te llamamos». Los componentes de bajo nivel no se estiran hacia arriba para dirigir el sistema. En cambio, se ponen a disposición (implementando un gancho, registrando un manejador o sobrescribiendo un paso) y el componente de nivel superior los llama cuando es el momento. Es la cara cotidiana de la [inversión de control](https://en.wikipedia.org/wiki/Inversion_of_control), y es lo que separa un framework de una biblioteca.

## Enunciado

No nos llames, nosotros te llamamos. En términos de diseño: deja que los componentes de alto nivel controlen cuándo y cómo se invocan los componentes de bajo nivel, y evita que los componentes de bajo nivel llamen hacia arriba a los de alto nivel.

## Origen

La frase se usó para el software en el artículo de 1985 de Richard E. Sweet «The Mesa Programming Environment», que describe cómo el entorno de desarrollo Mesa de Xerox llamaba a las herramientas en lugar de que las herramientas dirigieran el entorno. Los toolkits de interfaces gráficas hicieron que la idea fuera familiar para cualquier programador: no escribes un bucle que consulta el ratón, registras un manejador de clics y el [Bucle de eventos](../bucle-de-eventos/) del toolkit lo llama.

El artículo de 1988 de Ralph Johnson y Brian Foote «Designing Reusable Classes» describió la misma inversión como la propiedad que define a los frameworks orientados a objetos: el framework tiene el flujo de control principal y llama a los métodos que aportan las aplicaciones. Martin Fowler rastrea el término «inversión de control» hasta ese artículo. El libro *Design Patterns* de Gamma, Helm, Johnson y Vlissides (1994) le dio al principio su público más amplio al nombrarlo en la discusión del [Método plantilla](../método-plantilla/): un método plantilla en una clase base llama a operaciones que las subclases sobrescriben, nunca al revés. *Head First Design Patterns* presentó después el Principio de Hollywood como un principio de diseño con nombre propio en ese mismo capítulo.

## Explicación

En el uso ordinario de una biblioteca, tu código está a cargo. Llamas a `parseCsv(text)`, obtienes un resultado y decides qué hacer después. El flujo de control va de tu código a la biblioteca y de vuelta.

El Principio de Hollywood invierte eso para un tipo particular de componente. Un framework es dueño del flujo: decide cuándo llega una solicitud, cuándo se ejecuta una prueba, cuándo se dispara un trabajo programado, cuándo se renderiza un componente. Tu código llena las partes que varían y espera a que lo llamen. Tres mecanismos comunes entregan la llamada:

- **Ganchos de subclase.** Una clase base define el algoritmo y llama a pasos abstractos o sobrescribibles, como en el Método plantilla.
- **Callbacks y manejadores.** Le pasas una función u objeto al framework, que lo llama ante un evento, como en el [Observador](../observador/) o en un [callback](https://en.wikipedia.org/wiki/Callback_(computer_programming)) registrado en un router HTTP.
- **Interfaces de ciclo de vida.** Implementas una interfaz como `start`, `stop` o `handle`, y un contenedor llama a esos métodos en un orden definido, como en las arquitecturas de [Plugin](../plugin/).

¿Por qué invertir el control? Porque las partes difíciles y repetidas de un programa suelen ser el flujo de control: la programación de tareas, los reintentos, la concurrencia, la gestión de errores, la liberación de recursos, el orden de los pasos del ciclo de vida. Si cada componente dirige su propio flujo, cada uno reimplementa esas partes, de forma un poco distinta. Cuando el framework es dueño del flujo y llama a los componentes, las partes difíciles se escriben una sola vez y cada componente las hereda.

Hay un segundo beneficio: la dirección de las dependencias. Un componente de bajo nivel que llama hacia arriba al framework debe conocer los detalles internos del framework, y el framework debe conocerlo a él, lo que crea un ciclo. Un componente de bajo nivel que solo implementa un gancho conoce una interfaz estrecha, y el framework conoce solo esa interfaz. Por eso el principio se menciona a menudo junto con el [Principio de inversión de dependencias](../principio-de-inversión-de-dependencias/), aunque son ideas distintas.

Vale la pena ser precisos con los vecinos, porque los términos suelen confundirse:

- **La inversión de control** es el fenómeno general: otra cosa decide cuándo se ejecuta tu código. La entrada de [Inversión de control](../inversión-de-control/) trata sus mecanismos. El Principio de Hollywood es la pauta de diseño que te pide construir los componentes de esta manera.
- **La [Inyección de dependencias](../inyección-de-dependencias/)** es una inversión más estrecha: otra cosa decide qué colaboradores recibe tu objeto. Invierte la creación y el cableado de las dependencias, no el flujo de las llamadas.
- **El [Principio de inversión de dependencias](../principio-de-inversión-de-dependencias/)** trata de la dirección de las dependencias en el código fuente (ambos lados dependen de abstracciones), no de quién llama a quién en tiempo de ejecución.

## Ejemplo

Una empresa de logística ejecuta docenas de trabajos programados en segundo plano: sincronizar las tarifas de las empresas de transporte, vencer los carritos abandonados, enviar recordatorios de envíos. En el primer diseño, cada trabajo dirige su propio bucle.

```typescript
// Each job controls its own flow: timing, locking, retries, logging.
async function syncCarrierRatesForever(): Promise<void> {
  while (true) {
    const lock = await acquireLock("sync-carrier-rates");
    if (lock) {
      try {
        await syncRates();
      } catch (e) {
        console.log("failed", e); // and no retry, unlike the cart job
      } finally {
        await lock.release();
      }
    }
    await new Promise((r) => setTimeout(r, 15 * 60_000));
  }
}

declare function acquireLock(name: string): Promise<{ release(): Promise<void> } | null>;
declare function syncRates(): Promise<void>;
```

Cada trabajo tiene una copia del bucle, de la gestión de bloqueos y de la gestión de errores, y cada copia es un poco distinta. Apagar limpiamente es imposible porque nadie puede detener los bucles.

Con el Principio de Hollywood, los trabajos solo declaran lo que hacen. Un ejecutor es dueño de la programación, los bloqueos, los reintentos, los tiempos límite, las métricas y el apagado, y llama a cada trabajo cuando le toca.

```typescript
interface JobContext {
  readonly runId: string;
  readonly signal: AbortSignal;
  log(message: string, fields?: Record<string, unknown>): void;
}

interface ScheduledJob {
  readonly name: string;
  readonly everyMs: number;
  readonly maxAttempts: number;
  run(context: JobContext): Promise<void>; // the only thing a job must provide
}

interface Lock { release(): Promise<void> }
interface LockService { tryAcquire(name: string, ttlMs: number): Promise<Lock | null> }

class JobRunner {
  #jobs: ScheduledJob[] = [];
  #timers = new Map<string, ReturnType<typeof setInterval>>();
  #shutdown = new AbortController();

  constructor(private readonly locks: LockService) {}

  register(job: ScheduledJob): void {
    this.#jobs.push(job);
  }

  start(): void {
    for (const job of this.#jobs) {
      const timer = setInterval(() => void this.#invoke(job), job.everyMs);
      this.#timers.set(job.name, timer);
    }
  }

  stop(): void {
    this.#shutdown.abort();
    for (const timer of this.#timers.values()) clearInterval(timer);
    this.#timers.clear();
  }

  // The framework calls the job; the job never calls the framework's control flow.
  async #invoke(job: ScheduledJob): Promise<void> {
    const lock = await this.locks.tryAcquire(job.name, job.everyMs);
    if (!lock) return; // another instance is running it

    const runId = crypto.randomUUID();
    const context: JobContext = {
      runId,
      signal: AbortSignal.any([this.#shutdown.signal, AbortSignal.timeout(job.everyMs)]),
      log: (message, fields) => console.log(JSON.stringify({ job: job.name, runId, message, ...fields })),
    };

    try {
      for (let attempt = 1; attempt <= job.maxAttempts; attempt++) {
        try {
          await job.run(context);
          context.log("succeeded", { attempt });
          return;
        } catch (error) {
          context.log("attempt failed", { attempt, error: String(error) });
          if (context.signal.aborted || attempt === job.maxAttempts) throw error;
        }
      }
    } catch {
      context.log("gave up");
    } finally {
      await lock.release();
    }
  }
}

// Application code: jobs say what to do, not when or how.
declare function fetchCarrierRates(signal: AbortSignal): Promise<Array<{ carrier: string; cents: number }>>;
declare function saveRates(rates: Array<{ carrier: string; cents: number }>): Promise<void>;
declare const lockService: LockService;

const syncCarrierRates: ScheduledJob = {
  name: "sync-carrier-rates",
  everyMs: 15 * 60_000,
  maxAttempts: 3,
  async run({ signal, log }) {
    const rates = await fetchCarrierRates(signal);
    await saveRates(rates);
    log("rates updated", { count: rates.length });
  },
};

const runner = new JobRunner(lockService);
runner.register(syncCarrierRates);
runner.start();
process.once("SIGTERM", () => runner.stop());
```

Añadir un trabajo ahora consiste en escribir `run`. Los bloqueos, los reintentos, los tiempos límite, los logs estructurados y el apagado ordenado son consistentes en todos los trabajos porque existen en un solo lugar. El trabajo conoce solo la interfaz estrecha `JobContext`; no puede meterse en los temporizadores del ejecutor, y no lo necesita.

## Cuándo usarlo

- Al construir un framework, un runtime o una plataforma que muchos equipos extienden: servidores web, ejecutores de trabajos, ejecutores de pruebas, toolkits de interfaz, anfitriones de plugins.
- Cuando el flujo de control transversal (programación, reintentos, transacciones, orden del ciclo de vida) está duplicado en muchos componentes.
- Cuando los componentes responden a eventos cuyo momento no pueden predecir, como la entrada de las personas usuarias, los mensajes entrantes o los pulsos de un temporizador.
- Cuando quieres imponer el esqueleto de un algoritmo mientras dejas que pasos específicos varíen, como con el Método plantilla.
- Cuando necesitas añadir, quitar o reemplazar componentes sin cambiar el código que los coordina.

## Cuándo no usarlo

- En los programas y scripts simples y lineales, donde unas cuantas llamadas directas son más claras que el registro y los callbacks.
- En el código utilitario que quien llama debería dirigir: analizadores, formateadores, auxiliares matemáticos. Esos son bibliotecas, y deberían seguir siéndolo.
- Cuando el flujo invertido escondería un orden importante o lógica de negocio en una configuración del framework que nadie puede leer.
- Cuando tienes una sola implementación y ninguna perspectiva realista de más. Un framework con un solo cliente a menudo es [Generalidad especulativa](../generalidad-especulativa/).
- Cuando depurar importa más que la extensibilidad, por ejemplo en la ruta crítica de un equipo pequeño, y las trazas de pila largas a través del código del framework ralentizarían a todo el mundo.

## Cómo aplicar el principio

1. **Identifica el flujo de control que se repite.** Busca bucles, bloques de reintento, secuencias de ciclo de vida y gestión de errores copiados entre componentes.
2. **Mueve ese flujo a un solo coordinador** (una clase base, un ejecutor, un despachador) y mantenlo ahí.
3. **Define un gancho estrecho.** Expón la interfaz mínima que llama el coordinador, como `run(context)` o `handle(event)`. Pasa un objeto de contexto en lugar de dejar que los componentes se estiren de vuelta hacia el coordinador.
4. **No dejes que los componentes llamen hacia arriba.** Si un componente necesita un servicio del framework, provéelo mediante el contexto o con [Inyección de dependencias](../inyección-de-dependencias/), no importando el coordinador.
5. **Documenta el orden de las llamadas.** Quienes usan un framework no pueden ver el flujo en su propio código, así que importan los diagramas del ciclo de vida y los nombres claros (`beforeEach`, `onShutdown`).
6. **Haz que el flujo invertido se pueda probar.** Ofrece una forma de invocar un solo gancho directamente en las pruebas, como permite el ejemplo al llamar a `syncCarrierRates.run` con un contexto falso.

## Mal uso y límites

El control invertido hace que el código sea más difícil de seguir. Cuando todo es un callback, leer un solo archivo ya no te dice qué pasa ni en qué orden. Este es el coste clásico de los frameworks, y crece con la cantidad de ganchos y con lo «mágico» que sea su registro (anotaciones, convenciones de nombres, escaneo del classpath).

Los callbacks profundamente anidados son un problema aparte: el [Infierno de callbacks](../infierno-de-callbacks/) aparece cuando cada paso de un flujo secuencial se expresa como «llámame cuando termines». Las promesas y `async`/`await` restauran un flujo lineal y legible sin renunciar a que el framework controle cuándo empiezan las cosas.

El principio también tienta a los equipos a construir frameworks demasiado pronto. Un framework hecho en casa con reglas complejas de ciclo de vida y un solo usuario es peor que tres funciones simples. Extrae el coordinador después de que aparezca la duplicación, no antes (ver [Regla de tres](../regla-de-tres/)).

Por último, «nosotros te llamamos» depende de que el framework llame de forma fiable y en un orden documentado. Cuando no lo hace, quienes lo usan escriben soluciones alternativas que llaman al framework por un costado, y la inversión se viene abajo.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| El flujo de control compartido se escribe una vez y se comporta de forma consistente | Es más difícil rastrear el flujo leyendo el código de la aplicación |
| Los componentes se mantienen pequeños y enfocados en su propio comportamiento | Hay que aprender las reglas y el ciclo de vida del framework |
| El código de bajo nivel depende solo de ganchos estrechos, lo que reduce el acoplamiento | Las trazas de pila y la depuración pasan por el código del framework |
| Es fácil añadir, quitar o reemplazar componentes | Riesgo de frameworks prematuros con un solo cliente |
| Las responsabilidades transversales (tiempos límite, reintentos, logs) se imponen | El uso excesivo lleva a código fragmentado y cargado de callbacks |

La tensión central está entre el control y la comprensión. Darle al framework el control del flujo elimina la duplicación e impone la consistencia, pero saca la historia de lo que pasa del código que estás leyendo. Invierte el control donde el flujo de verdad es compartido y estable, mantén los ganchos estrechos y bien nombrados, y deja la lógica secuencial simple como llamadas directas.

## Patrones relacionados

- [Inversión de control](../inversión-de-control/): el mecanismo general; el Principio de Hollywood es la regla de diseño que lo pide.
- [Método plantilla](../método-plantilla/): la forma basada en clases, donde una clase base llama a pasos que las subclases sobrescriben.
- [Inyección de dependencias](../inyección-de-dependencias/): invierte quién aporta los colaboradores, no quién dirige el flujo.
- [Principio de inversión de dependencias](../principio-de-inversión-de-dependencias/): gobierna la dirección de las dependencias en el código fuente; a menudo se usan juntos.
- [Observador](../observador/): los suscriptores esperan a que se les notifique en lugar de consultar al sujeto.
- [Plugin](../plugin/): las extensiones implementan una interfaz y el anfitrión las llama.
- [Bucle de eventos](../bucle-de-eventos/): el mecanismo del runtime que llama a tus manejadores cuando llegan los eventos.
- [Ordena, no preguntes](../ordena-no-preguntes/): una inversión distinta, sobre dónde viven las decisiones y no sobre quién dirige el flujo.

## Referencias y lecturas adicionales

- Richard E. Sweet, «The Mesa Programming Environment», *ACM SIGPLAN Notices*, volumen 20, número 7, 1985, páginas 216–229.
- Ralph E. Johnson y Brian Foote, «Designing Reusable Classes», *Journal of Object-Oriented Programming*, volumen 1, número 2, 1988.
- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. Ver «Template Method».
- Eric Freeman y Elisabeth Robson, *Head First Design Patterns*, 2.ª edición, O'Reilly, 2020. Ver el capítulo de Template Method.
- Martin Fowler, «InversionOfControl», martinfowler.com, 2005. <https://martinfowler.com/bliki/InversionOfControl.html>
- Martin Fowler, «Inversion of Control Containers and the Dependency Injection pattern», martinfowler.com, 2004. <https://martinfowler.com/articles/injection.html>
- Wikipedia, «Inversion of control». <https://en.wikipedia.org/wiki/Inversion_of_control>
- Wikipedia, «Software framework». <https://en.wikipedia.org/wiki/Software_framework>
