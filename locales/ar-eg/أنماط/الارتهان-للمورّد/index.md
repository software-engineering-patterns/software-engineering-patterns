---
title: الارتهان للمورّد
slug: الارتهان-للمورّد
category: anti-patterns
kind: anti-pattern
summary: نظام يعتمد على المنتج المملوك لمورّد واحد مباشرة إلى حد أن خارطة طريق المورّد، وتسعيره، وعيوبه تصبح معماريتك، ويكلف الرحيل أكثر من البقاء.
aliases:
  - الارتهان للمورّد
  - المعمارية المعتمدة على المنتج
  - الارتهان للملكية
  - الارتهان للمنصة
  - Vendor Lock-In
  - Product-Dependent Architecture
  - Proprietary lock-in
  - Platform lock-in
tags:
  - architecture
  - dependencies
  - portability
  - risk-management
related:
  - المحوّل
  - طبقة-مكافحة-الفساد
  - المعمارية-السداسية
  - مبدأ-عكس-التبعية
  - نظام-المدخنة
  - المطرقة-الذهبية
  - مرساة-القارب
  - تطبيق-شجرة-التين-الخانقة
---
# الارتهان للمورّد

## ملخص

يحدث [الارتهان للمورّد](https://en.wikipedia.org/wiki/Vendor_lock-in) حين يُبنى نظامك على منتج مورّد واحد مباشرة إلى حد أن كلفة التبديل باهظة. تنتشر صيغ بيانات المورّد، ومعرّفاته، ورموز أخطائه، وغرائبه عبر كود المجال؛ ولا يمكن تصدير بياناتك إلا بصيغة لا يقرؤها أحد آخر؛ وترتبط مهارات فريقك بمنتج واحد. ومن ثم تحدد تغييرات تسعير المورّد، وجدول إصداراته، وإهمالاته أولوياتك.

استخدام منتج مورّد ليس النمط المضاد. فكل نظام يعتمد على قاعدة بيانات أحدهم، أو سحابته، أو معالج مدفوعاته، أو بيئة تشغيله. والنمط المضاد هو الاعتماد عليه *دون عزل ودون قرار واعٍ*، فيكون الاقتران بلا حدود وكلفة الخروج مجهولة حتى اليوم الذي تحتاج فيه الرحيل.

## أسماء أخرى

يفهرسه Brown وMalveau وMcCormick وMowbray في *AntiPatterns* (1998) باسم Vendor Lock-In ويدرجون «المعمارية المعتمدة على المنتج» (Product-Dependent Architecture) بين أسمائه البديلة. ويصف الاقتصاديون الأثر نفسه بـ[حواجز التبديل](https://en.wikipedia.org/wiki/Switching_barriers). وفي نقاشات السحابة ستسمع «الارتهان للمنصة» (platform lock-in) أو «الارتهان للملكية» (proprietary lock-in). ويشير مقال Gregor Hohpe «Don't get locked up into avoiding lock-in» إلى أن للارتهان عدة أبعاد تتجاوز المورّد: منها الارتهان للمنتج، وللإصدار، وللمعمارية، وللمهارات، والارتهان القانوني.

## الأعراض

- **أنواع المورّد في نموذج مجالك.** يخزن `Order` لديك كائن رسوم المورّد، أو تعداد حالته، أو صيغة معرّفه، ويتفرع منطق العمل على قيم خاصة بالمورّد.
- **استدعاءات عدة التطوير مبعثرة في كل مكان.** يجد البحث عن اسم حزمة المورّد مئات الاستيرادات عبر وحدات غير مترابطة، لا وحدة واحدة تغلّفها.
- **ميزات خاصة بالمورّد بلا بديل.** تعتمد التدفقات الجوهرية على امتداد استعلام مملوك، أو ترويسة رسالة خاصة بالمورّد، أو خدمة مُدارة لا مكافئ لها في مكان آخر، ولم يكتب أحد أن هذا كان خيارًا.
- **قلق خارطة الطريق.** تؤخر الفرق الميزات بانتظار أن يشحن المورّد شيئًا، أو تتدافع حين يُهمل المورّد إصدار واجهة برمجية.
- **الترقيات مشاريع.** الانتقال إلى الإصدار الرئيسي التالي للمورّد يلمس قاعدة الكود كلها. ويصف Brown وآخرون هذا عرضًا رئيسيًا: دورة ترقية المنتج تقود جهد صيانتك.
- **بيانات لا تستطيع إخراجها.** التصديرات جزئية، أو مملوكة، أو محدودة المعدل، فحتى تقدير ترحيل صعب. ولم تُختبر [قابلية نقل البيانات](https://en.wikipedia.org/wiki/Data_portability) قط.
- **تغييرات التسعير تسبب طوارئ.** تغيير في الترخيص أو سعر الاستخدام يطلق اجتماعات تنفيذية لأنه لا بديل موثوق.
- **الاختبارات تحتاج المورّد الحقيقي.** لا تستطيع تشغيل مجموعة الاختبارات دون وصول شبكي إلى بيئة المورّد التجريبية، لأنه لا فاصل لاستبدال مزيف به.

## الأسباب

- **السرعة مبكرًا.** عدة تطوير المورّد أسرع طريقة للشحن، وتغليفها يبدو تجريدًا سابقًا لأوانه. وكثيرًا ما يكون ذلك القرار الصحيح في البداية؛ والمشكلة عدم مراجعته أبدًا.
- **معمارية تقودها المبيعات.** يُختار منتج لوعوده التسويقية، وتُتبنى ميزاته المملوكة لأنها عُرضت، لا لأنها احتيجت.
- **الثقة بالمنتج ليكون المعمارية.** يشدد Brown وآخرون على هذا السبب: يدع الفريق منتجًا تجاريًا يعرّف بنية النظام بدلًا من تصميم معمارية تستخدم المنتج.
- **لا ملكية للحد.** لا أحد مسؤول عن تقرير أي ميزات المورّد مقبول استخدامها مباشرة وأيها يجب أن يمر عبر تجريد.
- **الامتدادات المملوكة مريحة.** يتنافس المورّدون بإضافة ميزات تتجاوز [المعيار المفتوح](https://en.wikipedia.org/wiki/Open_standard). وكلٌّ منها صغير، ومفيد، وخيط آخر من الاقتران.
- **تركّز المهارات.** يصبح الفريق خبيرًا في منصة واحدة، ويوظّف لها، ويلجأ إليها أولًا بطبيعة الحال، وهكذا يتشابك الارتهان مع [المطرقة الذهبية](../المطرقة-الذهبية/).

## العواقب

- **فقدان القوة التفاوضية.** حين يستحيل التبديل، يحدد المورّد السعر. وهذه النقطة الاقتصادية للارتهان عند المورّد.
- **جدول إصداراتك يتبع جدولهم.** تصبح الإهمالات، والترقيات القسرية، وتواريخ نهاية العمر عملًا غير مخطط.
- **عيوب لا تستطيع إصلاحها.** خلل في منتج المورّد يعيقك، والعلاج الوحيد تذكرة دعم.
- **تركّز مخاطر العمل.** إن استُحوذ على المورّد، أو غيّر استراتيجيته، أو عانى انقطاعًا، أو خرج من السوق، فلنظامك [نقطة إخفاق منفردة](https://en.wikipedia.org/wiki/Single_point_of_failure) خارج سيطرتك.
- **اختبار أصعب.** دون فاصل، تكون الاختبارات بطيئة، ومتقلبة، ومعتمدة على بيئة المورّد التجريبية.
- **تشويه المعمارية.** تُصمم الميزات حول ما يستطيعه المنتج بدلًا مما يحتاجه المستخدمون، وتبقى المنتجات المهجورة [مرساة القارب](../مرساة-القارب/) لأن إزالتها مكلفة جدًا.

## مثال

دمج عمل قائم على الاشتراكات عدة تطوير معالج مدفوعات مباشرة. وعدة التطوير أدناه بديل لمكتبة عميل أي معالج حقيقي.

```typescript
// A vendor SDK, as it appears to application code.
import { PayCoClient, PayCoCharge, PayCoError } from "@payco/sdk";

const payco = new PayCoClient({ apiKey: process.env.PAYCO_KEY ?? "" });

export interface Subscription {
  id: string;
  customerId: string;
  paycoCustomerId: string;        // vendor identifier in the domain
  lastCharge?: PayCoCharge;       // vendor object persisted as-is
  status: "active" | "past_due" | "canceled";
}

export async function renew(sub: Subscription, amountCents: number): Promise<Subscription> {
  try {
    const charge = await payco.charges.create({
      customer: sub.paycoCustomerId,
      amount: amountCents,
      currency: "usd",
      capture_method: "automatic",
      metadata: { subscription_id: sub.id },
    });
    // Business rules depend on vendor status strings.
    const status = charge.status === "succeeded" ? "active" : "past_due";
    return { ...sub, lastCharge: charge, status };
  } catch (err) {
    if (err instanceof PayCoError && err.code === "card_declined") {
      return { ...sub, status: "past_due" };
    }
    throw err;
  }
}

// Elsewhere: a revenue report reads vendor fields directly.
export function revenueFor(subs: Subscription[]): number {
  return subs.reduce((sum, s) => sum + (s.lastCharge?.amount_captured ?? 0), 0);
}
```

اضرب هذا في أربعين ملفًا. والآن فكّر فيما يحدث حين يريد العمل معالجًا ثانيًا لعملاء أوروبا، أو يغيّر المورّد قيم `status` في إصدار واجهة جديد، أو تريد المالية مقارنة الرسوم عبر المزوّدين. يتغير كل واحد من تلك الملفات. وتحمل قاعدة بياناتك كائنات `PayCoCharge` مسلسلة لا تتحكم في شكلها. وتحتاج اختباراتك بيئة المورّد التجريبية. والرحيل ليس قرارًا يستطيع أحد اتخاذه بسرعة، وهذه بالضبط المشكلة.

## الحل بعد إعادة الهيكلة

يصف Brown وآخرون طبقة عزل: حدًا في كودك يخفي المنتج خلف واجهات تعرّفها أنت، فتعتمد بقية النظام على تجريداتك ولا تعتمد على المورّد إلا وحدة واحدة. واليوم تسمي هذا منفذًا و[المحوّل](../المحوّل/) في [المعمارية السداسية](../المعمارية-السداسية/)، أو [طبقة مكافحة الفساد](../طبقة-مكافحة-الفساد/) حين يكون نموذج المورّد غنيًا بما يكفي لتسريب المفاهيم. إنه [مبدأ عكس التبعية](../مبدأ-عكس-التبعية/) مطبقًا على مورّد.

```typescript
// The port: your vocabulary, not the vendor's.
export type ChargeOutcome =
  | { kind: "paid"; providerRef: string; amountCents: number; feeCents: number }
  | { kind: "declined"; reason: "insufficient_funds" | "expired_card" | "other" }
  | { kind: "retryable_error"; message: string };

export interface PaymentGateway {
  readonly provider: string;
  charge(req: { accountRef: string; amountCents: number; currency: "USD" | "EUR"; idempotencyKey: string }): Promise<ChargeOutcome>;
}

// Domain code speaks only the port.
export interface Subscription {
  id: string;
  customerId: string;
  paymentAccount: { provider: string; ref: string };
  status: "active" | "past_due" | "canceled";
}

export interface Payment { subscriptionId: string; provider: string; providerRef: string; amountCents: number; feeCents: number }

export class RenewalService {
  constructor(
    private readonly gateways: ReadonlyMap<string, PaymentGateway>,
    private readonly recordPayment: (p: Payment) => Promise<void>,
  ) {}

  async renew(sub: Subscription, amountCents: number, period: string): Promise<Subscription> {
    const gateway = this.gateways.get(sub.paymentAccount.provider);
    if (!gateway) throw new Error(`No gateway for ${sub.paymentAccount.provider}`);

    const outcome = await gateway.charge({
      accountRef: sub.paymentAccount.ref,
      amountCents,
      currency: "USD",
      idempotencyKey: `${sub.id}:${period}`,
    });

    switch (outcome.kind) {
      case "paid":
        await this.recordPayment({ subscriptionId: sub.id, provider: gateway.provider, providerRef: outcome.providerRef, amountCents: outcome.amountCents, feeCents: outcome.feeCents });
        return { ...sub, status: "active" };
      case "declined":
        return { ...sub, status: "past_due" };
      case "retryable_error":
        throw new Error(`Payment provider unavailable: ${outcome.message}`);
    }
  }
}

// payco-gateway.ts: the only file that imports the vendor SDK.
import { PayCoClient, PayCoError } from "@payco/sdk";

export class PayCoGateway implements PaymentGateway {
  readonly provider = "payco";
  constructor(private readonly client: PayCoClient) {}

  async charge(req: Parameters<PaymentGateway["charge"]>[0]): Promise<ChargeOutcome> {
    try {
      const c = await this.client.charges.create(
        { customer: req.accountRef, amount: req.amountCents, currency: req.currency.toLowerCase(), capture_method: "automatic" },
        { idempotencyKey: req.idempotencyKey },
      );
      return c.status === "succeeded"
        ? { kind: "paid", providerRef: c.id, amountCents: c.amount_captured, feeCents: c.fee ?? 0 }
        : { kind: "retryable_error", message: `Unexpected status ${c.status}` };
    } catch (err) {
      if (err instanceof PayCoError) {
        if (err.code === "card_declined") return { kind: "declined", reason: "other" };
        if (err.code === "expired_card") return { kind: "declined", reason: "expired_card" };
        if (err.code === "insufficient_funds") return { kind: "declined", reason: "insufficient_funds" };
        if (err.retryable) return { kind: "retryable_error", message: err.message };
      }
      throw err;
    }
  }
}

// A fake for tests and local development, written against the same port.
export class FakeGateway implements PaymentGateway {
  readonly provider = "fake";
  constructor(private readonly declineAccounts = new Set<string>()) {}
  async charge(req: Parameters<PaymentGateway["charge"]>[0]): Promise<ChargeOutcome> {
    return this.declineAccounts.has(req.accountRef)
      ? { kind: "declined", reason: "insufficient_funds" }
      : { kind: "paid", providerRef: `fake_${req.idempotencyKey}`, amountCents: req.amountCents, feeCents: 0 };
  }
}

// Usage
const service = new RenewalService(
  new Map<string, PaymentGateway>([["fake", new FakeGateway(new Set(["acct_broke"]))]]),
  async (p) => console.log("recorded", p),
);
await service.renew({ id: "sub_1", customerId: "cus_1", paymentAccount: { provider: "fake", ref: "acct_ok" }, status: "active" }, 2_900, "2026-12");
```

يظهر المورّد الآن في ملف واحد. ويخزن المجال سجل الدفع الخاص بك باسم مزوّد ومرجع، لا كائن المورّد. والمزوّد الثاني محوّل ثانٍ. ومجموعة اختبارات عقود مشتركة، تعمل مقابل `FakeGateway` ومقابل كل محوّل حقيقي في بيئته التجريبية، تبقيها صادقة.

طبقات العزل أداة واحدة بين عدة أدوات. وأخرى تهم بالقدر نفسه:

- **فضّل المعايير المفتوحة والصيغ القابلة للنقل** حيثما وُجدت: SQL بدلًا من لغة استعلام مملوكة، و[OpenTelemetry](https://en.wikipedia.org/wiki/OpenTelemetry) للقياس، وصور حاويات تتبع مواصفة Open Container Initiative.
- **امتلك بياناتك.** احتفظ بنسخة من البيانات الحرجة للعمل بصيغة تتحكم فيها، واختبر أن التصدير يعمل فعلًا.
- **اكتب القرار.** سجّل في [سجل القرارات المعمارية](../سجل-القرارات-المعمارية/) أي الميزات المملوكة اخترت استخدامها مباشرة، ولماذا، وما الذي سيكلفه الرحيل.
- **سعّر الخروج.** حجة Hohpe أن تجنب الارتهان مكلف بذاته. تعامل مع قابلية النقل خيارًا تشتريه: ادفع ثمنه حيث يكون التبديل معقولًا وكلفة العلوق عالية، واقبل الارتهان عمدًا حيث تساوي الخدمة المُدارة أكثر من المرونة.

لا تبالغ في التصحيح. تجريد «محايد للسحابة» يختزل كل مزوّد إلى القاسم المشترك الأدنى، يبنيه فريقك ويصونه، قد يكلف أكثر من أي ترحيل ستجريه، وهو [تأثير المنصة الداخلية](../تأثير-المنصة-الداخلية/) ينتظر الحدوث.

## متى تستخدمه

قبول اقتران عميق بمورّد قد يكون خيارًا سليمًا متعمدًا:

- **قدرة المورّد ميزتك التنافسية.** قاعدة بيانات مُدارة أو خدمة تعلم آلي توفر عليك فريقًا من المتخصصين تستحق الاقتران، ما دمت قررت ذلك عن علم.
- **منتجات المرحلة المبكرة.** حين يكون السؤال إن كان أحد يريد المنتج، تتفوق السرعة على قابلية النقل. وخطط لإعادة النظر حالما ينجو المنتج.
- **التبديل غير معقول على أي حال.** إن ربطتك التنظيمات، أو العقود، أو نموذج العمل بمزوّد لسنوات، فالتجريد لا يضيف إلا كلفة.
- **التجريد سيكون مزيفًا.** إن لم يكن لأي مزوّد ثانٍ دلالات مكافئة، فالواجهة التي تتظاهر بخلاف ذلك تعطي راحة زائفة. اقترن بصدق ووثّق ذلك.

## متى لا تستخدمه

- **منطق المجال الجوهري.** ينبغي ألا تعتمد قواعد العمل أبدًا على أنواع المورّد أو رموز حالته؛ اعزلها حتى حين تبقى مع مورّد واحد.
- **القدرات السلعية ذات المزوّدين الكثيرين.** للمدفوعات، وتسليم البريد الإلكتروني، وتخزين الكائنات، وSMS (خدمة الرسائل القصيرة) أسواق تنافسية. والمنفذ الرقيق يحفظ نفوذك.
- **بيانات يجب أن تعيش بعد المورّد.** سجلات العملاء، والتاريخ المالي، ومسارات التدقيق تحتاج مسار خروج اختبرته.
- **حين يكون تسعير المورّد أو بقاؤه غير مؤكد.** تركيز المخاطر على مورّد لا تستطيع استبداله قرار عمل، لا اختصار تقني.
- **حين تعتمد الاختبارات على شبكة المورّد.** ذلك وحده يبرر فاصلًا.

## أنماط ذات صلة

- [المحوّل](../المحوّل/): النمط البنيوي المستخدم لتغليف المورّد خلف واجهتك.
- [طبقة مكافحة الفساد](../طبقة-مكافحة-الفساد/): طبقة عزل أغنى حين يسرّب نموذج المورّد مفاهيمه إلى نموذجك.
- [المعمارية السداسية](../المعمارية-السداسية/): المنافذ والمحوّلات أسلوبًا عامًا، يجعل كل اعتمادية خارجية قابلة للاستبدال.
- [مبدأ عكس التبعية](../مبدأ-عكس-التبعية/): المبدأ وراء الاعتماد على تجريدك بدلًا من تنفيذ المورّد.
- [نظام المدخنة](../نظام-المدخنة/): التكاملات الارتجالية مقابل واجهات مملوكة طريق شائع إلى الارتهان.
- [المطرقة الذهبية](../المطرقة-الذهبية/): فريق يعرف منتجًا واحدًا جيدًا يطبقه في كل مكان، معمّقًا الارتهان.
- [مرساة القارب](../مرساة-القارب/): منتج مشترى لم يعد يستحق مكانه لكنه متشابك إلى حد يمنع إزالته.
- [تطبيق شجرة التين الخانقة](../تطبيق-شجرة-التين-الخانقة/): الطريقة التدريجية للترحيل بعيدًا عن منتج حالما تملك طبقة عزل.

## المراجع وقراءات إضافية

- William J. Brown وRaphael C. Malveau وHays W. «Skip» McCormick III وThomas J. Mowbray، *AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*، Wiley، 1998. مدخل Vendor Lock-In الأصلي وحل طبقة العزل.
- Gregor Hohpe، «Don't get locked up into avoiding lock-in»، martinfowler.com، 2019. <https://martinfowler.com/articles/oss-lockin.html>
- Gregor Hohpe، *The Software Architect Elevator*، O'Reilly Media، 2020. يناقش التفكير بالخيارات وكلفة تجنب الارتهان.
- Alistair Cockburn، «Hexagonal Architecture». <https://alistair.cockburn.us/hexagonal-architecture/>
- Eric Evans، *Domain-Driven Design: Tackling Complexity in the Heart of Software*، Addison-Wesley، 2003. نمط Anti-Corruption Layer.
- Microsoft، «Anti-corruption Layer pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/anti-corruption-layer>
- Neal Ford وRebecca Parsons وPatrick Kua، *Building Evolutionary Architectures*، O'Reilly Media، 2017. معمارية قادرة على التغير، بما فيها دوال اللياقة لقواعد الاعتماديات.
- Carl Shapiro وHal R. Varian، *Information Rules: A Strategic Guide to the Network Economy*، Harvard Business School Press، 1999. اقتصاديات كلف التبديل والارتهان.
- Wikipedia، «Vendor lock-in». <https://en.wikipedia.org/wiki/Vendor_lock-in>
