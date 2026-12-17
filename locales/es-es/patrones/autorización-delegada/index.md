---
title: Autorización delegada
slug: autorización-delegada
category: security
kind: pattern
summary: Permite que una persona usuaria le conceda a una aplicación de terceros acceso limitado y revocable a sus recursos en otro servicio sin entregarle su contraseña.
aliases:
  - Delegación al estilo OAuth
  - Delegación de autorización
  - Delegated Authorization
  - OAuth-style delegation
  - Authorization delegation
tags:
  - authorization
  - oauth
  - api-security
  - identity
related:
  - token-de-acceso
  - identidad-federada
  - inicio-de-sesión-único
  - clave-de-valet
  - principio-de-mínimo-privilegio
  - clave-de-api
  - punto-de-aplicación-de-políticas
  - seguridad-basada-en-capacidades
---
# Autorización delegada

## Resumen

La autorización delegada permite que quien es dueño de un recurso (normalmente una persona) autorice a una aplicación cliente a actuar en su nombre en un servidor de recursos, dentro de un alcance limitado y por un tiempo limitado, sin que el cliente vea nunca las credenciales de la persona dueña. Un servidor de autorización dedicado le pide el consentimiento a la persona dueña y después le emite al cliente un token que codifica lo que se concedió. OAuth 2.0 es el estándar dominante para este patrón.

## También conocido como

Delegación al estilo OAuth (OAuth-style delegation), delegación de autorización (authorization delegation). Muchas personas dicen «OAuth» cuando se refieren al patrón, y «Iniciar sesión con X» cuando se refieren a la capa de autenticación construida encima (OpenID Connect), que es otro asunto.

## Intención

Permitir que una parte le conceda a otra un subconjunto estrecho, explícito y revocable de sus propios derechos en un tercer servicio, manteniendo privadas las credenciales de quien concede y manteniendo al servidor de recursos en control de lo que permite cada concesión.

## Problema

Operas una aplicación de contabilidad. Tus personas usuarias quieren que importe automáticamente las transacciones de su banco cada noche. Antes de que existieran los estándares de delegación, la forma obvia era el antipatrón de la contraseña: pedirle a la persona su usuario y contraseña de banca en línea, guardarlos e iniciar sesión como ella para extraer los datos.

Mira lo que eso concede. Tu aplicación ahora puede hacer todo lo que puede hacer la persona: mover dinero, cambiar la dirección postal, cerrar la cuenta. El banco no puede distinguir las solicitudes de tu aplicación de las de la persona, así que no puede limitarlas, auditarlas por separado ni bloquear tu aplicación sin obligar a la persona a cambiar su contraseña (lo que también rompe todas las demás aplicaciones a las que se la dio). Si tu base de datos se filtra, el atacante obtiene contraseñas bancarias. Si el banco activa la [autenticación multifactor](../autenticación-multifactor/), tu importación nocturna se rompe. Y la persona aprendió a escribir su contraseña del banco en sitios web de terceros, que es exactamente lo que buscan los phishers.

Lo que la persona realmente quiere decir es: «esta aplicación puede leer mis transacciones, nada más, hasta que cambie de opinión». No hay forma de decir eso con una contraseña.

## Contexto y fuerzas

- **Mínimo privilegio.** El cliente necesita una pequeña parte de los derechos de la persona dueña, así que debería tener solo esa parte (ver el [Principio de mínimo privilegio](../principio-de-mínimo-privilegio/)).
- **Secreto de las credenciales.** La contraseña de la persona dueña solo debería escribirse en el servicio que la emitió. Cada parte adicional que la ve es otro lugar por donde puede filtrarse.
- **Revocación.** La persona dueña debe poder cortarle el acceso a un cliente sin afectar a los demás ni cambiar su contraseña.
- **Atribución.** El servidor de recursos quiere saber qué cliente hizo una solicitud y en nombre de quién, para poder limitar la tasa, auditar y bloquear a los clientes que se portan mal.
- **Usabilidad.** Las pantallas de consentimiento deben ser comprensibles, o las personas van a hacer clic en «Permitir» en cualquier cosa.
- **Muchos tipos de clientes.** Las aplicaciones web del lado del servidor, las aplicaciones de una sola página, las apps móviles, las herramientas de línea de comandos y los dispositivos sin teclado necesitan un flujo que puedan completar de forma segura.
- **Robo de tokens.** Lo que reemplace a la contraseña pasa a ser lo nuevo que vale la pena robar.

## Solución

