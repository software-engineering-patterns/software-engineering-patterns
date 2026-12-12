---
title: 被动视图
slug: 被动视图
category: user-interface
kind: pattern
summary: 让视图成为一组完全没有逻辑的控件，并让一个展示器从中读取输入，并把每一个值和状态写入其中，使整个界面的行为可以在没有视图的情况下进行测试。
aliases: []
tags:
  - user-interface
  - presentation
  - testability
  - test-doubles
related:
  - 模型-视图-展示器
  - 展示模型
  - 模型-视图-视图模型
  - 谦卑对象
  - 测试替身
  - 模型-视图-控制器
---
# 被动视图

## 概要

被动视图是[模型-视图-展示器](../模型-视图-展示器/)最严格的形式。视图不包含任何逻辑，也不知道模型；它只为它的控件暴露简单的 getter 和 setter，并转发用户事件。一个展示器（有时被称为控制器）处理每一个事件，从视图读取值，与模型交谈，并把每一个字段、标签和启用标志写回视图。由于视图简单到不会出错，你可以通过用一个伪造实现替换它来测试整个界面。

## 意图

通过把每一个决策（包括视图与模型之间的同步）都移出视图，来最大化一个用户界面的可测试面，使唯一未经测试的代码是一层微不足道的赋值。

## 问题

设想一个客户支持工具中的退款界面。一位客服人员打开一个订单，看到客户、订单总额以及已经退款的金额。他们输入一个退款金额并选择一个原因。界面会显示还剩多少可以退款。如果金额超过 200 美元，或者原因是“善意补偿”，就会出现一条“需要经理批准”的提示，并且按钮标签会从“退款”变为“申请批准”。一个超过可退款余额的金额会显示一个错误，并禁用按钮。输入“12.5”没有问题；输入“12.555”或“abc”则不行。

这是大量的行为，而其中的每一点都曾在某个时候引发过一次事故。有一次，有人因为剩余余额没有刷新而对一个订单退款了两次。使用监督控制器形式的[模型-视图-展示器](../模型-视图-展示器/)时，你可能会把订单总额和已退款金额直接从视图绑定到模型上，而只把复杂的行为路由经过展示器。这就把“剩余余额”的显示，也就是恰恰出了问题的那个东西，留在了未经测试的绑定代码中。你需要能够断言“在输入 50 之后，剩余金额标签显示为 $30.00，并且按钮被启用”的测试，而无需启动一个浏览器或一个桌面运行时。

## 背景与制约因素

- **视图是最难测试的东西。** 控件工具包需要一个显示器、一个事件循环或一个浏览器，而针对它们的测试既缓慢又脆弱。
- **同步缺陷是真正的缺陷。** “标签没有刷新”是用户界面缺陷的一个常见类别，而绑定代码也不例外。
- **你想要完全的控制。** 有些界面需要精确的更新顺序，或者需要在没有数据绑定的工具包上工作。
- **间接层是有代价的。** 每一个可见的元素都需要一个 setter，每一个输入都需要一个 getter 或一个事件，这意味着比绑定更多的代码。
- **视图的简单性就是全部的赌注。** 如果视图长出了任何逻辑，它就又变成了未经测试的逻辑。

## 解决方案

把视图缩减为一个[谦卑对象](../谦卑对象/)：某种简单到你无需测试就可以信任的东西。把其他一切都放到一个展示器中。

参与者有：

- **模型**：领域对象和服务（订单、退款策略、支付 API）。
- **视图**：控件。它实现一个只由原始操作组成的视图接口：设置这段文本、设置这个标志、读取这个输入，以及“当用户做了 X 时告诉展示器”。它没有条件判断，也没有对模型的引用。
- **视图接口**：展示器据以编程的契约。测试用一个记录状态的[测试替身](../测试替身/)来实现它。
- **展示器**：处理每一个用户事件，从视图读取输入，验证并解析它，调用模型，计算每一个显示值，并把每一个值写入视图。

