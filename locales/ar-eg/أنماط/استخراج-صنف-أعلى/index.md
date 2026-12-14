---
title: استخراج صنف أعلى
slug: استخراج-صنف-أعلى
category: refactorings
kind: refactoring
summary: حين يفعل صنفان أشياء متشابهة، أنشئ أبًا مشتركًا وانقل إليه حقولهما وطرقهما المشتركة، حتى يُكتب السلوك المشترك مرة واحدة.
aliases:
  - استخراج صنف أعلى
  - Extract Superclass
tags:
  - refactoring
  - inheritance
  - duplication
related:
  - رفع-الطريقة
  - رفع-الحقل
  - رفع-جسم-المُنشئ
  - استخراج-صنف
  - طي-الهرمية
  - الشيفرة-المكررة
  - أصناف-بديلة-بواجهات-مختلفة
  - استبدال-الصنف-الأعلى-بمفوَّض
---
# استخراج صنف أعلى

## ملخص

ينشئ استخراج صنف أعلى صنفًا أبًا جديدًا لصنفين أو أكثر يتشاركان حقولًا وسلوكًا، ثم ينقل الأجزاء المشتركة إليه. وبعد ذلك يحتفظ كل صنف أصلي فقط بما يجعله مختلفًا. وهو الإجابة المبنية على الوراثة لـ[الشيفرة المكررة](../الشيفرة-المكررة/) المنتشرة عبر الأصناف؛ وشقيقه المبني على التركيب [استخراج صنف](../استخراج-صنف/). ويغطيه Martin Fowler في الفصل 12 من *Refactoring*، الطبعة الثانية، تسلسلًا من حركات أصغر: [رفع الحقل](../رفع-الحقل/)، و[رفع الطريقة](../رفع-الطريقة/)، و[رفع جسم المُنشئ](../رفع-جسم-المُنشئ/).

## الدافع

تظهر الأصناف المتشابهة لأسباب بريئة. يبني فريقان ميزتين. يُنسخ صنف ويُكيّف لأن الموعد النهائي غدًا. يُضاف نوع ثانٍ من المستندات بعد عام من الأول، ونقطة البداية الواضحة هي الأول. والنتيجة صنفان بالحقول نفسها بأسماء مختلفة قليلًا، وطرق تفعل الشيء نفسه بطرق مختلفة قليلًا، وإصلاحات علل تهبط في أحدهما لا الآخر.

يسمّي استخراج صنف أعلى المفهوم المشترك ويعطي الكود المشترك موطنًا واحدًا. ويوضح Fowler أن هذا لا يتطلب تصميمًا مسبقًا كبيرًا. وجهة نظر شائعة في التصميم كائني التوجه أنك ينبغي أن تخطط التسلسلات الهرمية من تصنيف العالم الحقيقي («المدير موظف»). وعمليًا، يحاجّ بأن تسلسلات هرمية جيدة كثيرة تُكتشف مع تطور البرنامج: تلاحظ صنفين يفعلان الشيء نفسه فترفع المشترك. والصنف الأعلى الناتج كثيرًا ما يسمّي مفهومًا كانت لدى خبراء المجال كلمة له لكن الكود لم يكن.

إشارات تستدعيه:

- لصنفين عدة حقول بالمعنى نفسه، حتى لو اختلفت الأسماء (`customerId` و`clientId`).
- لصنفين طرق بالغرض نفسه وتقريبًا بالجسم نفسه.
- يعامل المستدعون الصنفين بالطريقة نفسها ويودّون قبول أي منهما عبر نوع مشترك.
- الصنفان [أصناف بديلة بواجهات مختلفة](../أصناف-بديلة-بواجهات-مختلفة/): المهمة نفسها، وأسماء طرق غير متطابقة. وإعادة تسميتها لتتفق كثيرًا الخطوة الأولى، ويتبعها صنف أعلى.

**استخراج صنف أعلى أم استخراج صنف؟** كلاهما يزيل التكرار بين الأصناف. يستخدم استخراج صنف أعلى [الوراثة](https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming))؛ ويستخدم استخراج صنف [التفويض](../التفويض/)، مع حمل كل صنف أصلي نسخة من مكوّن مشترك جديد. ونصيحة Fowler أن تجرّب استخراج صنف أعلى أولًا حين تكون الأصناف فعلًا أنواعًا من مفهوم واحد، لأنه أبسط، وأن تتذكر أن [استبدال الصنف الأعلى بمفوَّض](../استبدال-الصنف-الأعلى-بمفوَّض/) متاح إن أصبحت الوراثة مشكلة لاحقًا. وإن كان الكود المشترك قدرة لا هوية («كلاهما يمكن تسعيره»، «كلاهما يحتفظ بسجل تدقيق»)، أو إن كان لأي من الصنفين صنف أعلى أصلًا، فاذهب مباشرة إلى استخراج صنف.

