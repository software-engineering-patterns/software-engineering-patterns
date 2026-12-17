---
title: Orquestación
slug: orquestación
category: cloud
kind: pattern
summary: Pon a un coordinador a cargo de un proceso de varios pasos, para que le diga a cada servicio qué hacer, rastree el progreso y decida qué pasa después, incluida la compensación.
aliases:
  - Orquestación de servicios
  - Orquestación de flujos de trabajo
  - Saga basada en orquestación
  - Orchestration
  - Service orchestration
  - Workflow orchestration
  - Orchestration-based saga
tags:
  - microservices
  - workflow
  - distributed-systems
  - messaging
related:
  - coreografía
  - saga
  - gestor-de-procesos
  - supervisor-de-agente-programador
  - transacción-compensatoria
  - hoja-de-ruta
  - identificador-de-correlación
  - receptor-idempotente
---
# Orquestación

## Resumen

En la orquestación, un coordinador dedicado es dueño de la definición de un proceso de negocio de varios pasos. Envía comandos a los servicios participantes un paso a la vez, registra cada resultado y decide qué hacer después, incluido cómo deshacer los pasos anteriores cuando uno posterior falla. Los participantes hacen su trabajo y reportan de vuelta; no necesitan saber que existe un proceso más grande.

## También conocido como

Orquestación de servicios (service orchestration), orquestación de flujos de trabajo (workflow orchestration). Aplicada a las transacciones distribuidas, es una saga basada en orquestación (orchestration-based saga). Al coordinador se le llama de distintas formas: orquestador, flujo de trabajo o [Gestor de procesos](../gestor-de-procesos/).

## Intención

Hacer que un proceso de larga duración entre servicios sea explícito, legible y controlable en un solo lugar, para que su secuencia, sus ramas, sus tiempos de espera, sus reintentos y sus compensaciones puedan entenderse, monitorearse y cambiarse sin editar a cada participante.

## Problema

Una aseguradora maneja una reclamación en muchos pasos. Llega una reclamación; el sistema revisa la póliza, ejecuta una puntuación de fraude y, según el monto, paga de forma automática o espera la aprobación de un ajustador, lo que puede tardar tres días. Si el ajustador rechaza la reclamación, se envía una carta. Si el pago falla porque la cuenta bancaria está cerrada, se le piden datos nuevos al cliente y se reintenta el pago. Los reguladores exigen que la empresa pueda mostrar, para cualquier reclamación, qué pasos se ejecutaron, cuándo y con qué resultado.

El equipo primero construyó esto con cada servicio reaccionando al anterior mediante eventos. Funcionó para el camino feliz. Luego llegaron las ramas. El servicio de fraude tuvo que conocer los umbrales de aprobación para decidir qué evento emitir; el servicio de pagos tuvo que escuchar tanto «aprobado automáticamente» como «aprobado por el ajustador»; nadie podía decir dónde vivía el tiempo de espera de tres días. Cuando un auditor pidió el historial de la reclamación 88213, una persona ingeniera pasó una tarde uniendo registros de seis servicios.

El proceso era real e importante, y aun así no existía en ningún lado del código como una sola cosa.

## Contexto y fuerzas

- **Complejidad del proceso.** Las ramas, los ciclos, los tiempos de espera, la espera de personas y las compensaciones son difíciles de expresar como manejadores de eventos dispersos.
- **Visibilidad y auditoría.** El negocio quiere un estatus por instancia del proceso y un historial de cada paso.
- **Frecuencia de cambio.** El orden de los pasos y las reglas cambian con más frecuencia que los servicios que realizan los pasos.
- **Simplicidad de los participantes.** Los servicios que realizan un paso no deberían tener que entender todo el proceso.
- **Acoplamiento al coordinador.** Un componente central que conoce a todos es un punto de acoplamiento y un posible cuello de botella.
- **Durabilidad.** Los procesos que duran horas o días deben sobrevivir a los reinicios y despliegues del propio coordinador.

## Solución

