---
title: 功能开关
slug: 功能开关
category: devops
kind: pattern
summary: 把一条代码路径包装在一个运行时开关中，使你可以部署代码而不发布它，并在不进行新部署的情况下为部分或全部用户打开或关闭某种行为。
aliases:
  - 功能标志
  - 功能开关
  - 特性开关
  - 条件功能
  - Feature Flag
  - Feature Switch
  - Feature Flipper
  - Conditional Feature
tags:
  - devops
  - release-engineering
  - configuration
  - experimentation
related:
  - 基于主干的开发
  - 持续交付
  - 金丝雀发布
  - 暗发布
  - a-b-测试
  - 抽象分支
  - 外部化配置
  - 策略模式
---
# 功能开关

## 概要

功能开关是你的代码中的一个条件判断，它的值是在运行时从配置或一个开关服务中决定的，而不是在构建时决定的。它让你可以合并和部署尚未为用户准备好的代码，逐步地或者面向选定的群体发布一个功能，进行实验，并在几秒钟之内关闭一个行为异常的功能。开关功能强大，添加起来又很廉价，这也正是它们需要主动管理的原因：每一个开关都是你最终必须移除的暂时复杂性。

## 别名

功能标志（Feature Flag）、功能开关（Feature Switch）、特性开关（Feature Flipper）、条件功能（Conditional Feature）。“功能标志”现在是工具和文档中最常见的术语。不要把它与[标记参数](../标记参数/)代码坏味道相混淆，后者是一个让一个函数做两件不同事情的布尔参数。

## 意图

把部署代码与发布功能解耦，使代码可以持续地到达生产环境，而谁在什么时候看到什么的决定则是单独作出的，并且可以被立即撤销。

## 问题

一家网上杂货店正在重建它的结账流程，以支持拆分支付（一部分用礼品卡，一部分用信用卡）。这项工作需要六个星期。团队实践着[基于主干的开发](../基于主干的开发/)，并且每天部署好几次，所以这个构建了一半的结账流程必须存在于今天为每一位顾客提供服务的同一个代码库中。

把它在一个分支上保留六个星期，会重新造成团队已经摆脱了的合并痛苦。不加保护地合并它，则会向顾客展示一个坏掉的支付页面。而上线计划也有它自己的要求：产品经理希望员工先试用它，然后是 5% 的顾客，然后是每一个人，并且能够在支付失败增加时立即撤退。市场团队希望在一个特定的星期二公开上线，不管最后一个提交何时进入。而运维团队希望有一种方式，能在礼品卡提供商遇到困难时，在高峰时段关闭昂贵的礼品卡余额查询。

这些需求都与代码本身无关。它们全都是关于在运行时控制哪一条代码路径为谁运行。

## 背景与制约因素

- **集成需要小的、频繁的合并**；功能则需要好几个星期。
- **发布的时机是一个业务决定**，常常与代码何时完成没有关系。
- **风险更容易分阶段地进行管理。** 先把一个变化暴露给 1% 的用户，能限制一个缺陷造成的损害。
- **通过重新部署进行回滚很慢**；切换一个值则很快。
- **每一个条件判断都会增加要测试的路径。** 两个开关会产生四种组合，十个则会产生 1,024 种。
- **旧的开关是危险的。** 一个被遗忘的标志可能会被意外地切换，或者被以一种新的含义重新使用。
- **不同的开关有不同的生命周期和所有者。** 一个发布开关存活几个星期；一个权限开关可能会存活好几年。

## 解决方案

在代码中放置一个决策点（开关点），它询问一个开关路由器，对于当前的上下文，一个功能是否是打开的，并从可以在不进行部署的情况下改变的配置中提供答案。

Pete Hodgson 在 martinfowler.com 上的文章按照开关存活多久以及它们的决策有多动态对开关进行了分类。这些类别很重要，因为它们需要不同的处理方式：

- **发布开关**隐藏未完成的或未经测试的代码。它们是短期的（几天到几个星期），并且通常在每一个环境中是静态的。一旦功能完全发布了，就移除它们。
- **实验开关**把用户分配到不同的群组中，以进行 [A/B 测试](../a-b-测试/)。它们是按请求决定的，对于每一个用户必须是一致的，并且会存活到实验收集到显著的数据所需要的时间。
- **运维开关**控制运维方面的东西，例如在负载之下禁用一个昂贵的功能。有些是短期的；长期存在的那些则充当紧急停止开关。
- **权限开关**把功能暴露给特定的用户，例如测试版测试人员、员工或高级客户。它们可能会存活好几年，并且常常本身就是一个产品功能。

参与者有：

