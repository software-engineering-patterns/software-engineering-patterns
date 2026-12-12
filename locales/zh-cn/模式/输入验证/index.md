---
title: 输入验证
slug: 输入验证
category: security
kind: pattern
summary: 对照一个严格的、正面的允许内容描述，检查每一份跨越信任边界的数据，并在你的代码对它采取行动之前拒绝其他任何东西。
aliases:
  - 允许列表验证
  - 数据验证
  - Allowlist Validation
  - Data Validation
tags:
  - injection
  - owasp
  - trust-boundary
  - robustness
related:
  - 解析-而非验证
  - 输出编码
  - 参数化查询
  - 纵深防御
  - 故障安全默认
  - 完全仲裁
  - 值对象
  - 无效消息通道
---
# 输入验证

## 概要

输入验证在数据进入你的系统的地方（一个 HTTP 请求、一条来自队列的消息、一次文件上传、一个 webhook），对照一个关于什么是可接受的精确描述来检查数据：类型、长度、范围、格式和允许的值。任何不匹配的东西都会在业务逻辑看到它之前被拒绝。它是一个早期的、廉价的过滤器，可以消除整类的缺陷和攻击，但它并不能取代对输出进行编码或对查询进行参数化。

## 别名

允许列表验证（allowlist validation，较早的文献称为“白名单验证”）、数据验证（data validation）、正面验证（positive validation）。

## 意图

确保只有格式良好的、在语义上合理的数据才能进入系统，使下游的代码可以依赖它的形状，而攻击者只有尽可能少的空间来偷偷带入意料之外的值。

## 问题

设想一个网上商店的订单 API。这个端点接受包含一个 SKU、一个数量、一个配送国家、一个优惠码以及一条可选的礼品留言的 JSON。第一个实现读取 `req.body`，并把各个字段传递下去。

