---
title: Problem Details
slug: problem-details
category: api-design
kind: pattern
summary: Report HTTP API errors in one standard, machine-readable JSON shape with a type URI, title, status, detail, and optional extension fields.
aliases:
  - Problem JSON
  - RFC 9457 errors
  - Error Report
tags:
  - http
  - rest
  - error-handling
  - interoperability
related:
  - result-type
  - error-hiding
  - input-validation
  - fail-fast
  - content-negotiation
  - batch-request
  - conditional-request
  - api-versioning
---

# Problem Details

## Summary

Problem Details is a standard format, defined in RFC 9457, for the body of an HTTP error response. Every error is a JSON (or XML) object with a `type` URI that identifies the kind of problem, a short `title`, the `status` code, a human-readable `detail`, an `instance` identifying this occurrence, and any extension members the problem type defines. Clients get one parser for all errors and can branch on `type` instead of scraping message strings.

## Also known as

Problem JSON (from the media type `application/problem+json`), RFC 7807 errors (the earlier RFC, now obsoleted by RFC 9457), and Error Report in *Patterns for API Design*.

## Intent

Give HTTP APIs a single, documented, machine-readable error shape, so clients can react to specific problems programmatically, humans can understand them, and every service in an organization stops inventing its own error envelope.

## Problem

A payments platform has grown to a dozen services. A mobile team integrating checkout collects the error bodies they see:

```text
{"error": "card_declined"}
{"errors": [{"code": 1042, "msg": "Invalid amount"}]}
{"success": false, "message": "Customer not found"}
<html><body><h1>502 Bad Gateway</h1></body></html>
"Something went wrong"
```

Each service picked its own shape. The client contains five error parsers, and two of them match on English message text, which broke last month when someone fixed a typo. Validation errors cannot be mapped to form fields because only one service says which field failed. Support cannot correlate a user's error screenshot with a log line because nothing in the body identifies the occurrence. When a gateway in front of everything returns its own HTML error page, the app crashes trying to parse it as JSON.

The status code alone is not enough. "403 Forbidden" might mean "your plan does not include this feature", "your account is suspended", or "this card belongs to another customer", and the client should do something different in each case.

## Context and forces

- **Status codes are coarse.** There are a few dozen of them and thousands of distinct problems.
- **Clients need stable identifiers.** Matching on human-readable text breaks whenever wording or language changes.
- **Humans need explanations.** Developers debugging an integration want a readable sentence and a link to documentation.
- **Some problems carry data.** A validation failure should say which fields failed; an out-of-credit error might include the balance.
- **Errors must not leak internals.** Stack traces, SQL, and hostnames in error bodies are a security risk.
- **Many teams, one platform.** Without a shared standard, each team invents a slightly different envelope.
- **Intermediaries generate errors too.** Gateways, load balancers, and frameworks produce their own error responses.

## Solution

Return every error with the media type `application/problem+json` and a body built from these standard members:

- **`type`**: a URI reference that identifies the problem type, such as `https://api.example.com/problems/insufficient-funds`. This is the stable, machine-readable identifier clients branch on. Ideally it resolves to documentation. When absent, it defaults to `about:blank`, meaning "nothing more specific than the status code".
- **`title`**: a short, human-readable summary of the problem type. It should not change from occurrence to occurrence.
- **`status`**: the HTTP status code, repeated for convenience when the body is logged or relayed without its headers.
- **`detail`**: a human-readable explanation of this specific occurrence. Clients should not parse it.
- **`instance`**: a URI reference identifying this occurrence, useful for support and log correlation.

A **problem type** may define **extension members**: extra fields with a documented meaning, such as `balance` and `accounts` for an out-of-credit problem, or an `errors` array of field-level validation failures. Clients must ignore extensions they do not recognize, so you can add them without breaking anyone.

The participants are:

