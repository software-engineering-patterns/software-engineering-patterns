---
title: 全局数据
slug: 全局数据
category: code-smells
kind: code-smell
summary: 程序中任何地方的任何代码都可以读取和修改的数据，因此你无法判断是谁、在何时、出于什么原因修改了它。
aliases:
  - 全局数据
  - 全局变量
  - 全局状态
  - Global Variables
  - Global State
tags:
  - coupling
  - state
  - refactoring
  - testability
related:
  - 封装变量
  - 可变数据
  - 单例模式
  - 依赖注入
  - 线程局部存储
  - 服务定位器模式
  - 以参数取代查询
  - 过长参数列表
---
# 全局数据

## 概要

全局数据是可以从任何地方触及的状态：一个[全局变量](https://en.wikipedia.org/wiki/Global_variable)、一个可变的模块级导出、一个类的静态字段，或者一个暴露了可写字段的[单例模式](../单例模式/)。任何一行代码都可以修改它，而语言中没有任何东西能帮你找出是哪一行修改的。在 *Refactoring* 中，Fowler 和 Beck 把全局数据描述为气味最刺鼻的异味之一，而这些警告由来已久：William Wulf 和 Mary Shaw 在 1973 年发表了“Global Variable Considered Harmful”。Fowler 的表述关乎剂量：一点点全局数据造成的伤害不大，但伤害的增长速度远快于数量的增长。

## 症状

- 模块级别的 `let` 声明，或者其属性会在运行时被重新赋值的导出对象。
- 类上的静态可变字段，例如 `static current: User`。
- 一个到处被导入、并从好几个地方被写入的 `config`、`context`、`state` 或 `store` 对象。
- 其结果取决于某种不在参数列表中的东西的函数。阅读签名并不能告诉你它们需要什么。
- 单独运行时通过、但一起运行或以不同顺序运行时失败的测试，因为一个测试让全局变量处于一种被改变了的状态。
- 测试中在 `beforeEach` 里重置十几个全局变量的设置代码。
- 只在负载之下才出现的并发缺陷：两个请求覆盖了彼此的“当前”值。
- 对一个变量执行“查找所有引用”，返回了分布在不相关模块中的几十个文件。

## 危害

核心问题在于，全局数据切断了因果之间的联系。当一个函数作为参数接收一个值时，你可以沿着调用栈看到它从何而来。当它读取一个全局变量时，这个值可能是由之前运行过的任何代码、在任何模块中、沿着任何路径设置的。调试变成了考古。

- **隐藏的耦合。** 一个全局变量的每一个读者和写者都与其他每一个读者和写者耦合在一起，而这种耦合在签名中是不可见的。你无法孤立地推理一个模块。
- **顺序依赖。** 代码只有在某些其他代码先运行并初始化了全局变量时才能工作。重新排列启动顺序，或者从一个新的入口点调用这个函数，它就会出问题。
- **并发的危险。** 在多线程的运行时中，未同步的全局变量会导致[竞态条件](https://en.wikipedia.org/wiki/Race_condition)。单线程的 JavaScript 也不能幸免：一个 `await` 会让出控制权，而另一个请求可以在第一个请求恢复之前修改全局变量。
- **测试之痛。** 测试共享全局变量，所以它们会相互渗透。并行地运行测试变得不可能或者不稳定，而每一个测试都必须记得重置那些它并没有明显触及的状态。
- **抗拒修改。** 因为任何人都可以依赖一个全局变量，移除或重塑它意味着要审查整个代码库。

常量则不同。一个在启动之后就再也不会改变的全局变量，例如一个被冻结的配置对象或一张查找表，风险要小得多，这就是为什么[可变数据](../可变数据/)异味是这个故事的另一半。全局与可变结合在一起，才是危险的组合。

## 成因

- **便利。** 一个许多函数都需要的值，例如当前用户、租户、区域设置或数据库连接，存放在全局比到处传递更容易。
- **逃避过长的参数列表。** 厌倦了把同样的五个值穿过每一层传递的开发者，转而把它们放在某个全局的地方。这是用一种异味，即[过长参数列表](../过长参数列表/)，换来了一种更糟的异味。
- **被用作服务注册表的单例。** [单例模式](../单例模式/)模式保证只有一个实例；在实践中，它常常变成一个带有可变状态的全局访问点。
- **框架和语言的默认设置。** 模块系统让创建顶层状态变得轻而易举。一些较老的框架鼓励使用静态的“当前上下文”对象。
- **从脚本成长起来的代码。** 一个带有几个顶层变量的简短脚本变成了一个服务，而那些变量留了下来。

## 示例

一个多租户的开票服务把当前租户存储在一个模块级别的变量之中。一个中间件在每一个请求开始时设置它，而仓储读取它来限定查询的范围。

```typescript
// tenant.ts
export let currentTenantId: string | null = null;

export function setCurrentTenant(tenantId: string): void {
  currentTenantId = tenantId;
}

// invoice-repository.ts
import { currentTenantId } from "./tenant";

export async function listOpenInvoices(db: Db): Promise<Invoice[]> {
  return db.query<Invoice>(
    "SELECT * FROM invoices WHERE tenant_id = $1 AND status = 'open'",
    [currentTenantId],
  );
}

// handler.ts
export async function handleListInvoices(request: Request, db: Db): Promise<Response> {
  setCurrentTenant(request.headers.get("x-tenant-id") ?? "");
  await auditLog.record("invoices.list", request); // awaits network I/O
  const invoices = await listOpenInvoices(db);
  return Response.json(invoices);
}
```

在流量很小的情况下，这能工作。在真实的流量之下，它会在客户之间泄漏数据。请求 A 把租户设置为 `acme`，然后等待审计日志的写入。在它等待期间，请求 B 到达并把租户设置为 `globex`。请求 A 恢复执行，然后列出了 Globex 的发票。Node.js 在一个线程上运行 JavaScript，但每一个 `await` 都是一个其他请求会运行的点，所以一个模块级别的“当前”值被每一个正在处理中的请求所共享。

最安全的修复是让依赖变得明确：仓储把租户作为一个参数来接收，于是它的签名说明了它需要什么，而没有任何请求能看到另一个请求的值。这是把[以参数取代查询](../以参数取代查询/)应用于一次对全局变量的读取。

```typescript
// invoice-repository.ts
export type TenantId = string & { readonly __brand: "TenantId" };

export class InvoiceRepository {
  constructor(private readonly db: Db) {}

  listOpen(tenantId: TenantId): Promise<Invoice[]> {
    return this.db.query<Invoice>(
      "SELECT * FROM invoices WHERE tenant_id = $1 AND status = 'open'",
      [tenantId],
    );
  }
}

// handler.ts
export function makeListInvoicesHandler(invoices: InvoiceRepository, audit: AuditLog) {
  return async (request: Request): Promise<Response> => {
    const tenantId = parseTenantId(request.headers.get("x-tenant-id"));
    if (!tenantId) return new Response("Missing tenant", { status: 400 });

    await audit.record("invoices.list", tenantId);
    return Response.json(await invoices.listOpen(tenantId));
  };
}

function parseTenantId(raw: string | null): TenantId | null {
  return raw && /^[a-z0-9-]{3,40}$/.test(raw) ? (raw as TenantId) : null;
}
```

过去被随意传递的数据库连接，现在通过构造函数到达，这是最简单形式的[依赖注入](../依赖注入/)。测试用一个伪造的 `Db` 构造一个 `InvoiceRepository`，而不需要任何全局的设置。

有些上下文确实是横切的：一个每一行日志都应当携带的请求 ID，或者一个追踪上下文。对于这些，Node.js 提供了 `AsyncLocalStorage`，它为每一条异步调用链保存一个独立的值。把它包装起来，使代码的其余部分看到的是一个只读的访问器，而不是一个变量，这就是[封装变量](../封装变量/)重构手法。

```typescript
import { AsyncLocalStorage } from "node:async_hooks";

interface RequestContext {
  readonly requestId: string;
  readonly tenantId: TenantId;
}

const storage = new AsyncLocalStorage<RequestContext>();

export function runInRequestContext<T>(context: RequestContext, work: () => Promise<T>): Promise<T> {
  return storage.run(context, work);
}

export function currentRequestId(): string {
  return storage.getStore()?.requestId ?? "no-request";
}
```

这是适配到异步代码的[线程局部存储](../线程局部存储/)模式。它仍然是环境状态，所以把它留给诊断用途。诸如租户范围限定之类的业务逻辑，应当继续把租户作为一个参数来接收，在那里读者和类型检查器都能看到它。

## 有效的重构手法

- [封装变量](../封装变量/)：Fowler 处理全局数据的第一步。用函数取代直接访问，这样你就可以找到每一个读者和写者，添加验证，让写入变得不可能，或者在你弄清楚谁依赖于什么的同时记录它们。
- [以参数取代查询](../以参数取代查询/)：把一个函数对全局变量的隐藏读取变成一个明确的参数。
- [搬移函数](../搬移函数/)和[搬移字段](../搬移字段/)：把数据和使用它的代码移到一个模块或类之中，使作用域从全局缩小到局部。
- [函数组合成类](../函数组合成类/)：把共享一个全局变量的函数归入一个类，由这个类作为私有字段拥有这份数据。
- [移除设值函数](../移除设值函数/)：如果这个值只需要在启动时设置一次，就移除之后修改它的能力。

## 何时使用

在以下情况下，容忍全局数据是合理的：

- 它在启动之后真正是常量：只加载一次的被冻结的配置、一张查找表、一个编译好的正则表达式。用 `as const`、`readonly` 或 `Object.freeze` 把这一点明确表达出来。
- 它是一个进程范围的资源，确实只有一个实例，并且没有调用方可见的可变状态，例如一个日志记录器或一个指标注册表，而测试可以替换它。
- 它是一个小型的、生命周期很短的脚本或命令行工具，整个程序都能装进你的脑子里。
- 平台的约定要求如此，例如环境变量，它们天生就是全局的。在边缘处读取它们一次，然后把这些值向内传递。
- 它是一个有意为之的、被封装起来的每个请求的上下文（[线程局部存储](../线程局部存储/)或者它的异步等价物），用于诸如追踪之类的横切关注点。

## 何时不使用

在以下情况下，移除或封装这个全局变量：

- 它是可变的，并且从不止一个地方被写入。
- 它在一个处理并发请求的服务器中保存了每个请求、每个用户或每个租户的值。
- 测试通过它相互干扰，或者因为它而无法并行运行。
- 正确性取决于初始化的顺序。
- 它是一个安全边界，例如当前用户、租户或权限集合。
- 不经过搜索，你就说不出哪些模块会写入它。

## 相关模式

- [可变数据](../可变数据/)：从不改变的全局数据大多是无害的；危险来自于把全局作用域与修改结合在一起。
- [单例模式](../单例模式/)：一个常常变成外面包了一个类的全局数据的模式。
- [服务定位器模式](../服务定位器模式/)和[注册表](../注册表/)：服务的全局查找点；它们以较温和的形式带来了同样的隐藏依赖的代价。
- [依赖注入](../依赖注入/)：通常的替代方案，明确地传入协作者。
- [线程局部存储](../线程局部存储/)：有作用域的环境状态，是那些必须按线程或按请求划分的全局变量的一种受控替代品。
- [过长参数列表](../过长参数列表/)：人们常常用来换取全局数据的那种异味；一个参数对象或一个类可以同时解决两者。
- [封装变量](../封装变量/)：驯服任何被广泛使用的数据的第一步。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年，第 3 章“Bad Smells in Code”（与 Kent Beck 合写）。<https://martinfowler.com/books/refactoring.html>
- W. Wulf 和 Mary Shaw，“Global Variable Considered Harmful”，载于 *ACM SIGPLAN Notices*，1973 年。
- Martin Fowler，“Inversion of Control Containers and the Dependency Injection pattern”，martinfowler.com，2004 年。<https://martinfowler.com/articles/injection.html>
- Michael Feathers，*Working Effectively with Legacy Code*，Prentice Hall，2004 年。涵盖了如何打破对全局状态和静态状态的依赖，使代码能够被测试。
- Steve McConnell，*Code Complete*，第 2 版，Microsoft Press，2004 年。
- Node.js 文档，“Asynchronous context tracking”（`AsyncLocalStorage`）。<https://nodejs.org/api/async_context.html>
- Martin Fowler，在线重构目录。<https://refactoring.com/catalog/>
- Wikipedia，“Global variable”。<https://en.wikipedia.org/wiki/Global_variable>
- Wikipedia，“Code smell”。<https://en.wikipedia.org/wiki/Code_smell>
