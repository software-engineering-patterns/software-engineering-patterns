---
title: Idempotency Key
slug: idempotency-key
category: resilience
kind: pattern
summary: The client attaches a unique key to each logical request so the server can recognize a retry and return the original result instead of performing the operation twice.
aliases:
  - Idempotent Request
  - Request Deduplication Key
tags:
  - idempotence
  - retries
  - http-api
  - distributed-systems
  - payments
related:
  - retry
  - idempotent-receiver
  - exponential-backoff-with-jitter
  - timeout
  - correlation-identifier
  - transactional-outbox
  - circuit-breaker
  - retry-storm
---

# Idempotency Key

## Summary

An idempotency key is a unique value the client generates once per logical operation and sends with every attempt of that operation, usually in an `Idempotency-Key` HTTP header. The server remembers each key together with the outcome of the first attempt, and when the same key arrives again it replays that outcome instead of charging the card, creating the order, or sending the email a second time. The pattern turns an unsafe, non-idempotent operation into one that clients can retry freely.

## Also known as

Idempotent Request, Request Deduplication Key. Some APIs call the value a "request ID" or "client token" (for example, the `ClientToken` parameter on several AWS APIs), although "request ID" is also widely used for tracing, which is a different job.

## Intent

Make it safe for a client to retry a state-changing request after an ambiguous failure, by letting the server detect duplicates of a logical operation and answer them with the result of the operation that already happened.

## Problem

Your mobile app sends `POST /payments` to charge a customer $42.00. The request reaches the server, the server charges the card through the payment provider, writes the payment row, and starts sending the `201 Created` response. At that moment the phone drives into a tunnel. The connection drops, and the app sees a network error.

What should the app do? It cannot tell which of three things happened:

1. The request never reached the server. Retrying is correct.
2. The server failed partway through. Retrying may or may not be correct.
3. The server succeeded and only the response was lost. Retrying charges the customer twice.

