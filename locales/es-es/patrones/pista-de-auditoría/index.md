---
title: Pista de auditoría
slug: pista-de-auditoría
category: security
kind: pattern
summary: Registra quién hizo qué, sobre qué recurso, cuándo, desde dónde y por qué, en un log de solo anexado, que evidencie la manipulación y que se mantenga separado de los datos que describe.
aliases:
  - Log de auditoría
  - Registro de auditoría
  - Audit Trail
  - Audit Log
  - Audit Logging
tags:
  - accountability
  - non-repudiation
  - compliance
  - logging
  - forensics
related:
  - modelado-de-amenazas
  - registro-estructurado
  - agregación-de-registros
  - fuente-de-eventos
  - identificador-de-correlación
  - separación-de-privilegios
  - principio-de-mínimo-privilegio
  - bandeja-de-salida-transaccional
---
# Pista de auditoría

## Resumen

Una pista de auditoría es un registro cronológico y de solo anexado de las acciones relevantes para la seguridad: quién hizo qué, sobre qué recurso, cuándo, desde dónde, con qué resultado e, idealmente, por qué. Existe para que alguien pueda reconstruir y demostrar después lo que pasó, sea una persona que responde a incidentes, un auditor o un cliente que disputa un cargo. Una buena pista de auditoría está completa para las acciones que cubre, es difícil de alterar sin que se detecte, y se mantiene aparte de las personas y los sistemas que vigila.

## También conocido como

Log de auditoría (audit log), registro de auditoría (audit logging), log de actividad. Los proveedores de nube usan nombres como «audit logs» y «activity logs» para sus propias versiones.

## Intención

Hacer que las acciones sean atribuibles y demostrables a posteriori, para que puedas detectar abusos, investigar incidentes, cumplir obligaciones regulatorias y resolver disputas, sin confiar en la memoria ni en la honestidad de las personas involucradas.

## Problema

Un equipo de finanzas nota que los reembolsos de una semana son un 40 % más altos de lo normal. La mayoría pasó por la consola de soporte. La tabla del libro contable muestra el importe, el pedido y una marca de tiempo `updated_at` de cada reembolso, y los logs de la aplicación muestran solicitudes HTTP a `POST /refunds` con sus códigos de estado. Eso es todo.

Ahora intenta responder las preguntas que hace el equipo de finanzas. ¿Qué agente de soporte emitió el reembolso 88231? La fila del libro contable se actualizó dos veces; ¿cuáles eran los valores anteriores? ¿La responsable del agente aprobó los grandes, o el agente cambió directamente el indicador de aprobación en la herramienta de administración? ¿Los logs de la aplicación se rotaron y desaparecieron a los 14 días? ¿Pudo un ingeniero con acceso a la base de datos editar las filas y los logs? Nadie puede decirlo. Los logs de la aplicación se escribieron para depurar, así que están muestreados, sin estructura, llenos de ruido, se retienen poco tiempo y los pueden escribir las mismas cuentas de servicio que escriben el libro contable. El libro contable mismo solo guarda el estado actual.

Esta es la amenaza de repudio de STRIDE hecha realidad: alguien realizó una acción y el sistema no puede demostrar quién, ni demostrar que el registro no se alteró. El mismo vacío duele durante la investigación de una brecha (¿qué cuentas tocó el atacante?), en las industrias reguladas que exigen registros de acceso, y con clientes que dicen «yo nunca cambié esa configuración».

## Contexto y fuerzas

