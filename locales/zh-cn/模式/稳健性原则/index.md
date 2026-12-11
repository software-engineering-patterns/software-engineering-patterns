---
title: 稳健性原则
slug: 稳健性原则
category: principles
kind: principle
summary: 发送时要保守，接收时要宽容，同时清楚地知道宽容在什么地方会变成一种负担。
aliases:
  - 波斯特尔法则
  - Postel's Law
  - Postel's Principle
tags:
  - protocols
  - interoperability
  - api-design
  - integration
related:
  - 容错读取者
  - 快速失败
  - 输入验证
  - 解析-而非验证
  - 消费者驱动契约
  - api-版本控制
  - 防腐层
  - 最小惊讶原则
---
# 稳健性原则

## 概要

稳健性原则常被称为波斯特尔法则（Postel's Law），它建议一个系统对自己产出的东西要严格，对自己接收的东西要宽容。它是为网络协议而写的，在那里，各自独立构建的实现必须能够协同工作，尽管它们对规范有一些细微的误读。它帮助了早期互联网的成长，而几十年的经验也揭示了它的代价：永无止境的宽容会让错误变成永久性的。今天的最佳实践毫无保留地保留了前半句，而有意识地、审慎地应用后半句。

## 表述

Jon Postel 在 1980 年的传输控制协议（TCP）规范 RFC 761 中写道：

> TCP 的实现应当遵循一条一般性的稳健性原则：在自己所做的事情上要保守，在从别人那里接受的东西上要宽容。

RFC 1122（1989 年），即互联网主机的需求规范，把它重新表述为“接收时要宽容，发送时要保守”，并补充说，软件应当被编写得能够应对每一种可以想象到的错误，同时假定网络中满是恶意的实体，它们发送的数据包被设计成会产生最坏的可能效果。

## 起源

