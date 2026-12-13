---
title: المُطبِّع
slug: المُطبِّع
category: enterprise-integration
kind: pattern
summary: وجّه كل رسالة واردة إلى مترجم يُختار بصيغتها، حتى تغادر الرسائل المتكافئة دلاليًا التي تصل بأشكال مختلفة كلها بصيغة مشتركة واحدة.
aliases:
  - المُطبِّع
  - Normalizer
tags:
  - messaging
  - message-transformation
  - data-formats
  - integration
related:
  - مترجم-الرسائل
  - نموذج-البيانات-القياسي
  - الموجّه-القائم-على-المحتوى
  - مؤشر-التنسيق
  - قناة-نوع-البيانات
  - قناة-الرسائل-غير-الصالحة
  - طبقة-مكافحة-الفساد
  - القارئ-المتسامح
---
# المُطبِّع

## ملخص

يقبل المُطبِّع رسائل تعني الشيء نفسه لكنها تصل بصيغ مختلفة، ويكشف أي صيغة تستخدم كلٌّ منها، ويسلّمها إلى المترجم المطابق. وينتج كل مترجم صيغة الخرج نفسها، فيرى كل شيء لاحقًا شكلًا واحدًا. وهو [الموجّه القائم على المحتوى](../الموجّه-القائم-على-المحتوى/) متبوعًا بمجموعة من [مترجم الرسائل](../مترجم-الرسائل/)، محزومة مكوّنًا واحدًا.

## الغرض

تمكين نظام من تلقي النوع نفسه من رسائل العمل من مصادر كثيرة، لكلٍّ صيغته، بينما يتعامل باقي النظام مع صيغة واحدة بالضبط.

## المشكلة

