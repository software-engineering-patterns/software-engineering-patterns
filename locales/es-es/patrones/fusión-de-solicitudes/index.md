---
title: Fusión de solicitudes
slug: fusión-de-solicitudes
category: resilience
kind: pattern
summary: Cuando muchos solicitantes piden lo mismo al mismo tiempo, haz una sola llamada al backend y comparte su resultado con todos ellos.
aliases:
  - Colapso de solicitudes
  - Vuelo único
  - Deduplicación de solicitudes
  - Request Coalescing
  - Request Collapsing
  - Single Flight
  - Request Deduplication
tags:
  - caching
  - concurrency
  - load-reduction
  - cache-stampede
related:
  - caché-lateral
  - caché-de-lectura-directa
  - memoización
  - lote-de-solicitudes
  - solicitudes-de-cobertura
  - descarte-de-carga
  - tormenta-de-reintentos
---
# Fusión de solicitudes

## Resumen

La fusión de solicitudes une en una sola llamada las solicitudes idénticas que están en vuelo en el mismo momento. Quien llama primero por una clave dada hace el trabajo; cualquiera que pida la misma clave mientras ese trabajo se está ejecutando lo espera y recibe el mismo resultado. Es la defensa estándar contra una [estampida de caché](https://en.wikipedia.org/wiki/Cache_stampede), donde una entrada popular de la caché expira y cientos de solicitudes golpean la base de datos a la vez.

## También conocido como

Colapso de solicitudes (request collapsing, el término habitual en las redes de distribución de contenido), vuelo único (single flight, por el paquete `singleflight` de Go), deduplicación de solicitudes (request deduplication) y, en la literatura de cachés, bloqueo de caché o dogpile lock.

## Intención

Asegurar que, para cualquier clave dada, haya como mucho un cálculo caro o una llamada al backend en curso a la vez, y que cada solicitante concurrente para esa clave comparta su resultado, para que la carga en el backend dependa del número de claves distintas en lugar del número de solicitantes.

## Problema

Una tienda en línea guarda en caché el precio y las existencias de cada producto durante 30 segundos. La página de inicio destaca un artículo de oferta relámpago, y 2000 solicitudes por segundo lo piden. Mientras la entrada está en caché, la base de datos nunca ve esas solicitudes.

Luego la entrada expira. En los 80 ms que tarda consultar la base de datos y volver a llenar la caché, llegan unas 160 solicitudes, encuentran la caché vacía, y cada una consulta la base de datos por la misma fila. La base de datos, dimensionada para el goteo habitual de fallos de caché, de pronto tiene 160 consultas idénticas para la fila más caliente del sistema. Compiten por los mismos candados y páginas, así que cada una tarda más de 80 ms, lo que significa que llegan más solicitudes durante el hueco, lo que significa más consultas idénticas. Este bucle de retroalimentación es una clásica [manada atronadora](https://en.wikipedia.org/wiki/Thundering_herd_problem).

Lo mismo pasa sin una caché. Un servicio que acaba de reiniciarse, un archivo de configuración que cada worker obtiene al arrancar, un token de autenticación que cada solicitud refresca cuando expira: siempre que muchos solicitantes concurrentes quieren el mismo resultado caro al mismo tiempo, hacer el trabajo una vez por solicitante es, en el mejor caso, un desperdicio y, en el peor, una interrupción.

## Contexto y fuerzas

- **La popularidad está sesgada.** Un número pequeño de claves recibe la mayor parte del tráfico, así que las expiraciones de esas claves causan las ráfagas más grandes.
- **Los backends se dimensionan para los promedios.** Las cachés ocultan la carga de lectura real, y el backend no puede absorberla cuando la caché deja de ayudar.
- **Los resultados para la misma clave son intercambiables.** Si dos solicitantes piden el producto 42 dentro de los mismos pocos milisegundos, cualquiera de ellos quedaría satisfecho con la respuesta del otro.
- **Esperar es más barato que duplicar.** A un solicitante que espera 80 ms por un resultado en vuelo le va mejor que a uno que inicia su propia consulta de 200 ms contra una base de datos en problemas.
- **Los fallos también se comparten.** Si la única llamada falla, cada solicitante en espera falla con ella, a menos que lo planifiques de otra forma.
- **Los solicitantes tienen distintos plazos y cancelaciones.** Un solicitante impaciente no debería cancelar el trabajo compartido para todos los demás.

## Solución

Mantén una tabla de operaciones en vuelo, indexada por lo que identifique una solicitud equivalente. Cuando llega una llamada:

1. Si la tabla ya tiene una operación en vuelo para esta clave, únete a ella y espera su resultado.
2. Si no, inicia la operación, guarda su resultado pendiente en la tabla y espéralo como todos los demás.
3. Cuando la operación termina, con éxito o no, quítala de la tabla y entrega el resultado a cada solicitante en espera.

La tabla solo contiene trabajo que se está ejecutando en este momento. No es una caché: una vez que la operación termina, el siguiente solicitante inicia una nueva. Por eso la fusión se combina de forma tan natural con la [Caché lateral](../caché-lateral/) o la [Caché de lectura directa](../caché-de-lectura-directa/). La caché absorbe las solicitudes repetidas a lo largo del tiempo, y la fusión absorbe las solicitudes concurrentes durante el momento en que la caché está vacía.

Los participantes son:

- **Solicitantes**: muchas solicitudes concurrentes que quieren el mismo resultado.
- **Fusionador**: la tabla en vuelo y la lógica que une a los solicitantes al trabajo existente.
- **Función de clave**: asigna una identidad a una solicitud; dos solicitudes con la misma clave deben ser totalmente intercambiables.
- **Cargador**: la operación cara, como una consulta a la base de datos o una llamada HTTP a un servicio de arriba.

En un solo proceso, la tabla en vuelo es solo un mapa de promesas. En una flota de servidores, cada instancia fusiona a sus propios solicitantes, lo que ya reduce la carga de «número de solicitudes» a «número de instancias». Para un control más estricto, usa un candado distribuido o un arrendamiento en la caché compartida, como los leases de memcache de Facebook, para que solo una instancia de la flota vuelva a llenar una clave dada.

## Estructura

```mermaid
sequenceDiagram
    participant C1 as Caller 1
    participant C2 as Caller 2
    participant C3 as Caller 3
    participant K as Coalescer
    participant DB as Database
    C1->>K: get(price:42)
    K->>DB: SELECT ... WHERE sku = 42
    C2->>K: get(price:42)
    Note over K: already in flight, attach
    C3->>K: get(price:42)
    Note over K: already in flight, attach
    DB-->>K: row
    K-->>C1: price
    K-->>C2: same price
    K-->>C3: same price
    Note over K: remove price:42 from in-flight table
```

El solicitante 1 no encuentra nada en vuelo para `price:42`, así que el fusionador inicia la consulta. Los solicitantes 2 y 3 llegan antes de que termine y se unen al mismo resultado pendiente. La base de datos ejecuta una consulta; tres solicitantes reciben respuestas; la entrada en vuelo se quita en cuanto se entrega el resultado.

## Ejemplo

Este fusionador en TypeScript mantiene un mapa de promesas pendientes. Permite que cada solicitante aplique su propio `AbortSignal` sin cancelar el trabajo compartido, e indica si un resultado se compartió, lo que es útil para las métricas.

```typescript
export interface CoalescedResult<T> {
  value: T;
  shared: boolean; // true if this caller joined someone else's call
}

export class RequestCoalescer<T> {
  private readonly inFlight = new Map<string, Promise<T>>();

  constructor(private readonly onShared?: (key: string) => void) {}

  async run(
    key: string,
    loader: () => Promise<T>,
    signal?: AbortSignal,
  ): Promise<CoalescedResult<T>> {
    let pending = this.inFlight.get(key);
    const shared = pending !== undefined;

    if (pending === undefined) {
      pending = loader().finally(() => this.inFlight.delete(key));
      this.inFlight.set(key, pending);
    } else {
      this.onShared?.(key);
    }

    const value = await (signal ? raceAbort(pending, signal) : pending);
    return { value, shared };
  }

  get size(): number {
    return this.inFlight.size;
  }
}

/** Stop waiting when the caller aborts, without canceling the shared work. */
function raceAbort<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
  if (signal.aborted) return Promise.reject(signal.reason);
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(signal.reason);
    signal.addEventListener("abort", onAbort, { once: true });
    promise.then(
      (value) => {
        signal.removeEventListener("abort", onAbort);
        resolve(value);
      },
      (error: unknown) => {
        signal.removeEventListener("abort", onAbort);
        reject(error);
      },
    );
  });
}
```

Aquí protege una consulta de precio de producto. Una caché está al frente, y la fusión protege el camino del fallo de caché para que una clave caliente expirada dispare una consulta a la base de datos por instancia.

```typescript
interface PriceQuote { sku: string; priceCents: number; currency: string; asOf: string }

interface Cache {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ttlSeconds: number): Promise<void>;
}

interface PriceRepository {
  findCurrentPrice(sku: string): Promise<PriceQuote | undefined>;
}

export class PriceService {
  private readonly coalescer = new RequestCoalescer<PriceQuote | undefined>((key) =>
    metrics.increment("price.coalesced", { cache: key.split(":")[0] }),
  );

  constructor(private readonly cache: Cache, private readonly repository: PriceRepository) {}

  async getPrice(sku: string, signal?: AbortSignal): Promise<PriceQuote | undefined> {
    const cacheKey = `price:v2:${sku}`;
    const cached = await this.cache.get(cacheKey);
    if (cached !== null) return JSON.parse(cached) as PriceQuote;

    const { value } = await this.coalescer.run(
      cacheKey,
      async () => {
        const quote = await this.repository.findCurrentPrice(sku);
        if (quote) {
          // Jittered TTL so hot keys do not all expire in the same second.
          const ttl = 30 + Math.floor(Math.random() * 10);
          await this.cache.set(cacheKey, JSON.stringify(quote), ttl);
        }
        return quote;
      },
      signal,
    );
    return value;
  }
}

declare const metrics: { increment(name: string, tags: Record<string, string>): void };

// 500 concurrent lookups for the same SKU cause one repository call.
declare const priceService: PriceService;
const quotes = await Promise.all(
  Array.from({ length: 500 }, () => priceService.getPrice("SKU-FLASH-01", AbortSignal.timeout(250))),
);
console.log(quotes[0]?.priceCents);
```

Vale la pena señalar tres decisiones. La clave incluye una versión (`price:v2`) para que un cambio de esquema no mezcle formas antiguas y nuevas. El cargador escribe la caché dentro de la sección fusionada, así que el rellenado también ocurre una sola vez. Y el TTL tiene fluctuación, lo que reparte las expiraciones de las claves calientes y hace menos probables los fallos simultáneos desde el principio.

## Cuándo usarlo

- Claves calientes detrás de una caché, donde la expiración o el desalojo de una entrada puede enviar una ráfaga de consultas idénticas al backend.
- Cálculos caros de solo lectura que necesitan muchas solicitudes concurrentes: generar un informe compartido, resolver la configuración, obtener una instantánea de feature flags.
- La renovación de tokens o credenciales, donde muchas solicitudes notan la expiración a la vez y solo debería ocurrir una renovación.
- Los arranques en frío y los despliegues, cuando una instancia nueva con la caché vacía recibe el tráfico completo.
- Proxies y redes de distribución de contenido que no deben reenviar al servidor de origen una avalancha de fallos idénticos.

## Cuándo no usarlo

- Escrituras u otras operaciones con efectos secundarios. Dos llamadas de «crear pedido» con el mismo cuerpo son dos pedidos, no uno.
- Cuando las solicitudes que se parecen en realidad no son intercambiables, por ejemplo, las respuestas que dependen de los permisos, el idioma o la sesión de quien llama. Si a la clave le falta una dimensión, las personas usuarias ven los datos de otras.
- Cuando la concurrencia por clave es baja. Si las solicitudes idénticas casi nunca se solapan, la tabla en vuelo agrega complejidad sin ahorros.
- Cuando los solicitantes necesitan resultados garantizados como frescos que empiecen después de su propia solicitud. Un solicitante en espera podría recibir un resultado que empezó a cargarse justo antes de una escritura que hizo.
- Como la única protección contra la sobrecarga. La fusión ayuda con las claves duplicadas, no con muchas claves distintas; para eso, usa el [Descarte de carga](../descarte-de-carga/) o el [Mamparo](../mamparo/).

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| La carga del backend escala con las claves distintas, no con los solicitantes concurrentes | Un fallo se entrega a cada solicitante en espera a la vez |
| Evita las estampidas de caché y las manadas atronadoras | Un cargador lento hace lentos a todos los que esperan; un cuelgue bloquea a muchos |
| Simple de implementar en un solo proceso | Las claves equivocadas filtran datos entre personas usuarias o devuelven respuestas equivocadas |
| Reduce la latencia de cola para los que esperan durante los rellenados de la caché | La fusión en toda la flota necesita candados distribuidos o arrendamientos |
| Se compone limpiamente con cualquier estrategia de caché | Los resultados pueden estar un poco más desactualizados de lo que devolvería una llamada dedicada |

La tensión central está entre compartir y aislar. Compartir un resultado en vuelo ahorra cantidades enormes de trabajo, pero ata el destino de muchos solicitantes a una sola operación. Si esa operación se cuelga, cada solicitante en espera se cuelga; si falla, cada uno falla. Protege la llamada compartida con un [Tiempo de espera](../tiempo-de-espera/) dentro del cargador, deja que cada solicitante haga cumplir su propio plazo fuera de la promesa compartida (como hace `raceAbort`) y decide a propósito si un fallo debería guardarse brevemente en caché o si el siguiente solicitante debería reintentarla.

## Notas de implementación

- **Quita la entrada ante el fallo además de ante el éxito.** Usar `finally` garantiza que el siguiente solicitante reintente en lugar de recibir un rechazo antiguo para siempre.
- **Acota la llamada compartida.** Pon un tiempo de espera dentro del cargador. De lo contrario, una consulta colgada a la base de datos retiene a cada solicitante de esa clave.
- **Separa la cancelación del solicitante de la cancelación compartida.** Que un solicitante aborte debería detener su propia espera, no el trabajo del que dependen otros solicitantes. Cancela el trabajo compartido solo cuando se vaya el último solicitante en espera, si implementas recuento de referencias.
- **Elige las claves con cuidado.** Incluye todo lo que afecte el resultado: inquilino, idioma, versión de la API, permisos de la persona usuaria. En caso de duda, fusiona menos.
- **Considera atender datos desactualizados durante el refresco.** Una variante popular es stale-while-revalidate: sigue atendiendo el valor expirado mientras se ejecuta un refresco en segundo plano. Las cachés HTTP lo admiten mediante la extensión de Cache-Control `stale-while-revalidate`.
- **Considera la expiración temprana probabilística.** Vattani, Chierichetti y Lowenstein muestran cómo refrescar una clave con una probabilidad creciente a medida que se acerca a su expiración, para que normalmente una solicitud la refresque antes de que alguien vea un fallo.
- **Distínguela del procesamiento por lotes.** El [Lote de solicitudes](../lote-de-solicitudes/) combina solicitudes distintas en un solo viaje de ida y vuelta por la red; la fusión une solicitudes idénticas en una sola ejecución. La [Memoización](../memoización/) guarda en caché los resultados después de que terminan; la fusión comparte los resultados durante la ejecución.
- **Distínguela de la cobertura.** Las [Solicitudes de cobertura](../solicitudes-de-cobertura/) duplican a propósito una solicitud para reducir la latencia; la fusión quita duplicados para reducir la carga. Un cliente puede hacer ambas cosas: fusionar a los solicitantes idénticos y luego cubrir la única llamada restante.
- **Mide la tasa de aciertos.** Cuenta con qué frecuencia los solicitantes se unen a un vuelo existente. Una tasa alta durante los incidentes confirma que el patrón está haciendo su trabajo.

## Usos conocidos

- El paquete `golang.org/x/sync/singleflight` de Go proporciona `Group.Do`, que suprime las llamadas duplicadas a funciones para la misma clave.
- groupcache, la biblioteca de caché de Go de Brad Fitzpatrick, usa el mismo mecanismo para asegurar que una clave faltante se cargue una sola vez entre solicitudes concurrentes.
- La directiva `proxy_cache_lock` de NGINX permite que solo una solicitud a la vez llene un elemento nuevo de la caché, mientras las demás esperan.
- Varnish Cache fusiona las solicitudes concurrentes del mismo objeto ante un fallo de caché, reteniéndolas en una lista de espera mientras una obtención va al backend.
- Fastly documenta el colapso de solicitudes para su red de distribución de contenido.
- El despliegue de memcache de Facebook usa arrendamientos para que solo un cliente vuelva a llenar una clave faltante, como se describe en «Scaling Memcache at Facebook».

## Patrones relacionados

- [Caché lateral](../caché-lateral/): el lugar más común para agregar la fusión, en el camino del fallo de caché.
- [Caché de lectura directa](../caché-de-lectura-directa/): una caché que carga ante un fallo es el hogar natural de un fusionador integrado.
- [Memoización](../memoización/): guarda en caché los resultados completados; la fusión comparte los resultados que todavía se están calculando.
- [Lote de solicitudes](../lote-de-solicitudes/): agrupa solicitudes distintas en un mensaje; la fusión une las idénticas.
- [Solicitudes de cobertura](../solicitudes-de-cobertura/): agrega duplicados a propósito para reducir la latencia, el intercambio inverso.
- [Descarte de carga](../descarte-de-carga/): protege el backend cuando la sobrecarga la causan claves distintas, no duplicados.
- [Tormenta de reintentos](../tormenta-de-reintentos/): otra fuente de carga duplicada sincronizada que la fusión puede suavizar.

## Referencias y lecturas adicionales

- Wikipedia, «Cache stampede». <https://en.wikipedia.org/wiki/Cache_stampede>
- Andrea Vattani, Flavio Chierichetti y Keegan Lowenstein, «Optimal Probabilistic Cache Stampede Prevention», *Proceedings of the VLDB Endowment* 8(8), 2015. <https://www.vldb.org/pvldb/vol8/p886-vattani.pdf>
- Rajesh Nishtala y colegas, «Scaling Memcache at Facebook», USENIX NSDI, 2013. <https://www.usenix.org/conference/nsdi13/technical-sessions/presentation/nishtala>
- Documentación del paquete de Go, `golang.org/x/sync/singleflight`. <https://pkg.go.dev/golang.org/x/sync/singleflight>
- Repositorio de código fuente de groupcache. <https://github.com/golang/groupcache>
- Documentación de NGINX, `ngx_http_proxy_module`, directiva `proxy_cache_lock`. <https://nginx.org/en/docs/http/ngx_http_proxy_module.html>
- Microsoft, «Cache-Aside pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/cache-aside>
- Wikipedia, «Thundering herd problem». <https://en.wikipedia.org/wiki/Thundering_herd_problem>
