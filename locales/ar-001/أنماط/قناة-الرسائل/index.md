---
title: قناة الرسائل
slug: قناة-الرسائل
category: enterprise-integration
kind: pattern
summary: صِل تطبيقًا مرسلًا بتطبيقات مستقبِلة عبر أنبوب منطقي مسمى في نظام المراسلة، حتى يخاطب المرسلون قناة لا مستقبِلًا.
aliases:
  - قناة الرسائل
  - القناة
  - الطابور
  - الموضوع
  - Message Channel
  - Channel
  - Queue
  - Topic
tags:
  - messaging
  - eip
  - channels
  - asynchronous
related:
  - المراسلة
  - الرسالة
  - قناة-من-نقطة-إلى-نقطة
  - قناة-النشر-والاشتراك
  - قناة-نوع-البيانات
  - قناة-الرسائل-الميتة
  - قناة-الرسائل-غير-الصالحة
  - نقطة-نهاية-الرسائل
---
# قناة الرسائل

## ملخص

قناة الرسائل عنوان منطقي مسمى داخل نظام مراسلة. يكتب المرسل رسالة إلى قناة؛ ويقرأ المستقبِل الرسائل من قناة؛ ولا يحتاج أيٌّ منهما معرفة من على الطرف الآخر. ومجموعة القنوات في نظام، بأسمائها، ودلالاتها، ونوع البيانات التي تحملها كلٌّ منها، الواجهة الحقيقية بين التطبيقات التي تستخدمها.

## أسماء أخرى

القناة. وتستخدم المنتجات أسماءها: *طابور* للتسليم واحد لواحد و*موضوع* (أو مبادل، أو عنوان) للتسليم واحد لكثير. ويسمّي Kafka قنواته مواضيع، مقسّمة للتوسع.

## الغرض

منح المرسلين والمستقبِلين عنوانًا مشتركًا مستقرًا تتدفق عبره الرسائل، حتى تتفق التطبيقات على *أين* تتبادل البيانات دون معرفة أي شيء عن هوية بعضها، أو موقعه، أو عدده.

## المشكلة

يتبنى متجر إلكتروني [المراسلة](../المراسلة/) ويبدأ صغيرًا: طابور واحد اسمه `orders`. تضع خدمة الطلبات فيه كل رسالة متعلقة بالطلبات: الطلبات الجديدة، والإلغاءات، وتغييرات العناوين، والمبالغ المستردة، كلٌّ بحقل `type`. وتستهلك خدمة المستودع من `orders` وتعالج الطلبات الجديدة والإلغاءات.

ثم يحتاج فريق الفوترة المبالغ المستردة والطلبات الجديدة أيضًا، فيستهلك هو أيضًا من `orders`. وخلال ساعة، يبلغ الفريقان عن رسائل مفقودة. وهي ليست مفقودة: يسلّم الطابور كل رسالة إلى مستهلك واحد بالضبط، فتتنافس خدمتا المستودع والفوترة على الرسائل نفسها، ويرى كلٌّ منهما نصفها تقريبًا. تفوتر الفوترة نصف الطلبات؛ ويشحن المستودع نصفها.

يصلح الفريق ذلك بجعل الفوترة تعيد نشر ما تتلقاه، ما يخلق حلقة. ويقترح أحدهم أن «يختلس المستهلكون النظر ويعيدوا» ما لا يريدونه. وفي الأثناء يحمل كود المستودع `switch` متناميًا على `type`، وكل نوع رسالة جديد، حتى المقصود للفوترة فقط، يجب نشره إلى المستودع أولًا حتى لا ينهار على نوع مجهول.

الخطأ الأساسي معاملة «القناة» تفصيلًا تنفيذيًا. أي القنوات توجد، وهل تسلّم كلٌّ منها إلى مستقبِل واحد أو إلى الجميع، وما تحمله كلٌّ منها قرارات تصميم، وهنا لم يتخذها أحد.

## السياق والقوى المؤثرة

