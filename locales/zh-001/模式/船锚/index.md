---
title: 船锚
slug: 船锚
category: anti-patterns
kind: anti-pattern
summary: 一个毫无用处的组件、库或硬件被保留在系统之中，通常是因为获取或构建它所花费的成本。
aliases:
  - 船锚
  - Boatanchor
tags:
  - dependencies
  - technical-debt
  - sunk-cost
  - maintainability
related:
  - 熔岩流
  - 金锤子
  - 夸夸其谈通用性
  - 死代码
  - 你不会需要它
  - 镀金
  - 依赖地狱
  - 移除死代码
---
# 船锚

## 概要

船锚是你系统中的某样东西，它什么有用的事情都不做，保留它却要花费你的成本：一个没有人认真调用的商业库，一个被采用然后又被放弃的框架，一个为从未到来的需求而构建的内部引擎。它留了下来，是因为有人为它付出了金钱或者几个月的时间，而移除它感觉像是在承认一个错误。与此同时，它拖慢了构建，让升级变得复杂，并让每一位以为它一定很重要的新开发者感到困惑。

## 别名

“Boatanchor”，一个单词。这个术语来自业余无线电和老式计算机硬件：设备是如此过时而沉重，以至于它剩下的最好用途就是被拴在一根绳子上，作为锚扔到船外。Wikipedia 上的[船锚](https://en.wikipedia.org/wiki/Boat_anchor_(metaphor))条目把这个比喻追溯到 20 世纪 50 年代。Brown 等人在 *AntiPatterns*（1998 年）中把船锚列为软件开发反模式之一，其焦点是为一个项目购买、结果却对它毫无用处的软件或硬件。

## 症状

- **一个只有一处微不足道用途的依赖。** 一个大型库在启动时被导入并初始化，而对它的 API 进行搜索只能找到一处调用，几行代码就能取代它。
- **集成代码的分量超过了使用。** 为一个实际工作微乎其微的组件，存在着适配器、映射器、配置文件、健康检查和测试夹具。
- **没有人能证明其合理性的许可证续费。** 财务部门问年费买到了什么，而回答这个问题需要召开一次会议来整理。
- **“我们可能会需要它”是主要的论据。** 保留它的辩护理由是一个未来的场景，而从来不是一个当前的场景。
- **阻碍升级。** 这个组件固定了一个旧的运行时、框架或传递依赖，而每一次重大升级都以“首先我们需要处理那个引擎”开始。
- **入职时的困惑。** 新的开发者花时间学习一个子系统，然后发现没有任何重要的东西使用它。
- **历史上有一个具名的项目。** 曾经有一个季度、一个团队或一条预算为它而设，而这恰恰是没有人愿意把它称为一次失败的原因。

## 成因

- **在理解需求之前就进行购买。** 一个工具是根据一次演示、一次供应商推销或一个高管的决定而购买或采用的，而团队还没有验证它是否合适。Brown 等人强调了这条路径：在没有充分评估的情况下获取的技术。
- **投机性的工程。** 有人为一些预期中、却从未到来的需求构建了一个通用的插件系统、工作流引擎或规则引擎。这是组件规模上的[夸夸其谈通用性](../夸夸其谈通用性/)，也是[你不会需要它](../你不会需要它/)的反面。
- **改变了的需求。** 这个组件确实曾被一个后来被取消或简化了的计划所需要。
- **沉没成本推理。** 花费得越多，就越难移除它。[沉没成本](https://en.wikipedia.org/wiki/Sunk_cost)谬误告诉我们，过去的花费不应当影响一个面向未来的决定，但它确实会产生影响。
- **政治上的所有权。** 当初力推这个组件的人仍然在这里，或者已经得到了晋升，而移除它会被解读为一种批评。
- **没有依赖清单。** 没有定期的审查，未被使用的组件永远不会被拿出来讨论。

## 后果

- **直接成本。** 许可证费用、托管、支持合同，以及这个组件运行所需要的基础设施。
- **维护上的拖累。** 安全补丁、版本升级和兼容性修复仍然必须应用于一个什么都没有交付的东西。它带来的每一个传递依赖都扩大了你的攻击面，并加剧了[依赖地狱](../依赖地狱/)。
- **更慢的构建和启动。** 无论你是否需要，大型组件都会加载、初始化和预热。
- **误导性的架构。** 图表把这个组件显示为核心；新的开发者相信系统比它实际上更复杂。
- **受阻的演进。** 平台升级要等待一个没有人使用的组件。
- **机会成本。** 花在照料这个锚上的时间，就是没有花在有用工作上的时间。

船锚与另外两个条目很接近。对于[熔岩流](../熔岩流/)，问题在于不确定性：团队不知道代码是否被使用，所以出于恐惧而保留它。对于船锚，团队通常知道这个东西没有发挥应有的作用，却仍然保留它，出于对它所花费成本的依恋。而[金锤子](../金锤子/)是一个被用于一切的工具，船锚则是一个什么都没有被用于的工具。同一个组件可以从一者转变为另一者：昨天的锤子，一旦团队不再相信它，就会成为今天的锚。

## 示例

一个电子商务团队在三年前购买了一个商业业务规则引擎的许可证，以支持“由营销部门掌控的动态促销”。营销部门从未采用它的编辑工具。如今，这个引擎只评估一条规则：超过某个门槛就免运费。下面是让这条规则保持运行所需要的东西。供应商的 SDK 只以类型声明的形式展示。

```typescript
// Vendor SDK surface (abbreviated)
declare class RuleEngineClient {
  constructor(options: { licenseKey: string; endpoint: string; warmUp: boolean });
  connect(): Promise<void>;
  evaluate(ruleSet: string, facts: Record<string, unknown>): Promise<{ fired: string[]; outputs: Record<string, unknown> }>;
  ping(): Promise<boolean>;
}

declare const config: { rules: { licenseKey: string; endpoint: string } };

interface Cart { customerId: string; subtotalCents: number; destinationCountry: string }

// Maps carts into the engine's "fact" model and back.
class RuleFactMapper {
  toFacts(cart: Cart): Record<string, unknown> {
    return {
      "cart.subtotal": cart.subtotalCents / 100,
      "cart.country": cart.destinationCountry,
      "customer.id": cart.customerId,
    };
  }
  freeShipping(result: { fired: string[] }): boolean {
    return result.fired.includes("FREE_SHIPPING_OVER_THRESHOLD");
  }
}

export class PromotionGateway {
  private readonly client = new RuleEngineClient({ ...config.rules, warmUp: true });
  private readonly mapper = new RuleFactMapper();
  private connected = false;

  async qualifiesForFreeShipping(cart: Cart): Promise<boolean> {
    if (!this.connected) { await this.client.connect(); this.connected = true; }
    try {
      const result = await this.client.evaluate("promotions-v3", this.mapper.toFacts(cart));
      return this.mapper.freeShipping(result);
    } catch {
      return false; // engine down: customers silently lose free shipping
    }
  }

  async healthy(): Promise<boolean> {
    return this.client.ping(); // wired into the readiness probe, so an engine outage takes checkout down
  }
}

// The rule itself lives in the vendor's repository as XML:
//   IF cart.subtotal >= 50 AND cart.country IN ("US") THEN fire FREE_SHIPPING_OVER_THRESHOLD
```

算一算这些成本。一份年度许可证。一个需要托管和打补丁的独立服务。一个让结账依赖于引擎可用性的就绪探针。一种悄无声息的失败模式，对顾客和监控都隐藏了真实的故障。需要一个引擎容器的集成测试。而业务逻辑，唯一重要的东西，存在于代码仓库之外的一种供应商格式之中，所以把门槛从 50 美元改为 60 美元，就是给那个唯一记得如何部署规则集的人提一个工单。所有这一切只是为了计算一次比较。

## 重构后的方案

移除一个船锚主要是一个决定，然后才是一次重构。用数字把这个决定变得明确：这个组件每年在金钱和工程时间上花费多少，它目前在做什么，以及在没有它的情况下完成那项工作需要什么。如果答案是“几行代码”，那么理由就不言自明了。

```typescript
export interface FreeShippingPolicy {
  thresholdCents: number;
  countries: ReadonlySet<string>;
}

export const freeShipping: FreeShippingPolicy = {
  thresholdCents: 5_000,
  countries: new Set(["US"]),
};

export function qualifiesForFreeShipping(cart: Cart, policy: FreeShippingPolicy = freeShipping): boolean {
  return policy.countries.has(cart.destinationCountry) && cart.subtotalCents >= policy.thresholdCents;
}

// Usage
const cart: Cart = { customerId: "c-42", subtotalCents: 5_200, destinationCountry: "US" };
console.assert(qualifiesForFreeShipping(cart));
console.assert(!qualifiesForFreeShipping({ ...cart, destinationCountry: "CA" }));
console.assert(!qualifiesForFreeShipping({ ...cart, subtotalCents: 4_999 }));
```

现在，这条规则位于代码仓库之中，像任何其他代码一样接受评审，可以在几微秒之内完成测试，并且不可能悄无声息地失败。结账不再依赖于第二个服务正常运行。如果营销部门之后确实需要自助式的促销，你将拥有具体的需求来评估各种工具，这比产生了这个锚的那种处境要好得多。

一个安全的移除步骤序列：

1. **清点实际的使用情况。** 搜索每一个调用点、配置引用和基础设施资源。检查通过反射或字符串查找进行的间接使用，如果有任何不清楚的地方，就在生产环境中添加使用计数器。
2. **针对当前的行为编写测试**，覆盖那些确实使用它的路径，使替代方案能够得到验证。
3. **替换剩余的用途**，使用最简单的可行方案：普通的代码、一个标准库函数，或者一个更小的依赖。
4. **一次性地移除它的全部。** 删除这个依赖、它的配置、适配器、健康检查、测试夹具、基础设施和文档。一个只移除了一半的锚仍然是一个锚。
5. **取消许可证并停用托管。** 为此定下一个日期；否则账单会悄悄地继续下去。
6. **记录这个决定**，写在一份[架构决策记录](../架构决策记录/)中，包括这个组件最初的用途。这会把一次被视为失败的经历变成有文档记录的经验。

为了防止下一个船锚，要根据具体的、当前的需求来评估工具，在作出承诺之前优先进行一次小型的、有时间限制的试用，并定期审查你的依赖清单。把“我们可能会需要它”当作写下那个场景的理由，而不是继续付费的理由。

## 何时使用

在少数几种狭窄的情况下，保留一个你目前没有使用的组件可能是正确的选择：

- **移除的成本高于保留的成本。** 如果这个锚是隔离的、免费的、安全的，并且不阻碍任何东西，那么这个季度移除它可能不值得冒这个风险。把这个判断写下来，并在之后重新审视它。
- **一个已经确定、有了时间表的需求。** 如果一个已获资助的项目下个月开始并将使用这个组件，那么保留它是规划，而不是囤积。“将来某一天”不算数。
- **合同或监管方面的义务。** 有些系统必须保留某种能力，或者重现历史行为的能力，即使它很少被使用。给它加上标签，并让它保持经过测试的状态。
- **处于受控迁移之中的硬件。** 在一次切换期间并行运行的旧服务器是一张临时的安全网，有一个结束日期。

## 何时不使用

- **当它花费真金白银时。** 未被使用的组件的许可证和托管费用，是一个工程组织所能找到的最容易的节省。
- **当它阻碍升级或带有漏洞时。** 一个带有安全公告的未使用依赖是纯粹的风险。
- **当它位于一条关键路径上时。** 如果一个闲置的组件被接入了健康检查、启动或请求处理之中，它可能会在什么都没有交付的情况下造成故障。
- **当唯一的理由是过去的努力时。** 沉没成本不是一个理由；写下面向未来的理由，否则就移除它。
- **当新人不断问起它时。** 困惑是一种反复出现的成本，也是这个组件错误地呈现了系统的一个清晰迹象。

## 相关模式

- [熔岩流](../熔岩流/)：出于恐惧而保留的目的未知的代码，而船锚是已知毫无用处、却因为它的成本而被保留的东西。
- [金锤子](../金锤子/)：一个被到处过度使用的工具；船锚则是一个几乎完全没有被使用的工具。
- [夸夸其谈通用性](../夸夸其谈通用性/)：为想象中的未来需求而构建的代码异味，它常常会制造出内部的船锚。
- [死代码](../死代码/)：代码层面的亲戚；船锚通常是一整个组件或依赖。
- [你不会需要它](../你不会需要它/)：一项原则，如果遵循它，就能防止大多数船锚被构建出来。
- [镀金](../镀金/)：添加没有被要求的能力，这是没有人需要的组件的另一个来源。
- [依赖地狱](../依赖地狱/)：未被使用的依赖会使之恶化的版本冲突。
- [移除死代码](../移除死代码/)：一旦作出决定，就用来完成这项工作的重构手法。

## 参考文献与延伸阅读

- William J. Brown、Raphael C. Malveau、Hays W. McCormick III 和 Thomas J. Mowbray，*AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*，Wiley，1998 年。把船锚列为软件开发反模式之一。<https://www.wiley.com/en-us/shop/general-introductory-computer-science/antipatterns-refactoring-software-architectures-and-projects-in-crisis-p-9780471197133>
- Martin Fowler，“Yagni”，martinfowler.com，2015 年。论在需要之前就构建功能的成本。<https://martinfowler.com/bliki/Yagni.html>
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。Speculative Generality 异味以及 Remove Dead Code 重构手法。<https://refactoring.com/>
- Hal R. Arkes 和 Catherine Blumer，“The Psychology of Sunk Cost”，载于 *Organizational Behavior and Human Decision Processes*，35(1)，1985 年。关于沉没成本效应的经典实验研究。
- Michael T. Nygard，“Documenting Architecture Decisions”，Cognitect 博客，2011 年。一种记录某个组件为什么被添加、又为什么被移除的轻量级方式。
- Wikipedia，“Boat anchor (metaphor)”。<https://en.wikipedia.org/wiki/Boat_anchor_(metaphor)>
- Wikipedia，“Sunk cost”。<https://en.wikipedia.org/wiki/Sunk_cost>
