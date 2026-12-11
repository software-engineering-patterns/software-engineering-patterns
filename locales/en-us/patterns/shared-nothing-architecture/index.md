---
title: Shared-Nothing Architecture
slug: shared-nothing-architecture
category: architecture
kind: pattern
summary: Build a system from independent nodes that each own their own processor, memory, and storage, partition the data among them, and let them coordinate only by passing messages.
aliases:
  - Shared nothing
  - SN architecture
tags:
  - scalability
  - distributed-systems
  - partitioning
  - databases
related:
  - sharding
  - consistent-hashing
  - space-based-architecture
  - cell-based-architecture
  - database-per-service
  - scatter-gather
  - saga
  - two-phase-commit
---

# Shared-Nothing Architecture

## Summary

In a shared-nothing architecture every node is self-sufficient: it has its own CPU, memory, and disk, and it owns a partition of the data outright. No two nodes share memory or storage, so there is no central resource to contend for. Nodes cooperate only by sending messages over the network, which lets the system scale by adding nodes, and limits the damage when one of them fails.

## Also known as

Shared nothing, or SN. Michael Stonebraker named and argued for the approach in "The Case for Shared Nothing" (1986), contrasting it with shared-memory and shared-disk designs.

## Intent

Achieve near-linear scalability and independent failure by eliminating every shared resource that nodes would otherwise contend for, so that adding a node adds capacity without adding coordination.

## Problem

Suppose you run an order service on one large database server. As the business grows you buy a bigger machine, then a bigger one, until there is no bigger one to buy. You try putting several application servers in front of a shared storage array, but now every server contends for the same disks, the same lock manager, and the same buffer cache coherence traffic. Adding the fifth server gives you a fraction of the throughput the second one did. And when the storage array has a bad afternoon, every server goes down with it.

