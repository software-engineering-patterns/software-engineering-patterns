---
title: Operación de larga duración
slug: operación-de-larga-duración
category: api-design
kind: pattern
summary: Cuando una petición inicia un trabajo que tarda más de lo razonable para una llamada HTTP, devuelve de inmediato un recurso de operación y deja que el cliente lo consulte, lo espere o lo cancele hasta que informe de un resultado o un error.
aliases:
  - Recurso de operación
  - Recurso de trabajo asíncrono
  - Long-Running Operation
  - LRO
  - Operation resource
  - Async job resource
tags:
  - api
  - asynchronous
  - http
  - polling
related:
  - solicitud-respuesta-asíncrona
  - webhook
  - diseño-orientado-a-recursos
  - clave-de-idempotencia
  - retroceso-exponencial-con-fluctuación
  - futuro-y-promesa
  - hateoas
  - tiempo-de-espera
---
# Operación de larga duración

## Resumen

Una operación de larga duración (LRO, por sus siglas en inglés) convierte el trabajo lento en un recurso. El método que inicia el trabajo devuelve de inmediato con un objeto de operación que tiene un nombre, un indicador `done`, metadatos de progreso y, al final, un resultado o un error. Los clientes consultan la operación, la esperan, la listan o la cancelan, usando los mismos métodos estándar que usan para cualquier otro recurso.

## También conocido como

LRO; recurso de operación (operation resource); recurso de trabajo asíncrono (async job resource). Las guías de Azure de Microsoft describen la misma idea como un monitor de estado o un recurso de estado de operación, y la mensajería a nivel de infraestructura que está detrás aparece en este catálogo como [Solicitud-respuesta asíncrona](../solicitud-respuesta-asíncrona/).

## Intención

Darles a los clientes un asidero uniforme y duradero sobre el trabajo que dura más que una sola petición HTTP, para que puedan seguir el progreso, recuperar el resultado y cancelar, sin mantener una conexión abierta ni inventar un endpoint de estado por cada funcionalidad.

## Problema

Un producto de inteligencia de negocios permite que sus clientes exporten un año de datos de ventas como un archivo Parquet. La exportación de un tenant pequeño tarda cuatro segundos. La de un tenant grande tarda once minutos. La primera versión atendía `POST /v1/exports` de forma síncrona: la petición mantenía una conexión hasta que el archivo estaba listo, y después devolvía la URL de descarga.

Los tenants grandes nunca podían obtener sus exportaciones. El balanceador de carga cierra las conexiones inactivas después de 60 segundos, el cliente móvil se rinde después de 30, y los proxies corporativos tienen sus propios límites. Cuando se caía una conexión, el servidor seguía trabajando en una exportación que nadie iba a recibir, y el cliente reintentaba, iniciando una segunda exportación de once minutos. Los despliegues mataban las peticiones en curso, así que cada entrega descartaba exportaciones en silencio. Soporte no podía decirle a un cliente si su exportación estaba en ejecución, había fallado o había terminado, porque el trabajo no tenía identidad fuera de la petición que lo inició.

Después el equipo añadió una funcionalidad de «aprovisionar una base de datos dedicada», después «importar contactos en bloque», después «reconstruir el índice de búsqueda». Cada una tuvo su propio endpoint de estado inventado con sus propios nombres de campo: `state`, `status`, `phase`, `isComplete`. Los equipos cliente escribieron cuatro bucles de consulta distintos.

## Contexto y fuerzas