## الخطوات

تتبع هذه الخطوات الطبعة الثانية لـFowler. اختبر بعد كل خطوة.

1. **أنشئ صنفًا أعلى فارغًا** واجعل الأصناف الأصلية توسّعه. وإن لزم، استخدم [تغيير تصريح الدالة](../تغيير-تصريح-الدالة/) على المُنشئات حتى تستطيع استدعاء `super`.
2. **اختبر.**
3. **انقل العناصر المشتركة للأعلى واحدًا تلو الآخر.** استخدم [رفع جسم المُنشئ](../رفع-جسم-المُنشئ/) للتهيئة المشتركة، و[رفع الطريقة](../رفع-الطريقة/) للطرق المشتركة، و[رفع الحقل](../رفع-الحقل/) للحقول المشتركة. وأعد التسمية أولًا إن كان حقلان أو طريقتان يعنيان الشيء نفسه باسمين مختلفين. وتذهب الحقول عادةً أولًا، لأن الطرق تعتمد عليها.
4. **انظر إلى ما تبقى في الأصناف الفرعية.** حيث تتشارك طريقتان معظم جسمهما، استخدم [استخراج دالة](../استخراج-دالة/) على الجزء المشترك وارفعه. وحيث يكون لطريقتين المخطط نفسه بخطوات مختلفة، ففكّر في [طريقة القالب](../طريقة-القالب/): ينتقل المخطط للأعلى، وتبقى الخطوات في الأسفل طرقًا مجردة.
5. **افحص العملاء.** الكود الذي استخدم أيًّا من الصنفين الأصليين يمكن كثيرًا تغييره ليعتمد على نوع الصنف الأعلى بدلًا من ذلك. وهناك يكمن كثير من القيمة طويلة المدى.

الترتيب مهم. نقل قطعة واحدة في كل مرة، مع اختبار ناجح بعد كل واحدة، يحوّل ما يبدو إعادة تصميم كبيرة إلى دزينة خطوات مملة وآمنة.

## مثال

لنظام فوترة فواتير وإشعارات دائنة. كتبها أشخاص مختلفون في أوقات مختلفة.

```typescript
interface BillingLine {
  description: string;
  quantity: number;
  unitPriceCents: number;
}

export class Invoice {
  private readonly lines: BillingLine[] = [];

  constructor(
    readonly number: string,
    readonly customerId: string,
    readonly issuedOn: Date,
    readonly dueOn: Date,
  ) {}

  addLine(line: BillingLine): void {
    this.lines.push(line);
  }

  totalCents(): number {
    let total = 0;
    for (const l of this.lines) total += l.quantity * l.unitPriceCents;
    return total;
  }

  isOverdue(today: Date): boolean {
    return today > this.dueOn && this.totalCents() > 0;
  }

  heading(): string {
    return `INVOICE ${this.number} for ${this.customerId}, issued ${this.issuedOn.toISOString().slice(0, 10)}`;
  }
}

export class CreditNote {
  private readonly items: BillingLine[] = [];

  constructor(
    readonly noteNumber: string,
    readonly clientId: string,
    readonly createdOn: Date,
    readonly originalInvoiceNumber: string,
  ) {}

  add(item: BillingLine): void {
    this.items.push(item);
  }

  amountCents(): number {
    return this.items.reduce((sum, i) => sum + i.quantity * i.unitPriceCents, 0);
  }

  heading(): string {
    return `CREDIT NOTE ${this.noteNumber} for ${this.clientId}, issued ${this.createdOn.toISOString().slice(0, 10)} (refs ${this.originalInvoiceNumber})`;
  }
}
```

لكليهما رقم، وعميل، وتاريخ إصدار، وقائمة بنود، وإجمالي، وعنوان. ويحتاج تصدير المحاسبة المرور على «كل مستندات الفوترة» واليوم لديه حلقتان.

**الخطوة 0: اجعل الأسماء تتفق.** قبل نقل أي شيء، أعد التسمية حتى يكون للأشياء المتساوية أسماء متساوية: `noteNumber` إلى `number`، و`clientId` إلى `customerId`، و`createdOn` إلى `issuedOn`، و`add` إلى `addLine`، و`amountCents` إلى `totalCents`. كل إعادة تسمية عملية إعادة هيكلة صغيرة خاصة بها، مع اختبارات بينها.

**الخطوات من 1 إلى 3: صنف أعلى فارغ، ثم ارفع الحقول، وجسم المُنشئ، والطرق.**

**الخطوة 4: تتشارك العناوين مخططًا.** كلاهما يبني «LABEL number for customer, issued date» ويضيف الإشعار الدائن لاحقة. ينتقل المخطط للأعلى؛ وتصبح الأجزاء المختلفة مجردة أو قابلة لإعادة التعريف.

