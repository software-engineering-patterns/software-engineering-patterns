---
title: Retrospectiva
slug: retrospectiva
category: organizational
kind: pattern
summary: Con una cadencia regular, el equipo se detiene a ver cómo ha estado trabajando, acuerda un número pequeño de mejoras concretas y les da seguimiento.
aliases:
  - Retro
  - Retrospectiva del sprint
  - Retrospectiva de latido
  - Retrospective
  - Sprint retrospective
  - Heartbeat retrospective
tags:
  - agile
  - continuous-improvement
  - team-practices
  - scrum
related:
  - postmortem-sin-culpa
  - reunión-diaria
  - ritmo-sostenible
  - tiempo-acotado
  - definición-de-terminado
  - encuesta-de-experiencia-de-desarrollo
  - límite-de-trabajo-en-curso
---
# Retrospectiva

## Resumen

Una retrospectiva es una reunión regular y con tiempo acotado en la que un equipo examina su forma reciente de trabajar, encuentra lo que ayudó y lo que estorbó, y se compromete con uno o dos experimentos específicos que probar después. Convierte el «algún día deberíamos arreglar eso» en una acción con dueño y fecha de revisión. Hecha en cada iteración o cada pocas semanas, es el motor de la mejora continua de un equipo.

## También conocido como

Retro; retrospectiva del sprint (Sprint retrospective, en Scrum); retrospectiva de latido (Heartbeat retrospective, el término de Derby y Larsen para el tipo corto y frecuente, en contraste con una retrospectiva de fin de proyecto).

## Intención

Darle al equipo un tiempo protegido y recurrente para inspeccionar su proceso, sus relaciones y sus herramientas, y adaptarlos en pasos pequeños y comprobables, para que la forma de trabajar del equipo mejore tan constantemente como el producto.

## Problema

Un equipo de pagos ha entregado cada dos semanas durante un año. Las mismas quejas salen en las charlas de pasillo: el entorno de staging siempre está roto el lunes, las revisiones de código se quedan dos días, la rotación de guardia es injusta y nadie sabe quién es dueño de la prueba de conciliación inestable. Todos están de acuerdo en que son problemas. Nadie tiene tiempo de arreglarlos, porque arreglarlos no es trabajo de nadie y cada sprint está lleno de funcionalidades.

De vez en cuando una crisis obliga a un cambio. Después de una caída grave, la dirección convoca una reunión, reparte culpas de forma implícita y anuncia un paso de aprobación nuevo. El paso de aprobación frena a todos, las causas originales quedan intactas, y la gente aprende a quedarse callada en la siguiente reunión. La mejora solo ocurre a través del dolor, y los cambios que produce a menudo son los equivocados.

Lo que falta es una forma rutinaria y de bajo riesgo para que las personas que hacen el trabajo noten la fricción, hablen de ella con seguridad y cambien una cosa a la vez.

## Contexto y fuerzas

