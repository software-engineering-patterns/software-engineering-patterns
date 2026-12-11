---
title: Single Responsibility Principle
slug: single-responsibility-principle
category: principles
kind: principle
summary: Gather together the code that changes for the same reason, and separate the code that changes for different reasons, so each module answers to one group of stakeholders.
aliases:
  - SRP
tags:
  - solid
  - cohesion
  - object-oriented-design
  - modularity
related:
  - separation-of-concerns
  - high-cohesion
  - interface-segregation-principle
  - common-closure-principle
  - divergent-change
  - god-object
  - extract-class
  - shotgun-surgery
---

# Single Responsibility Principle

## Summary

The Single Responsibility Principle (SRP) says that a module should have one reason to change. In practice that means one group of people, with one set of needs, should be the source of change requests for a given piece of code. When two groups with different priorities share a class, a change for one of them can quietly break the other, and SRP tells you to pull those parts apart.

## Statement

Robert C. Martin's original phrasing, from *Agile Software Development: Principles, Patterns, and Practices* (2002), is:

> A class should have only one reason to change.

Because "reason to change" proved slippery, Martin restated it in *Clean Architecture* (2017) in terms of people:

> A module should be responsible to one, and only one, actor.

An actor here is a role, a group of users or stakeholders who want the system to change in the same way: the finance team, the warehouse, the compliance office, the database administrators. The principle is the "S" in the SOLID acronym.

## Origin

