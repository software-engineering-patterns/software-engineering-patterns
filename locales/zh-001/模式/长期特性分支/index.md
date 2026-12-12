---
title: 长期特性分支
slug: 长期特性分支
category: anti-patterns
kind: anti-pattern
summary: 一个在几周或几个月里一直与主线分离的分支，于是集成被推迟到最后一次庞大而有风险的合并。
aliases:
  - 长期特性分支
  - 合并地狱
  - 集成地狱
  - 大爆炸式合并
  - Merge Hell
  - Integration Hell
  - Big Bang Merge
tags:
  - version-control
  - continuous-integration
  - delivery
  - collaboration
related:
  - 基于主干的开发
  - 功能开关
  - 持续集成
  - 抽象分支
  - 代码评审
  - 暗发布
  - 扩展与收缩
  - 部署流水线
---
# 长期特性分支

## 概要

长期特性分支是一个把一个功能、甚至一整个项目与主线分离几周或几个月的[分支](https://en.wikipedia.org/wiki/Branching_(version_control))。在它上面工作让人感觉很有成效，因为没有别的东西来干扰，但主线在不断前进。当这个分支最终合并时，团队要面对一次庞大的、充满冲突的、没有人测试过的集成，而且恰好是在截止日期最近的时候。问题不在于分支本身；而在于两次集成之间的时间长度。

## 别名

合并地狱（merge hell）、集成地狱（integration hell）、大爆炸式合并（big bang merge）。团队还会说“地狱分支”或者“史诗分支”。与之相反的实践是[基于主干的开发](../基于主干的开发/)，其中分支只存活几个小时或者一两天。

## 症状

- **以迭代来衡量的分支。** 一个以一个史诗或一个季度命名的分支（`feature/new-checkout`、`q3-platform`）已经打开了好几个星期。
- **修改了几千行的拉取请求。** 评审只是被草草浏览，然后以“LGTM”批准，因为没有人能把这次修改装在脑子里。
- **合并日。** 团队专门安排时间，有时是好几天，只是为了进行合并。开发者害怕变基。
- **“在我的分支上能工作。”** 测试在分支上通过了，在合并之后却失败了，因为主线修改了分支所依赖的代码。
- **对重构的恐惧。** 人们避免重命名或重构共享的代码，因为这会给那个打开着长分支的人制造冲突。
- **在分支之间挑拣修复。** 一个缺陷修复落在了主干上，然后被手工复制到特性分支上，或者反过来，而这些副本会发生偏离。
- **发布要等待这个分支。** 其他已经完成的工作无法发布，因为发布与一个还没有准备好的分支耦合在一起。

## 成因

- **功能太大了。** 工作被规划为一个大的交付物，而不是一系列小的、可以合并的步骤。
- **不允许在主干上放置未完成的代码。** 没有[功能开关](../功能开关/)或[抽象分支](../抽象分支/)，隐藏未完成工作的唯一方式就是让它远离主线。
- **评审和审批的瓶颈。** 当让一次修改被合并需要等待好几天时，开发者会把工作攒成一批来减少等待的次数，这让每一次评审都变得更大、更慢。
- **缓慢或不可靠的构建。** 如果[部署流水线](../部署流水线/)要花好几个小时，或者会随机失败，人们就会避免频繁地进行集成。
- **被误用的分支模型。** 为漫长的发布周期而设计的、带有长期存在的 develop 分支和特性分支的工作流程，被每天都进行部署的团队所采用。
- **对隔离的渴望。** 开发者想要一个安静的地方来工作，而不会有别人的修改破坏他们的代码。隔离在短期内感觉很安全，却把痛苦转移到了最后。

## 后果

- **合并成本的增长快于分支年龄的增长。** Martin Fowler 对分支模式的分析指出，集成所需的工作量会随着两侧修改的规模不成比例地增长，因为修改之间可能的交互数量也在增长。
- **语义冲突悄悄溜了过去。** 最糟糕的冲突并不是版本控制会标记出来的那些。如果主干重命名了一个概念或者改变了一个函数的含义，而分支添加了一些按照旧含义使用它的新调用方，那么合并在文本上会成功，在运行时却会失败。
- **徒有其名的持续集成。** 一个在分支上运行构建的 CI（持续集成）服务器并没有集成任何东西。[持续集成](../持续集成/)意味着至少每天与其他每个人的工作进行集成。
- **延迟的反馈。** 用户、产品负责人和运维人员只有在最后才能看到这个功能，而那正是改变方向代价最高的时候。
- **重构停止了。** 因为重构会造成冲突，团队对设计问题置之不理，于是代码库不断腐坏。
- **更低的交付绩效。** Forsgren、Humble 和 Kim 在 *Accelerate* 中报告的研究发现，拥有短期分支的团队（活跃的分支少于大约三个，并且至少每天合并一次）往往在交付和稳定性指标上表现得更好。

## 示例

一个团队在 `feature/new-checkout` 上花了六周时间构建一个新的结账流程。与此同时，在主干上，另一个团队改变了金额的表示方式：为了修复舍入错误，金额从浮点数的美元改为整数的分。

```typescript
// main, week 3: amounts become integer cents everywhere, and cartTotal now returns cents.
export interface Cart { id: string; items: { sku: string; price: number; quantity: number }[] }
export const cartTotal = (cart: Cart): number =>
  cart.items.reduce((sum, i) => sum + i.price * i.quantity, 0);

// feature/new-checkout, written in week 1 against the old model and never rebased.
export async function submitNewCheckout(cart: Cart, applyGiftCard: (amount: number) => Promise<number>) {
  const total = cartTotal(cart);  // returned dollars in week 1; returns cents after the merge
  const remaining = await applyGiftCard(total);  // the gift-card API still expects dollars
  if (remaining > 0.5) {
    // "charge only if more than 50 cents remains"
    return { status: "charge-required" as const, amount: remaining };
  }
  return { status: "paid-by-gift-card" as const };
}
```

当这个分支在第 6 周合并时，Git 在这个文件中没有报告任何冲突：函数名和字段名没有改变，只是它们的含义改变了。类型检查仍然能通过，因为美元和分都是 `number`。在生产环境中，一个 20.00 美元的购物车以 2000 美元的金额被发送到礼品卡服务，这把一张 50 美元的礼品卡完全耗尽，然后要求顾客支付剩下的 1,950 美元。如果每天都进行合并，这个单位的变化在结账代码只有几十行、并且由那些仍然记得原因的人编写的时候，就会浮现出来。

## 重构后的方案

至少每天把小的修改集成到主线之中，并把未完成的工作隐藏在一个发布开关之后，而不是一个分支之后。一个功能开关在运行时决定新路径是否处于激活状态；抽象分支让你可以就地替换一个组件。分支仍然存在，用于评审，但它们只存活几个小时。

```typescript
// A branded type turns the dollars-versus-cents mix-up into a compile error.
type Cents = number & { readonly __unit: "cents" };
const cents = (n: number): Cents => Math.round(n) as Cents;

export interface Cart { id: string; customerId: string; items: { sku: string; priceCents: Cents; quantity: number }[] }
export const cartTotalCents = (cart: Cart): Cents =>
  cents(cart.items.reduce((sum, i) => sum + i.priceCents * i.quantity, 0));

export interface FeatureFlags { isEnabled(flag: "new-checkout", ctx: { customerId: string }): boolean }

export interface CheckoutFlow { submit(cart: Cart): Promise<{ status: "paid" | "charge-required"; amount?: Cents }> }

export class LegacyCheckout implements CheckoutFlow {
  async submit(cart: Cart) {
    return { status: "charge-required" as const, amount: cartTotalCents(cart) };
  }
}

// Merged to main in small pieces over several weeks, dark until the flag is on.
export class NewCheckout implements CheckoutFlow {
  constructor(private readonly applyGiftCard: (amount: Cents) => Promise<Cents>) {}
  async submit(cart: Cart) {
    const remaining = await this.applyGiftCard(cartTotalCents(cart));
    return remaining > 50 ? { status: "charge-required" as const, amount: remaining } : { status: "paid" as const };
  }
}

export class CheckoutRouter implements CheckoutFlow {
  constructor(private readonly flags: FeatureFlags, private readonly legacy: CheckoutFlow, private readonly next: CheckoutFlow) {}
  submit(cart: Cart) {
    const useNew = this.flags.isEnabled("new-checkout", { customerId: cart.customerId });
    return (useNew ? this.next : this.legacy).submit(cart);
  }
}

// Usage: staff accounts first, then a percentage rollout.
const staff = new Set(["cust-staff-7"]);
const checkout = new CheckoutRouter(
  { isEnabled: (_flag, ctx) => staff.has(ctx.customerId) },
  new LegacyCheckout(),
  new NewCheckout(async (amount) => cents(Math.max(0, amount - 5_000))),
);
checkout.submit({ id: "cart-1", customerId: "cust-staff-7", items: [{ sku: "MUG-01", priceCents: cents(1_500), quantity: 2 }] })
  .then((r) => console.log(r.status));
```

每一天，新的结账代码都会合并到主干之中，并经过与其他一切相同的流水线。当金额模型发生变化时，新代码在同一天就随之改变。产品部门可以通过开关在生产环境中试用这个功能，而功能的发布与它的部署是解耦的。

围绕代码的工作流程：

1. **对功能进行切分**，切成每一步都可以安全合并的步骤：一个新的接口、一个空的实现、一个端点、一个界面。
2. **为评审而不是为隔离而创建分支。** 一个短期分支或一个最多存活一天的拉取请求，小到足以进行认真的评审。
3. **隐藏未完成的行为**，使用一个开关，或者像[抽象分支](../抽象分支/)中那样在一个抽象之后构建替代品。
4. **分步骤地修改共享的契约**，使用[扩展与收缩](../扩展与收缩/)：添加新的形式，迁移调用方，然后移除旧的形式。
5. **一旦功能被完全发布，就移除开关**，使它们不会成为另一种形式的债务。
6. **让集成变得便宜。** 快速的构建、可靠的测试以及快速的[代码评审](../代码评审/)（或结对编程），才是让每天合并变得现实可行的东西。

## 何时使用

一个存活很长时间的分支有时候是一个有意为之的、合理的选择：

- **来自外部人员的开源贡献。** 没有提交权限的贡献者在分叉上工作，而维护者接受集成在补丁准备好时才发生。
- **发布维护分支。** 一个只接收向后移植修复的 2.x 版本分支，从设计上就是长期存在的。它不是一个特性分支，也不会有任何东西被成批地合并回去。
- **你预计会扔掉的实验。** 一个永远不会合并的探针或原型分支，不会带来集成风险。
- **跟踪供应商或上游。** 一个镜像了你定期同步的第三方代码库的分支。
- **机械的、自动化的修改。** 一次大型的自动化迁移（一个 codemod）有时可以针对最新的主干重新生成，而不是进行合并，这就消除了合并的成本。

## 何时不使用

- **当好几个人在修改同一个代码库时。** 并发的工作越多，分支偏离得就越快。
- **当功能触及共享的模型或契约时。** 那恰恰是语义冲突藏身的地方。
- **当你频繁地进行部署时。** 一个无法发布的分支会阻塞持续交付所依赖的流动。
- **当唯一的理由是功能尚未完成时。** 改为使用一个开关或一个抽象。
- **当评审是瓶颈时。** 长分支会让评审变得更糟；改为修复评审流程。

## 相关模式

- [基于主干的开发](../基于主干的开发/)：用非常短的分支以及向主线的频繁集成来取代长期分支的实践。
- [功能开关](../功能开关/)：在运行时隐藏未完成的工作，使它可以被尽早合并。
- [抽象分支](../抽象分支/)：在主线之内一步一步地替换一个大的组件，而不是在一个分支上进行。
- [持续集成](../持续集成/)：长期分支所破坏的实践，即使有一个 CI 服务器在运行。
- [扩展与收缩](../扩展与收缩/)：以向后兼容的步骤修改共享的接口和模式。
- [暗发布](../暗发布/)：把已合并但未激活的代码发布到生产环境中，以便安全地检验它。
- [代码评审](../代码评审/)：在小的修改上效果最好；长分支会产生大到毫无用处的评审。
- [部署流水线](../部署流水线/)：快速、可靠的流水线让频繁的集成变得切实可行。

## 参考文献与延伸阅读

- Martin Fowler，“Patterns for Managing Source Code Branches”，martinfowler.com，2020 年。对主线、特性分支、集成频率及其权衡的透彻论述。<https://martinfowler.com/articles/branching-patterns.html>
- Martin Fowler，“FeatureBranch”，martinfowler.com。<https://martinfowler.com/bliki/FeatureBranch.html>
- Martin Fowler，“Continuous Integration”，martinfowler.com，2024 年修订。<https://martinfowler.com/articles/continuousIntegration.html>
- Pete Hodgson，“Feature Toggles (aka Feature Flags)”，martinfowler.com，2017 年。<https://martinfowler.com/articles/feature-toggles.html>
- Paul Hammant 及其贡献者，Trunk Based Development。<https://trunkbaseddevelopment.com/>
- Jez Humble 和 David Farley，*Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*，Addison-Wesley，2010 年。
- Nicole Forsgren、Jez Humble 和 Gene Kim，*Accelerate: The Science of Lean Software and DevOps*，IT Revolution Press，2018 年。报告了基于主干的开发与交付绩效之间的联系。
- Martin Fowler，“BranchByAbstraction”，martinfowler.com。<https://martinfowler.com/bliki/BranchByAbstraction.html>
- Wikipedia，“Branching (version control)”。<https://en.wikipedia.org/wiki/Branching_(version_control)>
