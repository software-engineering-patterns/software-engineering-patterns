---
title: Peer-to-Peer Architecture
slug: peer-to-peer-architecture
category: architecture
kind: pattern
summary: Build a system from equal nodes that each act as both client and server, sharing resources directly with one another instead of through a central server.
aliases:
  - P2P
  - Peer-to-peer network
tags:
  - architecture-style
  - distributed-systems
  - decentralization
  - networking
related:
  - client-server-architecture
  - gossip-dissemination
  - consistent-hashing
  - leaderless-replication
  - conflict-free-replicated-data-type
  - heartbeat
  - broker
  - version-vector
---

# Peer-to-Peer Architecture

## Summary

In a [peer-to-peer](https://en.wikipedia.org/wiki/Peer-to-peer) (P2P) architecture, every node is a peer: it consumes resources from other peers and provides resources to them, playing client and server at once. Peers find each other, exchange data directly, and keep the system running as they join and leave. Capacity grows with participation, and there is no central server to overload, pay for, or shut down.

## Also known as

P2P, peer-to-peer network. Overlay network describes the logical network that peers form on top of the physical one.

## Intent

Distribute storage, bandwidth, and computation across many equal participants so that the system scales with the number of participants, survives the loss of any of them, and does not depend on a single owner or a single point of failure.

## Problem

A retail chain has 900 stores, each with a dozen self-checkout kiosks and price displays. Every Monday morning, headquarters publishes a 2 GB update: the new catalog, product images, and a software patch. Every device downloads it from a central update server over each store's modest internet connection.

The result is predictable. At 6 a.m. roughly 10,000 devices hit the update server together. The server's bandwidth saturates and downloads crawl. Each store's uplink carries twelve identical copies of the same 2 GB file, one per kiosk, so the store's card payments slow down during the update. The cloud egress bill is enormous. When the update server has an outage, no store gets the update at all.

The kiosks in a store sit on the same local network and have spare disk and bandwidth most of the day. If each kiosk could fetch pieces of the update from its neighbors, the store would download the update once, and the central server would serve a fraction of the traffic.

## Context and forces

- **Demand scales with participants.** In client-server, more clients means more server load. You want more participants to mean more capacity instead.
- **Resources sit at the edge.** The devices themselves have idle storage, bandwidth, and CPU.
- **Participants come and go.** Peers crash, sleep, reboot, and lose connectivity. Turnover (churn) is normal, not exceptional.
- **No one is fully trusted.** A peer may be buggy, out of date, or malicious, so data must be verifiable.
- **Discovery is hard without a center.** A new peer must find others without a well-known server, or with only a minimal one.
- **Networks get in the way.** Firewalls and NAT (network address translation) devices block inbound connections, which peers need.
- **Consistency is harder.** Without a single authority, peers can disagree about the current state.

## Solution

Give every node the same software and the same responsibilities. Each peer:

- **Provides** some resource to other peers: file pieces, storage space, relay bandwidth, compute.
- **Consumes** resources from other peers when it needs them.
- **Maintains a partial view** of the network: a list of some other peers, refreshed as peers come and go. No peer needs to know everyone.
- **Locates resources** through the overlay, either by asking neighbors or by using a structured lookup scheme.
- **Verifies** what it receives, typically with cryptographic hashes, because it cannot trust the sender.

RFC 5694 characterizes a P2P system as one where the elements that share resources both provide services to and request services from each other. Within that broad definition, designs differ in how they find things:

- **Unstructured overlays** connect peers more or less at random. Lookups flood or random-walk through neighbors, as early [Gnutella](https://en.wikipedia.org/wiki/Gnutella) did. Simple and robust to churn, but searches are expensive and not guaranteed to succeed.
- **Structured overlays** arrange peers so that each key has a deterministic home, usually through a [distributed hash table](https://en.wikipedia.org/wiki/Distributed_hash_table) (DHT) such as Chord or [Kademlia](https://en.wikipedia.org/wiki/Kademlia). Any key is found in a logarithmic number of hops.
- **Hybrid designs** keep a small central element for one job (indexing, bootstrapping, or coordination) and do the heavy lifting peer to peer. Napster had a central index with peer-to-peer transfers; BitTorrent uses trackers or a DHT to find peers, then exchanges file pieces directly.

The defining difference from [Client-Server Architecture](../client-server-architecture/) is symmetry. A server never asks a client for anything; a peer routinely asks the same peer it served a moment ago. It also differs from a [Broker](../broker/), where an intermediary routes every request: peers talk directly once they have found each other.

## Structure

```mermaid
flowchart LR
    HQ[(Origin seed<br/>HQ update server)]
    subgraph store214 [Store 214 LAN]
      K1[Kiosk 1]
      K2[Kiosk 2]
      K3[Kiosk 3]
      K4[Kiosk 4]
    end
    HQ -. a few pieces .-> K1
    HQ -. a few pieces .-> K3
    K1 <--> K2
    K1 <--> K3
    K2 <--> K4
    K3 <--> K4
    K2 <--> K3
```

Each kiosk first learns the update's manifest: a list of pieces and their hashes. It asks its neighbors which pieces they hold, fetches missing pieces from whichever neighbor has them, and verifies each piece against the manifest. As soon as a kiosk holds a piece, it serves that piece to others. The origin seed only needs to send each piece into the store roughly once; after that the store's kiosks feed each other. Every link is two-way: each kiosk both uploads and downloads.

## Example

This TypeScript peer shares an update split into fixed-size pieces. The network transport is abstracted behind an interface so the example runs in memory; in production it would sit on TCP, QUIC, or WebRTC data channels. The manifest, which lists piece hashes, comes from headquarters and is the trust anchor: peers are untrusted, pieces are verified.

```typescript
import { createHash } from "node:crypto";

export interface Manifest {
  updateId: string;
  pieceSize: number;
  pieceHashes: string[]; // SHA-256, hex
}

export interface PeerTransport {
  /** Ask a peer which piece indexes it holds. */
  havePieces(peerId: string, updateId: string): Promise<number[]>;
  /** Ask a peer for one piece. Resolves undefined if the peer does not have it. */
  fetchPiece(peerId: string, updateId: string, index: number): Promise<Uint8Array | undefined>;
}

const sha256 = (data: Uint8Array): string => createHash("sha256").update(data).digest("hex");

export class UpdatePeer {
  private readonly pieces = new Map<number, Uint8Array>();
  private readonly neighbors = new Set<string>();

  constructor(public readonly id: string, private readonly manifest: Manifest, private readonly transport: PeerTransport) {}

  // ---- server role: answer other peers ----
  servedPieceIndexes(updateId: string): number[] {
    return updateId === this.manifest.updateId ? [...this.pieces.keys()] : [];
  }

  servePiece(updateId: string, index: number): Uint8Array | undefined {
    return updateId === this.manifest.updateId ? this.pieces.get(index) : undefined;
  }

  // ---- membership: partial view of the network ----
  addNeighbor(peerId: string): void {
    if (peerId !== this.id) this.neighbors.add(peerId);
  }

  removeNeighbor(peerId: string): void {
    this.neighbors.delete(peerId);
  }

  // ---- client role: fetch what we are missing ----
  get isComplete(): boolean {
    return this.pieces.size === this.manifest.pieceHashes.length;
  }

  acceptPiece(index: number, data: Uint8Array): boolean {
    if (sha256(data) !== this.manifest.pieceHashes[index]) return false; // corrupt or malicious
    this.pieces.set(index, data);
    return true;
  }

  async syncRound(): Promise<number> {
    const { updateId } = this.manifest;
    const holders = new Map<number, string[]>();

    for (const peer of this.neighbors) {
      try {
        for (const index of await this.transport.havePieces(peer, updateId)) {
          if (!this.pieces.has(index)) holders.set(index, [...(holders.get(index) ?? []), peer]);
        }
      } catch {
        this.removeNeighbor(peer); // unreachable peers drop out of our view
      }
    }

    // Rarest first: pieces held by few peers are the ones most at risk of disappearing.
    const wanted = [...holders.entries()].sort((a, b) => a[1].length - b[1].length);
    let fetched = 0;
    for (const [index, peers] of wanted) {
      const source = peers[Math.floor(Math.random() * peers.length)]!;
      const data = await this.transport.fetchPiece(source, updateId, index).catch(() => undefined);
      if (data && this.acceptPiece(index, data)) fetched++;
    }
    return fetched;
  }

  assemble(): Uint8Array {
    if (!this.isComplete) throw new Error(`${this.id} is missing pieces`);
    const ordered = this.manifest.pieceHashes.map((_, i) => this.pieces.get(i)!);
    const out = new Uint8Array(ordered.reduce((n, p) => n + p.length, 0));
    let offset = 0;
    for (const piece of ordered) { out.set(piece, offset); offset += piece.length; }
    return out;
  }
}
```

Usage: an in-memory transport connects four kiosks in one store. Headquarters seeds two pieces to each of two kiosks; the kiosks complete the rest among themselves.

```typescript
class InMemoryTransport implements PeerTransport {
  readonly peers = new Map<string, UpdatePeer>();
  async havePieces(peerId: string, updateId: string): Promise<number[]> {
    const peer = this.peers.get(peerId);
    if (!peer) throw new Error(`unreachable: ${peerId}`);
    return peer.servedPieceIndexes(updateId);
  }
  async fetchPiece(peerId: string, updateId: string, index: number): Promise<Uint8Array | undefined> {
    return this.peers.get(peerId)?.servePiece(updateId, index);
  }
}

// Headquarters builds the update and its manifest.
const update = new TextEncoder().encode("catalog-2026-w50|prices|images|kiosk-patch-4.2.1".repeat(1_000));
const pieceSize = 8_192;
const rawPieces: Uint8Array[] = [];
for (let o = 0; o < update.length; o += pieceSize) rawPieces.push(update.slice(o, o + pieceSize));
const manifest: Manifest = { updateId: "2026-w50", pieceSize, pieceHashes: rawPieces.map(sha256) };

const transport = new InMemoryTransport();
const kiosks = ["k1", "k2", "k3", "k4"].map((id) => new UpdatePeer(id, manifest, transport));
for (const k of kiosks) {
  transport.peers.set(k.id, k);
  for (const other of kiosks) k.addNeighbor(other.id);
}

// The origin seeds each piece into the store once, split between two kiosks.
rawPieces.forEach((piece, i) => kiosks[i % 2 === 0 ? 0 : 2]!.acceptPiece(i, piece));

let rounds = 0;
while (!kiosks.every((k) => k.isComplete) && rounds < 10) {
  rounds++;
  await Promise.all(kiosks.map((k) => k.syncRound()));
}
console.log(`all kiosks complete after ${rounds} rounds:`, kiosks.every((k) => k.isComplete));
console.log("bytes match:", sha256(kiosks[3]!.assemble()) === sha256(update));
```

The origin sent each piece once; the store's uplink carried one copy of the update instead of twelve. Three details make this a real P2P design rather than a toy. Every peer runs the same code and plays both roles. Peers verify each piece against the manifest, so a corrupted or hostile kiosk cannot poison the others. And unreachable neighbors silently drop out of the view, so churn degrades the system gradually instead of breaking it. A production system would add [Gossip Dissemination](../gossip-dissemination/) for membership, so that kiosks learn about each other without the full mesh hard-coded here.

## When to use

- Demand for the same content is bursty and widespread, and you want capacity to grow with the number of consumers: software updates, media distribution, large dataset sharing.
- Participants have spare resources at the edge and are reachable from each other.
- No single party should own, control, or be able to shut down the system, for example in decentralized ledgers or censorship-resistant publishing.
- Low latency between nearby participants matters more than a round trip to a central server: voice and video calls, multiplayer sessions, local collaboration.
- The system must keep working when any individual node, including the original source, is offline.

## When to not use

- You need a single authoritative answer, strict consistency, or transactions over shared data. A central server with replication, as in [Client-Server Architecture](../client-server-architecture/), is far simpler.
- Participants are few, stable, and well-provisioned. A server handles that load trivially.
- You must control exactly who sees what data and audit every access. Data spreads to peers you did not choose.
- Devices are battery-powered or on metered connections, and users would object to their resources being used for others.
- Your team cannot afford to debug a system whose state is spread across thousands of machines it does not operate.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Capacity grows with the number of participants | Discovery, routing, and NAT traversal add significant complexity |
| No single point of failure or control | No single authority, so consistency is weak or expensive |
| Uses idle resources at the edge, lowering central costs | Security is harder: peers can lie, freeload, or flood (Sybil attacks) |
| Survives churn and the loss of the original source | Performance is uneven and hard to predict |
| Short paths between nearby peers | Hard to monitor, debug, upgrade, and govern |
| Resistant to shutdown and censorship | Legal and privacy exposure for participants who relay data |

The central tension is between decentralization and control. Removing the server removes the bottleneck, the single point of failure, and the cost center, and it also removes the one place where you could enforce rules, see everything, and fix things. Many successful systems settle on a hybrid: a thin central element for trust (signed manifests, identity, bootstrapping) and peers for bulk work. Ask which job genuinely needs a center and keep only that one.

## Implementation notes

- **Anchor trust outside the peers.** Sign manifests or use content-addressed identifiers (the hash is the name) so any peer can verify data from any other.
- **Plan for NAT and firewalls.** Use a standard [NAT traversal](https://en.wikipedia.org/wiki/NAT_traversal) technique such as ICE (Interactive Connectivity Establishment, RFC 8445), and provide relays for peers that cannot connect directly.
- **Bootstrap somehow.** A new peer needs at least one address to start: a list of seed nodes, a tracker, local network discovery, or a DNS name.
- **Detect departures.** Use a [Heartbeat](../heartbeat/) or failed-request eviction so that dead peers leave the view.
- **Place data deterministically when you need lookups.** [Consistent Hashing](../consistent-hashing/), the basis of DHTs, assigns each key to nearby peers and limits reshuffling when peers join or leave.
- **Expect conflicts when peers write.** For mutable shared data, use [Leaderless Replication](../leaderless-replication/) with a [Version Vector](../version-vector/) to detect concurrent updates, or a [Conflict-Free Replicated Data Type](../conflict-free-replicated-data-type/) to merge them automatically.
- **Discourage freeloading.** BitTorrent's tit-for-tat choking rewards peers that upload; without some incentive, many peers only consume.
- **Test with churn.** Simulate peers joining, leaving, and lying in large numbers; correctness under a stable network proves little.

## Known uses

- BitTorrent distributes files by exchanging pieces among peers, with trackers or a Kademlia-based DHT for discovery.
- IPFS (InterPlanetary File System) stores and retrieves content-addressed data across peers using a DHT.
- Bitcoin and many other blockchains propagate transactions and blocks over a peer-to-peer network with no central server.
- WebRTC lets browsers exchange audio, video, and data directly, using servers only for signaling and relaying when needed.
- Windows Delivery Optimization can fetch Windows updates from other PCs on the local network or the internet.
- Amazon's Dynamo and Apache Cassandra use symmetric, peer-like storage nodes with gossip-based membership.

## Related patterns

- [Client-Server Architecture](../client-server-architecture/): the asymmetric alternative with a central authority; most P2P systems borrow a little of it for bootstrapping or trust.
- [Gossip Dissemination](../gossip-dissemination/): how peers spread membership and state without a central registry.
- [Consistent Hashing](../consistent-hashing/): the placement scheme behind distributed hash tables.
- [Leaderless Replication](../leaderless-replication/): peer-style replication where any node accepts writes.
- [Conflict-Free Replicated Data Type](../conflict-free-replicated-data-type/): data types that peers can update independently and merge without coordination.
- [Version Vector](../version-vector/): tracks causality between updates made on different peers.
- [Heartbeat](../heartbeat/): detects peers that have left or failed.
- [Broker](../broker/): routes every request through an intermediary, whereas peers talk directly once they have found each other.

## References and further reading

- G. Camarillo (editor) and the IAB, "Peer-to-Peer (P2P) Architecture: Definition, Taxonomies, Examples, and Applicability", RFC 5694, IETF, 2009. <https://www.rfc-editor.org/rfc/rfc5694>
- Petar Maymounkov and David Mazières, "Kademlia: A Peer-to-peer Information System Based on the XOR Metric", International Workshop on Peer-to-Peer Systems (IPTPS), 2002. <https://pdos.csail.mit.edu/~petar/papers/maymounkov-kademlia-lncs.pdf>
- Ion Stoica, Robert Morris, David Karger, M. Frans Kaashoek, and Hari Balakrishnan, "Chord: A Scalable Peer-to-peer Lookup Service for Internet Applications", ACM SIGCOMM, 2001. <https://doi.org/10.1145/383059.383071>
- Bram Cohen, "The BitTorrent Protocol Specification", BEP 3. <https://www.bittorrent.org/beps/bep_0003.html>
- Satoshi Nakamoto, "Bitcoin: A Peer-to-Peer Electronic Cash System", 2008. <https://bitcoin.org/bitcoin.pdf>
- A. Keranen, C. Holmberg, and J. Rosenberg, "Interactive Connectivity Establishment (ICE): A Protocol for Network Address Translator (NAT) Traversal", RFC 8445, IETF, 2018. <https://www.rfc-editor.org/rfc/rfc8445>
- Andrew S. Tanenbaum and Maarten van Steen, *Distributed Systems: Principles and Paradigms*, 2nd edition, Pearson Prentice Hall, 2007. Chapter 2 covers structured, unstructured, and hybrid peer-to-peer architectures.
- Wikipedia, "Peer-to-peer". <https://en.wikipedia.org/wiki/Peer-to-peer>