- **ينبغي ألا يعرف المرسلون المستقبِلين.** يجب ألا تتطلب إضافة مستقبِل جديد تغيير المرسل.
- **تختلف دلالات التسليم.** بعض الرسائل عمل يُنجز مرة واحدة بواحد من عمال كثيرين؛ وأخرى أخبار ينبغي أن يراها كل طرف مهتم.
- **يحتاج المستقبِلون معرفة ما يحصلون عليه.** القناة التي تحمل أنواعًا كثيرة غير مرتبطة تجبر كل مستقبِل على فهمها كلها.
- **القنوات ليست مجانية.** كلٌّ منها تهيئة للإنشاء، والتأمين، والمراقبة، والإحالة إلى التقاعد في النهاية. وآلاف القنوات المرتجلة صعبة الإدارة كقناة واحدة محمّلة فوق طاقتها.
- **القنوات عقود طويلة الأمد.** إعادة تسمية واحدة تعني تنسيق كل مرسل ومستقبِل.
- **تحتاج الرسائل غير الصالحة وغير القابلة للتسليم مكانًا تذهب إليه**، وإلا تحجب أو تختفي.

## الحل

صِل التطبيقات عبر قنوات مصممة صراحة. لكل قناة اسم، ودلالة تسليم، وعقد للرسائل التي تحملها. يكتب المرسل إلى قناة بالاسم؛ ويحفظ نظام المراسلة الرسالة هناك؛ ويقرأ المستقبِلون من القناة بالاسم. وتفك القناة اقتران الطرفين في الهوية (لا يعرف المرسل من يقرأ)، وفي العدد (مستقبِل واحد أو مئة)، وفي الزمن (قد يقرأ المستقبِل لاحقًا).

تأتي القنوات بنوعين أساسيين:

- **[قناة من نقطة إلى نقطة](../قناة-من-نقطة-إلى-نقطة/)**: تُستهلك كل رسالة بمستقبِل واحد بالضبط، حتى حين يستمع عدة مستقبِلين. استخدمها للأوامر وبنود العمل. وعدة مستقبِلين على قناة نقطة إلى نقطة واحدة يعملون [المستهلكون المتنافسون](../المستهلكون-المتنافسون/).
- **[قناة النشر والاشتراك](../قناة-النشر-والاشتراك/)**: تُسلَّم كل رسالة إلى كل مشترك. استخدمها للأحداث التي تهم عدة تطبيقات.

يتبع تصميم القنوات الجيد بضع قواعد مستقاة من فهرس *Enterprise Integration Patterns*:

- **نوع بيانات واحد لكل قناة**، نمط [قناة نوع البيانات](../قناة-نوع-البيانات/)، حتى يعرف المستقبِلون ما سيحصلون عليه من حيث يصل.
- **قنوات منفصلة للإخفاقات**: [قناة الرسائل غير الصالحة](../قناة-الرسائل-غير-الصالحة/) للرسائل التي لا يستطيع المستقبِل فهمها، و[قناة الرسائل الميتة](../قناة-الرسائل-الميتة/) للرسائل التي لا يستطيع نظام المراسلة تسليمها.
- **سمِّ القنوات بالبيانات، لا بالمستهلك**: `sales.order-placed` تنجو من وصول مشترك ثالث؛ و`warehouse-feed` لا تنجو.

المشاركون:

- **القناة**: عنوان منطقي مسمى بدلالات تسليم ونوع رسالة متوقع.
- **المرسل**: يكتب الرسائل إلى قناة عبر نقطة نهاية مرسلة.
- **المستقبِل**: يقرأ الرسائل من قناة عبر نقطة نهاية مستقبِلة.
- **نظام المراسلة**: ينشئ القنوات، ويخزّن الرسائل فيها، ويفرض دلالاتها.

