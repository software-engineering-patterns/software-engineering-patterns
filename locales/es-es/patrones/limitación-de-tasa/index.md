---
title: Limitación de tasa
slug: limitación-de-tasa
category: resilience
kind: pattern
summary: Limita cuántas solicitudes puede hacer cada cliente en un periodo dado, según una política declarada, y rechaza o retrasa el excedente.
aliases:
  - Limitador de tasa
  - Cuota de solicitudes
  - Rate Limiting
  - Rate limiter
  - Request quota
tags:
  - fault-tolerance
  - api-design
  - multi-tenancy
  - traffic-management
related:
  - estrangulamiento
  - descarte-de-carga
  - retroceso-exponencial-con-fluctuación
  - pasarela-de-api
  - mamparo
  - reintento
  - contrapresión
  - nivelación-de-carga-basada-en-colas
---
# Limitación de tasa

## Resumen

La limitación de tasa hace cumplir una política fija sobre con qué frecuencia puede hacer algo un cliente: 100 solicitudes por segundo por clave de API, 5 intentos de inicio de sesión por minuto por cuenta, 1000 correos por día por inquilino. Las solicitudes dentro del límite pasan; el excedente se rechaza (normalmente con `429 Too Many Requests`) o se retrasa. El límite es un contrato decidido de antemano, no una reacción a lo ocupado que está el sistema en este momento, y eso es lo que lo separa del [Estrangulamiento](../estrangulamiento/).

## También conocido como

Limitador de tasa (rate limiter), cuota de solicitudes (request quota), cuota de API. La variante del lado del cliente, en la que quien llama limita su propia tasa saliente para mantenerse por debajo de la cuota de otra persona, a veces se describe por separado, como en el «Rate Limiting pattern» del Azure Architecture Center.

## Intención

Proteger un servicio compartido para que ningún cliente individual lo monopolice, mantener un uso justo entre clientes, hacer cumplir los límites comerciales o de prevención de abuso, y darles a los clientes un contrato predecible y documentado sobre cuánto pueden enviar.

## Problema

Operas una API pública para una plataforma de envíos. La mayoría de los clientes envían unas cuantas solicitudes por segundo para crear guías y hacer el seguimiento de paquetes. Un lunes, la nueva integración de un cliente tiene un error: en cada webhook vuelve a obtener sus 40 000 envíos abiertos, y lo hace desde 30 procesos worker en paralelo. En minutos está enviando 3000 solicitudes por segundo, más que todos los demás clientes juntos.

Tu API no está caída, pero su base de datos está al 95 por ciento de CPU, la latencia se triplica para todos, y la impresión de guías de tu cliente minorista más grande se detiene en la planta de un almacén ocupado. Mientras tanto, un ataque de relleno de credenciales prueba miles de contraseñas por minuto contra el extremo de inicio de sesión, y una persona usuaria del plan gratuito está haciendo scraping del extremo de seguimiento para revender los datos.

Agregar servidores trataría el síntoma y te cobraría por el privilegio. El problema real es que nada dice cuánto puede usar cada cliente, así que el cliente más pesado gana y todos los demás pierden.

## Contexto y fuerzas

- **La capacidad es compartida.** Cada cliente consume de los mismos servidores, bases de datos y cuotas posteriores.
- **Los clientes son desiguales y a veces hostiles.** Los errores, los procesos por lotes agresivos, los scrapers y los atacantes parecen todos «más solicitudes».
- **Las ráfagas son normales.** Un cliente legítimo puede enviar 50 solicitudes en un segundo y luego nada durante un minuto. Castigar todas las ráfagas molesta a los buenos clientes.
- **Los límites son parte del producto.** Los niveles, los precios y los acuerdos de nivel de servicio a menudo se expresan como tasas.
- **Hacerlos cumplir debe ser barato.** El limitador se ejecuta en cada solicitud, así que no puede costar más que el trabajo que protege.
- **Hacerlos cumplir de forma distribuida es aproximado.** Con muchos servidores de API, un recuento global preciso necesita estado compartido, lo que agrega latencia y una nueva dependencia.
- **Los clientes necesitan adaptarse.** Un rechazo escueto sin información lleva a reintentos a ciegas.

