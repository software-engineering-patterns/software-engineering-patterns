---
title: 面向服务架构
slug: 面向服务架构
category: architecture
kind: pattern
summary: 把一个组织的业务能力作为可复用的、由契约描述的服务暴露出来，供应用程序组合使用，通常要借助共享的集成基础设施。
aliases:
  - SOA
tags:
  - architecture-style
  - enterprise-integration
  - service-contracts
  - distributed-systems
related:
  - 微服务架构
  - 消息总线
  - 规范数据模型
  - 消息代理
  - 开放主机服务
  - 发布语言
  - 编排
  - 分布式单体
---
# 面向服务架构

## 概要

面向服务的架构（SOA）把一个企业的软件组织成一组服务，每一个服务都通过一份正式的契约暴露一项业务能力（查询一个客户、检查信用、预订一次发货）。然后，通过组合这些服务、而不是重新实现其中的逻辑来组装应用程序，通常还会有一个诸如企业服务总线之类的集成层来路由和转换消息。它是微服务的前身，并且对于集成许多你无法完全掌控的大型系统来说，它仍然是一种可靠的方式。

## 别名

SOA。2000 年代的许多 SOA 项目都建立在 Web 服务标准（SOAP、WSDL、WS-*）之上，这些术语常常被互换使用，尽管这种风格并不要求使用那些技术。

## 意图

把被锁在各个独立应用程序内部的业务能力，转变为共享的、描述良好的、可以互操作的服务，使新的业务流程可以在整个组织中复用它们，而不是在每一个应用程序中重复逻辑和数据。

## 问题

设想一家经过二十年的增长和两次收购之后的保险公司。它有一个大型机保单系统，一个商业化的客户关系管理（CRM）产品，一个从供应商那里买来的计费软件包，以及三个分别为代理人、经纪人和客户构建的网页门户。每一个门户都需要查询一个客户，显示他们的保单，并收取一笔付款。

如今，每一个门户都用它自己的方式来做这件事。代理人门户通过一个屏幕抓取适配器读取大型机，经纪人门户查询 CRM 数据库的一份每晚副本，而客户门户调用计费软件包的专有 API。“客户”有三种不同的形态和两种不同的标识符。当公司修改它的信用检查规则时，它要更新三个代码库，并且漏掉了一个。一个新的移动应用将是对同一逻辑的第四次集成。

公司无法替换这些系统；它们能够工作，而且很昂贵。它需要的是一种询问“这个客户是谁，他们持有什么？”的统一方式，让每一个应用程序都可以使用，而不论是哪一个系统持有答案。

## 背景与制约因素

- **异构的系统。** 不同的平台、语言、供应商和数据格式必须协同工作，而其中许多是无法修改的。
- **重复的业务逻辑。** 同一条规则（信用检查、地址验证、定价）在好几个地方实现，并且逐渐出现偏差。
- **复用很有价值，也很昂贵。** 一个共享服务省去了重复，而每一个消费者随后都依赖于它的可用性和它的发布时间表。
- **治理。** 一个企业希望在各个系统之间有一致的安全、审计和契约，这会推动走向集中控制。
- **业务敏捷性。** 领导层希望通过组合现有的能力来构建新的流程，而不是每一次都启动新的项目。
- **组织边界。** 服务跨越了部门的界线，所以所有权和资金问题与技术一样困难。

## 解决方案

找出组织所需要的业务能力，并把每一项能力作为一个带有正式的、技术中立的契约的服务暴露出来。消费者依赖于契约，而不是它背后的系统。Thomas Erl 的服务导向原则总结了设计目标：标准化的服务契约、松耦合、抽象（隐藏实现）、可复用性、自治性、无状态性、可发现性以及可组合性。

SOA 中的服务常常是分层的：

- **实体服务**暴露核心的业务实体（客户、保单、产品），并为复用而设计。
- **任务服务**通过组合实体服务来实现一个特定的业务流程。
- **工具服务**提供诸如通知、日志记录或文档生成之类的横切能力。

参与者有：