- **Problem type registry**: the documented list of `type` URIs your API can return, with their titles, status codes, and extensions. IANA also maintains a registry of common problem types under RFC 9457.
- **Domain errors**: exceptions or result values in the service that carry a problem type and occurrence details.
- **Error mapper**: one place, typically middleware, that turns domain errors and unexpected exceptions into problem responses, and nothing else.
- **Client error handler**: parses any `application/problem+json` body and dispatches on `type`.

## Structure

```mermaid
flowchart LR
    H[Route handler] -->|throws| E{Error mapper}
    E -->|known ApiProblem| P1[problem+json: specific type, extensions]
    E -->|validation failure| P2[problem+json: validation type, errors array]
    E -->|unexpected error| P3[problem+json: about:blank 500, instance id only]
    E --> L[(Log with instance id and stack trace)]
    P1 --> C[Client: switch on type]
    P2 --> C
    P3 --> C
```

Route handlers never write error bodies themselves. They throw (or return) a typed problem, and the error mapper serializes it. Known problems keep their specific type and extensions. Unexpected exceptions become a generic `500` with no internals in the body, while the full stack trace goes to the log under the same `instance` identifier the client sees. The client has one parser and a `switch` on `type`.

## Example

The checkout service defines its problem types once, throws them from domain code, and maps everything in one middleware function.

```typescript
export interface ProblemDocument {
  type: string;
  title: string;
  status: number;
  detail?: string;
  instance?: string;
  [extension: string]: unknown;
}

const PROBLEM_BASE = "https://api.example.com/problems";

export class ApiProblem extends Error {
  constructor(
    public readonly type: string,
    public readonly title: string,
    public readonly status: number,
    public readonly detail?: string,
    public readonly extensions: Record<string, unknown> = {},
  ) {
    super(detail ?? title);
  }
}

export class InsufficientFunds extends ApiProblem {
  constructor(balanceCents: number, requiredCents: number, accountUri: string) {
    super(
      `${PROBLEM_BASE}/insufficient-funds`,
      "Insufficient funds",
      403,
      `Balance is ${balanceCents} cents; this payment needs ${requiredCents} cents.`,
      { balanceCents, requiredCents, accounts: [accountUri] },
    );
  }
}

export interface FieldError {
  pointer: string; // JSON Pointer into the request body, for example "/amount"
  detail: string;
}

export class ValidationFailed extends ApiProblem {
  constructor(errors: FieldError[]) {
    super(`${PROBLEM_BASE}/validation-failed`, "Request body is invalid", 422,
      `${errors.length} field(s) failed validation.`, { errors });
  }
}

export function toProblemResponse(error: unknown, log: (entry: object) => void): Response {
  const instance = `urn:uuid:${crypto.randomUUID()}`;
  let body: ProblemDocument;

  if (error instanceof ApiProblem) {
    body = {
      ...error.extensions,
      type: error.type,
      title: error.title,
      status: error.status,
      detail: error.detail,
      instance,
    };
    log({ level: "info", instance, type: error.type });
  } else {
    // Never leak internals: the stack trace goes to the log, not the client.
    body = { type: "about:blank", title: "Internal Server Error", status: 500, instance };
    log({ level: "error", instance, error: error instanceof Error ? error.stack : String(error) });
  }

  return new Response(JSON.stringify(body), {
    status: body.status,
    headers: { "content-type": "application/problem+json" },
  });
}
```

A route handler throws domain problems and lets the mapper do the rest.

