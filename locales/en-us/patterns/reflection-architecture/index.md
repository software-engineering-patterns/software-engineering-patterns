---
title: Reflection
slug: reflection-architecture
category: architecture
kind: pattern
summary: Split a system into a meta level that describes its own structure and behavior and a base level that consults that description, so the system can change itself at run time through a defined protocol.
aliases:
  - Open Implementation
  - Meta-Level Architecture
tags:
  - posa
  - adaptability
  - metaprogramming
  - metaobject-protocol
related:
  - metadata-mapping
  - microkernel-architecture
  - interceptor
  - proxy
  - type-object
  - component-configurator
  - inner-platform-effect
  - reflection-agent
---

# Reflection

## Summary

The Reflection architectural pattern splits an application in two. The meta level holds metaobjects that describe selected aspects of the system, such as type structures, call behavior, or persistence rules. The base level holds the application logic and does its work by consulting those metaobjects instead of hard-coding the aspects they describe. A metaobject protocol (MOP) is the controlled interface through which you change the metaobjects, and therefore the behavior of the running system, without editing base-level code.

## Also known as

Open Implementation, Meta-Level Architecture. This entry is the POSA1 architectural pattern. It is related to, and distinct from, [reflective programming](https://en.wikipedia.org/wiki/Reflective_programming) as a language feature (which it often uses), and it has nothing to do with the [Reflection agent pattern](../reflection-agent/) for large language models, where a model critiques its own output.

## Intent

Provide a mechanism for changing the structure and behavior of a software system dynamically. Make selected aspects of the system self-aware and modifiable through a well-defined interface, so that the system can adapt to new requirements without recompilation or edits scattered across the code.

## Problem

Imagine an inventory management product sold to retailers of very different goods. A bookseller wants an ISBN field with a checksum rule. A grocer wants a perishable flag, a best-before date, and a rule that perishable items cannot be stocked without one. An electronics shop wants serial numbers, and wants every change to the price of a high-value item written to an audit log.

If each of those is code, every new customer means a code change, a release, and a migration. The product team tried subclassing (`BookProduct`, `GroceryProduct`) and drowned in combinations. They tried a free-form JSON column and lost validation entirely. The validation, serialization, audit, and edit-form code each needed to know what fields a product had, so each kept its own copy of that knowledge, and the copies drifted apart.

What the system needs is one place that describes a product's structure and the policies around it, a way for generic code to read that description, and a safe way to change it while the system runs.

## Context and forces

- **Requirements change in predictable dimensions.** Fields, validation rules, and cross-cutting policies vary per customer or over time; the core workflow does not.
- **Changes should not require a release.** Configuration by administrators or tenants is a selling point.
- **Many pieces of code need the same knowledge.** Validation, storage, user interface, and auditing all ask "what does this type look like?"
- **Changing the system must stay safe.** Unrestricted modification at run time can corrupt data or break invariants.
- **Indirection costs performance and clarity.** Code that asks a metaobject what to do is slower and harder to read than code that just does it.
- **Not everything should be changeable.** The more you open up, the harder it is to reason about the system.

## Solution

Make the variable aspects of the system explicit as data, and build the stable parts to interpret that data.

The participants are:

- **Meta level**: a set of metaobjects. Each one encapsulates information about one aspect of the system: a type's structure, a function's call behavior, a persistence mapping, a transaction policy. Together they give the system a model of itself, a process sometimes called reification.
- **Base level**: the application logic. It is written against the metaobjects, so its behavior follows whatever they currently say. Generic validation code asks the type metaobject which fields exist; the invocation layer asks the behavior metaobject whether to audit a call.
- **Metaobject protocol (MOP)**: the interface for inspecting and changing metaobjects. It is the only way to modify the meta level, and it checks that each change is consistent before applying it, then notifies anything that depends on the old shape.

Two kinds of reflection usually appear together. **Structural reflection** describes what things are (types, fields, relationships). **Behavioral reflection** describes how things happen (method invocation, persistence, scheduling). The term "metaobject protocol" comes from the Common Lisp Object System, where Gregor Kiczales and colleagues let programmers change how classes and method dispatch themselves work; see [metaobject protocol](https://en.wikipedia.org/wiki/Metaobject_protocol).

## Structure

```mermaid
flowchart TB
    Admin[Administrator or tenant setup] -->|change requests| MOP
    subgraph Meta["Meta level"]
        MOP[Metaobject protocol] --> TypeMeta[Type metaobjects]
        MOP --> CallMeta[Invocation metaobjects]
    end
    subgraph Base["Base level"]
        Validator[Generic validator] --> TypeMeta
        Store[Product store] --> TypeMeta
        Proxy[Service proxy] --> CallMeta
        Proxy --> Service[Inventory service]
    end
```

Administrators never touch base-level code or metaobjects directly; they go through the MOP, which validates the change and bumps a version. Base-level components read the current metaobjects on each operation. Because the validator and the store read the same type metaobject, they cannot disagree about what a product looks like. The service proxy reads the invocation metaobject to decide which policies (audit, for example) wrap each call.

## Example

The meta level describes product types and per-operation policies. The MOP is the only writer.

```typescript
type FieldKind = "string" | "number" | "boolean" | "date";

interface FieldMeta {
  readonly name: string;
  readonly kind: FieldKind;
  readonly required: boolean;
  readonly check?: (value: unknown, record: Readonly<Record<string, unknown>>) => string | undefined;
}

interface TypeMeta {
  readonly typeName: string;
  readonly version: number;
  readonly fields: ReadonlyMap<string, FieldMeta>;
}

interface InvocationMeta {
  audited: boolean;
}

type MetaListener = (typeName: string, version: number) => void;

class MetaObjectProtocol {
  private readonly types = new Map<string, TypeMeta>();
  private readonly invocations = new Map<string, InvocationMeta>();
  private readonly listeners: MetaListener[] = [];

  defineType(typeName: string, fields: FieldMeta[]): void {
    if (this.types.has(typeName)) throw new Error(`Type ${typeName} already defined`);
    this.commit({ typeName, version: 1, fields: new Map(fields.map((f) => [f.name, f])) });
  }

  addField(typeName: string, field: FieldMeta): void {
    const current = this.type(typeName);
    if (current.fields.has(field.name)) throw new Error(`${typeName}.${field.name} exists`);
    // A new required field would invalidate stored records, so the MOP refuses it.
    if (field.required) throw new Error("New fields must be optional; backfill, then tighten");
    this.commit({ ...current, version: current.version + 1, fields: new Map([...current.fields, [field.name, field]]) });
  }

  setInvocationPolicy(operation: string, policy: InvocationMeta): void {
    this.invocations.set(operation, { ...policy });
  }

  type(typeName: string): TypeMeta {
    const meta = this.types.get(typeName);
    if (!meta) throw new Error(`Unknown type ${typeName}`);
    return meta;
  }

  invocation(operation: string): InvocationMeta {
    return this.invocations.get(operation) ?? { audited: false };
  }

  onChange(listener: MetaListener): void {
    this.listeners.push(listener);
  }

  private commit(meta: TypeMeta): void {
    this.types.set(meta.typeName, meta);
    for (const listener of this.listeners) listener(meta.typeName, meta.version);
  }
}
```

The base level never names a product field. It asks the metaobjects.

```typescript
type ProductRecord = Record<string, unknown> & { sku: string };

function validate(meta: TypeMeta, record: Readonly<Record<string, unknown>>): string[] {
  const errors: string[] = [];
  for (const field of meta.fields.values()) {
    const value = record[field.name];
    if (value === undefined || value === null) {
      if (field.required) errors.push(`${field.name} is required`);
      continue;
    }
    const ok =
      field.kind === "date" ? value instanceof Date && !Number.isNaN(value.getTime()) : typeof value === field.kind;
    if (!ok) errors.push(`${field.name} must be a ${field.kind}`);
    else {
      const problem = field.check?.(value, record);
      if (problem) errors.push(`${field.name}: ${problem}`);
    }
  }
  for (const key of Object.keys(record)) if (!meta.fields.has(key)) errors.push(`unknown field ${key}`);
  return errors;
}

class InventoryService {
  private readonly products = new Map<string, ProductRecord>();
  constructor(private readonly mop: MetaObjectProtocol) {}

  saveProduct(typeName: string, record: ProductRecord): void {
    const errors = validate(this.mop.type(typeName), record);
    if (errors.length) throw new Error(`Invalid ${typeName}: ${errors.join("; ")}`);
    this.products.set(record.sku, { ...record });
  }

  setPrice(sku: string, priceCents: number): void {
    const product = this.products.get(sku);
    if (!product) throw new Error(`Unknown SKU ${sku}`);
    product.priceCents = priceCents;
  }
}

// Behavioral reflection: a proxy consults invocation metaobjects on every call.
function reflective<T extends object>(target: T, serviceName: string, mop: MetaObjectProtocol, audit: (entry: string) => void): T {
  return new Proxy(target, {
    get(obj, prop, receiver) {
      const member = Reflect.get(obj, prop, receiver);
      if (typeof member !== "function" || typeof prop !== "string") return member;
      return (...args: unknown[]) => {
        if (mop.invocation(`${serviceName}.${prop}`).audited) audit(`${serviceName}.${prop}(${JSON.stringify(args)})`);
        return member.apply(obj, args);
      };
    },
  });
}
```

Here is a grocer's tenant being configured and then changed at run time, with no code release:

```typescript
const mop = new MetaObjectProtocol();
mop.onChange((type, version) => console.log(`schema ${type} is now v${version}; refresh edit forms`));

mop.defineType("Product", [
  { name: "sku", kind: "string", required: true },
  { name: "name", kind: "string", required: true },
  { name: "priceCents", kind: "number", required: true, check: (v) => ((v as number) < 0 ? "cannot be negative" : undefined) },
  { name: "perishable", kind: "boolean", required: false },
]);

const service = reflective(new InventoryService(mop), "inventory", mop, (entry) => console.log("AUDIT", entry));
service.saveProduct("Product", { sku: "MILK-1L", name: "Whole milk 1 L", priceCents: 129, perishable: true });

// Later, the grocer asks for best-before dates and price auditing.
mop.addField("Product", {
  name: "bestBefore",
  kind: "date",
  required: false,
  check: (_v, record) => (record.perishable === true ? undefined : "only perishable items have a best-before date"),
});
mop.setInvocationPolicy("inventory.setPrice", { audited: true });

service.saveProduct("Product", { sku: "EGG-12", name: "Eggs, dozen", priceCents: 349, perishable: true, bestBefore: new Date("2027-01-04") });
service.setPrice("EGG-12", 379); // logs: AUDIT inventory.setPrice(["EGG-12",379])
```

Notice that the MOP refused to add a required field. Guarding consistency is the protocol's main job: it is what separates a reflective architecture from a mutable global configuration map.

## When to use

- The system must adapt to new types, fields, or policies per tenant or per installation, and you can predict which aspects vary.
- Several generic components (validation, storage, forms, audit, export) need the same structural knowledge and must stay in agreement.
- Changes must take effect at run time, without recompiling or redeploying.
- You are building a framework, platform, or tool whose users define their own types, such as an object-relational mapper, a form builder, or a low-code product.

## When to not use

- The variation is small and known in advance. A few classes or a [Strategy](../strategy/) are clearer and faster.
- Your team cannot invest in tooling (schema editors, migration checks, visibility into the current metaobjects). Without it, nobody knows what the running system does.
- You are tempted to make everything configurable. That leads to the [Inner-Platform Effect](../inner-platform-effect/), a slow and buggy copy of the programming language inside the application.
- Performance is critical on a hot path where every lookup counts, unless you cache or compile the metaobjects.
- Static typing is your main safety net. Base-level code that reads metaobjects loses most compile-time checking.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Behavior changes at run time without code edits or releases | Harder to read: what the code does depends on data elsewhere |
| One description of structure shared by every generic component | Type checking moves from compile time to run time |
| Supports many tenants or variants from one codebase | Indirection and lookups cost performance |
| The MOP gives one guarded place for all changes | A poor MOP lets inconsistent changes corrupt the system |
| Encourages generic, reusable base-level components | Debugging requires inspecting both code and current metaobjects |

The central tension is flexibility against comprehensibility. Every aspect you lift into metaobjects can change without a release, and every one of them is something a reader can no longer learn just by reading the code. Reflect only the dimensions you have seen change more than once, keep the MOP strict, and make the current meta level easy to inspect, version, and diff.

## Implementation notes

- **Choose the reflected aspects deliberately.** POSA1 advises defining a model of the application first, then identifying which aspects actually vary, and reifying only those.
- **Version metaobjects.** Store a version with each one and with each record, so you can migrate data and roll back.
- **Keep metaobjects immutable** and replace them on change, as the example does. That avoids partial updates seen by concurrent base-level operations.
- **Cache derived artifacts.** Compile metaobjects into validators or queries when they change, rather than interpreting them on every call.
- **Know your language tools.** In TypeScript, `Proxy` and `Reflect` give you behavioral interception; decorators and `reflect-metadata` attach static metadata to classes. These are mechanisms; the pattern is the separation into base level, meta level, and protocol.
- **Test the protocol.** Unit-test that the MOP rejects inconsistent changes, and run property-based tests of base-level components against randomly generated metaobjects.

## Known uses

- The Common Lisp Object System metaobject protocol, described in *The Art of the Metaobject Protocol*, lets programs change how classes, instances, and generic functions behave.
- Smalltalk systems expose classes, methods, and contexts as objects that programs can inspect and modify.
- Java's reflection API combined with dynamic proxies underpins frameworks such as Spring and Hibernate, which read annotations as metadata and intercept calls.
- Object-relational mappers keep mapping metadata at a meta level and use it to generate SQL, which is the narrower [Metadata Mapping](../metadata-mapping/) pattern.

## Related patterns

- [Metadata Mapping](../metadata-mapping/): a focused application of the same idea to object-relational mapping.
- [Microkernel Architecture](../microkernel-architecture/): the other POSA1 approach to adaptable systems; it adds behavior through plug-ins instead of describing it with metaobjects.
- [Interceptor](../interceptor/): a structured way to plug behavior into a framework's processing, often driven by behavioral metaobjects.
- [Proxy](../proxy/): the usual mechanism for behavioral reflection on method calls.
- [Type Object](../type-object/): represents types as run-time objects, the core of structural reflection.
- [Component Configurator](../component-configurator/): changes which components run, where Reflection changes how they behave.
- [Inner-Platform Effect](../inner-platform-effect/): the anti-pattern that awaits an over-reflective design.
- [Reflection (agent)](../reflection-agent/): an unrelated large language model pattern that shares the name.

## References and further reading

- Frank Buschmann, Regine Meunier, Hans Rohnert, Peter Sommerlad, and Michael Stal, *Pattern-Oriented Software Architecture, Volume 1: A System of Patterns*, Wiley, 1996. The Reflection pattern appears under adaptable systems. <https://www.wiley.com/en-us/Pattern+Oriented+Software+Architecture+Volume+1%3A+A+System+of+Patterns-p-9780471958697>
- Gregor Kiczales, Jim des Rivières, and Daniel G. Bobrow, *The Art of the Metaobject Protocol*, MIT Press, 1991.
- Pattie Maes, "Concepts and Experiments in Computational Reflection", *OOPSLA '87 Conference Proceedings*, ACM, 1987.
- Brian Cantwell Smith, *Procedural Reflection in Programming Languages*, PhD thesis, Massachusetts Institute of Technology, 1982.
- MDN Web Docs, "Proxy". <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Proxy>
- MDN Web Docs, "Reflect". <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Reflect>
- Wikipedia, "Metaobject". <https://en.wikipedia.org/wiki/Metaobject>
- Wikipedia, "Reflective programming". <https://en.wikipedia.org/wiki/Reflective_programming>
