---
title: 沙箱
slug: 沙箱
category: security
kind: pattern
summary: 在一个受限的环境中运行不受信任的或有风险的代码，这个环境对文件、网络、系统调用、内存和时间的访问是受限的，使得无论代码做什么，损害都停留在盒子之内。
aliases:
  - 沙箱化
  - 禁闭
  - 监狱
  - Sandboxing
  - Confinement
  - Jail
tags:
  - isolation
  - untrusted-code
  - containment
  - least-privilege
related:
  - 特权分离
  - 最小权限原则
  - 基于能力的安全
  - 纵深防御
  - 舱壁
  - 故障安全默认
  - 插件模式
  - 输出编码
---
# 沙箱

## 概要

沙箱在一个限制代码可以接触什么的环境中运行你并不完全信任的代码（一位客户的脚本、一个文档解析器、一个浏览器标签页、一个第三方插件）。沙箱决定代码可以使用哪些文件、网络端点、系统调用以及多少 CPU 和内存，并从代码之外强制执行这个决定。如果代码是恶意的或者被利用了，攻击者获得的是对盒子的控制，而不是对你的系统的控制。

## 别名

沙箱化（sandboxing）、禁闭（confinement）、监狱（jail，来自 FreeBSD 的 jail 以及更早的 `chroot`“监狱”）。

## 意图

通过在一组被明确限定的资源和权限之下执行可能有恶意或有缺陷的代码，并由一个代码无法关闭的机制强制执行，来遏制它的影响。

## 问题

设想一个市场平台，卖家在其中编写小的 JavaScript 函数来定制定价：“当购物车中有三件或更多来自我店铺的商品时打九折”、“每周二配送到加拿大免运费”。卖家们很喜欢它。第一个实现在定价服务之内用 `new Function(source)` 运行他们的代码。

几周之内，定价服务就出了问题。一位卖家的规则包含一个意外的无限循环，于是每一次涉及其商品的结账都会挂起，直到 pod 被杀掉。另一条规则分配了一个巨大的数组，进程耗尽了内存，连带着让其他每一位卖家的结账都宕掉了。随后，一位安全研究人员提交了一条规则，它读取 `process.env`，找到了数据库密码和支付提供商的 API 密钥，并用 `fetch` 把它们发送回一个这位研究人员所控制的服务器。

团队接下来尝试了 Node 的 `vm` 模块，它在一个单独的全局上下文中运行代码。Node.js 文档明确指出 `vm` 模块不是一种安全机制，而几个通过构造函数链的著名技巧无论如何都能到达宿主的 `process` 对象。代码处于同一个进程之中，拥有同样的内存和同样的操作系统权限，所以在一位卖家和支付密钥之间，只有一道语言层面的栅栏。

## 背景与制约因素

- **代码必须运行。** 关闭这个功能或者手工审查每一个脚本都无法扩展，而业务价值正在于运行客户代码。
- **隔离必须在有意攻击面前站得住。** 意外的缺陷很容易遏制；一个坚定的攻击者会探查最薄弱的一层，包括语言运行时本身中的缺陷。
- **强边界要付出开销。** 每次执行一个虚拟机非常安全，但启动很慢。在进程内运行很快，却几乎不可能做到安全。
- **被沙箱化的代码需要一些能力。** 一条定价规则需要购物车；一个 PDF 渲染器需要输入文件和一个写入输出的地方。访问太少会让它毫无用处。
- **资源是安全的一部分。** 一个无法读取你的秘密、却能吃光每一个 CPU 核心的盒子，仍然会让你宕机。
- **每一层都有缺陷。** 内核、运行时和虚拟机管理程序都曾有过逃逸漏洞，这支持了堆叠不止一层的做法。

## 解决方案

在一个单独的保护域中执行不受信任的代码，这个保护域的权限在代码启动之前就已设定，并由某个代码无法触及的东西强制执行。给它一组明确的、最小的输入，收集一个受约束的输出，并把返回的一切都视为不受信任的数据。

一个沙箱有好几个维度，而一个真正的沙箱会处理所有这些维度：

