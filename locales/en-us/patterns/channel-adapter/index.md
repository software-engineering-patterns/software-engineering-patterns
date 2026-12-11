---
title: Channel Adapter
slug: channel-adapter
category: enterprise-integration
kind: pattern
summary: Connect an application that knows nothing about messaging to a messaging system by placing an adapter between them that turns the application's data and events into messages, and messages into calls on the application.
aliases:
  - Connector
  - Source and sink connector
tags:
  - messaging
  - integration
  - legacy-systems
  - adapters
related:
  - messaging-bridge
  - messaging-gateway
  - message-translator
  - service-activator
  - adapter
  - anti-corruption-layer
  - polling-consumer
  - message-endpoint
---

# Channel Adapter

## Summary

A Channel Adapter sits beside an application that was never built for messaging and connects it to a messaging system. On the way out, it watches the application (its database, its API, its files, its user interface) and publishes what it sees as messages. On the way in, it consumes messages and invokes the application through whatever interface the application already offers. The application stays unchanged; the adapter speaks both languages.

## Also known as

Connector. Kafka Connect and similar tools call outbound adapters "source connectors" and inbound adapters "sink connectors." Spring Integration and Apache Camel use the term channel adapter directly.

## Intent

Let an application take part in messaging without modifying it, by putting a dedicated component between the application's own interfaces and the messaging system's channels.

## Problem

