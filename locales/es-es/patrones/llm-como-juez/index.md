---
title: LLM como juez
slug: llm-como-juez
category: ai-and-ml
kind: pattern
summary: Usa un modelo de lenguaje, guiado por una rúbrica, para calificar o comparar las salidas de un sistema de IA y así evaluar la calidad a una escala que la revisión humana no puede alcanzar.
aliases:
  - Evaluación calificada por modelos
  - Juez de IA
  - Evaluador LLM
  - LLM-as-a-Judge
  - Model-Graded Evaluation
  - AI Judge
  - LLM Evaluator
tags:
  - llm
  - evaluation
  - testing
  - quality
related:
  - evaluador-optimizador
  - humano-en-el-circuito
  - barandillas
  - evaluación-continua-del-modelo
  - salida-estructurada
  - prompting-de-cadena-de-pensamiento
  - pruebas-a-b
  - reflexión-del-agente
---
# LLM como juez

## Resumen

LLM como juez usa un [modelo de lenguaje grande](https://en.wikipedia.org/wiki/Large_language_model) (LLM) para evaluar la salida de otro modelo, o del mismo, contra una rúbrica escrita. El juez califica una sola respuesta, elige la mejor de dos o verifica una propiedad específica como la fidelidad a las fuentes. Una vez que demostraste que coincide con los evaluadores humanos con suficiente frecuencia, te permite evaluar miles de salidas por hora por el coste de las llamadas a la API.

## También conocido como

Evaluación calificada por modelos (Model-Graded Evaluation), juez de IA (AI Judge), evaluador LLM (LLM Evaluator). Cuando votan varios modelos jueces, al resultado a veces se le llama jurado o panel.

## Intención

Proporcionar mediciones de calidad rápidas, baratas y repetibles para la salida abierta de un modelo, donde las pruebas de coincidencia exacta no funcionan y la revisión humana es demasiado lenta o cara para hacerla con cada cambio.

## Problema

Tu equipo mantiene un asistente de soporte que resume los tickets de los clientes para los agentes. Quieres cambiar a un modelo más barato, y reescribiste el prompt. ¿La calidad subió o bajó?

Las pruebas unitarias no te lo pueden decir. No hay un único resumen correcto, así que no puedes comparar cadenas. Las métricas clásicas de solapamiento de la [evaluación de la traducción automática](https://en.wikipedia.org/wiki/Evaluation_of_machine_translation), como BLEU (Bilingual Evaluation Understudy) y ROUGE (Recall-Oriented Understudy for Gisting Evaluation), premian el solapamiento de palabras con una referencia, lo que se correlaciona mal con que un resumen sea útil. La revisión humana funciona: dos líderes de soporte pasaron un día calificando 150 resúmenes el trimestre pasado. Pero cambias el prompt cada semana, y un día de tiempo de personas senior por cambio no es sostenible. Así que en la práctica, los cambios se entregan a ojo: alguien lee diez salidas, parecen correctas, y la regresión aparece un mes después en las quejas de los agentes.

Necesitas un evaluador que entienda el lenguaje lo bastante bien para juzgar la utilidad, siga criterios explícitos, se ejecute en minutos y cueste dólares en lugar de días.

## Contexto y fuerzas

- **Las salidas abiertas no tienen una única respuesta correcta.** La calidad es un juicio sobre corrección, completitud, tono y utilidad.
- **El juicio humano es el estándar de oro y el cuello de botella.** Es lento, costoso, inconsistente entre evaluadores y difícil de repetir en cada commit.
- **Los modelos fuertes juzgan razonablemente bien.** Zheng y sus colegas (2023) encontraron que los jueces LLM fuertes coincidían con las preferencias humanas casi con la misma frecuencia con que las personas coincidían entre sí en su benchmark.
- **Los jueces tienen sesgos.** Favorecen la primera respuesta que se les muestra (sesgo de posición), las respuestas más largas (sesgo de verbosidad) y a veces sus propias salidas (autopreferencia).
- **Los puntajes se desvían.** Una actualización del modelo juez o un ajuste del prompt puede mover todos los puntajes, invalidando las comparaciones con el mes pasado.
- **El coste sigue importando.** Juzgar es más barato que las personas, pero un juez fuerte en cada solicitud de producción puede costar más que el sistema que juzga.

## Solución

Escribe qué significa «bueno» como una rúbrica explícita, dásela a un modelo capaz junto con la entrada y la salida a evaluar, y pide un veredicto estructurado con una justificación corta. Después valida al juez contra etiquetas humanas antes de confiar en él, y sigue verificando.

Hay tres modos principales:

- **Calificación puntual**: califica una salida en una escala o como aprobado/reprobado por criterio. Simple y fácil de seguir con el tiempo, pero las escalas absolutas se desvían.
- **Comparación por pares**: muestra dos salidas y pregunta cuál es mejor. Más fiable para comparar dos prompts o modelos, y la base de las clasificaciones al estilo de Chatbot Arena.
- **Calificación guiada por referencia**: proporciona una respuesta que se sabe buena o documentos fuente y pregunta si la salida coincide con ellos. Lo mejor para tareas factuales y para verificar que una respuesta [aumentada por recuperación](../generación-aumentada-por-recuperación/) se mantenga fiel a sus fuentes.

Los participantes son:

- **Sistema bajo prueba**: el modelo, el prompt o el pipeline que produce las salidas.
- **Conjunto de evaluación**: entradas representativas, idealmente tomadas del tráfico de producción, con casos límite añadidos de forma deliberada.
- **Rúbrica**: criterios específicos y observables («menciona el número de pedido», «expresa el resultado que pidió el cliente») en lugar de vagos («es útil»).
- **Juez**: un modelo con la rúbrica en su prompt que devuelve un veredicto [estructurado](../salida-estructurada/).
- **Conjunto de calibración**: unos cuantos cientos de ejemplos etiquetados por personas, usados para medir lo bien que coincide el juez con ellas.
- **Agregador**: convierte los veredictos individuales en una métrica con incertidumbre: tasa de victorias, tasa de aprobación, intervalo de confianza.

## Estructura

```mermaid
flowchart TD
    E[Evaluation set] --> A[System A output]
    E --> B[System B output]
    A --> J1[Judge: A first, B second]
    B --> J1
    A --> J2[Judge: B first, A second]
    B --> J2
    R[Rubric] --> J1
    R --> J2
    J1 --> C{Verdicts agree?}
    J2 --> C
    C -- yes --> W[Record winner]
    C -- no --> T[Record tie]
    W --> M[Win rate and interval]
    T --> M
    H[Human-labeled calibration set] -.-> K[Agreement check]
    K -.-> J1
```

Para cada entrada del conjunto de evaluación, ambos sistemas producen salidas. El juez las compara dos veces con el orden invertido, lo que cancela el sesgo de posición: si el juez prefiere A las dos veces, gana A; si su preferencia se invierte con el orden, la comparación cuenta como empate. Los veredictos se agregan en una tasa de victorias. Por separado, la coincidencia del juez con las etiquetas humanas en un conjunto de calibración te dice si debes confiar en los números en absoluto.

## Ejemplo

Un juez por pares para resúmenes de tickets, con inversión del orden, veredictos estructurados y una verificación de calibración contra etiquetas humanas usando la [kappa de Cohen](https://en.wikipedia.org/wiki/Cohen%27s_kappa), que mide la coincidencia más allá del azar.

```typescript
interface Ticket {
  id: string;
  text: string;
}

type Choice = "A" | "B" | "tie";

interface JudgeVerdict {
  reasoning: string; // short, produced before the choice
  winner: Choice;
}

// Any client that returns JSON matching the schema; see Structured Output.
type CompleteJson = <T>(args: { system: string; user: string; schema: object }) => Promise<T>;

const RUBRIC = `You are grading summaries of customer support tickets for support agents.
A better summary:
1. States the customer's problem and the outcome they want.
2. Includes order numbers, product names, and dates that appear in the ticket.
3. Contains nothing that is not supported by the ticket.
4. Is short enough to read in ten seconds. Do not prefer a summary just because it is longer.
Think briefly about each criterion, then choose the better summary, or "tie" if neither is clearly better.`;

const verdictSchema = {
  type: "object",
  properties: {
    reasoning: { type: "string" },
    winner: { type: "string", enum: ["A", "B", "tie"] },
  },
  required: ["reasoning", "winner"],
  additionalProperties: false,
};

export class PairwiseJudge {
  constructor(private readonly complete: CompleteJson) {}

  private ask(ticket: Ticket, first: string, second: string): Promise<JudgeVerdict> {
    return this.complete<JudgeVerdict>({
      system: RUBRIC,
      user: `<ticket>\n${ticket.text}\n</ticket>\n<summary_a>\n${first}\n</summary_a>\n<summary_b>\n${second}\n</summary_b>`,
      schema: verdictSchema,
    });
  }

  // Judge twice with positions swapped; only a consistent preference counts.
  async compare(ticket: Ticket, baseline: string, candidate: string): Promise<"baseline" | "candidate" | "tie"> {
    const [forward, reversed] = await Promise.all([
      this.ask(ticket, baseline, candidate),
      this.ask(ticket, candidate, baseline),
    ]);
    if (forward.winner === "A" && reversed.winner === "B") return "baseline";
    if (forward.winner === "B" && reversed.winner === "A") return "candidate";
    return "tie";
  }
}

export async function winRate(
  judge: PairwiseJudge,
  cases: { ticket: Ticket; baseline: string; candidate: string }[],
): Promise<{ candidateWinRate: number; ties: number; n: number }> {
  const results = await Promise.all(cases.map((c) => judge.compare(c.ticket, c.baseline, c.candidate)));
  const wins = results.filter((r) => r === "candidate").length;
  const losses = results.filter((r) => r === "baseline").length;
  const decided = wins + losses;
  return { candidateWinRate: decided ? wins / decided : 0.5, ties: results.length - decided, n: results.length };
}

// Agreement between judge and human labels, corrected for chance.
export function cohensKappa<T extends string>(judge: T[], human: T[]): number {
  if (judge.length !== human.length || judge.length === 0) throw new Error("label arrays must match and be non-empty");
  const n = judge.length;
  const labels = [...new Set([...judge, ...human])];
  const observed = judge.filter((label, i) => label === human[i]).length / n;
  const expected = labels.reduce((sum, label) => {
    const pJudge = judge.filter((x) => x === label).length / n;
    const pHuman = human.filter((x) => x === label).length / n;
    return sum + pJudge * pHuman;
  }, 0);
  return expected === 1 ? 1 : (observed - expected) / (1 - expected);
}

// Usage in a CI job that gates prompt changes.
declare const completeJson: CompleteJson;
declare function loadCalibrationSet(): Promise<{ ticket: Ticket; baseline: string; candidate: string; humanPick: "baseline" | "candidate" | "tie" }[]>;
declare function loadRegressionCases(): Promise<{ ticket: Ticket; baseline: string; candidate: string }[]>;

const judge = new PairwiseJudge(completeJson);

const calibration = await loadCalibrationSet();
const judgePicks = await Promise.all(calibration.map((c) => judge.compare(c.ticket, c.baseline, c.candidate)));
const kappa = cohensKappa(judgePicks, calibration.map((c) => c.humanPick));
if (kappa < 0.6) throw new Error(`Judge agreement with humans too low (kappa ${kappa.toFixed(2)}); fix the rubric first`);

const result = await winRate(judge, await loadRegressionCases());
console.log(`Candidate wins ${(result.candidateWinRate * 100).toFixed(1)}% of decided comparisons (${result.ties} ties, n=${result.n})`);
```

El juez produce un campo de razonamiento corto antes de su elección, una forma ligera de [Prompting de cadena de pensamiento](../prompting-de-cadena-de-pensamiento/) que tiende a mejorar los veredictos y te da algo que leer cuando no estás de acuerdo con él. La rúbrica le dice explícitamente al juez que no premie la longitud. El paso de calibración se niega a informar de una tasa de victorias de un juez que no coincide con tu gente, que es la salvaguarda más importante de todo el patrón. El umbral de 0,6 es una decisión del equipo, no una constante universal.

## Cuándo usarlo

- Iteras sobre prompts, modelos o configuraciones de recuperación y necesitas una señal de regresión en cada cambio.
- Las salidas son texto abierto donde las métricas de coincidencia exacta o de solapamiento no ven lo que importa.
- Quieres monitorizar la calidad de producción muestreando el tráfico en vivo, como parte de la [Evaluación continua del modelo](../evaluación-continua-del-modelo/).
- Necesitas hacer triaje: deja que el juez señale los fallos probables para que los revisores humanos dediquen tiempo solo a esas.
- Estás haciendo [Pruebas A/B](../pruebas-a-b/) y quieres una estimación de calidad fuera de línea antes de exponer a las personas usuarias.

## Cuándo no usarlo

- La tarea tiene una respuesta verificable: código que debe pasar pruebas, campos extraídos con valores conocidos, un resultado matemático. Usa verificaciones deterministas; son más baratas y exactas.
- No validaste al juez contra etiquetas humanas. Un juez sin validar produce números seguros de sí que pueden no significar nada.
- El juicio requiere experiencia o contexto que el juez no tiene, como la corrección médica o las convenciones no escritas de tu empresa. Usa revisión experta, posiblemente con triaje basado en el juez.
- Como compuerta de seguridad en línea en cada solicitud. Usa [Barandillas](../barandillas/), que están hechas para la latencia, y deja los jueces para la evaluación.
- Como autoridad final sobre resultados de alto riesgo. Conserva la revisión de [Humano en el circuito](../humano-en-el-circuito/) donde los errores son costosos.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Evalúa miles de salidas en minutos por un coste modesto | Sesgado hacia la posición, la longitud y su propio estilo a menos que lo controles |
| Gestiona salidas abiertas que las métricas de cadenas no pueden | Necesita datos de calibración etiquetados por personas para ser fiable |
| Repetible: misma rúbrica, mismo juez, ejecuciones comparables | Los puntajes cambian cuando cambian el modelo juez o la rúbrica |
| La rúbrica hace explícitos y revisables los criterios de calidad | Se puede manipular: optimizar con fuerza contra un juez encuentra sus puntos ciegos |
| Las justificaciones te ayudan a depurar los fallos | Débil para juzgar tareas más difíciles de las que el propio juez puede resolver |

La tensión central está entre la escala y la validez. Un juez te permite medir mucho más de lo que pueden las personas, pero lo que mide es su propia aproximación a la calidad. Mantén honesta esa aproximación: fija la versión del modelo juez, versiona la rúbrica, mide la coincidencia con las personas cada vez que cambie cualquiera de las dos y conserva un flujo pequeño y regular de revisión humana incluso después de confiar en el juez. Trata al juez como cualquier otro instrumento de medición que necesita calibración periódica.

## Notas de implementación

- **Prefiere los pares para comparar, la calificación puntual para monitorizar.** Los veredictos por pares son más estables para «¿B es mejor que A?»; el aprobado/reprobado puntual por criterio es más fácil de seguir con el tiempo.
- **Usa escalas binarias o pequeñas.** «¿El resumen incluye el número de pedido? sí/no» es más fiable que «califica la completitud del 1 al 10».
- **Invierte las posiciones y cuenta las invertidas como empates.** Wang y sus colegas (2023) mostraron que simplemente reordenar a los candidatos puede cambiar cuál prefiere un juez.
- **Usa un modelo distinto, preferiblemente más fuerte, como juez.** Juzgarse a sí mismo infla los puntajes. Un panel de modelos más pequeños y diversos puede igualar a un juez grande a menor coste (Verga y sus colegas, 2024).
- **Informa de la incertidumbre.** Una tasa de victorias del 54 % en 80 comparaciones es ruido. Calcula un intervalo de confianza y dimensiona tu conjunto de evaluación en consecuencia.
- **Lee los desacuerdos.** Los casos donde el juez y las personas no coinciden son donde la rúbrica es ambigua. Corrige la rúbrica, no las etiquetas.
- **Mantén los prompts del juez fuera del bucle de entrenamiento.** Si el sistema bajo prueba se ajusta contra el mismo juez, vas a sobreajustarte a él.

## Usos conocidos

- MT-Bench y Chatbot Arena, presentados por Zheng y sus colegas, usan LLM fuertes para calificar conversaciones de varios turnos junto con votos humanos colectivos.
- G-Eval usa un LLM con cadena de pensamiento y rellenado de formularios para calificar la calidad de resúmenes y diálogos.
- Prometheus es un modelo abierto entrenado específicamente para actuar como un evaluador que sigue rúbricas.
- Constitutional AI usa retroalimentación generada por el modelo contra principios escritos durante el entrenamiento, un uso temprano a gran escala del juicio de IA en lugar de etiquetas humanas.
- Los frameworks de evaluación de código abierto, como OpenAI Evals, Ragas y promptfoo, traen evaluadores calificados por modelos.

## Patrones relacionados

- [Evaluador-optimizador](../evaluador-optimizador/): pone un juez dentro de un bucle de generación para que su retroalimentación impulse las revisiones; LLM como juez por sí solo solo mide.
- [Reflexión del agente](../reflexión-del-agente/): un modelo critica su propio trabajo; un juez es por lo general un modelo aparte con una rúbrica fija.
- [Humano en el circuito](../humano-en-el-circuito/): la revisión humana es la verdad que calibra al juez.
- [Barandillas](../barandillas/): aplicación en tiempo de ejecución; los jueces son para la evaluación fuera de línea o por muestreo.
- [Evaluación continua del modelo](../evaluación-continua-del-modelo/): los jueces aportan métricas de calidad para la monitorización continua.
- [Salida estructurada](../salida-estructurada/): hace que los veredictos sean legibles por máquina y se interpreten de forma fiable.
- [Prompting de cadena de pensamiento](../prompting-de-cadena-de-pensamiento/): una justificación breve antes del veredicto tiende a mejorar la precisión del juez.
- [Pruebas A/B](../pruebas-a-b/): los jueces dan una estimación fuera de línea antes de un experimento en línea.

## Referencias y lecturas adicionales

- Lianmin Zheng y otros, «Judging LLM-as-a-Judge with MT-Bench and Chatbot Arena», NeurIPS 2023 Datasets and Benchmarks Track. <https://arxiv.org/abs/2306.05685>
- Yang Liu y otros, «G-Eval: NLG Evaluation using GPT-4 with Better Human Alignment», EMNLP 2023. <https://arxiv.org/abs/2303.16634>
- Seungone Kim y otros, «Prometheus: Inducing Fine-grained Evaluation Capability in Language Models», ICLR 2024. <https://arxiv.org/abs/2310.08491>
- Peiyi Wang y otros, «Large Language Models are not Fair Evaluators», 2023. <https://arxiv.org/abs/2305.17926>
- Pat Verga y otros, «Replacing Judges with Juries: Evaluating LLM Generations with a Panel of Diverse Models», 2024. <https://arxiv.org/abs/2404.18796>
- Yuntao Bai y otros, «Constitutional AI: Harmlessness from AI Feedback», Anthropic, 2022. <https://arxiv.org/abs/2212.08073>
- Hamel Husain, «Using LLM-as-a-Judge For Evaluation: A Complete Guide», 2024. <https://hamel.dev/blog/posts/llm-judge/>
- Wikipedia, «Inter-rater reliability». <https://en.wikipedia.org/wiki/Inter-rater_reliability>
