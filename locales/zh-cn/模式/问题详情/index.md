---
title: 问题详情
slug: 问题详情
category: api-design
kind: pattern
summary: 以一种标准的、机器可读的 JSON 形状报告 HTTP API 错误，带有一个类型 URI、标题、状态码、详情以及可选的扩展字段。
aliases:
  - Problem JSON
  - RFC 9457 错误
  - 错误报告
  - RFC 9457 errors
  - Error Report
tags:
  - http
  - rest
  - error-handling
  - interoperability
related:
  - 结果类型
  - 错误隐藏
  - 输入验证
  - 快速失败
  - 内容协商
  - 批量请求
  - 条件请求
  - api-版本控制
---
# 问题详情

## 概要

问题详情（Problem Details）是一种在 RFC 9457 中定义的、用于 HTTP 错误响应正文的标准格式。每一个错误都是一个 JSON（或 XML）对象，带有一个标识问题种类的 `type` URI、一个简短的 `title`、`status` 状态码、一个人类可读的 `detail`、一个标识这一次发生的 `instance`，以及问题类型所定义的任何扩展成员。客户端只需要一个解析器就能处理所有的错误，并且可以根据 `type` 进行分支，而不是去抓取消息字符串。

## 别名

Problem JSON（来自媒体类型 `application/problem+json`）、RFC 7807 错误（较早的 RFC，现在已被 RFC 9457 废弃），以及 *Patterns for API Design* 中的错误报告（Error Report）。

## 意图

给 HTTP API 一种单一的、有文档记载的、机器可读的错误形状，使客户端可以以编程的方式对特定的问题作出反应，人可以理解它们，而一个组织中的每一个服务都不再发明它自己的错误信封。

## 问题

一个支付平台已经发展到了十几个服务。一个集成结账功能的移动团队收集了他们看到的错误正文：

```text
{"error": "card_declined"}
{"errors": [{"code": 1042, "msg": "Invalid amount"}]}
{"success": false, "message": "Customer not found"}
<html><body><h1>502 Bad Gateway</h1></body></html>
"Something went wrong"
```

每一个服务都选择了它自己的形状。客户端包含了五个错误解析器，其中两个是根据英文消息文本进行匹配的，而上个月有人修正了一个拼写错误时，它们就坏掉了。验证错误无法被映射到表单字段上，因为只有一个服务会说明哪一个字段失败了。客服无法把一位用户的错误截图与一条日志行关联起来，因为正文中没有任何东西标识这一次发生。当位于一切之前的一个网关返回它自己的 HTML 错误页面时，应用在试图把它当作 JSON 解析时崩溃了。

单靠状态码是不够的。“403 Forbidden”可能意味着“你的套餐不包含这个功能”、“你的账户已被暂停”或者“这张卡属于另一位客户”，而在每一种情况下，客户端都应当做不同的事情。

## 背景与制约因素

- **状态码很粗糙。** 状态码只有几十个，而截然不同的问题却有成千上万种。
- **客户端需要稳定的标识符。** 根据人类可读的文本进行匹配，会在措辞或语言变化时出问题。
- **人需要解释。** 调试一个集成的开发者想要一个可读的句子，以及一个指向文档的链接。
- **有些问题携带数据。** 一个验证失败应当说明哪些字段失败了；一个余额不足的错误可能会包含余额。
- **错误绝不能泄漏内部信息。** 错误正文中的堆栈跟踪、SQL 和主机名是一个安全风险。
- **许多团队，一个平台。** 如果没有一个共享的标准，每一个团队都会发明一个略有不同的信封。
- **中间层也会产生错误。** 网关、负载均衡器和框架会产生它们自己的错误响应。

## 解决方案

以媒体类型 `application/problem+json` 返回每一个错误，其正文由以下标准成员构成：

- **`type`**：一个标识问题类型的 URI 引用，例如 `https://api.example.com/problems/insufficient-funds`。这是客户端据以进行分支的、稳定的、机器可读的标识符。理想情况下，它能解析到文档。当它缺失时，默认为 `about:blank`，意思是“没有比状态码更具体的东西了”。
- **`title`**：问题类型的一个简短的、人类可读的摘要。它不应当在每一次发生之间发生变化。
- **`status`**：HTTP 状态码，为了在正文脱离其请求头被记录或转发时提供方便而重复给出。
- **`detail`**：对这一次具体发生的、人类可读的解释。客户端不应当解析它。
- **`instance`**：一个标识这一次发生的 URI 引用，对客服和日志关联很有用。

