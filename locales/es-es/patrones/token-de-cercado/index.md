---
title: Token de cercado
slug: token-de-cercado
category: distributed-systems
kind: pattern
summary: Emite un número que crece de forma monotónica con cada concesión de candado o arrendamiento, y haz que el recurso protegido rechace cualquier solicitud que lleve un número menor que uno que ya haya visto.
aliases:
  - Número de cercado
  - Secuenciador de candado
  - Fencing Token
  - Fencing Number
  - Lock Sequencer
tags:
  - coordination
  - leases
  - split-brain
  - safety
related:
  - candado-distribuido
  - arrendamiento
  - reloj-de-generación
  - elección-de-líder
  - control-de-concurrencia-optimista
  - replicación-primario-réplica
  - receptor-idempotente
---
# Token de cercado

## Resumen

Un token de cercado es un número que un servicio de candados entrega con cada candado o arrendamiento, y que aumenta cada vez. El titular envía el token con cada escritura al recurso protegido, y el recurso recuerda el token más alto que ha aceptado y rechaza cualquier cosa más antigua. Un proceso que perdió su candado sin saberlo, porque se pausó o quedó particionado, queda así «cercado» y no puede corromper los datos.

## También conocido como

Número de cercado (fencing number). Chubby de Google llama al equivalente un «secuenciador» (sequencer). Los protocolos de consenso y el [Reloj de generación](../reloj-de-generación/) de Joshi usan la misma idea con los nombres de época, periodo o generación.

## Intención

Hacer segura la exclusión mutua incluso cuando los titulares de candados pueden detenerse, perder su arrendamiento y reanudarse sin notarlo, moviendo la revisión final del cliente, que no puede saber que estuvo pausado, al recurso, que ve cada escritura.

## Problema

Una empresa de pagos opera un exportador de liquidaciones: un proceso que, una vez por hora, tiene un [Candado distribuido](../candado-distribuido/) y escribe el archivo de liquidación de esa hora en un almacén compartido del que el banco lo recoge. Se ejecutan dos instancias por redundancia; el candado asegura que solo una escriba.

