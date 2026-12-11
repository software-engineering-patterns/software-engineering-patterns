---
title: Channel Purger
slug: channel-purger
category: enterprise-integration
kind: pattern
summary: Remove unwanted or left-over messages from a channel on purpose, so tests start clean and a restarted system does not process stale work.
aliases:
  - Queue Purger
tags:
  - messaging
  - system-management
  - testing
  - operations
related:
  - message-expiration
  - dead-letter-channel
  - invalid-message-channel
  - message-filter
  - control-bus
  - test-message
  - message-store
  - point-to-point-channel
---

# Channel Purger

## Summary

A channel purger is a small tool or component that deletes messages from a channel, either all of them or the ones matching a rule. You use it to give tests a known starting state, to clear stale work after an outage, or to remove messages that should never have been sent. It exists because persistent channels are very good at keeping messages, including the ones you no longer want.

## Also known as

Queue Purger. Most brokers expose the basic operation as "purge queue".

## Intent

Keep left-over messages on a channel from disturbing a test or a running system, by removing them deliberately and visibly instead of letting some consumer stumble over them.

## Problem

Hohpe and Woolf found this pattern the hard way. While building a simple request-reply example, their requestor kept receiving a reply that did not match the request it had just sent. An earlier run had crashed after the replier answered, so the old reply was still sitting on the persistent reply queue. Each new run picked up the previous run's leftover, and the "fresh" reply was then left behind for the next run. With [Guaranteed Delivery](../guaranteed-delivery/), the broker was doing exactly what it promised.

The same thing happens at larger scale. Picture a warehouse system that reserves stock through an `inventory.reservations` queue. The reservation service is down for six hours during a database migration. Meanwhile, the web store keeps enqueuing requests, and its own timeout logic gives up on each one after 30 seconds and tells the customer the item is unavailable. When the reservation service comes back, it finds 40,000 requests waiting. If it processes them, it reserves stock for orders that the customer was already told had failed, and the warehouse ships nothing while inventory shows phantom holds for days.

Or picture an integration test suite that runs against a shared broker. One test fails halfway and leaves three messages on `payments.requests`. The next test reads one of them, asserts on the wrong amount, and fails with a confusing error. Re-running the suite fails differently each time.

In every case, the channel holds messages that are valid in form but wrong in time. No consumer can tell that by looking at them, unless someone decided in advance.

## Context and forces

- **Durability cuts both ways.** Persistent channels survive crashes, which keeps real work safe and keeps junk alive just as faithfully.
- **Tests need isolation.** A test that depends on the state left by a previous test is flaky by construction.
- **Deleting messages is irreversible.** Purging the wrong channel in production loses real work, possibly money.
- **Selective purging is expensive.** Most brokers can drop everything quickly, but removing only some messages means reading each one.
- **Time-based validity is often better handled per message.** If every message carries an expiry, the broker can discard stale ones on its own.
- **Operators need control.** Purging is an operational action that should be authorized, logged, and preferably rehearsed.

## Solution

Provide a purger: a component that connects to a channel, removes messages, and reports what it removed. It comes in three common forms:

- **Full purge.** Remove everything. Usually a single broker operation. Used for test setup and teardown, and for dropping a channel's backlog when you are certain none of it is wanted.
- **Selective purge.** Read each message, remove those that match a rule (older than a cutoff, from a retired sender, marked as test traffic), and leave the rest. Slower, and on most brokers it means taking messages off and putting the keepers back.
- **Startup purge.** A component clears its own reply or private channel when it starts, because anything there belongs to a previous incarnation that no longer exists.

Before removing anything that might matter, a careful purger archives it, for example to a [Message Store](../message-store/), so the decision can be reviewed. Production purges should run through the [Control Bus](../control-bus/) or an equivalent operational tool, with authorization and an audit log.

Several neighboring patterns also make messages go away, and it pays to choose deliberately:

- [Message Expiration](../message-expiration/) attaches a time limit to each message; the broker discards it automatically. Prefer it when staleness is predictable at send time.
- [Dead Letter Channel](../dead-letter-channel/) and [Invalid Message Channel](../invalid-message-channel/) move undeliverable or unreadable messages aside for inspection. They do not delete them.
- [Message Filter](../message-filter/) is a permanent part of the flow that drops messages a consumer does not want. A purger is a one-off or occasional intervention on messages already sitting on a channel.

## Structure

```mermaid
flowchart LR
    Op[Operator or test fixture] -->|purge command| Purger[Channel purger]
    Purger -->|receive| Q[(inventory.reservations)]
    Purger -->|stale: archive| Store[(Message store)]
    Purger -->|fresh: republish| Q
    Purger -->|report counts| Bus[Control bus and audit log]
    Q --> Svc[Reservation service]
```

The operator, or a test fixture, triggers the purger. For a full purge, the purger issues one broker command. For a selective purge, it reads a bounded number of messages, archives and acknowledges the stale ones, republishes the ones still wanted, and reports what it did. The reservation service is paused during the purge so it does not race the purger for messages.

