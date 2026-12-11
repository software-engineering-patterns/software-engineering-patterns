---
title: Key-Range Partitions
slug: key-range-partitions
category: distributed-systems
kind: pattern
summary: Partition data by contiguous, sorted ranges of keys so range scans stay efficient, and split or merge ranges as they grow, shrink, or get hot.
aliases:
  - Range Partitioning
  - Range Sharding
tags:
  - partitioning
  - sharding
  - range-queries
  - distributed-systems
related:
  - fixed-partitions
  - consistent-hashing
  - leader-and-followers
  - replicated-log
  - heartbeat
  - lease
---

# Key-Range Partitions

## Summary

Key-Range Partitions assigns each partition a contiguous slice of the sorted key space, such as "every key from `customer#4000` up to, but not including, `customer#7000`". Because neighboring keys live together, a range scan touches only the few partitions that overlap the range. Partitions split when they grow too large or too busy, so the layout adapts to the data instead of being fixed up front.

## Also known as

Range partitioning, range sharding. Bigtable calls the partitions tablets; HBase calls them regions; CockroachDB calls them ranges.

## Intent

Keep keys in sorted order across the cluster so that range queries are cheap, while still spreading data and load over many nodes by dividing the key space at chosen split points and adjusting those split points as the data changes.

## Problem

Picture an order-history service. Its main query is "show this customer's orders from the last 90 days", and the natural key is `customerId#orderDate#orderId`. If you hash that key to place it, as in [Fixed Partitions](../fixed-partitions/), each of the customer's orders lands on an arbitrary partition. Serving one page of history means asking every partition in the cluster and merging the answers. At 200 partitions that is 200 requests for a single customer screen, and the slowest of them sets your latency.

What you want is for all of a customer's orders to sit next to each other, sorted by date, on one partition, so the query becomes one seek and one sequential read. That requires placing data by key order, not by hash. Placing data by key order raises its own questions. Where do the boundaries go when you have no idea yet how keys will be distributed? What happens when one customer, or one day, gets far more traffic than the rest?

## Context and forces

- **Range queries matter.** Prefix scans, time windows, and paginated listings read many adjacent keys. Hash placement turns each of them into a scatter-gather across the cluster.
- **Key distribution is unknown and changes.** A boundary chosen at launch ("A to M, N to Z") rarely matches the real data a year later.
- **Hot spots are real.** Sorted placement keeps similar keys together, which also keeps similar load together. Monotonically increasing keys, such as timestamps, send every write to the last range.
- **Partitions must stay movable.** A partition that grows without bound eventually becomes too big to copy, recover, or rebalance.
- **Routing must stay cheap.** Clients need to map a key to its partition without consulting a central service on every request.
- **Split decisions need agreement.** Two nodes splitting the same range differently would corrupt the routing metadata.

## Solution

