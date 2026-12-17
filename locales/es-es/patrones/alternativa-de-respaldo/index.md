---
title: Alternativa de respaldo
slug: alternativa-de-respaldo
category: resilience
kind: pattern
summary: Cuando una operación falla, devuelve un resultado alternativo preparado, como un valor en caché, un valor predeterminado o un cálculo más simple, en lugar de propagar el error.
aliases:
  - Respuesta de respaldo
  - Plan B
  - Fallback
  - Fallback Response
tags:
  - fault-tolerance
  - distributed-systems
  - error-handling
related:
  - interruptor-automático
  - degradación-elegante
  - tiempo-de-espera
  - reintento
  - conmutación-por-error
  - estabilidad-estática
  - caso-especial
  - caché-lateral
---
# Alternativa de respaldo

## Resumen

Una alternativa de respaldo es la respuesta que das cuando la respuesta real no está disponible. Cuando una llamada falla, agota su tiempo de espera o la rechaza un interruptor automático, quien llama devuelve un sustituto que preparó de antemano: el último valor bueno conocido, un valor predeterminado razonable, un resultado vacío pero válido, o la salida de un camino más barato. La persona usuaria recibe algo útil, y el fallo se queda local.

## También conocido como

Respuesta de respaldo (fallback response), Plan B. Hystrix llamaba `getFallback` al método que la produce.

## Intención

Contener el fallo de una sola dependencia definiendo, con anticipación, cómo es un resultado sustituto aceptable, y devolviendo ese sustituto de una forma que el resto del sistema pueda reconocer.

## Problema

Una página de detalle de producto en una tienda en línea llama a cinco servicios: catálogo, precios, inventario, reseñas y recomendaciones. Una noche, el servicio de recomendaciones empieza a agotar su tiempo de espera. El manejador de la página espera las cinco llamadas juntas, así que cuando recomendaciones lanza una excepción, toda la página devuelve un `500`. Los clientes no pueden ver un producto, mucho menos comprarlo, porque un carrusel de «también te podría gustar» está roto.

La gestión de errores es técnicamente correcta: algo falló y el fallo se notificó. También es comercialmente absurdo. La página tiene una jerarquía de importancia clara, y el código no la expresa. Nadie decidió qué debería hacer la página sin recomendaciones, así que el comportamiento predeterminado se volvió «nada funciona».

La solución es tomar esa decisión de forma explícita, por dependencia: sin recomendaciones, mostrar los más vendidos de una lista en caché; sin reseñas, ocultar la sección de reseñas; sin inventario en vivo, mostrar «consulta la disponibilidad en el checkout»; sin precios, fallar, porque mostrar un precio equivocado es peor que no mostrar nada.

## Contexto y fuerzas

- **Las dependencias fallan de forma independiente.** En un servicio con varias llamadas posteriores, alguna dependencia está degradada la mayor parte del tiempo.
- **Las personas usuarias valoran las respuestas parciales.** Una página sin carrusel es mucho mejor que una página de error.
- **Algunos datos nunca deben sustituirse.** Un precio desactualizado, un saldo de cuenta predeterminado o una decisión de autorización adivinada pueden causar un daño real.
- **Las alternativas de respaldo rara vez se ejercitan.** El código que solo se ejecuta durante una interrupción es el código con menos probabilidad de funcionar durante una interrupción.
- **Las alternativas de respaldo también pueden fallar.** Una alternativa que llama a otro servicio remoto tiene los mismos modos de fallo que el original.
- **Quienes llaman necesitan saberlo.** Ocultar por completo una alternativa de respaldo hace que el sistema parezca sano cuando no lo está, y puede envenenar cachés o decisiones posteriores.

## Solución

Envuelve cada llamada a una dependencia no crítica para que, ante un fallo, devuelva un sustituto en lugar de lanzar una excepción. Decide el sustituto junto con las personas dueñas del producto, porque es más una decisión de negocio que técnica.

Tipos comunes de alternativa de respaldo, más o menos del más al menos útil:

- **Último valor bueno conocido.** Atiende una copia en caché de la respuesta exitosa más reciente, posiblemente desactualizada. Funciona bien para catálogos, configuración y recomendaciones.
- **Valor predeterminado estático o precalculado.** Una lista curada de los más vendidos, una estimación de envío predeterminada, un banner genérico.
- **Cálculo más barato.** Una respuesta simple basada en reglas en lugar de un modelo de aprendizaje automático, o una aproximación local en lugar de una llamada remota.
- **Resultado vacío pero válido.** Una lista vacía, a menudo construida como un objeto del patrón [Caso especial](../caso-especial/), para que quien llama pueda mostrar «sin recomendaciones» sin una gestión especial.
- **Acción diferida.** Acepta la solicitud y termínala después, como encolar un pago o un correo.
- **Falla rápido con un error claro.** Para los datos que deben ser correctos, la alternativa correcta es un fallo explícito y bien descrito.

