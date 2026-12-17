---
title: القافلة المتسلسلة
slug: القافلة-المتسلسلة
category: cloud
kind: pattern
summary: عالج الرسائل المرتبطة بالترتيب الصارم، واحدة تلو الأخرى لكل مجموعة، بينما تُعالج المجموعات المختلفة بالتوازي.
aliases:
  - القافلة التسلسلية
  - جلسات الرسائل
  - مجموعات الرسائل المرتبة
  - Sequential Convoy
  - Message Sessions
  - Ordered Message Groups
tags:
  - messaging
  - ordering
  - concurrency
  - scalability
related:
  - المستهلكون-المتنافسون
  - مُعيد-الترتيب
  - تسلسل-الرسائل
  - طابور-التحديث-الأحادي
  - المستقبِل-متساوي-القوى
  - طابور-الأولوية
  - التقسيم-الأفقي
  - قناة-الرسائل-الميتة
---
# القافلة المتسلسلة

## ملخص

تجمّع القافلة التسلسلية الرسائل المرتبطة بمفتاح، مثل معرّف طلب، وتضمن معالجة الرسائل في كل مجموعة واحدة تلو الأخرى، بالترتيب الذي أُرسلت به. والمجموعات المختلفة مستقلة، فيستطيع مستهلكون كثيرون العمل بالتوازي دون معالجة رسالتين للمجموعة نفسها في آن أبدًا. فتحصل على الترتيب حيث يهم وعلى التوسع في كل مكان آخر.

## أسماء أخرى

جلسات الرسائل (Message sessions، في Azure Service Bus)، ومجموعات الرسائل (message groups، في Amazon SQS FIFO وApache ActiveMQ)، ومفاتيح الترتيب (ordering keys، في Google Cloud Pub/Sub). ويأتي اسم «القافلة التسلسلية» (sequential convoy) من Microsoft BizTalk Server، حيث القافلة مجموعة من الرسائل المرتبطة يجب توجيهها إلى نسخة التنسيق نفسها.

## الغرض