Introduce un orquestador que sea dueño de la definición del proceso y del estado de cada instancia en ejecución. Para cada instancia, el orquestador envía un comando a un participante («puntúa esta reclamación para fraude»), espera la respuesta, guarda el resultado, evalúa el siguiente paso y envía el siguiente comando. Cuando un paso falla de una forma que no puede reintentarse, el orquestador ejecuta acciones compensatorias para los pasos que ya tuvieron éxito, en orden inverso.

Los participantes son:

- **Orquestador**: guarda la definición del proceso y conduce cada instancia. Persiste el estado de la instancia después de cada paso para poder reanudar después de una caída.
- **Participantes**: servicios que exponen comandos (mediante APIs o canales de comandos) y reportan resultados. No saben qué paso viene después.
- **Estado de la instancia del proceso**: el paso actual, los datos recolectados, el historial y los plazos, indexados por un [Identificador de correlación](../identificador-de-correlación/).
- **Compensaciones**: para cada paso que cambia algo, una acción que lo deshace semánticamente (consulta [Transacción compensatoria](../transacción-compensatoria/)).
- **Temporizadores**: plazos durables que despiertan al orquestador cuando una respuesta o una decisión humana no llega a tiempo.

La propiedad que la define, comparada con la [Coreografía](../coreografía/), es que el flujo está escrito en un solo lugar. Los participantes reaccionan a comandos, no a los eventos de los demás. Eso hace del orquestador el lugar para leer, probar y cambiar el proceso, y también un componente del que todos dependen.

La orquestación también es un término de las plataformas de contenedores (Kubernetes «orquesta» contenedores). Esa es la planificación de infraestructura, un tema distinto. Esta entrada trata de coordinar procesos de negocio.

## Estructura

```mermaid
sequenceDiagram
    participant C as Client
    participant O as Claim orchestrator
    participant P as Policy service
    participant F as Fraud service
    participant A as Adjuster inbox
    participant Pay as Payment service
    C->>O: Submit claim
    O->>P: VerifyCoverage
    P-->>O: Covered
    O->>F: ScoreClaim
    F-->>O: Score 0.12
    alt amount above threshold
        O->>A: RequestApproval (timeout 3 days)
        A-->>O: Approved
    end
    O->>Pay: PayOut
    Pay-->>O: Paid
    O-->>C: Claim settled
```

Cada flecha empieza o termina en el orquestador. Los participantes nunca hablan entre sí. Las ramas (el paso de aprobación) y los plazos viven en el orquestador, que registra cada respuesta antes de elegir el siguiente comando. Si el pago falla de forma permanente, el orquestador ejecutaría compensaciones para los pasos anteriores que cambiaron el estado, por ejemplo, liberar una reserva retenida contra la póliza.

## Ejemplo

El orquestador de abajo ejecuta una saga de preparación de pedidos de pedidos. Persiste el estado después de cada paso, reintenta las fallas transitorias y compensa en orden inverso ante una falla permanente. Los participantes son clientes asíncronos simples; en producción podrían ser llamadas HTTP o mensajes de solicitud-respuesta.

