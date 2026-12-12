---
title: 溜溜球问题
slug: 溜溜球问题
category: anti-patterns
kind: anti-pattern
summary: 一个继承层次是如此之深、充满了如此之多的覆盖，以至于理解一次调用意味着要在许多个类之间上下来回跳动。
aliases:
  - 溜溜球问题
  - 溜溜球效应
  - 深继承层次
  - Yo-yo Effect
  - Deep Inheritance Hierarchy
tags:
  - inheritance
  - object-oriented-design
  - readability
  - maintainability
related:
  - 组合优于继承
  - 模板方法模式
  - 以委托取代子类
  - 折叠继承体系
  - 被拒绝的遗赠
  - 里氏替换原则
  - 平行继承体系
  - 层超类型
---
# 溜溜球问题

## 概要

当一个类层次很深、而每一层都覆盖了某些东西时，阅读代码的感觉就是溜溜球问题。为了理解 `send()` 在最底层的类上做什么，你从那里开始，跳到它的父类去找这个方法，又跳回下面，因为父类调用了一个被覆盖的钩子，然后向上跳两层，因为那个钩子调用了 `super`，如此往复。你的注意力像溜溜球一样上上下下，而任何一个方法的行为，只有把整个层次装在脑子里才能理解。

## 别名

溜溜球效应（Yo-yo Effect）；深继承层次（Deep Inheritance Hierarchy）的一种症状。这个术语来自 David Taenzer、Murthy Ganti 和 Sunil Podar，他们在 1989 年一篇关于面向对象复用的 ECOOP（欧洲面向对象编程会议）论文中描述了它：“当我们试图理解这些消息树中的某一棵时，常常会有一种在玩溜溜球的感觉。”[脆弱的基类](https://en.wikipedia.org/wiki/Fragile_base_class)问题是它的近亲：溜溜球问题关乎的是阅读层次结构，而脆弱的基类关乎的是修改它。

## 症状

- **很深的层次结构。** 在一个基类与你所实例化的那个类之间，有四层、五层或更多层的具体类。静态分析工具把这报告为 DIT（继承树深度），它是 Chidamber 和 Kemerer 度量之一。
- **来回跳动的调用。** 基类中的一个方法调用 `this.something()`，它在下面两层被覆盖，而那个覆盖调用了 `super.something()`，后者又调用了另一个在下面一层被覆盖的钩子。手工追踪[动态分派](https://en.wikipedia.org/wiki/Dynamic_dispatch)是知道什么会运行的唯一方法。
- **“转到定义”会说谎。** 你的编辑器跳到了基类的方法，但这个具体的实例会运行一个不同的覆盖版本。对于每一次调用，你都需要“查找所有实现”。
- **跨越各层共享的受保护状态。** 在某一层的构造函数中设置的字段，被下面两层的一个钩子修改，又被基类读取。没有人拥有它们。
- **必须调用 `super`、而且必须在特定位置调用的覆盖。** Fowler 把必须记得调用 `super` 的要求称为“Call Super”异味。当它必须发生在某些代码行之前、又必须发生在另一些代码行之后时，这个层次结构就已经变成了一个协议。
- **禁用继承来的行为的子类。** 一个因为父类的行为不适合这种情况而抛出异常或提前返回的覆盖。那就是[被拒绝的遗赠](../被拒绝的遗赠/)，而它常常出现在一个溜溜球层次结构的深处。
- **通过单步执行来调试。** 开发者不再阅读代码，而是设置断点，因为单步执行比推理层次结构更快。

## 成因

- **把继承用于代码复用。** 复用二十行代码最快的方式就是扩展拥有它们的那个类。重复几次之后，层次结构反映的就是复用的历史，而不是一个有意义的“是一个”关系。
- **层层叠加的模板方法。** 某一层上的一个[模板方法模式](../模板方法模式/)是清晰的。每一层都在上一层的钩子之上添加它自己的钩子，就会产生一张来回跳动的调用图。
- **鼓励扩展的框架。** 诸如 `AbstractController` 或 `BaseRepository` 之类的基类，引诱应用程序在中间添加它们自己的层次：`AppController`、`SecuredController`、`TenantAwareController`。
- **对分类的热衷。** 因为看起来很自然而对一个分类体系进行建模（从 `Notification` 到 `EmailNotification`，到 `TransactionalEmail`，到 `OrderEmail`，再到 `OrderConfirmationEmail`），尽管行为是沿着好几个相互独立的维度变化的。
- **对重复的恐惧。** 每一行共享的代码都被拉到一个超类中，而不管这些类是否因为同样的原因而变化。

## 后果

- **很高的理解成本。** 一个方法的含义分散在整个层次结构之中。阅读一个类几乎什么都告诉不了你；你必须按照分派的顺序阅读所有的类。
- **修改会不可预测地波及开来。** 对一个基类钩子的修改可能会改变每一个子类，包括那些作者都不知道其存在的子类。
- **测试是间接的。** 如果不选择实例化哪一个具体的子类，你就无法测试一个位于中间层的类，而基类的行为会通过每一个叶子类被反复地测试。
- **沿着好几个维度的变化是不可能的。** 继承只提供一个变化的维度。当层次结构需要两个维度时（比如说渠道和内容），你就会得到[平行继承体系](../平行继承体系/)或者子类的组合爆炸。
- **可替换性被侵蚀。** 深层的子类往往会违反[里氏替换原则](../里氏替换原则/)，因为每一层都略微改变了它的父类所承诺的东西。

## 示例

一家网上商店的通知系统。在几年的时间里，每一层都“只添加了一样东西”。

```typescript
interface Message { to: string; subject: string; body: string }

abstract class Notifier {
  protected sent: Message[] = [];
  async send(recipient: string, data: Record<string, string>): Promise<void> {
    if (!this.shouldSend(recipient)) return;
    const message = this.build(recipient, data);
    await this.deliver(this.decorate(message));
    this.afterSend(message);
  }
  protected shouldSend(_recipient: string): boolean { return true; }
  protected decorate(m: Message): Message { return m; }
  protected afterSend(m: Message): void { this.sent.push(m); }
  protected abstract build(recipient: string, data: Record<string, string>): Message;
  protected abstract deliver(m: Message): Promise<void>;
}

abstract class TemplatedNotifier extends Notifier {
  protected abstract template(): string;
  protected build(recipient: string, data: Record<string, string>): Message {
    const body = this.template().replace(/{{(\w+)}}/g, (_, k: string) => data[k] ?? "");
    return { to: recipient, subject: this.subject(data), body };
  }
  protected subject(_data: Record<string, string>): string { return "Update from Shopwise"; }
}

abstract class EmailNotifier extends TemplatedNotifier {
  protected decorate(m: Message): Message {
    return { ...super.decorate(m), body: `${m.body}\n\n-- Shopwise` };
  }
  protected async deliver(m: Message): Promise<void> {
    console.log(`SMTP to ${m.to}: ${m.subject}`);
  }
}

abstract class TransactionalEmailNotifier extends EmailNotifier {
  // Transactional mail ignores marketing opt-outs, but must still respect bounces.
  protected shouldSend(recipient: string): boolean {
    return super.shouldSend(recipient) && !recipient.endsWith("@bounced.invalid");
  }
  protected decorate(m: Message): Message {
    const base = super.decorate(m);
    return { ...base, subject: `[Order] ${base.subject}` };
  }
}

class OrderConfirmationEmail extends TransactionalEmailNotifier {
  protected template(): string { return "Hi {{name}}, order {{orderId}} is confirmed."; }
  protected subject(data: Record<string, string>): string { return `Order ${data.orderId} confirmed`; }
  protected afterSend(m: Message): void {
    super.afterSend(m);
    console.log(`audit: confirmation sent for ${m.to}`);
  }
}

await new OrderConfirmationEmail().send("ana@example.com", { name: "Ana", orderId: "A-1009" });
```

现在回答一个简单的问题：Ana 收到的邮件主题是什么？从 `Notifier.send`（第 1 层）开始，它调用 `TemplatedNotifier`（第 2 层）中的 `build`，后者调用在 `OrderConfirmationEmail`（第 5 层）中被覆盖的 `subject`。然后 `send` 调用 `decorate`，它解析到 `TransactionalEmailNotifier`（第 4 层），后者调用 `EmailNotifier`（第 3 层）中的 `super.decorate`，而那又调用回 `Notifier`（第 1 层）中的 `super.decorate`，然后第 4 层给主题加上前缀。答案是“[Order] Order A-1009 confirmed”，而找到它意味着要以一种没有任何一个类会透露的顺序阅读五个类。现在产品部门要求提供短信订单确认。短信需要模板和事务性规则，却不需要电子邮件签名，而这个层次结构中没有容纳这种组合的地方。

## 重构后的方案

把层次结构展平，并用组合取代继承：[组合优于继承](../组合优于继承/)。每一个变化的维度都成为一个只有一项工作的小协作者，而发送的序列存在于一个你可以从上到下阅读的地方。所用的重构手法是[以委托取代子类](../以委托取代子类/)和[以委托取代超类](../以委托取代超类/)，然后用[折叠继承体系](../折叠继承体系/)处理那些变空了的层次。

```typescript
interface Message { to: string; subject: string; body: string }

interface Template { render(data: Record<string, string>): { subject: string; body: string } }
interface Channel { readonly name: string; format(m: Message): Message; deliver(m: Message): Promise<void> }
interface SendPolicy { allows(recipient: string): boolean }

const orderConfirmation: Template = {
  render: (d) => ({
    subject: `[Order] Order ${d.orderId} confirmed`,
    body: `Hi ${d.name}, order ${d.orderId} is confirmed.`,
  }),
};

const email: Channel = {
  name: "email",
  format: (m) => ({ ...m, body: `${m.body}\n\n-- Shopwise` }),
  deliver: async (m) => console.log(`SMTP to ${m.to}: ${m.subject}`),
};

const sms: Channel = {
  name: "sms",
  format: (m) => ({ ...m, body: m.body.slice(0, 160) }),
  deliver: async (m) => console.log(`SMS to ${m.to}: ${m.body}`),
};

const transactional: SendPolicy = { allows: (r) => !r.endsWith("@bounced.invalid") };

class Notification {
  constructor(
    private readonly template: Template,
    private readonly channel: Channel,
    private readonly policy: SendPolicy,
    private readonly audit: (m: Message, channel: string) => void = () => {},
  ) {}

  // The whole sequence, readable in one screen.
  async send(recipient: string, data: Record<string, string>): Promise<boolean> {
    if (!this.policy.allows(recipient)) return false;
    const { subject, body } = this.template.render(data);
    const message = this.channel.format({ to: recipient, subject, body });
    await this.channel.deliver(message);
    this.audit(message, this.channel.name);
    return true;
  }
}

const log = (m: Message, channel: string) => console.log(`audit: ${channel} confirmation to ${m.to}`);
await new Notification(orderConfirmation, email, transactional, log).send("ana@example.com", { name: "Ana", orderId: "A-1009" });
await new Notification(orderConfirmation, sms, transactional, log).send("+15551234567", { name: "Ana", orderId: "A-1009" });
```

邮件主题现在在一个地方就能看到。短信确认不需要新的类，只需要一个新的 `Channel` 值。每一个协作者都可以被单独地进行单元测试：用一条数据记录测试模板，用几个地址测试策略，用一个假的传输测试渠道。`Notification.send` 是唯一的排序逻辑，一屏就能放得下。

针对一个现有层次结构的步骤：

1. **为人们难以理解的那个方法画出调用图**，标出每一次调用解析到哪一层。这张图通常本身就足以证明重构的必要性。
2. **识别出变化的维度。** 在这里是：内容（模板）、传输（渠道）和规则（策略）。层次结构中的每一个覆盖都属于其中一个维度。
3. **一次把一个维度提取为一个接口**，从覆盖最分散的那个维度开始。让基类委托给它。
4. **把覆盖移到新接口的实现之中**，并把它们从子类中删除。
5. **当空的层次失去它们最后一个覆盖时，把它们折叠掉。**
6. **在继承浅显而诚实的地方保留它**：一个有好几个实现的接口，或者一个带有单个[模板方法模式](../模板方法模式/)、没有进一步子类化的抽象基类，是很容易阅读的。

## 何时使用

很深的或充满覆盖的层次结构有时候是一个合理的选择：

- **你无法控制的框架扩展点。** 如果一个 UI（用户界面）工具包要求从 `Element` 到 `Widget` 再到 `Component` 进行扩展，就接受它的深度，并把你自己的添加限制在一层之内。
- **真正的、稳定的分类体系。** 编译器中的抽象语法树节点类型，或者一个图形库中的形状层次结构，可以很深却仍然可读，因为这些类很少以来回跳动的方式覆盖行为。
- **一个单一的、有良好文档的[层超类型](../层超类型/)**，它为每一个实体提供通用的管道功能（标识、时间戳），并且没有子类必须覆盖的钩子。
- **短期的代码**，在那里重构的成本高于剩余的阅读时间。

## 何时不使用

- **当行为沿着不止一个维度变化时。** 组合能处理相互独立的变化；继承则会强制产生一个组合式的子类集合。
- **当子类必须在特定的位置调用 `super` 时。** 那是一个隐藏的协议；用显式的协作者替换它。
- **当基类调用在好几层之下被覆盖的钩子时。** 那就是来回跳动的调用图，而它正是问题所在。
- **当继承的存在只是为了共享代码时。** 改为提取一个函数或一个协作者；复用并不需要一个“是一个”的关系。
- **当你团队之外的团队对你的类进行子类化时。** 对一个基类的每一次修改，都可能成为你看不到的子类的一次破坏性变更。

## 相关模式

- [组合优于继承](../组合优于继承/)：预防并治疗溜溜球问题的原则。
- [模板方法模式](../模板方法模式/)：在一层上是没问题的；在许多层上层层叠加，就会产生来回跳动的调用图。
- [以委托取代子类](../以委托取代子类/)：把变化移出层次结构的核心重构手法。
- [折叠继承体系](../折叠继承体系/)：移除那些不再值得存在的层次。
- [被拒绝的遗赠](../被拒绝的遗赠/)：不想要它们所继承的东西的子类，是深层次结构的常见伴随物。
- [里氏替换原则](../里氏替换原则/)：很深的覆盖链让可替换性变得难以推理，并且很容易被破坏。
- [平行继承体系](../平行继承体系/)：当第二个变化维度被强行塞进继承中时所发生的事情。
- [层超类型](../层超类型/)：一个共享基类的可以接受的、浅显的形式。

## 参考文献与延伸阅读

- David Taenzer、Murthy Ganti 和 Sunil Podar，“Problems in Object-Oriented Software Reuse”，载于 *ECOOP '89: Proceedings of the Third European Conference on Object-Oriented Programming*，Cambridge University Press，1989 年。为这个问题命名的论文。
- Wikipedia，“Yo-yo problem”。<https://en.wikipedia.org/wiki/Yo-yo_problem>
- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。第 1 章主张优先使用对象组合而不是类继承。
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。Replace Subclass with Delegate、Replace Superclass with Delegate 和 Collapse Hierarchy。<https://refactoring.com/>
- Martin Fowler，“CallSuper”，martinfowler.com。<https://martinfowler.com/bliki/CallSuper.html>
- Shyam R. Chidamber 和 Chris F. Kemerer，“A Metrics Suite for Object Oriented Design”，载于 *IEEE Transactions on Software Engineering*，1994 年。定义了继承树深度（DIT）以及其他度量。
- Joshua Bloch，*Effective Java*，第 3 版，Addison-Wesley，2018 年。关于优先使用组合而不是继承、以及要么为继承而设计要么禁止继承的条目。
- Wikipedia，“Fragile base class”。<https://en.wikipedia.org/wiki/Fragile_base_class>
