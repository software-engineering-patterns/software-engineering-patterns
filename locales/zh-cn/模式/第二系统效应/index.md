---
title: 第二系统效应
slug: 第二系统效应
category: anti-patterns
kind: anti-pattern
summary: 一个小而成功的系统的后继者被塞进了第一版所推迟的每一个想法，并在它自己的雄心之下崩溃。
aliases:
  - 第二系统效应
  - 第二系统综合症
  - Second-system syndrome
tags:
  - project-management
  - scope
  - rewrites
  - complexity
related:
  - 镀金
  - 大爆炸式重写
  - 你不会需要它
  - 内部平台效应
  - 大型预先设计
  - 加尔定律
  - 更差即更好
  - 绞杀者无花果应用
---
# 第二系统效应

## 概要

第二系统效应是这样一种倾向：一个精简而成功的第一个系统的后续版本会变得臃肿、延期并且脆弱。第一版的设计者们因为不确定或时间紧张而保留了许多想法。当第一版能够工作时，他们感到自信，于是每一个被推迟的想法都同时进入了第二版，连同没有人要求过的通用性一起。Fred Brooks 在《[人月神话](https://en.wikipedia.org/wiki/The_Mythical_Man-Month)》中为它命名，并把第二个系统称为“一个人所设计过的最危险的系统”。

## 别名

第二系统综合症（second-system syndrome）。你还会听到人们把它描述为“v2 陷阱”、“大重写”，或者干脆就是“这一次我们要把它做好”。它与[镀金](../镀金/)和[大爆炸式重写](../大爆炸式重写/)有重叠之处，但它是一个特定的故事：危险来自于成功，以及成功让人感觉负担得起的那一大堆好想法。

## 症状

- **一份就是愿望清单的路线图。** 这是事先就规划好了的[功能蔓延](https://en.wikipedia.org/wiki/Feature_creep)：第二版的计划读起来就像第一版中每一张“以后再说”的工单，加上竞争对手拥有的每一个功能，再加上一个插件系统。
- **超前于需求的通用性。** 在旧设计有三个具体类型的地方，新设计有一个规则引擎、一门配置语言或者一个通用的“实体”模型。没有人能说出这种通用性的第二个顾客是谁。
- **对已经过时的技术进行精雕细琢。** Brooks 注意到，设计者们在打磨那些其底层假设已经改变了的功能。用现代的说法：为一个现在能装进内存的工作负载构建一个精巧的缓存层。
- **信心十足的估算。** 团队通过类比第一版来估算第二版（“我们用六个月就构建出了第一版”），却忽视了范围已经变成了三倍。
- **第一版被冻结了。** 顾客在等待新系统，而旧系统只得到紧急修复，所以发布第二版的业务压力每个月都在增长。
- **架构文档先于能工作的软件出现。** 设计评审在争论扩展点，而还没有任何东西能端到端地运行。

## 成因

- **成功滋生自信。** 第一个系统是由那些知道自己懂得不多的人小心翼翼地构建出来的。Brooks 观察到，第一个系统的架构师是谨慎的；而第二次，同一个人有了过往的成绩，还有满满一抽屉的想法。
- **累积的推迟。** 每一条“我们会在 v2 中把它做好”的注释都变成了一项需求。每一项推迟都是合理的，每一项单独来看也都是合理的，但没有人为总和定价。
- **对第一个系统的捷径心怀不满。** 团队知道第一版哪里很丑陋，并想要修复所有这些地方，这把他们推向了重写，而不是增量式的修复。
- **没有外部的约束。** 第一个系统有一个截止日期、一个小团队或者有限的硬件。第二个系统有预算和善意，而没有任何东西迫使团队说不。
- **把通用性当作质量的替代指标。** 工程师常常把“更可配置”当作“设计得更好”，而这正是[你不会需要它](../你不会需要它/)所要对抗的本能。

## 后果

- **延期交付或永远无法交付。** 合在一起的范围远比它看起来要大，而许多新子系统的集成会暴露出它们各自单独时都没有显示出来的问题。
- **对原有用户来说更糟。** 对于第一版处理得很好的常见情况，灵活的系统往往更慢、更难用。
- **一个内部平台。** 一个试图为每一个未来的需求都提供可配置性的系统，可能会变成它所运行于其上的语言或数据库的一个更弱的副本，这就是[内部平台效应](../内部平台效应/)。
- **失去的市场地位。** 当团队在重建时，旧产品停滞不前。Joel Spolsky 的文章“Things You Should Never Do, Part I”把 Netscape 长达数年的浏览器重写作为警示故事。
- **士气受损。** 一个没有发布的漫长项目会让团队疲惫不堪，并可能滑入[死亡行军](../死亡行军/)。

## 示例

一个团队构建了一个小型的通知服务：它通过一个提供商发送订单电子邮件。它能工作，所以第二版被规划成一个“通知平台”。下面是从规划会议中产生的设计的核心。

```typescript
// Version one: about 40 lines, in production for two years.
interface OrderConfirmed { orderId: string; customerEmail: string; totalCents: number }

export async function sendOrderConfirmation(
  event: OrderConfirmed,
  mailer: { send(to: string, subject: string, html: string): Promise<void> },
): Promise<void> {
  const total = (event.totalCents / 100).toFixed(2);
  await mailer.send(event.customerEmail, `Order ${event.orderId} confirmed`, `<p>Total: $${total}</p>`);
}

// Version two: "do it properly this time".
type ChannelKind = "email" | "sms" | "push" | "webhook" | "slack" | "fax";

interface ChannelPlugin<TConfig = unknown> {
  kind: ChannelKind;
  configure(config: TConfig): void;
  deliver(recipient: Recipient, rendered: RenderedMessage): Promise<DeliveryReceipt>;
}

interface Rule {
  id: string;
  when: string; // expression in our own mini-language, e.g. "event.totalCents > 10000 && user.locale == 'fr'"
  then: { template: string; channels: ChannelKind[]; delayMs?: number; escalateAfterMs?: number }[];
}

interface Recipient { id: string; addresses: Partial<Record<ChannelKind, string>>; locale: string; quietHours?: [number, number] }
interface RenderedMessage { subject?: string; body: string; attachments?: Uint8Array[] }
interface DeliveryReceipt { channel: ChannelKind; providerId: string; acceptedAt: Date }

export class NotificationPlatform {
  private readonly plugins = new Map<ChannelKind, ChannelPlugin>();
  private readonly rules: Rule[] = [];

  registerPlugin(plugin: ChannelPlugin): void { this.plugins.set(plugin.kind, plugin); }
  loadRules(source: string): void { this.rules.push(...parseRuleDsl(source)); }

  async publish(eventType: string, payload: Record<string, unknown>, recipient: Recipient): Promise<DeliveryReceipt[]> {
    const receipts: DeliveryReceipt[] = [];
    for (const rule of this.rules.filter((r) => evaluate(r.when, { event: payload, user: recipient }))) {
      for (const step of rule.then) {
        const rendered = await renderTemplate(step.template, recipient.locale, payload);
        for (const kind of step.channels) {
          const plugin = this.plugins.get(kind);
          if (!plugin) throw new Error(`No plugin for ${kind}`);
          receipts.push(await plugin.deliver(recipient, rendered));
        }
      }
    }
    return receipts;
  }
}

declare function parseRuleDsl(source: string): Rule[];
declare function evaluate(expression: string, scope: Record<string, unknown>): boolean;
declare function renderTemplate(name: string, locale: string, data: Record<string, unknown>): Promise<RenderedMessage>;
```

每一部分听起来都很合理。合在一起，它们增加了一门有着自己的解析器和求值器的规则语言、本地化的模板、免打扰时段、升级机制、六个渠道以及一个插件生命周期。原始工单上唯一具体的新需求是“在订单发货时发送一条短信”。八个月之后，这个平台仍然没有生产流量，`evaluate` 有一个尚未结束的安全评审，因为它会解释用户提供的表达式，而第一版仍在发送每一封电子邮件。

## 重构后的方案

解药是把第二版当作一系列小的、第一版规模的步骤，每一步都由一个真实的用户需求来证明其合理性，并在你修改它的同时，让能工作的系统保持在生产环境中运行。

1. **为愿望清单定价。** 写下每一个被推迟的想法，并为每一个想法附上一位具名的用户和一个可衡量的结果。两者都没有的想法进入停车场，而不是计划。
2. **让现有的系统成长。** 添加那一项有顾客的新能力，放在能够涵盖今天的情况的最小抽象之后。遵循[加尔定律](../加尔定律/)，一个能工作的复杂系统是从一个能工作的简单系统演化而来的。
3. **增量式地替换各个部分。** 如果旧设计确实无法扩展，就用[绞杀者无花果应用](../绞杀者无花果应用/)把一部分流量路由到新代码，而不是进行一次切换。
4. **在第三种情况出现时进行泛化。** 一旦你有了三个你所理解的具体实现，再引入一个插件接口，而不是在此之前。

```typescript
// The actual requirement: shipping notifications by SMS, plus the existing email.
interface Customer { email: string; phone?: string; smsOptIn: boolean }
interface OrderShipped { orderId: string; trackingUrl: string; customer: Customer }

interface Channel {
  send(to: string, text: string): Promise<void>;
}

export class ShippingNotifier {
  constructor(
    private readonly email: Channel,
    private readonly sms: Channel,
  ) {}

  async notify(event: OrderShipped): Promise<void> {
    const text = `Order ${event.orderId} has shipped. Track it at ${event.trackingUrl}`;
    await this.email.send(event.customer.email, text);
    if (event.customer.smsOptIn && event.customer.phone) {
      await this.sms.send(event.customer.phone, text);
    }
  }
}

// Usage with real adapters wired at startup.
const notifier = new ShippingNotifier(
  { send: async (to, text) => console.log(`email to ${to}: ${text}`) },
  { send: async (to, text) => console.log(`sms to ${to}: ${text}`) },
);
await notifier.notify({
  orderId: "A-1042",
  trackingUrl: "https://track.example.com/A-1042",
  customer: { email: "pat@example.com", phone: "+15555550123", smsOptIn: true },
});
```

这在几天之内就能发布。它引入了一个小小的 `Channel` 接口，因为现在有了两个渠道，仅此而已。当推送通知作为一个真实的需求到来时，你将有三个示例可以用来设计一个更好的抽象，而扩展这段代码的成本仍然会很低。如果一个规则引擎有朝一日被证明是合理的，那么证明它的将是来自生产环境的证据，而不是一次规划会议。

Brooks 自己的建议关乎的是纪律而不是技术：架构师应当有意识地察觉到这种危险，为每一个功能在内存和时间方面赋予一个价值，并抵制那些成本超过回报的功能。一位项目经理可以提供帮助，办法是坚持要求一位以前至少构建过两个系统的架构师，并针对每一个条目询问“谁需要这个，如果它等一等，我们会失去什么？”

## 何时使用

很少有好的理由去重复这种效应，但在以下情况下，一个有意为之的、雄心勃勃的第二个系统可能是正确的选择：

- **第一个系统的核心假设现在是错误的**，例如一个单租户的设计因为监管原因必须变成多租户的，并且不存在增量式的路径。即使在那时，也要把范围限制在新假设所要求的范围之内。
- **你在构建一个研究原型**，其目标就是探索一个很大的设计空间，而没有人依赖于发布它。
- **第一个系统从设计上就是要被扔掉的。** Brooks 也建议“计划好扔掉一个”；如果第一版明确地是一个学习原型，那么一个更完整的第二次构建就是计划，而不是陷阱。用经验教训而不是愿望清单来为它划定边界。

## 何时不使用

- **当当前的系统能够工作并且有用户时。** 演化它；不要为了构建它的替代品而让它停下来。
- **当理由是“更干净”或“更灵活”**，却没有一位具名的用户或一个可衡量的收益时。
- **当计划把许多不相关的改进捆绑进一次发布时。** 把它们拆分开来，每一个都单独发布。
- **当团队从未发布过这类系统时。** 缺乏经验会成倍地放大范围风险。
- **当通用性是投机性的时。** 一个只有一个插件的插件系统，或者一门只有一条规则的规则语言，只有成本而没有收益。

## 相关模式

- [镀金](../镀金/)：给一个功能添加没有被要求的润色；第二系统效应是一整个系统规模上的、由过去的成功所驱动的镀金。
- [大爆炸式重写](../大爆炸式重写/)：在一次切换中替换一个系统；第二个系统常常以这种方式交付，这会使风险叠加。
- [你不会需要它](../你不会需要它/)：把愿望清单削减到现在所需要的东西的原则。
- [内部平台效应](../内部平台效应/)：过度泛化的第二个系统常常会变成的样子。
- [大型预先设计](../大型预先设计/)：一种让整份愿望清单在其中任何一项被检验之前就被写到纸上的规划风格。
- [加尔定律](../加尔定律/)：能工作的复杂系统是从能工作的简单系统演化而来的。
- [更差即更好](../更差即更好/)：一个更简单、更不完整的系统常常胜过一个完整的系统的论点。
- [绞杀者无花果应用](../绞杀者无花果应用/)：一次性整体替换第一个系统的增量式替代方案。

## 参考文献与延伸阅读

- Frederick P. Brooks Jr.，*The Mythical Man-Month: Essays on Software Engineering*，Addison-Wesley，1975 年；纪念版，1995 年。第 5 章“The Second-System Effect”是最初的描述。<https://en.wikipedia.org/wiki/The_Mythical_Man-Month>
- Wikipedia，“Second-system effect”。<https://en.wikipedia.org/wiki/Second-system_effect>
- Joel Spolsky，“Things You Should Never Do, Part I”，*Joel on Software*，2000 年。<https://www.joelonsoftware.com/2000/04/06/things-you-should-never-do-part-i/>
- Eric S. Raymond，*The Art of Unix Programming*，Addison-Wesley，2003 年。讨论了 Unix 历史中的复杂性、功能蔓延和第二系统效应。
- Richard P. Gabriel，“Lisp: Good News, Bad News, How to Win Big”，1991 年。引入了“更差就是更好”的文章。
- John Gall，*Systemantics: How Systems Really Work and How They Fail*，Quadrangle/The New York Times Book Company，1977 年。加尔定律的出处。
- Martin Fowler，“StranglerFigApplication”，martinfowler.com。<https://martinfowler.com/bliki/StranglerFigApplication.html>
- Wikipedia，“Feature creep”。<https://en.wikipedia.org/wiki/Feature_creep>
