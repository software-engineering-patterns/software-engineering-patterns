---
title: Inner-Platform Effect
slug: inner-platform-effect
category: anti-patterns
kind: anti-pattern
summary: A system is made so configurable that it turns into a slower, weaker copy of the platform it was built on.
aliases:
  - Inner Platform
tags:
  - over-engineering
  - configurability
  - abstraction
  - maintainability
related:
  - second-system-effect
  - reinventing-the-wheel
  - rules-engine
  - entity-attribute-value-model
  - hard-coding
  - speculative-generality
  - interpreter
  - externalized-configuration
---

# Inner-Platform Effect

## Summary

The inner-platform effect happens when a team makes an application so customizable, so generic, so "anyone can change it without a deploy", that the application grows its own type system, its own query language, its own control flow, and eventually its own debugger-free programming language. The result is a replica of the platform it runs on (the database, the language, the operating system), except slower, less safe, with no tooling, and understood only by the people who built it. You end up writing programs again, just in a worse language.

## Also known as

Inner Platform. The name comes from Alex Papadimoulis, who described it on The Daily WTF in April 2006 as the result of "designing a system to be so customizable that it ends becoming a poor replica of the platform it was designed with." The idea is older than the name: [Greenspun's tenth rule](https://en.wikipedia.org/wiki/Greenspun%27s_tenth_rule) jokes that any sufficiently complicated C or Fortran program contains an ad hoc, informally specified, bug-ridden, slow implementation of half of Common Lisp. Related observations include "soft coding" and the "configuration that became a language" problem.

## Symptoms

- **A table called `Tables` or `Fields`.** The database schema describes a schema: `entity`, `attribute`, `value` columns, or a `custom_fields` table that every feature reads through. This is the [Entity-Attribute-Value Model](../entity-attribute-value-model/) used where real tables would do.
- **Configuration with control flow.** JSON or YAML (YAML Ain't Markup Language) files that contain `if`, `and`, `or`, loops, variable assignment, or references to other config entries. Once config has conditionals, it is code without a compiler.
- **A home-grown expression evaluator.** Somewhere there is a function that walks a tree of `{ op: "gt", left: ..., right: ... }` nodes. It grew string functions last quarter and date arithmetic this quarter.
- **"Business users can change it" that nobody outside engineering ever does.** Papadimoulis's key observation: the customization becomes so complicated that only a programmer can modify it. The promised self-service never arrives.
- **Features the platform already had, rebuilt.** Custom permission systems on top of the database's grants, custom transaction logs on top of the database's transactions, custom type checking on top of the language's types.
- **Bugs that tooling would have caught.** Typos in rule field names fail at runtime in production, because no compiler, linter, or test runner understands the inner language.
- **Debugging by print statement in the database.** You cannot set a breakpoint inside a rule, so developers add logging rows to a table.

## Causes

- **A real wish to avoid deploys.** Releases were slow and painful, so the team moved logic to where it could change without a release. The underlying problem (slow delivery) stays unsolved while the workaround grows.
- **Anticipated variation that never arrived.** Designers imagine every possible future rule and build a generic engine to express them all. This is [Speculative Generality](../speculative-generality/) at architectural scale.
- **Distrust of developers or of change processes.** "We will let the business configure it" is sometimes a way around a slow approval process for code.
- **The appeal of the meta-problem.** Building a generic engine is more interesting than building the fifth discount rule. Fred Brooks's [Second-System Effect](../second-system-effect/) describes a related urge to include every idea at once.
- **Ignorance of the platform.** A team that does not know the database supports JSON columns, check constraints, or views will build those things again in the application.
- **Incremental drift.** It starts as a flag, becomes a list of flags, becomes a condition, then a condition with `and`, then nested conditions, then variables. No single step looks like building a language.

## Consequences

- **You lose the platform's tools.** Compilers, type checkers, IDE (integrated development environment) navigation, refactoring tools, debuggers, profilers, test frameworks, code review diffs, and version history all work on code. None of them work on rows in a `rules` table.
- **Performance suffers.** Every operation passes through an interpreter that itself runs on the platform. An EAV (entity-attribute-value) query that would be one indexed lookup becomes a dozen self-joins the query planner cannot optimize.
- **Integrity is gone.** Foreign keys, check constraints, and types that the database or compiler would enforce must be reimplemented by hand, and usually are not.
- **Only experts can change it.** The inner language has no documentation, no Stack Overflow, and no error messages worth reading. Knowledge concentrates in one or two people, which feeds a [Hero Developer](../hero-developer/) dynamic.
- **Change is riskier, not safer.** A configuration change that bypasses code review and tests can take down production as easily as a bad deploy, with less visibility.
- **The inner platform keeps growing.** Each missing feature (loops, functions, error handling) is added on demand. Given enough time, it converges on a general-purpose language, designed by accident.

## Example

An online store wants marketing to create promotions without engineering. The team builds a "promotion rules engine" in which rules are stored as JSON documents with a small expression language.

```typescript
type Expr =
  | { op: "literal"; value: number | string | boolean }
  | { op: "field"; path: string }
  | { op: "var"; name: string }
  | { op: "gt" | "lt" | "eq"; left: Expr; right: Expr }
  | { op: "and" | "or"; args: Expr[] }
  | { op: "mul" | "add" | "sub"; left: Expr; right: Expr }
  | { op: "if"; cond: Expr; then: Expr; else: Expr }
  | { op: "let"; name: string; value: Expr; body: Expr }
  | { op: "sum"; listPath: string; itemExpr: Expr };

interface PromotionRow { id: string; name: string; active: boolean; discountExpr: Expr }

type Scope = Record<string, unknown>;

function lookup(obj: unknown, path: string): unknown {
  return path.split(".").reduce<unknown>(
    (acc, key) => (acc as Record<string, unknown> | undefined)?.[key],
    obj,
  );
}

// The interpreter grows a new case every sprint.
function evaluate(expr: Expr, ctx: unknown, scope: Scope = {}): unknown {
  switch (expr.op) {
    case "literal": return expr.value;
    case "field": return lookup(ctx, expr.path);
    case "var": return scope[expr.name];
    case "gt": return Number(evaluate(expr.left, ctx, scope)) > Number(evaluate(expr.right, ctx, scope));
    case "lt": return Number(evaluate(expr.left, ctx, scope)) < Number(evaluate(expr.right, ctx, scope));
    case "eq": return evaluate(expr.left, ctx, scope) === evaluate(expr.right, ctx, scope);
    case "and": return expr.args.every((a) => Boolean(evaluate(a, ctx, scope)));
    case "or": return expr.args.some((a) => Boolean(evaluate(a, ctx, scope)));
    case "mul": return Number(evaluate(expr.left, ctx, scope)) * Number(evaluate(expr.right, ctx, scope));
    case "add": return Number(evaluate(expr.left, ctx, scope)) + Number(evaluate(expr.right, ctx, scope));
    case "sub": return Number(evaluate(expr.left, ctx, scope)) - Number(evaluate(expr.right, ctx, scope));
    case "if": return evaluate(expr.cond, ctx, scope) ? evaluate(expr.then, ctx, scope) : evaluate(expr.else, ctx, scope);
    case "let": return evaluate(expr.body, ctx, { ...scope, [expr.name]: evaluate(expr.value, ctx, scope) });
    case "sum": {
      const items = (lookup(ctx, expr.listPath) as unknown[] | undefined) ?? [];
      return items.reduce<number>((total, item) => total + Number(evaluate(expr.itemExpr, item, scope)), 0);
    }
  }
}

// "Gold customers get 10% off carts over $100", as stored in the database.
const goldTenPercent: PromotionRow = {
  id: "promo-17",
  name: "Gold 10%",
  active: true,
  discountExpr: {
    op: "let",
    name: "subtotal",
    value: { op: "sum", listPath: "items", itemExpr: { op: "mul", left: { op: "field", path: "qty" }, right: { op: "field", path: "priceCents" } } },
    body: {
      op: "if",
      cond: { op: "and", args: [
        { op: "eq", left: { op: "field", path: "customer.tier" }, right: { op: "literal", value: "gold" } },
        { op: "gt", left: { op: "var", name: "subtotal" }, right: { op: "literal", value: 10_000 } },
      ] },
      then: { op: "mul", left: { op: "var", name: "subtotal" }, right: { op: "literal", value: 0.1 } },
      else: { op: "literal", value: 0 },
    },
  },
};

const cart = { customer: { tier: "gold" }, items: [{ sku: "KETTLE", qty: 1, priceCents: 12_000 }] };
console.log(evaluate(goldTenPercent.discountExpr, cart)); // 1200
```

The TypeScript itself is fine. The problem is what it has become: a small Lisp with `let`, `if`, and `sum`, stored as JSON. Nobody in marketing has ever written one of these by hand; engineers write them, paste them into an admin screen, and hope. A typo in `"customer.tier"` silently yields `undefined`, so the rule never fires and nobody notices until a customer complains. There are no unit tests for rules, no diff in code review, and no way to find every rule that reads `customer.tier` before renaming it. Next quarter's request ("only on weekdays, and not stacked with free shipping") means adding date functions and a notion of rule ordering to the interpreter. The engine already reimplements variables, conditionals, and iteration, which TypeScript had all along.

## Refactored solution

Put logic back in the host language, and make only the parameters configurable. Ask what actually varies week to week. Usually it is a small set of numbers and lists (thresholds, percentages, eligible tiers, dates), while the shapes of the rules change rarely and are worth a code review when they do.

```typescript
interface CartItem { sku: string; qty: number; priceCents: number }
interface Cart { customerTier: "standard" | "silver" | "gold"; items: CartItem[] }

const subtotalOf = (cart: Cart): number =>
  cart.items.reduce((sum, i) => sum + i.qty * i.priceCents, 0);

// Each promotion kind is ordinary, typed, tested code.
interface Promotion {
  readonly id: string;
  discountCents(cart: Cart, now: Date): number;
}

interface TierThresholdParams {
  id: string;
  tiers: ReadonlyArray<Cart["customerTier"]>;
  minSubtotalCents: number;
  percentOff: number;
  validFrom: Date;
  validUntil: Date;
}

class TierThresholdPromotion implements Promotion {
  constructor(private readonly p: TierThresholdParams) {
    if (p.percentOff <= 0 || p.percentOff > 50) throw new RangeError(`percentOff out of range for ${p.id}`);
  }
  get id(): string { return this.p.id; }
  discountCents(cart: Cart, now: Date): number {
    if (now < this.p.validFrom || now > this.p.validUntil) return 0;
    if (!this.p.tiers.includes(cart.customerTier)) return 0;
    const subtotal = subtotalOf(cart);
    return subtotal > this.p.minSubtotalCents ? Math.round((subtotal * this.p.percentOff) / 100) : 0;
  }
}

// Marketing edits parameters through a validated form; engineers add new kinds in code.
type PromotionConfig = { kind: "tier-threshold" } & Omit<TierThresholdParams, "validFrom" | "validUntil"> & {
  validFrom: string;
  validUntil: string;
};

function buildPromotion(cfg: PromotionConfig): Promotion {
  switch (cfg.kind) {
    case "tier-threshold":
      return new TierThresholdPromotion({ ...cfg, validFrom: new Date(cfg.validFrom), validUntil: new Date(cfg.validUntil) });
  }
}

const promo = buildPromotion({
  kind: "tier-threshold", id: "promo-17", tiers: ["gold"],
  minSubtotalCents: 10_000, percentOff: 10,
  validFrom: "2026-11-01T00:00:00Z", validUntil: "2026-12-31T23:59:59Z",
});
const cart: Cart = { customerTier: "gold", items: [{ sku: "KETTLE", qty: 1, priceCents: 12_000 }] };
console.log(promo.discountCents(cart, new Date("2026-12-01T12:00:00Z"))); // 1200
```

The promotion kinds are a [Strategy](../strategy/) family: each one is a class the compiler checks, the IDE can navigate, and a unit test can cover. The configurable surface is a typed record with validation at the boundary, which marketing can genuinely edit, because it asks for "tiers", "minimum", and "percent" rather than an expression tree. When marketing asks for a new kind of promotion, an engineer adds a class in an afternoon and it ships through the normal pipeline. If deploys are too slow for that to feel acceptable, fix the [Deployment Pipeline](../deployment-pipeline/) rather than routing around it.

How to get there from an existing inner platform:

1. **Inventory what the rules actually do.** Query the rules table and group by shape. You will usually find a handful of distinct patterns with different parameters.
2. **Write each pattern as a class or function**, with characterization tests that run every existing rule through both the interpreter and the new code and compare results.
3. **Migrate the rows to parameter records**, one shape at a time, and delete interpreter features as their last user disappears.
4. **Keep an escape hatch only if it is used.** If one or two rules are truly one-offs, write them as code too.
5. **Move remaining real configuration** (feature switches, thresholds) to [Externalized Configuration](../externalized-configuration/) or a [Feature Toggle](../feature-toggle/) system, which are designed for values, not logic.

## When to use

There are cases where building a platform inside your platform is the product, or the cost is justified:

- **You are building a platform.** Spreadsheet formulas, workflow builders, low-code tools, and game modding systems are inner platforms on purpose; their users are the customers, and the team invests in an editor, documentation, error messages, and a test story.
- **Untrusted or third-party code must be sandboxed.** A restricted language that can only touch what you expose (as the Java platform was designed to do for portability and isolation) is safer than running arbitrary host code.
- **A real domain expert audience exists and has been observed using it.** Actuaries or tax specialists who maintain hundreds of rules can justify a [Rules Engine](../rules-engine/) or a [Domain-Specific Language](https://en.wikipedia.org/wiki/Domain-specific_language), especially a mature off-the-shelf one with tooling.
- **Portability across very different hosts.** An abstraction layer over awkward or non-portable lower-level services can be worth a thin inner platform, as long as it stays thin.

## When to not use

- **When engineers are the only people who edit the "configuration".** Then it is code in a worse language. Write it in the real one.
- **When the motivation is avoiding slow deploys.** Fix the release process; a faster pipeline helps every change, while a rules engine helps only the changes it can express.
- **When the database already provides the feature.** Use real tables, columns, constraints, and JSON columns before inventing an EAV schema.
- **When the variation is a handful of parameters.** A typed configuration record is enough. The opposite failure, [Hard Coding](../hard-coding/) every threshold, is also bad, but the cure is parameters, not a language.
- **When you cannot afford tooling for the inner language.** Without an editor, validation, tests, and versioning, the inner platform will cost more than the code it replaced.

## Related patterns

- [Second-System Effect](../second-system-effect/): the urge to build the general, everything-included version; inner platforms often arrive as part of a second system.
- [Reinventing the Wheel](../reinventing-the-wheel/): rebuilding an existing library or tool. The inner-platform effect is the special case where the wheel you reinvent is the platform you are standing on.
- [Rules Engine](../rules-engine/): the legitimate, deliberate version of an inner rules language. The difference is intent, audience, and investment in tooling.
- [Entity-Attribute-Value Model](../entity-attribute-value-model/): the database-flavored inner platform, with a schema stored as data.
- [Hard Coding](../hard-coding/): the opposite extreme; the healthy middle is code for logic and configuration for values.
- [Speculative Generality](../speculative-generality/): the code smell of building flexibility nobody asked for, which inner platforms embody at system scale.
- [Interpreter](../interpreter/): the design pattern that the inner platform usually reinvents, often unknowingly.
- [Externalized Configuration](../externalized-configuration/): where values that really vary by environment or over time belong.

## References and further reading

- Alex Papadimoulis, "The Inner-Platform Effect", The Daily WTF, April 21, 2006. The article that named the anti-pattern. <https://thedailywtf.com/articles/The_Inner-Platform_Effect>
- Wikipedia, "Inner-platform effect". <https://en.wikipedia.org/wiki/Inner-platform_effect>
- Wikipedia, "Entity–attribute–value model". <https://en.wikipedia.org/wiki/Entity%E2%80%93attribute%E2%80%93value_model>
- Wikipedia, "Greenspun's tenth rule". <https://en.wikipedia.org/wiki/Greenspun%27s_tenth_rule>
- Frederick P. Brooks Jr., *The Mythical Man-Month: Essays on Software Engineering*, Anniversary edition, Addison-Wesley, 1995. The essay "The Second-System Effect" on the pull toward over-general designs.
- William J. Brown, Raphael C. Malveau, Hays W. "Skip" McCormick III, and Thomas J. Mowbray, *AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*, Wiley, 1998.
- Martin Fowler, *Domain-Specific Languages*, Addison-Wesley, 2010. When an embedded or external language is worth building, and how to keep it small.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2nd edition, Addison-Wesley, 2018. Covers Speculative Generality and the refactorings that remove unused flexibility. <https://refactoring.com/>
- Bill Karwin, *SQL Antipatterns: Avoiding the Pitfalls of Database Programming*, Pragmatic Bookshelf, 2010. Its chapter on Entity-Attribute-Value describes the database form of this problem.
