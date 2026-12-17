---
title: Arrendamiento
slug: arrendamiento
category: distributed-systems
kind: pattern
summary: Otorga a un nodo un derecho (propiedad, liderazgo, una copia en caché) que expira de forma automática después de un tiempo acotado a menos que quien lo tiene lo renueve, para que un titular caído o aislado nunca bloquee el sistema para siempre.
aliases:
  - Arrendamiento con límite de tiempo
  - Candado basado en arrendamiento
  - Lease
  - Time-Bound Lease
  - Lease-Based Lock
tags:
  - coordination
  - fault-tolerance
  - leadership
  - distributed-systems
related:
  - candado-distribuido
  - token-de-cercado
  - latido
  - elección-de-líder
  - reloj-de-generación
  - vigilancia-de-estado
  - espera-acotada-por-reloj
  - registro-replicado
---
# Arrendamiento

## Resumen

Un arrendamiento es una concesión con límite de tiempo. Un coordinador le da a un nodo algún derecho, como «eres el único autorizado para ejecutar el proceso de facturación» o «puedes cachear este archivo», durante una duración fija. El titular debe renovar el arrendamiento antes de que expire. Si el titular se cae, se cuelga o pierde la red, deja de renovar, el arrendamiento se agota y el coordinador puede otorgarlo con seguridad a alguien más sin volver a saber nunca del titular original.

## También conocido como

Arrendamiento con límite de tiempo (time-bound lease). Un candado construido sobre un arrendamiento a veces se llama candado basado en arrendamiento (lease-based lock); las sesiones de ZooKeeper y los leases de etcd son implementaciones de arrendamientos con otros nombres.

## Intención

Darle a un nodo acceso exclusivo o privilegiado a un recurso durante un periodo acotado, para que el sistema pueda recuperarse de forma automática cuando el titular falla, sin necesitar la cooperación del titular y sin adivinar si está muerto o solo lento.

## Problema

Operas una flota de instancias idénticas de un planificador, y exactamente una de ellas debería ejecutar la corrida nocturna de facturación a la vez. Ejecutarla dos veces les cobra doble a los clientes; no ejecutarla significa que nadie recibe su factura. Un candado simple en un almacén compartido parece la respuesta: quien escriba primero `billing-run: owner=scheduler-2` gana.

Luego un autoescalador termina `scheduler-2` a la mitad. Su fila de candado se queda ahí. Nadie más puede tomar el candado, porque hasta donde sabe el almacén, `scheduler-2` todavía lo tiene. A una persona operadora le llega una alerta a las 3 a. m. para borrar una fila a mano.

