---
title: Golden Hammer
slug: golden-hammer
category: anti-patterns
kind: anti-pattern
summary: A familiar tool or technique is applied to every problem, whether or not it fits, because the team knows it well and has succeeded with it before.
aliases:
  - Law of the instrument
  - Maslow's hammer
tags:
  - technology-choice
  - cognitive-bias
  - architecture
  - team-practices
related:
  - not-invented-here
  - cargo-cult-programming
  - vendor-lock-in
  - reinventing-the-wheel
  - inner-platform-effect
  - boat-anchor
  - spike
  - architecture-decision-record
---

# Golden Hammer

## Summary

A golden hammer is the tool a team reaches for no matter what the job is. It worked brilliantly once, everyone knows it, and so it becomes the answer to every new problem: the relational database that also serves as a queue, a cache, and a search engine; the framework used for a static page; the regular expression used to parse a file format. The tool is usually good. The anti-pattern is in the reflex, which skips the question "what does this problem need?"

## Also known as

The idea predates software. Abraham Kaplan called it "the law of the instrument" in *The Conduct of Inquiry* (1964), and Abraham Maslow gave it its most quoted form in *The Psychology of Science* (1966): "it is tempting, if the only tool you have is a hammer, to treat everything as if it were a nail." That is why you also hear "Maslow's hammer". Brown et al. brought the name Golden Hammer into the software anti-pattern vocabulary in *AntiPatterns* (1998). The underlying [cognitive bias](https://en.wikipedia.org/wiki/Cognitive_bias) is described on Wikipedia under [law of the instrument](https://en.wikipedia.org/wiki/Law_of_the_instrument).

## Symptoms

- **The same answer to different questions.** Every design discussion ends with the same technology, and alternatives are not written down, let alone evaluated.
- **Requirements bent to fit the tool.** "We cannot support that query, the database does not do it well" when the requirement is legitimate and other tools handle it easily.
- **Heroic workarounds.** Large amounts of code exist to make the tool do something it was not designed for: a hand-built job scheduler on top of a relational table, a search engine built from `LIKE` queries, a state machine encoded in build-tool configuration.
- **Expertise that is deep and narrow.** The team knows one product extremely well and has little exposure to anything else. Hiring screens for that product by name.
- **Vendor or framework identity.** The team describes itself by its tool ("we are a Kafka shop") rather than by the problems it solves.
- **Performance and correctness problems at the edges.** The tool works for the common case and fails badly for the cases it was never meant to handle.

## Causes

- **Past success.** A tool that solved a hard problem earns trust, and trust turns into habit. Brown et al. point to exactly this: a team that has invested heavily in one technology and become proficient with it applies it everywhere.
- **Sunk investment.** Licenses, training, and internal tooling make the familiar tool feel free and anything else feel expensive. This overlaps with the [sunk cost](https://en.wikipedia.org/wiki/Sunk_cost) fallacy.
- **Comfort and identity.** Learning a new tool means being a beginner again, in front of colleagues.
- **Organizational incentives.** A platform team measured on adoption of its platform will push it for every use case.
- **Lack of exposure.** If you have never seen a column store, a message broker, or a parser generator, you cannot recognize the problem it solves.
- **Marketing and hype.** A tool that is fashionable becomes the default before anyone checks its fit, which shades into [Cargo Cult Programming](../cargo-cult-programming/).

## Consequences

- **Accidental complexity.** Code that makes a tool do what it was not built for is larger, slower, and more fragile than code using the right tool.
- **Hidden correctness bugs.** The tool handles the cases its designers imagined. Your edge cases fall outside them, often silently.
- **Lock-in.** The more problems you solve with one product, the harder it becomes to change it, which leads toward [Vendor Lock-In](../vendor-lock-in/).
- **Stagnating skills.** The team's knowledge narrows, which makes the next problem look like a nail too.
- **Missed simple solutions.** Sometimes the right tool is no tool: a plain function, a file, a cron job.

Golden hammer is easy to confuse with two neighbors. [Not Invented Here](../not-invented-here/) rejects outside tools in favor of building your own; golden hammer rejects outside tools in favor of the one you already have. They often coexist, because the in-house tool becomes the hammer. [Reinventing the Wheel](../reinventing-the-wheel/) builds something that already exists; a golden hammer frequently forces you to reinvent wheels on top of the wrong tool, as the example shows.

## Example

A team has a reputation for regular expressions. They validate input with them, route requests with them, and extract data from logs with them, mostly successfully. So when finance asks for a bulk order import from a CSV export, regular expressions are the obvious choice.

```typescript
export interface ImportedOrder {
  customer: string;
  sku: string;
  quantity: number;
  unitPriceCents: number;
  orderDate: string;
}

const HEADER = "customer,sku,quantity,unit_price,order_date";
const LINE = /^([^,]*),([A-Z0-9-]+),(\d+),(\d+)\.(\d{2}),(\d{4}-\d{2}-\d{2})$/;

export function importOrders(csv: string): ImportedOrder[] {
  const [header, ...lines] = csv.split("\n");
  if (header.trim() !== HEADER) throw new Error("Unexpected header");

  return lines.filter((line) => line.trim() !== "").map((line, i) => {
    const m = LINE.exec(line);
    if (!m) throw new Error(`Line ${i + 2} is malformed: ${line}`);
    return {
      customer: m[1],
      sku: m[2],
      quantity: Number(m[3]),
      unitPriceCents: Number(m[4]) * 100 + Number(m[5]),
      orderDate: m[6],
    };
  });
}
```

It passes every test the team wrote. Then real exports arrive:

- **`"Smith, Jane",MUG-01,2,15.00,2026-03-01`**: a quoted field containing a comma, which the CSV format allows. The line is rejected.
- **Windows line endings.** Every line ends in `\r`, so the final date group never matches.
- **`"Acme ""Wholesale"" Ltd"`**: an escaped quote inside a quoted field. It matches, and the customer name is stored with the quote characters still in it.
- **A quoted value spanning two lines**, which is also valid CSV. The import splits one record into two broken lines.
- **`2026-02-30`**: matches the date pattern perfectly and is not a date.

Each failure gets a patch, and the pattern grows into an unreadable line of escapes that still misses cases. The real problem is that CSV with quoting has a grammar, documented in [RFC 4180](https://www.rfc-editor.org/rfc/rfc4180), and a grammar with quoted, multi-line fields wants a parser, not a line-by-line pattern. The team's genuine skill with regular expressions is the reason they did not notice.

## Refactored solution

The cure is not to ban the hammer. It is to put a short, honest step between the problem and the tool: describe the problem, list two or three candidate approaches, and choose. For a file format with a specification, the candidates are a well-tested CSV library or a small parser that follows the specification. Either is better than a regular expression. Here is a compact parser, so the example stays self-contained, with domain validation kept separate from parsing.

```typescript
// RFC 4180 style: quoted fields, escaped quotes, CRLF or LF, embedded newlines.
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"' && field === "") {
      quoted = true;
    } else if (ch === ",") {
      row.push(field); field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field); rows.push(row); row = []; field = "";
    } else {
      field += ch;
    }
  }
  if (field !== "" || row.length > 0) { row.push(field); rows.push(row); }
  return rows.filter((r) => !(r.length === 1 && r[0] === ""));
}

function parseCents(value: string): number {
  const m = /^(\d+)(?:\.(\d{1,2}))?$/.exec(value.trim()); // a regex is the right tool here
  if (!m) throw new Error(`Invalid price: ${value}`);
  return Number(m[1]) * 100 + Number((m[2] ?? "0").padEnd(2, "0"));
}

function parseIsoDate(value: string): string {
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new Error(`Invalid date: ${value}`);
  }
  return value;
}

export function importOrders(csv: string): ImportedOrder[] {
  const [header, ...records] = parseCsv(csv);
  if (header?.join(",") !== HEADER) throw new Error("Unexpected header");

  return records.map(([customer, sku, quantity, price, date], i) => {
    if (date === undefined) throw new Error(`Record ${i + 1} has too few fields`);
    const qty = Number(quantity);
    if (!Number.isInteger(qty) || qty <= 0) throw new Error(`Record ${i + 1}: bad quantity`);
    return { customer, sku, quantity: qty, unitPriceCents: parseCents(price), orderDate: parseIsoDate(date) };
  });
}

// Usage
const sample = 'customer,sku,quantity,unit_price,order_date\r\n"Smith, Jane",MUG-01,2,15.00,2026-03-01\r\n';
console.assert(importOrders(sample)[0].customer === "Smith, Jane");
```

Notice that a regular expression survives, inside `parseCents`, where the input really is a simple regular pattern. Escaping the golden hammer does not mean abandoning a good tool; it means using it where it fits. Date validation moved to the date API, which knows February has no 30th day. Each tool does what it is good at.

At the architecture level, the same discipline looks like this:

1. **Write the problem down before the solution.** What are the access patterns, the consistency needs, the volumes, the failure modes?
2. **Name at least two alternatives,** including "use what we have" and "use nothing". Record the choice and the rejected options in an [Architecture Decision Record](../architecture-decision-record/).
3. **Run a time-boxed [Spike](../spike/)** when the unfamiliar option looks promising, so the decision rests on evidence instead of comfort.
4. **Broaden the team's exposure.** Reading groups, rotation between teams, and small internal experiments make the next unfamiliar problem recognizable.
5. **Accept a little diversity, not chaos.** [Polyglot Persistence](../polyglot-persistence/) is the deliberate version of "different stores for different needs". The opposite failure, a new tool for every problem, carries its own operational cost.

## When to use

Standardizing on a familiar tool is often the right decision, as long as it is a decision:

- **Small teams with limited operational capacity.** Running one database well beats running four badly. A boring, well-understood stack is a real advantage.
- **When the fit is good enough and the gap is small.** If the familiar tool handles 95 percent of the need cleanly and the remaining 5 percent is cheap to handle, switching is rarely worth it.
- **Prototypes and spikes.** Use what you know to learn fast; revisit the choice if the prototype survives.
- **Deliberate platform standardization.** An organization may choose a short list of supported technologies to reduce operational burden, with an explicit exception process.

## When to not use

- **When you are writing workaround code to make the tool fit.** That code is the cost of the hammer, and it grows.
- **When the problem has a well-known specialized solution.** Parsing, search, scheduling, time zones, cryptography, and money arithmetic are all areas where the right tool exists and the wrong one fails subtly.
- **When correctness failures appear at the edges.** Edge-case bugs that keep recurring in one area usually mean the tool does not model the problem.
- **When the tool's limits shape the product.** If you are saying no to reasonable requirements because of the tool, the tool is making product decisions.
- **When the choice was never discussed.** If nobody can explain why this tool fits this problem, it is a reflex, not a decision.

## Related patterns

- [Not Invented Here](../not-invented-here/): rejecting outside solutions in favor of building your own; often feeds a golden hammer.
- [Cargo Cult Programming](../cargo-cult-programming/): adopting tools and rituals without understanding why they work.
- [Vendor Lock-In](../vendor-lock-in/): the dependency that deepens as one product is used for everything.
- [Reinventing the Wheel](../reinventing-the-wheel/): the workaround code a golden hammer forces you to write.
- [Inner-Platform Effect](../inner-platform-effect/): building a poor copy of a platform inside the familiar tool.
- [Boat Anchor](../boat-anchor/): a tool adopted and kept despite being useless; a golden hammer is used too much, a boat anchor not at all.
- [Spike](../spike/): a cheap way to evaluate an unfamiliar option before deciding.
- [Architecture Decision Record](../architecture-decision-record/): records the alternatives considered, which keeps decisions honest.

## References and further reading

- William J. Brown, Raphael C. Malveau, Hays W. McCormick III, and Thomas J. Mowbray, *AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*, Wiley, 1998. The software anti-pattern description of Golden Hammer. <https://www.wiley.com/en-us/shop/general-introductory-computer-science/antipatterns-refactoring-software-architectures-and-projects-in-crisis-p-9780471197133>
- Abraham H. Maslow, *The Psychology of Science: A Reconnaissance*, Harper & Row, 1966. The source of the hammer and nail line.
- Abraham Kaplan, *The Conduct of Inquiry: Methodology for Behavioral Science*, Chandler, 1964. The earlier "law of the instrument".
- Y. Shafranovich, "Common Format and MIME Type for Comma-Separated Values (CSV) Files", RFC 4180, 2005. <https://www.rfc-editor.org/rfc/rfc4180>
- Michael T. Nygard, "Documenting Architecture Decisions", Cognitect blog, 2011. The original proposal for architecture decision records.
- Neal Ford, Mark Richards, Pramod Sadalage, and Zhamak Dehghani, *Software Architecture: The Hard Parts*, O'Reilly, 2021. Trade-off analysis as the core architectural skill.
- Martin Fowler, "Polyglot Persistence", martinfowler.com, 2011. <https://martinfowler.com/bliki/PolyglotPersistence.html>
- Wikipedia, "Law of the instrument". <https://en.wikipedia.org/wiki/Law_of_the_instrument>
