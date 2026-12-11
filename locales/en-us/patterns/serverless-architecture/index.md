---
title: Serverless Architecture
slug: serverless-architecture
category: architecture
kind: pattern
summary: Build applications from short-lived, event-triggered functions and fully managed services, so the cloud provider runs, scales, and bills the infrastructure per use.
aliases:
  - Serverless
  - Function as a Service
  - FaaS
tags:
  - architecture-style
  - cloud
  - event-driven
  - managed-services
  - autoscaling
related:
  - event-driven-architecture
  - microservice-architecture
  - stateless-serving-function
  - queue-based-load-leveling
  - idempotent-receiver
  - vendor-lock-in
  - autoscaling
  - asynchronous-request-reply
---

# Serverless Architecture

## Summary

A serverless architecture builds an application from functions that run only when an event triggers them, combined with fully managed services for storage, messaging, authentication, and APIs. You write the business logic; the provider provisions, scales (including to zero), patches, and bills by actual use. The servers still exist, but they are no longer yours to size or operate, and that changes both your costs and your design constraints.

## Also known as

Serverless, Function as a Service (FaaS). Mike Roberts' article on martinfowler.com distinguishes two overlapping meanings: [Function as a Service](https://en.wikipedia.org/wiki/Function_as_a_service), where your code runs in short-lived, event-triggered containers, and "Backend as a Service" (BaaS), where you replace server-side components with third-party managed services such as hosted databases and authentication. Most serverless systems combine both.

## Intent

Remove server management and capacity planning from the application team's work, pay only for the compute actually used, and scale automatically with demand, by expressing the application as stateless reactions to events plus managed services.

## Problem

A small team runs a document-processing feature for an accounting product. Customers upload receipts; the system extracts the amounts with an optical character recognition (OCR) service, categorizes them, and stores the results. Usage is spiky: quiet overnight and on weekends, then thousands of uploads in the last three days of each month when customers rush to close their books.

Today the feature runs on a fleet of virtual machines sized for the month-end peak. For 27 days a month, they sit nearly idle, and somebody still patches their operating systems, rotates their certificates, and gets paged when a disk fills up. At month end, the fleet is sometimes still too small, and the team scrambles to add capacity by hand. The team has four engineers. They would rather spend their time on categorization accuracy than on capacity planning and server hygiene.

## Context and forces

