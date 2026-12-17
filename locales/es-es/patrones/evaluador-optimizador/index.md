---
title: Evaluador-optimizador
slug: evaluador-optimizador
category: ai-and-ml
kind: pattern
summary: Una llamada a un LLM produce un candidato, otra lo evalúa contra criterios explícitos y da retroalimentación, y el bucle se repite hasta que el candidato aprueba o se agota un presupuesto.
aliases:
  - Generador-crítico
  - Generar-criticar-refinar
  - Bucle crítico
  - Evaluator-Optimizer
  - Generator-Critic
  - Generate-Critique-Refine
  - Critic Loop
tags:
  - llm
  - workflows
  - evaluation
  - iterative-refinement
  - quality
related:
  - reflexión-del-agente
  - llm-como-juez
  - encadenamiento-de-prompts
  - barandillas
  - orquestador-trabajadores
  - humano-en-el-circuito
  - reintento
  - salida-estructurada
---
# Evaluador-optimizador

## Resumen

El patrón evaluador-optimizador reúne dos papeles en un bucle. Un generador (el optimizador) produce una respuesta candidata; un evaluador la verifica contra criterios explícitos y devuelve un veredicto con retroalimentación específica; el generador la revisa usando esa retroalimentación. El bucle se detiene cuando el evaluador aprueba o se alcanza un presupuesto de iteraciones. Funciona cuando puedes decir qué aspecto tiene lo «bueno» más fácilmente de lo que puedes producirlo de un solo intento.

## También conocido como

Generador-crítico (Generator-Critic), generar-criticar-refinar (Generate-Critique-Refine), bucle crítico (Critic Loop). Cuando el mismo modelo critica su propia salida sin un papel de evaluador separado, la técnica por lo general se llama autorrefinamiento o [Reflexión del agente](../reflexión-del-agente/).

## Intención

Elevar la calidad de la salida en tareas con criterios claros y verificables convirtiendo la generación de un solo intento en un bucle de revisión corto guiado por retroalimentación, de forma muy parecida a como un escritor mejora un borrador después de las notas de un editor.

## Problema

Tu producto se entrega en once idiomas. En cada entrega, unos cuantos cientos de cadenas nuevas de la interfaz y notas de la versión necesitan traducción al alemán. Una sola llamada al modelo da traducciones decentes, pero la líder de localización sigue encontrando las mismas clases de problemas: el «du» informal que se cuela donde el producto usa el «Sie» formal, términos del glosario traducidos de forma inconsistente («workspace» como «Arbeitsbereich» en una cadena y «Workspace» en otra), marcadores de posición como `{count}` omitidos o alterados, y etiquetas de botones que se desbordan porque el alemán es largo.

Pedir todo esto en un prompt ayuda un poco. El modelo sigue sin ver algunas reglas en algunas cadenas, y nadie sabe en cuáles hasta que un revisor lee cada línea. La líder nota que cuando señala un problema específico («esto usa du; nuestro estilo es Sie»), el modelo lo corrige de forma fiable al siguiente intento. El modelo puede reparar lo que no logra hacer bien de forma consistente la primera vez.

## Contexto y fuerzas

- **Los criterios son explícitos.** Las guías de estilo, los glosarios, los límites de longitud y las reglas de marcadores de posición se pueden escribir y verificar.
- **La retroalimentación ayuda de forma medible.** El modelo mejora cuando se le dice específicamente qué está mal, que es la condición que hace que valga la pena un bucle.
- **Algunas verificaciones son deterministas, otras necesitan criterio.** Conservar los marcadores de posición es una expresión regular; un tono natural no lo es.
- **Cada ronda cuesta.** Cada iteración añade dos llamadas al modelo y latencia.
- **Los evaluadores se pueden equivocar.** Un evaluador indulgente aprueba salidas malas; uno severo nunca aprueba nada, y uno sesgado premia las cualidades equivocadas.
- **Los bucles pueden oscilar.** Corregir un problema puede reintroducir otro, así que los candidatos posteriores no siempre son mejores.

## Solución

Separa los papeles y dale al evaluador una rúbrica.

Los participantes son:

- **Generador (optimizador)**: una llamada a un LLM que produce un candidato a partir de la tarea y, en las rondas posteriores, a partir del candidato anterior y la retroalimentación del evaluador.
- **Evaluador**: una llamada a un LLM (y, donde se pueda, código determinista) que califica al candidato contra criterios con nombre y devuelve un veredicto de aprobado o reprobado más retroalimentación accionable. Usar un LLM como evaluador es la técnica de [LLM como juez](../llm-como-juez/) aplicada dentro de un bucle.
- **Rúbrica**: los criterios explícitos, idealmente con ejemplos de aprobado y reprobado. Es el artefacto más importante del patrón.
- **Controlador del bucle**: código que ejecuta las rondas, hace cumplir el presupuesto de iteraciones, sigue al mejor candidato hasta el momento y decide qué devolver cuando se agota el presupuesto.

Pon primero las verificaciones deterministas baratas. Si falta el marcador de posición, no hay razón para gastar una llamada al modelo juzgando el tono; la verificación en código produce retroalimentación precisa gratis. Usa el evaluador LLM para los criterios que necesitan criterio.

En qué se distingue de sus vecinos:

- De la [Reflexión del agente](../reflexión-del-agente/): la reflexión por lo general significa un modelo que critica su propio trabajo, a menudo en el mismo contexto. El evaluador-optimizador le da al evaluador un prompt distinto, una rúbrica y a veces un modelo distinto, lo que reduce la tendencia a aprobar la propia salida.
- De las [Barandillas](../barandillas/): las barandillas bloquean o filtran la salida que viola una política. El evaluador devuelve retroalimentación pensada para mejorar el siguiente candidato.
- Del [Reintento](../reintento/): un reintento repite la misma solicitud después de un fallo transitorio. Aquí cada ronda trae información nueva.
- De una compuerta de [Encadenamiento de prompts](../encadenamiento-de-prompts/): una compuerta es por lo general una verificación en código; un evaluador puede juzgar cualidades que el código no puede medir.

