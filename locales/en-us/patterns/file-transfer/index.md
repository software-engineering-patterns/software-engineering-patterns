---
title: File Transfer
slug: file-transfer
category: enterprise-integration
kind: pattern
summary: Integrate applications by having one write files in an agreed format and location that another reads and processes on its own schedule.
aliases:
  - File-Based Integration
  - Batch File Exchange
tags:
  - integration-styles
  - batch
  - eip
  - data-exchange
related:
  - shared-database
  - remote-procedure-invocation
  - messaging
  - claim-check
  - idempotent-receiver
  - canonical-data-model
  - polling-consumer
  - message-translator
---

# File Transfer

## Summary

File Transfer connects two applications through files. The producer writes its data to a file in a format both sides agree on, drops it in a shared location, and goes back to its own work; the consumer picks the file up later and imports it. It is the oldest and most universal of the four integration styles in *Enterprise Integration Patterns*, and it remains the right answer more often than its reputation suggests.

## Also known as

File-based integration, batch file exchange, a "file drop", or a "flat-file interface". In business-to-business work the same idea travels under the name [electronic data interchange](https://en.wikipedia.org/wiki/Electronic_data_interchange) (EDI) when the file format is a standard such as ANSI X12 or UN/EDIFACT.

## Intent

Let applications built on different platforms, in different languages, by different teams or companies, share data without knowing anything about each other except a file format, a location, and a schedule.

## Problem

Your e-commerce platform takes orders all day. A third-party warehouse, run by another company on a system you will never see, ships them. The warehouse's software is a decade old, runs a nightly import, and its vendor offers exactly one integration option: "put a CSV in our SFTP folder before 2 a.m. and we'll ship it the next morning."

You could argue for an API. The vendor will not build one this year. You could ask for access to their database. They will laugh. What both sides *can* do, with tools they already have, is read and write files. Every operating system, every language, and every packaged application knows how to do that.

The integration still has to work reliably. The warehouse must never import half a file because your export was still writing it. It must never ship the same order twice because a file was picked up twice. And when an order goes missing, someone has to be able to say which file it was in, whether that file arrived, and whether it was complete.

## Context and forces

- **Heterogeneity.** The applications share no runtime, language, or vendor. Files are the lowest common denominator.
- **Independence.** Each side wants to change its internals freely. A file format is a narrow, explicit contract that hides everything else.
- **Different rhythms.** The producer works in real time; the consumer may run once a night. Neither should wait for the other.
- **Organizational boundaries.** Across companies, a file drop over [SFTP](https://en.wikipedia.org/wiki/SSH_File_Transfer_Protocol) is often the only channel security and legal teams will approve quickly.
- **Volume.** Moving a million rows is cheap as one compressed file and expensive as a million network calls.
- **Freshness.** Data that moves once a day is up to a day old when it arrives. Some business processes tolerate that; many do not.
- **Operational fragility.** Files can be partial, duplicated, misnamed, late, or silently skipped. None of the plumbing tells you; you must build those checks yourself.

## Solution

Agree on a file format, a naming convention, a location, and a schedule. The producer exports its data to a file and publishes it to the location; the consumer discovers new files, validates them, imports them, and records that it has done so. Each application transforms between its own internal model and the shared file format, so neither needs to know the other's internals.

The participants are:

- **Producer (exporter)**: extracts data from its own store and writes it in the agreed format.
- **File format**: the contract. [Comma-separated values](https://en.wikipedia.org/wiki/Comma-separated_values) (CSV), fixed-width records, XML, JSON Lines, Parquet, or an industry standard. Its specification is the integration's API.
- **Shared location**: a directory on a network share, an SFTP server, or an object storage bucket.
- **Manifest or trailer**: metadata that tells the consumer the file is complete and intact: record count, [checksum](https://en.wikipedia.org/wiki/Checksum), batch identifier, and creation time.
- **Consumer (importer)**: discovers files, validates them, transforms them into its own model, and tracks which files it has processed.

The decisions that make or break File Transfer are not about the format. They are about *completeness* (how does the consumer know the file is finished?), *identity* (how does it know it has seen this file before?), and *ownership* (who deletes or archives files, and when?).

## Structure

```mermaid
sequenceDiagram
    participant P as Producer (order service)
    participant S as Shared location (SFTP or bucket)
    participant C as Consumer (warehouse import)
    P->>P: Export orders to temp file
    P->>S: Upload orders-2026-12-10.csv.part
    P->>S: Rename to orders-2026-12-10.csv
    P->>S: Write orders-2026-12-10.manifest.json
    Note over C: Nightly schedule fires
    C->>S: List *.manifest.json
    C->>S: Read data file, verify count and checksum
    C->>C: Import rows idempotently
    C->>S: Move files to archive/
```

The producer writes to a temporary name and renames only when the file is whole, because a rename within one file system is [atomic](https://en.wikipedia.org/wiki/Atomicity_(database_systems)) while a long write is not. It writes the manifest last, so the manifest's presence means "the data file is ready". The consumer looks only for manifests, checks the data file against them, imports, and archives. A file that fails validation goes to a quarantine folder for a human to inspect instead of being imported or silently dropped.

## Example

The exporter below writes a day's orders as CSV, then publishes a manifest containing the row count and a SHA-256 checksum. The importer processes only files that have a manifest, verifies them, skips batches it has already imported, and archives what it has handled.

```typescript
import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, rename, writeFile } from "node:fs/promises";
import path from "node:path";

interface OrderLine {
  orderId: string;
  sku: string;
  quantity: number;
  shipToPostalCode: string;
}

interface Manifest {
  batchId: string;
  dataFile: string;
  recordCount: number;
  sha256: string;
  createdAt: string;
  formatVersion: 2;
}

const HEADER = ["order_id", "sku", "quantity", "ship_to_postal_code"];

function csvField(value: string | number): string {
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

function sha256(content: string): string {
  return createHash("sha256").update(content, "utf8").digest("hex");
}

export async function exportOrders(outboxDir: string, businessDate: string, lines: OrderLine[]): Promise<Manifest> {
  const batchId = `orders-${businessDate}`;
  const dataFile = `${batchId}.csv`;
  const rows = lines.map((l) => [l.orderId, l.sku, l.quantity, l.shipToPostalCode].map(csvField).join(","));
  const content = [HEADER.join(","), ...rows].join("\r\n") + "\r\n";

  // Write under a temporary name, then rename: readers never see a half-written file.
  const tmp = path.join(outboxDir, `${dataFile}.part`);
  await writeFile(tmp, content, "utf8");
  await rename(tmp, path.join(outboxDir, dataFile));

  const manifest: Manifest = {
    batchId,
    dataFile,
    recordCount: lines.length,
    sha256: sha256(content),
    createdAt: new Date().toISOString(),
    formatVersion: 2,
  };
  // The manifest goes last: its presence is the "ready" signal.
  const manifestTmp = path.join(outboxDir, `${batchId}.manifest.json.part`);
  await writeFile(manifestTmp, JSON.stringify(manifest, null, 2), "utf8");
  await rename(manifestTmp, path.join(outboxDir, `${batchId}.manifest.json`));
  return manifest;
}

export interface ImportLedger {
  hasImported(batchId: string): Promise<boolean>;
  recordImport(batchId: string, lines: OrderLine[]): Promise<void>; // one transaction
}

function parseCsv(content: string): OrderLine[] {
  const [header, ...rows] = content.trimEnd().split("\r\n");
  if (header !== HEADER.join(",")) throw new Error(`unexpected header: ${header}`);
  // This format never quotes fields that the warehouse reads; a full CSV parser handles the general case.
  return rows.map((row, i) => {
    const [orderId, sku, quantity, shipToPostalCode] = row.split(",");
    const qty = Number(quantity);
    if (!orderId || !sku || !shipToPostalCode || !Number.isInteger(qty) || qty <= 0) {
      throw new Error(`invalid row ${i + 2}: ${row}`);
    }
    return { orderId, sku, quantity: qty, shipToPostalCode };
  });
}

export async function importPendingBatches(inboxDir: string, ledger: ImportLedger): Promise<string[]> {
  const archiveDir = path.join(inboxDir, "archive");
  const quarantineDir = path.join(inboxDir, "quarantine");
  await Promise.all([mkdir(archiveDir, { recursive: true }), mkdir(quarantineDir, { recursive: true })]);

  const imported: string[] = [];
  const manifests = (await readdir(inboxDir)).filter((f) => f.endsWith(".manifest.json")).sort();

  for (const manifestName of manifests) {
    const manifest = JSON.parse(await readFile(path.join(inboxDir, manifestName), "utf8")) as Manifest;
    const dataPath = path.join(inboxDir, manifest.dataFile);
    const move = async (dir: string) => {
      await rename(dataPath, path.join(dir, manifest.dataFile));
      await rename(path.join(inboxDir, manifestName), path.join(dir, manifestName));
    };

    if (await ledger.hasImported(manifest.batchId)) {
      await move(archiveDir); // a redelivered file: harmless, just tidy up
      continue;
    }
    try {
      const content = await readFile(dataPath, "utf8");
      if (sha256(content) !== manifest.sha256) throw new Error("checksum mismatch");
      const lines = parseCsv(content);
      if (lines.length !== manifest.recordCount) {
        throw new Error(`expected ${manifest.recordCount} records, found ${lines.length}`);
      }
      await ledger.recordImport(manifest.batchId, lines);
      await move(archiveDir);
      imported.push(manifest.batchId);
    } catch (error) {
      console.error(`batch ${manifest.batchId} quarantined:`, error);
      await move(quarantineDir);
    }
  }
  return imported;
}
```

A scheduler on each side calls these functions. On the producer, a job runs after the business day closes:

```typescript
const lines = await loadShippableOrderLines("2026-12-10");
const manifest = await exportOrders("/srv/outbox/warehouse", "2026-12-10", lines);
console.info(`exported ${manifest.recordCount} lines as ${manifest.batchId}`);
// An SFTP sync job then copies the outbox to the warehouse, data file first, manifest last.

declare function loadShippableOrderLines(businessDate: string): Promise<OrderLine[]>;
```

Three details carry the reliability. The rename makes publication atomic. The manifest makes completeness checkable even when the transport (SFTP, a sync tool, a human with a USB stick) cannot guarantee it. And the ledger keyed by `batchId` makes the import [idempotent](https://en.wikipedia.org/wiki/Idempotence), so a file delivered twice is imported once. The ledger must record the batch in the same database transaction as the imported rows, or a crash between the two reintroduces duplicates.

## When to use

- The other side can only exchange files: a legacy system, a packaged application, a partner's batch interface, or a regulator's reporting format.
- You are crossing an organizational boundary where SFTP or an object storage bucket is the approved channel.
- The data is naturally a batch (end-of-day settlements, payroll runs, price lists, nightly inventory snapshots) and the business accepts hours of latency.
- Volumes are large enough that bulk transfer beats record-at-a-time calls by orders of magnitude.
- You are feeding an analytics pipeline or data lake, where files in columnar formats are the native unit of work.

## When to not use

- The business needs data within seconds or minutes: stock levels on a product page, payment authorization, fraud checks. Use [Messaging](../messaging/) or [Remote Procedure Invocation](../remote-procedure-invocation/).
- Both applications must agree on the same data at the same moment, for example two systems that must not both sell the last item. That calls for a single source of truth, such as a [Shared Database](../shared-database/) or a call to the owning service.
- You control both sides and they already share a message broker. Writing files to avoid using it adds scheduling, cleanup, and monitoring for nothing.
- The data is a stream of small, independent changes. Batching them into files adds latency and turns one bad record into one bad file.
- Payloads are large but the conversation is fine-grained. Put the large part in storage and pass a reference with [Claim Check](../claim-check/) instead.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Works with almost any platform, language, or packaged product | Latency is bounded by the schedule, often hours |
| Minimal coupling: only the file format and location are shared | Data drifts out of sync between runs |
| Efficient for bulk volume; files compress and stream well | Completeness, duplication, and ordering are your problem |
| Easy to inspect, replay, and archive for audit | Failures are discovered late, often by a business user |
| Each side runs on its own schedule and can be offline | Naming, cleanup, and retention conventions need governance |
| Natural fit for cross-company and regulated exchanges | Schema changes require coordinated releases or versioned formats |

The central tension is between decoupling and freshness. File Transfer gives you the loosest coupling of the four integration styles: the two applications share nothing but a format, and either can be down for hours without the other noticing. The price is that the systems disagree about the world between runs, and you discover problems only when the next file is late or wrong. You can shrink the interval (hourly files, then every five minutes) but somewhere along that path you are building a slow, hand-rolled messaging system, and real [Messaging](../messaging/) becomes the better tool.

## Implementation notes

- **Signal completeness explicitly.** Use temporary names and rename, a manifest or "done" marker file, or a trailer record with counts. Never rely on "the file stopped growing".
- **Make imports idempotent.** Record processed batch identifiers in the consumer's database, in the same transaction as the imported data. This is the file-world version of an [Idempotent Receiver](../idempotent-receiver/).
- **Version the format.** Include a format version in the manifest or header row, and let the consumer accept the current and previous versions during a migration.
- **Specify the format precisely.** "CSV" is not a specification. Write down the encoding, delimiter, quoting rules, line endings, date and decimal formats, and time zone. [RFC 4180](https://www.rfc-editor.org/rfc/rfc4180) is a useful baseline for CSV.
- **Prefer full snapshots when you can.** A full snapshot each night is self-healing; a stream of delta files breaks forever if one delta is lost. Deltas need sequence numbers and gap detection.
- **Quarantine, do not drop.** Move invalid files aside, alert, and keep them for diagnosis.
- **Monitor absence.** The most common failure is a file that never arrives. Alert when the expected file is late, not only when processing fails.
- **Event-driven pickup.** Object storage can notify a consumer when a file lands (for example Amazon S3 event notifications), which removes the polling delay while keeping the file contract.
- **Testing.** Keep a set of golden files, including malformed ones, and run the importer against them in continuous integration.

## Known uses

- EDI exchanges between retailers and suppliers, using ANSI X12 or UN/EDIFACT documents sent over SFTP or AS2 ([RFC 4130](https://www.rfc-editor.org/rfc/rfc4130)).
- The US Automated Clearing House network, which moves payments as batch files in the Nacha format.
- Payroll, benefits, and banking statement feeds between companies and their service providers.
- Data lake ingestion, where upstream systems land Parquet or CSV files in object storage for downstream jobs.
- Integration frameworks provide this style directly, for example Apache Camel's File and FTP components and Spring Batch's file readers and writers.

## Related patterns

- [Shared Database](../shared-database/): the integration style that trades file decoupling for a single, always-consistent store.
- [Remote Procedure Invocation](../remote-procedure-invocation/): the style for when one application needs another to act now and answer.
- [Messaging](../messaging/): the style that keeps File Transfer's decoupling while moving small units of data quickly and reliably.
- [Claim Check](../claim-check/): combines messaging with stored files, passing a reference instead of a large payload.
- [Idempotent Receiver](../idempotent-receiver/): the technique that makes repeated file delivery safe.
- [Polling Consumer](../polling-consumer/): the consumer-side behavior of a scheduled import job.
- [Message Translator](../message-translator/): the transformation between each application's model and the shared format.
- [Canonical Data Model](../canonical-data-model/): a shared format that keeps many file interfaces from each inventing their own.

## References and further reading

- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. The source of the pattern and of the four integration styles. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe and Bobby Woolf, "File Transfer", Enterprise Integration Patterns website. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/FileTransferIntegration.html>
- Gregor Hohpe and Bobby Woolf, "Integration Styles", Enterprise Integration Patterns website. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/IntegrationStylesIntro.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017. The chapter on batch processing covers file-based data flows at scale. <https://dataintensive.net/>
- Y. Shafranovich, "Common Format and MIME Type for Comma-Separated Values (CSV) Files", RFC 4180, 2005. <https://www.rfc-editor.org/rfc/rfc4180>
- D. Moberg and R. Drummond, "MIME-Based Secure Peer-to-Peer Business Data Interchange Using HTTP, Applicability Statement 2 (AS2)", RFC 4130, 2005. <https://www.rfc-editor.org/rfc/rfc4130>
- Apache Camel documentation, "File" component. <https://camel.apache.org/components/latest/file-component.html>
- Spring Batch project documentation. <https://spring.io/projects/spring-batch>
- Wikipedia, "Managed file transfer". <https://en.wikipedia.org/wiki/Managed_file_transfer>