A retailer runs a warehouse management system (WMS) bought fifteen years ago. It works, the warehouse staff know it, and nobody can change its code. It exposes a SQL database and a small HTTP API for creating stock reservations. Everything else in the company has moved to [message-oriented middleware](https://en.wikipedia.org/wiki/Message-oriented_middleware): the order service publishes `OrderPlaced`, the customer notification service waits for `ShipmentDispatched` to email tracking numbers.

The WMS cannot publish anything. Shipments appear as rows in its `shipments` table when a packer scans a parcel. It cannot consume anything either: the only way to reserve stock is to call its API.

The obvious workarounds are bad. Teaching the order service to call the WMS API directly couples it to a legacy interface and to the WMS's availability. Having the notification service poll the WMS database spreads knowledge of a proprietary schema into a modern service, and the next consumer that needs shipment data will poll it again. Changing the WMS is off the table.

## Context and forces

- **The application cannot or should not change.** It is a vendor product, a legacy system, or a system owned by another team with other priorities.
- **The application has some interface.** A database, an API, files, a command-line tool, even a screen to scrape. Something can be observed or invoked.
- **Consumers want messages, not that interface.** They want well-defined events and commands on channels, independent of the application's internals.
- **The application's data model leaks.** Without a boundary, proprietary table and field names spread into every consumer.
- **Observation is imperfect.** Polling misses intermediate states and adds delay; triggers and change logs require database privileges; APIs may not expose what you need.
- **Failures on both sides.** The adapter must cope with the application being down, the messaging system being down, and crashes between reading and publishing.

## Solution

Build a separate component, the channel adapter, that knows both the application's interface and the messaging system's API. An outbound (source) adapter detects relevant changes in the application and publishes them as messages. An inbound (sink) adapter receives messages from a channel and turns them into calls on the application. The application never sees a message.

Hohpe and Woolf describe adapters at different layers: the user interface (screen scraping, the last resort), business logic (calling the application's API), and data (reading or writing its database directly). Prefer the highest layer that gives you what you need, because it respects the application's own rules, and drop to the data layer only when the API does not expose the information.

The participants are:

- **Application**: unaware of messaging. Offers an API, database, files, or screens.
- **Channel adapter**: a process (or a configured connector) that holds both connections.
- **Change detector** (outbound): a poller with a checkpoint, a database change log reader using [change data capture](https://en.wikipedia.org/wiki/Change_data_capture), a file watcher, or a webhook receiver.
- **Message translator**: maps between the application's model and the channel's message format. Often embedded in the adapter, sometimes a separate [Message Translator](../message-translator/) downstream.
- **Channels**: the outbound and inbound channels the adapter publishes to and consumes from.
- **Checkpoint store**: remembers how far the outbound adapter has read, so that restarts neither skip nor flood.

How does it differ from its neighbors? A [Messaging Gateway](../messaging-gateway/) lives *inside* an application you control and hides the messaging API from the rest of that application's code. A channel adapter sits *outside* an application you cannot change. A [Messaging Bridge](../messaging-bridge/) connects two messaging systems to each other, where a channel adapter connects a messaging system to an application. And the object-level [Adapter](../adapter/) pattern converts one class interface into another within a program; the channel adapter applies the same idea at the scale of whole systems.

## Structure

```mermaid
flowchart LR
    subgraph WMS[Warehouse management system]
        DB[(shipments table)]
        API[Reservation HTTP API]
    end
    subgraph Adapter[WMS channel adapter]
        OUT[Outbound poller + translator]
        IN[Inbound consumer + translator]
        CP[(checkpoint)]
    end
    DB --> OUT
    OUT --> CP
    OUT --> T1[(warehouse.shipments.dispatched)]
    T2[(warehouse.reservations.requested)] --> IN
    IN --> API
    T1 --> N[Notification service]
    O[Order service] --> T2
```

The outbound half polls the shipments table for rows changed since its checkpoint, translates each one into a `ShipmentDispatched` message, publishes it, and then advances the checkpoint. The inbound half consumes reservation commands, translates them into the WMS API's request format, calls the API, and acknowledges. Neither the order service nor the notification service knows that a WMS, a SQL table, or a legacy API exists.

## Example

The outbound adapter below polls with a compound checkpoint (timestamp and identifier) so that rows sharing a timestamp are not skipped, and publishes before advancing the checkpoint so that a crash causes a resend rather than a gap.

```typescript
interface WmsShipmentRow {
  SHIP_ID: number;
  ORD_REF: string;
  CARRIER_CD: string;
  TRACK_NO: string | null;
  STATUS_CD: "PK" | "DS" | "CN"; // packed, dispatched, canceled
  UPD_TS: Date;
}

interface WmsDatabase {
  query<T>(sql: string, params: unknown[]): Promise<T[]>;
}

interface Checkpoint { updatedAt: string; shipId: number }
interface CheckpointStore {
  load(name: string): Promise<Checkpoint | undefined>;
  save(name: string, checkpoint: Checkpoint): Promise<void>;
}

interface Publisher {
  publish(channel: string, message: { id: string; type: string; body: unknown }): Promise<void>;
}

interface ShipmentDispatched {
  orderId: string;
  shipmentId: string;
  carrier: string;
  trackingNumber: string;
  dispatchedAt: string;
}

const CARRIERS: Record<string, string> = { UP: "ups", FX: "fedex", DH: "dhl" };

function toShipmentDispatched(row: WmsShipmentRow): ShipmentDispatched | undefined {
  if (row.STATUS_CD !== "DS" || row.TRACK_NO === null) return undefined;
  return {
    orderId: row.ORD_REF.trim(),
    shipmentId: `wms-${row.SHIP_ID}`,
    carrier: CARRIERS[row.CARRIER_CD] ?? "other",
    trackingNumber: row.TRACK_NO.trim(),
    dispatchedAt: row.UPD_TS.toISOString(),
  };
}

export class ShipmentSourceAdapter {
  private static readonly NAME = "wms-shipments";

  constructor(
    private readonly wms: WmsDatabase,
    private readonly checkpoints: CheckpointStore,
    private readonly publisher: Publisher,
    private readonly pollIntervalMs = 5_000,
  ) {}

  async run(signal: AbortSignal): Promise<void> {
    let checkpoint =
      (await this.checkpoints.load(ShipmentSourceAdapter.NAME)) ?? { updatedAt: new Date(0).toISOString(), shipId: 0 };

    while (!signal.aborted) {
      const rows = await this.wms.query<WmsShipmentRow>(
        `select SHIP_ID, ORD_REF, CARRIER_CD, TRACK_NO, STATUS_CD, UPD_TS
           from SHIPMENTS
          where (UPD_TS > $1) or (UPD_TS = $1 and SHIP_ID > $2)
          order by UPD_TS, SHIP_ID
          fetch first 200 rows only`,
        [new Date(checkpoint.updatedAt), checkpoint.shipId],
      );

      for (const row of rows) {
        const event = toShipmentDispatched(row);
        if (event) {
          await this.publisher.publish("warehouse.shipments.dispatched", {
            id: `${event.shipmentId}:dispatched`, // stable id lets consumers drop resends
            type: "ShipmentDispatched",
            body: event,
          });
        }
        checkpoint = { updatedAt: row.UPD_TS.toISOString(), shipId: row.SHIP_ID };
        await this.checkpoints.save(ShipmentSourceAdapter.NAME, checkpoint);
      }

      if (rows.length < 200) await new Promise((resolve) => setTimeout(resolve, this.pollIntervalMs));
    }
  }
}
```

The inbound half consumes reservation commands and calls the WMS API. It translates errors, too: a 409 from the WMS means "already reserved," which is success for an at-least-once consumer.

```typescript
interface ReserveStock {
  reservationId: string;
  orderId: string;
  lines: { sku: string; quantity: number }[];
}

interface CommandConsumer<T> {
  subscribe(channel: string, handler: (command: T) => Promise<void>): void;
}

export class ReservationSinkAdapter {
  constructor(private readonly wmsBaseUrl: string, private readonly apiKey: string) {}

  attach(consumer: CommandConsumer<ReserveStock>): void {
    consumer.subscribe("warehouse.reservations.requested", (command) => this.reserve(command));
  }

  private async reserve(command: ReserveStock): Promise<void> {
    const response = await fetch(`${this.wmsBaseUrl}/api/v1/rsv`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": this.apiKey },
      body: JSON.stringify({
        RSV_REF: command.reservationId,
        ORD_REF: command.orderId,
        ITEMS: command.lines.map((l) => ({ ITEM_NO: l.sku, QTY: l.quantity })),
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (response.ok || response.status === 409) return; // 409: duplicate RSV_REF, already done
    throw new Error(`WMS reservation failed with HTTP ${response.status}`); // broker redelivers
  }
}

// Wiring, in the adapter's own process.
declare const wmsDb: WmsDatabase;
declare const checkpointStore: CheckpointStore;
declare const busPublisher: Publisher;
declare const reservationConsumer: CommandConsumer<ReserveStock>;

const shutdown = new AbortController();
new ReservationSinkAdapter("https://wms.internal.example.com", "wms-api-key-from-vault").attach(reservationConsumer);
void new ShipmentSourceAdapter(wmsDb, checkpointStore, busPublisher).run(shutdown.signal);
```

The legacy names (`SHIP_ID`, `ORD_REF`, `RSV_REF`) never leave the adapter. That is the adapter doing double duty as an [Anti-Corruption Layer](../anti-corruption-layer/).

## When to use

- You must integrate a packaged, legacy, or third-party application that you cannot change but that has a database, API, file drop, or user interface.
- Several consumers need data from the same system, and you want one adapter to publish it once rather than each consumer polling it.
- You want to keep an external system's proprietary model out of your services.
- You are migrating away from a system gradually and need it to emit and receive messages in the meantime.
- Standard sources and sinks (databases, object storage, search indexes, SaaS APIs) can be connected with off-the-shelf connectors instead of custom code.

## When to not use

- When you own the application and can change it. Publish messages from inside it through a [Messaging Gateway](../messaging-gateway/), ideally with an outbox, rather than reverse-engineering its database from outside.
- When you are connecting two messaging systems. That is a [Messaging Bridge](../messaging-bridge/).
- When a single consumer needs one synchronous query. A direct API call may be simpler than an asynchronous adapter.
- When reading the database directly would bypass business rules or licensing terms, and the vendor's API cannot provide what you need. Talk to the vendor before building a data-level adapter you will regret.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Integrates applications without changing them | Another component to deploy, monitor, and keep running |
| Keeps proprietary models out of consumers | Data-level adapters break when the vendor changes the schema |
| One adapter serves many consumers | Polling adds latency and load; change data capture needs privileges |
| Off-the-shelf connectors exist for common systems | The adapter can only publish what it can observe; intent is often lost |
| Isolates failures of the legacy system from the bus | Duplicates and gaps are possible around crashes and must be designed for |

The central tension is between non-intrusiveness and fidelity. The less you touch the application, the less you know about what really happened inside it. A row that changed status from `PK` to `DS` tells you the end state, not that a packer corrected a mistake in between. Higher-layer adapters (API, application events) carry more meaning but need more cooperation; lower-layer adapters (database, files) are always available but see only data. Choose the highest layer the application allows, and accept that a channel adapter is a boundary of trust: validate what you read, because the application never promised anyone it would be consistent for outside readers.

## Implementation notes

- **Checkpoint after publish.** Advance the checkpoint only after the message is confirmed. You will get occasional duplicates, never gaps, and consumers should be idempotent.
- **Use compound checkpoints.** A timestamp alone skips rows that share a timestamp across poll boundaries. Pair it with a unique, increasing key.
- **Beware clock and transaction visibility.** A row committed late with an earlier timestamp can slip behind the checkpoint. Use a small overlap window, a database sequence, or change data capture from the transaction log.
- **Keep translation at the edge.** Map to a [Canonical Data Model](../canonical-data-model/) inside the adapter, so consumers never see legacy codes.
- **Make the inbound side idempotent.** Pass a stable reference to the application (like `RSV_REF` above) so that redelivered commands do not create duplicate effects.
- **Respect the application's capacity.** An inbound adapter can overwhelm a legacy system during a backlog. Limit concurrency and rate.
- **Expose health.** Report lag (time since the last successful poll, checkpoint age) as metrics; a silent adapter looks the same as a quiet business day.

## Known uses

- Kafka Connect runs source connectors that read from external systems into Kafka topics and sink connectors that write topics to external systems.
- Debezium is a set of source connectors that turn database transaction logs into change event streams.
- Spring Integration provides inbound and outbound channel adapters for files, JDBC, HTTP, mail, and many other systems.
- Apache Camel components act as channel adapters between routes and hundreds of external technologies.

## Related patterns

- [Messaging Gateway](../messaging-gateway/): the in-application counterpart for code you own.
- [Messaging Bridge](../messaging-bridge/): connects messaging system to messaging system, where the adapter connects application to messaging system.
- [Message Translator](../message-translator/): converts formats; usually embedded in the adapter.
- [Service Activator](../service-activator/): connects a channel to a service inside an application you control, much like an inbound adapter.
- [Adapter](../adapter/): the object-level pattern of the same idea.
- [Anti-Corruption Layer](../anti-corruption-layer/): the domain-modeling motivation for keeping the legacy model behind the adapter.
- [Polling Consumer](../polling-consumer/): the polling technique an outbound adapter often uses against the application.
- [Message Endpoint](../message-endpoint/): the general concept; a channel adapter is an endpoint for an application that has none.

## References and further reading

- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe and Bobby Woolf, "Channel Adapter", enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/ChannelAdapter.html>
- Apache Kafka documentation, "Kafka Connect". <https://kafka.apache.org/documentation/#connect>
- Confluent documentation, "Kafka Connect". <https://docs.confluent.io/platform/current/connect/index.html>
- Debezium documentation. <https://debezium.io/documentation/reference/stable/index.html>
- Spring Integration reference, "Channel Adapter". <https://docs.spring.io/spring-integration/reference/channel-adapter.html>
- Apache Camel documentation, "Channel Adapter". <https://camel.apache.org/components/latest/eips/channel-adapter.html>
- Microsoft, "Anti-corruption Layer pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/anti-corruption-layer>
- Wikipedia, "Change data capture". <https://en.wikipedia.org/wiki/Change_data_capture>
