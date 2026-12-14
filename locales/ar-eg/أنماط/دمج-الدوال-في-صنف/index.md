---
title: دمج الدوال في صنف
slug: دمج-الدوال-في-صنف
category: refactorings
kind: refactoring
summary: حين تعمل عدة دوال على الكتلة نفسها من البيانات، اجمع البيانات وتلك الدوال في صنف واحد حتى يكون للمنطق المشترك موطن واحد.
aliases:
  - دمج الدوال في صنف
  - Combine Functions into Class
tags:
  - refactoring
  - classes
  - cohesion
  - encapsulation
related:
  - دمج-الدوال-في-تحويل
  - تغليف-السجل
  - نقل-دالة
  - استخراج-صنف
  - إدخال-كائن-معاملات
  - حسد-الميزات
  - نموذج-النطاق-الهزيل
  - الشيفرة-المكررة
---
# دمج الدوال في صنف

## ملخص

يجد دمج الدوال في صنف مجموعة دوال تعمل كلها على البيانات نفسها، عادةً لأنها كلها تأخذ السجل نفسه وسيطةً أولى، وينقلها، مع تلك البيانات، إلى صنف. ثم يسأل المستدعون الكائن عما يحتاجونه بدلًا من تمرير البيانات الخام إلى دوال حرة. ويعطي الصنف المنطق المشترك موطنًا واحدًا، ويزيل الوسائط المكررة، ويجعل العنقود مرئيًا مفهومًا. وأُضيف إلى الكتالوج في الطبعة الثانية من *Refactoring* لـMartin Fowler.

## الدافع

الأصناف الطريقة الأساسية التي تحزم بها اللغات كائنية التوجه البيانات مع العمليات عليها. وحين ترى مجموعة دوال تظل تمد يدها إلى السجل نفسه، فأنت تنظر إلى صنف لم يُكتب بعد. العلامات النموذجية:

- عدة دوال تأخذ الكائن نفسه، أو حفنة القيم نفسها، معاملًا أول.
- القيمة المشتقة نفسها تُحسب في أكثر من وحدة: «الرسوم الأساسية»، أو «ساعات العمل الإضافي»، أو «المخزون المتاح». أحيانًا بالصيغة نفسها، وأحيانًا بصيغ مختلفة اختلافًا دقيقًا.
- استخرج أحدهم أصلًا مساعدًا لأحد تلك الحسابات، لكنه يعيش في ملف أدوات لا يعرف عنه نصف المستدعين.