一个**问题类型**可以定义**扩展成员**：具有有文档记载的含义的额外字段，例如一个余额不足问题的 `balance` 和 `accounts`，或者一个由字段级验证失败组成的 `errors` 数组。客户端必须忽略它们不认识的扩展，所以你可以在不破坏任何人的情况下添加它们。

参与者有：

- **问题类型注册表**：你的 API 可以返回的 `type` URI 的、有文档记载的列表，连同它们的标题、状态码和扩展。IANA 也依据 RFC 9457 维护着一个常见问题类型的注册表。
- **领域错误**：服务中携带一个问题类型和发生详情的异常或结果值。
- **错误映射器**：一个地方，通常是中间件，它把领域错误和意外的异常转换为问题响应，并且只做这件事。
- **客户端错误处理器**：解析任何 `application/problem+json` 正文，并根据 `type` 进行派发。

## 结构

```mermaid
flowchart LR
    H[Route handler] -->|throws| E{Error mapper}
    E -->|known ApiProblem| P1[problem+json: specific type, extensions]
    E -->|validation failure| P2[problem+json: validation type, errors array]
    E -->|unexpected error| P3[problem+json: about:blank 500, instance id only]
    E --> L[(Log with instance id and stack trace)]
    P1 --> C[Client: switch on type]
    P2 --> C
    P3 --> C
```

路由处理器从不自己编写错误正文。它们抛出（或返回）一个有类型的问题，而错误映射器对它进行序列化。已知的问题保留它们特定的类型和扩展。意外的异常变成一个通用的 `500`，正文中没有任何内部信息，而完整的堆栈跟踪会以客户端看到的同一个 `instance` 标识符记录到日志中。客户端只有一个解析器，以及一个根据 `type` 进行的 `switch`。

## 示例

结账服务只定义一次它的问题类型，从领域代码中抛出它们，并在一个中间件函数中映射一切。

```typescript
export interface ProblemDocument {
  type: string;
  title: string;
  status: number;
  detail?: string;
  instance?: string;
  [extension: string]: unknown;
}

const PROBLEM_BASE = "https://api.example.com/problems";

export class ApiProblem extends Error {
  constructor(
    public readonly type: string,
    public readonly title: string,
    public readonly status: number,
    public readonly detail?: string,
    public readonly extensions: Record<string, unknown> = {},
  ) {
    super(detail ?? title);
  }
}

export class InsufficientFunds extends ApiProblem {
  constructor(balanceCents: number, requiredCents: number, accountUri: string) {
    super(
      `${PROBLEM_BASE}/insufficient-funds`,
      "Insufficient funds",
      403,
      `Balance is ${balanceCents} cents; this payment needs ${requiredCents} cents.`,
      { balanceCents, requiredCents, accounts: [accountUri] },
    );
  }
}

export interface FieldError {
  pointer: string; // JSON Pointer into the request body, for example "/amount"
  detail: string;
}

export class ValidationFailed extends ApiProblem {
  constructor(errors: FieldError[]) {
    super(`${PROBLEM_BASE}/validation-failed`, "Request body is invalid", 422,
      `${errors.length} field(s) failed validation.`, { errors });
  }
}

export function toProblemResponse(error: unknown, log: (entry: object) => void): Response {
  const instance = `urn:uuid:${crypto.randomUUID()}`;
  let body: ProblemDocument;

  if (error instanceof ApiProblem) {
    body = {
      ...error.extensions,
      type: error.type,
      title: error.title,
      status: error.status,
      detail: error.detail,
      instance,
    };
    log({ level: "info", instance, type: error.type });
  } else {
    // Never leak internals: the stack trace goes to the log, not the client.
    body = { type: "about:blank", title: "Internal Server Error", status: 500, instance };
    log({ level: "error", instance, error: error instanceof Error ? error.stack : String(error) });
  }

  return new Response(JSON.stringify(body), {
    status: body.status,
    headers: { "content-type": "application/problem+json" },
  });
}
```

一个路由处理器抛出领域问题，并让映射器完成其余的工作。

