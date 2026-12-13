---
title: التماسك العالي
slug: التماسك-العالي
category: grasp
kind: pattern
summary: أسند المسؤوليات بحيث يقوم كل صنف بمجموعة مركّزة وثيقة الترابط من الأشياء ويبقى مفهومًا وقابلًا للصيانة وإعادة الاستخدام.
aliases:
  - التماسك العالي
  - High Cohesion
tags:
  - grasp
  - cohesion
  - modularity
  - responsibility-assignment
related:
  - الاقتران-المنخفض
  - خبير-المعلومات
  - الاصطناع-الخالص
  - مبدأ-المسؤولية-الواحدة
  - كائن-الإله
  - الصنف-الكبير
  - التغيير-المتشعب
  - استخراج-صنف
---
# التماسك العالي

## ملخص

التماسك العالي هو مبدأ GRASP (General Responsibility Assignment Software Patterns) الذي يُبقي كل صنف مركّزًا. يقيس [التماسك](https://en.wikipedia.org/wiki/Cohesion_(computer_science)) مدى قوة انتماء مسؤوليات عنصر بعضها إلى بعض. وحين تسند مسؤولية جديدة، فضّل الخيار الذي يُبقي كل صنف يقوم بنوع واحد من العمل جيدًا، حتى تبقى الأصناف صغيرة بما يكفي لفهمها، وتتغير لسبب واحد، وتُعاد استخدامًا دون جرّ أمتعة غير ذات صلة.

## الغرض

إبقاء مسؤوليات كل عنصر تصميم وثيقة الترابط ومقدار عمله قابلًا للإدارة، حتى يبقى التعقيد تحت السيطرة. ومثل [الاقتران المنخفض](../الاقتران-المنخفض/)، يقدّمه لارمان مبدأً تقييميًا: تستخدمه للحكم على الإسنادات البديلة، ولتقرير متى سيُثقل الخيار البديهي صنفًا.

## المشكلة

تفوتر شركة برمجيات اشتراكات عملاءها شهريًا. وعلى مدى ثلاث سنوات، صار صنف واحد المكان لأي شيء يخص حساب عميل:

```typescript
class AccountManager {
  async register(email: string, password: string) { /* hash password, insert row, send welcome email */ }
  async changePlan(accountId: string, planId: string) { /* prorate, update row, call payment provider */ }
  async renderInvoicePdf(invoiceId: string) { /* 200 lines of layout code */ }
  async exportCsvForFinance(month: string) { /* query, format, upload to storage */ }
  async resetPassword(token: string, newPassword: string) { /* verify token, hash, update */ }
  isEligibleForTrial(email: string) { /* domain blocklist, previous trials */ }
  // ...41 more methods
}
```

له 47 طريقة، و19 تبعية في المُنشئ، و3,400 سطر. يحرّره فريق الفوترة، وفريق الهوية، وفريق أدوات المالية كلهم في كل دورة عمل، وتعارضات الدمج روتينية. وتغيير تخطيط PDF يتطلب مراجعة ملف يجزّئ كلمات المرور أيضًا. وتحتاج اختبارات وحدته إلى محاكاة كل متعاونيه التسعة عشر، حتى لاختبار أهلية الفترة التجريبية. ولا يستطيع أحد أن يقول في جملة واحدة ما يفعله الصنف، وهذه أوثق علامة على التماسك المنخفض. هذا [كائن الإله](../كائن-الإله/)، ونما طريقة معقولة المظهر واحدة في كل مرة.

## السياق والقوى المؤثرة

- **الموطن البديهي كثيرًا ما يكون مشغولًا أصلًا.** يشير [خبير المعلومات](../خبير-المعلومات/) إلى الصنف الذي يحمل البيانات، وأصناف المجال المركزية تحمل بيانات كثيرة.
- **العمل المترابط ينتمي معًا.** التقسيم المفرط في الدقة يبعثر مفهومًا واحدًا عبر أصناف كثيرة ويرفع الاقتران.
- **العمل غير المترابط يتغير لأسباب مختلفة.** قواعد الفوترة، والمصادقة، وعرض المستندات تتطور بجداول منفصلة، كثيرًا ما تقودها فرق منفصلة.
- **للفهم ميزانية.** الصنف الذي تستطيع قراءته والاحتفاظ به في رأسك أسهل في التغيير بأمان من صنف عليك البحث فيه.
- **إعادة الاستخدام تحتاج إلى تركيز.** لا تستطيع إعادة استخدام منطق التقسيم التناسبي في أداة عروض أسعار إن كان ملحومًا بتجزئة كلمات المرور وتخطيط PDF.

## الحل

حين تسند مسؤولية، اختر الخيار الذي يُبقي التماسك عاليًا: ينبغي أن يكون لكل صنف مجموعة صغيرة من المسؤوليات تدور حول الشيء نفسه وتُستخدم معًا. وحين يبدأ صنف بالقيام بعدة أنواع من العمل، قسّمه على الخطوط التي يختلف عندها العمل.

أسئلة مفيدة:

- **هل تستطيع وصف الصنف في جملة واحدة دون «و»؟** «يحسب التقسيم التناسبي لتغييرات الخطط» متماسك. و«يدير الحسابات» يخفي دزينة من المهام.
- **هل تستخدم الطرق الحقول نفسها؟** إن كان نصف الطرق يستخدم حقول كلمات المرور والنصف الآخر حقول الفواتير، فهناك صنفان في الداخل.
- **من يطلب التغييرات؟** إن طلبت عدة مجموعات من الناس تغييرات على الصنف نفسه لأسباب مختلفة، فذلك الصنف يخلط الاهتمامات. ويصوغ [مبدأ المسؤولية الواحدة](../مبدأ-المسؤولية-الواحدة/) لروبرت سي. مارتن هذا بعبارة «سبب واحد للتغيير».
- **هل العمل من أنواع مختلفة؟** قواعد المجال، والاستمرارية، والعرض، والتكامل أنواع مختلفة من العمل وتنتمي عادةً إلى أصناف مختلفة، ما يعني كثيرًا إدخال [الاصطناع الخالص](../الاصطناع-الخالص/).

يرتب مقياس التصميم البنيوي الكلاسيكي (ستيفنز ومايرز وكونستانتين، ثم يوردن وكونستانتين لاحقًا) التماسك من الأسوأ إلى الأفضل: العرضي (أشياء غير مترابطة جُمعت بالصدفة)، والمنطقي (جُمعت لأنها من الفئة نفسها، مثل «كل عمليات التصدير»)، والزمني (تعمل في الوقت نفسه، مثل مهام بدء التشغيل)، والإجرائي، والتواصلي (تعمل على البيانات نفسها)، والتسلسلي (مخرجات أحدها تغذي التالي)، والوظيفي (كل شيء يساهم في مهمة واحدة محددة جيدًا). استهدف التماسك الوظيفي أو التواصلي.

## البنية

```mermaid
classDiagram
    class AccountRegistration {
        +register(email, password) Promise~Account~
    }
    class TrialEligibility {
        +isEligible(email) Promise~boolean~
    }
    class PlanChange {
        +change(accountId, planId, today) Promise~Proration~
    }
    class ProrationCalculator {
        +prorate(current, next, period, today) Proration
    }
    class InvoicePdfRenderer {
        +render(invoice) Promise~Uint8Array~
    }
    class FinanceExport {
        +exportMonth(month) Promise~string~
    }
    AccountRegistration --> TrialEligibility
    PlanChange --> ProrationCalculator
```

صار كل صنف يجيب عن اهتمام واحد ومجموعة واحدة من أصحاب المصلحة. `ProrationCalculator` حساب خالص ويمكن أن تعيد استخدامه أداة عروض أسعار. و`InvoicePdfRenderer` يعرف التخطيط ولا شيء عن كلمات المرور. وتُظهر الأسهم القليلة أن التقسيم على طول الدروز الحقيقية لم ينشئ شبكة من التبعيات الجديدة.

## مثال

تصبح قاعدة التقسيم التناسبي، المدفونة سابقًا داخل `changePlan`، صنفًا صغيرًا متماسكًا وظيفيًا:

```typescript
interface Plan { id: string; monthlyPriceCents: number }
interface BillingPeriod { start: Date; end: Date }
interface Proration { creditCents: number; chargeCents: number; netCents: number }

const DAY_MS = 86_400_000;

class ProrationCalculator {
  prorate(current: Plan, next: Plan, period: BillingPeriod, today: Date): Proration {
    const totalDays = Math.round((period.end.getTime() - period.start.getTime()) / DAY_MS);
    const remainingDays = Math.max(0, Math.round((period.end.getTime() - today.getTime()) / DAY_MS));
    const fraction = remainingDays / totalDays;
    const creditCents = Math.round(current.monthlyPriceCents * fraction);
    const chargeCents = Math.round(next.monthlyPriceCents * fraction);
    return { creditCents, chargeCents, netCents: chargeCents - creditCents };
  }
}
```

تنسّق حالة استخدام تغيير الخطة الخطوات لكنها تفوّض كل نوع من العمل. وتبعياتها كلها تخص تغيير الخطط:

```typescript
interface Account { id: string; planId: string; period: BillingPeriod; paymentCustomerId: string }
interface Accounts { get(id: string): Promise<Account>; updatePlan(id: string, planId: string): Promise<void> }
interface Plans { get(id: string): Promise<Plan> }
interface Payments { charge(customerId: string, amountCents: number, description: string): Promise<void> }

class PlanChange {
  constructor(
    private readonly accounts: Accounts,
    private readonly plans: Plans,
    private readonly payments: Payments,
    private readonly proration = new ProrationCalculator(),
  ) {}

  async change(accountId: string, newPlanId: string, today: Date): Promise<Proration> {
    const account = await this.accounts.get(accountId);
    if (account.planId === newPlanId) throw new Error("already on this plan");
    const [current, next] = await Promise.all([this.plans.get(account.planId), this.plans.get(newPlanId)]);

    const result = this.proration.prorate(current, next, account.period, today);
    if (result.netCents > 0) {
      await this.payments.charge(account.paymentCustomerId, result.netCents, `Upgrade to ${next.id}`);
    }
    await this.accounts.updatePlan(accountId, newPlanId);
    return result;
  }
}
```

الاستخدام واختبار للقاعدة، دون أي محاكاة لأن الحاسبة بلا تبعيات:

```typescript
const calc = new ProrationCalculator();
const result = calc.prorate(
  { id: "starter", monthlyPriceCents: 2_000 },
  { id: "team", monthlyPriceCents: 5_000 },
  { start: new Date("2026-06-01"), end: new Date("2026-07-01") },
  new Date("2026-06-16"),
);
// 15 of 30 days remain: credit 1000, charge 2500, net 1500
console.log(result); // { creditCents: 1000, chargeCents: 2500, netCents: 1500 }
```

تنتقل المسؤوليات الأخرى لـ`AccountManager` القديم بالطريقة نفسها: إعادة تعيين كلمة المرور والتسجيل إلى وحدة هوية، وعرض PDF إلى وحدة مستندات، وتصدير المالية إلى مهمة تقارير. ولكل صنف جديد ثلاث أو أربع تبعيات بدلًا من تسع عشرة. وصار فريق الفوترة يحرّر أصناف الفوترة؛ وفريق الهوية أصناف الهوية؛ ولم تعد تغييراتهم تتصادم.

## متى تستخدمه

- دائمًا، فحصًا عند تقرير أين تذهب مسؤولية جديدة. اسأل هل تلائم ما يفعله الصنف المرشح أصلًا.
- حين يكبر صنف ويظل يكبر: رائحة [الصنف الكبير](../الصنف-الكبير/).
- حين تظل أنواع مختلفة من التغييرات تحط في الصنف نفسه: رائحة [التغيير المتشعب](../التغيير-المتشعب/).
- حين يحتاج صنف إلى تبعيات كثيرة غير مترابطة، أو تحتاج اختباراته إلى محاكاة كثيرة لممارسة أي طريقة واحدة.
- حين تحرّر عدة فرق الملف نفسه لأسباب غير مترابطة وتتصادم في الدمج.
- حين تريد إعادة استخدام قطعة منطق (حساب، أو تحقق) متشابكة حاليًا مع البنية التحتية.

## متى لا تستخدمه

- حين يفصل التقسيم أشياء تتغير معًا دائمًا، فيفرض على كل تغيير لمس عدة أصناف صغيرة جدًا: وهذا يقايض التماسك المنخفض بـ[جراحة البندقية](../جراحة-البندقية/).
- حين يكون الصنف صغيرًا ومقروءًا أصلًا؛ فاستخراج طريقة من سطرين إلى صنف خاص بها يضيف كلفة تنقل بلا مكسب.
- حين تقسّم حسب الطبقة التقنية داخل مفهوم واحد («صنف قراءة» و«صنف تعيين»)، وهذا يخفض التماسك بدلًا من رفعه.
- حين تكون الشيفرة [نص المعاملة](../نص-المعاملة/) متماسكًا لحالة استخدام بسيطة؛ فالإجراء الواحد الذي يقوم بمهمة واحدة متماسك حتى إن لمس عدة جداول.
- في الشيفرة الحرجة للأداء حيث تهم محلية البيانات أكثر من الفصل المفاهيمي، ويُظهر التحليل ذلك.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| الأصناف سهلة التسمية والفهم والمراجعة | أصناف وملفات أكثر للتنقل |
| التغييرات لسبب واحد تلمس مكانًا واحدًا | التقسيم المفرط يبعثر مفهومًا واحدًا ويرفع الاقتران |
| الأصناف المركّزة سهلة الاختبار وإعادة الاستخدام | إيجاد الدروز الصحيحة يتطلب فهم المجال والتكرار |
| تتصادم الفرق أقل في الشيفرة المشتركة | قد تحتاج حالة استخدام إلى منسّق لخياطة الأصناف المركّزة معًا |
| يدعم الاقتران المنخفض: تحتاج الأصناف المركّزة إلى متعاونين أقل | التفتيت المفرط ينتج «شيفرة رافيولي» يصعب تتبعها من البداية إلى النهاية |

التوتر المحوري مع الاقتران المنخفض ومع خبير المعلومات. يدفع الخبير السلوك نحو الصنف ذي البيانات؛ ويدفع التماسك في الاتجاه المعاكس حين يكون ذلك السلوك نوعًا مختلفًا من العمل. وتقسيم صنف يرفع التماسك لكنه قد يرفع الاقتران إن مر التقسيم عبر مفهوم بدلًا من بين المفاهيم. والهدف وحدات قوية من الداخل ومرخية فيما بينها: قسّم على الخطوط التي تختلف عندها أسباب التغيير، وأبقِ معًا ما يتغير معًا.

## ملاحظات التنفيذ

- **استخدم الأسماء اختبارًا.** إن كان أفضل اسم تجده `Manager` أو `Helper` أو `Utils` أو `Processor`، فالصنف على الأرجح يفتقر إلى غرض واحد.
- **انظر إلى استخدام الحقول.** الطرق التي تلمس مجموعات منفصلة من الحقول تقسيم ينتظر الحدوث. ويؤتمت مقياس LCOM (Lack of Cohesion in Methods) لتشيدامبر وكيميرر هذا الفحص، وإن كان إشارة تقريبية لا هدفًا.
- **قسّم بإعادات الهيكلة.** [استخراج صنف](../استخراج-صنف/) و[نقل دالة](../نقل-دالة/) هما الخطوتان الآليتان؛ نفّذهما تحت الاختبارات، مسؤولية واحدة في كل مرة.
- **ينطبق التماسك على كل مقياس.** الدوال، والأصناف، والوحدات، والحزم، والخدمات كلها تستفيد منه. و[مبدأ الإغلاق المشترك](../مبدأ-الإغلاق-المشترك/) هو النسخة على مستوى الحزم: اجمع الأصناف التي تتغير معًا.
- **افصل أنواع العمل أولًا.** أسرع مكسب في التماسك في أغلب قواعد الشيفرة سحب شيفرة الاستمرارية، والتنسيق، والتكامل خارج أصناف المجال.
- **اقبل تماسكًا معتدلًا للمنسّقين.** ينسّق المتحكم أو خدمة التطبيق عدة خطوات لحالة استخدام واحدة؛ وهو متماسك حول حالة الاستخدام وإن لمس عدة متعاونين.

## استخدامات معروفة

- تفصل المعماريات الطبقية العرض، والتطبيق، والمجال، والوصول إلى البيانات حتى يكون لكل طبقة مسؤوليات متماسكة.
- مجموعة أدوات Unix (`grep` و`sort` و`uniq` و`cut`) مثال معروف على برامج صغيرة يفعل كلٌّ منها شيئًا واحدًا.
- تطبّق السياقات المحدودة في التصميم الموجّه بالمجال التماسك على مستوى نماذج وفرق كاملة.

## أنماط ذات صلة

- [الاقتران المنخفض](../الاقتران-المنخفض/): المبدأ الشريك؛ يصفان معًا بنية وحدات جيدة.
- [خبير المعلومات](../خبير-المعلومات/): المبدأ الذي يفحصه التماسك العالي ويتغلب عليه أكثر من غيره.
- [الاصطناع الخالص](../الاصطناع-الخالص/): العلاج المعتاد حين سيخفض الخبير التماسك، باختراع صنف مركّز.
- [مبدأ المسؤولية الواحدة](../مبدأ-المسؤولية-الواحدة/): إعادة صياغة روبرت سي. مارتن للتماسك بمصطلحات أسباب التغيير.
- [كائن الإله](../كائن-الإله/): النمط المضاد لصنف ذي تماسك منخفض جدًا.
- [الصنف الكبير](../الصنف-الكبير/): رائحة الشيفرة التي تشير أكثر من غيرها إلى تماسك منخفض.
- [التغيير المتشعب](../التغيير-المتشعب/): رائحة صنف واحد يتغير لأسباب كثيرة مختلفة.
- [استخراج صنف](../استخراج-صنف/): إعادة الهيكلة التي ترفع التماسك بتقسيم صنف.

## المراجع وقراءات إضافية

- Craig Larman، *Applying UML and Patterns: An Introduction to Object-Oriented Analysis and Design and Iterative Development*، الطبعة الثالثة، Prentice Hall، 2004. التماسك العالي مبدأً تقييميًا في GRASP.
- W. P. Stevens وG. J. Myers وL. L. Constantine، «Structured Design»، *IBM Systems Journal*، المجلد 13، العدد 2، 1974. يقدّم التماسك إلى جانب الاقتران.
- Edward Yourdon وLarry L. Constantine، *Structured Design: Fundamentals of a Discipline of Computer Program and Systems Design*، Prentice Hall، 1979. مستويات التماسك بالتفصيل.
- Shyam R. Chidamber وChris F. Kemerer، «A Metrics Suite for Object Oriented Design»، *IEEE Transactions on Software Engineering*، المجلد 20، العدد 6، 1994. يعرّف LCOM.
- Robert C. Martin، *Agile Software Development: Principles, Patterns, and Practices*، Prentice Hall، 2002. مبدأ المسؤولية الواحدة ومبادئ تماسك الحزم.
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. الصنف الكبير، والتغيير المتشعب، واستخراج الصنف. <https://martinfowler.com/books/refactoring.html>
- ويكيبيديا، «Cohesion (computer science)». <https://en.wikipedia.org/wiki/Cohesion_(computer_science)>
- ويكيبيديا، «GRASP (object-oriented design)». <https://en.wikipedia.org/wiki/GRASP_(object-oriented_design)>
