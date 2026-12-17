---
title: Humano en el circuito
slug: humano-en-el-circuito
category: ai-and-ml
kind: pattern
summary: Pausa un sistema de IA en puntos de decisión elegidos para que una persona pueda aprobar, editar o rechazar lo que propone antes de que surta efecto.
aliases:
  - HITL
  - Compuerta de aprobación humana
  - Supervisión humana
  - Human-in-the-Loop
  - Human Approval Gate
  - Human Oversight
tags:
  - llm
  - agents
  - safety
  - approval-workflow
related:
  - barandillas
  - uso-de-herramientas
  - agente-autónomo
  - llm-como-juez
  - evaluador-optimizador
  - pista-de-auditoría
  - solicitud-respuesta-asíncrona
  - principio-de-mínimo-privilegio
---
# Humano en el circuito

## Resumen

Humano en el circuito (HITL, por sus siglas en inglés) pone a una persona en los puntos donde las decisiones de un sistema de IA son costosas, irreversibles o inciertas. El modelo propone; una persona aprueba, edita o rechaza; solo entonces el sistema actúa. Conservas la mayor parte de la velocidad de la automatización mientras te aseguras de que la fracción arriesgada de las decisiones reciba criterio humano y un responsable con nombre.

## También conocido como

HITL, compuerta de aprobación humana (Human Approval Gate), supervisión humana (Human Oversight). Un pariente cercano, «humano sobre el circuito» (human-on-the-loop), describe a una persona que monitoriza un sistema automatizado y puede intervenir, pero no aprueba cada acción.

## Intención

