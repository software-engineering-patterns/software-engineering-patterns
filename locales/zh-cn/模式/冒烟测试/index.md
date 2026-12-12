---
title: 冒烟测试
slug: 冒烟测试
category: testing
kind: pattern
summary: 在一次构建或部署之后立即运行一小组快速的检查，回答一个问题：“这从根本上能工作吗？”，然后才让任何人在它上面花费更多的时间。
aliases:
  - 构建验证测试
  - 部署验证测试
  - 信心测试
  - Build Verification Test
  - Deployment Verification Test
  - Confidence Test
tags:
  - deployment
  - continuous-delivery
  - release-engineering
  - verification
related:
  - 部署流水线
  - 持续交付
  - 合成监控
  - 健康端点监控
  - 金丝雀发布
  - 蓝绿部署
  - 测试金字塔
  - 持续集成
---
# 冒烟测试

## 概要

冒烟测试是一个简短、浅显的测试套件，它演练一个刚刚构建或刚刚部署的系统的最重要路径，并在它们失败时让一切停下来。它不试图寻找微妙的缺陷。它试图在一两分钟之内找到灾难性的缺陷（应用无法启动、数据库密码错误、登录页面返回 `500`）。通过一次冒烟测试，构建才赢得了接受更深入测试或真实流量的权利。

## 别名

构建验证测试（build verification test，BVT）、部署验证测试（deployment verification test）、信心测试（confidence test），以及部署后检查（post-deployment check）。“健全性测试”（sanity test）常常被交替使用，尽管许多测试人员把它保留用于对某一个最近被修改的区域进行的狭窄检查。

## 意图

尽可能早、尽可能廉价地检测出严重的、阻碍性的失败，使损坏的构建永远不会进入耗时更长的测试阶段，而损坏的部署永远不会接收（或继续接收）用户流量。

## 问题

