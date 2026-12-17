---
title: Estrangulamiento
slug: estrangulamiento
category: resilience
kind: pattern
summary: Observa qué tan cargado está el sistema y regula el trabajo que aceptas en consecuencia, haciendo más lento, difiriendo, degradando o rechazando el trabajo de menor prioridad antes de que se acabe la capacidad.
aliases:
  - Estrangulamiento adaptativo
  - Estrangulamiento consciente de la carga
  - Throttling
  - Adaptive throttling
  - Load-aware throttling
tags:
  - fault-tolerance
  - overload
  - traffic-management
  - multi-tenancy
related:
  - limitación-de-tasa
  - descarte-de-carga
  - contrapresión
  - degradación-elegante
  - nivelación-de-carga-basada-en-colas
  - cola-de-prioridad
  - retroceso-exponencial-con-fluctuación
  - mamparo
---
# Estrangulamiento

## Resumen

El estrangulamiento regula cuánto trabajo acepta un sistema según qué tan cargado está en este momento. Cuando el uso de recursos sube hacia un límite, el sistema reduce la entrada: difiere los procesos en segundo plano, apaga las funcionalidades opcionales caras, encola las solicitudes de baja prioridad y, al final, rechaza algunas de ellas, mientras sigue atendiendo el trabajo más importante. A diferencia de la [Limitación de tasa](../limitación-de-tasa/), que hace cumplir un contrato fijo por cliente, el estrangulamiento es un ciclo de retroalimentación impulsado por la propia salud del sistema.

## También conocido como