它与一般的 MVP 模式之间的区别是程度上的，却有着一个鲜明的后果。在监督控制器中，视图可以自己把简单的值绑定到模型上，而展示器只在复杂的逻辑上介入。在被动视图中，视图从不看到模型，所以没有需要测试的绑定，也没有绕过展示器从模型到屏幕的路径。它与[展示模型](../展示模型/)的区别在于方向：在那里，视图从一个界面模型中拉取状态；在这里，展示器把状态推送到视图中。

Martin Fowler 在 2006 年把 MVP 拆分为被动视图和监督控制器时，为被动视图命名。这个思想更古老：Michael Feathers 2002 年的文章“The Humble Dialog Box”描述了让对话框变得“谦卑”，使它们的逻辑可以被测试，而这个词后来成为了更通用的谦卑对象模式的名称。

## 结构

```mermaid
sequenceDiagram
    actor Agent
    participant View
    participant Presenter
    participant Model
    Agent->>View: types "50"
    View->>Presenter: amountChanged()
    Presenter->>View: getAmountText()
    View-->>Presenter: "50"
    Presenter->>Model: check refund policy
    Model-->>Presenter: allowed, no approval needed
    Presenter->>View: setRemainingText("$30.00")
    Presenter->>View: setAmountError(null)
    Presenter->>View: setSubmitEnabled(true)
```

每一个到达视图的箭头都是一个原始的 setter，而每一个来自视图的箭头都是一个单纯的通知或一个 getter。展示器完成全部的思考。在一个测试中，视图的生命线是一个伪造对象，而断言检查的是它收到的值。

## 示例

视图接口被有意设计得很低层次。它用控件而不是领域的术语来表达，因为视图绝不能解释任何东西。

```typescript
export type RefundReason = "damaged" | "late" | "wrong-item" | "goodwill";

export interface RefundView {
  // Inputs
  getAmountText(): string;
  getReason(): RefundReason | "";
  // Outputs
  setCustomerText(text: string): void;
  setOrderTotalText(text: string): void;
  setRemainingText(text: string): void;
  setAmountError(text: string | null): void;
  setApprovalNoticeVisible(visible: boolean): void;
  setSubmitLabel(text: string): void;
  setSubmitEnabled(enabled: boolean): void;
  setBusy(busy: boolean): void;
  showResult(text: string): void;
  // Event wiring
  onAmountChanged(handler: () => void): void;
  onReasonChanged(handler: () => void): void;
  onSubmit(handler: () => void): void;
}
```

展示器拥有解析、策略检查、格式化，以及每一个启用或可见标志。

