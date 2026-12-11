---
title: Replace Superclass with Delegate
slug: replace-superclass-with-delegate
category: refactorings
kind: refactoring
summary: When a class inherits from a superclass whose interface does not fit it, stop inheriting and hold an instance of the former superclass instead, forwarding only the operations that make sense.
aliases:
  - Replace Inheritance with Delegation
tags:
  - refactoring
  - inheritance
  - composition
  - delegation
  - encapsulation
related:
  - replace-subclass-with-delegate
  - composition-over-inheritance
  - liskov-substitution-principle
  - refused-bequest
  - delegation
  - extract-superclass
  - middle-man
  - remove-middle-man
---

# Replace Superclass with Delegate

## Summary

Replace Superclass with Delegate removes an `extends` relationship that should never have been inheritance. The former subclass gets a private field holding an instance of the former superclass and forwards to it only the operations that make sense for the subclass; everything else stops being part of its interface. In the first edition of Martin Fowler's *Refactoring* this was Replace Inheritance with Delegation. The second edition renamed it and paired it with [Replace Subclass with Delegate](../replace-subclass-with-delegate/).

## Motivation

Inheritance is a promise. When `AuditLog extends Array<AuditEntry>` the code says "an audit log is an array, and you can do anything to it that you can do to an array". That includes `splice`, `pop`, `sort`, `reverse`, `fill`, and setting `length = 0`. For an append-only audit log, every one of those is a way to destroy evidence. The subclass inherited a large, mutable interface to reuse a handful of methods, and in doing so gave up control over its own invariants.

This is the classic way inheritance goes wrong: reuse of implementation dressed up as a type relationship. Fowler's own illustration is a stack built by subclassing a list, which exposes list operations that break the stack's rules. The Java standard library has the textbook case: `java.util.Stack` extends `Vector`, so a stack lets you insert at an arbitrary index. Joshua Bloch cites it, along with `Properties` extending `Hashtable`, in *Effective Java* as an example of inheritance that should have been composition.

The diagnostic question is the [Liskov substitution principle](../liskov-substitution-principle/): can every use of the superclass accept an instance of the subclass and still be correct? If substituting an `AuditLog` where code expects an `Array` would let that code silently break the log, the subclass is not a true subtype. The same signal shows up as the [Refused Bequest](../refused-bequest/) smell: the subclass overrides inherited methods to throw "not supported", or simply hopes nobody calls them.

There are secondary reasons too:

- **Tight coupling to someone else's class.** Subclassing a class you do not own ties your code to its internal behavior. A library upgrade that changes how one method calls another can break your overrides: the [fragile base class](https://en.wikipedia.org/wiki/Fragile_base_class) problem.
- **The inheritance slot is better used elsewhere.** TypeScript has single inheritance. A class that spends its only `extends` on borrowing utility code cannot use it for a meaningful domain hierarchy.
- **The superclass is the wrong size.** You want five operations; the parent has fifty. Delegation lets you publish exactly the five.

Fowler is also clear about when *not* to do this. If the subclass really is a subtype, and every inherited method makes sense, inheritance is the simpler and better choice. He recommends starting with inheritance where it fits and reaching for this refactoring when it starts to hurt.

**How this differs from Replace Subclass with Delegate.** In [Replace Subclass with Delegate](../replace-subclass-with-delegate/) the relationship is sound but too rigid, so the subclass's *variant behavior* moves into a delegate owned by the parent. Here the relationship itself is wrong, so the *parent* becomes a delegate owned by the child.

## Mechanics

These steps follow Fowler's second edition. Test after each step.

1. **Create a field in the subclass that refers to a new instance of the superclass.** Initialize it in the constructor. For now the class both extends the superclass and holds one.
2. **For each element of the superclass that clients actually use, write a forwarding function in the subclass** that calls the same thing on the delegate field. Forward logically related groups together and test after each group. Superclass methods that the subclass itself calls through `this` or `super` need forwarding too.
3. **Decide what not to forward.** Anything that would let callers break the subclass's invariants is left out. This is the point of the refactoring, not a side effect.
4. **Remove the inheritance link.** Drop `extends` (and any `super(...)` call). The compiler now lists every remaining use of an inherited member you did not forward; fix each one by forwarding it or by changing the caller.
5. **Test.**

When the forwarding methods pile up, use the fact that a [Middle Man](../middle-man/) is now visible. Some callers may be better served by a narrower domain method than by a forwarded generic one, and occasionally the right answer is a getter that hands out a read-only view.

## Example

A compliance team asked for an append-only log of privileged actions. The first implementation took a shortcut.

```typescript
interface AuditEntry {
  at: Date;
  actorId: string;
  action: "refund.issued" | "user.role_changed" | "export.downloaded";
  targetId: string;
}

export class AuditLog extends Array<AuditEntry> {
  record(actorId: string, action: AuditEntry["action"], targetId: string): void {
    this.push({ at: new Date(), actorId, action, targetId });
  }

  byActor(actorId: string): AuditEntry[] {
    return this.filter((e) => e.actorId === actorId);
  }
}

const log = new AuditLog();
log.record("u-17", "refund.issued", "ORD-501");
log.record("u-42", "export.downloaded", "report-q2");

// All of these compile and "work":
log.splice(0, 1);          // erases the refund record
log.length = 0;            // erases everything
log[0] = { ...log[0]!, actorId: "u-99" }; // rewrites history
```

There is also a quieter bug. Array methods like `filter` and `map` use `Symbol.species` to construct their results, so `this.filter(...)` in `byActor` actually returns an `AuditLog`, constructed through the subclass, not a plain array. That surprises most readers and has broken more than one serializer. The inheritance link is doing much more than the author intended.

