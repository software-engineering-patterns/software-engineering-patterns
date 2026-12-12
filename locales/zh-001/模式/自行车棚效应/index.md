---
title: 自行车棚效应
slug: 自行车棚效应
category: anti-patterns
kind: anti-pattern
summary: 一个群体把时间和精力花在琐碎的、容易理解的决定上，而困难的、影响重大的决定却很少受到审视。
aliases:
  - 自行车棚效应
  - 琐碎定律
  - 帕金森琐碎定律
  - Law of triviality
  - Parkinson's law of triviality
  - Bike-shed effect
tags:
  - decision-making
  - meetings
  - code-review
  - team-dynamics
related:
  - 委员会设计
  - 分析瘫痪
  - 代码评审
  - 架构决策记录
  - 征求意见流程
  - 时间盒
  - 约定优于配置
---
# 自行车棚效应

## 概要

自行车棚效应是指一个群体把不成比例的注意力花在琐碎的事情上，因为每个人都理解它们，而复杂的、代价高昂的决定却在几乎没有争论的情况下通过了，因为很少有人觉得自己有能力去质疑它们。这个名称来自 C. Northcote Parkinson 举的一个例子：一个委员会在几分钟内就批准了一座核反应堆，然后却为一个自行车棚的材料争论了很长时间。在软件中，它表现为关于命名、格式和颜色的长篇讨论串，与之并存的是对数据模型、安全边界和供应商合同的快速批准。

## 别名

