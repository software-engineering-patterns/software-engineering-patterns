---
title: استبدال الدالة بأمر
slug: استبدال-الدالة-بأمر
category: refactorings
kind: refactoring
summary: حوّل دالة إلى كائن بدالة execute، حتى تصبح متغيراتها المحلية حقولًا ويمكن تقسيم المنطق، أو توسيعه، أو التراجع عنه، أو تشغيله لاحقًا.
aliases:
  - استبدال الدالة بأمر
  - استبدال الطريقة بكائن طريقة
  - كائن الطريقة
  - Replace Function with Command
  - Replace Method with Method Object
  - Method Object
tags:
  - refactoring
  - functions
  - objects
  - decomposition
related:
  - استبدال-الأمر-بدالة
  - الأمر
  - استخراج-دالة
  - الدالة-الطويلة
  - دمج-الدوال-في-صنف
  - تقسيم-المرحلة
  - استبدال-المتغير-المؤقت-باستعلام
  - الإغلاق
---
# استبدال الدالة بأمر

## ملخص

ينقل استبدال الدالة بأمر دالة إلى صنف خاص بها. تصبح معاملات الدالة وسائط مُنشئ، ويصبح جسمها دالة `execute`، ويمكن أن تصبح متغيراتها المحلية حقولًا. ويسمّي Fowler مثل هذا الكائن أمرًا. والمكسب مرونة تفتقدها الدالة العادية: يمكنك تقسيم جسم متشابك إلى دوال صغيرة تتشارك الحالة عبر الحقول، وإعادة تعريف خطوات في أصناف فرعية، وإضافة عمليات مثل التراجع، وإنشاء الأمر في مكان وتشغيله في آخر. وفي الطبعة الأولى من *Refactoring* كان هذا Replace Method with Method Object (استبدال الطريقة بكائن طريقة)، نسبة إلى نمط Method Object لـKent Beck. وعكسه [استبدال الأمر بدالة](../استبدال-الأمر-بدالة/).

## الدافع

الدوال الخيار الافتراضي الصحيح. إنها بسيطة، وتتركّب، ويرى القارئ كل ما يدخل وما يخرج. ويصرّح Fowler بأنك ينبغي أن تلجأ إلى الأمر فقط حين تحتاج شيئًا لا تستطيع الدالة إعطاءه. لكن تلك الحاجات حقيقية:

- **دالة طويلة تقاوم [استخراج دالة](../استخراج-دالة/).** السبب المعتاد لصعوبة تقسيم دالة أن أجزاءها تقرأ وتكتب متغيرات محلية مشتركة كثيرة. وكل استخراج سيحتاج خمسة معاملات وثلاث قيم معادة. وفي الأمر، تصبح تلك المتغيرات المحلية حقولًا، وتستطيع كل دالة مستخرجة قراءتها وتحديثها دون تمرير شيء. وهذا سبب Beck الأصلي لنمط Method Object في *Smalltalk Best Practice Patterns*.
- **عمليات متكاملة.** يمكن أن يحمل الأمر `undo` إلى جانب `execute`، ويحتفظ بالبيانات اللازمة لعكس نفسه، أو يبلّغ عن التقدم. والدالة ليس لديها مكان تحتفظ فيه بذلك.
- **دورة حياة منفصلة عن الاستدعاء.** يمكنك بناء أمر في مكان، والتحقق منه، ووضعه في طابور، وتسجيله، وتنفيذه لاحقًا أو في مكان آخر. وتعيش المعاملات في الحقول حتى ذلك الحين.
- **التخصيص عبر الوراثة.** تصبح الخطوات دوالًا يستطيع صنف فرعي إعادة تعريفها، وهذا شكل نمط Template Method.
- **إعدادات أغنى.** يمكن أن يأخذ الأمر إعدادات اختيارية عبر دوال التعيين أو باني قبل أن يعمل، حيث ستحتاج الدالة قائمة معاملات اختيارية تطول باستمرار.

### عملية إعادة الهيكلة هذه مقابل نمط الأمر