## Solución

Identifica al cliente, busca el límite que le aplica y revisa la solicitud contra un contador que represente el uso reciente. Si la solicitud cabe, regístrala y déjala pasar. Si no, recházala con una señal clara, o retenla hasta que quepa.

Elige un algoritmo de recuento:

- **Ventana fija**: cuenta las solicitudes por intervalo de calendario (por minuto). Simple, pero permite hasta el doble del límite a través del límite de una ventana.
- **Registro de ventana deslizante**: guarda la marca de tiempo de cada solicitud y cuenta las que caen dentro del último intervalo. Exacto, pero la memoria crece con el límite.
- **Contador de ventana deslizante**: mezcla la ventana fija actual y la anterior según la fracción transcurrida. Una buena aproximación con memoria constante.
- **[Token bucket](https://en.wikipedia.org/wiki/Token_bucket)**: una cubeta contiene hasta *capacity* tokens y se rellena a *rate* tokens por segundo; cada solicitud gasta uno. Permite ráfagas de hasta la capacidad y una tasa sostenida igual a la tasa de rellenado. La opción más común para las APIs.
- **[Leaky bucket](https://en.wikipedia.org/wiki/Leaky_bucket)**: las solicitudes entran a una cola que se vacía a una tasa fija. Suaviza la salida por completo, a costa de un retraso por encolamiento. El algoritmo genérico de tasa de celdas (GCRA) implementa la misma idea sin una cola, registrando una hora de llegada teórica.

Los participantes son:

- **Identidad del cliente**: la clave a la que aplica el límite (clave de API, persona usuaria, inquilino, dirección IP, o una combinación con el extremo).
- **Política**: los límites por clave, a menudo por niveles, a menudo varios a la vez (por segundo y por día).
- **Estado del limitador**: contadores o cubetas, en memoria o en un almacén compartido.
- **Punto de aplicación**: una [Pasarela de API](../pasarela-de-api/), un proxy o un middleware que revisa cada solicitud.
- **Respuesta de rechazo**: `429 Too Many Requests` con `Retry-After` y encabezados de límite, definidos en el RFC 6585 y el RFC 9110.

## Estructura

```mermaid
sequenceDiagram
    participant C as Client
    participant G as Enforcement point
    participant L as Limiter state
    participant A as API handler
    C->>G: request (API key)
    G->>L: take 1 token for key
    alt tokens available
        L-->>G: allowed, 41 left
        G->>A: forward
        A-->>C: 200 OK, RateLimit headers
    else bucket empty
        L-->>G: denied, retry in 350 ms
        G-->>C: 429 Too Many Requests, Retry-After: 1
    end
```

El punto de aplicación identifica al cliente, le pregunta al limitador si la solicitud cabe, y la reenvía o la rechaza antes de que ocurra cualquier trabajo caro. De cualquier forma, la respuesta le dice al cliente dónde está parado, así que un cliente que se porta bien puede bajar la velocidad antes de chocar con la pared.

## Ejemplo

El limitador de abajo es un token bucket por clave, con rellenado perezoso (sin temporizadores), un reloj inyectable y un resultado que lleva todo lo que la capa HTTP necesita para sus encabezados.

```typescript
export interface RateLimitPolicy {
  capacity: number;        // maximum burst
  refillPerSecond: number; // sustained rate
}

export interface RateLimitDecision {
  allowed: boolean;
  remaining: number;
  retryAfterMs: number;
  limit: number;
}

interface Bucket {
  tokens: number;
  updatedAt: number;
}

export class TokenBucketLimiter {
  private readonly buckets = new Map<string, Bucket>();

  constructor(private readonly now: () => number = Date.now) {}

  take(key: string, policy: RateLimitPolicy, cost = 1): RateLimitDecision {
    const now = this.now();
    const bucket = this.buckets.get(key) ?? { tokens: policy.capacity, updatedAt: now };

    const elapsedSeconds = (now - bucket.updatedAt) / 1000;
    bucket.tokens = Math.min(policy.capacity, bucket.tokens + elapsedSeconds * policy.refillPerSecond);
    bucket.updatedAt = now;
    this.buckets.set(key, bucket);

    if (bucket.tokens >= cost) {
      bucket.tokens -= cost;
      return { allowed: true, remaining: Math.floor(bucket.tokens), retryAfterMs: 0, limit: policy.capacity };
    }
    const deficit = cost - bucket.tokens;
    return {
      allowed: false,
      remaining: 0,
      retryAfterMs: Math.ceil((deficit / policy.refillPerSecond) * 1000),
      limit: policy.capacity,
    };
  }

  /** Drop buckets that have been full for a while, to bound memory. */
  sweep(idleMs: number): void {
    const cutoff = this.now() - idleMs;
    for (const [key, bucket] of this.buckets) {
      if (bucket.updatedAt < cutoff) this.buckets.delete(key);
    }
  }
}
```

La API de envíos aplica límites por niveles por clave de API, más un límite mucho más estricto sobre los intentos de inicio de sesión por cuenta, usando los objetos `Request` y `Response` estándar de la Fetch API para que el manejador se ejecute en cualquier entorno de ejecución moderno de servidor JavaScript.

```typescript
type Tier = "free" | "standard" | "enterprise";

const TIER_POLICIES: Record<Tier, RateLimitPolicy> = {
  free: { capacity: 20, refillPerSecond: 2 },
  standard: { capacity: 100, refillPerSecond: 25 },
  enterprise: { capacity: 500, refillPerSecond: 200 },
};
const LOGIN_POLICY: RateLimitPolicy = { capacity: 5, refillPerSecond: 5 / 60 }; // 5 per minute

declare function lookupApiKey(key: string): Promise<{ accountId: string; tier: Tier } | undefined>;
declare function routeRequest(request: Request, accountId: string): Promise<Response>;

const limiter = new TokenBucketLimiter();
setInterval(() => limiter.sweep(10 * 60_000), 60_000);

function tooManyRequests(decision: RateLimitDecision): Response {
  return new Response(JSON.stringify({ error: "rate_limited", retryAfterMs: decision.retryAfterMs }), {
    status: 429,
    headers: {
      "content-type": "application/json",
      "retry-after": String(Math.ceil(decision.retryAfterMs / 1000)),
      "x-ratelimit-limit": String(decision.limit),
      "x-ratelimit-remaining": "0",
    },
  });
}

export async function handle(request: Request): Promise<Response> {
  const url = new URL(request.url);

  if (url.pathname === "/v1/login" && request.method === "POST") {
    const { email } = (await request.clone().json()) as { email: string };
    const decision = limiter.take(`login:${email.toLowerCase()}`, LOGIN_POLICY);
    if (!decision.allowed) return tooManyRequests(decision);
    return routeRequest(request, "anonymous");
  }

  const apiKey = request.headers.get("authorization")?.replace(/^Bearer /, "");
  const account = apiKey ? await lookupApiKey(apiKey) : undefined;
  if (!account) return new Response("unauthorized", { status: 401 });

  // Bulk endpoints cost more tokens than single lookups.
  const cost = url.pathname.startsWith("/v1/shipments/bulk") ? 10 : 1;
  const decision = limiter.take(`key:${account.accountId}`, TIER_POLICIES[account.tier], cost);
  if (!decision.allowed) return tooManyRequests(decision);

  const upstream = await routeRequest(request, account.accountId);
  const response = new Response(upstream.body, upstream); // copy so headers are mutable
  response.headers.set("x-ratelimit-limit", String(decision.limit));
  response.headers.set("x-ratelimit-remaining", String(decision.remaining));
  return response;
}
```

La integración con error del problema ahora recibe sus primeras 100 solicitudes y luego unas constantes 25 por segundo, y cada otra solicitud se responde con un `429` barato. Los demás clientes no ven ningún cambio. Cobrar 10 tokens por las llamadas masivas mantiene el límite significativo cuando una solicitud hace diez veces más trabajo.

El mapa en memoria funciona para una sola instancia. Con varios servidores de API detrás de un balanceador de carga, conserva límites por instancia (dividiendo la política entre el número de instancias, lo que es aproximado pero no necesita coordinación) o mueve la cubeta a un almacén compartido como Redis y actualízala de forma atómica con un script. Muchos equipos combinan ambas cosas: un limitador local para una protección rápida y uno compartido para la cuota contractual.

## Cuándo usarlo

- APIs públicas o de socios, donde los clientes están fuera de tu control y los límites son parte del contrato.
- Servicios multiinquilino, para evitar que un inquilino consuma la capacidad pensada para todos.
- Extremos propensos al abuso: inicio de sesión, restablecimiento de contraseña, registro, búsqueda, cualquier cosa que envíe correos o SMS.
- Las llamadas que haces a la API con limitación de tasa de otra organización, donde un limitador del lado del cliente te mantiene por debajo de su cuota en lugar de descubrirla mediante respuestas `429`.
- Operaciones caras que necesitan un presupuesto por persona usuaria, como la generación de informes o la inferencia de IA.

## Cuándo no usarlo

- Como tu única protección contra la sobrecarga. Un límite por cliente no impide que muchos clientes que se portan bien excedan juntos la capacidad; eso pide [Estrangulamiento](../estrangulamiento/) o [Descarte de carga](../descarte-de-carga/).
- Para limitar cuántas solicitudes están en vuelo a la vez contra una dependencia lenta. Ese es un problema de concurrencia; usa un [Mamparo](../mamparo/).
- Llamadas internas entre servicios con quienes llaman de confianza y bien dimensionados, donde los límites causan sobre todo interrupciones sorpresa durante picos legítimos.
- Cuando no puedes identificar a los clientes de forma fiable. Limitar solo por dirección IP castiga a todos los que están detrás de una dirección compartida corporativa o de un operador móvil.
- Cuando el trabajo simplemente puede esperar. La [Nivelación de carga basada en colas](../nivelación-de-carga-basada-en-colas/) absorbe las ráfagas sin rechazar nada.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Evita que cualquier cliente individual monopolice la capacidad | Rechaza tráfico legítimo durante ráfagas genuinas si los límites son estrechos |
| Hace el uso justo y predecible entre inquilinos | Los límites globales precisos necesitan estado compartido y agregan latencia |
| Los rechazos baratos protegen a los backends caros | Los clientes deben gestionar `429` correctamente, y muchos no lo hacen |
| Admite niveles de producto y prevención de abuso | Elegir la clave de identidad es difícil (IP, persona usuaria, inquilino, extremo) |
| Les da a los clientes un contrato documentado y que se puede probar | Los límites estáticos no se adaptan cuando el sistema está sano o en problemas |

La tensión central está entre la equidad y la flexibilidad. Un límite de tasa trata igual a un cliente si tus servidores están inactivos o en llamas, lo que lo hace predecible y fácil de documentar, y también significa que rechaza solicitudes que podrías haber atendido a las 3 a. m. y admite solicitudes que no te puedes permitir durante un incidente. Por eso la limitación de tasa normalmente se combina con mecanismos conscientes de la carga: el límite de tasa protege a los inquilinos entre sí, y el estrangulamiento o el descarte de carga protegen al sistema de todos.

## Notas de implementación

- **Devuelve encabezados útiles.** Envía `Retry-After` en cada `429`, y los encabezados de restante y de límite en cada respuesta. El borrador «RateLimit header fields for HTTP» del grupo de trabajo HTTPAPI del IETF los estandariza; muchas APIs usan hoy variantes `X-RateLimit-*`.
- **Apila límites.** Combina un límite de ráfaga de ventana corta (por segundo) con una cuota de ventana larga (por día), y un límite global por extremo como respaldo.
- **Falla abierto o cerrado a propósito.** Si el almacén compartido del limitador es inalcanzable, decide si permitir el tráfico (arriesgando la sobrecarga) o negarlo (causando una interrupción). La mayoría de las APIs fallan abiertas con un limitador local de respaldo.
- **Cuenta el coste, no solo las solicitudes.** Pondera los extremos caros, o mide por filas devueltas o tiempo de cómputo.
- **Limita antes del trabajo caro.** Autentica de forma barata y limita pronto, idealmente en la pasarela, para que las solicitudes rechazadas no cuesten casi nada.
- **Cuidado con los efectos del reloj y de los límites de ventana.** Las ventanas fijas permiten ráfagas dobles en los límites; usa token buckets o ventanas deslizantes cuando eso importe.
- **Ayuda a los clientes.** Documenta los límites, y recomienda el [Retroceso exponencial con fluctuación](../retroceso-exponencial-con-fluctuación/) y el [Reintento](../reintento/) ante un `429`, respetando `Retry-After`.
- **Prueba con un reloj inyectado.** El parámetro `now` del ejemplo permite que las pruebas adelanten el tiempo y revisen el rellenado con exactitud.

## Usos conocidos

- Stripe usa varias capas de limitadores en su API, incluidos limitadores de tasa de solicitudes y limitadores de solicitudes concurrentes, descritos en su blog de ingeniería.
- La API REST de GitHub hace cumplir límites por hora por persona usuaria y por app, y los notifica en encabezados de respuesta.
- El módulo `limit_req` de NGINX implementa limitación de leaky bucket por clave.
- Envoy admite limitación de tasa local y global, esta última mediante un servicio externo de limitación de tasa.
- Amazon API Gateway aplica estrangulamiento de token bucket por cuenta, etapa y plan de uso.

## Patrones relacionados

- [Estrangulamiento](../estrangulamiento/): se adapta a la carga y la capacidad actuales; la limitación de tasa hace cumplir una política fija por cliente sin importar la carga.
- [Descarte de carga](../descarte-de-carga/): descarta trabajo cuando el propio servidor está sobrecargado, sin importar quién lo envió.
- [Retroceso exponencial con fluctuación](../retroceso-exponencial-con-fluctuación/): cómo deberían responder los clientes a un `429`.
- [Pasarela de API](../pasarela-de-api/): el punto de aplicación habitual de los límites de tasa de una API.
- [Mamparo](../mamparo/): limita la concurrencia en lugar de la tasa.
- [Reintento](../reintento/): los clientes reintentan las solicitudes limitadas, idealmente solo después de `Retry-After`.
- [Contrapresión](../contrapresión/): permite que un consumidor les pida a los productores que bajen la velocidad, una alternativa cooperativa dentro de un sistema.
- [Nivelación de carga basada en colas](../nivelación-de-carga-basada-en-colas/): absorbe las ráfagas en una cola en lugar de rechazarlas.

## Referencias y lecturas adicionales

- Microsoft, «Rate Limiting pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/rate-limiting-pattern>
- Paul Tarjan, «Scaling your API with rate limiters», blog de Stripe, 2017. <https://stripe.com/blog/rate-limiters>
- Mark Nottingham y Roy T. Fielding, «Additional HTTP Status Codes», RFC 6585, IETF, 2012. Define `429 Too Many Requests`. <https://www.rfc-editor.org/rfc/rfc6585>
- Roy T. Fielding, Mark Nottingham y Julian Reschke (editores), «HTTP Semantics», RFC 9110, IETF, 2022. Define `Retry-After`. <https://www.rfc-editor.org/rfc/rfc9110>
- IETF HTTPAPI Working Group, «RateLimit header fields for HTTP», Internet-Draft. <https://datatracker.ietf.org/doc/draft-ietf-httpapi-ratelimit-headers/>
- Amazon Builders' Library, «Fairness in multi-tenant systems». <https://aws.amazon.com/builders-library/fairness-in-multi-tenant-systems/>
- Documentación de NGINX, «Module ngx_http_limit_req_module». <https://nginx.org/en/docs/http/ngx_http_limit_req_module.html>
- GitHub Docs, «Rate limits for the REST API». <https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api>
- Documentación de Envoy, «Global rate limiting». <https://www.envoyproxy.io/docs/envoy/latest/intro/arch_overview/other_features/global_rate_limiting>
- Wikipedia, «Rate limiting». <https://en.wikipedia.org/wiki/Rate_limiting>
