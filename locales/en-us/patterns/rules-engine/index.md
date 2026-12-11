---
title: Rules Engine
slug: rules-engine
category: architecture
kind: pattern
summary: Keep business rules as data that a small, general engine evaluates against a set of facts, instead of hard-coding them as nested conditionals.
aliases:
  - Business Rules Engine
  - Production Rule System
tags:
  - business-rules
  - configuration
  - decision-logic
  - domain-logic
related:
  - specification
  - strategy
  - interpreter
  - chain-of-responsibility
  - policy-as-code
  - hard-coding
  - inner-platform-effect
  - domain-model
---

# Rules Engine

## Summary

A rules engine evaluates a collection of independent rules, each a condition and an action, against a set of facts, and applies the actions whose conditions hold. The rules live outside the code that calls the engine, often as data, so you can add, change, and audit them without rewriting control flow. It suits domains where the logic is many small, frequently changing decisions rather than one stable algorithm.

## Also known as

Business Rules Engine, Production Rule System. Martin Fowler's *Domain-Specific Languages* catalogs the core mechanism as "Production Rule System".

## Intent

Separate *what the business decides* from *how the program runs*, so that a large, volatile body of decision logic can be expressed as a list of declarative rules, evaluated by one generic engine, and changed, tested, and explained rule by rule.

## Problem

An online store screens every order for fraud before it ships. The first version was a single function: if the customer is new and the order is large, hold it. Then the fraud team asked for a rule about freight forwarders. Then one about customers with past chargebacks. Then a holiday exception, a per-country threshold, a temporary rule for one product line that resellers were abusing, and an override for verified business accounts.

Two years later `screenOrder` is 600 lines of nested `if` statements. Nobody can answer the question the fraud team asks most often: "Why was order 81723 held?" Every change needs a developer, a code review, and a deployment, so the fraud team waits days to react to an attack that is happening this afternoon. Worse, the conditions interact in ways nobody planned. Moving one check above another changes which orders are declined, and the only documentation of the policy is the code itself.

The underlying issue is that the logic is not really an algorithm. It is a growing pile of small, mostly independent statements of the form "when these facts hold, conclude this". Encoding that pile as imperative control flow forces you to decide an evaluation order by hand, and hides each rule inside the order you chose.

## Context and forces

- **Rules change faster than code ships.** Policy owners want to adjust thresholds and add rules on their own schedule.
- **Explainability matters.** Auditors, support staff, and customers want to know which rule produced a decision.
- **Rules interact.** One rule's conclusion is often another rule's premise, so evaluation order and chaining are real concerns.
- **Generality costs clarity.** A generic engine is harder to read than a plain function, and debugging chains of rules is genuinely difficult.
- **Non-developers may author rules,** but rules are still code in disguise: they need review, versioning, and tests.
- **Performance can matter.** Thousands of rules evaluated against large fact sets need smarter matching than a naive loop.

## Solution

