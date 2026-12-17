---
title: Ingeniería del caos
slug: ingeniería-del-caos
category: testing
kind: pattern
summary: Ejecuta experimentos cuidadosos y controlados que inyectan fallos del mundo real en un sistema en ejecución para descubrir si de verdad las resiste, antes de que una caída lo descubra por ti.
aliases:
  - Pruebas de caos
  - Experimentación de resiliencia
  - Chaos Engineering
  - Chaos Testing
  - Resilience Experimentation
tags:
  - resilience
  - production-testing
  - fault-injection
  - site-reliability-engineering
related:
  - día-de-simulacro
  - objetivo-de-nivel-de-servicio
  - interruptor-automático
  - alternativa-de-respaldo
  - tiempo-de-espera
  - degradación-elegante
  - virtualización-de-servicios
  - lanzamiento-canario
---
# Ingeniería del caos

## Resumen

La ingeniería del caos es la disciplina de experimentar sobre un sistema para ganar confianza en que puede resistir condiciones turbulentas en producción. Defines en términos medibles cómo es lo «normal», formulas la hipótesis de que lo normal va a continuar mientras ocurre algún fallo, inyectas ese fallo en una porción pequeña y controlada del sistema real y buscas una diferencia. Una diferencia es una debilidad que encontraste en tu propio horario y no a las 3 de la madrugada.

## También conocido como

