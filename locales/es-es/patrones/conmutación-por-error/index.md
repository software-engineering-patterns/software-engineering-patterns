---
title: Conmutación por error
slug: conmutación-por-error
category: resilience
kind: pattern
summary: Mantén lista una copia redundante de un componente crítico, detecta cuando el activo falla y cambia el trabajo a la copia, asegurándote de que el antiguo no pueda seguir actuando como si todavía estuviera a cargo.
aliases:
  - Conmutación activo-pasivo
  - Conmutación primario-en espera
  - Cambio planificado
  - Failover
  - Active-Passive Failover
  - Primary-Standby Failover
  - Switchover
tags:
  - availability
  - redundancy
  - disaster-recovery
  - distributed-systems
related:
  - elección-de-líder
  - replicación-primario-réplica
  - token-de-cercado
  - latido
  - estabilidad-estática
  - monitorización-de-extremos-de-salud
  - alternativa-de-respaldo
  - arrendamiento
---
# Conmutación por error

## Resumen

La conmutación por error es cambiar el trabajo de un componente que falló a una réplica en espera redundante que puede hacer el mismo trabajo. Una conmutación por error completa tiene cuatro pasos: detectar que el componente activo falló, decidir que cambiar es la respuesta correcta, promover a la réplica en espera y redirigir a los clientes hacia ella, y cercar al componente antiguo para que no pueda seguir aceptando trabajo. La mayor parte de la dificultad, y la mayoría de las interrupciones causadas por la propia conmutación por error, viven en los pasos de detección y de cercado.

## También conocido como

Conmutación por error activo-pasivo (active-passive failover), conmutación por error primario-en espera (primary-standby failover). Un cambio planificado y deliberado (por mantenimiento o un simulacro) a menudo se llama *switchover*; volver después de que el original se recupera es *failback*.

## Intención

Restaurar el servicio rápido después de perder un componente que no puede simplemente reintentarse, como una base de datos primaria, un balanceador de carga o un centro de datos completo, moviendo su papel a un componente equivalente que se preparó de antemano.

## Problema

Una tienda en línea guarda sus pedidos en una sola base de datos primaria. Un servidor en espera en otra zona de disponibilidad recibe un flujo continuo de cambios de la primaria mediante la [Replicación primario-réplica](../replicación-primario-réplica/). A las 2:13 a. m. falla el controlador de disco de la primaria. Cada escritura falla, el checkout se detiene y se llama a la persona ingeniera de guardia.