- **Spiky or unpredictable load.** Provisioning for the peak wastes money; provisioning for the average drops requests.
- **Small teams.** Operations work competes directly with product work.
- **Event-shaped work.** Much of the work is naturally triggered by something: an upload, a message, an HTTP request, a schedule.
- **Cost model.** Pay-per-use is cheap at low or bursty volume and can become expensive at high, steady volume.
- **Platform constraints.** Functions have execution time limits, memory caps, limited local disk, and no guaranteed state between invocations.
- **Latency.** A function that has not run recently may need a [cold start](https://en.wikipedia.org/wiki/Cold_start_(computing)), adding latency to the first request.
- **Lock-in.** Triggers, permissions, and managed services are provider-specific.

## Solution

Decompose the application into functions, each a small, stateless handler for one kind of event, and delegate everything else to managed services: object storage, managed queues and event routers, managed databases, API gateways, and identity providers. The platform creates function instances on demand, runs as many in parallel as the load requires (up to configured limits), and removes them when idle.

The participants are:

- **Event sources**: HTTP requests through a managed API gateway, object storage notifications, queue messages, database change streams, and schedules.
- **Functions**: short-lived, stateless handlers. Each invocation receives an event, does its work, and returns. Any state that must survive lives elsewhere.
- **Managed services (BaaS)**: databases, object storage, queues, authentication, and search, consumed as services rather than servers.
- **Platform**: the FaaS runtime that handles scaling, concurrency, retries for asynchronous triggers, logging, and billing.
- **Configuration and permissions**: per-function environment settings and narrowly scoped access policies, usually defined with [Infrastructure as Code](../infrastructure-as-code/).

Serverless is a deployment and operations model more than a decomposition strategy, so it combines with other styles rather than replacing them. It is naturally an [Event-Driven Architecture](../event-driven-architecture/), because functions only run in response to events. It overlaps with [Microservice Architecture](../microservice-architecture/): a microservice can be implemented as a handful of functions, but a function is usually not a service on its own, and splitting every operation into its own function invites [Nanoservices](../nanoservices/). A [Stateless Serving Function](../stateless-serving-function/) is a narrower pattern for serving model predictions, often deployed on serverless platforms.

## Structure

```mermaid
flowchart LR
    Client[Customer app] -- POST /receipts --> GW[Managed API gateway]
    GW --> F1[Function: create upload]
    F1 -- presigned URL --> Client
    Client -- upload file --> S3[(Object storage)]
    S3 -- object created --> Q[[Managed queue]]
    Q --> F2[Function: process receipt]
    F2 --> OCR[Managed OCR service]
    F2 --> DB[(Managed key-value database)]
    Q -. after max retries .-> DLQ[[Dead-letter queue]]
```

The client asks the first function for an upload URL, then uploads directly to object storage, so large files never pass through a function. Storage emits an "object created" event into a queue. The platform scales the processing function with the queue depth, each invocation handling a small batch. Results land in a managed database. Messages that keep failing move to a [Dead Letter Channel](../dead-letter-channel/) for inspection. No component in the diagram is a server the team operates.

## Example

The handlers below are TypeScript shaped like AWS Lambda handlers, with the event types reduced to what the example uses. The same structure applies on Azure Functions or Google Cloud Run functions with different event shapes.

```typescript
// types.ts: minimal versions of the provider's event types
export interface HttpEvent {
  body?: string;
  requestContext: { authorizer?: { jwt?: { claims: Record<string, string> } } };
}
export interface HttpResult { statusCode: number; headers?: Record<string, string>; body: string }

export interface QueueRecord { messageId: string; body: string; attributes: { ApproximateReceiveCount: string } }
export interface QueueEvent { Records: QueueRecord[] }
// Reporting partial failures lets the platform retry only the failed messages.
export interface QueueBatchResult { batchItemFailures: { itemIdentifier: string }[] }
```

The first function creates a short-lived upload URL. Clients are created at module scope, outside the handler, so warm invocations reuse connections.

```typescript
// create-upload.ts
import { randomUUID } from "node:crypto";
import type { HttpEvent, HttpResult } from "./types.js";
import { createStorageClient } from "./clients.js";

const BUCKET = requiredEnv("RECEIPTS_BUCKET");
const storage = createStorageClient(); // initialized once per function instance

export async function handler(event: HttpEvent): Promise<HttpResult> {
  const customerId = event.requestContext.authorizer?.jwt?.claims["sub"];
  if (!customerId) return { statusCode: 401, body: "" };

  const { contentType } = JSON.parse(event.body ?? "{}") as { contentType?: string };
  if (contentType !== "image/jpeg" && contentType !== "application/pdf") {
    return { statusCode: 400, body: JSON.stringify({ error: "Only JPEG and PDF receipts are accepted" }) };
  }

  const receiptId = randomUUID();
  const key = `incoming/${customerId}/${receiptId}`;
  const uploadUrl = await storage.presignPut(BUCKET, key, { contentType, expiresInSeconds: 300 });

  return {
    statusCode: 201,
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ receiptId, uploadUrl }),
  };
}

function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name}`);
  return value;
}
```

The second function processes queued storage notifications. Queues deliver at least once, so it claims each receipt with a conditional write before doing expensive work, making it an [Idempotent Receiver](../idempotent-receiver/).

```typescript
// process-receipt.ts
import type { QueueEvent, QueueBatchResult } from "./types.js";
import { createStorageClient, createOcrClient, createTable } from "./clients.js";

const storage = createStorageClient();
const ocr = createOcrClient();
const receipts = createTable<{
  pk: string;
  status: "processing" | "done";
  totalCents?: number;
  merchant?: string;
  category?: string;
}>(process.env.RECEIPTS_TABLE ?? "receipts");

interface StorageNotification { bucket: string; key: string }

