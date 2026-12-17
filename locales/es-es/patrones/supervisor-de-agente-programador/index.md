---
title: Supervisor de agente programador
slug: supervisor-de-agente-programador
category: cloud
kind: pattern
summary: Coordina una operación distribuida de varios pasos con un programador que conduce los pasos, agentes que llaman a cada servicio remoto y un supervisor que detecta los pasos atorados o fallidos y los recupera.
aliases:
  - Programador-agente-supervisor
  - Scheduler Agent Supervisor
tags:
  - workflow
  - orchestration
  - resilience
  - distributed-systems
related:
  - saga
  - transacción-compensatoria
  - gestor-de-procesos
  - orquestación
  - elección-de-líder
  - reintento
  - árbol-de-supervisores
  - arrendamiento
---
# Supervisor de agente programador

## Resumen

El supervisor de agente programador divide el trabajo de ejecutar una operación distribuida larga y de varios pasos en tres roles. El programador avanza por los pasos y registra el progreso en un almacén de estado durable. Los agentes envuelven las llamadas a cada servicio remoto. El supervisor se ejecuta de forma independiente, revisa el almacén de estado en busca de pasos que fallaron o se estancaron, y decide si reintentarlos, deshacer el trabajo hecho hasta ahora o escalar a una persona.

## Intención

Hacer que un flujo de trabajo que abarca varios servicios y recursos remotos se recupere automáticamente de las fallas transitorias, los workers caídos y las llamadas colgadas, y termine de forma consistente, ya sea completando o deshaciendo limpiamente su trabajo.

## Problema

Una empresa de viajes vende paquetes que combinan un vuelo, una habitación de hotel y un coche de alquiler. Reservar un paquete significa llamar a tres APIs de socios, cada una con su propia latencia, sus modos de error y sus ventanas de mantenimiento, y luego cobrar a la tarjeta del cliente.

La primera versión ejecutaba toda la reservación dentro de un manejador de solicitudes HTTP. La mayor parte del tiempo funcionaba. Luego llegaron los problemas. La API del hotel a veces tardaba 90 segundos y el balanceador de carga cortaba la solicitud a los 60, dejando un vuelo reservado sin que nadie lo supiera. Un despliegue reinició el servicio de reservaciones a la mitad de unos cientos de reservaciones; esos clientes terminaron con un vuelo y un hotel pero sin coche, y sin registro de qué paso se había alcanzado. Un socio devolvió un error del servidor, el código lanzó una excepción, y el vuelo que ya estaba reservado siguió reservado hasta que un agente de soporte lo canceló a mano días después.

Cada falla tenía la misma raíz: el progreso vivía solo en la memoria de un proceso, así que cuando ese proceso moría o se rendía, nadie sabía qué había pasado, y nadie era responsable de terminar o deshacer el trabajo.

## Contexto y fuerzas