```typescript
export interface Order { id: string; customerName: string; totalCents: number; refundedCents: number }

export interface RefundService {
  refund(orderId: string, amountCents: number, reason: RefundReason): Promise<{ reference: string }>;
  requestApproval(orderId: string, amountCents: number, reason: RefundReason): Promise<{ ticket: string }>;
}

const APPROVAL_THRESHOLD_CENTS = 200_00;
const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const fmt = (cents: number) => money.format(cents / 100);

function parseAmount(text: string): number | null {
  const match = /^\s*\$?(\d{1,7})(?:\.(\d{1,2}))?\s*$/.exec(text);
  if (!match) return null;
  return Number(match[1]) * 100 + Number((match[2] ?? "0").padEnd(2, "0"));
}

export class RefundPresenter {
  private busy = false;

  constructor(private readonly view: RefundView, private order: Order, private readonly service: RefundService) {
    view.onAmountChanged(() => this.refresh());
    view.onReasonChanged(() => this.refresh());
    view.onSubmit(() => void this.submit());
    view.setCustomerText(order.customerName);
    view.setOrderTotalText(`${fmt(order.totalCents)} (refunded so far: ${fmt(order.refundedCents)})`);
    this.refresh();
  }

  private get refundableCents(): number {
    return this.order.totalCents - this.order.refundedCents;
  }

  private evaluate(): { amount: number | null; error: string | null; needsApproval: boolean } {
    const text = this.view.getAmountText();
    if (text.trim() === "") return { amount: null, error: null, needsApproval: false };
    const amount = parseAmount(text);
    if (amount === null) return { amount: null, error: "Enter an amount like 12.50.", needsApproval: false };
    if (amount === 0) return { amount: null, error: "The amount must be more than zero.", needsApproval: false };
    if (amount > this.refundableCents) return { amount: null, error: `At most ${fmt(this.refundableCents)} can be refunded.`, needsApproval: false };
    const needsApproval = amount > APPROVAL_THRESHOLD_CENTS || this.view.getReason() === "goodwill";
    return { amount, error: null, needsApproval };
  }

  private refresh(): void {
    const { amount, error, needsApproval } = this.evaluate();
    this.view.setAmountError(error);
    this.view.setRemainingText(fmt(this.refundableCents - (amount ?? 0)));
    this.view.setApprovalNoticeVisible(needsApproval);
    this.view.setSubmitLabel(needsApproval ? "Request approval" : "Refund");
    this.view.setSubmitEnabled(!this.busy && amount !== null && this.view.getReason() !== "");
    this.view.setBusy(this.busy);
  }

  private async submit(): Promise<void> {
    const { amount, needsApproval } = this.evaluate();
    const reason = this.view.getReason();
    if (this.busy || amount === null || reason === "") return;
    this.busy = true;
    this.refresh();
    try {
      if (needsApproval) {
        const { ticket } = await this.service.requestApproval(this.order.id, amount, reason);
        this.view.showResult(`Sent for approval (ticket ${ticket}).`);
      } else {
        const { reference } = await this.service.refund(this.order.id, amount, reason);
        this.order = { ...this.order, refundedCents: this.order.refundedCents + amount };
        this.view.setOrderTotalText(`${fmt(this.order.totalCents)} (refunded so far: ${fmt(this.order.refundedCents)})`);
        this.view.showResult(`Refunded ${fmt(amount)} (reference ${reference}).`);
      }
    } catch {
      this.view.showResult("The refund failed. Nothing was charged back; try again.");
    } finally {
      this.busy = false;
      this.refresh();
    }
  }
}
```

真实的视图只是赋值和事件转发。其中没有一个做出业务决策的 `if`。

```typescript
export class DomRefundView implements RefundView {
  constructor(private readonly root: HTMLElement) {}
  private q<T extends HTMLElement>(selector: string): T { return this.root.querySelector<T>(selector)!; }

  getAmountText() { return this.q<HTMLInputElement>("#amount").value; }
  getReason() { return this.q<HTMLSelectElement>("#reason").value as RefundReason | ""; }
  setCustomerText(text: string) { this.q("#customer").textContent = text; }
  setOrderTotalText(text: string) { this.q("#order-total").textContent = text; }
  setRemainingText(text: string) { this.q("#remaining").textContent = text; }
  setAmountError(text: string | null) { this.q("#amount-error").textContent = text ?? ""; }
  setApprovalNoticeVisible(visible: boolean) { this.q("#approval-notice").hidden = !visible; }
  setSubmitLabel(text: string) { this.q("#submit").textContent = text; }
  setSubmitEnabled(enabled: boolean) { this.q<HTMLButtonElement>("#submit").disabled = !enabled; }
  setBusy(busy: boolean) { this.root.toggleAttribute("aria-busy", busy); }
  showResult(text: string) { this.q("#result").textContent = text; }
  onAmountChanged(handler: () => void) { this.q("#amount").addEventListener("input", handler); }
  onReasonChanged(handler: () => void) { this.q("#reason").addEventListener("change", handler); }
  onSubmit(handler: () => void) { this.q("#submit").addEventListener("click", handler); }
}

declare const refundService: RefundService;

new RefundPresenter(
  new DomRefundView(document.getElementById("refund")!),
  { id: "ORD-104233", customerName: "Priya Natarajan", totalCents: 80_00, refundedCents: 0 },
  refundService,
);
```

