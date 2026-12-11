---
title: Interpreter
slug: interpreter
category: object-oriented-design
kind: pattern
summary: Represent the grammar of a small language as a class hierarchy and evaluate sentences in that language by walking a tree of those objects.
aliases: []
tags:
  - gof
  - behavioral
  - domain-specific-language
  - abstract-syntax-tree
related:
  - composite
  - visitor
  - specification
  - rules-engine
  - parser-combinator
  - algebraic-data-type
  - flyweight
  - query-object
---

# Interpreter

## Summary

Interpreter gives each rule of a small language its own class, so a sentence in that language becomes a tree of objects: an [abstract syntax tree](https://en.wikipedia.org/wiki/Abstract_syntax_tree). Each node knows how to evaluate itself against a context, and evaluating the root evaluates the whole sentence. It suits simple, stable languages such as eligibility rules, search filters, and pricing formulas, where you want non-programmers or configuration to express logic that your code then runs.

## Intent

Given a language, define a representation for its grammar along with an interpreter that uses the representation to interpret sentences in the language. That is the [Design Patterns](https://en.wikipedia.org/wiki/Design_Patterns) book's definition. In everyday terms: when a problem keeps coming back as "combinations of the same few conditions", write a tiny language for those combinations and let a tree of objects evaluate it.

## Problem

Consider the promotions engine of an online store. Marketing launches several campaigns a week, each with its own eligibility rule:

- Free shipping when the subtotal is at least $50 and the destination is not Alaska or Hawaii.
- 15% off for gold-tier customers, or for anyone on their first order.
- A gift with purchase when the cart contains a specific SKU and the order is placed through the mobile app.

The first few rules were written as TypeScript functions. Each new campaign meant a ticket to engineering, a code review, and a deploy. Marketing asked for a form where they could pick conditions, and engineering responded with a growing set of boolean flags on the campaign table: `requiresGoldTier`, `minSubtotalCents`, `excludeRegions`, `firstOrderOnly`. Every new combination ("gold tier *or* first order") needed another flag or a special case in code, because flat flags only express "and". Within a year the eligibility check was a 200-line function reading twenty nullable columns, and nobody could say what a campaign actually required without running it.

What marketing needs is a way to write a condition like this, store it with the campaign, and have the system evaluate it:

```text
cart.subtotalCents >= 5000 and (customer.tier == "gold" or customer.firstOrder == true)
  and not shipping.region == "AK-HI"
```

That is a sentence in a small [domain-specific language](https://en.wikipedia.org/wiki/Domain-specific_language). The Interpreter pattern is the most direct way to run it.

## Context and forces

- **The same building blocks recombine endlessly.** Comparisons joined by "and", "or", and "not" cover most rules, but the combinations are unbounded.
- **Rules change faster than code.** They should live in data and change without a deploy.
- **Rules must be explainable.** Support and marketing need to read a rule back and see why an order did or did not qualify.
- **The grammar is small and stable.** A handful of node types, unlikely to grow much.
- **Performance is not the first concern.** Rules run once per checkout, not millions of times per second.
- **Languages tend to grow.** Every small language is one feature request away from variables, functions, and loops. That way lies building a programming language by accident.

## Solution

Write down the grammar, then create one class per grammar rule. Terminal rules (the leaves, such as a literal value or a single comparison) become terminal expression classes. Rules built from other rules (such as "and", "or", "not") become nonterminal expression classes that hold their children. All of them implement one interface with an `interpret(context)` method. A nonterminal evaluates its children and combines the results; a terminal looks at the context directly.

The participants are:

- **Abstract expression**: the common interface, such as `RuleExpression` with `interpret(facts)`.
- **Terminal expression**: a leaf of the tree, such as `Comparison`.
- **Nonterminal expression**: one per composite grammar rule, such as `And`, `Or`, and `Not`.
- **Context**: the information the interpreter needs at evaluation time, such as the facts about the current cart and customer.
- **Client**: builds the tree (directly or with a parser) and calls `interpret` on its root.

Notice that the tree of expressions is a [Composite](../composite/). Interpreter is Composite applied to a grammar, with evaluation as the operation. Also notice what the pattern leaves out: the GoF book says plainly that it does not address parsing. Turning text into a tree is a separate job, done by a hand-written [recursive descent parser](https://en.wikipedia.org/wiki/Recursive_descent_parser), a parser generator, or [Parser Combinators](../parser-combinator/). You can also skip text entirely and build trees from a UI or from JSON.

## Structure

```mermaid
classDiagram
    class Client
    class Facts {
        <<context>>
    }
    class RuleExpression {
        <<interface>>
        +interpret(facts) boolean
        +toString() string
    }
    class Comparison {
        +field: string
        +op: Operator
        +value: Value
    }
    class And {
        +left: RuleExpression
        +right: RuleExpression
    }
    class Or {
        +left: RuleExpression
        +right: RuleExpression
    }
    class Not {
        +operand: RuleExpression
    }
    Client --> RuleExpression : builds and evaluates
    Client ..> Facts : supplies
    RuleExpression <|.. Comparison
    RuleExpression <|.. And
    RuleExpression <|.. Or
    RuleExpression <|.. Not
    And o--> RuleExpression
    Or o--> RuleExpression
    Not o--> RuleExpression
```

The client builds a tree whose inner nodes are `And`, `Or`, and `Not` and whose leaves are `Comparison` nodes, then calls `interpret` on the root with a set of facts. Each inner node evaluates its children and combines their answers; each leaf reads one fact and compares it with a literal. The tree's shape mirrors the grammar.

## Example

The grammar, informally:

```text
rule       := or
or         := and ("or" and)*
and        := unary ("and" unary)*
unary      := "not" unary | "(" rule ")" | comparison
comparison := field operator literal
operator   := "==" | "!=" | ">=" | "<=" | ">" | "<"
literal    := number | "quoted string" | true | false
```

One class per rule that matters at evaluation time:

```typescript
type Value = number | string | boolean;
type Facts = Readonly<Record<string, Value>>;

const OPERATORS = ["==", "!=", ">=", "<=", ">", "<"] as const;
type Operator = (typeof OPERATORS)[number];
const isOperator = (s: string): s is Operator => (OPERATORS as readonly string[]).includes(s);

interface RuleExpression {
  interpret(facts: Facts): boolean;
  toString(): string;
}

function order(a: Value, b: Value): number {
  if (typeof a === "number" && typeof b === "number") return a - b;
  if (typeof a === "string" && typeof b === "string") return a.localeCompare(b);
  throw new TypeError(`cannot order ${typeof a} against ${typeof b}`);
}

class Comparison implements RuleExpression {
  constructor(readonly field: string, readonly op: Operator, readonly value: Value) {}

  interpret(facts: Facts): boolean {
    const actual = facts[this.field];
    if (actual === undefined) throw new Error(`unknown field: ${this.field}`);
    switch (this.op) {
      case "==": return actual === this.value;
      case "!=": return actual !== this.value;
      case ">=": return order(actual, this.value) >= 0;
      case "<=": return order(actual, this.value) <= 0;
      case ">":  return order(actual, this.value) > 0;
      case "<":  return order(actual, this.value) < 0;
    }
  }

  toString(): string {
    return `${this.field} ${this.op} ${JSON.stringify(this.value)}`;
  }
}

class And implements RuleExpression {
  constructor(readonly left: RuleExpression, readonly right: RuleExpression) {}
  interpret(facts: Facts): boolean { return this.left.interpret(facts) && this.right.interpret(facts); }
  toString(): string { return `(${this.left} and ${this.right})`; }
}

class Or implements RuleExpression {
  constructor(readonly left: RuleExpression, readonly right: RuleExpression) {}
  interpret(facts: Facts): boolean { return this.left.interpret(facts) || this.right.interpret(facts); }
  toString(): string { return `(${this.left} or ${this.right})`; }
}

class Not implements RuleExpression {
  constructor(readonly operand: RuleExpression) {}
  interpret(facts: Facts): boolean { return !this.operand.interpret(facts); }
  toString(): string { return `not ${this.operand}`; }
}
```

That is the whole pattern. You can already build and run a rule in code:

```typescript
const freeShipping = new And(
  new Comparison("cart.subtotalCents", ">=", 5_000),
  new Not(new Comparison("shipping.region", "==", "AK-HI")),
);

freeShipping.interpret({ "cart.subtotalCents": 6_400, "shipping.region": "CONTIGUOUS" }); // true
```

To store rules as text, add a parser. It is not part of the pattern, but a small recursive descent parser mirrors the grammar line for line:

```typescript
type Token =
  | { kind: "number"; value: number }
  | { kind: "string"; value: string }
  | { kind: "word"; value: string }
  | { kind: "symbol"; value: string };

function tokenize(source: string): Token[] {
  const pattern = /\s*(?:(\d+(?:\.\d+)?)|"([^"]*)"|([A-Za-z_][\w.]*)|(==|!=|>=|<=|>|<|\(|\)))/y;
  const tokens: Token[] = [];
  while (pattern.lastIndex < source.length && /\S/.test(source.slice(pattern.lastIndex))) {
    const start = pattern.lastIndex;
    const m = pattern.exec(source);
    if (!m) throw new SyntaxError(`unexpected input at ${start}: "${source.slice(start, start + 12)}"`);
    if (m[1] !== undefined) tokens.push({ kind: "number", value: Number(m[1]) });
    else if (m[2] !== undefined) tokens.push({ kind: "string", value: m[2] });
    else if (m[3] !== undefined) tokens.push({ kind: "word", value: m[3] });
    else tokens.push({ kind: "symbol", value: m[4]! });
  }
  return tokens;
}

class RuleParser {
  private pos = 0;
  private constructor(private readonly tokens: Token[]) {}

  static parse(source: string): RuleExpression {
    const parser = new RuleParser(tokenize(source));
    const rule = parser.or();
    const extra = parser.tokens[parser.pos];
    if (extra) throw new SyntaxError(`unexpected "${extra.value}"`);
    return rule;
  }

  private next(): Token {
    const token = this.tokens[this.pos++];
    if (!token) throw new SyntaxError("unexpected end of rule");
    return token;
  }

  private accept(text: string): boolean {
    const token = this.tokens[this.pos];
    if (token && (token.kind === "word" || token.kind === "symbol") && token.value === text) {
      this.pos++;
      return true;
    }
    return false;
  }

  private or(): RuleExpression {
    let left = this.and();
    while (this.accept("or")) left = new Or(left, this.and());
    return left;
  }

  private and(): RuleExpression {
    let left = this.unary();
    while (this.accept("and")) left = new And(left, this.unary());
    return left;
  }

  private unary(): RuleExpression {
    if (this.accept("not")) return new Not(this.unary());
    if (this.accept("(")) {
      const inner = this.or();
      if (!this.accept(")")) throw new SyntaxError("expected )");
      return inner;
    }
    return this.comparison();
  }

  private comparison(): RuleExpression {
    const field = this.next();
    if (field.kind !== "word") throw new SyntaxError(`expected a field name, got "${field.value}"`);
    const op = this.next();
    if (op.kind !== "symbol" || !isOperator(op.value)) throw new SyntaxError(`expected an operator after ${field.value}`);
    const literal = this.next();
    if (literal.kind === "number" || literal.kind === "string") return new Comparison(field.value, op.value, literal.value);
    if (literal.kind === "word" && (literal.value === "true" || literal.value === "false")) {
      return new Comparison(field.value, op.value, literal.value === "true");
    }
    throw new SyntaxError(`expected a literal after ${field.value} ${op.value}`);
  }
}
```

The promotions service now loads rules from the database, parses them once, and evaluates them per checkout:

```typescript
interface Campaign { id: string; name: string; rule: RuleExpression }

const campaigns: Campaign[] = [
  { id: "ship50", name: "Free shipping over $50",
    rule: RuleParser.parse('cart.subtotalCents >= 5000 and not shipping.region == "AK-HI"') },
  { id: "gold15", name: "15% off for gold or first order",
    rule: RuleParser.parse('customer.tier == "gold" or customer.firstOrder == true') },
];

const facts: Facts = {
  "cart.subtotalCents": 4_200,
  "customer.tier": "silver",
  "customer.firstOrder": true,
  "shipping.region": "CONTIGUOUS",
};

for (const c of campaigns) {
  console.log(`${c.name}: ${c.rule.interpret(facts)} because ${c.rule}`);
}
// Free shipping over $50: false because (cart.subtotalCents >= 5000 and not shipping.region == "AK-HI")
// 15% off for gold or first order: true because (customer.tier == "gold" or customer.firstOrder == true)
```

The tree prints itself back in a normalized form, which gives support staff an exact, readable statement of each rule. Rejecting malformed rules at save time, instead of at checkout, is one `RuleParser.parse` call in the admin endpoint.

## When to use

- A recurring problem can be expressed as sentences in a simple language: eligibility rules, alert conditions, access policies, search filters, feature-flag targeting, pricing formulas.
- The grammar is small (a dozen node types or fewer) and you expect it to stay that way.
- Logic must live in data so that it can change without a deploy, be authored by non-developers, or vary per tenant.
- You need to inspect, explain, or transform rules as well as run them, which a tree of objects supports and a compiled function does not.
- Efficiency is a secondary concern, or rules are evaluated rarely enough that a tree walk is fast enough.

## When to not use

- The grammar is large or growing quickly. A class per rule becomes unmanageable; use a parser generator, an existing expression language, or an embedded scripting runtime.
- Performance matters in a hot path. Tree-walking is slow compared with compiling to closures, bytecode, or native code.
- The "language" is really just a few boolean options. Flags or a [Specification](../specification/) composed in code are simpler.
- You need many different operations over the tree (evaluate, type-check, optimize, pretty-print, translate to SQL). Putting every operation on every node class scatters each operation across the hierarchy; use [Visitor](../visitor/) or an [algebraic data type](../algebraic-data-type/) with exhaustive pattern matching instead.
- A mature rules or expression engine already fits. Building your own tends to drift toward a general-purpose [Rules Engine](../rules-engine/) or an [Inner-Platform Effect](../inner-platform-effect/).

## Trade-offs

| Pros | Cons |
| --- | --- |
| Each grammar rule is one small class, easy to read and test | Large grammars produce class explosions that are hard to maintain |
| New expression types are added by writing a new class | New operations require touching every class (the expression problem) |
| Rules live in data, change without deploys, and can be authored outside engineering | Tree-walking evaluation is slow compared with compiled code |
| Trees can be printed, inspected, explained, and transformed | You now own a language: error messages, versioning, documentation, and tooling |
| Combines naturally with Composite, Visitor, and Flyweight | Users will ask for more power, and every addition makes the language harder to reason about |

The central tension is between expressive power and cost of ownership. A tiny language with three combinators is a gift: rules become data, data becomes explainable, and the evaluator fits on one screen. Every feature added after that (variables, arithmetic, functions, loops) makes the language more capable and moves you closer to maintaining a programming language with none of the tooling real ones have. Keep the grammar deliberately small, and when it stops being small, switch to a real parser and evaluator, or an established expression language.

## Implementation notes

- **Separate parsing from interpreting.** The pattern starts once you have a tree. Keep the parser in its own module so you can also build trees from JSON or from a rule-builder UI.
- **Parse once, evaluate many times.** Parse and validate rules when they are saved or loaded, and cache the tree. Rejecting bad rules at save time spares you checkout-time surprises.
- **Make the context explicit and typed where you can.** Missing fields should fail loudly, as `Comparison` does, rather than silently comparing against `undefined`. Validate referenced field names against a known schema at save time.
- **Short-circuit.** `And` and `Or` above use JavaScript's `&&` and `||`, so the right side runs only when needed. That matters when leaves are expensive.
- **Plan for more operations.** The [expression problem](https://en.wikipedia.org/wiki/Expression_problem) bites quickly: adding `fields()`, `toSql()`, or `explain()` means editing every class. If you expect several operations, model nodes as a discriminated union and write each operation as one function with an exhaustive `switch`, or use Visitor.
- **Share terminal nodes.** Identical leaves can be shared between trees using [Flyweight](../flyweight/), which the GoF book suggests for terminal symbols.
- **Compile when the tree walk gets slow.** A common next step is to turn the tree into a tree of closures once, then call the closure on each request. The structure stays the same; the per-call dispatch disappears.
- **Guard against abuse.** If untrusted users write rules, limit depth and size to prevent denial of service from deeply nested expressions.

## Known uses

- Spring Expression Language (SpEL) parses expressions into an abstract syntax tree of node objects and evaluates them against an evaluation context.
- Tree-walking interpreters, such as the jlox interpreter built in Robert Nystrom's *Crafting Interpreters*, evaluate programs as trees of expression and statement objects.
- Java's `java.util.regex.Pattern` compiles a regular expression into a graph of internal node objects that match against input.
- JsonLogic represents boolean and arithmetic rules as nested JSON objects and evaluates them recursively, a data-only form of the same idea.
- The Design Patterns book cites the Smalltalk compilers and the SPECTalk tool for interpreting file format descriptions.

## Related patterns

- [Composite](../composite/): the expression tree is a composite; Interpreter adds a grammar and an evaluation operation to it.
- [Visitor](../visitor/): moves operations out of the node classes, so you can add evaluation, printing, and checking without editing each node.
- [Specification](../specification/): composes business predicates with and, or, and not in code; Interpreter adds a language you can store and parse.
- [Rules Engine](../rules-engine/): a full system for managing and executing many rules; Interpreter is often its evaluation core.
- [Parser Combinator](../parser-combinator/): a way to build the parser that produces the tree Interpreter evaluates.
- [Algebraic Data Type](../algebraic-data-type/): the functional representation of the same tree, which makes adding operations easy and adding node types harder.
- [Flyweight](../flyweight/): shares identical terminal nodes across trees to save memory.
- [Query Object](../query-object/): a tree of criteria objects that is interpreted into SQL rather than evaluated in memory.

## References and further reading

- Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. The original catalog entry for Interpreter.
- Martin Fowler with Rebecca Parsons, *Domain-Specific Languages*, Addison-Wesley, 2010. Covers semantic models, parsing strategies, and when an internal or external DSL is worthwhile. <https://martinfowler.com/books/dsl.html>
- Robert Nystrom, *Crafting Interpreters*, Genever Benning, 2021. A complete walk-through of building a tree-walking interpreter, then a bytecode one. <https://craftinginterpreters.com/>
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004. See "Replace Implicit Language with Interpreter".
- Eric Evans and Martin Fowler, "Specifications", a paper on composing business predicates, closely related to small rule languages.
- Alfred V. Aho, Monica S. Lam, Ravi Sethi, and Jeffrey D. Ullman, *Compilers: Principles, Techniques, and Tools*, 2nd edition, Addison-Wesley, 2006. The standard text on grammars, parsing, and syntax trees.
- Eric Freeman and Elisabeth Robson, *Head First Design Patterns*, 2nd edition, O'Reilly Media, 2020. Covers Interpreter in the appendix of leftover patterns.
- Wikipedia, "Interpreter pattern". <https://en.wikipedia.org/wiki/Interpreter_pattern>
