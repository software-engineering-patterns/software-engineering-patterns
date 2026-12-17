---
title: Solicitud por lotes
slug: solicitud-por-lotes
category: api-design
kind: pattern
summary: Permite que un cliente envíe muchas operaciones del mismo tipo en una sola llamada a la API y reciba un resultado por cada operación.
aliases:
  - Operación por lotes
  - Solicitud masiva
  - Paquete de solicitudes
  - Batch Request
  - Batch Operation
  - Bulk Request
  - Request Bundle
tags:
  - http
  - rest
  - performance
  - latency
related:
  - lote-de-solicitudes
  - agregación-en-la-pasarela
  - e-s-conversadora
  - clave-de-idempotencia
  - operación-de-larga-duración
  - detalles-del-problema
  - limitación-de-tasa
---
# Solicitud por lotes

## Resumen

Una solicitud por lotes permite que un cliente le pida a una API que haga muchas operaciones del mismo tipo, como obtener 50 pedidos o ajustar 200 niveles de inventario, en una sola llamada. El servidor procesa los elementos, ya sea todo o nada o de forma independiente, y devuelve un resultado por elemento en un orden predecible. Cambias una interfaz simple de una llamada por recurso por muchos menos viajes de ida y vuelta y un contrato claro para el éxito parcial.

## También conocido como

Operación por lotes (Batch Operation), solicitud masiva (Bulk Request) y paquete de solicitudes (Request Bundle, el nombre que usan Zimmermann y sus colegas en *Patterns for API Design*). Las API Improvement Proposals de Google llaman a los métodos individuales `BatchGet`, `BatchCreate`, `BatchUpdate` y `BatchDelete`.

## Intención

Reducir el número de viajes de ida y vuelta por la red que necesita un cliente para actuar sobre muchos recursos, manteniendo explícitos los resultados por elemento y haciendo que la semántica de los fallos (atómica o parcial) sea parte del contrato y no un accidente.

## Problema