القناة مفهوم *منطقي*. ففي RabbitMQ تكون قناة النقطة إلى النقطة عادةً طابورًا دائمًا وقناة النشر والاشتراك مبادل fanout أو topic بطابور لكل مشترك؛ وفي Kafka كلاهما مواضيع، والفرق يأتي من هل يتشارك المستقبِلون مجموعة مستهلكين. وينبغي أن تعبّر شيفرة التطبيق عن القناة المنطقية وتدع محوّلًا يربطها بالمنتج.

## البنية

```mermaid
flowchart LR
    O[Order service] -- ShipOrder --> P2P[["warehouse.ship-order (point-to-point)"]]
    P2P --> W1[Warehouse worker 1]
    P2P -. or .-> W2[Warehouse worker 2]
    O -- OrderPlaced --> PS[["sales.order-placed (publish-subscribe)"]]
    PS --> B[Billing]
    PS --> L[Loyalty]
    PS --> A[Analytics]
    P2P -. rejected .-> DL[["dead-letter"]]
```

ترسل خدمة الطلبات الآن إلى قناتين بدلالات مختلفة. يذهب أمر `ShipOrder` إلى قناة نقطة إلى نقطة، حيث يلتقطه عامل مستودع واحد بالضبط. ويذهب حدث `OrderPlaced` إلى قناة نشر واشتراك، فتتلقى الفوترة، والولاء، والتحليلات كلٌّ نسختها. والرسائل التي لا يمكن معالجتها تذهب إلى قناة الرسائل الميتة بدلًا من الدوران أو الاختفاء. وإضافة مشترك رابع تعني إنشاء اشتراك جديد واحد، بلا تغيير في خدمة الطلبات.

## مثال

يصف التطبيق قنواته مرة واحدة، في الشيفرة، بأسمائها، ودلالاتها، ومحللات رسائلها. ويربط محوّل تلك التعريفات المنطقية بـRabbitMQ باستخدام العميل `amqplib`؛ ويستطيع محوّل آخر ربط التعريفات نفسها بـKafka أو خدمة سحابية.

```typescript
// channels.ts: the catalog of channels, shared by senders and receivers
export type ChannelKind = "point-to-point" | "publish-subscribe";

export interface ChannelDefinition<T> {
  name: string;
  kind: ChannelKind;
  parse: (raw: unknown) => T; // throws when the message does not match the channel's type
}

export const defineChannel = <T>(name: string, kind: ChannelKind, parse: (raw: unknown) => T): ChannelDefinition<T> =>
  ({ name, kind, parse });

export interface ShipOrder { orderId: string; lines: { sku: string; quantity: number }[] }
export interface OrderPlaced { orderId: string; customerId: string; totalCents: number; placedAt: string }

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;

export const Channels = {
  shipOrder: defineChannel<ShipOrder>("warehouse.ship-order", "point-to-point", (raw) => {
    if (!isRecord(raw) || typeof raw.orderId !== "string" || !Array.isArray(raw.lines)) {
      throw new TypeError("not a ShipOrder");
    }
    return raw as unknown as ShipOrder;
  }),
  orderPlaced: defineChannel<OrderPlaced>("sales.order-placed", "publish-subscribe", (raw) => {
    if (!isRecord(raw) || typeof raw.orderId !== "string" || typeof raw.totalCents !== "number") {
      throw new TypeError("not an OrderPlaced");
    }
    return raw as unknown as OrderPlaced;
  }),
} as const;
```

يحوّل محوّل RabbitMQ كل قناة منطقية إلى كائنات الوسيط الصحيحة ويطبّق قواعد الإقرار والرسائل الميتة نفسها في كل مكان:

```typescript
import amqp, { type ConfirmChannel, type ConsumeMessage } from "amqplib";
import type { ChannelDefinition } from "./channels.js";

const DEAD_LETTER = "dead-letter";

export class RabbitChannels {
  private constructor(private readonly broker: ConfirmChannel) {}

  static async connect(url: string): Promise<RabbitChannels> {
    const connection = await amqp.connect(url);
    const broker = await connection.createConfirmChannel();
    await broker.prefetch(20);
    await broker.assertExchange(DEAD_LETTER, "fanout", { durable: true });
    await broker.assertQueue(DEAD_LETTER, { durable: true });
    await broker.bindQueue(DEAD_LETTER, DEAD_LETTER, "");
    return new RabbitChannels(broker);
  }

  async send<T>(channel: ChannelDefinition<T>, body: T, correlationId?: string): Promise<void> {
    await this.declare(channel);
    const content = Buffer.from(JSON.stringify(body));
    const options = { persistent: true, contentType: "application/json", messageId: crypto.randomUUID(), correlationId };
    if (channel.kind === "point-to-point") this.broker.sendToQueue(channel.name, content, options);
    else this.broker.publish(channel.name, "", content, options);
    await this.broker.waitForConfirms(); // resolve only once the broker has stored the message
  }

  async receive<T>(
    channel: ChannelDefinition<T>,
    subscriber: string,
    handler: (body: T, raw: ConsumeMessage) => Promise<void>,
  ): Promise<void> {
    await this.declare(channel);
    let queue = channel.name;
    if (channel.kind === "publish-subscribe") {
      // Each subscriber gets its own durable queue bound to the exchange, so each sees every message.
      queue = `${channel.name}.${subscriber}`;
      await this.broker.assertQueue(queue, { durable: true, deadLetterExchange: DEAD_LETTER });
      await this.broker.bindQueue(queue, channel.name, "");
    }

    await this.broker.consume(queue, async (message) => {
      if (!message) return; // the broker canceled this consumer
      let body: T;
      try {
        body = channel.parse(JSON.parse(message.content.toString("utf8")));
      } catch {
        this.broker.nack(message, false, false); // wrong type for this channel: dead-letter, never requeue
        return;
      }
      try {
        await handler(body, message);
        this.broker.ack(message);
      } catch {
        this.broker.nack(message, false, !message.fields.redelivered); // retry once, then dead-letter
      }
    });
  }

  private async declare<T>(channel: ChannelDefinition<T>): Promise<void> {
    if (channel.kind === "point-to-point") {
      await this.broker.assertQueue(channel.name, { durable: true, deadLetterExchange: DEAD_LETTER });
    } else {
      await this.broker.assertExchange(channel.name, "fanout", { durable: true });
    }
  }
}
```

يتحدث المرسلون والمستقبِلون الآن بمصطلحات القنوات، وتنتج الدلالات من التعريف:

```typescript
import { Channels } from "./channels.js";

const channels = await RabbitChannels.connect(process.env.AMQP_URL ?? "amqp://localhost");

// Order service: one command for the warehouse, one event for whoever cares.
await channels.send(Channels.shipOrder, { orderId: "8812", lines: [{ sku: "KETTLE-1", quantity: 2 }] });
await channels.send(Channels.orderPlaced, {
  orderId: "8812", customerId: "c-1042", totalCents: 8_998, placedAt: new Date().toISOString(),
});

// Billing and loyalty each receive every OrderPlaced; warehouse workers share ShipOrder.
await channels.receive(Channels.orderPlaced, "billing", async (order) => console.info(`invoice ${order.orderId}`));
await channels.receive(Channels.orderPlaced, "loyalty", async (order) => console.info(`points for ${order.customerId}`));
await channels.receive(Channels.shipOrder, "warehouse", async (cmd) => console.info(`pick ${cmd.orderId}`));
```

لاحظ أن نوع `body` في كل معالج يأتي من تعريف القناة: قناة نوع بيانات يفرضها المترجم على جانب الإرسال والمحلل على جانب الاستقبال. ولاحظ أيضًا أن الفوترة والولاء لم يعودا يتنافسان، لأن قناة النشر والاشتراك تعطي كل مشترك طابوره.

## متى تستخدمه

