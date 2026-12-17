---
title: Token de acceso
slug: token-de-acceso
category: microservices
kind: pattern
summary: Haz que el borde autentique cada solicitud una sola vez y pase a los servicios posteriores un token firmado que describe a quien llama, para que lo verifiquen y tomen sus propias decisiones de autorización.
aliases:
  - Propagación de token bearer
  - Propagación de identidad
  - Access Token
  - Bearer Token Propagation
  - Identity Propagation
tags:
  - microservices
  - security
  - authentication
  - authorization
related:
  - pasarela-de-api
  - identidad-federada
  - descarga-en-la-pasarela
  - guardián
  - clave-de-valet
  - chasis-de-microservicios
  - malla-de-servicios
---
# Token de acceso

## Resumen

En el patrón de token de acceso, la [Pasarela de API](../pasarela-de-api/) autentica al cliente y luego pasa un [token de acceso](https://en.wikipedia.org/wiki/Access_token) con cada solicitud que reenvía. El token, típicamente un [JSON Web Token](https://en.wikipedia.org/wiki/JSON_Web_Token) (JWT) firmado, dice quién es quien llama y qué puede hacer. Cada servicio verifica el token de forma local y toma sus propias decisiones de autorización, sin llamar de vuelta a un servicio de identidad en cada solicitud.

## También conocido como

Propagación de token bearer (Bearer Token Propagation), propagación de identidad (Identity Propagation). En el vocabulario de OAuth 2.0, los servicios actúan como servidores de recursos que validan tokens de acceso.

## Intención

Decirle de forma segura a cada servicio en el camino de una solicitud quién es quien llamó originalmente, para que cada servicio pueda imponer sus propias reglas de acceso, mientras que la autenticación en sí ocurre una sola vez, en el borde.

## Problema

Una clienta abre tu app móvil y pide el pedido 8841. La solicitud entra por la pasarela de API y llega al servicio de Pedidos, que llama al servicio de Pagos para mostrar el cargo. Cada uno de esos servicios tiene sus propias reglas de acceso. El servicio de Pedidos solo debe devolver los pedidos que le pertenecen a la clienta, a menos que quien llama sea una persona agente de soporte. El servicio de Pagos nunca debe revelar los datos completos de la tarjeta a nadie salvo al back office de facturación.

En un monolito, un objeto de sesión en memoria le decía a cada módulo quién era la persona usuaria. Ahora no hay memoria compartida. Podrías dejar que cada servicio autentique por sí mismo a la persona usuaria, pero entonces cada uno necesita las credenciales o el almacén de sesiones de la persona usuaria, y una contraseña o una cookie de sesión termina fluyendo por los sistemas internos. Podrías dejar que la pasarela haga toda la autorización, pero la pasarela no sabe que el pedido 8841 le pertenece a la clienta c-77; solo el servicio de Pedidos lo sabe. Podrías hacer que los servicios confíen en un encabezado `X-User-Id` de la pasarela, pero entonces cualquier cosa que pueda alcanzar la red interna puede decir que es cualquiera.

## Contexto y fuerzas

- **La autenticación pertenece a un solo lugar.** Los flujos de inicio de sesión, la autenticación multifactor y la gestión de sesiones son difíciles de hacer bien y no deberían volver a implementarse en cada servicio.
- **La autorización a menudo es específica del dominio.** Las revisiones de propiedad necesitan datos que solo tiene el servicio dueño.
- **Los servicios no deben confiar en la red.** Una postura de [confianza cero](https://en.wikipedia.org/wiki/Zero_trust_security_model) supone que una persona atacante puede ya estar adentro.
- **Las llamadas por solicitud a un servicio de identidad son costosas.** Agregan latencia y hacen del servicio de identidad un punto único de fallo para cada solicitud.
- **La revocación todavía debe funcionar.** Una persona usuaria que cierra sesión o se desactiva debería perder el acceso razonablemente rápido.
- **Los tokens se filtran.** Los registros, los informes de errores y las herramientas de depuración capturan encabezados; lo que sea que pongas en un token, supón que alguien acabará leyéndolo.

## Solución

Autentica en el borde y luego propaga la identidad como un token verificable.

1. El cliente se autentica con un proveedor de identidad (por ejemplo, mediante [OpenID Connect](https://en.wikipedia.org/wiki/OpenID_Connect)) o con la pasarela misma.
2. La pasarela valida la credencial del cliente (cookie de sesión, token opaco o JWT externo) y adjunta un token de acceso a cada solicitud que reenvía. A menudo intercambia la credencial externa por un token interno de vida corta con solo los claims que necesitan los servicios.
3. Cada servicio verifica la firma del token contra las claves públicas publicadas por el emisor, revisa el emisor, la audiencia y la expiración, y extrae la identidad, los alcances y los roles de quien llama.
4. El servicio aplica sus propias reglas de autorización, combinando los claims del token con sus propios datos.
5. Cuando un servicio llama a otro servicio en nombre de la persona usuaria, reenvía el token, o lo intercambia por uno más acotado.

Los participantes son:

- **Proveedor de identidad o emisor de tokens**: firma los tokens y publica sus claves públicas, normalmente como un JSON Web Key Set (JWKS).
- **Pasarela de API**: autentica a quien llama desde afuera y adjunta el token de acceso interno.
- **Servicios de recursos**: verifican los tokens y autorizan las solicitudes.
- **Token de acceso**: un conjunto firmado y de vida corta de claims, como el sujeto, el emisor, la audiencia, la expiración y los alcances.

Usar un token firmado y autocontenido mantiene local la verificación: sin una llamada de red por solicitud. La alternativa es un token opaco que los servicios revisan mediante la introspección de tokens (RFC 7662); es más fácil de revocar y más difícil de escalar.

## Estructura

```mermaid
sequenceDiagram
    participant App as Mobile app
    participant IdP as Identity provider
    participant GW as API gateway
    participant O as Order service
    participant P as Payment service
    App->>IdP: Sign in (OpenID Connect)
    IdP-->>App: Tokens
    App->>GW: GET /orders/8841 (external token)
    GW->>GW: Validate, mint 5-minute internal JWT
    GW->>O: GET /orders/8841 + Authorization: Bearer JWT
    O->>O: Verify signature, iss, aud, exp; check ownership
    O->>P: GET /payments?orderId=8841 + Bearer JWT
    P->>P: Verify token; check scope payments:read
    P-->>O: Payment summary
    O-->>GW: Order with payment
    GW-->>App: 200 OK
```

La pasarela es el único componente que gestiona credenciales externas. Cada salto interno lleva un token firmado. Cada servicio lo verifica de forma independiente usando claves públicas en caché, así que ningún servicio tiene que confiar en la red ni en la palabra del salto anterior.

## Ejemplo

El verificador de abajo revisa JWTs firmados con RS256 usando solo el módulo `crypto` de Node. Fija el algoritmo, guarda en caché las claves del emisor, las refresca cuando ve un ID de clave desconocido (las claves rotan) y valida los claims estándar con una pequeña tolerancia para el desfase de relojes. En producción normalmente usarías una biblioteca mantenida; el punto aquí es mostrar lo que una biblioteca así debe revisar.

```typescript
import { createPublicKey, verify, type KeyObject } from "node:crypto";

type Jwk = { kty: string; kid?: string; use?: string; n?: string; e?: string };

export interface Principal {
  subject: string;
  scopes: Set<string>;
  roles: string[];
  token: string; // kept so it can be forwarded downstream
}

export class UnauthorizedError extends Error {
  constructor(reason: string) {
    super(`Unauthorized: ${reason}`);
    this.name = "UnauthorizedError";
  }
}

interface VerifierOptions {
  issuer: string;
  audience: string;
  jwksUrl: string;
  clockSkewSeconds?: number;
}

export class AccessTokenVerifier {
  private keys = new Map<string, KeyObject>();
  private lastRefresh = 0;

  constructor(private readonly options: VerifierOptions) {}

  async verify(authorizationHeader: string | undefined): Promise<Principal> {
    const token = authorizationHeader?.match(/^Bearer ([\w-]+\.[\w-]+\.[\w-]+)$/)?.[1];
    if (!token) throw new UnauthorizedError("missing bearer token");
    const [headerB64, payloadB64, signatureB64] = token.split(".");

    const header = JSON.parse(Buffer.from(headerB64, "base64url").toString("utf8")) as { alg?: string; kid?: string };
    if (header.alg !== "RS256") throw new UnauthorizedError("unexpected algorithm"); // never accept "none"
    if (!header.kid) throw new UnauthorizedError("missing key id");

    const key = await this.keyFor(header.kid);
    const signedData = Buffer.from(`${headerB64}.${payloadB64}`);
    if (!verify("sha256", signedData, key, Buffer.from(signatureB64, "base64url"))) {
      throw new UnauthorizedError("bad signature");
    }

    const claims = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8")) as {
      iss?: string; sub?: string; aud?: string | string[]; exp?: number; nbf?: number; scope?: string; roles?: string[];
    };
    const now = Math.floor(Date.now() / 1000);
    const skew = this.options.clockSkewSeconds ?? 30;
    const audiences = Array.isArray(claims.aud) ? claims.aud : [claims.aud];

    if (claims.iss !== this.options.issuer) throw new UnauthorizedError("wrong issuer");
    if (!audiences.includes(this.options.audience)) throw new UnauthorizedError("wrong audience");
    if (typeof claims.exp !== "number" || claims.exp + skew < now) throw new UnauthorizedError("expired");
    if (typeof claims.nbf === "number" && claims.nbf - skew > now) throw new UnauthorizedError("not yet valid");
    if (!claims.sub) throw new UnauthorizedError("missing subject");

    return {
      subject: claims.sub,
      scopes: new Set((claims.scope ?? "").split(" ").filter(Boolean)),
      roles: claims.roles ?? [],
      token,
    };
  }

  private async keyFor(kid: string): Promise<KeyObject> {
    const cached = this.keys.get(kid);
    if (cached) return cached;
    // Refresh on unknown kid, but at most once a minute to resist abuse.
    if (Date.now() - this.lastRefresh > 60_000) {
      this.lastRefresh = Date.now();
      const response = await fetch(this.options.jwksUrl, { signal: AbortSignal.timeout(2_000) });
      if (!response.ok) throw new Error(`JWKS fetch failed: ${response.status}`);
      const { keys } = (await response.json()) as { keys: Jwk[] };
      this.keys = new Map(
        keys
          .filter((k) => k.kid && k.kty === "RSA" && (k.use ?? "sig") === "sig")
          .map((k) => [k.kid as string, createPublicKey({ key: k, format: "jwk" })]),
      );
    }
    const key = this.keys.get(kid);
    if (!key) throw new UnauthorizedError("unknown signing key");
    return key;
  }
}
```

El servicio de Pedidos usa al principal tanto para revisiones gruesas (alcance) como para revisiones finas que dependen de los datos (propiedad), y reenvía el token cuando llama al servicio de Pagos:

```typescript
interface Order { id: string; customerId: string; totalCents: number }
declare function loadOrder(id: string): Promise<Order | null>;

const verifier = new AccessTokenVerifier({
  issuer: "https://auth.shop.example.com",
  audience: "shop-internal",
  jwksUrl: "https://auth.shop.example.com/.well-known/jwks.json",
});

export async function getOrder(orderId: string, authorization: string | undefined) {
  let principal: Principal;
  try {
    principal = await verifier.verify(authorization);
  } catch (error) {
    if (error instanceof UnauthorizedError) return { status: 401, body: { error: error.message } };
    throw error;
  }
  if (!principal.scopes.has("orders:read")) return { status: 403, body: { error: "insufficient scope" } };

  const order = await loadOrder(orderId);
  const isOwner = order?.customerId === principal.subject;
  const isSupport = principal.roles.includes("support-agent");
  // Same answer for "not yours" and "does not exist", so IDs cannot be probed.
  if (!order || (!isOwner && !isSupport)) return { status: 404, body: { error: "order not found" } };

  const paymentResponse = await fetch(`http://payments.internal/payments?orderId=${encodeURIComponent(order.id)}`, {
    headers: { authorization: `Bearer ${principal.token}` },
    signal: AbortSignal.timeout(1_000),
  });
  const payment = paymentResponse.ok ? await paymentResponse.json() : null;
  return { status: 200, body: { ...order, payment } };
}
```

En un sistema real, la llamada de verificación vive en tu [Chasis de microservicios](../chasis-de-microservicios/) como middleware, para que ningún servicio pueda olvidarla.

## Cuándo usarlo

- Las solicitudes pasan por varios servicios y cada uno necesita conocer a quien llamó originalmente.
- La autorización depende de datos de los que son dueños servicios individuales, como la propiedad de recursos o la pertenencia a un inquilino.
- Quieres la autenticación (inicio de sesión, multifactor, gestión de sesiones) implementada una sola vez, en el borde o en un proveedor de identidad.
- Las llamadas por solicitud a un almacén central de sesiones serían un cuello de botella de latencia o de disponibilidad.
- Estás adoptando OAuth 2.0 y OpenID Connect y quieres que los servicios internos actúen como servidores de recursos estándar.

## Cuándo no usarlo

- Hay un solo servicio detrás de la pasarela. Su propia gestión de sesiones es más simple.
- Necesitas revocación instantánea en cada solicitud (por ejemplo, operaciones financieras de alto valor). Usa tokens opacos con introspección, vidas muy cortas o una revisión adicional para esas operaciones.
- Quieres otorgar acceso directo y con tiempo limitado a un recurso específico, como un archivo en un almacenamiento. Ese es el patrón de [Clave de valet](../clave-de-valet/), no la propagación de identidad.
- Quien llama es otro servicio que actúa en su propio nombre, no una persona usuaria. Usa credenciales de servicio (TLS mutuo, client credentials) en lugar de reenviar un token de usuario.
- Planeas poner datos personales sensibles en el token. Las cargas útiles de los JWT están codificadas, no cifradas.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| La autenticación ocurre una sola vez; los servicios nunca ven contraseñas ni sesiones | Los tokens autocontenidos son difíciles de revocar antes de que expiren |
| Verificación local: sin llamada al servicio de identidad por solicitud | Cada servicio debe verificar correctamente; un servicio laxo es un hueco |
| Cada servicio impone sus propias reglas específicas del dominio | El tamaño del token crece con los claims y viaja en cada salto |
| Formatos y bibliotecas estándar (OAuth 2.0, JWT, JWKS) | La rotación de claves y el desfase de relojes necesitan cuidado operativo |
| Funciona de forma natural con las redes de confianza cero | Los tokens reenviados llevan una autoridad amplia hasta lo profundo del sistema |

La tensión central está entre la autonomía y el control. Los tokens firmados permiten que los servicios verifiquen a quienes llaman de forma independiente y rápida, que es lo que hace escalar el patrón. Esa misma independencia significa que la revocación y los cambios de política no surten efecto hasta que los tokens expiran. Las vidas cortas (minutos), el refresco en el borde y las audiencias acotadas son la forma de recuperar el control sin perder la velocidad.

## Notas de implementación

- **Fija el algoritmo.** Acepta solo los algoritmos que emites. Los ataques del algoritmo «none» y de confusión de HMAC con clave pública han afectado a muchas bibliotecas de JWT; el RFC 8725 lista las trampas.
- **Revisa la audiencia.** Un token emitido para un sistema no debería funcionar en otro. Usa audiencias específicas por servicio o por grupo de servicios.
- **Mantén los tokens internos de vida corta** y emítelos en la pasarela, para que las vidas de los tokens externos no se filtren hacia adentro.
- **Acota los tokens a medida que viajan.** El OAuth 2.0 Token Exchange (RFC 8693) permite que un servicio cambie un token amplio por uno limitado a la llamada posterior, reduciendo el daño de un [diputado confundido](https://en.wikipedia.org/wiki/Confused_deputy_problem).
- **Considera los tokens restringidos al remitente.** La vinculación con TLS mutuo (RFC 8705) o DPoP (RFC 9449) hace inútil un token robado sin la clave correspondiente.
- **Nunca registres los tokens.** Oculta el encabezado `Authorization` en el logger del chasis.
- **Autentica también a los servicios.** Los tokens de usuario dicen quién pidió; el TLS mutuo, a menudo proporcionado por una [Malla de servicios](../malla-de-servicios/), dice qué carga de trabajo está llamando.

## Usos conocidos

- Los servidores de recursos de OAuth 2.0 en Spring Security, ASP.NET Core y frameworks parecidos validan los tokens de acceso JWT contra el JWKS de un emisor exactamente de esta forma.
- Los proveedores de identidad en la nube como Microsoft Entra ID, Auth0, Okta y Keycloak emiten tokens de acceso JWT pensados para este tipo de validación local.
- La política `RequestAuthentication` de Istio valida los JWT en el sidecar de cada carga de trabajo, sacando la verificación del código de la aplicación.

## Patrones relacionados

- [Pasarela de API](../pasarela-de-api/): el componente que autentica a los clientes y adjunta el token.
- [Descarga en la pasarela](../descarga-en-la-pasarela/): mueve los asuntos compartidos como la terminación de TLS y la autenticación a la pasarela; el token de acceso es la forma en que el resultado de esa autenticación llega a los servicios.
- [Identidad federada](../identidad-federada/): delega la autenticación a un proveedor de identidad externo, que típicamente emite los tokens que propaga este patrón.
- [Guardián](../guardián/): un host dedicado que valida y sanea las solicitudes antes de que lleguen a los servicios; vigila el perímetro, mientras que el token de acceso lleva la identidad más allá de él.
- [Clave de valet](../clave-de-valet/): un token que le otorga a un cliente acceso directo y restringido a un solo recurso, no una declaración de la identidad de quien llama.
- [Chasis de microservicios](../chasis-de-microservicios/): el hogar natural del middleware de verificación de tokens.
- [Malla de servicios](../malla-de-servicios/): agrega identidad de carga de trabajo con TLS mutuo y puede validar los tokens en el sidecar.

## Referencias y lecturas adicionales

- Chris Richardson, «Pattern: Access token», microservices.io. <https://microservices.io/patterns/security/access-token.html>
- Chris Richardson, *Microservices Patterns: With examples in Java*, Manning, 2018, capítulo 11, sección sobre la seguridad. <https://www.manning.com/books/microservices-patterns>
- D. Hardt (editor), «The OAuth 2.0 Authorization Framework», RFC 6749, IETF, 2012. <https://www.rfc-editor.org/rfc/rfc6749>
- M. Jones, J. Bradley y N. Sakimura, «JSON Web Token (JWT)», RFC 7519, IETF, 2015. <https://www.rfc-editor.org/rfc/rfc7519>
- V. Bertocci, «JSON Web Token (JWT) Profile for OAuth 2.0 Access Tokens», RFC 9068, IETF, 2021. <https://www.rfc-editor.org/rfc/rfc9068>
- Y. Sheffer, D. Hardt y M. Jones, «JSON Web Token Best Current Practices», RFC 8725, IETF, 2020. <https://www.rfc-editor.org/rfc/rfc8725>
- M. Jones y colegas, «OAuth 2.0 Token Exchange», RFC 8693, IETF, 2020. <https://www.rfc-editor.org/rfc/rfc8693>
- J. Richer (editor), «OAuth 2.0 Token Introspection», RFC 7662, IETF, 2015. <https://www.rfc-editor.org/rfc/rfc7662>
- OWASP, «Microservices Security Cheat Sheet». <https://cheatsheetseries.owasp.org/cheatsheets/Microservices_Security_Cheat_Sheet.html>
- Microsoft, «Federated Identity pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/federated-identity>