Los participantes son:

- **Quien llama**: el código que necesita un resultado.
- **Operación primaria**: el camino normal, normalmente protegido por un [Tiempo de espera](../tiempo-de-espera/) y a menudo por un [Interruptor automático](../interruptor-automático/).
- **Proveedor de la alternativa**: produce el sustituto. Debería ser local, rápido e incapaz de fallar de la misma forma que el primario.
- **Marcador del resultado**: un campo o un tipo que le dice a quien llama si recibió la respuesta real o el sustituto.

La alternativa de respaldo es un mecanismo por llamada. La [Degradación elegante](../degradación-elegante/) es la estrategia de todo el sistema que decide qué funcionalidades pueden reducirse, y las alternativas de respaldo son una de sus herramientas principales. La [Conmutación por error](../conmutación-por-error/) es otra cosa: envía la misma solicitud a una copia redundante del mismo servicio, esperando una respuesta completa, mientras que una alternativa de respaldo acepta una menor.

## Estructura

```mermaid
flowchart TD
    A[Caller] --> B[Primary call with timeout]
    B -->|success| C[Store as last known good]
    C --> D[Return result, source: live]
    B -->|error, timeout, or circuit open| E{Last known good available and fresh enough?}
    E -->|yes| F[Return cached result, source: stale]
    E -->|no| G[Return static default, source: default]
```

Quien llama siempre pasa por el envoltorio. Una llamada exitosa actualiza como efecto secundario la copia del último valor bueno conocido, así que el tráfico normal mantiene continuamente la alternativa. Ante un fallo, el envoltorio recorre una cadena corta de sustitutos y etiqueta el resultado con su origen.

## Ejemplo

El helper de abajo ejecuta una operación primaria con un tiempo de espera y recorre una cadena de alternativas. Cada resultado lleva su `source`, así que la página puede mostrarse en consecuencia y las métricas pueden contar con qué frecuencia se usa cada camino.

```typescript
export type ResultSource = "live" | "stale" | "default";

export interface Sourced<T> {
  value: T;
  source: ResultSource;
  error?: unknown;
}

export interface FallbackOptions<T> {
  name: string;
  timeoutMs: number;
  lastKnownGood?: { get(): T | undefined; set(value: T): void };
  defaultValue: () => T;
  shouldFallback?: (error: unknown) => boolean;
  onFallback?: (name: string, source: ResultSource, error: unknown) => void;
}

export async function withFallback<T>(
  primary: (signal: AbortSignal) => Promise<T>,
  options: FallbackOptions<T>,
): Promise<Sourced<T>> {
  try {
    const value = await primary(AbortSignal.timeout(options.timeoutMs));
    options.lastKnownGood?.set(value);
    return { value, source: "live" };
  } catch (error) {
    if (options.shouldFallback && !options.shouldFallback(error)) throw error;

    const cached = options.lastKnownGood?.get();
    if (cached !== undefined) {
      options.onFallback?.(options.name, "stale", error);
      return { value: cached, source: "stale", error };
    }
    options.onFallback?.(options.name, "default", error);
    return { value: options.defaultValue(), source: "default", error };
  }
}

export class TtlCache<T> {
  private entry?: { value: T; storedAt: number };

  constructor(private readonly maxAgeMs: number, private readonly now: () => number = Date.now) {}

  get(): T | undefined {
    if (!this.entry || this.now() - this.entry.storedAt > this.maxAgeMs) return undefined;
    return this.entry.value;
  }

  set(value: T): void {
    this.entry = { value, storedAt: this.now() };
  }
}
```

Esta es la página de producto. Las recomendaciones y las reseñas tienen alternativas; los precios a propósito no. Las recomendaciones recurren a los más vendidos de ayer, que un paso del despliegue escribe en el propio paquete del servicio para que la alternativa no tenga ninguna dependencia remota.