伪造的视图在字段中持有状态，并让测试可以“输入”。测试检查的正是客服人员会看到的东西。

```typescript
class FakeRefundView implements RefundView {
  amountText = ""; reason: RefundReason | "" = "";
  remaining = ""; amountError: string | null = null; approvalVisible = false;
  submitLabel = ""; submitEnabled = false; result = "";
  private handlers: Record<"amount" | "reason" | "submit", () => void> = { amount: () => {}, reason: () => {}, submit: () => {} };

  getAmountText() { return this.amountText; }
  getReason() { return this.reason; }
  setCustomerText() {}
  setOrderTotalText() {}
  setRemainingText(text: string) { this.remaining = text; }
  setAmountError(text: string | null) { this.amountError = text; }
  setApprovalNoticeVisible(visible: boolean) { this.approvalVisible = visible; }
  setSubmitLabel(text: string) { this.submitLabel = text; }
  setSubmitEnabled(enabled: boolean) { this.submitEnabled = enabled; }
  setBusy() {}
  showResult(text: string) { this.result = text; }
  onAmountChanged(h: () => void) { this.handlers.amount = h; }
  onReasonChanged(h: () => void) { this.handlers.reason = h; }
  onSubmit(h: () => void) { this.handlers.submit = h; }

  type(amount: string) { this.amountText = amount; this.handlers.amount(); }
  choose(reason: RefundReason) { this.reason = reason; this.handlers.reason(); }
}

const fake = new FakeRefundView();
new RefundPresenter(fake, { id: "ORD-1", customerName: "Test", totalCents: 80_00, refundedCents: 0 }, {
  refund: async () => ({ reference: "RF-9" }),
  requestApproval: async () => ({ ticket: "AP-3" }),
});
fake.type("50");
fake.choose("damaged");
console.assert(fake.remaining === "$30.00" && fake.submitEnabled && fake.submitLabel === "Refund");
fake.choose("goodwill");
console.assert(fake.approvalVisible && fake.submitLabel === "Request approval");
fake.type("95");
console.assert(fake.amountError === "At most $80.00 can be refunded." && !fake.submitEnabled);
```

## 何时使用

- 界面承载着风险（金钱、医疗数据、权限），而你希望每一个可见的值和状态都被快速的测试所覆盖。
- 你的工具包没有数据绑定，或者它的绑定不可靠或难以测试。
- 你需要对控件更新的顺序和时机进行精确的控制。
- 你希望视图可以被一位设计师或一个不同的工具包替换，而不触及任何行为。
- 你正在为一个遗留表单补充测试：提取一个被动视图展示器是一种机械的、低风险的重构。

## 何时不使用

- 你的平台有良好的数据绑定；[模型-视图-视图模型](../模型-视图-视图模型/)以少得多的胶水代码提供了类似的可测试性。
- 界面主要是显示数据，几乎没有行为。每个字段一个 setter 纯粹是繁文缛节；一个根据普通对象渲染出的模板，或者监督控制器，就足够了。
- 你根据状态进行声明式渲染（React、SwiftUI、Elm）。命令式的 setter 会与框架对抗；改用[模型-视图-更新](../模型-视图-更新/)或一个视图模型。
- 非常大或高度动态的视图（有数千个单元格的网格、画布）。每个元素一个 setter 的接口会变得笨重而缓慢。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 几乎所有的界面行为都可以进行单元测试 | 冗长：每一个输出一个 setter，每一个输入一个 getter 或事件 |
| 视图微不足道，所以未经测试的代码极少 | 对于复杂的界面，展示器可能会变得很庞大 |
| 没有从模型到屏幕的隐藏绑定路径 | 视图接口与布局绑定在一起，并随着布局而变化 |
| 适用于任何工具包，包括没有绑定的工具包 | 细粒度的 setter 调用可能会导致冗余的重绘 |
| 对更新顺序的精确控制 | 比监督控制器或 MVVM 有更多需要维护的代码 |

