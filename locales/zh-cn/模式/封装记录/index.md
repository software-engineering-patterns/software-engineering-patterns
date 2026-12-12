---
title: 封装记录
slug: 封装记录
category: refactorings
kind: refactoring
summary: 用一个控制对其数据的访问的类，取代一条被代码的许多部分直接读取和写入的普通可变记录。
aliases:
  - 封装记录
  - 以数据类取代记录
  - Replace Record with Data Class
tags:
  - refactoring
  - encapsulation
  - mutable-data
  - classes
related:
  - 封装变量
  - 封装集合
  - 可变数据
  - 全局数据
  - 纯数据类
  - 移除设值函数
  - 信息隐藏
  - 数据传输对象
---
# 封装记录

## 概要

封装记录用一个拥有数据、并通过访问器和揭示意图的方法来暴露数据的类，取代一条普通的记录，也就是一个对象字面量或一个带有具名字段的哈希映射。过去写 `account.seats = 12` 的代码，现在调用的是 `account.addSeats(2)`，而由这个类来决定什么是被允许的。这项重构把一袋没有形状的数据，变成了一个规则可以栖身、修改可以被观察的地方。在 Martin Fowler 的 *Refactoring* 第 1 版中，它被称为 Replace Record with Data Class（以数据类取代记录）；第 2 版把它移进了关于[封装](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming))的那一章。

## 动机

