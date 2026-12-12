---
title: 用户故事
slug: 用户故事
category: organizational
kind: pattern
summary: 从想要某一小块功能的那个人的角度描述它，作为一场对话的占位符以及一组可以检验的验收标准。
aliases:
  - 故事
  - 敏捷用户故事
  - Story
  - Agile user story
tags:
  - agile
  - requirements
  - planning
  - extreme-programming
related:
  - 完成的定义
  - 行为驱动开发
  - 假定-当-那么
  - 行走骨架
  - 最小可行产品
  - 探针
  - 跨职能团队
  - 大型预先设计
---
# 用户故事

## 概要

用户故事是对一个用户想要的某样东西的简短描述，用他们的语言写成，小到可以在几天之内完成。它是有意不完整的：卡片是一个提醒，提醒人们进行一场对话，而那场对话所产生的细节会被记录为验收标准，告诉每一个人这个故事什么时候算完成。故事用一连串小的、有价值的、可以检验的切片，取代了庞大的需求文档。

## 别名

故事（story）；敏捷用户故事（agile user story）。团队常常会说“工单”或“卡片”，尽管问题跟踪系统中的一张工单只是容器，而不是故事本身。

## 意图

让需求聚焦于一个真实的人所得到的价值，把工作拆分为每一个都能交付某样可用东西的切片，并把一个需求的细节从一份文档转移到需要它的人与构建它的人之间的一场对话中。

## 问题

一家连锁杂货店希望顾客在网上下单，然后到店自提。产品经理写了一份 40 页的规格说明：自提时段、替换商品、通知、支付预授权、员工拣货界面、停车位签到。工程团队把它估算为一个五个月的项目。三个月之后，团队有了一个漂亮的时段预订引擎，却没有任何顾客可以使用的东西。规格说明中写着“系统应允许顾客选择一个自提时间窗口”，但没有人问过一家门店能为多少个窗口安排人手，所以这个引擎支持 15 分钟的窗口，而门店根本无法兑现。这份文档在错误的事情上很精确，而在正确的事情上却一言不发。

更深层次的问题是结构性的。一份预先写好的规格说明会在任何人学到任何东西之前就把猜测冻结起来。它是按照系统组件组织的，所以它的任何一个切片单独拿出来都不值得发布。而且它会鼓励构建者去实现这些文字，而不是去理解需求，因为了解需求的那个人交出了一份文档就走开了。

## 背景与制约因素

- **只有当某样东西发布时，价值才会到来。** 一个构建了一半的组件不会给用户任何东西；一个薄的端到端切片今天就能给他们某样东西，并给你带来反馈。
- **书面文字是一个有损的通道。** 对一个需求最丰富的理解存在于用户和领域专家的头脑中，而通过对话和例子来传递它的效果最好。
- **计划需要单位。** 团队仍然必须进行估算、确定优先级并跟踪进展，所以他们需要足够小、足够相似、可以相互比较的工作单位。
- **“完成”必须是可以检查的。** 没有商定好的标准，“完成”就意味着“开发者停止了打字”。
- **有些细节必须被保留下来。** 受监管的规则、边界情况以及在对话中作出的决定需要被写在某个地方，否则这场对话就丢失了。
- **小的切片需要付出协调的成本。** 把工作拆分得很细会产生更多需要管理的条目，而对于以组件来思考的工程师来说，有些切片会让人感觉很人为。

## 解决方案

把每一个需求表达为一个由三个部分组成的用户故事，Ron Jeffries 把它们命名为“三个 C”：