El bucle es una forma de [ascenso de colinas](https://en.wikipedia.org/wiki/Hill_climbing) guiada por retroalimentación en lenguaje, y comparte su debilidad: mejora de forma local y se puede estancar o divagar. Las rondas acotadas y el seguimiento del mejor hasta el momento no son extras opcionales.

## Estructura

```mermaid
flowchart LR
    T[Task + rubric] --> G[Generator]
    G --> C[Candidate]
    C --> D{Deterministic checks}
    D -- fail --> FB[Feedback]
    D -- pass --> E{LLM evaluator}
    E -- fail --> FB
    FB --> G
    E -- pass --> Out[Accepted output]
    FB -. budget exhausted .-> Best[Best candidate + issues for human review]
```

El generador produce un candidato. Las verificaciones en código se ejecutan primero; si pasan, el evaluador LLM califica al candidato contra la rúbrica. Cualquier fallo se convierte en retroalimentación específica para la siguiente ronda de generación. El controlador recuerda al candidato con el puntaje más alto, y cuando se agota el presupuesto devuelve ese candidato junto con los problemas sin resolver, para que una persona pueda terminar el trabajo.

## Ejemplo

El bucle de abajo traduce cadenas de la interfaz al alemán. El código verifica los marcadores de posición y la longitud; el modelo evalúa la formalidad, el uso del glosario y la exactitud.

```typescript
interface ModelClient {
  complete(req: { model: string; system: string; prompt: string; json?: boolean; temperature?: number }): Promise<string>;
}

interface UiString { key: string; source: string; maxLength: number }
interface Verdict { pass: boolean; score: number; issues: string[] }
interface Outcome { key: string; text: string; accepted: boolean; rounds: number; issues: string[] }

const GLOSSARY: Record<string, string> = { workspace: "Arbeitsbereich", invoice: "Rechnung", "sign in": "anmelden" };

const RUBRIC = [
  "1. Formal address: use Sie, never du.",
  "2. Glossary terms must use exactly the given German term.",
  "3. Meaning must match the source; no additions or omissions.",
  "4. Natural, idiomatic German for a software interface.",
].join("\n");

function checkMechanics(s: UiString, text: string): string[] {
  const issues: string[] = [];
  const placeholders = s.source.match(/\{\w+\}/g) ?? [];
  for (const p of placeholders) if (!text.includes(p)) issues.push(`Placeholder ${p} must appear unchanged.`);
  if (text.length > s.maxLength) issues.push(`Text is ${text.length} characters; limit is ${s.maxLength}. Shorten it.`);
  return issues;
}

export class TranslationLoop {
  constructor(private readonly model: ModelClient, private readonly maxRounds = 3) {}

  private async generate(s: UiString, previous?: { text: string; issues: string[] }): Promise<string> {
    const glossary = Object.entries(GLOSSARY).map(([en, de]) => `${en} = ${de}`).join("; ");
    const prompt = previous
      ? `Source: ${s.source}\nYour previous translation: ${previous.text}\nFix these issues:\n- ${previous.issues.join("\n- ")}`
      : `Source: ${s.source}`;
    const raw = await this.model.complete({
      model: "writer",
      system: `Translate English UI text to German. Rules:\n${RUBRIC}\nGlossary: ${glossary}\nMax ${s.maxLength} characters. Reply with the translation only.`,
      prompt,
      temperature: 0.3,
    });
    return raw.trim();
  }

  private async evaluate(s: UiString, text: string): Promise<Verdict> {
    const mechanical = checkMechanics(s, text);
    if (mechanical.length > 0) return { pass: false, score: 0, issues: mechanical };

    const raw = await this.model.complete({
      model: "reviewer",
      system: [
        "You review German UI translations against this rubric:",
        RUBRIC,
        `Glossary: ${JSON.stringify(GLOSSARY)}`,
        "Be strict but specific. Each issue must say what to change.",
        'Reply as JSON {"score": 0-10, "issues": string[]}. An empty issues list means it passes.',
      ].join("\n"),
      prompt: `Source: ${s.source}\nTranslation: ${text}`,
      json: true,
      temperature: 0,
    });
    try {
      const v = JSON.parse(raw) as { score?: number; issues?: string[] };
      const issues = Array.isArray(v.issues) ? v.issues : ["Evaluator returned no issue list."];
      const score = typeof v.score === "number" ? v.score : 0;
      return { pass: issues.length === 0 && score >= 8, score, issues };
    } catch {
      return { pass: false, score: 0, issues: ["Evaluator output was not valid JSON."] };
    }
  }

  async translate(s: UiString): Promise<Outcome> {
    let best = { text: "", score: -1, issues: [] as string[] };
    let previous: { text: string; issues: string[] } | undefined;

    for (let round = 1; round <= this.maxRounds; round++) {
      const text = await this.generate(s, previous);
      const verdict = await this.evaluate(s, text);
      if (verdict.score > best.score) best = { text, score: verdict.score, issues: verdict.issues };
      if (verdict.pass) return { key: s.key, text, accepted: true, rounds: round, issues: [] };
      previous = { text, issues: verdict.issues };
    }
    return { key: s.key, text: best.text, accepted: false, rounds: this.maxRounds, issues: best.issues };
  }
}
```

Ejecutándolo sobre un lote, con las cadenas no aceptadas enviadas a un traductor humano junto con las notas del evaluador:

```typescript
declare const model: ModelClient;
declare function saveTranslation(key: string, locale: string, text: string): Promise<void>;
declare function queueForTranslator(outcome: Outcome): Promise<void>;

const strings: UiString[] = [
  { key: "billing.invoice_ready", source: "Your invoice for {month} is ready to download.", maxLength: 70 },
  { key: "workspace.invite", source: "Invite people to your workspace", maxLength: 40 },
  { key: "auth.signin_prompt", source: "Sign in to continue", maxLength: 30 },
];

const loop = new TranslationLoop(model, 3);
for (const s of strings) {
  const outcome = await loop.translate(s);
  if (outcome.accepted) await saveTranslation(outcome.key, "de-DE", outcome.text);
  else await queueForTranslator(outcome);
  console.info(`${outcome.key}: ${outcome.accepted ? "accepted" : "needs review"} after ${outcome.rounds} round(s)`);
}
```

Dos decisiones del código importan más. El evaluador se ejecuta con temperatura cero y un prompt distinto (y aquí un nombre de modelo distinto) del generador, lo que hace sus veredictos más consistentes y menos complacientes consigo mismos. Y el bucle devuelve el mejor candidato, no el último, porque no está garantizado que la ronda tres le gane a la ronda dos.

## Cuándo usarlo

- Tienes criterios de evaluación claros (una guía de estilo, una rúbrica, pruebas, un glosario) que un modelo o el código pueden aplicar.
- La retroalimentación humana sobre un borrador mejora de forma demostrable el resultado, y un modelo puede dar una retroalimentación parecida.
- La calidad del primer intento está cerca pero no es fiable, y el coste de unas cuantas llamadas extra es pequeño comparado con el coste de los errores.
- Algunos criterios se pueden verificar de forma determinista (marcadores de posición, longitud, compila, las pruebas pasan), lo que le da al bucle retroalimentación precisa y barata.
- Dominios típicos: traducción con matices, redacción con una guía de estilo estricta, código que debe pasar pruebas y tareas de búsqueda donde el evaluador decide si se necesita buscar más.

## Cuándo no usarlo

- No puedes articular qué significa «mejor». Un evaluador vago produce retroalimentación vaga y una deriva aleatoria.
- El evaluador no es mejor juzgando de lo que el generador es produciendo; vas a aprobar los mismos errores que habrías cometido.
- Una verificación determinista sola basta. Usa una compuerta de [Encadenamiento de prompts](../encadenamiento-de-prompts/) con reintentos; no necesitas un modelo para juzgar una expresión regular.
- La latencia es crítica y el primer borrador por lo general es lo bastante bueno.
- La salida va directo a una acción irreversible. Un evaluador reduce los errores; no reemplaza la aprobación de [Humano en el circuito](../humano-en-el-circuito/) para decisiones de alto riesgo.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Detecta y corrige errores que una sola pasada no ve | Cada ronda añade dos llamadas de coste y latencia |
| La retroalimentación es específica, así que las revisiones convergen rápido cuando los criterios son claros | El sesgo y la indulgencia del evaluador ponen un techo a la calidad alcanzable |
| Los problemas sin resolver vienen con una explicación para los revisores humanos | Los bucles pueden oscilar o estancarse sin mejorar |
| Mezcla verificaciones en código baratas con el criterio del modelo | Diseñar la rúbrica y calibrar el evaluador requiere un esfuerzo real |
| Los puntajes del evaluador sirven además como telemetría de calidad | El generador puede aprender a satisfacer al evaluador en lugar de a la persona usuaria |

La tensión central está entre la severidad del evaluador y la convergencia del bucle. Un evaluador severo eleva la calidad pero aprueba menos, gastando más rondas y enviando más elementos a personas; uno indulgente converge rápido y deja pasar errores. Calíbralo como lo harías con cualquier clasificador: reúne ejemplos etiquetados por personas, mide con qué frecuencia el evaluador coincide con las personas y ajusta la rúbrica y el umbral hasta que el desacuerdo sea aceptable. La investigación sobre los jueces LLM muestra sesgos medibles, como favorecer las respuestas más largas o el propio estilo del juez, así que verifícalos de forma explícita en lugar de suponer que el evaluador es neutral.

## Notas de implementación

- **La rúbrica primero.** Escribe los criterios como enunciados numerados y comprobables, compártelos con ambos papeles e incluye ejemplos de aprobado y reprobado.
- **Las verificaciones en código antes que las del modelo.** Compila, ejecuta las pruebas, valida los esquemas y cuenta caracteres antes de pagar por criterio.
- **Haz accionable la retroalimentación.** Pídele al evaluador problemas redactados como cambios («usa Sie en lugar de du»), no solo puntajes.
- **Quédate con el mejor, no con el último.** Haz un seguimiento de los puntajes por ronda y devuelve el candidato con el puntaje más alto cuando se agote el presupuesto.
- **Acota todo.** Pon tope a las rondas (de dos a cuatro es lo típico) y al total de tokens. Detente antes si el puntaje deja de mejorar.
- **Separa al evaluador.** Un prompt distinto, temperatura cero y, si se puede, un modelo distinto, para que no apruebe simplemente su propio estilo. Comparte la rúbrica con el generador, pero mantén el umbral de aprobación del evaluador en el código.
- **Usa veredictos estructurados.** La [Salida estructurada](../salida-estructurada/) mantiene interpretables los veredictos y hace auditables los puntajes.
- **Evalúa al evaluador.** Toma muestras periódicas de las salidas aceptadas y rechazadas para revisión humana, y sigue el acuerdo con el tiempo.

## Usos conocidos

- «Building effective agents» de Anthropic da como ejemplos de flujos de trabajo evaluador-optimizador la traducción literaria y las tareas de búsqueda complejas, donde un evaluador decide si se justifican más búsquedas.
- Self-Refine (Madaan et al., 2023) mostró que iterar generar, retroalimentar y refinar con el mismo modelo mejoraba los resultados en tareas como respuestas de diálogo y optimización de código.
- Reflexion (Shinn et al., 2023) hace que los agentes guarden retroalimentación verbal de los intentos fallidos y la usen en el siguiente intento, lo que mejora los resultados en benchmarks de programación y toma de decisiones.
- Las herramientas de generación de código comúnmente dan vueltas sobre los errores de compilación y las pruebas que fallan, un evaluador determinista que impulsa el mismo bucle.

## Patrones relacionados

- [Reflexión del agente](../reflexión-del-agente/): la variante de autocrítica, donde el generador evalúa su propia salida.
- [LLM como juez](../llm-como-juez/): la técnica de evaluación que este patrón ejecuta dentro de un bucle; también trata los sesgos de los evaluadores.
- [Encadenamiento de prompts](../encadenamiento-de-prompts/): usa compuertas en código entre pasos fijos; el evaluador-optimizador reemplaza o extiende una compuerta con el criterio de un modelo.
- [Barandillas](../barandillas/): bloquean las violaciones de política en lugar de mejorar la salida.
- [Orquestador-trabajadores](../orquestador-trabajadores/): a menudo envuelve su paso de síntesis en un bucle de evaluador.
- [Humano en el circuito](../humano-en-el-circuito/): el camino de escalado cuando el bucle no logra converger.
- [Reintento](../reintento/): repite una solicitud idéntica; el evaluador-optimizador repite con retroalimentación nueva.
- [Salida estructurada](../salida-estructurada/): mantiene legibles por máquina los veredictos.

## Referencias y lecturas adicionales

- Erik Schluntz y Barry Zhang, «Building effective agents», Anthropic Engineering, diciembre de 2024. <https://www.anthropic.com/engineering/building-effective-agents>
- Anthropic, repositorio claude-cookbooks en GitHub, directorio «patterns/agents», que incluye un ejemplo de evaluador-optimizador. <https://github.com/anthropics/claude-cookbooks/tree/main/patterns/agents>
- Aman Madaan et al., «Self-Refine: Iterative Refinement with Self-Feedback», NeurIPS 2023. <https://arxiv.org/abs/2303.17651>
- Noah Shinn et al., «Reflexion: Language Agents with Verbal Reinforcement Learning», NeurIPS 2023. <https://arxiv.org/abs/2303.11366>
- Lianmin Zheng et al., «Judging LLM-as-a-Judge with MT-Bench and Chatbot Arena», NeurIPS 2023 Datasets and Benchmarks. Documenta los sesgos de posición, de verbosidad y de autopromoción en los jueces LLM. <https://arxiv.org/abs/2306.05685>
- Yilun Du et al., «Improving Factuality and Reasoning in Language Models through Multiagent Debate», 2023. <https://arxiv.org/abs/2305.14325>
- Chip Huyen, *AI Engineering: Building Applications with Foundation Models*, O'Reilly Media, 2025. Trata la evaluación con IA como juez.
- Wikipedia, «Hill climbing». <https://en.wikipedia.org/wiki/Hill_climbing>
