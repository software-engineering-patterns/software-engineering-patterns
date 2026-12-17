---
title: Solicitudes de cobertura
slug: solicitudes-de-cobertura
category: resilience
kind: pattern
summary: Envía una solicitud a una réplica y, si no ha respondido dentro de una latencia típica, envía una copia a otra réplica y usa la que responda primero.
aliases:
  - Cobertura de solicitudes
  - Reintento especulativo
  - Solicitudes de respaldo
  - Hedged Requests
  - Request Hedging
  - Speculative Retry
  - Backup Requests
tags:
  - tail-latency
  - distributed-systems
  - performance
  - replication
related:
  - reintento
  - tiempo-de-espera
  - propagación-de-plazos
  - fusión-de-solicitudes
  - descarte-de-carga
  - clave-de-idempotencia
  - mamparo
---
# Solicitudes de cobertura

## Resumen

Una solicitud de cobertura empieza llamando a una réplica de un servicio. Si no llega ninguna respuesta dentro de un retraso corto, normalmente alrededor de la latencia del percentil 95, el cliente envía la misma solicitud a una segunda réplica, toma la primera respuesta que devuelva y cancela la otra. Pagas un pequeño porcentaje de carga extra para cortar la cola lenta de la distribución de latencias.

## También conocido como

Cobertura de solicitudes (request hedging), solicitudes de respaldo (backup requests) y, en Apache Cassandra, reintento especulativo (speculative retry, también llamado protección de lectura rápida). Dean y Barroso describen las solicitudes de cobertura junto con una variante cercana, las solicitudes atadas (tied requests), en la que ambas copias se envían a la vez y los servidores se cancelan entre sí.

## Intención

Hacer que el pequeño porcentaje de solicitudes más lentas sea casi tan rápido como la solicitud típica, poniendo a competir una copia redundante contra una rezagada en lugar de esperarla, mientras se mantiene pequeña y acotada la carga agregada.

## Problema