```typescript
interface PaymentRequest { amountCents: number; currency: string; accountId: string }

interface Ledger { balanceOf(accountId: string): Promise<number> }

function validate(input: Partial<PaymentRequest>): PaymentRequest {
  const errors: FieldError[] = [];
  if (!Number.isInteger(input.amountCents) || (input.amountCents ?? 0) <= 0) {
    errors.push({ pointer: "/amountCents", detail: "Must be a positive integer." });
  }
  if (!/^[A-Z]{3}$/.test(input.currency ?? "")) {
    errors.push({ pointer: "/currency", detail: "Must be an ISO 4217 code such as USD." });
  }
  if (!input.accountId) errors.push({ pointer: "/accountId", detail: "Required." });
  if (errors.length > 0) throw new ValidationFailed(errors);
  return input as PaymentRequest;
}

export async function createPayment(request: Request, ledger: Ledger): Promise<Response> {
  try {
    const payment = validate((await request.json()) as Partial<PaymentRequest>);
    const balance = await ledger.balanceOf(payment.accountId);
    if (balance < payment.amountCents) {
      throw new InsufficientFunds(balance, payment.amountCents, `/accounts/${payment.accountId}`);
    }
    // ... charge and persist
    return Response.json({ status: "accepted" }, { status: 201 });
  } catch (error) {
    return toProblemResponse(error, (entry) => console.log(JSON.stringify(entry)));
  }
}
```

客户端恰好只有一条错误路径。它会检查媒体类型，所以来自一个行为异常的代理的 HTML 页面会被当作一个通用的失败来处理，而不会让一个 JSON 解析器崩溃。

```typescript
async function readProblem(response: Response): Promise<ProblemDocument> {
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.startsWith("application/problem+json")) {
    return (await response.json()) as ProblemDocument;
  }
  return { type: "about:blank", title: response.statusText || "Error", status: response.status };
}

async function pay(payment: PaymentRequest, showFieldErrors: (errors: FieldError[]) => void): Promise<string> {
  const response = await fetch("https://api.example.com/v1/payments", {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, application/problem+json" },
    body: JSON.stringify(payment),
  });
  if (response.ok) return "Payment accepted";

  const problem = await readProblem(response);
  switch (problem.type) {
    case `${PROBLEM_BASE}/validation-failed`:
      showFieldErrors(problem.errors as FieldError[]);
      return "Please fix the highlighted fields";
    case `${PROBLEM_BASE}/insufficient-funds`:
      return `Top up your account: ${problem.detail}`;
    default:
      return `Payment failed (reference ${problem.instance ?? "none"})`;
  }
}
```

显示给用户的 `instance` 值让客服可以找到确切的日志行。验证的 `errors` 扩展使用 JSON Pointer，这是 RFC 9457 本身为在一个响应中报告多个验证问题所展示的方法。

## 何时使用

- 你正在构建一个 HTTP API，尤其是一个被你无法控制的团队或公司所使用的 API。
- 好几个服务或团队暴露 API，而你希望它们全都使用一种错误形状。
- 客户端需要对共享同一个状态码的不同错误作出不同的反应。
- 验证失败必须被映射到一个用户界面中的特定输入字段上。
- 客服和运维需要把一个客户端可见的错误与服务器日志关联起来。

## 何时不使用

- 你的 API 不是 HTTP。gRPC 有它自己的、带有有类型详情的 `google.rpc.Status` 模型，这在 Google 的 AIP-193 中有描述；使用协议原生的机制。
- 你已经有一种被广泛采用的、有文档记载的错误格式（例如，一个已发布的平台标准），而切换会破坏许多客户端。改为考虑通过[内容协商](../内容协商/)或在一个新的 [API 版本控制](../api-版本控制/)中提供问题详情。
- 这个“错误”是客户端预期的一种正常业务结果，例如“没有匹配的航班”。把它作为一个带有空结果的成功响应返回，而不是作为一个问题。
- 在单个进程内部。在代码中使用异常或一个[结果类型](../结果类型/)，并只在 HTTP 边界上转换为问题详情。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 用一个解析器处理来自每一个服务的每一个错误 | 需要纪律：每一个服务和网关都必须遵守 |
| 稳定的 `type` URI 取代了脆弱的字符串匹配 | 问题类型是 API 契约，需要文档和版本控制 |
| 扩展在不破坏客户端的情况下携带结构化的数据 | 很容易过度使用 `detail` 来承载客户端随后会去解析的数据 |
| 许多框架都支持的标准媒体类型 | 团队会为粒度争论不休：类型太多或者太少 |
| `instance` 把客户端错误与服务器日志联系起来 | 网关和代理仍然可能返回不合规的错误 |

核心矛盾在于表达力与稳定性之间。你定义的每一个问题类型都是一个承诺：客户端会根据它进行分支，所以你不能随意地重命名或移除它。定义的类型太少，客户端又会回去解析 `detail`；定义的类型太多，注册表就会变成噪音。目标是：对于一个客户端可以针对问题采取的每一件截然不同的事情，使用一个类型。如果两个错误会导致同样的客户端反应，它们就可以共享一个类型，只在 `detail` 上有所不同。

