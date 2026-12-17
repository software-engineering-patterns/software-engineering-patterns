---
title: منظّف القناة
slug: منظّف-القناة
category: enterprise-integration
kind: pattern
summary: أزل الرسائل غير المرغوبة أو المتبقية من قناة عمدًا، حتى تبدأ الاختبارات نظيفة ولا يعالج نظام معاد تشغيله عملًا بائتًا.
aliases:
  - ماسح القناة
  - ماسح الطابور
  - Channel Purger
  - Queue Purger
tags:
  - messaging
  - system-management
  - testing
  - operations
related:
  - انتهاء-صلاحية-الرسالة
  - قناة-الرسائل-الميتة
  - قناة-الرسائل-غير-الصالحة
  - مرشح-الرسائل
  - ناقل-التحكم
  - رسالة-الاختبار
  - مخزن-الرسائل
  - قناة-من-نقطة-إلى-نقطة
---
# منظّف القناة

## ملخص

ماسح القناة أداة أو مكوّن صغير يحذف الرسائل من قناة، إما كلها أو تلك المطابقة لقاعدة. تستخدمه لإعطاء الاختبارات حالة بدء معروفة، أو لمسح العمل البائت بعد انقطاع، أو لإزالة رسائل ما كان ينبغي إرسالها أبدًا. ويوجد لأن القنوات الدائمة بارعة جدًا في الاحتفاظ بالرسائل، بما فيها التي لم تعد تريدها.

## أسماء أخرى

ماسح الطابور (Queue Purger). وتكشف أغلب الوسطاء العملية الأساسية باسم «امسح الطابور» (purge queue).

## الغرض

منع الرسائل المتبقية على قناة من إزعاج اختبار أو نظام جارٍ، بإزالتها عمدًا وبوضوح بدلًا من ترك مستهلك ما يتعثر بها.

## المشكلة

وجد Hohpe وWoolf هذا النمط بالطريقة الصعبة. أثناء بناء مثال طلب ورد بسيط، ظل طالبهم يتلقى ردًا لا يطابق الطلب الذي أرسله للتو. فقد انهار تشغيل سابق بعد أن أجاب المجيب، فبقي الرد القديم قابعًا على طابور الرد الدائم. والتقط كل تشغيل جديد بقايا التشغيل السابق، ثم تُرك الرد «الطازج» للتشغيل التالي. ومع [التسليم المضمون](../التسليم-المضمون/)، كان الوسيط يفعل بالضبط ما وعد به.

ويحدث الشيء نفسه على نطاق أكبر. تخيّل نظام مستودع يحجز المخزون عبر طابور `inventory.reservations`. وتتعطل خدمة الحجز ست ساعات أثناء ترحيل قاعدة بيانات. وفي الأثناء، يواصل المتجر الإلكتروني اصطفاف الطلبات، ويستسلم منطق مهلته لكل واحد بعد 30 ثانية ويخبر العميل أن الصنف غير متاح. وحين تعود خدمة الحجز، تجد 40,000 طلب منتظرًا. فإن عالجتها، تحجز مخزونًا لطلبات أُخبر العميل مسبقًا أنها أخفقت، ولا يشحن المستودع شيئًا بينما يُظهر المخزون حجوزات وهمية لأيام.

أو تخيّل مجموعة اختبارات تكامل تعمل مقابل وسيط مشترك. يخفق اختبار في منتصفه ويترك ثلاث رسائل على `payments.requests`. فيقرأ الاختبار التالي واحدة منها، ويؤكد على المبلغ الخاطئ، ويخفق بخطأ مربك. وتخفق إعادة تشغيل المجموعة بشكل مختلف كل مرة.

في كل حالة، تحمل القناة رسائل صالحة الشكل لكنها خاطئة التوقيت. ولا يستطيع أي مستهلك معرفة ذلك بالنظر إليها، ما لم يقرر أحد مسبقًا.

## السياق والقوى المؤثرة

- **للدوام حدّان.** تنجو القنوات الدائمة من الانهيارات، ما يحفظ العمل الحقيقي بأمان ويُبقي الخردة حية بالأمانة نفسها.
- **تحتاج الاختبارات العزل.** الاختبار الذي يعتمد على الحالة التي تركها اختبار سابق متقلب بالبناء.
- **حذف الرسائل لا رجعة فيه.** مسح القناة الخاطئة في الإنتاج يُضيّع عملًا حقيقيًا، وربما مالًا.
- **المسح الانتقائي مكلف.** تستطيع أغلب الوسطاء إسقاط كل شيء بسرعة، لكن إزالة بعضها فقط تعني قراءة كل واحدة.
- **الصلاحية الزمنية كثيرًا ما تُعالج أفضل لكل رسالة.** إن حملت كل رسالة انتهاء صلاحية، يستطيع الوسيط تجاهل البائتة وحده.
- **يحتاج المشغّلون التحكم.** المسح عملية تشغيلية ينبغي تفويضها، وتسجيلها، ويُفضّل التدرب عليها.

