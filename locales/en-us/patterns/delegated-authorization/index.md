---
title: Delegated Authorization
slug: delegated-authorization
category: security
kind: pattern
summary: Let a user grant a third-party application limited, revocable access to their resources on another service without handing over their password.
aliases:
  - OAuth-style delegation
  - Authorization delegation
tags:
  - authorization
  - oauth
  - api-security
  - identity
related:
  - access-token
  - federated-identity
  - single-sign-on
  - valet-key
  - principle-of-least-privilege
  - api-key
  - policy-enforcement-point
  - capability-based-security
---

# Delegated Authorization

## Summary

Delegated authorization lets a resource owner (usually a person) allow a client application to act on their behalf at a resource server, within a limited scope and for a limited time, without the client ever seeing the owner's credentials. A dedicated authorization server asks the owner for consent and then issues the client a token that encodes what was granted. OAuth 2.0 is the dominant standard for this pattern.

## Also known as

OAuth-style delegation, authorization delegation. People often say "OAuth" when they mean the pattern, and "Sign in with X" when they mean the authentication layer built on top of it (OpenID Connect), which is a different concern.

## Intent

Allow one party to grant another party a narrow, explicit, revocable subset of its own rights at a third service, while keeping the granting party's credentials private and keeping the resource server in control of what each grant permits.

## Problem

You run a bookkeeping app. Your users want it to import transactions from their bank automatically every night. Before delegation standards existed, the obvious way was the password anti-pattern: ask the user for their online banking username and password, store them, and log in as the user to scrape the data.

Look at what that grants. Your app can now do everything the user can do: move money, change the mailing address, close the account. The bank cannot tell your app's requests from the user's, so it cannot limit them, audit them separately, or shut off your app without forcing the user to change their password (which also breaks every other app they gave it to). If your database leaks, the attacker gets bank passwords. If the bank turns on [multi-factor authentication](../multi-factor-authentication/), your nightly import breaks. And the user has been trained to type their bank password into third-party websites, which is exactly what phishers want.

What the user actually wants to say is: "this app may read my transactions, nothing else, until I change my mind." There is no way to say that with a password.

## Context and forces

- **Least privilege.** The client needs a small slice of the owner's rights, so it should hold only that slice (see [Principle of Least Privilege](../principle-of-least-privilege/)).
- **Credential secrecy.** The owner's password should be entered only at the service that issued it. Every additional party that sees it is another place it can leak.
- **Revocation.** The owner must be able to cut off one client without affecting the others or changing their password.
- **Attribution.** The resource server wants to know which client made a request, on whose behalf, so it can rate-limit, audit, and block misbehaving clients.
- **Usability.** Consent screens must be understandable, or users will click "Allow" on anything.
- **Many client types.** Server-side web apps, single-page apps, mobile apps, command-line tools, and devices without keyboards all need a flow they can complete securely.
- **Token theft.** Whatever replaces the password becomes the new thing worth stealing.

## Solution

Separate the act of granting from the act of using. Introduce an **authorization server** that authenticates the resource owner, shows them what the client is asking for, records their consent, and issues tokens. The client never handles the owner's password. It redirects the owner to the authorization server, receives a short-lived **authorization code** back, and exchanges that code (plus proof that it is the same client that started the flow) for an **[access token](../access-token/)**. The token is bounded by **scopes** (named slices of permission such as `transactions:read`), an **audience** (which resource server it is good for), and an **expiry**. A longer-lived **refresh token** may let the client get new access tokens without bothering the owner again, until the owner revokes the grant.