- **卡片（Card）**：一句简短的陈述，常常采用这样的模板：“作为一个*角色*，我想要*能力*，以便*收益*。”这个模板是一个提示，而不是一条法律；它的作用是说出谁受益以及为什么。
- **对话（Conversation）**：产品负责人、开发者、测试人员以及最好还有真实的用户之间的讨论，细节是在故事被构建之前不久的这场讨论中敲定的。
- **确认（Confirmation）**：验收标准，最好是具体的例子，它们决定这个故事是否完成了。以例子的形式写成时，它们会很自然地变成自动化的[验收测试](https://en.wikipedia.org/wiki/Acceptance_testing)。

好的故事满足 Bill Wake 的 INVEST 清单：**独立的**（Independent，可以按照任意顺序构建）、**可协商的**（Negotiable，细节在对话之前都是开放的）、**有价值的**（Valuable，团队之外有人关心它）、**可估算的**（Estimable，团队对它的理解足以评估其规模）、**小的**（Small，可以宽松地装进一个迭代，通常是几天的工作），以及**可测试的**（Testable，你可以写出确认部分）。

参与者有：

- **客户或产品负责人**：拥有待办事项列表，并决定什么是有价值的以及按照什么顺序进行。
- **交付团队**：提出问题、拆分故事、进行估算和构建的开发者、测试人员和设计师。一个[跨职能团队](../跨职能团队/)可以端到端地完成一个故事，而无需把它移交出去。
- **待办事项列表**：一份有序的故事列表，顶部的最为详细，越往下越粗略（大的、尚未拆分的故事通常被称为史诗）。
- **验收标准**：确认这个故事的、商定好的例子，并对照团队的[完成的定义](../完成的定义/)来检查适用于每一个故事的质量标准。

核心的动作是拆分。当一个故事太大时，沿着用户的路径而不是沿着架构来拆分它：“在门店自提一个订单”变成了“从一份固定的每日列表中预订一个自提时段”，然后是“在订单准备好时收到一条短信”，再然后是“在停车场签到”。每一个切片都贯穿了用户界面、逻辑和数据，所以每一个都可以发布。

## 结构

```mermaid
flowchart LR
    Need[User need] --> Card["Card: As a role, I want X, so that Y"]
    Card --> Backlog[(Ordered backlog)]
    Backlog -->|top of backlog| Conv[Conversation: product, dev, test]
    Conv --> Split{Too big?}
    Split -->|yes| Card
    Split -->|no| Crit[Confirmation: acceptance criteria as examples]
    Crit --> Build[Build and automate checks]
    Build --> Done{Criteria pass and Definition of Done met?}
    Done -->|yes| Ship[Ship and gather feedback]
    Ship --> Need
```

一个需求变成了一张卡片，并进入待办事项列表。当它上升到顶部时，团队进行那场对话，如果它太大就拆分它，并就具体的例子达成一致。这些例子变成了自动化的测试，故事会一直被构建，直到测试通过并满足完成的定义为止，而发布它会产生反馈，进而创造出新的需求。这个循环在设计上就是很短的：以天计，而不是以月计。

## 示例

故事存在于人们的头脑中和卡片上，但它们的确认部分可以存在于代码中。这个示例展示了一个团队实际上可能会用 TypeScript 编写的两样东西：一个小的类型化模型，带有一个在待办事项梳理期间标记出常见 INVEST 问题的检查器；以及一个故事的验收标准，被写成了可执行的测试。

```typescript
export interface AcceptanceCriterion {
  given: string;
  when: string;
  then: string;
}

export interface UserStory {
  id: string;
  role: string;
  capability: string;
  benefit: string;
  estimatePoints?: number;
  dependsOn: string[];
  criteria: AcceptanceCriterion[];
}

export interface StoryWarning {
  storyId: string;
  letter: "I" | "N" | "V" | "E" | "S" | "T";
  message: string;
}

const TECHNICAL_ROLES = /^(developer|system|database|backend|api)$/i;
const IMPLEMENTATION_WORDS = /\b(table|endpoint|microservice|refactor|kafka|redis|schema)\b/i;

export function lintStory(story: UserStory, maxPoints = 8): StoryWarning[] {
  const warnings: StoryWarning[] = [];
  const warn = (letter: StoryWarning["letter"], message: string) =>
    warnings.push({ storyId: story.id, letter, message });

  if (story.dependsOn.length > 0) {
    warn("I", `depends on ${story.dependsOn.join(", ")}; consider reordering or merging`);
  }
  if (IMPLEMENTATION_WORDS.test(story.capability)) {
    warn("N", "capability names an implementation; describe the user's need instead");
  }
  if (TECHNICAL_ROLES.test(story.role.trim()) || story.benefit.trim() === "") {
    warn("V", "no user-facing role or benefit; who outside the team cares?");
  }
  if (story.estimatePoints === undefined) {
    warn("E", "not estimated; the team may need a conversation or a spike first");
  } else if (story.estimatePoints > maxPoints) {
    warn("S", `${story.estimatePoints} points exceeds ${maxPoints}; split along the user's path`);
  }
  if (story.criteria.length === 0) {
    warn("T", "no acceptance criteria; agree on concrete examples before starting");
  }
  return warnings;
}

