---
title: رسالة الاختبار
slug: رسالة-الاختبار
category: enterprise-integration
kind: pattern
summary: احقن رسائل معلّمة خصيصًا بنتائج متوقعة معروفة في تدفق رسائل حي، ثم افصل النتائج وافحصها لإثبات أن مكوّنًا لا يزال يعالج بشكل صحيح.
aliases:
  - رسالة الاختبار
  - رسالة المسبار
  - رسالة نبض القلب
  - Test Message
  - Probe Message
  - Heartbeat Message
tags:
  - messaging
  - system-management
  - monitoring
  - testing
related:
  - المراقبة-الاصطناعية
  - مراقبة-نقطة-نهاية-الصحة
  - اختبار-الدخان
  - الموجّه-القائم-على-المحتوى
  - ناقل-التحكم
  - منظّف-القناة
  - مرشح-الرسائل
  - عنوان-الرد
---
# رسالة الاختبار

## ملخص

رسالة الاختبار رسالة ترسلها إلى تكامل جارٍ عمدًا، بمُدخل اخترته وإجابة تعرفها مسبقًا. تسافر عبر المكوّن كأي رسالة أخرى، وتُعلَّم حتى يمكن تمييزها عن الحركة الحقيقية، وتُسحب من تدفق الخرج وتُقارن بالنتيجة المتوقعة. فإن كانت الإجابة خاطئة أو لم تصل أبدًا، تعرف أن المكوّن معطل رغم أنه لا يزال يبدو حيًا.

## أسماء أخرى

رسالة المسبار (Probe Message). وتقول بعض الفرق رسالة نبض القلب (Heartbeat Message)، وإن كان نبض القلب الحقيقي لا يثبت إلا الحياة، بينما تفحص رسالة الاختبار النتيجة.

## الغرض

كشف المكوّنات التي تعمل لكنها تنتج نتائج خاطئة، بتمرين مسار معالجتها الحقيقي بمدخلات معروفة والتحقق من المخرجات، باستمرار وفي الإنتاج.

## المشكلة

تأمّل تاجر تجزئة إلكترونيًا يتضمن تدفق طلباته مكوّن حساب ضريبة. تصل الطلبات على `orders.priced`، ويستهلكها مكوّن الضريبة، ويستدعي مزوّد أسعار ضريبة خارجيًا، ويضيف أسطر الضريبة، وينشر إلى `orders.taxed`. وتُظهر المراقبة أن العملية تعمل، والمعالج طبيعي، وعمق الطابور قرب الصفر، ونقطة نهاية الصحة تعيد `200 OK`.

ثم تلاحظ المالية أنه في الساعات التسع الأخيرة، فُرضت على كل طلب مشحون إلى كولورادو ضريبة صفرية. فقد غيّر المزوّد صيغة استجابته لولاية واحدة، وعامل المكوّن الحقل المجهول بهدوء على أنه «لا ضريبة». لا استثناء، ولا انهيار، ولا متأخرات. وكل إشارة تشغيلية قالت إن النظام سليم.

لا تستطيع فحوص الحياة التقاط هذا النوع من الإخفاق. قد تكون العملية حية، ومتصلة، وتصرّف طابورها، ومخطئة. وتستطيع إضافة تأكيدات داخل المكوّن، لكنك لا تعرف مسبقًا كيف يبدو الخطأ، وقد لا يملك المكوّن المعلومات للحكم على خرجه. ما تحتاجه راصد خارجي يسأل المكوّن سؤالًا معروف الإجابة ويفحص الرد.

## السياق والقوى المؤثرة

