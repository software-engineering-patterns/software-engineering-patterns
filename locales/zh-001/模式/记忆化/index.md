---
title: 记忆化
slug: 记忆化
category: functional
kind: pattern
summary: 为每一个不同的输入记住一个纯函数的结果，使用同样的参数进行的重复调用返回被存储的答案，而不是重新计算它。
aliases:
  - 备忘函数
  - 函数结果缓存
  - Memo function
  - Function result caching
tags:
  - performance
  - caching
  - pure-functions
  - dynamic-programming
related:
  - 纯函数
  - 惰性求值
  - 请求合并
  - 旁路缓存
  - 直读缓存
  - 高阶函数
  - 闭包
  - 代理模式
---
# 记忆化

## 概要

[记忆化](https://en.wikipedia.org/wiki/Memoization)用一张从参数到结果的私有表来包装一个函数。用一个给定的输入进行的第一次调用会计算并存储答案；之后用同样的输入进行的调用会直接从表中返回它。它把重复的工作变成了一次查找，并且可以把指数级的递归算法变成多项式级的。Donald Michie 在 1968 年创造了“备忘函数”（memo function）这个术语。

## 别名

备忘函数（memo function）、函数结果缓存（function result caching）、制表（tabling，在逻辑编程中）。

## 意图

通过让一个确定性的函数记住它自己的答案，用内存换取时间，而不改变它的接口或它的调用方。

## 问题

一家网上五金商店只按包出售螺丝：5 个装 0.90 美元，12 个装 1.80 美元，50 个装 6.50 美元，100 个装 11.00 美元。一个客户输入“我需要 237 个螺丝”。购物车应当建议能提供至少 237 个螺丝的最便宜的包装组合。

自然的解决方案是递归的：得到 `n` 个螺丝的最便宜方式，是在每一种包装规格上，购买那一包加上得到剩余的 `n - size` 个螺丝的最便宜方式中最便宜的那一个。这段代码只有五行，而且显然是正确的。它也是毫无希望的。同样的子问题（120 个的最便宜方式、115 个的最便宜方式、108 个的最便宜方式）沿着不同的分支被一遍又一遍地求解，而调用次数随着 `n` 呈指数级增长。对于 237 个螺丝，请求超时了。

它旁边还有第二个问题。每一个购物车商品行还需要从一个远程费率服务获取一个针对它的目的地邮政编码的承运商费率。在一个繁忙的页面上，同一个邮政编码每分钟被查找几十次，每一次都要为一个一天才变化一次的答案付出 150 毫秒的网络延迟。

两个问题有着同样的形态：一个对于同样的输入总是返回同样输出的函数，正在被用同样的输入反复调用。

## 背景与制约因素

- **重复的子问题。** 在重叠的子问题之上的递归算法（[动态规划](https://en.wikipedia.org/wiki/Dynamic_programming)）会多次重新计算同样的值。
- **需要纯粹性。** 只有当结果除了参数之外不依赖于任何东西时（这就是[纯函数](https://en.wikipedia.org/wiki/Pure_function)的定义），或者当你接受一定的陈旧性时，缓存才是安全的。
- **内存是有限的。** 一个长期运行的服务器上的一张无界的表，就是一个有着好听名字的内存泄漏。
- **键必须捕获身份。** 两个应当命中同一个条目的参数列表必须产生同一个键，而两个不同的参数列表则不能。
- **调用方不应当察觉到。** 被记忆化的函数应当与原始函数有着相同的签名。
- **异步工作有着额外的失败模式。** 并发的调用方、被拒绝的 promise 和陈旧的数据都需要一个策略。

## 解决方案

编写一个[高阶函数](https://en.wikipedia.org/wiki/Higher-order_function)，它接受一个函数，并返回一个具有相同签名的新函数。被返回的函数通过闭包捕获一个从键到结果的映射。在每一次调用时，它从参数中推导出一个键，如果存在被存储的结果就返回它，否则就调用原始函数，存储结果并返回它。

参与者有：

- **目标函数**：一个纯的（或者被有意地当作纯的）计算。
- **键函数**：把参数转变为一个稳定的、可比较的键。
- **备忘表**：一个从键到结果的映射，保存在一个[闭包](https://en.wikipedia.org/wiki/Closure_(computer_programming))中。
- **淘汰策略**：对大小或存活时间的可选界限，通常是最近最少使用（LRU）。
- **记忆化的包装器**：调用方所使用的、可以直接替换的东西。

对于递归函数，递归调用必须经过记忆化的包装器，否则只有最外层的调用会受益。

## 结构

```mermaid
sequenceDiagram
    participant Caller
    participant Memo as Memoized wrapper
    participant Table as Memo table
    participant Fn as Target function
    Caller->>Memo: cheapest(237)
    Memo->>Table: lookup key "237"
    Table-->>Memo: miss
    Memo->>Fn: compute(237)
    Fn->>Memo: cheapest(232), cheapest(225), ...
    Note over Memo,Fn: each subproblem is computed once, then served from the table
    Fn-->>Memo: result
    Memo->>Table: store "237"
    Memo-->>Caller: result
```

调用方看到的是一个普通的函数。在内部，每一个不同键的第一次求值会去往目标函数；每一次重复，包括许多次递归的重复，都是一次表命中。

## 示例

一个带有键函数和 LRU 界限的通用记忆化器，建立在 `Map` 的插入顺序之上：

```typescript
interface MemoOptions<Args extends unknown[]> {
  key: (...args: Args) => string;
  maxEntries?: number;
}

type Memoized<Args extends unknown[], R> = ((...args: Args) => R) & { clear(): void; readonly size: number };

function memoize<Args extends unknown[], R>(
  fn: (...args: Args) => R,
  { key, maxEntries = 10_000 }: MemoOptions<Args>,
): Memoized<Args, R> {
  const table = new Map<string, R>();

  const memoized = (...args: Args): R => {
    const k = key(...args);
    if (table.has(k)) {
      const hit = table.get(k) as R;
      table.delete(k); // move to most recently used
      table.set(k, hit);
      return hit;
    }
    const result = fn(...args);
    table.set(k, result);
    if (table.size > maxEntries) {
      const oldest = table.keys().next().value;
      if (oldest !== undefined) table.delete(oldest);
    }
    return result;
  };

  return Object.defineProperties(memoized, {
    clear: { value: () => table.clear() },
    size: { get: () => table.size },
  }) as Memoized<Args, R>;
}
```

以递归方式编写的包装定价问题，递归经过记忆化的函数：

```typescript
interface Pack { size: number; priceCents: number }
interface Plan { costCents: number; packs: Record<number, number> }

function makePackPlanner(packs: readonly Pack[]) {
  const cheapest: Memoized<[number], Plan> = memoize(
    (needed: number): Plan => {
      if (needed <= 0) return { costCents: 0, packs: {} };
      let best: Plan | undefined;
      for (const pack of packs) {
        const rest = cheapest(needed - pack.size); // recursive call hits the memo
        const cost = rest.costCents + pack.priceCents;
        if (!best || cost < best.costCents) {
          best = { costCents: cost, packs: { ...rest.packs, [pack.size]: (rest.packs[pack.size] ?? 0) + 1 } };
        }
      }
      if (!best) throw new Error("no packs configured");
      return best;
    },
    { key: (needed) => String(Math.max(0, needed)) },
  );
  return cheapest;
}

const screwPacks: Pack[] = [
  { size: 5, priceCents: 90 },
  { size: 12, priceCents: 180 },
  { size: 50, priceCents: 650 },
  { size: 100, priceCents: 1100 },
];

const planScrews = makePackPlanner(screwPacks);
console.log(planScrews(237)); // { costCents: 2830, packs: { '5': 5, '12': 1, '100': 2 } }
console.log(planScrews.size); // 216: one entry per subproblem, each computed once
```

承运商费率查找是异步的。记忆化 promise 而不是解决后的值，意味着并发的调用方共享一个请求，而删除被拒绝的 promise 意味着一次失败不会被永远记住。一个存活时间让每日的费率不会变得陈旧：

```typescript
interface Rate { carrier: string; cents: number }

function memoizeAsync<K, V>(fn: (key: K) => Promise<V>, keyOf: (key: K) => string, ttlMs: number) {
  const table = new Map<string, { promise: Promise<V>; expiresAt: number }>();
  return (arg: K): Promise<V> => {
    const k = keyOf(arg);
    const now = Date.now();
    const entry = table.get(k);
    if (entry && entry.expiresAt > now) return entry.promise;
    const promise = fn(arg).catch((error: unknown) => {
      table.delete(k); // do not cache failures
      throw error;
    });
    table.set(k, { promise, expiresAt: now + ttlMs });
    return promise;
  };
}

const fetchRate = async (dest: { country: string; postalCode: string }): Promise<Rate> => {
  const res = await fetch(`https://rates.example.com/v1/quote?country=${dest.country}&zip=${dest.postalCode}`);
  if (!res.ok) throw new Error(`rate lookup failed: ${res.status}`);
  return (await res.json()) as Rate;
};

const rateFor = memoizeAsync(fetchRate, (d) => `${d.country}:${d.postalCode}`, 24 * 60 * 60 * 1000);

// Twenty cart lines to the same destination make one network call.
const destination = { country: "US", postalCode: "94107" };
const rates = await Promise.all(Array.from({ length: 20 }, () => rateFor(destination)));
```

## 何时使用

- 一个纯函数被用同样的参数反复调用，而计算它的代价明显高于一次映射查找。
- 带有重叠子问题的递归算法：最优装箱、编辑距离、解析、路径计数、定价树。
- 用户界面中的派生值，例如在每一次渲染时根据很少变化的输入重新计算的经过过滤和排序的列表（React 的 `useMemo`、reselect 选择器）。
- 结果在一段已知时间内保持稳定的昂贵查找，在那里你把一个存活时间作为契约的一部分来接受。
- Packrat 解析以及其他复杂度保证依赖于记忆化的算法。

## 何时不使用

- 函数有副作用或者依赖于隐藏的状态（时钟、一个数据库、一个功能开关）。记忆化它会返回陈旧的答案，并跳过副作用。
- 参数很少重复。你为键和内存付出了代价，却得不到任何命中。
- 计算比构建键更廉价。为了节省几次加法而把一个大对象序列化为一个字符串，是得不偿失的。
- 结果很大而输入空间是无界的，而你无法挑选一个合理的淘汰策略。
- 你需要一个跨进程共享的、由写入驱动失效的缓存。那是一个诸如[旁路缓存](../旁路缓存/)或[直读缓存](../直读缓存/)之类的数据缓存，而不是记忆化。
- 结果是调用方会修改的可变对象。那样每一个调用方都会共享并破坏同一个实例。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 可以把指数级的递归变成多项式时间。 | 除非设定界限，否则内存会随着不同输入的数量而增长。 |
| 对调用方透明：相同的签名，相同的结果。 | 正确性依赖于纯粹性，而类型系统很少强制执行它。 |
| 易于添加和移除；只是一个一行的包装器。 | 键的推导很微妙：对象身份、参数顺序和浮点数值都会带来麻烦。 |
| promise 记忆化会对并发的异步调用进行去重。 | 如果那个“纯”函数实际上依赖于变化的数据，结果就会陈旧。 |
| 让递归代码保持它清晰、自然的形式。 | 函数之内隐藏的状态让测试以及对内存的推理变得复杂。 |

核心矛盾在于速度与真实性之间。只有对于真正纯粹的函数，记忆化才是免费的性能提升；一旦结果依赖于参数之外的任何东西，你运行的就是一个缓存，而缓存需要失效、过期以及一套关于一致性的说法。决定你正在构建的是哪一种，并为它设计键和淘汰策略。

## 实现要点

- **键的设计。** 对于单个基本类型的参数，直接使用它。对于好几个参数，用一个不可能出现在值中的分隔符把它们连接起来，或者使用嵌套的映射。`JSON.stringify` 对普通数据有效，但对属性顺序很敏感。对于不可变的对象参数，一个以身份为键的 `WeakMap` 既避免了序列化，也避免了泄漏。
- **递归必须命中备忘表。** 一个常见的缺陷是记忆化了外层函数，而递归调用仍然去往原始函数。用记忆化后的名字来定义递归函数，就像上面的 `cheapest` 所做的那样。
- **自底向上的替代方案。** 动态规划也可以从最小的子问题开始迭代地填充一张表。这避免了深度递归（以及栈溢出），代价是计算了一些你可能并不需要的子问题。
- **有界的缓存。** 在服务器上，带有固定大小的 LRU 是安全的默认选择。当结果会漂移时，一个存活时间是正确的。
- **异步的特殊之处。** 存储 promise 而不是值，以合并并发的调用；在拒绝时淘汰。这与[请求合并](../请求合并/)是同一个思想，只是应用于缓存条目的整个生命周期，而不仅仅是请求正在进行的期间。
- **测试。** 用一个间谍（spy）对目标函数的调用进行计数，并断言重复的输入不会再次调用它。通过超过 `maxEntries` 来测试淘汰。
- **库支持。** Python 的 `functools.lru_cache` 和 `functools.cache`、lodash 的 `memoize`、React 的 `useMemo` 和 `memo` 以及 reselect 的选择器，都是生产级别的记忆化器。

## 已知应用

- Python 的标准库提供了 `functools.lru_cache`，作为一个用于记忆化函数的装饰器。
- React 暴露了 `useMemo` 和 `React.memo`，以便在输入未改变时跳过重新计算和重新渲染。
- Reselect 为 Redux 状态构建记忆化的选择器，只在派生数据的输入发生变化时才重新计算它。
- Packrat 解析器按位置记忆化解析结果，以保证对解析表达式文法进行线性时间的解析。
- 诸如 XSB 之类的 Prolog 系统实现了制表，即对逻辑查询的记忆化。

## 相关模式

- [纯函数](../纯函数/)：让记忆化变得安全的前提条件。
- [惰性求值](../惰性求值/)：按需调用是对单个被推迟的值的记忆化；记忆化把它扩展到一个作用于许多输入的函数。
- [请求合并](../请求合并/)：在并发的调用方之间共享一个正在进行的请求；promise 记忆化做了同样的事情，然后还保留了答案。
- [旁路缓存](../旁路缓存/)：一个由应用程序管理的、带有显式失效的数据缓存，用于会变化的数据。
- [直读缓存](../直读缓存/)：一个在数据存储接口背后、在未命中时进行加载的缓存，通常在进程之间共享。
- [高阶函数](../高阶函数/)：`memoize` 接受一个函数并返回一个函数。
- [闭包](../闭包/)：备忘表存在于包装器的闭包之中。
- [代理模式](../代理模式/)：面向对象的对应物，一个位于昂贵的服务对象前面的缓存代理。

## 参考文献与延伸阅读

- Donald Michie，“'Memo' Functions and Machine Learning”，*Nature* 218，1968 年，第 19 至 22 页。创造了这个术语的论文。<https://doi.org/10.1038/218019a0>
- Peter Norvig，“Techniques for Automatic Memoization with Applications to Context-Free Parsing”，*Computational Linguistics* 17(1)，1991 年。
- Thomas H. Cormen、Charles E. Leiserson、Ronald L. Rivest 和 Clifford Stein，*Introduction to Algorithms*，MIT Press。动态规划一章介绍了记忆化的自顶向下的解决方案。
- Harold Abelson 和 Gerald Jay Sussman 与 Julie Sussman，*Structure and Interpretation of Computer Programs*，第 2 版，MIT Press，1996 年。练习 3.27 介绍了使用表的记忆化。
- Python 文档，“functools: Higher-order functions and operations on callable objects”。<https://docs.python.org/3/library/functools.html>
- React 文档，“useMemo”。<https://react.dev/reference/react/useMemo>
- Reselect 文档。<https://reselect.js.org/>
- Wikipedia，“Memoization”。<https://en.wikipedia.org/wiki/Memoization>
