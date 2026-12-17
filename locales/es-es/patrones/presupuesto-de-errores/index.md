---
title: Presupuesto de errores
slug: presupuesto-de-errores
category: devops
kind: pattern
summary: Trata la falta de fiabilidad que permite tu objetivo de nivel de servicio como un presupuesto que los equipos pueden gastar en cambios y riesgo, y acordad por adelantado qué pasa cuando se agota.
aliases:
  - Política de presupuesto de errores
  - Error Budget
  - Error Budget Policy
tags:
  - site-reliability-engineering
  - reliability
  - release-management
  - alerting
related:
  - objetivo-de-nivel-de-servicio
  - señales-doradas
  - lanzamiento-canario
  - pipeline-de-despliegue
  - interruptor-de-funcionalidades
  - postmortem-sin-culpa
  - comando-de-incidentes
  - despliegue-continuo
---
# Presupuesto de errores

## Resumen

Un presupuesto de errores es la cantidad de falta de fiabilidad que permite un [Objetivo de nivel de servicio](../objetivo-de-nivel-de-servicio/): con un objetivo de disponibilidad del 99,9 %, el 0,1 % de las peticiones de la ventana pueden fallar. En lugar de tratar cada fallo como una derrota, el equipo trata ese 0,1 % como un presupuesto que gastar en entregas, experimentos y mantenimiento planificado. Una política escrita del presupuesto de errores dice qué cambia cuando el presupuesto está casi o del todo gastado, por lo general frenar o congelar las entregas arriesgadas hasta que la fiabilidad se recupere.

## También conocido como

Política de presupuesto de errores (Error Budget Policy), cuando se refiere al acuerdo sobre qué hacer conforme se consume el presupuesto.

## Intención

Convertir el conflicto entre entregar funcionalidades y mantener fiable un servicio en una regla compartida y cuantitativa, para que los equipos vayan rápido mientras el servicio está sano y pasen al trabajo de fiabilidad, de forma automática y sin negociar, cuando las personas usuarias se están viendo afectadas.

## Problema

Un servicio de vídeo por suscripción tiene un equipo de producto que quiere entregar cada día y un equipo de plataforma que carga con la guardia. Después de un mes difícil con tres caídas, el equipo de plataforma pide congelar las entregas. Producto se resiste: las caídas las causó la infraestructura, no las funcionalidades, y los objetivos del trimestre dependen de entregar. Un vicepresidente toma la decisión, y ambos equipos sienten que fue arbitraria. Al mes siguiente la discusión se repite con los papeles invertidos: el servicio lleva semanas perfectamente estable, y aun así un responsable de entregas nervioso insiste en un periodo de prueba de dos días para cada cambio.

El desacuerdo no es realmente sobre hechos. Ambos equipos quieren que las personas usuarias estén contentas. Lo que les falta es una respuesta compartida a «¿cuánta falta de fiabilidad es aceptable, y cuánta hemos usado?». Sin ella, cada decisión de entrega es una negociación guiada por quien se sienta más fuerte esa semana, y la fiabilidad o se protege de más (frenando a todos) o se protege de menos (hasta la siguiente gran caída).

## Contexto y fuerzas

- **El cambio es la principal fuente de caídas.** Una gran parte de los incidentes de producción vienen después de un despliegue o de un cambio de configuración, así que el ritmo de entregas y la fiabilidad están ligados.
- **Algo de falta de fiabilidad es aceptable.** Las personas usuarias rara vez notan la diferencia entre el 99,99 % y el 99,999 %, y el coste del nueve adicional es grande. El capítulo «Embracing Risk» del libro de SRE introduce el presupuesto de errores justamente por esta razón.
- **Los incentivos divergen.** A quienes desarrollan se les recompensa por las funcionalidades, a quienes operan por la estabilidad. Una métrica compartida los vuelve a alinear.
- **Las decisiones deben tomarse antes de la crisis.** Las políticas acordadas a la mitad de una caída están moldeadas por el miedo y la jerarquía.
- **No todos los fallos son autoinfligidos.** Las caídas de dependencias, los incidentes del proveedor de nube y los picos de tráfico también gastan el presupuesto.
- **Las alertas necesitan un sentido de urgencia.** Un parpadeo de un minuto y una fuga lenta y constante importan ambos, pero en escalas de tiempo distintas.