Estrangulamiento adaptativo (adaptive throttling), estrangulamiento consciente de la carga (load-aware throttling). La palabra se usa con holgura en la industria: algunos productos llaman «throttling» a los límites fijos por cliente (Amazon API Gateway lo hace), y los ingenieros de redes usan [bandwidth throttling](https://en.wikipedia.org/wiki/Bandwidth_throttling) para los topes de velocidad deliberados. En este catálogo, el estrangulamiento significa una regulación basada en la capacidad actual, y las cuotas fijas por cliente son [Limitación de tasa](../limitación-de-tasa/).

## Intención

Mantener un sistema dentro de su capacidad de operación segura ante una demanda creciente o con picos, para que siga cumpliendo sus compromisos con el trabajo crítico, sacrificando el trabajo menos importante de forma controlada y priorizada en lugar de dejar que todo se degrade a la vez.

## Problema

Tu plataforma de citas permite que las clínicas agenden consultas. Atiende tres tipos de trabajo desde el mismo clúster y la misma base de datos: pacientes que agendan y cancelan citas, personal que ejecuta búsquedas de disponibilidad entre muchos profesionales, y exportaciones CSV nocturnas que las clínicas también pueden disparar bajo demanda.

El primer lunes de la temporada de influenza, el tráfico de citas se triplica para las 8 a. m. Cada administrador de clínica también abre el tablero, que ejecuta búsquedas de disponibilidad pesadas, y unas cuantas cadenas grandes de clínicas disparan exportaciones completas para conciliar su fin de semana. Cada solicitud es legítima, y ningún cliente individual excede su límite de tasa. Sin embargo, juntas empujan el pool de conexiones de la base de datos al 100 por ciento y la latencia de las consultas de 20 milisegundos a 2 segundos. Las solicitudes de citas ahora agotan su tiempo de espera junto con todo lo demás.

Un límite de tasa no habría ayudado: cada cliente se quedó dentro de su cuota. Agregar servidores tarda minutos y no hace nada por la base de datos. Lo que faltaba es un mecanismo que note que el sistema está cerca de su límite y decida, a propósito, que las exportaciones pueden esperar una hora, que las búsquedas pueden devolver resultados en caché un poco desactualizados, y que las citas reciben la capacidad que quede.

## Contexto y fuerzas

- **La capacidad es finita y lenta de cambiar.** El autoescalado tarda minutos; las bases de datos a menudo no pueden escalar en absoluto durante un incidente.
- **No todo el trabajo vale lo mismo.** Una cita es ingreso y atención de pacientes; una exportación puede ejecutarse después.
- **La demanda está correlacionada.** Los picos vienen de causas compartidas (la temporada, un correo de marketing, el lunes en la mañana), así que cada cliente tiene un pico a la vez.
- **La sobrecarga no es lineal.** Pasado un punto de saturación, las colas crecen, la latencia explota y el rendimiento cae. Quedarse un poco por debajo del límite es mucho mejor que pasarse un poco.
- **Las señales llegan tarde.** Las mediciones de utilización y de latencia llegan después de los hechos, así que el ciclo de control debe evitar oscilar.
- **Los clientes necesitan cooperar.** El trabajo rechazado o diferido debería devolver después, no de inmediato.

## Solución

Mide los recursos que de verdad limitan el sistema, tradúcelos a un nivel de presión y asigna a cada nivel de presión un conjunto de acciones de estrangulamiento ordenadas de la menos a la más dolorosa.

Señales típicas:

- La utilización del cuello de botella: pool de conexiones, CPU, memoria, profundidad de la cola, retraso del bucle de eventos.
- La latencia del camino crítico, comparada con su objetivo de nivel de servicio.
- Señales posteriores, como respuestas `429` o `503` de una dependencia a la que llamas.

Acciones típicas, en orden creciente:

1. **Diferir** el trabajo en segundo plano y por lotes: pausar los planificadores, hacer más lentos a los consumidores de colas, posponer las exportaciones.
2. **Degradar** las funcionalidades opcionales: atender resultados en caché o aproximados, saltarse las recomendaciones, reducir el tamaño de página. Consulta [Degradación elegante](../degradación-elegante/).
3. **Retrasar** las solicitudes de menor prioridad encolándolas con un límite corto.
4. **Rechazar** las solicitudes de menor prioridad con `503 Service Unavailable` o `429` y un `Retry-After`, mientras las solicitudes críticas siguen fluyendo.

Los participantes son:

- **Monitores**: toman muestras de las señales de los recursos.
- **Controlador**: convierte las señales en un nivel de presión, con histéresis para que no oscile.
- **Clasificador de prioridad**: etiqueta cada solicitud o proceso (crítico, normal, en segundo plano).
- **Estrangulador**: el punto de admisión que aplica la acción correspondiente al nivel actual y a la prioridad.
- **Clientes**: respetan `Retry-After` y retroceden.

El estrangulamiento también puede ejecutarse del lado del cliente. El libro de Site Reliability Engineering de Google describe un estrangulamiento adaptativo en el que cada cliente rastrea cuántas solicitudes envió y cuántas aceptó el backend, y empieza a rechazar de forma local una vez que la proporción muestra que el backend está rechazando trabajo. Eso evita que las solicitudes rechazadas siquiera lleguen a la red.

## Estructura

```mermaid
flowchart TB
    M[Monitors: pool utilization, p95 latency, queue depth] --> C[Controller with hysteresis]
    C -->|level| T{Throttle}
    R[Incoming request or job] --> K[Priority classifier]
    K --> T
    T -->|normal| A[Admit]
    T -->|elevated| D[Defer background, degrade optional features]
    T -->|high| Q[Queue or refuse normal priority]
    T -->|critical| X[Admit critical only, refuse the rest with 503]
```

El controlador convierte continuamente las mediciones en uno de unos cuantos niveles de presión. Cada solicitud pasa por el estrangulador, que mira el nivel actual y la prioridad de la solicitud y decide si admitirla, admitir una versión degradada, diferirla o rechazarla. A medida que baja la presión, el controlador desciende un nivel a la vez, esperando a que el sistema se mantenga sano antes de restaurar cada clase de trabajo.

## Ejemplo

El controlador lee las señales del cuello de botella, calcula un nivel de presión y solo desciende después de un periodo de enfriamiento, para evitar oscilaciones.

```typescript
export type Pressure = "normal" | "elevated" | "high" | "critical";
export type Priority = "critical" | "normal" | "background";

const LEVELS: Pressure[] = ["normal", "elevated", "high", "critical"];

export interface Signals {
  dbPoolUtilization: number; // 0..1
  p95LatencyMs: number;
}

export class ThrottleController {
  private level: Pressure = "normal";
  private lastRaisedAt = 0;

  constructor(
    private readonly readSignals: () => Signals,
    private readonly latencyObjectiveMs: number,
    private readonly stepDownAfterMs = 30_000,
    private readonly now: () => number = Date.now,
  ) {}

  get current(): Pressure {
    return this.level;
  }

  /** Call on a short interval, for example every second. */
  evaluate(): Pressure {
    const { dbPoolUtilization, p95LatencyMs } = this.readSignals();
    const latencyRatio = p95LatencyMs / this.latencyObjectiveMs;
    const target: Pressure =
      dbPoolUtilization > 0.95 || latencyRatio > 3 ? "critical"
      : dbPoolUtilization > 0.85 || latencyRatio > 1.5 ? "high"
      : dbPoolUtilization > 0.7 || latencyRatio > 1 ? "elevated"
      : "normal";

    const currentIndex = LEVELS.indexOf(this.level);
    const targetIndex = LEVELS.indexOf(target);
    if (targetIndex > currentIndex) {
      this.level = target; // escalate immediately
      this.lastRaisedAt = this.now();
    } else if (targetIndex < currentIndex && this.now() - this.lastRaisedAt >= this.stepDownAfterMs) {
      this.level = LEVELS[currentIndex - 1]; // recover one step at a time
      this.lastRaisedAt = this.now();
    }
    return this.level;
  }
}

export type Admission =
  | { action: "admit"; degraded: boolean }
  | { action: "defer"; retryAfterSeconds: number }
  | { action: "reject"; retryAfterSeconds: number };

export function admit(level: Pressure, priority: Priority): Admission {
  if (priority === "critical") return { action: "admit", degraded: level !== "normal" };
  switch (level) {
    case "normal":
      return { action: "admit", degraded: false };
    case "elevated":
      return priority === "background"
        ? { action: "defer", retryAfterSeconds: 300 }
        : { action: "admit", degraded: true };
    case "high":
      return priority === "background"
        ? { action: "defer", retryAfterSeconds: 900 }
        : { action: "reject", retryAfterSeconds: 5 };
    case "critical":
      return { action: "reject", retryAfterSeconds: priority === "background" ? 1800 : 15 };
  }
}
```

La API de citas lo integra. Las citas son críticas, las búsquedas de disponibilidad son normales y recurren a una caché cuando se degradan, y las exportaciones son trabajo en segundo plano que se difiere a una cola.

```typescript
declare const dbPool: { inUse: number; size: number };
declare const latencyTracker: { p95(): number };
declare function bookAppointment(request: Request): Promise<Response>;
declare function searchAvailability(request: Request, options: { useCache: boolean }): Promise<Response>;
declare function enqueueExport(request: Request, notBefore: Date): Promise<string>;
declare function startExport(request: Request): Promise<Response>;

const controller = new ThrottleController(
  () => ({ dbPoolUtilization: dbPool.inUse / dbPool.size, p95LatencyMs: latencyTracker.p95() }),
  200, // latency objective for the booking path
);
setInterval(() => {
  const before = controller.current;
  const after = controller.evaluate();
  if (before !== after) console.warn(`throttle level ${before} -> ${after}`);
}, 1_000);

function classify(url: URL): Priority {
  if (url.pathname.startsWith("/v1/appointments")) return "critical";
  if (url.pathname.startsWith("/v1/exports")) return "background";
  return "normal";
}

function unavailable(retryAfterSeconds: number): Response {
  return new Response(JSON.stringify({ error: "temporarily_throttled" }), {
    status: 503,
    headers: { "content-type": "application/json", "retry-after": String(retryAfterSeconds) },
  });
}

export async function handle(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const decision = admit(controller.current, classify(url));

  switch (decision.action) {
    case "reject":
      return unavailable(decision.retryAfterSeconds);
    case "defer": {
      const notBefore = new Date(Date.now() + decision.retryAfterSeconds * 1000);
      const jobId = await enqueueExport(request, notBefore);
      return Response.json({ jobId, status: "scheduled", notBefore }, { status: 202 });
    }
    case "admit":
      if (url.pathname.startsWith("/v1/appointments")) return bookAppointment(request);
      if (url.pathname.startsWith("/v1/exports")) return startExport(request);
      return searchAvailability(request, { useCache: decision.degraded });
  }
}
```

El lunes de la temporada de influenza, la utilización del pool cruza el 70 por ciento y el controlador pasa a «elevated». Las exportaciones se aceptan pero se programan para después (`202 Accepted` con un ID de proceso), y las búsquedas cambian a la disponibilidad en caché, lo que reduce mucho la carga de la base de datos. Si la presión sigue subiendo, las búsquedas de prioridad normal empiezan a recibir `503` con un `Retry-After` corto, pero el estrangulador nunca rechaza las citas. A medida que baja la carga, el controlador espera 30 segundos en cada nivel antes de restaurar la siguiente clase de trabajo.

## Cuándo usarlo

- Cargas de trabajo mixtas de distinta importancia comparten un cuello de botella que no puedes escalar rápido, como una base de datos primaria.
- Los picos de demanda están correlacionados entre muchos clientes, así que los límites de tasa por cliente no evitan la sobrecarga.
- Tienes trabajo que puede diferirse, degradarse o aproximarse sin romper promesas.
- Una dependencia posterior señala que está sobrecargada, y quieres hacer más lento tu propio consumo en consecuencia.
- Plataformas multiinquilino que necesitan proteger la salud general del servicio mientras respetan las prioridades de los inquilinos.

## Cuándo no usarlo

- Cuando el objetivo es una cuota fija y documentada por cliente por equidad o facturación. Eso es [Limitación de tasa](../limitación-de-tasa/).
- Cuando todo el trabajo es igual de crítico y nada puede diferirse ni degradarse. El estrangulamiento entonces se reduce a rechazar solicitudes, lo que es [Descarte de carga](../descarte-de-carga/).
- Cuando la capacidad puede agregarse más rápido de lo que se desarrolla la sobrecarga, por ejemplo, servicios sin estado con autoescalado rápido y margen de sobra.
- Cuando no tienes una señal confiable del cuello de botella. Un controlador impulsado por la métrica equivocada estrangula sistemas sanos e ignora los enfermos.
- Dentro de un pipeline de streaming donde el consumidor puede decirle directamente al productor que baje la velocidad. La [Contrapresión](../contrapresión/) es más simple y precisa ahí.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Mantiene el sistema por debajo de su punto de saturación ante picos correlacionados | Las personas usuarias y las funcionalidades de menor prioridad reciben peor servicio durante los picos |
| Protege el trabajo crítico sacrificando de forma deliberada el trabajo opcional | Requiere un modelo de prioridades con el que el negocio esté de acuerdo |
| Se adapta de forma automática; no hay una cuota fija que ajustar por cliente | Los ciclos de control pueden oscilar o reaccionar demasiado tarde sin un ajuste cuidadoso |
| Gana tiempo para que el autoescalado o las personas operadoras agreguen capacidad | Los caminos degradados y diferidos deben construirse y probarse |
| Convierte una falla al borde del precipicio en una gradual y observable | Es más difícil de predecir para los clientes que un límite de tasa publicado |

La tensión central está entre la capacidad de respuesta y la estabilidad. Un controlador que reacciona al instante ante cada tropiezo estrangula sin necesidad y oscila entre niveles, confundiendo a los clientes y a las personas operadoras. Uno que reacciona lento deja que el sistema cruce su punto de saturación antes de actuar, cuando la recuperación es mucho más difícil. La resolución habitual es asimétrica: escala rápido, recupérate despacio con histéresis, y actúa con base en señales adelantadas como la utilización del pool y la profundidad de la cola en lugar de las tasas de error, que solo suben después de que el daño ya está hecho.

## Notas de implementación

- **Estrangula sobre el cuello de botella real.** El CPU a menudo es la señal equivocada; la saturación del pool de conexiones, la profundidad de la cola y la latencia contra un objetivo normalmente son mejores.
- **Prefiere los rechazos baratos.** Decide antes de hacer trabajo caro, y haz que el rechazo en sí sea casi gratis.
- **Envía `Retry-After`.** Diles a los clientes cuándo devolver, y espera que usen el [Retroceso exponencial con fluctuación](../retroceso-exponencial-con-fluctuación/).
- **Elige los códigos de estatus con cuidado.** `503` señala un problema de capacidad del lado del servidor; `429` señala que el cliente envió demasiado. Algunas APIs usan `429` para ambos; sé consistente y documéntalo.
- **Haz explícita la prioridad.** Pasa un valor de prioridad o de criticidad con cada solicitud (algunos sistemas lo propagan entre llamadas de servicio), y usa una [Cola de prioridad](../cola-de-prioridad/) para el trabajo diferido.
- **Prueba los modos degradados.** Fuerza cada nivel de presión en staging y en los game days. Los caminos degradados que nunca se ejercitan fallan cuando se necesitan.
- **Combínalo con equidad por inquilino.** Dentro de una clase de prioridad, comparte de forma justa la capacidad restante para que un inquilino no pueda reclamarla toda; API Priority and Fairness de Kubernetes hace exactamente esto.

## Usos conocidos

- API Priority and Fairness de Kubernetes clasifica las solicitudes al servidor de API en niveles de prioridad y las encola de forma justa cuando el servidor está ocupado.
- El libro de Site Reliability Engineering de Google describe el estrangulamiento adaptativo del lado del cliente y la criticidad de las solicitudes para manejar la sobrecarga.
- Servicios de Microsoft Azure como Azure Resource Manager y Azure Storage estrangulan las solicitudes y devuelven indicaciones de `Retry-After` cuando se exceden los límites o la capacidad.
- Amazon DynamoDB rechaza las solicitudes que exceden la capacidad aprovisionada o de ráfaga con una excepción de estrangulamiento que los SDKs de AWS reintentan con retroceso.

## Patrones relacionados

- [Limitación de tasa](../limitación-de-tasa/): hace cumplir una cuota fija por cliente sin importar la carga del sistema; el estrangulamiento responde a la carga.
- [Descarte de carga](../descarte-de-carga/): la etapa final del estrangulamiento, que descarta trabajo por completo para sobrevivir.
- [Contrapresión](../contrapresión/): un consumidor que le pide a su productor que baje la velocidad, el análogo del estrangulamiento dentro de un pipeline.
- [Degradación elegante](../degradación-elegante/): el paso de «degradar las funcionalidades opcionales» de una política de estrangulamiento.
- [Nivelación de carga basada en colas](../nivelación-de-carga-basada-en-colas/): donde el trabajo diferido espera hasta que devuelva la capacidad.
- [Cola de prioridad](../cola-de-prioridad/): ordena el trabajo diferido para que lo más importante se ejecute primero.
- [Retroceso exponencial con fluctuación](../retroceso-exponencial-con-fluctuación/): cómo deberían responder los clientes al estrangulamiento.
- [Mamparo](../mamparo/): reserva capacidad por carga de trabajo, un complemento estático del estrangulamiento dinámico.

## Referencias y lecturas adicionales

- Microsoft, «Throttling pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/throttling>
- Microsoft, «Rate Limiting pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/rate-limiting-pattern>
- Betsy Beyer, Chris Jones, Jennifer Petoff y Niall Richard Murphy (editores), *Site Reliability Engineering*, O'Reilly, 2016, capítulo 21, «Handling Overload». <https://sre.google/sre-book/handling-overload/>
- Betsy Beyer, Chris Jones, Jennifer Petoff y Niall Richard Murphy (editores), *Site Reliability Engineering*, O'Reilly, 2016, capítulo 22, «Addressing Cascading Failures». <https://sre.google/sre-book/addressing-cascading-failures/>
- Amazon Builders' Library, «Using load shedding to avoid overload». <https://aws.amazon.com/builders-library/using-load-shedding-to-avoid-overload/>
- Amazon Builders' Library, «Fairness in multi-tenant systems». <https://aws.amazon.com/builders-library/fairness-in-multi-tenant-systems/>
- Documentación de Kubernetes, «API Priority and Fairness». <https://kubernetes.io/docs/concepts/cluster-administration/flow-control/>
- Amazon Web Services, «Throttle requests to your REST APIs for better throughput in API Gateway», Amazon API Gateway Developer Guide. <https://docs.aws.amazon.com/apigateway/latest/developerguide/api-gateway-request-throttling.html>
- Wikipedia, «Bandwidth throttling». <https://en.wikipedia.org/wiki/Bandwidth_throttling>
