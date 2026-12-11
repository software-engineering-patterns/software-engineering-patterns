---
title: Federated Identity
slug: federated-identity
category: cloud
kind: pattern
summary: Delegate user authentication to trusted external identity providers and accept the signed claims they issue, instead of storing and checking credentials in every application.
aliases:
  - Identity federation
  - Claims-based authentication
  - External identity provider
tags:
  - security
  - authentication
  - identity
  - single-sign-on
related:
  - single-sign-on
  - delegated-authorization
  - access-token
  - gatekeeper
  - zero-trust-architecture
  - multi-factor-authentication
  - role-based-access-control
  - attribute-based-access-control
---

# Federated Identity

## Summary

With federated identity, an application does not keep its own passwords. It redirects users to an identity provider that the application trusts, such as a corporate directory, a customer identity service, or a social login, and accepts the signed token that comes back as proof of who the user is. Several organizations' providers can be trusted at once, so a partner's employees sign in with their own company accounts.

## Also known as

Identity federation, claims-based authentication, external identity provider. The user-facing result is often called [Single Sign-On](../single-sign-on/).

## Intent

Separate authentication from the application, so that users keep one set of credentials managed by an organization that is responsible for them, applications receive verifiable claims about each user, and access can be granted across organizational boundaries without copying accounts.

## Problem

A company sells a procurement application to mid-sized manufacturers. In the first version, every customer's users get an account in the application's own user table, with a password the application hashes and stores.

Customers start to complain. Their IT departments want employees to use their existing corporate accounts with the same multi-factor authentication policies they enforce everywhere else. When an employee leaves a customer, their procurement account stays active until someone remembers to delete it, which in one case was four months later, after the former employee had placed an order. Users forget yet another password, and the support desk spends a quarter of its time on resets. Meanwhile, the security team at the vendor knows that the password table is the single most attractive target in the system and that keeping up with credential-stuffing defenses, breach detection, and account recovery is a full-time job that has nothing to do with procurement.

One large customer adds a requirement in the contract: "Authentication must occur against our identity provider." Another customer uses a different provider. A third is a small company without any directory at all.

## Context and forces

- **Credential ownership.** The organization that employs a user is in the best position to create, protect, and revoke that user's credentials.
- **Security burden.** Storing passwords means owning hashing, breach response, lockout, recovery, and MFA, all of which are easy to get wrong.
- **Lifecycle.** Access should end when employment ends, without a separate cleanup in every application.
- **Multiple trust domains.** Business customers, partners, and consumers each have different providers.
- **User experience.** People expect one sign-in for many applications, not a password per application.
- **Dependency.** Relying on an external provider makes its availability and correctness part of yours.
- **Standards.** Protocols such as SAML 2.0 and OpenID Connect are mature, but they are subtle; small validation mistakes lead to serious vulnerabilities.

## Solution

