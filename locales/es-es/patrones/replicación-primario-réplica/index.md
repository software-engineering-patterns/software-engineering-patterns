---
title: Replicación primario-réplica
slug: replicación-primario-réplica
category: distributed-systems
kind: pattern
summary: Envía cada escritura a un nodo primario, que transmite sus cambios a réplicas de solo lectura que atienden las lecturas y están listas para la conmutación por error.
aliases:
  - Replicación basada en líder
  - Replicación maestro-esclavo
  - Replicación activo-pasivo
  - Replicación de un solo líder
  - Primary-Replica Replication
  - Leader-Based Replication
  - Master-Slave Replication
  - Active-Passive Replication
  - Single-Leader Replication
tags:
  - replication
  - databases
  - high-availability
  - read-scaling
related:
  - líder-y-seguidores
  - elección-de-líder
  - lecturas-en-seguidores
  - registro-de-escritura-anticipada
  - registro-replicado
  - replicación-multilíder
  - replicación-sin-líder
  - token-de-cercado
---
# Replicación primario-réplica

## Resumen

Un nodo, el primario, acepta todas las escrituras y las registra en un registro de cambios ordenado. Las réplicas copian ese registro y lo aplican en el mismo orden, así que tienen los mismos datos un poco después. Los clientes escriben en el primario y pueden leer de cualquier réplica, y cuando el primario muere, una réplica se promueve para tomar su lugar.

## También conocido como

Replicación basada en líder (leader-based replication), replicación de un solo líder (single-leader replication), replicación activo-pasivo (active-passive replication) y (en documentación más antigua) replicación maestro-esclavo (master-slave replication). *Designing Data-Intensive Applications* de Kleppmann usa «líder» y «seguidor»; la mayoría de los productos de bases de datos ahora dicen «primario» y «réplica» o «standby».

## Intención

Mantener sincronizadas varias copias de un conjunto de datos con un solo orden inequívoco de escrituras, para que puedas escalar las lecturas, sobrevivir a la pérdida de una máquina y ubicar los datos cerca de quienes los leen, sin tener que resolver nunca escrituras en conflicto.

## Problema

Imagina una librería en línea que se ejecuta en un solo servidor PostgreSQL. Las páginas del catálogo, la búsqueda y el historial de pedidos leen de él, y el checkout escribe en él. Dos cosas salen mal a medida que crece el negocio.

Primero, las lecturas saturan el servidor. El noventa y cinco por ciento de las consultas son lecturas, y durante una venta la CPU se queda en el 100 por ciento mientras las escrituras del checkout hacen fila detrás de las búsquedas del catálogo. Podrías comprar una máquina más grande, pero hay un techo, y la curva de precios se vuelve empinada cerca de él.

Segundo, el servidor es un punto único de fallo. Cuando su controladora de disco falla a las 3 a. m., la tienda está caída hasta que alguien restaura el respaldo de anoche en hardware nuevo, y cada pedido tomado desde ese respaldo se pierde.

Quieres más copias de los datos, tanto para repartir las lecturas como para sobrevivir a una caída. Sin embargo, en el momento en que tienes más de una copia, tienes que responder una pregunta difícil: si dos copias aceptan escrituras, ¿qué pasa cuando no coinciden? La respuesta más simple es asegurarte de que nunca puedan.

## Contexto y fuerzas

