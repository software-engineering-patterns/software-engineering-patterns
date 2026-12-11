---
title: Robustness Principle
slug: robustness-principle
category: principles
kind: principle
summary: Be conservative in what you send and liberal in what you accept, while knowing exactly where tolerance turns into a liability.
aliases:
  - Postel's Law
  - Postel's Principle
tags:
  - protocols
  - interoperability
  - api-design
  - integration
related:
  - tolerant-reader
  - fail-fast
  - input-validation
  - parse-dont-validate
  - consumer-driven-contracts
  - api-versioning
  - anti-corruption-layer
  - principle-of-least-astonishment
---

# Robustness Principle

## Summary

The Robustness Principle, often called Postel's Law, advises that a system should be strict about what it produces and tolerant of what it receives. It was written for network protocols, where independently built implementations must work together despite small misreadings of the specification. It helped the early internet grow, and decades of experience have also shown its cost: tolerance that never ends lets errors become permanent. Today's best practice keeps the first half without reservation and applies the second half deliberately.

## Statement

Jon Postel wrote in RFC 761, the 1980 specification of the Transmission Control Protocol (TCP):

> TCP implementations should follow a general principle of robustness: be conservative in what you do, be liberal in what you accept from others.

RFC 1122 (1989), the requirements for internet hosts, restated it as "Be liberal in what you accept, and conservative in what you send" and added that software should be written to cope with every conceivable error, while assuming that the network is full of malevolent entities sending packets designed to have the worst possible effect.

## Origin

