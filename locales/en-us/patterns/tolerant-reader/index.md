---
title: Tolerant Reader
slug: tolerant-reader
category: microservices
kind: pattern
summary: Read only the parts of a message or response you actually need, ignore everything else, and make as few assumptions about its structure as possible, so the provider can evolve without breaking you.
aliases: []
tags:
  - api-evolution
  - integration
  - serialization
  - microservices
  - compatibility
related:
  - robustness-principle
  - consumer-driven-contracts
  - data-transfer-object
  - api-versioning
  - expand-and-contract
  - anti-corruption-layer
  - published-language
  - event-carried-state-transfer
---

# Tolerant Reader

## Summary

A tolerant reader is a consumer of a service or message that extracts only the fields it needs, ignores fields it does not recognize, tolerates missing optional data, and avoids depending on incidental structure such as field order or nesting depth. Providers can then add fields, add enum values, and reorganize unrelated parts of a payload without coordinating a release with every consumer. All the tolerance lives in one small piece of code, so the rest of the consumer works with clean, typed objects.

## Intent

Decouple a consumer from the parts of a provider's interface it does not use, so that changes the provider makes for other consumers, or for its own reasons, do not break it.

## Problem

Your warehouse service subscribes to `ProductUpdated` events from the catalog service. Warehouse cares about four things: the SKU, the weight, the dimensions, and whether the item is hazardous. The catalog event has forty fields, because marketing, search, and pricing all consume it too.

The warehouse team generated TypeScript types from the catalog's JSON Schema and validated every incoming event against that schema, rejecting anything that did not match exactly. It felt rigorous. Then the catalog team added a `sustainabilityRating` field for the marketing site. The schema validator in warehouse, configured to reject unknown properties, started failing every event. Products stopped updating in the warehouse, and pick lists went out with stale weights for six hours. A week later the catalog team added a new `category` value, `"refurbished"`, and warehouse's exhaustive `switch` on category threw on every refurbished product, even though warehouse never used category for anything that mattered.

Neither change was a breaking change in any reasonable sense. Warehouse broke because it read far more of the payload than it needed, and read it far more strictly than its own logic required. That strictness coupled warehouse to every decision the catalog team made, including ones made for other consumers.

## Context and forces

- **Providers serve many consumers.** Each consumer uses a different subset of the interface, and the provider changes it to meet the needs of all of them.
- **Coordinated releases are expensive.** If every addition requires every consumer to upgrade first, independent deployment, a core promise of microservices, is gone.
- **Strictness catches real errors.** A missing required field or a malformed amount is a genuine problem that you want to detect, not paper over.
- **Generated bindings are convenient.** Code generation from a schema saves typing, and it tends to bind you to the whole schema.
- **Silent misreads are dangerous.** Tolerating everything can turn a provider bug into corrupted data in your system.
- **Unknown values will appear.** Enums grow. If your code cannot represent "a value I have not seen", it will crash when one arrives.

## Solution

Write the consumer's reading code so it depends on as little of the payload as possible, and concentrate that code in one place.

- **Read only what you use.** Extract the specific fields your logic needs. Ignore the rest without complaint, and do not validate fields you never read.
- **Ignore unknown fields.** Additional properties must never cause a failure.
- **Make minimal structural assumptions.** Do not depend on field order, array positions, or a nesting path you do not need. Martin Fowler's original example favors an XPath search like `//order` over a full path like `/order-history/order-list/order`.
- **Default the optional.** When an optional field is missing, use a sensible default chosen by the consumer.
- **Model the unknown.** Map unrecognized enum values to an explicit `"unknown"` or `"other"` case that your logic handles deliberately.
- **Be strict about what you depend on.** If a field your logic requires is missing or malformed, fail loudly for that message. Tolerance applies to what you do not need, not to corrupt data you do.
- **Wrap it in one place.** Put the reader behind a [Data Transfer Object](../data-transfer-object/) or a small mapping function, so the rest of the code sees a clean domain type and never touches raw payloads.

The participants are:

- **Provider**: the service or event publisher, which owns the interface and evolves it.
- **Payload**: the response body or message, which may contain far more than any one consumer needs.
- **Tolerant reader**: the consumer's single mapping layer, which extracts, defaults, and validates the fields this consumer uses.
- **Consumer model**: the small, typed structure the rest of the consumer works with.

Tolerant Reader is the consumer-side application of the [Robustness Principle](../robustness-principle/) ("be liberal in what you accept"), narrowed and made safer: be liberal about what you ignore and strict about what you use. It is related to, and distinct from, the [Anti-Corruption Layer](../anti-corruption-layer/). An anti-corruption layer translates a foreign model into your own concepts and protects your design; a tolerant reader protects your deployability by not caring about changes to fields you do not use. A good anti-corruption layer is usually built from tolerant readers.

## Structure

```mermaid
flowchart LR
    P[Catalog service] -->|ProductUpdated, 40 fields| R
    subgraph Warehouse service
        R[Tolerant reader] -->|4 fields, typed| M[WarehouseProduct]
        M --> L[Slotting and pick logic]
    end
    R -.->|ignores| X[marketing, search, pricing fields]
```

The provider publishes a large payload. The warehouse's tolerant reader is the only code that touches it. It picks out four fields, applies defaults, maps unknown values, rejects the message only if one of those four is unusable, and hands a small typed object to the domain logic. Fields added for other consumers flow past it untouched.

## Example

The reader below uses a few small helper functions instead of a schema library, so the tolerance rules are visible. It handles a field rename in progress (the provider is moving from `weightGrams` to `shipping.weightGrams`), unknown hazard classes, and missing optional dimensions.

```typescript
// warehouse/catalog/product-reader.ts
export type HazardClass = "none" | "flammable" | "lithium-battery" | "aerosol" | "unknown";

export interface WarehouseProduct {
  sku: string;
  weightGrams: number;
  dimensionsMm: { length: number; width: number; height: number } | null;
  hazard: HazardClass;
}

export class UnreadableMessageError extends Error {
  constructor(public readonly field: string, detail: string) {
    super(`cannot read ${field}: ${detail}`);
    this.name = "UnreadableMessageError";
  }
}

type Json = Record<string, unknown>;

function isObject(value: unknown): value is Json {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// Follow a path; return undefined if any step is missing.
function at(source: unknown, ...path: string[]): unknown {
  let current: unknown = source;
  for (const key of path) {
    if (!isObject(current)) return undefined;
    current = current[key];
  }
  return current;
}

function firstPresent(...candidates: unknown[]): unknown {
  return candidates.find((c) => c !== undefined && c !== null);
}

function positiveNumber(value: unknown): number | undefined {
  const n = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
  return typeof n === "number" && Number.isFinite(n) && n > 0 ? n : undefined;
}

const KNOWN_HAZARDS = new Set<HazardClass>(["none", "flammable", "lithium-battery", "aerosol"]);

export function readProductUpdated(message: unknown): WarehouseProduct {
  // Required: without these the warehouse cannot act, so fail this message loudly.
  const sku = at(message, "sku");
  if (typeof sku !== "string" || sku.trim() === "") {
    throw new UnreadableMessageError("sku", "missing or empty");
  }

  // Accept both the old and the new location while the provider migrates.
  const weightGrams = positiveNumber(
    firstPresent(at(message, "shipping", "weightGrams"), at(message, "weightGrams")),
  );
  if (weightGrams === undefined) {
    throw new UnreadableMessageError("weightGrams", `unusable for ${sku}`);
  }

  // Optional: absent or partial dimensions mean "unknown", not an error.
  const dims = firstPresent(at(message, "shipping", "dimensionsMm"), at(message, "dimensionsMm"));
  const length = positiveNumber(at(dims, "length"));
  const width = positiveNumber(at(dims, "width"));
  const height = positiveNumber(at(dims, "height"));
  const dimensionsMm =
    length !== undefined && width !== undefined && height !== undefined ? { length, width, height } : null;

  // Enums grow. An unrecognized value becomes "unknown", which slotting treats conservatively.
  const rawHazard = at(message, "hazard", "class") ?? "none";
  const hazard: HazardClass =
    typeof rawHazard === "string" && KNOWN_HAZARDS.has(rawHazard as HazardClass)
      ? (rawHazard as HazardClass)
      : "unknown";

  return { sku: sku.trim(), weightGrams, dimensionsMm, hazard };
}
```

