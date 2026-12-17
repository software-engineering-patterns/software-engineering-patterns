---
title: Marcha de la muerte
slug: marcha-de-la-muerte
category: anti-patterns
kind: anti-pattern
summary: Un proyecto que todos ven condenado sigue marchando hacia una fecha límite imposible, sostenido por horas extra en lugar de un plan.
aliases:
  - Proyecto misión imposible
  - Crunch
  - Death March
  - Mission Impossible Project
tags:
  - project-management
  - estimation
  - sustainable-pace
  - team-health
  - scheduling
related:
  - ritmo-sostenible
  - agregar-personas-a-un-proyecto-retrasado
  - desarrollador-héroe
  - tiempo-acotado
  - producto-mínimo-viable
  - límite-de-trabajo-en-curso
  - reescritura-total
  - gestión-de-hongos
---
# Marcha de la muerte

## Resumen

Una marcha de la muerte es un proyecto cuyo calendario, presupuesto, personal o alcance está tan desfasado de la realidad que las personas que trabajan en él saben que va a fracasar, y aun así continúa. En lugar de renegociar el plan, la organización pide más horas: noches, fines de semana, vacaciones canceladas. El proyecto se entrega tarde y roto o se derrumba, y por lo general se lleva consigo a buena parte del equipo.

## También conocido como