帕金森[琐碎定律](https://en.wikipedia.org/wiki/Law_of_triviality)、自行车棚效应，或者“粉刷自行车棚”。软件社区采用这个术语，主要是通过 Poul-Henning Kamp 1999 年发给一个 FreeBSD 邮件列表的一封邮件，它现在被保存在 bikeshed.org 上，用来解释为什么一个微小的修改会引来如潮水般的回复。Karl Fogel 的 *Producing Open Source Software* 进一步在开源项目中推广了它。

## 症状

- **评审意见集中在表面问题上。** 一个修改了事务隔离级别的拉取请求收到了二十条意见，全都是关于变量名和导入顺序的。
- **讨论的长度与利害关系成反比。** 关于标志颜色的会议超时了；关于数据库迁移的会议却提前结束了。
- **容易的话题参与者众多，困难的话题参与者寥寥。** 关于一个配置文件格式的讨论串吸引了整个团队，而支付账本的设计文档只有一位评审者。
- **被重新打开的决定。** 诸如用制表符还是空格，或者 JSON（JavaScript 对象表示法）字段用 `camelCase` 还是 `snake_case` 之类的问题，每隔几个月就会卷土重来。
- **因疲惫而批准。** 那个影响重大的条目在一次漫长会议的最后被批准了，因为人们累了，而不是因为他们满意了。

## 成因

- **每个人都能有一个意见。** Parkinson 的洞见是，人们会在他们理解主题的地方作出贡献。自行车棚在每个人的经验范围之内；反应堆则不是，所以人们会听从专家，或者保持沉默。
- **想要被看到作出了贡献。** 在评审和会议中，人们想要补充一些东西。一条关于命名的意见是一种安全的、可见的贡献。
- **缺失的默认值。** 当团队没有格式化工具、风格指南或命名约定时，每一个表面上的选择每一次都可以拿出来争论。
- **没有决定的负责人。** 当没有人负责结束一个话题时，只要还有人有偏好，对话就会继续下去。
- **困难的话题被糟糕地呈现。** 一份把它的有风险的选择藏在第九段的设计文档，没有给评审者任何具体的东西可以参与，所以他们就参与他们所能看到的东西。
- **低心理安全感。** 就反应堆问一个基础的问题让人感觉有风险；批评车棚的油漆则不会。

## 后果

- **风险没有经过评审。** 那些逆转起来代价高昂的决定得到的审视最少，这与你想要的恰恰相反。
- **浪费的时间和更慢的交付。** 关于琐事的长篇讨论串拖延了合并和会议，而每一次被重新打开的风格争论都要整个团队付出代价。
- **贡献者倦怠。** 在每一次修改上都收到几十条吹毛求疵意见的作者，会不再提出改进，开源维护者多年来一直在报告这一点。
- **肤浅的共识。** 人们相信一个决定经过了彻底的评审，因为讨论串很长，而那些长的部分讨论的却是别的东西。
- **滑向委员会设计。** 群体对细节的长时间争论会推向[委员会设计](../委员会设计/)，在那里每个人的偏好都被迁就，而结果是不连贯的。

## 示例

这是一个来自没有格式化工具、也没有评审指南的团队的拉取请求。它修改了一个订单退款流程，而评审讨论串是这样的：

- 14 条意见关于命名（`refundAmt` 还是 `refundAmountCents`）、导入顺序，以及应该使用 `for...of` 还是 `forEach`。
- 0 条意见关于这样一个事实：退款是在订单行被锁定之前发出的，所以两个并发的退款请求可能都会成功。

被评审的代码：

```typescript
interface Order { id: string; capturedCents: number; refundedCents: number }

export async function refundOrder(
  db: { getOrder(id: string): Promise<Order>; saveOrder(o: Order): Promise<void> },
  payments: { refund(orderId: string, cents: number): Promise<void> },
  orderId: string,
  refundAmt: number,
): Promise<void> {
  const order = await db.getOrder(orderId);
  if (order.refundedCents + refundAmt > order.capturedCents) {
    throw new Error("Refund exceeds captured amount");
  }
  await payments.refund(orderId, refundAmt); // money leaves before state is saved
  order.refundedCents += refundAmt;
  await db.saveOrder(order); // last write wins; concurrent refunds both pass the check
}
```

这个缺陷是一个经典的“读取、检查、写入”竞态条件，而它被发布了出去。每一位评审者都读了这段代码；每一个人都对自己有把握的那一部分发表了意见。

## 重构后的方案

你无法阻止人们拥有意见，但你可以把琐碎的决定从讨论中移除，并把注意力引向那些代价高昂的决定。

1. **把自行车棚自动化。** 一次性地选定一个格式化工具和一套 linter 配置，把它们签入代码仓库，并在 CI（持续集成）中强制执行。然后格式就不再是一个评审话题了。这是应用于团队自身的[约定优于配置](../约定优于配置/)。
2. **让有风险的修改自我宣告。** 要求作者说明一次修改的难点是什么，并让工具标记出敏感的区域。
3. **区分阻塞性和非阻塞性的意见。** 许多团队会给表面上的评论加上“nit:”前缀，这样作者就可以自由地忽略它们。
4. **给每一个决定一个负责人和一个截止日期。** 对讨论进行[时间盒](../时间盒/)并指明由谁来决定，可以结束那些否则会永远持续下去的争论。
5. **记录决定。** 一份[架构决策记录](../架构决策记录/)能阻止同样的争论重新开始，因为推理过程被写了下来。

团队的修复把一个格式化工具与一个小小的评审辅助工具结合了起来，后者读取差异，并告诉评审者首先应该看哪里：

```typescript
interface ChangedFile { path: string; addedLines: string[] }
interface ReviewFocus { path: string; reasons: string[] }

const riskRules: { reason: string; test: (file: ChangedFile) => boolean }[] = [
  { reason: "touches money movement", test: (f) => /payments|refund|ledger/.test(f.path) },
  { reason: "changes a database migration", test: (f) => f.path.startsWith("migrations/") },
  { reason: "reads then writes shared state without a lock or transaction",
    test: (f) => f.addedLines.some((l) => /\bget\w*\(/.test(l)) &&
                 f.addedLines.some((l) => /\bsave\w*\(/.test(l)) &&
                 !f.addedLines.some((l) => /transaction|forUpdate|withLock/.test(l)) },
  { reason: "changes authentication or authorization", test: (f) => /auth|permission|session/.test(f.path) },
];

export function reviewFocus(files: ChangedFile[]): ReviewFocus[] {
  return files
    .map((file) => ({ path: file.path, reasons: riskRules.filter((r) => r.test(file)).map((r) => r.reason) }))
    .filter((focus) => focus.reasons.length > 0);
}

// Usage: posted as the first review comment by the CI job.
const focus = reviewFocus([
  { path: "src/payments/refund.ts", addedLines: ["const order = await db.getOrder(orderId);", "await db.saveOrder(order);"] },
  { path: "src/ui/RefundButton.tsx", addedLines: ["<Button variant=\"danger\">Refund</Button>"] },
]);
for (const f of focus) console.log(`Review first: ${f.path} (${f.reasons.join("; ")})`);
```

这些启发式方法很粗糙，而这没有关系。它们的工作是把反应堆放在议程的最前面。再加上一个让风格意见变得毫无意义的格式化工具，评审者把注意力花在了退款路径上，而下一个版本把检查和更新包装在了一个带有行锁的事务之中。

对于会议，同样的思路也适用：把影响重大的条目放在最前面，事先分发一份简短的书面提案（[征求意见流程](../征求意见流程/)很适合做这件事），并明确说明哪些部分是开放讨论的、哪些是已经确定的。

## 何时使用

在以下情况下，把群体的时间花在一个小的、可见的决定上是合理的：

- **那个“琐碎的”选择是面向用户的，并且之后很难修改**，例如一个公共 API（应用程序编程接口）的字段名、一个 URL 方案或者一个命令行标志。公共契约中的名称不是自行车棚。
- **你在有意地与一个新团队建立融洽的关系**，而一个低风险的决定是让每个人练习表达不同意见的一种安全方式。
- **讨论的成本确实很小**，只有几分钟，而让人们在这个选择上达成一致能防止之后的反复。

## 何时不使用

- **当一个工具可以作出决定时。** 格式、导入顺序和 lint 级别的命名规则属于自动化。
- **当一个影响重大的决定正在等待时。** 永远不要让容易的条目吃掉为困难的条目预留的时间。
- **在对有风险的修改进行代码评审时。** 在实质性的问题得到回答之前，表面上的意见应当被标记为可选，或者跳过。
- **当这个话题已经被决定了时。** 指向记录然后继续前进，除非有了新的信息。
- **当一个人就可以负责它时。** 把小的决定委托给一位负责人，并接受他们的选择。

## 相关模式

- [委员会设计](../委员会设计/)：当每一位参与者在每一个细节上的偏好都必须得到满足时所产生的结果；自行车棚效应是它的引擎之一。
- [分析瘫痪](../分析瘫痪/)：因为太多的分析而在决定上停滞不前；自行车棚效应是在错误的决定上进行了太多的讨论。
- [代码评审](../代码评审/)：最常受到自行车棚效应损害的实践，也是自动化和重点提示最有帮助的地方。
- [架构决策记录](../架构决策记录/)：把决定写下来，使它们不会被重新打开。
- [征求意见流程](../征求意见流程/)：为书面评审提供结构，使困难的问题变得明确。
- [时间盒](../时间盒/)：为任何话题所能占用的时间设定上限。
- [约定优于配置](../约定优于配置/)：通过就默认值达成一致，消除整类的小决定。

## 参考文献与延伸阅读

- C. Northcote Parkinson，*Parkinson's Law, and Other Studies in Administration*，Houghton Mifflin，1957 年。最初的自行车棚与原子反应堆的例子。<https://en.wikipedia.org/wiki/Parkinson%27s_law>
- Wikipedia，“Law of triviality”。<https://en.wikipedia.org/wiki/Law_of_triviality>
- Poul-Henning Kamp，“Why Should I Care What Color the Bikeshed Is?”，发给一个 FreeBSD 邮件列表的邮件，1999 年。<https://bikeshed.org/>
- Karl Fogel，*Producing Open Source Software: How to Run a Successful Free Software Project*，O'Reilly Media，2005 年；在线有更新版。<https://producingoss.com/>
- Tom DeMarco 和 Timothy Lister，*Peopleware: Productive Projects and Teams*，Dorset House，1987 年。关于会议、团队动态以及保护注意力。
- Michael Nygard，“Documenting Architecture Decisions”，Cognitect 博客，2011 年。引入了架构决策记录的文章。
- Amy C. Edmondson，*The Fearless Organization*，Wiley，2018 年。关于心理安全感，以及为什么人们会避免在困难的话题上发言。
