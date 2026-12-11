---
title: Role Object
slug: role-object
category: object-oriented-design
kind: pattern
summary: Model the different roles an object plays as separate role objects attached to a shared core, so roles can be added and removed at run time without subclassing.
aliases:
  - Roles
tags:
  - plop
  - structural
  - domain-modeling
  - composition
related:
  - extension-object
  - decorator
  - state
  - type-object
  - composition-over-inheritance
  - role-based-access-control
  - class-table-inheritance
---

# Role Object

## Summary

Role Object splits an entity into a core that holds what is always true about it (identity, name, address) and a set of role objects that hold what is true only while it plays a particular part (customer, supplier, employee). The core manages its roles, clients ask the core for the role they care about, and each role can be added or removed while the entity lives on. It is the standard answer to "this thing is sometimes a buyer, sometimes a seller, and sometimes both".

## Also known as

Roles. The pattern is often discussed under the broader heading of [role-oriented programming](https://en.wikipedia.org/wiki/Role-oriented_programming), and Martin Fowler's paper "Dealing with Roles" compares it with several simpler alternatives.

## Intent

Adapt an object to different clients' needs through transparently attached role objects, each representing a role the object plays in that client's context. That is close to how Dirk Bäumer, Dirk Riehle, Wolf Siberski, and Martina Wulf state it. The object manages its role set dynamically, and each context sees only the role it needs.

## Problem

Consider a business-to-business marketplace. Companies sign up, and the obvious model is a `Company` class. Then the product grows:

- Some companies buy. Buyers have a credit limit, payment terms, and a list of approved purchasers.
- Some companies sell. Sellers have a payout bank account, a commission rate, a fulfillment rating, and a pending balance.
- Some companies do both, and a buyer can become a seller next month or have selling suspended after a dispute.

The first attempt uses inheritance: `BuyerCompany extends Company` and `SellerCompany extends Company`. That fails the moment one company is both. A `BuyerSellerCompany` class fixes that case and invites a third role (logistics partner) to double the number of classes again. Worse, an object cannot change its class: when a buyer starts selling, you would have to create a new object with a new identity and patch every reference to the old one.

The second attempt puts everything on `Company`. Now it has `creditLimitCents`, `paymentTermsDays`, `payoutAccount`, `commissionRate`, and `fulfillmentRating`, each optional, each meaningless for some companies. The payouts service checks `if (company.payoutAccount)` to decide whether something is a seller, and the risk team adds a `isSellingSuspended` flag that half the code forgets to check. The class is turning into a [God Object](../god-object/), and the concept of "seller" exists only as a pattern of nullable fields.

## Context and forces

- **One identity, many perspectives.** The buying, selling, and finance subsystems all talk about the same company and must agree on its identity.
- **Roles come and go.** A company gains and loses roles over its lifetime, and the core object must survive those changes.
- **Roles carry their own state and rules.** A seller's commission rate and payout balance are real data with real invariants, not decorations.
- **Subsystems should stay separate.** The buying team should not need to read or compile seller code, and vice versa.
- **Combinations are open-ended.** Any subset of roles may apply at once, so a class per combination does not scale.
- **Clients sometimes need to treat any role as the entity.** A notification service may receive a seller role and still need the company's name and email.

## Solution

Separate the entity into a core and its roles, and give both the same base interface.

The participants are:

- **Component**: the interface common to the core and its roles, such as `Party` with `id`, `legalName`, and `contactEmail`. It also declares role management operations: `hasRole`, `getRole`, `addRole`, `removeRole`.
- **Component core**: the object that holds the entity's identity and intrinsic data and owns its set of roles.
- **Component role**: an abstract base for roles. It holds a reference to the core and forwards every Component operation to it, so a role can stand in for the entity anywhere a `Party` is expected.
- **Concrete roles**: `BuyerRole`, `SellerRole`, and so on, each adding the state and behavior of one role.
- **Client**: asks the core for the role its context needs, using the role's type or name as the key.

The forwarding makes role objects look like [Decorator](../decorator/): they implement the same interface as the core and delegate to it. The difference is purpose and lifetime. A decorator adds behavior to an operation the core already has; a role adds a different face, with its own state, and the core keeps track of which faces it currently has. Compared with [Extension Object](../extension-object/), Role Object is the domain-modeling specialization: extensions are typically stateless views computed from the subject, while roles are business concepts with data that must be stored, validated, and retired.

## Structure

```mermaid
classDiagram
    class Party {
        <<interface>>
        +id: string
        +legalName: string
        +getRole~R~(type) R or undefined
        +hasRole(type) boolean
    }
    class PartyCore {
        -roles: Map
        +addRole(role)
        +removeRole(type)
    }
    class PartyRole {
        <<abstract>>
        #core: PartyCore
    }
    class BuyerRole {
        +creditLimitCents: number
        +canPurchase(amountCents) boolean
    }
    class SellerRole {
        +commissionRate: number
        +settle(saleCents) Payout
    }
    Party <|.. PartyCore
    Party <|.. PartyRole
    PartyRole <|-- BuyerRole
    PartyRole <|-- SellerRole
    PartyCore o--> PartyRole : roles
    PartyRole --> PartyCore : forwards to
```

A client that handles checkout asks the company for its `BuyerRole` and checks the credit limit. The payouts service asks the same company for its `SellerRole` and settles a sale. Both roles forward identity questions (`id`, `legalName`) to the shared `PartyCore`, so they agree on who the company is. Adding the seller role to an existing buyer is one `addRole` call on the core; nothing else changes and no references break.

## Example

The example uses the role's class as the lookup key, which keeps `getRole` fully typed without string names.

```typescript
type RoleType<R extends PartyRole> = abstract new (core: PartyCore, ...args: never[]) => R;

interface Party {
  readonly id: string;
  readonly legalName: string;
  readonly contactEmail: string;
  hasRole(type: RoleType<PartyRole>): boolean;
  getRole<R extends PartyRole>(type: RoleType<R>): R | undefined;
}

class PartyCore implements Party {
  readonly #roles = new Map<RoleType<PartyRole>, PartyRole>();

  constructor(readonly id: string, readonly legalName: string, readonly contactEmail: string) {}

  hasRole(type: RoleType<PartyRole>): boolean {
    return this.#roles.has(type);
  }

  getRole<R extends PartyRole>(type: RoleType<R>): R | undefined {
    return this.#roles.get(type) as R | undefined;
  }

  addRole(role: PartyRole): void {
    const type = role.constructor as RoleType<PartyRole>;
    if (this.#roles.has(type)) throw new Error(`${this.legalName} already has role ${type.name}`);
    this.#roles.set(type, role);
  }

  removeRole(type: RoleType<PartyRole>): void {
    this.#roles.delete(type);
  }
}

abstract class PartyRole implements Party {
  constructor(protected readonly core: PartyCore) {}

  get id() { return this.core.id; }
  get legalName() { return this.core.legalName; }
  get contactEmail() { return this.core.contactEmail; }
  hasRole(type: RoleType<PartyRole>) { return this.core.hasRole(type); }
  getRole<R extends PartyRole>(type: RoleType<R>) { return this.core.getRole(type); }
}
```

Each concrete role owns its state and the rules that go with it:

```typescript
class BuyerRole extends PartyRole {
  #outstandingCents = 0;

  constructor(core: PartyCore, readonly creditLimitCents: number, readonly paymentTermsDays: 30 | 60) {
    super(core);
  }

  canPurchase(amountCents: number): boolean {
    return this.#outstandingCents + amountCents <= this.creditLimitCents;
  }

  recordInvoice(amountCents: number): void {
    if (!this.canPurchase(amountCents)) throw new Error(`Credit limit exceeded for ${this.legalName}`);
    this.#outstandingCents += amountCents;
  }
}

interface Payout { partyId: string; grossCents: number; commissionCents: number; netCents: number; iban: string }

class SellerRole extends PartyRole {
  constructor(core: PartyCore, readonly commissionRate: number, private readonly payoutIban: string) {
    super(core);
    if (commissionRate < 0 || commissionRate > 0.5) throw new Error("Commission rate out of range");
  }

  settle(saleCents: number): Payout {
    const commissionCents = Math.round(saleCents * this.commissionRate);
    return { partyId: this.id, grossCents: saleCents, commissionCents, netCents: saleCents - commissionCents, iban: this.payoutIban };
  }
}
```

Each subsystem asks for its own role and treats a missing role as "not allowed here":

```typescript
function placeOrder(party: Party, totalCents: number): string {
  const buyer = party.getRole(BuyerRole);
  if (!buyer) return `${party.legalName} is not registered to buy`;
  buyer.recordInvoice(totalCents);
  return `Order accepted on ${buyer.paymentTermsDays}-day terms`;
}

function settleSale(party: Party, saleCents: number): Payout {
  const seller = party.getRole(SellerRole);
  if (!seller) throw new Error(`${party.legalName} cannot receive payouts`);
  return seller.settle(saleCents);
}

const acme = new PartyCore("p-1042", "Acme Industrial Supply", "ap@acme.example");
acme.addRole(new BuyerRole(acme, 5_000_000, 30));

console.log(placeOrder(acme, 120_000)); // "Order accepted on 30-day terms"

// Next quarter Acme starts selling surplus stock. Same object, new role.
acme.addRole(new SellerRole(acme, 0.08, "DE89370400440532013000"));
console.log(settleSale(acme, 250_000).netCents); // 230000

// A dispute suspends selling; buying is unaffected.
acme.removeRole(SellerRole);
console.log(acme.hasRole(SellerRole), acme.hasRole(BuyerRole)); // false true
```

A notification service that receives the `SellerRole` instance can still read `legalName` and `contactEmail`, because the role forwards them to the core. And because `getRole` is also forwarded, a client holding one role can reach another role of the same party.

## When to use

- An entity plays several roles, any combination may apply at once, and the roles change during its lifetime (customers who become suppliers, employees who become contractors).
- Each role has meaningful state and rules of its own, so a boolean flag or a nullable field would hide real behavior.
- Separate subsystems care about separate roles, and you want each to depend only on the role it uses.
- Identity must be preserved across role changes because other objects hold references to the entity.
- Subclassing would need a class per combination of roles, or would require an object to change its class.

## When to not use

- The entity has one fixed kind for its whole life. A subclass or a discriminated union is simpler and fully checked by the compiler.
- The "roles" differ only in a few values or a label, with no behavior. A [Type Object](../type-object/) or a plain field is enough.
- The behavior changes because the entity moves through stages (draft, active, closed) and only one stage applies at a time. That is [State](../state/).
- You are modeling permissions, such as "this user may approve invoices". That is [Role-Based Access Control](../role-based-access-control/), where a role is a named bundle of permissions, not an object with domain state.
- Your team needs simple object identity semantics everywhere. Role objects are distinct objects that represent one entity, which complicates equality checks and caching.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Roles are added and removed at run time without changing identity | One conceptual entity is now several objects, so equality and identity need care |
| Each role keeps its own state and invariants in one place | Clients must look up roles and handle their absence |
| Subsystems depend only on the roles they use | Forwarding methods on the role base class must be kept in sync with the interface |
| No class explosion for combinations of roles | Persistence is more complex: roles usually need their own tables or documents |
| Core stays small and stable | Cross-role rules (a seller must also be a verified buyer) have no natural home |

The central tension is between conceptual unity and modular separation. Users think of "Acme" as one thing; the pattern deliberately splits it into a core and several role objects so that each subsystem can evolve alone. That split pays off when roles are rich and change independently. It costs you when roles are thin, because you have built a framework of forwarding, lookup, and persistence to hold what could have been two fields. Fowler's "Dealing with Roles" makes the same point: start with the simplest option that fits, and move to role objects when roles carry real, diverging behavior.

## Implementation notes

- **Define identity once.** Compare parties by `id`, or expose the core from each role, and never by object reference between a role and its core. Write that rule down for the team.
- **Keep the role base class thin.** It should only forward Component operations. If you find business logic there, it belongs in the core or in a concrete role.
- **Choose the role key carefully.** Class constructors (as in the example) give type safety. String names are easier to persist and configure but need a typed lookup table to avoid casts. The original paper discusses several ways to specify which role a client is asking for.
- **Persist roles in their own records.** A common mapping uses one table for the core and one per role type, keyed by the party id, which mirrors [Class Table Inheritance](../class-table-inheritance/) but allows several role rows per party.
- **Handle role removal explicitly.** Decide whether a removed role is deleted, archived with an end date, or merely deactivated. Auditors usually want the history.
- **Put cross-role rules in the core or a domain service.** "A seller must have a verified bank account before it may buy on credit" spans roles and should not live inside one of them.
- **Test roles in isolation.** Construct a core and a single role per test. Test the core's role management (adding duplicates, removing, lookup) separately.
- **Arrive by refactoring.** [Replace Subclass with Delegate](../replace-subclass-with-delegate/) is a natural first step from a subclass per role toward role objects.

## Related patterns

- [Extension Object](../extension-object/): the general mechanism for attaching interfaces to an object; Role Object specializes it for domain roles with state and lifecycle.
- [Decorator](../decorator/): roles share the core's interface and forward to it, as decorators do, but they add a new face rather than altering existing operations.
- [State](../state/): one active state at a time that the object switches between; roles accumulate and coexist.
- [Type Object](../type-object/): suited to variations that are data rather than behavior, such as a party's customer tier.
- [Composition over Inheritance](../composition-over-inheritance/): Role Object replaces "a seller is a kind of company" with "a company has a seller role".
- [Role-Based Access Control](../role-based-access-control/): shares the word "role" but is about permissions granted to users, not about domain objects.
- [Class Table Inheritance](../class-table-inheritance/): a common starting point for storing role data alongside the core.

## References and further reading

- Dirk Bäumer, Dirk Riehle, Wolf Siberski, and Martina Wulf, "Role Object", in Neil Harrison, Brian Foote, and Hans Rohnert (eds.), *Pattern Languages of Program Design 4*, Addison-Wesley, 2000. The revised, canonical version of the pattern.
- Dirk Bäumer, Dirk Riehle, Wolf Siberski, and Martina Wulf, "Role Object", PLoP '97 conference version, with an abstract on Dirk Riehle's site. <https://riehle.org/computer-science/research/1997/plop-1997-role-object.html>
- Martin Fowler, "Dealing with Roles", 1997. Compares role objects with single role types, role subtypes, and role relationships. <https://martinfowler.com/apsupp/roles.pdf>
- Martin Fowler, *Analysis Patterns: Reusable Object Models*, Addison-Wesley, 1996. The Party and accountability patterns that role modeling builds on.
- Erich Gamma, "Extension Object", in Robert C. Martin, Dirk Riehle, and Frank Buschmann (eds.), *Pattern Languages of Program Design 3*, Addison-Wesley, 1998.
- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. Background on Decorator and State.
- Wikipedia, "Role-oriented programming". <https://en.wikipedia.org/wiki/Role-oriented_programming>
