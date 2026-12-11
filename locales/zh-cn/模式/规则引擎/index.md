---
title: 规则引擎
slug: 规则引擎
category: architecture
kind: pattern
summary: 把业务规则作为数据保存，由一个小型的通用引擎针对一组事实对它们进行求值，而不是把它们硬编码为嵌套的条件语句。
aliases:
  - 业务规则引擎
  - 产生式规则系统
  - Business Rules Engine
  - Production Rule System
tags:
  - business-rules
  - configuration
  - decision-logic
  - domain-logic
related:
  - 规约模式
  - 策略模式
  - 解释器模式
  - 责任链模式
  - 策略即代码
  - 硬编码
  - 内部平台效应
  - 领域模型
---
# 规则引擎

## 概要

规则引擎针对一组事实对一系列独立的规则进行求值，每一条规则都是一个条件加一个动作，并应用那些条件成立的规则的动作。规则住在调用引擎的代码之外，常常是作为数据，所以你可以在不重写控制流的情况下增加、修改和审计它们。它适合这样的领域：其中的逻辑是许多个小的、频繁变化的决策，而不是一个稳定的算法。

## 别名

业务规则引擎、产生式规则系统。Martin Fowler 的 *Domain-Specific Languages* 把其核心机制收录为“产生式规则系统”（Production Rule System）。

## 意图

把*业务决定什么*与*程序如何运行*分离开来，使一大堆易变的决策逻辑可以被表达为一系列声明式的规则，由一个通用的引擎来求值，并逐条规则地进行修改、测试和解释。

## 问题

一家网上商店在发货之前，会对每一个订单进行欺诈筛查。第一个版本是一个单一的函数：如果客户是新客户并且订单金额很大，就扣留它。然后欺诈团队要求增加一条关于货运代理的规则。然后是一条关于过去有过拒付记录的客户的规则。然后是一个节假日例外、一个按国家设定的阈值、一条针对被转售商滥用的某条产品线的临时规则，以及一个针对经过验证的企业账户的豁免。

两年之后，`screenOrder` 成了 600 行嵌套的 `if` 语句。没有人能回答欺诈团队最常问的那个问题：“为什么订单 81723 被扣留了？”每一次修改都需要一位开发者、一次代码审查和一次部署，所以欺诈团队要等上好几天，才能对今天下午正在发生的一次攻击作出反应。更糟的是，各个条件之间以没有人计划过的方式相互作用。把一项检查移到另一项检查之上，就会改变哪些订单被拒绝，而这项策略唯一的文档就是代码本身。

根本问题在于，这些逻辑其实并不是一个算法。它是一堆不断增长的、小的、大多相互独立的陈述，形式为“当这些事实成立时，得出这个结论”。把这一堆陈述编码为命令式的控制流，迫使你手工决定一个求值顺序，并把每一条规则都藏在你所选择的顺序之中。

## 背景与制约因素

- **规则变化的速度比代码发布的速度更快。** 策略的所有者希望按照自己的时间表调整阈值和增加规则。
- **可解释性很重要。** 审计人员、支持人员和客户都想知道是哪一条规则产生了一个决定。
- **规则之间会相互作用。** 一条规则的结论常常是另一条规则的前提，所以求值顺序和链式推理是实实在在的关注点。
- **通用性会让清晰度付出代价。** 一个通用的引擎比一个普通的函数更难阅读，而调试规则链确实很困难。
- **非开发者可能会编写规则**，但规则仍然是伪装起来的代码：它们需要审查、版本控制和测试。
- **性能可能很重要。** 针对大型事实集求值的数千条规则，需要比一个朴素的循环更聪明的匹配方式。

## 解决方案

