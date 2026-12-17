---
title: Lanzamiento canario
slug: lanzamiento-canario
category: devops
kind: pattern
summary: Despliega primero una versión nueva a una rebanada pequeña y monitoreada del tráfico de producción, compárala con la versión actual y amplía la exposición solo mientras las métricas sigan sanas.
aliases:
  - Despliegue canario
  - Canarización
  - Entrega progresiva
  - Canary Release
  - Canary Deployment
  - Canarying
  - Progressive Delivery
tags:
  - deployment
  - release-engineering
  - risk-reduction
  - observability
related:
  - despliegue-azul-verde
  - despliegue-gradual
  - interruptor-de-funcionalidades
  - pruebas-a-b
  - réplica-de-tráfico
  - objetivo-de-nivel-de-servicio
  - presupuesto-de-errores
  - malla-de-servicios
---
# Lanzamiento canario

## Resumen

Un lanzamiento canario envía una parte pequeña del tráfico real de producción, a menudo de 1 a 5 por ciento, a una versión nueva mientras todo lo demás se queda en la actual. Comparas las dos versiones en las métricas que importan, y aumentas la parte paso a paso solo mientras la versión nueva se vea al menos tan sana como la vieja. Si no es así, devuelves la rebanada, y solo una fracción pequeña de las personas usuarias llegó a ver el problema.

## También conocido como