## Example

The broker client is abstracted behind an interface. `purgeAll` maps to native purge operations; `receive` and `ack` support the selective case.

```typescript
export interface QueuedMessage {
  messageId: string;
  enqueuedAt: Date;
  headers: Record<string, string>;
  body: unknown;
}

export interface QueueClient {
  purgeAll(queue: string): Promise<void>;
  approximateDepth(queue: string): Promise<number>;
  receive(queue: string, max: number, waitMs: number): Promise<QueuedMessage[]>;
  ack(queue: string, message: QueuedMessage): Promise<void>;
  send(queue: string, message: Omit<QueuedMessage, "messageId" | "enqueuedAt">): Promise<void>;
}

export interface Archive {
  save(queue: string, message: QueuedMessage, reason: string): Promise<void>;
}

export interface PurgeReport {
  queue: string;
  inspected: number;
  removed: number;
  kept: number;
  dryRun: boolean;
}

export interface SelectivePurgeOptions {
  shouldRemove: (message: QueuedMessage) => boolean;
  reason: string;
  dryRun?: boolean;
  batchSize?: number;
}

export class ChannelPurger {
  constructor(
    private readonly client: QueueClient,
    private readonly archive: Archive,
    private readonly audit: (report: PurgeReport, actor: string) => void,
  ) {}

  async purgeAll(queue: string, actor: string): Promise<PurgeReport> {
    const depth = await this.client.approximateDepth(queue);
    await this.client.purgeAll(queue);
    const report = { queue, inspected: depth, removed: depth, kept: 0, dryRun: false };
    this.audit(report, actor);
    return report;
  }

  async purgeWhere(queue: string, actor: string, options: SelectivePurgeOptions): Promise<PurgeReport> {
    const { shouldRemove, reason, dryRun = false, batchSize = 100 } = options;
    // Snapshot the depth so republished keepers are not read again forever.
    let remaining = await this.client.approximateDepth(queue);
    const report: PurgeReport = { queue, inspected: 0, removed: 0, kept: 0, dryRun };

    while (remaining > 0) {
      const batch = await this.client.receive(queue, Math.min(batchSize, remaining), 1_000);
      if (batch.length === 0) break;

      for (const message of batch) {
        remaining--;
        report.inspected++;
        if (shouldRemove(message)) {
          report.removed++;
          if (!dryRun) await this.archive.save(queue, message, reason);
        } else {
          report.kept++;
          if (!dryRun) {
            await this.client.send(queue, { headers: message.headers, body: message.body });
          }
        }
        // In a dry run, skip ack so the message becomes visible again after its lock expires.
        if (!dryRun) await this.client.ack(queue, message);
      }
    }

    this.audit(report, actor);
    return report;
  }
}
```

After the outage, the operator first runs a dry run to see how many reservations are stale, then runs it for real while the reservation service is paused.

```typescript
declare const client: QueueClient;
declare const archive: Archive;
declare function pauseConsumers(queue: string): Promise<void>;
declare function resumeConsumers(queue: string): Promise<void>;

const purger = new ChannelPurger(client, archive, (report, actor) =>
  console.info(JSON.stringify({ event: "channel-purge", actor, ...report })),
);

const cutoff = new Date(Date.now() - 60_000); // the web store gave up after 30 seconds
const staleReservations: SelectivePurgeOptions = {
  shouldRemove: (m) => m.enqueuedAt < cutoff,
  reason: "reservation requests abandoned by callers during migration outage",
};

await pauseConsumers("inventory.reservations");
try {
  const preview = await purger.purgeWhere("inventory.reservations", "ops:jlee", { ...staleReservations, dryRun: true });
  console.info(`would remove ${preview.removed}, keep ${preview.kept}`);
  await purger.purgeWhere("inventory.reservations", "ops:jlee", staleReservations);
} finally {
  await resumeConsumers("inventory.reservations");
}
```

In a test suite, the purger is a fixture that runs before each test, so no test inherits another's leftovers.

```typescript
declare function beforeEach(fn: () => Promise<void>): void;

const TEST_QUEUES = ["payments.requests", "payments.replies"] as const;

beforeEach(async () => {
  await Promise.all(TEST_QUEUES.map((q) => purger.purgeAll(q, "test-fixture")));
});
```

