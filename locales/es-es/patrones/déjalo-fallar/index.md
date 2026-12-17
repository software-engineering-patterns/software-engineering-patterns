---
title: Déjalo fallar
slug: déjalo-fallar
category: resilience
kind: pattern
summary: Escribe los workers para el camino feliz, deja que fallen ruidosamente ante cualquier cosa inesperada y confía en un supervisor aislado para que los reinicie en un estado bueno conocido.
aliases:
  - Fallar y reiniciar
  - Caer y reiniciar
  - Let It Crash
  - Fail and Restart
  - Crash and Restart
tags:
  - fault-tolerance
  - erlang
  - supervision
  - process-isolation
related:
  - árbol-de-supervisores
  - falla-rápido
  - modelo-de-actores
  - temporizador-de-vigilancia
  - mamparo
  - interruptor-automático
  - canal-de-mensajes-muertos
  - monitorización-de-extremos-de-salud
---
# Déjalo fallar

## Resumen

Déjalo fallar es una forma de gestionar los errores inesperados: en lugar de intentar recuperarte dentro del código que se topó con el problema, dejas que esa unidad de trabajo falle de inmediato y por completo, y un supervisor separado la reinicia desde un estado limpio. Viene de la comunidad de [Erlang](https://en.wikipedia.org/wiki/Erlang_(programming_language)) y de la tesis doctoral de Joe Armstrong de 2003, y solo funciona cuando las unidades que fallan están aisladas entre sí y algo siempre las está vigilando.

## También conocido como

Fallar y reiniciar (fail and restart), caer y reiniciar (crash and restart). La idea se solapa con el [software solo de caídas](https://en.wikipedia.org/wiki/Crash-only_software) (crash-only software), descrito por George Candea y Armando Fox, en el que la única forma de detener un componente es tumbarlo y la única forma de iniciarlo es recuperarlo.

## Intención

Separar el código que hace el trabajo del código que gestiona los fallos, mantener simple el worker sin anticipar cada error posible, y recuperarse de los fallos inesperados reiniciando hacia un estado bueno conocido en lugar de parchear uno posiblemente corrupto.

## Problema

Un servicio mantiene una conexión de larga vida por almacén, recibiendo actualizaciones de existencias y aplicándolas a la base de datos de inventario. El código empezó simple: leer un mensaje, analizarlo, actualizar una fila, confirmar.

Con el tiempo, se coló la gestión defensiva. Si el análisis falla, registrar y saltar. Si el SKU es desconocido, intentar una búsqueda en otra tabla, luego saltar. Si la base de datos agota su tiempo de espera, reintentar tres veces, luego marcar la conexión como «degradada» y seguir. Si un mapa interno de lotes en curso termina con un lote sin marcador de inicio, reiniciar parte de él. Cada rama se añadió después de un incidente, y cada rama intenta mantener viva esta única conexión.

El resultado es un código que es mayormente gestión de errores, gran parte sin probar, y parte de ella equivocada. Peor aún, después de unas cuantas recuperaciones parciales, el estado en memoria del worker ya no coincide con la realidad. Un contador de lotes está desfasado por uno, una configuración del almacén en caché está desactualizada, y nadie puede decir en qué estado está el worker. Los fallos que no anticipa, los verdaderamente inesperados, son los peor gestionados de todos: dejan al worker medio vivo, reteniendo una conexión y sin hacer nada útil.

La observación de Armstrong es que no puedes anticipar cada error, y el código que intenta recuperarse en el lugar de un error que no entiende está adivinando. Un proceso que se reinicia desde cero, en cambio, está en un estado que se ha probado cada vez que el sistema arrancó.

## Contexto y fuerzas

- **Los errores inesperados ocurren.** Los errores de programación, la entrada corrupta y los problemas de sincronización raros ocurrirán en cualquier sistema de larga duración, sin importar la cobertura de pruebas.
- **El código de recuperación rara vez se ejercita.** Las ramas de error se ejecutan pocas veces, así que son el código menos probado del sistema.
- **El estado corrupto se propaga.** Un componente que continúa después de una inconsistencia puede escribir datos malos o tomar decisiones equivocadas río abajo.
- **Reiniciar es un camino bien probado.** El código de arranque se ejecuta en cada despliegue, así que se ejercita constantemente.
- **El aislamiento tiene un coste.** Reiniciar una unidad de forma segura requiere que no comparta estado mutable con otras.
- **Algunos errores son esperados y deben gestionarse.** Los errores de validación, los resultados de «no encontrado» y los errores de las personas usuarias son resultados normales, no caídas.

## Solución

Divide el sistema en unidades de trabajo pequeñas y aisladas, y dale a cada una un supervisor que la vigile. Luego sigue dos reglas:

1. **Los workers gestionan los resultados esperados y fallan ante todo lo demás.** Un worker valida la entrada que recibe de fuera y gestiona los resultados de negocio que son parte de su trabajo. Ante cualquier cosa que no esperaba, como un estado imposible, un invariante roto o una dependencia que se porta de forma extraña, no intenta repararse. Lanza una excepción, termina o de alguna otra forma [falla rápido](https://en.wikipedia.org/wiki/Fail-fast_system), y hace visible la razón.
2. **Los supervisores reinician, nunca reparan.** Un supervisor no hace trabajo de negocio. Inicia a sus hijos, nota cuando uno muere, registra por qué e inicia una copia nueva. Si los hijos fallan con demasiada frecuencia en una ventana corta, el supervisor se rinde y falla él mismo, escalando el problema a su propio supervisor.

Los participantes son:

- **Worker**: una unidad aislada, como un proceso de Erlang, un proceso del sistema operativo o un contenedor, con su propio estado.
- **Supervisor**: inicia los workers, los supervisa y aplica una estrategia de reinicio y un límite de reinicios.
- **Estrategia de reinicio**: qué hijos reiniciar cuando uno falla. En Erlang/OTP, `one_for_one` reinicia solo al hijo que falló, `one_for_all` reinicia a todos los hermanos y `rest_for_one` reinicia al hijo que falló y a los que se iniciaron después de él.
- **Intensidad de reinicio**: el número máximo de reinicios permitidos en un periodo, para que un hijo que falla de forma persistente no pueda quedarse en bucle para siempre.
- **Núcleo de errores**: el núcleo pequeño y escrito con cuidado que no debe fallar, como los propios supervisores y el estado durable del que dependen.

El patrón depende del aislamiento. En Erlang, los procesos no comparten memoria, y una caída en uno no puede corromper a otro. En otros entornos, obtienes la misma garantía de los procesos del sistema operativo, los contenedores o las tareas dentro del proceso cuidadosamente restringidas cuyo estado se descarta por completo al reiniciar. El estado durable vive fuera del worker, en una base de datos o un registro, para que un reinicio solo pierda el trabajo en curso, y ese trabajo se vuelve a entregar.

Déjalo fallar no significa «ignora los errores». Significa gestionar los errores en el nivel correcto. El worker informa, el supervisor recupera y se le avisa a la persona operadora cuando la recuperación no está funcionando.

## Estructura

```mermaid
flowchart TD
    Root[Root supervisor] --> WS[Warehouse feed supervisor<br/>one_for_one, max 5 restarts / 60 s]
    Root --> API[HTTP API supervisor]
    WS --> W1[Feed worker: warehouse NYC]
    WS --> W2[Feed worker: warehouse DAL]
    WS --> W3[Feed worker: warehouse RNO]
    W2 -. crash: invariant violated .-> WS
    WS -. restart fresh W2 .-> W2
    WS -. too many restarts: escalate .-> Root
```

Cada almacén tiene su propio worker de feed bajo un supervisor compartido que usa una estrategia uno por uno. Cuando el worker de Dallas se topa con un invariante roto, falla. El supervisor registra la razón e inicia un nuevo worker de Dallas, que se reconecta y reanuda desde el último mensaje confirmado. Los otros dos almacenes quedan intactos. Si Dallas sigue fallando más de cinco veces en un minuto, el supervisor deja de intentar y falla él mismo, y el supervisor raíz decide qué hacer después, por ejemplo, reiniciar todo el subsistema de feeds o apagarse para que el orquestador pueda reemplazar la instancia.

## Ejemplo

Node.js no tiene procesos al estilo de Erlang, así que este supervisor en TypeScript gestiona tareas asíncronas dentro del proceso. Cada hijo recibe un objeto de estado nuevo y un `AbortSignal` en cada arranque, y el supervisor escala cuando los reinicios exceden el límite de intensidad.

```typescript
type RestartPolicy = "permanent" | "transient" | "temporary";

export interface ChildSpec {
  id: string;
  restart: RestartPolicy; // permanent: always; transient: only after a crash; temporary: never
  start(signal: AbortSignal): Promise<void>;
}

export class RestartIntensityExceeded extends Error {
  constructor(supervisor: string, public readonly lastError: unknown) {
    super(`supervisor "${supervisor}" exceeded its restart intensity`, { cause: lastError });
    this.name = "RestartIntensityExceeded";
  }
}

export class Supervisor {
  private readonly controllers = new Map<string, AbortController>();
  private readonly restarts: number[] = [];
  private stopped = false;
  private failure?: (error: RestartIntensityExceeded) => void;

  constructor(
    private readonly name: string,
    private readonly children: readonly ChildSpec[],
    private readonly intensity = { maxRestarts: 5, periodMs: 60_000 },
    private readonly log: (event: Record<string, unknown>) => void = (e) => console.log(JSON.stringify(e)),
  ) {}

  /** Resolves when stopped; rejects if restart intensity is exceeded (escalation). */
  run(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.failure = (error) => {
        this.stop();
        reject(error);
      };
      this.onStopped = resolve;
      for (const child of this.children) this.startChild(child);
    });
  }

  private onStopped?: () => void;

  stop(): void {
    if (this.stopped) return;
    this.stopped = true;
    for (const controller of this.controllers.values()) controller.abort();
    this.onStopped?.();
  }

  private startChild(child: ChildSpec): void {
    const controller = new AbortController();
    this.controllers.set(child.id, controller);
    this.log({ supervisor: this.name, child: child.id, event: "started" });

    child.start(controller.signal).then(
      () => this.onExit(child, controller, undefined),
      (error: unknown) => this.onExit(child, controller, error ?? new Error("unknown crash")),
    );
  }

  private onExit(child: ChildSpec, controller: AbortController, error: unknown): void {
    if (this.stopped || controller.signal.aborted) return;
    const crashed = error !== undefined;
    this.log({
      supervisor: this.name,
      child: child.id,
      event: crashed ? "crashed" : "exited",
      reason: crashed ? String(error) : undefined,
    });

    const shouldRestart = child.restart === "permanent" || (child.restart === "transient" && crashed);
    if (!shouldRestart) return;

    const now = Date.now();
    this.restarts.push(now);
    while (this.restarts.length && this.restarts[0] <= now - this.intensity.periodMs) this.restarts.shift();
    if (this.restarts.length > this.intensity.maxRestarts) {
      this.failure?.(new RestartIntensityExceeded(this.name, error));
      return;
    }
    this.startChild(child);
  }
}
```

El worker está escrito para el camino feliz. Valida la entrada externa con una revisión de esquema, porque los mensajes malformados de un almacén son un resultado esperado. No intenta reparar un invariante interno roto; lanza una excepción, y el mensaje sin confirmar se vuelve a entregar al worker nuevo.

```typescript
interface StockMessage { messageId: string; sku: string; warehouseId: string; delta: number; batchId: string }

interface FeedSubscription {
  next(signal: AbortSignal): Promise<{ body: unknown; ack(): Promise<void>; reject(): Promise<void> }>;
  close(): Promise<void>;
}

declare function subscribe(warehouseId: string): Promise<FeedSubscription>;
declare function applyStockDelta(message: StockMessage): Promise<void>; // idempotent by messageId

function parseStockMessage(body: unknown): StockMessage | undefined {
  if (typeof body !== "object" || body === null) return undefined;
  const m = body as Record<string, unknown>;
  const ok =
    typeof m.messageId === "string" &&
    typeof m.sku === "string" &&
    typeof m.warehouseId === "string" &&
    typeof m.batchId === "string" &&
    Number.isInteger(m.delta);
  return ok ? (m as unknown as StockMessage) : undefined;
}

function warehouseFeed(warehouseId: string): ChildSpec {
  return {
    id: `feed-${warehouseId}`,
    restart: "permanent",
    async start(signal) {
      const openBatches = new Set<string>(); // fresh state on every start
      const feed = await subscribe(warehouseId);
      try {
        while (!signal.aborted) {
          const delivery = await feed.next(signal);
          const message = parseStockMessage(delivery.body);
          if (!message) {
            await delivery.reject(); // expected: bad input goes to the dead-letter queue
            continue;
          }
          if (message.warehouseId !== warehouseId) {
            // Unexpected: routing is broken. Do not guess; crash and let the supervisor restart.
            throw new Error(`feed for ${warehouseId} received message for ${message.warehouseId}`);
          }
          openBatches.add(message.batchId);
          await applyStockDelta(message);
          await delivery.ack();
        }
      } finally {
        await feed.close();
      }
    },
  };
}

const feeds = new Supervisor(
  "warehouse-feeds",
  ["nyc", "dal", "rno"].map(warehouseFeed),
  { maxRestarts: 5, periodMs: 60_000 },
);

feeds.run().catch((error: unknown) => {
  // Escalation: this instance cannot heal itself. Exit so the orchestrator replaces it.
  console.error("fatal:", error);
  process.exit(1);
});

process.once("SIGTERM", () => feeds.stop());
```

Fíjate dónde vive la gestión de errores. El worker contiene una rama de error esperado (la entrada malformada va a un [Canal de mensajes muertos](../canal-de-mensajes-muertos/)) y una caída deliberada. Los reintentos, el retroceso y el reinicio del estado ocurren todos mediante el supervisor, y `applyStockDelta` es idempotente para que un mensaje que se vuelve a entregar después de una caída sea inofensivo. La escalada final le pasa el problema al siguiente nivel, aquí el gestor de procesos, que también es un supervisor.

## Cuándo usarlo

- Workers de larga duración con unidades de trabajo independientes: conexiones, sesiones, consumidores por inquilino, manejadores por dispositivo.
- Entornos de ejecución que proporcionan aislamiento barato, como Erlang/OTP y Elixir, o frameworks de actores como Akka.
- Sistemas donde el estado durable vive fuera del worker, así que un reinicio solo pierde el trabajo en vuelo que puede rehacerse.
- Fallos transitorios o ligados a un mal estado en memoria, que un reinicio limpio de verdad arregla.
- Diseño a nivel de procesos en cualquier lenguaje: un trabajo por proceso o contenedor, reiniciado por systemd, un orquestador de contenedores o un gestor de procesos.

## Cuándo no usarlo

- Resultados esperados y recuperables. Un «tarjeta rechazada» o un «correo inválido» es lógica de negocio, no una caída.
- Cuando las unidades comparten estado mutable, como una caché global dentro del proceso, que una caída puede dejar inconsistente. Reiniciar una unidad no limpia lo que corrompió en otro sitio.
- Cuando una caída pierde datos que no pueden recuperarse: mensajes sin confirmar sin reentrega, escrituras sin transacciones, archivos enviados parcialmente sin reanudación.
- Cuando la causa es determinista y externa, por ejemplo, un mensaje venenoso o un valor de configuración faltante. Los reinicios solo entran en bucle hasta el límite de intensidad; gestiona la entrada o falla de forma permanente en su lugar.
- Manejadores de solicitudes de vida corta donde el framework ya aísla cada solicitud; ahí la «caída» es solo una respuesta de error.
- Código embebido o crítico para la seguridad que no puede reiniciarse rápido, donde son más apropiados un [Temporizador de vigilancia](../temporizador-de-vigilancia/) y procedimientos formales de recuperación.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| El código del worker se mantiene pequeño y enfocado en el camino feliz | Requiere un aislamiento real, que muchos entornos de ejecución no proporcionan de forma barata |
| La recuperación usa el camino de arranque bien probado | El trabajo en vuelo se pierde y debe volver a entregarse o rehacerse |
| El estado corrupto en memoria se descarta, no se parchea | Los bucles de caídas pueden ocultar errores deterministas detrás de los reinicios |
| Los fallos son explícitos y visibles en los registros y las métricas | Reiniciar tiene un coste: reconectar, calentar cachés, recargar datos |
| Los fallos se quedan contenidos en la unidad que falló | Necesita un procesamiento idempotente para que la reentrega sea segura |

La tensión central está entre la recuperación local y los reinicios limpios. Recuperarse en el lugar mantiene el trabajo fluyendo sin interrupción, pero confía en un estado que puede ya estar mal. Reiniciar descarta ese estado y empieza desde un punto conocido, a costa del trabajo en curso y del tiempo de reinicio. Déjalo fallar elige los reinicios para lo inesperado y conserva la gestión local para lo esperado. Rinde frutos cuando los reinicios son baratos y el aislamiento es real; sale contraproducente cuando una caída corrompe estado compartido o pierde datos.

## Notas de implementación

- **Traza la línea entre lo esperado y lo inesperado.** Escríbela por worker. La validación de la entrada y los resultados de negocio se gestionan; los invariantes rotos y los estados imposibles hacen fallar.
- **Mantén pequeño el núcleo de errores.** Los supervisores, la carga de la configuración y el almacenamiento durable deben ser simples y sólidos, porque todo lo demás depende de ellos.
- **Fija la intensidad de reinicio a propósito.** Demasiado baja y los tropiezos transitorios escalan sin necesidad; demasiado alta y un bucle de caídas quema recursos. Añade retroceso entre reinicios si la reconexión es cara.
- **Haz idempotente el procesamiento.** Confirma después de que el trabajo termine, y haz que el trabajo sea seguro de repetir, a menudo con una [Clave de idempotencia](../clave-de-idempotencia/).
- **Gestiona los mensajes venenosos.** Un mensaje que hace fallar a cada worker que lo toca necesita un límite de reentregas y un destino de mensajes muertos, o el supervisor escalará por la razón equivocada.
- **Registra la razón, cada vez.** Una caída sin un stack trace y sin contexto es solo un reinicio misterioso. Cuenta los reinicios por hijo y alerta sobre la tasa.
- **Obtén el aislamiento de la plataforma cuando el entorno de ejecución no lo tiene.** En Node.js, Python o Java, los procesos separados, los worker threads sin estado compartido o los contenedores dan un aislamiento más fuerte que las tareas dentro del proceso. Configura `Restart=on-failure` de systemd o una política de reinicio de contenedores como el supervisor externo.
- **Compón los supervisores en árboles.** Agrupar supervisores bajo supervisores da una recuperación por capas, que es el tema del [Árbol de supervisores](../árbol-de-supervisores/).
- **Distínguelo de los vecinos.** [Falla rápido](../falla-rápido/) es la mitad del patrón del lado del worker: detectar y notificar los errores de inmediato. Déjalo fallar añade la mitad del lado del supervisor: reiniciar en un estado limpio. Un [Interruptor automático](../interruptor-automático/) protege a quienes llaman de una dependencia que falla; Déjalo fallar recupera al propio componente que falla.

## Usos conocidos

- Los supervisores y los behaviours de Erlang/OTP, que son el origen del patrón y se usan en conmutadores de telecomunicaciones, sistemas de mensajería y bases de datos construidas sobre la máquina virtual BEAM.
- El módulo `Supervisor` de Elixir, que ofrece las mismas estrategias (`:one_for_one`, `:one_for_all`, `:rest_for_one`) sobre el mismo entorno de ejecución.
- Akka, cuyos actores son supervisados por sus padres y pueden reiniciarse, reanudarse o detenerse ante un fallo.
- Kubernetes reinicia los contenedores que fallan según la política de reinicio del pod, con un retroceso creciente entre reinicios.
- systemd reinicia los servicios que fallan con la configuración `Restart=` y limita las ráfagas de reinicios con `StartLimitBurst` y `StartLimitIntervalSec`.

## Patrones relacionados

- [Árbol de supervisores](../árbol-de-supervisores/): organiza los supervisores de forma jerárquica para que los fallos escalen nivel por nivel.
- [Falla rápido](../falla-rápido/): la mitad del trato que le toca al worker, que hace aparecer los errores de inmediato en lugar de continuar.
- [Modelo de actores](../modelo-de-actores/): unidades aisladas que se comunican por mensajes, el hogar natural de Déjalo fallar.
- [Temporizador de vigilancia](../temporizador-de-vigilancia/): reinicia un componente que se cuelga en lugar de caerse.
- [Mamparo](../mamparo/): el aislamiento de recursos, que Déjalo fallar necesita para contener los fallos.
- [Interruptor automático](../interruptor-automático/): protege a quienes llaman de una dependencia que falla mientras la dependencia se reinicia.
- [Canal de mensajes muertos](../canal-de-mensajes-muertos/): a donde van los mensajes venenosos para que dejen de causar caídas.
- [Monitorización de extremos de salud](../monitorización-de-extremos-de-salud/): expone los recuentos de reinicios y la vida al supervisor de la plataforma.

## Referencias y lecturas adicionales

- Joe Armstrong, *Making reliable distributed systems in the presence of software errors*, tesis doctoral, Royal Institute of Technology (KTH), Estocolmo, 2003. <https://erlang.org/download/armstrong_thesis_2003.pdf>
- Joe Armstrong, *Programming Erlang: Software for a Concurrent World*, 2.ª edición, Pragmatic Bookshelf, 2013. <https://pragprog.com/titles/jaerlang2/programming-erlang-2nd-edition/>
- Documentación de Erlang/OTP, «Supervisor Behaviour», OTP Design Principles. <https://www.erlang.org/doc/system/sup_princ.html>
- Documentación de Erlang/OTP, referencia del módulo `supervisor`. <https://www.erlang.org/doc/apps/stdlib/supervisor.html>
- Documentación de Elixir, `Supervisor`. <https://hexdocs.pm/elixir/Supervisor.html>
- George Candea y Armando Fox, «Crash-Only Software», 9th Workshop on Hot Topics in Operating Systems (HotOS IX), USENIX, 2003. <https://www.usenix.org/conference/hotos-ix/crash-only-software>
- Fred Hébert, *Learn You Some Erlang for Great Good!*, No Starch Press, 2013, capítulo «Who Supervises The Supervisors?». <https://learnyousomeerlang.com/supervisors>
- Fred Hébert, «The Zen of Erlang», 2016. <https://ferd.ca/the-zen-of-erlang.html>
- Documentación de Akka, «Fault Tolerance». <https://doc.akka.io/docs/akka/current/typed/fault-tolerance.html>
