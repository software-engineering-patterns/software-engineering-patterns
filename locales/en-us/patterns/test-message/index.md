---
title: Test Message
slug: test-message
category: enterprise-integration
kind: pattern
summary: Inject specially marked messages with known expected results into a live message flow, then separate and check the results to prove a component is still processing correctly.
aliases:
  - Probe Message
  - Heartbeat Message
tags:
  - messaging
  - system-management
  - monitoring
  - testing
related:
  - synthetic-monitoring
  - health-endpoint-monitoring
  - smoke-test
  - content-based-router
  - control-bus
  - channel-purger
  - message-filter
  - return-address
---

# Test Message

## Summary

A test message is a message you send into a running integration on purpose, with input you chose and an answer you already know. It travels through the component like any other message, is marked so it can be told apart from real traffic, and is pulled out of the output stream and compared with the expected result. If the answer is wrong or never arrives, you know the component is broken even though it still looks alive.

## Also known as

Probe Message. Some teams say Heartbeat Message, though a true heartbeat only proves liveness, while a test message checks the result.

## Intent

Detect components that are running but producing wrong results, by exercising their real processing path with known inputs and verifying the outputs, continuously and in production.

## Problem

Consider an online retailer whose order flow includes a tax calculation component. Orders arrive on `orders.priced`, the tax component consumes them, calls an external tax-rate provider, adds tax lines, and publishes to `orders.taxed`. Monitoring shows the process is up, CPU is normal, queue depth is near zero, and the health endpoint returns `200 OK`.

Then finance notices that for the last nine hours, every order shipped to Colorado was taxed at zero. The provider had changed its response format for one state, and the component quietly treated the unknown field as "no tax". No exception, no crash, no backlog. Every operational signal said the system was healthy.

Liveness checks cannot catch this kind of failure. A process can be alive, connected, draining its queue, and wrong. You could add assertions inside the component, but you do not know what wrong looks like in advance, and the component may not have the information to judge its own output. What you need is an outside observer that asks the component a question with a known answer and checks the reply.

## Context and forces

- **Health is more than liveness.** "Is the process running?" and "does it compute correct results?" are different questions, and failures that matter often answer them differently.
- **The real path must be exercised.** Testing a copy of the component in a staging environment does not prove the production instance, with its real configuration and its real dependencies, is correct.
- **Test traffic must not leak.** A test order that reaches the warehouse, the invoice system, or the customer email service causes real damage.
- **Marking needs cooperation.** Separating test messages from real ones is easy with a header and hard if you have to encode the mark inside business fields.
- **Expected results must be stable.** If the right answer changes every week (tax rates, prices, exchange rates), the verifier needs to know, or it raises false alarms.
- **Frequency costs money.** More test messages detect problems faster but add load, possibly fees to third-party services, and noise in business reports.

## Solution

Hohpe and Woolf describe four cooperating parts:

- **Test data generator.** Creates the test inputs. They may be fixed, read from a file, or generated, as long as the expected result is known for each.
- **Test message injector.** Inserts the test messages into the regular stream to the component and tags them, ideally with a header such as `x-test-message: true`, so they can be recognized later. If you cannot add headers, you can use a reserved business value (a special customer ID), but that overloads a business field and should be the last resort.
- **Test message separator.** Pulls test results out of the component's output stream, usually with a [Content-Based Router](../content-based-router/), and sends them to a test output channel so they never reach real consumers. If the component supports a [Return Address](../return-address/), the injector can name the test output channel directly and skip the separator.
- **Test data verifier.** Compares each result with the expected result, flags mismatches and missing replies, and reports through the [Control Bus](../control-bus/) or your alerting system.

The component under test does not know it is being tested, which is the point: the test proves the production behavior, not a test mode.

This differs from [Synthetic Monitoring](../synthetic-monitoring/), which simulates a user from outside the system, usually through public HTTP endpoints, to check that a user journey works end to end. A test message targets one messaging component from inside the integration, and checks a specific computation. It also differs from [Health Endpoint Monitoring](../health-endpoint-monitoring/), where a component reports on itself, and from a [Smoke Test](../smoke-test/), which runs once after a deployment rather than continuously.

## Structure

```mermaid
flowchart LR
    Gen[Test data generator] --> Inj[Test message injector]
    App[Order pricing] --> Inj
    Inj --> In[(orders.priced)]
    In --> Tax[Tax component]
    Tax --> Out[(orders.taxed raw)]
    Out --> Sep{Test message separator}
    Sep -->|real| Down[Fulfillment]
    Sep -->|test| TOut[(tests.tax.results)]
    TOut --> Ver[Test data verifier]
    Gen -. expected results .-> Ver
    Ver --> Alert[Alerts via control bus]
```

