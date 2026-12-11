---
title: Test Double
slug: test-double
category: testing
kind: pattern
summary: Replace a real collaborator of the code under test with a stand-in object built for the test, so you can control its inputs, observe its outputs, and keep the test fast and deterministic.
aliases:
  - Test stand-in
  - Imposter
tags:
  - unit-testing
  - isolation
  - xunit
  - dependency-injection
related:
  - dummy-object
  - test-stub
  - test-spy
  - mock-object
  - fake-object
  - dependency-injection
  - seam
  - service-virtualization
---

# Test Double

## Summary

A test double is any object that stands in for a real dependency during a test, the way a stunt double stands in for an actor. Gerard Meszaros coined the term as the umbrella for five more specific kinds: [Dummy Object](../dummy-object/), [Test Stub](../test-stub/), [Test Spy](../test-spy/), [Mock Object](../mock-object/), and [Fake Object](../fake-object/). Knowing which one you need, and saying so, makes tests clearer and stops the common habit of calling everything a "mock".

## Also known as

Test stand-in, imposter. In casual speech many developers say "mock" for every kind of double, and many libraries name their double-making functions `mock` regardless of what the double does. That loose use is the confusion this pattern's vocabulary was created to fix.

## Intent

Isolate the system under test (SUT) from collaborators that are slow, nondeterministic, unavailable, hard to put into a given state, or that have side effects you cannot inspect, by substituting objects you fully control for the duration of a test.

## Problem

A store's password reset service looks up a user by email, creates a one-time token, saves it, emails a reset link, and writes an audit entry. In production, the user lookup hits a database, the email goes through a third-party provider, the audit log streams to a security system, and the token's expiry depends on the current time.

Try to unit test that with the real collaborators. Each test needs a seeded database. Each run sends real email, which costs money and annoys whoever owns the test inbox. The expiry assertion is flaky because the clock moves between the call and the check. You cannot test "the email provider is down" without taking the provider down. And when you want to know whether an email was sent, there is nothing to ask: the real mailer returns `void` and the message is gone.

What you need is a way to put stand-ins where those collaborators sit: ones that answer the questions you choose, remember what they were asked, and run in microseconds.

## Context and forces

- **Real dependencies are slow or unavailable.** Databases, networks, and third-party APIs make tests slow, flaky, and dependent on environments.
- **Some outcomes are invisible.** A method that sends an email or publishes an event leaves nothing in the SUT to assert on; the effect happens in a collaborator.
- **Some inputs are hard to produce.** Error responses, timeouts, and edge-case data are difficult to coax out of a real system on demand.
- **Doubles can lie.** A stand-in that behaves differently from the real thing produces tests that pass while production fails.
- **Coupling to implementation hurts.** Doubles that check every internal call make tests fail on harmless refactorings; see [Fragile Test](../fragile-test/).
- **The SUT must accept a substitute.** You can only swap a collaborator if the code gives you a place to do it.

## Solution

Give the SUT its collaborators from the outside, through a constructor parameter, a function argument, or another [Seam](../seam/), and in tests pass objects that implement the same interface but are built for the test. [Dependency Injection](../dependency-injection/) is the usual way to create that seam.

Then pick the kind of double by what the test needs from the collaborator:

- **Dummy Object**: passed only to satisfy a parameter list; never actually used. If it is used, the test should fail.
- **Test Stub**: supplies canned answers to the SUT's calls, to control its *indirect inputs* (the values it receives from collaborators).
- **Test Spy**: records the calls it receives, so the test can inspect the SUT's *indirect outputs* (the calls it makes to collaborators) after the fact.
- **Mock Object**: is configured in advance with the calls it should receive, and verifies them itself, failing the test on an unexpected or missing call.
- **Fake Object**: a working, simplified implementation, such as an in-memory repository, that behaves like the real thing without its cost.

A rough guide: stubs and fakes feed the SUT; spies and mocks watch it. A single hand-written double can play several roles, and many library "mocks" are actually spies that can also stub. What matters is that the test's intent is clear.

## Structure