Pruebas de caos (chaos testing), experimentación de resiliencia (resilience experimentation) y, para la técnica más estrecha de romper cosas a propósito, [inyección de fallos](https://en.wikipedia.org/wiki/Fault_injection) (fault injection). Netflix, donde se le puso nombre a la práctica, popularizó herramientas individuales como Chaos Monkey que a veces se confunden con toda la disciplina.

## Intención

Sacar a la luz las debilidades sistémicas (timeouts faltantes, alternativas de respaldo sin probar, dependencias escondidas, tormentas de reintentos, precipicios de capacidad) observando cómo se comporta el sistema real ante fallos realistas, mientras se limita el impacto en las personas usuarias.

## Problema

Tu tienda en línea ha hecho todo lo que recomienda la literatura sobre resiliencia. La página de producto llama al servicio de recomendaciones a través de un [Interruptor automático](../interruptor-automático/) con un [Tiempo de espera](../tiempo-de-espera/) y una [Alternativa de respaldo](../alternativa-de-respaldo/) que muestra los más vendidos en lugar de las sugerencias personalizadas. El código se revisó, las pruebas unitarias pasan y una prueba de integración con una dependencia lenta simulada confirma que la alternativa de respaldo se activa.

Después el servicio de recomendaciones se degrada en producción de verdad. Resulta que el timeout en el código es de 800 milisegundos, pero un sidecar de la malla de servicios reintenta tres veces las llamadas que agotan el tiempo, así que cada página espera bastante más de tres segundos. El interruptor nunca se abre porque el sidecar enmascara los fallos. La alternativa de respaldo lee los más vendidos de una caché que, resulta, la calienta el propio servicio de recomendaciones. La latencia de la página sube, el pool de hilos de la capa web se satura y el checkout, que comparte ese pool, cae con él.

Cada componente individual se comportó como se diseñó. El fallo vivía en las interacciones entre ellos, en la configuración fuera del código y en una dependencia que nadie había dibujado en ningún diagrama. Ninguna prueba que se ejecutara de forma aislada podría haberla encontrado, porque lo que falló fue el sistema como un todo, con tráfico real, en el entorno real.

## Contexto y fuerzas

- **Los sistemas complejos fallan de formas emergentes.** En un sistema distribuido, el comportamiento depende de la interacción entre servicios, infraestructura, configuración y carga. Razonar sobre los componentes de uno en uno no lo capta.
- **Producción es distinta.** La mezcla de tráfico, el volumen de datos, la topología de red, los sidecars y las políticas de autoescalado en producción rara vez coinciden con staging.
- **Los experimentos cuestan algo.** Inyectar fallos en un sistema en vivo arriesga un impacto real en las personas usuarias, y ese riesgo debe acotarse.
- **La confianza necesita evidencia.** «Tenemos una alternativa de respaldo» es una creencia; «cortamos las recomendaciones al 5 % del tráfico y la conversión no se movió» es evidencia.
- **Las organizaciones se resisten a romper cosas a propósito.** Sin confianza, salvaguardas y el apoyo del liderazgo, los experimentos se cancelan después del primer susto.
- **Los fallos son más baratos de encontrar pronto.** Una debilidad encontrada en un experimento planificado con el equipo de ingeniería mirando cuesta mucho menos que la misma debilidad encontrada durante un incidente en un pico de tráfico.

## Solución

Trata la resiliencia como una pregunta empírica y respóndela con el [método científico](https://en.wikipedia.org/wiki/Scientific_method). Los Principios de la Ingeniería del Caos (Principles of Chaos Engineering) describen el ciclo:

1. **Define el estado estable** como una salida medible que refleje la experiencia de las personas usuarias, como pedidos por minuto, tasa de compras exitosas o latencia p99 de la página. Prefiere las métricas a nivel de negocio a las gráficas de CPU.
2. **Formula la hipótesis** de que el estado estable va a continuar tanto en un grupo de control como en un grupo experimental.
3. **Introduce variables** que reflejen eventos del mundo real: terminación de instancias, latencia añadida, paquetes perdidos, una dependencia que devuelve errores, una región que se apaga, un desfase de reloj, un disco lleno.
4. **Intenta refutar la hipótesis** comparando el grupo experimental con el grupo de control.

La práctica añade salvaguardas que hacen el ciclo lo bastante seguro para ejecutarlo en sistemas reales:

- **Minimiza el radio de impacto.** Empieza con una fracción diminuta del tráfico, una instancia o personas usuarias internas, y amplía solo conforme crezca la confianza.
- **Define de antemano las condiciones de aborto.** Si se cruza un límite de tasa de errores o de latencia ligado a tu [Objetivo de nivel de servicio](../objetivo-de-nivel-de-servicio/), deja de inyectar de inmediato y de forma automática.
- **Ejecuta en producción, con el tiempo.** Empieza en staging para sacudir los problemas obvios, pero reconoce que los hallazgos más valiosos vienen del entorno real.
- **Automatiza y repite.** Un experimento aislado se queda obsoleto conforme cambia el sistema. Los experimentos continuos detectan las regresiones de resiliencia como las pruebas detectan las regresiones de comportamiento.

Los participantes son:

- **Definición del experimento**: hipótesis, métrica del estado estable, fallo, alcance objetivo, duración y condiciones de aborto.
- **Inyector de fallos**: el mecanismo que causa el fallo, a nivel de infraestructura (terminar instancias, añadir latencia de red) o a nivel de aplicación (un gancho con alcance de petición que retrasa o hace fallar las llamadas).
- **Sonda del estado estable**: consulta las métricas de los grupos de control y experimental.
- **Controlador del experimento**: inicia el fallo, vigila la sonda, aborta ante un incumplimiento, detiene el fallo al final y registra el resultado.
- **Personas**: el equipo que diseña el experimento, lo vigila y convierte los hallazgos en correcciones.

## Estructura

```mermaid
sequenceDiagram
    participant C as Experiment controller
    participant M as Metrics
    participant F as Fault injector
    participant S as Production system
    C->>M: Measure steady state (control and experiment groups)
    C->>F: Enable fault for experiment group only
    F->>S: Inject latency or errors in a small slice
    loop Every few seconds until duration ends
        C->>M: Compare experiment group to control
        alt Abort condition breached
            C->>F: Disable fault immediately
        end
    end
    C->>F: Disable fault
    C->>C: Record result, confirm or refute hypothesis
```

El controlador nunca confía en una sola instantánea. Compara el grupo experimental con un grupo de control sacado del mismo tráfico al mismo tiempo, para que una baja diaria normal no se confunda con un efecto del fallo. El fallo siempre es reversible y siempre está acotado, y el camino de aborto se prueba antes de que se ejecute el experimento.

## Ejemplo

Los fallos a nivel de infraestructura (terminar instancias, añadir latencia de red) normalmente las inyectan herramientas de plataforma y se describen en configuración. La pieza del lado de la aplicación que se muestra aquí es un gancho de fallos con alcance de petición, que te permite apuntar a una cohorte precisa del tráfico, más un pequeño controlador que ejecuta un experimento con aborto automático.

```typescript
export type Fault =
  | { kind: "latency"; dependency: string; delayMs: number }
  | { kind: "error"; dependency: string; status: number };

export interface ActiveExperiment {
  id: string;
  fault: Fault;
  cohortPercent: number; // share of requests in the experiment group
  endsAt: number;
}

// Shared registry, updated by the controller (for example through a config service).
export const faultRegistry = { active: undefined as ActiveExperiment | undefined };

function inCohort(requestId: string, percent: number): boolean {
  let hash = 0;
  for (const ch of requestId) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return hash % 10_000 < percent * 100;
}

export class FaultInjectedError extends Error {
  constructor(public readonly status: number, dependency: string) {
    super(`chaos experiment: injected ${status} for ${dependency}`);
  }
}

// Wraps every outbound call to a named dependency.
export async function withFaults<T>(dependency: string, requestId: string, call: () => Promise<T>): Promise<T> {
  const exp = faultRegistry.active;
  if (exp && exp.fault.dependency === dependency && Date.now() < exp.endsAt && inCohort(requestId, exp.cohortPercent)) {
    const { fault } = exp;
    if (fault.kind === "error") throw new FaultInjectedError(fault.status, dependency);
    const delayMs = fault.delayMs;
    await new Promise((r) => setTimeout(r, delayMs));
  }
  return call();
}
```

La página de producto usa el gancho alrededor de su llamada real. Nada más cambia, así que el experimento ejercita el mismo timeout, el mismo interruptor y la misma alternativa de respaldo que producción.

```typescript
interface Product { sku: string; name: string }

async function recommendationsFor(customerId: string, requestId: string): Promise<Product[]> {
  try {
    return await withFaults("recommendations", requestId, async () => {
      const res = await fetch(`https://recs.internal.example.com/v1/customers/${customerId}/picks`, {
        signal: AbortSignal.timeout(800),
      });
      if (!res.ok) throw new Error(`recommendations returned ${res.status}`);
      return (await res.json()) as Product[];
    });
  } catch {
    return bestSellersFromLocalCache(); // fallback that must not depend on recommendations
  }
}

