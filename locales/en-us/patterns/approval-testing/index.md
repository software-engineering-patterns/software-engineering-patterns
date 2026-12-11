---
title: Approval Testing
slug: approval-testing
category: testing
kind: pattern
summary: Verify a whole output against a previously approved copy stored beside the test, and let a human approve changes by reviewing a diff instead of writing assertions.
aliases:
  - Golden Master Testing
  - Snapshot Testing
tags:
  - regression-testing
  - legacy-code
  - test-oracle
  - unit-testing
related:
  - characterization-test
  - custom-assertion
  - parameterized-test
  - property-based-testing
  - humble-object
  - test-driven-development
  - mutation-testing
---

# Approval Testing

## Summary

In an approval test, you do not write the expected value into the test. The test turns the result into text (or an image), saves it as a "received" file, and compares it with an "approved" file kept in version control. If they match, the test passes. If they differ, the tool shows you a diff, and you either fix the code or approve the new output by promoting the received file. Llewellyn Falco's ApprovalTests libraries popularized the approach; snapshot testing in Jest and Vitest is a close cousin.

## Also known as

Golden Master Testing, especially when the approved file captures the output of a legacy system. Snapshot Testing, the name most JavaScript developers know, although snapshot tools differ in one important detail covered below.

## Intent

Make it cheap to check complex, structured output by letting a human judge a rendered result once, storing that judgment, and having the machine compare every later run against it.

## Problem

Your logistics service prints packing slips. A slip has a header with the warehouse and order, a table of items grouped by bin with quantities and weights, hazard notices for batteries and aerosols, a customs section for international orders, and totals. You need to change the grouping logic, and you want tests.

Writing assertions for this is miserable. A thorough test would check dozens of facts: that the second line has the order number, that the batteries line is followed by the right notice, that the totals line rounds to one decimal. Each assertion picks out a fragment, so the test is long, brittle about the wrong things (exact line numbers), and blind to everything it does not mention. A stray duplicated line would pass. Worse, when the format changes on purpose, you have to rewrite every fragment assertion by hand.

Meanwhile, the question you actually care about, "does this slip look right?", is one a person answers in seconds by looking at it.

## Context and forces

- **Output is large and structured.** Reports, documents, rendered HTML, serialized API responses, and log transcripts are hard to describe with a handful of equality checks.
- **Humans judge correctness well by eye.** Seeing the whole output reveals errors that fragment assertions miss.
- **Expected values are tedious to type.** Copying a 60-line report into a test literal is slow and error-prone.
- **Intended changes must be cheap.** When the format changes deliberately, updating the expectation should take one action, not an afternoon.
- **Unintended changes must be loud.** Anything that moves in the output should fail the test with a readable diff.
- **Some output is unstable.** Timestamps, generated IDs, and unordered collections change between runs and must be normalized.

## Solution

Separate the test into three parts: producing output, comparing it, and approving it.