## الحل

وفّر ماسحًا: مكوّنًا يتصل بقناة، ويزيل الرسائل، ويبلّغ بما أزاله. ويأتي بثلاثة أشكال شائعة:

- **المسح الكامل.** أزل كل شيء. عادةً عملية وسيط واحدة. يُستخدم لإعداد الاختبارات وتفكيكها، ولإسقاط متأخرات قناة حين تكون متأكدًا أن لا شيء منها مرغوب.
- **المسح الانتقائي.** اقرأ كل رسالة، وأزل المطابقة لقاعدة (أقدم من حد، أو من مرسل متقاعد، أو معلّمة حركة اختبار)، واترك الباقي. أبطأ، وعلى أغلب الوسطاء يعني أخذ الرسائل وإعادة المحتفظ بها.
- **المسح عند البدء.** يمسح مكوّن قناة رده أو قناته الخاصة حين يبدأ، لأن أي شيء هناك يخص نسخة سابقة لم تعد موجودة.

قبل إزالة أي شيء قد يهم، يؤرشفه الماسح الحريص، مثلًا إلى [مخزن الرسائل](../مخزن-الرسائل/)، حتى يمكن مراجعة القرار. وينبغي أن تجري مسوحات الإنتاج عبر [ناقل التحكم](../ناقل-التحكم/) أو أداة تشغيلية مكافئة، بتفويض وسجل تدقيق.

تجعل عدة أنماط مجاورة الرسائل تختفي أيضًا، ويستحق الاختيار المتعمد:

- يرفق [انتهاء صلاحية الرسالة](../انتهاء-صلاحية-الرسالة/) حدًا زمنيًا بكل رسالة؛ فيتجاهلها الوسيط تلقائيًا. فضّله حين يكون القِدم قابلًا للتنبؤ وقت الإرسال.
- تنقل [قناة الرسائل الميتة](../قناة-الرسائل-الميتة/) و[قناة الرسائل غير الصالحة](../قناة-الرسائل-غير-الصالحة/) الرسائل غير القابلة للتسليم أو غير المقروءة جانبًا للفحص. ولا تحذفانها.
- [مرشح الرسائل](../مرشح-الرسائل/) جزء دائم من التدفق يُسقط الرسائل التي لا يريدها مستهلك. أما الماسح فتدخّل لمرة واحدة أو عرضي على رسائل قابعة على قناة مسبقًا.

## البنية

```mermaid
flowchart LR
    Op[Operator or test fixture] -->|purge command| Purger[Channel purger]
    Purger -->|receive| Q[(inventory.reservations)]
    Purger -->|stale: archive| Store[(Message store)]
    Purger -->|fresh: republish| Q
    Purger -->|report counts| Bus[Control bus and audit log]
    Q --> Svc[Reservation service]
```

يطلق المشغّل، أو تجهيز اختبار، الماسح. وللمسح الكامل، يصدر الماسح أمر وسيط واحدًا. وللمسح الانتقائي، يقرأ عددًا محدودًا من الرسائل، ويؤرشف البائتة ويُقرّ بها، ويعيد نشر التي لا تزال مرغوبة، ويبلّغ بما فعله. وتُوقف خدمة الحجز مؤقتًا أثناء المسح حتى لا تتسابق مع الماسح على الرسائل.

## مثال

يُجرّد عميل الوسيط خلف واجهة. تُربط `purgeAll` بعمليات المسح الأصلية؛ وتدعم `receive` و`ack` الحالة الانتقائية.