```typescript
interface ProductSummary { sku: string; name: string; imageUrl: string }
interface Review { author: string; rating: number; text: string }
interface Price { amountCents: number; currency: string }

const BESTSELLERS: readonly ProductSummary[] = loadBundledBestsellers();
const recommendationCache = new Map<string, TtlCache<ProductSummary[]>>();

class HttpError extends Error {
  constructor(public readonly status: number) {
    super(`HTTP ${status}`);
  }
}

async function getJson<T>(url: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new HttpError(response.status);
  return (await response.json()) as T;
}

function cacheFor(sku: string): TtlCache<ProductSummary[]> {
  let cache = recommendationCache.get(sku);
  if (!cache) recommendationCache.set(sku, (cache = new TtlCache<ProductSummary[]>(6 * 60 * 60 * 1000)));
  return cache;
}

const logFallback = (name: string, source: ResultSource, error: unknown) =>
  metrics.increment("fallback_used_total", { dependency: name, source, error: String(error) });

async function loadProductPage(sku: string) {
  const [price, recommendations, reviews] = await Promise.all([
    // No fallback: a wrong price is worse than no page.
    getJson<Price>(`https://pricing.internal/v1/prices/${sku}`, AbortSignal.timeout(800)),
    withFallback(
      (signal) => getJson<ProductSummary[]>(`https://recs.internal/v1/similar/${sku}`, signal),
      {
        name: "recommendations",
        timeoutMs: 300,
        lastKnownGood: cacheFor(sku),
        defaultValue: () => BESTSELLERS.filter((p) => p.sku !== sku).slice(0, 8),
        onFallback: logFallback,
      },
    ),
    withFallback(
      (signal) => getJson<Review[]>(`https://reviews.internal/v1/products/${sku}/reviews`, signal),
      {
        name: "reviews",
        timeoutMs: 400,
        defaultValue: () => [],
        // A 404 means "no reviews yet", which is a real answer, not a failure.
        shouldFallback: (error) => !(error instanceof HttpError && error.status === 404),
        onFallback: logFallback,
      },
    ),
  ]);

  return {
    sku,
    price,
    recommendations: recommendations.value,
    recommendationsTitle: recommendations.source === "live" ? "You might also like" : "Popular right now",
    reviews: reviews.value,
    reviewsUnavailable: reviews.source !== "live",
  };
}