Una aplicación de gestión de almacenes sincroniza los recuentos de inventario con una API de inventario después de cada recuento cíclico. Un recuento típico toca 300 SKUs (unidades de mantenimiento de inventario). La API ofrece `PATCH /v1/stock-levels/{sku}`, así que la aplicación hace 300 llamadas. Sobre una conexión móvil con 150 ms de [tiempo de ida y vuelta](https://en.wikipedia.org/wiki/Round-trip_delay), aun con un puñado de conexiones en paralelo la sincronización tarda varios segundos, gasta batería y choca a mitad de camino con el límite de tasa por cliente de la API. Cuando falla a medio camino, nadie sabe qué ajustes se aplicaron: la aplicación tiene 180 éxitos, 3 errores de validación y 117 peticiones que nunca salieron del dispositivo.

El lado del servidor también sufre. Cada llamada paga la autenticación, el enrutamiento, los logs y una transacción de base de datos. Trescientas transacciones diminutas cuestan mucho más que una transacción que toca 300 filas.

Esto es [E/S conversadora](../e-s-conversadora/) en la frontera de la API. La solución es dejar que el cliente diga «haz todo esto» en un solo mensaje, y definir con precisión qué devuelve cuando algunas de esas cosas no se pueden hacer.

## Contexto y fuerzas

- **La latencia domina en las llamadas pequeñas.** Con cargas pequeñas, el viaje de ida y vuelta cuesta mucho más que el trabajo. Menos llamadas significan clientes más rápidos.
- **El coste fijo por petición es real.** La autenticación, los handshakes de TLS (Transport Layer Security) en las conexiones nuevas, los logs y las verificaciones de cuota se pagan una vez por llamada.
- **Los clientes necesitan saber qué pasó con cada elemento.** Un solo «500 Internal Server Error» para un lote de 300 no sirve de nada.
- **La atomicidad a veces es necesaria y a veces dañina.** Las dos partes de una transferencia bancaria deben tener éxito juntas; 300 ajustes de inventario independientes probablemente no deberían fallar juntos porque un SKU es desconocido.
- **Los lotes sin límite son peligrosos.** Un lote de un millón de elementos se convierte en un vector de denegación de servicio, un timeout de petición y un pico de memoria.
- **Los reintentos deben ser seguros.** Un cliente que se queda sin tiempo en un lote no sabe qué elementos se aplicaron.
- **La semántica de HTTP pasa a ser más borrosa.** Un solo código de estado no puede describir 300 resultados, y las cachés no pueden guardar un lote `POST` como guardan las respuestas `GET` individuales.

## Solución

Añade un método por lotes dedicado para cada operación que los clientes de verdad hacen en volumen. La petición lleva un array de subpeticiones; la respuesta lleva un array de resultados en el mismo orden. Haz explícitas tres decisiones en el contrato:

1. **Atomicidad.** O todo el lote es una unidad [atómica](https://en.wikipedia.org/wiki/Atomicity_(database_systems)) (todos los elementos tienen éxito o no se aplica ninguno), o los elementos son independientes y la respuesta informa de cada resultado. La AIP-231 de Google exige que los métodos de obtención por lotes sean atómicos, y la AIP-233 exige que la creación síncrona por lotes sea atómica, permitiendo el éxito parcial solo para los lotes asíncronos que lo elijan de forma explícita. Otras APIs, como la API bulk de Elasticsearch, no son atómicas por diseño. Elige un comportamiento por método, u ofrece un indicador, y documéntalo.
2. **Límites.** Pon un tope al número de elementos (por ejemplo, 100 o 1000) y al tamaño de la carga. Rechaza los lotes demasiado grandes con un `400` o un `413` y dile al cliente cuál es el límite.
3. **Forma del resultado.** Para los lotes atómicos, devuelve todos los resultados o un solo error. Para los lotes no atómicos, devuelve un `200` (o `207 Multi-Status` si adoptas las convenciones de WebDAV) con una entrada por elemento que contenga el resultado o un error, idealmente en el formato de [Detalles del problema](../detalles-del-problema/).

Los participantes son:

- **Cliente**: reúne las operaciones y las divide en lotes no más grandes que el límite.
- **Endpoint por lotes**: valida el sobre (tamaño, duplicados, autorización) y después despacha los elementos.
- **Procesador de elementos**: la misma lógica de dominio que usa el endpoint de un solo elemento, para que los dos no puedan divergir.
- **Ensamblador de resultados**: asigna a cada elemento su resultado, conservando el orden.

Hay dos estilos. Un lote **homogéneo** aplica un solo tipo de operación a muchos recursos (`POST /v1/stock-levels:batchUpdate`). Un lote **heterogéneo** o de sobre envuelve peticiones HTTP arbitrarias en una sola llamada, como hacen el endpoint `$batch` de Microsoft Graph y las peticiones por lotes de OData. Los lotes homogéneos son más simples de validar, de autorizar y de ejecutar en una sola transacción de base de datos; prefiérelos a menos que los clientes de verdad necesiten mezclar operaciones.

## Estructura

```mermaid
sequenceDiagram
    participant C as Client
    participant B as Batch endpoint
    participant P as Item processor
    participant DB as Database
    C->>B: POST /stock-levels:batchUpdate (items 1..n)
    B->>B: validate size, duplicates, auth
    alt atomic
        B->>DB: begin transaction
        loop each item
            B->>P: apply(item)
            P->>DB: update row
        end
        B->>DB: commit (or roll back on first error)
        B-->>C: 200 all results, or one error
    else non-atomic
        loop each item
            B->>P: apply(item)
            P-->>B: result or error
        end
        B-->>C: 200 results[i] = ok or problem
    end
```

El cliente envía un solo sobre. El endpoint rechaza de entrada todo el sobre cuando el sobre mismo es inválido (demasiados elementos, claves duplicadas, falta de permisos). Si no, pasa cada elemento por el mismo procesador que usa el endpoint de un solo elemento. En el modo atómico, el primer fallo revierte todo y la respuesta nombra el índice que falló. En el modo no atómico, cada elemento recibe su propio resultado en el mismo índice que tenía en la petición.

## Ejemplo

Un servicio de inventario expone un ajuste por lotes no atómico con un modo atómico opcional. Cada elemento reutiliza la validación y la lógica de dominio del endpoint de un solo elemento.

```typescript
interface StockAdjustment {
  sku: string;
  delta: number; // positive to receive stock, negative to pick
  reason: "cycle-count" | "damage" | "receipt";
}

interface Problem {
  type: string;
  title: string;
  status: number;
  detail?: string;
}

type ItemResult =
  | { ok: true; sku: string; onHand: number }
  | { ok: false; sku: string; problem: Problem };

interface BatchAdjustRequest {
  requestId: string; // idempotency key for the whole batch
  atomic?: boolean;
  items: StockAdjustment[];
}

interface BatchAdjustResponse {
  results: ItemResult[];
}

const MAX_BATCH = 100;

class DomainError extends Error {
  constructor(public readonly problem: Problem) {
    super(problem.title);
  }
}

class BatchRejected extends Error {
  constructor(public readonly problem: Problem & { failedIndex?: number }) {
    super(problem.title);
  }
}

interface StockRepository {
  transaction<T>(work: (tx: StockRepository) => Promise<T>): Promise<T>;
  adjust(sku: string, delta: number): Promise<number>; // returns new on-hand
  exists(sku: string): Promise<boolean>;
}

interface ResultStore {
  get(requestId: string): Promise<BatchAdjustResponse | undefined>;
  put(requestId: string, response: BatchAdjustResponse): Promise<void>;
}

export class StockBatchService {
  constructor(
    private readonly repo: StockRepository,
    private readonly results: ResultStore,
  ) {}

  async batchAdjust(request: BatchAdjustRequest): Promise<BatchAdjustResponse> {
    this.validateEnvelope(request);

    const previous = await this.results.get(request.requestId);
    if (previous) return previous; // safe replay after a client timeout

    const response = request.atomic
      ? await this.runAtomic(request.items)
      : await this.runIndependent(request.items);

    await this.results.put(request.requestId, response);
    return response;
  }

  private validateEnvelope({ items }: BatchAdjustRequest): void {
    if (items.length === 0 || items.length > MAX_BATCH) {
      throw new BatchRejected({
        type: "https://api.example.com/problems/batch-size",
        title: "Batch size out of range",
        status: 400,
        detail: `Send between 1 and ${MAX_BATCH} items; got ${items.length}.`,
      });
    }
    const seen = new Set<string>();
    items.forEach((item, index) => {
      if (seen.has(item.sku)) {
        throw new BatchRejected({
          type: "https://api.example.com/problems/duplicate-item",
          title: "Duplicate SKU in batch",
          status: 400,
          detail: `SKU ${item.sku} appears more than once.`,
          failedIndex: index,
        });
      }
      seen.add(item.sku);
    });
  }

  private async applyOne(repo: StockRepository, item: StockAdjustment): Promise<ItemResult> {
    if (!Number.isInteger(item.delta) || item.delta === 0) {
      throw new DomainError({
        type: "https://api.example.com/problems/invalid-delta",
        title: "Delta must be a non-zero integer",
        status: 400,
      });
    }
    if (!(await repo.exists(item.sku))) {
      throw new DomainError({
        type: "https://api.example.com/problems/unknown-sku",
        title: "Unknown SKU",
        status: 404,
        detail: item.sku,
      });
    }
    const onHand = await repo.adjust(item.sku, item.delta);
    return { ok: true, sku: item.sku, onHand };
  }

  private async runIndependent(items: StockAdjustment[]): Promise<BatchAdjustResponse> {
    const results: ItemResult[] = [];
    for (const item of items) {
      try {
        results.push(await this.repo.transaction((tx) => this.applyOne(tx, item)));
      } catch (error) {
        if (!(error instanceof DomainError)) throw error; // infrastructure failure: fail the call
        results.push({ ok: false, sku: item.sku, problem: error.problem });
      }
    }
    return { results };
  }

  private async runAtomic(items: StockAdjustment[]): Promise<BatchAdjustResponse> {
    return this.repo.transaction(async (tx) => {
      const results: ItemResult[] = [];
      for (const [index, item] of items.entries()) {
        try {
          results.push(await this.applyOne(tx, item));
        } catch (error) {
          if (error instanceof DomainError) {
            throw new BatchRejected({ ...error.problem, failedIndex: index });
          }
          throw error;
        }
      }
      return { results };
    });
  }
}
```

En el cliente, la aplicación divide un recuento cíclico en partes no más grandes que el límite del servidor, conserva los fallos por elemento para que la persona usuaria las revise y reutiliza el mismo `requestId` si tiene que reenviar una parte.

```typescript
async function syncCycleCount(adjustments: StockAdjustment[], countId: string): Promise<ItemResult[]> {
  const failures: ItemResult[] = [];
  for (let start = 0; start < adjustments.length; start += MAX_BATCH) {
    const chunk = adjustments.slice(start, start + MAX_BATCH);
    const body: BatchAdjustRequest = { requestId: `${countId}:${start}`, items: chunk };

    const response = await fetch("https://inventory.example.com/v1/stock-levels:batchAdjust", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error(`Batch starting at ${start} rejected: ${response.status}`);

    const { results } = (await response.json()) as BatchAdjustResponse;
    failures.push(...results.filter((r) => !r.ok));
  }
  return failures; // show these to the warehouse supervisor
}
```

Tres detalles importan. Los errores del sobre (demasiados elementos, SKUs duplicados) rechazan toda la llamada, porque significan que el cliente construyó mal el lote. Los errores de dominio en un elemento se convierten en una entrada en `results` en el modo no atómico y abortan la transacción en el modo atómico. Los errores de infraestructura, como una conexión perdida con la base de datos, hacen fallar toda la llamada en ambos modos, porque el servidor no puede responder por ningún resultado; el resultado guardado bajo `requestId` permite entonces que el cliente reintente sin aplicar dos veces (consulta [Clave de idempotencia](../clave-de-idempotencia/)).

## Cuándo usarlo

- Los clientes actúan de forma rutinaria sobre muchos recursos del mismo tipo a la vez: importaciones masivas, trabajos de sincronización, acciones de selección múltiple en una interfaz.
- La latencia de ida y vuelta o el coste fijo por petición domina el coste de cada operación.
- Lo que hace lentos a los clientes es el límite de tasa de peticiones por cliente, no el volumen de datos.
- Necesitas que varios cambios se confirmen juntos, y los recursos viven en un solo almacén de datos que puede ejecutar una sola transacción.
- Los clientes móviles o con alta latencia sufren con muchas llamadas pequeñas.

## Cuándo no usarlo

- Las operaciones son raras o siempre sobre un solo recurso. Un endpoint por lotes es superficie extra que asegurar, documentar y probar.
- El trabajo por elemento es lento o el lote puede ser enorme. Usa una [Operación de larga duración](../operación-de-larga-duración/) o una importación basada en archivos en lugar de mantener abierta una petición HTTP durante minutos.
- Necesitas atomicidad entre servicios. Un endpoint por lotes no puede hacer atómicas las escrituras en tres servicios distintos; eso pide una [Saga](../saga/) o un rediseño.
- La multiplexación de HTTP/2 o HTTP/3 ya hace baratas para tus clientes muchas peticiones pequeñas, y al agrupar las lecturas perderías la caché HTTP de las respuestas `GET` individuales.
- El «lote» mezcla operaciones no relacionadas sobre distintos backends. Eso es [Agregación en la pasarela](../agregación-en-la-pasarela/), no un método por lotes del dominio.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Muchos menos viajes de ida y vuelta y menos coste fijo por petición | Contratos de petición y respuesta más grandes y complejos |
| Atomicidad opcional sobre muchos elementos en un solo almacén | La semántica del éxito parcial es fácil de hacer mal en ambos lados |
| Los resultados explícitos por elemento hacen recuperables los trabajos de sincronización | Un elemento lento puede retrasar toda la respuesta |
| El servidor puede optimizar el trabajo masivo (una transacción, una consulta) | Se salta la caché HTTP y el significado de un solo código de estado |
| Alivia la presión sobre los límites de tasa por número de peticiones | La limitación de tasa y la autorización deben contar elementos, no llamadas |

La tensión central está entre la eficiencia y la claridad. Una interfaz de un recurso por llamada es fácil de razonar: una petición, un código de estado, una entrada en la caché. Un método por lotes hace rápidos a los clientes y eficientes a los servidores, pero pliega muchos resultados en una sola respuesta y obliga a ambos lados a gestionar el fallo parcial. Mantén los lotes homogéneos, acotados y explícitos sobre su atomicidad, reutiliza la lógica de un solo elemento, y la claridad sobrevive en su mayor parte.

## Notas de implementación

- **Conserva el orden.** Devuelve los resultados en el orden de la petición, con la misma longitud, para que los clientes puedan emparejar peticiones y resultados sin adivinar.
- **Valida el sobre antes de hacer cualquier trabajo.** Los límites de tamaño, las claves duplicadas y la autorización de cada recurso referenciado deben comprobarse por adelantado.
- **Cuenta elementos para las cuotas.** Si una llamada puede hacer 100 escrituras, una política de [Limitación de tasa](../limitación-de-tasa/) que cuenta llamadas es 100 veces demasiado generosa.
- **Haz seguros los reintentos.** Acepta una clave de idempotencia para el lote, o haz idempotente cada elemento (fija valores absolutos en lugar de deltas, o lleva claves por elemento).
- **No inventes un segundo camino de código.** El endpoint por lotes debe llamar a la misma lógica de dominio que el endpoint de un solo elemento. La divergencia entre los dos es una fuente clásica de bugs.
- **Para las lecturas por lotes, decide qué significa un elemento que falta.** La AIP-231 hace fallar todo el `BatchGet` cuando falta cualquier recurso, lo que mantiene simple la forma de la respuesta; devolver «no encontrado» por elemento es la alternativa.
- **Prueba los bordes.** Lote vacío, lote de tamaño máximo, máximo más uno, duplicados, un elemento que falla en cada posición y una caída a la mitad.
- **Distínguela del agrupamiento del lado del cliente.** El patrón [Lote de solicitudes](../lote-de-solicitudes/) de la literatura de sistemas distribuidos describe una biblioteca cliente que combina muchas peticiones independientes en un solo mensaje de red hacia un nodo servidor para ganar rendimiento. Es una técnica de implementación dentro de un protocolo; la solicitud por lotes es un método en el contrato de una API pública.

## Usos conocidos

- Las APIs de Google Cloud siguen la AIP-231 y de la AIP-233 a la AIP-235 para los métodos `BatchGet`, `BatchCreate`, `BatchUpdate` y `BatchDelete`.
- Microsoft Graph admite el agrupamiento JSON: hasta 20 peticiones arbitrarias en una sola llamada `POST /$batch`, con un orden opcional mediante `dependsOn`.
- Las APIs de Google Workspace como Gmail aceptan peticiones por lotes multiparte que envuelven muchas llamadas a la API.
- OData define peticiones `$batch` con conjuntos de cambios que se aplican de forma atómica.
- La API `_bulk` de Elasticsearch indexa, actualiza y borra muchos documentos en una sola petición e informa de resultados por elemento.

## Patrones relacionados

- [E/S conversadora](../e-s-conversadora/): el antipatrón que un método por lotes elimina en la frontera de la API.
- [Lote de solicitudes](../lote-de-solicitudes/): la combinación de peticiones en la red del lado del cliente; una técnica de implementación más que un método de la API.
- [Agregación en la pasarela](../agregación-en-la-pasarela/): una llamada que se reparte entre varios servicios distintos; un lote llega a un solo servicio con muchos elementos.
- [Clave de idempotencia](../clave-de-idempotencia/): hace seguro reintentar un lote después de un timeout.
- [Operación de larga duración](../operación-de-larga-duración/): la forma correcta cuando un lote tarda demasiado para una sola petición HTTP.
- [Detalles del problema](../detalles-del-problema/): un formato estándar para cada error por elemento.
- [Limitación de tasa](../limitación-de-tasa/): debe contar elementos, no solo llamadas, una vez que existen los lotes.

## Referencias y lecturas adicionales

- Google, «AIP-231: Batch methods: Get», API Improvement Proposals. <https://google.aip.dev/231>
- Google, «AIP-233: Batch methods: Create», API Improvement Proposals. <https://google.aip.dev/233>
- JJ Geewax, *API Design Patterns*, Manning, 2021. Cubre las operaciones por lotes junto con los demás métodos estándar y personalizados. <https://www.manning.com/books/api-design-patterns>
- Olaf Zimmermann, Mirko Stocker, Daniel Lübke, Uwe Zdun y Cesare Pautasso, *Patterns for API Design: Simplifying Integration with Loosely Coupled Message Exchanges*, Addison-Wesley, 2022. Describe el patrón Request Bundle. <https://www.informit.com/store/patterns-for-api-design-simplifying-integration-with-9780137670109>
- Microsoft, «Combine multiple HTTP requests using JSON batching», documentación de Microsoft Graph. <https://learn.microsoft.com/en-us/graph/json-batching>
- Google, «Batching requests», guías de la API de Gmail. <https://developers.google.com/workspace/gmail/api/guides/batch>
- Microsoft, «Chatty I/O antipattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/chatty-io/>
- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023. Describe Request Batch, la contraparte del lado del cliente.
- Wikipedia, «Batch processing». <https://en.wikipedia.org/wiki/Batch_processing>
