---
title: Reintento
slug: reintento
category: resilience
kind: pattern
summary: Cuando una llamada falla por una razón que probablemente pasará, vuelve a intentarla un número acotado de veces, con un retraso, y solo si repetirla es seguro.
aliases:
  - Reintento con retroceso
  - Reintento automático
  - Retry
  - Retry with backoff
  - Automatic retry
tags:
  - fault-tolerance
  - distributed-systems
  - transient-faults
related:
  - retroceso-exponencial-con-fluctuación
  - tiempo-de-espera
  - interruptor-automático
  - clave-de-idempotencia
  - tormenta-de-reintentos
  - solicitudes-de-cobertura
  - alternativa-de-respaldo
  - propagación-de-plazos
---
# Reintento

## Resumen

El reintento vuelve a emitir una operación que falló por una falla transitoria, apostando a que el siguiente intento tendrá éxito. Una buena política de reintentos decide qué fallas vale la pena repetir, cuántos intentos hacer, cuánto esperar entre ellos y cuándo rendirse. Bien hecho, oculta los tropiezos breves que tiene todo sistema distribuido; mal hecho, convierte una interrupción pequeña en una grande.

## También conocido como

Reintento con retroceso (retry with backoff), reintento automático (automatic retry). Muchas bibliotecas cliente llaman a la configuración una "política de reintentos" o una "estrategia de reintentos".

## Intención

Permitir que una aplicación sobreviva a las fallas de corta duración en las llamadas remotas (conexiones caídas, indisponibilidad breve, limitación momentánea) sin mostrárselas a las personas usuarias, mientras se mantienen bajo un control firme la carga y la latencia extra que agregan los reintentos.

## Problema

Tu servicio de pedidos escribe cada pedido nuevo en una base de datos gestionada y luego publica un evento de "pedido realizado" en un broker de mensajes. La mayoría de los días esto funciona. Sin embargo, unas cuantas veces por hora una llamada falla: el balanceador de carga frente al broker recicla una conexión, la base de datos hace una conmutación por error a una réplica y rechaza conexiones durante dos segundos, o el broker responde `503 Service Unavailable` mientras rebalancea particiones. Cada falla dura menos de unos cuantos segundos, y una llamada idéntica un momento después tendría éxito.

Sin reintentos, cada uno de esos tropiezos se vuelve un checkout fallido y un ticket de soporte. El arreglo obvio es un ciclo que lo vuelva a intentar. Sin embargo, el ciclo ingenuo tiene sus propios problemas. Reintenta un `400 Bad Request` que fallará para siempre. Reintenta de inmediato, así que cae en la misma ventana de conmutación por error de dos segundos tres veces seguidas. Reintenta la captura de un pago que en realidad tuvo éxito en el servidor antes de que se perdiera la respuesta, y le cobra dos veces al cliente. Y cuando el broker de verdad está caído, cada instancia de cada servicio reintenta a la vez, multiplicando el tráfico que pega en un sistema que ya está en problemas.

Así que el problema es cómo repetir las llamadas fallidas cuando repetirlas ayuda, y solo entonces.

## Contexto y fuerzas

