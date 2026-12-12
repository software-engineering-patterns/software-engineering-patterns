---
title: 渐进增强
slug: 渐进增强
category: user-interface
kind: pattern
summary: 用普通的 HTML 和服务器往返构建一个对每个人都能工作的基线，然后在其上把 CSS 和 JavaScript 作为增强，分层叠加给支持它们的浏览器。
aliases:
  - PE
  - 分层增强
  - Layered Enhancement
tags:
  - resilience
  - accessibility
  - html
  - javascript
related:
  - 优雅降级
  - 服务端渲染
  - 群岛架构
  - 乐观界面
  - 静态站点生成
  - 回退
---
# 渐进增强

## 概要

渐进增强从以语义化 HTML 交付的内容和核心功能出发，它们在任何浏览器中都能工作，每一个动作都由真正的链接和表单来处理。表现（CSS）和行为（JavaScript）被分层地添加上去，每一层在使用之前都会测试是否受到支持。如果某一层缺失或失败，用户会退回到它下面的那一层，而不是退回到一个损坏的页面。

## 别名

PE、分层增强（layered enhancement）。它常常与优雅降级（graceful degradation）形成对比，后者从最丰富的体验出发，为能力较弱的客户端打上后备方案的补丁。

## 意图

让每一个页面的核心任务对每一位用户、在每一种设备和网络上都能工作，并把更丰富的行为看作对那个基线的一种改进，而不是它的一个前提条件。

## 问题

一家连锁杂货店让客户预约一个取货时段。这个页面被构建为一个客户端渲染的小部件：一个 `<div>`，由一个脚本用可点击的方块填充，每一个方块都连接到一次 `fetch` 调用。它在开发者的笔记本电脑上运行得很好。

在生产环境中，有百分之几的会话从未完成一次预约。日志揭示了好几个原因。有些客户在火车上，300 KB 的打包文件下载到一半就超时了。一个企业代理剥离了来自一个陌生域名的脚本。一个浏览器扩展在启动期间抛出了一个错误，这让小部件无法渲染。一位屏幕阅读器用户无法选择一个方块，因为这些方块是没有角色、也不支持键盘的 `<div>` 元素。一台较旧的平板电脑缺少打包文件所假定存在的一个 API。对于所有这些客户来说，结果都是一样的：一个空盒子，没有办法预约。

他们中没有一个人缺少一台有能力的设备，或者缺少一位愿意的用户。他们缺少的是设计所依赖的那一样东西：一个被完美交付、被完美执行的脚本。这就是为什么 GOV.UK 服务手册告诉团队，所有政府服务都必须遵循渐进增强，即使服务的一部分需要 JavaScript。

## 背景与制约因素

- **交付是不可靠的。** 网络会中断，CDN 会失败，代理会干扰，扩展会弄坏页面。脚本是最脆弱的一层，因为一个错误就可以让它们全部停止。
- **设备千差万别。** 旧浏览器、低端手机、电子阅读器和辅助技术都会访问你的网站。
- **HTML 非常健壮。** 浏览器会忽略它们不理解的东西，并仍然渲染其余的部分。表单和链接从早期的 Web 起就一直能工作。
- **用户期望丰富的交互。** 即时验证、没有整页重新加载，以及平滑的过渡，现在都是常态。
- **团队用以 JavaScript 为先的工具进行构建。** 许多框架让在客户端渲染一切比从 HTML 出发更容易。
- **无障碍性是一项要求。** 语义化元素免费地带来了键盘支持和屏幕阅读器语义；自定义的小部件必须手工重新创建它们。

## 解决方案

按以下顺序分三层进行构建，并让每一层都独立于它上面的那些层。