Imagina una página de producto que necesita datos de 40 llamadas a backends: precios, existencias, reseñas, estimaciones de envío. Cada backend es rápido en promedio. Su latencia mediana es de 8 ms y su [percentil](https://en.wikipedia.org/wiki/Percentile) 99 es de 120 ms, porque de vez en cuando un servidor hace una pausa para la recolección de basura, se dispara una cola de disco, un vecino ruidoso le roba la CPU o se ejecuta una compactación en segundo plano.

Una llamada lenta de cada cien suena inofensiva. Pero la página espera las 40 llamadas, así que la página es lenta cada vez que cualquiera de ellas es lenta. La probabilidad de que las 40 eviten la cola del 1 % es 0,99 elevado a la 40, más o menos 67 %. Un tercio de las vistas de la página ahora tardan al menos 120 ms, aunque cada servicio individual cumple su propia meta de latencia. El reparto convierte a las rezagadas raras en el caso común. Dean y Barroso llaman a este efecto «the tail at scale» (la cola a escala).

No puedes arreglar esto haciendo que cada servidor sea más rápido en la cola. Las pausas vienen del hardware compartido, el trabajo de mantenimiento, el encolamiento y el sistema operativo; puedes reducirlas, pero nunca eliminarlas. Lo que sí puedes aprovechar es que la lentitud normalmente es local y temporal. La réplica que está atascada en una pausa de recolección de basura en este momento es una mala opción, mientras que otra réplica con los mismos datos probablemente está bien.

Un simple [Tiempo de espera](../tiempo-de-espera/) seguido de un [Reintento](../reintento/) no ayuda mucho. Si el tiempo de espera es corto, abandonas solicitudes que estaban por terminar y duplicas el trabajo. Si es largo, ya esperaste la mayor parte de la cola antes de que el reintento siquiera empiece.

## Contexto y fuerzas

- **La latencia de cola domina el reparto.** Cuantas más llamadas dependen de una solicitud, más decide la más lenta la experiencia de la persona usuaria.
- **La variabilidad es mayormente transitoria.** Una réplica dada es lenta durante milisegundos o segundos, no para siempre, y distintas réplicas rara vez son lentas en el mismo momento.
- **El trabajo redundante cuesta capacidad.** Cada copia extra consume CPU, red y tiempo de base de datos. Enviados sin cuidado, los duplicados pueden duplicar la carga y crear la misma lentitud que intentabas evitar.
- **Solo algunas operaciones se pueden duplicar de forma segura.** Las lecturas normalmente son inofensivas de ejecutar dos veces. Las escrituras, los cargos y cualquier cosa con efectos secundarios no, a menos que lleven una [Clave de idempotencia](../clave-de-idempotencia/).
- **Esperar un poco es barato.** La mayoría de las solicitudes terminan rápido. Retrasar la cobertura hasta que la solicitud típica ya habría respondido significa que solo duplicas las pocas que de verdad son lentas.
- **La cancelación no está garantizada.** La copia perdedora puede ya estar ejecutándose en el servidor. Cancelarla ahorra recursos solo si el servidor respeta la cancelación.

## Solución

Emite la solicitud a una réplica e inicia un temporizador. Si la respuesta llega antes de que se dispare el temporizador, terminaste y no se envió trabajo extra. Si el temporizador se dispara primero, envía una segunda copia a una réplica distinta. Usa la respuesta que llegue primero y cancela la otra. Opcionalmente repite para una tercera copia, aunque dos bastan en la mayoría de los sistemas.

El retraso es el parámetro clave. Dean y Barroso sugieren diferir la cobertura hasta que la primera solicitud lleve pendiente más que la latencia esperada del percentil 95 para esa clase de solicitud. Eso limita la carga extra a más o menos el 5 % de las solicitudes mientras corta la mayor parte de la cola. En el benchmark de su artículo, leyendo 1000 claves repartidas en 100 servidores, cubrir después de un retraso de 10 ms redujo la latencia del percentil 99,9 de 1800 ms a 74 ms enviando solo un 2 % más de solicitudes.

Los participantes son:

- **Cliente**: necesita una respuesta y no le importa qué réplica la dé.
- **Política de cobertura**: guarda el retraso (a menudo adaptativo, derivado de las latencias recientes), el número máximo de copias y la regla de qué fallos disparan un intento extra inmediato.
- **Conjunto de réplicas**: dos o más servidores que pueden responder cada uno la solicitud de forma equivalente.
- **Presupuesto de cobertura**: un limitador que acota las coberturas a una fracción pequeña del tráfico total, para que la cobertura se apague sola cuando todo el sistema es lento y no solo una réplica.
- **Canal de cancelación**: cómo les dice el cliente a los intentos perdedores que se detengan, como un `AbortSignal`, un `RST_STREAM` de HTTP/2 o una cancelación de gRPC.

El presupuesto merece énfasis. Cuando una réplica es lenta, una cobertura rescata la solicitud. Cuando todas las réplicas son lentas porque el sistema está sobrecargado, cubrir cada solicitud duplica la carga y empeora las cosas. Un presupuesto que permite coberturas para, digamos, el 5 % de las solicitudes mantiene útil el patrón en el primer caso e inofensivo en el segundo.

## Estructura

```mermaid
sequenceDiagram
    participant C as Client
    participant H as Hedging policy
    participant A as Replica A
    participant B as Replica B
    C->>H: get(product 42)
    H->>A: request (attempt 1)
    Note over H: wait hedge delay (p95, e.g. 15 ms)
    H->>H: budget allows a hedge?
    H->>B: request (attempt 2)
    B-->>H: response
    H-->>C: response from B
    H-)A: cancel attempt 1
```

El cliente llama a la política de cobertura, que reenvía la solicitud a la réplica A y espera. La réplica A está atascada, así que después del retraso de cobertura la política revisa el presupuesto y envía la misma solicitud a la réplica B. B responde primero; la política le devuelve al cliente la respuesta de B y cancela el intento pendiente en A. Si A hubiera respondido dentro del retraso, nunca se habría contactado a B.

## Ejemplo

Esta implementación en TypeScript pone a competir los intentos contra un retraso de cobertura derivado de las latencias recientes, acota las coberturas con un presupuesto proporcional, lanza el siguiente intento de inmediato cuando uno falla rápido y aborta a los perdedores.

```typescript
export class LatencyTracker {
  private readonly samples: number[] = [];
  constructor(private readonly capacity = 500, private readonly fallbackMs = 50) {}

  record(ms: number): void {
    this.samples.push(ms);
    if (this.samples.length > this.capacity) this.samples.shift();
  }

  percentile(p: number): number {
    if (this.samples.length < 50) return this.fallbackMs; // not enough data yet
    const sorted = [...this.samples].sort((a, b) => a - b);
    return sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))];
  }
}

/** Each primary request earns a fraction of a token; each hedge spends one. */
export class HedgeBudget {
  private tokens: number;
  constructor(private readonly ratio = 0.05, private readonly maxTokens = 10) {
    this.tokens = maxTokens;
  }
  onRequest(): void {
    this.tokens = Math.min(this.maxTokens, this.tokens + this.ratio);
  }
  tryAcquire(): boolean {
    if (this.tokens < 1) return false;
    this.tokens -= 1;
    return true;
  }
}

export interface HedgeOptions {
  replicas: readonly string[];
  maxAttempts: number;
  hedgeDelayMs: number;
  budget: HedgeBudget;
  tracker: LatencyTracker;
  signal?: AbortSignal;
}

export function hedged<T>(
  attempt: (replica: string, signal: AbortSignal) => Promise<T>,
  options: HedgeOptions,
): Promise<T> {
  const { replicas, maxAttempts, hedgeDelayMs, budget, tracker, signal } = options;
  options.budget.onRequest();

  return new Promise<T>((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason);

    const controllers: AbortController[] = [];
    const errors: unknown[] = [];
    let launched = 0;
    let failed = 0;
    let done = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const finish = () => {
      done = true;
      clearTimeout(timer);
      signal?.removeEventListener("abort", onCallerAbort);
      for (const c of controllers) c.abort(new Error("hedge lost the race"));
    };
    const onCallerAbort = () => {
      if (done) return;
      finish();
      reject(signal!.reason);
    };
    signal?.addEventListener("abort", onCallerAbort, { once: true });

    const launch = () => {
      if (done || launched >= maxAttempts) return;
      const replica = replicas[launched % replicas.length];
      const controller = new AbortController();
      controllers.push(controller);
      launched++;
      const startedAt = performance.now();

      attempt(replica, controller.signal).then(
        (value) => {
          if (done) return;
          tracker.record(performance.now() - startedAt);
          finish();
          resolve(value);
        },
        (error: unknown) => {
          if (done) return;
          errors.push(error);
          failed++;
          if (launched < maxAttempts) {
            clearTimeout(timer); // failed fast: do not wait for the timer
            launch();
          } else if (failed === launched) {
            finish();
            reject(new AggregateError(errors, "all hedged attempts failed"));
          }
        },
      );

      clearTimeout(timer);
      if (launched < maxAttempts) {
        timer = setTimeout(() => {
          if (!done && budget.tryAcquire()) launch();
        }, hedgeDelayMs);
      }
    };

    launch();
  });
}
```

Este es el helper en uso para un catálogo de productos atendido por tres réplicas de lectura. El retraso de cobertura es el percentil 95 actual, recalculado por llamada, y el plazo propio de quien llama se respeta mediante `signal`.

```typescript
interface Product { sku: string; name: string; priceCents: number; stock: number }

const catalogReplicas = [
  "https://catalog-a.internal.example.com",
  "https://catalog-b.internal.example.com",
  "https://catalog-c.internal.example.com",
] as const;

const catalogLatency = new LatencyTracker(1_000, 40);
const catalogBudget = new HedgeBudget(0.05, 20);

export async function getProduct(sku: string, signal?: AbortSignal): Promise<Product> {
  // Rotate the starting replica so primaries spread across the set.
  const offset = Math.floor(Math.random() * catalogReplicas.length);
  const replicas = catalogReplicas.map((_, i) => catalogReplicas[(i + offset) % catalogReplicas.length]);

  return hedged(
    async (baseUrl, attemptSignal) => {
      const response = await fetch(`${baseUrl}/v1/products/${encodeURIComponent(sku)}`, {
        signal: AbortSignal.any([attemptSignal, AbortSignal.timeout(1_000)]),
      });
      if (!response.ok) throw new Error(`catalog ${baseUrl} returned ${response.status}`);
      return (await response.json()) as Product;
    },
    {
      replicas,
      maxAttempts: 2,
      hedgeDelayMs: catalogLatency.percentile(95),
      budget: catalogBudget,
      tracker: catalogLatency,
      signal,
    },
  );
}

const product = await getProduct("SKU-4417", AbortSignal.timeout(300));
console.log(`${product.name}: ${product.stock} in stock`);
```

Unos cuantos detalles importan. La operación es una lectura, así que ejecutarla dos veces es inofensivo. `maxAttempts: 2` significa como mucho una cobertura por llamada. El presupuesto se rellena al 5 % de las solicitudes, así que una lentitud de toda la flota lo agota rápido y la cobertura se detiene sola. Y el tiempo de espera por intento más la señal de quien llama significan que ninguna copia puede sobrevivir al interés de quien llama en la respuesta.

## Cuándo usarlo

- Servicios mayormente de lectura con varias réplicas equivalentes: almacenes clave-valor, fragmentos de búsqueda, cachés, consultas de catálogo y de perfiles.
- Solicitudes que se reparten a muchos backends, donde la llamada más lenta fija la latencia total.
- Distribuciones de latencia con una cola larga y delgada: una mediana rápida y rezagadas ocasionales causadas por pausas, compactaciones o vecinos ruidosos.
- Caminos interactivos donde la latencia del percentil 99 es parte de un objetivo de cara a la persona usuaria.
- Operaciones que son idempotentes por naturaleza, o que se hacen seguras de repetir con una clave de idempotencia.

## Cuándo no usarlo

- Escrituras no idempotentes, pagos o cualquier cosa que envíe un correo o despache una caja. Dos copias significan dos efectos secundarios.
- Cuando solo hay una réplica, o todas las réplicas comparten el cuello de botella que causa la lentitud (la misma base de datos primaria sobrecargada, por ejemplo).
- Cuando el sistema ya está cerca de su capacidad. Las copias extra lo empujan al borde; usa en su lugar el [Descarte de carga](../descarte-de-carga/) o la [Contrapresión](../contrapresión/).
- Cuando la latencia es uniformemente alta en lugar de tener una cola larga. Si cada solicitud tarda 200 ms, una cobertura en el percentil 95 simplemente duplica el trabajo.
- Cuando el servidor no puede cancelar el trabajo. Entonces cada cobertura cuesta una solicitud duplicada completa, y tu presupuesto debe tomarlo en cuenta.
- Operaciones caras como las consultas analíticas grandes, donde un duplicado cuesta mucho más que la latencia que ahorra.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Corta de forma dramática la latencia de cola por una cantidad pequeña y acotada de carga extra | Agrega carga, lo que puede amplificar una sobrecarga si no tiene presupuesto |
| Esquiva la lentitud transitoria y local sin necesidad de diagnosticarla | Solo es segura para operaciones idempotentes |
| Funciona desde el lado del cliente, sin cambiar los servidores | El seguimiento de latencias, los presupuestos y la cancelación agregan una complejidad real |
| Se combina bien con la replicación que ya tienes por durabilidad | Las copias perdedoras pueden terminar igualmente si no se respeta la cancelación |
| Da una perilla directa y ajustable para la latencia p99 | Oculta las réplicas lentas, lo que puede retrasar la corrección de la causa raíz |

La tensión central está entre la latencia y la carga. Un retraso de cobertura corto rescata más solicitudes pero envía más duplicados; uno largo es más barato pero rescata menos. Empieza con el percentil 95, acota las coberturas con un presupuesto y mide tanto la mejora de latencia como las solicitudes extra. La cobertura vale la pena cuando unos cuantos puntos porcentuales más de tráfico compran un gran recorte en el percentil 99 o 99,9, y no cuando las copias extra empiezan a subir la mediana.

## Notas de implementación

- **Cubre ante el retraso, reintenta ante el fallo.** Son disparadores distintos. Un reintento se ejecuta después de que un intento falló; una cobertura se ejecuta mientras el primer intento todavía está en vuelo. El ejemplo hace ambas cosas: cubre después del retraso y lanza el siguiente intento de inmediato si un intento falla rápido.
- **Elige una réplica distinta.** Una cobertura al mismo servidor sobrecargado no sirve de nada. Rota, o pídele al balanceador de carga que excluya la réplica que ya se intentó.
- **Mide la latencia sin sesgo.** Registrar solo los intentos ganadores sesga el percentil hacia abajo. Mide por separado la latencia de los primeros intentos cuando puedas, y mantén medidores separados por clase de solicitud, porque «obtener un producto» y «buscar» tienen distribuciones muy distintas.
- **Ata las copias en el servidor.** Las solicitudes atadas de Dean y Barroso permiten que cada servidor le diga al otro: «Ya empecé esto; descarta la tuya». Esto evita el trabajo duplicado cuando ambas copias llegan a las colas al mismo tiempo.
- **Propaga la cancelación.** Pasa la señal del intento hasta el driver de la base de datos, para que una cobertura cancelada de verdad se detenga. Consulta [Propagación de plazos](../propagación-de-plazos/).
- **No la confundas con la fusión.** La [Fusión de solicitudes](../fusión-de-solicitudes/) une solicitudes idénticas concurrentes en una sola llamada; la cobertura duplica a propósito una solicitud. Pueden coexistir: primero fusiona, luego cubre la única llamada que queda.
- **Vigila la tasa de cobertura.** Emite una métrica de las coberturas enviadas y de las que ganaron. Una tasa de cobertura creciente es una advertencia temprana de que una réplica se está degradando.
- **Prueba con retrasos inyectados.** Haz que una réplica falsa duerma 500 ms en el 2 % de las llamadas, y verifica que el percentil 99 se desplome mientras la tasa de solicitudes extra se mantiene cerca del presupuesto.

## Usos conocidos

- Google describió las solicitudes de cobertura y las atadas en sistemas como BigTable en «The Tail at Scale».
- gRPC admite una política de cobertura en su configuración de servicio, con `hedgingDelay`, `maxAttempts` y estrangulamiento, como se especifica en la propuesta A6 de gRPC.
- El proxy Envoy admite la cobertura de solicitudes, incluida la cobertura ante los tiempos de espera por intento.
- Polly para .NET ofrece una estrategia de resiliencia de cobertura, también expuesta mediante Microsoft.Extensions.Http.Resilience.
- La opción de tabla `speculative_retry` de Apache Cassandra envía una lectura a otra réplica cuando la primera es más lenta que un percentil configurado.

## Patrones relacionados

- [Reintento](../reintento/): repite después de un fallo; una cobertura duplica antes de cualquier fallo, disparada por el retraso.
- [Tiempo de espera](../tiempo-de-espera/): acota cada intento, incluidas las copias de cobertura.
- [Propagación de plazos](../propagación-de-plazos/): asegura que las coberturas canceladas y las solicitudes expiradas dejen de hacer trabajo río abajo.
- [Fusión de solicitudes](../fusión-de-solicitudes/): el movimiento opuesto, que une solicitudes duplicadas para reducir la carga en lugar de agregar una copia para reducir la latencia.
- [Descarte de carga](../descarte-de-carga/): protege a los servidores cuando las coberturas y los reintentos empujan demasiado la carga total.
- [Clave de idempotencia](../clave-de-idempotencia/): hace tolerable enviar más de una vez operaciones que de otro modo serían inseguras.
- [Mamparo](../mamparo/): limita cuántas coberturas concurrentes puede absorber cualquier dependencia.

## Referencias y lecturas adicionales

- Jeffrey Dean y Luiz André Barroso, «The Tail at Scale», *Communications of the ACM* 56(2), 2013. <https://doi.org/10.1145/2408776.2408794>
- gRPC, guía «Request Hedging». <https://grpc.io/docs/guides/request-hedging/>
- Propuesta A6 de gRPC, «gRPC Retry Design», que especifica las políticas de cobertura. <https://github.com/grpc/proposal/blob/master/A6-client-retries.md>
- Documentación del proxy Envoy, «HTTP routing: Request hedging». <https://www.envoyproxy.io/docs/envoy/latest/intro/arch_overview/http/http_routing>
- Documentación de Polly, «Hedging resilience strategy». <https://www.pollydocs.org/strategies/hedging.html>
- Ashish Vulimiri, Philip Brighten Godfrey, Radhika Mittal, Justine Sherry, Sylvia Ratnasamy y Scott Shenker, «Low Latency via Redundancy», ACM CoNEXT, 2013.
- Marc Brooker, «Timeouts, retries, and backoff with jitter», Amazon Builders' Library. <https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/>
