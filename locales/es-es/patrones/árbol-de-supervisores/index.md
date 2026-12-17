---
title: Árbol de supervisores
slug: árbol-de-supervisores
category: resilience
kind: pattern
summary: Organiza los procesos en una jerarquía donde cada supervisor vigila a sus hijos, los reinicia según una estrategia declarada cuando fallan y escala a su propio padre cuando los reinicios dejan de ayudar.
aliases:
  - Árbol de supervisión
  - Jerarquía de supervisión
  - Supervisor Tree
  - Supervision Tree
  - Supervision Hierarchy
tags:
  - fault-tolerance
  - erlang
  - actors
  - process-management
related:
  - déjalo-fallar
  - temporizador-de-vigilancia
  - modelo-de-actores
  - mamparo
  - supervisor-de-agente-programador
  - monitorización-de-extremos-de-salud
  - falla-rápido
---
# Árbol de supervisores

## Resumen

Un árbol de supervisores organiza las partes móviles de un programa en una jerarquía. Los workers hacen el trabajo real; los supervisores no hacen nada salvo iniciar workers, notar cuando mueren y reiniciarlos según una estrategia declarada. Cuando un supervisor reinicia a un hijo con demasiada frecuencia en muy poco tiempo, se rinde, apaga su propio subárbol y deja que su supervisor padre decida qué hacer después.

## También conocido como

Árbol de supervisión (supervision tree), jerarquía de supervisión (supervision hierarchy). En el código de Erlang y Elixir a menudo verás «el árbol de supervisión» usado para referirse a toda la estructura de procesos de una aplicación.

## Intención

Contener los fallos en la parte más pequeña del sistema que pueda reiniciarse a un estado bueno conocido, recuperarse de forma automática reiniciando esa parte, y escalar de forma controlada cuando la recuperación local no funciona.

## Problema

Imagina un servicio de pedidos que se ejecuta dentro de un proceso de Node.js de larga vida. Mantiene una conexión persistente a una pasarela de pagos, un worker que cobra a las tarjetas usando esa conexión, un worker que sincroniza los recuentos de inventario cada pocos segundos y un worker que imprime guías de envío. Cada uno de estos es un bucle con su propio estado.

Una noche, la pasarela de pagos corta la conexión. El worker de cobros, que guarda una referencia a la conexión antigua, empieza a lanzar excepciones en cada iteración. Alguien añadió un `try/catch` alrededor del cuerpo del bucle hace un año, así que el worker registra un error cada 500 milisegundos y nunca se recupera. Mientras tanto, un error en la impresora de guías causa un rechazo no gestionado que termina su bucle en silencio. El proceso sigue activo, la revisión de salud sigue respondiendo, y dos de los cuatro subsistemas están muertos.

Las soluciones habituales lo empeoran. Envolver cada llamada en una gestión de errores defensiva esparce la lógica de recuperación por el código de negocio, y esa lógica rara vez se prueba. Reiniciar todo el proceso ante cualquier error tumba el worker de inventario sano junto con los rotos. Lo que quieres es una estructura que sepa qué partes dependen unas de otras, reinicie la parte rota (y solo las partes que dependen de ella) y deje de intentar cuando reiniciar claramente no está arreglando nada.

## Contexto y fuerzas

