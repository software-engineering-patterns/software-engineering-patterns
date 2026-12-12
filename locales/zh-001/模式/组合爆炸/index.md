---
title: 组合爆炸
slug: 组合爆炸
category: code-smells
kind: code-smell
summary: 许多几乎相同的方法或类，几个相互独立的选项的每一种组合各有一个，于是每添加一个选项，代码就成倍地增长。
aliases:
  - 组合爆炸
  - 类爆炸
  - 方法爆炸
  - Class Explosion
  - Method Explosion
tags:
  - maintainability
  - duplication
  - refactoring
  - object-oriented-design
related:
  - 规约模式
  - 装饰器模式
  - 桥接模式
  - 解释器模式
  - 策略模式
  - 标记参数
  - 平行继承体系
  - 重复代码
---
# 组合爆炸

## 概要

组合爆炸是代码为几个相互独立的选择的每一种组合都准备了一个方法或类时所散发的异味：`findByCategory`、`findByCategoryAndBrand`、`findByCategoryAndBrandUnderPrice`，诸如此类，或者 `CsvExporter`、`GzipCsvExporter`、`EncryptedGzipCsvExporter`。William C. Wake 在他的 *Refactoring Workbook* 中为它命名，而 Joshua Kerievsky 的 *Refactoring to Patterns* 也列出了它。这个名称借自数学，在那里[组合爆炸](https://en.wikipedia.org/wiki/Combinatorial_explosion)描述的是组合的数量增长得有多快。在代码中，三个是非选项就已经意味着八个变体。解药是让每一个选项成为一个可组合的部件，并在运行时把这些部件组合起来。

## 症状

- 由一个共同的词干加上一条不断增长的、由 `And`、`With` 或 `By` 连接起来的限定词尾巴构成的方法名。
- 把特性串联起来的类名：`RetryingAuditedSmsNotifier`。
- 90% 相同的函数体，只在它们包含哪些过滤条件、步骤或包装器上有所不同。
- 对功能请求的回答是“我们还没有针对那种组合的方法”，然后添加一个新的方法。
- 网格中的空洞：一些组合存在，另一些不存在，而没有人知道缺失的那些是被禁止的，还是只是从来没有被写过。
- 一个带有好几个[标记参数](../标记参数/)的函数，其函数体是一团针对它们的组合的条件判断。这是隐藏在一个签名之中的同一种异味。

## 危害

**增长是乘法式的。** 如果选项的规模分别为 N、M 和 K，那么完全覆盖需要 N 乘以 M 乘以 K 个变体。再添加一个是非选项，数量就会加倍。没有一个团队会把它们全部写出来，所以代码库最终得到的是一个任意的子集，由碰巧到来的那些请求所决定。

**重复是与生俱来的。** 每一个变体都重复着共享的逻辑。价格过滤条件中的一个缺陷必须在每一个按价格过滤的方法中被修复，而其中总会有一个被遗漏。参见[重复代码](../重复代码/)。

**API 是不可预测的。** 调用方无法猜测一种组合是否存在。他们阅读方法列表，找到最接近的那一个，然后在内存中过滤其余的部分，常常会加载比他们需要的多得多的数据。

**测试不可能完成。** 测试要么覆盖每一个变体（昂贵而重复），要么只覆盖一个样本（让大多数变体未经测试）。两者都无法告诉你每一个选项是否能单独工作，以及是否能与其他选项正确地组合，而这才是你真正想知道的。

**它阻碍了新的维度。** 一个诸如“还要按颜色过滤”之类的请求不再是一个功能；它是一个让方法数量翻倍的项目。团队开始因为代码的形态而拒绝合理的请求。

## 成因

- **恰好添加被要求的东西。** 每一个新的需求都以“按类别和品牌搜索”的形式到来，而最快的回答就是一个以此命名的方法。
- **把继承作为表达变化的唯一工具。** 每一个特性都通过子类化来添加，而每一对特性都需要它自己的子类。
- **照搬用户界面屏幕的查询方法。** 每一个屏幕都得到一个专用的仓储方法。
- **缺失的抽象。** 代码库中没有把“一个过滤条件”或“一个步骤”作为一个值的概念，所以组合无法被表示为数据；它不得不被表示为代码。

## 示例

一家网上商店的产品仓储已经长成了每个屏幕一个方法。

```typescript
interface Product {
  sku: string;
  category: string;
  brand: string;
  priceCents: number;
  stock: number;
  rating: number;
}

class ProductRepository {
  constructor(private readonly products: readonly Product[]) {}

  findByCategory(category: string): Product[] {
    return this.products.filter((p) => p.category === category);
  }
  findByCategoryUnderPrice(category: string, maxCents: number): Product[] {
    return this.products.filter((p) => p.category === category && p.priceCents <= maxCents);
  }
  findInStockByCategory(category: string): Product[] {
    return this.products.filter((p) => p.category === category && p.stock > 0);
  }
  findInStockByCategoryAndBrand(category: string, brand: string): Product[] {
    return this.products.filter((p) => p.category === category && p.brand === brand && p.stock > 0);
  }
  findInStockByCategoryUnderPrice(category: string, maxCents: number): Product[] {
    return this.products.filter((p) => p.category === category && p.priceCents < maxCents && p.stock > 0);
  }
  findTopRatedInStockByCategory(category: string, minRating: number): Product[] {
    return this.products.filter((p) => p.category === category && p.stock > 0 && p.rating >= minRating);
  }
}
```

六个方法覆盖了在类别之上的四个可选过滤条件的 16 种组合中的寥寥几种。仔细看看 `findInStockByCategoryUnderPrice`：它使用的是 `<`，而 `findByCategoryUnderPrice` 使用的是 `<=`，所以一个 50.00 美元的产品会出现在一个屏幕上，而不出现在另一个屏幕上。没有人是故意这样做的。而当移动端团队要求“有库存、按品牌、低于某个价格、评分最高”时，唯一的答案就是第七个方法。

每一个过滤条件都独立于其他的过滤条件，所以让每一个都成为一个值，然后组合它们。这就是[规约模式](../规约模式/)模式：

```typescript
type Spec<T> = (item: T) => boolean;

const all = <T>(...specs: Spec<T>[]): Spec<T> => (item) => specs.every((s) => s(item));
const any = <T>(...specs: Spec<T>[]): Spec<T> => (item) => specs.some((s) => s(item));
const not = <T>(spec: Spec<T>): Spec<T> => (item) => !spec(item);

const inCategory = (category: string): Spec<Product> => (p) => p.category === category;
const ofBrand = (brand: string): Spec<Product> => (p) => p.brand === brand;
const pricedAtMost = (maxCents: number): Spec<Product> => (p) => p.priceCents <= maxCents;
const inStock: Spec<Product> = (p) => p.stock > 0;
const ratedAtLeast = (min: number): Spec<Product> => (p) => p.rating >= min;

class ProductRepository {
  constructor(private readonly products: readonly Product[]) {}

  find(spec: Spec<Product>): Product[] {
    return this.products.filter(spec);
  }
}

// Usage: any combination, no new repository methods
declare const catalog: readonly Product[];
const repo = new ProductRepository(catalog);

const budgetRunningShoes = repo.find(all(inCategory("running-shoes"), pricedAtMost(5_000), inStock));
const mobileQuery = repo.find(
  all(inCategory("running-shoes"), ofBrand("Stride"), pricedAtMost(12_000), ratedAtLeast(4.5), inStock),
);
const clearance = repo.find(all(inCategory("jackets"), not(inStock)));
const giftIdeas = repo.find(all(any(inCategory("socks"), inCategory("insoles")), pricedAtMost(1_500)));
```

仓储只有一个方法。每一个过滤条件只被编写一次，所以“低于某个价格”只有一个定义，而 `<` 与 `<=` 的缺陷就不可能发生。每一个过滤条件被单独测试一次，再加上几个检查组合子的测试。添加一个颜色过滤条件只需要一行，而不是翻倍。Kerievsky 把这一步描述为 Replace Implicit Language with [解释器模式](../解释器模式/)：方法名是一种隐式的查询语言，而现在这种语言变成显式的了。

测试的形态也发生了变化。你不再为每一个仓储方法编写一个测试，而是为每一个规约编写一个小测试（`pricedAtMost(5_000)` 接受一个恰好 5,000 分的产品，并拒绝一个 5,001 分的产品），再为组合子编写几个测试（不带参数的 `all()` 匹配一切，`not` 取反）。这些测试，再加上一个验证仓储会应用它所得到的任何规约的集成测试，覆盖了每一种组合，包括那些还没有人要求过的组合。

在一个真实的系统中，仓储与一个数据库交谈，而在内存中过滤并不是一个选项。同样的想法仍然适用：让每一个规约产生一个查询片段（一个 `WHERE` 子句和参数，或者一次查询构建器调用），作为内存谓词之外的补充，或者取而代之。许多查询构建器和对象关系映射器已经是这样工作的了。

这种异味的类版本有着同样的形态和不同的解药。一个带有 `EmailNotifier`、`SmsNotifier`、`RetryingEmailNotifier`、`RetryingSmsNotifier`、`AuditedRetryingEmailNotifier` 的通知模块，把渠道与横切特性相乘了。包装让每一个特性成为一层，这就是[装饰器模式](../装饰器模式/)模式：

```typescript
interface Notifier { send(to: string, message: string): Promise<void> }

class EmailNotifier implements Notifier {
  async send(to: string, message: string) { /* call email provider */ }
}
class SmsNotifier implements Notifier {
  async send(to: string, message: string) { /* call SMS provider */ }
}

class Retrying implements Notifier {
  constructor(private readonly inner: Notifier, private readonly attempts: number) {}
  async send(to: string, message: string) {
    for (let i = 1; ; i++) {
      try { return await this.inner.send(to, message); }
      catch (error) { if (i >= this.attempts) throw error; }
    }
  }
}

class Audited implements Notifier {
  constructor(private readonly inner: Notifier, private readonly log: (entry: string) => void) {}
  async send(to: string, message: string) {
    await this.inner.send(to, message);
    this.log(`notified ${to}`);
  }
}

const orderShipped: Notifier = new Audited(new Retrying(new SmsNotifier(), 3), console.log);
await orderShipped.send("+15555550100", "Your order has shipped.");
```

两个渠道和两个特性需要四个类，而不是八个，而第三个特性只增加一个类，而不是让数量翻倍。当两个维度都是“事物的种类”、而不是一个核心加上可选的层时（例如，报表格式乘以投递渠道），[桥接模式](../桥接模式/)会把它们拆分成两个通过组合连接起来的层次结构。

## 有效的重构手法

- [函数参数化](../函数参数化/)：当变体只在一个值上不同时的第一步，例如把 `findCheapShoes` 和 `findCheapJackets` 合并为一个带有类别参数的函数。
- [以策略取代条件逻辑](../以策略取代条件逻辑/)：当变体在一个算法上不同时，把这个算法作为一个[策略模式](../策略模式/)传进来。
- [引入参数对象](../引入参数对象/)：当许多可选的条件被一起传递时，一个带有可选字段的条件对象，是完整规约的一个更简单的替代方案。
- [以委托取代子类](../以委托取代子类/)：当一个类层次结构让特性成倍增加时，把每一个特性移进一个可以被组合的委托对象之中。
- [移除标记参数](../移除标记参数/)和[提炼函数](../提炼函数/)：当爆炸发生在一个函数内部时，先把每一个选项的贡献拆分出来。

## 何时使用

在以下情况下，与少数几个组合方法共存是合理的：

- **只有两三个变体**，并且没有更多变体的迹象。一小组固定的具名查询比一个规约框架更容易阅读。
- **每一种组合都是一个具名的业务概念**，有它自己的含义，例如 `findReorderCandidates`，而不是一堆随意的过滤条件。对业务有意义的名称值得保留，并且它们可以在内部用规约来实现。
- **性能要求为几种热点组合进行手工调优的查询**，每一种都由一个特定的索引支撑。保留那些具名的查询，并为其余的使用可组合的查询。
- **这些选项并不是相互独立的。** 如果一些组合是非法的，那么一份明确的受支持变体列表，比一个允许任何东西的组合子更能记录这些规则。

## 何时不使用

在以下情况下，进行重构：

- 方法名或类名是相互独立的选项的串联。
- 同一个过滤条件或特性的各个变体已经逐渐偏离，就像 `<` 与 `<=` 的缺陷那样。
- 每一个新的需求都添加一个变体，而不是复用部件。
- 调用方加载宽泛的结果并在内存中过滤，因为他们需要的组合并不存在。
- 添加一个选项会让方法或类的数量翻倍。

## 相关模式

- [规约模式](../规约模式/)：针对查询爆炸的主要解药；每一个条件都是一个可以与其他条件组合的对象或函数。
- [装饰器模式](../装饰器模式/)：针对类层次结构中特性爆炸的主要解药。
- [桥接模式](../桥接模式/)：把两个相互独立的维度分开，使它们相互组合而不是相乘。
- [解释器模式](../解释器模式/)：当组合实际上构成了一种隐式的查询语言时，Kerievsky 所推荐的东西。
- [策略模式](../策略模式/)：让变化的一个维度变得可插拔。
- [标记参数](../标记参数/)：一个函数签名之内的同一种爆炸，每一种组合都有一个分支。
- [平行继承体系](../平行继承体系/)：一个相关但属于加法的问题；两个层次结构成对地增长。组合爆炸是乘法式的；每一种组合一个类。
- [重复代码](../重复代码/)：这些变体是彼此近乎一模一样的副本。

## 参考文献与延伸阅读

- William C. Wake，*Refactoring Workbook*，Addison-Wesley，2003 年。把组合爆炸描述为一种异味。
- Joshua Kerievsky，*Refactoring to Patterns*，Addison-Wesley，2004 年。把组合爆炸列为它的异味之一，并描述了 Replace Implicit Language with Interpreter。<https://www.industriallogic.com/refactoring-to-patterns/>
- Eric Evans 和 Martin Fowler，“Specifications”，martinfowler.com。<https://martinfowler.com/apsupp/spec.pdf>
- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年。描述了规约模式。
- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。描述了 Decorator、Bridge、Strategy 和 Interpreter，并把子类爆炸作为 Decorator 和 Bridge 的动机进行了讨论。
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。<https://martinfowler.com/books/refactoring.html>
- Wikipedia，“Combinatorial explosion”。<https://en.wikipedia.org/wiki/Combinatorial_explosion>
- Wikipedia，“Decorator pattern”。<https://en.wikipedia.org/wiki/Decorator_pattern>
