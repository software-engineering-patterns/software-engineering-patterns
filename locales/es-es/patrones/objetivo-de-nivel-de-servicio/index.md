---
title: Objetivo de nivel de servicio
slug: objetivo-de-nivel-de-servicio
category: devops
kind: pattern
summary: Fija un objetivo explícito y medible de qué tan confiable debe ser un servicio desde el punto de vista de sus personas usuarias, y usa ese objetivo para decidir cuándo va primero el trabajo de confiabilidad.
aliases:
  - SLO
  - Service Level Objective
tags:
  - site-reliability-engineering
  - observability
  - reliability
  - alerting
related:
  - presupuesto-de-errores
  - señales-doradas
  - monitoreo-sintético
  - métricas-de-aplicación
  - manual-de-operaciones
  - postmortem-sin-culpa
  - comando-de-incidentes
  - lanzamiento-canario
---
# Objetivo de nivel de servicio

## Resumen

Un objetivo de nivel de servicio (SLO, por sus siglas en inglés) es un valor meta para un aspecto medido del comportamiento de un servicio que les importa a las personas usuarias, como «el 99.9% de las peticiones de checkout tienen éxito en 28 días móviles» o «el 99% de las peticiones de búsqueda responden en menos de 300 milisegundos». La medición es el indicador de nivel de servicio (SLI); el objetivo es la línea por encima de la que se prometen mantenerse. Los SLO reemplazan las metas vagas como «alta disponibilidad» y las discusiones sobre cada alerta con un número que producto e ingeniería acordaron por adelantado.

## También conocido como

