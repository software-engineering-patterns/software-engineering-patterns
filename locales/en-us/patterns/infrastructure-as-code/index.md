---
title: Infrastructure as Code
slug: infrastructure-as-code
category: devops
kind: pattern
summary: Define servers, networks, and cloud services in version-controlled source files that tools apply automatically, instead of configuring them by hand.
aliases:
  - IaC
  - Programmable Infrastructure
tags:
  - devops
  - automation
  - cloud
  - configuration-management
related:
  - immutable-infrastructure
  - gitops
  - policy-as-code
  - phoenix-server
  - snowflake-server
  - deployment-pipeline
  - externalized-configuration
  - deployment-stamps
---

# Infrastructure as Code

## Summary

Infrastructure as Code (IaC) means describing your servers, networks, databases, queues, and permissions in source files, keeping those files in version control, and letting a tool create and change the real infrastructure to match them. The definitions get the same treatment as application code: review, testing, and automated delivery. The console and the SSH session stop being the way you change production.

## Also known as

IaC. Kief Morris and others also speak of "programmable infrastructure" or "infrastructure as software" when the definitions are written in a general-purpose language.

## Intent

Make infrastructure reproducible, reviewable, and repeatable by turning it into text that machines execute, so that any environment can be rebuilt from its definition and every change is recorded.

## Problem

Picture a team running an order service across three environments: development, staging, and production. Each was built by hand over two years. Someone created the production database through the cloud console with a larger instance size and point-in-time recovery turned on. Staging got a smaller instance and nobody remembers whether backups are on. A queue's visibility timeout was raised in production during an incident and never written down. Firewall rules were added one ticket at a time.

Now a regulator asks the team to stand up the same stack in a second region. Nobody can say exactly what "the same stack" is. The only specification is the running system, and reading it back out of the console is slow and error-prone. When a staging bug fails to reproduce, the team suspects environment differences but cannot list them. When a junior engineer accidentally deletes a security group, recovery depends on someone's memory.

Each of those environments has become a [Snowflake Server](../snowflake-server/) at the scale of a whole account: unique, fragile, and impossible to recreate with confidence. The root cause is that the source of truth is the live system, and the live system does not explain itself.

## Context and forces

- **Cloud resources are created by API calls.** If a human can click a button to create a database, a program can make the same call, faster and more consistently.
- **Environments should match.** Tests in staging are only as good as staging's resemblance to production.
- **Change needs an audit trail.** Security and compliance teams want to know who changed what, when, and why.
- **Manual work does not scale.** Ten services in three environments across two regions is sixty stacks; doing that by hand guarantees drift.
- **Recovery must be fast.** After an outage or a lost account, rebuilding from a definition is far quicker than rebuilding from memory.
- **Infrastructure has state.** Databases hold data and DNS names are referenced elsewhere, so "delete and recreate" is not always acceptable. The tooling has to compute careful, incremental changes.
- **Definitions can rot too.** Code that nobody runs regularly drifts from reality just as wikis do.

## Solution

