---
title: Solicitud-respuesta asíncrona
slug: solicitud-respuesta-asíncrona
category: cloud
kind: pattern
summary: Acepta de inmediato una solicitud de larga duración con una ubicación de estatus, haz el trabajo en segundo plano y deja que el cliente sondee esa ubicación hasta que el resultado esté listo.
aliases:
  - Solicitud-respuesta asíncrona
  - Sondeo HTTP con 202 Accepted
  - Asynchronous Request-Reply
  - Async Request-Reply
  - HTTP polling with 202 Accepted
tags:
  - http
  - asynchronous-messaging
  - api
  - long-running-work
related:
  - operación-de-larga-duración
  - webhook
  - nivelación-de-carga-basada-en-colas
  - solicitud-respuesta
  - consumidor-por-sondeo
  - clave-de-idempotencia
  - consumidores-en-competencia
  - bandeja-de-salida-transaccional
---
# Solicitud-respuesta asíncrona

## Resumen

Cuando una solicitud tarda más de lo que una conexión HTTP debería mantenerse abierta, el servidor responde de inmediato con `202 Accepted` y una URL donde el cliente puede revisar el progreso. El trabajo ocurre en segundo plano, normalmente detrás de una cola. El cliente sondea la URL de estatus, esperando entre revisiones tanto como sugiera el servidor, hasta que el estatus dice que el resultado está listo y apunta a donde vive.

## También conocido como

Async Request-Reply, sondeo HTTP con 202 Accepted (HTTP polling with 202 Accepted). Las guías de estilo de APIs describen el contrato de cara al cliente como una [Operación de larga duración](../operación-de-larga-duración/).

## Intención

Desacoplar el tiempo que un backend necesita para procesar una solicitud del tiempo que un cliente puede darse el lujo de esperar en una conexión, mientras sigue dándole al cliente una forma clara y sondeable de saber cuándo terminó el trabajo y dónde encontrar el resultado.

## Problema

Tu plataforma de contabilidad permite que los clientes descarguen un estado de cuenta de fin de año en PDF. Para una cuenta pequeña, el estado de cuenta tarda dos segundos en construirse. Para un cliente mayorista con 400,000 transacciones tarda cuatro minutos: consultar el libro contable, conciliar, generar y subir.

La primera implementación lo hace todo dentro del manejador del `POST`. Las cuentas pequeñas están bien. Las grandes chocan con el tiempo de espera por inactividad de 60 segundos del balanceador de carga, y el cliente ve un `504 Gateway Timeout` mientras el servidor sigue generando un PDF que nadie recibirá. El cliente vuelve a hacer clic, iniciando un segundo trabajo de cuatro minutos. El último día del año fiscal, cientos de clientes hacen esto a la vez, la capa web se queda sin espacios de workers, y las cargas de páginas ordinarias también empiezan a fallar.

A la capa web se le está pidiendo mantener abierta una conexión para un trabajo cuya duración no controla. Subir cada tiempo de espera a diez minutos mueve el problema sin arreglarlo: los proxies, las redes móviles y los navegadores tienen sus propios límites, y las conexiones retenidas por mucho tiempo siguen ocupando recursos del servidor.

## Contexto y fuerzas

- **Algún trabajo es lento por naturaleza.** La generación de reportes, el procesamiento de medios, las importaciones masivas y el aprovisionamiento pueden tardar minutos u horas.
- **Los intermediarios HTTP tienen tiempos de espera.** Los balanceadores de carga, las pasarelas y las bibliotecas cliente cierran las conexiones inactivas mucho antes de que termine el trabajo lento.
- **Los clientes pueden no ser alcanzables.** Un navegador o un cliente detrás de un firewall no siempre puede recibir una devolución de llamada, así que el servidor no puede simplemente empujar el resultado después.
- **Los recursos deberían liberarse pronto.** Retener una conexión por cada trabajo en vuelo limita la concurrencia en el front end.
- **Los clientes necesitan progreso y un resultado.** "Aceptado" no basta; el cliente debe saber al final si el trabajo tuvo éxito y dónde está el resultado.
- **Sondear cuesta.** Cada revisión de estatus es una solicitud. Sondear con demasiada frecuencia desperdicia capacidad; con muy poca agrega latencia.
- **Los reintentos ocurren.** Los clientes y las redes repiten solicitudes, así que enviar el mismo trabajo dos veces no debe crear dos trabajos.

