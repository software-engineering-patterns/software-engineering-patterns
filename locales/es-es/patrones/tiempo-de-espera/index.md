---
title: Tiempo de espera
slug: tiempo-de-espera
category: resilience
kind: pattern
summary: Pon un límite superior a cuánto tiempo puede esperar cualquier llamada una respuesta, y trata quedarse sin tiempo como una falla ordinaria que se puede manejar.
aliases:
  - Límite de tiempo
  - Limitador de tiempo
  - Timeout
  - Time limit
  - Time limiter
tags:
  - fault-tolerance
  - distributed-systems
  - latency
  - stability
related:
  - propagación-de-plazos
  - reintento
  - interruptor-automático
  - mamparo
  - alternativa-de-respaldo
  - solicitudes-de-cobertura
  - falla-rápido
---
# Tiempo de espera

## Resumen

Un tiempo de espera limita cuánto tiempo espera quien llama a que termine una operación. Cuando pasa el límite, quien llama deja de esperar, libera lo que estaba reteniendo y maneja el resultado como una falla. Los tiempos de espera son el mecanismo de estabilidad más básico de los sistemas distribuidos, porque sin ellos una sola dependencia colgada puede retener para siempre cada hilo, cada conexión y cada solicitud de quien llama.

## También conocido como

Límite de tiempo (time limit), limitador de tiempo (time limiter, el nombre de Resilience4j). Cuando el límite se expresa como un punto absoluto en el tiempo y se pasa entre servicios, normalmente se le llama plazo (deadline); consulta [Propagación de plazos](../propagación-de-plazos/).

## Intención

Garantizar que ninguna llamada espere indefinidamente a un recurso remoto, para que las dependencias lentas o que no responden consuman recursos acotados y produzcan fallas explícitas a las que el resto del sistema pueda reaccionar.

## Problema

Tu servicio de inventario responde «¿cuántas unidades de este producto hay disponibles?» para la tienda en línea. Para hacerlo, consulta su propia base de datos y llama a un servicio de almacén. Una noche, un cambio de red deja al servicio de almacén alcanzable pero convertido en un agujero negro: la conexión TCP se abre, la solicitud se envía y nunca devuelve una respuesta. Ni error, ni reinicio, solo silencio.

El cliente HTTP del servicio de inventario no tiene configurado un tiempo de espera de solicitud. Cada solicitud de la tienda ahora espera en un socket que nunca devolverá datos. La configuración TCP predeterminada del sistema operativo puede dejar que esa espera dure muchos minutos. En un minuto, cada conexión del pool del cliente está atorada. Las solicitudes nuevas hacen fila esperando una conexión. Las propias llamadas de la tienda al inventario se apilan detrás de ellas, los workers de la tienda se llenan y la página de inicio deja de cargar. El servicio de almacén es una funcionalidad menor de una página, y tumbó todo el sitio.

La causa raíz no es el cambio de red. Es que nada en la cadena estaba dispuesto a dejar de esperar. *Release It!* de Michael Nygard señala los puntos de integración como la principal causa de muerte de los sistemas, y una llamada sin tiempo de espera es un punto de integración sin defensas.

## Contexto y fuerzas

- **Las llamadas remotas pueden colgarse.** Los paquetes perdidos, los hosts muertos que no envían reinicios, la recolección de basura atascada, los servidores interbloqueados y las colas llenas se ven como silencio para quien llama.
- **Esperar retiene recursos.** Cada llamada pendiente retiene un socket, un espacio del pool, memoria y a menudo a una persona usuaria del otro lado.
- **Los valores predeterminados son peligrosos.** Muchos clientes vienen sin tiempo de espera o con tiempos muy largos, y las distintas capas (conexión, lectura, solicitud total) tienen valores predeterminados distintos.
- **Demasiado corto también es una falla.** Un tiempo de espera por debajo de la latencia de cola normal de la dependencia convierte las respuestas sanas pero lentas en errores, e invita a reintentos que agregan carga.
- **Agotar el tiempo de espera no deshace el trabajo.** El servidor puede terminar la operación después de que quien llama se rindió, así que una escritura que agotó su tiempo de espera tiene un resultado desconocido.
- **Las llamadas anidadas comparten un reloj.** Una solicitud de una persona usuaria con un presupuesto de 2 segundos que se reparte a tres servicios no puede darle 2 segundos a cada uno.

## Solución

Dale a cada llamada que cruza una frontera de proceso un límite de tiempo explícito, y haz que la expiración sea un error que quien llama maneje de forma deliberada.

