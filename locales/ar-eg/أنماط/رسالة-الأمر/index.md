---
title: رسالة الأمر
slug: رسالة-الأمر
category: enterprise-integration
kind: pattern
summary: رسالة تطلب من مستقبِل محدد واحد أداء إجراء، حاملة اسم العملية ووسائطها.
aliases:
  - رسالة الأمر
  - Command Message
tags:
  - messaging
  - integration
  - asynchronous
  - distributed-systems
related:
  - الرسالة
  - رسالة-المستند
  - رسالة-الحدث
  - الطلب-والرد
  - الأمر
  - قناة-من-نقطة-إلى-نقطة
  - المستقبِل-متساوي-القوى
  - مُنشِّط-الخدمة
---
# رسالة الأمر

## ملخص

رسالة الأمر [الرسالة](../الرسالة/) غرضها جعل تطبيق آخر يفعل شيئًا. تسمّي عملية، مثل «احجز المخزون» أو «أصدر استردادًا»، وتحمل الوسائط التي تحتاجها تلك العملية. وتسافر عبر قناة مراسلة بدلًا من استدعاء مباشر، فيستطيع المرسل تسليم العمل بموثوقية حتى حين يكون المستقبِل مشغولًا أو غير متصل.

## الغرض

استدعاء إجراء في تطبيق آخر بموثوقية ولا تزامنيًا، بتحويل الاستدعاء إلى رسالة يستطيع نظام مراسلة تخزينها، وتسليمها، وإعادة محاولتها.

## المشكلة

تحتاج خدمة الطلبات لديك أن تحجز خدمة المخزون المخزون حين يدفع عميل. والنهج البديهي استدعاء HTTP متزامن: `POST /reservations`. وينجح ذلك حتى تكون خدمة المخزون قيد النشر، أو محمّلة فوق طاقتها، أو غير قابلة للوصول لحظيًا. فيخفق الدفع حينها، أو يعلق، أو (والأسوأ) تنتهي مهلته بعد أن أجرت خدمة المخزون الحجز فعلًا، ولا أحد يعرف هل يعيد المحاولة.

