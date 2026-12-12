---
title: 测试金字塔
slug: 测试金字塔
category: testing
kind: pattern
summary: 用许多快速、聚焦的单元测试，较少的集成测试，以及仅仅少数几个缓慢的端到端测试，来平衡一个自动化测试套件。
aliases:
  - 测试自动化金字塔
  - Test Automation Pyramid
  - Testing Pyramid
tags:
  - test-strategy
  - automation
  - continuous-integration
  - feedback
related:
  - 冰淇淋蛋筒
  - 封闭测试
  - 测试替身
  - 消费者驱动契约
  - 冒烟测试
  - 不稳定测试
  - 部署流水线
  - 测试驱动开发
---
# 测试金字塔

## 概要

测试金字塔是一种关于自动化测试套件形状的启发式方法。编写大量小的、快速的测试，隔离地检查逻辑单元；编写较少的测试，检查你的代码如何与真实的数据库、队列和其他服务集成；并只编写极少的端到端测试，通过用户界面驱动整个系统。这个形状源于代价：一个测试所处的位置越高，它就变得越慢、越脆弱，诊断起来也越昂贵。

## 别名

测试自动化金字塔（test automation pyramid），这是 Mike Cohn 在引入它时所使用的名称。测试金字塔（testing pyramid）。

## 意图

通过把每一项检查都推到能够捕获缺陷的最低层次，在大多数修改上获得快速、可靠的反馈，同时仍然能证明组装起来的系统是能工作的。

## 问题

一个网上商店的结账团队有 600 个自动化测试，其中 540 个是浏览器测试，它们登录、把商品加入购物车，然后点击完成结账。它们之所以被写成这样，是因为它们“测试的是用户所看到的东西”，而在一段时间里，它们也确实捕获了真正的缺陷。现在这个测试套件在八台并行的机器上要花费 70 分钟。每周都有几个测试因为一个页面加载缓慢，或者一个测试账户被另一次运行留在了一种奇怪的状态而失败。开发者会重新运行失败的构建，直到它们通过为止。当一个测试因为一个真正的原因而失败时，它说的是“expected text 'Order confirmed' not found”，而某个人要花一个小时才能发现是一条税费舍入规则发生了变化。

团队想要修改折扣引擎，但没有人敢这样做，因为唯一的安全网需要一个多小时才能给出答复，而当它给出答复时又不被信任。添加更多的浏览器测试会让这些问题中的每一个都变得更糟。

这种顶部宽、底部窄的形状，就是[冰淇淋蛋筒](../冰淇淋蛋筒/)反模式。测试金字塔是对它的纠正。

## 背景与制约因素

