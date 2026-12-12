---
title: 魔法数字
slug: 魔法数字
category: code-smells
kind: code-smell
summary: 代码中一个未经解释的数字字面量，读者必须去猜测它的含义、来源以及它与其他值之间的关系。
aliases:
  - 魔法数字
  - 魔数
  - 魔法字面量
  - 未命名的数值常量
  - Magic Literal
  - Unnamed Numerical Constant
tags:
  - readability
  - maintainability
  - refactoring
  - code-quality
related:
  - 以字面常量取代魔法值
  - 硬编码
  - 基本类型偏执
  - 神秘命名
  - 重复代码
  - 霰弹式修改
  - 值对象
  - 提炼变量
---
# 魔法数字

## 概要

[魔法数字](https://en.wikipedia.org/wiki/Magic_number_(programming))是一个没有名称或解释就出现在代码中的数字字面量：`if (attempts > 3)`、`price * 0.0825`、`setTimeout(poll, 86400000)`。计算机并不在乎，但每一位人类读者都必须弄清楚这个数字是什么意思、它从何而来，以及别处的同一个数字是否是同一个概念。用一个命名良好的[常量](https://en.wikipedia.org/wiki/Constant_(computer_programming))，或者用一个更丰富的类型来取代它，使代码说出它的含义，而这个值只住在一个地方。同样的道理也适用于诸如状态代码和角色名称之类的“魔法字符串”；Fowler 用于治愈它的重构手法之所以叫作 Replace Magic Literal，正是这个原因。

## 症状

- 除了 0、1 以及明显的单位值之外的字面量出现在条件和算术之中：`0.2`、`7`、`1440`、`4096`。
- 同一个字面量出现在好几个文件之中，而你无法判断每一次出现是否意味着同一件事。这个 `30` 是以天为单位的试用期长度，以分钟为单位的会话超时，还是每页的条目数？
- 数字旁边的一条注释解释了它：`// 15 minutes`。这条注释是一个想要冒出来的名称。
- 两个字面量暗中相互关联（一个地方写的是 `60 * 60 * 24`，另一个地方写的是 `86400`），而只有一个得到了更新。
- 一次代码评审问道“这个数字是从哪里来的？”，而没有人知道。
- lint 工具会标记它：ESLint 的 `no-magic-numbers` 规则（以及它在 typescript-eslint 中的扩展）会报告允许列表之外的数字字面量。

## 危害

**它隐藏了意图。** 对于任何还不了解这个领域的人来说，`if (score < 580)` 毫无意义。`if (score < SUBPRIME_CREDIT_SCORE_CUTOFF)` 能够自我解释，并给了读者一个可以搜索、可以拿去询问业务部门的词语。

**它招来不一致的修改。** 当一个税率、一个重试上限或一个超时时间发生变化时，有人会搜索这个字面量，并编辑他们找到的那些出现之处。他们也会编辑那些碰巧共享这个值、但意味着别的东西的出现之处，并会遗漏那些写法不同的出现之处（`0.25` 与 `25 / 100`）。那是带着一个搜索框的[霰弹式修改](../霰弹式修改/)，而它会产生能通过修改之前编写的每一个测试的缺陷。

**它隐藏了单位。** 一个传给超时函数的裸露的 `5000`，可能是毫秒，也可能是秒。单位混淆是软件中代价最高昂的缺陷类别之一，而一个魔法数字没有给读者任何可以对照检查的东西。

**它把巧合与含义混为一谈。** 两条都使用 `30` 的独立规则看起来是相关的，而实际上并不相关；两条本应始终一致的规则，当其中一条被误写为 `29` 时，看起来却毫不相关。

**它阻碍了测试和调优。** 一个埋在表达式之中的阈值无法被一个测试所引用，并且不读完整个函数去找到它就无法调整它。

## 成因

- **在含义还在你脑子里时编写代码。** 当你敲下 0.0825 时，你知道它是当地的销售税率。下一位读者却不知道。
- **从规范或电子表格中复制公式**，而没有把各项的名称一起带过来。
- **小而快的修复。** “把上限从 3 提高到 5”作为一个字符的编辑是最容易的。
- **常量没有家。** 如果代码库中没有一个明显的模块来存放领域策略，人们就会把字面量放在他们需要它的地方。
- **糟糕的名称让人不愿命名。** 见过 `const FIVE = 5` 的团队得出结论，认为常量没有增加任何东西。那里的问题在于名称，而不在于这种做法。
- **把配置当作代码。** 本应能够按环境进行配置的值被内联地写了进去，这会滑向[硬编码](../硬编码/)反模式。

## 示例

一个订阅计费模块决定何时重试失败的银行卡扣款，何时暂停一个账户，以及要加上多少税费。

```typescript
interface Subscription {
  id: string;
  planPriceCents: number;
  failedCharges: number;
  lastFailureAt: Date | null;
  region: "CA" | "NY" | "TX";
}

export function nextRetryAt(sub: Subscription, now: Date): Date | null {
  if (sub.failedCharges >= 4) return null;
  const delay = 2 ** sub.failedCharges * 3600000;
  return new Date(now.getTime() + Math.min(delay, 86400000));
}

export function shouldSuspend(sub: Subscription, now: Date): boolean {
  if (sub.lastFailureAt === null) return false;
  return sub.failedCharges >= 4 && now.getTime() - sub.lastFailureAt.getTime() > 604800000;
}

export function invoiceTotalCents(sub: Subscription): number {
  const rate = sub.region === "CA" ? 0.0725 : sub.region === "NY" ? 0.04 : 0.0625;
  return Math.round(sub.planPriceCents * (1 + rate));
}
```

一位评审者在信任这段代码之前必须回答的问题：`nextRetryAt` 中的 `4` 和 `shouldSuspend` 中的 `4` 是同一条规则吗？（是的：“四次失败之后停止重试并暂停账户”，但代码没有这样说。）`3600000` 和 `604800000` 是什么单位？（以毫秒为单位的一小时和七天。）当产品部门想要一个十天的宽限期时会发生什么：有人记得 `604800000` 就是需要修改的那个数字吗？那些税率是州税率、综合税率，还是财务团队每年一月都需要更新的某种东西？

下面是同样的逻辑，配上了名称、单位，并为每一项策略提供了一个家：

```typescript
const MS_PER_HOUR = 60 * 60 * 1000;
const MS_PER_DAY = 24 * MS_PER_HOUR;

export const dunningPolicy = {
  maxFailedCharges: 4,
  firstRetryDelayMs: 1 * MS_PER_HOUR,
  maxRetryDelayMs: 1 * MS_PER_DAY,
  gracePeriodMs: 7 * MS_PER_DAY,
} as const;

// Base state sales tax rates; finance reviews these each January.
export const STATE_SALES_TAX_RATE = {
  CA: 0.0725,
  NY: 0.04,
  TX: 0.0625,
} as const satisfies Record<Subscription["region"], number>;

interface Subscription {
  id: string;
  planPriceCents: number;
  failedCharges: number;
  lastFailureAt: Date | null;
  region: "CA" | "NY" | "TX";
}

const retriesExhausted = (sub: Subscription): boolean =>
  sub.failedCharges >= dunningPolicy.maxFailedCharges;

export function nextRetryAt(sub: Subscription, now: Date): Date | null {
  if (retriesExhausted(sub)) return null;
  const backoffMs = dunningPolicy.firstRetryDelayMs * 2 ** sub.failedCharges;
  return new Date(now.getTime() + Math.min(backoffMs, dunningPolicy.maxRetryDelayMs));
}

export function shouldSuspend(sub: Subscription, now: Date): boolean {
  if (sub.lastFailureAt === null || !retriesExhausted(sub)) return false;
  return now.getTime() - sub.lastFailureAt.getTime() > dunningPolicy.gracePeriodMs;
}

export function invoiceTotalCents(sub: Subscription): number {
  return Math.round(sub.planPriceCents * (1 + STATE_SALES_TAX_RATE[sub.region]));
}

// Usage
const sub: Subscription = {
  id: "sub_42", planPriceCents: 1999, failedCharges: 2,
  lastFailureAt: new Date("2026-03-01T09:00:00Z"), region: "NY",
};
console.log(nextRetryAt(sub, new Date("2026-03-01T10:00:00Z"))); // four hours later
console.log(invoiceTotalCents(sub)); // 2079
```

除了可读性之外，还有三件事情得到了改善。共享的规则“四次失败”现在只有一个名称，所以重试逻辑和暂停逻辑不会再逐渐偏离。时长是由具名的单位构建起来的，所以 `7 * MS_PER_DAY` 一眼就能检查。而税率表使用了带有地区类型的 `satisfies`，所以添加一个没有税率的地区会编译失败，而不是像嵌套的三元表达式那样悄无声息地落到得克萨斯州的税率上。

关于具名的值应当住在哪里，说几句话。抵制那个收集了应用中每一个数字的单一 `constants.ts` 文件。它会变成一个杂物抽屉，`MAX_RETRIES`、`PAGE_SIZE` 和 `VAT_RATE` 并排放在一起，没有所有者，并且通过一次导入把互不相关的模块耦合在一起。把每一个常量放在它所属的策略旁边（催缴模块拥有 `dunningPolicy`，税费模块拥有税率表），并且只有在其他模块确实需要它时才导出它。当一个值在工程部门之外有一个所有者时，例如税率归财务部门所有，就用一条简短的注释说明这一点，并考虑它是否属于所有者可以更新的数据。

注意什么没有被命名。`2 ** sub.failedCharges` 中的 `2` 是指数退避的底数，而 `1 + rate` 中的 `1` 是算术上的单位元。把它们命名为 `TWO` 和 `ONE` 只会增加噪声，而不是含义。一个好的常量名描述的是这个值的角色，而永远不是它的数字。

## 有效的重构手法

- [以字面常量取代魔法值](../以字面常量取代魔法值/)：直接的解药。引入一个具名的常量，然后替换每一个意味着同一件事的出现之处，逐一检查每一处，而不是盲目地进行搜索和替换。
- [提炼变量](../提炼变量/)：当一个字面量是一个表达式的一部分时，给中间结果命名常常也就给这个字面量命了名。
- [以对象取代基本类型](../以对象取代基本类型/)：当这个数字承载着单位或规则时（金额、时长、百分比），一个诸如 `Duration` 或 `Money` 之类的[值对象](../值对象/)可以消除一整类单位错误。参见[基本类型偏执](../基本类型偏执/)。
- [引入参数对象](../引入参数对象/)：当好几个相关的阈值结伴而行时，把它们归为一组，就像上面的 `dunningPolicy` 那样。
- 当这个值必须按环境或客户而不同，或者必须由运维人员在不进行部署的情况下修改时，把它移到配置之中。

## 何时使用

在以下情况下，让一个字面量保持内联是一个合理的选择：

- **这个值在上下文中是不言自明的**：作为初始值或增量的 0 和 1，用于减半或加倍的 2，百分比转换中的 100，当变量已经被命名时 `hours / 24` 中的 24。
- **这个字面量本身就是定义**，例如在常量声明、查找表或者一个其要点就在于具体值的测试夹具之中（`expect(total).toBe(2079)`）。
- **这个数字来自一个数学公式**，读者会认出它的标准形式，而给每一个系数命名反而会让它变得晦涩。
- **这个值只出现一次，并且位于一个其名称已经解释了它的函数之中**，例如带有 `% 4`、`% 100` 和 `% 400` 的 `isLeapYear`。
- **只在一个引用旁边使用一次的协议或格式常量**，例如一个解析器中的字节偏移量，配有一条引用规范章节的注释。

## 何时不使用

在以下情况下，给这个值命名：

- 它编码了一条业务规则：一个价格、费用、税率、上限、阈值、重试次数或宽限期。
- 它有单位，尤其是时间、金额或数据大小。
- 它出现了不止一次，或者与别处的另一个字面量相关。
- 有人很可能会要求修改它。
- 对于一位只阅读这一行的新团队成员来说，它的含义并不明显。
- 它控制着安全或保障方面的行为，例如锁定尝试次数、令牌有效期或速率限制。

## 相关模式

- [以字面常量取代魔法值](../以字面常量取代魔法值/)：治愈这种异味的重构手法。
- [硬编码](../硬编码/)：把属于配置或数据的值嵌入代码之中的更宽泛的反模式。一个具名的常量治愈了一个魔法数字，但它仍然可能是硬编码的；这是两个不同的问题，有时需要不同的修复办法。
- [神秘命名](../神秘命名/)：魔法数字是它的极端情况，一个根本没有名称的值。
- [基本类型偏执](../基本类型偏执/)：用裸露的数字表示金额和时长，同时是这两种异味。
- [重复代码](../重复代码/)和[霰弹式修改](../霰弹式修改/)：当值发生变化时，重复的魔法数字所变成的东西。
- [值对象](../值对象/)：一个把数量与其单位和规则一起承载的类型。

## 参考文献与延伸阅读

- Steve McConnell，*Code Complete*，第 2 版，Microsoft Press，2004 年。在对基本数据类型的论述中讨论了避免魔法数字。
- Brian W. Kernighan 和 Rob Pike，*The Practice of Programming*，Addison-Wesley，1999 年。在关于风格的一章中讨论了魔法数字。
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。描述了 Replace Magic Literal。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，在线重构目录。<https://refactoring.com/catalog/>
- Robert C. Martin，*Clean Code: A Handbook of Agile Software Craftsmanship*，Prentice Hall，2008 年。建议用具名的常量取代魔法数字。
- ESLint 文档，“no-magic-numbers”规则。<https://eslint.org/docs/latest/rules/no-magic-numbers>
- typescript-eslint 文档，“no-magic-numbers”规则。<https://typescript-eslint.io/rules/no-magic-numbers/>
- Wikipedia，“Magic number (programming)”。<https://en.wikipedia.org/wiki/Magic_number_(programming)>