- **Las peticiones HTTP deben ser cortas.** Los balanceadores de carga, los proxies y los clientes imponen todos timeouts, y las peticiones largas acaparan conexiones e hilos.
- **Algún trabajo es lento por naturaleza.** Las exportaciones, el aprovisionamiento, la transcodificación de medios y el entrenamiento de aprendizaje automático tardan minutos u horas.
- **Los clientes necesitan una respuesta tarde o temprano.** «Aceptado» no basta; necesitan el resultado o un error preciso.
- **El trabajo debe sobrevivir a los fallos.** Los despliegues, las caídas y las conexiones perdidas no deberían perder ni duplicar trabajo.
- **Las personas usuarias quieren progreso y control.** Una barra de progreso y un botón de cancelar son lo mínimo indispensable para las operaciones lentas.
- **La consistencia en toda la API importa.** Una sola forma de operación y un solo bucle de consulta para cada método lento es mucho más barato para los clientes que uno por funcionalidad.

## Solución

Divide el trabajo en dos fases. El método que inicia valida la petición, registra el trabajo de forma duradera, se lo pasa a un trabajador en segundo plano y devuelve de inmediato un recurso de operación. La operación es entonces un recurso de primera clase con métodos estándar, y el trabajador la actualiza hasta que termina.

El recurso de operación (según la AIP-151 de Google) tiene estos campos:

- `name`: un nombre de recurso único como `operations/exp-5f2a`, que se usa para obtenerla, esperarla o cancelarla.
- `done`: `false` mientras el trabajo se ejecuta, `true` una vez que terminó, con éxito o no.
- `metadata`: información de progreso específica del método, como el porcentaje completado, las filas procesadas o la fase actual.
- `response` o `error`: exactamente uno de los dos está presente cuando `done` es `true`. La respuesta tiene el mismo tipo que el método habría devuelto de forma síncrona.

Los participantes son:

- **Método que inicia**: valida la entrada, persiste el trabajo, lo encola y devuelve la operación. Debe aceptar una [Clave de idempotencia](../clave-de-idempotencia/) o un ID elegido por el cliente para que los reintentos no inicien trabajo duplicado.
- **Almacén de operaciones**: almacenamiento duradero del estado de las operaciones, separado del proceso del trabajador.
- **Trabajador**: hace el trabajo, actualiza los metadatos y escribe la respuesta o el error final. Los trabajadores por lo general consumen de una cola.
- **Servicio de operaciones**: expone Get, List, Cancel, Delete y, de forma opcional, Wait sobre las operaciones.
- **Cliente que consulta**: consulta con intervalos crecientes, respeta `Retry-After`, respeta una fecha límite y desenvuelve la respuesta final.

La API resultante es el equivalente remoto de un [Futuro y promesa](../futuro-y-promesa/): la operación es un asidero a un valor que todavía no existe.

## Estructura

```mermaid
sequenceDiagram
    participant C as Client
    participant A as API
    participant S as Operation store
    participant Q as Work queue
    participant W as Worker
    C->>A: POST /v1/tenants/t1/exports (Idempotency-Key)
    A->>S: create operation (done=false)
    A->>Q: enqueue job
    A-->>C: 200 Operation {name, done: false}
    Q->>W: deliver job
    loop while running
        W->>S: update metadata (progress)
        C->>A: GET /v1/operations/{name}
        A-->>C: {done: false, metadata} + Retry-After
    end
    W->>S: done=true, response={downloadUri}
    C->>A: GET /v1/operations/{name}
    A-->>C: {done: true, response}
```

El cliente nunca espera directamente al trabajo lento; espera mediante lecturas baratas de la operación. El trabajador y la API comparten solo el almacén de operaciones y la cola, así que la API se puede volver a desplegar con libertad mientras el trabajo continúa, y la cola puede volver a entregar el trabajo de un trabajador que se cayó. Un encabezado `Retry-After` permite que el servidor les diga a los clientes con qué frecuencia consultar, y el servidor puede aumentarlo bajo carga.

## Ejemplo

El lado del servidor define un tipo de operación genérico, inicia una exportación y deja que un trabajador la actualice.