**Steps 1 to 3: hold an array, forward what makes sense.** Clients only ever record, iterate, count, and filter by actor. Those are the operations to publish. Mutation by index or length is not.

**Step 4: remove `extends`.**

```typescript
export class AuditLog implements Iterable<Readonly<AuditEntry>> {
  readonly #entries: AuditEntry[] = [];

  record(actorId: string, action: AuditEntry["action"], targetId: string, at: Date = new Date()): void {
    const last = this.#entries.at(-1);
    if (last && at < last.at) throw new Error("Audit entries must be recorded in time order");
    this.#entries.push(Object.freeze({ at, actorId, action, targetId }));
  }

  get size(): number {
    return this.#entries.length;
  }

  byActor(actorId: string): readonly Readonly<AuditEntry>[] {
    return this.#entries.filter((e) => e.actorId === actorId);
  }

  [Symbol.iterator](): Iterator<Readonly<AuditEntry>> {
    return this.#entries[Symbol.iterator]();
  }
}

const log = new AuditLog();
log.record("u-17", "refund.issued", "ORD-501");
log.record("u-42", "export.downloaded", "report-q2");

for (const entry of log) {
  console.log(entry.at.toISOString(), entry.actorId, entry.action, entry.targetId);
}
console.log(log.size, log.byActor("u-17").length); // 2 1

// log.splice(0, 1);  // error: Property 'splice' does not exist on type 'AuditLog'
// log.length = 0;    // error: Property 'length' does not exist on type 'AuditLog'
```

The delegate field uses a JavaScript private field (`#entries`), so it is private at runtime and not only at compile time. Iteration is forwarded through `Symbol.iterator`, which means `for...of`, spread, and `Array.from(log)` still work for clients that need them; they get a copy, not the log. The `size` getter replaces `length` with a read-only name. And now that the class owns its interface, adding the time-ordering invariant in `record` is one line, where before any caller could have bypassed it with `push`.

Some callers will complain that they used `log.slice(-50)` to show recent activity. That is a good conversation to have: add a `recent(count)` method that says what they mean, instead of forwarding `slice` and reopening the generic interface.

## When to use

- **When the subclass would break if callers used some inherited methods.** Append-only logs, bounded queues, stacks, sorted collections, and money values extending number-like classes are typical.
- **When the subclass overrides inherited methods to throw "not supported".** That is a [Refused Bequest](../refused-bequest/), and delegation removes the need for the overrides.
- **When the subclass extends a class it does not control.** Framework collections, third-party clients, and built-ins change between versions. Holding one is safer than being one.
- **When only a small part of the superclass's interface is relevant.** Publishing five methods instead of fifty makes the class easier to understand and change.
- **When you need the inheritance slot for a real domain relationship.** Freeing it lets a later [Extract Superclass](../extract-superclass/) express something meaningful.

## When to not use

- **When the subclass really is a substitutable subtype.** If every inherited operation makes sense and keeps the subclass's rules, inheritance is simpler and you would be writing forwarding code for nothing.
- **When the superclass's interface is large and clients use most of it.** Forwarding forty methods produces a [Middle Man](../middle-man/), and every new superclass method needs another forwarder. Reconsider the design rather than mechanically wrapping it.
- **When frameworks require the inheritance.** Some frameworks discover behavior through the prototype chain, or need `instanceof` checks against their base class. Delegation may break that contract.
- **When the problem is rigidity, not wrong subtyping.** If the subclass is a valid kind of its parent but you need to change it at runtime or combine variants, use [Replace Subclass with Delegate](../replace-subclass-with-delegate/) instead.

## Inverse refactoring

The first edition of *Refactoring* had Replace Delegation with Inheritance, for a class that forwards to its delegate so completely that it might as well extend it. The second edition dropped it, although the move is still valid when the delegate's whole interface is wanted and the "is a" relationship is true. More often, if the forwarding becomes heavy, [Remove Middle Man](../remove-middle-man/) lets clients talk to the delegate directly.

## Related patterns

- [Replace Subclass with Delegate](../replace-subclass-with-delegate/): the mirror move, for sound but rigid subclass relationships.
- [Composition over Inheritance](../composition-over-inheritance/): the principle this refactoring applies.
- [Liskov Substitution Principle](../liskov-substitution-principle/): the test that tells you a superclass relationship is wrong.
- [Refused Bequest](../refused-bequest/): the smell of a subclass that does not want what it inherits.
- [Delegation](../delegation/): the mechanism, holding an object and forwarding to it.
- [Middle Man](../middle-man/) and [Remove Middle Man](../remove-middle-man/): the risk of too much forwarding, and its fix.
- [Extract Superclass](../extract-superclass/): what you might do with the freed inheritance slot.

## References and further reading

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Chapter 12, "Dealing with Inheritance", covers Replace Superclass with Delegate. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, "Replace Superclass with Delegate", Refactoring catalog, refactoring.com. <https://refactoring.com/catalog/replaceSuperclassWithDelegate.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1st edition (with Kent Beck, John Brant, William Opdyke, and Don Roberts), Addison-Wesley, 1999. The original Replace Inheritance with Delegation and its inverse.
- Joshua Bloch, *Effective Java*, 3rd edition, Addison-Wesley, 2018. The item "Favor composition over inheritance", including the `Stack` and `Properties` examples from the Java platform.
- Barbara H. Liskov and Jeannette M. Wing, "A Behavioral Notion of Subtyping", *ACM Transactions on Programming Languages and Systems*, 16(6), 1994. <https://doi.org/10.1145/197320.197383>
- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. The case for object composition over class inheritance.
- MDN Web Docs, "Symbol.species". <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Symbol/species>
- MDN Web Docs, "Private properties". <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Classes/Private_properties>
- Wikipedia, "Composition over inheritance". <https://en.wikipedia.org/wiki/Composition_over_inheritance>
