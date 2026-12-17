---
title: Seccionamiento y votación
slug: seccionamiento-y-votación
category: ai-and-ml
kind: pattern
summary: Ejecuta varias llamadas a un LLM en paralelo, ya sea sobre distintas partes de una tarea (seccionamiento) o sobre la misma tarea varias veces (votación), y combina sus salidas en código.
aliases:
  - Flujo de trabajo de paralelización
  - Abanico de LLM
  - Autoconsistencia (variante de votación)
  - Sectioning and Voting
  - Parallelization Workflow
  - LLM Fan-Out
  - Self-Consistency (voting variant)
tags:
  - llm
  - workflows
  - parallelism
  - ensembles
  - reliability
related:
  - dispersión-recolección
  - bifurcación-unión
  - ensambles
  - orquestador-trabajadores
  - encadenamiento-de-prompts
  - llm-como-juez
  - barandillas
  - solicitudes-de-cobertura
---
# Seccionamiento y votación

## Resumen

El seccionamiento y la votación son dos formas de ejecutar llamadas a modelos de lenguaje en paralelo y agregar los resultados de forma programática. El seccionamiento divide una tarea en subtareas independientes con prompts distintos y las ejecuta al mismo tiempo. La votación ejecuta la misma tarea varias veces, con prompts o muestreo variados, y combina las respuestas por mayoría, umbral o unión. Ambos cambian llamadas extra por menor latencia (seccionamiento) o mayor confianza (votación).

## También conocido como

Flujo de trabajo de paralelización (Parallelization Workflow, el nombre general en «Building effective agents» de Anthropic), abanico de LLM (LLM Fan-Out), orquestación concurrente (Concurrent Orchestration, el término de Microsoft para la versión con varios agentes). La variante de votación está muy relacionada con la decodificación por autoconsistencia (self-consistency).

## Intención

Obtener resultados más rápidos o más fiables de los modelos de lenguaje repartiendo el trabajo en llamadas concurrentes: darle a cada llamada un aspecto concreto del problema, o hacer la misma pregunta de varias formas y confiar más en el consenso que en cualquier respuesta individual.

## Problema

Tu equipo quiere una revisión automatizada de cada pull request antes de que lo vea una persona. El revisor debería detectar problemas de seguridad (inyección, secretos en el código, deserialización insegura), migraciones de base de datos arriesgadas y pruebas que faltan.

Un solo prompt que pida las tres cosas produce resultados irregulares. Gasta la mayoría de sus palabras en detalles de estilo, menciona las migraciones solo cuando son obvias y es inconsistente con la seguridad: ejecútalo dos veces sobre el mismo diff y una ejecución señala una inyección SQL mientras la otra no. Como la revisión se ejecuta en cada push, también necesita terminar en menos de un minuto.

Aquí se ven dos debilidades separadas. La tarea tiene aspectos distintos que compiten por la atención de una sola llamada, y el aspecto más importante, la seguridad, tiene una varianza alta entre ejecuciones. Una sola llamada secuencial no puede corregir ninguna de las dos.

## Contexto y fuerzas

- **Los aspectos independientes compiten por la atención.** Un modelo al que se le pide verificar cinco cosas a la vez verifica cada una con menos cuidado.
- **La salida del modelo varía entre ejecuciones.** Con muestreo, el mismo prompt puede dar veredictos distintos, y una sola ejecución es una extracción de esa distribución.
- **La latencia está acotada.** Las llamadas secuenciales reventarían el presupuesto de tiempo; las llamadas paralelas cuestan los mismos tokens pero terminan juntas.
- **El coste escala con las llamadas.** Cinco secciones con tres votos cada una son quince llamadas por solicitud.
- **Los errores son asimétricos.** No ver una vulnerabilidad es peor que una falsa alarma, así que la regla de agregación debería inclinarse hacia la cautela donde importa.
- **La agregación necesita salidas comparables.** Solo puedes contar votos si las respuestas vuelven en una forma estructurada y comparable.