- **反馈速度塑造行为。** 开发者在每一次提交之前都会运行一个 20 秒的测试套件。而一个 70 分钟的测试套件，他们根本不会去运行。
- **一个测试的广度与精度相互权衡。** 一个[端到端测试](https://en.wikipedia.org/wiki/End-to-end_testing)演练了一切，所以当它失败时，它并不指向任何具体的东西。一个单元测试演练的东西很少，指向得却很精确。
- **信心需要真正的集成。** 在隔离状态下完美的单元，仍然可能在一个列名、一种日期格式或一个消息模式上产生分歧。
- **每一个外部依赖都会增加不确定性。** 网络、时钟、共享数据库和浏览器都会引入让测试变得不稳定的时序和状态。
- **维护成本随耦合程度而增长。** 依赖于页面布局的测试会在布局变化时破裂，即使行为并没有改变。
- **有些风险只在顶部才会显现。** 配置、部署连接和跨服务的旅程至少需要几个针对真实组装的测试。

## 解决方案

按照范围把测试分成若干层，并让每一层中的数量与它的代价成反比。确切的层名并不像这个原则那么重要，Ham Vocke 把这个原则概括为：编写不同粒度的测试，并且越是高层次的测试，数量就越少。

参与者有：

- **单元测试**（底座）：在内存中、不进行 I/O 地测试一个函数、类或一小簇类。缓慢或不确定的协作者被一个[测试替身](../测试替身/)所替换。数千个这样的测试在几秒钟之内运行完毕。
- **集成测试**（中间）：每次针对一个真实的外部事物来测试你的代码，例如通过你的仓储访问数据库、你的 HTTP 客户端针对一个被打桩或经过契约验证的 API、或者你的消息消费者针对一个容器中的真实代理。数百个这样的测试在几分钟之内运行完毕。
- **端到端测试**（塔尖）：通过已部署系统的真实入口点（通常是一个浏览器或一个公共 API），跨越若干个服务来驱动它。最多几十个，覆盖那些能赚钱、或者一旦出错就会上新闻的旅程。
- **流水线**：按照速度的顺序运行各个层次，使廉价的层次首先失败。参见[部署流水线](../部署流水线/)。

有两条规则能让这个形状随着时间的推移保持下去。第一，把测试往下推：如果一个缺陷可以被一个单元测试捕获，就编写这个单元测试，即使你是通过 UI 发现这个缺陷的。第二，不要重复：一个端到端测试应当检查的是各个部分被连接在了一起，而不是重新验证单元测试已经覆盖了的每一条业务规则。

## 结构

```mermaid
flowchart TB
    E2E["End-to-end: few, slow, broad<br/>browser or public API, full stack"]
    INT["Integration: some, medium<br/>real database, broker, or contract"]
    UNIT["Unit: many, fast, focused<br/>in memory, no I/O"]
    E2E --- INT
    INT --- UNIT
```

从底部开始阅读这张图。每往上一层，都会增加真实的组件，从而增加对连接的信心，而每往上一层，每个测试在运行时间、不稳定性和诊断工作量上的代价也都更高。一次破坏了一条业务规则的修改，应当在几秒钟之内让一个单元测试变红。一次破坏了一条 SQL 查询的修改，应当在几分钟之内让一个集成测试变红。端到端测试应当很少成为第一个注意到任何问题的测试。

## 示例

考虑结账服务中的一项优惠券功能。金字塔的每一层都针对它测试一个不同的问题。

在底座，定价规则是纯函数，所以它们的测试除了输入和输出之外什么都不需要。这些测试覆盖了每一条规则和每一种边界情况。

```typescript
// src/pricing.ts
export interface LineItem {
  sku: string;
  unitPriceCents: number;
  quantity: number;
}

export interface Coupon {
  code: string;
  percentOff: number; // 1..100
  minimumSubtotalCents: number;
}

export function subtotalCents(items: readonly LineItem[]): number {
  return items.reduce((sum, item) => sum + item.unitPriceCents * item.quantity, 0);
}

export function totalCents(items: readonly LineItem[], coupon?: Coupon): number {
  const subtotal = subtotalCents(items);
  if (!coupon || subtotal < coupon.minimumSubtotalCents) return subtotal;
  return subtotal - Math.round((subtotal * coupon.percentOff) / 100);
}
```

```typescript
// test/unit/pricing.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { totalCents, type Coupon, type LineItem } from "../../src/pricing.js";

const beans: LineItem = { sku: "ESP-500", unitPriceCents: 1_800, quantity: 1 };
const welcome: Coupon = { code: "WELCOME10", percentOff: 10, minimumSubtotalCents: 1_500 };

test("applies the coupon percentage to the subtotal", () => {
  assert.equal(totalCents([beans], welcome), 1_620);
});

test("ignores the coupon below its minimum subtotal", () => {
  assert.equal(totalCents([{ ...beans, unitPriceCents: 1_400 }], welcome), 1_400);
});

test("rounds the discount to the nearest cent", () => {
  assert.equal(totalCents([{ ...beans, unitPriceCents: 1_999 }], welcome), 1_799);
});
```

在中间，集成测试提出了一个单元测试无法回答的问题：仓储的 SQL 真的能在 PostgreSQL 上工作吗？它用 Testcontainers 在一个容器中启动一个一次性的数据库，所以它不依赖于一个共享的环境。

```typescript
// test/integration/coupon-repository.test.ts
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import pg from "pg";
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from "@testcontainers/postgresql";
import { PgCouponRepository } from "../../src/coupon-repository.js";

let container: StartedPostgreSqlContainer;
let pool: pg.Pool;

before(async () => {
  container = await new PostgreSqlContainer("postgres:16-alpine").start();
  pool = new pg.Pool({ connectionString: container.getConnectionUri() });
  await pool.query(`
    CREATE TABLE coupons (
      code text PRIMARY KEY,
      percent_off integer NOT NULL CHECK (percent_off BETWEEN 1 AND 100),
      minimum_subtotal_cents integer NOT NULL,
      expires_at timestamptz NOT NULL
    )`);
});

after(async () => {
  await pool.end();
  await container.stop();
});

test("finds an active coupon case-insensitively and skips expired ones", async () => {
  await pool.query(
    `INSERT INTO coupons VALUES
       ('WELCOME10', 10, 1500, '2099-01-01T00:00:00Z'),
       ('SPRING25', 25, 5000, '2020-01-01T00:00:00Z')`,
  );
  const repository = new PgCouponRepository(pool);
  const now = new Date("2026-06-01T12:00:00Z");

  assert.deepEqual(await repository.findActive("welcome10", now), {
    code: "WELCOME10",
    percentOff: 10,
    minimumSubtotalCents: 1_500,
  });
  assert.equal(await repository.findActive("SPRING25", now), undefined);
});
```

在塔尖，一个使用 Playwright 的端到端测试证明了各个部分是连接在一起的：优惠码字段到达了 API，API 到达了数据库，而显示给客户的总额反映了折扣。它不会重新测试舍入或最低消费；那些归单元测试负责。

```typescript
// e2e/checkout-with-coupon.spec.ts
import { expect, test } from "@playwright/test";

test("a customer can apply a coupon and place an order", async ({ page }) => {
  await page.goto("/products/espresso-beans-500g");
  await page.getByRole("button", { name: "Add to cart" }).click();
  await page.getByRole("link", { name: "Cart" }).click();

  await page.getByLabel("Coupon code").fill("WELCOME10");
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page.getByTestId("order-total")).toHaveText("$16.20");

  await page.getByRole("button", { name: "Place order" }).click();
  await expect(page.getByRole("heading", { name: "Thank you for your order" })).toBeVisible();
});
```

对于这一项功能，数量可能是十五个单元测试、三个集成测试，以及上面那一个端到端测试。在流水线中，单元层在每一次提交时用几秒钟运行，集成层接着用几分钟运行，而端到端层在发布之前针对一个已部署的测试环境运行，之后再在生产环境中进行一次[冒烟测试](../冒烟测试/)。

## 何时使用

- 任何拥有一个在持续集成（CI）中运行、并且预计会不断增长的自动化测试套件的代码库。
- 当构建缓慢或不稳定、而大多数测试都在驱动 UI 时：把金字塔用作逐步重新平衡的目标形状。
- 在为一个新服务规划测试策略时，用来商定每一层负责什么。
- 在评审一个添加了浏览器测试的拉取请求时，用来询问这项检查是否应当放在更低的层次。
- 在实践[测试驱动开发](../测试驱动开发/)的团队中，它自然地会产生一个宽阔的底座。

## 何时不使用

- 作为一种配额。“70% 单元、20% 集成、10% 端到端”是一条经验法则，而在数字上强制执行它，会为了达到比例而产生毫无意义的测试。
- 对于那些主要是在一个数据库和一个 HTTP API 之间搬运数据、几乎没有逻辑的薄服务。它们的风险存在于集成之中，而一个偏重于集成测试的测试套件（有时被画成一个蜂巢或一座奖杯）更合适。
- 当“单元”被理解为“一个类，其他一切都被模拟”时。被大量模拟的单元测试可能会在真实系统已经坏掉的情况下通过；金字塔假定你的单元测试测试的是行为。
- 对于探索性测试、可用性测试和性能测试，金字塔对它们什么也没有说。
- 在没有接缝的遗留系统上，在那里第一张安全网必须是宽泛的测试；从几次高层次的[特征测试](../特征测试/)运行开始，并在重构的过程中把测试往下推。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 快速的反馈：大多数失败在几秒钟之内就会显现 | 如果中间层很薄，连接缺陷可能会漏过去 |
| 失败指向原因 | 大量使用测试替身可能会把测试与实现耦合在一起 |
| 更少的不稳定测试，因为大多数测试没有 I/O | 需要为可测试性而设计的代码（接缝、注入的依赖） |
| 运行和维护起来更廉价 | 这个比喻会招致对层名而不是风险的争论 |
| 鼓励模块化、解耦的设计 | 关于用户旅程能够端到端地工作的直接证据更少 |

核心矛盾在于保真度与反馈之间。与生产环境相似的测试，每个测试给你的信心更多，每次失败给你的信息更少，代价也更高。隔离一个单元的测试给你速度和精度，但每一个测试对整体所证明的东西更少。金字塔的答案是在底部廉价地购买你的大部分信心，然后在顶部花费一小笔预算，用于只有顶部才能证明的东西。Kent Beck 和其他人已经指出，正确的形状取决于系统；这个思想中经久不衰的部分是“把每一个测试都推到它所能到达的最低层次”，无论这会产生什么样的轮廓。

## 实现要点

- **按照测试所接触的东西而不是工具来定义层次。** Google 的小型、中型和大型测试规模（一个进程、一台机器、任何东西）是一种有用的、没有歧义的替代方案，可以避免争论“单元”是什么意思。
- **让中间层成为[封闭测试](../封闭测试/)。** 为数据库和代理使用容器，为第三方使用伪造实现，不使用共享环境。这能防止集成测试变成伪装起来的、不稳定的端到端测试。
- **在服务之间使用契约测试。** [消费者驱动契约](../消费者驱动契约/)用在每一侧进行的快速检查，取代了许多跨服务的端到端测试。
- **把缺陷往下推。** 当一个端到端测试或一次生产事故揭示了一个缺陷时，在修复它之前，先编写能够捕获它的最低层次的测试。
- **及时隔离并修复不稳定的测试。** 顶部的一个[不稳定测试](../不稳定测试/)会侵蚀对整个测试套件的信任。
- **关注时间。** 在 CI 中按层次跟踪测试套件的持续时间；一个不断变慢的单元层通常意味着 I/O 悄悄地溜了进来。

## 已知应用

- Mike Cohn 在 *Succeeding with Agile* 及其博客中引入了这个金字塔（用户界面、服务、单元）。
- *Software Engineering at Google* 作为一条非常粗略的指导原则，给出了大约 80% 范围狭窄的单元测试、15% 中等范围的集成测试和 5% 端到端测试的组合，而 Google Testing Blog 曾撰文反对过度依赖端到端测试。
- Martin Fowler 的网站上刊载了 Ham Vocke 的“The Practical Test Pyramid”，这是一份被广泛使用、带有完整示例的指南。
- 正在被积极使用的替代形状包括 Kent C. Dodds 针对前端代码的“测试奖杯”，以及 Spotify 工程师针对微服务所描述的“蜂巢”。

## 相关模式

- [冰淇淋蛋筒](../冰淇淋蛋筒/)：这个模式所纠正的那个倒置的金字塔。
- [封闭测试](../封闭测试/)：让每一层的测试都保持确定，尤其是集成测试。
- [测试替身](../测试替身/)：通过替换缓慢的协作者，让快速的底层成为可能。
- [消费者驱动契约](../消费者驱动契约/)：一种取代了许多跨服务端到端测试的中间层技术。
- [冒烟测试](../冒烟测试/)：部署之后的少数几项宽泛的检查，位于金字塔塔尖之上。
- [不稳定测试](../不稳定测试/)：在一个头重脚轻的测试套件中大量滋生的反模式。
- [部署流水线](../部署流水线/)：按照代价的顺序运行各个层次。
- [测试驱动开发](../测试驱动开发/)：一种会附带地构建出一个宽阔底座的实践。

## 参考文献与延伸阅读

- Mike Cohn，*Succeeding with Agile: Software Development Using Scrum*，Addison-Wesley，2009 年。<https://www.informit.com/store/succeeding-with-agile-software-development-using-scrum-9780321579362>
- Mike Cohn，“The Forgotten Layer of the Test Automation Pyramid”，Mountain Goat Software。<https://www.mountaingoatsoftware.com/agile/the-forgotten-layer-of-the-test-automation-pyramid>
- Ham Vocke，“The Practical Test Pyramid”，martinfowler.com，2018 年。<https://martinfowler.com/articles/practical-test-pyramid.html>
- Martin Fowler，“TestPyramid”，martinfowler.com，2012 年。<https://martinfowler.com/bliki/TestPyramid.html>
- Mike Wacker，“Just Say No to More End-to-End Tests”，Google Testing Blog，2015 年。<https://testing.googleblog.com/2015/04/just-say-no-to-more-end-to-end-tests.html>
- Simon Stewart，“Test Sizes”，Google Testing Blog，2010 年。<https://testing.googleblog.com/2010/12/test-sizes.html>
- Titus Winters、Tom Manshreck 和 Hyrum Wright（编），*Software Engineering at Google*，O'Reilly，2020 年，第 11 章“Testing Overview”。<https://abseil.io/resources/swe-book/html/ch11.html>
- Kent Beck，“On the Diverse And Fantastical Shapes of Testing”，martinfowler.com，2021 年。<https://martinfowler.com/articles/2021-test-shapes.html>
- Kent C. Dodds，“The Testing Trophy and Testing Classifications”。<https://kentcdodds.com/blog/the-testing-trophy-and-testing-classifications>