- **隔离边界**：把代码与宿主分开的东西。选项从语言运行时（一个 WebAssembly 模块、一个 V8 隔离区），到带有命名空间和 [seccomp](https://en.wikipedia.org/wiki/Seccomp) 系统调用过滤器的操作系统进程，再到带有用户空间内核的容器（gVisor）和轻量级虚拟机（Firecracker）。
- **能力**：代码可以使用的特定文件、网络目的地、环境变量和 API。默认拒绝，明确授予。
- **资源限制**：CPU 时间、挂钟时间、内存、文件大小、进程数和输出大小。
- **通信通道**：宿主与沙箱之间的一个狭窄的、结构化的接口，例如通过标准输入和输出传递的 JSON，由宿主验证返回的内容。
- **生命周期**：每次执行一个新的沙箱，或者至少每个租户一个，使一次运行无法为下一次运行留下陷阱。

参与者有：

- **宿主**：你的受信任的应用程序，它准备输入、启动沙箱、强制执行截止时间并验证输出。
- **沙箱**：受限的环境以及强制执行其限制的机制。
- **客体**：不受信任的代码。
- **代理**（可选）：一个受信任的组件，在检查了每一个请求之后，代表客体执行特定的特权操作。

沙箱与[特权分离](../特权分离/)相关，但又有所不同。特权分离把你自己的程序拆分为一个有特权的部分和一个无特权的部分，使暴露在外的代码中的一个缺陷无法使用那些特权。沙箱则把代码，常常是别人的代码，限制在一个有着明确限制的盒子中。它们可以自然地结合：Chromium 的渲染器进程是一个经过特权分离的子进程，它同时也运行在一个操作系统沙箱之内。[舱壁](../舱壁/)为了弹性而不是安全来隔离资源池；而沙箱预期里面的代码会发起攻击。

## 结构

```mermaid
flowchart LR
    subgraph Host[Pricing service: trusted]
        H[Rule executor]
    end
    subgraph Box[Sandbox: fresh per run]
        G[Seller rule]
    end
    H -- JSON input on stdin --> G
    G -- JSON result on stdout --> H
    H -. deadline, kill .-> Box
    Box -. no network, read-only fs, no secrets, CPU and memory caps .-> Limits[(Kernel enforcement)]
```

定价服务把购物车作为 JSON 写入沙箱，启动一个计时器，并读取最多几 KB 的输出。沙箱没有网络命名空间，只能看到运行时和运行器脚本的一份只读副本，拥有一个空的环境，并在 CPU 和内存限制之下运行。如果规则永远循环，宿主会在截止时间过去时杀掉这个盒子。如果规则是恶意的，它找不到任何值得窃取的东西，也没有办法把它发送到任何地方。

## 示例

这段 TypeScript 代码是宿主一侧。它在 bubblewrap（一个用命名空间构建沙箱的小型 Linux 工具）之内启动一个 Node.js 运行器，用 `prlimit` 设置 CPU 和文件大小限制，并设置一个挂钟截止时间、一个输出上限以及对结果的验证。它假定使用一个合并了 `/usr` 的 Linux 发行版。

```typescript
import { spawn } from "node:child_process";

export interface Cart { lines: { sku: string; sellerId: string; quantity: number; unitPriceCents: number }[]; country: string }
export interface Adjustment { sku: string; discountCents: number; reason: string }

export class SandboxError extends Error {
  constructor(message: string, public readonly kind: "timeout" | "crash" | "output") {
    super(message);
    this.name = "SandboxError";
  }
}

const RUNNER_DIR = "/opt/rules-runner"; // contains runner.mjs, owned by root, read-only

function sandboxArgs(): string[] {
  return [
    "--cpu=2", "--fsize=1048576", "--nofile=32", "--", // prlimit: CPU seconds, max file size, open files
    "bwrap",
    "--unshare-all",               // new user, PID, network, IPC, UTS, and cgroup namespaces
    "--die-with-parent", "--new-session", "--cap-drop", "ALL",
    "--ro-bind", "/usr", "/usr",
    "--symlink", "usr/lib", "/lib", "--symlink", "usr/lib64", "/lib64", "--symlink", "usr/bin", "/bin",
    "--ro-bind", RUNNER_DIR, "/runner",
    "--proc", "/proc", "--dev", "/dev", "--tmpfs", "/tmp",
    "--chdir", "/tmp",
    "/usr/bin/node", "--max-old-space-size=64", "/runner/runner.mjs",
  ];
}

export async function runPricingRule(ruleSource: string, cart: Cart, timeoutMs = 1_000): Promise<Adjustment[]> {
  const child = spawn("prlimit", sandboxArgs(), {
    env: {},                         // no secrets cross the boundary
    stdio: ["pipe", "pipe", "pipe"],
  });

  const MAX_OUTPUT = 16_384;
  let stdout = "";
  let overflow = false;
  child.stdout.setEncoding("utf8").on("data", (chunk: string) => {
    stdout += chunk;
    if (stdout.length > MAX_OUTPUT) { overflow = true; child.kill("SIGKILL"); }
  });
  child.stderr.resume(); // drain; a real system would keep a bounded tail for diagnostics

  const timer = setTimeout(() => child.kill("SIGKILL"), timeoutMs);
  child.stdin.end(JSON.stringify({ ruleSource, cart }));

  const exitCode = await new Promise<number | null>((resolve, reject) => {
    child.once("error", reject);
    child.once("close", (code) => resolve(code));
  }).finally(() => clearTimeout(timer));

  if (overflow) throw new SandboxError("Rule produced too much output", "output");
  if (exitCode === null) throw new SandboxError(`Rule exceeded ${timeoutMs} ms`, "timeout");
  if (exitCode !== 0) throw new SandboxError(`Rule exited with code ${exitCode}`, "crash");
  return parseAdjustments(stdout, cart);
}

// Output from the box is untrusted input: validate shape and business limits.
function parseAdjustments(raw: string, cart: Cart): Adjustment[] {
  let data: unknown;
  try { data = JSON.parse(raw); } catch { throw new SandboxError("Rule returned invalid JSON", "output"); }
  if (!Array.isArray(data) || data.length > cart.lines.length) throw new SandboxError("Unexpected result shape", "output");

  return data.map((item: unknown): Adjustment => {
    const a = item as Partial<Adjustment>;
    const line = cart.lines.find((l) => l.sku === a.sku);
    if (!line || typeof a.discountCents !== "number" || !Number.isInteger(a.discountCents)) {
      throw new SandboxError("Invalid adjustment", "output");
    }
    const maxDiscount = line.unitPriceCents * line.quantity;
    return {
      sku: line.sku,
      discountCents: Math.min(Math.max(0, a.discountCents), maxDiscount),
      reason: typeof a.reason === "string" ? a.reason.slice(0, 80) : "Seller promotion",
    };
  });
}
```

结账代码把一次沙箱失败视为“没有卖家折扣”并继续进行，所以一条损坏的规则无法阻挡一次购买：

```typescript
declare function loadRule(sellerId: string): Promise<string | undefined>;
declare const log: { warn(msg: string, data: object): void };

export async function sellerAdjustments(cart: Cart): Promise<Adjustment[]> {
  const sellers = [...new Set(cart.lines.map((l) => l.sellerId))];
  const results = await Promise.all(sellers.map(async (sellerId) => {
    const source = await loadRule(sellerId);
    if (!source) return [];
    const ownLines = { ...cart, lines: cart.lines.filter((l) => l.sellerId === sellerId) }; // each seller sees only its own items
    try {
      return await runPricingRule(source, ownLines);
    } catch (error) {
      if (error instanceof SandboxError) {
        log.warn("seller rule failed", { sellerId, kind: error.kind });
        return []; // fail safe: no discount
      }
      throw error;
    }
  }));
  return results.flat();
}
```

基础设施添加了外层。定价服务本身运行在一个容器中，其内存限制由控制组（cgroups）强制执行，所以一个失控的 V8 堆会被限制两次。在一个有着更严格需求的平台上，你会用一个诸如 Firecracker 之类的微虚拟机或者一个诸如 gVisor 之类的用户空间内核替换 bubblewrap，付出更高的启动代价，并保持同样的宿主一侧的代码。

## 何时使用

- 你运行由客户、租户或公众编写的代码：插件、脚本功能、笔记本、无服务器函数、持续集成作业。
- 你解析复杂的、由攻击者控制的格式（图像、字体、PDF、办公文档、压缩包），在这些格式的解析器中，内存损坏缺陷很常见。
- 你在一个浏览器中渲染不受信任的内容，例如在一个带有 `sandbox` 属性的 iframe 中的用户 HTML，或者第三方小部件。
- 你运行你无法完全担保其供应链的第三方依赖或工具，并且可以把它们限制在一项狭窄的工作上。
- 你需要硬性的按租户资源限制，使一个租户的工作负载无法让其他租户陷入饥饿。

## 何时不使用

- 当代码是你自己的、受信任的，只是需要更少的权限时。降低特权，或者用[特权分离](../特权分离/)拆分程序，而不是构建一个完整的沙箱。
- 当客体合理地需要对敏感数据的广泛访问时。一个里面放着钥匙的盒子什么也保护不了；重新设计，让一个代理去完成敏感的部分。
- 当每次调用的延迟预算比沙箱的启动代价更紧，而你又无法安全地池化或复用沙箱时。
- 作为修补和审查你自己代码的替代品。沙箱限制损害；它并不能让有漏洞的代码变得正确。
- 当一个语言层面的机制，例如 Node 的 `vm` 模块或者一个自制的表达式求值器，是唯一的边界时。使用一个真正的隔离层，或者一种有意设计得非常小的、非图灵完备的规则语言。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 把漏洞利用和缺陷遏制在一个没有任何有价值访问权限的盒子中 | 每次执行都有启动、内存和通信的开销 |
| 让你可以向不受信任的用户提供强大的可扩展性 | 构建一个正确的沙箱很难；每一层都会定期被发现逃逸漏洞 |
| 强制执行资源限制，保护其他租户 | 限制会破坏合法的用例，需要仔细地调整 |
| 能与其他层很好地堆叠，实现纵深防御 | 在沙箱内部调试更难：没有网络，工具很少，日志有限 |
| 狭窄的宿主接口易于审计 | 运维复杂性：需要维护内核特性、镜像和运行时 |

核心矛盾在于隔离强度与代价之间。进程内隔离快速而脆弱；虚拟机强大而沉重；进程和容器介于两者之间。选择与代码可能有多大恶意以及宿主有多大价值相匹配的边界，然后再堆叠第二层，因为每一种沙箱技术都有逃逸缺陷的历史。始终假定客体已经被攻陷，并设计接口，使一个被攻陷的客体最坏也只能返回一个错误的答案。

## 实现要点

- **默认拒绝。** 从一无所有开始（没有网络、没有文件、没有环境），只添加客体所需要的东西。每一项被授予的能力都是一条潜在的逃逸路线。
- **永远不要把秘密传进去。** 没有环境变量，没有挂载的凭据，输入中没有令牌。如果客体需要调用一个 API，应当由宿主一侧的一个代理在检查了请求之后进行调用。
- **限制一切。** CPU、挂钟时间、内存、磁盘、输出大小、进程数和文件描述符。一个没有截止时间的沙箱就是一个拒绝服务的途径。
- **把输出视为恶意的。** 验证结果的形状并强制执行业务限制，就像 `parseAdjustments` 所做的那样。在渲染时对它进行转义；参见[输出编码](../输出编码/)。
- **优先使用新的实例。** 在租户之间复用一个沙箱，会让一个租户为下一个租户留下状态（文件、全局变量、被投毒的缓存）。如果你为了速度而进行池化，就要彻底地重置，并且永远不要在租户之间共享。
- **分层使用机制。** 把命名空间与 seccomp 过滤器、一个无特权用户、只读文件系统和资源限制结合起来。例如，Chromium 在每一个平台上都分层使用了好几种操作系统机制。
- **安全地失败。** 当沙箱失败或超时时，采取保守的路径（没有折扣、什么也不渲染、拒绝文件），正如[故障安全默认](../故障安全默认/)所建议的那样。
- **监控逃逸和异常。** 按租户记录杀死、超时和被拒绝的系统调用；一次激增要么是一个缺陷，要么是一次攻击。

## 已知应用

- Web 浏览器把渲染器进程隔离在操作系统沙箱中；Chromium 的设计文档详细描述了它的代理进程和目标进程。
- HTML `iframe` 的 `sandbox` 属性和内容安全策略把不受信任的 Web 内容限制在一个页面之内。
- WebAssembly 在一个内存安全的沙箱中运行模块，没有对宿主的环境访问权限；WASI 明确地授予系统能力。
- Cloudflare Workers 在 V8 隔离区中运行客户代码，并叠加了额外的进程级防御。
- AWS Lambda 在 Firecracker 微虚拟机中运行函数；Google 的 gVisor 为容器提供了一个用户空间内核。
- Deno 拒绝文件、网络和环境访问，除非用诸如 `--allow-net` 之类的标志授予。
- OpenBSD 的 `pledge` 和 `unveil` 以及 Linux 的 seccomp 让一个程序可以在启动之后把自己沙箱化。
- Java 的 Security Manager 曾被用来沙箱化 applet，已被 JEP 411 弃用并计划移除，这提醒我们语言内的沙箱有多难做对。

## 相关模式

- [特权分离](../特权分离/)：拆分你自己的程序，使暴露在外的部分在没有特权的情况下运行；无特权的部分也常常被沙箱化。
- [最小权限原则](../最小权限原则/)：沙箱以机械的方式强制执行的原则。
- [基于能力的安全](../基于能力的安全/)：一种代码只能使用被明确交给它的权限的模型，这正是 WASI 和 Deno 授予访问权限的方式。
- [纵深防御](../纵深防御/)：沙箱被设计为若干层之中的一层。
- [舱壁](../舱壁/)：为了对抗过载而不是对抗攻击者的弹性而隔离资源。
- [故障安全默认](../故障安全默认/)：当沙箱失败时宿主所做的事情。
- [插件模式](../插件模式/)：一种扩展机制，当它的插件不受信任时，它们应当在一个沙箱中运行。
- [输出编码](../输出编码/)：在渲染时处理从盒子中出来的东西。

## 参考文献与延伸阅读

- Ian Goldberg、David Wagner、Randi Thomas 和 Eric A. Brewer，“A Secure Environment for Untrusted Helper Applications: Confining the Wily Hacker”，载于第 6 届 USENIX UNIX Security Symposium 论文集，1996 年。<https://www.usenix.org/legacy/publications/library/proceedings/sec96/goldberg.html>
- Robert Wahbe、Steven Lucco、Thomas E. Anderson 和 Susan L. Graham，“Efficient Software-Based Fault Isolation”，载于第 14 届 ACM Symposium on Operating Systems Principles（SOSP）论文集，1993 年。
- Adam Barth、Collin Jackson、Charles Reis 和 Google Chrome 团队，“The Security Architecture of the Chromium Browser”，斯坦福大学技术报告，2008 年。<https://seclab.stanford.edu/websec/chromium/chromium-security-architecture.pdf>
- The Chromium Projects，“Sandbox”设计文档。<https://chromium.googlesource.com/chromium/src/+/main/docs/design/sandbox.md>
- Linux 内核文档，“Seccomp BPF (SECure COMPuting with filters)”。<https://www.kernel.org/doc/html/latest/userspace-api/seccomp_filter.html>
- Node.js 文档，“VM (executing JavaScript)”。<https://nodejs.org/api/vm.html>
- Deno 文档，“Security and permissions”。<https://docs.deno.com/runtime/fundamentals/security/>
- Poul-Henning Kamp 和 Robert N. M. Watson，“Jails: Confining the omnipotent root”，载于第 2 届 International System Administration and Networking Conference（SANE）论文集，2000 年。
- Wikipedia，“Sandbox (computer security)”。<https://en.wikipedia.org/wiki/Sandbox_(computer_security)>