The idea is older than its name. In the 1970s, Larry Constantine, Edward Yourdon, Tom DeMarco, and Meilir Page-Jones described [cohesion](https://en.wikipedia.org/wiki/Cohesion_(computer_science)) as the functional relatedness of the elements inside a module, and argued that highly cohesive modules are easier to understand and change. David Parnas made a related argument in his 1972 paper "On the Criteria To Be Used in Decomposing Systems into Modules": decompose a system around the design decisions likely to change, and hide each decision inside one module.

Martin gave this cluster of ideas a name and a sharper test, and published it as one of his principles of object-oriented design, most fully in *Agile Software Development* in 2002. Martin explicitly credits DeMarco and Page-Jones and describes SRP as his restatement of cohesion in terms of the forces that cause a module to change. Around 2004, Michael Feathers noticed that five of Martin's principles spelled SOLID, and the acronym stuck. In a 2014 blog post, "The Single Responsibility Principle", Martin pushed back on the common reading "a class should do one thing" and tied the principle to the people who request changes, which led to the actor-based wording in *Clean Architecture*.

## Explanation

The most common misreading is "every class should do only one thing." That reading leads to classes so small that each one does almost nothing, and to designs where you have to open twelve files to follow one feature. "Do one thing" is good advice for functions, and it is a different rule.

SRP is about change, and change comes from people. Ask: who would ask me to change this code? If the answer is "the finance team when tax rules move" and also "marketing when they rebrand the invoice email" and also "operations when we migrate databases", then this module has three reasons to change. Each of those groups works on its own schedule, with its own priorities, and none of them knows about the others.

The danger is accidental coupling. Suppose an `Invoice` class computes totals for finance and also renders the HTML email for marketing, and both share a private helper that rounds amounts. Marketing asks for amounts to display without trailing zeros, a developer tweaks the shared helper, and now the totals sent to the accounting system are rounded differently. Nobody in finance asked for anything, and nobody in finance reviewed the change. That is the failure SRP prevents.

The second cost is merge pressure. When two teams edit the same file for unrelated reasons, they collide in version control, in code review, and in deployment. Code that changes for different reasons should live in different places so those changes stay independent.

Seen this way, SRP is the module-level form of a pattern that appears at every scale. At the function level it is "do one thing." At the class level it is SRP. At the package level it is the [Common Closure Principle](../common-closure-principle/): classes that change together belong together. At the architecture level it is the drive to draw service and [bounded context](../bounded-context/) boundaries around business capabilities.

## Example

Here is an order invoicing class from an online store. It looks tidy, and every method is about invoices.

```typescript
interface LineItem {
  sku: string;
  description: string;
  quantity: number;
  unitPriceCents: number;
  taxRate: number; // for example 0.2 for 20%
}

interface Order {
  id: string;
  customerEmail: string;
  customerName: string;
  items: LineItem[];
  placedAt: Date;
}

interface SqlClient {
  query(sql: string, params: unknown[]): Promise<void>;
}

// Before: one class, three actors.
export class InvoiceService {
  constructor(private readonly db: SqlClient) {}

  // Finance: tax and totals.
  totalCents(order: Order): number {
    return order.items.reduce((sum, item) => {
      const net = item.quantity * item.unitPriceCents;
      return sum + this.round(net * (1 + item.taxRate));
    }, 0);
  }

  // Marketing: the customer-facing email.
  renderEmail(order: Order): string {
    const rows = order.items
      .map((i) => `<tr><td>${i.description}</td><td>${this.round(i.unitPriceCents) / 100}</td></tr>`)
      .join("");
    return `<h1>Thanks, ${order.customerName}!</h1><table>${rows}</table>
      <p>Total: ${this.totalCents(order) / 100}</p>`;
  }

  // Operations: storage layout.
  async save(order: Order): Promise<void> {
    await this.db.query(
      "INSERT INTO invoices (order_id, total_cents, issued_at) VALUES ($1, $2, $3)",
      [order.id, this.totalCents(order), order.placedAt],
    );
  }

  // Shared by all three. A change for one actor affects the others.
  private round(cents: number): number {
    return Math.round(cents);
  }
}
```

Three groups can ask for changes here: finance (tax rules, rounding mode), marketing (email layout, wording), and operations (schema, storage engine). The shared `round` helper is the trap.

After applying SRP, each actor gets its own module, and a thin coordinator wires them together.

```typescript
// Finance owns this. Rounding rules live here and nowhere else.
export class InvoiceCalculator {
  lineTotalCents(item: LineItem): number {
    const net = item.quantity * item.unitPriceCents;
    return Math.round(net * (1 + item.taxRate)); // round half up, per line
  }

  totalCents(order: Order): number {
    return order.items.reduce((sum, item) => sum + this.lineTotalCents(item), 0);
  }
}

// Marketing owns this. It formats numbers it is given and computes nothing.
export class InvoiceEmailRenderer {
  private readonly money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

  render(order: Order, totalCents: number): { subject: string; html: string } {
    const rows = order.items
      .map((i) => `<tr><td>${i.description}</td><td>${this.money.format(i.unitPriceCents / 100)}</td></tr>`)
      .join("");
    return {
      subject: `Your order ${order.id}`,
      html: `<h1>Thanks, ${order.customerName}!</h1><table>${rows}</table>
        <p>Total: ${this.money.format(totalCents / 100)}</p>`,
    };
  }
}

// Operations owns this. Schema changes stop here.
export class InvoiceRepository {
  constructor(private readonly db: SqlClient) {}

  async save(orderId: string, totalCents: number, issuedAt: Date): Promise<void> {
    await this.db.query(
      "INSERT INTO invoices (order_id, total_cents, issued_at) VALUES ($1, $2, $3)",
      [orderId, totalCents, issuedAt],
    );
  }
}

interface Mailer {
  send(to: string, subject: string, html: string): Promise<void>;
}

// The use case: coordinates, owns no business rule of its own.
export class IssueInvoice {
  constructor(
    private readonly calculator: InvoiceCalculator,
    private readonly renderer: InvoiceEmailRenderer,
    private readonly repository: InvoiceRepository,
    private readonly mailer: Mailer,
  ) {}

  async execute(order: Order): Promise<void> {
    const total = this.calculator.totalCents(order);
    await this.repository.save(order.id, total, order.placedAt);
    const email = this.renderer.render(order, total);
    await this.mailer.send(order.customerEmail, email.subject, email.html);
  }
}
```

And in use:

```typescript
declare const db: SqlClient;
declare const mailer: Mailer;
declare const order: Order;

const issueInvoice = new IssueInvoice(
  new InvoiceCalculator(),
  new InvoiceEmailRenderer(),
  new InvoiceRepository(db),
  mailer,
);
await issueInvoice.execute(order);
```

Now when marketing wants a new email layout, the diff touches `InvoiceEmailRenderer` only, finance does not need to review it, and the accounting totals cannot change by accident. When finance switches to banker's rounding, the email picks up the new total automatically because it receives the total instead of computing it. Notice that the result has four small classes, not fourteen: the split follows the actors, not every verb in the original.

## When to use

- A class or module is edited for unrelated reasons by different people, and those edits collide in reviews or merges.
- A change requested by one team has broken behavior another team relies on, especially through a shared private helper.
- A class mixes business rules with presentation, persistence, or transport concerns, so testing a rule requires a database or an HTTP server.
- You find yourself writing commit messages like "update tax rounding and fix email typo" for the same file week after week.
- You are designing a new module and can already name two actors with different change schedules.

## When to not use

- The code is small, stable, and has one realistic source of change. Splitting it adds files and indirection with no payoff.
- You cannot name the actors yet, for example in an early prototype or a [Spike](../spike/). Wait for real change requests to reveal the seams.
- The "responsibilities" you want to separate always change together. Splitting them produces [Shotgun Surgery](../shotgun-surgery/), where every change touches several files.
- The split would scatter a single business rule across modules purely to make each class shorter.
- Scripts, one-off migrations, and glue code that will be deleted after use.

## Applying the principle

1. **List the actors.** For a module you suspect, write down who has asked for changes in the last year, from version control history or the issue tracker. Group the requests by role.
2. **Map code to actors.** Mark each method or field with the actor who cares about it. Shared private helpers used by more than one actor are the danger points.
3. **Separate the data from the behavior if needed.** A common shape is a plain data structure (the `Order`) passed to several small classes, each owned by one actor. Martin calls a coordinating class over these a [Facade](../facade/); the use case class above plays that role.
4. **Duplicate shared helpers when the actors differ.** If finance and marketing both "round", give each its own rounding. This looks like a violation of [Don't Repeat Yourself](../dont-repeat-yourself/), and it is not: the two roundings represent different knowledge that happens to share a line of code today.
5. **Use refactorings, not rewrites.** [Extract Class](../extract-class/), [Move Function](../move-function/), and [Split Phase](../split-phase/) do most of the work in small, safe steps under tests.
6. **Watch the symptoms.** [Divergent Change](../divergent-change/) (one module changed for many reasons) says you have too little separation. Shotgun Surgery (one reason changes many modules) says you split too much or along the wrong line.

## Misapplication and limits

The principle is easy to quote and hard to apply, because "responsibility" and "reason to change" depend on judgment about the future.

- **Atomization.** Treating SRP as "one method per class" produces a forest of tiny classes and interfaces, each trivially simple, with the actual behavior hidden in the wiring between them. You trade one large thing you can read for fifty small things you cannot hold in your head.
- **Splitting by technical layer only.** Moving every SQL statement into a repository and every string into a formatter is sometimes right, but it is not automatically SRP. If the only actor is one product team, one well-organized module may be the better design.
- **Guessing at actors.** Speculative separation for change that never comes is a form of [Speculative Generality](../speculative-generality/). Prefer to split when the second actor actually shows up.
- **Ignoring cohesion within a responsibility.** SRP tells you what to separate. It does not tell you how to keep each piece coherent; [High Cohesion](../high-cohesion/) and [Information Expert](../information-expert/) help there.
- **Confusing it with the other SOLID letters.** SRP is about the module's reasons to change. The [Interface Segregation Principle](../interface-segregation-principle/) is about what clients see; a class can serve one actor and still expose an interface too wide for some of its clients.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Changes for one stakeholder cannot silently break another | More modules, files, and constructor parameters to navigate |
| Smaller units that are easier to test in isolation | Behavior is spread out; following a feature means jumping between files |
| Fewer merge conflicts between teams | Requires judgment about future change that may be wrong |
| Clear ownership, which maps well to team boundaries | Over-application creates indirection without benefit |
| Business rules separated from I/O are reusable and portable | Sometimes requires deliberate duplication that looks wrong to reviewers |

The central tension is between locality and isolation. Keeping related code in one place makes it easy to read and change when one person owns everything. Separating it by actor makes it safe to change when several people with different goals touch it. Let real change history decide: the first time two actors' requests collide in one class, split it along that line, and leave the rest alone.

## Related patterns

- [Separation of Concerns](../separation-of-concerns/): the broader idea; SRP is a specific test for where to draw the line, based on who requests change.
- [High Cohesion](../high-cohesion/): the GRASP counterpart, focused on keeping related responsibilities together.
- [Interface Segregation Principle](../interface-segregation-principle/): applies a similar split from the client's side, to the interfaces a module exposes.
- [Common Closure Principle](../common-closure-principle/): SRP at the package or component level.
- [Divergent Change](../divergent-change/): the code smell that signals an SRP violation.
- [Shotgun Surgery](../shotgun-surgery/): the opposite smell, often caused by over-splitting.
- [God Object](../god-object/): the anti-pattern at the extreme end of ignoring SRP.
- [Extract Class](../extract-class/): the main refactoring for fixing a violation.
- [Open-Closed Principle](../open-closed-principle/): well-separated responsibilities are easier to extend without modification.

## References and further reading

- Robert C. Martin, *Agile Software Development: Principles, Patterns, and Practices*, Prentice Hall, 2002. The chapter on SRP is the original book-length statement. <https://www.informit.com/store/agile-software-development-principles-patterns-and-practices-9780135974445>
- Robert C. Martin, *Clean Architecture: A Craftsman's Guide to Software Structure and Design*, Prentice Hall, 2017, chapter 7, "SRP: The Single Responsibility Principle". <https://www.informit.com/store/clean-architecture-a-craftsmans-guide-to-software-structure-9780134494166>
- Robert C. Martin, "The Single Responsibility Principle", The Clean Code Blog, 2014. <https://blog.cleancoder.com/uncle-bob/2014/05/08/SingleReponsibilityPrinciple.html>
- Robert C. Martin, "The Principles of OOD", butunclebob.com. <http://butunclebob.com/ArticleS.UncleBob.PrinciplesOfOod>
- David L. Parnas, "On the Criteria To Be Used in Decomposing Systems into Modules", *Communications of the ACM* 15(12), 1972. <https://doi.org/10.1145/361598.361623>
- Tom DeMarco, *Structured Analysis and System Specification*, Yourdon Press, 1978.
- Meilir Page-Jones, *The Practical Guide to Structured Systems Design*, Yourdon Press, 1980.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Covers Divergent Change, Shotgun Surgery, and Extract Class. <https://martinfowler.com/books/refactoring.html>
- Microsoft, "Architectural principles", .NET architecture guides. <https://learn.microsoft.com/en-us/dotnet/architecture/modern-web-apps-azure/architectural-principles>
- Wikipedia, "Single-responsibility principle". <https://en.wikipedia.org/wiki/Single-responsibility_principle>
