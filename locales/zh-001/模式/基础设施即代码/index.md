---
title: 基础设施即代码
slug: 基础设施即代码
category: devops
kind: pattern
summary: 在受版本控制的源文件中定义服务器、网络和云服务，并由工具自动地应用它们，而不是手工地配置它们。
aliases:
  - IaC
  - 可编程基础设施
  - Programmable Infrastructure
tags:
  - devops
  - automation
  - cloud
  - configuration-management
related:
  - 不可变基础设施
  - gitops
  - 策略即代码
  - 凤凰服务器
  - 雪花服务器
  - 部署流水线
  - 外部化配置
  - 部署标记
---
# 基础设施即代码

## 概要

基础设施即代码（IaC）意味着在源文件中描述你的服务器、网络、数据库、队列和权限，把这些文件保存在版本控制中，并让一个工具创建和修改真实的基础设施，使之与它们相匹配。这些定义会得到与应用代码同样的对待：审查、测试和自动化交付。控制台和 SSH 会话不再是你修改生产环境的方式。

## 别名

IaC。当定义是用一种通用语言编写时，Kief Morris 和其他人也会说“可编程基础设施”或“基础设施即软件”。

## 意图

通过把基础设施变成由机器执行的文本，让它变得可重现、可审查和可重复，使任何环境都可以根据它的定义重新构建，并且每一次变化都会被记录下来。

## 问题

设想一个团队在三个环境中运行着一个订单服务：开发、预发布和生产。每一个环境都是在两年里手工构建起来的。有人通过云控制台创建了生产数据库，用的是一个更大的实例规格，并打开了时间点恢复。预发布环境得到的是一个更小的实例，而没有人记得备份是否打开了。一个队列的可见性超时在一次事故期间在生产环境中被调高了，而这从来没有被记录下来。防火墙规则是一个工单一个工单地添加的。

现在，一个监管机构要求团队在第二个地区搭建同样的技术栈。没有人能确切地说出“同样的技术栈”是什么。唯一的规范就是正在运行的系统，而从控制台中把它读出来既缓慢又容易出错。当一个预发布环境中的缺陷无法重现时，团队怀疑是环境之间的差异，却无法把它们列出来。当一位初级工程师意外地删除了一个安全组时，恢复工作取决于某个人的记忆。

这些环境中的每一个都已经变成了一个整个账户规模的[雪花服务器](../雪花服务器/)：独一无二、脆弱，并且无法有把握地重新创建。根本原因在于，事实的来源是正在运行的系统，而正在运行的系统不会解释它自己。

## 背景与制约因素

- **云资源是通过 API 调用创建的。** 如果一个人可以点击一个按钮来创建一个数据库，一个程序就可以进行同样的调用，而且更快、更一致。
- **环境应当相互匹配。** 预发布环境中的测试的好坏，取决于预发布环境与生产环境相似的程度。
- **变化需要一条审计轨迹。** 安全和合规团队想要知道是谁在什么时候、出于什么原因修改了什么。
- **手工工作无法扩展。** 两个地区的三个环境中的十个服务就是六十个技术栈；手工完成这些工作必然会造成偏离。
- **恢复必须很快。** 在一次中断或一个账户丢失之后，根据定义重新构建要比根据记忆重新构建快得多。
- **基础设施是有状态的。** 数据库保存着数据，而 DNS 名称在别处被引用，所以“删除并重新创建”并不总是可以接受的。工具必须计算出谨慎的、增量的变化。
- **定义也会腐烂。** 没有人定期运行的代码会像维基一样偏离现实。

## 解决方案

