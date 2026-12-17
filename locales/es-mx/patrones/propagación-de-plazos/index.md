---
title: Propagación de plazos
slug: propagación-de-plazos
category: resilience
kind: pattern
summary: Fija un solo plazo donde una solicitud entra al sistema y pasa el tiempo restante junto con cada llamada posterior, para que ningún servicio siga trabajando en una respuesta que nadie está esperando.
aliases:
  - Paso de plazos
  - Propagación de tiempos de espera
  - Propagación del presupuesto de tiempo
  - Deadline Propagation
  - Deadline Passing
  - Timeout Propagation
  - Time Budget Propagation
tags:
  - timeouts
  - distributed-systems
  - microservices
  - cancellation
related:
  - tiempo-de-espera
  - reintento
  - solicitudes-de-cobertura
  - interruptor-automático
  - descarte-de-carga
  - falla-rápido
  - concurrencia-estructurada
---
# Propagación de plazos

## Resumen

La propagación de plazos fija un solo plazo para una solicitud en el borde del sistema y pasa lo que queda de él a cada servicio que toca la solicitud. Cada salto les da a sus llamadas posteriores solo el tiempo que queda, revisa el plazo antes de empezar un trabajo caro y se detiene cuando expira. El trabajo que ya no puede llegar a un cliente que espera se cancela en lugar de terminarse.

## También conocido como

Paso de plazos (deadline passing), propagación de tiempos de espera (timeout propagation) y propagación del presupuesto de tiempo (time budget propagation). En gRPC se llaman simplemente "deadlines", y la biblioteca estándar de Go lo implementa con `context.WithDeadline`.

## Intención

Darle a cada solicitud un solo presupuesto de tiempo compartido entre todos los servicios que visita, para que el trabajo posterior se detenga en cuanto quien llamó originalmente se rinda, y para que ningún salto espere más que el tiempo que de verdad tiene toda la solicitud.

## Problema

Una app móvil llama a la API de checkout con un tiempo de espera de 2 segundos. Checkout llama a inventario con su propio tiempo de espera de 5 segundos, e inventario llama a la base de datos del almacén con un tiempo de espera de consulta de 10 segundos. Cada uno de esos números se veía razonable para el equipo que lo eligió.

Ahora la base de datos se hace lenta. A los 2 segundos la app se rinde y muestra "Algo salió mal, inténtalo de nuevo". Checkout, sin embargo, sigue esperando a inventario, que sigue esperando a la base de datos. La consulta termina a los 7 segundos, inventario responde a los 7.1, checkout calcula un total a los 7.2 y escribe la respuesta en un socket que se cerró cinco segundos antes. Todo ese trabajo fue desperdicio.