把每一条策略建模为一条*规则*：一组关于具名事实的条件，外加一个动作。把规则和一组初始的事实交给一个引擎。引擎反复地找出条件匹配的规则，按照一种冲突消解策略（通常是优先级，有时被称为显著性 salience）挑选其中一条，并触发它。触发可以增加或修改事实，这可能会让更多的规则匹配。这个循环被称为[前向链接](https://en.wikipedia.org/wiki/Forward_chaining)；当没有尚未触发的规则匹配时，它就停止。引擎会记录每一次触发，这让你免费得到了解释。

参与者有：

- **事实**（工作内存）：规则进行推理所依据的数据，例如订单总额、客户年龄以及目前已经得出的结论。
- **规则**：条件和动作的配对，每一条都有一个标识符、一段描述和一个优先级。
- **规则仓库**：规则被存储和版本化的地方，可以是源文件、一个数据库或一个决策服务。
- **引擎**（推理引擎）：针对事实匹配规则，消解冲突，触发动作，并防范无休止的循环。
- **轨迹**：关于哪些规则被触发了、以及它们改变了什么的有序记录。

这个思想来自 1970 年代和 1980 年代人工智能研究中的[产生式系统](https://en.wikipedia.org/wiki/Production_system_(computer_science))。商业引擎使用由 Charles Forgy 发表的 [Rete 算法](https://en.wikipedia.org/wiki/Rete_algorithm)，以避免在每一次变化之后都重新求值每一个条件。大多数业务应用程序并不需要 Rete；一个对几百条规则的直截了当的循环就足够快了。

Fowler 在 2009 年关于规则引擎的札记中给出了最关键的警告：建立一个规则引擎很容易，而一旦规则开始链接起来，要让它的行为保持可以理解就很难了。让每一个引擎只针对一个狭窄的领域，让规则语言保持小巧，并像对待代码一样认真地测试规则。

## 结构

```mermaid
flowchart LR
    Caller -->|initial facts| Engine
    Repo[(Rule repository)] -->|versioned rules| Engine
    Engine --> Match{Any unfired rule matches?}
    Match -->|yes| Pick[Pick highest priority]
    Pick --> Fire[Fire action, update facts, record trace]
    Fire --> Match
    Match -->|no| Result[Final facts and trace]
    Result --> Caller
```

调用者提供事实，并收到结论以及一份轨迹。引擎从一个仓库中加载规则，策略的所有者可以在审查之下修改这个仓库。在引擎内部，匹配、挑选和触发的循环不断重复，直到事实不再变化为止。因为每一条被触发的规则都可能启用其他规则，所以最终的结果取决于整个规则集，而不是任何单条规则，这既是这个模式威力的来源，也是它调试成本的来源。

## 示例

这是一个用于欺诈筛查的紧凑的前向链接引擎。条件是普通的数据，所以同样的规则定义可以存储为 JSON，并通过一个审查工作流进行编辑。每一条规则在每一次运行中最多触发一次，这防止了一条规则重新触发它自己。

```typescript
type Fact = string | number | boolean;
type Facts = Map<string, Fact>;

type Condition =
  | { fact: string; op: "eq" | "neq"; value: Fact }
  | { fact: string; op: "gt" | "gte" | "lt" | "lte"; value: number }
  | { fact: string; op: "in"; value: Fact[] }
  | { fact: string; op: "missing" };

export interface Rule {
  id: string;
  description: string;
  priority: number; // higher fires first
  when: Condition[]; // all conditions must hold
  then: { set: string; to: Fact };
}

export interface Firing {
  ruleId: string;
  set: string;
  to: Fact;
}

function matches(condition: Condition, facts: Facts): boolean {
  const actual = facts.get(condition.fact);
  if (condition.op === "missing") return actual === undefined;
  if (actual === undefined) return false;

  switch (condition.op) {
    case "eq":
      return actual === condition.value;
    case "neq":
      return actual !== condition.value;
    case "in":
      return condition.value.includes(actual);
    case "gt":
      return typeof actual === "number" && actual > condition.value;
    case "gte":
      return typeof actual === "number" && actual >= condition.value;
    case "lt":
      return typeof actual === "number" && actual < condition.value;
    case "lte":
      return typeof actual === "number" && actual <= condition.value;
  }
}

export class RulesEngine {
  private readonly rules: readonly Rule[];

  constructor(rules: readonly Rule[], readonly version: string) {
    const ids = new Set(rules.map((r) => r.id));
    if (ids.size !== rules.length) throw new Error("Duplicate rule ids");
    this.rules = [...rules].sort((a, b) => b.priority - a.priority);
  }

  run(initial: Record<string, Fact>): { facts: Facts; trace: Firing[]; version: string } {
    const facts: Facts = new Map(Object.entries(initial));
    const fired = new Set<string>();
    const trace: Firing[] = [];

    // Each rule fires at most once, so this loop ends after rules.length firings.
    for (;;) {
      const rule = this.rules.find(
        (r) => !fired.has(r.id) && r.when.every((c) => matches(c, facts)),
      );
      if (!rule) break;
      fired.add(rule.id);
      facts.set(rule.then.set, rule.then.to);
      trace.push({ ruleId: rule.id, set: rule.then.set, to: rule.then.to });
    }
    return { facts, trace, version: this.version };
  }
}
```

规则本身读起来就像欺诈团队的策略文档。两条规则提升风险等级，一条规则把一个升高的等级变成一次人工审核，而一个默认规则会批准任何其他规则没有作出决定的订单。注意 `"missing"` 条件是如何防止一条较低优先级的规则推翻一条较高优先级的规则已经作出的决定的。

```typescript
const fraudRules: Rule[] = [
  {
    id: "decline-repeat-chargebacks",
    description: "Two or more chargebacks in the past year: decline",
    priority: 100,
    when: [{ fact: "chargebacksLastYear", op: "gte", value: 2 }],
    then: { set: "decision", to: "decline" },
  },
  {
    id: "new-customer-large-order",
    description: "Account younger than 30 days ordering over $500",
    priority: 50,
    when: [
      { fact: "accountAgeDays", op: "lt", value: 30 },
      { fact: "orderTotalCents", op: "gt", value: 50_000 },
    ],
    then: { set: "riskTier", to: "elevated" },
  },
  {
    id: "freight-forwarder",
    description: "Shipping address belongs to a known freight forwarder",
    priority: 50,
    when: [{ fact: "shipsToFreightForwarder", op: "eq", value: true }],
    then: { set: "riskTier", to: "elevated" },
  },
  {
    id: "elevated-risk-review",
    description: "Elevated risk without a decision goes to manual review",
    priority: 10,
    when: [
      { fact: "riskTier", op: "eq", value: "elevated" },
      { fact: "accountType", op: "neq", value: "verified-business" },
      { fact: "decision", op: "missing" },
    ],
    then: { set: "decision", to: "manual-review" },
  },
  {
    id: "default-approve",
    description: "Approve anything no other rule decided",
    priority: 0,
    when: [{ fact: "decision", op: "missing" }],
    then: { set: "decision", to: "approve" },
  },
];

const engine = new RulesEngine(fraudRules, "fraud-rules-2026-12-01");

const { facts, trace, version } = engine.run({
  orderId: "81723",
  orderTotalCents: 72_500,
  accountAgeDays: 6,
  accountType: "consumer",
  chargebacksLastYear: 0,
  shipsToFreightForwarder: false,
});

console.log(facts.get("decision")); // "manual-review"
console.log(version, trace.map((f) => f.ruleId));
// fraud-rules-2026-12-01 [ "new-customer-large-order", "elevated-risk-review" ]
```

轨迹直接回答了“为什么订单 81723 被扣留了？”，而在每一个决定中存储规则集的版本，可以让你在明年、在规则已经改变之后，仍然能够再次回答这个问题。

## 何时使用

- 决策逻辑是一大组小的、大多相互独立的、经常变化的条件，例如定价、资格认定、欺诈筛查、核保或促销。
- 策略的所有者需要通过一个经过审查的工作流、按照自己的节奏调整规则，而无需对应用程序进行一次完整的发布。
- 每一个决定都必须是可以解释和审计的，并记录下在哪一个规则集版本之下触发了哪些规则。
- 同样的规则必须在好几个地方运行（一个网页结账、一个批处理作业、一个后台工具），所以把它们集中起来可以避免偏差。
- 结论是层层建立在彼此之上的，否则你就得手工编写一个脆弱的求值顺序。

## 何时不使用

- 逻辑是一个只有少数几个分支的稳定算法。一个命名良好的函数或一个[策略模式](../策略模式/)更清晰，也更容易调试。
- 你需要在代码中组合少数几个可复用的谓词。[规约模式](../规约模式/)无需引擎就能给你可组合的、经过类型检查的条件。
- 主要的动机是“业务用户会自己编写规则”，却没有人打算审查、版本化或测试它们。这会产生用一种更糟糕的语言写成的未经测试的代码。
- 规则语言正在长出循环、变量和函数调用。你正在你的程序内部构建一种编程语言，即[内部平台效应](../内部平台效应/)。
- 决定的内容是授权或基础设施策略。一个专门的[策略即代码](../策略即代码/)引擎比一个通用的业务规则引擎更合适。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 规则小巧、可读，并且可以单独测试 | 行为是从规则的相互作用中涌现出来的，很难从任何单条规则中预测 |
| 策略可以在不编辑控制流的情况下改变 | 一门需要学习、版本化、审查和部署的第二“语言” |
| 通过触发轨迹内置了解释 | 调试规则链需要专门的工具和耐心 |
| 一个规则集可以服务于好几个应用程序 | 通用的事实映射失去了编译器的类型检查 |
| 冲突消解和链式推理在引擎中统一处理一次 | 很容易滑向一个无法维护的内部平台 |

核心矛盾在于灵活性与可理解性之间。每一个让规则更容易被单独修改的步骤（更少的代码、更少的仪式、无需部署），都会让系统的整体行为更难看清。出路在于把规则集当作一等的产物来对待：把它保存在版本控制或一个带有历史的存储中，要求对修改进行审查，针对每一个新版本运行一套由真实案例构成的回归测试，并让引擎的范围保持足够窄，使得仍然有人能够把所有的规则装在脑子里。

## 实现要点

- **为规则集标注版本，并在每一个决定中记录这个版本。** 没有这一点，在一次修改之后就无法重现轨迹。
- **用黄金案例进行测试。** 保存一个由真实的、经过匿名化的输入及其预期决定构成的库，并针对每一次提议的规则修改运行它。出人意料的差异正是这项工作的意义所在。
- **在加载时校验规则。** 检查每一个事实名称都是已知的，运算符与事实类型相匹配，并且标识符是唯一的。无类型的 JSON 规则是悄无声息的失败的一个常见来源。
- **防范循环。** 让每一条规则最多触发一次（不应期，refraction）是最简单的防范措施。如果规则可以重复触发，就要限制循环的次数，并在超出时大声地失败。
- **对于扁平的、不进行链式推理的逻辑，偏爱决策表。** 一张[决策表](https://en.wikipedia.org/wiki/Decision_table)，正如决策模型与表示法（DMN）规范所标准化的那样，对业务读者来说比一个链式的规则集更容易理解。
- **让事实不能从外部被修改。** 在一次运行期间，引擎应当拥有工作内存；调用者在之后读取结果。
- **把决定与执行分开。** 让规则产生结论，并让应用代码根据结论采取行动（发送邮件、扣款）。带有副作用的规则很难测试，也无法重放。

## 已知应用

- Drools，一个实现了一种源自 Rete 的算法、并支持 DMN 决策表的开源 Java 规则引擎。
- Jess，即 Java Expert System Shell，在 Ernest Friedman-Hill 的 *Jess in Action* 中有所描述。
- json-rules-engine，一个对以 JSON 表达的规则进行求值的 JavaScript 库，在精神上与上面的示例相似。
- 诸如 IBM Operational Decision Manager 和 FICO Blaze Advisor 之类的商业决策管理平台，被广泛用于保险核保和信贷决策。

## 相关模式

- [规约模式](../规约模式/)：代码中的可组合谓词；当你需要可复用的条件而不需要引擎时，这是一个更轻量的替代方案。
- [策略模式](../策略模式/)：替换整个算法；当只有少数几种截然不同的行为、而不是许多条小规则时，优先选择它。
- [解释器模式](../解释器模式/)：引擎在内部用来对一种规则语言进行求值的模式。
- [责任链模式](../责任链模式/)：按照一个固定的顺序沿着处理器传递一个请求；而规则引擎根据优先级和事实动态地选择顺序。
- [策略即代码](../策略即代码/)：针对授权和基础设施的规则，通常带有一个专门的引擎和语言。
- [硬编码](../硬编码/)：相反的极端，每一个策略值都被写死在源代码中。
- [内部平台效应](../内部平台效应/)：当一个规则引擎的语言成长为一种通用编程语言时，它就会变成的样子。
- [领域模型](../领域模型/)：业务逻辑的另一个归宿，放在丰富的对象内部，而不是外部的规则中。

## 参考文献与延伸阅读

- Martin Fowler，“RulesEngine”，martinfowler.com，2009 年。<https://martinfowler.com/bliki/RulesEngine.html>
- Martin Fowler 与 Rebecca Parsons，*Domain-Specific Languages*，Addison-Wesley，2010 年。包含“Production Rule System”模式。<https://martinfowler.com/dslCatalog/productionRule.html>
- Charles L. Forgy，“Rete: A Fast Algorithm for the Many Pattern/Many Object Pattern Match Problem”，*Artificial Intelligence* 19(1)，1982 年。<https://doi.org/10.1016/0004-3702(82)90020-0>
- Ernest Friedman-Hill，*Jess in Action: Rule-Based Systems in Java*，Manning，2003 年。
- Drools 文档。<https://docs.drools.org/>
- json-rules-engine，GitHub 代码仓库。<https://github.com/CacheControl/json-rules-engine>
- Wikipedia，“Business rules engine”。<https://en.wikipedia.org/wiki/Business_rules_engine>
- Wikipedia，“Decision Model and Notation”。<https://en.wikipedia.org/wiki/Decision_Model_and_Notation>
