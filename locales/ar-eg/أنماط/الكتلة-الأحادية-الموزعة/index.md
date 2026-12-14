---
title: الكتلة الأحادية الموزعة
slug: الكتلة-الأحادية-الموزعة
category: anti-patterns
kind: anti-pattern
summary: نظام مقسّم إلى خدمات تُنشر منفصلة لكنها ما زالت مقترنة بإحكام إلى حد أنها يجب أن تُغيَّر، وتُختبر، وتُصدر معًا.
aliases:
  - الكتلة الأحادية الموزعة
  - الميكروليث
  - Distributed Monolith
  - Microlith
tags:
  - microservices
  - distributed-systems
  - coupling
  - architecture
  - deployment
related:
  - معمارية-الخدمات-المصغرة
  - الكتلة-الأحادية-المعيارية
  - قاعدة-البيانات-المشتركة
  - قاعدة-بيانات-لكل-خدمة
  - الخدمات-النانوية
  - السياق-المحدود
  - العقود-الموجهة-من-المستهلك
  - تطبيق-شجرة-التين-الخانقة
---
# الكتلة الأحادية الموزعة

## ملخص

الكتلة الأحادية الموزعة نظام له طوبولوجيا نشر الخدمات المصغرة واقتران الكتلة الأحادية. توجد خدمات كثيرة، كلٌّ في مستودعها وحاويتها، لكن ميزة نموذجية ما زالت تلمس خمسًا منها، وتتشارك قاعدة بيانات أو مكتبة نموذج مجال، وتستدعي بعضها بشكل متزامن في سلاسل طويلة، ويجب نشرها بترتيب منسّق. فتدفع كل كلف النظام الموزع (إخفاقات الشبكة، وزمن الاستجابة، والانقطاعات الجزئية، والعبء التشغيلي) ولا تحصل على الفائدة الرئيسية، وهي تغيير جزء وإصداره باستقلال.

## أسماء أخرى

الميكروليث (Microlith، غير رسمي). يناقش Sam Newman الكتلة الأحادية الموزعة مطولًا في *Monolith to Microservices* و*Building Microservices*، واصفًا إياها بأنها نظام من خدمات متعددة يجب نشره كله معًا. وتعالج لغة الأنماط لدى Chris Richardson في microservices.io المشكلة نفسها عبر أنماط مثل Database per Service وSaga. وهي متميزة عن [الخدمات النانوية](../الخدمات-النانوية/)، التي تتعلق بخدمات أصغر من اللازم؛ فقد تكون للكتلة الأحادية الموزعة خدمات بأي حجم، وتُعرَّف بالاقتران، لا بالدقة.

## الأعراض

- **إصدارات متزامنة الخطى.** ينشر «قطار إصدار» خدمات كثيرة معًا، كثيرًا بترتيب محدد مكتوب في دليل تشغيل. ويُعد نشر خدمة واحدة وحدها خطرًا أو ممنوعًا.
- **الميزات تعبر خدمات كثيرة.** إضافة حقل إلى صفحة الدفع تتطلب طلبات سحب إلى تطبيق الويب، وخدمة الطلبات، وخدمة التسعير، ومكتبة النماذج المشتركة.
- **قاعدة بيانات مشتركة.** تقرأ عدة خدمات الجداول نفسها وتكتبها. ويحتاج ترحيل مخطط موافقة كل مالك. وهذا أسلوب تكامل [قاعدة البيانات المشتركة](../قاعدة-البيانات-المشتركة/)، مستخدمًا حيث كانت [قاعدة بيانات لكل خدمة](../قاعدة-بيانات-لكل-خدمة/) مقصودة.
- **مكتبة مجال مشتركة.** حزمة `@company/models` بأصناف `Order`، و`Customer`، و`Product` تستوردها كل خدمة. ورفع إصدارها يجبر كل خدمة على إعادة البناء والنشر.
- **سلاسل استدعاء متزامنة طويلة.** ينتشر طلب مستخدم واحد عبر ست خدمات بالتسلسل. وإن كانت أي منها بطيئة أو متوقفة، يفشل الطلب. والتوافر يتضاعف: ست خدمات بـ99.9% لكلٍّ منها تعطي على الأكثر نحو 99.4% للسلسلة.
- **بيئات اختبار من الطرف إلى الطرف بوابةً.** لا شيء يُشحن حتى تجتاز بيئة التكامل الكاملة، بكل خدمة في الإصدار الصحيح، مجموعة اختبارات طويلة.
- **واجهات ثرثارة.** تسأل الخدمات بعضها عن حقول فردية استدعاءً تلو الآخر، علامة على أن مفهومًا متماسكًا واحدًا قُسّم عبر حد خدمة. انظر [الإدخال والإخراج الثرثار](../الإدخال-والإخراج-الثرثار/).
- **الانقطاعات تتتالى.** إخفاق خدمة واحدة يُسقط معظم النظام، لأن كل شيء يعتمد عليها بشكل متزامن.

