---
title: Prompting de cadena de pensamiento
slug: prompting-de-cadena-de-pensamiento
category: ai-and-ml
kind: pattern
summary: Pídele a un modelo de lenguaje que recorra pasos intermedios de razonamiento antes de dar su respuesta, para que los problemas de varios pasos reciban el cómputo que necesitan.
aliases:
  - CoT
  - Prompting paso a paso
  - Prompting con borrador
  - Chain-of-Thought Prompting
  - Step-by-Step Prompting
  - Scratchpad Prompting
tags:
  - llm
  - prompt-engineering
  - reasoning
related:
  - prompting-con-pocos-ejemplos
  - react
  - encadenamiento-de-prompts
  - seccionamiento-y-votación
  - salida-estructurada
  - llm-como-juez
  - evaluador-optimizador
---
# Prompting de cadena de pensamiento

## Resumen

El prompting de cadena de pensamiento (CoT, por sus siglas en inglés) le pide a un modelo que escriba un razonamiento intermedio antes de su respuesta final, ya sea mostrándole ejemplos resueltos que incluyen razonamiento o simplemente indicándole que piense paso a paso. En problemas que necesitan varios pasos dependientes (aritmética, aplicación de reglas, planificación), esto mejora la precisión de forma fiable, porque cada paso generado se convierte en contexto para el siguiente. Después interpretas la respuesta final y decides por separado qué hacer con el razonamiento, si es que haces algo.

## También conocido como

CoT, prompting paso a paso (Step-by-Step Prompting), prompting con borrador (Scratchpad Prompting). Muchos modelos actuales tienen este comportamiento integrado como modos de «pensamiento extendido» o de «razonamiento», que son una forma entrenada de la misma idea.

## Intención