Sort the key space with a total order, usually byte-wise [lexicographic order](https://en.wikipedia.org/wiki/Lexicographic_order), and divide it into half-open ranges `[start, end)` that together cover every possible key with no gaps or overlaps. The first range starts at the empty key and the last one is unbounded at the top. Each range is a partition, owned by a node (and typically replicated).

A **range table** (sometimes a meta-range stored in the database itself) lists the ranges in order. To find a key's partition, binary-search the table for the last range whose start is less than or equal to the key. To serve a [range query](https://en.wikipedia.org/wiki/Range_query_(database)), find every range that overlaps the requested interval and read from each in order.

Ranges are not static. When a range exceeds a size or load threshold, its owner picks a split key (often the median key, or a key near the middle by size) and the coordinator replaces one range with two. Splitting is cheap because both halves initially stay on the same node; only the metadata changes. Later the coordinator may move one half to a less busy node. Small neighboring ranges can be merged.

The participants are:

- **Range table**: the sorted list of ranges with their owners and a version number.
- **Coordinator**: decides splits, merges, and moves, and publishes new versions of the range table. Usually a strongly consistent store or the leader of a small cluster.
- **Range owners**: storage nodes that serve reads and writes for their ranges, track range size and load, and reject keys outside their ranges.
- **Clients or routers**: cache the range table, route single-key requests and range scans, and refresh when told their table is stale.

## Structure

```mermaid
flowchart TB
    Client["Client"] -->|"scan customer#4512 orders"| Router["Router with cached range table"]
    Router -->|"customer#4000 to customer#7000"| R2["Range 2 on node B"]
    Coordinator["Coordinator"] -->|"split range 2 at customer#5500"| R2
    Coordinator -->|"publish table v8"| Router
    subgraph Ranges["Sorted key space"]
        R1["Range 1: empty to customer#4000"]
        R2
        R3["Range 3: customer#7000 to end"]
    end
```

The router binary-searches its cached table and sends the customer's scan to the single range that contains that customer's key prefix. Meanwhile, the owner of range 2 reports that the range has grown past its size limit. The coordinator chooses a split key, records two ranges where there was one, and publishes a new table version. Routers that still hold the old version get a "range moved or split" reply on their next request and refresh.

## Example

The range table below keeps ranges sorted by start key, routes point lookups and scans with binary search, and splits a range in place. JavaScript compares strings by UTF-16 code unit, which matches byte order for ASCII keys like these; see the implementation notes for binary keys.

```typescript
export type NodeId = string;

export interface KeyRange {
  readonly id: string;
  readonly start: string;        // inclusive; "" is the smallest key
  readonly end: string | null;   // exclusive; null means unbounded
  readonly owner: NodeId;
  readonly approxBytes: number;
}

export class RangeTable {
  private ranges: KeyRange[];
  private nextId = 1;

  constructor(initialOwner: NodeId, public version = 1) {
    this.ranges = [{ id: "r0", start: "", end: null, owner: initialOwner, approxBytes: 0 }];
  }

  all(): readonly KeyRange[] {
    return this.ranges;
  }

  /** Index of the last range whose start is <= key. */
  private indexFor(key: string): number {
    let lo = 0;
    let hi = this.ranges.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (this.ranges[mid].start <= key) lo = mid;
      else hi = mid - 1;
    }
    return lo;
  }

  rangeFor(key: string): KeyRange {
    return this.ranges[this.indexFor(key)];
  }

  /** Every range that overlaps [from, to). */
  rangesFor(from: string, to: string): KeyRange[] {
    const result: KeyRange[] = [];
    for (let i = this.indexFor(from); i < this.ranges.length; i++) {
      const range = this.ranges[i];
      if (range.start >= to) break;
      result.push(range);
    }
    return result;
  }

  split(rangeId: string, splitKey: string, newOwner?: NodeId): [KeyRange, KeyRange] {
    const i = this.ranges.findIndex((r) => r.id === rangeId);
    if (i < 0) throw new Error(`unknown range ${rangeId}`);
    const range = this.ranges[i];
    const insideRange = splitKey > range.start && (range.end === null || splitKey < range.end);
    if (!insideRange) throw new Error(`split key ${splitKey} is not inside range ${rangeId}`);

    const half = Math.floor(range.approxBytes / 2);
    const left: KeyRange = { ...range, end: splitKey, approxBytes: half };
    const right: KeyRange = {
      id: `r${this.nextId++}`,
      start: splitKey,
      end: range.end,
      owner: newOwner ?? range.owner,
      approxBytes: range.approxBytes - half,
    };
    this.ranges.splice(i, 1, left, right);
    this.version++;
    return [left, right];
  }

  recordWrite(key: string, bytes: number): KeyRange {
    const i = this.indexFor(key);
    const range = this.ranges[i];
    this.ranges[i] = { ...range, approxBytes: range.approxBytes + bytes };
    return this.ranges[i];
  }
}
```

A small split policy watches range sizes and asks the owner for a split key. Here the owner answers with the median of a sample of its keys.

```typescript
const MAX_RANGE_BYTES = 64 * 1024 * 1024;

interface RangeOwnerClient {
  sampleMedianKey(rangeId: string): Promise<string | undefined>;
}

export async function splitIfTooLarge(
  table: RangeTable,
  range: KeyRange,
  owners: RangeOwnerClient,
): Promise<boolean> {
  if (range.approxBytes < MAX_RANGE_BYTES) return false;
  const splitKey = await owners.sampleMedianKey(range.id);
  if (splitKey === undefined || splitKey === range.start) return false; // one huge key: cannot split
  table.split(range.id, splitKey);
  return true;
}

function orderKey(customerId: string, isoDate: string, orderId: string): string {
  return `customer#${customerId.padStart(8, "0")}#${isoDate}#${orderId}`;
}

// Usage: an order-history store.
const table = new RangeTable("history-a");
table.split("r0", orderKey("00004000", "", ""), "history-b");
table.split("r1", orderKey("00007000", "", ""), "history-c");

const key = orderKey("4512", "2026-11-28", "ord-99121");
console.log(table.rangeFor(key).owner); // "history-b"

const from = orderKey("4512", "2026-09-01", "");
const to = orderKey("4512", "2026-12-01", "");
console.log(table.rangesFor(from, to).map((r) => r.owner)); // ["history-b"]: one partition serves the scan

