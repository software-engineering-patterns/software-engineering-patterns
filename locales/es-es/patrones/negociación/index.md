---
title: Negociación
slug: negociación
category: resilience
kind: pattern
summary: Permite que un servidor les diga a sus clientes, antes de que envíen trabajo, si puede tomar ese trabajo, para que quienes llaman esperen o vayan a otro sitio en lugar de amontonarse sobre un servidor ocupado.
aliases:
  - Negociación de capacidad
  - Negociación de admisión
  - Handshaking
  - Capacity Handshake
  - Admission Handshake
tags:
  - flow-control
  - overload
  - distributed-systems
  - stability
related:
  - contrapresión
  - descarte-de-carga
  - estrangulamiento
  - limitación-de-tasa
  - monitorización-de-extremos-de-salud
  - interruptor-automático
  - nivelación-de-carga-basada-en-colas
  - reintento
---
# Negociación

## Resumen

La negociación añade un intercambio corto entre cliente y servidor en el que el servidor señala si está listo para más trabajo. Un servidor ocupado dice «ahora no» de forma barata, antes de que el cliente comprometa recursos en una solicitud que el servidor atendería lento o no atendería en absoluto. Michael Nygard la describe en *Release It!* como un patrón de estabilidad que permite que un servidor se proteja estrangulando su propia carga de trabajo, mediante la cooperación con quienes lo llaman.

## También conocido como