[Jon Postel](https://en.wikipedia.org/wiki/Jon_Postel) 编辑了许多早期的互联网协议规范。在那个时代，规范很短，用英语写成，并由不同的团队在差异极大的机器上实现。含糊之处在所难免。如果每一个实现都拒绝任何稍有不寻常的东西，那么两个在精神上都正确的实现可能会拒绝彼此交谈。宽容让网络在规范逐渐成熟的同时得以运转。

这条原则远远传播到了 TCP 之外：传播到电子邮件、HTTP，尤其是网页浏览器，众所周知，浏览器会渲染损坏的 HTML，而不是拒绝它。最后这个例子也成了反对这条原则的主要证物。因为浏览器接受格式错误的标记，作者们就产出它，而每一个新的浏览器都不得不重现占主导地位的那一个浏览器的错误处理。HTML5 规范最终把如何解析损坏的文档确切地标准化了，把多年来意外形成的宽容变成了数千行必需的行为。

sendmail 的作者 Eric Allman 在“The Robustness Principle Reconsidered”（*ACM Queue*，2011 年）中重新审视了这条原则，描述了宽容的接收如何让电子邮件既具备了互操作性，又成了一个安全上的难题。2023 年，互联网架构委员会（IAB）发布了 RFC 9413，“Maintaining Robust Protocols”，作者是 Martin Thomson 和 David Schinazi。它认为，容忍偏差会让偏差不断累积，直到它们变成事实上的要求，而协议的维护者应当主动地维护规范和实现，修复偏差，而不是吸收它们。

## 解释

这条原则的两半有着截然不同的风险特征。

**发送时要保守。** 这一半没有争议。精确地发出规范或契约所说的东西：格式良好的消息、规范的编码、没有其他各方可能会误读的可选字段、没有未记录的扩展。每一个对等方，包括最严格的那一个，都能处理你的输出。

**接收时要宽容。** 这一半是需要判断的地方。有些宽容显然是好的：忽略 JSON 负载中的未知字段，让发送方可以增加特性而不破坏你；接受一个你无法修复的合作伙伴发来的 `true` 和 `"true"`；或者按照规范所说，以不区分大小写的方式对待头部名称。这就是[容错读取者](../容错读取者/)模式背后的思想。

其他的宽容则是危险的：

- **对含糊的输入进行猜测。** 如果一个金额以 `"1,234"` 的形式到达，它是一千二百三十四，还是一点二三四？猜测会造成悄无声息的数据损坏。
- **与安全相关的宽松。** 当两个组件以不同的方式解析同样的输入时，攻击者会利用这种差别。HTTP 请求走私利用了代理和服务器在消息长度上的分歧；许多注入攻击利用了宽松的解析器。
- **让缺陷根深蒂固。** 如果你的服务悄悄地接受一个合作伙伴格式错误的时间戳，那么这个合作伙伴永远都不会知道。一年之后，有十几个合作伙伴发送格式错误的时间戳，而你的“宽容”现在成了这个协议中一个未记录的部分。

遵循 RFC 9413 的现代解读是：对契约明确允许变化的东西（扩展、未知字段、顺序）要宽容，对影响含义的东西要严格，并让每一个被容忍的偏差都可见，使它可以在源头得到修复。

## 示例

一个订单管理服务从好几个销售渠道接收订单 webhook。有些渠道发送的负载略有不同。下面是一个有判断地应用这条原则的解析器。

```typescript
interface Order {
  readonly orderId: string;
  readonly currency: "USD" | "EUR" | "GBP";
  readonly totalCents: number;
  readonly placedAt: Date;
}

type ParseResult =
  | { ok: true; order: Order; deviations: string[] }
  | { ok: false; errors: string[] };

const CURRENCIES = new Set(["USD", "EUR", "GBP"]);

export function parseOrderWebhook(raw: unknown): ParseResult {
  const errors: string[] = [];
  const deviations: string[] = [];

  if (typeof raw !== "object" || raw === null) return { ok: false, errors: ["payload is not an object"] };
  const body = raw as Record<string, unknown>;
  // Liberal: unknown fields are ignored, so senders can add new ones safely.

  const orderId = body.order_id;
  if (typeof orderId !== "string" || orderId.trim() === "") errors.push("order_id must be a non-empty string");

  // Liberal where meaning is unambiguous: currency case and whitespace.
  let currency = body.currency;
  if (typeof currency === "string" && currency !== currency.trim().toUpperCase()) {
    deviations.push(`currency "${currency}" normalized`);
    currency = currency.trim().toUpperCase();
  }
  if (typeof currency !== "string" || !CURRENCIES.has(currency)) errors.push(`unsupported currency: ${String(body.currency)}`);

  // Strict where meaning is ambiguous: amounts must be integer cents, never "12,50" or 12.5.
  const total = body.total_cents;
  if (typeof total !== "number" || !Number.isSafeInteger(total) || total < 0) {
    errors.push(`total_cents must be a non-negative integer, got ${JSON.stringify(total)}`);
  }

  // Strict: timestamps must carry an explicit offset; a bare local time is a guess.
  const placedAtRaw = body.placed_at;
  const hasOffset = typeof placedAtRaw === "string" && /(Z|[+-]\d{2}:\d{2})$/.test(placedAtRaw);
  const placedAt = hasOffset ? new Date(placedAtRaw) : new Date(Number.NaN);
  if (Number.isNaN(placedAt.getTime())) errors.push("placed_at must be an ISO 8601 timestamp with offset");

  if (errors.length > 0) return { ok: false, errors };
  return {
    ok: true,
    order: { orderId: orderId as string, currency: currency as Order["currency"], totalCents: total as number, placedAt },
    deviations,
  };
}

// Conservative in what we send: one canonical shape, always.
export function serializeOrderEvent(order: Order): string {
  return JSON.stringify({
    order_id: order.orderId,
    currency: order.currency,
    total_cents: order.totalCents,
    placed_at: order.placedAt.toISOString(),
  });
}

// Usage in the webhook handler.
declare const metrics: { increment(name: string, tags: Record<string, string>): void };

export function handleWebhook(channel: string, raw: unknown): { status: number; body: unknown } {
  const result = parseOrderWebhook(raw);
  if (!result.ok) {
    return { status: 422, body: { errors: result.errors } }; // tell the sender exactly what is wrong
  }
  for (const d of result.deviations) {
    metrics.increment("webhook.deviation", { channel, kind: d.split(" ")[0] ?? "unknown" });
  }
  return { status: 202, body: { accepted: result.order.orderId } };
}
```

这个解析器忽略未知字段，并规范化货币代码的大小写，因为两者都不会改变订单的含义。它拒绝含糊的金额和没有时区偏移的时间戳，因为猜测会冒着扣错金额或订错日期的风险。它把每一个被容忍的偏差作为按渠道统计的指标报告出来，使集成团队可以要求渠道修复它的负载。并且，它以一种规范的形式序列化发出的事件。

## 何时使用

- 与许多你无法控制的独立实现进行互操作时，例如公共协议、合作伙伴集成和文件格式。
- 消费不断演进的 API 时，在那里忽略未知字段让提供方无需协调发布就可以增加特性。
- 产出任何类型的输出时：发送时保守几乎总是对的。
- 读取用户输入的数据时，在那里细微的、不含糊的差异（首尾的空白、代码中的字母大小写）很常见。
- 在新旧格式必须共存一段时间的迁移期间。

## 何时不使用

- 对安全敏感的解析：身份认证令牌、签名、请求分帧，以及任何两个解析器可能会产生分歧的地方。
- 其解读会改变含义的含糊值：金钱、日期、单位、标识符。
- 由同一个组织拥有的内部服务，在那里修复发送方比永远容忍它更便宜。优先使用[快速失败](../快速失败/)和[消费者驱动契约](../消费者驱动契约/)。
- 新的协议和格式，在那里从第一天起就保持严格，可以让坏习惯永远无法形成。
- 当没有人会看到这些偏差时。没有任何报告的悄无声息的宽容，正是缺陷变成标准的途径。

## 应用该原则

1. **把扩展点与含义分开。** 事先决定一条消息的哪些部分可以变化（未知字段、可选部分、顺序），哪些部分必须精确（类型、单位、必需字段）。
2. **在边界处解析为严格的类型。** 在边缘宽松地接收，然后转换成一个精确的内部类型，就像在[解析-而非验证](../解析-而非验证/)中那样。边界之后的代码永远不会看到宽松的形式。
3. **规范化，而不是猜测。** 去除首尾空白是规范化。为一个不带时区的时间戳选择一个时区是猜测。
4. **让宽容可以被观察到。** 把每一个被接受的偏差连同其来源一起记录或计数，并审查这些数字。
5. **把修复推向上游。** 用这些数字促使发送方修复它们的输出，然后收紧解析器。RFC 9413 把这称为主动维护。
6. **发出规范的输出**，并用一个严格的校验器或模式来测试它。

## 误用与局限

这条原则很容易被误读为“接受任何东西”。这种解读会造就这样的系统：每一个发送方的每一个缺陷，都变成了每一个接收方的一项永久性要求。浏览器正是出于这个原因，花了多年时间对彼此的错误恢复进行逆向工程。

它也与安全相冲突。当一个宽松的组件位于一个严格的组件前面，或者两个宽松的组件以不同的方式解读输入时，攻击者就可以精心构造出让每个组件读出不同内容的消息。严格的、单一的、规定明确的解析是一种安全控制措施，这就是为什么[输入验证](../输入验证/)偏爱白名单，而不是宽容。

最后，宽容会把失败隐藏起来，不让那些本可以修复它们的人看到。一个格式错误的消息被悄悄接受的发送方，没有任何理由去改变。让任何宽容都伴随着可见的反馈。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 能与不完美的实现进行互操作 | 让错误扩散，并变成事实上的标准 |
| 让发送方可以演进而不破坏接收方 | 宽松的解析会造成安全漏洞 |
| 让迁移和合作伙伴集成更加平滑 | 把别人缺陷的代价推给了每一个接收方 |
| 保守的输出可以与最严格的对等方协同工作 | 把缺陷隐藏起来，不让那些本可以修复它们的人看到 |
| 在输入略有偏差时提高了可用性 | 对含糊的输入进行猜测会造成悄无声息的损坏 |

核心矛盾在于短期的互操作性与长期的健康之间。宽容的接收让今天的集成得以运转，而每一个被容忍的偏差都让这个协议在明天更难被正确地实现。解决办法是只在契约欢迎变化的地方宽容，在含义攸关的地方严格，并对你所接受的每一个偏差大声地说出来。

## 相关模式

- [容错读取者](../容错读取者/)：针对“宽容”这一半的具体集成模式，只读取你需要的东西，忽略其余的部分。
- [快速失败](../快速失败/)：相反的本能，尽早而响亮地拒绝不良的输入；把它用于承载含义的字段和内部契约。
- [输入验证](../输入验证/)：限制接收可以宽容到什么程度的安全实践。
- [解析-而非验证](../解析-而非验证/)：在边界处把宽松的输入转换为严格的类型。
- [消费者驱动契约](../消费者驱动契约/)：让提供方确切地知道消费者依赖于什么，减少了对猜测的需要。
- [API 版本控制](../api-版本控制/)：显式地处理不兼容的变更，而不是依赖于宽容。
- [防腐层](../防腐层/)：一条翻译边界，对一个混乱的外部模型的宽容就应当放在这里。
- [最小惊讶原则](../最小惊讶原则/)：对含糊的输入进行猜测，是令人惊讶的结果的常见来源。

## 参考文献与延伸阅读

- Jon Postel（编），RFC 761，“DoD Standard Transmission Control Protocol”，1980 年，第 2.10 节。<https://www.rfc-editor.org/rfc/rfc761>
- R. Braden（编），RFC 1122，“Requirements for Internet Hosts: Communication Layers”，1989 年，第 1.2.2 节。<https://www.rfc-editor.org/rfc/rfc1122>
- Martin Thomson 和 David Schinazi，RFC 9413，“Maintaining Robust Protocols”，2023 年。<https://www.rfc-editor.org/rfc/rfc9413>
- Eric Allman，“The Robustness Principle Reconsidered”，*ACM Queue*，第 9 卷第 6 期，2011 年。
- Martin Fowler，“TolerantReader”，martinfowler.com，2011 年。<https://martinfowler.com/bliki/TolerantReader.html>
- WHATWG，“HTML Living Standard”，第 13.2 节“Parsing HTML documents”。<https://html.spec.whatwg.org/multipage/parsing.html>
- Wikipedia，“Robustness principle”。<https://en.wikipedia.org/wiki/Robustness_principle>
- Alexis King，“Parse, don't validate”，2019 年。<https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/>