核心矛盾在于可测试性与冗长之间。被动视图通过拒绝让视图做任何事情，换取了尽可能大的被测试面，并为此付出了样板代码的代价：每一个标签都是一个接口上的方法、真实视图上的一个方法，以及伪造实现上的一个方法。在缺陷代价高昂的地方使用它，而在界面主要用于显示的地方接受监督控制器或 MVVM。

## 实现要点

- **视图中没有条件判断。** 如果你发现自己在视图中写 `if`，就把这个决策移到展示器中，并把结果作为一个标志或字符串传递过去。
- **让展示器不包含工具包类型。** 它应当能够在一个没有 DOM 或窗口库的测试运行器中编译和运行。
- **一个刷新方法。** 在一个地方重新计算并推送所有派生的状态，就像上面的 `refresh` 所做的那样，可以防止“忘记在这个分支中更新标签”的缺陷，而这正是被动视图想要消除的。
- **基于状态的伪造实现胜过记录调用的模拟对象。** 一个存储每个字段最后一个值的伪造视图，让测试读起来就像用户所看到的东西，并且能在重新排列 setter 调用顺序的重构中存活下来。
- **从视图中读取是可以的。** 展示器可以按需拉取输入值（`getAmountText`），而不是缓存它们；这让视图保持为用户输入内容的唯一来源。
- **当接口增长时对 setter 进行分组。** 对于大的界面，按面板拆分视图接口，并给每一个面板它自己的展示器。

## 已知应用

- Michael Feathers 的谦卑对话框，这是 2002 年的一项技术，它把对话框逻辑提取到一个位于谦卑的视图接口之后的、可测试的“智能对象”中，而被动视图把它形式化了。
- 许多 Windows Forms、Swing 以及 Jetpack 之前的 Android 应用使用被动视图展示器，在绑定支持很弱或没有绑定支持的平台上对界面进行单元测试。这些大多是内部代码库，所以把这看作一种广泛的实践，而不是一个有名字的产品。

## 相关模式

- [模型-视图-展示器](../模型-视图-展示器/)：被动视图所属的家族；监督控制器是更宽松的兄弟，它让视图自己绑定简单的数据。
- [展示模型](../展示模型/)：把同样的逻辑保留在视图之外，但让视图拉取状态，而不是由展示器推送状态。
- [模型-视图-视图模型](../模型-视图-视图模型/)：用一个绑定引擎取代手写的 setter。
- [谦卑对象](../谦卑对象/)：通用的测试模式；被动视图就是那个谦卑对象。
- [测试替身](../测试替身/)：让展示器测试成为可能的伪造视图。
- [模型-视图-控制器](../模型-视图-控制器/)：视图观察模型并保留展示逻辑的那个前身。

## 参考文献与延伸阅读

- Martin Fowler，“Passive View”，martinfowler.com，2006 年。<https://martinfowler.com/eaaDev/PassiveScreen.html>
- Martin Fowler，“Supervising Controller”，martinfowler.com，2006 年。<https://martinfowler.com/eaaDev/SupervisingPresenter.html>
- Martin Fowler，“GUI Architectures”，martinfowler.com，2006 年。<https://martinfowler.com/eaaDev/uiArchs.html>
- Martin Fowler，“Retirement note for Model View Presenter Pattern”，martinfowler.com，2006 年。<https://martinfowler.com/eaaDev/ModelViewPresenter.html>
- Michael Feathers，“The Humble Dialog Box”，Object Mentor，2002 年。
- Gerard Meszaros，*xUnit Test Patterns: Refactoring Test Code*，Addison-Wesley，2007 年，“Humble Object”。<http://xunitpatterns.com/Humble%20Object.html>
- Martin Fowler，“Humble Object”，martinfowler.com bliki。<https://martinfowler.com/bliki/HumbleObject.html>
- Mike Potel，“MVP: Model-View-Presenter, The Taligent Programming Model for C++ and Java”，Taligent, Inc.，1996 年。