const fakeOwners: RangeOwnerClient = {
  sampleMedianKey: async () => orderKey("00005500", "", ""),
};
const hot = table.recordWrite(key, 70 * 1024 * 1024);
console.log(await splitIfTooLarge(table, hot, fakeOwners), table.all().length, table.version); // true 4 4
```

Notice how the key was designed: zero-padding the customer ID makes lexicographic order match numeric order, and putting the customer first keeps each customer's history contiguous. Key design is half of this pattern.

## When to use

- Your dominant queries read contiguous keys: per-customer histories, time windows within an entity, prefix lookups, paginated sorted listings.
- You cannot predict the key distribution in advance and want the layout to adapt automatically through splits.
- Data volume grows without a known ceiling, so partitions must stay small enough to move by splitting.
- You want related records colocated by key prefix so that multi-row operations on them touch one partition.
- You run (or buy) a system with a reliable coordinator for range metadata, such as a database that stores its range table in its own replicated meta-ranges.

## When to not use

- Access is almost entirely by exact key and you never scan. Hash placement with [Fixed Partitions](../fixed-partitions/) or [Consistent Hashing](../consistent-hashing/) spreads load more evenly with less machinery.
- Your keys increase monotonically (timestamps, sequence numbers) and you cannot redesign them. Every write goes to the last range, and splitting only moves the hot spot to a new last range.
- You have no strongly consistent store for the range table. Concurrent, uncoordinated splits corrupt routing.
- The dataset fits comfortably on one primary. A single node with a sorted index gives you range scans without partitioning at all.
- You need even write distribution for an append-heavy event stream and order across the whole stream does not matter.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Range scans touch only the ranges that overlap the query | Sorted placement concentrates load: sequential keys create hot spots |
| Layout adapts to the data through splits and merges | Splits, merges, and moves need a coordinator and careful metadata updates |
| Partitions stay small enough to move and recover quickly | Routing needs a sorted table and binary search, and clients must handle stale tables |
| Related records colocate by key prefix | Good performance depends heavily on key design |
| Splitting can start before any data exists by pre-splitting on known boundaries | Initial load on an empty table hits a single range unless you pre-split |

The central tension is between locality and balance. Keeping neighboring keys together is what makes scans fast, and it is also what makes one busy neighborhood overload one node. Hash partitioning has the opposite profile. You resolve the tension mostly through key design (put a high-cardinality, evenly accessed component first, and the sortable component second) and through load-based splitting, and you accept that a single, genuinely hot key cannot be split at all.

## Implementation notes

- **Compare bytes, not locale strings.** Real systems order keys as unsigned byte arrays. In TypeScript, store keys as `Uint8Array` and compare byte by byte if keys can contain non-ASCII or binary data; never use `localeCompare` for routing.
- **Pre-split for bulk loads.** If you know the boundaries (customer ID buckets, tenant IDs), create the ranges before loading so the first hours do not hammer a single node.
- **Split by load as well as size.** A small range can still be the busiest. Track queries per second per range and split hot ranges at a key that balances load, not bytes.
- **Avoid monotonic leading keys.** Prefix time-ordered keys with a bucket or entity ID, or accept a dedicated write path for the tail. Bigtable's and HBase's documentation both warn about timestamp-first row keys.
- **Keep splits metadata-only.** Split in place first, then move one half separately. This keeps the expensive part (copying data) decoupled from the routing change.
- **Use version checks on routing.** Owners must reject keys outside their current ranges and return the newer table version so clients refresh.
- **Protect ownership with leases.** Systems commonly give each range a leaseholder so that only one replica serves consistent reads for it at a time; see [Lease](../lease/).
- **Test the boundaries.** Most bugs live at range edges: the exact split key, the empty start key, and the unbounded end.

## Known uses

- Google Bigtable partitions each table into tablets by row-key range and splits tablets as they grow.
- Apache HBase, modeled on Bigtable, stores tables as regions with start and end row keys, splits regions automatically, and supports pre-splitting.
- CockroachDB divides its sorted key space into ranges, splits them by size and load, and finds them through meta ranges.
- Google Spanner shards data into key-range splits that it moves between servers for load balancing.
- MongoDB supports ranged sharding, where chunks cover contiguous ranges of the shard key, alongside hashed sharding.
- YugabyteDB and TiDB (TiKV regions) also partition by key range.

## Related patterns

- [Fixed Partitions](../fixed-partitions/): hash-based alternative with a fixed partition count; better spread, no efficient range scans.
- [Consistent Hashing](../consistent-hashing/): another hash-based placement scheme, computed from membership rather than a range table.
- [Leader and Followers](../leader-and-followers/): each range is typically a replicated group with a leader.
- [Replicated Log](../replicated-log/): how range replicas and the range metadata stay consistent.
- [Lease](../lease/): range leaseholders serve reads without a round of consensus.
- [Heartbeat](../heartbeat/): lets the coordinator notice failed owners and reassign their ranges.

## References and further reading

- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023. <https://martinfowler.com/books/patterns-distributed.html>
- Unmesh Joshi, "Key-Range Partitions", martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/key-range-partitions.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017, chapter 6, "Partitioning". <https://dataintensive.net/>
- Fay Chang et al., "Bigtable: A Distributed Storage System for Structured Data", OSDI 2006. <https://research.google/pubs/bigtable-a-distributed-storage-system-for-structured-data/>
- James C. Corbett et al., "Spanner: Google's Globally-Distributed Database", OSDI 2012. <https://www.usenix.org/conference/osdi12/technical-sessions/presentation/corbett>
- Cockroach Labs, "Distribution Layer", CockroachDB documentation. <https://www.cockroachlabs.com/docs/stable/architecture/distribution-layer>
- Wikipedia, "Partition (database)". <https://en.wikipedia.org/wiki/Partition_(database)>