```mermaid
classDiagram
    class PasswordResetService {
        +requestReset(email) Promise~void~
    }
    class Mailer {
        <<interface>>
        +send(message) Promise~void~
    }
    class SmtpMailer {
        +send(message) Promise~void~
    }
    class SpyMailer {
        +sent: EmailMessage[]
        +send(message) Promise~void~
    }
    PasswordResetService --> Mailer : depends on
    Mailer <|.. SmtpMailer : production
    Mailer <|.. SpyMailer : test double
```

The SUT depends on an interface, not on a concrete collaborator. Production wiring passes the real implementation; tests pass a double. Because the double satisfies the same type, the SUT cannot tell the difference, which is the whole point. The diagram shows one dependency; in practice each dependency of the SUT gets whichever kind of double the test needs.

## Example

The password reset service depends on five collaborators, all passed in through the constructor:

```typescript
// password-reset.ts
export interface User { id: string; email: string }
export interface ResetToken { value: string; userId: string; expiresAt: Date }
export interface EmailMessage { to: string; subject: string; body: string }

export interface UserDirectory { findByEmail(email: string): Promise<User | undefined> }
export interface TokenStore {
  save(token: ResetToken): Promise<void>;
  find(value: string): Promise<ResetToken | undefined>;
}
export interface Mailer { send(message: EmailMessage): Promise<void> }
export interface AuditLog { record(event: string, details: Record<string, string>): void }
export interface Clock { now(): Date }

export class PasswordResetService {
  constructor(
    private readonly users: UserDirectory,
    private readonly tokens: TokenStore,
    private readonly mailer: Mailer,
    private readonly audit: AuditLog,
    private readonly clock: Clock,
    private readonly newTokenValue: () => string = () => crypto.randomUUID(),
  ) {}

  async requestReset(email: string): Promise<void> {
    const user = await this.users.findByEmail(email.trim().toLowerCase());
    if (!user) return; // never reveal whether an account exists

    const token: ResetToken = {
      value: this.newTokenValue(),
      userId: user.id,
      expiresAt: new Date(this.clock.now().getTime() + 30 * 60_000),
    };
    await this.tokens.save(token);
    await this.mailer.send({
      to: user.email,
      subject: "Reset your password",
      body: `Use this link within 30 minutes: https://shop.example.com/reset?token=${token.value}`,
    });
    this.audit.record("password-reset-requested", { userId: user.id });
  }
}
```

Here is one double of each kind, written by hand so the differences are visible:

```typescript
// doubles.ts
import assert from "node:assert/strict";
import type { AuditLog, Clock, EmailMessage, Mailer, ResetToken, TokenStore, User, UserDirectory } from "./password-reset.js";

// Dummy: fails loudly if the SUT touches it at all.
export function dummy<T extends object>(name: string): T {
  return new Proxy({} as T, {
    get(_target, property) {
      throw new Error(`Dummy ${name} was used (accessed "${String(property)}")`);
    },
  });
}

// Stubs: canned answers that control the SUT's indirect inputs.
export const stubDirectory = (...users: User[]): UserDirectory => ({
  findByEmail: async (email) => users.find((u) => u.email === email),
});
export const fixedClock = (iso: string): Clock => ({ now: () => new Date(iso) });

// Spy: records what the SUT sent, for assertions afterward.
export class SpyMailer implements Mailer {
  readonly sent: EmailMessage[] = [];
  async send(message: EmailMessage): Promise<void> {
    this.sent.push(message);
  }
}

// Mock: knows what it expects and verifies itself.
type AuditCall = { event: string; details: Record<string, string> };

export class MockAuditLog implements AuditLog {
  private readonly expected: AuditCall[] = [];
  private readonly actual: AuditCall[] = [];
  expect(event: string, details: Record<string, string>): this {
    this.expected.push({ event, details });
    return this;
  }
  record(event: string, details: Record<string, string>): void {
    this.actual.push({ event, details });
  }
  verify(): void {
    assert.deepEqual(this.actual, this.expected, "audit log calls did not match expectations");
  }
}

