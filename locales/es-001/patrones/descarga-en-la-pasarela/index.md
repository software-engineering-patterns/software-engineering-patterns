---
title: Descarga en la pasarela
slug: descarga-en-la-pasarela
category: cloud
kind: pattern
summary: Saca de cada servicio los asuntos compartidos y especializados, como la terminación de TLS, la autenticación, la compresión y la limitación de tasa, y llévalos a una pasarela, para que los servicios puedan enfocarse en la lógica de negocio.
aliases:
  - Descarga en el borde
  - Descarga de TLS
  - Gateway Offloading
  - Edge offloading
  - TLS offloading
tags:
  - cloud
  - microservices
  - cross-cutting-concerns
  - operations
related:
  - pasarela-de-api
  - enrutamiento-en-la-pasarela
  - agregación-en-la-pasarela
  - sidecar
  - embajador
  - guardián
  - limitación-de-tasa
  - malla-de-servicios
---
# Descarga en la pasarela

## Resumen

La descarga en la pasarela toma funcionalidades que cada servicio de otro modo implementaría por su cuenta (certificados TLS, validación de tokens, compresión de respuestas, limitación de tasa, registro de solicitudes) y las ejecuta una sola vez, en una pasarela frente a los servicios. Los servicios reciben solicitudes que ya están descifradas, autenticadas y dentro de los límites. La configuración de esos asuntos vive en un solo lugar, a cargo de personas que se especializan en ellos.

## También conocido como