- **开关点**：代码中根据开关的状态进行分支的地方。让它们保持很少，并且位于边缘。
- **开关路由器**：针对一个给定的上下文（用户、租户、地区、请求）对一个开关进行求值，并返回它的状态或变体。
- **开关配置**：规则，存储在一个文件、一个数据库或一个开关管理服务中，可以在运行时修改。
- **开关上下文**：路由器所使用的事实，例如用户 ID、账户类型或国家。
- **开关注册表**：所有开关的列表，连同它们的类型、所有者、创建日期和到期日期，使它们可以被管理和退役。

## 结构

```mermaid
flowchart LR
    Request[Request with user context] --> Point[Toggle point in checkout code]
    Point --> Router[Toggle router]
    Config[(Toggle configuration)] --> Router
    Admin[Product or ops team] -->|change rules at run time| Config
    Router -->|on| NewPath[Split payment checkout]
    Router -->|off| OldPath[Existing checkout]
```

结账代码向路由器提出一个问题（“拆分支付对这个用户打开了吗？”），而不是自己去读取配置。路由器应用当前的规则：显式的允许列表、按百分比推出、环境默认值。人们在不触碰代码的情况下修改那些规则。两条代码路径都被部署了；开关只是在它们之间进行选择，这就是为什么同一个机制可以服务于发布、实验、运维和权限这些目的。

## 示例

这个 TypeScript 开关路由器支持显式的允许列表、带有稳定分桶的按百分比推出（同一个用户总是得到同一个答案），以及一个记录每一个开关的类型、所有者和到期日期的注册表。开关名称是一个联合类型，所以一个拼写错误会是一个编译错误，而移除一个开关会让编译器指出每一个开关点。

```typescript
// src/toggles/router.ts
import { createHash } from "node:crypto";

export type ToggleName =
  | "checkout.split-payments"
  | "checkout.gift-card-balance-lookup"
  | "search.ranking-v2";

export type ToggleKind = "release" | "experiment" | "ops" | "permission";

export interface ToggleDefinition {
  kind: ToggleKind;
  owner: string;
  expires?: string; // ISO date; required for release and experiment toggles
  defaultEnabled: boolean;
}

export interface ToggleRule {
  enabled?: boolean;          // overrides everything below when set
  allowUserIds?: string[];
  allowSegments?: string[];   // for example "employees", "beta"
  rolloutPercent?: number;    // 0..100, by stable user bucket
}

export interface ToggleContext {
  userId: string;
  segments: string[];
}

export const registry: Record<ToggleName, ToggleDefinition> = {
  "checkout.split-payments": { kind: "release", owner: "checkout-team", expires: "2027-02-28", defaultEnabled: false },
  "checkout.gift-card-balance-lookup": { kind: "ops", owner: "payments-sre", defaultEnabled: true },
  "search.ranking-v2": { kind: "experiment", owner: "search-team", expires: "2027-01-15", defaultEnabled: false },
};

// Hash toggle name and user together so different toggles get independent buckets.
export function bucket(toggle: ToggleName, userId: string): number {
  const digest = createHash("sha256").update(`${toggle}:${userId}`).digest();
  return digest.readUInt32BE(0) % 100;
}

export class ToggleRouter {
  constructor(private rules: Partial<Record<ToggleName, ToggleRule>>) {}

  updateRules(rules: Partial<Record<ToggleName, ToggleRule>>): void {
    this.rules = rules; // called by a poller or a push subscription; no redeploy needed
  }

  isEnabled(name: ToggleName, ctx: ToggleContext): boolean {
    const rule = this.rules[name];
    if (!rule) return registry[name].defaultEnabled;
    if (rule.enabled !== undefined) return rule.enabled;
    if (rule.allowUserIds?.includes(ctx.userId)) return true;
    if (rule.allowSegments?.some((s) => ctx.segments.includes(s))) return true;
    if (rule.rolloutPercent !== undefined) return bucket(name, ctx.userId) < rule.rolloutPercent;
    return registry[name].defaultEnabled;
  }
}

export function expiredToggles(today = new Date()): ToggleName[] {
  return (Object.keys(registry) as ToggleName[]).filter((name) => {
    const expires = registry[name].expires;
    return expires !== undefined && new Date(expires) < today;
  });
}
```

结账流程恰好只在一个地方使用这个开关：在它选择构建哪一种支付流程的地方。下游的一切都接收一个[策略模式](../策略模式/)对象，并且从不查看开关，这防止了条件判断在代码库中扩散。

