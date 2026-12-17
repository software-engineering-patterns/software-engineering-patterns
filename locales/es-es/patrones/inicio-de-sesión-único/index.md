---
title: Inicio de sesión único
slug: inicio-de-sesión-único
category: security
kind: pattern
summary: Permite que las personas se autentiquen una vez con un proveedor de identidad central y después usen muchas aplicaciones sin iniciar sesión en cada una por separado.
aliases:
  - SSO
  - Single Sign-On
tags:
  - authentication
  - identity
  - openid-connect
  - saml
related:
  - identidad-federada
  - autorización-delegada
  - token-de-acceso
  - autenticación-multifactor
  - aceptabilidad-psicológica
  - arquitectura-de-confianza-cero
  - estado-de-sesión-en-el-servidor
  - descarga-en-la-pasarela
---
# Inicio de sesión único

## Resumen

El inicio de sesión único (SSO, por sus siglas en inglés) permite que una persona usuaria se autentique una vez, con un proveedor de identidad, y después llegue a muchas aplicaciones sin volver a escribir sus credenciales. Cada aplicación redirige a las personas no autenticadas al proveedor, recibe una declaración firmada de quiénes son y empieza su propia sesión. Las personas usuarias gestionan una sola contraseña (o passkey) y un segundo factor; quienes administran obtienen un solo lugar para aplicar la política de autenticación y para cortar el acceso cuando alguien se va.

## También conocido como

SSO. Los productos empresariales a menudo hablan de «identidad del personal» o de «gestión de identidades y accesos», y los protocolos involucrados suelen ser OpenID Connect (OIDC), Security Assertion Markup Language (SAML) 2.0 o Kerberos.

## Intención