- **La rendición de cuentas necesita atribución.** Una acción solo es auditable si está atada a una identidad autenticada, incluida la persona detrás de un servicio o de una sesión de suplantación.
- **El personal interno es parte del modelo de amenazas.** Quienes administran, los ingenieros y el personal de soporte tienen acceso legítimo y pueden abusar de él. El registro debe sobrevivir a sus intentos de borrar huellas.
- **La completitud y la atomicidad importan.** Si el cambio de negocio se confirma pero su registro de auditoría se pierde, la pista miente por omisión.
- **El volumen y el coste compiten con la cobertura.** Registrar cada lectura de cada fila es caro y entierra la señal; registrar muy poco se pierde la acción que necesitabas.
- **Los datos de auditoría son sensibles en sí.** A menudo contienen datos personales y deben respetar las leyes de privacidad y los límites de retención, mientras resisten el borrado.
- **La regulación fija requisitos.** Marcos como PCI DSS, HIPAA, SOX y la FDA 21 CFR Part 11 exigen registros de auditoría para acciones específicas y fijan expectativas de retención.
- **Los logs de depuración no son logs de auditoría.** Los logs operativos están optimizados para ingenieros y cambian de formato a menudo; los registros de auditoría necesitan un esquema estable y una vida más larga.

## Solución

Trata los registros de auditoría como un producto de datos de primera clase, con su propio esquema, camino de escritura, almacenamiento y controles de acceso.

Cada **registro de auditoría** responde un conjunto fijo de preguntas, en línea con las recomendaciones de NIST SP 800-92 y la OWASP Logging Cheat Sheet:

- **Quién**: el actor autenticado (persona usuaria, servicio o cliente de API), más la persona real detrás de cualquier sesión de suplantación o delegada.
- **Qué**: la acción, nombrada a partir de un vocabulario controlado como `refund.issued` o `role.granted`, y su resultado (éxito, negada, fallida).
- **Cuál**: el tipo y el identificador del recurso objetivo y, para los cambios, los valores anteriores y posteriores de los campos que importan.
- **Cuándo**: una marca de tiempo fiable y sincronizada en UTC.
- **Dónde**: la dirección IP de origen, el dispositivo o cliente, y el servicio que lo registró.
- **Por qué**: una razón, un ticket o una referencia de aprobación cuando la acción la exige.
- **Correlación**: un identificador de solicitud o de traza que enlaza el registro con los logs operativos.

El **camino de escritura** registra la entrada de auditoría de forma atómica con el cambio que describe, ya sea en la misma transacción de base de datos o a través de una [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/), para que ninguno pueda existir sin el otro. Los intentos negados también se registran; a menudo son las entradas más interesantes.