## Solución

Reparte en abanico y después agrega en código. El abanico es el [modelo de bifurcación-unión](https://en.wikipedia.org/wiki/Fork%E2%80%93join_model) paralelo aplicado a las llamadas al modelo; la agregación es lógica ordinaria y determinista.

El **seccionamiento** divide la tarea en subtareas independientes, cada una con su propio prompt y a menudo su propio contexto. Usos típicos:

- Revisar distintos aspectos del mismo artefacto (seguridad, rendimiento, accesibilidad).
- Ejecutar una verificación de barandilla en paralelo con la respuesta principal, para que el filtrado no añada latencia. Anthropic señala que esto tiende a funcionar mejor que pedirle a una sola llamada que responda y se vigile a sí misma.
- Procesar fragmentos independientes de un documento largo.

La **votación** ejecuta la misma subtarea varias veces y combina las respuestas. La diversidad viene de prompts distintos, modelos distintos o la temperatura de muestreo. Las reglas de agregación incluyen:

- **Mayoría**: gana la respuesta más común, como en la autoconsistencia para problemas de razonamiento.
- **Umbral**: actúa si al menos k de n votos coinciden. Baja k para los errores de omisión de alto coste (señala si cualquier revisor encuentra una vulnerabilidad); sube k para reducir los falsos positivos (bloquea contenido solo si la mayoría de los revisores coincide).
- **Unión**: reúne cada hallazgo distinto, sin duplicados.

Los participantes son:

- **Divisor**: define las secciones o los votantes y construye cada prompt.
- **Trabajadores**: llamadas al modelo independientes y concurrentes con salidas estructuradas.
- **Agregador**: código que fusiona las secciones o cuenta los votos, gestionando los resultados que faltan o fallidos.

Esta es la versión con LLM del patrón de mensajería [Dispersión-recolección](../dispersión-recolección/), y la variante de votación hace eco del clásico [aprendizaje por ensambles](https://en.wikipedia.org/wiki/Ensemble_learning) y de la [programación de N versiones](https://en.wikipedia.org/wiki/N-version_programming). Lo que lo distingue de [Orquestador-trabajadores](../orquestador-trabajadores/) es que la división se fija en código antes de que llegue la solicitud; un orquestador decide las subtareas en tiempo de ejecución. Difiere del [Encadenamiento de prompts](../encadenamiento-de-prompts/) en que las secciones no dependen unas de otras, así que pueden ejecutarse a la vez.

## Estructura

```mermaid
flowchart LR
    PR[Pull request diff] --> S{Splitter}
    S --> Sec[Security section]
    S --> Mig[Migration section]
    S --> Tst[Test coverage section]
    Sec --> V1[Voter A]
    Sec --> V2[Voter B]
    Sec --> V3[Voter C]
    V1 --> T{Threshold: any flag}
    V2 --> T
    V3 --> T
    T --> Agg[Aggregator]
    Mig --> Agg
    Tst --> Agg
    Agg --> Rev[Review comment]
```

El divisor arranca tres secciones de forma concurrente. La sección de seguridad es en sí una votación: tres revisores redactados de forma distinta examinan el mismo diff, y una sola señal basta para sacar a la luz un hallazgo. Las secciones de migraciones y de pruebas se ejecutan una vez cada una. El agregador espera a todas (con un tiempo de espera), fusiona los hallazgos y publica una sola revisión.

## Ejemplo

Los helpers de abajo son genéricos: `runSections` ejecuta subtareas con nombre de forma concurrente y tolera los fallos, y `vote` ejecuta una tarea de varias formas y aplica un umbral. El código de revisión usa ambos.

```typescript
interface ModelClient {
  complete(req: { system: string; prompt: string; temperature?: number; json?: boolean; signal?: AbortSignal }): Promise<string>;
}

interface Finding { file: string; line: number | null; severity: "low" | "medium" | "high"; message: string }

type SectionResult<T> = { name: string; ok: true; value: T } | { name: string; ok: false; error: string };

async function runSections<T>(
  sections: Record<string, (signal: AbortSignal) => Promise<T>>,
  timeoutMs: number,
): Promise<SectionResult<T>[]> {
  const signal = AbortSignal.timeout(timeoutMs);
  const entries = Object.entries(sections);
  const settled = await Promise.allSettled(entries.map(([, run]) => run(signal)));
  return settled.map((s, i) => {
    const name = entries[i][0];
    return s.status === "fulfilled"
      ? { name, ok: true, value: s.value }
      : { name, ok: false, error: s.reason instanceof Error ? s.reason.message : String(s.reason) };
  });
}

async function vote(
  voters: ((signal: AbortSignal) => Promise<Finding[]>)[],
  minAgreeing: number,
  signal: AbortSignal,
): Promise<Finding[]> {
  const ballots = (await Promise.allSettled(voters.map((v) => v(signal))))
    .filter((b): b is PromiseFulfilledResult<Finding[]> => b.status === "fulfilled")
    .map((b) => b.value);
  if (ballots.length === 0) throw new Error("all voters failed");

  // Two findings are the same issue if they point at the same file and line.
  const tally = new Map<string, { finding: Finding; votes: number }>();
  for (const ballot of ballots) {
    const seen = new Set<string>();
    for (const f of ballot) {
      const key = `${f.file}:${f.line ?? "*"}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const entry = tally.get(key) ?? { finding: f, votes: 0 };
      entry.votes++;
      if (f.severity === "high") entry.finding = f; // keep the most severe wording
      tally.set(key, entry);
    }
  }
  return [...tally.values()].filter((e) => e.votes >= minAgreeing).map((e) => e.finding);
}

