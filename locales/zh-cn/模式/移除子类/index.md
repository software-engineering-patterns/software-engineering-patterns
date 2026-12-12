---
title: 移除子类
slug: 移除子类
category: refactorings
kind: refactoring
summary: 用超类上的一个字段取代那些不再承载足够独特行为的子类，使变化成为数据而不是一个类型。
aliases:
  - 移除子类
  - 以字段取代子类
  - Replace Subclass with Fields
tags:
  - refactoring
  - inheritance
  - simplification
related:
  - 以子类取代类型码
  - 折叠继承体系
  - 以工厂函数取代构造函数
  - 冗赘的元素
  - 夸夸其谈通用性
  - 提炼函数
  - 内联类
---
# 移除子类

## 概要

移除子类取出一组只在少许数据上有所不同、或者根本没有任何不同的子类，并用超类上的一个字段取代它们。过去以“这是哪一个类？”来表达的变化，变成了“这个字段保存着什么值？”。在 Martin Fowler 的 *Refactoring* 第 1 版中，它被称为 Replace Subclass with Fields（以字段取代子类）；第 2 版为它重新命名，并让它成为[以子类取代类型码](../以子类取代类型码/)的逆操作。

## 动机

子类，也就是[继承](https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming))所给你的工具，是一种表达行为变化的好方式。它们是一种表达数据变化的笨重方式。每一个子类都是一个读者必须找到、理解并记在心里的类型，而一个层次结构会诱使人们相信这些种类的行为是不同的。当它们并非如此时，层次结构就会误导人。

子类会以几种常见的方式变得空洞：

- **它们是在需要之前就被构建出来的。** 有人预期每一个种类都会长出它自己的规则，而这从来都没有发生。那就是[夸夸其谈通用性](../夸夸其谈通用性/)。
- **它们的行为搬走了。** 一次重构把有意思的逻辑搬移到了一个服务、一个策略对象或者一张查找表之中，只给每一个子类留下了一个返回常量的 getter。
- **它们现在的不同之处在于配置，而不是代码。** 业务人员想要通过一个管理页面添加一个新的种类。如果每一个种类都是一个类，那么每一个新的种类都是一次部署。

在所有这三种情况下，子类都是一个[冗赘的元素](../冗赘的元素/)：理解它的代价超过了它所带来的回报的结构。Fowler 自己在第 2 版中的示例是一个带有 `Male` 和 `Female` 子类的 `Person` 类，这些子类只回答一个性别代码；这些子类所做的事情，没有一样是一个字段做不到的。

重点不在于继承是坏的。而在于代码的形态应当与变化的形态相匹配。如果各个种类在它们*做*什么上有所不同，子类就是合适的。如果它们只在它们*是*什么上有所不同，一个字段就是合适的。当变化在你脚下发生了改变时，移除子类就是你从第一种形态迁移到第二种形态的方式。

## 做法

这些步骤遵循 Fowler 的第 2 版。每一步之后都进行测试。

1. **把子类的构造包装在工厂函数之中。** 对每一个子类构造函数使用[以工厂函数取代构造函数](../以工厂函数取代构造函数/)，使调用方不再写 `new DigitalProduct(...)`。如果子类的选择是由一个条件判断做出的（例如，在解析一条记录时），就把那个条件判断搬移到一个单一的工厂之中。
2. **封装类型测试。** 如果有任何代码用 `instanceof` 检查子类，就使用[提炼函数](../提炼函数/)把每一项检查包装在一个命名良好的函数之中，然后把它作为一个方法（`isDigital()`）搬移到超类之上。现在层次结构之外没有任何东西依赖于子类的名称了。
3. **在超类上创建一个字段**来表示这种变化。通过构造函数初始化它。
4. **修改那些引用了子类的方法**，让它们使用新的字段。每一个返回常量的被覆写的 getter，都变成对这个字段的一次读取（或者一次以它为键的查找）。
5. **删除子类。** 更新工厂，让它用正确的字段值调用超类构造函数。
6. **测试。** 对每一个子类重复第 4 到第 6 步。

第 2 步是人们会跳过、然后后悔的那一步。模板、序列化器或分析事件中的一项 `instanceof` 检查，在类被删除之后，如果你幸运的话会以一个编译错误的形式存留下来，而如果代码是无类型的，它就会变成一项悄无声息地为假的检查。

## 示例

一家网上商店有一个带有两个子类的 `Product` 基类。多年以前，它们有着不同的定价逻辑；那段逻辑现在位于一个税务服务之中。剩下的是：

