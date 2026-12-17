---
title: وحدة الجدول
slug: وحدة-الجدول
category: enterprise-application
kind: pattern
summary: ضع منطق العمل لكل جدول في قاعدة البيانات في صنف واحد يعمل على مجموعة سجلات كاملة من صفوف ذلك الجدول، بدلًا من كائن واحد لكل صف.
aliases:
  - وحدة الجدول
  - Table Module
tags:
  - poeaa
  - domain-logic
  - record-set
  - persistence
related:
  - نص-المعاملة
  - نموذج-النطاق
  - مجموعة-السجلات
  - بوابة-بيانات-الجدول
  - طبقة-الخدمة
  - بوابة-بيانات-الصف
---
# وحدة الجدول

## ملخص

وحدة الجدول صنف واحد يحمل منطق العمل لكل صفوف [جدول قاعدة بيانات](https://en.wikipedia.org/wiki/Table_%28database%29) واحد (أو عرض). فبدلًا من كائن `Invoice` واحد لكل فاتورة، لديك نسخة `InvoiceModule` واحدة تغلّف [مجموعة السجلات](../مجموعة-السجلات/) من صفوف الفواتير، وتأخذ طرقها معرّف صف: `module.amountDue(invoiceId)`. وتمنحك بنية أكثر من كومة إجراءات مع الحفاظ على الشكل الجدولي للبيانات، ما يجعلها ملاءمة طبيعية للمنصات المبنية حول مجموعات السجلات.

## الغرض

تنظيم منطق النطاق حسب الجدول، حتى تعيش قواعد كل جدول في مكان واحد، مع إبقاء البيانات في الشكل الجدولي الذي تفهمه مسبقًا قاعدة البيانات، وطبقة الوصول إلى البيانات، ومكوّنات واجهة المستخدم المربوطة بالبيانات.

## المشكلة

تصون تطبيق حسابات مدينة مبنيًا على منصة تعيد فيها مكتبة الوصول إلى البيانات جداول من الصفوف (`DataTable` في الذاكرة، أو مجموعة نتائج، أو إطار بيانات). والشاشات مربوطة مباشرة بتلك الجداول: شبكة من الفواتير المفتوحة، ونموذج يعرض عميلًا واحدًا. ومنطق العمل متواضع لكنه حقيقي. المبلغ المستحق للفاتورة إجماليها ناقص المدفوعات. والفاتورة متأخرة حين يمر تاريخ الاستحقاق ويبقى شيء مستحقًا. وتعتمد رسوم التأخير على شروط الدفع للعميل. وتُطبَّق المدفوعات على أقدم فاتورة أولًا.

وضعت الشيفرة الأصلية هذا المنطق في نصوص معاملات ومعالجات أحداث واجهة المستخدم. ويُحسب «المبلغ المستحق» في أربعة أماكن: شبكة الفواتير، ومهمة خطابات المطالبة، وكشف حساب العميل، وشاشة الدفع. ونسي أحدها طرح الإشعارات الدائنة.

سيعني [نموذج النطاق](../نموذج-النطاق/) كامل ربط كل صف بكائنات وعودة، ومصارعة منصة تتوقع أدواتها كلها (الشبكات، والتقارير، وربط البيانات) جداول. تريد موطنًا واحدًا لكل مفهوم دون التخلي عن مجموعات السجلات.

## السياق والقوى المؤثرة

- **المنصة تتحدث بالجداول.** يعيد الوصول إلى البيانات مجموعات سجلات، وترتبط بها أدوات واجهة المستخدم والتقارير مباشرة.
- **المنطق يستحق موطنًا.** ينبغي أن تعيش قواعد الفواتير في مكان واحد، لا في معالجات الأحداث والنصوص.
- **عمليات المجموعات شائعة.** تعمل عمليات كثيرة عبر صفوف كثيرة: إجمالي المستحق، وتطبيق دفعة على أقدم الفواتير، وسرد الحسابات المتأخرة.
- **هوية الكائن غير مطلوبة.** تُعرَّف الصفوف بمفاتيح، ولا شيء يكسب من تغليف كل صف في كائنه الخاص.
- **التعقيد معتدل.** هناك قواعد، لكن ليس الكثير من القواعد المتفاعلة لدرجة تحتاج معها إلى تعدد الأشكال، أو الوراثة، أو كائنات دقيقة الحبيبات.
- **لا تستطيع الكائنات الإشارة بعضها إلى بعض مباشرة.** يجب أن يمر المنطق عبر الصفوف وعبر الجداول عبر المفاتيح، ما يحد مدى توسع النمط.

## الحل

أنشئ صنفًا واحدًا لكل جدول يهم منطق العمل. ابنه بمجموعة سجلات تحتوي الصفوف التي ينبغي أن يعمل عليها (كثيرًا ما تحمّلها [بوابة بيانات الجدول](../بوابة-بيانات-الجدول/)). وتأخذ كل طريقة تخص صفًا واحدًا مفتاح ذلك الصف. وتعمل الطرق التي تخص صفوفًا كثيرة عبر المجموعة كلها. وتُجرى التغييرات على مجموعة السجلات، التي تكتبها البوابة عائدة.

المشاركون:

- **وحدة الجدول**: صنف واحد لكل جدول، مثل `InvoiceModule` أو `CustomerModule`. ليست لها هوية خاصة؛ هناك نسخة واحدة لكل مجموعة سجلات، لا واحدة لكل صف.
- **مجموعة السجلات**: البيانات الجدولية في الذاكرة التي تغلّفها الوحدة، عادةً البنية نفسها التي أنتجها استعلام قاعدة البيانات.
- **بوابة بيانات الجدول**: تحمّل مجموعات السجلات وتحفظها بـSQL. وتبقى الوحدة نفسها خالية من SQL.
- **المستدعي**: عملية [طبقة الخدمة](../طبقة-الخدمة/)، أو نص معاملة، أو طبقة عرض تسأل الوحدات عن إجابات وتغييرات.

مقارنةً بـ[نص المعاملة](../نص-المعاملة/)، تنظّم وحدة الجدول المنطق حسب الاسم (الفواتير) لا حسب الفعل (تطبيق الدفعة). ومقارنةً بـ[نموذج النطاق](../نموذج-النطاق/)، لها نسخة واحدة لكل جدول بدلًا من واحدة لكل صف، فلا تستطيع استخدام تعدد الأشكال لكل صف أو رسوم كائنات غنية.

## البنية

```mermaid
flowchart LR
    S[Service or screen] --> IM[InvoiceModule]
    S --> CM[CustomerModule]
    IM --> RS1[(Invoice record set)]
    CM --> RS2[(Customer record set)]
    G[InvoiceGateway] -->|loads, saves| RS1
    G2[CustomerGateway] -->|loads, saves| RS2
    G --> DB[(Database)]
    G2 --> DB
    UI[Data-bound grid] --> RS1
```

تحمّل خدمة مجموعات السجلات عبر البوابات وتسلّم كلًّا منها إلى وحدتها. وتجيب الوحدات عن الأسئلة وتعدّل الصفوف بالمفتاح. ويمكن لشبكة مربوطة بالبيانات عرض مجموعة السجلات نفسها التي حدّثتها الوحدة للتو، وهذه الميزة الرئيسية للنمط على منصات مجموعات السجلات. وحين ينتهي العمل، تحفظ البوابة الصفوف المتغيرة.

## مثال

ليس لـTypeScript `DataTable` مدمج، فيستخدم المثال صنف مجموعة سجلات صغيرًا. وفي قاعدة شيفرة حقيقية قد تأتي مجموعة السجلات من برنامج التشغيل لديك، أو مكتبة أطر بيانات، أو نوع مولَّد.

```typescript
// A minimal record set: rows plus key lookup and change tracking.
export class RecordSet<Row extends { id: string }> {
  private readonly byId: Map<string, Row>;
  private readonly dirty = new Set<string>();

  constructor(readonly rows: Row[]) {
    this.byId = new Map(rows.map((r) => [r.id, r]));
  }
  get(id: string): Row {
    const row = this.byId.get(id);
    if (!row) throw new Error(`No row with id ${id}`);
    return row;
  }
  update(id: string, changes: Partial<Omit<Row, "id">>): void {
    Object.assign(this.get(id), changes);
    this.dirty.add(id);
  }
  changedRows(): Row[] {
    return [...this.dirty].map((id) => this.get(id));
  }
}

export interface InvoiceRow {
  id: string;
  customer_id: string;
  issued_on: Date;
  due_on: Date;
  total_cents: number;
  paid_cents: number;
  credited_cents: number;
  status: "open" | "paid" | "void";
}

export class InvoiceModule {
  constructor(private readonly invoices: RecordSet<InvoiceRow>) {}

  amountDue(invoiceId: string): number {
    const row = this.invoices.get(invoiceId);
    if (row.status === "void") return 0;
    return Math.max(0, row.total_cents - row.paid_cents - row.credited_cents);
  }

  isOverdue(invoiceId: string, today: Date): boolean {
    return this.invoices.get(invoiceId).due_on < today && this.amountDue(invoiceId) > 0;
  }

  outstandingFor(customerId: string): number {
    return this.invoices.rows
      .filter((r) => r.customer_id === customerId)
      .reduce((sum, r) => sum + this.amountDue(r.id), 0);
  }

  overdueInvoiceIds(today: Date): string[] {
    return this.invoices.rows.filter((r) => this.isOverdue(r.id, today)).map((r) => r.id);
  }

  /** Apply a payment to the customer's oldest open invoices first. Returns any unapplied remainder. */
  applyPayment(customerId: string, amountCents: number): number {
    let remaining = amountCents;
    const open = this.invoices.rows
      .filter((r) => r.customer_id === customerId && this.amountDue(r.id) > 0)
      .sort((a, b) => a.issued_on.getTime() - b.issued_on.getTime());

    for (const row of open) {
      if (remaining === 0) break;
      const applied = Math.min(remaining, this.amountDue(row.id));
      const paid = row.paid_cents + applied;
      remaining -= applied;
      this.invoices.update(row.id, {
        paid_cents: paid,
        status: paid + row.credited_cents >= row.total_cents ? "paid" : "open",
      });
    }
    return remaining;
  }
}
```

تحمّل عملية خدمة مجموعة السجلات عبر بوابة، وتدع الوحدة تقوم بالعمل، وتحفظ الصفوف المتغيرة في معاملة واحدة:

```typescript
interface Tx {}
interface Database { transaction<T>(work: (tx: Tx) => Promise<T>): Promise<T> }
interface InvoiceGateway {
  findOpenByCustomer(tx: Tx, customerId: string): Promise<InvoiceRow[]>;
  updatePayments(tx: Tx, rows: InvoiceRow[]): Promise<void>;
}
interface CreditGateway {
  insert(tx: Tx, customerId: string, amountCents: number): Promise<void>;
}

export async function receivePayment(
  db: Database,
  gateways: { invoices: InvoiceGateway; credits: CreditGateway },
  customerId: string,
  amountCents: number,
): Promise<{ unappliedCents: number }> {
  return db.transaction(async (tx) => {
    const rows = new RecordSet(await gateways.invoices.findOpenByCustomer(tx, customerId));
    const module = new InvoiceModule(rows);

    const unapplied = module.applyPayment(customerId, amountCents);
    await gateways.invoices.updatePayments(tx, rows.changedRows());
    if (unapplied > 0) await gateways.credits.insert(tx, customerId, unapplied);

    return { unappliedCents: unapplied };
  });
}
```

صارت قاعدة المبلغ المستحق موجودة مرة واحدة، في `InvoiceModule.amountDue`، وتسأل مهمة الكشوف، ومهمة المطالبة، وشاشة الدفع كلها الوحدة بدلًا من إعادة حسابه. والوحدة أيضًا سهلة الاختبار الوحدوي: ابنِ `RecordSet` من مصفوفة حرفية واستدعِ طرقها. وما لا تستطيعه الوحدة منح فاتورة منفردة سلوكها الخاص. فإن احتاجت فواتير الجملة وفواتير التجزئة قواعد رسوم تأخير مختلفة، ستنتهي بالتفرع على عمود نوع داخل الوحدة، وهذه إشارة إلى أن [نموذج النطاق](../نموذج-النطاق/) سيخدم أفضل.

## متى تستخدمه

- حين تكون منصتك وأدواتك مبنية حول مجموعات السجلات: `DataSet` و`DataTable` في .NET، والشبكات والتقارير المربوطة بالبيانات، أو الشيفرة المتمحورة حول أطر البيانات.
- حين يكون منطق العمل معتدلًا: أكثر مما تستطيع بضعة نصوص حمله بنظافة، وأقل مما يحتاجه نموذج كائنات غني.
- حين يعمل كثير من المنطق عبر صفوف كثيرة من جدول دفعة واحدة (الإجماليات، والتخصيصات، وتغييرات الحالة الدفعية).
- حين تريد قواعد كل جدول في صنف واحد دون كلفة ربط كل صف بكائن.
- حين ترتبط الشاشات مباشرة بالبيانات الجدولية وتريد أن تتدفق البيانات نفسها عبر منطق العمل دون تغيير.

## متى لا تستخدمه

- حين يحتاج النطاق إلى تعدد أشكال لكل صف، أو وراثة، أو علاقات غنية بين الكائنات. فاستخدم [نموذج النطاق](../نموذج-النطاق/).
- حين يكون المنطق رقيقًا لدرجة أن إجراءً واحدًا لكل عملية أوضح؛ فاستخدم [نص المعاملة](../نص-المعاملة/).
- حين لا تقدّم لغتك ومكتباتك تجريد مجموعة سجلات مريحًا، وستضطر لبناء واحد وصيانته لهذا النمط فقط.
- حين تمتد القواعد عبر عدة جداول بطرق معقدة، فتحتاج كل طريقة إلى ثلاث وحدات وحفنة من المفاتيح الأجنبية للإجابة عن سؤال.
- حين تكون مجموعات السجلات كبيرة جدًا، فيكون تحميل صفوف جدول كامل في الذاكرة غير عملي.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| موطن واحد لقواعد كل جدول، يزيل التكرار الموجود في النصوص | لا هوية لكل صف، فلا تعدد أشكال لكل صف ولا رسوم كائنات |
| يعمل مع مجموعات السجلات، وربط البيانات، وأدوات التقارير | يتطلب المنطق عبر الجداول تمرير المفاتيح بين الوحدات |
| ملاءمة طبيعية للعمليات القائمة على المجموعات عبر صفوف كثيرة | يتحول السلوك الخاص بالنوع إلى شروط على الأعمدة |
| شيفرة ربط قليلة: تبقى البيانات في شكل جدولي | يقرن المنطق ببنية الجدول؛ وتتموج تغييرات المخطط إلى الوحدات |
| سهل الاختبار بمجموعات سجلات في الذاكرة | أقل ألفة اليوم خارج .NET والبيئات المتمحورة حول البيانات |

التوتر المحوري بين البنية وشكل البيانات. تضيف وحدة الجدول بنية يفتقر إليها نص المعاملة، بتنظيم القواعد حسب الجدول، لكنها تُبقي البيانات عمدًا في جداول، فلا تستطيع التعبير عن السلوك دقيق الحبيبات الذي يستطيعه نموذج النطاق. ويضعها فاولر الخيار الأوسط: اخترها حين تكافئ بيئتك العمل بمجموعات السجلات ويكون المنطق لا تافهًا ولا معقدًا بعمق. وحين تجد نفسك تكتب `if (row.kind === ...)` في عدة طرق، فالبيانات تريد أن تكون كائنات.

## ملاحظات التنفيذ

- **نسخة أو ساكن.** يصف فاولر وحدات الجداول نسخًا تغلّف مجموعة سجلات، ويشير أيضًا إلى متغير ساكن تأخذ فيه الطرق مجموعة السجلات معاملًا. والنسخ أسهل اختبارًا وتحمل حالة مثل بحث مخزّن مؤقتًا.
- **مرّر المفاتيح، لا الصفوف.** تأخذ الطرق التي تخص صفًا واحدًا مفتاحه، ما يمنع المستدعين من تعديل الصفوف من وراء ظهر الوحدة.
- **دع البوابة تملك SQL.** تقترن [بوابة بيانات الجدول](../بوابة-بيانات-الجدول/) التي تعيد مجموعات سجلات طبيعيًا بهذا النمط؛ ولا تبني الوحدة استعلامات أبدًا.
- **حدّد نطاق مجموعات السجلات.** لا تحمّل إلا الصفوف التي تحتاجها العملية (الفواتير المفتوحة لعميل واحد)، لا الجدول كله.
- **العروض والاستعلامات مقبولة أيضًا.** يمكن لوحدة الجدول تغليف نتيجة ربط أو عرض قاعدة بيانات، لا جدولًا فعليًا فقط.
- **تتبّع التغييرات.** لا تكتب عائدًا إلا الصفوف المعدلة. تتتبع كثير من مكتبات مجموعات السجلات حالة الصف لك؛ ويعرض المثال الفكرة يدويًا.

## استخدامات معروفة

- صُمم `DataSet` و`DataTable` في ADO.NET من Microsoft حول هذا الأسلوب، ويستخدم كتاب PoEAA لفاولر .NET لتوضيحه.
- كثيرًا ما نظّمت تطبيقات سطح المكتب المربوطة بالبيانات المبنية بـVisual Basic، وDelphi، وWindows Forms المنطق حسب الجدول فوق مجموعات السجلات.
- كثيرًا ما تنتهي الشيفرة المتمحورة حول البيانات المبنية على أطر البيانات (pandas مثلًا) بوحدة واحدة لكل إطار شبيه بالجدول، مطبّقة الفكرة نفسها.

## أنماط ذات صلة

- [نص المعاملة](../نص-المعاملة/): ينظّم المنطق حسب العملية بدلًا من الجدول؛ أبسط وأقل بنية.
- [نموذج النطاق](../نموذج-النطاق/): ينظّم المنطق حسب الكائن، واحد لكل صف أو مفهوم؛ أغنى وأغلى.
- [مجموعة السجلات](../مجموعة-السجلات/): البيانات الجدولية في الذاكرة التي تعمل عليها وحدة الجدول.
- [بوابة بيانات الجدول](../بوابة-بيانات-الجدول/): مصدر البيانات المعتاد، يحمّل مجموعات السجلات ويحفظها لجدول واحد.
- [بوابة بيانات الصف](../بوابة-بيانات-الصف/): كائن واحد لكل صف؛ ملاءمة سيئة هنا لأن الوحدة تريد المجموعة كلها.
- [طبقة الخدمة](../طبقة-الخدمة/): تنسّق عدة وحدات وتعرّف حد المعاملة.

## المراجع وقراءات إضافية

- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002، الفصلان 2 و9. <https://martinfowler.com/books/eaa.html>
- Martin Fowler، «Table Module»، فهرس PoEAA. <https://martinfowler.com/eaaCatalog/tableModule.html>
- Martin Fowler، «Record Set»، فهرس PoEAA. <https://martinfowler.com/eaaCatalog/recordSet.html>
- Microsoft، «ADO.NET DataSets»، توثيق .NET Framework. <https://learn.microsoft.com/en-us/dotnet/framework/data/adonet/ado-net-datasets>
- Microsoft، «DataTable Class»، مرجع واجهة .NET البرمجية. <https://learn.microsoft.com/en-us/dotnet/api/system.data.datatable>
- Dino Esposito وAndrea Saltarello، *Microsoft .NET: Architecting Applications for the Enterprise*، الطبعة الثانية، Microsoft Press، 2014.
- ويكيبيديا، «Table (database)». <https://en.wikipedia.org/wiki/Table_(database)>