يوجد نمط التصميم [الأمر](../الأمر/) من كتاب عصابة الأربعة لفصل الكائن الذي يطلق طلبًا عن الكائن الذي ينفذه: عناصر القوائم، ومكدسات التراجع، وطوابير المهام، وتسجيل الماكرو. وتتشارك تلك الأوامر عادةً واجهة مثل `execute(): void` حتى يعاملها المستدعي بشكل موحد.

يستعير استبدال الدالة بأمر الشكل لكن غالبًا بهدف أضيق. في معظم الأحيان تطبقه للحصول على حقول مكان المتغيرات المحلية لتتمكن من تفكيك دالة صعبة. وقد يكون هناك موضع استدعاء واحد فقط، ولا مستدعٍ وسيط، ولا تراجع. ويسمى الكائن الناتج أحيانًا كائن طريقة أو كائن دالة، تمييزًا له عن مشارك كامل في نمط الأمر. وحالما تملك الكائن، فتنميته إلى نمط أمر حقيقي (بإضافة واجهة مشتركة، أو طابور، أو تراجع) خطوة صغيرة، لكنك لست مضطرًا لاتخاذها.

وفي JavaScript وTypeScript، تعطيك [الإغلاقات](../الإغلاق/) خيارًا ثالثًا. الدالة التي تعيد كائنًا من دوال داخلية تغلق على متغيرات مشتركة تستطيع حل مشكلة المتغيرات المحلية المشتركة أيضًا. وتميل الأصناف إلى الوضوح أكثر حين تكثر الخطوات، وتجعل الحالة مرئية في قائمة حقول واحدة.

## الخطوات

1. **أنشئ صنفًا فارغًا للدالة.** سمّه باسم الدالة أو بما تحسبه، مثل `CommissionCalculation` أو `CommissionCalculator`.
2. **استخدم [نقل دالة](../نقل-دالة/) لنقل الدالة إلى الصنف.** أبقِ الدالة الأصلية دالة توجيه حتى النهاية، حتى لا يحتاج المستدعون التغيير بعد. وسمّ الدالة وفق عُرف يستخدمه فريقك للأوامر: `execute`، أو `run`، أو `call`، أو شيء خاص بالمجال مثل `calculate`.
3. **فكّر في جعل كل معامل حقلًا يُضبط في المُنشئ.** المعاملات التي تحتاجها كل خطوة تنتمي إلى المُنشئ. وإن كان الأمر مقصودًا أن يُعد ثم يُنفذ، فأبقِ في المُنشئ البيانات المطلوبة فقط.
4. **شغّل الاختبارات.** لم يتغير السلوك؛ الشكل فقط.
5. **حوّل المتغيرات المحلية إلى حقول واحدًا تلو الآخر،** حيث يساعد ذلك الاستخراج. ثم استخدم [استخراج دالة](../استخراج-دالة/) على أجزاء من `execute`، التي تستطيع الآن قراءة تلك الحقول وكتابتها مباشرة. وشغّل الاختبارات بعد كل استخراج.
6. **قرر بشأن دالة التوجيه.** أبقِها إن كان المستدعون لا ينبغي أن يعرفوا عن الصنف، أو ضمّنها إن كانوا يستفيدون من حمل الأمر.

تحويل المتغيرات المحلية إلى حقول يقايض تدفق البيانات الصريح بالراحة. افعله فقط للمتغيرات التي تحتاجها عدة دوال مستخرجة. والحقل الذي تستخدمه دالة واحدة فقط ينبغي أن يبقى متغيرًا محليًا داخل تلك الدالة.

## مثال

تدفع مؤسسة مبيعات عمولات شهريًا. بدأ الحساب صغيرًا ونمت فيه القواعد على مر السنين: نسب متدرجة، ومكافأة للحسابات الجديدة، واستردادات للمبالغ المعادة، وسقف.