The message handler uses the reader and nothing else touches the raw event:

```typescript
// warehouse/catalog/product-updated-handler.ts
import { readProductUpdated, UnreadableMessageError, type WarehouseProduct } from "./product-reader.js";

export class ProductUpdatedHandler {
  constructor(
    private readonly products: { upsert(product: WarehouseProduct): Promise<void> },
    private readonly deadLetters: { send(raw: unknown, reason: string): Promise<void> },
    private readonly log: { warn(message: string, data?: unknown): void },
  ) {}

  async handle(raw: unknown): Promise<void> {
    let product: WarehouseProduct;
    try {
      product = readProductUpdated(raw);
    } catch (error) {
      if (error instanceof UnreadableMessageError) {
        await this.deadLetters.send(raw, error.message); // one bad message, not a stalled stream
        return;
      }
      throw error;
    }
    if (product.hazard === "unknown") {
      this.log.warn("unrecognized hazard class; slotting as restricted", { sku: product.sku });
    }
    await this.products.upsert(product);
  }
}

// Both of these are read successfully. The second has new fields and the new weight location.
const before = { sku: "TOOL-0042", weightGrams: 1200, category: "tools", hazard: { class: "none" } };
const after = {
  sku: "TOOL-0042",
  category: "refurbished",
  sustainabilityRating: "B",
  shipping: { weightGrams: 1200, dimensionsMm: { length: 300, width: 120, height: 80 } },
  hazard: { class: "magnetized" },
};
console.log(readProductUpdated(before), readProductUpdated(after));
```

The second payload contains a new category, a new marketing field, a relocated weight, and a hazard class the warehouse has never heard of. None of these break the reader. The unknown hazard is surfaced as a deliberate `"unknown"` case with a conservative business rule, instead of a crash or a silent `"none"`.

## When to use

- You consume a service or event stream owned by another team that evolves on its own schedule.
- The payload is much larger than what you use, because the provider serves many consumers.
- You deploy independently and cannot coordinate releases across consumers for every additive change.
- You read enumerations that are likely to grow (statuses, categories, event types).
- A provider is in the middle of an [Expand and Contract](../expand-and-contract/) change and briefly sends data in two shapes.

## When to not use

- The data is security-sensitive input from an untrusted party, where unexpected fields may indicate an attack and strict rejection is the safer default.
- You are the provider validating requests. Providers usually should reject malformed input clearly rather than guess at its meaning; RFC 9413 argues that excessive tolerance lets defects spread and become permanent.
- Silently dropping data would cause harm, for example when an unknown field might be a new legal or financial attribute that your system must honor. Prefer a schema with explicit "must understand" semantics and versioning.
- Both sides are deployed together from one codebase, so payload changes and reader changes always ship at once.
- The format is binary and positional (fixed-width records, unframed structs), so ignoring unknown parts is impossible without a versioned format.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Providers can add fields and values without breaking consumers | Unknown data is silently ignored, which can hide meaningful changes |
| Consumers deploy independently of provider releases | Hand-written readers take more effort than generated bindings |
| All payload handling lives in one small, testable place | Defaults can mask provider bugs if chosen carelessly |
| Unknown enum values are handled deliberately, not by crashing | Accepting several shapes prolongs migrations if no one removes the old one |
| Works with any format: JSON, XML, Protocol Buffers, CSV | Providers lose visibility into which fields consumers really use |

The central tension is between resilience and vigilance. Ignoring what you do not need makes you robust to change, and the same habit can make you blind to changes that should have mattered. Resolve it by being precise about the boundary: tolerate additions and reshaping in fields you do not use, be strict and loud about the fields you do use, and give the provider a way to learn what you depend on. [Consumer-Driven Contracts](../consumer-driven-contracts/) close that last gap by telling the provider exactly which fields each consumer reads.

