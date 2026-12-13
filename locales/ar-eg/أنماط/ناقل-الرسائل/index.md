---
title: ناقل الرسائل
slug: ناقل-الرسائل
category: enterprise-integration
kind: pattern
summary: امنح مجموعة من التطبيقات عمودًا فقريًا مشتركًا للمراسلة، ونموذج بيانات مشتركًا، ومجموعة مشتركة من الأوامر والأحداث، حتى يمكن إضافة أيٍّ منها أو إزالته دون أن يلاحظ الآخرون.
aliases:
  - حافلة الرسائل
  - حافلة الخدمات
  - حافلة التكامل
  - حافلة الأحداث
  - Message Bus
  - Service bus
  - Integration bus
  - Event bus
tags:
  - messaging
  - integration
  - architecture
  - decoupling
related:
  - وسيط-الرسائل
  - نموذج-البيانات-القياسي
  - قناة-النشر-والاشتراك
  - محوّل-القناة
  - بوابة-المراسلة
  - رسالة-الأمر
  - رسالة-الحدث
  - المعمارية-الموجهة-بالأحداث
---
# ناقل الرسائل

## ملخص

حافلة الرسائل معمارية تكامل تتعاون فيها تطبيقات منفصلة عبر بنية تحتية مراسلية مشتركة واحدة، متفقة على صيغة رسائل مشتركة وفهرس مشترك من الأوامر والأحداث. ويتصل كل تطبيق بالحافلة مرة واحدة، عبر محوّله أو بوابته، بدلًا من الاتصال بكل تطبيق آخر يحتاجه. وتنضم التطبيقات الجديدة بالتحدث بلغة الحافلة؛ وتنفصل القديمة دون أن يتغير أحد آخر.

## أسماء أخرى