## Solución

Divide la interacción en tres recursos y dos fases.

1. **Enviar.** El cliente envía la solicitud. La API la valida, registra un trabajo, le pasa el trabajo a un procesador en segundo plano (normalmente mediante una cola) y devuelve `202 Accepted` con un encabezado `Location` que apunta a un extremo de estatus y un encabezado `Retry-After` que sugiere cuánto esperar antes de la primera revisión.
2. **Sondear.** El cliente emite solicitudes `GET` al extremo de estatus. Mientras el trabajo está pendiente, el extremo responde `200 OK` con un cuerpo que describe el estado. Cuando el trabajo termina, responde `303 See Other` con un encabezado `Location` que apunta al resultado. Si el trabajo falló, el estatus reporta la falla en una forma estructurada.

Los participantes son:

- **Cliente**: envía el trabajo, sondea el estatus y obtiene el resultado.
- **Extremo de la API**: valida, registra, encola y responde `202` rápido.
- **Extremo de estatus**: reporta el estado del trabajo desde un almacenamiento durable.
- **Almacén de trabajos**: el registro durable del estado de cada trabajo, que el extremo de estatus lee y el worker actualiza.
- **Cola y worker**: realizan el trabajo lento, luego actualizan el almacén de trabajos.
- **Recurso de resultado**: donde vive la salida terminada, a menudo una URL de almacenamiento con tiempo limitado.

Esto difiere del patrón de mensajería [Solicitud-respuesta](../solicitud-respuesta/), donde un solicitante envía un mensaje en un canal y recibe la respuesta en un canal de respuesta. La solicitud-respuesta asíncrona es para clientes que hablan HTTP y no pueden escuchar respuestas, así que la respuesta se vuelve un recurso que obtienen. Cuando el cliente *sí* puede recibir llamadas, una devolución de llamada de [Webhook](../webhook/) reemplaza el sondeo y normalmente es más eficiente. Muchas APIs ofrecen ambas cosas.

## Estructura

```mermaid
sequenceDiagram
    participant C as Client
    participant A as API endpoint
    participant Q as Queue
    participant W as Worker
    participant S as Status endpoint
    C->>A: POST /accounts/42/statement-exports
    A->>Q: enqueue job 7f3c
    A-->>C: 202 Accepted, Location: /statement-exports/7f3c/status, Retry-After: 5
    Q->>W: deliver job 7f3c
    C->>S: GET /statement-exports/7f3c/status
    S-->>C: 200 OK {state: "running"}, Retry-After: 5
    W->>W: build and upload PDF
    C->>S: GET /statement-exports/7f3c/status
    S-->>C: 303 See Other, Location: result URL
    C->>C: GET result URL, download PDF
```

El front end solo hace trabajo rápido: validación, una inserción en la base de datos y un envío a la cola. El worker puede tardar minutos, escalar por separado y reintentar sin que el cliente lo note. El extremo de estatus es barato, porque solo lee una fila. La redirección 303 le dice al cliente que obtenga un recurso distinto con `GET`, que es la semántica correcta aquí: el cliente está recuperando un resultado, no volviendo a enviar la solicitud original.

## Ejemplo

Los manejadores de la API de abajo usan los tipos web estándar `Request` y `Response`, así que se ejecutan en Node.js 18 o posterior, Deno, Bun o un entorno de ejecución en el edge. El almacenamiento y la cola son interfaces para que puedas respaldarlos con tu base de datos y tu broker.

