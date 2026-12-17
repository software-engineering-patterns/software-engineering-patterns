---
title: Encuesta de experiencia de desarrollo
slug: encuesta-de-experiencia-de-desarrollo
category: organizational
kind: pattern
summary: Pregunta a los ingenieros, con regularidad y de forma confidencial, cómo sus herramientas, procesos y entorno ayudan o estorban su trabajo, y usa las respuestas junto con los datos de los sistemas para elegir y verificar las mejoras.
aliases:
  - Encuesta DevEx
  - Encuesta de satisfacción de desarrolladores
  - Encuesta de satisfacción de ingeniería
  - Developer Experience Survey
  - DevEx survey
  - Developer satisfaction survey
  - Engineering satisfaction survey
tags:
  - developer-productivity
  - measurement
  - feedback
  - platform-engineering
related:
  - dogfooding
  - equipo-de-plataforma
  - camino-dorado
  - retrospectiva
  - ritmo-sostenible
  - equipo-habilitador
  - comunidad-de-práctica
  - objetivo-de-nivel-de-servicio
---
# Encuesta de experiencia de desarrollo

## Resumen

Una encuesta de experiencia de desarrollo pregunta a los ingenieros, con un calendario regular y un conjunto estable de preguntas, cómo se siente su trabajo: lo rápidos que son sus bucles de retroalimentación, cuánta fricción añaden sus herramientas, con qué frecuencia tienen tiempo sin interrupciones y lo satisfechos que están. Los resultados se agregan por equipo y por área, se comparan con el tiempo y se leen junto con datos de los sistemas, como los tiempos de construcción. El punto es decidir qué arreglar después y comprobar si la última corrección funcionó.

## También conocido como

Encuesta DevEx (DevEx survey), encuesta de satisfacción de desarrolladores (developer satisfaction survey), encuesta de satisfacción de ingeniería (engineering satisfaction survey). Algunas empresas le ponen a la suya un nombre de marca interno; el formato es el mismo.

## Intención