## الأسباب

- **التقسيم حسب الطبقة التقنية.** خدمات مسماة «خدمة البيانات»، و«خدمة منطق العمل»، و«خدمة الواجهة البرمجية» تقطع كل ميزة إلى شرائح أفقية، فتلمس كل ميزة جميعها.
- **التقسيم حسب الكيان بدلًا من القدرة.** `customer-service`، و`product-service`، و`order-service` يملك كلٌّ منها جدولًا واحدًا ويكشف نقاط نهاية CRUD (الإنشاء، والقراءة، والتحديث، والحذف). وتحتاج كل عملية عمل جميعها. وينبغي أن تتبع الحدود [السياق المحدود](../السياق-المحدود/) وقدرات العمل.
- **التفكيك مبكرًا جدًا.** تبدأ الفرق بالخدمات المصغرة قبل أن تفهم المجال، ثم تكتشف أن الحدود خاطئة حين تكون كلفة نقلها في أعلاها. ويحاجّ «MonolithFirst» لـFowler لصالح البدء بكتلة أحادية لهذا السبب.
- **إبقاء قاعدة البيانات.** يُقسّم الكود لكن البيانات لا، لأن فك تشابك المخطط أصعب جزء. فتبقى الخدمات مقترنة عبر الجداول.
- **مشاركة الكود لتجنب التكرار.** تبدو مكتبة مشتركة من أنواع المجال هندسة جيدة، لكنها تربط كل خدمة بإيقاع إصدار واحد. وعبر الخدمات، بعض التكرار أرخص من الاقتران المشترك.
- **تكامل متزامن افتراضيًا.** استدعاءات بعيدة مكتوبة كأنها استدعاءات دوال محلية، متجاهلةً [مغالطات الحوسبة الموزعة](https://en.wikipedia.org/wiki/Fallacies_of_distributed_computing).
- **البنية التنظيمية.** بحسب [قانون Conway](https://en.wikipedia.org/wiki/Conway%27s_law)، إن ملك فريق واحد كل الخدمات، أو نُظّمت الفرق حسب الطبقة، فستعكس الخدمات ذلك وتبقى متشابكة.

## العواقب

- **أسوأ من الكتلة الأحادية التي استبدلتها.** تستدعي الكتلة الأحادية الدوال في الذاكرة وتستطيع استخدام معاملة واحدة. وتجري الكتلة الأحادية الموزعة الاستدعاءات نفسها عبر الشبكة، بالتسلسل، ومهل الانتظار، وإعادات المحاولة، وبلا معاملة مشتركة، وما زالت تصدر كل شيء معًا.
- **تسليم أبطأ.** تضيف الإصدارات المنسقة، وطلبات السحب العابرة للفرق، وبيئات التكامل زمن انتظار لكل تغيير. وقد ذهبت القدرة على نشر تغييرات صغيرة باستقلال، أحد العوامل التي يربطها Forsgren وHumble وKim بأداء التسليم العالي.
- **توافر أدنى.** تضيف كل قفزة متزامنة نقطة إخفاق. ودون استخدام حذر لـ[المهلة](../المهلة/)، و[إعادة المحاولة](../إعادة-المحاولة/)، و[قاطع الدائرة](../قاطع-الدائرة/)، تعطّل اعتمادية بطيئة واحدة كل شيء.
- **مشكلات اتساق البيانات.** تحتاج معاملات العمل التي تمتد عبر الخدمات [الملحمة](../الملحمة/) أو منطقًا تعويضيًا، لكن الفرق في كتلة أحادية موزعة كثيرًا ما تعود إلى المعاملات الموزعة أو تتجاهل الإخفاق الجزئي.
- **كلفة تشغيلية عالية.** وحدات نشر كثيرة، وخطوط أنابيب، ولوحات معلومات، ومناوبات، لنظام يتصرف وحدةً واحدة.
- **صعبة العكس.** دمج الخدمات مجددًا صعب سياسيًا وتقنيًا، فتميل المعمارية إلى البقاء.

## مثال

قسّم متجر بقالة إلكتروني كتلته الأحادية إلى خدمات حسب الكيان. وهذا معالج الدفع في خدمة الطلبات. تستورد كل الخدمات أنواعًا من حزمة مشتركة وتستدعي بعضها بشكل متزامن.

```typescript
// Shared across every service, versioned together: "@grocer/models"
export interface Product { id: string; name: string; priceCents: number; taxCategory: "food" | "alcohol" | "general" }
export interface Customer { id: string; tier: "standard" | "plus"; region: string; creditHold: boolean }

// order-service/src/checkout.ts
interface CartLine { productId: string; qty: number }

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} failed with ${res.status}`);
  return (await res.json()) as T;
}