## Solución

Calcula el presupuesto de errores a partir del SLO, sigue cuánto se ha consumido a lo largo de la ventana del SLO y asocia una política escrita a los umbrales.

La aritmética es sencilla. Si el objetivo es `SLO` (por ejemplo 0,999), el presupuesto es `1 - SLO` de los eventos válidos de la ventana. Con 50 millones de peticiones de checkout en 30 días, un objetivo del 99,9 % permite 50 000 peticiones fallidas. Para un SLO de disponibilidad basado en tiempo, el 99,9 % en 30 días permite unos 43 minutos de indisponibilidad total.

Los participantes son:

- **SLO**: el objetivo y la ventana de los que se deriva el presupuesto.
- **Rastreador del presupuesto**: calcula de forma continua el presupuesto consumido y el restante a partir del SLI.
- **Alertas por tasa de consumo**: la tasa de consumo es lo rápido que se gasta el presupuesto en relación con la tasa que lo agotaría exactamente al final de la ventana. Una tasa de consumo de 1 usa todo el presupuesto en exactamente una ventana; una tasa de consumo de 14,4 agota un presupuesto de 30 días en unos dos días. El *Site Reliability Workbook* recomienda llamar a alguien ante tasas de consumo altas medidas en una ventana larga y en una corta a la vez, y abrir tickets para los consumos lentos.
- **Política del presupuesto de errores**: un documento firmado por la persona dueña del producto, el equipo de desarrollo y el equipo de SRE u operaciones. Establece qué pasa en ciertos umbrales: por ejemplo, cuando el presupuesto se agota, solo se entregan correcciones críticas y parches de seguridad hasta que se recupere, y se requiere un postmortem para cualquier incidente individual que haya consumido más de una quinta parte de él.
- **Barrera de entrega**: automatización en el [Pipeline de despliegue](../pipeline-de-despliegue/) que lee el presupuesto restante y hace cumplir la política.
- **Ruta de escalado**: quién decide cuando los equipos no se ponen de acuerdo sobre cómo aplicar la política.

El presupuesto no es un objetivo que gastar. Un equipo que termina cada ventana con la mayor parte de su presupuesto sin usar puede permitirse el lujo de entregar más rápido, ejecutar experimentos más arriesgados o reconsiderar si su SLO es demasiado holgado.

## Estructura

```mermaid
flowchart TB
    SLI["SLI: good / valid events"] --> Tracker[Budget tracker]
    SLO["SLO 99.9% over 30 days"] --> Tracker
    Tracker --> Burn{Burn rate}
    Burn -->|">= 14.4 over 1 h and 5 min"| Page[Page on-call]
    Burn -->|">= 6 over 6 h and 30 min"| Page
    Burn -->|">= 1 over 3 days and 6 h"| Ticket[Open a ticket]
    Tracker --> Remaining{Budget remaining}
    Remaining -->|"> 0"| Ship[Normal releases]
    Remaining -->|"<= 0"| Freeze[Policy: critical fixes only]
    Freeze --> Work[Reliability work prioritized]
```

El rastreador combina el SLI con el SLO para calcular dos cosas. La tasa de consumo, sobre ventanas largas y cortas emparejadas, alimenta las alertas: los consumos rápidos llaman a alguien, los lentos abren un ticket. El presupuesto restante alimenta la política: mientras quede presupuesto, las entregas fluyen con normalidad; cuando se gasta, la barrera de entrega permite solo los cambios exentos y las prioridades del equipo se mueven a la fiabilidad hasta que la ventana móvil se recupere.

## Ejemplo

El TypeScript de abajo implementa las dos mitades del patrón para un servicio de checkout: alertas de múltiples ventanas y múltiples tasas de consumo con los umbrales del *Site Reliability Workbook*, y una barrera de entrega que aplica la política del presupuesto de errores del equipo.