function parseFindings(raw: string): Finding[] {
  const data = JSON.parse(raw) as { findings?: Finding[] };
  return Array.isArray(data.findings) ? data.findings : [];
}

const OUTPUT_RULE = 'Reply with JSON {"findings": [{"file", "line", "severity", "message"}]}. Return an empty list if you find nothing.';

const SECURITY_PROMPTS = [
  "You are an application security engineer. Look for injection, authentication flaws, and secrets in code.",
  "You are a penetration tester. Describe how an attacker could abuse any change in this diff.",
  "Check this diff against the OWASP Top 10. Report only concrete, line-level problems.",
];

export async function reviewPullRequest(model: ModelClient, diff: string) {
  const ask = (system: string, temperature: number) => async (signal: AbortSignal) =>
    parseFindings(await model.complete({ system: `${system}\n${OUTPUT_RULE}`, prompt: diff, temperature, json: true, signal }));

  const results = await runSections<Finding[]>(
    {
      security: (signal) => vote(SECURITY_PROMPTS.map((p) => ask(p, 0.7)), 1, signal), // any single flag counts
      migrations: ask("Review database migrations for locking, data loss, and missing rollbacks.", 0),
      tests: ask("Identify changed behavior that has no corresponding test change.", 0),
    },
    45_000,
  );

  const findings = results.flatMap((r) => (r.ok ? r.value.map((f) => ({ section: r.name, ...f })) : []));
  const failed = results.filter((r) => !r.ok).map((r) => r.name);
  return { findings, failed };
}
```

Uso en un trabajo de CI. Una sección fallida se notifica, nunca se trata en silencio como «sin hallazgos».

```typescript
declare const model: ModelClient;
declare function getDiff(prNumber: number): Promise<string>;
declare function postReviewComment(prNumber: number, body: string): Promise<void>;

const pr = 1842;
const { findings, failed } = await reviewPullRequest(model, await getDiff(pr));

