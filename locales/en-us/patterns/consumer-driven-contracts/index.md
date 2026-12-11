---
title: Consumer-Driven Contracts
slug: consumer-driven-contracts
category: microservices
kind: pattern
summary: Let each consumer state, as executable tests, exactly what it needs from a provider, and make the provider verify all of those expectations in its own build before it ships.
aliases:
  - Consumer-Driven Contract Testing
  - CDC
tags:
  - testing
  - api-evolution
  - microservices
  - continuous-delivery
  - integration
related:
  - tolerant-reader
  - api-versioning
  - customer-supplier
  - test-stub
  - test-double
  - continuous-delivery
  - open-host-service
  - expand-and-contract
---

# Consumer-Driven Contracts

## Summary

With consumer-driven contracts, every consumer of a service writes down the requests it makes and the parts of the responses it relies on, as a machine-readable contract produced by its own tests. The provider runs every consumer's contract against its real implementation in its build pipeline. The provider then knows, before it deploys, whether a change breaks anyone, and it is free to change everything no consumer uses.

## Also known as

Consumer-driven contract testing, or CDC. In tooling, the individual contract file is often called a "pact", after the most widely used tool.

## Intent

Give a provider an accurate, executable picture of how its consumers actually use it, so it can evolve its interface quickly and safely without end-to-end test environments or lockstep releases.

## Problem

Your inventory service exposes `GET /v2/stock/{sku}`. Five services call it: checkout, the storefront, the warehouse dashboard, a reorder job, and the marketplace feed. The inventory team wants to restructure the response, because the flat `available` field no longer makes sense now that stock is split across warehouses.

Which fields can they change? Nobody knows. The OpenAPI document lists every field the provider produces, which says nothing about which ones consumers read. The team asks around on chat. Three teams answer; two are busy. They ship on a Tuesday, and the marketplace feed, which turned out to read `available` and the undocumented `lastCountedAt`, starts publishing zero stock to a partner.

The usual fix is a shared end-to-end environment where all six services are deployed together and a suite of integration tests runs against them. That environment is slow, flaky, and constantly broken by someone else's half-finished change. Tests there tell you something broke, days later, without telling you who or why. Worse, they push teams back toward releasing together, which is what you moved to microservices to escape.

## Context and forces

- **The provider cannot see its consumers' code.** Its documentation describes what it offers, not what is used.
- **Consumers use different subsets.** Each one depends on a few fields and a few behaviors; together they depend on much of the interface, but no single one does.
- **Independent deployment is the goal.** Any safety net that requires deploying everything together undermines it.
- **End-to-end tests are expensive.** They are slow to run, hard to keep stable, and poor at locating the fault.
- **Mocks drift.** A consumer that tests against its own hand-written stub of the provider can pass forever while the real provider has moved on.
- **Teams need a conversation, not only a gate.** A contract failure should start a discussion between two named teams, not block a release mysteriously.

## Solution

Turn each consumer's expectations into an artifact that both sides test against.

1. **The consumer writes interaction tests** against a stub of the provider. Each test describes a request, the provider state it assumes ("SKU TOOL-0042 has 12 units"), and the minimal response the consumer needs. Running the tests exercises the consumer's real client code and records the interactions as a contract file.
2. **The contract is shared** through a broker or repository, tagged with the consumer's version and branch.
3. **The provider verifies every contract** in its own build: a verifier replays each recorded request against the real provider, after putting it into the named state, and checks that the response satisfies the consumer's expectations.
4. **Deployment is gated** on verification. Before either side deploys, it asks whether the version it is about to release is compatible with the versions already running in the target environment.

Ian Robinson, who described the pattern in 2006, distinguished three kinds of contract. A provider contract is what the provider offers, complete and authoritative. A consumer contract is the slice one consumer depends on, and it is incomplete by design. A consumer-driven contract is the union of all the consumer contracts, which tells the provider precisely which obligations it must keep. Anything outside that union can change freely.

The participants are:

- **Consumer**: owns its expectations and the tests that produce them.
- **Provider**: owns the implementation and runs verification against every contract.
- **Contract**: the recorded interactions: requests, provider states, and response matchers.
- **Broker**: stores contracts and verification results per version, and answers "is it safe to deploy?"
- **Provider states**: named setup hooks that put the provider's data into the situation each interaction assumes.

This pattern pairs naturally with [Tolerant Reader](../tolerant-reader/). A tolerant reader ignores what it does not use; a consumer-driven contract publishes what it does use. Together they let a provider change anything outside the union of consumer contracts with confidence. Consumer-driven contracts are also distinct from provider-driven, schema-based checks (validating responses against an OpenAPI document), which confirm the provider matches its own description but say nothing about what consumers need. And they complement [API Versioning](../api-versioning/): contracts tell you when a change is breaking for someone, and versioning is one way to ship it anyway.

## Structure

```mermaid
sequenceDiagram
    participant CT as Consumer test suite
    participant Stub as Provider stub
    participant B as Contract broker
    participant PV as Provider verifier
    participant P as Real provider
    CT->>Stub: exercise client code
    Stub-->>CT: canned responses
    CT->>B: publish contract (consumer version)
    PV->>B: fetch contracts for relevant consumer versions
    PV->>P: set provider state, replay each request
    P-->>PV: real responses
    PV->>B: publish verification result
    Note over B: can-i-deploy checks the compatibility matrix
```

The consumer's tests run against a stub generated from the expectations they declare, so the consumer side stays fast and isolated. Those same expectations become the contract. On the provider side, the verifier pulls every relevant contract and replays it against the real service. The broker records which consumer versions are compatible with which provider versions, and deployment pipelines query that matrix.

## Example

This example uses Pact JS, the most common implementation for TypeScript, with Node's built-in test runner. First the consumer's client, written as a tolerant reader that only reads two fields:

```typescript
// checkout/src/inventory-client.ts
export interface StockLevel {
  sku: string;
  available: number;
}

export class InventoryClient {
  constructor(private readonly baseUrl: string) {}

  async stockFor(sku: string): Promise<StockLevel | null> {
    const response = await fetch(`${this.baseUrl}/v2/stock/${encodeURIComponent(sku)}`, {
      headers: { Accept: "application/json" },
    });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`inventory returned ${response.status}`);
    const body = (await response.json()) as { sku?: unknown; available?: unknown };
    if (typeof body.sku !== "string" || typeof body.available !== "number") {
      throw new Error("unreadable stock response");
    }
    return { sku: body.sku, available: body.available };
  }
}
```

The consumer test declares the interactions and runs the real client against Pact's mock server. When the tests pass, Pact writes the contract file.

```typescript
// checkout/test/inventory-client.pact.test.ts
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { PactV3, MatchersV3 } from "@pact-foundation/pact";
import { InventoryClient } from "../src/inventory-client.js";

const { integer, string } = MatchersV3;

const pact = new PactV3({
  consumer: "checkout",
  provider: "inventory",
  dir: path.resolve("pacts"),
});

describe("InventoryClient contract", () => {
  it("reads the available quantity for a stocked SKU", async () => {
    pact
      .given("SKU TOOL-0042 has 12 units available")
      .uponReceiving("a stock request for a stocked SKU")
      .withRequest({ method: "GET", path: "/v2/stock/TOOL-0042", headers: { Accept: "application/json" } })
      .willRespondWith({
        status: 200,
        headers: { "Content-Type": "application/json" },
        body: { sku: string("TOOL-0042"), available: integer(12) }, // only what checkout reads
      });

    await pact.executeTest(async (mockServer) => {
      const stock = await new InventoryClient(mockServer.url).stockFor("TOOL-0042");
      assert.deepEqual(stock, { sku: "TOOL-0042", available: 12 });
    });
  });

  it("treats an unknown SKU as absent", async () => {
    pact
      .given("SKU NOPE-0000 does not exist")
      .uponReceiving("a stock request for an unknown SKU")
      .withRequest({ method: "GET", path: "/v2/stock/NOPE-0000", headers: { Accept: "application/json" } })
      .willRespondWith({ status: 404 });

    await pact.executeTest(async (mockServer) => {
      assert.equal(await new InventoryClient(mockServer.url).stockFor("NOPE-0000"), null);
    });
  });
});
```

