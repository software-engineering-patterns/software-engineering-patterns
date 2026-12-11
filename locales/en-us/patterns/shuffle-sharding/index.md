---
title: Shuffle Sharding
slug: shuffle-sharding
category: resilience
kind: pattern
summary: Give each customer its own small, pseudo-randomly chosen combination of workers from a shared pool, so that a problem caused by one customer affects only the few others whose combinations overlap completely with it.
aliases:
  - Shuffle Shards
tags:
  - fault-isolation
  - multi-tenancy
  - availability
  - cloud
related:
  - sharding
  - bulkhead
  - cell-based-architecture
  - consistent-hashing
  - throttling
  - rate-limiting
  - retry
  - quarantine
---

# Shuffle Sharding

## Summary

Shuffle sharding assigns each customer (tenant, domain, account) to a small subset of the workers in a shared fleet, chosen so that different customers get different combinations. When one customer sends traffic that crashes or overwhelms its workers, only customers whose subset overlaps entirely with the bad one lose service, and with enough workers that is a tiny fraction. Clients retry across the workers in their own subset, so partial overlap costs little.

## Also known as

Shuffle shards. The technique was described publicly by Amazon Web Services engineers, notably Colm MacCárthaigh, who used it in Amazon Route 53.

## Intent

Shrink the blast radius of a failure caused by a single customer in a multi-tenant fleet far below what plain sharding can achieve, without giving each customer dedicated hardware.

## Problem

A software-as-a-service platform runs an order-ingestion API for a few thousand merchants on a fleet of eight identical servers behind a load balancer. One merchant's integration starts sending a malformed bulk request that triggers a parser bug and crashes whichever server receives it. The client retries, of course. Within a minute the request has visited every server, all eight are crash-looping, and every merchant is down. One customer's bad input became everyone's outage, because in a fully shared fleet every customer shares fate with every other.

The classic fix is [sharding](../sharding/): split the fleet into four shards of two servers each and assign every merchant to one shard. Now the poison request takes down only one shard, and the blast radius drops from 100 percent of merchants to 25 percent. That is better, and it is still a quarter of your customers. To get it lower you need more, smaller shards, which means less redundancy per merchant, or more servers, which costs money. Shuffle sharding gets a far smaller blast radius from the same eight servers.

## Context and forces

