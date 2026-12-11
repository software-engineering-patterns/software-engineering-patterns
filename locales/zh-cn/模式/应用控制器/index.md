---
title: 应用控制器
slug: 应用控制器
category: enterprise-application
kind: pattern
summary: 把屏幕导航和应用流程集中在一个对象中，它根据请求以及交互的当前状态，决定运行哪一段领域逻辑以及接下来显示哪一个视图。
aliases:
  - 流程控制器
  - Flow Controller
tags:
  - web
  - presentation
  - navigation
  - workflow
  - poeaa
related:
  - 前端控制器
  - 页面控制器
  - 状态模式
  - 有限状态机
  - 命令模式
  - 模型-视图-控制器
  - 服务层
  - 模板视图
---
# 应用控制器

## 概要

应用控制器是一个表现层对象，它拥有一次交互的流程：给定用户刚刚做了什么以及他们处于一个过程的什么位置，它决定运行哪一段领域逻辑以及接下来显示哪一个屏幕。输入控制器（一个[前端控制器](../前端控制器/)或[页面控制器](../页面控制器/)）处理 HTTP 的细节，然后询问应用控制器“现在怎么办？”。导航规则不再分散在各个处理器和模板之中，而是成为一个你可以阅读、测试和修改的模型。

## 别名

流程控制器（Flow Controller）。框架常常把同样的东西称为流程（flow）、向导（wizard）、会话（conversation）或过程定义（process definition）。

## 意图

把决定屏幕和动作顺序的逻辑，与解析请求的代码以及渲染视图的代码分离开来，使复杂的或依赖于状态的导航住在一个地方。

## 问题

考虑一家网上零售商的退货门户。一位客户发起一次退货，挑选商品，并给出一个原因。如果原因是“损坏”，他们必须在继续之前上传照片。然后他们选择退款或换货。换货会通往一个挑选替换尺码或颜色的屏幕；对于一个用礼品卡支付的订单，退款会跳过支付方式屏幕；超过一定金额的订单需要一个带有退货运单选项的确认屏幕。客户可以返回上一步，而一位通过电话使用同一流程的客服人员可以跳过照片步骤。

在第一个版本中，每一个页面处理器都包含它自己的“下一步去哪里？”的逻辑：原因处理器检查“损坏”并重定向到照片，照片处理器重定向到处理方式页面，处理方式处理器检查支付类型，以此类推。模板中包含带有硬编码 URL 的“返回”链接。现在业务增加了一条规则：危险物品（电池、气雾剂）不能被寄回，而是需要一个处置确认。要实现它，你要触及五个处理器和三个模板，而你仍然无法确定流程中的每一条路径都是有效的，因为这个流程作为一个整体并不存在于任何地方。它是重定向的一种涌现属性。

## 背景与制约因素

- **屏幕的顺序取决于状态。** 之前的回答、用户的角色以及所涉及的领域对象，都会改变接下来是什么。
- **流程逻辑既不是 HTTP 逻辑，也不是领域逻辑。** 它不属于请求解析，而领域模型也不应当知道屏幕的存在。
- **流程经常变化。** 产品团队会增加步骤、重新排序，并引入分支；你希望这些变化是局部的。
- **可见性是有帮助的。** 一个你可以打印成一张表或一幅图的流程，就是一个你可以与业务方一起审查、并进行详尽测试的流程。
- **间接性是有代价的。** 对于线性的或琐碎的导航，一个额外的控制器层纯粹是开销。
- **同一个流程可能有好几个前端。** 一个 Web 向导和一个客服控制台可能共享导航规则，而以不同的方式进行渲染。

## 解决方案

引入一个持有两类知识的应用控制器：为响应一个事件要运行哪一个领域命令，以及之后要呈现哪一个视图。输入控制器把一个请求翻译为一个事件（例如“原因已提交”）以及数据，然后委托给应用控制器。它查阅自己的当前状态，运行相应的命令，挑选下一个状态，并返回要渲染的视图。然后输入控制器渲染那个视图。

参与者有：

- **输入控制器**：一个处理请求和响应机制的前端控制器或页面控制器。
- **应用控制器**：持有流程定义和当前的交互状态，并决定下一个命令和视图。
- **领域命令**：针对领域或[服务层](../服务层/)的操作（记录一个原因、附加照片、创建一次换货）。它们遵循[命令模式](../命令模式/)。
- **视图**：用户接下来看到的东西，通过名字来标识，使控制器不依赖于渲染技术。
- **流程状态**：用户在交互中所处的位置，存储在会话、数据库或一个令牌中。