The matchers matter. `integer(12)` says "any integer, for example 12", so the provider can return 7 without failing verification. The body lists only `sku` and `available`; the provider may add, rename, or remove any other field without breaking checkout's contract.

On the provider side, the inventory team's pipeline verifies every relevant contract against a locally running instance:

```typescript
// inventory/test/verify-contracts.test.ts
import { it } from "node:test";
import { Verifier } from "@pact-foundation/pact";
import { startServer } from "../src/server.js";
import { testDatabase } from "./support/test-database.js";

it("honors every consumer contract", async () => {
  const server = await startServer({ port: 0, database: testDatabase });
  try {
    await new Verifier({
      provider: "inventory",
      providerBaseUrl: server.url,
      pactBrokerUrl: process.env.PACT_BROKER_BASE_URL,
      pactBrokerToken: process.env.PACT_BROKER_TOKEN,
      providerVersion: process.env.GIT_COMMIT,
      providerVersionBranch: process.env.GIT_BRANCH,
      consumerVersionSelectors: [{ mainBranch: true }, { deployedOrReleased: true }],
      publishVerificationResult: process.env.CI === "true",
      stateHandlers: {
        "SKU TOOL-0042 has 12 units available": async () => {
          await testDatabase.reset();
          await testDatabase.stock.insert({ sku: "TOOL-0042", warehouse: "EU-1", onHand: 12, reserved: 0 });
        },
        "SKU NOPE-0000 does not exist": async () => {
          await testDatabase.reset();
        },
      },
    }).verifyProvider();
  } finally {
    await server.close();
  }
});
```

Now the inventory team can restructure the response with confidence. If they keep `sku` and `available` (perhaps computing `available` from the new per-warehouse breakdown), checkout's contract passes. If the marketplace feed had also published a contract, the verification would have flagged its dependence on `lastCountedAt` before the Tuesday release, naming the team to talk to. Before each deployment, both pipelines run the broker's `can-i-deploy` check against the target environment.

## When to use

- Several teams own services that call each other over HTTP or messaging and deploy independently.
- A provider wants to evolve its interface but does not know which parts consumers rely on.
- Shared end-to-end environments are slow, flaky, or a bottleneck for releases.
- Consumers and providers are inside one organization, so consumers can be asked to write and publish contracts.
- You want consumer stubs that cannot drift from the real provider, because the provider verifies them.

## When to not use

- The provider is a public API with unknown or external consumers who will not publish contracts. Use provider-side compatibility rules, [API Versioning](../api-versioning/), and schema checks instead.
- One team owns both sides and deploys them together; ordinary integration tests are simpler.
- The interaction is dominated by complex, stateful behavior (long workflows, timing) that request-response contracts describe poorly.
- Consumers would write contracts that encode the provider's whole response, turning the contracts into a brittle copy of the provider's schema. Fix that habit first, or the contracts will block every change.
- There is no organizational will to act on failures. A failing contract with no owner and no conversation is noise.

## Trade-offs

| Pros | Cons |
| --- | --- |
| The provider learns exactly which fields and behaviors consumers rely on | Requires every consumer team to write and maintain contract tests |
| Breaking changes are caught in the provider's build, before deployment | Provider states need careful setup code and test data |
| Removes most of the need for shared end-to-end environments | Contracts test the interface, not end-to-end business behavior |
| Consumer stubs are verified against the real provider, so they cannot drift | Over-specified contracts couple consumers to incidental details |
| Enables independent deployment with a clear compatibility matrix | Needs tooling and infrastructure (a broker, pipeline gates) |

