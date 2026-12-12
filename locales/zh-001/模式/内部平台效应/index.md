---
title: 内部平台效应
slug: 内部平台效应
category: anti-patterns
kind: anti-pattern
summary: 一个系统被做得如此可配置，以至于它变成了它所构建于其上的那个平台的一个更慢、更弱的复制品。
aliases:
  - 内部平台效应
  - 内部平台
  - Inner Platform
tags:
  - over-engineering
  - configurability
  - abstraction
  - maintainability
related:
  - 第二系统效应
  - 重新发明轮子
  - 规则引擎
  - 实体-属性-值模型
  - 硬编码
  - 夸夸其谈通用性
  - 解释器模式
  - 外部化配置
---
# 内部平台效应

## 概要

当一个团队让一个应用程序变得如此可定制、如此通用、如此“任何人都可以在不部署的情况下修改它”，以至于这个应用程序长出了它自己的类型系统、它自己的查询语言、它自己的控制流，并最终长出了它自己的没有调试器的编程语言时，就发生了内部平台效应。结果是它所运行的平台（数据库、语言、操作系统）的一个复制品，只不过更慢、更不安全、没有任何工具，并且只有构建它的人才能理解。你最终又是在写程序，只不过用的是一门更糟糕的语言。

## 别名

内部平台（Inner Platform）。这个名称来自 Alex Papadimoulis，他在 2006 年 4 月于 The Daily WTF 上把它描述为“把一个系统设计得如此可定制，以至于它最终变成了它在设计时所使用的那个平台的一个拙劣复制品”的结果。这个想法比这个名称更古老：[格林斯潘第十定律](https://en.wikipedia.org/wiki/Greenspun%27s_tenth_rule)开玩笑说，任何足够复杂的 C 或 Fortran 程序都包含着一个临时拼凑的、非正式规定的、充满缺陷的、缓慢的 Common Lisp 一半功能的实现。相关的观察还包括“软编码”以及“变成了一门语言的配置”问题。

## 症状

- **一张名叫 `Tables` 或 `Fields` 的表。** 数据库模式描述的是一个模式：`entity`、`attribute`、`value` 列，或者一张每一个功能都要通过它来读取的 `custom_fields` 表。这是在真正的表就足够的地方使用了[实体-属性-值模型](../实体-属性-值模型/)。
- **带有控制流的配置。** 包含 `if`、`and`、`or`、循环、变量赋值或者对其他配置条目的引用的 JSON 或 YAML（YAML Ain't Markup Language）文件。一旦配置有了条件语句，它就是没有编译器的代码。
- **一个自制的表达式求值器。** 在某个地方有一个函数，它遍历一棵由 `{ op: "gt", left: ..., right: ... }` 节点组成的树。上个季度它长出了字符串函数，这个季度又长出了日期运算。
- **“业务用户可以修改它”，而工程部门之外从来没有人这样做过。** Papadimoulis 的关键观察是：定制变得如此复杂，以至于只有程序员才能修改它。所承诺的自助服务从未到来。
- **平台已经拥有的功能被重建了。** 在数据库的授权之上构建的定制权限系统，在数据库的事务之上构建的定制事务日志，在语言的类型之上构建的定制类型检查。
- **工具本来能捕捉到的缺陷。** 规则字段名中的拼写错误在生产环境中于运行时失败，因为没有任何编译器、代码检查工具或测试运行器能理解这门内部语言。
- **通过在数据库中打印语句来调试。** 你无法在一条规则内部设置断点，所以开发者向一张表中添加日志行。

## 成因

- **想要避免部署的真实愿望。** 发布既缓慢又痛苦，所以团队把逻辑移到了不需要发布就能修改的地方。根本的问题（缓慢的交付）仍未解决，而变通方法却在不断增长。
- **预期中却从未到来的变化。** 设计者想象出每一种可能的未来规则，并构建一个通用的引擎来表达它们全部。这是架构规模上的[夸夸其谈通用性](../夸夸其谈通用性/)。
- **不信任开发者或修改流程。** “我们会让业务部门来配置它”有时是一种绕过缓慢的代码审批流程的方式。
- **元问题的吸引力。** 构建一个通用的引擎比构建第五条折扣规则更有趣。Fred Brooks 的[第二系统效应](../第二系统效应/)描述了一种相关的冲动，即想要一次性纳入每一个想法。
- **对平台的无知。** 一个不知道数据库支持 JSON 列、检查约束或视图的团队，会在应用程序中再次构建这些东西。
- **渐进的漂移。** 它从一个标志开始，变成一个标志列表，变成一个条件，然后是一个带有 `and` 的条件，然后是嵌套的条件，然后是变量。没有任何单独的一步看起来像是在构建一门语言。

## 后果

- **你失去了平台的工具。** 编译器、类型检查器、IDE（集成开发环境）导航、重构工具、调试器、性能分析器、测试框架、代码评审差异以及版本历史，都作用于代码。它们之中没有一个能作用于一张 `rules` 表中的行。
- **性能受损。** 每一个操作都要经过一个本身运行在平台之上的解释器。一个本来只需一次索引查找的 EAV（实体-属性-值）查询，变成了十几次查询规划器无法优化的自连接。
- **完整性消失了。** 那些本来由数据库或编译器强制执行的外键、检查约束和类型，必须手工重新实现，而通常它们并没有被重新实现。
- **只有专家才能修改它。** 内部语言没有文档，没有 Stack Overflow，也没有值得一读的错误信息。知识集中在一两个人身上，这助长了一种[英雄开发者](../英雄开发者/)的动态。
- **修改变得更有风险，而不是更安全。** 一次绕过了代码评审和测试的配置修改，可以像一次糟糕的部署一样轻易地让生产环境瘫痪，而且可见性更低。
- **内部平台不断增长。** 每一个缺失的功能（循环、函数、错误处理）都是按需添加的。只要有足够的时间，它就会收敛为一门通用语言，一门偶然设计出来的语言。

## 示例

一家网上商店希望营销部门能在没有工程部门参与的情况下创建促销活动。团队构建了一个“促销规则引擎”，其中规则以 JSON 文档的形式存储，并带有一门小型的表达式语言。

```typescript
type Expr =
  | { op: "literal"; value: number | string | boolean }
  | { op: "field"; path: string }
  | { op: "var"; name: string }
  | { op: "gt" | "lt" | "eq"; left: Expr; right: Expr }
  | { op: "and" | "or"; args: Expr[] }
  | { op: "mul" | "add" | "sub"; left: Expr; right: Expr }
  | { op: "if"; cond: Expr; then: Expr; else: Expr }
  | { op: "let"; name: string; value: Expr; body: Expr }
  | { op: "sum"; listPath: string; itemExpr: Expr };

interface PromotionRow { id: string; name: string; active: boolean; discountExpr: Expr }

type Scope = Record<string, unknown>;

function lookup(obj: unknown, path: string): unknown {
  return path.split(".").reduce<unknown>(
    (acc, key) => (acc as Record<string, unknown> | undefined)?.[key],
    obj,
  );
}

// The interpreter grows a new case every sprint.
function evaluate(expr: Expr, ctx: unknown, scope: Scope = {}): unknown {
  switch (expr.op) {
    case "literal": return expr.value;
    case "field": return lookup(ctx, expr.path);
    case "var": return scope[expr.name];
    case "gt": return Number(evaluate(expr.left, ctx, scope)) > Number(evaluate(expr.right, ctx, scope));
    case "lt": return Number(evaluate(expr.left, ctx, scope)) < Number(evaluate(expr.right, ctx, scope));
    case "eq": return evaluate(expr.left, ctx, scope) === evaluate(expr.right, ctx, scope);
    case "and": return expr.args.every((a) => Boolean(evaluate(a, ctx, scope)));
    case "or": return expr.args.some((a) => Boolean(evaluate(a, ctx, scope)));
    case "mul": return Number(evaluate(expr.left, ctx, scope)) * Number(evaluate(expr.right, ctx, scope));
    case "add": return Number(evaluate(expr.left, ctx, scope)) + Number(evaluate(expr.right, ctx, scope));
    case "sub": return Number(evaluate(expr.left, ctx, scope)) - Number(evaluate(expr.right, ctx, scope));
    case "if": return evaluate(expr.cond, ctx, scope) ? evaluate(expr.then, ctx, scope) : evaluate(expr.else, ctx, scope);
    case "let": return evaluate(expr.body, ctx, { ...scope, [expr.name]: evaluate(expr.value, ctx, scope) });
    case "sum": {
      const items = (lookup(ctx, expr.listPath) as unknown[] | undefined) ?? [];
      return items.reduce<number>((total, item) => total + Number(evaluate(expr.itemExpr, item, scope)), 0);
    }
  }
}

// "Gold customers get 10% off carts over $100", as stored in the database.
const goldTenPercent: PromotionRow = {
  id: "promo-17",
  name: "Gold 10%",
  active: true,
  discountExpr: {
    op: "let",
    name: "subtotal",
    value: { op: "sum", listPath: "items", itemExpr: { op: "mul", left: { op: "field", path: "qty" }, right: { op: "field", path: "priceCents" } } },
    body: {
      op: "if",
      cond: { op: "and", args: [
        { op: "eq", left: { op: "field", path: "customer.tier" }, right: { op: "literal", value: "gold" } },
        { op: "gt", left: { op: "var", name: "subtotal" }, right: { op: "literal", value: 10_000 } },
      ] },
      then: { op: "mul", left: { op: "var", name: "subtotal" }, right: { op: "literal", value: 0.1 } },
      else: { op: "literal", value: 0 },
    },
  },
};

const cart = { customer: { tier: "gold" }, items: [{ sku: "KETTLE", qty: 1, priceCents: 12_000 }] };
console.log(evaluate(goldTenPercent.discountExpr, cart)); // 1200
```

TypeScript 代码本身没有问题。问题在于它已经变成了什么：一门带有 `let`、`if` 和 `sum` 的小型 Lisp，以 JSON 的形式存储。营销部门从来没有人手工写过一条这样的规则；工程师编写它们，把它们粘贴到一个管理界面中，然后祈祷。`"customer.tier"` 中的一个拼写错误会悄悄地产生 `undefined`，所以这条规则永远不会触发，而直到有顾客投诉之前都没有人注意到。规则没有单元测试，代码评审中没有差异，并且在重命名 `customer.tier` 之前，没有办法找到每一条读取它的规则。下个季度的需求（“只在工作日，并且不与免运费叠加”）意味着要向解释器中添加日期函数以及规则排序的概念。这个引擎已经重新实现了变量、条件语句和迭代，而这些 TypeScript 一直都有。

## 重构后的方案

把逻辑放回宿主语言之中，并只让参数是可配置的。问一问每周实际变化的是什么。通常是一小组数字和列表（门槛、百分比、符合条件的等级、日期），而规则的形态很少变化，并且当它们变化时，值得进行一次代码评审。

```typescript
interface CartItem { sku: string; qty: number; priceCents: number }
interface Cart { customerTier: "standard" | "silver" | "gold"; items: CartItem[] }

const subtotalOf = (cart: Cart): number =>
  cart.items.reduce((sum, i) => sum + i.qty * i.priceCents, 0);

// Each promotion kind is ordinary, typed, tested code.
interface Promotion {
  readonly id: string;
  discountCents(cart: Cart, now: Date): number;
}

interface TierThresholdParams {
  id: string;
  tiers: ReadonlyArray<Cart["customerTier"]>;
  minSubtotalCents: number;
  percentOff: number;
  validFrom: Date;
  validUntil: Date;
}

class TierThresholdPromotion implements Promotion {
  constructor(private readonly p: TierThresholdParams) {
    if (p.percentOff <= 0 || p.percentOff > 50) throw new RangeError(`percentOff out of range for ${p.id}`);
  }
  get id(): string { return this.p.id; }
  discountCents(cart: Cart, now: Date): number {
    if (now < this.p.validFrom || now > this.p.validUntil) return 0;
    if (!this.p.tiers.includes(cart.customerTier)) return 0;
    const subtotal = subtotalOf(cart);
    return subtotal > this.p.minSubtotalCents ? Math.round((subtotal * this.p.percentOff) / 100) : 0;
  }
}

// Marketing edits parameters through a validated form; engineers add new kinds in code.
type PromotionConfig = { kind: "tier-threshold" } & Omit<TierThresholdParams, "validFrom" | "validUntil"> & {
  validFrom: string;
  validUntil: string;
};

function buildPromotion(cfg: PromotionConfig): Promotion {
  switch (cfg.kind) {
    case "tier-threshold":
      return new TierThresholdPromotion({ ...cfg, validFrom: new Date(cfg.validFrom), validUntil: new Date(cfg.validUntil) });
  }
}

const promo = buildPromotion({
  kind: "tier-threshold", id: "promo-17", tiers: ["gold"],
  minSubtotalCents: 10_000, percentOff: 10,
  validFrom: "2026-11-01T00:00:00Z", validUntil: "2026-12-31T23:59:59Z",
});
const cart: Cart = { customerTier: "gold", items: [{ sku: "KETTLE", qty: 1, priceCents: 12_000 }] };
console.log(promo.discountCents(cart, new Date("2026-12-01T12:00:00Z"))); // 1200
```

各种促销类型构成了一个[策略模式](../策略模式/)家族：每一种都是一个编译器会检查、IDE 可以导航、单元测试能够覆盖的类。可配置的表面是一个带有类型的记录，在边界处进行验证，营销部门可以真正地编辑它，因为它询问的是“等级”、“最低金额”和“百分比”，而不是一棵表达式树。当营销部门要求一种新的促销类型时，一位工程师在一个下午就能添加一个类，然后它通过正常的流水线发布。如果部署太慢，让人觉得这无法接受，那就修复[部署流水线](../部署流水线/)，而不是绕过它。

如何从一个现有的内部平台迁移到那里：

1. **清点规则实际在做什么。** 查询规则表并按形态分组。你通常会发现少数几种不同的模式，只是参数不同。
2. **把每一种模式写成一个类或函数**，并用特征测试让每一条现有的规则同时经过解释器和新代码，然后比较结果。
3. **把这些行迁移为参数记录**，一次一种形态，并在解释器的功能失去最后一个使用者时删除它们。
4. **只有在逃生舱口被使用的情况下才保留它。** 如果有一两条规则确实是一次性的，也把它们写成代码。
5. **把剩下的真正的配置**（功能开关、门槛）移到[外部化配置](../外部化配置/)或一个[功能开关](../功能开关/)系统中，它们是为值而不是为逻辑而设计的。

## 何时使用

在有些情况下，在你的平台内部构建一个平台本身就是产品，或者其成本是合理的：

- **你在构建一个平台。** 电子表格公式、工作流构建器、低代码工具和游戏模组系统都是有意为之的内部平台；它们的用户就是顾客，而团队会在编辑器、文档、错误信息和测试方案上进行投资。
- **不受信任的或第三方的代码必须被沙箱隔离。** 一门只能触及你所暴露的东西的受限语言（正如 Java 平台为了可移植性和隔离而被设计的那样），比运行任意的宿主代码更安全。
- **存在一个真实的领域专家受众，并且已经观察到他们在使用它。** 维护着数百条规则的精算师或税务专家，可以证明一个[规则引擎](../规则引擎/)或一门[领域特定语言](https://en.wikipedia.org/wiki/Domain-specific_language)是合理的，尤其是一个带有工具支持的成熟现成方案。
- **跨越截然不同的宿主的可移植性。** 在笨拙的或不可移植的底层服务之上的一个抽象层，可能值得一个单薄的内部平台，只要它保持单薄。

## 何时不使用

- **当工程师是唯一编辑“配置”的人时。** 那么它就是用一门更糟糕的语言写的代码。用真正的语言来写它。
- **当动机是避免缓慢的部署时。** 修复发布流程；一条更快的流水线对每一次修改都有帮助，而一个规则引擎只对那些它能够表达的修改有帮助。
- **当数据库已经提供了这个功能时。** 在发明一个 EAV 模式之前，先使用真正的表、列、约束和 JSON 列。
- **当变化只是少数几个参数时。** 一个带有类型的配置记录就足够了。相反的失败，即对每一个门槛进行[硬编码](../硬编码/)，同样很糟糕，但治疗的方法是参数，而不是一门语言。
- **当你无法负担内部语言的工具时。** 没有编辑器、验证、测试和版本管理，内部平台的成本会高于它所取代的代码。

## 相关模式

- [第二系统效应](../第二系统效应/)：想要构建一个通用的、无所不包的版本的冲动；内部平台常常作为第二系统的一部分出现。
- [重新发明轮子](../重新发明轮子/)：重建一个已有的库或工具。内部平台效应是一种特殊情况，即你重新发明的轮子就是你所站立的那个平台。
- [规则引擎](../规则引擎/)：内部规则语言的正当的、有意为之的版本。区别在于意图、受众以及在工具上的投入。
- [实体-属性-值模型](../实体-属性-值模型/)：带有数据库风味的内部平台，把模式作为数据来存储。
- [硬编码](../硬编码/)：相反的极端；健康的中间状态是用代码表达逻辑，用配置表达值。
- [夸夸其谈通用性](../夸夸其谈通用性/)：构建没有人要求的灵活性的代码异味，内部平台在系统规模上体现了这一点。
- [解释器模式](../解释器模式/)：内部平台通常会重新发明的设计模式，而且常常是在不知不觉中。
- [外部化配置](../外部化配置/)：那些确实随着环境或时间而变化的值所属的地方。

## 参考文献与延伸阅读

- Alex Papadimoulis，“The Inner-Platform Effect”，The Daily WTF，2006 年 4 月 21 日。为这个反模式命名的文章。<https://thedailywtf.com/articles/The_Inner-Platform_Effect>
- Wikipedia，“Inner-platform effect”。<https://en.wikipedia.org/wiki/Inner-platform_effect>
- Wikipedia，“Entity–attribute–value model”。<https://en.wikipedia.org/wiki/Entity%E2%80%93attribute%E2%80%93value_model>
- Wikipedia，“Greenspun's tenth rule”。<https://en.wikipedia.org/wiki/Greenspun%27s_tenth_rule>
- Frederick P. Brooks Jr.，*The Mythical Man-Month: Essays on Software Engineering*，纪念版，Addison-Wesley，1995 年。关于过于通用的设计所具有的吸引力的文章“The Second-System Effect”。
- William J. Brown、Raphael C. Malveau、Hays W. "Skip" McCormick III 和 Thomas J. Mowbray，*AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*，Wiley，1998 年。
- Martin Fowler，*Domain-Specific Languages*，Addison-Wesley，2010 年。一门嵌入式或外部语言何时值得构建，以及如何让它保持小巧。
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。涵盖了夸夸其谈的通用性以及移除未被使用的灵活性的重构手法。<https://refactoring.com/>
- Bill Karwin，*SQL Antipatterns: Avoiding the Pitfalls of Database Programming*，Pragmatic Bookshelf，2010 年。其中关于实体-属性-值的一章描述了这个问题的数据库形式。