```typescript
export abstract class BillingDocument {
  protected readonly lines: BillingLine[] = [];

  constructor(
    readonly number: string,
    readonly customerId: string,
    readonly issuedOn: Date,
  ) {}

  addLine(line: BillingLine): void {
    this.lines.push(line);
  }

  totalCents(): number {
    return this.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }

  heading(): string {
    const date = this.issuedOn.toISOString().slice(0, 10);
    return `${this.label} ${this.number} for ${this.customerId}, issued ${date}${this.headingSuffix()}`;
  }

  protected abstract get label(): string;

  protected headingSuffix(): string {
    return "";
  }

  /** Signed amount for the ledger: invoices are debits, credit notes are credits. */
  abstract ledgerAmountCents(): number;
}

export class Invoice extends BillingDocument {
  constructor(number: string, customerId: string, issuedOn: Date, readonly dueOn: Date) {
    super(number, customerId, issuedOn);
  }

  protected get label(): string {
    return "INVOICE";
  }

  isOverdue(today: Date): boolean {
    return today > this.dueOn && this.totalCents() > 0;
  }

  ledgerAmountCents(): number {
    return this.totalCents();
  }
}

export class CreditNote extends BillingDocument {
  constructor(number: string, customerId: string, issuedOn: Date, readonly originalInvoiceNumber: string) {
    super(number, customerId, issuedOn);
  }

  protected get label(): string {
    return "CREDIT NOTE";
  }

  protected override headingSuffix(): string {
    return ` (refs ${this.originalInvoiceNumber})`;
  }

  ledgerAmountCents(): number {
    return -this.totalCents();
  }
}
```

**الخطوة 5: يستخدم العملاء الصنف الأعلى.** ينطوي تصدير المحاسبة إلى حلقة واحدة على النوع المشترك.

```typescript
function exportLedger(documents: readonly BillingDocument[]): string[] {
  return documents.map(
    (d) => [d.issuedOn.toISOString().slice(0, 10), d.number, d.customerId, d.ledgerAmountCents()].join(","),
  );
}

const inv = new Invoice("INV-2041", "CUST-88", new Date("2026-05-01"), new Date("2026-05-31"));
inv.addLine({ description: "Consulting, May", quantity: 12, unitPriceCents: 15_000 });

const cn = new CreditNote("CN-0007", "CUST-88", new Date("2026-05-20"), "INV-2041");
cn.addLine({ description: "Goodwill discount", quantity: 1, unitPriceCents: 20_000 });

console.log(exportLedger([inv, cn]));
console.log(cn.heading()); // CREDIT NOTE CN-0007 for CUST-88, issued 2026-05-20 (refs INV-2041)
```

بقيت قطعتان عمدًا في الأصناف الفرعية. `dueOn` و`isOverdue` ينتميان إلى الفواتير فقط؛ فالإشعار الدائن لا يتأخر أبدًا. و`originalInvoiceNumber` ينتمي إلى الإشعارات الدائنة فقط. قاوم إغراء رفعها «من أجل التناظر» بحقول اختيارية؛ فهكذا يصبح الصنف الأعلى درج خردة وتبدأ الأصناف الفرعية بوراثة أشياء ترفضها (رائحة [الإرث المرفوض](../الإرث-المرفوض/)).

كشف الاستخراج أيضًا مفهوم مجال حقيقيًا. كان فريق المالية يتحدث دائمًا عن «مستندات الفوترة»؛ والكود يفعل ذلك الآن أيضًا، واصطلاح الإشارة في دفتر الأستاذ، الذي كان مكررًا سابقًا في التصدير، يعيش الآن مع المستندات نفسها.

## متى تستخدمه

- **حين يتشارك صنفان أو أكثر حقولًا وسلوكًا ويكونان فعلًا أنواعًا من شيء واحد.** الفواتير والإشعارات الدائنة كلاهما مستندات فوترة؛ وحسابات التوفير والحسابات الجارية كلاهما حسابات.
- **حين يريد المستدعون معاملة الأصناف بشكل موحد.** يتيح نوع أعلى مشترك لحلقة واحدة، أو توقيع دالة واحد، أو مجموعة واحدة حملها كلها.
- **حين يظل إصلاح بحاجة إلى التطبيق مرتين.** المنطق المكرر في الأصناف الشقيقة ينجرف. وموطن واحد يوقف الانجراف.
- **حين ترى المخطط نفسه بخطوات مختلفة.** يمهّد استخراج صنف أعلى لـ[طريقة القالب](../طريقة-القالب/)، التي كثيرًا ما تكون أنظف شكل لهذا النوع من التكرار.
- **حين لا يكون للأصناف صنف أعلى بعد.** في لغات الوراثة الأحادية مثل TypeScript، الخانة متاحة، فاستخدامها يكلّف قليلًا.

## متى لا تستخدمه