像这样的流程可以很自然地被建模为一个[有限状态机](https://en.wikipedia.org/wiki/Finite-state_machine)：状态是屏幕，事件是用户动作，而守卫在分支之间作出选择。流程定义可以是普通的代码，也可以是在运行时被解释的元数据，而一个大型应用程序通常会有好几个应用控制器，每个用例一个，而不是一个巨大的控制器。

它与它的邻居们有何不同？一个前端控制器回答的是“哪一个处理器接收这个请求？”；一个应用控制器回答的是“鉴于刚刚发生的事情，接下来是什么？”。[状态模式](../状态模式/)让一个对象随着它的状态改变它自己的行为；一个应用控制器可以在内部使用状态模式或一张状态表，但它的工作是表现层的导航。

## 结构

```mermaid
flowchart LR
    U[Browser] --> IC[Input controller]
    IC -->|event + data| AC[Application controller]
    AC -->|lookup state + event| FD[(Flow definition)]
    AC -->|run| CMD[Domain command]
    CMD --> SVC[Service layer]
    AC -->|next view name| IC
    IC -->|render| V[View]
    V --> U
```

输入控制器从不决定导航。它把 HTTP 转换为一个事件并把它交出去。应用控制器为当前的状态和事件查找转移，运行受守卫的命令，记录新的状态，并返回一个视图名和一个模型。流程定义是控制器所解释的数据，所以它可以在没有浏览器的情况下被列出、绘制成图以及进行测试。

## 示例

退货流程被定义为一张状态表。每一个状态命名了它的视图，并且对于每一个事件，都有一个可选的领域动作以及一个有序的受守卫转移列表。控制器是通用的，对退货一无所知。

```typescript
type ReturnState =
  | "selectItems" | "reason" | "photos" | "resolution"
  | "exchangeOptions" | "hazardousDisposal" | "confirm" | "done";

type ReturnEvent = "submit" | "back";

interface ReturnDraft {
  returnId: string;
  orderTotalCents: number;
  items: { sku: string; quantity: number; hazardous: boolean }[];
  reason?: "damaged" | "wrongSize" | "changedMind";
  resolution?: "refund" | "exchange";
  actorRole: "customer" | "agent";
}

interface Transition<S extends string, M> {
  to: S;
  when?: (model: M) => boolean; // first matching transition wins
}

interface EventHandler<S extends string, M> {
  action?: (model: M, input: unknown) => Promise<M>; // domain command
  next: Transition<S, M>[];
}

interface StateDef<S extends string, E extends string, M> {
  view: string;
  on: Partial<Record<E, EventHandler<S, M>>>;
}

type FlowDefinition<S extends string, E extends string, M> = Record<S, StateDef<S, E, M>>;

class ApplicationController<S extends string, E extends string, M> {
  constructor(private readonly flow: FlowDefinition<S, E, M>) {}

  async handle(current: S, event: E, model: M, input: unknown): Promise<{ state: S; view: string; model: M }> {
    const handler = this.flow[current].on[event];
    if (!handler) throw new Error(`Event "${event}" is not allowed in state "${current}"`);

    const updated = handler.action ? await handler.action(model, input) : model;
    const transition = handler.next.find((t) => t.when?.(updated) ?? true);
    if (!transition) throw new Error(`No transition from "${current}" on "${event}"`);

    return { state: transition.to, view: this.flow[transition.to].view, model: updated };
  }
}
```

守卫在动作之后运行，所以它们能看到用户刚刚给出的回答。退货流程本身读起来几乎就像业务描述一样，而每一个动作都委托给一个完成真正工作的服务。

```typescript
declare const returns: {
  recordItems(id: string, input: unknown): Promise<ReturnDraft>;
  recordReason(id: string, input: unknown): Promise<ReturnDraft>;
  attachPhotos(id: string, input: unknown): Promise<ReturnDraft>;
  recordResolution(id: string, input: unknown): Promise<ReturnDraft>;
  chooseReplacement(id: string, input: unknown): Promise<ReturnDraft>;
  acknowledgeDisposal(id: string, input: unknown): Promise<ReturnDraft>;
  submit(id: string): Promise<ReturnDraft>;
};

const hasHazardous = (m: ReturnDraft) => m.items.some((i) => i.hazardous);
const needsPhotos = (m: ReturnDraft) => m.reason === "damaged" && m.actorRole === "customer";
const wantsExchange = (m: ReturnDraft) => m.resolution === "exchange";

const returnsFlow: FlowDefinition<ReturnState, ReturnEvent, ReturnDraft> = {
  selectItems: {
    view: "returns/select-items",
    on: { submit: { action: (m, i) => returns.recordItems(m.returnId, i), next: [{ to: "reason" }] } },
  },
  reason: {
    view: "returns/reason",
    on: {
      submit: {
        action: (m, i) => returns.recordReason(m.returnId, i),
        next: [{ to: "photos", when: needsPhotos }, { to: "resolution" }],
      },
      back: { next: [{ to: "selectItems" }] },
    },
  },
  photos: {
    view: "returns/photos",
    on: {
      submit: { action: (m, i) => returns.attachPhotos(m.returnId, i), next: [{ to: "resolution" }] },
      back: { next: [{ to: "reason" }] },
    },
  },
  resolution: {
    view: "returns/resolution",
    on: {
      submit: {
        action: (m, i) => returns.recordResolution(m.returnId, i),
        next: [
          { to: "hazardousDisposal", when: hasHazardous },
          { to: "exchangeOptions", when: wantsExchange },
          { to: "confirm" },
        ],
      },
      back: { next: [{ to: "photos", when: needsPhotos }, { to: "reason" }] },
    },
  },
  hazardousDisposal: {
    view: "returns/hazardous-disposal",
    on: {
      submit: {
        action: (m, i) => returns.acknowledgeDisposal(m.returnId, i),
        next: [{ to: "exchangeOptions", when: wantsExchange }, { to: "confirm" }],
      },
      back: { next: [{ to: "resolution" }] },
    },
  },
  exchangeOptions: {
    view: "returns/exchange-options",
    on: {
      submit: { action: (m, i) => returns.chooseReplacement(m.returnId, i), next: [{ to: "confirm" }] },
      back: { next: [{ to: "resolution" }] },
    },
  },
  confirm: {
    view: "returns/confirm",
    on: {
      submit: { action: (m) => returns.submit(m.returnId), next: [{ to: "done" }] },
      back: { next: [{ to: "resolution" }] },
    },
  },
  done: { view: "returns/done", on: {} },
};

export const returnsController = new ApplicationController(returnsFlow);
```

输入控制器（在这里是一个注册到前端控制器的命令）只把 HTTP 翻译为一个事件，并渲染结果。流程状态住在以退货 ID 为键的服务器端存储中。

```typescript
declare const flowSessions: {
  load(returnId: string): Promise<{ state: ReturnState; model: ReturnDraft }>;
  save(returnId: string, state: ReturnState, model: ReturnDraft): Promise<void>;
};
declare function render(view: string, model: ReturnDraft): string;

async function postReturnStep(returnId: string, form: Record<string, unknown>): Promise<string> {
  const session = await flowSessions.load(returnId);
  const event: ReturnEvent = form.action === "back" ? "back" : "submit";
  const next = await returnsController.handle(session.state, event, session.model, form);
  await flowSessions.save(returnId, next.state, next.model);
  return render(next.view, next.model);
}
```

增加危险物品规则只触及了两个转移列表，并增加了一个状态。处理器和现有的模板都没有改变。更好的是，你可以编写一个测试，遍历 `returnsFlow` 中的每一个状态和事件，并断言沿着守卫的每一种组合，`done` 都可以从 `selectItems` 到达，并且没有任何状态是死胡同。还要注意，从处理方式屏幕“返回”也是一个受守卫的转移：一位跳过了照片步骤的客服人员不会被送回那一步。

## 何时使用

- 下一个屏幕取决于领域状态、之前的回答或用户角色，而这些规则在不断变化。
- 同一个多步骤过程可以从好几个入口点或用户界面（客户网页、客服控制台、移动端）到达。
- 你需要支持“返回”、“稍后继续”或者深层链接到一个过程的中间，而不破坏不变式。
- 你希望导航规则可以由非开发者以一张表或一幅生成的图的形式进行审查。
- 页面处理器已经长出了重定向逻辑，重复着在其他处理器中也能找到的条件。

## 何时不使用

- 导航很简单并且大多是静态的，例如一个链接到详情页面的列表页面。超链接本身就已经是一种非常好的流程机制。
- 由客户端拥有导航的单页应用程序；把流程逻辑放在客户端路由器或一个客户端状态机中，而不是一个服务器端控制器中。
- 这个“流程”实际上是一个涉及好几个系统、耗时数天的长时间运行的业务过程。那是一个工作流或 [Saga 模式](../saga-模式/) 的关注点，而不是表现层的导航。
- 作为领域逻辑的替代品。如果守卫开始编码定价或资格规则，就把这些规则移入领域，并让守卫去询问领域。
- 当单靠一个[前端控制器](../前端控制器/)就足够了的时候，因为每一个请求都映射到一个动作和一个视图，没有分支。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 导航逻辑在一个地方，并且可以作为一个整体进行审查 | 在请求与领域之间又多了一层 |
| 流程可以在没有 HTTP 或渲染的情况下进行测试 | 元数据中的流程定义可能会与代码发生偏离，并失去类型安全 |
| 输入控制器和视图保持简单并且可复用 | 由服务器持有的流程状态让扩展、返回按钮和多个标签页变得复杂 |
| 好几个前端可以共享同样的流程规则 | 通用的流程引擎会诱使团队在配置中构建一门编程语言 |
| 干净地支持返回、继续以及特定于角色的捷径 | 对于线性的或由超链接驱动的导航来说是大材小用 |

核心矛盾在于显式的、集中的流程与 Web 天然的、分散的导航之间。超文本已经让每一个页面可以链接到下一个页面，而这常常就足够了。当链接不再是静态的时候，也就是当它们取决于状态、并且弄错它们会带来代价的时候，一个应用控制器就会带来回报。把定义保持在有类型的代码中，让守卫保持为向领域提出的简单问题，并抵制把控制器变成一个通用工作流引擎的诱惑。

## 实现要点

- **选择流程状态住在哪里。** 服务器会话存储很简单，但在多个标签页的情况下会失效；把状态放在 URL 或一个签名的表单字段中，可以让流程在重启之后幸存下来，并容忍返回按钮。
- **在每一个请求上校验当前状态。** 一位用户可以重放一个旧的表单。拒绝那些从已存储状态出发无效的事件，而不是信任隐藏字段。
- **偏爱有类型的代码，而不是 XML 或 YAML。** 有类型的流程定义能在编译时捕获缺失的视图和拼错的状态。
- **生成一幅图。** 遍历定义以产出一幅 Mermaid 或 Graphviz 图，可以让文档保持诚实。
- **进行详尽的测试。** 流程是小型的图；一个测试可以枚举每一个状态和事件，并断言可达性和终止性。
- **把动作附加到事件上，而不是状态上。** 一个状态可以从好几个屏幕进入；在提交数据的那个事件上运行动作，可以让每一个动作与产生其输入的表单绑定在一起。

## 已知应用

- Spring Web Flow 把多步骤的 Web 会话定义为由状态和转移组成的流程，与 Spring MVC 控制器相分离。
- Struts 1 使用一个带有具名转发的 `ActionMapping` 配置来决定每一个动作之后是哪一个视图，这是应用控制器的一种轻量形式。
- JavaServer Faces 的导航规则及其 Faces Flows 特性把动作的结果映射到下一个视图。
- XState 以及类似的状态图库常常被用作向导和结账流程的客户端应用控制器。

## 相关模式

- [前端控制器](../前端控制器/)：常常把导航决策委托给一个应用控制器的单一入口点。
- [页面控制器](../页面控制器/)：另一种同样可以委托给一个应用控制器的输入控制器。
- [状态模式](../状态模式/)：在控制器内部实现依赖于状态的行为的一种方式。
- [有限状态机](../有限状态机/)：大多数流程定义所遵循的模型。
- [命令模式](../命令模式/)：控制器所触发的领域动作的形态。
- [模型-视图-控制器](../模型-视图-控制器/)：应用控制器把“控制器”这一角色细化为输入处理和流程。
- [服务层](../服务层/)：命令应当把它们真正的工作发送到的地方。
- [模板视图](../模板视图/)：渲染控制器所选择的视图的一种常见方式。

## 参考文献与延伸阅读

- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年，第 14 章，“Web Presentation Patterns”。<https://martinfowler.com/books/eaa.html>
- Martin Fowler，“Application Controller”，PoEAA 目录。<https://martinfowler.com/eaaCatalog/applicationController.html>
- Deepak Alur、John Crupi 和 Dan Malks，*Core J2EE Patterns: Best Practices and Design Strategies*，第 2 版，Prentice Hall，2003 年，其中包括一个面向 J2EE 的应用控制器模式。
- Martin Fowler，“GUI Architectures”，martinfowler.com，2006 年。<https://martinfowler.com/eaaDev/uiArchs.html>
- Spring Web Flow 项目页面。<https://spring.io/projects/spring-webflow>
- Stately，XState 文档。<https://stately.ai/docs>
- David Harel，“Statecharts: A Visual Formalism for Complex Systems”，*Science of Computer Programming*，8(3)，1987 年。
- Wikipedia，“Finite-state machine”。<https://en.wikipedia.org/wiki/Finite-state_machine>
