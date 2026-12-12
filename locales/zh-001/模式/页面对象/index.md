---
title: 页面对象
slug: 页面对象
category: testing
kind: pattern
summary: 把一个页面或重要的 UI 组件包裹在一个带有特定于应用程序的 API 的对象中，使测试描述的是用户做了什么、看到了什么，而不是如何查找元素。
aliases:
  - 页面对象模型
  - POM
  - 窗口驱动器
  - Page Object Model
  - Window Driver
tags:
  - ui-testing
  - end-to-end-testing
  - test-automation
  - encapsulation
related:
  - 剧本模式
  - 外观模式
  - 脆弱测试
  - 不稳定测试
  - 测试金字塔
  - 自定义断言
  - 测试数据生成器
  - 组合模式
---
# 页面对象

## 概要

页面对象是一个类，它代表被测用户界面中的一个页面，或一个页面中的一个重要部分。它暴露一个用户在那里能做什么和看到什么（`applyCoupon("SPRING10")`、`total`、`proceedToCheckout()`），并隐藏做到这些所需的选择器、等待和控件机制。测试与页面对象交谈，而不是与[文档对象模型](https://en.wikipedia.org/wiki/Document_Object_Model)交谈，所以一次标记变更只需在一个类中修复，而不是在每一个接触这个页面的测试中修复。

## 别名

页面对象模型（Page Object Model，POM）。Martin Fowler 指出，这个思想比它面向 Web 的名称更古老；他之前曾为桌面应用程序把它描述为一个窗口驱动器（Window Driver）。在 Web 测试世界中，这个名称通过 Selenium 项目传播开来，该项目的文档多年来一直推荐这个模式。

## 意图

在用户界面之上给 UI 测试一个稳定的、揭示意图的 API，使测试表达的是用户行为，并能在界面结构的变化中存活下来。

## 问题

一个团队为一个网上商店的结账维护着端到端测试。最初的测试是直接针对浏览器自动化 API 录制或编写的：

```typescript
await page.click("#cart > div.summary > form > input.coupon");
await page.fill("#cart > div.summary > form > input.coupon", "SPRING10");
await page.click("#cart > div.summary > form > button:nth-child(3)");
await expect(page.locator("div.summary span.total-amount")).toHaveText("$45.00");
```

有六十个测试看起来像这样。然后设计部门发布了一个新的购物车布局：摘要移到了一个侧边栏组件中，而优惠码字段有了一个新的包装元素。四十个测试失败了，没有一个是因为一个真正的缺陷。修复它们意味着要在四十个文件中搜寻同样的选择器，而每一个修复它们的人选择的替换都略有不同。

可读性也受到了影响。一位审查一个失败测试的产品经理看不出它试图做什么。几个月之后，它的作者也看不出来了。针对优惠码请求的等待和重试被不一致地复制粘贴，所以有些测试在缓慢的 CI 机器上不稳定，而另一些则不会。每一个测试都重新编码了本应只存在于一个地方的关于页面的知识。

这就是 UI 形式的[脆弱测试](../脆弱测试/)问题：即使行为没有改变，测试也会在界面变化时破裂。

## 背景与制约因素

- **UI 结构比行为变化得更频繁。** 布局、CSS 类和组件库会因为设计的原因而变化；“应用一个优惠码”则多年保持不变。
- **UI 测试代价高昂。** 它们缓慢并且难以调试，所以每一个都必须物有所值，并且维护起来要很廉价。[测试金字塔](../测试金字塔/)正是因此让它们保持为少数。
- **异步无处不在。** 元素出现得很晚，按钮在请求运行时被禁用，而草率的等待会让测试成为一个[不稳定测试](../不稳定测试/)工厂。
- **测试读起来应当像用户的意图。** 一个了解产品的人应当能够在不了解 CSS 的情况下理解一个测试。
- **封装可能会走得太远。** 一个断言结果或隐藏重要步骤的页面对象会让测试变得不透明。
- **在现代应用中，页面不是正确的单元。** 单页应用程序是组件的组合；每个 URL 一个类常常会变成一个[上帝对象](../上帝对象/)。

## 解决方案

为每一个页面，或者一个页面上的每一个重要组件，编写一个类，它：

1. **接收自动化驱动程序**（一个 Playwright `Page`、一个 WebDriver 实例），当它代表一个组件时，还接收一个根元素。
2. **拥有定位器。** 那部分 UI 的每一个选择器都位于这里，最好基于面向用户的属性，例如角色和标签，或者基于专门的测试 ID。
3. **暴露用户层面的操作**，例如 `applyCoupon(code)`，以用户所做的事情而不是所使用的控件来命名。
4. **用用户的术语暴露可观察的状态**：一个总额、一个明细项列表、一条错误消息。
5. **当一个操作进行导航时返回下一个页面对象**，使测试读起来像一段旅程：`await cart.proceedToCheckout()` 返回一个 `CheckoutPage`。

Fowler 的经验法则是，一个页面对象应当让一个测试可以通过一个隐藏了控件细节的接口，做到一个人类能做到的任何事情，看到一个人类能看到的任何东西。Selenium 文档补充了一条被广泛采用的准则：页面对象本身不应当进行断言；它们提供信息，并把验证留给测试。这让每一个测试的期望在测试中保持可见。

参与者有：

- **测试**：使用页面对象描述一个场景，并进行断言。
- **页面对象**：每个页面或主要组件一个，暴露操作和状态。
- **组件对象**：可复用片段（页头、产品卡片、地址表单）的页面对象，以一种类似[组合模式](../组合模式/)的结构组合成更大的页面对象。
- **驱动程序**：浏览器自动化库，只在页面对象内部使用。

页面对象是 UI 之上的一个[外观模式](../外观模式/)，专门用于测试。它不同于[剧本模式](../剧本模式/)，后者对角色及其任务而不是页面进行建模。剧本模式源于这样一个观察：大型的页面对象违反了单一职责原则；许多团队把类似页面对象的类用作剧本交互之下的最低一层。

## 结构

```mermaid
classDiagram
    class CheckoutTest
    class CartPage {
        +open() CartPage
        +line(sku) CartLine
        +applyCoupon(code)
        +total Locator
        +proceedToCheckout() CheckoutPage
    }
    class CartLine {
        +setQuantity(n)
        +remove()
        +subtotal Locator
    }
    class CheckoutPage {
        +address AddressForm
        +placeOrder() ConfirmationPage
    }
    class AddressForm {
        +fill(address)
    }
    class ConfirmationPage {
        +orderNumber Locator
    }
    class Driver
    CheckoutTest --> CartPage
    CartPage *-- CartLine
    CartPage ..> CheckoutPage : navigates to
    CheckoutPage *-- AddressForm
    CheckoutPage ..> ConfirmationPage : navigates to
    CartPage --> Driver
    CheckoutPage --> Driver
```

测试只知道页面对象。页面对象为重复的片段包含组件对象，并在操作进行导航时返回新的页面对象。只有页面对象和组件对象会接触驱动程序。当购物车的标记发生变化时，`CartPage` 和 `CartLine` 会改变，而测试不会。

## 示例

这个示例使用 Playwright Test，因为这个模式的存在就是为了包裹一个浏览器自动化库。只读状态被暴露为 Playwright `Locator` 对象，使测试可以使用 Playwright 的自动重试断言，这避免了手写的等待。

```typescript
// e2e/pages/cart-page.ts
import type { Locator, Page } from "@playwright/test";
import { CheckoutPage } from "./checkout-page";

export class CartLine {
  constructor(private readonly root: Locator) {}

  get subtotal(): Locator {
    return this.root.getByTestId("line-subtotal");
  }

  async setQuantity(quantity: number): Promise<void> {
    await this.root.getByLabel("Quantity").fill(String(quantity));
    await this.root.getByLabel("Quantity").press("Enter");
  }

  async remove(): Promise<void> {
    await this.root.getByRole("button", { name: "Remove" }).click();
  }
}

export class CartPage {
  constructor(private readonly page: Page) {}

  async open(): Promise<this> {
    await this.page.goto("/cart");
    return this;
  }

  line(sku: string): CartLine {
    return new CartLine(this.page.getByTestId(`cart-line-${sku}`));
  }

  get total(): Locator {
    return this.page.getByTestId("cart-total");
  }

  get couponError(): Locator {
    return this.page.getByRole("alert").filter({ hasText: /coupon/i });
  }

  async applyCoupon(code: string): Promise<void> {
    await this.page.getByLabel("Coupon code").fill(code);
    const applied = this.page.waitForResponse((r) => r.url().includes("/api/cart/coupon"));
    await this.page.getByRole("button", { name: "Apply coupon" }).click();
    await applied; // the page is stable once the cart has been recalculated
  }

  async proceedToCheckout(): Promise<CheckoutPage> {
    await this.page.getByRole("link", { name: "Checkout" }).click();
    await this.page.waitForURL("**/checkout");
    return new CheckoutPage(this.page);
  }
}
```

```typescript
// e2e/pages/checkout-page.ts
import type { Locator, Page } from "@playwright/test";

export interface ShippingAddress {
  fullName: string;
  street: string;
  city: string;
  postalCode: string;
}

class AddressForm {
  constructor(private readonly root: Locator) {}

  async fill(address: ShippingAddress): Promise<void> {
    await this.root.getByLabel("Full name").fill(address.fullName);
    await this.root.getByLabel("Street").fill(address.street);
    await this.root.getByLabel("City").fill(address.city);
    await this.root.getByLabel("Postal code").fill(address.postalCode);
  }
}

export class ConfirmationPage {
  constructor(private readonly page: Page) {}
  get orderNumber(): Locator {
    return this.page.getByTestId("order-number");
  }
}

export class CheckoutPage {
  readonly address: AddressForm;

  constructor(private readonly page: Page) {
    this.address = new AddressForm(page.getByRole("group", { name: "Shipping address" }));
  }

  async placeOrder(): Promise<ConfirmationPage> {
    await this.page.getByRole("button", { name: "Place order" }).click();
    await this.page.waitForURL("**/orders/*/confirmation");
    return new ConfirmationPage(this.page);
  }
}
```

现在测试读起来就像用户旅程，而每一个断言都在测试之中。通过一次 API 调用为购物车填充数据，让浏览器只用于真正被测试的那部分。

```typescript
// e2e/checkout.spec.ts
import { expect, test } from "@playwright/test";
import { CartPage } from "./pages/cart-page";

test.beforeEach(async ({ request }) => {
  // Arrange through the API; only the behavior under test goes through the UI.
  await request.post("/api/test/cart", { data: { items: [{ sku: "MUG-01", quantity: 2 }] } });
});

test("a valid coupon reduces the total", async ({ page }) => {
  const cart = await new CartPage(page).open();

  await cart.applyCoupon("SPRING10");

  await expect(cart.total).toHaveText("$27.00");
});

test("an expired coupon shows an error and keeps the total", async ({ page }) => {
  const cart = await new CartPage(page).open();

  await cart.applyCoupon("WINTER2020");

  await expect(cart.couponError).toContainText("expired");
  await expect(cart.total).toHaveText("$30.00");
});

test("a customer can place an order", async ({ page }) => {
  const cart = await new CartPage(page).open();
  await cart.line("MUG-01").setQuantity(3);
  await expect(cart.line("MUG-01").subtotal).toHaveText("$45.00");

  const checkout = await cart.proceedToCheckout();
  await checkout.address.fill({
    fullName: "Pat Doe", street: "1 Main St", city: "Springfield", postalCode: "12345",
  });
  const confirmation = await checkout.placeOrder();

  await expect(confirmation.orderNumber).toHaveText(/^ORD-\d{6}$/);
});
```

当购物车移到一个侧边栏中时，只有 `CartPage` 会改变。当优惠码端点改变它的 URL 时，只需改变一个 `waitForResponse`。测试保持原样。

## 何时使用

- 你编写的 UI 测试（浏览器、移动端或桌面）在好几个测试中与同样的界面进行交互。
- UI 会因为设计的原因而定期变化，而测试在没有真正缺陷的情况下不断地破裂。
- 测试包含人们在文件之间复制的、重复的选择器和等待。
- 你希望测试代码能被了解产品而不是了解标记的人读懂。
- 你正在构建一组将被好几个团队的测试使用的共享 UI 辅助工具。

## 何时不使用

- 你只有少数几个很少变化的 UI 冒烟测试；直接的、可读的定位器调用就可以了。
- 行为可以在 UI 之下进行测试。把测试沿着[测试金字塔](../测试金字塔/)往下推，而不是在 UI 抽象上投入。
- 你的测试套件已经发展成跨越许多页面的、长的、多角色的工作流程，而页面对象已经膨胀成了上帝类；考虑使用[剧本模式](../剧本模式/)。
- 组件级的测试（例如使用 Testing Library）已经在单个组件之内按角色和标签进行查询；一个覆盖一个组件的页面对象几乎没有增加什么。
- 你会使用页面对象来隐藏断言和设置，以至于测试不再显示它们检查了什么。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| UI 变更只需在一个类中修复 | 又多了一层需要设计、评审和维护的代码 |
| 测试读起来就是用户的意图 | 在复杂的页面上，页面对象会膨胀成上帝类 |
| 等待和同步逻辑被集中起来 | 返回导航结果的方法在条件流程中可能会很别扭 |
| 鼓励在测试和团队之间复用 | 鼓励通过 UI 做一切事情，甚至是设置 |
| 易于逐步采用 | 重度依赖继承的页面层次结构会变得僵化 |

核心矛盾在于一个宽泛的、便利的 API 与一个聚焦的、可维护的 API 之间。团队往往会把某人需要的每一个辅助方法都添加到那个页面的页面对象中，一年之后 `CheckoutPage` 就有了 80 个方法，其中一些执行的是整个工作流程。抵制这种倾向的办法是：对组件而不是页面进行建模，让方法保持在单个用户动作的层次上，并把多步骤的工作流程移到测试中或一个更高的层次中（用剧本的术语来说，就是一个任务）。一个页面对象应当小到你可以一口气读完。

## 实现要点

- **优先使用面向用户的定位器。** 角色、标签和可见文本比 CSS 路径更能在标记变更中存活下来，并且还能对无障碍性做一点检查。在没有稳定的面向用户的抓手的地方使用测试 ID。
- **把断言保留在测试中。** 暴露状态，而不是裁决。一个像 `isCouponApplied()` 这样的方法作为一个查询是可以接受的，但一个会抛出异常的 `verifyCouponApplied()` 会隐藏期望。
- **有意识地返回定位器或值。** 返回一个 `Locator` 让测试可以使用自动等待的断言；返回一个已经读取的字符串则是在一个可能太早的时刻对页面拍了一张快照。
- **对组件进行建模。** Fowler 指出，页面对象通常应当代表一个页面上的重要元素，而不是整个页面。一个 `ProductCard` 或 `AddressForm` 组件对象会在页面之间被复用。
- **组合，而不是继承。** 一个带有少量辅助方法的共享 `BasePage` 是没有问题的；深层的页面继承树则不行。
- **在 UI 之外设置状态。** 通过 API 或数据库填充数据。只把 UI 用于被测试的行为；这会让测试更快，也更不容易不稳定。
- **把等待放在页面对象中。** 如果一个操作触发了一个请求，这个操作就应当等待它完成，使每一个测试都免费获得正确的同步。
- **与数据构建器搭配使用。** 一个[测试数据生成器](../测试数据生成器/)可以构建用于填充数据的 API 载荷，而一个[自定义断言](../自定义断言/)可以包裹重复的 UI 检查。

## 已知应用

- Selenium 文档把页面对象模型描述为一种被鼓励的实践，而 Selenium 的 Java 绑定长期以来都附带了一个用于初始化页面对象的 `PageFactory` 辅助工具。
- Playwright 的文档包含一份建立在它的 `Page` 和 `Locator` 类型之上的页面对象模型指南。
- WebdriverIO 的文档和样板项目把页面对象用作默认结构。
- 使用 Appium 的移动端测试通常以“屏幕对象”的名义遵循同样的模式。
- Serenity BDD 支持页面对象，并且还为更大的测试套件提供了剧本模式作为替代方案。

## 相关模式

- [剧本模式](../剧本模式/)：对角色、任务和问题而不是页面进行建模；大型测试套件的一种演进。
- [外观模式](../外观模式/)：一个页面对象应用于一个用户界面的结构型模式。
- [组合模式](../组合模式/)：组件对象嵌套在页面对象之中，就像 UI 组件的嵌套一样。
- [脆弱测试](../脆弱测试/)：页面对象主要应对的反模式。
- [不稳定测试](../不稳定测试/)：把等待集中在页面对象中，消除了一个常见的不稳定来源。
- [测试金字塔](../测试金字塔/)：让 UI 测试的数量，以及因此页面对象的数量，保持在少数。
- [自定义断言](../自定义断言/)：可复用 UI 检查的归宿，而不是放在页面对象之内。
- [测试数据生成器](../测试数据生成器/)：构建在 UI 步骤之前用于填充状态的数据。

## 参考文献与延伸阅读

- Martin Fowler，“PageObject”，martinfowler.com，2013 年。<https://martinfowler.com/bliki/PageObject.html>
- Selenium 文档，“Page object models”。<https://www.selenium.dev/documentation/test_practices/encouraged/page_object_models/>
- Playwright 文档，“Page object models”。<https://playwright.dev/docs/pom>
- Andy Palmer、Antony Marcano、Jan Molak 和 John Ferguson Smart，“Beyond Page Objects: Next Generation Test Automation with Serenity and the Screenplay Pattern”，InfoQ，2016 年。<https://www.infoq.com/articles/Beyond-Page-Objects-Test-Automation-Serenity-Screenplay/>
- Ham Vocke，“The Practical Test Pyramid”，martinfowler.com，2018 年。<https://martinfowler.com/articles/practical-test-pyramid.html>
- Testing Library 文档，“About Queries”，关于按角色和标签进行查询。<https://testing-library.com/docs/queries/about/>
- Gerard Meszaros，*xUnit Test Patterns: Refactoring Test Code*，Addison-Wesley，2007 年。脆弱测试以及界面敏感性的成因。<http://xunitpatterns.com/>
- Wikipedia，“Selenium (software)”。<https://en.wikipedia.org/wiki/Selenium_(software)>
