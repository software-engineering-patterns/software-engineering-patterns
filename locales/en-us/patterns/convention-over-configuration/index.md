---
title: Convention over Configuration
slug: convention-over-configuration
category: principles
kind: principle
summary: Give every recurring decision a sensible default that the tool follows automatically, so you write configuration only where your system differs from the norm.
aliases:
  - Coding by Convention
  - CoC
tags:
  - frameworks
  - defaults
  - developer-experience
  - productivity
related:
  - principle-of-least-astonishment
  - externalized-configuration
  - metadata-mapping
  - active-record
  - golden-path
  - hard-coding
  - keep-it-simple
  - twelve-factor-app
---

# Convention over Configuration

## Summary

Convention over Configuration (CoC) says that a framework or tool should decide the routine questions for you, using names, locations, and defaults that most projects would choose anyway. You follow the convention and get the behavior for free; you write configuration only for the parts of your system that are genuinely different. The payoff is less boilerplate, faster onboarding, and codebases that look alike. The price is hidden behavior that newcomers must learn and that can surprise anyone who does not know the rules.

## Statement

> Decide the common case once, encode it as a default the tool applies automatically, and require explicit configuration only for deviations.

The principle has two halves, and both matter. The first is that the default exists and is applied without ceremony: a class named `Order` maps to a table named `orders` without anyone saying so. The second is that the default can be overridden locally, in one place, when your situation is unusual: a legacy table called `tbl_ord` gets one line of configuration, not a rewrite of the mapping layer.

## Origin

