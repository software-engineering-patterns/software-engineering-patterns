---
title: 私有类数据模式
slug: 私有类数据模式
category: object-oriented-design
kind: pattern
summary: 把一个类中只设置一次的属性移到一个独立的、封闭的数据对象中，使得即便是这个类自己的方法，也无法在构造之后修改它们。
aliases: []
tags:
  - encapsulation
  - structural
  - information-hiding
  - immutability
related:
  - 不可变对象
  - 值对象
  - 信息隐藏
  - 封装记录
  - 移除设值函数
  - 备忘录模式
  - 可变数据
---
# 私有类数据模式

## 概要

私有类数据模式把一个类拆分成两部分：一个小小的数据对象，保存那些一旦对象构建完成就必须固定下来的属性；以及类本身，保存行为和任何合理地会发生变化的状态。数据对象只暴露读取访问，所以在构造之后，没有人能覆写那些属性，包括拥有它们的那个类的方法。它是一种狭窄的、防御性的[封装](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming))形式，针对的是来自内部的写入访问。

## 意图

控制对一个类的属性的写入访问，把数据与使用它的方法分开，封装这些数据的初始化方式，并在普通的访问修饰符无法提供“构造之后即为最终值”这一保证的语言或代码库中，为你提供这一保证。

## 问题

以订单服务中的一个支付网关客户端为例。它在启动时被构造一次，带有一个商户 ID、一个 API 密钥、一个基础 URL、一种货币和一个单笔收费上限。它还追踪一点运行状态，例如连续失败的次数，用来报告健康状况。

起初，每个值都是类上的一个普通字段。后来代码库不断增长：

- 有人为一个集成测试增加了一个 `useSandbox()` 方法。它重新给 `this.baseUrl` 赋值。测试通过了。一个月后，一个客服脚本在生产环境中对共享实例调用了它，于是那个进程中的每一个请求都开始打到沙箱上。
- 一次日志修改用 `logger.info(JSON.stringify(this))` 来描述客户端。API 密钥是一个字段，于是它被送到了日志聚合系统。
- 一次重构合并了两个方法，一处本应是局部变量的地方，被混进了一次对 `this.maxAmountCents` 的赋值。之后的每一笔收费，上限都悄无声息地改变了。

把字段标记为 `private` 对这些问题毫无帮助，因为这三次写入都发生在类的内部。私有访问保护一个类免受其客户端的侵害。它并不保护一个类免受它自己的侵害，而在一个由许多贡献者参与、长期存在的类中，“它自己”是大量的代码。

## 背景与制约因素

- **有些属性是配置，有些是状态。** 标识、凭据和限额在构造之后永远不应改变。计数器、缓存和连接句柄则时刻都在变化。一个把两者混在一起的类，会让每个字段看起来都同样可写。
- **语言可能缺少针对单个字段的“final”。** 较早的 JavaScript 根本没有私有字段，而 TypeScript 的 `readonly` 和 `private` 关键字只在编译时有效。普通的 JavaScript 调用者和 `as any` 类型转换会径直绕过它们。
- **初始化规则应当集中在一个地方。** 对商户 ID 格式或限额范围的校验应当只运行一次，而不是由每一个可能触及这个值的方法各自重新实现。
- **秘密需要受控的暴露。** 你希望 API 密钥被使用，却永远不会被读出来四处传递，更不会被意外地序列化。
- **额外的类型是有代价的。** 每多一个类，读者就多一层间接。一个只有两个字段、十行代码的类，拆分它不会带来任何好处。

## 解决方案

创建一个独立的数据类，保存那些在构造之后不得改变的属性。它的构造函数接收每一个值，校验它，并把它存放在无法从外部写入的字段中。为调用者可以读取的值暴露 getter，为他们只应使用的值暴露意图揭示的方法（例如“构建授权头”）。不要添加 setter。

主类创建或接收数据类的一个实例，并把它保存在单个只读字段中。它的方法通过这个实例进行读取。可变的运行状态作为普通字段留在主类上，而它的可变性现在一目了然，因为它是唯一能够改变的东西。

参与者包括：

- **数据类（Data class）**（例如 `GatewayData`）：拥有受保护的属性，在构造时校验它们，并提供只读访问。
- **主类（Main class）**（例如 `PaymentGateway`）：拥有行为。它持有对数据对象的引用，以及任何真正可变的状态。
- **客户端（Client）**：用初始值构造主类，并使用它的行为。它从来不会直接看到数据对象。

