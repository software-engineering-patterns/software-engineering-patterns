---
title: 拆分变量
slug: 拆分变量
category: refactorings
kind: refactoring
summary: 当一个变量因为不同的理由而被赋值了好几次时，给每一个目的它自己的变量，使每一个变量都只被赋值一次，并以它所保存的东西来命名。
aliases:
  - 拆分变量
  - 分解临时变量
  - 移除对参数的赋值
  - Split Temporary Variable
  - Remove Assignments to Parameters
tags:
  - refactoring
  - variables
  - naming
  - immutability
related:
  - 变量改名
  - 提炼变量
  - 以查询取代临时变量
  - 可变数据
  - 提炼函数
  - 拆分循环
  - 不可变对象
  - 神秘命名
---
# 拆分变量

## 概要

拆分变量取出一个为了不同的目的而被赋值了不止一次的局部变量（或者一个参数），并用好几个变量取代它，每个目的一个，每一个都只被赋值一次，并以它所保存的东西来命名。结果通常是在原来只有一个 `let` 的地方出现了一组 `const` 声明。Martin Fowler 的 *Refactoring* 第 1 版把它称为 Split Temporary Variable（分解临时变量），并为参数的情况设了一个独立的条目 Remove Assignments to Parameters（移除对参数的赋值）。第 2 版把两者合并在了拆分变量之下。

## 动机

一个变量应当只有一个含义。当同一个名称在第 10 行保存着一段距离，在第 20 行保存着一个价格，在第 30 行又保存着一个送达时间估计时，每一位读者都必须追踪在他们正在看的那一行上，哪一个含义是当前的含义。这个名称无法同时适合三种含义，所以它最终变得很笼统：`temp`、`value`、`result`、`amount`。笼统的名称是[神秘命名](../神秘命名/)的一种症状，而被复用的变量是它们的主要成因之一。

复用还会制造缺陷。如果你在两次赋值之间插入一行代码，你就必须知道在那一点上这个变量有着哪一种含义。如果有人移动了第二次赋值，下面的所有东西都会悄无声息地改变含义。在 TypeScript 中，当各种含义有着不同的类型时，类型系统会捕捉到复用，但许多被复用的变量自始至终保存的都是数字或字符串，所以编译器帮不上忙。一笔以分为单位的运费和一个以小时为单位的估计值都是 `number`。