declare function bestSellersFromLocalCache(): Product[];
```

El controlador convierte la hipótesis en código: compara el éxito del checkout entre cohortes y aborta cuando el grupo experimental cae por debajo del de control más de un margen acordado.

```typescript
interface CohortMetrics { checkoutSuccessRate: number; p99LatencyMs: number; requests: number }

interface MetricsProbe {
  sample(experimentId: string, windowSeconds: number): Promise<{ control: CohortMetrics; experiment: CohortMetrics }>;
}

interface ExperimentPlan {
  id: string;
  hypothesis: string;
  fault: Fault;
  cohortPercent: number;
  durationMs: number;
  maxSuccessRateDrop: number; // abort if experiment is this far below control, for example 0.01
  maxP99LatencyMs: number;
  minRequests: number;        // do not judge on too little traffic
}

type Outcome = "hypothesis-held" | "hypothesis-refuted" | "aborted";

export async function runExperiment(plan: ExperimentPlan, probe: MetricsProbe, log = console.log): Promise<Outcome> {
  const endsAt = Date.now() + plan.durationMs;
  faultRegistry.active = { id: plan.id, fault: plan.fault, cohortPercent: plan.cohortPercent, endsAt };
  log(`[${plan.id}] started: ${plan.hypothesis}`);
  let worstDrop = 0;
  try {
    while (Date.now() < endsAt) {
      await new Promise((r) => setTimeout(r, 10_000));
      const { control, experiment } = await probe.sample(plan.id, 60);
      if (experiment.requests < plan.minRequests) continue;
      const drop = control.checkoutSuccessRate - experiment.checkoutSuccessRate;
      worstDrop = Math.max(worstDrop, drop);
      log(`[${plan.id}] drop=${drop.toFixed(4)} p99=${experiment.p99LatencyMs}ms`);
      // Abort early on a clear breach; a smaller drop just refutes the hypothesis.
      if (drop > plan.maxSuccessRateDrop * 2 || experiment.p99LatencyMs > plan.maxP99LatencyMs) {
        log(`[${plan.id}] abort condition breached, stopping`);
        return "aborted";
      }
    }
    return worstDrop > plan.maxSuccessRateDrop ? "hypothesis-refuted" : "hypothesis-held";
  } finally {
    faultRegistry.active = undefined; // always remove the fault, whatever happened
    log(`[${plan.id}] fault removed`);
  }
}

const outcome = await runExperiment(
  {
    id: "recs-latency-2026-12",
    hypothesis: "Checkout success is unaffected when recommendations add 3 s of latency for 2% of requests",
    fault: { kind: "latency", dependency: "recommendations", delayMs: 3_000 },
    cohortPercent: 2,
    durationMs: 15 * 60_000,
    maxSuccessRateDrop: 0.005,
    maxP99LatencyMs: 2_500,
    minRequests: 500,
  },
  prometheusProbe,
);
console.log(outcome);