```typescript
interface PaymentRequest { amountCents: number; currency: string; accountId: string }

interface Ledger { balanceOf(accountId: string): Promise<number> }

function validate(input: Partial<PaymentRequest>): PaymentRequest {
  const errors: FieldError[] = [];
  if (!Number.isInteger(input.amountCents) || (input.amountCents ?? 0) <= 0) {
    errors.push({ pointer: "/amountCents", detail: "Must be a positive integer." });
  }
  if (!/^[A-Z]{3}$/.test(input.currency ?? "")) {
    errors.push({ pointer: "/currency", detail: "Must be an ISO 4217 code such as USD." });
  }
  if (!input.accountId) errors.push({ pointer: "/accountId", detail: "Required." });
  if (errors.length > 0) throw new ValidationFailed(errors);
  return input as PaymentRequest;
}

export async function createPayment(request: Request, ledger: Ledger): Promise<Response> {
  try {
    const payment = validate((await request.json()) as Partial<PaymentRequest>);
    const balance = await ledger.balanceOf(payment.accountId);
    if (balance < payment.amountCents) {
      throw new InsufficientFunds(balance, payment.amountCents, `/accounts/${payment.accountId}`);
    }
    // ... charge and persist
    return Response.json({ status: "accepted" }, { status: 201 });
  } catch (error) {
    return toProblemResponse(error, (entry) => console.log(JSON.stringify(entry)));
  }
}
```

The client has exactly one error path. It checks the media type, so an HTML page from a misbehaving proxy is handled as a generic failure instead of crashing a JSON parser.

```typescript
async function readProblem(response: Response): Promise<ProblemDocument> {
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.startsWith("application/problem+json")) {
    return (await response.json()) as ProblemDocument;
  }
  return { type: "about:blank", title: response.statusText || "Error", status: response.status };
}

async function pay(payment: PaymentRequest, showFieldErrors: (errors: FieldError[]) => void): Promise<string> {
  const response = await fetch("https://api.example.com/v1/payments", {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, application/problem+json" },
    body: JSON.stringify(payment),
  });
  if (response.ok) return "Payment accepted";

  const problem = await readProblem(response);
  switch (problem.type) {
    case `${PROBLEM_BASE}/validation-failed`:
      showFieldErrors(problem.errors as FieldError[]);
      return "Please fix the highlighted fields";
    case `${PROBLEM_BASE}/insufficient-funds`:
      return `Top up your account: ${problem.detail}`;
    default:
      return `Payment failed (reference ${problem.instance ?? "none"})`;
  }
}
```

The `instance` value shown to the user lets support find the exact log line. The validation `errors` extension uses JSON Pointers, the approach RFC 9457 itself illustrates for reporting several validation problems in one response.

## When to use

- You are building an HTTP API, especially one consumed by teams or companies you do not control.
- Several services or teams expose APIs and you want one error shape across all of them.
- Clients need to react differently to different errors that share a status code.
- Validation failures must be mapped to specific input fields in a user interface.
- Support and operations need to correlate a client-visible error with server logs.

## When to not use

- Your API is not HTTP. gRPC has its own `google.rpc.Status` model with typed details, described in Google's AIP-193; use the native mechanism of the protocol.
- You already have a widely adopted, documented error format (for example, a published platform standard) and switching would break many clients. Consider offering problem details through [Content Negotiation](../content-negotiation/) or in a new [API version](../api-versioning/) instead.
- The "error" is a normal business outcome the client expects, such as "no matching flights". Return it as a successful response with an empty result, not as a problem.
- Inside a single process. Use exceptions or a [Result Type](../result-type/) in code and convert to problem details only at the HTTP boundary.

## Trade-offs

| Pros | Cons |
| --- | --- |
| One parser for every error from every service | Requires discipline: every service and gateway must comply |
| Stable `type` URIs replace fragile string matching | Problem types are API contract and need documentation and versioning |
| Extensions carry structured data without breaking clients | Easy to overuse `detail` for data clients will then parse |
| Standard media type supported by many frameworks | Teams argue over granularity: too many types or too few |
| `instance` links client errors to server logs | Gateways and proxies may still return non-compliant errors |

The central tension is between expressiveness and stability. Every problem type you define is a promise: clients will branch on it, so you cannot rename or remove it casually. Define too few types and clients go back to parsing `detail`; define too many and the registry becomes noise. Aim for one type per distinct thing a client can do about the problem. If two errors lead to the same client reaction, they can share a type and differ in `detail`.

## Implementation notes