حافلة الخدمات، وحافلة التكامل، وحافلة الأحداث. و[حافلة خدمات المؤسسات](https://en.wikipedia.org/wiki/Enterprise_service_bus) (ESB) عائلة منتجات تطبّق هذه الفكرة، كثيرًا مع التوجيه، والتحويل، والتنسيق مضافة فوقها.

## الغرض

تمكين تطبيقات مستقلة كثيرة من العمل معًا مع بقائها مفكوكة الاقتران، بمنحها عمودًا فقريًا اتصاليًا مشتركًا واحدًا ومفردات مشتركة واحدة بدلًا من شبكة من الوصلات نقطة إلى نقطة.

## المشكلة

نما تاجر تجزئة متوسط الحجم تكاملًا تلو الآخر. يستدعي موقع التجارة الإلكترونية نظام إدارة الطلبات مباشرة. وتكتب إدارة الطلبات ملفًا كل ساعة للمستودع. ويستدعي المستودع الفوترة عبر SOAP، وتدفع الفوترة الفواتير إلى المحاسبة عبر FTP، وتكشط خدمة العملاء شاشات ثلاثة من هذه الأنظمة. وبرنامج الولاء التالي، ويحتاج بيانات الطلبات، وبيانات المرتجعات، وبيانات العملاء.

عُدّ الوصلات. مع `n` تطبيقًا، يميل التكامل نقطة إلى نقطة نحو `n(n - 1)/2` وصلة، لكلٍّ بروتوكولها، وصيغتها، ومعالجة أخطائها، ومالكها. ويحتاج كل تطبيق جديد عدة وصلات جديدة. ويكسر كل تغيير في واجهة تطبيق عدة وصلات قديمة. ولم يعد أحد يستطيع رسم الصورة كاملة، والتكاملات حيث تبدأ أغلب التعطلات.

لا يريد فريق برنامج الولاء بناء تكامله المخصص الرابع والخامس. يريد أن يقول، «أخبرني كلما وُضع طلب أو أُرجع»، مرة واحدة، ويحصل على الإجابة من أي مكان تأتي منه.

## السياق والقوى المؤثرة

- **التطبيقات مستقلة.** تبنيها فرق أو مورّدون مختلفون، على تقنيات مختلفة، بجداول إصدار مختلفة.
- **تتنامى متطلبات التكامل باستمرار.** يريد كل نظام جديد بيانات من عدة أنظمة موجودة.
- **تتضاعف التكاملات نقطة إلى نقطة.** ينمو عددها، والمعرفة التي يتطلبها كلٌّ منها، أسرع من عدد التطبيقات.
- **اللغة المشتركة تكلّف جهدًا.** الاتفاق على صيغ رسائل ومعانٍ مشتركة عبر الفرق بطيء، وسياسي، ولا ينتهي أبدًا.
- **البنية التحتية المركزية تبعية.** كل ما يمر عبر عمود فقري واحد يعتمد على توفر ذلك العمود وسعته.
- **تجذب البنية التحتية الذكية المنطق.** حالما يوجد مكوّن مركزي، يوجد ضغط لوضع التوجيه، والتحويل، وقواعد العمل فيه، حيث يستطيع قليلون رؤيتها أو اختبارها.

## الحل

أرسِ ثلاثة أمور تشكّل الحافلة معًا:

1. **بنية تحتية مراسلية مشتركة.** نظام مراسلة منطقي واحد (عنقود وسطاء واحد، أو مجموعة مجسورة منها) يستطيع كل تطبيق الوصول إليه، بمخطط تسمية قنوات متسق.
2. **نموذج بيانات مشترك.** [نموذج البيانات القياسي](../نموذج-البيانات-القياسي/) للرسائل على الحافلة، حتى يبدو `OrderPlaced` من المتجر الإلكتروني و`OrderPlaced` من مركز الاتصال متطابقين.
3. **مجموعة أوامر وأحداث مشتركة.** فهرس من [رسالة الأمر](../رسالة-الأمر/) التي تستطيع التطبيقات إرسالها و[رسالة الحدث](../رسالة-الحدث/) التي تستطيع نشرها، لكلٍّ مالك ومخطط.

يتصل كل تطبيق بالحافلة عبر واجهة واحدة يتحكم فيها. تستخدم التطبيقات المبنية للمراسلة [بوابة المراسلة](../بوابة-المراسلة/). وتُوصل التطبيقات التي لا تستطيع التغير بـ[محوّل القناة](../محوّل-القناة/) يترجم نموذجها الأصلي إلى القانوني. وتسافر الأحداث على [قناة النشر والاشتراك](../قناة-النشر-والاشتراك/) حتى يستطيع أي عدد من التطبيقات التفاعل؛ وتسافر الأوامر على قنوات نقطة إلى نقطة يملكها التطبيق الذي يعالجها.

المشاركون:

- **البنية التحتية للحافلة**: الوسطاء والقنوات، إضافة إلى اصطلاحات التسمية والوصول.
- **فهرس الرسائل**: مخططات قانونية لكل أمر وحدث، ذات إصدارات ومملوكة.
- **نقاط نهاية الحافلة**: بوابة أو محوّل واحد لكل تطبيق.
- **التطبيقات**: الأنظمة التي تنشر، وتشترك، وترسل، وتعالج.
- **الحوكمة**: أيًا كان من يعتمد أنواع الرسائل الجديدة والتغييرات الكاسرة.

يستحق الأمر مقارنة الحافلة بـ[وسيط الرسائل](../وسيط-الرسائل/)، أقرب جيرانها في الفهرس. وسيط الرسائل مكوّن مركزي يتلقى الرسائل ويقرر أين تذهب، موجّه محوري يحمل منطق التوجيه. وحافلة الرسائل معمارية اتفاقات: بنية تحتية مشتركة، وصيغ مشتركة، وأوامر مشتركة. وقد تستخدم الحافلة وسطاء داخلها، وقد تحتوي بضعة مكونات توجيه، لكن وعدها الأساسي أن التطبيقات تستطيع الانضمام أو المغادرة بالامتثال للعقد المشترك، دون تغيير أي أحد آخر. ولخّص Martin Fowler وJames Lewis التفضيل الحديث بـ«نقاط نهاية ذكية وأنابيب غبية»: أبقِ الحافلة بسيطة وضع المنطق في التطبيقات.

## البنية

```mermaid
flowchart TB
    subgraph Apps[Applications]
        WEB[Web shop]
        OMS[Order management]
        WH[Warehouse, legacy]
        BILL[Billing]
        LOY[Loyalty program, new]
    end
    WEB -- gateway --> BUS
    OMS -- gateway --> BUS
    WH -- channel adapter --> BUS
    BILL -- gateway --> BUS
    LOY -- gateway --> BUS
    BUS[[Message bus: shared channels, canonical model, command and event catalog]]
```

لكل تطبيق وصلة واحدة بالضبط، بالحافلة. تنشر إدارة الطلبات `OrderPlaced` على الحافلة. وتشترك الفوترة، ومحوّل المستودع، وبرنامج الولاء الجديد كلٌّ فيه، دون أن تعرف إدارة الطلبات كم مشتركًا يوجد. وحين يصل برنامج الولاء، لا يتغير شيء آخر: يصل بوابته، ويشترك في الأحداث التي يحتاجها، ويبدأ نشر `PointsAwarded` لأي أحد آخر يهتم.

## مثال

قلب الحافلة، من وجهة نظر التطبيق، فهرس رسائل محدد الأنواع وعميل صغير يفرض اصطلاحات الحافلة: أسماء القنوات، والأظرف، والفرق بين نشر الأحداث وإرسال الأوامر. وهذا العميل في TypeScript مبني فوق نقل قابل للتبديل حتى تعمل الشيفرة نفسها على وسيط حقيقي في الإنتاج وفي الذاكرة في الاختبارات.

```typescript
// The shared catalog: in practice a versioned package published from one repository.
export interface Money { amountCents: number; currency: string }

export type BusEvent =
  | { type: "sales.OrderPlaced.v1"; orderId: string; customerId: string; total: Money; placedAt: string }
  | { type: "sales.OrderReturned.v1"; orderId: string; refund: Money; returnedAt: string }
  | { type: "loyalty.PointsAwarded.v1"; customerId: string; points: number; reason: string };

export type BusCommand =
  | { type: "billing.CaptureInvoice.v1"; invoiceId: string; orderId: string; amount: Money }
  | { type: "warehouse.ReserveStock.v1"; orderId: string; lines: { sku: string; quantity: number }[] };

type Message = BusEvent | BusCommand;
type ByType<U extends Message, T extends U["type"]> = Extract<U, { type: T }>;

export interface Envelope<M extends Message = Message> {
  messageId: string;
  correlationId: string;
  source: string;
  occurredAt: string;
  message: M;
}

export interface Transport {
  publish(channel: string, envelope: Envelope): Promise<void>;
  subscribe(channel: string, group: string, handler: (envelope: Envelope) => Promise<void>): Promise<void>;
}

// Conventions in one place: events fan out on topics, commands go to the owner's queue.
const eventChannel = (type: string) => `bus.events.${type}`;
const commandChannel = (type: string) => `bus.commands.${type.split(".")[0]}`;

export class MessageBus {
  constructor(private readonly transport: Transport, private readonly applicationName: string) {}

  async publish(event: BusEvent, correlationId: string = crypto.randomUUID()): Promise<void> {
    await this.transport.publish(eventChannel(event.type), this.wrap(event, correlationId));
  }

  async send(command: BusCommand, correlationId: string = crypto.randomUUID()): Promise<void> {
    await this.transport.publish(commandChannel(command.type), this.wrap(command, correlationId));
  }

  async on<T extends BusEvent["type"]>(
    type: T,
    handler: (event: ByType<BusEvent, T>, envelope: Envelope) => Promise<void>,
  ): Promise<void> {
    // Group per application: each application gets its own copy; instances share it.
    await this.transport.subscribe(eventChannel(type), this.applicationName, async (envelope) => {
      await handler(envelope.message as ByType<BusEvent, T>, envelope);
    });
  }

  async handle<T extends BusCommand["type"]>(
    type: T,
    handler: (command: ByType<BusCommand, T>, envelope: Envelope) => Promise<void>,
  ): Promise<void> {
    const owner = type.split(".")[0];
    if (owner !== this.applicationName) {
      throw new Error(`${this.applicationName} cannot handle ${type}; commands belong to ${owner}`);
    }
    await this.transport.subscribe(commandChannel(type), owner, async (envelope) => {
      if (envelope.message.type !== type) return; // the owner's queue carries all of its commands
      await handler(envelope.message as ByType<BusCommand, T>, envelope);
    });
  }

  private wrap(message: Message, correlationId: string): Envelope {
    return {
      messageId: crypto.randomUUID(),
      correlationId,
      source: this.applicationName,
      occurredAt: new Date().toISOString(),
      message,
    };
  }
}
```

هذا برنامج الولاء الجديد ينضم إلى الحافلة. لا يحتاج شيئًا من الفرق التي تملك الطلبات أو المرتجعات: يشترك في أحداثها المنشورة وينشر أحداثه.

```typescript
declare const transport: Transport;
declare const pointsLedger: {
  award(customerId: string, points: number, sourceMessageId: string): Promise<boolean>;
  revokeForOrder(orderId: string, sourceMessageId: string): Promise<void>;
};

const bus = new MessageBus(transport, "loyalty");

await bus.on("sales.OrderPlaced.v1", async (order, envelope) => {
  const points = Math.floor(order.total.amountCents / 100); // one point per currency unit
  const awarded = await pointsLedger.award(order.customerId, points, envelope.messageId);
  if (awarded) {
    await bus.publish(
      { type: "loyalty.PointsAwarded.v1", customerId: order.customerId, points, reason: `order ${order.orderId}` },
      envelope.correlationId,
    );
  }
});

await bus.on("sales.OrderReturned.v1", async (returned, envelope) => {
  await pointsLedger.revokeForOrder(returned.orderId, envelope.messageId);
});
```

تعطي أنواع TypeScript كل تطبيق فحوصًا وقت الترجمة مقابل الفهرس، وتتيح اللاحقة `.v1` لتغيير كاسر أن يُشحن `.v2` بجانب الإصدار القديم بينما يهاجر المشتركون. وفي مؤسسة متعددة اللغات سيُعرَّف الفهرس في مخطط محايد لغويًا (JSON Schema، أو Avro، أو Protocol Buffers) ويُولَّد في كل لغة. وعلى جانب البنية التحتية، تُربط قنوات `bus.events.*` بمواضيع باشتراك واحد لكل تطبيق مستهلك، وقنوات `bus.commands.<owner>` بطوابير لا يقرؤها إلا التطبيق المالك.

## متى تستخدمه

- حين تحتاج تطبيقات كثيرة مشاركة البيانات والتفاعل مع نشاط بعضها، وتصبح الوصلات نقطة إلى نقطة غير قابلة للإدارة.
- حين تنضم التطبيقات وتغادر مع الوقت (استحواذات، ومنتجات جديدة، وإحالات إلى التقاعد)، وتريد أن يكون كل تغيير محليًا.
- حين تملك عدة فرق عدة أنظمة، وتستطيع إرساء ملكية مشتركة لفهرس رسائل.
- حين تحتاج مكانًا واحدًا لمراقبة حركة المرور بين التطبيقات، وتأمينها، وتدقيقها.
- حين يجب أن تتعايش الأنظمة القديمة والحديثة، مع محوّلات تجلب القديمة إلى مفردات مشتركة.

## متى لا تستخدمه

- لحفنة من التطبيقات بتكاملات مستقرة وبسيطة. فوصلتان مباشرتان أسهل من حافلة.
- داخل تطبيق واحد أو خدمة صغيرة واحدة. فـ[الوسيط](../الوسيط/) داخل العملية أو استدعاءات الدوال العادية تؤدي المهمة بلا بنية تحتية.
- حين لا تستطيع المؤسسة الاتفاق على فهرس رسائل مشترك أو صيانته. فالحافلة بلا دلالات مشتركة مجرد وسيط مشترك بتكاملات نقطة إلى نقطة فوقه.
- حين تكون أغلب التفاعلات استعلامات متزامنة تحتاج إجابة فورية. فاستخدم الواجهات البرمجية لها واحتفظ بالحافلة للأحداث والأوامر.
- حين تُغرى بوضع منطق العمل، والتنسيق، والتحويلات في الحافلة نفسها. فذلك يعيد إنشاء متجانسة مركزية يعتمد عليها كل فريق ولا يملكها أحد.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يتكامل كل تطبيق مرة واحدة، لا مرة لكل شريك | الحافلة بنية تحتية مشتركة حرجة يجب أن تكون عالية التوفر |
| تنضم التطبيقات وتغادر دون التأثير في الآخرين | يحتاج النموذج القانوني حوكمة وهو بطيء التغير |
| لا يحتاج الناشرون معرفة مشتركيهم | يجعل التوجيه غير المباشر التدفقات من طرف إلى طرف أصعب تتبعًا وتصحيحًا |
| اصطلاحات متسقة للأمان، والمراقبة، والتدقيق | تقرن المخططات المشتركة الفرق على مستوى المفردات |
| تتشارك الأنظمة القديمة والجديدة مفردات واحدة عبر المحوّلات | تدعو منتجات ESB الثقيلة المنطق إلى المنتصف |

التوتر المحوري بين الاتفاق المشترك والتغيير المستقل. تفك الحافلة اقتران التطبيقات على مستوى الوصلات (لا أحد يستدعي أحدًا مباشرة) بإقرانها على مستوى المفردات (الجميع يتحدث اللغة القانونية). وتلك المقايضة تستحق عادةً، لأن المفردات تتغير أبطأ من الوصلات، لكن فقط إن بقيت المفردات صغيرة، وذات إصدارات، ومملوكة. أبقِ الأنابيب غبية، وأبقِ المنطق في التطبيقات، وأعطِ الرسائل إصدارات بدلًا من تحريرها، ودع كل حدث يملكه التطبيق الذي يعرف متى يحدث.

## ملاحظات التنفيذ

- **امتلك كل نوع رسالة.** ينبغي أن يسمّي كل أمر وحدث في الفهرس التطبيق الواحد الذي يعرّفه. والملكية تجيب عن «من يجوز له تغيير هذا المخطط؟».
- **أعطِ إصدارًا، لا تحرّر.** تستطيع التغييرات الإضافية البقاء في مكانها؛ والتغييرات الكاسرة تحصل على إصدار جديد على قناة جديدة، ويُحال القديم إلى التقاعد حالما ينتقل المشتركون.
- **افصل الأوامر عن الأحداث.** للأوامر معالج واحد وتعبّر عن نية («التقط هذه الفاتورة»). وللأحداث أي عدد من المشتركين وتصرّح بحقائق («وُضع الطلب»). وخلطها يشوّش الملكية.
- **ضمّن بيانات التتبع الوصفية.** معرّف الرسالة، ومعرّف الارتباط، والمصدر، والوقت في كل ظرف تجعل التصحيح بين التطبيقات ممكنًا. وقد تساعد الصيغ القياسية مثل CloudEvents.
- **صمّم لمرة واحدة على الأقل.** تعيد أغلب الحافلات التسليم بعد الإخفاقات. وينبغي أن تزيل المعالجات التكرار على معرّف الرسالة، كما يفعل دفتر الولاء أعلاه.
- **وفّر [ناقل التحكم](../ناقل-التحكم/).** تستحق العمليات (إيقاف المستهلكين مؤقتًا، وفحص القنوات، وإعادة تشغيل الرسائل) قناة إدارتها.
- **تجنب النموذج المشترك العملاق.** نموذج قانوني للمؤسسة كلها لا ينتهي أبدًا. انمذج فقط ما يعبر حدود التطبيقات، ودع كل تطبيق يحتفظ بنموذجه الداخلي.

## استخدامات معروفة

- تطبّق منتجات حافلات خدمات المؤسسات مثل بيئة تشغيل Mule لدى MuleSoft وApache ServiceMix الحافلة بميزات توجيه وتحويل فوقها.
- يوفر Azure Service Bus وAmazon EventBridge أعمدة فقرية مراسلية مُدارة تبني عليها المؤسسات حافلات من المواضيع، والطوابير، والقواعد.
- NServiceBus وMassTransit مكتبتان لـ.NET تعطيان التطبيقات تجريد حافلة بأوامر، وأحداث، واصطلاحات فوق وسطاء مثل RabbitMQ وAzure Service Bus.
- يُستخدم Apache Kafka على نطاق واسع عمودًا فقريًا للأحداث، مع سجل مخططات يعمل فهرسًا مشتركًا.

## أنماط ذات صلة

- [وسيط الرسائل](../وسيط-الرسائل/): محور توجيه مركزي؛ والحافلة المعمارية الأوسع للبنية التحتية والاتفاقات المشتركة.
- [نموذج البيانات القياسي](../نموذج-البيانات-القياسي/): المفردات المشتركة التي تجعل الحافلة تعمل.
- [قناة النشر والاشتراك](../قناة-النشر-والاشتراك/): كيف تصل الأحداث إلى كل تطبيق مهتم.
- [محوّل القناة](../محوّل-القناة/): يصل التطبيقات التي لا تستطيع التحدث إلى الحافلة أصليًا.
- [بوابة المراسلة](../بوابة-المراسلة/): كيف تتصل التطبيقات التي تملكها بالحافلة.
- [رسالة الأمر](../رسالة-الأمر/): طلبات الحافلة للتصرف، لكلٍّ معالج واحد.
- [رسالة الحدث](../رسالة-الحدث/): إعلانات الحافلة عن الحقائق، لأي عدد من المشتركين.
- [المعمارية الموجهة بالأحداث](../المعمارية-الموجهة-بالأحداث/): الأسلوب المعماري الذي تخدمه أغلب الحافلات الحديثة.

## المراجع وقراءات إضافية

- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*، Addison-Wesley، 2003. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe وBobby Woolf، «Message Bus»، enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageBus.html>
- David A. Chappell، *Enterprise Service Bus*، O'Reilly، 2004.
- James Lewis وMartin Fowler، «Microservices»، martinfowler.com، 2014. مصدر «نقاط نهاية ذكية وأنابيب غبية». <https://martinfowler.com/articles/microservices.html>
- Microsoft، «Publisher-Subscriber pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/publisher-subscriber>
- Microsoft، «Asynchronous messaging options»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/guide/technology-choices/messaging>
- Chris Richardson، «Pattern: Messaging»، microservices.io. <https://microservices.io/patterns/communication-style/messaging.html>
- مواصفة CloudEvents، Cloud Native Computing Foundation. <https://cloudevents.io/>
- ويكيبيديا، «Enterprise service bus». <https://en.wikipedia.org/wiki/Enterprise_service_bus>