```typescript
interface Status {
  code: number; // gRPC-style canonical code, for example 13 = INTERNAL
  message: string;
}

export interface Operation<TResponse, TMetadata> {
  name: string;
  done: boolean;
  metadata: TMetadata;
  response?: TResponse;
  error?: Status;
  createTime: string;
  updateTime: string;
}

interface ExportMetadata {
  state: "QUEUED" | "EXPORTING" | "UPLOADING" | "CANCELING";
  rowsExported: number;
  estimatedRows: number;
  cancelRequested: boolean;
}

interface ExportResponse {
  downloadUri: string;
  expireTime: string;
  sizeBytes: number;
}

type ExportOperation = Operation<ExportResponse, ExportMetadata>;

interface OperationStore {
  findByRequestId(requestId: string): Promise<ExportOperation | undefined>;
  insert(op: ExportOperation, requestId: string): Promise<void>;
  get(name: string): Promise<ExportOperation | undefined>;
  update(name: string, change: (op: ExportOperation) => ExportOperation): Promise<ExportOperation>;
}

interface JobQueue {
  enqueue(job: { operation: string; tenant: string; year: number }): Promise<void>;
}

export async function startExport(
  store: OperationStore,
  queue: JobQueue,
  tenant: string,
  year: number,
  requestId: string,
): Promise<ExportOperation> {
  // A retried start returns the original operation instead of starting new work.
  const existing = await store.findByRequestId(requestId);
  if (existing) return existing;

  const now = new Date().toISOString();
  const op: ExportOperation = {
    name: `operations/exp-${crypto.randomUUID()}`,
    done: false,
    metadata: { state: "QUEUED", rowsExported: 0, estimatedRows: 0, cancelRequested: false },
    createTime: now,
    updateTime: now,
  };
  await store.insert(op, requestId);
  await queue.enqueue({ operation: op.name, tenant, year });
  return op;
}

export async function cancelOperation(store: OperationStore, name: string): Promise<ExportOperation> {
  // Cancellation is a request; the worker notices it at its next checkpoint.
  return store.update(name, (op) =>
    op.done ? op : { ...op, metadata: { ...op.metadata, state: "CANCELING", cancelRequested: true }, updateTime: new Date().toISOString() },
  );
}

// Worker: runs in a separate process that consumes the job queue.
interface ExportSource {
  countRows(tenant: string, year: number): Promise<number>;
  streamBatches(tenant: string, year: number, batchSize: number): AsyncIterable<unknown[]>;
}

interface FileSink {
  write(batch: unknown[]): Promise<void>;
  finish(): Promise<{ uri: string; sizeBytes: number; expireTime: string }>;
  abort(): Promise<void>;
}

export async function runExport(
  store: OperationStore,
  source: ExportSource,
  sink: FileSink,
  job: { operation: string; tenant: string; year: number },
): Promise<void> {
  const stamp = () => new Date().toISOString();
  try {
    const estimatedRows = await source.countRows(job.tenant, job.year);
    let rowsExported = 0;

    for await (const batch of source.streamBatches(job.tenant, job.year, 10_000)) {
      await sink.write(batch);
      rowsExported += batch.length;
      const op = await store.update(job.operation, (o) => ({
        ...o,
        metadata: { ...o.metadata, state: o.metadata.cancelRequested ? "CANCELING" : "EXPORTING", rowsExported, estimatedRows },
        updateTime: stamp(),
      }));
      if (op.metadata.cancelRequested) {
        await sink.abort();
        await store.update(job.operation, (o) => ({ ...o, done: true, error: { code: 1, message: "Canceled by user" }, updateTime: stamp() }));
        return;
      }
    }

    await store.update(job.operation, (o) => ({ ...o, metadata: { ...o.metadata, state: "UPLOADING" }, updateTime: stamp() }));
    const file = await sink.finish();
    await store.update(job.operation, (o) => ({
      ...o,
      done: true,
      response: { downloadUri: file.uri, expireTime: file.expireTime, sizeBytes: file.sizeBytes },
      updateTime: stamp(),
    }));
  } catch (error) {
    await sink.abort();
    await store.update(job.operation, (o) => ({
      ...o,
      done: true,
      error: { code: 13, message: error instanceof Error ? error.message : "Export failed" },
      updateTime: stamp(),
    }));
  }
}
```