```typescript
// src/checkout/payment-flow.ts
import { ToggleRouter, type ToggleContext } from "../toggles/router.js";

export interface Cart { id: string; totalCents: number }
export interface PaymentInstruction { method: "card" | "gift-card"; amountCents: number }

export interface PaymentFlow {
  plan(cart: Cart, giftCardBalanceCents: number): PaymentInstruction[];
}

const singleCardFlow: PaymentFlow = {
  plan: (cart) => [{ method: "card", amountCents: cart.totalCents }],
};

const splitPaymentFlow: PaymentFlow = {
  plan(cart, giftCardBalanceCents) {
    const fromGiftCard = Math.min(giftCardBalanceCents, cart.totalCents);
    const remainder = cart.totalCents - fromGiftCard;
    const steps: PaymentInstruction[] = [];
    if (fromGiftCard > 0) steps.push({ method: "gift-card", amountCents: fromGiftCard });
    if (remainder > 0) steps.push({ method: "card", amountCents: remainder });
    return steps;
  },
};

export async function preparePayment(
  cart: Cart,
  ctx: ToggleContext,
  toggles: ToggleRouter,
  lookupGiftCardBalance: (userId: string) => Promise<number>,
): Promise<PaymentInstruction[]> {
  // Toggle point 1 (release toggle): which flow?
  const flow = toggles.isEnabled("checkout.split-payments", ctx) ? splitPaymentFlow : singleCardFlow;

  // Toggle point 2 (ops toggle): skip the costly lookup when operations has switched it off.
  const balance = toggles.isEnabled("checkout.gift-card-balance-lookup", ctx)
    ? await lookupGiftCardBalance(ctx.userId)
    : 0;

  return flow.plan(cart, balance);
}

// Rollout: employees first, then 5% of customers, adjusted at run time.
const toggles = new ToggleRouter({
  "checkout.split-payments": { allowSegments: ["employees"], rolloutPercent: 5 },
});

const instructions = await preparePayment(
  { id: "cart-8812", totalCents: 12_450 },
  { userId: "user-3391", segments: ["employees"] },
  toggles,
  async () => 5_000,
);
console.log(instructions); // gift card for 5000, card for 7450
```

一个 CI 作业可以调用 `expiredToggles()`，并在一个发布开关超过它的到期日期时让构建失败，或者开立一个工单。这把清理工作从良好的意愿变成了一项可见的义务。

## 何时使用

- 你在实践基于主干的开发或持续集成，并且需要安全地合并未完成的功能。
- 你希望先把一个功能发布给一部分用户（员工、测试版测试人员、一个小的百分比），然后逐步扩大范围。
- 上线日期由业务确定，并且不应当要求在一个特定的时间进行部署。
- 你需要一个针对有风险的或昂贵的功能的快速紧急停止开关，比一次回滚部署更快。
- 你进行在真实用户身上比较一个功能的不同变体的实验。
- 有些功能只对某些套餐、客户或地区可用（权限开关）。

## 何时不使用

- 作为一个真正的配置系统或权益模型的替代品。如果一个“开关”会永远存在并驱动计费，就把它建模为具有适当所有权的产品配置，参见[外部化配置](../外部化配置/)。
- 对于分布在许多文件中的大规模结构性重写。优先使用[抽象分支](../抽象分支/)，并在抽象的那一个切换点上使用一个开关，而不是几十个分散的检查。
- 当你无法承诺移除发布开关时。一个有着数百个陈旧开关的代码库，比一个有着长期分支的代码库更难理解和测试。
- 对于无法共存的变化，例如一个不兼容的数据库模式变化。开关切换的是代码，而不是数据；对于数据那一面，使用[扩展与收缩](../扩展与收缩/)。
- 对于可以直接交付的、微小的、低风险的变化。并不是每一个缺陷修复都需要一个标志。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 把部署与发布解耦；代码持续地交付 | 每一个开关都会增加代码路径，而组合会迅速增长 |
| 无需重新部署就能逐步推出和立即回滚 | 陈旧的开关会作为技术债务不断积累 |
| 让未完成的工作每天进行合并，避免了长期分支 | 生产环境中的行为依赖于运行时的状态，这让调试变得复杂 |
| 使实验、测试版和按客户提供的功能成为可能 | 开关服务变成了一个必须快速并且可用的依赖 |
| 给运维团队一个针对昂贵的或有风险的功能的紧急停止开关 | 重复使用或错误配置一个开关可能会造成严重的事故 |