Negociación de capacidad (capacity handshake) o negociación de admisión (admission handshake). La idea general de un [handshake](https://en.wikipedia.org/wiki/Handshake_(computing)) en los protocolos es mucho más antigua: las líneas seriales usaban la negociación por hardware (RTS/CTS) exactamente para este propósito, para que un emisor no desbordara a un receptor.

## Intención

Darle a un servidor una forma de rechazar o diferir el trabajo pronto y de forma barata, y darles a los clientes una señal fiable con la que puedan actuar, para que un servidor saturado temporalmente se libre en lugar de quedar sepultado, y quienes llaman dediquen su tiempo a servidores que de verdad puedan ayudarlos.

## Problema

Un servicio de conversión de documentos convierte archivos de oficina cargados en PDF. Cada conversión usa mucha memoria, así que cada worker puede ejecutar de forma segura cuatro conversiones a la vez. Un pool de seis workers está detrás de un balanceador de carga que reparte las solicitudes por turnos (round robin).

Un cliente inicia una importación masiva de 3000 documentos. El balanceador de carga sigue enviando alegremente cargas a cada worker, sin importar lo ocupado que esté. Cada carga es un archivo de 20 MB. Un worker que ya ejecuta cuatro conversiones acepta la quinta carga, la guarda en memoria, la encola, luego la sexta, luego la décima. Su memoria sube, las pausas de recolección de basura se alargan, las conversiones se hacen lentas y, al final, el proceso se mata por quedarse sin memoria, llevándose consigo su trabajo en curso. El balanceador de carga marca el worker como no sano, y su parte del tráfico cae sobre los cinco restantes, que ahora están todavía más ocupados.

El servidor no tenía forma de decir «estoy lleno» antes de recibir los 20 MB. El cliente no tenía forma de preguntar. Las únicas señales disponibles eran los tiempos de espera agotados y las caídas, que llegan tarde y salen caras. Como la mayoría de los servicios usan HTTP, no hay una negociación integrada: un servidor solo puede rechazar una solicitud después de haber empezado a recibirla.

## Contexto y fuerzas

- **La capacidad es finita y varía.** La capacidad real de un servidor depende del trabajo actual, la memoria y las dependencias, no solo de una configuración estática.
- **Rechazar tarde es caro.** Para cuando un servidor rechaza una solicitud, ya aceptó la conexión, leyó los encabezados y tal vez el cuerpo, y gastó memoria en ella.
- **Los clientes a menudo tienen alternativas.** Otro worker, otra región o simplemente esperar unos segundos pueden estar bien, si tan solo el cliente lo supiera.
- **Los viajes de ida y vuelta extra cuestan latencia.** Una negociación antes de cada solicitud pequeña duplica la verbosidad de un protocolo.
- **Las señales pueden estar desactualizadas.** Entre que el servidor dice «sí» y el cliente envía el trabajo, el servidor puede llenarse.
- **Los clientes deben cooperar.** Una señal solo es útil si quienes llaman la respetan; un cliente que no coopera puede ignorarla.

## Solución

Dale al servidor una forma barata de expresar que está listo, y enséñales a los clientes a consultarla y respetarla. La negociación puede tomar varias formas, de la más fuerte a la más débil:

- **Reserva explícita.** El cliente pide un espacio («¿puedo enviar un trabajo de conversión de 20 MB?»). El servidor otorga un token de reserva de vida corta o se niega con una sugerencia de reintento. Luego el cliente envía el trabajo con el token.
- **Negociación a nivel de protocolo.** El encabezado `Expect: 100-continue` de HTTP permite que un cliente envíe solo los encabezados, espere el `100 Continue` provisional del servidor y envíe el cuerpo solo si el servidor está de acuerdo. De lo contrario, el servidor puede responder con un estado de error, como `503`, antes de que se transfiera cualquier cuerpo.
- **Señalización de preparación.** El servidor publica su estado mediante un extremo de preparación que los balanceadores de carga y los orquestadores sondean, sacándolo de rotación mientras está saturado.
- **Rechazo con orientación.** Cuando debe rechazar, el servidor responde rápido con `503 Service Unavailable` o `429 Too Many Requests`, más un encabezado `Retry-After` que le dice al cliente cuándo volver a intentarlo.

Los participantes son:

- **Servidor (proveedor)**: conoce su propia capacidad y decide si acepta trabajo.
- **Controlador de admisión**: dentro del servidor, registra la carga actual y las reservas, y responde a las solicitudes de negociación.
- **Cliente (quien llama)**: pregunta antes de enviar trabajo caro, y respeta los rechazos y las sugerencias de reintento.
- **Intermediarios**: los balanceadores de carga y los orquestadores que leen las señales de preparación y enrutan en consecuencia.

La negociación es un contrato cooperativo. No reemplaza las defensas del lado del servidor como el [Descarte de carga](../descarte-de-carga/), que deben seguir existiendo para los clientes que ignoran la señal. Su valor es que los clientes que se portan bien dejan de enviar trabajo que se descartaría, así que el servidor descarta menos.

## Estructura

```mermaid
sequenceDiagram
    participant C as Import client
    participant W1 as Worker 1 (full)
    participant W2 as Worker 2
    C->>W1: POST /v1/slots {sizeBytes}
    W1-->>C: 503 Retry-After: 5
    C->>W2: POST /v1/slots {sizeBytes}
    W2-->>C: 201 {slotId, expiresInMs: 10000}
    C->>W2: PUT /v1/jobs/{slotId} (20 MB body)
    W2-->>C: 202 Accepted
    Note over W1: readiness probe returns 503 while full
```

El cliente le pide un espacio al worker 1, y el worker 1 se niega de inmediato con una sugerencia de volver en cinco segundos. No se cargó ningún archivo, así que el rechazo no costó casi nada. El cliente prueba con el worker 2, que otorga un espacio que expira en diez segundos, y el cliente carga el documento a ese worker con el identificador del espacio. Mientras tanto, el extremo de preparación del worker 1 también indica «no listo», así que el balanceador de carga deja de enviarle tráfico nuevo hasta que se vacíe.

## Ejemplo

El lado del servidor mantiene un controlador de admisión que cuenta los trabajos en ejecución y las reservas pendientes. Las reservas expiran, así que un cliente que pregunta y nunca da seguimiento no puede secuestrar capacidad.

```typescript
import { randomUUID } from "node:crypto";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";

class AdmissionController {
  private running = 0;
  private readonly reservations = new Map<string, number>(); // slotId -> expiresAt

  constructor(private readonly maxConcurrent: number, private readonly reservationTtlMs: number) {}

  private purgeExpired(now: number): void {
    for (const [id, expiresAt] of this.reservations) if (expiresAt <= now) this.reservations.delete(id);
  }

  get committed(): number {
    this.purgeExpired(Date.now());
    return this.running + this.reservations.size;
  }

  reserve(): string | undefined {
    if (this.committed >= this.maxConcurrent) return undefined;
    const id = randomUUID();
    this.reservations.set(id, Date.now() + this.reservationTtlMs);
    return id;
  }

  /** Converts a reservation into a running job; false if it expired or never existed. */
  claim(slotId: string): boolean {
    this.purgeExpired(Date.now());
    if (!this.reservations.delete(slotId)) return false;
    this.running++;
    return true;
  }

  release(): void {
    this.running = Math.max(0, this.running - 1);
  }

  /** Rough wait estimate for Retry-After, in seconds. */
  retryAfterSeconds(averageJobSeconds: number): number {
    return Math.max(1, Math.ceil(averageJobSeconds / this.maxConcurrent));
  }
}

const admission = new AdmissionController(4, 10_000);

function refuse(res: ServerResponse, retryAfter: number): void {
  res.writeHead(503, { "retry-after": String(retryAfter), "content-type": "application/json" });
  res.end(JSON.stringify({ error: "at_capacity" }));
}

createServer(async (req: IncomingMessage, res: ServerResponse) => {
  const url = new URL(req.url ?? "/", "http://localhost");

  if (req.method === "GET" && url.pathname === "/health/ready") {
    const ready = admission.committed < 4;
    res.writeHead(ready ? 200 : 503).end(ready ? "ready" : "busy");
    return;
  }

  if (req.method === "POST" && url.pathname === "/v1/slots") {
    const slotId = admission.reserve();
    if (!slotId) return refuse(res, admission.retryAfterSeconds(12));
    res.writeHead(201, { "content-type": "application/json" });
    res.end(JSON.stringify({ slotId, expiresInMs: 10_000 }));
    return;
  }

  const job = url.pathname.match(/^\/v1\/jobs\/([0-9a-f-]{36})$/);
  if (req.method === "PUT" && job) {
    if (!admission.claim(job[1])) return refuse(res, 1); // stale or missing slot: ask again
    try {
      const document = await readBody(req, 50 * 1024 * 1024);
      const jobId = await enqueueConversion(document); // conversion runs elsewhere and calls release()
      res.writeHead(202, { "content-type": "application/json" });
      res.end(JSON.stringify({ jobId }));
    } catch (error) {
      admission.release();
      res.writeHead(400).end(String(error));
    }
    return;
  }

  res.writeHead(404).end();
}).listen(8080);

async function readBody(req: IncomingMessage, limit: number): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > limit) throw new Error("document too large");
    chunks.push(chunk as Buffer);
  }
  return Buffer.concat(chunks);
}

declare function enqueueConversion(document: Buffer): Promise<string>;
```

El cliente realiza la negociación antes de cada carga. Prueba los workers en orden aleatorio, respeta `Retry-After` cuando todos están ocupados y se rinde cuando se excedería su propio plazo.

```typescript
interface SlotGrant { slotId: string; expiresInMs: number }

export class ConversionClient {
  constructor(private readonly workers: readonly string[]) {}

  async submit(document: ArrayBuffer, deadlineMs = 60_000): Promise<string> {
    const giveUpAt = Date.now() + deadlineMs;

    while (Date.now() < giveUpAt) {
      let shortestWaitSeconds = Number.POSITIVE_INFINITY;

      for (const worker of shuffle(this.workers)) {
        const handshake = await fetch(`${worker}/v1/slots`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ sizeBytes: document.byteLength }),
          signal: AbortSignal.timeout(500),
        }).catch(() => undefined); // unreachable worker: try the next

        if (handshake?.status === 201) {
          const { slotId } = (await handshake.json()) as SlotGrant;
          const upload = await fetch(`${worker}/v1/jobs/${slotId}`, {
            method: "PUT",
            body: document,
            signal: AbortSignal.timeout(30_000),
          });
          if (upload.status === 202) return ((await upload.json()) as { jobId: string }).jobId;
          if (upload.status !== 503) throw new Error(`upload to ${worker} failed: ${upload.status}`);
        }

        const retryAfter = Number(handshake?.headers.get("retry-after") ?? "1");
        shortestWaitSeconds = Math.min(shortestWaitSeconds, Number.isFinite(retryAfter) ? retryAfter : 1);
      }

      const waitMs = Math.min(shortestWaitSeconds * 1_000, giveUpAt - Date.now());
      if (waitMs <= 0) break;
      await new Promise((resolve) => setTimeout(resolve, waitMs * (0.8 + Math.random() * 0.4)));
    }
    throw new Error("all conversion workers are at capacity; try again later");
  }
}

function shuffle<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const client = new ConversionClient(["http://convert-1.internal:8080", "http://convert-2.internal:8080"]);
const report = await fetch("https://files.example.com/q3-report.docx");
const jobId = await client.submit(await report.arrayBuffer());
console.log(`queued conversion ${jobId}`);
```

La reserva cuesta una solicitud pequeña. A cambio, un worker lleno nunca recibe un cuerpo de 20 MB que no puede procesar, el cliente reparte sus cargas entre los workers con espacio y la espera con fluctuación evita que muchos clientes reintenten al mismo paso.

## Cuándo usarlo

- Solicitudes caras, en tamaño de carga útil o en coste de procesamiento, donde un rechazo tardío desperdicia mucho trabajo en ambos lados.
- Servidores con límites de concurrencia duros y conocidos: workers de conversión, servidores de inferencia con GPU, procesadores por lotes, servicios limitados por las conexiones a la base de datos.
- Pools de workers equivalentes donde un cliente puede elegir otro si el primero dice que no.
- Sistemas internos donde controlas tanto el cliente como el servidor, así que la cooperación puede garantizarse.
- Integración con balanceadores de carga y orquestadores, mediante extremos de preparación que reflejen la saturación real.

## Cuándo no usarlo

- Solicitudes baratas y pequeñas donde la negociación costaría tanto como la propia solicitud. Confía en respuestas `503` o `429` rápidas en su lugar.
- APIs públicas con clientes que no son de confianza y que pueden ignorar la señal. Haz cumplir los límites del lado del servidor con la [Limitación de tasa](../limitación-de-tasa/) y el [Descarte de carga](../descarte-de-carga/); la negociación puede ser, como mucho, consultiva.
- Sistemas de streaming con flujo continuo, donde la [Contrapresión](../contrapresión/) mediante créditos o señales de demanda encaja mejor que la negociación por elemento.
- Caminos críticos en latencia donde un viaje de ida y vuelta extra rompe el presupuesto.
- Cuando el trabajo simplemente puede encolarse de forma durable y procesarse después; la [Nivelación de carga basada en colas](../nivelación-de-carga-basada-en-colas/) desacopla la tasa sin negociación.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los servidores rechazan el trabajo de forma barata, antes de que consuma recursos | Un viaje de ida y vuelta extra por unidad de trabajo |
| Los clientes aprenden rápido a esperar o ir a otro sitio | Las señales pueden estar desactualizadas para cuando llega el trabajo |
| Protege a los servidores ocupados para que puedan vaciarse y recuperarse | Requiere la cooperación de los clientes; los clientes rebeldes la evitan |
| Les da a los balanceadores de carga una señal de preparación significativa | Las reservas añaden estado que debe expirar correctamente |
| Las sugerencias de reintento reparten los reintentos en el tiempo | La oscilación de la preparación puede hacer que el tráfico oscile entre servidores |

La tensión central está entre la cooperación y la aplicación forzosa. La negociación funciona porque ambos lados acuerdan un protocolo, y permite que un servidor diga que no antes de que empiece la parte cara. Pero cualquier señal puede estar desactualizada, y cualquier cliente puede ignorarla. Trata la negociación como la primera línea de defensa amable, y sigue haciendo cumplir los límites en el servidor para cuando la amabilidad falle.

## Notas de implementación

- **Haz que las reservas expiren.** Un espacio otorgado debe agotar su tiempo, o un cliente que se cae entre la negociación y la carga fuga capacidad. Mantén corto el TTL, de unos cuantos segundos a decenas de segundos.
- **Vuelve a revisar a la llegada.** Incluso con una reserva, el servidor debería verificar la capacidad cuando llega el trabajo y estar listo para rechazar.
- **Ten cuidado con la preparación.** Las revisiones de preparación deberían indicar la saturación, no los fallos de las dependencias posteriores. De lo contrario, una base de datos lenta saca de rotación a todas las instancias a la vez.
- **Añade histéresis.** Indica «no listo» al, digamos, 100 % de la capacidad y «listo» de nuevo solo por debajo del 75 %, para que las instancias no entren y salgan de rotación una y otra vez.
- **Respeta `Retry-After` con fluctuación.** Los clientes que reintentan todos exactamente en el segundo sugerido crean un nuevo pico. Consulta [Reintento](../reintento/) y [Retroceso exponencial con fluctuación](../retroceso-exponencial-con-fluctuación/).
- **Considera `Expect: 100-continue`.** Para las cargas HTTP, da una negociación más ligera sin un extremo separado, aunque el soporte de los proxies y servidores varía, así que prueba todo el camino.
- **Distingue a los vecinos.** El [Estrangulamiento](../estrangulamiento/) limita cuánto puede usar un consumidor a lo largo del tiempo; la [Limitación de tasa](../limitación-de-tasa/) hace cumplir una tasa de solicitudes por cliente; la [Contrapresión](../contrapresión/) propaga continuamente las señales de capacidad a través de un flujo; el [Descarte de carga](../descarte-de-carga/) descarta el trabajo después de que llega. La negociación es el «¿puedo?» explícito antes de que se envíe el trabajo.
- **Combínala con un interruptor automático.** Un [Interruptor automático](../interruptor-automático/) en el cliente reacciona a los fallos; una negociación reacciona a la capacidad. Juntos cubren al servidor roto y al servidor que solo está ocupado.

## Usos conocidos

- *Release It!* de Michael Nygard describe la negociación (handshaking) como un patrón de estabilidad y sugiere las revisiones de salud que consultan los balanceadores de carga como una forma práctica para los servicios HTTP.
- El mecanismo `Expect: 100-continue` de HTTP, definido en el RFC 9110, permite que un servidor rechace una solicitud antes de que el cliente envíe su cuerpo.
- TCP y HTTP/2 integran en el protocolo un control de flujo dirigido por el receptor, con ventanas anunciadas que limitan cuánto puede transmitir un emisor.
- Las sondas de preparación de Kubernetes quitan un pod de los extremos del servicio mientras indica que no está listo.
- La negociación por hardware RTS/CTS de la comunicación serial pausa a un emisor cuando el búfer del receptor está lleno.

## Patrones relacionados

- [Contrapresión](../contrapresión/): señalización de capacidad continua y orientada a flujos; la negociación es por solicitud y explícita.
- [Descarte de carga](../descarte-de-carga/): la aplicación forzosa del lado del servidor que sigue siendo necesaria cuando los clientes ignoran la negociación.
- [Estrangulamiento](../estrangulamiento/): limita el uso de recursos a lo largo del tiempo; una negociación pregunta por la capacidad en este momento.
- [Limitación de tasa](../limitación-de-tasa/): hace cumplir una tasa de solicitudes fija por cliente, sin importar la carga actual del servidor.
- [Monitorización de extremos de salud](../monitorización-de-extremos-de-salud/): el extremo de preparación es una forma en que un servidor publica su señal de negociación.
- [Interruptor automático](../interruptor-automático/): la reacción del lado del cliente ante el fallo, que complementa la señal de capacidad del servidor.
- [Nivelación de carga basada en colas](../nivelación-de-carga-basada-en-colas/): una alternativa que absorbe las ráfagas en una cola durable en lugar de negociar.
- [Reintento](../reintento/): cómo deberían actuar los clientes ante las sugerencias de `Retry-After`.

## Referencias y lecturas adicionales

- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, 2.ª edición, Pragmatic Bookshelf, 2018, capítulo «Stability Patterns», sección «Handshaking». <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- R. Fielding, M. Nottingham y J. Reschke (editores), «HTTP Semantics», RFC 9110, 2022, secciones sobre `Expect`, `503 Service Unavailable` y `Retry-After`. <https://www.rfc-editor.org/rfc/rfc9110>
- M. Nottingham y R. Fielding, «Additional HTTP Status Codes», RFC 6585, 2012, que define `429 Too Many Requests`. <https://www.rfc-editor.org/rfc/rfc6585>
- M. Thomson y C. Benfield (editores), «HTTP/2», RFC 9113, 2022, sección sobre el control de flujo. <https://www.rfc-editor.org/rfc/rfc9113>
- Documentación de Kubernetes, «Configure Liveness, Readiness and Startup Probes». <https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/>
- Betsy Beyer, Chris Jones, Jennifer Petoff y Niall Richard Murphy (editores), *Site Reliability Engineering*, O'Reilly, 2016, capítulo 21, «Handling Overload». <https://sre.google/sre-book/handling-overload/>
- Microsoft, «Throttling pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/throttling>
- Wikipedia, «Flow control (data)». <https://en.wikipedia.org/wiki/Flow_control_(data)>
