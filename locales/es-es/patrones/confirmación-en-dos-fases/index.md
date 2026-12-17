---
title: Confirmación en dos fases
slug: confirmación-en-dos-fases
category: distributed-systems
kind: pattern
summary: Haz atómica una transacción que abarca varios recursos pidiendo primero a cada participante que se prepare y prometa, y luego diciéndoles a todos que confirmen solo si cada uno dijo que sí.
aliases:
  - Protocolo de confirmación atómica
  - Two-Phase Commit
  - 2PC
  - Atomic Commitment Protocol
tags:
  - distributed-systems
  - transactions
  - atomicity
  - consistency
related:
  - saga
  - transacción-compensatoria
  - bandeja-de-salida-transaccional
  - registro-de-escritura-anticipada
  - paxos
  - clave-de-idempotencia
  - tiempo-de-espera
  - candado-distribuido
---
# Confirmación en dos fases

## Resumen

La confirmación en dos fases (2PC, por sus siglas en inglés) permite que varios recursos independientes, como dos bases de datos o una base de datos y un broker de mensajes, confirmen una transacción de forma atómica: o cada participante aplica el cambio o ninguno lo hace. Un coordinador primero le pide a cada participante que se prepare, lo que significa hacer el cambio durable pero todavía no visible y prometer confirmarlo si se le pide. Solo cuando cada participante vota que sí, el coordinador registra una decisión de confirmar y les dice a todos que terminen.

## También conocido como

2PC, protocolo de confirmación atómica (atomic commitment protocol). El estándar X/Open XA es la interfaz más extendida para él, así que muchas personas desarrolladoras lo conocen como «transacciones XA».

## Intención