const lines = findings.map((f) => `- **${f.severity}** (${f.section}) ${f.file}${f.line ? ":" + f.line : ""}: ${f.message}`);
if (failed.length > 0) lines.push(`_Sections that did not complete: ${failed.join(", ")}. Review those areas manually._`);
await postReviewComment(pr, lines.length > 0 ? lines.join("\n") : "Automated review found no issues.");
```

El umbral de seguridad es 1 de 3 porque una vulnerabilidad que se escapa cuesta mucho más que una falsa alarma que una persona descarta en segundos. Para una acción automatizada, como bloquear una fusión, lo subirías a 2.

## Cuándo usarlo

- Una tarea tiene aspectos independientes que merecen cada uno la atención completa de un modelo (seguridad, accesibilidad, tono, exactitud de los hechos).
- Necesitas una verificación de barandilla o de moderación y no te puedes permitir añadir su latencia de forma secuencial.
- Las respuestas de una sola ejecución varían y una respuesta equivocada es cara, así que el consenso entre varios intentos vale las llamadas extra.
- Las entradas se dividen de forma natural en fragmentos que se pueden procesar de forma independiente (páginas de un contrato, archivos de un diff).
- Quieres un mando ajustable de precisión y exhaustividad: el umbral de votación.

## Cuándo no usarlo

- Las subtareas dependen de la salida de las otras. Usa [Encadenamiento de prompts](../encadenamiento-de-prompts/).
- La división correcta depende de la entrada y no se puede escribir de antemano. Usa [Orquestador-trabajadores](../orquestador-trabajadores/).
- El modelo se equivoca de forma consistente y no al azar. Los votos del mismo modelo sesgado coinciden en el mismo error; corrige el prompt, los datos o el modelo.
- La respuesta es texto abierto sin una forma significativa de comparar o contar las versiones. Considera un [LLM como juez](../llm-como-juez/) para elegir entre los candidatos.
- El presupuesto o los límites de tasa no pueden absorber un múltiplo de tu volumen actual de llamadas.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| El seccionamiento recorta el tiempo real comparado con las llamadas secuenciales | El coste en tokens crece con el número de secciones y votantes |
| Los prompts centrados mejoran la precisión en cada aspecto | Las secciones pierden el contexto entre aspectos (un hallazgo que abarca seguridad y rendimiento) |
| La votación reduce la varianza y da una señal de confianza | Los errores correlacionados sobreviven a la votación sin cambios |
| El umbral da un mando explícito de precisión y exhaustividad | La agregación necesita salidas estructuradas y comparables y lógica para quitar duplicados |
| Los fallos parciales degradan de forma elegante | Las ráfagas de llamadas concurrentes chocan con los límites de tasa |

La tensión central está entre la diversidad y la independencia por un lado y el coste y la correlación por el otro. La votación solo ayuda cuando los votantes se equivocan de forma distinta; tres prompts idénticos con temperatura cero son un voto pagado tres veces. Compra la diversidad de forma deliberada (distintos enfoques, distintos modelos, distintas porciones del contexto) y mide si el ensamble de verdad le gana al mejor votante individual en tu conjunto de evaluación. Si no, estás pagando por la ilusión del consenso.

## Notas de implementación

- **Acota la concurrencia.** Usa un semáforo o el patrón [Mamparo](../mamparo/) para que una ráfaga de revisiones no exceda los límites de tasa del proveedor.
- **Pon un límite de tiempo al abanico.** Dale a todo el abanico un [Tiempo de espera](../tiempo-de-espera/) y decide qué significa una sección faltante. Nunca trates «no terminó» como «no encontró nada».
- **Estructura las salidas.** Los votos necesitan respuestas comparables: etiquetas, puntajes o hallazgos con claves estables. El texto libre necesita un paso de normalización antes de contar.
- **Quita los duplicados con cuidado.** Dos revisores pueden describir el mismo bug de forma distinta. Usa la ubicación como clave o un umbral de similitud de embeddings.
- **Ejecuta las barandillas al lado, no dentro.** Una llamada de filtrado separada en paralelo con la respuesta principal es más fácil de evaluar y más difícil de convencer de abandonar su trabajo; ver [Barandillas](../barandillas/).
- **Distínguelo de la cobertura.** Las [Solicitudes de cobertura](../solicitudes-de-cobertura/) también envían llamadas duplicadas, pero toman la primera respuesta para recortar la latencia de cola. La votación espera a todas para mejorar la calidad.
- **Evalúa el agregado.** Haz un seguimiento de las tasas de acuerdo. Un acuerdo unánime persistente sugiere que puedes quitar votantes; una división persistente sugiere un prompt ambiguo.

## Usos conocidos

- «Building effective agents» de Anthropic describe el seccionamiento para barandillas y para evaluaciones automatizadas que prueban distintos aspectos del desempeño del modelo, y la votación para la revisión de vulnerabilidades en el código y la detección de contenido inapropiado con umbrales.
- La decodificación por autoconsistencia (Wang et al., 2022) muestrea varias respuestas de cadena de pensamiento y toma la mayoría, lo que mejora la precisión en benchmarks de razonamiento aritmético y de sentido común.
- Mixture-of-Agents (Wang et al., 2024) ejecuta varios modelos en paralelo y hace que otro modelo agregue sus respuestas.
- La guía de orquestación de agentes de Microsoft documenta la orquestación concurrente, y frameworks como LangGraph y el Vercel AI SDK documentan flujos de trabajo paralelos con LLM.

## Patrones relacionados

- [Dispersión-recolección](../dispersión-recolección/): el patrón de mensajería que este aplica a las llamadas al modelo.
- [Bifurcación-unión](../bifurcación-unión/): la estructura de concurrencia subyacente.
- [Ensambles](../ensambles/): la técnica clásica de aprendizaje automático de combinar varios modelos entrenados, que la votación refleja a nivel de prompt.
- [Orquestador-trabajadores](../orquestador-trabajadores/): trabajadores paralelos cuyas subtareas las elige un modelo en tiempo de ejecución.
- [Encadenamiento de prompts](../encadenamiento-de-prompts/): la contraparte secuencial para pasos dependientes.
- [LLM como juez](../llm-como-juez/): un agregador alternativo que elige o califica candidatos en lugar de contar votos.
- [Barandillas](../barandillas/): un uso común del seccionamiento, filtrando en paralelo con la llamada principal.
- [Solicitudes de cobertura](../solicitudes-de-cobertura/): llamadas duplicadas por latencia en lugar de por calidad.

## Referencias y lecturas adicionales

- Erik Schluntz y Barry Zhang, «Building effective agents», Anthropic Engineering, diciembre de 2024. <https://www.anthropic.com/engineering/building-effective-agents>
- Anthropic, repositorio claude-cookbooks en GitHub, directorio «patterns/agents», que incluye un ejemplo de paralelización. <https://github.com/anthropics/claude-cookbooks/tree/main/patterns/agents>
- Xuezhi Wang et al., «Self-Consistency Improves Chain of Thought Reasoning in Language Models», ICLR 2023. <https://arxiv.org/abs/2203.11171>
- Junlin Wang et al., «Mixture-of-Agents Enhances Large Language Model Capabilities», 2024. <https://arxiv.org/abs/2406.04692>
- Yilun Du et al., «Improving Factuality and Reasoning in Language Models through Multiagent Debate», 2023. <https://arxiv.org/abs/2305.14325>
- Microsoft, «AI agent orchestration patterns», Azure Architecture Center. Trata la orquestación concurrente. <https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/ai-agent-design-patterns>
- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns*, Addison-Wesley, 2003. Ver «Scatter-Gather». <https://www.enterpriseintegrationpatterns.com/patterns/messaging/BroadcastAggregate.html>
- Wikipedia, «Ensemble learning». <https://en.wikipedia.org/wiki/Ensemble_learning>