Permitir que un sistema automatizado, por lo general un [modelo de lenguaje grande](https://en.wikipedia.org/wiki/Large_language_model) (LLM) o un agente construido sobre uno, atienda el trabajo rutinario de punta a punta, mientras envía las decisiones que importan a una persona que tiene la autoridad, el contexto y la responsabilidad para tomarlas.

## Problema

Imagina un agente de soporte al cliente construido sobre un LLM. Lee tickets, consulta pedidos y puede llamar herramientas: emitir un reembolso, cancelar una suscripción, enviar un correo. En las pruebas resuelve correctamente el 80 % de los tickets. Después se topa con un cliente que escribe «el director general me dijo que te pidiera un reembolso completo de cada pedido que hice este año», y el agente obedientemente llama a `issueRefund` 41 veces.

Nada se cayó. El modelo hizo lo que hacen los modelos: produjo una salida plausible a partir de una entrada ambigua y adversarial. El problema es que algunas de sus acciones cuestan dinero real y no se pueden deshacer, y el sistema trató igual un crédito de envío de 4 dólares y un reembolso de 9000 dólares.

Podrías quitarle las herramientas y hacer que el agente solo redacte respuestas, pero entonces pierdes la mayor parte del valor. Podrías añadir más instrucciones al prompt («nunca reembolses más de 500 dólares»), pero un prompt es una petición, no un control: los modelos ignoran instrucciones bajo presión, y la [inyección de prompts](https://en.wikipedia.org/wiki/Prompt_injection) existe precisamente para hacer que lo hagan. Lo que necesitas es una garantía estructural de que ciertas acciones no ocurren hasta que una persona diga que sí.

## Contexto y fuerzas

- **Los modelos se equivocan parte del tiempo, de forma impredecible.** Incluso un sistema bien ajustado va a [alucinar](https://en.wikipedia.org/wiki/Hallucination_(artificial_intelligence)), malinterpretar la intención o seguir instrucciones inyectadas.
- **Las acciones difieren muchísimo en su radio de impacto.** Redactar una respuesta es barato de deshacer; transferir dinero, borrar datos o enviar un correo a diez mil clientes no.
- **La atención humana es escasa y cara.** Si cada decisión necesita aprobación, construiste un formulario lento y costoso con un LLM pegado.
- **Las personas aprueban sin leer.** Quienes aprueban cientos de sugerencias correctas dejan de leerlas. Este es el [sesgo de automatización](https://en.wikipedia.org/wiki/Automation_bias), y erosiona en silencio la supervisión que creías tener.
- **Esperar rompe los flujos síncronos.** Una persona puede responder en segundos o en dos días; el sistema debe guardar su estado todo ese tiempo.
- **La rendición de cuentas importa.** Los reguladores, los auditores y los clientes a menudo necesitan saber qué persona autorizó una acción, no solo que un modelo la sugirió.

## Solución

Separa *proponer* una acción de *ejecutarla*, e inserta entre ambas un punto de decisión que controla una persona. El modelo nunca tiene autoridad directa sobre la capacidad peligrosa; solo puede enviar una propuesta.

Una política de riesgo decide, por propuesta, si puede ejecutarse automáticamente o necesita revisión. Las propuestas que necesitan revisión se persisten, se le muestran a un revisor con suficiente contexto para juzgarlas y se retienen hasta que alguien decide o vence un plazo. El revisor puede aprobar, rechazar o editar; las ediciones son el resultado más valioso porque muestran exactamente dónde se equivocó el modelo. Cada decisión se registra.

Los participantes son:

- **Proponente**: el modelo o agente que produce una acción candidata con sus argumentos y una justificación.
- **Política de riesgo**: código determinista que clasifica cada propuesta como aprobación automática, necesita revisión o prohibida. Mira el tipo de acción, los importes, el historial del cliente, la confianza declarada del modelo y cualquier otra cosa que prediga daño.
- **Cola de aprobación**: almacenamiento durable para las propuestas pendientes, para que un reinicio o un revisor lento no pierda trabajo.
- **Revisor**: una persona con la autoridad y el contexto para decidir, alcanzada mediante una interfaz de revisión.
- **Ejecutor**: el único componente con permiso para realizar la acción, y solo para propuestas aprobadas.
- **Log de auditoría**: un registro de solo anexado de quién propuso, quién decidió, qué cambió y cuándo.

Hay tres ubicaciones comunes. La *aprobación antes de la acción* custodia las llamadas a herramientas, como arriba. La *revisión antes de publicar* verifica el contenido generado (una cláusula de contrato, un resumen médico) antes de que lo vea un cliente. El *escalado ante la incertidumbre* deja que el sistema funcione de forma autónoma pero lo entrega a una persona cuando su confianza es baja o salta una protección, que es como muchos bots de soporte transfieren a un agente humano.

## Estructura

```mermaid
sequenceDiagram
    participant Agent as Agent (LLM)
    participant Policy as Risk policy
    participant Queue as Approval queue
    participant Human as Reviewer
    participant Exec as Executor
    participant Log as Audit log
    Agent->>Policy: propose(action, args, rationale)
    alt low risk
        Policy->>Exec: auto-approve
    else needs review
        Policy->>Queue: enqueue pending proposal
        Queue->>Human: notify with context
        Human->>Queue: approve, edit, or reject
        Queue->>Exec: approved (possibly edited) action
    else forbidden
        Policy-->>Agent: rejected with reason
    end
    Exec->>Log: record outcome and decider
    Exec-->>Agent: result fed back to the conversation
```

El agente solo ve la interfaz de propuestas. La política de riesgo es código simple, no un prompt, así que no se le puede convencer de abandonar sus reglas. Las propuestas pendientes viven en la cola, lo que desacopla la ejecución del agente del horario del revisor; la ejecución del agente se suspende y se reanuda cuando llega una decisión, de forma muy parecida a la [Solicitud-respuesta asíncrona](../solicitud-respuesta-asíncrona/). Cada camino termina en el log de auditoría.

## Ejemplo

Una herramienta de reembolsos para un agente de soporte. Los reembolsos pequeños para clientes en buen estado se ejecutan de inmediato; los más grandes esperan a una persona; los absurdos se rechazan de entrada. Las aprobaciones pendientes expiran y por omisión se rechazan.

```typescript
type Decision =
  | { kind: "approved"; reviewer: string; amountCents: number; note?: string }
  | { kind: "rejected"; reviewer: string; reason: string }
  | { kind: "expired" };

interface RefundProposal {
  id: string;
  ticketId: string;
  orderId: string;
  customerId: string;
  amountCents: number;
  rationale: string; // the model's explanation, shown to the reviewer
}

type Route = "auto" | "review" | "forbidden";

interface CustomerFacts {
  orderTotalCents: number;
  refundsLast90Days: number;
  accountAgeDays: number;
}

function routeRefund(p: RefundProposal, facts: CustomerFacts): Route {
  if (p.amountCents <= 0 || p.amountCents > facts.orderTotalCents) return "forbidden";
  if (p.amountCents <= 2_500 && facts.refundsLast90Days < 2 && facts.accountAgeDays > 30) return "auto";
  return "review";
}

interface ApprovalStore {
  create(p: RefundProposal, expiresAt: Date): Promise<void>;
  waitForDecision(id: string, signal: AbortSignal): Promise<Decision>;
}

interface AuditLog {
  record(entry: { proposalId: string; outcome: string; actor: string; at: Date; detail?: string }): Promise<void>;
}

interface Payments {
  refund(orderId: string, amountCents: number, idempotencyKey: string): Promise<{ refundId: string }>;
}

declare function lookupCustomerFacts(customerId: string, orderId: string): Promise<CustomerFacts>;
declare function notifyReviewers(p: RefundProposal, facts: CustomerFacts): Promise<void>;

export class RefundTool {
  constructor(
    private readonly approvals: ApprovalStore,
    private readonly audit: AuditLog,
    private readonly payments: Payments,
    private readonly reviewWindowMs = 4 * 60 * 60 * 1000,
  ) {}

  // Called by the agent runtime when the model emits a refund tool call.
  async propose(p: RefundProposal): Promise<string> {
    const facts = await lookupCustomerFacts(p.customerId, p.orderId);
    const route = routeRefund(p, facts);

    if (route === "forbidden") {
      await this.audit.record({ proposalId: p.id, outcome: "forbidden", actor: "policy", at: new Date() });
      return "Refund refused by policy: amount is outside the allowed range for this order.";
    }

    if (route === "auto") {
      return this.execute(p, p.amountCents, "policy:auto");
    }

    const expiresAt = new Date(Date.now() + this.reviewWindowMs);
    await this.approvals.create(p, expiresAt);
    await notifyReviewers(p, facts);

    const decision = await this.approvals.waitForDecision(p.id, AbortSignal.timeout(this.reviewWindowMs));
    switch (decision.kind) {
      case "approved":
        return this.execute(p, decision.amountCents, decision.reviewer, decision.note);
      case "rejected":
        await this.audit.record({ proposalId: p.id, outcome: "rejected", actor: decision.reviewer, at: new Date(), detail: decision.reason });
        return `A teammate declined this refund: ${decision.reason}`;
      case "expired":
        await this.audit.record({ proposalId: p.id, outcome: "expired", actor: "system", at: new Date() });
        return "No reviewer decided in time; tell the customer a specialist will follow up.";
    }
  }

  private async execute(p: RefundProposal, amountCents: number, actor: string, note?: string): Promise<string> {
    const { refundId } = await this.payments.refund(p.orderId, amountCents, p.id);
    await this.audit.record({
      proposalId: p.id,
      outcome: amountCents === p.amountCents ? "executed" : "executed-edited",
      actor,
      at: new Date(),
      detail: note,
    });
    return `Refund ${refundId} issued for ${(amountCents / 100).toFixed(2)}.`;
  }
}
```

Algunos detalles cargan con el diseño. Las reglas de enrutamiento son código ordinario con números que una persona dueña de producto puede leer y cambiar. El revisor puede aprobar un importe distinto del que propuso el modelo, y el log de auditoría lo marca como una edición, lo que te da un flujo gratuito de correcciones etiquetadas. El ID de la propuesta sirve además como clave de idempotencia del pago, así que una ejecución reanudada no puede reembolsar dos veces (ver [Clave de idempotencia](../clave-de-idempotencia/)). Y el silencio no es consentimiento: una solicitud expirada se trata como un rechazo.

En producción no retendrías una promesa en memoria durante cuatro horas. Un motor de flujos de trabajo durable o un estado del agente persistido permite que la ejecución se suspenda, sobreviva a los despliegues y se reanude cuando llega el webhook de la decisión. La forma del código sigue siendo la misma.

## Cuándo usarlo

- El sistema puede realizar acciones caras, irreversibles, con peso legal o visibles para mucha gente: pagos, borrados, comunicaciones salientes, cambios en producción.
- Los errores tienen un coste asimétrico, así que unos minutos de latencia humana son baratos comparados con una mala acción.
- La regulación o los contratos exigen que una persona con nombre autorice ciertas decisiones, como en crédito, contratación, salud y algunos usos del sector público.
- Estás lanzando una capacidad nueva de un agente y quieres observar sus propuestas antes de otorgarle autonomía, y después ampliar la banda de aprobación automática a medida que se acumula evidencia.
- Necesitas datos etiquetados: las ediciones y los rechazos de los revisores son ejemplos de entrenamiento y evaluación, la idea central del [aprendizaje activo](https://en.wikipedia.org/wiki/Active_learning_(machine_learning)).

## Cuándo no usarlo

- Cada decisión es de bajo riesgo y fácil de revertir, como etiquetar tickets o sugerir consultas de búsqueda. Registra, muestrea y evalúa fuera de línea.
- La latencia es parte del producto, como el autocompletado o la calificación de fraude en tiempo real. Usa [Barandillas](../barandillas/) automatizadas y revisión posterior.
- Los revisores no tienen el contexto o la experiencia para juzgar la propuesta mejor que el modelo. Una aprobación sin leer añade latencia y falsa confianza.
- El volumen requeriría aprobar miles de elementos por persona al día. Corrige la política para que menos elementos necesiten revisión, o muestrea la calidad con [LLM como juez](../llm-como-juez/).
- Como corrección para una capacidad que el modelo nunca debió tener. Si un agente nunca debe borrar una tabla, quítale el permiso; no le pidas a una persona que lo detecte.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Detecta los errores costosos e irreversibles antes de que ocurran | Añade latencia, de segundos a días |
| Proporciona a alguien con nombre que toma la decisión y responde por ella | El tiempo de los revisores es caro y no escala con el tráfico |
| Convierte las ediciones de los revisores en datos etiquetados para evaluación y ajuste | Los revisores derivan hacia aprobar sin leer, lo que da una falsa sensación de seguridad |
| Permite otorgar autonomía de forma gradual, respaldada por evidencia | Requiere estado durable, notificaciones, una interfaz de revisión y gestión de la expiración |
| A menudo cumple los requisitos regulatorios de supervisión | Una cola de elementos pendientes puede bloquear a los clientes cuando los revisores no están disponibles |

La tensión central está entre la seguridad y el rendimiento. Cada propuesta que envías a una persona cuesta tiempo y atención, y la atención es el recurso que hace que la revisión valga algo. Envía demasiado y los revisores leen por encima; envía muy poco y las acciones dañinas se cuelan. Trata la política de riesgo como un producto: mide con qué frecuencia los revisores cambian o rechazan cada categoría, aprueba automáticamente las categorías donde casi nunca lo hacen y endurece las categorías donde lo hacen a menudo. El objetivo es una cola de revisión pequeña y con mucha señal.

## Notas de implementación

- **Muéstrale al revisor lo que necesita para decidir.** Incluye la acción propuesta, la justificación del modelo, los registros relevantes (pedido, historial del cliente) y lo que va a pasar al aprobar. Un simple «¿Aprobar reembolso? Sí/No» invita a aprobar sin leer.
- **Combate el sesgo de automatización.** De vez en cuando inserta propuestas que se sabe que son malas y mide las tasas de detección, exige una razón para las aprobaciones por encima de un umbral y rota a los revisores. «Ironies of Automation» (1983) de Lisanne Bainbridge explica por qué monitorizar una máquina que casi siempre acierta es difícil para las personas.
- **Haz estructural la compuerta.** El modelo no debería tener las credenciales de la acción custodiada. El ejecutor las tiene y verifica que exista un registro de aprobación, de acuerdo con el [Principio de mínimo privilegio](../principio-de-mínimo-privilegio/).
- **Por omisión, lo seguro al vencer el plazo.** Las solicitudes expiradas deberían rechazarse, escalarse o entregarse, nunca aprobarse automáticamente.
- **Devuélvele las decisiones al modelo.** Dile al agente lo que pasó para que pueda responderle al cliente con sensatez en lugar de suponer que hubo éxito.
- **Versiona la política.** Registra qué versión de la política enrutó cada propuesta, para que puedas explicar decisiones pasadas después de que cambien los umbrales.
- **Prueba el camino de espera.** Escribe pruebas para la aprobación, el rechazo, la edición, la expiración y la entrega duplicada de una decisión, usando un almacén falso que resuelve a la orden.

## Usos conocidos

- Los frameworks de agentes como LangGraph proporcionan interrupciones que pausan un grafo para pedir información humana y lo reanudan desde el estado persistido.
- «Building effective agents» de Anthropic recomienda puntos de control para la retroalimentación humana y condiciones de parada para los agentes autónomos.
- Las plataformas de moderación de contenido envían las decisiones de clasificadores automatizados con baja confianza a colas de moderadores humanos.
- Los agentes de programación comúnmente piden confirmación antes de ejecutar comandos de shell o escribir archivos, a menos que la persona usuaria haya otorgado permisos más amplios.
- Los servicios de etiquetado de datos combinan el preetiquetado del modelo con la corrección humana, como se describe en *Human-in-the-Loop Machine Learning* de Robert Monarch.

## Patrones relacionados

- [Barandillas](../barandillas/): verificaciones automatizadas, deterministas o basadas en modelos; HITL es el camino de escalado humano cuando una barandilla no basta.
- [Uso de herramientas](../uso-de-herramientas/): el mecanismo que le da a un agente capacidades peligrosas en primer lugar; HITL custodia herramientas específicas.
- [Agente autónomo](../agente-autónomo/): cuanta más autonomía tiene un agente, con más cuidado colocas los puntos de control humanos.
- [LLM como juez](../llm-como-juez/): automatiza la revisión donde la revisión humana no escala; calíbralo contra las decisiones humanas.
- [Evaluador-optimizador](../evaluador-optimizador/): un bucle de crítica automatizado; HITL inserta a una persona en lugar del evaluador automatizado, o después de él.
- [Pista de auditoría](../pista-de-auditoría/): el registro de quién aprobó qué, del que depende HITL.
- [Solicitud-respuesta asíncrona](../solicitud-respuesta-asíncrona/): la forma de interacción para las esperas largas de una decisión humana.
- [Principio de mínimo privilegio](../principio-de-mínimo-privilegio/): mantiene la capacidad custodiada fuera del alcance directo del modelo.

## Referencias y lecturas adicionales

- Erik Schluntz y Barry Zhang, «Building effective agents», Anthropic, 2024. <https://www.anthropic.com/research/building-effective-agents>
- Robert (Munro) Monarch, *Human-in-the-Loop Machine Learning*, Manning, 2021. <https://www.manning.com/books/human-in-the-loop-machine-learning>
- Lisanne Bainbridge, «Ironies of Automation», *Automatica* 19(6), 1983. <https://doi.org/10.1016/0005-1098(83)90046-8>
- Raja Parasuraman, Thomas B. Sheridan y Christopher D. Wickens, «A model for types and levels of human interaction with automation», *IEEE Transactions on Systems, Man, and Cybernetics, Part A* 30(3), 2000. <https://doi.org/10.1109/3468.844354>
- National Institute of Standards and Technology, *Artificial Intelligence Risk Management Framework (AI RMF 1.0)*, NIST AI 100-1, 2023. <https://doi.org/10.6028/NIST.AI.100-1>
- OWASP, «Top 10 for Large Language Model Applications», entrada sobre la agencia excesiva. <https://genai.owasp.org/llm-top-10/>
- Documentación de LangGraph, «Human-in-the-loop». <https://langchain-ai.github.io/langgraph/concepts/human_in_the_loop/>
- Wikipedia, «Human-in-the-loop». <https://en.wikipedia.org/wiki/Human-in-the-loop>
- Wikipedia, «Automation bias». <https://en.wikipedia.org/wiki/Automation_bias>
