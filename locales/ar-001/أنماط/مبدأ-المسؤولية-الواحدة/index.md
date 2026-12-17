---
title: مبدأ المسؤولية الواحدة
slug: مبدأ-المسؤولية-الواحدة
category: principles
kind: principle
summary: اجمع معًا الشيفرة التي تتغير للسبب نفسه، وافصل الشيفرة التي تتغير لأسباب مختلفة، حتى تكون كل وحدة مسؤولة أمام مجموعة واحدة من أصحاب المصلحة.
aliases:
  - مبدأ المسؤولية الواحدة
  - SRP
  - Single Responsibility Principle
tags:
  - solid
  - cohesion
  - object-oriented-design
  - modularity
related:
  - فصل-الاهتمامات
  - التماسك-العالي
  - مبدأ-فصل-الواجهات
  - مبدأ-الإغلاق-المشترك
  - التغيير-المتشعب
  - كائن-الإله
  - استخراج-صنف
  - جراحة-البندقية
---
# مبدأ المسؤولية الواحدة

## ملخص

يقول مبدأ المسؤولية الواحدة (SRP) إنه ينبغي أن يكون للوحدة سبب واحد للتغيير. وعمليًا يعني ذلك أن مجموعة واحدة من الناس، بمجموعة واحدة من الحاجات، ينبغي أن تكون مصدر طلبات التغيير لقطعة شيفرة معيّنة. وحين تتشارك مجموعتان بأولويات مختلفة صنفًا، قد يكسر تغيير لإحداهما الأخرى بهدوء، ويخبرك المبدأ بأن تفصل تلك الأجزاء.

## النص

صياغة روبرت سي. مارتن الأصلية، من *Agile Software Development: Principles, Patterns, and Practices* (2002)، هي:

> ينبغي ألا يكون للصنف إلا سبب واحد للتغيير.

وبالإنجليزية: «A class should have only one reason to change.». ولأن «سبب التغيير» ثبت أنه زلق، أعاد مارتن صياغته في *Clean Architecture* (2017) بمصطلحات الناس:

> ينبغي أن تكون الوحدة مسؤولة أمام فاعل واحد، وواحد فقط.

وبالإنجليزية: «A module should be responsible to one, and only one, actor.». والفاعل هنا دور، مجموعة من المستخدمين أو أصحاب المصلحة يريدون أن يتغير النظام بالطريقة نفسها: فريق المالية، أو المستودع، أو مكتب الامتثال، أو مديرو قواعد البيانات. والمبدأ هو حرف «S» في الاختصار SOLID.

## الأصل