دافع Fowler جزئيًا إزالة التكرار وجزئيًا التواصل. وضع الدوال على صنف يعطيها مرجعًا مشتركًا إلى البيانات، فتستطيع إسقاط الوسيطة المكررة من كل استدعاء. ويعطي أيضًا المطورين الآخرين مكانًا واحدًا واضحًا للبحث عن منطق تلك البيانات وإضافته. وهذا [التماسك](https://en.wikipedia.org/wiki/Cohesion_(computer_science)) في أكثر أشكاله عملية.

وهناك فائدة ثانية أهدأ. حالما تعيش البيانات داخل كائن، يتحكم الكائن في كيفية قراءتها وتغييرها. وهذا يفتح الباب لعمليات إعادة الهيكلة في فصل التغليف لدى Fowler، ويعني أن القيمة المشتقة لا يمكن أن تتقادم أبدًا: تُحسب من الحالة الحالية في كل مرة تسأل.

### صنف أم تحويل؟

يقدم الكتالوج بديلًا للرائحة نفسها: [دمج الدوال في تحويل](../دمج-الدوال-في-تحويل/). يأخذ التحويل السجل الخام ويعيد سجلًا جديدًا أُضيفت إليه كل القيم المشتقة حقولًا. وتحل عمليتا إعادة الهيكلة مشكلة التكرار نفسها، وقاعدة Fowler للاختيار بينهما تتعلق بالتعديل:

- إن كانت بيانات المصدر **تُحدَّث** في أي مكان من الكود، فاستخدم صنفًا. التحويل ينسخ القيم المشتقة في لحظة واحدة؛ وإن غيّر أحدهم المصدر لاحقًا، تصبح النسخ خاطئة. والصنف يعيد الحساب من الحالة الحالية.
- إن كانت البيانات **للقراءة فقط** بعد وصولها، وتمررها غالبًا إلى قوالب، أو مسلسلات، أو خطوط أنابيب أخرى تتوقع بيانات بسيطة، فالتحويل مناسب ويبقي البيانات قيمة بسيطة.

ويتبع الاختيار أيضًا أسلوب قاعدة الكود. الفريق الذي يعتمد على السجلات غير القابلة للتغيير وخطوط الأنابيب الوظيفية سيجد التحويلات أكثر طبيعية؛ والفريق ذو نموذج المجال الغني سيفضّل الأصناف.

## الخطوات

1. **غلّف البيانات المشتركة.** طبّق [تغليف السجل](../تغليف-السجل/) على السجل المشترك بين الدوال، حتى يغلّفه الصنف الجديد. وإن لم تكن البيانات مجمّعة بعد (تأخذ الدوال قيمًا متفرقة)، فاستخدم [إدخال كائن معاملات](../إدخال-كائن-معاملات/) أولًا.
2. **انقل كل دالة تستخدم السجل إلى الصنف** بـ[نقل دالة](../نقل-دالة/). يختفي المعامل الذي كان يحمل السجل، لأن الدالة تقرؤه الآن من `this`. وتبقى المعاملات الأخرى.
3. **ابحث عن منطق خارج هذه الدوال يتلاعب بالبيانات.** المستدعون الذين يحسبون شيئًا من السجل مضمنًا مرشحون: طبّق [استخراج دالة](../استخراج-دالة/) على ذلك المنطق، ثم انقله إلى الصنف أيضًا.
4. **شغّل الاختبارات بعد كل نقل.** كل نقل صغير ومستقل، فالاختبار الفاشل يشير مباشرة إلى التغيير الأخير.

اترك الدوال الحرة القديمة مفوِّضات رقيقة بينما ترحّل المستدعين إن كانوا كثيرين، ثم احذف المفوِّضات بـ[تضمين دالة](../تضمين-دالة/).

## مثال

تستورد شركة توظيف سجلات ورديات من خدمة تتبع وقت. وتستخدمها ثلاثة أجزاء مختلفة من النظام: تصدير الرواتب، ولوحة المدير، ووحدة استقطاع الضرائب. وكلٌّ منها يحسب الأجر بنفسه.

```typescript
// Shape of the data as it comes from the time-tracking API.
export interface ShiftRecord {
  employeeId: string;
  date: string; // ISO date, e.g. "2026-11-26"
  hoursWorked: number;
  hourlyRateCents: number;
  publicHoliday: boolean;
}

// payroll-export.ts
export function grossPayCents(shift: ShiftRecord): number {
  const regular = Math.min(shift.hoursWorked, 8);
  const overtime = Math.max(shift.hoursWorked - 8, 0);
  const multiplier = shift.publicHoliday ? 2 : 1;
  return Math.round((regular + overtime * 1.5) * shift.hourlyRateCents * multiplier);
}

// manager-dashboard.ts
export function overtimeHours(shift: ShiftRecord): number {
  return shift.hoursWorked > 8 ? shift.hoursWorked - 8 : 0;
}

// tax-withholding.ts
export function taxablePayCents(shift: ShiftRecord): number {
  // Holiday premium above base pay is untaxed under the company's (fictional) agreement.
  const regular = Math.min(shift.hoursWorked, 8);
  const overtime = Math.max(shift.hoursWorked - 8, 0);
  return Math.round((regular + overtime * 1.5) * shift.hourlyRateCents);
}
```

يظهر حد الساعات الثماني ومضاعف العمل الإضافي 1.5 في ثلاثة ملفات. وحين تتفاوض الشركة على يوم من 7.5 ساعات، سيحدّث أحدهم اثنين منها.

**الخطوة 1: غلّف السجل.** أنشئ صنفًا يحمل السجل. أبقِ البيانات الأصلية خاصة واكشف دوال قراءة للحقول التي يستخدمها المستدعون.

```typescript
export class Shift {
  readonly #record: ShiftRecord;

  constructor(record: ShiftRecord) {
    this.#record = { ...record };
  }

  get employeeId(): string {
    return this.#record.employeeId;
  }
  get date(): string {
    return this.#record.date;
  }
  get hoursWorked(): number {
    return this.#record.hoursWorked;
  }
  get hourlyRateCents(): number {
    return this.#record.hourlyRateCents;
  }
  get publicHoliday(): boolean {
    return this.#record.publicHoliday;
  }
}
```

**الخطوة 2: انقل الدوال إلى الداخل.** ابدأ بأبسطها، `overtimeHours`، ثم استخرج حساب «العادي زائد الإضافي» المشترك حين يكشف عن نفسه، وانقل دالتي الأجر فوقه.

```typescript
const STANDARD_DAY_HOURS = 8;
const OVERTIME_MULTIPLIER = 1.5;
const HOLIDAY_MULTIPLIER = 2;

export class Shift {
  #record: ShiftRecord; // no longer readonly: correctHours replaces it

  constructor(record: ShiftRecord) {
    if (record.hoursWorked < 0 || record.hoursWorked > 24) {
      throw new RangeError(`Invalid hoursWorked ${record.hoursWorked} for ${record.employeeId}`);
    }
    this.#record = { ...record };
  }

  get employeeId(): string {
    return this.#record.employeeId;
  }
  get date(): string {
    return this.#record.date;
  }
  get hoursWorked(): number {
    return this.#record.hoursWorked;
  }

  get regularHours(): number {
    return Math.min(this.hoursWorked, STANDARD_DAY_HOURS);
  }

  get overtimeHours(): number {
    return Math.max(this.hoursWorked - STANDARD_DAY_HOURS, 0);
  }

  get basePayCents(): number {
    const weightedHours = this.regularHours + this.overtimeHours * OVERTIME_MULTIPLIER;
    return Math.round(weightedHours * this.#record.hourlyRateCents);
  }

  get grossPayCents(): number {
    return this.#record.publicHoliday ? this.basePayCents * HOLIDAY_MULTIPLIER : this.basePayCents;
  }

  get taxablePayCents(): number {
    return this.basePayCents;
  }

  correctHours(hoursWorked: number, reason: string): void {
    if (reason.trim() === "") throw new Error("A correction needs a reason");
    this.#record = { ...this.#record, hoursWorked };
  }
}
```

لاحظ أن `#record` فقد معدِّل `readonly` حين وصلت `correctHours`. يسجّل ذلك التغيير قرار تصميم: هذه البيانات تتغير الآن بعد وصولها، وهي بالضبط الحالة التي يوصي فيها Fowler بصنف بدلًا من تحويل. تصحيح المدير يحدّث الساعات، وتعكسه كل قيمة مشتقة (`overtimeHours`، و`grossPayCents`، و`taxablePayCents`) فورًا، لأن لا شيء منها مخزن.

**الخطوة 3: حدّث المستدعين.** تغلّف كل وحدة السجلات عند الحد وتسأل الكائن.

```typescript
declare const timeTracking: { fetchShifts(month: string): Promise<ShiftRecord[]> };

const shifts = (await timeTracking.fetchShifts("2026-11")).map((r) => new Shift(r));

// payroll-export.ts
const payrollRows = shifts.map((s) => ({
  employeeId: s.employeeId,
  date: s.date,
  grossPay: (s.grossPayCents / 100).toFixed(2),
}));

// manager-dashboard.ts
const overtimeByEmployee = Map.groupBy(shifts, (s) => s.employeeId);
for (const [employeeId, employeeShifts] of overtimeByEmployee) {
  const total = employeeShifts.reduce((sum, s) => sum + s.overtimeHours, 0);
  if (total > 10) console.warn(`${employeeId} worked ${total} overtime hours this month`);
}

// tax-withholding.ts
const taxableTotal = shifts.reduce((sum, s) => sum + s.taxablePayCents, 0);
```

يظهر الحد والمضاعفات الآن مرة واحدة. ويمكن اختبار الصنف وحدةً بحفنة سجلات، وللأسئلة الجديدة عن وردية، مثل «هل خرقت هذه الوردية قاعدة فترة الراحة؟»، مكان واضح تذهب إليه.

## متى تستخدمه

- **حين تأخذ ثلاث دوال أو أكثر السجل نفسه وسيطةً رئيسية.** اثنتان قد تكونان صدفة؛ وثلاث عنقود.
- **حين تُحسب القيمة المشتقة نفسها في عدة أماكن.** نقل الحساب إلى الصنف يزيل [الشيفرة المكررة](../الشيفرة-المكررة/) وخطر تباعد الصيغ.
- **حين تتغير بيانات المصدر بعد إنشائها.** القيم المشتقة على صنف تُحسب دائمًا من الحالة الحالية، فلا يمكن أن تتقادم.
- **حين يُظهر كود العميل [حسد الميزات](../حسد-الميزات/)** تجاه سجل: يظل يمد يده إلى حقول السجل ليحسب شيئًا يستطيع السجل الإجابة عنه بنفسه.
- **حين تريد مكانًا واحدًا لفرض الثوابت.** مُنشئ وبضع طرق تعديل تستطيع رفض البيانات غير الصالحة التي سيضطر كل دالة حرة لفحصها.

## متى لا تستخدمه

- **حين تكون البيانات للقراءة فقط وتُستهلك بيانات بسيطة.** إن تدفقت السجلات عبر خط أنابيب إلى قوالب، أو استجابات JSON، أو مسلسلات أخرى، فإن [دمج الدوال في تحويل](../دمج-الدوال-في-تحويل/) يبقيها كائنات بسيطة ويتجنب التغليف وفكه عند كل حد.
- **حين لا تتشارك الدوال إلا نوعًا، لا غرضًا.** عشرة مساعدين غير مترابطين يصادف أنهم يقبلون `User` لا ينتمون إلى صنف `User` واحد. فذلك الطريق يقود إلى [الصنف الكبير](../الصنف-الكبير/) الذي يعرف عن الفوترة، والإشعارات، والصلاحيات معًا.
- **حين تعبر البيانات حد تسلسل باستمرار.** الأصناف ذات الحقول الخاصة لا تنجو من `JSON.stringify` و`structuredClone` نسخًا. وإن سبق كل استدعاء دالة تحليل وتبعه تسلسل، فسجل بسيط مع دوال قد يكون أبسط.
- **حين ينتمي المنطق حقًا إلى كائن آخر.** إن اعتمد حساب «العمل الإضافي» على عقد الموظف أكثر من الوردية، فنقله إلى `Shift` موطن خاطئ. اتبع البيانات التي يستخدمها المنطق أكثر.
- **حين تكون قاعدة كود الفريق وظيفية عن قصد.** في قاعدة كود مبنية على سجلات غير قابلة للتغيير ودوال حرة، قد يكون صنف واحد أُدخل لعنقود واحد مفاجئًا أكثر من التكرار. وحدة تصدّر الدوال بجانب النوع، أو تحويل، قد تناسب أكثر.

## أنماط ذات صلة

- [دمج الدوال في تحويل](../دمج-الدوال-في-تحويل/): البديل للرائحة نفسها؛ يضيف القيم المشتقة إلى نسخة من البيانات بدلًا من تغليفها. فضّله للبيانات للقراءة فقط.
- [تغليف السجل](../تغليف-السجل/): الخطوة الأولى من الخطوات، يحوّل السجل الخام إلى كائن يتحكم في الوصول.
- [نقل دالة](../نقل-دالة/): الخطوة المكررة لكل دالة تنضم إلى الصنف.
- [استخراج صنف](../استخراج-صنف/): الاتجاه المعاكس؛ يقسم المسؤوليات خارج صنف موجود نما أكبر من اللازم.
- [إدخال كائن معاملات](../إدخال-كائن-معاملات/): الخطوة التحضيرية حين تتشارك الدوال قيمًا متفرقة بدلًا من سجل.
- [حسد الميزات](../حسد-الميزات/): رائحة الكود الذي يستخدم بيانات كائن آخر أكثر من بياناته، والتي تعالجها عملية إعادة الهيكلة هذه.
- [نموذج النطاق الهزيل](../نموذج-النطاق-الهزيل/): النمط المضاد لأصناف بيانات وكل المنطق في مكان آخر؛ ودمج الدوال في أصناف طريق للخروج.
- [الشيفرة المكررة](../الشيفرة-المكررة/): الرائحة التي كثيرًا ما تكشف الصنف المفقود أصلًا.

## المراجع وقراءات إضافية

- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. يقدم الفصل 6 دمج الدوال في صنف ويقارنه بدمج الدوال في تحويل. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler، «Combine Functions into Class»، كتالوج Refactoring، refactoring.com. <https://refactoring.com/catalog/combineFunctionsIntoClass.html>
- Martin Fowler، «Combine Functions into Transform»، كتالوج Refactoring، refactoring.com. <https://refactoring.com/catalog/combineFunctionsIntoTransform.html>
- Martin Fowler، «AnemicDomainModel»، martinfowler.com، 2003. لماذا تميل البيانات بلا سلوك إلى بعثرة المنطق عبر الخدمات. <https://martinfowler.com/bliki/AnemicDomainModel.html>
- Martin Fowler، «TellDontAsk»، martinfowler.com. المبدأ وراء نقل السلوك إلى جوار البيانات التي يستخدمها. <https://martinfowler.com/bliki/TellDontAsk.html>
- Rebecca Wirfs-Brock وAlan McKean، *Object Design: Roles, Responsibilities, and Collaborations*، Addison-Wesley، 2002. كيف تسند المسؤوليات إلى الكائنات التي تحمل المعلومات ذات الصلة.
- Craig Larman، *Applying UML and Patterns*، الطبعة الثالثة، Prentice Hall، 2004. مبدأ Information Expert (خبير المعلومات): أعطِ المسؤولية للصنف الذي يملك المعلومات اللازمة لأدائها.
- دليل TypeScript، «Classes»، بما فيه الحقول الخاصة ودوال الوصول. <https://www.typescriptlang.org/docs/handbook/2/classes.html>
