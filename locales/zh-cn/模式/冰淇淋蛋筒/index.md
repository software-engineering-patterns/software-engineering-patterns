---
title: 冰淇淋蛋筒
slug: 冰淇淋蛋筒
category: anti-patterns
kind: anti-pattern
summary: 一个形状上下颠倒的测试套件，大部分检查通过缓慢的端到端测试和手工测试完成，而底下只有很少的快速单元测试。
aliases:
  - 冰淇淋蛋筒
  - 倒置的测试金字塔
  - 测试冰淇淋蛋筒
  - Inverted Test Pyramid
  - Testing Ice-Cream Cone
tags:
  - testing
  - test-automation
  - continuous-integration
  - feedback-loops
related:
  - 测试金字塔
  - 不稳定测试
  - 脆弱测试
  - 页面对象
  - 消费者驱动契约
  - 封闭测试
  - 测试替身
  - 持续集成
---
# 冰淇淋蛋筒

## 概要

冰淇淋蛋筒是一种把[测试金字塔](../测试金字塔/)上下颠倒过来的测试组合。一层薄薄的单元测试位于底部，一条更宽的集成测试带位于其上，一层厚厚的自动化浏览器测试位于再上面，而顶上是一大勺手工测试。每一项检查都通过可用的最慢、最昂贵、最脆弱的路径来运行，所以反馈需要好几个小时，失败难以诊断，而团队不再信任这个测试套件。

## 别名

倒置的测试金字塔、测试冰淇淋蛋筒。Alister Scott 在 2012 年于他的 WatirMelon 博客上为它命名并画出了它，在一个倒置的金字塔顶上加了一勺手工测试。Martin Fowler 的“Test Pyramid”bliki 条目和 Ham Vocke 的“The Practical Test Pyramid”都使用了这个术语。你可能听说过的相关形状还有“沙漏”（许多单元测试和端到端测试，几乎没有集成测试），以及“纸杯蛋糕”，其中不同的团队各自编写他们自己那一层相互重叠的测试。

## 症状