- **Las lecturas superan a las escrituras.** La mayoría de las aplicaciones de negocio leen mucho más de lo que escriben, así que la capacidad de lectura es lo primero que se agota.
- **Las escrituras necesitan un solo orden.** Restricciones como «las existencias no pueden bajar de cero» o los correos electrónicos únicos son fáciles de hacer cumplir cuando un nodo ve cada escritura en secuencia, y difíciles de otro modo.
- **Durabilidad ante la pérdida de hardware.** Una copia en otra máquina, idealmente en otro dominio de fallo, convierte un fallo de disco en una conmutación por error en lugar de una restauración.
- **Latencia de la copia.** Esperar a que las réplicas confirmen cada escritura hace más lentas las escrituras; no esperar significa que una réplica puede ir atrasada.
- **La conmutación por error es arriesgada.** Promover una réplica suena simple, pero decidir que el primario de verdad está muerto, y asegurarse de que deje de aceptar escrituras, es uno de los problemas difíciles clásicos de la [computación distribuida](https://en.wikipedia.org/wiki/Distributed_computing).
- **Expectativas de la aplicación.** Las personas usuarias esperan ver lo que acaban de escribir. Una réplica desactualizada puede romper esa expectativa.

## Solución

Designa un nodo como primario. Cada escritura va a él. El primario aplica la escritura de forma local y la anexa a un flujo de cambios, normalmente su [registro de escritura anticipada](https://en.wikipedia.org/wiki/Write-ahead_logging) o un registro lógico de cambios de filas. Las réplicas se conectan al primario, reciben ese flujo y lo aplican exactamente en el orden en que el primario lo produjo. Como solo un nodo decide el orden, todas las réplicas pasan por la misma secuencia de estados y no hay conflictos de escritura que resolver.

La replicación puede ser:

- **Síncrona**: el primario espera a que una o más réplicas confirmen antes de confirmar el commit. No pierdes ninguna escritura confirmada si el primario muere, a costa de la latencia de escritura y de bloquearte cuando esa réplica no está disponible.
- **Asíncrona**: el primario confirma de inmediato y las réplicas se ponen al día. Las escrituras son rápidas, pero una conmutación por error puede perder las escrituras más recientes.
- **Semisíncrona**: una réplica es síncrona y el resto son asíncronas, así que al menos dos nodos siempre tienen cada escritura confirmada.

Los participantes son:

- **Primario**: acepta las escrituras, define su orden y publica el flujo de cambios.
- **Réplicas**: aplican el flujo, atienden lecturas si se les permite y son candidatas a la promoción.
- **Flujo de cambios**: el registro ordenado de cambios, identificado por una posición como un número de secuencia del registro (LSN).
- **Enrutador**: la biblioteca cliente, el proxy o la lógica de la cadena de conexión que envía las escrituras al primario y las lecturas a las réplicas.
- **Coordinador de conmutación por error**: un runbook humano, un gestor de clúster o un servicio de consenso que detecta el fallo del primario, promueve una réplica y redirige a los clientes. Consulta [Elección de líder](../elección-de-líder/).

## Estructura

```mermaid
flowchart LR
    App[Application] -->|writes| Router
    App -->|reads| Router
    Router -->|INSERT, UPDATE, DELETE| Primary[(Primary)]
    Router -->|SELECT| R1[(Replica 1)]
    Router -->|SELECT| R2[(Replica 2)]
    Primary -->|change log, sync| R1
    Primary -->|change log, async| R2
    Coord[Failover coordinator] -.->|health checks| Primary
    Coord -.->|promote on failure| R1
```

La aplicación habla con un enrutador. Las escrituras van al primario, que envía su registro de cambios a ambas réplicas; aquí la réplica 1 es síncrona y la réplica 2 es asíncrona. Las lecturas van a las réplicas. El coordinador de conmutación por error vigila al primario y, si desaparece, promueve a la réplica síncrona (que tiene cada escritura confirmada) y le informa al enrutador sobre la nueva topología.

## Ejemplo

El problema más difícil a nivel de aplicación con las réplicas asíncronas es el [rezago de replicación](https://en.wikipedia.org/wiki/Replication_(computing)): un cliente actualiza su dirección de envío, la página se recarga desde una réplica y aparece la dirección antigua. El enrutador de abajo le da a cada sesión consistencia de leer tus propias escrituras recordando la posición del registro del primario después de una escritura y leyendo solo de una réplica que haya reproducido al menos hasta ese punto. El SQL usa las funciones de LSN de PostgreSQL; la interfaz del cliente es mínima a propósito.

```typescript
export interface SqlClient {
  query<Row>(sql: string, params?: unknown[]): Promise<Row[]>;
}

export interface Session {
  id: string;
  lastWriteLsn?: string; // primary log position after this session's latest write
}

export class ReplicationAwareRouter {
  private nextReplica = 0;

  constructor(
    private readonly primary: SqlClient,
    private readonly replicas: SqlClient[],
  ) {}

  async write<Row>(session: Session, sql: string, params: unknown[] = []): Promise<Row[]> {
    const rows = await this.primary.query<Row>(sql, params);
    const [{ lsn }] = await this.primary.query<{ lsn: string }>("SELECT pg_current_wal_lsn()::text AS lsn");
    session.lastWriteLsn = lsn;
    return rows;
  }

  async read<Row>(session: Session, sql: string, params: unknown[] = []): Promise<Row[]> {
    for (let attempt = 0; attempt < this.replicas.length; attempt++) {
      const replica = this.pickReplica();
      if (await this.hasCaughtUp(replica, session.lastWriteLsn)) {
        return replica.query<Row>(sql, params);
      }
    }
    // No replica has our writes yet: fall back to the primary rather than show stale data.
    return this.primary.query<Row>(sql, params);
  }

  private pickReplica(): SqlClient {
    const replica = this.replicas[this.nextReplica % this.replicas.length];
    this.nextReplica++;
    return replica;
  }

  private async hasCaughtUp(replica: SqlClient, lsn: string | undefined): Promise<boolean> {
    if (lsn === undefined) return true; // session has not written anything
    try {
      const [row] = await replica.query<{ ok: boolean }>(
        "SELECT pg_last_wal_replay_lsn() >= $1::pg_lsn AS ok",
        [lsn],
      );
      return row?.ok === true;
    } catch {
      return false; // treat an unreachable replica as not caught up
    }
  }
}
```

Usándolo en un servicio de cuentas:

```typescript
interface Address { line1: string; city: string; postalCode: string }

declare const primaryClient: SqlClient;
declare const replicaClients: SqlClient[];

const router = new ReplicationAwareRouter(primaryClient, replicaClients);

async function updateShippingAddress(session: Session, customerId: string, address: Address) {
  await router.write(
    session,
    "UPDATE customers SET line1 = $2, city = $3, postal_code = $4 WHERE id = $1",
    [customerId, address.line1, address.city, address.postalCode],
  );
}

async function loadAccountPage(session: Session, customerId: string) {
  // Guaranteed to include the address this session just saved.
  const [customer] = await router.read<{ line1: string; city: string }>(
    session,
    "SELECT line1, city FROM customers WHERE id = $1",
    [customerId],
  );
  return customer;
}
```

En una aplicación web, el `lastWriteLsn` de la sesión vive en una cookie o en un almacén de sesiones del lado del servidor, así que sobrevive entre solicitudes e incluso entre instancias de la aplicación. La revisión extra del LSN cuesta una consulta barata; un enrutador de producción cachearía durante unos cientos de milisegundos la posición de reproducción de cada réplica en lugar de preguntar en cada lectura.

## Cuándo usarlo

- Tu carga de trabajo tiene muchas lecturas y la capacidad de lectura de un solo nodo es el cuello de botella.
- Necesitas un standby activo para que perder un servidor cueste minutos de conmutación por error, no horas de restauración.
- Necesitas invariantes fuertes (unicidad, saldos, niveles de existencias) que son más simples de hacer cumplir con un solo flujo ordenado de escrituras.
- Quieres que la analítica, los informes o los respaldos se ejecuten contra una copia sin hacer más lentas las escrituras de producción.
- Quienes escriben están concentrados en una región, o puedes tolerar la latencia entre regiones para las escrituras.

## Cuándo no usarlo

- El rendimiento de escritura es el cuello de botella. Las réplicas solo agregan capacidad de lectura; cada escritura sigue cayendo en un nodo. Particiona los datos en su lugar (consulta [Particiones fijas](../particiones-fijas/) y [Particiones por rango de claves](../particiones-por-rango-de-claves/)), con un primario por partición.
- Las personas usuarias en varias regiones deben escribir con baja latencia, o deben seguir escribiendo mientras están desconectadas. Considera la [Replicación multilíder](../replicación-multilíder/).
- No puedes aceptar ninguna indisponibilidad de escritura durante la conmutación por error. Considera la [Replicación sin líder](../replicación-sin-líder/) y acepta su consistencia más débil.
- Tus lecturas siempre deben estar al día y no puedes enrutar esquivando el rezago. Lee del primario o usa replicación síncrona, lo que erosiona el beneficio.
- El conjunto de datos es pequeño y una base de datos gestionada ya proporciona respaldos y recuperación a un punto en el tiempo que cumplen tus objetivos de recuperación.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Sin conflictos de escritura: un nodo ordena todas las escrituras | El rendimiento de escritura está limitado a lo que puede gestionar un primario |
| Modelo mental simple, compatible con casi cualquier base de datos | Las réplicas asíncronas atienden lecturas desactualizadas |
| La capacidad de lectura escala agregando réplicas | La conmutación por error puede perder escrituras recientes cuando la replicación es asíncrona |
| Un standby activo acorta la recuperación de forma drástica | La conmutación por error es difícil de automatizar con seguridad; el cerebro dividido es un riesgo real |
| Las réplicas pueden alojar respaldos, analítica y informes | La replicación síncrona agrega latencia y puede bloquear las escrituras |

La tensión central está entre la durabilidad y la latencia en el camino de escritura. La replicación síncrona garantiza que una réplica promovida tenga cada escritura confirmada, pero cada commit espera un viaje de ida y vuelta por la red, y una réplica lenta hace lentos a todos. La replicación asíncrona mantiene rápidas las escrituras, pero los últimos segundos de escrituras pueden desaparecer en una conmutación por error, y las lecturas desde las réplicas pueden estar desactualizadas. La mayoría de los equipos se quedan con replicación semisíncrona dentro de una región y replicación asíncrona entre regiones, y luego hacen que la aplicación tolere el rezago con técnicas como el enrutador de leer tus propias escrituras de arriba.

## Notas de implementación

- **La conmutación por error necesita cercado.** Un primario que solo estaba lento, no muerto, puede despertar y seguir aceptando escrituras después de que se promovió una réplica. Eso es el [cerebro dividido](https://en.wikipedia.org/wiki/Split-brain_(computing)). Evítalo haciendo que el primario antiguo pierda su rol mediante un arrendamiento, apagándolo (STONITH, «shoot the other node in the head») o rechazando sus escrituras con un [Token de cercado](../token-de-cercado/).
- **No confíes solo en los tiempos de espera.** Un detector de fallos que se dispara ante una pausa de dos segundos hará una conmutación por error durante las pausas de recolección de basura o los tropiezos de la red. Ajusta el tiempo de espera según el coste de una conmutación por error innecesaria.
- **Supervisa el rezago.** Expón el rezago de las réplicas en segundos y en bytes, alerta sobre él y saca del pool de lectura a las réplicas muy rezagadas.
- **Conoce las otras anomalías de consistencia.** Además de leer tus propias escrituras, las personas usuarias pueden ver que el tiempo retrocede si lecturas consecutivas van a réplicas con distinto rezago. Fijar una sesión a una réplica da lecturas monotónicas.
- **Replicación por sentencias contra replicación por filas.** Replicar sentencias SQL falla con funciones no deterministas como `now()` o valores aleatorios; enviar el registro físico o los cambios lógicos de filas lo evita.
- **Reconstruir réplicas.** Una réplica nueva empieza a partir de una instantánea consistente etiquetada con una posición del registro, y luego transmite los cambios desde esa posición en adelante.
- **Prueba la conmutación por error con regularidad.** Un camino de conmutación por error que nunca se ha ejecutado en producción fallará cuando lo necesites.

## Usos conocidos

- La replicación por streaming de PostgreSQL con réplicas hot standby.
- La replicación origen-réplica de MySQL, incluida la replicación semisíncrona.
- Los replica sets de MongoDB, que eligen un primario de forma automática.
- La replicación de Redis, a menudo combinada con Redis Sentinel para la conmutación por error.
- Apache Kafka, donde cada partición tiene una réplica líder y réplicas seguidoras.
- Los grupos de disponibilidad Always On de Microsoft SQL Server.

## Patrones relacionados

- [Líder y seguidores](../líder-y-seguidores/): la versión de coordinación de clústeres de la misma idea, normalmente construida sobre consenso para que los cambios de liderazgo sean seguros; esta entrada describe la topología de replicación de bases de datos.
- [Elección de líder](../elección-de-líder/): cómo se pone de acuerdo un clúster sobre qué réplica se vuelve el nuevo primario.
- [Lecturas en seguidores](../lecturas-en-seguidores/): atender lecturas desde las réplicas, y las reglas de consistencia que lo hacen seguro.
- [Registro de escritura anticipada](../registro-de-escritura-anticipada/): el flujo de cambios que la mayoría de los primarios envía a sus réplicas.
- [Registro replicado](../registro-replicado/): un registro replicado con consenso, que elimina la ventana de pérdida de datos de la conmutación por error asíncrona.
- [Replicación multilíder](../replicación-multilíder/): varios nodos aceptan escrituras, cambiando la gestión de conflictos por disponibilidad de escritura.
- [Replicación sin líder](../replicación-sin-líder/): ningún primario en absoluto; los clientes escriben en un quórum de réplicas.
- [Token de cercado](../token-de-cercado/): evita que un primario destituido corrompa los datos después de la conmutación por error.

## Referencias y lecturas adicionales

- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, capítulo 5, «Replication». <https://dataintensive.net/>
- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023; el patrón «Leader and Followers» está en línea en martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/leader-follower.html>
- PostgreSQL Global Development Group, «High Availability, Load Balancing, and Replication», documentación de PostgreSQL. <https://www.postgresql.org/docs/current/high-availability.html>
- PostgreSQL Global Development Group, «Log-Shipping Standby Servers», documentación de PostgreSQL. <https://www.postgresql.org/docs/current/warm-standby.html>
- MongoDB, «Replication», manual de MongoDB. <https://www.mongodb.com/docs/manual/replication/>
- Redis, «Redis replication», documentación de Redis. <https://redis.io/docs/latest/operate/oss_and_stack/management/replication/>
- Douglas B. Terry, Alan J. Demers, Karin Petersen, Mike J. Spreitzer, Marvin M. Theimer y Brent B. Welch, «Session Guarantees for Weakly Consistent Replicated Data», Proceedings of the Third International Conference on Parallel and Distributed Information Systems, 1994. El origen de leer tus propias escrituras y de las lecturas monotónicas.
- Microsoft, «Leader Election pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/leader-election>
- Wikipedia, «Replication (computing)». <https://en.wikipedia.org/wiki/Replication_(computing)>
