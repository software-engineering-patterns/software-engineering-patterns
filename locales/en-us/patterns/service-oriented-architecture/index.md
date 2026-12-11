---
title: Service-Oriented Architecture
slug: service-oriented-architecture
category: architecture
kind: pattern
summary: Expose an organization's business capabilities as reusable, contract-described services that applications compose, usually through shared integration infrastructure.
aliases:
  - SOA
tags:
  - architecture-style
  - enterprise-integration
  - service-contracts
  - distributed-systems
related:
  - microservice-architecture
  - message-bus
  - canonical-data-model
  - message-broker
  - open-host-service
  - published-language
  - orchestration
  - distributed-monolith
---

# Service-Oriented Architecture

## Summary

Service-oriented architecture (SOA) organizes an enterprise's software as a set of services, each exposing a business capability (look up a customer, check credit, book a shipment) through a formal contract. Applications are then assembled by composing those services instead of reimplementing the logic, typically with an integration layer such as an enterprise service bus to route and translate messages. It is the predecessor of microservices, and it remains a sound way to integrate many large systems that you do not fully control.

## Also known as

SOA. Many SOA programs in the 2000s were built on web services standards (SOAP, WSDL, WS-*), and the terms are often used interchangeably, although the style does not require those technologies.

## Intent

Turn the business capabilities locked inside separate applications into shared, well-described, interoperable services, so that new business processes can reuse them across the organization rather than duplicating logic and data in every application.

## Problem

Consider an insurance company after twenty years of growth and two acquisitions. It has a mainframe policy system, a commercial customer relationship management (CRM) product, a billing package bought from a vendor, and three separately built web portals for agents, brokers, and customers. Each portal needs to look up a customer, show their policies, and take a payment.

Today each portal does this its own way. The agent portal reads the mainframe through a screen-scraping adapter, the broker portal queries a nightly copy of the CRM database, and the customer portal calls the billing package's proprietary API. "Customer" has three different shapes and two different identifiers. When the company changes its credit check rules, it updates three codebases and misses one. A new mobile app would be the fourth integration of the same logic.

The company cannot replace these systems; they work and they are expensive. What it needs is one way to ask "who is this customer, and what do they hold?" that every application can use, regardless of which system holds the answer.

## Context and forces

- **Heterogeneous systems.** Different platforms, languages, vendors, and data formats must work together, and many of them cannot be changed.
- **Duplicated business logic.** The same rule (credit check, address validation, pricing) is implemented in several places and drifts.
- **Reuse is valuable, and costly.** A shared service saves duplication, and every consumer then depends on its availability and its release schedule.
- **Governance.** An enterprise wants consistent security, auditing, and contracts across systems, which pushes toward central control.
- **Business agility.** Leadership wants new processes built by composing existing capabilities rather than by new projects each time.
- **Organizational boundaries.** Services cross department lines, so ownership and funding are as hard as the technology.

## Solution

Identify the business capabilities the organization needs and expose each one as a service with a formal, technology-neutral contract. Consumers depend on the contract, not on the system behind it. Thomas Erl's service-orientation principles summarize the design goals: standardized service contracts, loose coupling, abstraction (hide the implementation), reusability, autonomy, statelessness, discoverability, and composability.

Services in SOA are often layered:

- **Entity services** expose core business entities (customer, policy, product) and are designed for reuse.
- **Task services** implement a specific business process by composing entity services.
- **Utility services** provide cross-cutting capabilities such as notification, logging, or document generation.

The participants are:

- **Service provider**: wraps a system (perhaps a legacy one) and implements a contract.
- **Service contract**: the interface definition, data types, and policies, historically expressed in [WSDL](https://en.wikipedia.org/wiki/Web_Services_Description_Language) and XML Schema, today often OpenAPI or a schema registry.
- **Service consumer**: an application or another service that calls the contract.
- **Integration layer**: frequently an [enterprise service bus](https://en.wikipedia.org/wiki/Enterprise_service_bus) (ESB) that routes, transforms, and secures messages. In catalog terms it combines a [Message Bus](../message-bus/), a [Message Broker](../message-broker/), and [Message Translators](../message-translator/).
- **Service registry**: where consumers discover available services and their contracts.
- **Canonical model**: a shared, enterprise-wide representation of core entities, the [Canonical Data Model](../canonical-data-model/), into which each provider's native format is translated.

SOA and [Microservice Architecture](../microservice-architecture/) share the idea of services behind contracts, and they differ in emphasis. SOA aims at enterprise-wide reuse and integration, accepts shared infrastructure and shared data models, and often puts business logic in the bus. Microservices aim at independent deployability for one product's teams, prefer "smart endpoints and dumb pipes", and give each service its own data. Martin Fowler noted early on that "SOA" meant so many different things that the term alone tells you little; when someone says SOA, ask which of these goals they mean.

## Structure

```mermaid
flowchart TB
    subgraph Consumers
        AP[Agent portal]
        CP[Customer portal]
        MA[Mobile app]
    end
    ESB[[Enterprise service bus: routing, transformation, security]]
    REG[(Service registry)]
    subgraph Providers
        CS[Customer entity service] --> CRM[(CRM product)]
        PS[Policy entity service] --> MF[(Mainframe)]
        BS[Billing entity service] --> BP[(Billing package)]
        QS[Quote task service]
    end
    AP --> ESB
    CP --> ESB
    MA --> ESB
    ESB --> CS
    ESB --> PS
    ESB --> BS
    ESB --> QS
    QS --> ESB
    ESB -.-> REG
```

Consumers send requests in the canonical format to the bus. The bus looks up the provider in the registry, enforces security policy, transforms the canonical message into the provider's format, and routes it. Entity services wrap the systems of record. The quote task service is itself a consumer: it composes the customer and policy services through the bus to implement a business process.

## Example

The TypeScript below shows the core ideas at the application level: a canonical contract that every consumer uses, a provider adapter that translates a legacy CRM record into that contract, and a small service registry and invoker standing in for the bus. A real ESB would also handle transport, retries, and policy.

```typescript
// Canonical data model: the enterprise-wide shape of a customer.
interface CanonicalCustomer {
  customerId: string;          // enterprise identifier
  legalName: string;
  email: string | null;
  postalAddress: { line1: string; city: string; region: string; postalCode: string; country: string };
  segment: "individual" | "business";
}

// The service contract consumers depend on. Version is part of the name.
interface CustomerServiceV1 {
  getCustomer(request: { customerId: string }): Promise<CanonicalCustomer>;
  findByEmail(request: { email: string }): Promise<CanonicalCustomer[]>;
}

// What the vendor CRM actually returns.
interface CrmContactRecord {
  CONTACT_NO: string;
  NAME_1: string;
  NAME_2?: string;
  EMAIL_ADDR?: string;
  ADDR: { STREET: string; TOWN: string; STATE: string; ZIP: string; CTRY: string };
  ACCT_TYPE: "P" | "C"; // person or company
}

interface CrmClient {
  fetchContact(contactNo: string): Promise<CrmContactRecord | undefined>;
  searchContacts(field: "EMAIL_ADDR", value: string): Promise<CrmContactRecord[]>;
}

class ServiceFault extends Error {
  constructor(public readonly code: "NOT_FOUND" | "UNAVAILABLE" | "INVALID_REQUEST", message: string) {
    super(message);
    this.name = "ServiceFault";
  }
}

// Provider: implements the contract by translating to and from the CRM.
class CrmCustomerProvider implements CustomerServiceV1 {
  constructor(private readonly crm: CrmClient, private readonly idPrefix = "CRM-") {}

  async getCustomer({ customerId }: { customerId: string }): Promise<CanonicalCustomer> {
    if (!customerId.startsWith(this.idPrefix)) throw new ServiceFault("INVALID_REQUEST", "Unknown id namespace");
    const record = await this.crm.fetchContact(customerId.slice(this.idPrefix.length));
    if (!record) throw new ServiceFault("NOT_FOUND", `No customer ${customerId}`);
    return this.toCanonical(record);
  }

  async findByEmail({ email }: { email: string }): Promise<CanonicalCustomer[]> {
    const records = await this.crm.searchContacts("EMAIL_ADDR", email.trim().toLowerCase());
    return records.map((r) => this.toCanonical(r));
  }

  private toCanonical(r: CrmContactRecord): CanonicalCustomer {
    return {
      customerId: this.idPrefix + r.CONTACT_NO,
      legalName: [r.NAME_1, r.NAME_2].filter(Boolean).join(" "),
      email: r.EMAIL_ADDR?.toLowerCase() ?? null,
      postalAddress: {
        line1: r.ADDR.STREET, city: r.ADDR.TOWN, region: r.ADDR.STATE,
        postalCode: r.ADDR.ZIP, country: r.ADDR.CTRY,
      },
      segment: r.ACCT_TYPE === "C" ? "business" : "individual",
    };
  }
}
```

The registry plays the bus's role of decoupling consumers from provider location and applying common policy:

```typescript
interface ServiceContracts {
  "customer/v1": CustomerServiceV1;
}

interface CallContext { callerId: string; correlationId: string; scopes: readonly string[] }

class ServiceRegistry {
  private readonly providers = new Map<keyof ServiceContracts, ServiceContracts[keyof ServiceContracts]>();

  register<K extends keyof ServiceContracts>(name: K, provider: ServiceContracts[K]): void {
    this.providers.set(name, provider);
  }

  resolve<K extends keyof ServiceContracts>(name: K, ctx: CallContext): ServiceContracts[K] {
    if (!ctx.scopes.includes(name)) throw new ServiceFault("INVALID_REQUEST", `${ctx.callerId} may not call ${name}`);
    const provider = this.providers.get(name) as ServiceContracts[K] | undefined;
    if (!provider) throw new ServiceFault("UNAVAILABLE", `No provider registered for ${name}`);
    console.info(JSON.stringify({ event: "service-call", service: name, caller: ctx.callerId, correlationId: ctx.correlationId }));
    return provider;
  }
}

// Wiring, done once by the integration team.
declare const crmClient: CrmClient;
const registry = new ServiceRegistry();
registry.register("customer/v1", new CrmCustomerProvider(crmClient));

// A consumer: the agent portal knows the contract, not the CRM.
async function showCustomerHeader(customerId: string): Promise<string> {
  const customers = registry.resolve("customer/v1", {
    callerId: "agent-portal",
    correlationId: crypto.randomUUID(),
    scopes: ["customer/v1"],
  });
  const c = await customers.getCustomer({ customerId });
  return `${c.legalName} (${c.segment}), ${c.postalAddress.city}, ${c.postalAddress.region}`;
}
```

If the company later moves customers from the CRM to a new platform, it writes a new provider for `customer/v1` and changes one registration. No portal changes. That replaceability, plus one place for security and auditing, is what SOA buys.

## When to use

- You must integrate many existing, heterogeneous systems (packaged software, mainframes, acquired companies' platforms) that you cannot rewrite.
- The same business capability is duplicated across applications and you want a single, governed implementation.
- Several channels (web, mobile, partner, call center) need the same capabilities.
- You need consistent cross-cutting policy: authentication, auditing, message-level security, and regulatory logging across systems.
- Partners or other departments consume your capabilities and need stable, documented, versioned contracts, an [Open Host Service](../open-host-service/) with a [Published Language](../published-language/).

## When to not use

- You are building one product with a handful of teams who want to deploy independently. [Microservice Architecture](../microservice-architecture/) or a [Modular Monolith](../modular-monolith/) fits better, without central integration infrastructure.
- The integration layer would become the place where business logic lives. A bus full of orchestration scripts and transformations becomes a bottleneck owned by one team and a single point of failure.
- An enterprise-wide canonical model would have to satisfy every department at once. Agreeing on one "customer" for sales, claims, and billing can stall a program for years; [Bounded Context](../bounded-context/) mappings are often cheaper.
- Reuse is speculative. Designing generic entity services for consumers that do not exist yet adds contracts and governance for nothing.
- Low latency matters and services would be called in long synchronous chains through a central hub.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Integrates legacy and packaged systems without rewriting them | Central bus and governance can become a delivery bottleneck |
| One implementation of each business capability, reused widely | Shared services couple their consumers' release schedules and availability |
| Consumers are insulated from provider technology and location | Canonical models are slow to agree on and become lowest-common-denominator |
| Uniform security, auditing, and monitoring at the integration layer | Heavy standards and tooling (historically SOAP and WS-*) add cost and latency |
| Contracts make capabilities discoverable to the wider organization | Logic in the bus is hard to test, version, and own |

The central tension is between reuse and autonomy. SOA bets that sharing capabilities and models across the enterprise reduces duplication and inconsistency, which it does. The cost is that every shared service and every shared schema becomes a point of coordination: changing it means negotiating with all its consumers. Many SOA initiatives struggled less with technology than with this coordination cost, and microservices were partly a reaction to it. Choose SOA where integration across organizational boundaries is the real problem, keep the bus thin (routing, transformation, and security, not business rules), and let contracts rather than shared databases carry the coupling.

## Implementation notes

- **Design contracts first.** Agree on the contract, its faults, and its versioning before implementing the provider. Contract-first design keeps provider internals from leaking.
- **Version explicitly.** Put the version in the service name or namespace, run old and new versions side by side, and retire old ones on a published schedule (see [API Versioning](../api-versioning/) and [API Deprecation](../api-deprecation/)).
- **Keep the bus "dumb" where you can.** Routing, protocol bridging, and format translation belong in the integration layer; pricing rules and approval workflows do not. When a process needs coordination, make it an explicit task service or [Orchestration](../orchestration/) with its own owner and tests.
- **Watch granularity.** Fine-grained services called in long synchronous chains multiply latency and failure. Coarse, document-style operations ("get customer summary") travel better than chatty ones.
- **Do not share databases behind the services.** If two services read the same tables, the contract is decorative and you have a [Distributed Monolith](../distributed-monolith/) with extra steps.
- **Budget for governance.** A registry nobody maintains and contracts nobody reviews decay quickly. Assign owners to every service.

## Known uses

- Enterprise service bus products such as MuleSoft Anypoint, IBM App Connect (formerly Integration Bus), Oracle Service Bus, and the open-source Apache ServiceMix and WSO2 Enterprise Integrator were built for SOA integration.
- Banks, insurers, telecommunications companies, and government agencies widely adopted SOA in the 2000s to integrate core systems.
- Amazon's move in the early 2000s to require that teams expose functionality only through service interfaces, as described in Steve Yegge's widely circulated 2011 "platforms" memo, is often cited as an influential service-oriented mandate.

## Related patterns

- [Microservice Architecture](../microservice-architecture/): the successor style; smaller, independently deployable services with their own data and light infrastructure.
- [Message Bus](../message-bus/): the integration backbone that an ESB implements.
- [Canonical Data Model](../canonical-data-model/): the shared message format SOA programs usually adopt.
- [Message Broker](../message-broker/): central routing and transformation, one of the ESB's jobs.
- [Open Host Service](../open-host-service/) and [Published Language](../published-language/): the domain-driven design view of a well-defined service contract.
- [Orchestration](../orchestration/): how task services compose entity services.
- [Distributed Monolith](../distributed-monolith/): what SOA becomes when services share databases or must be released together.
- [Anti-Corruption Layer](../anti-corruption-layer/): the translation that a provider adapter performs around a legacy system.

## References and further reading

- Thomas Erl, *SOA Design Patterns*, Prentice Hall, 2009. <https://www.informit.com/store/soa-design-patterns-9780136135166>
- Thomas Erl, *Service-Oriented Architecture: Concepts, Technology, and Design*, Prentice Hall, 2005.
- Thomas Erl, *SOA Principles of Service Design*, Prentice Hall, 2007. The source of the service-orientation principles summarized above.
- OASIS, "Reference Model for Service Oriented Architecture 1.0", OASIS Standard, 2006. <https://docs.oasis-open.org/soa-rm/v1.0/soa-rm.pdf>
- Martin Fowler, "ServiceOrientedAmbiguity", martinfowler.com, 2005. <https://martinfowler.com/bliki/ServiceOrientedAmbiguity.html>
- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns*, Addison-Wesley, 2003. <https://www.enterpriseintegrationpatterns.com/>
- Mark Richards and Neal Ford, *Fundamentals of Software Architecture*, O'Reilly Media, 2020. Includes a chapter on orchestration-driven service-oriented architecture.
- James Lewis and Martin Fowler, "Microservices", martinfowler.com, 2014. Discusses how microservices relate to SOA. <https://martinfowler.com/articles/microservices.html>
- Wikipedia, "Service-oriented architecture". <https://en.wikipedia.org/wiki/Service-oriented_architecture>