Peor aún, la persona usuaria tocó "inténtalo de nuevo". Ahora hay dos solicitudes de checkout en vuelo, luego tres. Cada solicitud abandonada sigue reteniendo una conexión a la base de datos, un hilo y memoria, justo cuando la base de datos está en problemas. Los tiempos de espera independientes garantizan que el sistema siga trabajando para clientes que ya se fueron, lo que es una receta confiable para una [falla en cascada](https://en.wikipedia.org/wiki/Cascading_failure).

Hay un segundo problema, más sutil. Aunque nada sea lento, checkout no puede decirle a inventario cuánto tiempo tiene. Inventario podría empezar un reintento con un tiempo de espera nuevo de 5 segundos cuando solo quedan 300 ms de los 2 segundos originales. El reintento no puede ayudar de ninguna forma, pero de todos modos cuesta.

## Contexto y fuerzas

- **Cada salto solo conoce su propio tiempo de espera.** Sin información extra, un servicio no puede saber si quien lo llama esperará 50 ms o 50 segundos.
- **El trabajo abandonado es caro.** Las solicitudes cuyos solicitantes ya se fueron siguen consumiendo conexiones, CPU, candados y espacios en las colas.
- **Los reintentos necesitan un presupuesto.** Un reintento solo vale la pena si queda tiempo para que tenga éxito.
- **Los relojes no coinciden.** Los relojes de las máquinas se desvían y pueden estar a segundos de distancia, así que enviar una marca de tiempo absoluta entre hosts es riesgoso.
- **La red y el encolamiento toman tiempo.** El tiempo en tránsito o esperando en la cola de un servidor cuenta contra el presupuesto, aunque el código receptor nunca lo ve.
- **Algún trabajo debería sobrevivir a la solicitud.** El registro de auditoría o una escritura que debe completarse por consistencia pueden ejecutarse a propósito más allá del plazo de quien llama.

## Solución

Decide el plazo una vez, en el borde, como un punto absoluto en el tiempo: "esta solicitud debe responderse para las 12:00:01.500". Llévalo durante la ejecución de la solicitud, típicamente en un objeto de contexto. Cada vez que el servicio hace una llamada posterior, envía junto con la solicitud el tiempo restante, menos una pequeña reserva para su propio posprocesamiento. El servicio receptor convierte ese tiempo restante de vuelta en un plazo absoluto en su propio reloj, y el proceso se repite.

En cada salto, el servicio también:

- **Revisa antes de empezar el trabajo.** Si el plazo ya pasó, o queda muy poco tiempo para que el trabajo sea útil, rechaza la solicitud de inmediato con un error de "plazo excedido".
- **Cancela al expirar.** Cuando pasa el plazo, las llamadas posteriores y las consultas pendientes se cancelan, no solo se ignoran.
- **Usa el plazo como límite superior de sus propios tiempos de espera.** Un [Tiempo de espera](../tiempo-de-espera/) local puede ser más corto que el plazo restante, nunca más largo.

Los participantes son:

- **Borde**: la pasarela de API o el primer servicio, que elige el plazo general a partir del tiempo de espera del cliente o de un valor predeterminado por extremo.
- **Plazo**: una hora de expiración absoluta, guardada en un contexto con alcance de solicitud.
- **Portador de la propagación**: el encabezado o el campo de metadatos que lleva el tiempo restante a través de la red, como `grpc-timeout` de gRPC.
- **Cliente posterior**: envuelve las llamadas salientes, deriva el tiempo de espera de cada llamada a partir del plazo y adjunta el portador.
- **Señal de cancelación**: el mecanismo que interrumpe el trabajo en vuelo cuando pasa el plazo.

Enviar una duración relativa (milisegundos restantes) en lugar de una marca de tiempo absoluta evita el desfase de relojes entre máquinas. Cada salto pierde un poco de precisión porque no se resta el tiempo de red, así que el plazo se desvía un poco más tarde en cada salto, lo que se equivoca del lado de no cortar el trabajo demasiado pronto.

El libro de SRE de Google da la aritmética sin rodeos: si el servidor A elige un plazo de 30 segundos y pasa 7 segundos antes de llamar al servidor B, la llamada a B recibe un plazo de 23 segundos, y así sucesivamente hacia abajo en el árbol.

## Estructura

```mermaid
sequenceDiagram
    participant App as Mobile app
    participant GW as API gateway
    participant CO as Checkout
    participant INV as Inventory
    participant DB as Database
    App->>GW: POST /checkout (client timeout 2 s)
    Note over GW: deadline = now + 1900 ms
    GW->>CO: x-deadline-ms: 1880
    Note over CO: 200 ms of local work
    CO->>INV: x-deadline-ms: 1630 (keeps 50 ms reserve)
    INV->>DB: query with statement timeout 1600 ms
    Note over DB: slow; deadline passes
    INV--xDB: cancel query
    INV-->>CO: 504 deadline exceeded
    CO-->>GW: 504 deadline exceeded
    GW-->>App: 504 within 2 s
```

La pasarela convierte el tiempo de espera de 2 segundos del cliente en un plazo absoluto, guardando 100 ms de reserva para su propia carga. Cada salto envía al siguiente el tiempo restante, menos su propia reserva. Cuando la base de datos es demasiado lenta, inventario cancela la consulta en el momento en que pasa su plazo, y el error viaja de regreso rápido. Nada sigue ejecutándose después de que la app se rindió.

## Ejemplo

Este código TypeScript implementa plazos para servicios de Node.js que hablan HTTP. El plazo vive en `AsyncLocalStorage`, así que cualquier código que se ejecute dentro de una solicitud puede encontrarlo sin pasar un parámetro a través de cada función.

```typescript
import { AsyncLocalStorage } from "node:async_hooks";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";

export const DEADLINE_HEADER = "x-deadline-ms";

export class DeadlineExceededError extends Error {
  constructor(public readonly stage: string) {
    super(`deadline exceeded before ${stage}`);
    this.name = "DeadlineExceededError";
  }
}

export class Deadline {
  private constructor(public readonly expiresAt: number) {}

  static after(ms: number): Deadline {
    return new Deadline(performance.now() + ms);
  }

  /** Parse a relative budget from a header, clamped to this service's own limit. */
  static fromHeader(value: string | undefined, defaultMs: number, maxMs: number): Deadline {
    const parsed = value === undefined ? Number.NaN : Number.parseInt(value, 10);
    const ms = Number.isFinite(parsed) && parsed >= 0 ? Math.min(parsed, maxMs) : defaultMs;
    return Deadline.after(ms);
  }

  remainingMs(): number {
    return Math.max(0, this.expiresAt - performance.now());
  }

  /** A tighter deadline for a downstream call, keeping a reserve for our own work afterward. */
  child(reserveMs: number, capMs = Number.POSITIVE_INFINITY): Deadline {
    return Deadline.after(Math.min(capMs, Math.max(0, this.remainingMs() - reserveMs)));
  }

  ensure(minUsefulMs: number, stage: string): void {
    if (this.remainingMs() < minUsefulMs) throw new DeadlineExceededError(stage);
  }

  signal(): AbortSignal {
    return AbortSignal.timeout(Math.ceil(this.remainingMs()));
  }

  toHeader(): string {
    return String(Math.floor(this.remainingMs()));
  }
}

const requestDeadline = new AsyncLocalStorage<Deadline>();

export function currentDeadline(): Deadline {
  return requestDeadline.getStore() ?? Deadline.after(5_000); // background work gets a default
}

export async function callService<T>(
  url: string,
  init: RequestInit & { reserveMs?: number; perCallCapMs?: number; minUsefulMs?: number } = {},
): Promise<T> {
  const { reserveMs = 20, perCallCapMs, minUsefulMs = 10, ...requestInit } = init;
  const deadline = currentDeadline().child(reserveMs, perCallCapMs);
  deadline.ensure(minUsefulMs, `call to ${new URL(url).host}`);

  const headers = new Headers(requestInit.headers);
  headers.set(DEADLINE_HEADER, deadline.toHeader());

  const response = await fetch(url, { ...requestInit, headers, signal: deadline.signal() });
  if (response.status === 504) throw new DeadlineExceededError(`response from ${url}`);
  if (!response.ok) throw new Error(`${url} returned ${response.status}`);
  return (await response.json()) as T;
}

export function withDeadline(
  handler: (req: IncomingMessage, res: ServerResponse) => Promise<void>,
  options: { defaultMs: number; maxMs: number },
) {
  return (req: IncomingMessage, res: ServerResponse) => {
    const header = req.headers[DEADLINE_HEADER];
    const deadline = Deadline.fromHeader(
      Array.isArray(header) ? header[0] : header,
      options.defaultMs,
      options.maxMs,
    );

    requestDeadline.run(deadline, async () => {
      try {
        deadline.ensure(1, "handler start"); // reject work that expired in a queue
        await handler(req, res);
      } catch (error) {
        const expired =
          error instanceof DeadlineExceededError ||
          (error instanceof DOMException && error.name === "TimeoutError");
        if (!res.headersSent) {
          res.writeHead(expired ? 504 : 500, { "content-type": "application/json" });
        }
        res.end(JSON.stringify({ error: expired ? "deadline_exceeded" : "internal" }));
      }
    });
  };
}
```

Este es un servicio de checkout construido sobre esos helpers. Revisa el plazo antes de cada etapa y acota la llamada opcional de recomendaciones, para que un recomendador lento no pueda comerse el presupuesto que se necesita para inventario y precios.

```typescript
interface Reservation { reservationId: string }
interface Quote { totalCents: number; currency: string }
interface Recommendation { sku: string }

const checkout = withDeadline(
  async (req, res) => {
    const cart = (await readJson(req)) as { cartId: string; items: { sku: string; qty: number }[] };

    const [reservation, quote] = await Promise.all([
      callService<Reservation>("http://inventory.internal/v1/reservations", {
        method: "POST",
        body: JSON.stringify(cart.items),
        headers: { "content-type": "application/json", "idempotency-key": cart.cartId },
      }),
      callService<Quote>(`http://pricing.internal/v1/quotes/${cart.cartId}`),
    ]);

    // Optional: at most 150 ms, and skipped entirely if time is short.
    let recommendations: Recommendation[] = [];
    if (currentDeadline().remainingMs() > 300) {
      recommendations = await callService<Recommendation[]>(
        `http://recommender.internal/v1/for-cart/${cart.cartId}`,
        { perCallCapMs: 150 },
      ).catch(() => []);
    }

    currentDeadline().ensure(5, "writing response");
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ reservation, quote, recommendations }));
  },
  { defaultMs: 2_000, maxMs: 10_000 },
);