El **almacén** es de solo anexado: sin actualizaciones ni borrados, salvo por un proceso de retención explícito. La integridad viene de una combinación de controles de almacenamiento (buckets [de una escritura y muchas lecturas](https://en.wikipedia.org/wiki/Write_once_read_many), bloqueo de objetos, una cuenta separada) y criptografía, típicamente una [cadena de hashes](https://en.wikipedia.org/wiki/Hash_chain) o un [árbol de Merkle](https://en.wikipedia.org/wiki/Merkle_tree), para que cualquier alteración o borrado rompa la verificación. Esto hace que el log evidencie la manipulación; no puede hacerlo a prueba de manipulación frente a alguien que controla todo, y por eso importa anclar checkpoints periódicos en otro sitio.

El **acceso** sigue la [Separación de privilegios](../separación-de-privilegios/): las personas que realizan acciones auditadas no pueden modificar ni borrar la pista, y leerla también se audita.

Los participantes son el **servicio auditado** (emite los registros), el **escritor de auditoría** (valida, enriquece, encadena y guarda), el **almacén de auditoría**, el **verificador** (comprueba la integridad de forma programada) y los **consumidores** (investigadores, auditores, un sistema de [gestión de información y eventos de seguridad](https://en.wikipedia.org/wiki/Security_information_and_event_management) (SIEM), y funciones de producto como un historial de actividad visible para el cliente).

## Estructura

```mermaid
sequenceDiagram
    participant Agent as Support agent
    participant Svc as Refund service
    participant DB as Ledger DB
    participant AW as Audit writer
    participant Store as Audit store (append-only)
    participant Ver as Verifier
    Agent->>Svc: POST /refunds (reason, approval)
    Svc->>DB: begin transaction
    Svc->>DB: insert refund
    Svc->>AW: record(actor, action, target, before, after)
    AW->>Store: append entry with prevHash and hash
    Svc->>DB: commit
    Ver->>Store: periodically recompute chain
    Ver-->>Ver: alert on mismatch, publish checkpoint
```

El reembolso y su entrada de auditoría se confirman juntos. El escritor enlaza cada entrada con la anterior mediante un hash. Un verificador, que se ejecuta con credenciales distintas, recalcula la cadena y publica el hash de la cabeza más reciente en un sistema separado, para que reescribir la historia exija comprometer ambos lugares.

## Ejemplo

Este escritor de auditoría en TypeScript usa una cadena de hashes sobre una serialización canónica de cada registro. Se ejecuta dentro de la transacción de base de datos de quien llama, para que el registro y el cambio de negocio sean atómicos.

```typescript
import { createHash, randomUUID } from "node:crypto";

export type AuditOutcome = "success" | "denied" | "failed";

export interface AuditActor {
  type: "user" | "service" | "api-client";
  id: string;
  onBehalfOf?: string; // the user being impersonated or represented; id stays the real actor
}

export interface AuditInput {
  actor: AuditActor;
  action: string;           // controlled vocabulary, for example "refund.issued"
  target: { type: string; id: string };
  outcome: AuditOutcome;
  before?: Record<string, unknown>;
  after?: Record<string, unknown>;
  reason?: string;
  sourceIp?: string;
  correlationId: string;
}

export interface AuditEntry extends AuditInput {
  id: string;
  sequence: number;
  occurredAt: string; // ISO 8601, UTC
  prevHash: string;
  hash: string;
}

// The store exposes append and read only; there is no update or delete.
export interface AuditStore {
  lastEntry(): Promise<AuditEntry | undefined>;
  append(entry: AuditEntry): Promise<void>;
  readRange(fromSequence: number, toSequence: number): Promise<AuditEntry[]>;
}

const GENESIS = "0".repeat(64);

// Stable key order so the same record always hashes the same way.
function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

function hashEntry(entry: Omit<AuditEntry, "hash">): string {
  return createHash("sha256").update(canonical(entry)).digest("hex");
}

export class AuditWriter {
  constructor(private readonly store: AuditStore, private readonly now: () => Date = () => new Date()) {}

  // Call with a store bound to the caller's transaction; concurrent writers
  // must be serialized (for example with a row lock on the chain head).
  async record(input: AuditInput): Promise<AuditEntry> {
    const previous = await this.store.lastEntry();
    const unsigned: Omit<AuditEntry, "hash"> = {
      ...input,
      id: randomUUID(),
      sequence: (previous?.sequence ?? 0) + 1,
      occurredAt: this.now().toISOString(),
      prevHash: previous?.hash ?? GENESIS,
    };
    const entry: AuditEntry = { ...unsigned, hash: hashEntry(unsigned) };
    await this.store.append(entry);
    return entry;
  }
}

export interface VerificationResult {
  ok: boolean;
  checked: number;
  brokenAt?: number;
  headHash?: string;
}

export async function verifyChain(store: AuditStore, from: number, to: number, expectedPrevHash = GENESIS): Promise<VerificationResult> {
  const entries = await store.readRange(from, to);
  let prevHash = expectedPrevHash;
  let expectedSequence = from;
  for (const entry of entries) {
    const { hash, ...unsigned } = entry;
    const gap = entry.sequence !== expectedSequence;
    if (gap || entry.prevHash !== prevHash || hashEntry(unsigned) !== hash) {
      return { ok: false, checked: entry.sequence - from, brokenAt: entry.sequence };
    }
    prevHash = hash;
    expectedSequence++;
  }
  return { ok: true, checked: entries.length, headHash: prevHash };
}
```

Aquí está en el flujo de reembolsos. El reembolso y su entrada de auditoría comparten una transacción, un intento negado también se registra, y un trabajo nocturno verifica la cadena y publica el hash de la cabeza en otro sitio.

```typescript
interface Session { userId: string; impersonatedBy?: string; ip: string; requestId: string; roles: string[] }
interface Tx { refunds: RefundRepository; audit: AuditStore }
interface RefundRepository {
  findOrder(orderId: string): Promise<{ id: string; totalCents: number; refundedCents: number } | undefined>;
  insertRefund(refund: { orderId: string; amountCents: number; issuedBy: string; reason: string }): Promise<string>;
}
declare function withTransaction<T>(work: (tx: Tx) => Promise<T>): Promise<T>;

export async function issueRefund(session: Session, orderId: string, amountCents: number, reason: string): Promise<string> {
  return withTransaction(async (tx) => {
    const audit = new AuditWriter(tx.audit);
    const actor: AuditActor = session.impersonatedBy
      ? { type: "user", id: session.impersonatedBy, onBehalfOf: session.userId }
      : { type: "user", id: session.userId };
    const base = { actor, target: { type: "order", id: orderId }, sourceIp: session.ip, correlationId: session.requestId, reason };

    const order = await tx.refunds.findOrder(orderId);
    if (!order) throw new Error(`Order ${orderId} not found`);

    const limit = session.roles.includes("refund-approver") ? Infinity : 50_000;
    if (amountCents > limit || order.refundedCents + amountCents > order.totalCents) {
      await audit.record({ ...base, action: "refund.issued", outcome: "denied", after: { amountCents } });
      return "denied";
    }

    const refundId = await tx.refunds.insertRefund({ orderId, amountCents, issuedBy: session.userId, reason });
    await audit.record({
      ...base,
      action: "refund.issued",
      outcome: "success",
      before: { refundedCents: order.refundedCents },
      after: { refundedCents: order.refundedCents + amountCents, refundId },
    });
    return refundId;
  });
}

// Nightly job, run with read-only credentials to the audit store.
declare const readOnlyAuditStore: AuditStore;
declare function publishCheckpoint(sequence: number, headHash: string): Promise<void>;
declare function alertSecurityTeam(message: string): Promise<void>;

export async function nightlyVerification(lastVerified: { sequence: number; hash: string }, head: number): Promise<void> {
  const result = await verifyChain(readOnlyAuditStore, lastVerified.sequence + 1, head, lastVerified.hash);
  if (!result.ok) {
    await alertSecurityTeam(`Audit chain broken at sequence ${result.brokenAt}`);
    return;
  }
  if (result.headHash) await publishCheckpoint(head, result.headHash);
}
```

Un intento negado devuelve de forma normal en lugar de lanzar una excepción, así que su entrada de auditoría se confirma. Si el código lanzara una excepción, la transacción se revertiría y se llevaría consigo la evidencia del intento, un bug sutil y común.

## Cuándo usarlo

- Las acciones mueven dinero, cambian permisos o exponen datos personales, de salud o financieros.
- Las personas usuarias privilegiadas (administradores, agentes de soporte, ingenieros de guardia) pueden actuar sobre los datos de otras personas, incluso mediante suplantación.
- Tu modelo de amenazas lista amenazas de repudio, o el abuso interno es un riesgo creíble.
- La regulación o los contratos exigen registros de acceso y cambios (por ejemplo, auditorías de PCI DSS, HIPAA, SOX o SOC 2).
- Los clientes necesitan un historial fiable, como un log de actividad de la organización en el panel de administración de un SaaS.
- Necesitas evidencia forense para delimitar una brecha: qué cuentas y registros tocó un atacante.

## Cuándo no usarlo

- Como reemplazo del logging operativo, las métricas o el trazado. La depuración va en el [Registro estructurado](../registro-estructurado/) y en las trazas; poner stack traces en la pista de auditoría arruina su señal.
- Para registrar cada lectura de cada registro de baja sensibilidad. Audita lo que importa; el registro indiscriminado crea coste y responsabilidad legal de privacidad sin añadir rendición de cuentas.
- Cuando quieres que la historia sea la fuente de verdad del estado. Eso es la [Fuente de eventos](../fuente-de-eventos/); una pista de auditoría registra las acciones junto al estado en lugar de reemplazarlo.
- Para guardar secretos, contraseñas, números de tarjeta completos o tokens en los valores anteriores y posteriores. Enmascáralos u omítelos.
- Cuando no hay un plan para revisar, alertar o retener los datos. Una pista de auditoría que nadie lee sobre todo sirve para marcar una casilla.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Hace atribuibles las acciones y permite resolver disputas | Añade una escritura a cada acción auditada, a menudo dentro de la transacción |
| Detecta abusos internos y apoya la respuesta a incidentes | Evidenciar la manipulación requiere gestionar claves o checkpoints fuera del sistema |
| Cumple las obligaciones regulatorias y contractuales de conservar registros | Guarda datos sensibles que también hay que proteger y, con el tiempo, borrar |
| Disuade el abuso con solo existir | Una sola cadena de hashes serializa las escrituras y puede convertirse en un cuello de botella |
| Permite un historial de actividad visible para el cliente | Los cambios de esquema son difíciles una vez que los auditores dependen del formato |

La tensión central está entre la fuerza probatoria y lo práctico. La pista de auditoría más fuerte es síncrona, completa, encadenada criptográficamente, anclada externamente y retenida durante años; también es la más lenta y cara de operar. Un diseño práctico elige un alcance claro (las acciones que según tu modelo de amenazas necesitan no repudio), hace esos registros atómicos con el cambio, y obtiene la integridad de una mezcla de controles de almacenamiento y verificación periódica en lugar de firmas por registro. Sé honesto sobre qué garantía das realmente: «evidencia la manipulación siempre que el almacén de checkpoints no esté también comprometido» es una propiedad real y útil; «a prueba de manipulación» normalmente no lo es.

## Notas de implementación

- **Nombra las acciones a partir de un vocabulario fijo.** Los nombres `resource.verb` (`user.login`, `role.granted`, `export.downloaded`) hacen fiables las consultas y las alertas.
- **Registra la identidad, no solo un nombre de usuario.** Recoge tanto la identidad que actúa como la persona original durante una suplantación, y el ID del cliente en las llamadas de máquina a máquina.
- **Usa un tiempo fiable.** Sincroniza los relojes y registra en UTC. Un [Identificador de correlación](../identificador-de-correlación/) enlaza las entradas de auditoría con los logs operativos y las trazas.
- **Mantén la pista fuera del alcance de quienes son auditados.** Escribe en un almacén o una cuenta separados, dale a la aplicación permisos de solo anexado, y usa bloqueo de objetos o almacenamiento WORM para los archivos, según el [Principio de mínimo privilegio](../principio-de-mínimo-privilegio/).
- **Escala la cadena.** Una sola cadena global serializa las escrituras. Particiona las cadenas por inquilino o ventana de tiempo, o agrupa las entradas en árboles de Merkle con raíces firmadas, como hace Certificate Transparency.
- **Planifica juntas la retención y la privacidad.** Define cuánto tiempo se conserva cada tipo de acción. Si los datos personales deben poder borrarse, guárdalos por referencia o cifrados con una clave por titular que puedas destruir, en lugar de borrar entradas y romper la cadena.
- **Envíala a la monitorización.** Reenvía los registros de auditoría mediante la [Agregación de registros](../agregación-de-registros/) a un SIEM y alerta sobre patrones como ráfagas de acciones negadas o concesiones de privilegios fuera del horario laboral. OWASP incluye el logging y la monitorización insuficientes entre sus principales riesgos de aplicaciones web.
- **Pruébala.** Verifica en las pruebas de integración que cada endpoint sensible produzca exactamente un registro de auditoría con los campos esperados, incluso cuando se niega.

## Usos conocidos

- AWS CloudTrail registra la actividad de la API en las cuentas de AWS y ofrece validación de integridad de los archivos de log usando archivos de digest firmados con hash SHA-256.
- Google Cloud Audit Logs y el Azure Activity Log registran las operaciones administrativas y de acceso a datos en sus respectivas nubes.
- El framework de auditoría de Linux (`auditd`) registra llamadas al sistema y accesos a archivos según las reglas configuradas.
- pgAudit añade a PostgreSQL un logging de auditoría detallado por sesión y por objeto.
- GitHub ofrece logs de auditoría de organización y de empresa con las acciones administrativas.
- Certificate Transparency (RFC 6962) opera logs públicos de solo anexado en árboles de Merkle con los certificados TLS emitidos, una pista de auditoría a gran escala que evidencia la manipulación.

## Patrones relacionados

- [Modelado de amenazas](../modelado-de-amenazas/): identifica las amenazas de repudio y las acciones que necesitan auditoría.
- [Registro estructurado](../registro-estructurado/): logs operativos para ingenieros; comparte las ideas de formato, pero mantén los registros de auditoría separados en esquema, almacenamiento y retención.
- [Agregación de registros](../agregación-de-registros/): transporta y centraliza los logs; los registros de auditoría a menudo fluyen por ella hacia un SIEM, pero la integridad debe mantenerse de extremo a extremo.
- [Fuente de eventos](../fuente-de-eventos/): guarda el estado como una secuencia de eventos; te da la historia gratis, pero los eventos describen hechos del dominio, no necesariamente quién los hizo ni por qué.
- [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/): una forma de confirmar el registro de auditoría de forma atómica con el cambio cuando el almacén de auditoría es un sistema separado.
- [Identificador de correlación](../identificador-de-correlación/): ata una entrada de auditoría a la solicitud, la traza y los logs que la rodean.
- [Separación de privilegios](../separación-de-privilegios/): las personas que actúan no deberían ser las que pueden alterar el registro.
- [Principio de mínimo privilegio](../principio-de-mínimo-privilegio/): las aplicaciones reciben derechos de solo anexado sobre la pista, nada más.

## Referencias y lecturas adicionales

- Karen Kent y Murugiah Souppaya, *Guide to Computer Security Log Management*, NIST Special Publication 800-92, National Institute of Standards and Technology, 2006. <https://csrc.nist.gov/pubs/sp/800/92/final>
- Joint Task Force, *Security and Privacy Controls for Information Systems and Organizations*, NIST Special Publication 800-53 Revision 5, 2020. Ver la familia de controles Audit and Accountability (AU). <https://csrc.nist.gov/pubs/sp/800/53/r5/upd1/final>
- OWASP, «Logging Cheat Sheet». <https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html>
- OWASP, «A09:2021 Security Logging and Monitoring Failures», OWASP Top 10, 2021. <https://owasp.org/Top10/A09_2021-Security_Logging_and_Monitoring_Failures/>
- Martin Fowler, «Audit Log», martinfowler.com. <https://martinfowler.com/eaaDev/AuditLog.html>
- Bruce Schneier y John Kelsey, «Secure Audit Logs to Support Computer Forensics», *ACM Transactions on Information and System Security*, 1999.
- Scott A. Crosby y Dan S. Wallach, «Efficient Data Structures for Tamper-Evident Logging», 18th USENIX Security Symposium, 2009. <https://www.usenix.org/legacy/event/sec09/tech/full_papers/crosby.pdf>
- Ben Laurie, Adam Langley y Emilia Kasper, «Certificate Transparency», RFC 6962, IETF, 2013. <https://www.rfc-editor.org/rfc/rfc6962>
- Amazon Web Services, «Validating CloudTrail log file integrity», AWS CloudTrail User Guide. <https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-log-file-validation-intro.html>
- Wikipedia, «Audit trail». <https://en.wikipedia.org/wiki/Audit_trail>
