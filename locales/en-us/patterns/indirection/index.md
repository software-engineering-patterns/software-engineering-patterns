---
title: Indirection
slug: indirection
category: grasp
kind: pattern
summary: Put an intermediate object between two components so they collaborate without depending on each other directly.
aliases:
  - Level of Indirection
tags:
  - grasp
  - responsibility-assignment
  - coupling
  - object-oriented-design
related:
  - low-coupling
  - pure-fabrication
  - protected-variations
  - adapter
  - mediator
  - facade
  - middle-man
  - dependency-inversion-principle
---

# Indirection

## Summary

Indirection assigns a responsibility to an intermediate object whose job is to stand between two other components, so that neither depends directly on the other. Instead of the order service calling an SMS vendor's software development kit (SDK), it calls a notifier, and the notifier calls the vendor. The intermediary absorbs change, and the cost is one more hop to read through.

## Also known as

Level of Indirection. The idea is far older than [GRASP](https://en.wikipedia.org/wiki/GRASP_(object-oriented_design)), Craig Larman's set of responsibility assignment patterns. Butler Lampson, in his Turing Award lecture, credited [David Wheeler](https://en.wikipedia.org/wiki/David_Wheeler_(computer_scientist)) with the remark "Any problem in computer science can be solved with another level of indirection" (earlier sources credit Roger Needham). It is now known as the [fundamental theorem of software engineering](https://en.wikipedia.org/wiki/Fundamental_theorem_of_software_engineering), and it usually travels with a humorous corollary: "except for the problem of too many levels of indirection".

## Intent

Decouple components that need to collaborate by routing their interaction through an intermediary, so that a change on one side (a new vendor, a new protocol, a new data source) does not ripple into the other.

## Problem

An online store sends customers messages: order confirmations, shipping updates, password resets, back-in-stock alerts. Each feature was built by a different team, and each team called the messaging vendors directly. The checkout module imports the email vendor's SDK. The shipping module imports the SMS vendor's SDK and, for customers who opted into it, the push notification SDK. The account module has its own email code with a slightly different retry loop.

Then three things happen in one quarter. Legal requires that every message respect a single, central opt-out list. The SMS vendor raises prices, and the business wants to switch providers in two countries. Support asks for a log of every message sent to a customer. Each change now touches every module that sends messages. The vendor's types (`SendMessageRequest`, its error codes, its rate-limit headers) are spread through business code. Nobody can say for sure how many places send SMS, because the only way to find out is to search the code for the vendor's package name.

The modules are directly coupled to the vendors. Nothing between them can absorb a policy, a switch, or an audit.

## Context and forces

- **Clients want to express intent, not mechanics.** "Tell this customer their order shipped" is what checkout and shipping care about. Which vendor, which channel, and which retry policy they use are someone else's business.
- **Providers change on their own schedule.** Vendors raise prices, deprecate APIs, and go down. Internal services get rewritten.
- **Cross-cutting policy needs one place to live.** Opt-outs, quiet hours, auditing, and throttling apply to every message. If every client calls the vendor directly, every client must implement them.
- **Many-to-many connections multiply.** With five senders and three channels, direct calls create up to fifteen couplings. An intermediary turns that into eight.
- **Every hop costs something.** Each layer adds code to read, a place for bugs, possible latency, and a name readers must learn.
- **Direct calls are easier to follow.** "Go to definition" on a direct call lands on the code that runs.

## Solution

Assign the responsibility of mediating between the components to an intermediate object. Clients depend on the intermediary. The intermediary depends on the providers, or, better, on interfaces that the providers implement. Now the coupling that used to be spread across every pair of components is concentrated in one place, where you can change it once.

Larman lists Indirection as one of the GRASP patterns and gives it the problem "where to assign a responsibility, to avoid direct coupling between two (or more) things?" His answer is to give that responsibility to an intermediate object. The intermediary is often a [Pure Fabrication](../pure-fabrication/), a class invented for the purpose (a `Notifier` is nothing a customer would recognize), but it can also be a domain object that naturally sits in the middle.

The participants are:

- **Clients**: the components that need a service, such as `CheckoutService` and `ShippingService`.
- **Intermediary**: the object they talk to, such as `Notifier`. It owns routing, policy, and translation.
- **Providers**: the components that do the work, such as an email or SMS gateway. Ideally they sit behind small interfaces the intermediary defines.

Indirection is a general mechanism, and several catalog patterns are specific shapes of it:

- [Adapter](../adapter/) is indirection that translates one interface into another.
- [Facade](../facade/) is indirection that simplifies access to a whole subsystem.
- [Mediator](../mediator/) is indirection that coordinates many peers so they do not refer to each other.
- [Proxy](../proxy/) is indirection that controls access to an object with the same interface.
- [Dependency injection](../dependency-injection/) and the [Dependency Inversion Principle](../dependency-inversion-principle/) add indirection at the level of types: high-level code depends on an interface rather than a concrete class.

What separates Indirection from [Protected Variations](../protected-variations/) is purpose versus means. Protected Variations is the goal: keep a predicted change from hurting the rest of the system. Indirection is one of the main ways to reach it. You can add indirection without protecting anything (a pass-through wrapper), and you can protect variations without an intermediary object (configuration data, a stable protocol).

## Structure

```mermaid
classDiagram
    class CheckoutService
    class ShippingService
    class Notifier {
        +notify(customerId, message) Promise~DeliveryResult[]~
    }
    class Channel {
        <<interface>>
        +kind ChannelKind
        +send(address, message) Promise~void~
    }
    class EmailChannel
    class SmsChannel
    class PreferencesStore {
        <<interface>>
        +forCustomer(customerId) Promise~Preferences~
    }
    CheckoutService --> Notifier
    ShippingService --> Notifier
    Notifier --> Channel : routes to
    Notifier --> PreferencesStore : checks opt-outs
    Channel <|.. EmailChannel
    Channel <|.. SmsChannel
```

Clients know only `Notifier`. The notifier looks up the customer's preferences, applies policy, and routes the message to each permitted channel. Channels are small adapters around vendor SDKs. Changing SMS vendors means writing a new `SmsChannel` implementation and changing one line of wiring. Adding auditing means editing the notifier. Neither change reaches checkout or shipping.

## Example

The intermediary defines the shapes it needs from providers, so vendor types never leak upward:

```typescript
type ChannelKind = "email" | "sms" | "push";

interface OutboundMessage {
  template: "order-confirmed" | "order-shipped" | "password-reset" | "back-in-stock";
  subject: string;
  body: string;
  transactional: boolean; // transactional messages ignore marketing opt-outs
}

interface Preferences {
  addresses: Partial<Record<ChannelKind, string>>;
  optedOut: ReadonlySet<ChannelKind>;
}

interface PreferencesStore {
  forCustomer(customerId: string): Promise<Preferences>;
}

interface Channel {
  readonly kind: ChannelKind;
  send(address: string, message: OutboundMessage): Promise<void>;
}

interface DeliveryResult { channel: ChannelKind; ok: boolean; error?: string }
```

The notifier is where policy and routing live. It is the single place that knows which channels exist:

```typescript
class Notifier {
  readonly #channels: ReadonlyMap<ChannelKind, Channel>;

  constructor(
    channels: readonly Channel[],
    private readonly preferences: PreferencesStore,
    private readonly audit: (entry: { customerId: string; template: string; results: DeliveryResult[] }) => void,
  ) {
    this.#channels = new Map(channels.map((c) => [c.kind, c]));
  }

  async notify(customerId: string, message: OutboundMessage): Promise<DeliveryResult[]> {
    const prefs = await this.preferences.forCustomer(customerId);
    const targets = [...this.#channels.values()].filter((c) => {
      const address = prefs.addresses[c.kind];
      if (!address) return false;
      return message.transactional || !prefs.optedOut.has(c.kind);
    });

    const results = await Promise.all(
      targets.map(async (channel): Promise<DeliveryResult> => {
        try {
          await channel.send(prefs.addresses[channel.kind]!, message);
          return { channel: channel.kind, ok: true };
        } catch (err) {
          return { channel: channel.kind, ok: false, error: err instanceof Error ? err.message : String(err) };
        }
      }),
    );

    this.audit({ customerId, template: message.template, results });
    return results;
  }
}
```

Each channel is a small adapter. This one wraps a vendor's HTTP API; swapping vendors means writing another class with the same `kind`:

```typescript
class HttpSmsChannel implements Channel {
  readonly kind = "sms";
  constructor(private readonly baseUrl: string, private readonly apiKey: string, private readonly sender: string) {}

  async send(address: string, message: OutboundMessage): Promise<void> {
    const response = await fetch(new URL("/v1/messages", this.baseUrl), {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${this.apiKey}` },
      body: JSON.stringify({ from: this.sender, to: address, text: message.body }),
      signal: AbortSignal.timeout(3_000),
    });
    if (!response.ok) throw new Error(`SMS vendor returned ${response.status}`);
  }
}