Centralizar la autenticación en un [proveedor de identidad](https://en.wikipedia.org/wiki/Identity_provider) (IdP) de confianza, para que las personas usuarias inicien sesión una vez por sesión, las aplicaciones nunca traten sus contraseñas, y el acceso se pueda conceder, reforzar y revocar en un solo lugar.

## Problema

Una empresa mediana opera unas cuarenta aplicaciones internas y de software como servicio: tickets, nómina, la wiki, el cuadro de mando de despliegues, la herramienta de analítica, etcétera. Cada una tiene su propio formulario de login y su propia tabla de personas usuarias. Las personas empleadas hacen malabares con docenas de contraseñas, así que las reutilizan, lo que significa que una brecha en la aplicación menos cuidadosa expone a las demás. Esto es la [fatiga de contraseñas](https://en.wikipedia.org/wiki/Password_fatigue), y convierte un problema de usabilidad en uno de seguridad.

El lado administrativo es peor. Cuando un ingeniero se va, TI recorre una lista de cuarenta sistemas para desactivar cuentas, y se le escapan tres. Seis meses después, una de esas cuentas todavía activas entra al cuadro de mando de despliegues desde un país desconocido. Exigir autenticación multifactor significa configurarla cuarenta veces, de cuarenta formas distintas, y algunas aplicaciones ni siquiera la admiten.

Mientras tanto, cada equipo de desarrollo que construye una herramienta interna escribe su propio almacenamiento de contraseñas, flujo de restablecimiento, política de bloqueo y gestión de sesiones, y cada uno se equivoca sutilmente en alguna parte.

## Contexto y fuerzas

- **Las personas usuarias no van a gestionar muchas credenciales fuertes y únicas.** Cada formulario de login extra aumenta la reutilización y la exposición al phishing.
- **La autenticación es difícil de construir bien.** El hash de contraseñas, los flujos de restablecimiento, el bloqueo, el registro de MFA y la gestión de sesiones son, cada uno, fáciles de hacer mal.
- **La baja de personal debe ser inmediata y completa.** El acceso que persiste después de que alguien se va es una causa común de incidentes.
- **Centralizar crea un blanco de alto valor.** El proveedor de identidad pasa a ser la clave de todo, y una caída ahí bloquea todas las aplicaciones.
- **Las aplicaciones son distintas.** Algunas son aplicaciones web modernas que hablan OIDC, otras son productos empresariales antiguos que solo hablan SAML, y otras son herramientas de línea de comandos o dispositivos sin navegador.
- **Las sesiones viven en dos lugares.** El IdP tiene una sesión, y cada aplicación tiene la suya. Mantenerlas consistentes al cerrar sesión y al revocar es complicado.

## Solución

Elige un proveedor de identidad como fuente de verdad para la autenticación. Registra cada aplicación con él como parte que confía (relying party, en OIDC) o proveedor de servicio (service provider, en SAML). Cuando una persona no autenticada llega a una aplicación, la aplicación redirige el navegador al IdP. Si la persona ya tiene una sesión en el IdP, el IdP responde de inmediato; si no, la autentica, incluido cualquier segundo factor. Después el IdP devuelve el navegador a la aplicación con un código de autorización de corta duración y de un solo uso (OIDC) o una aserción firmada (SAML). La aplicación verifica el resultado, crea su propia sesión local y nunca ve la contraseña.

Los participantes son:

- **Agente de usuario**: el navegador que lleva las redirecciones entre la aplicación y el IdP.
- **Proveedor de identidad**: autentica a la persona usuaria, mantiene la sesión del IdP y emite ID tokens o aserciones firmados.
- **Parte que confía (aplicación)**: inicia el login, valida lo que devuelve el IdP, asocia la identidad con una cuenta local y gestiona su propia sesión.
- **Directorio**: el almacén de personas usuarias y grupos que lee el IdP, normalmente alimentado por los sistemas de recursos humanos.
- **Canal de aprovisionamiento**: un enlace opcional, a menudo con el estándar SCIM, que crea y desactiva cuentas en las aplicaciones antes del login.

Ayuda separar el SSO de tres vecinos con los que suele confundirse:

- La [Identidad federada](../identidad-federada/) es la decisión arquitectónica de confiar en aserciones de identidad de un proveedor externo, a menudo a través de fronteras organizacionales. El SSO es el resultado que ve la persona usuaria: un login, muchas aplicaciones. La mayor parte del SSO moderno se construye sobre protocolos de federación, pero el SSO puede existir sin federación (Kerberos dentro de un solo dominio de Windows), y la federación puede existir sin SSO (un sitio que acepta «iniciar sesión con» un proveedor social pero te pide hacer clic cada vez).
- La [Autorización delegada](../autorización-delegada/), típicamente OAuth 2.0, permite que una aplicación llame a una API en nombre de una persona usuaria. Responde «¿qué puede hacer este cliente?», no «¿quién es esta persona?». OpenID Connect añade una capa de identidad, el ID token, sobre OAuth 2.0, por eso aparecen juntos tan a menudo.
- Los [Tokens de acceso](../token-de-acceso/) llevan la identidad de quien llama entre servicios después del login. El SSO lleva a la persona usuaria a la primera aplicación; los tokens de acceso llevan esa identidad más allá.

## Estructura

```mermaid
sequenceDiagram
    participant B as Browser
    participant App as Application (relying party)
    participant IdP as Identity provider
    B->>App: GET /reports (no session)
    App->>B: 302 to IdP /authorize (state, nonce, PKCE challenge)
    B->>IdP: GET /authorize
    IdP->>B: login page, or skip if IdP session exists
    B->>IdP: credentials + second factor
    IdP->>B: 302 to App /callback?code&state
    B->>App: GET /callback?code&state
    App->>IdP: POST /token (code, PKCE verifier, client auth)
    IdP->>App: ID token (signed), access token
    App->>App: verify signature, issuer, audience, expiry, nonce
    App->>B: Set-Cookie session, 302 to /reports
```

Este es el flujo de código de autorización de OpenID Connect con Proof Key for Code Exchange (PKCE). El valor `state` ata el callback al login que inició este navegador, lo que frustra la [falsificación de solicitudes entre sitios](https://en.wikipedia.org/wiki/Cross-site_request_forgery) en el callback. El `nonce` ata el ID token a este login. PKCE asegura que solo la parte que inició el flujo pueda canjear el código. La segunda aplicación que visita la persona repite la redirección, pero el IdP ya tiene una sesión, así que la persona no ve más que un breve parpadeo.

## Ejemplo

Esta parte que confía añade SSO a una herramienta interna de informes usando OpenID Connect. Usa la biblioteca `jose` para verificar firmas y el crypto integrado de Node para los valores aleatorios y PKCE.

```typescript
import { createHash, randomBytes } from "node:crypto";
import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from "jose";

export interface OidcClientConfig {
  issuer: string;          // for example "https://login.example.com"
  clientId: string;
  clientSecret: string;
  redirectUri: string;     // for example "https://reports.example.com/callback"
}

interface ProviderMetadata {
  issuer: string;
  authorization_endpoint: string;
  token_endpoint: string;
  jwks_uri: string;
  end_session_endpoint?: string;
}

export interface LoginTransaction {
  state: string;
  nonce: string;
  codeVerifier: string;
  returnTo: string;
}

export interface SsoIdentity {
  issuer: string;
  subject: string;         // stable per user at this issuer; pair it with issuer as the key
  email?: string;
  name?: string;
  authTime?: Date;
  idToken: string;         // kept for logout hints
}

const randomToken = () => randomBytes(32).toString("base64url");

export class OidcClient {
  private constructor(
    private readonly config: OidcClientConfig,
    private readonly provider: ProviderMetadata,
    private readonly keys: JWTVerifyGetKey,
  ) {}

  static async discover(config: OidcClientConfig): Promise<OidcClient> {
    const url = `${config.issuer.replace(/\/$/, "")}/.well-known/openid-configuration`;
    const response = await fetch(url, { signal: AbortSignal.timeout(5_000) });
    if (!response.ok) throw new Error(`OIDC discovery failed: HTTP ${response.status}`);
    const metadata = (await response.json()) as ProviderMetadata;
    if (metadata.issuer !== config.issuer) throw new Error("Discovery issuer does not match configuration.");
    return new OidcClient(config, metadata, createRemoteJWKSet(new URL(metadata.jwks_uri)));
  }

  beginLogin(returnTo: string): { redirectTo: string; transaction: LoginTransaction } {
    const transaction: LoginTransaction = {
      state: randomToken(),
      nonce: randomToken(),
      codeVerifier: randomToken(),
      returnTo: safeLocalPath(returnTo),
    };
    const url = new URL(this.provider.authorization_endpoint);
    url.search = new URLSearchParams({
      response_type: "code",
      client_id: this.config.clientId,
      redirect_uri: this.config.redirectUri,
      scope: "openid email profile",
      state: transaction.state,
      nonce: transaction.nonce,
      code_challenge: createHash("sha256").update(transaction.codeVerifier).digest("base64url"),
      code_challenge_method: "S256",
    }).toString();
    return { redirectTo: url.toString(), transaction };
  }

  async completeLogin(callback: URLSearchParams, transaction: LoginTransaction): Promise<SsoIdentity> {
    const error = callback.get("error");
    if (error) throw new Error(`Identity provider returned ${error}`);
    if (callback.get("state") !== transaction.state) throw new Error("State mismatch.");
    const code = callback.get("code");
    if (!code) throw new Error("Missing authorization code.");

    const basic = Buffer.from(
      `${encodeURIComponent(this.config.clientId)}:${encodeURIComponent(this.config.clientSecret)}`,
    ).toString("base64");
    const response = await fetch(this.provider.token_endpoint, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded", authorization: `Basic ${basic}` },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        redirect_uri: this.config.redirectUri,
        code_verifier: transaction.codeVerifier,
      }),
      signal: AbortSignal.timeout(5_000),
    });
    if (!response.ok) throw new Error(`Token exchange failed: HTTP ${response.status}`);
    const { id_token: idToken } = (await response.json()) as { id_token?: string };
    if (!idToken) throw new Error("No ID token in token response.");

    // Verifies signature, issuer, audience, and expiry.
    const { payload } = await jwtVerify(idToken, this.keys, {
      issuer: this.provider.issuer,
      audience: this.config.clientId,
      clockTolerance: 30,
    });
    if (payload.nonce !== transaction.nonce) throw new Error("Nonce mismatch.");
    if (!payload.sub) throw new Error("ID token has no subject.");

    return {
      issuer: this.provider.issuer,
      subject: payload.sub,
      email: typeof payload.email === "string" && payload.email_verified === true ? payload.email : undefined,
      name: typeof payload.name === "string" ? payload.name : undefined,
      authTime: typeof payload.auth_time === "number" ? new Date(payload.auth_time * 1000) : undefined,
      idToken,
    };
  }

  logoutUrl(idTokenHint: string, postLogoutRedirectUri: string): string | null {
    if (!this.provider.end_session_endpoint) return null;
    const url = new URL(this.provider.end_session_endpoint);
    url.search = new URLSearchParams({ id_token_hint: idTokenHint, post_logout_redirect_uri: postLogoutRedirectUri }).toString();
    return url.toString();
  }
}

function safeLocalPath(candidate: string): string {
  // Only same-site paths, so the login flow cannot become an open redirect.
  return candidate.startsWith("/") && !candidate.startsWith("//") && !candidate.startsWith("/\\") ? candidate : "/";
}
```

Los gestores HTTP guardan la transacción de login en el servidor, la usan una sola vez y crean una sesión local con la clave del emisor y el sujeto.

```typescript
interface HttpRequest {
  url: URL;
  cookies: Readonly<Record<string, string | undefined>>;
}

interface HttpResponse {
  status: number;
  headers: Record<string, string>;
}

interface TransactionStore {
  put(state: string, transaction: LoginTransaction, ttlSeconds: number): Promise<void>;
  take(state: string): Promise<LoginTransaction | undefined>; // deletes on read
}

interface SessionStore {
  create(identity: SsoIdentity, ttlSeconds: number): Promise<string>;
}

declare const transactions: TransactionStore;
declare const sessions: SessionStore;
declare function linkLocalAccount(identity: SsoIdentity): Promise<void>;

const oidc = await OidcClient.discover({
  issuer: "https://login.example.com",
  clientId: "reports",
  clientSecret: process.env.OIDC_CLIENT_SECRET ?? "",
  redirectUri: "https://reports.example.com/callback",
});

export async function handleLogin(request: HttpRequest): Promise<HttpResponse> {
  const { redirectTo, transaction } = oidc.beginLogin(request.url.searchParams.get("returnTo") ?? "/");
  await transactions.put(transaction.state, transaction, 600);
  return { status: 302, headers: { location: redirectTo } };
}

export async function handleCallback(request: HttpRequest): Promise<HttpResponse> {
  const state = request.url.searchParams.get("state") ?? "";
  const transaction = await transactions.take(state);
  if (!transaction) return { status: 400, headers: {} };

  const identity = await oidc.completeLogin(request.url.searchParams, transaction);
  await linkLocalAccount(identity); // look up or create the account by (issuer, subject)
  const sessionId = await sessions.create(identity, 8 * 60 * 60);
  return {
    status: 302,
    headers: {
      location: transaction.returnTo,
      "set-cookie": `__Host-session=${sessionId}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=28800`,
    },
  };
}
```

La aplicación nunca guarda una contraseña, hereda gratis la política de MFA del IdP y le quita el acceso a una persona que dejó la empresa en cuanto se desactiva su cuenta del IdP y expira la sesión local. Mantener corta la sesión local (ocho horas aquí) acota ese retraso; el cierre de sesión por canal trasero de OIDC puede reducirlo más al permitir que el IdP le indique a la aplicación que termine una sesión de inmediato.

## Cuándo usarlo

- Una organización con más de un puñado de aplicaciones usadas por las mismas personas.
- Cuando necesitas una política consistente de MFA, contraseñas y acceso condicional en todas las aplicaciones.
- Cuando importa una baja de personal rápida y fiable, que es casi siempre.
- Productos que se venden a empresas, que cada vez más esperan compatibilidad con SAML u OIDC como base. La guía Secure by Design de CISA les pide a los proveedores ofrecer SSO por defecto, sin cobrarlo aparte.
- Herramientas internas, donde construir otro sistema de login más es esfuerzo desperdiciado y riesgo añadido.

## Cuándo no usarlo

- Una sola aplicación sin planes de que haya otras, donde un login local bien construido, o las passkeys, son más simples.
- Sistemas que deben seguir funcionando cuando el proveedor de identidad no está disponible, como el acceso de emergencia o de romper el cristal. Mantén para eso un camino local separado y muy controlado.
- Productos de consumo donde las personas usuarias ni quieren ni tienen una cuenta organizacional. Ofrece el login social o federado como opción, no como SSO en el sentido empresarial.
- Cuando el IdP no puede cumplir el nivel de seguridad de la aplicación más sensible a la que serviría. El SSO hace que el nivel de garantía del IdP sea el nivel de garantía de todos.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Una credencial fuerte por persona en lugar de docenas débiles | El IdP pasa a ser un punto único de fallo y un blanco principal |
| MFA y política de acceso centrales | Una sesión del IdP comprometida llega a todas las aplicaciones conectadas |
| Baja inmediata y completa en el IdP | Cerrar sesión y revocar en muchas sesiones locales es difícil |
| Las aplicaciones nunca tratan contraseñas | Los detalles de los protocolos (SAML, OIDC) son sutiles y fáciles de implementar mal |
| Mejor experiencia de usuario y menos tickets de restablecimiento | Trabajo de integración en cada aplicación, y las aplicaciones heredadas quizá no lo admitan |

La tensión central está entre la comodidad y la concentración del riesgo. El SSO reduce mucho el número de credenciales y políticas que debes proteger, y también pone todo el valor en un solo lugar. Resuélvela tratando el IdP como infraestructura crítica: MFA resistente al phishing para todas las personas, protección y monitorización extra para quienes administran, redundancia para la disponibilidad, sesiones cortas en las aplicaciones y autenticación reforzada para las acciones sensibles en cada aplicación.

## Notas de implementación

- **Usa el flujo de código de autorización con PKCE.** La OAuth 2.0 Security Best Current Practice (RFC 9700) recomienda PKCE y desaconseja el flujo implícito.
- **Valida todo en el ID token.** La firma contra las claves publicadas del proveedor, el emisor, la audiencia, la expiración y el nonce. Usa una biblioteca mantenida; no analices tokens a mano.
- **Identifica las cuentas por emisor y sujeto.** Las direcciones de correo cambian y se pueden reasignar. La afirmación `sub`, acotada a su emisor, es el identificador estable.
- **Evita las redirecciones abiertas.** Valida cualquier dirección de «devolver a» contra rutas locales o una lista permitida; una redirección sin verificar después del login es una herramienta de phishing.
- **Planifica el cierre de sesión a propósito.** Decide si cerrar sesión en una aplicación termina la sesión del IdP (cierre iniciado por la parte que confía) y si el IdP puede terminar las sesiones de las aplicaciones (cierre por canal trasero).
- **Aprovisiona y desaprovisiona.** El SSO controla el login, pero las cuentas creadas en las aplicaciones pueden quedarse. Usa aprovisionamiento con SCIM, o consulta al IdP en cada login y de forma periódica en las sesiones largas.
- **Protege SAML con cuidado.** El ataque de envoltura de firmas XML y otros similares han roto muchas implementaciones de SAML. Usa una biblioteca madura y sigue la OWASP SAML Security Cheat Sheet.
- **Considera un gateway.** Para las aplicaciones que no hablan OIDC ni SAML, un proxy inverso que autentica puede hacer el SSO delante de ellas, una forma de [Descarga en la pasarela](../descarga-en-la-pasarela/).

## Usos conocidos

- Microsoft Entra ID, Okta, Google Workspace y Ping Identity ofrecen SSO para las aplicaciones del personal mediante SAML y OIDC.
- Keycloak es un proveedor de identidad de código abierto muy usado que admite OIDC y SAML.
- Kerberos, que usa Active Directory, les da a las personas usuarias de un dominio de Windows SSO a recursos compartidos de archivos y servicios de intranet sin redirecciones del navegador.
- Las universidades usan Shibboleth y federaciones como InCommon y eduGAIN para SSO entre instituciones.
- El protocolo Central Authentication Service (CAS), que nació en la Universidad de Yale, lleva décadas dando SSO web en la educación superior.

## Patrones relacionados

- [Identidad federada](../identidad-federada/): confiar en las aserciones de un IdP externo, la base habitual del SSO.
- [Autorización delegada](../autorización-delegada/): OAuth 2.0 concede acceso a APIs en nombre de una persona usuaria; OIDC añade identidad encima.
- [Token de acceso](../token-de-acceso/): lleva la identidad autenticada desde el borde hasta los servicios posteriores.
- [Autenticación multifactor](../autenticación-multifactor/): se aplica una sola vez, en el IdP, para todas las aplicaciones.
- [Aceptabilidad psicológica](../aceptabilidad-psicológica/): el SSO reduce la fatiga de contraseñas, un fallo de usabilidad de manual.
- [Arquitectura de confianza cero](../arquitectura-de-confianza-cero/): usa la identidad fuerte del IdP como entrada clave de las decisiones por solicitud.
- [Estado de sesión en el servidor](../estado-de-sesión-en-el-servidor/): la sesión local que crea cada aplicación después del SSO.
- [Descarga en la pasarela](../descarga-en-la-pasarela/): un proxy que autentica puede añadir SSO a aplicaciones que no lo tienen.

## Referencias y lecturas adicionales

- Nat Sakimura, John Bradley, Michael B. Jones, Breno de Medeiros y Chuck Mortimore, *OpenID Connect Core 1.0*, OpenID Foundation, 2014. <https://openid.net/specs/openid-connect-core-1_0.html>
- OpenID Foundation, *OpenID Connect Discovery 1.0*. <https://openid.net/specs/openid-connect-discovery-1_0.html>
- OpenID Foundation, *OpenID Connect Back-Channel Logout 1.0*. <https://openid.net/specs/openid-connect-backchannel-1_0.html>
- Dick Hardt (editor), *The OAuth 2.0 Authorization Framework*, RFC 6749, IETF, 2012. <https://www.rfc-editor.org/rfc/rfc6749>
- Nat Sakimura, John Bradley y Naveen Agarwal, *Proof Key for Code Exchange by OAuth Public Clients*, RFC 7636, IETF, 2015. <https://www.rfc-editor.org/rfc/rfc7636>
- Torsten Lodderstedt, John Bradley, Andrey Labunets y Daniel Fett, *Best Current Practice for OAuth 2.0 Security*, RFC 9700, IETF, 2025. <https://www.rfc-editor.org/rfc/rfc9700>
- OASIS, *Assertions and Protocols for the OASIS Security Assertion Markup Language (SAML) V2.0*, 2005. <https://docs.oasis-open.org/security/saml/v2.0/saml-core-2.0-os.pdf>
- Clifford Neuman, Tom Yu, Sam Hartman y Kenneth Raeburn, *The Kerberos Network Authentication Service (V5)*, RFC 4120, IETF, 2005. <https://www.rfc-editor.org/rfc/rfc4120>
- NIST, *Digital Identity Guidelines: Federation and Assertions*, Special Publication 800-63C. <https://pages.nist.gov/800-63-4/sp800-63c.html>
- Microsoft, «What is single sign-on in Microsoft Entra ID?», Microsoft Learn. <https://learn.microsoft.com/en-us/entra/identity/enterprise-apps/what-is-single-sign-on>
- Wikipedia, «Single sign-on». <https://en.wikipedia.org/wiki/Single_sign-on>
