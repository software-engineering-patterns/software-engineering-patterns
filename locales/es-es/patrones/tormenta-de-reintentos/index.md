---
title: Tormenta de reintentos
slug: tormenta-de-reintentos
category: anti-patterns
kind: anti-pattern
summary: Los clientes reintentan las solicitudes fallidas de forma tan agresiva que el tráfico extra impide que un servicio en apuros se recupere.
aliases:
  - Amplificación de reintentos
  - Avalancha de reintentos
  - Retry Storm
  - Retry Amplification
  - Retry Avalanche
tags:
  - resilience
  - performance
  - distributed-systems
  - overload
related:
  - reintento
  - retroceso-exponencial-con-fluctuación
  - interruptor-automático
  - descarte-de-carga
  - tiempo-de-espera
  - propagación-de-plazos
  - contrapresión
  - clave-de-idempotencia
---
# Tormenta de reintentos

## Resumen

Una tormenta de reintentos ocurre cuando muchos clientes responden a las fallas de un servicio reintentando, de inmediato y repetidamente, así que el servicio recibe varias veces su carga normal justo en el momento en que menos la puede manejar. Los reintentos que debían esconder una falla breve convierten, en cambio, una lentitud corta en una caída prolongada. El problema se agrava en las cadenas de llamadas profundas, donde cada capa reintenta de forma independiente y la multiplicación crece de forma exponencial con la profundidad.

## También conocido como