## 实现要点

- **在一个地方映射错误。** 中间件或一个异常过滤器把领域错误转换为问题。处理器不应当手工编写错误 JSON。
- **不要泄漏。** 永远不要把堆栈跟踪、SQL、内部主机名或机密放入 `detail` 或扩展中。改为以 `instance` 标识符把它们记录到日志中；这与[错误隐藏](../错误隐藏/)相反，后者会把信息完全吞掉。
- **让 `type` URI 可以被解析。** 在类型 URI 处放一个描述这个问题、它的扩展以及应当做什么的页面，对每一个集成者都有帮助。RFC 9457 允许不可解析的 URI，但有文档更好。
- **审慎地使用 `about:blank`。** 它适合于那些只需要状态码的通用失败，例如一个意外的 `500`。
- **让 `status` 与 HTTP 状态行保持一致。** 不一致会让客户端和监控感到困惑。
- **也把它用于每个条目的错误。** 在一个[批量请求](../批量请求/)响应中，每一个失败的条目都可以携带一个问题对象。
- **配置边缘。** API 网关、负载均衡器和框架应当被配置为对它们产生的错误输出问题详情，例如 `404`、`413` 和 `429`。
- **尽早验证。** 边界上的[输入验证](../输入验证/)和[快速失败](../快速失败/)会在更深层的代码隐晦地失败之前产生清晰的验证问题。
- **测试契约。** 把错误响应包含在契约测试和你的 OpenAPI 描述中，而不仅仅是正常路径。

## 已知应用

- ASP.NET Core 内置了 `ProblemDetails` 支持，并且可以为 API 错误自动生成问题响应。
- Spring Framework 6 为 Spring MVC 和 WebFlux 中 RFC 7807 风格的错误正文引入了 `ProblemDetail` 和 `ErrorResponse`。
- Zalando 的 RESTful API 指南要求错误响应使用 problem JSON。
- IANA 维护着由 RFC 9457 建立的 HTTP 问题类型（HTTP Problem Types）注册表。

## 相关模式

- [结果类型](../结果类型/)：在进程内对失败进行建模的方式；在 HTTP 边界上转换为问题详情。
- [错误隐藏](../错误隐藏/)：吞掉错误信息的反模式；问题详情把正确的信息暴露给正确的受众。
- [输入验证](../输入验证/)：`422` 验证问题的主要来源。
- [快速失败](../快速失败/)：用一个精确的问题尽早拒绝错误的请求。
- [内容协商](../内容协商/)：让客户端可以请求 `application/problem+json` 或 `application/problem+xml`。
- [批量请求](../批量请求/)：对每个条目的失败使用问题对象。
- [条件请求](../条件请求/)：`412` 和 `428` 响应能从一个解释如何恢复的问题正文中受益。
- [API 版本控制](../api-版本控制/)：在一个现有的 API 中采用问题详情是一次需要有计划地推出的契约变化。

## 参考文献与延伸阅读

- M. Nottingham、E. Wilde 和 S. Dalal，RFC 9457，“Problem Details for HTTP APIs”，IETF，2023 年。<https://www.rfc-editor.org/rfc/rfc9457>
- M. Nottingham 和 E. Wilde，RFC 7807，“Problem Details for HTTP APIs”，IETF，2016 年。最初的规范，现在已被 RFC 9457 废弃。<https://www.rfc-editor.org/rfc/rfc7807>
- IANA，“HTTP Problem Types”注册表。<https://www.iana.org/assignments/http-problem-types>
- Google，“AIP-193: Errors”，API Improvement Proposals。Google API 的错误模型，一种替代方法。<https://google.aip.dev/193>
- Microsoft，“Handle errors in ASP.NET Core APIs”，ASP.NET Core 文档。<https://learn.microsoft.com/en-us/aspnet/core/fundamentals/error-handling-api>
- Spring，“Error Responses”，Spring Framework 参考文档。<https://docs.spring.io/spring-framework/reference/web/webmvc/mvc-ann-rest-exceptions.html>
- Zalando，“RESTful API and Event Guidelines”。<https://opensource.zalando.com/restful-api-guidelines/>
- Olaf Zimmermann、Mirko Stocker、Daniel Lübke、Uwe Zdun 和 Cesare Pautasso，*Patterns for API Design*，Addison-Wesley，2022 年。描述了错误报告（Error Report）模式。<https://www.informit.com/store/patterns-for-api-design-simplifying-integration-with-9780137670109>
- Wikipedia，“List of HTTP status codes”。<https://en.wikipedia.org/wiki/List_of_HTTP_status_codes>