- في أي وقت تتواصل فيه التطبيقات عبر [المراسلة](../المراسلة/): تسافر كل رسالة على قناة ما، فالسؤال فقط هل تصمم القنوات عمدًا.
- حين تحتاج إضافة مستقبِلين دون تغيير المرسلين، مثلًا مستهلكون جدد لأحداث الطلبات.
- حين يجب توزيع العمل عبر مجمع من العمال القابلين للتبادل (نقطة إلى نقطة).
- حين يجب أن تتفاعل عدة تطبيقات مع الحقيقة نفسها (نشر واشتراك).
- حين تريد فصل حركة المرور بالنوع، أو الأولوية، أو المستأجر حتى لا يستطيع تدفق تجويع آخر أو إفساده.

## متى لا تستخدمه

- حين يحتاج مستقبِل واحد التقاط مجموعة فرعية من الرسائل من قناة مزدحمة بناءً على المحتوى. ففكّر في التوجيه بـ[الموجّه القائم على المحتوى](../الموجّه-القائم-على-المحتوى/) أو [مرشح الرسائل](../مرشح-الرسائل/) بدلًا من مضاعفة قنوات شبه متطابقة يدويًا.
- حين تُغرى بإنشاء قناة لكل نسخة مستقبِلة أو لكل طلب. فاستخدم [عنوان الرد](../عنوان-الرد/) والارتباط للردود بدلًا من آلاف القنوات قصيرة العمر، ما لم يكن الوسيط مصممًا لذلك.
- حين يعيش مكونان في العملية نفسها والنشر نفسه. فطابور داخل العملية أو استدعاء مباشر أبسط من قناة وسيط.
- حين ستحمل القناة أنواعًا كثيرة غير مرتبطة «للمرونة». فهذا يعيد إنشاء طابور `orders` المحمّل فوق طاقته؛ قسّم بالنوع.
- حين يحتاج التفاعل إجابة متزامنة فورية والطرفان متاحان دائمًا. فقد يكون [استدعاء الإجراء البعيد](../استدعاء-الإجراء-البعيد/) الأنسب.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يُفك اقتران المرسلين والمستقبِلين في الهوية، والعدد، والزمن | القنوات عقود طويلة الأمد صعبة إعادة التسمية |
| دلالات التسليم (واحد أو الكل) صريحة | تصبح القنوات الكثيرة جدًا عبئًا تشغيليًا وعبء حوكمة |
| تجعل القنوات محددة الأنواع المستقبِلين أبسط وأكثر أمانًا | تدفع القنوات القليلة جدًا التوجيه وفحوص الأنواع إلى كل مستقبِل |
| يمكن إضافة مستقبِلين جدد دون لمس المرسلين | تتسرب فروق المنتجات (الطوابير، والمبادلات، والمواضيع، والأقسام) إن لم تُجرَّد |
| للإخفاقات وجهة معرّفة | طوبولوجيا القنوات غير مرئية في الشيفرة ما لم تحتفظ بفهرس |

التوتر المحوري بين قنوات قليلة وكثيرة. القنوات القليلة عامة الغرض سهلة الإعداد وتجعل كل مستقبِل يفرز ويرشح. والقنوات الكثيرة المحددة تجعل المستقبِلين بسيطين وتحوّل إدارة القنوات إلى عمل حقيقي. ويلاحظ Hohpe وWoolf أن القنوات تُثبَّت عادةً وقت التصميم بدلًا من إنشائها ديناميكيًا، وهذا الافتراضي الصحيح: عامل مجموعة القنوات واجهة برمجية، واحتفظ بها في فهرس مثل كائن `Channels` أعلاه، وراجع التغييرات عليها كما تراجع تغيير واجهة برمجية.

## ملاحظات التنفيذ

