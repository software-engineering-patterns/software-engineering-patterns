---
title: Blackboard
slug: blackboard
category: architecture
kind: pattern
summary: Let several independent specialist components cooperate on a problem with no known deterministic solution by reading and refining partial results on a shared data store, under the direction of a control component.
aliases:
  - Blackboard system
  - Blackboard architecture
tags:
  - architecture-style
  - artificial-intelligence
  - problem-solving
  - shared-data
related:
  - mediator
  - observer
  - rules-engine
  - pipes-and-filters
  - shared-database
  - strategy
  - event-driven-architecture
  - publish-subscribe-channel
---

# Blackboard

## Summary

The Blackboard pattern solves problems that have no fixed algorithm by letting a group of independent specialists (knowledge sources) work on a shared data structure (the blackboard). Each specialist watches the blackboard, contributes a partial solution when it can, and builds on what others have posted. A control component decides which specialist acts next. The solution emerges step by step, opportunistically, from many partial contributions.

## Also known as

[Blackboard system](https://en.wikipedia.org/wiki/Blackboard_system), blackboard architecture.

## Intent

Combine the knowledge of several independent, specialized components to build an approximate or best-effort solution to a problem whose solution strategy is not known in advance, where the order of processing steps depends on the data and intermediate results.

## Problem

An accounts-payable team receives 40,000 scanned supplier invoices a month. Optical character recognition (OCR) turns each scan into text with positions, but the layouts vary wildly: thousands of suppliers, dozens of languages, handwritten notes, stamps over totals, rotated pages.

The team's first attempt was a fixed pipeline: find the supplier, then the invoice number, then the date, then the line items, then the total. It fails constantly because the right order depends on the document. Sometimes the supplier name is illegible, but the bank account number identifies the supplier uniquely, and knowing the supplier tells you where its template puts the invoice number. Sometimes the total is smudged, but summing the line items recovers it, and the recovered total then confirms which of two candidate purchase orders matches. Sometimes two extractors disagree about the date, and only the purchase order (PO) match settles it.

No single algorithm knows how to read every invoice. There are, however, many pieces of partial expertise, each reliable in its niche: a bank-account matcher, a template locator, a date parser, a line-item table reader, an arithmetic checker, a PO matcher. The problem is how to let them cooperate when nobody can say in advance which should go first, and when each one's output may unlock or contradict another's.

## Context and forces

- **No deterministic solution strategy exists.** The order of steps depends on what the data reveals along the way.
- **Expertise is diverse and partial.** Each specialist knows a little; none knows enough alone.
- **Intermediate results are uncertain.** Hypotheses carry confidence levels and may be revised or contradicted.
- **Specialists should be independent.** You want to add a new extractor next month without editing the others.
- **Computation is limited.** You cannot run every specialist on every hypothesis forever; you need to focus effort where it pays.
- **"Good enough" is acceptable.** You want the best available answer within a budget, plus a signal for when a human must look.

## Solution

Separate the problem-solving system into three kinds of components, as described in *Pattern-Oriented Software Architecture* (POSA1) and in H. Penny Nii's survey of blackboard systems:

- **Blackboard**: a central, structured data store holding the current state of the solution: the raw input, hypotheses at several levels of abstraction (for an invoice: text tokens, fields, line items, a matched supplier, a reconciled document), and their confidence values. It is the only way components communicate.
- **Knowledge sources**: independent specialists. Each has a condition part (when can I contribute, given what is on the blackboard?) and an action part (read some entries, post new or revised hypotheses). Knowledge sources never call each other and do not know which others exist.
- **Control component**: runs the loop. It watches the blackboard, finds the knowledge sources whose conditions currently hold, chooses which to run next according to a strategy (highest expected gain, cheapest first, focus on the weakest field), and decides when to stop: a sufficiently confident solution, no applicable knowledge sources, or an exhausted budget.

The key idea is **opportunistic reasoning**: the next step is chosen at run time, based on the current state, rather than fixed in code. The architecture originated in the Hearsay-II speech-understanding system at Carnegie Mellon University in the 1970s, where knowledge sources for acoustics, phonemes, syllables, words, and grammar cooperated on a shared hypothesis structure.

How it differs from similar patterns:

- In [Pipes and Filters](../pipes-and-filters/), the order of steps is fixed and data flows one way. On a blackboard, the order emerges from the data.
- A [Mediator](../mediator/) routes interactions between colleagues that know their own goals. A blackboard's control component schedules specialists that only know the shared state.
- With [Observer](../observer/) or a [Publish-Subscribe Channel](../publish-subscribe-channel/), every subscriber reacts to every relevant event. On a blackboard, the control component chooses which of the applicable specialists actually runs, which is what keeps the search focused.
- A [Rules Engine](../rules-engine/) is a close relative: its rules resemble fine-grained knowledge sources and its agenda resembles the control component. Blackboard knowledge sources are typically coarser, arbitrary programs (a machine-learning model, a database lookup) and the blackboard holds structured, multi-level hypotheses.
- A [Shared Database](../shared-database/) is shared storage between applications for integration, with no control loop and no notion of hypotheses.

## Structure

```mermaid
flowchart TB
    C[Control component<br/>select, run, stop] -->|activates| KS1
    C -->|activates| KS2
    C -->|activates| KS3
    C -->|activates| KS4
    C -. inspects .-> BB
    subgraph KSs [Knowledge sources]
      KS1[Bank account matcher]
      KS2[Template locator]
      KS3[Line item reader]
      KS4[Total reconciler]
    end
    KS1 <-->|read / post hypotheses| BB[(Blackboard<br/>tokens, fields,<br/>line items, supplier)]
    KS2 <--> BB
    KS3 <--> BB
    KS4 <--> BB
```

The control component repeatedly inspects the blackboard, asks each knowledge source whether it can contribute, ranks the candidates, and runs the best one. That knowledge source reads the entries it needs and posts new hypotheses, which may make other knowledge sources applicable. The loop ends when the solution is good enough or nothing more can be done. Knowledge sources only ever touch the blackboard; all coordination flows through the control component.

## Example

This TypeScript version reads supplier invoices. The blackboard holds field hypotheses with confidence values; knowledge sources declare when they apply and what they post; the controller runs the most promising one until the invoice is resolved or the budget runs out.

```typescript
type FieldName = "supplierId" | "invoiceNumber" | "invoiceDate" | "total" | "poNumber";

interface Hypothesis<T = string | number> {
  value: T;
  confidence: number; // 0..1
  source: string;
}

export class InvoiceBlackboard {
  readonly fields = new Map<FieldName, Hypothesis>();
  lineItems: { description: string; amountCents: number }[] | undefined;
  private version = 0;

  constructor(readonly ocrText: string) {}

  get revision(): number { return this.version; }

  /** Post a hypothesis; keep it only if it beats what is already there. */
  post(field: FieldName, hypothesis: Hypothesis): boolean {
    const current = this.fields.get(field);
    if (current && current.confidence >= hypothesis.confidence) return false;
    this.fields.set(field, hypothesis);
    this.version++;
    return true;
  }

  setLineItems(items: { description: string; amountCents: number }[]): void {
    this.lineItems = items;
    this.version++;
  }

  confidenceOf(field: FieldName): number {
    return this.fields.get(field)?.confidence ?? 0;
  }
}

export interface KnowledgeSource {
  readonly name: string;
  /** Can I add something now? Return an estimated benefit (0 = not applicable). */
  canContribute(bb: InvoiceBlackboard): number;
  contribute(bb: InvoiceBlackboard): Promise<void>;
}

const REQUIRED: FieldName[] = ["supplierId", "invoiceNumber", "invoiceDate", "total"];

export class InvoiceController {
  constructor(private readonly sources: KnowledgeSource[], private readonly maxSteps = 25) {}

  async solve(bb: InvoiceBlackboard): Promise<{ resolved: boolean; steps: string[] }> {
    const steps: string[] = [];
    const lastRunAt = new Map<string, number>(); // revision at which each source last ran

    for (let i = 0; i < this.maxSteps; i++) {
      if (REQUIRED.every((f) => bb.confidenceOf(f) >= 0.9)) return { resolved: true, steps };

      // Skip sources that already ran against the current state: they would add nothing new.
      const candidates = this.sources
        .filter((ks) => lastRunAt.get(ks.name) !== bb.revision)
        .map((ks) => ({ ks, benefit: ks.canContribute(bb) }))
        .filter((c) => c.benefit > 0)
        .sort((a, b) => b.benefit - a.benefit);

      const next = candidates[0];
      if (!next) break; // nothing applicable: stop and hand over to a human
      lastRunAt.set(next.ks.name, bb.revision);
      await next.ks.contribute(bb);
      steps.push(next.ks.name);
    }
    return { resolved: REQUIRED.every((f) => bb.confidenceOf(f) >= 0.9), steps };
  }
}
```

Four knowledge sources, each knowing one thing. None calls another; each only reads and posts.

```typescript
interface SupplierDirectory {
  byIban(iban: string): Promise<{ id: string; invoiceNumberPattern: RegExp } | undefined>;
}
interface PurchaseOrders {
  openOrdersFor(supplierId: string): Promise<{ poNumber: string; totalCents: number }[]>;
}

const bankAccountMatcher = (directory: SupplierDirectory): KnowledgeSource => ({
  name: "bank-account-matcher",
  canContribute: (bb) => (bb.confidenceOf("supplierId") < 0.9 && /IBAN/i.test(bb.ocrText) ? 0.8 : 0),
  async contribute(bb) {
    const iban = bb.ocrText.match(/IBAN[:\s]*([A-Z]{2}\d{2}[A-Z0-9 ]{10,30})/i)?.[1]?.replace(/\s/g, "");
    const supplier = iban ? await directory.byIban(iban) : undefined;
    if (supplier) bb.post("supplierId", { value: supplier.id, confidence: 0.97, source: this.name });
  },
});

const templateLocator = (directory: SupplierDirectory, ibanOf: (text: string) => string | undefined): KnowledgeSource => ({
  name: "template-locator",
  // Only useful once we know the supplier: its template says where the invoice number is.
  canContribute: (bb) => (bb.confidenceOf("supplierId") >= 0.9 && bb.confidenceOf("invoiceNumber") < 0.9 ? 0.7 : 0),
  async contribute(bb) {
    const iban = ibanOf(bb.ocrText);
    const supplier = iban ? await directory.byIban(iban) : undefined;
    const match = supplier ? bb.ocrText.match(supplier.invoiceNumberPattern) : null;
    if (match?.[0]) bb.post("invoiceNumber", { value: match[0], confidence: 0.95, source: this.name });
  },
});

const genericDateParser: KnowledgeSource = {
  name: "generic-date-parser",
  canContribute: (bb) => (bb.confidenceOf("invoiceDate") < 0.6 ? 0.4 : 0),
  async contribute(bb) {
    const iso = bb.ocrText.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
    if (iso) bb.post("invoiceDate", { value: iso[0], confidence: 0.92, source: this.name });
  },
};

const totalReconciler = (orders: PurchaseOrders): KnowledgeSource => ({
  name: "total-reconciler",
  // Recover or confirm the total from line items, then use it to pick the matching PO.
  canContribute: (bb) =>
    bb.lineItems && bb.confidenceOf("supplierId") >= 0.9 && bb.confidenceOf("total") < 0.9 ? 0.9 : 0,
  async contribute(bb) {
    const sum = bb.lineItems!.reduce((s, li) => s + li.amountCents, 0);
    const candidates = await orders.openOrdersFor(String(bb.fields.get("supplierId")!.value));
    const po = candidates.find((c) => c.totalCents === sum);
    bb.post("total", { value: sum, confidence: po ? 0.98 : 0.75, source: this.name });
    if (po) bb.post("poNumber", { value: po.poNumber, confidence: 0.98, source: this.name });
  },
});
```

Wiring and use. A line-item reader (not shown) would post `lineItems` the same way.

```typescript
declare const directory: SupplierDirectory;
declare const purchaseOrders: PurchaseOrders;
declare const lineItemReader: KnowledgeSource;
declare function ocr(scanPath: string): Promise<string>;

const ibanOf = (text: string) =>
  text.match(/IBAN[:\s]*([A-Z]{2}\d{2}[A-Z0-9 ]{10,30})/i)?.[1]?.replace(/\s/g, "");

const controller = new InvoiceController([
  bankAccountMatcher(directory),
  templateLocator(directory, ibanOf),
  genericDateParser,
  lineItemReader,
  totalReconciler(purchaseOrders),
]);

const board = new InvoiceBlackboard(await ocr("/scans/2026-12/inv-88213.pdf"));
const { resolved, steps } = await controller.solve(board);

console.log(steps.join(" -> "));
if (resolved) console.log("auto-posted:", Object.fromEntries(board.fields));
else console.log("sent to review queue with partial fields:", Object.fromEntries(board.fields));
```

The order of execution is not written anywhere. On one invoice the bank account matcher runs first, which enables the template locator; on another, the line items come first and the reconciler both recovers the total and matches the PO. Adding a new specialist, say a VAT-number matcher, means writing one object and adding it to the list.

## When to use

- No known algorithm solves the problem directly, and the best sequence of steps depends on intermediate results.
- Several specialized, independently developed components (heuristics, models, lookups) each contribute partial knowledge.
- Intermediate results are uncertain and may be refined, combined, or overturned.
- An approximate answer with a confidence level is acceptable, and you need to decide when to hand off to a human.
- You expect to keep adding or replacing specialists, possibly built by different teams or with different technologies.
- Examples: signal interpretation, sensor fusion, document understanding, diagnosis, planning, and multi-agent AI systems that share a working memory.

## When to not use

- A deterministic algorithm exists. Write it; it will be faster, simpler, and easier to verify.
- The steps always run in the same order. Use [Pipes and Filters](../pipes-and-filters/).
- You only need components to react to events independently, without central scheduling; use an [Event-Driven Architecture](../event-driven-architecture/).
- Results must be exactly reproducible and auditable step by step, and you cannot tolerate data-dependent control flow.
- The knowledge is a flat set of condition-action rules over facts; a [Rules Engine](../rules-engine/) gives you that with less custom code.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Handles problems with no fixed solution strategy | Hard to test: execution order varies with the data |
| Knowledge sources are independent and easy to add | Control strategy is difficult to design and tune |
| Supports partial, uncertain, and competing hypotheses | Weak guarantees: may stop without a good solution |
| Different specialists can use different techniques | Central data store becomes a contention point under concurrency |
| Produces a trace of how a result was reached | Blackboard schema couples every knowledge source to it |
| Supports graceful "good enough" stopping | Often slower than a dedicated algorithm for the same problem |

The central tension is between flexibility and predictability. Opportunistic control is what lets the system solve problems nobody could script in advance, and it is also what makes behavior hard to predict, test, and explain. You buy back some predictability with a deliberate control strategy, a step budget, and a full trace of which knowledge source posted what. If you find yourself writing a control strategy that always picks the same order, you have a pipeline in disguise.

## Implementation notes

- **Design the blackboard schema carefully.** It is the shared contract. Organize it in levels of abstraction (raw input, features, fields, solution) and include confidence and provenance on every entry.
- **Make knowledge sources pure readers and posters.** No hidden state between activations, no calls to each other. That keeps them testable: set up a blackboard, run one source, assert on what it posted.
- **Keep the control strategy explicit and swappable.** Ranking by estimated benefit, by cost, or by the weakest field are different [Strategy](../strategy/) objects; experiment with them.
- **Prevent loops.** Track which sources ran against which revision, as the example does, or a source that posts nothing will be chosen forever.
- **Budget and stop.** Cap steps or time, and define what "good enough" means per field.
- **Handle concurrency deliberately.** Running knowledge sources in parallel needs versioned entries or optimistic checks so that two sources do not overwrite each other's work blindly.
- **Log everything.** The sequence of activations and posts is the explanation for a result, and the most useful debugging tool you will have.

## Known uses

- Hearsay-II, the speech-understanding system developed at Carnegie Mellon University in the 1970s, introduced the architecture.
- HASP/SIAP, described by Nii, interpreted sonar signals to track ocean vessels using a blackboard of hypotheses.
- BB1 and similar frameworks generalized blackboard control for planning and other AI tasks.
- POSA1 presents a speech recognition system as its worked example of the pattern.
- Tuple spaces such as Linda and JavaSpaces apply a related shared-memory coordination model, without the central control component.

## Related patterns

- [Pipes and Filters](../pipes-and-filters/): the fixed-order alternative for problems whose processing sequence is known.
- [Mediator](../mediator/): centralizes interaction between components, but routes calls rather than scheduling specialists over shared state.
- [Observer](../observer/): knowledge sources often watch the blackboard this way, but the control component decides which reaction actually runs.
- [Publish-Subscribe Channel](../publish-subscribe-channel/): decoupled reaction to events, without central scheduling or shared hypotheses.
- [Rules Engine](../rules-engine/): fine-grained condition-action rules with an agenda; a specialized form of the same idea.
- [Strategy](../strategy/): a clean way to make the control component's selection policy swappable.
- [Shared Database](../shared-database/): shared storage for integration, without the control loop.
- [Event-Driven Architecture](../event-driven-architecture/): components react independently to events, with no central scheduler.

## References and further reading

- Frank Buschmann, Regine Meunier, Hans Rohnert, Peter Sommerlad, and Michael Stal, *Pattern-Oriented Software Architecture, Volume 1: A System of Patterns*, Wiley, 1996. The "Blackboard" pattern. <https://www.wiley.com/en-us/Pattern-Oriented+Software+Architecture%2C+Volume+1%2C+A+System+of+Patterns-p-9780471958697>
- Lee D. Erman, Frederick Hayes-Roth, Victor R. Lesser, and D. Raj Reddy, "The Hearsay-II Speech-Understanding System: Integrating Knowledge to Resolve Uncertainty", *ACM Computing Surveys* 12(2), 1980. <https://doi.org/10.1145/356810.356816>
- H. Penny Nii, "Blackboard Systems, Part One: The Blackboard Model of Problem Solving and the Evolution of Blackboard Architectures", *AI Magazine* 7(2), 1986.
- Robert Engelmore and Tony Morgan (editors), *Blackboard Systems*, Addison-Wesley, 1988.
- David Garlan and Mary Shaw, "An Introduction to Software Architecture", Carnegie Mellon University technical report CMU-CS-94-166, 1994. Discusses repositories and blackboards as an architectural style. <https://www.cs.cmu.edu/afs/cs/project/able/www/paper_abstracts/intro_softarch.html>
- Wikipedia, "Blackboard (design pattern)". <https://en.wikipedia.org/wiki/Blackboard_(design_pattern)>
- Wikipedia, "Blackboard system". <https://en.wikipedia.org/wiki/Blackboard_system>