This is the core ambiguity of any remote call, made famous by the [Two Generals' Problem](https://en.wikipedia.org/wiki/Two_Generals%27_Problem): a sender that sees no acknowledgment cannot know whether the action took effect. A `GET` or a `PUT` that sets a value is [idempotent](https://en.wikipedia.org/wiki/Idempotence), so repeating it is harmless. A `POST` that creates a payment is not. Without help from the server, the client is stuck choosing between "maybe the customer is never charged" and "maybe the customer is charged twice", and support tickets follow either way.

The same problem appears without any user involved: a load balancer retries an upstream request after a timeout, a job runner re-executes a task after a worker crash, or a [Retry](../retry/) policy in a service mesh fires a second attempt that overlaps with a slow first one.

## Context and forces

- **Networks lose responses, not only requests.** Timeouts and dropped connections leave the client unsure of the outcome.
- **Retries are essential for reliability.** Transient faults are common, and refusing to retry makes the system fragile.
- **Some operations must happen at most once.** Charging money, shipping goods, issuing refunds, and sending notifications are visibly wrong when duplicated.
- **Natural deduplication keys are rare.** Two identical $42.00 payments from the same customer a minute apart may both be legitimate, so the server cannot deduplicate by payload alone.
- **The server must store something.** Remembering outcomes costs storage and adds a write on the hot path.
- **Concurrency is real.** A retry can arrive while the first attempt is still running, so a simple "have I seen this?" check is not enough.
- **Side effects are not always local.** If the operation calls a third party, the server's own database transaction cannot cover it.

## Solution

Move the knowledge of "is this the same operation?" to the only party that has it: the client. The client generates a key, typically a random [UUID](https://en.wikipedia.org/wiki/Universally_unique_identifier), when the user decides to pay, and reuses that exact key for every retry of that payment. The server keeps a table of keys. On each request it does the following:

1. **Look up the key** within the caller's scope (for example, per account or per API credential, so two tenants cannot collide).
2. **If the key is new**, record it as "in progress" together with a fingerprint of the request (method, path, and a hash of the body), perform the operation, then store the response and mark the key "completed".
3. **If the key exists and is completed**, check that the fingerprint matches and return the stored response without running the operation again.
4. **If the key exists and is still in progress**, reject the duplicate with a conflict error so the client backs off and tries later.
5. **If the key exists with a different fingerprint**, reject the request: the client reused a key for a different operation, which is a bug.
6. **Expire keys** after a retention window long enough to cover every realistic retry (often 24 hours).

The participants are:

- **Client**: generates the key once per logical operation and resends it on retries.
- **Idempotency store**: a durable table of keys, fingerprints, states, and recorded responses, with a uniqueness constraint on the scoped key.
- **Idempotent handler**: wraps the business operation, consults the store, and either executes or replays.
- **Business operation**: the non-idempotent work itself, such as charging a card.
- **Downstream services**: ideally also accept an idempotency key, so the server can pass its own key along when it retries them.

The IETF HTTPAPI working group's Internet-Draft, "The Idempotency-Key HTTP Header Field", standardizes the header name and suggests status codes: `400 Bad Request` when a required key is missing, `409 Conflict` when a request with the same key is still being processed, and `422 Unprocessable Content` when a key is reused with a different payload.

## Structure

```mermaid
sequenceDiagram
    participant C as Client
    participant H as Idempotent handler
    participant S as Idempotency store
    participant P as Payment provider
    C->>H: POST /payments (Idempotency-Key: k1)
    H->>S: insert k1 as in-progress (unique)
    S-->>H: inserted
    H->>P: charge (idempotency key k1)
    P-->>H: charge ch_123
    H->>S: save response for k1, mark completed
    H--xC: 201 Created (response lost)
    C->>H: retry POST /payments (Idempotency-Key: k1)
    H->>S: insert k1 as in-progress
    S-->>H: already exists, completed
    H-->>C: 201 Created (replayed, same body)
```

The first attempt claims the key atomically, does the work, and records the outcome. The response is lost on the way back. The retry carries the same key, finds the completed record, and gets the identical response, so the client cannot tell (and does not need to know) whether it saw the first answer or a replay. The handler also forwards the key to the payment provider, so that if the handler itself retries the provider call, the provider deduplicates too.

## Example

The server side below is framework-agnostic: an `IdempotencyStore` interface, a PostgreSQL-flavored implementation sketch, and a `withIdempotency` wrapper around the business operation.

```typescript
import { createHash } from "node:crypto";

type RecordState = "in_progress" | "completed";

interface StoredResponse {
  status: number;
  body: unknown;
}

interface IdempotencyRecord {
  scope: string;          // for example the API account id
  key: string;
  fingerprint: string;
  state: RecordState;
  response?: StoredResponse;
  lockedUntil: number;    // epoch ms; lets a crashed attempt be taken over
}

interface IdempotencyStore {
  /** Inserts a new in-progress record, or returns the existing one. Must be atomic. */
  claim(record: IdempotencyRecord): Promise<{ claimed: true } | { claimed: false; existing: IdempotencyRecord }>;
  /** Takes over an in-progress record whose lock has expired. Returns false if someone else won. */
  reclaim(scope: string, key: string, expectedLockedUntil: number, newLockedUntil: number): Promise<boolean>;
  complete(scope: string, key: string, response: StoredResponse): Promise<void>;
  release(scope: string, key: string): Promise<void>;
}

export class IdempotencyError extends Error {
  constructor(public readonly status: 400 | 409 | 422, message: string) {
    super(message);
    this.name = "IdempotencyError";
  }
}

export interface IncomingRequest {
  method: string;
  path: string;
  scope: string;
  idempotencyKey: string | undefined;
  body: unknown;
}

const LOCK_MS = 30_000;

function fingerprint(req: IncomingRequest): string {
  return createHash("sha256")
    .update(`${req.method} ${req.path}\n${JSON.stringify(req.body)}`)
    .digest("hex");
}

export async function withIdempotency(
  store: IdempotencyStore,
  req: IncomingRequest,
  operation: (key: string) => Promise<StoredResponse>,
  now: () => number = Date.now,
): Promise<StoredResponse & { replayed: boolean }> {
  const key = req.idempotencyKey?.trim();
  if (!key || key.length > 255) {
    throw new IdempotencyError(400, "A valid Idempotency-Key header is required");
  }

  const fp = fingerprint(req);
  const lockedUntil = now() + LOCK_MS;
  const result = await store.claim({ scope: req.scope, key, fingerprint: fp, state: "in_progress", lockedUntil });

  if (!result.claimed) {
    const existing = result.existing;
    if (existing.fingerprint !== fp) {
      throw new IdempotencyError(422, "Idempotency-Key was already used with a different request");
    }
    if (existing.state === "completed" && existing.response) {
      return { ...existing.response, replayed: true };
    }
    const stale = existing.lockedUntil < now();
    if (!stale || !(await store.reclaim(req.scope, key, existing.lockedUntil, lockedUntil))) {
      throw new IdempotencyError(409, "A request with this Idempotency-Key is still in progress");
    }
  }

  try {
    const response = await operation(key);
    // Record 2xx and deterministic 4xx outcomes; retrying those would give the same answer.
    if (response.status < 500) {
      await store.complete(req.scope, key, response);
    } else {
      await store.release(req.scope, key);
    }
    return { ...response, replayed: false };
  } catch (error) {
    await store.release(req.scope, key); // unexpected failure: let the client retry
    throw error;
  }
}
```

The store's `claim` relies on a unique constraint, so two concurrent attempts cannot both win. With PostgreSQL it can be a single statement:

```typescript
interface Db {
  query<T>(sql: string, params: unknown[]): Promise<{ rows: T[] }>;
}

export class PostgresIdempotencyStore implements IdempotencyStore {
  constructor(private readonly db: Db) {}

  async claim(r: IdempotencyRecord) {
    const inserted = await this.db.query<{ key: string }>(
      `INSERT INTO idempotency_keys (scope, key, fingerprint, state, locked_until, created_at)
       VALUES ($1, $2, $3, 'in_progress', to_timestamp($4 / 1000.0), now())
       ON CONFLICT (scope, key) DO NOTHING
       RETURNING key`,
      [r.scope, r.key, r.fingerprint, r.lockedUntil],
    );
    if (inserted.rows.length === 1) return { claimed: true as const };

    const { rows } = await this.db.query<IdempotencyRecord>(
      `SELECT scope, key, fingerprint, state, response,
              (extract(epoch FROM locked_until) * 1000)::bigint AS "lockedUntil"
       FROM idempotency_keys WHERE scope = $1 AND key = $2`,
      [r.scope, r.key],
    );
    return { claimed: false as const, existing: rows[0]! };
  }

  async reclaim(scope: string, key: string, expected: number, next: number) {
    const { rows } = await this.db.query(
      `UPDATE idempotency_keys SET locked_until = to_timestamp($4 / 1000.0)
       WHERE scope = $1 AND key = $2 AND state = 'in_progress'
         AND (extract(epoch FROM locked_until) * 1000)::bigint = $3
       RETURNING key`,
      [scope, key, expected, next],
    );
    return rows.length === 1;
  }

  async complete(scope: string, key: string, response: StoredResponse) {
    await this.db.query(
      `UPDATE idempotency_keys SET state = 'completed', response = $3 WHERE scope = $1 AND key = $2`,
      [scope, key, JSON.stringify(response)],
    );
  }

  async release(scope: string, key: string) {
    await this.db.query(
      `DELETE FROM idempotency_keys WHERE scope = $1 AND key = $2 AND state = 'in_progress'`,
      [scope, key],
    );
  }
}
```

Here is the payment endpoint using the wrapper. Note that it passes its own key to the provider, so the external charge is deduplicated as well.

```typescript
interface PaymentRequest { orderId: string; amountCents: number; currency: string }

declare const store: IdempotencyStore;
declare const provider: {
  charge(p: PaymentRequest, opts: { idempotencyKey: string }): Promise<{ id: string }>;
};
declare const payments: { insert(orderId: string, chargeId: string): Promise<{ paymentId: string }> };

export async function handleCreatePayment(req: IncomingRequest): Promise<StoredResponse> {
  try {
    const result = await withIdempotency(store, req, async (key) => {
      const body = req.body as PaymentRequest;
      if (!Number.isInteger(body.amountCents) || body.amountCents <= 0) {
        return { status: 422, body: { error: "amountCents must be a positive integer" } };
      }
      const charge = await provider.charge(body, { idempotencyKey: `${req.scope}:${key}` });
      const { paymentId } = await payments.insert(body.orderId, charge.id);
      return { status: 201, body: { paymentId, chargeId: charge.id } };
    });
    return { status: result.status, body: result.body };
  } catch (error) {
    if (error instanceof IdempotencyError) return { status: error.status, body: { error: error.message } };
    throw error;
  }
}
```

And the client side, which is where the pattern begins. The key is created once, outside the retry loop:

```typescript
export async function payForOrder(orderId: string, amountCents: number): Promise<{ paymentId: string }> {
  const idempotencyKey = crypto.randomUUID(); // one key per logical payment
  const body = JSON.stringify({ orderId, amountCents, currency: "USD" });

  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch("https://api.example.com/payments", {
        method: "POST",
        headers: { "content-type": "application/json", "idempotency-key": idempotencyKey },
        body,
        signal: AbortSignal.timeout(5_000),
      });
      if (res.status === 201) return (await res.json()) as { paymentId: string };
      if (res.status !== 409 && res.status < 500) throw new Error(`Payment rejected: ${res.status}`);
    } catch (error) {
      if (error instanceof Error && error.message.startsWith("Payment rejected")) throw error;
      // network error or timeout: outcome unknown, so retrying with the same key is safe
    }
    if (attempt === 5) throw new Error("Payment outcome unknown after 5 attempts");
    const delay = Math.random() * Math.min(8_000, 250 * 2 ** attempt);
    await new Promise((resolve) => setTimeout(resolve, delay));
  }
}
```

A few details matter. The key is generated before the loop, never inside it; generating a fresh key per attempt silently defeats the whole pattern. The 409 response is treated as "try again later", because the first attempt is still running. The delay uses [Exponential Backoff with Jitter](../exponential-backoff-with-jitter/) so that many clients recovering together do not synchronize. And server-side 5xx outcomes release the key, so the next attempt actually runs the operation again.

## When to use

- A public or internal API exposes non-idempotent operations (`POST` that creates, transfers, charges, sends) and clients retry on timeouts.
- Duplicates have real cost: money moved twice, two shipments, two welcome emails, double-booked inventory.
- Clients sit on unreliable networks, such as mobile apps, browsers, or IoT devices.
- Intermediaries (gateways, service meshes, job schedulers) may retry on your behalf without knowing the semantics.
- You call a third party that supports idempotency keys and you want your own retries to be safe end to end.

## When to not use

- The operation is already naturally idempotent, such as `PUT /users/42/email` with a full value, or `DELETE /carts/17`. Make the operation idempotent by design instead of adding a key table.
- A natural business key already identifies the operation uniquely, such as "one invoice per order and billing month". A unique constraint on that key is simpler and stronger.
- You are consuming messages from a queue. Use [Idempotent Receiver](../idempotent-receiver/), keyed on the message ID, which is the messaging-side form of the same idea.
- Duplicates are cheap and harmless, such as an analytics event that is counted approximately anyway.
- Reads. `GET` requests should be safe already; caching them is a different concern.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Clients can retry state-changing requests without fear of duplicates | Adds a durable write, and often a lock, on every protected request |
| Retries return the original result, so clients see one consistent outcome | Storage grows with traffic and needs a retention and cleanup policy |
| Works for operations with no natural deduplication key | Correctness depends on clients reusing keys properly, which you cannot enforce |
| Composes end to end when downstream services accept keys too | Atomicity between the key record and external side effects is hard |
| Standard header and status codes are emerging, so clients know what to expect | Replayed responses can be stale if the resource changed after the first call |

The central tension is between what the server can make atomic and what the operation actually touches. When the business change and the key record live in the same database, you can commit them in one transaction and the pattern is airtight. When the operation calls a payment provider, sends an email, or publishes an event, there is a window in which the side effect happened but the key was not yet marked completed. You close that window by pushing idempotency outward (passing a derived key to the provider), by recording progress in steps so a reclaimed attempt resumes rather than restarts, or by deferring side effects through a [Transactional Outbox](../transactional-outbox/). The key alone guarantees nothing; it is the hook the rest of the design hangs on.

## Implementation notes

- **Scope keys to the caller.** Key uniqueness should be per account or per credential. A global namespace lets one tenant's bug collide with another's request.
- **Fingerprint the request.** Storing a hash of the method, path, and body catches clients that reuse a key for a different operation. Return 422 rather than replaying a response that belongs to a different request.
- **Decide which outcomes to record.** Successes and deterministic client errors (validation failures) are safe to replay. Transient server errors usually are not: release the key so a retry runs again.
- **Handle crashes mid-operation.** A lock with an expiry (`lockedUntil` in the example) lets a later retry take over an attempt whose process died. Brandur Leach's write-up of Stripe-style keys goes further with "atomic phases" and recovery points, so a resumed attempt skips the steps that already committed.
- **Pick a retention window.** Stripe documents that keys can be pruned after at least 24 hours. Your window must exceed your clients' longest retry horizon, including offline mobile queues.
- **Signal replays.** Some APIs add a response header indicating a replayed result. It helps debugging without changing client logic.
- **Do not confuse it with tracing.** A [Correlation Identifier](../correlation-identifier/) ties related messages or log lines together and is expected to repeat across many hops; an idempotency key identifies one logical operation and changes whenever the user intends a new one.
- **Test the ugly paths.** Simulate a dropped response after commit, two concurrent requests with the same key, a key reused with a different body, and a process crash between the provider call and `complete`. An injectable clock makes lock expiry testable without sleeping.

## Known uses

- Stripe's API accepts an `Idempotency-Key` header on `POST` requests and replays the saved result, including errors, for retries with the same key.
- Many payment APIs, including those of Adyen, PayPal, and Square, offer comparable idempotency key mechanisms on payment-creating calls.
- Several AWS APIs, such as Amazon EC2 `RunInstances`, accept a `ClientToken` parameter to make creation requests idempotent, as described in the Amazon Builders' Library.
- The IETF HTTPAPI working group is standardizing the `Idempotency-Key` request header in an Internet-Draft.

## Related patterns

- [Retry](../retry/): the reason this pattern exists; an idempotency key is what makes retrying a non-idempotent request safe.
- [Idempotent Receiver](../idempotent-receiver/): the messaging counterpart, where the consumer deduplicates by message ID; Idempotency Key is the request/response form driven by a client-chosen key.
- [Exponential Backoff with Jitter](../exponential-backoff-with-jitter/): spaces out the retries that the key makes safe.
- [Timeout](../timeout/): creates the ambiguous "did it happen?" failures that idempotency keys resolve.
- [Correlation Identifier](../correlation-identifier/): looks similar (an ID in a header) but links related messages instead of deduplicating operations.
- [Transactional Outbox](../transactional-outbox/): makes side effects such as event publication commit atomically with the key record.
- [Circuit Breaker](../circuit-breaker/): stops retries during sustained outages; keys keep the retries that do happen harmless.
- [Retry Storm](../retry-storm/): the anti-pattern of uncontrolled retries; keys prevent duplicate effects but do not reduce the load.

## References and further reading

- Jayadeba Jena and Sanjay Dalal, "The Idempotency-Key HTTP Header Field", IETF Internet-Draft, HTTPAPI working group. <https://datatracker.ietf.org/doc/draft-ietf-httpapi-idempotency-key-header/>
- Stripe, "Idempotent requests", Stripe API reference. <https://docs.stripe.com/api/idempotent_requests>
- Brandur Leach, "Designing robust and predictable APIs with idempotency", Stripe blog, 2017. <https://stripe.com/blog/idempotency>
- Brandur Leach, "Implementing Stripe-like Idempotency Keys in Postgres", brandur.org, 2017. <https://brandur.org/idempotency-keys>
- Malcolm Featonby, "Making retries safe with idempotent APIs", Amazon Builders' Library. <https://aws.amazon.com/builders-library/making-retries-safe-with-idempotent-APIs/>
- R. Fielding, M. Nottingham, and J. Reschke (editors), RFC 9110, "HTTP Semantics", IETF, 2022, section 9.2.2, "Idempotent Methods". <https://www.rfc-editor.org/rfc/rfc9110#section-9.2.2>
- Chris Richardson, "Pattern: Idempotent Consumer", microservices.io. <https://microservices.io/patterns/communication-style/idempotent-consumer.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017, chapter 12, which discusses end-to-end request identifiers for exactly-once effects.
- Wikipedia, "Idempotence". <https://en.wikipedia.org/wiki/Idempotence>
