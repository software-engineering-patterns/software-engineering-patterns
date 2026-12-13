---
title: حقن التبعيات
slug: حقن-التبعيات
category: object-oriented-design
kind: pattern
summary: امنح الكائن المتعاونين الذين يحتاجهم من الخارج، عادةً عبر مُنشئه، بدلًا من أن يتركه ينشئهم أو يبحث عنهم بنفسه.
aliases:
  - حقن التبعيات
  - حقن المُنشئ
  - Dependency Injection
  - DI
  - Constructor Injection
tags:
  - inversion-of-control
  - testability
  - composition
  - decoupling
related:
  - عكس-التحكم
  - محدّد-موقع-الخدمات
  - مبدأ-عكس-التبعية
  - الاستراتيجية
  - المصنع-المجرد
  - بديل-الاختبار
  - نقطة-الفصل
  - المفرد
---
# حقن التبعيات

## ملخص

حقن التبعيات (DI) يعني أن الكائن يتلقى الكائنات التي يعتمد عليها بدلًا من بنائها أو جلبها من متغير عام. والشكل الأكثر شيوعًا هو حقن المُنشئ: يسرد الصنف متعاونيه معاملاتٍ في المُنشئ، ويبني مكان واحد قرب نقطة دخول البرنامج مخطط الكائنات. ولا يتطلب حقن التبعيات إطار عمل؛ فالحاوية راحة اختيارية فوق المُنشئات العادية.

## أسماء أخرى

DI، وحقن المُنشئ (Constructor Injection) لشكله الأكثر شيوعًا. صاغ مارتن فاولر (Martin Fowler) الاسم في مقالته عام 2004 «Inversion of Control Containers and the Dependency Injection pattern»، واختاره تسمية أكثر تحديدًا من [عكس التحكم](../عكس-التحكم/).

## الغرض

فصل استخدام التبعية عن إنشائها وتهيئتها، بحيث لا يعتمد الصنف إلا على التجريدات التي يستدعيها، ويعيش قرار أي تطبيق يُستخدم في مكان واحد خارج الصنف.

## المشكلة

لدى خدمة فوترة الاشتراكات عندك `RenewalService` تحصّل الرسوم من العملاء الذين تتجدد خطتهم اليوم. فعلت النسخة الأولى كل شيء بنفسها:

```typescript
class RenewalService {
  private readonly db = new PostgresSubscriptions(process.env.DATABASE_URL!);
  private readonly payments = new StripeLikeClient(process.env.PAYMENTS_KEY!);
  private readonly mailer = new SmtpMailer("smtp.internal", 587);

  async renewDue(): Promise<void> {
    const due = await this.db.findDueOn(new Date());
    // charge each one, email a receipt
  }
}
```

تعمل إلى أن تحاول اختبارها. يحتاج اختبار وحدة لـ«البطاقة المرفوضة تضع الاشتراك في فترة سماح» إلى قاعدة بيانات حقيقية، وبيانات اعتماد دفع حقيقية، وخادم SMTP، ويعتمد على تاريخ اليوم. ولا تستطيع تشغيل المنطق نفسه على مزوّد دفع تجريبي في بيئة التجهيز دون تحرير الصنف. وحين يغيّر فريق المدفوعات المزوّد، يجب أن يتغير كل صنف كتب `new StripeLikeClient(...)`. ولا يستطيع أحد أن يعرف من الخارج ما تحتاجه `RenewalService`: فتبعياتها مدفونة في مُهيِّئات الحقول ومتغيرات البيئة.

يؤدي الصنف وظيفتين: سياسة التجديد، وتقرير كيف يُجمَّع العالم الذي يعمل فيه. والوظيفة الثانية هي المشكلة.

## السياق والقوى المؤثرة