export function describe(story: UserStory): string {
  return `As a ${story.role}, I want ${story.capability}, so that ${story.benefit}.`;
}
```

在梳理期间，团队对待办事项列表的顶部运行这个检查器。它是一个对话的开场白，而不是一道关卡：

```typescript
const backlog: UserStory[] = [
  {
    id: "PICK-12",
    role: "shopper",
    capability: "to choose a pickup slot from today's available windows",
    benefit: "I can collect my groceries on my way home from work",
    estimatePoints: 3,
    dependsOn: [],
    criteria: [
      {
        given: "the store offers 17:00-18:00 with 2 of 20 slots left",
        when: "I open the pickup page at 15:30",
        then: "I see 17:00-18:00 marked as 'almost full'",
      },
      {
        given: "the 17:00-18:00 window has 0 slots left",
        when: "I open the pickup page",
        then: "the window is shown but cannot be selected",
      },
    ],
  },
  {
    id: "PICK-13",
    role: "backend",
    capability: "a slots table with a Redis cache",
    benefit: "",
    dependsOn: ["PICK-12"],
    criteria: [],
  },
];

for (const story of backlog) {
  for (const w of lintStory(story)) console.log(`${w.storyId} [${w.letter}] ${w.message}`);
}
// PICK-13 [I] depends on PICK-12; consider reordering or merging
// PICK-13 [N] capability names an implementation; describe the user's need instead
// PICK-13 [V] no user-facing role or benefit; who outside the team cares?
// PICK-13 [E] not estimated; the team may need a conversation or a spike first
// PICK-13 [T] no acceptance criteria; agree on concrete examples before starting
```

PICK-13 是一个穿着故事外衣的技术任务。修复的方法是把它并入 PICK-12，后者的切片本来就需要一个存储时段的地方。

然后，PICK-12 的确认部分就变成了可执行的。对话中的每一个例子都使用相同的措辞对应于一个测试，并使用 Node 内置的测试运行器：

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";

interface PickupWindow { start: string; end: string; capacity: number; booked: number }
interface WindowView { label: string; status: "open" | "almost-full" | "full"; selectable: boolean }

export function presentWindows(windows: PickupWindow[], almostFullBelow = 3): WindowView[] {
  return windows.map((w) => {
    const left = w.capacity - w.booked;
    const status = left <= 0 ? "full" : left < almostFullBelow ? "almost-full" : "open";
    return { label: `${w.start}-${w.end}`, status, selectable: left > 0 };
  });
}

test("PICK-12: a window with 2 of 20 slots left is marked almost full", () => {
  const [view] = presentWindows([{ start: "17:00", end: "18:00", capacity: 20, booked: 18 }]);
  assert.equal(view.status, "almost-full");
  assert.equal(view.selectable, true);
});

test("PICK-12: a full window is shown but cannot be selected", () => {
  const [view] = presentWindows([{ start: "17:00", end: "18:00", capacity: 20, booked: 20 }]);
  assert.deepEqual(view, { label: "17:00-18:00", status: "full", selectable: false });
});
```

测试的名称引用了故事 ID 和例子，所以一次失败的构建会直接指回产生这条规则的那场对话。实践[行为驱动开发](../行为驱动开发/)的团队会更进一步，使用产品负责人能够阅读的[假定-当-那么](../假定-当-那么/)场景。

## 何时使用

- 团队以迭代的方式交付，并且能够每一两个星期发布或演示一些小的增量。
- 需求是不确定的，或者会随着用户看到可以工作的软件而发生变化。
- 了解需求的人可以与构建它的人交谈，至少是定期地交谈。
- 你需要一些工作单位来确定优先级和进行预测，并且你希望这些单位对业务来说是有意义的。
- 你希望验收测试可以追溯到一个被陈述出来的用户需求。

## 何时不使用

- 这项工作确实是纯技术性的，没有任何用户可见的影响，例如升级一个数据库引擎。把它称为一个任务，并给它一个明确的结果；强行写成“作为一个数据库，我想要……”对谁都没有帮助。
- 需求是一条固定的外部规则，例如一项法规或一个已发布的协议，在那里规格说明已经存在，并且是不可协商的。引用它，并针对它编写验收标准。
- 没有任何了解需求的人可以参加这场对话。光有卡片太单薄了，而你会很快地构建出错误的东西。
- 这项工作是一项结果未知的研究。使用一个有时间盒的[探针](../探针/)来学到足够多的东西，以便编写故事。
- 合同要求预先有一个完整的、经过签核的范围。故事仍然可以在内部组织工作，但它们不会取代合同。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 让每一个工作单位都与一个用户和一项收益联系在一起 | 简短的卡片很容易被误认为是整个需求 |
| 小的切片可以及早发布并产生反馈 | 拆分得好是一项技能；糟糕的拆分会产生没有人能够使用的切片 |
| 对话传递了文档会丢失的隐性知识 | 依赖于能够接触到掌握这些知识的人 |
| 验收标准给出了一个共享的、可以检验的完成的定义 | 分散在许多故事中的细节很难被作为一个整体来看待 |
| 可比较的规模让计划和预测成为可能 | 团队可能会在点数上投机取巧，或者把模板当作一种仪式 |

