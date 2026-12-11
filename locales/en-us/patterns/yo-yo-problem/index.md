---
title: Yo-yo Problem
slug: yo-yo-problem
category: anti-patterns
kind: anti-pattern
summary: An inheritance hierarchy is so deep and so full of overrides that understanding one call means bouncing up and down between many classes.
aliases:
  - Yo-yo Effect
  - Deep Inheritance Hierarchy
tags:
  - inheritance
  - object-oriented-design
  - readability
  - maintainability
related:
  - composition-over-inheritance
  - template-method
  - replace-subclass-with-delegate
  - collapse-hierarchy
  - refused-bequest
  - liskov-substitution-principle
  - parallel-inheritance-hierarchies
  - layer-supertype
---

# Yo-yo Problem

## Summary

The yo-yo problem is what reading code feels like when a class hierarchy is deep and every level overrides something. To understand what `send()` does on the class at the bottom, you start there, jump to its parent for the method, jump back down because the parent calls an overridden hook, jump up two levels because that hook calls `super`, and so on. Your attention goes up and down like a yo-yo, and the behavior of any one method can only be understood by holding the whole hierarchy in your head.

## Also known as

Yo-yo Effect; a symptom of a Deep Inheritance Hierarchy. The term comes from David Taenzer, Murthy Ganti, and Sunil Podar, who described it in a 1989 ECOOP (European Conference on Object-Oriented Programming) paper on object-oriented reuse: "Often we get the feeling of riding a yoyo when we try to understand one of these message trees." The [fragile base class](https://en.wikipedia.org/wiki/Fragile_base_class) problem is its close cousin: the yo-yo problem is about reading the hierarchy, the fragile base class is about changing it.

## Symptoms

- **Deep hierarchies.** Four, five, or more levels of concrete classes between a base class and the one you instantiate. Static analysis tools report this as DIT (depth of inheritance tree), one of the Chidamber and Kemerer metrics.
- **Calls that bounce.** A method in a base class calls `this.something()`, which is overridden two levels down, which calls `super.something()`, which calls another hook overridden one level down. Following [dynamic dispatch](https://en.wikipedia.org/wiki/Dynamic_dispatch) by hand is the only way to know what runs.
- **"Go to definition" lies.** Your editor jumps to the base method, but the instance in question will run a different override. You need "find all implementations" for every call.
- **Protected state shared across levels.** Fields set in one level's constructor, mutated by a hook two levels down, and read by the base class. Nobody owns them.
- **Overrides that must call `super`, and in a particular position.** Fowler calls the requirement to remember a `super` call the "Call Super" smell. When it must happen before some lines and after others, the hierarchy has become a protocol.
- **Subclasses that disable inherited behavior.** An override that throws or returns early because the parent's behavior is wrong for this case. That is [Refused Bequest](../refused-bequest/), and it often shows up deep in a yo-yo hierarchy.
- **Debugging by stepping.** Developers stop reading and set breakpoints, because stepping through is faster than reasoning about the hierarchy.

## Causes

- **Inheritance used for code reuse.** The fastest way to reuse twenty lines is to extend the class that has them. Repeat that a few times and the hierarchy reflects the history of reuse, not a meaningful "is a" relationship.
- **Template methods stacked on template methods.** A [Template Method](../template-method/) at one level is clear. Each level adding its own hooks to the previous level's hooks produces a bouncing call graph.
- **Frameworks that encourage extension.** Base classes such as `AbstractController` or `BaseRepository` invite applications to add their own layers in between: `AppController`, `SecuredController`, `TenantAwareController`.
- **Classification enthusiasm.** Modeling a taxonomy (`Notification` to `EmailNotification` to `TransactionalEmail` to `OrderEmail` to `OrderConfirmationEmail`) because it seems natural, even though the behavior varies along several independent axes.
- **Fear of duplication.** Every shared line is pulled into a superclass, regardless of whether the classes change for the same reasons.

## Consequences

- **High comprehension cost.** The meaning of a method is spread across the hierarchy. Reading one class tells you little; you must read them all, in dispatch order.
- **Changes ripple unpredictably.** A change to a base class hook can alter every subclass, including ones the author did not know existed.
- **Testing is indirect.** You cannot test a mid-level class without choosing which concrete subclass to instantiate, and base-class behavior is tested repeatedly through each leaf.
- **Variation along several axes is impossible.** Inheritance gives one axis of variation. When the hierarchy needs two (channel and content, say), you get [Parallel Inheritance Hierarchies](../parallel-inheritance-hierarchies/) or a combinatorial explosion of subclasses.
- **Substitutability erodes.** Deep subclasses tend to violate the [Liskov Substitution Principle](../liskov-substitution-principle/), because each level slightly changes what its parent promised.

## Example

A notification system for an online store. Each level added "just one thing" over a few years.

```typescript
interface Message { to: string; subject: string; body: string }

abstract class Notifier {
  protected sent: Message[] = [];
  async send(recipient: string, data: Record<string, string>): Promise<void> {
    if (!this.shouldSend(recipient)) return;
    const message = this.build(recipient, data);
    await this.deliver(this.decorate(message));
    this.afterSend(message);
  }
  protected shouldSend(_recipient: string): boolean { return true; }
  protected decorate(m: Message): Message { return m; }
  protected afterSend(m: Message): void { this.sent.push(m); }
  protected abstract build(recipient: string, data: Record<string, string>): Message;
  protected abstract deliver(m: Message): Promise<void>;
}

abstract class TemplatedNotifier extends Notifier {
  protected abstract template(): string;
  protected build(recipient: string, data: Record<string, string>): Message {
    const body = this.template().replace(/{{(\w+)}}/g, (_, k: string) => data[k] ?? "");
    return { to: recipient, subject: this.subject(data), body };
  }
  protected subject(_data: Record<string, string>): string { return "Update from Shopwise"; }
}

abstract class EmailNotifier extends TemplatedNotifier {
  protected decorate(m: Message): Message {
    return { ...super.decorate(m), body: `${m.body}\n\n-- Shopwise` };
  }
  protected async deliver(m: Message): Promise<void> {
    console.log(`SMTP to ${m.to}: ${m.subject}`);
  }
}

abstract class TransactionalEmailNotifier extends EmailNotifier {
  // Transactional mail ignores marketing opt-outs, but must still respect bounces.
  protected shouldSend(recipient: string): boolean {
    return super.shouldSend(recipient) && !recipient.endsWith("@bounced.invalid");
  }
  protected decorate(m: Message): Message {
    const base = super.decorate(m);
    return { ...base, subject: `[Order] ${base.subject}` };
  }
}

class OrderConfirmationEmail extends TransactionalEmailNotifier {
  protected template(): string { return "Hi {{name}}, order {{orderId}} is confirmed."; }
  protected subject(data: Record<string, string>): string { return `Order ${data.orderId} confirmed`; }
  protected afterSend(m: Message): void {
    super.afterSend(m);
    console.log(`audit: confirmation sent for ${m.to}`);
  }
}

await new OrderConfirmationEmail().send("ana@example.com", { name: "Ana", orderId: "A-1009" });
```

Now answer a simple question: what subject line does Ana receive? Start at `Notifier.send` (level 1), which calls `build` in `TemplatedNotifier` (level 2), which calls `subject` overridden in `OrderConfirmationEmail` (level 5). Then `send` calls `decorate`, which resolves to `TransactionalEmailNotifier` (level 4), which calls `super.decorate` in `EmailNotifier` (level 3), which calls `super.decorate` back in `Notifier` (level 1), and then level 4 prefixes the subject. The answer is "[Order] Order A-1009 confirmed", and finding it meant reading five classes in an order that none of them reveals. Now product asks for SMS order confirmations. SMS needs the templating and the transactional rules but not the email signature, and the hierarchy has no place for that combination.

## Refactored solution

Flatten the hierarchy and replace inheritance with composition: [Composition over Inheritance](../composition-over-inheritance/). Each axis of variation becomes a small collaborator with one job, and the sending sequence lives in one place you can read top to bottom. The refactorings are [Replace Subclass with Delegate](../replace-subclass-with-delegate/) and [Replace Superclass with Delegate](../replace-superclass-with-delegate/), followed by [Collapse Hierarchy](../collapse-hierarchy/) for whatever levels are left empty.

```typescript
interface Message { to: string; subject: string; body: string }

interface Template { render(data: Record<string, string>): { subject: string; body: string } }
interface Channel { readonly name: string; format(m: Message): Message; deliver(m: Message): Promise<void> }
interface SendPolicy { allows(recipient: string): boolean }

const orderConfirmation: Template = {
  render: (d) => ({
    subject: `[Order] Order ${d.orderId} confirmed`,
    body: `Hi ${d.name}, order ${d.orderId} is confirmed.`,
  }),
};

const email: Channel = {
  name: "email",
  format: (m) => ({ ...m, body: `${m.body}\n\n-- Shopwise` }),
  deliver: async (m) => console.log(`SMTP to ${m.to}: ${m.subject}`),
};

const sms: Channel = {
  name: "sms",
  format: (m) => ({ ...m, body: m.body.slice(0, 160) }),
  deliver: async (m) => console.log(`SMS to ${m.to}: ${m.body}`),
};

const transactional: SendPolicy = { allows: (r) => !r.endsWith("@bounced.invalid") };

class Notification {
  constructor(
    private readonly template: Template,
    private readonly channel: Channel,
    private readonly policy: SendPolicy,
    private readonly audit: (m: Message, channel: string) => void = () => {},
  ) {}

  // The whole sequence, readable in one screen.
  async send(recipient: string, data: Record<string, string>): Promise<boolean> {
    if (!this.policy.allows(recipient)) return false;
    const { subject, body } = this.template.render(data);
    const message = this.channel.format({ to: recipient, subject, body });
    await this.channel.deliver(message);
    this.audit(message, this.channel.name);
    return true;
  }
}

const log = (m: Message, channel: string) => console.log(`audit: ${channel} confirmation to ${m.to}`);
await new Notification(orderConfirmation, email, transactional, log).send("ana@example.com", { name: "Ana", orderId: "A-1009" });
await new Notification(orderConfirmation, sms, transactional, log).send("+15551234567", { name: "Ana", orderId: "A-1009" });
```

The subject line is now visible in one place. SMS confirmations needed no new class, only a new `Channel` value. Each collaborator can be unit-tested alone: the template with a data record, the policy with a few addresses, the channel with a fake transport. `Notification.send` is the only sequencing logic and fits on one screen.

Steps for an existing hierarchy:

1. **Draw the call graph** for the method people struggle with, noting which level each call resolves to. This diagram usually makes the case for refactoring on its own.
2. **Identify the axes of variation.** Here: content (template), transport (channel), and rules (policy). Each override in the hierarchy belongs to one axis.
3. **Extract one axis at a time into an interface**, starting with the one whose overrides are most scattered. Have the base class delegate to it.
4. **Move overrides into implementations** of the new interface, deleting them from the subclasses.
5. **Collapse empty levels** as they lose their last override.
6. **Keep inheritance where it is shallow and honest**: an interface with several implementations, or one abstract base with a single [Template Method](../template-method/) and no further subclassing, is easy to read.

## When to use

Deep or override-heavy hierarchies are sometimes a reasonable choice:

- **Framework extension points you do not control.** If a UI (user interface) toolkit requires extending `Component` from `Widget` from `Element`, accept its depth and keep your own additions to one level.
- **Genuine, stable taxonomies.** Abstract syntax tree node types in a compiler, or a shape hierarchy in a graphics library, can be deep while remaining readable, because the classes rarely override behavior in bouncing ways.
- **A single, well-documented [Layer Supertype](../layer-supertype/)** that provides common plumbing (identity, timestamps) to every entity, with no hooks that subclasses must override.
- **Short-lived code** where restructuring costs more than the remaining reading time.

## When to not use

- **When behavior varies along more than one axis.** Composition handles independent variation; inheritance forces a combinatorial set of subclasses.
- **When subclasses must call `super` in specific places.** That is a hidden protocol; replace it with explicit collaborators.
- **When base classes call hooks overridden several levels down.** That is the bouncing call graph, and it is the problem.
- **When inheritance exists only to share code.** Extract a function or a collaborator instead; reuse does not need an "is a" relationship.
- **When teams outside yours subclass your classes.** Every change to a base becomes a potential breaking change for subclasses you cannot see.

## Related patterns

- [Composition over Inheritance](../composition-over-inheritance/): the principle that prevents and cures the yo-yo problem.
- [Template Method](../template-method/): fine at one level; stacked across many levels, it produces the bouncing call graph.
- [Replace Subclass with Delegate](../replace-subclass-with-delegate/): the core refactoring for moving variation out of the hierarchy.
- [Collapse Hierarchy](../collapse-hierarchy/): removes levels that no longer earn their place.
- [Refused Bequest](../refused-bequest/): subclasses that do not want what they inherit, a frequent companion of deep hierarchies.
- [Liskov Substitution Principle](../liskov-substitution-principle/): deep override chains make substitutability hard to reason about and easy to break.
- [Parallel Inheritance Hierarchies](../parallel-inheritance-hierarchies/): what happens when a second axis of variation is forced into inheritance.
- [Layer Supertype](../layer-supertype/): the acceptable, shallow form of a shared base class.

## References and further reading

- David Taenzer, Murthy Ganti, and Sunil Podar, "Problems in Object-Oriented Software Reuse", *ECOOP '89: Proceedings of the Third European Conference on Object-Oriented Programming*, Cambridge University Press, 1989. The paper that named the problem.
- Wikipedia, "Yo-yo problem". <https://en.wikipedia.org/wiki/Yo-yo_problem>
- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. Chapter 1 argues for favoring object composition over class inheritance.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Replace Subclass with Delegate, Replace Superclass with Delegate, and Collapse Hierarchy. <https://refactoring.com/>
- Martin Fowler, "CallSuper", martinfowler.com. <https://martinfowler.com/bliki/CallSuper.html>
- Shyam R. Chidamber and Chris F. Kemerer, "A Metrics Suite for Object Oriented Design", *IEEE Transactions on Software Engineering*, 1994. Defines depth of inheritance tree (DIT) among other metrics.
- Joshua Bloch, *Effective Java*, 3rd edition, Addison-Wesley, 2018. The items on favoring composition over inheritance and designing for inheritance or prohibiting it.
- Wikipedia, "Fragile base class". <https://en.wikipedia.org/wiki/Fragile_base_class>
