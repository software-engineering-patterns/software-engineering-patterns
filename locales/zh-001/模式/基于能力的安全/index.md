---
title: 基于能力的安全
slug: 基于能力的安全
category: security
kind: pattern
summary: 通过分发不可伪造的引用来授予权限，这些引用既指明一个资源，又携带使用它的权利，而不是根据访问列表检查身份。
aliases:
  - 能力
  - 对象能力模型
  - Ocap
  - Capabilities
  - Object-capability model
tags:
  - authorization
  - access-control
  - least-privilege
  - operating-systems
related:
  - 最小权限原则
  - 代客密钥
  - 沙箱
  - 访问令牌
  - 代理模式
  - 依赖注入
  - 委托授权
  - 基于关系的访问控制
---
# 基于能力的安全

## 概要

在基于能力的安全中，一个能力是一个不可伪造的令牌，它既指名一个资源，又授予对它的特定权利。代码只能对它持有能力的东西进行操作，而它只能通过创建、在构造时被给予，或者在一条消息中接收来获得能力。没有可以伸手进入的全局命名空间，资源处也没有“谁在请求？”的检查：持有即权限。这个思想可以追溯到 1966 年的 Dennis 和 Van Horn，并由 Mark S. Miller 等人发展为对象能力模型。

## 别名