// Fake: a real, working implementation that is simply in memory.
export class InMemoryTokenStore implements TokenStore {
  private readonly tokens = new Map<string, ResetToken>();
  async save(token: ResetToken): Promise<void> {
    this.tokens.set(token.value, token);
  }
  async find(value: string): Promise<ResetToken | undefined> {
    return this.tokens.get(value);
  }
}
```

And the tests that use them. Each test names the role each double plays by its type:

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";
import { PasswordResetService, type User } from "./password-reset.js";
import { dummy, fixedClock, InMemoryTokenStore, MockAuditLog, SpyMailer, stubDirectory } from "./doubles.js";

const alice: User = { id: "usr_1", email: "alice@example.com" };

test("a reset request stores a token that expires in 30 minutes", async () => {
  const tokens = new InMemoryTokenStore();
  const service = new PasswordResetService(
    stubDirectory(alice), tokens, new SpyMailer(), { record: () => {} },
    fixedClock("2026-05-04T12:00:00Z"), () => "tok_abc",
  );

  await service.requestReset("Alice@Example.com ");

  const stored = await tokens.find("tok_abc");
  assert.equal(stored?.userId, "usr_1");
  assert.deepEqual(stored?.expiresAt, new Date("2026-05-04T12:30:00Z"));
});

test("a reset request emails the link to the user", async () => {
  const mailer = new SpyMailer();
  const service = new PasswordResetService(
    stubDirectory(alice), new InMemoryTokenStore(), mailer, { record: () => {} },
    fixedClock("2026-05-04T12:00:00Z"), () => "tok_abc",
  );

  await service.requestReset("alice@example.com");

  assert.equal(mailer.sent.length, 1);
  assert.equal(mailer.sent[0]?.to, "alice@example.com");
  assert.match(mailer.sent[0]?.body ?? "", /token=tok_abc/);
});

test("a reset request is audited", async () => {
  const audit = new MockAuditLog().expect("password-reset-requested", { userId: "usr_1" });
  const service = new PasswordResetService(
    stubDirectory(alice), new InMemoryTokenStore(), new SpyMailer(), audit, fixedClock("2026-05-04T12:00:00Z"),
  );

  await service.requestReset("alice@example.com");

  audit.verify();
});

test("an unknown email does nothing at all", async () => {
  const service = new PasswordResetService(
    stubDirectory(), dummy<TokenStore>("tokens"), dummy<Mailer>("mailer"),
    dummy<AuditLog>("audit"), dummy<Clock>("clock"),
  );

  await service.requestReset("mallory@example.com");
});
```

The last test has no assertion and needs none: the dummies throw if anything beyond the directory lookup happens, so "does nothing" is checked by construction. The inline `{ record: () => {} }` audit logs in the first two tests are the simplest possible stub, a no-op; those tests do not care about auditing.

## When to use

- The real collaborator is slow, nondeterministic (clock, random numbers, network), or costly (paid APIs, email, SMS).
- You need inputs the real collaborator rarely produces: errors, timeouts, empty results, unusual data.
- The behavior under test is an interaction with a collaborator, such as sending a message, and there is no other way to observe it.
- The real collaborator does not exist yet, or belongs to another team, and you want to develop against its interface.
- You want unit tests that run in milliseconds and in any environment, as the base of a [Test Pyramid](../test-pyramid/).

## When to not use

- The real collaborator is a fast, deterministic value object or pure function. Use it; a double adds code and can only be less faithful.
- You are testing the integration itself, such as SQL queries or HTTP serialization. Doubles cannot find bugs in the code they replace; use real infrastructure, a container, or [Service Virtualization](../service-virtualization/).
- Doubling types you do not own (a database driver, a cloud SDK) at a fine-grained level. Wrap them in your own interface and double that, or use a fake at the boundary.
- When nearly every collaborator in a test is a double and the test asserts on internal calls. The test now checks the implementation's shape and will break on every refactor; see [Fragile Test](../fragile-test/).

## Trade-offs

| Pros | Cons |
| --- | --- |
| Fast, deterministic, environment-independent tests | Doubles can drift from real behavior, so tests pass and production fails |
| Precise control over indirect inputs, including failures | Extra code (or library configuration) to write and maintain |
| Indirect outputs become observable | Interaction-heavy doubles couple tests to implementation details |
| Development can proceed before dependencies exist | Overuse hides integration bugs that only real collaborators reveal |
| Pushes design toward explicit dependencies and narrow interfaces | Tests full of doubles can be hard to read |