核心矛盾在于对话与文档之间。故事押注的是，理解是通过交谈建立起来的，并通过例子得到确认，而当产品人员和工程师紧密合作、并且领域是可以学习的时候，这是可行的。当知识分散在许多利益相关方之间，当系统大到没有人能从一堆卡片中看到整体，或者当团队成员轮换、那些对话已经不复存在时，它们就会陷入困境。把故事保留为交付的单位，并添加恰好足够的持久性背景（一张故事地图、一份领域术语表、几份架构笔记）来把握全局。

## 实现要点

- **垂直地拆分。** 常见的拆分方式有：按照工作流步骤、按照业务规则、按照数据变体、先做顺利路径再做边界情况、“现在做简单版本，以后做更好的版本”。一个只交付一张数据库表的故事是一个水平切片。
- **把标准写成例子。** “正确地显示可用性”是无法检验的；“20 个中剩下 2 个时显示几乎已满”则是一个测试。
- **及时地梳理。** 提前一两个星期把待办事项列表的顶部细化。把底部也细化，就是用便利贴来做[大型预先设计](../大型预先设计/)。
- **为故事绘制地图。** Jeff Patton 的故事地图把故事排列在一段用户旅程的各个步骤之下，这找回了一份扁平的待办事项列表所丢失的全局视图，并帮助挑选出一个端到端可以工作的首次发布，很像一个[行走骨架](../行走骨架/)。
- **不要过度信任模板。** “作为一个用户，我想要一个按钮”通过了模板，却什么也没有说。说出一个具体的角色和一项真实的收益。
- **一起进行估算。** 诸如[计划扑克](https://en.wikipedia.org/wiki/Planning_poker)之类的相对规模估算技术之所以有用，主要是因为分歧会及早地暴露出误解。

## 已知应用

- 极限编程在 20 世纪 90 年代后期把故事引入为它的计划单位，Kent Beck 的 *Extreme Programming Explained* 对它们进行了描述。
- Scrum 团队非常普遍地把产品待办事项列表中的条目表达为故事，尽管 Scrum 指南本身并不要求这种格式。
- 诸如 Jira 和 Azure DevOps 之类的问题跟踪系统把“故事”作为一种内置的工作项类型提供。
- Cucumber 和 SpecFlow 风格的工具把一个故事的确认部分变成了可执行的场景。

## 相关模式

- [完成的定义](../完成的定义/)：适用于每一个故事的质量标准，补充了每一个故事自己的验收标准。
- [行为驱动开发](../行为驱动开发/)：把确认部分发展为一份共享的、可执行的规格说明。
- [假定-当-那么](../假定-当-那么/)：编写一个故事的验收标准的一种常见格式。
- [探针](../探针/)：一项有时间盒的调查，它产生足够多的知识来编写和估算故事。
- [行走骨架](../行走骨架/)：第一个薄的端到端切片，常常是一个新产品的头几个故事。
- [最小可行产品](../最小可行产品/)：为了在真实的用户身上检验一个业务假设而选出的一组故事。
- [跨职能团队](../跨职能团队/)：能够把一个垂直的故事从想法带到生产环境的团队形态。
- [大型预先设计](../大型预先设计/)：故事所要反对的方法。

## 参考文献与延伸阅读

- Mike Cohn，*User Stories Applied: For Agile Software Development*，Addison-Wesley，2004 年。关于编写、拆分和估算故事的标准书籍。<https://www.mountaingoatsoftware.com/books/user-stories-applied>
- Kent Beck 和 Cynthia Andres，*Extreme Programming Explained: Embrace Change*，第 2 版，Addison-Wesley，2004 年。
- Ron Jeffries，“Essential XP: Card, Conversation, Confirmation”，2001 年。<https://ronjeffries.com/xprog/articles/expcardconversationconfirmation/>
- Bill Wake，“INVEST in Good Stories, and SMART Tasks”，XP123，2003 年。
- Jeff Patton，*User Story Mapping: Discover the Whole Story, Build the Right Product*，O'Reilly Media，2014 年。
- Martin Fowler，“UserStory”，martinfowler.com。<https://martinfowler.com/bliki/UserStory.html>
- Gojko Adzic，*Specification by Example*，Manning，2011 年。
- Wikipedia，“User story”。<https://en.wikipedia.org/wiki/User_story>