The participants, using the vocabulary of [OAuth 2.0](https://en.wikipedia.org/wiki/OAuth) (RFC 6749):

- **Resource owner**: the user who owns the data and can grant access to it.
- **Client**: the third-party application requesting access.
- **Authorization server**: authenticates the owner, obtains consent, and issues tokens.
- **Resource server**: the API that holds the protected data; it validates tokens and enforces scopes.
- **Grant**: the recorded decision "owner O allows client C scopes S", which tokens are derived from and which revocation deletes.

The key property is that authority flows from the owner, through an explicit grant, into a token that carries less authority than the owner has. The resource server never has to trust the client's word; it trusts tokens minted by the authorization server.

## Structure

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

The browser carries the owner to the authorization server and back, so the owner types their password only there. The `state` parameter ties the callback to the session that started it, which blocks cross-site request forgery. Proof Key for Code Exchange (PKCE, RFC 7636) makes a stolen authorization code useless without the matching `code_verifier`. The token exchange happens on a back channel, and the resource server decides each request on the token alone.

## Example

Here is the client side for the bookkeeping app: start the authorization code flow with PKCE, handle the callback, and refresh tokens before calling the bank's API. It uses only the Web Crypto and `fetch` APIs available in modern Node.js and browsers.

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

And the usage, inside the bookkeeping app's routes and nightly job:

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

On the bank's side, the resource server checks every request: the token's signature or introspection result, that its audience is this API, that it has not expired, and that it carries `transactions:read` for this endpoint. A request to `POST /transfers` with this token fails with `403` because the grant never included that scope, which is the whole point.

## When to use

- A third-party or first-party client needs to call an API on behalf of a user, and you do not want that client to handle the user's credentials.
- You run a platform with an ecosystem of integrations (accounting, calendars, code hosting, payments) and need per-integration consent, revocation, and auditing.
- Users must be able to see and revoke which applications can access their data.
- Mobile, single-page, or command-line apps need API access and cannot keep a long-lived secret safely.
- A service needs to call another service on a user's behalf with reduced rights, using token exchange (RFC 8693) rather than forwarding the original token.

## When to not use

- Your own server-side code calls your own database or internal service with its own identity and no user in the loop. A service identity, [Mutual TLS](../mutual-tls/), or workload credentials are simpler.
- You need to know who the user is, not what a client may do. Use an authentication protocol such as OpenID Connect, [Federated Identity](../federated-identity/), or [Single Sign-On](../single-sign-on/); an access token alone is not proof of login to your app.
- The "client" is a one-off script owned by the same person who owns the data. A personal [API Key](../api-key/) with narrow scopes may be enough.
- You need to share one specific object for a short time with anyone holding a link. A signed URL ([Valet Key](../valet-key/)) is smaller and needs no consent screen.
- Fine-grained rules about which records a user may see. Delegation decides what the client may do for the user; you still need [Role-Based Access Control](../role-based-access-control/), [Attribute-Based Access Control](../attribute-based-access-control/), or [Relationship-Based Access Control](../relationship-based-access-control/) to decide what the user may do at all.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Clients never see the owner's password | Several moving parts: authorization server, redirects, token storage, refresh |
| Access is limited by scope, audience, and lifetime | Scopes are coarse; designing them well is hard and changing them later is harder |
| Per-client revocation and auditing | Bearer tokens are as good as passwords to whoever steals them during their lifetime |
| Works across organizations and client types | Redirect-based flows are easy to misconfigure (open redirects, missing `state`, wildcard redirect URIs) |
| Standardized, with mature libraries and providers | Consent fatigue: users approve whatever they are shown |
| Resource server can enforce rules without trusting the client | Revocation of self-contained tokens is delayed until they expire |

The central tension is between granularity and usability. Fine-grained scopes and short token lifetimes shrink the damage from a leaked token or a greedy client, but they produce long consent screens, more refresh traffic, and integrations that break when a new feature needs a scope nobody asked for. Coarse scopes are easy to approve and easy to abuse. Start with a small set of scopes that match what users understand ("read your transactions", "make payments"), keep access tokens short-lived, and let refresh tokens and revocation carry the long-term relationship.

## Implementation notes

- **Use the authorization code flow with PKCE for every client type**, including confidential ones. The OAuth 2.0 Security Best Current Practice (RFC 9700) deprecates the implicit grant and the resource owner password credentials grant.
- **Register exact redirect URIs.** Wildcards and prefix matching have caused real token leaks. Validate the `state` value and bind it to the user's session.
- **Restrict audience.** A token minted for the bank's transactions API should be rejected by the bank's card API. Resource indicators (RFC 8707) let the client ask for a token bound to one resource.
- **Prefer short access tokens and rotating refresh tokens.** Detect refresh-token reuse and revoke the whole grant when it happens; reuse means two parties hold the same token.
- **Do not forward user tokens deep into your microservices.** Exchange them for narrower, audience-specific tokens at each hop, or have an edge [Policy Enforcement Point](../policy-enforcement-point/) translate them into internal identities.
- **Store tokens like secrets.** Encrypt refresh tokens at rest and keep them out of logs, URLs, and browser storage that scripts can read (see [Secrets Management](../secrets-management/)).
- **Test the unhappy paths:** denied consent, expired code, replayed `state`, revoked grant, and a resource server that returns `401` mid-job.

## Known uses

- OAuth 2.0 is used by Google, Microsoft, GitHub, Slack, Salesforce, and most public APIs that integrate with third-party apps.
- Open banking regimes, such as the UK Open Banking standard and the Financial-grade API (FAPI) profiles from the OpenID Foundation, build on OAuth 2.0 for account access consent.
- Identity providers such as Keycloak, Okta, Auth0, and Microsoft Entra ID act as authorization servers.
- The GitHub "OAuth apps" and "GitHub Apps" models both let users or organizations grant scoped access to repositories without sharing passwords.

## Related patterns

- [Access Token](../access-token/): the artifact this pattern produces; that entry covers token formats and validation in depth.
- [Federated Identity](../federated-identity/): delegates authentication to an external identity provider; delegated authorization delegates permission. OpenID Connect combines the two.
- [Single Sign-On](../single-sign-on/): one login for many apps, often implemented with the same authorization server.
- [Valet Key](../valet-key/): a narrower, link-based grant for one resource, with no consent flow.
- [Capability-Based Security](../capability-based-security/): scoped tokens behave like network capabilities; the same reasoning about attenuation applies.
- [Principle of Least Privilege](../principle-of-least-privilege/): the reason scopes exist.
- [API Key](../api-key/): identifies a calling application, usually with the developer's own authority rather than a user's delegated authority.
- [Policy Enforcement Point](../policy-enforcement-point/): where the resource server checks the token and scopes on every request.

## References and further reading

- Dick Hardt (editor), "The OAuth 2.0 Authorization Framework", RFC 6749, IETF, 2012. <https://www.rfc-editor.org/rfc/rfc6749>
- Nat Sakimura, John Bradley, and Naveen Agarwal, "Proof Key for Code Exchange by OAuth Public Clients", RFC 7636, IETF, 2015. <https://www.rfc-editor.org/rfc/rfc7636>
- Torsten Lodderstedt, John Bradley, Andrey Labunets, and Daniel Fett, "Best Current Practice for OAuth 2.0 Security", RFC 9700, IETF, 2025. <https://www.rfc-editor.org/rfc/rfc9700>
- Michael B. Jones and others, "OAuth 2.0 Token Exchange", RFC 8693, IETF, 2020. <https://www.rfc-editor.org/rfc/rfc8693>
- Brian Campbell, John Bradley, and Hannes Tschofenig, "Resource Indicators for OAuth 2.0", RFC 8707, IETF, 2020. <https://www.rfc-editor.org/rfc/rfc8707>
- Justin Richer and Antonio Sanso, *OAuth 2 in Action*, Manning, 2017. <https://www.manning.com/books/oauth-2-in-action>
- OWASP, "OAuth 2.0 Protocol Cheat Sheet", OWASP Cheat Sheet Series. <https://cheatsheetseries.owasp.org/cheatsheets/OAuth2_Cheat_Sheet.html>
- OAuth community site, "OAuth 2.0". <https://oauth.net/2/>
- Wikipedia, "OAuth". <https://en.wikipedia.org/wiki/OAuth>
