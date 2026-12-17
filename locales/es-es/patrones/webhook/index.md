---
title: Webhook
slug: webhook
category: api-design
kind: pattern
summary: Deja que los clientes registren una URL, y haz que el servidor le envíe una petición HTTP cada vez que ocurre un evento que les interesa, para que se enteren de los cambios sin consultar periódicamente.
aliases:
  - Gancho web
  - Callback HTTP
  - API inversa
  - Webhook
  - Web hook
  - HTTP callback
  - Reverse API
tags:
  - api
  - events
  - http
  - integration
  - security
related:
  - operación-de-larga-duración
  - canal-de-publicación-suscripción
  - consumidor-por-sondeo
  - receptor-idempotente
  - bandeja-de-salida-transaccional
  - retroceso-exponencial-con-fluctuación
  - canal-de-mensajes-muertos
  - versionado-de-api
---
# Webhook

## Resumen

Un webhook es un callback HTTP definido por la persona usuaria. Un cliente registra una URL y los tipos de evento que quiere; cuando ocurre uno de esos eventos, el servidor envía a esa URL un `POST` HTTP firmado que lo describe. El cliente se entera de los cambios en segundos sin consultar periódicamente, y el servidor envía tráfico solo cuando de verdad pasó algo.

## También conocido como

Gancho web (web hook); callback HTTP (HTTP callback); notificación push sobre HTTP. La especificación Standard Webhooks describe los webhooks como una especie de «API inversa» (reverse API), porque es el proveedor quien llama al consumidor y no al revés.

## Intención

Notificar a los sistemas externos de los eventos en el momento en que ocurren, a través de fronteras organizacionales, sin usar nada más que endpoints HTTP que ambos lados ya saben operar.

## Problema

Una tienda en línea usa un proveedor de pagos. Cuando un cliente paga por transferencia bancaria, el dinero llega horas o días después. La tienda necesita saber cuándo llega, para poder enviar el pedido.

La primera integración consulta periódicamente. Cada minuto, un trabajo llama a `GET /v1/payments?status=pending` por cada uno de los 3000 pagos pendientes de la tienda. Eso son 4,3 millones de peticiones al día, y casi todas devuelven «sigue pendiente». El proveedor le aplica límites de tasa a la tienda, así que el trabajo se atrasa, y los clientes esperan hasta una hora después de pagar antes de que se envíe su pedido. Multiplica eso por los 200 000 comercios del proveedor y el proveedor gasta la mayor parte de la capacidad de su API respondiendo «sin cambios».