```typescript
interface Sale {
  id: string;
  amountCents: number;
  accountIsNew: boolean;
  refundedCents: number;
}

interface CommissionPlan {
  tiers: { upToCents: number; rate: number }[]; // ascending; last tier upToCents = Infinity
  newAccountBonusCents: number;
  capCents: number;
}

export function calculateCommission(sales: Sale[], plan: CommissionPlan): number {
  let netRevenue = 0;
  let newAccounts = 0;
  let clawback = 0;
  for (const sale of sales) {
    netRevenue += sale.amountCents - sale.refundedCents;
    if (sale.accountIsNew && sale.refundedCents === 0) newAccounts++;
    if (sale.refundedCents > 0 && sale.accountIsNew) clawback += plan.newAccountBonusCents / 2;
  }

  let commission = 0;
  let previousCap = 0;
  for (const tier of plan.tiers) {
    if (netRevenue <= previousCap) break;
    const inTier = Math.min(netRevenue, tier.upToCents) - previousCap;
    commission += inTier * tier.rate;
    previousCap = tier.upToCents;
  }

  commission += newAccounts * plan.newAccountBonusCents;
  commission -= clawback;
  commission = Math.max(0, Math.min(commission, plan.capCents));
  return Math.round(commission);
}
```

يريد فريق الرواتب الآن كشفًا يُظهر كل مكوّن (العمولة المتدرجة، والمكافأة، والاسترداد، وهل طُبّق السقف) حتى يرى المندوبون لماذا حصلوا على ما حصلوا عليه. واستخراج دوال لكل مكوّن محرج: `netRevenue`، و`newAccounts`، و`clawback` تنتجها حلقة واحدة وتُستهلك في عدة أماكن. وكل دالة مستخرجة ستحتاج تمرير عدة منها إليها، وسيحتاج الكشف إعادتها كلها.

**الخطوات من 1 إلى 4: انقل الدالة إلى صنف مع دالة توجيه.**

```typescript
export class CommissionCalculation {
  constructor(
    private readonly sales: readonly Sale[],
    private readonly plan: CommissionPlan,
  ) {}

  execute(): number {
    const { sales, plan } = this;
    let netRevenue = 0;
    let newAccounts = 0;
    let clawback = 0;
    for (const sale of sales) {
      netRevenue += sale.amountCents - sale.refundedCents;
      if (sale.accountIsNew && sale.refundedCents === 0) newAccounts++;
      if (sale.refundedCents > 0 && sale.accountIsNew) clawback += plan.newAccountBonusCents / 2;
    }
    let commission = 0;
    let previousCap = 0;
    for (const tier of plan.tiers) {
      if (netRevenue <= previousCap) break;
      commission += (Math.min(netRevenue, tier.upToCents) - previousCap) * tier.rate;
      previousCap = tier.upToCents;
    }
    commission += newAccounts * plan.newAccountBonusCents - clawback;
    return Math.round(Math.max(0, Math.min(commission, plan.capCents)));
  }
}

export function calculateCommission(sales: Sale[], plan: CommissionPlan): number {
  return new CommissionCalculation(sales, plan).execute();
}
```

**الخطوة 5: حوّل المتغيرات المحلية المشتركة إلى حقول، ثم استخرج.** تصبح المجاميع حقولًا تُحسب مرة؛ وتصبح كل قاعدة دالة صغيرة تقرؤها.

```typescript
export interface CommissionStatement {
  netRevenueCents: number;
  tieredCents: number;
  bonusCents: number;
  clawbackCents: number;
  capped: boolean;
  payoutCents: number;
}

export class CommissionCalculation {
  private netRevenue = 0;
  private newAccounts = 0;
  private clawback = 0;

  constructor(
    private readonly sales: readonly Sale[],
    private readonly plan: CommissionPlan,
  ) {}

  execute(): CommissionStatement {
    this.summarizeSales();
    const tiered = this.tieredCommission();
    const bonus = this.newAccounts * this.plan.newAccountBonusCents;
    const uncapped = tiered + bonus - this.clawback;
    const payout = Math.max(0, Math.min(uncapped, this.plan.capCents));
    return {
      netRevenueCents: this.netRevenue,
      tieredCents: Math.round(tiered),
      bonusCents: bonus,
      clawbackCents: this.clawback,
      capped: uncapped > this.plan.capCents,
      payoutCents: Math.round(payout),
    };
  }

  private summarizeSales(): void {
    for (const sale of this.sales) {
      this.netRevenue += sale.amountCents - sale.refundedCents;
      if (!sale.accountIsNew) continue;
      if (sale.refundedCents === 0) this.newAccounts++;
      else this.clawback += this.plan.newAccountBonusCents / 2;
    }
  }

  protected tieredCommission(): number {
    let commission = 0;
    let floor = 0;
    for (const tier of this.plan.tiers) {
      if (this.netRevenue <= floor) break;
      commission += (Math.min(this.netRevenue, tier.upToCents) - floor) * tier.rate;
      floor = tier.upToCents;
    }
    return commission;
  }
}
```

