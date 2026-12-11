---
title: Gateway
slug: gateway
category: enterprise-application
kind: pattern
summary: Wrap access to an external system or resource in an object whose interface speaks your application's language, so the rest of the code never touches the foreign API.
aliases: []
tags:
  - poeaa
  - integration
  - encapsulation
  - testing
related:
  - adapter
  - facade
  - anti-corruption-layer
  - service-stub
  - separated-interface
  - table-data-gateway
  - messaging-gateway
  - api-gateway
---

# Gateway

## Summary

A gateway is an object that encapsulates access to an external system or resource: a third-party API, a legacy service, a message broker, a file format, a database. You design its interface around what your application needs, in your application's types and vocabulary, and the gateway translates those calls into whatever the foreign system expects. Everything awkward about the outside world is contained in one place, which also gives you one obvious seam for testing and for replacing the external system later.

## Intent

Give the application a single, purpose-built point of contact with an external resource, so that foreign types, protocols, and quirks do not spread through the code base.

## Problem

An online furniture store ships through a freight carrier. The carrier's rate API is typical of external services. It expects weights in pounds with one decimal place, dimensions in inches, and postal codes split into a `zip5` and `zip4`. It returns prices as decimal strings in US dollars, delivery estimates as "business days" relative to an undocumented cut-off, and errors as HTTP 200 responses with an `errorCode` field. Its service levels have codes like `LTL-STD` and `WG-2MAN` (white glove, two-person delivery).

The first developer to integrate it calls the API directly from the checkout code. The second copies that code into the order admin screen. A third adds a call in the returns flow. Each converts grams to pounds slightly differently; one rounds, one truncates. Each parses the price string into a floating-point number. When the carrier releases version 3 of its API, with metric units and a new authentication scheme, the change touches eleven files in four modules owned by three teams.

Testing is worse. Every test that exercises checkout either calls the real carrier sandbox, which is slow and sometimes down, or mocks `fetch` with hand-built JSON that drifts from what the carrier really sends.

## Context and forces

- **External APIs are designed for everyone, not for you.** Their types, units, and naming reflect the provider's model.
- **Foreign concepts spread.** Once one module uses the carrier's service codes, others start passing them around.
- **External systems change on their own schedule.** Version upgrades, deprecations, and provider switches are inevitable.
- **Remote calls are slow and unreliable in tests.** You want fast, deterministic tests that do not depend on someone else's sandbox.
- **Translation logic needs a home.** Unit conversion, error mapping, and authentication are real code that should be written and tested once.
- **Wrapping costs something.** Every extra layer is code to maintain, and an overly generic wrapper adds little.

## Solution

Write an object (or a module of functions) that is the only code allowed to talk to the external resource. Define its interface from the caller's point of view first: what does the application need to ask, in its own terms? Then implement the gateway to translate those requests into the foreign API and translate the results back.

The gateway should contain translation and nothing else. Business decisions (which carrier to choose, whether free shipping applies) belong in the domain or a [Service Layer](../service-layer/). Fowler's 2021 article on the pattern suggests splitting the gateway into two parts:

- **Gateway**: the interface your application calls. It converts parameters into the foreign representation, calls the connection, and converts the result back. This part holds the interesting logic and is easy to unit test.
- **Connection**: a thin wrapper around the actual call (an HTTP request, a client library call). It does as little as possible, so that replacing it with a stub in tests loses almost nothing.

When the interface is defined in the domain and implemented elsewhere, the gateway becomes a [Separated Interface](../separated-interface/), and a [Service Stub](../service-stub/) can stand in for it during tests or local development.

Gateway is easy to confuse with three classic patterns, and the differences are worth spelling out:

- A [Facade](../facade/) simplifies a complex subsystem for general use, and is usually written by the subsystem's provider. A gateway is written by the client, for its own specific needs.
- An [Adapter](../adapter/) converts one existing interface into another existing interface. With a gateway, you are designing the target interface as you wrap the foreign resource. In practice the word "adapter" is used loosely, and many gateways are called adapters, notably in [hexagonal architecture](https://en.wikipedia.org/wiki/Hexagonal_architecture_(software)).
- A [Mediator](../mediator/) coordinates several objects that know about it. A gateway usually wraps one resource, which knows nothing about the gateway.

## Structure

```mermaid
classDiagram
    class ShippingRates {
        <<interface>>
        +quote(shipment) Promise~RateQuote[]~
    }
    class FreightCarrierGateway {
        -connection: CarrierConnection
        +quote(shipment) Promise~RateQuote[]~
    }
    class CarrierConnection {
        <<interface>>
        +postRates(body) Promise~unknown~
    }
    class HttpCarrierConnection
    class StubCarrierConnection
    CheckoutService --> ShippingRates
    ShippingRates <|.. FreightCarrierGateway
    FreightCarrierGateway --> CarrierConnection
    CarrierConnection <|.. HttpCarrierConnection
    CarrierConnection <|.. StubCarrierConnection
```

Checkout depends on `ShippingRates`, an interface written in the store's terms: grams, centimeters, integer cents, delivery dates. `FreightCarrierGateway` implements it by translating to and from the carrier's terms. The connection does the raw HTTP work; in tests, a stub connection returns recorded responses so the gateway's translation logic runs without a network.

## Example

```typescript
// The application's own vocabulary
export interface Money { amountCents: number; currency: "USD" }
export interface Parcel { weightGrams: number; lengthCm: number; widthCm: number; heightCm: number }
export interface Shipment { fromPostalCode: string; toPostalCode: string; parcels: Parcel[]; needsAssembly: boolean }
export interface RateQuote { service: "standard" | "white-glove"; price: Money; estimatedDelivery: Date }

export interface ShippingRates {
  quote(shipment: Shipment, shipDate: Date): Promise<RateQuote[]>;
}

export class ShippingUnavailableError extends Error {}

// The connection: as thin as possible
export interface CarrierConnection {
  postRates(body: unknown): Promise<unknown>;
}

export class HttpCarrierConnection implements CarrierConnection {
  constructor(private readonly baseUrl: string, private readonly apiKey: string) {}

  async postRates(body: unknown): Promise<unknown> {
    const response = await fetch(`${this.baseUrl}/v2/rates`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": this.apiKey },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(3_000),
    });
    if (!response.ok) throw new ShippingUnavailableError(`Carrier HTTP ${response.status}`);
    return response.json();
  }
}

// The carrier's vocabulary, known only inside this module
interface CarrierRate { serviceCode: string; totalCharge: string; transitDays: number }
interface CarrierRatesResponse { errorCode?: string; errorMessage?: string; rates?: CarrierRate[] }

const SERVICE_CODES: Record<string, RateQuote["service"]> = { "LTL-STD": "standard", "WG-2MAN": "white-glove" };
const GRAMS_PER_POUND = 453.59237;
const CM_PER_INCH = 2.54;

export class FreightCarrierGateway implements ShippingRates {
  constructor(private readonly connection: CarrierConnection) {}

  async quote(shipment: Shipment, shipDate: Date): Promise<RateQuote[]> {
    const raw = (await this.connection.postRates({
      origin: splitZip(shipment.fromPostalCode),
      destination: splitZip(shipment.toPostalCode),
      pieces: shipment.parcels.map((p) => ({
        weightLbs: Math.ceil((p.weightGrams / GRAMS_PER_POUND) * 10) / 10, // carrier bills by the tenth, rounded up
        dimsIn: [p.lengthCm, p.widthCm, p.heightCm].map((cm) => Math.ceil(cm / CM_PER_INCH)),
      })),
      accessorials: shipment.needsAssembly ? ["ASSEMBLY"] : [],
    })) as CarrierRatesResponse;

    if (raw.errorCode) throw new ShippingUnavailableError(`${raw.errorCode}: ${raw.errorMessage ?? "unknown"}`);

    return (raw.rates ?? [])
      .filter((rate) => rate.serviceCode in SERVICE_CODES)
      .map((rate) => ({
        service: SERVICE_CODES[rate.serviceCode],
        price: { amountCents: dollarsToCents(rate.totalCharge), currency: "USD" as const },
        estimatedDelivery: addBusinessDays(shipDate, rate.transitDays),
      }));
  }
}

function splitZip(postalCode: string): { zip5: string; zip4?: string } {
  const match = /^(\d{5})(?:-(\d{4}))?$/.exec(postalCode.trim());
  if (!match) throw new RangeError(`Unsupported postal code: ${postalCode}`);
  return { zip5: match[1], zip4: match[2] };
}

function dollarsToCents(amount: string): number {
  const match = /^(\d+)\.(\d{2})$/.exec(amount);
  if (!match) throw new ShippingUnavailableError(`Unexpected price format: ${amount}`);
  return Number(match[1]) * 100 + Number(match[2]); // no floating-point rounding
}

function addBusinessDays(from: Date, days: number): Date {
  const result = new Date(from);
  let remaining = days;
  while (remaining > 0) {
    result.setUTCDate(result.getUTCDate() + 1);
    const weekday = result.getUTCDay();
    if (weekday !== 0 && weekday !== 6) remaining--;
  }
  return result;
}
```

Application code depends only on `ShippingRates`, and tests drive the gateway's translation through a stub connection:

```typescript
// Production wiring
const rates: ShippingRates = new FreightCarrierGateway(
  new HttpCarrierConnection("https://api.freight.example.com", process.env.CARRIER_API_KEY ?? ""),
);

export async function cheapestDelivery(shipment: Shipment): Promise<RateQuote | undefined> {
  const quotes = await rates.quote(shipment, new Date());
  return quotes.sort((a, b) => a.price.amountCents - b.price.amountCents)[0];
}

// Test: no network, real translation logic
class StubCarrierConnection implements CarrierConnection {
  lastRequest: unknown;
  constructor(private readonly response: CarrierRatesResponse) {}
  async postRates(body: unknown): Promise<unknown> {
    this.lastRequest = body;
    return this.response;
  }
}

const stub = new StubCarrierConnection({
  rates: [{ serviceCode: "WG-2MAN", totalCharge: "189.40", transitDays: 3 }],
});
const [quote] = await new FreightCarrierGateway(stub).quote(
  { fromPostalCode: "30301", toPostalCode: "94103-1234", parcels: [{ weightGrams: 40_000, lengthCm: 200, widthCm: 90, heightCm: 80 }], needsAssembly: true },
  new Date("2026-03-06T12:00:00Z"), // a Friday
);
console.assert(quote.price.amountCents === 18_940);
console.assert(quote.estimatedDelivery.toISOString().startsWith("2026-03-11")); // skips the weekend
```

When the carrier ships version 3 with metric units, only `FreightCarrierGateway` and its tests change. If the store adds a second carrier, it writes a second gateway implementing the same `ShippingRates` interface, and checkout does not notice.

## When to use

- Your code calls any external system: a third-party API, a legacy service, a cloud SDK, a file format, a hardware device.
- The external API uses types, units, naming, or error conventions that differ from yours.
- Several parts of your code base need the same external capability.
- You want fast, reliable tests that do not depend on the external system being available.
- You expect to upgrade, replace, or add providers for the external capability.

## When to not use

- The external library is already shaped like your domain and stable, such as a well-designed date library or the language's standard library. A wrapper adds indirection without translation.
- You are tempted to build a generic, provider-neutral gateway covering every feature of several providers. Design for what your application needs, not for every possible provider.
- The "external system" is your own database accessed through an ORM that already maps to domain objects. A [Repository](../repository/) or [Data Mapper](../data-mapper/) is the more specific pattern.
- You need to route, authenticate, and rate-limit traffic from many clients to many services at the network edge. That is an [API Gateway](../api-gateway/), an infrastructure component with a similar name and a different job.
- The translation between two models is broad and deep enough to need its own layer of services and models; reach for an [Anti-Corruption Layer](../anti-corruption-layer/), built from several gateways and translators.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Foreign types and quirks stay in one place | One more layer to write and maintain |
| The application speaks its own vocabulary throughout | A narrow interface may hide provider features you later need |
| Swapping or upgrading the external system touches one module | Stubs can drift from the real system's behavior |
| A stubbed connection makes tests fast and deterministic | Poorly scoped gateways turn into dumping grounds for business logic |
| A natural place for timeouts, retries, and error mapping | Generic gateways for several providers end up shaped by none of them |

The central tension is between isolation and fidelity. The more thoroughly the gateway translates the foreign system into your terms, the better protected your code is from change, and the more you rely on your translation being right. Stubs make this sharper: a stubbed gateway gives you fast tests, but it also lets your tests pass against an imaginary provider. Balance it with a small set of contract or integration tests that run the real connection against the provider's sandbox, and keep the connection object thin so that the untested part is small.

## Implementation notes

- **Design the interface from the caller's side.** Write the call site you wish you had, then implement the gateway to make it true.
- **Keep business logic out.** Unit conversion, error mapping, and authentication belong in the gateway; pricing rules and carrier selection do not.
- **Translate errors too.** Map provider-specific failures into a small set of application exceptions, such as `ShippingUnavailableError`, so callers handle them in one way.
- **Put resilience at the edge.** Timeouts, [Retry](../retry/), and [Circuit Breaker](../circuit-breaker/) logic fit naturally inside or around the gateway.
- **Name it for the capability or the provider.** `ShippingRates` for the interface, `FreightCarrierGateway` for the implementation, makes the substitution point obvious.
- **Specialized forms exist.** [Table Data Gateway](../table-data-gateway/) and [Row Data Gateway](../row-data-gateway/) are gateways to database tables and rows; [Messaging Gateway](../messaging-gateway/) wraps a messaging system behind domain-specific methods.

## Known uses

- The repository and storage "adapters" in hexagonal and clean architecture code bases are gateways under another name.
- Active Merchant, the Ruby payment library extracted from Shopify, wraps each payment provider in a gateway class behind a common billing interface.
- Spring Integration provides a messaging gateway feature that exposes a messaging system through a plain Java interface.

## Related patterns

- [Adapter](../adapter/): converts between two existing interfaces; a gateway defines its own interface and may use an adapter inside.
- [Facade](../facade/): simplifies a subsystem for general use and is written by its provider; a gateway is written by its client.
- [Anti-Corruption Layer](../anti-corruption-layer/): a larger translation boundary between bounded contexts, usually built from gateways.
- [Service Stub](../service-stub/): a test or development replacement for a gateway.
- [Separated Interface](../separated-interface/): lets the domain own the gateway's interface while the implementation lives elsewhere.
- [Table Data Gateway](../table-data-gateway/): a gateway specialized for one database table.
- [Messaging Gateway](../messaging-gateway/): a gateway that hides a messaging system behind application-specific methods.
- [API Gateway](../api-gateway/): a network-edge entry point for many clients; closer to a facade than to this pattern.

## References and further reading

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, chapter 18, "Base Patterns". <https://martinfowler.com/books/eaa.html>
- Martin Fowler, "Gateway", catalog of *Patterns of Enterprise Application Architecture*. <https://martinfowler.com/eaaCatalog/gateway.html>
- Martin Fowler, "Gateway", martinfowler.com, 2021. <https://martinfowler.com/articles/gateway-pattern.html>
- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. The source of Adapter, Facade, and Mediator.
- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns*, Addison-Wesley, 2003, "Messaging Gateway". <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessagingGateway.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. <https://www.domainlanguage.com/ddd/>
- Microsoft, "Anti-corruption Layer pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/anti-corruption-layer>