declare const prometheusProbe: MetricsProbe;
```

Ejecutado contra la tienda de la sección Problema, este experimento abortaría en menos de un minuto: la latencia p99 de la cohorte experimental salta muy por encima de 2,5 segundos porque los reintentos del sidecar multiplican el retraso. Eso es un experimento exitoso. Encontró la debilidad afectando al 2 % del tráfico durante menos de un minuto, y te dice exactamente qué corregir: alinear la política de reintentos de la malla con el timeout de la aplicación, y darle a la alternativa de respaldo una caché que no dependa del servicio al que reemplaza.

## Cuándo usarlo

- Tu sistema es lo bastante distribuido como para que los fallos surjan de interacciones sobre las que no puedes razonar componente por componente.
- Construiste mecanismos de resiliencia (timeouts, interruptores, alternativas de respaldo, conmutación por error, autoescalado) y quieres evidencia de que funcionan en el entorno real.
- Tienes buena observabilidad: métricas que reflejan la experiencia de las personas usuarias, desglosadas para que puedas comparar cohortes casi en tiempo real.
- Tienes un historial de incidentes que muestra las mismas clases de fallo repitiéndose, y quieres encontrar la siguiente antes de que ella te encuentre a ti.
- Te estás preparando para un evento de estrés conocido (un pico de ventas, una migración de región) y quieres ensayar los modos de fallo que temes.
- Tu organización ya practica ejercicios de [Día de simulacro](../día-de-simulacro/) y quiere hacer el aprendizaje continuo y automatizado.

## Cuándo no usarlo

- Cuando ya sabes que el sistema se va a caer. Corrige primero la debilidad conocida; un experimento que confirma lo que todos esperan no enseña nada y perjudica a las personas usuarias.
- Cuando no puedes medir el estado estable. Sin métricas orientadas a las personas usuarias y sin comparación de cohortes, estás rompiendo cosas sin aprender nada.
- Cuando no tienes una forma rápida y probada de detener el fallo. Un fallo que no puedes quitar en segundos es un incidente, no un experimento.
- Para un monolito pequeño con un puñado de dependencias, donde las pruebas de integración ordinarias con [Virtualización de servicios](../virtualización-de-servicios/) cubren los modos de fallo que importan.
- En entornos de producción críticos para la seguridad o muy regulados, donde cualquier degradación inducida es inaceptable, a menos que el diseño del experimento y las aprobaciones lo tomen en cuenta de forma explícita.
- Cuando el equipo o la organización no lo apoyan. Un primer experimento que sorprende a la persona de guardia de otro equipo puede acabar con el programa.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Encuentra debilidades sistémicas que las pruebas de componentes no pueden encontrar | Arriesga a propósito un impacto real en las personas usuarias, por acotado que sea |
| Produce evidencia en lugar de suposiciones sobre la resiliencia | Requiere observabilidad madura y métricas a nivel de cohorte |
| Ejercita los caminos de respaldo y de conmutación por error que de otra forma solo se ejecutan en los incidentes | Necesita herramientas, salvaguardas y tiempo de ingeniería para diseñar buenos experimentos |
| Familiariza al equipo con los fallos, lo que mejora la respuesta a incidentes | Puede crear fricción y miedo en la organización si se introduce sin cuidado |
| Los experimentos continuos atrapan las regresiones de resiliencia | Una hipótesis que se sostiene solo demuestra que este fallo, a esta escala, hoy, fue superable |

La tensión central está entre el aprendizaje y el riesgo. Los experimentos más valiosos se ejecutan en producción, a escala realista, con fallos realistas, que es justo donde más daño pueden hacer. La ingeniería del caos resuelve la tensión con radios de impacto pequeños, condiciones de aborto automatizadas, comparación con un grupo de control y ampliación gradual, de modo que compras mucho aprendizaje a cambio de una cantidad de riesgo pequeña, explícita y acordada. Si no puedes hacer que el riesgo sea pequeño y explícito, todavía no ejecutes el experimento.

## Notas de implementación

- **Empieza con incidentes conocidos.** Reproduce una clase de fallo que ya te haya hecho daño, confirma que la corrección aguanta y después pasa a fallos que no has visto.
- **Anuncia los experimentos.** Publica qué se ejecuta, dónde y cuándo, y anota los paneles. Las personas de guardia nunca deberían confundir un experimento con un incidente, ni al revés.
- **Prueba primero el camino de aborto.** Dispara a propósito la condición de aborto en staging y mide cuánto tarda en desaparecer el fallo.
- **Prefiere apuntar a cohortes en lugar de a hosts completos** cuando necesitas un control fino. La inyección a nivel de petición, con una clave basada en un identificador estable de petición o de persona usuaria, da radios de impacto precisos y grupos de control limpios.
- **Respeta el presupuesto de errores.** Liga los umbrales de aborto a tu [Objetivo de nivel de servicio](../objetivo-de-nivel-de-servicio/) y pausa los experimentos cuando el presupuesto de errores esté casi agotado.
- **Mantén el código de fallos fuera del camino caliente cuando está inactivo.** El gancho debería ser una verificación barata que no hace nada a menos que haya un experimento activo, y debería ser imposible activarlo desde fuera de tu plano de control.
- **Distingue a los vecinos.** Un [Día de simulacro](../día-de-simulacro/) es un ejercicio programado y centrado en las personas que a menudo usa herramientas de caos; la ingeniería del caos es la práctica continua guiada por hipótesis. La [Virtualización de servicios](../virtualización-de-servicios/) inyecta fallos en una simulación de una dependencia en un entorno de pruebas, lo que es más barato y más seguro pero no puede revelar las interacciones que solo existen en producción. Las pruebas de carga preguntan cuánto tráfico aguanta el sistema; la ingeniería del caos pregunta qué pasa cuando partes de él se rompen.
- **Lleva los hallazgos al backlog.** Un experimento que refuta su hipótesis solo es valioso si alguien corrige la debilidad y vuelve a ejecutar el experimento para confirmarlo.

## Usos conocidos

- Netflix creó Chaos Monkey, que termina al azar instancias de producción, y después construyó el Simian Army y la Chaos Automation Platform (ChAP) para experimentos dirigidos y basados en cohortes.
- Amazon Web Services ofrece AWS Fault Injection Service para ejecutar experimentos controlados contra recursos de AWS.
- Microsoft ofrece Azure Chaos Studio para experimentos de fallos contra recursos y máquinas virtuales de Azure.
- Gremlin ofrece una plataforma comercial de ingeniería del caos; Chaos Mesh y LitmusChaos son proyectos de código abierto de la Cloud Native Computing Foundation para Kubernetes.
- El programa Disaster Recovery Testing (DiRT) de Google ejecuta ejercicios de fallo a gran escala en toda la empresa.

## Patrones relacionados

- [Día de simulacro](../día-de-simulacro/): un ejercicio planificado del equipo para responder a fallos; la ingeniería del caos es la práctica continua y experimental detrás de él.
- [Objetivo de nivel de servicio](../objetivo-de-nivel-de-servicio/): define el estado estable y los umbrales de aborto.
- [Interruptor automático](../interruptor-automático/): un sujeto común de los experimentos; el caos verifica que se dispare cuando debe.
- [Alternativa de respaldo](../alternativa-de-respaldo/): los experimentos verifican que las alternativas de respaldo de verdad funcionen y no compartan la dependencia que falla.
- [Tiempo de espera](../tiempo-de-espera/): la inyección de latencia es la prueba más directa de la configuración de timeouts a través de las capas.
- [Degradación elegante](../degradación-elegante/): el comportamiento que muestra un sistema bien diseñado ante los fallos que inyecta la ingeniería del caos.
- [Virtualización de servicios](../virtualización-de-servicios/): inyecta fallos en dependencias simuladas durante las pruebas, un complemento más barato y más seguro.
- [Lanzamiento canario](../lanzamiento-canario/): comparte la idea de exponer a una cohorte pequeña a un cambio y compararla con un grupo de control.

## Referencias y lecturas adicionales

- Ali Basiri, Niosha Behnam, Ruud de Rooij, Lorin Hochstein, Luke Kosewski, Justin Reynolds y Casey Rosenthal, «Chaos Engineering», *IEEE Software*, vol. 33, núm. 3, 2016.
- «Principles of Chaos Engineering». <https://principlesofchaos.org/>
- Casey Rosenthal y Nora Jones, *Chaos Engineering: System Resiliency in Practice*, O'Reilly, 2020.
- Jesse Robbins, Kripa Krishnan, John Allspaw y Tom Limoncelli, «Resilience Engineering: Learning to Embrace Failure», *ACM Queue*, vol. 10, núm. 9, 2012.
- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, 2.ª edición, Pragmatic Bookshelf, 2018. <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Netflix, documentación de Chaos Monkey. <https://netflix.github.io/chaosmonkey/>
- Microsoft, «What is Azure Chaos Studio?», Microsoft Learn. <https://learn.microsoft.com/en-us/azure/chaos-studio/chaos-studio-overview>
- Wikipedia, «Chaos engineering». <https://en.wikipedia.org/wiki/Chaos_engineering>
