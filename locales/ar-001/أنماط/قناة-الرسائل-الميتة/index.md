---
title: قناة الرسائل الميتة
slug: قناة-الرسائل-الميتة
category: enterprise-integration
kind: pattern
summary: حين لا يستطيع نظام المراسلة تسليم رسالة، ينقلها إلى قناة مخصصة بدلًا من فقدانها أو إعادة محاولتها إلى الأبد.
aliases:
  - قناة الرسائل الميتة
  - طابور الرسائل الميتة
  - موضوع الرسائل الميتة
  - مبادل الرسائل الميتة
  - Dead Letter Channel
  - Dead letter queue
  - DLQ
  - Dead letter topic
  - Dead letter exchange
tags:
  - messaging
  - error-handling
  - fault-tolerance
  - integration
related:
  - قناة-الرسائل-غير-الصالحة
  - التسليم-المضمون
  - انتهاء-صلاحية-الرسالة
  - إعادة-المحاولة
  - المستقبِل-متساوي-القوى
  - المستهلكون-المتنافسون
  - مخزن-الرسائل
  - منظّف-القناة
---
# قناة الرسائل الميتة

## ملخص

قناة الرسائل الميتة حيث يضع نظام المراسلة الرسائل التي يئس من تسليمها: الرسائل المنتهية الصلاحية، والرسائل التي تجاوزت أقصى محاولات تسليمها، والرسائل التي تعذر توجيهها إلى أي مكان. فبدلًا من إسقاطها أو إعادة تسليمها إلى الأبد، تهبط الرسالة في قناة يستطيع المشغّلون والأدوات مراقبتها، وفحصها، وإعادة التشغيل منها. والاسم مستعار من مكتب [البريد الميت](https://en.wikipedia.org/wiki/Dead_mail) في الخدمة البريدية للرسائل غير القابلة للتسليم.

## أسماء أخرى

طابور الرسائل الميتة (DLQ)، وموضوع الرسائل الميتة، ومبادل الرسائل الميتة (RabbitMQ). وتسمّي بعض الفرق خطوة إعادة التشغيل «إعادة الدفع» (redrive)، تبعًا للمصطلح الذي يستخدمه Amazon SQS.

## الغرض

تحديد الجهد الذي ينفقه نظام المراسلة على رسالة لا يستطيع تسليمها، وحفظ تلك الرسالة، مع سبب إخفاقها، في مكان مرئي، حتى لا تستطيع رسالة سيئة واحدة الدوران إلى الأبد ولا يضيع شيء بصمت.

## المشكلة

تستهلك خدمة دفع أحداث `PaymentCaptured` من طابور وتكتبها في دفتر. يشير حدث إلى حساب تاجر حُذف قبل ساعة، فيخرق إدراج الدفتر مفتاحًا أجنبيًا. يرمي المستهلك استثناءً، ويعيد الوسيط التسليم، ويرمي المستهلك مجددًا. وسيواصل الوسيط فعل هذا ما دمت تسمح له.

تتبع ذلك ثلاثة أمور سيئة. يحرق المستهلك المعالج وحجم السجلات على رسالة لن تنجح أبدًا. وإن كان الطابور مرتبًا، تنتظر كل دفعة خلفها. ومع عدة مستهلكين متنافسين، ترتد الرسالة السامة بينهم، وتُسقط أحيانًا العمليات التي تُسقط حينها الرسائل السليمة التي كانت تحملها.

تبدو الرسائل غير القابلة للتسليم الأخرى مختلفة لكنها تسبب الألم نفسه. يجلس تحديث سعر في الطابور بعد انتهاء صلاحيته لأن المستهلكين كانوا متعطلين للصيانة؛ وتسليمه الآن سيطبّق سعرًا قديمًا. وتُنشر رسالة إلى مبادل أُزيل ربطه في نشر، فلا طابور لدى الوسيط ليضعها فيه. ويبلغ طابور حد طوله أثناء ارتفاع في حركة المرور.

في كل حالة يواجه نظام المراسلة رسالة لا يستطيع تسليمها بفائدة. ويحتاج قاعدة لمتى يتوقف عن المحاولة، ومكانًا يضع فيه الرسالة حين يتوقف.

## السياق والقوى المؤثرة

- **تساعد إعادات المحاولة في الأعطال العابرة وتضر في الدائمة.** يزول التوقف التام في المحاولة الثانية. والمفتاح الأجنبي المفقود لا يزول.
- **لا يستطيع الوسيط التمييز.** من وجهة نظر الوسيط، المستهلك الذي انهار والمستهلك الذي رفض رسالة يبدوان متماثلين: لا إقرار.
- **يعد [التسليم المضمون](../التسليم-المضمون/) بعدم فقدان الرسائل.** وإسقاط رسالة غير قابلة للتسليم يكسر ذلك الوعد.
- **الإنتاجية والترتيب مهمان.** الرسالة المعادة محاولتها على رأس طابور تحجب كل ما خلفها.
- **يجب أن يقرر أحد في النهاية.** تحتاج الرسالة الميتة إنسانًا أو سياسة مؤتمتة لإصلاحها وإعادة تشغيلها، أو لتجاهلها عن وعي.
- **قد يكون الحجم كبيرًا.** قد يرسل تعطل في تبعية لاحقة آلاف الرسائل إلى الرسائل الميتة في دقائق، فيجب أن تتحمل القناة، وتنبيهاتها، وأدوات إعادة تشغيلها الجملة.

## الحل

هيّئ نظام المراسلة بسياسة تسليم وقناة رسائل ميتة. تقول السياسة متى تكون الرسالة ميتة: عدد التسليم فوق حد، أو العمر فوق مدة صلاحيتها، أو لا مسار مطابق، أو رفض صريح بلا إعادة إدراج. وحين تنطلق السياسة، ينقل النظام الرسالة، مع بيانات وصفية تصف السبب، إلى قناة الرسائل الميتة، ويزيلها من القناة الأصلية.

المشاركون:

- **قناة المصدر**: الطابور أو الاشتراك الذي كانت عليه الرسالة.
- **نظام المراسلة**: الوسيط، أو مكتبة مستهلك تعمل نيابة عنه، يعدّ المحاولات، ويفحص انتهاء الصلاحية، وينفّذ النقل.
- **سياسة التسليم**: أقصى محاولات التسليم، ومدة الصلاحية، وأي الرفوض تُحسب نهائية.
- **قناة الرسائل الميتة**: وجهة الرسائل الميتة. عادةً واحدة لكل طابور مصدر، وأحيانًا واحدة مشتركة لكل نظام.
- **البيانات الوصفية للرسائل الميتة**: السبب، وقناة المصدر، وعدد التسليم، وأوقات الإخفاق الأول والأخير، وآخر خطأ أبلغ عنه المستهلك.
- **أدوات المشغّل**: تنبيهات على عمق الرسائل الميتة، وعارض لفحص الرسائل، وأداة إعادة دفع تنقلها عائدة إلى المصدر بعد إصلاح السبب.

يساعد الوضوح بشأن ما ينتمي أين. قناة الرسائل الميتة آلية نظام المراسلة للرسائل التي تعذر عليه تسليمها. و[قناة الرسائل غير الصالحة](../قناة-الرسائل-غير-الصالحة/) آلية التطبيق المستقبِل للرسائل التي تلقاها لكنه حكم بأنها مشوهة. ويوفر وسطاء كثيرون طابور رسائل ميتة واحدًا يخدم الاثنين، ولا بأس بذلك، ما دامت البيانات الوصفية تسجّل أي نوع إخفاق وضع كل رسالة هناك. ومعاملتهما سواءً في أدلة التشغيل تؤدي إلى إعادة تشغيل رسائل لا يمكن أن تنجح أبدًا.

## البنية

```mermaid
sequenceDiagram
    participant P as Producer
    participant Q as payments.captured
    participant C as Consumer
    participant D as payments.captured.dlq
    participant O as Operator tool
    P->>Q: PaymentCaptured
    loop up to maxDeliveries
        Q->>C: deliver (attempt n)
        C-->>Q: failure, no ack
    end
    Q->>D: move with reason and delivery count
    D->>O: depth alert
    O->>D: inspect, then fix the cause
    O->>Q: redrive selected messages
    Q->>C: deliver again
    C-->>Q: ack
```

ينشر المنتج كالمعتاد. يسلّم الوسيط الرسالة، ويخفق المستهلك، ويعدّ الوسيط المحاولة. وبعد العدد المهيأ من المحاولات، ينقل الوسيط الرسالة إلى طابور الرسائل الميتة بخصائص تشخيصية. ويستدعي تنبيه على عمق طابور الرسائل الميتة شخصًا، يجد السبب ويصلحه (هنا، استعادة سجل التاجر) ثم يعيد دفع الرسائل إلى طابور المصدر، حيث تنجح الآن.

## مثال

يطبّق أغلب الوسطاء النقل نيابة عنك، فيكون العمل على جانب التطبيق في ثلاثة أماكن: تصنيف الإخفاقات حتى تموت الدائمة سريعًا، وتسجيل تشخيصات مفيدة، وبناء أدوات إعادة دفع آمنة. يعمل المستهلك أدناه على وسيط بعدد تسليم أقصى مهيأ، ويختصر ذلك العدد للإخفاقات التي يعرف أنها دائمة.

```typescript
interface Delivery<T> {
  messageId: string;
  body: T;
  deliveryCount: number;
  enqueuedAt: Date;
}

interface QueueReceiver<T> {
  receive(maxMessages: number): Promise<Delivery<T>[]>;
  complete(delivery: Delivery<T>): Promise<void>;
  abandon(delivery: Delivery<T>): Promise<void>; // makes it visible again; counts an attempt
  deadLetter(delivery: Delivery<T>, reason: string, description: string): Promise<void>;
}

interface PaymentCaptured {
  paymentId: string;
  merchantId: string;
  amountCents: number;
  currency: string;
  capturedAt: string;
}

export class PermanentFailure extends Error {
  constructor(public readonly code: string, message: string) {
    super(message);
    this.name = "PermanentFailure";
  }
}

const MAX_DELIVERIES = 5; // mirrors the queue's configured limit

export async function runLedgerConsumer(
  receiver: QueueReceiver<PaymentCaptured>,
  recordInLedger: (event: PaymentCaptured) => Promise<void>,
  log: (entry: Record<string, unknown>) => void,
  signal: AbortSignal,
): Promise<void> {
  while (!signal.aborted) {
    const batch = await receiver.receive(10);
    for (const delivery of batch) {
      try {
        await recordInLedger(delivery.body);
        await receiver.complete(delivery);
      } catch (error) {
        if (error instanceof PermanentFailure) {
          // No point waiting for the broker to count to MAX_DELIVERIES.
          await receiver.deadLetter(delivery, error.code, error.message);
          log({ level: "warn", event: "dead-lettered", messageId: delivery.messageId, code: error.code });
        } else {
          log({
            level: delivery.deliveryCount >= MAX_DELIVERIES ? "error" : "info",
            event: "delivery-failed",
            messageId: delivery.messageId,
            attempt: delivery.deliveryCount,
            error: String(error),
          });
          await receiver.abandon(delivery); // the broker dead-letters after the limit
        }
      }
    }
  }
}
```

أداة إعادة الدفع حيث يحدث أغلب الضرر الحقيقي، لأن الناس يشغّلونها على عجل أثناء حادثة. وهذه النسخة تنقل الرسائل عائدة بدفعات صغيرة، وتحافظ على معرّفاتها حتى يستطيع [المستقبِل متساوي القوى](../المستقبِل-متساوي-القوى/) إسقاط التكرارات، وتتخطى الرسائل التي يقول سببها إنها لن تنجح أبدًا، وتتوقف عند سقف حتى لا يُغرق خطأ طابور المصدر.

```typescript
interface DeadLetter<T> {
  messageId: string;
  body: T;
  reason: string;           // for example "MaxDeliveryCountExceeded" or "merchant-not-found"
  sourceQueue: string;
  deadLetteredAt: Date;
}

interface DeadLetterQueue<T> {
  peekBatch(max: number): Promise<DeadLetter<T>[]>;
  remove(letter: DeadLetter<T>): Promise<void>;
}

interface QueueSender<T> {
  send(queue: string, body: T, options: { messageId: string; headers: Record<string, string> }): Promise<void>;
}

export interface RedriveOptions {
  maxMessages: number;
  batchSize: number;
  pauseBetweenBatchesMs: number;
  include: (letter: DeadLetter<unknown>) => boolean;
}

export async function redrive<T>(
  dlq: DeadLetterQueue<T>,
  sender: QueueSender<T>,
  options: RedriveOptions,
): Promise<{ moved: number; skipped: number }> {
  let moved = 0;
  let skipped = 0;
  while (moved < options.maxMessages) {
    const batch = await dlq.peekBatch(Math.min(options.batchSize, options.maxMessages - moved));
    const eligible = batch.filter((letter) => options.include(letter));
    skipped += batch.length - eligible.length;
    if (eligible.length === 0) break;
    for (const letter of eligible) {
      await sender.send(letter.sourceQueue, letter.body, {
        messageId: letter.messageId, // same id, so duplicates are detectable downstream
        headers: { "x-redriven-at": new Date().toISOString(), "x-dead-letter-reason": letter.reason },
      });
      await dlq.remove(letter); // only after the send succeeded
      moved++;
    }
    await new Promise((resolve) => setTimeout(resolve, options.pauseBetweenBatchesMs));
  }
  return { moved, skipped };
}

// During an incident review: replay only messages that died from the outage.
declare const paymentsDlq: DeadLetterQueue<PaymentCaptured>;
declare const paymentsSender: QueueSender<PaymentCaptured>;

const result = await redrive(paymentsDlq, paymentsSender, {
  maxMessages: 5_000,
  batchSize: 50,
  pauseBetweenBatchesMs: 500,
  include: (letter) => letter.reason === "MaxDeliveryCountExceeded",
});
console.log(`redriven ${result.moved}, left for review ${result.skipped}`);
```

على جانب البنية التحتية، يحمل الطابور نفسه السياسة. في Amazon SQS هي سياسة إعادة دفع بـ`maxReceiveCount` على طابور المصدر. وفي RabbitMQ هي وسيطة أو سياسة `dead-letter-exchange` على الطابور، إضافة إلى حد تسليم على طوابير النصاب. وفي Azure Service Bus لكل طابور واشتراك طابور فرعي مدمج للرسائل الميتة وإعداد `MaxDeliveryCount`.

## متى تستخدمه

- حين تستخدم [التسليم المضمون](../التسليم-المضمون/) ولا تستطيع تحمّل فقدان الرسائل، ومع ذلك يجب أن توقف إعادة محاولة الرسائل التي لن تنجح أبدًا.
- حين يعيد المستهلكون المحاولة عند الإخفاق، فكانت رسالة سامة واحدة ستدور إلى الأبد لولا ذلك.
- حين تحمل الرسائل مدة صلاحية عبر [انتهاء صلاحية الرسالة](../انتهاء-صلاحية-الرسالة/)، وتريد معرفة أيها انتهت بدلًا من فقدانها بصمت.
- حين يُهيأ التوجيه وقت التشغيل (روابط، واشتراكات، ومرشحات)، فقد تنتهي رسالة بلا وجهة.
- حين تشغّل [المستهلكون المتنافسون](../المستهلكون-المتنافسون/)، حيث قد تُسقط رسالة سامة واحدة العمال مرارًا.

## متى لا تستخدمه

- معالجةً وحيدة للأخطاء للأعطال العابرة. فإن تعطلت واجهة برمجية لاحقة عشر دقائق وحد تسليمك ثلاث محاولات سريعة، سترسل رسائل سليمة إلى الرسائل الميتة. استخدم سياسة [إعادة المحاولة](../إعادة-المحاولة/) بتراجع أولًا.
- للبيانات بأفضل جهد حيث الفقدان مقبول، مثل قراءات المستشعرات المحدّثة كثيرًا. فإسقاط الرسالة أبسط.
- حين لا يوجد مالك. فطابور الرسائل الميتة الذي لا ينبّه عليه أحد ولا يفرغه تسرب ذاكرة بطيء باسم مضلل.
- طابورَ عمل لنتائج العمل العادية، مثل «رُفضت الدفعة». فالدفعة المرفوضة نتيجة صالحة وتستحق حدثها، لا رسالة ميتة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تتوقف الرسائل السامة عن حجب المستهلكين وإسقاطهم | إزالة رسالة من التدفق تكسر الترتيب لكل مفتاح |
| تُحفظ الرسائل غير القابلة للتسليم، لا تضيع | يتطلب مراقبة، وملكية، وأدلة تشغيل |
| تحد حدود التسليم العمل المهدر | الحدود المنخفضة جدًا ترسل رسائل إلى الرسائل الميتة أثناء التعطلات القصيرة |
| تشرح البيانات الوصفية لماذا ماتت كل رسالة | قد تنشئ إعادة الدفع تكرارات ويجب أن تكون متساوية القوى لاحقًا |
| مدعوم أصليًا من أغلب الوسطاء | تشيخ الرسائل الميتة؛ وقد تطبّق إعادة تشغيل رسالة قديمة بيانات قديمة |

التوتر المحوري بين منح رسالة فرصًا كافية وحماية كل شيء آخر منها. يتحمل حد التسليم المرتفع تعطلات أطول لكنه يتيح للرسائل السامة استهلاك موارد أكثر وتأخير حركة مرور أكثر. ويحمي الحد المنخفض الإنتاجية لكنه يرسل رسائل جيدة إلى الرسائل الميتة كلما تعثرت تبعية. والحل المعتاد جمع ثلاثة أمور: تراجع بين المحاولات حتى يمتد حد متواضع عبر مقدار زمني ذي معنى، وإرسال صريح مبكر إلى الرسائل الميتة للإخفاقات المعروف أنها دائمة، وأدوات إعادة دفع جيدة بما يكفي ليكون إرسال رسالة سليمة إلى الرسائل الميتة إزعاجًا بسيطًا لا أزمة.

## ملاحظات التنفيذ

- **نبّه على العمق والعمر.** طابور الرسائل الميتة غير الفارغ يستحق الانتباه؛ والمتنامي يستحق استدعاءً. وتتبّع عمر أقدم رسالة أيضًا.
- **احتفظ بالسبب.** خزّن آخر رسالة استثناء وملخص المكدس مع الرسالة الميتة. فـ«MaxDeliveryCountExceeded» وحدها لا تخبرك شيئًا عن السبب.
- **انتبه لفترة الاحتفاظ.** لطوابير الرسائل الميتة عادةً احتفاظها الخاص بالرسائل. وفي طوابير SQS القياسية، تبدأ ساعة الاحتفاظ لرسالة ميتة من وقت الإدراج الأصلي، فاضبط احتفاظ طابور الرسائل الميتة أطول من احتفاظ طابور المصدر.
- **فكّر في عواقب الترتيب.** إن اعتمد المستهلكون على الترتيب لكل مفتاح (مثلًا لكل حساب)، قد يتيح إرسال رسالة واحدة إلى الرسائل الميتة لرسائل لاحقة للمفتاح نفسه التطبيق خارج الترتيب. فإما أوقف ذلك المفتاح أو اجعل المعالجات متحملة.
- **انتبه للسم في النشر والاشتراك.** مع المواضيع والاشتراكات، هيّئ وجهة رسائل ميتة لكل اشتراك؛ فينبغي ألا يؤثر إخفاق مشترك في الآخرين.
- **أفرغ عمدًا.** الرسائل التي لا يمكن أن تنجح أبدًا ينبغي أرشفتها في [مخزن الرسائل](../مخزن-الرسائل/) أو تجاهلها عن وعي بـ[منظّف القناة](../منظّف-القناة/)، مع سجل للقرار.
- **اختبر الحد.** اكتب اختبار تكامل ينشر رسالة يرفضها المعالج دائمًا، وأكّد أنها تصل إلى طابور الرسائل الميتة بعد العدد المهيأ من المحاولات بالبيانات الوصفية المتوقعة.

## استخدامات معروفة

- يدعم Amazon SQS طوابير الرسائل الميتة عبر سياسة إعادة دفع بـ`maxReceiveCount`، ويوفر ميزة إعادة دفع لنقل الرسائل عائدة إلى طابور المصدر.
- يرسل RabbitMQ إلى الرسائل الميتة الرسائل المرفوضة بلا إعادة إدراج، أو المنتهية الصلاحية، أو التي تتجاوز حد طول طابور، أو تتجاوز حد تسليم طابور نصاب، موجّهًا إياها إلى مبادل رسائل ميتة مهيأ.
- يعطي Azure Service Bus كل طابور واشتراك موضوع طابورًا فرعيًا للرسائل الميتة ويرسل إليه الرسائل التي تتجاوز `MaxDeliveryCount` أو تنتهي صلاحيتها (حين يُفعَّل).
- يدعم Google Cloud Pub/Sub مواضيع الرسائل الميتة على الاشتراكات بعدد أقصى لمحاولات التسليم.
- يدعم Amazon SNS طوابير الرسائل الميتة للرسائل التي لا يمكن تسليمها إلى نقطة نهاية مشتركة.
- يطبّق Apache Camel معالج أخطاء قناة الرسائل الميتة الذي يطبّق سياسات إعادة التسليم قبل نقل رسالة إلى نقطة نهاية رسائل ميتة.

## أنماط ذات صلة

- [قناة الرسائل غير الصالحة](../قناة-الرسائل-غير-الصالحة/): النظير على مستوى التطبيق للرسائل التي تصل جيدًا لكن لا يمكن فهمها.
- [التسليم المضمون](../التسليم-المضمون/): الوعد بعدم فقدان الرسائل، الذي تحفظه قناة الرسائل الميتة حين يستحيل التسليم.
- [انتهاء صلاحية الرسالة](../انتهاء-صلاحية-الرسالة/): أحد الأسباب الرئيسية لموت رسالة.
- [إعادة المحاولة](../إعادة-المحاولة/): تعالج الأعطال العابرة قبل أن تتولى قناة الرسائل الميتة.
- [المستقبِل متساوي القوى](../المستقبِل-متساوي-القوى/): يجعل إعادة الدفع آمنة حين عولجت رسالة جزئيًا قبل الإخفاق.
- [المستهلكون المتنافسون](../المستهلكون-المتنافسون/): حيث تُلحق الرسائل السامة أكبر ضرر دون حد تسليم.
- [مخزن الرسائل](../مخزن-الرسائل/): أرشيف طويل الأمد للرسائل الميتة التي يجب الاحتفاظ بها.
- [منظّف القناة](../منظّف-القناة/): يفرغ قناة عمدًا، بما فيها طابور رسائل ميتة بعد المراجعة.

## المراجع وقراءات إضافية

- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*، Addison-Wesley، 2003. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe وBobby Woolf، «Dead Letter Channel»، enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/DeadLetterChannel.html>
- Amazon Web Services، «Using dead-letter queues in Amazon SQS»، Amazon SQS Developer Guide. <https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-dead-letter-queues.html>
- توثيق RabbitMQ، «Dead Letter Exchanges». <https://www.rabbitmq.com/docs/dlx>
- Microsoft، «Overview of Service Bus dead-letter queues»، توثيق Azure Service Bus. <https://learn.microsoft.com/en-us/azure/service-bus-messaging/service-bus-dead-letter-queues>
- Google Cloud، «Dead-letter topics»، توثيق Pub/Sub. <https://cloud.google.com/pubsub/docs/dead-letter-topics>
- توثيق Apache Camel، «Dead Letter Channel». <https://camel.apache.org/components/latest/eips/dead-letter-channel.html>
- Robin Moffatt، «Kafka Connect Deep Dive: Error Handling and Dead Letter Queues»، مدونة Confluent. <https://www.confluent.io/blog/kafka-connect-deep-dive-error-handling-dead-letter-queues/>
- ويكيبيديا، «Dead letter queue». <https://en.wikipedia.org/wiki/Dead_letter_queue>