declare function loadBundledBestsellers(): ProductSummary[];
declare const metrics: { increment(name: string, labels: Record<string, string>): void };
```

Fíjate cómo la página cambia su propia redacción cuando atiende la lista predeterminada, y muestra «las reseñas no están disponibles por el momento» en lugar de «todavía no hay reseñas». La alternativa es honesta. En la práctica, un 404 de reseñas también se gestionaría antes de llegar a `withFallback`; el hook `shouldFallback` aquí muestra el principio de que no todo error merece un sustituto.

## Cuándo usarlo

- Una dependencia enriquece una respuesta pero no es esencial para su propósito central.
- Existe un sustituto razonable: datos recientes, un valor predeterminado curado, un estado vacío o un cálculo más barato.
- A las personas usuarias o a los sistemas posteriores les sirve más una respuesta parcial que un error.
- La dependencia está detrás de un interruptor automático, que necesita algo que devolver mientras está abierto.
- La alternativa puede producirse de forma local, sin otra llamada de red que pueda fallar de la misma forma.

## Cuándo no usarlo

- Para datos donde una respuesta equivocada o desactualizada cause daño: precios en el checkout, saldos de cuentas, revisiones de autorización y de permisos, datos médicos o de seguridad.
- Cuando el camino alternativo depende de la misma infraestructura que el primario (la misma base de datos, red o región), así que ambos fallan juntos.
- Cuando la alternativa es mucho más cara que el primario, como recurrir de una caché a un escaneo completo de la base de datos, lo que convierte un fallo pequeño en una sobrecarga.
- Cuando nadie va a notar que la alternativa está en uso. Las alternativas silenciosas pueden ejecutarse durante meses y ocultar defectos reales; si no puedes supervisarla, prefiere un error claro.
- Como forma de evitar decidir la semántica de los errores. «Devolver null ante cualquier excepción» es [Ocultamiento de errores](../ocultamiento-de-errores/), no una alternativa de respaldo.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Mantiene funcionando la experiencia principal cuando falla una dependencia no crítica | Los datos desactualizados o predeterminados pueden engañar a las personas usuarias o a los sistemas posteriores |
| Contiene la falla de forma local en lugar de propagarla en cascada | Los caminos de código alternativos rara vez se ejercitan y pueden echarse a perder |
| Se combina de forma natural con los interruptores automáticos y los tiempos de espera | Agrega un modo que debe diseñarse, probarse y supervisarse |
| Hace explícitas las prioridades del negocio en el código | Puede enmascarar interrupciones si no se registra el uso de la alternativa y no se alerta sobre él |
| A menudo es barata cuando la alternativa es una caché o una constante | Las alternativas que llaman a otros servicios agregan nuevos modos de fallo y carga |

La tensión central está entre la disponibilidad y la corrección. Cada alternativa de respaldo cambia la respuesta correcta por una disponible, y ese intercambio está bien para un carrusel y es peligroso para un saldo. La Amazon Builders' Library va más allá y argumenta que muchas estrategias de alternativa de respaldo son arriesgadas en sí mismas, porque rara vez se prueban y cambian el comportamiento del sistema justo en el peor momento. Su consejo es preferir diseños donde el camino «alternativo» sea el que se ejercita todo el tiempo, por ejemplo, atendiendo siempre desde una copia que se actualiza de forma local. Mantén las alternativas simples, locales y visibles, y niégate a agregarlas para los datos que deben ser correctos.

## Notas de implementación

- **Etiqueta los resultados sustituidos.** Devuelve un marcador de origen o un tipo distinto para que quienes llaman, las cachés y los registros puedan distinguir lo real del sustituto. No escribas los valores alternativos de vuelta en cachés compartidas como si fueran frescos.
- **Acota la desactualización.** Decide lo antiguo que puede ser un último valor bueno conocido, y pasa al valor predeterminado o a un error más allá de esa edad.
- **Mantén locales las alternativas.** Una alternativa que hace una llamada de red necesita su propio tiempo de espera y su propia alternativa, y esa cadena se alarga rápido. Prefiere las constantes, los datos empaquetados y las cachés dentro del proceso.
- **Ejercítalas continuamente.** Ejecuta los caminos alternativos en las pruebas, en los experimentos de [Ingeniería del caos](../ingeniería-del-caos/) e, idealmente, en producción mediante un pequeño porcentaje del tráfico o simulacros del patrón [Día de simulacro](../día-de-simulacro/).
- **Cuenta y alerta.** Una métrica del uso de alternativas por dependencia a menudo es la señal más temprana de problemas.
- **Elige qué la dispara.** Los tiempos de espera, los errores de conexión, las respuestas `5xx` y los circuitos abiertos deberían disparar una alternativa; los errores de quien llama, como las respuestas `400`, normalmente no.

## Usos conocidos

- Netflix Hystrix hizo de las alternativas de respaldo una parte de primera clase de cada comando, junto con los tiempos de espera, los mamparos y los interruptores automáticos.
- Resilience4j y Spring Cloud Circuit Breaker te permiten adjuntar métodos alternativos a las llamadas decoradas.
- Polly para .NET proporciona una estrategia de alternativa de respaldo que puede componerse con las estrategias de reintento y de interruptor automático.
- Las redes de distribución de contenido pueden atender contenido en caché desactualizado cuando falla el origen, usando la directiva de caché `stale-if-error`.

## Patrones relacionados

- [Interruptor automático](../interruptor-automático/): decide cuándo dejar de llamar a una dependencia; la alternativa de respaldo decide qué devolver en su lugar.
- [Degradación elegante](../degradación-elegante/): la estrategia de todo el sistema que las alternativas de respaldo implementan llamada por llamada.
- [Tiempo de espera](../tiempo-de-espera/): convierte los cuelgues en fallos que pueden disparar una alternativa.
- [Reintento](../reintento/): primero vuelve a intentar el primario; una alternativa de respaldo es lo que pasa cuando los reintentos se agotan o no son apropiados.
- [Conmutación por error](../conmutación-por-error/): cambia a una réplica redundante para obtener una respuesta completa, en lugar de aceptar una menor.
- [Estabilidad estática](../estabilidad-estática/): diseña sistemas para que sigan funcionando con el estado existente, reduciendo la necesidad de modos alternativos.
- [Caso especial](../caso-especial/): una forma conveniente para los resultados alternativos vacíos pero válidos.
- [Caché lateral](../caché-lateral/): una fuente común de últimos valores buenos conocidos.

## Referencias y lecturas adicionales

- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, 2.ª edición, Pragmatic Bookshelf, 2018. <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Netflix, wiki de Hystrix, «How it Works», incluida la semántica de las alternativas de respaldo. <https://github.com/Netflix/Hystrix/wiki/How-it-Works>
- Jacob Gabrielson, «Avoiding fallback in distributed systems», Amazon Builders' Library. <https://aws.amazon.com/builders-library/avoiding-fallback-in-distributed-systems/>
- Documentación de Polly, «Fallback resilience strategy». <https://www.pollydocs.org/strategies/fallback.html>
- Microsoft, «Circuit Breaker pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/circuit-breaker>
- Betsy Beyer, Chris Jones, Jennifer Petoff y Niall Richard Murphy (editores), *Site Reliability Engineering*, O'Reilly, 2016, capítulo 22, «Addressing Cascading Failures». <https://sre.google/sre-book/addressing-cascading-failures/>
- AWS Well-Architected Framework, Reliability Pillar, «REL05-BP01 Implement graceful degradation to transform applicable hard dependencies into soft dependencies». <https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/rel_mitigate_interaction_failure_graceful_degradation.html>
- M. Nottingham, RFC 5861, «HTTP Cache-Control Extensions for Stale Content», 2010. <https://www.rfc-editor.org/rfc/rfc5861>
