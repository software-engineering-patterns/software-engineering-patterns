---
title: نموذج النطاق
slug: نموذج-النطاق
category: enterprise-application
kind: pattern
summary: مثّل العمل شبكةً من الكائنات تحمل البيانات والقواعد التي تحكمها معًا، حتى يعيش المنطق المعقد مع المفاهيم التي ينتمي إليها.
aliases:
  - نموذج النطاق
  - نموذج النطاق الغني
  - Domain Model
  - Rich domain model
tags:
  - poeaa
  - domain-logic
  - object-oriented
  - domain-driven-design
related:
  - نص-المعاملة
  - وحدة-الجدول
  - طبقة-الخدمة
  - مُخطِّط-البيانات
  - السجل-النشط
  - نموذج-النطاق-الهزيل
  - التجميعة
  - كائن-القيمة
---
# نموذج النطاق

## ملخص

نموذج النطاق نموذج كائنات للعمل يحمل فيه كل كائن بياناته والسلوك الذي ينطبق عليها معًا. فبدلًا من إجراءات تجلب الصفوف وتتخذ القرارات، لديك كائنات `Subscription`، و`Plan`، و`Invoice` تعرف كيف تُرقّي نفسها، وتحسب نصيبها النسبي، وتسوّي نفسها. وهو النمط الذي تلجأ إليه حين تكون قواعد العمل كثيرة، ومتفاعلة، ومتغيرة، وهو الأساس الذي يبني عليه [التصميم الموجه بالنطاق](https://en.wikipedia.org/wiki/Domain-driven_design).

## أسماء أخرى

نموذج النطاق الغني، تمييزًا له عن النمط المضاد [نموذج النطاق الهزيل](../نموذج-النطاق-الهزيل/)، حيث تحمل الكائنات بيانات بلا سلوك.

## الغرض

وضع كل قاعدة عمل على الكائن الذي يملك البيانات التي تحتاجها، حتى تُعرَّف القواعد مرة واحدة، وتتركب عبر استدعاءات الطرق العادية وتعدد الأشكال، ويمكن اختبارها في الذاكرة دون قاعدة بيانات.

## المشكلة

تدير الفوترة لمنتج برمجيات كخدمة. يمكن أن يكون اشتراك العميل على خطة شهرية أو سنوية، ويمكن ترقيته أو تخفيضه في منتصف الدورة، ويمكن إيقافه مؤقتًا، ويمكن أن يحمل قسيمة. تُحسب الترقيات بالتناسب حسب اليوم. وتسري التخفيضات عند التجديد التالي. والاشتراكات الموقوفة مؤقتًا لا يمكن ترقيتها. وتحصل الخطط السنوية على شهرين مجانًا. وتنطبق القسائم على بعض الخطط دون أخرى، وبعضها ينتهي بعد ثلاث دورات فوترة.

بدأت بإجراءات: `upgradeSubscription`، و`renewSubscription`، و`applyCoupon`. كلٌّ منها يحمّل صفوفًا، ويفحص الحالة، ويحسب المال، ويكتب صفوفًا. والآن تظهر قاعدة التناسب في ثلاثة إجراءات، مكتوبة بشكل مختلف قليلًا في كلٍّ منها. وقاعدة «الاشتراكات الموقوفة مؤقتًا لا تستطيع تغيير الخطة» مفروضة في `upgradeSubscription` ومنسية في أداة الإدارة. ويقول بلاغ خلل إن عميلًا سنويًا حُسب عليه تناسب شهري، وإصلاحه يعني إيجاد كل مكان يحسب معدلًا يوميًا.

القواعد ليست صعبة منفردة. إنها صعبة لأنها تتفاعل، والشيفرة الإجرائية لا تمنحها موطنًا واحدًا.

## السياق والقوى المؤثرة

- **القواعد تتفاعل.** يعتمد التناسب على الخطة، وفترة الفوترة، والقسيمة، وحالة الاشتراك. وتغيير أحدها يؤثر في البقية.
- **القواعد تتغير كثيرًا.** سيضيف فريق التسعير نوع خطة أو عرضًا ترويجيًا كل ربع سنة.
- **الاتساق مهم.** يجب أن يطبّق كل مسار يغيّر اشتراكًا القواعد نفسها، بما في ذلك أداة الإدارة ومهمة التجديد الدفعية.
- **قابلية الاختبار.** تريد اختبار «الترقية في اليوم العاشر من دورة من 30 يومًا» في أجزاء من الثانية، دون قاعدة بيانات.
- **الاستمرارية شاغل منفصل.** نادرًا ما يطابق مخطط علائقي محسّن للتخزين والتقارير الشكل الذي يجعل السلوك سهل التعبير. وتلك الفجوة هي [عدم التوافق بين الكائنات والنموذج العلائقي](https://en.wikipedia.org/wiki/Object%E2%80%93relational_impedance_mismatch).
- **كلفة الدخول.** يحتاج نموذج النطاق إلى بنية تحتية للربط، ومهارة تصميم، وفهم مشترك للعمل. وهو مبالغة لإدخال البيانات البسيط.

## الحل

نمذج مفاهيم العمل أصنافًا. امنح كل صنف البيانات التي يملكها والعمليات التي تغيّر تلك البيانات أو تفسرها. دع الكائنات تتعاون: يسأل `Subscription` الـ`Plan` الخاصة به عن سعر ويطلب من قيمة `Money` أن تحسب تناسبها. وافرض الثوابت داخل الكائنات، حتى لا يمكن الوصول إلى حالة غير صالحة عبر أي مسار. وأبقِ الاستمرارية خارج النموذج: حمّل الكائنات واحفظها عبر [مُخطِّط البيانات](../مُخطِّط-البيانات/) أو [المستودع](../المستودع/)، أو، للنماذج التي تطابق الجداول عن قرب، استخدم [السجل النشط](../السجل-النشط/).

المشاركون:

- **الكيانات**: كائنات بهوية ودورة حياة، مثل `Subscription` و`Customer`. انظر [الكيان](../الكيان/).
- **كائنات القيمة**: قيم غير قابلة للتغيير تُقارن بالمحتوى، مثل `Money` أو `BillingPeriod`. انظر [كائن القيمة](../كائن-القيمة/) و[المال](../المال/).
- **السياسات والاستراتيجيات**: قواعد قابلة للتبادل، مثل سياسات تناسب مختلفة لكل خطة، كثيرًا ما تُطبَّق بـ[الاستراتيجية](../الاستراتيجية/).
- **حد الاستمرارية**: مخطِّطات أو مستودعات تحمّل الكائنات وتخزنها، حتى لا يعرف النموذج شيئًا عن SQL.
- **الطبقة المنسقة**: [طبقة الخدمة](../طبقة-الخدمة/) أو خدمة تطبيق تحمّل الكائنات، وتستدعي طرقها، وتثبّت المعاملة.

النموذج هو المكان الذي تظهر فيه مفردات خبير العمل مباشرة في الشيفرة. فحين يقول فريق التسعير «الاشتراك الموقوف مؤقتًا لا يستطيع تغيير الخطة»، هناك طريقة `changePlan` على `Subscription` ترفض حين يكون موقوفًا.

## البنية

```mermaid
classDiagram
    class Subscription {
      +id
      +status
      +changePlan(plan, on) Money
      +pause()
      +renew(on) Invoice
    }
    class Plan {
      +code
      +interval
      +price: Money
      +rank
    }
    class Money {
      +amountCents
      +currency
      +add(Money) Money
      +multiply(ratio) Money
    }
    class BillingPeriod {
      +start
      +end
      +fractionRemaining(on) number
    }
    class Invoice
    Subscription --> Plan : current
    Subscription --> BillingPeriod : period
    Plan --> Money
    Subscription ..> Invoice : creates
```

`Subscription` هو الكيان الذي يملك القواعد المتعلقة بدورة حياته. يفوّض أسئلة السعر إلى `Plan`، وحساب الوقت إلى `BillingPeriod`، وحساب العملة إلى `Money`. وكل صنف صغير ومركّز، والسلوك المثير ينبثق من تعاونها. ولا صنف في المخطط يعرف شيئًا عن قاعدة البيانات.

## مثال

```typescript
export class DomainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DomainError";
  }
}

export class Money {
  private constructor(readonly amountCents: number, readonly currency: string) {}
  static of(amountCents: number, currency: string): Money {
    if (!Number.isInteger(amountCents)) throw new DomainError("Money must be whole cents");
    return new Money(amountCents, currency);
  }
  subtract(other: Money): Money {
    this.assertSameCurrency(other);
    return Money.of(this.amountCents - other.amountCents, this.currency);
  }
  multiply(ratio: number): Money {
    return Money.of(Math.round(this.amountCents * ratio), this.currency);
  }
  isPositive(): boolean {
    return this.amountCents > 0;
  }
  private assertSameCurrency(other: Money): void {
    if (other.currency !== this.currency) throw new DomainError("Currency mismatch");
  }
}

const DAY_MS = 86_400_000;

export class BillingPeriod {
  constructor(readonly start: Date, readonly end: Date) {
    if (end <= start) throw new DomainError("Billing period must end after it starts");
  }
  fractionRemaining(on: Date): number {
    const total = (this.end.getTime() - this.start.getTime()) / DAY_MS;
    const left = Math.max(0, (this.end.getTime() - on.getTime()) / DAY_MS);
    return Math.ceil(left) / Math.round(total);
  }
  next(interval: "month" | "year"): BillingPeriod {
    const end = new Date(this.end);
    if (interval === "month") end.setUTCMonth(end.getUTCMonth() + 1);
    else end.setUTCFullYear(end.getUTCFullYear() + 1);
    return new BillingPeriod(this.end, end);
  }
}

export class Plan {
  constructor(
    readonly code: string,
    readonly interval: "month" | "year",
    readonly price: Money,
    readonly rank: number, // higher rank = more expensive tier
  ) {}
  isUpgradeFrom(other: Plan): boolean {
    return this.rank > other.rank;
  }
}

export interface InvoiceLine { description: string; amount: Money }

export class Subscription {
  private pendingPlan: Plan | null = null;

  constructor(
    readonly id: string,
    readonly customerId: string,
    private plan: Plan,
    private period: BillingPeriod,
    private status: "active" | "paused" | "canceled",
  ) {}

  get currentPlan(): Plan { return this.plan; }
  get scheduledPlan(): Plan | null { return this.pendingPlan; }

  /** Upgrades apply now and return the prorated charge; downgrades wait for renewal. */
  changePlan(newPlan: Plan, on: Date): InvoiceLine | null {
    if (this.status !== "active") throw new DomainError(`Cannot change plan while ${this.status}`);
    if (newPlan.code === this.plan.code) throw new DomainError("Already on this plan");
    if (newPlan.interval !== this.plan.interval) throw new DomainError("Switch billing interval at renewal");

    if (!newPlan.isUpgradeFrom(this.plan)) {
      this.pendingPlan = newPlan;
      return null;
    }
    const remaining = this.period.fractionRemaining(on);
    const charge = newPlan.price.subtract(this.plan.price).multiply(remaining);
    this.plan = newPlan;
    this.pendingPlan = null;
    return charge.isPositive()
      ? { description: `Upgrade to ${newPlan.code}, prorated`, amount: charge }
      : null;
  }

  pause(): void {
    if (this.status !== "active") throw new DomainError(`Cannot pause while ${this.status}`);
    this.status = "paused";
  }

  renew(on: Date): InvoiceLine {
    if (this.status !== "active") throw new DomainError(`Cannot renew while ${this.status}`);
    if (on < this.period.end) throw new DomainError("Period has not ended yet");
    if (this.pendingPlan) {
      this.plan = this.pendingPlan;
      this.pendingPlan = null;
    }
    this.period = this.period.next(this.plan.interval);
    return { description: `${this.plan.code} renewal`, amount: this.plan.price };
  }
}
```

النموذج قيد الاستخدام، أولًا من عملية [طبقة الخدمة](../طبقة-الخدمة/) ثم من اختبار وحدة عادي:

```typescript
interface SubscriptionRepository {
  get(id: string): Promise<Subscription>;
  save(subscription: Subscription): Promise<void>;
}
interface PlanCatalog { byCode(code: string): Promise<Plan> }
interface Billing { charge(customerId: string, line: InvoiceLine): Promise<void> }

export async function changePlan(
  deps: { subscriptions: SubscriptionRepository; plans: PlanCatalog; billing: Billing },
  subscriptionId: string,
  planCode: string,
): Promise<void> {
  const subscription = await deps.subscriptions.get(subscriptionId);
  const plan = await deps.plans.byCode(planCode);
  const charge = subscription.changePlan(plan, new Date()); // all the rules live here
  await deps.subscriptions.save(subscription);
  if (charge) await deps.billing.charge(subscription.customerId, charge);
}

// In-memory test, no database involved.
const usd = (cents: number) => Money.of(cents, "USD");
const basic = new Plan("basic", "month", usd(1_000), 1);
const pro = new Plan("pro", "month", usd(4_000), 2);
const sub = new Subscription(
  "sub_1", "cus_1", basic,
  new BillingPeriod(new Date("2026-03-01T00:00:00Z"), new Date("2026-03-31T00:00:00Z")),
  "active",
);
const line = sub.changePlan(pro, new Date("2026-03-16T00:00:00Z"));
console.assert(line?.amount.amountCents === 1_500, "half a cycle of a $30 difference");
```

كل مسار يغيّر خطة، سواء بوابة العميل، أو أداة الإدارة، أو نص دعم، يمر عبر `Subscription.changePlan`. والقاعدة التي تمنع الاشتراكات الموقوفة مؤقتًا من تغيير الخطة موجودة في مكان واحد بالضبط، واختبار التناسب يعمل في أجزاء من الميلي ثانية. ودالة الخدمة قصيرة لأن النموذج يقوم بالتفكير.

## متى تستخدمه

- حين تكون قواعد العمل معقدة، وكثيرة، ومتفاعلة: التسعير، والأهلية، والجدولة، والاكتتاب، والمطالبات، والفوترة.
- حين يجب فرض القواعد نفسها باتساق من نقاط دخول كثيرة.
- حين تتغير القواعد كثيرًا وتريد أن يحط كل تغيير في مكان واحد.
- حين تريد اختبارات وحدة سريعة خالية من قاعدة البيانات لسلوك العمل.
- حين يستطيع الفريق الاستثمار في النمذجة ويصل إلى أشخاص يفهمون العمل.
- حين يُتوقع أن يعيش النظام وينمو لسنوات.

## متى لا تستخدمه

- حين يكون التطبيق في الغالب نماذج فوق البيانات: إنشاء، وقراءة، وتحديث، وحذف بتحقق خفيف. فـ[نص المعاملة](../نص-المعاملة/) أو [وحدة الجدول](../وحدة-الجدول/) أرخص وأوضح.
- حين يهيمن على العمل التقارير، أو التحديثات الجماعية القائمة على المجموعات، أو التحليلات، حيث SQL اللغة الطبيعية وتحميل الكائنات واحدًا تلو الآخر بطيء.
- حين تفتقر الفرق إلى خبرة التصميم كائني التوجه ولا وقت لبنائها؛ فنموذج النطاق سيئ التصميم أسوأ من شيفرة إجرائية جيدة.
- حين يكون «نموذج النطاق» لديك أصنافًا بمستخرِجات ومعيِّنات بينما يبقى المنطق في الخدمات. فذلك [نموذج النطاق الهزيل](../نموذج-النطاق-الهزيل/): تدفع ثمن الربط ولا تحصل على أي فائدة.
- لنموذج أولي قصير العمر أو شيفرة تكامل لاصقة لن تُراجَع قواعدها أبدًا.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تعيش كل قاعدة في مكان واحد، بجانب البيانات التي تستخدمها | كلفة مسبقة أعلى في التصميم، والربط، والبنية التحتية |
| يتعامل مع التعقيد المتنامي والمتفاعل برشاقة | يتطلب مهارة تصميم كائني التوجه ومعرفة بالنطاق |
| سلوك العمل قابل للاختبار في الذاكرة | يضيف ربط الكائنات العلائقي تعقيدًا وفخاخ أداء (استعلامات N+1، ومفاجآت التحميل الكسول) |
| يزيل تعدد الأشكال وكائنات القيمة التمدد الشرطي | تتلاءم العمليات القائمة على المجموعات والتقارير بشكل محرج |
| الشيفرة تتحدث بمفردات العمل | سهل الإفراط في هندسته للنطاقات البسيطة |
| لا يستطيع المستدعون الناسون تجاوز الثوابت | قد تكبر رسوم الكائنات وتبطؤ في التحميل إن لم تُرسم الحدود |

التوتر المحوري بين التعقيد والكلفة. يعرض فاولر أنماط منطق النطاق الثلاثة نقاطًا على منحنى: نص المعاملة الأرخص للمنطق البسيط، لكن جهده يتسلق بحدة مع نمو التعقيد، بينما يكلّف نموذج النطاق أكثر للبدء وينمو أبطأ بكثير. والجزء الصعب معرفة أين أنت على المنحنى. فإن رأيت قواعد مكررة عبر الإجراءات، أو شروطًا تتفرع على رمز النوع نفسه في أماكن كثيرة، أو أخطاء من قواعد مطبّقة بشكل غير متسق، فقد تجاوز النطاق الإجراءات.

## ملاحظات التنفيذ

- **أبقِ الاستمرارية خارجًا.** استخدم [مُخطِّط البيانات](../مُخطِّط-البيانات/) (أغلب مخطِّطات الكائنات العلائقية، مثل Hibernate، أو Entity Framework Core، أو وضع مخطِّط البيانات في TypeORM) حتى يمكن اختبار النموذج دون قاعدة بيانات. و[السجل النشط](../السجل-النشط/) مقبول حين يعكس النموذج الجداول عن قرب.
- **ارسم الحدود.** اجمع الكائنات التي يجب أن تتغير معًا في [التجميعة](../التجميعة/) بجذر واحد، وحمّل التجميعة أو احفظها وحدةً. فهذا يُبقي رسوم الكائنات صغيرة والمعاملات قصيرة.
- **استخدم كائنات القيمة بسخاء.** تزيل `Money`، و`BillingPeriod`، و`EmailAddress` فئات كاملة من الأخطاء وتجعل الطرق تُقرأ كلغة العمل.
- **تجنب كشف المعيِّنات.** تدعو المعيِّنات العامة المستدعين إلى تجاوز القواعد. اكشف بدلًا منها طرقًا كاشفة للنية مثل `pause()` و`changePlan()`.
- **أبقِ طبقة الخدمة رقيقة.** ينبغي أن تحمّل خدمات التطبيق، وتستدعي، وتحفظ. فإن احتوت عبارات `if` عن قواعد العمل، فتلك القواعد تنتمي على الأرجح إلى النموذج.
- **راقب أداء الاستعلامات.** استخدم [التحميل الكسول](../التحميل-الكسول/) بعناية، واكتب استعلامات للقراءة فقط للشاشات والتقارير مباشرة، متجاوزًا النموذج. وذلك الفصل نقطة البداية لـ[فصل مسؤولية الأوامر والاستعلامات](../فصل-مسؤولية-الأوامر-والاستعلامات/).

## استخدامات معروفة

- يصف كتاب PoEAA لفاولر النمط ويقارنه بنص المعاملة ووحدة الجدول باستخدام مثال الاعتراف بالإيرادات.
- يبني كتاب إريك إيفانز *Domain-Driven Design* نهج تصميم كاملًا على نموذج نطاق غني، بمثال الشحن وتوجيه البضائع.
- يطبّق تطبيق eShopOnContainers المرجعي من Microsoft خدمة الطلبات المصغرة بنموذج نطاق على طريقة التصميم الموجه بالنطاق، موثقًا في دليل معمارية الخدمات المصغرة لـ.NET.
- تطبيقات Ruby on Rails التي تضع السلوك على نماذج Active Record الخاصة بها شكل خفيف من النمط.

## أنماط ذات صلة

- [نص المعاملة](../نص-المعاملة/): البديل الإجرائي؛ أبسط للمنطق البسيط، وأصعب نموًا.
- [وحدة الجدول](../وحدة-الجدول/): صنف واحد لكل جدول فوق مجموعات السجلات؛ حل وسط بين الاثنين.
- [نموذج النطاق الهزيل](../نموذج-النطاق-الهزيل/): النمط المضاد لأصناف نطاق مجردة من السلوك.
- [طبقة الخدمة](../طبقة-الخدمة/): الطبقة المنسقة التي تعرّف العمليات وحدود المعاملات حول النموذج.
- [مُخطِّط البيانات](../مُخطِّط-البيانات/): يُبقي النموذج مستقلًا عن قاعدة البيانات.
- [السجل النشط](../السجل-النشط/): استمرارية أبسط للنماذج التي تعكس المخطط.
- [المستودع](../المستودع/): واجهة شبيهة بالمجموعة لتحميل التجميعات وحفظها.
- [التجميعة](../التجميعة/)، و[الكيان](../الكيان/)، و[كائن القيمة](../كائن-القيمة/): لبنات البناء التي يستخدمها التصميم الموجه بالنطاق لهيكلة نموذج النطاق.

## المراجع وقراءات إضافية

- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002، الفصلان 2 و9. <https://martinfowler.com/books/eaa.html>
- Martin Fowler، «Domain Model»، فهرس PoEAA. <https://martinfowler.com/eaaCatalog/domainModel.html>
- Martin Fowler، «AnemicDomainModel»، martinfowler.com، 2003. <https://martinfowler.com/bliki/AnemicDomainModel.html>
- Eric Evans، *Domain-Driven Design: Tackling Complexity in the Heart of Software*، Addison-Wesley، 2003. <https://www.domainlanguage.com/ddd/>
- Vaughn Vernon، *Implementing Domain-Driven Design*، Addison-Wesley، 2013. <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Microsoft، «Design a microservice domain model»، .NET Microservices: Architecture for Containerized .NET Applications. <https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/microservice-domain-model>
- Scott Wlaschin، *Domain Modeling Made Functional*، Pragmatic Bookshelf، 2018. تناول وظيفي للأهداف نفسها. <https://pragprog.com/titles/swdddf/domain-modeling-made-functional/>
- ويكيبيديا، «Domain model». <https://en.wikipedia.org/wiki/Domain_model>
