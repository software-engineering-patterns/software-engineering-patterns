---
title: 委员会设计
slug: 委员会设计
category: anti-patterns
kind: anti-pattern
summary: 一个设计由一个没有单一负责人的大群体来塑造，于是它吸纳了每一位成员的愿望，失去了概念完整性，最终变得复杂、不一致，并且延期。
aliases:
  - 委员会设计
  - 人多手杂
  - 骆驼设计
  - Too many cooks
  - Camel design
tags:
  - architecture
  - decision-making
  - governance
  - api-design
related:
  - 架构师也写代码
  - 架构决策记录
  - 征求意见流程
  - 分析瘫痪
  - 自行车棚效应
  - 第二系统效应
  - 镀金
  - 康威定律
---
# 委员会设计

## 概要

[委员会设计](https://en.wikipedia.org/wiki/Design_by_committee)是当一个大群体一起设计某样东西、而没有人有权力说不时所发生的事情。每一位参与者都带来了需求，而达成一致最便宜的方式就是把它们全部纳入。结果是一个复杂的、内部不一致的设计，充满了为了让某个人满意、而不是为了服务用户而存在的选项。它还往往会延期，因为每一次会议都会重新打开上一次会议所作出的决定。

一句古老的俏皮话说，骆驼是一个委员会设计出来的马。这对骆驼不公平，但对委员会的描述是准确的。Brown、Malveau、McCormick 和 Mowbray 在 *AntiPatterns*（1998 年）中把它列为一种架构反模式，描述了一些负担过重、产出过慢、以至于难以实现也难以使用的设计和标准。

## 别名

在日常交谈中被称为“人多手杂”（too many cooks）和“骆驼设计”（camel design）。标准制定工作有它自己的笑话，说的是一些包含了每一家供应商心爱功能的规范。其背后的失败是 Fred Brooks 在 *The Mythical Man-Month* 中所说的概念完整性的丧失：一个设计反映的是一套连贯的思想，即使这意味着要舍弃一些好的想法。

把它与相关的条目区分开来。[自行车棚效应](../自行车棚效应/)是一个委员会把时间花在它能够轻易理解的琐事上；委员会设计是委员会的产出不连贯。[镀金](../镀金/)是一个团队添加没有人要求的功能；委员会设计是添加*每个人*都要求的功能，而没有优先级。[第二系统效应](../第二系统效应/)是一位设计者在第一次成功之后的过度自信；委员会的版本不需要过度自信，只需要无法拒绝。[分析瘫痪](../分析瘫痪/)常常是同一种群体动态在进度上的症状。

## 症状

- **一切都有选项。** 配置标志、模式和可选字段成倍增加。其中许多存在是因为某一位利益相关者坚持要有，而有些则相互矛盾。
- **不一致的风格。** API 或产品的不同部分遵循不同的惯例，因为每一部分都是由一个不同的派别设计的。错误在一个地方是代码，在另一个地方是异常；日期在这里是字符串，在那里是纪元时间戳。
- **没有人能解释整体。** 问一问某个功能为什么存在，答案是一个人的名字或一次会议的日期，而不是一个用户需求。
- **重新打开已决问题的会议。** 当一位新成员加入或一位缺席的成员回来时，决定会被重新争论，因为既不存在决策记录，也不存在决策者。
- **“让每个人都满意”的妥协。** 两个互不兼容的提案都被采纳了，在它们之间加了一个开关。
- **出席的人很多，作出贡献的人很少。** 有十五个人参加的会议，其中三个人在发言，其余的人则代表着各自的利益。Brown 等人指出，组织不善的会议，没有议程，也没有清晰的达成决定的方式，是问题的很大一部分。
- **大到无法实现的规范。** 各个实现支持不同的子集，于是作为标准初衷的互操作性受到了损害。

## 成因

- **没有指定的设计负责人。** 责任是共享的，所以权力也是共享的，没有任何一个人能够削减范围。
- **政治。** 每一个群体都需要被看到在影响结果。纳入他们的功能，比在一场争论中赢过他们更便宜。
- **以共识作为决策规则。** 当要求全体一致同意时，达成它的唯一方式就是接受每个人的提案。[IETF](https://en.wikipedia.org/wiki/Internet_Engineering_Task_Force) 通过[粗略共识](https://en.wikipedia.org/wiki/Rough_consensus)直接解决了这个问题，其中反对意见必须得到处理，但并非每一种偏好都必须得到满足。
- **对排斥的恐惧。** 把一位利益相关者排除在一次设计评审之外让人感觉有风险，所以每一次评审都包括了每一个人，于是这个群体不断壮大。
- **不清晰的优先级。** 没有一个商定的目标排序，就没有一种有原则的方式来拒绝一个请求。
- **组织结构。** 根据[康威定律](https://en.wikipedia.org/wiki/Conway%27s_law)，一个由各部门组成的委员会所产出的设计会反映出这些部门：每一个派别一个模块，用妥协连接在一起。
- **糟糕的主持。** 没有议程、没有计时员、也没有记录的会议，会变成没有尽头的讨论。

## 后果

- **没有目的的复杂性。** 用户面对着他们不理解的选项，而实现者要支持没有人测试过的组合。
- **丧失的概念完整性。** Brooks 认为，概念完整性是一个系统设计最重要的属性，因为它让用户和维护者能够预测不熟悉的部分会如何表现。委员会的设计缺少这一点。
- **延期交付。** 每一个决定都需要一次会议，而每一次会议都需要达到法定人数。
- **事后薄弱的所有权。** 当出了问题时，每个人都作出过贡献，所以没有人负责。
- **责任的分散。** 在大的群体中，个人会认为其他人会提出问题，这是一种被称为[责任分散](https://en.wikipedia.org/wiki/Diffusion_of_responsibility)的社会效应。真正的缺陷通过了评审，因为每一位成员都信任其他人。
- **实现的漂移。** 规范是如此庞大，以至于团队只实现他们所需要的部分而忽略其余的部分，这造成了事实上的方言。

## 示例

四个团队（移动端、Web、营销和合规）共同为一个全公司范围的通知服务设计了请求类型。每一个团队都把自己的功能放了进去。

```typescript
export interface SendNotificationRequest {
  userId?: string;
  userIds?: string[];                  // web wanted batching
  segmentQuery?: string;               // marketing wanted segments
  channel?: "email" | "sms" | "push" | "in_app";
  channels?: ("email" | "sms" | "push" | "in_app")[]; // mobile wanted multi-channel
  fallbackChannel?: "email" | "sms";
  template?: string;
  templateId?: number;                 // legacy marketing templates use numbers
  body?: string;
  html?: string;
  markdown?: string;
  priority?: 1 | 2 | 3 | "high" | "normal" | "low";
  sendAt?: string;                     // ISO 8601 date string
  sendAtEpochMs?: number;              // mobile prefers epoch
  respectQuietHours?: boolean;
  ignoreQuietHours?: boolean;          // compliance asked for an override
  trackOpens?: boolean;
  disableTracking?: boolean;           // compliance again
  dedupeWindowSeconds?: number;
  dedupeKey?: string;
  legacyMode?: boolean;                // nobody remembers why
  metadata?: Record<string, unknown>;
}

// The service must now resolve every contradiction at run time.
export function validate(req: SendNotificationRequest): string[] {
  const errors: string[] = [];
  const targets = [req.userId, req.userIds, req.segmentQuery].filter((t) => t !== undefined);
  if (targets.length !== 1) errors.push("Exactly one of userId, userIds, segmentQuery is required");
  if (req.channel && req.channels) errors.push("Use channel or channels, not both");
  if (req.sendAt && req.sendAtEpochMs !== undefined) errors.push("Use sendAt or sendAtEpochMs, not both");
  if (req.respectQuietHours && req.ignoreQuietHours) errors.push("Quiet hours flags conflict");
  if (req.trackOpens && req.disableTracking) errors.push("Tracking flags conflict");
  if ([req.template, req.templateId, req.body, req.html, req.markdown].filter((c) => c !== undefined).length !== 1) {
    errors.push("Exactly one content field is required");
  }
  return errors;
}
```

每一个字段都有一位发起人。合在一起，它们构成了一个接受数量惊人的无效组合的类型，而服务必须在运行时拒绝这些组合，调用方只有在生产环境中才能看到这些错误。三种表达优先级的方式，两种表达时间的方式，两个含义相同只是取反了的标志，以及 `legacyMode`，它的含义没有人记得。每一个团队都使用一个不同的子集，所以服务实际上要永远支持四种方言。

## 重构后的方案

治疗的方法不是停止征求人们的意见。而是把*意见*与*决定*分开：广泛地收集需求，然后给一个人或一个非常小的群体权力和责任，去塑造一个连贯的设计。Brooks 恰恰推荐了这一点：一位首席架构师，掌握着设计的概念完整性，并且可以自由地说不。Brown 等人强调了组织良好的会议，带有清晰的角色和一个明确的决策流程。

具体来说：

- **指定一位负责人。** 一个人在听取了每个人的意见之后作出决定。其他人提供建议。[架构师也写代码](../架构师也写代码/)模式让这个人对他们决定的代价保持清醒。
- **把它写下来并征求意见。** 一个[征求意见流程](../征求意见流程/)以书面形式给每一位利益相关者一个发言的机会，带有一个截止日期，而负责人记录下每一条反对意见是如何处理的。
- **记录决定。** 一份[架构决策记录](../架构决策记录/)写明了谁作出了决定、考虑过哪些替代方案以及为什么，使已决的问题保持已决。
- **在设计之前对目标进行排序。** 就设计要优化什么达成一致。一个不服务于首要目标的请求可以基于原则而不是基于政治被拒绝。
- **让房间保持小。** 两三位设计者能够掌握一个连贯的想法；十五个人则不能。
- **为扩展而不是为纳入而设计。** 给少数派的需求一个定义明确的扩展点，而不是在核心中加一个标志。

下面是经过一位负责人重新设计之后的通知请求，它使用类型来排除那些矛盾，而不是在运行时检查它们。

```typescript
type Channel = "email" | "sms" | "push" | "in_app";

export type Audience =
  | { kind: "user"; userId: string }
  | { kind: "users"; userIds: readonly string[] }
  | { kind: "segment"; segmentId: string };

export type Content =
  | { kind: "template"; templateId: string; variables: Readonly<Record<string, string>> }
  | { kind: "text"; subject?: string; body: string };

export interface Delivery {
  channels: readonly [Channel, ...Channel[]];   // tried in order; first success wins
  sendAt?: Date;
  urgency: "normal" | "urgent";                 // urgent bypasses quiet hours; audited
}

export interface SendNotification {
  audience: Audience;
  content: Content;
  delivery: Delivery;
  idempotencyKey: string;
  tracking: "default" | "none";
}

// Team-specific needs go through a narrow, owned extension point.
export interface NotificationExtension {
  name: string;
  beforeSend?(req: SendNotification): SendNotification | Promise<SendNotification>;
}

export class NotificationService {
  constructor(private readonly extensions: readonly NotificationExtension[] = []) {}

  async send(req: SendNotification): Promise<{ accepted: true; key: string }> {
    let current = req;
    for (const ext of this.extensions) {
      current = (await ext.beforeSend?.(current)) ?? current;
    }
    // ...resolve audience, render content, enqueue per channel...
    return { accepted: true, key: current.idempotencyKey };
  }
}

// Usage: compliance's rule is an extension, not two contradictory flags.
const complianceTracking: NotificationExtension = {
  name: "segment-tracking-policy",
  beforeSend: (req) => (req.audience.kind === "segment" ? { ...req, tracking: "none" } : req),
};

const notifications = new NotificationService([complianceTracking]);
await notifications.send({
  audience: { kind: "user", userId: "usr_2231" },
  content: { kind: "template", templateId: "order-shipped", variables: { orderId: "ORD-9912" } },
  delivery: { channels: ["push", "email"], urgency: "normal" },
  idempotencyKey: "order-shipped:ORD-9912",
  tracking: "default",
});
```

每一个团队真正的需求仍然得到了满足。移动端得到了作为一个有序后备列表的多个渠道。Web 通过 `users` 得到了批量发送。营销得到了按标识符而不是自由格式的查询字符串划分的细分群体。合规的规则存在于一个有所有者的扩展之中。消失的是每一种把同一件事表达两次的方式，以及旧的 `validate` 函数为了捕捉而存在的每一个矛盾。负责人的决定，包括去掉 `legacyMode` 和数字优先级，连同理由一起被写入一份决策记录，使这场辩论不会在下个季度重新开始。

## 何时使用

当正当性和覆盖面比优雅更重要时，广泛的、委员会式的参与是正确的选择：

- **有相互竞争的实现者的行业标准。** 一个由一家供应商单独设计的标准可能永远不会被采用。即使在这种情况下，诸如粗略共识和拥有真正权力的编辑之类的流程，也能防止委员会成为设计者。
- **约束许多群体的策略。** 安全策略、数据保留规则和编码标准，需要那些必须遵守它们的人的认同。
- **评审，而不是设计。** 委员会擅长在一个提案中发现缺陷。让委员会来评审；让一位负责人来设计。
- **没有天然负责人的横切决定**，例如一个全公司范围的标识符格式，在这种情况下，不兼容的代价高于妥协的代价。

## 何时不使用

- **产品和 API 设计。** 用户能直接感受到不一致。一位广泛征求意见的负责人能产生更好的结果。
- **单个系统的架构。** 概念完整性比覆盖每一种偏好更重要。
- **当决定不断被重新打开时。** 那表明缺少一位决策者；任命一位，而不是再开一次会。
- **当群体很大时。** 一旦超过寥寥数人，设计讨论就会变成谈判。
- **时间紧迫的决定。** 委员会从构造上就是缓慢的。

## 相关模式

- [架构师也写代码](../架构师也写代码/)：让设计负责人贴近他们选择的后果。
- [征求意见流程](../征求意见流程/)：来自许多人的结构化的书面意见，由单一的决策者作出决定。
- [架构决策记录](../架构决策记录/)：让决定和决策者变得明确，使决定保持已决。
- [分析瘫痪](../分析瘫痪/)：当一个委员会无法收敛时在进度上的后果。
- [自行车棚效应](../自行车棚效应/)：委员会的注意力漂移到琐事上。
- [第二系统效应](../第二系统效应/)：通往同样负担过重的设计的另一条路线。
- [镀金](../镀金/)：添加没有被要求的功能，而委员会添加的是每一个被要求的功能。
- [康威定律](../康威定律/)：为什么委员会的设计会反映出委员会的结构。

## 参考文献与延伸阅读

- William J. Brown、Raphael C. Malveau、Hays W. "Skip" McCormick III 和 Thomas J. Mowbray，*AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*，Wiley，1998 年。委员会设计的原始条目。
- Frederick P. Brooks Jr.，*The Mythical Man-Month: Essays on Software Engineering*，纪念版，Addison-Wesley，1995 年。关于贵族制、民主制与系统设计以及关于概念完整性的章节。
- Frederick P. Brooks Jr.，*The Design of Design: Essays from a Computer Scientist*，Addison-Wesley，2010 年。主张设立一位首席设计师，并讨论了设计中的协作。
- Pete Resnick，RFC 7282，“On Consensus and Humming in the IETF”，2014 年。<https://www.rfc-editor.org/rfc/rfc7282>
- Michael Nygard，“Documenting Architecture Decisions”，Cognitect，2011 年。<https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions>
- Martin Fowler，“Who Needs an Architect?”，载于 *IEEE Software*，2003 年。<https://martinfowler.com/ieeeSoftware/whoNeedsArchitect.pdf>
- Martin Fowler，“ConwaysLaw”，martinfowler.com。<https://martinfowler.com/bliki/ConwaysLaw.html>
- Wikipedia，“Design by committee”。<https://en.wikipedia.org/wiki/Design_by_committee>
- Wikipedia，“Law of triviality”。<https://en.wikipedia.org/wiki/Law_of_triviality>