```typescript
class PermanentStepError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PermanentStepError";
  }
}

interface OrderContext {
  orderId: string;
  customerId: string;
  sku: string;
  quantity: number;
  amountCents: number;
  reservationId?: string;
  paymentId?: string;
  shipmentId?: string;
}

interface Step {
  name: string;
  run(ctx: OrderContext): Promise<Partial<OrderContext>>;
  compensate?(ctx: OrderContext): Promise<void>;
}

type InstanceStatus = "running" | "completed" | "compensating" | "failed";

interface InstanceState {
  ctx: OrderContext;
  status: InstanceStatus;
  completedSteps: string[];
  history: { at: string; step: string; outcome: string }[];
}

interface StateStore {
  load(orderId: string): Promise<InstanceState | undefined>;
  save(state: InstanceState): Promise<void>;
}

class OrderFulfillmentOrchestrator {
  constructor(
    private readonly steps: Step[],
    private readonly store: StateStore,
    private readonly maxAttempts = 3,
  ) {}

  // Start or resume. Safe to call again after a crash: completed steps are skipped.
  async run(initial: OrderContext): Promise<InstanceState> {
    const state: InstanceState = (await this.store.load(initial.orderId)) ?? {
      ctx: initial,
      status: "running",
      completedSteps: [],
      history: [],
    };
    if (state.status === "completed" || state.status === "failed") return state;

    for (const step of this.steps) {
      if (state.completedSteps.includes(step.name)) continue;
      try {
        const output = await this.withRetries(() => step.run(state.ctx));
        state.ctx = { ...state.ctx, ...output };
        state.completedSteps.push(step.name);
        this.record(state, step.name, "succeeded");
        await this.store.save(state);
      } catch (error) {
        this.record(state, step.name, `failed: ${(error as Error).message}`);
        await this.compensate(state);
        return state;
      }
    }
    state.status = "completed";
    await this.store.save(state);
    return state;
  }

  private async compensate(state: InstanceState): Promise<void> {
    state.status = "compensating";
    await this.store.save(state);
    for (const name of [...state.completedSteps].reverse()) {
      const step = this.steps.find((s) => s.name === name);
      if (!step?.compensate) continue;
      await this.withRetries(() => step.compensate!(state.ctx)); // compensations must eventually succeed
      state.completedSteps = state.completedSteps.filter((s) => s !== name);
      this.record(state, name, "compensated");
      await this.store.save(state);
    }
    state.status = "failed";
    await this.store.save(state);
  }

  private async withRetries<T>(action: () => Promise<T>): Promise<T> {
    for (let attempt = 1; ; attempt++) {
      try {
        return await action();
      } catch (error) {
        if (error instanceof PermanentStepError || attempt >= this.maxAttempts) throw error;
        await new Promise((r) => setTimeout(r, 100 * 2 ** attempt));
      }
    }
  }

  private record(state: InstanceState, step: string, outcome: string): void {
    state.history.push({ at: new Date().toISOString(), step, outcome });
  }
}
```

La definición del proceso ahora es una lista que puedes leer de arriba abajo. Cada cliente participante ignora a los demás.

```typescript
interface InventoryClient {
  reserve(orderId: string, sku: string, qty: number): Promise<string>;
  release(reservationId: string): Promise<void>;
}
interface PaymentClient {
  capture(orderId: string, customerId: string, cents: number): Promise<string>;
  refund(paymentId: string): Promise<void>;
}
interface ShippingClient {
  book(orderId: string, sku: string, qty: number): Promise<string>;
}

function fulfillmentSteps(inventory: InventoryClient, payments: PaymentClient, shipping: ShippingClient): Step[] {
  return [
    {
      name: "reserve-stock",
      run: async (ctx) => ({ reservationId: await inventory.reserve(ctx.orderId, ctx.sku, ctx.quantity) }),
      compensate: async (ctx) => inventory.release(ctx.reservationId!),
    },
    {
      name: "capture-payment",
      run: async (ctx) => ({ paymentId: await payments.capture(ctx.orderId, ctx.customerId, ctx.amountCents) }),
      compensate: async (ctx) => payments.refund(ctx.paymentId!),
    },
    {
      name: "book-shipment",
      run: async (ctx) => ({ shipmentId: await shipping.book(ctx.orderId, ctx.sku, ctx.quantity) }),
    },
  ];
}

class InMemoryStateStore implements StateStore {
  private readonly data = new Map<string, string>();
  async load(orderId: string) {
    const raw = this.data.get(orderId);
    return raw ? (JSON.parse(raw) as InstanceState) : undefined;
  }
  async save(state: InstanceState) {
    this.data.set(state.ctx.orderId, JSON.stringify(state));
  }
}

const orchestrator = new OrderFulfillmentOrchestrator(
  fulfillmentSteps(
    { reserve: async (id) => `res-${id}`, release: async (r) => console.log("released", r) },
    { capture: async (id) => `pay-${id}`, refund: async (p) => console.log("refunded", p) },
    { book: async () => { throw new PermanentStepError("no courier serves this postcode"); } },
  ),
  new InMemoryStateStore(),
);

const result = await orchestrator.run({ orderId: "ord-4711", customerId: "cust-9", sku: "KB-101", quantity: 1, amountCents: 12_900 });
console.log(result.status); // "failed", after "refunded pay-ord-4711" and "released res-ord-4711"
console.table(result.history);
```