La función auxiliar del cliente consulta con un intervalo creciente, respeta el `Retry-After` del servidor, se rinde al llegar a una fecha límite y convierte el estado final en un valor o en una excepción:

```typescript
export class OperationFailedError extends Error {
  constructor(public readonly operation: string, public readonly status: Status) {
    super(`${operation} failed: ${status.message}`);
    this.name = "OperationFailedError";
  }
}

interface WaitOptions<TMetadata> {
  signal?: AbortSignal;
  initialDelayMs?: number;
  maxDelayMs?: number;
  onProgress?: (metadata: TMetadata) => void;
}

export async function waitForOperation<TResponse, TMetadata>(
  baseUrl: string,
  operation: Operation<TResponse, TMetadata>,
  options: WaitOptions<TMetadata> = {},
): Promise<TResponse> {
  const { signal, initialDelayMs = 1_000, maxDelayMs = 30_000, onProgress } = options;
  let current = operation;
  let delay = initialDelayMs;

  while (!current.done) {
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(resolve, delay);
      signal?.addEventListener("abort", () => { clearTimeout(timer); reject(signal.reason); }, { once: true });
    });

    const response = await fetch(`${baseUrl}/v1/${current.name}`, { signal });
    if (!response.ok) throw new Error(`Polling ${current.name} failed: ${response.status}`);
    current = (await response.json()) as Operation<TResponse, TMetadata>;
    onProgress?.(current.metadata);

    const retryAfterSeconds = Number(response.headers.get("retry-after"));
    delay = retryAfterSeconds > 0 ? retryAfterSeconds * 1_000 : Math.min(delay * 1.5, maxDelayMs);
  }

  if (current.error) throw new OperationFailedError(current.name, current.error);
  if (!current.response) throw new Error(`${current.name} finished without a response`);
  return current.response;
}

// Usage: start an export, show progress, stop waiting after 20 minutes.
const api = "https://bi.example.com";
const started = await fetch(`${api}/v1/tenants/acme/exports`, {
  method: "POST",
  headers: { "content-type": "application/json", "idempotency-key": "export-acme-2025-req-42" },
  body: JSON.stringify({ year: 2025, format: "PARQUET" }),
});
const op = (await started.json()) as ExportOperation;

try {
  const result = await waitForOperation<ExportResponse, ExportMetadata>(api, op, {
    signal: AbortSignal.timeout(20 * 60 * 1000),
    onProgress: (m) => console.log(`${m.state}: ${m.rowsExported} of ${m.estimatedRows} rows`),
  });
  console.log(`Download: ${result.downloadUri} (${result.sizeBytes} bytes)`);
} catch (error) {
  if (error instanceof DOMException && error.name === "TimeoutError") {
    console.log(`Still running; check ${op.name} later.`); // the work continues on the server
  } else {
    throw error;
  }
}
```

Fíjate en que la fecha límite del cliente solo hace que el cliente deje de esperar. La operación sigue ejecutándose, y su nombre es todo lo que cualquiera necesita para retomarla después, desde otro proceso u otro día.

## Cuándo usarlo

- El trabajo de un método tarda con regularidad más de unos cuantos segundos, o su duración varía mucho según el tamaño de la entrada.
- El trabajo debe sobrevivir a los despliegues, a las caídas y a las conexiones de cliente perdidas.
- Las personas usuarias necesitan un informe de progreso o la posibilidad de cancelar.
- Muchos métodos de una API son lentos, y quieres una sola forma consistente y una sola función auxiliar de cliente para todos ellos.
- El resultado debe poder recuperarse después desde un proceso distinto al que inició el trabajo.

