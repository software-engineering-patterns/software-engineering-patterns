---
title: API-First Design
slug: api-first-design
category: api-design
kind: pattern
summary: Design, review, and publish an API's machine-readable contract before writing the code that implements or consumes it, and treat that contract as the source of truth.
aliases:
  - Contract-First Design
  - Design-First API Development
tags:
  - openapi
  - contracts
  - api-governance
  - code-generation
related:
  - consumer-driven-contracts
  - api-versioning
  - resource-oriented-design
  - problem-details
  - published-language
  - open-host-service
  - tolerant-reader
  - schema-federation
---

# API-First Design

## Summary

API-First Design makes the API contract the first artifact of a feature, not a by-product of the implementation. You write the contract in a machine-readable description language such as the [OpenAPI Specification](https://en.wikipedia.org/wiki/OpenAPI_Specification), review it with the people who will consume it, lint it against shared guidelines, and only then generate types, mocks, and documentation from it. Providers and consumers build in parallel against the same document, and automated checks keep the implementation honest.

## Also known as

Contract-First Design, Design-First API Development. "Contract-first" is the older term from the SOAP and WSDL era; "design-first" is often used to contrast with "code-first", where the description is generated from annotated server code.

## Intent

Make the interface a deliberate design decision that consumers can see, discuss, and build against before any implementation exists, so that the API serves the people who call it rather than mirroring the internals of the service that answers it.

## Problem

A clinic scheduling company is building a new appointments service. The backend team starts coding on Monday. They model the database, write handlers, and add annotations so a framework can generate an OpenAPI document. Three weeks later they publish the document.

Now the problems surface. The mobile team needed to search open slots by clinic and specialty; the API only lists appointments by patient. Dates come back as local time strings without offsets, which the front end cannot place on a calendar across time zones. Errors are a mix of plain-text messages and ad hoc JSON. Field names leak the database: `appt_dt`, `prov_fk`. The partner integrations team, who had been waiting for the API, discovers that creating an appointment is not safe to retry.

Every fix is now a breaking change to code that is already tested and half-deployed. The mobile team has been building against a hand-written mock that does not match reality, so their work needs rework too. The generated document describes what the service does, accurately, but nobody ever decided what it should do.

## Context and forces

- **Interfaces outlive implementations.** Once external consumers depend on an API, its shape is expensive to change, while the code behind it can be rewritten freely.
- **Consumers know what they need.** The people calling the API understand its use cases better than the people implementing it, but code-first workflows hear from them last.
- **Teams want to work in parallel.** Front-end, mobile, and partner teams should not wait for a backend to be finished before they can start.
- **Consistency matters at scale.** An organization with 200 APIs wants them to paginate, version, and report errors the same way.
- **Documents drift.** A specification nobody checks against the running service soon describes an API that does not exist.
- **Design takes time.** Reviewing a contract up front delays the first line of code and can feel like ceremony for small, internal endpoints.

## Solution

Reverse the usual order. The contract comes first, in a standard [interface description language](https://en.wikipedia.org/wiki/Interface_description_language) (OpenAPI for HTTP APIs, AsyncAPI for event-driven ones, GraphQL SDL or Protocol Buffers for others). Everything else is derived from it or verified against it.

A typical workflow:

1. **Design** the contract from consumer use cases: resources, operations, request and response schemas, error formats, and security requirements.
2. **Review** it as a pull request, with consumers as reviewers. This is where naming, pagination, and idempotency get argued about, while changes still cost nothing.
3. **Lint** it automatically against the organization's API guidelines, so style rules are enforced by a machine and reviews can focus on meaning.
4. **Mock** it. A mock server generated from the contract lets consumers integrate on day one.
5. **Generate** types, client SDKs, and server stubs from it, so neither side hand-copies field names.
6. **Verify** that the implementation conforms: validate requests and responses against the contract in tests, and fail the build on drift.
7. **Evolve** it under change control: a diff tool flags breaking changes before they merge.

The participants are:

- **API contract**: the machine-readable description, versioned in source control. It is the single source of truth.
- **API guidelines**: the organization's design rules (naming, errors, pagination, versioning), ideally encoded as lint rules.
- **Provider**: the team implementing the API, building against generated server types.
- **Consumers**: client teams and partners, building against generated clients and the mock.
- **Toolchain**: linter, mock server, code generator, breaking-change detector, and contract test runner, all driven by the contract.

The important shift is social as much as technical. The contract becomes the place where provider and consumer meet, and the tooling keeps that meeting point from drifting.

## Structure

```mermaid
flowchart TD
    UseCases[Consumer use cases] --> Contract[OpenAPI contract in Git]
    Guidelines[API guidelines as lint rules] --> Lint{Lint and review}
    Contract --> Lint
    Lint -->|approved| Mock[Mock server]
    Lint -->|approved| Gen[Generated types and clients]
    Lint -->|approved| Docs[Reference documentation]
    Gen --> Provider[Provider implementation]
    Gen --> Consumer[Consumer applications]
    Mock --> Consumer
    Provider --> Verify{Contract tests in CI}
    Contract --> Verify
```

Use cases and guidelines feed the contract. Linting and review gate it. Once approved, the contract fans out into a mock, generated code, and documentation, so consumers start immediately. The provider's implementation is checked against the same contract in continuous integration, which closes the loop: the document cannot claim something the service does not do.

## Example

Here is a fragment of the scheduling contract, written before any handler exists. It fixes time formats, makes creation retry-safe with an idempotency key, and uses [Problem Details](../problem-details/) for errors.

```yaml
openapi: 3.1.0
info: { title: Scheduling API, version: 1.0.0 }
paths:
  /appointments:
    post:
      operationId: createAppointment
      parameters:
        - { name: Idempotency-Key, in: header, required: true, schema: { type: string } }
      requestBody:
        required: true
        content:
          application/json:
            schema: { $ref: "#/components/schemas/NewAppointment" }
      responses:
        "201":
          description: Booked
          content:
            application/json:
              schema: { $ref: "#/components/schemas/Appointment" }
        "409":
          description: Slot no longer available
          content:
            application/problem+json:
              schema: { $ref: "#/components/schemas/Problem" }
components:
  schemas:
    NewAppointment:
      type: object
      required: [slotId, patientId]
      properties:
        slotId: { type: string }
        patientId: { type: string }
        reason: { type: string, maxLength: 500 }
    Appointment:
      type: object
      required: [id, slotId, patientId, startsAt, status]
      properties:
        id: { type: string }
        slotId: { type: string }
        patientId: { type: string }
        startsAt: { type: string, format: date-time }
        status: { type: string, enum: [booked, canceled] }
    Problem:
      type: object
      required: [type, title, status]
      properties:
        type: { type: string }
        title: { type: string }
        status: { type: integer }
        detail: { type: string }
```

Running `npx openapi-typescript scheduling.yaml -o src/generated/scheduling.ts` turns the contract into TypeScript types. The consumer uses a small typed client, so a misspelled path, a missing header, or a wrong body shape is a compile error:

```typescript
// booking-client.ts (consumer side)
import createClient from "openapi-fetch";
import type { components, paths } from "./generated/scheduling";

type Appointment = components["schemas"]["Appointment"];

const scheduling = createClient<paths>({ baseUrl: "https://api.clinic.example.com/v1" });

export async function bookSlot(slotId: string, patientId: string): Promise<Appointment | "slot-taken"> {
  const { data, error, response } = await scheduling.POST("/appointments", {
    params: { header: { "Idempotency-Key": crypto.randomUUID() } },
    body: { slotId, patientId, reason: "Annual checkup" },
  });

  if (data) return data; // typed as Appointment
  if (response.status === 409) return "slot-taken";
  throw new Error(`Booking failed: ${error?.title ?? response.statusText}`);
}
```

The provider implements the operation against the same generated types. If the contract changes and the handler no longer matches, the provider's build breaks, not production:

```typescript
// create-appointment.ts (provider side)
import type { components, paths } from "./generated/scheduling";

type CreateOp = paths["/appointments"]["post"];
type NewAppointment = CreateOp["requestBody"]["content"]["application/json"];
type Created = CreateOp["responses"][201]["content"]["application/json"];
type Problem = components["schemas"]["Problem"];

type HandlerResult =
  | { status: 201; body: Created }
  | { status: 409; body: Problem };

interface SlotRepository {
  reserve(slotId: string, patientId: string, idempotencyKey: string):
    Promise<{ ok: true; appointmentId: string; startsAt: Date } | { ok: false }>;
}

export function makeCreateAppointment(slots: SlotRepository) {
  return async (input: NewAppointment, idempotencyKey: string): Promise<HandlerResult> => {
    const result = await slots.reserve(input.slotId, input.patientId, idempotencyKey);
    if (!result.ok) {
      return {
        status: 409,
        body: { type: "https://api.clinic.example.com/problems/slot-taken", title: "Slot no longer available", status: 409 },
      };
    }
    return {
      status: 201,
      body: {
        id: result.appointmentId,
        slotId: input.slotId,
        patientId: input.patientId,
        startsAt: result.startsAt.toISOString(), // the contract demands RFC 3339, so convert explicitly
        status: "booked",
      },
    };
  };
}
```

While the provider is still writing the repository, the mobile team points its app at a mock server generated from the same file (for example Prism, run as `prism mock scheduling.yaml`), which returns example responses and rejects requests that violate the schema. In CI, a linter such as Spectral checks the contract against the company's rules (operation IDs present, kebab-case paths, Problem Details for every 4xx), and a contract test sends real requests to the provider and validates each response against the document.

## When to use

- The API will have consumers outside the implementing team: other teams, mobile apps, partners, or the public.
- Several teams need to build in parallel, and waiting for a finished backend would serialize the work.
- Your organization publishes many APIs and wants consistent naming, errors, pagination, and security.
- You want generated clients and SDKs in several languages from one definition.
- The API is a product in its own right, where its design is part of what customers judge.
- You are replacing or splitting a system and want the new interface agreed before migration starts, as in a [Strangler Fig Application](../strangler-fig-application/).

## When to not use

- A private endpoint used only by the same team's own front end, deployed together, where a code-first workflow with generated documentation is quicker and good enough.
- Throwaway prototypes whose purpose is to discover what the API should be. Design the contract once the prototype has taught you something.
- When nobody will maintain the contract checks. A design-first document without conformance testing becomes fiction within months, which is worse than no document.
- When your stack already makes the code the contract with full type safety end to end (for example a TypeScript monorepo using shared types between client and server), and no outside consumer exists.
- As a substitute for talking to consumers. A beautifully linted contract designed in isolation repeats the code-first mistake one step earlier.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Consumers shape the API before it is expensive to change | Slower start: design and review happen before coding |
| Front-end, partner, and backend work proceed in parallel | Description languages are verbose and have a learning curve |
| Consistent APIs across teams through shared lint rules | Generators vary in quality and can produce awkward code |
| Types, mocks, SDKs, and docs come from one source | Requires tooling in CI to prevent drift between contract and code |
| Breaking changes are visible in a diff before merge | Can slide into big up-front design for simple internal endpoints |
| The contract is a reviewable artifact for security and governance | Some behavior (ordering, rate limits, consistency) is hard to express in a schema |

The central tension is between deciding early and learning late. API-first asks you to commit to an interface before you have built anything, which is exactly when consumers can still influence it cheaply. It is also when you know least about the implementation's constraints. Teams that do this well keep the first contract small, mark early operations as experimental, and use the mock to get real feedback quickly. Teams that do it badly hold months of design meetings and produce a perfect specification for an API nobody has tried. Keep the contract the source of truth, but let it change quickly until the first external consumer depends on it.

## Implementation notes

- **Design-first versus code-first is a spectrum.** Some teams write the contract by hand; others write annotated code first but review the generated contract before merging any handler logic. What matters is that the contract is reviewed before it ships, and that one artifact is authoritative.
- **Encode your guidelines.** Published guides such as Zalando's RESTful API Guidelines or the Microsoft REST API Guidelines are good starting points. Turn the rules into lint checks, or they will not be followed.
- **Detect breaking changes mechanically.** Diff the contract in each pull request. Removing a field, tightening validation, or adding a required parameter should fail unless the change is paired with a new version (see [API Versioning](../api-versioning/)) and a deprecation plan.
- **Test conformance in both directions.** Validate the provider's real responses against the contract, and validate consumers' requests too. For the consumer view of compatibility, add [Consumer-Driven Contracts](../consumer-driven-contracts/), which capture what each consumer actually uses.
- **Remember the clients will read leniently.** Encourage consumers to be [Tolerant Readers](../tolerant-reader/), ignoring unknown fields, so additive changes stay non-breaking.
- **Include examples.** Examples in the contract feed the mock server and the documentation, and they are often the most read part of the API reference.
- **Use the right language for the style.** OpenAPI fits [Resource-Oriented Design](../resource-oriented-design/) over HTTP; AsyncAPI describes message channels; GraphQL SDL plays the same role for [Schema Federation](../schema-federation/), where subgraph schemas are reviewed before resolvers are written.

## Known uses

- Zalando publishes its RESTful API Guidelines, which state an API-first principle and require APIs to be defined in OpenAPI and reviewed before implementation.
- The OpenAPI Initiative, a Linux Foundation project, maintains the OpenAPI Specification, the most widely used contract format for HTTP APIs.
- Google's API Design Guide and the API Improvement Proposals (AIPs) define APIs in Protocol Buffers first and generate clients and documentation from them.
- Tooling built around the practice includes Stoplight Spectral (linting), Prism (mocking), openapi-typescript and OpenAPI Generator (code generation), and Swagger UI and Redoc (documentation).

## Related patterns

- [Consumer-Driven Contracts](../consumer-driven-contracts/): API-first puts the provider's contract up front; consumer-driven contracts capture what each consumer relies on. They complement each other.
- [API Versioning](../api-versioning/): how to ship the breaking changes that contract diffs reveal.
- [Resource-Oriented Design](../resource-oriented-design/): a design style for the resources and methods the contract describes.
- [Problem Details](../problem-details/): a standard error format worth fixing in the contract from the start.
- [Published Language](../published-language/): the domain-driven design pattern of a documented shared language between contexts; an API contract is one concrete form of it.
- [Open Host Service](../open-host-service/): a service that offers a well-defined protocol to all consumers, which API-first is a disciplined way to build.
- [Tolerant Reader](../tolerant-reader/): consumers that ignore what they do not need, keeping additive contract changes safe.
- [Schema Federation](../schema-federation/): applies design-first thinking to GraphQL subgraph schemas composed into one graph.

## References and further reading

- OpenAPI Initiative, *OpenAPI Specification*, version 3.1.0, 2021. <https://spec.openapis.org/oas/v3.1.0>
- Zalando SE, *Zalando RESTful API and Event Guidelines*. <https://opensource.zalando.com/restful-api-guidelines/>
- Arnaud Lauret, *The Design of Web APIs*, Manning, 2019. <https://www.manning.com/books/the-design-of-web-apis>
- James Higginbotham, *Principles of Web API Design: Delivering Value with APIs and Microservices*, Addison-Wesley, 2021. <https://www.informit.com/store/principles-of-web-api-design-delivering-value-with-9780137355631>
- Google, *API Design Guide*, Google Cloud documentation. <https://cloud.google.com/apis/design>
- Microsoft, *Microsoft REST API Guidelines*, GitHub. <https://github.com/microsoft/api-guidelines>
- Microsoft, "Web API design best practices", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/best-practices/api-design>
- Ian Robinson, "Consumer-Driven Contracts: A Service Evolution Pattern", martinfowler.com, 2006. <https://martinfowler.com/articles/consumerDrivenContracts.html>
- SmartBear, "Understanding the API-First Approach to Building Products", Swagger blog. <https://swagger.io/blog/understanding-the-api-first-approach-to-building-products/>
- Stoplight, Spectral, an open-source API linter. <https://github.com/stoplightio/spectral>