- **服务提供者**：包装一个系统（也许是一个遗留系统）并实现一份契约。
- **服务契约**：接口定义、数据类型和策略，历史上用 [WSDL](https://en.wikipedia.org/wiki/Web_Services_Description_Language) 和 XML Schema 来表达，如今常常使用 OpenAPI 或一个模式注册表。
- **服务消费者**：调用契约的一个应用程序或另一个服务。
- **集成层**：常常是一个路由、转换并保护消息的[企业服务总线](https://en.wikipedia.org/wiki/Enterprise_service_bus)（ESB）。用本目录的术语来说，它结合了[消息总线](../消息总线/)、[消息代理](../消息代理/)和[消息转换器](../消息转换器/)。
- **服务注册表**：消费者发现可用服务及其契约的地方。
- **规范模型**：核心实体的一种共享的、企业范围的表示，即[规范数据模型](../规范数据模型/)，每一个提供者的原生格式都会被转换为它。

SOA 与[微服务架构](../微服务架构/)共享“契约背后的服务”这一思想，而它们的侧重点不同。SOA 的目标是企业范围的复用和集成，接受共享的基础设施和共享的数据模型，并常常把业务逻辑放在总线中。微服务的目标是让一个产品的各个团队可以独立部署，偏爱“智能端点和哑管道”，并给每一个服务它自己的数据。Martin Fowler 很早就注意到，“SOA”意味着如此多不同的东西，以至于这个术语本身几乎什么也说明不了；当有人说 SOA 时，问一问他们指的是这些目标中的哪一个。

## 结构

```mermaid
flowchart TB
    subgraph Consumers
        AP[Agent portal]
        CP[Customer portal]
        MA[Mobile app]
    end
    ESB[[Enterprise service bus: routing, transformation, security]]
    REG[(Service registry)]
    subgraph Providers
        CS[Customer entity service] --> CRM[(CRM product)]
        PS[Policy entity service] --> MF[(Mainframe)]
        BS[Billing entity service] --> BP[(Billing package)]
        QS[Quote task service]
    end
    AP --> ESB
    CP --> ESB
    MA --> ESB
    ESB --> CS
    ESB --> PS
    ESB --> BS
    ESB --> QS
    QS --> ESB
    ESB -.-> REG
```

消费者以规范格式把请求发送到总线。总线在注册表中查找提供者，强制执行安全策略，把规范消息转换为提供者的格式，并对它进行路由。实体服务包装了记录系统。报价任务服务本身也是一个消费者：它通过总线组合客户服务和保单服务来实现一个业务流程。

## 示例

下面的 TypeScript 在应用程序层面展示了核心思想：一份每一个消费者都使用的规范契约，一个把遗留 CRM 记录转换为这份契约的提供者适配器，以及一个代替总线的小型服务注册表和调用器。一个真实的 ESB 还会处理传输、重试和策略。

```typescript
// Canonical data model: the enterprise-wide shape of a customer.
interface CanonicalCustomer {
  customerId: string;          // enterprise identifier
  legalName: string;
  email: string | null;
  postalAddress: { line1: string; city: string; region: string; postalCode: string; country: string };
  segment: "individual" | "business";
}

// The service contract consumers depend on. Version is part of the name.
interface CustomerServiceV1 {
  getCustomer(request: { customerId: string }): Promise<CanonicalCustomer>;
  findByEmail(request: { email: string }): Promise<CanonicalCustomer[]>;
}

// What the vendor CRM actually returns.
interface CrmContactRecord {
  CONTACT_NO: string;
  NAME_1: string;
  NAME_2?: string;
  EMAIL_ADDR?: string;
  ADDR: { STREET: string; TOWN: string; STATE: string; ZIP: string; CTRY: string };
  ACCT_TYPE: "P" | "C"; // person or company
}

interface CrmClient {
  fetchContact(contactNo: string): Promise<CrmContactRecord | undefined>;
  searchContacts(field: "EMAIL_ADDR", value: string): Promise<CrmContactRecord[]>;
}

class ServiceFault extends Error {
  constructor(public readonly code: "NOT_FOUND" | "UNAVAILABLE" | "INVALID_REQUEST", message: string) {
    super(message);
    this.name = "ServiceFault";
  }
}

// Provider: implements the contract by translating to and from the CRM.
class CrmCustomerProvider implements CustomerServiceV1 {
  constructor(private readonly crm: CrmClient, private readonly idPrefix = "CRM-") {}

  async getCustomer({ customerId }: { customerId: string }): Promise<CanonicalCustomer> {
    if (!customerId.startsWith(this.idPrefix)) throw new ServiceFault("INVALID_REQUEST", "Unknown id namespace");
    const record = await this.crm.fetchContact(customerId.slice(this.idPrefix.length));
    if (!record) throw new ServiceFault("NOT_FOUND", `No customer ${customerId}`);
    return this.toCanonical(record);
  }

  async findByEmail({ email }: { email: string }): Promise<CanonicalCustomer[]> {
    const records = await this.crm.searchContacts("EMAIL_ADDR", email.trim().toLowerCase());
    return records.map((r) => this.toCanonical(r));
  }

  private toCanonical(r: CrmContactRecord): CanonicalCustomer {
    return {
      customerId: this.idPrefix + r.CONTACT_NO,
      legalName: [r.NAME_1, r.NAME_2].filter(Boolean).join(" "),
      email: r.EMAIL_ADDR?.toLowerCase() ?? null,
      postalAddress: {
        line1: r.ADDR.STREET, city: r.ADDR.TOWN, region: r.ADDR.STATE,
        postalCode: r.ADDR.ZIP, country: r.ADDR.CTRY,
      },
      segment: r.ACCT_TYPE === "C" ? "business" : "individual",
    };
  }
}
```

注册表扮演了总线的角色，把消费者与提供者的位置解耦，并应用共同的策略：

```typescript
interface ServiceContracts {
  "customer/v1": CustomerServiceV1;
}

interface CallContext { callerId: string; correlationId: string; scopes: readonly string[] }

class ServiceRegistry {
  private readonly providers = new Map<keyof ServiceContracts, ServiceContracts[keyof ServiceContracts]>();

  register<K extends keyof ServiceContracts>(name: K, provider: ServiceContracts[K]): void {
    this.providers.set(name, provider);
  }

  resolve<K extends keyof ServiceContracts>(name: K, ctx: CallContext): ServiceContracts[K] {
    if (!ctx.scopes.includes(name)) throw new ServiceFault("INVALID_REQUEST", `${ctx.callerId} may not call ${name}`);
    const provider = this.providers.get(name) as ServiceContracts[K] | undefined;
    if (!provider) throw new ServiceFault("UNAVAILABLE", `No provider registered for ${name}`);
    console.info(JSON.stringify({ event: "service-call", service: name, caller: ctx.callerId, correlationId: ctx.correlationId }));
    return provider;
  }
}

// Wiring, done once by the integration team.
declare const crmClient: CrmClient;
const registry = new ServiceRegistry();
registry.register("customer/v1", new CrmCustomerProvider(crmClient));

// A consumer: the agent portal knows the contract, not the CRM.
async function showCustomerHeader(customerId: string): Promise<string> {
  const customers = registry.resolve("customer/v1", {
    callerId: "agent-portal",
    correlationId: crypto.randomUUID(),
    scopes: ["customer/v1"],
  });
  const c = await customers.getCustomer({ customerId });
  return `${c.legalName} (${c.segment}), ${c.postalAddress.city}, ${c.postalAddress.region}`;
}
```

如果公司后来把客户从 CRM 迁移到一个新的平台，它只需为 `customer/v1` 编写一个新的提供者，并修改一处注册。没有任何门户需要修改。这种可替换性，再加上一个统一负责安全和审计的地方，正是 SOA 所换来的东西。

## 何时使用

- 你必须集成许多现有的、异构的系统（套装软件、大型机、被收购公司的平台），而你无法重写它们。
- 同一项业务能力在各个应用程序中重复出现，而你想要一个单一的、受治理的实现。
- 好几个渠道（网页、移动、合作伙伴、呼叫中心）需要同样的能力。
- 你需要一致的横切策略：跨越各个系统的身份认证、审计、消息级安全以及合规日志。
- 合作伙伴或其他部门会使用你的能力，并且需要稳定的、有文档的、带版本的契约，即一个带有[发布语言](../发布语言/)的[开放主机服务](../开放主机服务/)。

## 何时不使用

- 你在用少数几个希望独立部署的团队构建一个产品。[微服务架构](../微服务架构/)或[模块化单体](../模块化单体/)更合适，无需中央的集成基础设施。
- 集成层会变成业务逻辑所在的地方。一条塞满了编排脚本和转换的总线，会变成一个由一个团队拥有的瓶颈和一个单点故障。
- 一个企业范围的规范模型必须同时满足每一个部门。为销售、理赔和计费就一个“客户”达成一致，可能会让一个项目停滞好几年；[限界上下文](../限界上下文/)之间的映射常常更便宜。
- 复用是推测性的。为尚不存在的消费者设计通用的实体服务，只会白白增加契约和治理。
- 低延迟很重要，而服务会通过一个中央枢纽在长长的同步链条中被调用。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 无需重写就能集成遗留系统和套装系统 | 中央总线和治理可能会成为交付的瓶颈 |
| 每一项业务能力只有一个实现，并被广泛复用 | 共享服务把它们的消费者的发布时间表和可用性耦合在了一起 |
| 消费者与提供者的技术和位置相隔离 | 规范模型很难达成一致，并且会沦为最小公分母 |
| 在集成层实现统一的安全、审计和监控 | 沉重的标准和工具（历史上是 SOAP 和 WS-*）增加了成本和延迟 |
| 契约让能力可以被更广泛的组织发现 | 总线中的逻辑很难测试、标注版本和归属 |

核心矛盾在于复用与自治之间。SOA 押注于在整个企业中共享能力和模型会减少重复和不一致，而它确实做到了。代价是每一个共享服务和每一个共享模式都会变成一个协调点：修改它意味着要与它的所有消费者进行协商。许多 SOA 计划所苦苦挣扎的，与其说是技术，不如说是这种协调成本，而微服务在一定程度上就是对它的一种反应。在跨越组织边界的集成才是真正问题的地方选择 SOA，让总线保持轻薄（路由、转换和安全，而不是业务规则），并让契约、而不是共享的数据库来承载耦合。

## 实现要点

- **契约优先进行设计。** 在实现提供者之前，就契约、它的故障以及它的版本控制达成一致。契约优先的设计防止提供者的内部细节泄漏出来。
- **显式地标注版本。** 把版本放在服务的名字或命名空间中，让旧版本和新版本并行运行，并按照一个公布的时间表让旧版本退役（参见 [API 版本控制](../api-版本控制/)和 [API 弃用](../api-弃用/)）。
- **在可能的地方让总线保持“哑”。** 路由、协议桥接和格式转换属于集成层；定价规则和审批工作流则不属于。当一个流程需要协调时，就让它成为一个显式的任务服务或[编排](../编排/)，有它自己的所有者和测试。
- **注意粒度。** 在长长的同步链条中被调用的细粒度服务，会让延迟和失败成倍增加。粗粒度的、文档式的操作（“获取客户摘要”）比频繁往返的操作更经得起传输。
- **不要在服务背后共享数据库。** 如果两个服务读取同样的数据表，契约就只是装饰，你得到的是一个多了几道工序的[分布式单体](../分布式单体/)。
- **为治理留出预算。** 一个没有人维护的注册表和一些没有人审查的契约会很快腐化。为每一个服务指定所有者。

## 已知应用

- 诸如 MuleSoft Anypoint、IBM App Connect（前身为 Integration Bus）、Oracle Service Bus 以及开源的 Apache ServiceMix 和 WSO2 Enterprise Integrator 之类的企业服务总线产品，都是为 SOA 集成而构建的。
- 银行、保险公司、电信公司和政府机构在 2000 年代广泛采用 SOA 来集成核心系统。
- Amazon 在 2000 年代初要求各团队只能通过服务接口来暴露功能，正如 Steve Yegge 在 2011 年那份流传甚广的“平台”备忘录中所描述的那样，这常常被引用为一项有影响力的面向服务的强制性要求。

## 相关模式

- [微服务架构](../微服务架构/)：继任的风格；更小的、可以独立部署的服务，拥有它们自己的数据和轻量的基础设施。
- [消息总线](../消息总线/)：ESB 所实现的集成主干。
- [规范数据模型](../规范数据模型/)：SOA 项目通常采用的共享消息格式。
- [消息代理](../消息代理/)：中央的路由和转换，ESB 的工作之一。
- [开放主机服务](../开放主机服务/)和[发布语言](../发布语言/)：从领域驱动设计的角度看待一份定义良好的服务契约。
- [编排](../编排/)：任务服务组合实体服务的方式。
- [分布式单体](../分布式单体/)：当服务共享数据库或者必须一起发布时，SOA 就会变成它。
- [防腐层](../防腐层/)：提供者适配器围绕一个遗留系统所进行的转换。

## 参考文献与延伸阅读

- Thomas Erl，*SOA Design Patterns*，Prentice Hall，2009 年。<https://www.informit.com/store/soa-design-patterns-9780136135166>
- Thomas Erl，*Service-Oriented Architecture: Concepts, Technology, and Design*，Prentice Hall，2005 年。
- Thomas Erl，*SOA Principles of Service Design*，Prentice Hall，2007 年。上文所总结的服务导向原则的出处。
- OASIS，“Reference Model for Service Oriented Architecture 1.0”，OASIS Standard，2006 年。<https://docs.oasis-open.org/soa-rm/v1.0/soa-rm.pdf>
- Martin Fowler，“ServiceOrientedAmbiguity”，martinfowler.com，2005 年。<https://martinfowler.com/bliki/ServiceOrientedAmbiguity.html>
- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns*，Addison-Wesley，2003 年。<https://www.enterpriseintegrationpatterns.com/>
- Mark Richards 和 Neal Ford，*Fundamentals of Software Architecture*，O'Reilly Media，2020 年。包含关于编排驱动的面向服务架构的一章。
- James Lewis 和 Martin Fowler，“Microservices”，martinfowler.com，2014 年。讨论了微服务与 SOA 的关系。<https://martinfowler.com/articles/microservices.html>
- Wikipedia，“Service-oriented architecture”。<https://en.wikipedia.org/wiki/Service-oriented_architecture>