الفكرة أقدم من اسمها. في السبعينيات، وصف لاري كونستانتين وإدوارد يوردن وتوم ديماركو وميلير بيج-جونز [التماسك](https://en.wikipedia.org/wiki/Cohesion_(computer_science)) بأنه الترابط الوظيفي للعناصر داخل وحدة، وحاجّوا بأن الوحدات عالية التماسك أسهل فهمًا وتغييرًا. وقدّم ديفيد بارناس حجة ذات صلة في ورقته عام 1972 «On the Criteria To Be Used in Decomposing Systems into Modules»: فكّك النظام حول قرارات التصميم المرجح تغيرها، وأخفِ كل قرار داخل وحدة واحدة.

منح مارتن هذه المجموعة من الأفكار اسمًا واختبارًا أحدّ، ونشرها واحدًا من مبادئه للتصميم كائني التوجه، بأكمل صورة في *Agile Software Development* عام 2002. وينسب مارتن الفضل صراحةً إلى ديماركو وبيج-جونز ويصف المبدأ بأنه إعادة صياغته للتماسك بمصطلحات القوى التي تدفع الوحدة إلى التغير. ونحو عام 2004، لاحظ مايكل فيذرز أن خمسة من مبادئ مارتن تشكّل كلمة SOLID، فثبت الاختصار. وفي تدوينة عام 2014، «The Single Responsibility Principle»، ردّ مارتن على القراءة الشائعة «ينبغي أن يفعل الصنف شيئًا واحدًا» وربط المبدأ بالناس الذين يطلبون التغييرات، ما قاد إلى الصياغة القائمة على الفاعلين في *Clean Architecture*.

## الشرح

أكثر سوء قراءة شيوعًا هو «ينبغي ألا يفعل كل صنف إلا شيئًا واحدًا». وتقود هذه القراءة إلى أصناف صغيرة جدًا بحيث لا يفعل كلٌّ منها شيئًا تقريبًا، وإلى تصاميم يجب أن تفتح فيها اثني عشر ملفًا لتتبع ميزة واحدة. «افعل شيئًا واحدًا» نصيحة جيدة للدوال، وهي قاعدة مختلفة.

يتعلق المبدأ بالتغيير، والتغيير يأتي من الناس. اسأل: من سيطلب مني تغيير هذه الشيفرة؟ إن كانت الإجابة «فريق المالية حين تتغير قواعد الضرائب» وأيضًا «التسويق حين يعيدون تصميم هوية بريد الفاتورة» وأيضًا «العمليات حين نرحّل قواعد البيانات»، فلهذه الوحدة ثلاثة أسباب للتغيير. وتعمل كل مجموعة من هذه بجدولها، وبأولوياتها، ولا تعرف أي منها شيئًا عن الأخريين.

الخطر هو الاقتران العرضي. افترض أن صنف `Invoice` يحسب الإجماليات للمالية ويعرض أيضًا بريد HTML للتسويق، ويتشارك الاثنان مساعدًا خاصًا يقرّب المبالغ. يطلب التسويق عرض المبالغ دون أصفار لاحقة، فيعدّل مطوّر المساعد المشترك، فصارت الإجماليات المرسلة إلى نظام المحاسبة تُقرَّب بشكل مختلف. لم يطلب أحد في المالية شيئًا، ولم يراجع أحد في المالية التغيير. هذا هو الإخفاق الذي يمنعه المبدأ.

والكلفة الثانية ضغط الدمج. حين يحرّر فريقان الملف نفسه لأسباب غير مترابطة، يتصادمان في التحكم بالإصدارات، وفي مراجعة الشيفرة، وفي النشر. والشيفرة التي تتغير لأسباب مختلفة ينبغي أن تعيش في أماكن مختلفة حتى تبقى تلك التغييرات مستقلة.

بهذه النظرة، المبدأ هو الشكل على مستوى الوحدة لنمط يظهر في كل مقياس. على مستوى الدالة هو «افعل شيئًا واحدًا». وعلى مستوى الصنف هو مبدأ المسؤولية الواحدة. وعلى مستوى الحزمة هو [مبدأ الإغلاق المشترك](../مبدأ-الإغلاق-المشترك/): الأصناف التي تتغير معًا تنتمي معًا. وعلى مستوى المعمارية هو الدافع لرسم حدود الخدمات و[السياق المحدود](../السياق-المحدود/) حول قدرات الأعمال.

## مثال

إليك صنف فوترة طلبات من متجر إلكتروني. يبدو مرتبًا، وكل طريقة فيه تخص الفواتير.

```typescript
interface LineItem {
  sku: string;
  description: string;
  quantity: number;
  unitPriceCents: number;
  taxRate: number; // for example 0.2 for 20%
}

interface Order {
  id: string;
  customerEmail: string;
  customerName: string;
  items: LineItem[];
  placedAt: Date;
}

interface SqlClient {
  query(sql: string, params: unknown[]): Promise<void>;
}

// Before: one class, three actors.
export class InvoiceService {
  constructor(private readonly db: SqlClient) {}

  // Finance: tax and totals.
  totalCents(order: Order): number {
    return order.items.reduce((sum, item) => {
      const net = item.quantity * item.unitPriceCents;
      return sum + this.round(net * (1 + item.taxRate));
    }, 0);
  }

  // Marketing: the customer-facing email.
  renderEmail(order: Order): string {
    const rows = order.items
      .map((i) => `<tr><td>${i.description}</td><td>${this.round(i.unitPriceCents) / 100}</td></tr>`)
      .join("");
    return `<h1>Thanks, ${order.customerName}!</h1><table>${rows}</table>
      <p>Total: ${this.totalCents(order) / 100}</p>`;
  }

  // Operations: storage layout.
  async save(order: Order): Promise<void> {
    await this.db.query(
      "INSERT INTO invoices (order_id, total_cents, issued_at) VALUES ($1, $2, $3)",
      [order.id, this.totalCents(order), order.placedAt],
    );
  }

  // Shared by all three. A change for one actor affects the others.
  private round(cents: number): number {
    return Math.round(cents);
  }
}
```

تستطيع ثلاث مجموعات طلب تغييرات هنا: المالية (قواعد الضرائب، ونمط التقريب)، والتسويق (تخطيط البريد، والصياغة)، والعمليات (المخطط، ومحرك التخزين). والمساعد المشترك `round` هو الفخ.

بعد تطبيق المبدأ، يحصل كل فاعل على وحدته، ويوصلها منسّق رقيق معًا.

```typescript
// Finance owns this. Rounding rules live here and nowhere else.
export class InvoiceCalculator {
  lineTotalCents(item: LineItem): number {
    const net = item.quantity * item.unitPriceCents;
    return Math.round(net * (1 + item.taxRate)); // round half up, per line
  }

  totalCents(order: Order): number {
    return order.items.reduce((sum, item) => sum + this.lineTotalCents(item), 0);
  }
}

// Marketing owns this. It formats numbers it is given and computes nothing.
export class InvoiceEmailRenderer {
  private readonly money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

  render(order: Order, totalCents: number): { subject: string; html: string } {
    const rows = order.items
      .map((i) => `<tr><td>${i.description}</td><td>${this.money.format(i.unitPriceCents / 100)}</td></tr>`)
      .join("");
    return {
      subject: `Your order ${order.id}`,
      html: `<h1>Thanks, ${order.customerName}!</h1><table>${rows}</table>
        <p>Total: ${this.money.format(totalCents / 100)}</p>`,
    };
  }
}

// Operations owns this. Schema changes stop here.
export class InvoiceRepository {
  constructor(private readonly db: SqlClient) {}

  async save(orderId: string, totalCents: number, issuedAt: Date): Promise<void> {
    await this.db.query(
      "INSERT INTO invoices (order_id, total_cents, issued_at) VALUES ($1, $2, $3)",
      [orderId, totalCents, issuedAt],
    );
  }
}

interface Mailer {
  send(to: string, subject: string, html: string): Promise<void>;
}

// The use case: coordinates, owns no business rule of its own.
export class IssueInvoice {
  constructor(
    private readonly calculator: InvoiceCalculator,
    private readonly renderer: InvoiceEmailRenderer,
    private readonly repository: InvoiceRepository,
    private readonly mailer: Mailer,
  ) {}

  async execute(order: Order): Promise<void> {
    const total = this.calculator.totalCents(order);
    await this.repository.save(order.id, total, order.placedAt);
    const email = this.renderer.render(order, total);
    await this.mailer.send(order.customerEmail, email.subject, email.html);
  }
}
```

وعند الاستخدام:

```typescript
declare const db: SqlClient;
declare const mailer: Mailer;
declare const order: Order;

const issueInvoice = new IssueInvoice(
  new InvoiceCalculator(),
  new InvoiceEmailRenderer(),
  new InvoiceRepository(db),
  mailer,
);
await issueInvoice.execute(order);
```

صار حين يريد التسويق تخطيط بريد جديدًا، لا يلمس الفرق إلا `InvoiceEmailRenderer`، ولا تحتاج المالية إلى مراجعته، ولا يمكن أن تتغير إجماليات المحاسبة بالصدفة. وحين تنتقل المالية إلى تقريب المصرفيين، يلتقط البريد الإجمالي الجديد تلقائيًا لأنه يتلقى الإجمالي بدلًا من حسابه. لاحظ أن النتيجة أربعة أصناف صغيرة، لا أربعة عشر: يتبع التقسيم الفاعلين، لا كل فعل في الأصل.

## متى تستخدمه

- حين يحرّر أشخاص مختلفون صنفًا أو وحدة لأسباب غير مترابطة، وتتصادم تلك التحريرات في المراجعات أو الدمج.
- حين كسر تغيير طلبه فريق سلوكًا يعتمد عليه فريق آخر، خصوصًا عبر مساعد خاص مشترك.
- حين يخلط صنف قواعد الأعمال مع اهتمامات العرض، أو الاستمرارية، أو النقل، فيتطلب اختبار قاعدة قاعدة بيانات أو خادم HTTP.
- حين تجد نفسك تكتب رسائل إيداع مثل «حدّث تقريب الضرائب وأصلح خطأً مطبعيًا في البريد» للملف نفسه أسبوعًا بعد أسبوع.
- حين تصمم وحدة جديدة وتستطيع أصلًا تسمية فاعلين بجداول تغيير مختلفة.

## متى لا تستخدمه

- حين تكون الشيفرة صغيرة ومستقرة ولها مصدر تغيير واقعي واحد. فتقسيمها يضيف ملفات ولاتوجيهًا بلا مردود.
- حين لا تستطيع تسمية الفاعلين بعد، مثلًا في نموذج أولي مبكر أو [الاستكشاف السريع](../الاستكشاف-السريع/). انتظر حتى تكشف طلبات التغيير الحقيقية الدروز.
- حين تتغير «المسؤوليات» التي تريد فصلها معًا دائمًا. فتقسيمها ينتج [جراحة البندقية](../جراحة-البندقية/)، حيث يلمس كل تغيير عدة ملفات.
- حين سيبعثر التقسيم قاعدة أعمال واحدة عبر وحدات لمجرد جعل كل صنف أقصر.
- السكربتات، وعمليات الترحيل لمرة واحدة، وشيفرة اللصق التي ستُحذف بعد الاستخدام.

## تطبيق المبدأ

1. **اسرد الفاعلين.** لوحدة تشك فيها، دوّن من طلب تغييرات في السنة الماضية، من تاريخ التحكم بالإصدارات أو متتبع المشكلات. وجمّع الطلبات حسب الدور.
2. **اربط الشيفرة بالفاعلين.** علّم كل طريقة أو حقل بالفاعل الذي يهتم به. والمساعدات الخاصة المشتركة التي يستخدمها أكثر من فاعل هي نقاط الخطر.
3. **افصل البيانات عن السلوك إن لزم.** شكل شائع هو بنية بيانات عادية (`Order`) تُمرَّر إلى عدة أصناف صغيرة، يملك كلًّا منها فاعل واحد. ويسمّي مارتن صنفًا منسّقًا فوقها [الواجهة](../الواجهة/)؛ وصنف حالة الاستخدام أعلاه يؤدي ذلك الدور.
4. **كرّر المساعدات المشتركة حين يختلف الفاعلون.** إن كانت المالية والتسويق كلاهما «يقرّب»، فامنح كلًّا منهما تقريبه. يبدو هذا انتهاكًا لـ[لا تكرر نفسك](../لا-تكرر-نفسك/)، وليس كذلك: يمثّل التقريبان معرفة مختلفة صادف أنها تتشارك سطر شيفرة اليوم.
5. **استخدم إعادات الهيكلة، لا إعادات الكتابة.** تقوم [استخراج صنف](../استخراج-صنف/) و[نقل دالة](../نقل-دالة/) و[تقسيم المرحلة](../تقسيم-المرحلة/) بأغلب العمل بخطوات صغيرة آمنة تحت الاختبارات.
6. **راقب الأعراض.** يقول [التغيير المتشعب](../التغيير-المتشعب/) (وحدة واحدة تتغير لأسباب كثيرة) إن لديك فصلًا قليلًا جدًا. ويقول جراحة البندقية (سبب واحد يغيّر وحدات كثيرة) إنك قسّمت أكثر من اللازم أو على الخط الخطأ.

## سوء التطبيق والحدود

المبدأ سهل الاقتباس وصعب التطبيق، لأن «المسؤولية» و«سبب التغيير» يعتمدان على حكم بشأن المستقبل.

- **التفتيت.** معاملة المبدأ على أنه «طريقة واحدة لكل صنف» ينتج غابة من الأصناف والواجهات الصغيرة جدًا، كلٌّ منها بسيط إلى حد التفاهة، والسلوك الفعلي مخفي في التوصيل بينها. فتقايض شيئًا كبيرًا واحدًا تستطيع قراءته بخمسين شيئًا صغيرًا لا تستطيع الاحتفاظ بها في رأسك.
- **التقسيم حسب الطبقة التقنية فقط.** نقل كل عبارة SQL إلى مستودع وكل سلسلة نصية إلى منسّق صحيح أحيانًا، لكنه ليس تلقائيًا تطبيقًا للمبدأ. إن كان الفاعل الوحيد فريق منتج واحدًا، فقد تكون وحدة واحدة حسنة التنظيم التصميم الأفضل.
- **تخمين الفاعلين.** الفصل التخميني لتغيير لا يأتي أبدًا شكل من [العمومية التخمينية](../العمومية-التخمينية/). وفضّل التقسيم حين يظهر الفاعل الثاني فعلًا.
- **تجاهل التماسك داخل المسؤولية.** يخبرك المبدأ بما تفصله. ولا يخبرك كيف تُبقي كل قطعة متسقة؛ فـ[التماسك العالي](../التماسك-العالي/) و[خبير المعلومات](../خبير-المعلومات/) يساعدان هناك.
- **الخلط بينه وبين حروف SOLID الأخرى.** يخص المبدأ أسباب تغير الوحدة. أما [مبدأ فصل الواجهات](../مبدأ-فصل-الواجهات/) فيخص ما يراه العملاء؛ فقد يخدم صنف فاعلًا واحدًا ومع ذلك يكشف واجهة أعرض مما يناسب بعض عملائه.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| لا تستطيع التغييرات لصاحب مصلحة واحد كسر آخر بصمت | وحدات وملفات ومعاملات مُنشئ أكثر للتنقل |
| وحدات أصغر أسهل اختبارًا بمعزل | يتوزع السلوك؛ وتتبع ميزة يعني القفز بين الملفات |
| تعارضات دمج أقل بين الفرق | يتطلب حكمًا بشأن تغيير مستقبلي قد يكون خاطئًا |
| ملكية واضحة، تقابل حدود الفرق جيدًا | الإفراط في التطبيق ينشئ لاتوجيهًا بلا فائدة |
| قواعد الأعمال المفصولة عن الإدخال والإخراج قابلة لإعادة الاستخدام والنقل | يتطلب أحيانًا تكرارًا متعمدًا يبدو خاطئًا للمراجعين |

التوتر المحوري بين المحلية والعزل. إبقاء الشيفرة المترابطة في مكان واحد يجعلها سهلة القراءة والتغيير حين يملك شخص واحد كل شيء. وفصلها حسب الفاعل يجعل تغييرها آمنًا حين يلمسها عدة أشخاص بأهداف مختلفة. دع تاريخ التغيير الحقيقي يقرر: في أول مرة تتصادم فيها طلبات فاعلين في صنف واحد، قسّمه على ذلك الخط، واترك البقية.

## أنماط ذات صلة

- [فصل الاهتمامات](../فصل-الاهتمامات/): الفكرة الأوسع؛ والمبدأ اختبار محدد لمكان رسم الخط، بناءً على من يطلب التغيير.
- [التماسك العالي](../التماسك-العالي/): النظير في GRASP، يركز على إبقاء المسؤوليات المترابطة معًا.
- [مبدأ فصل الواجهات](../مبدأ-فصل-الواجهات/): يطبّق تقسيمًا مشابهًا من جهة العميل، على الواجهات التي تكشفها الوحدة.
- [مبدأ الإغلاق المشترك](../مبدأ-الإغلاق-المشترك/): المبدأ على مستوى الحزمة أو المكوّن.
- [التغيير المتشعب](../التغيير-المتشعب/): رائحة الشيفرة التي تشير إلى انتهاك المبدأ.
- [جراحة البندقية](../جراحة-البندقية/): الرائحة المعاكسة، كثيرًا ما يسببها الإفراط في التقسيم.
- [كائن الإله](../كائن-الإله/): النمط المضاد في الطرف الأقصى من تجاهل المبدأ.
- [استخراج صنف](../استخراج-صنف/): إعادة الهيكلة الرئيسية لإصلاح انتهاك.
- [مبدأ المفتوح المغلق](../مبدأ-المفتوح-المغلق/): المسؤوليات المفصولة جيدًا أسهل توسيعًا دون تعديل.

## المراجع وقراءات إضافية

- Robert C. Martin، *Agile Software Development: Principles, Patterns, and Practices*، Prentice Hall، 2002. فصل المبدأ هو البيان الأصلي بطول كتاب. <https://www.informit.com/store/agile-software-development-principles-patterns-and-practices-9780135974445>
- Robert C. Martin، *Clean Architecture: A Craftsman's Guide to Software Structure and Design*، Prentice Hall، 2017، الفصل 7، «SRP: The Single Responsibility Principle». <https://www.informit.com/store/clean-architecture-a-craftsmans-guide-to-software-structure-9780134494166>
- Robert C. Martin، «The Single Responsibility Principle»، The Clean Code Blog، 2014. <https://blog.cleancoder.com/uncle-bob/2014/05/08/SingleReponsibilityPrinciple.html>
- Robert C. Martin، «The Principles of OOD»، butunclebob.com. <http://butunclebob.com/ArticleS.UncleBob.PrinciplesOfOod>
- David L. Parnas، «On the Criteria To Be Used in Decomposing Systems into Modules»، *Communications of the ACM* 15(12)، 1972. <https://doi.org/10.1145/361598.361623>
- Tom DeMarco، *Structured Analysis and System Specification*، Yourdon Press، 1978.
- Meilir Page-Jones، *The Practical Guide to Structured Systems Design*، Yourdon Press، 1980.
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. يتناول التغيير المتشعب، وجراحة البندقية، واستخراج الصنف. <https://martinfowler.com/books/refactoring.html>
- Microsoft، «Architectural principles»، أدلة معمارية .NET. <https://learn.microsoft.com/en-us/dotnet/architecture/modern-web-apps-azure/architectural-principles>
- ويكيبيديا، «Single-responsibility principle». <https://en.wikipedia.org/wiki/Single-responsibility_principle>
