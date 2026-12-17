---
title: Postmortem sin culpa
slug: postmortem-sin-culpa
category: devops
kind: pattern
summary: Después de un incidente, escribe qué pasó y por qué tenía sentido en ese momento, centrándote en los sistemas y las condiciones en lugar de en a quién culpar, y convierte las lecciones en acciones con seguimiento.
aliases:
  - Revisión posincidente sin culpa
  - Revisión posincidente
  - Revisión de aprendizaje
  - Blameless Postmortem
  - Blameless Post-Incident Review
  - Post-Incident Review
  - Learning Review
tags:
  - incident-management
  - site-reliability-engineering
  - culture
  - learning
related:
  - comando-de-incidentes
  - día-de-simulacro
  - manual-de-operaciones
  - presupuesto-de-errores
  - objetivo-de-nivel-de-servicio
  - retrospectiva
  - desarrollador-héroe
---
# Postmortem sin culpa

## Resumen

Un postmortem sin culpa es una revisión escrita de un incidente que explica qué pasó, qué sabían e hicieron las personas en cada momento y qué condiciones del sistema permitieron que ocurriera el fallo. Supone que todas las personas actuaron de forma razonable con lo que podían ver, para que puedan contar la historia completa sin miedo a un castigo. El resultado es un relato compartido del incidente más una lista corta de acciones con responsable y con seguimiento que hacen el siguiente incidente menos probable o menos dañino.

## También conocido como

Revisión posincidente sin culpa (Blameless Post-Incident Review), revisión posincidente (Post-Incident Review, PIR), revisión de aprendizaje (Learning Review), retrospectiva de incidentes. Algunas organizaciones evitan la palabra «postmortem» porque nadie murió; la práctica es la misma.

## Intención

Aprender lo más posible de cada fallo haciendo que sea seguro para las personas más cercanas a ella compartir exactamente lo que vieron, pensaron e hicieron, y después convertir ese entendimiento en cambios al sistema en lugar de en reprimendas para las personas.

## Problema

A las 14:05 de un martes, un ingeniero ejecuta una migración de base de datos que añade un índice a la tabla `orders`. La herramienta de migraciones la ejecuta sin la opción «concurrently», la tabla se bloquea durante once minutos y el checkout falla para todos los clientes. Se pierden ingresos, las redes sociales se dan cuenta y un directivo pregunta «¿quién hizo esto?».

La respuesta obvia es el ingeniero que ejecutó la migración. Podrías escribir «error humano» en el informe, pedirle que tenga más cuidado y seguir adelante. Pero fíjate en lo que eso deja intacto: la herramienta de migraciones que construye los índices con bloqueo por omisión, la revisión de código que no lo detectó, la base de datos de staging con cien filas donde el bloqueo duró milisegundos, la alerta faltante sobre el tiempo de espera de bloqueos y el pipeline de despliegue que ejecutó cambios de esquema en hora punta. La siguiente persona ingeniera, igual de cuidadosa, va a caer en la misma trampa.

Peor aún, todos los que observan aprenden una lección que no pretendías: cuando algo se rompe, quédate callado. La próxima vez que alguien note que desplegó algo raro, va a dudar en decirlo en el canal del incidente, y la caída va a durar más. Con el tiempo, la organización obtiene menos información sobre sus fallos justo cuando más la necesita. Este es el problema central que atiende el patrón: la culpa se siente como rendición de cuentas, pero destruye el flujo de información del que depende la verdadera rendición de cuentas.

## Contexto y fuerzas