不到一个月，奇怪的事情就发生了。有人提交了一个 `-3` 的数量，订单总额变成了负数，这给一张从未被扣过款的卡发放了一笔退款。有人把数量 `"10"` 作为一个字符串发送，库存服务进行了拼接而不是加法。一条 4 MB 的礼品留言塞满了一个数据库列，让装箱单渲染器慢得像爬行。一个请求体中带有 `"isStaff": true` 的请求，结果被直接复制到了订单记录中，给出了一个员工折扣；这是一个[批量赋值漏洞](https://en.wikipedia.org/wiki/Mass_assignment_vulnerability)。一个包含单引号的优惠码破坏了一个手工构建的 SQL 字符串。

每一个缺陷都位于不同的地方，而每一个修复都是深埋在业务代码中的一个零散的 `if`。没有人能说出这个 API 实际上接受什么，因为答案是“恰好存活下来的任何东西”。

## 背景与制约因素

- **每一个边界都是一个攻击面。** 请求、头部、cookie、查询字符串、文件、消息以及来自第三方 API 的响应都可能携带恶意的或格式错误的数据。
- **业务代码希望信任它的输入。** 在每一个函数中检查类型和范围会让代码变得嘈杂，而且仍然会遗漏一些情况。
- **允许列表是严格的；拒绝列表会有漏洞。** 列出允许的东西是精确的。列出禁止的东西总会遗漏某种编码、某个 Unicode 变体或者某种新的攻击。
- **用户会犯无心的错误。** 验证必须用一个合法的客户端可以据以行动的消息来拒绝错误的数据。
- **有效性取决于含义，而不仅仅是语法。** 一个 999 的数量是一个有效的整数，也是一个可疑的订单。一个过去的配送日期可以被正常解析，却毫无意义。
- **数据被用在许多输出上下文中。** 一个在 SQL 中安全的字符串不一定在 HTML 或一个 shell 命令中也安全，所以单靠验证无法保证下游的安全。

## 解决方案

为每一个输入定义一个关于什么是被允许的正面规约，并在数据到达业务逻辑之前在信任边界处强制执行它。拒绝不符合的东西；不要试图去修复它。

验证分为两层：

- **语法验证**检查形式：正确的类型、长度限制、字符集、一种格式，例如一个 ISO 8601 日期，以及是否属于一个固定的集合（国家代码、货币代码）。
- **语义验证**检查在上下文中的含义：数量介于 1 和每单限额之间，开始日期早于结束日期，优惠码存在并且没有过期，被引用的订单属于调用者。

参与者有：

- **信任边界**：来自一个不太受信任的来源的数据进入的地方，例如一个 HTTP 处理器、一个消息消费者或一个文件导入器。
- **模式**：对可接受输入的声明式的、正面的描述，包括限制和允许的值。
- **验证器**：应用模式，收集每一个违规之处，然后要么返回一个有类型的、受信任的值，要么返回一个结构化的拒绝。
- **业务逻辑**：只接收经过验证的值，永远不接触原始输入。

理想情况下，验证器不只是说是或否，而是返回一个具有更精确类型的新值。这个思想有它自己的条目，[解析-而非验证](../解析-而非验证/)：验证决定输入是否可以接受，而解析则把它已经被检查过的证明交给调用者。

验证降低了风险，但它并不是对抗[注入](https://en.wikipedia.org/wiki/Code_injection)的主要防御。一个像 O'Brien 这样的合法姓氏包含一个引号，而一条合法的产品评论可以包含尖括号。在数据被使用的地方保证它的安全：对数据库使用[参数化查询](../参数化查询/)，对 HTML 和其他解释器使用[输出编码](../输出编码/)。

## 结构

```mermaid
flowchart LR
    Client -- raw JSON --> Handler[HTTP handler]
    Handler --> Size{Size and content type OK?}
    Size -- no --> Reject[400 or 413 with problem details]
    Size -- yes --> Syntax{Matches schema?}
    Syntax -- no --> Reject
    Syntax -- yes --> Semantic{Makes sense in context?}
    Semantic -- no --> Reject422[422 with field errors]
    Semantic -- yes --> Domain[Business logic with typed value]
```

廉价的检查首先运行：在请求体甚至还没有被解析之前，检查请求大小和内容类型。然后模式检查结构，并丢弃或拒绝未知的字段。需要一次数据库查找的语义检查最后运行，作用于已知格式良好的数据之上。业务逻辑接收一个有类型的对象，而永远不会接收原始的请求体。

## 示例

这个 TypeScript 示例在不使用库的情况下验证问题中的订单请求，使你可以看清其中的机制。在一个真实的代码库中，你很可能会使用一个模式库，但形状是一样的。

```typescript
type Issue = { path: string; message: string };
type Result<T> = { ok: true; value: T } | { ok: false; issues: Issue[] };

const COUNTRIES = new Set(["US", "CA", "GB", "DE", "FR", "JP", "AU"]);

export interface OrderRequest {
  readonly sku: string;
  readonly quantity: number;
  readonly shipToCountry: string;
  readonly couponCode?: string;
  readonly giftNote?: string;
}

const ALLOWED_KEYS = new Set(["sku", "quantity", "shipToCountry", "couponCode", "giftNote"]);

export function validateOrderRequest(input: unknown): Result<OrderRequest> {
  const issues: Issue[] = [];
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return { ok: false, issues: [{ path: "", message: "Expected a JSON object" }] };
  }
  const body = input as Record<string, unknown>;

  for (const key of Object.keys(body)) {
    if (!ALLOWED_KEYS.has(key)) issues.push({ path: key, message: "Unknown field" });
  }

  const { sku, quantity, shipToCountry, couponCode, giftNote } = body;

  if (typeof sku !== "string" || !/^[A-Z0-9]{3,12}(-[A-Z0-9]{1,6})?$/.test(sku)) {
    issues.push({ path: "sku", message: "Must be an uppercase SKU like KETTLE-01" });
  }
  if (typeof quantity !== "number" || !Number.isInteger(quantity) || quantity < 1 || quantity > 50) {
    issues.push({ path: "quantity", message: "Must be a whole number from 1 to 50" });
  }
  if (typeof shipToCountry !== "string" || !COUNTRIES.has(shipToCountry)) {
    issues.push({ path: "shipToCountry", message: "Unsupported country code" });
  }
  if (couponCode !== undefined && (typeof couponCode !== "string" || !/^[A-Z0-9]{4,16}$/.test(couponCode))) {
    issues.push({ path: "couponCode", message: "Must be 4 to 16 letters or digits" });
  }
  if (giftNote !== undefined) {
    if (typeof giftNote !== "string") {
      issues.push({ path: "giftNote", message: "Must be text" });
    } else {
      const normalized = giftNote.normalize("NFC");
      // Allow letters, marks, numbers, punctuation, symbols, spaces, and newlines; no control characters.
      if (normalized.length > 280 || !/^[\p{L}\p{M}\p{N}\p{P}\p{S}\p{Zs}\n]*$/u.test(normalized)) {
        issues.push({ path: "giftNote", message: "At most 280 printable characters" });
      }
    }
  }

  if (issues.length > 0) return { ok: false, issues };
  return {
    ok: true,
    value: {
      sku: sku as string,
      quantity: quantity as number,
      shipToCountry: shipToCountry as string,
      ...(couponCode !== undefined && { couponCode: couponCode as string }),
      ...(giftNote !== undefined && { giftNote: (giftNote as string).normalize("NFC") }),
    },
  };
}
```

语义检查需要商品目录和优惠码表，所以它们在语法检查之后运行，作用于一个已知格式良好的值之上：

```typescript
interface Catalog { find(sku: string): Promise<{ sku: string; maxPerOrder: number; shipsTo: string[] } | undefined> }
interface Coupons { find(code: string): Promise<{ code: string; expiresAt: Date } | undefined> }

async function checkSemantics(order: OrderRequest, catalog: Catalog, coupons: Coupons, now = new Date()): Promise<Issue[]> {
  const issues: Issue[] = [];
  const product = await catalog.find(order.sku);
  if (!product) issues.push({ path: "sku", message: "No such product" });
  else {
    if (order.quantity > product.maxPerOrder) issues.push({ path: "quantity", message: `Limit is ${product.maxPerOrder} per order` });
    if (!product.shipsTo.includes(order.shipToCountry)) issues.push({ path: "shipToCountry", message: "Product does not ship there" });
  }
  if (order.couponCode) {
    const coupon = await coupons.find(order.couponCode);
    if (!coupon || coupon.expiresAt <= now) issues.push({ path: "couponCode", message: "Coupon is invalid or expired" });
  }
  return issues;
}

// At the boundary: the handler is the only code that sees the raw body.
async function handleCreateOrder(rawBody: string, deps: { catalog: Catalog; coupons: Coupons; place(o: OrderRequest): Promise<string> }) {
  if (rawBody.length > 16_384) return { status: 413, body: { title: "Request body too large" } };

  let json: unknown;
  try { json = JSON.parse(rawBody); } catch { return { status: 400, body: { title: "Malformed JSON" } }; }

  const parsed = validateOrderRequest(json);
  if (!parsed.ok) return { status: 400, body: { title: "Invalid order", issues: parsed.issues } };

  const semantic = await checkSemantics(parsed.value, deps.catalog, deps.coupons);
  if (semantic.length > 0) return { status: 422, body: { title: "Order cannot be placed", issues: semantic } };

  const orderId = await deps.place(parsed.value); // typed, checked, no extra fields
  return { status: 201, body: { orderId } };
}
```

注意验证器不做什么。它不会为了让优惠码和礼品留言“安全”而从中剥离引号或尖括号。优惠码的模式恰好排除了引号，因为真实的优惠码从不包含它们，这是一条业务规则。礼品留言可以包含 `<3`，这完全没有问题：装箱单渲染器会为 HTML 对它进行编码，而数据库层会把它作为一个参数绑定。

## 何时使用

- 在每一个信任边界处：公共 API、表单处理器、消息消费者、文件和 CSV 导入器、webhook 接收器，以及读取用户文件的命令行工具。
- 对来自第三方服务的响应，它们可能会改变形状或者被攻陷。
- 当值被送入敏感操作时：金额、数量、文件路径、重定向，以及用于授权查找的标识符。
- 当有效值的集合已知并且很小时（枚举、国家代码、货币）。这时一个允许列表既简单又滴水不漏。
- 当你希望为合法的客户端提供清晰的、一致的错误消息，并为 API 提供一份有文档记录的契约时。

## 何时不使用

- 作为你对抗 SQL 注入、跨站脚本或命令注入的唯一防御。在使用的地方使用[参数化查询](../参数化查询/)和[输出编码](../输出编码/)。
- 通过在输入时剥离或转义字符来“净化”自由文本。你会损坏合法的数据，并且仍然会遗漏你没有预料到的上下文。
- 在领域深处，对已经通过了一个边界并携带着经过验证的类型的值进行验证。在各处重复同样的检查只是噪声；改为使用一个[值对象](../值对象/)或一个经过解析的类型。
- 对人类数据使用过于严格的规则。拒绝带有撇号、连字符或非拉丁文字的姓名，或者带有加号的电子邮件地址，会让验证变成一个缺陷。
- 作为一份已知恶意模式的拒绝列表。攻击者会找到你没有列出的编码。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 在格式错误的和恶意的数据到达业务逻辑之前拒绝它们 | 除非与真实的业务规则保持紧密，否则规则可能会偏离它们 |
| 给 API 一份明确的、有文档记录的契约 | 过于严格的规则会拒绝合法的用户 |
| 减少了注入、溢出和批量赋值的攻击面 | 如果被当作唯一的防御，会带来一种虚假的安全感 |
| 下游的代码更简单，因为它可以信任形状和范围 | 语义检查可能需要数据库查找，增加了延迟 |
| 清晰的错误帮助诚实的客户端修正他们的请求 | 客户端和服务器中重复的验证可能会不一致 |

核心矛盾在于严格与宽容之间。一个严格的验证器会阻挡更多的攻击和更多的缺陷，也会阻挡更多带有不寻常的姓名、地址和文字的合法用户。一个宽容的验证器会放进更多的真实世界，也会放进更多的垃圾。解决办法是对结构（类型、长度、枚举、未知字段）保持严格，而对自由文本保持谨慎，在那里你限制长度和控制字符，但不去管内容，并依赖于在文本被使用的地方的特定于上下文的防御。

## 实现要点

- **在服务器上进行验证。** 客户端的检查改善了用户体验，却什么也保护不了，因为攻击者可以完全跳过客户端。
- **首先限制大小。** 在解析之前就限制请求体、头部大小、数组长度和嵌套深度，否则一个巨大的载荷就会成为一次拒绝服务攻击。
- **拒绝未知字段**，或者明确地丢弃它们。把原始的请求体绑定到领域对象上，正是批量赋值发生的方式；OWASP Mass Assignment Cheat Sheet 涵盖了这一点。
- **在检查之前先规范化。** 应用 [Unicode 规范化](https://en.wikipedia.org/wiki/Unicode_equivalence)（NFC 或 NFKC），并且恰好解码一次百分号编码，然后再进行验证。在解码之前进行检查是一种经典的绕过方式。
- **小心正则表达式。** 用 `^` 和 `$` 锚定它们，并避免会引发[正则表达式拒绝服务](https://en.wikipedia.org/wiki/Regular_expression_denial_of_service)（ReDoS）的嵌套量词。
- **根据内容而不是名称验证文件上传。** 检查大小，嗅探实际的类型，生成你自己的文件名，并把上传的文件存储在 Web 根目录之外。
- **对真实的系统使用一个模式库。** 诸如 Ajv 之类的 JSON Schema 验证器，或者诸如 Zod 之类的 TypeScript 优先的库，给了你声明式的模式、从中派生的类型以及一致的错误报告。
- **把错误的消息路由到某个可见的地方。** 在消息系统中，把无效的消息发送到一个[无效消息通道](../无效消息通道/)，而不是丢弃它们或者让消费者崩溃。
- **以关闭的方式失败。** 如果一个验证器意外地抛出了异常，就拒绝这个输入；参见[故障安全默认](../故障安全默认/)。

## 已知应用

- OpenAPI 和 JSON Schema 以声明的方式描述请求体，而许多 API 网关和框架会自动根据它们验证请求。
- Ajv 在 JavaScript 中验证 JSON Schema；Zod、Valibot 以及类似的库在做同样的事情的同时提供 TypeScript 类型推断。
- Jakarta Bean Validation（前身为 JSR 380）为 Java 对象添加了基于注解的验证；ASP.NET Core 模型验证为 .NET 做了同样的事情。
- Ruby on Rails 的强参数要求控制器明确地允许属性，这是对批量赋值的一种直接对策。
- CWE-20“Improper Input Validation”曾多次出现在 MITRE 年度的 CWE Top 25 最危险软件弱点列表中。

## 相关模式

- [解析-而非验证](../解析-而非验证/)：把验证变成返回一个更精确类型的解析，使检查不会在之后被遗忘。
- [输出编码](../输出编码/)：在输出时的互补防御；验证缩小了输入，而编码针对每一个输出上下文使它失去危害。
- [参数化查询](../参数化查询/)：对抗 SQL 注入的真正防御，验证只是对它的支持。
- [值对象](../值对象/)：携带经过验证的数据穿过领域，使检查只在构造时发生一次。
- [纵深防御](../纵深防御/)：验证是若干层之中的一层，永远不是唯一的一层。
- [故障安全默认](../故障安全默认/)：有疑问时就拒绝，包括当验证器本身失败时。
- [完全仲裁](../完全仲裁/)：每一条输入路径，包括内部队列和管理工具，都应当得到同样的检查。
- [无效消息通道](../无效消息通道/)：消息系统放置验证失败的输入的地方。

## 参考文献与延伸阅读

- OWASP Cheat Sheet Series，“Input Validation Cheat Sheet”。<https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html>
- OWASP Cheat Sheet Series，“Mass Assignment Cheat Sheet”。<https://cheatsheetseries.owasp.org/cheatsheets/Mass_Assignment_Cheat_Sheet.html>
- OWASP，“A03:2021 Injection”，OWASP Top 10。<https://owasp.org/Top10/A03_2021-Injection/>
- MITRE，“CWE-20: Improper Input Validation”，Common Weakness Enumeration。<https://cwe.mitre.org/data/definitions/20.html>
- Michael Howard 和 David LeBlanc，*Writing Secure Code*，第 2 版，Microsoft Press，2003 年。第 10 章，“All Input Is Evil!”。
- Gary McGraw，*Software Security: Building Security In*，Addison-Wesley，2006 年。
- Alexis King，“Parse, don't validate”，2019 年。<https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/>
- Wikipedia，“Data validation”。<https://en.wikipedia.org/wiki/Data_validation>