The central tension is between precision and coupling. Contracts are valuable because they precisely record what consumers need; they become harmful when consumers record more than they need, at which point the provider is bound to every detail of today's response. Resolve it with discipline on the consumer side: assert only on fields your code reads, use type-based matchers instead of exact values, and keep each interaction focused on one behavior.

## Implementation notes

- **Write contracts from the consumer's real client code.** Contracts generated by exercising the actual client cannot claim dependencies the code does not have.
- **Use matchers, not literal values,** except where the exact value is the point (a status enum, an error code).
- **Name provider states in business terms** and keep their setup small. They are the hardest part to maintain.
- **Verify against the right consumer versions.** Check contracts from the consumer's main branch and from versions currently deployed, so you neither block on abandoned branches nor break what is running.
- **Gate deployments, not merges.** Most teams let a failing contract block deployment to production while still allowing work on feature branches.
- **Treat failures as conversations.** A failing contract names a consumer. Talk to that team: often the consumer can stop depending on the field, or the provider can keep it with an [Expand and Contract](../expand-and-contract/) change.
- **Contracts are not functional tests.** They check the shape and meaning of interactions, not that inventory arithmetic is correct. Keep the provider's own tests for that.
- **Messaging works too.** For events, the consumer declares the message shape it can handle, and the provider verifies that its producer code emits a compatible message.

## Known uses

- Pact, created at realestate.com.au and now maintained by the Pact Foundation, implements consumer-driven contracts for many languages, with the Pact Broker managing contracts and the `can-i-deploy` check.
- Spring Cloud Contract supports consumer-driven contracts for JVM services, generating provider tests and consumer stubs from contract definitions.
- Ian Robinson's article grew out of service-oriented architecture work at ThoughtWorks, and the idea features in Sam Newman's *Building Microservices* as the recommended alternative to end-to-end tests.

## Related patterns

- [Tolerant Reader](../tolerant-reader/): the consumer-side habit that keeps contracts small; contracts make a tolerant reader's dependencies visible.
- [API Versioning](../api-versioning/): how to ship a change that contracts reveal as breaking.
- [Customer-Supplier](../customer-supplier/): the team relationship that consumer-driven contracts make concrete, with the downstream customer's needs written as tests.
- [Open Host Service](../open-host-service/): a provider designed for many consumers; contracts tell it which parts of its protocol are in use.
- [Test Stub](../test-stub/): the consumer side runs against a stub generated from its own expectations.
- [Test Double](../test-double/): the broader family; contract testing is what keeps a double honest.
- [Continuous Delivery](../continuous-delivery/): contract verification is one of the gates in the deployment pipeline.
- [Expand and Contract](../expand-and-contract/): the usual way to evolve an interface after contracts show who depends on what.

## References and further reading

- Ian Robinson, "Consumer-Driven Contracts: A Service Evolution Pattern", martinfowler.com, 2006. <https://martinfowler.com/articles/consumerDrivenContracts.html>
- Martin Fowler, "ContractTest", martinfowler.com, 2011. <https://martinfowler.com/bliki/ContractTest.html>
- Pact Foundation, "How Pact works", Pact documentation. <https://docs.pact.io/getting_started/how_pact_works>
- Pact Foundation, "Pact Broker", Pact documentation. <https://docs.pact.io/pact_broker>
- Pact Foundation, Pact JS source repository. <https://github.com/pact-foundation/pact-js>
- Chris Richardson, "Pattern: Consumer-driven contract test", microservices.io. <https://microservices.io/patterns/testing/service-integration-contract-test.html>
- Toby Clemson, "Testing Strategies in a Microservice Architecture", martinfowler.com, 2014. <https://martinfowler.com/articles/microservice-testing/>
- Sam Newman, *Building Microservices*, 2nd edition, O'Reilly Media, 2021. <https://www.oreilly.com/library/view/building-microservices-2nd/9781492034018/>
- Robert Daigneau, *Service Design Patterns*, Addison-Wesley, 2011, which catalogs Consumer-Driven Contract among its service evolution patterns. <https://www.informit.com/store/service-design-patterns-fundamental-design-solutions-9780321544209>