- **حين يكون الكود المشترك قدرة، لا هوية.** إن احتاج `Invoice` و`Shipment` كلاهما تنسيق العناوين، فمنسّق عناوين يستخدمانه كلاهما أفضل من أب مشترك زائف. استخدم [استخراج صنف](../استخراج-صنف/).
- **حين يوسّع أي من الصنفين شيئًا آخر أصلًا.** لـTypeScript وراثة أحادية. استخدم [استخراج صنف](../استخراج-صنف/) أو وحدة مشتركة من الدوال.
- **حين يكون التشابه صدفة.** صنفان يصادف أن يتشاركا ثلاثة أسطر من الكود اليوم لكنهما يتطوران لأسباب مختلفة ينبغي أن يبقيا منفصلين؛ وربطهما عبر صنف أعلى يربط مستقبلهما.
- **حين ستحتاج الأصناف الفرعية إعادة تعريف معظم ما ترفعه.** تلك علامة على أن السلوك «المشترك» ليس مشتركًا. والصنف الأعلى المليء بطرق يعيد كل ابن تعريفها أسوأ من عدم وجود صنف أعلى.
- **حين سيكون التسلسل الهرمي عميقًا.** إضافة مستوى فوق تسلسل هرمي من مستويين يجعل القراء يتسلقون عدة ملفات لفهم طريقة واحدة، وهي [مشكلة اليويو](../مشكلة-اليويو/).

## إعادة الهيكلة العكسية

ليس هناك عكس دقيق. حين ينتهي صنف أعلى استخرجته بصنف فرعي واحد فقط يضيف قليلًا، يدمج [طي الهرمية](../طي-الهرمية/) الاثنين. وحين يتبيّن أن الوراثة العلاقة الخاطئة، يحتفظ [استبدال الصنف الأعلى بمفوَّض](../استبدال-الصنف-الأعلى-بمفوَّض/) بالكود المشترك لكنه يحوّله إلى مكوّن.

## أنماط ذات صلة

- [رفع الطريقة](../رفع-الطريقة/)، و[رفع الحقل](../رفع-الحقل/)، و[رفع جسم المُنشئ](../رفع-جسم-المُنشئ/): الحركات المفردة التي يُبنى منها استخراج صنف أعلى.
- [استخراج صنف](../استخراج-صنف/): البديل المبني على التركيب؛ فضّله للقدرات المشتركة أو حين تكون خانة الصنف الأعلى مشغولة.
- [طي الهرمية](../طي-الهرمية/): يدمج أبًا وابنًا لم يعودا مختلفين بما يكفي لتبرير صنفين.
- [استبدال الصنف الأعلى بمفوَّض](../استبدال-الصنف-الأعلى-بمفوَّض/): المخرج إن ثبت لاحقًا أن الوراثة المستخرجة خاطئة.
- [طريقة القالب](../طريقة-القالب/): النمط الذي تنتهي إليه كثيرًا حين يكون الكود المشترك مخططًا بخطوات متغيرة.
- [الشيفرة المكررة](../الشيفرة-المكررة/): الرائحة التي تعالجها عملية إعادة الهيكلة هذه.
- [أصناف بديلة بواجهات مختلفة](../أصناف-بديلة-بواجهات-مختلفة/): أصناف تؤدي المهمة نفسها بأسماء مختلفة، وكثيرًا ما تكون سابقة له.
- [الإرث المرفوض](../الإرث-المرفوض/): ما تحصل عليه إن رفعت أشياء لا تريدها إلا بعض الأصناف الفرعية.

## المراجع وقراءات إضافية

- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. يغطي الفصل 12، «Dealing with Inheritance»، استخراج صنف أعلى وعمليات الرفع. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler، «Extract Superclass»، كتالوج Refactoring، refactoring.com. <https://refactoring.com/catalog/extractSuperclass.html>
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الأولى (مع Kent Beck وJohn Brant وWilliam Opdyke وDon Roberts)، Addison-Wesley، 1999.
- William F. Opdyke، *Refactoring Object-Oriented Frameworks*، أطروحة دكتوراه، University of Illinois at Urbana-Champaign، 1992. تتضمن معالجة رسمية مبكرة لإنشاء أصناف عليا مجردة من أصناف موجودة.
- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. نمط Template Method والنقاش حول الوراثة مقابل التركيب.
- Joshua Kerievsky، *Refactoring to Patterns*، Addison-Wesley، 2004. يكمل «Form Template Method» من حيث يتوقف استخراج صنف أعلى، حين تتشارك طرق شقيقة مخططًا.
- TypeScript Handbook، «Classes»، بما فيه `extends`، والأصناف المجردة، و`override`. <https://www.typescriptlang.org/docs/handbook/2/classes.html>
- Wikipedia، «Inheritance (object-oriented programming)». <https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming)>