Model each piece of policy as a *rule*: a set of conditions over named facts plus an action. Give an engine the rules and an initial set of facts. The engine repeatedly finds the rules whose conditions match, picks one according to a conflict-resolution strategy (usually priority, sometimes called salience), and fires it. Firing can add or change facts, which may make further rules match. This loop is called [forward chaining](https://en.wikipedia.org/wiki/Forward_chaining); it stops when no unfired rule matches. The engine records every firing, which gives you the explanation for free.

The participants are:

- **Facts** (working memory): the data the rules reason about, such as order total, customer age, and conclusions reached so far.
- **Rules**: condition and action pairs, each with an identifier, a description, and a priority.
- **Rule repository**: where rules are stored and versioned, which may be source files, a database, or a decision service.
- **Engine** (inference engine): matches rules against facts, resolves conflicts, fires actions, and guards against endless loops.
- **Trace**: the ordered record of which rules fired and what they changed.

The idea comes from the [production systems](https://en.wikipedia.org/wiki/Production_system_(computer_science)) of 1970s and 1980s artificial intelligence research. Commercial engines use the [Rete algorithm](https://en.wikipedia.org/wiki/Rete_algorithm), published by Charles Forgy, to avoid re-evaluating every condition after every change. Most business applications do not need Rete; a straightforward loop over a few hundred rules is fast enough.

Fowler's 2009 note on rules engines gives the essential warning: it is easy to set up a rules engine and hard to keep its behavior understandable once the rules start chaining. Keep each engine to a narrow domain, keep the rule language small, and test the rules as seriously as code.

## Structure

```mermaid
flowchart LR
    Caller -->|initial facts| Engine
    Repo[(Rule repository)] -->|versioned rules| Engine
    Engine --> Match{Any unfired rule matches?}
    Match -->|yes| Pick[Pick highest priority]
    Pick --> Fire[Fire action, update facts, record trace]
    Fire --> Match
    Match -->|no| Result[Final facts and trace]
    Result --> Caller
```

The caller supplies facts and receives conclusions plus a trace. The engine loads rules from a repository that policy owners can change under review. Inside the engine, the match, pick, and fire cycle repeats until the facts stop changing. Because each fired rule may enable others, the final result depends on the whole rule set rather than on any single rule, which is the source of both the pattern's power and its debugging cost.

## Example

This is a compact forward-chaining engine for fraud screening. Conditions are plain data, so the same rule definitions could be stored as JSON and edited through a review workflow. Each rule fires at most once per run, which prevents a rule from re-triggering itself.

```typescript
type Fact = string | number | boolean;
type Facts = Map<string, Fact>;

type Condition =
  | { fact: string; op: "eq" | "neq"; value: Fact }
  | { fact: string; op: "gt" | "gte" | "lt" | "lte"; value: number }
  | { fact: string; op: "in"; value: Fact[] }
  | { fact: string; op: "missing" };

export interface Rule {
  id: string;
  description: string;
  priority: number; // higher fires first
  when: Condition[]; // all conditions must hold
  then: { set: string; to: Fact };
}

export interface Firing {
  ruleId: string;
  set: string;
  to: Fact;
}

function matches(condition: Condition, facts: Facts): boolean {
  const actual = facts.get(condition.fact);
  if (condition.op === "missing") return actual === undefined;
  if (actual === undefined) return false;

  switch (condition.op) {
    case "eq":
      return actual === condition.value;
    case "neq":
      return actual !== condition.value;
    case "in":
      return condition.value.includes(actual);
    case "gt":
      return typeof actual === "number" && actual > condition.value;
    case "gte":
      return typeof actual === "number" && actual >= condition.value;
    case "lt":
      return typeof actual === "number" && actual < condition.value;
    case "lte":
      return typeof actual === "number" && actual <= condition.value;
  }
}

export class RulesEngine {
  private readonly rules: readonly Rule[];

  constructor(rules: readonly Rule[], readonly version: string) {
    const ids = new Set(rules.map((r) => r.id));
    if (ids.size !== rules.length) throw new Error("Duplicate rule ids");
    this.rules = [...rules].sort((a, b) => b.priority - a.priority);
  }

  run(initial: Record<string, Fact>): { facts: Facts; trace: Firing[]; version: string } {
    const facts: Facts = new Map(Object.entries(initial));
    const fired = new Set<string>();
    const trace: Firing[] = [];

    // Each rule fires at most once, so this loop ends after rules.length firings.
    for (;;) {
      const rule = this.rules.find(
        (r) => !fired.has(r.id) && r.when.every((c) => matches(c, facts)),
      );
      if (!rule) break;
      fired.add(rule.id);
      facts.set(rule.then.set, rule.then.to);
      trace.push({ ruleId: rule.id, set: rule.then.set, to: rule.then.to });
    }
    return { facts, trace, version: this.version };
  }
}
```

The rules themselves read like the fraud team's policy document. Two rules raise a risk tier, one rule turns an elevated tier into a manual review, and a default approves anything no other rule decided. Note how `"missing"` conditions keep a lower-priority rule from overriding a decision a higher-priority rule already made.

```typescript
const fraudRules: Rule[] = [
  {
    id: "decline-repeat-chargebacks",
    description: "Two or more chargebacks in the past year: decline",
    priority: 100,
    when: [{ fact: "chargebacksLastYear", op: "gte", value: 2 }],
    then: { set: "decision", to: "decline" },
  },
  {
    id: "new-customer-large-order",
    description: "Account younger than 30 days ordering over $500",
    priority: 50,
    when: [
      { fact: "accountAgeDays", op: "lt", value: 30 },
      { fact: "orderTotalCents", op: "gt", value: 50_000 },
    ],
    then: { set: "riskTier", to: "elevated" },
  },
  {
    id: "freight-forwarder",
    description: "Shipping address belongs to a known freight forwarder",
    priority: 50,
    when: [{ fact: "shipsToFreightForwarder", op: "eq", value: true }],
    then: { set: "riskTier", to: "elevated" },
  },
  {
    id: "elevated-risk-review",
    description: "Elevated risk without a decision goes to manual review",
    priority: 10,
    when: [
      { fact: "riskTier", op: "eq", value: "elevated" },
      { fact: "accountType", op: "neq", value: "verified-business" },
      { fact: "decision", op: "missing" },
    ],
    then: { set: "decision", to: "manual-review" },
  },
  {
    id: "default-approve",
    description: "Approve anything no other rule decided",
    priority: 0,
    when: [{ fact: "decision", op: "missing" }],
    then: { set: "decision", to: "approve" },
  },
];

const engine = new RulesEngine(fraudRules, "fraud-rules-2026-12-01");

const { facts, trace, version } = engine.run({
  orderId: "81723",
  orderTotalCents: 72_500,
  accountAgeDays: 6,
  accountType: "consumer",
  chargebacksLastYear: 0,
  shipsToFreightForwarder: false,
});

console.log(facts.get("decision")); // "manual-review"
console.log(version, trace.map((f) => f.ruleId));
// fraud-rules-2026-12-01 [ "new-customer-large-order", "elevated-risk-review" ]
```

The trace answers "why was order 81723 held?" directly, and storing the rule-set version with each decision lets you answer it again next year, after the rules have changed.

## When to use

- The decision logic is a large set of small, mostly independent conditions that change often, such as pricing, eligibility, fraud screening, underwriting, or promotions.
- Policy owners need to adjust rules on their own cadence, through a reviewed workflow, without a full release of the application.
- Every decision must be explainable and auditable, with a record of which rules fired under which rule-set version.
- The same rules must run in several places (a web checkout, a batch job, a back-office tool), so centralizing them avoids drift.
- Conclusions build on one another, and you would otherwise hand-code a fragile evaluation order.

## When to not use

- The logic is a stable algorithm with a handful of branches. A well-named function or a [Strategy](../strategy/) is clearer and easier to debug.
- You need to combine a few reusable predicates in code. The [Specification](../specification/) pattern gives you composable, type-checked conditions without an engine.
- The main motivation is "business users will write the rules themselves" and nobody plans to review, version, or test them. That produces untested code in a worse language.
- The rule language is growing loops, variables, and function calls. You are building a programming language inside your program, the [Inner-Platform Effect](../inner-platform-effect/).
- The decisions are authorization or infrastructure policy. A dedicated [Policy as Code](../policy-as-code/) engine is a better fit than a general business rules engine.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Rules are small, readable, and individually testable | Behavior emerges from rule interactions and is hard to predict from any one rule |
| Policy can change without editing control flow | A second "language" to learn, version, review, and deploy |
| Built-in explanation through the firing trace | Debugging chains of rules needs special tooling and patience |
| One rule set can serve several applications | Generic fact maps lose the compiler's type checking |
| Conflict resolution and chaining are handled once, in the engine | Easy to drift into an unmaintainable inner platform |

The central tension is flexibility against comprehensibility. Every step that makes rules easier to change in isolation (less code, less ceremony, no deployment) makes the system's overall behavior harder to see. The way through is to treat the rule set as a first-class artifact: keep it in version control or a store with history, require review for changes, run a regression suite of real cases against every new version, and keep the engine's scope narrow enough that someone can still hold all the rules in their head.

## Implementation notes

- **Version the rule set and record the version** with every decision. Without that, the trace cannot be reproduced after a change.
- **Test with golden cases.** Keep a library of real, anonymized inputs with expected decisions, and run it against every proposed rule change. Surprising differences are the point of the exercise.
- **Validate rules on load.** Check that every fact name is known, operators match fact types, and identifiers are unique. Untyped JSON rules are a common source of silent failure.
- **Guard against loops.** Firing each rule at most once (refraction) is the simplest guard. If rules may fire repeatedly, cap the number of cycles and fail loudly.
- **Prefer decision tables** for flat, non-chaining logic. A [decision table](https://en.wikipedia.org/wiki/Decision_table), as standardized by the Decision Model and Notation (DMN) specification, is easier for business readers than a chained rule set.
- **Keep facts immutable from outside.** The engine should own working memory during a run; callers read the result afterward.
- **Separate deciding from doing.** Let rules produce conclusions, and let application code act on them (send the email, charge the card). Rules with side effects are hard to test and impossible to replay.

## Known uses

- Drools, an open-source Java rules engine that implements a Rete-derived algorithm and supports DMN decision tables.
- Jess, the Java Expert System Shell, described in Ernest Friedman-Hill's *Jess in Action*.
- json-rules-engine, a JavaScript library that evaluates rules expressed as JSON, similar in spirit to the example above.
- Commercial decision management platforms such as IBM Operational Decision Manager and FICO Blaze Advisor, widely used for insurance underwriting and credit decisions.

## Related patterns

- [Specification](../specification/): composable predicates in code; a lighter alternative when you need reusable conditions without an engine.
- [Strategy](../strategy/): swaps whole algorithms; prefer it when there are a few distinct behaviors rather than many small rules.
- [Interpreter](../interpreter/): the pattern an engine uses internally to evaluate a rule language.
- [Chain of Responsibility](../chain-of-responsibility/): passes a request along handlers in a fixed order; a rules engine chooses order dynamically from priorities and facts.
- [Policy as Code](../policy-as-code/): rules for authorization and infrastructure, usually with a dedicated engine and language.
- [Hard-Coding](../hard-coding/): the opposite extreme, with every policy value baked into source.
- [Inner-Platform Effect](../inner-platform-effect/): what a rules engine becomes when its language grows into a general programming language.
- [Domain Model](../domain-model/): an alternative home for business logic, inside rich objects rather than external rules.

## References and further reading

- Martin Fowler, "RulesEngine", martinfowler.com, 2009. <https://martinfowler.com/bliki/RulesEngine.html>
- Martin Fowler with Rebecca Parsons, *Domain-Specific Languages*, Addison-Wesley, 2010. Includes the "Production Rule System" pattern. <https://martinfowler.com/dslCatalog/productionRule.html>
- Charles L. Forgy, "Rete: A Fast Algorithm for the Many Pattern/Many Object Pattern Match Problem", *Artificial Intelligence* 19(1), 1982. <https://doi.org/10.1016/0004-3702(82)90020-0>
- Ernest Friedman-Hill, *Jess in Action: Rule-Based Systems in Java*, Manning, 2003.
- Drools documentation. <https://docs.drools.org/>
- json-rules-engine, GitHub repository. <https://github.com/CacheControl/json-rules-engine>
- Wikipedia, "Business rules engine". <https://en.wikipedia.org/wiki/Business_rules_engine>
- Wikipedia, "Decision Model and Notation". <https://en.wikipedia.org/wiki/Decision_Model_and_Notation>
