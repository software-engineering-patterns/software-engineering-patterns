---
title: Reflexión del agente
slug: reflexión-del-agente
category: ai-and-ml
kind: pattern
summary: Haz que un modelo de lenguaje critique su propio intento, usando retroalimentación de pruebas o verificaciones cuando sea posible, y usa esa crítica en un intento revisado.
aliases:
  - Autorreflexión
  - Autocrítica
  - Autorrefinamiento
  - Reflection
  - Self-Reflection
  - Self-Critique
  - Self-Refine
  - Reflexion
tags:
  - llm
  - agents
  - self-correction
  - evaluation
related:
  - evaluador-optimizador
  - llm-como-juez
  - agente-autónomo
  - react
  - memoria-del-agente
  - prompting-de-cadena-de-pensamiento
  - reflexión
---
# Reflexión del agente

## Resumen

En el patrón de Reflexión, un [modelo de lenguaje grande](https://en.wikipedia.org/wiki/Large_language_model) (LLM) produce un intento, después examina ese intento y escribe una crítica de qué está mal y cómo corregirlo, y después produce un intento revisado informado por la crítica. El bucle se repite hasta que el trabajo aprueba o se alcanza un límite. La reflexión funciona mejor cuando la crítica está anclada en retroalimentación real, como pruebas que fallan, errores de un validador o la salida de una herramienta, en lugar de en la opinión que el modelo tiene de sí mismo.

## También conocido como

Autorreflexión (self-reflection), autocrítica (self-critique), autorrefinamiento (Self-Refine), Reflexion. Esta página trata de agentes de modelos de lenguaje. No tiene relación con la [Reflexión](../reflexión/) en el sentido arquitectónico (un programa que inspecciona y modifica su propia estructura en tiempo de ejecución), que comparte el nombre.

## Intención

Mejorar la calidad de la salida del modelo en tareas con errores verificables convirtiendo cada intento fallido en lecciones explícitas y escritas que el siguiente intento puede usar, sin reentrenar el modelo.

## Problema

El equipo de asignación de personal de un hospital usa un modelo para redactar los turnos semanales de enfermería a partir de una lista de restricciones: personal mínimo por turno, nadie trabaja más de cinco turnos, al menos 11 horas de descanso entre turnos, una enfermera jefa en cada turno nocturno y los días libres solicitados. Al primer intento el modelo produce un cuadrante que parece correcto y viola tres reglas: una enfermera está programada para un turno nocturno seguido de un turno de mañana (nueve horas de descanso), el martes por la noche no tiene enfermera jefa, y alguien que pidió el sábado libre lo está trabajando.

Volver a pedirlo desde cero rara vez ayuda: el nuevo cuadrante corrige algunos problemas e introduce otros, porque nada le dice al modelo qué salió mal la vez anterior. Preguntarle al modelo «¿estás seguro?» ayuda todavía menos: a menudo se disculpa y cambia asignaciones correctas, o declara válido el cuadrante roto. Lo que funciona es lo que hace una programadora humana: verificar el borrador contra las reglas, nombrar las violaciones específicas, pensar por qué ocurrieron («rellené los turnos nocturnos al final, cuando las enfermeras jefas ya estaban usadas») y rehacer el borrador con esa lección en mente.

## Contexto y fuerzas

- **Los primeros borradores a menudo están cerca pero mal.** Los modelos con frecuencia hacen bien la mayor parte de una tarea con restricciones y mal unos cuantos detalles.
- **La calidad de la retroalimentación varía enormemente.** Una prueba que falla o un verificador de restricciones es preciso; la opinión de un modelo sobre su propio trabajo es evidencia débil.
- **Los modelos pueden corregir los errores de los que se les habla.** Dado un error concreto, un modelo por lo general lo corrige.
- **Los modelos son malos para encontrar sus propios errores sin ayuda.** La investigación de Huang y sus colegas encontró que la autocorrección intrínseca en tareas de razonamiento, sin retroalimentación externa, a menudo no ayuda y a veces empeora las cosas.
- **Cada iteración cuesta una llamada al modelo** y añade latencia.
- **Las lecciones se pueden transferir.** Una lección aprendida en una tarea («programa primero las noches») a menudo aplica a la siguiente.

## Solución

Envuelve la generación en un bucle de intentar, evaluar, reflexionar y revisar:

1. **Intenta.** El modelo actor produce una solución.
2. **Evalúa.** Verifica el intento con la mejor señal disponible: validadores deterministas, pruebas unitarias, un compilador, resultados de herramientas o, cuando no existe nada mejor, un prompt crítico o un [LLM como juez](../llm-como-juez/).
3. **Reflexiona.** Dale al modelo el intento y la evaluación, y pídele que escriba un diagnóstico corto: qué salió mal, por qué y qué hacer distinto. La reflexión es texto, no una solución nueva.
4. **Revisa.** Ejecuta de nuevo al actor con la tarea, el intento anterior y las reflexiones hasta el momento.
5. **Detente** cuando la evaluación apruebe, cuando la evaluación deje de mejorar o después de un número fijo de rondas.

Los participantes son:

- **Actor**: el modelo que produce los intentos.
- **Evaluador**: cualquier cosa que juzgue un intento. Idealmente externo y determinista.
- **Reflector**: el modelo (a menudo el mismo, con otro prompt) que convierte los resultados de la evaluación en lecciones.
- **Memoria de reflexiones**: las lecciones acumuladas, conservadas durante el resto del episodio y opcionalmente persistidas para tareas futuras ([Memoria del agente](../memoria-del-agente/)).
- **Controlador**: el bucle, la regla de parada y el límite de iteraciones.

Dos artículos influyentes definen el espacio. Self-Refine (Madaan y sus colegas) usa el mismo modelo para generar, darse retroalimentación y refinar, dentro de una sola tarea. Reflexion (Shinn y sus colegas) hace que un agente escriba reflexiones verbales después de los intentos fallidos, usando señales como los resultados de las pruebas, y las guarda en una memoria episódica para que los intentos posteriores mejoren: una especie de [aprendizaje por refuerzo](https://en.wikipedia.org/wiki/Reinforcement_learning) llevado a cabo en lenguaje natural en lugar de actualizaciones de pesos.

¿En qué se distingue de [Evaluador-optimizador](../evaluador-optimizador/)? Evaluador-optimizador es un flujo de trabajo con dos papeles distintos (un modelo genera, otro evalúa y devuelve retroalimentación) y se centra en el bucle de retroalimentación entre ellos. La reflexión se centra en que el agente escribe su propio diagnóstico y lleva esas lecciones hacia adelante. En la práctica se mezclan, y muchos sistemas usan ambos: un evaluador externo aporta los hechos, y el agente reflexiona sobre ellos.

## Estructura

```mermaid
flowchart TD
    Task[Task] --> Act[Actor: produce attempt]
    Mem[(Reflection memory)] --> Act
    Act --> Eval[Evaluator: tests, validators, critic]
    Eval -->|passes| Done[Return attempt]
    Eval -->|fails| Refl[Reflector: diagnose and write lesson]
    Refl --> Mem
    Refl --> Limit{Rounds left?}
    Limit -->|yes| Act
    Limit -->|no| Best[Return best attempt with remaining issues]
```

El evaluador decide; el reflector explica; el actor mejora. Las lecciones fluyen a la memoria, así que el siguiente intento ve cada diagnóstico anterior, no solo la última lista de errores. El bucle se queda con el mejor intento visto hasta el momento, porque no está garantizado que una revisión sea mejor.

## Ejemplo

El generador de cuadrantes usa un validador determinista como evaluador, que es la forma más fuerte del patrón. Las lecciones que ayudaron se guardan para las semanas futuras.

```typescript
interface Nurse { id: string; name: string; isChargeNurse: boolean; daysOff: string[] }
interface ShiftDef { id: string; date: string; kind: "early" | "late" | "night"; start: string; end: string; minStaff: number }
interface Assignment { shiftId: string; nurseIds: string[] }
type Roster = Assignment[];

interface Violation { rule: string; detail: string }

interface Llm {
  json<T>(system: string, user: string): Promise<T>;
  text(system: string, user: string): Promise<string>;
}

interface LessonStore {
  recent(topic: string, limit: number): Promise<string[]>;
  save(topic: string, lesson: string): Promise<void>;
}

const HOUR = 3_600_000;

export function validateRoster(roster: Roster, nurses: Nurse[], shifts: ShiftDef[]): Violation[] {
  const violations: Violation[] = [];
  const byId = new Map(shifts.map((s) => [s.id, s]));
  const perNurse = new Map<string, ShiftDef[]>();

  for (const shift of shifts) {
    const assigned = roster.find((a) => a.shiftId === shift.id)?.nurseIds ?? [];
    if (assigned.length < shift.minStaff) {
      violations.push({ rule: "min-staff", detail: `${shift.id} has ${assigned.length}, needs ${shift.minStaff}` });
    }
    if (shift.kind === "night" && !assigned.some((id) => nurses.find((n) => n.id === id)?.isChargeNurse)) {
      violations.push({ rule: "charge-nurse", detail: `${shift.id} has no charge nurse` });
    }
    for (const id of assigned) {
      const nurse = nurses.find((n) => n.id === id);
      if (!nurse) violations.push({ rule: "unknown-nurse", detail: `${id} on ${shift.id}` });
      else if (nurse.daysOff.includes(shift.date)) violations.push({ rule: "day-off", detail: `${nurse.name} requested ${shift.date} off` });
      perNurse.set(id, [...(perNurse.get(id) ?? []), shift]);
    }
  }

  for (const [id, worked] of perNurse) {
    if (worked.length > 5) violations.push({ rule: "max-shifts", detail: `${id} works ${worked.length} shifts` });
    const ordered = [...worked].sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
    for (let i = 1; i < ordered.length; i++) {
      const rest = (Date.parse(ordered[i].start) - Date.parse(ordered[i - 1].end)) / HOUR;
      if (rest < 11) violations.push({ rule: "rest", detail: `${id}: ${rest}h between ${ordered[i - 1].id} and ${ordered[i].id}` });
    }
  }
  // Every assignment must reference a real shift.
  for (const a of roster) if (!byId.has(a.shiftId)) violations.push({ rule: "unknown-shift", detail: a.shiftId });
  return violations;
}

export async function draftRoster(
  llm: Llm,
  lessons: LessonStore,
  nurses: Nurse[],
  shifts: ShiftDef[],
  maxRounds = 4,
): Promise<{ roster: Roster; violations: Violation[]; rounds: number }> {
  const task = `Nurses:\n${JSON.stringify(nurses)}\nShifts:\n${JSON.stringify(shifts)}`;
  const pastLessons = await lessons.recent("roster", 5);
  const reflections: string[] = [];
  let best: { roster: Roster; violations: Violation[] } | undefined;
  let previous: { roster: Roster; violations: Violation[] } | undefined;

  for (let round = 1; round <= maxRounds; round++) {
    const roster = await llm.json<Roster>(
      "Produce a weekly nurse roster as JSON: [{shiftId, nurseIds}]. Rules: minimum staff per shift, " +
        "max 5 shifts per nurse, at least 11 hours rest between shifts, a charge nurse on every night shift, " +
        "respect requested days off.\n" +
        (pastLessons.length ? `Lessons from earlier weeks:\n- ${pastLessons.join("\n- ")}\n` : "") +
        (reflections.length ? `Your reflections on failed attempts this week:\n- ${reflections.join("\n- ")}` : ""),
      previous ? `${task}\nPrevious attempt:\n${JSON.stringify(previous.roster)}` : task,
    );

    const violations = validateRoster(roster, nurses, shifts);
    if (!best || violations.length < best.violations.length) best = { roster, violations };
    if (violations.length === 0) {
      // Keep the lesson that unlocked success for future weeks.
      if (reflections.length > 0) await lessons.save("roster", reflections[reflections.length - 1]);
      return { roster, violations, rounds: round };
    }

    const reflection = await llm.text(
      "You review a failed roster. In at most three sentences, explain the root cause of these violations " +
        "and give a concrete strategy for the next attempt. Do not write a roster.",
      `Violations:\n${violations.map((v) => `${v.rule}: ${v.detail}`).join("\n")}\n` +
        `Earlier reflections:\n${reflections.join("\n") || "none"}`,
    );
    reflections.push(reflection);
    previous = { roster, violations };
  }
  // Out of rounds: return the best attempt and its remaining problems for a human scheduler.
  return { ...best!, rounds: maxRounds };
}
```

Usándolo:

```typescript
declare const llm: Llm;
declare const lessonStore: LessonStore;
declare function loadWeek(ward: string, weekStart: string): Promise<{ nurses: Nurse[]; shifts: ShiftDef[] }>;

const { nurses, shifts } = await loadWeek("ward-4b", "2026-12-14");
const result = await draftRoster(llm, lessonStore, nurses, shifts);

if (result.violations.length === 0) {
  console.log(`Valid roster after ${result.rounds} round(s).`);
} else {
  console.warn(`Best draft still has ${result.violations.length} issue(s); sending to the scheduler for review.`);
  result.violations.forEach((v) => console.warn(` - ${v.rule}: ${v.detail}`));
}
```

Una ejecución típica: la ronda uno viola las reglas de descanso y de enfermera jefa; la reflexión dice «asigné los turnos nocturnos al final, después de poner a las enfermeras jefas en turnos de día; asigna primero las enfermeras jefas a las noches, después rellena los días, verificando los huecos de descanso»; la ronda dos aprueba, y esa frase se guarda para que el primer borrador de la semana siguiente empiece más listo. El validador, no el modelo, decide qué significa «aprobar».

## Cuándo usarlo

- Los errores los puede detectar algo más fiable que el modelo: pruebas, compiladores, validadores de esquemas, verificadores de restricciones o errores de herramientas.
- Los primeros intentos por lo general están cerca, y los errores son del tipo que un modelo puede corregir una vez nombrados.
- Las tareas parecidas se repiten, así que las lecciones escritas hoy se pueden reutilizar mañana.
- La calidad importa más que la latencia, y unas cuantas llamadas extra al modelo son asumibles.
- Estás ejecutando un [Agente autónomo](../agente-autónomo/) en tareas largas y quieres que aprenda de los intentos fallidos dentro de un episodio.

## Cuándo no usarlo

- No tienes ninguna señal de evaluación excepto el propio juicio del modelo, y la tarea es intensiva en razonamiento. Ahí la autocorrección intrínseca a menudo no ayuda; invierte el esfuerzo en un mejor prompt, un modelo más fuerte o un verificador real.
- Un algoritmo determinista puede producir directamente un resultado correcto. Para un problema de programación de horarios difícil a escala, un solucionador de restricciones le gana a un modelo en un bucle.
- La latencia es estrecha, como en los turnos de chat interactivo o el autocompletado.
- La salida es subjetiva y «mejor» no está definido. Los bucles de reflexión pueden derivar, puliendo el estilo mientras cambian el significado.
- Un solo intento por lo general es correcto. Valídalo, y reflexiona solo cuando la validación falle.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Corrige muchos errores sin ajuste fino ni revisión humana | Cada ronda multiplica el coste y la latencia |
| Las reflexiones escritas explican qué salió mal | Sin retroalimentación externa, el modelo puede «corregir» trabajo correcto o aprobar trabajo roto |
| Las lecciones pueden persistir y mejorar las tareas futuras | Las lecciones guardadas pueden estar mal y confundir las ejecuciones posteriores |
| Funciona con cualquier modelo y cualquier tarea verificable | Las revisiones pueden retroceder; debes hacer un seguimiento del mejor intento |
| Se combina de forma natural con las pruebas y los validadores que ya tienes | Más difícil de acotar y de probar que una sola llamada |

La tensión central está entre el valor de una segunda mirada y la calidad de los ojos que miran. Cuando el evaluador es externo y preciso, la reflexión es casi una ganancia gratis: el modelo aprende exactamente qué está mal y por lo general lo corrige. Cuando el evaluador es el mismo modelo calificándose a sí mismo, el bucle puede amplificar los puntos ciegos del modelo y quemar tokens en reescrituras seguras de sí mismas. Pon el evaluador más fuerte disponible en el bucle, y usa la autocrítica del modelo sobre todo para convertir la retroalimentación precisa en un plan útil.

## Notas de implementación

- **Prefiere evaluadores externos.** Primero pruebas, validadores, verificadores de tipos y resultados de herramientas; en segundo lugar un modelo juez aparte; al final la autocrítica.
- **Separa el reflexionar del reescribir.** Pide un diagnóstico y una estrategia cortos, y después un intento nuevo. Pedir ambos a la vez produce críticas superficiales.
- **Quédate con el mejor intento.** Compara cada revisión con el mejor hasta el momento usando el puntaje del evaluador, y devuelve el mejor, no el último.
- **Detente ante el estancamiento.** Si el puntaje no mejora en una ronda, las rondas siguientes rara vez ayudan.
- **Pon tope a las rondas.** Tres o cuatro es lo típico. La mayor parte de la ganancia por lo general llega en la primera revisión.
- **Cura las lecciones persistentes.** Guarda solo las lecciones que precedieron a un éxito, haz que las antiguas expiren y revísalas de vez en cuando. Una mala lección en la memoria es un bug que se entrega con cada ejecución futura.
- **Registra las reflexiones.** Son el relato más legible de cómo el sistema cree que falló, y una fuente rica de mejoras para los prompts.
- **Mide la mejora.** Compara la tasa de éxito y el coste con y sin reflexión en un conjunto fijo de tareas. Si la mejora es pequeña, probablemente el evaluador es demasiado débil.

## Usos conocidos

- Reflexion informó de grandes ganancias en benchmarks de programación al reflexionar sobre las pruebas unitarias fallidas a lo largo de los intentos.
- Self-Refine mostró mejoras en tareas como respuestas de diálogo, optimización de código y razonamiento matemático usando autorretroalimentación.
- CRITIC ancla la autocorrección en la retroalimentación de herramientas (motores de búsqueda, intérpretes de código) en lugar de en el propio juicio del modelo.
- Los agentes de programación comúnmente ejecutan el bucle de generar, ejecutar pruebas, leer los fallos y revisar, que es reflexión con una suite de pruebas como evaluador.
- Constitutional AI usa la autocrítica y la revisión del modelo contra principios escritos para producir datos de entrenamiento.

## Patrones relacionados

- [Evaluador-optimizador](../evaluador-optimizador/): un flujo de trabajo de dos papeles donde un evaluador aparte impulsa las revisiones; la reflexión enfatiza el propio diagnóstico y la memoria del agente.
- [LLM como juez](../llm-como-juez/): una forma de construir el evaluador cuando no existe una verificación determinista.
- [Agente autónomo](../agente-autónomo/): la reflexión a menudo se ejecuta dentro de un agente entre intentos.
- [ReAct](../react/): razona antes de cada acción; la reflexión razona después de un intento completo.
- [Memoria del agente](../memoria-del-agente/): donde viven las lecciones persistentes.
- [Prompting de cadena de pensamiento](../prompting-de-cadena-de-pensamiento/): razonar antes de responder, en contraste con criticar después.
- [Reflexión](../reflexión/) (arquitectura): el patrón sin relación sobre programas que inspeccionan su propia estructura.

## Referencias y lecturas adicionales

- Noah Shinn, Federico Cassano, Edward Berman, Ashwin Gopinath, Karthik Narasimhan y Shunyu Yao, «Reflexion: Language Agents with Verbal Reinforcement Learning», NeurIPS 2023. <https://arxiv.org/abs/2303.11366>
- Aman Madaan y colegas, «Self-Refine: Iterative Refinement with Self-Feedback», NeurIPS 2023. <https://arxiv.org/abs/2303.17651>
- Jie Huang y colegas, «Large Language Models Cannot Self-Correct Reasoning Yet», ICLR 2024. <https://arxiv.org/abs/2310.01798>
- Zhibin Gou y colegas, «CRITIC: Large Language Models Can Self-Correct with Tool-Interactive Critiquing», ICLR 2024. <https://arxiv.org/abs/2305.11738>
- Yuntao Bai y colegas, «Constitutional AI: Harmlessness from AI Feedback», Anthropic, 2022. <https://arxiv.org/abs/2212.08073>
- Akari Asai y colegas, «Self-RAG: Learning to Retrieve, Generate, and Critique through Self-Reflection», ICLR 2024. <https://arxiv.org/abs/2310.11511>
- Erik Schluntz y Barry Zhang, «Building effective agents», Anthropic, 2024. Describe el flujo de trabajo evaluador-optimizador. <https://www.anthropic.com/research/building-effective-agents>