Lo que pasa después decide la duración de la interrupción. Si promover a la réplica en espera es un runbook de cuarenta pasos, la tienda está caída una hora. Si la promoción es automática, la tienda podría volver en treinta segundos, y ahí es donde empiezan los problemas sutiles. ¿La primaria de verdad estaba muerta, o el enlace de red del monitor estaba fallando? Si la primaria antigua sigue viva y algunos servidores de aplicación todavía le escriben, ahora tienes dos primarias aceptando pedidos, una situación llamada [cerebro dividido](https://en.wikipedia.org/wiki/Split-brain_(computing)). Si la replicación era asíncrona, los últimos segundos de pedidos confirmados en la primaria antigua nunca llegaron a la réplica en espera; después de la promoción esos pedidos desaparecieron o, peor, vuelven después y entran en conflicto.

El incidente de GitHub de octubre de 2018 muestra lo que está en juego. Una interrupción de red de 43 segundos hizo que sus herramientas de bases de datos promovieran réplicas en otra región; algunas escrituras solo habían llegado a las primarias originales, y conciliar los dos conjuntos de datos llevó a más de 24 horas de servicio degradado. La conmutación por error es esencial, y una conmutación descuidada puede convertir un tropiezo corto en una interrupción larga.

## Contexto y fuerzas

- **Algunos componentes no pueden hacerse sin estado.** Una base de datos primaria, el líder de un broker de mensajes o un módulo de seguridad de hardware para pagos guardan estado; no puedes simplemente levantar otro desde cero.
- **La detección es incierta.** En un sistema distribuido, un nodo lento y un nodo muerto parecen iguales desde fuera. Cada detector intercambia velocidad por falsas alarmas.
- **La replicación tiene un retraso.** Con la replicación asíncrona, la réplica en espera va un poco atrás; promoverla pierde la diferencia. La replicación síncrona lo evita, pero añade latencia a cada escritura.
- **Dos líderes son peor que ninguno.** El cerebro dividido corrompe los datos de formas que pueden tardar días en desenredarse.
- **Tanto el tiempo de recuperación como el punto de recuperación importan.** El [objetivo de tiempo de recuperación](https://en.wikipedia.org/wiki/Recovery_time_objective) (RTO) acota cuánto tiempo puedes estar caído; el [objetivo de punto de recuperación](https://en.wikipedia.org/wiki/Recovery_point_objective) (RPO) acota cuántos datos puedes perder.
- **Las réplicas en espera cuestan dinero y se echan a perder.** Una réplica en espera que nunca atiende tráfico se paga todos los días y puede no funcionar cuando se necesita.

## Solución

Ejecuta una réplica en espera que se mantenga lo bastante cerca del componente activo para tomar su lugar, y automatiza (o al menos escribe un script para) el cambio. Diseña cada uno de los cuatro pasos de forma explícita.

1. **Detectar.** Supervisa el componente activo con un [Latido](../latido/) o revisiones de salud desde más de un punto de observación. Exige varios fallos consecutivos antes de declararlo muerto, para que un solo paquete perdido no dispare una conmutación por error.
2. **Decidir.** Elige el nuevo componente activo mediante una sola autoridad: una [Elección de líder](../elección-de-líder/) entre candidatos, un almacén de coordinación respaldado por consenso o una persona. Prefiere la réplica en espera con el menor retraso de replicación, y niégate a promover una que vaya demasiado atrás si la pérdida de datos excediera tu RPO.
3. **Promover y redirigir.** Haz que la réplica en espera admita escrituras, luego apunta a los clientes hacia ella: actualiza un registro DNS, mueve una dirección IP virtual, cambia el valor en un registro de servicios o haz que los clientes descubran por sí mismos la primaria actual.
4. **Cercar.** Asegura que el componente activo antiguo no pueda aceptar trabajo, aunque vuelva. Las técnicas van desde revocar un [Arrendamiento](../arrendamiento/) que guarda, a hacer que el almacenamiento rechace las escrituras con un [Token de cercado](../token-de-cercado/) antiguo, hasta cortarle la energía (STONITH: «shoot the other node in the head», dispárale al otro nodo en la cabeza).

Los participantes son:

- **Componente activo (primario)**: atiende el tráfico.
- **Componentes en espera**: calientes (en ejecución, replicados, listos al instante), tibios (en ejecución, necesitan algo de preparación) o fríos (aprovisionados a partir de respaldos bajo demanda). Más caliente es más rápido y más caro.
- **Detector de fallos**: vigila el componente activo.
- **Coordinador de la conmutación por error**: toma la decisión única y autoritativa y la registra, típicamente con un número de época que aumenta de forma monótona.
- **Mecanismo de redirección**: cómo encuentran los clientes el nuevo componente activo.
- **Mecanismo de cercado**: cómo se evita que actúe el componente activo antiguo.

La conmutación por error está entre varios patrones relacionados. La [Replicación primario-réplica](../replicación-primario-réplica/) produce la réplica en espera; la conmutación por error la usa. La [Elección de líder](../elección-de-líder/) es una forma de hacer seguro el paso de «decidir». La [Alternativa de respaldo](../alternativa-de-respaldo/) cambia a un comportamiento *distinto*, normalmente degradado (un precio en caché, un valor predeterminado); la conmutación por error cambia a una copia *equivalente* del mismo componente. La [Estabilidad estática](../estabilidad-estática/) aboga por diseños donde la conmutación por error es un no-evento porque cada réplica ya atiende tráfico (activo-activo) y la capacidad está aprovisionada de antemano. Los cambios de tráfico planificados como el [Despliegue azul-verde](../despliegue-azul-verde/) usan la misma mecánica de redirección para los lanzamientos en lugar de para los fallos.

## Estructura

```mermaid
sequenceDiagram
    participant App as Order service
    participant Coord as Coordination store
    participant Ctl as Failover controller
    participant P as Primary (epoch 7)
    participant S as Standby
    App->>Coord: who is primary?
    Coord-->>App: P, epoch 7
    App->>P: write order (epoch 7)
    Ctl->>P: health check
    Note over P: disk controller fails
    Ctl->>P: health check (fails 3 times)
    Ctl->>S: check health and replication lag
    Ctl->>Coord: compare-and-set epoch 7 to 8, primary = S
    Ctl->>P: fence (best effort)
    Ctl->>S: promote with epoch 8
    Coord-->>App: change: S, epoch 8
    App->>S: write order (epoch 8)
```

El almacén de coordinación es la única fuente de verdad. El controlador declara muerta a la primaria solo después de fallos repetidos, registra la decisión con un compare-and-set que incrementa la época (para que dos controladores no puedan ganar ambos), cerca a la primaria antigua y promueve a la réplica en espera. Las aplicaciones vigilan el almacén y cambian. La época viaja con cada escritura, así que una primaria antigua que despierta puede reconocerse y rechazarse.

## Ejemplo

Este controlador de conmutación por error en TypeScript gestiona un par de bases de datos de pedidos. El almacén de coordinación (etcd, ZooKeeper, Consul o una tabla de base de datos con actualizaciones condicionales) proporciona el compare-and-set; el cliente de administración de la base de datos envuelve las operaciones de promoción y de cercado del proveedor.

```typescript
export interface DbNode {
  id: string;
  host: string;
}

export interface ClusterState {
  primaryId: string;
  epoch: number; // increases on every failover; doubles as a fencing token
}

export interface CoordinationStore {
  read(): Promise<ClusterState>;
  compareAndSet(expectedEpoch: number, next: ClusterState): Promise<boolean>;
  watch(listener: (state: ClusterState) => void): void;
}

export interface DatabaseAdmin {
  ping(node: DbNode, signal: AbortSignal): Promise<void>;
  replicationLagBytes(node: DbNode): Promise<number>;
  promote(node: DbNode, epoch: number): Promise<void>;
  fence(node: DbNode, epoch: number, signal: AbortSignal): Promise<void>;
}

export interface FailoverOptions {
  failureThreshold: number;  // consecutive failed checks before acting
  checkTimeoutMs: number;
  maxLagBytes: number;       // refuse promotions that would lose more than this (the RPO)
  cooldownMs: number;        // minimum time between failovers, to prevent flapping
}

export class FailoverController {
  private consecutiveFailures = 0;
  private lastFailoverAt = 0;

  constructor(
    private readonly nodes: Map<string, DbNode>,
    private readonly store: CoordinationStore,
    private readonly admin: DatabaseAdmin,
    private readonly options: FailoverOptions,
    private readonly alert: (message: string) => void,
  ) {}

  async check(): Promise<void> {
    const state = await this.store.read();
    const primary = this.nodes.get(state.primaryId);
    if (!primary) throw new Error(`unknown primary ${state.primaryId}`);

    try {
      await this.admin.ping(primary, AbortSignal.timeout(this.options.checkTimeoutMs));
      this.consecutiveFailures = 0;
      return;
    } catch {
      this.consecutiveFailures++;
    }
    if (this.consecutiveFailures < this.options.failureThreshold) return;
    if (Date.now() - this.lastFailoverAt < this.options.cooldownMs) {
      this.alert("primary unhealthy but failover is in cooldown; human decision needed");
      return;
    }
    await this.failOver(state, primary);
  }

  private async failOver(state: ClusterState, oldPrimary: DbNode): Promise<void> {
    const candidate = await this.pickCandidate(oldPrimary.id);
    if (!candidate) {
      this.alert("primary down and no standby is healthy and caught up; not failing over");
      return;
    }

    const next: ClusterState = { primaryId: candidate.id, epoch: state.epoch + 1 };
    if (!(await this.store.compareAndSet(state.epoch, next))) return; // another controller acted

    try {
      await this.admin.fence(oldPrimary, next.epoch, AbortSignal.timeout(this.options.checkTimeoutMs));
    } catch {
      // Unreachable nodes cannot be fenced directly; the epoch check on writes still protects us.
    }
    await this.admin.promote(candidate, next.epoch);
    this.consecutiveFailures = 0;
    this.lastFailoverAt = Date.now();
    this.alert(`failed over from ${oldPrimary.id} to ${candidate.id} (epoch ${next.epoch})`);
  }

  private async pickCandidate(excludeId: string): Promise<DbNode | undefined> {
    let best: { node: DbNode; lag: number } | undefined;
    for (const node of this.nodes.values()) {
      if (node.id === excludeId) continue;
      try {
        await this.admin.ping(node, AbortSignal.timeout(this.options.checkTimeoutMs));
        const lag = await this.admin.replicationLagBytes(node);
        if (lag <= this.options.maxLagBytes && (!best || lag < best.lag)) best = { node, lag };
      } catch {
        // unhealthy standby; skip it
      }
    }
    return best?.node;
  }
}
```

El lado de la aplicación sigue al almacén de coordinación y envía la época con cada escritura. La base de datos (o un proxy delgado frente a ella) rechaza las escrituras cuya época es menor que la más alta que ha visto, lo que evita que una primaria antigua revivida acepte pedidos.

```typescript
export interface Order {
  id: string;
  customerId: string;
  totalCents: number;
}

export class StaleEpochError extends Error {}

export interface OrdersConnection {
  insertOrder(order: Order, epoch: number): Promise<void>; // throws StaleEpochError if fenced
}

export class OrderRepository {
  private state: ClusterState;

  constructor(
    initial: ClusterState,
    store: CoordinationStore,
    private readonly connect: (nodeId: string) => OrdersConnection,
  ) {
    this.state = initial;
    store.watch((next) => {
      if (next.epoch > this.state.epoch) this.state = next;
    });
  }

  async save(order: Order): Promise<void> {
    const { primaryId, epoch } = this.state;
    try {
      await this.connect(primaryId).insertOrder(order, epoch);
    } catch (error) {
      if (error instanceof StaleEpochError && this.state.epoch > epoch) {
        // A failover happened while we were writing; retry once on the new primary.
        await this.connect(this.state.primaryId).insertOrder(order, this.state.epoch);
        return;
      }
      throw error;
    }
  }
}

declare const nodes: Map<string, DbNode>;
declare const store: CoordinationStore;
declare const admin: DatabaseAdmin;
declare const pager: { page(message: string): void };
declare function openConnection(nodeId: string): OrdersConnection;

const controller = new FailoverController(nodes, store, admin, {
  failureThreshold: 3,
  checkTimeoutMs: 2_000,
  maxLagBytes: 1_048_576,
  cooldownMs: 15 * 60_000,
}, (message) => pager.page(message));
setInterval(() => void controller.check().catch((e: unknown) => pager.page(String(e))), 5_000);

const orders = new OrderRepository(await store.read(), store, openConnection);
await orders.save({ id: "ord_8812", customerId: "cus_42", totalCents: 12_500 });
```

Tres decisiones en este código cargan con la mayor parte de la seguridad. El umbral de fallos y los tiempos de espera significan que una conmutación por error real tarda unos quince segundos, lo que es más lento de lo que podría ser y mucho menos probable que se dispare ante un tropiezo. El enfriamiento significa que el controlador no oscilará de un lado a otro; un segundo fallo dentro de quince minutos va a una persona. Y la época, registrada mediante compare-and-set y revisada en cada escritura, hace que el cerebro dividido sea detectable e inofensivo aun cuando no se pueda llegar a la primaria antigua para cercarla. El reintento en `save` es seguro solo porque insertar un pedido con un ID fijo es idempotente.

## Cuándo usarlo

- Un componente con estado (base de datos primaria, líder de broker, planificador único) es un [punto único de fallo](https://en.wikipedia.org/wiki/Single_point_of_failure) y no puede hacerse activo-activo de forma barata.
- Tu RTO es más corto que el tiempo que tomaría reparar o reconstruir el componente que falló.
- Puedes mantener una réplica en espera lo bastante cerca en estado para cumplir tu RPO, mediante replicación síncrona o asíncrona de bajo retraso.
- Necesitas resiliencia ante el fallo de un sitio o una región completa, como parte de un plan de [recuperación ante desastres](https://en.wikipedia.org/wiki/Disaster_recovery).
- Tienes una autoridad fiable para la decisión (un almacén de consenso, un servicio gestionado en la nube o una persona de guardia).

## Cuándo no usarlo

- El componente no tiene estado. Ejecuta varias instancias detrás de un balanceador de carga en su lugar; no hay nada que conmutar.
- Puedes ejecutar activo-activo con capacidad aprovisionada de antemano. La [Estabilidad estática](../estabilidad-estática/) evita por completo un cambio de modo en el momento del fallo.
- No puedes cercar a la primaria antigua y no puedes detectar las escrituras antiguas. La conmutación por error automática sin cercado arriesga el cerebro dividido; mantén manual la conmutación hasta que puedas.
- La pérdida de datos es inaceptable y la replicación es asíncrona. Pasa a la replicación síncrona o haz de la conmutación por error una decisión humana con una aceptación explícita de la pérdida de datos.
- El «fallo» en realidad es lentitud bajo carga. Conmutar a una réplica en espera idéntica mueve la sobrecarga; usa el [Descarte de carga](../descarte-de-carga/) o cambios de capacidad.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Restaura el servicio en segundos o minutos en lugar de horas | La capacidad en espera se paga y a menudo está inactiva |
| Sobrevive a la pérdida de hardware, de una zona o de una región | Las detecciones falsas causan conmutaciones innecesarias, cada una con riesgo y posible pérdida de datos |
| Bien soportada por bases de datos gestionadas, servicios DNS y gestores de clústeres | El cerebro dividido es posible sin un cercado cuidadoso |
| Facilita el mantenimiento mediante cambios planificados | La replicación asíncrona significa que las escrituras recientes pueden perderse |
| Puede ensayarse y medirse contra el RTO y el RPO | Los caminos que rara vez se ejercitan se rompen; la conmutación sin probar a menudo falla cuando se necesita |

La tensión central está entre la velocidad y la certeza. Un detector rápido acorta las interrupciones pero conmuta ante tropiezos transitorios, y cada conmutación por error conlleva riesgo: escrituras perdidas, cachés frías, clientes lentos para reconectarse. Un detector cauteloso evita las falsas alarmas pero alarga las interrupciones reales. Ajusta los umbrales a tu RTO, protege la corrección con épocas y cercado sin importar la velocidad, y practica la conmutación por error con regularidad para que se sepa que el camino funciona. Muchos equipos automatizan la detección y la promoción dentro de una zona, donde el riesgo es bajo, y mantienen la conmutación entre regiones como una decisión humana.

## Notas de implementación

- **Cerca con tokens, no con esperanza.** Matar el proceso antiguo es un mejor esfuerzo. Una época que aumenta de forma monótona y que revisa la capa de almacenamiento es lo que de verdad evita el cerebro dividido. Consulta [Token de cercado](../token-de-cercado/).
- **Usa un quórum para la decisión.** Un solo monitor de un lado de una partición de red promoverá alegremente a una réplica en espera mientras la primaria está bien. Detecta desde varios puntos de observación, y decide mediante un almacén respaldado por consenso.
- **Evita la oscilación.** Exige varios fallos consecutivos, impón un enfriamiento y no vuelvas de forma automática; el regreso es un cambio planificado.
- **Cuidado con las cachés de los clientes.** La redirección basada en DNS está limitada por los valores de tiempo de vida y por los clientes que guardan las direcciones en caché para siempre. Mantén cortos los TTL, o haz que los clientes busquen la primaria mediante un registro o un extremo gestionado.
- **Calienta la réplica en espera.** Una réplica en espera promovida con cachés frías puede colapsar bajo la carga completa. Envíale algo de tráfico de lectura, o precalienta las cachés, para que esté lista.
- **Ensaya con regularidad.** Ejecuta cambios planificados, simulacros del patrón [Día de simulacro](../día-de-simulacro/) y experimentos de [Ingeniería del caos](../ingeniería-del-caos/). Mide el RTO y el RPO reales, no los números del documento de diseño.
- **Registra la decisión.** Registra cada conmutación por error con la época, la razón y el retraso de replicación medido para que la conciliación de datos sea posible después.

## Usos conocidos

- Los despliegues Multi-AZ de Amazon RDS mantienen una réplica en espera síncrona en otra zona y conmutan por error de forma automática, actualizando el registro DNS del extremo de la base de datos.
- Patroni gestiona la alta disponibilidad de PostgreSQL usando un almacén de configuración distribuido (etcd, Consul, ZooKeeper o Kubernetes) como la fuente de verdad del liderazgo.
- Redis Sentinel supervisa las primarias de Redis, acuerda el fallo mediante un quórum de sentinels y promueve una réplica.
- La conmutación por error de DNS de Amazon Route 53 enruta el tráfico a un extremo secundario cuando fallan las revisiones de salud de la primaria.
- keepalived usa VRRP (Virtual Router Redundancy Protocol, RFC 5798) para mover una dirección IP virtual entre hosts.
- Los clústeres de Pacemaker usan dispositivos de cercado STONITH para apagar un nodo que falló antes de mover sus recursos.

## Patrones relacionados

- [Elección de líder](../elección-de-líder/): una forma segura de decidir qué nodo se vuelve activo.
- [Replicación primario-réplica](../replicación-primario-réplica/): mantiene actualizados los datos de la réplica en espera; su retraso fija tu RPO.
- [Token de cercado](../token-de-cercado/): rechaza el trabajo de una primaria depuesta, la defensa clave contra el cerebro dividido.
- [Arrendamiento](../arrendamiento/): autoridad acotada en el tiempo que expira sola si quien la tiene se queda en silencio.
- [Latido](../latido/): el detector de fallos habitual que dispara la conmutación por error.
- [Estabilidad estática](../estabilidad-estática/): prefiere los diseños activo-activo donde no hay un paso de conmutación que pueda salir mal.
- [Monitorización de extremos de salud](../monitorización-de-extremos-de-salud/): las revisiones de salud que usan el DNS y los balanceadores de carga para conmutar por error.
- [Alternativa de respaldo](../alternativa-de-respaldo/): cambia a un comportamiento distinto y degradado en lugar de a una réplica equivalente.

## Referencias y lecturas adicionales

- Wikipedia, «Failover». <https://en.wikipedia.org/wiki/Failover>
- Microsoft, «Architecture strategies for disaster recovery», Azure Well-Architected Framework. <https://learn.microsoft.com/en-us/azure/well-architected/reliability/disaster-recovery>
- Microsoft, «Architecture strategies for designing for redundancy», Azure Well-Architected Framework. <https://learn.microsoft.com/en-us/azure/well-architected/reliability/redundancy>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017, capítulo 5, «Replication» (consulta «Handling Node Outages»). <https://dataintensive.net/>
- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023. Cubre la elección de líder, los relojes de generación y los arrendamientos. <https://martinfowler.com/articles/patterns-of-distributed-systems/>
- GitHub, «October 21 post-incident analysis», The GitHub Blog, 2018. <https://github.blog/2018-10-30-oct21-post-incident-analysis/>
- Documentación de PostgreSQL, «Failover». <https://www.postgresql.org/docs/current/warm-standby-failover.html>
- Amazon Web Services, «Creating Amazon Route 53 health checks» (incluye la conmutación por error de DNS), Amazon Route 53 Developer Guide. <https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/dns-failover.html>
- S. Nadas (editor), «Virtual Router Redundancy Protocol (VRRP) Version 3 for IPv4 and IPv6», RFC 5798, IETF, 2010. <https://www.rfc-editor.org/rfc/rfc5798>