Darle a un [modelo de lenguaje grande](https://en.wikipedia.org/wiki/Large_language_model) (LLM) espacio para descomponer un problema de varios pasos en pasos que pueda hacer bien uno a la vez, en lugar de forzarlo a saltar directo a una respuesta en una sola ráfaga de tokens.

## Problema

Tu equipo de logística usa un modelo para responder las preguntas del personal del almacén sobre si una devolución procede. Las reglas no son difíciles, pero son varias: los artículos se pueden devolver dentro de los 30 días posteriores a la entrega; la electrónica dentro de 15 días; el software abierto nunca; los pedidos de más de 500 dólares necesitan la aprobación de un responsable; y las compras de temporada navideña entre el 15 de noviembre y el 31 de diciembre se pueden devolver hasta el 31 de enero.

Un empleado pregunta: «El cliente compró unos auriculares el 3 de diciembre, entregados el 6 de diciembre. Hoy es 12 de enero. ¿Los puede devolver?» El modelo responde «No, ya pasó la ventana de 15 días para electrónica». Eso está mal: es una compra de temporada navideña, así que aplica la fecha límite del 31 de enero.

El modelo tiene cada regla en su prompt. Lo que le falta es espacio para aplicarlas. Cuando se le pide una respuesta de una palabra, debe producir «Sí» o «No» como su primer token, lo que significa que toda la verificación de reglas, la aritmética de fechas y las decisiones de precedencia tienen que ocurrir dentro de una sola pasada hacia adelante. Un transformer hace una cantidad fija de cómputo por token; para problemas con varios pasos dependientes, eso a menudo no basta. Las personas tampoco resuelven este tipo de pregunta de cabeza: escriben las fechas.

## Contexto y fuerzas

- **El cómputo está atado a los tokens.** Un modelo que escribe más tokens hace más cómputo, y cada paso escrito está disponible como contexto para los pasos posteriores.
- **Algunas tareas son de un solo paso.** La clasificación de casos claros, la consulta y la reescritura simple ganan poco con el razonamiento y pagan su coste de todos modos.
- **El razonamiento cuesta tokens y latencia.** Unos cuantos cientos de tokens de razonamiento por solicitud se acumulan en dinero y en tiempo hasta la primera salida útil.
- **El razonamiento visible no es necesariamente fiel.** Turpin y sus colegas (2023) mostraron que el razonamiento declarado de un modelo puede omitir los factores que de verdad impulsaron su respuesta.
- **Las personas usuarias por lo general quieren respuestas, no ensayos.** El texto de razonamiento a menudo no es adecuado para mostrárselo directamente a los clientes.
- **El código posterior necesita un resultado interpretable.** Un razonamiento libre seguido de una respuesta se tiene que separar de forma fiable.

## Solución

Pídele al modelo que produzca primero el razonamiento y al final la respuesta, en una forma que tu código pueda separar. Hay tres formas comunes:

- **CoT con pocos ejemplos**: incluye ejemplos resueltos cuyas salidas muestran los pasos de razonamiento antes de la respuesta. Esta es la forma que presentaron Wei y sus colegas (2022); se combina de forma natural con el [Prompting con pocos ejemplos](../prompting-con-pocos-ejemplos/).
- **CoT sin ejemplos**: añade una instrucción como «Pensemos paso a paso» (Let's think step by step). Kojima y sus colegas (2022) mostraron que esta frase simple mejora de forma sustancial el desempeño en benchmarks de razonamiento para modelos grandes.
- **CoT estructurado**: dile al modelo qué pasos tomar («primero lista las reglas aplicables, después calcula la fecha límite, después compárala con la fecha de hoy») y dónde ponerlos, por ejemplo dentro de etiquetas `<reasoning>` seguidas de una etiqueta `<answer>`.

Para los modelos con modos de razonamiento integrados, por lo general activas el modo y fijas un presupuesto en lugar de pedir pasos en el prompt; el razonamiento entrenado del modelo tiende a ser mejor que el razonamiento pedido. El diseño alrededor (separar el razonamiento de la respuesta, validar la respuesta, decidir qué mostrar) sigue siendo el mismo.

Una extensión útil es la **autoconsistencia** (Wang y sus colegas, 2023): muestrea varias cadenas independientes con una temperatura distinta de cero y toma la respuesta mayoritaria. Distintas cadenas cometen errores distintos, y la respuesta correcta tiende a ser la que alcanzan la mayoría de los caminos. Es un caso específico de [Seccionamiento y votación](../seccionamiento-y-votación/).

Los participantes son:

- **Instrucción o ejemplos** que provocan el razonamiento paso a paso.
- **Contrato de salida**: delimitadores o un esquema que separan el razonamiento de la respuesta final.
- **Intérprete** que extrae y valida la respuesta final.
- **Agregador opcional** que muestrea varias cadenas y vota.
- **Destino del razonamiento**: un log, una vista de depuración o ninguna parte. El razonamiento es diagnóstico, no una funcionalidad del producto, a menos que lo diseñes para que lo sea.

## Estructura

```mermaid
flowchart LR
    Q[Question and rules] --> P[Prompt: reason in tags, then answer]
    P --> M1[LLM sample 1]
    P --> M2[LLM sample 2]
    P --> M3[LLM sample 3]
    M1 --> X[Parse answer]
    M2 --> X
    M3 --> X
    X --> V[Majority vote]
    V --> A[Final answer to user]
    X -. reasoning .-> L[(Debug log)]
```

El prompt pide primero el razonamiento y al final una respuesta etiquetada. Con una sola muestra, interpretas la respuesta y la devuelves. Con autoconsistencia, como se muestra, extraes varias muestras en paralelo, interpretas cada respuesta y devuelves la mayoritaria. El razonamiento va a un log, donde te ayuda a depurar las respuestas equivocadas y a refinar las reglas, no a la persona usuaria.

## Ejemplo

Un verificador de elegibilidad de devoluciones que pide razonamiento estructurado, extrae una respuesta tipada y opcionalmente vota entre varias muestras.

```typescript
interface ChatModel {
  complete(args: { system: string; user: string; temperature: number; maxTokens: number }): Promise<string>;
}

type Eligibility = "eligible" | "needs-manager-approval" | "not-eligible";

interface EligibilityAnswer {
  decision: Eligibility;
  deadline: string | null; // ISO date
  reasoning: string;
}

const SYSTEM = `You decide whether an item can be returned, using these rules:
1. Standard items: returnable within 30 days of delivery.
2. Electronics: returnable within 15 days of delivery.
3. Opened software: never returnable.
4. Purchases made between November 15 and December 31: returnable until January 31 of the next year, if that is later than the normal deadline.
5. Orders over $500: eligible returns need manager approval.

Work through the problem inside <reasoning> tags:
- List the facts: category, purchase date, delivery date, today's date, order total, opened or not.
- List which rules apply and which take precedence.
- Compute the deadline and compare it with today's date.
Then give the result inside <answer> tags as: decision=<eligible|needs-manager-approval|not-eligible>; deadline=<YYYY-MM-DD or none>`;

const DECISIONS: readonly Eligibility[] = ["eligible", "needs-manager-approval", "not-eligible"];

function parse(raw: string): EligibilityAnswer {
  const reasoning = raw.match(/<reasoning>([\s\S]*?)<\/reasoning>/)?.[1]?.trim() ?? "";
  const answer = raw.match(/<answer>([\s\S]*?)<\/answer>/)?.[1] ?? "";
  const decision = answer.match(/decision=([a-z-]+)/)?.[1];
  const deadline = answer.match(/deadline=(\d{4}-\d{2}-\d{2}|none)/)?.[1];
  if (!decision || !DECISIONS.includes(decision as Eligibility) || !deadline) {
    throw new Error(`Unparseable answer: ${answer || raw.slice(-200)}`);
  }
  return { decision: decision as Eligibility, deadline: deadline === "none" ? null : deadline, reasoning };
}

export class ReturnEligibility {
  constructor(
    private readonly model: ChatModel,
    private readonly logReasoning: (question: string, reasoning: string) => void,
  ) {}

  async check(question: string, today: string, samples = 1): Promise<EligibilityAnswer> {
    const user = `Today is ${today}.\n${question}`;
    const temperature = samples > 1 ? 0.7 : 0;
    const settled = await Promise.allSettled(
      Array.from({ length: samples }, () =>
        this.model.complete({ system: SYSTEM, user, temperature, maxTokens: 800 }).then(parse),
      ),
    );
    const answers = settled.flatMap((s) => (s.status === "fulfilled" ? [s.value] : []));
    if (answers.length === 0) throw new Error("No parseable answers from the model");

    // Self-consistency: majority vote on decision and deadline together.
    const tally = new Map<string, EligibilityAnswer[]>();
    for (const a of answers) {
      const key = `${a.decision}|${a.deadline}`;
      tally.set(key, [...(tally.get(key) ?? []), a]);
    }
    const winner = [...tally.values()].sort((x, y) => y.length - x.length)[0][0];
    this.logReasoning(question, winner.reasoning);
    return winner;
  }
}

// Usage
declare const model: ChatModel;
const checker = new ReturnEligibility(model, (q, r) => console.debug({ q, reasoning: r }));

const result = await checker.check(
  "Wireless headphones (electronics), unopened, $129. Purchased 2026-12-03, delivered 2026-12-06. Can the customer return them?",
  "2027-01-12",
  3,
);
console.log(result.decision, result.deadline); // eligible 2027-01-31
```

La instrucción estructurada nombra los pasos que el propio equipo tomaría, lo que hace el razonamiento a la vez más preciso y más fácil de auditar. La respuesta tiene un formato estricto y etiquetado, así que la interpretación nunca depende del texto del razonamiento. El llamador elige entre una muestra determinista y una votación entre tres, cambiando coste por fiabilidad en cada punto de llamada. Y la persona usuaria ve la decisión y la fecha límite, nunca el borrador.

La aritmética de fechas es una buena candidata para sacarla por completo del modelo: dale una herramienta que calcule la fecha límite (ver [Uso de herramientas](../uso-de-herramientas/)) y deja que el razonamiento decida qué regla aplica. La cadena de pensamiento mejora la aritmética de un modelo; no lo convierte en una calculadora.

## Cuándo usarlo

- La tarea necesita varios pasos dependientes: aplicar varias reglas, aritmética, comparar fechas, planificar, preguntas de varios saltos.
- La precisión importa más que unos cuantos cientos de milisegundos y unos cuantos cientos de tokens.
- Necesitas depurar respuestas equivocadas; el razonamiento a menudo muestra exactamente qué regla o hecho aplicó mal el modelo.
- Estás construyendo un evaluador, y una justificación corta antes del veredicto mejora la consistencia (ver [LLM como juez](../llm-como-juez/)).
- Quieres votación por autoconsistencia en una decisión de alto valor.

## Cuándo no usarlo

- La tarea es una consulta, una extracción o una clasificación de casos claros de un solo paso. El razonamiento añade coste con poca ganancia.
- El modelo tiene un modo de razonamiento integrado. Actívalo en lugar de pedir pasos en el prompt, y evita prescribir pasos que choquen con su enfoque entrenado.
- La latencia es crítica, como en el autocompletado o el chat en tiempo real donde el primer token debe llegar de inmediato.
- Piensas mostrar el razonamiento a las personas usuarias como explicación de la decisión. El razonamiento declarado puede no ser fiel; construye las explicaciones a partir de hechos verificables.
- Los pasos son conocidos y fijos. Codifícalos como llamadas separadas en un [Encadenamiento de prompts](../encadenamiento-de-prompts/) o como código simple, que puedes probar paso a paso.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Grandes ganancias de precisión en problemas de varios pasos | Más tokens de salida: mayor coste y latencia |
| Las trazas de razonamiento te ayudan a depurar y mejorar los prompts | Las trazas pueden no ser fieles a lo que de verdad impulsó la respuesta |
| Simple de añadir, a menudo una sola instrucción | Ganancias pequeñas o incluso pérdidas en tareas simples |
| Se combina con la votación para más fiabilidad | Extraer la respuesta necesita un contrato de salida estricto |
| Funciona con cualquier modelo capaz, sin entrenamiento | El texto de razonamiento puede contener contenido no apto para mostrar a las personas usuarias |

La tensión central está entre el tiempo de pensar y el coste. Más tokens de razonamiento compran precisión en los problemas difíciles y desperdician dinero en los fáciles. Enruta de forma deliberada: aplica la cadena de pensamiento, o un presupuesto de razonamiento más alto, a las solicitudes que lo necesitan, y deja que las solicitudes fáciles vayan directo a la respuesta. Mide la diferencia de precisión en tu propio conjunto de evaluación, porque las ganancias en los benchmarks no siempre se transfieren a tu tarea.

## Notas de implementación

- **La respuesta al final.** Si el modelo escribe su respuesta antes del razonamiento, el razonamiento se convierte en una racionalización de una respuesta ya comprometida.
- **Separa estructuralmente el razonamiento de la respuesta.** Usa etiquetas, o un esquema de [Salida estructurada](../salida-estructurada/) con un campo `reasoning` colocado antes del campo `answer`. El orden importa: el modelo genera los campos en secuencia.
- **No confíes en las trazas como explicaciones.** Lanham y sus colegas (2023) y Turpin y sus colegas (2023) encontraron casos donde las respuestas finales de los modelos no dependían de su razonamiento declarado. Usa las trazas para depurar, no como evidencia de cumplimiento.
- **Por omisión, mantén el razonamiento fuera de la vista de la persona usuaria.** Puede citar reglas internas, incluir callejones sin salida o simplemente confundir.
- **Ponle presupuesto a los tokens.** Fija un máximo y gestiona las salidas truncadas donde nunca llega la etiqueta de respuesta.
- **Cuida la temperatura.** Usa cero para una sola cadena determinista; usa una temperatura moderada al muestrear cadenas para la autoconsistencia, o todas las muestras van a ser iguales.
- **Considera la búsqueda estructurada para los problemas difíciles.** Tree of Thoughts (Yao y sus colegas, 2023) explora y retrocede sobre varios caminos de razonamiento, a un coste mucho mayor.

## Usos conocidos

- Wei y sus colegas (2022) presentaron la técnica y mostraron grandes ganancias en benchmarks de razonamiento aritmético, de sentido común y simbólico.
- El artículo de Kojima y sus colegas sobre el razonamiento sin ejemplos popularizó la frase disparadora «Pensemos paso a paso» (en inglés, «Let's think step by step»).
- Los principales proveedores de modelos ofrecen modos de razonamiento (pensamiento extendido, configuraciones de esfuerzo de razonamiento) que entrenan este comportamiento en el modelo.
- Las guías de prompting de los proveedores, incluida la de Anthropic, recomiendan dejar que el modelo piense antes de responder en las tareas complejas.
- ReAct intercala la cadena de pensamiento con llamadas a herramientas, y es la base de muchos frameworks de agentes.

## Patrones relacionados

- [Prompting con pocos ejemplos](../prompting-con-pocos-ejemplos/): los ejemplos resueltos con razonamiento fueron la forma original de provocar la cadena de pensamiento.
- [ReAct](../react/): alterna pasos de razonamiento con acciones y observaciones; el CoT por sí solo razona sin actuar.
- [Encadenamiento de prompts](../encadenamiento-de-prompts/): reparte el razonamiento entre llamadas separadas que tú controlas, en lugar de una llamada que razona internamente.
- [Seccionamiento y votación](../seccionamiento-y-votación/): la autoconsistencia es votar sobre cadenas de razonamiento muestreadas.
- [Salida estructurada](../salida-estructurada/): le da a la respuesta final una forma estricta en la que el código puede confiar.
- [LLM como juez](../llm-como-juez/): los jueces por lo general razonan brevemente antes de su veredicto.
- [Evaluador-optimizador](../evaluador-optimizador/): añade un crítico externo, mientras que el CoT depende de una sola pasada del propio modelo.

## Referencias y lecturas adicionales

- Jason Wei y otros, «Chain-of-Thought Prompting Elicits Reasoning in Large Language Models», NeurIPS 2022. <https://arxiv.org/abs/2201.11903>
- Takeshi Kojima, Shixiang Shane Gu, Machel Reid, Yutaka Matsuo y Yusuke Iwasawa, «Large Language Models are Zero-Shot Reasoners», NeurIPS 2022. <https://arxiv.org/abs/2205.11916>
- Xuezhi Wang y otros, «Self-Consistency Improves Chain of Thought Reasoning in Language Models», ICLR 2023. <https://arxiv.org/abs/2203.11171>
- Maxwell Nye y otros, «Show Your Work: Scratchpads for Intermediate Computation with Language Models», 2021. <https://arxiv.org/abs/2112.00114>
- Shunyu Yao y otros, «Tree of Thoughts: Deliberate Problem Solving with Large Language Models», NeurIPS 2023. <https://arxiv.org/abs/2305.10601>
- Miles Turpin, Julian Michael, Ethan Perez y Samuel R. Bowman, «Language Models Don't Always Say What They Think: Unfaithful Explanations in Chain-of-Thought Prompting», NeurIPS 2023. <https://arxiv.org/abs/2305.04388>
- Tamera Lanham y otros, «Measuring Faithfulness in Chain-of-Thought Reasoning», Anthropic, 2023. <https://arxiv.org/abs/2307.13702>
- Anthropic, «Prompting best practices», documentación de Claude. <https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices>
- Wikipedia, «Chain-of-thought prompting». <https://en.wikipedia.org/wiki/Chain-of-thought_prompting>