Un día, la instancia A adquiere el candado con un arrendamiento de 30 segundos y empieza a escribir. A la mitad, su entorno de ejecución hace una pausa larga de [recolección de basura](https://en.wikipedia.org/wiki/Tracing_garbage_collection), su máquina virtual se migra en vivo, y se congela durante 40 segundos. El arrendamiento expira. La instancia B adquiere el candado, escribe un archivo completo y correcto, y termina. Luego A despierta. Desde el punto de vista de A no ha pasado el tiempo; todavía «tiene» el candado, y escribe sus filas de liquidación a medio terminar, ya desactualizadas, sobre el archivo de B. El banco recoge un archivo corrompido.

A revisó el candado antes de escribir, y renovó su arrendamiento a tiempo. Nada de eso ayudó, porque la pausa ocurrió entre la revisión y la escritura. Ninguna cantidad de revisiones del lado del cliente cierra esa ventana: un proceso no puede detectar su propia pausa en el momento en que está pausado. Esta es la brecha que Martin Kleppmann destacó en su análisis de 2016 sobre los candados distribuidos.

## Contexto y fuerzas

- **Los procesos se pausan sin aviso.** La recolección de basura, la suspensión de máquinas virtuales, el swapping y la E/S bloqueada pueden detener un proceso durante segundos o minutos.
- **Las redes retrasan los mensajes.** Una escritura enviada antes de que el arrendamiento expirara puede llegar después de que expiró.
- **Los arrendamientos deben expirar.** Sin expiración, un titular caído bloquea a todos para siempre; con expiración, dos procesos pueden creer que tienen el candado.
- **Solo el recurso ve la verdad.** El sistema de almacenamiento ve las escrituras en el orden en que las aplica, sin importar lo que crea cada cliente.
- **Los recursos varían en capacidad.** Algunos pueden guardar y comparar un token; algunas APIs de terceros no pueden.
- **Los tokens deben tener un orden total.** El recurso necesita decidir «más nuevo o más antiguo» sin consultar al servicio de candados.

## Solución

Haz que el servicio de candados adjunte un número que crece de forma monotónica a cada concesión. Cada adquisición exitosa recibe un número más alto que cualquier adquisición anterior de ese candado. Los servicios de candados basados en consenso ya tienen esos números: el ID de transacción de ZooKeeper (zxid) o la versión de un znode, la revisión de etcd, un periodo de Raft, una secuencia de base de datos.

El cliente incluye su token en cada solicitud al recurso protegido. El recurso conserva, por objeto protegido, el token más alto que ha aceptado. Aplica una solicitud solo si el token de la solicitud es mayor o igual que ese valor guardado, actualizando el valor guardado conforme avanza, y en caso contrario rechaza la solicitud. La revisión y la escritura deben ser un solo paso atómico, normalmente una actualización condicional.

Ahora repite el problema. A adquiere el token 33. Después B adquiere el token 34 y escribe con él; el almacén registra 34. A despierta y escribe con el token 33. El almacén ve 33 < 34 y rechaza la escritura. A se entera de que perdió el candado y se detiene. El archivo de B queda intacto.

Los participantes son:

- **Emisor de tokens**: el servicio de candados o de arrendamientos; garantiza tokens estrictamente crecientes por candado.
- **Cliente**: adquiere el candado, recibe el token y lo envía con cada escritura.
- **Recurso protegido**: guarda el token más alto visto por objeto y rechaza los tokens más antiguos de forma atómica.
- **Token**: un entero, o una tupla como (periodo, secuencia), con un orden total.

## Estructura

```mermaid
sequenceDiagram
    participant A as Exporter A
    participant L as Lock service
    participant B as Exporter B
    participant S as Settlement store
    A->>L: acquire lock
    L-->>A: granted, token 33
    Note over A: long pause, lease expires
    B->>L: acquire lock
    L-->>B: granted, token 34
    B->>S: write file, token 34
    S-->>B: ok (highest = 34)
    A->>S: write file, token 33
    S-->>A: rejected, 33 < 34
```

El servicio de candados es la única parte que emite tokens, y solo los aumenta. El almacén es la única parte que los hace cumplir. Ninguno depende de relojes, y ninguno necesita saber si A estuvo pausado, particionado o simplemente lento: un token más antiguo siempre se rechaza una vez que se usó uno más nuevo.

## Ejemplo

El siguiente TypeScript usa PostgreSQL para ambos roles, lo que es realista para muchos equipos: una tabla `locks` con una secuencia emite los tokens, y la tabla `settlement_files` los hace cumplir. La misma estructura funciona con revisiones de etcd o zxids de ZooKeeper como tokens y con cualquier almacén que admita escrituras condicionales.

```typescript
export interface SqlClient {
  query<Row>(sql: string, params?: unknown[]): Promise<Row[]>;
}

export interface Grant { name: string; owner: string; token: bigint }

export class StaleTokenError extends Error {
  constructor(public readonly fileId: string, public readonly token: bigint) {
    super(`write to ${fileId} rejected: token ${token} is older than the latest accepted`);
    this.name = "StaleTokenError";
  }
}

// Schema:
//   CREATE SEQUENCE lock_tokens;
//   CREATE TABLE locks (name text PRIMARY KEY, owner text NOT NULL, token bigint NOT NULL, expires_at timestamptz NOT NULL);
//   CREATE TABLE settlement_files (id text PRIMARY KEY, body text NOT NULL, fencing_token bigint NOT NULL);

export class LeaseLockService {
  constructor(private readonly db: SqlClient) {}

  /** Grants the lock with a fresh, strictly higher token, or returns undefined if it is held. */
  async acquire(name: string, ttlMs: number): Promise<Grant | undefined> {
    const owner = crypto.randomUUID();
    const rows = await this.db.query<{ token: string }>(
      `INSERT INTO locks (name, owner, token, expires_at)
       VALUES ($1, $2, nextval('lock_tokens'), now() + $3 * interval '1 millisecond')
       ON CONFLICT (name) DO UPDATE
         SET owner = EXCLUDED.owner, token = EXCLUDED.token, expires_at = EXCLUDED.expires_at
         WHERE locks.expires_at < now()
       RETURNING token::text AS token`,
      [name, owner, ttlMs],
    );
    return rows[0] ? { name, owner, token: BigInt(rows[0].token) } : undefined;
  }
}

export class SettlementStore {
  constructor(private readonly db: SqlClient) {}

  /** Writes only if no newer token has already written this file. */
  async writeFile(fileId: string, body: string, token: bigint): Promise<void> {
    const rows = await this.db.query<{ id: string }>(
      `INSERT INTO settlement_files (id, body, fencing_token)
       VALUES ($1, $2, $3)
       ON CONFLICT (id) DO UPDATE
         SET body = EXCLUDED.body, fencing_token = EXCLUDED.fencing_token
         WHERE settlement_files.fencing_token <= EXCLUDED.fencing_token
       RETURNING id`,
      [fileId, body, token.toString()],
    );
    if (rows.length === 0) throw new StaleTokenError(fileId, token);
  }
}
```

El exportador adquiere una concesión y pasa su token en cada escritura. Si la escritura se rechaza, el exportador sabe con certeza que otro proceso tiene un candado más nuevo, y se detiene.

```typescript
declare const db: SqlClient;
declare function buildSettlementFile(hour: string): Promise<string>;

const lockService = new LeaseLockService(db);
const store = new SettlementStore(db);

export async function exportSettlement(hour: string): Promise<"written" | "skipped" | "fenced"> {
  const grant = await lockService.acquire(`settlement:${hour}`, 30_000);
  if (!grant) return "skipped";

  const body = await buildSettlementFile(hour); // may take a while; we might pause here

  try {
    await store.writeFile(`settlement-${hour}`, body, grant.token);
    return "written";
  } catch (error) {
    if (error instanceof StaleTokenError) {
      console.warn(`exporter fenced off for ${hour}: a newer holder has written`);
      return "fenced";
    }
    throw error;
  }
}
```

El almacén usa `<=` en lugar de `<` para que un titular pueda escribir el mismo archivo varias veces con su propio token, por ejemplo, en fragmentos o al reintentar. Como la comparación y la actualización ocurren en una sola sentencia, no hay ventana entre la revisión y la escritura, que es exactamente la ventana que rompió el diseño basado solo en el candado.

## Cuándo usarlo

- Un [Candado distribuido](../candado-distribuido/) o un [Arrendamiento](../arrendamiento/) protege datos cuya corrupción sería inaceptable, no solo trabajo duplicado.
- Después de una conmutación por error en la [Replicación primario-réplica](../replicación-primario-réplica/), para evitar que un primario destituido acepte o envíe escrituras.
- Un líder elegido mediante la [Elección de líder](../elección-de-líder/) escribe en un almacenamiento compartido, y un líder antiguo podría seguir ejecutándose.
- El recurso protegido está bajo tu control y puede guardar un número y compararlo de forma atómica.
- Quienes escriben pueden pausarse durante periodos impredecibles: entornos de ejecución con recolección de basura, máquinas virtuales, contenedores en hosts ocupados.

## Cuándo no usarlo

- El candado solo evita el trabajo duplicado, y el trabajo es idempotente. Haz en su lugar que la operación sea un [Receptor idempotente](../receptor-idempotente/) y sáltate la fontanería de los tokens.
- El recurso no puede revisar tokens, como una API de terceros que no controlas. El cercado no puede ayudar ahí; necesitas claves de idempotencia, reconciliación o un diseño distinto.
- Una sola base de datos ya serializa a quienes escriben. El [Control de concurrencia optimista](../control-de-concurrencia-optimista/) con una columna de versión da la misma protección por fila sin un servicio de candados aparte.
- El emisor de tokens en sí no es seguro. Los tokens de un servicio de candados que puede otorgar el mismo candado dos veces, como un solo nodo con conmutación por error asíncrona, no tienen garantía de crecer.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Hace segura la exclusión basada en candados a pesar de las pausas y los retrasos | Cada recurso protegido debe guardar y revisar tokens |
| No necesita relojes sincronizados | No puede proteger recursos fuera de tu control |
| Revisión simple y local en el recurso | Requiere un servicio de candados que emita números estrictamente crecientes |
| Los titulares desactualizados se enteran de forma definitiva de que perdieron el candado | Los tokens deben fluir por cada capa entre el cliente y el almacenamiento |
| El mismo mecanismo protege los datos después de la conmutación por error de un líder | El trabajo que hizo el titular desactualizado antes del rechazo se desperdicia |

La tensión central es dónde vive la seguridad. Un candado es una promesa del lado del cliente: «creo que lo tengo». Un token de cercado convierte esa promesa en una revisión del lado del servidor: «aceptaré solo al titular más nuevo». Ese cambio es lo que lo hace correcto, y también es lo que lo hace intrusivo, porque cada recurso del camino protegido tiene que participar. En la práctica eso significa aplicar el cercado a los pocos recursos donde una escritura desactualizada es un desastre, y depender de la idempotencia para el resto.

## Notas de implementación

- **Usa el propio contador del servicio de candados.** La revisión de etcd de la clave del candado, el zxid o la versión del znode de ZooKeeper y un periodo de Raft ya crecen de forma monotónica bajo consenso. No generes tokens a partir de un reloj de pared.
- **Limita el alcance de los tokens por candado.** Comparar tokens entre candados no relacionados no tiene sentido; guarda el token más alto visto por objeto protegido.
- **Haz atómica la revisión y la escritura.** Una lectura separada del token guardado seguida de una escritura reintroduce la condición de carrera.
- **Propágalo por cada salto.** Si el cliente escribe mediante una cola u otro servicio, el token debe viajar con el mensaje y revisarse en el almacén final.
- **Combínalo con la gestión de la expiración.** Los clientes todavía deberían detener el trabajo cuando falle la renovación; el cercado es la red de seguridad, no un sustituto de portarse bien.
- **Cercado para réplicas.** En una conmutación por error, el periodo o la época del nuevo primario sirve como token, y las réplicas o los nodos de almacenamiento rechazan las escrituras de periodos anteriores. Esto es lo que describe el [Reloj de generación](../reloj-de-generación/).
- **Prueba con pausas inyectadas.** Congela un cliente (por ejemplo, con SIGSTOP), deja que su arrendamiento expire, reanúdalo y comprueba que el almacén rechace sus escrituras.

## Usos conocidos

- El servicio de candados Chubby de Google emite secuenciadores que los clientes pasan a los servidores, que los revisan antes de actuar.
- El zxid y las versiones de znode de Apache ZooKeeper se usan comúnmente como tokens de cercado, como describe Kleppmann.
- Las revisiones de etcd sirven como tokens de cercado para sus leases y candados.
- El Quorum Journal Manager de la alta disponibilidad del NameNode de HDFS usa números de época para que los journal nodes rechacen las escrituras de un NameNode activo anterior.
- Apache Kafka usa épocas del controlador y del líder para rechazar las solicitudes de controladores y líderes de partición desactualizados.

## Patrones relacionados

- [Candado distribuido](../candado-distribuido/): proporciona exclusión mutua en condiciones normales; el cercado lo hace seguro ante pausas y retrasos.
- [Arrendamiento](../arrendamiento/): la concesión acotada en el tiempo cuya expiración crea la brecha que cierra el cercado.
- [Reloj de generación](../reloj-de-generación/): el equivalente a nivel de clúster, una época que crece de forma monotónica y marca a cada nuevo líder.
- [Elección de líder](../elección-de-líder/): el periodo de un nuevo líder actúa como su token de cercado.
- [Control de concurrencia optimista](../control-de-concurrencia-optimista/): una revisión de versión por registro; mecánica similar, pero detecta cualquier cambio concurrente en lugar de ordenar a los titulares del candado.
- [Replicación primario-réplica](../replicación-primario-réplica/): usa el cercado para detener a un primario destituido después de una conmutación por error.
- [Receptor idempotente](../receptor-idempotente/): la alternativa más barata cuando la ejecución duplicada es inofensiva.

## Referencias y lecturas adicionales

- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, capítulo 8, «The Trouble with Distributed Systems», sección «The Truth Is Defined by the Majority». <https://dataintensive.net/>
- Martin Kleppmann, «How to do distributed locking», 2016. <https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html>
- Mike Burrows, «The Chubby lock service for loosely-coupled distributed systems», 7th USENIX Symposium on Operating Systems Design and Implementation (OSDI), 2006. <https://www.usenix.org/legacy/event/osdi06/tech/burrows.html>
- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023; el patrón «Generation Clock» está en línea en martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/generation.html>
- Unmesh Joshi, «Lease», Patterns of Distributed Systems, martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/time-bound-lease.html>
- Salvatore Sanfilippo, «Is Redlock safe?», antirez.com, 2016. Un contrapunto sobre cuánto cercado necesita un servicio de candados. <http://antirez.com/news/101>
- etcd, «API reference: concurrency», documentación de etcd. <https://etcd.io/docs/v3.5/dev-guide/api_concurrency_reference_v3/>
- Wikipedia, «Fencing (computing)». <https://en.wikipedia.org/wiki/Fencing_(computing)>
