---
title: قائمة المستلمين
slug: قائمة-المستلمين
category: enterprise-integration
kind: pattern
summary: احسب مجموعة المستلمين المهتمين لكل رسالة، ثم أرسل نسخة من الرسالة إلى كل واحد منهم.
aliases:
  - قائمة المستلمين
  - موجّه قائمة المستلمين
  - موجّه البث المتعدد
  - Recipient List
  - Recipient List Router
  - Multicast Router
tags:
  - messaging
  - routing
  - integration
  - fan-out
related:
  - الموجّه-القائم-على-المحتوى
  - قناة-النشر-والاشتراك
  - الموجّه-الديناميكي
  - التوزيع-والتجميع
  - موجّه-الرسائل
  - المستقبِل-متساوي-القوى
  - قسيمة-التوجيه
  - المُقسِّم
---
# قائمة المستلمين

## ملخص

قائمة المستلمين موجّه يفحص كل رسالة واردة، ويحدد أي المستلمين ينبغي أن يحصلوا عليها، ويرسل نسخة إلى كلٍّ منهم. وقد تختلف القائمة من رسالة إلى أخرى، ولا يحتاج مرسل الرسالة الأصلية معرفة من المستلمون. وهي النظير المتعمد على جانب المرسل لقناة النشر والاشتراك: يقرر الموجّه من يحصل على الرسالة، بدلًا من أن يقرر كل مشترك لنفسه.

## أسماء أخرى

موجّه قائمة المستلمين (Recipient List Router في Spring Integration)، وموجّه البث المتعدد. وقائمة المستلمين الثابتة، حيث تذهب كل رسالة إلى مجموعة الوجهات الثابتة نفسها، تُسمّى كثيرًا ببساطة بثًا متعددًا.

## الغرض

تسليم رسالة واحدة إلى مجموعة وجهات متغيرة محسوبة، مع إبقاء المنطق الذي يقرر «من يحتاج هذا» في مكان واحد بدلًا من نشره عبر المرسل والمستقبِلين.

## المشكلة

افترض أنك تشغّل خدمة فهرس تجزئة. حين يتغير سعر منتج أو مخزونه، يجب أن يصل التغيير إلى كل قناة مبيعات يُدرج فيها ذلك المنتج: متجرك الإلكتروني، وسوقين خارجيين، ونظام نقاط البيع في المتاجر الفعلية، وبوابة بين الشركات. وليس كل منتج مدرجًا في كل مكان. قد يُباع صنف تصفية في المتاجر فقط؛ وعبوة بالجملة على بوابة B2B فقط؛ وأداة جديدة في كل مكان إلا سوقًا واحدًا يحظر الفئة.

لديك ثلاثة خيارات بديهية، وكلٌّ يؤلم:

- **يستدعي الفهرس كل قناة مبيعات بنفسه.** فتعرف خدمة الفهرس الآن خمسة تكاملات، وطوابيرها، وقواعد إدراجها. وكل سوق جديد يعني تغييرًا في الفهرس.
- **بث كل تغيير إلى الجميع عبر [قناة النشر والاشتراك](../قناة-النشر-والاشتراك/).** فيجب حينها أن يرشح كل محوّل قناة مبيعات التحديثات للمنتجات التي لا يدرجها، ما يعني أن كل محوّل يحتاج نسخة من بيانات الإدراج. والأسواق التي تفرض رسومًا لكل استدعاء واجهة برمجية، أو تحد معدلك، تُغذى بحركة ترميها بعد ذلك.
- **استخدام [الموجّه القائم على المحتوى](../الموجّه-القائم-على-المحتوى/).** يختار الموجّه القائم على المحتوى وجهة واحدة بالضبط لكل رسالة. وتغيير سعر لمنتج مدرج في أربعة أماكن يحتاج أربع وجهات.

ما تحتاجه مكوّن يبحث، لكل رسالة، عن مجموعة الوجهات المهتمة، ويوزّع الرسالة على تلك المجموعة بالضبط.

## السياق والقوى المؤثرة