Garantizar la [confirmación atómica](https://en.wikipedia.org/wiki/Atomic_commit) entre varios participantes que controlan cada uno sus propios datos, para que una falla en cualquier punto deje el sistema completamente confirmado o completamente revertido, nunca a medias.

## Problema

Un servicio de pedidos escribe una fila de pedido en su base de datos de pedidos y descuenta existencias en una base de datos de inventario separada. Ambas cosas deben ocurrir, o ninguna. Si el servicio confirma el pedido y luego se cae antes de actualizar el inventario, vendiste existencias que quizá no tienes. Si primero actualiza el inventario y luego falla la inserción del pedido, tienes reservas fantasma que nadie va a enviar nunca.

Cada base de datos ofrece con gusto una transacción local. El problema es el hueco entre las dos confirmaciones. No puedes confirmar ambas exactamente en el mismo instante, y cualquier proceso, enlace de red o disco puede fallar en ese hueco. Esforzarse más (reintentar la segunda confirmación, agregar un trabajo de limpieza) estrecha la ventana pero no la cierra, y cada trabajo de limpieza es un nuevo lugar para errores.

Lo que quieres es una forma de llevar a cada participante a un estado en el que todavía puede ir en cualquier dirección pero ha garantizado que no fallará al confirmar, y luego tomar una sola decisión durable que todos sigan.

## Contexto y fuerzas

- **Cada recurso hace cumplir su propia atomicidad.** Una base de datos puede revertir sus propios cambios, pero no sabe nada del estado de la otra base de datos.
- **Cualquier participante puede vetar.** Una violación de restricción, un interbloqueo o un disco lleno pueden hacer que un participante no pueda confirmar.
- **Las fallas ocurren entre los pasos.** Las caídas y las particiones de red pueden ocurrir después de que algunos participantes actuaron y antes de que otros lo hagan.
- **Los candados son costosos.** Retener candados de fila mientras se espera a otros sistemas bloquea las transacciones concurrentes.
- **La recuperación debe ser automática.** Después de una caída, un participante debe poder averiguar qué se decidió sin una persona.
- **La disponibilidad compite con la consistencia.** Un protocolo que espera a cada participante deja de avanzar cuando cualquiera es inalcanzable.

## Solución

Introduce un **coordinador** (también llamado gestor de transacciones) y divide la confirmación en dos fases.

**Fase 1, preparación (votación).** El coordinador envía `prepare` a cada participante. Cada participante hace todo el trabajo que podría fallar: revisa las restricciones, adquiere los candados y escribe los cambios y un registro de «preparado» en su [Registro de escritura anticipada](../registro-de-escritura-anticipada/). Si eso tiene éxito, vota que sí, lo cual es una promesa: a partir de ahora confirmará si se le dice, incluso después de una caída. Si algo falla, vota que no y revierte.

**Decisión.** Si cada voto es sí, el coordinador registra de forma durable «confirmar» para esta transacción. Si algún voto es no, o un participante no responde dentro de un [Tiempo de espera](../tiempo-de-espera/), registra «abortar». Escribir este registro es el instante en que la transacción se confirma; todo lo anterior todavía puede deshacerse.

**Fase 2, confirmación o aborto (finalización).** El coordinador envía la decisión a cada participante y la sigue reenviando hasta que cada uno la confirme. Los participantes aplican o descartan sus cambios preparados, liberan los candados y confirman. Cuando todos confirmaron, el coordinador puede olvidar la transacción.

Los participantes son:

- **Coordinador**: impulsa el protocolo, mantiene un registro durable de decisiones y vuelve a impulsar las decisiones después de una caída.
- **Participantes (gestores de recursos)**: bases de datos, brokers o servicios que pueden preparar, confirmar y abortar una transacción identificada por un ID de transacción global.
- **Registro de transacciones**: registros durables de los estados preparados (en los participantes) y de las decisiones (en el coordinador).
- **Aplicación**: inicia la transacción global, hace el trabajo contra cada participante y le pide al coordinador que confirme.

El punto débil es la ventana después de que un participante vota que sí y antes de que se entere de la decisión. En esa ventana está **en duda**: no puede confirmar por su cuenta (alguien más pudo haber votado que no) y no puede abortar por su cuenta (el coordinador pudo haber registrado ya la confirmación). Si el coordinador está caído, el participante debe esperar, reteniendo sus candados. Por eso a 2PC se le llama un protocolo [bloqueante](https://en.wikipedia.org/wiki/Blocking_(computing)).

## Estructura

```mermaid
sequenceDiagram
    participant App as Order service
    participant C as Coordinator
    participant O as Orders DB
    participant I as Inventory DB
    App->>C: commit(tx-81)
    C->>O: prepare(tx-81)
    C->>I: prepare(tx-81)
    O-->>C: yes (prepared, locks held)
    I-->>C: yes (prepared, locks held)
    Note over C: durably log COMMIT tx-81
    C->>O: commit(tx-81)
    C->>I: commit(tx-81)
    O-->>C: ack
    I-->>C: ack
    Note over C: forget tx-81
```

La aplicación ya hizo sus escrituras dentro de la transacción local de cada participante, etiquetadas con `tx-81`. La fase 1 convierte cada una de esas transacciones locales en un estado preparado y durable. La escritura en el registro del coordinador es el punto de confirmación. La fase 2 es solo la entrega de una decisión que ya no puede cambiar, y por eso se reintenta hasta que tiene éxito.

## Ejemplo

Los sistemas reales normalmente se apoyan en el soporte XA de un driver de base de datos o de un gestor de transacciones. El ejemplo de abajo muestra el protocolo en sí, lo que ayuda cuando integras participantes que solo exponen operaciones de preparar, confirmar y abortar, por ejemplo, dos bases de datos PostgreSQL que usan `PREPARE TRANSACTION`.

```typescript
type TxId = string;
type Decision = "commit" | "abort";

interface Participant {
  readonly name: string;
  prepare(txId: TxId): Promise<boolean>; // true = vote yes, durably prepared
  commit(txId: TxId): Promise<void>;     // must be idempotent
  abort(txId: TxId): Promise<void>;      // must be idempotent
}

interface DecisionLog {
  record(txId: TxId, decision: Decision, participants: string[]): Promise<void>;
  markDone(txId: TxId): Promise<void>;
  pending(): Promise<{ txId: TxId; decision: Decision; participants: string[] }[]>;
}

const withTimeout = <T>(work: Promise<T>, ms: number): Promise<T> =>
  Promise.race([
    work,
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error(`timed out after ${ms} ms`)), ms)),
  ]);

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export class TwoPhaseCoordinator {
  constructor(
    private readonly participants: ReadonlyMap<string, Participant>,
    private readonly log: DecisionLog,
    private readonly prepareTimeoutMs = 5_000,
  ) {}

  async commit(txId: TxId, names: string[]): Promise<Decision> {
    const votes = await Promise.allSettled(
      names.map((n) => withTimeout(this.participant(n).prepare(txId), this.prepareTimeoutMs)),
    );
    const allYes = votes.every((v) => v.status === "fulfilled" && v.value);
    const decision: Decision = allYes ? "commit" : "abort";

    // The commit point: once this write is durable, the outcome is fixed.
    await this.log.record(txId, decision, names);
    await this.complete(txId, decision, names);
    return decision;
  }

  // Run on startup: finish every transaction that was decided but not fully delivered.
  async recover(): Promise<void> {
    for (const { txId, decision, participants } of await this.log.pending()) {
      await this.complete(txId, decision, participants);
    }
  }

  private async complete(txId: TxId, decision: Decision, names: string[]): Promise<void> {
    await Promise.all(names.map((n) => this.deliver(this.participant(n), txId, decision)));
    await this.log.markDone(txId);
  }

  private async deliver(p: Participant, txId: TxId, decision: Decision): Promise<void> {
    for (let attempt = 0; ; attempt++) {
      try {
        await (decision === "commit" ? p.commit(txId) : p.abort(txId));
        return;
      } catch (error) {
        // Phase 2 cannot give up: the decision is final. Back off and try again.
        console.warn(`${decision} ${txId} on ${p.name} failed (attempt ${attempt + 1})`, error);
        await sleep(Math.min(30_000, 200 * 2 ** attempt));
      }
    }
  }

  private participant(name: string): Participant {
    const p = this.participants.get(name);
    if (!p) throw new Error(`unknown participant ${name}`);
    return p;
  }
}
```

Un participante respaldado por PostgreSQL se mapea directamente al protocolo. La aplicación primero hace sus escrituras en una conexión dedicada dentro de `BEGIN`, y luego el coordinador impulsa el resto:

```typescript
interface SqlConnection { query(sql: string, params?: unknown[]): Promise<{ rowCount: number }> }

class PostgresParticipant implements Participant {
  constructor(readonly name: string, private readonly db: SqlConnection) {}

  async prepare(txId: TxId): Promise<boolean> {
    try {
      await this.db.query(`PREPARE TRANSACTION '${txId}'`); // txId is generated by us, never user input
      return true;
    } catch {
      return false; // PostgreSQL has already rolled the transaction back
    }
  }

  async commit(txId: TxId): Promise<void> {
    await this.ignoreMissing(`COMMIT PREPARED '${txId}'`);
  }

  async abort(txId: TxId): Promise<void> {
    await this.ignoreMissing(`ROLLBACK PREPARED '${txId}'`);
  }

  // A retried commit after a lost ack finds nothing to do; treat that as success.
  private async ignoreMissing(sql: string): Promise<void> {
    try {
      await this.db.query(sql);
    } catch (error) {
      if ((error as { code?: string }).code !== "42704") throw error; // undefined_object
    }
  }
}

// Usage inside the order service
async function placeOrder(orderId: string, sku: string, qty: number, orders: SqlConnection, inventory: SqlConnection) {
  const txId = `order-${orderId}`;
  await orders.query("BEGIN");
  await inventory.query("BEGIN");
  try {
    await orders.query("INSERT INTO orders (id, sku, qty) VALUES ($1, $2, $3)", [orderId, sku, qty]);
    const { rowCount } = await inventory.query(
      "UPDATE stock SET on_hand = on_hand - $2 WHERE sku = $1 AND on_hand >= $2", [sku, qty]);
    if (rowCount === 0) throw new Error("insufficient stock");
  } catch (error) {
    await Promise.all([orders.query("ROLLBACK"), inventory.query("ROLLBACK")]);
    throw error;
  }
  return coordinator.commit(txId, ["orders", "inventory"]);
}

declare const coordinator: TwoPhaseCoordinator;
```

Dos detalles sostienen la corrección. El coordinador escribe su decisión antes de enviar la fase 2 y reproduce las decisiones pendientes al arrancar, así que una caída del coordinador no puede dejar a los participantes con resultados en conflicto. Y confirmar y abortar son [idempotentes](https://en.wikipedia.org/wiki/Idempotence), así que volver a entregar una decisión después de perder una confirmación es seguro.

## Cuándo usarlo

- Una sola operación de negocio debe actualizar varios recursos transaccionales de forma atómica, y un estado intermedio visible para otros es inaceptable.
- Todos los participantes están bajo tu control, están cerca entre sí en una red confiable y admiten preparar, confirmar y abortar (bases de datos XA, transacciones preparadas de PostgreSQL, brokers transaccionales).
- Las transacciones son cortas, así que retener candados durante los dos viajes de ida y vuelta es tolerable.
- Estás construyendo los internos de una base de datos distribuida, donde cada fragmento es a su vez un grupo replicado tolerante a fallas y el estado del coordinador también se replica.

## Cuándo no usarlo

- Los participantes son servicios independientes de equipos distintos, o APIs de terceros. Rara vez admiten preparar, y acoplar su disponibilidad es un mal negocio. Usa una [Saga](../saga/) con pasos de [Transacción compensatoria](../transacción-compensatoria/).
- Solo necesitas actualizar una base de datos y publicar un evento. Una [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/) te da atomicidad con una sola transacción local.
- Las transacciones son de larga duración (minutos, aprobación humana). Retener candados tanto tiempo congela el sistema.
- La alta disponibilidad importa más que la consistencia inmediata. Un participante inalcanzable bloquea cada transacción de la que forma parte.
- Necesitas que los nodos se pongan de acuerdo sobre un valor a pesar de las fallas, en lugar de que acepten un cambio por unanimidad. Eso es consenso, el trabajo de [Paxos](../paxos/).

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Atomicidad fuerte entre recursos independientes | Bloqueante: los participantes en duda retienen candados hasta que devuelve el coordinador |
| El código de la aplicación se ve como transacciones comunes | Al menos dos viajes de ida y vuelta y varias escrituras forzadas en el registro por confirmación |
| Bien estandarizado (XA) y soportado por bases de datos maduras | El rendimiento lo limita el participante más lento |
| Semántica de recuperación clara a partir de registros durables | La disponibilidad es el producto de la disponibilidad de cada participante |
| Sin lógica de compensación que escribir o probar | Las decisiones heurísticas de quienes operan pueden romper la atomicidad |

La tensión central está entre la atomicidad y la disponibilidad. 2PC te da resultados de todo o nada haciendo que cada participante espere a cada uno de los demás y al coordinador. Dentro de un centro de datos y de las bases de datos de un equipo, eso suele ser un buen trato. Entre servicios, organizaciones o regiones, el acoplamiento y el bloqueo normalmente cuestan más de lo que vale la consistencia, y ganan los patrones que aceptan una inconsistencia temporal, como las sagas y las bandejas de salida.

## Notas de implementación

- **Registra antes de enviar.** La decisión del coordinador debe ser durable antes de que cualquier participante la escuche. Los participantes deben registrar de forma durable «preparado» antes de votar que sí.
- **Haz la fase 2 idempotente e implacable.** Las decisiones se reintentan hasta que se confirman; los participantes deben tratar una confirmación o un aborto repetido como una operación sin efecto. Un ID de transacción al estilo de la [Clave de idempotencia](../clave-de-idempotencia/) hace esto natural.
- **Aborto presunto.** Si el coordinador no tiene registro de una transacción, la respuesta es abortar. Esta optimización, del sistema R*, le permite al coordinador omitir el registro de los abortos.
- **Vigila las transacciones preparadas huérfanas.** Una transacción preparada cuyo coordinador desapareció retiene candados para siempre. Monitoréalas (PostgreSQL las lista en `pg_prepared_xacts`) y ten un runbook.
- **Evita los resultados heurísticos.** Algunos gestores de transacciones permiten que alguien que opera fuerce a una transacción en duda a confirmar o abortar. Eso rompe la atomicidad si la suposición es incorrecta; úsalo solo con pleno conocimiento del registro del coordinador.
- **Haz al coordinador tolerante a fallas.** El coordinador es el único punto de bloqueo. Las bases de datos distribuidas replican su estado con consenso; Paxos Commit, de Gray y Lamport, elimina por completo la ventana de bloqueo.
- **La confirmación en tres fases no es una solución en la práctica.** La [confirmación en tres fases](https://en.wikipedia.org/wiki/Three-phase_commit_protocol) evita el bloqueo solo bajo suposiciones (retrasos acotados, sin particiones) que las redes reales violan.

## Usos conocidos

- La especificación X/Open XA, implementada por los gestores de transacciones JTA de Java y por Microsoft Distributed Transaction Coordinator (MSDTC).
- PostgreSQL expone directamente las operaciones de participante mediante `PREPARE TRANSACTION`, `COMMIT PREPARED` y `ROLLBACK PREPARED`; MySQL ofrece sentencias `XA`.
- Google Spanner ejecuta la confirmación en dos fases entre grupos replicados con Paxos para las transacciones que abarcan fragmentos.
- Las transacciones de Apache Kafka usan un coordinador de transacciones y marcadores de confirmación en un esquema de dos fases para hacer atómicas las escrituras entre particiones.
- CockroachDB usa una variante de la confirmación en dos fases (parallel commits) encima de rangos replicados con Raft.

## Patrones relacionados

- [Saga](../saga/): divide una transacción larga en pasos locales con compensaciones; renuncia al aislamiento y a la atomicidad para evitar el bloqueo.
- [Transacción compensatoria](../transacción-compensatoria/): el paso de deshacer que ejecuta una saga en lugar de la reversión de 2PC.
- [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/): evita 2PC entre una base de datos y un broker escribiendo el mensaje en la misma transacción local.
- [Registro de escritura anticipada](../registro-de-escritura-anticipada/): cómo los participantes y los coordinadores hacen durables los estados preparados y las decisiones.
- [Paxos](../paxos/): el consenso tolera las fallas de una minoría; 2PC requiere unanimidad. Se combinan en Paxos Commit y en Spanner.
- [Clave de idempotencia](../clave-de-idempotencia/): hace seguros los mensajes reintentados de la fase 2.
- [Tiempo de espera](../tiempo-de-espera/): convierte a un participante silencioso en un voto de abortar en la fase 1.
- [Candado distribuido](../candado-distribuido/): los participantes preparados de hecho retienen candados en nombre de un coordinador remoto, con riesgos de vida similares.

## Referencias y lecturas adicionales

- Jim Gray, «Notes on Data Base Operating Systems», en *Operating Systems: An Advanced Course*, Lecture Notes in Computer Science 60, Springer, 1978. La descripción clásica de la confirmación en dos fases. <https://doi.org/10.1007/3-540-08755-9_9>
- Jim Gray y Andreas Reuter, *Transaction Processing: Concepts and Techniques*, Morgan Kaufmann, 1992.
- Jim Gray y Leslie Lamport, «Consensus on Transaction Commit», *ACM Transactions on Database Systems*, 2006. <https://doi.org/10.1145/1132863.1132867>
- C. Mohan, Bruce Lindsay y Ron Obermarck, «Transaction Management in the R* Distributed Database Management System», *ACM Transactions on Database Systems*, 1986. Presenta el aborto presunto y la confirmación presunta. <https://doi.org/10.1145/7239.7266>
- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023. Incluye el patrón Two-Phase Commit. <https://martinfowler.com/articles/patterns-of-distributed-systems/two-phase-commit.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, capítulo 9, «Consistency and Consensus». <https://dataintensive.net/>
- Documentación de PostgreSQL, «PREPARE TRANSACTION». <https://www.postgresql.org/docs/current/sql-prepare-transaction.html>
- Chris Richardson, «Pattern: Saga», microservices.io. <https://microservices.io/patterns/data/saga.html>
- Wikipedia, «Two-phase commit protocol». <https://en.wikipedia.org/wiki/Two-phase_commit_protocol>