Dos detalles importan. Cada llamada a un participante usa el ID del pedido como su clave natural, así que un paso que se reintenta después de una caída no reserva ni cobra dos veces; los participantes deben aplicar el patrón [Receptor idempotente](../receptor-idempotente/). Y el arreglo del historial es el rastro de auditoría que le faltaba al equipo de reclamaciones del planteamiento del problema. Un motor de flujos de trabajo de producción agrega temporizadores durables, definiciones de procesos versionadas y una interfaz de usuario encima de la misma idea.

## Cuándo usarlo

- El proceso tiene muchos pasos, ramas condicionales, ciclos o divisiones en paralelo que deben volver a unirse.
- Los pasos esperan a personas o a terceros durante horas o días, así que necesitas temporizadores durables y escalamiento.
- El negocio, los auditores o el personal de soporte necesitan el estado actual y el historial completo de cada instancia del proceso.
- El orden de los pasos o las reglas de negocio cambian con más frecuencia que los servicios participantes.
- Un equipo es dueño del proceso de punta a punta y quiere cambiarlo en un solo lugar.
- La lógica de compensación es intrincada y debe ejecutarse en un orden preciso.

## Cuándo no usarlo

- El proceso es de dos o tres pasos que rara vez cambian. Una [Coreografía](../coreografía/) de eventos, o incluso una llamada directa, es más simple.
- Muchos equipos independientes quieren reaccionar a los mismos hechos de negocio a su manera. Un orquestador que deba conocerlos a todos se vuelve un cuello de botella compartido para el cambio.
- Te tienta poner en el orquestador reglas de negocio que pertenecen a un participante. Eso produce un conjunto anémico de servicios y un orquestador «dios»; consulta [Objeto dios](../objeto-dios/).
- No puedes operar un coordinador durable y de alta disponibilidad. Un orquestador inestable detiene cada proceso que ejecuta.
- Solo necesitas planificar contenedores o procesos por lotes. Esa es la orquestación de infraestructura, no este patrón.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| El proceso es explícito, legible y se puede probar en un solo lugar | El orquestador es una dependencia central que debe tener alta disponibilidad |
| Estatus e historial de auditoría claros por instancia | Las APIs de los participantes se acoplan a los comandos del orquestador |
| Las ramas, los tiempos de espera, los reintentos y las compensaciones son sencillos de expresar | Riesgo de que el orquestador absorba lógica de dominio que pertenece a otro lado |
| Los participantes se mantienen simples y ajenos al flujo más grande | Agregar una reacción significa cambiar el orquestador, no solo suscribirse |
| Cambiar el orden de los pasos es un solo cambio | Versionar las instancias de larga duración entre cambios de definición es difícil |
| Más fácil de razonar sobre el manejo de fallas | Otro componente (o motor de flujos de trabajo) que operar, escalar y asegurar |

La tensión central está entre la legibilidad y el acoplamiento. La orquestación hace del proceso un artefacto visible y de primera clase, que es exactamente lo que necesitan los flujos de trabajo complejos y regulados. El precio es un componente que conoce a cada participante y se vuelve un centro de cambios. Mantén delgado el orquestador: decide *qué* pasa *cuándo*, mientras los participantes deciden *cómo*. Cuando distintas partes de la organización quieran reaccionar al mismo resultado, deja que el orquestador publique un evento al final y que esos consumidores se coreografíen a partir de ahí.

## Notas de implementación