1. **Fija el límite a partir de datos.** Básalo en la distribución de latencia observada de la dependencia, normalmente un poco por encima de un percentil alto (por ejemplo, el 99 o el 99.9) de las llamadas exitosas, y por debajo del propio presupuesto de quien llama.
2. **Cubre cada fase.** Acota el establecimiento de la conexión, la solicitud completa (incluida la lectura del cuerpo) y la obtención de un lugar en el pool. Un tiempo de espera de lectura por sí solo no detiene a un servidor que suelta un byte cada pocos segundos.
3. **Cancela, no solo abandones.** Cuando pase el límite, aborta la E/S subyacente para que se liberen el socket y la memoria, y propaga la cancelación al trabajo que se inició en nombre de quien llama.
4. **Maneja el tiempo de espera de forma explícita.** Decide por llamada si reintentar (solo si es idempotente), recurrir a una alternativa o hacer fallar la solicitud con un error claro.
5. **Presupuesta entre capas.** Los tiempos de espera internos deben ser más cortos que los externos, e idealmente derivarse del tiempo restante de la solicitud completa.

Los participantes son:

- **Quien llama**: inicia la operación y es dueño del presupuesto de tiempo.
- **Temporizador**: se dispara cuando se gasta el presupuesto.
- **Señal de cancelación**: lleva el «detente ya» a la capa de E/S y a cualquier trabajo anidado (en TypeScript, un `AbortSignal`).
- **Operación**: la llamada remota, que debe respetar la señal.
- **Manejador del tiempo de espera**: asigna la expiración a un reintento, a una [Alternativa de respaldo](../alternativa-de-respaldo/) o a un error.

## Estructura

```mermaid
sequenceDiagram
    participant C as Caller
    participant T as Timer
    participant S as Remote service
    C->>T: start (limit 800 ms)
    C->>S: request (with cancellation signal)
    Note over S: no response
    T-->>C: limit reached
    C->>S: abort (close socket)
    C->>C: handle TimeoutError: fallback, retry, or fail
```

Quien llama inicia un temporizador junto con la solicitud y conecta el temporizador a una señal de cancelación. Si la respuesta llega primero, el temporizador se limpia. Si el temporizador se dispara primero, la señal aborta la solicitud, la conexión se libera y quien llama recibe un error de tiempo de espera distintivo que puede distinguir de un error del servidor.

## Ejemplo

El servicio de inventario de abajo fija un presupuesto total para la solicitud, deriva los tiempos de espera por llamada del presupuesto restante y recurre a una estimación en caché cuando el servicio de almacén es demasiado lento. Usa `AbortSignal.timeout` y `AbortSignal.any`, que están disponibles en los navegadores modernos y en Node.js 20 y posteriores.

```typescript
export class TimeoutError extends Error {
  constructor(public readonly operation: string, public readonly limitMs: number) {
    super(`${operation} timed out after ${limitMs} ms`);
    this.name = "TimeoutError";
  }
}

/** A request-scoped time budget that nested calls draw from. */
export class Deadline {
  private readonly expiresAt: number;

  constructor(budgetMs: number, private readonly now: () => number = Date.now) {
    this.expiresAt = now() + budgetMs;
  }

  remainingMs(): number {
    return Math.max(0, this.expiresAt - this.now());
  }

  /** The smaller of a per-call limit and what is left of the overall budget. */
  limitFor(perCallMs: number): number {
    return Math.min(perCallMs, this.remainingMs());
  }
}

export async function withTimeout<T>(
  operation: string,
  limitMs: number,
  run: (signal: AbortSignal) => Promise<T>,
  parent?: AbortSignal,
): Promise<T> {
  if (limitMs <= 0) throw new TimeoutError(operation, 0);
  const timer = AbortSignal.timeout(limitMs);
  const signal = parent ? AbortSignal.any([parent, timer]) : timer;
  try {
    return await run(signal);
  } catch (error) {
    if (timer.aborted) throw new TimeoutError(operation, limitMs);
    throw error;
  }
}
```

Uso en el extremo de disponibilidad:

```typescript
interface Availability {
  sku: string;
  available: number;
  source: "live" | "cached";
}

declare const db: {
  query<R>(sql: string, params: unknown[], options: { signal: AbortSignal }): Promise<R[]>;
};
declare const availabilityCache: {
  get(sku: string): number | undefined;
  set(sku: string, value: number): void;
};

async function fetchWarehouseStock(sku: string, signal: AbortSignal): Promise<number> {
  const response = await fetch(`https://warehouse.internal.example.com/v1/stock/${encodeURIComponent(sku)}`, {
    signal,
  });
  if (!response.ok) throw new Error(`warehouse returned HTTP ${response.status}`);
  const body = (await response.json()) as { onHand: number };
  return body.onHand;
}