export async function checkout(customerId: string, lines: CartLine[]): Promise<{ orderId: string; totalCents: number }> {
  const customer = await getJson<Customer>(`http://customer-service/customers/${customerId}`);
  if (customer.creditHold) throw new Error("Customer on credit hold");

  let total = 0;
  for (const line of lines) {
    // One call per line, then another per line for tax.
    const product = await getJson<Product>(`http://product-service/products/${line.productId}`);
    const stock = await getJson<{ available: number }>(`http://inventory-service/stock/${line.productId}`);
    if (stock.available < line.qty) throw new Error(`Out of stock: ${product.name}`);
    const tax = await getJson<{ cents: number }>(
      `http://tax-service/tax?category=${product.taxCategory}&region=${customer.region}&amount=${product.priceCents * line.qty}`,
    );
    total += product.priceCents * line.qty + tax.cents;
  }

  // Inventory reservation, payment, and order creation: three services, no shared transaction.
  const res = await fetch("http://inventory-service/reservations", { method: "POST", body: JSON.stringify(lines) });
  if (!res.ok) throw new Error("Reservation failed");
  const payment = await fetch("http://payment-service/charges", { method: "POST", body: JSON.stringify({ customerId, total }) });
  if (!payment.ok) throw new Error("Payment failed"); // reservation is now orphaned
  const order = await getJson<{ orderId: string }>(`http://order-db-service/orders?customer=${customerId}&total=${total}`);
  return { orderId: order.orderId, totalCents: total };
}
```

عُدّ الاقتران. سلة من عشرة أسطر تجري أكثر من ثلاثين استدعاء شبكة متتاليًا. إن كانت خدمة الضرائب بطيئة، فالدفع بطيء؛ وإن كانت متوقفة، فالدفع متوقف. وإضافة قيمة `taxCategory` مثل `"tobacco"` تعني تغيير `@grocer/models`، ثم إعادة بناء ونشر كل خدمة تستوردها، بالترتيب الصحيح، لأن الخدمات الأقدم سترفض القيمة الجديدة. وإخفاق الدفع يترك المخزون محجوزًا بلا أحد يحرره. ولا يمكن اختبار خدمة الطلبات دون تشغيل خمس خدمات أخرى. لكل خدمة مستودعها وخط أنابيبها، ومع ذلك لا يمكن تغيير النظام إلا ككل.

## الحل بعد إعادة الهيكلة

الهدف قابلية النشر المستقل: يمكن تغيير أي خدمة وإصدارها دون تنسيق مع غيرها. والوصول إلى هناك يعني عادةً إعادة رسم بعض الحدود وتغيير كيفية تكامل الخدمات، لا إضافة بنية تحتية.

1. **ارسم الحدود حول قدرات العمل**، لا الكيانات أو الطبقات. الدفع (تسعير سلة، وأخذ الدفع، وإنشاء طلب) قدرة واحدة. وقواعد الضرائب وأسعار المنتجات بيانات يحتاجها الدفع؛ ولا تحتاج أن تكون استدعاءات حية.
2. **أعطِ كل خدمة بياناتها الخاصة**، باتباع [قاعدة بيانات لكل خدمة](../قاعدة-بيانات-لكل-خدمة/). وتحصل الخدمات الأخرى على البيانات عبر الواجهات البرمجية أو الأحداث، لا عبر جداول مشتركة أبدًا.
3. **انسخ البيانات المرجعية بالأحداث.** بدلًا من سؤال خدمة المنتجات عن كل سعر، تحتفظ خدمة الطلبات بنسخة محلية للقراءة فقط تُحدَّث من أحداث `ProductPriceChanged` ([نقل الحالة المحمولة بالأحداث](../نقل-الحالة-المحمولة-بالأحداث/)).
4. **فضّل التكامل غير المتزامن لكل ما لا يحتاج جوابًا فوريًا**، ونسّق معاملات العمل متعددة الخطوات بـ[الملحمة](../الملحمة/)، ناشرًا الأحداث بموثوقية عبر [صندوق الصادر المعاملاتي](../صندوق-الصادر-المعاملاتي/).
5. **استبدل بمكتبة النماذج المشتركة عقودًا بإصدارات.** تملك كل خدمة شكل واجهتها البرمجية وأحداثها. ولا يحلل المستهلكون إلا ما يحتاجونه، بوصفهم [القارئ المتسامح](../القارئ-المتسامح/)، وتختبر [العقود الموجهة من المستهلك](../العقود-الموجهة-من-المستهلك/) التوافق دون بيئة من الطرف إلى الطرف.

```typescript
// order-service/src/catalog-projection.ts
// Local copy of the product data checkout needs, kept fresh from events.
interface PriceEntry { priceCents: number; taxRateBasisPoints: number; version: number }

