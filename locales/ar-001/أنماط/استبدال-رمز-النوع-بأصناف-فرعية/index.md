---
title: استبدال رمز النوع بأصناف فرعية
slug: استبدال-رمز-النوع-بأصناف-فرعية
category: refactorings
kind: refactoring
summary: حوّل حقلًا يقول أي نوع من الأشياء هو الكائن إلى مجموعة أصناف فرعية، حتى يعيش السلوك الذي يختلف حسب النوع في كل صنف فرعي بدلًا من الشروط.
aliases:
  - استبدال رمز النوع بأصناف فرعية
  - استبدال رمز النوع بحالة أو استراتيجية
  - استخراج صنف فرعي
  - Replace Type Code with Subclasses
  - Replace Type Code with State/Strategy
  - Extract Subclass
tags:
  - refactoring
  - inheritance
  - polymorphism
  - conditionals
related:
  - إزالة-الصنف-الفرعي
  - استبدال-الشرط-بتعدد-الأشكال
  - استبدال-النوع-البدائي-بكائن
  - التبديلات-المتكررة
  - إنزال-الطريقة
  - استبدال-المُنشئ-بدالة-مصنع
  - استبدال-الصنف-الفرعي-بمفوَّض
  - هوس-الأنواع-البدائية
---
# استبدال رمز النوع بأصناف فرعية

## ملخص

يأخذ استبدال رمز النوع بأصناف فرعية حقلًا يصنّف كائنًا (سلسلة نصية مثل `"engineer"`، أو عضو تعداد، أو ثابت عددي) ويحوّل كل قيمة من ذلك الحقل إلى صنف فرعي. وحالما تصبح الأنواع أنواعًا حقيقية، يمكن للسلوك الذي كان يجلس في عبارات `switch` على الحقل الانتقال إلى الصنف الفرعي الذي ينتمي إليه. ويظهر في الفصل 12 من *Refactoring* لـMartin Fowler، الطبعة الثانية، وهو عادةً حركة التمهيد لـ[استبدال الشرط بتعدد الأشكال](../استبدال-الشرط-بتعدد-الأشكال/).

## الدافع

رمز النوع طريقة معقولة تمامًا للبدء. حين يمكن أن يكون طلب «عاديًا»، أو «سريعًا»، أو «ليليًا»، فالحقل الذي يحمل إحدى تلك القيم أبسط شيء يعمل. وتظهر المتاعب لاحقًا، حين يُفحص الحقل نفسه في عدة أماكن:

- تتفرع كلفة الشحن حسب النوع.
- يتفرع تقدير التسليم حسب النوع.
- تتفرع طابعة الملصقات حسب النوع.
- تنطبق قاعدة تحقق فقط حين يكون النوع «ليليًا».

وهذه رائحة [التبديلات المتكررة](../التبديلات-المتكررة/). كل نوع جديد يعني تعقّب كل `switch` وإضافة فرع، وتفويت واحد علة صامتة. وتصلح الأصناف الفرعية هذا بوضع كل سلوك نوع واحد في مكان واحد. أضف نوعًا، وأضف صنفًا، ويخبرك المترجم (مع طريقة مجردة) بما يتبقى عليك تنفيذه.

هناك سبب ثانٍ أهدأ. أحيانًا تكون حقول أو طرق ذات معنى لنوع واحد فقط. حصة المبيعات ذات معنى لمندوب مبيعات وبلا معنى لمهندس، ومع ذلك مع رمز النوع يحمل كل موظف حقل `quotaCents` قابلًا للفراغ وعلى كل قارئ أن يتذكر متى يُضبط. يستطيع صنف فرعي حمل ذلك الحقل ولا يضطر أحد آخر لرؤيته. ويشير Fowler إلى هذا صراحة: تتيح لك الأصناف الفرعية التعبير عن أن ميزة تنطبق على بعض الأنواع فقط، وهذا ما لا يستطيعه حقل رمز النوع.

يصف Fowler نكهتين لعملية إعادة الهيكلة:

- **الوراثة المباشرة.** يحصل الصنف ذو رمز النوع (لنقل `Employee`) على أصناف فرعية (`Engineer`، `Salesperson`). وهذا الخيار الأبسط ويعمل حين لا يتغير النوع أبدًا بعد الإنشاء ولا يستخدم الصنف الوراثة أصلًا لشيء آخر.
- **الوراثة غير المباشرة.** يصبح رمز النوع صنفًا صغيرًا خاصًا به (لنقل `EmployeeRole`)، ويحصل *ذلك* الصنف على أصناف فرعية. ويحمل الكائن الأصلي دورًا. وتحتاج هذا حين يمكن أن يتغير النوع وقت التشغيل (يُرقّى مهندس إلى مدير) أو حين يملك الصنف الأصلي أصلًا أصنافًا فرعية على محور مختلف. وسمّت الطبعة الأولى من *Refactoring* هذا التنويع Replace Type Code with State/Strategy (استبدال رمز النوع بحالة أو استراتيجية)، لأن كائن الدور هو نمط [الحالة](../الحالة/) أو [الاستراتيجية](../الاستراتيجية/).

إن لم تكن متأكدًا أيهما تحتاج، فاسأل «هل يمكن أن يغيّر هذا الكائن نوعه وهو حي؟» نعم تعني غير مباشرة.

## الخطوات

تتبع هذه الخطوات الطبعة الثانية لـFowler. شغّل الاختبارات بعد كل واحدة.

1. **غلّف رمز النوع.** تأكد من أن كل شيء يقرأ النوع عبر دالة قراءة (`get type()`)، لا الحقل الخام. وإن كنت تتجه إلى الوراثة غير المباشرة، فطبّق أولًا [استبدال النوع البدائي بكائن](../استبدال-النوع-البدائي-بكائن/) حتى يصبح رمز النوع صنفًا تستطيع الاشتقاق منه.
2. **أنشئ صنفًا فرعيًا لقيمة واحدة من رمز النوع.** أعد تعريف دالة قراءة النوع في الصنف الفرعي لتعيد تلك القيمة الحرفية.
3. **أنشئ منطق الاختيار.** يجب أن يختار الإنشاء الصنف الفرعي الصحيح لرمز نوع معين، فأدخل دالة مصنع تتفرع على الرمز وتستدعي المُنشئ المطابق. وإن كان المستدعون يستدعون `new Employee(...)` مباشرة، فاستخدم [استبدال المُنشئ بدالة مصنع](../استبدال-المُنشئ-بدالة-مصنع/) أولًا. وهذا الـ`switch` الوحيد الذي يبقى، ولا بأس به: يعيش في مكان واحد بالضبط.
4. **اختبر.**
5. **كرر الخطوات من 2 إلى 4 لكل قيمة من رمز النوع.** واختبر بعد كل صنف فرعي.
6. **أزل حقل رمز النوع** من الصنف الأعلى. وأبقِ دالة القراءة المجردة إن كان الكود الخارجي ما زال يسأل عن النوع (للتقارير أو التسلسل).
7. **اختبر.**
8. **انقل السلوك.** استخدم [إنزال الطريقة](../إنزال-الطريقة/) و[استبدال الشرط بتعدد الأشكال](../استبدال-الشرط-بتعدد-الأشكال/) على كل طريقة كانت تتفرع على النوع. وأنزل الحقول التي يستخدمها نوع واحد فقط بـ[إنزال الحقل](../إنزال-الحقل/).

الخطوة 8 حيث يأتي المكسب. الخطوات من 1 إلى 7 تنشئ الشكل فقط؛ وحتى تنقل الشروط، تكون قد أضفت أصنافًا دون إزالة أي تعقيد.

## مثال

تخزن وحدة رواتب نوع الموظف سلسلةً نصية وتتفرع عليها في مكانين.

```typescript
type EmployeeType = "engineer" | "salesperson" | "manager";

export class Employee {
  constructor(
    readonly name: string,
    readonly type: EmployeeType,
    readonly baseSalaryCents: number,
    readonly quarterlySalesCents = 0, // only meaningful for salespeople
    readonly reportCount = 0, // only meaningful for managers
  ) {}

  monthlyPayCents(): number {
    const base = Math.round(this.baseSalaryCents / 12);
    switch (this.type) {
      case "engineer":
        return base;
      case "salesperson":
        return base + Math.round(this.quarterlySalesCents * 0.05 / 3);
      case "manager":
        return base + this.reportCount * 10_000;
    }
  }

  onCallEligible(): boolean {
    switch (this.type) {
      case "engineer":
        return true;
      case "salesperson":
      case "manager":
        return false;
    }
  }
}

const staff = [
  new Employee("Ana", "engineer", 132_000_00),
  new Employee("Ben", "salesperson", 84_000_00, 450_000_00),
  new Employee("Chloe", "manager", 150_000_00, 0, 6),
];
```