export async function handler(event: QueueEvent): Promise<QueueBatchResult> {
  const failures: { itemIdentifier: string }[] = [];

  await Promise.all(
    event.Records.map(async (record) => {
      try {
        const { bucket, key } = JSON.parse(record.body) as StorageNotification;
        const [, customerId, receiptId] = key.split("/");
        const pk = `${customerId}#${receiptId}`;

        // Conditional put: only one invocation may claim this receipt.
        const claimed = await receipts.putIfAbsent({ pk, status: "processing" });
        if (!claimed) return; // duplicate delivery or already processed

        const file = await storage.getBytes(bucket, key);
        const { merchant, totalCents } = await ocr.extractReceipt(file);
        await receipts.update(pk, { status: "done", merchant, totalCents, category: categorize(merchant) });
      } catch (error) {
        console.error(JSON.stringify({ messageId: record.messageId, error: String(error) }));
        failures.push({ itemIdentifier: record.messageId });
      }
    }),
  );

  return { batchItemFailures: failures };
}

function categorize(merchant: string): string {
  const m = merchant.toLowerCase();
  if (/(airline|air|rail|taxi|uber|lyft)/.test(m)) return "travel";
  if (/(cafe|coffee|restaurant|grill|pizza)/.test(m)) return "meals";
  return "uncategorized";
}
```

The infrastructure is described in prose because it lives outside the application code: an API gateway route with a JWT authorizer invokes `create-upload`; the bucket sends "object created" notifications for the `incoming/` prefix to a queue; the queue triggers `process-receipt` with a batch size of 10, reporting partial batch failures; after five failed receives, messages move to a dead-letter queue with an alarm on its depth. Each function has a role permitting only the bucket, table, and service calls it needs ([Principle of Least Privilege](../principle-of-least-privilege/)). At month end, the platform runs hundreds of `process-receipt` instances in parallel; overnight it runs none and costs nothing. One caution: a real implementation needs to handle a crash after the claim and before `done`, for example by letting a `processing` claim expire so a retry can take it over.

## When to use

- Load is spiky, seasonal, or unpredictable, and much of the time demand is near zero.
- The work is event-shaped: file uploads, messages, webhooks, scheduled jobs, data pipeline steps.
- A small team wants to ship product features rather than run servers.
- Individual tasks are short (seconds to a few minutes) and can be made stateless and idempotent.
- You want glue between managed services: reacting to storage events, transforming data, or sending notifications.
- You are prototyping or launching a product whose traffic you cannot yet predict.

## When to not use

- Load is high and steady. Per-invocation pricing typically costs more than reserved containers or virtual machines at sustained utilization.
- Latency budgets are tight and cold starts are unacceptable, unless you pay for pre-provisioned capacity.
- Work is long-running, needs large local state, or holds long-lived connections (WebSockets without a managed gateway, streaming, large in-memory caches).
- Portability across providers is a hard requirement. Triggers, permissions, and managed services tie you to one platform; see [Vendor Lock-In](../vendor-lock-in/).
- The application needs fine control over the runtime environment, such as specific kernels, GPUs on demand, or custom networking.
- Your team lacks the observability tooling to debug many short-lived, distributed invocations.

## Trade-offs

| Pros | Cons |
| --- | --- |
| No servers to provision, patch, or size | Cold starts add latency to infrequently used functions |
| Scales automatically, including to zero | Execution time, memory, and payload limits constrain design |
| Pay per use; very cheap at low or bursty volume | Expensive at high, sustained load compared with reserved capacity |
| Small, focused deployable units with fast release cycles | Strong coupling to provider triggers, services, and permissions |
| Built-in high availability and retries for asynchronous triggers | Local testing and end-to-end debugging are harder |
| Encourages stateless, event-driven, idempotent design | Concurrency spikes can overwhelm downstream databases and APIs |

The central tension is between operational leverage and control. Serverless hands the provider your scaling, patching, and availability, which is a huge saving for a small team or a spiky workload. In exchange you accept the provider's limits, pricing model, and abstractions, and you lose the knobs you would turn when something unusual happens. Roberts' article frames this as trading control for reduced operational cost. Use serverless where the leverage dominates (bursty, event-shaped, glue work), keep core business logic in plain modules that do not depend on the handler signature, and be ready to move a hot, steady workload to containers when the bill says so, as Amazon Prime Video's monitoring team publicly did in 2023.

## Implementation notes

- **Keep handlers thin.** Parse the event, call plain domain functions, and map the result. That keeps business logic testable without the platform and portable if you move.
- **Design for at-least-once.** Asynchronous triggers retry. Make every handler idempotent, and use dead-letter queues and alarms for poison messages.
- **Protect downstream systems.** A function can scale to hundreds of concurrent instances in seconds, which can exhaust a relational database's connections. Cap concurrency, use a connection proxy, or put a queue in front ([Queue-Based Load Leveling](../queue-based-load-leveling/)).
- **Initialize outside the handler.** Create clients and load configuration at module scope so warm invocations reuse them, and keep deployment packages small to shorten cold starts.
- **Avoid function chains.** One function synchronously invoking another doubles cost and latency. Use queues, event routers, or a managed workflow service for orchestration, or the [Asynchronous Request-Reply](../asynchronous-request-reply/) pattern for long work behind HTTP.
- **Observe everything.** Use [Structured Logging](../structured-logging/), correlation identifiers, and [Distributed Tracing](../distributed-tracing/). Monitor throttles, errors, duration, and queue age, not only invocations.
- **Manage configuration as code.** Define functions, triggers, and permissions with infrastructure-as-code tools, and keep secrets in a managed secret store rather than in environment variables in plain text ([Secrets Management](../secrets-management/)).

## Known uses

- AWS Lambda (launched in 2014), Azure Functions, Google Cloud Run functions, and Cloudflare Workers are widely used function platforms.
- Managed services such as Amazon DynamoDB, Amazon S3, Azure Cosmos DB serverless, and Firebase are common "backend as a service" building blocks.
- Open-source platforms such as Knative and OpenFaaS provide serverless-style scaling on Kubernetes.
- Amazon Prime Video's 2023 post on its audio and video monitoring service described moving a workload from serverless components to a single containerized process to cut cost, a well-known example of the limits of the style.

## Related patterns

- [Event-Driven Architecture](../event-driven-architecture/): the broader style; serverless functions are typically event consumers.
- [Microservice Architecture](../microservice-architecture/): services can be built from functions; serverless changes how they run, not where boundaries go.
- [Stateless Serving Function](../stateless-serving-function/): a narrower pattern for serving machine learning models, frequently deployed on serverless platforms.
- [Queue-Based Load Leveling](../queue-based-load-leveling/): smooths bursts so functions and their downstream dependencies are not overwhelmed.
- [Idempotent Receiver](../idempotent-receiver/): required because asynchronous triggers deliver at least once.
- [Autoscaling](../autoscaling/): the general capability that serverless platforms provide automatically.
- [Asynchronous Request-Reply](../asynchronous-request-reply/): exposes long-running work behind a short HTTP call.
- [Vendor Lock-In](../vendor-lock-in/): the anti-pattern risk of tying business logic to one provider's services.

## References and further reading

- Mike Roberts, "Serverless Architectures", martinfowler.com, 2018. <https://martinfowler.com/articles/serverless.html>
- Eric Jonas, Johann Schleier-Smith, Vikram Sreekanti, and others, "Cloud Programming Simplified: A Berkeley View on Serverless Computing", University of California, Berkeley, 2019. <https://arxiv.org/abs/1902.03383>
- Joseph M. Hellerstein, Jose Faleiro, Joseph E. Gonzalez, and others, "Serverless Computing: One Step Forward, Two Steps Back", CIDR 2019. <https://arxiv.org/abs/1812.03651>
- Microsoft, "Azure Functions overview", Microsoft Learn. <https://learn.microsoft.com/en-us/azure/azure-functions/functions-overview>
- Amazon Web Services, "What is AWS Lambda?", AWS Lambda Developer Guide. <https://docs.aws.amazon.com/lambda/latest/dg/welcome.html>
- Microsoft, "Event-driven architecture style", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/guide/architecture-styles/event-driven>
- Marcin Kolny, "Scaling up the Prime Video audio/video monitoring service and reducing costs by 90%", Prime Video Tech blog, 2023.
- Wikipedia, "Serverless computing". <https://en.wikipedia.org/wiki/Serverless_computing>