- **La mayoría de las fallas remotas son transitorias.** Los reinicios de conexión, las elecciones de líder, las conmutaciones por error y las respuestas de limitación normalmente se resuelven en milisegundos o segundos.
- **Algunas fallas son permanentes.** Los errores de validación, las fallas de autorización y "no encontrado" nunca tendrán éxito al reintentar.
- **Algunas fallas son ambiguas.** Un tiempo de espera agotado o una conexión caída no te dice si el servidor realizó la operación. Repetirla solo es seguro si la operación es [idempotente](https://en.wikipedia.org/wiki/Idempotence).
- **Los reintentos multiplican la carga.** Si cada una de tres capas reintenta tres veces, una solicitud de una persona usuaria puede volverse 27 llamadas a la capa inferior.
- **Las personas usuarias tienen un presupuesto de latencia.** Reintentar durante 90 segundos una solicitud que la persona abandona a los 5 no le ayuda a nadie.
- **Los reintentos sincronizados chocan.** Los clientes que fallaron juntos y reintentan con el mismo calendario vuelven a fallar juntos.

## Solución

Envuelve la llamada remota en una política de reintentos que responda explícitamente cuatro preguntas:

1. **¿Esta falla se puede reintentar?** Clasifica los resultados. Los errores de conexión, los tiempos de espera agotados en llamadas idempotentes, `408`, `429 Too Many Requests`, `502`, `503` y `504` normalmente sí. Las demás respuestas `4xx` no.
2. **¿Es seguro repetir esta operación?** Las lecturas y las escrituras naturalmente idempotentes (`PUT` de un recurso completo, `DELETE`) lo son. Las escrituras no idempotentes son seguras solo con una [Clave de idempotencia](../clave-de-idempotencia/) que el servidor respete.
3. **¿Cuánto esperar?** Usa un retraso que crezca entre intentos, normalmente un [Retroceso exponencial con fluctuación](../retroceso-exponencial-con-fluctuación/). Respeta un encabezado `Retry-After` proporcionado por el servidor cuando esté presente.
4. **¿Cuándo detenerse?** Limita tanto el número de intentos como el tiempo total transcurrido, y respeta la fecha límite y la cancelación de quien llama.

Los participantes son:

- **Quien llama**: el código que necesita el resultado.
- **Política de reintentos**: el clasificador, el límite de intentos, el calendario de retrasos y el presupuesto total.
- **Operación**: la llamada remota, idealmente con su propio [Tiempo de espera](../tiempo-de-espera/) por intento.
- **Reloj y dormidor**: inyectables para que las pruebas no esperen de verdad.

El reintento pertenece a una sola capa de la pila, normalmente la más cercana a la solicitud de cara a la persona usuaria que todavía puede ver todo el presupuesto, o la más cercana a la dependencia que falla si la biblioteca cliente ya reintenta. Elige una y apaga los reintentos en las demás.

## Estructura

```mermaid
sequenceDiagram
    participant C as Caller
    participant P as Retry policy
    participant S as Remote service
    C->>P: execute(operation)
    P->>S: attempt 1
    S-->>P: 503 Service Unavailable
    P->>P: retryable? budget left? wait with backoff
    P->>S: attempt 2
    S-->>P: connection reset
    P->>P: retryable? budget left? wait longer
    P->>S: attempt 3
    S-->>P: 200 OK
    P-->>C: result
```

Quien llama le entrega la operación a la política y recibe un resultado o el último error. Entre intentos, la política se hace dos preguntas: ¿vale la pena reintentar este error?, y ¿queda presupuesto (intentos, tiempo transcurrido, la fecha límite de quien llama)? Si alguna respuesta es no, la política se detiene y vuelve a lanzar el error. De otro modo, duerme durante un retraso creciente y aleatorio y vuelve a intentar.

## Ejemplo

Esta política clasifica los errores, respeta `Retry-After`, usa retroceso exponencial con tope y fluctuación completa, hace cumplir tanto un límite de intentos como un presupuesto de tiempo transcurrido, y se detiene cuando se dispara el `AbortSignal` de quien llama.

```typescript
export class HttpError extends Error {
  constructor(
    public readonly status: number,
    public readonly retryAfterMs?: number,
  ) {
    super(`HTTP ${status}`);
    this.name = "HttpError";
  }
}

export interface RetryOptions {
  maxAttempts: number;     // including the first attempt
  baseDelayMs: number;
  maxDelayMs: number;
  totalBudgetMs: number;   // give up once this much time has passed
  isRetryable?: (error: unknown) => boolean;
  onRetry?: (attempt: number, delayMs: number, error: unknown) => void;
  signal?: AbortSignal;
  now?: () => number;
  random?: () => number;
}

const RETRYABLE_STATUS = new Set([408, 429, 502, 503, 504]);

export function defaultIsRetryable(error: unknown): boolean {
  if (error instanceof HttpError) return RETRYABLE_STATUS.has(error.status);
  if (error instanceof DOMException && error.name === "TimeoutError") return true;
  return error instanceof TypeError; // fetch reports network failures as TypeError
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason);
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal?.reason);
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

export async function withRetry<T>(
  operation: (attempt: number) => Promise<T>,
  options: RetryOptions,
): Promise<T> {
  const now = options.now ?? Date.now;
  const random = options.random ?? Math.random;
  const isRetryable = options.isRetryable ?? defaultIsRetryable;
  const startedAt = now();

  for (let attempt = 1; ; attempt++) {
    options.signal?.throwIfAborted();
    try {
      return await operation(attempt);
    } catch (error) {
      if (attempt >= options.maxAttempts || !isRetryable(error)) throw error;

      const ceiling = Math.min(options.maxDelayMs, options.baseDelayMs * 2 ** (attempt - 1));
      let delayMs = Math.floor(random() * ceiling); // full jitter
      if (error instanceof HttpError && error.retryAfterMs !== undefined) {
        delayMs = Math.max(delayMs, error.retryAfterMs);
      }
      if (now() - startedAt + delayMs > options.totalBudgetMs) throw error;

      options.onRetry?.(attempt, delayMs, error);
      await sleep(delayMs, options.signal);
    }
  }
}
```

Ahora el servicio de pedidos la usa para publicar un evento. La publicación lleva una clave de idempotencia derivada del pedido, así que un reintento después de una falla ambigua no puede producir un evento duplicado.

```typescript
interface OrderPlaced {
  orderId: string;
  customerId: string;
  totalCents: number;
}

function parseRetryAfter(header: string | null): number | undefined {
  if (header === null) return undefined;
  const seconds = Number(header);
  if (Number.isFinite(seconds)) return seconds * 1000;
  const date = Date.parse(header);
  return Number.isNaN(date) ? undefined : Math.max(0, date - Date.now());
}

export async function publishOrderPlaced(event: OrderPlaced, signal: AbortSignal): Promise<void> {
  await withRetry(
    async () => {
      const response = await fetch("https://events.internal.example.com/v1/topics/orders", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "idempotency-key": `order-placed-${event.orderId}`,
        },
        body: JSON.stringify(event),
        signal: AbortSignal.any([signal, AbortSignal.timeout(1_500)]),
      });
      if (!response.ok) {
        throw new HttpError(response.status, parseRetryAfter(response.headers.get("retry-after")));
      }
    },
    {
      maxAttempts: 4,
      baseDelayMs: 100,
      maxDelayMs: 2_000,
      totalBudgetMs: 5_000,
      signal,
      onRetry: (attempt, delayMs, error) =>
        console.warn(`publish retry ${attempt} in ${delayMs} ms`, { orderId: event.orderId, error }),
    },
  );
}
```

Unas cuantas cosas hacen trabajo real aquí. Cada intento tiene su propio tiempo de espera de 1.5 segundos, combinado con la señal de quien llama, así que un intento colgado no puede comerse todo el presupuesto. La revisión de `totalBudgetMs` se niega a empezar una espera que excedería el presupuesto. Y `onRetry` registra cada reintento, porque una tasa de reintentos en aumento suele ser el primer síntoma visible de una dependencia en problemas.

## Cuándo usarlo

- Llamadas a servicios remotos, bases de datos, colas o APIs en la nube que documentan modos de falla transitorios (conmutaciones por error, limitación, despliegues graduales).
- Operaciones idempotentes, o no idempotentes protegidas por una clave de idempotencia o una revisión de deduplicación del lado del servidor.
- Trabajo en segundo plano y por lotes donde unos segundos de latencia extra cuestan poco y un trabajo fallido cuesta mucho.
- Respuestas que invitan de forma explícita a reintentar, como `429` o `503` con un encabezado `Retry-After`.
- El establecimiento de conexiones, donde una conexión nueva a menudo cae en un host sano.

## Cuándo no usarlo

- Errores que no cambiarán al repetirse: fallas de validación, `401`, `403`, `404`, conflictos `409` que necesitan a una persona o una solicitud distinta.
- Operaciones no idempotentes sin deduplicación, como "anexar una entrada al libro mayor" o "enviar un correo", donde un duplicado es peor que una falla.
- Cuando una capa inferior ya reintenta. Los reintentos apilados se multiplican; desactiva uno de ellos.
- Cuando la dependencia está claramente caída durante un periodo sostenido. Deja que un [Interruptor automático](../interruptor-automático/) falle rápido en su lugar.
- Solicitudes interactivas cuyo presupuesto de latencia ya se gastó. Devuelve un error o usa una [Alternativa de respaldo](../alternativa-de-respaldo/).
- Como arreglo para un error determinista o un problema de capacidad. Reintentar contra un servicio sobrecargado solo lo sobrecarga más.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Oculta las fallas transitorias que de otro modo llegarían a las personas usuarias | Agrega latencia a cada solicitud que falla y luego se reintenta |
| Barato de agregar, en especial mediante una biblioteca | Multiplica la carga sobre una dependencia en problemas |
| Mejora las tasas de éxito del trabajo en segundo plano y por lotes | Arriesga efectos secundarios duplicados en operaciones no idempotentes |
| Funciona con pistas del servidor como `Retry-After` | Puede ocultar problemas reales a menos que se midan los reintentos |
| Se compone con los tiempos de espera, los interruptores y el retroceso | Los reintentos apilados entre capas se amplifican de forma exponencial |

La tensión central está entre la persistencia y la contención. Cada reintento aumenta la probabilidad de que esta solicitud tenga éxito, y cada reintento agrega carga justo en el momento en que la dependencia es menos capaz de absorberla. Cuando las fallas son raras e independientes, los reintentos son casi gratis y muy efectivos. Cuando las fallas están correlacionadas (una interrupción real), los reintentos de miles de clientes se vuelven una [Tormenta de reintentos](../tormenta-de-reintentos/). Las buenas políticas lo resuelven reintentando un poco, retrocediendo rápido, limitando el tráfico total de reintentos y entregando las fallas sostenidas a un interruptor automático.

## Notas de implementación

- **Usa un presupuesto de reintentos.** Además de los límites de intentos por solicitud, limita los reintentos como fracción del tráfico total (por ejemplo, los reintentos pueden agregar a lo más un 10 por ciento al volumen de solicitudes). Algunas service meshes y los kits de desarrollo de software (SDKs) de Amazon Web Services (AWS) usan un token bucket para esto, así que los reintentos se detienen de forma automática cuando fallan la mayoría de las llamadas.
- **Reintenta en una sola capa.** En una cadena de servicios, reintenta en el borde o en el cliente de la dependencia, no en ambos. Pasa hacia abajo el plazo restante con la [Propagación de plazos](../propagación-de-plazos/) para que las capas internas no reintenten más allá de él.
- **Haz idempotente la operación primero.** Los reintentos sin idempotencia son un generador de efectos secundarios duplicados. Genera la clave una vez, antes del primer intento, y reutilízala en cada intento.
- **Distingue los tiempos de espera en lecturas y escrituras.** Una lectura que agotó su tiempo de espera siempre es segura de reintentar. Una escritura que agotó su tiempo de espera es segura solo con deduplicación.
- **No reintentes dentro de una transacción que estás por revertir.** Reintenta toda la unidad de trabajo, no una sentencia a la mitad de ella.
- **Registra y cuenta los reintentos.** Emite una métrica por número de intento. Un sistema sano muestra casi todos los éxitos en el intento 1.
- **Prueba con inyección de fallas.** Inyecta `503`, reinicios de conexión y respuestas lentas en las pruebas, y usa un reloj y una fuente aleatoria inyectables para que las pruebas se ejecuten al instante y de forma determinista.
- **Variante: cobertura.** En lugar de esperar una falla, las [Solicitudes de cobertura](../solicitudes-de-cobertura/) envían una segunda copia después de un retraso corto y toman la respuesta que llegue primero. Eso cambia carga extra por una menor latencia de cola.

## Usos conocidos

- Los SDKs de AWS implementan modos de reintento estándar y adaptativo con retroceso exponencial, fluctuación y una cuota de reintentos del lado del cliente.
- Las bibliotecas cliente de Google Cloud siguen una estrategia de reintentos documentada para Cloud Storage y otros servicios.
- Polly (.NET) y Resilience4j (Java) proporcionan estrategias de reintento configurables.
- gRPC admite políticas de reintento declaradas en la configuración del servicio, con limitación de reintentos para acotar la carga.
- Las service meshes como Istio y Linkerd reintentan las solicitudes fallidas en el proxy, y Linkerd usa presupuestos de reintentos.

## Patrones relacionados

- [Retroceso exponencial con fluctuación](../retroceso-exponencial-con-fluctuación/): el calendario de retrasos que deberían usar la mayoría de las políticas de reintentos.
- [Tiempo de espera](../tiempo-de-espera/): acota cada intento para que los reintentos puedan ocurrir siquiera.
- [Interruptor automático](../interruptor-automático/): deja de reintentar cuando una falla es sostenida en lugar de transitoria.
- [Clave de idempotencia](../clave-de-idempotencia/): hace seguras de repetir las operaciones no idempotentes.
- [Tormenta de reintentos](../tormenta-de-reintentos/): el antipatrón que producen los reintentos sin control.
- [Solicitudes de cobertura](../solicitudes-de-cobertura/): un pariente proactivo que envía un duplicado antes de que falle el primer intento.
- [Alternativa de respaldo](../alternativa-de-respaldo/): qué hacer cuando se agotan los reintentos.
- [Propagación de plazos](../propagación-de-plazos/): mantiene los reintentos dentro del presupuesto de tiempo total de quien llama.

## Referencias y lecturas adicionales

- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, 2.ª edición, Pragmatic Bookshelf, 2018. <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Microsoft, "Retry pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/retry>
- Microsoft, "Transient fault handling", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/best-practices/transient-faults>
- Microsoft, "Retry Storm antipattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/retry-storm/>
- Marc Brooker, "Timeouts, retries, and backoff with jitter", Amazon Builders' Library. <https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/>
- Betsy Beyer, Chris Jones, Jennifer Petoff y Niall Richard Murphy (editores), *Site Reliability Engineering*, O'Reilly, 2016, capítulo 22, "Addressing Cascading Failures". <https://sre.google/sre-book/addressing-cascading-failures/>
- AWS, "Retry behavior", AWS SDKs and Tools Reference Guide. <https://docs.aws.amazon.com/sdkref/latest/guide/feature-retry-behavior.html>
- gRPC, guía "Retry". <https://grpc.io/docs/guides/retry/>
- Documentación de Polly, "Retry resilience strategy". <https://www.pollydocs.org/strategies/retry.html>
- Brandur Leach, "Designing robust and predictable APIs with idempotency", blog de Stripe, 2017. <https://stripe.com/blog/idempotency>