```typescript
export abstract class Product {
  constructor(
    readonly sku: string,
    readonly name: string,
    readonly priceCents: number,
  ) {}

  abstract get requiresShipping(): boolean;
  abstract get taxCategory(): "physical-goods" | "digital-services";
}

export class PhysicalProduct extends Product {
  constructor(sku: string, name: string, priceCents: number, readonly weightGrams: number) {
    super(sku, name, priceCents);
  }
  get requiresShipping(): boolean {
    return true;
  }
  get taxCategory(): "physical-goods" {
    return "physical-goods";
  }
}

export class DigitalProduct extends Product {
  get requiresShipping(): boolean {
    return false;
  }
  get taxCategory(): "digital-services" {
    return "digital-services";
  }
}

// Elsewhere in the checkout code
function shippingWeightGrams(cart: Product[]): number {
  return cart
    .filter((p): p is PhysicalProduct => p instanceof PhysicalProduct)
    .reduce((sum, p) => sum + p.weightGrams, 0);
}

const cart: Product[] = [
  new PhysicalProduct("MUG-01", "Ceramic mug", 1_250, 410),
  new DigitalProduct("EBK-22", "Brewing guide (PDF)", 900),
];
```

商品目录团队现在想要销售礼品卡，它们是实物的（需要配送），但按照服务来征税。使用子类的话，这意味着第三个类，而将来的每一种组合都意味着又一个类。

**第 1 步：工厂。** 调用方不再提及子类的名称。

```typescript
export function createPhysicalProduct(sku: string, name: string, priceCents: number, weightGrams: number): Product {
  return new PhysicalProduct(sku, name, priceCents, weightGrams);
}

export function createDigitalProduct(sku: string, name: string, priceCents: number): Product {
  return new DigitalProduct(sku, name, priceCents);
}
```

**第 2 步：封装类型测试。** 结账中的 `instanceof` 变成了一个由商品来回答的问题。

```typescript
// On Product
get isShippable(): boolean {
  return this.requiresShipping;
}
```

`shippingWeightGrams` 现在根据 `p.isShippable` 进行过滤，并读取 `weightGrams`，你马上就会把它上移。

**第 3 到第 5 步：用字段取代子类。** 两个相互独立的事实，“它是否需要配送？”和“它如何征税？”，变成了两个字段。重量作为一个字段被上移，对于不需要配送的东西，它的值是零。

```typescript
type TaxCategory = "physical-goods" | "digital-services";
type Fulfillment = "ship" | "download";

interface ProductSpec {
  sku: string;
  name: string;
  priceCents: number;
  fulfillment: Fulfillment;
  taxCategory: TaxCategory;
  weightGrams?: number;
}

export class Product {
  readonly sku: string;
  readonly name: string;
  readonly priceCents: number;
  readonly fulfillment: Fulfillment;
  readonly taxCategory: TaxCategory;
  readonly weightGrams: number;

  constructor(spec: ProductSpec) {
    if (spec.fulfillment === "ship" && spec.weightGrams === undefined) {
      throw new Error(`Shippable product ${spec.sku} needs a weight`);
    }
    this.sku = spec.sku;
    this.name = spec.name;
    this.priceCents = spec.priceCents;
    this.fulfillment = spec.fulfillment;
    this.taxCategory = spec.taxCategory;
    this.weightGrams = spec.fulfillment === "ship" ? (spec.weightGrams ?? 0) : 0;
  }

  get isShippable(): boolean {
    return this.fulfillment === "ship";
  }
}

export function createPhysicalProduct(sku: string, name: string, priceCents: number, weightGrams: number): Product {
  return new Product({ sku, name, priceCents, weightGrams, fulfillment: "ship", taxCategory: "physical-goods" });
}

export function createDigitalProduct(sku: string, name: string, priceCents: number): Product {
  return new Product({ sku, name, priceCents, fulfillment: "download", taxCategory: "digital-services" });
}

function shippingWeightGrams(cart: readonly Product[]): number {
  return cart.filter((p) => p.isShippable).reduce((sum, p) => sum + p.weightGrams, 0);
}
```

而礼品卡不再是一个新的类了。它是一种新的值的组合，同样可以很容易地来自商品目录数据库：

