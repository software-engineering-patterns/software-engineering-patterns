---
title: 构造函数本体上移
slug: 构造函数本体上移
category: refactorings
kind: refactoring
summary: 把好几个子类构造函数都在重复的初始化代码搬移到超类的构造函数之中，并让每一个子类通过一次 super 调用到达它。
aliases:
  - 构造函数本体上移
  - Pull Up Constructor Body
tags:
  - refactoring
  - inheritance
  - constructors
  - duplication
related:
  - 函数上移
  - 字段上移
  - 提炼超类
  - 以工厂函数取代构造函数
  - 重复代码
  - 字段下移
  - 模板方法模式
---
# 构造函数本体上移

## 概要

构造函数本体上移把好几个子类[构造函数](https://en.wikipedia.org/wiki/Constructor_(object-oriented_programming))都在重复的语句搬移到超类的构造函数之中，然后在每一个子类中用一次传入所需实参的 `super(...)` 调用取代它们。它是[函数上移](../函数上移/)的构造函数版本，而它之所以需要一个它自己的条目，是因为构造函数遵循着特殊的规则：它们不像普通方法那样被继承或覆写，而且语言限制了你在调用父类之前和之后能够做的事情。

## 动机

当兄弟子类在它们的构造函数中各自设置同样的字段、验证同样的输入，或者向同一个协作者注册它们自己时，你就在[重复代码](../重复代码/)最危险的地方拥有了它。构造函数确立了一个对象的[不变式](https://en.wikipedia.org/wiki/Class_invariant)。如果一个子类忘记了对一个其他子类都会进行规范化的电子邮件地址去除空白并转为小写，那么这个子类的每一个对象从出生起就有着微妙的缺陷，而这个缺陷会出现在离它的成因很远的地方。

对于普通的方法，你只需应用[函数上移](../函数上移/)。正如 Fowler 所指出的，构造函数是不同的。一个子类构造函数总是会运行它的父类的构造函数，所以你无法通过删除一个构造函数体来“继承”它。你必须把共享的语句搬移到超类构造函数之中，并显式地调用它。而且还有顺序上的约束：

- 在 TypeScript 和 JavaScript 中，一个派生类在触及 `this` 之前必须先调用 `super(...)`。当类带有参数属性或已初始化的字段时，TypeScript 还会更加严格：它要求 `super` 出现在任何引用了 `this` 的代码之前。
- 超类的构造函数在子类自己的字段初始化器之前运行。在 ES2022 的类字段语义之下，一个诸如 `readonly channel = "sms"` 之类的子类字段，在父类构造函数运行时还不存在。

这些规则塑造了这项重构。只使用构造函数实参的语句可以搬移到父类之中，并最先运行。依赖于子类状态的语句不能在父类构造函数中运行，因为那份状态还不存在。对于那些语句，Fowler 的技巧是把共享的代码提炼为一个普通的方法，把那个方法上移，并在每一个子类构造函数中的恰当位置调用它，也就是在子类已经设置好它所需要的东西之后。

如果构造函数之间差异如此之大，以至于这些方法都无法干净利落地奏效，那就是一个信号。[以工厂函数取代构造函数](../以工厂函数取代构造函数/)让你可以把共享的创建逻辑写成普通的代码，而无需与构造函数的顺序作斗争，它是通常的逃生舱口。

## 做法

1. **如果还没有超类构造函数，就定义一个。** 确保每一个子类构造函数都用 `super(...)` 调用它。
2. **在每一个子类构造函数中，使用[移动语句](../移动语句/)把共同的语句向上移动到紧跟在 `super` 调用之后的位置。** 运行测试。如果一条共同的语句因为依赖于子类先设置的某样东西而无法向上移动，就把它留到第 6 步。
3. **把共同的语句搬移到超类构造函数之中。** 为这些语句所使用的任何构造函数实参添加超类构造函数参数，并在 `super` 调用中把它们传进去。
4. **从每一个子类构造函数中删除被搬移的语句。** 运行测试。
5. **如果被搬移的语句所赋值的字段仍然在子类中声明着，就使用[字段上移](../字段上移/)上移这些字段。** 彻底删除子类中的声明，以避开 ES2022 的重新定义陷阱。
6. **对于必须在子类特定的设置之后运行的共同代码，**在每一个子类中对它应用[提炼函数](../提炼函数/)，给被提炼出来的方法同样的名称，然后使用[函数上移](../函数上移/)把它搬移到超类之中。每一个子类构造函数都把调用它作为最后一条语句。
7. **每一次修改之后都运行测试**，然后提交。

## 示例

一个消息服务通过电子邮件和 SMS（短消息服务）发送通知。两个子类的编写时间相隔了几个月，而它们的构造函数大量重叠。

```typescript
type Priority = "low" | "normal" | "urgent";

abstract class Notification {
  id!: string;
  tenantId!: string;
  createdAt!: Date;
  priority!: Priority;

  abstract maxBodyLength(): number;
}

class EmailNotification extends Notification {
  readonly to: string;
  readonly subject: string;
  readonly body: string;

  constructor(tenantId: string, to: string, subject: string, body: string, urgent: boolean) {
    super();
    if (!tenantId.trim()) throw new Error("tenantId is required");
    this.id = crypto.randomUUID();
    this.tenantId = tenantId;
    this.createdAt = new Date();
    this.to = to.trim().toLowerCase();
    this.subject = subject;
    this.body = body;
    if (this.body.length > this.maxBodyLength()) throw new Error("body too long");
    this.priority = urgent ? "urgent" : this.body.length > 10_000 ? "low" : "normal";
  }

  maxBodyLength(): number {
    return 100_000;
  }
}

class SmsNotification extends Notification {
  readonly phoneNumber: string;
  readonly body: string;

  constructor(tenantId: string, phoneNumber: string, body: string, urgent: boolean) {
    super();
    if (tenantId.trim() === "") throw new Error("tenantId is required");
    this.tenantId = tenantId;
    this.id = crypto.randomUUID();
    this.createdAt = new Date();
    this.phoneNumber = phoneNumber.replace(/[^\d+]/g, "");
    this.body = body;
    if (this.body.length > this.maxBodyLength()) throw new Error("body too long");
    this.priority = urgent ? "urgent" : "normal";
  }

  maxBodyLength(): number {
    return 1_600;
  }
}
```

超类使用明确赋值断言（`!`）来告诉编译器“会有一个子类设置它”，这是一个暗示，表明初始化属于超类。租户检查、ID、租户和时间戳在两者之中都是一样的。正文长度检查有着同样的形态，但它依赖于属于子类的 `body` 和 `maxBodyLength()`。优先级规则则各不相同。

**第 1 步：把共同的语句向上移动。** 在 `SmsNotification` 中，交换 `id` 和 `tenantId` 这两行，使两个构造函数在 `super()` 之后都以同样的四条语句开头，并让租户检查变得完全相同。运行测试。

**第 2 步：把它们搬移到超类构造函数之中。** 这些语句只使用 `tenantId` 实参，所以它们可以在子类做任何事情之前运行。

```typescript
abstract class Notification {
  readonly id: string;
  readonly tenantId: string;
  readonly createdAt: Date;
  priority: Priority = "normal";

  protected constructor(tenantId: string) {
    if (!tenantId.trim()) throw new Error("tenantId is required");
    this.id = crypto.randomUUID();
    this.tenantId = tenantId;
    this.createdAt = new Date();
  }

  abstract maxBodyLength(): number;
  abstract readonly body: string;
}
```

这些字段不再需要 `!` 了，而且它们可以成为 `readonly`，因为超类现在保证了它们会被设置。构造函数是 `protected` 的，因为只有子类才应该调用它。

**第 3 步：处理必须在以后运行的代码。** 正文长度检查无法搬移到超类构造函数之中：当那个构造函数运行时，子类还没有为 `body` 赋值。在那里调用 `this.maxBodyLength()` 在这里会碰巧奏效，因为它返回的是一个常量，但读取 `this.body` 会看到 `undefined`。所以在两个子类中把这项检查提炼为一个同名的方法，把它上移，并在每一个子类构造函数的最后调用它。

```typescript
abstract class Notification {
  // ...fields and constructor as above

  protected validateBody(): void {
    if (this.body.length > this.maxBodyLength()) {
      throw new Error(`body exceeds ${this.maxBodyLength()} characters`);
    }
  }
}

class EmailNotification extends Notification {
  readonly to: string;

  constructor(tenantId: string, to: string, readonly subject: string, readonly body: string, urgent: boolean) {
    super(tenantId);
    this.to = to.trim().toLowerCase();
    this.validateBody();
    this.priority = urgent ? "urgent" : body.length > 10_000 ? "low" : "normal";
  }

  maxBodyLength(): number {
    return 100_000;
  }
}

class SmsNotification extends Notification {
  readonly phoneNumber: string;

  constructor(tenantId: string, phoneNumber: string, readonly body: string, urgent: boolean) {
    super(tenantId);
    this.phoneNumber = phoneNumber.replace(/[^\d+]/g, "");
    this.validateBody();
    if (urgent) this.priority = "urgent";
  }

  maxBodyLength(): number {
    return 1_600;
  }
}
```

用法没有改变：

```typescript
const outbox: Notification[] = [
  new EmailNotification("acme", " Ops@Acme.Example ", "Disk usage at 91%", "Volume /data on db-2 ...", true),
  new SmsNotification("acme", "+1 (555) 010-4477", "db-2 disk at 91%", true),
];

for (const n of outbox) {
  console.log(n.id, n.tenantId, n.priority, n.createdAt.toISOString());
}
```

优先级规则留在了子类之中，因为它们是不同的。以后可以把它们作为一个带有抽象的 `defaultPriority()` 钩子的[模板方法模式](../模板方法模式/)上移，但那是一个设计决定，而不是一处需要消除的重复。

## 何时使用

- **当子类构造函数重复着同样的赋值时。** 在每一个子类中设置 ID、时间戳、所有者或租户，是经典的迹象。
- **当子类构造函数重复着同样的验证时。** 把它上移，意味着一个新的子类不会忘记它，这保护了类的不变式。
- **当超类依赖于子类来初始化它的字段时。** 超类字段上的明确赋值断言（`!`），或者类型为 `T | undefined`、却从未真正为 undefined 的字段，都暗示父类应当负责它自己的初始化。
- **在[字段上移](../字段上移/)之后。** 一旦字段位于父类之中，它的初始化通常也应当如此。
- **在[提炼超类](../提炼超类/)之后。** 新的父类通常一开始没有构造函数；这就是它获得构造函数的方式。

## 何时不使用

- **当共享的代码依赖于子类状态时。** 不要把它搬移到超类构造函数之中，也不要从超类构造函数中调用那些会读取子类字段的可覆写方法。那些字段还没有被初始化。改为使用做法中提炼并上移方法的那种变体。
- **当构造函数只是看起来相似时。** 两个子类今天可能都会出于不相关的原因设置 `priority = "normal"`。如果预期这些默认值会出现分歧，就保留它们。
- **当创建逻辑很复杂或者带有条件时。** 如果哪些字段会被设置取决于输入，或者创建涉及选择一个子类，那么构造函数就是错误的归宿。使用[以工厂函数取代构造函数](../以工厂函数取代构造函数/)，它可以自由地共享代码。
- **当超类构造函数会需要许多参数时。** 上移五个赋值，可能会让每一个子类中的 `super` 调用变成一个有七个实参的列表。考虑传入一个选项对象，或者检查一下那些字段是否真的属于超类。
- **当你无法修改超类时。** 框架的基类以及来自其他团队的类都是你够不着的。引入你自己的中间类，或者通过一个辅助函数来共享设置。

## 相关模式

- [函数上移](../函数上移/)：针对普通方法的一般版本，也是用于处理必须在子类设置之后运行的共享代码的工具。
- [字段上移](../字段上移/)：通常在这之前或之后紧接着进行，使父类声明它现在所初始化的字段。
- [提炼超类](../提炼超类/)：创建出其构造函数接收共享函数体的那个超类。
- [以工厂函数取代构造函数](../以工厂函数取代构造函数/)：当构造函数的顺序规则造成阻碍时的替代方案。
- [移动语句](../移动语句/)：用于在搬移之前把共同的语句排列整齐。
- [重复代码](../重复代码/)：被消除的异味。
- [模板方法模式](../模板方法模式/)：如果剩下的差异契合一个带有可变步骤的固定骨架，它就是下一步。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。第 12 章“Dealing with Inheritance”，包括提炼并上移构造后代码的那种变体。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Pull Up Constructor Body”，Refactoring 目录，refactoring.com。<https://refactoring.com/catalog/pullUpConstructorBody.html>
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 1 版（与 Kent Beck、John Brant、William Opdyke 和 Don Roberts 合著），Addison-Wesley，1999 年。最初的条目，带有 Java 示例。
- Joshua Bloch，*Effective Java*，第 3 版，Addison-Wesley，2018 年。第 19 条警告说构造函数绝不能调用可覆写的方法，这正是塑造了这项重构的那种危险。
- TypeScript 手册，“Classes”，涵盖了构造函数、`super` 调用和参数属性。<https://www.typescriptlang.org/docs/handbook/2/classes.html>
- MDN Web Docs，“super”。<https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/super>
- MDN Web Docs，“Public class fields”，它解释了派生类字段相对于 `super` 调用是何时被初始化的。<https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Classes/Public_class_fields>
- Wikipedia，“Constructor (object-oriented programming)”。<https://en.wikipedia.org/wiki/Constructor_(object-oriented_programming)>