export async function getAvailability(sku: string, requestSignal: AbortSignal): Promise<Availability> {
  const deadline = new Deadline(1_000); // the storefront expects an answer within 1 s

  const [{ reserved }] = await withTimeout(
    "reservations query",
    deadline.limitFor(300),
    (signal) =>
      db.query<{ reserved: number }>(
        "SELECT coalesce(sum(quantity), 0) AS reserved FROM reservations WHERE sku = $1",
        [sku],
        { signal },
      ),
    requestSignal,
  );

  try {
    const onHand = await withTimeout(
      "warehouse stock",
      deadline.limitFor(600),
      (signal) => fetchWarehouseStock(sku, signal),
      requestSignal,
    );
    availabilityCache.set(sku, onHand);
    return { sku, available: Math.max(0, onHand - reserved), source: "live" };
  } catch (error) {
    const cached = availabilityCache.get(sku);
    if (error instanceof TimeoutError && cached !== undefined) {
      console.warn(error.message, { sku });
      return { sku, available: Math.max(0, cached - reserved), source: "cached" };
    }
    throw error;
  }
}
```

Tres detalles importan. Los límites por llamada (300 ms y 600 ms) vienen del perfil de latencia de cada dependencia, pero `limitFor` los reduce cuando el presupuesto total está casi gastado, así que el extremo nunca excede su promesa de 1 segundo. El tiempo de espera aborta el `fetch` y la consulta reales en lugar de solo ignorar sus resultados, así que los sockets se liberan. Y `TimeoutError` es un tipo distinto, así que la alternativa aplica solo a la lentitud, no, por ejemplo, a un `404` por un producto desconocido.

## Cuándo usarlo

- Cada llamada de red: HTTP, gRPC, consultas a bases de datos, búsquedas en caché, publicaciones en brokers de mensajes, búsquedas DNS.
- La obtención de recursos compartidos escasos: tomar conexiones del pool, candados, semáforos.
- La espera de operaciones de cara a la persona usuaria con una promesa de latencia conocida, como el render de una página o un objetivo de nivel de servicio de una API.
- Solicitudes repartidas (fan-out) donde una rama lenta de otro modo retrasaría toda la respuesta.
- Procesos en segundo plano que llaman a terceros, para que un proveedor colgado no congele un worker para siempre.

## Cuándo no usarlo

- Trabajo puramente de CPU dentro del proceso que no puede interrumpirse. Un temporizador no puede detener un ciclo cerrado en el mismo hilo; mueve el trabajo a un worker y termina ese worker en su lugar, o acota el tamaño de la entrada.
- Operaciones cuya duración es legítimamente ilimitada y se expresa mejor como progreso, como la subida de un archivo grande. Usa un tiempo de espera de inactividad (ningún byte durante N segundos) en lugar de un límite total.
- Como forma de cancelar escrituras no idempotentes y suponer que no ocurrieron. Un tiempo de espera no te dice nada sobre si el servidor terminó; reconcilia o usa una [Clave de idempotencia](../clave-de-idempotencia/).
- Copiar la misma constante en todas partes. Un «30 segundos» global es una política que nadie eligió; fija los límites por dependencia.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Acota los recursos que puede retener cualquier dependencia lenta | Los límites demasiado cortos hacen fallar solicitudes sanas e inflan las tasas de error |
| Convierte los cuelgues silenciosos en errores explícitos y observables | El resultado de una escritura que agotó su tiempo de espera es desconocido |
| Hace cumplibles las promesas de latencia hacia quienes te llaman | Necesita un ajuste por dependencia que se desvía a medida que cambian los sistemas |
| Alimenta a los interruptores y a los reintentos con una señal con la que pueden actuar | El trabajo abandonado puede seguir ejecutándose en el servidor y desperdiciar capacidad |
| Barato de implementar con las primitivas de cancelación modernas | Los tiempos de espera anidados sin coordinación se contradicen entre sí |

La tensión central está entre darle suficiente tiempo a una dependencia lenta pero sana y protegerte de una que nunca va a responder. Fija el límite demasiado alto y un cuelgue todavía drena tus recursos, solo que más despacio. Fíjalo demasiado bajo y conviertes la latencia de cola ordinaria en errores, que luego disparan reintentos que agregan carga. La salida es medir: conoce los percentiles de latencia de cada dependencia, fija el límite justo por encima de la cola que estás dispuesto a esperar y asegúrate de que la suma de los límites anidados quepa dentro del presupuesto más externo.

## Notas de implementación

- **Revisa los valores predeterminados.** Audita cada biblioteca cliente. Algunas no tienen ningún tiempo de espera total de solicitud; otras acotan solo el establecimiento de la conexión. La implementación de `fetch` de Node.js, por ejemplo, solo acota la inactividad mientras espera los encabezados y el cuerpo (varios minutos de forma predeterminada) y no tiene un límite total de solicitud a menos que le pases una señal.
- **Acota también el cuerpo.** Un tiempo de espera que cubre los encabezados pero no la transmisión del cuerpo deja que un servidor lento suelte datos indefinidamente.
- **Los tiempos de espera más los reintentos necesitan un presupuesto.** Tres intentos con un tiempo de espera de 2 segundos cada uno son 6 segundos en el peor caso antes del retroceso. Asegúrate de que eso quepa en el límite de quien llama, o deja que la [Propagación de plazos](../propagación-de-plazos/) reduzca los intentos posteriores.
- **Pon el tiempo de espera dentro del interruptor.** Un [Interruptor automático](../interruptor-automático/) solo ve las llamadas lentas como fallas si un tiempo de espera las convierte.
- **Combínalo con un mamparo.** Los tiempos de espera limitan cuánto tiempo retiene un recurso cada llamada; un [Mamparo](../mamparo/) limita cuántas llamadas retienen uno a la vez. Necesitas ambos, porque una tasa de solicitudes alta por un tiempo de espera modesto todavía puede llenar un pool (esta es la [ley de Little](https://en.wikipedia.org/wiki/Little%27s_law): la concurrencia es igual a la tasa de llegada por el tiempo en el sistema).
- **Fija también los límites del lado del servidor.** Los tiempos de espera de sentencias de la base de datos y los tiempos de espera de solicitud del servidor evitan que el trabajo abandonado siga ejecutándose después de que el cliente se rindió.
- **Considera la cobertura para la latencia de cola.** Si una fracción pequeña de las solicitudes es muy lenta, las [Solicitudes de cobertura](../solicitudes-de-cobertura/) pueden ganarle a un tiempo de espera seguido de un reintento.
- **Prueba con inyección de latencia.** Agrega retrasos artificiales y conexiones convertidas en agujeros negros en staging, y comprueba que quien llama falle dentro de su presupuesto.

## Usos conocidos

- gRPC exige que los clientes piensen en plazos; una llamada sin uno espera indefinidamente, y la documentación de gRPC recomienda fijar siempre uno.
- El TimeLimiter de Resilience4j y la estrategia de tiempo de espera de Polly envuelven las llamadas con límites de tiempo en Java y .NET.
- Las configuraciones `statement_timeout` y `lock_timeout` de PostgreSQL abortan las consultas y las esperas de candados que tardan demasiado.
- Envoy y otros proxies aplican tiempos de espera de solicitud por ruta y tiempos de espera de inactividad.
- Netflix Hystrix envolvía cada llamada a una dependencia en un tiempo de espera de forma predeterminada.

## Patrones relacionados

- [Propagación de plazos](../propagación-de-plazos/): pasa el presupuesto de tiempo restante a los servicios posteriores para que los tiempos de espera anidados coincidan.
- [Reintento](../reintento/): a menudo el siguiente paso después de un tiempo de espera agotado en una llamada idempotente.
- [Interruptor automático](../interruptor-automático/): cuenta los tiempos de espera agotados como fallas y deja de llamar a una dependencia que sigue agotándolos.
- [Mamparo](../mamparo/): limita la concurrencia donde el tiempo de espera limita la duración.
- [Alternativa de respaldo](../alternativa-de-respaldo/): qué devolver cuando se acaba el tiempo.
- [Solicitudes de cobertura](../solicitudes-de-cobertura/): reducen la latencia de cola sin esperar a que se agote un tiempo de espera.
- [Falla rápido](../falla-rápido/): el principio más amplio de reportar la falla pronto en lugar de quedarse colgado.

## Referencias y lecturas adicionales

- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, 2.ª edición, Pragmatic Bookshelf, 2018. Los tiempos de espera son uno de sus patrones de estabilidad centrales. <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Marc Brooker, «Timeouts, retries, and backoff with jitter», Amazon Builders' Library. <https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/>
- gRPC, «gRPC and Deadlines», blog de gRPC. <https://grpc.io/blog/deadlines/>
- Jeffrey Dean y Luiz André Barroso, «The Tail at Scale», *Communications of the ACM* 56(2), 2013. <https://doi.org/10.1145/2408776.2408794>
- Betsy Beyer, Chris Jones, Jennifer Petoff y Niall Richard Murphy (editores), *Site Reliability Engineering*, O'Reilly, 2016, capítulo 22, «Addressing Cascading Failures». <https://sre.google/sre-book/addressing-cascading-failures/>
- MDN Web Docs, «AbortSignal: timeout() static method». <https://developer.mozilla.org/en-US/docs/Web/API/AbortSignal/timeout_static>
- Documentación de Polly, «Timeout resilience strategy». <https://www.pollydocs.org/strategies/timeout.html>
- Documentación de Resilience4j, «TimeLimiter». <https://resilience4j.readme.io/docs/timeout>
- Documentación de PostgreSQL, «Client Connection Defaults» (`statement_timeout`, `lock_timeout`). <https://www.postgresql.org/docs/current/runtime-config-client.html>
- Wikipedia, «Timeout (computing)». <https://en.wikipedia.org/wiki/Timeout_(computing)>
