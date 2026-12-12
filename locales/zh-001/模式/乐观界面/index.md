---
title: 乐观界面
slug: 乐观界面
category: user-interface
kind: pattern
summary: 立即显示一个用户动作的预期结果，在后台发送请求，并在服务器作出响应时进行协调或回滚。
aliases:
  - 乐观更新
  - 乐观渲染
  - Optimistic Updates
  - Optimistic Rendering
tags:
  - perceived-performance
  - state-management
  - client-server
  - user-experience
related:
  - 骨架屏
  - 乐观并发控制
  - 幂等键
  - 重试
  - 补偿事务
  - 渐进增强
  - flux
  - 命令模式
---
# 乐观界面

## 概要

一个乐观界面会在服务器确认之前，就像一个用户的动作已经成功了那样更新屏幕。请求在后台运行。当服务器回复时，客户端用权威的结果替换它的猜测；或者，如果请求失败了，就回滚这个变化并告诉用户。因为大多数动作都会成功，所以大多数用户看到的只是一个即时响应的界面。

## 别名

乐观更新（optimistic updates）、乐观渲染（optimistic rendering）。各个库用这些名称指代同一种机制：Apollo Client 的 `optimisticResponse`、React 的 `useOptimistic` hook，以及 TanStack Query 关于乐观更新的指南。

## 意图

对于常见的、很可能会成功的动作，从用户的感知中消除网络延迟，同时让服务器保持为事实的来源，并诚实地处理罕见的失败。

## 问题

想一想一个生鲜配送应用。一位购物者通过点击商品旁边的“+”来构建每周的订单：牛奶、鸡蛋、两条面包。每一次点击都会向购物车服务发送一个请求，而应用会在那一行上显示一个加载指示器，直到响应返回，然后更新数量和购物车总额。

在家庭网络上，一次往返需要 150 毫秒，没有人会注意到。在超市过道里的一部手机上，它需要 1.5 秒。购物者快速地点击了两次“+”，看到数量停留在 1，又点击了一次，结果得到了三条面包。加载指示器让应用感觉很慢，购物者不再相信那些数字的含义，而客服收到了关于“幽灵”商品的投诉。

问题不在服务器。它接受了这些请求中的 99.9%。是界面让购物者在等待看到一个从他们点击的那一刻起就几乎确定的结果。

## 背景与制约因素

- **延迟是可见的。** 可以追溯到 1968 年 Robert Miller 的响应时间研究，后来由 Jakob Nielsen 进行了总结，它表明大约 0.1 秒会感觉是即时的，而超过大约一秒的延迟会打断用户的思路。
- **大多数动作都会成功。** 当输入有效时，点赞、加入购物车、切换一项设置、重新排列一个列表以及发送一条聊天消息很少会失败。
- **服务器是权威。** 它进行验证、应用业务规则、分配 ID，并且可能会改变结果（对一个价格取整、合并一个重复项）。
- **失败仍然会发生。** 网络会中断，会话会过期，库存会耗尽，而另一台设备可能已经修改了同样的数据。
- **快速连续的动作会相互重叠。** 第二个请求可能在第一个返回之前就开始了，而响应可能会乱序到达。
- **有些动作是不可逆的或代价高昂的。** 支付、删除一个账户或者提交一份法律表单，在真正完成之前，绝不应当显示为已完成。

## 解决方案

在客户端保留两种状态：服务器最近确认的状态，以及一个尚未被确认的待处理动作列表。用户看到的是已确认的状态，再在其上应用每一个待处理的动作。当用户执行操作时，把这个动作加入待处理列表（屏幕立即更新）并发送请求。当请求成功时，把服务器的响应并入已确认的状态，并从待处理列表中删除这个动作。当它失败时，删除这个动作，这会自动地从屏幕上移除它的效果，并告诉用户发生了什么。

这种“变基”（rebase）方法比修改可见的状态并在之后试图撤销它更健壮，因为并发的动作永远不必以相反的顺序被撤销。从概念上讲，Apollo Client 的乐观层和 React 的 `useOptimistic` 就是这样工作的。

参与者有：

