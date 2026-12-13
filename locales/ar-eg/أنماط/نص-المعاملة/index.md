---
title: نص المعاملة
slug: نص-المعاملة
category: enterprise-application
kind: pattern
summary: نظّم منطق العمل إجراءً واحدًا لكل طلب مستخدم، يقرأ فيه كل إجراء البيانات، ويطبّق القواعد، ويكتب النتائج داخل معاملة واحدة.
aliases:
  - نص المعاملة
  - النص
  - منطق العمل الإجرائي
  - Transaction Script
  - Script
  - Procedural business logic
tags:
  - poeaa
  - domain-logic
  - procedural
  - persistence
related:
  - نموذج-النطاق
  - وحدة-الجدول
  - طبقة-الخدمة
  - بوابة-بيانات-الجدول
  - بوابة-بيانات-الصف
  - نموذج-النطاق-الهزيل
  - الشيفرة-المكررة
  - وحدة-العمل
---
# نص المعاملة

## ملخص

نص المعاملة إجراء واحد يعالج طلبًا واحدًا من البداية إلى النهاية: يتحقق من المدخلات، ويقرأ ما يحتاجه من قاعدة البيانات، ويطبّق قواعد العمل، ويكتب النتيجة، عادةً داخل [معاملة قاعدة بيانات](https://en.wikipedia.org/wiki/Database_transaction) واحدة. والتطبيق مجموعة من هذه النصوص، واحد لكل إجراء يستطيع المستخدم اتخاذه. وهو أبسط طريقة لتنظيم منطق النطاق، وهو أيضًا الطريقة الصحيحة لعدد مفاجئ من الأنظمة.

## أسماء أخرى

النص، أو ببساطة منطق العمل الإجرائي. سمّاه مارتن فاولر في *Patterns of Enterprise Application Architecture* (PoEAA) أولى ثلاث طرق لتنظيم منطق النطاق، بجانب [نموذج النطاق](../نموذج-النطاق/) و[وحدة الجدول](../وحدة-الجدول/).

## الغرض

إبقاء كل عملية عمل في مكان واحد مقروء، مكتوبة تسلسلًا مستقيمًا من الخطوات، حتى يستطيع أي شخص تتبع ما يحدث حين ينقر مستخدم «تقديم الطلب» دون مطاردة السلوك عبر شبكة من الكائنات المتعاونة.

## المشكلة

تبني المكتب الخلفي لمتجر إلكتروني صغير. يحتاج العمل حفنة من العمليات: تقديم طلب، وإلغاء طلب، وإصدار استرداد، وتعديل المخزون بعد توصيل، وتشغيل تقرير ليلي. وكل عملية بضعة فحوص تحقق، وبضعة استعلامات، وحساب أو اثنان، وبضعة إدراجات أو تحديثات.

يمكنك تصميم نموذج كائنات غني بأصناف `Order`، و`OrderLine`، و`Product`، و`StockLevel`، و`Customer`، وربطها بالجداول بمخطِّط كائنات علائقي، ونشر القواعد عبر طرق تلك الأصناف. لكن القواعد رقيقة. فتقديم طلب يعني «افحص المخزون، وطبّق رمز الخصم إن كان صالحًا، وأدرج الطلب وبنوده، وأنقص المخزون». وهناك القليل من السلوك المشترك لوضعه على الكائنات، وستكلّف طبقة الربط بناءً وتعلمًا أكثر من المنطق الذي تدعمه.

ما تحتاجه طريقة لكتابة كل عملية بحيث تكون صحيحة بوضوح، وتعمل ذريًا، ويمكن للمطور التالي قراءتها من أعلى إلى أسفل.

## السياق والقوى المؤثرة

- **المنطق في الغالب تسلسل.** كل عملية وصفة من الخطوات، بقواعد قليلة يتفاعل بعضها مع بعض.
- **الذرية مهمة.** يجب أن يتغير المخزون والطلبات معًا أو لا يتغيرا إطلاقًا، فتنطبق كل عملية طبيعيًا على معاملة واحدة.
- **المقروئية تتفوق على التجريد مبكرًا.** الإجراء الذي تستطيع قراءته في شاشة واحدة أسهل مراجعةً وتصحيحًا من سلوك مقسم عبر عشرة أصناف.
- **التكرار يتسلل.** تحتاج عدة عمليات القاعدة نفسها (هل رمز الخصم هذا صالح؟)، وأرخص طريق نسخها.
- **التعقيد يميل إلى النمو.** تصبح مجموعة القواعد البسيطة اليوم تشابكًا من الحالات الخاصة العام القادم، ولا تتوسع الإجراءات برشاقة مع ذلك النمو.
- **ألفة الفريق.** الشيفرة الإجرائية على SQL شيء يستطيع كل مطور تقريبًا العمل به من اليوم الأول.

## الحل

اكتب إجراءً واحدًا (دالة، أو طريقة على صنف عديم الحالة) لكل معاملة عمل. يأخذ الإجراء مدخلات الطلب، ويفتح معاملة، وينفّذ كل خطوة بالترتيب، ويثبّت. وتصبح الخطوات المشتركة دوالًا مساعدة عادية. ويُكتب الوصول إلى البيانات إما مضمّنًا بـSQL أو يُفوَّض إلى بوابة رقيقة مثل [بوابة بيانات الجدول](../بوابة-بيانات-الجدول/) أو [بوابة بيانات الصف](../بوابة-بيانات-الصف/).

المشاركون:

- **نص المعاملة**: الإجراء لعملية واحدة، مثل `placeOrder` أو `cancelOrder`. يمكن أن تعيش النصوص دوالًا منفصلة، أو تُجمع حسب مجال الموضوع في صنف بعدة طرق.
- **المساعدات**: دوال صغيرة للقواعد التي يحتاجها أكثر من نص، مثل حساب خصم.
- **الوصول إلى البيانات**: SQL أو بوابة تعيد سجلات عادية. لا يملك النص البيانات؛ يقرأ صفوفًا، ويقرر، ويكتب صفوفًا.
- **المستدعي**: متحكم، أو معالج رسائل، أو أداة سطر أوامر تحوّل المدخلات الخارجية إلى استدعاء نص.

يصف فاولر طريقتين لتحزيم النصوص: صنف واحد لكل نص (أقرب إلى نمط [الأمر](../الأمر/)، ومريح حين تحتاج النصوص إلى أن تُوضع في طابور أو تُسجَّل) أو عدة نصوص طرقًا لصنف واحد مجمّع حسب الموضوع. وكلاهما جيد. المهم أن وحدة التنظيم هي العملية، لا المفهوم.

## البنية

```mermaid
flowchart LR
    C[Controller or handler] --> S1[placeOrder script]
    C --> S2[cancelOrder script]
    C --> S3[recordDelivery script]
    S1 --> H[discount helper]
    S2 --> H
    S1 --> G[(Gateways or SQL)]
    S2 --> G
    S3 --> G
    G --> DB[(Database)]
```

يستدعي كل إجراء متحكم نصًا واحدًا بالضبط. ويملك النص حد المعاملة ويستدعي المساعدات للقواعد المشتركة والبوابات (أو SQL الخام) للبيانات. ولا يستمر شيء بين الاستدعاءات: قاعدة البيانات هي الحالة الوحيدة. وحين تقرأ صندوق `placeOrder`، فأنت تقرأ قصة تقديم الطلب كاملة.

## مثال

تستخدم النصوص أدناه واجهة عميل قاعدة بيانات دنيا حتى يبقى المثال خاليًا من الأطر. وعمليًا سيكون هذا `pg`، أو `mysql2`، أو Knex، أو Kysely.

```typescript
// Minimal database client, as provided by any SQL driver wrapper.
interface Tx {
  query<T>(sql: string, params?: unknown[]): Promise<T[]>;
  execute(sql: string, params?: unknown[]): Promise<{ rowCount: number }>;
}
interface Database {
  transaction<T>(work: (tx: Tx) => Promise<T>): Promise<T>;
}

export class BusinessRuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BusinessRuleError";
  }
}

export interface PlaceOrderInput {
  customerId: string;
  lines: { sku: string; quantity: number }[];
  discountCode?: string;
}

interface ProductRow { sku: string; price_cents: number; stock: number }
interface DiscountRow { code: string; percent_off: number; expires_at: Date; min_subtotal_cents: number }

// Shared helper: used by placeOrder and by the quote endpoint.
async function discountFor(tx: Tx, code: string | undefined, subtotalCents: number): Promise<number> {
  if (!code) return 0;
  const [discount] = await tx.query<DiscountRow>(
    "SELECT code, percent_off, expires_at, min_subtotal_cents FROM discount_codes WHERE code = $1",
    [code],
  );
  if (!discount || discount.expires_at < new Date()) throw new BusinessRuleError("Discount code is not valid");
  if (subtotalCents < discount.min_subtotal_cents) throw new BusinessRuleError("Order is below the discount minimum");
  return Math.round((subtotalCents * discount.percent_off) / 100);
}

export async function placeOrder(db: Database, input: PlaceOrderInput): Promise<{ orderId: string; totalCents: number }> {
  if (input.lines.length === 0) throw new BusinessRuleError("An order needs at least one line");

  return db.transaction(async (tx) => {
    // 1. Load and lock the products so concurrent orders cannot oversell.
    const skus = input.lines.map((l) => l.sku);
    const products = await tx.query<ProductRow>(
      "SELECT sku, price_cents, stock FROM products WHERE sku = ANY($1) FOR UPDATE",
      [skus],
    );
    const bySku = new Map(products.map((p) => [p.sku, p]));

    // 2. Check stock and price each line.
    let subtotalCents = 0;
    for (const line of input.lines) {
      const product = bySku.get(line.sku);
      if (!product) throw new BusinessRuleError(`Unknown product ${line.sku}`);
      if (line.quantity <= 0) throw new BusinessRuleError(`Invalid quantity for ${line.sku}`);
      if (product.stock < line.quantity) throw new BusinessRuleError(`Only ${product.stock} of ${line.sku} left`);
      subtotalCents += product.price_cents * line.quantity;
    }

    // 3. Apply discount and compute the total.
    const discountCents = await discountFor(tx, input.discountCode, subtotalCents);
    const totalCents = subtotalCents - discountCents;

    // 4. Write the order, its lines, and the stock changes.
    const orderId = crypto.randomUUID();
    await tx.execute(
      "INSERT INTO orders (id, customer_id, subtotal_cents, discount_cents, total_cents, status) VALUES ($1, $2, $3, $4, $5, 'placed')",
      [orderId, input.customerId, subtotalCents, discountCents, totalCents],
    );
    for (const line of input.lines) {
      const product = bySku.get(line.sku)!;
      await tx.execute(
        "INSERT INTO order_lines (order_id, sku, quantity, unit_price_cents) VALUES ($1, $2, $3, $4)",
        [orderId, line.sku, line.quantity, product.price_cents],
      );
      await tx.execute("UPDATE products SET stock = stock - $1 WHERE sku = $2", [line.quantity, line.sku]);
    }

    return { orderId, totalCents };
  });
}

export async function cancelOrder(db: Database, orderId: string): Promise<void> {
  await db.transaction(async (tx) => {
    const [order] = await tx.query<{ status: string }>("SELECT status FROM orders WHERE id = $1 FOR UPDATE", [orderId]);
    if (!order) throw new BusinessRuleError("Order not found");
    if (order.status !== "placed") throw new BusinessRuleError(`Cannot cancel an order that is ${order.status}`);

    const lines = await tx.query<{ sku: string; quantity: number }>(
      "SELECT sku, quantity FROM order_lines WHERE order_id = $1",
      [orderId],
    );
    for (const line of lines) {
      await tx.execute("UPDATE products SET stock = stock + $1 WHERE sku = $2", [line.quantity, line.sku]);
    }
    await tx.execute("UPDATE orders SET status = 'canceled', canceled_at = now() WHERE id = $1", [orderId]);
  });
}
```

والمستدعي، معالج HTTP رقيق يربط الأخطاء برموز الحالة:

```typescript
declare const db: Database;

export async function handlePlaceOrder(request: Request): Promise<Response> {
  const input = (await request.json()) as PlaceOrderInput;
  try {
    const result = await placeOrder(db, input);
    return Response.json(result, { status: 201 });
  } catch (error) {
    if (error instanceof BusinessRuleError) return Response.json({ error: error.message }, { status: 422 });
    throw error;
  }
}
```

اقرأ `placeOrder` مرة واحدة وستعرف كل ما يحدث حين يُقدَّم طلب، بالترتيب. القفل `FOR UPDATE`، والمعاملة، وتحديث المخزون كلها مرئية. وتلك الرؤية نقطة بيع النمط الرئيسية. ولاحظ أيضًا أين سيؤلم: حين يصل نوع ثانٍ من الخصم (اشترِ اثنين واحصل على الثالث مجانًا)، تنمو `discountFor` فرعًا، وحين يختلف طرف عرض السعر والدفع في التقريب، ستكتشف بالطريقة الصعبة أن القاعدة نفسها نُسخت في نصين.

## متى تستخدمه

- حين تكون قواعد العمل بسيطة: تحقق، وعمليات بحث، وحساب، وبضعة فروع شرطية.
- حين تكون كل عملية مستقلة في الغالب، بسلوك مشترك قليل بينها.
- حين تبني تطبيقًا صغيرًا، أو أداة داخلية، أو نموذجًا أوليًا، أو مهمة دفعية حيث تهم سرعة التسليم أكثر من المرونة طويلة الأمد.
- حين يرتاح الفريق مع SQL والشيفرة الإجرائية، وستضيف طبقة ربط كائنات علائقي احتكاكًا أكثر من القيمة.
- حين تحتاج العمليات الحساسة للأداء إلى تحكم دقيق في SQL الذي يعمل.
- حين تضيف بضع عمليات إلى نظام تعيش بياناته في الغالب في جداول تقارير أو تكامل، بسلوك قليل خاص به.

## متى لا تستخدمه

- حين يكون للنطاق قواعد متفاعلة كثيرة (مستويات تسعير، وأهلية، وانتقالات حالة، وسياسات) يجب أن تطبقها عدة عمليات باتساق. فـ[نموذج النطاق](../نموذج-النطاق/) يتعامل مع ذلك النمو أفضل بكثير.
- حين تلاحظ المنطق الشرطي نفسه يظهر في نصوص كثيرة. فتلك رائحة [الشيفرة المكررة](../الشيفرة-المكررة/) تشير إلى أن السلوك يريد موطنًا على كائن.
- حين تنمو النصوص إلى إجراءات من مئة سطر بفروع متداخلة: رائحة [الدالة الطويلة](../الدالة-الطويلة/) على المستوى المعماري.
- حين توفّر منصتك أدوات قوية حول مجموعات السجلات (مثل `DataSet` في .NET) وتريد الاعتماد عليها؛ فـ[وحدة الجدول](../وحدة-الجدول/) يناسب تلك البيئة أكثر.
- حين تستخدم مسبقًا نموذج نطاق غنيًا وتُغرى بإضافة نص «واحد فقط» يتجاوزه. فهذا يقسم القواعد إلى مكانين.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| سهل القراءة جدًا: عملية واحدة، إجراء واحد، من أعلى إلى أسفل | تميل القواعد المشتركة إلى التكرار عبر النصوص |
| حد المعاملة صريح وواضح | يتوسع بشكل سيئ مع تكاثر القواعد وتفاعلها |
| يعمل مع SQL عادي وبنية تحتية دنيا | إعادة استخدام قليلة خارج الدوال المساعدة |
| سريع الكتابة وتأهيل المطورين الجدد | يميل إلى إجراءات طويلة متفرعة مع الوقت |
| تحكم دقيق في الاستعلامات والأداء | صعوبة اختبار القواعد دون قاعدة بيانات، لأن المنطق والوصول إلى البيانات متشابكان |
| سهل إعادة الهيكلة نحو نموذج نطاق لاحقًا، نصًا تلو نص | لا تحصل مفاهيم العمل أبدًا على موطن واحد في الشيفرة |

التوتر المحوري بين البساطة الفورية والنمو طويل الأمد. نص المعاملة أرخص نمط للبدء وأغلاه للمد. ونصيحة فاولر نفسه أن كلفة نموذج النطاق لا تستحق الدفع إلا حين يصبح المنطق معقدًا بما يكفي، وأن نقطة التقاطع صعبة الرؤية مسبقًا. ابدأ بالنصوص حين تكون القواعد بسيطة حقًا، وراقب التكرار والتمدد الشرطي، وأعد الهيكلة نحو [نموذج النطاق](../نموذج-النطاق/) حين يظل مفهوم يظهر في عدة نصوص بالقواعد نفسها ملحقة به.

## ملاحظات التنفيذ

- **أبقِ المعاملة داخل النص.** ينبغي أن يفتح النص معاملته ويثبّتها، أو يستقبل واحدة من [طبقة الخدمة](../طبقة-الخدمة/) تفعل ذلك. وتجنب المساعدات التي تفتح معاملاتها الخاصة.
- **استخرج القواعد، لا الخطوات.** حين يظهر التكرار، اسحب القاعدة المشتركة إلى دالة خالصة تأخذ بيانات وتعيد قرارًا. فالدوال الخالصة سهلة الاختبار الوحدوي دون قاعدة بيانات.
- **اقفل عن قصد.** تحتاج النصوص التي تقرأ ثم تكتب مثل فحوص المخزون إلى قفل صف (`SELECT ... FOR UPDATE`) أو فحص إصدار متفائل؛ انظر [القفل المتفائل دون اتصال](../القفل-المتفائل-دون-اتصال/) للأخير.
- **افصل SQL حين يصبح صاخبًا.** تُبقي [بوابة بيانات الجدول](../بوابة-بيانات-الجدول/) سلاسل SQL خارج النص مع ترك النص إجرائيًا.
- **اختبر على مستوى النص.** تعطي اختبارات التكامل التي تستدعي `placeOrder` على قاعدة بيانات حقيقية قابلة للتخلص منها (مثلًا في حاوية) أفضل ثقة لهذا النمط.
- **احذر فخ الهزال.** إن بنيت أصناف كيانات بمستخرِجات ومعيِّنات فقط وأبقيت كل المنطق في النصوص، فلديك نص معاملة بمراسم إضافية. وذلك النمط المضاد [نموذج النطاق الهزيل](../نموذج-النطاق-الهزيل/) حين يُظن خطأً أنه نموذج نطاق.

## استخدامات معروفة

- تطبيقات الويب الكلاسيكية من جانب الخادم المكتوبة بـPHP، أو Perl CGI، أو Active Server Pages، حيث عالجت كل صفحة طلبًا واحدًا بـSQL مضمّن.
- [الإجراءات المخزنة](https://en.wikipedia.org/wiki/Stored_procedure) في كثير من قواعد بيانات المؤسسات نصوص معاملات تصادف أنها تعمل داخل محرك قاعدة البيانات.
- كثيرًا ما تتبع الدوال عديمة الخادم ومعالجات HTTP الصغيرة هذا النمط افتراضيًا: دالة واحدة، وعملية واحدة، ومعاملة واحدة.
- يستخدم كتاب PoEAA لفاولر مثال الاعتراف بالإيرادات لعرض نص المعاملة جنبًا إلى جنب مع نموذج النطاق ووحدة الجدول.

## أنماط ذات صلة

- [نموذج النطاق](../نموذج-النطاق/): البديل كائني التوجه، أفضل للمنطق المعقد، وأغلى إعدادًا.
- [وحدة الجدول](../وحدة-الجدول/): الحل الوسط، صنف واحد لكل جدول يعمل على مجموعات السجلات.
- [طبقة الخدمة](../طبقة-الخدمة/): كثيرًا ما تُطبَّق مجموعةً من نصوص المعاملات، أو طبقةً رقيقة تنسّق نموذج نطاق.
- [بوابة بيانات الجدول](../بوابة-بيانات-الجدول/): رفيق طبيعي للوصول إلى البيانات يُبقي SQL خارج النصوص.
- [بوابة بيانات الصف](../بوابة-بيانات-الصف/): أسلوب بديل للوصول إلى البيانات يعيد كائنًا واحدًا لكل صف.
- [الأمر](../الأمر/): صنف واحد لكل نص يحوّل كل عملية إلى كائن أمر.
- [نموذج النطاق الهزيل](../نموذج-النطاق-الهزيل/): ما تحصل عليه حين تجلس نصوص المعاملات فوق أصناف كيانات للبيانات فقط بينما تدّعي أنها نموذج نطاق.
- [وحدة العمل](../وحدة-العمل/): غير ضرورية هنا عادةً، لأن كل نص يكتب تغييراته مباشرة.

## المراجع وقراءات إضافية

- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002، الفصل 9، «Domain Logic Patterns». <https://martinfowler.com/books/eaa.html>
- Martin Fowler، «Transaction Script»، فهرس PoEAA. <https://martinfowler.com/eaaCatalog/transactionScript.html>
- Martin Fowler، «AnemicDomainModel»، martinfowler.com، 2003. <https://martinfowler.com/bliki/AnemicDomainModel.html>
- Dino Esposito وAndrea Saltarello، *Microsoft .NET: Architecting Applications for the Enterprise*، الطبعة الثانية، Microsoft Press، 2014. يقارن نص المعاملة، ووحدة الجدول، ونموذج النطاق في بيئة .NET.
- Microsoft، «Design a DDD-oriented microservice»، .NET Microservices: Architecture for Containerized .NET Applications. يناقش متى تُفضَّل النُّهج الأبسط الموجهة بالبيانات على نموذج النطاق. <https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/ddd-oriented-microservice>
- Eric Evans، *Domain-Driven Design: Tackling Complexity in the Heart of Software*، Addison-Wesley، 2003. الرأي المقابل: متى ولماذا تتجاوز المنطق الإجرائي. <https://www.domainlanguage.com/ddd/>
- ويكيبيديا، «Stored procedure». <https://en.wikipedia.org/wiki/Stored_procedure>