- **ينبغي أن يبقى المرسل جاهلًا بالمستقبِلين.** تملك خدمة الفهرس المنتجات، لا تكاملات الأسواق. وإقرانها بكل مستهلك يجعلها تتغير لأسباب خاطئة.
- **تتنوع مجموعة المستلمين لكل رسالة.** تعتمد على محتوى الرسالة (أي منتج)، وعلى البيانات المرجعية (الإدراجات)، وأحيانًا على الوقت أو التهيئة.
- **ينبغي ألا يرشح المستقبِلون ما لم يريدوه أبدًا.** تكلف التسليمات المهدرة عرض نطاق، ومالًا (تسعير لكل استدعاء)، وانتباهًا عند التصحيح.
- **التسليم إلى عدة وجهات ليس ذريًا.** قد ينجح الإرسال إلى خمس قنوات لثلاث ويخفق لاثنتين. تحتاج قصة للإخفاق الجزئي.
- **يجب أن يكون منطق التوجيه ظاهرًا.** حين يشتكي سوق أنه لم يحصل أبدًا على تغيير سعر، يجب أن يجيب أحد عن «إلى من أُرسل هذا، ولماذا؟».

## الحل

ضع موجّهًا بين المرسل والمستقبِلين. ولكل رسالة واردة، الموجّه:

1. **يحسب قائمة المستلمين.** يقيّم القواعد مقابل محتوى الرسالة، أو يستشير البيانات المرجعية، أو كليهما، منتجًا مجموعة من قنوات الوجهة.
2. **يرسل نسخة إلى كل مستلم.** تتلقى كل قناة مستلم الرسالة نفسها، ربما بترويسة تسجّل لمن وُجهت.
3. **يحاسب على النتيجة.** يسجّل أي المستلمين تلقوا الرسالة، حتى لا تعيد إعادة محاولة بعد انهيار أو إخفاق جزئي الإرسال إلى من لديهم مسبقًا.

المشاركون:

- **المرسل**: ينشر رسالة واحدة إلى قناة دخل قائمة المستلمين ولا يعرف شيئًا عن الوجهات النهائية.
- **قائمة المستلمين (الموجّه)**: تحمل القواعد أو تبحث عنها، وتحسب الوجهات، وترسل النسخ.
- **قنوات المستلمين**: واحدة لكل وجهة، عادةً طوابير نقطة إلى نقطة يملكها كل مستقبِل.
- **المستقبِلون**: يستهلكون من قناتهم. وينبغي أن يكونوا [متساوي القوى](https://en.wikipedia.org/wiki/Idempotence)، لأن التسليم مرة واحدة على الأقل يعني أن نسخة قد تصل مرتين.
- **مصدر القواعد** (اختياري): ملف تهيئة، أو جدول قاعدة بيانات، أو قناة تحكم تخبر الموجّه من يريد ماذا.

يميّز Hohpe وWoolf قائمة المستلمين عن جيرانها بمن يقرر. في [قناة النشر والاشتراك](../قناة-النشر-والاشتراك/)، تسلّم القناة إلى كل مشترك ويقرر كل مشترك ما يحتفظ به. وفي قائمة المستلمين، يقرر الموجّه، ولا يرى المستقبِلون إلا الرسائل الموجهة إليهم. وحين يسجّل المستقبِلون اهتمامهم وقت التشغيل عبر قناة تحكم، يكون لديك [الموجّه الديناميكي](../الموجّه-الديناميكي/) يغذي قائمة مستلمين.

## البنية

```mermaid
flowchart LR
    S[Catalog service] --> IN[(product-updates)]
    IN --> RL{Recipient List}
    DIR[(Listing directory)] -. lookup .-> RL
    RL --> Q1[(webshop)]
    RL --> Q2[(marketplace-a)]
    RL --> Q3[(pos)]
    RL -. not listed .-> Q4[(marketplace-b)]
    Q1 --> W[Web shop adapter]
    Q2 --> M[Marketplace A adapter]
    Q3 --> P[POS adapter]
```

تنشر خدمة الفهرس تحديث منتج إلى قناة دخل واحدة. وتقرؤه قائمة المستلمين، وتبحث أين يُدرج المنتج، وتضع نسخة على كل طابور وجهة مطابق. وهنا المنتج غير مدرج في السوق B، فلا يرى ذلك المحوّل التحديث أبدًا. ويستهلك كل محوّل من طابوره بوتيرته، فلا يعيق سوق بطيء المتجر الإلكتروني.

## مثال

يأخذ الموجّه أدناه دالة حل، وخريطة قنوات مسماة، وسجل تسليم. وسجل التسليم ما يجعل الإخفاق الجزئي قابلًا للنجاة: إن أخفق إرسالان من خمسة، يُعاد تسليم الرسالة إلى الموجّه، فيتخطى المستلمين الثلاثة الذين لديهم مسبقًا.

```typescript
export interface Message<T> {
  id: string;
  type: string;
  body: T;
  headers: Readonly<Record<string, string>>;
}

export interface Channel {
  readonly name: string;
  send(message: Message<unknown>): Promise<void>;
}

export interface DeliveryLog {
  delivered(messageId: string): Promise<ReadonlySet<string>>;
  markDelivered(messageId: string, recipient: string): Promise<void>;
}

export type RecipientResolver<T> = (message: Message<T>) => Promise<readonly string[]>;

export interface RoutingReport {
  messageId: string;
  delivered: string[];
  skipped: string[];
  failed: { recipient: string; reason: string }[];
  unknown: string[];
}

export class RecipientDeliveryError extends Error {
  constructor(public readonly report: RoutingReport) {
    super(`${report.failed.length} recipient(s) failed for message ${report.messageId}`);
    this.name = "RecipientDeliveryError";
  }
}

export class RecipientList<T> {
  constructor(
    private readonly resolve: RecipientResolver<T>,
    private readonly channels: ReadonlyMap<string, Channel>,
    private readonly log: DeliveryLog,
  ) {}

  async route(message: Message<T>): Promise<RoutingReport> {
    const recipients = [...new Set(await this.resolve(message))];
    const already = await this.log.delivered(message.id);

    const report: RoutingReport = { messageId: message.id, delivered: [], skipped: [], failed: [], unknown: [] };
    const targets: Channel[] = [];
    for (const name of recipients) {
      const channel = this.channels.get(name);
      if (!channel) report.unknown.push(name);
      else if (already.has(name)) report.skipped.push(name);
      else targets.push(channel);
    }

    const outcomes = await Promise.allSettled(
      targets.map(async (channel) => {
        await channel.send({ ...message, headers: { ...message.headers, "x-recipient": channel.name } });
        await this.log.markDelivered(message.id, channel.name);
      }),
    );

    outcomes.forEach((outcome, i) => {
      const name = targets[i].name;
      if (outcome.status === "fulfilled") report.delivered.push(name);
      else report.failed.push({ recipient: name, reason: String(outcome.reason) });
    });

    if (report.failed.length > 0) throw new RecipientDeliveryError(report);
    return report;
  }
}
```

والآن التوصيل الخاص بالفهرس. يجمع المحلل بيانات مرجعية (أين يُدرج المنتج) مع قاعدة عمل (المنتجات المتوقفة تذهب أيضًا إلى فريق التصفية)، وتتلقى قناة تدقيق نسخة دائمًا.

```typescript
interface ProductUpdated {
  sku: string;
  priceCents: number;
  currency: string;
  stockLevel: number;
  discontinued: boolean;
}

type SalesChannel = "webshop" | "marketplace-a" | "marketplace-b" | "pos" | "b2b-portal";

interface ListingDirectory {
  channelsListing(sku: string): Promise<SalesChannel[]>;
}

declare const listings: ListingDirectory;
declare const deliveryLog: DeliveryLog;
declare function publishToQueue(queue: string, payload: string, messageId: string): Promise<void>;

const queueChannel = (name: string): Channel => ({
  name,
  send: (message) => publishToQueue(name, JSON.stringify(message), message.id),
});

const channels = new Map(
  ["webshop", "marketplace-a", "marketplace-b", "pos", "b2b-portal", "clearance", "pricing-audit"].map(
    (name) => [name, queueChannel(name)] as const,
  ),
);

const resolveProductRecipients: RecipientResolver<ProductUpdated> = async ({ body }) => {
  const recipients: string[] = await listings.channelsListing(body.sku);
  if (body.discontinued) recipients.push("clearance");
  recipients.push("pricing-audit");
  return recipients;
};

const productRouter = new RecipientList(resolveProductRecipients, channels, deliveryLog);

export async function onProductUpdated(message: Message<ProductUpdated>): Promise<void> {
  try {
    const report = await productRouter.route(message);
    if (report.unknown.length > 0) {
      console.warn(`no channel configured for ${report.unknown.join(", ")}`, { messageId: message.id });
    }
  } catch (error) {
    if (error instanceof RecipientDeliveryError) {
      console.error("partial delivery, will be redelivered", error.report);
    }
    throw error; // let the broker redeliver; the delivery log prevents duplicates to recipients already served
  }
}
```

بضعة خيارات تستحق الإشارة. تُزال التكرارات في القائمة المحسوبة بـ`Set`، لأن القواعد كثيرًا ما تتداخل. ويُبلَّغ عن المستلمين المجهولين، ولا يُرمى استثناء، لأن خطأً مطبعيًا في جدول الإدراج ينبغي ألا يحجب التسليم إلى كل أحد آخر؛ وقد تفضّل توجيه تلك الرسائل إلى [قناة الرسائل الميتة](../قناة-الرسائل-الميتة/) بدلًا من ذلك. ويرمي الموجّه استثناءً حين يخفق أي إرسال، مسلّمًا إعادة المحاولة إلى البنية التحتية للمراسلة بدلًا من اختراع حلقة إعادة محاولة خاصة به.

## متى تستخدمه

- حين يجب أن تصل كل رسالة إلى عدة وجهات، وأيّها يعتمد على محتوى الرسالة أو البيانات المرجعية.
- حين ينبغي ألا يعرف المرسل المستقبِلين، وألا يضطر المستقبِلون إلى تجاهل رسائل لم تُقصد لهم أبدًا.
- حين يكون للتسليم إلى مستقبِل غير مهتم كلفة حقيقية: رسوم لكل استدعاء، أو حدود معدل، أو عرض نطاق، أو سرية (يجب ألا يرى مورّد طلبات مورّد آخر).
- حين تريد مكانًا واحدًا للإجابة عن «من تلقى هذه الرسالة ولماذا»، للتدقيق أو الدعم.
- حين تبني نصف «التوزيع» من [التوزيع والتجميع](../التوزيع-والتجميع/) حيث مجموعة مزوّدي العروض أو المجيبين معروفة ومختارة مقدمًا.

## متى لا تستخدمه

- حين تذهب كل رسالة إلى وجهة واحدة بالضبط. فذلك [الموجّه القائم على المحتوى](../الموجّه-القائم-على-المحتوى/).
- حين ينبغي أن يتلقى كل طرف مهتم كل رسالة من نوع ويرضى بالترشيح لنفسه. فـ[قناة النشر والاشتراك](../قناة-النشر-والاشتراك/) أبسط ولا تركّز معرفة المستقبِلين.
- حين يجب أن تزور الرسالة الوجهات بتسلسل، تسلّم كل خطوة إلى التالية. فذلك [قسيمة التوجيه](../قسيمة-التوجيه/) أو [مدير العمليات](../مدير-العمليات/).
- حين تتغير قواعد التوجيه باستمرار ويملكها المستقبِلون أنفسهم. فدع المستقبِلين يعلنون اهتمامهم عبر [الموجّه الديناميكي](../الموجّه-الديناميكي/) أو اشتراكات على جانب الوسيط، بدلًا من تحرير ملف قواعد مركزي لكل تغيير.
- حين تحتاج أن ينجح كل المستلمين أو لا أحد. فقائمة المستلمين لا تستطيع إعطاءك تسليمًا ذريًا متعدد الوجهات؛ ستحتاج وسيطًا معاملاتيًا أو [الملحمة](../الملحمة/).

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يبقى المرسلون والمستقبِلون مفكوكي الاقتران أحدهم عن الآخر | يعرف الموجّه كل مستقبِل، فيصبح نقطة اقتران بحد ذاته |
| لا يحصل المستقبِلون إلا على الرسائل الموجهة إليهم | الإخفاق الجزئي طبيعي ويجب معالجته بإرسالات متساوية القوى وسجل تسليم |
| قرارات التوجيه مركزية، وقابلة للفحص، وقابلة للاختبار | قد تنمو مجموعة قواعد مركزية إلى تشابك من الحالات الخاصة |
| يمكن حساب المستلمين من البيانات المرجعية، لا من محتوى الرسالة فقط | يضيف البحث في البيانات المرجعية تأخيرًا وتبعية لكل رسالة |
| يستهلك كل مستقبِل من قناته، بوتيرته | يضاعف التوزيع حجم الرسائل والتخزين |

التوتر المحوري بين التحكم المركزي والاستقلالية. تعطيك قائمة المستلمين مكانًا واحدًا يُقرر فيه «من يحصل على هذا»، وهو بالضبط ما تريده للسرية، والتحكم في الكلفة، والتدقيق. وهو أيضًا بالضبط ما لا تريده حين يحتاج عشرة فرق كلٌّ ضبط اشتراكاته، لأن كل تغيير يمر الآن عبر مالك الموجّه. قاعدة إبهام مفيدة: حين يعتمد القرار على بيانات عمل لا يملكها المستقبِلون (إدراجات، وعقود، واستحقاقات)، استخدم قائمة مستلمين. وحين يستطيع المستقبِلون الحكم على الصلة من الرسالة وحدها ولا يتضرر أحد من تسليم إضافي، فضّل النشر والاشتراك.

## ملاحظات التنفيذ

- **احفظ القائمة، أو اجعلها قابلة لإعادة الإنتاج.** إن انهار الموجّه في منتصف التوزيع، يجب أن تعطي الرسالة المعاد تسليمها المستلمين أنفسهم. فإما خزّن القائمة المحسوبة مع سجل التسليم أو تأكد أن المحلل حتمي لرسالة معينة (احذر البيانات المرجعية التي تغيّرت في الأثناء).
- **اجعل المستقبِلين متساوي القوى.** حتى مع سجل تسليم، انهيار بين `send` و`markDelivered` يعيد الإرسال إلى مستلم واحد. أعطِ كل نسخة معرّف رسالة مستقرًا واستخدم [المستقبِل متساوي القوى](../المستقبِل-متساوي-القوى/) على الجانب الآخر.
- **أرسل بالتوازي، لكن قيّده.** `Promise.allSettled` على خمسة مستلمين لا بأس به؛ وعلى خمسة آلاف سيستنفد الاتصالات. استخدم حد تزامن للقوائم الكبيرة.
- **لا تدع مستلمًا بطيئًا واحدًا يحجب الباقين.** ضع مهلة على كل إرسال، وتذكّر أن طابور كل مستلم هو المخزن المؤقت: على الموجّه التسليم فقط، لا انتظار المعالجة.
- **سجّل القرار.** تسجيل قائمة المستلمين المحسوبة لكل معرّف رسالة (أو إضافتها ترويسة) يجعل «هل حصل السوق B على هذا؟» بحثًا بدلًا من تحقيق.
- **اختبر المحلل بمعزل.** قواعد التوجيه منطق عمل خالص. اختبرها وحدويًا برسائل عادية وبيانات مرجعية مزيفة؛ واختبر آليات الإرسال منفصلة.
- **متغير: قائمة المستلمين محمولة في الرسالة.** تتيح بعض الأنظمة للمرسل، أو لخطوة سابقة، إرفاق قائمة وجهات ترويسةً، ويقرؤها الموجّه فقط. وهذا أبسط لكنه يعيد معرفة المستقبِلين نحو المرسل.

## استخدامات معروفة

- يوفر Apache Camel معالِج `recipientList` يقيّم تعبيرًا لكل رسالة للحصول على نقاط النهاية، بخيارات للمعالجة المتوازية ولتجاهل نقاط النهاية غير الصالحة.
- يقدّم Spring Integration `RecipientListRouter` يمكن قرن مستلميه بتعبيرات محدِّدة، ويمكن تغييره وقت التشغيل.
- يدعم RabbitMQ «التوزيع الذي يختاره المرسل» عبر ترويستي الرسالة `CC` و`BCC`، اللتين تتيحان توجيه رسالة منشورة واحدة إلى عدة مفاتيح توجيه.
- البريد الإلكتروني النظير اليومي: حقلا «إلى» و«نسخة» قائمة مستلمين يحسبها المرسل، ويوزّع نظام البريد الرسالة.

## أنماط ذات صلة

- [الموجّه القائم على المحتوى](../الموجّه-القائم-على-المحتوى/): يختار وجهة واحدة بالضبط لكل رسالة؛ وقائمة المستلمين تختار أي عدد.
- [قناة النشر والاشتراك](../قناة-النشر-والاشتراك/): يحصل كل مشترك على كل رسالة ويقرر الصلة بنفسه؛ وقائمة المستلمين تقرر نيابة عن المستقبِلين.
- [الموجّه الديناميكي](../الموجّه-الديناميكي/): يتيح للمستقبِلين تسجيل اهتمامهم وقت التشغيل، مغذيًا كثيرًا القواعد التي تستخدمها قائمة المستلمين.
- [موجّه الرسائل](../موجّه-الرسائل/): العائلة العامة التي ينتمي إليها هذا النمط.
- [التوزيع والتجميع](../التوزيع-والتجميع/): قائمة مستلمين للطلب الصادر، مجموعة مع [المُجمِّع](../المُجمِّع/) للردود.
- [المُقسِّم](../المُقسِّم/): يرسل أجزاء مختلفة من رسالة إلى أماكن مختلفة، بينما ترسل قائمة المستلمين الرسالة كاملة إلى عدة أماكن.
- [قسيمة التوجيه](../قسيمة-التوجيه/): ترسل رسالة إلى عدة وجهات بالتسلسل بدلًا من التوازي.
- [المستقبِل متساوي القوى](../المستقبِل-متساوي-القوى/): يجعل التسليمات المكررة الحتمية من التوزيع غير ضارة.

## المراجع وقراءات إضافية

- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*، Addison-Wesley، 2003. نمط «Recipient List». <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe وBobby Woolf، «Recipient List»، موقع Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/RecipientList.html>
- توثيق Apache Camel، «Recipient List». <https://camel.apache.org/components/latest/eips/recipientList-eip.html>
- مرجع Spring Integration، «Router Implementations» (يتضمن موجّه قائمة المستلمين). <https://docs.spring.io/spring-integration/reference/router/implementations.html>
- Claus Ibsen وJonathan Anstey، *Camel in Action*، الطبعة الثانية، Manning، 2018. يغطي قائمة المستلمين بجانب أنماط التوجيه الأخرى في Camel. <https://www.manning.com/books/camel-in-action-second-edition>
- Microsoft، «Publisher-Subscriber pattern»، Azure Architecture Center. مفيد للمقابلة مع الترشيح على جانب المستقبِل. <https://learn.microsoft.com/en-us/azure/architecture/patterns/publisher-subscriber>
- RabbitMQ، درس «Publish/Subscribe» (JavaScript). يبيّن بديل البث بمبادلات fanout. <https://www.rabbitmq.com/tutorials/tutorial-three-javascript>
- ويكيبيديا، «Enterprise Integration Patterns». <https://en.wikipedia.org/wiki/Enterprise_Integration_Patterns>