1. **HTML 中的内容和功能。** 使用语义化元素。每一个动作都是一个链接（`<a href>`）或一个表单（`<form action method>`），服务器可以用一个整页响应来处理它。
2. **CSS 中的表现。** 布局和样式增强 HTML。对较新的技术使用特性查询（`@supports`），使较旧的浏览器仍然能得到一个可读的页面。
3. **JavaScript 中的行为。** 脚本拦截基线所使用的同样的链接和表单，检查它们所需要的特性是否存在，然后提供一条更丰富的路径：就地更新、实时验证、动画。如果一项检查失败或者一个脚本抛出异常，基线仍然可以工作。

参与者有：

- **基线标记。** 承载所有内容和每一个动作的语义化 HTML。
- **服务器端点。** 处理普通的表单提交和导航，也可以响应增强的请求（例如 JSON 或 HTML 片段）。
- **特性检测。** 测试一项增强所需要的能力、而不是嗅探浏览器名称的代码。
- **增强脚本。** 附加到现有元素上、并且永远不会成为完成一项任务的唯一途径的[非侵入式 JavaScript](https://en.wikipedia.org/wiki/Unobtrusive_JavaScript)。

渐进增强是一种设计方法，而不是一种渲染技术。[服务端渲染](../服务端渲染/)、[静态站点生成](../静态站点生成/)和[群岛架构](../群岛架构/)让它变得容易，因为它们都首先交付 HTML。一个客户端渲染的应用仍然可以在它自己的边界之内应用它，但它一开始就处于劣势。

## 结构

```mermaid
flowchart TB
    subgraph Layer3[Layer 3: JavaScript behavior]
        JS[Intercept submit, fetch JSON, update in place]
    end
    subgraph Layer2[Layer 2: CSS presentation]
        CSS[Layout, styling, @supports for newer features]
    end
    subgraph Layer1[Layer 1: HTML content and function]
        Form[form method=post action=/pickup-slots] --> Server[Server handles POST, redirects]
    end
    Layer3 -->|enhances| Layer1
    Layer2 -->|styles| Layer1
    JS -. on failure, falls back to .-> Form
```

HTML 表单是基础，它自己就能与服务器对话。CSS 为它设置样式。JavaScript 在加载完成并且所需的特性存在时，拦截提交事件，并通过 `fetch` 执行同样的动作，就地更新页面。如果脚本加载失败、抛出异常或者检测到缺少某项特性，它就不去碰表单，而浏览器会正常地提交。

## 示例

基线是一个服务器渲染的表单，带有单选按钮，每一个时段对应一个。它完全不需要 JavaScript 就能工作。服务器处理器同时接受一次普通的表单提交和一次增强的请求，使用 `Accept` 头来区分它们。

```typescript
// server/pickup-slots.ts (a framework-neutral handler using web-standard Request and Response)
interface Slot { id: string; label: string; remaining: number }

declare function listSlots(storeId: string): Promise<Slot[]>;
declare function reserveSlot(customerId: string, slotId: string): Promise<{ ok: true } | { ok: false; reason: string }>;
declare function escapeHtml(text: string): string;

export async function renderSlotForm(storeId: string, error?: string): Promise<string> {
  const slots = await listSlots(storeId);
  const options = slots
    .map((s) => `<label><input type="radio" name="slotId" value="${escapeHtml(s.id)}" required
      ${s.remaining === 0 ? "disabled" : ""}> ${escapeHtml(s.label)} (${s.remaining} left)</label>`)
    .join("");
  return `<form method="post" action="/pickup-slots" class="slot-picker">
    <fieldset><legend>Choose a pickup time</legend>${options}</fieldset>
    ${error ? `<p role="alert">${escapeHtml(error)}</p>` : ""}
    <p class="status" aria-live="polite"></p>
    <button type="submit">Reserve slot</button>
  </form>`;
}

export async function handleReserve(request: Request, customerId: string): Promise<Response> {
  const form = await request.formData();
  const slotId = String(form.get("slotId") ?? "");
  const wantsJson = request.headers.get("accept")?.includes("application/json") ?? false;
  const result = await reserveSlot(customerId, slotId);

  if (wantsJson) {
    return Response.json(result, { status: result.ok ? 200 : 409 });
  }
  if (result.ok) {
    return Response.redirect(new URL("/pickup-slots/confirmed", request.url), 303); // Post/Redirect/Get
  }
  const html = await renderSlotForm("store-42", result.reason);
  return new Response(html, { status: 409, headers: { "content-type": "text/html; charset=utf-8" } });
}
```

增强脚本找到表单，检查它所依赖的特性，然后接管提交。它把同样的 `FormData` 提交到同样的 URL，所以只有一条服务器代码路径需要维护。任何意外的失败都会回退到一次普通的提交。

```typescript
// client/enhance-slot-picker.ts
type ReserveResult = { ok: true } | { ok: false; reason: string };

function supportsEnhancement(): boolean {
  return "fetch" in window && "FormData" in window && "AbortSignal" in window && "timeout" in AbortSignal;
}

function enhanceSlotPicker(form: HTMLFormElement): void {
  const status = form.querySelector<HTMLElement>(".status");
  const button = form.querySelector<HTMLButtonElement>("button[type=submit]");
  if (!status || !button) return; // markup changed; keep the baseline

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    button.disabled = true;
    status.textContent = "Reserving...";

    try {
      const response = await fetch(form.action, {
        method: "POST",
        body: new FormData(form),
        headers: { accept: "application/json" },
        signal: AbortSignal.timeout(8_000),
      });
      const result = (await response.json()) as ReserveResult;
      if (result.ok) {
        window.location.assign("/pickup-slots/confirmed");
        return;
      }
      status.textContent = result.reason;
      button.disabled = false;
    } catch {
      // Network trouble or an unexpected response: let the browser do a normal post.
      form.submit();
    }
  });

  form.classList.add("is-enhanced"); // CSS can now style for the richer experience
}

if (supportsEnhancement()) {
  document.querySelectorAll<HTMLFormElement>("form.slot-picker").forEach(enhanceSlotPicker);
}
```

注意这个脚本不做什么。它不渲染时段，不发明它自己的标记，也不调用一个基线无法触及的端点。它假定 HTML 已经可以工作，并让它变得更好。`is-enhanced` 类让 CSS 可以隐藏那些只有在脚本运行时才有意义的交互元素，所以一位没有获得增强的访问者永远不会看到一个什么也不做的控件。

## 何时使用

- 你无法控制浏览器、设备或网络的面向公众的服务：政府、医疗、银行、零售、新闻。
- 诸如注册、搜索、购买、预约和支付之类的核心任务，它们必须在糟糕的条件下也能工作。
- 负有法律上或道德上的无障碍义务的网站。
- 已经在服务器上或构建时渲染 HTML 的内容网站，在那里基线几乎是免费的。
- 希望在面对它们自己的脚本错误和第三方故障时具有弹性的团队。

## 何时不使用

- 核心功能本质上就在客户端的应用，例如图像编辑器、游戏、地图、实时协作画布或视频通话。在那里不存在一个有意义的 HTML 基线；改为提供一条清晰的消息。
- 在一组已知的、受管理的浏览器上使用的内部工具，在那里额外的基线工作带来的好处很少。
- 离线优先的应用，它们的主要价值来自客户端的存储和同步。
- 原型和用完即弃的演示，在那里构建的速度比覆盖面更重要。在发布之前再重新审视。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 核心任务在脚本故障、慢速网络和旧设备的情况下也能工作 | 有两条路径（基线和增强）需要设计和测试 |
| 无障碍性得到改善，因为语义化 HTML 承载了含义和键盘支持 | 每一个动作都需要服务器端的处理，而不仅仅是 JSON API |
| 内容渲染得很快，并且容易被搜索引擎索引 | 有些丰富的交互很难首先表达为链接和表单 |
| 增强可以被独立地交付、移除或者失败 | 与客户端渲染框架的默认做法相抵触 |
| 鼓励内容、表现和行为之间的清晰分离 | 设计师必须规划基线体验，而不仅仅是理想的体验 |

核心矛盾在于覆盖面与丰富性之间。首先设计基线需要预先投入努力，并约束了一些交互的构建方式。作为回报，每一项增强都变成了可选的，这意味着增强层中的每一次故障都是可以挺过去的。跳过基线的团队，通常会在他们的第一次 CDN 故障或第一次无障碍审计中发现它的价值。

## 实现要点

- **从 HTML 开始，字面意义上的。** 在编写增强代码之前，先在禁用 JavaScript 的情况下构建和测试页面。
- **使用一条服务器路径。** 让增强的请求以一个不同的 `Accept` 头访问同样的端点，或者返回 HTML 片段，使业务规则位于一个地方。
- **检测特性，而不是浏览器。** 测试你所需要的具体 API。用 `<script type="module">` 加载现代的脚本，较旧的浏览器会忽略它。
- **朝着基线失败。** 包裹增强，使一个异常能让原来的行为保持完好，就像示例中的 `catch` 那样。
- **保留语义。** 如果你用一个自定义控件替换一个原生控件，要保留角色、标签、焦点处理和键盘支持。
- **把它与优雅降级区分开来。** 本目录中的[优雅降级](../优雅降级/)描述的是一个正在运行的系统在压力下舍弃功能；而在前端的讨论中，这个术语也指代渐进增强所反转的那种自上而下的设计方法。
- **谨慎地与乐观更新搭配。** [乐观界面](../乐观界面/)是一项很好的增强，只要底层的表单在没有它的情况下仍然可以工作。

## 已知应用

- GOV.UK 服务手册要求服务使用渐进增强，并记录了如何以这种方式进行构建。
- Remix 和 SvelteKit 的表单动作被设计为让表单在没有 JavaScript 的情况下提交，并在它加载时得到增强。
- Hotwire（Turbo）和 htmx 拦截标准的链接和表单以就地更新页面，并回退到普通的导航。
- 许多用静态生成器或[群岛架构](../群岛架构/)构建的内容网站首先交付可以工作的 HTML，并且只为特定的小部件添加脚本。

## 相关模式

- [优雅降级](../优雅降级/)：在运行时的故障下减少功能；渐进增强首先设计的是被缩减的版本。
- [服务端渲染](../服务端渲染/)：按请求交付 HTML 基线。
- [静态站点生成](../静态站点生成/)：从预先构建的文件交付 HTML 基线。
- [群岛架构](../群岛架构/)：通过独立的水合，把增强应用到单个组件上。
- [乐观界面](../乐观界面/)：一项让动作感觉是即时的增强，叠加在一个可以工作的表单之上。
- [回退](../回退/)：当首选路径失败时采用一个较差的替代方案这一通用的弹性思想。

## 参考文献与延伸阅读

- Steven Champeon 和 Nick Finck，“Inclusive Web Design for the Future”，SXSW Interactive 上的演讲，2003 年。引入了这个术语的那次演讲。
- Aaron Gustafson，“Understanding Progressive Enhancement”，*A List Apart*，2008 年。<https://alistapart.com/article/understandingprogressiveenhancement/>
- Aaron Gustafson，*Adaptive Web Design: Crafting Rich Experiences with Progressive Enhancement*，第 2 版，New Riders，2015 年。
- Jeremy Keith，*Resilient Web Design*，2016 年。<https://resilientwebdesign.com/>
- Government Digital Service，“Using progressive enhancement”，GOV.UK Service Manual。<https://www.gov.uk/service-manual/technology/using-progressive-enhancement>
- MDN Web Docs，“Progressive enhancement”（术语表）。<https://developer.mozilla.org/en-US/docs/Glossary/Progressive_Enhancement>
- SvelteKit 文档，“Form actions”。<https://svelte.dev/docs/kit/form-actions>
- Wikipedia，“Progressive enhancement”。<https://en.wikipedia.org/wiki/Progressive_enhancement>
