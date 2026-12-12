---
title: API 弃用
slug: api-弃用
category: api-design
kind: pattern
summary: 通过一个事先宣布的、机器可读的、有度量的过程来退役一个 API、版本、端点或字段，而不是简单地把它关掉。
aliases:
  - 弃用与日落
  - API 退役
  - 日落
  - Deprecation and Sunset
  - API Retirement
  - Sunsetting
tags:
  - http
  - api-lifecycle
  - backward-compatibility
  - evolution
related:
  - api-版本控制
  - 扩展与收缩
  - 绞杀者无花果应用
  - 消费者驱动契约
  - 容错读取者
  - 问题详情
  - api-网关
---
# API 弃用

## 概要

API 弃用是对一个 API 的一部分进行有管理的退役：一个端点、一个字段、一个参数或者一整个版本。你宣布它已被弃用，在每一个响应中用 `Deprecation` 和 `Sunset` HTTP 头以及在你的 API 描述中发出这个信号，度量谁仍然在使用它，帮助那些客户端迁移，然后才在一个公布的日期把它移除。目标是让移除变得平淡无奇。

## 别名

弃用与日落（Deprecation and Sunset）、API 退役（API Retirement）、日落（Sunsetting）。*Patterns for API Design* 讨论了相关的生命周期模式，例如激进淘汰（Aggressive Obsolescence）、有限生命周期保证（Limited Lifetime Guarantee）和生产环境双版本（Two in Production）。

## 意图

通过给依赖于它们的客户端提前的、机器可读的通知、一条迁移路径和一个确定的日期，并把最终的移除建立在观察到的使用情况而不是希望之上，在不让那些客户端感到意外的情况下移除一个 API 中过时的部分。

## 问题

一家物流公司的发货 API 有一个端点 `GET /v1/shipments/{id}/track`，它抓取一家承运商的旧网页。承运商将在六个月之后关闭那个页面，而一个更好的端点 `GET /v2/shipments/{id}/events` 已经存在了。团队在开发者博客上发布了一条说明，并计划在三个月之后删除旧的端点。

到了移除的那一天，支持工单蜂拥而至。一家大型零售商的仓库系统，由一位两年前就离开的承包商构建，仍然每隔几分钟调用一次旧的端点。零售商那边没有人读开发者博客。应用商店中仍然存在的三个移动应用版本也在调用它。团队惊慌失措地恢复了这个端点，而现在不知道它必须保留多久。

