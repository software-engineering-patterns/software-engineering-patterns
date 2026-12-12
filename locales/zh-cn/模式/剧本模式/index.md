---
title: 剧本模式
slug: 剧本模式
category: testing
kind: pattern
summary: 把自动化验收测试建模为使用能力来执行任务并提出问题的角色，使测试描述的是用户目标，并能扩展到页面对象之外。
aliases:
  - Screenplay
  - 旅程模式
  - Journey Pattern
tags:
  - acceptance-testing
  - test-automation
  - bdd
  - ui-testing
related:
  - 页面对象
  - 行为驱动开发
  - 假定-当-那么
  - 命令模式
  - 单一职责原则
  - 开闭原则
  - 组合优于继承
  - 自定义断言
---
# 剧本模式

## 概要

剧本模式围绕使用系统的人来组织自动化[验收测试](https://en.wikipedia.org/wiki/Acceptance_testing)。一个**角色**（actor）拥有**能力**（ability，浏览 Web、调用一个 API），执行由更小的**交互**（interaction）组成的**任务**（task），并就系统的状态提出**问题**（question）。这些中的每一个都是一个小的、单一用途的对象，所以测试读起来就像是对用户试图达成什么的描述，而新的行为是通过编写新的小类而不是扩大现有的类来添加的。

## 别名

Screenplay。早期的版本被称为旅程模式（Journey Pattern），正如 2016 年的文章“Page Objects Refactored: SOLID Steps to the Screenplay/Journey Pattern”中那样。其底层的模型最初是以“角色、目标、任务、动作”（Roles, Goals, Tasks, Actions）的形式提出的。

## 意图

通过对谁在做什么以及为什么做进行建模，让大型验收测试套件保持可读和可维护，把用户目标（任务）与跟一个特定界面进行交互的机制（交互和能力）分离开来。

## 问题

一家零售公司为它的店面和后台有 400 个浏览器测试，用[页面对象](../页面对象/)模式组织起来。三年来，发生了几件事情。

`CheckoutPage` 已经增长到了 90 个方法。有些是单个动作（`clickPlaceOrder`），有些是整个工作流程（`checkoutAsGuestWithExpressShippingAndGiftWrap`），还有一些是为某一个测试所做的变通。每一个团队都往里添加东西，合并冲突是家常便饭，而没有人确定哪些方法仍在使用。这个类没有单一的变化原因：它会在标记变化时、在一个工作流程变化时以及在有人需要一种新的组合时发生变化。

涉及两个人的测试很别扭。“一位店长创建一张优惠券，然后一位客户使用它”要求测试同时摆弄两个浏览器上下文和一个管理 API 客户端，而页面对象并不知道是谁在行动。通过后台 UI 设置优惠券需要 20 秒；调用管理 API 只需要 50 毫秒，但页面对象只知道如何驱动页面，于是 API 调用最终成为了散落在各个测试文件中的临时辅助函数。

测试本身读起来是一系列页面操作。评审者可以看到有人点击了“应用”，却看不出这个场景表达的是什么目标，或者涉及的是哪一位用户。页面对象层次结构描述的是用户界面的结构；而测试需要描述的是使用它的人的行为。

## 背景与制约因素

- **测试套件会增长。** 跨越许多团队的数百个场景需要一种无需中心化的上帝类就能扩展的组织方式。
- **用户有目标，界面有控件。** 目标（“用一张优惠券买一个马克杯”）是稳定的；在屏幕上达成它们的方式则会变化。
- **场景涉及好几个人和渠道。** 客户、店长和客服人员在一个场景中通过 Web、移动应用和 API 进行交互。
- **设置应当使用最快的渠道。** 同一个任务在被测试时可能通过 UI 执行，而在只是设置时则通过一个 API 执行。
- **可读性对非开发者很重要。** [行为驱动开发](../行为驱动开发/)（BDD）依赖于业务人员能够看懂的测试。
- **更多的抽象代价更高。** 剧本模式引入了更多、更小的类，而一个团队必须学习它的词汇。

## 解决方案

把测试建模为一个剧本，参与者如下：

- **角色**：在场景中扮演一个角色的一个人或外部系统，例如“店长 Morgan”或“客户 Pat”。角色是测试唯一直接打交道的东西。
- **能力**：让一个角色可以与系统进行交互的东西，它包裹着一个客户端库：`BrowseTheWeb` 持有一个浏览器页面，`CallAnApi` 持有一个 HTTP 客户端和凭据。能力给了角色各种本领，而角色无需知道实现细节。
- **交互**：通过一项能力进行的一个低层次动作，例如导航到一个 URL、点击一个按钮、输入文本或者发送一个 POST 请求。
- **任务**：由交互和其他任务组成的一项业务层面的活动，例如“把两个马克杯加入购物车”或“使用优惠码 SPRING10”。任务以目标命名，并且对由谁来执行它们一无所知。
- **问题**：检索一个角色所看到的系统状态的信息，例如购物车总额或一个订单的状态。测试对答案进行断言。

角色用 `attemptsTo(...)` 执行活动，并通过回答问题来检索信息。任务和交互是小的[命令模式](../命令模式/)对象：每一个只做一件事，有一个可读的描述，并且可以被组合成更大的任务。因为每一个类只有一项工作，所以这个设计遵循了[单一职责原则](../单一职责原则/)，而因为新的行为是以新的任务或问题类的形式到来的，所以它遵循了[开闭原则](../开闭原则/)。角色通过能力和组合获得行为，这是[组合优于继承](../组合优于继承/)的一种应用。

它与[页面对象](../页面对象/)模式的区别：页面对象按照用户界面的结构来组织测试代码，而剧本模式按照角色及其目标来组织它。两者并不互斥。许多剧本模式的代码库保留了持有定位器的、小的、类似页面对象的模块（或“目标”），而交互会使用它们。改变的是工作流程所在的位置：在任务中，而不是在页面上。

## 结构

```mermaid
classDiagram
    class Actor {
        +name
        +whoCan(abilities)
        +attemptsTo(activities)
        +answer(question)
    }
    class Ability
    class BrowseTheWeb
    class CallAnApi
    class Performable {
        <<interface>>
        +performAs(actor)
    }
    class Task
    class Interaction
    class Question {
        <<interface>>
        +answeredBy(actor)
    }
    Ability <|-- BrowseTheWeb
    Ability <|-- CallAnApi
    Performable <|.. Task
    Performable <|.. Interaction
    Actor o-- Ability : has
    Actor ..> Performable : attemptsTo
    Actor ..> Question : answers
    Task o-- Performable : composed of
    Interaction ..> Ability : uses
    Question ..> Ability : uses
```

一个测试创建角色并给它们能力。然后它要求每一个角色尝试执行任务。任务展开为交互，而只有交互和问题会深入到能力之中去接触浏览器或 API。最后，测试向角色提出问题，并对答案进行断言。每一个箭头都是一个狭窄的依赖，这就是为什么各个部分能保持小巧。

## 示例

这是一个有意保持很小的 TypeScript 剧本模式核心，刚好足以展示各个活动部件。在实践中，你很可能会使用一个诸如 Serenity/JS 之类的库，它提供了同样的概念，外加报告、许多内置的交互以及各种集成。

```typescript
// screenplay/core.ts
export interface Performable {
  performAs(actor: Actor): Promise<void>;
  toString(): string;
}

export interface Question<T> {
  answeredBy(actor: Actor): Promise<T>;
  toString(): string;
}

type AbilityClass<A> = abstract new (...args: never[]) => A;

export class Actor {
  private readonly abilities = new Map<Function, object>();

  constructor(readonly name: string, private readonly log: (line: string) => void = () => {}) {}

  whoCan(...abilities: object[]): this {
    for (const ability of abilities) this.abilities.set(ability.constructor, ability);
    return this;
  }

  abilityTo<A>(type: AbilityClass<A>): A {
    const ability = this.abilities.get(type);
    if (!ability) throw new Error(`${this.name} lacks the ability ${type.name}`);
    return ability as A;
  }

  async attemptsTo(...activities: Performable[]): Promise<void> {
    for (const activity of activities) {
      this.log(`${this.name} ${activity}`);
      await activity.performAs(this);
    }
  }

  answer<T>(question: Question<T>): Promise<T> {
    return question.answeredBy(this);
  }
}

export const task = (description: string, ...steps: Performable[]): Performable => ({
  performAs: (actor) => actor.attemptsTo(...steps),
  toString: () => description,
});
```

能力包裹着客户端库。交互是唯一使用它们的可执行项。

```typescript
// screenplay/abilities.ts
import type { Locator, Page } from "@playwright/test";
import type { Actor, Performable } from "./core";

export class BrowseTheWeb {
  private constructor(readonly page: Page) {}
  static using(page: Page) { return new BrowseTheWeb(page); }
}

export class CallAnApi {
  private constructor(private readonly baseUrl: string, private readonly token: string) {}
  static at(baseUrl: string, token: string) { return new CallAnApi(baseUrl, token); }

  async send<T>(method: "GET" | "POST", path: string, body?: unknown): Promise<T> {
    const response = await fetch(new URL(path, this.baseUrl), {
      method,
      headers: { authorization: `Bearer ${this.token}`, "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (!response.ok) throw new Error(`${method} ${path} failed with ${response.status}`);
    return (await response.json()) as T;
  }
}

// A target names a UI element and knows how to find it on a page.
export interface Target { description: string; locate(page: Page): Locator }
export const target = (description: string, locate: (page: Page) => Locator): Target => ({ description, locate });

export const Navigate = {
  to: (path: string): Performable => ({
    performAs: async (actor: Actor) => { await actor.abilityTo(BrowseTheWeb).page.goto(path); },
    toString: () => `navigates to ${path}`,
  }),
};

export const Click = {
  on: (t: Target): Performable => ({
    performAs: async (actor) => { await t.locate(actor.abilityTo(BrowseTheWeb).page).click(); },
    toString: () => `clicks on ${t.description}`,
  }),
};

export const Enter = {
  theValue: (value: string) => ({
    into: (t: Target): Performable => ({
      performAs: async (actor) => { await t.locate(actor.abilityTo(BrowseTheWeb).page).fill(value); },
      toString: () => `enters "${value}" into ${t.description}`,
    }),
  }),
};
```

任务和问题说的是商店的语言。注意 `CreateCoupon` 使用的是 API，因为在这个测试套件中，创建优惠券是设置，而不是被测试的行为。

```typescript
// store/tasks.ts
import { BrowseTheWeb, CallAnApi, Click, Enter, Navigate, target } from "../screenplay/abilities";
import { task, type Performable, type Question } from "../screenplay/core";

const Product = {
  quantity: target("the quantity field", (p) => p.getByLabel("Quantity")),
  addToCart: target("the Add to cart button", (p) => p.getByRole("button", { name: "Add to cart" })),
};
const Cart = {
  couponField: target("the coupon field", (p) => p.getByLabel("Coupon code")),
  applyCoupon: target("the Apply coupon button", (p) => p.getByRole("button", { name: "Apply coupon" })),
  total: target("the cart total", (p) => p.getByTestId("cart-total")),
};

export const AddToCart = {
  item: (sku: string, quantity = 1): Performable =>
    task(`adds ${quantity} x ${sku} to the cart`,
      Navigate.to(`/products/${sku}`),
      Enter.theValue(String(quantity)).into(Product.quantity),
      Click.on(Product.addToCart)),
};

export const ApplyCoupon = {
  withCode: (code: string): Performable =>
    task(`applies coupon ${code}`,
      Navigate.to("/cart"),
      Enter.theValue(code).into(Cart.couponField),
      Click.on(Cart.applyCoupon)),
};

export const CreateCoupon = {
  called: (code: string, percentOff: number): Performable => ({
    performAs: async (actor) => {
      await actor.abilityTo(CallAnApi).send("POST", "/api/admin/coupons", { code, percentOff });
    },
    toString: () => `creates coupon ${code} for ${percentOff}% off`,
  }),
};

export const TheCartTotal: Question<string> = {
  answeredBy: async (actor) =>
    (await Cart.total.locate(actor.abilityTo(BrowseTheWeb).page).innerText()).trim(),
  toString: () => "the cart total",
};
```

测试安排了两个角色，给每一个角色它的角色所需要的能力，读起来就像一位产品负责人会描述的场景。Playwright 的 `expect.poll` 会重试问题，直到页面稳定下来。

```typescript
// e2e/coupons.spec.ts
import { expect, test } from "@playwright/test";
import { Actor } from "../screenplay/core";
import { BrowseTheWeb, CallAnApi } from "../screenplay/abilities";
import { AddToCart, ApplyCoupon, CreateCoupon, TheCartTotal } from "../store/tasks";
import { ADMIN_TOKEN, BASE_URL } from "./config";

test("a coupon created by a manager discounts a customer's cart", async ({ page }) => {
  const morgan = new Actor("Morgan the store manager", console.log)
    .whoCan(CallAnApi.at(BASE_URL, ADMIN_TOKEN));
  const pat = new Actor("Pat the customer", console.log)
    .whoCan(BrowseTheWeb.using(page));

  await morgan.attemptsTo(CreateCoupon.called("SPRING10", 10));

  await pat.attemptsTo(
    AddToCart.item("MUG-01", 2),
    ApplyCoupon.withCode("SPRING10"),
  );

  await expect.poll(() => pat.answer(TheCartTotal)).toBe("$27.00");
});
```

日志读起来就是一段叙述：“店长 Morgan 创建了一张 9 折优惠券 SPRING10”、“客户 Pat 把 2 个 MUG-01 加入购物车”、“客户 Pat 使用了优惠码 SPRING10”。Serenity 风格的框架正是把这些信息变成活文档报告。

如果优惠码字段移动了，只需改变一个目标。如果业务方想通过后台 UI 测试优惠券的创建，你就编写第二个使用 `BrowseTheWeb` 的 `CreateCoupon` 实现，并给 `morgan` 那项能力。没有任何现有的类会增长。

## 何时使用

- 由好几个团队维护的大型验收测试套件，在那里页面对象已经变得臃肿且难以归属。
- 在同一个测试中有好几个角色（客户和客服人员、买家和卖家）或好几个渠道（Web、移动端、API）的场景。
- BDD 实践，在那里以[假定-当-那么](../假定-当-那么/)形式编写的场景应当干净地映射到以用户目标命名的代码上。
- 需要通过 API 进行快速设置、通过 UI 进行逼真验证，并按场景进行选择的测试套件。
- 活文档：你想要逐步描述用户做了什么的测试报告。

## 何时不使用

- 只有几十个 UI 测试和单一用户角色的小型测试套件；分解良好的页面对象更简单。
- 单元测试和组件测试。剧本模式增加的结构只在端到端测试和验收测试中才有回报。
- 刚接触测试自动化、还没有感受过页面对象膨胀之痛的团队；在学习基础知识的同时再学习一套新的词汇是很大的负担。
- 一次性的或探索性的自动化脚本，在那里长期维护不是一个需要关心的问题。
- 当团队无法保持小的、单一用途的任务的纪律时；带有上帝任务的剧本模式就是多了几个步骤的页面对象。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 测试读起来就是用户目标，带有一份自然的叙述性日志 | 比页面对象有更多的类和概念 |
| 小的、单一用途的类，很少发生冲突 | 学习曲线更陡峭；必须教授这套词汇 |
| 多个角色和渠道是一等公民 | 在许多小文件之间导航可能会让人觉得绕 |
| 新的行为意味着新的类，而不是更大的类 | 对于小型测试套件很容易过度设计 |
| 任务可以切换渠道（UI 或 API）而无需改变测试 | 各个框架在 API 细节上有所不同，所以知识无法完美地迁移 |

核心矛盾在于结构与繁文缛节之间。剧本模式通过把测试代码拆分成许多微小的、可组合的部分来换取可扩展性，而这只有在测试套件大到页面对象开始造成伤害时才有回报。当你能指出具体的痛点（臃肿的页面对象、多角色的场景、重复的工作流程）时再采用它，并逐步引入：以剧本风格编写新的场景，把现有的页面对象包裹为目标或交互，而不是来一次大爆炸式的重写。

## 实现要点

- **以目标来命名任务。** “使用优惠码 SPRING10”，而不是“填写优惠码字段并点击按钮”。交互描述机制；任务描述意图。
- **让任务不包含断言。** 问题返回答案；测试决定期望什么。有些框架提供了一个 `Ensure` 交互，用于在流程之内进行断言，只要任务本身保持没有断言，这就没有问题。
- **只给角色它们所需要的能力。** 一个没有 `CallAnApi` 的客户角色无法意外地绕过场景本应测试的 UI。
- **让描述保持准确。** 每一个活动的 `toString` 会成为报告；错误的描述比没有描述更糟糕。
- **在交互和问题中处理等待。** 重试问题（就像 `expect.poll` 那样），或者把等待构建到交互之中，使任务在精神上保持同步。
- **把页面知识复用为目标。** 定位器可以位于小的、类似页面对象的模块中。那是一个缩减到它有用核心的[页面对象](../页面对象/)。
- **把问题与自定义匹配器一起使用。** 在一个问题的答案之上使用一个[自定义断言](../自定义断言/)，让验证与任务一样可读。
- **优先使用一个成熟的框架。** Serenity BDD（Java）和 Serenity/JS（TypeScript）增加了报告、并行以及许多现成的交互；一个手工打造的核心用于学习或非常小的需求是没有问题的。

## 已知应用

- Serenity BDD 在 2015 年为 Java 添加了原生的剧本模式支持，这让这个模式广为人知。
- Serenity/JS 为 JavaScript 和 TypeScript 实现了这个模式，并集成了 Playwright、WebdriverIO、Cucumber 以及其他运行器。
- 由 Andrew Knight 发起的 Boa Constrictor 是剧本模式的一个 .NET 实现。
- 由 Perry Goy 发起的 ScreenPy 是这个模式的一个 Python 实现。

## 相关模式

- [页面对象](../页面对象/)：按 UI 结构组织；剧本模式按角色和目标组织，并常常把页面对象复用为目标。
- [行为驱动开发](../行为驱动开发/)：剧本模式测试最常实现其场景的那个实践。
- [假定-当-那么](../假定-当-那么/)：映射到设置任务、被测试的动作以及问题的场景格式。
- [命令模式](../命令模式/)：任务和交互是带有一个可读描述的命令。
- [单一职责原则](../单一职责原则/)：促使把页面对象拆分为任务、交互和问题的原则。
- [开闭原则](../开闭原则/)：新的行为以新的类的形式到来，而不是对现有类的编辑。
- [组合优于继承](../组合优于继承/)：角色通过能力而不是基类来获得本领。
- [自定义断言](../自定义断言/)：对问题的答案进行的可读的检查。

## 参考文献与延伸阅读

- Andy Palmer、Antony Marcano、Jan Molak 和 John Ferguson Smart，“Beyond Page Objects: Next Generation Test Automation with Serenity and the Screenplay Pattern”，InfoQ，2016 年。<https://www.infoq.com/articles/Beyond-Page-Objects-Test-Automation-Serenity-Screenplay/>
- Antony Marcano、Andy Palmer、John Ferguson Smart 和 Jan Molak，“Page Objects Refactored: SOLID Steps to the Screenplay/Journey Pattern”，DZone，2016 年。
- Serenity/JS 手册，“Screenplay Pattern”，包括这个模式的历史。<https://serenity-js.org/handbook/design/screenplay-pattern/>
- Serenity BDD 文档，“Screenplay Fundamentals”。<https://serenity-bdd.github.io/docs/screenplay/screenplay_fundamentals>
- John Ferguson Smart，*BDD in Action: Behavior-Driven Development for the Whole Software Lifecycle*，第 2 版，Manning，2023 年。<https://www.manning.com/books/bdd-in-action-second-edition>
- Martin Fowler，“PageObject”，martinfowler.com，2013 年。<https://martinfowler.com/bliki/PageObject.html>
- Wikipedia，“Behavior-driven development”。<https://en.wikipedia.org/wiki/Behavior-driven_development>