[Jon Postel](https://en.wikipedia.org/wiki/Jon_Postel) edited many of the early internet protocol specifications. In that era, specifications were short, written in English, and implemented by different teams on very different machines. Ambiguities were inevitable. If every implementation rejected anything slightly unusual, two correct-in-spirit implementations might refuse to talk to each other. Tolerance let the network work while the specifications matured.

The principle spread far beyond TCP: to email, to HTTP, and above all to web browsers, which famously render broken HTML rather than refusing it. That last example also became the main exhibit in the case against the principle. Because browsers accepted malformed markup, authors produced it, and every new browser had to reproduce the error handling of the dominant one. The HTML5 specification eventually standardized exactly how to parse broken documents, turning years of accidental tolerance into thousands of lines of required behavior.

Eric Allman, the author of sendmail, revisited the principle in "The Robustness Principle Reconsidered" (*ACM Queue*, 2011), describing how liberal acceptance had made email both interoperable and a security headache. In 2023, the Internet Architecture Board published RFC 9413, "Maintaining Robust Protocols", by Martin Thomson and David Schinazi. It argues that tolerating deviations lets them accumulate until they become de facto requirements, and that protocol maintainers should instead actively maintain specifications and implementations, fixing deviations rather than absorbing them.

## Explanation

The two halves of the principle have very different risk profiles.

**Be conservative in what you send.** This half is uncontroversial. Emit exactly what the specification or contract says: well-formed messages, canonical encodings, no optional fields that other parties might misread, no undocumented extensions. Every peer, including the strictest one, can handle your output.

**Be liberal in what you accept.** This half is where judgment comes in. Some tolerance is clearly good: ignoring unknown fields in a JSON payload so the sender can add features without breaking you, accepting both `true` and `"true"` from a partner you cannot fix, or treating header names case-insensitively as the specification says. This is the idea behind the [Tolerant Reader](../tolerant-reader/) pattern.

Other tolerance is dangerous:

- **Guessing at ambiguous input.** If an amount arrives as `"1,234"`, is that one thousand two hundred thirty-four or one point two three four? Guessing creates silent data corruption.
- **Security-relevant leniency.** When two components parse the same input differently, attackers exploit the difference. HTTP request smuggling exploits disagreements between proxies and servers about message length; many injection attacks exploit lenient parsers.
- **Entrenching bugs.** If your service quietly accepts a partner's malformed timestamps, the partner never learns. A year later, a dozen partners send malformed timestamps, and your "tolerance" is now an undocumented part of the protocol.

The modern reading, following RFC 9413, is: be tolerant of things the contract explicitly allows to vary (extensions, unknown fields, ordering), be strict about things that affect meaning, and make every tolerated deviation visible so it can be fixed at the source.

## Example

An order management service receives order webhooks from several sales channels. Some channels send slightly different payloads. Here is a parser that applies the principle with judgment.

```typescript
interface Order {
  readonly orderId: string;
  readonly currency: "USD" | "EUR" | "GBP";
  readonly totalCents: number;
  readonly placedAt: Date;
}

type ParseResult =
  | { ok: true; order: Order; deviations: string[] }
  | { ok: false; errors: string[] };

const CURRENCIES = new Set(["USD", "EUR", "GBP"]);

export function parseOrderWebhook(raw: unknown): ParseResult {
  const errors: string[] = [];
  const deviations: string[] = [];

  if (typeof raw !== "object" || raw === null) return { ok: false, errors: ["payload is not an object"] };
  const body = raw as Record<string, unknown>;
  // Liberal: unknown fields are ignored, so senders can add new ones safely.

  const orderId = body.order_id;
  if (typeof orderId !== "string" || orderId.trim() === "") errors.push("order_id must be a non-empty string");

  // Liberal where meaning is unambiguous: currency case and whitespace.
  let currency = body.currency;
  if (typeof currency === "string" && currency !== currency.trim().toUpperCase()) {
    deviations.push(`currency "${currency}" normalized`);
    currency = currency.trim().toUpperCase();
  }
  if (typeof currency !== "string" || !CURRENCIES.has(currency)) errors.push(`unsupported currency: ${String(body.currency)}`);

  // Strict where meaning is ambiguous: amounts must be integer cents, never "12,50" or 12.5.
  const total = body.total_cents;
  if (typeof total !== "number" || !Number.isSafeInteger(total) || total < 0) {
    errors.push(`total_cents must be a non-negative integer, got ${JSON.stringify(total)}`);
  }

  // Strict: timestamps must carry an explicit offset; a bare local time is a guess.
  const placedAtRaw = body.placed_at;
  const hasOffset = typeof placedAtRaw === "string" && /(Z|[+-]\d{2}:\d{2})$/.test(placedAtRaw);
  const placedAt = hasOffset ? new Date(placedAtRaw) : new Date(Number.NaN);
  if (Number.isNaN(placedAt.getTime())) errors.push("placed_at must be an ISO 8601 timestamp with offset");

  if (errors.length > 0) return { ok: false, errors };
  return {
    ok: true,
    order: { orderId: orderId as string, currency: currency as Order["currency"], totalCents: total as number, placedAt },
    deviations,
  };
}

// Conservative in what we send: one canonical shape, always.
export function serializeOrderEvent(order: Order): string {
  return JSON.stringify({
    order_id: order.orderId,
    currency: order.currency,
    total_cents: order.totalCents,
    placed_at: order.placedAt.toISOString(),
  });
}

// Usage in the webhook handler.
declare const metrics: { increment(name: string, tags: Record<string, string>): void };

export function handleWebhook(channel: string, raw: unknown): { status: number; body: unknown } {
  const result = parseOrderWebhook(raw);
  if (!result.ok) {
    return { status: 422, body: { errors: result.errors } }; // tell the sender exactly what is wrong
  }
  for (const d of result.deviations) {
    metrics.increment("webhook.deviation", { channel, kind: d.split(" ")[0] ?? "unknown" });
  }
  return { status: 202, body: { accepted: result.order.orderId } };
}
```

The parser ignores unknown fields and normalizes currency case, because neither changes the meaning of the order. It rejects ambiguous amounts and timestamps without an offset, because guessing would risk charging the wrong amount or booking the wrong day. It reports every tolerated deviation as a metric per channel, so the integration team can ask the channel to fix its payloads. And it serializes outgoing events in one canonical form.

## When to use

- Interoperating with many independent implementations you do not control, such as public protocols, partner integrations, and file formats.
- Consuming evolving APIs, where ignoring unknown fields lets providers add features without coordinated releases.
- Producing output of any kind: being conservative in what you send is nearly always right.
- Reading user-entered data where small, unambiguous variations (surrounding whitespace, letter case in codes) are common.
- Migrations where old and new formats must coexist for a while.

## When to not use

- Security-sensitive parsing: authentication tokens, signatures, request framing, and anything where two parsers might disagree.
- Ambiguous values whose interpretation changes meaning: money, dates, units, identifiers.
- Internal services owned by the same organization, where fixing the sender is cheaper than tolerating it forever. Prefer [Fail Fast](../fail-fast/) and [Consumer-Driven Contracts](../consumer-driven-contracts/).
- New protocols and formats, where strictness from day one prevents bad habits from ever forming.
- When nobody will see the deviations. Silent tolerance with no reporting is how bugs become standards.

## Applying the principle

1. **Separate extension points from meaning.** Decide in advance which parts of a message may vary (unknown fields, optional sections, ordering) and which must be exact (types, units, required fields).
2. **Parse at the boundary into strict types.** Accept loosely at the edge, then convert into a precise internal type, as in [Parse, Don't Validate](../parse-dont-validate/). Code behind the boundary never sees the loose form.
3. **Normalize, do not guess.** Trimming whitespace is normalization. Choosing a time zone for a bare timestamp is guessing.
4. **Make tolerance observable.** Log or count each accepted deviation with the source, and review the numbers.
5. **Push fixes upstream.** Use the numbers to get senders to fix their output, then tighten the parser. RFC 9413 calls this active maintenance.
6. **Emit canonical output** and test it against a strict validator or schema.

## Misapplication and limits

The principle is easy to misread as "accept anything". That reading creates systems where every bug in every sender becomes a permanent requirement on every receiver. Browsers spent years reverse-engineering each other's error recovery for exactly this reason.

It also conflicts with security. When a lenient component sits in front of a strict one, or two lenient components interpret input differently, attackers can craft messages that each component reads differently. Strict, single, well-specified parsing is a security control, which is why [Input Validation](../input-validation/) favors allowlists over tolerance.

Finally, tolerance hides failures from the people who could fix them. A sender whose malformed messages are silently accepted has no reason to change. Pair any tolerance with visible feedback.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Interoperates with imperfect implementations | Lets errors spread and become de facto standards |
| Lets senders evolve without breaking receivers | Lenient parsing creates security vulnerabilities |
| Smooths migrations and partner integrations | Pushes the cost of others' bugs onto every receiver |
| Conservative output works with the strictest peers | Hides defects from the people who could fix them |
| Improves availability when inputs are slightly off | Guessing at ambiguous input causes silent corruption |

The central tension is between short-term interoperability and long-term health. Liberal acceptance makes today's integration work, and each tolerated deviation makes the protocol a little harder to implement correctly tomorrow. Resolve it by being liberal only where the contract invites variation, strict where meaning is at stake, and loud about every deviation you accept.

## Related patterns

- [Tolerant Reader](../tolerant-reader/): the concrete integration pattern for the "liberal" half, reading only what you need and ignoring the rest.
- [Fail Fast](../fail-fast/): the opposite instinct, rejecting bad input early and loudly; use it for meaning-bearing fields and internal contracts.
- [Input Validation](../input-validation/): the security practice that limits how liberal acceptance may be.
- [Parse, Don't Validate](../parse-dont-validate/): converts loose input into strict types at the boundary.
- [Consumer-Driven Contracts](../consumer-driven-contracts/): lets providers know exactly what consumers rely on, reducing the need for guesswork.
- [API Versioning](../api-versioning/): handles incompatible changes explicitly instead of relying on tolerance.
- [Anti-Corruption Layer](../anti-corruption-layer/): a translation boundary where tolerance toward a messy external model belongs.
- [Principle of Least Astonishment](../principle-of-least-astonishment/): guessing at ambiguous input is a common source of astonishing results.

## References and further reading

- Jon Postel (editor), RFC 761, "DoD Standard Transmission Control Protocol", 1980, section 2.10. <https://www.rfc-editor.org/rfc/rfc761>
- R. Braden (editor), RFC 1122, "Requirements for Internet Hosts: Communication Layers", 1989, section 1.2.2. <https://www.rfc-editor.org/rfc/rfc1122>
- Martin Thomson and David Schinazi, RFC 9413, "Maintaining Robust Protocols", 2023. <https://www.rfc-editor.org/rfc/rfc9413>
- Eric Allman, "The Robustness Principle Reconsidered", *ACM Queue*, volume 9, issue 6, 2011.
- Martin Fowler, "TolerantReader", martinfowler.com, 2011. <https://martinfowler.com/bliki/TolerantReader.html>
- WHATWG, "HTML Living Standard", section 13.2, "Parsing HTML documents". <https://html.spec.whatwg.org/multipage/parsing.html>
- Wikipedia, "Robustness principle". <https://en.wikipedia.org/wiki/Robustness_principle>
- Alexis King, "Parse, don't validate", 2019. <https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/>