1. **Produce.** The test calls the code and converts the result into a stable, human-readable form: plain text, pretty-printed JSON, or an image. Design this rendering for review, because people will read it in diffs.
2. **Scrub.** Replace unstable values (timestamps, UUIDs, temporary paths) with placeholders, so the output is deterministic.
3. **Compare.** Write the output to a `*.received.*` file and compare it with the `*.approved.*` file stored next to the test. Equal means pass; the received file is deleted.
4. **Report.** On a mismatch, fail the test and open a [diff](https://en.wikipedia.org/wiki/Diff) between received and approved, in a terminal or a diff tool.
5. **Approve.** If the new output is correct, the developer renames or copies the received file over the approved one and commits it. The approved file now records the new expectation, and code review sees the change as a readable diff.

The participants are:

- **System under test**: the code that produces the output.
- **Printer**: renders the result as stable, reviewable text.
- **Scrubber**: replaces nondeterministic values.
- **Approver**: compares received and approved files.
- **Reporter**: shows the difference to a human.
- **Approved file**: the stored [test oracle](https://en.wikipedia.org/wiki/Test_oracle), in version control.

**Approval testing versus snapshot testing.** The mechanism is the same, but the default differs. ApprovalTests fails the first time a test runs, because no approved file exists: someone must look at the output and approve it. Jest and Vitest snapshot testing write the snapshot automatically on first run and pass. That default is convenient and dangerous, because nothing forces anyone to read what was recorded. Whichever tool you use, adopt the approval discipline: review every new or changed snapshot as carefully as code.

**Approval testing versus characterization testing.** A [Characterization Test](../characterization-test/) is a purpose: record what legacy code does today. Approval testing is a mechanism, and works for new code too, where the first approval is a real act of judgment. Approval tools happen to be an excellent way to write characterization tests for large outputs.

## Structure

```mermaid
flowchart LR
    SUT["System under test"] --> Printer["Printer and scrubber"]
    Printer --> Received["slip.received.txt"]
    Approved["slip.approved.txt (in git)"] --> Compare{"Equal?"}
    Received --> Compare
    Compare -->|yes| Pass["Pass, delete received"]
    Compare -->|no| Reporter["Fail and show diff"]
    Reporter --> Human["Developer reviews"]
    Human -->|"output is right"| Approve["Copy received over approved, commit"]
    Human -->|"output is wrong"| Fix["Fix the code"]
```

The approved file is the only expectation. A human writes it once, through approval, and the machine enforces it from then on. The received file is transient: it exists only while a test is failing, and it is usually ignored by version control.

## Example

A minimal approval helper shows the mechanics. Libraries such as ApprovalTests for Node.js add diff-tool reporters, combination helpers, and conventions, but the core is short.

```typescript
// approvals.ts
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { expect } from "vitest";

export type Scrubber = (text: string) => string;

export const scrubIsoTimestamps: Scrubber = (text) =>
  text.replace(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z/g, "<timestamp>");

export const scrubUuids: Scrubber = (text) => {
  const seen = new Map<string, string>();
  return text.replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, (id) => {
    if (!seen.has(id)) seen.set(id, `<uuid_${seen.size + 1}>`);
    return seen.get(id)!;
  });
};

export function verify(testDir: string, name: string, output: string, scrubbers: Scrubber[] = []): void {
  const dir = path.join(testDir, "approved");
  mkdirSync(dir, { recursive: true });
  const approvedPath = path.join(dir, `${name}.approved.txt`);
  const receivedPath = path.join(dir, `${name}.received.txt`);
  const received = scrubbers.reduce((text, scrub) => scrub(text), output).replace(/\r\n/g, "\n");
  const approved = existsSync(approvedPath) ? readFileSync(approvedPath, "utf8") : "";

  if (received === approved) {
    rmSync(receivedPath, { force: true });
    return;
  }
  writeFileSync(receivedPath, received);
  // Shows a line diff in the test output. To approve: mv the .received.txt file over the .approved.txt file.
  expect(received, `Not approved. Review ${receivedPath}`).toBe(approved);
}
```

The printer turns the domain result into text designed for review. Here the slip renderer already produces text; for a JSON API, pretty-printing with sorted keys plays the same role.

```typescript
// packing-slip.approval.test.ts
import { describe, it } from "vitest";
import { verify, scrubIsoTimestamps, scrubUuids } from "./approvals.js";
import { renderPackingSlip, type Shipment } from "./packing-slip.js";

const here = import.meta.dirname;

const shipment: Shipment = {
  shipmentId: "3f2b8c1e-9a4d-4f7e-8b21-0c5d7e9f1a23",
  orderNumber: "SO-20931",
  warehouse: "Reno NV-2",
  printedAt: new Date(),
  destination: { country: "CA", postalCode: "M5V 2T6" },
  items: [
    { sku: "LAMP-OAK", description: "Oak desk lamp", bin: "C-14", quantity: 1, unitWeightKg: 2.35, hazard: null },
    { sku: "BATT-AA8", description: "AA batteries, 8 pack", bin: "A-02", quantity: 3, unitWeightKg: 0.19, hazard: "lithium" },
    { sku: "BULB-E26", description: "LED bulb E26", bin: "A-02", quantity: 2, unitWeightKg: 0.06, hazard: null },
  ],
};

describe("renderPackingSlip", () => {
  it("prints an international slip with hazard and customs sections", () => {
    verify(here, "international-slip", renderPackingSlip(shipment), [scrubIsoTimestamps, scrubUuids]);
  });
});
```

The first run fails, because `international-slip.approved.txt` does not exist. You open the received file and read it as a warehouse picker would.

```text
PACKING SLIP  SO-20931
Shipment <uuid_1>  printed <timestamp>
From: Reno NV-2   To: CA M5V 2T6

BIN A-02
  BATT-AA8  AA batteries, 8 pack     x3   0.57 kg  [LITHIUM]
  BULB-E26  LED bulb E26             x2   0.12 kg
BIN C-14
  LAMP-OAK  Oak desk lamp            x1   2.35 kg

Total weight: 3.0 kg
Hazard notice: contains lithium batteries. Do not ship by air without UN3481 label.
Customs: 3 lines, commercial invoice required.
```

It looks right, so you rename it to `.approved.txt` and commit. Later, when someone changes the bin grouping, the test fails with a diff that shows exactly which lines moved. If the change was intended, approving it is one rename, and the reviewer sees the new slip in the pull request.

**Combination approvals** stretch this further. Instead of one input, render a table of outputs for every combination of a few input values (domestic and international, with and without hazards, one item and many) into a single approved file. ApprovalTests provides helpers for this; a pair of nested loops does the same with the `verify` above. One file then documents dozens of cases, which is a cheap way to characterize the input space of legacy code.

## When to use

- The output is large, textual, or visual: reports, documents, emails, rendered components, serialized API payloads, generated code.
- A person can judge correctness by looking at the output more easily than by listing facts about it.
- You are characterizing legacy code and want to capture many outputs quickly.
- The output format changes deliberately from time to time, and updating expectations by hand would be costly.
- Reviewers benefit from seeing a diff of the actual output in pull requests.

## When to not use

- The result is a single number or a small value. A plain assertion is clearer.
- The output is not deterministic and cannot be scrubbed into a stable form.
- The team approves changes without reading them. Then the approved files become a rubber stamp and the tests prove nothing. Snapshot tools that auto-record on first run make this failure especially easy.
- You care about a specific rule more than a whole rendering (for example, "the total equals the sum of the lines"). State the rule with a [Custom Assertion](../custom-assertion/) or a [property](../property-based-testing/).
- The output is huge and changes with every feature. Diffs too large to review train people to approve blindly; narrow the printer to the part under test.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Checks the whole output, catching changes no fragment assertion would | Every intended change to the output means re-approving files |
| Tests are short; the expectation lives in a readable file | Approval quality depends entirely on reviewer attention |
| Updating expectations is one rename, reviewed as a diff | Unstable values need scrubbers, and missing one causes flaky tests |
| Excellent for characterizing legacy output quickly | A failing test says "something changed", not which rule broke |
| Approved files double as documentation of real outputs | Approved files can drift into thousands of lines nobody reads |

The central tension is between breadth and intent. An approval test checks everything at once, which is why it catches surprises; it also asserts nothing in particular, which is why its failures need human interpretation and why it can lock in mistakes. Keep printers focused on what the test is about, keep approved files small enough to read, and pair approval tests with a few intent-revealing assertions for the rules that matter most.

## Implementation notes

- **Design the printer for diffs.** One fact per line, stable ordering, aligned columns, and no incidental noise. A good printer makes a failing diff self-explanatory.
- **Scrub consistently.** Map each distinct ID to a numbered placeholder, as `scrubUuids` does, so relationships between IDs remain visible.
- **Ignore received files in git.** Add `*.received.*` to `.gitignore` so they never get committed by accident.
- **Normalize line endings and encodings.** Otherwise Windows and Unix machines disagree about identical output.
- **Prefer one approved file per scenario.** Smaller files produce clearer diffs and let you see at a glance which scenario changed.
- **Treat approval as code review.** Snapshot updates in a pull request deserve the same scrutiny as code; tools like `vitest -u` or `jest -u` accept everything at once, so use them only after reading the diffs.
- **Separate rendering from logic.** A [Humble Object](../humble-object/) boundary keeps formatting in one place that is easy to approve, while business rules get conventional tests.

## Known uses

- ApprovalTests, created by Llewellyn Falco, is available for Java, C#, Python, C++, Node.js, and other platforms.
- Verify, a .NET snapshot library, uses received and verified files in the same style.
- Jest and Vitest snapshot testing (`toMatchSnapshot`, `toMatchInlineSnapshot`, and Vitest's `toMatchFileSnapshot`) apply the idea to JavaScript and TypeScript, with automatic recording.
- Insta provides snapshot testing for Rust with an interactive review command.
- TextTest compares program text output and logs against accepted versions for acceptance testing.

## Related patterns

- [Characterization Test](../characterization-test/): the purpose approval testing most often serves in legacy code.
- [Custom Assertion](../custom-assertion/): states a specific rule; complements approval tests that check whole outputs.
- [Parameterized Test](../parameterized-test/): a table of inputs; combination approvals put all the outputs in one file.
- [Property-Based Testing](../property-based-testing/): checks general rules over generated inputs rather than specific recorded outputs.
- [Humble Object](../humble-object/): isolates presentation so it can be approved separately from logic.
- [Test-Driven Development](../test-driven-development/): approval tests can drive design too, by approving the first correct output.
- [Mutation Testing](../mutation-testing/): checks whether approved outputs are sensitive to the logic you care about.

## References and further reading

- ApprovalTests project site, including docs and resources by Llewellyn Falco and contributors. <https://approvaltests.com/>
- ApprovalTests for Node.js. <https://github.com/approvals/Approvals.NodeJS>
- Jest documentation, "Snapshot Testing". <https://jestjs.io/docs/snapshot-testing>
- Vitest documentation, "Snapshot". <https://vitest.dev/guide/snapshot>
- Verify (.NET snapshot testing). <https://github.com/VerifyTests/Verify>
- Michael C. Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004. <https://www.informit.com/store/working-effectively-with-legacy-code-9780131177055>
- Emily Bache, Gilded Rose Refactoring Kata, which includes approval-test starting points in several languages. <https://github.com/emilybache/GildedRose-Refactoring-Kata>
- TextTest. <https://texttest.org/>
- Wikipedia, "Test oracle". <https://en.wikipedia.org/wiki/Test_oracle>
