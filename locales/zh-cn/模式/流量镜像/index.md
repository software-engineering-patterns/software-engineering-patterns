---
title: 流量镜像
slug: 流量镜像
category: devops
kind: pattern
summary: 把实时的生产请求复制到一个服务的新版本上，丢弃它的响应，并把它的行为与当前版本进行比较，使你可以在用户永远看不到它的情况下用真实的流量测试它。
aliases:
  - 流量影子
  - 影子流量
  - 请求镜像
  - Traffic Shadowing
  - Shadow Traffic
  - Request Mirroring
tags:
  - deployment
  - testing-in-production
  - service-mesh
  - risk-reduction
related:
  - 暗发布
  - 金丝雀发布
  - 蓝绿部署
  - 服务网格
  - 边车模式
  - 幂等键
  - 功能开关
  - 网关路由
---
# 流量镜像

## 概要

流量镜像把每一个实时请求（或者它们的一个样本）的副本放到一个服务的第二个“影子”部署上。主部署像往常一样回答用户；影子的回答则被丢弃，或者只用于比较。你可以观察一个新版本以真实的规模处理真实的生产流量，而用户的暴露为零。

## 别名

流量影子（Traffic Shadowing）、影子流量（Shadow Traffic）、请求镜像（Request Mirroring）。这个思想映射了网络中的[端口镜像](https://en.wikipedia.org/wiki/Port_mirroring)，在那里一台交换机把数据包复制到一个监控端口，这里则是把它向上一层应用于应用请求。

## 意图

在任何用户依赖于一个服务的新版本的响应之前，通过在基础设施层复制流量并在带外比较结果，针对真实生产请求的全部种类和规模来测试这个新版本。

## 问题

一家物流公司正在重写它的运费服务。旧的服务是一个有十年历史的单体模块，其中有数百条特定于承运商的规则，许多都没有文档记载。新的服务有全面的单元测试，但团队知道，这些测试编码的是他们对规则的理解，而不是规则本身。关于正确行为的唯一完整规范，就是旧服务在真实请求上的输出。

一次[金丝雀发布](../金丝雀发布/)会让 1% 的客户看到新的运费，而其中有些会是错误的，这意味着定价错误的货运以及愤怒的客户经理。一次[暗发布](../暗发布/)则需要修改旧的单体来调用新的服务，而团队正试图不去碰它。他们想要的是针对新的服务重放每一个真实的运费请求，把它的回答与旧的回答进行比较，并修复差异，直到两者一致，而这一切都不改变客户看到的东西，也不编辑遗留代码。

## 背景与制约因素

- **真实的流量是基准事实。** 生产请求包含了没有人想到要测试的组合。
- **用户必须不受影响。** 新版本的错误回答绝不能到达一个客户。
- **写入是困难的部分。** 复制一次读取是无害的。复制“创建货运”或“从银行卡扣款”则可能会造成重复的货运和重复的扣款。
- **镜像要耗费容量。** 影子需要足够的资源来处理被镜像的那一部分，而代理需要余量来复制请求。
- **主路径不能变慢。** 镜像必须是异步的；一个缓慢的影子绝不能延迟真实的响应。
- **比较充满噪声。** 时间戳、生成的 ID 和不确定的顺序在每一次调用中都不相同，即使是在同一个版本的两个副本之间。
- **隐私规则仍然适用。** 被镜像的请求会把真实的用户数据带入一个新的组件，有时是一个新的环境。

## 解决方案

在服务之前配置一个代理（一个[服务网格](../服务网格/)边车、一个 API 网关或一个反向代理），让它像往常一样把每一个请求发送给主部署，并异步地把一个副本发送给影子部署。代理只返回主部署的响应。给被镜像的请求打上标记（Istio 和 Envoy 会在 Host 请求头后面追加 `-shadow`；你也可以添加你自己的请求头），使影子可以识别它们并抑制副作用。为了了解影子是否正确，而不仅仅是是否健康，捕获两个响应并比较它们，忽略已知会不同的字段。

参与者有：

- **镜像代理**：复制请求，以发出即忘的方式发送副本，从不等待影子。
- **主部署**：当前的版本，它的响应会发给用户。
- **影子**：候选版本，接收副本。
- **副作用防护**：影子中的代码，当一个请求是被镜像的时，它把写入和外发调用变成空操作，或者把它们路由到隔离的测试存储中。
- **比较器**（可选）：收集同一个请求的主部署响应和影子响应，并报告差异。Twitter 的 Diffy 添加了主部署的第二个实例，以了解哪些字段即使在完全相同的版本之间也充满噪声，并把它们过滤掉。

它与相邻的模式有何不同：

- **[暗发布](../暗发布/)**从应用内部运行新的代码，由应用选择调用什么。镜像发生在网络层，不需要修改调用方的应用，并把完整的请求复制到一个完整的、单独的部署。
- **[金丝雀发布](../金丝雀发布/)**把真实的用户发送到新版本，并返回它的响应。镜像从不返回影子的响应，所以它只能检测到你所度量的东西，但它不会用一个错误的回答伤害用户。
- **[蓝绿部署](../蓝绿部署/)**关注的是切换哪一个版本在线。镜像是在切换之前用真实的流量验证空闲环境的一种方式。

## 结构

```mermaid
flowchart LR
    Client[Client] --> Proxy{Mirroring proxy}
    Proxy -- request --> Primary[Primary v1]
    Primary -- response --> Proxy
    Proxy -- response --> Client
    Proxy -. copy, fire and forget .-> Shadow[Shadow v2]
    Shadow -. response discarded .-> Comparator[Comparator]
    Primary -. response copy .-> Comparator
    Shadow --> Guard[Side-effect guard]
```

客户端只看到主部署。代理在不等待的情况下把请求的一个副本发送给影子。影子在副作用防护生效的情况下处理它，所以它计算出的答案与它会给一个用户的答案相同，却不会写入任何真实的东西。比较器（如果存在的话）接收以一个请求标识符为键的两个响应，并报告差异。

## 示例

在大多数系统中，镜像本身是基础设施的配置。例如，一个 Istio VirtualService 把 100% 的 `rates` 流量路由到 `v1`，同时有一个指向 `v2` 的 `mirror`，以及一个值为 10 的 `mirrorPercentage`。应用这一侧仍然有两项工作：影子必须抑制副作用，而必须有某个东西来比较结果。第一个代码块展示了新的运费服务中的一个防护。

```typescript
import { AsyncLocalStorage } from "node:async_hooks";

interface RequestContext { requestId: string; shadow: boolean }
const context = new AsyncLocalStorage<RequestContext>();

export function isShadowRequest(headers: Record<string, string | undefined>): boolean {
  // Istio and Envoy append "-shadow" to the host; we also set an explicit header at the gateway.
  return headers["x-shadow-request"] === "true" || (headers.host ?? "").endsWith("-shadow");
}

export function withRequestContext<T>(headers: Record<string, string | undefined>, fn: () => Promise<T>): Promise<T> {
  const requestId = headers["x-request-id"] ?? crypto.randomUUID();
  return context.run({ requestId, shadow: isShadowRequest(headers) }, fn);
}

interface QuoteRepository { save(quote: RateQuote): Promise<void> }
interface RateQuote { requestId: string; carrier: string; service: string; amountCents: number; currency: string }

/** Wraps any repository so shadow requests never write to the real store. */
export class ShadowSafeQuoteRepository implements QuoteRepository {
  constructor(private readonly real: QuoteRepository, private readonly shadowSink: QuoteRepository) {}

  async save(quote: RateQuote): Promise<void> {
    const ctx = context.getStore();
    return ctx?.shadow ? this.shadowSink.save(quote) : this.real.save(quote);
  }
}
```

第二个代码块是一个轻量级的比较器。两个版本都把它们针对每一个请求 ID 的响应发布到一个比较主题上；比较器把它们配对，对充满噪声的字段进行规范化，并按字段统计不匹配的数量，使你可以首先修复最大的那些类别。

```typescript
interface CapturedResponse {
  requestId: string;
  role: "primary" | "shadow";
  status: number;
  body: unknown;
}

type Diff = { path: string; primary: unknown; shadow: unknown };

const NOISY_FIELDS = new Set(["quoteId", "generatedAt", "traceId"]);

export function diff(a: unknown, b: unknown, path = "$"): Diff[] {
  if (Object.is(a, b)) return [];
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) {
    return [{ path, primary: a, shadow: b }];
  }
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  const out: Diff[] = [];
  for (const key of keys) {
    if (NOISY_FIELDS.has(key)) continue;
    out.push(...diff((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key], `${path}.${key}`));
  }
  return out;
}

export class ShadowComparator {
  private readonly pending = new Map<string, CapturedResponse>();
  readonly mismatchesByPath = new Map<string, number>();
  compared = 0;
  matched = 0;

  constructor(private readonly onMismatch: (requestId: string, diffs: Diff[]) => void) {}

  accept(response: CapturedResponse): void {
    const other = this.pending.get(response.requestId);
    if (!other) {
      this.pending.set(response.requestId, response);
      return;
    }
    this.pending.delete(response.requestId);
    const primary = response.role === "primary" ? response : other;
    const shadow = response.role === "shadow" ? response : other;

    this.compared++;
    const diffs = primary.status === shadow.status
      ? diff(primary.body, shadow.body)
      : [{ path: "$status", primary: primary.status, shadow: shadow.status }];
    if (diffs.length === 0) {
      this.matched++;
      return;
    }
    for (const d of diffs) this.mismatchesByPath.set(d.path, (this.mismatchesByPath.get(d.path) ?? 0) + 1);
    this.onMismatch(primary.requestId, diffs);
  }

  matchRate(): number {
    return this.compared === 0 ? 1 : this.matched / this.compared;
  }
}

// Usage: consume captured responses from a queue and report daily.
const comparator = new ShadowComparator((id, diffs) =>
  console.warn(`rate mismatch ${id}`, diffs.slice(0, 5)),
);
declare function subscribe(topic: string, handler: (msg: CapturedResponse) => void): void;
subscribe("rates.responses", (msg) => comparator.accept(msg));
```

一个生产级的比较器还会让未配对的条目过期（影子可能会超时），通过采样来限制内存，并存储不匹配的情况以供之后审查。字段级别的计数正是驱动这项工作的东西：“`$.amountCents` 在 2.1% 的请求上不同，大部分是针对一家承运商的”就是一个具体的、需要追查的缺陷。

## 何时使用

- 你正在替换或重写一个服务，而旧服务在真实流量上的行为是你所拥有的最好的规范。
- 你需要在切换之前，在完整的生产负载之下验证一个新版本的性能和资源使用情况。
- 服务主要是读取，或者它的写入可以被可靠地重定向或抑制。
- 你有一个能够复制请求的代理层（服务网格、网关、负载均衡器），所以调用方不需要修改代码。
- 生产前的测试一直在通过，而生产环境却一直让你感到意外。

## 何时不使用

- 当请求会触发影子无法抑制的副作用时：支付、电子邮件、对按请求计费或者不是[幂等](https://en.wikipedia.org/wiki/Idempotence)的第三方的调用。
- 当影子与主部署共享一个数据库并且会向它写入时。重复的写入会损坏数据；给影子它自己的存储，或者一个试运行模式。
- 当你需要了解用户如何反应时。他们从来看不到影子；使用 [A/B 测试](../a-b-测试/)。
- 当容量很紧张时。镜像 100% 的流量会让服务层以及影子所调用的任何东西上的负载大致翻倍。
- 当新的行为只在一个现有服务的单一代码路径之内才重要时。一次[暗发布](../暗发布/)或者一个进程内的实验更简单。
- 当监管规定禁止把个人数据复制到影子的环境中时。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 真实的生产流量，对用户的影响为零 | 副作用必须被抑制或隔离，这需要实实在在的工作 |
| 不需要修改调用方；在代理中进行配置 | 影子以及它所调用的任何东西都会带来额外的基础设施成本 |
| 通过比较验证正确性，而不仅仅是健康状况 | 响应的比较充满噪声，需要进行规范化 |
| 在真实的负载之下度量延迟和资源使用情况 | 无法揭示面向用户的行为中或被抑制的写入中的问题 |
| 可以在你进行迭代的同时安全地运行好几天或好几个星期 | 有状态的流程（会话序列）可能无法有意义地重放 |

核心矛盾在于保真度与隔离之间。影子的行为越像一个真实的部署（写入、调用下游服务），它测试的东西就越多，而它泄漏到现实世界中的风险也就越大。大多数团队的解决方式是自由地镜像读取，用一个显式的影子标志来防护写入，并接受写入路径需要一种不同的技术（例如金丝雀）才能被完全验证。

## 实现要点

- **下游的调用会成倍增加。** 一个被镜像到服务 A 的请求可能会调用 B、C 和 D。决定那些调用是流向真实的依赖（连同它们的负载和副作用），还是流向桩，并传播影子标记，使每一跳都知道。
- **在达到 100% 之前先进行采样。** 从百分之几开始，并相应地确定影子的规模。
- **用有界的资源进行镜像。** 当影子很慢时，代理必须丢弃镜像副本，而不是把它们排进队列；正是出于这个原因，Istio 和 Envoy 以发出即忘的方式发送镜像。
- **把被镜像的流量排除在重要的指标之外。** 计费、分析和速率限制应当忽略影子请求，否则你的仪表盘会重复计数。
- **像保护生产环境那样保护影子。** 它处理的是生产数据，所以同样的访问控制、日志规则和保留规则都适用。
- **录制与重放是一种变体。** 诸如 GoReplay 之类的工具会捕获流量，以便之后针对一个测试环境重放，以即时性换取完全的隔离。

## 已知应用

- Istio 的 VirtualService 支持用 `mirror` 和 `mirrorPercentage` 把流量影子化到另一个子集。
- Envoy 的路由配置支持带有运行时控制的采样的 `request_mirror_policies`。
- NGINX 提供了一个发送镜像子请求的 `ngx_http_mirror_module`。
- Twitter 的 Diffy（现在作为 OpenDiffy 进行维护）把一个候选版本的响应与当前版本的一个主实例和一个次实例进行比较，以过滤掉噪声。
- AWS VPC Traffic Mirroring 从弹性网络接口复制网络数据包，这是网络层的类似物。

## 相关模式

- [暗发布](../暗发布/)：在进程内调用新的代码并隐藏结果；镜像是它在基础设施层面的对应物。
- [金丝雀发布](../金丝雀发布/)：通常的下一步，这时真实的用户会看到新版本的响应。
- [蓝绿部署](../蓝绿部署/)：镜像可以在切换之前验证空闲环境。
- [服务网格](../服务网格/)：配置镜像最常见的地方。
- [边车模式](../边车模式/)：复制流量的代理常常作为一个边车运行在每一个实例旁边。
- [网关路由](../网关路由/)：一个 API 网关可以在边缘执行镜像。
- [幂等键](../幂等键/)：在无法避免重复写入的地方，帮助让它们变得无害。
- [功能开关](../功能开关/)：可以切换影子一侧的行为，例如哪些写入会被抑制。

## 参考文献与延伸阅读

- Istio 文档，“Mirroring”。<https://istio.io/latest/docs/tasks/traffic-management/mirroring/>
- Envoy 文档，“Route components (proto)”，`RouteAction.RequestMirrorPolicy`。<https://www.envoyproxy.io/docs/envoy/latest/api-v3/config/route/v3/route_components.proto>
- NGINX 文档，“Module ngx_http_mirror_module”。<https://nginx.org/en/docs/http/ngx_http_mirror_module.html>
- OpenDiffy，Diffy 源代码仓库。<https://github.com/opendiffy/diffy>
- GoReplay 源代码仓库。<https://github.com/buger/goreplay>
- Alec Warner 和 Štěpán Davidovič，“Canarying Releases”，载于 *The Site Reliability Workbook*，O'Reilly，2018 年。对于比较两个版本的评估方面很有用。<https://sre.google/workbook/canarying-releases/>
- Martin Fowler，“DarkLaunching”，martinfowler.com，2020 年。<https://martinfowler.com/bliki/DarkLaunching.html>
- Wikipedia，“Port mirroring”。<https://en.wikipedia.org/wiki/Port_mirroring>