- **الصحة أكثر من الحياة.** «هل العملية تعمل؟» و«هل تحسب نتائج صحيحة؟» سؤالان مختلفان، والإخفاقات المهمة كثيرًا ما تجيب عنهما بشكل مختلف.
- **يجب تمرين المسار الحقيقي.** اختبار نسخة من المكوّن في بيئة تجهيز لا يثبت أن نسخة الإنتاج، بتهيئتها الحقيقية وتبعياتها الحقيقية، صحيحة.
- **يجب ألا تتسرب حركة الاختبار.** طلب اختبار يصل إلى المستودع، أو نظام الفواتير، أو خدمة بريد العملاء يسبب ضررًا حقيقيًا.
- **التعليم يحتاج تعاونًا.** فصل رسائل الاختبار عن الحقيقية سهل بترويسة وصعب إن اضطررت إلى ترميز العلامة داخل حقول العمل.
- **يجب أن تكون النتائج المتوقعة مستقرة.** إن تغيرت الإجابة الصحيحة كل أسبوع (أسعار الضريبة، والأسعار، وأسعار الصرف)، يحتاج المتحقق أن يعرف، وإلا يثير إنذارات كاذبة.
- **التكرار يكلّف مالًا.** رسائل اختبار أكثر تكشف المشكلات أسرع لكنها تضيف حملًا، وربما رسومًا لخدمات الطرف الثالث، وضجيجًا في تقارير العمل.

## الحل

يصف Hohpe وWoolf أربعة أجزاء متعاونة:

- **مولّد بيانات الاختبار.** ينشئ مدخلات الاختبار. وقد تكون ثابتة، أو مقروءة من ملف، أو مولدة، ما دامت النتيجة المتوقعة معروفة لكلٍّ منها.
- **حاقن رسائل الاختبار.** يُدرج رسائل الاختبار في التدفق العادي إلى المكوّن ويعلّمها، مثاليًا بترويسة مثل `x-test-message: true`، حتى يمكن التعرف عليها لاحقًا. وإن لم تستطع إضافة ترويسات، تستطيع استخدام قيمة عمل محجوزة (معرّف عميل خاص)، لكن ذلك يُثقل حقل عمل وينبغي أن يكون الملاذ الأخير.
- **فاصل رسائل الاختبار.** يسحب نتائج الاختبار من تدفق خرج المكوّن، عادةً بـ[الموجّه القائم على المحتوى](../الموجّه-القائم-على-المحتوى/)، ويرسلها إلى قناة خرج اختبار حتى لا تصل أبدًا إلى المستهلكين الحقيقيين. وإن دعم المكوّن [عنوان الرد](../عنوان-الرد/)، يستطيع الحاقن تسمية قناة خرج الاختبار مباشرة وتخطي الفاصل.
- **متحقق بيانات الاختبار.** يقارن كل نتيجة بالنتيجة المتوقعة، ويعلّم عدم التطابق والردود المفقودة، ويبلّغ عبر [ناقل التحكم](../ناقل-التحكم/) أو نظام التنبيه لديك.

لا يعرف المكوّن قيد الاختبار أنه يُختبر، وهذه الغاية: يثبت الاختبار سلوك الإنتاج، لا نمط اختبار.

يختلف هذا عن [المراقبة الاصطناعية](../المراقبة-الاصطناعية/)، الذي يحاكي مستخدمًا من خارج النظام، عادةً عبر نقاط نهاية HTTP عامة، للتحقق من أن رحلة مستخدم تعمل من طرف إلى طرف. فرسالة الاختبار تستهدف مكوّن مراسلة واحدًا من داخل التكامل، وتفحص حسابًا محددًا. ويختلف أيضًا عن [مراقبة نقطة نهاية الصحة](../مراقبة-نقطة-نهاية-الصحة/)، حيث يبلّغ المكوّن عن نفسه، وعن [اختبار الدخان](../اختبار-الدخان/)، الذي يعمل مرة بعد نشر لا باستمرار.

## البنية

```mermaid
flowchart LR
    Gen[Test data generator] --> Inj[Test message injector]
    App[Order pricing] --> Inj
    Inj --> In[(orders.priced)]
    In --> Tax[Tax component]
    Tax --> Out[(orders.taxed raw)]
    Out --> Sep{Test message separator}
    Sep -->|real| Down[Fulfillment]
    Sep -->|test| TOut[(tests.tax.results)]
    TOut --> Ver[Test data verifier]
    Gen -. expected results .-> Ver
    Ver --> Alert[Alerts via control bus]
```

تتشارك الطلبات الحقيقية وطلبات الاختبار قناة الدخل نفسها والمكوّن نفسه. ويقسم الفاصل الخرج بعلامة الاختبار. ويتلقى المتحقق نتائج الاختبار والنتائج المتوقعة من المولّد، ويثير تنبيهًا لعدم التطابق أو لرسائل اختبار لم تعد أبدًا.

## مثال