على كل استدعاء مُنشئ أن يعرف أي الوسائط الاختيارية تنطبق على أي نوع، و`new Employee("Dev", "engineer", 120_000_00, 900_000_00)` تُترجم بسعادة مع أن رقم مبيعات على مهندس هراء.

**الخطوات من 1 إلى 5: أصناف فرعية ومصنع.** تصبح دالة قراءة النوع مجردة، ويعيد كل صنف فرعي قيمته الحرفية، ويختار مصنع الصنف الفرعي.

```typescript
export abstract class Employee {
  constructor(readonly name: string, readonly baseSalaryCents: number) {}

  abstract get type(): EmployeeType;
  abstract monthlyPayCents(): number;

  onCallEligible(): boolean {
    return false;
  }

  protected baseMonthlyCents(): number {
    return Math.round(this.baseSalaryCents / 12);
  }
}

export class Engineer extends Employee {
  get type(): EmployeeType {
    return "engineer";
  }
  monthlyPayCents(): number {
    return this.baseMonthlyCents();
  }
  override onCallEligible(): boolean {
    return true;
  }
}

export class Salesperson extends Employee {
  static readonly COMMISSION_RATE = 0.05;

  constructor(name: string, baseSalaryCents: number, readonly quarterlySalesCents: number) {
    super(name, baseSalaryCents);
  }
  get type(): EmployeeType {
    return "salesperson";
  }
  monthlyPayCents(): number {
    const commission = (this.quarterlySalesCents * Salesperson.COMMISSION_RATE) / 3;
    return this.baseMonthlyCents() + Math.round(commission);
  }
}

export class Manager extends Employee {
  static readonly PER_REPORT_CENTS = 10_000;

  constructor(name: string, baseSalaryCents: number, readonly reportCount: number) {
    super(name, baseSalaryCents);
  }
  get type(): EmployeeType {
    return "manager";
  }
  monthlyPayCents(): number {
    return this.baseMonthlyCents() + this.reportCount * Manager.PER_REPORT_CENTS;
  }
}
```

**الخطوة 3 بالتفصيل.** البيانات الواصلة من قاعدة بيانات أو طلب HTTP ما زالت تحمل السلسلة النصية. والمصنع المكان الوحيد الذي تتحول فيه تلك السلسلة إلى نوع.

```typescript
interface EmployeeRecord {
  name: string;
  type: EmployeeType;
  baseSalaryCents: number;
  quarterlySalesCents?: number;
  reportCount?: number;
}

export function createEmployee(record: EmployeeRecord): Employee {
  switch (record.type) {
    case "engineer":
      return new Engineer(record.name, record.baseSalaryCents);
    case "salesperson":
      return new Salesperson(record.name, record.baseSalaryCents, record.quarterlySalesCents ?? 0);
    case "manager":
      return new Manager(record.name, record.baseSalaryCents, record.reportCount ?? 0);
  }
}

const payroll = [
  createEmployee({ name: "Ana", type: "engineer", baseSalaryCents: 132_000_00 }),
  createEmployee({ name: "Ben", type: "salesperson", baseSalaryCents: 84_000_00, quarterlySalesCents: 450_000_00 }),
  createEmployee({ name: "Chloe", type: "manager", baseSalaryCents: 150_000_00, reportCount: 6 }),
];

for (const e of payroll) {
  console.log(e.name, e.type, e.monthlyPayCents(), e.onCallEligible());
}
```

لاحظ ما تغيّر. ذهبت عبارات `switch` في `monthlyPayCents` و`onCallEligible`. ويوجد `quarterlySalesCents` فقط على `Salesperson`، فلم يعد ممكنًا ضبطه على مهندس بالخطأ. وإضافة نوع `Contractor` تعني إضافة صنف واحد وفرع مصنع واحد؛ وتجعل `monthlyPayCents` المجردة المترجم يرفض البناء حتى تكتب قاعدة الأجر. ولأن `EmployeeType` اتحاد، تتحقق TypeScript أيضًا من أن `switch` المصنع شامل.