Descarga en el borde (edge offloading). Cuando solo se mueve el cifrado, se habla de descarga de TLS (TLS offloading) o de [terminación de TLS](https://en.wikipedia.org/wiki/TLS_termination_proxy), y la literatura más antigua la llama descarga de SSL (SSL offloading).

## Intención

Simplificar los servicios y reducir el código de infraestructura duplicado y propenso a errores delegando la funcionalidad transversal compartida a una pasarela que se gestiona como una sola unidad.

## Problema

Supón que una empresa de logística opera doce servicios detrás de su API pública: envíos, tarifas, etiquetas, recolecciones, rastreo, etcétera. Cada equipo construyó su servicio en el stack que le convenía: dos servicios en Node.js, varios en Java, uno en Go, uno en Python.

Cada uno termina TLS, así que cada uno necesita certificados. Cuando los certificados expiran, doce equipos corren a rotarlos, y un servicio se olvida y se cae un sábado. Cada servicio valida JSON Web Tokens (JWT), usando cinco bibliotecas distintas; una de ellas acepta tokens firmados con el algoritmo `none` por un valor por defecto desactualizado. La limitación de tasa existe en tres servicios, cada uno con una semántica distinta. La compresión está habilitada en algunos y en otros no. Cuando seguridad pregunta "¿qué servicios todavía aceptan TLS 1.0?", nadie puede responder sin leer doce configuraciones.

Nada de esto es la especialidad del equipo de envíos, y todo es idéntico en intención entre los servicios. Aun así, está implementado doce veces, de doce formas ligeramente distintas.

## Contexto y fuerzas

- **Los asuntos transversales son iguales en todos lados.** Cada servicio público necesita TLS, autenticación y límites de solicitudes, y las reglas deberían ser consistentes.
- **Las habilidades especializadas escasean.** Pocas personas desarrolladoras de un equipo de producto conocen los detalles de los cipher suites, la rotación de certificados o los casos límite de la validación de tokens.
- **La duplicación crea desviaciones.** Doce implementaciones divergirán en versión, configuración y corrección.
- **Los stacks políglotas dificultan las bibliotecas compartidas.** Una biblioteca solo ayuda a los servicios escritos en su lenguaje.
- **Centralizar crea acoplamiento.** Pon demasiado en la pasarela y cada cambio espera al equipo de la pasarela.
- **Las fronteras de confianza se mueven.** Una vez que TLS termina en la pasarela, el tráfico detrás de ella va en claro a menos que lo vuelvas a cifrar, y los servicios deben confiar en lo que la pasarela les dice.

## Solución

Elige los asuntos que de verdad son compartidos y técnicos, e impleméntalos en la pasarela en lugar de en los servicios:

- **Terminación de TLS**: la pasarela guarda los certificados, negocia el cifrado con los clientes y reenvía el tráfico a los servicios por una red privada (volviéndolo a cifrar cuando la política lo exige).
- **Autenticación**: la pasarela valida los tokens contra las llaves del proveedor de identidad y les pasa la identidad verificada a los servicios como encabezados de confianza o como un token interno recién emitido.
- **Limitación de tasa y cuotas**: los límites por cliente o por llave se imponen antes de que las solicitudes lleguen a cualquier servicio.
- **Compresión y caché**: la compresión de las respuestas y la caché de las respuestas públicas que se pueden guardar.
- **Observabilidad**: registros de acceso, IDs de solicitud y métricas de cada solicitud, en un solo formato.
- **Traducción de protocolos**: HTTP/2 o HTTP/3 hacia los clientes, HTTP/1.1 o gRPC hacia los servicios.

Los participantes son:

- **Clientes**, que ven un borde consistente.
- **Pasarela de descarga**, un proxy inverso o una pasarela de API configurada con las políticas compartidas.
- **Servicios**, que confían en la pasarela y reciben solicitudes normalizadas y revisadas de antemano.
- **Equipo de plataforma**, que es dueño de la configuración de la pasarela como un producto.

Lo que se queda en los servicios es todo lo que depende del significado de negocio. La pasarela puede revisar que un token es válido y tiene el alcance `shipments:write`. Solo el servicio de envíos puede decidir si este cliente puede cancelar este envío en particular.

## Estructura

```mermaid
flowchart LR
    C[Clients] -->|HTTPS, JWT| G
    subgraph G[Offloading gateway]
      direction TB
      T[TLS termination] --> A[Token validation]
      A --> RL[Rate limiting]
      RL --> L[Logging, request IDs]
    end
    G -->|internal network,<br/>verified identity headers| S1[Shipments]
    G --> S2[Rates]
    G --> S3[Tracking]
```

Cada solicitud pasa en orden por el pipeline de asuntos compartidos de la pasarela. Una solicitud que falla cualquier paso se rechaza en el borde. Una que pasa llega al servicio descifrada, autenticada, contada y etiquetada con un ID de solicitud. Los servicios no contienen nada de ese código; leen un pequeño conjunto de encabezados que la pasarela garantiza.

## Ejemplo

La descarga normalmente es configuración en un proxy inverso, no código de aplicación. Aun así, el lado de la aplicación cambia de una forma ilustrativa: los servicios dejan su propio manejo de tokens y leen una identidad verificada de la pasarela. El bosquejo de abajo muestra un pipeline de pasarela mínimo en TypeScript construido con middleware componible, y luego un servicio que depende de él.

```typescript
type Handler = (request: Request) => Promise<Response>;
type Middleware = (next: Handler) => Handler;

const compose = (...layers: Middleware[]) => (final: Handler): Handler =>
  layers.reduceRight((next, layer) => layer(next), final);

interface VerifiedToken { sub: string; tenant: string; scopes: string[] }
declare function verifyJwt(token: string): Promise<VerifiedToken | null>; // checks signature, issuer, audience, expiry

const requestId: Middleware = (next) => async (request) => {
  const id = crypto.randomUUID();
  const headers = new Headers(request.headers);
  headers.set("x-request-id", id);
  const upstream = await next(new Request(request, { headers }));
  const response = new Response(upstream.body, upstream); // fetched headers are immutable, so copy
  response.headers.set("x-request-id", id);
  return response;
};

const authenticate: Middleware = (next) => async (request) => {
  const header = request.headers.get("authorization");
  const token = header?.startsWith("Bearer ") ? await verifyJwt(header.slice(7)) : null;
  if (!token) return new Response("unauthorized", { status: 401, headers: { "www-authenticate": "Bearer" } });

  const headers = new Headers(request.headers);
  headers.delete("authorization");
  for (const name of [...headers.keys()]) if (name.startsWith("x-auth-")) headers.delete(name); // never trust client copies
  headers.set("x-auth-subject", token.sub);
  headers.set("x-auth-tenant", token.tenant);
  headers.set("x-auth-scopes", token.scopes.join(" "));
  return next(new Request(request, { headers }));
};

function rateLimit(limitPerMinute: number): Middleware {
  const windows = new Map<string, { start: number; count: number }>();
  return (next) => async (request) => {
    const key = request.headers.get("x-auth-tenant") ?? "anonymous";
    const now = Date.now();
    const window = windows.get(key);
    if (!window || now - window.start >= 60_000) windows.set(key, { start: now, count: 1 });
    else if (++window.count > limitPerMinute) {
      const retryAfter = Math.ceil((window.start + 60_000 - now) / 1000);
      return new Response("too many requests", { status: 429, headers: { "retry-after": String(retryAfter) } });
    }
    return next(request);
  };
}

const forwardTo = (baseUrl: string): Handler => async (request) => {
  const url = new URL(request.url);
  return fetch(new URL(url.pathname + url.search, baseUrl), {
    method: request.method,
    headers: request.headers,
    body: request.body,
    duplex: "half", // required by Node.js when streaming a request body
  } as RequestInit);
};

export const shipmentsEdge = compose(requestId, authenticate, rateLimit(600))(forwardTo("http://shipments.internal:8080"));
```

El servicio de envíos ahora no contiene ninguna biblioteca de JWT ni ningún certificado. Lee la identidad que verificó la pasarela:

```typescript
interface Identity { subject: string; tenant: string; scopes: Set<string> }

function identityFrom(request: Request): Identity {
  const subject = request.headers.get("x-auth-subject");
  const tenant = request.headers.get("x-auth-tenant");
  if (!subject || !tenant) throw new Error("request did not come through the gateway");
  return { subject, tenant, scopes: new Set((request.headers.get("x-auth-scopes") ?? "").split(" ")) };
}

declare const shipments: { cancel(tenant: string, shipmentId: string, by: string): Promise<"canceled" | "too-late"> };

export async function cancelShipment(request: Request, shipmentId: string): Promise<Response> {
  const identity = identityFrom(request);
  if (!identity.scopes.has("shipments:write")) return new Response("forbidden", { status: 403 });
  // Business authorization stays here: only the service knows whether cancellation is still possible.
  const outcome = await shipments.cancel(identity.tenant, shipmentId, identity.subject);
  return outcome === "canceled" ? new Response(null, { status: 204 }) : new Response("already dispatched", { status: 409 });
}
```

El limitador de tasa en memoria funciona solo para una instancia de la pasarela; una flota necesita un almacén de contadores compartido o un producto de pasarela con límites distribuidos. En producción expresarías casi todo el primer listado como configuración en Envoy, NGINX, una pasarela de API administrada o una implementación de la Kubernetes Gateway API. La parte importante es el contrato: la pasarela quita los encabezados `x-auth-*` que manda el cliente, fija los suyos, y la red asegura que los servicios solo se puedan alcanzar a través de la pasarela.

## Cuándo usarlo

- Varios servicios necesitan la misma capacidad técnica (TLS, validación de tokens, límites de tasa, compresión) y quieres una sola implementación consistente.
- La gestión de certificados y otra configuración de seguridad deberían estar a cargo de especialistas en lugar de repetirse en cada equipo de producto.
- Operas servicios en varios lenguajes, así que una biblioteca compartida no puede cubrirlos a todos.
- Necesitas funcionalidades en el borde que algunos servicios no pueden proporcionar en absoluto, como HTTP/3 hacia los clientes o servicios heredados que solo hablan HTTP simple.
- Necesitas aplicar un cambio de política (deshabilitar una versión vieja de TLS, rotar una llave de firma) en todos los servicios a la vez.

## Cuándo no usarlo

- Para las reglas de negocio o la autorización de dominio. "¿Puede este cliente cancelar este envío?" pertenece al servicio; moverlo a la pasarela acopla la pasarela a cada dominio.
- Cuando tienes uno o dos servicios y una plataforma administrada que ya termina TLS por ti. El componente extra todavía no vale la pena.
- Cuando la regulación o una [Arquitectura de confianza cero](../arquitectura-de-confianza-cero/) exigen cifrado y autenticación de punta a punta en cada salto. Todavía puedes descargar en el borde, pero los servicios también deben verificar; considera una [Malla de servicios](../malla-de-servicios/) con TLS mutuo.
- Cuando el equipo de la pasarela no puede seguir el ritmo de las solicitudes de cambio. Si cada ruta o política nueva espera semanas, los equipos van a rodear la pasarela, y tendrás lo peor de ambos mundos.
- Para asuntos por instancia que conviene colocar junto a cada servicio, como los reintentos locales a una base de datos. Usa un [Sidecar](../sidecar/) o un [Embajador](../embajador/) en su lugar.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Una implementación de cada asunto compartido, configurada de forma consistente | La pasarela se vuelve infraestructura crítica y un posible punto único de falla |
| Los servicios son más pequeños y se enfocan en el dominio | Los servicios deben confiar en la pasarela, y la red debe impedir que se rodee |
| Especialistas a cargo de la configuración sensible para la seguridad | La propiedad compartida puede frenar a los equipos que necesitan cambios en la pasarela |
| Funciona entre lenguajes y frameworks | El salto extra agrega latencia y un lugar donde una mala configuración afecta todo |
| Los cambios de política se despliegan en todos lados a la vez | El tráfico detrás de la pasarela va sin cifrar a menos que se vuelva a cifrar |

La tensión central es la centralización contra la autonomía. Centralizar los asuntos técnicos elimina la duplicación y los hace más correctos, porque los expertos mantienen una sola copia. Centralizar demasiado convierte la pasarela en una dependencia compartida con la que cada equipo debe negociar. Traza la línea en el significado: descarga lo que es idéntico para cada servicio e independiente del dominio, y conserva todo lo que requiere saber qué es un pedido o un envío.

## Notas de implementación

- **Impide que se rodee.** Los servicios que confían en los encabezados de la pasarela deben ser inalcanzables excepto a través de la pasarela. Usa redes privadas, políticas de red o TLS mutuo entre la pasarela y los servicios.
- **Quita antes de fijar.** Elimina cualquier copia de los encabezados de confianza enviada por el cliente, luego agrega los tuyos. Olvidarlo permite que un cliente reclame cualquier identidad.
- **Prefiere tokens internos firmados para garantías fuertes.** En lugar de encabezados simples, la pasarela puede emitir un token interno de vida corta que los servicios verifican de forma barata, lo que resiste mejor una exposición accidental.
- **Ejecuta la pasarela de forma redundante.** Varias instancias, revisiones de salud y margen de capacidad, porque cada solicitud depende de ella. La limitación de tasa distribuida necesita un almacén compartido o un presupuesto aproximado por instancia.
- **Trata la configuración como código.** Versiona la configuración de la pasarela, revísala, pruébala en un entorno de staging y despliégala gradualmente.
- **Mantén consistente la observabilidad.** Emite IDs de solicitud y W3C Trace Context en la pasarela para que los registros de los servicios puedan correlacionarse.
- **Conoce dónde termina la descarga.** La descarga en el borde maneja el tráfico norte-sur (de los clientes a los servicios). El tráfico este-oeste entre servicios necesita sus propios controles, a menudo una [Malla de servicios](../malla-de-servicios/).

## Usos conocidos

- Los proxies inversos como NGINX, HAProxy y Envoy se despliegan ampliamente para la terminación de TLS, la compresión y la limitación de tasa frente a los servidores de aplicaciones.
- Las pasarelas administradas como Azure Application Gateway, Azure API Management, Amazon API Gateway y API Gateway de Google Cloud descargan TLS, la validación de tokens y las cuotas.
- Los Ingress controllers de Kubernetes y las implementaciones de la Kubernetes Gateway API terminan TLS para los servicios del clúster, a menudo con certificados emitidos automáticamente por cert-manager.
- Las redes de distribución de contenido descargan TLS, la caché y la compresión en el borde de la red.

## Patrones relacionados

- [Pasarela de API](../pasarela-de-api/): el componente que normalmente hospeda los asuntos descargados, junto con el enrutamiento y la agregación.
- [Enrutamiento en la pasarela](../enrutamiento-en-la-pasarela/): dirige las solicitudes a los servicios; a menudo se configura en la misma pasarela que la descarga.
- [Agregación en la pasarela](../agregación-en-la-pasarela/): combina varias llamadas al backend; una responsabilidad separada que la misma pasarela puede asumir.
- [Sidecar](../sidecar/): descarga los asuntos transversales por instancia de servicio en lugar de en un borde central.
- [Embajador](../embajador/): un ayudante fuera del proceso para las llamadas salientes de un servicio; el primo del lado del cliente de la descarga.
- [Guardián](../guardián/): aísla la validación en un host separado por seguridad, mientras que la descarga centraliza los asuntos por simplicidad.
- [Limitación de tasa](../limitación-de-tasa/): uno de los asuntos que más comúnmente se descargan.
- [Malla de servicios](../malla-de-servicios/): extiende la descarga al tráfico entre servicios con TLS mutuo y políticas en todos lados.

## Referencias y lecturas adicionales

- Microsoft, "Gateway Offloading pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/gateway-offloading>
- Microsoft, "Sidecar pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/sidecar>
- Chris Richardson, "Pattern: API Gateway / Backends for Frontends", microservices.io. <https://microservices.io/patterns/apigateway.html>
- Sam Newman, *Building Microservices*, 2.ª edición, O'Reilly, 2021.
- E. Rescorla, "The Transport Layer Security (TLS) Protocol Version 1.3", RFC 8446, IETF, 2018. <https://www.rfc-editor.org/rfc/rfc8446>
- M. Jones, J. Bradley y N. Sakimura, "JSON Web Token (JWT)", RFC 7519, IETF, 2015. <https://www.rfc-editor.org/rfc/rfc7519>
- Kubernetes, documentación de "Gateway API". <https://gateway-api.sigs.k8s.io/>
- Documentación de Envoy Proxy. <https://www.envoyproxy.io/docs>
- Wikipedia, "Reverse proxy". <https://en.wikipedia.org/wiki/Reverse_proxy>