```typescript
// statement-exports.ts
import { randomUUID } from "node:crypto";

export type ExportState = "queued" | "running" | "succeeded" | "failed";

export interface ExportJob {
  id: string;
  accountId: string;
  year: number;
  state: ExportState;
  idempotencyKey: string;
  resultUrl?: string;
  failureReason?: string;
}

export interface ExportJobStore {
  insert(job: ExportJob): Promise<void>; // unique on (accountId, idempotencyKey)
  get(id: string): Promise<ExportJob | undefined>;
  findByIdempotencyKey(accountId: string, key: string): Promise<ExportJob | undefined>;
  update(id: string, changes: Partial<Pick<ExportJob, "state" | "resultUrl" | "failureReason">>): Promise<void>;
}

export interface ExportQueue {
  send(message: { jobId: string }): Promise<void>;
}

const RETRY_AFTER_SECONDS = "5";

const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });

export function statementExportApi(store: ExportJobStore, queue: ExportQueue) {
  return {
    // POST /accounts/:accountId/statement-exports
    async submit(request: Request, accountId: string): Promise<Response> {
      const key = request.headers.get("idempotency-key");
      if (!key) return json(400, { title: "Idempotency-Key header is required" });
      const { year } = (await request.json()) as { year?: unknown };
      if (typeof year !== "number" || !Number.isInteger(year)) return json(400, { title: "year must be an integer" });

      let job = await store.findByIdempotencyKey(accountId, key);
      if (!job) {
        job = { id: randomUUID(), accountId, year, state: "queued", idempotencyKey: key };
        await store.insert(job);
        await queue.send({ jobId: job.id });
      }
      const statusUrl = `/statement-exports/${job.id}/status`;
      return json(202, { id: job.id, state: job.state }, { location: statusUrl, "retry-after": RETRY_AFTER_SECONDS });
    },

    // GET /statement-exports/:id/status
    async status(id: string): Promise<Response> {
      const job = await store.get(id);
      if (!job) return json(404, { title: "Unknown export" });
      switch (job.state) {
        case "queued":
        case "running":
          return json(200, { id, state: job.state }, { "retry-after": RETRY_AFTER_SECONDS });
        case "succeeded":
          return new Response(null, { status: 303, headers: { location: job.resultUrl ?? "" } });
        case "failed":
          return json(200, { id, state: job.state, reason: job.failureReason });
      }
    },
  };
}

// The worker, fed by the queue. Transient errors are rethrown so the broker redelivers.
export async function processStatementExport(
  message: { jobId: string },
  deliveryCount: number,
  store: ExportJobStore,
  renderStatementPdf: (accountId: string, year: number) => Promise<Uint8Array>,
  uploadForDownload: (jobId: string, pdf: Uint8Array) => Promise<string>, // returns a time-limited URL
): Promise<void> {
  const job = await store.get(message.jobId);
  if (!job || job.state === "succeeded" || job.state === "failed") return; // duplicate delivery
  await store.update(job.id, { state: "running" });
  try {
    const pdf = await renderStatementPdf(job.accountId, job.year);
    await store.update(job.id, { state: "succeeded", resultUrl: await uploadForDownload(job.id, pdf) });
  } catch (error) {
    if (deliveryCount < 5) throw error;
    await store.update(job.id, { state: "failed", failureReason: error instanceof Error ? error.message : String(error) });
  }
}
```

El cliente envía una vez con una clave de idempotencia, respeta `Retry-After`, acota su espera y se rinde en un plazo. Se ejecuta del lado del servidor en Node.js, donde `redirect: "manual"` expone el 303 para que el cliente pueda tratarlo como "terminado". Un cliente en el navegador dejaría que `fetch` siguiera la redirección y revisaría `response.redirected` en su lugar.