class ConsoleEmailChannel implements Channel {
  readonly kind = "email";
  async send(address: string, message: OutboundMessage): Promise<void> {
    console.log(`[email to ${address}] ${message.subject}`);
  }
}
```

Clients now state intent and nothing else:

```typescript
class ShippingService {
  constructor(private readonly notifier: Notifier) {}

  async markShipped(orderId: string, customerId: string, trackingUrl: string): Promise<void> {
    // ...update shipment state...
    await this.notifier.notify(customerId, {
      template: "order-shipped",
      subject: `Order ${orderId} is on its way`,
      body: `Track your parcel: ${trackingUrl}`,
      transactional: true,
    });
  }
}

const preferences: PreferencesStore = {
  forCustomer: async () => ({ addresses: { email: "sam@example.com", sms: "+15555550123" }, optedOut: new Set(["sms"]) }),
};

const notifier = new Notifier(
  [new ConsoleEmailChannel(), new HttpSmsChannel("https://sms.vendor.example", "key-from-config", "ShopCo")],
  preferences,
  (entry) => console.log("audit", JSON.stringify(entry)),
);

await new ShippingService(notifier).markShipped("ord-1001", "cust-7", "https://track.example/abc");
```

Every requirement from the problem now lands in one class. The central opt-out list is the `PreferencesStore`. The vendor switch is a new `Channel`. The support log is the `audit` callback. Shipping and checkout did not change.

## When to use

- Several clients talk to the same external system, and you want one place to change when that system changes.
- Policy (consent, quotas, auditing, retries, timeouts) must apply uniformly to every call of a certain kind.
- Clients and providers form a many-to-many web, and an intermediary would reduce the number of connections.
- A provider's interface is awkward, unstable, or foreign to your domain, and you want to translate it once.
- You need a seam for testing: the intermediary or its provider interfaces can be replaced with fakes.
- You expect to replace a provider (a vendor, a database, an internal service) within the life of the code.

## When to not use

- The intermediary would forward calls unchanged. A wrapper with no policy, translation, or routing is a [Middle Man](../middle-man/); remove it with [Remove Middle Man](../remove-middle-man/).
- There is one client and one provider, both under your control, and no sign either will change. A direct call is simpler, and you can introduce indirection later when change shows up.
- Latency or allocation in a hot path matters more than flexibility, and the hop is measurable. A virtual call is cheap, but a network proxy or a serialization boundary is not.
- You are adding layers "for flexibility" with no specific change in mind. That is [Speculative Generality](../speculative-generality/), and it makes every future reader pay.
- The indirection would hide failures the client must handle. An intermediary that swallows errors to keep its interface clean turns visible problems into silent ones.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Clients and providers change independently | One more object to name, find, and understand |
| Cross-cutting policy lives in one place | Following a call means jumping through layers; "go to definition" may land on an interface |
| Many-to-many couplings collapse into many-to-one and one-to-many | The intermediary can become a bottleneck or a [God Object](../god-object/) if it absorbs unrelated work |
| Natural seam for test doubles and substitution | Each layer can add latency, especially across process boundaries |
| Provider types and quirks stay out of business code | Poorly chosen intermediary interfaces leak provider details anyway, giving cost without benefit |

The central tension is between decoupling and directness. Every level of indirection buys you a place to absorb change and charges you in readability and sometimes performance. Layers pay for themselves when they hold real decisions: routing, translation, policy, or a stable interface over an unstable one. They are pure cost when they only forward. A good habit is to ask what would change if you deleted the intermediary. If the answer is "nothing but the import statements", delete it.

## Implementation notes

- **Let the intermediary own its interfaces.** `Channel` above is defined by the notifier's needs, not by any vendor. This is the [Dependency Inversion Principle](../dependency-inversion-principle/): the high-level module owns the abstraction, low-level modules implement it.
- **Keep one responsibility per intermediary.** A notifier that also formats invoices and manages sessions is a god object wearing an intermediary's name. Use [High Cohesion](../high-cohesion/) as the check.
- **Do not leak provider types through the intermediary.** If clients must import the vendor's error codes to handle notifier failures, the coupling is still there. Translate errors into your own types.
- **Decide synchronous versus asynchronous on purpose.** An in-process object is the lightest form. A queue between client and provider is stronger indirection (time decoupling as well as type decoupling) with very different failure behavior.
- **Count the layers.** Controller to service to manager to gateway to client to SDK is six hops for one HTTP call. Each one should have a reason you can state.
- **Test at the intermediary.** Most of the interesting logic (routing, policy) lives there, so test it with fake providers, and give each provider adapter a narrow contract test of its own.

## Known uses

- Operating systems use [virtual memory](https://en.wikipedia.org/wiki/Virtual_memory): programs use virtual addresses, and the page table maps them to physical memory, so the OS can move, share, and swap pages without programs noticing.
- The Domain Name System adds indirection between service names and IP addresses, so servers can move without clients changing.
- Database access APIs such as [Java Database Connectivity](https://en.wikipedia.org/wiki/Java_Database_Connectivity) (JDBC) and ODBC put a driver interface between applications and database products.
- Larman's own examples include a `TaxCalculatorAdapter` that sits between a point-of-sale system and external tax calculation products.
- Message brokers such as RabbitMQ and Apache Kafka place a channel between producers and consumers, which decouples them in identity and in time.

## Related patterns

- [Low Coupling](../low-coupling/): the goal Indirection usually serves; an intermediary cuts the number and strength of direct dependencies.
- [Pure Fabrication](../pure-fabrication/): the intermediary is often an invented class; Pure Fabrication explains why inventing it is acceptable.
- [Protected Variations](../protected-variations/): the broader principle; Indirection is one of its most common mechanisms.
- [Adapter](../adapter/): indirection whose job is translating one interface into another.
- [Mediator](../mediator/): indirection that coordinates many peers so they never refer to each other.
- [Facade](../facade/): indirection that offers one simple entry point to a subsystem.
- [Middle Man](../middle-man/): the code smell of indirection that does nothing but forward.
- [Dependency Inversion Principle](../dependency-inversion-principle/): indirection through abstractions owned by the high-level module.

## References and further reading

- Craig Larman, *Applying UML and Patterns: An Introduction to Object-Oriented Analysis and Design and Iterative Development*, 3rd edition, Prentice Hall, 2004. The chapter "GRASP: More Objects with Responsibilities" presents Indirection with Pure Fabrication, Polymorphism, and Protected Variations.
- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. Adapter, Bridge, Facade, Mediator, and Proxy are all specialized forms of indirection.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. "Middle Man", "Hide Delegate", and "Remove Middle Man" describe when indirection helps and when it hurts. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Gateway", in the Catalog of Patterns of Enterprise Application Architecture. An object that encapsulates access to an external system. <https://martinfowler.com/eaaCatalog/gateway.html>
- Robert C. Martin, *Agile Software Development, Principles, Patterns, and Practices*, Prentice Hall, 2002. The Dependency Inversion Principle and its use of abstractions as intermediaries.
- Butler W. Lampson, "Principles for Computer System Design", Turing Award lecture for 1992, delivered 1993. Credits David Wheeler with the remark about indirection. <https://bwlampson.site/Slides/TuringLecture.htm>
- Wikipedia, "Indirection". <https://en.wikipedia.org/wiki/Indirection>
- Wikipedia, "GRASP (object-oriented design)". <https://en.wikipedia.org/wiki/GRASP_(object-oriented_design)>