这个模式把[信息隐藏](../信息隐藏/)再向内推进了一层：主类依赖于数据对象的接口，而不是它可以覆写的原始字段。

## 结构

```mermaid
classDiagram
    class PaymentGateway {
        -data: GatewayData
        -consecutiveFailures: number
        +charge(request) Promise~ChargeResult~
        +healthy boolean
        +describe() object
    }
    class GatewayData {
        -merchantId: string
        -apiKey: string
        -baseUrl: URL
        -maxAmountCents: number
        +constructor(settings)
        +merchantId string
        +maxAmountCents number
        +endpoint(path) URL
        +authorizationHeader() string
        +toJSON() object
    }
    class Client
    Client --> PaymentGateway : uses
    PaymentGateway *-- GatewayData : owns, reads only
```

客户端根据设置构建一个 `PaymentGateway`。网关把这些设置传给 `GatewayData`，由它进行校验和存储。从那以后，网关就通过 getter 和辅助方法进行读取。组合箭头是单向的、只读的：`GatewayData` 上没有任何会改变东西的方法，所以无论 `PaymentGateway` 如何演进，它的任何代码路径都无法改变商户 ID 或密钥。

## 示例

TypeScript 现在拥有运行时私有的 `#fields`，它们堵住了 `private` 留下的缺口。数据类把它们与 `readonly` 和 `Object.freeze` 结合使用，于是这一保证在编译时和运行时都成立。

