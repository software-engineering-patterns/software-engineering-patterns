---
title: Functional Decomposition
slug: functional-decomposition-anti-pattern
category: anti-patterns
kind: anti-pattern
summary: A main routine calls a tree of single-purpose "classes" that are really procedures, so an object-oriented codebase keeps the structure, and the costs, of a procedural program.
aliases:
  - No Object-Oriented
  - Procedural design in object clothing
  - Verb classes
tags:
  - object-oriented-design
  - procedural-programming
  - cohesion
  - domain-modeling
related:
  - god-object
  - anemic-domain-model
  - poltergeist
  - transaction-script
  - domain-model
  - information-expert
  - tell-dont-ask
  - single-responsibility-principle
---

# Functional Decomposition

## Summary

Functional Decomposition, as an anti-pattern, is what you get when a team designs an object-oriented system the way it would design a procedural one: start from a main routine, split it into steps, split each step into sub-steps, and turn every step into a class. The result has classes named after verbs (`CalculateInvoiceTotal`, `ApplyDiscounts`, `SendReminder`), each with one method, all passing around a shared record of data that no class owns. You pay for objects (constructors, interfaces, dependency wiring) without getting the benefits of objects (encapsulation, polymorphism, behavior next to its data).

The name needs care. [Functional decomposition](https://en.wikipedia.org/wiki/Functional_decomposition) as a technique is perfectly respectable: it is how you break a large problem into smaller ones, and it is the backbone of [structured programming](https://en.wikipedia.org/wiki/Structured_programming). The anti-pattern is applying it as the *only* organizing principle in a language and codebase built around objects, so the class structure mirrors a call tree rather than the concepts in the domain.

## Also known as

Brown, Malveau, McCormick, and Mowbray describe it in *AntiPatterns* (1998) under the name Functional Decomposition, with "No Object-Oriented" (often shortened to "No OO") as an alternative name. In conversation you will hear "verb classes", "Fortran in Java", "procedural code with classes on top", or "a class per function". It is a close cousin of the [Anemic Domain Model](../anemic-domain-model/), which describes the same split from the data side: the objects are bags of fields, and all the logic lives elsewhere.

## Symptoms

- **Class names are verbs or gerunds.** `ValidateOrder`, `ComputeShipping`, `InvoicePrinter`, `ReportGenerator`. A domain class names a thing that exists in the business; a functionally decomposed class names something you do.
- **One public method per class.** Often called `run`, `execute`, `process`, or `handle`. The class has a constructor only because the language wants one.
- **No meaningful state.** The classes either hold nothing or hold injected collaborators. The real data travels as arguments, usually a large record or a dictionary that every step reads and mutates.
- **A main routine that reads like a script.** Somewhere there is a coordinator that calls step one, then step two, then step three, passing the same record along. Change the order of business steps and you edit this file.
- **No inheritance or polymorphism where you would expect it.** Variations are handled with `if` and `switch` on type codes inside each step, so adding a new kind of customer means touching every step that cares about customer kind. This produces the [Repeated Switches](../repeated-switches/) smell across the codebase.
- **Data classes with public fields.** Because every step needs to read and write the shared record, nothing can be private. Invariants exist only in people's heads.
- **Class diagrams that say nothing.** Try to explain the class diagram to a newcomer: the classes have no relationships beyond "calls". The diagram is a flattened call graph.

## Causes

- **Background in procedural languages.** Developers trained in C, COBOL, or Fortran, or in the top-down design methods of the 1970s, reach for the decomposition they know. Brown et al. single out this lack of object-oriented understanding as the main root cause.
- **Requirements written as procedures.** If the specification reads "the system shall compute the total, then apply discounts, then compute tax", a literal-minded design produces one class per sentence.
- **No architect or senior reviewer with object-oriented experience.** Nobody challenges the first verb class, and the shape spreads by imitation.
- **Misread advice.** The [Single Responsibility Principle](../single-responsibility-principle/) says a class should have one reason to change. It does not say a class should have one method. Teams that read it as "one function per class" decompose by verb.
- **Frameworks that encourage handlers.** Command handlers, use-case interactors, and serverless functions are legitimate patterns, but they make it easy to put all business logic in the handler and none in the domain.
- **Haste.** Writing a procedure is fast. Finding the right object to own a behavior takes a conversation about the domain, and under deadline pressure that conversation is skipped.

## Consequences

- **Behavior is far from its data.** To understand how an invoice total is computed, you read three classes and the shared record they all mutate. This is the opposite of [Information Expert](../information-expert/), which says to give a responsibility to the class that has the information to fulfill it.
- **Invariants are unenforced.** When any step can set `invoice.total`, nothing guarantees the total matches the lines. Bugs appear as inconsistent data long after the step that caused them.
- **Changes ripple through every step.** Adding a field or a new variant means touching every class that reads the record. This is [Shotgun Surgery](../shotgun-surgery/) at the design level.
- **Reuse is low.** A step like `ApplyDiscounts` assumes the exact record shape and the exact point in the sequence where it runs. You cannot use it from a different flow without reproducing that context.
- **Testing is awkward.** You test each step by building a fully populated record by hand, often with fields irrelevant to the step, and then asserting on fields that later steps would overwrite.
- **The object-oriented overhead remains.** You still have constructors, dependency injection, interfaces, and mock objects, so the code is longer than an honest procedural program while offering none of the encapsulation that justifies the ceremony.
- **It grows into other anti-patterns.** The coordinator becomes a [God Object](../god-object/), and the one-method classes that only pass data along become [Poltergeist](../poltergeist/) classes.

## Example

Here is a billing module for a subscription business. Every step is a class, and the `InvoiceRecord` is shared, mutable, and owned by nobody.

```typescript
type CustomerKind = "individual" | "business" | "nonprofit";

interface InvoiceRecord {
  customerId: string;
  customerKind: CustomerKind;
  country: string;
  lines: { description: string; quantity: number; unitPriceCents: number }[];
  subtotalCents: number;
  discountCents: number;
  taxCents: number;
  totalCents: number;
  status: "draft" | "issued";
}

class CalculateSubtotal {
  execute(invoice: InvoiceRecord): void {
    invoice.subtotalCents = invoice.lines.reduce(
      (sum, line) => sum + line.quantity * line.unitPriceCents,
      0,
    );
  }
}

class ApplyDiscounts {
  execute(invoice: InvoiceRecord): void {
    switch (invoice.customerKind) {
      case "nonprofit":
        invoice.discountCents = Math.round(invoice.subtotalCents * 0.2);
        break;
      case "business":
        invoice.discountCents = invoice.subtotalCents > 100_000 ? 5_000 : 0;
        break;
      default:
        invoice.discountCents = 0;
    }
  }
}

class CalculateTax {
  private readonly vatRates: Record<string, number> = { DE: 0.19, FR: 0.2, NL: 0.21 };

  execute(invoice: InvoiceRecord): void {
    // Nonprofits are exempt; businesses self-assess under reverse charge.
    if (invoice.customerKind !== "individual") {
      invoice.taxCents = 0;
      return;
    }
    const rate = this.vatRates[invoice.country] ?? 0;
    invoice.taxCents = Math.round((invoice.subtotalCents - invoice.discountCents) * rate);
  }
}

class CalculateTotal {
  execute(invoice: InvoiceRecord): void {
    invoice.totalCents = invoice.subtotalCents - invoice.discountCents + invoice.taxCents;
  }
}

class IssueInvoice {
  execute(invoice: InvoiceRecord): void {
    invoice.status = "issued";
  }
}

// The "main program": the real design lives in this sequence.
export class BillingProcessor {
  private readonly steps = [
    new CalculateSubtotal(),
    new ApplyDiscounts(),
    new CalculateTax(),
    new CalculateTotal(),
    new IssueInvoice(),
  ];

  run(invoice: InvoiceRecord): InvoiceRecord {
    for (const step of this.steps) step.execute(invoice);
    return invoice;
  }
}
```

The code looks tidy, and each class is small. The problems show up when you change it:

- Someone adds a mid-cycle credit by setting `invoice.discountCents` in a new `ApplyCredits` step placed after `CalculateTax`. Tax is now computed on the wrong base, and nothing complains.
- Product adds a fourth customer kind, "education". Two `switch` statements in two files must change, and the compiler only helps if someone remembers to add exhaustiveness checks.
- Any code can set `status = "issued"` on an invoice whose total was never calculated, or edit lines after issue.
- Every test builds a full `InvoiceRecord` with nine fields, even to check one discount rule.

## Refactored solution

The fix is to find the domain concepts hiding in the data and move behavior onto them. Brown et al. suggest reconstructing the design from the requirements when the code is too far gone, but in practice you usually refactor incrementally: identify the nouns, give each one the steps that read and write its data, and let the coordinator shrink. Martin Fowler's distinction between a [Transaction Script](../transaction-script/) and a [Domain Model](../domain-model/) is a useful guide here. A transaction script is a legitimate, honest procedure; the anti-pattern is a transaction script split across many fake objects.

```typescript
type Money = number; // cents

interface InvoiceLine {
  readonly description: string;
  readonly quantity: number;
  readonly unitPriceCents: Money;
}

// Customer variation becomes polymorphism instead of switches.
interface BillingProfile {
  discountOn(subtotal: Money): Money;
  taxOn(taxableAmount: Money, country: string): Money;
}

const VAT_RATES: Readonly<Record<string, number>> = { DE: 0.19, FR: 0.2, NL: 0.21 };

export const individual: BillingProfile = {
  discountOn: () => 0,
  taxOn: (amount, country) => Math.round(amount * (VAT_RATES[country] ?? 0)),
};

export const business: BillingProfile = {
  discountOn: (subtotal) => (subtotal > 100_000 ? 5_000 : 0),
  taxOn: () => 0, // reverse charge
};

export const nonprofit: BillingProfile = {
  discountOn: (subtotal) => Math.round(subtotal * 0.2),
  taxOn: () => 0,
};

export class Invoice {
  private readonly lines: InvoiceLine[] = [];
  private credits: Money = 0;
  private issued = false;

  constructor(
    readonly customerId: string,
    private readonly profile: BillingProfile,
    private readonly country: string,
  ) {}

  addLine(line: InvoiceLine): void {
    this.assertDraft();
    if (line.quantity <= 0) throw new Error("Quantity must be positive");
    this.lines.push(line);
  }

  applyCredit(amount: Money): void {
    this.assertDraft();
    this.credits += amount;
  }

  get subtotal(): Money {
    return this.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }

  get discount(): Money {
    return this.profile.discountOn(this.subtotal) + this.credits;
  }

  get tax(): Money {
    return this.profile.taxOn(Math.max(0, this.subtotal - this.discount), this.country);
  }

  get total(): Money {
    return Math.max(0, this.subtotal - this.discount + this.tax);
  }

  issue(): void {
    this.assertDraft();
    if (this.lines.length === 0) throw new Error("Cannot issue an empty invoice");
    this.issued = true;
  }

  get isIssued(): boolean {
    return this.issued;
  }

  private assertDraft(): void {
    if (this.issued) throw new Error("Invoice already issued");
  }
}

// Usage: the application service only coordinates; the rules live in the model.
const invoice = new Invoice("cus_4821", individual, "DE");
invoice.addLine({ description: "Pro plan, March", quantity: 1, unitPriceCents: 4_900 });
invoice.applyCredit(900);
invoice.issue();
console.log(invoice.total); // 4_000 net + 19% VAT = 4_760
```

Notice what changed. Totals are derived, so they cannot drift out of sync with the lines. Credits are applied before tax by construction, because `tax` reads `discount`. An issued invoice refuses edits. Adding an "education" profile is one new object, and nothing else changes. Callers [tell the invoice what to do instead of asking for its data](../tell-dont-ask/).

A practical sequence for a real codebase:

1. **List the nouns** that appear in your verb classes' arguments and fields. Each recurring cluster of fields is a candidate object.
2. **Move the purest step first**, typically a calculation, onto the object that owns the data it reads, using [Move Function](../move-function/).
3. **Make fields private** once no external step writes them, and replace setters with intention-revealing methods.
4. **Replace type-code switches with polymorphism** (see [Strategy](../strategy/)) once the variation is visible in one place.
5. **Delete the empty step classes** and let the coordinator call the domain directly.

Avoid overcorrecting into a [God Object](../god-object/). The goal is several cohesive objects, each owning its data and rules, not one object that absorbs every former step.

## When to use

Procedural structure is not a sin. It is the right choice in several situations, as long as you are honest about it:

- **Genuinely procedural problems.** Data pipelines, batch jobs, [extract, transform, load](https://en.wikipedia.org/wiki/Extract,_transform,_load) processes, and compilers are naturally sequences of transformations. Model them as functions or [Pipes and Filters](../pipes-and-filters/) instead of forcing objects onto them.
- **Simple business logic.** When each operation is a short script with little shared rule logic, a [Transaction Script](../transaction-script/) is simpler than a domain model, and Fowler recommends it for exactly that case.
- **Functional programming style.** Pure functions over immutable data types are a deliberate design, not this anti-pattern. The difference is that a functional design uses types to make illegal states unrepresentable, while the anti-pattern uses mutable shared records.
- **Thin application services.** A command handler that loads an aggregate, calls one method, and saves it is a coordinator, and that is its job. The anti-pattern begins when the handler also holds the business rules.

## When to not use

- **When the domain has rich rules and invariants.** Billing, insurance, scheduling, and inventory have rules that must always hold. Put them in objects that can enforce them.
- **When variation by type is spreading.** If several step classes `switch` on the same type code, polymorphism will save you from editing them all for every new case.
- **When many flows share the same data.** Once three or four processes read and mutate the same record, ownership must be clear or bugs will come from ordering.
- **When you are already paying the object-oriented tax.** If the codebase has dependency injection, interfaces, and mocks everywhere, either get the benefits of objects or drop the ceremony and write honest functions.

## Related patterns

- [Anemic Domain Model](../anemic-domain-model/): the data side of the same problem; Functional Decomposition is the behavior side.
- [God Object](../god-object/): the coordinator in a decomposed design often grows into one, and refactoring a god object badly can produce verb classes.
- [Poltergeist](../poltergeist/): short-lived step classes that only pass data along are poltergeists.
- [Transaction Script](../transaction-script/): the honest, single-procedure alternative when the logic is simple.
- [Domain Model](../domain-model/): the target design when the logic is not simple.
- [Information Expert](../information-expert/): the GRASP (General Responsibility Assignment Software Patterns) principle that decides where each behavior should go.
- [Tell, Don't Ask](../tell-dont-ask/): the style that keeps callers from pulling data out to compute on it.
- [Single Responsibility Principle](../single-responsibility-principle/): often misread as "one method per class", which encourages this anti-pattern.

## References and further reading

- William J. Brown, Raphael C. Malveau, Hays W. "Skip" McCormick III, and Thomas J. Mowbray, *AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*, Wiley, 1998. The original catalog entry for Functional Decomposition.
- David L. Parnas, "On the Criteria To Be Used in Decomposing Systems into Modules", *Communications of the ACM* 15(12), 1972. Shows why decomposing by processing steps produces worse modules than decomposing by design decisions. <https://doi.org/10.1145/361598.361623>
- Bertrand Meyer, *Object-Oriented Software Construction*, 2nd edition, Prentice Hall, 1997. A sustained critique of top-down functional design as a basis for software structure.
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. Defines Transaction Script and Domain Model and when to choose each. <https://martinfowler.com/eaaCatalog/>
- Martin Fowler, "AnemicDomainModel", martinfowler.com, 2003. <https://martinfowler.com/bliki/AnemicDomainModel.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. The Move Function and Replace Conditional with Polymorphism refactorings used above. <https://refactoring.com/>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. How to find the domain objects that should own behavior.
- Craig Larman, *Applying UML and Patterns*, 3rd edition, Prentice Hall, 2004. The GRASP principles, including Information Expert.
- Wikipedia, "Functional decomposition". <https://en.wikipedia.org/wiki/Functional_decomposition>