حفظ ترتيب [الداخل أولًا يخرج أولًا (FIFO)](https://en.wikipedia.org/wiki/FIFO_(computing_and_electronics)) داخل كل مجموعة منطقية من الرسائل مع إبقاء النظام قابلًا للتوسع أفقيًا عبر المجموعات.

## المشكلة

يتلقى نظام إدارة طلبات تيارًا من الأحداث من واجهة المتجر: يُنشأ طلب، ويُضاف بند، وتُغيَّر كمية بند، ويُطبَّق خصم، ويُقدَّم الطلب. وكل حدث يعدّل حالة الطلب، وكلٌّ منها لا معنى له إلا بعد ما قبله. فتطبيق «غيّر كمية البند 3» قبل «أضف البند 3» يخفق؛ وتطبيق «قدّم» قبل «طبّق الخصم» يحصّل من العميل المبلغ الخطأ.

تصل أحداث آلاف الطلبات متشابكة على طابور واحد. ومع مستهلك واحد، يكون الترتيب صحيحًا بداهةً، لكن المستهلك الواحد يعالج نحو 200 حدث في الثانية والجمعة السوداء تجلب 3,000. ومع [المستهلكون المتنافسون](../المستهلكون-المتنافسون/)، تتوسع الإنتاجية، لكن قد يسحب عاملان حدثين متتاليين للطلب نفسه ويعالجانهما في آن، أو قد ينتهي الثاني أولًا. وجرّب الفريق إضافة رقم إصدار لكل حدث وجعل المستهلكين يرفضون الأحداث الواصلة مبكرًا، وهو ما لم يفعل إلا تحويل علل الترتيب إلى عاصفة من إعادات المحاولة.

الترتيب العام عبر كل طلب غير ضروري. فالطلب 1001 لا يهتم بالطلب 1002. ما يحتاجه النظام هو الترتيب لكل طلب، مع أكبر قدر من التوازي عبر الطلبات تسمح به الأجهزة.

## السياق والقوى المؤثرة

- **الترتيب يهم عادةً داخل مجموعة فقط.** للحساب، أو الجهاز، أو الطلب، أو المستند تاريخه الخاص؛ أما الكيانات غير المرتبطة فلا.
- **تتطلب الإنتاجية التوازي.** لا يستطيع مستهلك واحد مواكبة حمل الذروة.
- **يكسر المستهلكون المتوازيون الترتيب.** بلا تنسيق، يعيد المستهلكون المتنافسون ترتيب رسائل الكيان نفسه.
- **إنتاجية كل مجموعة محدودة.** المعالجة التسلسلية تعني أن المجموعة لا تستطيع الإسراع إلا برسالة واحدة في كل مرة.
- **قد تحجب رسالة سيئة واحدة مجموعتها.** إن ظلت رسالة تخفق، ينتظر كل ما خلفها في تلك المجموعة؛ وهذا [حجب رأس الصف](https://en.wikipedia.org/wiki/Head-of-line_blocking).
- **أحجام المجموعات غير متساوية.** قد تهيمن بضع مجموعات مشغولة جدًا على مستهلك بينما تقبع أخرى خاملة.

## الحل

أعطِ كل رسالة مفتاح فئة يحدد مجموعتها، وتأكد من أنه في أي لحظة لا يملك حق معالجة كل مجموعة إلا مستهلك واحد على الأكثر. وداخل المجموعة، يعالج المستهلك الرسائل بترتيب الوصول الصارم ولا يأخذ الرسالة التالية حتى تنتهي الحالية. وعبر المجموعات، يعمل المستهلكون بالتوازي.

هناك طريقتان شائعتان لفرض هذا:

- **مجموعات يديرها الوسيط (الجلسات).** يتتبع الوسيط المجموعات بنفسه. يطلب مستهلك «المجموعة المتاحة التالية»، ويتلقى قفلًا حصريًا محدود الوقت عليها، ويقرأ رسائل تلك المجموعة بالترتيب. وحين تخمل المجموعة أو يحررها المستهلك، يستطيع مستهلك آخر أخذها. وتعمل جلسات Azure Service Bus، ومجموعات رسائل Amazon SQS FIFO، ومفاتيح ترتيب Google Cloud Pub/Sub بهذه الطريقة.
- **الإسناد القائم على الأقسام.** يجزّئ المنتج المفتاح إلى أحد عدد ثابت من الأقسام، وكل قسم سجل مرتب، ويُسند كل قسم إلى مستهلك واحد بالضبط في آن. ويعمل Apache Kafka وAzure Event Hubs بهذه الطريقة. ويصمد الترتيب لكل قسم، ومن ثم لكل مفتاح، لكن المفاتيح غير المرتبطة التي تُجزَّأ إلى القسم نفسه تنتظر بعضها أيضًا.

المشاركون:

- **المنتج**: يعيّن مفتاح الفئة على كل رسالة، مثلًا معرّف الطلب.
- **الوسيط أو السجل المقسم**: يحفظ الترتيب داخل كل مجموعة ويمنح وصولًا حصريًا لمستهلك واحد في آن.
- **المستهلك**: يكتسب مجموعة، ويعالج رسائلها واحدة تلو الأخرى، ويسوّي كلًّا منها (إتمام أو إخفاق)، ويجدد القفل أو يحرره.
- **معالجة الرسائل السامة**: تقرر ما يحدث لرسالة تظل تخفق، لأنها تحجب بقية مجموعتها.

## البنية

```mermaid
flowchart LR
    P[Storefront] -->|key = orderId| Q[[Queue with groups]]
    Q -->|group 1001: lock| C1[Consumer 1]
    Q -->|group 1002: lock| C2[Consumer 2]
    Q -->|group 1003: lock| C2
    Q -->|group 1004: lock| C3[Consumer 3]
    C1 -->|in order| S[(Order state)]
    C2 -->|in order| S
    C3 -->|in order| S
```

تتشابك رسائل طلبات كثيرة في طابور واحد. ويسلّم الوسيط كل مجموعة لمستهلك واحد في آن. ويحمل المستهلك 2 مجموعتين ويعالج كلًّا منهما تسلسليًا، ربما متناوبًا بينهما، بينما يعمل المستهلكان 1 و3 بالتوازي على مجموعات أخرى. وإن انهار المستهلك 1، ينتهي قفله على المجموعة 1001 ويستأنف مستهلك آخر تلك المجموعة عند أول رسالة غير مسوّاة.

## مثال

يعالج هذا العامل بـTypeScript أحداث الطلبات عبر واجهة وسيط على طراز الجلسات، شبيهة بما يكشفه Service Bus ووسطاء آخرون. ويعالج كل عامل عدة جلسات بالتزامن، لكن لا يعالج أبدًا أكثر من رسالة واحدة لكل جلسة في آن.

```typescript
type OrderEvent =
  | { type: "OrderCreated"; orderId: string; customerId: string }
  | { type: "LineAdded"; orderId: string; lineId: string; sku: string; quantity: number; unitPriceCents: number }
  | { type: "QuantityChanged"; orderId: string; lineId: string; quantity: number }
  | { type: "DiscountApplied"; orderId: string; percent: number }
  | { type: "OrderSubmitted"; orderId: string };

interface SessionMessage<T> { messageId: string; sequenceNumber: bigint; deliveryCount: number; body: T }

interface SessionReceiver<T> {
  readonly sessionId: string;
  receive(maxWaitMs: number): Promise<SessionMessage<T> | undefined>; // next message in this session, in order
  complete(message: SessionMessage<T>): Promise<void>;
  abandon(message: SessionMessage<T>): Promise<void>;       // stays at the head of the session
  deadLetter(message: SessionMessage<T>, reason: string): Promise<void>;
  close(): Promise<void>;                                   // releases the session lock
}

interface SessionBroker<T> {
  acceptNextSession(maxWaitMs: number): Promise<SessionReceiver<T> | undefined>;
  send(sessionId: string, body: T): Promise<void>;
}

export class ConvoyWorker {
  constructor(
    private readonly broker: SessionBroker<OrderEvent>,
    private readonly handle: (event: OrderEvent) => Promise<void>,
    private readonly maxConcurrentSessions = 8,
    private readonly maxDeliveries = 5,
  ) {}

  async run(signal: AbortSignal): Promise<void> {
    const loops = Array.from({ length: this.maxConcurrentSessions }, () => this.sessionLoop(signal));
    await Promise.all(loops);
  }

  private async sessionLoop(signal: AbortSignal): Promise<void> {
    while (!signal.aborted) {
      const session = await this.broker.acceptNextSession(5_000);
      if (!session) continue; // no idle sessions with messages right now
      try {
        await this.drain(session, signal);
      } finally {
        await session.close();
      }
    }
  }

  private async drain(session: SessionReceiver<OrderEvent>, signal: AbortSignal): Promise<void> {
    while (!signal.aborted) {
      const message = await session.receive(1_000);
      if (!message) return; // session idle: release it so others can be served

      try {
        await this.handle(message.body); // strictly one at a time within this session
        await session.complete(message);
      } catch (error) {
        if (message.deliveryCount >= this.maxDeliveries) {
          // Park the poison message so the rest of this order can move on.
          await session.deadLetter(message, String(error));
          continue;
        }
        await session.abandon(message);
        return; // back off: release the session and let the lock time pass
      }
    }
  }
}
```

لا يحتاج المنتجون إلا تعيين المفتاح. ويستطيع المعالج افتراض أن أحداث الطلب الواحد تصل بالترتيب، ما يُبقيه بسيطًا:

```typescript
interface OrderState { customerId: string; lines: Map<string, { quantity: number; unitPriceCents: number }>; discountPercent: number; submitted: boolean }

declare const orders: { load(id: string): Promise<OrderState | undefined>; save(id: string, s: OrderState): Promise<void> };
declare const broker: SessionBroker<OrderEvent>;
declare function chargeCustomer(customerId: string, cents: number, idempotencyKey: string): Promise<void>;

export async function publish(event: OrderEvent): Promise<void> {
  await broker.send(event.orderId, event); // the order ID is the convoy key
}

async function applyOrderEvent(event: OrderEvent): Promise<void> {
  if (event.type === "OrderCreated") {
    await orders.save(event.orderId, { customerId: event.customerId, lines: new Map(), discountPercent: 0, submitted: false });
    return;
  }
  const order = await orders.load(event.orderId);
  if (!order) throw new Error(`Order ${event.orderId} not found`); // cannot happen if order is preserved

  switch (event.type) {
    case "LineAdded":
      order.lines.set(event.lineId, { quantity: event.quantity, unitPriceCents: event.unitPriceCents });
      break;
    case "QuantityChanged": {
      const line = order.lines.get(event.lineId);
      if (!line) throw new Error(`Line ${event.lineId} missing on order ${event.orderId}`);
      line.quantity = event.quantity;
      break;
    }
    case "DiscountApplied":
      order.discountPercent = event.percent;
      break;
    case "OrderSubmitted": {
      if (order.submitted) return; // redelivery after a crash: already done
      const subtotal = [...order.lines.values()].reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
      const total = Math.round(subtotal * (1 - order.discountPercent / 100));
      await chargeCustomer(order.customerId, total, `submit:${event.orderId}`);
      order.submitted = true;
      break;
    }
  }
  await orders.save(event.orderId, order);
}

const worker = new ConvoyWorker(broker, applyOrderEvent, 16);
const controller = new AbortController();
void worker.run(controller.signal);
```

لاحظ ما لا يحويه المعالج: لا فحوص إصدار، ولا إعادات محاولة لـ«حدث وصل مبكرًا جدًا»، ولا أقفال حول سجل الطلب. فالقافلة تعطيه وصولًا حصريًا مرتبًا لكل طلب. ولا يزال يجب أن يكون متساوي القوى، لأن انهيارًا بين معالجة رسالة وإتمامها يسبب إعادة تسليم، ولهذا يحمل التحصيل مفتاح تساوي قوى وتفحص خطوة التقديم العلم `submitted`.

## متى تستخدمه

- حين تصف الرسائل تغييرات على كيان، وتطبيقها خارج الترتيب يُفسد حالة ذلك الكيان.
- حين يهم الترتيب داخل كل كيان أو مجموعة، لا عبر المجموعات.
- حين تحتاج إنتاجية أكثر مما يستطيع مستهلك واحد توفيره، وتوجد مجموعات نشطة كثيرة في أي وقت.
- حين يدعم وسيطك الجلسات، أو مجموعات الرسائل، أو مفاتيح الترتيب، أو الأقسام المفتاحية.
- حين تريد تجنب الأقفال الموزعة على كل كيان بجعل طبقة المراسلة تمنح الوصول الحصري بدلًا من ذلك.

## متى لا تستخدمه

- حين تكون الرسائل مستقلة ويمكن معالجتها بأي ترتيب. فـ[المستهلكون المتنافسون](../المستهلكون-المتنافسون/) العاديون يعطون إنتاجية أكبر بآلية أقل.
- حين تحتاج ترتيبًا كليًا عبر كل الرسائل. فذلك يتطلب مستهلكًا تسلسليًا واحدًا، مثل [طابور التحديث الأحادي](../طابور-التحديث-الأحادي/)، وقبول حد إنتاجيته.
- حين تصل الرسائل خارج الترتيب من المنتجين أنفسهم. فالوسيط لا يستطيع حفظ إلا الترتيب الذي تلقاه؛ استخدم [مُعيد الترتيب](../مُعيد-الترتيب/) لاستعادة الترتيب أولًا.
- حين تحمل بضعة مفاتيح معظم الحركة. فالمجموعة الساخنة الواحدة محدودة بإنتاجية واحدة تلو الأخرى، ولن يساعد أي عدد من المستهلكين.
- حين يجب أن تتخطى الرسائل العاجلة الروتينية. فتلك مهمة [طابور الأولوية](../طابور-الأولوية/)، الذي يعيد الترتيب بالتصميم.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| ترتيب صحيح لكل مجموعة بلا أقفال على مستوى التطبيق | إنتاجية كل مجموعة محدودة برسالة واحدة في كل مرة |
| يتوسع عبر المجموعات بإضافة مستهلكين | الرسالة المخفقة تحجب كل رسالة لاحقة في مجموعتها |
| تصبح المعالجات أبسط: بلا منطق الوصول المبكر أو تعارض الإصدارات | تخلق المفاتيح الساخنة متأخرين يهيمنون على التأخير |
| تعالج أقفال الوسيط ومهل الأقفال انهيارات المستهلكين | يتطلب ميزات وسيط لا يملكها كل طابور |
| وحدة توازٍ واضحة لتخطيط السعة | اختيار المفتاح قرار تصميمي يصعب تغييره لاحقًا |

التوتر المحوري بين الترتيب والإنتاجية. كلما دقّ المفتاح، زاد التوازي الذي تحصل عليه، لكن ضعف ضمان الترتيب: المفتاح بمعرّف الطلب يرتب الأحداث داخل الطلب لكن لا يرتبها بين طلبين من العميل نفسه. وكلما خشن المفتاح، قوي الترتيب، وزادت الحركة المصطفة خلف قفل واحد. اختر أصغر مجموعة يعتمد منطق عملك على ترتيبها الداخلي، وقِس أكثر المفاتيح انشغالًا، وأبقِ وقت معالجة كل رسالة قصيرًا، لأن ذلك الوقت في القافلة يحدد مباشرة حد السرعة لكل مجموعة.

## ملاحظات التنفيذ

- **اختر المفتاح من الثابت.** اسأل أي الرسائل ستُفسد الحالة إن أعيد ترتيبها. تلك المجموعة تعرّف المجموعة؛ وكل ما هو أكبر يهدر التوازي.
- **عالج الرسائل السامة صراحة.** قرر إن كانت الرسالة المخفقة مرارًا تُرسل إلى قناة الرسائل الميتة فتمضي مجموعتها، كما في المثال، أو تُركن المجموعة كلها لأن الرسائل اللاحقة تعتمد عليها. وللدفاتر المالية، ركن المجموعة أأمن عادةً. انظر [قناة الرسائل الميتة](../قناة-الرسائل-الميتة/).
- **أبقِ المعالجات متساوية القوى.** تضمن الجلسات الترتيب والحصرية، لا التسليم مرة واحدة بالضبط. قد ينتهي قفل بينما لا يزال معالج بطيء يعمل، وسيرى المستهلك التالي الرسالة نفسها مجددًا. انظر [المستقبِل متساوي القوى](../المستقبِل-متساوي-القوى/).
- **جدد الأقفال أو حدد مدتها لأبطأ رسالة.** إن كانت المعالجة قد تتجاوز مدة قفل الجلسة، جدد القفل وإلا سيسلّم الوسيط المجموعة لغيرك في منتصف العمل.
- **حرر المجموعات الخاملة.** المستهلك الذي يحمل جلسة بلا رسائل يحرم المجموعات الأخرى من خانة ذلك المستهلك. ويعود المثال بمجرد انتهاء مهلة الاستلام.
- **احذر القوافل القائمة على الأقسام أثناء إعادة الموازنة.** حين تنتقل الأقسام بين المستهلكين، قد يُعالج العمل الجاري مرتين. لا تثبّت الإزاحات إلا بعد المعالجة.
- **اختبر الترتيب تحت الإخفاق.** احقن انهيارات بين المعالجة والإتمام، وتحقق من أن الحالة النهائية لكل كيان تطابق إعادة تشغيل تسلسلية لأحداثه.

## استخدامات معروفة

- جلسات رسائل Azure Service Bus، التي يستخدمها Azure Architecture Center التنفيذ المرجعي لهذا النمط.
- طوابير Amazon SQS FIFO، حيث تُسلّم الرسائل التي تتشارك معرّف مجموعة رسائل بالترتيب وتُعالج مجموعة واحدة في آن.
- مفاتيح ترتيب Google Cloud Pub/Sub، التي تسلّم الرسائل ذات المفتاح نفسه بالترتيب الذي نُشرت به.
- Apache Kafka، حيث تذهب السجلات ذات المفتاح نفسه إلى القسم نفسه ويستهلك كل قسم عضو واحد من مجموعة مستهلكين.
- القوافل التسلسلية في Microsoft BizTalk Server، التي تربط الرسائل المرتبطة بنسخة تنسيق واحدة وتعالجها بالترتيب.

## أنماط ذات صلة

- [المستهلكون المتنافسون](../المستهلكون-المتنافسون/): يوسّع الاستهلاك لكنه يتخلى عن الترتيب؛ وتستعيد القافلة التسلسلية الترتيب لكل مجموعة فوقه.
- [مُعيد الترتيب](../مُعيد-الترتيب/): يعيد ترتيب الرسائل التي وصلت خارج التسلسل؛ والقافلة تحفظ الترتيب الموجود أصلًا.
- [تسلسل الرسائل](../تسلسل-الرسائل/): يرقّم أجزاء رسالة منطقية كبيرة واحدة؛ والقافلة ترتب تيارًا من الرسائل المنفصلة عن كيان واحد.
- [طابور التحديث الأحادي](../طابور-التحديث-الأحادي/): يطبق خيط واحد كل التحديثات بالترتيب؛ والقافلة الفكرة نفسها مطبقة لكل مجموعة.
- [المستقبِل متساوي القوى](../المستقبِل-متساوي-القوى/): يجعل إعادة التسليم غير ضارة، وهو ما لا تزال المعالجة المرتبة تحتاجه.
- [طابور الأولوية](../طابور-الأولوية/): يعيد الترتيب بحسب الإلحاح، ما يتعارض مع ترتيب القافلة داخل مجموعة.
- [التقسيم الأفقي](../التقسيم-الأفقي/): يقسّم البيانات بالمفتاح بالطريقة نفسها التي تقسّم بها القافلة الرسائل، وكثيرًا ما يتشاركان المفتاح.
- [قناة الرسائل الميتة](../قناة-الرسائل-الميتة/): حيث تذهب الرسائل السامة حتى تستطيع مجموعتها المتابعة.

## المراجع وقراءات إضافية

- Microsoft، «Sequential Convoy pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/sequential-convoy>
- Microsoft، «Message sessions»، توثيق Azure Service Bus. <https://learn.microsoft.com/en-us/azure/service-bus-messaging/message-sessions>
- Microsoft، «Sequential Convoys»، توثيق BizTalk Server. <https://learn.microsoft.com/en-us/biztalk/core/sequential-convoys>
- Amazon Web Services، «Using the message group ID with Amazon SQS FIFO Queues»، Amazon SQS Developer Guide. <https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/using-messagegroupid-property.html>
- Google Cloud، «Order messages»، توثيق Pub/Sub. <https://cloud.google.com/pubsub/docs/ordering>
- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*، Addison-Wesley، 2003. انظر «Competing Consumers» و«Resequencer». <https://www.enterpriseintegrationpatterns.com/patterns/messaging/Resequencer.html>
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly Media، 2017. يناقش الفصل 11 الترتيب في السجلات المقسمة. <https://dataintensive.net/>
- توثيق Apache Kafka. <https://kafka.apache.org/documentation/>