```typescript
type Currency = "USD" | "EUR" | "GBP";

interface GatewaySettings {
  merchantId: string;
  apiKey: string;
  baseUrl: string;
  currency: Currency;
  maxAmountCents: number;
}

class GatewayData {
  readonly #merchantId: string;
  readonly #apiKey: string;
  readonly #baseUrl: URL;
  readonly #currency: Currency;
  readonly #maxAmountCents: number;

  constructor(settings: GatewaySettings) {
    if (!/^m_[a-z0-9]{8,}$/.test(settings.merchantId)) {
      throw new Error("merchantId must look like m_xxxxxxxx");
    }
    if (!Number.isInteger(settings.maxAmountCents) || settings.maxAmountCents <= 0) {
      throw new RangeError("maxAmountCents must be a positive integer");
    }
    this.#merchantId = settings.merchantId;
    this.#apiKey = settings.apiKey;
    this.#baseUrl = new URL(settings.baseUrl);
    this.#currency = settings.currency;
    this.#maxAmountCents = settings.maxAmountCents;
    Object.freeze(this);
  }

  get merchantId(): string { return this.#merchantId; }
  get currency(): Currency { return this.#currency; }
  get maxAmountCents(): number { return this.#maxAmountCents; }

  // Return a fresh URL so callers cannot mutate the stored one.
  endpoint(path: string): URL { return new URL(path, this.#baseUrl); }

  // The key is used, never handed out.
  authorizationHeader(): string { return `Bearer ${this.#apiKey}`; }

  toJSON() {
    return { merchantId: this.#merchantId, baseUrl: this.#baseUrl.href, currency: this.#currency };
  }
}
```

主类把数据对象保存在一个只读字段中，并让它的可变状态显而易见地保持分离：

```typescript
interface ChargeRequest { orderId: string; amountCents: number; cardToken: string }
interface ChargeResult { chargeId: string; status: "succeeded" | "declined" }

class PaymentGateway {
  readonly #data: GatewayData;
  readonly #http: typeof fetch;
  #consecutiveFailures = 0; // operational state: allowed to change

  constructor(settings: GatewaySettings, http: typeof fetch = fetch) {
    this.#data = new GatewayData(settings);
    this.#http = http;
  }

  async charge(request: ChargeRequest): Promise<ChargeResult> {
    const limit = this.#data.maxAmountCents;
    if (request.amountCents > limit) {
      throw new RangeError(`amount ${request.amountCents} exceeds limit ${limit}`);
    }
    const response = await this.#http(this.#data.endpoint("/v1/charges"), {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: this.#data.authorizationHeader(),
        "idempotency-key": request.orderId,
      },
      body: JSON.stringify({
        merchant: this.#data.merchantId,
        currency: this.#data.currency,
        amount: request.amountCents,
        source: request.cardToken,
      }),
    });
    if (!response.ok) {
      this.#consecutiveFailures += 1;
      throw new Error(`charge failed with HTTP ${response.status}`);
    }
    this.#consecutiveFailures = 0;
    const body = (await response.json()) as { id: string; outcome: "succeeded" | "declined" };
    return { chargeId: body.id, status: body.outcome };
  }

  get healthy(): boolean { return this.#consecutiveFailures < 3; }

  describe() { return { ...this.#data.toJSON(), healthy: this.healthy }; }
}
```

使用它看起来和任何其他客户端一样。区别在有人试图做错事时才显现出来：

```typescript
const gateway = new PaymentGateway({
  merchantId: "m_7f3a9c21",
  apiKey: "sk_live_loaded_from_secret_store",
  baseUrl: "https://api.payments.example",
  currency: "USD",
  maxAmountCents: 500_000,
});

const result = await gateway.charge({ orderId: "ord_1042", amountCents: 12_999, cardToken: "tok_visa_4242" });
console.log(result.status);

console.log(JSON.stringify(gateway.describe()));
// {"merchantId":"m_7f3a9c21","baseUrl":"https://api.payments.example/","currency":"USD","healthy":true}

// A later "useSandbox" method has nothing to assign to:
// this.#data.baseUrl = ...  -> compile error: no setter, and #baseUrl is private to GatewayData
// this.#data = new GatewayData(...) -> compile error: #data is readonly
```

API 密钥永远不会出现在序列化的输出中，限额不会悄然改变，而构造之后唯一会变化的字段是失败计数器，这恰恰是读者预期会变化的东西。

## 何时使用

- 一个长期存在的对象（客户端、会话、配置好的服务）拥有一些在其整个生命周期中必须保持固定的属性，而且有许多人在编辑这个类。
- 秘密或标识符应当可以被类使用，却永远不会被暴露、重新赋值或序列化。
- 你在一种没有可靠的单字段不可变性的语言或代码库中工作（较早的 JavaScript、脚本语言、被无类型调用者使用的代码），并且需要一个运行时的保证。
- 这个类把只设置一次的配置与频繁变化的状态混在了一起，而你希望这种区别在代码结构中变得可见。
- 对初始值的校验分散在各个方法中，而你希望它在构造时只运行一次。

## 何时不使用

- 整个对象都可以是不可变的。把它做成一个[不可变对象](../不可变对象/)或[值对象](../值对象/)，而不是拆分它。
- 这个类很小，并且由一个人负责。直接在类本身上使用 `readonly #field`，无需第二个类型，就能获得同样的编译时和运行时保护。
- 这些值本来就是要变化的。把它们藏在 getter 后面，只是为了以后再加上 setter，这是毫无益处的繁文缛节。
- 你只需要阻止外部调用者修改一条记录。[封装记录](../封装记录/)和[移除设值函数](../移除设值函数/)能更直接地解决这个问题。
- 在性能关键的内层循环中，额外的间接和冻结的对象会造成可测量的影响（这很少见，但无论哪种假设，都要先进行性能剖析）。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 只设置一次的属性无法被覆写，即使是类自己的方法也不行 | 又多了一个需要命名、阅读并与主类保持同步的类 |
| 可变状态与配置显而易见地保持分离 | getter 增加了样板代码，尤其是在字段很多的时候 |
| 校验只在一个构造函数中运行一次 | 主类要多经过一跳来读取，有些人会觉得这很嘈杂 |
| 秘密可以被使用，而不会被暴露或序列化 | 保护是浅层的：被保存的可变对象（数组、Date、URL）除非被复制，否则仍然可以被修改 |
| 可以作为运行时的保证，而不仅仅是给类型检查器的提示 | 在拥有强大的单字段 final 或 readonly 修饰符的语言中，它在很大程度上是多余的 |

核心矛盾在于结构性的保证与简单性之间。现代 TypeScript 的 `readonly #field` 已经提供了这个模式当初被发明出来所要提供的大部分东西，所以在一个小类中，这个模式是大材小用。当一个类很大并且被共享，当只设置一次的数据是一个值得命名的内聚的组，或者当你希望把这一组数据的序列化、校验和秘密处理集中在一个地方时，它才物有所值。把它当作一条有意设立的边界来使用，而不是包裹在每一个字段外面的默认包装。

## 实现要点

- **复制可变的输入和输出。** 保存调用者的数组或 `Date`，意味着调用者仍然可以修改它。在进来时复制，在出去时返回副本（或只读视图）。Bloch 把这些称为保护性拷贝。
- **冻结数据对象。** 在构造函数的末尾调用 `Object.freeze(this)`，可以在运行时阻止添加属性和重新赋值。它是浅层的，所以嵌套的对象需要自己进行冻结或复制。
- **对于敏感值，优先使用意图揭示的方法而不是 getter。** `authorizationHeader()` 比 `get apiKey()` 更安全，因为它限制了调用者能用这个秘密做的事情。
- **控制序列化。** 在数据对象上实现 `toJSON`，不要仅仅依赖于 `JSON.stringify` 会跳过私有字段，因为以后的某次重构可能会把它们改成公开字段。
- **了解你的语言所提供的工具。** 在 TypeScript 中，`private` 和 `readonly` 在运行时会消失；`#fields` 则不会。在 Java 中，`final` 字段无需单独的类就能提供大部分保证。在 C# 中，`readonly` 字段和 `init` 专用属性也能做到同样的事情。
- **测试。** 直接测试数据类的校验。用一个伪 `fetch` 测试主类，并断言它的行为，以及 `describe()` 和日志中永远不会包含秘密。
- **不要把它与参数对象混为一谈。** 一个把构造函数参数打包在一起的设置接口关注的是便利；私有类数据模式关注的是此后谁可以写入。

## 已知应用

- SourceMaking 目录以这个名称记录了这个模式，把它列为结构型模式之一，其意图是“控制对类属性的写入访问”。
- 在私有类字段出现之前编写的 JavaScript 代码，通常使用闭包来保存只设置一次的数据，并返回一个其方法可以读取、却不能重新赋值所捕获之值的对象；[模块模式](https://en.wikipedia.org/wiki/Module_pattern)是其中最著名的形式。
- 许多 SDK 客户端把一个不可变的配置对象与使用它的客户端分开。例如，AWS SDK for Java 2.x 通过生成器构建不可变的服务客户端，于是一个客户端的地区和凭据提供者在构造之后就无法被重新赋值。

## 相关模式

- [不可变对象](../不可变对象/)：让整个对象都不可改变；私有类数据模式只冻结那些不得改变的子集，而让运行状态保持可变。
- [值对象](../值对象/)：数据类常常除了名字之外就是一个值对象，按内容进行比较，没有标识。
- [信息隐藏](../信息隐藏/)：这个模式在单个类内部所应用的原则。
- [封装记录](../封装记录/)：把原始数据包装进一个带有受控访问的对象中的重构手法，常常是迈向这个模式的第一步。
- [移除设值函数](../移除设值函数/)：为那些应当在构造之后固定下来的字段移除 setter 的重构手法。
- [备忘录模式](../备忘录模式/)：同样把一个对象的状态打包进一个独立的对象中，但目的是捕获和恢复它，而不是阻止写入。
- [可变数据](../可变数据/)：这个模式针对一组特定字段所防范的代码坏味道。

## 参考文献与延伸阅读

- SourceMaking，“Private Class Data”。<https://sourcemaking.com/design_patterns/private_class_data>
- David L. Parnas，“On the Criteria To Be Used in Decomposing Systems into Modules”，*Communications of the ACM*，15(12)，1972 年。关于信息隐藏的奠基性论文。<https://doi.org/10.1145/361598.361623>
- Joshua Bloch，*Effective Java*，第 3 版，Addison-Wesley，2018 年。参见“Minimize the accessibility of classes and members”“Minimize mutability”和“Make defensive copies when needed”。
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。参见“Encapsulate Record”“Encapsulate Variable”和“Remove Setting Method”。<https://martinfowler.com/books/refactoring.html>
- MDN Web Docs，“Private elements”。<https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Classes/Private_elements>
- TypeScript 手册，“Classes”，涵盖了 `readonly`、`private` 和 ECMAScript 私有字段。<https://www.typescriptlang.org/docs/handbook/2/classes.html>
- Wikipedia，“Encapsulation (computer programming)”。<https://en.wikipedia.org/wiki/Encapsulation_(computer_programming)>
