---
title: Single Sign-On
slug: single-sign-on
category: security
kind: pattern
summary: Let people authenticate once with a central identity provider and then use many applications without signing in to each one separately.
aliases:
  - SSO
tags:
  - authentication
  - identity
  - openid-connect
  - saml
related:
  - federated-identity
  - delegated-authorization
  - access-token
  - multi-factor-authentication
  - psychological-acceptability
  - zero-trust-architecture
  - server-session-state
  - gateway-offloading
---

# Single Sign-On

## Summary

Single sign-on (SSO) lets a user authenticate once, with one identity provider, and then reach many applications without entering credentials again. Each application redirects unauthenticated users to the provider, receives a signed statement of who they are, and starts its own session. Users get one password (or passkey) and one second factor to manage; administrators get one place to enforce authentication policy and to switch off access when someone leaves.

## Also known as

SSO. Enterprise products often say "workforce identity" or "identity and access management", and the protocols involved are usually OpenID Connect (OIDC), Security Assertion Markup Language (SAML) 2.0, or Kerberos.

## Intent

Centralize authentication in one trusted [identity provider](https://en.wikipedia.org/wiki/Identity_provider) (IdP), so that users sign in once per session, applications never handle their passwords, and access can be granted, strengthened, and revoked in one place.

## Problem

A mid-sized company runs about forty internal and software-as-a-service applications: ticketing, payroll, the wiki, the deployment dashboard, the analytics tool, and so on. Each has its own login form and its own user table. Employees juggle dozens of passwords, so they reuse them, which means a breach of the least careful application exposes the rest. This is [password fatigue](https://en.wikipedia.org/wiki/Password_fatigue), and it turns a usability problem into a security one.

The administrative side is worse. When an engineer leaves, IT works through a checklist of forty systems to disable accounts, and misses three. Six months later one of those still-active accounts logs into the deployment dashboard from an unfamiliar country. Requiring multi-factor authentication means configuring it forty times, in forty different ways, and a few applications do not support it at all.

Meanwhile each development team that builds an internal tool writes its own password storage, reset flow, lockout policy, and session handling, and each gets some part of it subtly wrong.

## Context and forces

- **Users will not manage many strong, unique credentials.** Every extra login form increases reuse and phishing exposure.
- **Authentication is hard to build well.** Password hashing, reset flows, lockout, MFA enrollment, and session management are each easy to get wrong.
- **Offboarding must be immediate and complete.** Access that lingers after someone leaves is a common incident cause.
- **Centralizing creates a high-value target.** The identity provider becomes the key to everything, and an outage there blocks every application.
- **Applications differ.** Some are modern web apps that speak OIDC, some are older enterprise products that only speak SAML, and some are command-line tools or devices without a browser.
- **Sessions live in two places.** The IdP has a session, and each application has its own. Keeping them consistent at logout and revocation is tricky.

## Solution

Choose one identity provider as the source of truth for authentication. Register each application with it as a relying party (OIDC) or service provider (SAML). When an unauthenticated user reaches an application, the application redirects the browser to the IdP. If the user already has a session at the IdP, the IdP responds immediately; otherwise it authenticates them, including any second factor. The IdP then sends the browser back to the application with a short-lived, single-use authorization code (OIDC) or a signed assertion (SAML). The application verifies the result, creates its own local session, and never sees the password.

The participants are:

- **User agent**: the browser carrying redirects between application and IdP.
- **Identity provider**: authenticates the user, holds the IdP session, and issues signed ID tokens or assertions.
- **Relying party (application)**: starts the login, validates what the IdP returns, maps the identity to a local account, and manages its own session.
- **Directory**: the store of users and groups the IdP reads from, usually fed by HR systems.
- **Provisioning channel**: an optional link, often using the SCIM standard, that creates and deactivates accounts in applications ahead of login.

It helps to separate SSO from three neighbors that often get confused with it:

- [Federated Identity](../federated-identity/) is the architectural decision to trust identity assertions from an external provider, often across organizational boundaries. SSO is the user-facing result: one login, many applications. Most modern SSO is built on federation protocols, but SSO can exist without federation (Kerberos inside one Windows domain), and federation can exist without SSO (a site that accepts "sign in with" a social provider but asks you to click through every time).
- [Delegated Authorization](../delegated-authorization/), typically OAuth 2.0, lets an application call an API on a user's behalf. It answers "what may this client do?", not "who is this user?". OpenID Connect adds an identity layer, the ID token, on top of OAuth 2.0, which is why the two are so often seen together.
- [Access Tokens](../access-token/) carry the caller's identity between services after login. SSO gets the user into the first application; access tokens carry that identity further.

## Structure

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

This is the OpenID Connect authorization code flow with Proof Key for Code Exchange (PKCE). The `state` value ties the callback to the login this browser started, defeating [cross-site request forgery](https://en.wikipedia.org/wiki/Cross-site_request_forgery) on the callback. The `nonce` ties the ID token to this login. PKCE ensures that only the party that started the flow can redeem the code. The second application the user visits repeats the redirect, but the IdP already has a session, so the user sees nothing but a brief flicker.

## Example

This relying party adds SSO to an internal reporting tool using OpenID Connect. It uses the `jose` library for signature verification and Node's built-in crypto for random values and PKCE.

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

The HTTP handlers keep the login transaction on the server, use it once, and create a local session keyed by issuer and subject.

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

The application never stores a password, inherits the IdP's MFA policy for free, and loses access for a departed employee as soon as the IdP account is disabled and the local session expires. Keeping the local session short (eight hours here) bounds that delay; OIDC back-channel logout can close it further by letting the IdP tell the application to end a session immediately.

## When to use

- An organization with more than a handful of applications used by the same people.
- When you need consistent MFA, password, and conditional access policy across all applications.
- When fast, reliable offboarding matters, which is almost always.
- Products sold to businesses, which increasingly expect SAML or OIDC support as a baseline. CISA's Secure by Design guidance asks vendors to provide SSO by default, without charging extra for it.
- Internal tools, where building yet another login system is wasted effort and added risk.

## When to not use

- A single application with no plans for others, where a well-built local login, or passkeys, is simpler.
- Systems that must keep working when the identity provider is unreachable, such as emergency or break-glass access. Keep a separate, tightly controlled local path for those.
- Consumer products where users neither want nor have an organizational account. Offer social or federated login as an option, not as SSO in the enterprise sense.
- When the IdP cannot meet the security bar of the most sensitive application it would serve. SSO makes the IdP's assurance level everyone's assurance level.

## Trade-offs

| Pros | Cons |
| --- | --- |
| One strong credential per user instead of dozens of weak ones | The IdP becomes a single point of failure and a prime target |
| Central MFA and access policy | A compromised IdP session reaches every connected application |
| Immediate, complete offboarding at the IdP | Logout and revocation across many local sessions are hard |
| Applications never handle passwords | Protocol details (SAML, OIDC) are subtle and easy to misimplement |
| Better user experience and fewer reset tickets | Integration work for every application, and legacy apps may not support it |

The central tension is between convenience and concentration of risk. SSO greatly reduces the number of credentials and policies you must protect, and it also puts all the value in one place. Resolve it by treating the IdP as critical infrastructure: phishing-resistant MFA for everyone, extra protection and monitoring for administrators, redundancy for availability, short application sessions, and step-up authentication for sensitive actions in individual applications.

## Implementation notes

- **Use the authorization code flow with PKCE.** The OAuth 2.0 Security Best Current Practice (RFC 9700) recommends PKCE and discourages the implicit flow.
- **Validate everything in the ID token.** Signature against the provider's published keys, issuer, audience, expiry, and nonce. Use a maintained library; do not parse tokens by hand.
- **Key accounts by issuer and subject.** Email addresses change and can be reassigned. The `sub` claim, scoped to its issuer, is the stable identifier.
- **Avoid open redirects.** Validate any "return to" address against local paths or an allow list; an unchecked redirect after login is a phishing tool.
- **Plan logout deliberately.** Decide whether logging out of one application ends the IdP session (RP-initiated logout) and whether the IdP can end application sessions (back-channel logout).
- **Provision and deprovision.** SSO controls login, but accounts created in applications may linger. Use SCIM provisioning, or check the IdP on every login and periodically for long sessions.
- **Protect SAML carefully.** XML signature wrapping and similar attacks have broken many SAML implementations. Use a mature library and follow the OWASP SAML Security Cheat Sheet.
- **Consider a gateway.** For applications that cannot speak OIDC or SAML, an authenticating reverse proxy can perform SSO in front of them, a form of [Gateway Offloading](../gateway-offloading/).

## Known uses

- Microsoft Entra ID, Okta, Google Workspace, and Ping Identity provide SSO for workforce applications over SAML and OIDC.
- Keycloak is a widely used open-source identity provider supporting OIDC and SAML.
- Kerberos, used by Active Directory, gives Windows domain users SSO to file shares and intranet services without browser redirects.
- Universities use Shibboleth and federations such as InCommon and eduGAIN for SSO across institutions.
- The Central Authentication Service (CAS) protocol, which originated at Yale University, has provided web SSO in higher education for decades.

## Related patterns

- [Federated Identity](../federated-identity/): trusting an external IdP's assertions, the usual foundation for SSO.
- [Delegated Authorization](../delegated-authorization/): OAuth 2.0 grants API access on a user's behalf; OIDC adds identity on top of it.
- [Access Token](../access-token/): carries the authenticated identity from the edge to downstream services.
- [Multi-Factor Authentication](../multi-factor-authentication/): enforced once, at the IdP, for every application.
- [Psychological Acceptability](../psychological-acceptability/): SSO reduces password fatigue, a textbook usability failure.
- [Zero Trust Architecture](../zero-trust-architecture/): uses the IdP's strong identity as a key input to per-request decisions.
- [Server Session State](../server-session-state/): the local session each application creates after SSO.
- [Gateway Offloading](../gateway-offloading/): an authenticating proxy can add SSO to applications that lack it.

## References and further reading

- Nat Sakimura, John Bradley, Michael B. Jones, Breno de Medeiros, and Chuck Mortimore, *OpenID Connect Core 1.0*, OpenID Foundation, 2014. <https://openid.net/specs/openid-connect-core-1_0.html>
- OpenID Foundation, *OpenID Connect Discovery 1.0*. <https://openid.net/specs/openid-connect-discovery-1_0.html>
- OpenID Foundation, *OpenID Connect Back-Channel Logout 1.0*. <https://openid.net/specs/openid-connect-backchannel-1_0.html>
- Dick Hardt (editor), *The OAuth 2.0 Authorization Framework*, RFC 6749, IETF, 2012. <https://www.rfc-editor.org/rfc/rfc6749>
- Nat Sakimura, John Bradley, and Naveen Agarwal, *Proof Key for Code Exchange by OAuth Public Clients*, RFC 7636, IETF, 2015. <https://www.rfc-editor.org/rfc/rfc7636>
- Torsten Lodderstedt, John Bradley, Andrey Labunets, and Daniel Fett, *Best Current Practice for OAuth 2.0 Security*, RFC 9700, IETF, 2025. <https://www.rfc-editor.org/rfc/rfc9700>
- OASIS, *Assertions and Protocols for the OASIS Security Assertion Markup Language (SAML) V2.0*, 2005. <https://docs.oasis-open.org/security/saml/v2.0/saml-core-2.0-os.pdf>
- Clifford Neuman, Tom Yu, Sam Hartman, and Kenneth Raeburn, *The Kerberos Network Authentication Service (V5)*, RFC 4120, IETF, 2005. <https://www.rfc-editor.org/rfc/rfc4120>
- NIST, *Digital Identity Guidelines: Federation and Assertions*, Special Publication 800-63C. <https://pages.nist.gov/800-63-4/sp800-63c.html>
- Microsoft, "What is single sign-on in Microsoft Entra ID?", Microsoft Learn. <https://learn.microsoft.com/en-us/entra/identity/enterprise-apps/what-is-single-sign-on>
- Wikipedia, "Single sign-on". <https://en.wikipedia.org/wiki/Single_sign-on>