La dificultad de fondo es que en un sistema distribuido no puedes distinguir un nodo caído de uno lento o de uno aislado por una [partición de red](https://en.wikipedia.org/wiki/Network_partition). Cualquier mecanismo que espere a que el titular diga «ya terminé» esperará para siempre cuando el titular no pueda hablar. Necesitas una concesión que termine por sí sola.

## Contexto y fuerzas

- **Las fallas son silenciosas.** Un titular muerto no se despide. El sistema debe avanzar sin él.
- **La exclusividad importa.** Dos titulares a la vez significan trabajo duplicado, escrituras en conflicto o un liderazgo con cerebro dividido.
- **Los relojes son imperfectos.** Cada nodo mide el tiempo con su propio reloj, y los relojes se desvían. Las duraciones medidas en una máquina solo coinciden de forma aproximada con las duraciones medidas en otra.
- **Los procesos se pausan.** La recolección de basura, la migración de máquinas virtuales y el swapping pueden congelar un proceso durante segundos sin que lo note.
- **La velocidad de recuperación compite con la estabilidad.** Los arrendamientos cortos se recuperan rápido, pero cuestan más tráfico de renovación y corren el riesgo de expirar durante tropiezos breves; los arrendamientos largos son baratos, pero dejan el recurso huérfano más tiempo después de una caída.
- **El coordinador debe ser confiable.** Si el estado del arrendamiento en sí puede perderse o divergir entre réplicas, la exclusividad desaparece.

## Solución

Guarda los arrendamientos en un coordinador que sea tolerante a fallas, normalmente un clúster pequeño basado en consenso que replica su estado mediante un [Registro replicado](../registro-replicado/). Un arrendamiento tiene un nombre, un titular, un tiempo de vida (TTL) y una expiración. El protocolo es:

1. **Adquirir.** Un nodo pide el arrendamiento con un TTL. Si nadie lo tiene, o el arrendamiento actual ya expiró, el coordinador lo otorga, registra al titular y devuelve un ID de arrendamiento que aumenta con cada nueva concesión.
2. **Renovar.** El titular refresca periódicamente el arrendamiento, normalmente cada tercio del TTL, lo que empuja la expiración hacia adelante. Las renovaciones actúan como un [Latido](../latido/) que lleva autoridad.
3. **Liberar.** Un titular que termina antes libera el arrendamiento de forma explícita para que los demás no tengan que esperar.
4. **Expirar.** El coordinador revisa las expiraciones usando su propio reloj monotónico. Un arrendamiento expirado se quita, y quien lo adquiera después lo obtiene.

La disciplina crucial está del lado del titular. El titular arranca su propio temporizador **antes** de enviar la solicitud de adquisición o de renovación, y trata el arrendamiento como válido solo hasta ese momento de inicio más el TTL, menos un margen de seguridad por la desviación de los relojes. Como el temporizador del titular arranca antes que el del coordinador, el titular siempre cree que el arrendamiento termina antes de lo que cree el coordinador. Cuando el titular no puede renovar a tiempo, deja de actuar con base en el arrendamiento antes de que se le pueda otorgar a alguien más.

La desviación de los relojes entre máquinas está acotada pero es real, así que el margen importa. El ID del arrendamiento también importa: un titular que estuvo pausado puede despertar creyendo que todavía tiene el arrendamiento. Pasar el ID del arrendamiento como [Token de cercado](../token-de-cercado/) a los recursos posteriores les permite rechazar las escrituras del titular desactualizado.

Los participantes son:

- **Coordinador (gestor de arrendamientos)**: guarda los arrendamientos, los otorga, los renueva y los hace expirar, todo usando su propio reloj monotónico.
- **Titular del arrendamiento**: adquiere, renueva y libera el arrendamiento, y rastrea su propia vista conservadora de la validez.
- **Recurso protegido**: el proceso, la partición o los datos que resguarda el arrendamiento; idealmente revisa el token de cercado.
- **Contendientes**: otros nodos que esperan adquirir el arrendamiento cuando quede libre, a menudo vigilando la clave del arrendamiento.

## Estructura

```mermaid
sequenceDiagram
    participant A as Scheduler A
    participant C as Lease coordinator
    participant B as Scheduler B
    A->>C: acquire("billing-run", ttl 15s)
    C-->>A: granted, leaseId 41
    loop every 5s
        A->>C: renew("billing-run", 41)
        C-->>A: renewed
    end
    Note over A: process pauses or crashes
    B->>C: acquire("billing-run")
    C-->>B: held by A
    Note over C: no renewal for 15s, lease 41 expires
    B->>C: acquire("billing-run", ttl 15s)
    C-->>B: granted, leaseId 42
```

El planificador A adquiere el arrendamiento y lo renueva mucho antes de cada expiración. Cuando A deja de renovar, el coordinador conserva el arrendamiento durante todo el TTL, porque no puede saber si A está muerto o es lento. Solo después de que pasa el TTL obtiene B el arrendamiento, con un ID de arrendamiento más alto. Si A despierta después, su propio temporizador ya le dijo que el arrendamiento se fue, y si de todos modos intenta escribir, el ID de arrendamiento más alto permite que el almacenamiento lo rechace.

## Ejemplo

El coordinador de abajo es un modelo en memoria de lo que proporciona un almacén respaldado por consenso como etcd. Usa `performance.now()`, un reloj monotónico, para que los ajustes del reloj de pared no puedan alargar ni acortar los arrendamientos.

```typescript
import { performance } from "node:perf_hooks";
import { setTimeout as sleep } from "node:timers/promises";

export interface LeaseGrant {
  readonly name: string;
  readonly holder: string;
  readonly leaseId: number;
  readonly ttlMs: number;
}

interface LeaseRecord extends LeaseGrant {
  expiresAt: number; // coordinator's monotonic clock
}

export class LeaseCoordinator {
  private readonly leases = new Map<string, LeaseRecord>();
  private lastLeaseId = 0;

  constructor(private readonly now: () => number = () => performance.now()) {}

  acquire(name: string, holder: string, ttlMs: number): LeaseGrant | undefined {
    const current = this.leases.get(name);
    if (current && current.expiresAt > this.now()) return undefined;
    const record: LeaseRecord = {
      name, holder, ttlMs, leaseId: ++this.lastLeaseId, expiresAt: this.now() + ttlMs,
    };
    this.leases.set(name, record);
    return record;
  }

  renew(name: string, leaseId: number): boolean {
    const current = this.leases.get(name);
    if (!current || current.leaseId !== leaseId || current.expiresAt <= this.now()) return false;
    current.expiresAt = this.now() + current.ttlMs;
    return true;
  }

  release(name: string, leaseId: number): void {
    if (this.leases.get(name)?.leaseId === leaseId) this.leases.delete(name);
  }

  currentLeaseId(name: string): number | undefined {
    const current = this.leases.get(name);
    return current && current.expiresAt > this.now() ? current.leaseId : undefined;
  }
}
```

El titular mantiene una fecha límite local conservadora, renueva a un tercio del TTL y expone un `AbortSignal` que se dispara en el momento en que ya no puede estar seguro de tener el arrendamiento.

```typescript
export class LeaseHolder {
  private grant: LeaseGrant | undefined;
  private validUntil = 0;
  private renewTimer: NodeJS.Timeout | undefined;
  private controller = new AbortController();

  constructor(
    private readonly coordinator: LeaseCoordinator,
    private readonly name: string,
    private readonly nodeId: string,
    private readonly ttlMs = 15_000,
    private readonly driftMarginMs = 500,
  ) {}

  get leaseId(): number | undefined {
    return this.isValid() ? this.grant?.leaseId : undefined;
  }

  get signal(): AbortSignal {
    return this.controller.signal;
  }

  isValid(): boolean {
    return this.grant !== undefined && performance.now() < this.validUntil;
  }

  async tryAcquire(): Promise<boolean> {
    const sentAt = performance.now(); // start the clock before the request
    const grant = this.coordinator.acquire(this.name, this.nodeId, this.ttlMs);
    if (!grant) return false;
    this.grant = grant;
    this.controller = new AbortController();
    this.validUntil = sentAt + this.ttlMs - this.driftMarginMs;
    this.scheduleRenewal();
    return true;
  }

  private scheduleRenewal(): void {
    this.renewTimer = setTimeout(() => this.renew(), this.ttlMs / 3);
  }

  private renew(): void {
    if (!this.grant) return;
    const sentAt = performance.now();
    if (sentAt < this.validUntil && this.coordinator.renew(this.name, this.grant.leaseId)) {
      this.validUntil = sentAt + this.ttlMs - this.driftMarginMs;
      this.scheduleRenewal();
    } else {
      this.lose();
    }
  }

  release(): void {
    if (this.grant) this.coordinator.release(this.name, this.grant.leaseId);
    this.lose();
  }

  private lose(): void {
    clearTimeout(this.renewTimer);
    this.grant = undefined;
    this.controller.abort(new Error(`lease ${this.name} lost`));
  }
}
```

Aquí dos instancias del planificador compiten por la corrida de facturación. La ganadora pasa su ID de arrendamiento con cada escritura para que el almacén de facturas pueda dejar fuera a un titular desactualizado.

```typescript
interface InvoiceStore {
  writeInvoice(customerId: string, cents: number, fencingToken: number): Promise<void>;
}

async function runBillingIfLeader(holder: LeaseHolder, store: InvoiceStore, customers: string[]) {
  if (!(await holder.tryAcquire())) return "another instance is billing";
  try {
    for (const customerId of customers) {
      holder.signal.throwIfAborted(); // stop the moment the lease is in doubt
      const token = holder.leaseId;
      if (token === undefined) throw new Error("lease expired before write");
      await store.writeInvoice(customerId, 4_900, token);
    }
    return "billing complete";
  } finally {
    holder.release();
  }
}

const coordinator = new LeaseCoordinator();
const seenTokens = new Map<string, number>();
const store: InvoiceStore = {
  async writeInvoice(customerId, cents, token) {
    const highest = seenTokens.get("billing") ?? 0;
    if (token < highest) throw new Error(`stale lease ${token}; current is ${highest}`);
    seenTokens.set("billing", token);
    await sleep(5);
    console.log(`invoiced ${customerId} ${cents} cents under lease ${token}`);
  },
};

const a = new LeaseHolder(coordinator, "billing-run", "scheduler-a");
const b = new LeaseHolder(coordinator, "billing-run", "scheduler-b");
const results = await Promise.all([
  runBillingIfLeader(a, store, ["cus_1", "cus_2"]),
  runBillingIfLeader(b, store, ["cus_1", "cus_2"]),
]);
console.log(results); // one "billing complete", one "another instance is billing"
```

En producción, el coordinador es remoto, así que `acquire` y `renew` se vuelven llamadas de red con tiempos de espera. Las partes importantes sobreviven a ese cambio: la fecha límite local arranca antes de que se envíe la solicitud, el intervalo de renovación deja espacio para dos o tres intentos fallidos, y el token de cercado viaja con cada efecto secundario.

## Cuándo usarlo

- Exactamente un nodo debería desempeñar un rol a la vez (planificador, dueño de una partición, líder de un grupo), y las fallas deben recuperarse de forma automática.
- Entregas un derecho que el titular podría nunca devolver porque puede caerse o volverse inalcanzable: candados, copias en caché, la propiedad de un rango.
- Una réplica necesita atender lecturas de forma local sin una ronda de consenso por lectura, y puedes acotar la desviación de los relojes (arrendamientos de líder, titulares de arrendamiento de rangos).
- Los clientes registran estado efímero (registros de servicios, presencia) que debería desaparecer cuando el cliente desaparece.
- Ya tienes un coordinador consistente como etcd, ZooKeeper, Consul o una base de datos con escrituras condicionales.

## Cuándo no usarlo

- La corrección depende de que el titular nunca se traslape con su sucesor, y el recurso protegido no puede revisar un token de cercado. Un proceso pausado puede sobrevivir a su arrendamiento; un arrendamiento por sí solo no puede evitarlo.
- Los relojes de tus nodos pueden saltar o avanzar a ritmos muy distintos (hardware no gestionado, portátiles suspendidas, algunos entornos virtualizados) y no puedes acotar la desviación.
- El trabajo es idempotente y los duplicados son inofensivos. Ejecutarlo en cada nodo, o usar una [Clave de idempotencia](../clave-de-idempotencia/), es más simple que coordinar la exclusividad.
- Solo necesitas información de vida, no autoridad. Un [Latido](../latido/) basta.
- El coordinador en sí es un solo servidor no replicado. Su falla pierde todos los arrendamientos, y su recuperación debe esperar el TTL más largo antes de otorgar algo nuevo.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Se recupera de forma automática de titulares caídos o particionados | La recuperación tarda hasta un TTL completo, durante el cual el recurso no tiene dueño |
| No hay necesidad de distinguir los nodos muertos de los lentos | Depende de una desviación acotada de los relojes entre el titular y el coordinador |
| Las renovaciones también sirven como señal de vida | Un titular pausado todavía puede actuar después de la expiración a menos que se le cerque |
| Hace posibles las lecturas locales baratas para los arrendamientos de líder y de rango | El tráfico de renovación crece con el número de arrendamientos y se reduce a medida que crece el TTL |
| Simple de construir sobre cualquier almacén consistente con escrituras condicionales | Elegir el TTL es un problema de ajuste real sin una respuesta universal |

La tensión central es el TTL. Un TTL corto trae una conmutación por error rápida, pero más carga de renovación y más expiraciones espurias cuando un titular sufre una pausa breve de red o de recolección de basura. Un TTL largo es tranquilo y barato, pero deja el recurso huérfano más tiempo después de una falla real. La mayoría de los sistemas se quedan entre unos cuantos segundos y un minuto, renuevan a un tercio del TTL y agregan cercado para que una expiración espuria cueste algo de trabajo desperdiciado en lugar de datos corrompidos.

## Notas de implementación

- **Usa relojes monotónicos.** Mide las duraciones con `performance.now()` o `process.hrtime.bigint()`, nunca con `Date.now()`, que puede saltar cuando NTP corrige el reloj de pared.
- **Arranca temprano el reloj del titular.** Registra la hora antes de enviar la solicitud, no cuando llega la respuesta. Así el retraso de la red juega a tu favor.
- **Resta un margen por desviación.** La [desviación de los relojes](https://en.wikipedia.org/wiki/Clock_drift) entre máquinas suele ser pequeña, pero un margen de unos cuantos puntos porcentuales del TTL la cubre.
- **Conmutación por error del coordinador.** Un nuevo líder del coordinador que no sabe cuándo se renovaron por última vez los arrendamientos existentes debe suponer que se acaban de renovar y darle a cada uno un TTL completo antes de hacerlo expirar. La descripción del patrón de Joshi señala esto; mantiene seguros los arrendamientos a través de los cambios de líder.
- **Cerca los efectos secundarios.** Dale a cada concesión un ID estrictamente creciente (al estilo del [Reloj de generación](../reloj-de-generación/)) y haz que el almacenamiento rechace los IDs más bajos. El análisis de Martin Kleppmann sobre los candados distribuidos explica por qué esto es necesario.
- **Deja que los contendientes vigilen.** En lugar de sondear, los contendientes pueden suscribirse a la clave del arrendamiento con la [Vigilancia de estado](../vigilancia-de-estado/) e intentar adquirirlo en cuanto se borre o expire.
- **Prueba con un reloj inyectable.** El parámetro `now` del coordinador permite que las pruebas adelanten el tiempo y verifiquen la expiración sin dormir.

## Usos conocidos

- Gray y Cheriton introdujeron los arrendamientos en 1989 para mantener consistentes los archivos cacheados en el sistema distribuido V.
- El servicio de candados Chubby de Google otorga sesiones y candados con arrendamientos, y el maestro de Chubby en sí tiene un arrendamiento de maestro.
- etcd expone leases con TTL; las claves vinculadas a un lease se borran cuando expira, y la elección de líder basada en etcd se construye sobre ellos.
- Las sesiones de Apache ZooKeeper se comportan como arrendamientos: los nodos efímeros desaparecen cuando la sesión agota su tiempo de espera.
- Kubernetes usa objetos Lease del grupo de API `coordination.k8s.io` para los latidos de los nodos y para la elección de líder entre las réplicas de los controladores.
- CockroachDB le asigna a cada rango un titular de arrendamiento (leaseholder) que atiende las lecturas y coordina las escrituras de ese rango.
- Los clientes de HDFS tienen arrendamientos sobre los archivos que están escribiendo, que el NameNode recupera cuando expiran.

## Patrones relacionados

- [Candado distribuido](../candado-distribuido/): un candado es un uso de un arrendamiento; hacer que el candado tenga límite de tiempo es lo que le permite sobrevivir a un titular caído.
- [Token de cercado](../token-de-cercado/): protege los recursos de un titular cuyo arrendamiento expiró mientras estaba pausado.
- [Latido](../latido/): reporta la vida sin otorgar autoridad; las renovaciones de un arrendamiento llevan ambas cosas.
- [Elección de líder](../elección-de-líder/): el líder elegido a menudo tiene un arrendamiento que define por cuánto tiempo está garantizado su liderazgo.
- [Reloj de generación](../reloj-de-generación/): los IDs de arrendamiento crecientes actúan como generaciones para ordenar a los titulares sucesivos.
- [Vigilancia de estado](../vigilancia-de-estado/): permite que los contendientes reaccionen cuando un arrendamiento se libera o expira.
- [Espera acotada por reloj](../espera-acotada-por-reloj/): otro patrón que convierte la incertidumbre acotada de los relojes en un argumento de corrección.
- [Registro replicado](../registro-replicado/): cómo mantiene el coordinador el estado de los arrendamientos durable y consistente.

## Referencias y lecturas adicionales

- Cary G. Gray y David R. Cheriton, «Leases: An Efficient Fault-Tolerant Mechanism for Distributed File Cache Consistency», Proceedings of the 12th ACM Symposium on Operating Systems Principles (SOSP), 1989. <https://doi.org/10.1145/74850.74870>
- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023. <https://martinfowler.com/books/patterns-distributed.html>
- Unmesh Joshi, «Lease», martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/lease.html>
- Mike Burrows, «The Chubby lock service for loosely-coupled distributed systems», OSDI 2006. <https://research.google/pubs/the-chubby-lock-service-for-loosely-coupled-distributed-systems/>
- Martin Kleppmann, «How to do distributed locking», 2016. <https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017, capítulo 8, «The Trouble with Distributed Systems». <https://dataintensive.net/>
- Documentación de Kubernetes, «Leases». <https://kubernetes.io/docs/concepts/architecture/leases/>
- Documentación de etcd, «etcd API» (API de leases). <https://etcd.io/docs/v3.5/learning/api/>
- Wikipedia, «Lease (computer science)». <https://en.wikipedia.org/wiki/Lease_(computer_science)>