- **ينبغي أن يكون منطق الأعمال قابلًا للاختبار دون بنية تحتية.** تحتاج الاختبارات السريعة إلى [بديل الاختبار](../بديل-الاختبار/) لقواعد البيانات والساعات وبوابات الدفع والبريد.
- **تختلف التطبيقات باختلاف البيئة.** الإنتاج والتجهيز والتطوير المحلي والاختبارات يريد كلٌّ منها مزوّدي دفع ومخازن وساعات مختلفة.
- **ينبغي أن تكون التبعيات مرئية.** ينبغي أن يرى القارئ والمراجع والمترجم جميعًا ما يحتاجه الصنف.
- **مخططات الكائنات تتعمق.** معالج يحتاج إلى خدمة تحتاج إلى مستودع يحتاج إلى مجمّع. ويجب أن يبني أحدٌ كل ذلك، مرة واحدة، بالترتيب الصحيح، وبالأعمار الصحيحة.
- **الأعمار تختلف.** يُشارَك مجمّع الاتصالات طوال العملية، وتعيش وحدة العمل لطلب واحد، ويُنشأ كائن القيمة مع كل استدعاء.
- **التوصيل شيفرة متكررة.** بناء كل شيء يدويًا يصبح مملًا في التطبيقات الكبيرة، ما يغري الفرق بالحاويات وسحرها.
- **اللاتوجيه يكلّف المقروئية.** إذا قادك «اذهب إلى التعريف» إلى واجهة، وكان الصنف الملموس يُختار في ملف تهيئة، فسيضيع القادمون الجدد.

## الحل

