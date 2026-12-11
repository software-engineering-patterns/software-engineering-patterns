# Conventions

The spec is the source of truth for every pattern page. Subagents and humans
follow it exactly. Where a page disagrees with the spec, fix the page or change
the spec on purpose.

## Files

- One directory per entry: `locales/en-us/patterns/<slug>/`.
- `index.md` holds the content.
- `README.md` is a relative symlink to `index.md` (`ln -s index.md README.md`).
- `.locale-peer-id` holds 32 lowercase hexadecimal characters then a newline,
  unique per entry, never reused, never changed once written.
- Slugs are lowercase kebab-case from the title. When two entries share a
  title, the later one gets a suffix (`reflection-architecture`,
  `reflection-agent`). The catalog in [patterns.tsv](patterns.tsv) is the
  authority for slug, title, category, and kind.

## Front matter

Every `index.md` starts with YAML front matter:

```yaml
---
title: Circuit Breaker
slug: circuit-breaker
category: resilience
kind: pattern
summary: One plain sentence that says what this is.
aliases:
  - Breaker
tags:
  - fault-tolerance
  - distributed-systems
related:
  - retry
  - timeout
---
```

- `kind` is one of `pattern`, `principle`, `anti-pattern`, `code-smell`, `refactoring`.
- `related` lists catalog slugs only (check `spec/patterns.tsv`), 3 to 8 of them.
- `aliases` may be an empty list: `aliases: []`.

## Body by kind

The first heading is `# <Title>`. Sections appear in exactly this order.
Required sections are marked; the rest appear when they add real substance.

Every kind has `## When to use` and `## When to not use` sections, each a
bullet list of concrete situations, with those exact headings.

### pattern

1. `## Summary` (required): two or three sentences.
2. `## Also known as` (when aliases exist)
3. `## Intent` (required)
4. `## Problem` (required): a concrete situation, not an abstraction.
5. `## Context and forces` (required): the competing pressures, as a list.
6. `## Solution` (required): the core idea, then its participants.
7. `## Structure` (required): a Mermaid diagram in a ```mermaid fence, then a short walk-through.
8. `## Example` (required): TypeScript, see the code rules below.
9. `## When to use` (required): bullet list.
10. `## When to not use` (required): bullet list.
11. `## Trade-offs` (required): a Pros/Cons table, then a paragraph on the central tension.
12. `## Implementation notes`: pitfalls, variations, testing tips.
13. `## Known uses`: real frameworks, products, or systems; only verifiable ones.
14. `## Related patterns` (required): bullet list of links with one line on the relationship.
15. `## References and further reading` (required)

### principle

Summary, Statement, Origin, Explanation, Example, When to use, When to not use,
Applying the principle, Misapplication and limits, Trade-offs, Related patterns,
References and further reading.

### anti-pattern

Summary, Also known as, Symptoms, Causes, Consequences, Example,
Refactored solution (with code), When to use (the narrow situations where the
anti-pattern is an acceptable, deliberate choice), When to not use, Related
patterns, References and further reading.

### code-smell

Summary, Symptoms, Why it hurts, Causes, Example, Refactorings that help
(linking to refactoring pages), When to use (when tolerating the smell is a
reasonable choice), When to not use (when it must be fixed), Related patterns,
References and further reading.

### refactoring

Summary, Motivation, Mechanics (numbered steps), Example (before and after
code), When to use, When to not use, Inverse refactoring (when one exists),
Related patterns, References and further reading.

## Length

In depth: roughly 1,500 to 2,500 words per page. Go deeper on problem,
example, and trade-offs with real substance rather than padding.

## Code

- TypeScript, strict mode, modern syntax (ES2022 or later), no framework unless
  the pattern is about one (for example React for UI component patterns).
- A complete, realistic, runnable-looking example from a believable domain
  (orders, payments, inventory, scheduling), not `Foo` and `Bar`.
- Show the usage, not only the definition. Keep comments brief.
- For patterns that span infrastructure (queues, deployments), show the
  application-side TypeScript and describe the infrastructure in prose.

## Links and citations

- Link key concepts to English Wikipedia on first mention, once per page,
  using real article URLs, for example
  `[idempotence](https://en.wikipedia.org/wiki/Idempotence)`.
- No links inside headings or code.
- Link related entries with relative links: `[Retry](../retry/)`.
- `## References and further reading` cites real works by author, title,
  publisher, and year, with a URL where an authoritative one exists
  (publisher page, official docs, paper DOI, martinfowler.com,
  learn.microsoft.com, microservices.io, the Wikipedia article for the
  pattern). Extensive: aim for 5 to 10 entries.
- Never fabricate a work, author, quote, or URL. When unsure of a URL, cite the
  work without one.

## Style

- American English (organization, behavior, center, license, analog, canceled,
  modeled). Keep proper nouns and titles of works unchanged.
- Write for a colleague: warm, direct, plain, opinionated, practical. Address
  the reader as "you". Lead with the point.
- Define terms and expand acronyms on first use.
- Vendor-neutral: name products only as factual examples.
- No em-dashes (U+2014). Use a comma, colon, parentheses, or two sentences.
  En-dashes only in numeric ranges.
- No stock phrasing: no "not only ... but also", "but also", "load-bearing",
  "It's important to note", "In today's fast-paced world", "delve",
  "it's not just X, it's Y".