- **已确认的状态。** 最近的、具有服务器权威的数据。
- **待处理的动作。** 对用户意图的描述，每一个都带有一个由客户端生成的 ID，等待确认。
- **Reducer。** 一个把一个动作应用到状态上的纯函数；它既用于乐观视图，也常常用于预测服务器的结果。
- **变更发送器。** 发送请求，理想情况下带有一个[幂等键](../幂等键/)，使一次重试无法把这个动作应用两次。
- **协调器。** 在收到响应时更新已确认的状态，并移除待处理的动作；在失败时移除它并报告错误。
- **反馈。** 不显眼的待处理指示和清晰的失败消息，使用户永远不会被误导太久。

## 结构

```mermaid
sequenceDiagram
    participant U as User
    participant C as Client store
    participant S as Cart service
    U->>C: tap "+" on bread
    C->>C: add pending action, view = confirmed + pending
    C-->>U: quantity shows 2 immediately
    C->>S: POST /cart/lines (idempotency key)
    alt success
        S-->>C: 200 with updated cart
        C->>C: confirmed = server cart, drop pending action
        C-->>U: view matches server (often unchanged)
    else failure
        S-->>C: 409 out of stock
        C->>C: drop pending action
        C-->>U: quantity back to 1, message shown
    end
```

用户无需等待就能看到点击的结果。网络往返仍然会发生，但它不在感知的关键路径上。在常见的情况下，服务器的回答与猜测相符，没有任何可见的变化。在罕见的失败情况下，视图会恢复原状并解释原因。

## 示例

这个与框架无关的 TypeScript 存储为一个购物车实现了变基方法。任何 UI 库都可以订阅它。

```typescript
// optimistic-cart.ts
export interface CartLine { sku: string; name: string; quantity: number; unitPriceCents: number }
export interface Cart { lines: CartLine[]; version: number }

export type CartAction =
  | { type: "set-quantity"; sku: string; quantity: number }
  | { type: "remove"; sku: string };

interface Pending { id: string; action: CartAction }

export function applyAction(cart: Cart, action: CartAction): Cart {
  switch (action.type) {
    case "set-quantity":
      return {
        ...cart,
        lines: cart.lines.map((l) => (l.sku === action.sku ? { ...l, quantity: action.quantity } : l)),
      };
    case "remove":
      return { ...cart, lines: cart.lines.filter((l) => l.sku !== action.sku) };
  }
}

type Listener = (view: { cart: Cart; pendingSkus: Set<string>; error?: string }) => void;

export class OptimisticCartStore {
  private pending: Pending[] = [];
  private listeners = new Set<Listener>();
  private lastError?: string;

  constructor(
    private confirmed: Cart,
    private readonly send: (action: CartAction, idempotencyKey: string) => Promise<Cart>,
  ) {}

  get view(): Cart {
    return this.pending.reduce((cart, p) => applyAction(cart, p.action), this.confirmed);
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    this.emit();
    return () => this.listeners.delete(listener);
  }

  async dispatch(action: CartAction): Promise<void> {
    const entry: Pending = { id: crypto.randomUUID(), action };
    this.pending.push(entry);
    this.lastError = undefined;
    this.emit(); // the screen updates now

    try {
      const serverCart = await this.send(action, entry.id);
      // Ignore stale responses that arrive after a newer confirmed version.
      if (serverCart.version >= this.confirmed.version) this.confirmed = serverCart;
    } catch (error) {
      this.lastError = error instanceof Error ? error.message : "Could not update your cart.";
    } finally {
      this.pending = this.pending.filter((p) => p.id !== entry.id);
      this.emit(); // either confirmed or rolled back
    }
  }

  private emit(): void {
    const pendingSkus = new Set(this.pending.map((p) => p.action.sku));
    for (const listener of this.listeners) listener({ cart: this.view, pendingSkus, error: this.lastError });
  }
}
```

使用时，把存储连接到购物车 API 和一个简单的渲染器。幂等键随每一个请求一起传递，使一次网络重试无法把面包添加两次。

