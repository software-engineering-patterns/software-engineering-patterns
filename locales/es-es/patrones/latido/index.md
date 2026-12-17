---
title: Latido
slug: latido
category: distributed-systems
kind: pattern
summary: Haz que cada nodo envíe un pequeño mensaje periódico a sus pares para que puedan distinguir un nodo vivo de uno muerto o inalcanzable según cuánto tiempo lleva en silencio.
aliases:
  - Keepalive
  - Ping de vida
  - Heartbeat
  - Liveness ping
tags:
  - failure-detection
  - distributed-systems
  - cluster-membership
  - liveness
related:
  - arrendamiento
  - líder-y-seguidores
  - diseminación-por-chismes
  - reloj-de-generación
  - tiempo-de-espera
  - monitorización-de-extremos-de-salud
  - temporizador-de-vigilancia
  - líder-emergente
---
# Latido

## Resumen

Un latido es un mensaje pequeño que un nodo envía a sus pares a un intervalo fijo, sin decir nada más que «sigo aquí». Cada receptor registra cuándo supo por última vez de cada emisor, y cuando un emisor se queda en silencio más tiempo que un tiempo de espera, el receptor sospecha que ha fallado y actúa: elige un nuevo líder, reasigna el trabajo o quita el nodo de una lista de membresía. Los latidos son el [detector de fallos](https://en.wikipedia.org/wiki/Failure_detector) práctico más simple y están debajo de casi cualquier sistema en clúster que vayas a operar.

## También conocido como

Keepalive, ping de vida (liveness ping). En TCP, «keepalive» también nombra una opción de socket específica que sondea las conexiones inactivas; el patrón de aquí funciona a nivel de aplicación y dice algo sobre el proceso, no solo sobre la conexión.

## Intención

Permitir que cada nodo de un clúster se entere, en un tiempo acotado, de que un par dejó de avanzar, para que el clúster pueda rodear el fallo en lugar de esperarlo para siempre.

## Problema

Imagina un planificador de trabajos con un coordinador y veinte workers. El coordinador le entrega a cada worker un lote de trabajos de generación de facturas y espera los resultados. Una tarde, el host de un worker pierde la energía. Desde el punto de vista del coordinador no pasa nada: ni error, ni conexión cerrada, ni mensaje. Un proceso caído no puede anunciar que se cayó.

El coordinador podría esperar a que los trabajos agoten su tiempo de espera, pero la duración de los trabajos varía de segundos a una hora, así que cualquier tiempo de espera por trabajo es demasiado corto para los trabajos largos o demasiado largo para el fallo. Mientras tanto, los clientes esperan facturas que nunca llegarán, y nadie reasigna el trabajo.

El problema de fondo es que, en una red asíncrona, un nodo lento y un nodo muerto parecen idénticos. Los mensajes pueden retrasarse de forma arbitraria, así que ningún observador puede tener la certeza de que un nodo falló. Lo que sí puedes hacer es decidir que un nodo que lleva en silencio «suficiente tiempo» debe tratarse como caído, y hacer que ese silencio sea barato de observar y rápido de detectar.

## Contexto y fuerzas

- **Los procesos caídos están en silencio.** La detección debe estar impulsada por la ausencia de mensajes, lo que significa que alguien tiene que esperar mensajes.
- **Las redes retrasan y pierden paquetes.** Un solo mensaje perdido no prueba nada; una racha de ellos es evidencia.
- **La detección rápida y la detección precisa tiran en sentidos opuestos.** Un tiempo de espera corto nota rápido las caídas y también declara muertos a los nodos sanos pero lentos. Un tiempo de espera largo evita las falsas alarmas y deja el trabajo varado.
- **Las pausas ocurren.** Las pausas de [recolección de basura](https://en.wikipedia.org/wiki/Garbage_collection_(computer_science)), las migraciones de máquinas virtuales y los hosts sobrecargados pueden congelar un proceso sano durante segundos.
- **El tráfico de latidos es sobrecarga.** Con muchos nodos, los latidos de todos contra todos crecen con el cuadrado del tamaño del clúster.
- **Los relojes no coinciden.** Los relojes de pared del emisor y del receptor se desfasan, así que el receptor no puede confiar en las marcas de tiempo que el emisor pone en el mensaje.

## Solución

Cada nodo que debe vigilarse ejecuta un emisor que emite un latido a un intervalo fijo. Cada nodo que vigila ejecuta un monitor que registra la hora local a la que llega cada latido y revisa periódicamente cuánto tiempo lleva en silencio cada emisor. Si el silencio excede un umbral, el monitor cambia su visión de ese nodo y avisa a quien le interese.

Elige el umbral como un múltiplo del intervalo: una regla práctica común es que el tiempo de espera debe cubrir varios latidos perdidos más el retraso esperado de la red, para que un solo paquete perdido no dispare una conmutación por error. Muchos sistemas usan dos umbrales, un nivel «sospechoso» que deja de enviar trabajo nuevo al nodo y un nivel «muerto» que dispara una recuperación costosa.

Los participantes son:

- **Emisor**: envía latidos con un temporizador. Un latido lleva la identidad del emisor y, normalmente, un número de encarnación y un número de secuencia para que puedan ignorarse los mensajes obsoletos o duplicados.
- **Monitor**: mantiene una tabla de las horas en que vio a cada nodo por última vez, medidas con su propio reloj monotónico, la evalúa con un temporizador y emite los cambios de estatus.
- **Lógica de membresía o de recuperación**: reacciona a los cambios de estatus eligiendo un líder, reasignando particiones o actualizando el enrutamiento.
- **Transporte**: a menudo un canal dedicado o un aprovechamiento del tráfico existente. Cualquier solicitud real de un nodo cuenta como evidencia de vida, así que los sistemas ocupados pueden omitir los latidos explícitos mientras fluye el tráfico.

Los latidos pueden fluir en cualquier dirección. En los sistemas de [Líder y seguidores](../líder-y-seguidores/) como Raft, el líder envía latidos a los seguidores, y un seguidor que deja de oírlos inicia una elección. En los pools de workers, los workers envían latidos a un coordinador. En los clústeres grandes, los nodos intercambian contadores de latidos mediante la [Diseminación por chismes](../diseminación-por-chismes/) para que ningún nodo tenga que contactar a todos los demás.

## Estructura

```mermaid
sequenceDiagram
    participant W as Worker (sender)
    participant C as Coordinator (monitor)
    loop every interval (1 s)
        W->>C: heartbeat {from, incarnation, sequence}
        C->>C: lastSeen[W] = now (monotonic)
    end
    Note over W: worker crashes
    C->>C: silence > 3 s: mark suspect, stop assigning
    C->>C: silence > 10 s: mark dead
    C->>C: reassign the worker's jobs
```

El worker envía un latido cada segundo. El coordinador nunca lee la marca de tiempo del worker para decidir si está vivo; mide el silencio con su propio reloj. Después de tres segundos sin un latido, deja de darle trabajos nuevos al worker. Después de diez, se rinde con el worker y reasigna sus trabajos. Si el worker reaparece después, su siguiente latido lo vuelve a vivo, y el número de encarnación le dice al coordinador si es el mismo proceso o uno reiniciado.

## Ejemplo

El ejemplo construye un emisor y un monitor para el planificador de trabajos. El monitor usa un reloj inyectable para que las pruebas puedan mover el tiempo sin dormir.

```typescript
type NodeId = string;
type Liveness = "alive" | "suspect" | "dead";

interface HeartbeatMessage {
  from: NodeId;
  incarnation: number; // changes every time the process restarts
  sequence: number;    // increases with every heartbeat from one incarnation
}

interface HeartbeatTransport {
  send(to: NodeId, message: HeartbeatMessage): Promise<void>;
}

export class HeartbeatSender {
  private sequence = 0;
  private timer: ReturnType<typeof setInterval> | undefined;

  constructor(
    private readonly self: NodeId,
    private readonly incarnation: number,
    private readonly coordinator: NodeId,
    private readonly transport: HeartbeatTransport,
    private readonly intervalMs: number,
  ) {}

  start(): void {
    this.timer = setInterval(() => {
      const message = { from: this.self, incarnation: this.incarnation, sequence: ++this.sequence };
      // A lost heartbeat is information for the monitor, not an error to retry.
      this.transport.send(this.coordinator, message).catch(() => undefined);
    }, this.intervalMs);
  }

  stop(): void {
    clearInterval(this.timer);
  }
}

interface MonitorOptions {
  suspectAfterMs: number;
  deadAfterMs: number;
  checkEveryMs: number;
  now?: () => number; // must be monotonic
  onChange?: (node: NodeId, from: Liveness, to: Liveness, incarnation: number) => void;
}

interface PeerRecord {
  lastSeen: number;
  incarnation: number;
  sequence: number;
  status: Liveness;
}

export class HeartbeatMonitor {
  private readonly peers = new Map<NodeId, PeerRecord>();
  private readonly now: () => number;
  private timer: ReturnType<typeof setInterval> | undefined;

  constructor(private readonly options: MonitorOptions) {
    if (options.deadAfterMs <= options.suspectAfterMs) {
      throw new Error("deadAfterMs must be greater than suspectAfterMs");
    }
    this.now = options.now ?? (() => performance.now());
  }

  receive(message: HeartbeatMessage): void {
    const peer = this.peers.get(message.from);
    if (peer) {
      const older =
        message.incarnation < peer.incarnation ||
        (message.incarnation === peer.incarnation && message.sequence <= peer.sequence);
      if (older) return; // delayed or duplicated packet
    }
    const previous = peer?.status ?? "dead";
    this.peers.set(message.from, {
      lastSeen: this.now(),
      incarnation: message.incarnation,
      sequence: message.sequence,
      status: "alive",
    });
    if (previous !== "alive") this.options.onChange?.(message.from, previous, "alive", message.incarnation);
  }

  statusOf(node: NodeId): Liveness {
    return this.peers.get(node)?.status ?? "dead";
  }

  start(): void {
    this.timer = setInterval(() => this.evaluate(), this.options.checkEveryMs);
  }

  stop(): void {
    clearInterval(this.timer);
  }

  evaluate(): void {
    const now = this.now();
    for (const [node, peer] of this.peers) {
      const silence = now - peer.lastSeen;
      const next: Liveness =
        silence >= this.options.deadAfterMs ? "dead"
        : silence >= this.options.suspectAfterMs ? "suspect"
        : "alive";
      if (next !== peer.status) {
        const from = peer.status;
        peer.status = next;
        this.options.onChange?.(node, from, next, peer.incarnation);
      }
    }
  }
}
```

El coordinador conecta el monitor con su tabla de trabajos. Los workers sospechosos dejan de recibir trabajos nuevos; los workers muertos pierden los trabajos que tenían.

```typescript
interface JobTable {
  jobsHeldBy(worker: NodeId): Promise<string[]>;
  requeue(jobIds: string[], reason: string): Promise<void>;
}

declare const jobs: JobTable;
const assignable = new Set<NodeId>();

const monitor = new HeartbeatMonitor({
  suspectAfterMs: 3_000,
  deadAfterMs: 10_000,
  checkEveryMs: 500,
  onChange: async (worker, from, to, incarnation) => {
    console.info(`worker ${worker} (incarnation ${incarnation}): ${from} -> ${to}`);
    if (to === "alive") assignable.add(worker);
    else assignable.delete(worker);
    if (to === "dead") {
      const held = await jobs.jobsHeldBy(worker);
      await jobs.requeue(held, `worker ${worker} missed heartbeats for 10 s`);
    }
  },
});
monitor.start();

// Called by the RPC layer for every heartbeat that arrives.
export function onHeartbeat(message: HeartbeatMessage): void {
  monitor.receive(message);
}

// On each worker:
// new HeartbeatSender("worker-07", Date.now(), "coordinator", transport, 1_000).start();
```

Tres detalles importan. La vida se mide con `performance.now()` en el coordinador, así que los saltos del reloj de pared por la sincronización de hora no pueden simular un fallo. El número de encarnación le permite al coordinador ignorar un latido retrasado de un proceso anterior y notar que un worker que «vuelve» es en realidad un proceso nuevo que perdió su estado en memoria. Y volver a encolar el trabajo de un worker muerto solo es seguro si el worker, en caso de que resulte estar vivo después de todo, ya no puede confirmar resultados; ese es el trabajo de un [Arrendamiento](../arrendamiento/) o de un [Token de cercado](../token-de-cercado/), no del latido.

## Cuándo usarlo

- Un clúster debe notar los nodos caídos o particionados y reaccionar sin una persona: conmutación por error del líder, reasignación de particiones, reencolado de trabajos.
- Los seguidores necesitan saber que su líder está vivo para poder iniciar una elección cuando no lo esté.
- Un coordinador reparte trabajo de larga duración y debe recuperarlo de los workers que desaparecen.
- Los clientes mantienen sesiones o candados en un servidor, y el servidor debe expirarlos cuando el cliente desaparece.
- Las conexiones pasan por firewalls o balanceadores de carga que descartan los flujos inactivos, y un mensaje periódico mantiene abierto el camino.

## Cuándo no usarlo

- Interacciones de una sola solicitud, donde un [Tiempo de espera](../tiempo-de-espera/) por solicitud ya te dice todo lo que te diría un latido.
- Revisiones de salud externas por parte de un balanceador de carga o un orquestador; eso es el [Monitorización de extremos de salud](../monitorización-de-extremos-de-salud/), una sonda por extracción de la disponibilidad de un servicio en lugar de la vida entre pares.
- Como tu único mecanismo de seguridad para la propiedad exclusiva. Un latido puede decirte que un nodo probablemente está muerto; no puede impedir que un nodo pausado despierte y actúe. Usa un arrendamiento con cercado.
- Clústeres muy grandes y planos con latidos de todos contra todos. El tráfico crece de forma cuadrática; usa chismes o una jerarquía en su lugar.
- Detectar un proceso atascado desde dentro del mismo proceso; un [Temporizador de vigilancia](../temporizador-de-vigilancia/) encaja mejor.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Simple de implementar y de razonar | No puede distinguir un nodo muerto de uno lento o particionado |
| Tiempo de detección acotado, fijado por configuración | Los tiempos de espera son una suposición; las suposiciones equivocadas causan conmutaciones por error falsas o una recuperación lenta |
| Barato por mensaje, y el tráfico real puede sustituirlo | El número de mensajes crece con el tamaño del clúster, de forma cuadrática si es de todos contra todos |
| Funciona igual para líderes, workers, clientes y sesiones | Un nodo puede estar lo bastante vivo para enviar latidos y aun así ser incapaz de hacer trabajo real |
| Los cambios de estatus son una señal operativa valiosa | Una conmutación por error disparada por una sospecha falsa puede causar más daño que el fallo original |

La tensión central es la velocidad contra la precisión. Cada milisegundo que le quitas al tiempo de espera hace la recuperación más rápida y los falsos positivos más frecuentes, y un falso positivo no es gratis: dispara elecciones, movimiento de datos y trabajo duplicado, lo que añade carga justo en el momento en que el sistema ya está bajo estrés. Empieza con un tiempo de espera de varios intervalos que supere con holgura tu peor pausa observada, mide con qué frecuencia ves sospechas falsas y solo entonces apriétalo. Donde necesites umbrales adaptativos, un detector de acumulación que emite un nivel de sospecha en lugar de una respuesta de sí o no funciona mejor que un número fijo.

## Notas de implementación

- **Mide el silencio con un reloj monotónico** en el receptor. Nunca compares la marca de tiempo del emisor con el reloj de pared del receptor.
- **Mantén los latidos fuera del camino crítico.** Si los latidos comparten una cola de un solo hilo con solicitudes pesadas, un nodo ocupado pero sano parece muerto. Algunos sistemas les dan una conexión dedicada o prioridad.
- **Haz que el latido refleje la salud real** cuando eso importe: un hilo de latidos que se ejecuta mientras el bucle de eventos principal está atascado cuenta una mentira. Enviar desde el mismo bucle que hace el trabajo suele ser más honesto.
- **Usa dos umbrales.** «Sospechoso» es barato de actuar (deja de enviar trabajo nuevo); «muerto» dispara una recuperación costosa.
- **La detección por acumulación phi**, de Hayashibara y sus colegas, modela la distribución de los tiempos entre llegadas y emite un nivel de sospecha. Apache Cassandra y Akka usan variantes de ella.
- **Escala con chismes o con jerarquía.** Los protocolos al estilo SWIM sondean unos cuantos pares aleatorios en cada ronda y difunden los cambios de membresía por chismes, manteniendo constante la carga por nodo.
- **Prueba con un reloj inyectable y un transporte falso con pérdidas.** Descarta uno de cada tres mensajes, añade variación y revisa que nadie sea declarado muerto.
- **Lleva la identidad.** Incluir un valor de encarnación o de [Reloj de generación](../reloj-de-generación/) distingue un nodo reiniciado de uno que solo estuvo en silencio.

## Usos conocidos

- Los líderes de Raft envían mensajes `AppendEntries` vacíos como latidos; los seguidores que no oyen nada dentro de un tiempo de espera de elección aleatorio inician una elección. etcd y Consul están construidos sobre Raft.
- Los clientes de Apache ZooKeeper envían pings para mantener vivas las sesiones; cuando una sesión agota su tiempo de espera, se borran sus nodos efímeros.
- Los nodos de Kubernetes renuevan objetos `Lease` en el namespace `kube-node-lease` como latidos, y el controlador de nodos marca como no listos a los nodos que dejan de renovar.
- Los consumidores de Apache Kafka envían latidos al coordinador del grupo, que rebalancea las particiones cuando un consumidor se detiene.
- Apache Cassandra intercambia el estado de los latidos mediante chismes y aplica un detector de fallos por acumulación phi.
- Los DataNodes de Apache Hadoop HDFS envían latidos al NameNode, que vuelve a replicar los bloques de los DataNodes que considera muertos.

## Patrones relacionados

- [Arrendamiento](../arrendamiento/): una concesión con límite de tiempo que se renueva con mensajes parecidos a latidos; el arrendamiento, no el latido, es lo que hace segura la propiedad.
- [Líder y seguidores](../líder-y-seguidores/): los latidos del líder les dicen a los seguidores cuándo iniciar una elección.
- [Diseminación por chismes](../diseminación-por-chismes/): difunde los contadores de latidos por clústeres grandes sin tráfico de todos contra todos.
- [Reloj de generación](../reloj-de-generación/): etiqueta los latidos y el liderazgo con una época para que puedan reconocerse los líderes obsoletos y los nodos reiniciados.
- [Líder emergente](../líder-emergente/): se apoya en la membresía basada en latidos para elegir como líder al nodo vivo más antiguo.
- [Tiempo de espera](../tiempo-de-espera/): la contraparte por solicitud; el tiempo de espera de un latido es un tiempo de espera sobre el silencio y no sobre una llamada.
- [Monitorización de extremos de salud](../monitorización-de-extremos-de-salud/): revisiones de salud externas por extracción en lugar de mensajes de vida entre pares.
- [Temporizador de vigilancia](../temporizador-de-vigilancia/): detecta un proceso colgado de forma local; los latidos lo detectan desde otros nodos.

## Referencias y lecturas adicionales

- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023. Capítulo «Heartbeat». <https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi, «Heartbeat», martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/heartbeat.html>
- Tushar Deepak Chandra y Sam Toueg, «Unreliable Failure Detectors for Reliable Distributed Systems», *Journal of the ACM* 43(2), 1996.
- Naohiro Hayashibara, Xavier Défago, Rami Yared y Takuya Katayama, «The φ Accrual Failure Detector», Proceedings of the 23rd IEEE Symposium on Reliable Distributed Systems (SRDS), 2004.
- Abhinandan Das, Indranil Gupta y Ashish Motivala, «SWIM: Scalable Weakly-consistent Infection-style Process Group Membership Protocol», Proceedings of the International Conference on Dependable Systems and Networks (DSN), 2002.
- Diego Ongaro y John Ousterhout, «In Search of an Understandable Consensus Algorithm», USENIX Annual Technical Conference, 2014. <https://raft.github.io/raft.pdf>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, capítulo 8, «The Trouble with Distributed Systems». <https://dataintensive.net/>
- Documentación de Kubernetes, «Leases». <https://kubernetes.io/docs/concepts/architecture/leases/>
- Wikipedia, «Heartbeat (computing)». <https://en.wikipedia.org/wiki/Heartbeat_(computing)>
