---
title: Retroceso exponencial con fluctuación
slug: retroceso-exponencial-con-fluctuación
category: resilience
kind: pattern
summary: Espera exponencialmente más entre reintentos sucesivos, con un tope máximo, y aleatoriza cada espera para que los clientes que fallaron juntos no reintenten juntos.
aliases:
  - Retroceso exponencial aleatorizado
  - Fluctuación completa
  - Fluctuación descorrelacionada
  - Exponential Backoff with Jitter
  - Randomized exponential backoff
  - Full jitter
  - Decorrelated jitter
tags:
  - fault-tolerance
  - distributed-systems
  - retries
  - contention
related:
  - reintento
  - tormenta-de-reintentos
  - interruptor-automático
  - tiempo-de-espera
  - estrangulamiento
  - limitación-de-tasa
  - descarte-de-carga
---
# Retroceso exponencial con fluctuación

## Resumen

El retroceso exponencial con fluctuación es el calendario de retrasos para los reintentos: cada espera se elige al azar dentro de un rango que se duplica con cada intento fallido, hasta un tope. El crecimiento exponencial reduce rápido la carga sobre una dependencia en problemas, y la aleatoriedad reparte en el tiempo los reintentos de muchos clientes para que dejen de chocar. Es la respuesta predeterminada a «¿cuánto debería esperar antes de reintentar?».

## También conocido como

Retroceso exponencial aleatorizado (randomized exponential backoff). Las variantes comunes se nombran según su estrategia de fluctuación (jitter): fluctuación completa (full jitter), fluctuación igual (equal jitter) y fluctuación descorrelacionada (decorrelated jitter).

## Intención

Espaciar los reintentos para que el tráfico total de reintentos caiga rápido cuando una dependencia está en problemas, y desincronizar a los clientes que fallaron en el mismo momento, para que la recuperación no se deshaga por una ola de reintentos simultáneos.

## Problema

Una flota de 2,000 dispositivos de rastreo de entregas envía actualizaciones de ubicación a tu API de ingesta. A las 14:02, la base de datos de la API hace una conmutación por error, y durante cuatro segundos cada solicitud falla. Cada dispositivo ve su falla dentro de los mismos pocos cientos de milisegundos.

Si los dispositivos reintentan después de un retraso fijo de un segundo, los 2,000 reintentan a las 14:02:01, luego otra vez a las 14:02:02, cada vez como un pico cerrado. Cuando la base de datos vuelve a las 14:02:04, la reciben 2,000 solicitudes simultáneas encima del flujo normal, y sus cachés frías y sus pools de conexiones vacíos ceden. Las fallas vuelven, y el pico se repite.

