---
title: 镀金
slug: 镀金
category: anti-patterns
kind: anti-pattern
summary: 出于团队自己的主动，添加超出所要求范围的功能、润色或灵活性，越过了它能够增加价值的那个点。
aliases:
  - 镀金
  - 开发者镀金
  - 需求镀金
  - Developer Gold-Plating
  - Requirements Gold-Plating
tags:
  - scope-management
  - project-management
  - simplicity
  - product-development
related:
  - 你不会需要它
  - 过早优化
  - 大型预先设计
  - 夸夸其谈通用性
  - 完成的定义
  - 最小可行产品
  - 用户故事
  - 第二系统效应
---
# 镀金

## 概要

镀金是在一个功能满足了它的需求之后，继续在它上面工作：添加没有人要求过的额外选项、格式、设置或润色，因为开发者或团队相信顾客会喜爱它。每一项添加看起来都很慷慨，但它消耗了计划中没有包括的时间，增加了必须被测试和维护的代码，并引入了顾客从未同意过的风险。[Wikipedia 的文章](https://en.wikipedia.org/wiki/Gold_plating_(project_management))把它描述为在一个项目上工作到越过了收益递减点的程度，而诸如 PMBOK（项目管理知识体系指南）和 PRINCE2 之类的项目管理知识体系都把它视为一种糟糕的实践。

## 别名

Steve McConnell 的 *Rapid Development* 列出了两个相关的经典错误：开发者镀金，即工程师添加技术上有趣的功能；以及需求镀金，即规格说明本身要求的东西超过了产品所需要的。两者有着同一个根源：没有任何一位有权确定优先级的人真正选择过的工作。

镀金很容易与[范围蔓延](https://en.wikipedia.org/wiki/Scope_creep)相混淆。范围蔓延来自团队外部，是来自顾客或利益相关者的一连串不受控制的请求。镀金来自内部，是团队主动承担的工作。两者都在没有经过决定的情况下扩大了范围；修复它们需要不同的对话。

## 症状

- **比工单更大的拉取请求。** 用户故事说的是“把订单导出为 CSV”；而修改添加了 Excel、JSON、一个列选择器以及定时导出。
- **“既然我在那里”的工作。** 以方便而不是以任何请求作为理由的额外内容。
- **没有人配置的选项。** 满是开关的设置界面，而这些开关的值从未改变过默认值。
- **在未经验证的功能上进行润色。** 为一个还没有展示给任何一位用户的功能添加动画、主题和边界情况处理。
- **在已完成的工作上不断推迟的估算。** 这个功能已经满足了它的验收标准一个星期了，却“还没有完全准备好”。
- **演示中的意外。** 利益相关者看到了他们没有要求过的能力，他们要么不想要这些能力，要么现在认为从此以后这些都会成为标准配置。

## 成因

- **想要让人惊喜。** 开发者在意自己的工作，并想要超出期望。这种冲动是好的；没有询问就付诸行动才是问题所在。
- **对完成没有清晰的定义。** 没有明确的验收标准和一个共享的[完成的定义](../完成的定义/)，“完成”就变成了一个品味问题。
- **与顾客之间的距离。** 当开发者无法方便地询问一位产品负责人或用户时，他们就会用自己对什么会很好的猜测来填补空白。
- **技术上的好奇心。** 应用一个新的库、模式或技术，比实现朴素的需求更有趣。
- **害怕再次被要求。** “他们下个月反正会想要 JSON 的，所以我现在就加上。”这是[你不会需要它](../你不会需要它/)所反对的那种推理在功能层面上的版本。
- **隐藏的余量。** 一个估算结果很宽裕，而多出来的时间被花在了添加内容上，而不是归还给计划。
- **负担过重的规格说明。** 在需求一侧，利益相关者向规格说明中添加“有了更好”的条目，因为往一份文档里添加东西感觉是免费的。

## 后果

- **进度和成本超支。** 额外的工作从来就不在计划之中，所以其他被要求的工作要等待它。
- **更多需要维护的代码。** 每一个没有被要求的格式、选项和代码路径都需要测试、文档、安全评审和支持，永远如此，或者直到有人敢于移除它为止。
- **更多的风险。** 新功能会带来新的缺陷。一个额外的导出格式可能会泄露那个被要求的格式小心地省略掉的字段。
- **被抬高的期望。** Wikipedia 关于镀金的文章指出了最好的情况：顾客接受了这些额外的工作，然后期望在今后的每一个项目中都得到同样水平的额外内容，而价格不变。
- **被拒绝的工作。** 最坏的情况是顾客不想要这些额外的内容，或者它们与顾客计划好的某件事情相冲突，于是这些劳动就被浪费了。
- **报告中隐藏的成本。** 速度和估算变得不可靠，因为时间被花在了没有任何待办事项所反映的工作上。

## 示例

工单上写着：“财务部门需要把本月的订单下载为一个 CSV 文件以便对账。列：订单 ID、日期、顾客 ID、总额。”交回来的实现是这样的：

```typescript
type ExportFormat = "csv" | "tsv" | "json" | "ndjson" | "xlsx";
interface Order { id: string; placedAt: Date; customerId: string; customerEmail: string; totalCents: number; notes: string }

interface ExportOptions {
  format: ExportFormat;
  columns?: (keyof Order)[]; // user-selectable, defaults to every field
  dateFormat?: "iso" | "us" | "eu";
  gzip?: boolean;
  schedule?: { cron: string; recipients: string[] }; // email the export on a schedule
  theme?: "light" | "dark"; // for the xlsx header row
}

export async function exportOrders(orders: Order[], options: ExportOptions): Promise<Uint8Array> {
  const columns = options.columns ?? (Object.keys(orders[0] ?? {}) as (keyof Order)[]);
  const rows = orders.map((o) => columns.map((c) => formatValue(o[c], options.dateFormat ?? "iso")));
  switch (options.format) {
    case "csv": return encode(toDelimited(columns, rows, ","), options.gzip);
    case "tsv": return encode(toDelimited(columns, rows, "\t"), options.gzip);
    case "json": return encode(JSON.stringify(rows), options.gzip);
    case "ndjson": return encode(rows.map((r) => JSON.stringify(r)).join("\n"), options.gzip);
    case "xlsx": return buildWorkbook(columns, rows, options.theme ?? "light");
  }
}

declare function formatValue(v: unknown, style: "iso" | "us" | "eu"): string;
declare function toDelimited(header: string[], rows: string[][], sep: string): string;
declare function encode(text: string, gzip?: boolean): Promise<Uint8Array>;
declare function buildWorkbook(header: string[], rows: string[][], theme: "light" | "dark"): Promise<Uint8Array>;
```

它花了三周而不是三天。它引入了一个有着自己的安全公告的电子表格库，以及一个需要一个电子邮件服务和一个作业运行器的定时功能。最糟糕的是，默认的“所有列”导出现在包括了 `customerEmail` 和自由文本的 `notes`，这些个人数据是财务部门从未要求过的，而公司的数据保留政策规定它们绝不能离开订单系统。没有任何用户故事、任何评审者以及任何隐私评审涵盖过其中的任何部分，因为它们本来就不应该存在。

## 重构后的方案

准确地构建用户故事所要求的东西，根据验收标准验证它，发布它，然后把每一个额外的想法变成一个提案，由拥有优先级决定权的那个人来接受或拒绝。让代码保持干净和小巧，这样如果有人要求的话，添加下一种格式会很容易。

```typescript
interface Order { id: string; placedAt: Date; customerId: string; customerEmail: string; totalCents: number; notes: string }

const HEADER = ["order_id", "placed_on", "customer_id", "total"] as const;

function csvField(value: string): string {
  return /[",\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
}

// The agreed columns, and only those, so personal data cannot leak by default.
export function ordersToCsv(orders: readonly Order[]): string {
  const lines = orders.map((o) =>
    [o.id, o.placedAt.toISOString().slice(0, 10), o.customerId, (o.totalCents / 100).toFixed(2)].map(csvField).join(","),
  );
  return [HEADER.join(","), ...lines].join("\r\n") + "\r\n";
}

// Usage, mirroring the acceptance criterion.
const csv = ordersToCsv([
  { id: "A-1001", placedAt: new Date("2026-11-03T10:15:00Z"), customerId: "C-77", customerEmail: "pat@example.com", totalCents: 4_250, notes: "leave at door" },
]);
console.assert(csv === "order_id,placed_on,customer_id,total\r\nA-1001,2026-11-03,C-77,42.50\r\n");
```

二十行代码，一个测试，一天之内发布。开发者的其他想法作为想法仍然是有价值的，所以它们变成了待办事项：“财务部门可能想要一个每月定时的导出”以及“JSON 对数据团队会有帮助吗？”产品负责人询问了财务部门，他们说定时导出每个月能为他们节省一个小时，而没有人需要 JSON。一个功能被有意地构建了出来；另外四个则根本没有被构建。

防止镀金的习惯：

1. **在开始之前写下验收标准**，最好以示例的形式，并在它们通过时停下来。一个带有具体标准的[用户故事](../用户故事/)让“完成”变得可以测试。
2. **就一个[完成的定义](../完成的定义/)达成一致**，它涵盖质量（测试、评审、文档），使团队不会把完成与添加混为一谈。
3. **记录想法，而不是构建它们。** 在待办事项列表中写一条简短的备注只需要一分钟，它能保留这个想法，而不必花掉一个星期。
4. **小规模地发布并询问。** 一个[最小可行产品](../最小可行产品/)或一个单薄的第一版能获得真实的反馈，它对于下一个功能的指导作用远胜于一个猜测。
5. **把余量归还给计划。** 如果一项任务提前完成了，就说出来；下一个优先事项是对这段时间的一种比没有被要求的润色更好的利用。
6. **既评审正确性，也评审范围。** 在[代码评审](../代码评审/)中，“这是用户故事的一部分吗？”是一个合理的问题。

## 何时使用

做得比最低限度更多，有时候是一个有意为之的、健康的选择，只要它是一个选择而不是一个习惯：

- **用户直接体验到的质量。** 无障碍性、清晰的错误消息和合理的默认值是把工作做好的一部分，即使工单忘了提到它们。把它们放进完成的定义之中，使它们不再是额外的内容。
- **当场就达成一致的、便宜的、低风险的改进。** 如果一个五分钟的添加显然有帮助，那么与产品负责人简短地说一句，就能把镀金变成一个决定。
- **有时间限制并被明确标注的探索。** 黑客日和创新时间明确地为没有人要求的想法提供了资金。
- **产品探索。** 有些额外内容是实验，例如一个藏在开关之后、发布给一小群人以检验一个假设的功能。那是有预算的学习，而不是镀金。
- **没有顾客约束的手艺工作。** 个人项目和学习练习是为了润色本身而进行润色的好地方。

## 何时不使用

- **当存在固定的范围、预算或截止日期时。** 计划外的工作会占用计划内工作的时间。
- **当额外的内容触及敏感数据、安全或合规时。** 未经评审的功能就是未经评审的风险。
- **当没有人询问过用户时。** 你对什么会让他们惊喜的猜测是一个假设；在构建它之前先检验它。
- **当这项添加会带来长期的维护时。** 新的格式、集成和设置会在这份劳动被遗忘很久之后仍然存在。
- **当核心需求还不够牢靠时。** 在一个还不能完全正常工作的功能上进行润色是一种浪费。

## 相关模式

- [你不会需要它](../你不会需要它/)：在代码层面上最直接地对抗镀金的 XP 原则。
- [过早优化](../过早优化/)：没有被要求的速度；镀金是没有被要求的功能和润色。两者都把精力花在了没有人选择的价值上。
- [大型预先设计](../大型预先设计/)：为每一个预期的需求进行设计，是设计阶段的镀金。
- [夸夸其谈通用性](../夸夸其谈通用性/)：没有人需要的可扩展性所留下的代码异味。
- [完成的定义](../完成的定义/)：一个让“完成”变得明确的共享标准。
- [最小可行产品](../最小可行产品/)：有意为之的反面，构建能够检验一个想法的最少的东西。
- [用户故事](../用户故事/)：一种其验收标准标明了在哪里停下来的需求格式。
- [第二系统效应](../第二系统效应/)：Brooks 的观察，即第二个系统往往会因为塞进了每一个被推迟的想法而负担过重，这是一整个产品规模上的镀金。

## 参考文献与延伸阅读

- Steve McConnell，*Rapid Development: Taming Wild Software Schedules*，Microsoft Press，1996 年。把开发者镀金和需求镀金列为经典错误。
- Project Management Institute，*A Guide to the Project Management Body of Knowledge (PMBOK Guide)*，Project Management Institute。范围管理的标准参考，镀金正是依据它来评判的。
- Kent Beck，*Extreme Programming Explained: Embrace Change*，Addison-Wesley，1999 年。“你不会需要它”这一纪律的出处。
- Martin Fowler，“Yagni”，martinfowler.com，2015 年。区分了构建、延迟以及承载不需要的功能的成本。<https://martinfowler.com/bliki/Yagni.html>
- Frederick P. Brooks Jr.，*The Mythical Man-Month: Essays on Software Engineering*，纪念版，Addison-Wesley，1995 年。
- Eric Ries，*The Lean Startup*，Crown Business，2011 年。构建为了解顾客想要什么所需的最少的东西。
- Wikipedia，“Gold plating (project management)”。<https://en.wikipedia.org/wiki/Gold_plating_(project_management)>
- Wikipedia，“Scope creep”。<https://en.wikipedia.org/wiki/Scope_creep>
- Wikipedia，“Feature creep”。<https://en.wikipedia.org/wiki/Feature_creep>