Despliegue canario (Canary Deployment), canarización (Canarying). Los proveedores de herramientas a menudo dicen «entrega progresiva» (progressive delivery) para los canarios automatizados de varios pasos guiados por el análisis de métricas. El nombre viene de la práctica de las [especies centinela](https://en.wikipedia.org/wiki/Sentinel_species), en la que los mineros llevaban canarios bajo tierra como alerta temprana de gases tóxicos.

## Intención

Limitar el radio de impacto de un mal lanzamiento exponiéndolo primero a una muestra pequeña y medible de tráfico real, y convertir la decisión de continuar en una comparación basada en evidencia en lugar de una esperanza.

## Problema

Una plataforma de pagos lanza una versión nueva de su servicio de autorización. Pasa cada prueba del [Pipeline de despliegue](../pipeline-de-despliegue/), y el ambiente de staging se ve bien. En producción, una red de tarjetas envía un campo de respuesta en un formato ligeramente distinto al de los datos de prueba, y el nuevo analizador rechaza el 4 por ciento de las autorizaciones de esa red. Como el lanzamiento fue a todos los servidores a la vez, cada comercio que usa esa red empieza a ver rechazos en menos de un minuto. Las líneas de soporte se encienden antes de que la persona de guardia termine de leer la alerta.

Dos hechos guían la solución. Primero, algunos defectos solo aparecen con tráfico real: datos reales, versiones reales de los clientes, patrones de carga reales y terceros reales. Ninguna cantidad de pruebas antes de producción quita esa última rebanada de riesgo. Segundo, cuánto daño hace un defecto depende de a cuántas personas usuarias llega antes de que alguien lo note y reaccione. Si la versión nueva hubiera atendido el 2 por ciento del tráfico durante quince minutos, los rechazos habrían aparecido como una diferencia clara entre las dos versiones afectando a una fracción diminuta de las transacciones.

## Contexto y fuerzas

- **Producción difiere de cada ambiente de pruebas.** Las formas de los datos, la mezcla del tráfico y el comportamiento de las dependencias no se pueden reproducir por completo.
- **El radio de impacto determina el costo.** El mismo defecto es un incidente con 100 por ciento de exposición y una nota al pie con 1 por ciento.
- **Las muestras pequeñas son ruidosas.** Con 1 por ciento del tráfico, unas cuantas peticiones con mala suerte pueden parecer una regresión, y una regresión real se puede esconder en el ruido.
- **La velocidad importa.** Cada hora extra que corre un canario retrasa el lanzamiento; cada paso que se salta aumenta el riesgo.
- **Las versiones deben coexistir.** Mientras dura el canario, ambas versiones atienden tráfico real contra las mismas bases de datos, cachés y colas.
- **Las personas usuarias notan la inconsistencia.** Si una persona usuaria rebota entre versiones en cada petición, puede ver una funcionalidad aparecer y desaparecer.

## Solución

Despliega la versión nueva junto a la vieja y luego mueve un porcentaje pequeño del tráfico hacia ella mediante un enrutador: un balanceador de carga con destinos ponderados, un API gateway o una [Malla de servicios](../malla-de-servicios/). Junta las mismas métricas de ambas versiones, compara el canario con una línea base y avanza por un calendario de pesos crecientes (por ejemplo 1, 5, 25, 50, 100 por ciento) solo cuando la comparación pasa. Si una comparación falla, fija en cero el peso del canario.

Los participantes son:

- **Línea base**: la versión actual, que atiende la mayor parte del tráfico. La guía de SRE de Google recomienda comparar contra un grupo de línea base del mismo tamaño y la misma antigüedad que el canario, en lugar de contra toda la flota, para que las cachés calientes y los tiempos de actividad largos no sesguen la comparación.
- **Canario**: la versión nueva, que atiende una rebanada controlada.
- **Divisor de tráfico**: asigna las peticiones o las personas usuarias a la línea base o al canario según el peso, y de preferencia mantiene a cada persona usuaria en un solo lado.
- **Análisis del canario**: compara métricas como la tasa de error, los [percentiles](https://en.wikipedia.org/wiki/Percentile) de latencia, la saturación y las señales de negocio (autorizaciones aprobadas, pedidos realizados) entre los dos grupos y devuelve pasa, falla o no concluyente.
- **Controlador de promoción**: avanza, pausa o revierte el despliegue según ese veredicto.

Un canario está relacionado con varios vecinos, y es distinto de ellos. El [Despliegue azul-verde](../despliegue-azul-verde/) cambia todo el tráfico de una vez; un canario lo mueve de forma gradual. Un [Despliegue gradual](../despliegue-gradual/) también pasa por estados mezclados, pero su ritmo lo fija el reemplazo de instancias, no un veredicto medido, y su parte del tráfico es un efecto secundario de cuántas instancias se actualizaron. Las [Pruebas A/B](../pruebas-a-b/) también dividen el tráfico, pero hacen una pregunta de producto («¿qué versión hace que las personas usuarias se comporten mejor?») y necesitan potencia estadística durante días, mientras que un canario hace una pregunta operativa («¿el build nuevo está al menos igual de sano?») durante minutos u horas. La [Réplica de tráfico](../réplica-de-tráfico/) envía copias de las peticiones a la versión nueva sin que las personas usuarias vean nunca sus respuestas, lo que es todavía más seguro pero no puede revelar problemas en los efectos que la réplica suprime.

## Estructura

```mermaid
flowchart LR
    Users[Users] --> Splitter{Traffic splitter}
    Splitter -- 95% --> Baseline[Baseline v1]
    Splitter -- 5% --> Canary[Canary v2]
    Baseline --> Metrics[(Metrics)]
    Canary --> Metrics
    Metrics --> Analysis[Canary analysis]
    Analysis -- pass --> Controller[Promotion controller]
    Analysis -- fail --> Controller
    Controller -- set weights --> Splitter
```

El divisor dirige la mayor parte del tráfico a la línea base y una rebanada pequeña al canario. Ambos emiten las mismas métricas, etiquetadas por versión. El análisis compara los dos grupos durante un intervalo y le pasa un veredicto al controlador, que sube el peso del canario al siguiente paso o lo baja a cero. El ciclo se repite hasta que el canario llega al 100 por ciento y la línea base se retira.

## Ejemplo

El lado de la aplicación tiene un solo trabajo: etiquetar cada métrica con su versión para que los dos grupos se puedan comparar. El controlador de abajo implementa un canario por pasos con análisis automatizado. El divisor es abstracto; en la práctica actualizaría una ruta ponderada en un balanceador de carga o en una malla de servicios.

```typescript
// In the service: every metric carries the version label.
const VERSION = process.env.APP_VERSION ?? "unknown";

export function recordAuthorization(outcome: "approved" | "declined" | "error", latencyMs: number): void {
  metrics.increment("authorizations_total", { version: VERSION, outcome });
  metrics.observe("authorization_latency_ms", latencyMs, { version: VERSION });
}

declare const metrics: {
  increment(name: string, labels: Record<string, string>): void;
  observe(name: string, value: number, labels: Record<string, string>): void;
};
```

```typescript
interface TrafficSplitter {
  setCanaryWeight(percent: number): Promise<void>;
}

interface GroupStats {
  requests: number;
  errors: number;
  p99LatencyMs: number;
  approvalRate: number; // a business signal, not only a technical one
}

interface MetricsSource {
  stats(version: string, windowMinutes: number): Promise<GroupStats>;
}

type Verdict = "pass" | "fail" | "inconclusive";

interface CanaryPolicy {
  steps: number[];            // canary weights, ending at 100
  stepMinutes: number;
  minRequestsPerStep: number; // below this, the sample is too small to judge
  maxErrorRateDelta: number;  // absolute, for example 0.002 = 0.2 percentage points
  maxLatencyRatio: number;    // canary p99 may be at most this multiple of baseline p99
  maxApprovalRateDrop: number;
  maxInconclusive: number;
}

export function judge(baseline: GroupStats, canary: GroupStats, policy: CanaryPolicy): Verdict {
  if (canary.requests < policy.minRequestsPerStep) return "inconclusive";
  const errorRate = (s: GroupStats) => s.errors / Math.max(1, s.requests);
  if (errorRate(canary) - errorRate(baseline) > policy.maxErrorRateDelta) return "fail";
  if (canary.p99LatencyMs > baseline.p99LatencyMs * policy.maxLatencyRatio) return "fail";
  if (baseline.approvalRate - canary.approvalRate > policy.maxApprovalRateDrop) return "fail";
  return "pass";
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function runCanary(
  splitter: TrafficSplitter,
  source: MetricsSource,
  versions: { baseline: string; canary: string },
  policy: CanaryPolicy,
): Promise<"promoted" | "rolled-back"> {
  for (const weight of policy.steps) {
    await splitter.setCanaryWeight(weight);
    if (weight === 100) return "promoted";

    let inconclusive = 0;
    for (;;) {
      await sleep(policy.stepMinutes * 60_000);
      const [b, c] = await Promise.all([
        source.stats(versions.baseline, policy.stepMinutes),
        source.stats(versions.canary, policy.stepMinutes),
      ]);
      const verdict = judge(b, c, policy);
      console.info(`canary ${versions.canary} at ${weight}%: ${verdict}`, { baseline: b, canary: c });
      if (verdict === "pass") break;
      if (verdict === "fail" || ++inconclusive > policy.maxInconclusive) {
        await splitter.setCanaryWeight(0);
        return "rolled-back";
      }
    }
  }
  return "promoted";
}

// Usage from a deployment pipeline
declare const meshSplitter: TrafficSplitter;
declare const prometheus: MetricsSource;

const result = await runCanary(meshSplitter, prometheus, { baseline: "4.18.2", canary: "4.19.0" }, {
  steps: [1, 5, 25, 50, 100],
  stepMinutes: 10,
  minRequestsPerStep: 2_000,
  maxErrorRateDelta: 0.002,
  maxLatencyRatio: 1.2,
  maxApprovalRateDrop: 0.005,
  maxInconclusive: 2,
});
if (result === "rolled-back") process.exitCode = 1;
```

Los umbrales aquí son diferencias fijas simples, lo que es un comienzo razonable. Los sistemas de canario maduros como Kayenta, de Netflix y Google, usan pruebas estadísticas (por ejemplo la [prueba U de Mann-Whitney](https://en.wikipedia.org/wiki/Mann%E2%80%93Whitney_U_test)) sobre muchas métricas y combinan los resultados en una calificación. Fíjate en la verificación de `approvalRate`: un lanzamiento puede estar técnicamente sano, sin errores y con una latencia normal, mientras rechaza en silencio pagos válidos. Incluye al menos una métrica de negocio.

## Cuándo usarlo

- Operas un servicio con suficiente tráfico como para que una rebanada de 1 a 5 por ciento produzca métricas con sentido en cuestión de minutos.
- El costo de un defecto escala con el número de personas usuarias a las que llega, y quieres ponerle un tope a ese número.
- Puedes correr dos versiones lado a lado contra los mismos datos, con esquemas y formatos de mensaje compatibles.
- Tienes métricas por versión y puedes automatizar la comparación, o al menos leerla de forma confiable.
- Las pruebas antes de producción no pueden reproducir la mezcla real de clientes, datos y dependencias.

## Cuándo no usarlo

- En los servicios con poco tráfico, donde una rebanada pequeña da muy pocas peticiones para distinguir una regresión del ruido. Usa el [Despliegue azul-verde](../despliegue-azul-verde/) con buenas pruebas de humo, o un [Lanzamiento oscuro](../lanzamiento-oscuro/) con carga sintética.
- Cuando dos versiones no pueden coexistir de forma segura, por ejemplo un cambio incompatible en una base de datos compartida o en un protocolo de red.
- Para los cambios cuyos efectos no se pueden medir por versión: un trabajo de migración, un informe por lotes o un cambio del lado del cliente cuyos errores nunca llegan a tus métricas.
- Cuando la pregunta es sobre el comportamiento de las personas usuarias o los resultados de negocio a lo largo de días. Esa es una pregunta de [Pruebas A/B](../pruebas-a-b/), y los umbrales de un canario no son un experimento válido.
- Cuando necesitas lanzar una funcionalidad específica a clientes específicos. Usa un [Interruptor de funcionalidades](../interruptor-de-funcionalidades/) sobre el código ya desplegado.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Limita el daño de un mal lanzamiento a una parte pequeña de las personas usuarias | Dos versiones corren lado a lado, así que los datos y los protocolos deben ser compatibles |
| Atrapa defectos que solo revela el tráfico real | Las muestras pequeñas son débiles estadísticamente; los umbrales necesitan ajuste |
| La reversión es un cambio de peso, no un nuevo despliegue | Los lanzamientos toman más tiempo: de decenas de minutos a horas por despliegue |
| Da una decisión de promoción basada en evidencia | Requiere métricas por versión, enrutamiento y herramientas de análisis |
| Funciona bien con la automatización y el despliegue continuo | Las personas usuarias en la rebanada canaria sí sufren el defecto |

La tensión central está entre la velocidad y la confianza. Cada paso y cada minuto de observación agregan confianza pero retrasan el lanzamiento, y los pasos más pequeños producen los datos más ruidosos. Resuélvelo dejando que decida el volumen de tráfico: espera un número mínimo de peticiones por paso en lugar de un tiempo fijo, empieza con un peso diminuto solo el tiempo suficiente para atrapar las caídas y pasa la mayor parte de la observación en un peso intermedio, donde la muestra es grande y la exposición sigue acotada.

## Notas de implementación

- **Usa una asignación persistente.** Haz hash de un identificador de persona usuaria o de sesión para decidir la pertenencia al canario, para que una persona usuaria no cambie de versión en cada petición. El enrutamiento aleatorio por petición está bien para las APIs sin estado que consumen máquinas.
- **Compara contra una línea base fresca.** Despliega una instancia nueva de la versión vieja junto al canario y compara esas dos, para que las cachés frías y el calentamiento del JIT no cuenten en contra del canario.
- **Vigila más que los errores.** Percentiles de latencia, saturación, ciclos de caídas y al menos una métrica de negocio. Ata los umbrales a tu [Objetivo de nivel de servicio](../objetivo-de-nivel-de-servicio/) donde puedas.
- **Gasta el presupuesto de errores de forma consciente.** Un canario que falla consume un poco del [Presupuesto de errores](../presupuesto-de-errores/); una política de canarios que nunca falla probablemente es demasiado indulgente o no está vigilando las señales correctas.
- **Empieza con personas usuarias internas.** Muchas organizaciones dirigen primero a sus empleados al canario («dogfooding») antes de cualquier tráfico externo.
- **Cuidado con los efectos secundarios compartidos.** El canario escribe datos reales. Un bug que corrompe registros no se deshace moviendo el tráfico a otro lado; combina los canarios con respaldos y escrituras idempotentes.
- **Haz canarios también de la configuración.** Los cambios de configuración causan una gran parte de las caídas. Pásalos por el mismo despliegue por etapas que el código.

## Usos conocidos

- El SRE workbook de Google le dedica un capítulo a los lanzamientos canarios, incluida la comparación con la línea base y la selección de métricas.
- Netflix y Google crearon Kayenta, un servicio de código abierto de análisis automatizado de canarios integrado con Spinnaker.
- Argo Rollouts y Flagger implementan canarios por pasos con análisis de métricas en Kubernetes.
- Istio y otras mallas de servicios soportan el enrutamiento ponderado entre versiones para mover el tráfico de los canarios.
- AWS CodeDeploy ofrece configuraciones de despliegue canario para las funciones Lambda y los servicios de Amazon ECS.

## Patrones relacionados

- [Despliegue azul-verde](../despliegue-azul-verde/): cambio de una sola vez con reversión instantánea; a menudo primero corre una fase canaria en el ambiente verde.
- [Despliegue gradual](../despliegue-gradual/): incremental por número de instancias y no por una parte del tráfico medida.
- [Pruebas A/B](../pruebas-a-b/): divide el tráfico para comparar el comportamiento de las personas usuarias con rigor estadístico, no para juzgar la salud operativa.
- [Réplica de tráfico](../réplica-de-tráfico/): copia el tráfico a la versión nueva sin exponer en absoluto a las personas usuarias; un paso natural antes de un canario.
- [Interruptor de funcionalidades](../interruptor-de-funcionalidades/): hace un canario de una funcionalidad en lugar de un binario, encendiéndola para un porcentaje de las personas usuarias.
- [Objetivo de nivel de servicio](../objetivo-de-nivel-de-servicio/): da los umbrales contra los que juzga un canario.
- [Presupuesto de errores](../presupuesto-de-errores/): fija cuánto riesgo puede consumir un proceso de lanzamiento.
- [Malla de servicios](../malla-de-servicios/): da un enrutamiento ponderado de grano fino y telemetría por versión.

## Referencias y lecturas adicionales

- Danilo Sato, «CanaryRelease», martinfowler.com, 2014. <https://martinfowler.com/bliki/CanaryRelease.html>
- Alec Warner y Štěpán Davidovič, «Canarying Releases», capítulo 16 de *The Site Reliability Workbook*, editado por Betsy Beyer, Niall Richard Murphy, David K. Rensin, Kent Kawahara y Stephen Thorne, O'Reilly, 2018. <https://sre.google/workbook/canarying-releases/>
- Jez Humble y David Farley, *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*, Addison-Wesley, 2010. <https://www.informit.com/store/continuous-delivery-reliable-software-releases-through-9780321601919>
- Clare Liguori, «Automating safe, hands-off deployments», Amazon Builders' Library. <https://aws.amazon.com/builders-library/automating-safe-hands-off-deployments/>
- Kayenta, análisis automatizado de canarios, repositorio del código fuente. <https://github.com/spinnaker/kayenta>
- Documentación de Argo Rollouts. <https://argo-rollouts.readthedocs.io/en/stable/>
- Documentación de Flagger. <https://docs.flagger.app/>
- Documentación de Istio, «Traffic Shifting». <https://istio.io/latest/docs/tasks/traffic-management/traffic-shifting/>
- Microsoft, «Recommendations for safe deployment practices», Azure Well-Architected Framework. <https://learn.microsoft.com/en-us/azure/well-architected/operational-excellence/safe-deployments>