- **Los pasos remotos fallan de forma independiente.** Cualquier socio puede estar lento, caído o devolver un error en cualquier momento.
- **Los procesos mueren.** Los despliegues, las caídas y los eventos de escalamiento matan workers a la mitad de una tarea.
- **Algunas fallas son transitorias, otras no.** Un tiempo de espera agotado merece un reintento; «la habitación ya no está disponible» no.
- **La terminación parcial es costosa.** Un vuelo reservado sin hotel le cuesta dinero al negocio y confunde al cliente.
- **No hay transacción distribuida.** Las APIs de los socios no pueden participar en una [confirmación en dos fases](https://en.wikipedia.org/wiki/Two-phase_commit_protocol); cada paso se confirma por su cuenta.
- **La lógica de recuperación no debe duplicar el trabajo.** Si se perdió el resultado de un paso, reintentarlo no debe reservar un segundo vuelo.

## Solución

Separa «hacer el trabajo» de «notar que el trabajo salió mal», y guarda todo el progreso en un almacén de estado durable que ambos puedan ver.

- **Programador.** Recibe una solicitud, crea un registro de estado para ella y ejecuta sus pasos en orden. Antes de cada paso, escribe el estatus del paso (por ejemplo, «processing») y un plazo, a menudo llamado tiempo límite de terminación. Después de cada paso, registra el resultado. Si el programador se cae, su registro de estado sobrevive.
- **Agente.** Encapsula la llamada a un servicio o recurso remoto: el protocolo, la autenticación, un [Tiempo de espera](../tiempo-de-espera/) y una clave de idempotencia para que una llamada repetida no tenga efecto extra. Normalmente hay un agente por dependencia externa. Los agentes reportan el éxito o la falla de vuelta al programador, directamente o mediante mensajes.
- **Supervisor.** Se ejecuta con un temporizador, separado del programador. Busca registros de estado cuyo paso actual falló o cuyo plazo pasó. Para cada uno decide qué hacer: volver a ejecutar el paso (devolviéndoselo al programador), o rendirse y empezar a deshacer los pasos completados mediante una [Transacción compensatoria](../transacción-compensatoria/), o marcar la tarea para atención humana cuando se agotan los reintentos.
- **Almacén de estado.** Un registro durable por tarea: el paso actual, el estatus de cada paso, el plazo, el número de intentos y cualquier dato necesario para deshacerlo.

El plazo convierte un cuelgue silencioso en algo que el supervisor puede ver, y el número de intentos impide que el supervisor reintente para siempre. Como tanto el programador como el supervisor pueden tocar el mismo registro, las actualizaciones usan [control de concurrencia optimista](https://en.wikipedia.org/wiki/Optimistic_concurrency_control) o un [Arrendamiento](../arrendamiento/) sobre el registro, para que solo un actor trabaje en una tarea a la vez. Si ejecutas varias instancias del supervisor por disponibilidad, usa la [Elección de líder](../elección-de-líder/) o particiona los registros para que dos supervisores nunca recuperen la misma tarea.

## Estructura

```mermaid
sequenceDiagram
    participant C as Client
    participant S as Scheduler
    participant DB as State store
    participant A as Agent (hotel)
    participant H as Hotel API
    participant SV as Supervisor
    C->>S: Book package
    S->>DB: step=hotel, status=processing, completeBy=now+2m
    S->>A: Reserve room (idempotency key)
    A->>H: POST /reservations
    Note over S,A: Scheduler process crashes
    loop every 30 s
        SV->>DB: find processing steps past completeBy
    end
    SV->>DB: attempts+1, status=pending
    SV->>S: resume booking
    S->>A: Reserve room (same key)
    A->>H: POST /reservations (deduplicated)
    S->>DB: step=hotel, status=succeeded
```

El programador marca un paso como en proceso con un plazo antes de llamar al agente. Si el programador muere, el registro se queda en «processing» más allá de su plazo. La siguiente revisión del supervisor lo encuentra, incrementa el número de intentos y le devuelve la tarea a una instancia del programador. Como el agente envía la misma clave de idempotencia, el socio reconoce la reservación repetida y devuelve el resultado original en lugar de reservar una segunda habitación. Si se alcanza el límite de intentos, el supervisor en cambio pasa la tarea a modo de compensación y el programador deshace los pasos completados en orden inverso.

## Ejemplo

Este bosquejo en TypeScript mantiene separados los roles. El almacén de estado y los agentes son interfaces; en un sistema real, el almacén sería una tabla de base de datos y los agentes envolverían clientes HTTP.

```typescript
type StepName = "flight" | "hotel" | "car" | "payment";
type StepStatus = "pending" | "processing" | "succeeded" | "failed" | "compensation-failed" | "compensated";
type TaskMode = "forward" | "compensating" | "completed" | "aborted" | "needs-attention";

interface StepState { status: StepStatus; attempts: number; completeBy?: number; result?: string; error?: string }

interface BookingTask {
  id: string;
  mode: TaskMode;
  steps: Record<StepName, StepState>;
  version: number;
}

interface TaskStore {
  get(id: string): Promise<BookingTask>;
  save(task: BookingTask): Promise<boolean>; // false if version changed underneath us
  findStalled(now: number): Promise<BookingTask[]>; // processing past completeBy, failed, or compensation-failed
}

interface Agent {
  execute(taskId: string, idempotencyKey: string): Promise<string>; // returns a confirmation reference
  compensate(taskId: string, reference: string): Promise<void>;
}

class PermanentFailure extends Error {}

const ORDER: StepName[] = ["flight", "hotel", "car", "payment"];

export class Scheduler {
  constructor(
    private readonly store: TaskStore,
    private readonly agents: Record<StepName, Agent>,
    private readonly stepTimeoutMs = 120_000,
    private readonly now: () => number = Date.now,
  ) {}

  async run(taskId: string): Promise<void> {
    let task = await this.store.get(taskId);
    if (task.mode === "compensating") return this.compensate(task);

    for (const step of ORDER) {
      if (task.steps[step].status === "succeeded") continue;

      task.steps[step] = { ...task.steps[step], status: "processing", completeBy: this.now() + this.stepTimeoutMs };
      if (!(await this.commit(task))) return; // someone else owns the task now
      task = await this.store.get(taskId);

      try {
        const ref = await this.agents[step].execute(task.id, `${task.id}:${step}`);
        task.steps[step] = { ...task.steps[step], status: "succeeded", result: ref };
      } catch (error) {
        task.steps[step] = { ...task.steps[step], status: "failed", error: String(error) };
        if (error instanceof PermanentFailure) task.mode = "compensating";
        await this.commit(task);
        if (task.mode === "compensating") return this.compensate(await this.store.get(taskId));
        return; // transient: leave it for the supervisor
      }
      if (!(await this.commit(task))) return;
      task = await this.store.get(taskId);
    }
    task.mode = "completed";
    await this.commit(task);
  }

  private async compensate(task: BookingTask): Promise<void> {
    for (const step of [...ORDER].reverse()) {
      const state = task.steps[step];
      if (!["succeeded", "compensation-failed"].includes(state.status) || !state.result) continue;
      try {
        await this.agents[step].compensate(task.id, state.result); // must be idempotent too
      } catch (error) {
        task.steps[step] = { ...state, status: "compensation-failed", error: String(error) };
        await this.commit(task);
        return; // still compensating: the supervisor will resume it
      }
      task.steps[step] = { ...state, status: "compensated" };
      await this.commit(task);
      task = await this.store.get(task.id);
    }
    task.mode = "aborted";
    await this.commit(task);
  }

  private async commit(task: BookingTask): Promise<boolean> {
    const saved = await this.store.save({ ...task, version: task.version + 1 });
    return saved;
  }
}
```

El supervisor nunca llama a un socio. Solo lee el estado, decide y devuelve el trabajo:

```typescript
export class Supervisor {
  constructor(
    private readonly store: TaskStore,
    private readonly resume: (taskId: string) => Promise<void>, // for example, enqueue a "resume" message
    private readonly maxAttempts = 3,
    private readonly now: () => number = Date.now,
  ) {}

  async sweep(): Promise<void> {
    for (const task of await this.store.findStalled(this.now())) {
      if (task.mode !== "forward" && task.mode !== "compensating") continue; // finished or escalated
      const step = ORDER.find((s) => ["processing", "failed", "compensation-failed"].includes(task.steps[s].status));
      if (!step) continue;
      const state = task.steps[step];
      const attempts = state.attempts + 1;

      if (task.mode === "compensating") {
        // Compensation itself stalled: retry it, then ask a human.
        if (attempts > this.maxAttempts) task.mode = "needs-attention";
      } else if (attempts > this.maxAttempts) {
        task.mode = "compensating";
      }
      // A step awaiting compensation keeps its status so the scheduler knows to undo it.
      task.steps[step] = { ...state, status: state.status === "compensation-failed" ? state.status : "pending", attempts };

      const saved = await this.store.save({ ...task, version: task.version + 1 });
      if (saved && task.mode !== "needs-attention") await this.resume(task.id);
      if (saved && task.mode === "needs-attention") console.error(`booking ${task.id} needs manual recovery at step ${step}`);
    }
  }
}

declare const store: TaskStore;
declare const agents: Record<StepName, Agent>;
declare function enqueueResume(taskId: string): Promise<void>;
declare function isLeader(): Promise<boolean>; // see Leader Election

const scheduler = new Scheduler(store, agents);
const supervisor = new Supervisor(store, enqueueResume);

// Scheduler instances consume "start" and "resume" messages.
export const onBookingMessage = (taskId: string) => scheduler.run(taskId);

// Only the elected leader sweeps, every 30 seconds.
setInterval(async () => {
  if (await isLeader()) await supervisor.sweep();
}, 30_000);
```

La propiedad importante es que cada camino de recuperación pasa por el almacén de estado. Nada depende de que el proceso original siga vivo, y cada llamada a un agente lleva una clave de idempotencia estable, así que el supervisor puede reanudar cualquier tarea tantas veces como necesite sin reservar dos veces.

## Cuándo usarlo

- Una operación de negocio abarca varios servicios o recursos remotos que no pueden compartir una transacción.
- Los pasos pueden fallar de forma transitoria, y quieres reintentos automáticos sin que una persona esté vigilando.
- Los workers pueden caerse o volver a desplegarse a la mitad, y la operación debe sobrevivir a eso.
- La terminación parcial es inaceptable, así que las operaciones fallidas deben deshacerse mediante compensación.
- Necesitas visibilidad de dónde está cada operación de larga duración y por qué está atorada.

## Cuándo no usarlo

- El trabajo es una sola llamada o una secuencia corta dentro de una transacción de base de datos. Un [Reintento](../reintento/) a su alrededor basta.
- Tienes disponible un motor de flujos de trabajo durable. Los productos de ese espacio implementan por ti el programador, el almacén de estado, los temporizadores y la recuperación; escribir el tuyo rara vez vale la pena.
- Los pasos son reacciones naturalmente independientes a eventos, sin un coordinador central. La [Coreografía](../coreografía/) puede encajar mejor.
- Los pasos no pueden hacerse idempotentes y no pueden compensarse. Los reintentos del supervisor causarán duplicados, y nada podrá repararlos.
- El presupuesto de latencia es apretado y síncrono. Las revisiones del supervisor agregan segundos o minutos a la recuperación.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Sobrevive a las caídas de los workers, porque el progreso vive en un almacén durable | Tres roles, un almacén de estado y temporizadores que construir, desplegar y monitorear |
| Convierte los cuelgues en tiempos de espera detectables con recuperación explícita | La recuperación se retrasa por el intervalo de revisión del supervisor |
| Separa la política de reintento y compensación de los pasos de negocio | Cada llamada a un agente y cada compensación deben ser idempotentes |
| Da un registro claro y consultable del progreso de cada tarea | El supervisor en sí debe tener alta disponibilidad sin recuperaciones dobles |
| Acota los reintentos y escala a personas cuando la automatización se rinde | Complejo de probar: fallas en cada paso, en cada modo, con carreras |

La tensión central está entre la autonomía y el control. Dejar que cada programador se ejecute libremente mantiene simple y rápido el camino feliz; agregar un supervisor que puede intervenir en cualquier momento te da una recuperación confiable pero introduce un segundo actor que toca el mismo estado, con las carreras y la coordinación que eso implica. Mantén estrecho el trabajo del supervisor: solo debe detectar, decidir y devolver, nunca realizar pasos de negocio por sí mismo. Usa escrituras versionadas o arrendamientos en cada cambio de estado, y haz que el intervalo de revisión y los plazos de los pasos reflejen cuánto tarda normalmente cada socio.

## Notas de implementación

- **Escribe antes de llamar.** Registra «processing» con un plazo antes de invocar a un agente. Escribir después de la llamada deja una ventana en la que una caída pierde todo rastro del intento.
- **Elige plazos por paso.** Una autorización de pago y una reservación de hotel tienen duraciones normales muy distintas. Un tiempo de espera global o estanca la recuperación o la dispara demasiado pronto.
- **Usa claves de idempotencia estables.** Derívalas del ID de la tarea y del nombre del paso, como hace el ejemplo, para que los reintentos y las reanudaciones sean seguros. Consulta [Clave de idempotencia](../clave-de-idempotencia/).
- **Clasifica las fallas.** Los errores transitorios devuelven al supervisor para reintentarse; los permanentes (tarjeta inválida, sin disponibilidad) van directo a la compensación.
- **Las compensaciones también pueden fallar.** Trátalas como pasos con sus propios reintentos y un escalamiento final a una persona.
- **Ejecuta el supervisor de forma redundante pero única.** Usa la elección de líder o un arrendamiento, o particiona las tareas entre supervisores por ID.
- **Prefiere los mensajes a las llamadas directas.** Hacer que el supervisor publique un mensaje de «reanudar», en lugar de llamar a una instancia del programador, permite que cualquier instancia sana tome la tarea.
- **Prueba con inyección de fallas.** En las pruebas, mata al programador entre cada par de pasos, y haz que los agentes fallen y se cuelguen, luego verifica que cada tarea termine completada o abortada.

## Usos conocidos

- La guía *Cloud Design Patterns* de Microsoft (2014) introdujo el patrón, y el Azure Architecture Center lo mantiene.
- Los motores de flujos de trabajo durables como Azure Durable Functions, AWS Step Functions y Temporal empaquetan los mismos roles: un registro durable del progreso, temporizadores para los plazos de los pasos, reintentos automáticos y ganchos para la compensación.
- Los supervisores de Erlang/OTP aplican la idea del supervisor a los procesos: un supervisor vigila a los workers y los reinicia según una política, como se describe en el trabajo de Joe Armstrong sobre sistemas confiables.

## Patrones relacionados

- [Saga](../saga/): el modelo de transacciones que este patrón a menudo implementa; el supervisor de agente programador es una forma concreta y orquestada de ejecutar una saga y recuperarla.
- [Transacción compensatoria](../transacción-compensatoria/): lo que ejecuta el programador cuando una tarea debe deshacerse.
- [Gestor de procesos](../gestor-de-procesos/): un patrón de mensajería para enrutar por varios pasos con estado central; le falta el rol separado del supervisor.
- [Orquestación](../orquestación/): el estilo general de un coordinador central; este patrón agrega detección y recuperación explícitas de fallas.
- [Elección de líder](../elección-de-líder/): asegura que solo una instancia del supervisor recupere una tarea dada.
- [Reintento](../reintento/): maneja los reintentos rápidos dentro de la llamada; el supervisor maneja los lentos, fuera de banda, después de que un proceso se rindió o murió.
- [Árbol de supervisores](../árbol-de-supervisores/): reinicia procesos caídos en una jerarquía; este patrón supervisa tareas de negocio en lugar de procesos.
- [Arrendamiento](../arrendamiento/): propiedad acotada en el tiempo de un registro de tarea, para que el trabajo de un dueño caído pueda tomarse de forma segura.

## Referencias y lecturas adicionales

- Microsoft, «Scheduler Agent Supervisor pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/scheduler-agent-supervisor>
- Alex Homer, John Sharp, Larry Brader, Masashi Narumoto y Trent Swanson, *Cloud Design Patterns: Prescriptive Architecture Guidance for Cloud Applications*, Microsoft patterns & practices, 2014. <https://learn.microsoft.com/en-us/previous-versions/msp-n-p/dn568099(v=pandp.10)>
- Microsoft, «Compensating Transaction pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/compensating-transaction>
- Microsoft, «Leader Election pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/leader-election>
- Hector Garcia-Molina y Kenneth Salem, «Sagas», *Proceedings of the 1987 ACM SIGMOD International Conference on Management of Data*, ACM, 1987. <https://doi.org/10.1145/38713.38742>
- Gregor Hohpe y Bobby Woolf, «Process Manager», en *Enterprise Integration Patterns*, Addison-Wesley, 2003. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/ProcessManager.html>
- Chris Richardson, «Pattern: Saga», microservices.io. <https://microservices.io/patterns/data/saga.html>
- Joe Armstrong, *Making Reliable Distributed Systems in the Presence of Software Errors*, tesis doctoral, Royal Institute of Technology (KTH), Estocolmo, 2003.
- Documentación de Erlang/OTP, «Supervisor Behaviour». <https://www.erlang.org/doc/system/sup_princ.html>
