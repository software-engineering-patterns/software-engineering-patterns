---
title: API 优先设计
slug: api-优先设计
category: api-design
kind: pattern
summary: 在编写实现或使用一个 API 的代码之前，先设计、审查并发布它的机器可读契约，并把那份契约看作事实的来源。
aliases:
  - 契约优先设计
  - 设计优先的 API 开发
  - Contract-First Design
  - Design-First API Development
tags:
  - openapi
  - contracts
  - api-governance
  - code-generation
related:
  - 消费者驱动契约
  - api-版本控制
  - 面向资源的设计
  - 问题详情
  - 发布语言
  - 开放主机服务
  - 容错读取者
  - 模式联邦
---
# API 优先设计

## 概要

API 优先设计让 API 契约成为一个功能的第一个产物，而不是实现的副产品。你用一种机器可读的描述语言编写契约，例如 [OpenAPI 规范](https://en.wikipedia.org/wiki/OpenAPI_Specification)，与将要使用它的人一起审查它，根据共享的指南对它进行 lint 检查，然后才从它生成类型、模拟和文档。提供方和消费方针对同一份文档并行地进行构建，而自动化的检查让实现保持诚实。

## 别名

契约优先设计（Contract-First Design）、设计优先的 API 开发（Design-First API Development）。“契约优先”是 SOAP 和 WSDL 时代的较旧术语；“设计优先”常常用来与“代码优先”形成对比，在后者中，描述是从带有注解的服务器代码生成的。

## 意图

让接口成为一个有意识的设计决定，消费方可以在任何实现存在之前看到它、讨论它并针对它进行构建，使 API 服务于调用它的人，而不是映射出回答它的那个服务的内部结构。

## 问题

一家诊所排班公司正在构建一个新的预约服务。后端团队在星期一开始编码。他们对数据库进行建模，编写处理器，并添加注解，使一个框架可以生成一份 OpenAPI 文档。三个星期之后，他们发布了这份文档。

现在问题浮出水面了。移动团队需要按诊所和专科搜索空闲的时段；API 只能按患者列出预约。日期以不带偏移量的本地时间字符串返回，前端无法把它们跨时区地放在一个日历上。错误是纯文本消息和临时拼凑的 JSON 的混合。字段名称泄漏了数据库：`appt_dt`、`prov_fk`。一直在等待这个 API 的合作伙伴集成团队发现，创建一个预约是不能安全地重试的。

现在每一个修复都是对已经经过测试、已经部署了一半的代码的一次破坏性变化。移动团队一直在针对一个与现实不符的手写模拟进行构建，所以他们的工作也需要返工。生成的文档准确地描述了服务做了什么，但从来没有人决定过它应当做什么。

## 背景与制约因素

- **接口比实现存活得更久。** 一旦外部的消费方依赖于一个 API，它的形状修改起来就很昂贵，而它背后的代码则可以自由地重写。
- **消费方知道他们需要什么。** 调用 API 的人比实现它的人更了解它的用例，但代码优先的工作流最后才听取他们的意见。
- **团队希望并行地工作。** 前端、移动端和合作伙伴团队不应当等到一个后端完成之后才能开始。
- **在规模上，一致性很重要。** 一个有 200 个 API 的组织希望它们以同样的方式进行分页、版本控制和错误报告。
- **文档会逐渐偏离。** 一份没有人对照正在运行的服务进行检查的规范，很快就会描述一个并不存在的 API。
- **设计需要时间。** 预先审查一份契约会推迟第一行代码，对于小的内部端点可能会让人感觉是繁文缛节。

## 解决方案

把通常的顺序反过来。契约首先出现，采用一种标准的[接口描述语言](https://en.wikipedia.org/wiki/Interface_description_language)（HTTP API 使用 OpenAPI，事件驱动的 API 使用 AsyncAPI，其他的使用 GraphQL SDL 或 Protocol Buffers）。其他的一切都从它派生出来，或者对照它进行验证。

一个典型的工作流：

1. 根据消费方的用例**设计**契约：资源、操作、请求和响应的模式、错误格式以及安全要求。
2. 把它作为一个拉取请求进行**审查**，由消费方担任审查者。命名、分页和幂等性就是在这里进行争论的，而这时的修改还不花任何成本。
3. 根据组织的 API 指南自动地对它进行 **lint 检查**，使风格规则由机器来强制执行，而审查可以专注于含义。
4. 对它进行**模拟**。一个从契约生成的模拟服务器让消费方在第一天就可以进行集成。
5. 从它**生成**类型、客户端 SDK 和服务器桩代码，使任何一方都不必手工复制字段名称。
6. **验证**实现是否符合契约：在测试中对照契约验证请求和响应，并在出现偏离时让构建失败。
7. 在变更控制之下**演进**它：一个差异比较工具会在合并之前标记出破坏性的变化。

参与者有：

- **API 契约**：机器可读的描述，在源代码控制中进行版本管理。它是唯一的事实来源。
- **API 指南**：组织的设计规则（命名、错误、分页、版本控制），理想情况下被编码为 lint 规则。
- **提供方**：实现 API 的团队，针对生成的服务器类型进行构建。
- **消费方**：客户端团队和合作伙伴，针对生成的客户端和模拟进行构建。
- **工具链**：linter、模拟服务器、代码生成器、破坏性变化检测器和契约测试运行器，全部由契约驱动。

重要的转变在社会层面上不亚于在技术层面上。契约变成了提供方和消费方相遇的地方，而工具让这个相遇点不会偏离。

## 结构

```mermaid
flowchart TD
    UseCases[Consumer use cases] --> Contract[OpenAPI contract in Git]
    Guidelines[API guidelines as lint rules] --> Lint{Lint and review}
    Contract --> Lint
    Lint -->|approved| Mock[Mock server]
    Lint -->|approved| Gen[Generated types and clients]
    Lint -->|approved| Docs[Reference documentation]
    Gen --> Provider[Provider implementation]
    Gen --> Consumer[Consumer applications]
    Mock --> Consumer
    Provider --> Verify{Contract tests in CI}
    Contract --> Verify
```

用例和指南输入到契约中。lint 检查和审查为它把关。一旦获得批准，契约就扇出为一个模拟、生成的代码和文档，所以消费方可以立即开始。提供方的实现在持续集成中对照同一份契约进行检查，这就形成了闭环：文档无法声称服务没有做的事情。

## 示例

下面是排班契约的一个片段，它是在任何处理器存在之前编写的。它固定了时间格式，用一个幂等键让创建操作可以安全地重试，并对错误使用[问题详情](../问题详情/)。

```yaml
openapi: 3.1.0
info: { title: Scheduling API, version: 1.0.0 }
paths:
  /appointments:
    post:
      operationId: createAppointment
      parameters:
        - { name: Idempotency-Key, in: header, required: true, schema: { type: string } }
      requestBody:
        required: true
        content:
          application/json:
            schema: { $ref: "#/components/schemas/NewAppointment" }
      responses:
        "201":
          description: Booked
          content:
            application/json:
              schema: { $ref: "#/components/schemas/Appointment" }
        "409":
          description: Slot no longer available
          content:
            application/problem+json:
              schema: { $ref: "#/components/schemas/Problem" }
components:
  schemas:
    NewAppointment:
      type: object
      required: [slotId, patientId]
      properties:
        slotId: { type: string }
        patientId: { type: string }
        reason: { type: string, maxLength: 500 }
    Appointment:
      type: object
      required: [id, slotId, patientId, startsAt, status]
      properties:
        id: { type: string }
        slotId: { type: string }
        patientId: { type: string }
        startsAt: { type: string, format: date-time }
        status: { type: string, enum: [booked, canceled] }
    Problem:
      type: object
      required: [type, title, status]
      properties:
        type: { type: string }
        title: { type: string }
        status: { type: integer }
        detail: { type: string }
```

运行 `npx openapi-typescript scheduling.yaml -o src/generated/scheduling.ts` 会把契约转换为 TypeScript 类型。消费方使用一个小的有类型的客户端，所以一个拼错的路径、一个缺失的请求头或者一个错误的正文形状都会是一个编译错误：

```typescript
// booking-client.ts (consumer side)
import createClient from "openapi-fetch";
import type { components, paths } from "./generated/scheduling";

type Appointment = components["schemas"]["Appointment"];

const scheduling = createClient<paths>({ baseUrl: "https://api.clinic.example.com/v1" });

export async function bookSlot(slotId: string, patientId: string): Promise<Appointment | "slot-taken"> {
  const { data, error, response } = await scheduling.POST("/appointments", {
    params: { header: { "Idempotency-Key": crypto.randomUUID() } },
    body: { slotId, patientId, reason: "Annual checkup" },
  });

  if (data) return data; // typed as Appointment
  if (response.status === 409) return "slot-taken";
  throw new Error(`Booking failed: ${error?.title ?? response.statusText}`);
}
```

提供方针对同样生成的类型实现这个操作。如果契约发生了变化，而处理器不再与之匹配，坏掉的是提供方的构建，而不是生产环境：

```typescript
// create-appointment.ts (provider side)
import type { components, paths } from "./generated/scheduling";

type CreateOp = paths["/appointments"]["post"];
type NewAppointment = CreateOp["requestBody"]["content"]["application/json"];
type Created = CreateOp["responses"][201]["content"]["application/json"];
type Problem = components["schemas"]["Problem"];

type HandlerResult =
  | { status: 201; body: Created }
  | { status: 409; body: Problem };

interface SlotRepository {
  reserve(slotId: string, patientId: string, idempotencyKey: string):
    Promise<{ ok: true; appointmentId: string; startsAt: Date } | { ok: false }>;
}

export function makeCreateAppointment(slots: SlotRepository) {
  return async (input: NewAppointment, idempotencyKey: string): Promise<HandlerResult> => {
    const result = await slots.reserve(input.slotId, input.patientId, idempotencyKey);
    if (!result.ok) {
      return {
        status: 409,
        body: { type: "https://api.clinic.example.com/problems/slot-taken", title: "Slot no longer available", status: 409 },
      };
    }
    return {
      status: 201,
      body: {
        id: result.appointmentId,
        slotId: input.slotId,
        patientId: input.patientId,
        startsAt: result.startsAt.toISOString(), // the contract demands RFC 3339, so convert explicitly
        status: "booked",
      },
    };
  };
}
```

在提供方仍在编写存储库的时候，移动团队把它的应用指向一个从同一个文件生成的模拟服务器（例如 Prism，以 `prism mock scheduling.yaml` 的方式运行），它返回示例响应，并拒绝违反模式的请求。在 CI 中，一个诸如 Spectral 之类的 linter 根据公司的规则检查契约（存在操作 ID、kebab-case 的路径、每一个 4xx 都使用问题详情），而一个契约测试向提供方发送真实的请求，并对照文档验证每一个响应。

## 何时使用

- API 会有实现团队之外的消费方：其他团队、移动应用、合作伙伴或者公众。
- 好几个团队需要并行地进行构建，而等待一个完成的后端会让工作串行化。
- 你的组织发布了许多个 API，并希望命名、错误、分页和安全保持一致。
- 你希望从一个定义生成多种语言的客户端和 SDK。
- API 本身就是一个产品，它的设计是客户评判的一部分。
- 你正在替换或拆分一个系统，并希望在迁移开始之前就新接口达成一致，就像在一个[绞杀者无花果应用](../绞杀者无花果应用/)中那样。

## 何时不使用

- 一个只被同一个团队自己的前端使用、一起部署的私有端点，在那里一个带有生成文档的代码优先工作流更快，也足够好了。
- 目的在于发现 API 应当是什么样子的用完即弃的原型。一旦原型让你学到了一些东西，再去设计契约。
- 当没有人会维护契约检查时。一份没有一致性测试的设计优先文档会在几个月之内变成虚构，这比根本没有文档更糟糕。
- 当你的技术栈已经让代码成为了端到端具有完整类型安全的契约（例如一个在客户端和服务器之间使用共享类型的 TypeScript 单体仓库），并且不存在外部的消费方时。
- 作为与消费方交谈的替代品。一份孤立地设计出来、经过漂亮的 lint 检查的契约，只是提前一步重复了代码优先的错误。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 消费方在 API 修改起来变得昂贵之前就塑造了它 | 起步更慢：设计和审查发生在编码之前 |
| 前端、合作伙伴和后端的工作并行进行 | 描述语言很冗长，并且有一条学习曲线 |
| 通过共享的 lint 规则让各个团队的 API 保持一致 | 生成器的质量参差不齐，可能会生成别扭的代码 |
| 类型、模拟、SDK 和文档来自同一个来源 | 需要 CI 中的工具来防止契约与代码之间的偏离 |
| 破坏性的变化在合并之前就能在差异中看到 | 对于简单的内部端点，可能会滑向大规模的预先设计 |
| 契约是一个可以为安全和治理进行审查的产物 | 有些行为（顺序、速率限制、一致性）很难在一个模式中表达 |

核心矛盾在于尽早决定与稍后学习之间。API 优先要求你在构建任何东西之前就对一个接口作出承诺，而这正是消费方仍然可以廉价地影响它的时候。这也是你对实现的约束了解得最少的时候。做得好的团队会让第一份契约保持很小，把早期的操作标记为实验性的，并使用模拟来快速地获得真实的反馈。做得不好的团队会开好几个月的设计会议，为一个没有人试过的 API 产出一份完美的规范。让契约保持为事实的来源，但在第一个外部消费方依赖于它之前，让它可以快速地变化。

## 实现要点

- **设计优先与代码优先是一个连续谱。** 有些团队手工编写契约；另一些团队先编写带有注解的代码，但在合并任何处理器逻辑之前先审查生成的契约。重要的是契约在交付之前经过了审查，并且有一个产物是权威的。
- **把你的指南编码下来。** 诸如 Zalando 的 RESTful API 指南或 Microsoft REST API 指南之类的已发布指南是很好的起点。把规则转换为 lint 检查，否则它们不会被遵守。
- **以机械的方式检测破坏性的变化。** 在每一个拉取请求中对契约进行差异比较。移除一个字段、收紧验证或添加一个必需的参数应当导致失败，除非这个变化搭配了一个新版本（参见[API 版本控制](../api-版本控制/)）和一个弃用计划。
- **在两个方向上测试一致性。** 对照契约验证提供方的真实响应，也验证消费方的请求。对于从消费方角度看的兼容性，加上[消费者驱动契约](../消费者驱动契约/)，它们捕获了每一个消费方实际使用的东西。
- **记住客户端会宽容地读取。** 鼓励消费方成为[容错读取者](../容错读取者/)，忽略未知的字段，使增量的变化保持非破坏性。
- **包含示例。** 契约中的示例会输入到模拟服务器和文档中，并且它们常常是 API 参考中被阅读得最多的部分。
- **为风格使用正确的语言。** OpenAPI 适合基于 HTTP 的[面向资源的设计](../面向资源的设计/)；AsyncAPI 描述消息通道；GraphQL SDL 在[模式联邦](../模式联邦/)中扮演同样的角色，在那里子图模式在编写解析器之前就经过了审查。

## 已知应用

- Zalando 发布了它的 RESTful API 指南，其中阐述了一条 API 优先的原则，并要求 API 用 OpenAPI 定义，并在实现之前经过审查。
- OpenAPI Initiative，一个 Linux 基金会项目，维护着 OpenAPI 规范，这是 HTTP API 使用最广泛的契约格式。
- Google 的 API 设计指南和 API 改进提案（AIP）首先用 Protocol Buffers 定义 API，并从它们生成客户端和文档。
- 围绕这种实践构建的工具包括 Stoplight Spectral（lint 检查）、Prism（模拟）、openapi-typescript 和 OpenAPI Generator（代码生成），以及 Swagger UI 和 Redoc（文档）。

## 相关模式

- [消费者驱动契约](../消费者驱动契约/)：API 优先把提供方的契约放在前面；消费者驱动契约捕获每一个消费方所依赖的东西。它们相互补充。
- [API 版本控制](../api-版本控制/)：如何交付契约差异所揭示出来的破坏性变化。
- [面向资源的设计](../面向资源的设计/)：一种针对契约所描述的资源和方法的设计风格。
- [问题详情](../问题详情/)：一种值得从一开始就在契约中固定下来的标准错误格式。
- [发布语言](../发布语言/)：领域驱动设计中的一个模式，即上下文之间一种有文档记载的共享语言；一份 API 契约是它的一种具体形式。
- [开放主机服务](../开放主机服务/)：一个向所有消费方提供一种定义良好的协议的服务，而 API 优先是构建它的一种有纪律的方式。
- [容错读取者](../容错读取者/)：忽略它们不需要的东西的消费方，让增量的契约变化保持安全。
- [模式联邦](../模式联邦/)：把设计优先的思维应用于组合成一个图的 GraphQL 子图模式。

## 参考文献与延伸阅读

- OpenAPI Initiative，*OpenAPI Specification*，版本 3.1.0，2021 年。<https://spec.openapis.org/oas/v3.1.0>
- Zalando SE，*Zalando RESTful API and Event Guidelines*。<https://opensource.zalando.com/restful-api-guidelines/>
- Arnaud Lauret，*The Design of Web APIs*，Manning，2019 年。<https://www.manning.com/books/the-design-of-web-apis>
- James Higginbotham，*Principles of Web API Design: Delivering Value with APIs and Microservices*，Addison-Wesley，2021 年。<https://www.informit.com/store/principles-of-web-api-design-delivering-value-with-9780137355631>
- Google，*API Design Guide*，Google Cloud 文档。<https://cloud.google.com/apis/design>
- Microsoft，*Microsoft REST API Guidelines*，GitHub。<https://github.com/microsoft/api-guidelines>
- Microsoft，“Web API design best practices”，Azure Architecture Center。<https://learn.microsoft.com/en-us/azure/architecture/best-practices/api-design>
- Ian Robinson，“Consumer-Driven Contracts: A Service Evolution Pattern”，martinfowler.com，2006 年。<https://martinfowler.com/articles/consumerDrivenContracts.html>
- SmartBear，“Understanding the API-First Approach to Building Products”，Swagger 博客。<https://swagger.io/blog/understanding-the-api-first-approach-to-building-products/>
- Stoplight，Spectral，一个开源的 API linter。<https://github.com/stoplightio/spectral>