```typescript
// export-client.ts
import { randomUUID } from "node:crypto";

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function retryAfterMs(header: string | null, fallbackMs: number): number {
  if (!header) return fallbackMs;
  const seconds = Number(header);
  if (Number.isFinite(seconds)) return seconds * 1000;
  const date = Date.parse(header); // Retry-After may also be an HTTP date
  return Number.isNaN(date) ? fallbackMs : Math.max(0, date - Date.now());
}

export async function downloadYearEndStatement(baseUrl: string, accountId: string, year: number): Promise<string> {
  const deadline = Date.now() + 15 * 60_000;
  const submit = await fetch(new URL(`/accounts/${accountId}/statement-exports`, baseUrl), {
    method: "POST",
    headers: { "content-type": "application/json", "idempotency-key": randomUUID() },
    body: JSON.stringify({ year }),
  });
  if (submit.status !== 202) throw new Error(`Export rejected with ${submit.status}`);
  const statusUrl = new URL(submit.headers.get("location") ?? "", baseUrl);
  let waitMs = retryAfterMs(submit.headers.get("retry-after"), 5_000);

  while (Date.now() + waitMs < deadline) {
    await sleep(Math.min(waitMs, 60_000));
    const response = await fetch(statusUrl, { redirect: "manual" });
    if (response.status === 303) return response.headers.get("location") ?? "";
    if (!response.ok) throw new Error(`Status check failed with ${response.status}`);
    const body = (await response.json()) as { state: string; reason?: string };
    if (body.state === "failed") throw new Error(`Export failed: ${body.reason ?? "unknown reason"}`);
    waitMs = retryAfterMs(response.headers.get("retry-after"), waitMs);
  }
  throw new Error("Gave up waiting for the statement export");
}

const downloadUrl = await downloadYearEndStatement("https://api.ledger.example.com", "42", 2025);
console.log(`Statement ready: ${downloadUrl}`);
```

Del lado de la infraestructura, la cola es un broker durable, los workers son un pool de [Consumidores en competencia](../consumidores-en-competencia/) que escala por separado, y el resultado vive en almacenamiento de objetos detrás de una URL firmada de vida corta, así que la capa de la API nunca transmite archivos grandes.

## Cuándo usarlo

- El procesamiento suele tardar más que los tiempos de espera de los proxies, las pasarelas o los clientes en el camino.
- Los clientes no pueden recibir devoluciones de llamada: navegadores, apps móviles o solicitantes detrás de firewalls.
- Quieres que el front end siga respondiendo mientras el trabajo lento se almacena en búfer y se procesa al propio ritmo del backend.
- Los clientes necesitan saber el resultado del trabajo que iniciaron, no solo que se aceptó.
- Quieres mantener la API síncrona en estilo (HTTP simple) mientras la implementación está dirigida por mensajes.

## Cuándo no usarlo

- El trabajo termina en uno o dos segundos; una respuesta síncrona es más simple para todos.
- El cliente puede recibir devoluciones de llamada de forma confiable. Un [Webhook](../webhook/) evita el tráfico de sondeo.
- El cliente necesita un flujo continuo de actualizaciones; los server-sent events o los WebSockets encajan mejor.
- Quien llama no necesita el resultado en absoluto; la mensajería de disparar y olvidar basta.
- Necesitas una capacidad de respuesta en tiempo real ante la terminación. El sondeo agrega hasta un intervalo de latencia.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| El front end responde en milisegundos sin importar la duración del trabajo | Los clientes deben implementar el sondeo, los plazos y el manejo de redirecciones |
| No se retienen conexiones abiertas durante el trabajo lento | El sondeo genera tráfico y agrega una latencia de hasta un intervalo |
| El procesamiento del backend escala y reintenta de forma independiente | Más partes móviles: almacén de trabajos, cola, workers, extremo de estatus |
| Funciona con cualquier cliente HTTP, incluidos los navegadores | El estado de los trabajos debe guardarse de forma durable y limpiarse |
| Encaja de forma natural con el envío idempotente y la entrega duplicada | Las fallas aparecen después y más lejos de la solicitud que las causó |

La tensión central está entre la capacidad de respuesta y la simplicidad. Renuncias a la API más simple posible (una llamada, una respuesta) para ganar un front end que se mantiene rápido y un backend que puede tomarse su tiempo. El intervalo de sondeo es donde esta tensión aparece todos los días: ajusta `Retry-After` a partir de la distribución real de duraciones de los trabajos, y deja que crezca para los trabajos que claramente son largos en lugar de sondear cada segundo durante una hora.