```typescript
interface WindowCounts { valid: number; bad: number }

interface CountsSource {
  // Counts of valid and bad events for the last N minutes.
  counts(service: string, minutes: number): Promise<WindowCounts>;
}

interface BurnRule {
  severity: "page" | "ticket";
  longMinutes: number;
  shortMinutes: number;
  burnRate: number;
}

// Thresholds for a 30-day window: 2% of budget in 1 hour, 5% in 6 hours, 10% in 3 days.
const burnRules: readonly BurnRule[] = [
  { severity: "page", longMinutes: 60, shortMinutes: 5, burnRate: 14.4 },
  { severity: "page", longMinutes: 360, shortMinutes: 30, burnRate: 6 },
  { severity: "ticket", longMinutes: 4_320, shortMinutes: 360, burnRate: 1 },
];

export class ErrorBudget {
  private readonly allowedErrorRate: number;

  constructor(
    private readonly service: string,
    objective: number,
    private readonly windowMinutes: number,
    private readonly source: CountsSource,
  ) {
    if (objective <= 0 || objective >= 1) throw new Error("objective must be between 0 and 1");
    this.allowedErrorRate = 1 - objective;
  }

  async burnRate(minutes: number): Promise<number> {
    const { valid, bad } = await this.source.counts(this.service, minutes);
    if (valid === 0) return 0;
    return bad / valid / this.allowedErrorRate;
  }

  // Fraction of the window's budget still unused; negative when overspent.
  async remaining(): Promise<number> {
    const { valid, bad } = await this.source.counts(this.service, this.windowMinutes);
    const allowed = valid * this.allowedErrorRate;
    return allowed === 0 ? 1 : 1 - bad / allowed;
  }

  // Both windows must exceed the threshold: the long one proves the burn is
  // significant, the short one proves it is still happening.
  async firingAlerts(): Promise<BurnRule[]> {
    const firing: BurnRule[] = [];
    for (const rule of burnRules) {
      const [long, short] = await Promise.all([this.burnRate(rule.longMinutes), this.burnRate(rule.shortMinutes)]);
      if (long >= rule.burnRate && short >= rule.burnRate) firing.push(rule);
    }
    return firing;
  }
}
```

La barrera de entrega se ejecuta como un paso del pipeline antes del despliegue a producción. Codifica la política que firmaron los equipos, incluidas las excepciones, así que la decisión es la misma a las 15:00 de un martes que a las 18:00 del viernes antes de un lanzamiento.

```typescript
type ChangeKind = "feature" | "refactor" | "bug-fix" | "security" | "reliability";

interface ReleaseRequest { service: string; version: string; kind: ChangeKind; linkedIncident?: string }
interface GateDecision { allowed: boolean; reason: string }

const exemptWhenExhausted: ReadonlySet<ChangeKind> = new Set(["security", "reliability"]);

async function releaseGate(budget: ErrorBudget, request: ReleaseRequest): Promise<GateDecision> {
  const [remaining, alerts] = await Promise.all([budget.remaining(), budget.firingAlerts()]);
  const paging = alerts.some((a) => a.severity === "page");

  if (paging && !exemptWhenExhausted.has(request.kind)) {
    return { allowed: false, reason: "Budget is burning fast right now; only security and reliability fixes may ship." };
  }
  if (remaining <= 0 && !exemptWhenExhausted.has(request.kind)) {
    const fixesIncident = request.kind === "bug-fix" && request.linkedIncident !== undefined;
    if (!fixesIncident) {
      return { allowed: false, reason: `Error budget exhausted (${Math.round(remaining * 100)}%); see the error budget policy.` };
    }
  }
  return { allowed: true, reason: `Budget remaining: ${Math.round(remaining * 100)}%` };
}

declare const metrics: CountsSource;

const checkoutBudget = new ErrorBudget("checkout", 0.999, 30 * 24 * 60, metrics);
const decision = await releaseGate(checkoutBudget, { service: "checkout", version: "2024.11.3", kind: "feature" });
if (!decision.allowed) {
  console.error(decision.reason);
  process.exitCode = 1; // fail the pipeline step
}
```

La regla de los tickets usa una tasa de consumo de 1 durante tres días: a ese ritmo el presupuesto se acaba justo al final de la ventana, lo que merece atención en horario laboral pero no una llamada en la noche.

## Cuándo usarlo