The phrase is most closely associated with David Heinemeier Hansson and [Ruby on Rails](https://en.wikipedia.org/wiki/Ruby_on_Rails), released in 2004. Rails made it a selling point: models map to pluralized tables, controllers map to URL paths, views live in directories named after their controllers, and test files sit next to a predictable structure. Hansson later wrote it down as one of the pillars of "The Rails Doctrine" (2016), where he describes the aim as cutting through the "ever growing, jungle of recurring decisions" that face developers building web applications, decisions that "just need to be made once".

The idea is older than the name. Unix tools relied on conventional file locations, Make has built-in rules for compiling `.c` files into `.o` files, and JavaBeans used naming conventions (`getX`, `setX`) so that tools could discover properties without explicit descriptors. Apache Maven, released in the same era as Rails, applied the idea to builds with its standard directory layout: put sources in `src/main/java` and tests in `src/test/java`, and the build needs no paths at all. The broader concept is often called [coding by convention](https://en.wikipedia.org/wiki/Convention_over_configuration).

Rails gained its reputation partly in contrast to Java enterprise frameworks of the early 2000s, where Enterprise JavaBeans deployment descriptors and early Spring and Hibernate setups required large XML files that restated, entity by entity, facts any reader could have guessed. Later versions of those same frameworks adopted conventions and annotations heavily, which says something about how persuasive the argument was.

## Explanation

Most software decisions are not interesting. Whether the primary key column is called `id` or `order_id`, whether tests live in `test/` or `spec/`, whether the `/orders` route is served by a file called `orders.ts`: each choice is defensible, none is important, and each one costs time when people have to make it, write it down, and keep it in sync. Multiply by hundreds of entities and dozens of developers, and configuration becomes a significant share of the code you maintain.

Convention over Configuration attacks that cost in three ways.

- **It removes decisions.** A team that accepts the convention never debates the trivia. Hansson's motto for this was blunt: you are not a beautiful and unique snowflake.
- **It removes text.** The knowledge "this entity lives in that table" exists once, in the convention, instead of once per entity. That is a form of [Don't Repeat Yourself](../dont-repeat-yourself/) applied to wiring.
- **It creates a shared map.** When every project follows the same layout, a developer who knows one project can navigate the next. Conventions also make further automation possible: because `Person` maps to `people`, an association declared as "has many people" can find the `Person` class without being told.

The principle does not say "no configuration". It says configuration should be the exception, so that each configured line carries information. When a reader sees `table: "tbl_cust"`, that line means something: this entity is unusual. In a system where every entity restates its table name, the one unusual name is buried among a hundred obvious ones.

It is worth separating this principle from two neighbors. [Externalized Configuration](../externalized-configuration/) is about *where* deployment-specific values live (outside the build artifact, in the environment); it says nothing about how many values you should need. [Metadata Mapping](../metadata-mapping/) is the explicit alternative: you describe the mapping between objects and storage as data. Many frameworks combine them, deriving metadata from conventions and letting you override pieces explicitly.

## Example

Here is a small persistence helper for an order management system. It derives table and column names from entity and field names, and accepts overrides only for entities that break the pattern.

```typescript
export interface EntityOverrides {
  table?: string;
  primaryKey?: string;
  columns?: Readonly<Record<string, string>>;
}

export interface ResolvedMapping {
  entity: string;
  table: string;
  primaryKey: string;
  column(field: string): string;
}

// Conventions: PascalCase entity -> plural snake_case table, camelCase field -> snake_case column, key "id".
export const toSnakeCase = (name: string): string =>
  name
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z])([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();

export const pluralize = (word: string): string => {
  if (/(s|x|z|ch|sh)$/.test(word)) return `${word}es`;
  if (/[^aeiou]y$/.test(word)) return `${word.slice(0, -1)}ies`;
  return `${word}s`;
};

export function resolveMapping(entity: string, overrides: EntityOverrides = {}): ResolvedMapping {
  const columns = overrides.columns ?? {};
  const primaryKey = overrides.primaryKey ?? "id";
  return {
    entity,
    table: overrides.table ?? pluralize(toSnakeCase(entity)),
    primaryKey,
    // The "id" field follows the primary key, so overriding the key needs one line, not two.
    column: (field) => columns[field] ?? (field === "id" ? primaryKey : toSnakeCase(field)),
  };
}

export function selectByIdSql<T extends object>(
  mapping: ResolvedMapping,
  fields: readonly (keyof T & string)[],
): string {
  const list = fields.map((f) => `${mapping.column(f)} AS "${f}"`).join(", ");
  return `SELECT ${list} FROM ${mapping.table} WHERE ${mapping.primaryKey} = $1`;
}
```

Most entities need nothing at all. The one legacy table inherited from an older billing system gets three lines, and those three lines are the only configuration in the module, so they stand out.

```typescript
interface OrderLine { id: string; orderId: string; sku: string; quantity: number; unitPriceCents: number }
interface Customer { id: string; emailAddress: string; displayName: string }

const mappings = {
  OrderLine: resolveMapping("OrderLine"),
  Customer: resolveMapping("Customer", {
    table: "tbl_cust",                      // legacy schema, shared with the billing system
    primaryKey: "cust_no",
    columns: { emailAddress: "email" },
  }),
} as const;

console.log(selectByIdSql<OrderLine>(mappings.OrderLine, ["id", "orderId", "sku", "quantity"]));
// SELECT id AS "id", order_id AS "orderId", sku AS "sku", quantity AS "quantity" FROM order_lines WHERE id = $1

console.log(selectByIdSql<Customer>(mappings.Customer, ["id", "emailAddress"]));
// SELECT cust_no AS "id", email AS "emailAddress" FROM tbl_cust WHERE cust_no = $1

// Make the hidden rules visible: a dev command and a test both print what the conventions produced.
for (const m of Object.values(mappings)) {
  console.log(`${m.entity.padEnd(10)} -> ${m.table} (key: ${m.primaryKey})`);
}
```

Notice the last loop. Conventions hide decisions, so a good convention-driven system also offers a way to ask "what did you decide?" Rails has `rails routes`; this module has a one-line dump that a developer or a snapshot test can check. Notice also the small rule that the `id` field follows the configured primary key. Without it, overriding the key would silently leave `id` pointing at a column that does not exist. Conventions interact with each other in ways like this, which is why they deserve tests of their own.

## When to use

- You build many similar things (entities, endpoints, handlers, jobs) and the per-item configuration would mostly restate the obvious.
- You are designing a framework, internal platform, or [Golden Path](../golden-path/) template that many teams will adopt, and consistency across their codebases has real value.
- Onboarding speed matters, and you want newcomers to find things by guessing correctly.
- The defaults reflect a genuine consensus, so most users will never need to override them.
- You can offer a clear, local escape hatch for the cases that differ.

## When to not use

- The domain has no dominant case. If half your users override the default, it is not a convention, it is a coin flip with extra steps.
- Mistakes are expensive and silent. Security policy, data retention, and billing rules are better stated explicitly than inferred from a file name.
- The system is small and short-lived, and the convention machinery would outweigh the configuration it saves.
- Behavior depends on deployment environment. Those values belong in [Externalized Configuration](../externalized-configuration/), not in naming rules baked into code.
- Your team cannot see or test what the conventions decided, so failures show up as mysteries rather than errors.

## Applying the principle

Start from real usage. Look at ten existing instances of the thing you want to automate and see what they have in common. Encode only what is truly shared; the [Rule of Three](../rule-of-three/) is a fair guide to when you have enough evidence to pick a default.

Make the convention discoverable. Document it in one place, ideally next to the code that implements it. Provide a command or debug view that lists the effective configuration, as the example does.

Make overrides local and explicit. An override should live next to the thing it overrides, in the same vocabulary as the convention. Avoid global switches that silently change the convention for everyone.

Fail loudly when a convention does not match. If a route file exports nothing usable, or a model has no matching table, raise an error naming both the convention and the thing that broke it. Silent fallbacks are where convention systems get their bad reputation.

Keep conventions stable. Changing a default is a breaking change for every project that relied on it without saying so, which is all of them. Version the change, provide a migration path, and announce it.

## Misapplication and limits

The most common failure is "magic": behavior that occurs because of a name or a location, with no visible link between cause and effect. A developer renames a file, and a route disappears. A method named `before_save` runs at a time nobody on the team can explain. The cure is not abandoning conventions but making them observable and making violations loud. Conventions that surprise people break the [Principle of Least Astonishment](../principle-of-least-astonishment/); good conventions follow it, because they match what a reasonable person would expect.

A second failure is a convention that encodes one team's taste rather than a real consensus. It saves no time, because everyone overrides it, and it adds a layer to debug.

A third is the inability to stray. Hansson himself notes in the Rails Doctrine that most applications worth building have some unique part, and that "the hard part is knowing when to stray from convention". A framework that makes deviation painful pushes teams into contortions, or into reimplementing the framework beside itself.

Finally, do not confuse conventions with hidden constants. A convention is a documented rule applied uniformly. A literal URL buried in a function is [Hard Coding](../hard-coding/), whatever you call it.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Far less boilerplate and wiring code | Behavior depends on rules the reader may not know |
| Consistent structure across projects and teams | Renames and moves can silently change behavior |
| Faster onboarding once the conventions are learned | Steeper first contact for those who have not learned them |
| Each explicit configuration line signals something unusual | Unusual systems fight the defaults |
| Enables further automation built on predictable names | Changing a convention breaks every implicit user |

The central tension is between explicitness and economy. Explicit configuration is easy to read in isolation and tedious in bulk; conventions are economical in bulk and opaque in isolation. The way through is to keep conventions few, widely shared, documented, inspectable, and loud when violated, and to reserve explicit configuration for the places where your system deserves a second look.

## Related patterns

- [Principle of Least Astonishment](../principle-of-least-astonishment/): good conventions match what people already expect; bad ones astonish.
- [Externalized Configuration](../externalized-configuration/): keeps environment-specific values outside the code; complementary rather than competing.
- [Metadata Mapping](../metadata-mapping/): the explicit alternative, describing mappings as data; often generated from conventions.
- [Active Record](../active-record/): the persistence pattern Rails built its best-known conventions around.
- [Golden Path](../golden-path/): an organization-level paved road that relies on shared conventions.
- [Twelve-Factor App](../twelve-factor-app/): a set of deployment conventions that let platforms run apps with minimal configuration.
- [Hard Coding](../hard-coding/): the anti-pattern that undocumented, unoverridable "conventions" turn into.
- [Keep It Simple](../keep-it-simple/): conventions simplify the common case; too many of them make the whole harder to understand.

## References and further reading

- David Heinemeier Hansson, "The Rails Doctrine", rubyonrails.org, 2016. <https://rubyonrails.org/doctrine>
- Wikipedia, "Convention over configuration". <https://en.wikipedia.org/wiki/Convention_over_configuration>
- Sam Ruby, Dave Thomas, and David Heinemeier Hansson, *Agile Web Development with Rails*, Pragmatic Bookshelf (several editions since 2005).
- Ruby on Rails Guides, "Active Record Basics", section on naming conventions. <https://guides.rubyonrails.org/active_record_basics.html>
- Apache Maven, "Introduction to the Standard Directory Layout". <https://maven.apache.org/guides/introduction/introduction-to-the-standard-directory-layout.html>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. Describes Active Record and Metadata Mapping, the two poles that conventions sit between.
- Adam Wiggins, "The Twelve-Factor App". <https://12factor.net/>