把期望的基础设施编写为定义文件，并让一个工具负责让真实的环境向它们收敛。定义通常是[声明式的](https://en.wikipedia.org/wiki/Declarative_programming)：你声明应当存在一个带有一个死信队列和五次重试限制的队列，而不是声明创建它所需的 API 调用序列。工具把定义与已经存在的东西进行比较，产生一个由创建、更新和删除组成的计划，并应用那个计划。把同一个定义应用两次，第二次应当不会改变任何东西；这个性质就是[幂等性](https://en.wikipedia.org/wiki/Idempotence)，而正是它让重新应用变得安全。

然后像对待任何其他代码那样对待这些文件。把它们保存在[版本控制](https://en.wikipedia.org/wiki/Version_control)中。在拉取请求中审查变化，并附上生成的计划。运行自动化的检查。通过一条[部署流水线](../部署流水线/)交付它们，把同一个变化从开发推进到预发布，再推进到生产。显式地把环境之间的差异（实例规格、副本数量、域名）参数化，使其他的一切在构造上就是相同的。

参与者有：

- **定义文件**：事实的来源，用一种领域特定语言（Terraform 的 HCL、Azure Bicep、CloudFormation 模板）或一种通用语言（AWS CDK、Pulumi）编写。
- **环境参数**：一小组显式的值，它们在各个环境之间合理地存在差异。
- **资源配置工具**：读取定义，读取当前的状态，计算出一个计划，并通过提供商的 API 应用它。
- **状态记录**：工具认为存在的东西，要么是工具维护的一个状态文件，要么是提供商自己的记录，用于计算差异。
- **流水线**：在每一次变化时运行验证、测试和计划，并应用经过批准的变化。
- **版本控制**：每一次变化的历史，以及进行审查的地方。

## 结构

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

一位工程师修改了一个定义，并开立一个拉取请求。流水线验证语法，针对合成出来的定义运行单元测试，并通过把期望的状态与记录的状态和实际的状态进行比较来计算出一个计划。审查者一起阅读代码和计划，这很重要，因为一行的修改就可能意味着替换一个数据库。一旦获得批准，流水线就通过提供商的 API 应用这个计划，并更新状态记录。对于常规工作，没有人需要对生产环境的控制台写入权限。

## 示例

这个示例使用 AWS Cloud Development Kit（CDK），它让你可以用 TypeScript 编写定义。同样的思想也适用于 Terraform、Pulumi 或 Bicep。这个技术栈定义了一个订单处理服务：一个表、一个带有死信队列的队列，以及一个函数，而环境之间的差异被捕获在一个有类型的设置对象中。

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

因为定义就是普通的代码，所以你可以在任何东西触及云之前对它进行单元测试。这些测试使用 CDK 的断言库来检查合成出来的模板。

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

在流水线中，`cdk diff` 产生供审查的计划，而 `cdk deploy` 应用它。在第二个地区搭建这个技术栈，变成了对 `env` 值的一行修改，像任何其他修改一样经过审查。

## 何时使用

- 你在一个通过 API 创建基础设施的云平台或虚拟化平台上运行。
- 你需要不止一个环境，或者一个环境的不止一个副本，并且它们必须相互匹配。
- 审计人员、安全团队或你自己的事故复盘需要一份基础设施变化的历史。
- 你希望通过重新构建而不是重新拼凑，从失去一个环境、一个账户或一个地区的情况中恢复过来。
- 好几个团队共享一个平台，并且需要一种可审查的方式来请求和进行变化。

## 何时不使用

- 对于一个你会在一个小时之内删除的一次性实验。点击会更快，只要它真的被删除了。
- 对于你的工具无法很好地管理的资源（某些遗留设备、许可证或硬件），在那里一份有文档记载的[运行手册](../运行手册/)比一个只能工作一半的脚本更诚实。
- 当没有人会定期运行这些代码时。一个上一次应用还是在一年之前的定义只是一份历史文档，而不是基础设施即代码。
- 作为理解平台的替代品。包装了一个被误解的网络设计的代码，会忠实地重现这种误解。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 环境在构造上就是可重现的、一致的 | 学习工具和把现有的资产代码化需要预先投入精力 |
| 每一次变化都在版本控制中经过审查并被记录下来 | 状态文件和偏离增加了它们自己的失败方式 |
| 恢复意味着重新运行代码，而不是回忆步骤 | 一个糟糕的变化现在可以快速地破坏许多个环境 |
| 测试和静态分析在错误交付之前就捕获它们 | 计划可能会把破坏性的替换隐藏在看似无害的差异之后 |
| 定义精确地记录了系统 | 对提供商的抽象会产生泄漏，而工具的升级需要投入工作 |

核心矛盾在于单个变化的速度与所有变化的安全性之间。在控制台中编辑一个设置只需要三十秒；编写、审查和应用代码则需要更长的时间。回报来自第二次、第十次和第一百次，以及那些因为变化经过了审查、环境可以被重新构建而从未发生过的事故。只有当团队全心全意地投入时，他们才能获得好处：如果在代码之外通过控制台进行编辑仍然是常态，代码与现实世界就会产生分歧，而代码会变成一种负担，因为人们在它撒谎的时候仍然信任它。

## 实现要点

- **检测偏离。** 定期运行一个计划，并在它不为空时发出警报。一个意料之外的差异意味着有人在代码之外修改了现实世界。[GitOps](../gitops/)用一个持续的协调循环把这一点推进了一步。
- **仔细地阅读计划。** 有些属性的变化会迫使一个资源被替换。让对有状态资源（数据库、存储桶、DNS 区域）的替换导致流水线失败，除非被显式地允许，理想情况下通过[策略即代码](../策略即代码/)来实现。
- **让技术栈保持很小。** 按照生命周期和所有权拆分定义：网络很少变化，应用资源每天都在变化。小的技术栈带来小的影响范围和快速的计划。
- **保护状态。** 如果你的工具保留着一个状态文件，把它远程存储起来，并带有锁定、加密和版本控制。永远不要把它提交到仓库中；它可能包含密钥。
- **让密钥远离定义。** 改为引用一个密钥存储；参见[密钥管理](../密钥管理/)。
- **在可能的情况下选择声明式。** 按顺序调用 API 的命令式脚本在狭义上也是 IaC，但它们很少能很好地处理“已经存在”或“部分创建”的情况。
- **与不可变性搭配使用。** IaC 描述基础设施；[不可变基础设施](../不可变基础设施/)则决定由它构建的服务器会被替换，而不是被修改。
- **在好几个层次上进行测试。** 针对合成出来的模板进行的单元测试很快。创建一个短期环境并运行冒烟测试的集成测试则更慢，能捕获特定于提供商的意外情况。

## 已知应用

- HashiCorp Terraform 和它的开源分支 OpenTofu 使用 HCL 定义，并在许多提供商之上采用计划与应用的工作流。
- AWS CloudFormation 和 AWS CDK 定义 AWS 资源；CDK 从 TypeScript 和其他语言合成 CloudFormation 模板。
- Azure Resource Manager 模板和 Bicep 为 Azure 做同样的事情。
- Pulumi 让你可以用 TypeScript、Python、Go 和 .NET 语言编写定义。
- 诸如 Ansible、Chef 和 Puppet 之类的配置管理工具把用代码定义的配置应用到服务器上，它们是 IaC 家族中较早的那一半。

## 相关模式

- [不可变基础设施](../不可变基础设施/)：建立在 IaC 之上，替换服务器，而不是原地修改它们。
- [凤凰服务器](../凤凰服务器/)：使用 IaC 定期地重建服务器，证明定义是完整的。
- [GitOps](../gitops/)：IaC 的一种特定运作模型，其中代理持续地从 Git 中拉取期望的状态并进行协调。
- [策略即代码](../策略即代码/)：在 IaC 变化被应用之前对它们进行检查的自动化规则。
- [雪花服务器](../雪花服务器/)：IaC 的存在就是为了防止的那种反模式。
- [部署流水线](../部署流水线/)：基础设施变化的交付机制，和应用变化一样。
- [部署标记](../部署标记/)：IaC 让批量复制出一个技术栈的完全相同的副本变得可行。
- [外部化配置](../外部化配置/)：应用这一侧的对应物，让环境之间的差异远离构建。

## 参考文献与延伸阅读

- Kief Morris，*Infrastructure as Code: Dynamic Systems for the Cloud Age*，第 2 版，O'Reilly Media，2020 年。标准的专著级论述。
- Martin Fowler，“InfrastructureAsCode”，martinfowler.com，2016 年。<https://martinfowler.com/bliki/InfrastructureAsCode.html>
- Martin Fowler，“SnowflakeServer”，martinfowler.com，2012 年。<https://martinfowler.com/bliki/SnowflakeServer.html>
- Jez Humble 和 David Farley，*Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*，Addison-Wesley，2010 年。第 11 章涵盖了基础设施和环境的管理。<https://martinfowler.com/books/continuousDelivery.html>
- Microsoft，“What is infrastructure as code (IaC)?”，Microsoft Learn。<https://learn.microsoft.com/en-us/devops/deliver/what-is-infrastructure-as-code>
- AWS，“What is the AWS CDK?”，AWS Cloud Development Kit Developer Guide。<https://docs.aws.amazon.com/cdk/v2/guide/home.html>
- HashiCorp，Terraform 文档。<https://developer.hashicorp.com/terraform/docs>
- Gene Kim、Jez Humble、Patrick Debois、John Willis 和 Nicole Forsgren，*The DevOps Handbook*，第 2 版，IT Revolution，2021 年。<https://itrevolution.com/product/the-devops-handbook-second-edition/>
- Wikipedia，“Infrastructure as code”。<https://en.wikipedia.org/wiki/Infrastructure_as_code>