能力（capabilities）、[对象能力模型](https://en.wikipedia.org/wiki/Object-capability_model)（ocap）、基于能力的寻址。Unix 文件描述符、Fuchsia 句柄和签名 URL 都是日常的能力，即使没有人这样称呼它们。

## 意图

通过把每一个组件持有的权限与被有意传递的引用绑定在一起，使这些权限显式、最小并且可追溯，使一个组件无法滥用它从未被给予的权限，也无法被诱骗去代表别人使用权限。

## 问题

办公网络中的一个打印服务以写入计费目录的权限运行，因为它会为每一个作业向 `/billing/usage.log` 追加一行。用户提交作业时会为一份可选的作业报告提供一个输出路径。一位用户提交了一个报告路径为 `/billing/usage.log` 的作业。打印服务没有进行任何特殊的检查：它有权限写入那里，所以打开操作成功了，而这位用户就这样用一份作业报告覆盖了计费记录。

这就是[混淆代理人问题](https://en.wikipedia.org/wiki/Confused_deputy_problem)，Norm Hardy 在 1988 年针对一个恰好有着这个缺陷的编译器服务描述了它。代理人持有来自两个来源的权限（它自己的，用于计费；以及用户的，用于报告），而系统无法分辨它本意要使用的是哪一个，因为访问控制看的是进程是谁，而不是它为什么要打开一个文件。每一次访问控制列表检查都在问“这个主体被允许吗？”，而代理人总是被允许的。

同样的模式出现在现代代码中。一个可以访问内部网络的服务器端图片抓取器抓取了一个用户提供的 URL，结果那是云元数据端点。一个被给予了进程完整文件系统访问权限的构建插件读取了 `~/.ssh`。一个为了格式化日期而导入的第三方 npm 依赖可以打开套接字并读取环境变量，因为进程中的一切都共享同一个[环境权限](https://en.wikipedia.org/wiki/Ambient_authority)池。

## 背景与制约因素

- **细粒度的最小权限。** 每一个组件，甚至每一次调用，都应当只拥有它所需要的权限（参见[最小权限原则](../最小权限原则/)）。
- **环境权限很方便。** 全局的文件系统、全局的网络访问和单例客户端都很容易使用，并给予每一行代码进程的全部权力。
- **委托应当容易而狭窄。** 授予一位协作者对一个文件的访问，不应当需要一位管理员或一个新角色。
- **指名和权限应当在一起。** 当一个请求说明了要对哪一个对象进行操作，却另外依赖调用者的身份来获得许可时，一个代理人就可能被指向错误的对象。
- **撤销。** 能力可以被复制和传递；收回它们需要设计。
- **审计“谁可以访问 X？”**在权限通过引用流动、而不是位于一个中心列表中时会更难。

## 解决方案

用“调用者必须出示一个已经携带了权利的引用”取代“根据一个列表检查调用者的身份”。对象能力模型的规则，按照 Miller 的总结，是：

- **不可伪造的引用。** 一个能力无法被猜出、无法从一个整数构造出来，也无法从另一种类型强制转换而来。在一种内存安全的语言中，一个对象引用就是一个能力。跨越网络时，一个能力是一个无法猜测的令牌，或者是一个经过密码学签名的令牌。
- **连接产生连接。** 一个组件只能通过创建对象、在构造时接收它（它的禀赋）、在一条消息中接收它，或者本身就是这个对象来获得一个能力。没有全局查找。
- **没有环境权限。** 环境中的任何东西（全局文件系统、全局网络）在没有一个能力的情况下都是无法触及的。
- **削减。** 你可以把一个能力包裹在另一个对象中，这个对象暴露更少的操作（只读）、更窄的范围（一个目录）或一个时间限制，然后分发这个包装器。
- **通过间接实现撤销。** 分发一个转发器（一个看守者）而不是真实的对象；禁用这个转发器就撤销了每一份副本。

参与者有：

- **资源**：被保护的对象、文件或服务。
- **能力**：一个指明资源并携带对它的权利的引用。
- **持有者**：拥有能力、可以调用它或把它传递下去的代码。
- **削减器**：一个暴露一个能力的权限子集的包装器。
- **看守者**：一个授予者可以禁用的、可撤销的转发器。
- **权力箱或组合根**：在启动时创建能力并把它们接入组件的受信任代码，很像一个[依赖注入](../依赖注入/)容器。

## 结构

```mermaid
flowchart LR
    Root[Composition root holds full authority] -->|creates| Store[(Document store)]
    Root -->|attenuates| RO[Read-only view of /reports]
    Root -->|wraps in| CT[Revocable caretaker]
    RO --> CT
    CT -->|passed at construction| Plugin[Report renderer plugin]
    Root -->|passes own billing log capability| Printer[Print service]
    User[User request] -->|passes capability to output file| Printer
    Root -.->|revoke| CT
```

只有组合根一开始就拥有宽泛的权限。它为不受信任的插件创建一个狭窄的、只读的、可撤销的视图，而插件无法指名任何其他东西。打印服务从根那里接收它的计费日志能力，并从用户那里接收输出文件能力，所以它不再会混淆该使用哪一种权限：它通过用户交给它的引用写入报告，而用户无法交给它一个指向计费日志的引用，因为用户从来没有过这样的引用。

## 示例

在语言所强制执行的边界之内，TypeScript 的对象引用就是能力。这个示例为一个报告服务构建了一个小的能力层：一个文件存储能力、一个被削减的只读目录视图、一个可撤销的看守者，以及一个不会被混淆的打印服务。

```typescript
export interface ReadableFile {
  readonly name: string;
  read(): Promise<string>;
}

export interface WritableFile extends ReadableFile {
  write(content: string): Promise<void>;
  append(content: string): Promise<void>;
}

export interface Directory {
  list(): Promise<string[]>;
  open(name: string): Promise<WritableFile>;
}

export interface ReadOnlyDirectory {
  list(): Promise<string[]>;
  open(name: string): Promise<ReadableFile>;
}

// The root capability: an in-memory store standing in for a real file system.
export class InMemoryDirectory implements Directory {
  readonly #files = new Map<string, string>();

  async list(): Promise<string[]> {
    return [...this.#files.keys()];
  }

  async open(name: string): Promise<WritableFile> {
    if (name.includes("/") || name.includes("..")) throw new Error("Names are relative to this directory");
    const files = this.#files;
    if (!files.has(name)) files.set(name, "");
    return {
      name,
      read: async () => files.get(name) ?? "",
      write: async (content) => void files.set(name, content),
      append: async (content) => void files.set(name, (files.get(name) ?? "") + content),
    };
  }
}

// Attenuation: expose only reading. The wrapper never leaks the writable object.
export function readOnly(dir: Directory): ReadOnlyDirectory {
  return Object.freeze({
    list: () => dir.list(),
    open: async (name: string): Promise<ReadableFile> => {
      const file = await dir.open(name);
      return Object.freeze({ name: file.name, read: () => file.read() });
    },
  });
}

// Revocation: a caretaker forwards calls until its owner revokes it.
export function revocable(dir: ReadOnlyDirectory): { capability: ReadOnlyDirectory; revoke: () => void } {
  let target: ReadOnlyDirectory | null = dir;
  const live = (): ReadOnlyDirectory => {
    if (!target) throw new Error("Capability revoked");
    return target;
  };
  return {
    capability: Object.freeze({
      list: () => live().list(),
      open: (name: string) => live().open(name),
    }),
    revoke: () => {
      target = null;
    },
  };
}
```

现在是各个组件。打印服务持有它自己的计费能力，并以能力的形式、而永远不以路径的形式接收报告目的地。插件只接收它所需要的东西。

```typescript
interface PrintJob {
  jobId: string;
  pages: number;
  reportTo?: WritableFile; // the requester's capability, not a path string
}

export class PrintService {
  constructor(private readonly billingLog: WritableFile) {}

  async print(job: PrintJob): Promise<void> {
    // ...send pages to the printer
    await this.billingLog.append(`${new Date().toISOString()} ${job.jobId} ${job.pages}\n`);
    await job.reportTo?.write(`Job ${job.jobId} printed ${job.pages} pages\n`);
  }
}

export class ReportRendererPlugin {
  constructor(private readonly reports: ReadOnlyDirectory) {}

  async renderIndex(): Promise<string> {
    const names = await this.reports.list();
    return names.map((n) => `<li>${n}</li>`).join("");
  }
}

// Composition root: the only place that holds broad authority.
const billingDir = new InMemoryDirectory();
const reportsDir = new InMemoryDirectory();
const userHome = new InMemoryDirectory();

const printer = new PrintService(await billingDir.open("usage.log"));
const { capability: pluginView, revoke: revokePlugin } = revocable(readOnly(reportsDir));
const plugin = new ReportRendererPlugin(pluginView);

// A user can only pass a capability they hold, such as a file in their own home directory.
await printer.print({ jobId: "job-311", pages: 12, reportTo: await userHome.open("job-311.txt") });

console.log(await plugin.renderIndex());
revokePlugin(); // the plugin is being uninstalled
await plugin.renderIndex().catch((e: Error) => console.warn(e.message)); // "Capability revoked"
```

计费目录无法从任何用户请求中触及，所以没有任何请求能够指名它。私有类字段（`#files`）和被冻结的包装器让持有者无法绕过一个削减器去触及它里面的对象。不过，这个保证的强度只取决于语言边界：同一个 Node.js 进程中的任何模块仍然可以 `import` `fs` 模块并绕过这一切。需要加固的 JavaScript（SES 及其 `Compartment` API）、带有 WASI 的 WebAssembly 或者进程隔离，才能去除那种环境权限。

## 何时使用

- 你运行不受信任或半受信任的代码（插件、扩展、第三方依赖、用户脚本），并希望恰好给予它所需要的资源。
- 一个服务带着它自己的权限代表调用者行事，而存在混淆代理人攻击的风险（服务端请求伪造、路径遍历进入特权位置）。
- 用户需要轻松地委托对一个特定对象的访问，就像共享链接、预签名上传 URL 或文件描述符传递那样。
- 你在设计一个操作系统、运行时或沙箱，在那里能力提供了一个小的、可分析的安全内核。
- 你希望最小权限在代码结构中得到表达，使一个构造函数的参数准确地记录一个组件能够影响什么。

## 何时不使用

- 管理员必须从一个中心列表回答“谁可以访问这个资源？”，并且合规要求如此。能力让这个问题变得很难；使用[基于角色的访问控制](../基于角色的访问控制/)或[基于关系的访问控制](../基于关系的访问控制/)，可能根据它们的决策铸造能力。
- 你的平台无法防止伪造或环境访问（任何代码都可以打开任何文件或套接字）。在这样的环境中，能力纪律是一个有用的约定，而不是一个被强制执行的边界。
- 你需要在一个网络中立即地、有保证地撤销一个不记名令牌的每一份副本，却无法添加间接层。泄漏的能力在过期之前一直有效。
- 访问规则在很大程度上取决于使用时的上下文（时间、设备态势）。[基于属性的访问控制](../基于属性的访问控制/)会按请求评估这些。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 通过把指名与权限绑定在一起，消除了混淆代理人问题 | 如果不跟踪每一个引用，就很难回答“谁可以访问 X？” |
| 最小权限从代码结构和构造函数参数中自然产生 | 需要一个防止伪造并去除环境权限的平台 |
| 委托很容易：传递引用，或者一个被削减的包装器 | 撤销需要有意的间接层（看守者、过期） |
| 组合得很好：不受信任的组件恰好得到它们被交给的东西 | 泄漏的网络能力（令牌、URL）可以被任何持有它们的人使用 |
| 在操作系统和运行时中有一个小的、可分析的可信基 | 对许多团队来说很陌生，而现有的 API 假定了环境访问 |

核心矛盾在于去中心化的委托与中心化的监督之间。能力让组件和用户可以容易而安全地恰好共享他们想要共享的东西，无需管理员参与，而同样的自由也意味着没有一张中心表列出谁持有什么。同时需要两者的系统通常会把它们分层：一个中心策略（角色、关系）决定谁可以获得一个能力，而能力把那个决策带到使用的地方，并配以很短的生命周期以及用于撤销的看守者。

## 实现要点

- **网络能力需要熵或签名。** 为不透明令牌使用至少 128 位的随机性，或者用一个过期时间和确切的权利对能力进行签名（就像一个[代客密钥](../代客密钥/)中的签名 URL 所做的那样）。永远不要使用顺序标识符。
- **不要不小心通过 URL 泄漏。** 能力 URL 最终会出现在日志、浏览器历史记录和 `Referer` 头部中。让生命周期保持很短，并设置一个严格的引用来源策略。
- **传递能力，而不是名称。** 接受一个路径字符串并用服务自己的权限打开它的 API，会重新制造出混淆代理人。改为接受一个打开的句柄、一个限定范围的客户端或一个令牌。
- **在边界处进行削减。** 给不受信任的代码只读的、单目录的、限速的或限时的视图，把它们构建为不暴露底层对象的[代理模式](../代理模式/)对象。
- **预先规划撤销**，使用看守者或过期；它无法在事后被添加到原始引用上。
- **使用平台的强制执行。** 在 Node.js 中，对象引用只是一个约定，因为任何模块都可以导入 `fs`。真正的边界来自加固 JavaScript 的隔间、WASI、传递文件描述符的单独进程，或者一个[沙箱](../沙箱/)。
- **测试权限，而不仅仅是行为。** 在测试中断言，一个用只读视图构造的组件没有任何写入的方法，并且被撤销的看守者会抛出异常。

## 已知应用

- Unix 文件描述符就是能力：一旦被打开，一个描述符就可以通过 Unix 域套接字（`SCM_RIGHTS`）在进程之间传递，并在无需进一步路径检查的情况下被使用。
- FreeBSD 中的 Capsicum 在文件描述符上添加了能力模式和细粒度的权利，用来对应用程序进行沙箱化。
- seL4 微内核以及 KeyKOS 和 EROS 系统通过能力控制所有的访问。
- Fuchsia 的 Zircon 内核把对内核对象的所有访问表示为带有权利的句柄，这些权利在复制时可以被缩减。
- WebAssembly 系统接口（WASI）只给予模块宿主为它们预先打开的目录和套接字。
- 加固 JavaScript（SES）和 E 编程语言把对象能力模型应用于编程语言。
- Amazon S3 中的预签名 URL 和 Azure Storage 中的共享访问签名是针对单个对象的网络能力。

## 相关模式

- [最小权限原则](../最小权限原则/)：能力从构造上让最小权限成为默认。
- [代客密钥](../代客密钥/)：一个签名的、限定范围的、会过期的 URL 是针对一个存储对象的网络能力。
- [沙箱](../沙箱/)：去除环境权限、使能力成为通往资源的唯一路径的隔离。
- [访问令牌](../访问令牌/)：一个限定范围的不记名令牌是针对一个 API 的能力；同样的泄漏和撤销问题也适用。
- [代理模式](../代理模式/)：削减器和看守者是保护代理。
- [依赖注入](../依赖注入/)：通过构造函数传递协作者，就是应用于设计的对象能力禀赋规则。
- [委托授权](../委托授权/)：OAuth 授权从一个用户的权限中铸造出类似能力的令牌。
- [基于关系的访问控制](../基于关系的访问控制/)：基于列表的替代方案；权限被集中查找，而不是被携带。

## 参考文献与延伸阅读

- Jack B. Dennis 和 Earl C. Van Horn，“Programming Semantics for Multiprogrammed Computations”，*Communications of the ACM*，第 9 卷，第 3 期，1966 年。<https://doi.org/10.1145/365230.365252>
- Norm Hardy，“The Confused Deputy (or why capabilities might have been invented)”，*ACM SIGOPS Operating Systems Review*，第 22 卷，第 4 期，1988 年。<https://doi.org/10.1145/54289.871709>
- Mark S. Miller，“Robust Composition: Towards a Unified Approach to Access Control and Concurrency Control”，博士论文，Johns Hopkins University，2006 年。<http://www.erights.org/talks/thesis/>
- Mark S. Miller、Ka-Ping Yee 和 Jonathan Shapiro，“Capability Myths Demolished”，技术报告 SRL2003-02，Johns Hopkins University Systems Research Laboratory，2003 年。
- Robert N. M. Watson、Jonathan Anderson、Ben Laurie 和 Kris Kennaway，“Capsicum: Practical Capabilities for UNIX”，第 19 届 USENIX Security Symposium，2010 年。<https://www.usenix.org/legacy/event/sec10/tech/full_papers/Watson.pdf>
- Henry M. Levy，*Capability-Based Computer Systems*，Digital Press，1984 年。
- Fuchsia 文档，“Handles”。<https://fuchsia.dev/fuchsia-src/concepts/kernel/handles>
- WebAssembly System Interface。<https://wasi.dev/>
- Wikipedia，“Capability-based security”。<https://en.wikipedia.org/wiki/Capability-based_security>