El [sondeo](https://en.wikipedia.org/wiki/Polling_(computer_science)) pone la carga de descubrir los cambios en la parte que no sabe cuándo ocurren. El proveedor sabe el momento exacto en que se liquida una transferencia; la tienda no. El proveedor debería decirlo.

## Contexto y fuerzas

- **Los eventos son escasos comparados con las consultas.** La mayoría de las peticiones de sondeo no devuelven nada nuevo, y desperdician capacidad en ambos lados.
- **La latencia importa.** Los clientes notan cuando un pedido se envía una hora después del pago en lugar de un minuto.
- **El consumidor está en el internet abierto.** Es otra organización, detrás de su propio firewall, con su propia disponibilidad y sin acceso al broker de mensajes del proveedor.
- **HTTP es universal.** Toda plataforma puede recibir una petición HTTP; pocos consumidores van a ejecutar un cliente de broker por cada proveedor que usan.
- **Cualquiera puede enviar una petición HTTP.** El consumidor debe poder distinguir un evento genuino de uno falsificado o repetido.
- **Los consumidores fallan.** Los endpoints se caen, se despliegan, se quedan sin tiempo y devuelven errores. La entrega debe sobrevivir a eso sin perder eventos y sin inundar al consumidor cuando vuelve a estar disponible.

## Solución

El proveedor ofrece una API de suscripción y un sistema de entrega. Los consumidores registran una URL de endpoint, eligen los tipos de evento y reciben un secreto de firma. Cuando ocurre un evento, el proveedor lo registra de forma duradera, después lo entrega a cada endpoint que coincide con un `POST` HTTP, firma cada entrega y reintenta los fallos con un calendario de retroceso. Los consumidores verifican la firma, eliminan duplicados por ID de evento, confirman rápido con un estado `2xx` y procesan de forma asíncrona.

Los participantes son:

- **Suscripción de webhook**: la URL del endpoint, los tipos de evento suscritos, el secreto de firma y el estado (activo, deshabilitado).
- **Evento**: un registro inmutable con un ID único, un tipo como `payment.succeeded`, una marca de tiempo y una carga.
- **Despachador**: lee los eventos nuevos, los reparte entre las suscripciones y programa las entregas.
- **Intento de entrega**: una petición HTTP con encabezados de firma, su estado de respuesta y la hora del siguiente reintento.
- **Receptor**: el endpoint del consumidor, que verifica, elimina duplicados, encola y confirma.

La especificación Standard Webhooks codifica la práctica actual. Cada entrega lleva `webhook-id` (estable entre reintentos), `webhook-timestamp` (segundos Unix) y `webhook-signature`, que es un [HMAC](https://en.wikipedia.org/wiki/HMAC)-SHA256 sobre `id.timestamp.body` codificado en base64 y con un prefijo de versión, como en `v1,K5oZ...`. Firmar la marca de tiempo permite que los receptores rechacen las peticiones antiguas y así bloquea los [ataques de repetición](https://en.wikipedia.org/wiki/Replay_attack).

Jeff Lindsay acuñó el término en 2007, tomando prestado «hook» de la idea de programación de un callback que proporciona quien usa el sistema. Un webhook es simplemente ese callback, invocado a través de internet.

## Estructura

```mermaid
sequenceDiagram
    participant Co as Consumer
    participant P as Provider API
    participant O as Event outbox
    participant D as Dispatcher
    participant R as Consumer endpoint
    Co->>P: POST /webhookEndpoints {url, events}
    P-->>Co: {id, secret}
    Note over P,O: later, a payment settles
    P->>O: insert event (same transaction as state change)
    D->>O: read new events
    D->>R: POST signed event (attempt 1)
    R-->>D: 503
    D->>R: POST signed event (attempt 2, after backoff)
    R->>R: verify, dedupe, enqueue
    R-->>D: 204
```

El proveedor escribe el evento en la misma transacción de base de datos que el cambio de estado, usando el patrón [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/), así que un evento nunca se pierde y nunca se envía por un cambio que se revirtió. El despachador entrega de forma asíncrona y reintenta con [Retroceso exponencial con fluctuación](../retroceso-exponencial-con-fluctuación/). Como un reintento puede seguir a una entrega que en realidad tuvo éxito pero se quedó sin tiempo, el consumidor ve una entrega al menos una vez y debe ser un [Receptor idempotente](../receptor-idempotente/).

## Ejemplo

El lado del proveedor firma y entrega, registrando cada intento y calculando el siguiente reintento. El secreto se guarda por endpoint, y nunca se comparte entre consumidores.

```typescript
import { createHmac, timingSafeEqual } from "node:crypto";

interface WebhookEvent {
  id: string; // "evt_..." stable across retries
  type: string; // "payment.succeeded"
  createdAt: Date;
  data: Record<string, unknown>;
}

interface WebhookEndpoint {
  id: string;
  url: string;
  secret: string; // "whsec_" + base64 key
  eventTypes: ReadonlySet<string>;
  disabled: boolean;
}

interface DeliveryResult {
  delivered: boolean;
  status?: number;
  nextAttemptAt?: Date;
  giveUp: boolean;
}

// Roughly 5 s, 5 min, 30 min, 2 h, 5 h, 10 h, 10 h: about 27 hours in total.
const RETRY_SCHEDULE_MS = [5_000, 300_000, 1_800_000, 7_200_000, 18_000_000, 36_000_000, 36_000_000];

function signingKey(secret: string): Buffer {
  return Buffer.from(secret.replace(/^whsec_/, ""), "base64");
}

export function sign(secret: string, id: string, timestamp: number, body: string): string {
  const mac = createHmac("sha256", signingKey(secret)).update(`${id}.${timestamp}.${body}`).digest("base64");
  return `v1,${mac}`;
}

export async function deliver(endpoint: WebhookEndpoint, event: WebhookEvent, attempt: number): Promise<DeliveryResult> {
  const body = JSON.stringify({ type: event.type, timestamp: event.createdAt.toISOString(), data: event.data });
  const timestamp = Math.floor(Date.now() / 1000); // signed per attempt, so retries carry a fresh timestamp

  let status: number | undefined;
  try {
    const response = await fetch(endpoint.url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "webhook-id": event.id,
        "webhook-timestamp": String(timestamp),
        "webhook-signature": sign(endpoint.secret, event.id, timestamp, body),
      },
      body,
      redirect: "manual", // never follow redirects to unvetted hosts
      signal: AbortSignal.timeout(15_000),
    });
    status = response.status;
    if (response.ok) return { delivered: true, status, giveUp: false };
  } catch {
    // network error or timeout: fall through to retry
  }

  const baseDelay = RETRY_SCHEDULE_MS[attempt];
  if (baseDelay === undefined) return { delivered: false, status, giveUp: true };
  const jittered = baseDelay * (0.8 + Math.random() * 0.4);
  return { delivered: false, status, giveUp: false, nextAttemptAt: new Date(Date.now() + jittered) };
}
```

El consumidor verifica el cuerpo crudo antes de analizarlo, rechaza las marcas de tiempo antiguas, ignora los duplicados y confirma antes de hacer el trabajo real:

```typescript
const TOLERANCE_SECONDS = 5 * 60;

export class WebhookVerificationError extends Error {}

export function verify(secret: string, headers: Headers, rawBody: string, nowSeconds = Math.floor(Date.now() / 1000)): void {
  const id = headers.get("webhook-id");
  const timestamp = Number(headers.get("webhook-timestamp"));
  const signatures = headers.get("webhook-signature");
  if (!id || !Number.isInteger(timestamp) || !signatures) {
    throw new WebhookVerificationError("Missing webhook headers");
  }
  if (Math.abs(nowSeconds - timestamp) > TOLERANCE_SECONDS) {
    throw new WebhookVerificationError("Timestamp outside tolerance");
  }

  const expected = Buffer.from(sign(secret, id, timestamp, rawBody).slice("v1,".length), "base64");
  // The header may carry several signatures during secret rotation: "v1,abc v1,def".
  const matches = signatures.split(" ").some((candidate) => {
    const [version, value] = candidate.split(",", 2);
    if (version !== "v1" || !value) return false;
    const actual = Buffer.from(value, "base64");
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  });
  if (!matches) throw new WebhookVerificationError("No matching signature");
}

interface ProcessedEvents {
  // Returns false if the ID was already recorded.
  recordIfNew(eventId: string): Promise<boolean>;
}

interface JobQueue {
  enqueue(job: { eventId: string; type: string; data: unknown }): Promise<void>;
}

export function createWebhookReceiver(secret: string, processed: ProcessedEvents, queue: JobQueue) {
  return async function receive(request: Request): Promise<Response> {
    const rawBody = await request.text(); // verify the exact bytes that were signed
    try {
      verify(secret, request.headers, rawBody);
    } catch (error) {
      if (error instanceof WebhookVerificationError) return new Response(error.message, { status: 401 });
      throw error;
    }

    const eventId = request.headers.get("webhook-id")!;
    if (!(await processed.recordIfNew(eventId))) return new Response(null, { status: 204 }); // duplicate

    const event = JSON.parse(rawBody) as { type: string; data: unknown };
    await queue.enqueue({ eventId, type: event.type, data: event.data });
    return new Response(null, { status: 204 }); // acknowledge fast; process asynchronously
  };
}

// Usage in the store: ship the order once payment is confirmed.
declare const processedEvents: ProcessedEvents;
declare const jobs: JobQueue;
export const handlePaymentWebhook = createWebhookReceiver(
  process.env.PAYMENTS_WEBHOOK_SECRET ?? "",
  processedEvents,
  jobs,
);
```

Dos detalles evitan la mayoría de los bugs de webhooks en el mundo real. El receptor verifica el texto crudo, porque analizar y volver a serializar el JSON cambia los espacios en blanco y el orden de las claves y rompe la firma. Y el receptor confirma en cuanto el evento está encolado de forma segura; hacer el trabajo de envío en línea arriesgaría timeouts, que disparan reintentos, que causarían trabajo duplicado si faltara la eliminación de duplicados.

En un sistema real, registrar el ID del evento y encolar el trabajo debería ocurrir de forma atómica (o el consumidor debería volver a eliminar duplicados en el trabajador), para que una caída entre los dos pasos no pierda un evento.

## Cuándo usarlo

- Los consumidores externos necesitan reaccionar a los eventos casi en tiempo real: pagos liquidados, pushes a repositorios, tickets actualizados, documentos firmados.
- Los eventos son poco frecuentes comparados con la frecuencia con la que los consumidores consultarían de otro modo.
- Los consumidores son otras organizaciones que pueden ejecutar un endpoint HTTPS pero no se van a conectar a tu broker de mensajes.
- Quieres anunciar la terminación de una [Operación de larga duración](../operación-de-larga-duración/) sin que los clientes la consulten.
- Operas una plataforma donde las integraciones y la automatización (notificaciones de chat, builds de CI) son un argumento de venta.

## Cuándo no usarlo

- Los consumidores no pueden aceptar HTTP entrante, como las aplicaciones móviles, los clientes de navegador y los sistemas detrás de firewalls estrictos. Usa notificaciones push, server-sent events, o déjalos consultar.
- Ambos lados son tus propios servicios sobre la misma infraestructura. Un [Canal de publicación-suscripción](../canal-de-publicación-suscripción/) en tu broker da orden, repetición y contrapresión, que a los webhooks les faltan.
- Los consumidores necesitan un orden estricto o un historial completo que se pueda repetir. Los webhooks llegan fuera de orden y caducan después de agotar los reintentos; ofrece en su lugar, o además, una API de eventos que los consumidores puedan recorrer página por página.
- El volumen de eventos es muy alto (miles por segundo por consumidor). Una conexión de flujo o un feed por lotes es más barato para ambos lados que una petición HTTP por evento.
- El consumidor de todos modos solo volvería a obtener el recurso y la latencia no importa; un [Consumidor por sondeo](../consumidor-por-sondeo/) con solicitudes condicionales puede ser más simple de operar.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Notificación casi en tiempo real sin sondeo desperdiciado | Los consumidores deben ejecutar, asegurar y monitorizar un endpoint público |
| Funciona con cualquier pila HTTP, entre organizaciones | La entrega al menos una vez obliga al consumidor a eliminar duplicados |
| La carga del proveedor escala con los eventos, no con los consumidores por la tasa de sondeo | Sin garantía de orden; los eventos llegan tarde o fuera de orden |
| Es sencillo empezar a consumir | Los proveedores deben construir reintentos, firmas, logs y gestión de endpoints |
| Encaje natural con las integraciones y la automatización | Las peticiones salientes a URLs que proporcionan las personas usuarias son un riesgo de seguridad para el proveedor |

La tensión central está entre la simplicidad del transporte y la fuerza de las garantías. Los webhooks son atractivos porque son solo HTTP, pero HTTP simple no te da orden, ni repetición, ni contrapresión. Todo lo fiable de un buen sistema de webhooks se construye encima: bandejas de salida duraderas, reintentos, firmas, receptores idempotentes y una API de eventos para recuperar los eventos perdidos. Trata un webhook como un aviso para ir a ver, no como la fuente de verdad. Muchos consumidores robustos usan una carga delgada (tipo de evento e ID del recurso), y después obtienen el estado actual del recurso mediante la API, lo que esquiva tanto el problema del orden como el de los datos obsoletos.

## Notas de implementación

- **Protégete contra la falsificación de peticiones del lado del servidor.** Una URL que da el consumidor puede apuntar a tu red interna. Exige HTTPS, resuelve el host y rechaza las direcciones privadas, de loopback y link-local en el momento de entregar (no solo al registrar), y no sigas redirecciones. Consulta [server-side request forgery](https://en.wikipedia.org/wiki/Server-side_request_forgery).
- **Usa un secreto único por endpoint y admite la rotación.** Firma con el secreto antiguo y con el nuevo durante una ventana de rotación, y por eso el encabezado de firma puede contener varios valores.
- **Compara las firmas en tiempo constante.** `timingSafeEqual` evita filtrar cuántos bytes coincidieron.
- **Reintenta y después deshabilita.** Después de agotar el calendario de reintentos, aparta el evento (un [Canal de mensajes muertos](../canal-de-mensajes-muertos/) para las entregas), avísale a quien es dueño del endpoint y deshabilita los endpoints que fallan durante días.
- **Dales a los consumidores una forma de recuperarse.** Un log de entregas, un botón de «reenviar» y un endpoint para listar eventos permiten que los consumidores rellenen los huecos después de una caída.
- **Versiona las cargas.** Las cargas de los webhooks son parte de tu contrato; fíjalas a la versión de la API del consumidor, como se describe en [Versionado de API](../versionado-de-api/).
- **Mantén pequeñas las cargas.** Standard Webhooks recomienda cargas pequeñas; envía los datos grandes como un enlace.
- **Facilita las pruebas locales.** Ofrece un botón de evento de prueba, una CLI que reenvíe los eventos a localhost y una biblioteca de verificación publicada, porque los bugs de firma son el fallo de integración más común.
- **Conoce las alternativas estándar.** La recomendación WebSub del W3C estandariza la suscripción y la verificación para los feeds de contenido usando la misma idea de callback.

## Usos conocidos

- Stripe envía eventos firmados como `payment_intent.succeeded` a los endpoints registrados, con reintentos durante hasta tres días y un encabezado `Stripe-Signature`.
- Los webhooks de GitHub entregan eventos de repositorios, issues y pull requests, firmados con HMAC-SHA256 en el encabezado `X-Hub-Signature-256`.
- Los webhooks entrantes y salientes de Slack conectan los canales de chat con sistemas externos.
- Shopify, Twilio y muchas otras plataformas usan webhooks para los eventos de estado de pedidos, mensajes y llamadas.
- La especificación Standard Webhooks la usan los proveedores que adoptan sus encabezados y su esquema de firma, y ofrece bibliotecas de código abierto para la verificación en varios lenguajes.

## Patrones relacionados

- [Operación de larga duración](../operación-de-larga-duración/): los webhooks pueden anunciar que una operación terminó, reemplazando o complementando la consulta periódica.
- [Canal de publicación-suscripción](../canal-de-publicación-suscripción/): el equivalente de mensajería interna, con un broker en lugar de endpoints HTTP públicos.
- [Consumidor por sondeo](../consumidor-por-sondeo/): la alternativa basada en extraer que los webhooks reemplazan.
- [Receptor idempotente](../receptor-idempotente/): obligatorio del lado del consumidor porque la entrega es al menos una vez.
- [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/): cómo registra el proveedor los eventos de forma fiable junto con los cambios de estado.
- [Retroceso exponencial con fluctuación](../retroceso-exponencial-con-fluctuación/): el calendario de reintentos para las entregas fallidas.
- [Canal de mensajes muertos](../canal-de-mensajes-muertos/): a donde van las entregas después de agotar los reintentos.
- [Versionado de API](../versionado-de-api/): las formas de las cargas necesitan versionado igual que las respuestas.

## Referencias y lecturas adicionales

- Jeff Lindsay, «Web hooks to revolutionize the web», entrada de blog, 2007. La entrada que presentó el término.
- Standard Webhooks, «Standard Webhooks specification». <https://github.com/standard-webhooks/standard-webhooks/blob/main/spec/standard-webhooks.md>
- Sitio web de Standard Webhooks. <https://www.standardwebhooks.com/>
- Julien Genestoux y Aaron Parecki (editores), «WebSub», W3C Recommendation, 2018. <https://www.w3.org/TR/websub/>
- H. Krawczyk, M. Bellare y R. Canetti, «HMAC: Keyed-Hashing for Message Authentication», RFC 2104, IETF, 1997. <https://www.rfc-editor.org/rfc/rfc2104>
- Documentación de Stripe, «Webhooks». <https://docs.stripe.com/webhooks>
- GitHub Docs, «Webhooks documentation». <https://docs.github.com/en/webhooks>
- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. Contexto sobre publicación-suscripción, receptores idempotentes y entrega garantizada.
- Wikipedia, «Webhook». <https://en.wikipedia.org/wiki/Webhook>
