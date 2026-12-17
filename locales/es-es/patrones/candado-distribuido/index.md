---
title: Candado distribuido
slug: candado-distribuido
category: distributed-systems
kind: pattern
summary: Usa un servicio de candados compartido y tolerante a fallas para que solo un proceso entre muchas máquinas realice una pieza de trabajo dada a la vez.
aliases:
  - Mutex distribuido
  - Candado de clúster
  - Distributed Lock
  - Distributed Mutex
  - Cluster Lock
tags:
  - coordination
  - concurrency
  - mutual-exclusion
  - leases
related:
  - arrendamiento
  - token-de-cercado
  - elección-de-líder
  - bloqueo-pesimista-fuera-de-línea
  - control-de-concurrencia-optimista
  - latido
  - quórum
---
# Candado distribuido

## Resumen

Un candado distribuido da [exclusión mutua](https://en.wikipedia.org/wiki/Mutual_exclusion) entre procesos en distintas máquinas. Un proceso adquiere el candado de un servicio de candados compartido antes de tocar un recurso compartido y lo libera después. Como el titular puede caerse o detenerse, el candado expira después de un tiempo de vida, lo que significa que en realidad es un arrendamiento, y la corrección entonces necesita también un [Token de cercado](../token-de-cercado/).

## También conocido como

Mutex distribuido (distributed mutex), candado de clúster (cluster lock). Los servicios de candados normalmente lo implementan con un [Arrendamiento](../arrendamiento/).

## Intención

Asegurar que a lo más un proceso a la vez realice una operación que no debe ejecutarse de forma concurrente, incluso cuando los procesos se ejecutan en distintas máquinas y cualquiera de ellos puede fallar.

## Problema

Una plataforma de facturación ejecuta su proceso nocturno de facturas en seis instancias idénticas de workers, por redundancia. Cada worker despierta a las 02:00 y genera las facturas de los clientes cuyo periodo de facturación terminó. La primera noche, los seis lo hacen: cada cliente recibe seis facturas y seis cargos a su tarjeta.

Un mutex dentro del proceso no ayuda, porque los seis workers no comparten memoria. Un candado de fila retenido dentro de una transacción de base de datos durante toda la corrida funciona hasta que la corrida tarda cuarenta minutos y la transacción bloquea el vacuum, la replicación y a cada otro escritor de esa tabla. Lo que necesitan los workers es un candado que viva fuera de todos ellos, que cada uno pueda ver y que no se quede bloqueado para siempre si el worker que lo tiene se cae a la mitad.

La misma forma de problema aparece en todas partes: solo una instancia debería ejecutar una migración de esquema, reconstruir una caché, rotar una credencial o procesar los archivos de una cubeta compartida.

## Contexto y fuerzas

- **Sin memoria compartida.** Los procesos se coordinan solo mediante mensajes o un almacén compartido.
- **Los titulares fallan.** Un proceso puede caerse mientras tiene el candado, así que el candado debe liberarse solo en algún momento.
- **Los titulares se detienen.** Una pausa de recolección de basura, una página enviada al swap o una máquina virtual congelada pueden detener un proceso durante segundos sin que lo note. Cuando se reanuda, puede creer que todavía tiene un candado que ya expiró.
- **Los relojes no son confiables.** La expiración depende del tiempo, y el [desfase de reloj](https://en.wikipedia.org/wiki/Clock_skew) entre máquinas rompe la lógica ingenua de expiración.
- **Eficiencia contra corrección.** A veces un candado solo evita trabajo duplicado (molesto pero inofensivo); a veces evita la corrupción (inaceptable). Los dos necesitan una fuerza muy distinta.
- **El servicio de candados también puede fallar.** Un candado guardado en un solo nodo desaparece con él o, después de una conmutación por error a una réplica desactualizada, puede otorgarse dos veces.

## Solución

Guarda el estado del candado en un servicio compartido y adquiérelo con una escritura condicional atómica: «pon esta clave con mi ID de dueño único solo si no existe», con un tiempo de vida (TTL). El titular hace su trabajo, renueva el TTL periódicamente si el trabajo es largo y libera el candado con otra operación condicional: «borra esta clave solo si todavía tiene mi ID de dueño». La revisión del ID de dueño evita que un proceso cuyo candado expiró borre el candado de alguien más.

El análisis de Martin Kleppmann separa dos propósitos, y deberías saber cuál tienes:

- **Eficiencia.** El candado evita el trabajo duplicado. Si de vez en cuando falla y se ejecutan dos procesos, pagas algo de cómputo desperdiciado o un correo duplicado. Un solo nodo de Redis o una fila de base de datos suele bastar.
- **Corrección.** Dos titulares concurrentes corromperían los datos o le cobrarían dos veces a un cliente. Entonces necesitas un servicio de candados construido sobre consenso (ZooKeeper, etcd, Consul o Chubby), y necesitas que cada escritura al recurso protegido lleve un [Token de cercado](../token-de-cercado/) que el recurso revise. Un candado basado en TTL por sí solo no puede ser correcto, porque un titular pausado no puede saber que su arrendamiento expiró.

Los participantes son:

- **Servicio de candados**: guarda el estado del candado, hace cumplir la adquisición y la liberación atómicas y hace expirar los candados abandonados. Idealmente replicado con consenso.
- **Cliente del candado**: genera un ID de dueño único, adquiere, renueva y libera.
- **Recurso protegido**: la base de datos, el almacén de archivos o la API externa que se resguarda; para la corrección debe validar los tokens de cercado.
- **Arrendamiento**: el TTL que acota cuánto tiempo puede un titular muerto bloquear a los demás.

## Estructura

```mermaid
sequenceDiagram
    participant W1 as Worker 1
    participant L as Lock service
    participant W2 as Worker 2
    W1->>L: SET lock:invoices owner=w1 NX PX 30000
    L-->>W1: OK
    W2->>L: SET lock:invoices owner=w2 NX PX 30000
    L-->>W2: nil (held)
    loop every 10 s while working
        W1->>L: extend if owner=w1
    end
    W1->>L: delete if owner=w1
    L-->>W1: released
    W2->>L: SET lock:invoices owner=w2 NX PX 30000
    L-->>W2: OK
```

El worker 1 adquiere el candado de forma atómica; el intento del worker 2 falla porque la clave existe. El worker 1 renueva mientras trabaja y borra la clave solo después de revisar que todavía es el dueño. En el siguiente intento, el worker 2 adquiere el candado. Si el worker 1 se hubiera caído, la clave habría expirado después de 30 segundos y el worker 2 la habría adquirido entonces.

## Ejemplo

Este candado en TypeScript usa comandos de Redis mediante una pequeña interfaz cliente: `SET key value NX PX ttl` para adquirir, y scripts de Lua para extender y liberar solo cuando quien llama todavía es el dueño. Es adecuado para los candados de eficiencia. La sección de uso muestra dónde un candado de corrección agregaría el cercado.

```typescript
export interface RedisLike {
  set(key: string, value: string, mode: "NX", expiry: "PX", ttlMs: number): Promise<"OK" | null>;
  eval(script: string, keys: string[], args: (string | number)[]): Promise<number>;
}

const EXTEND_IF_OWNER = `
  if redis.call("GET", KEYS[1]) == ARGV[1] then
    return redis.call("PEXPIRE", KEYS[1], ARGV[2])
  end
  return 0
`;

const RELEASE_IF_OWNER = `
  if redis.call("GET", KEYS[1]) == ARGV[1] then
    return redis.call("DEL", KEYS[1])
  end
  return 0
`;

export class LockLostError extends Error {}

export class DistributedLock {
  constructor(
    private readonly redis: RedisLike,
    private readonly ttlMs = 30_000,
  ) {}

  /** Runs work while holding the lock; returns undefined if another process holds it. */
  async withLock<T>(name: string, work: (signal: AbortSignal) => Promise<T>): Promise<T | undefined> {
    const key = `lock:${name}`;
    const owner = crypto.randomUUID();

    const acquired = await this.redis.set(key, owner, "NX", "PX", this.ttlMs);
    if (acquired !== "OK") return undefined;

    const lost = new AbortController();
    const renew = setInterval(async () => {
      try {
        const extended = await this.redis.eval(EXTEND_IF_OWNER, [key], [owner, this.ttlMs]);
        if (extended !== 1) lost.abort(new LockLostError(`lost lock ${name}`));
      } catch (error) {
        lost.abort(error); // cannot confirm ownership: assume it is gone
      }
    }, Math.floor(this.ttlMs / 3));

    try {
      return await work(lost.signal);
    } finally {
      clearInterval(renew);
      await this.redis.eval(RELEASE_IF_OWNER, [key], [owner]).catch(() => 0); // expiry cleans up anyway
    }
  }
}
```

El proceso nocturno de facturas lo usa para que solo uno de los seis workers haga la corrida. El trabajo revisa la señal de aborto entre cliente y cliente, así que un worker que pierde su candado se detiene rápido en lugar de seguir a ciegas.

```typescript
interface Customer { id: string }

declare const redis: RedisLike;
declare function customersDueForInvoice(): AsyncIterable<Customer>;
declare function generateInvoice(customerId: string, period: string): Promise<void>;

const locks = new DistributedLock(redis, 30_000);

export async function runNightlyInvoicing(period: string): Promise<void> {
  const result = await locks.withLock(`invoicing:${period}`, async (signal) => {
    let count = 0;
    for await (const customer of customersDueForInvoice()) {
      signal.throwIfAborted();
      // generateInvoice is idempotent per (customer, period), so a rare double run is harmless.
      await generateInvoice(customer.id, period);
      count++;
    }
    return count;
  });

  if (result === undefined) console.info(`invoicing ${period}: another worker holds the lock`);
  else console.info(`invoicing ${period}: ${result} invoices generated`);
}
```

Fíjate en el comentario sobre `generateInvoice`. La revisión de aborto reduce la ventana en la que dos workers se traslapan, pero no puede cerrarla: un worker puede pausarse justo después de que `throwIfAborted` devuelve, su candado puede expirar y otro worker puede empezar. Por eso este candado se combina con una operación idempotente (una restricción única sobre el cliente y el periodo). Si no puedes hacer idempotente la operación, emite un token de cercado al adquirir y haz que la base de datos rechace los tokens desactualizados; consulta [Token de cercado](../token-de-cercado/).

## Cuándo usarlo

- Varias instancias de un servicio podrían ejecutar el mismo proceso programado, y quieres que lo haga una.
- Exactamente un proceso a la vez debería realizar una migración, una reconstrucción de caché, una rotación de credenciales o una compactación.
- Un recurso externo compartido (un archivo, una cuenta de terceros, un sistema heredado) no puede manejar escritores concurrentes y no ofrece transacciones propias.
- Necesitas una sección crítica corta entre servicios, y también puedes cercar o hacer idempotentes las escrituras que protege.

## Cuándo no usarlo

- El recurso es una base de datos que admite transacciones o escrituras condicionales. Usa en su lugar el [Control de concurrencia optimista](../control-de-concurrencia-optimista/), una restricción única o un candado de fila en una transacción corta.
- Necesitas una sola instancia activa de larga duración, como un planificador o un primario. La [Elección de líder](../elección-de-líder/) es el patrón hecho a propósito, aunque normalmente descansa sobre el mismo mecanismo de arrendamiento.
- Estás bloqueando un registro de negocio mientras una persona usuaria lo edita durante minutos u horas; eso es un [Bloqueo pesimista fuera de línea](../bloqueo-pesimista-fuera-de-línea/), una preocupación distinta, a nivel de aplicación.
- Necesitas corrección, pero tu servicio de candados es un solo nodo o un almacén replicado sin consenso, y no puedes agregar cercado.
- Trabajo de alto rendimiento que podría particionarse en su lugar: dale a cada worker su propio fragmento de claves y evita el candado por completo.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Modelo mental simple: adquirir, trabajar, liberar | No puede garantizar la exclusión por sí solo; las pausas y los problemas de reloj lo rompen |
| Funciona entre lenguajes, hosts y servicios | Agrega una dependencia de la disponibilidad del servicio de candados |
| La expiración evita que los titulares caídos bloqueen para siempre | Ajustar el TTL es un equilibrio entre el tiempo de recuperación y la expiración falsa |
| Los servicios basados en consenso dan garantías fuertes | Los servicios basados en consenso agregan latencia y costo operativo |
| Barato de agregar para los casos de uso de eficiencia | Es fácil confundir un candado de eficiencia con un candado de corrección |

La tensión central está entre la vivacidad y la seguridad. Un candado que nunca expira es seguro mientras su titular vive y bloquea el sistema para siempre cuando muere. Un candado que expira mantiene el sistema en movimiento, pero permite, con una sincronización poco común, dos titulares. Ningún valor de TTL elimina esa ventana, porque un proceso no puede detectar su propia pausa. La resolución honesta es decidir qué tipo de candado necesitas: acepta un traslape poco común y haz idempotente el trabajo, o haz que el recurso protegido haga cumplir la exclusión con tokens de cercado.

## Notas de implementación

- **Un dueño único por adquisición.** Usa un valor aleatorio por cada adquisición, no un nombre de host, para que un proceso reiniciado no pueda liberar un candado que ya no tiene.
- **Libera solo si eres el dueño.** Un `DEL` simple después de la expiración borra el candado de otro proceso. Siempre compara y borra de forma atómica.
- **Renueva a una fracción del TTL.** Renovar a un tercio deja espacio para una renovación perdida. Detén el trabajo cuando falle la renovación.
- **Elige el TTL a propósito.** Es tu tiempo de recuperación en el peor caso después de una caída, y también la pausa mínima que causa traslape.
- **Conoce el modelo de fallas de tu servicio de candados.** Redis con replicación asíncrona puede perder un candado en una conmutación por error. El algoritmo Redlock, que adquiere una mayoría de nodos independientes de Redis, se debatió a fondo entre Kleppmann y el autor de Redis, Salvatore Sanfilippo; lee ambas posturas antes de depender de él para la corrección.
- **Prefiere los servicios de consenso para la corrección.** Los znodes secuenciales efímeros de ZooKeeper, los leases de etcd con la API `Lock` y las sesiones de Consul están hechos para esto, y exponen revisiones que crecen de forma monotónica que puedes usar como tokens de cercado.
- **Evita retener el candado durante E/S lenta** cuando puedas; las secciones críticas más cortas dejan menos espacio para las pausas.

## Usos conocidos

- El servicio de candados Chubby de Google, que Bigtable y GFS usaron para la elección de líder y los candados de grano grueso.
- Apache ZooKeeper, cuya receta de candado usa znodes secuenciales efímeros.
- etcd, cuya API de concurrencia ofrece `Lock` y `Unlock` vinculados a un lease.
- Las sesiones de HashiCorp Consul y el comando `consul lock`.
- Los candados `SET NX PX` de Redis y el algoritmo Redlock.
- Los advisory locks de PostgreSQL, para procesos que ya comparten una base de datos.

## Patrones relacionados

- [Arrendamiento](../arrendamiento/): una concesión acotada en el tiempo; la mayoría de los candados distribuidos son arrendamientos, y la expiración del arrendamiento es de donde viene la brecha de seguridad.
- [Token de cercado](../token-de-cercado/): el número que crece de forma monotónica que permite que el recurso protegido rechace a un titular de candado desactualizado; necesario para la corrección.
- [Elección de líder](../elección-de-líder/): un candado de larga duración que hace líder a una instancia; el mismo mecanismo, con distinta duración y propósito.
- [Bloqueo pesimista fuera de línea](../bloqueo-pesimista-fuera-de-línea/): bloquea registros de negocio entre sesiones de personas usuarias dentro de la base de datos de una aplicación.
- [Control de concurrencia optimista](../control-de-concurrencia-optimista/): detecta las escrituras en conflicto al confirmar en lugar de evitarlas; a menudo encaja mejor cuando el recurso es una base de datos.
- [Latido](../latido/): cómo se enteran los servicios de candados de que un titular sigue vivo y conservan su arrendamiento.
- [Quórum](../quórum/): el acuerdo de mayoría que hace seguros los servicios de candados basados en consenso ante las fallas de nodos.

## Referencias y lecturas adicionales

- Martin Kleppmann, «How to do distributed locking», 2016. <https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html>
- Salvatore Sanfilippo, «Is Redlock safe?», antirez.com, 2016. <http://antirez.com/news/101>
- Mike Burrows, «The Chubby lock service for loosely-coupled distributed systems», 7th USENIX Symposium on Operating Systems Design and Implementation (OSDI), 2006. <https://research.google/pubs/the-chubby-lock-service-for-loosely-coupled-distributed-systems/>
- Patrick Hunt, Mahadev Konar, Flavio P. Junqueira y Benjamin Reed, «ZooKeeper: Wait-free coordination for Internet-scale systems», USENIX Annual Technical Conference, 2010. <https://www.usenix.org/conference/usenix-atc-10/zookeeper-wait-free-coordination-internet-scale-systems>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, capítulo 8, «The Trouble with Distributed Systems». <https://dataintensive.net/>
- Redis, «Distributed Locks with Redis», documentación de Redis. <https://redis.io/docs/latest/develop/clients/patterns/distributed-locks/>
- etcd, «API reference: concurrency», documentación de etcd. <https://etcd.io/docs/v3.5/dev-guide/api_concurrency_reference_v3/>
- Cary G. Gray y David R. Cheriton, «Leases: An Efficient Fault-Tolerant Mechanism for Distributed File Cache Consistency», Proceedings of the 12th ACM Symposium on Operating Systems Principles (SOSP), 1989.
- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023; el patrón «Lease» está en línea en martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/time-bound-lease.html>
- Wikipedia, «Distributed lock manager». <https://en.wikipedia.org/wiki/Distributed_lock_manager>
