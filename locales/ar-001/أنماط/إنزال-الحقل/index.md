---
title: إنزال الحقل
slug: إنزال-الحقل
category: refactorings
kind: refactoring
summary: انقل حقلًا من صنف أعلى إلى الصنف الفرعي، أو الأصناف الفرعية القليلة، التي تستخدمه فعلًا، حتى تتوقف الأصناف الفرعية الأخرى عن حمل حالة لا تعني لها شيئًا.
aliases:
  - إنزال الحقل
  - Push Down Field
tags:
  - refactoring
  - inheritance
  - cohesion
  - object-oriented
related:
  - رفع-الحقل
  - إنزال-الطريقة
  - الإرث-المرفوض
  - الحقل-المؤقت
  - الصنف-الكبير
  - استبدال-رمز-النوع-بأصناف-فرعية
  - إزالة-الصنف-الفرعي
---
# إنزال الحقل

## ملخص

ينقل إنزال الحقل حقلًا من صنف أعلى إلى الصنف الفرعي، أو الأصناف الفرعية، التي تستخدمه. ويتوقف كل صنف فرعي آخر عن وراثة قيمة لا يقرؤها أبدًا. وهو عكس [رفع الحقل](../رفع-الحقل/)، ويتبع عادةً [إنزال الطريقة](../إنزال-الطريقة/): حالما ينتقل السلوك الذي يستخدم قطعة من الحالة إلى صنف فرعي، ينبغي أن تتبعه الحالة.

## الدافع

تميل الأصناف العليا إلى مراكمة الحقول. تنمذج النسخة الأولى من صنف نوعًا واحدًا من الأشياء، فتكون كل حقولها ذات معنى. ولاحقًا تنفصل أصناف فرعية للتنويعات، لكن الحقول الأصلية تبقى حيث كانت. أو يُضاف حقل إلى الأب لأنه كان المكان المريح، مع أن ابنًا واحدًا فقط احتاجه. ومع الوقت، يحمل الصنف الأعلى مجموعة حقول لا يستخدم كل صنف فرعي إلا بعضها، وتحمل كل نسخة بضع قيم تبقى إلى الأبد `null`، أو `0`، أو سلسلة فارغة.

لذلك كلفة تتجاوز الذاكرة المهدرة، التي نادرًا ما تكون المشكلة:

- **يحجب ما هو كل صنف فرعي.** يرى قارئ ينظر إلى الصنف الأعلى حد سحب على المكشوف ويفترض أن كل حساب يمكن أن يُسحب على المكشوف. وعليه قراءة كل صنف فرعي ليكتشف أن واحدًا فقط يستخدمه فعلًا.
- **يفرض قيمًا مؤقتة.** تمرر مُنشئات الأصناف الفرعية الأخرى `0`، أو `null`، أو `undefined` لقيمة لا تنطبق. ولا يستطيع [نظام الأنواع](https://en.wikipedia.org/wiki/Type_system) المساعدة، لأن نوع الحقل في الصنف الأعلى يجب أن يسمح بالقيمة المؤقتة لكل صنف فرعي.
- **يستدعي العلل.** قد يقرأ كود عام يمر على كل النسخ الحقل ويعامل القيمة المؤقتة على أنها حقيقية. وحساب توفير بحد سحب على المكشوف صفر بيانات صالحة تقنيًا، فلا شيء يمنع تقريرًا من جمعها.
- **إنه شكل من [الإرث المرفوض](../الإرث-المرفوض/).** ترث الأصناف الفرعية حالة لا فائدة لها منها، وهذا النظير البياني لوراثة طرق لا تستطيع الوفاء بها.

إرشاد Fowler قصير: إن استخدم حقلًا صنف فرعي واحد فقط، أو نسبة صغيرة من الأصناف الفرعية، فانقله إلى تلك الأصناف الفرعية. وفي TypeScript تحسّن الحركة الأنواع أيضًا. الحقل الذي كان `number | null` على الأب، لأن بعض الأصناف الفرعية لم تكن لها قيمة، يمكن أن يصبح `number` مطلوبًا عاديًا على الصنف الفرعي الذي يملك قيمة دائمًا.

## الخطوات

1. **جد كل استخدام للحقل.** ضمّن القراءات والكتابات في الصنف الأعلى، والأصناف الفرعية، والكود الخارجي. وفي TypeScript، تعمل «جد كل الإشارات» في محررك عبر الوراثة.
2. **صرّح بالحقل في كل صنف فرعي يحتاجه.** وإن كان مُنشئ الصنف الأعلى يهيئه، فاجعل مُنشئ الصنف الفرعي يأخذ القيمة ويسندها بدلًا من ذلك.
3. **أزل الحقل من الصنف الأعلى.** وأزل أيضًا معامل مُنشئه، وحدّث استدعاءات `super(...)` في كل صنف فرعي.
4. **ترجم.** تفشل الآن كل إشارة عبر متغير من نوع الصنف الأعلى. لكل واحدة، إما أن تضيّق النوع إلى الصنف الفرعي، أو تنزل الطريقة التي تحتوي الإشارة بـ[إنزال الطريقة](../إنزال-الطريقة/).
5. **أزل الحقل من أي صنف فرعي لا يحتاجه،** إن كنت قد صرّحت به هناك في الخطوة 2 احتياطًا.
6. **شدّد النوع** على تصريح الصنف الفرعي إن كانت نسخة الصنف الأعلى تسمح بقيم مؤقتة: أسقط `| null`، أو `| undefined`، أو علامة الاختيارية.
7. **شغّل الاختبارات.**

إن أنتجت الخطوة 4 أخطاء كثيرة في كود يقرأ الحقل بتعدد الأشكال، فتوقف وأعد النظر. قد يكون الحقل جزءًا مما يعنيه كل صنف فرعي، فقط بقيمة مختلفة لكل واحد، وفي تلك الحالة ينتمي إلى الأب.

## مثال

ينمذج تطبيق مصرفي الحسابات. أُضيفت حماية السحب على المكشوف إلى الصنف الأعلى `Account` حين كانت الحسابات الجارية النوع الوحيد. وجاءت حسابات التوفير وشهادات الإيداع (CD، certificate of deposit) لاحقًا وورثت الحقل.

```typescript
abstract class Account {
  constructor(
    readonly accountNumber: string,
    protected balanceCents: number,
    readonly overdraftLimitCents: number,
  ) {}

  get balance(): number {
    return this.balanceCents;
  }

  abstract canWithdraw(amountCents: number): boolean;

  withdraw(amountCents: number): void {
    if (!this.canWithdraw(amountCents)) throw new Error("insufficient funds");
    this.balanceCents -= amountCents;
  }
}

class CheckingAccount extends Account {
  canWithdraw(amountCents: number): boolean {
    return this.balanceCents + this.overdraftLimitCents >= amountCents;
  }
}

class SavingsAccount extends Account {
  constructor(accountNumber: string, balanceCents: number, readonly interestRateBps: number) {
    super(accountNumber, balanceCents, 0); // savings accounts cannot go overdrawn
  }

  canWithdraw(amountCents: number): boolean {
    return this.balanceCents >= amountCents;
  }
}

class CertificateOfDeposit extends Account {
  constructor(accountNumber: string, balanceCents: number, readonly maturesOn: Date) {
    super(accountNumber, balanceCents, 0);
  }

  canWithdraw(_amountCents: number): boolean {
    return new Date() >= this.maturesOn;
  }
}

// Somewhere in the risk reporting module
function totalOverdraftExposure(accounts: Account[]): number {
  return accounts.reduce((sum, a) => sum + a.overdraftLimitCents, 0);
}
```

`CheckingAccount` وحده يقرأ `overdraftLimitCents`. والآخران يمرران `0` مكتوبًا ثابتًا مع تعليق يشرح أن القيمة بلا معنى لهما. ويجمع تقرير المخاطر الحقل عبر كل الحسابات، وهذا يصادف أن يعطي الإجابة الصحيحة اليوم بسبب تلك الأصفار. وإن أنشأ أحدهم لاحقًا حساب توفير بقيمة غير صفرية خطأً، فسيبالغ التقرير بصمت في تقدير التعرض.

**الخطوة 1.** الإشارات: `CheckingAccount.canWithdraw`، واستدعاءا `super`، و`totalOverdraftExposure`.

**الخطوتان 2 و3: صرّح به على الصنف الفرعي، وأزله من الصنف الأعلى.**

```typescript
abstract class Account {
  constructor(
    readonly accountNumber: string,
    protected balanceCents: number,
  ) {}

  get balance(): number {
    return this.balanceCents;
  }

  abstract canWithdraw(amountCents: number): boolean;

  withdraw(amountCents: number): void {
    if (!this.canWithdraw(amountCents)) throw new Error("insufficient funds");
    this.balanceCents -= amountCents;
  }
}

class CheckingAccount extends Account {
  constructor(accountNumber: string, balanceCents: number, readonly overdraftLimitCents: number) {
    super(accountNumber, balanceCents);
  }

  canWithdraw(amountCents: number): boolean {
    return this.balanceCents + this.overdraftLimitCents >= amountCents;
  }
}

class SavingsAccount extends Account {
  constructor(accountNumber: string, balanceCents: number, readonly interestRateBps: number) {
    super(accountNumber, balanceCents);
  }

  canWithdraw(amountCents: number): boolean {
    return this.balanceCents >= amountCents;
  }
}

class CertificateOfDeposit extends Account {
  constructor(accountNumber: string, balanceCents: number, readonly maturesOn: Date) {
    super(accountNumber, balanceCents);
  }

  canWithdraw(_amountCents: number): boolean {
    return new Date() >= this.maturesOn;
  }
}
```

ذهب التعليق «لا يمكن السحب على المكشوف من حسابات التوفير» لأن الكود يقوله الآن: حساب التوفير ليس له حد سحب على المكشوف لضبطه.

**الخطوة 4: أصلح تقرير المخاطر.** يرفض المترجم `a.overdraftLimitCents` على `Account`. ضيّق إلى الحسابات التي تملك الحقل فعلًا:

```typescript
function totalOverdraftExposure(accounts: readonly Account[]): number {
  return accounts
    .filter((a): a is CheckingAccount => a instanceof CheckingAccount)
    .reduce((sum, a) => sum + a.overdraftLimitCents, 0);
}

// Usage
const accounts: Account[] = [
  new CheckingAccount("CHK-0091", 12_500, 50_000),
  new SavingsAccount("SAV-0442", 1_250_000, 425),
  new CertificateOfDeposit("CD-0007", 500_000, new Date("2027-09-30")),
];

console.log(totalOverdraftExposure(accounts)); // 50000
```

الإجابة نفسها، لكن التقرير يقول الآن ما يعنيه: التعرض للسحب على المكشوف يأتي من الحسابات الجارية. وحين يطلق المصرف خط ائتمان تجاريًا بحد خاص به يشبه السحب على المكشوف، لن يضمّنه المترجم أو يستبعده بهدوء؛ على أحدهم أن يقرر.

## متى تستخدمه

- **حين يستخدم حقل صنف أعلى صنف فرعي واحد فقط، أو حصة صغيرة من الأصناف الفرعية.** انقله إلى حيث يُقرأ.
- **حين تمرر الأصناف الفرعية الأخرى قيمًا مؤقتة للحقل.** المُنشئات التي تمرر `0`، أو `null`، أو `""` مع تعليق يشرح أنه لا ينطبق أوضح إشارة.
- **بعد [إنزال الطريقة](../إنزال-الطريقة/).** حالما تنتقل الطرق التي استخدمت الحقل إلى صنف فرعي، فعادةً لا يبقى للحقل سبب للبقاء في الأب.
- **حين يكون نوع حقل الصنف الأعلى أرخى مما يحتاجه أي صنف فرعي.** الحقل من نوع `number | null` على الأب لأن بعض الأصناف الفرعية تفتقد قيمة يصبح `number` مطلوبًا على الصنف الفرعي الذي يملك قيمة دائمًا.
- **حين يتحول الصنف الأعلى إلى [صنف كبير](../الصنف-الكبير/).** إنزال الحقول التي تنتمي إلى تنويعات معينة إحدى أبسط طرق تقليصه.
- **بعد [استبدال رمز النوع بأصناف فرعية](../استبدال-رمز-النوع-بأصناف-فرعية/).** الحقول التي انطبقت فقط على قيمة واحدة من رمز النوع القديم تنتمي إلى الصنف الفرعي الجديد لتلك القيمة.

## متى لا تستخدمه

- **حين يستخدم كل صنف فرعي الحقل بقيمته الخاصة.** الحقل الذي تختلف قيمته حسب الصنف الفرعي ما زال حالة مشتركة. حدود السحب على المكشوف التي تكون صفرًا للتوفير بحكم السياسة، لكن يجب على نظام المخاطر معاملتها بشكل موحد، قد تكون أفضل حقلًا في الصنف الأعلى أو دالة قراءة مجردة ينفذها كل صنف فرعي.
- **حين تستخدمه معظم الأصناف الفرعية.** إنزال حقل إلى ثمانية من تسعة أصناف فرعية يكرر تصريحه وتهيئته ثماني مرات. أدخل صنفًا أعلى وسيطًا للثمانية بدلًا من ذلك.
- **حين تقرأ طرق الصنف الأعلى نفسه الحقل.** لا تستطيع إنزاله دون إنزال تلك الطرق أيضًا، أو استبدال خطاف مجرد بالقراءة. أنجز عمل الطرق أولًا.
- **حين يكون الحقل جزءًا من شكل مخزن أو مسلسل.** إن ارتبط الصنف الأعلى بجدول قاعدة بيانات واحد بـ[وراثة الجدول الواحد](../وراثة-الجدول-الواحد/)، أو سُلسلت الكائنات إلى مخطط JSON ثابت، فنقل الحقل في الكود قد يحتاج ترحيل بيانات مطابقًا. ولا بأس بذلك، لكن خطط له؛ فهو ليس عملية إعادة هيكلة محلية بحتة.
- **حين يكون الحقل في صنف أساسي منشور.** سينكسر الكود الخارجي الذي يقرؤه عبر نوع الصنف الأعلى.

## إعادة الهيكلة العكسية

ينقل [رفع الحقل](../رفع-الحقل/) حقلًا من الأصناف الفرعية إلى صنفها الأعلى. استخدمه حين تصرّح عدة أصناف فرعية كلٌّ منها بالحقل نفسه للغرض نفسه. والسؤال الحاسم في الاتجاهين هو هل يعني الحقل شيئًا لكل نوع من الكائنات في التسلسل الهرمي.

## أنماط ذات صلة

- [رفع الحقل](../رفع-الحقل/): العكس؛ انقل الحالة للأعلى حين يتشاركها كل صنف فرعي.
- [إنزال الطريقة](../إنزال-الطريقة/): يُطبّق عادةً أولًا، حتى يكون قرّاء الحقل في الصنف الفرعي أصلًا.
- [الإرث المرفوض](../الإرث-المرفوض/): وراثة الأصناف الفرعية حقولًا لا تستخدمها أبدًا شكل من هذه الرائحة.
- [الحقل المؤقت](../الحقل-المؤقت/): رائحة ذات صلة يكون فيها الحقل ذا معنى في بعض الأوقات فقط؛ وإنزاله إلى صنف فرعي علاج حين يقابل «بعض الأوقات» نوعًا من الكائنات.
- [الصنف الكبير](../الصنف-الكبير/): تتقلص الأصناف العليا المنتفخة بحقول خاصة بالتنويعات بعملية إعادة الهيكلة هذه.
- [استبدال رمز النوع بأصناف فرعية](../استبدال-رمز-النوع-بأصناف-فرعية/): ينشئ الأصناف الفرعية التي تُنزل إليها الحقول.
- [إزالة الصنف الفرعي](../إزالة-الصنف-الفرعي/): الاتجاه المعاكس للتسلسل الهرمي كله، حين لا تعود الأصناف الفرعية تستحق وجودها.

## المراجع وقراءات إضافية

- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. الفصل 12، «Dealing with Inheritance». <https://martinfowler.com/books/refactoring.html>
- Martin Fowler، «Push Down Field»، كتالوج Refactoring، refactoring.com. <https://refactoring.com/catalog/pushDownField.html>
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الأولى (مع Kent Beck وJohn Brant وWilliam Opdyke وDon Roberts)، Addison-Wesley، 1999. مدخل Push Down Field الأصلي.
- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002. Single Table Inheritance وبدائله، ذو صلة حين تُخزّن الحقول المنزلة. <https://martinfowler.com/books/eaa.html>
- William F. Opdyke، *Refactoring Object-Oriented Frameworks*، أطروحة دكتوراه، University of Illinois at Urbana-Champaign، 1992. تحليل مبكر لنقل المتغيرات بين الأصناف في تسلسل هرمي.
- TypeScript Handbook، «Narrowing»، يغطي التضييق بـ`instanceof` ومسندات الأنواع. <https://www.typescriptlang.org/docs/handbook/2/narrowing.html>
- Wikipedia، «Inheritance (object-oriented programming)». <https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming)>