// The order service's own reading of the event; unknown fields are ignored.
type ProductPriceChanged = {
  type: "ProductPriceChanged";
  productId: string;
  priceCents: number;
  taxRateBasisPoints: number;
  version: number;
};

export class CatalogProjection {
  private readonly prices = new Map<string, PriceEntry>();

  apply(event: ProductPriceChanged): void {
    const current = this.prices.get(event.productId);
    if (current && current.version >= event.version) return; // idempotent and order-tolerant
    this.prices.set(event.productId, { priceCents: event.priceCents, taxRateBasisPoints: event.taxRateBasisPoints, version: event.version });
  }

  priceOf(productId: string): PriceEntry | undefined {
    return this.prices.get(productId);
  }
}

// order-service/src/checkout.ts
interface CartLine { productId: string; qty: number }
interface OrderPlaced { type: "OrderPlaced"; orderId: string; customerId: string; lines: CartLine[]; totalCents: number }
interface OrderStore {
  // Saves the order and the outgoing event in one local transaction (transactional outbox).
  saveWithEvent(order: { id: string; customerId: string; lines: CartLine[]; totalCents: number; status: "pending" }, event: OrderPlaced): Promise<void>;
}

export class Checkout {
  constructor(private readonly catalog: CatalogProjection, private readonly store: OrderStore) {}

  async place(customerId: string, lines: CartLine[]): Promise<{ orderId: string; totalCents: number }> {
    let total = 0;
    for (const line of lines) {
      const price = this.catalog.priceOf(line.productId);
      if (!price) throw new Error(`Unknown product ${line.productId}`);
      const net = price.priceCents * line.qty;
      total += net + Math.round((net * price.taxRateBasisPoints) / 10_000);
    }
    const orderId = crypto.randomUUID();
    await this.store.saveWithEvent(
      { id: orderId, customerId, lines, totalCents: total, status: "pending" },
      { type: "OrderPlaced", orderId, customerId, lines, totalCents: total },
    );
    // Inventory and payment react to OrderPlaced; a saga marks the order confirmed or canceled.
    return { orderId, totalCents: total };
  }
}