Separa el acto de conceder del acto de usar. Introduce un **servidor de autorización** que autentica a la persona dueña del recurso, le muestra lo que pide el cliente, registra su consentimiento y emite tokens. El cliente nunca trata la contraseña de la persona dueña. La redirige al servidor de autorización, recibe de vuelta un **código de autorización** de corta duración e intercambia ese código (más la prueba de que es el mismo cliente que inició el flujo) por un **[token de acceso](../token-de-acceso/)**. El token está acotado por **alcances** (scopes: porciones de permisos con nombre, como `transactions:read`), una **audiencia** (para qué servidor de recursos sirve) y una **expiración**. Un **refresh token** de mayor duración puede permitirle al cliente obtener nuevos tokens de acceso sin volver a molestar a la persona dueña, hasta que ella revoque la concesión.

Los participantes, con el vocabulario de [OAuth 2.0](https://en.wikipedia.org/wiki/OAuth) (RFC 6749):

- **Dueño del recurso**: la persona usuaria a quien pertenecen los datos y que puede conceder acceso a ellos.
- **Cliente**: la aplicación de terceros que solicita el acceso.
- **Servidor de autorización**: autentica a la persona dueña, obtiene el consentimiento y emite tokens.
- **Servidor de recursos**: la API que tiene los datos protegidos; valida los tokens y hace cumplir los alcances.
- **Concesión**: la decisión registrada «la persona dueña O permite al cliente C los alcances S», de la que se derivan los tokens y que la revocación borra.

La propiedad clave es que la autoridad fluye desde la persona dueña, a través de una concesión explícita, hacia un token que lleva menos autoridad que la que tiene la persona dueña. El servidor de recursos nunca tiene que confiar en la palabra del cliente; confía en los tokens que acuña el servidor de autorización.

## Estructura

```mermaid
sequenceDiagram
    participant U as Resource owner (browser)
    participant C as Client app
    participant AS as Authorization server
    participant RS as Resource server
    C->>U: Redirect to /authorize (client_id, scope, state, code_challenge)
    U->>AS: Log in and approve requested scopes
    AS->>U: Redirect back with authorization code and state
    U->>C: Deliver code to redirect URI
    C->>AS: POST /token (code, code_verifier, client auth)
    AS->>C: Access token (scoped, short-lived) and refresh token
    C->>RS: GET /transactions (Authorization: Bearer token)
    RS->>RS: Validate signature, audience, expiry, scope
    RS->>C: Transactions
```

El navegador lleva a la persona dueña al servidor de autorización y de vuelta, así que solo escribe su contraseña ahí. El parámetro `state` ata el callback a la sesión que lo inició, lo que bloquea la falsificación de solicitudes entre sitios. Proof Key for Code Exchange (PKCE, RFC 7636) hace que un código de autorización robado no sirva sin el `code_verifier` correspondiente. El intercambio del token ocurre por un canal trasero, y el servidor de recursos decide cada solicitud basándose solo en el token.

## Ejemplo

Este es el lado del cliente para la aplicación de contabilidad: iniciar el flujo de código de autorización con PKCE, gestionar el callback y refrescar los tokens antes de llamar a la API del banco. Usa solo las APIs de Web Crypto y `fetch` disponibles en Node.js moderno y en los navegadores.

```typescript
interface OAuthConfig {
  authorizeUrl: string;
  tokenUrl: string;
  clientId: string;
  clientSecret: string; // confidential server-side client
  redirectUri: string;
}

interface TokenSet {
  accessToken: string;
  refreshToken?: string;
  expiresAt: number; // epoch ms
  scope: string[];
}

interface PendingAuthorization {
  state: string;
  codeVerifier: string;
  userId: string;
}

const base64Url = (bytes: Uint8Array): string =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

const randomToken = (size = 32): string => base64Url(crypto.getRandomValues(new Uint8Array(size)));

async function pkceChallenge(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  return base64Url(new Uint8Array(digest));
}

export class BankConnection {
  private pending = new Map<string, PendingAuthorization>();
  private tokens = new Map<string, TokenSet>(); // per user; persist encrypted in production

  constructor(private readonly config: OAuthConfig) {}

  async beginAuthorization(userId: string, scopes: string[]): Promise<string> {
    const state = randomToken();
    const codeVerifier = randomToken(48);
    this.pending.set(state, { state, codeVerifier, userId });

    const url = new URL(this.config.authorizeUrl);
    url.search = new URLSearchParams({
      response_type: "code",
      client_id: this.config.clientId,
      redirect_uri: this.config.redirectUri,
      scope: scopes.join(" "),
      state,
      code_challenge: await pkceChallenge(codeVerifier),
      code_challenge_method: "S256",
    }).toString();
    return url.toString(); // redirect the user's browser here
  }

  async completeAuthorization(callbackUrl: string): Promise<string> {
    const params = new URL(callbackUrl).searchParams;
    const state = params.get("state") ?? "";
    const pending = this.pending.get(state);
    this.pending.delete(state);
    if (!pending) throw new Error("Unknown or replayed state parameter");

    const error = params.get("error");
    if (error) throw new Error(`Authorization denied: ${error}`);

    const code = params.get("code");
    if (!code) throw new Error("Missing authorization code");

    const tokenSet = await this.requestToken({
      grant_type: "authorization_code",
      code,
      redirect_uri: this.config.redirectUri,
      code_verifier: pending.codeVerifier,
    });
    this.tokens.set(pending.userId, tokenSet);
    return pending.userId;
  }

  async callApi<T>(userId: string, url: string): Promise<T> {
    const tokenSet = await this.freshToken(userId);
    const response = await fetch(url, {
      headers: { authorization: `Bearer ${tokenSet.accessToken}` },
    });
    if (response.status === 401) {
      this.tokens.delete(userId); // grant revoked or token rejected; user must reconnect
      throw new Error("Bank connection is no longer authorized");
    }
    if (!response.ok) throw new Error(`Bank API error ${response.status}`);
    return (await response.json()) as T;
  }

  private async freshToken(userId: string): Promise<TokenSet> {
    const current = this.tokens.get(userId);
    if (!current) throw new Error("User has not connected a bank account");
    if (current.expiresAt - Date.now() > 60_000) return current;
    if (!current.refreshToken) throw new Error("Access expired; user must reconnect");

    const refreshed = await this.requestToken({
      grant_type: "refresh_token",
      refresh_token: current.refreshToken,
    });
    // Servers that rotate refresh tokens return a new one; keep the old one otherwise.
    const next = { ...refreshed, refreshToken: refreshed.refreshToken ?? current.refreshToken };
    this.tokens.set(userId, next);
    return next;
  }

  private async requestToken(body: Record<string, string>): Promise<TokenSet> {
    const response = await fetch(this.config.tokenUrl, {
      method: "POST",
      headers: {
        "content-type": "application/x-www-form-urlencoded",
        authorization: `Basic ${btoa(`${this.config.clientId}:${this.config.clientSecret}`)}`,
      },
      body: new URLSearchParams(body),
    });
    if (!response.ok) throw new Error(`Token endpoint returned ${response.status}`);
    const json = (await response.json()) as {
      access_token: string;
      refresh_token?: string;
      expires_in: number;
      scope?: string;
    };
    return {
      accessToken: json.access_token,
      refreshToken: json.refresh_token,
      expiresAt: Date.now() + json.expires_in * 1000,
      scope: (json.scope ?? "").split(" ").filter(Boolean),
    };
  }
}
```

Y el uso, dentro de las rutas y del trabajo nocturno de la aplicación de contabilidad:

```typescript
const bank = new BankConnection({
  authorizeUrl: "https://auth.examplebank.com/oauth2/authorize",
  tokenUrl: "https://auth.examplebank.com/oauth2/token",
  clientId: "ledgerly-prod",
  clientSecret: "loaded-from-secrets-manager",
  redirectUri: "https://app.ledgerly.example/connect/bank/callback",
});

// "Connect your bank" button: ask only for what the import needs.
const redirectTo = await bank.beginAuthorization("user-842", ["accounts:read", "transactions:read"]);

// Callback route, after the user approves at the bank.
await bank.completeAuthorization("https://app.ledgerly.example/connect/bank/callback?code=abc&state=xyz");

// Nightly import job.
interface Transaction { id: string; postedAt: string; amountCents: number; description: string }
const transactions = await bank.callApi<Transaction[]>(
  "user-842",
  "https://api.examplebank.com/v1/accounts/primary/transactions?since=2026-12-10",
);
```

Del lado del banco, el servidor de recursos verifica cada solicitud: la firma del token o el resultado de la introspección, que su audiencia sea esta API, que no haya expirado y que lleve `transactions:read` para este endpoint. Una solicitud a `POST /transfers` con este token falla con `403` porque la concesión nunca incluyó ese alcance, que es justamente el punto.

## Cuándo usarlo

- Un cliente de terceros o propio necesita llamar a una API en nombre de una persona usuaria, y no quieres que ese cliente trate sus credenciales.
- Operas una plataforma con un ecosistema de integraciones (contabilidad, calendarios, alojamiento de código, pagos) y necesitas consentimiento, revocación y auditoría por integración.
- Las personas usuarias deben poder ver y revocar qué aplicaciones pueden acceder a sus datos.
- Las apps móviles, de una sola página o de línea de comandos necesitan acceso a una API y no pueden guardar de forma segura un secreto de larga duración.
- Un servicio necesita llamar a otro en nombre de una persona usuaria con derechos reducidos, usando intercambio de tokens (RFC 8693) en lugar de reenviar el token original.

## Cuándo no usarlo

- Tu propio código del lado del servidor llama a tu propia base de datos o servicio interno con su propia identidad y sin ninguna persona de por medio. Una identidad de servicio, [TLS mutuo](../tls-mutuo/) o credenciales de carga de trabajo son más simples.
- Necesitas saber quién es la persona usuaria, no qué puede hacer un cliente. Usa un protocolo de autenticación como OpenID Connect, [Identidad federada](../identidad-federada/) o [Inicio de sesión único](../inicio-de-sesión-único/); un token de acceso por sí solo no es prueba de que la persona inició sesión en tu aplicación.
- El «cliente» es un script ocasional de la misma persona que es dueña de los datos. Una [Clave de API](../clave-de-api/) personal con alcances estrechos puede bastar.
- Necesitas compartir un objeto específico por poco tiempo con cualquiera que tenga un enlace. Una URL firmada ([Clave de valet](../clave-de-valet/)) es más pequeña y no necesita pantalla de consentimiento.
- Reglas finas sobre qué registros puede ver una persona usuaria. La delegación decide qué puede hacer el cliente por la persona; aún necesitas [Control de acceso basado en roles](../control-de-acceso-basado-en-roles/), [Control de acceso basado en atributos](../control-de-acceso-basado-en-atributos/) o [Control de acceso basado en relaciones](../control-de-acceso-basado-en-relaciones/) para decidir qué puede hacer la persona en primer lugar.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los clientes nunca ven la contraseña de la persona dueña | Varias piezas en movimiento: servidor de autorización, redirecciones, almacenamiento de tokens, refresco |
| El acceso está limitado por alcance, audiencia y duración | Los alcances son gruesos; diseñarlos bien es difícil y cambiarlos después lo es más |
| Revocación y auditoría por cliente | Los bearer tokens valen lo mismo que una contraseña para quien los robe mientras duran |
| Funciona entre organizaciones y tipos de clientes | Los flujos basados en redirecciones son fáciles de configurar mal (redirecciones abiertas, `state` faltante, URIs de redirección con comodines) |
| Estandarizado, con bibliotecas y proveedores maduros | Fatiga de consentimiento: las personas aprueban lo que se les muestre |
| El servidor de recursos puede hacer cumplir reglas sin confiar en el cliente | La revocación de tokens autocontenidos se retrasa hasta que expiran |

La tensión central está entre la granularidad y la usabilidad. Los alcances finos y las duraciones cortas de los tokens reducen el daño de un token filtrado o de un cliente codicioso, pero producen pantallas de consentimiento largas, más tráfico de refresco e integraciones que se rompen cuando una función nueva necesita un alcance que nadie pidió. Los alcances gruesos son fáciles de aprobar y fáciles de abusar. Empieza con un conjunto pequeño de alcances que correspondan a lo que entienden las personas usuarias («leer tus transacciones», «hacer pagos»), mantén cortos los tokens de acceso, y deja que los refresh tokens y la revocación sostengan la relación a largo plazo.

## Notas de implementación

- **Usa el flujo de código de autorización con PKCE para todo tipo de cliente**, incluidos los confidenciales. La OAuth 2.0 Security Best Current Practice (RFC 9700) declara obsoletos el flujo implícito y la concesión de credenciales de contraseña del dueño del recurso.
- **Registra URIs de redirección exactas.** Los comodines y la coincidencia por prefijo han causado filtraciones reales de tokens. Valida el valor de `state` y átalo a la sesión de la persona usuaria.
- **Restringe la audiencia.** Un token acuñado para la API de transacciones del banco debería ser rechazado por la API de tarjetas del banco. Los indicadores de recurso (RFC 8707) permiten que el cliente pida un token atado a un solo recurso.
- **Prefiere tokens de acceso cortos y refresh tokens rotativos.** Detecta la reutilización de refresh tokens y revoca toda la concesión cuando ocurra; la reutilización significa que dos partes tienen el mismo token.
- **No reenvíes los tokens de las personas usuarias hasta el fondo de tus microservicios.** Intercámbialos por tokens más estrechos y específicos de cada audiencia en cada salto, o haz que un [Punto de aplicación de políticas](../punto-de-aplicación-de-políticas/) en el borde los traduzca a identidades internas.
- **Guarda los tokens como secretos.** Cifra en reposo los refresh tokens y mantenlos fuera de los logs, las URLs y el almacenamiento del navegador que pueden leer los scripts (ver [Gestión de secretos](../gestión-de-secretos/)).
- **Prueba los caminos infelices:** consentimiento negado, código expirado, `state` reutilizado, concesión revocada y un servidor de recursos que devuelve `401` a mitad del trabajo.

## Usos conocidos

- Google, Microsoft, GitHub, Slack, Salesforce y la mayoría de las APIs públicas que se integran con aplicaciones de terceros usan OAuth 2.0.
- Los regímenes de banca abierta, como el estándar UK Open Banking y los perfiles Financial-grade API (FAPI) de la OpenID Foundation, se construyen sobre OAuth 2.0 para el consentimiento de acceso a cuentas.
- Los proveedores de identidad como Keycloak, Okta, Auth0 y Microsoft Entra ID funcionan como servidores de autorización.
- Los modelos «OAuth apps» y «GitHub Apps» de GitHub permiten que personas u organizaciones concedan acceso acotado a repositorios sin compartir contraseñas.

## Patrones relacionados

- [Token de acceso](../token-de-acceso/): el artefacto que produce este patrón; esa entrada trata a fondo los formatos y la validación de tokens.
- [Identidad federada](../identidad-federada/): delega la autenticación a un proveedor de identidad externo; la autorización delegada delega permisos. OpenID Connect combina ambas.
- [Inicio de sesión único](../inicio-de-sesión-único/): un login para muchas aplicaciones, a menudo implementado con el mismo servidor de autorización.
- [Clave de valet](../clave-de-valet/): una concesión más estrecha, basada en un enlace, para un solo recurso, sin flujo de consentimiento.
- [Seguridad basada en capacidades](../seguridad-basada-en-capacidades/): los tokens con alcance se comportan como capacidades en red; aplica el mismo razonamiento sobre la atenuación.
- [Principio de mínimo privilegio](../principio-de-mínimo-privilegio/): la razón por la que existen los alcances.
- [Clave de API](../clave-de-api/): identifica a una aplicación que llama, normalmente con la autoridad propia de quien la desarrolla y no con la autoridad delegada de una persona usuaria.
- [Punto de aplicación de políticas](../punto-de-aplicación-de-políticas/): donde el servidor de recursos verifica el token y los alcances en cada solicitud.

## Referencias y lecturas adicionales

- Dick Hardt (editor), «The OAuth 2.0 Authorization Framework», RFC 6749, IETF, 2012. <https://www.rfc-editor.org/rfc/rfc6749>
- Nat Sakimura, John Bradley y Naveen Agarwal, «Proof Key for Code Exchange by OAuth Public Clients», RFC 7636, IETF, 2015. <https://www.rfc-editor.org/rfc/rfc7636>
- Torsten Lodderstedt, John Bradley, Andrey Labunets y Daniel Fett, «Best Current Practice for OAuth 2.0 Security», RFC 9700, IETF, 2025. <https://www.rfc-editor.org/rfc/rfc9700>
- Michael B. Jones y otros, «OAuth 2.0 Token Exchange», RFC 8693, IETF, 2020. <https://www.rfc-editor.org/rfc/rfc8693>
- Brian Campbell, John Bradley y Hannes Tschofenig, «Resource Indicators for OAuth 2.0», RFC 8707, IETF, 2020. <https://www.rfc-editor.org/rfc/rfc8707>
- Justin Richer y Antonio Sanso, *OAuth 2 in Action*, Manning, 2017. <https://www.manning.com/books/oauth-2-in-action>
- OWASP, «OAuth 2.0 Protocol Cheat Sheet», OWASP Cheat Sheet Series. <https://cheatsheetseries.owasp.org/cheatsheets/OAuth2_Cheat_Sheet.html>
- Sitio de la comunidad de OAuth, «OAuth 2.0». <https://oauth.net/2/>
- Wikipedia, «OAuth». <https://en.wikipedia.org/wiki/OAuth>