```typescript
// cart-page.ts
import { OptimisticCartStore, type Cart, type CartAction } from "./optimistic-cart.js";

class CartError extends Error {}

async function sendCartAction(action: CartAction, idempotencyKey: string): Promise<Cart> {
  const response = await fetch("/api/cart/actions", {
    method: "POST",
    headers: { "content-type": "application/json", "idempotency-key": idempotencyKey },
    body: JSON.stringify(action),
    signal: AbortSignal.timeout(10_000),
  });
  if (response.status === 409) {
    const body = (await response.json()) as { message: string };
    throw new CartError(body.message); // for example "Only 1 loaf of sourdough left"
  }
  if (!response.ok) throw new CartError("We could not update your cart. Please try again.");
  return (await response.json()) as Cart;
}

const initial = JSON.parse(document.getElementById("cart-state")!.textContent!) as Cart;
const store = new OptimisticCartStore(initial, sendCartAction);
const list = document.querySelector<HTMLUListElement>("#cart-lines")!;
const total = document.querySelector<HTMLElement>("#cart-total")!;
const alertBox = document.querySelector<HTMLElement>("#cart-alert")!;
const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

store.subscribe(({ cart, pendingSkus, error }) => {
  list.replaceChildren(
    ...cart.lines.map((line) => {
      const li = document.createElement("li");
      li.dataset.sku = line.sku;
      li.classList.toggle("is-pending", pendingSkus.has(line.sku)); // subtle visual hint
      li.innerHTML = `<span class="name"></span>
        <button type="button" data-delta="-1" aria-label="Remove one">-</button>
        <span class="qty"></span>
        <button type="button" data-delta="1" aria-label="Add one">+</button>`;
      li.querySelector(".name")!.textContent = line.name;
      li.querySelector(".qty")!.textContent = String(line.quantity);
      return li;
    }),
  );
  const cents = cart.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  total.textContent = money.format(cents / 100);
  alertBox.textContent = error ?? "";
});

list.addEventListener("click", (event) => {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>("button[data-delta]");
  const sku = button?.closest<HTMLLIElement>("li")?.dataset.sku;
  if (!button || !sku) return;
  const line = store.view.lines.find((l) => l.sku === sku);
  if (!line) return;
  const quantity = line.quantity + Number(button.dataset.delta);
  void store.dispatch(quantity <= 0 ? { type: "remove", sku } : { type: "set-quantity", sku, quantity });
});
```

现在快速连续的两次点击会产生两个待处理的动作，而数量会立即从 1 变为 2 再变为 3。每一个动作都携带一个绝对数量，而不是一个增量，所以即使服务器乱序地处理它们，一旦比较了版本，最终的状态也是可预测的。如果第二个动作因为库存耗尽而失败，只有那个动作会被删除，视图显示 2，而提示会解释原因。

## 何时使用

- 在绝大多数情况下都会成功的动作：点赞、收藏、购物车数量的变化、切换、重命名、重新排序、发送一条聊天消息。
- 动作的结果在客户端是可预测的，不需要只有服务器才有的信息。
- 对你的用户来说延迟是明显的，例如在移动网络上或者服务器距离很远时。
- 回滚是廉价且易于理解的：用户可以看到什么被恢复了，然后再试一次。
- 服务器端点是幂等的，或者接受一个幂等键，所以重试是安全的。

## 何时不使用

- 支付、订单、容量有限的预约、账户删除，或者任何有法律或财务后果的事情。显示真实的进度并等待确认。
- 经常失败的动作（严格的验证、对稀缺库存的激烈争夺），在那里用户会频繁地看到恢复原状。
- 服务器会对结果进行大量的转换（定价、生成的内容、搜索），所以客户端无法很好地猜测它。
- 副作用会立即发生在你的 UI 之外，例如一封发给另一个人的电子邮件；在它被发送之前就显示“已发送”会误导人。
- 当一个[骨架屏](../骨架屏/)或简单的进度指示器既诚实又足够快时。乐观会增加状态管理的成本。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 无论网络延迟如何，界面都感觉是即时的 | 更多的客户端状态：待处理的动作、协调、回滚 |
| 用户保持他们的思路，并且更少地重复点击 | 用户可能会短暂地看到一个永远不会成为事实的状态 |
| 与批处理和后台重试配合得很好 | 并发缺陷（乱序的响应、重叠的动作）很微妙 |
| 服务器保持权威；猜测总是会被替换 | 需要幂等的端点才能安全地重试 |
| 自然地与离线队列搭配 | 失败消息必须被仔细地设计，否则用户会错过恢复原状 |