Real orders and test orders share the same input channel and the same component. The separator splits the output by the test tag. The verifier receives the test results and the expected results from the generator, and raises an alert for mismatches or for test messages that never came back.

## Example

The tax component is unchanged. The generator, injector, separator, and verifier are application-side code that operations owns.

```typescript
export interface OrderMessage {
  messageId: string;
  headers: Record<string, string>;
  body: {
    orderId: string;
    shipToState: string;
    lines: { sku: string; amountCents: number }[];
    taxCents?: number;
  };
}

export interface Broker {
  send(channel: string, message: OrderMessage): Promise<void>;
  subscribe(channel: string, handler: (message: OrderMessage) => Promise<void>): void;
}

export const TEST_HEADER = "x-test-message";

interface TestCase {
  name: string;
  shipToState: string;
  lines: { sku: string; amountCents: number }[];
  expectedTaxCents: number;
}

// Kept in version control and reviewed when tax rates change.
const TAX_TEST_CASES: TestCase[] = [
  { name: "colorado-basic", shipToState: "CO", lines: [{ sku: "TEST-BOOK", amountCents: 10_000 }], expectedTaxCents: 290 },
  { name: "oregon-no-sales-tax", shipToState: "OR", lines: [{ sku: "TEST-BOOK", amountCents: 10_000 }], expectedTaxCents: 0 },
  { name: "texas-two-lines", shipToState: "TX", lines: [
    { sku: "TEST-LAMP", amountCents: 4_000 },
    { sku: "TEST-BULB", amountCents: 1_000 },
  ], expectedTaxCents: 313 },
];
```

The injector and verifier share a table of outstanding tests so the verifier can report both wrong answers and missing ones.

```typescript
export interface TestReporter {
  passed(testName: string, latencyMs: number): void;
  failed(testName: string, reason: string): void;
}

export class TaxTestMessageMonitor {
  private readonly outstanding = new Map<string, { testCase: TestCase; sentAt: number }>();

  constructor(
    private readonly broker: Broker,
    private readonly reporter: TestReporter,
    private readonly timeoutMs: number,
    private readonly now: () => number = Date.now,
  ) {}

  // Injector: tag the message and remember what we expect.
  async injectAll(): Promise<void> {
    for (const testCase of TAX_TEST_CASES) {
      const orderId = `test-${testCase.name}-${crypto.randomUUID()}`;
      this.outstanding.set(orderId, { testCase, sentAt: this.now() });
      await this.broker.send("orders.priced", {
        messageId: crypto.randomUUID(),
        headers: { [TEST_HEADER]: "true", "x-test-case": testCase.name },
        body: { orderId, shipToState: testCase.shipToState, lines: testCase.lines },
      });
    }
  }

  // Verifier: called for each message on the test output channel.
  async verify(result: OrderMessage): Promise<void> {
    const entry = this.outstanding.get(result.body.orderId);
    if (!entry) return; // a result from an earlier run that already timed out
    this.outstanding.delete(result.body.orderId);

    const { testCase, sentAt } = entry;
    if (result.body.taxCents === testCase.expectedTaxCents) {
      this.reporter.passed(testCase.name, this.now() - sentAt);
    } else {
      this.reporter.failed(
        testCase.name,
        `expected tax ${testCase.expectedTaxCents}, got ${result.body.taxCents ?? "none"}`,
      );
    }
  }

  // Missing results are failures too.
  sweepTimeouts(): void {
    for (const [orderId, { testCase, sentAt }] of this.outstanding) {
      if (this.now() - sentAt > this.timeoutMs) {
        this.outstanding.delete(orderId);
        this.reporter.failed(testCase.name, `no result within ${this.timeoutMs} ms`);
      }
    }
  }
}

// Separator: a content-based router on the component's output.
export function startSeparator(broker: Broker): void {
  broker.subscribe("orders.taxed.raw", async (message) => {
    const target = message.headers[TEST_HEADER] === "true" ? "tests.tax.results" : "orders.taxed";
    await broker.send(target, message);
  });
}
```

Usage runs the probe every five minutes and alerts on failure.

```typescript
declare const broker: Broker;
declare function pageOnCall(summary: string): void;

const monitor = new TaxTestMessageMonitor(
  broker,
  {
    passed: (name, ms) => console.info(`tax probe ${name} ok in ${ms} ms`),
    failed: (name, reason) => pageOnCall(`Tax component probe ${name} failed: ${reason}`),
  },
  60_000,
);

startSeparator(broker);
broker.subscribe("tests.tax.results", (message) => monitor.verify(message));

setInterval(() => {
  monitor.sweepTimeouts();
  void monitor.injectAll();
}, 5 * 60_000);
```

