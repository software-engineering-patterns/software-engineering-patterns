---
title: Separación de privilegios
slug: separación-de-privilegios
category: security
kind: pattern
summary: Exige dos o más condiciones independientes, en manos de distintas personas, programas o credenciales, antes de permitir una acción sensible, para que ningún fallo o traición individual baste.
aliases:
  - Regla de dos personas
  - Control dual
  - Principio de los cuatro ojos
  - Separation of Privilege
  - Two-person rule
  - Dual control
  - Four-eyes principle
tags:
  - saltzer-schroeder
  - access-control
  - insider-threat
  - approvals
related:
  - principio-de-mínimo-privilegio
  - separación-de-privilegios-de-procesos
  - autenticación-multifactor
  - defensa-en-profundidad
  - mediación-completa
  - pista-de-auditoría
  - control-de-acceso-basado-en-roles
  - punto-de-aplicación-de-políticas
---
# Separación de privilegios

## Resumen

La separación de privilegios hace que una acción sensible dependa de dos o más condiciones independientes en lugar de una. Un reembolso grande necesita una segunda persona que lo apruebe, una clave de producción necesita partes de varios custodios, una fusión a la rama principal necesita a una persona revisora que no sea la autora. Como las condiciones están en manos de partes distintas, una contraseña robada, un clic descuidado o una persona deshonesta desde dentro ya no bastan para hacer daño.

## También conocido como