El [retroceso exponencial](https://en.wikipedia.org/wiki/Exponential_backoff) simple (esperar 1, 2, 4, 8 segundos) reduce el número de reintentos, pero no arregla los picos. Los dispositivos fallaron juntos, así que duplican juntos, y cada ola de reintentos todavía llega como una sola ráfaga sincronizada. Esta es una forma del [problema de la estampida](https://en.wikipedia.org/wiki/Thundering_herd_problem): muchos que esperan despertados en el mismo instante, compitiendo por el mismo recurso.

Lo que necesitas es un calendario que retroceda y además disperse.

## Contexto y fuerzas

- **Las fallas están correlacionadas.** Los clientes que están reintentando fallaron por la misma razón al mismo tiempo, así que sus relojes están alineados.
- **La recuperación es frágil.** Un servicio que devuelve de una interrupción tiene cachés frías, clientes que se reconectan y trabajo pendiente. Una ráfaga sincronizada puede volver a tumbarlo.
- **Quienes llaman quieren baja latencia.** Las esperas largas mantienen bajo el tráfico de reintentos, pero hacen esperar a cada persona usuaria; las esperas cortas son amables con las personas usuarias y hostiles con la dependencia.
- **Importa el trabajo total, no solo la carga pico.** Una fluctuación que reparte perfectamente los reintentos pero duplica su número no es una ganancia.
- **El crecimiento sin límite no sirve.** Un retraso que crece a 17 minutos después de diez intentos ya no es un reintento; es un abandono con pasos extra.
- **A veces los servidores saben más.** Un encabezado `Retry-After` o una respuesta de limitación lleva información que el cliente debería usar.

## Solución

Calcula cada retraso de reintento en dos pasos.

1. **Techo exponencial.** Para el reintento número *n* (empezando en 0), el techo es `min(cap, base * 2^n)`. La base es un retraso pequeño, como 100 milisegundos; el tope acota la espera en algo como 10 o 20 segundos.
2. **Fluctuación.** Elige al azar el retraso real por debajo del techo. Las opciones comunes:
   - **Fluctuación completa**: `random(0, ceiling)`. Simple, y en las simulaciones de Marc Brooker fue la que usó menos trabajo total para clientes en contención.
   - **Fluctuación igual**: `ceiling / 2 + random(0, ceiling / 2)`. Garantiza una espera mínima, pero en las mismas simulaciones hizo un poco más de trabajo que la fluctuación completa y tardó notablemente más.
   - **Fluctuación descorrelacionada**: `min(cap, random(base, previousDelay * 3))`. Cada retraso depende del anterior en lugar del número de intento, lo que reparte bien a los clientes y funciona de forma natural cuando no se rastrea el conteo de intentos.

Los participantes son:

- **Calendario de retroceso**: una función pura del número de intento (y, para la fluctuación descorrelacionada, del retraso anterior) a un retraso.
- **Fuente aleatoria**: inyectable, para que las pruebas puedan ser deterministas.
- **Ciclo de reintentos**: la política de [Reintento](../reintento/) que le pregunta al calendario cuánto esperar.
- **Pista del servidor**: un valor opcional de `Retry-After` que fija un mínimo para el retraso.

El retroceso responde solo «¿cuánto tiempo?». No responde «¿debería reintentar siquiera?» ni «¿cuántas veces?». Eso le corresponde a la política de reintentos y, para las fallas sostenidas, a un [Interruptor automático](../interruptor-automático/).

## Estructura

```mermaid
flowchart LR
    F[Attempt n failed] --> E["ceiling = min(cap, base * 2^n)"]
    E --> J{Jitter strategy}
    J -->|full| FJ["delay = random(0, ceiling)"]
    J -->|equal| EJ["delay = ceiling/2 + random(0, ceiling/2)"]
    J -->|decorrelated| DJ["delay = min(cap, random(base, prev * 3))"]
    FJ --> H["delay = max(delay, Retry-After)"]
    EJ --> H
    DJ --> H
    H --> W[Sleep, then attempt n + 1]
```

Un intento fallido produce un techo exponencial. La estrategia de fluctuación elige un punto al azar por debajo de él. Una pista del servidor, si está presente, eleva el retraso al menos a lo que pidió el servidor. El ciclo de reintentos duerme y vuelve a intentar. Con fluctuación completa, 2,000 clientes que fallaron en el mismo instante reparten su primer reintento de forma pareja a lo largo del primer techo, el segundo a lo largo del doble, y así sucesivamente, así que la tasa de llegada al servidor cae de forma suave en lugar de llegar en olas.

## Ejemplo

Los calendarios de abajo son funciones puras, lo que los hace triviales de probar y de intercambiar.

```typescript
export interface BackoffOptions {
  baseMs: number;
  capMs: number;
  random?: () => number; // returns [0, 1)
}

export interface BackoffSchedule {
  nextDelayMs(attempt: number): number; // attempt is 0 for the first retry
  reset(): void;
}

export function fullJitter({ baseMs, capMs, random = Math.random }: BackoffOptions): BackoffSchedule {
  return {
    nextDelayMs(attempt) {
      const ceiling = Math.min(capMs, baseMs * 2 ** attempt);
      return Math.floor(random() * ceiling);
    },
    reset() {},
  };
}

export function equalJitter({ baseMs, capMs, random = Math.random }: BackoffOptions): BackoffSchedule {
  return {
    nextDelayMs(attempt) {
      const half = Math.min(capMs, baseMs * 2 ** attempt) / 2;
      return Math.floor(half + random() * half);
    },
    reset() {},
  };
}

export function decorrelatedJitter({ baseMs, capMs, random = Math.random }: BackoffOptions): BackoffSchedule {
  let previous = baseMs;
  return {
    nextDelayMs() {
      const upper = previous * 3;
      previous = Math.min(capMs, Math.floor(baseMs + random() * (upper - baseMs)));
      return previous;
    },
    reset() {
      previous = baseMs;
    },
  };
}
```

Aquí un dispositivo de rastreo sube un lote de pings de ubicación. Usa fluctuación completa, respeta las respuestas `429` y `503` con `Retry-After`, y se rinde después de seis intentos para que el lote pueda conservarse en disco para el siguiente ciclo de subida.

```typescript
interface LocationPing {
  deviceId: string;
  latitude: number;
  longitude: number;
  recordedAt: string;
}

class UploadError extends Error {
  constructor(public readonly status: number, public readonly retryAfterMs = 0) {
    super(`upload failed with HTTP ${status}`);
  }
}

const RETRYABLE = new Set([429, 500, 502, 503, 504]);
const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

async function postBatch(batchId: string, pings: LocationPing[]): Promise<void> {
  const response = await fetch("https://ingest.example.com/v2/pings", {
    method: "POST",
    headers: { "content-type": "application/json", "idempotency-key": batchId },
    body: JSON.stringify(pings),
    signal: AbortSignal.timeout(3_000),
  });
  if (!response.ok) {
    const retryAfterSeconds = Number(response.headers.get("retry-after") ?? "0");
    throw new UploadError(response.status, Number.isFinite(retryAfterSeconds) ? retryAfterSeconds * 1000 : 0);
  }
}

export async function uploadPings(batchId: string, pings: LocationPing[]): Promise<boolean> {
  const backoff = fullJitter({ baseMs: 200, capMs: 20_000 });
  const maxAttempts = 6;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      await postBatch(batchId, pings);
      return true;
    } catch (error) {
      const transient =
        (error instanceof UploadError && RETRYABLE.has(error.status)) ||
        error instanceof TypeError ||
        (error instanceof DOMException && error.name === "TimeoutError");
      if (!transient || attempt === maxAttempts - 1) {
        console.warn(`batch ${batchId} deferred after ${attempt + 1} attempts`, error);
        return false;
      }
      const hinted = error instanceof UploadError ? error.retryAfterMs : 0;
      await sleep(Math.max(backoff.nextDelayMs(attempt), hinted));
    }
  }
  return false;
}
```

El ID del lote sirve también como clave de idempotencia, así que un reintento después de un tiempo de espera agotado no puede contar dos veces los pings. Devolver `false` en lugar de lanzar una excepción es una elección deliberada para un dispositivo: el lote se queda en el almacenamiento local y viaja con la siguiente subida programada, que en sí misma es una forma natural de fluctuación.

Una prueba puede fijar la fuente aleatoria para revisar el calendario con exactitud:

```typescript
const schedule = fullJitter({ baseMs: 100, capMs: 1_000, random: () => 0.5 });
console.assert(schedule.nextDelayMs(0) === 50);
console.assert(schedule.nextDelayMs(3) === 400);
console.assert(schedule.nextDelayMs(10) === 500); // capped at 1,000, then halved
```

## Cuándo usarlo

- Cualquier ciclo de reintentos contra una dependencia remota compartida: APIs HTTP, bases de datos, colas, almacenamiento de objetos.
- Muchos clientes (dispositivos, pods, funciones serverless) que pueden fallar en el mismo momento y de otro modo reintentarían al unísono.
- Ciclos de concurrencia optimista, como compare-and-set o escrituras condicionales, donde los escritores en contención siguen chocando.
- Ciclos de reconexión para conexiones de larga duración (WebSocket, broker de mensajes, base de datos), en especial después de que un reinicio del servidor desconecta a todos a la vez.
- El sondeo para saber si terminó un trabajo asíncrono cuando el servidor no da ninguna estimación.

## Cuándo no usarlo

- Errores que no se pueden reintentar. Ningún calendario hace que un `400 Bad Request` tenga éxito.
- Un solo cliente que habla con un recurso dedicado sin contención, donde un retroceso exponencial simple con tope basta y la fluctuación no agrega nada.
- Solicitudes interactivas con una fecha límite estrecha. Dos intentos rápidos, o una [Alternativa de respaldo](../alternativa-de-respaldo/), son mejores que un retroceso de 20 segundos que la persona usuaria nunca verá terminar.
- Cuando el servidor te dice exactamente cuándo devolver. Respeta `Retry-After` como mínimo en lugar de inventar tu propio calendario por debajo de él.
- Como protección para el servidor. El retroceso es cooperativo; los clientes que se portan mal o son maliciosos lo ignoran, así que el servidor todavía necesita [Limitación de tasa](../limitación-de-tasa/) o [Descarte de carga](../descarte-de-carga/).

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Reduce rápido el tráfico de reintentos durante las fallas sostenidas | Aumenta la latencia de las solicitudes que sí se reintentan |
| Rompe la sincronización entre clientes que fallaron juntos | La aleatoriedad hace más difícil razonar sobre los tiempos de una solicitud individual |
| Reduce el trabajo total en comparación con calendarios fijos o sin fluctuación | Necesita ajuste: la base y el tope dependen del tiempo de recuperación de la dependencia |
| Puro, diminuto, fácil de probar con una fuente aleatoria inyectada | Depende de la cooperación del cliente; no ofrece ninguna garantía del lado del servidor |
| Funciona igual para reintentos, reconexiones y ciclos de contención | Los topes largos pueden ocultar interrupciones a menos que se midan los reintentos |

La tensión central está entre la latencia de esta solicitud y la carga sobre la dependencia compartida. Las esperas cortas ayudan a quien llama de forma individual; las esperas largas y repartidas ayudan a todos los demás. El crecimiento exponencial se inclina hacia la dependencia a medida que persisten las fallas, lo cual es correcto: mientras más dura una falla, menos probable es que el siguiente reintento rápido tenga éxito. La fluctuación cuesta un poco de latencia esperada y compra una gran reducción de la carga pico. Mantén pequeña la base para que un tropiezo aislado se reintente casi de inmediato, y fija el tope más o menos en el tiempo que esperas que tarde una conmutación por error.

## Notas de implementación

- **Prefiere la fluctuación completa o la descorrelacionada.** La comparación de Brooker encontró que el retroceso exponencial sin fluctuación hacía la mayor cantidad de trabajo, y que la fluctuación completa y la descorrelacionada lo hacían mucho mejor. La fluctuación igual queda en medio.
- **Limita el retraso y los intentos.** El tope evita que las esperas crezcan de forma absurda; el límite de intentos (o un presupuesto de tiempo transcurrido) decide cuándo rendirse.
- **Evita el desbordamiento.** En lenguajes con enteros de ancho fijo, `base * 2^n` se desborda después de unas cuantas decenas de intentos; limita primero el número de intento. En JavaScript crece hasta `Infinity`, que `Math.min` maneja, pero limitarlo de todos modos hace clara la intención.
- **Usa una fuente aleatoria suficientemente buena.** `Math.random` está bien para la fluctuación. No inicialices cada cliente con la misma semilla, o reintroduces la sincronización.
- **Combínalo con un presupuesto de reintentos.** El retroceso hace más lento a cada cliente; un presupuesto o un token bucket limita los reintentos en todo el proceso cliente, lo que importa cuando la dependencia está completamente caída.
- **Aplica fluctuación también al trabajo programado.** Los cron jobs, las expiraciones de caché y las renovaciones de tokens que se disparan en punto crean la misma estampida. Agrega un desfase aleatorio.
- **Historia.** El retroceso aleatorizado viene de las redes de medio compartido: el diseño de Ethernet de Metcalfe y Boggs y el posterior retroceso exponencial binario de IEEE 802.3 elegían ranuras de retransmisión aleatorias de un rango que se duplicaba después de cada colisión.

## Usos conocidos

- Los SDKs de AWS usan retroceso exponencial con fluctuación en sus modos de reintento estándar y adaptativo.
- Las bibliotecas cliente de Google Cloud y la estrategia de reintentos de Cloud Storage documentan un retroceso exponencial truncado con fluctuación.
- Las políticas de reintento de gRPC calculan un retroceso exponencial aleatorizado a partir de `initialBackoff`, `maxBackoff` y `backoffMultiplier`.
- La estrategia de reintento de Polly ofrece retroceso exponencial con una opción de fluctuación, basada en la fluctuación descorrelacionada.
- El acceso múltiple por detección de portadora con detección de colisiones (CSMA/CD) de Ethernet usa un retroceso exponencial binario truncado con selección aleatoria de ranuras.

## Patrones relacionados

- [Reintento](../reintento/): decide si reintentar y con qué frecuencia; este patrón decide cuánto esperar.
- [Tormenta de reintentos](../tormenta-de-reintentos/): el antipatrón que la fluctuación y el retroceso ayudan a evitar.
- [Interruptor automático](../interruptor-automático/): detiene por completo los reintentos cuando una falla es sostenida.
- [Tiempo de espera](../tiempo-de-espera/): acota cada intento para que el ciclo de retroceso siga avanzando.
- [Estrangulamiento](../estrangulamiento/): el comportamiento del lado del servidor, a menudo un `429` con `Retry-After`, ante el que los clientes deberían retroceder.
- [Limitación de tasa](../limitación-de-tasa/): hace cumplir los límites a los clientes que no retroceden de forma voluntaria.
- [Descarte de carga](../descarte-de-carga/): la propia defensa del servidor cuando el retroceso de los clientes no basta.

## Referencias y lecturas adicionales

- Marc Brooker, «Exponential Backoff And Jitter», AWS Architecture Blog, 2015. <https://aws.amazon.com/blogs/architecture/exponential-backoff-and-jitter/>
- Marc Brooker, «Timeouts, retries, and backoff with jitter», Amazon Builders' Library. <https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/>
- Robert M. Metcalfe y David R. Boggs, «Ethernet: Distributed Packet Switching for Local Computer Networks», *Communications of the ACM* 19(7), 1976. <https://doi.org/10.1145/360248.360253>
- Microsoft, «Retry pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/retry>
- Google Cloud, «Retry strategy», documentación de Cloud Storage. <https://cloud.google.com/storage/docs/retry-strategy>
- AWS, «Retry behavior», AWS SDKs and Tools Reference Guide. <https://docs.aws.amazon.com/sdkref/latest/guide/feature-retry-behavior.html>
- gRPC, guía «Retry». <https://grpc.io/docs/guides/retry/>
- Documentación de Polly, «Retry resilience strategy». <https://www.pollydocs.org/strategies/retry.html>
- Wikipedia, «Exponential backoff». <https://en.wikipedia.org/wiki/Exponential_backoff>
