---
title: الاقتران المنخفض
slug: الاقتران-المنخفض
category: grasp
kind: pattern
summary: أسند المسؤوليات بحيث تعتمد الأصناف على أقل عدد ممكن من الأصناف الأخرى، وعلى أقل قدر ممكن مما يخصها، بقدر ما يسمح التصميم.
aliases:
  - الاقتران المنخفض
  - Low Coupling
tags:
  - grasp
  - coupling
  - modularity
  - dependency-management
related:
  - التماسك-العالي
  - خبير-المعلومات
  - اللاتوجيه-المباشر
  - التغيرات-المحمية
  - قانون-ديميتر
  - مبدأ-عكس-التبعية
  - إخفاء-المعلومات
  - جراحة-البندقية
---
# الاقتران المنخفض

## ملخص

الاقتران المنخفض هو مبدأ GRASP (General Responsibility Assignment Software Patterns) الذي يطلب منك أن تختار، من بين الطرق الممكنة لإسناد مسؤولية، الطريقة التي تنشئ أقل التبعيات وأضعفها بين الأصناف. يقيس [الاقتران](https://en.wikipedia.org/wiki/Coupling_(computer_programming)) مدى قوة اتصال عنصر بغيره، أو معرفته بها، أو اعتماده عليها. وأقل منه يعني أن التغييرات تبقى محلية، وأن الأصناف أسهل فهمًا وحدها، وأن الأجزاء يمكن إعادة استخدامها واختبارها دون جرّ بقية النظام معها.

## الغرض

إبقاء عدد التبعيات بين عناصر التصميم وقوتها منخفضين، حتى يفرض التغيير في عنصر أقل عدد ممكن من التغييرات في أماكن أخرى. ويعامله لارمان مبدأً تقييميًا: تطبّقه لمقارنة تصاميم بديلة، لا وصفةً تنتج تصميمًا واحدًا.

## المشكلة

لنظام مخزون لسلسلة متاجر أدوات مهمة ليلية تعيد طلب البضائع. يبدو صنفها `ReorderJob` هكذا:

```typescript
class ReorderJob {
  async run() {
    const pg = new PgClient(process.env.DATABASE_URL!);
    const rows = await pg.query("SELECT * FROM stock s JOIN products p ON p.sku = s.sku WHERE s.on_hand < p.reorder_point");
    for (const row of rows) {
      const qty = row.reorder_point * 2 - row.on_hand;
      if (row.supplier_code === "ACME") await new AcmeSoapClient().placeOrder(row.sku, qty);
      else await new FastenCoRestClient(process.env.FASTENCO_KEY!).order({ item: row.sku, count: qty });
      await new SmtpMailer("smtp.internal").send("purchasing@example.com", `Reordered ${qty} of ${row.sku}`);
    }
  }
}
```

يعرف هذا الصنف الواحد مشغّل قاعدة البيانات، ومخطط SQL لجدولين، ومعادلة إعادة الطلب، وبروتوكولي مورّدين، وخادم البريد، وعنوان فريق المشتريات. حين يتغير مخطط قاعدة البيانات، ينكسر. وحين يغيّر مورّد واجهته البرمجية، ينكسر. وحين تريد المشتريات رسالة Slack بدلًا من البريد، ينكسر. ولا تستطيع اختبار معادلة إعادة الطلب دون قاعدة بيانات وبيئتي اختبار لدى مورّدين. وكل تغيير من هذه يتموج أيضًا إلى كل صنف آخر مكتوب بالأسلوب نفسه: رائحة [جراحة البندقية](../جراحة-البندقية/)، والعَرَض المميز للاقتران العالي.

## السياق والقوى المؤثرة

- **التبعيات لا مفر منها.** تتعاون الكائنات بمعرفة بعضها. والتصميم ذو الاقتران الصفري لا يفعل شيئًا مفيدًا.
- **بعض التبعيات مستقرة، وبعضها متقلب.** الاعتماد على المكتبة القياسية للغة رخيص. والاعتماد على حزمة تطوير مورّد، أو مخطط قاعدة بيانات، أو صنف داخلي لفريق آخر مكلف.
- **تختلف أنواع الاقتران في القوة.** معرفة اسم نوع أضعف من استدعاء طرقه، وهذا أضعف من قراءة حقوله، وهذا أضعف من اشتقاق صنف فرعي منه أو مشاركته حالة عامة قابلة للتغيير.
- **للفصل كلفة.** تضيف الواجهات والأحداث والمحوّلات لاتوجيهًا، وملفات، ومفاهيم. والكثير منه يجعل الشيفرة صعبة التتبع.
- **مبادئ أخرى تجذب في الاتجاه المعاكس.** وضع السلوك مع البيانات ([خبير المعلومات](../خبير-المعلومات/)) يخفض الاقتران عادةً، لكن تقسيم الأصناف للتركيز ([التماسك العالي](../التماسك-العالي/)) قد يرفع عدد الاتصالات.

## الحل

حين تسند مسؤولية، قارن البدائل بمقدار ما تقرنه، وفضّل الذي يضيف أقل التبعيات وأضعفها، خصوصًا لأشياء يُرجّح أن تتغير. عمليًا:

- **أعطِ العمل للصنف الذي يعرف البيانات أصلًا**، حتى لا يضطر غيره إلى مد يده إليها. فالخبير والاقتران المنخفض يتفقان عادةً.
- **اعتمد على واجهات ضيقة تملكها** بدلًا من أصناف بنية تحتية ملموسة، حتى تجلس التفاصيل المتقلبة خلف حد مستقر ([مبدأ عكس التبعية](../مبدأ-عكس-التبعية/)).
- **مرّر البيانات التي تحتاجها الدالة**، لا رسم الكائنات كله الذي صادف أنه يحتويها.
- **تحدّث إلى المتعاونين المباشرين فقط**، متبعًا [قانون ديميتر](../قانون-ديميتر/)، بدلًا من التنقل في سلاسل من أحشاء كائنات أخرى.
- **أخفِ قرارات التصميم** داخل الوحدة التي تتخذها، وفق [إخفاء المعلومات](https://en.wikipedia.org/wiki/Information_hiding) لدى بارناس.
- **أنشئ الكائنات حيث يوجد الاقتران أصلًا** (انظر [المنشئ](../المنشئ/)) واحقن البقية.

تقدّم أدبيات التصميم البنيوي الكلاسيكية مفردات للقوة. من الأقوى (الأسوأ) إلى الأضعف: اقتران المحتوى (مد اليد إلى أحشاء وحدة أخرى)، والاقتران المشترك (بيانات عامة مشتركة)، واقتران التحكم (تمرير أعلام توجّه منطق وحدة أخرى)، واقتران الختم (تمرير سجل كامل حين يُحتاج إلى جزء)، واقتران البيانات (تمرير القيم المطلوبة فقط). وأضافت أعمال لاحقة فروقًا أدق، أبرزها [التلازم](https://en.wikipedia.org/wiki/Connascence) (connascence)، وهي مفردات لأنواع الاقتران قدّمها ميلير بيج-جونز (Meilir Page-Jones) في التسعينيات.

## البنية

```mermaid
classDiagram
    class ReorderJob {
        +run() Promise~ReorderSummary~
    }
    class StockLevels {
        <<interface>>
        +belowReorderPoint() Promise~StockItem[]~
    }
    class SupplierOrders {
        <<interface>>
        +place(supplierCode, sku, quantity) Promise~string~
    }
    class Notifier {
        <<interface>>
        +notify(summary) Promise~void~
    }
    class ReorderPolicy {
        +quantityFor(item) number
    }
    ReorderJob --> StockLevels
    ReorderJob --> SupplierOrders
    ReorderJob --> Notifier
    ReorderJob --> ReorderPolicy
    StockLevels <|.. PostgresStockLevels
    SupplierOrders <|.. SupplierRouter
    Notifier <|.. EmailNotifier
```

صار `ReorderJob` يعتمد على ثلاث واجهات صغيرة وصنف سياسة عادي واحد، كلها معرّفة في وحدة المخزون نفسها. وتعتمد التطبيقات الملموسة على الواجهات، لا العكس. ويلمس تغيير المخطط `PostgresStockLevels`؛ ويلمس تغيير المورّد الموجِّه أو محوّلًا واحدًا؛ وقناة الإشعار الجديدة `Notifier` جديد.

## مثال

```typescript
interface StockItem { sku: string; supplierCode: string; onHand: number; reorderPoint: number }

interface StockLevels { belowReorderPoint(): Promise<StockItem[]> }
interface SupplierOrders { place(supplierCode: string, sku: string, quantity: number): Promise<string> }
interface Notifier { notify(summary: ReorderSummary): Promise<void> }

interface ReorderSummary { placed: { sku: string; quantity: number; reference: string }[]; failed: string[] }

// Pure rule: data coupling only. Takes the values it needs, returns a number.
class ReorderPolicy {
  constructor(private readonly targetMultiplier = 2) {}

  quantityFor(item: Pick<StockItem, "onHand" | "reorderPoint">): number {
    return Math.max(0, item.reorderPoint * this.targetMultiplier - item.onHand);
  }
}

class ReorderJob {
  constructor(
    private readonly stock: StockLevels,
    private readonly suppliers: SupplierOrders,
    private readonly notifier: Notifier,
    private readonly policy: ReorderPolicy,
  ) {}

  async run(): Promise<ReorderSummary> {
    const summary: ReorderSummary = { placed: [], failed: [] };
    for (const item of await this.stock.belowReorderPoint()) {
      const quantity = this.policy.quantityFor(item);
      if (quantity === 0) continue;
      try {
        const reference = await this.suppliers.place(item.supplierCode, item.sku, quantity);
        summary.placed.push({ sku: item.sku, quantity, reference });
      } catch {
        summary.failed.push(item.sku);
      }
    }
    await this.notifier.notify(summary);
    return summary;
  }
}
```

تنحصر فروق المورّدين في موجِّه واحد يربط رمز المورّد بمحوّل. ولا يعرف بروتوكول كل مورّد إلا المحوّلات:

```typescript
interface SupplierAdapter { order(sku: string, quantity: number): Promise<string> }

class SupplierRouter implements SupplierOrders {
  constructor(private readonly adapters: ReadonlyMap<string, SupplierAdapter>) {}

  place(supplierCode: string, sku: string, quantity: number): Promise<string> {
    const adapter = this.adapters.get(supplierCode);
    if (!adapter) return Promise.reject(new Error(`no adapter for supplier ${supplierCode}`));
    return adapter.order(sku, quantity);
  }
}
```

جذر التركيب هو المكان الوحيد الذي يعرف كل صنف ملموس:

```typescript
const job = new ReorderJob(
  new PostgresStockLevels(pool),
  new SupplierRouter(new Map([["ACME", new AcmeAdapter(acmeConfig)], ["FASTENCO", new FastenCoAdapter(fastenCoKey)]])),
  new EmailNotifier(mailer, "purchasing@example.com"),
  new ReorderPolicy(2),
);
await job.run();
```

ولا يحتاج الاختبار إلى قاعدة بيانات، أو مورّد، أو خادم بريد:

```typescript
const sent: ReorderSummary[] = [];
const testJob = new ReorderJob(
  { belowReorderPoint: async () => [{ sku: "BOLT-M8", supplierCode: "ACME", onHand: 30, reorderPoint: 100 }] },
  { place: async (_code, sku, qty) => `PO-${sku}-${qty}` },
  { notify: async (s) => { sent.push(s); } },
  new ReorderPolicy(2),
);
const result = await testJob.run();
// result.placed[0] => { sku: "BOLT-M8", quantity: 170, reference: "PO-BOLT-M8-170" }
```

عُدّ ما يعرفه كل صنف الآن. يعرف `ReorderPolicy` رقمين. ويعرف `ReorderJob` أربعة تجريدات يملكها. ويعرف كل محوّل نظامًا خارجيًا واحدًا. أما الصنف الأصلي فكان يعرف كل شيء.

## متى تستخدمه

- دائمًا، عدسةً عند مقارنة طريقتين لإسناد مسؤولية. إنه فاصل تعادل نادرًا ما يضر تطبيقه.
- حين يظل تغيير في منطقة يفرض تحريرات في أصناف غير ذات صلة.
- حين لا يمكن اختبار الأصناف وحدةً دون قواعد بيانات أو شبكات أو ساعات حقيقية.
- حين تمد الشيفرة يدها عبر سلاسل من الكائنات (`a.b().c().d`) أو تقرأ حقول أصناف أخرى لاتخاذ القرارات.
- حين تُقرأ حالة مشتركة عامة أو على مستوى الوحدة قابلة للتغيير وتُكتب من أماكن كثيرة.
- حين تعتمد وحدات تملكها فرق مختلفة على أحشاء بعضها، فلا تستطيع الفرق الإصدار باستقلال.

## متى لا تستخدمه

- حين تكون التبعية على شيء مستقر وأساسي: المكتبة القياسية للغة، أو نوع مجموعة ناضج، أو إطار عمل راسخ التزمت به. فإخفاء `Array` أو `Date` خلف واجهات يضيف كلفة بلا فائدة.
- حين يتغير صنفان معًا دائمًا وينتميان إلى المفهوم نفسه. ففرض واجهة بينهما يخفي علاقتهما الحقيقية؛ ادمجهما أو أبقهما في وحدة واحدة.
- حين تكون الشيفرة سكربتًا قصير العمر، أو نموذجًا أوليًا، أو ترحيلًا لمرة واحدة لا يُتوقع فيه تغيير.
- حين يتطلب الفصل واجهات تخمينية لتنوع لم يطلبه أحد. فذلك [العمومية التخمينية](../العمومية-التخمينية/).
- في الحلقات الداخلية الحرجة للأداء حيث للاتوجيه الواجهات أو الأحداث كلفة مقيسة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تبقى التغييرات محلية؛ وآثار التموج أقل | واجهات ومحوّلات وشيفرة توصيل أكثر |
| الأصناف أسهل فهمًا وحدها | تتبع طلب من بدايته إلى نهايته يعني القفز عبر ملفات أكثر |
| يمكن اختبار الوحدات بمزيفات بسيطة | التصاميم المفرطة في التجريد تخفي ما يفعله النظام فعلًا |
| يمكن إعادة استخدام الأجزاء واستبدالها باستقلال | قد يحجب اللاتوجيه خصائص الأداء |
| تستطيع الفرق العمل والإصدار باستقلال أكبر | دفع الاقتران إلى الأسفل أحيانًا لا يفعل إلا نقله إلى التهيئة أو التوصيل وقت التشغيل |

التوتر المحوري أن الاقتران ليس شرًا يُستأصل بل كلفة تُنفق بحكمة. بعض الاقتران هو جوهر التصميم: يجب أن يعرف الطلب بنوده. ويطلب منك الاقتران المنخفض إنفاق تلك الميزانية على الأشياء المستقرة وعلى العلاقات التي تعكس المجال، وتجنب إنفاقها على التفاصيل المتقلبة أو المعرفة العرضية. واقرنه بالتماسك العالي: يصف الاثنان معًا وحدات قوية من الداخل ومرخية فيما بينها.

## ملاحظات التنفيذ

- **قِس التبعيات، لا الأصناف فقط.** تبلّغ أدوات التحليل الساكن عن الاقتران الوارد والصادر (كم يعتمد على وحدة، وكم تعتمد هي عليه). والوحدة ذات القيم العالية في الاثنين هشة ومركزية.
- **راقب القوة، لا العدد فقط.** خمسة استدعاءات عبر واجهة ضيقة أفضل من وصول مباشر واحد إلى حقل في أحشاء وحدة أخرى.
- **امتلك الواجهات التي تعتمد عليها.** عرّف `StockLevels` في وحدة المخزون، لا في وحدة قاعدة البيانات. فذلك يُبقي سهم التبعية متجهًا إلى سياسة مستقرة.
- **تقلل الأحداث الاقتران الزمني واقتران الاستدعاء.** نشر «أُعيد طلب المخزون» بدلًا من استدعاء المشتريات مباشرة يتيح ظهور مستمعين جدد دون تغيير الناشر، على حساب تتبع أصعب.
- **لا تخفِ الاقتران في المتغيرات العامة.** محدّد موقع الخدمات أو السجل العام يزيل الاستيرادات المرئية لكنه يُبقي الاقتران، وقد صار الآن غير مرئي. فضّل معاملات المُنشئ الصريحة.
- **استخدم [اللاتوجيه المباشر](../اللاتوجيه-المباشر/) و[التغيرات المحمية](../التغيرات-المحمية/) عن قصد.** إنهما آليتا GRASP لخفض الاقتران عند نقطة تغيير محددة.

## استخدامات معروفة

- فلسفة Unix في البرامج الصغيرة التي تتواصل عبر تدفقات نصية تمرين واسع النطاق في اقتران البيانات.
- تكشف معماريات الإضافات في محررات مثل Visual Studio Code واجهة امتداد ضيقة حتى لا تعتمد الامتدادات على أحشاء المحرر.
- تبني المنافذ والمحوّلات ([المعمارية السداسية](../المعمارية-السداسية/)) تطبيقات كاملة حول مبدأ أن المجال لا يعتمد إلا على واجهات يملكها.

## أنماط ذات صلة

- [التماسك العالي](../التماسك-العالي/): مبدؤه الشريك؛ تميل الوحدة المتماسكة إلى الحاجة إلى اتصالات خارجية أقل.
- [خبير المعلومات](../خبير-المعلومات/): وضع السلوك مع بياناته يخفض الاقتران عادةً.
- [اللاتوجيه المباشر](../اللاتوجيه-المباشر/): يُدخل كائنًا وسيطًا لفصل كائنين آخرين.
- [التغيرات المحمية](../التغيرات-المحمية/): تخفض الاقتران تحديدًا عند نقاط التغيير المتوقعة.
- [قانون ديميتر](../قانون-ديميتر/): قاعدة ملموسة تحد الاقتران البنيوي بين الكائنات.
- [مبدأ عكس التبعية](../مبدأ-عكس-التبعية/): يجعل السياسة عالية المستوى مستقلة عن التفاصيل منخفضة المستوى.
- [إخفاء المعلومات](../إخفاء-المعلومات/): فكرة بارناس التأسيسية؛ القرارات المخفية لا تستطيع ربط وحدات أخرى بها.
- [جراحة البندقية](../جراحة-البندقية/): رائحة الشيفرة التي تشير إلى اقتران عالٍ.

## المراجع وقراءات إضافية

- Craig Larman، *Applying UML and Patterns: An Introduction to Object-Oriented Analysis and Design and Iterative Development*، الطبعة الثالثة، Prentice Hall، 2004. الاقتران المنخفض مبدأً تقييميًا في GRASP.
- W. P. Stevens وG. J. Myers وL. L. Constantine، «Structured Design»، *IBM Systems Journal*، المجلد 13، العدد 2، 1974. الورقة التي قدّمت الاقتران والتماسك مقياسين للتصميم.
- Edward Yourdon وLarry L. Constantine، *Structured Design: Fundamentals of a Discipline of Computer Program and Systems Design*، Prentice Hall، 1979. المعالجة بطول كتاب، بما فيها مستويات الاقتران.
- David L. Parnas، «On the Criteria To Be Used in Decomposing Systems into Modules»، *Communications of the ACM*، 1972. <https://doi.org/10.1145/361598.361623>
- Vlad Khononov، *Balancing Coupling in Software Design: Universal Design Principles for Architecting Modular Software Systems*، Addison-Wesley، 2024.
- Robert C. Martin، *Agile Software Development: Principles, Patterns, and Practices*، Prentice Hall، 2002. عكس التبعية ومقاييس اقتران الحزم.
- ويكيبيديا، «Coupling (computer programming)». <https://en.wikipedia.org/wiki/Coupling_(computer_programming)>
- ويكيبيديا، «GRASP (object-oriented design)». <https://en.wikipedia.org/wiki/GRASP_(object-oriented_design)>