- **Persiste antes de actuar, y después.** Guarda el estado de la instancia después de cada paso. Al reiniciar, reanuda desde el último paso guardado. Así es como los motores de flujos de trabajo sobreviven a los despliegues a la mitad de un proceso.
- **Exige participantes idempotentes.** El orquestador a veces reenviará un comando porque se cayó después de enviarlo pero antes de guardar. Pasa una clave estable (ID del pedido más nombre del paso) con cada comando.
- **Separa las fallas reintentables de las permanentes.** Los tiempos de espera agotados y las respuestas `503` van al [Reintento](../reintento/) con retroceso; los rechazos de negocio («tarjeta rechazada») van directo a la compensación.
- **Las compensaciones deben tener éxito al final.** Reinténtalas indefinidamente con alertas, o envíalas a una cola manual. Un reembolso fallido es peor que un cobro fallido.
- **Versiona las definiciones de los procesos.** Las instancias que empezaron con la versión 3 normalmente deberían terminar con la versión 3. Motores como Temporal y Camunda proporcionan mecanismos de versionado explícitos para esto.
- **No lo hagas a mano para procesos largos.** El ejemplo basta para flujos de minutos. Para procesos de varios días con temporizadores y tareas humanas, usa un motor de flujos de trabajo.
- **Usa comandos asíncronos donde sea posible.** Enviar los comandos por colas y recibir las respuestas como mensajes mantiene al orquestador respondiendo y permite que los participantes estén caídos brevemente.

## Usos conocidos

- Temporal (y su predecesor, Cadence de Uber) ejecuta flujos de trabajo escritos como código ordinario con estado y temporizadores durables.
- AWS Step Functions orquesta servicios y funciones Lambda usando máquinas de estados definidas en el Amazon States Language.
- Azure Durable Functions implementa funciones orquestadoras que se vuelven a reproducir a partir de un historial de eventos para reconstruir el estado.
- Camunda ejecuta procesos modelados en [BPMN](https://en.wikipedia.org/wiki/Business_Process_Model_and_Notation) (Business Process Model and Notation).
- Netflix Conductor, ahora mantenido como Conductor OSS, se construyó para orquestar los flujos de trabajo de microservicios en Netflix.

## Patrones relacionados

- [Coreografía](../coreografía/): la alternativa descentralizada, donde los servicios reaccionan a los eventos de los demás sin un coordinador.
- [Saga](../saga/): una transacción distribuida hecha de transacciones locales y compensaciones; la orquestación es una forma de conducirla.
- [Gestor de procesos](../gestor-de-procesos/): la formulación de Enterprise Integration Patterns de un coordinador central con estado.
- [Supervisor de agente programador](../supervisor-de-agente-programador/): agrega un supervisor que detecta los pasos atorados o fallidos y los recupera.
- [Transacción compensatoria](../transacción-compensatoria/): cómo deshace el orquestador los pasos completados.
- [Hoja de ruta](../hoja-de-ruta/): una opción más ligera donde el itinerario viaja con el mensaje en lugar de vivir en un coordinador.
- [Identificador de correlación](../identificador-de-correlación/): une las respuestas a la instancia correcta del proceso.
- [Mediador](../mediador/): el ancestro a nivel de objetos, que centraliza la interacción entre colegas.

## Referencias y lecturas adicionales

- Chris Richardson, *Microservices Patterns*, Manning, 2018, capítulo 4, «Managing transactions with sagas». <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, «Pattern: Saga», microservices.io. <https://microservices.io/patterns/data/saga.html>
- Microsoft, «Saga distributed transactions pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/saga>
- Microsoft, «Choreography pattern», Azure Architecture Center, que contrasta la coreografía con un orquestador central. <https://learn.microsoft.com/en-us/azure/architecture/patterns/choreography>
- Microsoft, «Scheduler Agent Supervisor pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/scheduler-agent-supervisor>
- Sam Newman, *Building Microservices: Designing Fine-Grained Systems*, 2.ª edición, O'Reilly, 2021, capítulo 6, «Workflow».
- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns*, Addison-Wesley, 2003, «Process Manager». <https://www.enterpriseintegrationpatterns.com/>
- Bernd Ruecker, *Practical Process Automation*, O'Reilly, 2021.
- Hector Garcia-Molina y Kenneth Salem, «Sagas», Proceedings of the 1987 ACM SIGMOD International Conference on Management of Data, 1987. <https://doi.org/10.1145/38713.38742>
- Documentación de Temporal. <https://docs.temporal.io/>
- AWS, «What is Step Functions?», AWS Step Functions Developer Guide. <https://docs.aws.amazon.com/step-functions/latest/dg/welcome.html>
