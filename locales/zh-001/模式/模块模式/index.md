---
title: 模块模式
slug: 模块模式
category: object-oriented-design
kind: pattern
summary: 把相关的状态和函数归拢到一个具名的单元之后，它暴露一个小的公开 API，并让其他一切保持私有。
aliases:
  - 模块化模式
  - 揭示模块
  - Module Pattern
  - Revealing Module
tags:
  - javascript
  - encapsulation
  - information-hiding
  - code-organization
related:
  - 信息隐藏
  - 单例模式
  - 外观模式
  - 依赖注入
  - 高内聚
  - 低耦合
  - 模块
  - 分离接口
---
# 模块模式

## 概要

模块把相关的状态和行为捆绑成一个单元，给这个单元一个名字，并明确地决定程序的其余部分可以触碰哪些部分。所有没有被导出的东西都保持私有，于是调用者依赖于一个小而经过深思熟虑的表面，而不是实现细节。在 JavaScript 中，这个模式起初是一个闭包技巧（一个返回对象的立即调用函数）；如今 ECMAScript 模块以语言特性的形式给了你同样的东西，而设计上的问题依然相同。

## 别名

模块模式（Module Pattern）；揭示模块（Revealing Module，由 Christian Heilmann 推广的一种变体，其中所有函数都以私有方式定义，而返回的对象只是把公开的名字映射到它们）。

## 意图

为一块内聚的功能提供一个单一的、具名的归宿，在它的公开接口与私有实现之间划出一条清晰的边界，使它能够在内部发生变化，而不破坏它的调用者，也不污染全局作用域。

## 问题

设想一个库存仪表盘的前端，它是在你的团队采用任何结构之前编写的。一个名为 `stock.js` 的文件声明了一个全局的 `cache` 对象、一个全局的 `lastSync` 时间戳，以及十几个函数：`loadStock`、`reserve`、`release`、`formatQuantity`、`syncWithWarehouse`。另一个由别人编写的文件，也为商品图片声明了一个全局的 `cache`。取决于脚本的加载顺序，其中一个会悄无声息地覆盖另一个，于是库存视图开始把图片 URL 当作数量来渲染。

即使没有名称冲突，也没有任何东西能阻止报表页面为了“修复”一个显示故障而直接写入 `cache["SKU-1"] = 0`。现在缓存与仓库不一致了，预留数量是根据虚构的数据计算出来的，而当你试图把缓存改成一个带有过期机制的 `Map` 时，你会发现另外四个文件在戳弄它的内部。每一个函数实际上都是公开的，所以每一个函数都是一份你从未同意过的隐式契约的一部分。

