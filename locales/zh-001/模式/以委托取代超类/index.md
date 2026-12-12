---
title: 以委托取代超类
slug: 以委托取代超类
category: refactorings
kind: refactoring
summary: 当一个类继承自一个其接口并不适合它的超类时，停止继承，改为持有原来的超类的一个实例，只转发那些有意义的操作。
aliases:
  - 以委托取代超类
  - 以委托取代继承
  - Replace Inheritance with Delegation
tags:
  - refactoring
  - inheritance
  - composition
  - delegation
  - encapsulation
related:
  - 以委托取代子类
  - 组合优于继承
  - 里氏替换原则
  - 被拒绝的遗赠
  - 委托
  - 提炼超类
  - 中间人
  - 移除中间人
---
# 以委托取代超类

## 概要

以委托取代超类移除一个本来就不应该是继承的 `extends` 关系。原来的子类得到一个持有原来的超类的一个实例的私有字段，并只把那些对子类有意义的操作转发给它；其他所有东西都不再是它的接口的一部分。在 Martin Fowler 的 *Refactoring* 第 1 版中，它是 Replace Inheritance with Delegation（以委托取代继承）。第 2 版为它重新命名，并让它与[以委托取代子类](../以委托取代子类/)配成了一对。

## 动机

继承是一项承诺。当写着 `AuditLog extends Array<AuditEntry>` 时，代码在说“一份审计日志就是一个数组，你可以对它做任何你能对一个数组做的事情”。这包括 `splice`、`pop`、`sort`、`reverse`、`fill`，以及设置 `length = 0`。对于一份只能追加的审计日志来说，其中的每一个都是销毁证据的一种方式。这个子类为了复用寥寥几个方法而继承了一个庞大的、可变的接口，并因此放弃了对它自己的不变式的控制。

这是继承出错的经典方式：打扮成类型关系的实现复用。Fowler 自己的例证是一个通过子类化一个列表而构建的栈，它暴露了会破坏栈的规则的列表操作。Java 标准库中有一个教科书式的案例：`java.util.Stack` 继承了 `Vector`，所以一个栈让你可以在任意索引处插入元素。Joshua Bloch 在 *Effective Java* 中引用了它，以及继承了 `Hashtable` 的 `Properties`，作为本应使用组合的继承的例子。

诊断性的问题是[里氏替换原则](../里氏替换原则/)：超类的每一处使用是否都能接受子类的一个实例、并且仍然正确？如果在代码期望一个 `Array` 的地方替换为一个 `AuditLog`，会让那段代码悄无声息地破坏日志，那么这个子类就不是一个真正的子类型。同样的信号也会表现为[被拒绝的遗赠](../被拒绝的遗赠/)异味：子类覆写被继承的方法来抛出“不支持”，或者干脆指望没有人会调用它们。

还有一些次要的理由：