## Cuándo no usarlo

- El trabajo termina de forma fiable en mucho menos de uno o dos segundos. Una respuesta síncrona es más simple para todos.
- Al cliente hay que avisarle cuando se completa sin que consulte, y puede recibir llamadas HTTP entrantes; un [Webhook](../webhook/) al completarse es más eficiente, aunque muchas APIs ofrecen ambos.
- La «operación» en realidad es un objeto de dominio de larga vida con su propio ciclo de vida, como una suscripción o una ejecución de entrenamiento que las personas usuarias gestionan directamente. Modélala como un recurso normal con un campo `state`.
- El cliente es un navegador que necesita un flujo continuo de resultados conforme se producen. Las respuestas por flujo o los server-sent events encajan mejor.
- Trabajo de disparar y olvidar cuyo resultado nadie necesita, como precalentar una caché. Encólalo y devuelve `202 Accepted` sin una operación.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Sin conexiones abiertas por mucho tiempo; funciona a través de cualquier proxy o balanceador de carga | Los clientes deben consultar, lo que añade latencia y peticiones |
| El trabajo sobrevive a los despliegues y a las desconexiones de los clientes | Requiere almacenamiento duradero de operaciones, una cola y trabajadores |
| Progreso, resultado y cancelación uniformes en todos los métodos lentos | Los registros de operaciones se acumulan y necesitan políticas de retención |
| Los reintentos son seguros cuando los inicios son idempotentes | Los intervalos de consulta intercambian capacidad de respuesta por carga |
| Los nombres de las operaciones permiten recuperarlas después desde cualquier sitio | La cancelación es cooperativa y puede llegar demasiado tarde para importar |

La tensión central está entre la capacidad de respuesta y el coste. Los intervalos de consulta cortos les dicen rápido a los clientes cuando termina el trabajo, pero multiplican la carga de lecturas; los intervalos largos son baratos pero hacen que una exportación de cuatro segundos se sienta como una de treinta. Empieza consultando rápido y ve espaciando las consultas (como hace el ejemplo), deja que el servidor guíe a los clientes con `Retry-After`, y ofrece un método Wait del lado del servidor o un [Webhook](../webhook/) al completarse para los clientes que quieren menos latencia sin martillar la API. Para los métodos que por lo general son rápidos y solo a veces lentos, considera devolver el resultado final directamente cuando el trabajo termina dentro de una ventana corta y una operación en otro caso; el `Prefer: respond-async` del RFC 7240 permite que los clientes expresen qué comportamiento quieren.

## Notas de implementación

- **Haz idempotentes los inicios.** Acepta una clave de idempotencia o un ID de operación elegido por el cliente; un cliente al que se le acaba el tiempo en la llamada de inicio la va a reintentar.
- **Mantén el tipo de respuesta idéntico al síncrono.** Si un método pudo haber devuelto un `ExportResponse` directamente, el `response` de la operación debe ser exactamente ese tipo.
- **Tipa los metadatos.** Documenta de qué campos de progreso informa cada método. Un «porcentaje completado» genérico a menudo es menos útil que un progreso del dominio, como las filas exportadas.
- **Trata la cancelación como un mejor esfuerzo.** La llamada de cancelación registra una solicitud; el trabajador la comprueba en puntos seguros. Informa de una operación cancelada como terminada con un error de cancelación, para que los clientes puedan distinguirla de un éxito.
- **Fija la retención.** Conserva las operaciones terminadas durante un periodo documentado (días, no para siempre) y después devuelve `404`. Las URLs de descarga que caducan pertenecen a la respuesta, como hace `expireTime` en el ejemplo.
- **Usa latidos para el trabajo atascado.** Si un trabajador muere sin terminar, nada marca la operación como terminada. Registra una hora de latido y ten un barrido que haga fallar o vuelva a encolar las operaciones cuyo latido esté obsoleto.
- **Expón List con filtros.** «Muéstrame mis exportaciones en curso» es una necesidad común de soporte y de la interfaz; lista las operaciones con un filtro sobre `done` y pagínalas.
- **Enlaza desde el resultado.** Un enlace [HATEOAS](../hateoas/) desde la respuesta de inicio hacia la operación, o un encabezado HTTP `Operation-Location` al estilo de Azure, les ahorra a los clientes construir la URL.
- **Prueba con un reloj falso y un almacén en memoria.** Mueve al trabajador paso a paso y verifica la secuencia de estados de la operación que observaría el cliente.

