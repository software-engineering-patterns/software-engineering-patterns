---
title: 移除死代码
slug: 移除死代码
category: refactorings
kind: refactoring
summary: 删除那些永远不会运行、或者其结果永远不会被使用的代码，并相信版本控制会记住它。
aliases:
  - 移除死代码
  - 删除死代码
  - Delete Dead Code
tags:
  - refactoring
  - dead-code
  - maintainability
  - tooling
related:
  - 死代码
  - 夸夸其谈通用性
  - 熔岩流
  - 功能开关
  - 你不会需要它
  - 船锚
  - 注释
  - 移除标记参数
---
# 移除死代码

## 概要

移除死代码删除那些从未被执行、或者其结果从未被使用的函数、类、分支、参数、导出以及被注释掉的代码块。它是描述起来最简单的[重构](https://en.wikipedia.org/wiki/Code_refactoring)，也是最难有把握地完成的重构之一，因为证明代码已经死了，比删除它需要更多的小心。Martin Fowler 在 *Refactoring* 第 2 版中给了它一个简短的条目，传达了一个直截了当的信息：如果代码没有被使用，就删除它，因为如果你需要找回它，版本控制会保留一份副本。

## 动机

死代码每多待一天，都要花费金钱。读者在能够忽略它之前，必须先弄清楚它是否重要。搜索结果中充满了无处可去的调用方和定义。重构和升级必须让它保持能够编译。测试可能仍然覆盖着它，所以测试套件运行得更久，而有人会不断地为没有任何客户能够触及的行为修复测试。安全扫描器会标记出只有死代码才使用的依赖中的漏洞。而有时死代码会意外地复活，这比上述任何一种情况都要糟糕得多。

最后这种风险最著名的例子是 2012 年 8 月的骑士资本（Knight Capital）事件。一段名为 Power Peg 的旧交易逻辑已经多年没有使用，却仍然被部署着。一次新的发布复用了曾经用来激活它的那个标志，而八台服务器中有一台没有收到新代码。当这个标志被打开时，那台服务器运行了这段沉睡的逻辑，公司在大约 45 分钟之内损失了超过 4 亿美元。如果在几年之前就移除了这段旧代码，那么被复用的标志就会是无害的。

人们保留死代码有着可以理解的理由：“我们可能会再次需要它”，“我不确定它是否真的没有被使用”，“它记录了我们过去是怎么做的”。Fowler 对第一个和第三个理由的回答是版本控制。Git 会记住你删除的每一行代码，连同删除它的那次提交，以及提交信息中的理由。如果你担心以后找不到它，就在提交信息中提到被移除的函数的名称，使对日志的一次搜索可以找到它。被注释掉的代码是最清楚的情况：它无法运行，它不会与周围的代码一起被重构，而且它会很快腐烂成一种即使取消注释也无法编译的东西。删除它。

第二个理由，即不确定性，才是这项重构真正的工作所在。下面的做法大部分都花在了这里。

这个条目关乎的是移除这一行为。[死代码](../死代码/)条目描述的是这种异味：如何识别它，以及它为什么会积累。在更大的尺度上，同样的问题表现为[熔岩流](../熔岩流/)反模式，在那里没有人敢移除那些已经硬化了的、没有文档的代码，以及表现为一个[船锚](../船锚/)，一个被保留下来却毫无用处的组件。为一个从未到来的未来而编写的代码是[夸夸其谈通用性](../夸夸其谈通用性/)；移除它常常是同样的操作。

## 做法

1. **用工具找出候选。** 让编译器和代码检查工具完成第一轮。在 TypeScript 中，在 `tsconfig.json` 中启用 `noUnusedLocals` 和 `noUnusedParameters`，并让 `allowUnreachableCode` 保持未设置或设为 `false`，使不可达的语句会被报告出来。ESLint 的 `no-unused-vars` 和 `no-unreachable` 规则涵盖了类似的范围。跨越整个项目的未使用的导出、文件和包依赖，需要一个诸如 Knip 之类的项目级工具。测试覆盖率报告会指出你的测试从未触及的代码，这是一个提示，而不是证据。
2. **检查这段代码是否可能被你所能看到的代码之外的东西引用。** 一个已发布的库中被导出的函数、公共的 HTTP 端点、消息处理程序、定时作业、在部署配置中被命名的无服务器入口点，以及任何通过字符串进行查找的东西（依赖注入令牌、`handlers[eventType]`、模板名称、反射），都可能有着任何静态搜索都找不到的调用方。除了源代码之外，还要搜索配置、基础设施代码以及其他代码仓库。
3. **当静态证据不够时，收集运行时证据。** 给疑似死掉的路径添加一行日志或一个指标，然后部署它。如果在一段覆盖了你的业务周期（月末作业、年度报告、罕见的客户类型）的时间之后，仍然没有任何东西触及它，你就有了很好的证据。这种技术有时被称为墓碑（tombstone）。
4. **删除代码。** 删除整个东西，包括它的测试、它的配置条目、它的功能开关，以及只有它才使用的任何依赖。不要把它注释掉。
5. **运行测试和构建。** 编译器现在会报告任何仍然引用着被删除代码的东西。每一份报告要么是一个你遗漏了的活着的调用方（停下来重新考虑），要么是更多需要移除的死代码（继续进行）。
6. **提交，并在提交信息中说出被移除的是什么，以及你为什么相信它已经死了。** 这让它在历史记录中可以被找到，并把你的推理告诉下一个人。
7. **重复。** 移除一个死掉的函数，常常会让它的私有辅助函数也死掉。编译器会向你展示这一点；继续进行，直到警告消失为止。

对于一个已发布的库或一个公共 API，即使你相信没有人调用这段代码，移除它也是一次破坏性的修改。先把它标记为已弃用，在 TypeScript 中使用 `@deprecated` JSDoc 标签，使编辑器会给它加上删除线，宣布这次移除，然后按照[语义化版本](../语义化版本/)在下一个主版本中删除它。

## 示例

一个支付模块已经经历了几次迁移。下面是相关的部分：

```typescript
import { legacyGatewayClient } from "./legacy-gateway";
import { gatewayClient, type ChargeResult } from "./gateway";
import { flags } from "./flags";

export interface ChargeRequest {
  customerId: string;
  amountCents: number;
  currency: "USD" | "EUR";
  idempotencyKey: string;
}

export async function charge(request: ChargeRequest, retries = 0): Promise<ChargeResult> {
  if (flags.isEnabled("use-new-gateway")) {
    return gatewayClient.charge(request);
  }
  // Old path, kept until the migration is complete.
  return legacyGatewayClient.charge({
    customer: request.customerId,
    amount: request.amountCents / 100,
    currency: request.currency,
  });
}

export function formatAmountForLegacy(cents: number): string {
  return (cents / 100).toFixed(2);
}

export async function refund(chargeId: string, amountCents: number): Promise<void> {
  if (amountCents <= 0) {
    throw new RangeError("Refund amount must be positive");
    console.warn("ignored non-positive refund", chargeId);
  }
  // const fee = Math.round(amountCents * 0.029) + 30;
  // await legacyGatewayClient.refundFee(chargeId, fee);
  await gatewayClient.refund(chargeId, amountCents);
}
```

这里有五种死代码：

- `throw` 之后的 `console.warn` 是不可达的。TypeScript 用诊断 7027“Unreachable code detected”标记它，而当 `allowUnreachableCode` 为 `false` 时，这会变成一个编译错误。
- 被注释掉的费用计算根本无法运行。
- `retries` 参数从未被读取。`noUnusedParameters` 会报告它。
- `formatAmountForLegacy` 是被导出的，所以编译器不会抱怨。一次项目级的搜索找不到任何导入它的地方，而 Knip 把它报告为一个未使用的导出。
- `charge` 中的遗留分支只是在实践中死掉了：`use-new-gateway` 标志已经对 100% 的流量启用了两个月。没有任何工具能告诉你这一点。你的[功能开关](../功能开关/)系统可以：检查这个标志在每一个环境中的状态，然后检查这个标志的求值指标，以确认关闭的分支从未被执行过。

在删除被导出的函数和遗留路径之前，检查是否有一次搜索会遗漏的调用方。另一个位于同一个单体仓库中的包，是否会带着一个 `retries` 实参调用 `charge`？是否有任何脚本或笔记本导入了 `formatAmountForLegacy`？在这里答案是否定的，所以删除所有的东西，分成小的提交，每一次之后都运行测试：

```typescript
import { gatewayClient, type ChargeResult } from "./gateway";

export interface ChargeRequest {
  customerId: string;
  amountCents: number;
  currency: "USD" | "EUR";
  idempotencyKey: string;
}

export async function charge(request: ChargeRequest): Promise<ChargeResult> {
  return gatewayClient.charge(request);
}

export async function refund(chargeId: string, amountCents: number): Promise<void> {
  if (amountCents <= 0) {
    throw new RangeError("Refund amount must be positive");
  }
  await gatewayClient.refund(chargeId, amountCents);
}

// Usage
const result = await charge({
  customerId: "cus_4821",
  amountCents: 12_500,
  currency: "USD",
  idempotencyKey: "order-7731-charge",
});
```

后续工作与这次编辑同样重要。`./legacy-gateway` 模块现在没有任何导入方了，所以删除它及其测试。它的 HTTP 客户端依赖现在在 `package.json` 中没有被使用了，所以也移除它。从标志服务中删除 `use-new-gateway` 标志，使它不会被意外地复用，而那恰恰就是骑士资本损失背后的错误。提交信息读起来大致是这样的：“移除遗留的支付网关路径；use-new-gateway 自三月以来在所有环境中都已开启，而关闭的分支显示零次求值。”

现在 `charge` 是一个只做委托的函数。是否保留它是一个独立的决定：它为代码库的其余部分提供了一个稳定的支付入口点，这是值得保留的。内联它将是一项带着不同动机的不同重构。

## 何时使用

- **当编译器或代码检查工具报告未使用的局部变量、参数、导入或不可达的代码时。** 移除这些几乎是免费的，而且工具已经证明了它们是死的。
- **当你发现被注释掉的代码时。** 删除它。版本控制就是档案馆。
- **当一个功能开关已经在所有地方完全开启（或关闭）了足够长、足以让人信任的时间时。** 作为这个开关的计划生命周期的一部分，把死掉的分支和开关一起移除。
- **当一次迁移完成时。** 一旦新路径已经承担了全部的流量，旧的实现、它的适配器、它的测试以及它的依赖就都可以离开了。
- **当你即将重构或升级代码、而其中一部分没有被使用时。** 先删除意味着需要修改的代码更少。
- **当一个未被使用的依赖带来了安全或升级上的成本时。** 移除导入它的死代码，就移除了这个依赖及其漏洞报告。

## 何时不使用

- **当对于在运行时可以通过名称访问到的代码，你只有静态证据时。** 通过字符串注册的处理程序、反射、插件系统、框架约定（`pages/` 或 `routes/` 中的一个文件）以及由配置驱动的入口点，在一次搜索看来是死的，但其实不是。先收集运行时证据。
- **当这段代码是一个已发布 API 的一部分时。** 你看不到的外部调用方可能依赖于它。弃用、宣布，并在一个主版本中移除，而不是直接删除。
- **当这段代码今天没有被使用、却计划在你正在进行的下一小步工作中被使用时。** 一个今天早上为你将在今天下午接上的端点而编写的函数，是进行中的工作，而不是死代码。这个例外是很窄的：“我们某一天可能会需要它”并不符合条件，而[你不会需要它](../你不会需要它/)是适用的。
- **当这条路径处理的是罕见但真实的事件时。** 灾难恢复程序、闰年逻辑、年终批处理作业以及针对你最近没有见过的故障的错误处理程序，可能在一个月的遥测中显示零次触及，却仍然是必不可少的。让观察窗口与业务周期相匹配，并询问拥有这个流程的人。
- **当“死掉的”代码是一个位于紧急开关之后的安全后备时。** 一条被有意保留下来、运维人员可以在一次事故中切换回去的旧路径，是按照设计而活着的。把它记录为如此，并测试它，否则当你需要它时，它会以另一种意义死掉。
- **当法规要求保留特定的行为时。** 一些金融、医疗和法律系统必须保留重现旧计算的能力。保留那些代码，清楚地加以标注，而不是依赖于版本历史。

## 相关模式

- [死代码](../死代码/)：这项重构所移除的代码异味。
- [夸夸其谈通用性](../夸夸其谈通用性/)：为一个没有到来的未来而构建的未使用的钩子和抽象；移除它们是同样的操作。
- [熔岩流](../熔岩流/)：死掉的和半死不活的代码因为没有人敢删除它而硬化的反模式。
- [船锚](../船锚/)：一个被保留下来、目前却毫无用处的组件或库。
- [功能开关](../功能开关/)：每一个开关都会创造出一个分支，一旦开关被确定下来，这个分支就会死掉；为它的移除做好计划。
- [你不会需要它](../你不会需要它/)：反对为了假想中的未来用途而保留代码的原则。
- [注释](../注释/)：被注释掉的代码是工具会忽略的死代码最常见的形式。
- [移除标记参数](../移除标记参数/)：在一个布尔参数的某一个值再也没有被传入之后，它的分支就死了。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。第 8 章“Moving Features”包含了移除死代码。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Remove Dead Code”，Refactoring 目录，refactoring.com。<https://refactoring.com/catalog/removeDeadCode.html>
- William C. Wake，*Refactoring Workbook*，Addison-Wesley，2003 年。把死代码视为一种异味，并给出了移除它的练习。
- Kent Beck，*Tidy First? A Personal Exercise in Empirical Software Design*，O'Reilly Media，2023 年。“Dead Code”是它推荐在一次行为变更之前进行的小型整理手法之一。
- TypeScript 文档，关于 `noUnusedLocals`、`noUnusedParameters` 和 `allowUnreachableCode` 的 TSConfig 参考。<https://www.typescriptlang.org/tsconfig/>
- ESLint 文档，“no-unreachable”规则。<https://eslint.org/docs/latest/rules/no-unreachable>
- Knip 文档，一个用于在 JavaScript 和 TypeScript 项目中找出未使用的文件、导出和依赖的工具。<https://knip.dev>
- Pete Hodgson，“Feature Toggles (aka Feature Flags)”，martinfowler.com，2017 年。讨论了开关的生命周期，以及在开关完成其使命之后移除它们。<https://martinfowler.com/articles/feature-toggles.html>
- Wikipedia，“Knight Capital Group”，包括 2012 年 8 月的交易事件。<https://en.wikipedia.org/wiki/Knight_Capital_Group>
- Wikipedia，“Dead code”。<https://en.wikipedia.org/wiki/Dead_code>