- **Map errors in one place.** Middleware or an exception filter turns domain errors into problems. Handlers should not hand-craft error JSON.
- **Do not leak.** Never put stack traces, SQL, internal hostnames, or secrets into `detail` or extensions. Log them against the `instance` identifier instead; this is the opposite of [Error Hiding](../error-hiding/), which swallows the information entirely.
- **Make `type` URIs resolvable.** A page at the type URI describing the problem, its extensions, and what to do helps every integrator. RFC 9457 allows non-resolvable URIs, but documentation is better.
- **Use `about:blank` sparingly.** It is right for generic failures that need no more than the status code, such as an unexpected `500`.
- **Keep `status` consistent with the HTTP status line.** A mismatch confuses clients and monitoring.
- **Use it for per-item errors too.** In a [Batch Request](../batch-request/) response, each failed item can carry a problem object.
- **Configure the edges.** API gateways, load balancers, and frameworks should be configured to emit problem details for errors they generate, such as `404`, `413`, and `429`.
- **Validate early.** [Input Validation](../input-validation/) and [Fail Fast](../fail-fast/) at the boundary produce clear validation problems before deeper code fails obscurely.
- **Test the contract.** Include error responses in contract tests and in your OpenAPI description, not only the happy path.

## Known uses

- ASP.NET Core has built-in `ProblemDetails` support and can generate problem responses for API errors automatically.
- Spring Framework 6 introduced `ProblemDetail` and `ErrorResponse` for RFC 7807 style error bodies in Spring MVC and WebFlux.
- Zalando's RESTful API guidelines require problem JSON for error responses.
- IANA maintains the HTTP Problem Types registry established by RFC 9457.

## Related patterns

- [Result Type](../result-type/): the in-process way to model failures; convert to problem details at the HTTP boundary.
- [Error Hiding](../error-hiding/): the anti-pattern of swallowing error information; problem details expose the right information to the right audience.
- [Input Validation](../input-validation/): the main source of `422` validation problems.
- [Fail Fast](../fail-fast/): reject bad requests early with a precise problem.
- [Content Negotiation](../content-negotiation/): lets clients ask for `application/problem+json` or `application/problem+xml`.
- [Batch Request](../batch-request/): uses problem objects for per-item failures.
- [Conditional Request](../conditional-request/): `412` and `428` responses benefit from a problem body that explains how to recover.
- [API Versioning](../api-versioning/): adopting problem details in an existing API is a contract change to roll out deliberately.

## References and further reading

- M. Nottingham, E. Wilde, and S. Dalal, RFC 9457, "Problem Details for HTTP APIs", IETF, 2023. <https://www.rfc-editor.org/rfc/rfc9457>
- M. Nottingham and E. Wilde, RFC 7807, "Problem Details for HTTP APIs", IETF, 2016. The original specification, now obsoleted by RFC 9457. <https://www.rfc-editor.org/rfc/rfc7807>
- IANA, "HTTP Problem Types" registry. <https://www.iana.org/assignments/http-problem-types>
- Google, "AIP-193: Errors", API Improvement Proposals. The error model for Google APIs, an alternative approach. <https://google.aip.dev/193>
- Microsoft, "Handle errors in ASP.NET Core APIs", ASP.NET Core documentation. <https://learn.microsoft.com/en-us/aspnet/core/fundamentals/error-handling-api>
- Spring, "Error Responses", Spring Framework reference documentation. <https://docs.spring.io/spring-framework/reference/web/webmvc/mvc-ann-rest-exceptions.html>
- Zalando, "RESTful API and Event Guidelines". <https://opensource.zalando.com/restful-api-guidelines/>
- Olaf Zimmermann, Mirko Stocker, Daniel Lübke, Uwe Zdun, and Cesare Pautasso, *Patterns for API Design*, Addison-Wesley, 2022. Describes the Error Report pattern. <https://www.informit.com/store/patterns-for-api-design-simplifying-integration-with-9780137670109>
- Wikipedia, "List of HTTP status codes". <https://en.wikipedia.org/wiki/List_of_HTTP_status_codes>