**التنويع غير المباشر.** افترض أن الناس يُرقَّون. مع الأصناف الفرعية المباشرة، لا يستطيع كائن `Engineer` أن يصبح `Manager`؛ ستضطر إلى إنشاء كائن جديد وتحديث كل إشارة إليه. بدلًا من ذلك، اجعل الدور الشيء ذا الأصناف الفرعية:

```typescript
abstract class Role {
  abstract readonly type: EmployeeType;
  abstract monthlyPayCents(baseMonthlyCents: number): number;
}

class EngineerRole extends Role {
  readonly type = "engineer";
  monthlyPayCents(base: number): number {
    return base;
  }
}

class ManagerRole extends Role {
  readonly type = "manager";
  constructor(readonly reportCount: number) {
    super();
  }
  monthlyPayCents(base: number): number {
    return base + this.reportCount * 10_000;
  }
}

class StaffMember {
  constructor(readonly name: string, private baseSalaryCents: number, private role: Role) {}

  promote(newRole: Role): void {
    this.role = newRole;
  }
  monthlyPayCents(): number {
    return this.role.monthlyPayCents(Math.round(this.baseSalaryCents / 12));
  }
}

const ana = new StaffMember("Ana", 132_000_00, new EngineerRole());
ana.promote(new ManagerRole(4));
console.log(ana.monthlyPayCents());
```

هذا تركيب لا وراثة على الصنف الرئيسي، وهو الشكل نفسه الذي تصل إليه بـ[استبدال الصنف الفرعي بمفوَّض](../استبدال-الصنف-الفرعي-بمفوَّض/) حين تبدأ من تسلسل هرمي تبيّن أنه جامد أكثر مما ينبغي.

