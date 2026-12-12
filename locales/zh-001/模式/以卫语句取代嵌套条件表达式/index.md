---
title: 以卫语句取代嵌套条件表达式
slug: 以卫语句取代嵌套条件表达式
category: refactorings
kind: refactoring
summary: 用函数顶部的提前返回来处理不寻常的情况，使正常路径不再被埋在层层嵌套的 if 和 else 代码块之中。
aliases:
  - 以卫语句取代嵌套条件表达式
  - 卫语句
  - 提前返回
  - Guard Clauses
  - Early Return
tags:
  - refactoring
  - conditionals
  - readability
  - control-flow
related:
  - 合并条件表达式
  - 分解条件表达式
  - 箭头型代码
  - 快速失败
  - 引入特例
  - 以多态取代条件表达式
  - 提炼函数
  - 条件复杂度
---
# 以卫语句取代嵌套条件表达式

## 概要

以卫语句取代嵌套条件表达式取出一个正常路径被包裹在好几层 `if` 和 `else` 之中的函数，并把每一种不寻常的情况作为一项立即返回（或抛出）的检查拉到顶部。每一项这样的检查都是一个[卫](https://en.wikipedia.org/wiki/Guard_(computer_science))语句。卫语句下面剩下的就是主路径，没有缩进，很容易找到。Martin Fowler 在 *Refactoring* 关于简化条件逻辑的那一章中描述了这项重构，而它是治疗呈三角形的[箭头型代码](../箭头型代码/)的标准疗法。

## 动机

条件判断往往有两种风格。在第一种中，两个分支都是正常行为的一部分，而且同等重要：高峰或非高峰定价，国内或国际运输。一个带有 `else` 的 `if` 很好地表达了这一点，因为它给了两条腿同等的分量。在第二种风格中，一条路径是正常情况，而其他路径是不寻常的条件：账户已关闭，输入为空，用户缺少权限。把那些写成嵌套的 `if` 和 `else` 代码块，会给不寻常的情况与主逻辑同样的视觉分量，并把主逻辑埋得最深。

Fowler 的说法是，一个卫语句在说“这种情况很少见，如果它发生了，就做点什么然后离开”。那是一条给读者的信息。它告诉读者这种情况存在，它就在这里被完整地处理了，而在函数的其余部分中他们可以忘掉它。每一个卫语句都减少了读者必须记在心里的东西，而不是再增加一层需要追踪的缩进。

有一条来自[结构化编程](https://en.wikipedia.org/wiki/Structured_programming)传统的由来已久的规则：一个函数应当只有一个入口点和一个出口点。在那些提前退出可能会跳过资源清理的语言中，它是有道理的。在 TypeScript 中，有了垃圾回收、`try`/`finally` 和显式资源管理，那种担忧大体上消失了，而这条规则大多只会产生一个贯穿每一个分支的可变的 `result` 变量。Fowler 对此直言不讳：清晰性才是关键原则，如果一个函数有多个出口点会更清晰，那就使用它们。

典型的信号：

- 向右漂移的代码：在真正的工作开始之前，已经有了三层、四层或五层缩进。参见[箭头型代码](../箭头型代码/)。
- 一个在顶部声明、在许多分支中被赋值、并在底部被返回一次的 `let result`。
- 离它们的 `if` 很远的 `else` 代码块，以至于不数一数花括号，你就说不出它们属于哪一个条件。
- 与业务逻辑混在一起的特殊情况（空输入、被禁用的功能、缺少的权限）。
- 一个新的条件被添加到了错误的嵌套层级之中的缺陷。

## 做法

1. **选出最外层的、应当被取代的条件，并把它变成一个卫语句。** 如果需要，就把条件反转过来，使卫语句检查的是不寻常的情况，并立即返回（或抛出）。原来位于“正常”分支中的所有东西都向外移动一层。
2. **运行测试。**
3. **对下一个条件重复上述步骤**，由外向内进行，直到主路径不再被嵌套。
4. **如果所有的卫语句都返回同样的结果，**就使用[合并条件表达式](../合并条件表达式/)合并它们。
5. **移除现在已经不再需要的结果变量，**直接从每一个卫语句和主路径返回值。提交。

反转条件是错误悄悄混入的地方。`if (a && b)` 反转之后是 `if (!a || !b)`，而不是 `if (!a && !b)`。让测试来抓住你，并且在可以的地方为卫语句的谓词优先使用正面的名称：在一连串的否定之中，`if (!account.isOpen)` 读起来比 `if (account.status !== "open")` 更好。

工具可以提供帮助。诸如 WebStorm 之类的 JetBrains 编辑器提供了一个“Invert 'if' condition”操作，而 ESLint 的 `no-else-return` 规则会标记出跟在一个 `return` 之后的 `else` 代码块。

## 示例

一个交易市场每周向卖家付款一次。付款函数要处理已关闭的账户、正在接受审查的卖家、待完成的身份验证以及一个最低付款门槛，而它已经长成了经典的嵌套形态。

```typescript
interface Seller {
  id: string;
  accountClosed: boolean;
  underReview: boolean;
  identityVerified: boolean;
  balanceCents: number;
  currency: "USD" | "EUR" | "GBP";
}

type PayoutResult =
  | { status: "paid"; amountCents: number; transferId: string }
  | { status: "skipped"; reason: string };

const MINIMUM_PAYOUT_CENTS = 2_500;

export function runPayout(seller: Seller, sendTransfer: (seller: Seller, cents: number) => string): PayoutResult {
  let result: PayoutResult;
  if (!seller.accountClosed) {
    if (!seller.underReview) {
      if (seller.identityVerified) {
        if (seller.balanceCents >= MINIMUM_PAYOUT_CENTS) {
          const transferId = sendTransfer(seller, seller.balanceCents);
          result = { status: "paid", amountCents: seller.balanceCents, transferId };
        } else {
          result = { status: "skipped", reason: "below minimum" };
        }
      } else {
        result = { status: "skipped", reason: "identity not verified" };
      }
    } else {
      result = { status: "skipped", reason: "under review" };
    }
  } else {
    result = { status: "skipped", reason: "account closed" };
  }
  return result;
}
```

有意思的那一行，也就是转移资金的那一行，位于第五层缩进。要弄清楚一个已关闭的账户会发生什么，你必须滚动到底部，并把最后一个 `else` 与第一个 `if` 对应起来。

**第 1 到第 3 步：把每一个条件变成一个卫语句，从最外层开始。** 第一个条件“账户未关闭”变成了一个针对已关闭情况的卫语句。它的 `else` 分支移到了顶部并返回。

```typescript
export function runPayout(seller: Seller, sendTransfer: (seller: Seller, cents: number) => string): PayoutResult {
  if (seller.accountClosed) return { status: "skipped", reason: "account closed" };

  let result: PayoutResult;
  if (!seller.underReview) {
    if (seller.identityVerified) {
      if (seller.balanceCents >= MINIMUM_PAYOUT_CENTS) {
        const transferId = sendTransfer(seller, seller.balanceCents);
        result = { status: "paid", amountCents: seller.balanceCents, transferId };
      } else {
        result = { status: "skipped", reason: "below minimum" };
      }
    } else {
      result = { status: "skipped", reason: "identity not verified" };
    }
  } else {
    result = { status: "skipped", reason: "under review" };
  }
  return result;
}
```

运行测试，然后对审查标志、身份检查和最低余额重复上述步骤。

**第 4 步和第 5 步：移除结果变量。** 这些卫语句返回的是不同的理由，所以它们保持分开，而不是被合并。临时变量已经没有什么事情可做了。

```typescript
export function runPayout(seller: Seller, sendTransfer: (seller: Seller, cents: number) => string): PayoutResult {
  if (seller.accountClosed) return { status: "skipped", reason: "account closed" };
  if (seller.underReview) return { status: "skipped", reason: "under review" };
  if (!seller.identityVerified) return { status: "skipped", reason: "identity not verified" };
  if (seller.balanceCents < MINIMUM_PAYOUT_CENTS) return { status: "skipped", reason: "below minimum" };

  const transferId = sendTransfer(seller, seller.balanceCents);
  return { status: "paid", amountCents: seller.balanceCents, transferId };
}

// Usage
const fakeBank = (seller: Seller, cents: number): string => `tr_${seller.id}_${cents}`;

const sellers: Seller[] = [
  { id: "S-1", accountClosed: false, underReview: false, identityVerified: true, balanceCents: 18_450, currency: "USD" },
  { id: "S-2", accountClosed: false, underReview: false, identityVerified: false, balanceCents: 9_900, currency: "EUR" },
  { id: "S-3", accountClosed: false, underReview: false, identityVerified: true, balanceCents: 1_200, currency: "GBP" },
];

for (const seller of sellers) {
  console.log(seller.id, runPayout(seller, fakeBank));
}
// S-1 { status: 'paid', amountCents: 18450, transferId: 'tr_S-1_18450' }
// S-2 { status: 'skipped', reason: 'identity not verified' }
// S-3 { status: 'skipped', reason: 'below minimum' }
```

现在每一行读起来都是一个句子：“已关闭的账户被跳过”，“正在接受审查的卖家被跳过”。资金的转移位于它应该在的左边距上。添加一条新规则，例如“跳过位于受制裁国家的卖家”，只是在一个显而易见的地方新增一行。TypeScript 的[类型收窄](https://www.typescriptlang.org/docs/handbook/2/narrowing.html)也会受益：在一个诸如 `if (!order.customer) return ...` 之类的卫语句之后，编译器就知道在函数的其余部分中 `order.customer` 是已定义的，而无需额外的嵌套。

### 反转条件

有时嵌套的条件检查的是正常情况，而 `else` 处理的是不寻常的情况。Fowler 在书中的第二个示例恰恰就是那种形态。手法是一样的，但每一个条件都必须先被反转。

```typescript
function shippingSurchargeCents(weightKg: number, isRemoteArea: boolean): number {
  let surcharge = 0;
  if (weightKg > 0) {
    if (isRemoteArea) {
      surcharge = Math.ceil(weightKg) * 150;
    }
  }
  return surcharge;
}
```

反转每一个条件之后，会得到两个都返回零的卫语句，然后[合并条件表达式](../合并条件表达式/)会合并它们：

```typescript
function shippingSurchargeCents(weightKg: number, isRemoteArea: boolean): number {
  if (weightKg <= 0 || !isRemoteArea) return 0;
  return Math.ceil(weightKg) * 150;
}
```

## 何时使用

- **当一个函数的主路径被嵌套在针对不寻常情况的检查之中时。** 把不寻常的情况拉到顶部，让主路径不带缩进地运行。
- **当你看到一个在许多分支中被赋值、只是为了在最后被返回的结果变量时。**
- **在验证输入或前置条件时。** 遇到错误的输入就提前抛出或返回，是[快速失败](../快速失败/)原则在代码层面上的形式。
- **在向已经嵌套的代码添加一种新的特殊情况时。** 先展平，新的情况就只是又一个卫语句。
- **当 TypeScript 的类型收窄会简化函数的其余部分时，**例如在顶部排除 `undefined` 或者一个联合类型的某个特定变体。

## 何时不使用

- **当两个分支同样正常时。** “国内或国际”、“高峰或非高峰”：这些是一条规则的两半，而一个 `if`/`else`（或者[分解条件表达式](../分解条件表达式/)）如实地表示了它们。把其中一个变成卫语句，就暗示了它是一个例外。
- **当函数必须在单一的一点上执行清理、而你无法使用 `try`/`finally` 或一个 `using` 声明时。** 这在 TypeScript 中很少见，但在一些更底层的代码中很常见。
- **当卫语句多到隐藏了逻辑时。** 一个函数顶部有十五个提前返回，是一个迹象，表明这个函数做得太多了，或者这些检查应该属于一个它们自己的验证步骤。用[提炼函数](../提炼函数/)把它们提炼出来，或者把它们移进一个一次性返回所有错误的验证器之中。
- **当所有的特殊情况都取决于对象的类型时。** 如果每一个卫语句都在检查“这是一个高级账户吗？”、“这是一个试用账户吗？”，那么持久的修复是[以多态取代条件表达式](../以多态取代条件表达式/)。
- **当特殊情况是一个在各处都以同样方式被处理的缺失对象或类空对象时。** 在每一个调用方中都放一个卫语句，会重复这种处理。[引入特例](../引入特例/)把它放在一个地方。
- **当你的团队的风格指南或者一项安全标准强制要求单一出口时。** 一些针对嵌入式或安全关键系统的编码标准就是这样要求的。在那里遵循它们。

## 相关模式

- [合并条件表达式](../合并条件表达式/)：把共享同一个结果的卫语句合并成一个具名的条件。
- [分解条件表达式](../分解条件表达式/)：当两个分支都是正常情况时，为一个条件及其分支命名；它是卫语句的补充。
- [箭头型代码](../箭头型代码/)：这项重构所展平的深度嵌套的代码异味。
- [快速失败](../快速失败/)：立即拒绝错误输入的卫语句背后的原则。
- [引入特例](../引入特例/)：用一个行为正确的对象，取代针对一个缺失或特殊对象的重复卫语句。
- [以多态取代条件表达式](../以多态取代条件表达式/)：当卫语句实际上是在按类型分派时的下一步。
- [提炼函数](../提炼函数/)：把一长串卫语句移进一个具名的验证函数之中。
- [条件复杂度](../条件复杂度/)：难以理解的分支这种更宽泛的异味。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。第 10 章“Simplifying Conditional Logic”，包括对单一出口点的讨论。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Replace Nested Conditional with Guard Clauses”，Refactoring 目录，refactoring.com。<https://refactoring.com/catalog/replaceNestedConditionalWithGuardClauses.html>
- Kent Beck，*Implementation Patterns*，Addison-Wesley，2007 年。把卫语句（Guard Clause）作为一种表达异常流程的模式收录其中。
- Edsger W. Dijkstra，“Guarded Commands, Nondeterminacy and Formal Derivation of Programs”，载于 *Communications of the ACM* 18(8)，1975 年。编程中“卫”这一术语的起源。<https://doi.org/10.1145/360933.360975>
- Jeff Atwood，“Flattening Arrow Code”，Coding Horror，2006 年。<https://blog.codinghorror.com/flattening-arrow-code/>
- Steve McConnell，*Code Complete*，第 2 版，Microsoft Press，2004 年。第 17 章“Unusual Control Structures”讨论了从一个例程中多次返回。
- TypeScript 手册，“Narrowing”。<https://www.typescriptlang.org/docs/handbook/2/narrowing.html>
- Wikipedia，“Guard (computer science)”。<https://en.wikipedia.org/wiki/Guard_(computer_science)>