SLO. Los términos estrechamente relacionados son el indicador de nivel de servicio (SLI), que es la métrica, y el [acuerdo de nivel de servicio](https://en.wikipedia.org/wiki/Service-level_agreement) (SLA), que es un contrato con consecuencias cuando no se cumple.

## Intención

Definir la confiabilidad en términos de la experiencia de las personas usuarias, medirla de forma continua y darle a la organización un umbral compartido y cuantitativo de «lo bastante confiable», para que las decisiones sobre alertas, velocidad de entrega y prioridades de ingeniería se sigan de los datos y no de las opiniones.

## Problema

Una plataforma de pagos tiene doscientas alertas. Algunas se disparan con CPU arriba del 80%, otras con cualquier respuesta `5xx`, otras con la profundidad de una cola. A la persona ingeniera de guardia la llaman varias veces cada noche, sobre todo por cosas que se resuelven solas. Mientras tanto, el equipo de producto se queja de que «la API se siente inestable», pero nadie puede decir si va mejorando o empeorando. Cuando el equipo de plataforma pide un trimestre para pagar deuda de confiabilidad, la dirección pregunta qué tan confiable es el servicio ahora y qué tan confiable necesita ser. Nadie tiene una respuesta más allá de «nunca debería caerse».

«Nunca caerse» no es una meta, es un deseo. Cada nueve adicional de [disponibilidad](https://en.wikipedia.org/wiki/Availability) cuesta mucho más que el anterior: regiones redundantes, entregas más lentas y cuidadosas, más carga de guardia. A partir de cierto punto, las personas usuarias no notan la diferencia, porque sus propias redes, sus dispositivos y otras dependencias fallan con más frecuencia que tu servicio. Sin un objetivo explícito, los equipos o gastan de más en una confiabilidad que nadie nota o gastan de menos hasta que una gran caída fuerza el tema, y las alertas miden síntomas de las máquinas y no el dolor de las personas usuarias.

## Contexto y fuerzas

- **Las personas usuarias juzgan el servicio, no sus partes.** A una persona usuaria no le importa que el CPU de una réplica esté alto; le importa si su pago pasó, y qué tan rápido.
- **La confiabilidad perfecta es el objetivo equivocado.** Cada nueve adicional cuesta más y hace más lenta la entrega de funcionalidades. El capítulo «Embracing Risk» del libro de SRE argumenta que el 100% casi nunca es el objetivo de confiabilidad correcto.
- **La confiabilidad y la velocidad compiten.** Cada cambio arriesga romper algo. Un equipo necesita una forma de decidir cuánto riesgo es aceptable en este momento.
- **Las métricas son baratas; las métricas significativas no.** Es fácil recolectar miles de series de tiempo y difícil elegir las pocas que reflejan la satisfacción de las personas usuarias.
- **Distintas personas usuarias necesitan cosas distintas.** El checkout interactivo necesita baja latencia; los lotes nocturnos de liquidación necesitan completitud y frescura.
- **Los objetivos deben acordarse.** Un SLO en el que solo creen quienes ingenian se ignorará la primera vez que choque con una fecha de lanzamiento.

## Solución

Para cada servicio, elige un número pequeño de SLI que sigan lo que viven las personas usuarias, fija un objetivo para cada uno sobre una ventana de tiempo, mídelos de forma continua y actúa según el resultado.

La forma recomendada de un SLI es una proporción de eventos buenos entre eventos válidos, expresada como porcentaje, que el *Site Reliability Workbook* usa de principio a fin:

- **Disponibilidad**: peticiones exitosas entre peticiones válidas.
- **Latencia**: peticiones más rápidas que un umbral entre peticiones válidas. Usa umbrales sobre [percentiles](https://en.wikipedia.org/wiki/Percentile), no promedios, porque los promedios esconden la cola lenta.
- **Frescura**: lecturas que devuelven datos actualizados en los últimos N minutos, entre todas las lecturas.
- **Corrección** o **completitud**: registros procesados correctamente entre registros procesados, para los pipelines.

Los participantes son:

- **Especificación del SLI**: qué cuenta como un evento bueno y un evento válido, en lenguaje sencillo. Por ejemplo, «una petición a la API de checkout es buena si devuelve un estado que no sea `5xx` en menos de 500 ms; las verificaciones de salud y las peticiones de las pruebas de carga internas no son válidas».
- **Implementación del SLI**: dónde se mide: logs del balanceador de carga, métricas de la aplicación, telemetría del lado del cliente o sondas de [Monitoreo sintético](../monitoreo-sintético/). Medir más cerca de la persona usuaria es más preciso y por lo general más difícil.
- **Objetivo y ventana**: la meta (99.9%) y el periodo al que aplica, por lo general 28 o 30 días móviles.
- **Partes interesadas y política**: la persona dueña del producto, el equipo del servicio y a menudo el equipo de guardia acuerdan el objetivo y lo que pasa cuando no se cumple. Ese acuerdo es la política del [Presupuesto de errores](../presupuesto-de-errores/).
- **Informes y alertas**: los tableros muestran el cumplimiento a lo largo de la ventana; las alertas se disparan cuando el servicio está consumiendo demasiado rápido su falta de confiabilidad permitida.

Un SLO se ubica entre el SLI y cualquier SLA. El SLA es un contrato externo con reembolsos o penalizaciones, y debería ser más holgado que el SLO interno, para que notes y reacciones antes de deberles dinero a los clientes.

## Estructura

```mermaid
flowchart LR
    Users[User requests] --> LB[Load balancer and services]
    LB --> Events[(Request events: status, latency)]
    Events --> SLI["SLI: good events / valid events"]
    SLO["SLO: 99.9% over 28 days"] --> Eval{Attainment vs objective}
    SLI --> Eval
    Eval --> Dash[Dashboards and reports]
    Eval --> Alerts[Burn-rate alerts]
    Eval --> Policy[Error budget policy]
    Policy --> Decisions[Release pace and priorities]
```

Los eventos de las peticiones fluyen del camino de atención a un sistema de métricas. El SLI se calcula como una proporción sobre la ventana y se compara con el objetivo. La comparación alimenta a tres consumidores: tableros y informes para las personas, alertas para la guardia y la política del presupuesto de errores, que convierte el número en decisiones sobre las entregas y las prioridades.

## Ejemplo

Definir los SLO como código los mantiene revisables, versionados y consistentes entre los tableros y las alertas. El TypeScript de abajo declara los SLO de una API de pagos, calcula los SLI a partir de contadores por minuto y reporta el cumplimiento y el presupuesto restante. En producción, los contadores vendrían de tu backend de métricas; aquí son un arreglo en memoria para mantener visible la lógica.

```typescript
type SliKind = "availability" | "latency";

interface SloDefinition {
  id: string;
  service: string;
  description: string;
  kind: SliKind;
  objective: number;        // for example 0.999
  windowDays: number;       // rolling window
  latencyThresholdMs?: number;
}

// One row per minute, as exported by the metrics pipeline.
interface MinuteCounters {
  minute: Date;
  validRequests: number;    // excludes health checks and synthetic load tests
  serverErrors: number;     // 5xx responses and timeouts
  fasterThan: Record<number, number>; // threshold in ms -> requests under it
}

interface SloReport {
  sloId: string;
  sli: number;
  objective: number;
  met: boolean;
  goodEvents: number;
  validEvents: number;
  budgetRemaining: number;  // fraction of allowed bad events still unused, may go negative
}

const paymentSlos: readonly SloDefinition[] = [
  {
    id: "payments-create-availability",
    service: "payments-api",
    description: "POST /payments returns a non-5xx response",
    kind: "availability",
    objective: 0.999,
    windowDays: 28,
  },
  {
    id: "payments-create-latency",
    service: "payments-api",
    description: "POST /payments completes within 500 ms",
    kind: "latency",
    objective: 0.99,
    windowDays: 28,
    latencyThresholdMs: 500,
  },
];

function goodEvents(slo: SloDefinition, row: MinuteCounters): number {
  if (slo.kind === "availability") return row.validRequests - row.serverErrors;
  const threshold = slo.latencyThresholdMs;
  if (threshold === undefined) throw new Error(`${slo.id}: latency SLO needs a threshold`);
  return row.fasterThan[threshold] ?? 0;
}

export function evaluate(slo: SloDefinition, rows: readonly MinuteCounters[], now: Date): SloReport {
  const windowStart = now.getTime() - slo.windowDays * 24 * 60 * 60 * 1000;
  let good = 0;
  let valid = 0;
  for (const row of rows) {
    if (row.minute.getTime() < windowStart || row.minute > now) continue;
    good += goodEvents(slo, row);
    valid += row.validRequests;
  }
  // No traffic means no evidence of unreliability.
  const sli = valid === 0 ? 1 : good / valid;
  const allowedBad = (1 - slo.objective) * valid;
  const actualBad = valid - good;
  return {
    sloId: slo.id,
    sli,
    objective: slo.objective,
    met: sli >= slo.objective,
    goodEvents: good,
    validEvents: valid,
    budgetRemaining: allowedBad === 0 ? 1 : 1 - actualBad / allowedBad,
  };
}
```

Un trabajo semanal evalúa cada SLO y publica un informe corto en el canal del equipo. Las mismas definiciones alimentan las reglas de alerta, así que el informe y el localizador nunca discrepan sobre lo que significa «confiable».

```typescript
declare function loadMinuteCounters(service: string, days: number): Promise<MinuteCounters[]>;
declare function postToChannel(channel: string, text: string): Promise<void>;

const pct = (x: number, digits = 3) => `${(x * 100).toFixed(digits)}%`;

async function weeklySloReport(): Promise<void> {
  const now = new Date();
  const rows = await loadMinuteCounters("payments-api", 28);
  const lines = paymentSlos.map((slo) => {
    const r = evaluate(slo, rows, now);
    const status = r.met ? "OK" : "MISSED";
    return `${status} ${slo.description}: ${pct(r.sli)} vs ${pct(r.objective, 1)}, budget left ${pct(r.budgetRemaining, 0)}`;
  });
  await postToChannel("#payments-reliability", ["Payments SLOs, last 28 days", ...lines].join("\n"));
}

await weeklySloReport();
// OK POST /payments returns a non-5xx response: 99.962% vs 99.9%, budget left 62%
// MISSED POST /payments completes within 500 ms: 98.870% vs 99.0%, budget left -13%
```

La salida cuenta una historia clara: el servicio está lo bastante disponible, pero es demasiado lento, y el presupuesto de latencia se agotó. Según la política del presupuesto de errores del equipo, la principal prioridad del siguiente sprint es el trabajo de latencia, y eso se acordó antes de que nadie supiera qué SLO no se iba a cumplir.

## Cuándo usarlo

- Un servicio tiene personas usuarias (personas u otros servicios) cuya experiencia puedes definir y medir.
- Los equipos discuten si debe ir primero el trabajo de confiabilidad o el de funcionalidades, y necesitan una forma acordada de decidir.
- La guardia está sobrecargada por alertas sobre causas (CPU, memoria, profundidad de colas) y quieres alertar sobre síntomas visibles para las personas usuarias.
- Ofreces un SLA o dependes de uno y necesitas un objetivo interno de alerta temprana más estricto que el contrato.
- Estás adoptando la entrega progresiva y necesitas una barrera de entrega como «no continúes un [Lanzamiento canario](../lanzamiento-canario/) si afecta el SLI».

## Cuándo no usarlo

- Para un prototipo o una herramienta interna con un puñado de personas usuarias y todavía sin expectativas de confiabilidad. Vigílalo de forma informal y define los SLO cuando importe.
- Cuando nadie va a actuar según el resultado. Un SLO sin una política y sin un equipo que la respete es un tablero, no un objetivo.
- Cuando todavía no puedes medir nada cercano a la experiencia de las personas usuarias. Arregla primero la instrumentación, empezando por las [Señales doradas](../señales-doradas/); un SLO sobre el uso de CPU es una alerta basada en causas con un nombre nuevo.
- Como contrato con los clientes. Eso es un SLA, con términos legales y financieros; conserva el SLO como el objetivo interno más estricto.
- Para cada métrica que tengas. Más de unos cuantos SLO por recorrido de las personas usuarias diluye la atención y hace imposible aplicar la política.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Les da a producto e ingeniería una sola definición compartida de «lo bastante confiable» | Elegir buenos SLI y objetivos requiere esfuerzo real e iteración |
| Enfoca las alertas en síntomas visibles para las personas usuarias, reduciendo el ruido | Un SLI mal elegido puede estar en verde mientras las personas usuarias sufren |
| Hace visibles y comparables en el tiempo las tendencias de confiabilidad | Requiere una medición confiable cerca de la persona usuaria |
| Justifica con datos la inversión en confiabilidad | Los objetivos se pueden volver políticos, fijados para verse bien en lugar de reflejar a las personas usuarias |
| Permite a los equipos ir más rápido cuando el servicio está sano | Las ventanas móviles reaccionan lento; una gran caída afecta el número durante semanas |

La tensión central está entre la precisión y el significado. Los SLI más fáciles de medir, como las tasas de éxito del lado del servidor, son los más lejanos a la persona usuaria, y los más significativos, como el éxito de los recorridos del lado del cliente, son los más difíciles de medir de forma confiable. El objetivo mismo tiene la misma tensión: fíjalo demasiado alto y congelas el desarrollo sin ningún beneficio para las personas usuarias; fíjalo demasiado bajo y las personas usuarias se van antes de que el número se ponga en rojo. Empieza con un SLI que puedas medir hoy y un objetivo cercano al rendimiento actual, y luego ajusta ambos conforme aprendas lo que de verdad notan las personas usuarias.

## Notas de implementación

- **Parte del rendimiento actual.** Mide durante unas semanas y luego fija el objetivo un poco por debajo de lo que logras, a menos que las personas usuarias estén claramente insatisfechas ahora. El *Site Reliability Workbook* recomienda iterar en lugar de angustiarse por el primer número.
- **Escribe primero la especificación en lenguaje sencillo.** «Un evento bueno es...» resuelve discusiones que los tableros no pueden.
- **Prefiere ventanas móviles para operar y ventanas de calendario para reportar.** Una ventana móvil de 28 días siempre contiene cuatro de cada día de la semana, lo que evita los artefactos de la estacionalidad semanal.
- **Excluye lo que no es tráfico de personas usuarias.** Las verificaciones de salud, las pruebas de carga y las verificaciones sintéticas distorsionan la proporción. Decide de forma explícita si los errores del cliente (`4xx`) se excluyen o cuentan como buenos.
- **Cuidado con el tráfico bajo.** Con cien peticiones al día, una sola falla es una caída del 1%. Usa ventanas más largas, agrega servicios relacionados o suma tráfico sintético.
- **Alerta sobre la tasa de consumo, no sobre las bajadas del SLI.** Llama a alguien cuando el presupuesto se esté consumiendo lo bastante rápido para agotarse pronto. La página de [Presupuesto de errores](../presupuesto-de-errores/) cubre la aritmética.
- **Revisa los SLO con regularidad.** Revisa los objetivos cada trimestre y después de los incidentes grandes. Un SLO incumplido es una entrada natural para un [Postmortem sin culpa](../postmortem-sin-culpa/).
- **Mantenlos como código.** Varias herramientas te permiten declarar los SLO en YAML o en código y generar reglas de registro, tableros y alertas a partir de la misma fuente.

## Usos conocidos

- La organización de SRE de Google usa los SLO y los presupuestos de errores para gobernar el equilibrio entre los lanzamientos y la confiabilidad, como se describe en los libros de SRE.
- Google Cloud Monitoring, Datadog, Dynatrace, New Relic y Grafana ofrecen definiciones de SLO y alertas por tasa de consumo como funcionalidades del producto.
- El Azure Well-Architected Framework de Microsoft recomienda definir objetivos de confiabilidad y modelos de salud alrededor de los flujos de las personas usuarias.
- Los proyectos de código abierto como Sloth y Pyrra generan reglas de registro y de alerta de Prometheus a partir de especificaciones de SLO, y el proyecto OpenSLO define un formato de especificación de SLO neutral respecto al proveedor.

## Patrones relacionados

- [Presupuesto de errores](../presupuesto-de-errores/): la falta de confiabilidad permitida que implica un SLO, más la política para gastarla; el SLO y el presupuesto son dos caras de un solo acuerdo.
- [Señales doradas](../señales-doradas/): buenos puntos de partida para los SLI, sobre todo los errores y la latencia.
- [Monitoreo sintético](../monitoreo-sintético/): una fuente de datos de SLI para los servicios de poco tráfico y los caminos externos.
- [Métricas de aplicación](../métricas-de-aplicación/): la instrumentación a partir de la cual se calculan los SLI.
- [Lanzamiento canario](../lanzamiento-canario/): compara el SLI del canario con la línea base para decidir si seguir.
- [Manual de operaciones](../manual-de-operaciones/): cada alerta basada en un SLO debería enlazar a uno que explique cómo responder.
- [Comando de incidentes](../comando-de-incidentes/): un SLO que se consume rápido a menudo es el disparador para declarar un incidente.
- [Postmortem sin culpa](../postmortem-sin-culpa/): un incumplimiento importante de un SLO es un disparador común de un postmortem.

## Referencias y lecturas adicionales

- Betsy Beyer, Chris Jones, Jennifer Petoff y Niall Richard Murphy (editores), *Site Reliability Engineering: How Google Runs Production Systems*, O'Reilly, 2016, capítulo 4, «Service Level Objectives». <https://sre.google/sre-book/service-level-objectives/>
- El mismo libro, capítulo 3, «Embracing Risk». <https://sre.google/sre-book/embracing-risk/>
- Betsy Beyer, Niall Richard Murphy, David K. Rensin, Kent Kawahara y Stephen Thorne (editores), *The Site Reliability Workbook: Practical Ways to Implement SRE*, O'Reilly, 2018, capítulo 2, «Implementing SLOs». <https://sre.google/workbook/implementing-slos/>
- El mismo workbook, capítulo 5, «Alerting on SLOs». <https://sre.google/workbook/alerting-on-slos/>
- Alex Hidalgo, *Implementing Service Level Objectives: A Practical Guide to SLIs, SLOs, and Error Budgets*, O'Reilly, 2020.
- Blog de Google Cloud, «SRE fundamentals: SLAs vs SLOs vs SLIs». <https://cloud.google.com/blog/products/devops-sre/sre-fundamentals-slis-slas-and-slos>
- Microsoft, «Architecture strategies for defining reliability targets», Azure Well-Architected Framework. <https://learn.microsoft.com/en-us/azure/well-architected/reliability/metrics>
- Wikipedia, «Service-level objective». <https://en.wikipedia.org/wiki/Service-level_objective>