يُقرأ الاستخدام طبيعيًا، وتبقى الدالة القديمة للمستدعين الذين يريدون الرقم فقط:

```typescript
export function calculateCommission(sales: Sale[], plan: CommissionPlan): number {
  return new CommissionCalculation(sales, plan).execute().payoutCents;
}

const plan: CommissionPlan = {
  tiers: [
    { upToCents: 5_000_000, rate: 0.05 },
    { upToCents: Infinity, rate: 0.08 },
  ],
  newAccountBonusCents: 50_000,
  capCents: 1_500_000,
};

const statement = new CommissionCalculation(marchSales, plan).execute();
console.table(statement);
```

تفصيلان يجعلان هذه النسخة آمنة. أولًا، ينبغي استدعاء `execute` مرة واحدة لكل نسخة، لأن `summarizeSales` تراكم في الحقول. وتفرض فرق كثيرة ذلك بإنشاء الأمر وتنفيذه في تعبير واحد، كما في الأعلى، أو بحارس علم يرمي استثناء عند الاستدعاء الثاني. ثانيًا، `tieredCommission` هي `protected`، فيستطيع صنف فرعي `PartnerCommissionCalculation` إعادة تعريف منطق الشرائح لشركاء القنوات مع إعادة استخدام كل شيء آخر. ذلك النوع من التنويع كان سيحتاج معامل استدعاء راجع أو علمًا في نسخة الدالة.

حالما يهدأ الغبار، تحقق هل ما زلت تحتاج الصنف. إن كان المكسب الوحيد الكشف، فقد تقسم العمل الآن بـ[تقسيم المرحلة](../تقسيم-المرحلة/) إلى `summarize(sales)` نقية تعيد المجاميع و`commissionFrom(summary, plan)` نقية، ثم تطبّق [استبدال الأمر بدالة](../استبدال-الأمر-بدالة/). كان الأمر سقالة مفيدة للتفكيك؛ وليس عليه أن يكون التصميم النهائي.

## متى تستخدمه

- **حين تقاوم دالة طويلة الاستخراج بسبب متغيرات محلية مشتركة.** تحويل تلك المتغيرات إلى حقول يتيح لك الاستخراج بحرية.
- **حين تحتاج عمليات تتجاوز الاستدعاء،** مثل التراجع، أو الإبلاغ عن التقدم، أو وصف الإجراء لسجل تدقيق.
- **حين يحدث الإنشاء والتنفيذ في أوقات أو أماكن مختلفة.** تستفيد المهام في الطوابير، والمهام المجدولة، والعمليات القابلة لإعادة المحاولة من كائن يحمل معاملاته.
- **حين تحتاج الخطوات التنويع حسب الصنف الفرعي.** يدعم الأمر ذو الخطوات القابلة لإعادة التعريف التنويعات دون معاملات علم.
- **حين يكون للدالة إعدادات اختيارية كثيرة.** إعداد أمر قبل تنفيذه قد يكون أوضح من دزينة معاملات اختيارية.

## متى لا تستخدمه