Edward Yourdon le puso nombre y popularizó el término en *Death March* (1997), que sigue siendo el tratamiento de referencia. La industria de los videojuegos llama a la misma dinámica «crunch» o [crunch time](https://en.wikipedia.org/wiki/Crunch_(video_games)). También vas a oír «proyecto misión imposible», «una marcha hacia el mar» o simplemente «el proyecto que se comió el año pasado».

## Síntomas

Las marchas de la muerte rara vez se anuncian. Estas señales, combinadas, son la advertencia:

- **La fecha límite llegó antes que el plan.** Una promesa de ventas, una feria comercial, un regulador o un ejecutivo fijó una fecha, y después la estimación se calculó al revés para que cupiera. Nadie puede señalar un pronóstico que haya producido la fecha.
- **Los números están muy desfasados.** La definición de trabajo de Yourdon es un proyecto cuyos parámetros exceden lo normal en un 50 % o más: la mitad del tiempo que necesita una estimación sensata, la mitad del personal, la mitad del presupuesto, o el doble de funcionalidades o de objetivos de rendimiento.
- **Las horas extra son el plan, no la excepción.** Las semanas de sesenta horas aparecen en la hoja de cálculo del personal. «Lo reponemos los fines de semana» se dice en las reuniones de planificación sin ironía.
- **El alcance está congelado mientras la fecha está congelada.** Cada una de las restricciones del [triángulo de la gestión de proyectos](https://en.wikipedia.org/wiki/Project_management_triangle) está fija, así que la única variable que queda es la salud del equipo y la calidad del producto.
- **Los informes de estado están en verde hasta que están en rojo.** Los hitos se presentan como «en curso» durante meses, y después el proyecto salta directamente a «crítico». Esto a menudo crece a partir de la [Gestión de hongos](../gestión-de-hongos/), donde las personas que hacen el trabajo y las que hacen los compromisos no hablan entre sí.
- **Las pruebas y el diseño se recortan primero.** La revisión de código se convierte en un trámite, las pruebas automatizadas son «para después del lanzamiento» y la lista de defectos crece más rápido de lo que se encoge la lista de funcionalidades.
- **La gente se va en silencio.** Las dimisiones, las bajas por enfermedad y las solicitudes de transferencia aumentan. Los que se quedan a menudo son los [Desarrollador héroe](../desarrollador-héroe/) de los que ahora depende el proyecto.

## Causas

- **La política por encima de la aritmética.** El compromiso se hizo para ganar un contrato, satisfacer a un consejo o superar la oferta de un competidor. Yourdon lista la política como la causa raíz más común: el objetivo real del proyecto no siempre es el declarado.
- **El optimismo ingenuo.** Los equipos y los responsables subestiman de forma sistemática. La [falacia de la planificación](https://en.wikipedia.org/wiki/Planning_fallacy) está bien documentada, y la tecnología nueva, los dominios nuevos y los equipos nuevos amplían la brecha.
- **La creencia de que la presión produce resultados.** Los responsables que han visto un empujón corto rescatar una publicación lo generalizan a seis meses. DeMarco y Lister sostienen en *Peopleware* que las personas bajo presión de tiempo no piensan más rápido; toman atajos.
- **El coste hundido.** Después de un año de inversión, detenerse parece admitir el fracaso, así que la organización sigue pagando. Esta es la trampa del [coste hundido](https://en.wikipedia.org/wiki/Sunk_cost) a escala de proyecto.
- **Ningún mecanismo para las malas noticias.** Si informar de un retraso se castiga, los retrasos se esconden hasta que ya no se puede. El proyecto acumula deuda de calendario en secreto.
- **Alcance de golpe.** Una [Reescritura total](../reescritura-total/) o un programa de «reemplazarlo todo para el cuarto trimestre» no tiene publicaciones intermedias, así que no hay retroalimentación inicial de que el plan está mal.
- **Tratar al personal como intercambiable.** Los líderes que suponen que contratar más gente tarde va a recuperar el tiempo chocan de frente con la [ley de Brooks](https://en.wikipedia.org/wiki/Brooks%27s_law), descrita en [Agregar personas a un proyecto retrasado](../agregar-personas-a-un-proyecto-retrasado/).

## Consecuencias

- **La calidad se desploma.** Las personas cansadas cometen más errores, y las salvaguardas que detectan los errores (pruebas, revisión, diseño) fueron lo primero que se recortó. El número de defectos después del lanzamiento a menudo cuesta más que el tiempo ahorrado.
- **La productividad cae, no sube.** Las horas extra sostenidas dejan de añadir resultados en unas semanas y después los restan por medio del retrabajo, los errores y la fatiga. Las horas extra aparecen en las hojas de tiempo, no en el producto.
- **El conocimiento se va por la puerta.** Los ingenieros que mejor entienden el sistema suelen ser los primeros en agotarse o irse, lo que convierte un proyecto retrasado en uno imposible de mantener.
- **La confianza se erosiona en ambas direcciones.** El equipo aprende que las estimaciones se ignoran; la dirección aprende que las estimaciones del equipo «siempre están mal». La planificación futura empeora porque nadie cree en los números.
- **La organización lo repite.** Si una marcha de la muerte se entrega, por mal que sea, el liderazgo a menudo concluye que el método funcionó. Yourdon señala que algunas organizaciones operan con marchas de la muerte como su modo normal de trabajo.
- **El coste humano.** Los problemas de salud, las familias tensionadas y el agotamiento son resultados reales, no efectos secundarios. La carta abierta «EA Spouse» de 2004 sobre el crunch en un gran estudio de videojuegos atrajo la atención pública exactamente a esto.

## Ejemplo

La decisión que inicia una marcha de la muerte por lo general es una hoja de cálculo. Aquí está la lógica detrás de una, escrita como el TypeScript que podría usar una herramienta de planificación. Parte de una fecha de lanzamiento fija y pregunta cuántas horas debe trabajar la gente para alcanzarla.

```typescript
interface Epic { name: string; estimatedDays: number }
interface Team { engineers: number; workdaysUntil(date: Date): number }

// "Plan" that fits the work to the date by inflating hours.
export function planToDeadline(epics: Epic[], team: Team, launch: Date) {
  const totalDays = epics.reduce((sum, e) => sum + e.estimatedDays, 0);
  const capacityAtEightHours = team.engineers * team.workdaysUntil(launch);
  const requiredHoursPerDay = (totalDays / capacityAtEightHours) * 8;

  return {
    launch,
    scope: epics.map((e) => e.name), // all of it, non-negotiable
    requiredHoursPerDay: Math.round(requiredHoursPerDay * 10) / 10,
    status: "on track" as const, // by definition
  };
}

const plan = planToDeadline(
  [
    { name: "Checkout rewrite", estimatedDays: 220 },
    { name: "New payment provider", estimatedDays: 140 },
    { name: "Loyalty program", estimatedDays: 160 },
    { name: "Mobile parity", estimatedDays: 180 },
  ],
  { engineers: 6, workdaysUntil: () => 90 },
  new Date("2027-03-15"),
);
console.log(plan.requiredHoursPerDay); // 10.4, so the plan says "work 10.4 hours a day"
```

Cada número de esta función es un solo punto. Las estimaciones se tratan como certezas, la fecha límite está fija, el alcance está fijo, y la única salida que se puede mover es `requiredHoursPerDay`. La función no puede devolver «esto no cabe», así que nunca lo hace. El plan real además ya supuso que las personas se mantienen productivas a 10 horas al día durante cuatro meses y medio, sin enfermedades, sin ausencias y sin retrabajo, y nada de eso es cierto.

## Solución refactorizada

La salida de una marcha de la muerte es volver a poner las variables. El tiempo, el alcance, las personas y la calidad no pueden estar todos fijos, y las horas trabajadas no son una cuarta palanca gratuita. Un plan sano pronostica a partir de la evidencia, mantiene un [Ritmo sostenible](../ritmo-sostenible/) y hace que el alcance sea lo que cede.

En concreto:

1. **Pronostica a partir de la historia, no de la esperanza.** Usa el rendimiento medido del equipo (elementos terminados por semana) y simula el rango de resultados en lugar de una sola fecha.
2. **Haz del alcance la variable.** Ordena el trabajo por valor y pregunta qué porción cabe para la fecha con una confianza que el negocio acepte. Entrega primero un [Producto mínimo viable](../producto-mínimo-viable/).
3. **Usa periodos acotados.** El [Tiempo acotado](../tiempo-acotado/) fija el tiempo y deja que el alcance ceda, que es lo opuesto de la ecuación de la marcha de la muerte.
4. **Limita el trabajo en curso.** Un [Límite de trabajo en curso](../límite-de-trabajo-en-curso/) termina menos cosas antes, así que el negocio tiene algo entregable si la fecha llega antes.
5. **Informa de probabilidades, no de colores de estado.** «Tenemos un 30 % de probabilidad de terminar las cuatro épicas para el 15 de marzo, y un 85 % de terminar las dos primeras» es una conversación; «verde» no lo es.

```typescript
interface BacklogItem { name: string; priority: number; sizeInItems: number }

interface Forecast {
  item: string;
  cumulativeItems: number;
  probabilityByDeadline: number;
}

// Monte Carlo forecast from the last N weeks of measured throughput.
export function forecastScope(
  backlog: BacklogItem[],
  weeklyThroughputHistory: number[],
  weeksUntilDeadline: number,
  trials = 10_000,
  random: () => number = Math.random,
): Forecast[] {
  if (weeklyThroughputHistory.length === 0) throw new Error("Need throughput history");

  const outcomes: number[] = [];
  for (let t = 0; t < trials; t++) {
    let done = 0;
    for (let w = 0; w < weeksUntilDeadline; w++) {
      const sample = weeklyThroughputHistory[Math.floor(random() * weeklyThroughputHistory.length)];
      done += sample ?? 0;
    }
    outcomes.push(done);
  }

  const ranked = [...backlog].sort((a, b) => a.priority - b.priority);
  let cumulative = 0;
  return ranked.map((item) => {
    cumulative += item.sizeInItems;
    const hits = outcomes.filter((o) => o >= cumulative).length;
    return { item: item.name, cumulativeItems: cumulative, probabilityByDeadline: hits / trials };
  });
}

// Usage: ask what fits, at a stated confidence, at a sustainable pace.
const forecast = forecastScope(
  [
    { name: "New payment provider", priority: 1, sizeInItems: 28 },
    { name: "Checkout rewrite", priority: 2, sizeInItems: 44 },
    { name: "Loyalty program", priority: 3, sizeInItems: 32 },
    { name: "Mobile parity", priority: 4, sizeInItems: 36 },
  ],
  [5, 7, 4, 6, 8, 5, 6, 3, 7, 6], // finished items per week, last ten weeks
  18,
);

const committed = forecast.filter((f) => f.probabilityByDeadline >= 0.85).map((f) => f.item);
console.table(forecast);
console.log("Commit to:", committed); // likely only the first one or two epics
```

Este código puede decir que no. Convierte «¿podemos llegar al 15 de marzo?» en «¿qué podemos entregar con confianza para el 15 de marzo?», y la respuesta es una lista ordenada con probabilidades que la persona dueña del producto puede negociar. Supone horas de trabajo normales, porque el historial de rendimiento se midió con horas de trabajo normales. Si la respuesta sigue siendo inaceptable, la conversación se mueve a las palancas que de verdad funcionan: recortar el alcance, mover la fecha o reducir el trabajo (comprar en lugar de construir, abandonar una plataforma), no a las horas.

Si ya estás dentro de una marcha de la muerte, el consejo práctico de Yourdon sigue vigente: negocia el alcance pronto y repetidamente, clasifica las funcionalidades sin piedad en imprescindibles, deseables y opcionales, protege al equipo de los procesos innecesarios y decide por tu cuenta si el proyecto vale tu salud. A veces lo más profesional que puedes hacer es hacer visible la probabilidad y dejar que decidan las personas dueñas del riesgo.

## Cuándo usarlo

No hay ninguna buena razón para planificar una marcha de la muerte, pero un empujón corto y acotado de vez en cuando es una elección razonable y deliberada:

- **Una fecha límite externa dura con consecuencias reales.** Una fecha de cumplimiento regulatorio, un parche de seguridad para una vulnerabilidad que se está explotando activamente o una puesta en marcha contractual donde no llegar cuesta mucho más que unas semanas de cansancio. Incluso entonces, mantenlo en días o en un par de semanas.
- **Una emergencia genuina.** Una caída de producción o un incidente de pérdida de datos justifica el esfuerzo de todo el equipo. Trátalo como un incidente, con rotación y descanso, no como un calendario.
- **Un empujón voluntario con un final claro.** Un equipo pequeño que elige, con información completa y consentimiento real, hacer un sprint para una ventana de lanzamiento, y que recibe tiempo libre después.
- **Un proyecto planteado de forma explícita como una apuesta arriesgada.** Yourdon describe los proyectos «kamikaze» a los que los equipos se unen sabiendo que las probabilidades son malas, por la experiencia o por la causa. Si todos lo saben y están de acuerdo, es una apuesta, no un engaño.

## Cuándo no usarlo

- **Cuando la fecha límite es arbitraria.** Si la fecha salió de una diapositiva, del límite de un trimestre o de un deseo, negóciala; no asignes personal para alcanzarla.
- **Cuando el empujón duraría más de unas cuantas semanas.** Los resultados de las horas extra sostenidas caen por debajo de los resultados normales, así que los crunch largos son más lentos además de más crueles.
- **Cuando la calidad importa después del lanzamiento.** Los sistemas construidos en una marcha de la muerte cargan sus defectos y atajos durante años. Si debes mantenerlo, vas a pagar el crunch con intereses.
- **Cuando el equipo no tiene voz.** Las horas extra que se dan por sentadas en lugar de acordarse son la forma en que las organizaciones pierden a su mejor gente.
- **Cuando la corrección propuesta es añadir personas.** Añadir personal tarde por lo general retrasa más las cosas; ver [Agregar personas a un proyecto retrasado](../agregar-personas-a-un-proyecto-retrasado/).
- **Cuando la organización hace esto cada año.** Una marcha de la muerte recurrente es un problema de planificación y de cultura, y la corrección pertenece a cómo se hacen los compromisos, no a lo duro que trabaja la gente.

## Patrones relacionados

- [Ritmo sostenible](../ritmo-sostenible/): la práctica que abandona una marcha de la muerte, y la línea base que supone cualquier pronóstico honesto.
- [Agregar personas a un proyecto retrasado](../agregar-personas-a-un-proyecto-retrasado/): el remedio equivocado más común una vez que una marcha de la muerte va visiblemente retrasada.
- [Desarrollador héroe](../desarrollador-héroe/): las marchas de la muerte crean héroes y dependen de ellos, y después los agotan.
- [Gestión de hongos](../gestión-de-hongos/): la brecha de información que permite que un plan condenado siga en «verde» durante meses.
- [Reescritura total](../reescritura-total/): una fuente frecuente de marchas de la muerte, porque no hay ningún resultado entregable hasta que todo está terminado.
- [Tiempo acotado](../tiempo-acotado/): fija el tiempo y deja ceder el alcance, que es el opuesto estructural de una marcha de la muerte.
- [Producto mínimo viable](../producto-mínimo-viable/): le da al negocio algo real que entregar cuando el alcance completo no cabe.
- [Límite de trabajo en curso](../límite-de-trabajo-en-curso/): termina el trabajo en orden de valor para que la entrega parcial sea posible.

## Referencias y lecturas adicionales

- Edward Yourdon, *Death March: The Complete Software Developer's Guide to Surviving «Mission Impossible» Projects*, Prentice Hall, 1997. La segunda edición se publicó como *Death March*, Prentice Hall, 2003. El libro que define el tema.
- Frederick P. Brooks Jr., *The Mythical Man-Month: Essays on Software Engineering*, Addison-Wesley, 1975; edición de aniversario de 1995. La fuente de la ley de Brooks y el análisis clásico de por qué los proyectos retrasados se retrasan más.
- Tom DeMarco y Timothy Lister, *Peopleware: Productive Projects and Teams*, Dorset House, 1987; 3.ª edición, Addison-Wesley, 2013. Sobre las horas extra, la presión y por qué las personas bajo presión de tiempo no trabajan mejor.
- Tom DeMarco, *Slack: Getting Past Burnout, Busywork, and the Myth of Total Efficiency*, Broadway Books, 2001. Sostiene que las organizaciones necesitan capacidad de reserva para adaptarse.
- Kent Beck, *Extreme Programming Explained: Embrace Change*, Addison-Wesley, 1999; 2.ª edición con Cynthia Andres, 2004. Introduce la práctica de la semana de 40 horas, la idea que hoy la mayoría de los equipos llama ritmo sostenible.
- Steve McConnell, *Software Estimation: Demystifying the Black Art*, Microsoft Press, 2006. Cómo separar las estimaciones, los objetivos y los compromisos.
- Daniel S. Vacanti, *Actionable Agile Metrics for Predictability*, ActionableAgile Press, 2015. El pronóstico basado en el rendimiento y la simulación de Monte Carlo para las fechas de entrega.
- Wikipedia, «Death march (project management)». <https://en.wikipedia.org/wiki/Death_march_(project_management)>
- Wikipedia, «Crunch (video games)». <https://en.wikipedia.org/wiki/Crunch_(video_games)>