- Tienes un SLO significativo en el que están de acuerdo las partes interesadas, y quieres que guíe las decisiones en lugar de solo los paneles.
- Desarrollo y operaciones discrepan una y otra vez sobre el ritmo de entregas, los congelamientos o las prioridades.
- Las alertas de guardia son ruidosas, y quieres llamar a alguien solo cuando la fiabilidad visible para las personas usuarias de verdad está en riesgo.
- Despliegas con frecuencia y quieres un freno automático basado en una política cuando los cambios empiezan a afectar a las personas usuarias.
- Necesitas justificar con evidencia la inversión en fiabilidad, o la reducción de procesos.

## Cuándo no usarlo

- Antes de tener un SLI creíble. Un presupuesto calculado a partir de una métrica que no refleja a las personas usuarias hace cumplir el comportamiento equivocado con mucha seguridad.
- Cuando la dirección no va a respetar la política. Si el primer presupuesto agotado se ignora por un lanzamiento, la política es puro teatro; arregla primero el acuerdo.
- Para los servicios con tan poco tráfico que una sola petición fallida acaba con el presupuesto. Usa ventanas más largas, añade servicios o apóyate en la [Monitorización sintética](../monitorización-sintética/) antes de imponer una barrera.
- Para los sistemas críticos para la seguridad donde un «presupuesto» de fallos no es aceptable, como los dispositivos médicos o el control de vuelo. Esos necesitan otros métodos de aseguramiento.
- Como arma entre equipos. Si el presupuesto se usa para asignar culpas en lugar de para tomar decisiones, rompe la cultura del [Postmortem sin culpa](../postmortem-sin-culpa/) de la que depende.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Reemplaza los debates de entregas guiados por opiniones con una regla acordada de antemano | Vale solo tanto como el SLI y el SLO de los que se deriva |
| Alinea los incentivos de desarrollo y operaciones alrededor del impacto en las personas usuarias | Los congelamientos pueden detener funcionalidades importantes cuando causas externas gastan el presupuesto |
| Premia la fiabilidad con libertad para entregar | Requiere apoyo de la dirección para sobrevivir al primer choque con una fecha límite |
| Las alertas por tasa de consumo llaman a alguien por impacto real en las personas usuarias y reducen el ruido | Las matemáticas de la tasa de consumo y las alertas de múltiples ventanas son más difíciles de entender que las alertas de umbral |
| Hace visible el coste de los incidentes en una moneda común | Los equipos pueden manipular el SLI para proteger su presupuesto |

La tensión central está entre la regla y el criterio. El valor de un presupuesto de errores viene de su naturaleza automática y acordada de antemano: nadie tiene que ganar una discusión para frenar. Pero las situaciones reales incluyen caídas causadas por un proveedor de nube, un lanzamiento atado a un contrato o un presupuesto agotado por un solo pico de tráfico inusual. Una buena política gestiona esto nombrando sus excepciones por adelantado (por ejemplo, si las caídas de terceros cuentan, y quién puede conceder una excepción de una sola vez) y llevando un registro de cada excepción, para que las anulaciones frecuentes se hagan visibles y disparen una revisión del SLO o de la política.

## Notas de implementación

- **Escribe la política y consigue que se firme.** El *Site Reliability Workbook* incluye un ejemplo de política de presupuesto de errores que cubre objetivos, no objetivos, umbrales, gestión de caídas y escalado. Adáptalo en lugar de inventar una bajo presión.
- **Decide qué gasta el presupuesto.** La mayoría de los equipos cuentan todos los fallos visibles para las personas usuarias, sea cual sea la causa, porque a las personas usuarias no les importa de quién fue la culpa. Algunos excluyen las caídas declaradas de las dependencias; cualquiera de las dos opciones está bien si queda por escrito.
- **Usa alertas de múltiples ventanas y múltiples tasas de consumo.** Un solo umbral o llama a alguien demasiado tarde en las caídas rápidas o con demasiada frecuencia en las fugas lentas. Emparejar una ventana larga con una corta también hace que las alertas se restablezcan rápido una vez que se corrige el problema.
- **Haz específicos los congelamientos.** «Congela todos los cambios» puede bloquear justo las correcciones que necesitas. Exenta los parches de seguridad, el trabajo de fiabilidad y las reversiones.
- **Alimenta con el presupuesto la entrega progresiva.** Un [Lanzamiento canario](../lanzamiento-canario/) o un despliegue con [Interruptor de funcionalidades](../interruptor-de-funcionalidades/) que consume el presupuesto de forma medible más rápido que la línea base debería detenerse automáticamente.
- **Revisa el consumo en las retrospectivas.** Observa qué incidentes y qué tipos de cambio consumieron más presupuesto, e invierte ahí.
- **Vigila el presupuesto sin usar.** Terminar cada ventana con casi todo el presupuesto restante sugiere que el SLO es demasiado holgado, o que el equipo está siendo demasiado cauteloso y podría entregar más rápido.
- **Gestiona de forma explícita el mantenimiento planificado.** O prográmalo para gastar el presupuesto de forma deliberada o exclúyelo en la definición del SLI, pero no lo dejes ambiguo.