اجعل كل صنف يصرّح بتبعياته معاملاتٍ في المُنشئ، مكتوبة بأضيق واجهة يحتاجها. ولا يستدعي الصنف أبدًا `new` على متعاون ذي سلوك، ولا يمد يده أبدًا إلى متغير عام. ثم ابنِ مخطط الكائنات في مكان واحد عند حافة التطبيق، يسميه مارك سيمان (Mark Seemann) [جذر التركيب](https://blog.ploeh.dk/2011/07/28/CompositionRoot/): دالة `main`، أو إقلاع الخادم، أو إعداد الاختبار.

المشاركون هم:

- **العميل (المستهلك)**: الصنف الذي يحتاج إلى خدمات، مثل `RenewalService`.
- **تجريد الخدمة**: الواجهة التي يعتمد عليها العميل، مثل `PaymentGateway`. ويملك العميل هذه الواجهة، وهذا [مبدأ عكس التبعية](../مبدأ-عكس-التبعية/).
- **تطبيق الخدمة**: صنف ملموس، مثل عميل دفع عبر HTTP أو بديل مزيف في الذاكرة.
- **الحاقن**: الشيفرة التي تنشئ التطبيقات وتمررها إلى العملاء. وهو إما مكتوب يدويًا (حقن التبعيات الخالص) أو حاوية حقن تبعيات.

هناك ثلاثة أساليب كلاسيكية للحقن:

- **حقن المُنشئ**: التبعيات معاملات في المُنشئ. والكائن مكتمل وصالح بمجرد وجوده. فضّل هذا.
- **حقن الضابط (الخاصية)**: تُسند التبعيات بعد الإنشاء. مفيد للتبعيات الاختيارية ذات القيمة الافتراضية المعقولة؛ وخطِر لأن الكائن قد يُستخدم قبل أن يكون جاهزًا.
- **حقن الطريقة (المعامل)**: تُمرَّر التبعية إلى الطريقة التي تستخدمها، وهذا مفيد حين تتغير مع كل استدعاء (سياق طلب، أو إشارة إلغاء).

حقن التبعيات طريقة محددة واحدة لتحقيق [عكس التحكم](../عكس-التحكم/): ينتقل التحكم في *إنشاء* التبعيات إلى خارج الصنف. وبديله الرئيسي [محدّد موقع الخدمات](../محدّد-موقع-الخدمات/)، حيث ما زال الصنف يطلب تبعياته، لكن من سجل مركزي. أما مع حقن التبعيات فالصنف لا يطلب شيئًا؛ بل يُعطى ما يحتاجه.

## البنية

```mermaid
classDiagram
    class RenewalService {
        -subscriptions: SubscriptionStore
        -payments: PaymentGateway
        -notifier: Notifier
        -clock: Clock
        +renewDue() Promise~RenewalReport~
    }
    class SubscriptionStore {
        <<interface>>
    }
    class PaymentGateway {
        <<interface>>
    }
    class Notifier {
        <<interface>>
    }
    class Clock {
        <<interface>>
    }
    class CompositionRoot {
        +main()
    }
    RenewalService --> SubscriptionStore
    RenewalService --> PaymentGateway
    RenewalService --> Notifier
    RenewalService --> Clock
    SubscriptionStore <|.. PostgresSubscriptionStore
    PaymentGateway <|.. HttpPaymentGateway
    Notifier <|.. EmailNotifier
    Clock <|.. SystemClock
    CompositionRoot ..> RenewalService : constructs
    CompositionRoot ..> PostgresSubscriptionStore : constructs
    CompositionRoot ..> HttpPaymentGateway : constructs
```

لا تشير `RenewalService` إلا إلى واجهات. وجذر التركيب هو المكوّن الوحيد الذي يعرف كل صنف ملموس: ينشئ التطبيقات ويسلّمها إلى مُنشئ `RenewalService`. واستبدال تطبيق يعني تحرير الجذر، لا الخدمة. وتؤدي الاختبارات دور جذر تركيب ثانٍ يمرر بدائل مزيفة.

## مثال

ابدأ بالتجريدات التي تحتاجها الخدمة. وهي صغيرة ومسمّاة بما تفعله الخدمة بها، لا باسم مورّد.

```typescript
interface Subscription {
  id: string;
  customerEmail: string;
  priceCents: number;
  paymentMethodId: string;
  renewsOn: string; // ISO date, YYYY-MM-DD
  status: "active" | "grace" | "canceled";
}

interface SubscriptionStore {
  findDueOn(date: string): Promise<Subscription[]>;
  markRenewed(id: string, nextRenewal: string): Promise<void>;
  markInGrace(id: string): Promise<void>;
}

type ChargeResult = { ok: true; chargeId: string } | { ok: false; reason: string };

interface PaymentGateway {
  charge(paymentMethodId: string, amountCents: number, idempotencyKey: string): Promise<ChargeResult>;
}

interface Notifier {
  send(to: string, subject: string, body: string): Promise<void>;
}

interface Clock {
  today(): string;
}

interface RenewalReport { renewed: number; failed: number }
```

تتلقى الخدمة كل شيء عبر مُنشئها. وليس فيها أي استيراد لبنية تحتية ملموسة.

```typescript
const addMonth = (isoDate: string): string => {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + 1);
  return d.toISOString().slice(0, 10);
};

export class RenewalService {
  constructor(
    private readonly subscriptions: SubscriptionStore,
    private readonly payments: PaymentGateway,
    private readonly notifier: Notifier,
    private readonly clock: Clock,
  ) {}

  async renewDue(): Promise<RenewalReport> {
    const today = this.clock.today();
    const due = await this.subscriptions.findDueOn(today);
    const report: RenewalReport = { renewed: 0, failed: 0 };

    for (const sub of due) {
      const result = await this.payments.charge(sub.paymentMethodId, sub.priceCents, `renewal:${sub.id}:${today}`);
      if (result.ok) {
        await this.subscriptions.markRenewed(sub.id, addMonth(today));
        await this.notifier.send(sub.customerEmail, "Your subscription renewed", `Receipt ${result.chargeId}`);
        report.renewed++;
      } else {
        await this.subscriptions.markInGrace(sub.id);
        await this.notifier.send(sub.customerEmail, "Payment failed", `We could not charge your card: ${result.reason}`);
        report.failed++;
      }
    }
    return report;
  }
}
```

يوصل جذر التركيب مخطط الإنتاج. هذا حقن التبعيات الخالص: لا حاوية، مجرد مُنشئات. ويفحص المترجم كل معامل.

```typescript
// main.ts: the only file that knows the concrete classes.
import { PostgresSubscriptionStore } from "./infra/postgres-subscriptions.js";
import { HttpPaymentGateway } from "./infra/http-payment-gateway.js";
import { EmailNotifier } from "./infra/email-notifier.js";
import { createPool } from "./infra/db.js";

const systemClock: Clock = { today: () => new Date().toISOString().slice(0, 10) };

async function main(): Promise<void> {
  const pool = await createPool(process.env.DATABASE_URL ?? "postgres://localhost/billing");
  const renewals = new RenewalService(
    new PostgresSubscriptionStore(pool),
    new HttpPaymentGateway(process.env.PAYMENTS_URL ?? "https://payments.example", process.env.PAYMENTS_KEY ?? ""),
    new EmailNotifier({ host: "smtp.internal", port: 587 }),
    systemClock,
  );

  const report = await renewals.renewDue();
  console.log(`Renewed ${report.renewed}, failed ${report.failed}`);
  await pool.end();
}

await main();
```

الاختبار مجرد جذر تركيب مختلف. لا مكتبة محاكاة، ولا ترقيع وحدات، ولا متغيرات بيئة:

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";

test("a declined card moves the subscription into grace", async () => {
  const sub: Subscription = {
    id: "sub_1", customerEmail: "ana@example.com", priceCents: 1_200,
    paymentMethodId: "pm_declines", renewsOn: "2026-03-01", status: "active",
  };
  const graced: string[] = [];
  const sent: string[] = [];

  const service = new RenewalService(
    {
      findDueOn: async () => [sub],
      markRenewed: async () => assert.fail("should not renew"),
      markInGrace: async (id) => void graced.push(id),
    },
    { charge: async () => ({ ok: false, reason: "card_declined" }) },
    { send: async (_to, subject) => void sent.push(subject) },
    { today: () => "2026-03-01" },
  );

  const report = await service.renewDue();

  assert.deepEqual(report, { renewed: 0, failed: 1 });
  assert.deepEqual(graced, ["sub_1"]);
  assert.deepEqual(sent, ["Payment failed"]);
});
```

حين ينمو المخطط إلى مئات الأصناف، تستطيع حاوية أتمتة التوصيل. في TypeScript، تقرأ حاويات مثل InversifyJS وtsyringe والحاوية التي في NestJS أنواع معاملات المُنشئ عبر بيانات وصفية للمزخرفات أو رموز صريحة. ولا يتغير تصميم `RenewalService` إطلاقًا؛ يتغير جذر التركيب فقط. وهذا اختبار حقن التبعيات الجيد: ينبغي ألا تعرف أصنافك هل توجد حاوية.

## متى تستخدمه

- حين يتحدث صنف إلى أي شيء بطيء أو غير حتمي أو خارجي: قواعد البيانات، وخدمات HTTP، والطوابير، ونظام الملفات، والساعة، والأرقام العشوائية.
- حين تحتاج إلى تطبيقات مختلفة لكل بيئة (مدفوعات تجريبية مقابل حقيقية، وتخزين في الذاكرة مقابل حقيقي).
- حين تريد اختبارات وحدات تعمل في ملّي ثوانٍ ولا تحتاج إلى شبكة.
- حين ينبغي أن يكون سلوك صنف قابلًا للتهيئة بـ[الاستراتيجية](../الاستراتيجية/) تُختار عند بدء التشغيل.
- حين تبني تطبيقًا له نقطة دخول واضحة يمكن فيها تجميع مخطط الكائنات كله.
- حين ينبغي أن تتشارك عدة مكوّنات نسخة واحدة من مورد (مجمّع، أو ذاكرة مؤقتة) دون جعله [المفرد](../المفرد/) عامًا.

## متى لا تستخدمه

- حين يكون المتعاون أداة مساعدة مستقرة خالصة داخل العملية مثل منسّق تواريخ، أو نوع القيمة `Money`، أو دالة تحليل. استورده واستدعه؛ فحقنه يضيف معاملات دون إضافة فاصل سيستخدمه أحد.
- حين يكون الكائن قيمة أو كيانًا لا خدمة. ينبغي أن تُنشأ الكيانات ببياناتها، لا بمستودعات محقونة فيها.
- حين يكون لسكربت أو أداة سطر أوامر صغيرة تطبيق واحد لكل شيء ولا اختبارات تحتاج إلى بدائل مزيفة. فالشيفرة الموصولة بإحكام أقصر وأوضح.
- حين يغريك إدخال حاوية لإدارة دزينة أصناف. فحقن التبعيات الخالص في جذر تركيب أبسط إلى أن يصبح التوصيل نفسه عبئًا.
- حين لا تستطيع التحكم في الإنشاء (بعض الكائنات التي ينشئها إطار العمل). فحينها قد يكون [محدّد موقع الخدمات](../محدّد-موقع-الخدمات/) محدود النطاق عند تلك الحدود الخيار العملي.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| التبعيات صريحة في توقيع المُنشئ | قد تطول المُنشئات، ويصبح جذر التركيب ملفًا كبيرًا |
| تمرر اختبارات الوحدات بدائل مزيفة بسيطة، دون حاجة إلى محاكاة الوحدات | واجهات ولاتوجيه أكثر؛ و«اذهب إلى التعريف» يقودك إلى تجريد |
| يمكن أن تتغير التطبيقات لكل بيئة دون لمس المستهلكين | تضيف الحاويات سحرًا: قد تظهر أخطاء التوصيل وقت التشغيل بدلًا من وقت الترجمة |
| تُدار الموارد المشتركة والأعمار في مكان واحد | أخطاء الأعمار (كائن بنطاق طلب يأسره مفرد) أخطاء خفية |
| يشجع على أصناف صغيرة تعتمد على تجريدات ضيقة | الإفراط فيه ينتج واجهات بتطبيق واحد بالضبط ولا اختبار يحتاج إلى غيره |

التوتر المحوري بين الصراحة والراحة. يجعل حقن المُنشئ كل تبعية مرئية، وهذه فضيلته الرئيسية، وتظهر تلك المرئية قوائم معاملات طويلة وملف توصيل كبيرًا. وتخفي الحاويات التوصيل لاستعادة الراحة، وبذلك قد تخفي التبعيات نفسها التي كان حقن التبعيات يُفترض أن يكشفها. فضّل حقن التبعيات الخالص إلى أن يؤلم التوصيل، وأبقِ الحاوية (إن وُجدت) محصورة في جذر التركيب، وعامل المُنشئ ذا المعاملات الثمانية إشارة تصميمية على أن الصنف يفعل الكثير، لا سببًا للانتقال إلى محدد مواقع.

## ملاحظات التنفيذ

- **فضّل حقن المُنشئ.** فهو يجعل الحالات غير الصالحة غير قابلة للتمثيل: لا يمكن أن يوجد كائن دون تبعياته. ولا تستخدم حقن الضابط إلا للتبعيات الاختيارية حقًا، وامنحها قيمة افتراضية من [الكائن الفارغ](../الكائن-الفارغ/).
- **أبقِ الحاوية عند الجذر.** إن كانت أصناف التطبيق تستدعي `container.resolve(...)`، فقد بنيت [محدّد موقع الخدمات](../محدّد-موقع-الخدمات/)، بتبعياته المخفية، فوق أداة حقن تبعيات.
- **انتبه للأعمار.** تقدّم الحاويات عادةً أعمار المفرد (واحد لكل عملية)، والمحدود النطاق (واحد لكل طلب)، والعابر (جديد في كل مرة). والمفرد الذي يحمل تبعية محدودة النطاق («تبعية أسيرة») يشارك بصمت حالة طلب واحد مع كل الطلبات.
- **احقن مصانع لقيم وقت التشغيل.** حين تحتاج تبعية إلى بيانات لا تُعرف إلا وقت الاستدعاء (معرّف مستأجر)، فاحقن دالة مصنع أو [المصنع المجرد](../المصنع-المجرد/) بدلًا من الحاوية.
- **تجنّب حقن حقائب التهيئة.** مرّر القيم المحددة التي يحتاجها الصنف، أو كائن إعدادات صغيرًا محدد الأنواع، لا `process.env` كله.
- **عامل المُنشئ الطويل رائحةً.** المعاملات الكثيرة تعني عادةً مسؤوليات كثيرة جدًا. قسّم الصنف، أو اجمع التبعيات المتماسكة خلف واجهة.
- **غلّف الوقت والعشوائية.** تبعية `Clock` أو `IdGenerator` رخيصة وتجعل المنطق المعتمد على الوقت قابلًا للاختبار؛ وكثيرًا ما تكون أول [نقطة الفصل](../نقطة-الفصل/) تستحق الإضافة إلى الشيفرة القديمة.
- **في TypeScript، تختفي الواجهات وقت التشغيل.** لا تستطيع الحاويات حل نوع واجهة بنفسه، فتحتاج إلى رموز (رموز Symbol أو أصناف) وعادةً إلى خيار المترجم `emitDecoratorMetadata`. ويتجنب حقن التبعيات الخالص هذا.

## استخدامات معروفة

- حاوية IoC في Spring Framework مبنية حول حقن المُنشئ والضابط للمكوّنات (beans).
- Microsoft.Extensions.DependencyInjection هي الحاوية المدمجة في ASP.NET Core ومضيفات .NET العامة، بأعمار المفرد والمحدود النطاق والعابر.
- لدى Angular حاقن هرمي؛ وتصرّح المكوّنات والخدمات بتبعياتها عبر المُنشئات أو دالة `inject()`.
- NestJS، إطار خوادم لـNode.js، يحل المزوّدين إلى المتحكمات والخدمات عبر حقن المُنشئ.
- Google Guice (وقت التشغيل، قائمة على الانعكاس) وDagger (توليد شيفرة وقت الترجمة) حاويتان واسعتا الاستخدام في Java.
- توفّر InversifyJS وtsyringe من Microsoft حاويات لتطبيقات TypeScript.

## أنماط ذات صلة

- [عكس التحكم](../عكس-التحكم/): المبدأ الأوسع؛ وحقن التبعيات شكل عكس التحكم الذي ينطبق على الحصول على التبعيات.
- [محدّد موقع الخدمات](../محدّد-موقع-الخدمات/): البديل الرئيسي؛ يسحب الصنف التبعيات من سجل بدلًا من دفعها إليه.
- [مبدأ عكس التبعية](../مبدأ-عكس-التبعية/): يقول على ماذا تعتمد (تجريدات تملكها الوحدة عالية المستوى)؛ وحقن التبعيات هو كيف تحصل تلك التجريدات على تطبيقاتها.
- [الاستراتيجية](../الاستراتيجية/): تُسلَّم الاستراتيجية عادةً إلى سياقها بحقن التبعيات.
- [المصنع المجرد](../المصنع-المجرد/): احقن مصنعًا حين يجب أن ينشئ العميل التبعيات وقت التشغيل.
- [بديل الاختبار](../بديل-الاختبار/): حقن التبعيات هو ما يجعل استبدال البدائل المزيفة والأوتاد والمحاكيات مباشرًا.
- [نقطة الفصل](../نقطة-الفصل/): معامل المُنشئ فاصل كائني، المكان الذي يمكن أن يتغير فيه السلوك دون تحرير الصنف.
- [المفرد](../المفرد/): يستبدل حقن التبعيات المفردات العامة بنسخ مفردة تُنشأ مرة واحدة وتُمرَّر.

## المراجع وقراءات إضافية

- Martin Fowler، «Inversion of Control Containers and the Dependency Injection pattern»، martinfowler.com، 2004. المقالة التي سمّت النمط وقارنته بمحدد مواقع الخدمات. <https://martinfowler.com/articles/injection.html>
- Mark Seemann وSteven van Deursen، *Dependency Injection Principles, Practices, and Patterns*، Manning، 2019. المعالجة الأكثر شمولًا، بما فيها حقن التبعيات الخالص والأعمار والأنماط المضادة. <https://www.manning.com/books/dependency-injection-principles-practices-patterns>
- Mark Seemann، «Composition Root»، blog.ploeh.dk، 2011. <https://blog.ploeh.dk/2011/07/28/CompositionRoot/>
- Robert C. Martin، *Agile Software Development, Principles, Patterns, and Practices*، Prentice Hall، 2002. يتناول مبدأ عكس التبعية.
- Michael Feathers، *Working Effectively with Legacy Code*، Prentice Hall، 2004. يبيّن كيف ينشئ تحويل المُنشئات إلى معاملات فواصل للاختبار.
- Microsoft، «Dependency injection in .NET»، Microsoft Learn. <https://learn.microsoft.com/en-us/dotnet/core/extensions/dependency-injection/overview>
- Angular، «Dependency injection in Angular». <https://angular.dev/guide/di>
- التوثيق المرجعي لـSpring Framework، «Introduction to the Spring IoC Container and Beans». <https://docs.spring.io/spring-framework/reference/core/beans/introduction.html>
- ويكيبيديا، «Dependency injection». <https://en.wikipedia.org/wiki/Dependency_injection>
