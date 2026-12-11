---
title: 中介者模式
slug: 中介者模式
category: object-oriented-design
kind: pattern
summary: 让一组对象之间的交互都经过一个负责协调的对象，使这些对象不再直接相互引用。
aliases:
  - 主管
  - 协调者
  - Director
  - Coordinator
tags:
  - gof
  - behavioral
  - decoupling
  - user-interface
related:
  - 观察者模式
  - 外观模式
  - 编排
  - 消息代理
  - 流程管理器
  - 模型-视图-展示器
  - 命令模式
  - 上帝对象
---
# 中介者模式

## 概要

中介者模式用一个星形结构取代了一团彼此都知道对方的对象：每个对象（同事）只与一个中介者交谈，由中介者决定还有谁需要做出反应。原本分散在每个参与者中的交互规则，现在集中在一个你可以阅读和修改的地方。经典的例子是一个各字段相互依赖的表单；同样的思想可以扩展到消息代理和服务编排器。

## 别名

主管（Director），来自《[设计模式](https://en.wikipedia.org/wiki/Design_Patterns)》一书中对话框“主管”的例子。协调者（coordinator）和控制器（controller）是常见的非正式名称。好几个 .NET 库用“中介者”来指代一个把请求分派给处理器的进程内分派器，这是一个相关但更狭窄的概念，下文会讨论。

## 意图

用一个中介对象来封装一系列的对象交互。中介者使各对象不需要显式地相互引用，从而使其[耦合](https://en.wikipedia.org/wiki/Coupling_(computer_programming))松散，而且可以独立地改变它们之间的交互。这是那本书的措辞，至今仍是对目标最清晰的表述：同事对象之所以保持可复用，是因为关于它们如何协作的知识存放在别处。

## 问题

设想一家网店的结账表单。它有一个国家选择器、一个地区选择器、一个配送方式选择器、一个优惠码字段、一个“这是礼物”复选框及其礼物留言字段，以及一个支付按钮。这些字段并不是相互独立的：

- 改变国家会重新加载地区列表；如果原来的地区不再适用，就清空它；对于没有地区划分的国家，则禁用地区选择器。
- 国家还决定了有哪些配送方式。并非所有地方都提供特快配送，已有的选择可能会失效。
- 只有在礼物复选框被勾选时，礼物留言字段才可用；取消勾选时则清空它。
- 未知的优惠码会显示一个错误。
- 只有当每一个必填字段都有效时，支付按钮才可用。

第一个版本把这些逻辑放在了各个控件的变更处理器中。国家选择器持有对地区选择器、配送选择器和支付按钮的引用。优惠码字段持有对支付按钮的引用。礼物复选框持有对留言字段和支付按钮的引用。每增加一条规则，就多一个引用。六个控件之间最多可以有三十条有向链接，而团队已经连上了十几条。

后果可想而知。国家选择器无法在账户设置页面上复用，因为它坚持要与一个那个页面上并不存在的配送选择器交谈。“表单是否填写完整？”的逻辑在四个处理器中重复出现，其中一个还与其他的不一致，所以支付按钮偶尔会在没有选择配送方式时变为可用。要理解顾客更改国家时会发生什么，你必须读遍每一个处理器。

## 背景与制约因素

- **对象必须以复杂而明确的方式协作。** 一个对象的变化会波及好几个其他对象。
- **直接引用让每个对象都难以复用。** 一个知道自己邻居的控件，只能与这些邻居一起工作。
- **交互规则比对象本身变化得更频繁。** 字段是稳定的；关于它们的业务规则则不是。
- **协作逻辑应当能在一个地方读到。** “支付按钮何时可用？”这样的问题应当只有一个答案。
- **把逻辑集中起来会使复杂性集中。** 一个无所不知的协调者，可能会成长为系统中最大、最脆弱的类。

## 解决方案

引入一个知道所有同事对象的中介者对象。每个同事只持有对中介者的引用。当某个同事身上发生了什么事情（值改变了、按钮被点击了），它就告诉中介者。中介者决定这意味着什么，并调用需要做出响应的同事。同事之间从不相互调用。

参与者包括：

- **中介者（Mediator）**：同事用来报告事件的接口，例如 `notify(sender, event)`。
- **具体中介者（Concrete mediator）**：实现协作规则，并持有对各个同事的引用，例如 `CheckoutForm`。
- **同事（Colleagues）**：参与协作的对象，例如 `SelectField`、`TextField`、`Checkbox` 和 `Button`。每个同事都知道它的中介者，而对它的同伴一无所知。

关系的数量从可能的 n 乘以（n 减 1）条同伴链接，减少到 n 条指向中介者的链接。交互协议从许多零散的片段，转移到一个对象中。这个对象可以被替换或子类化，从而让同样的同事表现出不同的行为，而每个同事都可以在任何提供了另一个中介者的地方复用。

中介者常常与[观察者模式](../观察者模式/)相混淆，而两者也经常一起使用。在观察者模式中，主题把变化广播给任何订阅了它的对象，而主题并不知道、也不关心订阅者会做什么。在中介者模式中，协调者确切地知道有谁参与，并主动地指挥它们。同事通常使用观察者风格的事件来通知中介者，然后由中介者进行直接调用。

## 结构

```mermaid
classDiagram
    class Mediator {
        <<interface>>
        +notify(sender, event)
    }
    class CheckoutForm {
        +country: SelectField
        +region: SelectField
        +shipping: SelectField
        +promo: TextField
        +pay: Button
        +notify(sender, event)
    }
    class Widget {
        <<abstract>>
        -mediator: Mediator
        #emit(event)
    }
    class SelectField
    class TextField
    class Checkbox
    class Button
    Mediator <|.. CheckoutForm
    Widget <|-- SelectField
    Widget <|-- TextField
    Widget <|-- Checkbox
    Widget <|-- Button
    Widget --> Mediator : reports to
    CheckoutForm --> SelectField : directs
    CheckoutForm --> TextField : directs
    CheckoutForm --> Checkbox : directs
    CheckoutForm --> Button : directs
```

每个控件都扩展了一个小小的基类，它持有对一个 `Mediator` 的引用，并向它发出事件。`CheckoutForm` 实现了中介者，拥有这些控件，并包含关于它们如何相互影响的每一条规则。从控件出发的箭头只指向中介者接口，这正是让它们保持可复用的原因。

## 示例

同事是一些对结账一无所知的通用控件。为了让示例在任何地方都能运行，这里把它们写成普通对象；在浏览器中，它们会包装 DOM 元素。

```typescript
type UiEvent = "change" | "click";

interface Mediator {
  notify(sender: Widget, event: UiEvent): void;
}

abstract class Widget {
  enabled = true;
  private mediator?: Mediator;

  constructor(readonly name: string) {}

  attach(mediator: Mediator): void {
    this.mediator = mediator;
  }

  protected emit(event: UiEvent): void {
    this.mediator?.notify(this, event);
  }
}

class SelectField extends Widget {
  private current: string | null = null;
  private choices: readonly string[] = [];

  get value(): string | null { return this.current; }
  get options(): readonly string[] { return this.choices; }

  setOptions(options: readonly string[]): void {
    this.choices = options;
    if (this.current !== null && !options.includes(this.current)) this.current = null;
  }

  select(value: string): void {
    if (!this.enabled || !this.choices.includes(value)) throw new Error(`cannot select ${value} in ${this.name}`);
    this.current = value;
    this.emit("change");
  }
}

class TextField extends Widget {
  value = "";
  error: string | null = null;

  type(text: string): void {
    if (!this.enabled) return;
    this.value = text;
    this.emit("change");
  }
}

class Checkbox extends Widget {
  checked = false;

  toggle(): void {
    this.checked = !this.checked;
    this.emit("change");
  }
}

class Button extends Widget {
  click(): void {
    if (this.enabled) this.emit("click");
  }
}
```

所有关于结账的知识都住在中介者中。读一读 `notify` 和 `refresh`，就能知道这个表单所做的一切：

```typescript
const REGIONS: Readonly<Record<string, readonly string[]>> = {
  US: ["CA", "NY", "TX", "WA"],
  CA: ["BC", "ON", "QC"],
  DE: [],
};
const SHIPPING: Readonly<Record<string, readonly string[]>> = {
  US: ["ground", "express", "overnight"],
  CA: ["ground", "express"],
  DE: ["international"],
};
const PROMO_CODES = new Set(["WINTER10", "FREESHIP"]);

interface CheckoutSelection {
  country: string;
  region: string | null;
  shipping: string;
  promoCode: string | null;
  giftMessage: string | null;
}

class CheckoutForm implements Mediator {
  readonly country = new SelectField("country");
  readonly region = new SelectField("region");
  readonly shipping = new SelectField("shipping");
  readonly promo = new TextField("promo");
  readonly gift = new Checkbox("gift");
  readonly giftMessage = new TextField("giftMessage");
  readonly pay = new Button("pay");

  constructor(private readonly onSubmit: (selection: CheckoutSelection) => void) {
    for (const widget of [this.country, this.region, this.shipping, this.promo, this.gift, this.giftMessage, this.pay]) {
      widget.attach(this);
    }
    this.country.setOptions(Object.keys(REGIONS));
    this.refresh();
  }

  notify(sender: Widget, event: UiEvent): void {
    switch (sender) {
      case this.country: {
        const code = this.country.value ?? "";
        this.region.setOptions(REGIONS[code] ?? []);
        this.shipping.setOptions(SHIPPING[code] ?? []);
        break;
      }
      case this.promo: {
        const code = this.promo.value.trim().toUpperCase();
        this.promo.error = code === "" || PROMO_CODES.has(code) ? null : "Unknown promo code";
        break;
      }
      case this.gift:
        if (!this.gift.checked) this.giftMessage.value = "";
        break;
      case this.pay:
        if (event === "click") this.onSubmit(this.selection());
        return;
    }
    this.refresh();
  }

  private refresh(): void {
    this.region.enabled = this.region.options.length > 0;
    this.shipping.enabled = this.shipping.options.length > 0;
    this.giftMessage.enabled = this.gift.checked;
    this.pay.enabled = this.isComplete();
  }

  private isComplete(): boolean {
    return (
      this.country.value !== null &&
      (!this.region.enabled || this.region.value !== null) &&
      this.shipping.value !== null &&
      this.promo.error === null &&
      this.giftMessage.value.length <= 200
    );
  }

  private selection(): CheckoutSelection {
    const country = this.country.value;
    const shipping = this.shipping.value;
    if (country === null || shipping === null) throw new Error("form is incomplete");
    return {
      country,
      region: this.region.value,
      shipping,
      promoCode: this.promo.value.trim().toUpperCase() || null,
      giftMessage: this.gift.checked ? this.giftMessage.value : null,
    };
  }
}
```

驱动这个表单可以看到连锁反应，它们全部由一个对象编排：

```typescript
const form = new CheckoutForm((selection) => console.log("submitting", selection));

form.pay.enabled;                 // false
form.country.select("CA");
form.region.options;              // ["BC", "ON", "QC"]
form.region.select("ON");
form.shipping.select("express");
form.pay.enabled;                 // true

form.promo.type("WINTER1");
form.promo.error;                 // "Unknown promo code"
form.pay.enabled;                 // false
form.promo.type("winter10");

form.country.select("DE");        // region cleared and disabled; "express" not offered, so shipping cleared
form.pay.enabled;                 // false
form.shipping.select("international");

form.gift.toggle();
form.giftMessage.type("Happy holidays, Sam!");
form.pay.click();
// submitting { country: "DE", region: null, shipping: "international", promoCode: "WINTER10", giftMessage: "Happy holidays, Sam!" }
```

`SelectField` 现在可以配上另一个中介者，在账户设置页面上复用，而“支付需要选择配送方式”这条规则只存在一次。测试这些规则只需要驱动控件并检查状态，不需要渲染。

## 何时使用

- 一组对象以明确但复杂的方式通信，由此产生的引用网络难以理解。带有相互依赖控件的表单、对话框和仪表盘是经典的例子。
- 你想复用一些目前无法与它们的邻居分开的组件。
- 分散在多个类中的行为应当可以定制，而不必逐个子类化它们；你只需替换中介者。
- 几个服务或模块必须通过一个多步骤的工作流程来协调，而你希望这个工作流程定义在一个地方（服务层面的版本是[编排](../编排/)或[流程管理器](../流程管理器/)）。
- 组件应当能够被添加或移除，而不必编辑每一个其他组件。

## 何时不使用

- 两三个对象之间的交互很简单。直接调用或回调比一个额外的协调类更容易理解。
- 发布者不需要知道谁会做出反应、如何反应。一个普通的[观察者模式](../观察者模式/)或事件总线，比一个知道所有参与者的中介者更能让参与者保持独立。
- 你只是想为一个子系统提供一个更简单的入口，而子系统的各个部分之间并不需要相互协调。那是[外观模式](../外观模式/)，其中的通信是单向的，子系统并不知道外观的存在。
- 中介者会吸收本应属于同事的领域逻辑。如果协调者开始计算价格、校验地址，它就正在变成一个[上帝对象](../上帝对象/)。
- 各个参与组件由不同团队独立拥有、独立部署。中央协调者会成为一个共享的瓶颈；应考虑使用基于事件的[编舞](../编舞/)。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 同事之间相互解耦，可以被复用 | 中介者集中了复杂性，可能变成一个庞然大物 |
| 交互规则集中在一个可以阅读、测试和修改的地方 | 每一个新的交互都要修改同一个类，可能引起合并冲突 |
| 多对多的关系变成了一对多，更容易推理 | 间接：要弄清一次点击之后发生了什么，就得去读中介者 |
| 替换中介者就能改变行为，而不必触碰同事 | 中介者与它所协调的每一个同事都紧密耦合 |
| 简化了对协作逻辑的单独测试 | 如果中介者的反应又触发了新的通知，可能会出现事件循环 |

核心矛盾在于分布式控制与集中式控制之间。把交互逻辑分散到各个参与者中，每一个写起来都很简单，但整体却无法看清。把它集中在中介者中，整体变得可见，但所有的复杂性都堆积在一个地方。当交互本身就是难点时，中介者才值得使用；让它只负责协调，把真正的领域逻辑下推到同事中或独立的服务中。

## 实现要点

- **让中介者只负责协调。** 它应当决定谁做出反应、以什么顺序反应，而不是计算业务结果。把校验和计算委托给领域对象或函数。
- **防范重入。** 如果中介者设置的值导致某个同事发出另一个事件，就可能形成循环。让程序化的更新跳过通知（就像上面的 `setOptions` 那样），或者追踪一个“正在更新”的标志。
- **优先重新计算派生状态。** 一个根据当前值重新计算每一个可用标志的 `refresh()`，比为每个事件进行增量更新更容易做对。
- **只有一个中介者时可以省略抽象中介者。** GoF 一书指出，如果同事只会与一个具体中介者一起工作，这个接口就是不必要的。在 TypeScript 中，一个小接口很廉价，而且有助于测试，所以通常值得保留。
- **按关注点拆分大型中介者。** 如果一个中介者同时协调地址、支付和配送三个部分，就给每个部分一个自己的中介者，再由一个父级中介者来协调这几个部分。
- **在 UI 框架中，中介者常常是父组件、展示器或视图模型。** [模型-视图-展示器](../模型-视图-展示器/)和[模型-视图-视图模型](../模型-视图-视图模型/)恰恰把协调逻辑放在这个角色中。
- **对“中介者”库要说得准确。** .NET 的 MediatR 这类进程内请求分派器，把一个请求对象路由给一个处理器，这让发送者与处理器解耦，却并不协调一组同事。它们更像是[命令模式](../命令模式/)的分派，而不是 GoF 的中介者。
- **在服务的规模上，中介者变成了基础设施。** [消息代理](../消息代理/)通过让每条消息都经过一个枢纽，把发送者与接收者解耦；而编排器则协调跨服务的工作流程。两者都继承了同样的中央瓶颈风险。

## 已知应用

- Java Swing 的 `ButtonGroup` 协调一组单选按钮，使得选中其中一个时会取消选中其他按钮，而这些按钮彼此并不知道对方。
- 《设计模式》一书描述了 ET++ 和 THINK C 类库中的对话框“主管”，它们协调对话框中的各个控件。
- 空中交通管制是标准的现实类比：飞机与塔台交谈，而不是彼此交谈，由塔台安排起飞和降落的顺序。
- RabbitMQ 等消息代理充当生产者与消费者之间的枢纽，这是 *Enterprise Integration Patterns* 中所描述的集成层面的形式。
- AWS Step Functions 和 Temporal 等工作流编排器，从一个中央定义出发，协调服务之间的调用。

## 相关模式

- [观察者模式](../观察者模式/)：把通知分发给未知的订阅者；中介者知道它的同事并指挥它们。同事常常通过观察者风格的事件来通知中介者。
- [外观模式](../外观模式/)：单向地简化对子系统的访问；中介者协调同伴之间的双向协作。
- [编排](../编排/)：应用于服务之上的中介者，由一个中央协调者指挥工作流程。
- [消息代理](../消息代理/)：一个基础设施层面的中介者，在相互解耦的应用之间路由消息。
- [流程管理器](../流程管理器/)：用于多步骤消息流的有状态中介者。
- [模型-视图-展示器](../模型-视图-展示器/)：展示器在视图控件与模型之间进行调解。
- [命令模式](../命令模式/)：同事可以向中介者发送命令对象，而进程内的“中介者”库本质上就是命令分派器。
- [上帝对象](../上帝对象/)：当中介者在协调之外还积累了领域逻辑时，它就会变成这个样子。

## 参考文献与延伸阅读

- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。中介者模式最初的目录条目，以字体对话框为例。
- Eric Freeman 和 Elisabeth Robson，*Head First Design Patterns*，第 2 版，O'Reilly Media，2020 年。在介绍其余模式的附录中讲解了中介者。
- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns*，Addison-Wesley，2003 年。参见“Message Broker”和“Process Manager”。<https://www.enterpriseintegrationpatterns.com/>
- Martin Fowler，“GUI Architectures”，2006 年。追溯了表单、控制器和展示器如何协调控件。<https://martinfowler.com/eaaDev/uiArchs.html>
- Martin Fowler，“Presentation Model”，2004 年。<https://martinfowler.com/eaaDev/PresentationModel.html>
- Jimmy Bogard，MediatR，一个面向 .NET 的进程内中介者库。<https://github.com/jbogard/MediatR>
- Refactoring.Guru，“Mediator”。<https://refactoring.guru/design-patterns/mediator>
- Wikipedia，“Mediator pattern”。<https://en.wikipedia.org/wiki/Mediator_pattern>