The underlying problem is contention for shared resources. Any resource that every node touches on every request, whether memory, a disk array, a lock table, or a single database, becomes both the throughput ceiling and the [single point of failure](https://en.wikipedia.org/wiki/Single_point_of_failure).

## Context and forces

- **Vertical scaling ends.** Bigger machines cost disproportionately more and eventually do not exist.
- **Shared resources need coordination.** Shared memory needs cache coherence; shared disks need distributed lock managers. Both scale poorly as nodes are added.
- **Most work touches a small slice of data.** A single customer's orders, a single account, a single device's telemetry.
- **Some work spans many slices.** Reports, global uniqueness, transfers between accounts.
- **Failures should be local.** Losing one machine should affect only the data that machine owns.
- **Networks are slower and less reliable than memory buses.** Every cross-node interaction has a cost.

## Solution

Divide the data into partitions and give each partition to exactly one node, which holds it on its own local storage and serves it from its own memory and CPU. Route each request to the node that owns the data it needs. Keep nodes ignorant of each other's internals; when work must span partitions, the nodes exchange messages.

The participants are:

- **Node**: a complete, independent unit of compute, memory, and storage. It runs the same software as its peers but holds a different slice of the data.
- **Partitioning function**: maps a key, such as a customer ID, to the partition that owns it. Common choices are hash partitioning, range partitioning, and [Consistent Hashing](../consistent-hashing/).
- **Router or coordinator**: sends each request to the owning node. It can be a separate tier, a smart client library, or any node that forwards requests it does not own.
- **Replicas** (usually): copies of each partition on other nodes, kept for availability. Replicas are owned copies, not shared storage: each node writes its own disk.
- **Cross-partition protocol**: how multi-partition work is done, such as scatter-gather queries, [Two-Phase Commit](../two-phase-commit/), or a [Saga](../saga/).

The key design move is choosing a partition key so that most operations touch exactly one partition. When that holds, nodes do not talk to each other at all on the hot path, and throughput grows with the node count.

## Structure

```mermaid
flowchart TB
    C[Clients] --> R[Router: partition = hash of key]
    R --> N1
    R --> N2
    R --> N3
    subgraph N1[Node 1]
      CPU1[CPU + memory] --- D1[(Local disk:<br/>partitions 0-3)]
    end
    subgraph N2[Node 2]
      CPU2[CPU + memory] --- D2[(Local disk:<br/>partitions 4-7)]
    end
    subgraph N3[Node 3]
      CPU3[CPU + memory] --- D3[(Local disk:<br/>partitions 8-11)]
    end
    N1 <-. messages .-> N2
    N2 <-. messages .-> N3
```

The router computes the partition for each request and forwards it to the node that owns it. Each node does its work using only its own processor, memory, and disk. The dotted lines are the only coupling: messages for replication, rebalancing, and the occasional cross-partition operation. Compare this with shared-disk designs, where every node would point at one storage box, or shared-memory designs, where every processor would point at one memory.

## Example

The TypeScript below models an order ledger partitioned by customer. Each node owns its own store; the cluster routes single-customer operations to one node and fans out the one query that needs every node. In production the nodes would be separate processes or machines, and `OrderNode` would be a network client, but the routing and the boundaries are the same.

```typescript
import { createHash } from "node:crypto";

interface Order {
  orderId: string;
  customerId: string;
  totalCents: number;
  placedAt: string;
}

// A node: its own storage, nothing shared with peers.
class OrderNode {
  private readonly ordersByCustomer = new Map<string, Order[]>();

  constructor(public readonly nodeId: string) {}

  async placeOrder(order: Order): Promise<void> {
    const list = this.ordersByCustomer.get(order.customerId) ?? [];
    if (list.some((o) => o.orderId === order.orderId)) return; // idempotent
    list.push(order);
    this.ordersByCustomer.set(order.customerId, list);
  }

  async ordersFor(customerId: string): Promise<Order[]> {
    return [...(this.ordersByCustomer.get(customerId) ?? [])];
  }

  // Local partial aggregate; the coordinator merges the partials.
  async revenueSince(since: string): Promise<number> {
    let sum = 0;
    for (const orders of this.ordersByCustomer.values()) {
      for (const o of orders) if (o.placedAt >= since) sum += o.totalCents;
    }
    return sum;
  }
}

class OrderCluster {
  constructor(
    private readonly nodes: readonly OrderNode[],
    private readonly partitionCount = 64,
  ) {
    if (nodes.length === 0) throw new Error("cluster needs at least one node");
  }

  private partitionOf(customerId: string): number {
    const digest = createHash("sha256").update(customerId).digest();
    return digest.readUInt32BE(0) % this.partitionCount;
  }

  // Fixed partitions assigned round-robin; rebalancing moves whole partitions.
  private nodeFor(customerId: string): OrderNode {
    return this.nodes[this.partitionOf(customerId) % this.nodes.length]!;
  }

  // Single-partition: touches exactly one node.
  placeOrder(order: Order): Promise<void> {
    return this.nodeFor(order.customerId).placeOrder(order);
  }

  ordersFor(customerId: string): Promise<Order[]> {
    return this.nodeFor(customerId).ordersFor(customerId);
  }

  // Cross-partition: scatter to all nodes, gather partial results.
  async revenueSince(since: string): Promise<number> {
    const partials = await Promise.all(this.nodes.map((n) => n.revenueSince(since)));
    return partials.reduce((a, b) => a + b, 0);
  }
}

// Usage
const cluster = new OrderCluster([new OrderNode("a"), new OrderNode("b"), new OrderNode("c")]);

await cluster.placeOrder({ orderId: "o-1001", customerId: "cust-42", totalCents: 4_999, placedAt: "2026-03-01T10:00:00Z" });
await cluster.placeOrder({ orderId: "o-1002", customerId: "cust-7", totalCents: 12_500, placedAt: "2026-03-01T10:05:00Z" });
await cluster.placeOrder({ orderId: "o-1003", customerId: "cust-42", totalCents: 1_250, placedAt: "2026-03-02T09:00:00Z" });

console.log(await cluster.ordersFor("cust-42"));                // one node answers
console.log(await cluster.revenueSince("2026-03-01T00:00:00Z")); // all nodes answer
```

Notice what the partition key buys you. Placing an order and listing a customer's orders involve one node and no coordination. The revenue report is the exception: it visits every node, so its latency is set by the slowest node, and its cost grows with the cluster. Something like "move store credit from one customer to another" would be worse still, because it writes to two partitions that may live on different nodes and needs a cross-partition protocol.

## When to use

- Data volume or write throughput has outgrown a single machine and will keep growing.
- The workload has a natural partition key (customer, tenant, account, device, region) and most operations touch one key.
- You want failures to affect only part of the data rather than all of it.
- You are building or choosing a data platform for large-scale analytics, where massively parallel scans over partitioned data are the core workload.
- You want to scale by adding commodity machines rather than buying ever-larger ones.

## When to not use

- Data fits comfortably on one well-provisioned database server, with headroom. A single node is simpler, cheaper, and supports transactions and joins freely.
- Most operations span many partitions: global joins, frequent multi-entity transactions, or graph traversals with no locality.
- There is no good partition key, so any choice creates hot spots (one celebrity account, one giant tenant) that a single node cannot handle.
- Your team cannot yet operate distributed data: rebalancing, replica repair, and partial failures are now everyday work.
- Strong, cross-entity consistency is essential and the cost of distributed transactions would dominate.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Near-linear scaling for single-partition work, because nodes do not contend | Cross-partition queries and transactions are slow, complex, or both |
| No shared resource to become a bottleneck or single point of failure | Choosing the partition key is hard to undo, and a poor choice creates hot spots |
| Failures are contained to the partitions a node owns | Rebalancing data when adding or removing nodes is expensive and risky |
| Runs on commodity hardware | Operational complexity: many machines, replication, monitoring, partial failures |
| Each node is simple: local storage, local locks, local caching | Global constraints (unique email across all customers) need extra machinery |

The central tension is between independence and cooperation. Shared-nothing systems are fast exactly to the degree that nodes do not need each other, and every operation that crosses a partition boundary pays the full price of distribution. Resolve it by modeling around the partition key: put data that changes together on the same partition, denormalize where a cross-partition read would otherwise be common, and accept asynchronous or eventually consistent approaches for the rare operations that truly span partitions.

## Implementation notes

- **Use many more partitions than nodes.** Fixed partitions (as in the example) let you rebalance by moving whole partitions instead of rehashing every key. See [Fixed Partitions](../fixed-partitions/) and [Key-Range Partitions](../key-range-partitions/).
- **Replicate for availability, not for sharing.** Each replica lives on another node's own disk and is updated by messages, typically with [Leader and Followers](../leader-and-followers/).
- **Watch for hot keys.** Monitor load per partition, and be ready to split a hot partition or give an outsized tenant its own node.
- **Make cross-partition work explicit.** Expose it as a distinct, slower code path (scatter-gather, saga) so nobody adds one by accident.
- **Do not confuse shared-nothing with stateless.** Stateless application servers in front of one shared database are the opposite of shared-nothing at the data tier, however many servers you run.

## Known uses

- Teradata, one of the earliest commercial massively parallel processing databases, is a shared-nothing design.
- Google's MapReduce and Bigtable, and open-source descendants such as Apache Hadoop and Apache HBase, rely on shared-nothing clusters of commodity machines.
- Apache Cassandra, CockroachDB, Vitess for MySQL, and Citus for PostgreSQL partition data across nodes that each own their storage.
- VoltDB (based on the H-Store research project) assigns partitions to single-threaded execution sites that share nothing.

## Related patterns

- [Sharding](../sharding/): the data-partitioning technique that shared-nothing systems use; shared-nothing describes the whole node, not only the data.
- [Consistent Hashing](../consistent-hashing/): a partitioning function that reduces data movement when nodes join or leave.
- [Space-Based Architecture](../space-based-architecture/): scales by sharing data through a replicated in-memory grid, the opposite choice for the data tier.
- [Cell-Based Architecture](../cell-based-architecture/): applies shared-nothing thinking to entire service stacks to limit the blast radius of failures.
- [Database per Service](../database-per-service/): the same "own your data" rule, applied between services instead of between nodes.
- [Scatter-Gather](../scatter-gather/): the standard way to answer a query that spans partitions.
- [Saga](../saga/) and [Two-Phase Commit](../two-phase-commit/): two ways to coordinate a change that crosses partitions.

## References and further reading

- Michael Stonebraker, "The Case for Shared Nothing", *IEEE Database Engineering Bulletin* 9(1), 1986. <https://dsf.berkeley.edu/papers/hpts85-nothing.pdf>
- David DeWitt and Jim Gray, "Parallel Database Systems: The Future of High Performance Database Systems", *Communications of the ACM* 35(6), 1992. <https://doi.org/10.1145/129888.129894>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, chapter 6, "Partitioning". <https://dataintensive.net/>
- Jeffrey Dean and Sanjay Ghemawat, "MapReduce: Simplified Data Processing on Large Clusters", OSDI, 2004.
- Robert Kallman et al., "H-Store: A High-Performance, Distributed Main Memory Transaction Processing System", *Proceedings of the VLDB Endowment* 1(2), 2008.
- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023.
- Wikipedia, "Shared-nothing architecture". <https://en.wikipedia.org/wiki/Shared-nothing_architecture>
