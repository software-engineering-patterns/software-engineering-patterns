---
title: 金锤子
slug: 金锤子
category: anti-patterns
kind: anti-pattern
summary: 一个熟悉的工具或技术被应用于每一个问题，而不管它是否合适，因为团队对它很熟悉，并且以前用它取得过成功。
aliases:
  - 金锤
  - 工具定律
  - 马斯洛之锤
  - Law of the instrument
  - Maslow's hammer
tags:
  - technology-choice
  - cognitive-bias
  - architecture
  - team-practices
related:
  - 非我发明
  - 货物崇拜编程
  - 供应商锁定
  - 重新发明轮子
  - 内部平台效应
  - 船锚
  - 探针
  - 架构决策记录
---
# 金锤子

## 概要

金锤是一个团队无论面对什么工作都会伸手去拿的工具。它曾经出色地发挥过作用，每个人都了解它，于是它成了每一个新问题的答案：同时充当队列、缓存和搜索引擎的关系型数据库；用于一个静态页面的框架；用于解析一种文件格式的正则表达式。这个工具通常是好的。反模式在于那种条件反射，它跳过了“这个问题需要什么？”这个问题。

## 别名

这个想法早于软件就已出现。Abraham Kaplan 在 *The Conduct of Inquiry*（1964 年）中把它称为“工具定律”（the law of the instrument），而 Abraham Maslow 在 *The Psychology of Science*（1966 年）中给出了它最常被引用的形式：“如果你拥有的唯一工具是一把锤子，那么把一切都当作钉子来对待是很有诱惑力的。”这就是为什么你还会听到“马斯洛之锤”（Maslow's hammer）的说法。Brown 等人在 *AntiPatterns*（1998 年）中把金锤这个名称带入了软件反模式的词汇之中。其背后的[认知偏差](https://en.wikipedia.org/wiki/Cognitive_bias)在 Wikipedia 上以[工具定律](https://en.wikipedia.org/wiki/Law_of_the_instrument)为题进行了描述。

## 症状

- **对不同的问题给出同样的答案。** 每一次设计讨论都以同样的技术告终，而替代方案没有被写下来，更不用说被评估了。
- **为了适应工具而扭曲需求。** “我们无法支持那个查询，数据库在这方面做得不好”，而这个需求是正当的，其他工具也能轻松地处理它。
- **英雄式的变通方法。** 存在着大量的代码，为的是让工具去做一些它并非为此而设计的事情：在一张关系型数据表之上手工构建的作业调度器，用 `LIKE` 查询构建起来的搜索引擎，编码在构建工具配置中的状态机。
- **深而窄的专业知识。** 团队对一个产品了如指掌，却几乎没有接触过其他任何东西。招聘时按名字筛选这个产品的经验。
- **以供应商或框架作为身份。** 团队通过它的工具来描述自己（“我们是一家 Kafka 公司”），而不是通过它所解决的问题。
- **边缘处的性能和正确性问题。** 工具对常见的情况有效，而对那些它从来就不打算处理的情况则失败得很惨。

## 成因