Regla de dos personas, control dual, principio de los cuatro ojos. Los auditores suelen decir «segregación de funciones» o [separación de funciones](https://en.wikipedia.org/wiki/Separation_of_duties) cuando aplican la misma idea a los procesos de negocio, y la versión militar es la [regla de dos hombres](https://en.wikipedia.org/wiki/Two-man_rule) que se usa para las armas nucleares.

## Intención

Asegurar que ninguna clave, persona, programa o credencial individual sea suficiente para realizar una acción cuyo mal uso sería costoso, para que comprometer el sistema requiera que fallos independientes se alineen al mismo tiempo.

## Problema

Imagina la consola de soporte de una tienda en línea. Los agentes de soporte pueden emitir reembolsos, lo cual es razonable: la mayoría de los reembolsos son pequeños, y hacer esperar a las personas clientes las molesta. Un agente descubre que nada le impide reembolsar un pedido de 4000 dólares a una tarjeta que controla, marcar el ticket como resuelto y seguir adelante. Nadie lo nota durante tres meses. Cuando finanzas por fin concilia las cifras, el registro de auditoría muestra que la misma cuenta solicitó, justificó y ejecutó cada uno de los reembolsos.

Podrías arreglarlo con el mínimo privilegio (consulta [Principio de mínimo privilegio](../principio-de-mínimo-privilegio/)) quitándoles a los agentes el derecho a reembolsar, pero entonces cada reembolso grande legítimo espera a un gerente, y el gerente pasa a ser un punto de confianza único y sobrecargado. Una cuenta de gerente víctima de phishing vale ahora más que nunca para una persona atacante.

Jerome Saltzer y Michael Schroeder describieron la salida en 1975: «un mecanismo de protección que requiere dos claves para abrirse es más robusto y flexible que uno que permite el acceso a quien presenta una sola clave». Su razonamiento es que, una vez que las dos claves están en manos de partes distintas, «ningún accidente, engaño o abuso de confianza individual basta para comprometer la información protegida». El agente todavía puede iniciar el reembolso. Una segunda persona, que no lo inició, tiene que aceptar exactamente el mismo reembolso antes de que se mueva el dinero.

## Contexto y fuerzas

- **Algunas acciones son raras y caras de equivocar.** Mover dinero, borrar datos de personas clientes, rotar claves raíz y desplegar a producción merecen más ceremonia que leer un dashboard.
- **Las personas desde dentro y las credenciales robadas parecen iguales.** Una vez que una persona atacante tiene una sesión válida, toda comprobación de una sola clave pasa. Una segunda clave independiente pone el listón más alto.
- **La fricción cuesta dinero real.** Cada aprobación adicional retrasa el trabajo. Si cada acción necesita dos personas, la gente aprueba sin mirar.
- **Las claves deben ser de verdad independientes.** Dos aprobaciones de una misma persona, o dos «personas» respaldadas por una cuenta compartida, te dan el coste del patrón sin nada del beneficio.
- **Las aprobaciones quedan obsoletas.** Una colega que aceptó reembolsar 40 dólares no aceptó reembolsar 4000, y un gerente que aprobó el lunes puede haber dejado la empresa para el viernes.
- **Existen los cómplices.** Dos claves detienen a un mal actor, no a dos que cooperan. El patrón sube el coste del abuso; no hace imposible el abuso.

## Solución

Identifica las acciones donde una sola parte comprometida podría causar un daño serio. Para cada una, define una política que nombre las condiciones independientes requeridas y quién puede aportarlas. Después haz cumplir esa política en el punto donde se ejecuta la acción, no solo en la interfaz de usuario.

Los participantes son:

- **Solicitante**: el principal que propone la acción. La solicitud es la primera clave.
- **Aprobadores**: los principales que aportan las claves adicionales. Deben ser distintos de quien solicita y entre sí, y deben tener el rol correcto en el momento en que se ejecuta la acción.
- **Acción pendiente**: un registro inmutable de exactamente lo que se propuso, con un digest al que se vinculan las aprobaciones, para que nadie pueda cambiar el importe después de la aprobación.
- **Compuerta de control dual**: el componente que registra las solicitudes y las aprobaciones, comprueba la política y ejecuta la acción una vez y solo una vez.
- **Pista de auditoría**: un registro de solo adición de quién solicitó, quién aprobó y qué se ejecutó, para que la separación sea visible después del hecho.

Las «claves» no tienen que ser personas. Saltzer y Schroeder señalan que el principio se aplica «a cualquier situación en la que deban cumplirse dos o más condiciones antes de permitir el acceso». Un despliegue que necesita tanto la firma de una compilación exitosa como una aprobación humana, o un secreto que necesita partes de tres de cinco custodios, también son separación de privilegios.

Mantén este patrón distinto de sus vecinos. La [Separación de privilegios de procesos](../separación-de-privilegios-de-procesos/) divide un programa en procesos con privilegios distintos, para que un error en el analizador no pueda tocar la clave privada; trata de la estructura del código, no de exigir varias aprobaciones independientes. La [Autenticación multifactor](../autenticación-multifactor/) le pide a una persona varias pruebas de identidad; hace más difícil la suplantación pero todavía deja que esa persona actúe sola. La separación de privilegios pide varias partes.

## Estructura

```mermaid
sequenceDiagram
    participant Agent as Requester (agent)
    participant Gate as Dual-control gate
    participant Lead as Approver (finance)
    participant Pay as Payments API
    participant Log as Audit trail
    Agent->>Gate: request(refund)
    Gate->>Log: requested, digest D
    Gate-->>Lead: notify pending action
    Lead->>Gate: approve(id, digest D)
    Gate->>Gate: check distinct, role, digest, MFA
    Gate->>Log: approved by Lead
    Agent->>Gate: execute(id)
    Gate->>Gate: re-check policy at execution time
    Gate->>Pay: refund(payload)
    Gate->>Log: executed
```

Quien solicita propone una acción y la compuerta la congela, calculando un digest de la carga útil. Quien aprueba ve la misma carga útil y aprueba ese digest, no un ID de acción que después podría apuntar a otra cosa. Al ejecutar, la compuerta comprueba de nuevo la política, porque los roles pueden revocarse entre la aprobación y la ejecución, y después ejecuta la acción una vez.

## Ejemplo

Esta compuerta protege los reembolsos grandes en una consola de soporte. Los reembolsos de menos de 500 dólares pasan directo; los más grandes necesitan a una persona aprobadora de finanzas que no sea quien solicita y que haya pasado recientemente la autenticación multifactor.

```typescript
import { createHash, randomUUID } from "node:crypto";

type Role = "support-agent" | "finance-approver";

export interface Principal {
  id: string;
  roles: ReadonlySet<Role>;
  lastMfaAt?: Date;
}

export interface PrincipalDirectory {
  lookup(id: string): Promise<Principal | undefined>;
}

export interface AuditLog {
  record(event: { actionId: string; type: string; actor: string; detail?: string }): Promise<void>;
}

interface Approval {
  approverId: string;
  approvedAt: Date;
  payloadDigest: string;
}

type ActionStatus = "pending" | "executed" | "failed" | "expired";

export interface PendingAction<T> {
  readonly id: string;
  readonly payload: Readonly<T>;
  readonly payloadDigest: string;
  readonly requestedBy: string;
  readonly requestedAt: Date;
  approvals: Approval[];
  status: ActionStatus;
}

export interface DualControlPolicy {
  requiredApprovals: number; // approvals in addition to the requester
  approverRole: Role;
  maxAgeMs: number;          // pending actions expire
  mfaFreshnessMs: number;    // approvers must have passed MFA recently
}

export class DualControlError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DualControlError";
  }
}

function digestOf(payload: object): string {
  // Sorted keys give a stable encoding for flat payloads.
  const canonical = JSON.stringify(payload, Object.keys(payload).sort());
  return createHash("sha256").update(canonical).digest("hex");
}

export class DualControlGate<T extends object> {
  private readonly actions = new Map<string, PendingAction<T>>();

  constructor(
    private readonly policy: DualControlPolicy,
    private readonly directory: PrincipalDirectory,
    private readonly audit: AuditLog,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async request(requester: Principal, payload: T): Promise<PendingAction<T>> {
    const frozen = Object.freeze(structuredClone(payload));
    const action: PendingAction<T> = {
      id: randomUUID(),
      payload: frozen,
      payloadDigest: digestOf(frozen),
      requestedBy: requester.id,
      requestedAt: this.now(),
      approvals: [],
      status: "pending",
    };
    this.actions.set(action.id, action);
    await this.audit.record({ actionId: action.id, type: "requested", actor: requester.id, detail: action.payloadDigest });
    return action;
  }

  async approve(actionId: string, approver: Principal, digestShownToApprover: string): Promise<void> {
    const action = this.pending(actionId);
    if (approver.id === action.requestedBy) throw new DualControlError("You cannot approve your own request.");
    if (!approver.roles.has(this.policy.approverRole)) throw new DualControlError("Approver lacks the required role.");
    if (action.approvals.some((a) => a.approverId === approver.id)) throw new DualControlError("Already approved by this person.");
    if (digestShownToApprover !== action.payloadDigest) throw new DualControlError("The request changed since you reviewed it.");
    if (!approver.lastMfaAt || this.now().getTime() - approver.lastMfaAt.getTime() > this.policy.mfaFreshnessMs) {
      throw new DualControlError("Re-authenticate with MFA before approving.");
    }
    action.approvals.push({ approverId: approver.id, approvedAt: this.now(), payloadDigest: action.payloadDigest });
    await this.audit.record({ actionId, type: "approved", actor: approver.id });
  }

  async execute(actionId: string, executor: Principal, run: (payload: Readonly<T>) => Promise<void>): Promise<void> {
    const action = this.pending(actionId);
    const valid = new Set<string>();
    for (const approval of action.approvals) {
      // Re-check at execution time: roles can be revoked after approval.
      const current = await this.directory.lookup(approval.approverId);
      if (
        current?.roles.has(this.policy.approverRole) &&
        current.id !== action.requestedBy &&
        approval.payloadDigest === action.payloadDigest
      ) {
        valid.add(current.id);
      }
    }
    if (valid.size < this.policy.requiredApprovals) {
      throw new DualControlError(`Needs ${this.policy.requiredApprovals} approvals, has ${valid.size}.`);
    }
    action.status = "executed"; // claim before running so a double click cannot run it twice
    try {
      await run(action.payload);
      await this.audit.record({ actionId, type: "executed", actor: executor.id });
    } catch (error) {
      action.status = "failed";
      await this.audit.record({ actionId, type: "failed", actor: executor.id, detail: String(error) });
      throw error;
    }
  }

  private pending(actionId: string): PendingAction<T> {
    const action = this.actions.get(actionId);
    if (!action) throw new DualControlError("Unknown action.");
    if (action.status !== "pending") throw new DualControlError(`Action is ${action.status}.`);
    if (this.now().getTime() - action.requestedAt.getTime() > this.policy.maxAgeMs) {
      action.status = "expired";
      throw new DualControlError("Action expired; submit it again.");
    }
    return action;
  }
}
```

Esta es la compuerta conectada al flujo de reembolsos. El umbral mantiene rápidos los reembolsos cotidianos y reserva la segunda clave para los casos que importan.

```typescript
interface RefundRequest {
  orderId: string;
  amountCents: number;
  currency: string;
  reason: string;
}

declare const directory: PrincipalDirectory;
declare const auditLog: AuditLog;
declare const payments: { refund(request: Readonly<RefundRequest>): Promise<void> };
declare function notifyFinance(actionId: string, digest: string): Promise<void>;

const LARGE_REFUND_CENTS = 50_000;

const largeRefunds = new DualControlGate<RefundRequest>(
  { requiredApprovals: 1, approverRole: "finance-approver", maxAgeMs: 24 * 60 * 60 * 1000, mfaFreshnessMs: 15 * 60 * 1000 },
  directory,
  auditLog,
);

export async function requestRefund(agent: Principal, refund: RefundRequest): Promise<string> {
  if (refund.amountCents < LARGE_REFUND_CENTS) {
    await payments.refund(refund);
    return "refunded";
  }
  const action = await largeRefunds.request(agent, refund);
  await notifyFinance(action.id, action.payloadDigest);
  return `awaiting approval (${action.id})`;
}

// Called from the finance reviewer's session after they have read the refund details.
export async function approveAndRun(reviewer: Principal, actionId: string, digestOnScreen: string): Promise<void> {
  await largeRefunds.approve(actionId, reviewer, digestOnScreen);
  await largeRefunds.execute(actionId, reviewer, (refund) => payments.refund(refund));
}
```

Tres detalles llevan la seguridad. La aprobación está vinculada a un digest de la carga útil, así que quien solicita no puede cambiar el importe después de la aprobación. Quien solicita nunca puede contar como aprobador. Y la compuerta vuelve a leer los roles de quien aprueba en el momento de la ejecución, que es la [Mediación completa](../mediación-completa/) aplicada a la aprobación misma. En producción, las acciones pendientes viven en una base de datos con una restricción de unicidad o una actualización condicional sobre la columna de estado, para que dos servidores no puedan ejecutar la misma acción.

## Cuándo usarlo

- En las acciones que mueven dinero, otorgan acceso o destruyen datos por encima de un umbral significativo.
- En los cambios a los sistemas de producción: despliegues, cambios de infraestructura, migraciones de base de datos, banderas de funcionalidad que tocan la facturación.
- En la gestión de secretos raíz, claves de firma y cuentas de emergencia (break-glass).
- En los procesos regulados donde los auditores esperan segregación de funciones, como los pagos, la nómina y los informes financieros.
- En cualquier operación donde una persona desde dentro o una sola sesión robada podría causar un daño que no podrías deshacer.

## Cuándo no usarlo

- En las acciones rutinarias, reversibles y de poco valor. Una segunda persona aprobadora para un reembolso de 5 dólares enseña a la gente a hacer clic en «aprobar» a ciegas.
- En equipos demasiado pequeños para tener dos personas independientes en cada turno. Una regla que bloquea a la única ingeniera de guardia a las 3:00 se va a rodear, y el rodeo será peor que no tener regla.
- Como sustituto de la autenticación o la autorización. Dos aprobaciones desde sesiones no verificadas son dos adivinanzas.
- En las acciones de seguridad urgentes, como detener un trabajo descontrolado, donde una sola persona debe poder actuar de inmediato. Usa en cambio un camino de emergencia con alertas ruidosas y revisión posterior.
- Cuando en la práctica ambas claves terminan controladas por la misma parte, como un equipo cuyos miembros aprueban rutinariamente el trabajo de los demás sin leerlo.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Ninguna cuenta comprometida ni ninguna persona desde dentro puede completar sola la acción | Añade latencia a cada acción protegida |
| Hace necesaria la complicidad, que es más difícil y más detectable | Las aprobaciones automáticas dan una falsa sensación de seguridad |
| Crea una pista de auditoría natural de quién aceptó qué | Necesita suficientes personas independientes con los roles correctos |
| Detecta los errores honestos, no solo la malicia | Los flujos de aprobación añaden estado, expiración y casos límite que probar |
| Satisface los requisitos regulatorios de segregación de funciones | Dos partes en complicidad todavía lo vencen |

La tensión central está entre la certeza y el rendimiento. Cada clave adicional reduce la probabilidad de que un fallo cause daño, y cada clave adicional frena a las personas que hacen trabajo legítimo. Si la segunda clave es barata de dar, la gente la da sin pensar, y el patrón se degrada en teatro. Gasta la segunda clave solo donde el coste de equivocarse es grande, haz que quien aprueba vea exactamente lo que aprueba, y mantén el volumen lo bastante bajo para que cada aprobación reciba atención real.

## Notas de implementación

- **Vincula las aprobaciones al contenido.** Aprueba un digest de la carga útil exacta, no un número de ticket. Muéstrale a quien aprueba la carga útil decodificada, no un resumen que escribió quien solicita.
- **Hazlo cumplir en el servidor.** Ocultar el botón de «ejecutar» no es hacerlo cumplir. La comprobación pertenece a donde ocurre el efecto secundario, normalmente detrás de un [Punto de aplicación de políticas](../punto-de-aplicación-de-políticas/).
- **Comprueba bien la independencia.** Rechaza la autoaprobación, las aprobaciones duplicadas y las cuentas de servicio que comparten varias personas. Si tu directorio conoce las líneas jerárquicas, considera rechazar las aprobaciones de los subordinados directos de quien solicita.
- **Haz expirar las aprobaciones.** Una acción pendiente que espera semanas una aprobación debería volver a enviarse.
- **Usa umbrales y roles.** El [Control de acceso basado en roles](../control-de-acceso-basado-en-roles/) define quién puede aportar cada clave; un umbral decide cuándo se necesita siquiera la segunda clave.
- **Divide los secretos criptográficamente cuando las personas son las claves.** El [esquema de compartición de secretos de Shamir](https://en.wikipedia.org/wiki/Shamir%27s_secret_sharing) permite que cualesquiera k de n custodios reconstruyan una clave mientras que menos de k no aprenden nada.
- **Vigila las señales de complicidad.** Vale la pena revisar en la [Pista de auditoría](../pista-de-auditoría/) las parejas que siempre se aprueban mutuamente, las aprobaciones que llegan segundos después de las solicitudes y las aprobaciones fuera del horario laboral.
- **Prueba los caminos negativos.** La autoaprobación, una carga útil modificada, un aprobador revocado, una solicitud expirada y la ejecución concurrente deberían tener cada una su prueba.

## Usos conocidos

- Las plataformas de alojamiento de código como GitHub ofrecen ramas protegidas que requieren revisiones aprobatorias antes de fusionar, y quien es autor de un pull request no puede aprobarlo.
- El sello predeterminado de HashiCorp Vault usa el esquema de compartición de secretos de Shamir, así que varias personas que tienen claves deben aportar sus partes de la clave de desellado antes de que un Vault sellado pueda desellarse.
- Las ceremonias de firma de la clave raíz de DNSSEC que organiza IANA requieren la presencia de varios representantes de confianza de la comunidad y de personal antes de que la clave raíz pueda usarse.
- Los sistemas bancarios han usado el control dual para las transferencias electrónicas y el acceso a las bóvedas durante décadas, y las cajas de seguridad bancarias que necesitan tanto la clave de la persona cliente como la del banco son el ejemplo que usaron Saltzer y Schroeder.
- Los sistemas de mando nuclear usan la regla de dos hombres, que el artículo de 1975 también cita.

## Patrones relacionados

- [Principio de mínimo privilegio](../principio-de-mínimo-privilegio/): le da a cada parte lo menos posible; la separación de privilegios después exige varias partes para las acciones más peligrosas.
- [Separación de privilegios de procesos](../separación-de-privilegios-de-procesos/): una idea distinta con un nombre parecido, que divide un programa en procesos con privilegios distintos.
- [Autenticación multifactor](../autenticación-multifactor/): varias pruebas de una sola persona; a menudo se exige a quienes aprueban, pero no sustituye a una segunda persona.
- [Defensa en profundidad](../defensa-en-profundidad/): pone en capas controles independientes; la separación de privilegios es una capa para las acciones de alto valor.
- [Mediación completa](../mediación-completa/): volver a comprobar la autoridad en el momento de la ejecución mantiene honestas las aprobaciones.
- [Pista de auditoría](../pista-de-auditoría/): registra quién tenía cada clave, lo que hace detectable la complicidad.
- [Control de acceso basado en roles](../control-de-acceso-basado-en-roles/): define quién puede solicitar y quién puede aprobar.
- [Punto de aplicación de políticas](../punto-de-aplicación-de-políticas/): donde se hace cumplir la comprobación de varias claves.

## Referencias y lecturas adicionales

- Jerome H. Saltzer y Michael D. Schroeder, «The Protection of Information in Computer Systems», *Proceedings of the IEEE*, vol. 63, núm. 9, 1975. La sección I.A.3 incluye la separación de privilegios entre los ocho principios de diseño. <https://www.cs.virginia.edu/~evans/cs551/saltzer/>
- Wikipedia, «Saltzer and Schroeder's design principles». <https://en.wikipedia.org/wiki/Saltzer_and_Schroeder%27s_design_principles>
- Ross Anderson, *Security Engineering: A Guide to Building Dependable Distributed Systems*, 3.ª edición, Wiley, 2020. Cubre el control dual en la banca y la regla de dos personas. <https://www.cl.cam.ac.uk/~rja14/book.html>
- Matt Bishop, *Computer Security: Art and Science*, 2.ª edición, Addison-Wesley, 2018.
- Richard E. Smith, «A Contemporary Look at Saltzer and Schroeder's 1975 Design Principles», *IEEE Security & Privacy*, vol. 10, núm. 6, 2012.
- NIST, *Security and Privacy Controls for Information Systems and Organizations*, Special Publication 800-53 Revision 5, 2020, control AC-5, «Separation of Duties».
- Niels Provos, Markus Friedl y Peter Honeyman, «Preventing Privilege Escalation», 12th USENIX Security Symposium, 2003. El origen de la separación de privilegios de procesos, útil como contraste. <https://www.usenix.org/conference/12th-usenix-security-symposium/preventing-privilege-escalation>
- Documentación de GitHub, «About protected branches». <https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches>
- HashiCorp, «Seal/Unseal», documentación de Vault. <https://developer.hashicorp.com/vault/docs/concepts/seal>
- Wikipedia, «Two-man rule». <https://en.wikipedia.org/wiki/Two-man_rule>