تأمّل شركة لوجستيات تتتبع الطرود المشحونة عبر عدة ناقلين. يدفع كل ناقل تحديثات التتبع إلى نقطة نهاية [خطاف ويب](https://en.wikipedia.org/wiki/Webhook)، ويتحدث كلٌّ لهجته:

- يرسل الناقل A صيغة JSON بـ`trackingNumber`، وطابع زمني [ISO 8601](https://en.wikipedia.org/wiki/ISO_8601)، ورموز حالة مثل `"OUT_FOR_DELIVERY"`.
- يرسل الناقل B صيغة JSON بـ`awb` (بوليصة الشحن الجوي)، وطابع زمني Unix بالثواني، ورموز حالة رقمية حيث `30` تعني «في الطريق».
- يرفع الناقل C، شريك إقليمي أقدم، أسطر نص مفصولة بفاصلة منقوطة بصيغة تاريخ محلية وعمود حالة نصي حر.

تصف الثلاثة كلها الحدث نفسه: «وصل الطرد X إلى الحالة Y في الوقت Z، في الموقع L». ومع ذلك إن تدفقت كل صيغة مباشرة إلى خدمة التتبع، وخدمة إشعارات العملاء، وخط تحليلات التوصيل، ينمو لكل من أولئك المستهلكين ثلاثة فروع تحليل. وإضافة ناقل رابع تعني تغييرها كلها. والأسوأ، تنجرف الفروع متباعدة: تربط التحليلات رمز الناقل B `35` بـ«متأخر» بينما تعامله الإشعارات «في الطريق»، فيحصل العملاء على رسائل بريد تناقض لوحة المعلومات.

ما تريده مكان واحد يصبح فيه «تحديث تتبع من ناقل بأي صيغة» «حدث تتبع بصيغتنا».

## السياق والقوى المؤثرة

- **المصادر خارج تحكمك.** للشركاء، والأنظمة المستحوذ عليها، والمورّدين كلٌّ صيغه ولن يغيروها من أجلك.
- **المعنى مشترك، والصياغة ليست كذلك.** تحمل الرسائل حقائق العمل نفسها، فتمثيل مشترك ممكن.
- **ينبغي ألا يعرف المستهلكون المصادر.** المستهلك الذي يجب أن يتعرف على كل صيغة مصدر يقرن نفسه بكل شريك.
- **تصل مصادر جديدة مع الوقت.** ينبغي أن تكون إضافة واحد تغييرًا محليًا.
- **كشف الصيغة ليس تافهًا دائمًا.** أحيانًا تعرّف ترويسة، أو نقطة نهاية، أو قناة الصيغة؛ وأحيانًا يجب أن تشم المحتوى.
- **يجب أن يذهب المُدخل غير المتعرَّف عليه إلى مكان ما.** إسقاط رسالة بصمت أو تحليلها نصفيًا أسوأ من رفضها بصوت عالٍ.

## الحل

ضع مُطبِّعًا عند نقطة الدخول لهذا النوع من الرسائل. له جزآن يعملان معًا:

- **كاشف الصيغة (الموجّه)**: يفحص كل رسالة واردة ويقرر بأي صيغة هي. وقد يستخدم ترويسة مثل [مؤشر التنسيق](../مؤشر-التنسيق/)، أو القناة أو نقطة النهاية التي وصلت عليها الرسالة، أو المحتوى نفسه (عنصر جذر، أو اسم حقل، أو بادئة سحرية).
- **المترجمات**: واحد لكل صيغة مصدر، يحوّل كلٌّ تلك الصيغة إلى صيغة الخرج المشتركة. ويعرف كل مترجم لهجة واحدة بالضبط.

كل ما تنتجه المترجمات يذهب إلى قناة خرج واحدة. والرسائل التي لا يستطيع الكاشف تصنيفها، أو لا يستطيع مترجم تحليلها، تذهب إلى [قناة الرسائل غير الصالحة](../قناة-الرسائل-غير-الصالحة/) للفحص.

صيغة الخرج عادةً رسالة [نموذج البيانات القياسي](../نموذج-البيانات-القياسي/)، وإن لم يلزم ذلك. والتمييز مهم: النموذج القانوني صيغة الهدف المتفق عليها المشتركة عبر تكاملات كثيرة، بينما المُطبِّع الآلية التي تحوّل متغيرات كثيرة لنوع رسالة واحد إلى صيغة واحدة. وتستطيع التطبيع إلى صيغة خاصة بمستهلك واحد.

قارن الجيران. يحوّل مترجم الرسائل العادي صيغة معروفة واحدة إلى أخرى. ويختار الموجّه القائم على المحتوى وجهة دون تغيير الرسالة. ويجمعهما المُطبِّع، وسمته المميزة الشكل من كثير إلى واحد: صيغ دخل كثيرة، وصيغة خرج واحدة، لنوع رسالة واحد.

## البنية

```mermaid
flowchart LR
    IN[Incoming tracking updates] --> D{Format detector}
    D -->|carrier A JSON| TA[Translator A]
    D -->|carrier B JSON| TB[Translator B]
    D -->|carrier C text| TC[Translator C]
    D -->|unknown| INV[Invalid message channel]
    TA --> OUT[Normalized TrackingEvent channel]
    TB --> OUT
    TC --> OUT
```

يقع الكاشف أمام المترجمات ولا يغيّر رسالة أبدًا؛ بل يصنّف فقط. ويعالج كل مترجم مصدرًا واحدًا ويصدر الصيغة المشتركة. ويشترك المستهلكون اللاحقون في قناة الخرج الواحدة ولا يرون أبدًا رسالة خاصة بناقل. وإضافة ناقل تعني إضافة مترجم واحد وقاعدة كشف واحدة.

## مثال

يعالج مُطبِّع TypeScript هذا صيغ الناقلين الثلاث من المشكلة. وتستخدم قواعد الكشف ترويسة مصدر خطاف الويب حين تكون حاضرة وتعود إلى شم المحتوى. وكل مترجم كائن صغير بفحص `canHandle` ودالة `translate`، فإضافة ناقل مسألة إضافة إدخال إلى القائمة.

```typescript
export type TrackingStatus = "label-created" | "in-transit" | "out-for-delivery" | "delivered" | "exception";

export interface TrackingEvent {
  carrier: "carrier-a" | "carrier-b" | "carrier-c";
  trackingNumber: string;
  status: TrackingStatus;
  occurredAt: string; // ISO 8601, UTC
  location?: string;
}

export interface RawMessage {
  headers: Record<string, string | undefined>;
  body: string;
}

interface FormatTranslator {
  readonly name: TrackingEvent["carrier"];
  canHandle(message: RawMessage): boolean;
  translate(message: RawMessage): TrackingEvent[];
}

class UnparseableMessageError extends Error {}

const carrierA: FormatTranslator = {
  name: "carrier-a",
  canHandle: (m) => m.headers["x-source"] === "carrier-a" || m.body.includes('"trackingNumber"'),
  translate(m) {
    const data = JSON.parse(m.body) as { trackingNumber: string; status: string; timestamp: string; city?: string };
    const statuses: Record<string, TrackingStatus> = {
      LABEL_CREATED: "label-created",
      IN_TRANSIT: "in-transit",
      OUT_FOR_DELIVERY: "out-for-delivery",
      DELIVERED: "delivered",
    };
    return [{
      carrier: "carrier-a",
      trackingNumber: data.trackingNumber,
      status: statuses[data.status] ?? "exception",
      occurredAt: new Date(data.timestamp).toISOString(),
      location: data.city,
    }];
  },
};

const carrierB: FormatTranslator = {
  name: "carrier-b",
  canHandle: (m) => m.headers["x-source"] === "carrier-b" || m.body.includes('"awb"'),
  translate(m) {
    const data = JSON.parse(m.body) as { awb: string; code: number; ts: number; hub?: string };
    const status: TrackingStatus =
      data.code === 10 ? "label-created"
      : data.code === 30 ? "in-transit"
      : data.code === 40 ? "out-for-delivery"
      : data.code === 50 ? "delivered"
      : "exception";
    return [{
      carrier: "carrier-b",
      trackingNumber: data.awb,
      status,
      occurredAt: new Date(data.ts * 1000).toISOString(),
      location: data.hub,
    }];
  },
};

const carrierC: FormatTranslator = {
  name: "carrier-c",
  canHandle: (m) => m.headers["x-source"] === "carrier-c" || /^[A-Z0-9]+;\d{2}\.\d{2}\.\d{4}/.test(m.body),
  translate(m) {
    // One update per line: TRACKING;DD.MM.YYYY HH:MM;STATUS TEXT;DEPOT
    return m.body.trim().split("\n").map((line) => {
      const [trackingNumber, when, statusText, depot] = line.split(";");
      const match = /^(\d{2})\.(\d{2})\.(\d{4}) (\d{2}):(\d{2})$/.exec(when ?? "");
      if (!trackingNumber || !match || !statusText) throw new UnparseableMessageError(`Bad line: ${line}`);
      const [, dd, mm, yyyy, hh, min] = match;
      const text = statusText.toLowerCase();
      const status: TrackingStatus =
        text.includes("zugestellt") || text.includes("delivered") ? "delivered"
        : text.includes("zustellung") ? "out-for-delivery"
        : text.includes("transit") ? "in-transit"
        : "exception";
      return {
        carrier: "carrier-c" as const,
        trackingNumber,
        status,
        occurredAt: new Date(Date.UTC(+yyyy, +mm - 1, +dd, +hh, +min)).toISOString(),
        location: depot?.trim() || undefined,
      };
    });
  },
};

export class TrackingNormalizer {
  constructor(
    private readonly translators: readonly FormatTranslator[],
    private readonly publish: (event: TrackingEvent) => Promise<void>,
    private readonly reject: (message: RawMessage, reason: string) => Promise<void>,
  ) {}

  async handle(message: RawMessage): Promise<void> {
    const translator = this.translators.find((t) => t.canHandle(message));
    if (!translator) {
      await this.reject(message, "unrecognized format");
      return;
    }
    let events: TrackingEvent[];
    try {
      events = translator.translate(message);
    } catch (error) {
      await this.reject(message, `${translator.name}: ${(error as Error).message}`);
      return;
    }
    for (const event of events) await this.publish(event);
  }
}
```

توصيله يأخذ قائمة المترجمات وقناتين:

```typescript
const normalizer = new TrackingNormalizer(
  [carrierA, carrierB, carrierC],
  (event) => broker.send("tracking.events", JSON.stringify(event)),
  (message, reason) => broker.send("tracking.invalid", JSON.stringify({ reason, message })),
);

await normalizer.handle({
  headers: { "x-source": "carrier-b" },
  body: '{"awb":"7781200045","code":30,"ts":1765440000,"hub":"Leipzig"}',
});

declare const broker: { send(channel: string, body: string): Promise<void> };
```

لاحظ أن ترويسة المصدر تفوز على الشم. شم المحتوى احتياطي، وترتيب القائمة مهم حين قد يطابق شامّان. ويبيّن مترجم الناقل C أيضًا أن المُطبِّع قد يقسم دخلًا واحدًا إلى عدة رسائل خرج، وهذا شائع مع صيغ الدفعات. (تُعامل الطوابع الزمنية المحلية للناقل C هنا UTC للإيجاز؛ وسيطبّق مترجم حقيقي المنطقة الزمنية للشريك.)

## متى تستخدمه

- حين ترسل عدة مصادر النوع نفسه من رسائل العمل بصيغ مختلفة، ولا تستطيع جعلها تتفق.
- حين تكامل شركاء، أو شركات مستحوذ عليها، أو منتجات مورّدين، ويظهر جدد مع الوقت.
- حين كان عدة مستهلكين سيحلل كلٌّ كل صيغة مصدر.
- حين تتبنى [نموذج البيانات القياسي](../نموذج-البيانات-القياسي/) وتحتاج مكانًا لتحويل الصيغ القديمة إليه.
- حين تحتاج مكانًا واحدًا لفرض دلالات متسقة، مثل ربط رموز الحالة أو المناطق الزمنية بشكل متطابق للجميع.

## متى لا تستخدمه

- حين توجد صيغة مصدر واحدة فقط. فـ[مترجم الرسائل](../مترجم-الرسائل/) واحد يكفي.
- حين لا تكون الرسائل متكافئة دلاليًا. فإجبار طلب وفاتورة على مخطط واحد ينتج نوع اتحاد مبهمًا لا يساعد أحدًا. استخدم قنوات منفصلة و[قناة نوع البيانات](../قناة-نوع-البيانات/) لكل نوع.
- حين تختلف المصادر فقط في حقول اختيارية يستطيع [القارئ المتسامح](../القارئ-المتسامح/) تجاهلها.
- حين يحتاج المستهلكون فعلًا تفاصيل خاصة بالمصدر ستتجاهلها الصيغة المشتركة، مثل حقول تشخيص مملوكة لناقل. فطبّع النواة المشتركة ومرّر الأصل، أو دع ذلك المستهلك يقرأ التغذية الخام.
- حين يكون لكل مصدر قناته مسبقًا وتتحكم في الطرفين. فمترجم على كل قناة أبسط من موجّه إضافة إلى مترجمات.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يرى المستهلكون صيغة واحدة ويبقون غير مدركين للمصادر | قد تفقد الصيغة المشتركة تفاصيل خاصة بالمصدر |
| إضافة مصدر تغيير محلي: مترجم واحد، وقاعدة واحدة | قد يُخطئ شم المحتوى تصنيف الرسائل حين تتشابه الصيغ |
| مكان واحد لفرض الربط الدلالي (الرموز، والوحدات، والمناطق الزمنية) | يصبح عنق زجاجة ونقطة تنسيق إن حرّره كل فريق |
| يُخفق المُدخل غير المتعرَّف عليه بوضوح في مكان واحد | قد تخفي المترجمات التي تربط القيم المجهولة بصمت بقيم افتراضية مشكلات جودة البيانات |
| سهل الاختبار: كل مترجم دالة نقية بمدخلات نموذجية | تتموج التغييرات في الصيغة المشتركة عبر كل مترجم |

التوتر المحوري بين التوحيد والأمانة. كلما طبّعت بعدوانية أكبر، صار المستهلكون أبسط، وتجاهلت فروقًا دقيقة أكثر من المصدر. اختر صيغة الخرج بما يحتاجه المستهلكون فعلًا، واحتفظ بنسخة خام من الأصل (أو مرجع إليه) للتشخيص، ووجّه أي شيء لا تستطيع ربطه بثقة إلى حالة استثناء صريحة أو القناة غير الصالحة بدلًا من التخمين.

## ملاحظات التنفيذ

- **فضّل تعريف الصيغة الصريح.** نقاط النهاية المنفصلة لكل مصدر، أو ترويسة مصدر، أو [مؤشر التنسيق](../مؤشر-التنسيق/) تتفوق على شم المحتوى. لا تشم إلا احتياطيًا، واجعل القواعد متنافية.
- **أبقِ المترجمات نقية.** المترجم الذي يحوّل البيانات فقط سهل الاختبار وحدويًا برسائل نموذجية مسجلة من كل مصدر. خزّن تلك العينات في المستودع بيانات اختبار.
- **عُدّ القيم المجهولة.** ربط رمز حالة غير متعرَّف عليه بـ`"exception"` معقول، لكن أصدر مقياسًا حين يحدث ذلك، وإلا سيمر رمز جديد لشريك دون ملاحظة أشهرًا.
- **حافظ على المصدر.** احمل اسم المصدر ومعرّف الرسالة الأصلي في الخرج المطبّع حتى يستطيع موظفو الدعم تتبع حدث غريب عائدًا إلى دخله الخام.
- **طبّع عند الحافة.** ضع المُطبِّع أقرب ما يمكن إلى نقطة الدخول، بروح [طبقة مكافحة الفساد](../طبقة-مكافحة-الفساد/) نفسها، حتى لا تتسرب الصيغ الأجنبية إلى الداخل أبدًا.
- **أعطِ الخرج إصدارًا.** حين تتغير الصيغة المشتركة، انشر الإصدار الجديد بجانب القديم حتى يهاجر المستهلكون.

## استخدامات معروفة

- يوثّق Apache Camel الـNormalizer EIP موجّهًا قائمًا على المحتوى مجموعًا مع مترجمات رسائل، مستخدمًا لبنات التوجيه والتحويل لديه.
- تنفذ منصات التكامل مثل MuleSoft Anypoint، وAzure Logic Apps، وSpring Integration التطبيع عادةً خطوة توجيه متبوعة بمحوّلات لكل صيغة.
- تطبّع بوابات التبادل الإلكتروني للبيانات (EDI) روتينيًا مستندات الشركاء بصيغ مثل ANSI X12، وEDIFACT، والملفات المسطحة الخاصة بالشركاء إلى صيغة داخلية قبل تمريرها إلى أنظمة تخطيط موارد المؤسسات.
- تطبّع محاور المدفوعات والبنوك صيغ الرسائل القديمة إلى تمثيلات ISO 20022 أثناء برامج الترحيل.

## أنماط ذات صلة

- [مترجم الرسائل](../مترجم-الرسائل/): يحوّل صيغة إلى أخرى؛ ويحتوي المُطبِّع مترجمًا لكل صيغة مصدر.
- [الموجّه القائم على المحتوى](../الموجّه-القائم-على-المحتوى/): يختار وجهة بالمحتوى؛ وكاشف المُطبِّع واحد منها.
- [نموذج البيانات القياسي](../نموذج-البيانات-القياسي/): صيغة الهدف المشتركة التي ينتجها المُطبِّع كثيرًا.
- [مؤشر التنسيق](../مؤشر-التنسيق/): حقل أو ترويسة تخبر الكاشف بأي صيغة لديه، متجنبًا التخمين.
- [قناة نوع البيانات](../قناة-نوع-البيانات/): قناة لكل نوع رسالة؛ والتطبيع يحدث داخل نوع، لا عبر الأنواع.
- [قناة الرسائل غير الصالحة](../قناة-الرسائل-غير-الصالحة/): حيث تذهب الرسائل حين لا يقبلها أي مترجم.
- [طبقة مكافحة الفساد](../طبقة-مكافحة-الفساد/): حد في التصميم الموجه بالنطاق يترجم النماذج الأجنبية؛ والمُطبِّع كثيرًا تنفيذه على جانب المراسلة.
- [القارئ المتسامح](../القارئ-المتسامح/): يمتص التباينات الطفيفة بلا مترجم؛ استخدمه حين تختلف الصيغ قليلًا فقط.

## المراجع وقراءات إضافية

- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*، Addison-Wesley، 2003. يقدّم الفصل 8، «Message Transformation»، المُطبِّع.
- Gregor Hohpe وBobby Woolf، «Normalizer»، موقع Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/Normalizer.html>
- Gregor Hohpe وBobby Woolf، «Message Translator»، موقع Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageTranslator.html>
- توثيق Apache Camel، «Normalizer». <https://camel.apache.org/components/latest/eips/normalizer.html>
- توثيق مرجع Spring Integration، «Transformer». <https://docs.spring.io/spring-integration/reference/transformer.html>
- Eric Evans، *Domain-Driven Design: Tackling Complexity in the Heart of Software*، Addison-Wesley، 2003. يغطي الفصل 14 طبقة مكافحة الفساد.
- Martin Fowler، «TolerantReader»، martinfowler.com، 2011. <https://martinfowler.com/bliki/TolerantReader.html>
- ويكيبيديا، «Data mapping». <https://en.wikipedia.org/wiki/Data_mapping>
- ويكيبيديا، «Electronic Data Interchange». <https://en.wikipedia.org/wiki/Electronic_Data_Interchange>