你需要的是一种表达方式：“这是库存组件，这三个函数是你使用它的方式，其他一切都归我所有。”这条边界正是[信息隐藏](https://en.wikipedia.org/wiki/Information_hiding)所要表达的，而模块模式是它在代码中最直接的体现。

## 背景与制约因素

- **共享的命名空间会发生冲突。** 在单一的全局作用域中（浏览器脚本、一个大型单文件、一个插件宿主），两段代码可能会选择同一个名字。
- **调用者会抓住它们能够到的任何东西。** 如果内部状态是可以触及的，就会有人读取或写入它，而你不把他们一一找出来，就无法修改它。
- **相关的东西应当放在一起。** 共享状态、并且因为同样的原因而变化的函数，放在一起更容易理解，这就是[高内聚](../高内聚/)。
- **小的公开表面更容易保持稳定。** 每一个被导出的名字都是一个承诺；承诺越少，重构的自由就越多。
- **模块级的状态实际上就是一个单例。** 一个模块在每个程序（每个 realm）中只求值一次，所以它持有的任何状态都由每一个导入者共享，这很方便，也是隐藏耦合和测试污染的来源。
- **测试需要接缝。** 一个完全封闭的模块很难单独测试，除非你把它的依赖设计成可以传入的。

## 解决方案

创建一个只有模块自己的代码才能看到的作用域，在其中定义模块的状态和辅助函数，并交给外部世界一个单一的对象（或一组具名的导出），其中只包含调用者应当使用的东西。

历史上，JavaScript 没有模块作用域，所以这个模式在一个[立即调用函数表达式](https://en.wikipedia.org/wiki/Immediately_invoked_function_expression)（IIFE）中使用了一个[闭包](https://en.wikipedia.org/wiki/Closure_(computer_programming))：

```typescript
const StockModule = (() => {
  const cache = new Map<string, number>(); // private
  function load(sku: string): number { return cache.get(sku) ?? 0; }
  return { load }; // public
})();
```

自 ES2015 以来，每个文件都是一个模块：顶层的声明除非被导出，否则都是私有的，而且无论有多少文件导入它，模块都只求值一次。参与者包括：

- **模块（Module）**：单元本身，它有一个名字（一个变量、一个文件路径或一个包名）和一个私有作用域。
- **私有成员（Private members）**：只在模块内部可见的状态和辅助函数。
- **公开接口（Public interface）**：被导出的函数、类型和值；调用者唯一可以使用的东西。
- **客户端（Clients）**：导入或引用这个模块、并且只使用其公开接口的代码。
- **依赖（Dependencies）**：模块所导入的其他模块，理想情况下数量很少并且指向同一个方向，这能保持[低耦合](../低耦合/)。

正如 David Parnas 在 1972 年所论证的那样，一个好的模块是由它所隐藏的东西来定义的：把每一个可能变化的设计决策（一种数据格式、一种缓存策略、一个外部 API）放在恰好一个模块之内。

## 结构

```mermaid
classDiagram
    class StockModule {
        <<module>>
        -cache: Map
        -inFlight: Map
        -lastSyncAt: number
        -fetchLevels(skus)
        -isStale(sku)
        +getAvailable(sku) Promise~number~
        +reserve(sku, qty) Promise~Reservation~
        +onLowStock(listener) Unsubscribe
    }
    class InventoryPage {
    }
    class CheckoutPage {
    }
    class WarehouseClient {
        <<module>>
        +fetchLevels(skus)
    }
    InventoryPage ..> StockModule : imports public API
    CheckoutPage ..> StockModule : imports public API
    StockModule ..> WarehouseClient : imports
```

两个页面都导入了库存模块，并且只能看到 `getAvailable`、`reserve` 和 `onLowStock`。缓存、进行中请求的映射表以及数据过期规则都是私有的，所以这个模块可以从轮询切换到服务器发送事件，或者从一个 `Map` 切换到 IndexedDB，而两个页面都不会察觉。反过来，这个模块通过一个仓库客户端自己的公开接口依赖于它。

## 示例

下面是作为现代 TypeScript ES 模块的库存模块。注意那些没有被导出的东西：缓存、并发请求的去重、数据过期策略以及监听器列表。

```typescript
// stock.ts
import { fetchStockLevels, postReservation } from "./warehouse-client.js";

export interface Reservation {
  id: string;
  sku: string;
  quantity: number;
  expiresAt: Date;
}

export type LowStockListener = (sku: string, available: number) => void;

const STALE_AFTER_MS = 30_000;
const LOW_STOCK_THRESHOLD = 5;

interface CacheEntry { available: number; fetchedAt: number }

const cache = new Map<string, CacheEntry>();
const inFlight = new Map<string, Promise<number>>();
const listeners = new Set<LowStockListener>();

function isStale(entry: CacheEntry | undefined): boolean {
  return !entry || Date.now() - entry.fetchedAt > STALE_AFTER_MS;
}

function store(sku: string, available: number): void {
  cache.set(sku, { available, fetchedAt: Date.now() });
  if (available <= LOW_STOCK_THRESHOLD) {
    for (const listener of listeners) listener(sku, available);
  }
}

async function refresh(sku: string): Promise<number> {
  const pending = inFlight.get(sku);
  if (pending) return pending; // collapse concurrent lookups into one request

  const request = fetchStockLevels([sku])
    .then((levels) => {
      const available = levels[sku] ?? 0;
      store(sku, available);
      return available;
    })
    .finally(() => inFlight.delete(sku));

  inFlight.set(sku, request);
  return request;
}

export async function getAvailable(sku: string): Promise<number> {
  const entry = cache.get(sku);
  return isStale(entry) ? refresh(sku) : entry!.available;
}

export async function reserve(sku: string, quantity: number): Promise<Reservation> {
  if (!Number.isInteger(quantity) || quantity <= 0) {
    throw new RangeError("quantity must be a positive integer");
  }
  const reservation = await postReservation({ sku, quantity });
  const current = cache.get(sku);
  if (current) store(sku, current.available - quantity);
  return { ...reservation, expiresAt: new Date(reservation.expiresAt) };
}

export function onLowStock(listener: LowStockListener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
```

客户端只导入它们需要的东西，而编译器会拒绝任何触及内部的尝试：

```typescript
// checkout-page.ts
import { getAvailable, reserve, onLowStock } from "./stock.js";

const stopWatching = onLowStock((sku, available) => {
  showBanner(`${sku} is almost gone: only ${available} left`);
});

async function addToCart(sku: string, quantity: number): Promise<void> {
  const available = await getAvailable(sku);
  if (available < quantity) {
    showBanner(`Sorry, only ${available} in stock`);
    return;
  }
  const reservation = await reserve(sku, quantity);
  cart.add({ sku, quantity, reservationId: reservation.id });
}

// import { cache } from "./stock.js";
// error TS2459: Module '"./stock.js"' declares 'cache' locally, but it is not exported.

declare function showBanner(message: string): void;
declare const cart: { add(line: { sku: string; quantity: number; reservationId: string }): void };
```

模块级的状态由每一个导入者共享，这对于缓存来说恰到好处，而对于需要一个全新缓存的测试来说则恰恰相反。当你需要几个相互独立的实例，或者你想注入仓库客户端时，就把模块变成一个工厂，让它从一个闭包中返回同样的公开形态：

```typescript
// stock-factory.ts
export interface WarehouseClient {
  fetchStockLevels(skus: string[]): Promise<Record<string, number>>;
}

export interface StockService {
  getAvailable(sku: string): Promise<number>;
}

export function createStockService(warehouse: WarehouseClient, staleAfterMs = 30_000): StockService {
  const cache = new Map<string, { available: number; fetchedAt: number }>();

  return {
    async getAvailable(sku) {
      const hit = cache.get(sku);
      if (hit && Date.now() - hit.fetchedAt <= staleAfterMs) return hit.available;
      const levels = await warehouse.fetchStockLevels([sku]);
      const available = levels[sku] ?? 0;
      cache.set(sku, { available, fetchedAt: Date.now() });
      return available;
    },
  };
}

// In a test: a fresh instance with a fake dependency, no network, no shared state.
const service = createStockService({ fetchStockLevels: async () => ({ "SKU-42": 7 }) });
console.log(await service.getAvailable("SKU-42")); // 7
```

工厂形式就是把依赖传入的揭示模块模式，这就是普通的[依赖注入](../依赖注入/)。

## 何时使用

- 你有一组一起变化的函数和状态，并希望把它们作为一个具名的东西呈现给代码的其余部分。
- 内部细节（缓存、数据格式、重试策略、第三方客户端）很可能会变化，而你希望修改它们的地方恰好只有一个。
- 代码共享一个全局作用域（经典的浏览器脚本、嵌入式脚本宿主、用户脚本），而你需要避免名称冲突。
- 你希望由语言或打包工具来强制执行边界：未被导出的名字无法被导入，而未被使用的导出可以被摇树优化掉。
- 你需要一个每个程序一份的服务，例如一个配置读取器或一个指标注册表，而模块天然的单次求值比一个[单例模式](../单例模式/)类更简单。

## 何时不使用

- 你需要许多各自拥有自己状态的独立实例。使用一个类或一个工厂函数，而不是模块级的变量。
- 模块会持有测试必须在用例之间重置的可变状态。优先使用一个带有注入依赖的工厂，或者让模块保持无状态。
- 你在为一个领域模型划定边界。那是领域驱动设计中的[模块](../模块/)，一种对领域概念的概念性分组，它可能跨越好几个代码模块。
- 这个“模块”会是一个由互不相关的辅助函数拼凑而成的大杂烩（`utils.ts`）。在互不相关的代码周围划一条模块边界，只给了你一个名字，却没有内聚性。
- 你在已经以 ES 模块或 CommonJS 方式运行的代码中使用 IIFE。这个文件本来就是一个模块；这层包装只增加了嵌套，别无他用。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 清晰的公开表面；内部可以自由地变化 | 私有成员无法从外部修补或扩展，即使你希望能够这样做 |
| 没有全局名称冲突 | 模块级的状态由所有导入者共享，就像一个隐藏的单例 |
| 鼓励内聚：相关的代码住在一个地方 | 硬编码的导入让在测试中进行替换变得很别扭，除非使用工厂或模块模拟 |
| 工具会强制执行边界，并移除未被使用的导出 | 太多的小模块会把一个想法分散到许多文件中 |
| 只求值一次，这是持有共享资源的一种廉价方式 | 模块之间的循环导入可能会暴露出初始化了一半的绑定 |

核心矛盾在于封装与灵活性之间。一个模块隐藏得越多，你就越能自由地修改它，而它的调用者也就越难让它适应你没有预见到的需求。让公开接口小而有意为之，把因调用者或因测试而异的状态放到一个工厂之后，并把每一个导出都当作一项承诺来对待。

## 实现要点

- **优先使用 ES 模块，而不是 IIFE。** 在 TypeScript 和现代 JavaScript 中，一个文件就是一个模块。只在运行普通脚本的环境中使用 IIFE 形式。
- **导出类型和函数，而不是可变状态。** ES 模块的导出是活的绑定，但导入者无法给它们重新赋值。导出读取和修改状态的函数，而绝不要导出状态本身。
- **当心循环导入。** 模块之间的一个环，可能会让一个模块在另一个模块初始化其绑定之前就开始运行，导致启动时出现 `ReferenceError` 或 `undefined`。用第三个模块或者一个[分离接口](../分离接口/)来打破环。
- **有意识地使用桶文件（`index.ts`）。** 从一个文件中重新导出一个包的公开 API，能让边界变得可见，但重新导出一切的桶文件违背了初衷，还可能拖慢打包工具。
- **在包的层面强制执行边界。** `package.json` 中的 `exports` 字段限制了外部可以导入哪些文件，从而让内部文件真正成为私有的。
- **让模块求值过程中不产生副作用。** 一个一被导入就打开连接或读取文件的模块很难测试，还会拖慢启动。改为导出一个 `init` 函数或一个工厂。
- **通过公开 API 进行测试。** 如果你需要“为了测试”而导出某些东西，这通常表明这个模块希望有一个依赖被传进来。

## 已知应用

- ECMAScript 模块（`import` 和 `export`），在 ES2015 中被标准化，并被浏览器和 Node.js 原生支持。
- Node.js 中的 CommonJS（`module.exports` 和 `require`），其中每个文件都被加载器包装在一个函数作用域中。
- jQuery 以及 2000 年代后期的许多库，都以一个把单个名字附加到全局对象上的 IIFE 的形式发布。
- RequireJS 等异步模块定义（AMD）加载器，在原生模块出现之前就为浏览器把这个模式形式化了。
- Python 模块、Go 包和 Rust 模块在语言层面提供了同样的公开与私有之间的边界。

## 相关模式

- [信息隐藏](../信息隐藏/)：模块模式所实现的原则；一个模块的存在就是为了隐藏一个设计决策。
- [单例模式](../单例模式/)：一个带有状态的模块事实上就是一个单例，通常比一个带有静态实例的类更简单。
- [外观模式](../外观模式/)：一个模块的公开 API 常常充当若干内部辅助函数或子模块的外观。
- [依赖注入](../依赖注入/)：模块的工厂形式以参数的形式接收它的依赖，使它变得可以测试。
- [高内聚](../高内聚/)和[低耦合](../低耦合/)：告诉你应该在哪里划定模块边界的品质。
- [模块（领域驱动设计）](../模块/)：以通用语言命名的一组领域概念；精神上相关，目的不同。
- [分离接口](../分离接口/)：把一个接口放在一个模块中，把它的实现放在另一个模块中，从而打破依赖环。

## 参考文献与延伸阅读

- Addy Osmani，*Learning JavaScript Design Patterns*，O'Reilly Media，2012 年；第 2 版，2023 年。讲解了模块和揭示模块模式，以及它们向 ES 模块的迁移。
- David L. Parnas，“On the Criteria To Be Used in Decomposing Systems into Modules”，*Communications of the ACM* 15(12)，1972 年。把模块作为信息隐藏单元的奠基性论证。<https://doi.org/10.1145/361598.361623>
- Douglas Crockford，*JavaScript: The Good Parts*，O'Reilly Media，2008 年。让闭包作为在 JavaScript 中获得私有状态的方式流行起来。
- MDN Web Docs，“JavaScript modules”。<https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Modules>
- TypeScript 手册，“Modules”。<https://www.typescriptlang.org/docs/handbook/2/modules.html>
- Node.js 文档，“Modules: Packages”，关于 `exports` 字段。<https://nodejs.org/api/packages.html>
- Wikipedia，“Module pattern”。<https://en.wikipedia.org/wiki/Module_pattern>