你的团队通过一条[持续交付](https://en.wikipedia.org/wiki/Continuous_delivery)流水线把订单服务部署到生产环境，这条流水线先运行单元测试，然后在预发布环境中运行一个 40 分钟的端到端测试套件，最后对生产环境进行一次滚动部署。周二，一次配置变更重命名了一个环境变量。每一个测试都通过了，因为测试环境通过一种不同的机制来设置这个变量。部署完成了，进程启动了，而就绪探针（它只检查 HTTP 服务器是否在监听）报告健康。然后这个服务对每一个订单请求都回答 `500`，因为它无法连接到支付数据库。客户在你的监控之前就注意到了。

一周之前，发生了一次不同的失败：一次依赖升级以一种只有在构建被打包之后才会显现的方式破坏了应用的启动。40 分钟的预发布测试套件照样运行了，而它的 600 个测试每一个都因为同样的连接错误而失败。四十分钟的计算和一面令人困惑的红墙，告诉了你一个十秒钟的检查本可以告诉你的事情。

两个问题有着同样的形态。系统在一个基本的方面坏掉了，没有任何东西在真实的环境中检查这些基本方面，而昂贵的机器在一个永远不可能工作的构建上运行着。

## 背景与制约因素

- **速度比深度更重要。** 检查在每一次构建或每一次部署时运行，常常是在用户等待或一次推出被暂停的时候。每一分钟都很重要。
- **特定于环境的失败很常见。** 配置、机密、网络策略、证书、迁移和功能开关因环境而异，而单元测试看不到它们。
- **你添加的每一项检查都会让关卡变慢。** 一个发展成回归测试套件的冒烟测试套件，就失去了它存在的理由。
- **生产环境中的检查必须是安全的。** 针对生产环境的冒烟测试不能下真实的订单、对真实的信用卡扣款，或者污染分析数据。
- **误报会侵蚀信任。** 一个阻塞部署的不稳定冒烟测试会被禁用或忽略。
- **测试必须代表用户说话。** “进程正在运行”与“一位客户可以结账”并不是一回事。

## 解决方案

选择少数几项检查，它们合在一起能证明系统基本上是活着的，并且连接正确。在两个时间点上把它们作为一个自动化的、阻塞性的步骤来运行：在一个构建被打包之后立即运行（在耗时更长的测试阶段之前），以及在对每一个环境的每一次部署之后立即运行（在流量转移之前或转移的同时）。如果任何一项检查失败了，就停下来：让流水线失败、停止推出，或者回滚。

好的冒烟检查有一些共同的特点：

- **宽泛而浅显。** 每一个主要组件都触及一次：Web 层作出回答、API 进行认证、数据库可以用部署的凭据访问、队列接受一条消息、一个关键的第三方集成作出响应。
- **通过真实的入口点端到端地进行。** 以一位用户或客户端调用系统的方式来调用它，通过公共 URL 和负载均衡器，而不是去戳内部的函数。
- **以读为主，副作用安全。** 优先使用读取。在一次写入必不可少的地方，使用一个专用的测试租户或一个试运行标志，并进行清理。
- **快速，带有严格的超时。** 整个测试套件应当在几秒钟到几分钟之内完成。
- **清晰的输出。** 一次失败会指明检查、URL 以及出了什么问题，使值班工程师无需深挖。

参与者有：

- **冒烟测试套件**：检查，与应用程序一起进行版本管理。
- **运行器**：流水线中的一个小程序，它针对一个目标环境执行测试套件，并返回一个表示通过或失败的退出码。
- **关卡**：在失败时阻止晋级或触发回滚的流水线步骤或部署控制器。
- **目标环境**：新构建的产物或新部署的实例。

## 结构

```mermaid
flowchart LR
    B[Build and package] --> S1{Build smoke test}
    S1 -->|fail| X1[Stop pipeline]
    S1 -->|pass| T[Full test stages]
    T --> D[Deploy to environment]
    D --> S2{Deployment smoke test}
    S2 -->|fail| X2[Halt rollout or roll back]
    S2 -->|pass| L[Shift traffic, continue]
```

第一道关卡捕获那些无法启动或连接错误的构建，以免缓慢的测试阶段在它们身上浪费时间。第二道关卡捕获特定于环境的失败：缺失的机密、失败的迁移、损坏的网络路由。在一次[蓝绿部署](../蓝绿部署/)中，第二道关卡在路由器切换之前针对空闲的环境运行。在一次[金丝雀发布](../金丝雀发布/)中，它在任何真实用户到达金丝雀之前针对金丝雀运行，然后由金丝雀分析接手。

## 示例

这个运行器针对一个基础 URL 执行一个检查列表，每项检查都有自己的超时，它并发地运行这些检查，并在任何一项失败时以非零状态退出。它被设计为在部署之后立即从一个流水线步骤中调用。

```typescript
interface SmokeCheck {
  name: string;
  run: (ctx: SmokeContext) => Promise<void>; // throw to fail
  timeoutMs?: number;
}

interface SmokeContext {
  baseUrl: string;
  token: string;
  request: (path: string, init?: RequestInit) => Promise<Response>;
}

interface CheckResult { name: string; ok: boolean; ms: number; error?: string }

class SmokeFailure extends Error {}

function expectStatus(response: Response, expected: number, what: string): void {
  if (response.status !== expected) {
    throw new SmokeFailure(`${what}: expected ${expected}, got ${response.status}`);
  }
}

async function runCheck(check: SmokeCheck, ctx: SmokeContext): Promise<CheckResult> {
  const started = performance.now();
  const timeoutMs = check.timeoutMs ?? 5_000;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      check.run(ctx),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new SmokeFailure(`timed out after ${timeoutMs} ms`)), timeoutMs);
      }),
    ]);
    return { name: check.name, ok: true, ms: Math.round(performance.now() - started) };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { name: check.name, ok: false, ms: Math.round(performance.now() - started), error: message };
  } finally {
    clearTimeout(timer);
  }
}

export async function runSmokeSuite(baseUrl: string, token: string, checks: SmokeCheck[]): Promise<boolean> {
  const ctx: SmokeContext = {
    baseUrl,
    token,
    request: (path, init) =>
      fetch(new URL(path, baseUrl), {
        ...init,
        headers: { authorization: `Bearer ${token}`, "x-smoke-test": "true", ...init?.headers },
        signal: AbortSignal.timeout(4_000),
      }),
  };
  const results = await Promise.all(checks.map((check) => runCheck(check, ctx)));
  for (const r of results) {
    console.log(`${r.ok ? "PASS" : "FAIL"}  ${r.name.padEnd(36)} ${String(r.ms).padStart(5)} ms${r.error ? `  ${r.error}` : ""}`);
  }
  return results.every((r) => r.ok);
}
```

检查本身是特定于订单服务的。每一项都通过公共入口点触及系统的一个关键部分。订单检查使用一个专用的冒烟测试租户和一个试运行标志，所以它在不创建一个真实订单的情况下验证了整个写入路径。

```typescript
const orderServiceChecks: SmokeCheck[] = [
  {
    name: "storefront home page renders",
    run: async ({ request }) => {
      const response = await request("/");
      expectStatus(response, 200, "GET /");
      if (!(await response.text()).includes('data-app="storefront"')) {
        throw new SmokeFailure("home page did not contain the storefront root element");
      }
    },
  },
  {
    name: "deployed version matches expected",
    run: async ({ request }) => {
      const response = await request("/meta/version");
      expectStatus(response, 200, "GET /meta/version");
      const { commit } = (await response.json()) as { commit: string };
      const expected = process.env.EXPECTED_COMMIT;
      if (expected && commit !== expected) throw new SmokeFailure(`serving ${commit}, expected ${expected}`);
    },
  },
  {
    name: "catalog reads from the database",
    run: async ({ request }) => {
      const response = await request("/api/products?limit=1");
      expectStatus(response, 200, "GET /api/products");
      const body = (await response.json()) as { items: unknown[] };
      if (body.items.length === 0) throw new SmokeFailure("catalog returned no products");
    },
  },
  {
    name: "order placement path validates (dry run)",
    timeoutMs: 8_000,
    run: async ({ request }) => {
      const response = await request("/api/orders?dryRun=true", {
        method: "POST",
        headers: { "content-type": "application/json", "x-tenant": "smoke-test" },
        body: JSON.stringify({ items: [{ sku: "SMOKE-001", quantity: 1 }], paymentMethod: "test-card" }),
      });
      expectStatus(response, 200, "POST /api/orders?dryRun=true");
    },
  },
];

const baseUrl = process.env.SMOKE_BASE_URL ?? "https://orders.staging.example.com";
const token = process.env.SMOKE_TOKEN ?? "";
const passed = await runSmokeSuite(baseUrl, token, orderServiceChecks);
process.exitCode = passed ? 0 : 1;
```

有两个细节很重要。版本检查证明负载均衡器正在把请求路由到新的构建，而不是一个过时的实例，这是一次“成功的”部署实际上是一个谎言的一种出人意料地常见的方式。而 `x-smoke-test` 请求头让服务能够把这些请求排除在业务分析和速率限制之外。

## 何时使用

- 在每一次构建之后、缓慢的集成或端到端阶段之前，以避免在甚至无法启动的构建上浪费时间。
- 在对每一个环境（包括生产环境）的每一次部署之后，作为晋级或流量转移的一道自动化关卡。
- 在一次蓝绿部署中切换流量之前，或者在把一只金丝雀暴露给用户之前。
- 在不涉及代码变更、却可能破坏基本功能的基础设施变更（证书轮换、网络策略、数据库故障转移）之后。
- 在把一个构建交给一个手工测试团队时，以免他们在一个一到手就已经坏掉的构建上浪费一天。

## 何时不使用

- 作为一个真正的回归测试套件的替代品。一次通过的冒烟测试告诉你的是系统活着，而不是它是正确的。
- 作为你的生产监控。冒烟测试在每一次部署时运行一次；来自外部的持续检查属于[合成监控](../合成监控/)。
- 作为一个存活探针或就绪探针。编排器每隔几秒钟就会调用它们；它们必须很廉价，并且不能像一个冒烟测试应当做的那样依赖于下游服务。参见[健康端点监控](../健康端点监控/)。
- 当演练一条关键路径的唯一方式是一次带有真实世界副作用（发货、支付、电子邮件）的写入、而你没有测试租户或试运行模式时。先构建那种能力，而不是运行不安全的冒烟测试。
- 当测试套件已经增长到超过几分钟时。到那时它就是一个伪装起来的回归测试套件：把它拆分开来。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 在几秒钟之内捕获灾难性的、特定于环境的失败 | 在设计上就是浅显的，所以它会遗漏大多数真正的缺陷 |
| 节省了在已经坏掉的构建上运行长时间测试阶段的代价 | 需要测试租户、试运行标志，或者生产环境中的安全端点 |
| 为推出和回滚给出一个清晰的、自动化的通过或不通过 | 不稳定的检查会阻塞部署，并迅速侵蚀信任 |
| 验证真实的配置、机密和网络路由 | 总是有压力要“再加一项”检查，直到它变慢 |
| 编写起来很廉价，也很容易理解 | 如果团队把它误认为是完整的覆盖，可能会产生虚假的信心 |

核心矛盾在于广度与速度之间。你添加的每一项检查都会让关卡提供更多的信息，也会让它变得更慢，而冒烟测试只有在快到足以在每一次部署时运行、而又不会引起任何人反感时，才能赢得它的位置。让测试套件只针对那些会让发布变得毫无意义的失败（无法启动、无法访问数据、无法认证、无法执行核心动作），并把其他一切推给[回归测试](https://en.wikipedia.org/wiki/Regression_testing)套件或监控。

## 实现要点

- **与应用程序一起对测试套件进行版本管理。** 新的关键功能在同一次变更中带来它们自己的冒烟检查。
- **针对公共入口点运行。** 经过 DNS、TLS、负载均衡器和网关正是要点所在；那是特定于环境的损坏所在之处。
- **检查版本。** 暴露提交或构建编号并对它进行断言，使你知道作出回答的是新的代码。
- **使用专用的身份。** 一个冒烟测试用户和租户，其权限仅限于检查所需要的范围，能让生产数据保持干净，并在令牌泄漏时限制损害。
- **最多重试一次。** 一次重试能吸收一次冷启动的波动。更多的重试会隐藏真正的问题，并让关卡变慢。
- **把失败与行动连接起来。** 一次失败的部署后冒烟测试应当自动停止或撤销推出，而不仅仅是发布一条消息。
- **与健全性测试区分开来。** 在通常的用法中，一个冒烟测试是对整个系统宽泛而浅显的检查，而一个健全性测试是狭窄的，在一次具体的修复之后检查一个区域。两者都很快；它们回答的是不同的问题。
- **复用检查。** 同样的脚本化旅程常常能成为很好的[合成监控](../合成监控/)探针。共享代码，但按计划运行监控，并使用它自己的告警，而不是搭部署的便车。
- **注意金字塔。** 在[测试金字塔](../测试金字塔/)中，冒烟测试是顶部的薄薄一片：数量很少、端到端，并且有意不作为你试图获得覆盖的地方。

## 已知应用

- Steve McConnell 在 20 世纪 90 年代描述了微软和其他地方的“每日构建和冒烟测试”实践，在那里每一天的构建都必须通过一次冒烟测试，才会被认为是可用的。
- Jez Humble 和 David Farley 的部署流水线把在部署之后针对每一个环境运行的冒烟测试作为一个标准步骤。
- Kubernetes Helm 支持 chart 测试（`helm test`），它通常被用来针对一个发布运行安装后的冒烟检查。
- Spinnaker 和 Argo Rollouts 让一次部署可以运行验证任务或分析步骤，并在它们失败时自动回滚。
- Azure Pipelines 和 GitHub Actions 的部署工作流通常包括一个部署后验证任务，它为后续的环境把关。

## 相关模式

- [部署流水线](../部署流水线/)：冒烟测试是它的各个阶段之间廉价的关卡。
- [持续交付](../持续交付/)：依赖于自动化的部署后检查，让频繁的发布变得安全。
- [持续集成](../持续集成/)：一个构建冒烟测试让主线构建保持可信。
- [合成监控](../合成监控/)：针对生产环境持续地运行类似的脚本化检查；冒烟测试在每一次部署时运行一次。
- [健康端点监控](../健康端点监控/)：一个平台不断轮询的端点；一个冒烟测试则演练一次真实的用户路径。
- [金丝雀发布](../金丝雀发布/)：冒烟测试是一只金丝雀的第一道关卡，在统计性的金丝雀分析之前。
- [蓝绿部署](../蓝绿部署/)：在把流量切换到空闲环境之前，先对它进行冒烟测试。
- [测试金字塔](../测试金字塔/)：冒烟测试是顶层中一个小的、有意为之的部分。

## 参考文献与延伸阅读

- Wikipedia，“Smoke testing (software)”。<https://en.wikipedia.org/wiki/Smoke_testing_(software)>
- Steve McConnell，“Daily Build and Smoke Test”，*IEEE Software*，第 13 卷，第 4 期，1996 年。
- Steve McConnell，*Rapid Development: Taming Wild Software Schedules*，Microsoft Press，1996 年。把每日构建和冒烟测试作为一项最佳实践收录其中。
- Steve McConnell，*Code Complete*，第 2 版，Microsoft Press，2004 年。
- Jez Humble 和 David Farley，*Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*，Addison-Wesley，2010 年。
- Martin Fowler，“Continuous Integration”，martinfowler.com。<https://martinfowler.com/articles/continuousIntegration.html>
- Ham Vocke，“The Practical Test Pyramid”，martinfowler.com，2018 年。<https://martinfowler.com/articles/practical-test-pyramid.html>
- Microsoft，“Health Endpoint Monitoring pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/health-endpoint-monitoring>
- Danilo Sato，“CanaryRelease”，martinfowler.com，2014 年。<https://martinfowler.com/bliki/CanaryRelease.html>