- **حين تكفي دالة.** معظم الدوال لا تحتاج أن تكون كائنات. يضيف الأمر صنفًا، ومُنشئًا، وحقولًا قابلة للتغيير، وقاعدة «نفّذ مرة واحدة». ويوصي Fowler بالدوال افتراضيًا وبالأوامر فقط حين تدفع قدرتها الإضافية ثمن ذلك التعقيد.
- **حين يمكن تمرير الحالة المشتركة سجلًا صغيرًا بدلًا من ذلك.** إن كانت المتغيرات المحلية التي تقاوم الاستخراج قيمتين أو ثلاثًا تُحسب معًا، فاستخرج دالة تعيدها كائنًا، أو طبّق [تقسيم المرحلة](../تقسيم-المرحلة/). وهذا يبقي تدفق البيانات صريحًا.
- **حين تتشارك عدة دوال بيانات، لا دالة واحدة تتشارك متغيرات محلية.** وهذا [دمج الدوال في صنف](../دمج-الدوال-في-صنف/): صنف يجمع عمليات مترابطة على بيانات مشتركة، لا عملية واحدة محوّلة إلى كائن.
- **حين تريد أمان التزامن وسيُشارك الأمر.** الأمر الذي يخزن نتائج وسيطة في حقول ليس آمنًا للتنفيذ مرتين أو بالتزامن. أنشئ نسخة جديدة لكل تنفيذ.
- **حين تقدم اللغة أداة أخف تستخدمها أصلًا.** في كود TypeScript الوظيفي، قد يعبّر إغلاق أو وحدة صغيرة من الدوال النقية عن التفكيك نفسه بمراسم أقل.

## إعادة الهيكلة العكسية

[استبدال الأمر بدالة](../استبدال-الأمر-بدالة/) هو العكس. طبّقه حين لا تعود قدرات الأمر الإضافية مستخدمة: له مستدعٍ واحد، وينفّذ فورًا، وليس له تراجع، ولا يُشتق منه. وطيّه عائدًا إلى دالة يزيل الصنف، والحقول، وقاعدة «استدعِ execute مرة واحدة بالضبط». وتنهي أصناف أوامر كثيرة حياتها بهذه الطريقة بعد أن يُبسّط التفكيك الذي مكّنته أكثر.

## أنماط ذات صلة

- [استبدال الأمر بدالة](../استبدال-الأمر-بدالة/): العكس؛ اطوِ أمرًا لم يعد يحتاج أن يكون كائنًا.
- [الأمر](../الأمر/): نمط التصميم الذي تنتج عملية إعادة الهيكلة هذه مادته الخام؛ أضف واجهة مشتركة، ومستدعيًا وسيطًا، وتراجعًا للوصول إليه.
- [استخراج دالة](../استخراج-دالة/): عملية إعادة الهيكلة التي تمكّنها هذه أكثر من غيرها، حالما تصبح المتغيرات المحلية حقولًا.
- [الدالة الطويلة](../الدالة-الطويلة/): رائحة الكود التي تدفع عادةً إلى التغيير.
- [دمج الدوال في صنف](../دمج-الدوال-في-صنف/): يجمع عدة دوال حول بيانات مشتركة؛ وتحوّل عملية إعادة الهيكلة هذه دالة واحدة إلى كائن.
- [تقسيم المرحلة](../تقسيم-المرحلة/): بديل يبقي تدفق البيانات صريحًا بتمرير بنية بيانات وسيطة بين المراحل.
- [استبدال المتغير المؤقت باستعلام](../استبدال-المتغير-المؤقت-باستعلام/): يحوّل المتغيرات المؤقتة إلى دوال، وهذا يعمل جيدًا بشكل خاص داخل أمر.
- [الإغلاق](../الإغلاق/): الطريقة الوظيفية لمشاركة الحالة بين الدوال الداخلية دون صنف.

## المراجع وقراءات إضافية

- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. يقدم الفصل 11، «Refactoring APIs»، استبدال الدالة بأمر وعكسه، استبدال الأمر بدالة. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler، «Replace Function with Command»، كتالوج Refactoring، refactoring.com. <https://refactoring.com/catalog/replaceFunctionWithCommand.html>
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الأولى (مع Kent Beck وJohn Brant وWilliam Opdyke وDon Roberts)، Addison-Wesley، 1999. Replace Method with Method Object الأصلي.
- Kent Beck، *Smalltalk Best Practice Patterns*، Prentice Hall، 1997. نمط Method Object، مصدر عملية إعادة الهيكلة هذه.
- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. نمطا Command وTemplate Method.
- Alexander Shvets، «Replace Method with Method Object»، Refactoring.Guru. <https://refactoring.guru/replace-method-with-method-object>
- Wikipedia، «Command pattern». <https://en.wikipedia.org/wiki/Command_pattern>
- Wikipedia، «Function object». <https://en.wikipedia.org/wiki/Function_object>