createServer(checkout).listen(8080);

async function readJson(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}
```

Fíjate en las decisiones de diseño. El servicio acota los presupuestos entrantes a `maxMs`, para que quien llama no pueda pedirle que retenga recursos durante una hora. Cada llamada saliente guarda una reserva de 20 ms para que checkout todavía pueda armar y enviar un error o una respuesta. `AbortSignal.timeout` cancela el `fetch` en el plazo, lo que cierra la conexión y le dice al servicio posterior, si vigila las desconexiones, que su trabajo ya no se quiere.

## Cuándo usarlo

- Árboles de solicitudes que abarcan varios servicios, donde una persona usuaria o quien llama desde arriba tiene un límite de tiempo firme.
- Sistemas donde el trabajo abandonado causó o podría causar sobrecarga, sobre todo cuando las personas usuarias reintentan.
- Servicios que encolan solicitudes de forma interna; un plazo les permite descartar el trabajo echado a perder en lugar de atenderlo tarde.
- Frameworks de RPC que ya admiten plazos, como gRPC, donde habilitar la propagación es mayormente configuración.
- Cualquier lugar donde reintentes o cubras, porque esas decisiones necesitan saber cuánto tiempo queda.

## Cuándo no usarlo

- Procesos asíncronos sin nadie esperando, como el procesamiento nocturno por lotes o los consumidores de colas. Un simple tiempo de espera por tarea encaja mejor.
- Trabajo que debe completarse sin importar quien llama, como confirmar un pago que ya se autorizó. Despréndelo a propósito del plazo de la solicitud, y documenta por qué.
- Llamadas a terceros que ignoran tus encabezados. Aun así puedes derivar tu propio tiempo de espera de cliente a partir del plazo, pero el lado remoto no dejará de trabajar.
- Un solo proceso sin llamadas posteriores, donde un tiempo de espera ordinario ya cubre todo.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Detiene el trabajo desperdiciado en cuanto quien llama se rinde | Cada servicio, biblioteca cliente y cola debe participar |
| Mantiene los reintentos y las coberturas dentro de un presupuesto realista | Los plazos demasiado estrechos causan fallas espurias en lo profundo de la pila |
| Falla rápido cuando el tiempo ya es corto, liberando recursos | Depurar "plazo excedido" necesita trazado para encontrar qué salto gastó el tiempo |
| Elimina la necesidad de coordinar los tiempos de espera entre equipos | Quienes llaman sin ser de confianza pueden enviar presupuestos enormes a menos que los acotes |
| Les da a las colas una regla clara para descartar las solicitudes echadas a perder | Los retrasos de red y de encolamiento no se restan, así que los presupuestos se desvían hacia tarde |

La tensión central está entre hacer el trabajo y desperdiciarlo. Un plazo propagado es un contrato que dice: "Nadie usará esta respuesta después de la hora T". Respetarlo de forma estricta libera recursos durante un incidente, pero también significa que algunas solicitudes que podrían haberse salvado por poco fallan en el último salto. Elige el plazo del borde a partir del comportamiento real de los clientes (¿qué tiempo de espera usa de verdad la app?), guarda pequeñas reservas en cada salto y traza a dónde se va el presupuesto para que puedas distinguir un servicio lento de un presupuesto tacaño.

## Notas de implementación

- **Propaga el tiempo restante, no marcas de tiempo.** Las duraciones relativas evitan el desfase de relojes entre hosts. gRPC lo hace con el encabezado `grpc-timeout`, que codifica un valor y una unidad.
- **Acota lo que recibes.** Trata el presupuesto entrante como un límite superior de una fuente que no es de confianza, y acótalo a tu propio máximo.
- **Revisa a la salida de la cola.** Una solicitud que esperó 3 segundos en una cola de trabajo con un plazo de 2 segundos debería descartarse al desencolarse, no procesarse. Esta es una forma barata y eficaz de [Descarte de carga](../descarte-de-carga/).
- **Dales a los reintentos el presupuesto restante.** Un ciclo de [Reintento](../reintento/) debería detenerse cuando el siguiente intento no puede terminar antes del plazo. Lo mismo con las coberturas: consulta [Solicitudes de cobertura](../solicitudes-de-cobertura/).
- **Pasa la cancelación hasta abajo.** En Node.js, pasa la señal a `fetch` y a los drivers de base de datos que acepten una. En Go, pasa el `context.Context` a cada llamada. Un plazo que nadie revisa es decoración.
- **Distingue los errores de plazo de las fallas.** Un "plazo excedido" de una llamada posterior normalmente significa que quien llama se quedó sin tiempo, no que la dependencia esté rota. Considera no contarlo en la tasa de fallas de un [Interruptor automático](../interruptor-automático/), o cuéntalo por separado.
- **Desprende a propósito.** Para el trabajo que debe sobrevivir a la solicitud, empiézalo con un plazo nuevo y hazlo visible en el código, no un accidente.
- **Relaciónalo con la concurrencia estructurada.** Los plazos y la cancelación son socios naturales de la [Concurrencia estructurada](../concurrencia-estructurada/), donde las tareas hijas no pueden sobrevivir al alcance que las inició.
- **Prueba con un presupuesto diminuto.** Envía solicitudes con `x-deadline-ms: 5` y verifica que cada servicio rechace o cancele rápido y que nada escriba en la base de datos después del plazo.

## Usos conocidos

- gRPC permite que los clientes fijen un plazo, envía el tiempo restante en el encabezado `grpc-timeout` y, en lenguajes como Go y Java, lo propaga de forma automática cuando los servidores pasan el contexto entrante a las llamadas salientes.
- El paquete `context` de Go lleva los plazos y la cancelación a través de las cadenas de llamadas; los paquetes estándar `net/http` y `database/sql` los respetan.
- El libro de SRE de Google describe la propagación de plazos como práctica estándar para evitar las fallas en cascada en los sistemas RPC de Google.
- Finagle, el sistema RPC de Twitter, propaga los plazos entre servicios en su contexto de solicitud.
- Envoy y otros proxies pueden leer y ajustar encabezados de tiempo de espera, como `x-envoy-expected-rq-timeout-ms` de Envoy, que les dicen a los servicios de arriba cuánto esperará quien llama.

## Patrones relacionados

- [Tiempo de espera](../tiempo-de-espera/): acota una llamada de forma local; la propagación de plazos coordina los tiempos de espera en todo el árbol de la solicitud.
- [Reintento](../reintento/): solo debería ejecutarse mientras el plazo propagado deje espacio para otro intento.
- [Solicitudes de cobertura](../solicitudes-de-cobertura/): necesitan el presupuesto restante para decidir si una cobertura todavía puede ayudar.
- [Falla rápido](../falla-rápido/): revisar el plazo antes de empezar el trabajo es una aplicación directa de fallar rápido.
- [Descarte de carga](../descarte-de-carga/): descartar las solicitudes cuyo plazo pasó mientras estaban encoladas es una forma barata de descarte.
- [Interruptor automático](../interruptor-automático/): debería tratar la expiración de plazos causada por quien llama de forma distinta a la falla de una dependencia.
- [Concurrencia estructurada](../concurrencia-estructurada/): delimita las tareas hijas y su cancelación de la misma forma en que los plazos delimitan el tiempo.

## Referencias y lecturas adicionales

- Betsy Beyer, Chris Jones, Jennifer Petoff y Niall Richard Murphy (editores), *Site Reliability Engineering*, O'Reilly, 2016, capítulo 22, "Addressing Cascading Failures", secciones sobre los plazos y la propagación de plazos. <https://sre.google/sre-book/addressing-cascading-failures/>
- gRPC, guía "Deadlines". <https://grpc.io/docs/guides/deadlines/>
- Gráinne Sheerin, "gRPC and Deadlines", blog de gRPC, 2018. <https://grpc.io/blog/deadlines/>
- gRPC, especificación del protocolo "gRPC over HTTP2", que define el encabezado `grpc-timeout`. <https://github.com/grpc/grpc/blob/master/doc/PROTOCOL-HTTP2.md>
- Sameer Ajmani, "Go Concurrency Patterns: Context", The Go Blog, 2014. <https://go.dev/blog/context>
- Biblioteca estándar de Go, paquete `context`. <https://pkg.go.dev/context>
- MDN Web Docs, "AbortSignal: timeout() static method". <https://developer.mozilla.org/en-US/docs/Web/API/AbortSignal/timeout_static>
- Marc Brooker, "Timeouts, retries, and backoff with jitter", Amazon Builders' Library. <https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/>
- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, 2.ª edición, Pragmatic Bookshelf, 2018, sobre los tiempos de espera y los puntos de integración. <https://pragprog.com/titles/mnee2/release-it-second-edition/>
