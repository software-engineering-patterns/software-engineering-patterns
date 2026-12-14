---
title: الصنف الكبير
slug: الصنف-الكبير
category: code-smells
kind: code-smell
summary: صنف يحاول فعل الكثير جدًا، يظهر بحقول كثيرة جدًا، أو طرق كثيرة جدًا، أو كود كثير جدًا، فيصعب فهمه واختباره وتغييره بأمان.
aliases:
  - الصنف الكبير
  - الصنف المنتفخ
  - الكتلة
  - Large Class
  - Bloated Class
  - Blob
tags:
  - cohesion
  - maintainability
  - refactoring
  - code-quality
related:
  - كائن-الإله
  - التغيير-المتشعب
  - الدالة-الطويلة
  - كتل-البيانات
  - استخراج-صنف
  - استخراج-صنف-أعلى
  - مبدأ-المسؤولية-الواحدة
  - التماسك-العالي
---
# الصنف الكبير

## ملخص

الصنف الكبير صنف تولى أكثر من مهمة واحدة. تلاحظه عادةً بالحجم: عشرات الحقول، وقائمة طويلة من الطرق، وملف تتصفحه لدقائق. والحجم العرض، لا المرض. والمرض [تماسك](https://en.wikipedia.org/wiki/Cohesion_(computer_science)) منخفض: مجموعات من الحقول والطرق لا علاقة كبيرة لها ببعضها تتشارك صنفًا واحدًا لأنه كان المكان المريح لوضعها. وفي *Refactoring*، يلاحظ Martin Fowler وKent Beck أن الصنف ذا الحقول الكثيرة جدًا مسكن طبيعي لـ[الشيفرة المكررة](../الشيفرة-المكررة/)، وأن العلاج دائمًا تقريبًا إيجاد الأصناف الأصغر المختبئة داخله وسحبها.

## الأعراض

- حقول نسخة كثيرة، خاصة مجموعات حقول تتشارك بادئة أو لاحقة (`billingStreet`، `billingCity`، `billingPostcode`؛ `retryCount`، `retryAt`، `retryReason`).
- حقول لا تستخدمها إلا طرق قليلة، وطرق لا تستخدم إلا حقولًا قليلة. ولو رسمت رسمًا لأي الطرق تلمس أي الحقول، لانقسم إلى عناقيد.
- مُنشئات بقوائم معاملات طويلة وكود إعداد لا يحتاجه معظم المستدعين.
- اسم الصنف مبهم أو يحمل لاحقة مثل `Manager`، أو `Service`، أو `Helper`، أو `Processor` لأنه لا اسم أكثر تحديدًا يلائم كل ما يفعله.
- يستخدم مستدعون مختلفون مجموعات فرعية منفصلة من الطرق العامة.
- أسباب تغيير كثيرة غير مترابطة: يظهر الصنف في إيداعات عن الفوترة، والبريد، والتقارير على حد سواء (وهذا [التغيير المتشعب](../التغيير-المتشعب/)).
- تحتاج الاختبارات تجهيزات كبيرة، ويفشل اختبار لميزة بسبب تغيير في ميزة غير مترابطة في الصنف نفسه.
- ينمو الملف في كل طلب سحب تقريبًا، وتعارضات الدمج فيه روتينية.

## لماذا يضر

الصنف وحدة فهم. حين تفتحه، تتوقع أن تحمل غرضه في رأسك. والصنف ذو المسؤوليات الخمس يجبرك على تحميلها الخمس كلها لتغيير أيٍّ منها، لأنك لا تستطيع بسهولة معرفة أي الحقول تعتمد عليها فعلًا الطريقة التي تعدّلها.

وتُخفي الأصناف الكبيرة أيضًا **المفاهيم**. عنقود حقول باسم `cardLast4`، و`cardBrand`، و`cardExpiryMonth`، و`cardExpiryYear` وسيلة دفع لم تحصل أبدًا على اسمها. ودون اسم، ليس لها اختبارات خاصة، ولا ثوابت (هل البطاقة المنتهية مسموحة؟)، ولا مكان للمنطق الذي ينتمي معها، فينتشر ذلك المنطق عبر طرق الصنف الكبير ويتكرر كثيرًا.

وهي **تركّز التغيير والخطر**. كل ميزة تلمس الملف نفسه، ما يجعل المراجعات أبطأ، وتعارضات الدمج أكثر تكرارًا، والتراجعات أكثر احتمالًا، لأن تغييرًا موجهًا إلى مسؤولية قد يزعج أخرى عبر حالة مشتركة.

وهي **تقاوم إعادة الاستخدام والاختبار**. لا تستطيع إعادة استخدام منطق المطالبة بالدفع في مكان آخر دون جرّ كود الفوترة، والإشعارات، والاستمرارية الذي يجاوره. ولاختبار سلوك واحد عليك بناء الكائن كاملًا.

## الأسباب

- **التراكم.** تضيف كل ميزة «حقلًا واحدًا إضافيًا فقط» إلى الصنف المفتوح أصلًا في المحرر. ولا يبدو تغيير واحد سيئًا.
- **اسم يدعو كل شيء.** يستطيع `OrderManager` قبول أي كود متعلق بالطلبات، فيقبله.
- **الخوف من إنشاء أصناف.** تعامل بعض الفرق الأصناف الجديدة عبئًا، أو يجعل إطار عمل توصيلها محرجًا.
- **التفكير الإجرائي في لغة كائنية.** تُجمع البيانات والدوال عليها في صنف خدمة واحد لكل ميزة بدلًا من نمذجتها كعدة كائنات متعاونة.
- **مفردات مجال مفقودة.** لم يسمِّ أحد المفاهيم (جدول الفوترة، وسياسة إعادة المحاولة، ووسيلة الدفع)، فلا شيء للاستخراج إليه.

## مثال

لدى منصة اشتراكات صنف `Subscription`. بدأ صغيرًا. والآن يعالج الخطة، ودورة الفوترة، والبطاقة المخزنة، وإعادة محاولات الدفع الفاشل (المطالبة بالدفع)، ورسائل بريد العملاء.

```typescript
type Plan = "basic" | "pro" | "team";

export class Subscription {
  plan: Plan;
  seats: number;
  // billing cycle
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
  billingInterval: "month" | "year";
  // stored card
  cardBrand: string;
  cardLast4: string;
  cardExpiryMonth: number;
  cardExpiryYear: number;
  // dunning
  failedAttempts = 0;
  nextRetryAt: Date | null = null;
  // notifications
  customerEmail: string;
  lastReminderSentAt: Date | null = null;

  constructor(init: {
    plan: Plan; seats: number; start: Date; interval: "month" | "year"; email: string;
    card: { brand: string; last4: string; expMonth: number; expYear: number };
  }) {
    this.plan = init.plan;
    this.seats = init.seats;
    this.billingInterval = init.interval;
    this.currentPeriodStart = init.start;
    this.currentPeriodEnd = Subscription.addInterval(init.start, init.interval);
    this.customerEmail = init.email;
    this.cardBrand = init.card.brand;
    this.cardLast4 = init.card.last4;
    this.cardExpiryMonth = init.card.expMonth;
    this.cardExpiryYear = init.card.expYear;
  }

  priceCents(): number {
    const perSeat = { basic: 900, pro: 2900, team: 4900 }[this.plan];
    const monthly = perSeat * this.seats;
    return this.billingInterval === "year" ? monthly * 10 : monthly;
  }

  advancePeriod(): void {
    this.currentPeriodStart = this.currentPeriodEnd;
    this.currentPeriodEnd = Subscription.addInterval(this.currentPeriodStart, this.billingInterval);
  }

  cardExpiresBefore(date: Date): boolean {
    const expiry = new Date(Date.UTC(this.cardExpiryYear, this.cardExpiryMonth, 1));
    return expiry <= date;
  }

  recordFailedPayment(now: Date): void {
    this.failedAttempts++;
    const delayDays = [1, 3, 7][this.failedAttempts - 1];
    this.nextRetryAt = delayDays ? new Date(now.getTime() + delayDays * 86_400_000) : null;
  }

  shouldCancelForNonPayment(): boolean {
    return this.failedAttempts >= 3 && this.nextRetryAt === null;
  }

  renewalReminderText(): string {
    return `Your ${this.plan} plan renews on ${this.currentPeriodEnd.toDateString()} ` +
      `for $${(this.priceCents() / 100).toFixed(2)}, charged to ${this.cardBrand} ending ${this.cardLast4}.`;
  }

  private static addInterval(from: Date, interval: "month" | "year"): Date {
    const d = new Date(from);
    if (interval === "month") d.setUTCMonth(d.getUTCMonth() + 1);
    else d.setUTCFullYear(d.getUTCFullYear() + 1);
    return d;
  }
}
```

هذه حوالي 80 سطرًا فقط، لكن العناقيد مرئية بالفعل. `advancePeriod` و`addInterval` تلمسان حقول الفترة فقط. و`cardExpiresBefore` تلمس حقول البطاقة فقط. و`recordFailedPayment` و`shouldCancelForNonPayment` تلمسان حقول المطالبة فقط. وفي قاعدة كود حقيقية ينمو لكل عنقود حالاته الحدية (التقسيط، وتحديثات البطاقة، وفترات السماح)، ويتضاعف حجم الصنف كل بضعة أشهر.

تطبيق [استخراج صنف](../استخراج-صنف/) مرة لكل عنقود يعطي كل مفهوم اسمًا ومسكنًا:

```typescript
type Plan = "basic" | "pro" | "team";
type Interval = "month" | "year";

export class BillingPeriod {
  constructor(readonly start: Date, readonly interval: Interval) {}

  get end(): Date {
    const d = new Date(this.start);
    if (this.interval === "month") d.setUTCMonth(d.getUTCMonth() + 1);
    else d.setUTCFullYear(d.getUTCFullYear() + 1);
    return d;
  }

  next(): BillingPeriod {
    return new BillingPeriod(this.end, this.interval);
  }
}

export class PaymentCard {
  constructor(
    readonly brand: string,
    readonly last4: string,
    private readonly expMonth: number,
    private readonly expYear: number,
  ) {}

  expiresBefore(date: Date): boolean {
    return new Date(Date.UTC(this.expYear, this.expMonth, 1)) <= date;
  }

  describe(): string {
    return `${this.brand} ending ${this.last4}`;
  }
}

export class DunningSchedule {
  private static readonly retryDelaysDays = [1, 3, 7];
  #failedAttempts = 0;
  #nextRetryAt: Date | null = null;

  recordFailure(now: Date): void {
    this.#failedAttempts++;
    const delay = DunningSchedule.retryDelaysDays[this.#failedAttempts - 1];
    this.#nextRetryAt = delay ? new Date(now.getTime() + delay * 86_400_000) : null;
  }

  get nextRetryAt(): Date | null { return this.#nextRetryAt; }
  get exhausted(): boolean { return this.#failedAttempts >= DunningSchedule.retryDelaysDays.length && this.#nextRetryAt === null; }
}

export class Subscription {
  readonly dunning = new DunningSchedule();

  constructor(
    readonly plan: Plan,
    readonly seats: number,
    public period: BillingPeriod,
    public card: PaymentCard,
    readonly customerEmail: string,
  ) {}

  priceCents(): number {
    const perSeat = { basic: 900, pro: 2900, team: 4900 }[this.plan];
    return perSeat * this.seats * (this.period.interval === "year" ? 10 : 1);
  }

  renew(): void {
    this.period = this.period.next();
  }
}

export function renewalReminderText(sub: Subscription): string {
  return `Your ${sub.plan} plan renews on ${sub.period.end.toDateString()} ` +
    `for $${(sub.priceCents() / 100).toFixed(2)}, charged to ${sub.card.describe()}.`;
}

// Usage
const sub = new Subscription(
  "pro", 4,
  new BillingPeriod(new Date(Date.UTC(2026, 0, 15)), "month"),
  new PaymentCard("Visa", "4242", 3, 2027),
  "billing@acme.example",
);
sub.dunning.recordFailure(new Date());
if (sub.card.expiresBefore(sub.period.end)) console.log("Ask the customer to update their card");
console.log(renewalReminderText(sub));
```

كل صنف جديد صغير بما يكفي لاختباره بشمول: `BillingPeriod.next` عبر نهايات الأشهر والسنوات الكبيسة، و`DunningSchedule` عبر أعداد إعادة المحاولة، و`PaymentCard.expiresBefore` عند الشهر الحدي. وانكمش `Subscription` إلى الخطة، والمقاعد، والسعر، وهو ما وعد به الاسم. وانتقل نص التذكير إلى دالة، لأن تنسيق نص البريد اهتمام عرض يتغير لأسباب مختلفة عن قواعد الفوترة.

## عمليات إعادة الهيكلة المفيدة

- [استخراج صنف](../استخراج-صنف/): الأداة الرئيسية. جد عنقود حقول والطرق التي تستخدمها، وانقلها إلى صنف جديد.
- [استخراج صنف أعلى](../استخراج-صنف-أعلى/): حين يكون العنقود سلوكًا مشتركًا مع أصناف أخرى، اسحبه إلى أب مشترك. وفضّل التفويض حين تكون علاقة «هو نوع من» مشكوكًا فيها.
- [استبدال رمز النوع بأصناف فرعية](../استبدال-رمز-النوع-بأصناف-فرعية/): حين تنطبق حقول وطرق على بعض أنواع الكائنات فقط (خطط «team» فقط لها مديرو مقاعد)، قسّم حسب النوع.
- [استبدال الشرط بتعدد الأشكال](../استبدال-الشرط-بتعدد-الأشكال/): حين يكون الصنف كبيرًا بسبب تبديلات متكررة على حقل نوع.
- [إدخال كائن معاملات](../إدخال-كائن-معاملات/): الحقول التي تنتقل دائمًا معًا، إشارة [كتل البيانات](../كتل-البيانات/)، كثيرًا ما تصبح أول صنف مستخرج.
- [استخراج دالة](../استخراج-دالة/) و[نقل دالة](../نقل-دالة/): فكّك الطرق الطويلة أولًا، حتى ترى أي الحقول تستخدمها كل قطعة فعلًا، ثم انقل القطع إلى مساكنها الجديدة.

حيلة مفيدة من Fowler: انظر كيف يستخدم العملاء الصنف. إن استخدم عملاء مختلفون مجموعات فرعية مختلفة من ميزاته، فكل مجموعة فرعية مرشحة لصنف منفصل.

## متى تستخدمه

ترك صنف كبيرًا خيار معقول حين:

- يكون الصنف مفهومًا متماسكًا واحدًا بسمات كثيرة طبيعيًا، مثل كائن نقل بيانات مولَّد لحمولة واجهة برمجية خارجية كبيرة.
- يكون [الواجهة](../الواجهة/) التي تقدم عن قصد واجهة واسعة وبسيطة فوق عدة أنظمة فرعية، وكل طريقة تفويض قصير.
- يكون كودًا مولَّدًا (protocol buffers، ونماذج ORM، ومخرجات المحللات) لا تعدّله يدويًا.
- يكون الكود مجدولًا للحذف أو الاستبدال قريبًا، وتقسيمه لن يضيف إلا تقلبًا.
- سيبعثر التقسيم خوارزمية مقترنة بإحكام (آلة حالات، أو حلّال رقمي) عبر أصناف ستحتاج حينها مشاركة كل حالتها على أي حال.

## متى لا تستخدمه

قسّم الصنف حين:

- تستطيع تسمية مسؤوليتين متمايزتين أو أكثر، وتنقسم الحقول إلى عناقيد على تلك الخطوط.
- تظل تغييرات لميزات غير مترابطة تهبط في الملف نفسه، وتتباطأ المراجعات أو الدمج بسببها.
- تتطلب اختبارات سلوك واحد إعداد حالة لعدة سلوكيات أخرى.
- تتكرر المجموعة الصغيرة نفسها من الحقول أو تُمرَّر في مكان آخر.
- ينمو الصنف نحو [كائن الإله](../كائن-الإله/) يعتمد عليه باقي النظام.

## أنماط ذات صلة

- [كائن الإله](../كائن-الإله/): النمط المضاد في نهاية هذا الطريق، حيث يعرف صنف واحد معظم النظام ويتحكم فيه. والصنف الكبير الرائحة المحلية؛ وكائن الإله العاقبة المعمارية.
- [التغيير المتشعب](../التغيير-المتشعب/): صنف واحد يتغير لأسباب مختلفة كثيرة. كثيرًا ما تكون المشكلة نفسها مرئية من تاريخ الإصدارات بدلًا من المصدر.
- [الدالة الطويلة](../الدالة-الطويلة/): النظير على مستوى الطريقة، ويوجد كثيرًا داخل الأصناف الكبيرة.
- [كتل البيانات](../كتل-البيانات/): مجموعات حقول تنتقل معًا وتريد أن تصبح صنفها الخاص.
- [مبدأ المسؤولية الواحدة](../مبدأ-المسؤولية-الواحدة/): المبدأ الذي يخبرك أين تقطع.
- [التماسك العالي](../التماسك-العالي/): مبدأ GRASP الذي يستعيده التقسيم.
- [العنصر الكسول](../العنصر-الكسول/): الرائحة المعاكسة، صنف أصغر من أن يستحق وجوده. ولا تبالغ في التصحيح إلى عشرات الأصناف التافهة.

## المراجع وقراءات إضافية

- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018، الفصل 3، «Bad Smells in Code» (كُتب مع Kent Beck). <https://martinfowler.com/books/refactoring.html>
- Martin Fowler، كتالوج عمليات إعادة الهيكلة على الإنترنت، «Extract Class». <https://refactoring.com/catalog/extractClass.html>
- Robert C. Martin، *Clean Code: A Handbook of Agile Software Craftsmanship*، Prentice Hall، 2008، الفصل 10، «Classes».
- Robert C. Martin، *Agile Software Development, Principles, Patterns, and Practices*، Prentice Hall، 2002. مصدر مبدأ المسؤولية الواحدة كما يُصاغ عادةً.
- William J. Brown وRaphael C. Malveau وHays W. McCormick III وThomas J. Mowbray، *AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*، Wiley، 1998. يصف «The Blob».
- Craig Larman، *Applying UML and Patterns*، الطبعة الثالثة، Prentice Hall، 2004. مبادئ GRASP، بما فيها High Cohesion.
- William C. Wake، *Refactoring Workbook*، Addison-Wesley، 2003.
- Wikipedia، «God object». <https://en.wikipedia.org/wiki/God_object>
- Wikipedia، «Code smell». <https://en.wikipedia.org/wiki/Code_smell>
