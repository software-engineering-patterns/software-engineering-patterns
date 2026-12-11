---
title: 更差即更好
slug: 更差即更好
category: principles
kind: principle
summary: 一个尽早发布并传播开来的简单而不完整的设计，常常胜过一个姗姗来迟的正确而完整的设计，因为实现上的简单推动了采用和改进。
aliases:
  - 新泽西风格
  - 新泽西方法
  - New Jersey Style
  - The New Jersey Approach
tags:
  - design-philosophy
  - simplicity
  - adoption
  - evolutionary-design
related:
  - 保持简单
  - 加尔定律
  - 最小可行产品
  - 你不会需要它
  - 第二系统效应
  - 大型预先设计
  - 行走骨架
  - 最小惊讶原则
---
# 更差即更好

## 概要

更差即更好（Worse Is Better）是 Richard P. Gabriel 为一种设计哲学所起的名字，这种哲学把实现的简单性置于其他一切之上，包括接口的简单性、一致性，甚至某些正确性。Gabriel 认为，以这种方式构建的软件往往会胜出：它写起来快，容易移植，对大多数用户来说足够好，于是它就传播开来，而一旦它传播开来，人们就会改进它。那个“正确的东西”，为了完整性和一致性而被精心设计，却常常来得太迟或者太过笨重，以至于无关紧要。把它读作关于软件如何存活下来的一个观察，也读作一个警告：当你遵循它时，你把哪些代价交给了你的用户。

## 表述

Gabriel 在描述更差即更好的哲学时，把它与他所说的 MIT 方法，即“正确的东西”（the right thing），进行了对比。两者看重的是同样的四种品质，即简单性、正确性、一致性和完整性，但对它们的排序不同。在更差即更好的版本中：

> 简单性：设计必须是简单的，无论是在实现上还是在接口上。实现的简单比接口的简单更重要。简单性是设计中最重要的考量。

正确性仍然是必需的，“在所有可观察的方面”都是如此，但“简单比正确稍微更好一些”。一致性和完整性都可以为了保持实现的简单而被牺牲。让这篇文章锋芒毕露的论断是，这种哲学“即使在其稻草人形式下，也比正确的东西具有更好的生存特性”。

## 起源

Gabriel 在 1984 年到 1994 年间经营着一家 Common Lisp 公司 Lucid, Inc.。据他自己说，这个说法起初是 1989 年春天在 Lucid 的门廊上开的一个玩笑，当时有人问，为什么人们认为 C 和 Unix 比 Lisp 更好。他把这个玩笑发展成了一个主题演讲中的一节，演讲题为“Lisp: Good News, Bad News, How to Win Big”，为 EuroPAL 会议准备，于 1990 年发表。“The Rise of Worse is Better”这一节被 Jamie Zawinski 摘录出来，通过电子邮件四处传播，变得比演讲的其余部分有名得多。*AI Expert* 杂志在 1991 年重新刊登了它。

这篇文章的核心故事是“PC loser-ing”问题。当一个 Unix 系统调用在中途被打断时，正确的做法是让操作系统回退，并恢复程序的状态，使这次调用可以透明地继续。Unix 选择了更简单的路径：系统调用提前结束，并返回一个错误码，而一个正确的程序会检查这个错误码并重试。Gabriel 讲述了一位 MIT 的设计者如何反对说，这样的实现很简单，接口却很复杂，而那位 Unix 设计者回答说，这恰恰是正确的取舍。任何曾经围绕 `EINTR` 写过一个重试循环的人，都遇到过这样的后果。