```typescript
const cart = [
  createPhysicalProduct("MUG-01", "Ceramic mug", 1_250, 410),
  createDigitalProduct("EBK-22", "Brewing guide (PDF)", 900),
  new Product({
    sku: "GC-50",
    name: "Gift card, $50",
    priceCents: 5_000,
    fulfillment: "ship",
    taxCategory: "digital-services",
    weightGrams: 20,
  }),
];

console.log(shippingWeightGrams(cart)); // 430
```

有两点值得注意。首先，工厂保留了下来。它们很廉价，它们记录了常见的情况，并且它们意味着删除子类没有触及任何调用方。其次，移除子类暴露出“实物与数字”实际上是两个相互独立的维度。层次结构把它们熔合在了一起；字段把它们分开了。这是这项重构一种常见而有用的副作用。

## 何时使用

- **当子类只是覆写一些返回常量的 getter 时。** 那是装扮成类型的数据。
- **当新的种类应当是配置时。** 如果产品经理或运营人员需要在不进行部署的情况下添加种类，那么这些种类就必须是数据。
- **当子类是投机性的时。** 层次结构是为一种从未到来的分歧而设计的。
- **当行为已经搬走时。** 在行为搬移到一个服务、一张策略表或者一个[策略模式](../策略模式/)对象之中以后，子类常常就成了空壳。
- **当层次结构熔合了相互独立的维度时。** 如果你发现自己想要一个 `ShippableDigitalProduct`，那么为每一个维度准备独立的字段是一个更好的模型。

## 何时不使用

- **当子类仍然持有真正的行为时。** 如果 `PhysicalProduct` 计算体积重量，而 `DigitalProduct` 生成许可证密钥，那么移除它们就意味着要把那些逻辑推进针对新字段的条件判断之中，而那正是你随后不得不撤销的[重复的 switch](../重复的-switch/)异味。
- **当子类携带着对其他子类毫无意义的字段时。** 把它们上移，意味着每一个实例都携带着可选的字段，而类型系统不再能阻止无效的状态。考虑改用一个可辨识联合类型。
- **当外部代码依赖于子类类型时。** 一个公共库 API、一种以类名为键的序列化格式，或者一个按类型装配的依赖注入容器，在你删除类之前都需要一份迁移计划。
- **当子类之间根本没有任何不同时。** 如果只有一个什么都没有增加的子类，也不需要任何类型字段，那么你想要的是[折叠继承体系](../折叠继承体系/)，它在不引入字段的情况下合并这些类。

## 逆向重构

[以子类取代类型码](../以子类取代类型码/)是它的逆操作。在一个系统的生命周期中，预期会来回往返：一个以字段起步的种类，一旦它的行为增长起来，就会赢得一个子类；而一个行为搬到了别处的子类，则会回去成为一个字段。

## 相关模式

- [以子类取代类型码](../以子类取代类型码/)：逆操作，当行为开始出现变化时，把一个类型字段提升为子类。
- [折叠继承体系](../折叠继承体系/)：当一个子类与它的父类不再有所不同时，把它合并到父类之中；移除子类适用于差异作为数据存留下来的情况。
- [以工厂函数取代构造函数](../以工厂函数取代构造函数/)：第一步，使删除子类不会破坏调用方。
- [提炼函数](../提炼函数/)：用于在把 `instanceof` 检查搬移到超类之上之前包装它们。
- [冗赘的元素](../冗赘的元素/)：一个做得太少、不足以证明自身存在价值的类的异味。
- [夸夸其谈通用性](../夸夸其谈通用性/)：那些为了一个从未到来的未来而添加的子类背后的异味。
- [内联类](../内联类/)：针对一个不再物有所值的委托对象的类似手法。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。第 12 章“Dealing with Inheritance”收录了移除子类。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Remove Subclass”，Refactoring 目录，refactoring.com。<https://refactoring.com/catalog/removeSubclass.html>
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 1 版（与 Kent Beck、John Brant、William Opdyke 和 Don Roberts 合著），Addison-Wesley，1999 年。以其最初的名称 Replace Subclass with Fields 出现的同一项重构。
- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。引言中关于类继承与对象组合的讨论。
- Joshua Kerievsky，*Refactoring to Patterns*，Addison-Wesley，2004 年。讨论了何时应当远离模式，包括过度设计的层次结构。
- TypeScript 手册，“Narrowing”，关于当变体携带着不同字段时的可辨识联合类型替代方案。<https://www.typescriptlang.org/docs/handbook/2/narrowing.html>
- Wikipedia，“Inheritance (object-oriented programming)”。<https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming)>