Three details matter in the selective purge. The depth snapshot bounds the loop, because republished keepers go to the back of the queue and would otherwise be read again. A keeper is republished before the original is acknowledged, so a crash in between duplicates a message rather than losing it, which an [idempotent](https://en.wikipedia.org/wiki/Idempotence) consumer can absorb. And republishing changes message order, which is acceptable for independent reservations but not for an ordered stream.

## When to use

- Automated tests share a broker and must start from an empty, known channel state, as a [test fixture](https://en.wikipedia.org/wiki/Test_fixture) step.
- A component owns a private or reply channel and should discard anything left by a previous run when it starts.
- After an outage, a backlog consists of work that callers have already abandoned, and processing it would cause harm.
- A bug or misconfiguration published messages that must not be processed, such as test traffic that leaked from a [Test Message](../test-message/) probe.
- A [Dead Letter Channel](../dead-letter-channel/) has been reviewed and its contents are confirmed worthless.

## When to not use

- Staleness can be decided when the message is sent. Use [Message Expiration](../message-expiration/) and let the broker discard messages automatically.
- Some consumer should always drop certain messages. That is a [Message Filter](../message-filter/), a permanent part of the flow.
- You are not sure whether the messages are wanted. Move them to a holding channel or archive them first; a purge cannot be undone.
- The channel is a shared log, such as a Kafka topic, read by many independent consumers. Deleting records affects everyone; resetting your own consumer offsets is usually the right move.
- Purging is a routine part of daily operation. That points to a design flaw upstream, such as missing timeouts or senders that never stop.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Makes tests deterministic by removing leftover state | Irreversible; a mistaken production purge loses real work |
| Prevents stale work from being processed after an outage | Selective purging is slow and usually reorders kept messages |
| Simple: native purge operations exist on most brokers | Races with active consumers unless they are paused |
| Startup purges keep private reply channels clean | Hides upstream design problems if used routinely |
| Combined with archiving, makes removals reviewable | Native full purges are often asynchronous or rate-limited |

The central tension is between cleanliness and safety. A purge is the fastest way to get a channel into a known state, and the fastest way to destroy work you needed. Make full purges easy in test environments and deliberately harder in production: require an actor name, prefer selective purges with a dry run, archive before deleting, and record every purge on the [Control Bus](../control-bus/). If you find yourself purging the same production channel often, fix the cause, usually with [Message Expiration](../message-expiration/) or a caller-side timeout that the producer can see.

## Implementation notes

- **Know your broker's purge semantics.** Native purges may be asynchronous and rate-limited. Amazon SQS, for example, can take up to 60 seconds to delete messages after a purge request, and allows one purge per queue every 60 seconds. Tests that purge and immediately publish need to account for that, or use a fresh queue per test run.
- **Prefer a fresh channel for tests when you can.** Creating a uniquely named temporary queue per test run avoids purging entirely and lets runs execute in parallel.
- **Pause consumers first.** Otherwise the purger and the consumer race, and some stale messages get processed anyway.
- **Check what happens to messages in flight.** Brokers differ. Amazon SQS's `PurgeQueue` also deletes in-flight messages, while a RabbitMQ purge removes only messages that are ready for delivery, so delivered but unacknowledged messages can come back if their consumer fails.
- **Guard production.** Require explicit confirmation, restrict permissions, and alert on any purge outside a test environment.
- **Testing the purger.** Verify that a dry run changes nothing, that keepers survive a crash between republish and acknowledge, and that the loop ends on a queue receiving new traffic.

## Known uses

- Amazon SQS provides a `PurgeQueue` API action that deletes all messages in a queue.
- RabbitMQ supports purging a queue through `rabbitmqctl purge_queue`, the management interface, and the AMQP `queue.purge` method.
- Google Cloud Pub/Sub lets you purge a subscription's backlog by seeking to a timestamp, which marks earlier messages as acknowledged.
- Apache Kafka has no queue-style purge, but the `kafka-delete-records` tool and the admin API's delete-records operation remove records before a given offset in a partition.

## Related patterns

- [Message Expiration](../message-expiration/): automatic, per-message removal of stale messages; often the better long-term fix.
- [Dead Letter Channel](../dead-letter-channel/): sets aside undeliverable messages for review; a purger clears it after review.
- [Invalid Message Channel](../invalid-message-channel/): sets aside unreadable messages; another candidate for review-then-purge.
- [Message Filter](../message-filter/): permanent, in-flow removal of unwanted messages.
- [Control Bus](../control-bus/): the operational channel through which purges are triggered and recorded.
- [Test Message](../test-message/): test traffic that a purger may need to clean up when separation fails.
- [Message Store](../message-store/): where a careful purger archives what it removes.
- [Point-to-Point Channel](../point-to-point-channel/): the channel type where purging is most common and least surprising.

## References and further reading

- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe and Bobby Woolf, "Channel Purger", enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/ChannelPurger.html>
- Gregor Hohpe and Bobby Woolf, "Message Expiration", enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageExpiration.html>
- Amazon Web Services, "PurgeQueue", Amazon Simple Queue Service API Reference. <https://docs.aws.amazon.com/AWSSimpleQueueService/latest/APIReference/API_PurgeQueue.html>
- RabbitMQ documentation, "rabbitmqctl(8)". <https://www.rabbitmq.com/docs/man/rabbitmqctl.8>
- RabbitMQ documentation, "Queues". <https://www.rabbitmq.com/docs/queues>
- Google Cloud, "Replay and purge messages with seek", Pub/Sub documentation. <https://cloud.google.com/pubsub/docs/replay-overview>
- Apache Kafka documentation. <https://kafka.apache.org/documentation/>
- Wikipedia, "Message queue". <https://en.wikipedia.org/wiki/Message_queue>