مكوّن الضريبة دون تغيير. والمولّد، والحاقن، والفاصل، والمتحقق شيفرة على جانب التطبيق تملكها العمليات.

```typescript
export interface OrderMessage {
  messageId: string;
  headers: Record<string, string>;
  body: {
    orderId: string;
    shipToState: string;
    lines: { sku: string; amountCents: number }[];
    taxCents?: number;
  };
}

export interface Broker {
  send(channel: string, message: OrderMessage): Promise<void>;
  subscribe(channel: string, handler: (message: OrderMessage) => Promise<void>): void;
}

export const TEST_HEADER = "x-test-message";

interface TestCase {
  name: string;
  shipToState: string;
  lines: { sku: string; amountCents: number }[];
  expectedTaxCents: number;
}

// Kept in version control and reviewed when tax rates change.
const TAX_TEST_CASES: TestCase[] = [
  { name: "colorado-basic", shipToState: "CO", lines: [{ sku: "TEST-BOOK", amountCents: 10_000 }], expectedTaxCents: 290 },
  { name: "oregon-no-sales-tax", shipToState: "OR", lines: [{ sku: "TEST-BOOK", amountCents: 10_000 }], expectedTaxCents: 0 },
  { name: "texas-two-lines", shipToState: "TX", lines: [
    { sku: "TEST-LAMP", amountCents: 4_000 },
    { sku: "TEST-BULB", amountCents: 1_000 },
  ], expectedTaxCents: 313 },
];
```

يتشارك الحاقن والمتحقق جدولًا بالاختبارات المعلقة حتى يستطيع المتحقق الإبلاغ عن الإجابات الخاطئة والمفقودة معًا.

```typescript
export interface TestReporter {
  passed(testName: string, latencyMs: number): void;
  failed(testName: string, reason: string): void;
}

export class TaxTestMessageMonitor {
  private readonly outstanding = new Map<string, { testCase: TestCase; sentAt: number }>();

  constructor(
    private readonly broker: Broker,
    private readonly reporter: TestReporter,
    private readonly timeoutMs: number,
    private readonly now: () => number = Date.now,
  ) {}

  // Injector: tag the message and remember what we expect.
  async injectAll(): Promise<void> {
    for (const testCase of TAX_TEST_CASES) {
      const orderId = `test-${testCase.name}-${crypto.randomUUID()}`;
      this.outstanding.set(orderId, { testCase, sentAt: this.now() });
      await this.broker.send("orders.priced", {
        messageId: crypto.randomUUID(),
        headers: { [TEST_HEADER]: "true", "x-test-case": testCase.name },
        body: { orderId, shipToState: testCase.shipToState, lines: testCase.lines },
      });
    }
  }

  // Verifier: called for each message on the test output channel.
  async verify(result: OrderMessage): Promise<void> {
    const entry = this.outstanding.get(result.body.orderId);
    if (!entry) return; // a result from an earlier run that already timed out
    this.outstanding.delete(result.body.orderId);

    const { testCase, sentAt } = entry;
    if (result.body.taxCents === testCase.expectedTaxCents) {
      this.reporter.passed(testCase.name, this.now() - sentAt);
    } else {
      this.reporter.failed(
        testCase.name,
        `expected tax ${testCase.expectedTaxCents}, got ${result.body.taxCents ?? "none"}`,
      );
    }
  }

  // Missing results are failures too.
  sweepTimeouts(): void {
    for (const [orderId, { testCase, sentAt }] of this.outstanding) {
      if (this.now() - sentAt > this.timeoutMs) {
        this.outstanding.delete(orderId);
        this.reporter.failed(testCase.name, `no result within ${this.timeoutMs} ms`);
      }
    }
  }
}

// Separator: a content-based router on the component's output.
export function startSeparator(broker: Broker): void {
  broker.subscribe("orders.taxed.raw", async (message) => {
    const target = message.headers[TEST_HEADER] === "true" ? "tests.tax.results" : "orders.taxed";
    await broker.send(target, message);
  });
}
```

يشغّل الاستخدام المسبار كل خمس دقائق وينبّه عند الإخفاق.