失败之处不在于移除它的决定。而在于移除依赖于人去阅读一份公告，没有人度量谁仍然在调用这个端点，而客户端也没有办法在它们自己的日志或工具中注意到这次弃用。[海勒姆定律](https://en.wikipedia.org/wiki/Hyrum%27s_law)（Hyrum's law）在这里完全适用：只要有足够多的用户，就会有人依赖于每一个可观察的行为，包括那些你以为很隐晦的行为。

## 背景与制约因素

- **API 必须演进。** 安全修复、新的数据来源和更好的设计会让一些部分变得过时。
- **每一个端点都有持有成本。** 旧的代码路径需要测试、安全补丁、监控和值班关注。
- **你无法控制客户端的发布周期。** 合作伙伴每个季度部署一次；移动应用会在设备上残留好几年。
- **公告无法传达给每一个人。** 开发者会换工作，集成由承包商构建，而电子邮件会被发往无人监看的地址。
- **移除是一种破坏性的变化。** 对于[向后兼容](https://en.wikipedia.org/wiki/Backward_compatibility)而言，最安全的变化就是根本不变，而这不可能永远如此。
- **信任是一种资产。** 突然移除东西的提供商会失去集成者；从不移除任何东西的提供商则会积累冗余。

## 解决方案

把弃用看作一个具有显式阶段的生命周期，并让每一个阶段对人和机器都可见。

1. **决定并发布一份策略。** 预先承诺每一种稳定性级别的最短通知期（例如，对于正式发布的 API 是 12 个月，对于测试版是 90 天）。只有当规则在第一次弃用之前就已为人所知时，客户端才能进行规划。
2. **首先提供替代品。** 在没有替代方案的情况下弃用某个东西只会制造焦虑。先交付后继者，通常是作为一个新的 [API 版本控制](../api-版本控制/)，并记录迁移方法。
3. **在每一个地方都把它标记为已弃用。**
   - 在 API 描述中：在操作、参数和模式属性上使用 OpenAPI 的 `deprecated: true`，使生成的 SDK（软件开发工具包）和文档会标记它。
   - 在响应中：`Deprecation` 头（RFC 9745）说明资源已经或者将要被弃用，以一个结构化的日期表示，例如 `Deprecation: @1767225599`。`Sunset` 头（RFC 8594）给出资源预计停止响应之后的那个 HTTP 日期。一个带有 `rel="deprecation"` 或 `rel="sunset"` 的 `Link` 头指向人类可读的详情。
4. **度量使用情况。** 记录每一次对已弃用功能的调用，连同客户端的身份（API 密钥、OAuth 客户端 ID 或用户代理）。这告诉你应当联系谁，以及移除何时才是真正安全的。
5. **直接联系剩余的用户。** 使用使用情况数据给活跃密钥的所有者发电子邮件、开立支持工单，并为大客户升级到客户经理。
6. **在移除之前逐步升级。** 可选地进行有计划的**限电演练**（brownout）：短暂的、事先宣布的时间窗口，在此期间已弃用的功能会返回错误，使无人照看的集成在仍有时间修复的时候响亮地失败。
7. **在日落日期移除。** 返回带有一个链接到迁移指南的[问题详情](../问题详情/)正文的 `410 Gone`，而不是一个令人困惑的 `404` 或 `500`。在删除路由之前，把这个响应保留一段时间。

参与者有：**API 提供方**，它拥有策略和时间线；**弃用注册表**，一份列出已弃用功能、日期和链接的单一配置；**信号中间件**，通常位于一个[API 网关](../api-网关/)中，它添加请求头并记录使用情况；识别剩余客户端的**使用情况分析**；以及**客户端**，它们的工具应当把这些信号呈现出来。

## 结构

```mermaid
stateDiagram-v2
    [*] --> Active
    Active --> Deprecated: replacement shipped, policy notice starts
    Deprecated --> Deprecated: Deprecation + Sunset headers, usage tracked, owners contacted
    Deprecated --> Brownout: sunset approaching, usage still above zero
    Brownout --> Deprecated: brownout window ends
    Deprecated --> Retired: sunset date reached
    Retired --> Retired: 410 Gone with migration link
    Retired --> [*]: route deleted after grace period
```

一个功能在它的替代品存在之前都是**活动的**。在弃用时，它会继续完全像以前那样工作，但每一个响应都携带 `Deprecation`、`Sunset` 和 `Link` 头，而每一次调用都会按客户端进行计数。随着日落日期的临近，团队会联系剩余的用户，并可能进行限电演练。在日落日期，这个功能就**退役**了：请求会得到一个解释应当去哪里的 `410 Gone`。只有在那个响应已经保留了足够长的时间之后，代码才会被删除。

## 示例

发货 API 在一个注册表中声明它的弃用。一个中间件函数添加请求头、记录使用情况，并强制执行限电演练和退役。

```typescript
interface DeprecationPolicy {
  route: RegExp;
  deprecatedAt: Date;
  sunsetAt: Date;
  migrationGuide: string;
  replacement: string;
  brownouts: { start: Date; end: Date }[];
}

const DEPRECATIONS: DeprecationPolicy[] = [
  {
    route: /^\/v1\/shipments\/[^/]+\/track$/,
    deprecatedAt: new Date("2026-01-15T00:00:00Z"),
    sunsetAt: new Date("2027-01-15T00:00:00Z"),
    migrationGuide: "https://developer.example.com/migrations/tracking-v2",
    replacement: "/v2/shipments/{id}/events",
    brownouts: [
      { start: new Date("2026-11-10T15:00:00Z"), end: new Date("2026-11-10T15:30:00Z") },
      { start: new Date("2026-12-08T15:00:00Z"), end: new Date("2026-12-08T17:00:00Z") },
    ],
  },
];

interface UsageRecorder {
  record(event: { route: string; clientId: string; at: Date; phase: "deprecated" | "brownout" | "retired" }): void;
}

type Handler = (request: Request) => Promise<Response>;

const goneProblem = (policy: DeprecationPolicy, title: string, status: number): Response =>
  Response.json(
    {
      type: "https://api.example.com/problems/endpoint-retired",
      title,
      status,
      detail: `Use ${policy.replacement} instead.`,
      migrationGuide: policy.migrationGuide,
    },
    {
      status,
      headers: {
        "content-type": "application/problem+json",
        link: `<${policy.migrationGuide}>; rel="sunset"; type="text/html"`,
      },
    },
  );

export function withDeprecation(next: Handler, usage: UsageRecorder, now: () => Date = () => new Date()): Handler {
  return async (request) => {
    const path = new URL(request.url).pathname;
    const policy = DEPRECATIONS.find((p) => p.route.test(path));
    if (!policy) return next(request);

    const at = now();
    const clientId = request.headers.get("x-client-id") ?? "unknown";

    if (at >= policy.sunsetAt) {
      usage.record({ route: path, clientId, at, phase: "retired" });
      return goneProblem(policy, "This endpoint has been retired", 410);
    }
    if (policy.brownouts.some((b) => at >= b.start && at < b.end)) {
      usage.record({ route: path, clientId, at, phase: "brownout" });
      return goneProblem(policy, "Scheduled brownout of a deprecated endpoint", 410);
    }

    usage.record({ route: path, clientId, at, phase: "deprecated" });
    const response = await next(request);
    const headers = new Headers(response.headers);
    headers.set("deprecation", `@${Math.floor(policy.deprecatedAt.getTime() / 1000)}`); // RFC 9745
    headers.set("sunset", policy.sunsetAt.toUTCString()); // RFC 8594, HTTP-date
    headers.append("link", `<${policy.migrationGuide}>; rel="deprecation"; type="text/html"`);
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
  };
}
```

在客户端一侧，一个围绕 `fetch` 的薄包装器把这些请求头转换为警告，它们会出现在集成者自己的日志和仪表盘中，而那正是一个忙碌的团队真正会注意到它们的地方。

```typescript
interface DeprecationNotice {
  url: string;
  deprecatedSince?: Date;
  sunset?: Date;
  info?: string;
}

function parseDeprecation(value: string | null): Date | undefined {
  const match = value?.match(/^@(-?\d+)$/); // RFC 9745 structured date
  return match ? new Date(Number(match[1]) * 1000) : undefined;
}

function parseLink(header: string | null, rel: string): string | undefined {
  const pattern = new RegExp(`<([^>]+)>[^,]*rel="?${rel}"?`);
  return header?.match(pattern)?.[1];
}

export function createApiClient(report: (notice: DeprecationNotice) => void) {
  const alreadyReported = new Set<string>();
  return async (input: string, init?: RequestInit): Promise<Response> => {
    const response = await fetch(input, init);
    const deprecation = response.headers.get("deprecation");
    const sunset = response.headers.get("sunset");
    if ((deprecation || sunset) && !alreadyReported.has(new URL(input).pathname)) {
      alreadyReported.add(new URL(input).pathname);
      report({
        url: input,
        deprecatedSince: parseDeprecation(deprecation),
        sunset: sunset ? new Date(sunset) : undefined,
        info: parseLink(response.headers.get("link"), "deprecation"),
      });
    }
    return response;
  };
}

const api = createApiClient((notice) =>
  console.warn(`Deprecated API in use: ${notice.url}; sunset ${notice.sunset?.toISOString() ?? "unannounced"}; see ${notice.info ?? "provider docs"}`),
);
const tracking = await api("https://api.example.com/v1/shipments/SHP-2231/track");
```

有了这些，问题中的那家零售商会在一年里都在它的日志中看到一个警告，提供商会知道它的 API 密钥是最后一个大量使用的用户，而十一月份一次 30 分钟的限电演练会让这个依赖在一月份之前不可能被错过。

## 何时使用

- 你需要移除或替换一个外部的或跨团队的客户端可能会使用的端点、字段、参数或版本。
- API 是公开的或面向合作伙伴的，而你无法与每一个客户端协调一次同时进行的部署。
- 一个功能有真实的持有成本：安全暴露、一个即将消失的上游依赖，或者显著的维护工作。
- 你维护着好几个 API 版本，并需要按照一个时间表退役最旧的那个。
- 你希望建立一种可预测变化的声誉，让集成者乐于采用新的功能。

## 何时不使用

- 所有的客户端都位于一个代码库中，或者一起部署。在一次提交中修改代码和调用者；[扩展与收缩](../扩展与收缩/)讨论了安全的顺序安排。
- 这个功能处于一个明确的实验阶段或 alpha 阶段，其策略允许在不通知的情况下移除。仍然要宣布它，但不需要提供很长的日落期。
- 一个紧急的安全问题需要立即移除。先采取行动，清晰地进行沟通，并接受由此造成的破坏；弃用过程是为有计划的变化准备的。
- 你只想以兼容的方式改变行为，例如添加一个可选字段。那不是一次弃用；行为良好的[容错读取者](../容错读取者/)客户端会吸收它。
- 你正在逐步替换一整个遗留系统。那是系统层面的[绞杀者无花果应用](../绞杀者无花果应用/)；弃用是它用于单个接口的一种工具。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 客户端得到提前的、机器可读的通知 | 新旧路径必须并行运行好几个月 |
| 移除的决定建立在度量到的使用情况之上 | 需要客户端识别和使用情况分析 |
| 可预测的策略与集成者建立了信任 | 很长的通知期会拖慢清理和重新设计 |
| 限电演练能在为时已晚之前暴露被遗忘的集成 | 限电演练会故意造成错误，需要仔细地进行沟通 |
| 带有迁移链接的 `410 Gone` 把破坏变成了指导 | 有些客户端会忽略每一个信号，直到它坏掉的那一天 |

核心矛盾在于提供方继续前进的需要与客户端对稳定的需要之间。较短的时间线能让代码库保持干净，却会破坏集成者并侵蚀信任；较长的时间线能保护客户端，却会让每一个错误都变成永久性的。一份已发布的策略能预先解决大部分争论：一旦每个人都知道了规则，每一次弃用就变成了一个执行问题，而不是一次谈判。使用情况数据则解决了其余的部分，因为移除某个东西的正确时刻，是当剩余的调用者都已为人所知、已被联系并且很少的时候。

## 实现要点

- **让日期保持一致。** 日落日期必须在弃用日期之后，而两者都应当与你的文档以及你所发布的策略相符。
- **请求头的格式各不相同。** `Deprecation`（RFC 9745）使用一个类似 `@1767225599` 的结构化日期；`Sunset`（RFC 8594）使用一个 HTTP 日期。有些提供商根据较早的草案采用了 `Deprecation`，使用一个 HTTP 日期或一个布尔值，所以宽容的客户端应当能处理不止一种形式。
- **识别客户端。** 使用情况追踪只能和客户端识别一样好。要求使用 API 密钥或 OAuth 客户端 ID，并鼓励使用一个有意义的 `User-Agent`。
- **不仅弃用端点，也弃用字段。** 在模式中把属性标记为 `deprecated: true`，记录它们的使用情况，并且只在日落日期之后才停止填充它们。[消费者驱动契约](../消费者驱动契约/)能准确地告诉你哪些消费者仍然在读取一个字段。
- **通过好几个渠道进行宣布。** 变更日志、发给密钥所有者的电子邮件、仪表盘横幅、SDK 发布说明，以及请求头本身。没有任何一个渠道能触及每一个人。
- **仔细地规划限电演练。** 事先宣布它们，从短时间开始，把它们安排在所有者能够作出反应的工作时间内，并让错误消息直接指向迁移指南。
- **保留墓碑。** 在退役之后，用一个链接提供 `410 Gone` 好几个月，然后再删除路由，使迟到的调用者得到的是指导，而不是一个谜团。
- **让网关来完成这些工作。** 把请求头、指标和 `410` 响应集中在一个[API 网关](../api-网关/)中，能让服务摆脱生命周期逻辑。

## 已知应用

- Kubernetes 发布了一份正式的弃用策略，规定了每一种稳定性级别的最短支持期，并且自 1.19 版起，当客户端调用已弃用的 API 时会返回一个警告头，而 `kubectl` 会显示它。
- GitHub REST API 在一个较新的基于日期的 API 版本发布之后，对每一个版本至少支持 24 个月，在一个版本临近结束时发送 `Deprecation` 和 `Sunset` 头，并在之后返回 `410 Gone`。
- Google API 在 AIP-181 和 AIP-185 中定义了稳定性级别和弃用预期。
- Stripe 把每一个账户固定到一个带日期的 API 版本上，并记录版本之间的升级方法，所以旧的行为会一直可用，直到集成者选择迁移。
- OpenAPI 的 `deprecated` 标志会被文档工具渲染出来，并被许多代码生成器所遵守，它们会把生成的方法标记为已弃用。

## 相关模式

- [API 版本控制](../api-版本控制/)：创建客户端迁移到的后继者；弃用则退役前任。
- [扩展与收缩](../扩展与收缩/)：对于你控制着所有调用者的模式和内部接口，同样的“扩展、迁移、移除”节奏。
- [绞杀者无花果应用](../绞杀者无花果应用/)：逐步替换一整个系统，一部分一部分地弃用它的接口。
- [消费者驱动契约](../消费者驱动契约/)：揭示哪些消费者依赖于什么，这让移除的决定变得安全。
- [容错读取者](../容错读取者/)：忽略未知字段的客户端让增量的变化变得毫无痛苦，并减少了对弃用的需要。
- [问题详情](../问题详情/)：`410 Gone` 和限电演练响应的正文格式。
- [API 网关](../api-网关/)：添加弃用请求头和收集使用情况的一个自然的位置。

## 参考文献与延伸阅读

- S. Dalal 和 E. Wilde，RFC 9745，“The Deprecation HTTP Response Header Field”，IETF，2025 年。<https://www.rfc-editor.org/rfc/rfc9745>
- E. Wilde，RFC 8594，“The Sunset HTTP Header Field”，IETF，2019 年。<https://www.rfc-editor.org/rfc/rfc8594>
- Google，“AIP-185: API Versioning”，API Improvement Proposals。<https://google.aip.dev/185>
- Google，“AIP-180: Backwards compatibility”，API Improvement Proposals。<https://google.aip.dev/180>
- Kubernetes，“Kubernetes Deprecation Policy”，Kubernetes 文档。<https://kubernetes.io/docs/reference/deprecation-policy/>
- Kubernetes，“Warning: Helpful Warnings Ahead”，Kubernetes 博客，2020 年。<https://kubernetes.io/blog/2020/09/03/warnings/>
- GitHub，“API Versions”，GitHub 文档。<https://docs.github.com/en/rest/about-the-rest-api/api-versions>
- Olaf Zimmermann、Mirko Stocker、Daniel Lübke、Uwe Zdun 和 Cesare Pautasso，*Patterns for API Design*，Addison-Wesley，2022 年。讨论了演进模式，包括激进淘汰（Aggressive Obsolescence）、有限生命周期保证（Limited Lifetime Guarantee）和生产环境双版本（Two in Production）。<https://www.informit.com/store/patterns-for-api-design-simplifying-integration-with-9780137670109>
- Titus Winters、Tom Manshreck 和 Hyrum Wright（编），*Software Engineering at Google*，O'Reilly Media，2020 年。包含一章关于弃用的内容。
- Hyrum Wright，“Hyrum's Law”。<https://www.hyrumslaw.com/>