- **Multi-tenancy is efficient.** Sharing a fleet among many customers keeps utilization high and costs low. Dedicated capacity per customer is usually unaffordable.
- **Some failures follow the customer.** Poison requests, abusive traffic, a [denial-of-service attack](https://en.wikipedia.org/wiki/Denial-of-service_attack) aimed at one domain, or one tenant's pathological query: these move wherever that customer's traffic goes, including on retry.
- **Retries spread the damage.** A client that retries on another server is a good thing for random faults and a bad thing for customer-specific ones.
- **Redundancy per customer still matters.** Each customer needs more than one worker so that ordinary single-server failures do not affect it.
- **Fleet size is fixed by cost.** You want better isolation without buying more servers.
- **Routing must be cheap and consistent.** Every router, client, or DNS response must agree on each customer's workers without a lookup on the hot path.

## Solution

Instead of carving the fleet into a few disjoint shards, give each customer a *shuffle shard*: a combination of k workers chosen from the n in the fleet. Different customers get different combinations. Because the number of possible combinations is the [binomial coefficient](https://en.wikipedia.org/wiki/Binomial_coefficient) "n choose k", even a small fleet yields many distinct shards. With n = 8 and k = 2, there are 28 combinations instead of four disjoint shards.

Now trace the poison request again. It takes down the two workers in merchant A's shuffle shard. Another merchant loses *all* of its workers only if its combination is the same pair, which for a random assignment happens with probability 1 in 28 (about 3.6 percent), versus 25 percent with plain sharding. About half the merchants share one of the two workers, but they still have a healthy second worker, and a client that retries within its shard keeps working. The arithmetic improves quickly with scale: Route 53 assigns each hosted zone four name servers out of 2,048 virtual name servers, which gives roughly 730 billion combinations.

The participants are:

- **Worker pool**: n interchangeable workers (servers, queues, partitions, name servers).
- **Shard assignment**: a deterministic function from customer identity to k workers, usually hash-based so that every router computes the same answer without coordination, or a stored assignment that guarantees a maximum overlap between any two customers.
- **Shard-aware router or client**: sends each customer's requests only to its k workers, and retries across them.
- **Fault-tolerant client behavior**: on failure, try another worker in the same shard; never spill over to workers outside it, or the isolation is gone.

Shuffle sharding differs from its relatives in what it isolates. [Sharding](../sharding/) partitions *data* so that each item lives in one place; shuffle sharding is about isolating *customers' fate* on stateless or replicated capacity. A [Bulkhead](../bulkhead/) carves resources into fixed compartments; shuffle sharding creates overlapping compartments, many more than the physical resources would allow. [Cell-Based Architecture](../cell-based-architecture/) builds complete, disjoint copies of a stack; shuffle sharding often runs *inside* a cell, or across the hosts of one. [Consistent Hashing](../consistent-hashing/) places keys with minimal movement when nodes change; a close relative of it can implement a shuffle shard assignment, as the example below does.

## Structure

```mermaid
flowchart LR
    A[Merchant A] --> W1
    A --> W4
    B[Merchant B] --> W1
    B --> W6
    C[Merchant C] --> W3
    C --> W4
    D[Merchant D] --> W2
    D --> W7
    subgraph Pool[Worker pool, n = 8, k = 2]
        W1[w1]
        W2[w2]
        W3[w3]
        W4[w4]
        W5[w5]
        W6[w6]
        W7[w7]
        W8[w8]
    end
```

If merchant A's poison request kills w1 and w4, merchant B still has w6, merchant C still has w3, and merchant D is untouched. Only a merchant assigned exactly {w1, w4} would be fully down. Each merchant's client knows its own two workers and retries between them.

## Example

The assignment uses [rendezvous hashing](https://en.wikipedia.org/wiki/Rendezvous_hashing): score every worker by hashing it together with the merchant ID, and take the k highest scores. Every router computes the same shard without shared state, and when a worker is added or removed, only the merchants whose top-k set included it change.

```typescript
import { createHash } from "node:crypto";

function score(customerId: string, workerId: string): bigint {
  return createHash("sha256").update(`${customerId}|${workerId}`).digest().readBigUInt64BE(0);
}

/** Deterministically picks shardSize workers for a customer (top-k rendezvous hashing). */
export function shuffleShard(customerId: string, workerIds: readonly string[], shardSize: number): string[] {
  if (shardSize < 1 || shardSize > workerIds.length) {
    throw new RangeError(`shard size ${shardSize} invalid for ${workerIds.length} workers`);
  }
  return workerIds
    .map((id) => ({ id, score: score(customerId, id) }))
    .sort((a, b) => (a.score === b.score ? 0 : a.score > b.score ? -1 : 1))
    .slice(0, shardSize)
    .map((entry) => entry.id);
}

function choose(n: number, k: number): number {
  let result = 1;
  for (let i = 1; i <= k; i++) result = (result * (n - k + i)) / i;
  return Math.round(result);
}

/** Odds that a random other customer shares all, or at least one, of a shard's workers. */
export function overlapOdds(workers: number, shardSize: number) {
  const shards = choose(workers, shardSize);
  return {
    distinctShards: shards,
    fullOverlap: 1 / shards,
    anyOverlap: 1 - choose(workers - shardSize, shardSize) / shards,
  };
}

console.log(overlapOdds(8, 2));   // { distinctShards: 28, fullOverlap: ~0.036, anyOverlap: ~0.46 }
console.log(overlapOdds(100, 5)); // 75,287,520 shards; full overlap about 1 in 75 million
```

The router sends each merchant's requests only to its shard. It starts at a random worker within the shard to spread load, and on a failure it tries the next worker in the same shard. It never escapes the shard, because escaping is exactly what let one poison request take down the whole fleet.

```typescript
export interface OrderBatch {
  merchantId: string;
  orders: { externalId: string; totalCents: number }[];
}

export interface IngestionWorker {
  readonly id: string;
  ingest(batch: OrderBatch, signal: AbortSignal): Promise<{ accepted: number }>;
}

export class ShardExhaustedError extends Error {
  constructor(merchantId: string, public readonly causes: unknown[]) {
    super(`all workers in the shard for merchant ${merchantId} failed`);
    this.name = "ShardExhaustedError";
  }
}

export class ShuffleShardRouter {
  private readonly workers: Map<string, IngestionWorker>;

  constructor(workers: IngestionWorker[], private readonly shardSize: number, private readonly timeoutMs = 2_000) {
    this.workers = new Map(workers.map((worker) => [worker.id, worker]));
  }

  shardFor(merchantId: string): string[] {
    return shuffleShard(merchantId, [...this.workers.keys()], this.shardSize);
  }

  async ingest(batch: OrderBatch): Promise<{ accepted: number; workerId: string }> {
    const shard = this.shardFor(batch.merchantId);
    const start = Math.floor(Math.random() * shard.length);
    const causes: unknown[] = [];

    for (let attempt = 0; attempt < shard.length; attempt++) {
      const workerId = shard[(start + attempt) % shard.length]!;
      const worker = this.workers.get(workerId)!;
      try {
        const result = await worker.ingest(batch, AbortSignal.timeout(this.timeoutMs));
        return { ...result, workerId };
      } catch (error) {
        causes.push(error); // try the next worker in this shard, never outside it
      }
    }
    throw new ShardExhaustedError(batch.merchantId, causes);
  }
}
```

Usage is ordinary. Note that the shard size is a product decision: k = 2 tolerates one ordinary worker failure per merchant; k = 3 tolerates two, at the cost of more merchants sharing each worker.

```typescript
declare function connectWorker(id: string): IngestionWorker;

const fleet = ["w1", "w2", "w3", "w4", "w5", "w6", "w7", "w8"].map(connectWorker);
const router = new ShuffleShardRouter(fleet, 2);

console.log(router.shardFor("merchant-acme")); // for example [ 'w3', 'w7' ]

const receipt = await router.ingest({
  merchantId: "merchant-acme",
  orders: [{ externalId: "A-1001", totalCents: 4_599 }],
});
console.log(`accepted ${receipt.accepted} orders on ${receipt.workerId}`);
```

## When to use

- A multi-tenant fleet of interchangeable workers where some failures are triggered by, and follow, a specific customer: poison requests, abusive load, targeted attacks.
- You already shard, and the blast radius of one shard is still too large.
- Dedicated per-customer capacity is too expensive, but you want much of its isolation.
- Clients or routers can be made shard-aware and retry within a fixed set of workers (DNS name server sets, client libraries, a routing layer).
- The fleet is large enough that n choose k is big; isolation improves dramatically as n grows.

## When to not use

- Failures are not customer-correlated, such as a shared database outage or a bad deployment to every worker. Shuffle sharding does nothing for those; use [Cell-Based Architecture](../cell-based-architecture/) and staged deployments.
- Workers are stateful and each customer's data must live in one place. Use ordinary [Sharding](../sharding/) for the data, and consider shuffle sharding only for the stateless layer in front.
- The fleet is tiny (three or four workers). There are too few combinations to matter.
- You cannot control routing or client retry behavior, so requests will spill onto any worker anyway.
- A few customers are so large that they need most of the fleet. Give them dedicated capacity instead.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Blast radius of a customer-triggered failure falls from 1/shards to roughly 1/(n choose k) | Every customer gets only k workers, which caps its peak throughput |
| Uses the same hardware as plain sharding | Routing and clients must be shard-aware and retry correctly |
| Assignment can be computed deterministically, without a lookup service | Fleet changes move some customers between workers; caches and connections reset |
| Partial overlap is survivable with in-shard retries | Random assignment can still give two customers identical shards unless you check |
| Combines well with cells, throttling, and quarantine | Harder to explain and to debug than "customer X is on shard 3" |

The central tension is between per-customer capacity and isolation. A larger k gives each customer more redundancy and more throughput, but more customers share each worker. A smaller k isolates better but leaves each customer with fewer workers. Choose k from the redundancy each customer needs (usually two to four), then grow n to buy isolation. Shuffle sharding also contains a failure rather than preventing it, so pair it with per-customer [Throttling](../throttling/) or [Rate Limiting](../rate-limiting/) to make the triggering event rarer.

## Implementation notes

- **Retry within the shard only.** The single most common mistake is a client or load balancer that falls back to "any healthy worker". That reconnects every customer's fate.
- **Check for identical shards.** Hash-based assignment can, rarely, give two large customers the same combination. AWS's open-source Infima library includes a stateful shuffle sharder that avoids handing out shards that overlap too much with ones already assigned; you can also store assignments and reject a new one that overlaps too much with existing large tenants.
- **Keep assignment stable.** Rendezvous or consistent hashing limits reshuffling when the fleet changes. A plain seeded shuffle over a list reshuffles everyone when the list changes.
- **Combine with quarantine.** Once you know which customer is triggering the failure, move them to an isolated pool ([Quarantine](../quarantine/)) or block the poison request, so their workers can recover.
- **Shard at every layer.** Isolation is only as good as the least-sharded layer. If every customer still shares one queue or one database connection pool, that is the blast radius.
- **Watch per-worker hot spots.** With small n, random assignment can put several heavy customers on one worker. Monitor per-worker load and adjust assignments for outliers.
- **Simulate.** Before rollout, compute overlap statistics across your real customer list, and test by injecting a poison request for one customer and measuring how many others lose service.

## Known uses

- Amazon Route 53 assigns each hosted zone a set of four name servers drawn from a large pool, so that a denial-of-service attack on one domain does not take down DNS for other domains.
- AWS describes shuffle sharding as a workload isolation technique across several services in the Amazon Builders' Library.
- AWS Labs' open-source Infima library (Java) provides simple and stateful shuffle sharders and utilities for zone-aware sharding.
- Grafana Mimir and Grafana Loki support shuffle sharding of tenants across ingesters and other components to isolate noisy tenants.

## Related patterns

- [Sharding](../sharding/): partitions data into disjoint shards; shuffle sharding gives each customer an overlapping combination of workers.
- [Bulkhead](../bulkhead/): fixed compartments of resources; shuffle shards are many overlapping compartments.
- [Cell-Based Architecture](../cell-based-architecture/): isolates whole stacks; shuffle sharding often operates inside a cell.
- [Consistent Hashing](../consistent-hashing/): a way to compute stable assignments when the worker set changes.
- [Throttling](../throttling/) and [Rate Limiting](../rate-limiting/): reduce the chance one customer overloads its shard.
- [Retry](../retry/): must be scoped to the shard for isolation to hold.
- [Quarantine](../quarantine/): moves an identified offender out of the shared pool.

## References and further reading

- Colm MacCárthaigh, "Workload isolation using shuffle-sharding", Amazon Builders' Library. <https://aws.amazon.com/builders-library/workload-isolation-using-shuffle-sharding/>
- Colm MacCárthaigh, "Shuffle Sharding: Massive and Magical Fault Isolation", AWS Architecture Blog, 2014. <https://aws.amazon.com/blogs/architecture/shuffle-sharding-massive-and-magical-fault-isolation/>
- AWS Labs, Route 53 Infima library. <https://github.com/awslabs/route53-infima>
- Amazon Web Services, *AWS Fault Isolation Boundaries* whitepaper.
- David G. Thaler and Chinya V. Ravishankar, "Using name-based mappings to increase hit rates", *IEEE/ACM Transactions on Networking*, 1998. The original description of rendezvous hashing.
- Wikipedia, "Rendezvous hashing". <https://en.wikipedia.org/wiki/Rendezvous_hashing>
- Microsoft, "Sharding pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/sharding>