Establish a trust relationship between the application (the relying party) and one or more [identity providers](https://en.wikipedia.org/wiki/Identity_provider). When a user arrives, the application redirects the browser to the right provider. The provider authenticates the user however it sees fit (password, passkey, MFA, smart card) and redirects back with a signed security token containing claims: a subject identifier, the issuer, the audience, an expiry, and attributes such as email, name, or group memberships. The application validates the token and creates its own session. This is [claims-based identity](https://en.wikipedia.org/wiki/Claims-based_identity): the application trusts statements made by an issuer it has chosen to trust.

The participants are:

- **User and user agent**: the person and their browser or app, which carries redirects between parties.
- **Relying party**: your application. It never sees the user's password. It validates tokens and maps claims to local users and permissions.
- **Identity provider (IdP)**: authenticates users and issues signed tokens, using [OpenID Connect](https://en.wikipedia.org/wiki/OpenID_Connect) or [SAML](https://en.wikipedia.org/wiki/Security_Assertion_Markup_Language).
- **Federation hub or broker** (optional): a service that trusts many IdPs and presents one to your applications, so each application integrates once. Commercial identity platforms and Microsoft Entra ID often play this role.
- **Home realm discovery**: the logic that decides which IdP a user belongs to, usually from the email domain, the tenant's subdomain, or an explicit choice.
- **Trust configuration**: issuer identifiers, signing keys (often fetched from the provider's published key set), client registrations, and redirect URIs.

Federation answers *who the user is*. It does not, by itself, decide *what the user may do*. That is authorization, handled by [Role-Based Access Control](../role-based-access-control/) or [Attribute-Based Access Control](../attribute-based-access-control/) using the claims as input. It is also distinct from [Delegated Authorization](../delegated-authorization/) (OAuth 2.0), where a user lets one application call an API on their behalf and the result is an [Access Token](../access-token/) for that API, not proof of identity for the application. OpenID Connect builds the identity layer on top of OAuth 2.0, which is why the two are often confused.

## Structure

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

The browser carries the user between the application and the provider, but the token itself comes back over a direct server-to-server call, so it never travels through the browser's address bar. The application validates every claim it relies on before creating a session. Each customer organization can have its own provider; home realm discovery picks the right one at the start.

## Example

The relying party below supports several OpenID Connect providers, one per customer organization, and uses the authorization code flow with PKCE (Proof Key for Code Exchange). Token signature checking uses the widely used `jose` library, because hand-rolled JSON Web Token verification is a classic source of vulnerabilities.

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

Here is how a web handler would use it. The local account is keyed on the issuer and subject pair, not on the email address.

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

The procurement application no longer stores a single password. When a customer disables a former employee in its own directory, that person can no longer start a new session in the procurement app. Existing sessions still need a lifetime limit, which the notes below address.

## When to use

- Your users already have accounts with an organization they belong to: an employer, a school, a government, or a widely used consumer provider.
- You sell to businesses that require their own identity provider and MFA policies.
- Several of your own applications should share one sign-in.
- Partners or contractors from other organizations need access without you creating and managing their accounts.
- You want to stop storing passwords and hand credential security to a specialized provider.
- Access must end promptly when the user's home organization removes them.

## When to not use

- Machine-to-machine calls between your own services. Use workload identity, [Mutual TLS](../mutual-tls/), or client credentials instead of user federation.
- Users have no existing provider and will not create one, and your audience rejects social logins. A local account system (or a hosted identity service you operate) may be simpler.
- You need authorization decisions, not authentication. Federation tells you who someone is; it does not replace your permission model.
- The application must work fully offline or in an isolated network that cannot reach any provider.
- Regulations forbid trusting a third party for authentication of a particular population. Run your own provider and federate internally.

## Trade-offs

| Pros | Cons |
| --- | --- |
| No password storage in the application | External provider becomes part of your availability and attack surface |
| Users sign in with accounts they already have, often with SSO | Protocol details are subtle; validation mistakes are severe |
| Home organization controls MFA, lockout, and deprovisioning | Claims and formats vary across providers and need mapping |
| Cross-organization access without account copying | Troubleshooting crosses organizational boundaries |
| Centralized audit of sign-ins at the provider | Revocation is not instant for existing sessions and tokens |
| Standard protocols (OIDC, SAML) with broad support | Onboarding each new federated customer takes configuration work |

The central tension is between delegating trust and keeping control. You hand the hardest parts of authentication to parties who are better placed to do them, and in exchange you depend on those parties being available and correct, and you must validate everything they send you exactly. Keep the trust explicit and narrow: a configured list of issuers per tenant, strict token validation, short local sessions, and authorization decisions that stay in your own code.

## Implementation notes

- **Key users by issuer and subject.** Email addresses change and can be reused; the `(iss, sub)` pair is the stable identifier. Some providers also issue a separate immutable object id claim.
- **Validate everything.** Check signature, `iss`, `aud`, `exp`, `nonce`, and the `state` parameter. Pin the expected issuer per tenant so that a token from customer A's provider cannot sign a user into customer B.
- **Use the authorization code flow with PKCE.** The OAuth 2.0 Security Best Current Practice (RFC 9700) recommends PKCE and advises against the implicit flow.
- **Watch multi-tenant issuers.** Some providers use one endpoint for many organizations and put the organization in a claim. Validate that claim against the tenant you expected.
- **Limit session lifetime.** Federation controls new sign-ins; your own session cookie controls existing ones. Use modest lifetimes, re-authenticate for sensitive actions, and consider provider logout or back-channel logout notifications.
- **Map claims deliberately.** Translate provider groups into your roles through explicit, per-tenant mapping. Never trust a `role` claim from an arbitrary provider as an administrator grant.
- **Plan for provider outages.** Show a clear message when a tenant's provider is down. Avoid a local password fallback that silently reintroduces everything you removed.
- **Provision and deprovision.** Just-in-time account creation at first sign-in is simple. For timely removal of data and licenses, add SCIM (System for Cross-domain Identity Management) provisioning from the customer's directory.

## Known uses

- Microsoft Entra ID federates with external SAML and WS-Federation providers, and Entra External ID supports B2B collaboration where guest users sign in with their home accounts.
- "Sign in with Google", "Sign in with Apple", and similar consumer logins are OpenID Connect or OIDC-like federations.
- Okta, Auth0, Ping Identity, and Keycloak act as identity providers and as federation brokers for multiple upstream providers.
- Research and education networks use SAML federations (for example, eduGAIN) so that students and staff sign in to services across institutions with their home accounts.
- AWS IAM supports SAML 2.0 and OpenID Connect identity providers for federated access to the AWS console and APIs.

## Related patterns

- [Single Sign-On](../single-sign-on/): the user experience that federation commonly provides across applications.
- [Delegated Authorization](../delegated-authorization/): OAuth 2.0 grants an application access to an API on a user's behalf; federation proves identity to the application itself.
- [Access Token](../access-token/): the credential that APIs receive after a user has been authenticated, often issued by the same provider.
- [Gatekeeper](../gatekeeper/): a front component that can enforce federated authentication before requests reach the application.
- [Zero Trust Architecture](../zero-trust-architecture/): relies on strong, centralized identity for every access decision.
- [Multi-Factor Authentication](../multi-factor-authentication/): typically enforced by the identity provider, which is one reason to federate.
- [Role-Based Access Control](../role-based-access-control/) and [Attribute-Based Access Control](../attribute-based-access-control/): authorization models that consume federated claims.
- [Valet Key](../valet-key/): grants narrowly scoped, direct access to a resource, a different problem from proving who the user is.

## References and further reading

- Microsoft, "Federated Identity pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/federated-identity>
- Nat Sakimura, John Bradley, Michael B. Jones, Breno de Medeiros, and Chuck Mortimore, "OpenID Connect Core 1.0", OpenID Foundation. <https://openid.net/specs/openid-connect-core-1_0.html>
- OASIS, "Assertions and Protocols for the OASIS Security Assertion Markup Language (SAML) V2.0", 2005. <https://docs.oasis-open.org/security/saml/v2.0/saml-core-2.0-os.pdf>
- Dick Hardt (editor), "The OAuth 2.0 Authorization Framework", RFC 6749, IETF, 2012. <https://www.rfc-editor.org/rfc/rfc6749>
- Nat Sakimura, John Bradley, and Naveen Agarwal, "Proof Key for Code Exchange by OAuth Public Clients", RFC 7636, IETF, 2015. <https://www.rfc-editor.org/rfc/rfc7636>
- Michael B. Jones, John Bradley, and Nat Sakimura, "JSON Web Token (JWT)", RFC 7519, IETF, 2015. <https://www.rfc-editor.org/rfc/rfc7519>
- Torsten Lodderstedt, John Bradley, Andrey Labunets, and Daniel Fett, "Best Current Practice for OAuth 2.0 Security", RFC 9700, IETF, 2025. <https://www.rfc-editor.org/rfc/rfc9700>
- Vittorio Bertocci, *Modern Authentication with Azure Active Directory for Web Applications*, Microsoft Press, 2015.
- Microsoft, "B2B collaboration overview", Microsoft Entra External ID documentation. <https://learn.microsoft.com/en-us/entra/external-id/what-is-b2b>
- Wikipedia, "Federated identity". <https://en.wikipedia.org/wiki/Federated_identity>