在几乎每一种语言中，[记录](https://en.wikipedia.org/wiki/Record_(computer_science))都是保存相关数据最自然的方式。在 TypeScript 中，它们无处不在：解析出来的 JSON、数据库行、配置对象、Redux 风格的状态。对于被创建一次、然后被读取的数据，普通的记录没有问题。当一条记录是可变的、并且被广泛共享时，麻烦就开始了。

一条普通的记录会把两件事强加给它的使用者，而一个对象则不会：

- **它暴露了数据是如何存储的。** 如果一条订阅记录持有 `plan` 和 `seats`，那么每一个客户端都知道这一点，而每一个需要月度价格的客户端都会根据这些字段来计算它。改变存储方式（比如说，保存每个席位的价格而不是一个套餐名称），每一个客户端都会坏掉。一个对象可以提供 `monthlyPriceCents`，而无需说明它是被存储的还是被计算出来的。Bertrand Meyer 把这称为[统一访问原则](https://martinfowler.com/bliki/UniformAccessPrinciple.html)。
- **它允许来自任何地方的任何修改。** 当十个模块都可以直接写入 `seats` 时，没有人能强制执行“席位数不得低于活跃用户的数量”，而当这个值出错时，也没有人能说出是哪个模块写入了它。那是[可变数据](../可变数据/)异味，而当记录住在一个模块级别的变量之中时，它也是[全局数据](../全局数据/)异味。

在第 2 版中，Fowler 的偏好是：可变的数据使用对象，而记录只用于不可变的或局部的数据。一个对象可以隐藏被存储的是什么，可以验证更新，并在你需要找出谁修改了一个值时，给你一个设置断点或添加日志的单一位置。

封装记录与[封装变量](../封装变量/)密切相关，后者只是把对一个变量的访问包装在函数之后。封装记录更进一步，把数据本身放进一个对象之中。它也不同于[封装集合](../封装集合/)，后者处理的是集合字段这一特殊问题：返回集合会让调用方可以背着拥有者修改它。你常常会把三者一起应用：封装变量，然后封装它所保存的记录，再封装记录内部的任何集合。

封装一条记录并不意味着你的系统中的每一条记录都应该是一个类。跨越一个边界的数据，例如一个[数据传输对象](../数据传输对象/)、一个 API 响应或者队列上的一条消息，作为一个普通的、可序列化的形态会更好。这项重构针对的是应用程序会一直保留并修改的记录。

## 做法

1. **对保存着这条记录的变量应用[封装变量](../封装变量/)。** 给读取和更新它的函数起一些容易搜索的名称（`getRawSubscription`），因为你会在最后移除它们。
2. **用一个包装这条记录的简单类取代这个变量的内容。** 给这个类一个返回原始数据的临时访问器，并让封装函数使用它，使每一个现有的客户端仍然能够工作。
3. **运行测试。**
4. **提供返回对象而不是原始记录的新函数。**
5. **把每一个客户端从原始记录迁移到对象**，一次一个。在一个客户端读取或写入一个字段的地方，给这个类添加一个访问器或一个揭示意图的方法。每一个客户端之后都运行测试。
6. **一旦不再有任何客户端使用它们，就移除原始数据访问器和那些便于搜索的原始函数。**
7. **运行测试。**
8. **如果字段本身也是结构，就递归进行。** 对嵌套的记录应用封装记录，对数组和映射应用[封装集合](../封装集合/)。

对于一个庞大的嵌套结构，例如一个在整个代码库中都被使用的深度嵌套的 JSON 文档，Fowler 建议先集中处理更新。把整个文档包装在一个类之中，为每一种更新提供方法，并让每一次写入都经过它们。对于读取，在客户端被迁移到合适的访问器之前，你可以返回一份深拷贝或一个只读视图。风险在于更新。

## 示例

一个软件即服务（SaaS）的计费服务把当前客户的订阅保存在一个从数据库加载的模块级别的变量之中。好几个模块直接读取并修改它。

```typescript
export interface SubscriptionData {
  customerId: string;
  plan: "starter" | "team" | "enterprise";
  seats: number;
  billingEmail: string;
}

declare function loadSubscription(): Promise<SubscriptionData>;

export let subscription: SubscriptionData = await loadSubscription();

// seats-controller.ts
subscription.seats += requestedSeats;

// downgrade-job.ts
if (activeUsers < subscription.seats) subscription.seats = activeUsers;

// invoice.ts
const PRICE_PER_SEAT = { starter: 800, team: 1_500, enterprise: 4_000 } as const;
const monthlyCents = subscription.seats * PRICE_PER_SEAT[subscription.plan];

// settings-form.ts
subscription.billingEmail = form.email; // no validation
```

任何人都可以把 `seats` 设为零或一个负数，价格计算只存在于 `invoice.ts` 之中，而降级作业关于活跃用户的规则在其他任何地方都没有被强制执行。

**第 1 步：封装变量。** 便于搜索的名称标记出了你以后会移除的代码。

```typescript
let subscription: SubscriptionData = await loadSubscription();

export function getRawSubscription(): SubscriptionData {
  return subscription;
}
```

**第 2 步：把记录包装在一个类之中**，并带有一个临时的原始访问器，使每一个客户端仍然能够工作。

```typescript
export class Subscription {
  #data: SubscriptionData;

  constructor(data: SubscriptionData) {
    this.#data = { ...data };
  }

  get rawData(): SubscriptionData {
    return this.#data; // temporary: removed in step 6
  }
}

let subscription = new Subscription(await loadSubscription());

export function getRawSubscription(): SubscriptionData {
  return subscription.rawData;
}

export function getSubscription(): Subscription {
  return subscription;
}
```

**第 4 到第 7 步：把客户端迁移到对象，然后移除原始访问。** 每一个客户端都得到一个说出它想要什么的访问器或方法。这个类汇集了那些原先散落在各个客户端之中的规则。

```typescript
const PRICE_PER_SEAT_CENTS = { starter: 800, team: 1_500, enterprise: 4_000 } as const;
type Plan = keyof typeof PRICE_PER_SEAT_CENTS;

export class Subscription {
  #data: SubscriptionData;

  constructor(data: SubscriptionData) {
    if (!Number.isInteger(data.seats) || data.seats < 1) throw new RangeError("A subscription needs at least one seat");
    this.#data = { ...data };
  }

  get customerId(): string {
    return this.#data.customerId;
  }
  get plan(): Plan {
    return this.#data.plan;
  }
  get seats(): number {
    return this.#data.seats;
  }
  get billingEmail(): string {
    return this.#data.billingEmail;
  }
  set billingEmail(email: string) {
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error(`Invalid billing email: ${email}`);
    this.#data.billingEmail = email;
  }

  get monthlyPriceCents(): number {
    return this.#data.seats * PRICE_PER_SEAT_CENTS[this.#data.plan];
  }

  addSeats(count: number): void {
    if (!Number.isInteger(count) || count < 1) throw new RangeError(`Cannot add ${count} seats`);
    this.#data.seats += count;
  }

  shrinkToActiveUsers(activeUsers: number): void {
    this.#data.seats = Math.max(activeUsers, 1);
  }

  changePlan(plan: Plan): void {
    this.#data.plan = plan;
  }

  toJSON(): SubscriptionData {
    return { ...this.#data };
  }
}
```

现在客户端说出了它们的本意：

```typescript
const sub = getSubscription();

sub.addSeats(requestedSeats); // seats-controller.ts
if (activeUsers < sub.seats) sub.shrinkToActiveUsers(activeUsers); // downgrade-job.ts
const monthlyCents = sub.monthlyPriceCents; // invoice.ts
sub.billingEmail = form.email; // settings-form.ts, now validated

await saveSubscription(sub.toJSON());
```

这个示例中有几个选择值得一提。构造函数复制了传入的记录，所以加载器无法保留一个引用并背着这个类修改它。`monthlyPriceCents` 是一个计算出来的 getter：客户端无法分辨它是否被存储，所以你以后可以缓存它，或者存储一个协商好的价格，而无需触及它们。`billingEmail` 保留了一个 setter，因为一次带有验证的普通赋值就是那个字段所需要的全部；`seats` 则没有，因为对席位的每一次修改都有一个业务含义，值得拥有一个具名的方法。而 `toJSON` 返回一个副本，所以持久化代码可以得到普通数据，而不会获得对这个对象内部的写入权限。

## 何时使用

- **当一条可变记录在好几个模块之间被共享时。** 能写入它的地方越多，你从一个单一的拥有者那里获得的就越多。
- **当你需要对更新强制执行规则时。** 最小值、有效的格式，或者“这个字段只能与那个字段一起改变”，都需要一个守门人。
- **当客户端根据原始字段计算派生值时。** 把推导移到对象之上，可以隐藏它是被存储的还是被计算出来的。
- **当你在追查一个关于谁修改了一个值的缺陷时。** 让写入经过方法，会给你一个记录日志、进行断言或设置断点的单一位置。
- **在改变数据的存储方式之前。** 先进行封装，存储方式的修改就只会触及这个类。

## 何时不使用

- **当记录是不可变的时。** 一条没有人会更新的冻结的或只读的记录，没有什么需要保护的。只读类型加上几个函数就足够了。
- **当记录是一个边界形态时。** API 的请求体和响应体、正在进入一个映射器的数据库行，以及队列上的消息，都应当保持为普通的、可序列化的形态。封装它们所映射到的领域对象，而不是传输格式。
- **当记录局限于一个函数或模块之内时。** 如果由一个小模块来创建、修改并丢弃它，那么一个类只会增加繁文缛节，而不会增加控制。
- **当你只会为每一个字段添加一个 getter 和一个 setter 时。** 那改变的是语法，而不是谁能做什么。你造出的是一个[纯数据类](../纯数据类/)。要么继续添加有意义的方法，并用[移除设值函数](../移除设值函数/)移除 setter，要么重新考虑。
- **当框架拥有数据时。** 由一个响应式存储或一个对象关系映射器管理的状态，常常有着它自己的更新规则。把它包装在一个类之中，可能会与框架的变更追踪相冲突。

## 相关模式

- [封装变量](../封装变量/)：第一步；在包装记录本身之前，先控制对变量的访问。
- [封装集合](../封装集合/)：针对记录内部的集合字段的后续步骤，它们需要自己的保护。
- [可变数据](../可变数据/)：这项重构最直接处理的异味。
- [全局数据](../全局数据/)：一个模块级别的变量中被广泛共享的一条记录就是全局数据；封装它是驯服它的第一步。
- [纯数据类](../纯数据类/)：如果你在添加了访问器之后就停下来，你得到的就是这种异味；把行为移进来才算完成了工作。
- [移除设值函数](../移除设值函数/)：移除新类不需要暴露的 setter。
- [信息隐藏](../信息隐藏/)：隐藏一个值是被存储的还是被计算出来的这一做法背后的原则。
- [数据传输对象](../数据传输对象/)：在系统边界上，一条普通的记录才是正确设计的情况。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。第 7 章“Encapsulation”以封装记录开篇，包括对嵌套记录的处理。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Encapsulate Record”，Refactoring 目录，refactoring.com。<https://refactoring.com/catalog/encapsulateRecord.html>
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 1 版（与 Kent Beck、John Brant、William Opdyke 和 Don Roberts 合著），Addison-Wesley，1999 年。最初的 Replace Record with Data Class 条目。
- Martin Fowler，“UniformAccessPrinciple”，martinfowler.com。为什么客户端不应该需要知道一个值是被存储的还是被计算出来的。<https://martinfowler.com/bliki/UniformAccessPrinciple.html>
- Bertrand Meyer，*Object-Oriented Software Construction*，第 2 版，Prentice Hall，1997 年。统一访问原则的来源。
- David L. Parnas，“On the Criteria to Be Used in Decomposing Systems into Modules”，载于 *Communications of the ACM*，15(12)，1972 年。关于信息隐藏的奠基性论文。<https://doi.org/10.1145/361598.361623>
- TypeScript Handbook，“Classes”，涵盖了访问器和 ECMAScript 私有字段。<https://www.typescriptlang.org/docs/handbook/2/classes.html>
- MDN Web Docs，“Private elements”。<https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Classes/Private_elements>