- **与别人的类紧密耦合。** 子类化一个你并不拥有的类，会把你的代码捆绑到它的内部行为之上。一次改变了一个方法如何调用另一个方法的库升级，可能会破坏你的覆写：这就是[脆弱基类](https://en.wikipedia.org/wiki/Fragile_base_class)问题。
- **继承的位置最好用在别处。** TypeScript 是单继承的。一个把它唯一的 `extends` 花在借用工具代码上的类，无法把它用于一个有意义的领域层次结构。
- **超类的大小不对。** 你想要五个操作；父类有五十个。委托让你可以恰好发布那五个。

Fowler 也清楚地说明了什么时候*不要*这样做。如果子类确实是一个子类型，并且每一个被继承的方法都有意义，那么继承就是更简单、更好的选择。他建议在继承合适的地方从继承开始，而当它开始造成痛苦时再求助于这项重构。

**这与以委托取代子类有何不同。** 在[以委托取代子类](../以委托取代子类/)中，关系是合理的、但过于僵化，所以子类的*变体行为*被搬移到一个由父类拥有的委托对象之中。在这里，关系本身就是错误的，所以*父类*变成了一个由子类拥有的委托对象。

## 做法

这些步骤遵循 Fowler 的第 2 版。每一步之后都进行测试。

1. **在子类中创建一个字段，让它引用超类的一个新实例。** 在构造函数中初始化它。此时这个类既继承了超类，又持有一个超类的实例。
2. **对于客户端实际使用的超类的每一个元素，在子类中编写一个转发函数**，在委托字段上调用同样的东西。把逻辑上相关的一组一起转发，每转发一组之后都进行测试。子类自己通过 `this` 或 `super` 调用的超类方法也需要被转发。
3. **决定哪些东西不转发。** 任何会让调用方破坏子类的不变式的东西都被排除在外。这是这项重构的目的，而不是一个副作用。
4. **移除继承关系。** 去掉 `extends`（以及任何 `super(...)` 调用）。编译器现在会列出每一处对一个你没有转发的被继承成员的剩余使用；通过转发它或者修改调用方来修复每一处。
5. **测试。**

当转发方法越积越多时，要利用这样一个事实：一个[中间人](../中间人/)现在变得可见了。有些调用方可能更适合使用一个范围更窄的领域方法，而不是一个被转发的通用方法，而偶尔正确的答案是一个交出一个只读视图的 getter。

## 示例

一个合规团队要求一份记录特权操作的只能追加的日志。第一个实现走了一条捷径。

```typescript
interface AuditEntry {
  at: Date;
  actorId: string;
  action: "refund.issued" | "user.role_changed" | "export.downloaded";
  targetId: string;
}

export class AuditLog extends Array<AuditEntry> {
  record(actorId: string, action: AuditEntry["action"], targetId: string): void {
    this.push({ at: new Date(), actorId, action, targetId });
  }

  byActor(actorId: string): AuditEntry[] {
    return this.filter((e) => e.actorId === actorId);
  }
}

const log = new AuditLog();
log.record("u-17", "refund.issued", "ORD-501");
log.record("u-42", "export.downloaded", "report-q2");

// All of these compile and "work":
log.splice(0, 1);          // erases the refund record
log.length = 0;            // erases everything
log[0] = { ...log[0]!, actorId: "u-99" }; // rewrites history
```

还有一个更隐蔽的缺陷。诸如 `filter` 和 `map` 之类的数组方法使用 `Symbol.species` 来构造它们的结果，所以 `byActor` 中的 `this.filter(...)` 实际上返回的是一个通过子类构造出来的 `AuditLog`，而不是一个普通的数组。这会让大多数读者感到意外，而且已经不止一次地破坏了序列化器。继承关系所做的事情远远超出了作者的本意。

**第 1 到第 3 步：持有一个数组，转发有意义的东西。** 客户端只会进行记录、遍历、计数以及按执行者过滤。那些就是要发布的操作。按索引或长度进行的修改则不是。

**第 4 步：移除 `extends`。**

```typescript
export class AuditLog implements Iterable<Readonly<AuditEntry>> {
  readonly #entries: AuditEntry[] = [];

  record(actorId: string, action: AuditEntry["action"], targetId: string, at: Date = new Date()): void {
    const last = this.#entries.at(-1);
    if (last && at < last.at) throw new Error("Audit entries must be recorded in time order");
    this.#entries.push(Object.freeze({ at, actorId, action, targetId }));
  }

  get size(): number {
    return this.#entries.length;
  }

  byActor(actorId: string): readonly Readonly<AuditEntry>[] {
    return this.#entries.filter((e) => e.actorId === actorId);
  }

  [Symbol.iterator](): Iterator<Readonly<AuditEntry>> {
    return this.#entries[Symbol.iterator]();
  }
}

const log = new AuditLog();
log.record("u-17", "refund.issued", "ORD-501");
log.record("u-42", "export.downloaded", "report-q2");

for (const entry of log) {
  console.log(entry.at.toISOString(), entry.actorId, entry.action, entry.targetId);
}
console.log(log.size, log.byActor("u-17").length); // 2 1

// log.splice(0, 1);  // error: Property 'splice' does not exist on type 'AuditLog'
// log.length = 0;    // error: Property 'length' does not exist on type 'AuditLog'
```

委托字段使用的是一个 JavaScript 私有字段（`#entries`），所以它在运行时是私有的，而不只是在编译时。遍历通过 `Symbol.iterator` 进行转发，这意味着对于需要它们的客户端，`for...of`、展开语法和 `Array.from(log)` 仍然有效；它们得到的是一份副本，而不是日志本身。`size` getter 用一个只读的名称取代了 `length`。而既然这个类拥有了它自己的接口，在 `record` 中添加时间顺序这一不变式就只需要一行代码，而在以前，任何调用方都可以用 `push` 绕过它。

有些调用方会抱怨说，他们过去用 `log.slice(-50)` 来显示最近的活动。这是一场值得进行的讨论：添加一个说出他们的意思的 `recent(count)` 方法，而不是转发 `slice` 并重新打开那个通用接口。

## 何时使用

- **当调用方使用某些被继承的方法会让子类坏掉时。** 只能追加的日志、有界队列、栈、有序集合，以及继承了类数字类的金额值，都是典型的例子。
- **当子类覆写被继承的方法来抛出“不支持”时。** 那是一个[被拒绝的遗赠](../被拒绝的遗赠/)，而委托消除了对这些覆写的需要。
- **当子类继承了一个它无法控制的类时。** 框架的集合、第三方客户端以及内建对象都会在版本之间发生变化。持有一个比成为一个更安全。
- **当超类的接口中只有一小部分是相关的时。** 发布五个方法而不是五十个，会让这个类更容易理解和修改。
- **当你需要把继承的位置用于一种真实的领域关系时。** 释放它，让以后的一次[提炼超类](../提炼超类/)可以表达某种有意义的东西。

## 何时不使用

- **当子类确实是一个可替换的子类型时。** 如果每一个被继承的操作都有意义，并且能保持子类的规则，那么继承更简单，而你将是在白白地编写转发代码。
- **当超类的接口很大、而客户端使用了其中的大部分时。** 转发四十个方法会产生一个[中间人](../中间人/)，而每一个新的超类方法都需要另一个转发函数。重新考虑设计，而不是机械地包装它。
- **当框架要求使用继承时。** 有些框架通过原型链来发现行为，或者需要针对它们的基类进行 `instanceof` 检查。委托可能会破坏那份契约。
- **当问题是僵化、而不是错误的子类型化时。** 如果子类是它的父类的一个有效种类，但你需要在运行时改变它或者组合各种变体，就改为使用[以委托取代子类](../以委托取代子类/)。

## 逆向重构

*Refactoring* 的第 1 版有 Replace Delegation with Inheritance（以继承取代委托），针对的是一个如此完整地转发给它的委托对象、以至于不如直接继承它的类。第 2 版删除了它，尽管当委托对象的整个接口都是想要的、并且“是一个”关系为真时，这一手法仍然是有效的。更常见的是，如果转发变得繁重，[移除中间人](../移除中间人/)会让客户端直接与委托对象交谈。

## 相关模式

- [以委托取代子类](../以委托取代子类/)：镜像手法，针对合理但僵化的子类关系。
- [组合优于继承](../组合优于继承/)：这项重构所应用的原则。
- [里氏替换原则](../里氏替换原则/)：告诉你一个超类关系是错误的那项检验。
- [被拒绝的遗赠](../被拒绝的遗赠/)：一个不想要它所继承的东西的子类的异味。
- [委托](../委托/)：机制，持有一个对象并转发给它。
- [中间人](../中间人/)和[移除中间人](../移除中间人/)：过多转发的风险，以及它的修复方法。
- [提炼超类](../提炼超类/)：你可能会用被释放出来的继承位置去做的事情。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。第 12 章“Dealing with Inheritance”涵盖了以委托取代超类。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Replace Superclass with Delegate”，Refactoring 目录，refactoring.com。<https://refactoring.com/catalog/replaceSuperclassWithDelegate.html>
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 1 版（与 Kent Beck、John Brant、William Opdyke 和 Don Roberts 合著），Addison-Wesley，1999 年。最初的 Replace Inheritance with Delegation 及其逆操作。
- Joshua Bloch，*Effective Java*，第 3 版，Addison-Wesley，2018 年。“Favor composition over inheritance”这一条，包括来自 Java 平台的 `Stack` 和 `Properties` 示例。
- Barbara H. Liskov 和 Jeannette M. Wing，“A Behavioral Notion of Subtyping”，载于 *ACM Transactions on Programming Languages and Systems*，16(6)，1994 年。<https://doi.org/10.1145/197320.197383>
- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。支持对象组合而不是类继承的论证。
- MDN Web Docs，“Symbol.species”。<https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Symbol/species>
- MDN Web Docs，“Private properties”。<https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Classes/Private_properties>
- Wikipedia，“Composition over inheritance”。<https://en.wikipedia.org/wiki/Composition_over_inheritance>