Gabriel 从未让这个问题尘埃落定。他用笔名 Nickieben Bourbaki 写了一篇反驳文章“Worse Is Better Is Worse”，然后又写了一篇对这篇反驳的反驳“Is Worse Really Better?”，于 1992 年发表在 *Journal of Object-Oriented Programming* 上。2000 年，他为一个 OOPSLA 专题讨论写了两篇立场文章，一篇反对这个思想，一篇支持它。他在自己网站上的总结是“你们自己决定吧”。Wikipedia 上的[更差即更好](https://en.wikipedia.org/wiki/Worse_is_better)条目追溯了后来的争论。

## 解释

这个论证建立在几个机制之上。

**简单的实现发布得更早。** 一个不坚持处理每一种情形的设计，可以由一个小团队在短时间内构建出来。在“正确的东西”的设计还在编写规范时，它就已经到达了用户手中。

**简单的实现会传播开来。** Gabriel 的例子是早期的 C 和 Unix：容易为它编写编译器，容易移植，对资源要求低。他注意到，现存的计算机有一半比中位数要差，而 Unix 和 C 在它们上面运行良好。他把它们称为“终极的计算机病毒”。

**采用换来了改进。** 一旦一个系统拥有了用户，这些用户就会改进它。这篇文章预言，一个更差即更好的系统会首先获得接受，然后让它的用户习惯于期望得更少，再然后被改进到几乎就是正确的东西的地步。与此同时，那个正确的东西的系统，用户更少，得到的关注也更少。

**正确的东西有两种失败模式。** 在“庞大复杂系统”的情形中，它要花太长的时间来构建，以至于发布得太晚、太庞大、太慢。在“钻石般的珠宝”的情形中，它小巧而完美，但设计和实现要花上永远，于是错过了它的时机。

重要的细微差别在于复杂性去了*哪里*。更差即更好并没有消除复杂性；它把一部分复杂性从实现者转移到了用户身上。`EINTR` 重试循环就是每一个调用者都要编写的复杂性，因为内核没有编写它。当用户是能够吸收它的程序员时，这种转移是廉价的；当他们不是时，它就是昂贵的。

这条原则与本目录中的其他原则有所重叠，但并不相同。[保持简单](../保持简单/)一般性地推荐简单性，而没有把实现排在接口之上。[加尔定律](../加尔定律/)说的是，复杂的可工作系统是从简单的可工作系统演化而来的，这是关于如何让系统成长的论断，而不是关于要牺牲哪些品质的论断。[最小可行产品](../最小可行产品/)是一种旨在学习的产品探索技术；更差即更好则是一种旨在存活的设计哲学。[你不会需要它](../你不会需要它/)告诉你不要构建投机性的特性；更差即更好走得更远，它容忍你确实构建了的特性中存在粗糙的边缘。

## 示例

想象一个从仓库导入库存水平的库存服务。“正确的东西”的设计承诺一次事务性的、可恢复的、恰好一次的导入，只需要一次干净的调用：`importStockLevels(batch): Promise<void>`。实现这一点需要一张持久化的作业表、检查点，以及崩溃后的恢复。更差即更好的版本做得更少，并在它的接口中这样说明。

```typescript
export interface StockLevel {
  warehouseId: string;
  sku: string;
  onHand: number;
  observedAt: string; // ISO 8601 timestamp from the warehouse system
}

export type ImportResult =
  | { status: "complete"; processed: number }
  | { status: "partial"; processed: number; reason: "time-budget" | "conflict" };

interface StockStore {
  upsertIfNewer(level: StockLevel): Promise<"written" | "stale">;
}

// Simple implementation: process in order, stop when the time budget runs out, report how far it got.
// Upserts are idempotent and keyed by observedAt, so re-sending a batch is always safe.
export async function importStockLevels(
  store: StockStore,
  batch: readonly StockLevel[],
  budgetMs = 5_000,
  now: () => number = Date.now,
): Promise<ImportResult> {
  const deadline = now() + budgetMs;
  let processed = 0;
  for (const level of batch) {
    if (now() >= deadline) return { status: "partial", processed, reason: "time-budget" };
    await store.upsertIfNewer(level);
    processed++;
  }
  return { status: "complete", processed };
}
```

实现就是一个循环。没有作业表，没有检查点，也没有恢复代码，因为接口把这些关注点推给了调用者：如果结果是部分的，就把剩下的再发送一次。幂等的写入让这样做是安全的，就像一个[幂等键](../幂等键/)让一次重试的付款是安全的一样。

```typescript
export async function syncWarehouse(
  store: StockStore,
  levels: readonly StockLevel[],
): Promise<number> {
  let remaining = levels;
  let total = 0;
  for (let attempt = 0; remaining.length > 0; attempt++) {
    if (attempt >= 20) throw new Error(`Stock import stalled with ${remaining.length} levels left`);
    const result = await importStockLevels(store, remaining);
    total += result.processed;
    remaining = remaining.slice(result.processed);
  }
  return total;
}
```

这是穿上现代服装的 `EINTR` 交易。服务团队在几天而不是几周之内就完成了发布，仓库集成开始流转，而真实的使用可以表明，那个“正确的东西”的版本是否真的值得构建。代价也是看得见的：每一个客户端都需要一个像 `syncWarehouse` 这样的循环，而一个忽略 `"partial"` 的客户端会悄悄地丢失数据。如果有三个内部客户端，这项代价微不足道。如果有三百个外部合作伙伴，那就不是了，这时一个库或者那个“正确的东西”的接口就开始物有所值了。

## 何时使用

- 你正在进入一个尽早可用比完整更重要的领域，并且你预期会不断迭代。
- 你的用户是开发者或运维人员，他们能够吸收一些接口上的复杂性，来换取一个现在就能用的东西。
- 实现必须在许多环境（设备、平台、运行时）中运行，而一个小巧的、可移植的核心可以走得更远。
- 你还不确定正确的东西是什么，而一个简单的版本会教会你。
- 粗糙的边缘是可以恢复的：一个部分的结果、一次重试、一个手工步骤，而不是损失金钱或伤害他人。

## 何时不使用

- 正确性上的失败是危险的或不可逆的：医疗设备、财务账本、安全系统、安全边界。
- 接口将会被冻结很长时间（一个公共协议、一种文件格式、一个被广泛使用的 SDK），所以你交给调用者的复杂性会被支付上百万次。
- 你的用户没有能力处理你推给他们的复杂性，他们会把它当作缺陷来体验。
- 一致性本身就是产品，例如一种查询语言或一个类型系统，在那里每一个例外都会成倍地增加困惑。
- 你用这个说法来掩饰马虎。Gabriel 明确指出，“最初的病毒必须基本上是好的”。

## 应用该原则

决定你要交易哪些品质，并把这个决定写下来。“我们返回部分的结果，而不是保证完成”是一个设计选择；“导入有时会停下来”则是一份等着发生的缺陷报告。

让核心对它所声称的东西保持正确。更差即更好容忍不完整和不一致；它不容忍一个悄悄撒谎的系统。在示例中，结果类型诚实地说明了部分完成的工作。

让被推出去的复杂性易于处理。如果调用者必须重试，就让操作是幂等的。如果调用者必须检查一个状态，就使用一个强制进行检查的类型。一个[结果类型](../结果类型/)或可辨识联合，可以把一个容易被忽略的错误码变成编译器会提醒人们注意的东西。

规划改进的路径。这篇文章乐观的弧线以系统“被改进到几乎就是正确的东西的地步”结束。只有当简单的设计留出了成长的空间时，这才会发生。[行走的骨架](../行走骨架/)是适合这一点的形态：端到端、单薄，并且准备好被加厚。

随着受众的增长重新审视。在十个用户时廉价的交易，在一万个用户时可能会很昂贵。留意每一个客户端都在编写同样的变通办法的那一刻，并把那份工作移回实现之中。

## 误用与局限

这条原则描述的是什么往往会*胜出*，而不是什么是*好的*。Gabriel 自己的矛盾心态是一个有用的向导。许多更差即更好的成功都留下了长长的代价尾巴：C 不加检查的内存访问、shell 的引号规则，以及早期没有安全性的网络协议，都广泛地传播开来，然后花了几十年的努力去修补。存活与质量是两回事。

它也很容易被误读为“发布垃圾”。这篇文章假定的是一个从根本上健全、在可观察行为上正确的简单设计。一个内部复杂、使用起来也复杂的系统并不是更差即更好；它只是更差。

不要把它与回避设计混为一谈。新泽西的设计者们对复杂性应当住在哪里做出了一个有意的选择。相反的错误，即在发布之前试图把一切都做对，是[大量前期设计](../大型预先设计/)，而它姗姗来迟、臃肿不堪的结果，接近于 Fred Brooks 所说的[第二系统效应](../第二系统效应/)。

最后，这种交易与[最小惊讶原则](../最小惊讶原则/)相互影响。由简单的实现带来的接口怪癖可能会让用户吃惊。你可以接受一些惊讶，但要把它算作一项真实的代价。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 发布得更早，在需求仍在被发现时就到达用户手中 | 把复杂性推给了每一个调用者或用户 |
| 小巧的实现容易移植、审查和维护 | 一旦被广泛采用，接口的怪癖就会成为永久性的 |
| 早期的采用带来了反馈和贡献者 | 不完整可能会被误认为不正确，从而侵蚀信任 |
| 避免了正确的东西姗姗来迟、过度构建的失败 | 早期捷径的长期代价可能远远超过所节省的 |
| 留出了学习“正确”究竟意味着什么的空间 | 可能成为粗心大意的借口 |

核心矛盾在于时间与复杂性的分配之间。更差即更好通过让实现保持小巧来赢得时间，并让用户为被省略的部分东西买单。当用户很少、能力很强、并且捷径是可逆的时候，这是一笔好交易；当接口将被冻结、受众广泛或者失败模式很严重时，这是一笔坏交易。明明白白地进行这笔交易，说出你交易了什么，并计划在系统赢得了它的位置之后，把复杂性移回内部。

## 相关模式

- [保持简单](../保持简单/)：对简单性的一般偏好；更差即更好特别地偏爱简单的实现，而不是简单的接口。
- [加尔定律](../加尔定律/)：解释了为什么从简单开始是有效的；复杂的可工作系统是从简单的可工作系统成长而来的。
- [最小可行产品](../最小可行产品/)：一种以最小的努力进行学习的产品技术，常常以更差即更好的精神构建。
- [你不会需要它](../你不会需要它/)：推迟投机性的特性；更差即更好还接受你所构建的特性中存在粗糙的边缘。
- [第二系统效应](../第二系统效应/)：更差即更好所警告的那种过度构建的后续系统。
- [大量前期设计](../大型预先设计/)：试图在任何东西发布之前就把正确的东西完全规定好的反模式。
- [行走的骨架](../行走骨架/)：一个单薄的、可工作的、端到端的系统，可以朝着正确的东西逐步改进。
- [最小惊讶原则](../最小惊讶原则/)：更差即更好明知故犯地接受的接口代价。

## 参考文献与延伸阅读

- Richard P. Gabriel，“Lisp: Good News, Bad News, How to Win Big”，为 EuroPAL 准备的主题演讲，1990 年发表；重新刊登于 *AI Expert*，1991 年。摘录“The Rise of Worse is Better”：<https://www.dreamsongs.com/RiseOfWorseIsBetter.html>
- Richard P. Gabriel，“Worse Is Better”，dreamsongs.com。作者对这篇文章及其反驳的历史的叙述。<https://www.dreamsongs.com/WorseIsBetter.html>
- Nickieben Bourbaki（Richard P. Gabriel），“Worse Is Better Is Worse”，1991–1992 年。<https://www.dreamsongs.com/Files/worse-is-worse.pdf>
- Richard P. Gabriel，“Is Worse Really Better?”，*Journal of Object-Oriented Programming*，1992 年。<https://www.dreamsongs.com/Files/IsWorseReallyBetter.pdf>
- Richard P. Gabriel，*Patterns of Software: Tales from the Software Community*，Oxford University Press，1996 年。<https://www.dreamsongs.com/Files/PatternsOfSoftware.pdf>
- Frederick P. Brooks Jr.，*The Mythical Man-Month: Essays on Software Engineering*，纪念版，Addison-Wesley，1995 年。关于第二系统效应，即相反的失败。
- Eric S. Raymond，*The Art of Unix Programming*，Addison-Wesley，2003 年。对 Gabriel 所说的新泽西风格的 Unix 设计传统的一份同情性的叙述。
- Wikipedia，“Worse is better”。<https://en.wikipedia.org/wiki/Worse_is_better>
