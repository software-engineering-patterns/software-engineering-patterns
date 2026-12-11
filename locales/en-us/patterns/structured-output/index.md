---
title: Structured Output
slug: structured-output
category: ai-and-ml
kind: pattern
summary: Make a language model return data that conforms to a declared schema, then parse and validate it, so code can consume model output as reliably as an API response.
aliases:
  - JSON Mode
  - Constrained Decoding
  - Schema-Guided Generation
tags:
  - llm
  - json-schema
  - data-extraction
  - validation
related:
  - tool-use
  - guardrails
  - parse-dont-validate
  - few-shot-prompting
  - chain-of-thought-prompting
  - tolerant-reader
  - input-validation
  - design-by-contract
---

# Structured Output

## Summary

Structured Output makes a [large language model](https://en.wikipedia.org/wiki/Large_language_model) (LLM) produce machine-readable data, usually [JSON](https://en.wikipedia.org/wiki/JSON), that matches a schema you declare. Modern model APIs can enforce the schema during generation; you still parse the result into typed values and check the business rules a schema cannot express. The model becomes a component with a contract instead of a source of text you have to scrape.

## Also known as

JSON Mode, Constrained Decoding, Schema-Guided Generation. Vendors use names such as "structured outputs", "response format", and "JSON schema mode". Tool calling (function calling) is a closely related mechanism that also produces schema-shaped arguments.

## Intent

Turn free-form model output into typed data that downstream code can consume without fragile text parsing, and make the shape of that data a reviewed, versioned contract.

## Problem

Your accounts-payable team receives supplier invoices as PDFs and emails. You want a model to extract the supplier, invoice number, dates, currency, line items, and total, so the data can flow into the payment system.

The first version asks the model to "return the fields as JSON". It mostly works. Then the failures start. Sometimes the JSON is wrapped in a Markdown code fence. Sometimes the model adds a friendly sentence before it. One response uses `invoice_no` instead of `invoiceNumber`. Another writes the total as `"1,250.00 EUR"` instead of a number. A long invoice gets cut off mid-array because it hit the token limit, leaving invalid JSON. Each fix is another regular expression or another sentence in the prompt, and each model upgrade breaks something different.

Worse are the outputs that parse fine and are wrong: a due date before the issue date, line items that do not add up to the total, a currency code that does not exist. Text that looks like data is not data until something has checked it.

## Context and forces

- **Code needs exact shapes.** A payment system cannot accept "approximately an object with roughly these keys".
- **Models are trained to be helpful in prose.** Without constraints they add commentary, formatting, and variations in naming.
- **Schemas are a familiar contract.** [JSON Schema](https://json-schema.org/) and type definitions are already how services describe data to each other.
- **Constraints can cost quality.** Tam and colleagues (2024) reported that strict format restrictions can reduce reasoning performance on some tasks.
- **A schema cannot capture every rule.** Cross-field constraints (totals match line items, dates in order) need code.
- **Schema support varies.** Providers support different subsets of JSON Schema, and constrained modes have their own limits on features such as recursion or certain keywords.

## Solution

Declare the output shape once, in code, and use it in three places: to tell the model what to produce, to constrain the generation where the API supports it, and to validate what comes back.

The levels of enforcement, from weakest to strongest:

1. **Prompted format**: describe the schema in the prompt, perhaps with [Few-Shot Prompting](../few-shot-prompting/) examples. Better than nothing; no guarantee.
2. **JSON mode**: the API guarantees syntactically valid JSON, but not your schema.
3. **Schema-constrained decoding**: the API accepts a JSON Schema and restricts token sampling so the output must conform. Under the hood, the schema is compiled into a grammar or state machine, and at each step tokens that would violate it are masked out (Willard and Louf, 2023, describe one such approach based on [regular expressions](https://en.wikipedia.org/wiki/Regular_expression) and [context-free grammars](https://en.wikipedia.org/wiki/Context-free_grammar)).
4. **Tool calling**: define a tool whose input schema is your output shape and require the model to call it. The arguments come back as structured data.

Whatever the level, always finish with a parse step: decode into typed values, apply semantic checks, and reject or repair invalid results. This is [Parse, Don't Validate](../parse-dont-validate/) applied to model output: once data passes the boundary, the rest of your code handles a precise type and never sees raw text.

The participants are:

- **Schema**: the single source of truth, written in a schema library or as JSON Schema, and versioned.
- **Model call**: sends the prompt and, where supported, the schema for constrained decoding.
- **Parser**: turns the response into a typed value or a list of precise errors.
- **Semantic validator**: checks business rules that span fields.
- **Repair policy**: on failure, retry with the errors fed back to the model, fall back to a person, or reject.

## Structure

```mermaid
flowchart LR
    S[Schema in code] --> JS[JSON Schema]
    JS --> C[Model call with response format]
    D[Document] --> C
    C --> R[Raw JSON]
    R --> P[Parse into typed value]
    S --> P
    P -- invalid --> RP{Repair policy}
    P -- valid --> V[Semantic checks]
    V -- fail --> RP
    V -- pass --> O[Typed result to downstream system]
    RP -- retry with errors --> C
    RP -- give up --> H[Manual review queue]
```

One schema produces the JSON Schema sent to the model and also drives the parser, so the two cannot drift apart. The response is parsed, then checked against rules the schema cannot express. Failures go to a repair policy, which can retry once with the specific errors included in the prompt, or send the document to a person.

## Example

An invoice extractor using Zod 4 for the schema, conversion to JSON Schema for the model API, and validation of the response. The model client is a thin interface so the pattern does not depend on one vendor.

```typescript
import { z } from "zod";

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "expected YYYY-MM-DD");

const LineItem = z.object({
  description: z.string().min(1),
  quantity: z.number().positive(),
  unitPriceMinor: z.number().int().describe("Unit price in minor units, for example cents"),
  amountMinor: z.number().int(),
});

const Invoice = z.object({
  supplierName: z.string().min(1),
  invoiceNumber: z.string().min(1),
  issueDate: isoDate,
  dueDate: isoDate.nullable().describe("null if the invoice states no due date"),
  currency: z.enum(["EUR", "USD", "GBP", "CHF"]),
  lineItems: z.array(LineItem).min(1),
  totalMinor: z.number().int().describe("Grand total including tax, in minor units"),
  taxMinor: z.number().int(),
});
type Invoice = z.infer<typeof Invoice>;

interface StructuredModel {
  // Sends a JSON Schema as the required response format; returns the raw JSON text.
  generate(args: { system: string; user: string; schemaName: string; schema: object }): Promise<{ text: string; stopReason: "end" | "max_tokens" }>;
}

type ExtractionResult = { ok: true; invoice: Invoice } | { ok: false; errors: string[] };

function semanticErrors(inv: Invoice): string[] {
  const errors: string[] = [];
  const lineSum = inv.lineItems.reduce((sum, li) => sum + li.amountMinor, 0);
  if (lineSum + inv.taxMinor !== inv.totalMinor) {
    errors.push(`line items (${lineSum}) plus tax (${inv.taxMinor}) do not equal total (${inv.totalMinor})`);
  }
  inv.lineItems.forEach((li, i) => {
    if (Math.round(li.quantity * li.unitPriceMinor) !== li.amountMinor) errors.push(`lineItems[${i}]: quantity times unit price does not equal amount`);
  });
  if (inv.dueDate && inv.dueDate < inv.issueDate) errors.push("dueDate is before issueDate");
  return errors;
}

function parseInvoice(text: string): ExtractionResult {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, errors: ["response is not valid JSON"] };
  }
  const parsed = Invoice.safeParse(json);
  if (!parsed.success) {
    return { ok: false, errors: parsed.error.issues.map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`) };
  }
  const errors = semanticErrors(parsed.data);
  return errors.length ? { ok: false, errors } : { ok: true, invoice: parsed.data };
}

const SYSTEM = `Extract the invoice into the provided schema.
Use amounts in minor units (cents). Use null for fields the document does not state.
Never guess an invoice number or a date that is not printed on the document.`;

export async function extractInvoice(model: StructuredModel, documentText: string, maxAttempts = 2): Promise<ExtractionResult> {
  const schema = z.toJSONSchema(Invoice);
  let user = `<document>\n${documentText}\n</document>`;
  let last: ExtractionResult = { ok: false, errors: ["not attempted"] };

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const response = await model.generate({ system: SYSTEM, user, schemaName: "invoice_v3", schema });
    if (response.stopReason === "max_tokens") {
      return { ok: false, errors: ["response truncated; split the document or raise the token limit"] };
    }
    last = parseInvoice(response.text);
    if (last.ok) return last;
    // Feed the specific problems back once, then give up.
    user += `\n\nYour previous extraction had these problems:\n- ${last.errors.join("\n- ")}\nRe-read the document and correct them.`;
  }
  return last;
}