## Implementation notes

- **Turn off "reject unknown properties"** in schema validators and deserializers on the consumer side. Many JSON libraries in other languages default to failing on unknown properties, which defeats the pattern.
- **Prefer formats designed for evolution.** Protocol Buffers preserve and skip unknown fields by design, and Avro resolves reader and writer schemas, which bakes tolerance into the wire format. See [schema evolution](https://en.wikipedia.org/wiki/Schema_evolution).
- **Never coerce money or identifiers loosely.** Accepting a weight as `"1200"` or `1200` is reasonable; guessing the currency of an amount is not.
- **Dead-letter, do not stall.** When a required field is unusable, reject that one message into a dead-letter queue and keep consuming.
- **Count the unknowns.** Emit a metric for unknown enum values and fallback paths so a growing `"unknown"` share gets noticed.
- **Remove dual-shape support** once the provider finishes its migration, or the reader slowly accumulates history.
- **Test with mutated payloads.** Feed the reader payloads with extra fields, reordered fields, and new enum values; [Property-Based Testing](../property-based-testing/) works well here.

## Known uses

- Martin Fowler's 2011 bliki entry named the pattern for service integration, and Robert Daigneau's *Service Design Patterns* gives a full catalog description.
- Protocol Buffers' guidance on updating message types relies on readers ignoring fields they do not know, which is tolerant reading built into the format.
- Web browsers' HTML parsers are famously tolerant readers: they skip unknown elements and attributes, which is how new HTML features can ship without breaking older browsers.
- The Microservices article by James Lewis and Martin Fowler recommends tolerant readers as a way to evolve service interfaces without versioning.

## Related patterns

- [Robustness Principle](../robustness-principle/): the general principle; Tolerant Reader applies its liberal half to consumers, with limits.
- [Consumer-Driven Contracts](../consumer-driven-contracts/): makes each tolerant reader's real dependencies visible to the provider, so it knows which changes are safe.
- [Data Transfer Object](../data-transfer-object/): the natural home for the reading code, isolating raw payloads from the rest of the consumer.
- [API Versioning](../api-versioning/): what providers need when a change cannot be made compatible; tolerant readers reduce how often that happens.
- [Expand and Contract](../expand-and-contract/): the provider-side technique for renames and reshapes that tolerant readers ride through.
- [Anti-Corruption Layer](../anti-corruption-layer/): translates a foreign model into your own; tolerant readers are a building block of it.
- [Published Language](../published-language/): a shared, documented exchange format that tolerant readers consume.
- [Event-Carried State Transfer](../event-carried-state-transfer/): produces large events that many consumers read partially, the classic setting for this pattern.

## References and further reading

- Martin Fowler, "TolerantReader", martinfowler.com, 2011. <https://martinfowler.com/bliki/TolerantReader.html>
- Robert Daigneau, *Service Design Patterns: Fundamental Design Solutions for SOAP/WSDL and RESTful Web Services*, Addison-Wesley, 2011. <https://www.informit.com/store/service-design-patterns-fundamental-design-solutions-9780321544209>
- James Lewis and Martin Fowler, "Microservices", martinfowler.com, 2014. <https://martinfowler.com/articles/microservices.html>
- Jon Postel (editor), RFC 761, "DoD Standard Transmission Control Protocol", 1980. <https://www.rfc-editor.org/rfc/rfc761>
- Martin Thomson and David Schinazi, RFC 9413, "Maintaining Robust Protocols", 2023. <https://www.rfc-editor.org/rfc/rfc9413>
- Ian Robinson, "Consumer-Driven Contracts: A Service Evolution Pattern", martinfowler.com, 2006. <https://martinfowler.com/articles/consumerDrivenContracts.html>
- Google, "Proto3 Language Guide", Protocol Buffers documentation. <https://protobuf.dev/programming-guides/proto3/>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, chapter 4, "Encoding and Evolution".
- Wikipedia, "Robustness principle". <https://en.wikipedia.org/wiki/Robustness_principle>