- **构建所需的时间比一次咖啡休息还长。** [持续集成](https://en.wikipedia.org/wiki/Continuous_integration)流水线运行 40 分钟甚至更久，而其中的大部分时间都花在了驱动一个浏览器上。
- **大多数测试都以“打开登录页面”开始。** 测试套件的主体通过诸如 Selenium、Cypress 或 Playwright 之类的工具来驱动用户界面，包括那些真正的测试对象是一条税费规则或一次日期计算的测试。
- **每次发布前都有一个手工回归阶段。** 一张由测试用例组成的电子表格被人工逐一点击，而发布日期取决于人们能点得多快。
- **没有人相信的红色构建。** 失败常常是时序问题、测试数据冲突，或者一个依赖宕机了，所以对红色的第一反应是“重新运行一下”。这是规模化的[不稳定测试](../不稳定测试/)问题。
- **一行修改破坏了几十个测试。** 重命名一个按钮的标签，或者把一个字段移到一个向导的另一个步骤中，会让每一个走过那个界面的测试都失败。那是[脆弱测试](../脆弱测试/)的行为。
- **失败不会说明什么东西坏了。** 一个红色的测试报告“element #confirm not visible after 30 s”。你必须重放会话、阅读服务器日志，然后进行猜测。
- **单元测试稀少或者无关紧要。** 仅有的几个单元测试只测试 getter，或者代码与框架和数据库纠缠得如此之深，以至于编写一个单元测试让人感觉是不可能的。
- **一个专门的“自动化团队”。** 开发者编写功能；一个独立的小组之后再针对一个不断变化的目标编写浏览器测试。

## 成因

- **测试是从手工 QA 成长起来的。** 那些从手工测试人员开始的团队，自然而然地把测试人员已经在做的事情自动化：在用户界面上点击。录制与回放工具在一开始让这变得很容易，而 Fowler 指出，这种方法“很快就会遇到麻烦，变成一个冰淇淋蛋筒”。
- **难以测试的代码。** 当业务规则住在控制器、存储过程或用户界面组件之中时，你唯一能够触及的接缝就是正在运行的系统的外部。测试的形状反映了架构。
- **组织上的分裂。** 如果开发者不负责自动化测试，那么编写测试的人只能通过系统的公共接口来触及它。测试套件遵循了[康威定律](https://en.wikipedia.org/wiki/Conway%27s_law)。
- **错位的信心。** 端到端测试让人感觉证明了更多的东西，因为它们检验的是“真实的东西”。每一个测试确实覆盖了更多的代码，但它的覆盖是浅层的，并且诊断能力很差。
- **奖励错误事情的指标。** 统计自动化测试用例的数量，或者跟踪“手工用例被自动化的百分比”，会促使团队把手工脚本一对一地翻译成浏览器脚本。
- **没有时间进行重构。** 把逻辑从用户界面中拉出来，使它可以进行单元测试，是真正的工作。今天再添加一个浏览器测试更便宜，于是蛋筒变得越来越高。

## 后果

- **缓慢的反馈。** 开发者推送代码然后等待。漫长的等待会鼓励把修改攒成一批，而这让每一次失败都更难归因，每一次合并都更有风险。
- **每个测试的高成本。** 浏览器测试需要运行中的服务、预置数据的数据库、测试账户以及一个浏览器网格。下一个测试的边际成本很高，所以边界情况没有得到测试。
- **对组合的覆盖很差。** 一条有 6 个输入的定价规则可能需要 40 个用例。没有人会编写 40 个结账流程，所以大多数组合从未被检查过。
- **信任的侵蚀。** 一旦失败中有相当一部分是噪声，人们就会忽略红色的构建，照样合并，而真正的退化就会溜过去。Google 的测试博客报告说，它在持续集成中观察到的从通过到失败的转变，大多数都涉及一个不稳定的测试，这表明在大型测试套件中，噪声能够多么快地淹没信号。
- **发布瓶颈。** 顶上的那一勺手工测试变成了一道关卡，把持续交付又变回了一个按计划进行的事件。
- **重构变得有风险。** 自相矛盾的是，一个巨大的测试套件可能会让修改变得更难。因为测试与界面和流程耦合在一起，改进代码意味着要重写许多测试，于是人们不再改进代码。

## 示例

一家网上商店应用一种会员折扣：金卡会员享受 9 折优惠，而任何在折扣之后超过 100 美元的订单都免运费。团队用他们所知道的唯一方式来测试它，即通过浏览器。这里使用了 Playwright 的测试运行器，这对于这类测试套件来说很典型。

```typescript
import { test, expect, type Page } from "@playwright/test";

async function loginAs(page: Page, email: string): Promise<void> {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("correct-horse-battery");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL("/account");
}

async function checkout(page: Page, sku: string, quantity: number): Promise<void> {
  await page.goto(`/products/${sku}`);
  await page.getByLabel("Quantity").fill(String(quantity));
  await page.getByRole("button", { name: "Add to cart" }).click();
  await page.goto("/cart");
  await page.getByRole("button", { name: "Checkout" }).click();
}

test("gold member gets 10% off", async ({ page }) => {
  await loginAs(page, "gold.member@example.test");
  await checkout(page, "MUG-01", 2); // 2 x $15.00
  await expect(page.getByTestId("order-total")).toHaveText("$27.00");
});

test("gold member over $100 gets free shipping", async ({ page }) => {
  await loginAs(page, "gold.member@example.test");
  await checkout(page, "KETTLE-04", 3); // 3 x $40.00
  await expect(page.getByTestId("shipping")).toHaveText("Free");
});

test("standard member at exactly $100 pays shipping", async ({ page }) => {
  await loginAs(page, "standard.member@example.test");
  await checkout(page, "KETTLE-04", 2); // $80: no seeded product combination totals exactly $100
  await expect(page.getByTestId("shipping")).not.toHaveText("Free");
});

// ...and 60 more journeys like these, one per pricing rule and edge case.
```

每一个测试需要 8 到 15 秒，需要一个预置了特定用户和产品的数据库，并与其他并行运行的测试共享那些用户。第三个测试显示了真正的代价：通过用户界面构建出精确的边界情况很别扭，所以它最终测试了错误的东西。当“Checkout”按钮变成“Continue to payment”时，所有的 63 个测试同时失败。当购物车服务在一个共享的预发布环境中很慢时，随机的几个测试会超时。这些失败中没有一个能说明关于折扣规则的任何事情。

## 重构后的方案

把每一项检查移到能够捕捉到那个缺陷的最低层次，并保留少量高层测试，用于那些只有它们才能证明的东西：各个部分被连接在了一起。在实践中，这意味着把规则从用户界面中拉出来，然后直接测试它。

```typescript
// pricing.ts: the rule, with no framework, I/O, or UI.
export type Tier = "standard" | "gold";
export interface Line { sku: string; quantity: number; unitPriceCents: number }
export interface Quote { subtotalCents: number; discountCents: number; shippingCents: number; totalCents: number }

const FREE_SHIPPING_THRESHOLD_CENTS = 10_000;
const FLAT_SHIPPING_CENTS = 799;

export function quote(lines: readonly Line[], tier: Tier): Quote {
  const subtotalCents = lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  const discountCents = tier === "gold" ? Math.round(subtotalCents * 0.1) : 0;
  const afterDiscount = subtotalCents - discountCents;
  const shippingCents = afterDiscount > FREE_SHIPPING_THRESHOLD_CENTS ? 0 : FLAT_SHIPPING_CENTS;
  return { subtotalCents, discountCents, shippingCents, totalCents: afterDiscount + shippingCents };
}
```

```typescript
// pricing.test.ts: dozens of cases in milliseconds, using Node's built-in runner.
import { test } from "node:test";
import assert from "node:assert/strict";
import { quote, type Line, type Tier } from "./pricing.js";

const mug = (quantity: number): Line => ({ sku: "MUG-01", quantity, unitPriceCents: 1_500 });

const cases: Array<{ name: string; lines: Line[]; tier: Tier; total: number; shipping: number }> = [
  { name: "gold gets 10% off", lines: [mug(2)], tier: "gold", total: 2_700 + 799, shipping: 799 },
  { name: "exactly $100 still pays shipping", lines: [{ sku: "GIFT", quantity: 1, unitPriceCents: 10_000 }], tier: "standard", total: 10_799, shipping: 799 },
  { name: "one cent over is free", lines: [{ sku: "GIFT", quantity: 1, unitPriceCents: 10_001 }], tier: "standard", total: 10_001, shipping: 0 },
  { name: "discount can drop below threshold", lines: [{ sku: "GIFT", quantity: 1, unitPriceCents: 11_000 }], tier: "gold", total: 9_900 + 799, shipping: 799 },
];

for (const c of cases) {
  test(c.name, () => {
    const q = quote(c.lines, c.tier);
    assert.equal(q.totalCents, c.total);
    assert.equal(q.shippingCents, c.shipping);
  });
}
```

```typescript
// checkout.e2e.ts: one journey proves the wiring, not the arithmetic.
import { test, expect } from "@playwright/test";

test("a customer can place an order", async ({ page }) => {
  await page.goto("/products/MUG-01");
  await page.getByRole("button", { name: "Add to cart" }).click();
  await page.getByRole("link", { name: "Cart" }).click();
  await page.getByRole("button", { name: /checkout/i }).click();
  await expect(page.getByRole("heading", { name: "Order confirmed" })).toBeVisible();
});
```

那些在浏览器中很别扭的边界情况现在每一个只需要一行，而那个没有人想到要去点击测试的“折扣使金额降到阈值以下”的情况，也自然而然地出现了。在这两个层次之间，添加几个集成测试：一个测试结账端点会用来自数据库的顾客等级调用 `quote`，以及如果店面和定价服务是分开部署的，就在它们之间使用[消费者驱动契约](../消费者驱动契约/)。在服务边界处使用[测试替身](../测试替身/)，使那些测试保持为[封闭测试](../封闭测试/)。

一个实用的迁移计划：

1. **测量形状。** 按层次统计测试的数量和总运行时间。你无法驾驭你看不见的东西。
2. **止血。** 商定新的业务规则要有单元测试，而新的浏览器测试需要一个较低的层次无法覆盖的理由。
3. **一次一个地把测试往下推。** 对于每一个缓慢或不稳定的浏览器测试，问一问“它会捕捉到什么缺陷？”在能够捕捉到它的最低层次上编写那项检查，然后删除或合并那个浏览器测试。
4. **在前进的过程中让代码变得可测试。** 把规则从控制器和组件中提取出来（为用户界面层使用一个[谦卑对象](../谦卑对象/)会有帮助）。架构和测试的形状会一起得到改善。
5. **让顶层保持单薄而稳健。** 为剩下的用户界面测试使用[页面对象](../页面对象/)，并在一个稳定的环境中运行它们。
6. **把手工的那一勺自动化。** 保留由人进行的探索性测试，它能发现脚本永远发现不了的东西，但要淘汰按脚本进行的手工回归测试。

目标是一个测试组合，而不是一个完美的三角形。Fowler 2021 年关于测试形状的文章指出，人们对于“单元”的含义存在分歧，而诸如“测试奖杯”之类的形状把更多的分量放在了集成测试上。那些都是合理的争论。冰淇淋蛋筒是没有人会为之辩护的形状：大部分的分量都在最慢、诊断能力最差的那一层。

## 何时使用

一个头重脚轻的测试套件永远不是目标，但在少数几种情况下，倚重高层测试是一个合理的、临时性的选择：

- **没有接缝的遗留代码。** 当你继承了一个不经过大手术就无法进行单元测试的系统时，宽泛的端到端测试或[特征测试](../特征测试/)就是让那场手术成为可能的安全网。计划在添加较低层次的测试的同时缩减它们。
- **短期存在的原型和演示。** 在一个月之后就会被扔掉的代码上编写少量的流程测试，比为可测试性进行设计更便宜。
- **单薄的胶水系统。** 一个主要在第三方系统之间转发请求的服务，几乎没有可以进行单元测试的逻辑。它的大部分风险存在于集成之中，所以形状正当地偏向上方（尽管契约测试仍然胜过完整的浏览器测试）。
- **对一个供应商产品进行验收。** 当你配置一个商业产品而不是编写代码时，由外向内的测试可能是你唯一能够编写的测试。

## 何时不使用

- **当代码包含真正的业务规则时。** 定价、排期、资格和验证逻辑属于带有许多用例的快速单元测试。
- **当团队实践持续集成或持续交付时。** 需要一个小时的流水线违背了一天集成许多次的初衷。
- **当不稳定的失败被例行地重新运行时。** 这种习惯意味着测试套件已经失去了它作为一个信号的价值；添加更多的顶层测试会让情况更糟。
- **当一次用户界面修改破坏了许多不相关的测试时。** 那是形状在告诉你，大多数测试与错误的层次耦合在了一起。
- **当发布要等待一次手工回归测试时。** 那一勺是所有层次中最昂贵的，而它会随着你添加的每一个功能而增长。

## 相关模式

- [测试金字塔](../测试金字塔/)：冰淇淋蛋筒所倒置的那个健康的形状；许多快速的单元测试，较少的服务测试，非常少的用户界面测试。
- [不稳定测试](../不稳定测试/)：头重脚轻的测试套件成批地产生的非确定性失败。
- [脆弱测试](../脆弱测试/)：由不相关的修改所导致的确定性破坏，这在与界面和流程耦合在一起的测试中很典型。
- [页面对象](../页面对象/)：让你确实保留下来的浏览器测试不会在每一次标记修改时都出问题。
- [消费者驱动契约](../消费者驱动契约/)：用快速的、有针对性的契约检查取代许多跨服务的端到端测试。
- [封闭测试](../封闭测试/)：自带依赖的测试，这消除了大部分来自环境的噪声。
- [测试替身](../测试替身/)：让你可以在没有整个系统运行的情况下测试一个单元的替身。
- [持续集成](../持续集成/)：因一个缓慢、不可靠的测试套件而受害最深的实践。

## 参考文献与延伸阅读

- Alister Scott，“Introducing the software testing ice-cream cone (anti-pattern)”，WatirMelon 博客，2012 年。为这个反模式命名并画出它的那篇文章。
- Mike Cohn，*Succeeding with Agile: Software Development Using Scrum*，Addison-Wesley，2009 年。介绍了测试自动化金字塔。
- Martin Fowler，“Test Pyramid”，martinfowler.com，2012 年。<https://martinfowler.com/bliki/TestPyramid.html>
- Ham Vocke，“The Practical Test Pyramid”，martinfowler.com，2018 年。<https://martinfowler.com/articles/practical-test-pyramid.html>
- Martin Fowler，“On the Diverse And Fantastical Shapes of Testing”，martinfowler.com，2021 年。<https://martinfowler.com/articles/2021-test-shapes.html>
- Mike Wacker，“Just Say No to More End-to-End Tests”，Google Testing Blog，2015 年。<https://testing.googleblog.com/2015/04/just-say-no-to-more-end-to-end-tests.html>
- John Micco，“Flaky Tests at Google and How We Mitigate Them”，Google Testing Blog，2016 年。<https://testing.googleblog.com/2016/05/flaky-tests-at-google-and-how-we.html>
- Titus Winters、Tom Manshreck 和 Hyrum Wright（编），*Software Engineering at Google: Lessons Learned from Programming Over Time*，O'Reilly，2020 年。关于测试的章节讨论了测试规模和测试套件的形状。<https://abseil.io/resources/swe-book>
- Steve Freeman 和 Nat Pryce，*Growing Object-Oriented Software, Guided by Tests*，Addison-Wesley，2009 年。展示了如何在端到端测试和单元测试之间保持平衡的情况下让一个系统成长。
- Wikipedia，“Test automation”。<https://en.wikipedia.org/wiki/Test_automation>