- **La mayoría de los fallos en producción son transitorios.** El trabajo de Joe Armstrong sobre [Erlang](https://en.wikipedia.org/wiki/Erlang_(programming_language)) observó que muchos errores que sobreviven a las pruebas dependen de la sincronización; reiniciar el componente que falla desde un estado limpio normalmente los hace desaparecer.
- **El código de recuperación es propenso a errores.** El código que intenta reparar un estado corrupto en memoria es difícil de escribir y más difícil de probar. Descartar el estado y empezar de nuevo es más simple.
- **Los componentes dependen unos de otros.** Un worker que usa una conexión debe reiniciarse cuando se reinicia la conexión, o guardará una referencia antigua.
- **Los reinicios pueden entrar en bucle para siempre.** Un componente que falla al arrancar porque un archivo de configuración está mal volverá a fallar en cada reinicio y quemará CPU mientras inunda los registros.
- **Algunos fallos necesitan un reinicio más grande.** Si reiniciar un worker no ayuda, reiniciar el grupo a su alrededor, o todo el nodo, podría hacerlo.
- **El orden de apagado importa.** Los dependientes deberían detenerse antes que las cosas de las que dependen, e iniciarse después de ellas.

## Solución

Divide cada programa en dos tipos de componentes. Los **workers** hacen el trabajo de negocio y se les permite fallar. Los **supervisores** no contienen lógica de negocio; inician una lista fija de hijos, vigilan cuándo terminan y aplican una política cuando uno termina. Como un supervisor es a su vez hijo de otro supervisor, el resultado es un árbol cuyas hojas son workers y cuya raíz es la aplicación.

Cada supervisor declara:

- **Una estrategia de reinicio** que decide qué hijos se reinician cuando uno falla:
  - *uno por uno*: reinicia solo al hijo que falló. Úsala cuando los hijos son independientes.
  - *uno por todos*: detiene y reinicia a cada hijo. Úsala cuando los hijos están fuertemente acoplados y solo tienen sentido juntos.
  - *el resto por uno*: reinicia al hijo que falló y a cada hijo que se inició después de él. Úsala cuando los hijos posteriores dependen de los anteriores, por eso importa el orden de la lista de hijos.
- **Un tipo de reinicio por hijo**: los hijos *permanentes* siempre se reinician, los hijos *transitorios* se reinician solo después de una terminación anormal y los hijos *temporales* nunca se reinician.
- **Una intensidad de reinicio**: como mucho N reinicios dentro de un periodo de T. Si se excede el límite, el supervisor detiene a todos sus hijos y termina con un error, que su propio padre ve como la caída de un hijo.
- **Un orden de apagado**: los hijos se inician en el orden de la lista y se detienen en orden inverso.

Los participantes son:

- **Worker**: un proceso, actor, tarea o bucle con una operación de inicio y una terminación observable.
- **Supervisor**: guarda las especificaciones de los hijos, la estrategia y el contador de intensidad.
- **Especificación del hijo**: cómo iniciar a un hijo, su identidad y su tipo de reinicio.
- **Supervisor raíz**: la cima del árbol; si se rinde, toda la aplicación termina y el sistema operativo, el orquestador de contenedores o un [Temporizador de vigilancia](../temporizador-de-vigilancia/) toman el control.

El árbol es el mecanismo que hace seguro [Déjalo fallar](../déjalo-fallar/). Déjalo fallar es la filosofía («no escribas código de recuperación defensivo en los workers, mejor deja que fallen»); el árbol de supervisores es la estructura que garantiza que alguien note y gestione una caída.

## Estructura

```mermaid
graph TD
    Root["order-service (one-for-one)"]
    Pay["payments (rest-for-one)"]
    Ful["fulfillment (one-for-one)"]
    Conn["gateway-connection (permanent)"]
    Charge["charge-worker (permanent)"]
    Inv["inventory-sync (permanent)"]
    Label["label-printer (transient)"]
    Root --> Pay
    Root --> Ful
    Pay --> Conn
    Pay --> Charge
    Ful --> Inv
    Ful --> Label
```

Si la conexión a la pasarela muere, el supervisor de pagos (el resto por uno) reinicia la conexión y luego el worker de cobros que depende de ella; preparación de pedidos nunca se entera. Si la impresora de guías falla, solo ella se reinicia. Si la conexión a la pasarela falla cuatro veces en un minuto, el supervisor de pagos excede su intensidad, detiene su subárbol y falla; la raíz entonces reinicia una vez todo el subárbol de pagos, y si eso sigue fallando, la propia raíz se rinde y el proceso termina para que la plataforma pueda reemplazarlo.

## Ejemplo

Node.js no tiene supervisores integrados, pero la idea se traduce limpiamente a bucles asíncronos. Cada hijo expone una promesa que se resuelve cuando termina y una forma de detenerlo. El supervisor serializa sus reacciones a las terminaciones para que dos caídas simultáneas no puedan intercalar reinicios.

```typescript
type RestartType = "permanent" | "transient" | "temporary";
type Strategy = "one-for-one" | "one-for-all" | "rest-for-one";

export interface RunningChild {
  readonly exited: Promise<void>; // resolves on normal exit, rejects on crash
  stop(): Promise<void>;
}

export interface ChildSpec {
  id: string;
  restart: RestartType;
  start(): Promise<RunningChild>;
}

export interface SupervisorOptions {
  name: string;
  strategy: Strategy;
  maxRestarts: number; // restart intensity...
  periodMs: number;    // ...within this window
  children: ChildSpec[];
  log?: (message: string) => void;
  now?: () => number;
}

export class RestartIntensityExceeded extends Error {
  constructor(supervisor: string, cause: unknown) {
    super(`Supervisor "${supervisor}" exceeded its restart intensity`, { cause });
    this.name = "RestartIntensityExceeded";
  }
}

export class Supervisor {
  private readonly running = new Map<string, RunningChild>();
  private restartTimes: number[] = [];
  private shuttingDown = false;
  private reactions: Promise<void> = Promise.resolve();
  private finish: () => void = () => {};
  private fail: (error: Error) => void = () => {};
  private readonly now: () => number;
  private readonly log: (message: string) => void;

  constructor(private readonly options: SupervisorOptions) {
    this.now = options.now ?? Date.now;
    this.log = options.log ?? (() => {});
  }

  /** Lets this supervisor be supervised by another one. */
  asChild(restart: RestartType = "permanent"): ChildSpec {
    return { id: this.options.name, restart, start: () => this.start() };
  }

  async start(): Promise<RunningChild> {
    this.shuttingDown = false;
    this.restartTimes = [];
    const exited = new Promise<void>((resolve, reject) => {
      this.finish = resolve;
      this.fail = reject;
    });
    for (const spec of this.options.children) await this.startChild(spec);
    return { exited, stop: () => this.shutdown() };
  }

  private async startChild(spec: ChildSpec): Promise<void> {
    const child = await spec.start();
    this.running.set(spec.id, child);
    child.exited.then(
      () => this.enqueue(() => this.onExit(spec, child, false, undefined)),
      (error: unknown) => this.enqueue(() => this.onExit(spec, child, true, error)),
    );
  }

  private enqueue(reaction: () => Promise<void>): void {
    this.reactions = this.reactions.then(reaction);
  }

  private async onExit(spec: ChildSpec, child: RunningChild, crashed: boolean, error: unknown): Promise<void> {
    // Ignore exits we caused ourselves while stopping or restarting children.
    if (this.shuttingDown || this.running.get(spec.id) !== child) return;
    this.running.delete(spec.id);
    this.log(`[${this.options.name}] ${spec.id} ${crashed ? `crashed: ${String(error)}` : "exited"}`);

    const shouldRestart = spec.restart === "permanent" || (spec.restart === "transient" && crashed);
    if (!shouldRestart) return;

    if (!this.withinIntensity()) {
      await this.giveUp(new RestartIntensityExceeded(this.options.name, error));
      return;
    }

    const affected = this.affectedBy(spec);
    try {
      for (const s of [...affected].reverse()) await this.stopChild(s.id);
      for (const s of affected) {
        if (s === spec || s.restart !== "temporary") await this.startChild(s);
      }
    } catch (startError) {
      await this.giveUp(new RestartIntensityExceeded(this.options.name, startError));
    }
  }

  private withinIntensity(): boolean {
    const now = this.now();
    this.restartTimes = this.restartTimes.filter((t) => now - t < this.options.periodMs);
    this.restartTimes.push(now);
    return this.restartTimes.length <= this.options.maxRestarts;
  }

  private affectedBy(failed: ChildSpec): ChildSpec[] {
    const children = this.options.children;
    switch (this.options.strategy) {
      case "one-for-one":
        return [failed];
      case "one-for-all":
        return children;
      case "rest-for-one":
        return children.slice(children.indexOf(failed));
    }
  }

  private async stopChild(id: string): Promise<void> {
    const child = this.running.get(id);
    if (!child) return;
    this.running.delete(id); // delete first so its exit is not treated as a crash
    await child.stop();
  }

  private async stopAll(): Promise<void> {
    this.shuttingDown = true;
    for (const spec of [...this.options.children].reverse()) await this.stopChild(spec.id);
  }

  private async shutdown(): Promise<void> {
    await this.stopAll();
    this.finish();
  }

  private async giveUp(reason: Error): Promise<void> {
    this.log(`[${this.options.name}] giving up: ${reason.message}`);
    await this.stopAll();
    this.fail(reason); // the parent sees this as a crash of this subtree
  }
}
```

Los workers son bucles ordinarios. Este helper convierte un trabajo periódico en un hijo; un error no atrapado termina el bucle, rechaza `exited` y deja que el supervisor decida qué pasa después.

```typescript
const pause = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener("abort", () => { clearTimeout(timer); resolve(); }, { once: true });
  });

function periodicWorker(
  id: string,
  restart: RestartType,
  intervalMs: number,
  tick: (signal: AbortSignal) => Promise<void>,
): ChildSpec {
  return {
    id,
    restart,
    async start() {
      const controller = new AbortController();
      const exited = (async () => {
        while (!controller.signal.aborted) {
          await tick(controller.signal); // no try/catch: a failure ends the worker
          await pause(intervalMs, controller.signal);
        }
      })();
      return {
        exited,
        async stop() {
          controller.abort();
          await exited.catch(() => {});
        },
      };
    },
  };
}

interface GatewayConnection {
  readonly closed: Promise<void>;
  charge(orderId: string, amountCents: number): Promise<void>;
  close(): Promise<void>;
}
declare function openGatewayConnection(): Promise<GatewayConnection>;
declare function nextPendingCharge(): Promise<{ orderId: string; amountCents: number } | undefined>;
declare function syncInventoryCounts(signal: AbortSignal): Promise<void>;
declare function printQueuedLabels(signal: AbortSignal): Promise<void>;

let gateway: GatewayConnection | undefined;

const gatewayConnection: ChildSpec = {
  id: "gateway-connection",
  restart: "permanent",
  async start() {
    const connection = await openGatewayConnection();
    gateway = connection;
    return {
      exited: connection.closed.then(() => { throw new Error("gateway connection closed"); }),
      stop: () => connection.close(),
    };
  },
};

const chargeWorker = periodicWorker("charge-worker", "permanent", 500, async () => {
  if (!gateway) throw new Error("no gateway connection");
  const pending = await nextPendingCharge();
  if (pending) await gateway.charge(pending.orderId, pending.amountCents);
});

const payments = new Supervisor({
  name: "payments",
  strategy: "rest-for-one", // charge-worker depends on gateway-connection
  maxRestarts: 3,
  periodMs: 60_000,
  children: [gatewayConnection, chargeWorker],
  log: console.log,
});

const fulfillment = new Supervisor({
  name: "fulfillment",
  strategy: "one-for-one",
  maxRestarts: 5,
  periodMs: 60_000,
  children: [
    periodicWorker("inventory-sync", "permanent", 5_000, syncInventoryCounts),
    periodicWorker("label-printer", "transient", 1_000, printQueuedLabels),
  ],
  log: console.log,
});

const root = new Supervisor({
  name: "order-service",
  strategy: "one-for-one",
  maxRestarts: 2,
  periodMs: 300_000,
  children: [payments.asChild(), fulfillment.asChild()],
  log: console.log,
});

const app = await root.start();
app.exited.then(
  () => process.exit(0),
  (error: unknown) => {
    console.error("root supervisor gave up; exiting so the platform restarts us", error);
    process.exit(1);
  },
);
process.once("SIGTERM", () => void app.stop());
```

Fíjate en lo que falta en los workers: no hay bucles de reintento, no hay lógica de reconexión, no hay revisiones de «¿la conexión sigue siendo válida?». El worker de cobros supone una conexión sana y falla si no lo está; la estrategia el resto por uno garantiza que se reinicie después de que exista una conexión nueva. La terminación de la raíz es un último paso deliberado: cuando la recuperación local falló, el proceso termina y la siguiente capa (systemd, Kubernetes o un grupo de autoescalado en la nube) lo reinicia.

## Cuándo usarlo

- Un proceso de larga duración aloja varias actividades independientes o con dependencias débiles: consumidores, sondeadores, poseedores de conexiones, planificadores.
- Los fallos son mayormente transitorios, así que un reinicio limpio de un componente normalmente arregla el problema.
- Te ejecutas en una plataforma con procesos o actores baratos y aislados (Erlang, Elixir, Akka) donde la supervisión es el idioma nativo.
- Algunos componentes dependen de otros y deben reiniciarse juntos, en orden.
- Quieres la política de recuperación declarada en un solo lugar en lugar de esparcida por bloques `catch`.

## Cuándo no usarlo

- El programa es un manejador de solicitudes de vida corta o un proceso por lotes; deja que quien llama o el planificador reintenten todo.
- Los workers comparten estado mutable en memoria, así que reiniciar uno deja a los demás con una vista corrupta. Arregla primero el acoplamiento, o trata al grupo como uno por todos.
- Los fallos son deterministas (mala configuración, desajuste de esquema). Reiniciar solo entrará en bucle; falla rápido al arrancar y alerta en su lugar.
- El entorno de ejecución no puede aislar de verdad una caída. En un solo proceso de JavaScript, un worker que fuga memoria o bloquea el bucle de eventos tumba a todos; la supervisión dentro del proceso no puede ayudar, y necesitas aislamiento a nivel de procesos o un [Temporizador de vigilancia](../temporizador-de-vigilancia/).
- Un solo gestor de procesos externo (systemd, Kubernetes) ya reinicia la única cosa que hace tu proceso. Una segunda capa añade poco.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| La lógica de recuperación vive en un solo lugar declarativo, fuera del código de negocio | Los reinicios ocultan errores si nadie mira los registros de caídas y las métricas de reinicios |
| Los fallos se contienen en el subárbol reiniciable más pequeño | Requiere un entorno de ejecución o una disciplina donde las caídas estén aisladas y sean observables |
| Los reinicios conscientes de las dependencias (el resto por uno, uno por todos) evitan referencias antiguas | Elegir estrategias e intensidades requiere pensar de verdad en las dependencias |
| La intensidad de reinicio detiene los bucles infinitos de caídas y escala | El estado que guarda un worker se pierde al reiniciar a menos que se persista en otro sitio |
| El orden de apagado es explícito y predecible | Los árboles profundos hacen más difícil razonar sobre el camino de escalada |

La tensión central está entre la autorreparación y la visibilidad. Un árbol que reinicia las cosas en silencio mantiene el sistema activo, que es el punto, pero también puede mantener oculto un error serio durante meses mientras un worker falla cada diez minutos. Trata cada reinicio como una señal: emite una métrica por hijo y por supervisor, alerta ante tasas de reinicio crecientes y mantén las intensidades de reinicio lo bastante bajas para que un componente de verdad roto escale a un fallo visible en lugar de oscilar para siempre.

## Notas de implementación

- **Ordena los hijos a propósito.** Inicia primero las dependencias. El resto por uno solo funciona si el orden de la lista refleja las dependencias reales.
- **Mantén tontos a los supervisores.** Un supervisor que hace trabajo de negocio puede fallar por razones de negocio, y entonces nada está supervisando a sus hijos.
- **Ajusta la intensidad por nivel.** Los niveles bajos pueden tolerar más reinicios; la raíz debería tolerar muy pocos. Los valores predeterminados de OTP (un reinicio en cinco segundos) son estrictos a propósito.
- **Añade retroceso para las dependencias externas.** Reiniciar al instante un poseedor de conexión contra una base de datos caída solo la martilla. Los supervisores con retroceso de Akka y las bibliotecas de Elixir añaden retrasos; en tu propio código, espera con el [Retroceso exponencial con fluctuación](../retroceso-exponencial-con-fluctuación/) antes de reiniciar a los hijos que hablan con la red.
- **Persiste lo que debe sobrevivir.** Cualquier cosa que un worker no deba perder pertenece a una base de datos, una cola durable o los argumentos de la especificación del hijo del supervisor, no a la memoria del worker.
- **Acota la detención.** OTP permite que cada hijo declare un tiempo de espera de apagado antes de que lo maten. Dales a tus implementaciones de `stop()` un [Tiempo de espera](../tiempo-de-espera/) también, o un hijo atascado bloquea todo el reinicio.
- **Prueba matando.** Escribe pruebas que tumben a cada hijo y verifiquen qué hermanos se reiniciaron. Inyecta el reloj, como hace el ejemplo, para probar la intensidad sin dormir.

## Usos conocidos

- El behaviour `supervisor` de Erlang/OTP, el original, con las estrategias one_for_one, one_for_all, rest_for_one y simple_one_for_one, más la configuración de intensidad y periodo.
- Los módulos `Supervisor` y `DynamicSupervisor` de Elixir, construidos sobre OTP.
- La supervisión de actores de Akka (y de Apache Pekko), donde un actor padre decide si un hijo que falló se reanuda, se reinicia o se detiene.
- Las dependencias entre unidades de systemd con `Restart=`, `StartLimitBurst=` y `StartLimitIntervalSec=` expresan una versión plana, a nivel del sistema operativo, de la misma política.
- Kubernetes reinicia los contenedores que fallan con retroceso exponencial (`CrashLoopBackOff`), actuando como el supervisor más externo de un árbol de procesos.

## Patrones relacionados

- [Déjalo fallar](../déjalo-fallar/): la filosofía que los árboles de supervisores hacen segura; los workers fallan, los supervisores recuperan.
- [Temporizador de vigilancia](../temporizador-de-vigilancia/): detecta los componentes que se cuelgan sin caerse, que un supervisor que vigila las terminaciones nunca notaría.
- [Modelo de actores](../modelo-de-actores/): el modelo de concurrencia donde las jerarquías de supervisión son más naturales.
- [Mamparo](../mamparo/): aísla recursos para que un fallo no pueda dejar sin recursos a otras partes; los subárboles son una forma estructural de mamparos.
- [Supervisor de agente programador](../supervisor-de-agente-programador/): un patrón de la nube que supervisa los pasos de un flujo de trabajo distribuido, no procesos de larga vida.
- [Monitorización de extremos de salud](../monitorización-de-extremos-de-salud/): la vista externa de si la raíz del árbol está viva y es útil.
- [Falla rápido](../falla-rápido/): los workers deberían fallar rápido y ruidosamente para que el supervisor pueda actuar.

## Referencias y lecturas adicionales

- Joe Armstrong, *Making reliable distributed systems in the presence of software errors*, tesis doctoral, Royal Institute of Technology (KTH), Estocolmo, 2003. La descripción fundacional de los árboles de supervisión. <https://erlang.org/download/armstrong_thesis_2003.pdf>
- Joe Armstrong, *Programming Erlang: Software for a Concurrent World*, 2.ª edición, Pragmatic Bookshelf, 2013. <https://pragprog.com/titles/jaerlang2/programming-erlang-2nd-edition/>
- Documentación de Erlang/OTP, «Supervisor Behaviour», OTP Design Principles. <https://www.erlang.org/doc/system/sup_princ.html>
- Documentación de Erlang/OTP, referencia del módulo `supervisor`. <https://www.erlang.org/doc/apps/stdlib/supervisor.html>
- Documentación de Elixir, «Supervisor». <https://hexdocs.pm/elixir/Supervisor.html>
- Documentación de Akka, «Fault Tolerance». <https://doc.akka.io/libraries/akka-core/current/typed/fault-tolerance.html>
- Fred Hebert, *Learn You Some Erlang for Great Good!*, No Starch Press, 2013, capítulo «Who Supervises The Supervisors?». <https://learnyousomeerlang.com/supervisors>
- Fred Hebert, «The Zen of Erlang», 2016. <https://ferd.ca/the-zen-of-erlang.html>
