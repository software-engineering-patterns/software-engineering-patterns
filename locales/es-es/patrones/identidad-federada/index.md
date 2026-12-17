---
title: Identidad federada
slug: identidad-federada
category: cloud
kind: pattern
summary: Delega la autenticación de las personas usuarias a proveedores de identidad externos de confianza y acepta los claims firmados que emiten, en lugar de guardar y revisar credenciales en cada aplicación.
aliases:
  - Federación de identidad
  - Autenticación basada en claims
  - Proveedor de identidad externo
  - Federated Identity
  - Identity federation
  - Claims-based authentication
  - External identity provider
tags:
  - security
  - authentication
  - identity
  - single-sign-on
related:
  - inicio-de-sesión-único
  - autorización-delegada
  - token-de-acceso
  - guardián
  - arquitectura-de-confianza-cero
  - autenticación-multifactor
  - control-de-acceso-basado-en-roles
  - control-de-acceso-basado-en-atributos
---
# Identidad federada

## Resumen

Con la identidad federada, una aplicación no guarda sus propias contraseñas. Redirige a las personas usuarias a un proveedor de identidad en el que la aplicación confía, como un directorio corporativo, un servicio de identidad de clientes o un inicio de sesión social, y acepta el token firmado que devuelve como prueba de quién es la persona usuaria. Se puede confiar a la vez en los proveedores de varias organizaciones, así que el personal de un socio inicia sesión con las cuentas de su propia empresa.

## También conocido como

Federación de identidad (identity federation), autenticación basada en claims (claims-based authentication), proveedor de identidad externo (external identity provider). El resultado que ve la persona usuaria a menudo se llama [Inicio de sesión único](../inicio-de-sesión-único/).

## Intención

Separar la autenticación de la aplicación, para que las personas usuarias conserven un solo conjunto de credenciales gestionado por una organización responsable de ellas, las aplicaciones reciban claims verificables sobre cada persona usuaria, y el acceso pueda otorgarse a través de fronteras organizacionales sin copiar cuentas.

## Problema

Una empresa vende una aplicación de compras a fabricantes medianos. En la primera versión, las personas usuarias de cada cliente obtienen una cuenta en la tabla de usuarios propia de la aplicación, con una contraseña que la aplicación hashea y guarda.

Los clientes empiezan a quejarse. Sus departamentos de TI quieren que el personal use sus cuentas corporativas existentes con las mismas políticas de autenticación multifactor que imponen en todos lados. Cuando una persona deja de trabajar para un cliente, su cuenta de compras sigue activa hasta que alguien se acuerda de borrarla, lo que en un caso fue cuatro meses después, cuando la expersona empleada ya había hecho un pedido. Las personas usuarias olvidan otra contraseña más, y la mesa de soporte pasa una cuarta parte de su tiempo en restablecimientos. Mientras tanto, el equipo de seguridad del proveedor sabe que la tabla de contraseñas es el objetivo más atractivo de todo el sistema y que mantenerse al día con las defensas contra el relleno de credenciales, la detección de filtraciones y la recuperación de cuentas es un trabajo de tiempo completo que no tiene nada que ver con las compras.

Un cliente grande agrega un requisito en el contrato: «La autenticación debe ocurrir contra nuestro proveedor de identidad». Otro cliente usa un proveedor distinto. Un tercero es una empresa pequeña sin ningún directorio.

## Contexto y fuerzas

- **Propiedad de las credenciales.** La organización que emplea a una persona usuaria está en la mejor posición para crear, proteger y revocar sus credenciales.
- **Carga de seguridad.** Guardar contraseñas significa hacerse cargo del hashing, la respuesta a filtraciones, el bloqueo, la recuperación y el MFA, todo lo cual es fácil de hacer mal.
- **Ciclo de vida.** El acceso debería terminar cuando termina el empleo, sin una limpieza aparte en cada aplicación.
- **Múltiples dominios de confianza.** Los clientes empresariales, los socios y los consumidores tienen cada uno proveedores distintos.
- **Experiencia de usuario.** La gente espera un inicio de sesión para muchas aplicaciones, no una contraseña por aplicación.
- **Dependencia.** Depender de un proveedor externo hace que su disponibilidad y su corrección sean parte de las tuyas.
- **Estándares.** Protocolos como SAML 2.0 y OpenID Connect están maduros, pero son sutiles; pequeños errores de validación llevan a vulnerabilidades serias.