核心矛盾在于响应性与诚实之间。界面反应得越快，它就越多地断言服务器尚未同意的事情。当成功的可能性极高、而恢复原状对用户来说又很容易理解时，乐观界面值得冒这个风险。随着猜错的代价上升，转向显示进度并等待的悲观模式。

## 实现要点

- **存储意图，而不是快照。** 像示例中那样，把动作保存在一个待处理列表中，并派生出视图。通过恢复一个保存的快照来进行撤销，会在两个动作相互重叠时出问题。
- **尽可能使用绝对值。** 当请求可能被重复或重新排序时，“把数量设置为 3”比“加 1”更安全。在服务器上与[幂等键](../幂等键/)搭配使用。
- **处理过时的响应。** 比较版本或时间戳，使一个旧的响应不会覆盖较新的已确认数据。这是[乐观并发控制](../乐观并发控制/)在客户端的近亲。
- **映射临时 ID。** 在创建记录时，生成一个客户端 ID，并在确认时用服务器 ID 替换它，同时更新任何引用。
- **不显眼地显示待处理状态。** 一行变淡的条目或一个小图标会告诉细心的用户有一个变化正在进行中，而不会把加载指示器带回来。
- **决定是否重试。** 有些动作应当在回滚之前通过[重试](../重试/)和退避自动地重试；另一些则应当快速失败，让用户来决定。
- **保留一个基线。** 构建表单或链接，使它在没有乐观层的情况下也能工作，然后把乐观作为一项[渐进增强](../渐进增强/)添加上去。
- **测试失败路径。** 在测试中注入延迟和错误，包括乱序的响应，并断言视图会收敛到服务器的状态。

## 已知应用

- Apollo Client 在变更上支持一个 `optimisticResponse` 选项，它把一个临时的结果写入它的缓存，然后用真实的响应替换它。
- React 19 提供了 `useOptimistic` hook，它根据当前的状态和待处理的动作派生出一个乐观的状态。
- TanStack Query 记录了通过 `onMutate` 进行乐观更新、并在 `onError` 中回滚的做法。
- 消息和协作应用通常会立即显示一条已发送的消息，并附带一个待处理指示；如果投递失败，就把它标记为失败并提供一个重试选项。

## 相关模式

- [骨架屏](../骨架屏/)：在等待时改善感知到的速度；乐观界面则通过显示预期的结果来避免等待。
- [乐观并发控制](../乐观并发控制/)：一种假定没有冲突、并在提交时进行检查的数据层技术；服务器一侧同样的乐观。
- [幂等键](../幂等键/)：让乐观动作的后台重试变得安全。
- [重试](../重试/)：在诉诸回滚之前从暂时性的失败中恢复。
- [补偿事务](../补偿事务/)：回滚一个被呈现为已完成的动作在后端的对应物。
- [渐进增强](../渐进增强/)：在即时的界面之下保留一个可以工作的、非乐观的基线。
- [Flux](../flux/)：它的动作与 reducer 模型自然地适合乐观更新。
- [命令模式](../命令模式/)：待处理的动作是可以被重放或丢弃的命令。

## 参考文献与延伸阅读

- Apollo GraphQL 文档，“Optimistic mutation results”。<https://www.apollographql.com/docs/react/performance/optimistic-ui>
- React 文档，“useOptimistic”。<https://react.dev/reference/react/useOptimistic>
- TanStack Query 文档，“Optimistic Updates”。<https://tanstack.com/query/latest/docs/framework/react/guides/optimistic-updates>
- Robert B. Miller，“Response time in man-computer conversational transactions”，*Proceedings of the AFIPS Fall Joint Computer Conference*，1968 年。
- Jakob Nielsen，*Usability Engineering*，Academic Press，1993 年。讨论了 0.1 秒、1 秒和 10 秒的响应时间界限。
- Luke Wroblewski，“Mobile Design Details: Avoid The Spinner”，LukeW Ideation + Design。<https://www.lukew.com/ff/entry.asp?1797>
- Wikipedia，“Optimistic replication”。<https://en.wikipedia.org/wiki/Optimistic_replication>
