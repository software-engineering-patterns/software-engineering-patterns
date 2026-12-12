---
title: 魔法按钮
slug: 魔法按钮
category: anti-patterns
kind: anti-pattern
summary: 一个界面的所有业务逻辑都在一个按钮的点击处理程序中运行，于是用户在按下它之前得不到任何帮助，而这些逻辑离开了用户界面就无法被复用或测试。
aliases:
  - 魔法按钮
  - 智能 UI
  - 点击处理程序中的逻辑
  - Smart UI
  - Logic in the click handler
tags:
  - user-interface
  - separation-of-concerns
  - coupling
  - usability
  - testability
related:
  - 模型-视图-展示器
  - 模型-视图-控制器
  - 展示模型
  - 被动视图
  - 服务层
  - 关注点分离
  - 上帝对象
  - 乐观界面
---
# 魔法按钮

## 概要

魔法按钮是这样一种用户界面：表单是一个由输入框组成的被动网格，而所有真正的工作都发生在附加于一个“保存”或“提交”按钮上的一个事件处理程序之中。验证、计算、持久化和导航都被内联地写在那个处理程序里，于是界面和[业务逻辑](https://en.wikipedia.org/wiki/Business_logic)只在一个时间点上接触：点击的那一刻。用户在不知情的情况下填写所有内容，而决定他们的输入是否可以接受的代码，除了在那个按钮内部之外，在任何地方都无法运行。

## 别名

这个名称来自 Wikipedia 上关于这个反模式的文章，它描述了一个被拆分为用户界面和业务逻辑、并通过一个单一的点耦合在一起的系统。Eric Evans 在 *Domain-Driven Design*（2003 年）中把其架构层面的版本描述为智能 UI（Smart UI）：把所有的业务逻辑都放进用户界面之中，他把这作为一个有意的、有局限的选择来介绍，而它排除了一个丰富的领域模型。人们还会说“点击处理程序中的逻辑”、“code-behind 大杂烩”或者“表单驱动的设计”。

## 症状

- **一个处理程序，几百行代码。** `submitButton_Click`、`onSubmit` 或 `handleSave` 依次读取输入字段、解析它们、检查规则、计算总额、写入存储并显示消息。
- **错误只在提交之后才出现。** 用户打了三分钟的字，点击按钮，然后收到“邮政编码无效”，而那个字段他们早就填完了。在他们打字的时候，什么都不会作出反应。
- **字段之间没有引导。** 一个前面字段中的选择无法缩小后面一个字段中的选项，因为知道这种关系的规则住在提交处理程序之中，而它还没有运行。
- **业务规则读取界面。** 决定一个折扣的代码引用的是 `document.querySelector("#qty").value` 或 `Edit1.Text`，而不是一个带类型的值。
- **在多个界面之间重复的逻辑。** 同样的验证被复制到“新建订单”按钮、“编辑订单”按钮和批量导入按钮之中，带着一些没有人有意为之的细微差异。
- **测试要驱动浏览器。** 检查一条折扣规则是否有效的唯一方式，是一个填写表单并点击的端到端测试，因为没有任何可以调用的函数。
- **这个处理程序是模块中被编辑得最多的代码。** 每一个新的字段或规则都落在同一个地方，很像一个碰巧是函数的[上帝对象](../上帝对象/)。

## 成因

- **奖励这种做法的工具。** [快速应用程序开发](https://en.wikipedia.org/wiki/Rapid_application_development)传统中的可视化设计器（Visual Basic、Delphi、WinForms、早期的 ASP.NET Web Forms）让你双击一个按钮，就进入一个空的处理程序。阻力最小的路径就是在那里开始打字，而 Wikipedia 文章自己的例子，就是一个直接写入注册表的 Delphi 点击处理程序。
- **把表单想象成一份纸质文档。** 纸上的一份[表单](https://en.wikipedia.org/wiki/Form_(document))会被完整地填写，然后交上去。把这种心智模型照搬到软件之中，会产生一个只在最后才“做些什么”的界面。
- **进度压力以及对用户体验的轻视。** 一个处理程序看起来很简单。复杂性被隐藏在它的内部，而代价落在了那些在被延迟拒绝之后不得不重新输入数据的用户身上。
- **没有让逻辑安身的地方。** 如果项目没有模型、展示器或[服务层](../服务层/)，处理程序就是唯一可用的家。
- **以服务器为中心的请求处理。** 经典的请求与响应式 Web 应用自然而然地在 POST 时进行验证。转向富客户端的团队保留了同样的形状，并添加了一个在浏览器中完成 POST 工作的 JavaScript 处理程序。

## 后果

- **糟糕的可用性。** 用户在很晚的时候、在远离他们犯错的地方才得知错误，这违反了 Jakob Nielsen 的可用性启发式原则中关于预防错误以及帮助用户识别并从错误中恢复的指导。新手和偶尔使用的用户受害最深，因为专家和系统自己的开发者很少会犯表单所惩罚的那些错误。
- **时间上的耦合。** 用户界面中的一切都必须在点击之前发生，而每一条规则都必须在点击之后发生。如果不重构处理程序，你就无法提前运行一条规则来帮助用户，也无法推迟运行它以进行批处理。
- **低内聚。** 不相关的功能共享这个处理程序，只是因为没有别的地方可以放它们。对税费规则的一次修改可能会破坏导航。
- **无法测试的规则。** 业务规则与 DOM 访问和网络调用纠缠在一起，所以单元测试是不切实际的。即使端到端测试很多，对重要逻辑的覆盖也很单薄。
- **没有复用。** 另一个渠道（一个移动应用、一个公共 API、一次批量导入）需要同样的规则，却得到了一份副本，而它会逐渐偏离。
- **难以修改的界面。** 重新设计布局意味着要编辑计算价格的同一段代码，所以视觉上的修改带着业务上的风险。

## 示例

一个小企业应用让员工创建一份运费报价。表单有一个目的地国家、一个重量、一个申报价值和一个保险复选框。一切都在点击“获取报价并保存”按钮时发生。

```typescript
// quote-form.ts (browser, compiled with lib: ["dom", "es2022"])
const form = document.querySelector<HTMLFormElement>("#quote-form")!;
const saveButton = document.querySelector<HTMLButtonElement>("#save-quote")!;
const message = document.querySelector<HTMLParagraphElement>("#message")!;

saveButton.addEventListener("click", async (event) => {
  event.preventDefault();
  const country = (form.elements.namedItem("country") as HTMLSelectElement).value;
  const weightText = (form.elements.namedItem("weightKg") as HTMLInputElement).value;
  const valueText = (form.elements.namedItem("declaredValue") as HTMLInputElement).value;
  const insured = (form.elements.namedItem("insured") as HTMLInputElement).checked;

  // Validation, discovered only now
  const weight = Number(weightText);
  if (!country) { message.textContent = "Choose a destination."; return; }
  if (!Number.isFinite(weight) || weight <= 0) { message.textContent = "Weight must be positive."; return; }
  if (weight > 30 && country !== "US") { message.textContent = "International parcels are limited to 30 kg."; return; }
  const declared = Number(valueText);
  if (insured && (!Number.isFinite(declared) || declared <= 0)) {
    message.textContent = "Insured parcels need a declared value."; return;
  }

  // Pricing rules, inline
  let cents = country === "US" ? 899 : 2_499;
  cents += Math.ceil(weight) * (country === "US" ? 120 : 450);
  if (insured) cents += Math.max(300, Math.round(declared * 100 * 0.015));

  // Persistence and navigation
  const response = await fetch("/api/quotes", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ country, weight, declared, insured, cents }),
  });
  if (!response.ok) { message.textContent = "Could not save the quote."; return; }
  const { id } = (await response.json()) as { id: string };
  window.location.assign(`/quotes/${id}`);
});
```

看看用户经历了什么。他们选择了加拿大，输入了 35 公斤，勾选了保险，然后直到点击之后才得知重量限制的存在。在报价被保存之前，他们从未看到价格。定价规则住在浏览器之中，任何人都可以在提交之前编辑 `cents` 的值，而后台的导入工具有一份它自己的、略有不同的同样规则的副本。要测试“超过 30 公斤的国际包裹会被拒绝”，你需要一个浏览器。

## 重构后的方案

修复的办法是[分离关注点](https://en.wikipedia.org/wiki/Separation_of_concerns)：给规则一个不了解界面的家，给界面一个把用户事件转换为对那个家的调用的薄层，并尽可能早地在它们能派上用场的时候运行规则。Martin Fowler 把这个一般性的想法称为分离式展示（Separated Presentation）；[模型-视图-展示器](../模型-视图-展示器/)、[展示模型](../展示模型/)和[被动视图](../被动视图/)是实现它的具体方式。

```typescript
// quote-rules.ts: pure, shared by the browser and the server.
export type Country = "US" | "CA" | "MX" | "GB";
export interface QuoteInput { country?: Country; weightKg?: number; declaredValue?: number; insured: boolean }
export type FieldErrors = Partial<Record<"country" | "weightKg" | "declaredValue", string>>;

export function validateQuote(input: QuoteInput): FieldErrors {
  const errors: FieldErrors = {};
  if (!input.country) errors.country = "Choose a destination.";
  if (input.weightKg !== undefined) {
    if (!(input.weightKg > 0)) errors.weightKg = "Weight must be positive.";
    else if (input.country && input.country !== "US" && input.weightKg > 30) {
      errors.weightKg = "International parcels are limited to 30 kg.";
    }
  }
  if (input.insured && !(input.declaredValue !== undefined && input.declaredValue > 0)) {
    errors.declaredValue = "Insured parcels need a declared value.";
  }
  return errors;
}

export function priceQuoteCents(input: Required<QuoteInput>): number {
  const domestic = input.country === "US";
  let cents = domestic ? 899 : 2_499;
  cents += Math.ceil(input.weightKg) * (domestic ? 120 : 450);
  if (input.insured) cents += Math.max(300, Math.round(input.declaredValue * 100 * 0.015));
  return cents;
}

// quote-presenter.ts: owns screen state, knows nothing about the DOM.
export interface QuoteView {
  showErrors(errors: FieldErrors): void;
  showPrice(cents: number | null): void;
  setSaveEnabled(enabled: boolean): void;
  goToQuote(id: string): void;
  showMessage(text: string): void;
}

export class QuotePresenter {
  private input: QuoteInput = { insured: false };

  constructor(
    private readonly view: QuoteView,
    private readonly saveQuote: (input: Required<QuoteInput>) => Promise<{ id: string }>,
  ) {}

  change(patch: Partial<QuoteInput>): void {
    this.input = { ...this.input, ...patch };
    const errors = validateQuote(this.input);
    this.view.showErrors(errors);
    const complete = this.completeInput();
    const ok = complete !== null && Object.keys(errors).length === 0;
    this.view.showPrice(ok ? priceQuoteCents(complete) : null);
    this.view.setSaveEnabled(ok);
  }

  async save(): Promise<void> {
    const complete = this.completeInput();
    if (!complete || Object.keys(validateQuote(complete)).length > 0) return;
    try {
      const { id } = await this.saveQuote(complete);
      this.view.goToQuote(id);
    } catch {
      this.view.showMessage("Could not save the quote. Your entries are kept; try again.");
    }
  }

  private completeInput(): Required<QuoteInput> | null {
    const { country, weightKg, insured } = this.input;
    if (!country || weightKg === undefined) return null;
    return { country, weightKg, insured, declaredValue: this.input.declaredValue ?? 0 };
  }
}

// quote-form.ts: the view only forwards events and renders.
const presenter = new QuotePresenter(domQuoteView(), async (input) => {
  const res = await fetch("/api/quotes", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input), // the server recomputes the price with the same rules
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as { id: string };
});

const field = <T extends HTMLElement>(name: string) => document.querySelector<T>(`[name="${name}"]`)!;
field<HTMLSelectElement>("country").addEventListener("change", (e) =>
  presenter.change({ country: (e.target as HTMLSelectElement).value as Country }));
field<HTMLInputElement>("weightKg").addEventListener("input", (e) =>
  presenter.change({ weightKg: (e.target as HTMLInputElement).valueAsNumber }));
field<HTMLInputElement>("declaredValue").addEventListener("input", (e) =>
  presenter.change({ declaredValue: (e.target as HTMLInputElement).valueAsNumber }));
field<HTMLInputElement>("insured").addEventListener("change", (e) =>
  presenter.change({ insured: (e.target as HTMLInputElement).checked }));
document.querySelector("#save-quote")!.addEventListener("click", () => void presenter.save());

declare function domQuoteView(): QuoteView; // sets textContent, aria-invalid, disabled, location
```

现在，用户在选择了加拿大之后输入 35 的那一刻就能看到重量限制，而实时价格会随着他们的输入而更新。规则是普通的函数，所以一个单元测试只需要一行：`validateQuote({ country: "CA", weightKg: 35, insured: false })`。展示器可以用一个伪造的视图和一个伪造的保存函数进行测试，不需要浏览器。服务器导入 `priceQuoteCents` 并重新计算价格，而不是信任客户端，所以导入工具和 API 共享同一个实现。

对于一个现有界面的一条安全的迁移路径：

1. **首先提取规则。** 使用[提炼函数](../提炼函数/)，把每一项验证和计算从处理程序中拉出来，变成接受带类型的值的纯函数。让处理程序继续调用它们，使行为保持不变。
2. **把规则移到每一个渠道都能触及的地方。** 把它们放进一个共享的模块之中，或者放在服务器上的一个[服务层](../服务层/)之后。服务器必须始终重新进行验证：浏览器中的早期反馈是一种便利，而绝不是一道安全边界。
3. **引入一个展示器或视图模型**，它拥有界面的状态，并在每一次变化时调用规则。
4. **把字段事件连接**到展示器上，然后把按钮处理程序缩减为“调用保存”。
5. **删除其他界面和工具中的重复代码**，一旦它们调用了共享的规则。

不要摆向另一个极端，在每一次按键时都通过一次服务器往返进行验证。在每一次变化时在本地运行便宜的检查，在失去焦点时或者经过防抖之后运行昂贵的或权威性的检查（库存、信用、地址查询），并让最终的提交保持权威地位。

## 何时使用

- **用完即弃的工具和原型。** 一个由两位开发者使用一个月的内部管理页面不需要一个展示器。Evans 对于智能 UI 也提出了同样的观点：对于逻辑很少的简单应用，它能快速地交付。
- **真正一次性的表单。** 一个登录表单或一个单独的搜索框只有一个输入和一个动作。在字段之间没有什么需要引导的。
- **只调用其他东西的薄处理程序。** 一个收集值并调用一个经过良好测试的服务方法的点击处理程序是没有问题的。反模式是处理程序中的逻辑，而不是按钮。
- **服务器必须一次性决定一切的表单。** 有些决定（欺诈检查、座位预订）确实只在提交时才发生。即使在那时，也要把规则留在服务器上，并让处理程序保持单薄。

## 何时不使用

- **冗长的或多步骤的表单。** 结账、保险理赔、新用户引导和税务表单需要早期的反馈和相互依赖的字段。
- **在多个渠道之间共享的规则。** 如果一个移动应用、一个 API 或一个导入作业需要同样的验证或定价，逻辑就必须住在任何一个界面之外。
- **面向公众的或偶尔使用的用户。** 不是每天都使用这个系统的人会犯更多的错误，并且在一次延迟的拒绝之后更快地放弃。
- **经常变化的规则。** 定价和资格规则会随着业务而变化；它们需要单元测试，而一个点击处理程序很难拥有这些测试。
- **任何与安全相关的东西。** 只在一个浏览器处理程序中计算价格、权限或限制，会让用户能够改变结果。

## 相关模式

- [模型-视图-展示器](../模型-视图-展示器/)：最直接的解药；展示器把逻辑从处理程序中拿出来，而视图变得单薄。
- [展示模型](../展示模型/)和[模型-视图-视图模型](../模型-视图-视图模型/)：把界面的状态和行为保存在一个视图所绑定的、可测试的对象之中。
- [被动视图](../被动视图/)：让视图变薄的极端形式，当你希望用户界面中几乎没有未经测试的代码时很有用。
- [模型-视图-控制器](../模型-视图-控制器/)：展示与领域逻辑之间最初的分离。
- [服务层](../服务层/)：给业务操作一个每一个界面和渠道都会调用的唯一的家。
- [关注点分离](../关注点分离/)：魔法按钮所违反的原则。
- [上帝对象](../上帝对象/)：类层面上的亲戚；一个魔法按钮处理程序常常是上帝对象的前门。
- [乐观界面](../乐观界面/)：一种不同的、关于在一个动作之后的响应性的用户界面技术；它并不能修复被困在一个处理程序中的逻辑，但它与一个展示器搭配得很好。

## 参考文献与延伸阅读

- Wikipedia，“Magic pushbutton”。<https://en.wikipedia.org/wiki/Magic_pushbutton>
- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年。描述了智能 UI 方法、它何时是可以接受的，以及为什么它排除了一个模型驱动的设计。<https://www.domainlanguage.com/ddd/>
- Martin Fowler，“GUI Architectures”，2006 年。追溯了表单与控件、MVC 和 MVP，以及为什么部件中的逻辑难以测试。<https://martinfowler.com/eaaDev/uiArchs.html>
- Martin Fowler，“Separated Presentation”。<https://martinfowler.com/eaaDev/SeparatedPresentation.html>
- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年。涵盖了服务层以及展示与领域逻辑的分离。<https://martinfowler.com/books/eaa.html>
- Michael Feathers，“The Humble Dialog Box”，Object Mentor，2002 年。一篇关于把逻辑移出对话框以便对它进行测试的早期文章。
- Jakob Nielsen，“10 Usability Heuristics for User Interface Design”，Nielsen Norman Group。<https://www.nngroup.com/articles/ten-usability-heuristics/>
- Alan Cooper、Robert Reimann、David Cronin 和 Christopher Noessel，*About Face: The Essentials of Interaction Design*，第 4 版，Wiley，2014 年。关于表单、反馈以及避免模态错误消息的指导。
- Wikipedia，“Anti-pattern”。<https://en.wikipedia.org/wiki/Anti-pattern>
