---
title: 字符串类型化
slug: 字符串类型化
category: anti-patterns
kind: anti-pattern
summary: 那些拥有结构、规则或一组固定选项的值被当作普通的字符串传来传去，于是类型系统无法捕捉错误，而每一个使用方都必须再次解析和验证它们。
aliases:
  - 字符串类型化
  - 字符串类型化代码
  - 魔法字符串
  - Stringly-typed code
  - String typing
  - Magic strings
tags:
  - type-safety
  - domain-modeling
  - typescript
  - maintainability
related:
  - 基本类型偏执
  - 值对象
  - 品牌类型
  - 解析-而非验证
  - 代数数据类型
  - 以对象取代基本类型
  - 智能构造器
  - 魔法数字
---
# 字符串类型化

## 概要

字符串类型化的代码在本应使用一个更具体的类型的地方使用了 `string`：订单状态、货币代码、标识符、日期、金额、事件名称、配置键，甚至被编码为逗号分隔文本的列表。其中每一个都有规则（一组固定的值、一种格式、一个不同于其他字符串的含义），但作为普通的字符串，在编译器看来它们是可以互换的。拼写错误能通过编译，参数会悄无声息地互换，而解析和验证的代码在使用这个值的每一个地方都被重复了一遍。

## 别名

这个术语是对“强类型”（strongly typed）的一个双关（参见[强类型与弱类型](https://en.wikipedia.org/wiki/Strong_and_weak_typing)）。Jeff Atwood 在他 2012 年的 Coding Horror 文章“New Programming Jargon”中收录了“Stringly Typed”，这是一份来自 Stack Exchange 网络、由社区贡献的术语列表，他把这个条目归功于 Mark Simpson。一个密切相关的想法是[魔法字符串](https://en.wikipedia.org/wiki/Magic_string)：一个散布在代码之中、带有特殊含义的字面量，它是[魔法数字](../魔法数字/)在字符串方面的对应物。

## 症状

- **参数全都是字符串的函数。** `createShipment(orderId: string, carrier: string, service: string, weight: string, shipDate: string)`。
- **在许多地方键入的同一个字面量。** `"pending_payment"` 出现在二十个文件之中，而其中一个写的是 `"pending-payment"`。
- **在每一次使用时进行解析。** `parseFloat(order.total)`、`new Date(sub.renewsAt)`、`tags.split(",")` 在每一个使用方中重复出现。
- **编码在字符串内部的结构。** 用 `"US:CA:94107"` 作为一个地址键，用 `"admin|billing|support"` 表示角色，以及某人会按连字符拆分的 `"2026-Q4"`。
- **参数互换的缺陷。** 一个顾客 ID 被传递到了期望一个订单 ID 的地方，直到生产环境中才被发现，因为两者都是 `string`。
- **对字符串进行的 switch，带着一个隐藏拼写错误的默认分支。** `switch (event.type)` 带着一个 `default: break;`，悄无声息地忽略了 `"order.shiped"`。
- **被当作对象使用的字典。** 对于一个已知形状的数据使用 `Record<string, string>`，并用 `settings["retryCount"]` 来读取。

## 成因

- **字符串是最小公分母。** HTTP、JSON（JavaScript 对象表示法）、CSV、环境变量和数据库列都给你字符串，而阻力最小的路径就是把它们保留为字符串。
- **类型让人感觉是一种繁文缛节。** 为“只是一个状态”声明一个联合类型或一个值对象，在当时看起来有些小题大做。
- **晚发现的结构。** 一个字段一开始是自由文本，后来获得了规则（“必须是这五个之一”），而没有人回头重新审视它的类型。
- **序列化格式向内泄漏。** JSON 载荷的形状变成了领域模型的形状。
- **动态语言的习惯。** 在没有静态类型的语言中，一切都用字符串的成本更低，而这个习惯被带到了 TypeScript 之中。
- **把灵活性当作目标。** “我们以后可能需要新的状态，所以就让它保持为一个字符串吧”，这是用已知的安全性去换取投机性的灵活性。

## 后果

- **错误能通过编译。** 一个拼错的状态、一个互换了的 ID 或者一个小写的货币代码都能通过类型检查，然后在运行时失败，或者更糟，不失败而是存储了错误的数据。
- **验证是重复的、不一致的。** 每一个使用方都检查（或者忘了检查）格式，而这些检查会逐渐产生分歧。
- **重构变成了搜索和替换。** 重命名一个状态意味着要用 grep 搜索一个字面量，并希望你找到了每一个变体，包括那些通过拼接构造出来的变体。
- **丢失的 IDE（集成开发环境）支持。** 没有自动补全，没有“查找所有引用”，没有穷尽性检查。
- **精度和区域设置方面的缺陷。** 作为 `"19.99"` 的金额经过 `parseFloat`，沾上了浮点数的舍入误差，并在一个写作 `"19,99"` 的区域设置中再次出错。
- **安全漏洞。** 承载着结构的字符串，例如 SQL 片段、文件路径或 HTML，当它们通过拼接、而不是从带类型的部分构建出来时，会招致注入攻击。

## 示例

一个履约服务创建发货单，并对订单事件作出反应。一切都是字符串。

```typescript
interface Shipment {
  orderId: string;
  carrier: string; // "ups" | "fedex" | "usps" ... by convention
  service: string; // "ground" | "2day" | "overnight"
  weightKg: string;
  shipDate: string; // "YYYY-MM-DD", hopefully
  status: string;
}

declare const db: { insertShipment(s: Shipment): Promise<void>; customerForOrder(orderId: string): Promise<string> };
declare const notify: (customerId: string, template: string) => Promise<void>;

export async function createShipment(orderId: string, customerId: string, carrier: string, service: string, weight: string, shipDate: string) {
  if (!["ups", "fedex", "usps"].includes(carrier.toLowerCase())) throw new Error("bad carrier");
  const kg = parseFloat(weight);
  if (Number.isNaN(kg)) throw new Error("bad weight");
  await db.insertShipment({ orderId, carrier: carrier.toLowerCase(), service, weightKg: String(kg), shipDate, status: "created" });
  await notify(customerId, "shipment_created");
}

export async function onOrderEvent(event: { type: string; orderId: string }) {
  switch (event.type) {
    case "order.paid":
      // Arguments in the wrong order: customer ID and order ID are both strings.
      await createShipment(await db.customerForOrder(event.orderId), event.orderId, "UPS", "2-day", "1.5", "12/11/2026");
      break;
    case "order.canceld": // typo: never matches
      break;
    default:
      break;
  }
}
```

这段代码在没有任何警告的情况下通过了编译，而它包含四个缺陷。顾客 ID 和订单 ID 被互换了。服务 `"2-day"` 与承运商集成所期望的 `"2day"` 不匹配。日期是美国的月/日格式，而不是数据库列所假设的 ISO 8601 格式。而且被取消的订单永远不会被处理，因为 `"order.canceld"` 永远不会与真正的事件类型匹配。每一个缺陷都将由一位顾客来发现。

## 重构后的方案

给每一个概念一个编码了它的规则的类型，并在系统的边缘处一次性地把字符串转换为这些类型。在内部，代码只使用这些精确的类型。这是应用于日常值的[解析，而非验证](../解析-而非验证/)。

**封闭的集合变成字面量联合类型。** TypeScript 的字符串字面量联合类型让线路格式保持可读，同时为你提供自动补全和穷尽性检查。

**标识符变成品牌类型。** 一个[品牌类型](../品牌类型/)给一个字符串添加了一个编译时的标签，使 `OrderId` 和 `CustomerId` 无法被互换，并且没有任何运行时成本。

**有结构的值变成对象。** 重量、日期和金额变成[值对象](../值对象/)或恰当的内置类型，通过一个会拒绝无效输入的[智能构造器](../智能构造器/)来创建。

**事件类型变成一个可辨识联合**，即一个[代数数据类型](../代数数据类型/)，使编译器知道每一种情况。

```typescript
type Brand<T, B extends string> = T & { readonly __brand: B };
export type OrderId = Brand<string, "OrderId">;
export type CustomerId = Brand<string, "CustomerId">;

export const carriers = ["ups", "fedex", "usps"] as const;
export type Carrier = (typeof carriers)[number];
export type ServiceLevel = "ground" | "two-day" | "overnight";

export interface Weight { readonly grams: number }
export type IsoDate = Brand<string, "IsoDate">; // YYYY-MM-DD

export type ParseResult<T> = { ok: true; value: T } | { ok: false; error: string };

export function parseCarrier(raw: string): ParseResult<Carrier> {
  const v = raw.trim().toLowerCase();
  return (carriers as readonly string[]).includes(v) ? { ok: true, value: v as Carrier } : { ok: false, error: `unknown carrier "${raw}"` };
}

export function parseWeightKg(raw: string): ParseResult<Weight> {
  const kg = Number(raw);
  return Number.isFinite(kg) && kg > 0 ? { ok: true, value: { grams: Math.round(kg * 1000) } } : { ok: false, error: `invalid weight "${raw}"` };
}

export function parseIsoDate(raw: string): ParseResult<IsoDate> {
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(raw) && !Number.isNaN(Date.parse(raw));
  return valid ? { ok: true, value: raw as IsoDate } : { ok: false, error: `expected YYYY-MM-DD, got "${raw}"` };
}

type ShipmentStatus = "created" | "label-printed" | "in-transit" | "delivered";
interface Shipment { orderId: OrderId; carrier: Carrier; service: ServiceLevel; weight: Weight; shipDate: IsoDate; status: ShipmentStatus }

declare const db: { insertShipment(s: Shipment): Promise<void>; customerForOrder(id: OrderId): Promise<CustomerId>; cancelShipments(id: OrderId): Promise<void> };
type NotificationTemplate = "shipment-created" | "shipment-canceled";
declare const notify: (customerId: CustomerId, template: NotificationTemplate) => Promise<void>;

export async function createShipment(orderId: OrderId, customerId: CustomerId, carrier: Carrier, service: ServiceLevel, weight: Weight, shipDate: IsoDate) {
  await db.insertShipment({ orderId, carrier, service, weight, shipDate, status: "created" });
  await notify(customerId, "shipment-created");
}

export type OrderEvent =
  | { type: "order.paid"; orderId: OrderId; weight: Weight; shipDate: IsoDate }
  | { type: "order.canceled"; orderId: OrderId };

export async function onOrderEvent(event: OrderEvent): Promise<void> {
  switch (event.type) {
    case "order.paid": {
      const customerId = await db.customerForOrder(event.orderId);
      // Swapping orderId and customerId here is now a compile error.
      await createShipment(event.orderId, customerId, "ups", "two-day", event.weight, event.shipDate);
      return;
    }
    case "order.canceled":
      await db.cancelShipments(event.orderId);
      return;
    default: {
      const unreachable: never = event; // adding an event type without handling it fails to compile
      throw new Error(`unhandled event ${JSON.stringify(unreachable)}`);
    }
  }
}

// Usage at the boundary, where raw strings arrive from a message queue.
const weight = parseWeightKg("1.5");
const date = parseIsoDate("2026-12-11");
if (weight.ok && date.ok) {
  await onOrderEvent({ type: "order.paid", orderId: "ord_9QX2" as OrderId, weight: weight.value, shipDate: date.value });
}
```

原始代码中的所有四个缺陷现在要么是编译错误，要么在边界处被拒绝。线路格式可以保持字符串化（JSON 没有其他选择），但字符串在解析器那里就止步了。在一个真实的服务中，消息消费者处的一个模式验证库会直接产生 `OrderEvent` 值。

当你在 TypeScript 中这样做时，会遇到几个选择：

- **联合类型还是枚举？** 字符串字面量联合类型在编译时会被擦除，序列化为它们自身，并且与 JSON 配合得很好。TypeScript 的 `enum` 声明会生成运行时对象，并有一些令人意外的行为，所以许多团队更喜欢一个 `const` 数组加上一个派生的联合类型，就像上面的 `carriers` 那样，它还为你提供了一个用于验证的运行时列表。
- **品牌只存在于编译时。** 诸如 `"ord_9QX2" as OrderId` 之类的类型断言会绕过检查，所以要把类型断言保留在解析器和测试夹具之中。如果一个标识符还有一条格式规则，就在断言之前在解析器中检查它。
- **运行时检查仍然很重要。** 类型在程序运行时就消失了。任何来自外部的东西（HTTP 请求体、队列消息、环境变量、数据库行）都必须经过一个解析器，否则这些类型只是一种礼貌的虚构。
- **让值对象保持小巧。** 一个带有克数和几个转换方法的 `Weight` 就足够了。目标是让无效的值无法被表示，而不是构建一个单位库。

增量式地进行这项修改。从导致缺陷最多的那个概念开始，通常是标识符或状态。引入类型，在一个调用点上使用[以对象取代基本类型](../以对象取代基本类型/)，然后让编译器引导你找到其余的地方。当一种字符串格式确实是正确的表示方式时，TypeScript 的[模板字面量类型](https://www.typescriptlang.org/docs/handbook/2/template-literal-types.html)也可以为有结构的字符串提供类型，例如 `` `order.${"paid" | "canceled"}` ``。

## 何时使用

在少数几种情况下，普通的字符串是一个合理的选择：

- **真正自由形式的文本。** 用户输入的名字、描述、评论和地址没有一个封闭的值集合。包装它们不会增加任何东西。
- **在序列化的边界处。** 线路格式、数据库列和日志行从本质上就是字符串。在那里让它们保持为字符串，并在进入时立即进行转换。
- **由别人控制的开放式集合。** 标签、来自一个远程服务的功能开关名称，或者由商家定义的产品属性，可能确实是没有边界的。验证格式，但不要假装知道完整的集合。
- **用完即弃的脚本。** 一次读取一个 CSV 并把它写到别处的一次性迁移，不需要一个领域模型。
- **与动态系统的互操作。** 有些插件或脚本接口从设计上就交换字符串；把它们限制在一个适配器之中。

## 何时不使用

- **当值有一组固定的选项时。** 状态、角色、货币和事件类型属于联合类型或枚举。
- **当值有一种格式时。** 日期、电子邮件、电话号码、邮政编码和金额需要一个保证其有效性的类型。
- **当几个字符串参数并排放在一起时。** 可能被互换的标识符应当是不同的类型。
- **当字符串编码了结构时。** 如果你为了取出其中的部分而拆分它、切片它或者对它使用正则表达式，那么它就应当是一个拥有那些部分的对象。
- **当你对它进行 switch 时。** 一个对字符串的 switch 值得一个穷尽的联合类型，使新的情况不会被遗忘。
- **当它流入一个查询、一个路径或标记之中时。** 从带类型的部分构建这些东西，以避免注入。

## 相关模式

- [基本类型偏执](../基本类型偏执/)：把基本类型用于领域概念这一更宽泛的代码异味；字符串类型化的代码是它最常见、最极端的形式。
- [值对象](../值对象/)：经典的替代方案，一个携带着它自己的验证和行为的小型不可变对象。
- [品牌类型](../品牌类型/)：一种针对标识符和格式化字符串的、轻量级的编译时区分。
- [解析，而非验证](../解析-而非验证/)：在边界处一次性地把字符串转换为精确的类型。
- [智能构造器](../智能构造器/)：保证只有有效的值才会存在的工厂函数。
- [代数数据类型](../代数数据类型/)：用于事件和状态的、带有穷尽性检查的可辨识联合。
- [以对象取代基本类型](../以对象取代基本类型/)：把一个字符串字段移到一个恰当的类型的重构手法。
- [魔法数字](../魔法数字/)：数字方面的兄弟，散布在代码之中的、没有解释的字面量。

## 参考文献与延伸阅读

- Jeff Atwood，“New Programming Jargon”，Coding Horror，2012 年。<https://blog.codinghorror.com/new-programming-jargon/>
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。描述了 Primitive Obsession 这种异味以及 Replace Primitive with Object 这种重构手法。<https://refactoring.com/catalog/replacePrimitiveWithObject.html>
- Alexis King，“Parse, don't validate”，2019 年。<https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/>
- Scott Wlaschin，*Domain Modeling Made Functional*，Pragmatic Bookshelf，2018 年。展示了如何用类型对领域进行建模，使无效的状态无法被表示。
- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年。对值对象的最初论述。
- TypeScript Handbook，“Template Literal Types”。<https://www.typescriptlang.org/docs/handbook/2/template-literal-types.html>
- TypeScript Handbook，“Narrowing”，包括可辨识联合和穷尽性检查。<https://www.typescriptlang.org/docs/handbook/2/narrowing.html>
- Wikipedia，“Magic string”。<https://en.wikipedia.org/wiki/Magic_string>
- Wikipedia，“Strong and weak typing”。<https://en.wikipedia.org/wiki/Strong_and_weak_typing>