**بديل خاص بـTypeScript.** في TypeScript يمكنك كثيرًا الحصول على معظم الفائدة دون أصناف باستخدام [اتحاد موسوم](https://en.wikipedia.org/wiki/Tagged_union) (اتحاد مميَّز): نوع كائن واحد لكل نوع، لكل منها حقل `type` حرفي، ودوال تتفرع عليه بـ`switch` مع فحص الشمولية. وهذا يبقي الحقول الخاصة بالنوع على التنويع الصحيح. لكنه لا يزيل عبارات `switch`. اختر الأصناف حين يختلف السلوك كثيرًا حسب النوع وتريده مجمعًا لكل نوع؛ واختر الاتحاد حين تختلف البيانات حسب النوع وتكون العمليات قليلة وتتغير معًا.

## متى تستخدمه

- **حين تتفرع عدة دوال على حقل النوع نفسه.** وإلا لمسّ كل نوع جديد جميعها. وهذا المحفّز الكلاسيكي.
- **حين تكون بعض الحقول أو الطرق ذات معنى لبعض الأنواع فقط.** تتيح الأصناف الفرعية لنظام الأنواع قول «مندوبو المبيعات وحدهم لهم حصة» بدلًا من تعليق.
- **حين تكون على وشك تطبيق استبدال الشرط بتعدد الأشكال.** تحتاج الأصناف الفرعية ليكون للفروع مكان توضع فيه.
- **حين تكون مجموعة الأنواع مفتوحة ومتنامية.** أنواع منتجات جديدة، وطرق دفع جديدة، وقنوات إشعارات جديدة: إضافة صنف أرخص وأأمن من تعديل كل `switch`.
- **حين يمكن أن تتغير الأنواع وقت التشغيل، بالشكل غير المباشر.** ضع التنويع في كائن دور أو حالة حتى يحتفظ الكائن الرئيسي بهويته.

## متى لا تستخدمه

- **حين يكون رمز النوع بيانات فقط.** إن لم يتفرع عليه شيء، أو كان يُعرض ويُخزن فقط، فالأصناف الفرعية تضيف مراسم دون مكسب. ونوع اتحاد أو تعداد يكفي.
- **حين يوجد `switch` واحد، في مكان واحد.** شرط واحد محصور جيدًا أسهل قراءة من ثلاثة أصناف. انتظر الـswitch الثاني أو الثالث قبل اللجوء إلى تسلسل هرمي.
- **حين تختلف الأنواع في الثوابت فقط.** إن كان `Engineer` و`Manager` سيختلفان فقط في نسبة أو تسمية، فجدول بحث أو حقل يؤدي المهمة. وتلك الحالة ما يتراجع عنه [إزالة الصنف الفرعي](../إزالة-الصنف-الفرعي/).
- **حين يمكن أن يغيّر الكائن نوعه وكنت على وشك استخدام الوراثة المباشرة.** ستنتهي بنسخ كائنات «لتغيير صنفها». استخدم الشكل غير المباشر بدلًا من ذلك.
- **حين يملك الصنف أصلًا أصنافًا فرعية على محور مختلف.** الاشتقاق على محورين معًا ينتج انفجارًا تركيبيًا (`ExpressDomesticOrder`، `ExpressInternationalOrder`، ...). استخدم الشكل غير المباشر، أو التفويض.
- **حين تعبر البيانات حد تسلسل باستمرار.** إن كان كل كائن يأتي من JSON ويعود إليه، فقد يناسب اتحاد مميَّز أفضل من أصناف عليك إعادة تكوينها في كل طلب.

## إعادة الهيكلة العكسية

[إزالة الصنف الفرعي](../إزالة-الصنف-الفرعي/) هو العكس. استخدمه حين تتوقف الأصناف الفرعية عن استحقاق وجودها: تختلف فقط في ثابت أو اثنين، أو انتقل السلوك الذي برّرها إلى مكان آخر.

## أنماط ذات صلة

- [إزالة الصنف الفرعي](../إزالة-الصنف-الفرعي/): العكس، يطوي الأصناف الفرعية عائدة إلى حقل نوع.
- [استبدال الشرط بتعدد الأشكال](../استبدال-الشرط-بتعدد-الأشكال/): المتابعة التي تنقل كل فرع `switch` إلى صنفه الفرعي.
- [استبدال النوع البدائي بكائن](../استبدال-النوع-البدائي-بكائن/): الخطوة الأولى للتنويع غير المباشر، تحوّل الرمز إلى صنف تستطيع الاشتقاق منه.
- [التبديلات المتكررة](../التبديلات-المتكررة/): الرائحة التي تعالجها عملية إعادة الهيكلة هذه أكثر من غيرها.
- [هوس الأنواع البدائية](../هوس-الأنواع-البدائية/): رمز النوع نوع بدائي ينوب عن مفهوم.
- [استبدال المُنشئ بدالة مصنع](../استبدال-المُنشئ-بدالة-مصنع/): لازم حتى يستطيع الإنشاء اختيار الصنف الفرعي.
- [إنزال الطريقة](../إنزال-الطريقة/): ينقل السلوك الخاص بالنوع إلى الأصناف الفرعية التي أنشأتها للتو.
- [استبدال الصنف الفرعي بمفوَّض](../استبدال-الصنف-الفرعي-بمفوَّض/): مخرج الطوارئ حين يتبيّن أن التسلسل الهرمي الذي بنيته جامد أكثر مما ينبغي.
- [الحالة](../الحالة/) و[الاستراتيجية](../الاستراتيجية/): نمطا التصميم وراء التنويع غير المباشر.

## المراجع وقراءات إضافية

- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. يغطي الفصل 12، «Dealing with Inheritance»، استبدال رمز النوع بأصناف فرعية بتنويعيه المباشر وغير المباشر. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler، «Replace Type Code with Subclasses»، كتالوج Refactoring، refactoring.com. <https://refactoring.com/catalog/replaceTypeCodeWithSubclasses.html>
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الأولى (مع Kent Beck وJohn Brant وWilliam Opdyke وDon Roberts)، Addison-Wesley، 1999. يتضمن عمليتي إعادة الهيكلة المنفصلتين Replace Type Code with Subclasses وReplace Type Code with State/Strategy.
- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. نمطا State وStrategy المستخدمان في التنويع غير المباشر.
- Joshua Kerievsky، *Refactoring to Patterns*، Addison-Wesley، 2004. يوسّع «Replace Conditional Logic with Strategy» و«Replace State-Altering Conditionals with State» عملية إعادة الهيكلة هذه.
- TypeScript Handbook، «Narrowing»، بما فيه الاتحادات المميَّزة وفحص الشمولية. <https://www.typescriptlang.org/docs/handbook/2/narrowing.html>
- TypeScript Handbook، «Classes»، بما فيه الأصناف والأعضاء المجردة. <https://www.typescriptlang.org/docs/handbook/2/classes.html>
- Wikipedia، «Inheritance (object-oriented programming)». <https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming)>