```typescript
declare const broker: Broker;
declare function pageOnCall(summary: string): void;

const monitor = new TaxTestMessageMonitor(
  broker,
  {
    passed: (name, ms) => console.info(`tax probe ${name} ok in ${ms} ms`),
    failed: (name, reason) => pageOnCall(`Tax component probe ${name} failed: ${reason}`),
  },
  60_000,
);

startSeparator(broker);
broker.subscribe("tests.tax.results", (message) => monitor.verify(message));

setInterval(() => {
  monitor.sweepTimeouts();
  void monitor.injectAll();
}, 5 * 60_000);
```

مع هذا، كان إخفاق كولورادو من قسم المشكلة سيستدعي أحدًا خلال دقائق بدلًا من أن تجده المالية بعد تسع ساعات. وتبدأ وحدات SKU للاختبار بـ`TEST-`، ما يعطي الأنظمة اللاحقة خط دفاع ثانيًا إن أفلتت رسالة اختبار يومًا من الفاصل.

## متى تستخدمه

- حين يستطيع مكوّن الإخفاق بإنتاج خرج خاطئ مع بقائه عاملًا، ومتصلًا، وسريعًا.
- حين يعتمد المكوّن على خدمات خارجية أو بيانات مرجعية قد يتغير سلوكها من تحتك، مثل جداول الأسعار أو واجهات الشركاء البرمجية.
- حين تحتاج الثقة في نسخة الإنتاج تحديدًا، بما في ذلك تهيئتها وبيانات اعتمادها.
- حين تكون الحركة الحقيقية متفرقة، فقد يمر إخفاق دون ملاحظة ساعات إن انتظرت رسالة حقيقية.
- حين تريد مقياسًا موضوعيًا مستمرًا للصحة تبلّغ عنه مقابل هدف مستوى خدمة.

## متى لا تستخدمه

- حين لا تستطيع بموثوقية إبقاء نتائج الاختبار بعيدة عن المستهلكين الحقيقيين. فطلب اختبار يُشحن أسوأ من لا اختبار.
- حين يكون للمكوّن آثار جانبية لا يمكن كبتها أو عكسها، مثل خصم بطاقة أو تقديم تقرير تنظيمي، ولا يوجد نمط صندوق رمل لبيانات الاختبار.
- حين لا يمكن معرفة النتائج المتوقعة مسبقًا، أو تتغير كثيرًا لدرجة أن المتحقق سيبلّغ في الغالب عن قِدمه هو.
- حين تكفي إشارة حياة، مثل مُرحِّل عديم الحالة نمط إخفاقه الوحيد «متعطل».
- حين يكون لكل مسبار كلفة حقيقية، مثل استدعاء طرف ثالث مدفوع، ولا يبرره الخطر. فاستطلع أقل أو استخدم فحصًا أرخص.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يكشف إخفاقات الصحة الصامتة التي تفوّتها فحوص الصحة | قد تتسرب حركة الاختبار إلى أنظمة العمل إن أخفق الفصل |
| يمرّن مسار الإنتاج الحقيقي وتبعياته | يحتاج نتائج متوقعة مُصانة تواكب تغييرات قواعد العمل |
| يعمل دون تغيير المكوّن قيد الاختبار | يضيف حملًا وربما كلف طرف ثالث |
| يعطي بيانات التأخير أثرًا جانبيًا | يلوّث مقاييس العمل ما لم تستبعد التقارير بيانات الاختبار |
| زمن الكشف محدود بتكرار المسبار، لا بالحركة الحقيقية | يتطلب ترويسة أو علامة تنجو من معالجة المكوّن |

التوتر المحوري بين الواقعية والأمان. كلما أشبهت رسالة الاختبار الحركة الحقيقية، أثبتت أكثر، وزاد احتمال أن تسبب آثارًا حقيقية في مكان ما لاحقًا. ادفع الفاصل أقرب ما يمكن إلى المكوّن، واستخدم ترويسة بدلًا من حقل عمل، واستخدم بيانات مزيفة بوضوح (وحدات SKU محجوزة، وحسابات عملاء اختبار)، وعامل أي رسالة اختبار تُرى في نظام عمل حادثة إنتاج.

## ملاحظات التنفيذ