```typescript
export interface QueuedMessage {
  messageId: string;
  enqueuedAt: Date;
  headers: Record<string, string>;
  body: unknown;
}

export interface QueueClient {
  purgeAll(queue: string): Promise<void>;
  approximateDepth(queue: string): Promise<number>;
  receive(queue: string, max: number, waitMs: number): Promise<QueuedMessage[]>;
  ack(queue: string, message: QueuedMessage): Promise<void>;
  send(queue: string, message: Omit<QueuedMessage, "messageId" | "enqueuedAt">): Promise<void>;
}

export interface Archive {
  save(queue: string, message: QueuedMessage, reason: string): Promise<void>;
}

export interface PurgeReport {
  queue: string;
  inspected: number;
  removed: number;
  kept: number;
  dryRun: boolean;
}

export interface SelectivePurgeOptions {
  shouldRemove: (message: QueuedMessage) => boolean;
  reason: string;
  dryRun?: boolean;
  batchSize?: number;
}

export class ChannelPurger {
  constructor(
    private readonly client: QueueClient,
    private readonly archive: Archive,
    private readonly audit: (report: PurgeReport, actor: string) => void,
  ) {}

  async purgeAll(queue: string, actor: string): Promise<PurgeReport> {
    const depth = await this.client.approximateDepth(queue);
    await this.client.purgeAll(queue);
    const report = { queue, inspected: depth, removed: depth, kept: 0, dryRun: false };
    this.audit(report, actor);
    return report;
  }

  async purgeWhere(queue: string, actor: string, options: SelectivePurgeOptions): Promise<PurgeReport> {
    const { shouldRemove, reason, dryRun = false, batchSize = 100 } = options;
    // Snapshot the depth so republished keepers are not read again forever.
    let remaining = await this.client.approximateDepth(queue);
    const report: PurgeReport = { queue, inspected: 0, removed: 0, kept: 0, dryRun };

    while (remaining > 0) {
      const batch = await this.client.receive(queue, Math.min(batchSize, remaining), 1_000);
      if (batch.length === 0) break;

      for (const message of batch) {
        remaining--;
        report.inspected++;
        if (shouldRemove(message)) {
          report.removed++;
          if (!dryRun) await this.archive.save(queue, message, reason);
        } else {
          report.kept++;
          if (!dryRun) {
            await this.client.send(queue, { headers: message.headers, body: message.body });
          }
        }
        // In a dry run, skip ack so the message becomes visible again after its lock expires.
        if (!dryRun) await this.client.ack(queue, message);
      }
    }

    this.audit(report, actor);
    return report;
  }
}
```

بعد الانقطاع، يشغّل المشغّل أولًا تشغيلًا تجريبيًا ليرى كم حجزًا بائتًا، ثم يشغّله فعليًا بينما خدمة الحجز متوقفة مؤقتًا.

```typescript
declare const client: QueueClient;
declare const archive: Archive;
declare function pauseConsumers(queue: string): Promise<void>;
declare function resumeConsumers(queue: string): Promise<void>;

const purger = new ChannelPurger(client, archive, (report, actor) =>
  console.info(JSON.stringify({ event: "channel-purge", actor, ...report })),
);

const cutoff = new Date(Date.now() - 60_000); // the web store gave up after 30 seconds
const staleReservations: SelectivePurgeOptions = {
  shouldRemove: (m) => m.enqueuedAt < cutoff,
  reason: "reservation requests abandoned by callers during migration outage",
};

await pauseConsumers("inventory.reservations");
try {
  const preview = await purger.purgeWhere("inventory.reservations", "ops:jlee", { ...staleReservations, dryRun: true });
  console.info(`would remove ${preview.removed}, keep ${preview.kept}`);
  await purger.purgeWhere("inventory.reservations", "ops:jlee", staleReservations);
} finally {
  await resumeConsumers("inventory.reservations");
}
```

في مجموعة اختبارات، الماسح تجهيز يعمل قبل كل اختبار، فلا يرث أي اختبار بقايا آخر.

```typescript
declare function beforeEach(fn: () => Promise<void>): void;

const TEST_QUEUES = ["payments.requests", "payments.replies"] as const;

beforeEach(async () => {
  await Promise.all(TEST_QUEUES.map((q) => purger.purgeAll(q, "test-fixture")));
});
```

