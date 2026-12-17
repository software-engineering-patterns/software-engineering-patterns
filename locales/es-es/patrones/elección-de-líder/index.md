---
title: Elección de líder
slug: elección-de-líder
category: distributed-systems
kind: pattern
summary: Permite que un grupo de instancias intercambiables acuerde exactamente una de ellas para coordinar el trabajo compartido, y que elija automáticamente un reemplazo cuando falle.
aliases:
  - Elección de maestro
  - Leader Election
  - Master Election
tags:
  - coordination
  - high-availability
  - cloud
  - distributed-systems
related:
  - líder-y-seguidores
  - arrendamiento
  - token-de-cercado
  - reloj-de-generación
  - latido
  - candado-distribuido
  - líder-emergente
  - quórum
---
# Elección de líder

## Resumen

La elección de líder es la forma en que un conjunto de instancias idénticas elige a una de ellas para hacer un trabajo que debe ocurrir en exactamente un lugar: ejecutar un trabajo programado, asignar particiones u ordenar escrituras. El líder elegido conserva el papel hasta que falla o lo cede, y los demás esperan, listos para tomar el control. Bien hecha, nunca hay más de un líder cuyas acciones surtan efecto, y el hueco sin líder se mantiene corto.

## También conocido como

Elección de maestro (Master Election, uso más antiguo). En los catálogos de arquitectura en la nube aparece simplemente como el patrón Leader Election.

## Intención

Coordinar las acciones de un conjunto de instancias que colaboran eligiendo a una como líder responsable de gestionar a las demás o de realizar una tarea que no debe ejecutarse de forma concurrente, y detectar su fallo para que un nuevo líder tome el control sin intervención humana.

## Problema

Un servicio de facturación se ejecuta como seis contenedores idénticos detrás de un balanceador de carga. Cada noche a la 01:00 debe generar las facturas del día anterior. Si ninguna instancia ejecuta el trabajo, a los clientes no se les cobra. Si lo ejecutan dos, a los clientes se les cobra dos veces.

La primera versión pone el calendario de cron en un contenedor designado, «billing-0». Eso funciona hasta que billing-0 se reprograma a otro host a las 00:59 y vuelve a las 01:03, después del disparo. La segunda versión deja que cada contenedor ejecute el trabajo y se apoya en una restricción de unicidad de la base de datos para detener los duplicados, lo que funciona para las filas de facturas pero no para los correos y las llamadas al proveedor de pagos que el trabajo también hace.

Lo que de verdad quieres es que los seis contenedores se pongan de acuerdo, de forma continua, sobre cuál de ellos está a cargo, que ese sepa que está a cargo, y que los demás noten rápido cuando desaparece. También quieres que un líder que estuvo pausado (por una recolección de basura larga, una máquina virtual congelada o una partición de red) no pueda causar daño cuando despierte creyendo que sigue liderando.

## Contexto y fuerzas

- **Las instancias son intercambiables y desechables.** Cualquiera de ellas puede detenerse, moverse o eliminarse al reducir la escala en cualquier momento.
- **Algún trabajo debe ocurrir exactamente una vez a la vez.** La ejecución concurrente causa duplicados, conflictos o estado compartido corrupto.
- **La detección de fallos es imperfecta.** Un líder que deja de responder puede estar muerto, lento o aislado. No puedes saber cuál desde fuera.
- **Los relojes se desfasan y los procesos se pausan.** Un líder puede creer que su periodo es válido durante segundos después de que todos los demás siguieron adelante.
- **Las elecciones cuestan disponibilidad.** Mientras no existe un líder, el trabajo coordinado se detiene. Los tiempos de espera cortos reducen ese hueco pero disparan elecciones falsas.
- **Puede que la infraestructura ya exista.** Muchas plataformas ofrecen un almacén consistente (etcd, Apache ZooKeeper, un arrendamiento de blob en la nube, una base de datos) que puede arbitrar las elecciones por ti.

## Solución

Usa una sola fuente de verdad que pueda tomar una decisión atómica y consistente, y haz del liderazgo una reclamación con límite de tiempo sobre ella.

Hay dos enfoques amplios:

- **Delegar a un servicio de coordinación.** Las instancias compiten por crear o renovar un registro con semántica de comparar y fijar y un tiempo de vida: un [Arrendamiento](../arrendamiento/). La que tiene éxito es líder hasta que el arrendamiento expira. Los objetos Lease de Kubernetes, la API de elección de etcd, los nodos secuenciales efímeros de ZooKeeper y los arrendamientos de blobs del almacenamiento en la nube funcionan todos así. Esto es lo que la mayoría de las personas desarrolladoras de aplicaciones deberían usar.
- **Ejecutar un algoritmo de elección entre los propios nodos.** Los nodos votan, y un candidato que reúne un [Quórum](../quórum/) de votos para un nuevo periodo gana, como en Raft. Los algoritmos clásicos como el [algoritmo del abusón](https://en.wikipedia.org/wiki/Bully_algorithm) eligen el nodo con el identificador más alto. Así es como los servicios de coordinación y las bases de datos implementan internamente [Líder y seguidores](../líder-y-seguidores/).

De cualquier forma, cada nuevo periodo de liderazgo recibe un número estrictamente creciente, un [Reloj de generación](../reloj-de-generación/). El líder pasa ese número con cada acción que afecta a los recursos compartidos, y esos recursos rechazan las acciones que llevan un número más antiguo. Ese número es un [Token de cercado](../token-de-cercado/), y es lo que vuelve inofensivo a un exlíder pausado.

Los participantes son:

- **Candidatos**: las instancias que quieren liderar.
- **Árbitro**: el almacén consistente o el quórum que decide quién ganó.
- **Líder**: el ganador; renueva su reclamación y realiza el trabajo coordinado.
- **Seguidores**: los perdedores; vigilan que la reclamación del líder caduque.
- **Recursos protegidos**: bases de datos o servicios que revisan los tokens de cercado.

## Estructura

```mermaid
stateDiagram-v2
    [*] --> Follower
    Follower --> Candidate: lease missing or expired
    Candidate --> Leader: compare-and-set won (generation + 1)
    Candidate --> Follower: another instance won
    Leader --> Leader: renewal succeeded
    Leader --> Follower: renewal failed or local deadline passed
    Leader --> [*]: graceful shutdown releases lease
```

Cada instancia empieza como seguidor y lee periódicamente el registro del arrendamiento. Si el registro falta o expiró, intenta reclamarlo con un comparar y fijar que incrementa la generación. Exactamente una reclamación tiene éxito. El ganador renueva con un temporizador muy dentro de la duración del arrendamiento. Si una renovación falla, o si el líder no puede renovar antes de su propia fecha límite conservadora, deja de liderar de inmediato, aunque no esté seguro de que otra persona haya tomado el control.

## Ejemplo

El elector de abajo funciona contra cualquier almacén que ofrezca comparar y fijar con versiones, como etcd, una fila de SQL con una columna de versión u objetos Lease de Kubernetes. Usa la hora del reloj de pared solo para la expiración compartida y un reloj monotónico local para decidir cuándo dejar el puesto.

```typescript
export interface LeaseRecord {
  holder: string;
  generation: number;
  expiresAt: number; // wall-clock epoch milliseconds, shared by all candidates
}

export interface LeaseStore {
  read(key: string): Promise<{ record: LeaseRecord; version: number } | undefined>;
  /** Writes only if the stored version still equals expectedVersion (null means "must not exist"). */
  compareAndSet(key: string, expectedVersion: number | null, record: LeaseRecord): Promise<boolean>;
  delete(key: string, expectedVersion: number): Promise<void>;
}

export interface Leadership {
  generation: number; // use as the fencing token
  signal: AbortSignal; // aborted the moment leadership is lost
}

export interface ElectorOptions {
  leaseMs: number;
  renewEveryMs: number;
  clockSkewMs: number;
  wallClock?: () => number;
  monotonic?: () => number;
}

export class LeaderElector {
  private version: number | null = null;
  private current: { generation: number; controller: AbortController; deadline: number } | undefined;
  private timers: ReturnType<typeof setInterval>[] = [];
  private inFlight = false;
  private readonly wallClock: () => number;
  private readonly monotonic: () => number;

  constructor(
    private readonly store: LeaseStore,
    private readonly key: string,
    private readonly candidateId: string,
    private readonly options: ElectorOptions,
    private readonly onElected: (leadership: Leadership) => void,
  ) {
    this.wallClock = options.wallClock ?? Date.now;
    this.monotonic = options.monotonic ?? (() => performance.now());
  }

  get isLeader(): boolean {
    return this.current !== undefined && this.monotonic() < this.current.deadline;
  }

  start(): void {
    void this.tick();
    this.timers.push(
      setInterval(() => void this.tick(), this.options.renewEveryMs),
      setInterval(() => this.checkDeadline(), 250), // watchdog, independent of the store
    );
  }

  async stop(): Promise<void> {
    for (const timer of this.timers) clearInterval(timer);
    if (this.current && this.version !== null) await this.store.delete(this.key, this.version);
    this.stepDown();
  }

  private async tick(): Promise<void> {
    if (this.inFlight) return; // a slow store must not cause overlapping claims
    this.inFlight = true;
    const startedAt = this.monotonic();
    try {
      const existing = await this.store.read(this.key);
      const now = this.wallClock();
      const mine = existing?.record.holder === this.candidateId && this.current !== undefined;
      const expired = !existing || now > existing.record.expiresAt + this.options.clockSkewMs;

      if (!mine && !expired) {
        this.stepDown(); // someone else holds a valid lease
        return;
      }

      const generation = mine ? existing!.record.generation : (existing?.record.generation ?? 0) + 1;
      const record: LeaseRecord = { holder: this.candidateId, generation, expiresAt: now + this.options.leaseMs };
      const won = await this.store.compareAndSet(this.key, existing?.version ?? null, record);
      if (!won) {
        this.stepDown();
        return;
      }

      this.version = (existing?.version ?? 0) + 1;
      // Count the lease from when we started asking, minus a safety margin.
      const deadline = startedAt + this.options.leaseMs - this.options.clockSkewMs;
      if (this.current) {
        this.current.deadline = deadline;
      } else {
        const controller = new AbortController();
        this.current = { generation, controller, deadline };
        this.onElected({ generation, signal: controller.signal });
      }
    } catch (error) {
      console.warn("lease renewal failed", error); // the watchdog steps down if this persists
    } finally {
      this.inFlight = false;
    }
  }

  private checkDeadline(): void {
    if (this.current && this.monotonic() >= this.current.deadline) this.stepDown();
  }

  private stepDown(): void {
    if (!this.current) return;
    this.current.controller.abort(new Error("leadership lost"));
    this.current = undefined;
    this.version = null;
  }
}
```

El ejemplo supone que el almacén incrementa la versión en uno con cada escritura exitosa. Cada contenedor de facturación ejecuta el elector; solo el líder ejecuta el trabajo nocturno, y el trabajo se detiene en cuanto se pierde el liderazgo. Cada escritura en la base de datos de facturas lleva la generación como token de cercado.

```typescript
interface InvoiceRepository {
  customersToBill(day: string): Promise<string[]>;
  /** Rejects the write if a newer fencing token has already been recorded for this day. */
  createInvoice(customerId: string, day: string, fencingToken: number): Promise<void>;
}

declare const leaseStore: LeaseStore;
declare const invoices: InvoiceRepository;
declare function previousDay(): string;
declare function waitUntilNextRun(signal: AbortSignal): Promise<void>;

const elector = new LeaderElector(
  leaseStore,
  "billing/nightly-invoicing",
  process.env.HOSTNAME ?? "billing-local",
  { leaseMs: 15_000, renewEveryMs: 5_000, clockSkewMs: 1_000 },
  ({ generation, signal }) => void runInvoicingWhileLeader(generation, signal),
);

async function runInvoicingWhileLeader(fencingToken: number, signal: AbortSignal): Promise<void> {
  console.info("elected leader for nightly invoicing, generation " + fencingToken);
  while (!signal.aborted) {
    await waitUntilNextRun(signal);
    const day = previousDay();
    for (const customerId of await invoices.customersToBill(day)) {
      if (signal.aborted) return; // stop the moment we are no longer leader
      await invoices.createInvoice(customerId, day, fencingToken);
    }
  }
}

elector.start();
process.once("SIGTERM", () => void elector.stop());
```

Dos capas protegen las facturas. La señal de aborto detiene a un líder que sabe que perdió el arrendamiento. El token de cercado detiene a uno que no lo sabe, por ejemplo, un contenedor que se congeló 20 segundos a la mitad del bucle: cuando se reanuda y llama a `createInvoice` con la generación 41, el repositorio ya vio la generación 42 y se niega.

## Cuándo usarlo

- Una tarea debe ejecutarse en exactamente una instancia a la vez: trabajos programados, asignación de particiones de colas, precalentadores de caché o barridos de limpieza.
- Las instancias de tu servicio son idénticas y pueden ir y venir, así que ninguna puede designarse en la configuración.
- Un clúster necesita un coordinador que ordene las operaciones o guarde los metadatos, que es la base de [Líder y seguidores](../líder-y-seguidores/).
- Ya ejecutas, o puedes usar, un almacén consistente que admite comparar y fijar con expiración.
- Una pausa corta en el trabajo coordinado durante la conmutación por error (segundos) es aceptable.

## Cuándo no usarlo

- El trabajo puede dividirse para que cada instancia gestione su propia parte de forma segura, por ejemplo, con [Consumidores en competencia](../consumidores-en-competencia/) sobre una cola. Sin coordinador no hay elección ni un único punto de lentitud.
- Necesitas exclusión mutua de corta duración alrededor de una operación sobre un recurso, no un papel de larga duración. Usa un [Candado distribuido](../candado-distribuido/), que se construye con la misma mecánica de arrendamientos pero se libera después de cada operación.
- La membresía ya está ordenada y es estable, y puedes derivar al líder sin votar, como «el miembro más antiguo del clúster». Eso es el [Líder emergente](../líder-emergente/).
- Los duplicados son inofensivos o pueden volverse inofensivos con operaciones idempotentes. Ejecutar el trabajo en todas partes y deduplicar puede ser más simple.
- No puedes ofrecer un árbitro consistente. Una elección sobre un almacén con consistencia eventual, o solo por tiempos de espera, puede elegir a dos líderes a la vez.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Exactamente una instancia coordina, lo que elimina los conflictos | La conmutación por error del líder deja un hueco de aproximadamente la duración del arrendamiento |
| La conmutación por error es automática y no necesita a nadie de operaciones | El árbitro es una dependencia crítica que a su vez debe ser altamente disponible |
| Funciona con instancias comunes, idénticas y desechables | Los exlíderes pausados o particionados todavía pueden actuar a menos que los recursos revisen los tokens de cercado |
| Se construye sobre primitivas ampliamente disponibles (etcd, ZooKeeper, arrendamientos en la nube) | El líder puede volverse un cuello de botella si se centraliza demasiado trabajo |
| Las generaciones hacen auditable la historia del liderazgo | El desfase de relojes y los tiempos de espera requieren un ajuste cuidadoso y conservador |

La tensión central está entre la velocidad de detección y las conmutaciones por error falsas. Un arrendamiento corto significa que un líder muerto se reemplaza rápido, pero una pausa de recolección de basura o un tropiezo de la red puede costarle su papel a un líder sano, causando rotación y trabajo de arranque duplicado. Un arrendamiento largo es estable, pero deja el trabajo sin hacer durante más tiempo después de un fallo real. Elige el arrendamiento según la interrupción que puedas tolerar, y luego haz seguras las acciones del líder sin importar los tiempos con tokens de cercado, porque ningún ajuste de tiempo de espera puede descartar que dos instancias crean liderar en el mismo momento.

## Notas de implementación

- **El líder debe dejar su puesto según su propio reloj.** No esperes a que te lo digan. Lleva una fecha límite local a partir de cuando enviaste la solicitud de renovación, usando un reloj monotónico, y deja de trabajar cuando pase.
- **Renueva muy dentro del arrendamiento.** Renovar cada tercio de la duración del arrendamiento tolera una o dos renovaciones fallidas.
- **Pon cerco a cada efecto secundario.** Pasa la generación a las bases de datos y los servicios y haz que rechacen los valores más antiguos. El ensayo de Martin Kleppmann sobre los candados distribuidos muestra por qué los arrendamientos por sí solos no pueden garantizar la seguridad.
- **Libera al apagar.** Borra o expira el arrendamiento durante el apagado ordenado para que un sucesor tome el control de inmediato y no después de un tiempo de espera.
- **Observa en lugar de sondear donde puedas.** Los watches de ZooKeeper y la API de elección de etcd avisan a los seguidores en el momento en que desaparece la clave de un líder.
- **Evita la estampida.** En ZooKeeper, cada candidato vigila solo el nodo inmediatamente anterior al suyo en la secuencia, en lugar de que todos vigilen al líder, para que un cambio de líder despierte a un proceso en lugar de a cientos.
- **Expón el liderazgo.** Publica «es líder» y la generación actual como métricas. Dos instancias que informan de liderazgo a la vez son una alerta, no una curiosidad.

## Usos conocidos

- Los componentes del plano de control de Kubernetes, como el controller manager y el scheduler, usan objetos Lease para la elección de líder, y la biblioteca client-go ofrece un auxiliar de elección de líder para los controladores personalizados.
- etcd ofrece una API de elección en su paquete de concurrencia, construida sobre arrendamientos y revisiones.
- Apache ZooKeeper documenta una receta de elección de líder que usa nodos secuenciales efímeros.
- Los sistemas basados en Raft como etcd, HashiCorp Consul y CockroachDB eligen líderes por voto de mayoría en cada periodo.
- El servicio de candados Chubby de Google se diseñó en gran parte para soportar la elección de líder en sistemas como Google File System y Bigtable.
- La guía del patrón Leader Election de Azure describe el uso de un arrendamiento de almacenamiento de blobs como mecanismo de exclusión mutua entre instancias de servicios en la nube.

## Patrones relacionados

- [Líder y seguidores](../líder-y-seguidores/): el arreglo de replicación que la elección de líder hace posible.
- [Arrendamiento](../arrendamiento/): la reclamación con límite de tiempo en la que se apoyan la mayoría de las elecciones prácticas.
- [Token de cercado](../token-de-cercado/): el número de generación que vuelve inofensivos a los líderes obsoletos.
- [Reloj de generación](../reloj-de-generación/): numera cada periodo de liderazgo para que gane el más nuevo.
- [Latido](../latido/): cómo detectan los seguidores que el líder ya no está.
- [Candado distribuido](../candado-distribuido/): exclusión mutua de corta duración construida sobre las mismas primitivas.
- [Líder emergente](../líder-emergente/): deriva al líder a partir del orden de la membresía en lugar de ejecutar una elección.
- [Quórum](../quórum/): el voto de mayoría que usan las elecciones basadas en consenso.

## Referencias y lecturas adicionales

- Microsoft, «Leader Election pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/leader-election>
- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023. Capítulos «Leader and Followers», «Generation Clock» y «Emergent Leader». <https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Marc Brooker, «Leader election in distributed systems», Amazon Builders' Library, 2019. <https://aws.amazon.com/builders-library/leader-election-in-distributed-systems/>
- Hector Garcia-Molina, «Elections in a Distributed Computing System», *IEEE Transactions on Computers* C-31(1), 1982.
- Cary Gray y David Cheriton, «Leases: An Efficient Fault-Tolerant Mechanism for Distributed File Cache Consistency», ACM Symposium on Operating Systems Principles (SOSP), 1989.
- Mike Burrows, «The Chubby lock service for loosely-coupled distributed systems», OSDI, 2006. <https://research.google/pubs/the-chubby-lock-service-for-loosely-coupled-distributed-systems/>
- Diego Ongaro y John Ousterhout, «In Search of an Understandable Consensus Algorithm», USENIX Annual Technical Conference, 2014. <https://raft.github.io/raft.pdf>
- Martin Kleppmann, «How to do distributed locking», 2016. <https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html>
- Documentación de Kubernetes, «Leases». <https://kubernetes.io/docs/concepts/architecture/leases/>
- Wikipedia, «Leader election». <https://en.wikipedia.org/wiki/Leader_election>