// Usage
declare const model: StructuredModel;
declare function sendToManualReview(documentId: string, errors: string[]): Promise<void>;
declare function createPayable(invoice: Invoice): Promise<void>;

const documentId = "inv-2026-11-0457";
const result = await extractInvoice(model, "ACME Industrial GmbH\nInvoice 2026-1183\nDate: 2026-11-28 ...");
if (result.ok) await createPayable(result.invoice);
else await sendToManualReview(documentId, result.errors);
```

The Zod schema is the contract: the same object generates the JSON Schema, validates the response, and provides the TypeScript type. Money uses integer minor units, avoiding floating-point rounding and string formats like `"1,250.00 EUR"`. Absent values are explicit `null` rather than omitted keys, which suits strict constrained modes that require every property. The semantic checks catch what no schema can: totals that do not add up. And truncation is detected from the stop reason rather than discovered as a JSON parse error.

## When to use

- Model output feeds code: a database insert, an API call, a workflow decision, a user interface that renders fields.
- You extract data from documents, emails, transcripts, or web pages.
- You classify or score and need the label and confidence as separate, typed fields.
- An evaluator must return machine-readable verdicts, as in [LLM-as-a-Judge](../llm-as-a-judge/).
- An agent's actions are described by arguments, the core of [Tool Use](../tool-use/).

## When to not use

- The output is prose for a person to read, such as an email draft or an explanation. Forcing it into JSON adds escaping problems and no value.
- Heavy reasoning is required and the schema would squeeze it out. Let the model reason first, then produce structured output in a second step or a dedicated field (see [Chain-of-Thought Prompting](../chain-of-thought-prompting/)).
- A single label is all you need and the API offers no schema support. A short enum answer validated against an allow-list is simpler.
- As a safety control. A schema guarantees shape, not truth or appropriateness; content policies belong in [Guardrails](../guardrails/).

## Trade-offs

| Pros | Cons |
| --- | --- |
| Eliminates fragile text scraping and most format errors | Constrained decoding supports only a subset of JSON Schema, varying by provider |
| One schema serves as prompt, constraint, parser, and type | Strict formats can reduce quality on reasoning-heavy tasks |
| Typed results integrate with normal code and tests | Valid shape can hide wrong content; semantic checks are still needed |
| Schema versions make output changes reviewable | Large or deeply nested schemas cost tokens and can slow first responses |
| Explicit nulls and enums reduce invented values | Retries for repair add cost and latency |

The central tension is between control and expressiveness. The tighter the schema, the more reliably code can consume the result, and the less room the model has to express uncertainty, explain, or handle a case you did not anticipate. Leave controlled escape hatches: nullable fields for "not stated", an `unreadable` enum value or a `notes` field for cases that do not fit, and a confidence field when downstream code can act on it. Then validate everything and route what fails to a person.

## Implementation notes

- **Define the schema in code, generate the rest.** Keep one source of truth and derive the JSON Schema for the API, the validator, and the types from it.
- **Prefer explicit nulls over optional fields.** Strict modes often require every property to be present, and `null` forces the model to decide "not stated" instead of silently dropping a key.
- **Order fields thoughtfully.** Models generate fields in order. Put a `reasoning` field before a `decision` field if you want the decision informed by reasoning.
- **Use enums and integer units.** Enumerations prevent invented categories, and integer minor units avoid formatting and rounding problems.
- **Describe fields.** Schema `description` text is part of the prompt; use it to state units, formats, and edge-case rules.
- **Version the schema.** Name it (`invoice_v3`), store the version with each result, and treat changes like API changes. Downstream consumers benefit from [Tolerant Reader](../tolerant-reader/) habits.
- **Test with nasty inputs.** Include documents with missing fields, multiple currencies, rotated scans, and adversarial text that tries to change the output format.

## Known uses

- OpenAI's Structured Outputs feature accepts a JSON Schema and guarantees conforming responses in strict mode.
- Anthropic's Claude API offers structured outputs with JSON Schema, and tool use with input schemas.
- Open-source libraries such as Outlines implement constrained generation for locally hosted models.
- Libraries such as Instructor (Python) and the Vercel AI SDK (TypeScript) wrap model calls with schema-based parsing and validation.
- Inference servers such as llama.cpp support grammar-constrained sampling.

## Related patterns

- [Tool Use](../tool-use/): tool arguments are structured output aimed at an action rather than a data record.
- [Guardrails](../guardrails/): structured output guarantees shape; guardrails check content and policy.
- [Parse, Don't Validate](../parse-dont-validate/): the principle behind turning raw model text into a precise type at the boundary.
- [Few-Shot Prompting](../few-shot-prompting/): examples encourage a format when the API cannot enforce one.
- [Chain-of-Thought Prompting](../chain-of-thought-prompting/): place reasoning before the answer, in a separate field or a separate step.
- [Tolerant Reader](../tolerant-reader/): helps consumers cope as the schema evolves.
- [Input Validation](../input-validation/): model output is untrusted input to the next component and deserves the same treatment.
- [Design by Contract](../design-by-contract/): the schema and semantic checks form the postcondition of the model call.

## References and further reading

- JSON Schema specification and documentation. <https://json-schema.org/>
- Tim Bray (editor), "The JavaScript Object Notation (JSON) Data Interchange Format", RFC 8259, IETF, 2017. <https://www.rfc-editor.org/rfc/rfc8259>
- OpenAI, "Structured Outputs", API documentation. <https://platform.openai.com/docs/guides/structured-outputs>
- OpenAI, "Introducing Structured Outputs in the API", 2024. <https://openai.com/index/introducing-structured-outputs-in-the-api/>
- Anthropic, "Structured outputs", Claude documentation. <https://platform.claude.com/docs/en/build-with-claude/structured-outputs>
- Brandon T. Willard and Rémi Louf, "Efficient Guided Generation for Large Language Models", 2023. <https://arxiv.org/abs/2307.09702>
- Zhi Rui Tam and others, "Let Me Speak Freely? A Study on the Impact of Format Restrictions on Performance of Large Language Models", 2024. <https://arxiv.org/abs/2408.02442>
- Alexis King, "Parse, don't validate", 2019. <https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/>
- Zod documentation. <https://zod.dev/>