- **过去的成功。** 一个解决了困难问题的工具赢得了信任，而信任变成了习惯。Brown 等人恰恰指出了这一点：一个在一种技术上投入了大量资金并变得精通它的团队，会把它应用于所有地方。
- **沉没的投资。** 许可证、培训和内部工具让熟悉的工具感觉像是免费的，而其他任何东西都感觉很昂贵。这与[沉没成本](https://en.wikipedia.org/wiki/Sunk_cost)谬误有重叠。
- **舒适感与身份认同。** 学习一个新工具意味着在同事面前重新成为一个初学者。
- **组织的激励机制。** 一个以其平台的采用率来衡量的平台团队，会为每一种用例推广它。
- **缺乏接触。** 如果你从未见过列式存储、消息代理或解析器生成器，你就无法辨认出它所解决的问题。
- **营销和炒作。** 一个时髦的工具在任何人检查它是否合适之前就成了默认选择，这逐渐演变成了[货物崇拜编程](../货物崇拜编程/)。

## 后果

- **偶然复杂性。** 让一个工具去做它并非为此而构建的事情的代码，比使用正确工具的代码更庞大、更缓慢、更脆弱。
- **隐藏的正确性缺陷。** 工具处理的是它的设计者所设想的那些情况。你的边界情况落在了它们之外，而且常常是悄无声息的。
- **锁定。** 你用一个产品解决的问题越多，替换它就变得越难，这会导向[供应商锁定](../供应商锁定/)。
- **停滞的技能。** 团队的知识变得越来越窄，这让下一个问题看起来也像是一颗钉子。
- **错过了简单的解决方案。** 有时候正确的工具就是不用工具：一个普通的函数、一个文件、一个 cron 作业。

金锤很容易与两个邻居相混淆。[非我发明](../非我发明/)拒绝外部的工具，偏爱自己构建；金锤拒绝外部的工具，偏爱你已经拥有的那一个。它们常常同时存在，因为内部的工具会成为那把锤子。[重新发明轮子](../重新发明轮子/)构建一些已经存在的东西；而金锤常常迫使你在错误的工具之上重新发明轮子，正如示例所显示的那样。

## 示例

一个团队以擅长正则表达式而闻名。他们用正则表达式验证输入，用它路由请求，用它从日志中提取数据，大多都很成功。所以当财务部门要求从一个 CSV 导出文件中批量导入订单时，正则表达式就是显而易见的选择。

```typescript
export interface ImportedOrder {
  customer: string;
  sku: string;
  quantity: number;
  unitPriceCents: number;
  orderDate: string;
}

const HEADER = "customer,sku,quantity,unit_price,order_date";
const LINE = /^([^,]*),([A-Z0-9-]+),(\d+),(\d+)\.(\d{2}),(\d{4}-\d{2}-\d{2})$/;

export function importOrders(csv: string): ImportedOrder[] {
  const [header, ...lines] = csv.split("\n");
  if (header.trim() !== HEADER) throw new Error("Unexpected header");

  return lines.filter((line) => line.trim() !== "").map((line, i) => {
    const m = LINE.exec(line);
    if (!m) throw new Error(`Line ${i + 2} is malformed: ${line}`);
    return {
      customer: m[1],
      sku: m[2],
      quantity: Number(m[3]),
      unitPriceCents: Number(m[4]) * 100 + Number(m[5]),
      orderDate: m[6],
    };
  });
}
```

它通过了团队编写的每一个测试。然后真实的导出文件到来了：

- **`"Smith, Jane",MUG-01,2,15.00,2026-03-01`**：一个包含逗号的带引号字段，这是 CSV 格式所允许的。这一行被拒绝了。
- **Windows 的换行符。** 每一行都以 `\r` 结尾，所以最后的日期分组永远无法匹配。
- **`"Acme ""Wholesale"" Ltd"`**：一个带引号字段中的转义引号。它匹配了，而顾客名称被存储时仍然带着引号字符。
- **一个跨越两行的带引号的值**，这同样是有效的 CSV。导入把一条记录拆分成了两行损坏的数据。
- **`2026-02-30`**：完美地匹配了日期模式，却并不是一个日期。

每一次失败都得到了一个补丁，而模式膨胀成了一行无法阅读的转义字符，却仍然会遗漏一些情况。真正的问题在于，带引号的 CSV 有一套文法，记录在 [RFC 4180](https://www.rfc-editor.org/rfc/rfc4180) 之中，而一套带有带引号的、多行字段的文法需要的是一个解析器，而不是一个逐行的模式。团队在正则表达式方面真正的技能，正是他们没有注意到这一点的原因。

## 重构后的方案

治疗的方法不是禁止使用锤子。而是在问题与工具之间加入一个简短而诚实的步骤：描述问题，列出两三种候选方法，然后进行选择。对于一种有规范的文件格式，候选方法是一个经过良好测试的 CSV 库，或者一个遵循规范的小型解析器。两者都比一个正则表达式更好。下面是一个紧凑的解析器，使示例保持自成一体，并且把领域验证与解析分离开来。

```typescript
// RFC 4180 style: quoted fields, escaped quotes, CRLF or LF, embedded newlines.
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"' && field === "") {
      quoted = true;
    } else if (ch === ",") {
      row.push(field); field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field); rows.push(row); row = []; field = "";
    } else {
      field += ch;
    }
  }
  if (field !== "" || row.length > 0) { row.push(field); rows.push(row); }
  return rows.filter((r) => !(r.length === 1 && r[0] === ""));
}

function parseCents(value: string): number {
  const m = /^(\d+)(?:\.(\d{1,2}))?$/.exec(value.trim()); // a regex is the right tool here
  if (!m) throw new Error(`Invalid price: ${value}`);
  return Number(m[1]) * 100 + Number((m[2] ?? "0").padEnd(2, "0"));
}

function parseIsoDate(value: string): string {
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new Error(`Invalid date: ${value}`);
  }
  return value;
}

export function importOrders(csv: string): ImportedOrder[] {
  const [header, ...records] = parseCsv(csv);
  if (header?.join(",") !== HEADER) throw new Error("Unexpected header");

  return records.map(([customer, sku, quantity, price, date], i) => {
    if (date === undefined) throw new Error(`Record ${i + 1} has too few fields`);
    const qty = Number(quantity);
    if (!Number.isInteger(qty) || qty <= 0) throw new Error(`Record ${i + 1}: bad quantity`);
    return { customer, sku, quantity: qty, unitPriceCents: parseCents(price), orderDate: parseIsoDate(date) };
  });
}

// Usage
const sample = 'customer,sku,quantity,unit_price,order_date\r\n"Smith, Jane",MUG-01,2,15.00,2026-03-01\r\n';
console.assert(importOrders(sample)[0].customer === "Smith, Jane");
```

请注意，一个正则表达式在 `parseCents` 之中存活了下来，在那里输入确实是一个简单的规则模式。摆脱金锤并不意味着放弃一个好的工具；它意味着在合适的地方使用它。日期验证被移到了日期 API 中，它知道二月没有 30 日。每一个工具都做它所擅长的事情。

在架构层面上，同样的纪律看起来是这样的：

1. **在写下解决方案之前先写下问题。** 访问模式、一致性需求、数据量、失败模式分别是什么？
2. **至少说出两种替代方案**，包括“使用我们已有的”和“什么都不用”。把选择以及被拒绝的选项记录在一份[架构决策记录](../架构决策记录/)中。
3. **当不熟悉的选项看起来很有希望时，进行一次有时间限制的[探针](../探针/)**，使决定建立在证据而不是舒适感之上。
4. **扩大团队的接触面。** 读书小组、团队之间的轮岗以及小型的内部实验，让下一个不熟悉的问题变得可以辨认。
5. **接受一点多样性，而不是混乱。** [多语言持久化](../多语言持久化/)是“针对不同需求使用不同存储”的有意为之的版本。相反的失败，即为每一个问题引入一个新工具，也有它自己的运维成本。

## 何时使用

在一个熟悉的工具上进行标准化常常是正确的决定，只要它是一个决定：

- **运维能力有限的小团队。** 把一个数据库运行好胜过把四个数据库运行糟。一个乏味的、被充分理解的技术栈是一种真正的优势。
- **当契合度足够好、差距很小时。** 如果熟悉的工具能干净利落地处理 95% 的需求，而剩下的 5% 处理起来成本很低，那么切换很少是值得的。
- **原型和探针。** 使用你所了解的东西来快速学习；如果原型存活了下来，再重新审视这个选择。
- **有意识的平台标准化。** 一个组织可以选择一份简短的受支持技术清单来减轻运维负担，并带有一个明确的例外流程。

## 何时不使用

- **当你在编写变通代码来让工具适应时。** 那些代码就是锤子的代价，而它会不断增长。
- **当问题有一个众所周知的专门解决方案时。** 解析、搜索、调度、时区、密码学和货币运算，都是存在正确工具、而错误工具会以微妙的方式失败的领域。
- **当正确性故障出现在边缘时。** 在一个区域中反复出现的边界情况缺陷，通常意味着这个工具没有对问题进行建模。
- **当工具的局限塑造了产品时。** 如果你因为工具而对合理的需求说不，那就是工具在作出产品决定。
- **当这个选择从未被讨论过时。** 如果没有人能解释为什么这个工具适合这个问题，那它就是一种条件反射，而不是一个决定。

## 相关模式

- [非我发明](../非我发明/)：拒绝外部的解决方案，偏爱自己构建；常常助长金锤。
- [货物崇拜编程](../货物崇拜编程/)：采用工具和仪式，却不理解它们为什么有效。
- [供应商锁定](../供应商锁定/)：随着一个产品被用于一切而不断加深的依赖。
- [重新发明轮子](../重新发明轮子/)：金锤迫使你编写的变通代码。
- [内部平台效应](../内部平台效应/)：在熟悉的工具内部构建一个平台的拙劣复制品。
- [船锚](../船锚/)：一个被采用并保留下来、尽管毫无用处的工具；金锤被用得太多，而船锚根本没有被使用。
- [探针](../探针/)：在作出决定之前评估一个不熟悉的选项的低成本方式。
- [架构决策记录](../架构决策记录/)：记录被考虑过的替代方案，这让决定保持诚实。

## 参考文献与延伸阅读

- William J. Brown、Raphael C. Malveau、Hays W. McCormick III 和 Thomas J. Mowbray，*AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*，Wiley，1998 年。对金锤这一软件反模式的描述。<https://www.wiley.com/en-us/shop/general-introductory-computer-science/antipatterns-refactoring-software-architectures-and-projects-in-crisis-p-9780471197133>
- Abraham H. Maslow，*The Psychology of Science: A Reconnaissance*，Harper & Row，1966 年。锤子与钉子那句话的出处。
- Abraham Kaplan，*The Conduct of Inquiry: Methodology for Behavioral Science*，Chandler，1964 年。更早的“工具定律”。
- Y. Shafranovich，“Common Format and MIME Type for Comma-Separated Values (CSV) Files”，RFC 4180，2005 年。<https://www.rfc-editor.org/rfc/rfc4180>
- Michael T. Nygard，“Documenting Architecture Decisions”，Cognitect 博客，2011 年。关于架构决策记录的最初提议。
- Neal Ford、Mark Richards、Pramod Sadalage 和 Zhamak Dehghani，*Software Architecture: The Hard Parts*，O'Reilly，2021 年。把权衡分析作为核心的架构技能。
- Martin Fowler，“Polyglot Persistence”，martinfowler.com，2011 年。<https://martinfowler.com/bliki/PolyglotPersistence.html>
- Wikipedia，“Law of the instrument”。<https://en.wikipedia.org/wiki/Law_of_the_instrument>