// Usage
const catalog = new CatalogProjection();
catalog.apply({ type: "ProductPriceChanged", productId: "oat-milk-1l", priceCents: 289, taxRateBasisPoints: 0, version: 7 });
catalog.apply({ type: "ProductPriceChanged", productId: "wine-750ml", priceCents: 1_499, taxRateBasisPoints: 1_000, version: 3 });
declare const store: OrderStore;
const result = await new Checkout(catalog, store).place("c-204", [
  { productId: "oat-milk-1l", qty: 2 },
  { productId: "wine-750ml", qty: 1 },
]);
console.log(result.totalCents); // 578 + 1499 + 150 = 2227
```

لا يجري الدفع الآن أي استدعاءات متزامنة لخدمات أخرى. ويعمل بينما خدمات المنتجات، والمخزون، والدفع متوقفة، وتلحق بالركب من الأحداث حين تتعافى. ويصل معدل الضريبة بيانات مع السعر، فيستطيع فريق الضرائب تغيير القواعد في خدمته ونشر قيم جديدة دون إصدار منسق. وتعرّف كل خدمة أنواعها الخاصة للأحداث التي تقرؤها، فإضافة حقل إلى `ProductPriceChanged` لا تكسر أحدًا. وقبول الطلب `pending` وتأكيده لاحقًا قرار منتج حقيقي بعواقب مرئية للمستخدم؛ اتخذه مع العمل، لا في الكود فقط.

أحيانًا يكون الإصلاح الصادق في الاتجاه المعاكس: ادمج الخدمات التي تتغير دائمًا معًا في واحدة، أو تراجع إلى [الكتلة الأحادية المعيارية](../الكتلة-الأحادية-المعيارية/) بحدود داخلية قوية، واستخرج الخدمات لاحقًا على طول فواصل مثبتة بنهج [تطبيق شجرة التين الخانقة](../تطبيق-شجرة-التين-الخانقة/). وخدمات أقل جيدة الحدود تتفوق على كثيرة متشابكة.

## متى تستخدمه

نظام متعدد الخدمات مقترن حالة معقولة مؤقتة أحيانًا:

- **في منتصف الترحيل من كتلة أحادية.** أثناء خنق كتلة أحادية، قد تتشارك الخدمات المستخرجة المبكرة قاعدة بيانات أو تحتاج إصدارات منسقة. وهذا مقبول خطوةً، بشرط أن تقلل كل خطوة الاقتران وأن تكون الحالة النهائية مخططة.
- **توسيع مسار ساخن واحد أو عزله.** نشر قاعدة الكود نفسها عمليات موسعة منفصلة (مثلًا، طبقة ويب وطبقة عمال) نمط نشر كتلة أحادية مشروع، لا تصميم خدمات مصغرة فاشلًا، ما دام لا أحد يتظاهر بأن الأجزاء مستقلة.
- **العزل التنظيمي أو الأمني** الذي يتطلب عمليات منفصلة، حيث لم تكن قابلية النشر المستقل هدفًا قط ويملك الفريق كل الأجزاء.

## متى لا تستخدمه

- **حين كان سبب الخدمات المصغرة التسليم المستقل.** إن كان يجب شحن الخدمات معًا، فقد فشلت المعمارية في غرضها الرئيسي؛ إما فك الاقتران أو الدمج.
- **حين يملك فريق صغير كل خدمة.** كلفة تنسيق وحدات نشر كثيرة تفوق أي فائدة؛ و[الكتلة الأحادية المعيارية](../الكتلة-الأحادية-المعيارية/) أبسط.
- **حين تتشارك الخدمات الجداول.** المخطط المشترك أقوى اقتران ممكن بين الخدمات؛ أعطِ البيانات مالكًا واحدًا.
- **حين تسلسل مسارات الطلبات استدعاءات متزامنة عبر خدمات كثيرة.** يتدهور التوافر وزمن الاستجابة بشكل مضاعف.
- **حين تكون مكتبة نموذج مجال مشتركة إلزامية لكل خدمة.** استبدل بها عقودًا لكل خدمة وقراءً متسامحين.

## أنماط ذات صلة

- [معمارية الخدمات المصغرة](../معمارية-الخدمات-المصغرة/): التصميم المقصود؛ والكتلة الأحادية الموزعة خدمات مصغرة بلا استقلال.
- [الكتلة الأحادية المعيارية](../الكتلة-الأحادية-المعيارية/): البديل السليم الذي يحتفظ بالحدود المعيارية دون كلف الشبكة، ونقطة بداية جيدة.
- [قاعدة البيانات المشتركة](../قاعدة-البيانات-المشتركة/): أسلوب التكامل الذي يربط الكتلة الأحادية الموزعة معًا غالبًا.
- [قاعدة بيانات لكل خدمة](../قاعدة-بيانات-لكل-خدمة/): قاعدة ملكية البيانات التي تزيل أقوى اقتران.
- [الخدمات النانوية](../الخدمات-النانوية/): الإخفاق ذو الصلة المتمثل في التقسيم الدقيق جدًا؛ كثيرًا ما يسبب خدمات ثرثارة مقترنة، لكنه يُعرَّف بالحجم لا بالاقتران.
- [السياق المحدود](../السياق-المحدود/): أداة التصميم الموجه بالمجال لرسم حدود خدمات تطابق قدرات العمل.
- [العقود الموجهة من المستهلك](../العقود-الموجهة-من-المستهلك/): تتحقق من التوافق بين خدمات تُصدر مستقلة دون اختبار من الطرف إلى الطرف متزامن الخطى.
- [تطبيق شجرة التين الخانقة](../تطبيق-شجرة-التين-الخانقة/): نهج الترحيل التدريجي الذي يتجنب بناء كتلة أحادية موزعة في خطوة كبيرة واحدة.

## المراجع وقراءات إضافية

- Sam Newman، *Monolith to Microservices: Evolutionary Patterns to Transform Your Monolith*، O'Reilly Media، 2019. يناقش الكتلة الأحادية الموزعة وكيف تفكك دون إنشاء واحدة. <https://samnewman.io/books/monolith-to-microservices/>
- Sam Newman، *Building Microservices: Designing Fine-Grained Systems*، الطبعة الثانية، O'Reilly Media، 2021. أنواع الاقتران، وقابلية النشر المستقل، وإخفاء المعلومات بين الخدمات. <https://samnewman.io/books/building_microservices_2nd_edition/>
- Chris Richardson، *Microservices Patterns: With Examples in Java*، Manning، 2018. قاعدة بيانات لكل خدمة، والملاحم، وصندوق الصادر المعاملاتي، والتفكيك حسب قدرة العمل. <https://www.manning.com/books/microservices-patterns>
- Chris Richardson، «Pattern: Shared database»، microservices.io. <https://microservices.io/patterns/data/shared-database.html>
- James Lewis وMartin Fowler، «Microservices»، martinfowler.com، 2014. <https://martinfowler.com/articles/microservices.html>
- Martin Fowler، «MonolithFirst»، martinfowler.com، 2015. <https://martinfowler.com/bliki/MonolithFirst.html>
- Nicole Forsgren وJez Humble وGene Kim، *Accelerate: The Science of Lean Software and DevOps*، IT Revolution Press، 2018. يربط المعمارية ضعيفة الاقتران والنشر المستقل بأداء التسليم.
- Matthew Skelton وManuel Pais، *Team Topologies*، IT Revolution Press، 2019. مواءمة حدود الفرق وحدود الخدمات.
- Wikipedia، «Fallacies of distributed computing». <https://en.wikipedia.org/wiki/Fallacies_of_distributed_computing>