El catálogo de antipatrones de rendimiento de Azure de Microsoft lo llama Retry Storm. Entre los términos relacionados están «amplificación de reintentos», para la multiplicación entre capas, y el [problema de la estampida](https://en.wikipedia.org/wiki/Thundering_herd_problem) (thundering herd), para muchos clientes que actúan al unísono. La investigación sobre las [fallas metaestables](https://www.usenix.org/conference/osdi22/presentation/huang-lexiang) identifica los reintentos como un efecto sostenedor clásico: el sistema sigue caído incluso después de que el disparador original desapareció.

## Síntomas

- **La tasa de solicitudes sube cuando suben los errores.** Las gráficas de solicitudes entrantes y de tasas de error se mueven juntas. Un sistema sano ve una demanda más o menos constante sin importar su propia tasa de error.
- **La caída dura más que su causa.** Una conmutación por error de la base de datos toma 20 segundos, pero el servicio sigue sobrecargado 20 minutos después de que la base de datos devolvió.
- **La mayor parte del tráfico durante el incidente son reintentos.** Los logs muestran los mismos identificadores de solicitud, o las mismas claves de idempotencia, llegando una y otra vez.
- **Picos sincronizados.** La carga llega en oleadas a intervalos fijos (cada segundo, cada 5 segundos) porque los clientes usan retrasos de reintento idénticos y sin fluctuación.
- **Recuperación solo después de que los clientes se detienen.** El servicio se recupera cuando alguien bloquea el tráfico, reinicia a los llamadores o despliega un cambio de configuración que desactiva los reintentos.
- **Cadenas de llamadas profundas con reintentos en cada salto.** La pasarela, el backend para frontend, el servicio de dominio y el driver de la base de datos tienen cada uno su propia política de reintentos.

## Causas

- **Reintentar ante cualquier error.** Reintentar un `503 Service Unavailable` o un tiempo de espera agotado de un servicio sobrecargado le agrega carga justo a lo que está sobrecargado.
- **Sin retraso, o con un retraso fijo.** Los reintentos inmediatos, o los reintentos al mismo intervalo fijo desde cada cliente, se sincronizan en ráfagas.
- **Cantidades de intentos ilimitadas o generosas.** Los ciclos de «reintenta hasta que funcione» nunca se rinden.
- **Reintentos en varias capas.** Si cada una de tres capas hace hasta 4 intentos, una sola solicitud de la persona usuaria se puede volver 4 × 4 × 4 = 64 llamadas al servicio del fondo.
- **Tiempos de espera más cortos que el trabajo.** Un cliente que agota su tiempo de espera después de 1 segundo y reintenta, contra un servicio que bajo carga tarda 2 segundos, abandona trabajo que el servidor todavía está haciendo y le agrega más.
- **Valores predeterminados de resiliencia copiados y pegados.** Las bibliotecas hacen fácil agregar una política de reintentos, y los equipos la agregan en todos lados sin considerar el sistema completo.

## Consecuencias

- **Amplificación de la carga.** Durante un incidente, el servicio ve un múltiplo de su demanda real, a menudo suficiente para empujarlo de degradado a caído.
- **Caídas prolongadas.** Incluso después de corregir la causa raíz, el rezago de reintentos mantiene saturado el servicio. Esto es una [falla en cascada](https://en.wikipedia.org/wiki/Cascading_failure) sostenida por sus propios clientes.
- **Trabajo desperdiciado.** Los servidores procesan solicitudes cuyos llamadores ya se rindieron y reintentaron, así que el rendimiento útil cae incluso mientras sube el trabajo total.
- **Efectos secundarios duplicados.** Reintentar operaciones no idempotentes crea pedidos, cobros o mensajes duplicados.
- **Telemetría ruidosa y confusa.** Las cantidades de solicitudes se inflan y las tasas de error se ven peor que el impacto real en las personas usuarias, lo que hace más lento el diagnóstico.

## Ejemplo

Una app móvil llama a una pasarela de API, que llama a un servicio de pedidos, que llama a un servicio de inventario. Cada capa la escribió un equipo distinto, y cada uno agregó su propio ciclo de reintentos «seguro»: tres reintentos, una pausa fija de 100 milisegundos, ante cualquier error.

```typescript
async function withRetry<T>(operation: () => Promise<T>, retries = 3): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await operation();
    } catch (error) {
      if (attempt >= retries) throw error;
      await new Promise((resolve) => setTimeout(resolve, 100)); // fixed delay, no jitter
    }
  }
}

// Order service: reserves stock for each line, retrying every failure.
export async function reserveStock(orderId: string, sku: string, quantity: number): Promise<void> {
  await withRetry(async () => {
    const response = await fetch("https://inventory.internal/reservations", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ orderId, sku, quantity }),
      signal: AbortSignal.timeout(1_000),
    });
    if (!response.ok) throw new Error(`inventory returned ${response.status}`);
  });
}
```

La pasarela envuelve su llamada al servicio de pedidos en el mismo `withRetry`, y la app móvil también reintenta. Un día la base de datos de inventario se vuelve lenta y las reservas empiezan a tardar 1.5 segundos. Cada llamada ahora agota su tiempo de espera en 1 segundo, así que cada solicitud de la persona usuaria produce 4 intentos al servicio de pedidos, y cada uno de ellos hace 4 intentos a inventario: 16 llamadas a inventario por cada intento de la pasarela, y 64 por cada toque en la app. El tráfico de inventario se multiplica más de diez veces en un minuto, la base de datos se vuelve todavía más lenta, y el sistema se traba en un estado donde casi todo el trabajo son reintentos de solicitudes abandonadas. Arreglar la base de datos no ayuda hasta que se drenan los reintentos.

## Solución refactorizada

Los reintentos son útiles; el problema son los reintentos descontrolados. El cliente refactorizado aplica varios controles juntos:

1. **Reintenta solo los errores que probablemente son transitorios**, y nunca las respuestas `4xx` distintas de `408` y `429`.
2. **Usa [Retroceso exponencial con fluctuación](../retroceso-exponencial-con-fluctuación/)** para que los reintentos se repartan en lugar de llegar en oleadas.
3. **Respeta `Retry-After`** cuando el servidor lo manda.
4. **Usa un presupuesto de reintentos** que limite los reintentos a una fracción del tráfico normal por cliente. Cuando la dependencia está fallando de forma generalizada, el presupuesto se agota y el cliente falla rápido en lugar de amplificar.
5. **Respeta el plazo del llamador** para que ningún reintento empiece después de que el llamador ya se rindió (ver [Propagación de plazos](../propagación-de-plazos/)).
6. **Reintenta en una sola capa**, y marca las respuestas para que las capas de más arriba sepan que no deben volver a reintentar.

```typescript
// Token-bucket retry budget: each success earns a fraction of a token; each retry spends one.
export class RetryBudget {
  private tokens: number;

  constructor(private readonly maxTokens = 10, private readonly tokenRatio = 0.1) {
    this.tokens = maxTokens;
  }

  onSuccess(): void {
    this.tokens = Math.min(this.maxTokens, this.tokens + this.tokenRatio);
  }

  tryAcquire(): boolean {
    if (this.tokens < 1) return false;
    this.tokens -= 1;
    return true;
  }
}

class HttpError extends Error {
  constructor(public readonly status: number, public readonly retryAfterMs?: number) {
    super(`HTTP ${status}`);
  }
}

const RETRYABLE_STATUS = new Set([408, 429, 502, 503, 504]);

function isRetryable(error: unknown): boolean {
  if (error instanceof HttpError) return RETRYABLE_STATUS.has(error.status);
  return error instanceof TypeError || (error instanceof DOMException && error.name === "TimeoutError");
}

function parseRetryAfter(header: string | null): number | undefined {
  if (!header) return undefined;
  const seconds = Number(header);
  if (Number.isFinite(seconds)) return seconds * 1_000;
  const date = Date.parse(header);
  return Number.isNaN(date) ? undefined : Math.max(0, date - Date.now());
}

interface RetryOptions {
  maxAttempts: number;
  baseDelayMs: number;
  maxDelayMs: number;
  deadline: number; // epoch milliseconds by which the caller needs an answer
  budget: RetryBudget;
}

export async function callWithRetry<T>(operation: (signal: AbortSignal) => Promise<T>, options: RetryOptions): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    const remaining = options.deadline - Date.now();
    if (remaining <= 0) throw new Error("deadline exceeded");
    try {
      const result = await operation(AbortSignal.timeout(remaining));
      options.budget.onSuccess();
      return result;
    } catch (error) {
      if (!isRetryable(error) || attempt >= options.maxAttempts || !options.budget.tryAcquire()) throw error;
      const backoff = Math.min(options.maxDelayMs, options.baseDelayMs * 2 ** (attempt - 1));
      const serverHint = error instanceof HttpError ? error.retryAfterMs : undefined;
      const delay = Math.max(serverHint ?? 0, Math.random() * backoff); // full jitter, never sooner than Retry-After
      if (Date.now() + delay >= options.deadline) throw error;
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
}
```

El servicio de pedidos ahora es dueño de la única política de reintentos para las llamadas a inventario. Les dice a sus propios llamadores que no reintenten devolviendo `503` con un encabezado `Retry-After`, y la pasarela y la app están configuradas para reintentar solo ante fallas de conexión que nunca llegaron al servicio de pedidos.

```typescript
const inventoryBudget = new RetryBudget(10, 0.1); // retries limited to roughly 10% of successful traffic

export async function reserveStock(orderId: string, sku: string, quantity: number, deadline: number): Promise<void> {
  await callWithRetry(
    async (signal) => {
      const response = await fetch("https://inventory.internal/reservations", {
        method: "POST",
        headers: { "content-type": "application/json", "idempotency-key": `${orderId}:${sku}` },
        body: JSON.stringify({ orderId, sku, quantity }),
        signal,
      });
      if (!response.ok) throw new HttpError(response.status, parseRetryAfter(response.headers.get("retry-after")));
    },
    { maxAttempts: 3, baseDelayMs: 100, maxDelayMs: 2_000, deadline, budget: inventoryBudget },
  );
}
```

Con estos cambios, el peor caso durante la misma lentitud es más o menos 1.1 llamadas a inventario por solicitud de la persona usuaria en lugar de 64. La clave de idempotencia hace seguros los reintentos de una llamada con efectos secundarios (ver [Clave de idempotencia](../clave-de-idempotencia/)), y el plazo evita reintentos que la persona usuaria nunca va a ver.

Para las fallas sostenidas, agrega un [Interruptor automático](../interruptor-automático/) delante de la dependencia: el presupuesto de reintentos limita la amplificación, y el interruptor detiene las llamadas por completo hasta que las sondas tengan éxito. Del lado del servidor, el [Descarte de carga](../descarte-de-carga/) rechaza el exceso de trabajo de forma barata y temprana, lo que mantiene al servidor lo bastante sano para contestar las solicitudes que acepta. Distingue esto con claridad: el [Reintento](../reintento/) es el patrón del lado del cliente que se recupera de fallas breves; una tormenta de reintentos es en lo que se convierte el reintento sin presupuestos, sin retroceso y sin disciplina de capas; el interruptor automático y el descarte de carga son las válvulas de seguridad de cada lado.

Más consejos de implementación:

- **Cuenta los reintentos en tus métricas.** Emite contadores separados para los primeros intentos y para los reintentos. Una proporción que sube es una alerta temprana.
- **Prueba con inyección de fallas.** Vuelve lenta una dependencia en un entorno de staging y mide cómo cambia el volumen de solicitudes. Si sube, tienes una tormenta en espera.
- **Ponle fluctuación a todo lo periódico.** Los ciclos de reconexión, las actualizaciones de caché y los trabajos al estilo cron también se sincronizan.
- **Haz que los tiempos de espera sean consistentes con la cadena de llamadas.** Los tiempos de espera internos deben ser más cortos que los externos, o la capa externa reintenta trabajo que la capa interna todavía está haciendo.

## Cuándo usarlo

Reintentar de forma agresiva puede ser una elección aceptable y deliberada en casos acotados:

- **Un solo cliente que llama a un servicio con una enorme capacidad de sobra.** Una herramienta de línea de comandos que reintenta una descarga unas cuantas veces no puede sobrecargar una red de entrega de contenido.
- **Reintentos contra réplicas independientes.** Las solicitudes de cobertura o los reintentos enviados a una réplica distinta, con un presupuesto estricto, pueden bajar la latencia de cola sin amplificar la carga en ningún servidor (ver [Solicitudes de cobertura](../solicitudes-de-cobertura/)).
- **Fallas al establecer la conexión que nunca llegaron al servidor.** Reintentar un par de veces una búsqueda de DNS fallida o una conexión rechazada no agrega casi nada de carga al servidor.
- **Clientes offline-first con retroceso.** Una app móvil que sincroniza en segundo plano puede reintentar de forma indefinida, siempre que retroceda a intervalos largos y use fluctuación.

## Cuándo no usarlo

- **Cuando muchos clientes comparten una dependencia.** Sus reintentos se suman, y la dependencia ve la suma.
- **Cuando el error indica sobrecarga.** `503`, `429` y los tiempos de espera agotados a menudo significan «manda menos», no «vuelve a mandar».
- **Cuando varias capas ya reintentan.** Elige una capa y quita el resto.
- **Cuando la operación no es idempotente.** Sin una clave de idempotencia, los reintentos crean efectos secundarios duplicados.
- **Cuando ya pasó el plazo del llamador.** Un reintento que nadie va a esperar es puro desperdicio.

## Patrones relacionados

- [Reintento](../reintento/): el patrón legítimo que este antipatrón corrompe.
- [Retroceso exponencial con fluctuación](../retroceso-exponencial-con-fluctuación/): reparte los reintentos en el tiempo para que los clientes no se sincronicen.
- [Interruptor automático](../interruptor-automático/): detiene las llamadas por completo durante una falla sostenida, lo que termina la tormenta en su origen.
- [Descarte de carga](../descarte-de-carga/): protección del lado del servidor que rechaza el exceso de trabajo de forma barata.
- [Tiempo de espera](../tiempo-de-espera/): acota cada intento; los tiempos de espera desajustados entre capas son un disparador común.
- [Propagación de plazos](../propagación-de-plazos/): pasa el presupuesto de tiempo restante a lo largo de la cadena de llamadas para que ninguna capa reintente más allá de él.
- [Contrapresión](../contrapresión/): les indica a los productores que bajen el ritmo en lugar de reintentar con más fuerza.
- [Clave de idempotencia](../clave-de-idempotencia/): hace seguros los reintentos de las operaciones con efectos secundarios.

## Referencias y lecturas adicionales

- Microsoft, «Retry Storm antipattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/retry-storm/>
- Microsoft, «Retry pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/retry>
- Marc Brooker, «Timeouts, retries, and backoff with jitter», Amazon Builders' Library. <https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/>
- Betsy Beyer, Chris Jones, Jennifer Petoff y Niall Richard Murphy (editores), *Site Reliability Engineering*, O'Reilly, 2016, capítulo 22, «Addressing Cascading Failures», que habla de los presupuestos de reintentos y de los límites de reintentos por solicitud. <https://sre.google/sre-book/addressing-cascading-failures/>
- Lexiang Huang y colegas, «Metastable Failures in the Wild», 16th USENIX Symposium on Operating Systems Design and Implementation (OSDI), 2022. <https://www.usenix.org/conference/osdi22/presentation/huang-lexiang>
- Nathan Bronson y colegas, «Metastable Failures in Distributed Systems», Workshop on Hot Topics in Operating Systems (HotOS), 2021.
- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, 2.ª edición, Pragmatic Bookshelf, 2018. <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- R. Fielding, M. Nottingham y J. Reschke (editores), «HTTP Semantics», RFC 9110, IETF, 2022, que define el encabezado `Retry-After` y el código de estado `503`. El código de estado `429` viene del RFC 6585. <https://www.rfc-editor.org/rfc/rfc9110>
- Wikipedia, «Thundering herd problem». <https://en.wikipedia.org/wiki/Thundering_herd_problem>