Write the desired infrastructure as definition files and make a tool responsible for converging the real environment toward them. Definitions are usually [declarative](https://en.wikipedia.org/wiki/Declarative_programming): you state that a queue with a dead-letter queue and a five-retry limit should exist, not the sequence of API calls to create it. The tool compares the definition with what exists, produces a plan of creates, updates, and deletes, and applies that plan. Applying the same definition twice should change nothing the second time; that property is [idempotence](https://en.wikipedia.org/wiki/Idempotence), and it is what makes reapplying safe.

Then treat those files like any other code. Keep them in [version control](https://en.wikipedia.org/wiki/Version_control). Review changes in pull requests, with the generated plan attached. Run automated checks. Deliver them through a [Deployment Pipeline](../deployment-pipeline/), promoting the same change from development to staging to production. Parameterize the differences between environments (instance sizes, replica counts, domain names) explicitly, so that everything else is identical by construction.

The participants are:

- **Definition files**: the source of truth, written in a domain-specific language (Terraform's HCL, Azure Bicep, CloudFormation templates) or a general-purpose language (AWS CDK, Pulumi).
- **Environment parameters**: the small, explicit set of values that legitimately differ between environments.
- **Provisioning tool**: reads definitions, reads current state, computes a plan, and applies it through the provider's API.
- **State record**: what the tool believes exists, either a state file the tool maintains or the provider's own record, used to compute diffs.
- **Pipeline**: runs validation, tests, and plans on every change, and applies approved changes.
- **Version control**: the history of every change and the place where review happens.

## Structure

```mermaid
flowchart LR
    Dev[Engineer] -->|pull request| Repo[(Version control)]
    Repo --> Pipeline[Pipeline: validate, test, plan]
    Pipeline -->|plan for review| Reviewer[Reviewer]
    Reviewer -->|approve| Apply[Apply plan]
    State[(State record)] --> Pipeline
    Apply -->|API calls| Cloud[Cloud environment]
    Apply --> State
    Cloud -->|current state| Pipeline
```

An engineer changes a definition and opens a pull request. The pipeline validates syntax, runs unit tests against the synthesized definitions, and computes a plan by comparing the desired state with the recorded and actual state. Reviewers read the code and the plan together, which matters because a one-line change can imply replacing a database. Once approved, the pipeline applies the plan through the provider's API and updates the state record. Nobody needs console write access to production for routine work.

## Example

This example uses the AWS Cloud Development Kit (CDK), which lets you write definitions in TypeScript. The same ideas apply to Terraform, Pulumi, or Bicep. The stack defines an order-processing service: a table, a queue with a dead-letter queue, and a function, with environment differences captured in one typed settings object.

```typescript
import { App, CfnOutput, Duration, RemovalPolicy, Stack, Tags, type StackProps } from "aws-cdk-lib";
import * as dynamodb from "aws-cdk-lib/aws-dynamodb";
import * as lambda from "aws-cdk-lib/aws-lambda";
import * as sqs from "aws-cdk-lib/aws-sqs";
import type { Construct } from "constructs";

export interface OrdersSettings {
  stage: "dev" | "staging" | "prod";
  handlerMemoryMb: number;
  maxReceiveCount: number;
  retainData: boolean;
}

export interface OrdersStackProps extends StackProps {
  settings: OrdersSettings;
}

export class OrdersStack extends Stack {
  constructor(scope: Construct, id: string, props: OrdersStackProps) {
    super(scope, id, props);
    const { settings } = props;

    const orders = new dynamodb.Table(this, "Orders", {
      partitionKey: { name: "orderId", type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      removalPolicy: settings.retainData ? RemovalPolicy.RETAIN : RemovalPolicy.DESTROY,
    });

    const deadLetters = new sqs.Queue(this, "OrderEventsDlq", {
      retentionPeriod: Duration.days(14),
      encryption: sqs.QueueEncryption.SQS_MANAGED,
    });

    const events = new sqs.Queue(this, "OrderEvents", {
      visibilityTimeout: Duration.seconds(60),
      encryption: sqs.QueueEncryption.SQS_MANAGED,
      deadLetterQueue: { queue: deadLetters, maxReceiveCount: settings.maxReceiveCount },
    });

    const handler = new lambda.Function(this, "PlaceOrder", {
      runtime: lambda.Runtime.NODEJS_20_X,
      handler: "index.handler",
      code: lambda.Code.fromAsset("dist/place-order"),
      memorySize: settings.handlerMemoryMb,
      timeout: Duration.seconds(10),
      environment: {
        ORDERS_TABLE: orders.tableName,
        ORDER_EVENTS_QUEUE_URL: events.queueUrl,
      },
    });

    // Least privilege, expressed in code instead of a hand-edited policy.
    orders.grantReadWriteData(handler);
    events.grantSendMessages(handler);

    Tags.of(this).add("service", "orders");
    Tags.of(this).add("stage", settings.stage);
    new CfnOutput(this, "OrderEventsQueueUrl", { value: events.queueUrl });
  }
}

// The only differences between environments live here, in one reviewed place.
const environments: Record<OrdersSettings["stage"], OrdersSettings> = {
  dev: { stage: "dev", handlerMemoryMb: 256, maxReceiveCount: 3, retainData: false },
  staging: { stage: "staging", handlerMemoryMb: 512, maxReceiveCount: 5, retainData: false },
  prod: { stage: "prod", handlerMemoryMb: 1024, maxReceiveCount: 5, retainData: true },
};

const app = new App();
for (const settings of Object.values(environments)) {
  new OrdersStack(app, `orders-${settings.stage}`, {
    env: { account: process.env.CDK_DEFAULT_ACCOUNT, region: "eu-west-1" },
    settings,
  });
}
```

Because the definition is ordinary code, you can unit test it before anything touches the cloud. These tests use the CDK assertions library to check the synthesized template.

```typescript
import { App } from "aws-cdk-lib";
import { Template } from "aws-cdk-lib/assertions";
import { describe, expect, it } from "vitest";
import { OrdersStack } from "./orders-stack";

function synth(stage: "dev" | "prod"): Template {
  const app = new App();
  const stack = new OrdersStack(app, `test-${stage}`, {
    settings: { stage, handlerMemoryMb: 256, maxReceiveCount: 5, retainData: stage === "prod" },
  });
  return Template.fromStack(stack);
}

describe("OrdersStack", () => {
  it("routes poison messages to a dead-letter queue", () => {
    synth("dev").resourceCountIs("AWS::SQS::Queue", 2);
  });

  it("never deletes production order data when the stack is removed", () => {
    const tables = synth("prod").findResources("AWS::DynamoDB::Table");
    for (const table of Object.values(tables)) {
      expect(table.DeletionPolicy).toBe("Retain");
    }
  });
});
```

In the pipeline, `cdk diff` produces the plan for review and `cdk deploy` applies it. Standing up the stack in a second region becomes a one-line change to the `env` value, reviewed like any other.

## When to use

- You run on a cloud or virtualization platform where infrastructure is created through APIs.
- You need more than one environment, or more than one copy of an environment, and they must match.
- Auditors, security teams, or your own incident reviews need a history of infrastructure changes.
- You want to recover from losing an environment, an account, or a region by rebuilding instead of reconstructing.
- Several teams share a platform and need a reviewable way to request and make changes.

## When to not use

- For a one-off experiment you will delete within the hour. Clicking is faster, as long as it really is deleted.
- For resources your tooling cannot manage well (some legacy appliances, licenses, or hardware), where a documented [Runbook](../runbook/) is more honest than a half-working script.
- When nobody will run the code regularly. A definition last applied a year ago is a historical document, not infrastructure as code.
- As a replacement for understanding the platform. Code that wraps a misunderstood network design reproduces the misunderstanding faithfully.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Environments are reproducible and consistent by construction | Upfront effort to learn tools and codify existing estates |
| Every change is reviewed and recorded in version control | State files and drift add their own failure modes |
| Recovery means rerunning code instead of recalling steps | A bad change can now break many environments quickly |
| Testing and static analysis catch mistakes before they ship | Plans can hide destructive replacements behind innocent diffs |
| Definitions document the system precisely | Abstractions over providers leak, and tool upgrades take work |

The central tension is between speed of a single change and safety of all changes. Editing a setting in the console takes thirty seconds; writing, reviewing, and applying code takes longer. The payoff comes from the second, tenth, and hundredth time, and from the incidents that never happen because the change was reviewed and the environment could be rebuilt. Teams get the benefit only when they commit fully: if out-of-band console edits remain normal, the code and the world diverge, and the code becomes a liability because people trust it while it lies.

## Implementation notes

- **Detect drift.** Run a plan on a schedule and alert when it is not empty. An unexpected diff means someone changed the world outside the code. [GitOps](../gitops/) takes this further with a continuous reconciliation loop.
- **Read plans carefully.** Some property changes force replacement of a resource. Make replacements of stateful resources (databases, buckets, DNS zones) fail the pipeline unless explicitly allowed, ideally through [Policy as Code](../policy-as-code/).
- **Keep stacks small.** Split definitions by lifecycle and ownership: networking changes rarely, application resources change daily. Small stacks give small blast radius and fast plans.
- **Protect state.** If your tool keeps a state file, store it remotely with locking, encryption, and versioning. Never commit it to the repository; it can contain secrets.
- **Keep secrets out of definitions.** Reference a secret store instead; see [Secrets Management](../secrets-management/).
- **Choose declarative where you can.** Imperative scripts that call APIs in sequence are IaC in the narrow sense, but they rarely handle "already exists" or "partially created" well.
- **Pair with immutability.** IaC describes the infrastructure; [Immutable Infrastructure](../immutable-infrastructure/) decides that servers built from it are replaced instead of modified.
- **Test at several levels.** Unit tests on synthesized templates are fast. Integration tests that create a short-lived environment and run smoke tests are slower and catch provider-specific surprises.

## Known uses

- HashiCorp Terraform and its open source fork OpenTofu use HCL definitions with a plan and apply workflow across many providers.
- AWS CloudFormation and the AWS CDK define AWS resources; the CDK synthesizes CloudFormation templates from TypeScript and other languages.
- Azure Resource Manager templates and Bicep do the same for Azure.
- Pulumi lets you write definitions in TypeScript, Python, Go, and .NET languages.
- Configuration management tools such as Ansible, Chef, and Puppet apply code-defined configuration to servers, the older half of the IaC family.

## Related patterns

- [Immutable Infrastructure](../immutable-infrastructure/): builds on IaC by replacing servers instead of changing them in place.
- [Phoenix Server](../phoenix-server/): uses IaC to rebuild servers regularly, proving the definitions are complete.
- [GitOps](../gitops/): a specific operating model for IaC where agents continuously pull and reconcile desired state from Git.
- [Policy as Code](../policy-as-code/): automated rules that check IaC changes before they are applied.
- [Snowflake Server](../snowflake-server/): the anti-pattern IaC exists to prevent.
- [Deployment Pipeline](../deployment-pipeline/): the delivery mechanism for infrastructure changes, as for application changes.
- [Deployment Stamps](../deployment-stamps/): IaC makes stamping out identical copies of a stack practical.
- [Externalized Configuration](../externalized-configuration/): the application-side counterpart, keeping environment differences out of the build.

## References and further reading

- Kief Morris, *Infrastructure as Code: Dynamic Systems for the Cloud Age*, 2nd edition, O'Reilly Media, 2020. The standard book-length treatment.
- Martin Fowler, "InfrastructureAsCode", martinfowler.com, 2016. <https://martinfowler.com/bliki/InfrastructureAsCode.html>
- Martin Fowler, "SnowflakeServer", martinfowler.com, 2012. <https://martinfowler.com/bliki/SnowflakeServer.html>
- Jez Humble and David Farley, *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*, Addison-Wesley, 2010. Chapter 11 covers managing infrastructure and environments. <https://martinfowler.com/books/continuousDelivery.html>
- Microsoft, "What is infrastructure as code (IaC)?", Microsoft Learn. <https://learn.microsoft.com/en-us/devops/deliver/what-is-infrastructure-as-code>
- AWS, "What is the AWS CDK?", AWS Cloud Development Kit Developer Guide. <https://docs.aws.amazon.com/cdk/v2/guide/home.html>
- HashiCorp, Terraform documentation. <https://developer.hashicorp.com/terraform/docs>
- Gene Kim, Jez Humble, Patrick Debois, John Willis, and Nicole Forsgren, *The DevOps Handbook*, 2nd edition, IT Revolution, 2021. <https://itrevolution.com/product/the-devops-handbook-second-edition/>
- Wikipedia, "Infrastructure as code". <https://en.wikipedia.org/wiki/Infrastructure_as_code>