## Solución

Establece una relación de confianza entre la aplicación (la parte que confía) y uno o más [proveedores de identidad](https://en.wikipedia.org/wiki/Identity_provider). Cuando llega una persona usuaria, la aplicación redirige el navegador al proveedor correcto. El proveedor autentica a la persona usuaria como le parezca adecuado (contraseña, passkey, MFA, tarjeta inteligente) y redirige de vuelta con un token de seguridad firmado que contiene claims: un identificador del sujeto, el emisor, la audiencia, una expiración y atributos como el correo, el nombre o la pertenencia a grupos. La aplicación valida el token y crea su propia sesión. Esto es la [identidad basada en claims](https://en.wikipedia.org/wiki/Claims-based_identity): la aplicación confía en afirmaciones hechas por un emisor en el que eligió confiar.

Los participantes son:

- **Persona usuaria y agente de usuario**: la persona y su navegador o app, que lleva las redirecciones entre las partes.
- **Parte que confía**: tu aplicación. Nunca ve la contraseña de la persona usuaria. Valida los tokens y mapea los claims a usuarios y permisos locales.
- **Proveedor de identidad (IdP)**: autentica a las personas usuarias y emite tokens firmados, usando [OpenID Connect](https://en.wikipedia.org/wiki/OpenID_Connect) o [SAML](https://en.wikipedia.org/wiki/Security_Assertion_Markup_Language).
- **Hub o broker de federación** (opcional): un servicio que confía en muchos IdP y le presenta uno solo a tus aplicaciones, para que cada aplicación se integre una sola vez. Las plataformas de identidad comerciales y Microsoft Entra ID a menudo cumplen este papel.
- **Descubrimiento del dominio de origen**: la lógica que decide a qué IdP pertenece una persona usuaria, normalmente a partir del dominio del correo, el subdominio del tenant o una elección explícita.
- **Configuración de confianza**: identificadores de los emisores, claves de firma (a menudo obtenidas del conjunto de claves publicado por el proveedor), registros de clientes y URIs de redirección.

La federación responde *quién es la persona usuaria*. No decide, por sí misma, *qué puede hacer la persona usuaria*. Eso es la autorización, que gestionan el [Control de acceso basado en roles](../control-de-acceso-basado-en-roles/) o el [Control de acceso basado en atributos](../control-de-acceso-basado-en-atributos/) usando los claims como entrada. También es distinta de la [Autorización delegada](../autorización-delegada/) (OAuth 2.0), donde una persona usuaria permite que una aplicación llame a una API en su nombre y el resultado es un [Token de acceso](../token-de-acceso/) para esa API, no una prueba de identidad para la aplicación. OpenID Connect construye la capa de identidad encima de OAuth 2.0, por eso los dos se confunden a menudo.

## Estructura

```mermaid
sequenceDiagram
    participant U as User's browser
    participant RP as Procurement app (relying party)
    participant IdP as Customer's identity provider
    U->>RP: GET /orders
    RP->>RP: No session; find IdP from email domain
    RP-->>U: Redirect to IdP (client_id, state, nonce, PKCE challenge)
    U->>IdP: Authorization request
    IdP->>U: Sign-in and MFA, by IdP policy
    IdP-->>U: Redirect to RP with authorization code
    U->>RP: GET /callback?code=...&state=...
    RP->>IdP: Exchange code (with PKCE verifier)
    IdP-->>RP: ID token (signed claims)
    RP->>RP: Validate signature, issuer, audience, expiry, nonce
    RP-->>U: Set session cookie, redirect to /orders
```

El navegador lleva a la persona usuaria entre la aplicación y el proveedor, pero el token en sí vuelve por una llamada directa de servidor a servidor, así que nunca viaja por la barra de direcciones del navegador. La aplicación valida cada claim en el que se apoya antes de crear una sesión. Cada organización cliente puede tener su propio proveedor; el descubrimiento del dominio de origen elige el correcto al inicio.

## Ejemplo

La parte que confía de abajo admite varios proveedores de OpenID Connect, uno por organización cliente, y usa el flujo de código de autorización con PKCE (Proof Key for Code Exchange). La revisión de la firma del token usa la muy utilizada biblioteca `jose`, porque la verificación de JSON Web Tokens hecha a mano es una fuente clásica de vulnerabilidades.

```typescript
import { createRemoteJWKSet, jwtVerify, type JWTPayload } from "jose";

interface FederatedProvider {
  tenantId: string;           // our customer organization
  emailDomains: string[];     // for home realm discovery
  issuer: string;             // e.g. https://login.acme-manufacturing.example
  clientId: string;
  clientSecret: string;       // resolved from a secret store, never from source code
}

interface Discovery {
  issuer: string;
  authorization_endpoint: string;
  token_endpoint: string;
  jwks_uri: string;
}

interface PendingLogin {
  tenantId: string;
  state: string;
  nonce: string;
  codeVerifier: string;
  returnTo: string;
}

interface FederatedUser {
  tenantId: string;
  subject: string; // stable id from the IdP: the key you store
  issuer: string;
  email?: string;
  name?: string;
  groups: string[];
}

const base64url = (bytes: Uint8Array): string =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

const randomToken = (): string => base64url(crypto.getRandomValues(new Uint8Array(32)));

async function pkceChallenge(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  return base64url(new Uint8Array(digest));
}

class FederatedLogin {
  private readonly discovery = new Map<string, Discovery>();
  private readonly keySets = new Map<string, ReturnType<typeof createRemoteJWKSet>>();

  constructor(
    private readonly providers: FederatedProvider[],
    private readonly redirectUri: string,
  ) {}

  findProvider(email: string): FederatedProvider | undefined {
    const domain = email.split("@").at(-1)?.toLowerCase();
    return this.providers.find((p) => domain !== undefined && p.emailDomains.includes(domain));
  }

  async beginLogin(provider: FederatedProvider, returnTo: string): Promise<{ url: string; pending: PendingLogin }> {
    const meta = await this.metadata(provider);
    const pending: PendingLogin = {
      tenantId: provider.tenantId,
      state: randomToken(),
      nonce: randomToken(),
      codeVerifier: randomToken(),
      returnTo,
    };
    const url = new URL(meta.authorization_endpoint);
    url.search = new URLSearchParams({
      response_type: "code",
      client_id: provider.clientId,
      redirect_uri: this.redirectUri,
      scope: "openid email profile",
      state: pending.state,
      nonce: pending.nonce,
      code_challenge: await pkceChallenge(pending.codeVerifier),
      code_challenge_method: "S256",
    }).toString();
    return { url: url.toString(), pending }; // store pending in a short-lived, server-side session
  }

  async completeLogin(callback: URL, pending: PendingLogin): Promise<FederatedUser> {
    if (callback.searchParams.get("state") !== pending.state) throw new Error("State mismatch: possible CSRF");
    const error = callback.searchParams.get("error");
    if (error) throw new Error(`Identity provider returned ${error}`);
    const code = callback.searchParams.get("code");
    if (!code) throw new Error("Missing authorization code");

    const provider = this.providers.find((p) => p.tenantId === pending.tenantId);
    if (!provider) throw new Error(`Unknown tenant ${pending.tenantId}`);
    const meta = await this.metadata(provider);

    const response = await fetch(meta.token_endpoint, {
      method: "POST",
      headers: {
        "content-type": "application/x-www-form-urlencoded",
        authorization: `Basic ${btoa(`${encodeURIComponent(provider.clientId)}:${encodeURIComponent(provider.clientSecret)}`)}`,
      },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        redirect_uri: this.redirectUri,
        code_verifier: pending.codeVerifier,
      }),
    });
    if (!response.ok) throw new Error(`Token exchange failed with HTTP ${response.status}`);
    const { id_token } = (await response.json()) as { id_token?: string };
    if (!id_token) throw new Error("No ID token in response");

    const { payload } = await jwtVerify(id_token, this.keys(meta), {
      issuer: meta.issuer,           // exact match with the trusted issuer
      audience: provider.clientId,   // the token was minted for us
      clockTolerance: 60,            // seconds of allowed clock skew
    });
    if (payload.nonce !== pending.nonce) throw new Error("Nonce mismatch: possible token replay");

    return toUser(provider.tenantId, payload);
  }

  private async metadata(provider: FederatedProvider): Promise<Discovery> {
    const cached = this.discovery.get(provider.issuer);
    if (cached) return cached;
    const res = await fetch(new URL(".well-known/openid-configuration", provider.issuer.replace(/\/?$/, "/")));
    if (!res.ok) throw new Error(`Discovery failed for ${provider.issuer}`);
    const meta = (await res.json()) as Discovery;
    if (meta.issuer !== provider.issuer) throw new Error("Discovery issuer does not match configured issuer");
    this.discovery.set(provider.issuer, meta);
    return meta;
  }

  private keys(meta: Discovery) {
    let set = this.keySets.get(meta.jwks_uri);
    if (!set) {
      set = createRemoteJWKSet(new URL(meta.jwks_uri)); // caches keys and refetches on rotation
      this.keySets.set(meta.jwks_uri, set);
    }
    return set;
  }
}

function toUser(tenantId: string, claims: JWTPayload): FederatedUser {
  if (!claims.sub || !claims.iss) throw new Error("Token lacks subject or issuer");
  return {
    tenantId,
    subject: claims.sub,
    issuer: claims.iss,
    email: typeof claims.email === "string" ? claims.email : undefined,
    name: typeof claims.name === "string" ? claims.name : undefined,
    groups: Array.isArray(claims.groups) ? claims.groups.filter((g): g is string => typeof g === "string") : [],
  };
}
```

Así es como la usaría un manejador web. La cuenta local se indexa por el par de emisor y sujeto, no por la dirección de correo.

```typescript
declare const login: FederatedLogin;
declare const sessions: {
  savePending(p: PendingLogin): Promise<string>;
  takePending(id: string): Promise<PendingLogin | undefined>; // one-time use
  createUserSession(userId: string): Promise<string>;
};
declare const users: { upsertByFederatedId(issuer: string, subject: string, profile: FederatedUser): Promise<{ id: string }> };

async function handleSignIn(email: string): Promise<Response> {
  const provider = login.findProvider(email);
  if (!provider) return new Response("Your organization is not set up for sign-in yet.", { status: 404 });
  const { url, pending } = await login.beginLogin(provider, "/orders");
  const pendingId = await sessions.savePending(pending);
  return new Response(null, {
    status: 302,
    headers: { location: url, "set-cookie": `login=${pendingId}; HttpOnly; Secure; SameSite=Lax; Path=/callback; Max-Age=600` },
  });
}

async function handleCallback(request: Request, pendingId: string): Promise<Response> {
  const pending = await sessions.takePending(pendingId);
  if (!pending) return new Response("Sign-in expired, please try again.", { status: 400 });
  const federated = await login.completeLogin(new URL(request.url), pending);
  const account = await users.upsertByFederatedId(federated.issuer, federated.subject, federated);
  const sessionId = await sessions.createUserSession(account.id);
  return new Response(null, {
    status: 302,
    headers: { location: pending.returnTo, "set-cookie": `session=${sessionId}; HttpOnly; Secure; SameSite=Lax; Path=/` },
  });
}
```

La aplicación de compras ya no guarda ni una sola contraseña. Cuando un cliente deshabilita a una expersona empleada en su propio directorio, esa persona ya no puede iniciar una sesión nueva en la app de compras. Las sesiones existentes todavía necesitan un límite de vida, que abordan las notas de abajo.

## Cuándo usarlo

- Tus personas usuarias ya tienen cuentas con una organización a la que pertenecen: un empleador, una escuela, un gobierno o un proveedor de consumo muy usado.
- Vendes a empresas que exigen su propio proveedor de identidad y sus políticas de MFA.
- Varias de tus propias aplicaciones deberían compartir un inicio de sesión.
- Socios o contratistas de otras organizaciones necesitan acceso sin que tú crees y gestiones sus cuentas.
- Quieres dejar de guardar contraseñas y pasarle la seguridad de las credenciales a un proveedor especializado.
- El acceso debe terminar pronto cuando la organización de origen de la persona usuaria la da de baja.

## Cuándo no usarlo

- Para llamadas de máquina a máquina entre tus propios servicios. Usa identidad de carga de trabajo, [TLS mutuo](../tls-mutuo/) o credenciales de cliente en lugar de federación de personas usuarias.
- Las personas usuarias no tienen un proveedor existente y no van a crear uno, y tu público rechaza los inicios de sesión sociales. Un sistema de cuentas local (o un servicio de identidad hospedado que tú operes) puede ser más simple.
- Necesitas decisiones de autorización, no autenticación. La federación te dice quién es alguien; no reemplaza tu modelo de permisos.
- La aplicación debe funcionar completamente sin conexión o en una red aislada que no puede alcanzar a ningún proveedor.
- La regulación prohíbe confiar en un tercero para la autenticación de una población particular. Opera tu propio proveedor y federa internamente.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| No se guardan contraseñas en la aplicación | El proveedor externo se vuelve parte de tu disponibilidad y de tu superficie de ataque |
| Las personas usuarias inician sesión con cuentas que ya tienen, a menudo con SSO | Los detalles del protocolo son sutiles; los errores de validación son graves |
| La organización de origen controla el MFA, el bloqueo y la baja | Los claims y los formatos varían entre proveedores y necesitan mapeo |
| Acceso entre organizaciones sin copiar cuentas | La solución de problemas cruza fronteras organizacionales |
| Auditoría centralizada de los inicios de sesión en el proveedor | La revocación no es instantánea para las sesiones y los tokens existentes |
| Protocolos estándar (OIDC, SAML) con soporte amplio | Incorporar a cada nuevo cliente federado requiere trabajo de configuración |

La tensión central está entre delegar la confianza y conservar el control. Le entregas las partes más difíciles de la autenticación a partes mejor ubicadas para hacerlas, y a cambio dependes de que esas partes estén disponibles y sean correctas, y debes validar con exactitud todo lo que te envían. Mantén la confianza explícita y estrecha: una lista configurada de emisores por tenant, una validación estricta de tokens, sesiones locales cortas y decisiones de autorización que se quedan en tu propio código.

## Notas de implementación

- **Indexa a las personas usuarias por emisor y sujeto.** Las direcciones de correo cambian y pueden reutilizarse; el par `(iss, sub)` es el identificador estable. Algunos proveedores también emiten un claim separado con un ID de objeto inmutable.
- **Valídalo todo.** Revisa la firma, `iss`, `aud`, `exp`, `nonce` y el parámetro `state`. Fija el emisor esperado por tenant para que un token del proveedor del cliente A no pueda iniciar la sesión de una persona usuaria en el cliente B.
- **Usa el flujo de código de autorización con PKCE.** La OAuth 2.0 Security Best Current Practice (RFC 9700) recomienda PKCE y desaconseja el flujo implícito.
- **Cuidado con los emisores multitenant.** Algunos proveedores usan un extremo para muchas organizaciones y ponen la organización en un claim. Valida ese claim contra el tenant que esperabas.
- **Limita la vida de las sesiones.** La federación controla los inicios de sesión nuevos; tu propia cookie de sesión controla los existentes. Usa vidas modestas, vuelve a autenticar para las acciones sensibles y considera el cierre de sesión del proveedor o las notificaciones de cierre de sesión por canal trasero.
- **Mapea los claims a propósito.** Traduce los grupos del proveedor a tus roles mediante un mapeo explícito por tenant. Nunca confíes en un claim `role` de un proveedor arbitrario como una concesión de administrador.
- **Planea para las caídas del proveedor.** Muestra un mensaje claro cuando el proveedor de un tenant está caído. Evita una alternativa de contraseña local que reintroduzca en silencio todo lo que quitaste.
- **Aprovisiona y da de baja.** La creación de cuentas justo a tiempo en el primer inicio de sesión es simple. Para la eliminación oportuna de datos y licencias, agrega aprovisionamiento SCIM (System for Cross-domain Identity Management) desde el directorio del cliente.

## Usos conocidos

- Microsoft Entra ID se federa con proveedores externos de SAML y WS-Federation, y Entra External ID admite la colaboración B2B donde las personas usuarias invitadas inician sesión con sus cuentas de origen.
- «Sign in with Google», «Sign in with Apple» e inicios de sesión de consumo parecidos son federaciones de OpenID Connect o parecidas a OIDC.
- Okta, Auth0, Ping Identity y Keycloak funcionan como proveedores de identidad y como brokers de federación para varios proveedores de arriba.
- Las redes de investigación y educación usan federaciones SAML (por ejemplo, eduGAIN) para que estudiantes y personal inicien sesión en servicios de varias instituciones con sus cuentas de origen.
- AWS IAM admite proveedores de identidad SAML 2.0 y OpenID Connect para el acceso federado a la consola y las APIs de AWS.

## Patrones relacionados

- [Inicio de sesión único](../inicio-de-sesión-único/): la experiencia de usuario que la federación suele proporcionar entre aplicaciones.
- [Autorización delegada](../autorización-delegada/): OAuth 2.0 le concede a una aplicación acceso a una API en nombre de una persona usuaria; la federación prueba la identidad ante la propia aplicación.
- [Token de acceso](../token-de-acceso/): la credencial que reciben las APIs después de que una persona usuaria se autenticó, a menudo emitida por el mismo proveedor.
- [Guardián](../guardián/): un componente frontal que puede imponer la autenticación federada antes de que las solicitudes lleguen a la aplicación.
- [Arquitectura de confianza cero](../arquitectura-de-confianza-cero/): depende de una identidad fuerte y centralizada para cada decisión de acceso.
- [Autenticación multifactor](../autenticación-multifactor/): normalmente la impone el proveedor de identidad, lo cual es una razón para federar.
- [Control de acceso basado en roles](../control-de-acceso-basado-en-roles/) y [Control de acceso basado en atributos](../control-de-acceso-basado-en-atributos/): modelos de autorización que consumen los claims federados.
- [Clave de valet](../clave-de-valet/): concede acceso directo y de alcance estrecho a un recurso, un problema distinto de probar quién es la persona usuaria.

## Referencias y lecturas adicionales

- Microsoft, «Federated Identity pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/federated-identity>
- Nat Sakimura, John Bradley, Michael B. Jones, Breno de Medeiros y Chuck Mortimore, «OpenID Connect Core 1.0», OpenID Foundation. <https://openid.net/specs/openid-connect-core-1_0.html>
- OASIS, «Assertions and Protocols for the OASIS Security Assertion Markup Language (SAML) V2.0», 2005. <https://docs.oasis-open.org/security/saml/v2.0/saml-core-2.0-os.pdf>
- Dick Hardt (editor), «The OAuth 2.0 Authorization Framework», RFC 6749, IETF, 2012. <https://www.rfc-editor.org/rfc/rfc6749>
- Nat Sakimura, John Bradley y Naveen Agarwal, «Proof Key for Code Exchange by OAuth Public Clients», RFC 7636, IETF, 2015. <https://www.rfc-editor.org/rfc/rfc7636>
- Michael B. Jones, John Bradley y Nat Sakimura, «JSON Web Token (JWT)», RFC 7519, IETF, 2015. <https://www.rfc-editor.org/rfc/rfc7519>
- Torsten Lodderstedt, John Bradley, Andrey Labunets y Daniel Fett, «Best Current Practice for OAuth 2.0 Security», RFC 9700, IETF, 2025. <https://www.rfc-editor.org/rfc/rfc9700>
- Vittorio Bertocci, *Modern Authentication with Azure Active Directory for Web Applications*, Microsoft Press, 2015.
- Microsoft, «B2B collaboration overview», documentación de Microsoft Entra External ID. <https://learn.microsoft.com/en-us/entra/external-id/what-is-b2b>
- Wikipedia, «Federated identity». <https://en.wikipedia.org/wiki/Federated_identity>