## Usos conocidos

- Las APIs de Google Cloud devuelven `google.longrunning.Operation` desde los métodos lentos y exponen `GetOperation`, `ListOperations`, `CancelOperation`, `DeleteOperation` y `WaitOperation`, como lo especifica la AIP-151.
- Azure Resource Manager devuelve `202 Accepted` o `201 Created` con encabezados `Azure-AsyncOperation` o `Location` que apuntan a un recurso de estado que los clientes consultan.
- Los servicios de AWS exponen recursos de tareas y trabajos para el trabajo lento, por ejemplo los trabajos de transcripción de Amazon Transcribe y los eventos de stack de AWS CloudFormation, que se consultan por ID.
- La API de Kubernetes toma otro camino: los clientes crean un recurso de estado deseado y observan cómo converge su `status`, que es la alternativa del recurso normal descrita arriba.

## Patrones relacionados

- [Solicitud-respuesta asíncrona](../solicitud-respuesta-asíncrona/): el mecanismo HTTP general (aceptar y después consultar un endpoint de estado) que este patrón estandariza en un recurso de operación tipado con métodos estándar.
- [Webhook](../webhook/): empuja la terminación al cliente en lugar de hacerlo consultar; a menudo se ofrece junto con las operaciones.
- [Diseño orientado a recursos](../diseño-orientado-a-recursos/): las operaciones son recursos con los métodos estándar Get, List y Delete más un método personalizado Cancel.
- [Clave de idempotencia](../clave-de-idempotencia/): hace seguro reintentar la llamada de inicio.
- [Retroceso exponencial con fluctuación](../retroceso-exponencial-con-fluctuación/): el calendario de consultas de muchos clientes a la vez debe dispersarse, no sincronizarse.
- [Futuro y promesa](../futuro-y-promesa/): el análogo dentro del proceso, un asidero a un resultado que todavía no está disponible.
- [Tiempo de espera](../tiempo-de-espera/): la fecha límite de espera del cliente es independiente de la vida propia de la operación.
- [HATEOAS](../hateoas/): los enlaces pueden dirigir a los clientes a la operación y, una vez terminada, a su resultado.

## Referencias y lecturas adicionales

- Google, «AIP-151: Long-running operations», API Improvement Proposals. <https://google.aip.dev/151>
- Microsoft, «Asynchronous Request-Reply pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/async-request-reply>
- Microsoft, «Microsoft REST API Guidelines», incluida la guía de Azure sobre operaciones de larga duración. <https://github.com/microsoft/api-guidelines>
- JJ Geewax, *API Design Patterns*, Manning, 2021. Tiene un capítulo sobre operaciones de larga duración. <https://www.manning.com/books/api-design-patterns>
- R. Fielding, M. Nottingham y J. Reschke (editores), «HTTP Semantics», RFC 9110, IETF, 2022. Define `202 Accepted` y `Retry-After`. <https://www.rfc-editor.org/rfc/rfc9110>
- James M. Snell, «Prefer Header for HTTP», RFC 7240, IETF, 2014. Define `respond-async`. <https://www.rfc-editor.org/rfc/rfc7240>
- Microsoft, «Web API design best practices», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/best-practices/api-design>
- Wikipedia, «Polling (computer science)». <https://en.wikipedia.org/wiki/Polling_(computer_science)>