- **Los equipos no pueden ver su propio proceso mientras lo ejecutan.** En el día a día, la atención va al trabajo, no a cómo se hace el trabajo.
- **Las pequeñas molestias se acumulan.** Un retraso de dos días en la revisión o un entorno roto cuestan un poco cada día y mucho cada trimestre.
- **La gente necesita seguridad para hablar.** La discusión honesta sobre los errores y la fricción solo ocurre cuando la gente no teme a la culpa. Esto es la [seguridad psicológica](https://en.wikipedia.org/wiki/Psychological_safety).
- **Las reuniones cuestan tiempo.** Una hora con ocho personas es un día completo de trabajo, así que la reunión debe producir algo.
- **El cambio necesita dueños.** Las ideas sin dueños ni fechas se evaporan para el siguiente sprint.
- **El ritual se desgasta.** El mismo formato cada dos semanas se hace aburrido, y los equipos aburridos dejan de plantear problemas reales.

## Solución

Haz una retrospectiva con una cadencia fija, por lo general al final de cada iteración, con un tiempo acotado fijo (a menudo de 45 a 90 minutos para una iteración de dos semanas). Sigue una estructura que vaya de los datos a las decisiones. Esther Derby y Diana Larsen describen cinco etapas:

1. **Prepara el escenario.** Declara el objetivo y el tiempo acotado, y haz una ronda inicial para que todos hablen pronto. Muchos equipos leen la Directiva Primaria de Norm Kerth, que pide a todos suponer que las personas hicieron el mejor trabajo que pudieron con lo que sabían, sus habilidades, los recursos disponibles y la situación del momento.
2. **Reúne datos.** Construye un panorama compartido de lo que pasó: una línea de tiempo, métricas o preguntas sencillas como «salió bien / nos desconcertó / salió mal». Primero los hechos, después las interpretaciones.
3. **Genera ideas.** Busca patrones y causas. Técnicas como los [cinco porqués](https://en.wikipedia.org/wiki/Five_whys) o un diagrama de espina de pescado ayudan a pasar de los síntomas a las causas.
4. **Decide qué hacer.** Elige de uno a tres experimentos, cada uno con un dueño, un primer paso concreto y una forma de saber si funcionó.
5. **Cierra la retrospectiva.** Resume las decisiones, y pregunta brevemente cómo podría mejorar la retrospectiva misma.

Los participantes son:

- **El equipo**: todas las personas que hacen el trabajo. Los responsables asisten por invitación, porque su presencia puede cambiar lo que la gente está dispuesta a decir.
- **Facilitador**: lleva el tiempo, elige las actividades y se asegura de que se escuchen las voces más calladas. Rotar el papel, o pedir prestado un facilitador de otro equipo, evita que quien facilita dirija el resultado.
- **Acciones**: el producto. Van al panel o al backlog del equipo junto al trabajo de funcionalidades, para que compitan abiertamente por el tiempo.
- **Acciones anteriores**: se revisan al inicio de cada retrospectiva. Una acción que nunca avanza también es un dato.

Una retrospectiva no es un [Postmortem sin culpa](../postmortem-sin-culpa/). Un postmortem investiga a fondo un incidente, por lo general poco después de que ocurre, y puede involucrar a muchos equipos. Una retrospectiva mira un periodo de trabajo ordinario de un equipo, de forma programada, haya salido algo mal o no. Los dos comparten un espíritu sin culpa y se alimentan mutuamente: las lecciones de un postmortem a menudo aparecen como temas de retrospectiva.

## Estructura

```mermaid
flowchart LR
    Work[Iteration of work] --> Stage[1. Set the stage]
    Stage --> Data[2. Gather data]
    Data --> Insight[3. Generate insights]
    Insight --> Decide[4. Decide what to do]
    Decide --> Close[5. Close]
    Close --> Actions[(Action items with owners)]
    Actions --> Work
    Actions -->|reviewed first| Stage
```

Cada iteración de trabajo termina en las cinco etapas. El producto es una lista corta de acciones con dueño, que vuelve a la siguiente iteración como trabajo real. La siguiente retrospectiva empieza revisando esas acciones, así que el bucle se cierra: el equipo aprende si sus experimentos funcionaron, no solo si tuvo buenas ideas.

## Ejemplo

Una retrospectiva es una conversación, pero los equipos a menudo mantienen una herramienta pequeña para evitar que las acciones desaparezcan en silencio. Este módulo de TypeScript sigue las acciones de las retrospectivas a lo largo de las iteraciones, señala las que se estancaron y monta la sección inicial de «revisar las acciones de la vez pasada» de la siguiente agenda, con un plan con tiempo acotado para las cinco etapas.

```typescript
type ActionStatus = "open" | "done" | "dropped";

export interface RetroAction {
  id: string;
  createdInSprint: number;
  description: string;
  owner: string;
  successSignal: string; // how we will know it worked
  status: ActionStatus;
  outcome?: string;
}

export interface AgendaItem {
  stage: "Set the stage" | "Gather data" | "Generate insights" | "Decide what to do" | "Close";
  minutes: number;
  activity: string;
}

const STAGE_WEIGHTS: ReadonlyArray<[AgendaItem["stage"], number]> = [
  ["Set the stage", 0.1],
  ["Gather data", 0.3],
  ["Generate insights", 0.3],
  ["Decide what to do", 0.2],
  ["Close", 0.1],
];

export class RetroLog {
  private readonly actions = new Map<string, RetroAction>();

  add(action: Omit<RetroAction, "status">): void {
    if (!action.owner.trim()) throw new Error(`Action ${action.id} needs an owner`);
    if (!action.successSignal.trim()) throw new Error(`Action ${action.id} needs a success signal`);
    this.actions.set(action.id, { ...action, status: "open" });
  }

  resolve(id: string, status: Exclude<ActionStatus, "open">, outcome: string): void {
    const action = this.actions.get(id);
    if (!action) throw new Error(`Unknown action ${id}`);
    this.actions.set(id, { ...action, status, outcome });
  }

  open(): RetroAction[] {
    return [...this.actions.values()].filter((a) => a.status === "open");
  }

  stale(currentSprint: number, maxAgeSprints = 2): RetroAction[] {
    return this.open().filter((a) => currentSprint - a.createdInSprint >= maxAgeSprints);
  }

  agenda(currentSprint: number, totalMinutes: number, gatherActivity: string): AgendaItem[] {
    const activities: Record<AgendaItem["stage"], string> = {
      "Set the stage": "Read the Prime Directive; one-word check-in",
      "Gather data": gatherActivity,
      "Generate insights": "Dot-vote the top themes; Five Whys on the top one",
      "Decide what to do": "Pick at most 2 experiments, each with an owner and a success signal",
      Close: "Summarize decisions; quick return-on-time-invested vote",
    };
    const plan = STAGE_WEIGHTS.map(([stage, weight]) => ({
      stage,
      minutes: Math.round(totalMinutes * weight),
      activity: activities[stage],
    }));

    const open = this.open();
    if (open.length > 0) {
      const stale = new Set(this.stale(currentSprint).map((a) => a.id));
      const review = open
        .map((a) => `${a.id} (${a.owner})${stale.has(a.id) ? " STALE: finish, re-plan, or drop" : ""}`)
        .join("; ");
      plan[0] = { ...plan[0], activity: `${plan[0].activity}. Review open actions: ${review}` };
    }
    return plan;
  }
}
```

Así lo usa un equipo a lo largo de tres sprints:

```typescript
const log = new RetroLog();

// Sprint 14 retrospective
log.add({
  id: "R14-1",
  createdInSprint: 14,
  description: "Reset the staging database automatically every Sunday night",
  owner: "Priya",
  successSignal: "No 'staging is broken' messages on Monday mornings for two weeks",
});
log.add({
  id: "R14-2",
  createdInSprint: 14,
  description: "Agree that reviews are picked up within 4 working hours",
  owner: "Marco",
  successSignal: "Median time to first review under 4 hours on the team dashboard",
});

// Sprint 15 retrospective: one experiment worked
log.resolve("R14-1", "done", "Zero Monday breakages in sprint 15");

// Sprint 16 retrospective agenda, 60 minutes
for (const item of log.agenda(16, 60, "Timeline of sprint 16 with incident and deploy markers")) {
  console.log(`${item.minutes.toString().padStart(2)} min  ${item.stage}: ${item.activity}`);
}
//  6 min  Set the stage: Read the Prime Directive; one-word check-in. Review open actions: R14-2 (Marco) STALE: finish, re-plan, or drop
// 18 min  Gather data: Timeline of sprint 16 with incident and deploy markers
// 18 min  Generate insights: Dot-vote the top themes; Five Whys on the top one
// 12 min  Decide what to do: Pick at most 2 experiments, each with an owner and a success signal
//  6 min  Close: Summarize decisions; quick return-on-time-invested vote
```

Dos decisiones de diseño llevan la lección. Cada acción requiere un dueño y una señal de éxito, porque «mejorar las revisiones» es un deseo y «mediana del tiempo a la primera revisión por debajo de 4 horas» es un experimento. Y las acciones estancadas salen a la luz al principio mismo, así que el equipo debe terminarlas, replanificarlas o descartarlas de forma explícita en lugar de dejar que la lista crezca hasta convertirse en un cementerio.

## Cuándo usarlo

- El equipo trabaja en iteraciones o en un flujo continuo y puede dedicar una hora cada dos a cuatro semanas.
- Las mismas frustraciones siguen saliendo de manera informal y nunca se arreglan.
- El equipo es nuevo, cambió de integrantes o adoptó una práctica nueva y necesita ajustarla.
- Después de una entrega, un hito o una mala racha, como una sesión más larga y profunda que cubra todo un proyecto.
- Quieres que las ideas de mejora vengan de las personas que hacen el trabajo en lugar de imponerse desde fuera.

## Cuándo no usarlo

- Justo después de un incidente grave de producción, como sustituto de una investigación adecuada. Haz primero un [Postmortem sin culpa](../postmortem-sin-culpa/); la retrospectiva puede retomar sus temas.
- Cuando no hay seguridad psicológica y la reunión se usaría para repartir culpas. Corrige el problema de seguridad (a menudo cambiando quién asiste y quién facilita) antes de hacer retrospectivas, o le van a enseñar a la gente a quedarse callada.
- Cuando el equipo no tiene autoridad para cambiar nada de lo que discute. Las retrospectivas que solo producen quejas generan cinismo; amplía la autoridad del equipo o escala de forma sistemática.
- Cuando la cadencia es tan frecuente que nada ha cambiado desde la última. Alarga el intervalo en lugar de mantener un ritual vacío.
- Como evaluación de desempeño de individuos. La retroalimentación a una persona va en una conversación privada.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Hace que la mejora sea rutina en lugar de depender de las crisis | Le cuesta a todo el equipo una hora o más en cada ciclo |
| Saca a la luz los problemas temprano, mientras son baratos de corregir | Los formatos repetitivos se hacen mecánicos y dejan de sacar a la luz problemas reales |
| Construye una propiedad compartida del proceso del equipo | Las acciones a menudo exceden la autoridad del equipo, lo que lleva a la frustración |
| Los experimentos pequeños son seguros de probar y fáciles de revertir | Las voces dominantes pueden dirigir el resultado sin una buena facilitación |
| Crea un registro de lo que el equipo probó y aprendió | Sin seguimiento, las acciones se amontonan y la reunión pierde credibilidad |

La tensión central está entre hablar y cambiar. Una retrospectiva es fácil de hacer y difícil de hacer que importe. El valor está por completo en las pocas acciones que el equipo de verdad completa, así que una retrospectiva corta con un experimento terminado le gana a una larga con diez ideas olvidadas. Mantén diminuta la lista de acciones, pon las acciones en el mismo panel que el trabajo de funcionalidades y empieza cada retrospectiva revisando qué pasó con las últimas.

## Notas de implementación

- **Varía las actividades.** Rota los formatos (líneas de tiempo, velero, estrella de mar, enfadado/triste/contento, revisión de métricas) para que la reunión no se vuelva rancia. El libro de Derby y Larsen y el sitio web Retromat son fuentes ricas.
- **Trae datos.** El tiempo de ciclo, la frecuencia de despliegue, los recuentos de incidentes y los resultados de la [Encuesta de experiencia de desarrollo](../encuesta-de-experiencia-de-desarrollo/) anclan la conversación en hechos en lugar de en la memoria.
- **Limita también el trabajo en curso de las mejoras.** Dos acciones como máximo por retrospectiva es un [Límite de trabajo en curso](../límite-de-trabajo-en-curso/) sensato.
- **Acota el tiempo con rigor.** Una disciplina de [Tiempo acotado](../tiempo-acotado/) mantiene la reunión lo bastante corta para que la gente quiera volver.
- **Escala de forma sistemática.** Mantén una lista aparte de los problemas fuera del control del equipo y dásela a alguien que pueda actuar sobre ellos, con fechas.
- **Los equipos remotos** pueden usar un panel en línea compartido, pero igual deberían mantener las cámaras opcionales y la posibilidad de aportar de forma anónima para los temas delicados.
- **Vigila la tendencia.** Si el mismo tema aparece en tres retrospectivas seguidas, los experimentos son demasiado pequeños, o la causa está fuera del equipo. En cualquier caso, dilo.
- **Revisa la carga de trabajo.** Las retrospectivas son un lugar natural para notar que el equipo se alejó de un [Ritmo sostenible](../ritmo-sostenible/).

## Usos conocidos

- La Guía de Scrum define la Sprint Retrospective como uno de los eventos de Scrum, que se hace al final de cada sprint.
- El duodécimo principio del Manifiesto Ágil pide a los equipos reflexionar a intervalos regulares sobre cómo ser más efectivos y ajustarse en consecuencia.
- La [revisión después de la acción](https://en.wikipedia.org/wiki/After-action_review) del Ejército de los Estados Unidos es una práctica más antigua y muy relacionada que influyó en las retrospectivas de software.
- Las retrospectivas de proyecto de Norm Kerth, descritas en su libro de 2001, eran sesiones de varios días al final de proyectos grandes; los equipos ágiles las acortaron a la forma frecuente de latido.

## Patrones relacionados

- [Postmortem sin culpa](../postmortem-sin-culpa/): una investigación específica de un incidente; la retrospectiva es la contraparte programada y de propósito general.
- [Reunión diaria](../reunión-diaria/): la inspección diaria del trabajo; la retrospectiva inspecciona cómo trabaja el equipo.
- [Ritmo sostenible](../ritmo-sostenible/): las retrospectivas son donde con más frecuencia se nombra y se atiende la sobrecarga.
- [Tiempo acotado](../tiempo-acotado/): mantiene acotadas la retrospectiva y sus etapas.
- [Definición de terminado](../definición-de-terminado/): a menudo se refina como acción de una retrospectiva cuando los problemas de calidad se repiten.
- [Límite de trabajo en curso](../límite-de-trabajo-en-curso/): aplica a las acciones de mejora tanto como a las funcionalidades.
- [Encuesta de experiencia de desarrollo](../encuesta-de-experiencia-de-desarrollo/): aporta datos para la etapa de reunir datos.

## Referencias y lecturas adicionales

- Norman L. Kerth, *Project Retrospectives: A Handbook for Team Reviews*, Dorset House, 2001. La fuente de la Directiva Primaria.
- Esther Derby y Diana Larsen, *Agile Retrospectives: Making Good Teams Great*, Pragmatic Bookshelf, 2006. <https://pragprog.com/titles/dlret/agile-retrospectives/>
- Esther Derby, Diana Larsen y David Horowitz, *Agile Retrospectives, Second Edition: A Practical Guide for Catalyzing Team Learning and Improvement*, Pragmatic Bookshelf, 2024. <https://pragprog.com/titles/dlret2/agile-retrospectives-second-edition/>
- Ken Schwaber y Jeff Sutherland, *The Scrum Guide*, 2020. Consulta «Sprint Retrospective». <https://scrumguides.org/scrum-guide.html>
- Kent Beck et al., «Principles behind the Agile Manifesto», 2001. <https://agilemanifesto.org/principles.html>
- Retrospective Wiki, «The Prime Directive». <https://retrospectivewiki.org/index.php?title=The_Prime_Directive>
- Amy C. Edmondson, *The Fearless Organization*, Wiley, 2018. Sobre la seguridad psicológica en los equipos.
- Wikipedia, «Retrospective». <https://en.wikipedia.org/wiki/Retrospective>
