---
title: Agregar personas a un proyecto retrasado
slug: agregar-personas-a-un-proyecto-retrasado
category: anti-patterns
kind: anti-pattern
summary: Responder a un calendario de software que se retrasa agregando desarrolladores, lo que por lo general retrasa más el proyecto por los costos de incorporación, de redistribución del trabajo y de comunicación.
aliases:
  - Ley de Brooks
  - Echarle gente al problema
  - Adding People to a Late Project
  - Brooks's law
  - Throwing people at the problem
tags:
  - project-management
  - estimation
  - team-dynamics
  - staffing
related:
  - marcha-de-la-muerte
  - desarrollador-héroe
  - equipo-de-dos-pizzas
  - ley-de-conway
  - tiempo-acotado
  - equipo-alineado-al-flujo
  - programación-en-pareja
  - efecto-del-segundo-sistema
---
# Agregar personas a un proyecto retrasado

## Resumen

Cuando un proyecto de software se atrasa, el reflejo es agregar desarrolladores. Fred Brooks observó que esto por lo general sale al revés y lo enunció como la [ley de Brooks](https://en.wikipedia.org/wiki/Brooks%27s_law): «Adding manpower to a late software project makes it later» (agregar personal a un proyecto de software retrasado lo retrasa más). Las personas nuevas necesitan capacitación de parte de quienes ya van atrasados, el trabajo se debe volver a dividir y cada persona extra agrega canales de comunicación. La corrección es cambiar el alcance, las fechas o el plan, y agregar personas solo al principio, para trabajo que de verdad se puede dividir.

## También conocido como

La ley de Brooks, del capítulo 2 de *[The Mythical Man-Month](https://en.wikipedia.org/wiki/The_Mythical_Man-Month)*. De manera informal: «echarle gente al problema», «nueve mujeres no pueden tener un bebé en un mes» (una paráfrasis popular del punto de Brooks de que algunas tareas no se pueden dividir), o el propio «mítico mes-hombre», es decir, la suposición falsa de que las personas y los meses son intercambiables.

## Síntomas

- **El número de personas es la única palanca que se discute.** La reunión de estado pasa directamente de «vamos seis semanas atrasados» a «¿cuántos contratistas podemos conseguir?».
- **La velocidad cae justo después de que llegan las personas nuevas.** El equipo original pasa sus días respondiendo preguntas, revisando código que no conoce y explicando decisiones de diseño.
- **El trabajo se divide por líneas arbitrarias.** Para mantener ocupadas a las personas recién llegadas, se recortan tareas que están muy acopladas al trabajo en curso, así que las fusiones y la integración se vuelven más difíciles.
- **Las reuniones se multiplican.** Más personas significa más stand-ups, más sincronizaciones entre subequipos y más informes de estado.
- **El plan todavía supone un escalamiento lineal.** La estimación revisada divide el esfuerzo restante entre el nuevo número de personas.

## Causas

- **La falacia del mes-hombre.** El punto central de Brooks: las personas y los meses son intercambiables solo para trabajo que se puede dividir sin comunicación entre quienes lo hacen. La mayor parte del software no es así.
- **Acción visible bajo presión.** Contratar o reasignar personas es una decisión que un gerente puede tomar hoy y reportar hacia arriba. Recortar el alcance requiere conversaciones más difíciles con los interesados.
- **Incorporación subestimada.** Incluso los desarrolladores con experiencia necesitan semanas para aprender un dominio, una base de código, unas herramientas y las convenciones del equipo antes de producir más de lo que consumen.
- **Ignorar la carga de comunicación.** Con *n* personas, el número de canales posibles entre pares es n(n-1)/2. Pasar de 5 a 10 personas te lleva de 10 canales a 45.
- **Estimaciones originales optimistas.** Los proyectos se retrasan porque la estimación estaba mal. Los mismos hábitos de estimación producen entonces un plan de recuperación igual de optimista, un caso de la [falacia de la planificación](https://en.wikipedia.org/wiki/Planning_fallacy).

## Consecuencias

- **El proyecto se retrasa más.** La productividad cae durante la incorporación, y si la fecha límite está cerca, las personas recién llegadas nunca pagan su costo de incorporación.
- **La calidad cae.** Los desarrolladores que no conocen el código trabajan en código acoplado e introducen defectos, y los desarrolladores con experiencia están demasiado ocupados siendo mentores para revisar con cuidado.
- **El equipo original se agota.** Enseñar, revisar y entregar a la vez empuja al equipo central hacia una [Marcha de la muerte](../marcha-de-la-muerte/).
- **Crece la dependencia de los héroes.** Las pocas personas que entienden el sistema se vuelven cuellos de botella para cada pregunta, el patrón que se describe en [Desarrollador héroe](../desarrollador-héroe/).
- **Persiste una estructura inflada.** Los equipos dimensionados para una crisis rara vez se reducen después, y por la [Ley de Conway](../ley-de-conway/) el diseño del sistema empieza a reflejar los subequipos formados a la carrera.

## Ejemplo

A una gerente de entrega le quedan doce semanas en una publicación de gestión de almacenes y seis semanas de retraso. La respuesta de la hoja de cálculo es duplicar el equipo de cuatro a ocho. Un modelo simple hace visibles los costos ocultos. No es un pronóstico preciso, pero su forma coincide con el argumento de Brooks y con estudios de simulación posteriores.

```typescript
interface TeamPlan {
  veterans: number;          // people already productive on the project
  newcomers: number;         // people added at week 0
  remainingWork: number;     // in veteran-weeks of effort
  rampUpWeeks: number;       // weeks until a newcomer is fully productive
  mentoringCost: number;     // fraction of a veteran's week each newcomer consumes while ramping
  overheadPerChannel: number // fraction of a person-week lost per communication channel
}

export function weeksToFinish(plan: TeamPlan, maxWeeks = 104): number {
  let remaining = plan.remainingWork;
  const people = plan.veterans + plan.newcomers;
  const channels = (people * (people - 1)) / 2;

  for (let week = 1; week <= maxWeeks; week++) {
    const ramp = Math.min(1, week / plan.rampUpWeeks);
    const newcomerOutput = plan.newcomers * ramp;
    const mentoring = plan.newcomers * (1 - ramp) * plan.mentoringCost;
    const overhead = channels * plan.overheadPerChannel;
    const output = Math.max(0, plan.veterans - mentoring + newcomerOutput - overhead);
    remaining -= output;
    if (remaining <= 0) return week;
  }
  return Number.POSITIVE_INFINITY;
}

const base = { veterans: 4, remainingWork: 64, rampUpWeeks: 12, mentoringCost: 0.75, overheadPerChannel: 0.05 };
console.log("Stay at 4:", weeksToFinish({ ...base, newcomers: 0 }));  // 18
console.log("Grow to 8:", weeksToFinish({ ...base, newcomers: 4 }));  // 16, not the 9 the spreadsheet promised
console.log("Grow to 12:", weeksToFinish({ ...base, newcomers: 8 })); // 16: overhead eats the extra people
```

La hoja de cálculo prometía que duplicar el equipo reduciría a la mitad el tiempo restante y llevaría la publicación por debajo de la fecha límite de doce semanas. Con valores plausibles para la incorporación en un dominio complejo, la mentoría y la coordinación, duplicar ahorra dos semanas y aun así no llega a la fecha por cuatro, y triplicar el equipo no ahorra nada más. Ajusta los números y la ganancia puede volverse negativa, que es exactamente lo que afirma Brooks para un proyecto que ya va retrasado: las personas recién llegadas siguen siendo un costo neto cuando llega la fecha límite. El modelo además deja fuera efectos que empeoran las cosas en la práctica, como el tiempo para volver a dividir el trabajo y los defectos extra del código que no se conoce.

## Solución refactorizada

Trata el retraso como información sobre la estimación y el alcance, y usa las palancas que actúan de inmediato.

1. **Vuelve a estimar con honestidad.** Si los primeros hitos se retrasaron, supón que el resto de la estimación es optimista de la misma forma; Brooks recorre exactamente este caso en su análisis de reprogramación. No planees «recuperar» el retraso.
2. **Recorta o pospón el alcance.** Ordena las funcionalidades restantes por valor y entrega las que quepan. Una publicación más pequeña a tiempo por lo general vale más que una completa más tarde.
3. **Mueve la fecha.** Si el alcance no se puede reducir, dilo pronto y mueve la fecha una sola vez, con margen, en lugar de retrasarla repetidamente.
4. **Quítale obstáculos al equipo existente.** Cancela las reuniones no esenciales, protege el tiempo de concentración y saca de la ruta crítica las interrupciones operativas.
5. **Agrega personas solo donde el trabajo se divide limpiamente.** Una pieza autocontenida con una interfaz clara (un script de migración de datos, una exportación de informes, la automatización de pruebas) puede absorber a una persona con experiencia con poco acoplamiento. Emparejar a las personas recién llegadas con las veteranas, mediante la [Programación en pareja](../programación-en-pareja/), acelera la incorporación cuando sí agregas a alguien.

La palanca del alcance es fácil de concretar:

```typescript
interface Feature { id: string; title: string; effortWeeks: number; value: number; mustHave: boolean }

export function planRelease(features: Feature[], capacityWeeks: number) {
  const ranked = [...features].sort((a, b) =>
    Number(b.mustHave) - Number(a.mustHave) || b.value / b.effortWeeks - a.value / a.effortWeeks);

  const included: Feature[] = [];
  const deferred: Feature[] = [];
  let used = 0;
  for (const feature of ranked) {
    if (used + feature.effortWeeks <= capacityWeeks) { included.push(feature); used += feature.effortWeeks; }
    else deferred.push(feature);
  }
  const missingMustHaves = deferred.filter((f) => f.mustHave).map((f) => f.id);
  return { included, deferred, usedWeeks: used, missingMustHaves };
}

// Usage: 4 people x 12 weeks, minus 20% for meetings and support.
const capacity = 4 * 12 * 0.8;
const release = planRelease([
  { id: "WMS-1", title: "Pick-list generation", effortWeeks: 14, value: 10, mustHave: true },
  { id: "WMS-2", title: "Barcode scanning", effortWeeks: 12, value: 9, mustHave: true },
  { id: "WMS-3", title: "Cycle counting", effortWeeks: 10, value: 6, mustHave: false },
  { id: "WMS-4", title: "Custom label designer", effortWeeks: 16, value: 3, mustHave: false },
  { id: "WMS-5", title: "Returns workflow", effortWeeks: 9, value: 7, mustHave: false },
], capacity);

console.log(release.included.map((f) => f.id), release.deferred.map((f) => f.id), release.missingMustHaves);
```

La salida le da una forma concreta a la conversación con los interesados: estas funcionalidades se entregan en la fecha, estas se mueven a la siguiente publicación, y ningún imprescindible está en riesgo. Si `missingMustHaves` no está vacío, la respuesta honesta es una fecha nueva, y es mejor tener esa conversación en la semana uno que en la semana once.

La ley de Brooks tiene límites que vale la pena conocer. Steve McConnell ha señalado que agregar personas al principio de un proyecto, o a trabajo que se divide bien, puede ayudar; la ley muerde más fuerte al final de un proyecto y en el trabajo muy acoplado. Las organizaciones que crecen bien lo hacen agregando equipos completos y pequeños con una propiedad clara, como con el [Equipo de dos pizzas](../equipo-de-dos-pizzas/) y el [Equipo alineado al flujo](../equipo-alineado-al-flujo/), en lugar de inflar un solo equipo.

## Cuándo usarlo

Agregar personas a un proyecto retrasado puede ser una elección razonable y deliberada cuando:

- **El trabajo agregado es de verdad independiente**, como una migración de datos separada o un cliente nuevo que solo consume una API estable, y las personas nuevas tienen experiencia en ese tipo de trabajo.
- **Las personas recién llegadas ya conocen la base de código**, por ejemplo ingenieros que devuelven de otro equipo y que construyeron partes de ella, así que la incorporación es corta.
- **La fecha límite está lo bastante lejos** para que el costo de incorporación se pague con margen.
- **El cuello de botella es una habilidad estrecha y bien definida** (auditorías de accesibilidad, perfilado de rendimiento, una base de datos específica) que un especialista puede aplicar sin unirse al flujo de trabajo de todo el equipo.

## Cuándo no usarlo

- **Cuando la fecha límite está a unas semanas.** La incorporación no va a terminar a tiempo.
- **Cuando el trabajo restante está muy acoplado**, como la integración, un modelo de dominio central o una refactorización transversal.
- **Cuando el equipo ya está sobrecargado** de soporte y reuniones; las personas recién llegadas primero aumentan esa carga.
- **Cuando el problema real es un alcance o una estimación poco realistas.** Corrige eso en su lugar.
- **Cuando los únicos expertos ya son el cuello de botella.** Más personas significa más preguntas para las mismas pocas personas.

## Patrones relacionados

- [Marcha de la muerte](../marcha-de-la-muerte/): un proyecto que se sigue empujando a pesar de restricciones imposibles; agregar personas es un intento común y fallido de rescatarlo.
- [Desarrollador héroe](../desarrollador-héroe/): los proyectos retrasados con personas nuevas hacen a los expertos todavía más centrales y sobrecargados.
- [Equipo de dos pizzas](../equipo-de-dos-pizzas/): los equipos pequeños limitan los canales de comunicación, el costo que describe la ley de Brooks.
- [Equipo alineado al flujo](../equipo-alineado-al-flujo/): escalar agregando equipos con una propiedad clara en lugar de hacer crecer un solo equipo.
- [Ley de Conway](../ley-de-conway/): los subequipos formados a la carrera le dan forma a la arquitectura en la que trabajan.
- [Tiempo acotado](../tiempo-acotado/): fijar el tiempo y variar el alcance es la principal palanca alternativa.
- [Programación en pareja](../programación-en-pareja/): acelera la incorporación cuando sí agregas a alguien.
- [Efecto del segundo sistema](../efecto-del-segundo-sistema/): otra de las advertencias de Brooks, a menudo la razón por la que el proyecto se retrasó en primer lugar.

## Referencias y lecturas adicionales

- Frederick P. Brooks Jr., *The Mythical Man-Month: Essays on Software Engineering*, Addison-Wesley, 1975; edición de aniversario, 1995. El capítulo 2, «The Mythical Man-Month», enuncia la ley de Brooks; la edición de aniversario la revisita. <https://en.wikipedia.org/wiki/The_Mythical_Man-Month>
- Wikipedia, «Brooks's law». <https://en.wikipedia.org/wiki/Brooks%27s_law>
- Steve McConnell, *Rapid Development: Taming Wild Software Schedules*, Microsoft Press, 1996. Incluye agregar personas a un proyecto retrasado entre sus errores clásicos.
- Steve McConnell, «Brooks' Law Repealed?», *IEEE Software*, 1999. Habla de cuándo agregar personas puede ayudar y cuándo no.
- Tarek Abdel-Hamid y Stuart Madnick, *Software Project Dynamics: An Integrated Approach*, Prentice Hall, 1991. Modelos de dinámica de sistemas sobre el personal y el calendario, incluida la ley de Brooks.
- Tom DeMarco y Timothy Lister, *Peopleware: Productive Projects and Teams*, Dorset House, 1987. Sobre la formación de equipos y por qué los equipos no son piezas intercambiables.
- Matthew Skelton y Manuel Pais, *Team Topologies: Organizing Business and Technology Teams for Fast Flow*, IT Revolution, 2019. Sobre el tamaño de los equipos, la carga cognitiva y el escalamiento mediante la estructura de equipos. <https://teamtopologies.com/book>
- Wikipedia, «Planning fallacy». <https://en.wikipedia.org/wiki/Planning_fallacy>