## Usos conocidos

- El SRE de Google introdujo los presupuestos de errores para equilibrar la velocidad de lanzamientos frente a la fiabilidad, como se describe en el libro y el workbook de *Site Reliability Engineering*.
- Google Cloud Monitoring, Datadog, Grafana y otros productos de observabilidad muestran el consumo del presupuesto de errores y admiten alertas por tasa de consumo sobre los SLO.
- Las herramientas de SLO de código abierto como Sloth y Pyrra generan reglas de alerta de Prometheus de múltiples ventanas y múltiples tasas de consumo a partir de las definiciones de los SLO.
- Muchas organizaciones que adoptan las prácticas de SRE publican políticas internas de presupuesto de errores basadas en el ejemplo del workbook.

## Patrones relacionados

- [Objetivo de nivel de servicio](../objetivo-de-nivel-de-servicio/): define el objetivo; el presupuesto de errores es el faltante permitido y la política para gastarlo.
- [Señales doradas](../señales-doradas/): los errores y la latencia son las señales habituales cuyos presupuestos se siguen.
- [Pipeline de despliegue](../pipeline-de-despliegue/): el lugar natural para hacer cumplir la política como barrera de entrega.
- [Despliegue continuo](../despliegue-continuo/): los presupuestos de errores permiten que los equipos sigan desplegando de forma continua con un freno automático.
- [Lanzamiento canario](../lanzamiento-canario/): limita cuánto presupuesto puede consumir una entrega mala antes de que se detenga.
- [Interruptor de funcionalidades](../interruptor-de-funcionalidades/): te permite apagar una funcionalidad que consume el presupuesto sin volver a desplegar.
- [Comando de incidentes](../comando-de-incidentes/): un consumo rápido a menudo dispara una respuesta formal a incidentes.
- [Postmortem sin culpa](../postmortem-sin-culpa/): las políticas comúnmente lo exigen para los incidentes que consumen una parte grande del presupuesto.

## Referencias y lecturas adicionales

- Betsy Beyer, Chris Jones, Jennifer Petoff y Niall Richard Murphy (editores), *Site Reliability Engineering: How Google Runs Production Systems*, O'Reilly, 2016, capítulo 3, «Embracing Risk». <https://sre.google/sre-book/embracing-risk/>
- El mismo libro, capítulo 4, «Service Level Objectives». <https://sre.google/sre-book/service-level-objectives/>
- Betsy Beyer, Niall Richard Murphy, David K. Rensin, Kent Kawahara y Stephen Thorne (editores), *The Site Reliability Workbook: Practical Ways to Implement SRE*, O'Reilly, 2018, capítulo 5, «Alerting on SLOs». <https://sre.google/workbook/alerting-on-slos/>
- El mismo workbook, apéndice «Example Error Budget Policy». <https://sre.google/workbook/error-budget-policy/>
- El mismo workbook, capítulo 2, «Implementing SLOs». <https://sre.google/workbook/implementing-slos/>
- Alex Hidalgo, *Implementing Service Level Objectives: A Practical Guide to SLIs, SLOs, and Error Budgets*, O'Reilly, 2020.
- Blog de Google Cloud, «SRE fundamentals: SLAs vs SLOs vs SLIs». <https://cloud.google.com/blog/products/devops-sre/sre-fundamentals-slis-slas-and-slos>
- Wikipedia, «Site reliability engineering». <https://en.wikipedia.org/wiki/Site_reliability_engineering>