- **تأكد من نجاة العلامة.** تبني مكوّنات كثيرة رسالة خرج جديدة بدلًا من تعديل الدخل. فتأكد أنها تنسخ الترويسات، أو علّم عبر حقل تمرره.
- **أعطِ النتائج المتوقعة إصدارات.** احتفظ بحالات الاختبار في التحكم بالإصدارات بجانب القواعد التي تفحصها، وحدّثها في التغيير نفسه الذي يحدّث القواعد.
- **استبعد بيانات الاختبار من التقارير.** رشّح بالعلامة أو بالمعرّفات المحجوزة في التحليلات، والفوترة، و[مخزن الرسائل](../مخزن-الرسائل/).
- **نظّف بعد الإخفاقات.** إن أخفق الفاصل، قد تتراكم رسائل الاختبار على القناة الخاطئة. فيستطيع [منظّف القناة](../منظّف-القناة/) أو [مرشح الرسائل](../مرشح-الرسائل/) على الجانب اللاحق مسحها أو حجبها.
- **أبلغ عن المفقودات منفصلةً عن عدم التطابق.** «لا رد» يشير إلى مكوّن عالق أو منهار؛ و«رد خاطئ» يشير إلى المنطق أو البيانات.
- **اختبار المختبِر.** احقن نتيجة متوقعة خاطئة عمدًا في تشغيل تجهيز لتتأكد أن التنبيه يطلق فعلًا.

## استخدامات معروفة

- في *Enterprise Integration Patterns*، ترسل دراسة حالة إدارة الأنظمة دوريًا رسائل اختبار إلى مكتب الائتمان الخارجي للتحقق من أنه لا يزال يعمل بشكل صحيح.
- تشغّل كناريات Amazon CloudWatch Synthetics سكربتات وفق جدول لاستطلاع نقاط النهاية والواجهات البرمجية؛ وتستخدم الفرق نموذج الجدولة والتنبيه نفسه لقيادة مسابير المراسلة، وإن كان المنتج نفسه يستهدف نقاط نهاية HTTP.

## أنماط ذات صلة

- [المراقبة الاصطناعية](../المراقبة-الاصطناعية/): النظير من الخارج إلى الداخل لرحلة المستخدم؛ وتستطلع رسائل الاختبار مكوّنات مراسلة منفردة من الداخل.
- [مراقبة نقطة نهاية الصحة](../مراقبة-نقطة-نهاية-الصحة/): صحة يُبلَّغ عنها ذاتيًا، جيدة للحياة لكنها عمياء عن الإجابات الخاطئة.
- [اختبار الدخان](../اختبار-الدخان/): فحص لمرة واحدة بعد النشر، بينما تعمل رسائل الاختبار باستمرار.
- [الموجّه القائم على المحتوى](../الموجّه-القائم-على-المحتوى/): التنفيذ المعتاد لفاصل رسائل الاختبار.
- [ناقل التحكم](../ناقل-التحكم/): حيث تُبلَّغ نتائج المتحقق والتنبيهات.
- [عنوان الرد](../عنوان-الرد/): يتيح للحاقن توجيه ردود الاختبار مباشرة إلى المتحقق.
- [منظّف القناة](../منظّف-القناة/): ينظّف رسائل الاختبار الشاردة.
- [مرشح الرسائل](../مرشح-الرسائل/): حارس يُسقط رسائل الاختبار قبل المستهلكين الحساسين.

## المراجع وقراءات إضافية

- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*، Addison-Wesley، 2003. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe وBobby Woolf، «Test Message»، enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/TestMessage.html>
- Gregor Hohpe وBobby Woolf، «Loan Broker System Management»، enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/SystemManagementExample.html>
- Microsoft، «Health Endpoint Monitoring pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/health-endpoint-monitoring>
- Amazon Web Services، «Synthetic monitoring (canaries)»، دليل مستخدم Amazon CloudWatch. <https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/CloudWatch_Synthetics_Canaries.html>
- Betsy Beyer وChris Jones وJennifer Petoff وNiall Richard Murphy (محررون)، *Site Reliability Engineering*، O'Reilly، 2016، الفصل 6، «Monitoring Distributed Systems». <https://sre.google/sre-book/monitoring-distributed-systems/>
- Ham Vocke، «The Practical Test Pyramid»، martinfowler.com، 2018. <https://martinfowler.com/articles/practical-test-pyramid.html>
- ويكيبيديا، «Synthetic monitoring». <https://en.wikipedia.org/wiki/Synthetic_monitoring>