## Notas de implementación

- **Haz idempotente el envío.** Exige una [Clave de idempotencia](../clave-de-idempotencia/) y respáldala con una restricción de unicidad, para que un `POST` reintentado devuelva el trabajo existente en lugar de iniciar otro.
- **Registra y encola de forma atómica.** Insertar el trabajo y luego enviar el mensaje puede dejar un trabajo atorado en `queued` si el envío falla. Usa una [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/) o un almacén que dispare el procesamiento a partir de la fila insertada.
- **Autoriza el extremo de estatus.** Los IDs de los trabajos se filtran por los registros y el historial del navegador. Revisa que quien llama sea dueño del trabajo, o usa una URL de estatus firmada que no se pueda adivinar.
- **Haz que los trabajos expiren.** Conserva los trabajos terminados y sus resultados durante un periodo definido, luego bórralos, y devuelve `404` o `410 Gone` después.
- **Reporta la falla con claridad.** Usa un cuerpo de error estructurado, como Problem Details (RFC 9457), en el recurso de estatus o de resultado.
- **Admite la cancelación cuando importe.** Un `DELETE` sobre el recurso del trabajo permite que los clientes detengan el trabajo que ya no necesitan.
- **Devuelve 303, no 302.** Un `303 See Other` les dice a los clientes que obtengan el resultado con `GET`; algunos clientes repiten el método original ante un `302`.

## Usos conocidos

- Azure Resource Manager y muchas APIs REST de Azure devuelven `202 Accepted` con encabezados `Location` o `Azure-AsyncOperation` para las operaciones de larga duración.
- Las API Improvement Proposals de Google definen las operaciones de larga duración (AIP-151), donde un método devuelve un recurso de operación que el cliente sondea.
- Muchas APIs de proveedores de nube para el aprovisionamiento, la transcodificación de medios y la exportación masiva de datos siguen el modelo de enviar y luego sondear.

## Patrones relacionados

- [Operación de larga duración](../operación-de-larga-duración/): la vista de diseño de APIs de la misma interacción, enfocada en cómo modelar el recurso de operación en el contrato.
- [Webhook](../webhook/): la alternativa de empuje; el servidor llama al cliente cuando el trabajo termina.
- [Nivelación de carga basada en colas](../nivelación-de-carga-basada-en-colas/): la cola entre la API y los workers que absorbe las ráfagas.
- [Solicitud-respuesta](../solicitud-respuesta/): el patrón de mensajería donde la respuesta llega en un canal de respuesta en lugar de mediante sondeo.
- [Consumidor por sondeo](../consumidor-por-sondeo/): la forma general del ciclo del cliente.
- [Consumidores en competencia](../consumidores-en-competencia/): cómo escala el pool de workers.
- [Clave de idempotencia](../clave-de-idempotencia/): hace seguro el envío repetido.
- [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/): mantiene consistentes el registro del trabajo y el mensaje encolado.

## Referencias y lecturas adicionales

- Microsoft, "Asynchronous Request-Reply pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/async-request-reply>
- R. Fielding, M. Nottingham y J. Reschke (editores), "HTTP Semantics", RFC 9110, IETF, 2022, secciones sobre 202 Accepted, 303 See Other y Retry-After. <https://www.rfc-editor.org/rfc/rfc9110>
- M. Nottingham, E. Wilde y S. Dalal, "Problem Details for HTTP APIs", RFC 9457, IETF, 2023. <https://www.rfc-editor.org/rfc/rfc9457>
- Google, "AIP-151: Long-running operations", API Improvement Proposals. <https://google.aip.dev/151>
- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003, "Request-Reply" y "Polling Consumer". <https://www.enterpriseintegrationpatterns.com/>
- Wikipedia, "Polling (computer science)". <https://en.wikipedia.org/wiki/Polling_(computer_science)>
- Wikipedia, "List of HTTP status codes". <https://en.wikipedia.org/wiki/List_of_HTTP_status_codes>