The central tension is between isolation and fidelity. The more you replace, the faster and more focused the test, and the less it tells you about the system as it really runs. Use doubles for what is genuinely awkward (time, randomness, the network, side effects), prefer real objects for everything else, and back the doubles with a smaller set of integration or contract tests that check the real collaborators behave as the doubles assume.

## Implementation notes

- **Name doubles by role.** `stubDirectory`, `SpyMailer`, and `InMemoryTokenStore` tell the reader what each one is for. A variable called `mockMailer` that is really a spy misleads.
- **Prefer state over interaction when you can.** A fake token store you can query is usually a better test than a mock that expects `save` to be called with exact arguments. Reserve mocks for outputs that have no state to inspect.
- **Stub queries, verify commands.** Following [Command-Query Separation](../command-query-separation/), stub methods that return data and do not assert on how often they were called; spy on or mock methods that cause side effects.
- **Only double types you own.** Freeman and Pryce's advice in *Growing Object-Oriented Software, Guided by Tests*: put your own adapter interface in front of third-party APIs and double that.
- **Keep doubles honest.** Run the same contract test suite against the fake and the real implementation, or use [Consumer-Driven Contracts](../consumer-driven-contracts/) for remote services.
- **Hand-written or library-made.** Hand-written doubles are explicit and type-checked; libraries (Jest's and Vitest's `fn`, Sinon, Mockito, Moq, NSubstitute) save typing when doubles are numerous. Either works; the vocabulary is the same.
- **Inject time and randomness.** Clock and ID-generator parameters, as in the example, remove the most common sources of flakiness at almost no cost.

## Known uses

- Gerard Meszaros introduced the term and the five-way classification in *xUnit Test Patterns* (2007); Martin Fowler's bliki entry "TestDouble" popularized it.
- Jest and Vitest provide `fn` and `spyOn` for spies and stubs, and module mocking for replacing whole modules.
- Sinon.JS names its constructs `spy`, `stub`, `mock`, and `fake`, following this vocabulary closely.
- Mockito (Java), Moq and NSubstitute (.NET), and `unittest.mock` (Python) are widely used double-making libraries.
- In-memory fakes ship with many frameworks, for example in-memory database providers and fake file systems in test utilities.

## Related patterns

- [Dummy Object](../dummy-object/): a double that fills a parameter and is never used.
- [Test Stub](../test-stub/): a double that feeds canned indirect inputs to the SUT.
- [Test Spy](../test-spy/): a double that records indirect outputs for later assertions.
- [Mock Object](../mock-object/): a double preloaded with expectations that verifies its own calls.
- [Fake Object](../fake-object/): a double with a working, lightweight implementation.
- [Dependency Injection](../dependency-injection/): the usual way to let a test pass a double into the SUT.
- [Seam](../seam/): a place where behavior can be changed without editing the code there, which doubles plug into.
- [Service Virtualization](../service-virtualization/): doubles at the network level, standing in for whole remote services.

## References and further reading

- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007. See "Test Double". <http://xunitpatterns.com/Test%20Double.html>
- Martin Fowler, "TestDouble", martinfowler.com, 2006. <https://martinfowler.com/bliki/TestDouble.html>
- Martin Fowler, "Mocks Aren't Stubs", martinfowler.com. <https://martinfowler.com/articles/mocksArentStubs.html>
- Steve Freeman and Nat Pryce, *Growing Object-Oriented Software, Guided by Tests*, Addison-Wesley, 2009. <http://www.growing-object-oriented-software.com/>
- Vladimir Khorikov, *Unit Testing Principles, Practices, and Patterns*, Manning, 2020. <https://www.manning.com/books/unit-testing>
- Michael Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004.
- Jest documentation, "Mock Functions". <https://jestjs.io/docs/mock-functions>
- Wikipedia, "Test double". <https://en.wikipedia.org/wiki/Test_double>