- **احتفظ بفهرس قنوات.** أدرج كل قناة بمالكها، ودلالاتها، ونوع رسالتها، ومستهلكيها. وولّد تهيئة الوسيط منه حيث تستطيع.
- **استخدم اصطلاح تسمية.** شيء مثل `<owning-domain>.<message-name>` (`sales.order-placed`، `warehouse.ship-order`) يخبر القرّاء من يملك القناة وما يتدفق عبرها.
- **أعلن بتساوي قوى.** تأكيد طابور أو مبادل موجود مسبقًا بالإعدادات نفسها آمن في RabbitMQ؛ والإعدادات غير المتطابقة تخفق، ما يلتقط انحراف التهيئة مبكرًا.
- **افصل غير الصالح عن غير القابل للتسليم.** تنتمي الرسالة المشوهة إلى قناة رسائل غير صالحة؛ والرسالة سليمة الصياغة التي تواصل الإخفاق تنتمي إلى قناة رسائل ميتة. وتدمجهما فرق كثيرة؛ فاحتفظ بالسبب في ترويسة إن فعلت.
- **انتبه للترتيب.** لا تحافظ قناة نقطة إلى نقطة بمستهلكين متنافسين على ترتيب المعالجة. فإن كان الترتيب مهمًا، قسّم بالمفتاح أو استخدم مستهلكًا واحدًا لكل مفتاح.
- **أمّن لكل قناة.** امنح كل تطبيق حقوق الإرسال أو الاستقبال فقط على القنوات التي يستخدمها.
- **راقب لكل قناة.** العمق، وعمر أقدم رسالة، وعدد المستهلكين لكل قناة مقاييس الصحة الأساسية.

## استخدامات معروفة

- يطبّق RabbitMQ القنوات طوابيرَ ومبادلات (direct، وfanout، وtopic، وheaders) تحت نموذج AMQP 0-9-1.
- يعرّف Java Message Service API وجهتي `Queue` و`Topic` لقنوات النقطة إلى النقطة والنشر والاشتراك.
- تعمل مواضيع Apache Kafka قنوات نشر واشتراك، وتجعل مجموعات المستهلكين الموضوع يتصرف كقناة نقطة إلى نقطة داخل كل مجموعة.
- تُربط طوابير Amazon SQS ومواضيع SNS، وطوابير Azure Service Bus ومواضيعها مع الاشتراكات، مباشرة بنوعي القنوات.

## أنماط ذات صلة

- [المراسلة](../المراسلة/): أسلوب التكامل الذي تجعله القنوات ممكنًا.
- [الرسالة](../الرسالة/): ما يسافر عبر القناة.
- [قناة من نقطة إلى نقطة](../قناة-من-نقطة-إلى-نقطة/): قناة تسلّم كل رسالة إلى مستقبِل واحد.
- [قناة النشر والاشتراك](../قناة-النشر-والاشتراك/): قناة تسلّم كل رسالة إلى كل مشترك.
- [قناة نوع البيانات](../قناة-نوع-البيانات/): نوع رسالة واحد لكل قناة، حتى يعرف المستقبِلون ما يتوقعون.
- [قناة الرسائل الميتة](../قناة-الرسائل-الميتة/): حيث يضع نظام المراسلة الرسائل التي لا يستطيع تسليمها.
- [قناة الرسائل غير الصالحة](../قناة-الرسائل-غير-الصالحة/): حيث يضع المستقبِلون الرسائل التي لا يستطيعون فهمها.
- [نقطة نهاية الرسائل](../نقطة-نهاية-الرسائل/): شيفرة التطبيق التي تتصل بقناة.

## المراجع وقراءات إضافية

- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*، Addison-Wesley، 2003. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe وBobby Woolf، «Message Channel»، موقع Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageChannel.html>
- Gregor Hohpe وBobby Woolf، «Introduction to Messaging Channels»، موقع Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessagingChannelsIntro.html>
- توثيق RabbitMQ، «AMQP 0-9-1 Model Explained». <https://www.rabbitmq.com/tutorials/amqp-concepts>
- توثيق RabbitMQ، «Queues». <https://www.rabbitmq.com/docs/queues>
- توثيق amqplib، «Channel API reference». <https://amqp-node.github.io/amqplib/channel_api.html>
- توثيق Apache Kafka. <https://kafka.apache.org/documentation/>
- Microsoft، «Publisher-Subscriber pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/publisher-subscriber>
- ويكيبيديا، «Message queue». <https://en.wikipedia.org/wiki/Message_queue>