With this in place, the Colorado failure from the problem section would have paged someone within minutes instead of being found by finance nine hours later. The test SKUs start with `TEST-`, which gives downstream systems a second line of defense if a test message ever slips past the separator.

## When to use

- A component can fail by producing wrong output while staying up, connected, and fast.
- The component depends on external services or reference data whose behavior can change under you, such as rate tables or partner APIs.
- You need confidence in the production instance specifically, including its configuration and credentials.
- Real traffic is sparse, so a failure might go unnoticed for hours if you wait for a real message.
- You want an objective, continuous measure of correctness to report against a service-level objective.

## When to not use

- You cannot reliably keep test results away from real consumers. A test order that ships is worse than no test.
- The component has side effects that cannot be suppressed or reversed, such as charging a card or filing a regulatory report, and there is no sandbox mode for test data.
- Expected results cannot be known in advance, or change so often that the verifier would mostly report its own staleness.
- A liveness signal is enough, for example a stateless relay whose only failure mode is "down".
- Each probe has a real cost, such as a paid third-party call, and the risk does not justify it. Probe less often or use a cheaper check.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Detects silent correctness failures that health checks miss | Test traffic can leak into business systems if separation fails |
| Exercises the real production path and dependencies | Needs maintained expected results that track business rule changes |
| Works without changing the component under test | Adds load and possibly third-party costs |
| Gives latency data as a side effect | Pollutes business metrics unless reports exclude test data |
| Detection time is bounded by probe frequency, not by real traffic | Requires a header or marker that survives the component's processing |

The central tension is between realism and safety. The more a test message looks like real traffic, the more it proves, and the more likely it is to cause real effects somewhere downstream. Push the separator as close to the component as you can, use a header rather than a business field, use obviously fake data (reserved SKUs, test customer accounts), and treat any test message seen in a business system as a production incident.

## Implementation notes

- **Make sure the tag survives.** Many components build a new output message instead of modifying the input. Confirm that they copy headers, or tag via a field they do pass through.
- **Version the expected results.** Keep test cases in version control next to the rules they check, and update them in the same change that updates the rules.
- **Exclude test data from reports.** Filter by the tag or by reserved identifiers in analytics, billing, and the [Message Store](../message-store/).
- **Clean up after failures.** If the separator fails, test messages may pile up on the wrong channel. A [Channel Purger](../channel-purger/) or a [Message Filter](../message-filter/) on the downstream side can clear or block them.
- **Report misses separately from mismatches.** "No reply" points to a stuck or crashed component; "wrong reply" points to logic or data.
- **Testing the tester.** Inject a deliberately wrong expected result in a staging run to confirm that the alert actually fires.

## Known uses

- In *Enterprise Integration Patterns*, the systems management case study periodically sends test messages to the third-party credit bureau to verify that it is still operating correctly.
- Amazon CloudWatch Synthetics canaries run scripts on a schedule to probe endpoints and APIs; teams use the same scheduling and alerting model to drive messaging probes, though the product itself targets HTTP endpoints.

## Related patterns

- [Synthetic Monitoring](../synthetic-monitoring/): the outside-in, user-journey counterpart; test messages probe individual messaging components from within.
- [Health Endpoint Monitoring](../health-endpoint-monitoring/): self-reported health, good for liveness but blind to wrong answers.
- [Smoke Test](../smoke-test/): a one-time check after deployment, where test messages run continuously.
- [Content-Based Router](../content-based-router/): the usual implementation of the test message separator.
- [Control Bus](../control-bus/): where verifier results and alerts are reported.
- [Return Address](../return-address/): lets the injector route test replies straight to the verifier.
- [Channel Purger](../channel-purger/): cleans up stray test messages.
- [Message Filter](../message-filter/): a guard that drops test messages before sensitive consumers.

## References and further reading

- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe and Bobby Woolf, "Test Message", enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/TestMessage.html>
- Gregor Hohpe and Bobby Woolf, "Loan Broker System Management", enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/SystemManagementExample.html>
- Microsoft, "Health Endpoint Monitoring pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/health-endpoint-monitoring>
- Amazon Web Services, "Synthetic monitoring (canaries)", Amazon CloudWatch User Guide. <https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/CloudWatch_Synthetics_Canaries.html>
- Betsy Beyer, Chris Jones, Jennifer Petoff, and Niall Richard Murphy (editors), *Site Reliability Engineering*, O'Reilly, 2016, chapter 6, "Monitoring Distributed Systems". <https://sre.google/sre-book/monitoring-distributed-systems/>
- Ham Vocke, "The Practical Test Pyramid", martinfowler.com, 2018. <https://martinfowler.com/articles/practical-test-pyramid.html>
- Wikipedia, "Synthetic monitoring". <https://en.wikipedia.org/wiki/Synthetic_monitoring>