تستطيع إضافة إعادات محاولة ومهل حول استدعاء HTTP، وينبغي أن تفعل إن احتفظت به. لكن المسألة الأعمق أن خدمة الطلبات تحتاج فقط أن يحدث الحجز في النهاية وبموثوقية. ولا تحتاج أن تكون خدمة المخزون عاملة في اللحظة نفسها. فـ[الاستدعاء الإجرائي البعيد](https://en.wikipedia.org/wiki/Remote_procedure_call) يقرن الخدمتين زمنيًا: يجب أن تكون كلتاهما عاملة، وقابلة للوصول، وسريعة لينجح الطلب.

تزيل المراسلة ذلك الاقتران الزمني، لكن قناة الرسائل الخام تنقل البايتات فقط. فإن وضعت «بعض البيانات عن الطلب 1042» على طابور، يضطر المستقبِل إلى تخمين ما تريد فعله بها. تحتاج طريقة لقول «من فضلك افعل هذا الشيء المحدد» عبر قناة لا تتطلب أن يكون المستقبِل مستمعًا الآن.

## السياق والقوى المؤثرة

- **الاقتران الزمني مكلف.** تخفق الاستدعاءات المتزامنة كلما كان المستدعى غير متاح، والتوفر يتضاعف: خدمتان بنسبة 99.9 بالمئة تعطيانك معًا أقل من 99.9 بالمئة.
- **بعض العمل يجب أن يحدث مرة واحدة بالضبط في أثره.** حجز المخزون مرتين أو خصم بطاقة مرتين خطأ عمل حقيقي، ومع ذلك تسلّم أنظمة المراسلة عادةً مرة واحدة على الأقل.
- **يعرف المرسل ما يريد.** بخلاف الحدث، يعبّر الأمر عن نية من وجهة نظر المرسل، ويتحمل المرسل مسؤولية ذلك الطلب.
- **يملك المستقبِل القرار.** قد ترفض خدمة المخزون الحجز مع ذلك (نفد المخزون، أو مستودع مجهول). الأمر طلب، لا ضمان.
- **كثيرًا ما تُحتاج النتائج.** تحتاج أوامر كثيرة إجابة في النهاية، ما يجلب قنوات الرد والارتباط.
- **تقدم الأوامر.** أمر «احجز المخزون للدفع» الذي يقبع في طابور ست ساعات قد يكون أسوأ من عديم الفائدة حين يعمل.

## الحل

احزم الطلب رسالةً يسمّي جسمها (أو ترويسة) العملية ويحمل جسمها الوسائط. أرسلها عبر [قناة من نقطة إلى نقطة](../قناة-من-نقطة-إلى-نقطة/)، حتى يعالج مستهلك واحد بالضبط كل أمر. ويقرأ التطبيق المستقبِل الرسالة، ويوزّع على المعالج الصحيح باسم العملية، ويؤدي العمل.

في *Enterprise Integration Patterns*، يصف Gregor Hohpe وBobby Woolf رسالة الأمر بأنها النظير المراسلي لاستدعاء إجراء، ويشيران إلى أن أنظمة المراسلة ليس لها نوع رسالة «أمر» خاص: رسالة الأمر رسالة عادية صادف أن محتواها أمر. والتمييز يعيش في تصميمك وتسميتك، لا في الوسيط. ورسالة طلب SOAP مثال كلاسيكي.

المشاركون:

- **المرسل**: التطبيق الذي يريد أداء الإجراء. يبني الأمر ويضعه على القناة.
- **رسالة الأمر**: تحمل نوعًا (اسم العملية، مثاليًا بإصدار)، ومعرّف رسالة فريدًا، والوسائط، وبيانات وصفية اختيارية مثل وقت انتهاء الصلاحية و[عنوان الرد](../عنوان-الرد/).
- **قناة الأوامر**: عادةً طابور نقطة إلى نقطة يملكه المستقبِل. وتستطيع عدة نسخ من المستقبِل مشاركته [المستهلكون المتنافسون](../المستهلكون-المتنافسون/).
- **المستقبِل**: التطبيق الذي يملك العملية. وكثيرًا ما يجسر [مُنشِّط الخدمة](../مُنشِّط-الخدمة/) الرسالة إلى طريقة خدمة عادية.

تتشارك ثلاثة أنواع رسائل فهرس EIP، ويساعد التمييز بينها بما يتوقعه المرسل:

- رسالة الأمر تقول «افعل هذا» وتُوجَّه إلى مالك واحد.
- [رسالة المستند](../رسالة-المستند/) تقول «هذه بعض البيانات» وتترك استخدامها للمستقبِل.
- [رسالة الحدث](../رسالة-الحدث/) تقول «حدث هذا» ولا تكترث بمن يتفاعل، إن تفاعل أحد.

الفكرة نفسها على مستوى الكائنات نمط [الأمر](../الأمر/) لعصابة الأربعة، الذي يحوّل طلبًا إلى كائن. ورسالة الأمر ذلك الكائن مسلسلًا ومرسلًا عبر حد عملية.

## البنية

```mermaid
sequenceDiagram
    participant O as Order service (sender)
    participant Q as inventory.commands queue
    participant I as Inventory service (receiver)
    O->>Q: ReserveStock {orderId, lines} + messageId, type, expiresAt
    Note over O: Checkout continues; no waiting on inventory
    Q-->>I: deliver (at least once)
    I->>I: check expiry, deduplicate by messageId
    I->>I: dispatch on type to ReserveStock handler
    I-->>Q: acknowledge
```

تضع خدمة الطلبات أمر `ReserveStock` على طابور أوامر خدمة المخزون وتمضي. ويحفظ الوسيط الرسالة حتى تأخذها نسخة مخزون. ويفحص المستقبِل أن الأمر لم تنتهِ صلاحيته، ويتخطاه إن عالج مسبقًا معرّف الرسالة نفسه، ويوزّع على نوع الرسالة، ويشغّل المعالج، وعندها فقط يقرّ بالرسالة. وإن انهار المستقبِل في المنتصف، يعيد الوسيط التسليم.

## مثال

يتشارك المرسل والمستقبِل مجموعة صغيرة من تعريفات الأوامر محددة الأنواع. ويُعلَن عميل الوسيط واجهةً، لأن النمط نفسه سواء كانت القناة RabbitMQ، أو Azure Service Bus، أو Amazon SQS، أو طابور JMS.

```typescript
export interface MessageHeaders {
  messageId: string;
  messageType: string; // operation name, versioned
  sentAt: string;      // ISO 8601
  replyTo?: string;
  correlationId?: string;
  expiresAt?: string;
}

export interface Message<TBody = unknown> {
  headers: MessageHeaders;
  body: TBody;
}

export interface MessageProducer {
  send(channel: string, message: Message): Promise<void>;
}

export interface MessageConsumer {
  subscribe(channel: string, handler: (message: Message) => Promise<void>): void;
}

// Commands are named in the imperative and addressed to one owner.
export interface ReserveStock {
  orderId: string;
  warehouseId: string;
  lines: { sku: string; quantity: number }[];
}

export interface ReleaseStock {
  orderId: string;
  reason: "order-canceled" | "payment-failed";
}

export type InventoryCommand =
  | { type: "inventory.ReserveStock.v1"; body: ReserveStock }
  | { type: "inventory.ReleaseStock.v1"; body: ReleaseStock };

type CommandType = InventoryCommand["type"];
type BodyOf<T extends CommandType> = Extract<InventoryCommand, { type: T }>["body"];

const COMMAND_TYPES: ReadonlySet<string> = new Set<CommandType>([
  "inventory.ReserveStock.v1",
  "inventory.ReleaseStock.v1",
]);

function isCommandType(type: string): type is CommandType {
  return COMMAND_TYPES.has(type);
}

export const INVENTORY_COMMANDS = "inventory.commands";
```

يلف جانب المرسل القناة في عميل صغير محدد الأنواع حتى لا يستطيع المستدعون إرسال أمر مكتوب خطأً.

```typescript
export class InventoryCommandSender {
  constructor(private readonly producer: MessageProducer) {}

  async send(
    command: InventoryCommand,
    options: { replyTo?: string; ttlMs?: number } = {},
  ): Promise<string> {
    const now = new Date();
    const messageId = crypto.randomUUID();
    await this.producer.send(INVENTORY_COMMANDS, {
      headers: {
        messageId,
        messageType: command.type,
        sentAt: now.toISOString(),
        ...(options.replyTo ? { replyTo: options.replyTo } : {}),
        ...(options.ttlMs
          ? { expiresAt: new Date(now.getTime() + options.ttlMs).toISOString() }
          : {}),
      },
      body: command.body,
    });
    return messageId;
  }
}
```

يوزّع المستقبِل على نوع الرسالة. يسقط الأوامر المنتهية الصلاحية، ويوجّه الأنواع المجهولة إلى قناة رسائل غير صالحة بدلًا من الانهيار، ويتجاهل التكرارات.

```typescript
type HandlerMap = {
  [T in CommandType]: (body: BodyOf<T>, headers: MessageHeaders) => Promise<void>;
};

export interface ProcessedMessageStore {
  has(messageId: string): Promise<boolean>;
  add(messageId: string): Promise<void>;
}

export class InventoryCommandProcessor {
  constructor(
    private readonly handlers: HandlerMap,
    private readonly processed: ProcessedMessageStore,
    private readonly producer: MessageProducer,
    private readonly now: () => number = Date.now,
  ) {}

  async onMessage(message: Message): Promise<void> {
    const { headers } = message;

    if (headers.expiresAt && Date.parse(headers.expiresAt) < this.now()) {
      return; // stale command: acknowledge and drop
    }
    if (!isCommandType(headers.messageType)) {
      await this.producer.send("inventory.invalid", message);
      return;
    }
    if (await this.processed.has(headers.messageId)) {
      return; // redelivery of a command we already handled
    }

    // Validate message.body against the command's schema before this cast in production.
    const handler = this.handlers[headers.messageType] as (
      body: unknown,
      headers: MessageHeaders,
    ) => Promise<void>;
    await handler(message.body, headers);
    await this.processed.add(headers.messageId);
  }
}
```

توصيلها معًا في كل خدمة:

```typescript
interface StockLedger {
  reserve(orderId: string, warehouseId: string, lines: ReserveStock["lines"]): Promise<void>;
  release(orderId: string): Promise<void>;
}

declare const broker: MessageProducer & MessageConsumer;
declare const processedStore: ProcessedMessageStore;
declare const stock: StockLedger;

// Inventory service: one owner for these commands.
const processor = new InventoryCommandProcessor(
  {
    "inventory.ReserveStock.v1": (cmd) => stock.reserve(cmd.orderId, cmd.warehouseId, cmd.lines),
    "inventory.ReleaseStock.v1": (cmd) => stock.release(cmd.orderId),
  },
  processedStore,
  broker,
);
broker.subscribe(INVENTORY_COMMANDS, (message) => processor.onMessage(message));

// Order service: ask for a reservation and keep going.
const inventory = new InventoryCommandSender(broker);
await inventory.send(
  {
    type: "inventory.ReserveStock.v1",
    body: { orderId: "ord-1042", warehouseId: "wh-east", lines: [{ sku: "KB-201", quantity: 2 }] },
  },
  { replyTo: "orders.inventory-replies", ttlMs: 15 * 60_000 },
);
```

تفصيلان مهمان. تسلسل `has` ثم `add` ليس ذريًا: في الإنتاج، سجّل معرّف الرسالة في معاملة قاعدة البيانات نفسها لتغيير المخزون، وهذا نمط [المستقبِل متساوي القوى](../المستقبِل-متساوي-القوى/). وقناة الرد اختيارية: إن احتاجت خدمة الطلبات معرفة هل نجح الحجز، توفر عنوان إرجاع وتجيب خدمة المخزون برد، كما يصف [الطلب والرد](../الطلب-والرد/).

## متى تستخدمه

- حين تحتاج خدمة أن تؤدي خدمة أخرى إجراءً تملكه، ويمكن أن يكتمل الإجراء بعد أن يمضي المرسل.
- حين قد يكون المستقبِل غير متاح أو بطيئًا أحيانًا، وتريد أن يتراكم العمل في طابور بدلًا من الإخفاق.
- حين تريد تسوية الحمل: يصبح اندفاع حركة مرور الدفع طابورًا تفرغه خدمة المخزون بوتيرتها.
- حين يكون العمل مكلفًا أو طويل الأمد (توليد التقارير، وترميز الفيديو، والبريد بالجملة) وينبغي ألا يُبقي اتصال HTTP مفتوحًا.
- حين تنسّق عملية متعددة الخطوات، مثل منسّق [الملحمة](../الملحمة/) يخبر المشاركين بما يفعلونه بعد ذلك.

## متى لا تستخدمه

- حين يحتاج المستدعي الإجابة الآن لمتابعة تفاعل مستخدم، والعملية سريعة. فالاستدعاء المباشر المتزامن بمهلة أبسط وأسهل تصحيحًا.
- حين تريد إخبار العالم أن شيئًا حدث وترك الآخرين يقررون ما يفعلون. فتلك [رسالة الحدث](../رسالة-الحدث/)؛ وتنكيرها أمرًا يقرن المرسل بكل متفاعل.
- حين تحتاج فقط تسليم بيانات، ويقرر المستقبِل كيف يستخدمها. فأرسل [رسالة المستند](../رسالة-المستند/).
- حين لا يمكن جعل العملية متساوية القوى ولا تستطيع إزالة التكرار، ومع ذلك يسلّم الوسيط مرة واحدة على الأقل. فأصلح ذلك أولًا، وإلا ستخصم من أحدهم مرتين.
- حين ينبغي أن يتصرف مستقبِلون كثيرون على الطلب نفسه. فللأوامر مالك واحد؛ وتوزيع أمر على عدة معالجات يشير عادةً إلى أنه حدث فعلًا.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يزيل الاقتران الزمني: لا يلزم أن يكون المستقبِل عاملًا حين يُرسل الأمر | لم يعد المرسل يعرف فورًا هل نجح الإجراء |
| يخزّن الوسيط ويعيد التسليم، فلا تفقد الإخفاقات العابرة العمل | يجبر التسليم مرة واحدة على الأقل على معالجات متساوية القوى أو إزالة التكرار |
| تمتص الطوابير الاندفاعات وتتيح للمستقبِلين التوسع مستهلكين متنافسين | يضيف وسيطًا للتشغيل، والمراقبة، والتأمين |
| تجعل العمليات الصريحة محددة الأنواع العقد بين الخدمات واضحًا | يتشارك المرسل والمستقبِل مفردات أوامر، شكلًا من الاقتران |
| ملاءمة طبيعية للتنسيق والعمل طويل الأمد | أصعب تصحيحًا من تتبع مكدس من استدعاء مباشر |

التوتر المحوري بين الموثوقية والفورية. تقايض رسالة الأمر إجابة فورية بضمان أن الطلب سيُعالج في النهاية، حتى عبر التعطلات. وهذه مقايضة جيدة حين يستطيع العمل تحمّل «الحجز معلّق» لبضع ثوانٍ، وسيئة حين يحدّق مستخدم في مؤشر دوّار منتظرًا نعم أو لا. قرّر لكل عملية، لا لكل نظام: تستخدم فرق كثيرة الاستدعاءات المتزامنة للاستعلامات ورسائل الأوامر لتغييرات الحالة المهمة.

## ملاحظات التنفيذ

- **سمِّ الأوامر بصيغة الأمر.** `ReserveStock`، و`IssueRefund`، و`SendInvoice`. والأسماء بصيغة الماضي (`StockReserved`) تنتمي إلى الأحداث، وخلطها يربك الجميع.
- **أعطِ النوع إصدارًا.** ضع إصدارًا في نوع الرسالة أو ترويسة [مؤشر التنسيق](../مؤشر-التنسيق/)، حتى يستطيع المستقبِلون دعم الشكلين القديم والجديد أثناء الطرح.
- **اضبط انتهاء صلاحية.** تفقد الأوامر المرتبطة بإجراء مستخدم قيمتها سريعًا. وتتيح ترويسة [انتهاء صلاحية الرسالة](../انتهاء-صلاحية-الرسالة/) للوسيط أو المستقبِل تجاهلها.
- **عامل الرفض نتيجة طبيعية.** «نفد المخزون» نتيجة عمل، لا استثناء. أرسلها ردًا أو حدثًا؛ ولا تدعها ترتد بالرسالة إلى طابور الرسائل الميتة إلى الأبد.
- **وجّه الرسائل السامة.** ينبغي أن يهبط الأمر الذي يخفق مرارًا في [قناة الرسائل الميتة](../قناة-الرسائل-الميتة/) بعد عدد محدود من المحاولات، بترويسات كافية لتشخيصه.
- **انشر بموثوقية.** إن غيّر المرسل قاعدة بياناته وأرسل أمرًا، استخدم [صندوق الصادر المعاملاتي](../صندوق-الصادر-المعاملاتي/) حتى لا يتباعد الاثنان.
- **اختبر المعالج بلا وسيط.** لأن المعالِج يأخذ `Message` عادية، تستطيع اختبارات الوحدة تغذيته بالرسائل مباشرة، بما فيها المكررة والمنتهية الصلاحية.

## استخدامات معروفة

- يميّز NServiceBus الأوامر من الأحداث في واجهته البرمجية: تُرسل الأوامر إلى نقطة نهاية منطقية واحدة، وتُنشر الأحداث إلى المشتركين، وافتراضيًا يرفض إطار العمل محاولة نشر أمر أو إرسال حدث.
- يقدّم MassTransit عمليتي `Send` (إلى طابور محدد) و`Publish` (إلى المشتركين) منفصلتين للسبب نفسه.
- ليس لـJakarta Messaging (سابقًا JMS) نوع أمر خاص؛ فرسائل الأوامر رسائل عادية على طابور، كثيرًا مع `JMSType` أو خاصية مخصصة تسمّي العملية.
- رسائل طلب SOAP عبر JMS وSOAP عبر HTTP رسائل أوامر: يسمّي الجسم عملية ومعاملاتها.
- ترسل أطر الملاحم مثل Eventuate Tram رسائل أوامر من المنسّقين إلى الخدمات المشاركة وتتلقى الردود على قناة رد.

## أنماط ذات صلة

- [الرسالة](../الرسالة/): النمط العام؛ ورسالة الأمر إحدى نياته.
- [رسالة المستند](../رسالة-المستند/): تحمل بيانات ليستخدمها المستقبِل كما يرى، بلا إجراء مطلوب.
- [رسالة الحدث](../رسالة-الحدث/): تعلن حقيقة لأي مشترك مهتم؛ ولا يطلب المرسل شيئًا.
- [الأمر](../الأمر/): نمط الكائنات داخل العملية الذي تسلسله رسالة الأمر عبر شبكة.
- [الطلب والرد](../الطلب-والرد/): يقرن أمرًا برد حين يحتاج المرسل نتيجة.
- [قناة من نقطة إلى نقطة](../قناة-من-نقطة-إلى-نقطة/): القناة المعتادة للأوامر، حتى يؤدي مستقبِل واحد الإجراء.
- [المستقبِل متساوي القوى](../المستقبِل-متساوي-القوى/): يجعل الأوامر المعاد تسليمها آمنة.
- [مُنشِّط الخدمة](../مُنشِّط-الخدمة/): يصل أمرًا واردًا بطريقة خدمة عادية.

## المراجع وقراءات إضافية

- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*، Addison-Wesley، 2003. مصدر النمط. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-and-9780321200686>
- Gregor Hohpe وBobby Woolf، «Command Message»، enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/CommandMessage.html>
- Gregor Hohpe، «Message Construction» (مقدمة إلى رسائل الأوامر، والمستندات، والأحداث)، enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageConstructionIntro.html>
- Chris Richardson، *Microservices Patterns*، Manning، 2018، الفصلان 3 و4 عن المراسلة والملاحم. <https://www.manning.com/books/microservices-patterns>
- Chris Richardson، «Pattern: Messaging»، microservices.io. <https://microservices.io/patterns/communication-style/messaging.html>
- Martin Fowler، «What do you mean by 'Event-Driven'?»، martinfowler.com، 2017. مفيد لفصل الأوامر عن إشعارات الأحداث. <https://martinfowler.com/articles/201701-event-driven.html>
- Microsoft، «Asynchronous messaging options»، Azure Architecture Center. يناقش الأوامر مقابل الأحداث في خدمات مراسلة Azure. <https://learn.microsoft.com/en-us/azure/architecture/guide/technology-choices/messaging>
- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. نمط الأمر على مستوى الكائنات.
- ويكيبيديا، «Message-oriented middleware». <https://en.wikipedia.org/wiki/Message-oriented_middleware>