Medir las partes de la [productividad de desarrollo](https://en.wikipedia.org/wiki/Developer_productivity) de las que solo los desarrolladores pueden informar (fricción, interrupciones, confianza, satisfacción) para que la inversión en herramientas y procesos vaya a donde quita más dolor, y para que puedas saber si lo hizo.

## Problema

Imagina una organización de ingeniería de 400 personas con un [Equipo de plataforma](../equipo-de-plataforma/) responsable de la CI (integración continua), los entornos de desarrollo local y las herramientas de despliegue. La dirección le hace al equipo de plataforma una pregunta justa: «¿Dónde deberíamos invertir el próximo trimestre, y cómo vamos a saber que ayudó?»

El equipo de plataforma tiene paneles. La mediana de duración de la CI es de once minutos. La frecuencia de despliegue es sana. Los pull requests se fusionan en alrededor de un día. Según estos números, las cosas parecen ir bien, y el equipo tiene la tentación de dedicar el trimestre a una migración que le parece interesante.

Pero los números no ven de qué se quejan de verdad los ingenieros en las conversaciones de pasillo: el entorno local tarda medio día en configurarse y se rompe después de cada actualización de dependencias; las pruebas de punta a punta inestables obligan a volver a ejecutar, así que el tiempo de CI *vivido* se acerca más a cuarenta minutos; la documentación de los servicios internos está dispersa; y los equipos móviles esperan dos días la revisión de código de un solo revisor sobrecargado. Parte de esto es invisible para la telemetría porque ocurre en portátiles o en la cabeza de las personas. Parte es visible pero se ahoga en las medias. Y las voces más fuertes del pasillo no son una muestra representativa: son quienes por casualidad se sientan cerca del equipo de plataforma.

Necesitas una forma de escuchar a todos, de manera consistente, en una forma que puedas comparar entre equipos y con el tiempo, sin convertirla en una evaluación de desempeño.

## Contexto y fuerzas

- **Las métricas de actividad son fáciles de recopilar y fáciles de malinterpretar.** Los commits, los pull requests y las líneas de código dicen poco sobre si la gente puede hacer buen trabajo, e invitan a hacer trampa, como predice la [ley de Goodhart](https://en.wikipedia.org/wiki/Goodhart%27s_law).
- **Cierta fricción solo es visible para quien la siente.** La carga cognitiva, las interrupciones y la documentación confusa no dejan rastro en los logs de los sistemas.
- **La percepción y los datos de los sistemas no coinciden, y ambos informan.** Una construcción rápida en la que los ingenieros no confían sigue siendo un problema.
- **Las respuestas honestas necesitan seguridad.** La gente no va a denunciar a un mal responsable o una imposición odiada si teme ser identificada.
- **La fatiga de encuestas es real.** Las encuestas largas o frecuentes obtienen tasas de respuesta bajas y respuestas descuidadas.
- **Preguntar crea una obligación.** Una encuesta cuyos resultados desaparecen le enseña a la gente que responder no sirve, y la siguiente tasa de respuesta lo muestra.

## Solución

Haz una encuesta corta, recurrente y confidencial con un núcleo estable de preguntas, analízala por equipo y por área del flujo de trabajo de desarrollo, y cierra el bucle públicamente actuando sobre lo que revela.

El marco SPACE (Satisfaction and well-being, Performance, Activity, Communication and collaboration, Efficiency and flow; es decir, satisfacción y bienestar, desempeño, actividad, comunicación y colaboración, eficiencia y flujo) de Forsgren y sus colegas argumenta que la productividad no se puede recoger con una sola métrica y que debería medirse en varias dimensiones, mezclando datos de percepción de las personas con datos de los sistemas de las herramientas. El marco DevEx posterior de Noda, Storey, Forsgren y Greiler acota el enfoque de la encuesta a tres dimensiones que los desarrolladores viven directamente: **bucles de retroalimentación** (lo rápido que sabes si algo funciona), **carga cognitiva** (cuánto debes tener en la cabeza para sacar las cosas) y **estado de flujo** (con qué frecuencia puedes trabajar sin interrupciones).

Los participantes son:

- **Responsable de la encuesta**: por lo general un equipo de plataforma, de productividad de desarrollo o un [Equipo habilitador](../equipo-habilitador/), con un patrocinador en la dirección de ingeniería.
- **Instrumento**: de 15 a 30 preguntas, la mayoría en una [escala de Likert](https://en.wikipedia.org/wiki/Likert_scale), cada una asociada a una dimensión y a un área del flujo de trabajo (construcción, pruebas, revisión, despliegue, documentación, guardia), más una o dos preguntas de texto abierto. Las preguntas del núcleo se quedan fijas para que las tendencias tengan sentido.
- **Personas que responden**: todos los ingenieros, invitados con una cadencia predecible, por lo general trimestral o dos veces al año.
- **Capa de confidencialidad**: recopila la pertenencia a un equipo para agregar, pero nunca informa de grupos por debajo de un tamaño mínimo, una idea relacionada con el [k-anonimato](https://en.wikipedia.org/wiki/K-anonymity).
- **Análisis**: puntajes de favorabilidad por pregunta, por equipo y por área, comparados con la ronda anterior y unidos con métricas de los sistemas (duración de la CI, tasa de pruebas inestables, latencia de revisión).
- **Bucle de acción**: resultados publicados, un número pequeño de mejoras comprometidas y un seguimiento en la siguiente ronda para comprobar si los puntajes se movieron.

La encuesta es un diagnóstico, no un marcador. Te dice dónde mirar, y el trabajo de seguimiento (entrevistas, telemetría, [Dogfooding](../dogfooding/) de las herramientas en cuestión) te dice qué cambiar.

## Estructura

```mermaid
flowchart LR
    Design["Stable question set\nmapped to dimensions and areas"] --> Run["Run survey\n(quarterly, confidential)"]
    Run --> Agg["Aggregate by team and area\n(suppress small groups)"]
    Telemetry["System data:\nCI time, flaky tests, review latency"] --> Agg
    Agg --> Pick["Pick top 2 or 3 friction points"]
    Pick --> Act["Improve tooling or process"]
    Act --> Share["Publish results and commitments"]
    Share --> Run
```

El bucle empieza con un instrumento estable para que cada ronda sea comparable con la anterior. Las respuestas se agregan a un nivel donde nadie puede ser identificado, y después se unen con la telemetría de las mismas áreas. El responsable elige un número pequeño de puntos de fricción para trabajar, lo dice públicamente y comprueba en la siguiente ronda si esos puntajes mejoraron. El bucle es el patrón; una encuesta de una sola vez es solo un sondeo.

## Ejemplo

El TypeScript de abajo modela una ronda de encuesta: preguntas asociadas a dimensiones DevEx y áreas del flujo de trabajo, respuestas confidenciales, agregación por equipo con supresión de grupos pequeños, comparación de ronda contra ronda y una lista ordenada de puntos de fricción que une la favorabilidad de la encuesta con la telemetría.

```typescript
type Dimension = "feedback-loops" | "cognitive-load" | "flow-state" | "satisfaction";
type Area = "local-dev" | "ci" | "code-review" | "deploy" | "docs" | "on-call";
type Likert = 1 | 2 | 3 | 4 | 5;

interface Question {
  id: string;
  text: string;
  dimension: Dimension;
  area: Area;
}

interface Response {
  respondentTeam: string; // no individual identifier is stored
  answers: Record<string, Likert | undefined>; // undefined means skipped
}

interface AreaTelemetry {
  area: Area;
  metric: string;
  value: number;
  unit: string;
}

interface Score {
  favorable: number; // share of 4s and 5s, 0..1
  responses: number;
}

const MIN_GROUP_SIZE = 5;

function score(values: readonly Likert[]): Score {
  const favorable = values.filter((v) => v >= 4).length;
  return { favorable: values.length ? favorable / values.length : 0, responses: values.length };
}

export class SurveyRound {
  constructor(
    public readonly id: string,
    private readonly questions: readonly Question[],
    private readonly responses: readonly Response[],
  ) {}

  private answersFor(questionId: string, team?: string): Likert[] {
    return this.responses
      .filter((r) => team === undefined || r.respondentTeam === team)
      .map((r) => r.answers[questionId])
      .filter((a): a is Likert => a !== undefined);
  }

  byQuestion(): Map<string, Score> {
    return new Map(this.questions.map((q) => [q.id, score(this.answersFor(q.id))]));
  }

  // Teams below the minimum size are reported as suppressed, never as numbers.
  byTeam(questionId: string): Map<string, Score | "suppressed"> {
    const teams = new Set(this.responses.map((r) => r.respondentTeam));
    const result = new Map<string, Score | "suppressed">();
    for (const team of teams) {
      const values = this.answersFor(questionId, team);
      result.set(team, values.length < MIN_GROUP_SIZE ? "suppressed" : score(values));
    }
    return result;
  }

  frictionRanking(previous: SurveyRound | undefined, telemetry: readonly AreaTelemetry[]) {
    const now = this.byQuestion();
    const before = previous?.byQuestion();
    return this.questions
      .map((q) => {
        const current = now.get(q.id)!;
        const prior = before?.get(q.id);
        return {
          question: q.text,
          area: q.area,
          dimension: q.dimension,
          favorable: Math.round(current.favorable * 100),
          change: prior ? Math.round((current.favorable - prior.favorable) * 100) : undefined,
          telemetry: telemetry.filter((t) => t.area === q.area).map((t) => `${t.metric}: ${t.value} ${t.unit}`),
        };
      })
      .sort((a, b) => a.favorable - b.favorable);
  }
}
```

Aquí está el equipo de plataforma leyendo los resultados del cuarto trimestre junto a los del tercero, después de dedicar el trimestre a las pruebas inestables.

```typescript
const questions: Question[] = [
  { id: "ci-trust", text: "I trust CI results without rerunning them", dimension: "feedback-loops", area: "ci" },
  { id: "local-setup", text: "I can get a working local environment quickly", dimension: "feedback-loops", area: "local-dev" },
  { id: "docs-find", text: "I can find documentation for services I depend on", dimension: "cognitive-load", area: "docs" },
  { id: "focus", text: "I regularly get two or more hours of uninterrupted focus time", dimension: "flow-state", area: "on-call" },
];

declare function loadResponses(roundId: string): Promise<Response[]>;
declare function loadTelemetry(): Promise<AreaTelemetry[]>;

const [q3Responses, q4Responses, telemetry] = await Promise.all([
  loadResponses("2026-Q3"),
  loadResponses("2026-Q4"),
  loadTelemetry(), // for example: { area: "ci", metric: "flaky rerun rate", value: 4, unit: "%" }
]);

const q3 = new SurveyRound("2026-Q3", questions, q3Responses);
const q4 = new SurveyRound("2026-Q4", questions, q4Responses);

for (const item of q4.frictionRanking(q3, telemetry)) {
  const delta = item.change === undefined ? "new" : `${item.change >= 0 ? "+" : ""}${item.change} pts`;
  console.log(`${item.favorable}% favorable (${delta}) ${item.question} [${item.telemetry.join("; ")}]`);
}

for (const [team, s] of q4.byTeam("focus")) {
  console.log(team, s === "suppressed" ? "too few responses to report" : `${Math.round(s.favorable * 100)}%`);
}
```

Tres decisiones de diseño importan más que el código. Las respuestas traen un equipo, no una persona, y los equipos pequeños se suprimen, así que el responsable de un equipo de tres personas no puede deducir quién respondió qué. Cada pregunta está atada a un área para que los puntajes de la encuesta queden junto a la telemetría de la misma parte del flujo de trabajo, que es donde aparecen los desacuerdos interesantes. Y la ordenación informa del cambio desde la última ronda, porque el trabajo de la encuesta es decirte si el trabajo en las pruebas inestables de verdad movió «Confío en los resultados de la CI», no producir una sola calificación.

## Cuándo usarlo

- Tienes, o estás a punto de financiar, un esfuerzo de plataforma, herramientas o productividad de desarrollo y necesitas elegir y justificar sus prioridades.
- Las métricas de los sistemas parecen sanas pero los ingenieros informan de fricción, o sospechas que lo harían si se les preguntara.
- La organización es lo bastante grande (decenas de ingenieros o más) para que las conversaciones de pasillo ya no lleguen a todos.
- Quieres comprobar si una mejora, como un nuevo [Camino dorado](../camino-dorado/) o una construcción más rápida, de verdad cambió cómo se siente el trabajo.
- Quieres una alerta temprana de problemas con el [Ritmo sostenible](../ritmo-sostenible/), como interrupciones en aumento o satisfacción a la baja.

## Cuándo no usarlo

- En un equipo lo bastante pequeño para que una [Retrospectiva](../retrospectiva/) o una conversación directa cubra a todos; una encuesta formal añade sobrecarga y no puede mantener confidenciales las respuestas.
- Cuando nadie tiene la capacidad ni la autoridad para actuar sobre los resultados. Hacer una encuesta que vas a ignorar daña la confianza más que no preguntar.
- Como medida de desempeño individual, o para clasificar a los equipos unos contra otros. La gente va a responder de forma estratégica, y los datos van a dejar de ser honestos.
- Como reemplazo de las métricas de los sistemas. Los objetivos de fiabilidad y latencia van en un [Objetivo de nivel de servicio](../objetivo-de-nivel-de-servicio/); la encuesta complementa la telemetría, no la reemplaza.
- Cuando necesitas una respuesta rápida a una pregunta específica. Entrevista a un puñado de ingenieros u observa a alguien usando la herramienta.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Recoge fricción que la telemetría no puede ver | Los datos autorreportados están sujetos al [sesgo de respuesta](https://en.wikipedia.org/wiki/Response_bias) y al estado de ánimo |
| Llega a cada ingeniero, no solo a los que más hablan | Cuesta tiempo de todos y arriesga la fatiga de encuestas |
| Da una tendencia comparable con el tiempo | Las tendencias necesitan un instrumento estable, lo que limita cambiar preguntas |
| Ayuda a priorizar y justificar la inversión en herramientas | Fácil de usar mal como marcador de equipos o responsables |
| Señala que a la dirección le importa cómo se siente el trabajo | Los resultados sin acción erosionan la confianza y las tasas de respuesta futuras |

La tensión central está entre la medición y la confianza. Cuanto más se usan los resultados para juzgar (a los equipos, a los responsables, al propio equipo de plataforma), menos honestas son las respuestas. Cuanto más se protegen (agregación, supresión, sin clasificaciones), menos granulares son los datos. Resuélvela a favor de la confianza: informa al nivel donde ocurre la acción (un área del flujo de trabajo, un grupo de equipos), nunca a nivel individual, y gasta la credibilidad de la encuesta en mejoras visibles en lugar de en comparaciones.

## Notas de implementación

- **Mantenla corta.** De diez a quince minutos como mucho. Cada pregunta que añades baja la tasa de finalización y la calidad de las respuestas.
- **Congela un conjunto núcleo de preguntas.** Rota algunas preguntas opcionales por ronda para los temas del momento, pero mantén estable el núcleo al menos un año.
- **Pregunta por la experiencia, no por opiniones sobre personas.** «Puedo encontrar documentación de los servicios de los que dependo» es accionable; «el equipo de plataforma ayuda» invita a la política.
- **Publica los resultados en unas cuantas semanas**, con las dos o tres cosas en las que vas a trabajar y un responsable para cada una.
- **Combina los puntajes con telemetría y entrevistas.** Cuando la encuesta dice que la CI no es fiable y el panel dice que la CI está bien, la brecha es el hallazgo.
- **Vigila la tasa de respuesta.** Una tasa a la baja es un resultado en sí mismo, que por lo general significa que la gente ya no cree que las respuestas lleven a un cambio.
- **Ten en cuenta el [efecto Hawthorne](https://en.wikipedia.org/wiki/Hawthorne_effect) y la estacionalidad.** Los puntajes bajan después de las reorganizaciones y en los periodos de presión; compara lo comparable.
- **Usa las comunidades para profundizar.** Una [Comunidad de práctica](../comunidad-de-práctica/) de pruebas o de frontend es un buen lugar para explorar por qué un puntaje es bajo.

## Usos conocidos

- Google ha descrito cómo realiza una encuesta recurrente de satisfacción de ingeniería y la combina con métricas basadas en logs en su columna «Developer Productivity for Humans» en *IEEE Software*.
- El programa DORA (DevOps Research and Assessment) ha realizado grandes encuestas anuales desde 2014, publicadas como los informes State of DevOps, y la investigación detrás de *Accelerate* se basa en encuestas.
- Los marcos SPACE y DevEx los desarrollaron investigadores de Microsoft, GitHub y la Universidad de Victoria, entre otros, y ambos recomiendan los datos de encuestas como una entrada central.
- Muchas empresas que operan plataformas internas para desarrolladores publican encuestas trimestrales de desarrollo como la entrada principal de los roadmaps de la plataforma.

## Patrones relacionados

- [Dogfooding](../dogfooding/): quienes construyen sienten la experiencia de primera mano; la encuesta la escucha de todos los demás.
- [Equipo de plataforma](../equipo-de-plataforma/): el responsable y consumidor más común de los resultados de la encuesta.
- [Camino dorado](../camino-dorado/): una respuesta frecuente a los hallazgos de la encuesta, y su adopción debería notarse en la siguiente ronda.
- [Retrospectiva](../retrospectiva/): retroalimentación conversacional a nivel de equipo; la encuesta es la contraparte cuantitativa a nivel de organización.
- [Ritmo sostenible](../ritmo-sostenible/): los puntajes de flujo y satisfacción son alertas tempranas cuando el ritmo se hace insostenible.
- [Equipo habilitador](../equipo-habilitador/): un buen vehículo para actuar sobre hallazgos que necesitan acompañamiento más que herramientas.
- [Comunidad de práctica](../comunidad-de-práctica/): un lugar para investigar y corregir puntajes bajos en un oficio específico.
- [Objetivo de nivel de servicio](../objetivo-de-nivel-de-servicio/): objetivos a nivel de sistema que complementan los datos de percepción de la encuesta.

## Referencias y lecturas adicionales

- Nicole Forsgren, Margaret-Anne Storey, Chandra Maddila, Thomas Zimmermann, Brian Houck y Jenna Butler, «The SPACE of Developer Productivity: There's more to it than you think», *ACM Queue*, vol. 19, núm. 1, 2021. <https://doi.org/10.1145/3454122.3454124>
- Abi Noda, Margaret-Anne Storey, Nicole Forsgren y Michaela Greiler, «DevEx: What Actually Drives Productivity», *ACM Queue*, 2023. <https://doi.org/10.1145/3595878>
- Michaela Greiler, Margaret-Anne Storey y Abi Noda, «An Actionable Framework for Understanding and Improving Developer Experience», *IEEE Transactions on Software Engineering*, 2022.
- Nicole Forsgren, Jez Humble y Gene Kim, *Accelerate: The Science of Lean Software and DevOps*, IT Revolution, 2018. <https://itrevolution.com/product/accelerate/>
- DORA, programa de investigación y informes State of DevOps. <https://dora.dev/research/>
- Ciera Jaspan y Collin Green, columna «Developer Productivity for Humans», *IEEE Software*, de 2022 en adelante.
- Tim Cochran, «Maximizing Developer Effectiveness», martinfowler.com, 2021. <https://martinfowler.com/articles/developer-effectiveness.html>
- Robert M. Groves, Floyd J. Fowler Jr., Mick P. Couper, James M. Lepkowski, Eleanor Singer y Roger Tourangeau, *Survey Methodology*, 2.ª edición, Wiley, 2009.
- Wikipedia, «Developer experience». <https://en.wikipedia.org/wiki/Developer_experience>