Steve McConnell 在 *Code Complete* 中的建议是每一个变量只用于一个目的，而当代码已经存在时，拆分变量就是到达那里的方式。目标状态在编译器理论中有一个精确的名称：[静态单赋值形式](https://en.wikipedia.org/wiki/Static_single-assignment_form)，在其中每一个变量都恰好只被赋值一次。编译器把代码转换为那种形式，因为它让数据流变得明确。人类读者出于同样的理由而受益。

有两种重复赋值不是这项重构的目标：

- **循环变量**，例如 `for (let i = 0; i < n; i++)` 中的索引，每一次迭代都会改变，但始终只有一个含义。
- **收集变量**（累加器），例如一个累计总数 `sum += line.amountCents` 或者一个正在被构建的字符串，也只有一个含义。Fowler 明确地区分了它们：它们累积的是一个值，所以它们保留下来。如果你不喜欢它们，[以管道取代循环](../以管道取代循环/)才是合适的工具，而不是拆分变量。

参数值得专门一提。对一个参数重新赋值（`code = code.trim().toUpperCase()`），意味着这个名称在函数的顶部指的是调用方的值，而在下面指的是别的东西。那些略读了签名、然后跳到底部的读者会以为它是原来的值。ESLint 的 `no-param-reassign` 规则的存在就是为了禁止这一点。在 JavaScript 中，对一个参数重新赋值永远不会影响调用方的变量，所以不必担心有隐藏的输出，只是失去了清晰性。

拆分变量也经常是一个使能步骤。一个为了两个目的而在两个地方被赋值的变量会阻碍[提炼函数](../提炼函数/)，因为代码片段看起来像是有一个调用方需要的输出。拆分它常常会揭示出每一个代码片段都有一个干净的输出。而一旦每一个变量都只被赋值一次，[以查询取代临时变量](../以查询取代临时变量/)就可以把它变成一个函数。

## 做法

1. **找到一个被赋值了不止一次、并且不是循环变量或累加器的变量。**
2. **在声明和第一次赋值处修改名称。** 挑选一个描述第一个目的的名称。如果声明和第一次赋值是分开的，就把它们合并起来。
3. **如果可能，就用 `const` 声明新的变量。** 如果编译器接受 `const`，你就知道第一个目的只有一次赋值。
4. **把第一次赋值与第二次赋值之间的所有引用更新为使用新的名称。** 在第二次赋值处停下来。
5. **运行测试。**
6. **对下一次赋值重复上述步骤。** 把第二次赋值变成一个带有它自己的描述性名称的声明，并更新它之后的引用。继续进行，直到每一个目的都有了它自己的变量。

对于参数，第一次“赋值”是调用，所以第 2 步在重新赋值之处引入一个新的局部变量（`const normalizedCode = code.trim().toUpperCase()`），并更新之后的每一处引用。

你的编辑器的改名命令会有帮助，但要小心：一个改名工具会修改这个符号的每一处出现，而那恰恰是你在这里不想要的。手工进行改名，或者先引入新的声明，然后让编译器指出那些引用。

## 示例

一个配送服务为一个包裹报出一个价格和一个预计送达时间。这个函数在好几个版本中不断增长：

```typescript
interface QuoteRequest {
  weightKg: number;
  distanceKm: number;
  express: boolean;
  promoCode?: string;
}

interface Quote {
  priceCents: number;
  estimatedHours: number;
  appliedPromo?: string;
}

const PROMOS: Record<string, number> = { SPRING10: 0.1, LOYAL5: 0.05 };

export function quoteDelivery(request: QuoteRequest, promoCode = request.promoCode): Quote {
  let value = Math.ceil(request.weightKg) * 150;
  value = value + Math.round(request.distanceKm * 12);
  if (request.express) value = Math.round(value * 1.5);

  if (promoCode) promoCode = promoCode.trim().toUpperCase();
  const discount = promoCode ? PROMOS[promoCode] ?? 0 : 0;
  const priceCents = Math.round(value * (1 - discount));

  value = request.distanceKm / (request.express ? 60 : 35);
  value = Math.ceil(value + (request.express ? 2 : 12));

  return {
    priceCents,
    estimatedHours: value,
    appliedPromo: discount > 0 ? promoCode : undefined,
  };
}
```

`value` 被赋值了五次，有着两种不同的含义：未打折的价格和送达时间。在价格之内，前三次赋值并不是循环意义上的一个累加器；它们是三个不同的量（重量费用、基础费用、服务等级费用）。`promoCode` 是一个被重新赋值为规范化形式的参数。

**第 1 步：拆分价格计算。** 重命名第一次赋值并让它成为 `const`，然后给之后的每一次赋值它自己的名称。

```typescript
const weightChargeCents = Math.ceil(request.weightKg) * 150;
const baseChargeCents = weightChargeCents + Math.round(request.distanceKm * 12);
const serviceChargeCents = request.express ? Math.round(baseChargeCents * 1.5) : baseChargeCents;
```

对变量重新赋值的那个 `if` 变成了一个条件表达式，而这正是让第三个名称可以成为 `const` 的原因。

**第 2 步：拆分送达时间估计。** 第四次赋值开启了一个全新的含义，所以它得到一个新的声明。

**第 3 步：不再对参数重新赋值。** 引入 `normalizedPromo`，并在下面的每一处使用它。

```typescript
export function quoteDelivery(request: QuoteRequest, promoCode = request.promoCode): Quote {
  const weightChargeCents = Math.ceil(request.weightKg) * 150;
  const baseChargeCents = weightChargeCents + Math.round(request.distanceKm * 12);
  const serviceChargeCents = request.express ? Math.round(baseChargeCents * 1.5) : baseChargeCents;

  const normalizedPromo = promoCode?.trim().toUpperCase();
  const discount = normalizedPromo ? PROMOS[normalizedPromo] ?? 0 : 0;
  const priceCents = Math.round(serviceChargeCents * (1 - discount));

  const travelHours = request.distanceKm / (request.express ? 60 : 35);
  const handlingHours = request.express ? 2 : 12;
  const estimatedHours = Math.ceil(travelHours + handlingHours);

  return {
    priceCents,
    estimatedHours,
    appliedPromo: discount > 0 ? normalizedPromo : undefined,
  };
}

// Usage
const quote = quoteDelivery({ weightKg: 3.2, distanceKm: 140, express: true, promoCode: " spring10 " });
console.log(quote); // { priceCents: 3078, estimatedHours: 5, appliedPromo: "SPRING10" }
```

现在每一个变量都是 `const`，而每一个名称都说出了它所保存的东西。拆分暴露出了旧版本所隐藏的东西：`handlingHours` 是一个埋在一个表达式之中的无名魔法数字，而现在它有了一个产品经理能够认出来的名称。这个函数还自然而然地分成了两个相互独立的半边，价格和时间，它们只共享请求。那就是为[提炼函数](../提炼函数/)所做的铺垫：`quotePrice(request, promoCode)` 和 `estimateHours(request)` 被提炼出来时都没有共享的状态，并且每一个都可以被单独测试。如果没有这次拆分，提炼其中任何一半都意味着要把 `value` 传进传出。

`noUncheckedIndexedAccess` 编译器选项也会把 `PROMOS[normalizedPromo]` 标记为可能是 `undefined`，而 `?? 0` 已经处理了这一点。

## 何时使用

- **当一个变量被赋值了不止一次、而各次赋值的含义不同时。** 泄露天机的是一个诸如 `temp`、`value`、`result` 或 `data` 之类的笼统名称。
- **当你无法为一个变量找到一个好名称时。** 这可能是因为它保存着两样东西。拆分它，每一半都会有一个显而易见的名称。
- **当一个函数对它的某个参数重新赋值时。** 为转换后的值引入一个新的局部变量，使参数名称始终意味着调用方所传入的东西。
- **当一个 `let` 如果不被复用就可以是一个 `const` 时。** ESLint 的 `prefer-const` 规则会报告那些从未被重新赋值的变量；拆分会让更多的变量进入那个类别。
- **在提炼函数或以查询取代临时变量之前。** 两者在单次赋值的变量上效果都最好。
- **在拆分循环之后。** 拆分一个循环常常会揭示出一个在原来的循环体中服务于两份工作的临时变量。

## 何时不使用

- **当这个变量是一个循环计数器或一个累加器时。** `total += price` 和 `i++` 只保持一个含义。拆分它们毫无意义；如果修改让你感到困扰，就用一条管道取代循环。
- **当重复的赋值是在细化同一个值时。** 分阶段解析输入（`let input = raw.trim(); input = input.toLowerCase();`）可以说自始至终保存的都是同一个值。拆分通常仍然会更清晰，但如果这些阶段微不足道，而这个变量又有一个好名称，那么一串表达式或者一个单一的命名良好的 `const`，可能会比三个中间名称更好。
- **当性能确实依赖于复用一个缓冲区时。** 为了避免分配而在多次迭代之间复用一个预先分配的类型化数组或临时对象的数值代码，是有意这样做的。保留这种复用，以缓冲区的角色为它命名，并留下一条注释。
- **当这个变量是一个状态机中的状态时。** 一个从 `"pending"` 变为 `"shipped"` 再变为 `"delivered"` 的 `status`，有着一个含义（当前状态）和不断变化的值。那不是复用。
- **当这个变量是一个字段而不是一个局部变量时。** 拆分一个字段会改变一个对象及其调用方的形态。那是一个更大的修改；参见[字段改名](../字段改名/)及相关的数据重构，并把它作为一个独立的决定来对待。

## 相关模式

- [变量改名](../变量改名/)：在一次拆分之后，每一个新的变量可能都需要一个比你最初的猜测更好的名称。
- [提炼变量](../提炼变量/)：用一个新的变量为一个表达式命名；拆分变量则给一个被复用的变量分别起名。
- [以查询取代临时变量](../以查询取代临时变量/)：一旦一个变量恰好只被赋值一次，它就可以变成一个函数。
- [可变数据](../可变数据/)：被复用的局部变量是这种异味所警示的可变性的最小形式。
- [提炼函数](../提炼函数/)：被拆分的变量消除了阻碍提炼的虚假输出。
- [拆分循环](../拆分循环/)：循环层面上的对应手法，给每一份工作它自己的循环，而不是给每一种含义它自己的变量。
- [不可变对象](../不可变对象/)：同一种单次赋值的思想，应用于对象状态。
- [神秘命名](../神秘命名/)：笼统的名称常常预示着一个保存着不止一样东西的变量。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。第 9 章“Organizing Data”涵盖了拆分变量，并提到了它以前的名称。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Split Variable”，Refactoring 目录，refactoring.com。<https://refactoring.com/catalog/splitVariable.html>
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 1 版（与 Kent Beck、John Brant、William Opdyke 和 Don Roberts 合著），Addison-Wesley，1999 年。包含 Split Temporary Variable 和 Remove Assignments to Parameters。
- Steve McConnell，*Code Complete*，第 2 版，Microsoft Press，2004 年。第 10 章“General Issues in Using Variables”建议每一个变量只用于一个目的。
- Kent Beck，*Tidy First? A Personal Exercise in Empirical Software Design*，O'Reilly Media，2023 年。“Explaining Variables”整理手法给中间值它们自己的名称。
- ESLint 文档，“no-param-reassign”规则。<https://eslint.org/docs/latest/rules/no-param-reassign>
- ESLint 文档，“prefer-const”规则。<https://eslint.org/docs/latest/rules/prefer-const>
- Wikipedia，“Static single-assignment form”。<https://en.wikipedia.org/wiki/Static_single-assignment_form>
