---
title: 模型-视图-视图模型
slug: 模型-视图-视图模型
category: user-interface
kind: pattern
summary: 把一个界面的状态和行为放在一个对视图一无所知的视图模型中，并让一个数据绑定机制保持视图与视图模型的同步。
aliases:
  - MVVM
  - 模型-视图-绑定器
  - Model-View-Binder
tags:
  - user-interface
  - data-binding
  - presentation
  - testability
related:
  - 展示模型
  - 模型-视图-展示器
  - 模型-视图-控制器
  - 模型-视图-更新
  - 观察者模式
  - 命令模式
  - 信号
---
# 模型-视图-视图模型

## 概要

模型-视图-视图模型（MVVM）给每一个界面一个视图模型：一个普通的对象，它把界面的状态暴露为可观察的属性，把它的动作暴露为命令。视图声明对这些属性和命令的绑定，而一个[数据绑定](https://en.wikipedia.org/wiki/Data_binding)机制让两侧保持同步。视图模型从不引用视图，所以它很容易测试，而视图几乎不包含任何代码。

## 别名

MVVM。有些作者使用模型-视图-绑定器（Model-View-Binder，MVB），这强调了绑定器才是让这个模式得以运作的部分。MVVM 是 Martin Fowler 的[展示模型](../展示模型/)针对拥有绑定引擎的平台的一种特化。

## 意图

消除一个界面与它的逻辑之间手写的同步代码。让设计师以标记的形式拥有视图，让开发者以一个可测试的类的形式拥有行为，并让一个框架层面的绑定器把它们连接起来。

## 问题

你正在构建一个结账支付表单。它有用于持卡人姓名、卡号、有效期和金额的字段。卡号字段会把自己格式化为每四位一组。每一个字段在用户离开它之后都会显示它自己的错误。只有当每一个字段都有效、并且没有正在进行的支付时，“支付”按钮才会被启用。在支付期间，会显示一个加载指示器，并且字段变为只读。成功之后，会出现一个收据编号。

如果使用[模型-视图-展示器](../模型-视图-展示器/)，你会编写一个有十几个方法的视图接口（`setCardNumberText`、`setCardNumberError`、`setPayEnabled`、`setFieldsReadOnly` 等等），而展示器会在恰好正确的时刻调用它们。在一个分支中漏掉一次调用，“支付”按钮就会永远保持禁用。大部分代码都是把值从一个地方复制到另一个地方再复制回来的管道代码。

你想要的是把关系描述一次（“当 `canPay` 为 true 时，‘支付’按钮被启用”），然后让平台使它一直成立。这正是数据绑定所提供的，而 MVVM 是给绑定一个形态良好的目标的模式。

## 背景与制约因素

- **同步代码既乏味又充满缺陷。** 在每一次变化时在控件和对象之间复制值，正是“标签没有更新”这类缺陷的来源。
- **展示逻辑仍然需要测试。** 验证消息、启用状态和进行中的状态应当可以在没有一个运行中的用户界面的情况下进行测试。
- **设计师和开发者想要不同的工具。** 基于标记的视图（XAML、HTML 模板）让设计师可以在不接触行为代码的情况下工作。
- **绑定是隐式的。** 位于绑定表达式中的行为，比一次显式的方法调用更难追踪和调试。
- **粒度很重要。** 太多细粒度的可观察属性会让一个视图模型变得嘈杂；太少则会迫使视图自己去计算东西。

## 解决方案

在视图和模型之间引入一个视图模型，并给它一个绑定器能够使用的形态。

参与者有：

- **模型**：领域对象和服务，例如一个支付网关客户端和卡片验证规则。
- **视图模型**：视图的一个抽象。它把状态暴露为可观察的属性（`cardNumber`、`cardNumberError`、`isPaying`），把派生的状态暴露为计算属性（`canPay`），并把动作暴露为知道自己当前是否可以执行的命令（`pay`）。它调用模型并更新它自己的属性。它不持有对视图或任何控件类型的引用。
- **视图**：声明绑定的标记或薄代码：“这个文本框双向绑定到 `cardNumber`”，“这个按钮运行 `pay`，并在 `pay.canExecute` 时被启用”。
- **绑定器**：订阅属性变化通知、更新控件，并把用户输入写回视图模型的框架机制。在 WPF 中，这是由 `INotifyPropertyChanged` 驱动的绑定引擎；在 Web 库中，它通常建立在[观察者模式](../观察者模式/)或[信号](../信号/)之上。

知识的方向是关键。在 MVP 中，展示器通过一个接口知道视图，并向它推送。在 MVVM 中，视图模型对视图一无所知；视图通过绑定来拉取状态。这就是为什么一个视图模型可以驱动好几个视图，以及为什么测试根本不需要伪造的视图：它们直接读取视图模型的属性。

Microsoft 的 Windows Presentation Foundation（WPF）团队的一位架构师 John Gossman 在 2005 年引入了这个名称，并把它描述为针对 WPF 量身定制的展示模型的一种变体。

## 结构

```mermaid
flowchart LR
    View -- two-way bindings --> Binder
    Binder -- reads properties, runs commands --> ViewModel
    ViewModel -- property changed --> Binder
    Binder -- updates widgets --> View
    ViewModel -- calls --> Model
    Model -- results --> ViewModel
```

视图从不在代码中直接调用视图模型；它声明绑定，然后由绑定器来完成工作。当用户输入时，绑定器写入一个视图模型属性。视图模型重新计算派生的属性，并发出变化通知。绑定器收到它们，然后刷新每一个被绑定的控件。当用户按下“支付”时，绑定器调用 `pay` 命令，后者调用模型，并随着支付的进展更新属性。

## 示例

诸如 WPF 和 .NET MAUI 之类的平台自带了一个绑定器。为了让这个示例不依赖于任何框架，这里是一个用 TypeScript 编写的最小的可观察对象和绑定器，大约相当于一个小库会给你的东西。

```typescript
type Listener = () => void;

export class Observable<T> {
  private readonly listeners = new Set<Listener>();
  constructor(private current: T) {}
  get value(): T { return this.current; }
  set value(next: T) {
    if (Object.is(next, this.current)) return;
    this.current = next;
    for (const listener of this.listeners) listener();
  }
  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}

export class Computed<T> {
  private readonly listeners = new Set<Listener>();
  constructor(private readonly compute: () => T, sources: Array<Observable<unknown>>) {
    for (const source of sources) source.subscribe(() => this.listeners.forEach((l) => l()));
  }
  get value(): T { return this.compute(); }
  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}

export class AsyncCommand {
  constructor(private readonly run: () => Promise<void>, readonly canExecute: Computed<boolean>) {}
  async execute(): Promise<void> {
    if (this.canExecute.value) await this.run();
  }
}
```

视图模型持有界面行为的每一个细节。注意它没有从 DOM 导入任何东西。

```typescript
export interface PaymentGateway {
  charge(request: { cardholder: string; cardNumber: string; expiry: string; amountCents: number }): Promise<{ receipt: string }>;
}

const digitsOnly = (s: string) => s.replace(/\D/g, "");

function luhnValid(digits: string): boolean {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 1) { d *= 2; if (d > 9) d -= 9; }
    sum += d;
  }
  return digits.length >= 13 && sum % 10 === 0;
}

export class PaymentViewModel {
  readonly cardholder = new Observable("");
  readonly cardNumber = new Observable("");
  readonly expiry = new Observable("");
  readonly isPaying = new Observable(false);
  readonly receipt = new Observable<string | null>(null);
  readonly failure = new Observable<string | null>(null);

  readonly cardNumberError = new Computed(() => {
    const digits = digitsOnly(this.cardNumber.value);
    return digits.length === 0 || luhnValid(digits) ? null : "That card number does not look right.";
  }, [this.cardNumber]);

  readonly expiryError = new Computed(() => {
    const match = /^(\d{2})\/(\d{2})$/.exec(this.expiry.value);
    if (this.expiry.value === "") return null;
    if (!match) return "Use MM/YY.";
    const expiresAt = new Date(2000 + Number(match[2]), Number(match[1]));
    return expiresAt > new Date() ? null : "This card has expired.";
  }, [this.expiry]);

  readonly canPay = new Computed(
    () =>
      !this.isPaying.value &&
      this.receipt.value === null &&
      this.cardholder.value.trim() !== "" &&
      digitsOnly(this.cardNumber.value) !== "" &&
      this.expiry.value !== "" &&
      this.cardNumberError.value === null &&
      this.expiryError.value === null,
    [this.isPaying, this.receipt, this.cardholder, this.cardNumber, this.expiry],
  );

  readonly pay = new AsyncCommand(() => this.submit(), this.canPay);

  constructor(private readonly gateway: PaymentGateway, readonly amountCents: number) {}

  formatCardNumber(): void {
    this.cardNumber.value = digitsOnly(this.cardNumber.value).replace(/(\d{4})(?=\d)/g, "$1 ");
  }

  private async submit(): Promise<void> {
    this.isPaying.value = true;
    this.failure.value = null;
    try {
      const { receipt } = await this.gateway.charge({
        cardholder: this.cardholder.value.trim(),
        cardNumber: digitsOnly(this.cardNumber.value),
        expiry: this.expiry.value,
        amountCents: this.amountCents,
      });
      this.receipt.value = receipt;
    } catch {
      this.failure.value = "The payment was declined. No money was taken.";
    } finally {
      this.isPaying.value = false;
    }
  }
}
```

视图是一组一行的绑定。在 WPF 或 MAUI 中，这些会是 XAML 属性；在这里，它们是一些小的辅助函数调用。

```typescript
type Readable<T> = { readonly value: T; subscribe(listener: () => void): () => void };

function bindText(el: HTMLElement, source: Readable<string | null>): void {
  const update = () => { el.textContent = source.value ?? ""; };
  source.subscribe(update);
  update();
}

function bindValue(input: HTMLInputElement, source: Observable<string>, onBlur?: () => void): void {
  source.subscribe(() => { if (input.value !== source.value) input.value = source.value; });
  input.addEventListener("input", () => { source.value = input.value; });
  if (onBlur) input.addEventListener("blur", onBlur);
  input.value = source.value;
}

function bindCommand(button: HTMLButtonElement, command: AsyncCommand): void {
  const update = () => { button.disabled = !command.canExecute.value; };
  command.canExecute.subscribe(update);
  button.addEventListener("click", () => void command.execute());
  update();
}

declare const gateway: PaymentGateway;

const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const vm = new PaymentViewModel(gateway, 4_999);

bindValue($<HTMLInputElement>("#cardholder"), vm.cardholder);
bindValue($<HTMLInputElement>("#card-number"), vm.cardNumber, () => vm.formatCardNumber());
bindValue($<HTMLInputElement>("#expiry"), vm.expiry);
bindText($("#card-number-error"), vm.cardNumberError);
bindText($("#expiry-error"), vm.expiryError);
bindText($("#receipt"), vm.receipt);
bindText($("#failure"), vm.failure);
bindCommand($<HTMLButtonElement>("#pay"), vm.pay);
```

测试根本不需要视图：设置属性，运行命令，读取属性。

```typescript
const testVm = new PaymentViewModel({ charge: async () => ({ receipt: "R-1001" }) }, 1_500);
testVm.cardholder.value = "Ada Lovelace";
testVm.cardNumber.value = "4242 4242 4242 4242";
testVm.expiry.value = "12/39";
console.assert(testVm.canPay.value === true);
await testVm.pay.execute();
console.assert(testVm.receipt.value === "R-1001" && testVm.canPay.value === false);
```

## 何时使用

- 你的平台有一个一流的绑定引擎：WPF、.NET MAUI、Avalonia、搭配 Android ViewModel 的 Jetpack Compose、Knockout，或者一个基于信号的 Web 库。
- 界面有丰富的、相互依赖的状态（验证、启用状态、进度），否则就需要大量的手工同步。
- 你希望在没有任何伪造视图的情况下，用快速的测试来覆盖展示逻辑。
- 设计师以标记的形式维护视图，并且不应当需要编辑行为代码。
- 一个视图模型应当驱动好几个视图，例如同一个界面的手机布局和平板布局。

## 何时不使用

- 你的平台没有绑定引擎。为一个界面编写你自己的绑定器，比[模型-视图-展示器](../模型-视图-展示器/)的工作量更大。
- 你的用户界面框架根据不可变的状态重新渲染（Elm、带有一个 reducer 的 React）。[模型-视图-更新](../模型-视图-更新/)比可变的可观察属性更适合那种模型。
- 界面很简单并且是只读的；一个根据普通对象渲染出的模板就足够了。
- 性能至关重要，而绑定引擎的开销（反射、许多细粒度的订阅）出现在了性能剖析中，例如在非常大的网格中。
- 你的团队无法调试绑定。悄无声息的绑定失败（一个拼写错误的属性路径什么也没有绑定到）在某些平台上是一项真实的代价。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 很少或没有同步代码 | 绑定行为是隐式的，更难调试 |
| 视图模型可以在没有任何视图的情况下进行测试 | 需要一个绑定引擎或库 |
| 视图模型不知道视图，所以它可以服务于好几个视图 | 对于复杂的界面，视图模型可能会膨胀成“上帝对象” |
| 设计师和开发者在不同的文件上工作 | 细粒度的可观察对象可能会耗费内存和性能 |
| 命令把“我现在可以做这件事吗？”的逻辑集中起来 | 如果不加防范，双向绑定可能会造成更新循环 |

核心矛盾在于显式的流向与隐式的流向之间。绑定恰恰是通过隐藏“把这个值复制到那里”这一步来消除样板代码的，而当出了问题时，隐藏的步骤更难推理。让视图模型保持小而聚焦，让绑定表达式保持简单（标记中不放逻辑），并把每一个决策都放在一个你可以测试的视图模型属性中。

## 实现要点

- **视图模型中不出现视图类型。** 如果一个视图模型导入了一个控件、一种颜色或一个导航控制器，它就不再是可测试的了。暴露一个布尔值 `isOverdue`，然后让视图来选择颜色。
- **暴露可以直接显示的值。** 格式化的字符串和布尔值绑定起来很干净；原始的领域对象则会把格式化逻辑推到视图中或转换器中。
- **防范双向绑定。** 只在值真正发生变化时才发出通知（上面的 `Object.is` 检查），否则一个会改写输入的格式化器可能会永远循环下去。
- **命令携带它们自己的启用状态。** 一个带有 `canExecute` 检查的命令，把“按钮是否被启用”保留在一个地方，而不是散布在整个视图中。
- **生命周期很重要。** 从视图到一个生命周期更长的视图模型的订阅必须被释放，否则视图就会泄漏。Android 的 ViewModel 之所以存在，很大程度上就是为了在视图来来去去时，能在配置变更中存活下来。
- **组合视图模型。** 把一个大的界面拆分为若干子视图模型（每个面板一个），而不是一个有 60 个属性的类。
- **使用平台的工具包。** 在 .NET 上，CommunityToolkit.Mvvm 包会生成属性变化和命令的样板代码；在 Web 上，信号库扮演着绑定器的角色。

## 已知应用

- Windows Presentation Foundation（WPF）、Silverlight 和 .NET MAUI，在那里 MVVM 是推荐的模式，由 `INotifyPropertyChanged`、`ICommand` 和 XAML 绑定提供支持。
- Microsoft 的 Prism 库，以及面向 .NET 的 CommunityToolkit.Mvvm 包。
- Knockout.js，它围绕可观察对象和 HTML 中的声明式绑定而构建。
- Android Jetpack 的 `ViewModel` 类，与 LiveData、Kotlin flow 或 Jetpack Compose 一起使用。
- Vue.js，它的文档曾指出它的设计在一定程度上受到了 MVVM 的启发。

## 相关模式

- [展示模型](../展示模型/)：MVVM 所特化的通用模式；MVVM 增加了存在一个绑定引擎的假设。
- [模型-视图-展示器](../模型-视图-展示器/)：展示器向一个视图接口推送；视图模型则由绑定从中拉取，并且从不看到视图。
- [模型-视图-控制器](../模型-视图-控制器/)：视图直接观察模型的那个前身。
- [模型-视图-更新](../模型-视图-更新/)：用不可变的状态和消息取代可变的可观察属性。
- [观察者模式](../观察者模式/)：大多数绑定器底层的变化通知机制。
- [信号](../信号/)：一种现代的细粒度响应式原语，常常被用来在 Web 上构建视图模型。
- [命令模式](../命令模式/)：视图模型动作的形态，包括“能否执行”的检查。

## 参考文献与延伸阅读

- John Gossman，“Introduction to Model/View/ViewModel pattern for building WPF apps”，Microsoft 博客，2005 年。<https://learn.microsoft.com/en-us/archive/blogs/johngossman/introduction-to-modelviewviewmodel-pattern-for-building-wpf-apps>
- Josh Smith，“WPF Apps With The Model-View-ViewModel Design Pattern”，*MSDN Magazine*，2009 年 2 月。<https://learn.microsoft.com/en-us/archive/msdn-magazine/2009/february/patterns-wpf-apps-with-the-model-view-viewmodel-design-pattern>
- Martin Fowler，“Presentation Model”，martinfowler.com，2004 年。<https://martinfowler.com/eaaDev/PresentationModel.html>
- Microsoft，“Model-View-ViewModel”，载于 *Enterprise Application Patterns Using .NET MAUI*，Microsoft Learn。<https://learn.microsoft.com/en-us/dotnet/architecture/maui/mvvm>
- Microsoft，“Introduction to the MVVM Toolkit”，.NET Community Toolkit 文档。<https://learn.microsoft.com/en-us/dotnet/communitytoolkit/mvvm/>
- Android Developers，“ViewModel overview”。<https://developer.android.com/topic/libraries/architecture/viewmodel>
- Knockout.js 文档，“Observables”。<https://knockoutjs.com/documentation/observables.html>
- Wikipedia，“Model–view–viewmodel”。<https://en.wikipedia.org/wiki/Model%E2%80%93view%E2%80%93viewmodel>