- **Los sistemas complejos fallan de formas complejas.** La mayoría de los incidentes importantes tienen varios factores contribuyentes que se alinearon, como en el [modelo del queso suizo](https://en.wikipedia.org/wiki/Swiss_cheese_model). Una sola «causa raíz» por lo general es una simplificación.
- **El [sesgo retrospectivo](https://en.wikipedia.org/wiki/Hindsight_bias) es poderoso.** Después del hecho, la acción correcta parece obvia. En el momento, con información parcial y alertas disparándose, no lo era.
- **La gente esconde lo que se castiga.** Si admitir un error te cuesta tu bono, vas a admitir menos errores.
- **La rendición de cuentas sigue importando.** Los clientes, los reguladores y los líderes quieren saber que alguien es responsable de la corrección. No culpar no puede significar que nadie sea responsable de nada.
- **Escribir lleva tiempo.** Una revisión exhaustiva compite con el trabajo de funcionalidades, y los equipos bajo presión se la saltan.
- **Las acciones se pudren.** Una revisión que produce veinte acciones vagas, ninguna con seguimiento, no cambia nada y le enseña a la gente que las revisiones son teatro.

## Solución

Trata cada incidente importante como una oportunidad de aprender sobre el sistema, y lleva a cabo una revisión escrita y estructurada bajo reglas explícitas de no culpar. La idea viene de campos críticos para la seguridad como la aviación y la salud, donde una [cultura justa](https://en.wikipedia.org/wiki/Just_culture) separa los errores honestos, que se tratan como señales sobre el sistema, del comportamiento imprudente o malicioso, que es raro y se gestiona aparte. La entrada de John Allspaw en Etsy en 2012 llevó la idea a las operaciones web, y el libro *Site Reliability Engineering* de Google la convirtió en práctica estándar.

Las jugadas centrales son:

1. **Dispara según criterios claros.** Decide por adelantado qué requiere una revisión: tiempo fuera de servicio visible para las personas usuarias por encima de un umbral, pérdida de datos, una llamada a la persona de guardia que necesitó intervención, un consumo grande del [Presupuesto de errores](../presupuesto-de-errores/) o cualquier incidente que alguien pida revisar.
2. **Construye primero la línea de tiempo.** Reconstruye los eventos a partir de los logs del chat, las alertas, la historia de despliegues y los paneles antes de que nadie dé opiniones. Registra lo que sabía cada persona en cada momento.
3. **Pregunta «cómo» y «qué», no «quién» ni «por qué no».** «¿Qué hizo que ejecutar la migración a las 14:05 pareciera seguro?» produce información. «¿Por qué no revisaste?» produce actitud defensiva.
4. **Identifica los factores contribuyentes, en plural.** Mira las herramientas, los valores predeterminados, la monitorización, la documentación, el personal y los incentivos. Reemplaza «error humano» con las condiciones que hicieron fácil el error y grande su efecto.
5. **Acordad un número pequeño de acciones con responsable.** Cada acción tiene un solo responsable, una prioridad y una fecha de entrega, y vive en el mismo tracker que el trabajo de producto.
6. **Revisa y publica.** Una persona revisora sénior comprueba la profundidad y la calidad, y después el documento se comparte ampliamente. Leer los postmortems de otros equipos es una de las formas más baratas de aprender.

Los participantes son:

- **Autor**: por lo general alguien involucrado en el incidente, a menudo quien fue comandante del incidente en el [Comando de incidentes](../comando-de-incidentes/), que redacta el documento.
- **Facilitador**: conduce la reunión de revisión, hace cumplir el lenguaje sin culpa y mantiene la discusión en los sistemas.
- **Quienes respondieron y partes interesadas**: aportan su visión de la línea de tiempo y revisan el borrador.
- **Responsables de las acciones**: asumen la responsabilidad de cada pendiente.
- **Revisor o aprobador**: confirma que el análisis es sólido y que las acciones atienden los factores contribuyentes.

## Estructura

```mermaid
flowchart LR
    A[Incident resolved] --> B{Meets review criteria?}
    B -- no --> Z[Note in incident log]
    B -- yes --> C[Draft timeline from logs, chat, alerts]
    C --> D[Review meeting with blameless ground rules]
    D --> E[Contributing factors]
    E --> F[Owned, prioritized actions]
    F --> G[Approval and publication]
    G --> H[Actions tracked to completion]
    H --> I[Trends across postmortems]
```

Un incidente termina y el equipo lo compara con los criterios de revisión. Si califica, el autor redacta una línea de tiempo a partir de fuentes objetivas antes de la reunión, para que la discusión parta de los hechos. La reunión completa lo que sabían las personas y por qué sus acciones tenían sentido, y después extrae los factores contribuyentes y una lista corta de acciones. Después de la aprobación, el documento se publica, las acciones se siguen como cualquier otro trabajo y periódicamente alguien lee a lo largo de muchos postmortems para detectar temas recurrentes.

## Ejemplo

El software útil aquí es pequeño: un registro estructurado del postmortem, una verificación que rechaza el lenguaje con forma de culpa y las acciones sin seguimiento antes de publicar, y un informe de las acciones vencidas. Este TypeScript modela esas herramientas para un equipo que guarda los postmortems como datos junto a su tracker de incidentes.

```typescript
type Severity = "SEV1" | "SEV2" | "SEV3";

interface TimelineEntry {
  at: Date;
  actor: string; // a role, such as "on-call engineer", not a name
  event: string;
  knownAtTheTime?: string;
}

interface ActionItem {
  id: string;
  description: string;
  owner: string;
  kind: "prevent" | "detect" | "mitigate" | "process";
  priority: "P0" | "P1" | "P2";
  dueDate: Date;
  trackerUrl: string;
  done: boolean;
}

interface Postmortem {
  incidentId: string;
  title: string;
  severity: Severity;
  startedAt: Date;
  resolvedAt: Date;
  customerImpact: string;
  timeline: TimelineEntry[];
  contributingFactors: string[];
  whatWentWell: string[];
  actions: ActionItem[];
}

const BLAME_PHRASES: RegExp[] = [
  /human error/i,
  /should have known/i,
  /careless(ly|ness)?/i,
  /failed to/i,
  /why didn'?t (he|she|they|you)/i,
];

export interface ReviewFinding {
  field: string;
  message: string;
}

export function reviewDraft(pm: Postmortem, now = new Date()): ReviewFinding[] {
  const findings: ReviewFinding[] = [];
  const prose: [string, string][] = [
    ["customerImpact", pm.customerImpact],
    ...pm.contributingFactors.map((f, i): [string, string] => [`contributingFactors[${i}]`, f]),
    ...pm.timeline.map((t, i): [string, string] => [`timeline[${i}]`, t.event]),
  ];

  for (const [field, text] of prose) {
    for (const phrase of BLAME_PHRASES) {
      if (phrase.test(text)) {
        findings.push({ field, message: `Rephrase "${text.match(phrase)?.[0]}" as a condition in the system.` });
      }
    }
  }

  if (pm.timeline.length < 3) {
    findings.push({ field: "timeline", message: "Timeline is too thin to support the analysis." });
  }
  if (pm.contributingFactors.length < 2) {
    findings.push({ field: "contributingFactors", message: "Look for more than one contributing factor." });
  }
  if (pm.actions.length === 0) {
    findings.push({ field: "actions", message: "A postmortem with no actions needs an explicit justification." });
  }
  if (pm.actions.length > 8) {
    findings.push({ field: "actions", message: "Too many actions; keep the ones you will actually do." });
  }
  for (const a of pm.actions) {
    if (!a.owner.trim()) findings.push({ field: `actions.${a.id}`, message: "Every action needs one owner." });
    if (!a.trackerUrl.startsWith("https://")) {
      findings.push({ field: `actions.${a.id}`, message: "Link the action to the work tracker." });
    }
    if (a.dueDate <= now) findings.push({ field: `actions.${a.id}`, message: "Due date is already in the past." });
  }
  return findings;
}

export function overdueActions(all: Postmortem[], now = new Date()): Array<ActionItem & { incidentId: string }> {
  return all
    .flatMap((pm) => pm.actions.map((a) => ({ ...a, incidentId: pm.incidentId })))
    .filter((a) => !a.done && a.dueDate < now)
    .sort((a, b) => a.priority.localeCompare(b.priority) || a.dueDate.getTime() - b.dueDate.getTime());
}

// Usage
const draft: Postmortem = {
  incidentId: "INC-2291",
  title: "Checkout unavailable for 11 minutes during index migration",
  severity: "SEV1",
  startedAt: new Date("2026-03-10T14:05:00Z"),
  resolvedAt: new Date("2026-03-10T14:16:00Z"),
  customerImpact: "All checkout attempts failed with HTTP 503 for 11 minutes.",
  timeline: [
    { at: new Date("2026-03-10T14:05:00Z"), actor: "deploy pipeline", event: "Migration 0142 started on orders table." },
    {
      at: new Date("2026-03-10T14:07:00Z"),
      actor: "on-call engineer",
      event: "Paged for checkout error rate above 5%.",
      knownAtTheTime: "Dashboards showed database CPU normal; lock waits were not graphed.",
    },
    { at: new Date("2026-03-10T14:16:00Z"), actor: "database", event: "Index build finished and the lock released." },
  ],
  contributingFactors: [
    "Migration tool builds indexes with a table lock unless told otherwise.",
    "Staging data is too small for lock duration to show up.",
    "No alert or dashboard for lock wait time.",
    "Schema migrations run automatically during peak hours.",
  ],
  whatWentWell: ["Page fired within two minutes.", "Status page updated within five minutes."],
  actions: [
    {
      id: "A1",
      description: "Make non-locking index builds the default in the migration linter.",
      owner: "platform-team",
      kind: "prevent",
      priority: "P0",
      dueDate: new Date("2026-03-24T00:00:00Z"),
      trackerUrl: "https://tracker.example.com/PLAT-881",
      done: false,
    },
    {
      id: "A2",
      description: "Graph and alert on lock wait time for the orders database.",
      owner: "data-platform",
      kind: "detect",
      priority: "P1",
      dueDate: new Date("2026-03-31T00:00:00Z"),
      trackerUrl: "https://tracker.example.com/DATA-412",
      done: false,
    },
  ],
};

const findings = reviewDraft(draft, new Date("2026-03-11T09:00:00Z"));
console.log(findings.length === 0 ? "Ready for review" : findings);
```

Fíjate en lo que codifica el código. La línea de tiempo usa roles, no nombres, y tiene un campo para lo que se sabía en ese momento, lo que empuja a los autores a describir la situación desde dentro. El linter aleja a los autores de «error humano» y de «no logró» y los acerca a las condiciones. Las verificaciones de las acciones exigen un solo responsable y un enlace al tracker, porque las acciones sin seguimiento son la forma más común en que los postmortems no logran cambiar nada. Una herramienta no puede hacer que una cultura esté libre de culpa, pero puede hacer que el formato sin culpa sea el camino fácil.

## Cuándo usarlo

- Después de cualquier incidente con impacto visible para las personas usuarias, pérdida de datos o una exposición de seguridad.
- Después de un casi accidente que habría sido grave, como una configuración mala detectada por suerte segundos antes de desplegarse.
- Cuando un incidente consumió una parte grande del presupuesto de errores de un [Objetivo de nivel de servicio](../objetivo-de-nivel-de-servicio/).
- Cuando el mismo tipo de incidente ha pasado más de una vez y quieres entender el patrón.
- Después de un [Día de simulacro](../día-de-simulacro/) que reveló un comportamiento sorprendente, usando el mismo formato para recoger las lecciones.

## Cuándo no usarlo

- Para las alertas triviales y bien entendidas que un [Manual de operaciones](../manual-de-operaciones/) ya gestiona; regístralas y mira las tendencias en lugar de escribir un documento por alerta.
- Cuando hay evidencia de sabotaje deliberado o comportamiento malicioso; eso es una investigación de seguridad o de recursos humanos con otras reglas, y llamarla sin culpa sería deshonesto.
- Como sustituto de las evaluaciones de desempeño. Si los responsables de equipo leen los postmortems para calificar a la gente, el formato ya está roto.
- Cuando la dirección no va a respetar la promesa de no culpar. Un proceso sin culpa falso es peor que ninguno, porque enseña a la gente que la franqueza es una trampa.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| La gente comparte lo que de verdad pasó, así que el análisis es más preciso. | Les quita tiempo real a quienes respondieron y a quienes revisan después de cada incidente. |
| Las correcciones apuntan a los sistemas y a los valores predeterminados, lo que protege a todos, no solo a la persona involucrada. | Puede derivar en culpar vagamente «al sistema», sin ninguna acción concreta. |
| Construye una biblioteca consultable de conocimiento sobre fallos entre equipos. | Requiere un apoyo sostenido de la dirección; una sola reprimenda pública deshace años de confianza. |
| Reduce el miedo, lo que acorta los incidentes futuros porque la gente habla antes. | Las acciones compiten con el trabajo del roadmap y a menudo se quedan obsoletas sin seguimiento. |
| Los documentos compartidos difunden las lecciones más allá del equipo que tuvo el incidente. | Escribir bien sobre incidentes complejos es una habilidad que a muchas personas ingenieras les falta al principio. |

La tensión central está entre la rendición de cuentas y la franqueza. Las organizaciones necesitan mostrar que alguien es responsable del resultado, y la forma instintiva de hacerlo es nombrar a un culpable. El enfoque sin culpa mueve la rendición de cuentas de «quién lo causó» a «quién es responsable de mejorarlo», y de las personas al sistema. Eso solo funciona si los líderes protegen de forma visible a quienes informan de sus propios errores. El formato del documento es la parte fácil; la confianza detrás es lo que de verdad estás construyendo.

## Notas de implementación

- **Escríbelo pronto.** Redacta en unos cuantos días, mientras el historial del chat y los recuerdos están frescos. Programa la reunión de revisión cuando se cierre el incidente.
- **Usa una plantilla.** Una forma consistente (resumen, impacto, línea de tiempo, factores contribuyentes, qué salió bien, dónde tuvimos suerte, acciones) hace que los postmortems sean más rápidos de escribir y más fáciles de comparar.
- **Incluye «dónde tuvimos suerte».** La suerte que limitó el daño es un factor contribuyente escondido; no va a estar ahí la próxima vez.
- **Ten cuidado con los [cinco porqués](https://en.wikipedia.org/wiki/Five_whys).** Preguntar «por qué» una y otra vez puede ayudar, pero una sola cadena tiende a terminar en una persona. Ramifica en varias cadenas, y prefiere las preguntas de «cómo».
- **Distingue el [análisis de causa raíz](https://en.wikipedia.org/wiki/Root_cause_analysis) del aprendizaje.** Muchas personas practicantes hoy evitan la frase «causa raíz» porque implica una sola causa. «Factores contribuyentes» es más honesto.
- **Sigue las acciones como trabajo de producto.** Ponlas en el tracker principal con prioridades. Revisa las acciones vencidas de los postmortems en una reunión regular de operaciones.
- **Lee a lo largo de los postmortems.** Cada trimestre, busca temas como cambios de configuración, certificados vencidos o alertas faltantes. De ahí salen las inversiones más grandes.
- **Celebra los buenos postmortems.** Algunos equipos destacan un «postmortem del mes». Premiar la franqueza es como se difunde la cultura.

## Usos conocidos

- Etsy publicó «Blameless PostMortems and a Just Culture» de John Allspaw en 2012 y construyó su cultura de operaciones alrededor de él.
- La práctica de SRE de Google exige postmortems para los incidentes que cumplen criterios definidos y describe el proceso en el capítulo 15 de *Site Reliability Engineering*.
- PagerDuty publica su proceso interno de postmortems y sus plantillas como una guía abierta.
- El Incident Management Handbook de Atlassian describe los postmortems sin culpa como un paso obligatorio después de los incidentes mayores.
- Muchas empresas publican informes de incidentes públicos y sin culpa sobre las caídas mayores, una práctica que también construye la confianza de los clientes.

## Patrones relacionados

- [Comando de incidentes](../comando-de-incidentes/): coordina la respuesta durante el incidente; el postmortem aprende de él después.
- [Día de simulacro](../día-de-simulacro/): ensaya fallos a propósito; sus hallazgos se escriben con el mismo formato sin culpa.
- [Manual de operaciones](../manual-de-operaciones/): un resultado común de un postmortem es un manual nuevo o mejorado.
- [Presupuesto de errores](../presupuesto-de-errores/): el consumo del presupuesto es un disparador común de una revisión y una forma de priorizar sus acciones.
- [Objetivo de nivel de servicio](../objetivo-de-nivel-de-servicio/): define qué significa «impacto visible para las personas usuarias» en los criterios de revisión.
- [Retrospectiva](../retrospectiva/): el primo del proceso de equipo; una retrospectiva revisa cómo trabajó un equipo durante una iteración, un postmortem revisa a fondo un incidente.
- [Desarrollador héroe](../desarrollador-héroe/): el antipatrón que fomentan las culturas de culpa, donde una persona parchea todo en silencio y el sistema nunca mejora.

## Referencias y lecturas adicionales

- John Allspaw, «Blameless PostMortems and a Just Culture», Etsy Code as Craft, 2012. <https://www.etsy.com/codeascraft/blameless-postmortems>
- Betsy Beyer, Chris Jones, Jennifer Petoff y Niall Richard Murphy (editores), *Site Reliability Engineering*, O'Reilly, 2016, capítulo 15, «Postmortem Culture: Learning from Failure». <https://sre.google/sre-book/postmortem-culture/>
- Betsy Beyer, Niall Richard Murphy, David K. Rensin, Kent Kawahara y Stephen Thorne (editores), *The Site Reliability Workbook*, O'Reilly, 2018, capítulo 10, «Postmortem Culture: Learning from Failure». <https://sre.google/workbook/postmortem-culture/>
- Sidney Dekker, *The Field Guide to Understanding 'Human Error'*, 3.ª edición, CRC Press, 2014. <https://www.routledge.com/The-Field-Guide-to-Understanding-Human-Error/Dekker/p/book/9781472439055>
- PagerDuty, «Postmortem Best Practices» (PagerDuty Postmortem Documentation). <https://docs.pagerduty.com/ops-guides/postmortem-best-practices>
- Atlassian, «Blameless postmortems», guías de Incident Management. <https://www.atlassian.com/incident-management/postmortem/blameless>
- Jesse Robbins, Kripa Krishnan, John Allspaw y Tom Limoncelli, «Resilience Engineering: Learning to Embrace Failure», ACM Queue, volumen 10, núm. 9, 2012. <https://queue.acm.org/detail.cfm?id=2371297>
- Wikipedia, «Just culture». <https://en.wikipedia.org/wiki/Just_culture>
- Wikipedia, «Postmortem documentation». <https://en.wikipedia.org/wiki/Postmortem_documentation>