ثلاثة تفاصيل مهمة في المسح الانتقائي. تحد لقطة العمق الحلقة، لأن المحتفظ بها المعاد نشرها تذهب إلى مؤخرة الطابور وكانت ستُقرأ مجددًا لولا ذلك. ويُعاد نشر المحتفظ به قبل الإقرار بالأصل، فيكرر انهيار بينهما رسالة بدلًا من فقدانها، وهو ما يستطيع مستهلك [متساوي القوى](https://en.wikipedia.org/wiki/Idempotence) امتصاصه. وتغيّر إعادة النشر ترتيب الرسائل، وهذا مقبول للحجوزات المستقلة لكن لا لتدفق مرتب.

## متى تستخدمه

- حين تتشارك الاختبارات المؤتمتة وسيطًا ويجب أن تبدأ من حالة قناة فارغة معروفة، خطوةً في [تجهيز الاختبار](https://en.wikipedia.org/wiki/Test_fixture).
- حين يملك مكوّن قناة خاصة أو قناة رد وينبغي أن يتجاهل أي شيء تركه تشغيل سابق حين يبدأ.
- بعد انقطاع، حين تتكون المتأخرات من عمل تخلى عنه المستدعون مسبقًا، ومعالجته ستسبب ضررًا.
- حين نشرت علة أو تهيئة خاطئة رسائل يجب ألا تُعالج، مثل حركة اختبار تسربت من مسبار [رسالة الاختبار](../رسالة-الاختبار/).
- حين رُوجعت [قناة الرسائل الميتة](../قناة-الرسائل-الميتة/) وتأكد أن محتوياتها بلا قيمة.

## متى لا تستخدمه

- حين يمكن تقرير القِدم وقت إرسال الرسالة. فاستخدم [انتهاء صلاحية الرسالة](../انتهاء-صلاحية-الرسالة/) ودع الوسيط يتجاهل الرسائل تلقائيًا.
- حين ينبغي أن يُسقط مستهلك ما دائمًا رسائل معينة. فذلك [مرشح الرسائل](../مرشح-الرسائل/)، جزء دائم من التدفق.
- حين لا تكون متأكدًا هل الرسائل مرغوبة. فانقلها إلى قناة احتجاز أو أرشفها أولًا؛ فالمسح لا يمكن التراجع عنه.
- حين تكون القناة سجلًا مشتركًا، مثل موضوع Kafka، يقرؤه مستهلكون مستقلون كثيرون. فحذف السجلات يؤثر في الجميع؛ وإعادة ضبط إزاحات مستهلكك هي الخطوة الصحيحة عادةً.
- حين يكون المسح جزءًا روتينيًا من التشغيل اليومي. فذلك يشير إلى عيب تصميم في المنبع، مثل مهل مفقودة أو مرسلين لا يتوقفون أبدًا.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يجعل الاختبارات حتمية بإزالة الحالة المتبقية | لا رجعة فيه؛ ومسح إنتاج خاطئ يُضيّع عملًا حقيقيًا |
| يمنع معالجة العمل البائت بعد انقطاع | المسح الانتقائي بطيء ويعيد عادةً ترتيب الرسائل المحتفظ بها |
| بسيط: توجد عمليات مسح أصلية في أغلب الوسطاء | يتسابق مع المستهلكين النشطين ما لم يُوقفوا مؤقتًا |
| تُبقي مسوحات البدء قنوات الرد الخاصة نظيفة | يخفي مشكلات تصميم المنبع إن استُخدم روتينيًا |
| مع الأرشفة، يجعل الإزالات قابلة للمراجعة | كثيرًا ما تكون المسوحات الكاملة الأصلية لا تزامنية أو محدودة المعدل |

التوتر المحوري بين النظافة والأمان. المسح أسرع طريقة لإيصال قناة إلى حالة معروفة، وأسرع طريقة لتدمير عمل كنت تحتاجه. اجعل المسوحات الكاملة سهلة في بيئات الاختبار وأصعب عمدًا في الإنتاج: اشترط اسم الفاعل، وفضّل المسوحات الانتقائية بتشغيل تجريبي، وأرشف قبل الحذف، وسجّل كل مسح على [ناقل التحكم](../ناقل-التحكم/). وإن وجدت نفسك تمسح قناة الإنتاج نفسها كثيرًا، فأصلح السبب، عادةً بـ[انتهاء صلاحية الرسالة](../انتهاء-صلاحية-الرسالة/) أو مهلة على جانب المستدعي يستطيع المنتج رؤيتها.

## ملاحظات التنفيذ

- **اعرف دلالات المسح في وسيطك.** قد تكون المسوحات الأصلية لا تزامنية ومحدودة المعدل. فمثلًا قد يستغرق Amazon SQS حتى 60 ثانية لحذف الرسائل بعد طلب مسح، ويسمح بمسح واحد لكل طابور كل 60 ثانية. والاختبارات التي تمسح وتنشر فورًا تحتاج أن تأخذ ذلك في الحسبان، أو تستخدم طابورًا جديدًا لكل تشغيل اختبار.
- **فضّل قناة جديدة للاختبارات حين تستطيع.** إنشاء طابور مؤقت باسم فريد لكل تشغيل اختبار يتجنب المسح كليًا ويتيح للتشغيلات العمل بالتوازي.
- **أوقف المستهلكين مؤقتًا أولًا.** وإلا يتسابق الماسح والمستهلك، وتُعالج بعض الرسائل البائتة مع ذلك.
- **افحص ما يحدث للرسائل قيد المعالجة.** تختلف الوسطاء. فـ`PurgeQueue` في Amazon SQS يحذف أيضًا الرسائل قيد المعالجة، بينما لا يزيل مسح RabbitMQ إلا الرسائل الجاهزة للتسليم، فقد تعود الرسائل المسلَّمة غير المُقرّة إن أخفق مستهلكها.
- **احرس الإنتاج.** اشترط تأكيدًا صريحًا، وقيّد الصلاحيات، ونبّه على أي مسح خارج بيئة اختبار.
- **اختبار الماسح.** تحقق أن التشغيل التجريبي لا يغيّر شيئًا، وأن المحتفظ بها تنجو من انهيار بين إعادة النشر والإقرار، وأن الحلقة تنتهي على طابور يتلقى حركة جديدة.

## استخدامات معروفة

- يوفر Amazon SQS إجراء `PurgeQueue` في واجهته البرمجية يحذف كل الرسائل في طابور.
- يدعم RabbitMQ مسح طابور عبر `rabbitmqctl purge_queue`، وواجهة الإدارة، وطريقة AMQP `queue.purge`.
- يتيح Google Cloud Pub/Sub مسح متأخرات اشتراك بالبحث إلى طابع زمني، ما يعلّم الرسائل الأقدم مُقرّة.
- لا يملك Apache Kafka مسحًا بأسلوب الطوابير، لكن أداة `kafka-delete-records` وعملية حذف السجلات في الواجهة البرمجية الإدارية تزيلان السجلات قبل إزاحة معينة في قسم.

## أنماط ذات صلة

- [انتهاء صلاحية الرسالة](../انتهاء-صلاحية-الرسالة/): إزالة تلقائية لكل رسالة للرسائل البائتة؛ وكثيرًا الإصلاح الأفضل طويل الأمد.
- [قناة الرسائل الميتة](../قناة-الرسائل-الميتة/): تضع الرسائل غير القابلة للتسليم جانبًا للمراجعة؛ ويمسحها الماسح بعد المراجعة.
- [قناة الرسائل غير الصالحة](../قناة-الرسائل-غير-الصالحة/): تضع الرسائل غير المقروءة جانبًا؛ مرشح آخر للمراجعة ثم المسح.
- [مرشح الرسائل](../مرشح-الرسائل/): إزالة دائمة داخل التدفق للرسائل غير المرغوبة.
- [ناقل التحكم](../ناقل-التحكم/): القناة التشغيلية التي تُطلق عبرها المسوحات وتُسجَّل.
- [رسالة الاختبار](../رسالة-الاختبار/): حركة اختبار قد يحتاج الماسح تنظيفها حين يخفق الفصل.
- [مخزن الرسائل](../مخزن-الرسائل/): حيث يؤرشف الماسح الحريص ما يزيله.
- [قناة من نقطة إلى نقطة](../قناة-من-نقطة-إلى-نقطة/): نوع القناة الذي يكون فيه المسح أشيع وأقل مفاجأة.

## المراجع وقراءات إضافية

- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*، Addison-Wesley، 2003. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe وBobby Woolf، «Channel Purger»، enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/ChannelPurger.html>
- Gregor Hohpe وBobby Woolf، «Message Expiration»، enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageExpiration.html>
- Amazon Web Services، «PurgeQueue»، مرجع الواجهة البرمجية لـAmazon Simple Queue Service. <https://docs.aws.amazon.com/AWSSimpleQueueService/latest/APIReference/API_PurgeQueue.html>
- توثيق RabbitMQ، «rabbitmqctl(8)». <https://www.rabbitmq.com/docs/man/rabbitmqctl.8>
- توثيق RabbitMQ، «Queues». <https://www.rabbitmq.com/docs/queues>
- Google Cloud، «Replay and purge messages with seek»، توثيق Pub/Sub. <https://cloud.google.com/pubsub/docs/replay-overview>
- توثيق Apache Kafka. <https://kafka.apache.org/documentation/>
- ويكيبيديا، «Message queue». <https://en.wikipedia.org/wiki/Message_queue>