核心矛盾在于灵活性与复杂性之间。每一个开关都让你获得了对发布时机和风险的控制，同时让你付出了一条额外的代码路径，需要测试、理解并最终删除。[技术债务](https://en.wikipedia.org/wiki/Technical_debt)在原则上很容易看到，在实践中却很容易被遗忘。把发布开关当作有持有成本的库存：给每一个开关一个所有者和一个到期日期，让同时在用的数量保持很少，并在功能完全打开之后立即删除它们。警示性的故事是 Knight Capital 在 2012 年约 4.4 亿美元的交易亏损，其中一个被重新利用的标志在一台没有收到新部署的服务器上激活了旧的、休眠的代码。

## 实现要点

- **让开关点保持在边缘。** 在靠近入口点的地方决定一次，然后把一个策略或配置对象向内传递。分散的 `if (flags.x)` 检查很难移除。
- **让开关具有类型。** 一个由已知名称组成的联合类型，如上面所示，能捕获拼写错误，并有助于移除。
- **确定性地进行分桶。** 把用户 ID 与开关名称一起进行哈希，使一个用户的体验在各个请求之间是稳定的，并且在各个开关之间是相互独立的。对于面向用户的推出，避免使用 `Math.random()`。
- **在本地求值，异步地更新。** 在后台获取规则并在内存中求值，使一个缓慢的开关服务永远不会拖慢请求。为服务无法访问的情况定义安全的默认值。
- **测试两种状态。** 在把即将发布的开关设为打开的情况下运行测试套件，也在使用生产默认值的情况下运行。避免测试所有的组合；测试那些你真正会运行的组合。
- **永远不要重复使用一个开关名称。** 让它退役，然后创建一个新的；那恰恰就是伤害了 Knight Capital 的那种失败。
- **审计变化。** 记录谁在什么时候修改了哪一个开关。开关的变化就是生产环境的变化。
- **区分相关的技术。** [金丝雀发布](../金丝雀发布/)把一部分流量路由到整个服务的一个新部署上；功能开关则把用户路由到同一个部署之内的一条代码路径上。[暗发布](../暗发布/)在生产环境中运行新的代码，却不向用户展示它的结果，常常使用一个开关来做到这一点。

## 已知应用

- Flickr 和 Etsy 在 2009 年到 2011 年前后描述了使用功能标志从一条单一的主干持续地进行部署。
- Facebook 的 Gatekeeper 系统控制哪些用户看到哪些功能，在“Rapid release at massive scale”（2017 年）中有所描述。
- 商业的和开源的开关服务包括 LaunchDarkly、Unleash、Flagsmith、Split、ConfigCat，以及 Azure App Configuration 的功能管理器。
- OpenFeature，一个云原生计算基金会（CNCF）的项目，定义了一个与厂商无关的、用于对功能标志进行求值的 API 和 SDK。

## 相关模式

- [基于主干的开发](../基于主干的开发/)：发布开关正是让一条单一的共享主干变得可行的东西。
- [持续交付](../持续交付/)：开关把部署代码与发布功能分离开来。
- [金丝雀发布](../金丝雀发布/)：把一个新部署暴露给一部分流量；开关则暴露一个部署之内的一条代码路径。
- [暗发布](../暗发布/)：在生产环境中不可见地运行新的代码，常常由一个开关来切换。
- [A/B 测试](../a-b-测试/)：使用实验开关把用户分配到不同的变体，并度量结果。
- [抽象分支](../抽象分支/)：对于大规模的替换，在一个抽象上使用一个单一的开关。
- [外部化配置](../外部化配置/)：在不重新构建的情况下改变行为这一更广泛的思想。
- [策略模式](../策略模式/)：把被开关控制的行为保持在一个接口之后，使条件判断留在一个地方。

## 参考文献与延伸阅读

- Pete Hodgson，“Feature Toggles (aka Feature Flags)”，martinfowler.com，2017 年。<https://martinfowler.com/articles/feature-toggles.html>
- Martin Fowler，“FeatureFlag”，martinfowler.com。<https://martinfowler.com/bliki/FeatureFlag.html>
- Paul Hammant 及贡献者，“Feature Flags”，trunkbaseddevelopment.com。<https://trunkbaseddevelopment.com/feature-flags/>
- Jez Humble 和 David Farley，*Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*，Addison-Wesley，2010 年。<https://www.informit.com/store/continuous-delivery-reliable-software-releases-through-9780321601919>
- Microsoft，“Progressive experimentation with feature flags”，Microsoft Learn。<https://learn.microsoft.com/en-us/devops/operate/progressive-experimentation-feature-flags>
- OpenFeature，“OpenFeature Specification”。<https://openfeature.dev/specification/>
- Chuck Rossi，“Rapid release at massive scale”，Engineering at Meta，2017 年。<https://engineering.fb.com/2017/08/31/web/rapid-release-at-massive-scale/>
- 美国证券交易委员会（U.S. Securities and Exchange Commission），关于 Knight Capital Americas LLC 一案的命令，Release No. 34-70694，2013 年。
- Wikipedia，“Knight Capital Group”。<https://en.wikipedia.org/wiki/Knight_Capital_Group>
- Wikipedia，“Feature toggle”。<https://en.wikipedia.org/wiki/Feature_toggle>
